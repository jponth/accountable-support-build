import type { ComponentProps } from "react";
import styles from "./Button.module.css";

interface ButtonProps extends ComponentProps<"button"> {
  /** "primary" for a page's main action, "quiet" for the others. */
  look?: "primary" | "quiet";
}

export function Button({ look = "quiet", type = "button", ...props }: ButtonProps) {
  return <button type={type} className={`${styles.button} ${styles[look]}`} {...props} />;
}
