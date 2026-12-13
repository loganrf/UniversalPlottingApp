/** Wizards for celestial navigation (spec 6.2). */
import {
  PLANETS,
  correctAltitude,
  STARS,
  almanac,
  bodyName,
  latitudeByMeridian,
  latitudeByPolaris,
  localApparentNoon,
  reduceSight,
  type BodyId,
  type Limb,
} from '../core/celestial';
import { formatDirection, formatLat, formatLon, sheetDeadReckon, type Position } from '../core/geo';
import { advanceLop, elapsedHours, reciprocal } from '../core/nav';
import { newId, type LineObject, type PointObject } from '../core/plot';
import { formatAngleDM } from './engine';
import type { CheckSpec, Values, WizardDef, WizardField, WorkFormRow } from './types';

const src = { tool: 'wizard', mode: 'exact' as const };
const pos = (p: Position) => `${formatLat(p.lat)}  ${formatLon(p.lon)}`;
const ddd = (d: number) => formatDirection(d).slice(0, 3);
const sgn = (m: number) => `${m >= 0 ? '+' : '−'}${Math.abs(m).toFixed(1)}′`;
const P = (v: Values, k: string) => v[k] as Position;
const N = (v: Values, k: string) => v[k] as number;
const S = (v: Values, k: string) => v[k] as string;

const utcDate = (v: Values) => new Date(`${S(v, 'date')}T${S(v, 'ut')}Z`);
const ang = (value: number, tol: number): CheckSpec => ({ kind: 'angle', value, tol });
const hhmm = (v: Values) => S(v, 'ut').slice(0, 5).replace(':', '');

export const BODY_CHOICES = [
  { value: 'sun', label: 'Sun' },
  { value: 'moon', label: 'Moon' },
  ...PLANETS.map((p) => ({ value: p.id, label: p.name })),
  ...[...STARS]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((s) => ({ value: `star:${s.name}`, label: s.number ? `${s.name} (${s.number})` : s.name })),
];

const fields = {
  date: (): WizardField => ({ id: 'date', label: 'DATE · UT', kind: 'date', help: 'Type the Greenwich date of the sight, as YYYY-MM-DD.' }),
  ut: (): WizardField => ({
    id: 'ut',
    label: 'TIME · UT',
    kind: 'utc',
    help: 'Type the UT of the sight to the second: the watch time corrected for the watch error.',
    paper: 'Write the watch time, the watch error, and the UT on the work form.',
  }),
  hs: (): WizardField => ({
    id: 'hs',
    label: 'SEXTANT ALTITUDE (HS)',
    kind: 'angle',
    help: 'Type the altitude read from the sextant, in degrees and minutes.',
  }),
  ic: (): WizardField => ({
    id: 'ic',
    label: 'INDEX CORRECTION',
    kind: 'signed',
    unit: '′',
    min: -30,
    max: 30,
    default: '0',
    help: 'Type the index correction in minutes. The error is off the arc: add (+). On the arc: subtract (−).',
  }),
  eye: (): WizardField => ({
    id: 'eye',
    label: 'HEIGHT OF EYE',
    kind: 'number',
    unit: 'm',
    min: 0,
    max: 100,
    default: '2.5',
    help: 'Type the height of your eye above the water, in metres. The dip correction comes from it.',
  }),
  temp: (): WizardField => ({
    id: 'temp',
    label: 'AIR TEMPERATURE',
    kind: 'signed',
    unit: '°C',
    min: -40,
    max: 50,
    default: '10',
    help: 'Type the air temperature. 10 °C is the standard. It changes the refraction a little at low altitudes.',
  }),
  pressure: (): WizardField => ({
    id: 'pressure',
    label: 'AIR PRESSURE',
    kind: 'number',
    unit: 'hPa',
    min: 900,
    max: 1100,
    default: '1010',
    help: 'Type the air pressure. 1010 hPa is the standard.',
  }),
  dr: (): WizardField => ({ id: 'dr', label: 'DR POSITION', kind: 'position', help: 'Type the DR position at the time of the sight.' }),
};

