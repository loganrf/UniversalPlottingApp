import { describe, expect, it } from 'vitest';
import { checkValue, readCheckValue } from './check';
import { GLOSSARY, splitTerms } from './glossary';

describe('check mode (EDU-04)', () => {
  it('reads values of each kind', () => {
    expect(readCheckValue('angle', '35 12.4')).toBeCloseTo(35 + 12.4 / 60, 9);
    expect(readCheckValue('angle', '35° 12.4′')).toBeCloseTo(35 + 12.4 / 60, 9);
    expect(readCheckValue('angle', '41 11.0 N')).toBeCloseTo(41 + 11 / 60, 9);
    expect(readCheckValue('angle', '35 61')).toBeNull();
    expect(readCheckValue('direction', '265° T')).toBe(265);
    expect(readCheckValue('utc', '15:18:20')).toBe(15 * 3600 + 18 * 60 + 20);
    expect(readCheckValue('number', '4.2 nm')).toBe(4.2);
  });

  it('marks a value correct or shows the difference', () => {
    const spec = { kind: 'angle' as const, value: 35.2, tol: 0.3 };
    expect(checkValue(spec, '35 12.2').status).toBe('correct');
    expect(checkValue(spec, '35 13.0')).toEqual({
      status: 'wrong',
      difference: '+1.0′',
    });
    expect(checkValue({ kind: 'direction', value: 359, tol: 1 }, '001')).toEqual({ status: 'wrong', difference: '+2.0°' });
    expect(checkValue({ kind: 'direction', value: 359, tol: 1 }, '000').status).toBe('correct');
    expect(checkValue(spec, 'abc').status).toBe('unreadable');
    expect(checkValue(spec, '').status).toBe('empty');
  });
});

describe('glossary (EDU-06)', () => {
  it('has unique ids and the terms that the spec names', () => {
    const ids = GLOSSARY.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const t of ['AP', 'Hc', 'Ho', 'Zn', 'LHA', 'GHA', 'Intercept']) expect(GLOSSARY.some((e) => e.term === t)).toBe(true);
  });

  it('finds whole terms in text', () => {
    const parts = splitTerms('Plot the AP. Then Ho − Hc is the intercept, not APPLE.');
    const terms = parts.filter((p) => typeof p !== 'string').map((p) => (p as { text: string }).text);
    expect(terms).toEqual(['AP', 'Ho', 'Hc', 'intercept']);
    expect(parts.map((p) => (typeof p === 'string' ? p : p.text)).join('')).toBe('Plot the AP. Then Ho − Hc is the intercept, not APPLE.');
  });
});
