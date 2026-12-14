// A1 course: level map, chapters, every mini-game, XP and saving.
const fs = require('fs');
const path = require('path');
const { test, expect, stored, wait } = require('./fixtures');
const { playGame, passLesson, gameForLabel } = require('./a1-players');

const LS = 'puhutansin-a1-v1';
// Read the game ids from the source so a new game gets a test automatically.
const GAME_IDS = [...fs.readFileSync(path.join(__dirname, '..', 'a1', 'games.js'), 'utf8')
  .matchAll(/\{\s*id:\s*'(\w+)'/g)].map(m => m[1]);

const node = (page, i) => page.locator(`#world .node[data-n="${i}"]`);
const label = async (page, i) => (await node(page, i).getAttribute('aria-label')).replace(/^Level \d+: /, '').replace(/,.*$/, '');

test.beforeEach(async ({ page }) => {
  await page.goto('/a1/');
  await expect(page.locator('#world .node').first()).toBeVisible();
});

test('the level map has the same number of levels on every planet, and only the first is open', async ({ page }) => {
  const chapters = await page.evaluate(() => window.COURSE.length);
  const nodes = await page.locator('#world .node').count();
  expect(nodes % chapters).toBe(0);
  await expect(page.locator('#world .planet')).toHaveCount(chapters);
  await expect(node(page, 0)).toHaveClass(/\bnow\b/);
  await expect(page.locator('#world .node.locked')).toHaveCount(nodes - 1);

  await node(page, 1).click();
  await expect(page.locator('#toast')).toContainText('lukossa');
  await expect(page.locator('#stage')).toBeHidden();
});

test('playing planet 1 in order unlocks each level, then planet 2', async ({ page }) => {
  const perPlanet = (await page.locator('#world .node').count()) / await page.evaluate(() => window.COURSE.length);

  await node(page, 0).click();
  await expect(page).toHaveURL(/#k1$/);
  await passLesson(page, 1);
  await page.goto('/a1/#kartta');

  for (let i = 1; i < perPlanet; i++) {
    await expect(node(page, i)).toHaveClass(/\bnow\b/);
    const game = await gameForLabel(page, await label(page, i));
    expect(game, `level ${i + 1} is not a known game`).toBeTruthy();
    if (i === 1) await page.locator('#nextBtn').click(); else await node(page, i).click();
    await playGame(page, game, 1);
    await expect(node(page, i)).toHaveClass(/\bdone\b/);
  }
  await expect(node(page, perPlanet)).toHaveClass(/\bnow\b/);
  await expect(page.locator('#nextTitle')).toContainText(`Taso ${perPlanet + 1}`);

  const s = await stored(page, LS);
  for (const id of GAME_IDS) expect(s.games['1'][id]).toBe(3);
});

test('every planet\'s lesson opens its chapter once unlocked', async ({ page }) => {
  const chapters = await page.evaluate(() => window.COURSE.map(c => ({ id: c.id, title: c.title })));
  // Unlock everything by saving a finished course.
  await page.evaluate(({ key, chapters, games }) => {
    const all = Object.fromEntries(games.map(g => [g, 3]));
    localStorage.setItem(key, JSON.stringify({
      v: 1, xp: 0, ch: Object.fromEntries(chapters.map(c => [c.id, { best: 1, heard: true, spoke: true }])),
      games: Object.fromEntries(chapters.map(c => [c.id, all])),
    }));
  }, { key: LS, chapters, games: GAME_IDS });
  await page.reload();
  const perPlanet = (await page.locator('#world .node').count()) / chapters.length;
  await expect(page.locator('#world .node.locked')).toHaveCount(0);
  for (const [ci, ch] of chapters.entries()) {
    await page.goto('/a1/#kartta');
    await node(page, ci * perPlanet).click();
    await expect(page.locator('#chTitle')).toHaveText(ch.title);
    await expect(page.locator('#lines > *').first()).toBeVisible();
  }
});

test('the game list in the source matches the page', async ({ page }) => {
  expect(await page.evaluate(() => window.PT_GAMES.list.map(g => g.id))).toEqual(GAME_IDS);
});

for (const id of GAME_IDS) {
  test(`game "${id}" can be won with 3 stars, and XP and stars are saved`, async ({ page }) => {
    await page.goto('/a1/#k1');
    await page.locator(`#games [data-game="${id}"]`).click();
    const xp = await playGame(page, id, 1);
    expect(xp).toBeGreaterThan(0);

    const s = await stored(page, LS);
    expect(s.xp).toBe(xp);
    expect(s.games['1'][id]).toBe(3);
    await expect(page.locator('#lvlText')).toContainText(`${xp} XP`);

    await page.reload();
    await expect(page.locator('#lvlText')).toContainText(`${xp} XP`);
    await expect(page.locator(`#games [data-game="${id}"] .stars`)).toHaveAttribute('aria-label', '3 of 3 stars');
  });
}

test('the daily challenge can be won and counts for today', async ({ page }) => {
  await page.locator('#dailyBtn').click();
  const xp = await playGame(page, 'daily', null);
  expect(xp).toBeGreaterThanOrEqual(40);
  const s = await stored(page, LS);
  expect(s.dailyDone).toBe('2026-12-14');
  expect(s.xp).toBe(xp);
  expect(Object.keys(s.vocab).length).toBeGreaterThan(0);
});

test('quitting a game closes it without saving a score', async ({ page }) => {
  await page.goto('/a1/#k1');
  await page.locator('#games [data-game="listen"]').click();
  await wait(page, 500);
  await page.locator('#quit').click();
  await expect(page.locator('#stage')).toBeHidden();
  const s = await stored(page, LS);
  expect(s?.games?.['1']?.listen ?? 0).toBe(0);
});
