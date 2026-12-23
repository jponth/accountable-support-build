import { type ReactNode, useState } from "react";
import { useParams } from "react-router";
import { ApiError } from "../api/client";
import { type Satisfaction, useSatisfaction } from "../api/satisfaction";
import { Button } from "../components/Button";
import { RatingStars } from "../components/RatingStars";
import { usePageTitle } from "../lib/usePageTitle";
import { RatingForm } from "./RatingForm";
import styles from "./SatisfactionPage.module.css";

/** The page a customer opens from a link to rate the answer to their solved ticket. */
export function SatisfactionPage() {
  usePageTitle("Rate our support");
  const { number = "" } = useParams();
  const { data, error, refetch } = useSatisfaction(number);

  return (
    <div className={styles.page}>
      <div className={styles.brand}>
        <img src="/favicon.svg" alt="" width="34" height="34" />
        <span className={styles.suite}>Accountable</span>
        <span className={styles.product}>Support</span>
      </div>
      <main className={styles.card}>
        {data ? (
          <TicketRating ticket={data} />
        ) : !error ? (
          <p className={styles.text}>Loading your ticket</p>
        ) : error instanceof ApiError && error.status < 500 ? (
          <Message title="We can't find that ticket">
            Check that you have the whole link, or ask the support team to send it again.
          </Message>
        ) : (
          <Message title="Your ticket didn't load">
            <Button onClick={() => void refetch()}>Try again</Button>
          </Message>
        )}
      </main>
    </div>
  );
}

function TicketRating({ ticket }: { ticket: Satisfaction }) {
  const [isChanging, setIsChanging] = useState(false);
  const { rating } = ticket;
  const about = (
    <p className={styles.ticket}>
      <span className={styles.number}>#{ticket.number}</span> {ticket.subject}
    </p>
  );

  if (!ticket.is_solved) {
    return (
      <>
        <Message title="We're still working on this ticket">
          You can rate our answer once the ticket is solved.
        </Message>
        {about}
      </>
    );
  }
  if (rating && !isChanging) {
    return (
      <>
        <div role="status">
          <Message title="Thank you for your rating">The support team can see it now.</Message>
        </div>
        {about}
        <RatingStars score={rating.score} size={34} />
        {rating.comment && <blockquote className={styles.comment}>“{rating.comment}”</blockquote>}
        <Button onClick={() => setIsChanging(true)}>Change your rating</Button>
      </>
    );
  }
  return (
    <>
      <Message title="How did we do?">
        Hi {ticket.contact_name.split(" ")[0]}, your ticket is solved. How would you rate our answer?
      </Message>
      {about}
      <RatingForm ticket={ticket} onSaved={() => setIsChanging(false)} />
    </>
  );
}

function Message({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h1>{title}</h1>
      <div className={styles.text}>{children}</div>
    </div>
  );
}
