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

test('puts the plotter, the dividers and the measure on the sheet and takes them off (TL-03, TL-04)', async ({ page }) => {
  const plotter = page.getByRole('button', { name: 'Plotter' });
  await expect(plotter).toHaveAttribute('aria-pressed', 'false');
  await plotter.click();
  await expect(plotter).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('plotter')).toHaveCount(1);
  const course = page.getByLabel('PLOTTER COURSE');
  await course.fill('045');
  await course.press('Enter');
  await expect(page.getByTestId('plotter-direction')).toHaveText('045° T / 225° T');

  await page.getByRole('button', { name: 'Dividers' }).click();
  const spread = page.getByLabel('DIVIDERS SPREAD');
  await spread.fill('10');
  await spread.press('Enter');
  await expect(page.getByTestId('dividers-spread')).toHaveText('10.0 nm');

  await page.getByRole('button', { name: 'Measure' }).click();
  await expect(page.getByTestId('measure')).toHaveCount(1);

  // A second click takes the tool off the sheet. The other tools stay.
  await plotter.click();
  await expect(plotter).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByTestId('plotter')).toHaveCount(0);
  await expect(page.getByTestId('dividers')).toHaveCount(1);
  await page.getByRole('button', { name: 'Measure' }).click();
  await expect(page.getByTestId('measure')).toHaveCount(0);
  // The plot tool does not change.
  await expect(page.getByRole('button', { name: 'Pan and select' })).toHaveAttribute('aria-pressed', 'true');
});

test('drags a tool on the sheet with any plot tool (TL-03)', async ({ page }) => {
  await page.getByRole('button', { name: 'Plotter' }).click();
  await page.getByRole('button', { name: 'Point and label' }).click();
  const handle = (await page.locator('[data-testid="plotter"] .tool-handle').last().boundingBox())!;
  const pivot = (await page.locator('[data-testid="plotter"] .tool-pivot').boundingBox())!;
  const p = { x: pivot.x + pivot.width / 2, y: pivot.y + pivot.height / 2 };
  await drag(page, { x: handle.x + handle.width / 2, y: handle.y + handle.height / 2 }, { x: p.x + 80, y: p.y });
  await expect(page.getByTestId('plotter-direction')).toHaveText('090° T / 270° T');
  // The drag moved the plotter. It did not plot a point.
  await openPanel(page);
  await expect(page.getByText('The sheet has no plot objects.')).toBeVisible();
});

test('erases more than one object in one step, and undo restores them', async ({ page }) => {
  await page.getByRole('button', { name: 'Point and label' }).click();
  const c = await center(page);
  for (const dx of [-60, 0, 60]) await page.mouse.click(c.x + dx, c.y + 50);
  await openPanel(page);
  const list = page.getByRole('list', { name: 'Plot objects' });
  await expect(list.getByRole('listitem')).toHaveCount(3);

  await page.getByRole('checkbox', { name: 'Mark all' }).check();
  await page.getByRole('button', { name: 'Erase 3 marked' }).click();
  await expect(page.getByText('The sheet has no plot objects.')).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: '3 objects are erased.' })).toBeVisible();

  await closePanel(page);
  await page.getByRole('button', { name: 'Undo' }).first().click();
  await openPanel(page);
  await expect(list.getByRole('listitem')).toHaveCount(3);
  const marks = list.getByRole('checkbox');
  await marks.nth(0).check();
  await marks.nth(2).check();
  await page.getByRole('button', { name: 'Erase 2 marked' }).click();
  await expect(list.getByRole('listitem')).toHaveCount(1);
});

test('keeps the app in the screen when a field gets focus (UI-02)', async ({ page }, testInfo) => {
  await page.getByRole('button', { name: 'Pencil' }).click();
  await page.getByRole('button', { name: 'Dividers' }).click();
  const time = page.getByLabel('TIME · UTC');
  await time.click();
  // A wide options bar scrolls inside itself. It must not push the app to the side.
  expect(await page.evaluate(() => document.querySelector('.app')!.scrollLeft)).toBe(0);
  expect(await page.evaluate(() => document.querySelector('.app')!.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
  // iOS zooms the page for a field with text smaller than 16 px.
  if (testInfo.project.name !== 'desktop') {
    expect(parseFloat(await time.evaluate((e) => getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(16);
  }
});
