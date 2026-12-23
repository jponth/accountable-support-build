import { expect, test } from "vitest";
import { formatDuration, targetState, timeFromTarget } from "./sla";

// An Urgent ticket's first reply, created at 09:00.
const running = {
  close_at: "2027-01-01T09:48:00Z",
  due_at: "2027-01-01T10:00:00Z",
  stopped_at: null,
};
const at = (time: string) => new Date(`2027-01-01T${time}Z`);

test.each([
  ["09:00:00", "on track", "1h"],
  ["09:47:59", "on track", "13m"],
  ["09:48:00", "close", "12m"],
  ["10:00:00", "close", "1m"],
  ["10:00:01", "breached", "1m"],
  ["12:10:00", "breached", "2h 10m"],
])("at %s the clock is %s, %s from its target", (time, state, distance) => {
  expect(targetState(running, at(time))).toBe(state);
  expect(timeFromTarget(running, at(time))).toBe(distance);
});

test("a stopped clock stays as it was", () => {
  const now = at("18:00:00");
  expect(targetState({ ...running, stopped_at: "2027-01-01T09:55:00Z" }, now)).toBe("met");
  const late = { ...running, stopped_at: "2027-01-01T10:20:00Z" };
  expect(targetState(late, now)).toBe("breached");
  expect(timeFromTarget(late, now)).toBe("20m");
});

test.each([
  [0, "1m"],
  [59, "59m"],
  [60, "1h"],
  [150, "2h 30m"],
  [24 * 60, "1d"],
  [24 * 60 + 59, "1d"],
  [7 * 24 * 60 - 1, "6d 23h"],
])("formats %i minutes as %s", (minutes, text) => {
  expect(formatDuration(minutes * 60_000)).toBe(text);
});
