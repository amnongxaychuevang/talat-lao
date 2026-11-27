import errorLogRepository from '../../infrastructure/repositories/ErrorLogRepository';
import { trackError } from '../../infrastructure/monitoring/errorTracker';
import { audit, idParam, pageParams } from './http';

class ErrorLogController {
  /** Admin: the error log, open ones first by default. */
  async list(req: any, res: any, next: any) {
    try {
      const { page, limit } = pageParams(req.query, 20);
      const status = ['open', 'resolved', 'all'].includes(req.query.status) ? req.query.status : 'open';
      res.json({ success: true, data: await errorLogRepository.list({ status, source: req.query.source, page, limit }) });
    } catch (error) {
      next(error);
    }
  }

  /** Admin: mark fixed (or open again). */
  async setResolved(req: any, res: any, next: any) {
    try {
      const errorId = idParam(req.params.id);
      const resolved = req.body.resolved !== false;
      const row = await errorLogRepository.setResolved(errorId, resolved);
      audit(req, 'update', 'error_log', errorId, { resolved });
      res.json({ success: true, data: { error: row } });
    } catch (error) {
      next(error);
    }
  }

  /** Anyone's browser: a page crashed. Recorded and answered at once; the visitor never waits on it. */
  async reportClient(req: any, res: any) {
    void trackError({
      source: 'browser', message: req.body.message, stack: req.body.stack, path: req.body.path,
      userId: req.user?.userId ?? null, userAgent: String(req.get('user-agent') || ''),
    });
    res.status(202).json({ success: true });
  }
}

export default new ErrorLogController();
