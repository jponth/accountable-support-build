import { expect, test } from "vitest";
import { formatDateTime } from "./dates";

const now = new Date(2027, 0, 1, 10, 0);

test.each([
  [new Date(2027, 0, 1, 9, 5), "Today, 09:05"],
  [new Date(2026, 11, 31, 23, 59), "Yesterday, 23:59"],
  [new Date(2026, 11, 30, 14, 0), "30 Dec 2026, 14:00"],
])("formats %s", (date, expected) => {
  expect(formatDateTime(date.toISOString(), now)).toBe(expected);
});

test("leaves out the year when it's this year", () => {
  const date = new Date(2027, 2, 3, 8, 30).toISOString();
  expect(formatDateTime(date, new Date(2027, 5, 1))).toBe("3 Mar, 08:30");
});