function correctionWork(r: ReturnType<typeof reduceSight>): string[] {
  const a = r.alt;
  return [
    `Hs ${formatAngleDM(a.hs)}. IC ${sgn(a.icMin)}. Dip ${sgn(a.dipMin)}. Ha = ${formatAngleDM(a.ha)}.`,
    `Refraction ${sgn(a.refractionMin)} (temperature and pressure ${sgn(a.tpMin)}).${a.sdMin ? ` Semi-diameter ${sgn(a.sdMin)}.` : ''}${
      a.parallaxMin > 0.05 ? ` Parallax ${sgn(a.parallaxMin)}.` : ''
    }`,
    `Ho = ${formatAngleDM(a.ho)}.`,
  ];
}

const has = (v: Values, ...ids: string[]) => ids.every((id) => v[id] !== undefined);
const dm = (deg: number, pos: string, neg: string) => `${formatAngleDM(Math.abs(deg))} ${deg >= 0 ? pos : neg}`;

/**
 * The sight reduction work form (EDU-03). The layout follows the usual
 * form for Pub. 229 or Pub. 249: the time, the altitude corrections, the
 * almanac, the AP and LHA, and the reduction. Each block fills when its
 * inputs are known.
 */
export function sightWorkForm(v: Values): WorkFormRow[] {
  const body = v.body as BodyId | undefined;
  const isStar = body?.startsWith('star:') ?? false;
  const limb = (body === 'sun' || body === 'moon' ? S(v, 'limb') : 'center') as Limb;
  const alm = has(v, 'body', 'date', 'ut') ? almanac(body!, utcDate(v)) : null;
  const alt =
    alm && has(v, 'hs', 'ic', 'eye', 'temp', 'pressure')
      ? correctAltitude(
          { hs: N(v, 'hs'), icMin: N(v, 'ic'), eyeM: N(v, 'eye'), limb, tempC: N(v, 'temp'), pressureHpa: N(v, 'pressure') },
          alm,
          body === 'moon',
        )
      : null;
  const r =
    alt && has(v, 'dr', 'ap')
      ? reduceSight({
          body: body!,
          date: utcDate(v),
          hs: N(v, 'hs'),
          icMin: N(v, 'ic'),
          eyeM: N(v, 'eye'),
          limb,
          tempC: N(v, 'temp'),
          pressureHpa: N(v, 'pressure'),
          drLat: P(v, 'dr').lat,
          drLon: P(v, 'dr').lon,
          useDr: S(v, 'ap') === 'dr',
        })
      : null;
  const fmt = (m: number | undefined) => (m === undefined ? undefined : sgn(m));
  return [
    { section: 'TIME', label: 'Body', value: body ? bodyName(body) + (limb !== 'center' ? ` (${limb} limb)` : '') : undefined },
    { label: 'Date', value: v.date as string | undefined },
    { label: 'DR Lat', value: v.dr ? formatLat(P(v, 'dr').lat) : undefined },
    { label: 'DR Lon', value: v.dr ? formatLon(P(v, 'dr').lon) : undefined },
    { label: 'UT', value: v.ut as string | undefined },
    { section: 'ALTITUDE', label: 'Hs', value: v.hs !== undefined ? formatAngleDM(N(v, 'hs')) : undefined },
    { label: 'IC', value: v.ic !== undefined ? sgn(N(v, 'ic')) : undefined },
    { label: 'Dip', value: alt ? fmt(alt.dipMin) : undefined },
    { label: 'Ha', value: alt ? formatAngleDM(alt.ha) : undefined },
    { label: 'Refraction', value: alt ? fmt(alt.refractionMin) : undefined },
    { label: 'SD', value: alt ? (alt.sdMin ? fmt(alt.sdMin) : '—') : undefined },
    { label: 'Parallax', value: alt ? (alt.parallaxMin > 0.05 ? fmt(alt.parallaxMin) : '—') : undefined },
    { label: 'Ho', value: alt ? formatAngleDM(alt.ho) : undefined },
    { section: 'ALMANAC', label: isStar ? 'GHA Aries' : 'GHA', value: alm ? formatAngleDM(isStar ? (alm.gha - (alm.sha ?? 0) + 360) % 360 : alm.gha) : undefined },
    ...(isStar
      ? [
          { label: 'SHA', value: alm ? formatAngleDM(alm.sha ?? 0) : undefined },
          { label: 'GHA star', value: alm ? formatAngleDM(alm.gha) : undefined },
        ]
      : []),
    { label: 'Dec', value: alm ? dm(alm.dec, 'N', 'S') : undefined },
    ...(alm && !isStar ? [{ label: 'HP', value: `${alm.hp.toFixed(1)}′` }] : []),
    { section: 'AP AND LHA', label: 'AP Lon', value: r ? formatLon(r.ap.lon) : undefined },
    { label: 'LHA', value: r ? formatAngleDM(r.lha) : undefined },
    { label: 'AP Lat', value: r ? formatLat(r.ap.lat) : undefined },
    { section: 'REDUCTION', label: 'Hc', value: r ? formatAngleDM(r.hc) : undefined },
    { label: 'Ho', value: r ? formatAngleDM(r.alt.ho) : undefined },
    { label: 'Intercept a', value: r ? `${Math.abs(r.interceptMin).toFixed(1)} nm ${r.interceptMin >= 0 ? 'T' : 'A'}` : undefined },
    { label: 'Zn', value: r ? formatDirection(r.zn) : undefined },
  ];
}

