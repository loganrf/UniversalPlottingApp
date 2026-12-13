import { describe, expect, it } from 'vitest';
import { almanac, altitudeAzimuth, reduceSight } from '../core/celestial';
import { toSheet, type Position } from '../core/geo';
import type { LineObject } from '../core/plot';
import { lineEnds } from '../tools/geometry';
import { advanceLine, lanTime, noonSight, polarisSight, sightReduction } from './celestial-wizards';

const setup = { midLat: 41, centralLon: -50 };
const ctx = { setup };
const truth: Position = { lat: 41.2, lon: -49.6 };

/** Distance in nm from a position to the infinite line through a line object. */
function offLine(line: LineObject, p: Position): number {
  const { a, b } = lineEnds(setup, line);
  const q = toSheet(setup, p.lat, p.lon);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return Math.abs(dx * (q.y - a.y) - dy * (q.x - a.x)) / Math.hypot(dx, dy);
}

/** A sextant altitude that the observer at `truth` reads for a body. */
function hsAt(body: string, iso: string, eye = 2.5): number {
  const date = new Date(iso);
  const alm = almanac(body as never, date);
  const { hc } = altitudeAzimuth(truth.lat, alm.dec, alm.gha + truth.lon);
  let hs = hc;
  for (let i = 0; i < 3; i++) {
    const r = reduceSight({ body: body as never, date, hs, icMin: 0, eyeM: eye, limb: 'lower', tempC: 10, pressureHpa: 1010, drLat: truth.lat, drLon: truth.lon, useDr: true });
    hs += hc - r.alt.ho;
  }
  return hs;
}

const base = { ic: 0, eye: 2.5, temp: 10, pressure: 1010, dr: { lat: 41, lon: -50 }, ap: 'standard' };

describe('celestial wizards', () => {
  it('plots a Sun LOP through the true position (CEL-05)', () => {
    const r = sightReduction.compute(
      { ...base, body: 'sun', limb: 'lower', date: '2026-06-21', ut: '13:30:00', hs: hsAt('sun', '2026-06-21T13:30:00Z') },
      ctx,
    );
    expect(r.error).toBeUndefined();
    const [ap, az, lop] = r.plot!;
    expect(ap!.type).toBe('point');
    expect((az as LineObject).style).toBe('construction');
    expect(r.sight?.body).toBe('Sun');
    expect(offLine(lop as LineObject, truth)).toBeLessThan(0.5);
  });

  it('plots a star LOP through the true position with the DR as AP', () => {
    const r = sightReduction.compute(
      { ...base, ap: 'dr', body: 'star:Vega', date: '2026-06-21', ut: '01:10:00', hs: hsAt('star:Vega', '2026-06-21T01:10:00Z') },
      ctx,
    );
    expect(offLine(r.plot![2] as LineObject, truth)).toBeLessThan(0.5);
  });

  it('finds the latitude from a noon sight (CEL-07)', () => {
    // Meridian passage near 49.6° W: about 15:18 UT on 21 June.
    const lan = lanTime.compute({ date: '2026-06-21', dr: truth, drTime: '12:00:00', course: 0, speed: 0 }, ctx);
    const ut = lan.lines[0]!.value;
    const r = noonSight.compute(
      { limb: 'lower', date: '2026-06-21', ut, hs: hsAt('sun', `2026-06-21T${ut}Z`), ic: 0, eye: 2.5, bears: 'S', dr: { lat: 41, lon: -49.6 } },
      ctx,
    );
    const lat = r.lines.find((l) => l.label === 'LATITUDE')!.value;
    expect(lat).toMatch(/^41° 1[12]\.\d′ N$/);
  });

  it('finds the latitude from Polaris (CEL-07)', () => {
    const iso = '2026-06-21T01:10:00Z';
    const r = polarisSight.compute(
      { date: '2026-06-21', ut: '01:10:00', hs: hsAt('star:Polaris', iso), ic: 0, eye: 2.5, temp: 10, pressure: 1010, dr: { lat: 41, lon: -49.6 } },
      ctx,
    );
    expect(r.lines.find((l) => l.label === 'LATITUDE')!.value).toMatch(/^41° 1[12]\.\d′ N$/);
  });

  it('predicts LAN near 12:00 UT plus the longitude in time (CEL-08)', () => {
    const r = lanTime.compute({ date: '2026-06-21', dr: { lat: 41, lon: -60 }, drTime: '08:00:00', course: 90, speed: 0 }, ctx);
    // 60° W = 4 h. The equation of time on 21 June is about +1.7 min.
    expect(r.lines[0]!.value).toMatch(/^16:0[12]:\d\d$/);
  });

  it('advances an LOP along the run (CEL-09)', () => {
    const r = advanceLine.compute({ through: { lat: 41, lon: -50 }, dir: 0, t1: '0900', t2: '1100', course: 90, speed: 6 }, ctx);
    expect(r.lines[0]!.value).toBe('12.0 nm on 090° T');
    const line = r.plot![0] as LineObject;
    expect(line.course).toBe(0);
    expect(offLine(line, { lat: 41, lon: -50 + 12 / (60 * Math.cos((41 * Math.PI) / 180)) })).toBeLessThan(0.05);
  });
});
