import { describe, expect, it } from 'vitest';
import { toSheet } from '../core/geo';
import type { LineObject } from '../core/plot';
import { lineEnds } from '../tools/geometry';
import { CELESTIAL_WIZARDS } from '../wizards/celestial-wizards';
import { PILOTING_WIZARDS } from '../wizards/piloting-wizards';
import { EXAMPLES } from './examples';

const setup = { midLat: 41, centralLon: -50 };
const ALL = [...PILOTING_WIZARDS, ...CELESTIAL_WIZARDS];
const truth = { lat: 41.2, lon: -49.6 };

function offLine(line: LineObject): number {
  const { a, b } = lineEnds(setup, line);
  const q = toSheet(setup, truth.lat, truth.lon);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return Math.abs(dx * (q.y - a.y) - dy * (q.x - a.x)) / Math.hypot(dx, dy);
}

describe('worked examples (EDU-05)', () => {
  for (const ex of EXAMPLES) {
    it(`gives the known answer: ${ex.title}`, () => {
      const w = ALL.find((d) => d.id === ex.wizard)!;
      expect(w).toBeDefined();
      // Every field has a value, so the wizard is complete.
      for (const f of w.fields(ex.values)) expect(ex.values[f.id], f.id).toBeDefined();
      const r = w.compute(ex.values, { setup });
      expect(r.error).toBeUndefined();
      const text = r.lines.map((l) => `${l.label} ${l.value}`).join(' | ');
      switch (ex.id) {
        case 'dr-run':
          expect(text).toContain('15.0 nm');
          expect(text).toContain('41° 21.4′ N');
          expect(text).toContain('070° 28.7′ W');
          break;
        case 'tvmdc':
          expect(text).toContain('251° M');
          expect(text).toContain('265° T');
          break;
        case 'sun-am':
        case 'vega':
          expect(offLine(r.plot![2] as LineObject)).toBeLessThan(0.3);
          break;
        case 'lan':
          expect(text).toContain('15:20:14');
          break;
        case 'noon':
          expect(text).toContain('41° 12.0′ N');
          break;
      }
    });
  }
});
