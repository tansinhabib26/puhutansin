// Landing page, the standalone adapter and the AI tutor (with a fake AI).
const { test, expect, mockAI } = require('./fixtures');

test('the landing page links to both courses', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: /A1 course/ }).click();
  await expect(page).toHaveURL(/\/a1\/$/);
  await page.goto('/');
  await page.getByRole('link', { name: /12-week intensive/ }).click();
  await expect(page).toHaveURL(/\/intensive\/$/);
});

test('outside claude.ai, the pages offer an API key button and work without AI', async ({ page }) => {
  for (const url of ['/a1/', '/intensive/']) {
    await page.goto(url);
    await expect(page.getByRole('button', { name: 'Add API key for AI' })).toBeVisible();
  }
  await expect(page.locator('#noai')).toBeVisible();
});

test('the A1 tutor answers through window.claude', async ({ page }) => {
  const prompts = [];
  await mockAI(page, prompt => { prompts.push(prompt); return 'Kahvia is the partitive: you want some coffee.'; });
  await page.goto('/a1/#opettaja');
  await page.locator('#msg').fill('Why kahvia?');
  await page.locator('#send').click();
  await expect(page.locator('#log')).toContainText('Kahvia is the partitive');
  expect(prompts[0]).toContain('Why kahvia?');
});
