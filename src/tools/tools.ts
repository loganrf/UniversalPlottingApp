/** Tool ids, names, shortcuts and options (spec section 5). */
import type { PointKind } from '../core/plot';
import type { IconName } from '../ui/Icon';

/** The plot tools. One of them is active at a time. They make plot objects, or select and erase them. */
export type ToolId = 'pan' | 'pencil' | 'compass' | 'point' | 'eraser';

export const TOOLS: { id: ToolId; label: string; icon: IconName; key: string }[] = [
  { id: 'pan', label: 'Pan and select', icon: 'pan', key: 'V' },
  { id: 'pencil', label: 'Pencil', icon: 'pencil', key: 'P' },
  { id: 'compass', label: 'Compass', icon: 'compass-draw', key: 'C' },
  { id: 'point', label: 'Point and label', icon: 'position', key: 'O' },
  { id: 'eraser', label: 'Eraser', icon: 'eraser', key: 'E' },
];

/**
 * The navigation tools (instruments). They do not make plot objects. The user puts each one
 * on the sheet or takes it off, and can drag it with any plot tool.
 */
export type InstrumentId = 'plotter' | 'dividers' | 'measure';

export const INSTRUMENTS: { id: InstrumentId; label: string; icon: IconName; key: string }[] = [
  { id: 'plotter', label: 'Plotter', icon: 'plotter', key: 'R' },
  { id: 'dividers', label: 'Dividers', icon: 'dividers', key: 'D' },
  { id: 'measure', label: 'Measure', icon: 'distance', key: 'M' },
];

/** The center of the view on the sheet, and the scale. New instruments go near it. */
export interface ViewCenter {
  x: number;
  y: number;
  scale: number;
}

export type PlotMode = 'exact' | 'hand';

/** Typed values in the tool options bar. Text, so that a part-typed value stays. */
export interface ToolOptions {
  mode: PlotMode;
  course: string;
  distance: string;
  radius: string;
  time: string;
  pointKind: PointKind;
  note: string;
}

export const DEFAULT_OPTIONS: ToolOptions = {
  mode: 'exact',
  course: '',
  distance: '',
  radius: '',
  time: '',
  pointKind: 'DR',
  note: '',
};

/** The plotter on the sheet: a point on its edge and the direction of the edge. */
export interface PlotterState {
  x: number;
  y: number;
  course: number;
}

/** The measure line: the two ends. */
export interface MeasureState {
  a: { x: number; y: number };
  b: { x: number; y: number };
}

/** The dividers: the two points. */
export interface DividersState {
  a: { x: number; y: number };
  b: { x: number; y: number };
}

/** Plotter size on the sheet, in sheet units (about a 15-inch plotter on a paper sheet). */
export const PLOTTER = { length: 90, width: 16 } as const;
