import { ArrowLeft } from "lucide-react";
import { Link, useLocation, useParams } from "react-router";
import { isMissing, useTicket } from "../api/tickets";
import { Button } from "../components/Button";
import { usePageTitle } from "../lib/usePageTitle";
import { Composer } from "./Composer";
import { Conversation } from "./Conversation";
import { LinkedArticles } from "./LinkedArticles";
import { TicketFacts } from "./TicketFacts";
import styles from "./TicketPage.module.css";
import { TicketProperties } from "./TicketProperties";
import { TicketSatisfaction } from "./TicketSatisfaction";
import { TicketTargets } from "./TicketTargets";

export function TicketPage() {
  const { number = "" } = useParams();
  const { data: ticket, error, refetch } = useTicket(number);
  const missing = isMissing(error);
  usePageTitle(ticket ? `#${ticket.number} ${ticket.subject}` : missing ? "Ticket not found" : "Ticket");

  // Set by the ticket list, to go back to the same search, filters and sorting.
  const { state } = useLocation() as { state: { listSearch?: string } | null };

  return (
    <>
      <Link to={{ pathname: "/", search: state?.listSearch ?? "" }} className={styles.back}>
        <ArrowLeft size={16} aria-hidden />
        All tickets
      </Link>
      {ticket ? (
        <>
          <header className={styles.header}>
            <span className={styles.number}>#{ticket.number}</span>
            <h1>{ticket.subject}</h1>
          </header>
          <div className={styles.columns}>
            <section className={styles.panel} aria-labelledby="conversation">
              <h2 id="conversation">Conversation</h2>
              <Conversation entries={ticket.entries} />
              {/* The key starts another ticket with empty drafts. */}
              <Composer key={ticket.number} ticket={ticket} />
            </section>
            <aside className={styles.side} aria-label="About this ticket">
              <TicketProperties key={ticket.number} ticket={ticket} />
              <TicketTargets ticket={ticket} />
              <TicketSatisfaction ticket={ticket} />
              <LinkedArticles key={`articles-${ticket.number}`} number={ticket.number} />
              <TicketFacts ticket={ticket} />
            </aside>
          </div>
        </>
      ) : missing ? (
        <>
          <h1>Ticket not found</h1>
          <p>There's no ticket with this number.</p>
        </>
      ) : error ? (
        <div className={styles.message}>
          <p>The ticket didn't load. Check that Support is still running, then try again.</p>
          <Button onClick={() => void refetch()}>Try again</Button>
        </div>
      ) : (
        <p className={styles.message}>Loading ticket</p>
      )}
    </>
  );
}
