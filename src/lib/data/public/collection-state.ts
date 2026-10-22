export type CollectionState<T> =
  | { status: "available"; items: T[] }
  | { status: "unavailable" };

export function classifyCollection<T>(
  rows: T[] | null | undefined,
  error: unknown,
): CollectionState<T> {
  if (error || !rows) return { status: "unavailable" };
  return { status: "available", items: rows };
}

export function formatAssociationDate(value: string | null, includeTime = false): string | null {
  if (!value) return null;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? new Date(`${value}T00:00:00+05:30`)
    : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(includeTime ? { hour: "numeric", minute: "2-digit" } : {}),
    timeZone: "Asia/Kolkata",
  }).format(date);
}
