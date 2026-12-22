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
