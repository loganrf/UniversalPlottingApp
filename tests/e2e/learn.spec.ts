import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

async function openTab(page: Page, name: string) {
  const btn = page.getByRole('button', { name: 'Plot and sheet panel' });
  if (await btn.isVisible()) await btn.click();
  await page.getByRole('tab', { name }).click();
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('sheet')).toBeVisible();
});

test('opens a worked example and shows the filled work form (EDU-03, EDU-05)', async ({ page }) => {
  await openTab(page, 'Learn');
  await page.getByRole('button', { name: 'Open in wizard: Sun sight in the afternoon' }).click();
  await expect(page.getByRole('tab', { name: 'Wizards' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByTestId('wizard-result')).toContainText('INTERCEPT');
  const form = page.getByRole('region', { name: 'Work form' });
  await expect(form).toContainText('Ho');
  await expect(form).toContainText('60° 45.0′');
  await page.getByRole('button', { name: 'Plot LOP' }).click();
  await page.getByRole('tab', { name: 'Sheet setup' }).click();
  // The example starts a sheet for its area: 41° N, 50° W.
  await expect(page.getByLabel('CURRENT SHEET')).toContainText('41');
});

test('checks the values that the user calculates (EDU-04)', async ({ page }) => {
  await openTab(page, 'Learn');
  await page.getByRole('button', { name: 'Open in wizard: Compass to true' }).click();
  await page.getByLabel(/Check mode/).check();
  const form = page.getByTestId('check-form');
  await form.getByLabel('TRUE').fill('265');
  await form.getByLabel('MAGNETIC').fill('253');
  await page.getByRole('button', { name: 'Check', exact: true }).click();
  await expect(form).toContainText('Correct. 265° T');
  await expect(form).toContainText('The correct value is 251° M. Your difference: +2.0°.');
  await expect(form).toContainText('1 of 3 correct');
});

test('links a term to the glossary (EDU-06)', async ({ page }) => {
  await openTab(page, 'Learn');
  await page.getByRole('button', { name: 'Open in wizard: Sun sight in the afternoon' }).click();
  await page.locator('.steps .term', { hasText: /^AP$/ }).first().click();
  await expect(page.getByRole('tab', { name: 'Learn' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#term-ap')).toBeFocused();
  await expect(page.locator('#term-ap')).toContainText('Assumed position');
});

test('has no accessibility violations in the Learn tab (TST-03)', async ({ page }) => {
  await openTab(page, 'Learn');
  const r = await new AxeBuilder({ page }).include('.side-panel').analyze();
  expect(r.violations).toEqual([]);
});
