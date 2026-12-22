import styles from "./Avatar.module.css";

const colors = ["var(--sea-green)", "var(--marigold)", "var(--coral)", "var(--sea-mist)"];

/** A team member's initials, in a color that stays the same everywhere. */
export function Avatar({ id, name }: { id: number; name: string }) {
  const initials = name
    .split(" ")
    .map((word) => word[0])
    .join("");
  return (
    <span className={styles.avatar} style={{ background: colors[id % colors.length] }} aria-hidden>
      {initials}
    </span>
  );
}
