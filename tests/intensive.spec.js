// 12-week intensive: tabs, the 60-second word game, XP and saving.
const { test, expect, stored, wait } = require('./fixtures');

const LS = 'puhutansin-v1';
const TABS = ['ohjelma', 'puhu', 'yki', 'sanat', 'taso', 'edistys'];

test('every tab opens', async ({ page }) => {
  await page.goto('/intensive/');
  for (const t of TABS) {
    await page.locator(`#nav a[href="#${t}"]`).click();
    await expect(page.locator(`#v-${t}`)).toBeVisible();
  }
});

test('the 60-second word game scores, gives XP and saves it', async ({ page }) => {
  await page.goto('/intensive/#sanat');
  await page.locator('#spGo').click();
  const learned = {};
  for (let i = 0; i < 200; i++) {
    const buttons = page.locator('#spBox .sg button');
    if (!(await buttons.first().isVisible())) break;
    const word = (await page.locator('#spBox .fc').textContent()).trim();
    const pick = learned[word] ? buttons.filter({ hasText: learned[word] }).first() : buttons.first();
    await pick.click();
    learned[word] = (await page.locator('#spBox .sg button.r').first().textContent()).trim();
    await wait(page, 1000);
  }
  await expect(page.locator('#spBox .score b')).toBeVisible();
  const score = Number(await page.locator('#spBox .score b').textContent());
  expect(score).toBeGreaterThan(0);

  const s = await stored(page, LS);
  expect(s.xp).toBeGreaterThan(0);
  expect(s.best).toBe(score);
  await page.reload();
  await expect(page.locator('#lvT')).toContainText(`${s.xp} XP`);
});

test('the level map opens one day at a time and ticking a day unlocks the next', async ({ page }) => {
  await page.goto('/intensive/');
  const nodes = page.locator('#world .node');
  await expect(nodes).toHaveCount(84);
  await expect(page.locator('#world .planet')).toHaveCount(12);
  await expect(page.locator('#world .node[data-d="1"]')).toHaveClass(/\bnow\b/);
  await expect(page.locator('#world .node.locked')).toHaveCount(83);

  const boxes = page.locator('#tasks input[type="checkbox"][data-i]');
  const n = await boxes.count();
  expect(n).toBeGreaterThan(0);
  for (let i = 0; i < n; i++) await boxes.nth(i).check();

  await expect(page.locator('#world .node[data-d="1"]')).toHaveClass(/\bdone\b/);
  await expect(page.locator('#world .node[data-d="1"]')).toHaveAttribute('aria-label', /3 stars/);
  await expect(page.locator('#world .node[data-d="2"]')).toHaveClass(/\bnow\b/);
  const s = await stored(page, LS);
  expect(s.xp).toBe(n * 15);

  await page.reload();
  await expect(page.locator('#world .node[data-d="2"]')).toHaveClass(/\bnow\b/);
});
