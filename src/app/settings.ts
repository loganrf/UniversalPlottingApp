/**
 * User settings, kept in localStorage. Voyage data is in IndexedDB
 * (src/storage). `sheet` is the setup for a new voyage only.
 */
import type { AngleFormat, SheetSetup } from '../core/geo';

/**
 * Theme choices (DES-11). Helm (red night) is permitted in this app as an
 * exception to the design system rule (spec Q1, decided by the owner).
 * To remove it, take 'helm' out of THEME_CHOICES.
 */
export type ThemeChoice = 'system' | 'paper' | 'night' | 'helm';
export const THEME_CHOICES: { value: ThemeChoice; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'paper', label: 'Paper' },
  { value: 'night', label: 'Night' },
  { value: 'helm', label: 'Helm' },
];

export interface Settings {
  theme: ThemeChoice;
  angleFormat: AngleFormat;
  sheet: SheetSetup;
  showConstruction: boolean;
  /**
   * UI-01: with a drawing tool, a mouse, a stylus and a finger draw. When true,
   * a finger pans and only a mouse or a stylus draws. Two fingers always pan and zoom.
   * Version 1.0.1 and earlier kept `fingerDraws` (default false). It is not read,
   * so that a finger draws on a phone with no stylus.
   */
  fingerPans: boolean;
  /** EDU-02: show the paper method with each step. */
  learning: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  angleFormat: 'dm',
  sheet: { midLat: 47, centralLon: -122 },
  showConstruction: false,
  fingerPans: false,
  learning: true,
};

const KEY = 'ups.settings.v1';

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const s = JSON.parse(raw) as Partial<Settings>;
    return { ...DEFAULT_SETTINGS, ...s, sheet: { ...DEFAULT_SETTINGS.sheet, ...s.sheet } };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(s: Settings): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
    return true;
  } catch {
    return false;
  }
}

export function resolveTheme(choice: ThemeChoice, systemDark: boolean): 'paper' | 'night' | 'helm' {
  if (choice === 'system') return systemDark ? 'night' : 'paper';
  return choice;
}
