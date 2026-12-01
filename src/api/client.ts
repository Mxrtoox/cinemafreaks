import axios, { type AxiosAdapter, type AxiosInstance } from "axios";

/** Every failed API call rejects with this; `status` is 0 when no response arrived. */
export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export interface ApiClientOptions {
  baseURL: string;
  /** Current access token, or null when logged out. Read on every request. */
  getToken: () => string | null;
  /** Called when a request that carried `token` was answered with 401. */
  onUnauthorized: (token: string) => void;
  /** Replaces the network layer; used by tests. */
  adapter?: AxiosAdapter;
}

const BEARER = "Bearer ";

/** Converts anything thrown by an axios call into an `ApiError`. */
export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;

  if (axios.isAxiosError(error)) {
    if (error.response) {
      const { status, data } = error.response;
      // The server always answers errors with `{ status, message }`.
      const message =
        typeof data === "object" && data !== null && "message" in data && typeof data.message === "string"
          ? data.message
          : `The server answered with an error (${status}).`;
      return new ApiError(status, message);
    }
    if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT") {
      return new ApiError(0, "The server took too long to answer. Please try again.");
    }
    return new ApiError(0, "Cannot reach the server. Check your connection and try again.");
  }

  return new ApiError(0, "Something went wrong. Please try again.");
}

/** True for the rejection of a request cancelled through its `AbortSignal`. */
export function isCanceled(error: unknown): boolean {
  return axios.isCancel(error);
}

/**
 * A dedicated axios instance (the global axios defaults are left alone) that
 * attaches the bearer token and rejects with `ApiError`.
 */
export function createApiClient(options: ApiClientOptions): AxiosInstance {
  const client = axios.create({
    baseURL: options.baseURL,
    timeout: 15_000,
    adapter: options.adapter,
  });

  client.interceptors.request.use((config) => {
    const token = options.getToken();
    if (token) config.headers.set("Authorization", BEARER + token);
    return config;
  });

  client.interceptors.response.use(undefined, (error: unknown) => {
    if (isCanceled(error)) return Promise.reject(error);

    const apiError = toApiError(error);
    if (apiError.status === 401 && axios.isAxiosError(error)) {
      // Only an authenticated request means the session is gone; a 401 for
      // wrong credentials on the login form carries no token.
      const sent = error.config?.headers.get("Authorization");
      if (typeof sent === "string" && sent.startsWith(BEARER)) {
        options.onUnauthorized(sent.slice(BEARER.length));
      }
    }
    return Promise.reject(apiError);
  });

  return client;
}
