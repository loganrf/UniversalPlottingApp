/**
 * Sight reduction by the intercept method (CEL-01 to CEL-08).
 * All angles are degrees unless the name ends in `Min` (minutes of arc).
 */
import { DEG, norm360, normLon, toDeg } from '../geo/angles';
import { almanac, type AlmanacEntry, type BodyId } from './almanac';

export type Limb = 'lower' | 'upper' | 'center';

export interface AltitudeInput {
  /** Sextant altitude, degrees. */
  hs: number;
  /** Index correction, minutes. Positive when the error is off the arc. */
  icMin: number;
  /** Height of eye, metres. */
  eyeM: number;
  limb: Limb;
  /** Air temperature, °C. */
  tempC: number;
  /** Air pressure, hPa (mb). */
  pressureHpa: number;
}

export interface AltitudeCorrections {
  hs: number;
  icMin: number;
  dipMin: number;
  /** Apparent altitude, degrees. */
  ha: number;
  refractionMin: number;
  /** Additional correction for temperature and pressure, minutes (included in refractionMin). */
  tpMin: number;
  sdMin: number;
  parallaxMin: number;
  /** Observed altitude, degrees. */
  ho: number;
}

/** Dip of the horizon, minutes, for a height of eye in metres (Nautical Almanac: 1.76′ √h). */
export const dipMin = (eyeM: number): number => 1.76 * Math.sqrt(Math.max(0, eyeM));

/** Mean refraction, minutes, for an apparent altitude (Bennett). */
export function refractionMin(ha: number): number {
  const h = Math.max(ha, -0.9);
  return 1 / Math.tan((h + 7.31 / (h + 4.4)) * DEG);
}

/** Factor for temperature and pressure (Nautical Almanac table A4). */
export const tpFactor = (tempC: number, pressureHpa: number): number => (pressureHpa / 1010) * (283 / (273 + tempC));

/** Correct a sextant altitude to the observed altitude (CEL-02). */
export function correctAltitude(input: AltitudeInput, alm: Pick<AlmanacEntry, 'hp' | 'sd'>, isMoon = false): AltitudeCorrections {
  const dip = dipMin(input.eyeM);
  const ha = input.hs + (input.icMin - dip) / 60;
  const r0 = refractionMin(ha);
  const f = tpFactor(input.tempC, input.pressureHpa);
  const r = r0 * f;
  const tp = r - r0;
  // Moon: augmentation of the semi-diameter with altitude.
  const sd = (isMoon ? alm.sd * (1 + Math.sin(ha * DEG) * Math.sin(alm.hp * DEG)) : alm.sd) * 60;
  const sdMin = input.limb === 'lower' ? sd : input.limb === 'upper' ? -sd : 0;
  const hAfterRefraction = ha - r / 60;
  const parallax = toDeg(Math.asin(Math.sin(alm.hp * DEG) * Math.cos(hAfterRefraction * DEG))) * 60;
  const ho = ha + (-r + sdMin + parallax) / 60;
  return { hs: input.hs, icMin: input.icMin, dipMin: -dip, ha, refractionMin: -r, tpMin: -tp, sdMin, parallaxMin: parallax, ho };
}

/** Hc and Zn from latitude, declination and LHA (CEL-05). */
export function altitudeAzimuth(lat: number, dec: number, lha: number): { hc: number; zn: number } {
  const L = lat * DEG;
  const d = dec * DEG;
  const t = lha * DEG;
  const sinHc = Math.sin(L) * Math.sin(d) + Math.cos(L) * Math.cos(d) * Math.cos(t);
  const hc = toDeg(Math.asin(Math.max(-1, Math.min(1, sinHc))));
  const y = -Math.cos(d) * Math.sin(t);
  const x = Math.sin(d) * Math.cos(L) - Math.cos(d) * Math.sin(L) * Math.cos(t);
  return { hc, zn: norm360(toDeg(Math.atan2(y, x))) };
}

/**
 * Assumed position by the standard rules (CEL-04): a whole-degree
 * latitude, and the longitude nearest the DR longitude that makes the LHA a
 * whole degree.
 */
export function assumedPosition(drLat: number, drLon: number, gha: number): { lat: number; lon: number; lha: number } {
  const lat = Math.round(drLat);
  const lha = norm360(Math.round(gha + drLon));
  let lon = normLon(lha - gha);
  // Keep the AP longitude within 30′ of the DR longitude.
  if (lon - drLon > 0.5) lon -= 1;
  if (drLon - lon > 0.5) lon += 1;
  return { lat, lon: normLon(lon), lha: norm360(Math.round(gha + lon)) };
}

