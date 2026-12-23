import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, postJson } from "./client";
import type { Rating } from "./satisfaction";

export const statuses = ["New", "Open", "Waiting on customer", "Solved"] as const;
export type Status = (typeof statuses)[number];

export const priorities = ["Low", "Normal", "High", "Urgent"] as const;
export type Priority = (typeof priorities)[number];

/** One of a ticket's two SLA clocks. */
export interface Target {
  /** From this time until it's due, the ticket is close to the target. */
  close_at: string;
  due_at: string;
  /** When the clock stopped, or null while it's still running. */
  stopped_at: string | null;
}

export interface Ticket {
  number: number;
  subject: string;
  contact: { id: number; name: string };
  organization: { id: number; name: string };
  priority: Priority;
  status: Status;
  assignee: { id: number; name: string } | null;
  created_at: string;
  first_answered_at: string | null;
  solved_at: string | null;
  sla: { first_reply: Target; solve: Target };
  rating: Rating | null;
}

export interface TicketList {
  tickets: Ticket[];
  /** How many tickets there are at each status with every other filter applied. */
  status_counts: Record<Status, number>;
}

export interface NewTicket {
  subject: string;
  message: string;
  contact_id: number;
  priority: Priority;
  assignee_id: number | null;
}

/** The tickets that match a query string, such as "status=Open&sort=priority". */
export function useTickets(query: string) {
  return useQuery({
    queryKey: ["tickets", "list", query],
    queryFn: ({ signal }) => api<TicketList>(`/tickets?${query}`, { signal }),
    // Keep showing the last list while the next one loads, so the page doesn't flicker.
    placeholderData: keepPreviousData,
    // Tickets breach their targets as time passes, which changes what a filter finds.
    refetchInterval: 60_000,
  });
}

export function useAddTicket() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ticket: NewTicket) => postJson<Ticket>("/tickets", ticket),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["tickets"] }),
  });
}
