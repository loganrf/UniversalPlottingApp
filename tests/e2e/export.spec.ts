import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

async function openPanel(page: Page) {
  const btn = page.getByRole('button', { name: 'Plot and sheet panel' });
  if (await btn.isVisible()) await btn.click();
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('sheet')).toBeVisible();
  await openPanel(page);
});

test('exports the sheet as SVG and PDF (DAT-05)', async ({ page }) => {
  await page.getByRole('tab', { name: 'Sheet setup' }).click();
  const [svg] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export SVG' }).click()]);
  expect(svg.suggestedFilename()).toMatch(/\.svg$/);
  const text = readFileSync(await svg.path(), 'utf8');
  expect(text).toContain('<svg');
  expect(text).toContain('xmlns="http://www.w3.org/2000/svg"');
  expect(text).toContain('UNIVERSAL PLOTTING SHEET');

  await page.getByRole('radio', { name: 'A4' }).check();
  const [pdf] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export PDF' }).click()]);
  expect(pdf.suggestedFilename()).toMatch(/\.pdf$/);
  const bytes = readFileSync(await pdf.path());
  expect(bytes.subarray(0, 5).toString()).toBe('%PDF-');
  expect(bytes.length).toBeGreaterThan(10_000);
});

test('prints only the sheet (DAT-05)', async ({ page }) => {
  await page.evaluate(() => {
    (window as unknown as { printed: boolean }).printed = false;
    window.print = () => {
      (window as unknown as { printed: boolean }).printed = true;
    };
  });
  await page.getByRole('tab', { name: 'Sheet setup' }).click();
  await page.getByRole('button', { name: 'Print sheet' }).click();
  expect(await page.evaluate(() => (window as unknown as { printed: boolean }).printed)).toBe(true);
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.print-host svg')).toBeVisible();
  await expect(page.locator('.app')).toBeHidden();
});

test('logs a sight and exports the log as CSV (DAT-06)', async ({ page }) => {
  await page.getByRole('tab', { name: 'Learn' }).click();
  await page.getByRole('button', { name: 'Open in wizard: Sun sight in the afternoon' }).click();
  await page.getByRole('button', { name: 'Plot LOP' }).click();
  await page.getByRole('tab', { name: 'Plot' }).click();
  await expect(page.getByText('1 sight.')).toBeVisible();
  const [csv] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export sight log (CSV)' }).click()]);
  const lines = readFileSync(await csv.path(), 'utf8').trim().split('\r\n');
  expect(lines).toHaveLength(2);
  expect(lines[1]).toMatch(/^2026-06-21T13:30:00\.000Z,Sun,lower,60\.75,/);
});
