/**
 * The printed parts of the universal plotting sheet (spec 4.1 to 4.3).
 * All coordinates are sheet units (nm). SVG y = −(sheet y).
 */
import { memo } from 'preact/compat';
import {
  SHEET_LAYOUT,
  constructionPoints,
  formatDegreeLabel,
  meridians,
  obliqueRowHeight,
  parallels,
  type SheetSetup,
} from '../core/geo';

const { halfWidth: HW, halfHeight: HH, roseRadius: R } = SHEET_LAYOUT;
const f = (n: number): string => n.toFixed(3).replace(/\.?0+$/, '');

function roseTicks(): { minor: string; major: string } {
  let minor = '';
  let major = '';
  for (let a = 0; a < 360; a++) {
    const len = a % 10 === 0 ? 3.2 : a % 5 === 0 ? 2 : 1.1;
    const t = (a * Math.PI) / 180;
    const sx = Math.sin(t);
    const cy = Math.cos(t);
    const seg = `M${f(R * sx)} ${f(-R * cy)}L${f((R - len) * sx)} ${f(-(R - len) * cy)}`;
    if (a % 5 === 0) major += seg;
    else minor += seg;
  }
  return { minor, major };
}

const ROSE = roseTicks();

const ROSE_LABELS = Array.from({ length: 36 }, (_, i) => {
  const a = i * 10;
  const t = (a * Math.PI) / 180;
  const r = R + 2.6;
  return { a, x: r * Math.sin(t), y: -r * Math.cos(t) };
});

/** Latitude scale along the central meridian, one tick for each minute (PLT-05). */
function latitudeScale(): { minor: string; major: string } {
  let minor = '';
  let major = '';
  for (let m = -HH; m <= HH; m++) {
    if (m % 60 === 0) continue;
    const len = m % 10 === 0 ? 2.4 : m % 5 === 0 ? 1.6 : 0.9;
    const seg = `M${f(-len)} ${f(-m)}L${f(len)} ${f(-m)}`;
    if (m % 5 === 0) major += seg;
    else minor += seg;
  }
  return { minor, major };
}

const LAT_SCALE = latitudeScale();

function ObliqueScale({ midLat }: { midLat: number }) {
  const { x, y, width, height } = SHEET_LAYOUT.obliqueScale;
  const apex = { x, y: y + height };
  const lines: string[] = [];
  const baseTicks: string[] = [];
  for (let m = 0; m <= width; m++) {
    const len = m % 10 === 0 ? 2 : m % 5 === 0 ? 1.4 : 0.8;
    baseTicks.push(`M${f(x + m)} ${f(-y)}L${f(x + m)} ${f(-y + len)}`);
    if (m % 10 === 0 && m > 0) lines.push(`M${f(x + m)} ${f(-y)}L${f(apex.x)} ${f(-apex.y)}`);
  }
  const rows = [20, 30, 40, 50, 60, 70, 80].map((lat) => {
    const h = obliqueRowHeight(lat);
    return { lat, y: y + h, w: width * (1 - h / height) };
  });
  const absLat = Math.min(Math.abs(midLat), SHEET_LAYOUT.maxMidLat);
  const hm = obliqueRowHeight(absLat);
  const wm = width * (1 - hm / height);
  const rowTicks: string[] = [];
  for (let m = 0; m <= 60; m++) {
    const xm = x + (wm * m) / 60;
    const len = m % 10 === 0 ? 1.6 : m % 5 === 0 ? 1.1 : 0.6;
    rowTicks.push(`M${f(xm)} ${f(-(y + hm))}L${f(xm)} ${f(-(y + hm) - len)}`);
  }
  return (
    <g class="oblique-scale" aria-hidden="true">
      <path class="sheet-line hair" d={`M${f(x)} ${f(-y)}L${f(x + width)} ${f(-y)}M${f(x)} ${f(-y)}L${f(apex.x)} ${f(-apex.y)}`} />
      <path class="sheet-line hair" d={baseTicks.join('')} />
      <path class="sheet-line-muted hair" d={lines.join('')} />
      {rows.map((r) => (
        <g key={r.lat}>
          <path class="sheet-line-muted hair" d={`M${f(x)} ${f(-r.y)}L${f(x + r.w)} ${f(-r.y)}`} />
          <text class="sheet-text small" x={x - 0.8} y={-r.y} text-anchor="end" dominant-baseline="middle">
            {r.lat}°
          </text>
        </g>
      ))}
      <path class="sheet-ink mid" d={`M${f(x)} ${f(-(y + hm))}L${f(x + wm)} ${f(-(y + hm))}`} />
      <path class="sheet-ink hair" d={rowTicks.join('')} />
      {[0, 10, 20, 30, 40, 50, 60].map((m) => (
        <text key={m} class="sheet-text small" x={x + m} y={-y + 4.2} text-anchor="middle">
          {m}′
        </text>
      ))}
      <text class="sheet-text small" x={x + width / 2} y={-y + 7.6} text-anchor="middle">
        LONGITUDE SCALE · MINUTES
      </text>
    </g>
  );
}

