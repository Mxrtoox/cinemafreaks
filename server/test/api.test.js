import assert from 'node:assert/strict';
import { cp, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app.js';

const SEED_DIR = path.resolve(import.meta.dirname, 'fixtures');
const JWT_SECRET = 'test-secret';

/**
 * Starts the app on an ephemeral port. Unless a `dataDir` is given, it runs
 * against a throwaway copy of the seeds.
 * @param {Partial<import('../src/config.js').Config>} [overrides]
 */
async function startServer(overrides = {}) {
  const dataDir = overrides.dataDir ?? (await mkdtemp(path.join(tmpdir(), 'cinema-freaks-')));
  if (!overrides.dataDir) await cp(SEED_DIR, dataDir, { recursive: true });

  const app = await createApp({
    port: 0,
    jwtSecret: JWT_SECRET,
    corsOrigins: ['http://localhost:3010'],
    dataDir,
    authRateLimit: 0,
    logRequests: false,
    ...overrides,
  });
  const server = await new Promise((resolve) => {
    const listening = app.listen(0, '127.0.0.1', () => resolve(listening));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  /**
   * @param {string} method
   * @param {string} url
   * @param {{ body?: unknown, token?: string, rawBody?: string }} [options]
   */
  const api = async (method, url, { body, token, rawBody } = {}) => {
    const headers = {};
    if (body !== undefined || rawBody !== undefined) headers['content-type'] = 'application/json';
    if (token) headers.authorization = `Bearer ${token}`;
    const res = await fetch(baseUrl + url, {
      method,
      headers,
      body: rawBody ?? (body === undefined ? undefined : JSON.stringify(body)),
    });
    const text = await res.text();
    return { status: res.status, headers: res.headers, body: text ? JSON.parse(text) : null };
  };

  const login = async (username, password) => {
    const res = await api('POST', '/auth/login', { body: { username, password } });
    assert.equal(res.status, 200, `login as ${username} failed`);
    return res.body.access_token;
  };

  const readData = async (name) => JSON.parse(await readFile(path.join(dataDir, name), 'utf8'));

  const stop = async ({ keepData = false } = {}) => {
    await new Promise((resolve) => server.close(resolve));
    if (!keepData) await rm(dataDir, { recursive: true, force: true });
  };

  return { api, login, readData, stop, dataDir, baseUrl };
}

/** Asserts the uniform error shape. */
function assertError(res, status, message) {
  assert.equal(res.status, status);
  assert.equal(res.body.status, status);
  assert.equal(typeof res.body.message, 'string');
  assert.deepEqual(Object.keys(res.body).sort(), ['message', 'status']);
  if (message instanceof RegExp) assert.match(res.body.message, message);
  else if (message) assert.equal(res.body.message, message);
}

const validMovie = {
  title: 'Alien',
  releaseDate: '1979-05-25',
  director: 'Ridley Scott',
  imdbLink: 'https://www.imdb.com/title/tt0078748/',
  imgSrc: '',
  desc: 'In space no one can hear you scream.',
};

describe('API', () => {
  /** @type {Awaited<ReturnType<typeof startServer>>} */
  let server;
  let seedSnapshot;
  let adminToken;
  let userToken;

  const readSeeds = async () =>
    Promise.all(['movies.json', 'users.json'].map((f) => readFile(path.join(SEED_DIR, f), 'utf8')));

  before(async () => {
    seedSnapshot = await readSeeds();
    server = await startServer();
    adminToken = await server.login('admin', 'admin');
    userToken = await server.login('test', '123');
  });

  after(async () => {
    await server.stop();
    assert.deepEqual(await readSeeds(), seedSnapshot, 'tests must not modify the seed files');
  });

  describe('general', () => {
    test('GET /health', async () => {
      const res = await server.api('GET', '/health');
      assert.equal(res.status, 200);
      assert.deepEqual(res.body, { status: 'ok' });
      assert.equal(res.headers.get('x-powered-by'), null);
    });

    test('unknown route is a 404 in the error shape', async () => {
      assertError(await server.api('GET', '/nope'), 404);
      assertError(await server.api('PUT', '/movies', { body: validMovie, token: adminToken }), 404);
    });

    test('malformed JSON is a 400 in the error shape', async () => {
      const res = await server.api('POST', '/auth/login', { rawBody: '{"username": ' });
      assertError(res, 400, /JSON/);
    });

    test('oversized body is rejected', async () => {
      const res = await server.api('POST', '/auth/login', {
        body: { username: 'admin', password: 'x'.repeat(200_000) },
      });
      assertError(res, 413);
    });

    test('CORS allows the configured origin only', async () => {
      const allowed = await fetch(`${server.baseUrl}/health`, {
        headers: { origin: 'http://localhost:3010' },
      });
      assert.equal(allowed.headers.get('access-control-allow-origin'), 'http://localhost:3010');

      const denied = await fetch(`${server.baseUrl}/health`, {
        headers: { origin: 'http://evil.example' },
      });
      assert.equal(denied.headers.get('access-control-allow-origin'), null);

      const preflight = await fetch(`${server.baseUrl}/movies/1`, {
        method: 'OPTIONS',
        headers: {
          origin: 'http://localhost:3010',
          'access-control-request-method': 'PUT',
          'access-control-request-headers': 'authorization,content-type',
        },
      });
      assert.equal(preflight.status, 204);
      assert.match(preflight.headers.get('access-control-allow-methods'), /PUT/);
      assert.match(preflight.headers.get('access-control-allow-headers'), /authorization/i);
    });
  });

  describe('auth', () => {
    test('seed logins work', async () => {
      for (const [username, password] of [
        ['admin', 'admin'],
        ['test', '123'],
        ['kol', '123456a'],
        ['test1', 'test11'],
      ]) {
        const res = await server.api('POST', '/auth/login', { body: { username, password } });
        assert.equal(res.status, 200, username);
        assert.equal(typeof res.body.access_token, 'string');
        assert.deepEqual(Object.keys(res.body), ['access_token']);
      }
    });

    test('token is HS256, expires in 1h and carries no password', async () => {
      const { header } = jwt.decode(adminToken, { complete: true });
      assert.equal(header.alg, 'HS256');

      const { iat, exp, ...claims } = jwt.verify(adminToken, JWT_SECRET);
      assert.equal(exp - iat, 3600);
      assert.deepEqual(claims, {
        id: 1,
        username: 'admin',
        firstName: 'admin',
        lastName: 'admin',
        isAdmin: true,
      });
      assert.equal(jwt.verify(userToken, JWT_SECRET).isAdmin, false);
    });

    test('login failures', async () => {
      const wrongPassword = await server.api('POST', '/auth/login', {
        body: { username: 'admin', password: 'nope' },
      });
      assertError(wrongPassword, 401, 'Incorrect username or password');

      const unknownUser = await server.api('POST', '/auth/login', {
        body: { username: 'ghost', password: 'admin' },
      });
      assertError(unknownUser, 401, 'Incorrect username or password');

      assertError(await server.api('POST', '/auth/login', { body: { username: 'admin' } }), 400);
      assertError(await server.api('POST', '/auth/login', { body: { password: 'admin' } }), 400);
      assertError(await server.api('POST', '/auth/login', { body: {} }), 400);
      assertError(await server.api('POST', '/auth/login'), 400);
      assertError(
        await server.api('POST', '/auth/login', { body: { username: ['admin'], password: {} } }),
        400,
      );
    });

    test('register creates a non-admin user with a hashed password', async () => {
      const res = await server.api('POST', '/auth/register', {
        body: {
          username: 'new.user-1',
          password: 'secret-pass',
          firstName: ' New ',
          lastName: 'User',
          isAdmin: true,
        },
      });
      assert.equal(res.status, 201);
      assert.deepEqual(Object.keys(res.body), ['access_token']);
      const payload = jwt.verify(res.body.access_token, JWT_SECRET);
      assert.equal(payload.username, 'new.user-1');
      assert.equal(payload.firstName, 'New');
      assert.equal(payload.isAdmin, false);
      assert.equal(payload.id, 5);

      const { users } = await server.readData('users.json');
      const stored = users.find((u) => u.username === 'new.user-1');
      assert.deepEqual(Object.keys(stored).sort(), [
        'firstName',
        'id',
        'isAdmin',
        'lastName',
        'passwordHash',
        'username',
      ]);
      assert.equal(stored.isAdmin, false);
      assert.match(stored.passwordHash, /^scrypt\$[0-9a-f]+\$[0-9a-f]+$/);
      assert.ok(!JSON.stringify(users).includes('secret-pass'));

      // the new account can log in and is not allowed to mutate movies
      const token = await server.login('new.user-1', 'secret-pass');
      assertError(await server.api('POST', '/movies', { body: validMovie, token }), 403);
    });

    test('register rejects a duplicate username', async () => {
      const body = { username: 'admin', password: 'whatever1', firstName: 'A', lastName: 'B' };
      assertError(
        await server.api('POST', '/auth/register', { body }),
        409,
        'Username already exists',
      );
      assertError(
        await server.api('POST', '/auth/register', { body: { ...body, username: 'ADMIN' } }),
        409,
        'Username already exists',
      );
      // the original admin is untouched
      await server.login('admin', 'admin');
    });

    test('concurrent registrations of one name create one user', async () => {
      const body = { username: 'racer', password: 'whatever1', firstName: 'A', lastName: 'B' };
      const results = await Promise.all(
        Array.from({ length: 5 }, () => server.api('POST', '/auth/register', { body })),
      );
      assert.deepEqual(results.map((r) => r.status).sort(), [201, 409, 409, 409, 409]);
      const { users } = await server.readData('users.json');
      assert.equal(users.filter((u) => u.username === 'racer').length, 1);
      assert.equal(new Set(users.map((u) => u.id)).size, users.length);
    });

    test('register validation', async () => {
      const valid = {
        username: 'valid_name',
        password: 'longenough',
        firstName: 'A',
        lastName: 'B',
      };
      const invalid = [
        { username: 'ab' },
        { username: 'a'.repeat(31) },
        { username: 'has space' },
        { username: 'emoji😀x' },
        { username: undefined },
        { username: 123 },
        { password: '12345' },
        { password: undefined },
        { firstName: '' },
        { firstName: '   ' },
        { firstName: 'x'.repeat(51) },
        { lastName: undefined },
        { lastName: 'x'.repeat(51) },
      ];
      for (const override of invalid) {
        const res = await server.api('POST', '/auth/register', {
          body: { ...valid, ...override },
        });
        assert.equal(res.status, 400, JSON.stringify(override));
        assertError(res, 400);
      }
      assertError(await server.api('POST', '/auth/register'), 400);
      const { users } = await server.readData('users.json');
      assert.ok(!users.some((u) => u.username === 'valid_name'));
    });

    test('GET /auth/me', async () => {
      const res = await server.api('GET', '/auth/me', { token: userToken });
      assert.equal(res.status, 200);
      assert.deepEqual(res.body, {
        user: { id: 2, username: 'test', firstName: 'test', lastName: 'test', isAdmin: false },
      });
    });

    test('missing, malformed, forged and expired tokens are 401', async () => {
      assertError(await server.api('GET', '/auth/me'), 401);
      assertError(await server.api('GET', '/auth/me', { token: 'garbage' }), 401);

      const user = {
        id: 1,
        username: 'admin',
        firstName: 'admin',
        lastName: 'admin',
        isAdmin: true,
      };
      const forged = jwt.sign(user, 'another-secret', { expiresIn: '1h' });
      assertError(await server.api('GET', '/auth/me', { token: forged }), 401);

      const expired = jwt.sign(user, JWT_SECRET, { expiresIn: -10 });
      assertError(await server.api('GET', '/auth/me', { token: expired }), 401);

      const unsigned = jwt.sign(user, '', { algorithm: 'none' });
      assertError(await server.api('GET', '/auth/me', { token: unsigned }), 401);

      const unknownUser = jwt.sign({ ...user, id: 9999 }, JWT_SECRET, { expiresIn: '1h' });
      assertError(await server.api('GET', '/auth/me', { token: unknownUser }), 401);
    });

    test('the stored role wins over the isAdmin claim', async () => {
      const stale = jwt.sign(
        { id: 2, username: 'test', firstName: 'test', lastName: 'test', isAdmin: true },
        JWT_SECRET,
        { expiresIn: '1h' },
      );
      assertError(await server.api('POST', '/movies', { body: validMovie, token: stale }), 403);
    });
  });

  describe('movies: public reads', () => {
    test('GET /movies lists the seeds', async () => {
      const res = await server.api('GET', '/movies');
      assert.equal(res.status, 200);
      assert.ok(res.body.movies.length >= 2);
      const inception = res.body.movies.find((m) => m.movieId === 1);
      assert.deepEqual(Object.keys(inception).sort(), [
        'desc',
        'director',
        'imdbLink',
        'imgSrc',
        'movieId',
        'releaseDate',
        'title',
      ]);
      assert.equal(inception.title, 'Inception');
      assert.equal(inception.releaseDate, '2010-07-23');
      assert.equal(inception.imgSrc, '/assets/images/inception-poster.jpg');
      for (const movie of res.body.movies) {
        assert.match(movie.releaseDate, /^\d{4}-\d{2}-\d{2}$/);
        assert.ok(movie.imgSrc === '' || movie.imgSrc.startsWith('/assets/images/'));
      }
    });

    test('GET /movies?q= filters by title or director, case-insensitively', async () => {
      const byTitle = await server.api('GET', '/movies?q=FIGHT');
      assert.deepEqual(
        byTitle.body.movies.map((m) => m.title),
        ['Fight Club'],
      );

      const byDirector = await server.api('GET', '/movies?q=nolan');
      assert.ok(byDirector.body.movies.length >= 1);
      assert.ok(byDirector.body.movies.every((m) => m.director === 'Christopher Nolan'));

      const none = await server.api('GET', '/movies?q=zzzzzz');
      assert.deepEqual(none.body, { movies: [] });

      const empty = await server.api('GET', '/movies?q=');
      const all = await server.api('GET', '/movies');
      assert.equal(empty.body.movies.length, all.body.movies.length);
    });

    test('GET /movies/:id', async () => {
      const res = await server.api('GET', '/movies/2');
      assert.equal(res.status, 200);
      assert.equal(res.body.movie.title, 'Fight Club');

      assertError(await server.api('GET', '/movies/9999'), 404, 'Movie not found');
      assertError(await server.api('GET', '/movies/abc'), 400);
      assertError(await server.api('GET', '/movies/1.5'), 400);
      assertError(await server.api('GET', '/movies/-1'), 400);
    });
  });

  describe('movies: authorisation', () => {
    const mutations = [
      ['POST', '/movies'],
      ['PUT', '/movies/1'],
      ['DELETE', '/movies/1'],
    ];

    test('mutations without a valid token are 401', async () => {
      for (const [method, url] of mutations) {
        assertError(await server.api(method, url, { body: validMovie }), 401);
        assertError(await server.api(method, url, { body: validMovie, token: 'bad' }), 401);
      }
    });

    test('mutations as a non-admin are 403', async () => {
      for (const [method, url] of mutations) {
        assertError(await server.api(method, url, { body: validMovie, token: userToken }), 403);
      }
    });

    test('rejected mutations change nothing', async () => {
      const res = await server.api('GET', '/movies/1');
      assert.equal(res.body.movie.title, 'Inception');
    });
  });

  describe('movies: admin CRUD', () => {
    test('create, read, update, delete', async () => {
      const before = (await server.api('GET', '/movies')).body.movies;
      const expectedId = Math.max(...before.map((m) => m.movieId)) + 1;

      const created = await server.api('POST', '/movies', {
        token: adminToken,
        body: { ...validMovie, title: '  Alien  ', movieId: 1, hacked: true },
      });
      assert.equal(created.status, 201);
      assert.deepEqual(created.body, { movie: { movieId: expectedId, ...validMovie } });

      const fetched = await server.api('GET', `/movies/${expectedId}`);
      assert.deepEqual(fetched.body, created.body);

      const updated = await server.api('PUT', `/movies/${expectedId}`, {
        token: adminToken,
        body: { ...validMovie, title: 'Aliens', releaseDate: '1986-07-18', movieId: 1, extra: 'x' },
      });
      assert.equal(updated.status, 200);
      assert.deepEqual(updated.body, {
        movie: { movieId: expectedId, ...validMovie, title: 'Aliens', releaseDate: '1986-07-18' },
      });
      // movie 1 was not overwritten by the movieId in the body
      assert.equal((await server.api('GET', '/movies/1')).body.movie.title, 'Inception');

      const { movies: persisted } = await server.readData('movies.json');
      assert.deepEqual(
        persisted.find((m) => m.movieId === expectedId),
        updated.body.movie,
      );

      const deleted = await server.api('DELETE', `/movies/${expectedId}`, { token: adminToken });
      assert.equal(deleted.status, 204);
      assert.equal(deleted.body, null);
      assertError(await server.api('GET', `/movies/${expectedId}`), 404, 'Movie not found');

      const afterDelete = (await server.api('GET', '/movies')).body.movies;
      assert.deepEqual(afterDelete, before);
    });

    test('optional fields default to empty strings', async () => {
      const res = await server.api('POST', '/movies', {
        token: adminToken,
        body: { title: 'Minimal', releaseDate: '2000-01-01', director: 'Someone' },
      });
      assert.equal(res.status, 201);
      assert.equal(res.body.movie.imdbLink, '');
      assert.equal(res.body.movie.imgSrc, '');
      assert.equal(res.body.movie.desc, '');
      await server.api('DELETE', `/movies/${res.body.movie.movieId}`, { token: adminToken });
    });

    test('update and delete of a missing movie are 404, bad ids 400', async () => {
      const opts = { token: adminToken, body: validMovie };
      assertError(await server.api('PUT', '/movies/9999', opts), 404, 'Movie not found');
      assertError(await server.api('DELETE', '/movies/9999', opts), 404, 'Movie not found');
      assertError(await server.api('PUT', '/movies/abc', opts), 400);
      assertError(await server.api('DELETE', '/movies/abc', opts), 400);
    });

    test('ids are stable: deleting does not renumber and new ids do not collide', async () => {
      const create = async (title) =>
        (await server.api('POST', '/movies', { token: adminToken, body: { ...validMovie, title } }))
          .body.movie;

      const a = await create('A');
      const b = await create('B');
      const c = await create('C');
      assert.deepEqual([b.movieId, c.movieId], [a.movieId + 1, a.movieId + 2]);

      // delete from the middle: every other movie keeps its id
      const idsBefore = (await server.api('GET', '/movies')).body.movies.map((m) => m.movieId);
      await server.api('DELETE', `/movies/${a.movieId}`, { token: adminToken });
      const idsAfter = (await server.api('GET', '/movies')).body.movies.map((m) => m.movieId);
      assert.deepEqual(
        idsAfter,
        idsBefore.filter((id) => id !== a.movieId),
      );
      assert.equal((await server.api('GET', `/movies/${c.movieId}`)).body.movie.title, 'C');
      assert.equal((await server.api('GET', '/movies/2')).body.movie.title, 'Fight Club');

      // the old server would have used length + 1 here, which is an id in use
      const d = await create('D');
      assert.equal(d.movieId, c.movieId + 1);
      const all = (await server.api('GET', '/movies')).body.movies;
      assert.equal(new Set(all.map((m) => m.movieId)).size, all.length);

      // memory and file agree
      assert.deepEqual((await server.readData('movies.json')).movies, all);

      for (const movie of [b, c, d]) {
        await server.api('DELETE', `/movies/${movie.movieId}`, { token: adminToken });
      }
    });

    test('concurrent creates get distinct ids and are all persisted', async () => {
      const results = await Promise.all(
        Array.from({ length: 10 }, (_, i) =>
          server.api('POST', '/movies', {
            token: adminToken,
            body: { ...validMovie, title: `Concurrent ${i}` },
          }),
        ),
      );
      assert.ok(results.every((r) => r.status === 201));
      const ids = results.map((r) => r.body.movie.movieId);
      assert.equal(new Set(ids).size, 10);

      const { movies } = await server.readData('movies.json');
      for (const id of ids) assert.ok(movies.some((m) => m.movieId === id));

      await Promise.all(
        ids.map((id) => server.api('DELETE', `/movies/${id}`, { token: adminToken })),
      );
      const leftovers = (await readdir(server.dataDir)).filter((f) => f.endsWith('.tmp'));
      assert.deepEqual(leftovers, []);
    });

    test('validation errors are 400 and store nothing', async () => {
      const before = (await server.api('GET', '/movies')).body.movies;
      const invalid = [
        { title: undefined },
        { title: '' },
        { title: '   ' },
        { title: 42 },
        { title: 'x'.repeat(201) },
        { releaseDate: undefined },
        { releaseDate: '' },
        { releaseDate: '23.07.2010' },
        { releaseDate: '2010-7-23' },
        { releaseDate: '2010-13-01' },
        { releaseDate: '2021-02-30' },
        { releaseDate: '2010-07-23T00:00:00Z' },
        { director: undefined },
        { director: ' ' },
        { imdbLink: 'not a url' },
        { imdbLink: 'javascript:alert(1)' },
        { imdbLink: 'ftp://example.com/x' },
        { imgSrc: './assets/images/x.jpg' },
        { imgSrc: 'assets/images/x.jpg' },
        { imgSrc: '//evil.example/x.jpg' },
        { imgSrc: 'data:image/png;base64,AAAA' },
        { imgSrc: { url: '/x' } },
        { desc: 'x'.repeat(2001) },
        { desc: 5 },
      ];
      for (const override of invalid) {
        const body = { ...validMovie, ...override };
        const label = JSON.stringify(override).slice(0, 60);
        const post = await server.api('POST', '/movies', { token: adminToken, body });
        assert.equal(post.status, 400, `POST ${label}`);
        assertError(post, 400);
        const put = await server.api('PUT', '/movies/1', { token: adminToken, body });
        assert.equal(put.status, 400, `PUT ${label}`);
      }
      for (const body of [undefined, [], 'text', null]) {
        assertError(await server.api('POST', '/movies', { token: adminToken, body }), 400);
      }
      assert.deepEqual((await server.api('GET', '/movies')).body.movies, before);
    });

    test('accepted url forms and boundary lengths', async () => {
      const res = await server.api('POST', '/movies', {
        token: adminToken,
        body: {
          title: 'x'.repeat(200),
          releaseDate: '2024-02-29',
          director: 'D',
          imdbLink: 'http://example.com/a',
          imgSrc: 'https://example.com/poster.jpg',
          desc: 'x'.repeat(2000),
        },
      });
      assert.equal(res.status, 201);
      const id = res.body.movie.movieId;
      const put = await server.api('PUT', `/movies/${id}`, {
        token: adminToken,
        body: { ...validMovie, imgSrc: '/assets/images/alien.jpg' },
      });
      assert.equal(put.status, 200);
      assert.equal(put.body.movie.imgSrc, '/assets/images/alien.jpg');
      await server.api('DELETE', `/movies/${id}`, { token: adminToken });
    });
  });
});

describe('persistence', () => {
  test('data written by one server instance is read by the next', async () => {
    const first = await startServer();
    const token = await first.login('admin', 'admin');
    const created = await first.api('POST', '/movies', { token, body: validMovie });
    await first.api('DELETE', '/movies/1', { token });
    await first.api('POST', '/auth/register', {
      body: { username: 'persisted', password: 'persisted1', firstName: 'P', lastName: 'Q' },
    });
    await first.stop({ keepData: true });

    const second = await startServer({ dataDir: first.dataDir });
    try {
      const movie = await second.api('GET', `/movies/${created.body.movie.movieId}`);
      assert.deepEqual(movie.body, created.body);
      assertError(await second.api('GET', '/movies/1'), 404);
      await second.login('persisted', 'persisted1');
    } finally {
      await second.stop();
    }
  });

  test('starts empty when the data directory has no files', async () => {
    const dataDir = await mkdtemp(path.join(tmpdir(), 'cinema-freaks-empty-'));
    const server = await startServer({ dataDir });
    try {
      assert.deepEqual((await server.api('GET', '/movies')).body, { movies: [] });
      const res = await server.api('POST', '/auth/register', {
        body: { username: 'first', password: 'first-pass', firstName: 'F', lastName: 'L' },
      });
      assert.equal(res.status, 201);
      assert.equal((await server.readData('users.json')).users[0].id, 1);
    } finally {
      await server.stop();
    }
  });

  test('a corrupt data file fails loudly at startup', async () => {
    const dataDir = await mkdtemp(path.join(tmpdir(), 'cinema-freaks-corrupt-'));
    try {
      await writeFile(path.join(dataDir, 'movies.json'), '{ not json');
      await assert.rejects(startServer({ dataDir }), /Cannot load .*movies\.json/);
    } finally {
      await rm(dataDir, { recursive: true, force: true });
    }
  });
});

describe('rate limit', () => {
  test('/auth/* answers 429 in the error shape once the limit is hit', async () => {
    const server = await startServer({ authRateLimit: 3 });
    try {
      const body = { username: 'admin', password: 'wrong' };
      for (let i = 0; i < 3; i += 1) {
        assertError(await server.api('POST', '/auth/login', { body }), 401);
      }
      const limited = await server.api('POST', '/auth/login', { body });
      assertError(limited, 429);
      assert.ok(Number(limited.headers.get('retry-after')) > 0);
      // other routes are not limited
      assert.equal((await server.api('GET', '/movies')).status, 200);
    } finally {
      await server.stop();
    }
  });
});
