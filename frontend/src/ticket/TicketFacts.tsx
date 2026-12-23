import type { TicketDetail } from "../api/tickets";
import { formatDateTime } from "../lib/dates";
import styles from "./SidePanel.module.css";

/** Who raised the ticket, and when things happened to it. */
export function TicketFacts({ ticket }: { ticket: TicketDetail }) {
  const dates = [
    { label: "Created", at: ticket.created_at },
    { label: "First answered", at: ticket.first_answered_at },
    { label: "Solved", at: ticket.solved_at },
  ];
  return (
    <>
      <section className={styles.panel} aria-labelledby="customer">
        <h2 id="customer">Customer</h2>
        <div>
          <div className={styles.name}>{ticket.contact.name}</div>
          <div className={styles.soft}>
            {ticket.contact_job_title}, {ticket.organization.name}
          </div>
          <a className={styles.soft} href={`mailto:${ticket.contact_email}`}>
            {ticket.contact_email}
          </a>
        </div>
      </section>
      <section className={styles.panel} aria-labelledby="dates">
        <h2 id="dates">Dates</h2>
        <dl className={styles.facts}>
          {dates.map(({ label, at }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{at ? <time dateTime={at}>{formatDateTime(at)}</time> : "Not yet"}</dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  );
}
