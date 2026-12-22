import type { ComponentProps, ReactNode } from "react";
import styles from "./Field.module.css";

/** A form control with its label above it. */
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className={styles.field}>
      <span className={styles.label}>{label}</span>
      {children}
    </label>
  );
}

export function TextInput(props: ComponentProps<"input">) {
  return <input className={styles.control} {...props} />;
}

export function TextArea(props: ComponentProps<"textarea">) {
  return <textarea className={styles.control} {...props} />;
}

export function Select(props: ComponentProps<"select">) {
  return <select className={`${styles.control} ${styles.select}`} {...props} />;
}
