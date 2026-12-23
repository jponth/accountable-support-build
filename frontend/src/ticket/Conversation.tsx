import { ArrowRight, Lock } from "lucide-react";
import type { Change, Entry, Message } from "../api/tickets";
import { formatDateTime } from "../lib/dates";
import styles from "./Conversation.module.css";

const labels: Record<Message["kind"], string> = {
  customer: "Customer",
  reply: "Reply",
  note: "Internal note",
};

/** A ticket's messages, notes and changes, in the order they come. */
export function Conversation({ entries }: { entries: Entry[] }) {
  return (
    <ol className={styles.entries}>
      {entries.map((entry) =>
        entry.kind === "change" ? (
          <ChangeEntry key={entry.id} change={entry} />
        ) : (
          <MessageEntry key={entry.id} message={entry} />
        ),
      )}
    </ol>
  );
}

function Time({ iso }: { iso: string }) {
  return (
    <time className={styles.time} dateTime={iso}>
      {formatDateTime(iso)}
    </time>
  );
}

function MessageEntry({ message }: { message: Message }) {
  return (
    <li className={`${styles.message} ${styles[message.kind]}`}>
      <div className={styles.heading}>
        <span className={styles.author}>{message.author}</span>
        <span className={styles.label}>
          {message.kind === "note" && <Lock size={13} aria-hidden />}
          {labels[message.kind]}
        </span>
        <Time iso={message.created_at} />
      </div>
      <div className={styles.body}>{message.body}</div>
    </li>
  );
}

function ChangeEntry({ change }: { change: Change }) {
  return (
    <li className={styles.change}>
      <ArrowRight size={14} aria-hidden />
      <span>{describe(change)}</span>
      <Time iso={change.created_at} />
    </li>
  );
}

function describe({ field, old_value, new_value }: Change): string {
  if (field !== "assignee") {
    const name = field === "status" ? "Status" : "Priority";
    return `${name} changed from ${old_value} to ${new_value}`;
  }
  if (new_value === null) return `Unassigned from ${old_value}`;
  return old_value === null
    ? `Assigned to ${new_value}`
    : `Reassigned from ${old_value} to ${new_value}`;
}
