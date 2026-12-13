import { describe, expect, it } from 'vitest';
import { deadReckon, rangeBearing } from '../geo/sailing';
import {
  advanceLop,
  bearingLop,
  bowAngles,
  bowSpecialCase,
  compassToTrue,
  elapsedHours,
  estimatedPosition,
  fixFromLops,
  formatError,
  intersect,
  setAndDrift,
  trueToCompass,
} from './index';

const setup = { midLat: 41, centralLon: -71 };

describe('time', () => {
  it('counts hours across midnight', () => {
    expect(elapsedHours('0800', '1030')).toBe(2.5);
    expect(elapsedHours('2300', '0100')).toBe(2);
    expect(elapsedHours('2400', '0100')).toBeNull();
  });
});

describe('compass (NAV-05)', () => {
  it('corrects compass to true: add east', () => {
    // Bowditch-style example: C 254°, D 3° W, V 14° E: M 251°, T 265°.
    const r = compassToTrue(254, -3, 14);
    expect(r.magnetic).toBe(251);
    expect(r.true).toBe(265);
  });

  it('uncorrects true to compass', () => {
    const r = trueToCompass(265, 14, -3);
    expect(r.magnetic).toBe(251);
    expect(r.compass).toBe(254);
    expect(formatError(-3)).toBe('3.0° W');
  });
});

describe('set and drift (NAV-03, NAV-04)', () => {
  it('finds the EP and inverts it', () => {
    const dr = { lat: 41.2, lon: -71.3 };
    const ep = estimatedPosition(dr, 120, 1.5, 2);
    expect(rangeBearing(dr, ep).distance).toBeCloseTo(3, 6);
    const sd = setAndDrift(dr, ep, 2);
    expect(sd.set).toBeCloseTo(120, 3);
    expect(sd.drift).toBeCloseTo(1.5, 3);
  });
});

describe('piloting (PIL-01 to PIL-05)', () => {
  it('fixes on two bearings', () => {
    const ship = { lat: 41.1, lon: -71.1 };
    const a = deadReckon(ship, 30, 6);
    const b = deadReckon(ship, 120, 4);
    const fix = intersect(setup, bearingLop(a, 30), bearingLop(b, 120))!;
    expect(rangeBearing(ship, fix).distance).toBeLessThan(0.05);
  });

  it('makes no cocked hat when three bearings meet', () => {
    const ship = { lat: 41.0, lon: -70.8 };
    const lops = [0, 100, 230].map((brg) => bearingLop(deadReckon(ship, brg, 5), brg));
    const r = fixFromLops(setup, lops)!;
    expect(r.hatSize).toBeLessThan(0.05);
    expect(rangeBearing(ship, r.fix).distance).toBeLessThan(0.05);
  });

  it('shows a cocked hat when they do not meet', () => {
    const ship = { lat: 41.0, lon: -70.8 };
    const lops = [0, 100, 230].map((brg, i) => bearingLop(deadReckon(ship, brg, 5), brg + (i === 2 ? 3 : 0)));
    expect(fixFromLops(setup, lops)!.hatSize).toBeGreaterThan(0.1);
  });

  it('makes a running fix with an advanced LOP', () => {
    const light = { lat: 41.0, lon: -71.0 };
    // The ship runs 090° T at 6 kn for 1 h. It sees the light at 045° T, then at 000° T.
    const end = deadReckon(light, 180, 5);
    const start = deadReckon(end, 270, 6);
    const first = bearingLop(light, rangeBearing(start, light).course);
    const second = bearingLop(light, 0);
    const fix = intersect(setup, advanceLop(setup, first, 90, 6), second)!;
    expect(rangeBearing(end, fix).distance).toBeLessThan(0.1);
  });

  it('solves bow angles', () => {
    const r = bowAngles(30, 60, 4)!;
    expect(r.offAtSecond).toBeCloseTo(4, 10);
    const s = bowAngles(45, 90, 3)!;
    expect(s.offAbeam).toBeCloseTo(3, 10);
    expect(bowAngles(26.565, 45, 5)!.offAbeam).toBeCloseTo(5, 2);
    expect(bowSpecialCase(45, 90)).toMatch(/beam/);
    expect(bowAngles(40, 30, 1)).toBeNull();
  });
});
