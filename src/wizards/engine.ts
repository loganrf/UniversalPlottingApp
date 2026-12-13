/** Parse and check one wizard input (EDU-01). */
import { formatDirection, formatLat, formatLon, parseDirection, parseLat, parseLon, type Position } from '../core/geo';
import { formatError } from '../core/nav';
import { isValidTime } from '../core/plot';
import type { FieldValue, Values, WizardField } from './types';

export interface FieldText {
  /** Main text. For a position: the latitude. */
  a: string;
  /** For a position: the longitude. */
  b: string;
}

export type ParseResult = { ok: true; value: FieldValue } | { ok: false; error: string };

/** Parse a compass error: `3 W`, `2.5 E`, `-3` (west) or `0`. */
export function parseErrorText(text: string): number | null {
  const t = text.trim().toUpperCase().replace('°', ' ');
  const m = /^([+-]?)(\d+(?:\.\d+)?)\s*([EW]?)$/.exec(t);
  if (!m) return null;
  const v = Number(m[2]);
  if (v > 180) return null;
  if (m[1] && m[3]) return null;
  if (v !== 0 && !m[1] && !m[3]) return null;
  return m[1] === '-' || m[3] === 'W' ? -v : v;
}

export function parseField(field: WizardField, text: FieldText): ParseResult {
  switch (field.kind) {
    case 'position': {
      const lat = parseLat(text.a);
      const lon = parseLon(text.b);
      if (lat === null) return { ok: false, error: 'Type a latitude, for example 47 41.2 N.' };
      if (lon === null) return { ok: false, error: 'Type a longitude, for example 122 18.7 W.' };
      return { ok: true, value: { lat, lon } };
    }
    case 'direction': {
      const d = parseDirection(text.a);
      return d === null ? { ok: false, error: 'Type a direction from 000 to 359.' } : { ok: true, value: d };
    }
    case 'number': {
      const t = text.a.trim();
      const v = /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
      const min = field.min ?? 0;
      if (Number.isNaN(v) || v < min || (field.max !== undefined && v > field.max)) {
        return {
          ok: false,
          error: field.max !== undefined ? `Type a number from ${min} to ${field.max}.` : `Type a number of ${min} or more.`,
        };
      }
      return { ok: true, value: v };
    }
    case 'signed': {
      const t = text.a.trim().replace('−', '-');
      const v = /^[+-]?\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
      if (Number.isNaN(v) || (field.min !== undefined && v < field.min) || (field.max !== undefined && v > field.max)) {
        return { ok: false, error: `Type a number from ${field.min ?? '−∞'} to ${field.max ?? '∞'}, with a sign if it is negative.` };
      }
      return { ok: true, value: v };
    }
    case 'date': {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text.a.trim());
      if (!m) return { ok: false, error: 'Type the date as YYYY-MM-DD, for example 2026-06-21.' };
      const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
      if (d.getUTCMonth() !== Number(m[2]) - 1 || Number(m[1]) < 2000 || Number(m[1]) > 2100) {
        return { ok: false, error: 'Type a real date from 2000 to 2100.' };
      }
      return { ok: true, value: text.a.trim() };
    }
    case 'utc': {
      const m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(text.a.trim());
      if (!m || Number(m[1]) > 23 || Number(m[2]) > 59 || Number(m[3] ?? 0) > 59) {
        return { ok: false, error: 'Type the UT as HH:MM:SS, for example 14:32:05.' };
      }
      return { ok: true, value: `${m[1]!.padStart(2, '0')}:${m[2]}:${m[3] ?? '00'}` };
    }
    case 'angle': {
      const m = /^(\d{1,2})(?:[°\s]+(\d{1,2}(?:\.\d+)?)['′]?)?$/.exec(text.a.trim());
      const v = m ? Number(m[1]) + Number(m[2] ?? 0) / 60 : NaN;
      if (!m || Number(m[2] ?? 0) >= 60 || v <= 0 || v >= 90) {
        return { ok: false, error: 'Type the altitude in degrees and minutes, for example 35 12.4.' };
      }
      return { ok: true, value: v };
    }
    case 'time': {
      const t = text.a.trim();
      return t !== '' && isValidTime(t) ? { ok: true, value: t } : { ok: false, error: 'Type the time as four digits, HHMM, from 0000 to 2359.' };
    }
    case 'error': {
      const e = parseErrorText(text.a);
      return e === null ? { ok: false, error: 'Type the error and its side, for example 3 W or 2.5 E. Type 0 for none.' } : { ok: true, value: e };
    }
    case 'choice': {
      const ok = field.choices?.some((c) => c.value === text.a);
      return ok ? { ok: true, value: text.a } : { ok: false, error: 'Select one.' };
    }
  }
}

/** The text form of a value, to fill a field again. */
export function toText(field: WizardField, value: FieldValue | undefined): FieldText {
  if (value === undefined) {
    return { a: field.default ?? (field.kind === 'choice' ? (field.choices?.[0]?.value ?? '') : ''), b: '' };
  }
  switch (field.kind) {
    case 'position': {
      const p = value as Position;
      return { a: formatLat(p.lat), b: formatLon(p.lon) };
    }
    case 'direction':
      return { a: formatDirection(value as number).slice(0, 3), b: '' };
    case 'error': {
      const e = value as number;
      return { a: e === 0 ? '0' : `${Math.abs(e)} ${e > 0 ? 'E' : 'W'}`, b: '' };
    }
    case 'angle':
      return { a: formatAngleDM(value as number), b: '' };
    default:
      return { a: String(value), b: '' };
  }
}

/** Degrees and decimal minutes, for example `35° 12.4′`. */
export function formatAngleDM(v: number): string {
  const sign = v < 0 ? '−' : '';
  const a = Math.abs(v);
  let d = Math.floor(a);
  let m = Math.round((a - d) * 600) / 10;
  if (m >= 60) {
    d += 1;
    m -= 60;
  }
  return `${sign}${d}° ${m.toFixed(1).padStart(4, '0')}′`;
}

/** Text to show an answered step. */
export function display(field: WizardField, value: FieldValue | undefined): string {
  if (value === undefined) return '';
  switch (field.kind) {
    case 'position': {
      const p = value as Position;
      return `${formatLat(p.lat)}  ${formatLon(p.lon)}`;
    }
    case 'direction':
      return `${formatDirection(value as number).slice(0, 3)}${field.unit ?? '°'}`;
    case 'error':
      return formatError(value as number);
    case 'choice':
      return field.choices?.find((c) => c.value === value)?.label ?? String(value);
    case 'angle':
      return formatAngleDM(value as number);
    case 'signed':
      return `${(value as number) > 0 ? '+' : ''}${value}${field.unit ? ` ${field.unit}` : ''}`;
    default:
      return `${value}${field.unit ? ` ${field.unit}` : ''}`;
  }
}

/** The first field that has no value, or null when all are answered. */
export function nextField(fields: WizardField[], values: Values): WizardField | null {
  return fields.find((f) => values[f.id] === undefined && !f.optional) ?? null;
}
