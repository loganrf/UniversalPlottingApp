/** Watch times as HHMM text (UTC). */

/** Minutes after 0000 for a HHMM time, or null. */
export function hhmmToMinutes(t: string): number | null {
  if (!/^\d{4}$/.test(t)) return null;
  const h = Number(t.slice(0, 2));
  const m = Number(t.slice(2));
  if (h > 23 || m > 59) return null;
  return h * 60 + m;
}

export function minutesToHhmm(min: number): string {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}${String(m % 60).padStart(2, '0')}`;
}

/** Hours from one HHMM time to a later one. A later time that is smaller is on the next day. */
export function elapsedHours(from: string, to: string): number | null {
  const a = hhmmToMinutes(from);
  const b = hhmmToMinutes(to);
  if (a === null || b === null) return null;
  return (((b - a) % 1440) + 1440) % 1440 / 60;
}
