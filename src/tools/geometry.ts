/** Sheet-space geometry for the tools. Sheet units are nm; x east, y north. */
import { DEG, fromSheet, norm360, toDeg, toSheet, type SheetPoint, type SheetSetup } from '../core/geo';
import type { PlotObject } from '../core/plot';

export const sub = (a: SheetPoint, b: SheetPoint): SheetPoint => ({ x: a.x - b.x, y: a.y - b.y });
export const add = (a: SheetPoint, b: SheetPoint): SheetPoint => ({ x: a.x + b.x, y: a.y + b.y });
export const len = (v: SheetPoint): number => Math.hypot(v.x, v.y);
export const dist = (a: SheetPoint, b: SheetPoint): number => len(sub(a, b));

/** True direction of a sheet vector, degrees. On the sheet, north is up. */
export const courseOf = (v: SheetPoint): number => norm360(toDeg(Math.atan2(v.x, v.y)));

/** Sheet vector for a true direction and a length. */
export const vectorOf = (course: number, length: number): SheetPoint => ({
  x: length * Math.sin(course * DEG),
  y: length * Math.cos(course * DEG),
});

/** Smallest angle between two directions, 0 to 180. */
export function angleDiff(a: number, b: number): number {
  const d = Math.abs(norm360(a - b));
  return d > 180 ? 360 - d : d;
}

/** Smallest angle between two lines (a direction and its reciprocal are the same line), 0 to 90. */
export const lineAngleDiff = (a: number, b: number): number => {
  const d = angleDiff(a, b);
  return d > 90 ? 180 - d : d;
};

export function distToSegment(p: SheetPoint, a: SheetPoint, b: SheetPoint): number {
  const ab = sub(b, a);
  const l2 = ab.x * ab.x + ab.y * ab.y;
  if (l2 === 0) return dist(p, a);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * ab.x + (p.y - a.y) * ab.y) / l2));
  return dist(p, { x: a.x + t * ab.x, y: a.y + t * ab.y });
}

export interface ObjectGeometry {
  /** Points that other tools can snap to. */
  snaps: SheetPoint[];
  /** Distance from p to the object, in sheet units. */
  distance(p: SheetPoint): number;
}

/** Start and end of a line on the sheet. The line runs on its course in sheet space, as on paper. */
export function lineEnds(setup: SheetSetup, o: { start: { lat: number; lon: number }; course: number; distance: number }) {
  const a = toSheet(setup, o.start.lat, o.start.lon);
  return { a, b: add(a, vectorOf(o.course, o.distance)) };
}

export function geometryOf(setup: SheetSetup, o: PlotObject): ObjectGeometry {
  switch (o.type) {
    case 'line': {
      const { a, b } = lineEnds(setup, o);
      return { snaps: [a, b], distance: (p) => distToSegment(p, a, b) };
    }
    case 'circle': {
      const c = toSheet(setup, o.center.lat, o.center.lon);
      return { snaps: [c], distance: (p) => Math.abs(dist(p, c) - o.radius) };
    }
    case 'point': {
      const c = toSheet(setup, o.pos.lat, o.pos.lon);
      return { snaps: [c], distance: (p) => dist(p, c) };
    }
  }
}

/** The object nearest to p within tol sheet units, or null. Later objects win ties. */
export function hitTest(setup: SheetSetup, objects: PlotObject[], p: SheetPoint, tol: number): PlotObject | null {
  let best: PlotObject | null = null;
  let bestD = tol;
  for (const o of objects) {
    const d = geometryOf(setup, o).distance(p);
    if (d <= bestD) {
      best = o;
      bestD = d;
    }
  }
  return best;
}

/** Snap p to the nearest object point within tol sheet units. */
export function snapPoint(setup: SheetSetup, objects: PlotObject[], p: SheetPoint, tol: number): SheetPoint {
  let best = p;
  let bestD = tol;
  for (const o of objects) {
    for (const s of geometryOf(setup, o).snaps) {
      const d = dist(p, s);
      if (d <= bestD) {
        best = s;
        bestD = d;
      }
    }
  }
  return best;
}

export const toPosition = (setup: SheetSetup, p: SheetPoint) => fromSheet(setup, p);
