import { type Status, statuses } from "../api/tickets";
import styles from "./StatusTabs.module.css";

interface StatusTabsProps {
  counts: Record<Status, number> | undefined;
  /** A status, or "" for all of them. */
  selected: string;
  onSelect: (status: string) => void;
}

export function StatusTabs({ counts, selected, onSelect }: StatusTabsProps) {
  const total = counts && statuses.reduce((sum, status) => sum + counts[status], 0);
  const tabs = [
    { value: "", label: "All tickets", count: total },
    ...statuses.map((status) => ({ value: status, label: status, count: counts?.[status] })),
  ];
  return (
    <div className={styles.tabs} role="group" aria-label="Status">
      {tabs.map(({ value, label, count }) => (
        <button
          key={label}
          type="button"
          className={styles.tab}
          aria-pressed={selected === value}
          onClick={() => onSelect(value)}
        >
          <span className={styles.count}>{count ?? "–"}</span>{" "}
          <span>{label}</span>
        </button>
      ))}
    </div>
  );
}
