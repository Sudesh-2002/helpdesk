import rateLimit from "express-rate-limit";

export const makeLimiter = ({ windowMs, max, message = "Too many requests, try again later", skip, ...rest }) =>
  rateLimit({
    windowMs,
    limit: max,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    skip: skip ?? (() => process.env.NODE_ENV === "test"),
    handler: (req, res) => res.status(429).json({ message }),
    ...rest,
  });

export const apiLimiter = makeLimiter({ windowMs: 15 * 60 * 1000, max: 600 });

export const loginLimiter = makeLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  skipSuccessfulRequests: true,
  message: "Too many login attempts, try again in 15 minutes",
});

export const registerLimiter = makeLimiter({
  windowMs: 60 * 60 * 1000,
  max: 10,
  message: "Too many accounts created from this address, try again later",
});

export const messageLimiter = makeLimiter({
  windowMs: 60 * 1000,
  max: 30,
  keyGenerator: (req) => String(req.user._id),
  message: "You're sending messages too fast",
});