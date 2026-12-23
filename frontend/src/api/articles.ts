import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, postJson, putJson } from "./client";
import type { Ticket } from "./tickets";

export interface ArticleText {
  title: string;
  category: string;
  body: string;
}

export interface Article extends ArticleText {
  id: number;
  created_at: string;
  updated_at: string;
  /** How many tickets it's linked to. */
  ticket_count: number;
}

export interface ArticleWithTickets extends Article {
  tickets: Ticket[];
}

/** The articles that match a search, title matches first. An empty search finds them all. */
export function useArticles(search = "") {
  return useQuery({
    queryKey: ["articles", "list", search],
    queryFn: ({ signal }) =>
      api<Article[]>(`/articles?${new URLSearchParams({ search })}`, { signal }),
    // Keep showing the last list while the next one loads, so the page doesn't flicker.
    placeholderData: keepPreviousData,
  });
}

export function useArticle(id: string) {
  return useQuery({
    queryKey: ["articles", "detail", id],
    queryFn: ({ signal }) =>
      api<ArticleWithTickets>(`/articles/${encodeURIComponent(id)}`, { signal }),
  });
}

/** Saves changes to the article with this id, or adds a new one if there's no id. */
export function useSaveArticle(id?: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (text: ArticleText) =>
      id === undefined
        ? postJson<ArticleWithTickets>("/articles", text)
        : putJson<ArticleWithTickets>(`/articles/${id}`, text),
    onSuccess: (saved) => {
      queryClient.setQueryData(["articles", "detail", String(saved.id)], saved);
      return queryClient.invalidateQueries({ queryKey: ["articles"] });
    },
  });
}

/** The articles linked to a ticket, in the order they were linked. */
export function useLinkedArticles(number: number) {
  return useQuery({
    queryKey: linkedKey(number),
    queryFn: ({ signal }) => api<Article[]>(`/tickets/${number}/articles`, { signal }),
  });
}

const linkedKey = (number: number) => ["articles", "linked", number];

/** Links an article to a ticket, or unlinks it. */
export function useLinkArticle(number: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ article, isLinked }: { article: Article; isLinked: boolean }) =>
      api<Article[]>(`/tickets/${number}/articles/${article.id}`, {
        method: isLinked ? "PUT" : "DELETE",
      }),
    onSuccess: (linked) => {
      queryClient.setQueryData(linkedKey(number), linked);
      // Every article also shows its own linked tickets.
      void queryClient.invalidateQueries({ queryKey: ["articles"] });
    },
  });
}
