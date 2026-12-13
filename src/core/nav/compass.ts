/**
 * Compass conversions: True, Variation, Magnetic, Deviation, Compass
 * (NAV-05). East errors are positive. "Correcting add east": C + D = M,
 * M + V = T.
 */
import { norm360 } from '../geo/angles';

export interface CompassSteps {
  compass: number;
  deviation: number;
  magnetic: number;
  variation: number;
  true: number;
}

/** Correct a compass heading to true. */
export function compassToTrue(compass: number, deviation: number, variation: number): CompassSteps {
  const magnetic = norm360(compass + deviation);
  return { compass: norm360(compass), deviation, magnetic, variation, true: norm360(magnetic + variation) };
}

/** Uncorrect a true heading to compass. */
export function trueToCompass(trueDir: number, variation: number, deviation: number): CompassSteps {
  const magnetic = norm360(trueDir - variation);
  return { compass: norm360(magnetic - deviation), deviation, magnetic, variation, true: norm360(trueDir) };
}

/** Format an error such as `3.0° E` or `12.5° W`. */
export function formatError(e: number): string {
  if (e === 0) return '0.0°';
  return `${Math.abs(e).toFixed(1)}° ${e > 0 ? 'E' : 'W'}`;
}