export const sightReduction: WizardDef = {
  workForm: sightWorkForm,
  id: 'sight',
  title: 'Reduce a sight',
  refs: 'CEL-01 to CEL-06',
  summary: 'Find Ho, Hc, Zn and the intercept for a sight, and plot the LOP from the AP.',
  fields: (v) => [
    { id: 'body', label: 'BODY', kind: 'choice', choices: BODY_CHOICES, help: 'Select the body that you observed.' },
    ...(v.body === 'sun' || v.body === 'moon'
      ? [
          {
            id: 'limb',
            label: 'LIMB',
            kind: 'choice' as const,
            choices: [
              { value: 'lower', label: 'Lower limb' },
              { value: 'upper', label: 'Upper limb' },
            ],
            help: 'Select the limb that you put on the horizon. The lower limb is usual.',
          },
        ]
      : []),
    fields.date(),
    fields.ut(),
    fields.hs(),
    fields.ic(),
    fields.eye(),
    fields.temp(),
    fields.pressure(),
    fields.dr(),
    {
      id: 'ap',
      label: 'ASSUMED POSITION',
      kind: 'choice',
      choices: [
        { value: 'standard', label: 'Standard AP (whole degrees)' },
        { value: 'dr', label: 'DR position' },
      ],
      help: 'The standard AP has a whole-degree latitude and a whole-degree LHA, as the sight reduction tables need.',
    },
  ],
  compute(v, { setup }) {
    const body = S(v, 'body') as BodyId;
    const r = reduceSight({
      body,
      date: utcDate(v),
      hs: N(v, 'hs'),
      icMin: N(v, 'ic'),
      eyeM: N(v, 'eye'),
      limb: (body === 'sun' || body === 'moon' ? S(v, 'limb') : 'center') as Limb,
      tempC: N(v, 'temp'),
      pressureHpa: N(v, 'pressure'),
      drLat: P(v, 'dr').lat,
      drLon: P(v, 'dr').lon,
      useDr: S(v, 'ap') === 'dr',
    });
    if (r.alt.ho <= 0) return { lines: [], work: [], error: 'The observed altitude is below the horizon. Check the sextant altitude.' };
    const toward = r.interceptMin >= 0;
    const a = Math.abs(r.interceptMin);
    const name = bodyName(body);
    const time = hhmm(v);
    const ip = sheetDeadReckon(setup, r.ap, toward ? r.zn : reciprocal(r.zn), a);
    const lopStart = sheetDeadReckon(setup, ip, r.zn - 90, 10);
    const ap: PointObject = { id: newId(), type: 'point', kind: 'AP', pos: r.ap, time: '', note: name, source: src };
    const azimuth: LineObject = {
      id: newId(),
      type: 'line',
      time: '',
      source: src,
      start: r.ap,
      course: toward ? r.zn : reciprocal(r.zn),
      distance: Math.max(a, 0.01),
      below: `Zn ${ddd(r.zn)} a ${a.toFixed(1)} ${toward ? 'T' : 'A'}`,
      style: 'construction',
    };
    const lop: LineObject = {
      id: newId(),
      type: 'line',
      time,
      source: src,
      start: lopStart,
      course: r.zn + 90 >= 360 ? r.zn - 270 : r.zn + 90,
      distance: 20,
      below: name,
    };
    return {
      lines: [
        { label: 'GHA', value: formatAngleDM(r.alm.gha), check: ang(r.alm.gha, 0.2) },
        { label: 'DEC', value: `${formatAngleDM(Math.abs(r.alm.dec))} ${r.alm.dec >= 0 ? 'N' : 'S'}`, check: ang(Math.abs(r.alm.dec), 0.2) },
        { label: 'AP', value: pos(r.ap) },
        { label: 'LHA', value: formatAngleDM(r.lha), check: ang(r.lha, 0.2) },
        { label: 'HO', value: formatAngleDM(r.alt.ho), check: ang(r.alt.ho, 0.3) },
        { label: 'HC', value: formatAngleDM(r.hc), check: ang(r.hc, 1) },
        { label: 'ZN', value: formatDirection(r.zn), check: { kind: 'direction', value: r.zn, tol: 1 } },
        { label: 'INTERCEPT', value: `${a.toFixed(1)} nm ${toward ? 'toward' : 'away'}`, check: { kind: 'number', value: a, tol: 1, unit: 'nm' } },
      ],
      work: [
        ...correctionWork(r),
        `From the almanac for ${S(v, 'date')} ${S(v, 'ut')} UT: GHA ${formatAngleDM(r.alm.gha)}, Dec ${formatAngleDM(Math.abs(r.alm.dec))} ${
          r.alm.dec >= 0 ? 'N' : 'S'
        }${r.alm.sha !== undefined ? ` (SHA ${formatAngleDM(r.alm.sha)})` : ''}.`,
        S(v, 'ap') === 'dr'
          ? `Use the DR position as the AP. LHA = GHA ${P(v, 'dr').lon < 0 ? '−' : '+'} longitude = ${formatAngleDM(r.lha)}.`
          : `AP: latitude ${formatLat(r.ap.lat)}. Longitude ${formatLon(r.ap.lon)}, so that the LHA is a whole degree: ${Math.round(r.lha)}°.`,
        `Hc ${formatAngleDM(r.hc)} and Zn ${formatDirection(r.zn)}, from the tables or sin Hc = sin L sin d + cos L cos d cos LHA.`,
        `Intercept a = Ho − Hc = ${sgn(r.interceptMin)} = ${a.toFixed(1)} nm ${toward ? 'toward' : 'away'} ("Ho Mo To": Ho more, toward).`,
        `Plot the AP. Draw the azimuth line ${formatDirection(toward ? r.zn : reciprocal(r.zn))} from it and step off ${a.toFixed(1)} nm.`,
        'Draw the LOP through that point at a right angle to the azimuth. Label the time above and the body below.',
      ],
      plot: [ap, azimuth, lop],
      plotLabel: 'Plot LOP',
      sight: {
        id: newId('t'),
        ut: utcDate(v).toISOString(),
        body: name,
        limb: body === 'sun' || body === 'moon' ? S(v, 'limb') : '',
        hs: N(v, 'hs'),
        icMin: N(v, 'ic'),
        eyeM: N(v, 'eye'),
        ho: r.alt.ho,
        gha: r.alm.gha,
        dec: r.alm.dec,
        apLat: r.ap.lat,
        apLon: r.ap.lon,
        lha: r.lha,
        hc: r.hc,
        zn: r.zn,
        intercept: r.interceptMin,
      },
    };
  },
};

