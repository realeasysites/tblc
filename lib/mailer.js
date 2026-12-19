// lib/mailer.js
// Optional email notification whenever a new lead comes in.
// Two ways to send, checked in this order:
//   1. RESEND_API_KEY  -> Resend's email API over HTTPS (works on any Render
//      plan; recommended).
//   2. SMTP_HOST/USER/PASS -> regular SMTP (Render blocks SMTP ports on Free
//      web services, so this only works on a paid instance).
// If neither is set, this quietly does nothing — leads are always saved to
// the database regardless of email.

const nodemailer = require('nodemailer');

function getTransporter() {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) return null;

  return nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT) || 587,
    secure: Number(SMTP_PORT) === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });
}

// Sends one plain-text email by whichever method is configured.
async function send({ subject, text }) {
  const to = process.env.NOTIFY_EMAIL;
  if (!to) return;

  if (process.env.RESEND_API_KEY) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM || 'Website Leads <onboarding@resend.dev>',
        to: to.split(',').map((s) => s.trim()).filter(Boolean),
        subject,
        text,
      }),
    });
    if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
    return;
  }

  const transporter = getTransporter();
  if (!transporter) return;
  await transporter.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to,
    subject,
    text,
  });
}

async function sendLeadNotification(lead) {

  const subject = `New quote request: ${lead.name} (${lead.service || 'general'})`;
  const text = [
    `New lead from the TBLC website`,
    ``,
    `Name: ${lead.name}`,
    `Phone: ${lead.phone}`,
    `Email: ${lead.email || '-'}`,
    `Address: ${lead.address || '-'}`,
    `Service: ${lead.service || '-'}`,
    `Property size: ${lead.property_size || '-'}`,
    `Message: ${lead.message || '-'}`,
    ``,
    `Submitted: ${lead.created_at}`,
  ].join('\n');

  await send({ subject, text });
}

async function sendApplicationNotification(a) {

  const text = [
    `New job application from the TBLC website`,
    ``,
    `Name: ${a.name}`,
    `Phone: ${a.phone}`,
    `Email: ${a.email || '-'}`,
    `Town: ${a.town || '-'}`,
    `Position: ${a.position || '-'}`,
    `Experience: ${a.experience || '-'}`,
    `Valid driver's license: ${a.drivers_license || '-'}`,
    `Available to start: ${a.start_date || '-'}`,
    `About: ${a.about || '-'}`,
    ``,
    `Submitted: ${a.created_at}`,
  ].join('\n');

  await send({ subject: `New job application: ${a.name} (${a.position || 'general'})`, text });
}

module.exports = { sendLeadNotification, sendApplicationNotification };
