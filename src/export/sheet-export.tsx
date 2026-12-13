/**
 * Sheet export as SVG and PDF, and print (DAT-05).
 *
 * The export draws the sheet in sheet units (1 unit = 1′ of latitude) with
 * fixed widths and paper colors, so that the result prints the same in every
 * theme. The scale is uniform, so the printed sheet is usable as a paper plot:
 * measure distances on its own latitude scale.
 */
import { render } from 'preact';
import { SHEET_LAYOUT, formatDegreeLabel, type SheetSetup } from '../core/geo';
import type { PlotObject } from '../core/plot';
import { SheetArt } from '../sheet/SheetArt';
import { PlotObjectView } from '../tools/useTools';
import colors from '../ui/print-colors.json';

export type PaperSize = 'letter' | 'a4';

/** Page sizes in mm, portrait. */
export const PAPER: Record<PaperSize, { label: string; width: number; height: number }> = {
  letter: { label: 'US Letter', width: 215.9, height: 279.4 },
  a4: { label: 'A4', width: 210, height: 297 },
};

/** Page margin in mm. Most printers need 5 mm or more. */
export const PAGE_MARGIN = 8;

const { halfWidth: HW, halfHeight: HH } = SHEET_LAYOUT;
const PAD = 2;
const TITLE = 7;
/** The export area in sheet units: the sheet, a small pad, and a title line below. */
export const EXPORT_BOX = { x: -HW - PAD, y: -HH - PAD, width: 2 * (HW + PAD), height: 2 * (HH + PAD) + TITLE };

/**
 * Plot objects scale their labels by 1/scale. This value gives labels of about
 * 3 units, near the size of the printed sheet labels.
 */
const LABEL_SCALE = 4;

const CSS = `
.sheet-art path, .sheet-art circle, .plot-layer path, .plot-layer circle, .plot-layer rect, .plot-layer polygon { fill: none; stroke-linecap: butt; stroke-linejoin: miter; }
.sheet-ground { fill: ${colors['sheet-ground']}; }
.sheet-frame { fill: none; stroke: ${colors['sheet-line']}; stroke-width: 0.25; }
.sheet-line { stroke: ${colors['sheet-line']}; }
.sheet-line-muted { stroke: ${colors['sheet-line-muted']}; }
.sheet-ink { stroke: ${colors['sheet-ink']}; }
.hair { stroke-width: 0.12; }
.fine { stroke-width: 0.2; }
.mid { stroke-width: 0.35; }
.sheet-text, .plot-text { fill: ${colors['sheet-ink']}; font-family: 'IBM Plex Mono', 'Courier New', monospace; font-weight: 500; }
.sheet-text { font-size: 2.6px; letter-spacing: 0.04em; }
.sheet-text.small { font-size: 1.9px; }
.construction .sheet-construction { stroke: ${colors['sheet-construction']}; stroke-width: 0.25; stroke-dasharray: 1.5 1; }
.construction .construction-point { fill: ${colors['sheet-construction']}; stroke: none; }
.plot-line { fill: none; stroke: ${colors['sheet-ink']}; stroke-width: 0.35; }
.plot-dot { fill: ${colors['sheet-ink']}; stroke: none; }
.title { fill: ${colors['sheet-ink']}; font-family: 'IBM Plex Mono', 'Courier New', monospace; font-size: 2.4px; }
`;

export interface ExportInput {
  setup: SheetSetup;
  objects: PlotObject[];
  showConstruction: boolean;
  /** For example "Sheet 2 of 3". */
  sheetLabel: string;
  /** Date text for the title line. */
  date: string;
}

function ExportSheet({ input, widthMm }: { input: ExportInput; widthMm: number }) {
  const b = EXPORT_BOX;
  const { setup } = input;
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={`${widthMm}mm`}
      height={`${(widthMm * b.height) / b.width}mm`}
      viewBox={`${b.x} ${b.y} ${b.width} ${b.height}`}
    >
      <title>Universal plotting sheet</title>
      <style>{CSS}</style>
      <SheetArt setup={setup} showConstruction={input.showConstruction} />
      <g class="plot-layer">
        {input.objects.map((o) => (
          <PlotObjectView key={o.id} o={o} setup={setup} scale={LABEL_SCALE} selected={false} />
        ))}
      </g>
      <text class="title" x={-HW} y={HH + PAD + 4.5}>
        {`UNIVERSAL PLOTTING SHEET · MID-LATITUDE ${formatDegreeLabel(setup.midLat, 'lat')} · CENTRAL MERIDIAN ${formatDegreeLabel(setup.centralLon, 'lon')}`}
      </text>
      <text class="title" x={HW} y={HH + PAD + 4.5} text-anchor="end">
        {`${input.sheetLabel} · ${input.date}`}
      </text>
    </svg>
  );
}

/** The sheet as a standalone SVG document. */
export function sheetSvg(input: ExportInput, widthMm = EXPORT_BOX.width): string {
  const host = document.createElement('div');
  render(<ExportSheet input={input} widthMm={widthMm} />, host);
  const svg = host.innerHTML;
  render(null, host);
  return `<?xml version="1.0" encoding="UTF-8"?>\n${svg}`;
}

/** The largest sheet width in mm that fits the page inside the margins. */
export function fitWidth(paper: PaperSize): number {
  const p = PAPER[paper];
  const w = p.width - 2 * PAGE_MARGIN;
  const h = p.height - 2 * PAGE_MARGIN;
  return Math.min(w, (h * EXPORT_BOX.width) / EXPORT_BOX.height);
}

/** The sheet as a PDF file, one page. jsPDF and svg2pdf load only when needed. */
export async function sheetPdf(input: ExportInput, paper: PaperSize): Promise<Blob> {
  const [{ jsPDF }, { svg2pdf }] = await Promise.all([import('jspdf'), import('svg2pdf.js')]);
  const p = PAPER[paper];
  const doc = new jsPDF({ unit: 'mm', format: paper, orientation: 'portrait' });
  const w = fitWidth(paper);
  const h = (w * EXPORT_BOX.height) / EXPORT_BOX.width;
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:-10000px;top:0;';
  document.body.appendChild(host);
  try {
    render(<ExportSheet input={input} widthMm={w} />, host);
    const svg = host.querySelector('svg')!;
    await svg2pdf(svg, doc, { x: (p.width - w) / 2, y: PAGE_MARGIN, width: w, height: h });
  } finally {
    render(null, host);
    host.remove();
  }
  doc.setProperties({ title: 'Universal plotting sheet', creator: 'Universal Plotting App' });
  return doc.output('blob');
}

/** Print the sheet on one page, with the browser print dialog. */
export function printSheet(input: ExportInput, paper: PaperSize): void {
  const host = document.createElement('div');
  host.className = 'print-host';
  host.setAttribute('aria-hidden', 'true');
  const page = document.createElement('style');
  page.textContent = `@page { size: ${paper === 'a4' ? 'A4' : 'letter'} portrait; margin: ${PAGE_MARGIN}mm; }`;
  document.head.appendChild(page);
  document.body.appendChild(host);
  render(<ExportSheet input={input} widthMm={fitWidth(paper)} />, host);
  const done = () => {
    render(null, host);
    host.remove();
    page.remove();
    window.removeEventListener('afterprint', done);
  };
  window.addEventListener('afterprint', done);
  window.print();
}

/** Start a download of a file. */
export function download(name: string, data: Blob | string, type = 'application/octet-stream'): void {
  const blob = typeof data === 'string' ? new Blob([data], { type }) : data;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
