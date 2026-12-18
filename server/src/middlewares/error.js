import { AppError } from '../utils/AppError.js';
import { logger } from '../utils/logger.js';

const normalizeZod = (error) =>
  error.issues?.map((issue) => ({
    field: issue.path.join('.'),
    message: issue.message,
  }));

// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  let status = 500;
  let code = 'INTERNAL_ERROR';
  let message = 'Something went wrong. Please try again.';
  let details;

  if (err instanceof AppError) {
    status = err.status;
    code = err.code;
    message = err.message;
    details = err.details;
  } else if (err?.name === 'ZodError') {
    status = 400;
    code = 'VALIDATION_ERROR';
    message = 'Please check the highlighted fields.';
    details = normalizeZod(err);
  } else if (err?.name === 'ValidationError' && err.errors) {
    status = 400;
    code = 'VALIDATION_ERROR';
    message = 'Some fields are invalid.';
    details = Object.values(err.errors).map((item) => ({
      field: item.path,
      message: item.message,
    }));
  } else if (err?.name === 'CastError') {
    status = 404;
    code = 'NOT_FOUND';
    message = 'That resource does not exist.';
    logger.warn(
      `CastError on "${err.path}" with value "${err.value}" (${err.model?.modelName || 'unknown model'}).`,
    );
  } else if (err?.code === 11000) {
    status = 409;
    code = 'CONFLICT';
    const field = Object.keys(err.keyPattern || {})[0];
    message = field === 'email' ? 'An account with this email already exists.' : 'That value is already taken.';
  } else if (err?.name === 'MulterError') {
    status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    code = err.code === 'LIMIT_FILE_SIZE' ? 'FILE_TOO_LARGE' : 'UPLOAD_ERROR';
    message = err.code === 'LIMIT_FILE_SIZE' ? 'That file is too large.' : 'The file could not be uploaded.';
  } else if (err?.name === 'JsonWebTokenError' || err?.name === 'TokenExpiredError') {
    status = 401;
    code = 'TOKEN_INVALID';
    message = 'Your session has expired. Sign in again.';
  } else if (err?.type === 'entity.parse.failed') {
    status = 400;
    code = 'INVALID_JSON';
    message = 'Request body is not valid JSON.';
  } else if (err?.type === 'entity.too.large') {
    status = 413;
    code = 'PAYLOAD_TOO_LARGE';
    message = 'Request body is too large.';
  } else if (err?.type === 'charset.unsupported' || err?.type === 'encoding.unsupported') {
    status = 415;
    code = 'UNSUPPORTED_ENCODING';
    message = 'That request encoding is not supported.';
  } else if (Number.isInteger(err?.status) && err.status >= 400 && err.status < 500) {
    status = err.status;
    code = 'BAD_REQUEST';
    message = 'That request could not be read.';
  }

  if (status >= 500) {
    logger.error(`${req.method} ${req.originalUrl}`, err);
  }

  const payload = { success: false, error: { code, message } };
  if (details) payload.error.details = details;
  return res.status(status).json(payload);
};
