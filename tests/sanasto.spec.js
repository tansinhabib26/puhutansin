// The 3000-word vocabulary (vocab/): data quality, the search list and the
// level decks in both courses' flashcards.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { test, expect, stored } = require('./fixtures');

const root = path.join(__dirname, '..');
function loadData() {
  const ctx = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(root, 'vocab/sanasto-data.js'), 'utf8'), ctx);
  return ctx.window.SANASTO_DATA;
}

test('the word list has 3000+ unique words, each with a meaning, level and example', () => {
  const d = loadData();
  expect(d.words.length).toBeGreaterThanOrEqual(3000);
  const fi = new Set();
  for (const [w, en, level, topic, pos, forms, ex, exEn] of d.words) {
    expect(fi.has(w), `duplicate ${w}`).toBe(false);
    fi.add(w);
    expect(en && ex && exEn && pos, `missing data for ${w}`).toBeTruthy();
    expect(d.levels[level]).toMatch(/^(A1|A2|B1)$/);
    expect(d.topics[topic]).toBeTruthy();
    expect(ex).toMatch(/[.!?0-9]$/);
  }
  // the spreadsheet has the same words
  const csv = fs.readFileSync(path.join(root, 'vocab/sanasto-3000.csv'), 'utf8').trim().split('\n');
  expect(csv.length).toBe(d.words.length + 1);
});

for (const course of [{ url: '/a1/#sanat', ls: 'puhutansin-a1-v1' }, { url: '/intensive/#sanat', ls: 'puhutansin-v1' }]) {
  test(`${course.url}: search finds words in Finnish (without dots) and English`, async ({ page }) => {
    await page.goto(course.url);
    const box = page.locator('#sanasto');
    await expect(box).toContainText('Sanasto');
    await box.locator('#sxQ').fill('paivystys');
    await expect(box.locator('.sx-item').first()).toContainText('päivystys');
    await expect(box.locator('.sx-item').first()).toContainText('emergency department');
    await box.locator('#sxQ').fill('taxi rank');
    await expect(box.locator('.sx-item').first()).toContainText('taksitolppa');
    await box.locator('#sxQ').fill('');
    await box.locator('#sxL').selectOption('B1');
    await expect(box.locator('#sxN')).toContainText('Showing 40 of');
  });

  test(`${course.url}: a level deck gives 15 new cards with examples and saves reviews`, async ({ page }) => {
    await page.goto(course.url);
    await page.locator('#deck').selectOption('sanasto:A1');
    await expect(page.locator('#due')).toContainText('15');
    await page.locator('#card').click();
    await expect(page.locator('#card .sx-ex')).toBeVisible();
    const word = (await page.locator('#card > div').evaluate(el => el.firstChild.textContent)).trim();
    await page.locator('#yes').click();
    await expect(page.locator('#due')).toContainText('14');
    const s = await stored(page, course.ls);
    expect(s.vocab[word].box).toBe(1);
  });
}