export interface SheetArtProps {
  setup: SheetSetup;
  showConstruction: boolean;
}

function SheetArtImpl({ setup, showConstruction }: SheetArtProps) {
  const mers = meridians(setup);
  const pars = parallels(setup);
  const con = constructionPoints(setup);
  return (
    <g class="sheet-art">
      <rect class="sheet-ground" x={-HW} y={-HH} width={HW * 2} height={HH * 2} />
      <g aria-hidden="true">
        {pars.map((p) => (
          <g key={p.offset}>
            <path class={`sheet-line ${p.offset === 0 ? 'mid' : 'fine'}`} d={`M${-HW} ${f(-p.y)}L${HW} ${f(-p.y)}`} />
            <text class="sheet-text" x={-HW + 1} y={-p.y - 1}>
              {formatDegreeLabel(p.lat, 'lat')}
            </text>
            <text class="sheet-text" x={HW - 1} y={-p.y - 1} text-anchor="end">
              {formatDegreeLabel(p.lat, 'lat')}
            </text>
          </g>
        ))}
        {mers.map((m) => (
          <g key={m.offset}>
            <path class={`sheet-line ${m.offset === 0 ? 'mid' : 'fine'}`} d={`M${f(m.x)} ${-HH}L${f(m.x)} ${HH}`} />
            <text class="sheet-text" x={m.x + 1} y={-HH + 3.6}>
              {formatDegreeLabel(m.lon, 'lon')}
            </text>
          </g>
        ))}
        <circle class="sheet-line fine" cx={0} cy={0} r={R} fill="none" />
        <path class="sheet-line-muted hair" d={ROSE.minor} />
        <path class="sheet-line hair" d={ROSE.major} />
        {ROSE_LABELS.map((l) => (
          <text
            key={l.a}
            class="sheet-text small"
            x={l.x}
            y={l.y}
            text-anchor="middle"
            dominant-baseline="middle"
            transform={`rotate(${l.a} ${f(l.x)} ${f(l.y)})`}
          >
            {String(l.a).padStart(3, '0')}
          </text>
        ))}
        <path class="sheet-line-muted hair" d={LAT_SCALE.minor} />
        <path class="sheet-line hair" d={LAT_SCALE.major} />
        <ObliqueScale midLat={setup.midLat} />
      </g>
      {showConstruction && (
        <g class="construction" data-testid="construction">
          <path class="sheet-construction" d={`M0 0L${f(con.rosePoint.x)} ${f(-con.rosePoint.y)}`} />
          <path class="sheet-construction" d={`M${f(con.rosePoint.x)} ${f(-con.rosePoint.y)}L${f(con.foot.x)} ${f(-con.foot.y)}`} />
          <circle class="construction-point" cx={con.rosePoint.x} cy={-con.rosePoint.y} r={0.9} />
          <text class="sheet-text small" x={con.rosePoint.x + 1.5} y={-con.rosePoint.y - 1.5}>
            {`Lm ${Math.abs(setup.midLat)}°`}
          </text>
        </g>
      )}
      <rect class="sheet-frame" x={-HW} y={-HH} width={HW * 2} height={HH * 2} />
    </g>
  );
}

export const SheetArt = memo(SheetArtImpl);
