/**
 * Tool behavior on the sheet (spec section 5). The hook turns sheet
 * pointer events into plot objects, and draws the objects and the tools.
 */
import { useRef, useState } from 'preact/hooks';
import { formatDirection, norm360, parseDirection, parsePositive, toSheet, type SheetPoint, type SheetSetup } from '../core/geo';
import {
  addObject,
  isValidTime,
  newId,
  removeObject,
  type CircleObject,
  type LineObject,
  type PlotObject,
  type PointObject,
  type SheetDoc,
} from '../core/plot';
import type { DrawEvent } from '../sheet/Sheet';
import {
  add,
  angleDiff,
  courseOf,
  dist,
  hitTest,
  lineAngleDiff,
  lineEnds,
  snapPoint,
  sub,
  toPosition,
  vectorOf,
} from './geometry';
import {
  PLOTTER,
  type DividersState,
  type InstrumentId,
  type MeasureState,
  type PlotterState,
  type ToolId,
  type ToolOptions,
  type ViewCenter,
} from './tools';

const SNAP_PX = 10;
const HIT_PX = 10;
const HANDLE_PX = 14;
const PLOTTER_SNAP_DEG = 3;
/** The pencil draws along the plotter edge. So a grab of the plotter body must be this far from the edge. */
const EDGE_PX = 6;
/** The size of a new instrument on the screen. */
const NEW_PX = 80;

const f = (n: number) => n.toFixed(3);

type Gesture =
  | { kind: 'line'; a: SheetPoint; b: SheetPoint; course: number; length: number }
  | { kind: 'circle'; c: SheetPoint; r: number }
  | { kind: 'measure-end'; end: 'a' | 'b' }
  | { kind: 'plotter-move'; offset: SheetPoint }
  | { kind: 'plotter-rotate' }
  | { kind: 'dividers-leg'; leg: 'a' | 'b' }
  | { kind: 'dividers-move'; last: SheetPoint }
  | { kind: 'tap' };

/** The part of an instrument under the pointer. */
type InstrumentHit = Extract<Gesture, { kind: 'measure-end' | 'plotter-rotate' | 'dividers-leg' }> | { kind: 'plotter-body' } | { kind: 'dividers-pivot' };

export interface ToolsArgs {
  tool: ToolId;
  options: ToolOptions;
  sheet: SheetDoc;
  selectedId: string | null;
  commit(next: SheetDoc): void;
  select(id: string | null): void;
  notify(message: string): void;
}

