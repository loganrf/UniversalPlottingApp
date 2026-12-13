import { describe, expect, it } from 'vitest';
import { courseOf, hitTest, lineAngleDiff, lineEnds, snapPoint, vectorOf } from './geometry';
import type { LineObject } from '../core/plot';

const setup = { midLat: 47, centralLon: -122 };
const line: LineObject = {
  id: 'a',
  type: 'line',
  time: '',
  below: '',
  source: { tool: 'pencil', mode: 'exact' },
  start: { lat: 47, lon: -122 },
  course: 90,
  distance: 20,
};

describe('tool geometry', () => {
  it('converts between course and vector', () => {
    expect(courseOf({ x: 1, y: 0 })).toBeCloseTo(90, 10);
    expect(courseOf({ x: 0, y: -1 })).toBeCloseTo(180, 10);
    expect(courseOf(vectorOf(225, 5))).toBeCloseTo(225, 10);
    expect(lineAngleDiff(10, 190)).toBe(0);
    expect(lineAngleDiff(350, 10)).toBe(20);
  });

  it('draws a line on its course in sheet space', () => {
    const { a, b } = lineEnds(setup, line);
    expect(a.x).toBeCloseTo(0, 10);
    expect(b.x).toBeCloseTo(20, 10);
    expect(b.y).toBeCloseTo(0, 10);
  });

  it('finds and snaps to objects', () => {
    expect(hitTest(setup, [line], { x: 10, y: 0.5 }, 1)?.id).toBe('a');
    expect(hitTest(setup, [line], { x: 10, y: 3 }, 1)).toBeNull();
    const s = snapPoint(setup, [line], { x: 19.6, y: 0.3 }, 1);
    expect(s.x).toBeCloseTo(20, 10);
  });
});
