import { Plus, X } from "lucide-react";
import { useRef, useState } from "react";
import { Link } from "react-router";
import { type Article, useArticles, useLinkArticle, useLinkedArticles } from "../api/articles";
import { TextInput } from "../components/Field";
import styles from "./LinkedArticles.module.css";
import panel from "./SidePanel.module.css";

const MOST_RESULTS = 5;

/** The help articles linked to a ticket, with a search to link more. */
export function LinkedArticles({ number }: { number: number }) {
  const { data: linked, isError } = useLinkedArticles(number);
  const change = useLinkArticle(number);
  const [search, setSearch] = useState("");
  const searchBox = useRef<HTMLInputElement>(null);

  function link(article: Article) {
    change.mutate({ article, isLinked: true }, { onSuccess: () => setSearch("") });
    searchBox.current?.focus();
  }

  function unlink(article: Article) {
    change.mutate({ article, isLinked: false });
    searchBox.current?.focus();
  }

  return (
    <section className={panel.panel} aria-labelledby="linked-articles">
      <h2 id="linked-articles">Help articles</h2>
      {isError ? (
        <p className={panel.error}>The linked articles didn't load.</p>
      ) : !linked ? (
        <p className={styles.none}>Loading articles</p>
      ) : linked.length === 0 ? (
        <p className={styles.none}>No articles linked yet.</p>
      ) : (
        <ul className={styles.list} aria-label="Linked articles">
          {linked.map((article) => (
            <li key={article.id} className={styles.linked}>
              <div>
                <Link to={`/articles/${article.id}`} className={styles.title}>
                  {article.title}
                </Link>
                <div className={panel.soft}>{article.category}</div>
              </div>
              <button
                type="button"
                className={styles.unlink}
                aria-label={`Unlink ${article.title}`}
                title="Unlink"
                disabled={change.isPending}
                onClick={() => unlink(article)}
              >
                <X size={16} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div>
        <TextInput
          ref={searchBox}
          type="search"
          aria-label="Search articles to link"
          placeholder="Search articles to link"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        {change.isError && (
          <p className={panel.error} role="alert">
            {change.variables.isLinked ? "The article wasn't linked." : "The article wasn't unlinked."}{" "}
            Check that Support is still running, then try again.
          </p>
        )}
        {search.trim() && linked && (
          <Results search={search} linked={linked} isBusy={change.isPending} onChoose={link} />
        )}
      </div>
    </section>
  );
}

interface ResultsProps {
  search: string;
  linked: Article[];
  isBusy: boolean;
  onChoose: (article: Article) => void;
}

function Results({ search, linked, isBusy, onChoose }: ResultsProps) {
  const { data: found, isError } = useArticles(search);
  if (isError) return <p className={panel.error}>The search didn't work. Try again.</p>;
  if (!found) return null;

  const unlinked = found.filter(({ id }) => !linked.some((article) => article.id === id));
  if (unlinked.length === 0) {
    return (
      <p className={styles.message}>
        {found.length === 0 ? "No articles match." : "Every match is already linked."}
      </p>
    );
  }
  const more = unlinked.length - MOST_RESULTS;
  return (
    <>
      <ul className={styles.list} aria-label="Articles found">
        {unlinked.slice(0, MOST_RESULTS).map((article) => (
          <li key={article.id}>
            <button
              type="button"
              className={styles.result}
              aria-label={`Link ${article.title}`}
              disabled={isBusy}
              onClick={() => onChoose(article)}
            >
              <span>
                <span className={styles.title}>{article.title}</span>
                <span className={panel.soft}>{article.category}</span>
              </span>
              <Plus size={16} aria-hidden />
            </button>
          </li>
        ))}
      </ul>
      {more > 0 && <p className={styles.message}>{more} more. Add a word to narrow the search.</p>}
    </>
  );
}
