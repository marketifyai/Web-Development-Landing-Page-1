const crypto = require('crypto');

const ALLOWED_WEBSITE_TYPES = new Set([
  'Business Website',
  'Corporate Website',
  'WordPress Website',
  'E-commerce Website',
  'Custom Website',
  'Landing Page',
  'Not Sure',
]);

const ALLOWED_BUDGETS = new Set([
  '',
  'Below ₹10,000',
  '₹10,000–₹25,000',
  '₹25,000–₹50,000',
  '₹50,000–₹1,00,000',
  'Above ₹1,00,000',
  'Not Decided',
]);

// Best-effort per-instance rate limiting & deduplication for Vercel serverless containers
const ipRateBuckets = new Map();
const recentSubmissionHashes = new Map();

const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX_REQUESTS = 5;
const DEDUPE_WINDOW_MS = 2 * 60 * 1000;

function cleanupMaps(now) {
  for (const [ip, timestamps] of ipRateBuckets.entries()) {
    const active = timestamps.filter((t) => now - t < RATE_WINDOW_MS);
    if (active.length === 0) ipRateBuckets.delete(ip);
    else ipRateBuckets.set(ip, active);
  }
  for (const [hash, ts] of recentSubmissionHashes.entries()) {
    if (now - ts >= DEDUPE_WINDOW_MS) recentSubmissionHashes.delete(hash);
  }
}

function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  const realIp = req.headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) {
    return realIp.trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

function sanitizeText(value, maxLen) {
  if (typeof value !== 'string') return '';
  return value.replace(/\0/g, '').trim().slice(0, maxLen);
}

function stripHeaderBreaks(value) {
  return String(value || '').replace(/[\r\n]+/g, ' ').trim();
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

function isValidPhone(phone) {
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 15;
}

function normalizeWebsiteUrl(url) {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (!['http:', 'https:'].includes(parsed.protocol) || !parsed.hostname.includes('.')) {
      return null;
    }
    return parsed.href;
  } catch {
    return null;
  }
}

async function parseJsonBody(req) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return req.body;
  }
  if (typeof req.body === 'string') {
    return JSON.parse(req.body || '{}');
  }
  const chunks = [];
  let totalBytes = 0;
  for await (const chunk of req) {
    totalBytes += chunk.length;
    if (totalBytes > 32 * 1024) {
      throw new Error('PAYLOAD_TOO_LARGE');
    }
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  return JSON.parse(raw || '{}');
}

function buildEmailContent(lead, meta) {
  const rows = [
    ['Full Name', lead.fullName],
    ['Business Name', lead.businessName],
    ['Work Email', lead.workEmail],
    ['Phone Number', lead.phone],
    ['Business Location', lead.businessLocation],
    ['Website Type', lead.websiteType],
    ['Website URL', lead.websiteUrl || 'Not provided'],
    ['Approximate Budget', lead.budget || 'Not specified'],
    ['Required Features', lead.requiredFeatures || 'Not specified'],
    ['Project Details', lead.message || 'Not specified'],
    ['Form Source', lead.formSource],
    ['Page URL', lead.pageUrl || 'https://marketifyai.in/website-development-company-in-delhi/'],
    ['Submitted At (IST)', meta.submittedAtIst],
    ['Submission ID', meta.submissionId],
  ];

  const textBody = [
    'New Website Development Enquiry - Marketify AI',
    '================================================',
    ...rows.map(([label, val]) => `${label}: ${val}`),
  ].join('\n');

  const htmlRows = rows
    .map(
      ([label, val]) => `
        <tr>
          <td style="padding:10px 14px;border-bottom:1px solid #262626;color:#9ca3af;font-weight:600;width:190px;vertical-align:top;">${escapeHtml(label)}</td>
          <td style="padding:10px 14px;border-bottom:1px solid #262626;color:#f3f4f6;white-space:pre-wrap;">${escapeHtml(val)}</td>
        </tr>`
    )
    .join('');

  const htmlBody = `
    <div style="background:#0d0d0d;padding:24px;font-family:'Segoe UI',Arial,sans-serif;color:#fcfcfc;">
      <div style="max-width:640px;margin:0 auto;background:#151515;border:1px solid #2b2b2b;border-radius:16px;overflow:hidden;">
        <div style="padding:20px 24px;background:#121212;border-bottom:2px solid #11e44f;">
          <div style="font-size:12px;letter-spacing:1.2px;text-transform:uppercase;color:#11e44f;font-weight:700;">Marketify AI &bull; Website Development Lead</div>
          <h2 style="margin:6px 0 0;font-size:20px;color:#fcfcfc;">New Project Enquiry: ${escapeHtml(lead.websiteType)}</h2>
        </div>
        <div style="padding:16px 24px;">
          <table style="width:100%;border-collapse:collapse;font-size:14px;">
            ${htmlRows}
          </table>
        </div>
        <div style="padding:14px 24px;background:#101010;color:#9ca3af;font-size:12px;">
          Reply directly to this email to contact ${escapeHtml(lead.fullName)} at ${escapeHtml(lead.workEmail)}.
        </div>
      </div>
    </div>
  `;

  return { textBody, htmlBody };
}

