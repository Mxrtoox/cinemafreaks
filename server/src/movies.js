import { Router } from 'express';
import { HttpError } from './errors.js';

/**
 * @typedef {object} Movie
 * @property {number} movieId
 * @property {string} title
 * @property {string} releaseDate ISO date, `YYYY-MM-DD`
 * @property {string} director
 * @property {string} imdbLink
 * @property {string} imgSrc
 * @property {string} desc
 */

const MAX_TITLE_LENGTH = 200;
const MAX_DIRECTOR_LENGTH = 200;
const MAX_URL_LENGTH = 2000;
const MAX_DESC_LENGTH = 2000;

/** @param {string} value */
function isIsoDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  // The round trip rejects dates like 2021-02-30 that Date would roll over.
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** @param {string} value */
function isHttpUrl(value) {
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

/** A path such as `/assets/images/x.jpg`; `//host` and `/\host` are not paths. */
/** @param {string} value */
function isRootRelativePath(value) {
  return /^\/(?![/\\])[^\s\\]*$/.test(value);
}

/**
 * Validates a request body and returns only the known movie fields, trimmed.
 * @param {unknown} body
 * @returns {Omit<Movie, 'movieId'>}
 */
export function validateMovie(body) {
  const input = /** @type {Record<string, unknown>} */ (
    body && typeof body === 'object' && !Array.isArray(body) ? body : {}
  );
  const errors = [];

  /**
   * @param {string} field
   * @param {{ required?: boolean, max: number }} rules
   */
  const text = (field, { required = false, max }) => {
    const raw = input[field];
    if (raw === undefined || raw === null) {
      if (required) errors.push(`${field} is required`);
      return '';
    }
    if (typeof raw !== 'string') {
      errors.push(`${field} must be a string`);
      return '';
    }
    const value = raw.trim();
    if (required && !value) errors.push(`${field} is required`);
    if (value.length > max) errors.push(`${field} must be at most ${max} characters`);
    return value;
  };

  const movie = {
    title: text('title', { required: true, max: MAX_TITLE_LENGTH }),
    releaseDate: text('releaseDate', { required: true, max: 10 }),
    director: text('director', { required: true, max: MAX_DIRECTOR_LENGTH }),
    imdbLink: text('imdbLink', { max: MAX_URL_LENGTH }),
    imgSrc: text('imgSrc', { max: MAX_URL_LENGTH }),
    desc: text('desc', { max: MAX_DESC_LENGTH }),
  };

  if (movie.releaseDate && !isIsoDate(movie.releaseDate)) {
    errors.push('releaseDate must be a valid date in YYYY-MM-DD format');
  }
  if (movie.imdbLink && !isHttpUrl(movie.imdbLink)) {
    errors.push('imdbLink must be an http(s) URL');
  }
  if (movie.imgSrc && !isHttpUrl(movie.imgSrc) && !isRootRelativePath(movie.imgSrc)) {
    errors.push('imgSrc must be an http(s) URL or a path starting with /');
  }

  if (errors.length) throw new HttpError(400, [...new Set(errors)].join('; '));
  return movie;
}

/**
 * @param {string} raw
 * @returns {number}
 */
function parseId(raw) {
  const id = /^\d+$/.test(raw) ? Number(raw) : NaN;
  if (!Number.isSafeInteger(id)) throw new HttpError(400, 'Movie id must be a number');
  return id;
}

/**
 * @param {{
 *   movies: import('./store.js').JsonFileStore<Movie>,
 *   requireAuth: import('express').RequestHandler,
 *   requireAdmin: import('express').RequestHandler,
 * }} deps
 */
export function createMoviesRouter({ movies, requireAuth, requireAdmin }) {
  const router = Router();
  const admin = [requireAuth, requireAdmin];

  router.get('/', (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const result = q
      ? movies.items.filter(
          (m) => m.title.toLowerCase().includes(q) || m.director.toLowerCase().includes(q),
        )
      : movies.items;
    res.json({ movies: result });
  });

  router.get('/:id', (req, res) => {
    const id = parseId(req.params.id);
    const movie = movies.items.find((m) => m.movieId === id);
    if (!movie) throw new HttpError(404, 'Movie not found');
    res.json({ movie });
  });

  router.post('/', admin, async (req, res) => {
    const fields = validateMovie(req.body);
    const movie = await movies.update((draft) => {
      // Ids are never reused within the current list and never renumbered.
      const created = { movieId: Math.max(0, ...draft.map((m) => m.movieId)) + 1, ...fields };
      draft.push(created);
      return created;
    });
    res.status(201).json({ movie });
  });

  router.put('/:id', admin, async (req, res) => {
    const id = parseId(req.params.id);
    const fields = validateMovie(req.body);
    const movie = await movies.update((draft) => {
      const index = draft.findIndex((m) => m.movieId === id);
      if (index === -1) throw new HttpError(404, 'Movie not found');
      draft[index] = { movieId: id, ...fields };
      return draft[index];
    });
    res.json({ movie });
  });

  router.delete('/:id', admin, async (req, res) => {
    const id = parseId(req.params.id);
    await movies.update((draft) => {
      const index = draft.findIndex((m) => m.movieId === id);
      if (index === -1) throw new HttpError(404, 'Movie not found');
      draft.splice(index, 1);
    });
    res.status(204).end();
  });

  return router;
}
