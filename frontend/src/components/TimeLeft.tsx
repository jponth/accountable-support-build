import { Check, Clock, Flag } from "lucide-react";
import type { Target } from "../api/tickets";
import { formatDateTime } from "../lib/dates";
import { targetState, timeFromTarget } from "../lib/sla";
import styles from "./TimeLeft.module.css";

/** The time left on one of a ticket's SLA targets, or how it ended. */
export function TimeLeft({ target, now }: { target: Target; now: Date }) {
  const state = targetState(target, now);
  const time = timeFromTarget(target, now);
  const due = `Target: ${formatDateTime(target.due_at, now)}`;

  if (state === "met") {
    return (
      <span className={styles.met} title={due}>
        <Check size={14} aria-hidden />
        Met
      </span>
    );
  }
  if (state === "breached") {
    return (
      <span className={styles.breached} title={due}>
        <span className={`${styles.badge} ${target.stopped_at ? styles.past : styles.late}`}>
          <Flag size={12} aria-hidden />
          Breached
        </span>{" "}
        <span className={styles.time}>{time} late</span>
      </span>
    );
  }
  if (state === "close") {
    return (
      <span className={`${styles.badge} ${styles.close}`} title={due}>
        <Clock size={13} aria-hidden />
        {time} left
      </span>
    );
  }
  return (
    <span className={styles.time} title={due}>
      {time} left
    </span>
  );
}