export function useTools({ tool, options, sheet, selectedId, commit, select, notify }: ToolsArgs) {
  const setup = sheet.setup;
  const objects = sheet.objects;
  const [gesture, setGesture] = useState<Gesture | null>(null);
  const [plotter, setPlotter] = useState<PlotterState | null>(null);
  const [dividers, setDividers] = useState<DividersState | null>(null);
  const [measure, setMeasure] = useState<MeasureState | null>(null);
  /** The instrument that shows its options: the last one that the user put on the sheet or moved. */
  const [focused, setFocused] = useState<InstrumentId | null>(null);
  const gestureRef = useRef<Gesture | null>(null);

  const exact = options.mode === 'exact';
  const typedCourse = parseDirection(options.course);
  const typedDistance = parsePositive(options.distance);
  const typedRadius = parsePositive(options.radius);
  const time = isValidTime(options.time) ? options.time : '';

  const set = (g: Gesture | null) => {
    gestureRef.current = g;
    setGesture(g);
  };

  const snap = (p: SheetPoint, scale: number) => (exact ? snapPoint(setup, objects, p, SNAP_PX / scale) : p);

  /** The line from a toward p, with the exact-mode rules (TL-01, TL-13). */
  function pencilLine(a: SheetPoint, p: SheetPoint, scale: number) {
    const v = sub(p, a);
    if (!exact) return { a, b: p, course: courseOf(v), length: dist(a, p) };
    let course = courseOf(v);
    if (typedCourse !== null) course = typedCourse;
    else if (plotter && dist(a, p) > 0 && lineAngleDiff(course, plotter.course) <= PLOTTER_SNAP_DEG) {
      // Transfer the plotter direction (TL-03).
      course = angleDiff(course, plotter.course) <= 90 ? plotter.course : norm360(plotter.course + 180);
    }
    const u = vectorOf(course, 1);
    let length = typedCourse !== null ? Math.max(0, v.x * u.x + v.y * u.y) : dist(a, p);
    if (typedDistance !== null) length = typedDistance;
    let b = add(a, vectorOf(course, length));
    if (typedCourse === null && typedDistance === null) {
      const s = snapPoint(setup, objects, p, SNAP_PX / scale);
      if (s !== p) {
        b = s;
        course = courseOf(sub(b, a));
        length = dist(a, b);
      }
    }
    return { a, b, course, length };
  }

  function finishLine(g: Extract<Gesture, { kind: 'line' }>, scale: number) {
    if (g.length * scale < 2) return;
    const o: LineObject = {
      id: newId(),
      type: 'line',
      time,
      source: { tool: 'pencil', mode: options.mode },
      start: toPosition(setup, g.a),
      course: g.course,
      distance: g.length,
      below: `C ${formatDirection(g.course).slice(0, 3)}`,
    };
    commit(addObject(sheet, o));
    select(o.id);
    if (!exact && (typedCourse !== null || typedDistance !== null)) {
      // TL-13: in hand mode, show the error against the typed values.
      const parts: string[] = [];
      if (typedCourse !== null) {
        parts.push(
          `Your line is ${formatDirection(g.course)}. The typed course is ${formatDirection(typedCourse)}. The error is ${angleDiff(g.course, typedCourse).toFixed(1)}°.`,
        );
      }
      if (typedDistance !== null) {
        parts.push(
          `Your line is ${g.length.toFixed(1)} nm. The typed distance is ${typedDistance.toFixed(1)} nm. The error is ${Math.abs(g.length - typedDistance).toFixed(1)} nm.`,
        );
      }
      notify(parts.join(' '));
    }
  }

  /** The instrument part under p, if there is one (TL-03, TL-04). */
  function instrumentHit(p: SheetPoint, scale: number): InstrumentHit | null {
    if (measure && dist(p, measure.b) * scale <= HANDLE_PX) return { kind: 'measure-end', end: 'b' };
    if (measure && dist(p, measure.a) * scale <= HANDLE_PX) return { kind: 'measure-end', end: 'a' };
    if (dividers && dist(p, dividers.a) * scale <= HANDLE_PX) return { kind: 'dividers-leg', leg: 'a' };
    if (dividers && dist(p, dividers.b) * scale <= HANDLE_PX) return { kind: 'dividers-leg', leg: 'b' };
    if (dividers && dist(p, dividersApex(dividers, scale)) * scale <= HANDLE_PX) return { kind: 'dividers-pivot' };
    if (!plotter) return null;
    const P = { x: plotter.x, y: plotter.y };
    const u = vectorOf(plotter.course, 1);
    const n = vectorOf(plotter.course + 90, 1);
    const half = PLOTTER.length / 2;
    if (dist(p, add(P, vectorOf(plotter.course, half))) * scale <= HANDLE_PX) return { kind: 'plotter-rotate' };
    if (dist(p, add(P, vectorOf(plotter.course, -half))) * scale <= HANDLE_PX) return { kind: 'plotter-rotate' };
    const d = sub(p, P);
    const t = d.x * u.x + d.y * u.y;
    const s = d.x * n.x + d.y * n.y;
    const edge = Math.min(EDGE_PX / scale, PLOTTER.width * 0.4);
    return Math.abs(t) <= half && s >= edge && s <= PLOTTER.width ? { kind: 'plotter-body' } : null;
  }

  function onDraw(e: DrawEvent) {
    const { p, scale } = e;
    const g = gestureRef.current;
    if (e.phase === 'cancel') {
      set(null);
      return;
    }
    if (e.phase === 'down') {
      // An instrument on the sheet moves with any tool, as on paper.
      const hit = instrumentHit(p, scale);
      if (hit) {
        switch (hit.kind) {
          case 'measure-end':
            setFocused('measure');
            set(hit);
            return;
          case 'dividers-leg':
            setFocused('dividers');
            set(hit);
            return;
          case 'dividers-pivot':
            setFocused('dividers');
            set({ kind: 'dividers-move', last: p });
            return;
          case 'plotter-rotate':
            setFocused('plotter');
            set(hit);
            return;
          case 'plotter-body':
            setFocused('plotter');
            set({ kind: 'plotter-move', offset: sub({ x: plotter!.x, y: plotter!.y }, p) });
            return;
        }
      }
      switch (tool) {
        case 'pencil': {
          const a = snap(p, scale);
          set({ kind: 'line', ...pencilLine(a, a, scale) });
          return;
        }
        case 'compass': {
          const c = snap(p, scale);
          set({ kind: 'circle', c, r: exact && typedRadius !== null ? typedRadius : 0 });
          return;
        }
        default:
          set({ kind: 'tap' });
          return;
      }
    }

    if (!g) return;

    if (e.phase === 'move') {
      switch (g.kind) {
        case 'line':
          set({ kind: 'line', ...pencilLine(g.a, p, scale) });
          return;
        case 'circle':
          if (!(exact && typedRadius !== null)) set({ ...g, r: dist(g.c, snap(p, scale)) });
          return;
        case 'measure-end':
          if (measure) setMeasure({ ...measure, [g.end]: snap(p, scale) });
          return;
        case 'plotter-move':
          if (plotter) setPlotter({ ...plotter, ...add(p, g.offset) });
          return;
        case 'plotter-rotate':
          if (plotter) {
            const c = courseOf(sub(p, { x: plotter.x, y: plotter.y }));
            // Keep the edge direction; the far end can point either way.
            setPlotter({ ...plotter, course: angleDiff(c, plotter.course) <= 90 ? c : norm360(c + 180) });
          }
          return;
        case 'dividers-leg':
          if (dividers) setDividers({ ...dividers, [g.leg]: snap(p, scale) });
          return;
        case 'dividers-move':
          if (dividers) {
            const d = sub(p, g.last);
            setDividers({ a: add(dividers.a, d), b: add(dividers.b, d) });
            set({ kind: 'dividers-move', last: p });
          }
          return;
        default:
          return;
      }
    }

    // phase === 'up'
    set(null);
    switch (g.kind) {
      case 'line':
        finishLine({ kind: 'line', ...pencilLine(g.a, p, scale) }, scale);
        return;
      case 'circle': {
        const r = exact && typedRadius !== null ? typedRadius : dist(g.c, snap(p, scale));
        if (r * scale < 2) return;
        const o: CircleObject = {
          id: newId(),
          type: 'circle',
          time,
          source: { tool: 'compass', mode: options.mode },
          center: toPosition(setup, g.c),
          radius: r,
        };
        commit(addObject(sheet, o));
        select(o.id);
        return;
      }
      case 'tap': {
        if (tool === 'point') {
          const at = snap(p, scale);
          const o: PointObject = {
            id: newId(),
            type: 'point',
            time,
            source: { tool: 'point', mode: options.mode },
            kind: options.pointKind,
            pos: toPosition(setup, at),
            note: options.note.trim(),
          };
          commit(addObject(sheet, o));
          select(o.id);
        } else if (tool === 'eraser') {
          const hit = hitTest(setup, objects, p, HIT_PX / scale);
          if (hit) {
            commit(removeObject(sheet, hit.id));
            if (hit.id === selectedId) select(null);
          }
        }
        return;
      }
      default:
        return;
    }
  }

  function onTap(p: SheetPoint, scale: number) {
    const hit = hitTest(setup, objects, p, HIT_PX / scale);
    select(hit ? hit.id : null);
  }

  /** Pointer down at p grabs an instrument. Then the sheet must not pan. */
  function grabs(p: SheetPoint, scale: number) {
    return instrumentHit(p, scale) !== null;
  }

  function isOn(id: InstrumentId) {
    return (id === 'plotter' ? plotter : id === 'dividers' ? dividers : measure) !== null;
  }

  /** Put an instrument on the sheet near the view center, or take it off the sheet. */
  function toggle(id: InstrumentId, at: ViewCenter) {
    const k = NEW_PX / at.scale;
    if (isOn(id)) {
      if (id === 'plotter') setPlotter(null);
      else if (id === 'dividers') setDividers(null);
      else setMeasure(null);
      const others = (['plotter', 'dividers', 'measure'] as const).filter((x) => x !== id && isOn(x));
      setFocused(others[others.length - 1] ?? null);
      return;
    }
    if (id === 'plotter') setPlotter({ x: at.x - k * 0.75, y: at.y, course: 0 });
    else if (id === 'dividers') setDividers({ a: { x: at.x + k * 0.25, y: at.y + k / 2 }, b: { x: at.x + k * 1.25, y: at.y + k / 2 } });
    else setMeasure({ a: { x: at.x + k * 0.25, y: at.y - k * 0.75 }, b: { x: at.x + k * 1.25, y: at.y - k * 0.75 } });
    setFocused(id);
  }

  /** Turn the plotter to a typed direction (TL-03). */
  function setPlotterCourse(course: number) {
    if (plotter) setPlotter({ ...plotter, course: norm360(course) });
  }

  /** Open the dividers to a typed spread. Leg a stays (TL-04). */
  function setDividersSpread(nm: number) {
    if (!dividers) return;
    const v = sub(dividers.b, dividers.a);
    const course = dist(dividers.a, dividers.b) > 0 ? courseOf(v) : 90;
    setDividers({ a: dividers.a, b: add(dividers.a, vectorOf(course, nm)) });
  }

  /** Step the dividers along their line by one spread (TL-04). */
  function stepDividers() {
    if (!dividers) return;
    const d = sub(dividers.b, dividers.a);
    setDividers({ a: dividers.b, b: add(dividers.b, d) });
  }

  /** Put the plotter center on the rose center, to read a direction on the rose (TL-03). */
  function plotterToRose() {
    if (plotter) setPlotter({ ...plotter, x: 0, y: 0 });
  }

  function renderOverlay(scale: number) {
    return (
      <g class="plot-layer">
        {objects.map((o) => (
          <PlotObjectView key={o.id} o={o} setup={setup} scale={scale} selected={o.id === selectedId} />
        ))}
        {gesture?.kind === 'line' && (
          <g class="tool-preview">
            <path class="plot-line is-preview" d={`M${f(gesture.a.x)} ${f(-gesture.a.y)}L${f(gesture.b.x)} ${f(-gesture.b.y)}`} />
            <ToolLabel at={gesture.b} scale={scale} text={`${formatDirection(gesture.course)}  ${gesture.length.toFixed(1)} nm`} />
          </g>
        )}
        {gesture?.kind === 'circle' && gesture.r > 0 && (
          <g class="tool-preview">
            <circle class="plot-line is-preview" cx={gesture.c.x} cy={-gesture.c.y} r={gesture.r} />
            <ToolLabel at={gesture.c} scale={scale} text={`R ${gesture.r.toFixed(1)} nm`} />
          </g>
        )}
        {measure && <MeasureView m={measure} scale={scale} />}
        {plotter && <PlotterView plotter={plotter} scale={scale} />}
        {dividers && <DividersView d={dividers} scale={scale} />}
      </g>
    );
  }

  return {
    onDraw,
    onTap,
    grabs,
    renderOverlay,
    plotter,
    dividers,
    measure,
    focused,
    isOn,
    toggle,
    setPlotterCourse,
    setDividersSpread,
    stepDividers,
    plotterToRose,
  };
}

