import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('sheet')).toBeVisible();
});

test('shows the sheet with labeled parallels and meridians (UC-1)', async ({ page }) => {
  const sheet = page.getByTestId('sheet');
  await expect(sheet.getByText('47° N').first()).toBeAttached();
  await expect(sheet.getByText('122° W').first()).toBeAttached();
  await expect(sheet.getByText('121° W').first()).toBeAttached();
});

test('shows the position under the pointer (PLT-23)', async ({ page, isMobile }) => {
  const box = (await page.getByTestId('sheet').boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  if (isMobile) await page.touchscreen.tap(x, y);
  else await page.mouse.move(x, y);
  await expect(page.getByTestId('cursor-readout')).toHaveText(/4[67]° \d\d\.\d′ N\s+12[12]° \d\d\.\d′ W/);
});

test('relabels the sheet for a new mid-latitude (PLT-10, PLT-15)', async ({ page }) => {
  const open = page.getByRole('button', { name: 'Plot and sheet panel' });
  if (await open.isVisible()) await open.click();
  await page.getByRole('tab', { name: 'Sheet setup' }).click();
  const lat = page.getByLabel('MID-LATITUDE', { exact: true });
  await lat.fill('33');
  await page.getByLabel('MID-LATITUDE hemisphere').selectOption('S');
  await expect(page.getByTestId('meridian-spacing')).toHaveText('50.3 nm');
  const close = page.getByRole('button', { name: 'Close panel' });
  if (await close.isVisible()) await close.click();
  await expect(page.getByTestId('sheet').getByText('34° S').first()).toBeAttached();
});

test('switches to the Helm theme and keeps it after a reload (DES-11)', async ({ page }) => {
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('radio', { name: 'Helm' }).check();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'helm');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'helm');
});

test('shows the version in the About dialog (APP-04)', async ({ page }) => {
  await page.getByRole('button', { name: 'About' }).click();
  await expect(page.getByTestId('app-version')).toHaveText(/^\d+\.\d+\.\d+/);
});

test('has no accessibility violations in the app chrome (TST-03)', async ({ page }) => {
  const results = await new AxeBuilder({ page }).exclude('[data-testid="sheet"]').analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
});

test('places a point with one finger when a drawing tool is active (UI-01)', async ({ page, hasTouch }) => {
  test.skip(!hasTouch, 'Touch devices only.');
  await page.getByRole('button', { name: /^Point and label/ }).click();
  const box = (await page.getByTestId('sheet').boundingBox())!;
  await page.touchscreen.tap(box.x + box.width / 2 + 20, box.y + box.height / 2 + 20);
  await expect(page.getByTestId('sheet').locator('.plot-obj')).toHaveCount(1);
});
