import type { ReactNode } from "react";

/** Opens the customer's page for rating a solved ticket, in a tab of its own. */
export function SatisfactionLink({ number, children }: { number: number; children: ReactNode }) {
  return (
    <a href={`/satisfaction/${number}`} target="_blank" rel="noreferrer">
      {children}
    </a>
  );
}
