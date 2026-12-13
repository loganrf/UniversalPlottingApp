/**
 * Almanac on the device (CEL-03, CEL-21, CEL-22). Uses Astronomy Engine
 * (MIT). Values are geocentric and apparent, for the true equator and
 * equinox of date, as in the Nautical Almanac.
 */
import * as Astro from 'astronomy-engine';
import { norm360 } from '../geo/angles';
import { NAV_STARS, type StarRow } from './stars';

export type BodyId = 'sun' | 'moon' | 'venus' | 'mars' | 'jupiter' | 'saturn' | `star:${string}`;

export const PLANETS: { id: BodyId; name: string; body: Astro.Body }[] = [
  { id: 'venus', name: 'Venus', body: Astro.Body.Venus },
  { id: 'mars', name: 'Mars', body: Astro.Body.Mars },
  { id: 'jupiter', name: 'Jupiter', body: Astro.Body.Jupiter },
  { id: 'saturn', name: 'Saturn', body: Astro.Body.Saturn },
];

export interface Star {
  number: number;
  name: string;
  hip: number;
  ra: number;
  dec: number;
  pmRa: number;
  pmDec: number;
  mag: number;
}

export const STARS: Star[] = NAV_STARS.map((r: StarRow) => ({
  number: r[0],
  name: r[1],
  hip: r[2],
  ra: r[3],
  dec: r[4],
  pmRa: r[5],
  pmDec: r[6],
  mag: r[7],
}));

export function starByName(name: string): Star | undefined {
  return STARS.find((s) => s.name.toLowerCase() === name.toLowerCase());
}

export interface AlmanacEntry {
  /** Greenwich hour angle, degrees. */
  gha: number;
  /** Declination, degrees, north positive. */
  dec: number;
  /** Sidereal hour angle (stars), degrees. */
  sha?: number;
  /** Horizontal parallax, degrees (Sun, Moon, planets). */
  hp: number;
  /** Semi-diameter, degrees (Sun and Moon). */
  sd: number;
  /** Distance in AU (bodies of the solar system). */
  distAu?: number;
}

const KM_PER_AU = 149597870.7;
const EARTH_RADIUS_KM = 6378.14;
const MOON_RADIUS_KM = 1737.4;
const SUN_SD_1AU_ARCSEC = 959.63;
const MAS_PER_DEG = 3.6e6;
const DAYS_PER_YEAR = 365.25;

/** GHA of Aries, degrees. */
export function ghaAries(date: Date): number {
  return norm360(Astro.SiderealTime(date) * 15);
}

/** Star direction at the date, J2000 frame, with proper motion. Unit vector. */
function starVectorJ2000(s: Star, time: Astro.AstroTime): Astro.Vector {
  const years = time.tt / DAYS_PER_YEAR;
  const dec = s.dec + (s.pmDec * years) / MAS_PER_DEG;
  const cosDec = Math.cos((s.dec * Math.PI) / 180);
  const raDeg = s.ra * 15 + (s.pmRa * years) / MAS_PER_DEG / cosDec;
  const ra = (raDeg * Math.PI) / 180;
  const d = (dec * Math.PI) / 180;
  return new Astro.Vector(Math.cos(d) * Math.cos(ra), Math.cos(d) * Math.sin(ra), Math.sin(d), time);
}

/** Add annual aberration to a unit vector (J2000 frame). */
function aberrate(v: Astro.Vector, time: Astro.AstroTime): Astro.Vector {
  const C_AU_PER_DAY = 173.1446326846693;
  const ev = Astro.BaryState(Astro.Body.Earth, time);
  const x = v.x + ev.vx / C_AU_PER_DAY;
  const y = v.y + ev.vy / C_AU_PER_DAY;
  const z = v.z + ev.vz / C_AU_PER_DAY;
  const n = Math.hypot(x, y, z);
  return new Astro.Vector(x / n, y / n, z / n, time);
}

function ofDate(vecJ2000: Astro.Vector, time: Astro.AstroTime): Astro.EquatorialCoordinates {
  const rot = Astro.Rotation_EQJ_EQD(time);
  return Astro.EquatorFromVector(Astro.RotateVector(rot, vecJ2000));
}

/** Almanac values for a body at a UT instant. */
export function almanac(body: BodyId, date: Date): AlmanacEntry {
  const time = Astro.MakeTime(date);
  const aries = ghaAries(date);
  if (body.startsWith('star:')) {
    const s = starByName(body.slice(5));
    if (!s) throw new Error(`Unknown star: ${body.slice(5)}`);
    const eq = ofDate(aberrate(starVectorJ2000(s, time), time), time);
    const sha = norm360(360 - eq.ra * 15);
    return { gha: norm360(aries + sha), dec: eq.dec, sha, hp: 0, sd: 0 };
  }
  const astroBody =
    body === 'sun' ? Astro.Body.Sun : body === 'moon' ? Astro.Body.Moon : PLANETS.find((p) => p.id === body)?.body;
  if (!astroBody) throw new Error(`Unknown body: ${body}`);
  const vec = Astro.GeoVector(astroBody, time, true);
  const eq = ofDate(vec, time);
  const distAu = eq.dist;
  const distKm = distAu * KM_PER_AU;
  const hp = (Math.asin(EARTH_RADIUS_KM / distKm) * 180) / Math.PI;
  let sd = 0;
  if (body === 'sun') sd = SUN_SD_1AU_ARCSEC / distAu / 3600;
  if (body === 'moon') sd = (Math.asin(MOON_RADIUS_KM / distKm) * 180) / Math.PI;
  return { gha: norm360(aries - eq.ra * 15), dec: eq.dec, hp, sd, distAu };
}

export function bodyName(body: BodyId): string {
  if (body === 'sun') return 'Sun';
  if (body === 'moon') return 'Moon';
  if (body.startsWith('star:')) return body.slice(5);
  return PLANETS.find((p) => p.id === body)?.name ?? body;
}
