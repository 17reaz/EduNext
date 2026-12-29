/** Format a date using the browser's local calendar, without converting it to UTC. */
export function localDateInputValue(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Add calendar days in local time and return a date-only input value. */
export function addLocalCalendarDays(days: number, date: Date = new Date()): string {
  return localDateInputValue(new Date(date.getFullYear(), date.getMonth(), date.getDate() + days));
}
