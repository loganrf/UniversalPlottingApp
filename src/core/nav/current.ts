/** Set and drift (NAV-03, NAV-04). */
import type { Position } from '../geo/sailing';
import { deadReckon, rangeBearing } from '../geo/sailing';

/** Estimated position: the DR position moved by the current for the elapsed time. */
export function estimatedPosition(dr: Position, setDeg: number, driftKn: number, hours: number): Position {
  return deadReckon(dr, setDeg, driftKn * hours);
}

/** Set and drift from a DR position and a fix at the same time. */
export function setAndDrift(dr: Position, fix: Position, hours: number): { set: number; drift: number; distance: number } {
  const { course, distance } = rangeBearing(dr, fix);
  return { set: course, drift: hours > 0 ? distance / hours : 0, distance };
}
