import { useEffect, useReducer } from "react";

/**
 * The current time, for showing times left as they count down. It renders again every few
 * seconds, and reads the clock on every render so that it's never behind new data.
 */
export function useNow(): Date {
  const [, tick] = useReducer((count: number) => count + 1, 0);
  useEffect(() => {
    const timer = setInterval(tick, 10_000);
    return () => clearInterval(timer);
  }, []);
  return new Date();
}
