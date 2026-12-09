import { z } from 'zod';
import { AppError } from '../utils/AppError.js';

/**
 * Validate a request part with a Zod schema and replace it with the parsed value.
 * @param {import('zod').ZodTypeAny} schema
 * @param {'body'|'query'|'params'} source
 */
export const validate = (schema, source = 'body') => (req, _res, next) => {
  const result = schema.safeParse(req[source]);

  if (!result.success) {
    const details = result.error.issues.map((issue) => ({
      field: issue.path.join('.') || source,
      message: issue.message,
    }));
    return next(
      new AppError(400, 'VALIDATION_ERROR', 'Please check the highlighted fields.', details),
    );
  }

  // express-mongo-sanitize rebuilds req.query on access, so parsed query data
  // is stored separately and read via req.validated.query in controllers.
  req.validated = req.validated || {};
  req.validated[source] = result.data;

  if (source !== 'query') {
    req[source] = result.data;
  }
  return next();
};
