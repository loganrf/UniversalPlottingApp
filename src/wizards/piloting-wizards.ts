/** Wizards for dead reckoning and piloting (spec 6.1 and 6.3). */
import {
  formatDirection,
  formatLat,
  formatLon,
  sheetDeadReckon,
  sheetRangeBearing,
  type Position,
  type SheetSetup,
} from '../core/geo';
import {
  advanceLop,
  bearingLop,
  bowAngles,
  bowSpecialCase,
  compassToTrue,
  elapsedHours,
  fixFromLops,
  formatError,
  intersect,
  reciprocal,
  trueToCompass,
  type Lop,
} from '../core/nav';
import { newId, type CircleObject, type LineObject, type PlotObject, type PointKind, type PointObject } from '../core/plot';
import type { Values, WizardDef, WizardField } from './types';

const pos = (p: Position) => `${formatLat(p.lat)}  ${formatLon(p.lon)}`;
const ddd = (d: number) => formatDirection(d).slice(0, 3);
const src = { tool: 'wizard', mode: 'exact' as const };

function line(start: Position, course: number, distance: number, time: string, below: string): LineObject {
  return { id: newId(), type: 'line', time, source: src, start, course, distance, below };
}

function point(kind: PointKind, p: Position, time: string, note = ''): PointObject {
  return { id: newId(), type: 'point', kind, pos: p, time, note, source: src };
}

/** A bearing LOP drawn from the object toward the ship, past the point `near`. */
function lopLine(setup: SheetSetup, object: Position, bearing: number, time: string, near?: Position): LineObject {
  const length = near ? sheetRangeBearing(setup, object, near).distance + 3 : 12;
  return line(object, reciprocal(bearing), Math.max(length, 3), time, `B ${ddd(bearing)}`);
}

const f = {
  position: (id: string, label: string, help: string, paper?: string): WizardField => ({ id, label, kind: 'position', help, paper }),
  direction: (id: string, label: string, help: string, unit = '° T', paper?: string): WizardField => ({
    id,
    label,
    kind: 'direction',
    unit,
    help,
    paper,
  }),
  number: (id: string, label: string, unit: string, help: string, min = 0, paper?: string): WizardField => ({
    id,
    label,
    kind: 'number',
    unit,
    help,
    min,
    paper,
  }),
  time: (id: string, label: string, help: string, paper?: string): WizardField => ({ id, label, kind: 'time', help, paper }),
  error: (id: string, label: string, help: string, paper?: string): WizardField => ({ id, label, kind: 'error', unit: '°', help, paper }),
};

const P = (v: Values, k: string) => v[k] as Position;
const N = (v: Values, k: string) => v[k] as number;
const S = (v: Values, k: string) => v[k] as string;

export const drTrack: WizardDef = {
  id: 'dr',
  title: 'Plot a DR track',
  refs: 'NAV-01, NAV-02',
  summary: 'Plot a DR position from a start position, a course, a speed and a time. Add legs to make a track.',
  fields: () => [
    f.position('start', 'START POSITION', 'Type the position at the start of the leg: a fix or the last DR position.', 'Mark the start position on the sheet.'),
    f.time('t0', 'START TIME · UTC', 'Type the time at the start of the leg, as HHMM.'),
    f.direction('course', 'COURSE', 'Type the true course for this leg.', '° T', 'Lay the plotter on the course and draw the course line from the start.'),
    f.number('speed', 'SPEED', 'kn', 'Type the speed through the water.', 0.1),
    f.time('t1', 'END TIME · UTC', 'Type the time of the DR position, as HHMM.'),
  ],
  compute(v, { setup }) {
    const hours = elapsedHours(S(v, 't0'), S(v, 't1'))!;
    const dist = N(v, 'speed') * hours;
    const end = sheetDeadReckon(setup, P(v, 'start'), N(v, 'course'), dist);
    return {
      lines: [
        { label: 'TIME RUN', value: `${hours.toFixed(2)} h`, check: { kind: 'number', value: hours, tol: 0.01, unit: 'h' } },
        { label: 'DISTANCE', value: `${dist.toFixed(1)} nm`, check: { kind: 'number', value: dist, tol: 0.1, unit: 'nm' } },
        { label: `DR ${S(v, 't1')}`, value: pos(end) },
      ],
      work: [
        `Time run: ${S(v, 't1')} − ${S(v, 't0')} = ${hours.toFixed(2)} h.`,
        `Distance: ${N(v, 'speed').toFixed(1)} kn × ${hours.toFixed(2)} h = ${dist.toFixed(1)} nm (D = S × T).`,
        `Draw the course line ${formatDirection(N(v, 'course'))} from the start. Label the course and speed below the line: C ${ddd(N(v, 'course'))} S ${N(v, 'speed').toFixed(1)}.`,
        `Set the dividers to ${dist.toFixed(1)} nm on the latitude scale. Step it off along the course line.`,
        `Mark the DR position with a half circle and the time ${S(v, 't1')}.`,
      ],
      plot: [
        line(P(v, 'start'), N(v, 'course'), dist, S(v, 't0'), `C ${ddd(N(v, 'course'))} S ${N(v, 'speed').toFixed(1)}`),
        point('DR', end, S(v, 't1')),
      ],
      plotLabel: 'Plot DR',
      next: { label: 'Add a leg', values: { start: end, t0: S(v, 't1') } },
    };
  },
};

