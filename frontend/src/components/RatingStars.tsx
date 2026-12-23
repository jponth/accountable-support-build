import { Star } from "lucide-react";
import styles from "./RatingStars.module.css";

/** A customer's rating from 1 to 5, as stars. */
export function RatingStars({ score, size = 15 }: { score: number; size?: number }) {
  return (
    <span className={styles.stars} role="img" aria-label={`Rated ${score} out of 5`}>
      {[1, 2, 3, 4, 5].map((value) => (
        <Star key={value} size={size} className={value <= score ? styles.on : styles.off} aria-hidden />
      ))}
    </span>
  );
}
