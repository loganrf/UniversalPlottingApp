/**
 * Worked examples with known answers (EDU-05).
 *
 * The celestial examples are our own work: the sextant altitudes were
 * calculated back from a known ship position (41° 12.0′ N, 49° 36.0′ W),
 * so the answer is that position. A test in examples.test.ts makes sure
 * that the wizards give the answers. No text comes from a copyrighted book.
 */
import type { SheetSetup } from '../core/geo';
import type { Values } from '../wizards/types';

export interface Example {
  id: string;
  title: string;
  /** The wizard that solves it. */
  wizard: string;
  /** The problem, as a navigator reads it. */
  story: string;
  values: Values;
  /** The known answer. */
  answer: string;
  /** The sheet for the example. The app starts a new sheet if the current one is different. */
  sheet: SheetSetup;
}

const dr = { lat: 41, lon: -50 };
const OCEAN: SheetSetup = { midLat: 41, centralLon: -50 };

export const EXAMPLES: Example[] = [
  {
    id: 'dr-run',
    title: 'DR after a run',
    wizard: 'dr',
    story: 'At 0800 you leave 41° 30.0′ N, 70° 45.0′ W. You steer 125° T at 6 kn. Plot the DR for 1030.',
    values: {
      start: { lat: 41.5, lon: -70.75 },
      t0: '0800',
      course: 125,
      speed: 6,
      t1: '1030',
    },
    sheet: { midLat: 41, centralLon: -71 },
    answer: 'The distance is 15.0 nm. The 1030 DR is near 41° 21.4′ N, 070° 28.7′ W.',
  },
  {
    id: 'tvmdc',
    title: 'Compass to true',
    wizard: 'tvmdc',
    story: 'The compass shows 254° C. The deviation card gives 3° W. The chart gives a variation of 14° E. Find the true course.',
    values: { dir: 'correct', value: 254, deviation: -3, variation: 14 },
    sheet: { midLat: 41, centralLon: -71 },
    answer: 'Magnetic 251° M. True 265° T.',
  },
  {
    id: 'sun-am',
    title: 'Sun sight in the afternoon',
    wizard: 'sight',
    story:
      'On 21 June 2026 at 13:30:00 UT you observe the lower limb of the Sun. Hs is 60° 45.0′. The index error is 1.5′ on the arc (IC −1.5′). Height of eye is 3 m. The DR is 41° 00.0′ N, 50° 00.0′ W. Reduce the sight from a standard AP.',
    values: {
      body: 'sun',
      limb: 'lower',
      date: '2026-06-21',
      ut: '13:30:00',
      hs: 60.75,
      ic: -1.5,
      eye: 3,
      temp: 10,
      pressure: 1010,
      dr,
      ap: 'standard',
    },
    sheet: OCEAN,
    answer: 'The LOP goes through the true position, 41° 12.0′ N, 49° 36.0′ W.',
  },
  {
    id: 'vega',
    title: 'Star sight: Vega at twilight',
    wizard: 'sight',
    story:
      'On 21 June 2026 at 01:10:00 UT you observe Vega. Hs is 57° 54.5′. IC is −1.5′. Height of eye is 3 m. The DR is 41° 00.0′ N, 50° 00.0′ W. Reduce the sight from a standard AP.',
    values: {
      body: 'star:Vega',
      date: '2026-06-21',
      ut: '01:10:00',
      hs: 57 + 54.5 / 60,
      ic: -1.5,
      eye: 3,
      temp: 10,
      pressure: 1010,
      dr,
      ap: 'standard',
    },
    sheet: OCEAN,
    answer: 'The LOP goes through the true position, 41° 12.0′ N, 49° 36.0′ W.',
  },
  {
    id: 'lan',
    title: 'Time of noon',
    wizard: 'lan',
    story: 'On 21 June 2026 you are stopped at 41° 12.0′ N, 49° 36.0′ W. Find the UT of local apparent noon.',
    values: {
      date: '2026-06-21',
      dr: { lat: 41.2, lon: -49.6 },
      drTime: '12:00:00',
      course: 0,
      speed: 0,
    },
    sheet: OCEAN,
    answer: 'LAN is at 15:20:14 UT.',
  },
  {
    id: 'noon',
    title: 'Latitude by noon sight',
    wizard: 'noon',
    story:
      'On 21 June 2026 at 15:20:14 UT the lower limb of the Sun has its highest altitude, Hs 72° 03.4′, bearing south. IC is −1.5′. Height of eye is 3 m. The DR is 41° 00.0′ N, 49° 36.0′ W. Find the latitude.',
    values: {
      limb: 'lower',
      date: '2026-06-21',
      ut: '15:20:14',
      hs: 72 + 3.4 / 60,
      ic: -1.5,
      eye: 3,
      bears: 'S',
      dr: { lat: 41, lon: -49.6 },
    },
    sheet: OCEAN,
    answer: 'Latitude 41° 12.0′ N.',
  },
];