function ToolLabel({ at, scale, text }: { at: SheetPoint; scale: number; text: string }) {
  return (
    <text class="tool-label" x={at.x + 10 / scale} y={-at.y - 10 / scale} style={{ fontSize: `${12 / scale}px` }}>
      {text}
    </text>
  );
}

function MeasureView({ m, scale }: { m: MeasureState; scale: number }) {
  const v = sub(m.b, m.a);
  const d = dist(m.a, m.b);
  return (
    <g class="tool-measure" data-testid="measure">
      <path class="tool-line" d={`M${f(m.a.x)} ${f(-m.a.y)}L${f(m.b.x)} ${f(-m.b.y)}`} />
      <circle class="tool-handle" cx={m.a.x} cy={-m.a.y} r={5 / scale} />
      <circle class="tool-handle" cx={m.b.x} cy={-m.b.y} r={5 / scale} />
      {d > 0 && <ToolLabel at={m.b} scale={scale} text={`${formatDirection(courseOf(v))}  ${d.toFixed(1)} nm`} />}
    </g>
  );
}

function PlotterView({ plotter, scale }: { plotter: PlotterState; scale: number }) {
  const P = { x: plotter.x, y: plotter.y };
  const half = PLOTTER.length / 2;
  const e1 = add(P, vectorOf(plotter.course, -half));
  const e2 = add(P, vectorOf(plotter.course, half));
  const n = vectorOf(plotter.course + 90, PLOTTER.width);
  const e3 = add(e2, n);
  const e4 = add(e1, n);
  const pts = [e1, e2, e3, e4].map((q) => `${f(q.x)},${f(-q.y)}`).join(' ');
  const ticks: string[] = [];
  for (let i = -Math.floor(half); i <= half; i += 5) {
    const a = add(P, vectorOf(plotter.course, i));
    const b = add(a, vectorOf(plotter.course + 90, i % 10 === 0 ? 2.4 : 1.4));
    ticks.push(`M${f(a.x)} ${f(-a.y)}L${f(b.x)} ${f(-b.y)}`);
  }
  const mid = add(P, vectorOf(plotter.course + 90, PLOTTER.width / 2));
  return (
    <g class="tool-plotter" data-testid="plotter">
      <polygon class="tool-body" points={pts} />
      <path class="tool-line" d={`M${f(e1.x)} ${f(-e1.y)}L${f(e2.x)} ${f(-e2.y)}`} />
      <path class="tool-tick" d={ticks.join('')} />
      <circle class="tool-handle" cx={e1.x} cy={-e1.y} r={6 / scale} />
      <circle class="tool-handle" cx={e2.x} cy={-e2.y} r={6 / scale} />
      <circle class="tool-pivot" cx={P.x} cy={-P.y} r={3 / scale} />
      <text
        class="tool-label"
        x={mid.x}
        y={-mid.y}
        text-anchor="middle"
        dominant-baseline="middle"
        style={{ fontSize: `${12 / scale}px` }}
      >
        {`${formatDirection(plotter.course)} / ${formatDirection(plotter.course + 180)}`}
      </text>
    </g>
  );
}

