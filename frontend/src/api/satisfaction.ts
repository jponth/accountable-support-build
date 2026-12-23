import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError, putJson } from "./client";

export interface Rating {
  /** From 1 to 5. */
  score: number;
  comment: string | null;
}

/** What the customer sees about their ticket. */
export interface Satisfaction {
  number: number;
  subject: string;
  contact_name: string;
  is_solved: boolean;
  rating: Rating | null;
}

const queryKey = (number: string) => ["satisfaction", number];
const path = (number: string) => `/satisfaction/${encodeURIComponent(number)}`;

export function useSatisfaction(number: string) {
  return useQuery({
    queryKey: queryKey(number),
    queryFn: ({ signal }) => api<Satisfaction>(path(number), { signal }),
    // There's no use asking again for a ticket that doesn't exist.
    retry: (failures, error) => !(error instanceof ApiError && error.status < 500) && failures < 1,
  });
}

export function useRateTicket(number: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (rating: { score: number; comment: string }) =>
      putJson<Satisfaction>(path(number), rating),
    onSuccess: (saved) => {
      queryClient.setQueryData(queryKey(number), saved);
      return queryClient.invalidateQueries({ queryKey: ["tickets"] });
    },
    onError: (error) => {
      // The team reopened the ticket while the page was open, so show where it is now.
      if (error instanceof ApiError && error.status === 409) {
        return queryClient.invalidateQueries({ queryKey: queryKey(number) });
      }
    },
  });
}
