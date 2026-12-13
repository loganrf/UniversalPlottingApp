/**
 * The interactive sheet: SVG rendering, pan and zoom, and the pointer
 * position (PLT-20, PLT-22, PLT-23).
 */
import { useCallback, useEffect, useImperativeHandle, useRef, useState } from 'preact/hooks';
import { forwardRef } from 'preact/compat';
import { fromSheet, type SheetSetup } from '../core/geo';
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
}

export interface SheetProps {
  setup: SheetSetup;
  showConstruction: boolean;
  onPointerPosition(pos: { lat: number; lon: number } | null): void;
  onScaleChange?(scale: number): void;
}

const ZOOM_STEP = 1.5;
const KEY_PAN_PX = 60;

export const Sheet = forwardRef<SheetHandle, SheetProps>(function Sheet(
  { setup, showConstruction, onPointerPosition, onScaleChange },
  ref,
) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<ScreenSize>({ width: 800, height: 600 });
  const [view, setView] = useState<Viewport>(() => fitViewport({ width: 800, height: 600 }));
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

  const onPointerDown = (e: PointerEvent) => {
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    const p = local(e);
    pointers.current.set(e.pointerId, p);
    reportPosition(p);
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = { dist: Math.hypot(a!.x - b!.x, a!.y - b!.y) };
    }
  };

  const onPointerMove = (e: PointerEvent) => {
    const p = local(e);
    reportPosition(p);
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
      class="sheet-host"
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
        if (e.pointerType === 'mouse' && !pointers.current.has(e.pointerId)) onPointerPosition(null);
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
      </svg>
    </div>
  );
});
