# Marketify AI — Website Development Landing Page

Dedicated Google Ads landing page for Marketify AI Website Development Services (`/website-development-company-in-delhi/`), structured in a clean flat root layout ready for GitHub → Vercel deployment with both server-side email delivery (`marketifyai@gmail.com`) and direct WhatsApp enquiry support.

## Project Files

- `index.html` — Main SEO & conversion-focused landing page
- `styles.css` — Marketify AI dark theme & mobile-first responsive CSS
- `main.js` — Form validation, direct WhatsApp quote builder, UI controls, and configurable GTM/Google Ads conversion tracking
- `privacy-policy.html` — Dedicated Privacy Policy page
- `terms-and-conditions.html` — Dedicated Terms & Conditions page
- `404.html` — Custom 404 fallback page
- `website-mockup-hero.svg` & `ui-ux-wireframe.svg` — Local visual illustrations
- `marketify-ai-favicon.png` — Verified Marketify AI favicon
- `api/enquiry.js` — Vercel Serverless Function (`POST /api/enquiry`) sending email leads via Gmail/SMTP (`nodemailer`), Resend API, or optional webhook
- `api/health.js` — Safe environment check endpoint (`GET /api/health`)
- `vercel.json` — Clean URLs, `/website-development-company-in-delhi/` rewrites, and security headers
- `package.json` — `nodemailer` dependency for `/api/enquiry`
- `robots.txt` & `sitemap.xml` — Search engine directives

## 1. Deploy via GitHub + Vercel

1. Push all files in this folder to your GitHub repository.
2. In Vercel, click **Add New Project** and import your GitHub repository (leave **Framework Preset** as `Other`).
3. Add Email Environment Variables in **Vercel Dashboard → Project → Settings → Environment Variables** (see Section 2).
4. Deploy. Both `/` and `/website-development-company-in-delhi/` will serve the page cleanly.

## 2. Configure Form Email Delivery to `marketifyai@gmail.com`

Until Vercel environment variables are added, visitors can still send their filled enquiry directly via the built-in **Send Enquiry on WhatsApp** button (`+91 9899592588`). To activate automatic email delivery to `marketifyai@gmail.com`:

### Option A: Gmail SMTP (using `marketifyai@gmail.com`)

1. Enable **2-Step Verification** on the `marketifyai@gmail.com` Google account.
2. Generate a 16-character **App Password** at `https://myaccount.google.com/apppasswords`.
3. Add these Environment Variables in Vercel and **Redeploy**:
   - `LEAD_TO_EMAIL` = `marketifyai@gmail.com`
   - `SMTP_HOST` = `smtp.gmail.com`
   - `SMTP_PORT` = `465`
   - `SMTP_SECURE` = `true`
   - `SMTP_USER` = `marketifyai@gmail.com`
   - `SMTP_PASS` = `<your-16-char-app-password>`
   - `SMTP_FROM_NAME` = `Marketify AI Website Leads`
   - `SMTP_FROM_EMAIL` = `marketifyai@gmail.com`

*(Note: `GMAIL_USER`/`GMAIL_APP_PASSWORD`, `EMAIL_USER`/`EMAIL_PASS`, `RESEND_API_KEY`, and `LEAD_WEBHOOK_URL` are also supported.)*

### Option B: Resend HTTP API

1. Create an API key at `https://resend.com`.
2. Add Environment Variables in Vercel and **Redeploy**:
   - `LEAD_TO_EMAIL` = `marketifyai@gmail.com`
   - `RESEND_API_KEY` = `re_...`
   - `RESEND_FROM_EMAIL` = `Marketify AI <onboarding@resend.dev>`

### Verify Setup After Deploy

Open `https://<your-vercel-domain>/api/health` and confirm `"emailConfigured": true`.

## 3. Configure Google Tag Manager / Google Ads Tracking

Edit `window.MARKETIFY_TRACKING_CONFIG` at the top of `main.js` to set your `gtmId` (e.g. `GTM-NSXDBCN6` observed on `marketifyai.in`) or `googleAdsConversionId` and `googleAdsConversionLabel`.
