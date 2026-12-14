// The intensive course's AI teacher agent (Puhu tab), run the way GitHub Pages
// serves it, with a scripted stand-in for the Anthropic SDK.
const { test, expect, stored } = require('./fixtures');
const { FAKE_SDK } = require('./fake-sdk');

const LS = 'puhutansin-v1';
const tool = (id, name, input) => ({ type: 'tool_use', id, name, input });
const reply = text => ({ stop_reason: 'end_turn', content: [{ type: 'text', text }] });

async function openChat(page, script) {
  await page.route('https://esm.sh/**', r => r.fulfill({ contentType: 'application/javascript', body: FAKE_SDK }));
  await page.addInitScript(s => {
    window.__reqs = []; window.__script = s;
    localStorage.setItem('puhutansin-anthropic-key', 'sk-test');
  }, script);
  await page.goto('/intensive/#puhu');
}

test('the teacher corrects, offers words, schedules reviews and suggests a YKI task', async ({ page }) => {
  await openChat(page, [
    { stop_reason: 'tool_use', content: [tool('t1', 'get_learner_profile', {})] },
    { stop_reason: 'tool_use', content: [
      tool('t2', 'review_message', { correct: false, better: 'Minä ajan taksia.', notes: [{ wrong: 'taksi', right: 'taksia', why: 'ajaa takes the partitive' }] }),
      tool('t3', 'offer_words', { words: [{ fi: 'vuoro', en: 'shift' }] }),
      tool('t4', 'schedule_review', { words: [{ fi: 'asiakas', result: 'good' }, { fi: 'xyzzy', result: 'again' }] }),
      tool('t5', 'suggest_activity', { kind: 'yki', skill: 'speak' }),
      tool('t6', 'review_message', { correct: false }),
    ] },
    reply('Hienoa! Kuinka pitkä vuoro sinulla on tänään?\nEN: Great! How long is your shift today?'),
  ]);
  await page.locator('#msg').fill('Minä ajan taksi');
  await page.locator('#send').click();
  await expect(page.locator('#log')).toContainText('Kuinka pitkä vuoro');

  const reqs = await page.evaluate(() => window.__reqs);
  expect(reqs).toHaveLength(3);
  expect(reqs[0].tools.map(t => t.name).sort()).toEqual(['get_learner_profile', 'offer_words', 'review_message', 'save_learner_notes', 'schedule_review', 'suggest_activity']);
  expect(reqs[0].messages[0].content).toContain('Scenario for this conversation: Free everyday conversation');
  const profile = JSON.parse(reqs[1].messages.at(-1).content[0].content);
  expect(profile.plan_today.day).toBe(1);
  const results = Object.fromEntries(reqs[2].messages.at(-1).content.map(r => [r.tool_use_id, r]));
  expect(JSON.parse(results.t4.content).not_in_flashcards).toEqual(['xyzzy']);
  expect(results.t6).toMatchObject({ is_error: true });

  // Red pen under the learner's message, English hidden behind the button, word chip, activity button.
  await expect(page.locator('#log .msg.me')).toContainText('Minä ajan taksia.');
  await expect(page.locator('#log .msg.me')).toContainText('ajaa takes the partitive');
  await expect(page.locator('#log')).not.toContainText('EN:');
  await page.getByRole('button', { name: 'English' }).last().click();
  await expect(page.locator('#log')).toContainText('How long is your shift today?');
  await expect(page.locator('.tchips').last()).toContainText('Corrected your Finnish');
  await page.locator('[data-add]').first().click();
  const saved = await stored(page, LS);
  expect(saved.custom.map(w => w.fi)).toContain('vuoro');
  expect(saved.vocab.asiakas.box).toBe(1);
  await page.locator('[data-act="yki:speak"]').click();
  await expect(page).toHaveURL(/#yki$/);
});

test('notes saved by the teacher come back in the next conversation', async ({ page }) => {
  await openChat(page, [
    { stop_reason: 'tool_use', content: [tool('t1', 'review_message', { correct: true }), tool('t2', 'save_learner_notes', { notes: 'Drives a taxi in Vantaa.', plan: ['Partitive after ajaa'] })] },
    reply('Kiva kuulla!\nEN: Nice to hear!'),
    { stop_reason: 'tool_use', content: [tool('t3', 'get_learner_profile', {})] },
    reply('Moi taas!\nEN: Hi again!'),
  ]);
  await page.locator('#msg').fill('Minä ajan taksia Vantaalla.');
  await page.locator('#send').click();
  await expect(page.locator('#log')).toContainText('Kiva kuulla!');
  await expect(page.locator('#log .msg.me')).toContainText('Oikein');
  await page.locator('#reset').click();
  await page.locator('#msg').fill('Moi!');
  await page.locator('#send').click();
  await expect(page.locator('#log')).toContainText('Moi taas!');
  const reqs = await page.evaluate(() => window.__reqs);
  const profile = JSON.parse(reqs[3].messages.at(-1).content[0].content);
  expect(profile.notes).toBe('Drives a taxi in Vantaa.');
  expect(profile.lesson_plan).toEqual(['Partitive after ajaa']);
});
