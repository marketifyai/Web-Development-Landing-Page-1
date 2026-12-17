module.exports = function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  const hasResend = Boolean(process.env.RESEND_API_KEY);
  const hasSmtp = Boolean(
    (process.env.SMTP_USER || process.env.GMAIL_USER || process.env.EMAIL_USER) &&
      (process.env.SMTP_PASS || process.env.GMAIL_APP_PASSWORD || process.env.EMAIL_PASS)
  );
  const hasWebhook = Boolean(process.env.LEAD_WEBHOOK_URL);

  let provider = 'none';
  if (hasResend) provider = 'resend';
  else if (hasSmtp) provider = 'smtp';
  else if (hasWebhook) provider = 'webhook';

  return res.status(200).json({
    ok: true,
    emailConfigured: hasResend || hasSmtp || hasWebhook,
    provider,
    recipientMode: process.env.LEAD_TO_EMAIL ? 'custom_env' : 'default_marketifyai_gmail',
  });
};
