import type { TicketDetail } from "../api/tickets";
import { RatingStars } from "../components/RatingStars";
import { SatisfactionLink } from "../satisfaction/SatisfactionLink";
import styles from "./SidePanel.module.css";

/** The customer's rating and comment, and the link they would rate a solved ticket from. */
export function TicketSatisfaction({ ticket }: { ticket: TicketDetail }) {
  const { rating } = ticket;
  const isSolved = ticket.status === "Solved";
  // A reopened ticket keeps the rating it had.
  if (!isSolved && !rating) return null;

  return (
    <section className={styles.panel} aria-labelledby="satisfaction">
      <h2 id="satisfaction">Customer rating</h2>
      {rating ? (
        <RatingStars score={rating.score} size={22} />
      ) : (
        <div className={styles.soft}>Not rated yet</div>
      )}
      {rating?.comment && <blockquote className={styles.quote}>“{rating.comment}”</blockquote>}
      {isSolved && (
        <div>
          <SatisfactionLink number={ticket.number}>Open the rating page</SatisfactionLink>
          <div className={styles.soft}>The page the customer sees</div>
        </div>
      )}
    </section>
  );
}
