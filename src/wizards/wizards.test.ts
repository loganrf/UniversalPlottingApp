import { describe, expect, it } from 'vitest';
import { rangeBearing } from '../core/geo';
import { nextField, parseErrorText, parseField } from './engine';
import { bearingFix, compassConversion, drTrack, runningFix } from './piloting-wizards';

const ctx = { setup: { midLat: 41, centralLon: -71 } };

describe('wizard engine', () => {
  it('parses compass errors', () => {
    expect(parseErrorText('3 W')).toBe(-3);
    expect(parseErrorText('2.5E')).toBe(2.5);
    expect(parseErrorText('0')).toBe(0);
    expect(parseErrorText('3')).toBeNull();
  });

  it('asks one input at a time (EDU-01)', () => {
    const fields = drTrack.fields({});
    expect(nextField(fields, {})?.id).toBe('start');
    expect(nextField(fields, { start: { lat: 41, lon: -71 } })?.id).toBe('t0');
  });

  it('checks each input', () => {
    const f = drTrack.fields({})[0]!;
    expect(parseField(f, { a: '41 10 N', b: '71 W' }).ok).toBe(true);
    expect(parseField(f, { a: '41 10 E', b: '71 W' }).ok).toBe(false);
  });
});

describe('wizards', () => {
  it('plots a DR position (NAV-01)', () => {
    const r = drTrack.compute({ start: { lat: 41, lon: -71 }, t0: '0800', course: 90, speed: 6, t1: '1000' }, ctx);
    expect(r.lines[1]!.value).toBe('12.0 nm');
    expect(r.plot).toHaveLength(2);
    expect(r.next?.values.t0).toBe('1000');
  });

  it('converts compass to true (NAV-05)', () => {
    const r = compassConversion.compute({ dir: 'correct', value: 254, deviation: -3, variation: 14 }, ctx);
    expect(r.lines.find((l) => l.label === 'TRUE')?.value).toBe('265° T');
  });

  it('fixes on two bearings (PIL-03)', () => {
    const r = bearingFix.compute(
      { count: '2', o1: { lat: 41.1, lon: -71 }, b1: 0, o2: { lat: 41, lon: -70.9 }, b2: 90, time: '1200' },
      ctx,
    );
    expect(r.error).toBeUndefined();
    const fix = r.plot!.find((o) => o.type === 'point')!;
    expect(fix.type === 'point' && rangeBearing(fix.pos, { lat: 41, lon: -71 }).distance).toBeLessThan(0.05);
  });

  it('finds a running fix (PIL-04)', () => {
    const r = runningFix.compute(
      { object: { lat: 41, lon: -71 }, b1: 45, t1: '1000', b2: 0, t2: '1100', course: 90, speed: 6 },
      ctx,
    );
    expect(r.error).toBeUndefined();
    expect(r.plot).toHaveLength(4);
  });
});