export const estimatedPos: WizardDef = {
  id: 'ep',
  title: 'Apply set and drift',
  refs: 'NAV-03',
  summary: 'Find the estimated position (EP) from a DR position and a known current.',
  fields: () => [
    f.position('dr', 'DR POSITION', 'Type the DR position.'),
    f.time('time', 'DR TIME · UTC', 'Type the time of the DR position, as HHMM.'),
    f.direction('set', 'SET', 'Type the set: the true direction toward which the current flows.'),
    f.number('drift', 'DRIFT', 'kn', 'Type the drift: the speed of the current.', 0.01),
    f.number('hours', 'TIME IN THE CURRENT', 'h', 'Type the time since the last fix, in hours.', 0.01),
  ],
  compute(v, { setup }) {
    const d = N(v, 'drift') * N(v, 'hours');
    const ep = sheetDeadReckon(setup, P(v, 'dr'), N(v, 'set'), d);
    return {
      lines: [
        { label: 'CURRENT', value: `${d.toFixed(1)} nm toward ${formatDirection(N(v, 'set'))}` },
        { label: `EP ${S(v, 'time')}`, value: pos(ep) },
      ],
      work: [
        `Distance the current moves the ship: ${N(v, 'drift').toFixed(2)} kn × ${N(v, 'hours').toFixed(2)} h = ${d.toFixed(1)} nm.`,
        `From the DR position, draw a line ${formatDirection(N(v, 'set'))} for ${d.toFixed(1)} nm.`,
        'Mark the end with a square: this is the EP.',
      ],
      plot: [line(P(v, 'dr'), N(v, 'set'), d, '', `Set ${ddd(N(v, 'set'))} Dr ${N(v, 'drift').toFixed(1)}`), point('EP', ep, S(v, 'time'))],
      plotLabel: 'Plot EP',
    };
  },
};

export const findCurrent: WizardDef = {
  id: 'setdrift',
  title: 'Find set and drift',
  refs: 'NAV-04',
  summary: 'Find the current from a DR position and a fix at the same time.',
  fields: () => [
    f.position('dr', 'DR POSITION', 'Type the DR position for the time of the fix.'),
    f.position('fix', 'FIX', 'Type the fix at the same time.'),
    f.number('hours', 'TIME SINCE LAST FIX', 'h', 'Type the time since the last fix, in hours. The DR started at that fix.', 0.01),
  ],
  compute(v, { setup }) {
    const rb = sheetRangeBearing(setup, P(v, 'dr'), P(v, 'fix'));
    const drift = rb.distance / N(v, 'hours');
    return {
      lines: [
        { label: 'SET', value: formatDirection(rb.course), check: { kind: 'direction', value: rb.course, tol: 2 } },
        { label: 'DRIFT', value: `${drift.toFixed(2)} kn`, check: { kind: 'number', value: drift, tol: 0.1, unit: 'kn' } },
        { label: 'DISTANCE', value: `${rb.distance.toFixed(1)} nm` },
      ],
      work: [
        'Draw a line from the DR position to the fix.',
        `Its direction is the set: ${formatDirection(rb.course)}.`,
        `Its length is ${rb.distance.toFixed(1)} nm. Divide by the time: ${rb.distance.toFixed(1)} ÷ ${N(v, 'hours').toFixed(2)} h = ${drift.toFixed(2)} kn. This is the drift.`,
      ],
      plot: [line(P(v, 'dr'), rb.course, rb.distance, '', `Set ${ddd(rb.course)} Dr ${drift.toFixed(1)}`)],
      plotLabel: 'Plot current',
    };
  },
};

