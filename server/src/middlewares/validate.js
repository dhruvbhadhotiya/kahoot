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

  if (source === 'query') {
    Object.assign(req.query, result.data);
  } else {
    req[source] = result.data;
  }
  return next();
};
