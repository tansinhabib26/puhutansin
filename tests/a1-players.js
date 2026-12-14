// Robot players for the A1 mini-games. Each one plays a game to the end and
// always picks the right answer, using the course data in window.COURSE.
//
// To test a new game: add a player here with the same id as the game in
// a1/games.js (window.PT_GAMES.list). The test in a1.spec.js runs every game
// in that list and fails if a game has no player.
const { expect, wait } = require('./fixtures');

const answerKey = page => page.evaluate(() => {
  const words = window.COURSE.flatMap(c => c.words);
  return { fiToEn: Object.fromEntries(words.map(w => [w[0], w[1]])), enToFi: Object.fromEntries(words.map(w => [w[1], w[0]])) };
});

const stage = page => page.locator('#stage');
const finished = page => stage(page).locator('.result').isVisible();

/** Click the enabled multiple-choice option whose text is `text`. */
const choose = (page, text) => stage(page).locator('.opt:not([disabled])').filter({ hasText: new RegExp(`^\\s*${escapeRe(text)}\\s*$`) }).first().click();
const escapeRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Run `step` until the result screen shows. `step` returns true when it acted. */
async function playLoop(page, step, maxSteps = 400) {
  for (let i = 0; i < maxSteps; i++) {
    if (await finished(page)) return;
    await step();
    await wait(page, 400);
  }
  throw new Error('the game did not finish');
}

const ready = page => stage(page).locator('.opt:not([disabled])').first().isVisible();

const players = {
  async match(page) {
    const key = await answerKey(page);
    await playLoop(page, async () => {
      const fi = stage(page).locator('.tile.fi:not([disabled])').first();
      if (!(await fi.isVisible())) return;
      const word = (await fi.textContent()).trim();
      await fi.click();
      await stage(page).locator('.tile:not(.fi):not([disabled])').filter({ hasText: new RegExp(`^\\s*${escapeRe(key.fiToEn[word])}\\s*$`) }).first().click();
    });
  },

  async listen(page) {
    const key = await answerKey(page);
    await playLoop(page, async () => {
      if (!(await ready(page))) return;
      const shown = stage(page).locator('.gword');
      const word = (await shown.count()) ? (await shown.textContent()).trim() : await stage(page).locator('[data-replay]').getAttribute('data-replay');
      await choose(page, key.fiToEn[word]);
    });
  },

  async daily(page) {
    const key = await answerKey(page);
    await playLoop(page, async () => {
      if (!(await ready(page))) return;
      const word = (await stage(page).locator('.gword').textContent()).trim();
      await choose(page, word in key.fiToEn ? key.fiToEn[word] : key.enToFi[word]);
    });
  },

  async build(page, chapter) {
    const lines = await page.evaluate(id => window.COURSE.find(c => c.id === id).dialogue.map(l => ({ fi: l[1], en: l[2] })), chapter);
    await playLoop(page, async () => {
      const check = stage(page).locator('#gCheck');
      if (!(await check.isVisible()) || await stage(page).locator('#gAns.good, #gAns.bad').count()) return;
      const en = (await stage(page).locator('.gen').textContent()).trim();
      const line = lines.find(l => l.en === en);
      for (const token of line.fi.split(/\s+/)) {
        await stage(page).locator('.bank [data-in]:not([disabled])').filter({ hasText: new RegExp(`^\\s*${escapeRe(token)}\\s*$`) }).first().click();
      }
      await stage(page).locator('#gCheck').click();
    });
  },

  async mission(page, chapter) {
    const mine = await page.evaluate(id => {
      const d = window.COURSE.find(c => c.id === id).dialogue;
      const me = d.filter(l => l[0] === 'Rina').length ? 'Rina' : d[1][0];
      return d.filter(l => l[0] === me).map(l => l[1]);
    }, chapter);
    let step = 0;
    await playLoop(page, async () => {
      if (!(await ready(page))) return;
      await choose(page, mine[step++]);
    });
  },
};

/** Open a game on the stage and play it with its robot player. Returns the XP shown on the result screen. */
async function playGame(page, id, chapter) {
  const player = players[id];
  if (!player) throw new Error(`no robot player for the game "${id}": add one to tests/a1-players.js`);
  await expect(stage(page)).toBeVisible();
  await player(page, chapter);
  await expect(stage(page).locator('.result .big3')).toHaveText('★★★');
  const xp = Number((await stage(page).locator('.result .xp').textContent()).match(/\d+/)[0]);
  await stage(page).locator('#done').click();
  await expect(stage(page)).toBeHidden();
  return xp;
}

/** Pass a chapter's lesson: answer every exercise right and press Check. */
async function passLesson(page, chapter) {
  const exercises = await page.evaluate(id => window.COURSE.find(c => c.id === id).exercises, chapter);
  for (const [i, x] of exercises.entries()) {
    if (Array.isArray(x[1])) await page.locator(`input[name="e${i}"][value="${x[2]}"]`).check();
    else await page.locator(`#e${i}`).fill(String(x[1]).split('|')[0]);
  }
  await page.locator('#check').click();
  await expect(page.locator('#exRes .score')).toHaveText(`${exercises.length}/${exercises.length}`);
}

/** The game id for a level-map node, found from its label (e.g. "Pomo: Missio" -> "mission"). */
const gameForLabel = (page, label) => page.evaluate(l => (window.PT_GAMES.list.find(g => l.includes(g.fi)) || {}).id || null, label);

module.exports = { players, playGame, passLesson, gameForLabel };