export const compassConversion: WizardDef = {
  id: 'tvmdc',
  title: 'Convert compass and true',
  refs: 'NAV-05',
  summary: 'Correct a compass direction to true, or uncorrect true to compass (T V M D C).',
  fields: () => [
    {
      id: 'dir',
      label: 'DIRECTION OF WORK',
      kind: 'choice',
      help: 'Correcting goes from compass to true. Uncorrecting goes from true to compass.',
      choices: [
        { value: 'correct', label: 'Compass to true' },
        { value: 'uncorrect', label: 'True to compass' },
      ],
    },
    f.direction('value', 'DIRECTION', 'Type the compass direction (C) or the true direction (T).', '°'),
    f.error('deviation', 'DEVIATION', 'Type the deviation from the deviation card, for example 3 W or 2 E.'),
    f.error('variation', 'VARIATION', 'Type the variation from the compass rose on the chart, for example 14 E.'),
  ],
  compute(v) {
    const correct = S(v, 'dir') === 'correct';
    const r = correct
      ? compassToTrue(N(v, 'value'), N(v, 'deviation'), N(v, 'variation'))
      : trueToCompass(N(v, 'value'), N(v, 'variation'), N(v, 'deviation'));
    const rows = [
      { label: 'TRUE', value: formatDirection(r.true, 'T'), check: { kind: 'direction' as const, value: r.true, tol: 0.5 } },
      { label: 'VARIATION', value: formatError(r.variation) },
      { label: 'MAGNETIC', value: formatDirection(r.magnetic, 'M'), check: { kind: 'direction' as const, value: r.magnetic, tol: 0.5 } },
      { label: 'DEVIATION', value: formatError(r.deviation) },
      { label: 'COMPASS', value: formatDirection(r.compass, 'C'), check: { kind: 'direction' as const, value: r.compass, tol: 0.5 } },
    ];
    return {
      lines: rows,
      work: correct
        ? [
            'Write the column T V M D C. Start at the bottom with the compass direction.',
            'Correcting: add east errors, subtract west errors.',
            `C ${ddd(r.compass)} ${r.deviation >= 0 ? '+' : '−'} D ${Math.abs(r.deviation).toFixed(1)} = M ${ddd(r.magnetic)}.`,
            `M ${ddd(r.magnetic)} ${r.variation >= 0 ? '+' : '−'} V ${Math.abs(r.variation).toFixed(1)} = T ${ddd(r.true)}.`,
          ]
        : [
            'Write the column T V M D C. Start at the top with the true direction.',
            'Uncorrecting: subtract east errors, add west errors.',
            `T ${ddd(r.true)} ${r.variation >= 0 ? '−' : '+'} V ${Math.abs(r.variation).toFixed(1)} = M ${ddd(r.magnetic)}.`,
            `M ${ddd(r.magnetic)} ${r.deviation >= 0 ? '−' : '+'} D ${Math.abs(r.deviation).toFixed(1)} = C ${ddd(r.compass)}.`,
          ],
    };
  },
};

export const bearingLine: WizardDef = {
  id: 'lop',
  title: 'Plot a bearing LOP',
  refs: 'PIL-01',
  summary: 'Plot a line of position from a true bearing to a charted object.',
  fields: () => [
    f.position('object', 'OBJECT POSITION', 'Type the charted position of the object, for example a light.'),
    f.direction('bearing', 'BEARING', 'Type the true bearing from the ship to the object.'),
    f.time('time', 'TIME · UTC', 'Type the time of the bearing, as HHMM.'),
  ],
  compute(v, { setup }) {
    return {
      lines: [{ label: 'LOP', value: `${formatDirection(N(v, 'bearing'))} to the object` }],
      work: [
        `Lay the plotter on ${formatDirection(N(v, 'bearing'))} and move it to the object.`,
        `Draw the line from the object toward the ship, on the reciprocal ${formatDirection(reciprocal(N(v, 'bearing')))}.`,
        `Label the time ${S(v, 'time')} above the line and the bearing below it.`,
        'The ship is somewhere on this line.',
      ],
      plot: [lopLine(setup, P(v, 'object'), N(v, 'bearing'), S(v, 'time'))],
      plotLabel: 'Plot LOP',
    };
  },
};

