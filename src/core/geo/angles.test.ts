import { describe, expect, it } from 'vitest';
import { formatDegreeLabel, formatDirection, formatLat, formatLon, fromDM, norm360, normLon } from './angles';

describe('angles', () => {
  it('normalizes angles', () => {
    expect(norm360(-10)).toBe(350);
    expect(norm360(720)).toBe(0);
    expect(normLon(190)).toBe(-170);
    expect(normLon(-180)).toBe(180);
  });

  it('formats positions in degrees and decimal minutes (UI-10)', () => {
    expect(formatLat(fromDM(47, 41.2, 'N'))).toBe('47° 41.2′ N');
    expect(formatLon(fromDM(122, 18.7, 'W'))).toBe('122° 18.7′ W');
    expect(formatLat(fromDM(5, 3.04, 'S'))).toBe('05° 03.0′ S');
    expect(formatLon(fromDM(8, 0, 'E'))).toBe('008° 00.0′ E');
  });

  it('carries 59.96 minutes into the next degree', () => {
    expect(formatLat(fromDM(47, 59.96, 'N'))).toBe('48° 00.0′ N');
  });

  it('formats degrees, minutes and seconds', () => {
    expect(formatLat(fromDM(47, 41.5, 'N'), 'dms')).toBe('47° 41′ 30″ N');
  });

  it('formats degree labels and directions (UI-12)', () => {
    expect(formatDegreeLabel(-33, 'lat')).toBe('33° S');
    expect(formatDegreeLabel(-122, 'lon')).toBe('122° W');
    expect(formatDegreeLabel(0, 'lon')).toBe('0°');
    expect(formatDirection(45)).toBe('045° T');
    expect(formatDirection(359.7)).toBe('000° T');
  });
});
