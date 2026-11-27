import nodemailer, { type Transporter } from 'nodemailer';

// Any SMTP account (Gmail app password, Brevo, Mailgun, the host's mail…). Without SMTP_HOST and
// MAIL_FROM, e-mail is off and nothing is sent; the shop still works.
let transporter: Transporter | null = null;

export const isEmailEnabled = () => !!(process.env.SMTP_HOST && process.env.MAIL_FROM);

function transport() {
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT || 587);
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: process.env.SMTP_SECURE ? process.env.SMTP_SECURE === 'true' : port === 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    });
  }
  return transporter;
}

export async function sendEmail(to: string, mail: { subject: string; text: string; html: string }, fromName?: string) {
  if (!isEmailEnabled()) return false;
  const from = fromName ? { name: fromName, address: process.env.MAIL_FROM as string } : (process.env.MAIL_FROM as string);
  await transport().sendMail({ from, to, subject: mail.subject, text: mail.text, html: mail.html });
  return true;
}

/** The address customers open (links in e-mails). */
export const shopUrl = () => (process.env.PUBLIC_URL || (process.env.CORS_ORIGIN || '').split(',')[0] || 'http://localhost:3000').replace(/\/$/, '');
