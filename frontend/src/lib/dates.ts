const time = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });
const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });
const dayAndYear = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** A time from the API in the reader's time zone, such as "Today, 14:05" or "3 Nov, 09:30". */
export function formatDateTime(iso: string, now = new Date()): string {
  const date = new Date(iso);
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);

  let dayName = (date.getFullYear() === now.getFullYear() ? day : dayAndYear).format(date);
  if (date.toDateString() === now.toDateString()) dayName = "Today";
  else if (date.toDateString() === yesterday.toDateString()) dayName = "Yesterday";
  return `${dayName}, ${time.format(date)}`;
}

/** A date without a time, such as "2026-11-03", as "3 Nov". */
export function formatDay(date: string): string {
  // With a time, it's read in the reader's time zone. Without one, it would be read as UTC.
  return day.format(new Date(`${date}T00:00`));
}

/** A length of time, such as "25 min", "3.5 hours" or "2 days". */
export function formatHours(hours: number): string {
  const minutes = Math.round(hours * 60);
  if (minutes < 60) return `${minutes} min`;
  const inDays = hours >= 23.95;
  const amount = Math.round((inDays ? hours / 24 : hours) * 10) / 10;
  return `${amount} ${inDays ? "day" : "hour"}${amount === 1 ? "" : "s"}`;
}
