/**
 * Geometry of the universal plotting sheet (spec section 4).
 *
 * Sheet units are nautical miles (nm). One minute of latitude is one unit
 * (PLT-06). The origin is the center of the compass rose, on the
 * mid-latitude parallel and the central meridian. x increases to the east
 * and y increases to the north.
 *
 * The sheet dimensions are in SHEET_LAYOUT. They follow the paper sheet as
 * well as we know it now. Spec Q6: measure a printed NGA VP-OS sheet before
 * release and adjust SHEET_LAYOUT only.
 */
import { DEG, normLon } from './angles';

export interface SheetSetup {
  /** Mid-latitude in signed degrees (north positive). A whole degree on paper. */
  midLat: number;
  /** Central meridian in signed degrees (east positive). */
  centralLon: number;
}

export const SHEET_LAYOUT = {
  /** Length of 1° of latitude, in sheet units (minutes of latitude). */
  degree: 60,
  /** Radius of the compass rose. It is 1° of latitude, so that the paper construction (PLT-12) gives a 1° meridian. */
  roseRadius: 60,
  /** Half width of the sheet, in sheet units. */
  halfWidth: 100,
  /** Half height of the sheet, in sheet units. */
  halfHeight: 92,
  /** Printed parallels, in whole degrees from the mid-latitude (PLT-01). */
  parallels: [-1, 0, 1],
  /** Position of the oblique longitude scale (lower right corner), sheet units. */
  obliqueScale: { x: 36, y: -84, width: 60, height: 28 },
  /** Mid-latitude limit. Above this, meridians are too close together for a useful sheet. */
  maxMidLat: 80,
} as const;

/** Distance between meridians 1° apart, in sheet units (PLT-11: d · cos(Lm)). */
export function meridianSpacing(setup: SheetSetup): number {
  return SHEET_LAYOUT.degree * Math.cos(setup.midLat * DEG);
}

export interface SheetPoint {
  x: number;
  y: number;
}

/** Convert a position (signed degrees) to sheet units. */
export function toSheet(setup: SheetSetup, lat: number, lon: number): SheetPoint {
  const dLon = normLon(lon - setup.centralLon);
  return {
    x: dLon * meridianSpacing(setup),
    y: (lat - setup.midLat) * SHEET_LAYOUT.degree,
  };
}

/** Convert a point in sheet units to a position (signed degrees). */
export function fromSheet(setup: SheetSetup, p: SheetPoint): { lat: number; lon: number } {
  return {
    lat: setup.midLat + p.y / SHEET_LAYOUT.degree,
    lon: normLon(setup.centralLon + p.x / meridianSpacing(setup)),
  };
}

export interface MeridianLine {
  /** Offset from the central meridian, in whole degrees. */
  offset: number;
  /** Signed longitude in degrees. */
  lon: number;
  /** x position in sheet units. */
  x: number;
}

/** The meridians that fit on the sheet, one per whole degree of longitude. */
export function meridians(setup: SheetSetup): MeridianLine[] {
  const spacing = meridianSpacing(setup);
  const n = Math.floor(SHEET_LAYOUT.halfWidth / spacing + 1e-9);
  const out: MeridianLine[] = [];
  for (let i = -n; i <= n; i++) {
    out.push({ offset: i, lon: normLon(setup.centralLon + i), x: i * spacing });
  }
  return out;
}

export interface ParallelLine {
  offset: number;
  lat: number;
  y: number;
}

/** The printed parallels (PLT-01, PLT-10). Parallels past a pole are left out. */
export function parallels(setup: SheetSetup): ParallelLine[] {
  return SHEET_LAYOUT.parallels
    .map((offset) => ({ offset, lat: setup.midLat + offset, y: offset * SHEET_LAYOUT.degree }))
    .filter((p) => Math.abs(p.lat) <= 90);
}

/**
 * The paper construction of the first meridian east of the center (PLT-12).
 * Draw a line from the rose center at the angle Lm above the horizontal.
 * Where it meets the rose, drop a vertical line. That line is the meridian
 * 1° from the central meridian.
 */
export function constructionPoints(setup: SheetSetup): { rosePoint: SheetPoint; foot: SheetPoint } {
  const a = Math.abs(setup.midLat) * DEG;
  const r = SHEET_LAYOUT.roseRadius;
  const rosePoint = { x: r * Math.cos(a), y: r * Math.sin(a) };
  return { rosePoint, foot: { x: rosePoint.x, y: 0 } };
}

/**
 * Rows of the oblique longitude scale (PLT-04, PLT-14).
 * The scale is a triangle. Its base is 60 minutes of latitude long, with a
 * tick for each minute. Lines join each tick to the apex above the left
 * end. The width of the triangle at height h is 60 · (1 − h / H). A row at
 * the height H · (1 − cos L) is 60 · cos(L) long, so the ticks along that row
 * are minutes of longitude at latitude L.
 */
export function obliqueRowHeight(lat: number): number {
  return SHEET_LAYOUT.obliqueScale.height * (1 - Math.cos(Math.abs(lat) * DEG));
}

/**
 * Dead reckoning on the sheet plane: the end of a line drawn on a true
 * course for a distance, as on paper. Use it for plots, so that a line and
 * its end point agree.
 */
export function sheetDeadReckon(
  setup: SheetSetup,
  start: { lat: number; lon: number },
  course: number,
  distance: number,
): { lat: number; lon: number } {
  const p = toSheet(setup, start.lat, start.lon);
  return fromSheet(setup, { x: p.x + distance * Math.sin(course * DEG), y: p.y + distance * Math.cos(course * DEG) });
}

/** Distance and true course between two positions, measured on the sheet plane. */
export function sheetRangeBearing(
  setup: SheetSetup,
  from: { lat: number; lon: number },
  to: { lat: number; lon: number },
): { course: number; distance: number } {
  const a = toSheet(setup, from.lat, from.lon);
  const b = toSheet(setup, to.lat, to.lon);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const distance = Math.hypot(dx, dy);
  const c = (Math.atan2(dx, dy) / DEG + 360) % 360;
  return { course: distance === 0 ? 0 : c, distance };
}