async function sendViaResend({ to, cc, replyTo, subject, html, text }) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL || 'Marketify AI <onboarding@resend.dev>';

  const payload = {
    from,
    to: [to],
    reply_to: replyTo,
    subject,
    html,
    text,
  };
  if (cc) payload.cc = [cc];

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`RESEND_ERROR_${response.status}: ${errText.slice(0, 200)}`);
  }

  return response.json();
}

async function sendViaSmtp({ to, cc, replyTo, subject, html, text }) {
  const nodemailer = require('nodemailer');

  const user = process.env.SMTP_USER || process.env.GMAIL_USER || process.env.EMAIL_USER;
  const pass = process.env.SMTP_PASS || process.env.GMAIL_APP_PASSWORD || process.env.EMAIL_PASS;
  const host = process.env.SMTP_HOST || 'smtp.gmail.com';
  const port = Number(process.env.SMTP_PORT || 465);
  const secure = process.env.SMTP_SECURE ? process.env.SMTP_SECURE === 'true' : port === 465;

  const fromName = stripHeaderBreaks(process.env.SMTP_FROM_NAME || 'Marketify AI Website Leads');
  const fromEmail = stripHeaderBreaks(process.env.SMTP_FROM_EMAIL || user);

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });

  return transporter.sendMail({
    from: `"${fromName}" <${fromEmail}>`,
    to,
    cc: cc || undefined,
    replyTo,
    subject,
    text,
    html,
  });
}

