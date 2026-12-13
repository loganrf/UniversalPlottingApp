/**
 * Parse typed positions and directions. Accepts forms such as
 * `47 41.2 N`, `47° 41.2′ N`, `47-41.2N`, `47 41 30 N` and `-47.687`.
 */
import { norm360 } from './angles';

function parseAngle(text: string, pos: string, neg: string, max: number): number | null {
  const t = text.trim().toUpperCase().replace(/[°′″'"]/g, ' ');
  if (t === '') return null;
  const m = /^([+-]?)\s*(\d+(?:\.\d+)?)(?:[\s-]+(\d+(?:\.\d+)?))?(?:[\s-]+(\d+(?:\.\d+)?))?\s*([A-Z]?)$/.exec(t);
  if (!m) return null;
  const [, sign, d, mi, se, hemi] = m;
  if (hemi && hemi !== pos && hemi !== neg) return null;
  if (sign && hemi) return null;
  const deg = Number(d);
  const min = mi ? Number(mi) : 0;
  const sec = se ? Number(se) : 0;
  if ((mi && !Number.isInteger(deg)) || min >= 60 || sec >= 60 || (se && !Number.isInteger(min))) return null;
  let v = deg + min / 60 + sec / 3600;
  if (v > max) return null;
  if (sign === '-' || hemi === neg) v = -v;
  return v;
}

export const parseLat = (text: string): number | null => parseAngle(text, 'N', 'S', 90);
export const parseLon = (text: string): number | null => parseAngle(text, 'E', 'W', 180);

/** Parse a direction in degrees, 0 to 360. Returns a value in [0, 360). */
export function parseDirection(text: string): number | null {
  const t = text.trim().replace(/[°]/g, '').replace(/\s*[TtMmCc]$/, '');
  if (!/^\d{1,3}(\.\d+)?$/.test(t)) return null;
  const v = Number(t);
  return v > 360 ? null : norm360(v);
}

/** Parse a positive number, for example a distance in nm. */
export function parsePositive(text: string): number | null {
  const t = text.trim();
  if (!/^\d+(\.\d+)?$/.test(t)) return null;
  const v = Number(t);
  return v > 0 ? v : null;
}
