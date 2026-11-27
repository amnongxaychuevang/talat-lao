import { trackError } from '../../infrastructure/monitoring/errorTracker';

const ErrorHandler = (err, req, res, next) => {
  console.error('[Error]:', err.message || err);

  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal Server Error';

  if (err.code === 'P2002') {
    // Unique constraint
    statusCode = 409;
    const target = String(err.meta?.target ?? '');
    if (target.includes('username')) message = 'Username already exists';
    else if (target.includes('sku')) message = 'SKU already exists';
    else if (target.includes('barcode')) message = 'Another product already has this barcode';
    else if (target.includes('payment_ref')) message = 'This slip has already been used for another order';
    else message = 'Record already exists';
  } else if (err.code === 'P2025') {
    statusCode = 404;
    message = 'Record not found in the database';
  } else if (err.code === 'P2003') {
    // Foreign key: the raw message names internal tables, so replace it
    statusCode = 409;
    message = 'This record cannot be removed because it is still referenced by other data';
  } else if (statusCode >= 500 && process.env.NODE_ENV !== 'development') {
    // Unexpected errors carry file paths and query shapes; keep those in the server log.
    message = 'Internal Server Error';
  }

  if (statusCode >= 500) {
    void trackError({
      source: 'server', message: String(err.message || err), stack: err.stack, path: req.originalUrl, method: req.method,
      statusCode, userId: req.user?.userId ?? null, userAgent: String(req.get?.('user-agent') || ''),
    });
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
};

export default ErrorHandler;
