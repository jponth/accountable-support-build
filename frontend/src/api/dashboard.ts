import { useQuery } from "@tanstack/react-query";
import { api } from "./client";
import type { Priority } from "./tickets";

export interface Week {
  /** The Monday it starts on, such as "2026-11-02". */
  start: string;
  raised: number;
  solved: number;
  /** Of the tickets raised this week, how many are past either target, and past each one. */
  breached: number;
  late_first_replies: number;
  late_solutions: number;
  /** The ratings customers left this week, and their average score. */
  ratings: number;
  satisfaction: number | null;
}

export interface TimeToTarget {
  /** How many tickets the median is of. */
  tickets: number;
  median_hours: number | null;
  target_hours: number;
}

export interface PriorityTimes {
  priority: Priority;
  first_reply: TimeToTarget;
  solve: TimeToTarget;
}

export interface Dashboard {
  raised: number;
  breached: number;
  late_first_replies: number;
  late_solutions: number;
  ratings: number;
  satisfaction: number | null;
  /** Every ticket that isn't solved now, however old. */
  unsolved: number;
  /** Oldest first. The last one is this week so far. */
  weeks: Week[];
  /** Most pressing first. */
  priorities: PriorityTimes[];
}

export function useDashboard() {
  return useQuery({
    // Under "tickets", so that a change to a ticket refreshes it.
    queryKey: ["tickets", "dashboard"],
    queryFn: ({ signal }) => api<Dashboard>("/dashboard", { signal }),
  });
}
