import { describe as suite, expect, it } from 'vitest';
import {
  HISTORY_LIMIT,
  SCHEMA_VERSION,
  addObject,
  currentSheet,
  describe,
  exportVoyage,
  importVoyage,
  initHistory,
  isValidTime,
  migrate,
  newVoyage,
  push,
  redo,
  removeObject,
  sightLogCsv,
  undo,
  updateSheet,
  type LineObject,
} from './index';

const line: LineObject = {
  id: 'l1',
  type: 'line',
  time: '1430',
  source: { tool: 'pencil', mode: 'exact' },
  start: { lat: 47, lon: -122 },
  course: 45,
  distance: 12,
  below: 'C 045',
};

suite('history', () => {
  it('undoes and redoes', () => {
    let h = initHistory(0);
    h = push(h, 1);
    h = push(h, 2);
    h = undo(h);
    expect(h.present).toBe(1);
    h = redo(h);
    expect(h.present).toBe(2);
    h = undo(undo(h));
    h = push(h, 5);
    expect(h.future).toEqual([]);
    expect(redo(h).present).toBe(5);
  });

  it('keeps at least 100 steps (TL-12)', () => {
    let h = initHistory(0);
    for (let i = 1; i <= 300; i++) h = push(h, i);
    expect(HISTORY_LIMIT).toBeGreaterThanOrEqual(100);
    expect(h.past.length).toBe(HISTORY_LIMIT);
    for (let i = 0; i < HISTORY_LIMIT; i++) h = undo(h);
    expect(h.present).toBe(300 - HISTORY_LIMIT);
  });
});

suite('voyage', () => {
  it('adds and removes objects on the current sheet', () => {
    let v = newVoyage({ midLat: 47, centralLon: -122 });
    v = updateSheet(v, (s) => addObject(s, line));
    expect(currentSheet(v).objects).toHaveLength(1);
    v = updateSheet(v, (s) => removeObject(s, 'l1'));
    expect(currentSheet(v).objects).toHaveLength(0);
  });

  it('exports and imports with a schema version (DAT-04, DAT-07)', () => {
    const v = updateSheet(newVoyage({ midLat: -33, centralLon: 151 }), (s) => addObject(s, line));
    const back = importVoyage(exportVoyage(v));
    expect(back).toEqual(v);
    expect(back.schemaVersion).toBe(SCHEMA_VERSION);
  });

  it('refuses files from a newer app and files that are not voyages', () => {
    const v = newVoyage({ midLat: 0, centralLon: 0 });
    const newer = JSON.parse(exportVoyage(v));
    newer.schemaVersion = SCHEMA_VERSION + 1;
    expect(() => importVoyage(JSON.stringify(newer))).toThrow(/Update the app/);
    expect(() => importVoyage('{"a":1}')).toThrow(/not a voyage/);
    expect(() => importVoyage('nope')).toThrow(/not valid JSON/);
  });
});

suite('objects', () => {
  it('checks time labels', () => {
    expect(isValidTime('')).toBe(true);
    expect(isValidTime('0000')).toBe(true);
    expect(isValidTime('2359')).toBe(true);
    expect(isValidTime('2400')).toBe(false);
    expect(isValidTime('12:30')).toBe(false);
  });

  it('describes objects in text (UI-04)', () => {
    expect(describe(line).title).toBe('1430 Line 045° T');
    expect(describe(line).detail).toContain('12.0 nm from 47° 00.0′ N');
  });
});

suite('schema version 2 and the sight log (DAT-06, DAT-07)', () => {
  it('migrates a version 1 voyage', () => {
    const v1 = { schemaVersion: 1, id: 'v1', name: 'Old', currentSheet: 's1', sheets: [{ id: 's1', setup: { midLat: 41, centralLon: -71 }, objects: [] }] };
    const v = migrate(v1);
    expect(v.schemaVersion).toBe(2);
    expect(v.sights).toEqual([]);
  });

  it('exports the sight log as CSV', () => {
    const v = newVoyage({ midLat: 41, centralLon: -50 });
    v.sights.push({
      id: 't1',
      ut: '2026-06-21T13:30:00.000Z',
      body: 'Sun',
      limb: 'lower',
      hs: 60.75,
      icMin: -1.5,
      eyeM: 3,
      ho: 60.9,
      gha: 22.5,
      dec: 23.43,
      apLat: 41,
      apLon: -49.5,
      lha: 333,
      hc: 60.85,
      zn: 225.4,
      intercept: 3,
    });
    const lines = sightLogCsv(v).trim().split('\r\n');
    expect(lines).toHaveLength(2);
    expect(lines[0]).toMatch(/^UT,Body,Limb,Hs/);
    expect(lines[1]).toBe('2026-06-21T13:30:00.000Z,Sun,lower,60.75,-1.5,3,60.9,22.5,23.43,41,-49.5,333,60.85,225.4,3');
  });
});
