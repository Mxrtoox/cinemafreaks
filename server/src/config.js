import path from 'node:path';

export const DEV_JWT_SECRET = 'dev-only-insecure-jwt-secret';
/** Seed data committed to the repository; never written to at runtime. */
export const SEED_DIR = path.resolve(import.meta.dirname, '../data');
/** Git-ignored working copy, created from the seeds on first start. */
const DEFAULT_DATA_DIR = path.resolve(import.meta.dirname, '../.data');

/**
 * @typedef {object} Config
 * @property {number} port
 * @property {string} jwtSecret
 * @property {string[]} corsOrigins
 * @property {string} dataDir absolute path of the directory with movies.json / users.json
 * @property {number} authRateLimit max requests per minute per IP on /auth/*, 0 disables
 * @property {boolean} logRequests
 */

/**
 * Builds the configuration from environment variables, falling back to dev defaults.
 * @param {NodeJS.ProcessEnv} [env]
 * @returns {Config}
 */
export function loadConfig(env = process.env) {
  const jwtSecret = env.JWT_SECRET || DEV_JWT_SECRET;
  if (jwtSecret === DEV_JWT_SECRET) {
    if (env.NODE_ENV === 'production') {
      throw new Error('JWT_SECRET must be set when NODE_ENV=production');
    }
    console.warn('[config] JWT_SECRET is not set, using the insecure development default');
  }

  return {
    port: toInteger(env.PORT, 8000, 'PORT'),
    jwtSecret,
    corsOrigins: (env.CORS_ORIGIN || 'http://localhost:3010')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
    dataDir: env.DATA_DIR ? path.resolve(env.DATA_DIR) : DEFAULT_DATA_DIR,
    authRateLimit: toInteger(env.AUTH_RATE_LIMIT, 20, 'AUTH_RATE_LIMIT'),
    logRequests: true,
  };
}

/**
 * @param {string | undefined} value
 * @param {number} fallback
 * @param {string} name
 */
function toInteger(value, fallback, name) {
  if (value === undefined || value === '') return fallback;
  const number = Number(value);
  if (!Number.isInteger(number) || number < 0) {
    throw new Error(`${name} must be a non-negative integer, got "${value}"`);
  }
  return number;
}
