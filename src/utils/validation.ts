import type { Credentials, MovieInput, Registration } from "../api";
import { parseIsoDate } from "./dates";

/**
 * Client-side copies of the rules in server/src/auth.js and server/src/movies.js,
 * so that most mistakes are caught before a request is made. The server stays
 * the authority; its messages are shown through `splitServerErrors`.
 */
export const LIMITS = {
  usernamePattern: /^[A-Za-z0-9._-]{3,30}$/,
  passwordMin: 6,
  passwordMax: 200,
  name: 50,
  title: 200,
  director: 200,
  url: 2000,
  desc: 2000,
} as const;

export type FieldErrors<T> = Partial<Record<keyof T, string>>;

export function hasErrors(errors: object): boolean {
  return Object.keys(errors).length > 0;
}

export function isHttpUrl(value: string): boolean {
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

/** A path such as `/assets/images/x.jpg`; `//host` and `/\host` are not paths. */
export function isRootRelativePath(value: string): boolean {
  return /^\/(?![/\\])[^\s\\]*$/.test(value);
}

/** Whether `value` may be used as an image source: an http(s) URL or a root-relative path. */
export function isPosterSource(value: string): boolean {
  return isHttpUrl(value) || isRootRelativePath(value);
}

export function validateLogin(values: Credentials): FieldErrors<Credentials> {
  const errors: FieldErrors<Credentials> = {};
  if (!values.username) errors.username = "Enter your username";
  if (!values.password) errors.password = "Enter your password";
  return errors;
}

export interface RegistrationForm extends Registration {
  confirmPassword: string;
}

export function validateRegistration(values: RegistrationForm): FieldErrors<RegistrationForm> {
  const errors: FieldErrors<RegistrationForm> = {};

  for (const [field, label] of [["firstName", "first name"], ["lastName", "last name"]] as const) {
    const value = values[field].trim();
    if (!value) errors[field] = `Enter your ${label}`;
    else if (value.length > LIMITS.name) errors[field] = `At most ${LIMITS.name} characters`;
  }

  if (!values.username) errors.username = "Choose a username";
  else if (!LIMITS.usernamePattern.test(values.username)) {
    errors.username = "3-30 characters: letters, digits, dot, underscore or dash";
  }

  if (!values.password) errors.password = "Choose a password";
  else if (values.password.length < LIMITS.passwordMin) errors.password = `At least ${LIMITS.passwordMin} characters`;
  else if (values.password.length > LIMITS.passwordMax) errors.password = `At most ${LIMITS.passwordMax} characters`;

  if (!values.confirmPassword) errors.confirmPassword = "Repeat the password";
  else if (values.confirmPassword !== values.password) errors.confirmPassword = "The passwords do not match";

  return errors;
}

/** The server trims every text field of a movie; do the same before validating and sending. */
export function normalizeMovie(values: MovieInput): MovieInput {
  return {
    title: values.title.trim(),
    director: values.director.trim(),
    releaseDate: values.releaseDate.trim(),
    imdbLink: values.imdbLink.trim(),
    imgSrc: values.imgSrc.trim(),
    desc: values.desc.trim(),
  };
}

/** Expects normalised values (see `normalizeMovie`). */
export function validateMovie(values: MovieInput): FieldErrors<MovieInput> {
  const errors: FieldErrors<MovieInput> = {};

  if (!values.title) errors.title = "Enter the title";
  else if (values.title.length > LIMITS.title) errors.title = `At most ${LIMITS.title} characters`;

  if (!values.director) errors.director = "Enter the director";
  else if (values.director.length > LIMITS.director) errors.director = `At most ${LIMITS.director} characters`;

  if (!values.releaseDate) errors.releaseDate = "Enter the release date";
  else if (!parseIsoDate(values.releaseDate)) errors.releaseDate = "Enter a valid date";

  if (values.imdbLink) {
    if (values.imdbLink.length > LIMITS.url) errors.imdbLink = `At most ${LIMITS.url} characters`;
    else if (!isHttpUrl(values.imdbLink)) errors.imdbLink = "Must be a link starting with http:// or https://";
  }

  if (values.imgSrc) {
    if (values.imgSrc.length > LIMITS.url) errors.imgSrc = `At most ${LIMITS.url} characters`;
    else if (!isPosterSource(values.imgSrc)) errors.imgSrc = "Must be an http(s) link or a path starting with /";
  }

  if (values.desc.length > LIMITS.desc) errors.desc = `At most ${LIMITS.desc} characters`;

  return errors;
}

/**
 * Sorts a server validation message ("title is required; imdbLink must be an
 * http(s) URL") into per-field messages; what names no known field stays in `other`.
 */
export function splitServerErrors<T extends object>(
  message: string,
  fields: readonly (keyof T & string)[],
): { fieldErrors: FieldErrors<T>; other: string[] } {
  const fieldErrors: FieldErrors<T> = {};
  const other: string[] = [];

  for (const part of message.split("; ").map((p) => p.trim()).filter(Boolean)) {
    const field = fields.find((name) => part.startsWith(`${name} `));
    if (field && !fieldErrors[field]) {
      const text = part.slice(field.length + 1);
      fieldErrors[field] = text.charAt(0).toUpperCase() + text.slice(1);
    } else {
      other.push(part);
    }
  }
  return { fieldErrors, other };
}
