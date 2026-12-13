import { describe, expect, it } from 'vitest';
import {
  SHEET_LAYOUT,
  constructionPoints,
  fromSheet,
  meridianSpacing,
  meridians,
  obliqueRowHeight,
  parallels,
  toSheet,
} from './sheet-geometry';

const north = { midLat: 47, centralLon: -122 };
const south = { midLat: -33, centralLon: 151 };

describe('sheet geometry', () => {
  it('spaces meridians by d · cos(Lm) (PLT-11)', () => {
    expect(meridianSpacing(north)).toBeCloseTo(60 * Math.cos((47 * Math.PI) / 180), 10);
    expect(meridianSpacing({ midLat: 0, centralLon: 0 })).toBe(60);
  });

  it('matches the paper construction (PLT-12)', () => {
    const { rosePoint, foot } = constructionPoints(north);
    expect(foot.x).toBeCloseTo(meridianSpacing(north), 10);
    expect(Math.hypot(rosePoint.x, rosePoint.y)).toBeCloseTo(SHEET_LAYOUT.roseRadius, 10);
  });

  it('labels parallels and meridians in the correct direction (PLT-15)', () => {
    expect(parallels(north).map((p) => p.lat)).toEqual([46, 47, 48]);
    expect(parallels(south).map((p) => p.lat)).toEqual([-34, -33, -32]);
    const m = meridians(north);
    const east = m.find((x) => x.offset === 1);
    expect(east?.lon).toBe(-121);
    expect(east!.x).toBeGreaterThan(0);
    expect(meridians(south).find((x) => x.offset === 1)?.lon).toBe(152);
  });

  it('crosses the 180° meridian', () => {
    const m = meridians({ midLat: 10, centralLon: 180 });
    expect(m.find((x) => x.offset === 1)?.lon).toBe(-179);
    const p = toSheet({ midLat: 10, centralLon: 180 }, 10, -179.5);
    expect(p.x).toBeGreaterThan(0);
  });

  it('round-trips positions', () => {
    for (const setup of [north, south]) {
      const p = toSheet(setup, setup.midLat + 0.4, setup.centralLon - 0.7);
      const back = fromSheet(setup, p);
      expect(back.lat).toBeCloseTo(setup.midLat + 0.4, 10);
      expect(back.lon).toBeCloseTo(setup.centralLon - 0.7, 10);
    }
  });

  it('keeps one minute of latitude as one sheet unit (PLT-06)', () => {
    expect(toSheet(north, 47 + 1 / 60, -122).y).toBeCloseTo(1, 10);
  });

  it('places the oblique scale row for the latitude (PLT-14)', () => {
    const H = SHEET_LAYOUT.obliqueScale.height;
    const h = obliqueRowHeight(60);
    expect(h).toBeCloseTo(H / 2, 10);
    // The row width at that height is half the base: one minute of longitude at 60° is half a minute of latitude.
    expect(SHEET_LAYOUT.obliqueScale.width * (1 - h / H)).toBeCloseTo(30, 10);
  });
});

describe('sheet plane sailing', () => {
  it('agrees with the drawn line', async () => {
    const { sheetDeadReckon, sheetRangeBearing } = await import('./sheet-geometry');
    const s = { midLat: 47, centralLon: -122 };
    const end = sheetDeadReckon(s, { lat: 47.2, lon: -122.3 }, 60, 25);
    const rb = sheetRangeBearing(s, { lat: 47.2, lon: -122.3 }, end);
    expect(rb.course).toBeCloseTo(60, 9);
    expect(rb.distance).toBeCloseTo(25, 9);
  });
});
