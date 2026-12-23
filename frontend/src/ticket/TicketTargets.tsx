import type { TicketDetail } from "../api/tickets";
import { TimeLeft } from "../components/TimeLeft";
import { formatDateTime } from "../lib/dates";
import { useNow } from "../lib/useNow";
import styles from "./SidePanel.module.css";

/** The time left on each of the ticket's SLA targets, and when they're due. */
export function TicketTargets({ ticket }: { ticket: TicketDetail }) {
  const now = useNow();
  const targets = [
    { label: "First reply", target: ticket.sla.first_reply },
    { label: "Solve", target: ticket.sla.solve },
  ];
  return (
    <section className={styles.panel} aria-labelledby="targets">
      <h2 id="targets">Targets</h2>
      <dl className={styles.facts}>
        {targets.map(({ label, target }) => (
          <div key={label}>
            <dt>
              {label}
              <div>Due: {formatDateTime(target.due_at, now)}</div>
            </dt>
            <dd>
              <TimeLeft target={target} now={now} />
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
