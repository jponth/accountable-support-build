import { Star } from "lucide-react";
import { type SubmitEvent, useState } from "react";
import { type Satisfaction, useRateTicket } from "../api/satisfaction";
import { Button } from "../components/Button";
import { Field, TextArea } from "../components/Field";
import styles from "./RatingForm.module.css";

const scores = [
  { value: 1, label: "Very poor" },
  { value: 2, label: "Poor" },
  { value: 3, label: "Fair" },
  { value: 4, label: "Good" },
  { value: 5, label: "Very good" },
];

interface RatingFormProps {
  ticket: Satisfaction;
  onSaved: () => void;
}

export function RatingForm({ ticket, onSaved }: RatingFormProps) {
  const [score, setScore] = useState(ticket.rating?.score ?? 0);
  const rateTicket = useRateTicket(String(ticket.number));

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const comment = String(new FormData(event.currentTarget).get("comment"));
    rateTicket.mutate({ score, comment }, { onSuccess: onSaved });
  }

  return (
    <form className={styles.form} onSubmit={submit}>
      <fieldset className={styles.scores}>
        <legend className={styles.legend}>Your rating, from 1 to 5</legend>
        {scores.map(({ value, label }) => (
          <label key={value} className={styles.score}>
            <input
              type="radio"
              name="score"
              value={value}
              required
              checked={score === value}
              onChange={() => setScore(value)}
              aria-label={`${value}, ${label}`}
            />
            <Star size={42} className={value <= score ? styles.on : styles.off} aria-hidden />
            <span className={styles.value}>{value}</span>
            <span className={styles.label}>{label}</span>
          </label>
        ))}
      </fieldset>
      <Field label="Comment (optional)">
        <TextArea name="comment" rows={4} maxLength={2000} defaultValue={ticket.rating?.comment ?? ""} />
      </Field>
      {rateTicket.isError && (
        <p className={styles.error} role="alert">
          Your rating wasn't saved. Please try again.
        </p>
      )}
      <Button look="primary" type="submit" disabled={rateTicket.isPending}>
        Send rating
      </Button>
    </form>
  );
}
