import { describe, expect, it } from 'vitest';
import { parseDirection, parseLat, parseLon, parsePositive } from './parse';

describe('parse', () => {
  it('parses latitudes', () => {
    expect(parseLat('47 41.2 N')).toBeCloseTo(47 + 41.2 / 60, 10);
    expect(parseLat('47° 41.2′ S')).toBeCloseTo(-(47 + 41.2 / 60), 10);
    expect(parseLat('47-41.2N')).toBeCloseTo(47 + 41.2 / 60, 10);
    expect(parseLat('47 41 30 N')).toBeCloseTo(47 + 41.5 / 60, 10);
    expect(parseLat('-12.5')).toBe(-12.5);
    expect(parseLat('91 N')).toBeNull();
    expect(parseLat('47 61 N')).toBeNull();
    expect(parseLat('47 10 E')).toBeNull();
  });

  it('parses longitudes', () => {
    expect(parseLon('122 18.7 W')).toBeCloseTo(-(122 + 18.7 / 60), 10);
    expect(parseLon('8 E')).toBe(8);
    expect(parseLon('181 E')).toBeNull();
  });

  it('parses directions and distances', () => {
    expect(parseDirection('045')).toBe(45);
    expect(parseDirection('045° T')).toBe(45);
    expect(parseDirection('360')).toBe(0);
    expect(parseDirection('361')).toBeNull();
    expect(parsePositive('12.5')).toBe(12.5);
    expect(parsePositive('0')).toBeNull();
    expect(parsePositive('-3')).toBeNull();
  });
});
