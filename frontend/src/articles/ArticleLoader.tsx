import type { ReactNode } from "react";
import { type ArticleWithTickets, useArticle } from "../api/articles";
import { ApiError } from "../api/client";
import { Button } from "../components/Button";
import styles from "./ArticleLoader.module.css";

interface ArticleLoaderProps {
  id: string;
  children: (article: ArticleWithTickets) => ReactNode;
}

/** Shows its children once the article has loaded, and says so if it can't. */
export function ArticleLoader({ id, children }: ArticleLoaderProps) {
  const { data, error, refetch } = useArticle(id);
  if (data) return children(data);
  if (!error) return <p className={styles.message}>Loading the article</p>;
  // A 422 is an address whose id isn't a number.
  if (error instanceof ApiError && [404, 422].includes(error.status)) {
    return <p className={styles.message}>There's no article at this address.</p>;
  }
  return (
    <div className={styles.message}>
      <p>The article didn't load. Check that Support is still running, then try again.</p>
      <Button onClick={() => void refetch()}>Try again</Button>
    </div>
  );
}
