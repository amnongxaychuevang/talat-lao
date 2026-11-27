import errorLogRepository, { type ErrorEntry } from '../repositories/ErrorLogRepository';
import { isEmailEnabled, sendEmail, shopUrl } from '../email/EmailSender';

// Records an error and, the first time a kind of error appears, e-mails ALERT_EMAIL (when set).
// Never throws: tracking must not turn one failure into two.

const MAX_ALERTS_PER_HOUR = 10;
let alertWindowStart = Date.now();
let alertsInWindow = 0;

const mayAlert = () => {
  if (Date.now() - alertWindowStart > 3_600_000) {
    alertWindowStart = Date.now();
    alertsInWindow = 0;
  }
  return alertsInWindow++ < MAX_ALERTS_PER_HOUR;
};

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

export async function trackError(entry: ErrorEntry) {
  try {
    const { isNew } = await errorLogRepository.record(entry);
    const to = process.env.ALERT_EMAIL;
    if (isNew && to && isEmailEnabled() && mayAlert()) {
      const where = `${entry.source}${entry.path ? ' · ' + entry.path.split('?')[0] : ''}`;
      const link = `${shopUrl()}/admin/error-logs`;
      await sendEmail(to, {
        subject: `New error: ${entry.message.slice(0, 80)}`,
        text: `A new kind of error happened (${where}):\n\n${entry.message.slice(0, 500)}\n\nDetails: ${link}`,
        html: `<p>A new kind of error happened (${esc(where)}):</p><pre style="white-space:pre-wrap">${esc(entry.message.slice(0, 500))}</pre><p><a href="${esc(link)}">Open the error log</a></p>`,
      });
    }
  } catch (err) {
    console.error('Could not record an error:', err);
  }
}
