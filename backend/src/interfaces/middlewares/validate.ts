import { ZodSchema } from 'zod';

/**
 * Validates req.body (or req.query) against a zod schema before the request reaches
 * the controller. On failure, responds 400 with a field-level error list.
 *
 * Usage: router.post('/foo', validate(fooSchema), controller.create)
 *        router.get('/foo', validate(fooQuerySchema, 'query'), controller.list)
 */
const validate = (schema: ZodSchema, source: 'body' | 'query' = 'body') => {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: result.error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      });
    }
    // req.query is read-only in Express 5, so parsed query values go on req.validatedQuery.
    if (source === 'body') req.body = result.data;
    else req.validatedQuery = result.data;
    next();
  };
};

export default validate;