export const noonSight: WizardDef = {
  id: 'noon',
  title: 'Latitude by noon sight',
  refs: 'CEL-07',
  summary: 'Find the latitude from the Sun at meridian passage (local apparent noon).',
  fields: () => [
    {
      id: 'limb',
      label: 'LIMB',
      kind: 'choice',
      choices: [
        { value: 'lower', label: 'Lower limb' },
        { value: 'upper', label: 'Upper limb' },
      ],
      help: 'Select the limb that you put on the horizon.',
    },
    fields.date(),
    { ...fields.ut(), help: 'Type the UT of the highest altitude. The "Time of local apparent noon" wizard predicts it.' },
    { ...fields.hs(), help: 'Type the highest sextant altitude of the Sun.' },
    fields.ic(),
    fields.eye(),
    {
      id: 'bears',
      label: 'SUN BEARS',
      kind: 'choice',
      choices: [
        { value: 'S', label: 'South (180°)' },
        { value: 'N', label: 'North (000°)' },
      ],
      help: 'Select the direction of the Sun at noon.',
    },
    { ...fields.dr(), help: 'Type the DR position at noon. The longitude puts the latitude line on the sheet.' },
  ],
  compute(v, { setup }) {
    const r = reduceSight({
      body: 'sun',
      date: utcDate(v),
      hs: N(v, 'hs'),
      icMin: N(v, 'ic'),
      eyeM: N(v, 'eye'),
      limb: S(v, 'limb') as Limb,
      tempC: 10,
      pressureHpa: 1010,
      drLat: P(v, 'dr').lat,
      drLon: P(v, 'dr').lon,
      useDr: true,
    });
    const lat = latitudeByMeridian(r.alt.ho, r.alm.dec, S(v, 'bears') === 'S');
    const at = { lat, lon: P(v, 'dr').lon };
    const start = sheetDeadReckon(setup, at, 270, 10);
    return {
      lines: [
        { label: 'HO', value: formatAngleDM(r.alt.ho), check: ang(r.alt.ho, 0.3) },
        { label: 'DEC', value: `${formatAngleDM(Math.abs(r.alm.dec))} ${r.alm.dec >= 0 ? 'N' : 'S'}`, check: ang(Math.abs(r.alm.dec), 0.2) },
        { label: 'ZENITH DISTANCE', value: formatAngleDM(90 - r.alt.ho), check: ang(90 - r.alt.ho, 0.3) },
        { label: 'LATITUDE', value: formatLat(lat), check: ang(Math.abs(lat), 0.5) },
      ],
      work: [
        ...correctionWork(r),
        `Zenith distance z = 90° − Ho = ${formatAngleDM(90 - r.alt.ho)}.`,
        S(v, 'bears') === 'S'
          ? `The Sun bears south: Lat = Dec + z = ${formatLat(lat)}.`
          : `The Sun bears north: Lat = Dec − z = ${formatLat(lat)}.`,
        'Draw the latitude line east and west through the DR longitude. Label the time above it.',
      ],
      plot: [{ id: newId(), type: 'line', time: hhmm(v), source: src, start, course: 90, distance: 20, below: 'Sun LAN' }],
      plotLabel: 'Plot latitude line',
    };
  },
};

