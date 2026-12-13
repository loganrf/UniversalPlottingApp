import { expect, test, type Page } from '@playwright/test';

async function openTab(page: Page, name: string) {
  const btn = page.getByRole('button', { name: 'Plot and sheet panel' });
  if (await btn.isVisible()) await btn.click();
  await page.getByRole('tab', { name }).click();
}

async function answer(page: Page, a: string, b?: string) {
  const step = page.locator('.wizard-step');
  const label = await step.locator('label').first().textContent();
  await step.locator('input, select').first().fill(a);
  if (b !== undefined) await step.locator('input').nth(1).fill(b);
  await page.getByRole('button', { name: 'Next step' }).click();
  // Wait until the step changes.
  await expect(page.locator('.wizard-step label').first()).not.toHaveText(label ?? '');
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('sheet')).toBeVisible();
});

test('plots a DR track with two legs (NAV-01, NAV-02, EDU-01)', async ({ page }) => {
  await openTab(page, 'Wizards');
  await page.getByRole('button', { name: /Plot a DR track/ }).click();
  await answer(page, '47 10 N', '122 20 W');
  await answer(page, '0800');
  await answer(page, '090');
  await answer(page, '6');
  // A wrong time shows an error and stays on the step.
  await page.locator('.wizard-step input').first().fill('2560');
  await page.getByRole('button', { name: 'Next step' }).click();
  await expect(page.getByText('Type the time as four digits')).toBeVisible();
  await page.locator('.wizard-step input').first().fill('1000');
  await page.getByRole('button', { name: 'Next step' }).click();
  await expect(page.getByTestId('wizard-result')).toContainText('12.0 nm');
  await page.getByRole('button', { name: 'Plot DR' }).click();
  await page.getByRole('button', { name: 'Add a leg' }).click();
  await answer(page, '180');
  await answer(page, '5');
  await page.locator('.wizard-step input').first().fill('1100');
  await page.getByRole('button', { name: 'Next step' }).click();
  await page.getByRole('button', { name: 'Plot DR' }).click();
  await page.getByRole('tab', { name: 'Plot' }).click();
  const list = page.getByRole('list', { name: 'Plot objects' });
  await expect(list).toContainText('1000 DR');
  await expect(list).toContainText('1100 DR');
});

test('converts compass to true with each step (NAV-05)', async ({ page }) => {
  await openTab(page, 'Wizards');
  await page.getByRole('button', { name: /Convert compass and true/ }).click();
  await page.getByRole('button', { name: 'Next step' }).click();
  await answer(page, '254');
  await answer(page, '3 W');
  await page.locator('.wizard-step input').first().fill('14 E');
  await page.getByRole('button', { name: 'Next step' }).click();
  await expect(page.getByTestId('wizard-result')).toContainText('265° T');
  await expect(page.getByText('C 254 − D 3.0 = M 251.')).toBeVisible();
});

test('starts a new sheet at the selected point (PLT-16)', async ({ page }) => {
  await page.getByRole('button', { name: 'Point and label' }).click();
  const box = (await page.getByTestId('sheet').boundingBox())!;
  await page.mouse.click(box.x + box.width * 0.85, box.y + box.height * 0.5);
  await openTab(page, 'Sheet setup');
  await page.getByRole('button', { name: 'New sheet at selected point' }).click();
  await expect(page.getByLabel('CURRENT SHEET')).toContainText('Sheet 2');
  await expect(page.getByLabel('CURRENT SHEET')).toHaveValue(/.+/);
  await page.getByRole('tab', { name: 'Plot' }).click();
  await expect(page.getByRole('list', { name: 'Plot objects' })).toContainText('DR');
});

async function keep(page: Page) {
  const label = await page.locator('.wizard-step label').first().textContent();
  await page.getByRole('button', { name: 'Next step' }).click();
  await expect(page.locator('.wizard-step label').first()).not.toHaveText(label ?? '');
}

test('reduces a Sun sight and plots the LOP (CEL-01 to CEL-06)', async ({ page }) => {
  await openTab(page, 'Wizards');
  await page.getByRole('button', { name: /Reduce a sight/ }).click();
  await page.locator('.wizard-step select').selectOption('sun');
  await keep(page); // body
  await keep(page); // limb: lower
  await answer(page, '2026-06-21');
  await answer(page, '13:30:00');
  await answer(page, '62 10.0');
  await keep(page); // IC 0
  await keep(page); // eye 2.5 m
  await keep(page); // 10 °C
  await keep(page); // 1010 hPa
  await answer(page, '41 00 N', '50 00 W');
  await page.getByRole('button', { name: 'Next step' }).click();
  const result = page.getByTestId('wizard-result');
  await expect(result).toContainText('INTERCEPT');
  await expect(result).toContainText('LHA');
  await page.getByRole('button', { name: 'Plot LOP' }).click();
  await page.getByRole('tab', { name: 'Plot' }).click();
  const list = page.getByRole('list', { name: 'Plot objects' });
  await expect(list).toContainText('AP');
  await expect(list).toContainText('Sun');
});
