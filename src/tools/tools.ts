/** Tool ids, names, shortcuts and options (spec section 5). */
import type { PointKind } from '../core/plot';
import type { IconName } from '../ui/Icon';

export type ToolId = 'pan' | 'pencil' | 'eraser' | 'plotter' | 'dividers' | 'compass' | 'point' | 'measure';

export const TOOLS: { id: ToolId; label: string; icon: IconName; key: string }[] = [
  { id: 'pan', label: 'Pan and select', icon: 'pan', key: 'V' },
  { id: 'pencil', label: 'Pencil', icon: 'pencil', key: 'P' },
  { id: 'eraser', label: 'Eraser', icon: 'eraser', key: 'E' },
  { id: 'plotter', label: 'Plotter', icon: 'plotter', key: 'R' },
  { id: 'dividers', label: 'Dividers', icon: 'dividers', key: 'D' },
  { id: 'compass', label: 'Compass', icon: 'compass-draw', key: 'C' },
  { id: 'point', label: 'Point and label', icon: 'position', key: 'O' },
  { id: 'measure', label: 'Measure', icon: 'distance', key: 'M' },
];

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

/** The dividers: the two points. */
export interface DividersState {
  a: { x: number; y: number };
  b: { x: number; y: number };
}

/** Plotter size on the sheet, in sheet units (about a 15-inch plotter on a paper sheet). */
export const PLOTTER = { length: 90, width: 16 } as const;