/** The hinge of the dividers, which the user drags to move them. */
function dividersApex(d: DividersState, scale: number): SheetPoint {
  const v = sub(d.b, d.a);
  const spread = dist(d.a, d.b);
  const mid = add(d.a, { x: v.x / 2, y: v.y / 2 });
  return spread > 0 ? add(mid, vectorOf(courseOf(v) - 90, Math.max(spread * 0.9, 30 / scale))) : mid;
}

function DividersView({ d, scale }: { d: DividersState; scale: number }) {
  const spread = dist(d.a, d.b);
  const apex = dividersApex(d, scale);
  return (
    <g class="tool-dividers" data-testid="dividers">
      <path class="tool-line" d={`M${f(d.a.x)} ${f(-d.a.y)}L${f(apex.x)} ${f(-apex.y)}L${f(d.b.x)} ${f(-d.b.y)}`} />
      <circle class="tool-handle" cx={d.a.x} cy={-d.a.y} r={5 / scale} />
      <circle class="tool-handle" cx={d.b.x} cy={-d.b.y} r={5 / scale} />
      <circle class="tool-pivot" cx={apex.x} cy={-apex.y} r={5 / scale} />
      <ToolLabel at={apex} scale={scale} text={`${spread.toFixed(1)} nm`} />
    </g>
  );
}