export const rangeCircle: WizardDef = {
  id: 'range',
  title: 'Plot a circle of position',
  refs: 'PIL-02',
  summary: 'Plot a circle of position from a range to a charted object.',
  fields: () => [
    f.position('object', 'OBJECT POSITION', 'Type the charted position of the object.'),
    f.number('range', 'RANGE', 'nm', 'Type the range to the object, for example from radar.', 0.01),
    f.time('time', 'TIME · UTC', 'Type the time of the range, as HHMM.'),
  ],
  compute(v) {
    const c: CircleObject = {
      id: newId(),
      type: 'circle',
      time: S(v, 'time'),
      source: src,
      center: P(v, 'object'),
      radius: N(v, 'range'),
    };
    return {
      lines: [{ label: 'CIRCLE', value: `${N(v, 'range').toFixed(2)} nm around the object` }],
      work: [
        `Set the drawing compass to ${N(v, 'range').toFixed(2)} nm on the latitude scale.`,
        'Put the point on the object and draw the arc near the DR position.',
        `Label the arc with the time ${S(v, 'time')}.`,
      ],
      plot: [c],
      plotLabel: 'Plot circle',
    };
  },
};

function bearingFields(n: number): WizardField[] {
  return [
    f.position(`o${n}`, `OBJECT ${n} POSITION`, `Type the charted position of object ${n}.`),
    f.direction(`b${n}`, `BEARING ${n}`, `Type the true bearing to object ${n}.`),
  ];
}

export const bearingFix: WizardDef = {
  id: 'fix',
  title: 'Fix from bearings',
  refs: 'PIL-03',
  summary: 'Fix the position from two or three bearings taken at the same time.',
  fields: (v) => [
    {
      id: 'count',
      label: 'NUMBER OF BEARINGS',
      kind: 'choice',
      help: 'Three bearings show the error as a triangle, the cocked hat.',
      choices: [
        { value: '2', label: 'Two' },
        { value: '3', label: 'Three' },
      ],
    },
    ...bearingFields(1),
    ...bearingFields(2),
    ...(v.count === '3' ? bearingFields(3) : []),
    f.time('time', 'TIME · UTC', 'Type the time of the bearings, as HHMM.'),
  ],
  compute(v, { setup }) {
    const n = S(v, 'count') === '3' ? 3 : 2;
    const lops: Lop[] = [];
    for (let i = 1; i <= n; i++) lops.push(bearingLop(P(v, `o${i}`), N(v, `b${i}`)));
    const r = fixFromLops(setup, lops);
    if (!r) return { lines: [], work: [], error: 'The bearings are almost parallel. They give no fix. Use objects with bearings 30° to 150° apart.' };
    const plot: PlotObject[] = [];
    for (let i = 1; i <= n; i++) plot.push(lopLine(setup, P(v, `o${i}`), N(v, `b${i}`), S(v, 'time'), r.fix));
    plot.push(point('FIX', r.fix, S(v, 'time')));
    return {
      lines: [
        { label: `FIX ${S(v, 'time')}`, value: pos(r.fix) },
        ...(n === 3 ? [{ label: 'COCKED HAT', value: `${r.hatSize.toFixed(2)} nm` }] : []),
      ],
      work: [
        'Plot each bearing as an LOP through its object.',
        n === 3
          ? `The three LOPs make a triangle (the cocked hat), ${r.hatSize.toFixed(2)} nm across. Put the fix at its center. A large hat shows an error in a bearing or in the compass.`
          : 'Put the fix where the two LOPs cross.',
        `Mark the fix with a circle and the time ${S(v, 'time')}.`,
      ],
      plot,
      plotLabel: 'Plot fix',
    };
  },
};