export interface SightInput extends AltitudeInput {
  body: BodyId;
  date: Date;
  drLat: number;
  drLon: number;
  /** Use the DR position as the AP, in place of the standard rules. */
  useDr: boolean;
}

export interface SightResult {
  alm: AlmanacEntry;
  alt: AltitudeCorrections;
  ap: { lat: number; lon: number };
  lha: number;
  hc: number;
  zn: number;
  /** Intercept, minutes = nm. Positive toward. */
  interceptMin: number;
}

/** Reduce a sight (CEL-01 to CEL-05). */
export function reduceSight(s: SightInput): SightResult {
  const alm = almanac(s.body, s.date);
  const alt = correctAltitude(s, alm, s.body === 'moon');
  return { ...interceptFromHo(alt.ho, alm, s.drLat, s.drLon, s.useDr), alm, alt };
}

/** AP, LHA, Hc, Zn and the intercept for an observed altitude. */
export function interceptFromHo(
  ho: number,
  alm: Pick<AlmanacEntry, 'gha' | 'dec'>,
  drLat: number,
  drLon: number,
  useDr: boolean,
): { ap: { lat: number; lon: number }; lha: number; hc: number; zn: number; interceptMin: number } {
  const s = { drLat, drLon, useDr };
  let ap: { lat: number; lon: number };
  let lha: number;
  if (s.useDr) {
    ap = { lat: s.drLat, lon: s.drLon };
    lha = norm360(alm.gha + s.drLon);
  } else {
    const a = assumedPosition(s.drLat, s.drLon, alm.gha);
    ap = { lat: a.lat, lon: a.lon };
    lha = a.lha;
  }
  const { hc, zn } = altitudeAzimuth(ap.lat, alm.dec, lha);
  return { ap, lha, hc, zn, interceptMin: (ho - hc) * 60 };
}

/** Latitude by meridian passage (CEL-07). `bearsSouth` is true when the body is south of the observer. */
export function latitudeByMeridian(ho: number, dec: number, bearsSouth: boolean): number {
  const z = 90 - ho;
  return bearsSouth ? dec + z : dec - z;
}

/**
 * Latitude by Polaris (CEL-07). Uses the series in Bowditch: with p the
 * polar distance and t the LHA of Polaris,
 * Lat = Ho − p·cos t + ½·p·sin(1′)·(p·sin t)²·tan Ho, all in minutes.
 */
export function latitudeByPolaris(ho: number, date: Date, lon: number): { lat: number; lha: number; polarDistance: number } {
  const alm = almanac('star:Polaris', date);
  const lha = norm360(alm.gha + lon);
  const pMin = (90 - alm.dec) * 60;
  const t = lha * DEG;
  const sin1 = Math.sin(DEG / 60);
  const latMin = ho * 60 - pMin * Math.cos(t) + 0.5 * sin1 * (pMin * Math.sin(t)) ** 2 * Math.tan(ho * DEG);
  return { lat: latMin / 60, lha, polarDistance: pMin / 60 };
}

/**
 * Time of local apparent noon at a longitude (CEL-08): the UT when the LHA
 * of the Sun is 0. `day` is any time on the UT date. When the ship moves,
 * give the course and speed and the DR start, and the longitude follows.
 */
export function localApparentNoon(
  day: Date,
  lon: number,
  move?: { lat: number; courseDeg: number; speedKn: number; from: Date },
): { time: Date; lon: number } {
  const base = Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate());
  // First guess: 12:00 UT minus the longitude in time.
  let t = base + (12 - lon / 15) * 3600e3;
  let l = lon;
  for (let i = 0; i < 6; i++) {
    if (move) {
      const hours = (t - move.from.getTime()) / 3600e3;
      const dep = move.speedKn * hours * Math.sin(move.courseDeg * DEG);
      l = lon + dep / 60 / Math.cos(move.lat * DEG);
    }
    const gha = almanac('sun', new Date(t)).gha;
    let lha = norm360(gha + l);
    if (lha > 180) lha -= 360;
    // The Sun moves about 15° per hour.
    t -= (lha / 15) * 3600e3;
  }
  return { time: new Date(t), lon: l };
}
