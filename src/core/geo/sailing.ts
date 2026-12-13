/**
 * Mid-latitude sailing for dead reckoning (NAV-01) and for range and
 * bearing (TL-07). Accurate for the short distances on one plotting sheet.
 */
import { DEG, norm360, normLon, toDeg } from './angles';

export interface Position {
  lat: number;
  lon: number;
}

/** Position after a run on a true course for a distance in nm. */
export function deadReckon(start: Position, courseDeg: number, distanceNm: number): Position {
  const dLatMin = distanceNm * Math.cos(courseDeg * DEG);
  const lat = start.lat + dLatMin / 60;
  const midLat = (start.lat + lat) / 2;
  const departure = distanceNm * Math.sin(courseDeg * DEG);
  const dLonMin = departure / Math.cos(midLat * DEG);
  return { lat, lon: normLon(start.lon + dLonMin / 60) };
}

/** True course and distance (nm) from one position to another. */
export function rangeBearing(from: Position, to: Position): { course: number; distance: number } {
  const dLatMin = (to.lat - from.lat) * 60;
  const midLat = (from.lat + to.lat) / 2;
  const dLonMin = normLon(to.lon - from.lon) * 60;
  const departure = dLonMin * Math.cos(midLat * DEG);
  const distance = Math.hypot(dLatMin, departure);
  const course = distance === 0 ? 0 : norm360(toDeg(Math.atan2(departure, dLatMin)));
  return { course, distance };
}

/** Distance in nm for a speed in knots and a time in hours. */
export const distanceRun = (speedKn: number, hours: number): number => speedKn * hours;
