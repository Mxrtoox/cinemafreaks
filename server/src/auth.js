import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { HttpError } from './errors.js';

/**
 * @typedef {object} StoredUser
 * @property {number} id
 * @property {string} username
 * @property {string} firstName
 * @property {string} lastName
 * @property {string} passwordHash `scrypt$<salt hex>$<key hex>`
 * @property {boolean} isAdmin
 */
/** @typedef {Omit<StoredUser, 'passwordHash'>} PublicUser */

const scryptAsync = promisify(scrypt);
const KEY_LENGTH = 64;
const TOKEN_TTL = '1h';
const USERNAME_PATTERN = /^[A-Za-z0-9._-]{3,30}$/;
const MAX_PASSWORD_LENGTH = 200;
const MAX_NAME_LENGTH = 50;

/**
 * @param {string} password
 * @returns {Promise<string>}
 */
export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = /** @type {Buffer} */ (await scryptAsync(password, salt, KEY_LENGTH));
  return `scrypt$${salt.toString('hex')}$${key.toString('hex')}`;
}

/**
 * Constant-time check of a password against a stored hash.
 * @param {string} password
 * @param {string} passwordHash
 * @returns {Promise<boolean>}
 */
export async function verifyPassword(password, passwordHash) {
  const [scheme, saltHex, keyHex] = String(passwordHash).split('$');
  if (scheme !== 'scrypt' || !saltHex || !keyHex) return false;
  const expected = Buffer.from(keyHex, 'hex');
  const actual = /** @type {Buffer} */ (
    await scryptAsync(password, Buffer.from(saltHex, 'hex'), expected.length)
  );
  return timingSafeEqual(actual, expected);
}

/** Hash of a random password, verified against when the username is unknown so
 *  that "no such user" takes as long as "wrong password". */
const dummyHash = hashPassword(randomBytes(16).toString('hex'));

/**
 * @param {StoredUser} user
 * @returns {PublicUser}
 */
function toPublicUser({ id, username, firstName, lastName, isAdmin }) {
  return { id, username, firstName, lastName, isAdmin };
}

/**
 * @param {unknown} body
 * @returns {{ username: string, password: string, firstName: string, lastName: string }}
 */
function validateRegistration(body) {
  const { username, password, firstName, lastName } = /** @type {any} */ (body ?? {});
  const errors = [];

  if (typeof username !== 'string' || !USERNAME_PATTERN.test(username)) {
    errors.push('username must be 3-30 characters: letters, digits, dot, underscore or dash');
  }
  if (typeof password !== 'string' || password.length < 6) {
    errors.push('password must be at least 6 characters');
  } else if (password.length > MAX_PASSWORD_LENGTH) {
    errors.push(`password must be at most ${MAX_PASSWORD_LENGTH} characters`);
  }
  for (const [field, value] of [['firstName', firstName], ['lastName', lastName]]) {
    if (typeof value !== 'string' || !value.trim()) {
      errors.push(`${field} is required`);
    } else if (value.trim().length > MAX_NAME_LENGTH) {
      errors.push(`${field} must be at most ${MAX_NAME_LENGTH} characters`);
    }
  }

  if (errors.length) throw new HttpError(400, errors.join('; '));
  return { username, password, firstName: firstName.trim(), lastName: lastName.trim() };
}

/**
 * Builds the `/auth` router and the guards used by other routers.
 *
 * @param {{ users: import('./store.js').JsonFileStore<StoredUser>, jwtSecret: string }} deps
 */
export function createAuth({ users, jwtSecret }) {
  /** @param {StoredUser} user */
  const signToken = (user) =>
    jwt.sign(toPublicUser(user), jwtSecret, { algorithm: 'HS256', expiresIn: TOKEN_TTL });

  /**
   * Requires a valid bearer token belonging to a user that still exists.
   * Sets `req.user` to the current stored user, so a role change or removal
   * takes effect immediately rather than when the token expires.
   * @type {import('express').RequestHandler}
   */
  const requireAuth = (req, res, next) => {
    const match = /^Bearer\s+(\S+)$/i.exec(req.get('authorization') ?? '');
    if (!match) throw new HttpError(401, 'Authentication required');

    let payload;
    try {
      payload = jwt.verify(match[1], jwtSecret, { algorithms: ['HS256'] });
    } catch {
      throw new HttpError(401, 'Invalid or expired token');
    }
    const user =
      typeof payload === 'object' ? users.items.find((u) => u.id === payload.id) : undefined;
    if (!user) throw new HttpError(401, 'Invalid or expired token');

    req.user = toPublicUser(user);
    next();
  };

  /** Must run after `requireAuth`. @type {import('express').RequestHandler} */
  const requireAdmin = (req, res, next) => {
    if (!req.user?.isAdmin) throw new HttpError(403, 'Administrator rights required');
    next();
  };

  const router = Router();

  router.post('/login', async (req, res) => {
    const { username, password } = req.body ?? {};
    if (typeof username !== 'string' || typeof password !== 'string' || !username || !password) {
      throw new HttpError(400, 'username and password are required');
    }

    const user = users.items.find((u) => u.username === username);
    const passwordOk =
      password.length <= MAX_PASSWORD_LENGTH &&
      (await verifyPassword(password, user?.passwordHash ?? (await dummyHash)));
    if (!user || !passwordOk) throw new HttpError(401, 'Incorrect username or password');

    res.json({ access_token: signToken(user) });
  });

  router.post('/register', async (req, res) => {
    const { username, password, firstName, lastName } = validateRegistration(req.body);
    const passwordHash = await hashPassword(password);

    // The duplicate check runs inside the serialised update, so two concurrent
    // registrations of the same name cannot both succeed.
    const user = await users.update((draft) => {
      const taken = draft.some((u) => u.username.toLowerCase() === username.toLowerCase());
      if (taken) throw new HttpError(409, 'Username already exists');

      /** @type {StoredUser} */
      const created = {
        id: Math.max(0, ...draft.map((u) => u.id)) + 1,
        username,
        firstName,
        lastName,
        passwordHash,
        isAdmin: false,
      };
      draft.push(created);
      return created;
    });

    res.status(201).json({ access_token: signToken(user) });
  });

  router.get('/me', requireAuth, (req, res) => {
    res.json({ user: req.user });
  });

  return { router, requireAuth, requireAdmin };
}
