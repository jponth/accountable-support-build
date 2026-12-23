import type { Article } from "../api/articles";

/** Articles grouped by category, A to Z. Each group keeps the order the articles came in. */
export function byCategory(articles: Article[]): [string, Article[]][] {
  return [...Map.groupBy(articles, (article) => article.category)].sort(([a], [b]) =>
    a.localeCompare(b),
  );
}
