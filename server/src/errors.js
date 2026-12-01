/** An error that should reach the client as `{ status, message }`. */
export class HttpError extends Error {
  /**
   * @param {number} status HTTP status code
   * @param {string} message human readable, safe to show to the client
   */
  constructor(status, message) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
  }
}
