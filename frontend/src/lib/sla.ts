import type { Target } from "../api/tickets";

const MINUTE = 60_000;

export type TargetState = "on track" | "close" | "breached" | "met";

/** Where a clock stands now, or where it stood when it stopped. */
export function targetState({ close_at, due_at, stopped_at }: Target, now: Date): TargetState {
  const at = stopped_at ? new Date(stopped_at) : now;
  if (at > new Date(due_at)) return "breached";
  if (stopped_at) return "met";
  return at >= new Date(close_at) ? "close" : "on track";
}

/** The time between a clock and its target, before or after, such as "2h 10m". */
export function timeFromTarget({ due_at, stopped_at }: Target, now: Date): string {
  const at = stopped_at ? new Date(stopped_at) : now;
  return formatDuration(Math.abs(new Date(due_at).getTime() - at.getTime()));
}

/** The two largest units of a duration, with a part of a minute counted as a whole one. */
export function formatDuration(milliseconds: number): string {
  const total = Math.max(1, Math.ceil(milliseconds / MINUTE));
  const days = Math.floor(total / (24 * 60));
  const hours = Math.floor(total / 60) % 24;
  const minutes = total % 60;
  const units = days ? [`${days}d`, hours && `${hours}h`] : [hours && `${hours}h`, minutes && `${minutes}m`];
  return units.filter(Boolean).join(" ");
}
