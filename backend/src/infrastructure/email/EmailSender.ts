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

const NETWORK_CODES = new Set(['ECONNECTION', 'ETIMEDOUT', 'ESOCKET', 'ECONNRESET', 'EDNS', 'ECONNREFUSED']);

/** Worth trying again: the connection failed, or the mail server said "busy, try later" (4xx). */
export const isTransientMailError = (err: any) =>
  NETWORK_CODES.has(err?.code) || (typeof err?.responseCode === 'number' && err.responseCode >= 400 && err.responseCode < 500);

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Sends one e-mail. A passing network or mail-server hiccup is tried again (after 2 s, then 15 s);
 * a permanent refusal (bad address, 5xx) is not.
 */
export async function sendEmail(to: string, mail: { subject: string; text: string; html: string }, fromName?: string, delaysMs: number[] = [2_000, 15_000]) {
  if (!isEmailEnabled()) return false;
  const from = fromName ? { name: fromName, address: process.env.MAIL_FROM as string } : (process.env.MAIL_FROM as string);
  for (let attempt = 0; ; attempt++) {
    try {
      await transport().sendMail({ from, to, subject: mail.subject, text: mail.text, html: mail.html });
      return true;
    } catch (err) {
      if (attempt >= delaysMs.length || !isTransientMailError(err)) throw err;
      await pause(delaysMs[attempt]!);
    }
  }
}

/** The address customers open (links in e-mails). */
export const shopUrl = () => (process.env.PUBLIC_URL || (process.env.CORS_ORIGIN || '').split(',')[0] || 'http://localhost:3000').replace(/\/$/, '');
