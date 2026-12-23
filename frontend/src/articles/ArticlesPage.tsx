import { Plus, Search, Ticket as TicketIcon } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { type Article, useArticles } from "../api/articles";
import { Button } from "../components/Button";
import { Select, TextInput } from "../components/Field";
import { formatDateTime } from "../lib/dates";
import { usePageTitle } from "../lib/usePageTitle";
import styles from "./ArticlesPage.module.css";
import { byCategory } from "./categories";

export function ArticlesPage() {
  usePageTitle("Knowledge base");
  const navigate = useNavigate();
  // The search and category are kept in the page's address, so they survive a refresh.
  const [params, setParams] = useSearchParams();
  const search = params.get("search") ?? "";
  const category = params.get("category") ?? "";
  const { data: found, isError, refetch } = useArticles(search);
  const { data: all = [] } = useArticles();

  function setFilter(name: "search" | "category", value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    setParams(next, { replace: true });
  }
  const clear = () => setParams({}, { replace: true });

  const isFiltered = Boolean(search || category);
  const groups = byCategory(found ?? []).filter(([name]) => !category || name === category);

  return (
    <>
      <header className={styles.header}>
        <h1>Knowledge base</h1>
        <Button look="primary" onClick={() => void navigate("/articles/new")}>
          <Plus size={18} aria-hidden />
          New article
        </Button>
      </header>

      <div className={styles.filters}>
        <div className={styles.search}>
          <Search size={17} aria-hidden />
          <TextInput
            type="search"
            aria-label="Search articles"
            placeholder="Search titles, categories and text"
            value={search}
            onChange={(event) => setFilter("search", event.target.value)}
          />
        </div>
        <Select
          aria-label="Category"
          value={category}
          onChange={(event) => setFilter("category", event.target.value)}
        >
          <option value="">All categories</option>
          {byCategory(all).map(([name]) => (
            <option key={name}>{name}</option>
          ))}
        </Select>
        <Button onClick={clear} disabled={!isFiltered}>
          Clear
        </Button>
      </div>

      {isError ? (
        <div className={styles.message}>
          <p>The articles didn't load. Check that Support is still running, then try again.</p>
          <Button onClick={() => void refetch()}>Try again</Button>
        </div>
      ) : !found ? (
        <p className={styles.message}>Loading articles</p>
      ) : groups.length === 0 ? (
        <div className={styles.message}>
          <p>{isFiltered ? "No articles match your search and category." : "No articles yet."}</p>
          {isFiltered && <Button onClick={clear}>Show all articles</Button>}
        </div>
      ) : (
        groups.map(([name, articles]) => (
          <section key={name} className={styles.group} aria-label={name}>
            <h2>{name}</h2>
            <ul className={styles.cards}>
              {articles.map((article) => (
                <ArticleCard key={article.id} article={article} />
              ))}
            </ul>
          </section>
        ))
      )}
    </>
  );
}

function ArticleCard({ article }: { article: Article }) {
  const { id, title, body, ticket_count: count, updated_at: updatedAt } = article;
  return (
    <li className={styles.card}>
      <Link to={`/articles/${id}`} className={styles.title}>
        {title}
      </Link>
      <p className={styles.excerpt}>{body}</p>
      <div className={styles.facts}>
        <span className={styles.count}>
          <TicketIcon size={15} aria-hidden />
          {count === 1 ? "1 ticket" : `${count} tickets`}
        </span>
        <span>Updated {formatDateTime(updatedAt)}</span>
      </div>
    </li>
  );
}
