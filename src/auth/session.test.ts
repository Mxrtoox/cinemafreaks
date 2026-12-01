import { beforeEach, describe, expect, test } from "vitest";
import { adminUser, makeToken, regularUser, tokenFor } from "../test/jwt";
import { displayName, loadSession, parseToken, TOKEN_KEY } from "./session";

beforeEach(() => {
  window.localStorage.clear();
});

describe("parseToken", () => {
  test("reads the user and expiry from a valid token", () => {
    const now = Date.UTC(2026, 0, 1);
    const token = makeToken({ ...adminUser, iat: now / 1000, exp: now / 1000 + 3600 });

    expect(parseToken(token, now)).toEqual({ token, user: adminUser, expiresAt: now + 3_600_000 });
  });

  test("treats an expired token as no session", () => {
    expect(parseToken(tokenFor(regularUser, -1))).toBeNull();
  });

  test.each([
    ["nothing", null],
    ["an empty string", ""],
    ["the string 'undefined'", "undefined"],
    ["garbage", "not-a-jwt"],
    ["a non-JSON payload", "aaa.bbb.ccc"],
  ])("treats %s as no session", (_, token) => {
    expect(parseToken(token)).toBeNull();
  });

  test("requires the id, username and exp claims", () => {
    const exp = Date.now() / 1000 + 60;
    expect(parseToken(makeToken({ username: "test", exp }))).toBeNull();
    expect(parseToken(makeToken({ id: 2, exp }))).toBeNull();
    expect(parseToken(makeToken({ id: 2, username: "test" }))).toBeNull();
  });

  test("only a literal true makes an admin", () => {
    const exp = Date.now() / 1000 + 60;
    expect(parseToken(makeToken({ id: 2, username: "test", isAdmin: "yes", exp }))?.user.isAdmin).toBe(false);
  });
});

describe("loadSession", () => {
  test("restores the session of a stored valid token", () => {
    const token = tokenFor(regularUser);
    window.localStorage.setItem(TOKEN_KEY, token);

    expect(loadSession()?.user).toEqual(regularUser);
    expect(window.localStorage.getItem(TOKEN_KEY)).toBe(token);
  });

  test.each([
    ["malformed", "garbage"],
    ["expired", tokenFor(regularUser, -60)],
  ])("discards a stored %s token", (_, token) => {
    window.localStorage.setItem(TOKEN_KEY, token);

    expect(loadSession()).toBeNull();
    expect(window.localStorage.getItem(TOKEN_KEY)).toBeNull();
  });
});

test("displayName falls back to the username", () => {
  expect(displayName(adminUser)).toBe("Ada Admin");
  expect(displayName({ ...adminUser, firstName: "", lastName: "" })).toBe("admin");
});
