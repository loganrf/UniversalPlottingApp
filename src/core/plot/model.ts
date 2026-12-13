/**
 * The plot object model (TL-06, TL-10, TL-11, DAT-01).
 * Positions are stored as latitude and longitude, so that objects keep
 * their place when the sheet labels change. No browser dependency.
 */
import type { Position } from '../geo/sailing';
import type { SheetSetup } from '../geo/sheet-geometry';

export type PointKind = 'DR' | 'EP' | 'AP' | 'FIX' | 'MARK';

export const POINT_KINDS: { value: PointKind; label: string; name: string }[] = [
  { value: 'DR', label: 'DR', name: 'Dead reckoning position' },
  { value: 'EP', label: 'EP', name: 'Estimated position' },
  { value: 'FIX', label: 'Fix', name: 'Fix' },
  { value: 'AP', label: 'AP', name: 'Assumed position' },
  { value: 'MARK', label: 'Mark', name: 'Mark' },
];

interface Base {
  id: string;
  /** Time label as HHMM (UTC), or an empty string. */
  time: string;
  /** How the object was made: the typed values and the tool. */
  source: { tool: string; mode: 'exact' | 'hand' };
}

export interface LineObject extends Base {
  type: 'line';
  start: Position;
  /** True course of the line, degrees. */
  course: number;
  /** Length in nm. */
  distance: number;
  /** Text below the line, for example the course or Zn. Empty for none. */
  below: string;
  /** 'construction' draws a dashed line, for example an azimuth line from the AP. */
  style?: 'construction';
}

export interface CircleObject extends Base {
  type: 'circle';
  center: Position;
  radius: number;
}

export interface PointObject extends Base {
  type: 'point';
  kind: PointKind;
  pos: Position;
  /** Extra text after the time, for example a body name. */
  note: string;
}

export type PlotObject = LineObject | CircleObject | PointObject;

export interface SheetDoc {
  id: string;
  setup: SheetSetup;
  objects: PlotObject[];
}

export const SCHEMA_VERSION = 2;

export interface Voyage {
  schemaVersion: number;
  id: string;
  name: string;
  currentSheet: string;
  sheets: SheetDoc[];
  /** The sight log (DAT-06). Added in schema version 2. */
  sights: SightRecord[];
}

/** One reduced sight, for the sight log (DAT-06). Angles in degrees, intercept in nm (+ toward). */
export interface SightRecord {
  id: string;
  /** UT of the sight, ISO 8601. */
  ut: string;
  body: string;
  limb: string;
  hs: number;
  icMin: number;
  eyeM: number;
  ho: number;
  gha: number;
  dec: number;
  apLat: number;
  apLon: number;
  lha: number;
  hc: number;
  zn: number;
  intercept: number;
}

let counter = 0;
/** A short unique id. */
export function newId(prefix = 'o'): string {
  counter = (counter + 1) % 1e6;
  return `${prefix}${Date.now().toString(36)}${counter.toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
}

export function newVoyage(setup: SheetSetup): Voyage {
  const sheet: SheetDoc = { id: newId('s'), setup, objects: [] };
  return { schemaVersion: SCHEMA_VERSION, id: newId('v'), name: 'Voyage', currentSheet: sheet.id, sheets: [sheet], sights: [] };
}

export function currentSheet(v: Voyage): SheetDoc {
  return v.sheets.find((s) => s.id === v.currentSheet) ?? v.sheets[0]!;
}

export function updateSheet(v: Voyage, fn: (s: SheetDoc) => SheetDoc): Voyage {
  return { ...v, sheets: v.sheets.map((s) => (s.id === v.currentSheet ? fn(s) : s)) };
}

export const addObject = (s: SheetDoc, o: PlotObject): SheetDoc => ({ ...s, objects: [...s.objects, o] });

export const removeObject = (s: SheetDoc, id: string): SheetDoc => ({
  ...s,
  objects: s.objects.filter((o) => o.id !== id),
});

export const replaceObject = (s: SheetDoc, o: PlotObject): SheetDoc => ({
  ...s,
  objects: s.objects.map((x) => (x.id === o.id ? o : x)),
});

/** Check a time label: four digits, HHMM, 0000 to 2359. An empty string is valid. */
export function isValidTime(t: string): boolean {
  if (t === '') return true;
  if (!/^\d{4}$/.test(t)) return false;
  return Number(t.slice(0, 2)) < 24 && Number(t.slice(2)) < 60;
}

/** Start a new sheet and make it the current sheet (PLT-16). */
export function addSheet(v: Voyage, setup: SheetSetup, objects: PlotObject[] = []): Voyage {
  const sheet: SheetDoc = { id: newId('s'), setup, objects };
  return { ...v, sheets: [...v.sheets, sheet], currentSheet: sheet.id };
}

export function switchSheet(v: Voyage, id: string): Voyage {
  return v.sheets.some((s) => s.id === id) ? { ...v, currentSheet: id } : v;
}
