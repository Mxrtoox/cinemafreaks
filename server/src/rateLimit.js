import { HttpError } from './errors.js';

/**
 * Minimal fixed-window, in-memory rate limiter keyed by client IP.
 * Good enough for a single-process hobby server; state is lost on restart.
 *
 * @param {{ max: number, windowMs?: number }} options `max` of 0 disables the limit
 * @returns {import('express').RequestHandler}
 */
export function rateLimit({ max, windowMs = 60_000 }) {
  if (!max) return (req, res, next) => next();

  /** @type {Map<string, { count: number, resetAt: number }>} */
  const hits = new Map();

  return (req, res, next) => {
    const now = Date.now();
    if (hits.size > 5_000) {
      for (const [key, entry] of hits) if (entry.resetAt <= now) hits.delete(key);
    }

    const ip = req.ip ?? 'unknown';
    let entry = hits.get(ip);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(ip, entry);
    }
    entry.count += 1;

    if (entry.count > max) {
      res.set('Retry-After', String(Math.ceil((entry.resetAt - now) / 1000)));
      throw new HttpError(429, 'Too many requests, please try again later');
    }
    next();
  };
}