export const polarisSight: WizardDef = {
  id: 'polaris',
  title: 'Latitude by Polaris',
  refs: 'CEL-07',
  summary: 'Find the latitude from the altitude of Polaris.',
  fields: () => [fields.date(), fields.ut(), fields.hs(), fields.ic(), fields.eye(), fields.temp(), fields.pressure(), fields.dr()],
  compute(v, { setup }) {
    const date = utcDate(v);
    const r = reduceSight({
      body: 'star:Polaris',
      date,
      hs: N(v, 'hs'),
      icMin: N(v, 'ic'),
      eyeM: N(v, 'eye'),
      limb: 'center',
      tempC: N(v, 'temp'),
      pressureHpa: N(v, 'pressure'),
      drLat: P(v, 'dr').lat,
      drLon: P(v, 'dr').lon,
      useDr: true,
    });
    const p = latitudeByPolaris(r.alt.ho, date, P(v, 'dr').lon);
    const start = sheetDeadReckon(setup, { lat: p.lat, lon: P(v, 'dr').lon }, 270, 10);
    return {
      lines: [
        { label: 'HO', value: formatAngleDM(r.alt.ho), check: ang(r.alt.ho, 0.3) },
        { label: 'LHA POLARIS', value: formatAngleDM(p.lha), check: ang(p.lha, 0.3) },
        { label: 'LATITUDE', value: formatLat(p.lat), check: ang(Math.abs(p.lat), 1) },
      ],
      work: [
        ...correctionWork(r),
        `LHA of Polaris = GHA + longitude = ${formatAngleDM(p.lha)}. Polaris is ${formatAngleDM(p.polarDistance)} from the pole.`,
        `Lat = Ho − 1° + a0 + a1 + a2 (Polaris tables) = ${formatLat(p.lat)}.`,
        'Draw the latitude line east and west through the DR longitude.',
      ],
      plot: [{ id: newId(), type: 'line', time: hhmm(v), source: src, start, course: 90, distance: 20, below: 'Polaris' }],
      plotLabel: 'Plot latitude line',
    };
  },
};

