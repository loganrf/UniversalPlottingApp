import { describe, expect, it } from 'vitest';
import { MAX_SCALE, clampViewport, fitViewport, panBy, screenToSheet, zoomAt } from './viewport';

const size = { width: 1000, height: 800 };

describe('viewport', () => {
  it('keeps the point under the pointer fixed when it zooms', () => {
    const v = fitViewport(size);
    const before = screenToSheet(v, size, 700, 200);
    const z = zoomAt(v, size, 3, 700, 200);
    const after = screenToSheet(z, size, 700, 200);
    expect(after.x).toBeCloseTo(before.x, 9);
    expect(after.y).toBeCloseTo(before.y, 9);
  });

  it('limits the zoom range (PLT-22)', () => {
    const v = fitViewport(size);
    expect(zoomAt(v, size, 0.1, 500, 400).scale).toBe(v.scale);
    expect(zoomAt(v, size, 1e6, 500, 400).scale).toBe(MAX_SCALE);
  });

  it('pans with the pointer', () => {
    const v = zoomAt(fitViewport(size), size, 4, 500, 400);
    const p = panBy(v, size, 40, 0);
    expect(p.cx).toBeLessThan(v.cx);
  });

  it('keeps the sheet in the view when it pans', () => {
    const v = zoomAt(fitViewport(size), size, 4, 500, 400);
    const p = panBy(v, size, -1e6, -1e6);
    // The right and bottom view edges stay at the sheet edge plus the margin.
    expect(screenToSheet(p, size, size.width, size.height).x).toBeCloseTo(106, 9);
    expect(screenToSheet(p, size, size.width, size.height).y).toBeCloseTo(-98, 9);
  });

  it('keeps the sheet in the center when the view is larger than the sheet', () => {
    const v = clampViewport({ cx: 50, cy: -30, scale: 1 }, size);
    expect(v.cx).toBeCloseTo(0, 12);
    expect(v.cy).toBeCloseTo(0, 12);
  });
});
