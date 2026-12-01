import { mkdir, open, readFile, rename, rm } from 'node:fs/promises';
import path from 'node:path';

/**
 * A list of records persisted as `{ "<key>": [...] }` in one JSON file.
 *
 * The in-memory list is the single source of truth for reads. Every change goes
 * through `update()`, which runs one at a time, writes the new list to disk
 * atomically (temp file + rename) and only then makes it visible to readers.
 * A failed write therefore leaves both memory and disk on the previous state.
 *
 * @template T
 */
export class JsonFileStore {
  /** @type {T[]} */
  #items;
  #filePath;
  #key;
  /** Tail of the write queue; never rejects. */
  #queue = Promise.resolve();

  /**
   * @param {string} filePath
   * @param {string} key
   * @param {T[]} items
   */
  constructor(filePath, key, items) {
    this.#filePath = filePath;
    this.#key = key;
    this.#items = items;
  }

  /**
   * Loads the file. A missing file is an empty list; a corrupt one is an error.
   * @template T
   * @param {string} filePath
   * @param {string} key property of the JSON document that holds the array
   * @returns {Promise<JsonFileStore<T>>}
   */
  static async open(filePath, key) {
    let items = [];
    try {
      const parsed = JSON.parse(await readFile(filePath, 'utf8'));
      if (!Array.isArray(parsed?.[key])) {
        throw new Error(`expected an object with a "${key}" array`);
      }
      items = parsed[key];
    } catch (error) {
      if (error.code !== 'ENOENT') {
        throw new Error(`Cannot load ${filePath}: ${error.message}`, { cause: error });
      }
    }
    return new JsonFileStore(filePath, key, items);
  }

  /** Current records. Treat as read-only; use `update()` to change them. */
  get items() {
    return this.#items;
  }

  /**
   * Applies a change. `mutate` receives a private copy of the list to modify;
   * if it throws, nothing changes. Resolves with whatever `mutate` returned,
   * after the new list is safely on disk.
   *
   * @template R
   * @param {(draft: T[]) => R} mutate
   * @returns {Promise<R>}
   */
  update(mutate) {
    const run = async () => {
      const draft = structuredClone(this.#items);
      const result = mutate(draft);
      await this.#write(draft);
      this.#items = draft;
      return result;
    };
    const done = this.#queue.then(run);
    this.#queue = done.then(
      () => {},
      () => {},
    );
    return done;
  }

  /** @param {T[]} items */
  async #write(items) {
    const tempPath = `${this.#filePath}.${process.pid}.tmp`;
    await mkdir(path.dirname(this.#filePath), { recursive: true });
    try {
      const file = await open(tempPath, 'w');
      try {
        await file.writeFile(`${JSON.stringify({ [this.#key]: items }, null, 2)}\n`);
        await file.sync();
      } finally {
        await file.close();
      }
      await rename(tempPath, this.#filePath);
    } catch (error) {
      await rm(tempPath, { force: true });
      throw error;
    }
  }
}