export const lanTime: WizardDef = {
  id: 'lan',
  title: 'Time of local apparent noon',
  refs: 'CEL-08',
  summary: 'Predict the UT of meridian passage of the Sun for your DR track.',
  fields: () => [
    fields.date(),
    { ...fields.dr(), help: 'Type a DR position on your track for this morning.' },
    { id: 'drTime', label: 'TIME OF THAT DR · UT', kind: 'utc', help: 'Type the UT of that DR position.' },
    { id: 'course', label: 'COURSE', kind: 'direction', unit: '° T', help: 'Type your true course.', default: '000' },
    { id: 'speed', label: 'SPEED', kind: 'number', unit: 'kn', min: 0, default: '0', help: 'Type your speed. Type 0 if you do not move.' },
  ],
  compute(v) {
    const from = new Date(`${S(v, 'date')}T${S(v, 'drTime')}Z`);
    const dr = P(v, 'dr');
    const r = localApparentNoon(new Date(`${S(v, 'date')}T00:00:00Z`), dr.lon, {
      lat: dr.lat,
      courseDeg: N(v, 'course'),
      speedKn: N(v, 'speed'),
      from,
    });
    const t = r.time.toISOString().slice(11, 19);
    const dec = almanac('sun', r.time).dec;
    return {
      lines: [
        { label: 'LAN · UT', value: t, check: { kind: 'utc', value: (r.time.getTime() / 1000) % 86400, tol: 60, unit: 's' } },
        { label: 'LONGITUDE AT LAN', value: formatLon(r.lon) },
        { label: 'SUN DEC AT LAN', value: `${formatAngleDM(Math.abs(dec))} ${dec >= 0 ? 'N' : 'S'}` },
      ],
      work: [
        'At local apparent noon the LHA of the Sun is 0°: GHA + longitude = 0°.',
        `First guess: 12:00 UT − longitude in time. Then use the almanac GHA, and move the DR longitude along the track to that time.`,
        `Meridian passage: ${t} UT at ${formatLon(r.lon)}. Start to observe a few minutes before it, and note the highest altitude.`,
      ],
    };
  },
};

export const advanceLine: WizardDef = {
  id: 'advance',
  title: 'Advance an LOP',
  refs: 'CEL-09',
  summary: 'Move an LOP along the course for the run between two sights, for a running fix.',
  fields: () => [
    {
      id: 'through',
      label: 'A POINT ON THE LOP',
      kind: 'position',
      help: 'Type a point on the earlier LOP. Select the LOP on the sheet and use "Use selected point".',
    },
    { id: 'dir', label: 'LOP DIRECTION', kind: 'direction', unit: '° T', help: 'Type the direction of the LOP. For a celestial LOP, Zn ± 90°.' },
    { id: 't1', label: 'TIME OF THE LOP', kind: 'time', help: 'Type the time of the earlier LOP, as HHMM.' },
    { id: 't2', label: 'TIME TO ADVANCE TO', kind: 'time', help: 'Type the time of the later sight, as HHMM.' },
    { id: 'course', label: 'COURSE', kind: 'direction', unit: '° T', help: 'Type the course made good between the two times.' },
    { id: 'speed', label: 'SPEED', kind: 'number', unit: 'kn', min: 0.1, help: 'Type the speed made good.' },
  ],
  compute(v, { setup }) {
    const hours = elapsedHours(S(v, 't1'), S(v, 't2'))!;
    const run = N(v, 'speed') * hours;
    const adv = advanceLop(setup, { through: P(v, 'through'), direction: N(v, 'dir') }, N(v, 'course'), run);
    const start = sheetDeadReckon(setup, adv.through, reciprocal(N(v, 'dir')), 10);
    return {
      lines: [
        { label: 'RUN', value: `${run.toFixed(1)} nm on ${formatDirection(N(v, 'course'))}` },
        { label: 'POINT ON NEW LOP', value: pos(adv.through) },
      ],
      work: [
        `Run: ${N(v, 'speed').toFixed(1)} kn × ${hours.toFixed(2)} h = ${run.toFixed(1)} nm.`,
        `Move a point of the LOP ${run.toFixed(1)} nm on ${formatDirection(N(v, 'course'))}.`,
        `Draw the advanced LOP through it, parallel to the first. Label it ${S(v, 't1')}–${S(v, 't2')}.`,
      ],
      plot: [
        {
          id: newId(),
          type: 'line',
          time: `${S(v, 't1')}-${S(v, 't2')}`,
          source: src,
          start,
          course: N(v, 'dir'),
          distance: 20,
          below: 'Advanced',
        },
      ],
      plotLabel: 'Plot advanced LOP',
    };
  },
};

export const CELESTIAL_WIZARDS: WizardDef[] = [sightReduction, noonSight, polarisSight, lanTime, advanceLine];
