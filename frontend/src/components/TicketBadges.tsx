import type { Priority, Status } from "../api/tickets";
import styles from "./TicketBadges.module.css";

const priorityStyles: Record<Priority, string | undefined> = {
  Low: styles.low,
  Normal: styles.normal,
  High: styles.high,
  Urgent: styles.urgent,
};

const statusStyles: Record<Status, string | undefined> = {
  New: styles.new,
  Open: styles.open,
  "Waiting on customer": styles.waiting,
  Solved: styles.solved,
};

export function PriorityBadge({ priority }: { priority: Priority }) {
  return <span className={`${styles.priority} ${priorityStyles[priority]}`}>{priority}</span>;
}

export function StatusLabel({ status }: { status: Status }) {
  return (
    <span className={styles.status}>
      <span className={`${styles.dot} ${statusStyles[status]}`} />
      {status}
    </span>
  );
}
