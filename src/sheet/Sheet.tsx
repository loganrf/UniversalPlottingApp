/**
 * The interactive sheet: SVG rendering, pan and zoom, and the pointer
 * position (PLT-20, PLT-22, PLT-23).
 */
import { useCallback, useEffect, useImperativeHandle, useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { forwardRef } from 'preact/compat';
import { fromSheet, type SheetPoint, type SheetSetup } from '../core/geo';
import { SheetArt } from './SheetArt';
import {
  clampViewport,
  fitViewport,
  panBy,
  screenToSheet,
  viewBox,
  zoomAt,
  type ScreenSize,
  type Viewport,
} from './viewport';

export interface SheetHandle {
  zoomIn(): void;
  zoomOut(): void;
  fit(): void;
  /** The sheet point at the center of the view, and the scale. */
  center(): { x: number; y: number; scale: number };
}

export interface DrawEvent {
  phase: 'down' | 'move' | 'up' | 'cancel';
  /** Pointer position in sheet units. */
  p: SheetPoint;
  /** Screen pixels for one sheet unit. */
  scale: number;
}

export interface SheetProps {
  setup: SheetSetup;
  showConstruction: boolean;
  onPointerPosition(pos: { lat: number; lon: number } | null): void;
  onScaleChange?(scale: number): void;
  /** True when a drawing tool is active. Then a mouse, a stylus or one finger draws (UI-01). */
  drawing?: boolean;
  /** True when one finger pans also with a drawing tool. Then only a mouse or a stylus draws. */
  fingerPans?: boolean;
  onDraw?(e: DrawEvent): void;
  /** True when a pointer down at p grabs a tool on the sheet. Then the pointer drags the tool, also with no drawing tool. */
  grabs?(p: SheetPoint, scale: number): boolean;
  /** A tap or click with no drag, when no tool draws. */
  onTap?(p: SheetPoint, scale: number): void;
  /** SVG content on top of the sheet: plot objects and tools. */
  renderOverlay?(scale: number): ComponentChildren;
}

const TAP_SLOP_PX = 6;

const ZOOM_STEP = 1.5;
const KEY_PAN_PX = 60;

export const Sheet = forwardRef<SheetHandle, SheetProps>(function Sheet(
  { setup, showConstruction, onPointerPosition, onScaleChange, drawing, fingerPans, onDraw, grabs, onTap, renderOverlay },
  ref,
) {
  const drawPointer = useRef<number | null>(null);
  const tapStart = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<ScreenSize>({ width: 800, height: 600 });
  const [view, setView] = useState<Viewport>(() => fitViewport({ width: 800, height: 600 }));
  const viewRef = useRef(view);
  viewRef.current = view;
  const sizeRef = useRef(size);
  const fittedRef = useRef(true);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ dist: number } | null>(null);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      const next = { width: Math.max(1, r.width), height: Math.max(1, r.height) };
      sizeRef.current = next;
      setSize(next);
      setView((v) => (fittedRef.current ? fitViewport(next) : clampViewport(v, next)));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => onScaleChange?.(view.scale), [view.scale, onScaleChange]);

  const update = useCallback((fn: (v: Viewport, s: ScreenSize) => Viewport, fitted = false) => {
    fittedRef.current = fitted;
    setView((v) => fn(v, sizeRef.current));
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      zoomIn: () => update((v, s) => zoomAt(v, s, ZOOM_STEP, s.width / 2, s.height / 2)),
      zoomOut: () => update((v, s) => zoomAt(v, s, 1 / ZOOM_STEP, s.width / 2, s.height / 2)),
      fit: () => update((_v, s) => fitViewport(s), true),
      center: () => ({ x: viewRef.current.cx, y: viewRef.current.cy, scale: viewRef.current.scale }),
    }),
    [update],
  );

  const local = (e: PointerEvent | WheelEvent): { x: number; y: number } => {
    const r = hostRef.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const reportPosition = (p: { x: number; y: number }) => {
    const sp = screenToSheet(view, size, p.x, p.y);
    onPointerPosition(fromSheet(setup, sp));
  };

  const draw = (phase: DrawEvent['phase'], p: { x: number; y: number }) =>
    onDraw?.({ phase, p: screenToSheet(view, size, p.x, p.y), scale: view.scale });

  const onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    const p = local(e);
    reportPosition(p);
    const grab = pointers.current.size === 0 && !!grabs?.(screenToSheet(view, size, p.x, p.y), view.scale);
    const canDraw = grab || (drawing && (e.pointerType !== 'touch' || !fingerPans));
    if (canDraw && pointers.current.size === 0 && drawPointer.current === null) {
      drawPointer.current = e.pointerId;
      draw('down', p);
      return;
    }
    if (drawPointer.current !== null) {
      // A second finger: stop the drawing and pan or zoom.
      draw('cancel', p);
      drawPointer.current = null;
    }
    pointers.current.set(e.pointerId, p);
    tapStart.current = pointers.current.size === 1 ? { id: e.pointerId, x: p.x, y: p.y, moved: false } : null;
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = { dist: Math.hypot(a!.x - b!.x, a!.y - b!.y) };
    }
  };

  const onPointerMove = (e: PointerEvent) => {
    const p = local(e);
    reportPosition(p);
    if (drawPointer.current === e.pointerId) {
      draw('move', p);
      return;
    }
    const t = tapStart.current;
    if (t && t.id === e.pointerId && Math.hypot(p.x - t.x, p.y - t.y) > TAP_SLOP_PX) t.moved = true;
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    pointers.current.set(e.pointerId, p);
    if (pointers.current.size === 2 && pinch.current) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a!.x - b!.x, a!.y - b!.y);
      const mid = { x: (a!.x + b!.x) / 2, y: (a!.y + b!.y) / 2 };
      const factor = dist / (pinch.current.dist || dist);
      pinch.current.dist = dist;
      update((v, s) => panBy(zoomAt(v, s, factor, mid.x, mid.y), s, (p.x - prev.x) / 2, (p.y - prev.y) / 2));
    } else if (pointers.current.size === 1) {
      update((v, s) => panBy(v, s, p.x - prev.x, p.y - prev.y));
    }
  };

  const onPointerUp = (e: PointerEvent) => {
    if (drawPointer.current === e.pointerId) {
      draw(e.type === 'pointercancel' ? 'cancel' : 'up', local(e));
      drawPointer.current = null;
      return;
    }
    const t = tapStart.current;
    if (t && t.id === e.pointerId && !t.moved && e.type === 'pointerup' && pointers.current.size === 1) {
      const p = local(e);
      onTap?.(screenToSheet(view, size, p.x, p.y), view.scale);
    }
    tapStart.current = null;
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
  };

  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    const p = local(e);
    const factor = Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0015));
    update((v, s) => zoomAt(v, s, factor, p.x, p.y));
  };

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  });

  const onKeyDown = (e: KeyboardEvent) => {
    const k = e.key;
    if (k === '+' || k === '=') update((v, s) => zoomAt(v, s, ZOOM_STEP, s.width / 2, s.height / 2));
    else if (k === '-' || k === '_') update((v, s) => zoomAt(v, s, 1 / ZOOM_STEP, s.width / 2, s.height / 2));
    else if (k === '0') update((_v, s) => fitViewport(s), true);
    else if (k === 'ArrowLeft') update((v, s) => panBy(v, s, KEY_PAN_PX, 0));
    else if (k === 'ArrowRight') update((v, s) => panBy(v, s, -KEY_PAN_PX, 0));
    else if (k === 'ArrowUp') update((v, s) => panBy(v, s, 0, KEY_PAN_PX));
    else if (k === 'ArrowDown') update((v, s) => panBy(v, s, 0, -KEY_PAN_PX));
    else return;
    e.preventDefault();
  };

  return (
    <div
      ref={hostRef}
      class={`sheet-host${drawing ? ' is-drawing' : ''}`}
      tabIndex={0}
      role="application"
      aria-roledescription="plotting sheet"
      aria-label="Plotting sheet. Arrow keys pan. Plus and minus zoom. Zero fits the sheet."
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onPointerLeave={(e) => {
        // Keep the last touch or stylus position. Clear it when the mouse leaves.
        if (e.pointerType === 'mouse' && !pointers.current.has(e.pointerId) && drawPointer.current === null)
          onPointerPosition(null);
      }}
      onKeyDown={onKeyDown}
    >
      <svg
        class="sheet-svg"
        width={size.width}
        height={size.height}
        viewBox={viewBox(view, size)}
        data-testid="sheet"
      >
        <SheetArt setup={setup} showConstruction={showConstruction} />
        {renderOverlay?.(view.scale)}
      </svg>
    </div>
  );
});