async function sendViaWebhook(lead, meta) {
  const url = process.env.LEAD_WEBHOOK_URL;
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...lead, ...meta, recipient: process.env.LEAD_TO_EMAIL || 'marketifyai@gmail.com' }),
  });
  if (!response.ok) {
    throw new Error(`WEBHOOK_ERROR_${response.status}`);
  }
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'Method not allowed.' });
  }

  const now = Date.now();
  cleanupMaps(now);

  const clientIp = getClientIp(req);
  const recentHits = ipRateBuckets.get(clientIp) || [];
  if (recentHits.length >= RATE_MAX_REQUESTS) {
    return res.status(429).json({
      ok: false,
      code: 'RATE_LIMITED',
      error: 'Too many requests from your connection. Please wait a few minutes or message us directly on WhatsApp.',
    });
  }

  let body;
  try {
    body = await parseJsonBody(req);
  } catch (err) {
    const status = err.message === 'PAYLOAD_TOO_LARGE' ? 413 : 400;
    return res.status(status).json({
      ok: false,
      code: 'INVALID_PAYLOAD',
      error: 'Invalid enquiry payload submitted.',
    });
  }

  const honeypot = sanitizeText(body.companyFax, 100);
  if (honeypot) {
    return res.status(400).json({
      ok: false,
      code: 'SPAM_DETECTED',
      error: 'Unable to process submission.',
    });
  }

  const formLoadedAt = Number(body.formLoadedAt || 0);
  if (formLoadedAt > 0 && now - formLoadedAt < 1200) {
    return res.status(400).json({
      ok: false,
      code: 'TOO_FAST',
      error: 'Please take a moment to review your details before submitting.',
    });
  }

  const fieldErrors = {};
  const fullName = sanitizeText(body.fullName, 120);
  const businessName = sanitizeText(body.businessName, 150);
  const workEmail = sanitizeText(body.workEmail, 180).toLowerCase();
  const phone = sanitizeText(body.phone, 30);
  const rawUrl = sanitizeText(body.websiteUrl, 250);
  const businessLocation = sanitizeText(body.businessLocation, 120);
  const websiteType = sanitizeText(body.websiteType, 60);
  const budget = sanitizeText(body.budget, 60);
  const requiredFeatures = sanitizeText(body.requiredFeatures, 500);
  const message = sanitizeText(body.message, 2000);
  const privacyConsent = body.privacyConsent === true || body.privacyConsent === 'true';
  const formSource = sanitizeText(body.formSource, 50) || 'landing-page';
  const pageUrl = sanitizeText(body.pageUrl, 300);

  if (fullName.length < 2) fieldErrors.fullName = 'Please enter your full name.';
  if (businessName.length < 2) fieldErrors.businessName = 'Please enter your business name.';
  if (!isValidEmail(workEmail)) fieldErrors.workEmail = 'Please enter a valid work email address.';
  if (!isValidPhone(phone)) fieldErrors.phone = 'Please enter a valid phone number.';
  if (businessLocation.length < 2) fieldErrors.businessLocation = 'Please enter your business location.';
  if (!ALLOWED_WEBSITE_TYPES.has(websiteType)) {
    fieldErrors.websiteType = 'Please select a valid website type.';
  }
  if (budget && !ALLOWED_BUDGETS.has(budget)) {
    fieldErrors.budget = 'Please select a valid budget option.';
  }

  let normalizedUrl = '';
  if (rawUrl) {
    normalizedUrl = normalizeWebsiteUrl(rawUrl);
    if (!normalizedUrl) {
      fieldErrors.websiteUrl = 'Please enter a valid website URL (e.g. https://example.com).';
    }
  }

  if (!privacyConsent) {
    fieldErrors.privacyConsent = 'Please confirm consent so our team can contact you regarding your project.';
  }

  if (Object.keys(fieldErrors).length > 0) {
    return res.status(400).json({
      ok: false,
      code: 'VALIDATION_ERROR',
      error: 'Please check the highlighted fields and try again.',
      fieldErrors,
    });
  }

  const dedupeKey = crypto
    .createHash('sha256')
    .update(`${workEmail}|${phone.replace(/\D/g, '')}|${websiteType}`)
    .digest('hex');

  if (recentSubmissionHashes.has(dedupeKey)) {
    return res.status(409).json({
      ok: false,
      code: 'DUPLICATE_SUBMISSION',
      error: 'We have already received this enquiry moments ago. Please use WhatsApp if you want to add more details.',
    });
  }

  const hasResend = Boolean(process.env.RESEND_API_KEY);
  const hasSmtp = Boolean(
    (process.env.SMTP_USER || process.env.GMAIL_USER || process.env.EMAIL_USER) &&
      (process.env.SMTP_PASS || process.env.GMAIL_APP_PASSWORD || process.env.EMAIL_PASS)
  );
  const hasWebhook = Boolean(process.env.LEAD_WEBHOOK_URL);

  if (!hasResend && !hasSmtp && !hasWebhook) {
    return res.status(503).json({
      ok: false,
      code: 'EMAIL_NOT_CONFIGURED',
      error:
        'Email server credentials (SMTP_USER/SMTP_PASS or RESEND_API_KEY) are not configured in Vercel yet. Click the WhatsApp button below to send your exact enquiry right away:',
    });
  }

  const recipientEmail = stripHeaderBreaks(process.env.LEAD_TO_EMAIL || 'marketifyai@gmail.com');
  const ccEmail = stripHeaderBreaks(process.env.LEAD_CC_EMAIL || '');
  const submissionId = `MKT-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const submittedAtIst = new Date().toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  const lead = {
    fullName,
    businessName,
    workEmail,
    phone,
    websiteUrl: normalizedUrl,
    businessLocation,
    websiteType,
    budget,
    requiredFeatures,
    message,
    formSource,
    pageUrl,
  };

  const { textBody, htmlBody } = buildEmailContent(lead, { submissionId, submittedAtIst });
  const subject = stripHeaderBreaks(
    `New Website Enquiry (${websiteType}) - ${businessName} | Marketify AI`
  );
  const replyTo = stripHeaderBreaks(workEmail);

  try {
    if (hasResend) {
      await sendViaResend({
        to: recipientEmail,
        cc: ccEmail,
        replyTo,
        subject,
        html: htmlBody,
        text: textBody,
      });
    } else if (hasSmtp) {
      await sendViaSmtp({
        to: recipientEmail,
        cc: ccEmail,
        replyTo,
        subject,
        html: htmlBody,
        text: textBody,
      });
    } else {
      await sendViaWebhook(lead, { submissionId, submittedAtIst });
    }

    recentHits.push(now);
    ipRateBuckets.set(clientIp, recentHits);
    recentSubmissionHashes.set(dedupeKey, now);

    return res.status(200).json({
      ok: true,
      submissionId,
      message:
        'Thank you! Your website project enquiry has been submitted successfully. Our team will get in touch with you shortly.',
    });
  } catch (err) {
    console.error('Enquiry email delivery failed:', err.message);
    return res.status(502).json({
      ok: false,
      code: 'EMAIL_DELIVERY_FAILED',
      error:
        'Email server returned an error while sending your enquiry. Send your exact enquiry via WhatsApp below so we receive it immediately:',
    });
  }
};
