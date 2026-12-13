import { describe, expect, it } from 'vitest';
import { deadReckon, rangeBearing } from './sailing';

describe('mid-latitude sailing', () => {
  it('runs due north one degree in 60 nm', () => {
    const p = deadReckon({ lat: 10, lon: -40 }, 0, 60);
    expect(p.lat).toBeCloseTo(11, 10);
    expect(p.lon).toBeCloseTo(-40, 10);
  });

  it('runs due east with departure / cos(lat)', () => {
    const p = deadReckon({ lat: 60, lon: 0 }, 90, 30);
    expect(p.lat).toBeCloseTo(60, 10);
    expect(p.lon).toBeCloseTo(1, 6);
  });

  it('inverts dead reckoning with range and bearing', () => {
    const start = { lat: 47.5, lon: -122.3 };
    const end = deadReckon(start, 225, 42);
    const rb = rangeBearing(start, end);
    expect(rb.course).toBeCloseTo(225, 1);
    expect(rb.distance).toBeCloseTo(42, 1);
  });
});
