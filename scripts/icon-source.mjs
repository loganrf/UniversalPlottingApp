// Source drawing of the app icon (DES-03). Drawn to the icon construction:
// straight lines and true circles, butt ends, mitered corners.
// Subject: one quadrant of a compass rose, the central meridian, and the
// paper construction of the next meridian (PLT-12).
// Colors come from tokens/tokens.json: a `signal` fill and `on-signal` linework.
import { readFileSync } from 'node:fs';

const tokens = JSON.parse(readFileSync(new URL('../tokens/tokens.json', import.meta.url), 'utf8'));
const color = (name) => {
  const v = tokens.color.tokens.find((t) => t.name === name).value;
  return typeof v === 'string' ? v : v.light;
};

export function iconSvg({ scale = 1, background = true } = {}) {
  const fill = color('signal');
  const line = color('on-signal');
  const cx = 148;
  const cy = 364;
  const r = 248;
  const lat = 40 * (Math.PI / 180);
  const px = cx + r * Math.cos(lat);
  const py = cy - r * Math.sin(lat);
  const ticks = [];
  for (let a = 10; a < 90; a += 10) {
    const t = a * (Math.PI / 180);
    const r2 = r + (a % 30 === 0 ? 34 : 20);
    ticks.push(
      `M${(cx + r * Math.sin(t)).toFixed(2)} ${(cy - r * Math.cos(t)).toFixed(2)}L${(cx + r2 * Math.sin(t)).toFixed(2)} ${(cy - r2 * Math.cos(t)).toFixed(2)}`,
    );
  }
  const g = `
  <g fill="none" stroke="${line}" stroke-linecap="butt" stroke-linejoin="miter">
    <path stroke-width="24" d="M${cx} 60L${cx} 452"/>
    <path stroke-width="24" d="M${cx} ${cy - r}A${r} ${r} 0 0 1 ${cx + r} ${cy}"/>
    <path stroke-width="12" d="${ticks.join('')}"/>
    <path stroke-width="12" d="M${cx} ${cy}L${px.toFixed(2)} ${py.toFixed(2)}"/>
    <path stroke-width="12" d="M${px.toFixed(2)} ${py.toFixed(2)}L${px.toFixed(2)} 452"/>
    <circle cx="${cx}" cy="${cy}" r="18" fill="${line}" stroke="none"/>
  </g>`;
  const inner = scale === 1 ? g : `<g transform="translate(256 256) scale(${scale}) translate(-256 -256)">${g}</g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">${
    background ? `<rect width="512" height="512" fill="${fill}"/>` : ''
  }${inner}</svg>\n`;
}
