import { describe, expect, it } from 'vitest';
import { DEG } from '../geo/angles';
import { almanac } from './almanac';
import {
  altitudeAzimuth,
  assumedPosition,
  correctAltitude,
  dipMin,
  interceptFromHo,
  latitudeByMeridian,
  latitudeByPolaris,
  localApparentNoon,
  refractionMin,
  tpFactor,
} from './sight';

describe('altitude corrections (CEL-02)', () => {
  it('matches the Nautical Almanac tables', () => {
    expect(dipMin(2.4)).toBeCloseTo(2.73, 2); // A2: 2.4 m gives 2.7′
    expect(Math.abs(refractionMin(10) - 5.3)).toBeLessThan(0.1); // A2/A3: about 5.3′ at 10°
    expect(refractionMin(45)).toBeCloseTo(1.0, 1);
    expect(tpFactor(10, 1010)).toBeCloseTo(1, 10);
  });

  it('adds the lower-limb semi-diameter and the parallax', () => {
    const c = correctAltitude(
      { hs: 30, icMin: 0, eyeM: 0, limb: 'lower', tempC: 10, pressureHpa: 1010 },
      { hp: 0.0024, sd: 0.2717 },
    );
    // Sun lower limb at 30°: about +14.6′ in the A2 table (Oct to Mar).
    expect((c.ho - 30) * 60).toBeCloseTo(14.6, 0);
  });
});

describe('sight reduction (CEL-04, CEL-05)', () => {
  it('finds Hc and Zn', () => {
    expect(altitudeAzimuth(0, 0, 0).hc).toBeCloseTo(90, 9);
    const a = altitudeAzimuth(45, 0, 0);
    expect(a.hc).toBeCloseTo(45, 9);
    expect(a.zn).toBeCloseTo(180, 9);
    expect(altitudeAzimuth(0, 0, 90).zn).toBeCloseTo(270, 9);
    expect(altitudeAzimuth(0, 0, 270).zn).toBeCloseTo(90, 9);
  });

  it('chooses the AP by the standard rules', () => {
    const ap = assumedPosition(41.3, -70.2, 100.5);
    expect(ap.lat).toBe(41);
    expect(ap.lon).toBeCloseTo(-70.5, 9);
    expect(ap.lha).toBe(30);
    const east = assumedPosition(-33.8, 151.2, 250.25);
    expect(east.lat).toBe(-34);
    expect(Math.abs(east.lon - 151.2)).toBeLessThanOrEqual(0.5);
    expect(Number.isInteger(east.lha)).toBe(true);
  });

  it('gives an LOP through the true position', () => {
    const date = new Date('2026-06-21T15:00:00Z');
    const truePos = { lat: 41.5, lon: -70.6 };
    const alm = almanac('sun', date);
    const ho = altitudeAzimuth(truePos.lat, alm.dec, alm.gha + truePos.lon).hc;
    const r = interceptFromHo(ho, alm, 41.3, -70.9, false);
    // Distance from the true position to the LOP, on a local plane, in nm.
    const dx = (truePos.lon - r.ap.lon) * 60 * Math.cos(41.4 * DEG);
    const dy = (truePos.lat - r.ap.lat) * 60;
    const along = dx * Math.sin(r.zn * DEG) + dy * Math.cos(r.zn * DEG);
    expect(Math.abs(along - r.interceptMin)).toBeLessThan(0.3);
  });
});

describe('latitude and LAN (CEL-07, CEL-08)', () => {
  it('finds latitude at meridian passage', () => {
    expect(latitudeByMeridian(50, 10, true)).toBe(50);
    expect(latitudeByMeridian(50, 10, false)).toBe(-30);
  });

  it('finds latitude by Polaris', () => {
    const date = new Date('2026-03-01T02:00:00Z');
    const lon = -40;
    const p = almanac('star:Polaris', date);
    for (const lat of [10, 35, 60]) {
      const ho = altitudeAzimuth(lat, p.dec, p.gha + lon).hc;
      expect(Math.abs(latitudeByPolaris(ho, date, lon).lat - lat) * 60).toBeLessThan(0.3);
    }
  });

  it('finds local apparent noon', () => {
    // 11 February: the equation of time is about −14.2 min, so LAN at 0° is near 12:14 UT.
    const lan = localApparentNoon(new Date('2024-02-11T00:00:00Z'), 0);
    const minutes = lan.time.getUTCHours() * 60 + lan.time.getUTCMinutes() + lan.time.getUTCSeconds() / 60;
    expect(minutes).toBeGreaterThan(12 * 60 + 13.5);
    expect(minutes).toBeLessThan(12 * 60 + 14.8);
    expect(Math.abs(almanac('sun', lan.time).gha) % 360).toBeLessThan(0.01);
  });
});
