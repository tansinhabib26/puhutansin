// The A1 tutor agent, run the way GitHub Pages serves it: standalone.js runs
// the tool loop in the browser. The Anthropic SDK that standalone.js loads is
// replaced by a scripted fake, so the test checks the real requests, tool
// results, UI and saved progress without an API key or network.
const { test, expect, stored } = require('./fixtures');

const LS = 'puhutansin-a1-v1';
const FAKE_SDK = `
export default class Anthropic {
  constructor() { this.beta = { messages: { stream: params => {
    window.__reqs.push(JSON.parse(JSON.stringify(params)));
    const msg = window.__script.shift();
    if (!msg) throw new Error('the test script ran out of replies');
    const handlers = [];
    return {
      on(ev, cb) { if (ev === 'text') handlers.push(cb); return this; },
      async finalMessage() {
        for (const b of msg.content) if (b.type === 'text') handlers.forEach(h => h(b.text));
        return msg;
      },
    };
  } } }; }
}`;

const tool = (id, name, input) => ({ type: 'tool_use', id, name, input });
const reply = text => ({ stop_reason: 'end_turn', content: [{ type: 'text', text }] });
const QUIZ = { title: 'Tervehdykset', chapter: 1, items: [
  { type: 'gap', prompt: 'Hyvää ___ ! (good morning)', answer: 'huomenta', explanation: 'huomen = morning', word: 'hyvää huomenta' },
  { type: 'choice', prompt: 'kiitos means…', options: ['sorry', 'thank you'], correct: 1, explanation: 'kiitos = thank you', word: 'kiitos' },
] };

async function openTutor(page, script) {
  await page.route('https://esm.sh/**', r => r.fulfill({ contentType: 'application/javascript', body: FAKE_SDK }));
  await page.addInitScript(s => {
    window.__reqs = []; window.__script = s;
    localStorage.setItem('puhutansin-anthropic-key', 'sk-test');
  }, script);
  await page.goto('/a1/#opettaja');
  await expect(page.locator('#send')).toBeEnabled();
}
async function ask(page, text) {
  await page.locator('#msg').fill(text);
  await page.locator('#send').click();
}
const requests = page => page.evaluate(() => window.__reqs);

test('without an API key the tutor explains how to turn it on', async ({ page }) => {
  await page.goto('/a1/#opettaja');
  await expect(page.locator('#chatSt')).toContainText('Add your Anthropic API key');
  await expect(page.locator('#send')).toBeDisabled();
});

test('the tutor runs tools in a loop and sends every result back', async ({ page }) => {
  await openTutor(page, [
    { stop_reason: 'tool_use', content: [tool('t1', 'get_learner_profile', {})] },
    { stop_reason: 'tool_use', content: [
      tool('t2', 'create_quiz', QUIZ),
      tool('t3', 'schedule_review', { words: [{ fi: 'moi', result: 'good' }, { fi: 'xyzzy', result: 'again' }] }),
      tool('t4', 'save_learner_notes', { notes: 'First language Bengali.', plan: ['Greetings quiz', 'Cafe role-play'] }),
      tool('t5', 'create_quiz', { title: 'bad', chapter: 1, items: [{ type: 'gap', prompt: 'no blank', answer: 'x', explanation: 'x' }, { type: 'gap', prompt: 'none', answer: 'y', explanation: 'y' }] }),
      tool('t6', 'get_chapter', { chapter: 12 }),
    ] },
    reply('Here is a short quiz on greetings.'),
  ]);
  await ask(page, 'Quiz me please');
  await expect(page.locator('#log')).toContainText('Here is a short quiz on greetings.');

  const reqs = await requests(page);
  expect(reqs).toHaveLength(3);
  expect(reqs[0].model).toBe('claude-opus-5-5');
  expect(reqs[0].tools.map(t => t.name).sort()).toEqual(['create_quiz', 'end_mission', 'get_chapter', 'get_learner_profile', 'save_learner_notes', 'schedule_review', 'start_mission', 'suggest_game']);
  expect(reqs[0].messages[0].content).toMatch(/^<tutor_instructions>[\s\S]*Quiz me please$/);
  expect(JSON.parse(reqs[1].messages.at(-1).content[0].content).current_chapter).toBe(1);

  const results = Object.fromEntries(reqs[2].messages.at(-1).content.map(r => [r.tool_use_id, r]));
  expect(Object.keys(results)).toHaveLength(5);
  expect(JSON.parse(results.t3.content).not_in_course).toEqual(['xyzzy']);
  expect(results.t5).toMatchObject({ is_error: true, content: expect.stringContaining('needs ___') });
  expect(results.t6).toMatchObject({ is_error: true, content: expect.stringContaining('at most 9') });

  await expect(page.locator('.tcard')).toHaveCount(1);
  await expect(page.locator('.tchips')).toContainText('Checked your progress');
  await expect(page.locator('.tchips')).toContainText('Wrote a quiz');
  const saved = await stored(page, LS);
  expect(saved.tutor.notes).toBe('First language Bengali.');
  expect(saved.vocab.moi.box).toBe(1);
});

