/** The wizard step engine (EDU-01, EDU-02, EDU-07). */
import type { Position, SheetSetup } from '../core/geo';
import type { PlotObject } from '../core/plot';

export type FieldKind = 'position' | 'direction' | 'number' | 'signed' | 'time' | 'error' | 'choice' | 'date' | 'utc' | 'angle';

export interface WizardField {
  id: string;
  label: string;
  kind: FieldKind;
  /** Unit after the value, for example `kn`. */
  unit?: string;
  /** What to do, and why. Shown with the step (EDU-02). */
  help: string;
  /** The paper step, shown in learning mode. */
  paper?: string;
  optional?: boolean;
  choices?: { value: string; label: string }[];
  /** For 'number': the smallest value that is accepted. */
  min?: number;
  max?: number;
  /** Text to fill the field with at the start, for example a standard value. */
  default?: string;
}

export type FieldValue = Position | number | string;
export type Values = Record<string, FieldValue | undefined>;

export interface ResultLine {
  label: string;
  value: string;
}

export interface WizardResult {
  lines: ResultLine[];
  /** The work, step by step, as a navigator does it on paper. */
  work: string[];
  /** Objects to plot. None for a calculation only. */
  plot?: PlotObject[];
  plotLabel?: string;
  /** Values for the next run, for example the next DR leg. */
  next?: { label: string; values: Values };
  error?: string;
}

export interface WizardContext {
  setup: SheetSetup;
}

export interface WizardDef {
  id: string;
  title: string;
  /** Spec requirement ids, for reference. */
  refs: string;
  summary: string;
  /** Section title in the wizard list, for example PILOTING. */
  group?: string;
  fields(values: Values): WizardField[];
  compute(values: Values, ctx: WizardContext): WizardResult;
}
