import rateLimit from 'express-rate-limit';

const handler = (_req, res) => {
  res.status(429).json({
    success: false,
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many requests. Please wait a moment and try again.',
    },
  });
};

const base = {
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler,
};

export const authLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  max: 30,
});

export const joinLimiter = rateLimit({
  ...base,
  // A classroom behind one NAT can legitimately join 300 players in a minute,
  // and the load test does the same from localhost.
  windowMs: 60 * 1000,
  max: 500,
});

export const uploadLimiter = rateLimit({
  ...base,
  windowMs: 60 * 1000,
  max: 20,
});

export const aiLimiter = rateLimit({
  ...base,
  windowMs: 60 * 60 * 1000,
  max: 10,
});
