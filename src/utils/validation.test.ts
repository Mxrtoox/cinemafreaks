import { describe, expect, test } from "vitest";
import type { MovieInput } from "../api";
import {
  isPosterSource,
  normalizeMovie,
  splitServerErrors,
  validateLogin,
  validateMovie,
  validateRegistration,
  type RegistrationForm,
} from "./validation";

describe("validateLogin", () => {
  test("requires both fields but imposes no format (the seed user's password is 3 characters)", () => {
    expect(validateLogin({ username: "", password: "" })).toEqual({
      username: "Enter your username",
      password: "Enter your password",
    });
    expect(validateLogin({ username: "test", password: "123" })).toEqual({});
  });
});

describe("validateRegistration", () => {
  const valid: RegistrationForm = {
    firstName: "Ada",
    lastName: "Lovelace",
    username: "ada.l-1_",
    password: "secret",
    confirmPassword: "secret",
  };

  test("accepts what the server accepts", () => {
    expect(validateRegistration(valid)).toEqual({});
  });

  test("reports every empty field", () => {
    const errors = validateRegistration({ firstName: " ", lastName: "", username: "", password: "", confirmPassword: "" });
    expect(Object.keys(errors).sort()).toEqual(["confirmPassword", "firstName", "lastName", "password", "username"]);
  });

  test.each(["ab", "a".repeat(31), "has space", "émile", "semi;colon"])("rejects the username %j", (username) => {
    expect(validateRegistration({ ...valid, username }).username).toMatch(/3-30 characters/);
  });

  test("requires at least 6 characters of password, without composition rules", () => {
    expect(validateRegistration({ ...valid, password: "12345", confirmPassword: "12345" }).password).toBe("At least 6 characters");
    expect(validateRegistration({ ...valid, password: "aaaaaa", confirmPassword: "aaaaaa" })).toEqual({});
    expect(validateRegistration({ ...valid, password: "a".repeat(201), confirmPassword: "a".repeat(201) }).password).toBe(
      "At most 200 characters",
    );
  });

  test("requires the confirmation to match", () => {
    expect(validateRegistration({ ...valid, confirmPassword: "secreT" }).confirmPassword).toBe("The passwords do not match");
  });

  test("limits names to 50 characters", () => {
    expect(validateRegistration({ ...valid, firstName: "a".repeat(51) }).firstName).toBe("At most 50 characters");
  });
});

describe("validateMovie", () => {
  const valid: MovieInput = {
    title: "Heat",
    director: "Michael Mann",
    releaseDate: "1995-12-15",
    imdbLink: "https://www.imdb.com/title/tt0113277/",
    imgSrc: "/assets/images/heat.jpg",
    desc: "A group of professional bank robbers start to feel the heat.",
  };

  test("accepts a complete movie, and one with only the required fields", () => {
    expect(validateMovie(valid)).toEqual({});
    expect(validateMovie({ ...valid, imdbLink: "", imgSrc: "", desc: "" })).toEqual({});
  });

  test("requires title, director and release date", () => {
    expect(validateMovie({ ...valid, title: "", director: "", releaseDate: "" })).toEqual({
      title: "Enter the title",
      director: "Enter the director",
      releaseDate: "Enter the release date",
    });
  });

  test("rejects impossible dates", () => {
    expect(validateMovie({ ...valid, releaseDate: "2021-02-30" }).releaseDate).toBe("Enter a valid date");
  });

  test("only http(s) IMDb links", () => {
    expect(validateMovie({ ...valid, imdbLink: "imdb.com/title/tt0113277" }).imdbLink).toBeDefined();
    expect(validateMovie({ ...valid, imdbLink: "ftp://imdb.com/title/tt0113277" }).imdbLink).toBeDefined();
  });

  test("poster is an http(s) URL or a root-relative path", () => {
    expect(validateMovie({ ...valid, imgSrc: "https://example.com/p.jpg" })).toEqual({});
    expect(validateMovie({ ...valid, imgSrc: "assets/p.jpg" }).imgSrc).toBeDefined();
    expect(validateMovie({ ...valid, imgSrc: "//other.example/p.jpg" }).imgSrc).toBeDefined();
    expect(validateMovie({ ...valid, imgSrc: "data:image/png;base64,AAAA" }).imgSrc).toBeDefined();
  });

  test("length limits match the server", () => {
    expect(validateMovie({ ...valid, title: "a".repeat(201) }).title).toBe("At most 200 characters");
    expect(validateMovie({ ...valid, desc: "a".repeat(2001) }).desc).toBe("At most 2000 characters");
    expect(validateMovie({ ...valid, desc: "a".repeat(2000) })).toEqual({});
  });

  test("normalizeMovie trims like the server does", () => {
    expect(normalizeMovie({ ...valid, title: "  Heat ", desc: "\n" })).toMatchObject({ title: "Heat", desc: "" });
  });
});

test("isPosterSource", () => {
  expect(isPosterSource("/assets/images/inception-poster.jpg")).toBe(true);
  expect(isPosterSource("http://example.com/a.png")).toBe(true);
  expect(isPosterSource("ftp://example.com/a.png")).toBe(false);
  expect(isPosterSource("/has space.jpg")).toBe(false);
});

describe("splitServerErrors", () => {
  test("assigns each part to the field it names", () => {
    const result = splitServerErrors<MovieInput>("title is required; imdbLink must be an http(s) URL", ["title", "imdbLink"]);

    expect(result).toEqual({
      fieldErrors: { title: "Is required", imdbLink: "Must be an http(s) URL" },
      other: [],
    });
  });

  test("keeps what it cannot place", () => {
    const result = splitServerErrors<MovieInput>("Too many requests, please try again later", ["title"]);

    expect(result).toEqual({ fieldErrors: {}, other: ["Too many requests, please try again later"] });
  });
});
