/**
 * Pan and zoom state of the sheet view (PLT-22). Pure functions, so that
 * they run in Node for tests.
 */
import { SHEET_LAYOUT } from '../core/geo/sheet-geometry';

export interface Viewport {
  /** Sheet point at the center of the view, in sheet units. */
  cx: number;
  cy: number;
  /** Screen pixels for one sheet unit (one minute of latitude). */
  scale: number;
}

export interface ScreenSize {
  width: number;
  height: number;
}

/** Margin around the sheet when it fits the view, in sheet units. */
const FIT_MARGIN = 6;

/** CSS pixels in 10 mm of screen (96 px per inch). */
const PX_PER_10MM = (96 / 25.4) * 10;

/** Largest zoom: 0.1′ of latitude for 10 mm of screen (PLT-22). */
export const MAX_SCALE = PX_PER_10MM / 0.1;

/** The scale that shows the full sheet. */
export function fitScale(size: ScreenSize): number {
  const w = (SHEET_LAYOUT.halfWidth + FIT_MARGIN) * 2;
  const h = (SHEET_LAYOUT.halfHeight + FIT_MARGIN) * 2;
  return Math.min(size.width / w, size.height / h);
}

export function fitViewport(size: ScreenSize): Viewport {
  return { cx: 0, cy: 0, scale: fitScale(size) };
}

/**
 * Keep the zoom in range, and keep the sheet in the view. A view edge can go
 * past the sheet edge by FIT_MARGIN only, so that a pan does not show an empty
 * screen. When the view is larger than the sheet, the sheet stays in the center.
 */
export function clampViewport(v: Viewport, size: ScreenSize): Viewport {
  const scale = Math.min(Math.max(v.scale, fitScale(size)), MAX_SCALE);
  const limitX = Math.max(0, SHEET_LAYOUT.halfWidth + FIT_MARGIN - size.width / 2 / scale);
  const limitY = Math.max(0, SHEET_LAYOUT.halfHeight + FIT_MARGIN - size.height / 2 / scale);
  const cx = Math.min(Math.max(v.cx, -limitX), limitX);
  const cy = Math.min(Math.max(v.cy, -limitY), limitY);
  return { cx, cy, scale };
}

/** Screen point (px from the top left of the view) to a sheet point. */
export function screenToSheet(v: Viewport, size: ScreenSize, sx: number, sy: number): { x: number; y: number } {
  return {
    x: v.cx + (sx - size.width / 2) / v.scale,
    y: v.cy - (sy - size.height / 2) / v.scale,
  };
}

/** Zoom by a factor and keep the sheet point under (sx, sy) in the same place. */
export function zoomAt(v: Viewport, size: ScreenSize, factor: number, sx: number, sy: number): Viewport {
  const before = screenToSheet(v, size, sx, sy);
  const scale = Math.min(Math.max(v.scale * factor, fitScale(size)), MAX_SCALE);
  const next = { ...v, scale };
  const after = screenToSheet(next, size, sx, sy);
  return clampViewport({ cx: v.cx + before.x - after.x, cy: v.cy + before.y - after.y, scale }, size);
}

/** Pan by a screen distance in pixels. */
export function panBy(v: Viewport, size: ScreenSize, dx: number, dy: number): Viewport {
  return clampViewport({ ...v, cx: v.cx - dx / v.scale, cy: v.cy + dy / v.scale }, size);
}

/** The SVG viewBox for a view. SVG y increases downward, so the sheet y is negated. */
export function viewBox(v: Viewport, size: ScreenSize): string {
  const w = size.width / v.scale;
  const h = size.height / v.scale;
  return `${v.cx - w / 2} ${-v.cy - h / 2} ${w} ${h}`;
}
