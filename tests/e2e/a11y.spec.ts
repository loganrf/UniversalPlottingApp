import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/** UI-04: WCAG 2.2 AA for the app chrome, in each tab and state. */
async function audit(page: Page) {
  // Content that scrolls below the sticky panel head can look like an overlap to axe. Audit from the top.
  await page.locator('.side-panel').evaluate((e) => e.scrollTo(0, 0));
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('sheet')).toBeVisible();
});

async function openPanel(page: Page) {
  const btn = page.getByRole('button', { name: 'Plot and sheet panel' });
  if (await btn.isVisible()) await btn.click();
}

for (const theme of ['Paper', 'Night', 'Helm']) {
  test(`has no violations in each tab, ${theme} theme (UI-04)`, async ({ page }) => {
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByRole('radio', { name: theme }).check();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
    await openPanel(page);
    await page.getByRole('tab', { name: 'Learn' }).click();
    await page.getByRole('button', { name: 'Open in wizard: Sun sight in the afternoon' }).click();
    await page.getByRole('button', { name: 'Plot LOP' }).click();
    await audit(page);
    await page.getByLabel(/Check mode/).check();
    await page.getByRole('button', { name: 'Check', exact: true }).click();
    await audit(page);
    await page.getByRole('tab', { name: 'Plot' }).click();
    await page.getByRole('button', { name: 'Show the table' }).click();
    await audit(page);
    await page.getByRole('tab', { name: 'Sheet setup' }).click();
    await audit(page);
  });
}

test('works with the keyboard only (UI-03)', async ({ page }, info) => {
  // Keyboard shortcuts and focus moves are for desktop. On touch screens the app does not move the focus, so no keyboard opens.
  test.skip(info.project.name !== 'desktop', 'Desktop only');
  await openPanel(page);
  await page.getByRole('tab', { name: 'Wizards' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('tab', { name: 'Wizards' })).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('button', { name: /Convert compass and true/ }).focus();
  await page.keyboard.press('Enter');
  // The wizard opens, and the focus is in it.
  await expect(page.locator('.wizard')).toBeVisible();
  // The wizard moves the focus after it renders, so wait for it.
  await expect.poll(() => page.evaluate(() => !!document.activeElement?.closest('.wizard'))).toBe(true);
});
