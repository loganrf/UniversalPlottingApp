/**
 * Piloting: lines of position from bearings, fixes, running fixes and
 * bow-angle problems (PIL-01 to PIL-05). The calculations use the plotting
 * sheet plane, the same plane that the user draws on.
 */
import { DEG, norm360 } from '../geo/angles';
import { fromSheet, toSheet, type SheetPoint, type SheetSetup } from '../geo/sheet-geometry';
import type { Position } from '../geo/sailing';

export interface Lop {
  /** A point on the line. */
  through: Position;
  /** Direction of the line, degrees true. */
  direction: number;
}

/** LOP from a true bearing to a charted object: the line through the object on the bearing (PIL-01). */
export const bearingLop = (object: Position, bearing: number): Lop => ({ through: object, direction: norm360(bearing) });

const unit = (deg: number): SheetPoint => ({ x: Math.sin(deg * DEG), y: Math.cos(deg * DEG) });

/** Intersection of two LOPs, or null when they are parallel (less than 1° apart). */
export function intersect(setup: SheetSetup, a: Lop, b: Lop): Position | null {
  const p = toSheet(setup, a.through.lat, a.through.lon);
  const q = toSheet(setup, b.through.lat, b.through.lon);
  const r = unit(a.direction);
  const s = unit(b.direction);
  const cross = r.x * s.y - r.y * s.x;
  if (Math.abs(cross) < Math.sin(1 * DEG)) return null;
  const t = ((q.x - p.x) * s.y - (q.y - p.y) * s.x) / cross;
  return fromSheet(setup, { x: p.x + t * r.x, y: p.y + t * r.y });
}

export interface FixResult {
  /** The fix. With three LOPs, the center of the cocked hat. */
  fix: Position;
  /** The corners of the cocked hat, with three LOPs. */
  hat: Position[];
  /** The longest side of the cocked hat, in nm. 0 with two LOPs. */
  hatSize: number;
}

/** Fix from two or three LOPs (PIL-03). */
export function fixFromLops(setup: SheetSetup, lops: Lop[]): FixResult | null {
  if (lops.length < 2) return null;
  if (lops.length === 2) {
    const fix = intersect(setup, lops[0]!, lops[1]!);
    return fix ? { fix, hat: [], hatSize: 0 } : null;
  }
  const [a, b, c] = lops as [Lop, Lop, Lop];
  const corners = [intersect(setup, a, b), intersect(setup, b, c), intersect(setup, a, c)];
  if (corners.some((x) => x === null)) return null;
  const pts = (corners as Position[]).map((x) => toSheet(setup, x.lat, x.lon));
  const center = { x: (pts[0]!.x + pts[1]!.x + pts[2]!.x) / 3, y: (pts[0]!.y + pts[1]!.y + pts[2]!.y) / 3 };
  const side = (i: number, j: number) => Math.hypot(pts[i]!.x - pts[j]!.x, pts[i]!.y - pts[j]!.y);
  return { fix: fromSheet(setup, center), hat: corners as Position[], hatSize: Math.max(side(0, 1), side(1, 2), side(0, 2)) };
}

/** Advance (or, with a negative distance, retire) an LOP along a course (PIL-04, CEL-09). */
export function advanceLop(setup: SheetSetup, lop: Lop, course: number, distance: number): Lop {
  const p = toSheet(setup, lop.through.lat, lop.through.lon);
  const u = unit(course);
  return { through: fromSheet(setup, { x: p.x + distance * u.x, y: p.y + distance * u.y }), direction: lop.direction };
}

/**
 * Doubling the angle on the bow (PIL-05). With bow angles A1 and A2 = 2·A1,
 * the distance off at the second bearing equals the run between bearings.
 * In general (law of sines), distance off at the second bearing =
 * run · sin(A1) / sin(A2 − A1), and the distance off when abeam =
 * that distance · sin(A2).
 */
export function bowAngles(first: number, second: number, run: number): { offAtSecond: number; offAbeam: number } | null {
  if (!(first > 0 && second > first && second < 180)) return null;
  const offAtSecond = (run * Math.sin(first * DEG)) / Math.sin((second - first) * DEG);
  return { offAtSecond, offAbeam: offAtSecond * Math.sin(second * DEG) };
}

/** The named special cases of bow angles (Bowditch). */
export function bowSpecialCase(first: number, second: number): string | null {
  const near = (a: number, b: number) => Math.abs(a - b) < 0.6;
  if (near(first, 45) && near(second, 90)) return 'Bow and beam bearing: distance abeam equals the run.';
  if (near(first, 22.5) && near(second, 45)) return '22.5° and 45°: distance abeam is about 7/10 of the run.';
  if (near(first, 26.5) && near(second, 45)) return '26.5° and 45°: distance abeam equals the run.';
  if (Math.abs(second - 2 * first) < 0.6) return 'Doubled angle: distance off at the second bearing equals the run.';
  return null;
}

/** True bearing from a relative bearing and the true heading. */
export const relativeToTrue = (relative: number, heading: number): number => norm360(relative + heading);

export const reciprocal = (d: number): number => norm360(d + 180);
