import { describe, expect, it } from 'vitest';
import { MAX_SCALE, fitViewport, panBy, screenToSheet, zoomAt } from './viewport';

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
});
