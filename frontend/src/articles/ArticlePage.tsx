import { ArrowLeft, Pencil } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router";
import type { ArticleWithTickets } from "../api/articles";
import type { Ticket } from "../api/tickets";
import { Button } from "../components/Button";
import { StatusLabel } from "../components/TicketBadges";
import { formatDateTime } from "../lib/dates";
import { usePageTitle } from "../lib/usePageTitle";
import styles from "./ArticlePage.module.css";
import { ArticleLoader } from "./ArticleLoader";

export function ArticlePage() {
  const { id = "" } = useParams();
  return (
    <>
      <Link to="/articles" className={styles.back}>
        <ArrowLeft size={16} aria-hidden />
        Knowledge base
      </Link>
      <ArticleLoader id={id}>{(article) => <ArticleView article={article} />}</ArticleLoader>
    </>
  );
}

function ArticleView({ article }: { article: ArticleWithTickets }) {
  const { id, title, category, body, updated_at: updatedAt, tickets } = article;
  usePageTitle(title);
  const navigate = useNavigate();
  return (
    <div className={styles.columns}>
      <article className={styles.article}>
        <header className={styles.header}>
          <div>
            <p className={styles.category}>{category}</p>
            <h1>{title}</h1>
            <p className={styles.updated}>Updated {formatDateTime(updatedAt)}</p>
          </div>
          <Button onClick={() => void navigate(`/articles/${id}/edit`)}>
            <Pencil size={16} aria-hidden />
            Edit
          </Button>
        </header>
        <div className={styles.body}>{body}</div>
      </article>
      <LinkedTickets tickets={tickets} />
    </div>
  );
}

function LinkedTickets({ tickets }: { tickets: Ticket[] }) {
  return (
    <section className={styles.tickets} aria-labelledby="linked-tickets">
      <h2 id="linked-tickets">
        Linked tickets <span className={styles.count}>{tickets.length}</span>
      </h2>
      {tickets.length === 0 ? (
        <p className={styles.none}>No tickets are linked to this article yet.</p>
      ) : (
        <ul>
          {tickets.map(({ number, subject, organization, status }) => (
            <li key={number}>
              <Link to={`/tickets/${number}`} className={styles.subject}>
                {subject}
              </Link>
              <div className={styles.facts}>
                <span className={styles.number}>#{number}</span>
                <span>{organization.name}</span>
                <StatusLabel status={status} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
