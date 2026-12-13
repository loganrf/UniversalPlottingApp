/** Check mode (EDU-04): compare a value that the user calculated with the correct value. */
import type { CheckSpec } from '../wizards/types';

export type CheckResult =
  | { status: 'empty' }
  | { status: 'unreadable'; hint: string }
  | { status: 'correct' }
  | { status: 'wrong'; difference: string };

const HINTS: Record<CheckSpec['kind'], string> = {
  angle: 'Type degrees and minutes, for example 35 12.4.',
  direction: 'Type a direction from 000 to 360.',
  number: 'Type a number, for example 4.2.',
  utc: 'Type the time as HH:MM:SS.',
};

/** Read the user's text as a value of the kind. Null when it cannot be read. */
export function readCheckValue(kind: CheckSpec['kind'], text: string): number | null {
  const t = text
    .trim()
    .replace(/[\s°′'"a-zA-Z]+$/, '')
    .replace('−', '-')
    .trim();
  switch (kind) {
    case 'angle': {
      const m = /^(\d{1,3})(?:[°\s]+(\d{1,2}(?:\.\d+)?)['′]?)?$/.exec(t) ?? /^(\d{1,3}\.\d+)$/.exec(t);
      if (!m) return null;
      const min = Number(m[2] ?? 0);
      return min < 60 ? Number(m[1]) + min / 60 : null;
    }
    case 'direction': {
      const v = /^\d{1,3}(\.\d+)?$/.test(t) ? Number(t) : NaN;
      return v >= 0 && v <= 360 ? v : null;
    }
    case 'number':
      return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : null;
    case 'utc': {
      const m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(t);
      return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3] ?? 0) : null;
    }
  }
}

function difference(kind: CheckSpec['kind'], user: number, correct: number): number {
  switch (kind) {
    case 'angle':
    case 'direction': {
      let d = user - correct;
      d = ((((d + 180) % 360) + 360) % 360) - 180;
      return kind === 'angle' ? d * 60 : d;
    }
    case 'utc': {
      let d = user - correct;
      if (d > 43200) d -= 86400;
      if (d < -43200) d += 86400;
      return d;
    }
    case 'number':
      return user - correct;
  }
}

function formatDifference(kind: CheckSpec['kind'], d: number, unit?: string): string {
  const s = d >= 0 ? '+' : '−';
  const a = Math.abs(d);
  switch (kind) {
    case 'angle':
      return `${s}${a.toFixed(1)}′`;
    case 'direction':
      return `${s}${a.toFixed(1)}°`;
    case 'utc':
      return `${s}${Math.round(a)} s`;
    case 'number':
      return `${s}${a.toFixed(2)}${unit ? ` ${unit}` : ''}`;
  }
}

export function checkValue(spec: CheckSpec, text: string): CheckResult {
  if (text.trim() === '') return { status: 'empty' };
  const v = readCheckValue(spec.kind, text);
  if (v === null) return { status: 'unreadable', hint: HINTS[spec.kind] };
  const d = difference(spec.kind, v, spec.value);
  return Math.abs(d) <= spec.tol + 1e-9
    ? { status: 'correct' }
    : {
        status: 'wrong',
        difference: formatDifference(spec.kind, d, spec.unit),
      };
}
