/** Angle and position helpers. No browser dependency (spec 11.2). */

export const DEG = Math.PI / 180;

export const toRad = (deg: number): number => deg * DEG;
export const toDeg = (rad: number): number => rad / DEG;

/** Normalize an angle to the range [0, 360). */
export function norm360(deg: number): number {
  const r = deg % 360;
  return r < 0 ? r + 360 : r;
}

/** Normalize a longitude to the range (-180, 180]. */
export function normLon(deg: number): number {
  const r = norm360(deg);
  return r > 180 ? r - 360 : r;
}

export type AngleFormat = 'dm' | 'dms';

const PRIME = '′';
const DOUBLE_PRIME = '″';

function splitDM(value: number, decimals: number): { d: number; m: number } {
  const abs = Math.abs(value);
  const factor = 10 ** decimals;
  // Round on the minutes, then carry into the degrees.
  const totalMinutes = Math.round(abs * 60 * factor) / factor;
  const d = Math.floor(totalMinutes / 60 + 1e-9);
  const m = totalMinutes - d * 60;
  return { d, m: Math.abs(m) < 1e-9 ? 0 : m };
}

function splitDMS(value: number, decimals: number): { d: number; m: number; s: number } {
  const abs = Math.abs(value);
  const factor = 10 ** decimals;
  const totalSeconds = Math.round(abs * 3600 * factor) / factor;
  const d = Math.floor(totalSeconds / 3600 + 1e-9);
  const rem = totalSeconds - d * 3600;
  const m = Math.floor(rem / 60 + 1e-9);
  const s = rem - m * 60;
  return { d, m, s: Math.abs(s) < 1e-9 ? 0 : s };
}

function formatAngle(value: number, hemi: string, format: AngleFormat, degDigits: number): string {
  if (format === 'dms') {
    const { d, m, s } = splitDMS(value, 0);
    return `${String(d).padStart(degDigits, '0')}° ${String(m).padStart(2, '0')}${PRIME} ${String(Math.round(s)).padStart(2, '0')}${DOUBLE_PRIME} ${hemi}`;
  }
  const { d, m } = splitDM(value, 1);
  return `${String(d).padStart(degDigits, '0')}° ${m.toFixed(1).padStart(4, '0')}${PRIME} ${hemi}`;
}

/** Format a latitude, for example `47° 41.2′ N` (UI-10). */
export function formatLat(lat: number, format: AngleFormat = 'dm'): string {
  return formatAngle(lat, lat < 0 ? 'S' : 'N', format, 2);
}

/** Format a longitude, for example `122° 18.7′ W` (UI-10). */
export function formatLon(lon: number, format: AngleFormat = 'dm'): string {
  const l = normLon(lon);
  return formatAngle(l, l < 0 ? 'W' : 'E', format, 3);
}

/** Format a whole-degree label for a parallel or meridian, for example `47° N`. */
export function formatDegreeLabel(value: number, kind: 'lat' | 'lon'): string {
  const v = kind === 'lon' ? normLon(value) : value;
  const rounded = Math.round(Math.abs(v));
  if (rounded === 0) return '0°';
  if (kind === 'lon' && rounded === 180) return '180°';
  const hemi = kind === 'lat' ? (v < 0 ? 'S' : 'N') : v < 0 ? 'W' : 'E';
  return `${rounded}° ${hemi}`;
}

/** Format a true direction with three digits, for example `045° T` (UI-12). */
export function formatDirection(deg: number, ref: 'T' | 'M' | 'C' = 'T'): string {
  let d = Math.round(norm360(deg));
  if (d === 360) d = 0;
  return `${String(d).padStart(3, '0')}° ${ref}`;
}

/**
 * Make a signed decimal angle from degrees, minutes and a hemisphere letter.
 * South and West are negative.
 */
export function fromDM(degrees: number, minutes: number, hemi: 'N' | 'S' | 'E' | 'W'): number {
  const v = Math.abs(degrees) + Math.abs(minutes) / 60;
  return hemi === 'S' || hemi === 'W' ? -v : v;
}