/** One plot object with its symbol and labels (TL-06, TL-10). */
export function PlotObjectView(props: { o: PlotObject; setup: SheetSetup; scale: number; selected: boolean }) {
  const { o, setup, scale, selected } = props;
  const cls = `plot-obj${selected ? ' is-selected' : ''}`;
  const fs = 12 / scale;
  switch (o.type) {
    case 'line': {
      const { a, b } = lineEnds(setup, o);
      const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      // Keep the labels upright: turn the text by the line angle, between −90° and 90°.
      let angle = o.course - 90;
      if (angle > 90) angle -= 180;
      if (angle < -90) angle += 180;
      const off = 5 / scale;
      return (
        <g class={cls} data-id={o.id}>
          <path
            class={`plot-line${o.style === 'construction' ? ' is-construction' : ''}`}
            d={`M${f(a.x)} ${f(-a.y)}L${f(b.x)} ${f(-b.y)}`}
            style={o.style === 'construction' ? { strokeDasharray: `${f(6 / scale)} ${f(4 / scale)}` } : undefined}
          />
          <g transform={`translate(${f(m.x)} ${f(-m.y)}) rotate(${f(angle)})`}>
            {o.time && (
              <text class="plot-text" y={-off} text-anchor="middle" style={{ fontSize: `${fs}px` }}>
                {o.time}
              </text>
            )}
            {o.below && (
              <text class="plot-text" y={off + fs * 0.8} text-anchor="middle" style={{ fontSize: `${fs}px` }}>
                {o.below}
              </text>
            )}
          </g>
        </g>
      );
    }
    case 'circle': {
      const c = toSheet(setup, o.center.lat, o.center.lon);
      return (
        <g class={cls} data-id={o.id}>
          <circle class="plot-line" cx={c.x} cy={-c.y} r={o.radius} />
          <circle class="plot-dot" cx={c.x} cy={-c.y} r={1.5 / scale} />
          {o.time && (
            <text class="plot-text" x={c.x + o.radius + 4 / scale} y={-c.y} style={{ fontSize: `${fs}px` }}>
              {o.time}
            </text>
          )}
        </g>
      );
    }
    case 'point': {
      const c = toSheet(setup, o.pos.lat, o.pos.lon);
      const r = 7 / scale;
      const x = c.x;
      const y = -c.y;
      let symbol;
      switch (o.kind) {
        case 'DR':
          symbol = <path class="plot-line" d={`M${f(x - r)} ${f(y)}A${f(r)} ${f(r)} 0 0 1 ${f(x + r)} ${f(y)}Z`} />;
          break;
        case 'EP':
          symbol = <rect class="plot-line" x={x - r} y={y - r} width={2 * r} height={2 * r} />;
          break;
        case 'FIX':
          symbol = <circle class="plot-line" cx={x} cy={y} r={r} />;
          break;
        case 'AP':
          symbol = null;
          break;
        case 'MARK':
          symbol = <path class="plot-line" d={`M${f(x - r)} ${f(y)}L${f(x + r)} ${f(y)}M${f(x)} ${f(y - r)}L${f(x)} ${f(y + r)}`} />;
          break;
      }
      const label = [o.time, o.kind === 'MARK' ? '' : o.kind === 'FIX' ? 'Fix' : o.kind, o.note].filter(Boolean).join(' ');
      return (
        <g class={cls} data-id={o.id}>
          {symbol}
          <circle class="plot-dot" cx={x} cy={y} r={(o.kind === 'AP' ? 3 : 1.5) / scale} />
          {label && (
            <text class="plot-text" x={x + r + 4 / scale} y={y - r} style={{ fontSize: `${fs}px` }}>
              {label}
            </text>
          )}
        </g>
      );
    }
  }
}
