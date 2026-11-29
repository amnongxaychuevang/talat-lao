import 'dotenv/config';
import http from 'http';

import { app, corsOrigins } from './app';
import { trackError } from './infrastructure/monitoring/errorTracker';
import errorLogRepository from './infrastructure/repositories/ErrorLogRepository';
import shippingRepository from './infrastructure/repositories/ShippingRepository';
import chatSocketServer from './infrastructure/realtime/ChatSocketServer';
import { startUnpaidOrderJob } from './infrastructure/jobs/cancelUnpaidOrders';
import { startStockAlertJob } from './infrastructure/jobs/stockAlerts';
import { startCartReminderJob } from './infrastructure/jobs/cartReminders';
import { startReviewInviteJob } from './infrastructure/jobs/reviewInvites';
import { startFacebookCommentJob } from './infrastructure/jobs/facebookComments';

process.on('unhandledRejection', (reason: any) => {
  console.error('Unhandled promise rejection:', reason);
  void trackError({ source: 'server', message: `Unhandled rejection: ${reason?.message ?? String(reason)}`, stack: reason?.stack });
});
process.on('uncaughtException', (err) => {
  console.error('Uncaught exception:', err);
  // Record it, then stop: the process may be in a broken state (the container/dev runner restarts it).
  void trackError({ source: 'server', message: `Uncaught exception: ${err.message}`, stack: err.stack }).finally(() => process.exit(1));
  setTimeout(() => process.exit(1), 2000).unref();
});

const PORT = Number(process.env.PORT || 4000);
const server = http.createServer(app);
chatSocketServer.attach(server, corsOrigins);

server.listen(PORT, async () => {
  await shippingRepository.ensureDefaults().catch((err) => console.error('Failed to seed shipping rates:', err));
  // Unpaid online bills give their stock back after the hours set in the shop settings.
  startUnpaidOrderJob();
  // People waiting for sold-out products are told when stock is back (every 10 minutes).
  startStockAlertJob();
  // A forgotten cart (signed-in customer, a day untouched) gets one reminder.
  startCartReminderJob();
  startReviewInviteJob();
  startFacebookCommentJob();
  // Fixed errors not seen for 90 days are dropped.
  errorLogRepository.removeOldResolved(90).catch((err) => console.error('Error log clean-up failed:', err));
  console.log(`Server is running on port ${PORT}`);
});
