/**
 * Glossary of navigation terms (EDU-06). Each term in wizard text links
 * to its entry. Definitions are in Simplified Technical English.
 */
export interface GlossaryEntry {
  id: string;
  term: string;
  /** Full name, for an abbreviation. */
  full?: string;
  definition: string;
  /** Words in wizard text that link to this entry. Case-sensitive for abbreviations. */
  matches: string[];
}

export const GLOSSARY: GlossaryEntry[] = [
  {
    id: 'ap',
    term: 'AP',
    full: 'Assumed position',
    matches: ['AP', 'assumed position'],
    definition:
      'A position near the DR that you use to reduce a sight. With the tables, the AP has a whole-degree latitude and a longitude that gives a whole-degree LHA. You plot the intercept from the AP.',
  },
  {
    id: 'azimuth',
    term: 'Zn',
    full: 'True azimuth',
    matches: ['Zn', 'azimuth'],
    definition: 'The true direction from you to the body, from 000° to 360°. The azimuth line goes from the AP in this direction.',
  },
  {
    id: 'dec',
    term: 'Dec',
    full: 'Declination',
    matches: ['Dec', 'declination'],
    definition: 'The angle of a body north or south of the celestial equator. It is the latitude of the geographical position of the body.',
  },
  {
    id: 'dip',
    term: 'Dip',
    matches: ['Dip', 'dip'],
    definition:
      'The angle between the visible horizon and the true horizontal. Dip increases with the height of eye. You always subtract it.',
  },
  {
    id: 'dr',
    term: 'DR',
    full: 'Dead reckoning position',
    matches: ['DR'],
    definition:
      'A position found from the last known position with the course steered and the speed through the water only. It does not include current or leeway.',
  },
  {
    id: 'ep',
    term: 'EP',
    full: 'Estimated position',
    matches: ['EP'],
    definition: 'The DR position corrected for current, leeway, or one line of position.',
  },
  {
    id: 'fix',
    term: 'Fix',
    matches: ['fix', 'Fix'],
    definition:
      'A position found from two or more lines of position at the same time. Three lines are better, because the size of the triangle shows the quality.',
  },
  {
    id: 'gha',
    term: 'GHA',
    full: 'Greenwich hour angle',
    matches: ['GHA'],
    definition:
      'The angle west from the Greenwich meridian to the meridian of the body, from 0° to 360°. The almanac gives it for each hour of UT.',
  },
  {
    id: 'ha',
    term: 'Ha',
    full: 'Apparent altitude',
    matches: ['Ha'],
    definition: 'The sextant altitude corrected for index error and dip.',
  },
  {
    id: 'hc',
    term: 'Hc',
    full: 'Computed altitude',
    matches: ['Hc'],
    definition: 'The altitude that the body has at the AP, from the sight reduction tables or the formula.',
  },
  {
    id: 'ho',
    term: 'Ho',
    full: 'Observed altitude',
    matches: ['Ho'],
    definition: 'The sextant altitude with all corrections: index error, dip, refraction, semi-diameter, and parallax.',
  },
  {
    id: 'hs',
    term: 'Hs',
    full: 'Sextant altitude',
    matches: ['Hs'],
    definition: 'The altitude as you read it on the sextant, before corrections.',
  },
  {
    id: 'ic',
    term: 'IC',
    full: 'Index correction',
    matches: ['IC', 'index correction'],
    definition: 'The correction for the index error of the sextant. Off the arc, add it. On the arc, subtract it.',
  },
  {
    id: 'intercept',
    term: 'Intercept',
    matches: ['intercept', 'Intercept'],
    definition:
      'The difference Ho − Hc in minutes, which is the distance in nm from the AP to the LOP. If Ho is more than Hc, plot toward the body. Else plot away.',
  },
  {
    id: 'lan',
    term: 'LAN',
    full: 'Local apparent noon',
    matches: ['LAN', 'local apparent noon'],
    definition: 'The time when the Sun crosses your meridian. Then the Sun has its highest altitude, and its LHA is 0°.',
  },
  {
    id: 'lha',
    term: 'LHA',
    full: 'Local hour angle',
    matches: ['LHA'],
    definition: 'The angle west from your meridian to the meridian of the body. LHA = GHA + east longitude, or GHA − west longitude.',
  },
  {
    id: 'lop',
    term: 'LOP',
    full: 'Line of position',
    matches: ['LOP', 'LOPs', 'line of position'],
    definition: 'A line on which the ship is at the time of the observation. A bearing, a range, or a sight gives one LOP.',
  },
  {
    id: 'parallax',
    term: 'Parallax',
    matches: ['Parallax', 'parallax'],
    definition: 'The difference between the altitude from the center of the earth and from the surface. It is large for the Moon only.',
  },
  {
    id: 'refraction',
    term: 'Refraction',
    matches: ['Refraction', 'refraction'],
    definition:
      'The bend of light in the atmosphere. A body looks higher than it is, so you always subtract refraction. It is largest at low altitudes.',
  },
  {
    id: 'running-fix',
    term: 'Running fix',
    matches: ['running fix'],
    definition: 'A fix from two LOPs at different times. You advance the first LOP by the run between the two times.',
  },
  {
    id: 'sd',
    term: 'SD',
    full: 'Semi-diameter',
    matches: ['SD', 'Semi-diameter', 'semi-diameter'],
    definition: 'Half of the angular diameter of the Sun or the Moon. Add it for a lower-limb sight. Subtract it for an upper-limb sight.',
  },
  {
    id: 'set-drift',
    term: 'Set and drift',
    matches: ['set and drift', 'Set and drift'],
    definition: 'The direction (set) and the speed (drift) of the current. You find them from the DR and a fix at the same time.',
  },
  {
    id: 'sha',
    term: 'SHA',
    full: 'Sidereal hour angle',
    matches: ['SHA'],
    definition: 'The angle west from the first point of Aries to the meridian of a star. GHA of the star = GHA Aries + SHA.',
  },
  {
    id: 'tvmdc',
    term: 'TVMDC',
    full: 'True, variation, magnetic, deviation, compass',
    matches: ['TVMDC'],
    definition:
      'The order of the steps to convert a direction. From compass to true, add east errors. From true to compass, subtract east errors.',
  },
  {
    id: 'ut',
    term: 'UT',
    full: 'Universal time',
    matches: ['UT'],
    definition: 'The time at Greenwich. The almanac uses UT. Watch time + watch error = UT.',
  },
  {
    id: 'variation',
    term: 'Variation',
    matches: ['variation', 'Variation'],
    definition: 'The angle between true north and magnetic north at your position. The compass rose on the chart gives it.',
  },
  {
    id: 'deviation',
    term: 'Deviation',
    matches: ['deviation', 'Deviation'],
    definition: 'The error of the compass from magnetic material in the ship. It changes with the heading. The deviation card gives it.',
  },
];

const byMatch = new Map<string, GlossaryEntry>();
for (const e of GLOSSARY) for (const m of e.matches) byMatch.set(m, e);
const sorted = [...byMatch.keys()].sort((a, b) => b.length - a.length);
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const TERM_RE = new RegExp(`(?<![\\p{L}\\d])(${sorted.map(escape).join('|')})(?![\\p{L}\\d])`, 'gu');

export type TextPart = string | { text: string; entry: GlossaryEntry };

/** Split text into plain parts and glossary terms. */
export function splitTerms(text: string): TextPart[] {
  const out: TextPart[] = [];
  let last = 0;
  for (const m of text.matchAll(TERM_RE)) {
    if (m.index > last) out.push(text.slice(last, m.index));
    out.push({ text: m[0], entry: byMatch.get(m[0])! });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function glossaryEntry(id: string): GlossaryEntry | undefined {
  return GLOSSARY.find((e) => e.id === id);
}