test('a finished quiz is marked, updates flashcards and goes back to the tutor', async ({ page }) => {
  await openTutor(page, [
    { stop_reason: 'tool_use', content: [tool('t1', 'create_quiz', QUIZ)] },
    reply('Try this quiz.'),
    reply('Hienoa! One small fix.'),
  ]);
  await ask(page, 'Quiz me');
  await page.locator('.tcard input').fill('huomenta');
  await page.locator('.tcard select').selectOption('0');
  await page.locator('[data-quiz]').click();
  await expect(page.locator('#log')).toContainText('Hienoa! One small fix.');
  await expect(page.locator('.qres')).toContainText('1/2 · +3 XP');

  const last = (await requests(page)).at(-1).messages.at(-1).content;
  expect(last).toContain('I finished the quiz "Tervehdykset": 1/2. Mistakes: "kiitos means…": I wrote "sorry"');
  const saved = await stored(page, LS);
  expect(saved.vocab['hyvää huomenta'].box).toBe(1);
  expect(saved.vocab.kiitos.box).toBe(0);
  expect(saved.tutor.quizzes[0]).toMatchObject({ score: 1, of: 2 });
});

test('a role-play mission shows a banner and gives stars and XP when it ends', async ({ page }) => {
  await openTutor(page, [
    { stop_reason: 'tool_use', content: [tool('t1', 'start_mission', { title: 'Kahvilassa', scene: 'A cafe. I am the barista.', goal: 'Order a coffee', phrases: ['Yksi kahvi, kiitos'], chapter: 8 })] },
    reply('Hei! Mitä saisi olla? (What would you like?)'),
    { stop_reason: 'tool_use', content: [tool('t2', 'end_mission', { stars: 3, summary: 'Ordered politely.' })] },
    reply('Mahtavaa! Mission complete.'),
  ]);
  await ask(page, 'harjoitellaan kahvilassa');
  await expect(page.locator('#mission')).toContainText('Kahvilassa');
  await expect(page.locator('#mission')).toContainText('Yksi kahvi, kiitos');
  const xpBefore = (await stored(page, LS)).xp;
  await page.locator('#endMission').click();
  await expect(page.locator('#log')).toContainText('Mission complete');
  await expect(page.locator('#mission')).toBeHidden();
  const saved = await stored(page, LS);
  expect(saved.xp - xpBefore).toBe(30);
  expect(saved.tutor.missions[0]).toMatchObject({ title: 'Kahvilassa', stars: 3 });
});

test('a game button from the tutor opens that mini-game', async ({ page }) => {
  await openTutor(page, [
    { stop_reason: 'tool_use', content: [tool('t1', 'suggest_game', { game: 'match', chapter: 1 })] },
    reply('Play a quick round of Pari.'),
  ]);
  await ask(page, 'I want a game');
  await page.locator('.tgame').click();
  await expect(page.locator('#stage')).toBeVisible();
});
