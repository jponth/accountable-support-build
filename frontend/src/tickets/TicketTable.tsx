import { ArrowDown, ArrowUp } from "lucide-react";
import type { Ticket } from "../api/tickets";
import { Avatar } from "../components/Avatar";
import { RatingStars } from "../components/RatingStars";
import { PriorityBadge, StatusLabel } from "../components/TicketBadges";
import { TimeLeft } from "../components/TimeLeft";
import { formatDateTime } from "../lib/dates";
import { useNow } from "../lib/useNow";
import { SatisfactionLink } from "../satisfaction/SatisfactionLink";
import styles from "./TicketTable.module.css";
import type { Direction, SortColumn } from "./useTicketFilters";

const columns: { id: SortColumn; label: string }[] = [
  { id: "number", label: "Number" },
  { id: "subject", label: "Subject" },
  { id: "customer", label: "Customer" },
  { id: "priority", label: "Priority" },
  { id: "status", label: "Status" },
  { id: "first_reply", label: "First reply" },
  { id: "solve", label: "Solve" },
  { id: "assignee", label: "Assignee" },
  { id: "rating", label: "Rating" },
  { id: "created_at", label: "Created" },
];

interface TicketTableProps {
  tickets: Ticket[];
  sort: SortColumn;
  direction: Direction;
  onSort: (column: SortColumn) => void;
}

export function TicketTable({ tickets, sort, direction, onSort }: TicketTableProps) {
  const now = useNow();
  const Arrow = direction === "asc" ? ArrowUp : ArrowDown;
  return (
    <div className={styles.scroll}>
      <table className={styles.table}>
        <thead>
          <tr>
            {columns.map(({ id, label }) => (
              <th
                key={id}
                scope="col"
                className={id === "subject" ? styles.subject : undefined}
                aria-sort={sort !== id ? undefined : direction === "asc" ? "ascending" : "descending"}
              >
                <button type="button" onClick={() => onSort(id)}>
                  {label}
                  {sort === id && <Arrow size={14} aria-hidden />}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {tickets.map((ticket) => (
            <tr key={ticket.number}>
              <td className={styles.number}>#{ticket.number}</td>
              <td>
                <div className={styles.subject}>{ticket.subject}</div>
                {ticket.rating?.comment && (
                  <div className={styles.comment} title={ticket.rating.comment}>
                    “{ticket.rating.comment}”
                  </div>
                )}
              </td>
              <td className={styles.customer}>
                {ticket.organization.name}
                <div className={styles.contact}>{ticket.contact.name}</div>
              </td>
              <td>
                <PriorityBadge priority={ticket.priority} />
              </td>
              <td className={styles.status}>
                <StatusLabel status={ticket.status} />
              </td>
              <td>
                <TimeLeft target={ticket.sla.first_reply} now={now} />
              </td>
              <td>
                <TimeLeft target={ticket.sla.solve} now={now} />
              </td>
              <td>
                {ticket.assignee ? (
                  <span className={styles.assignee}>
                    <Avatar {...ticket.assignee} />
                    {ticket.assignee.name}
                  </span>
                ) : (
                  <span className={styles.unassigned}>Unassigned</span>
                )}
              </td>
              <td className={styles.rating}>
                {ticket.rating ? (
                  <RatingStars score={ticket.rating.score} />
                ) : (
                  ticket.status === "Solved" && (
                    <SatisfactionLink number={ticket.number}>Rating page</SatisfactionLink>
                  )
                )}
              </td>
              <td className={styles.created}>{formatDateTime(ticket.created_at, now)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
