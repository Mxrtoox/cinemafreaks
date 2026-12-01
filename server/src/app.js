import path from 'node:path';
import cors from 'cors';
import express from 'express';
import { createAuth } from './auth.js';
import { HttpError } from './errors.js';
import { createMoviesRouter } from './movies.js';
import { rateLimit } from './rateLimit.js';
import { JsonFileStore } from './store.js';

/**
 * Loads the data files and builds the Express app. Does not listen, so tests
 * can mount it on an ephemeral port.
 *
 * @param {import('./config.js').Config} config
 * @returns {Promise<import('express').Express>}
 */
export async function createApp(config) {
  const [movies, users] = await Promise.all([
    JsonFileStore.open(path.join(config.dataDir, 'movies.json'), 'movies'),
    JsonFileStore.open(path.join(config.dataDir, 'users.json'), 'users'),
  ]);
  const auth = createAuth({ users, jwtSecret: config.jwtSecret });

  const app = express();
  app.disable('x-powered-by');

  if (config.logRequests) app.use(logRequests);
  app.use(cors({ origin: config.corsOrigins }));
  app.use(express.json({ limit: '100kb' }));

  app.get('/health', (req, res) => {
    res.json({ status: 'ok' });
  });
  app.use('/auth', rateLimit({ max: config.authRateLimit }), auth.router);
  app.use(
    '/movies',
    createMoviesRouter({
      movies,
      requireAuth: auth.requireAuth,
      requireAdmin: auth.requireAdmin,
    }),
  );

  app.use((req, res) => {
    sendError(res, 404, 'Not found');
  });
  app.use(handleError);

  return app;
}

/**
 * @param {import('express').Response} res
 * @param {number} status
 * @param {string} message
 */
function sendError(res, status, message) {
  res.status(status).json({ status, message });
}

/** Logs method, path (no query string, body or headers), status and duration.
 *  @type {import('express').RequestHandler} */
function logRequests(req, res, next) {
  const startedAt = performance.now();
  // Captured now: inside a mounted router req.path loses its prefix.
  const route = `${req.method} ${req.path}`;
  res.on('finish', () => {
    const ms = (performance.now() - startedAt).toFixed(1);
    console.log(`${route} ${res.statusCode} ${ms}ms`);
  });
  next();
}

/** @type {import('express').ErrorRequestHandler} */
function handleError(err, req, res, next) {
  if (res.headersSent) return next(err);

  if (err instanceof HttpError) return sendError(res, err.status, err.message);
  // Errors raised by express.json()
  if (err?.type === 'entity.parse.failed') return sendError(res, 400, 'Malformed JSON body');
  if (err?.type === 'entity.too.large') return sendError(res, 413, 'Request body is too large');
  if (err?.expose && err.status >= 400 && err.status < 500) {
    return sendError(res, err.status, 'Bad request');
  }

  console.error(`${req.method} ${req.originalUrl.split('?')[0]} failed:`, err);
  sendError(res, 500, 'Internal server error');
}
