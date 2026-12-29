/** Dates are "2027-01-29" strings, so time zones can never shift them. */
const DAY = 86_400_000;
const at = (date: string) => Date.parse(`${date}T00:00:00Z`);
const iso = (time: number) => new Date(time).toISOString().slice(0, 10);

export const isDate = (value: unknown): value is string => typeof value === "string" && /^20\d\d-\d\d-\d\d$/.test(value) && Number.isFinite(at(value)) && iso(at(value)) === value;
export const addDays = (date: string, days: number) => iso(at(date) + days * DAY);
export const daysBetween = (from: string, to: string) => Math.round((at(to) - at(from)) / DAY);
export const weekday = (date: string) => new Date(at(date)).getUTCDay();
export const later = (a: string, b: string) => (a > b ? a : b);

export function localToday(now = new Date()) {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export type Calendar = ReadonlySet<string>;

export const isWorkday = (date: string, off: Calendar) => weekday(date) % 6 !== 0 && !off.has(date);

/** The date itself when it is a working day, otherwise the next one. */
export function workdayFrom(date: string, off: Calendar) {
  let next = date;
  while (!isWorkday(next, off)) next = addDays(next, 1);
  return next;
}

export function addWorkdays(date: string, days: number, off: Calendar) {
  let next = date;
  for (let left = days; left > 0; ) {
    next = addDays(next, 1);
    if (isWorkday(next, off)) left -= 1;
  }
  return next;
}

/** Working days from one date to another. Negative when the second date is earlier. */
export function workdaysBetween(from: string, to: string, off: Calendar): number {
  if (to < from) return -workdaysBetween(to, from, off);
  let count = 0;
  for (let next = from; next < to; ) {
    next = addDays(next, 1);
    if (isWorkday(next, off)) count += 1;
  }
  return count;
}

const format = (options: Intl.DateTimeFormatOptions) => {
  const formatter = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", ...options });
  return (date: string) => formatter.format(at(date));
};
export const shortDate = format({ month: "short", day: "numeric" });
export const monthName = format({ month: "long" });
export const dayName = format({ weekday: "long" });
export const dayDate = format({ weekday: "short", month: "short", day: "numeric" });
export const longDate = format({ weekday: "long", month: "long", day: "numeric", year: "numeric" });
export const count = (value: number, one: string, many = `${one}s`) => `${value} ${value === 1 ? one : many}`;