export const runningFix: WizardDef = {
  id: 'rfix',
  title: 'Running fix',
  refs: 'PIL-04, CEL-09',
  summary: 'Fix the position from two bearings on one object at different times.',
  fields: () => [
    f.position('object', 'OBJECT POSITION', 'Type the charted position of the object.'),
    f.direction('b1', 'FIRST BEARING', 'Type the first true bearing.'),
    f.time('t1', 'FIRST TIME · UTC', 'Type the time of the first bearing.'),
    f.direction('b2', 'SECOND BEARING', 'Type the second true bearing.'),
    f.time('t2', 'SECOND TIME · UTC', 'Type the time of the second bearing.'),
    f.direction('course', 'COURSE MADE GOOD', 'Type the true course between the bearings.'),
    f.number('speed', 'SPEED', 'kn', 'Type the speed over the ground between the bearings.', 0.1),
  ],
  compute(v, { setup }) {
    const hours = elapsedHours(S(v, 't1'), S(v, 't2'))!;
    const run = N(v, 'speed') * hours;
    const first = bearingLop(P(v, 'object'), N(v, 'b1'));
    const adv = advanceLop(setup, first, N(v, 'course'), run);
    const second = bearingLop(P(v, 'object'), N(v, 'b2'));
    const fix = intersect(setup, adv, second);
    if (!fix) return { lines: [], work: [], error: 'The advanced LOP and the second LOP are almost parallel. Wait for a larger change of bearing.' };
    const advLength = sheetRangeBearing(setup, adv.through, fix).distance + 3;
    return {
      lines: [
        { label: 'RUN', value: `${run.toFixed(1)} nm in ${hours.toFixed(2)} h` },
        { label: `R FIX ${S(v, 't2')}`, value: pos(fix) },
      ],
      work: [
        `Plot the first LOP, ${formatDirection(N(v, 'b1'))}, labeled ${S(v, 't1')}.`,
        `Distance run: ${N(v, 'speed').toFixed(1)} kn × ${hours.toFixed(2)} h = ${run.toFixed(1)} nm.`,
        `Move any point of the first LOP ${run.toFixed(1)} nm on ${formatDirection(N(v, 'course'))}. Draw the advanced LOP through it, parallel to the first. Label it ${S(v, 't1')}–${S(v, 't2')}.`,
        `Plot the second LOP, ${formatDirection(N(v, 'b2'))}, labeled ${S(v, 't2')}.`,
        'The running fix is where the advanced LOP crosses the second LOP. Mark it with a circle and "R Fix".',
      ],
      plot: [
        lopLine(setup, P(v, 'object'), N(v, 'b1'), S(v, 't1')),
        line(adv.through, reciprocal(N(v, 'b1')), advLength, `${S(v, 't1')}-${S(v, 't2')}`, `B ${ddd(N(v, 'b1'))}`),
        lopLine(setup, P(v, 'object'), N(v, 'b2'), S(v, 't2'), fix),
        point('FIX', fix, S(v, 't2'), 'R'),
      ],
      plotLabel: 'Plot running fix',
    };
  },
};

export const bowAngle: WizardDef = {
  id: 'bow',
  title: 'Distance off by bow angles',
  refs: 'PIL-05',
  summary: 'Find the distance off an object from two relative bearings on the bow and the run between them.',
  fields: () => [
    { ...f.number('a1', 'FIRST BOW ANGLE', '°', 'Type the first angle between the bow and the object, for example 30.', 0.1), max: 179 },
    { ...f.number('a2', 'SECOND BOW ANGLE', '°', 'Type the second bow angle. Doubling the first is the usual method.', 0.1), max: 179 },
    f.number('speed', 'SPEED', 'kn', 'Type the speed over the ground.', 0.1),
    f.number('minutes', 'TIME BETWEEN', 'min', 'Type the minutes between the two bearings.', 0.1),
  ],
  compute(v) {
    const run = (N(v, 'speed') * N(v, 'minutes')) / 60;
    const r = bowAngles(N(v, 'a1'), N(v, 'a2'), run);
    if (!r) return { lines: [], work: [], error: 'The second bow angle must be larger than the first, and less than 180°.' };
    const special = bowSpecialCase(N(v, 'a1'), N(v, 'a2'));
    return {
      lines: [
        { label: 'RUN', value: `${run.toFixed(2)} nm`, check: { kind: 'number', value: run, tol: 0.05, unit: 'nm' } },
        { label: 'OFF AT SECOND BEARING', value: `${r.offAtSecond.toFixed(2)} nm`, check: { kind: 'number', value: r.offAtSecond, tol: 0.05, unit: 'nm' } },
        { label: 'OFF WHEN ABEAM', value: `${r.offAbeam.toFixed(2)} nm`, check: { kind: 'number', value: r.offAbeam, tol: 0.05, unit: 'nm' } },
      ],
      work: [
        `Run between bearings: ${N(v, 'speed').toFixed(1)} kn × ${N(v, 'minutes')} min ÷ 60 = ${run.toFixed(2)} nm.`,
        ...(special ? [special] : []),
        `Distance off at the second bearing = run × sin ${N(v, 'a1')}° ÷ sin(${N(v, 'a2')}° − ${N(v, 'a1')}°) = ${r.offAtSecond.toFixed(2)} nm.`,
        `Distance off when abeam = ${r.offAtSecond.toFixed(2)} × sin ${N(v, 'a2')}° = ${r.offAbeam.toFixed(2)} nm, if the course does not change.`,
      ],
    };
  },
};

export const PILOTING_WIZARDS: WizardDef[] = [
  drTrack,
  estimatedPos,
  findCurrent,
  compassConversion,
  bearingLine,
  rangeCircle,
  bearingFix,
  runningFix,
  bowAngle,
];
