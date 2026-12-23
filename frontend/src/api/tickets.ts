import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError, patchJson, postJson } from "./client";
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

interface EntryBase {
  id: number;
  created_at: string;
}

/** Something written in the conversation. */
export interface Message extends EntryBase {
  kind: "customer" | "reply" | "note";
  author: string;
  body: string;
}

/** A new status, priority or assignee. An assignee is a name, or null for nobody. */
export interface Change extends EntryBase {
  kind: "change";
  field: "status" | "priority" | "assignee";
  old_value: string | null;
  new_value: string | null;
}

export type Entry = Message | Change;

export interface TicketDetail extends Ticket {
  contact_job_title: string;
  contact_email: string;
  /** The conversation, oldest first. */
  entries: Entry[];
}

export interface TicketChanges {
  status?: Status;
  priority?: Priority;
  /** Null for nobody. */
  assignee_id?: number | null;
}

export type NewMessage = Pick<Message, "kind" | "body">;

const detailKey = (number: string) => ["tickets", "detail", number];

/** One ticket with its conversation, by the number in the page's address. */
export function useTicket(number: string) {
  return useQuery({
    queryKey: detailKey(number),
    queryFn: ({ signal }) =>
      api<TicketDetail>(`/tickets/${encodeURIComponent(number)}`, { signal }),
    retry: (failures, error) => failures < 1 && !isMissing(error),
  });
}

/** Whether an error means there's no such ticket, rather than that something went wrong. */
export function isMissing(error: Error | null): boolean {
  return error instanceof ApiError && (error.status === 404 || error.status === 422);
}

/** Saves something about a ticket. The backend answers with the whole ticket as it is now. */
function useTicketMutation<T>(number: number, save: (values: T) => Promise<TicketDetail>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: save,
    // One at a time for each ticket, so that the answers arrive in order.
    scope: { id: `ticket-${number}` },
    onSuccess: async (ticket) => {
      const queryKey = detailKey(String(number));
      // A refresh that started before the change would bring the old ticket back.
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData(queryKey, ticket);
      void queryClient.invalidateQueries({ queryKey: ["tickets", "list"] });
    },
  });
}

export function useAddMessage(number: number) {
  return useTicketMutation(number, (message: NewMessage) =>
    postJson<TicketDetail>(`/tickets/${number}/entries`, message),
  );
}

export function useChangeTicket(number: number) {
  return useTicketMutation(number, (changes: TicketChanges) =>
    patchJson<TicketDetail>(`/tickets/${number}`, changes),
  );
}
