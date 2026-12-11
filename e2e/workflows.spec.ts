import { test, expect } from '@playwright/test';
for (const width of [1440, 768, 390]) {
  test(`six views remain usable at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/');
    await expect(
      page.getByRole('heading', { name: 'Your club, at a glance.' }),
    ).toBeVisible();
    await page.screenshot({
      path: `/tmp/courtside-dashboard-${width}.png`,
      fullPage: true,
    });
    for (const label of [
      'Leagues',
      'Players',
      'Schedule',
      'Standings',
      'Announcements',
    ]) {
      if (width < 761)
        await page.getByRole('button', { name: 'Open navigation' }).click();
      await page
        .getByRole('navigation')
        .getByRole('button', { name: new RegExp(label) })
        .click();
      await expect(page.locator('h1')).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true);
    }
    expect(errors).toEqual([]);
  });
}
test('scores, substitutes, generation, import and persistence', async ({
  page,
}) => {
  await page.goto('/');
  const nav = page.getByRole('navigation');
  await nav.getByRole('button', { name: 'Schedule' }).click();
  await page.getByRole('button', { name: 'Enter score' }).first().click();
  await page.getByLabel('Game 1 side 1').fill('11');
  await page.getByLabel('Game 1 side 2').fill('10');
  await page.getByRole('button', { name: 'Save result' }).click();
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText(
    'win by 2',
  );
  await page.getByLabel('Game 1 side 2').fill('8');
  await page.getByRole('button', { name: 'Save result' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const chip = page
    .locator('.match-card')
    .filter({ has: page.getByText('Scheduled', { exact: true }) })
    .first()
    .locator('.player-chip')
    .first();
  await chip.click();
  const sub = page.getByLabel('Available substitute');
  await sub.selectOption({ index: 1 });
  await page.getByRole('button', { name: 'Confirm swap' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page
    .getByRole('button', { name: 'Generate round', exact: true })
    .click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Generate round' })
    .click();
  await expect(page.getByRole('heading', { name: /Round 3/ })).toBeVisible();
  await nav.getByRole('button', { name: 'Players' }).click();
  await page.locator('input[type=file]').setInputFiles({
    name: 'roster.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(
      'name,email,rating,status,leagues\nBrowser Import,new@example.com,3.7,Sub,Sunset Social League',
    ),
  });
  await expect(page.getByText('Browser Import', { exact: true })).toBeVisible();
  await page.reload();
  await nav.getByRole('button', { name: 'Players' }).click();
  await expect(page.getByText('Browser Import', { exact: true })).toBeVisible();
});
