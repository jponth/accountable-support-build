import { expect, test } from "vitest";
import { formatDateTime, formatDay, formatHours } from "./dates";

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

test("formats a day without moving it to another time zone", () => {
  expect(formatDay("2026-11-02")).toBe("2 Nov");
});

test.each([
  [0.42, "25 min"],
  [0.999, "1 hour"],
  [3.52, "3.5 hours"],
  [23.99, "1 day"],
  [60, "2.5 days"],
])("formats %s hours", (hours, expected) => {
  expect(formatHours(hours)).toBe(expected);
});
