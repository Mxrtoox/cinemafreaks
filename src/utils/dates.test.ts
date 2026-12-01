import { describe, expect, test } from "vitest";
import { decadeOf, formatDate, parseIsoDate, toIsoDate, yearOf } from "./dates";

describe("parseIsoDate", () => {
  test("parses a calendar date as local midnight of that day", () => {
    const date = parseIsoDate("2010-07-23");

    expect(date).not.toBeNull();
    expect([date?.getFullYear(), date?.getMonth(), date?.getDate()]).toEqual([2010, 6, 23]);
    expect([date?.getHours(), date?.getMinutes()]).toEqual([0, 0]);
  });

  test.each(["", "2010-7-23", "23/07/2010", "2010-07-23T00:00:00Z", "2021-02-30", "2010-13-01", "2010-00-10", "abcd-ef-gh"])(
    "rejects %j",
    (value) => {
      expect(parseIsoDate(value)).toBeNull();
    },
  );

  test("rejects null and undefined", () => {
    expect(parseIsoDate(null)).toBeNull();
    expect(parseIsoDate(undefined)).toBeNull();
  });

  test("accepts leap days only in leap years", () => {
    expect(parseIsoDate("2024-02-29")).not.toBeNull();
    expect(parseIsoDate("2023-02-29")).toBeNull();
  });

  test("does not move two-digit years into the 1900s", () => {
    expect(parseIsoDate("0095-01-01")?.getFullYear()).toBe(95);
  });
});

describe("toIsoDate", () => {
  test("formats the local calendar day, whatever the time of day", () => {
    expect(toIsoDate(new Date(1999, 2, 31, 0, 0, 0))).toBe("1999-03-31");
    expect(toIsoDate(new Date(1999, 2, 31, 23, 59, 59))).toBe("1999-03-31");
  });

  test("pads months, days and years", () => {
    expect(toIsoDate(new Date(2001, 0, 5))).toBe("2001-01-05");
    expect(toIsoDate(parseIsoDate("0095-01-01"))).toBe("0095-01-01");
  });

  test("returns an empty string for a missing or invalid date", () => {
    expect(toIsoDate(null)).toBe("");
    expect(toIsoDate(new Date(NaN))).toBe("");
  });
});

// Includes days on which European clocks change, where naive UTC maths slips a day.
test.each(["2010-07-23", "1999-12-31", "2000-01-01", "2024-02-29", "1972-03-24", "2026-10-25", "2026-03-29"])(
  "%s survives the round trip through a Date",
  (value) => {
    expect(toIsoDate(parseIsoDate(value))).toBe(value);
  },
);

describe("display helpers", () => {
  test("formatDate writes the date out for humans", () => {
    expect(formatDate("2010-07-23")).toBe("23 July 2010");
    expect(formatDate("1999-03-01")).toBe("1 March 1999");
  });

  test("formatDate leaves a value it cannot parse alone", () => {
    expect(formatDate("sometime in 1999")).toBe("sometime in 1999");
  });

  test("yearOf and decadeOf", () => {
    expect(yearOf("1994-10-14")).toBe(1994);
    expect(decadeOf("1994-10-14")).toBe(1990);
    expect(decadeOf("2000-01-01")).toBe(2000);
    expect(yearOf("nope")).toBeNull();
    expect(decadeOf("nope")).toBeNull();
  });
});
