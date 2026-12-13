// Writes the app icon files into public/. Run it after a change to
// scripts/icon-source.mjs, then commit the output. It needs Playwright.
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { iconSvg } from './icon-source.mjs';

const out = new URL('../public/', import.meta.url);
writeFileSync(new URL('favicon.svg', out), iconSvg());
writeFileSync(new URL('icons/icon.svg', out), iconSvg());

const targets = [
  { file: 'icons/icon-192.png', size: 192, svg: iconSvg() },
  { file: 'icons/icon-512.png', size: 512, svg: iconSvg() },
  { file: 'icons/icon-maskable-512.png', size: 512, svg: iconSvg({ scale: 0.78 }) },
  { file: 'apple-touch-icon.png', size: 180, svg: iconSvg({ scale: 0.86 }) },
];

const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined });
const page = await browser.newPage({ deviceScaleFactor: 1 });
for (const t of targets) {
  await page.setViewportSize({ width: t.size, height: t.size });
  await page.setContent(
    `<html><body style="margin:0">${t.svg.replace('width="512" height="512"', `width="${t.size}" height="${t.size}"`)}</body></html>`,
  );
  await page.screenshot({ path: new URL(t.file, out).pathname, clip: { x: 0, y: 0, width: t.size, height: t.size } });
}
await browser.close();
console.log('icons: wrote public/favicon.svg and public/icons/*');
