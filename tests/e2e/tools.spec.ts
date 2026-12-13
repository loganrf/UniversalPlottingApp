import { expect, test, type Page } from '@playwright/test';

async function center(page: Page) {
  const box = (await page.getByTestId('sheet').boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

async function drag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 6 });
  await page.mouse.up();
}

async function openPanel(page: Page) {
  const btn = page.getByRole('button', { name: 'Plot and sheet panel' });
  if (await btn.isVisible()) await btn.click();
  await page.getByRole('tab', { name: 'Plot' }).click();
}

async function closePanel(page: Page) {
  const btn = page.getByRole('button', { name: 'Close panel' });
  if (await btn.isVisible()) await btn.click();
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('sheet')).toBeVisible();
});

test('plots a line on a typed course and distance, with undo and redo (TL-01, TL-12)', async ({ page }) => {
  await page.getByRole('button', { name: 'Pencil' }).click();
  await page.getByLabel('COURSE').fill('045');
  await page.getByLabel('DISTANCE').fill('12');
  await page.getByLabel('TIME · UTC').fill('1430');
  const c = await center(page);
  await drag(page, c, { x: c.x + 60, y: c.y - 20 });

  await openPanel(page);
  const list = page.getByRole('list', { name: 'Plot objects' });
  await expect(list).toContainText('1430 Line 045° T');
  await expect(list).toContainText('12.0 nm');
  await closePanel(page);

  await page.getByRole('button', { name: 'Undo' }).click();
  await openPanel(page);
  await expect(page.getByText('The sheet has no plot objects.')).toBeVisible();
  await closePanel(page);
  await page.getByRole('button', { name: 'Redo' }).click();
  await openPanel(page);
  await expect(list).toContainText('1430 Line 045° T');
});

test('edits the inputs of an object, and the object moves (TL-11)', async ({ page }) => {
  await page.getByRole('button', { name: 'Pencil' }).click();
  await page.getByLabel('COURSE').fill('090');
  await page.getByLabel('DISTANCE').fill('10');
  const c = await center(page);
  await drag(page, c, { x: c.x + 50, y: c.y });
  await openPanel(page);
  const course = page.getByRole('textbox', { name: 'COURSE' }).last();
  await course.fill('180');
  await course.press('Enter');
  await expect(page.getByRole('list', { name: 'Plot objects' })).toContainText('Line 180° T');
});

test('erases an object, and undo restores it (TL-02)', async ({ page }) => {
  await page.getByRole('button', { name: 'Point and label' }).click();
  const c = await center(page);
  await page.mouse.click(c.x + 40, c.y + 40);
  await page.getByRole('button', { name: 'Eraser' }).click();
  await page.mouse.click(c.x + 40, c.y + 40);
  await openPanel(page);
  await expect(page.getByText('The sheet has no plot objects.')).toBeVisible();
  await closePanel(page);
  await page.getByRole('button', { name: 'Undo' }).first().click();
  await openPanel(page);
  await expect(page.getByRole('list', { name: 'Plot objects' })).toContainText('DR');
});

test('keeps the plot after a reload (DAT-02, DAT-03)', async ({ page }) => {
  await page.getByRole('button', { name: 'Compass' }).click();
  await page.getByLabel('RADIUS').fill('7.5');
  const c = await center(page);
  await page.mouse.click(c.x - 30, c.y + 30);
  await openPanel(page);
  await expect(page.getByText(/Saved at/).first()).toBeVisible();
  await page.reload();
  await openPanel(page);
  await expect(page.getByRole('list', { name: 'Plot objects' })).toContainText('Circle 7.5 nm');
});

test('shows the error in hand mode (TL-13)', async ({ page }) => {
  await page.getByRole('button', { name: 'Pencil' }).click();
  await page.getByRole('radio', { name: 'Hand' }).check();
  await page.getByLabel('COURSE').fill('090');
  const c = await center(page);
  await drag(page, c, { x: c.x + 60, y: c.y - 6 });
  await expect(page.getByRole('status').filter({ hasText: 'The typed course is 090° T' })).toBeVisible();
});

test('lays the plotter and the dividers on the sheet (TL-03, TL-04)', async ({ page }) => {
  const c = await center(page);
  await page.getByRole('button', { name: 'Plotter' }).click();
  await drag(page, c, { x: c.x, y: c.y - 60 });
  await expect(page.getByTestId('plotter-direction')).toHaveText('000° T / 180° T');
  await page.getByRole('button', { name: 'Dividers' }).click();
  await page.getByLabel('SPREAD').first().fill('10');
  await drag(page, { x: c.x - 40, y: c.y + 40 }, { x: c.x - 10, y: c.y + 40 });
  await expect(page.getByTestId('dividers-spread')).toHaveText('10.0 nm');
});
