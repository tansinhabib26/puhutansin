// End-to-end test of the tutor agent in the A1 page, run the way GitHub Pages
// serves it: standalone.js runs the tool loop in the browser. The Anthropic SDK
// is replaced by a scripted fake, so no API key or network is needed.
//   python3 -m http.server 8123 &   then   node tests/agent/tutor.e2e.mjs
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import assert from 'node:assert/strict';

const BASE = process.env.BASE_URL || 'http://localhost:8123';

const FAKE_SDK = `
export default class Anthropic {
  constructor(opts) { this.opts = opts; this.beta = { messages: { stream: (params) => {
    window.__reqs.push(JSON.parse(JSON.stringify(params)));
    const msg = window.__script.shift();
    if (!msg) throw new Error('script ran out');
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
const SCRIPT = [
  { stop_reason: 'tool_use', content: [tool('t1', 'get_learner_profile', {})] },
  { stop_reason: 'tool_use', content: [
    tool('t2', 'create_quiz', { title: 'Tervehdykset', chapter: 1, items: [
      { type: 'gap', prompt: 'Hyvää ___ ! (good morning)', answer: 'huomenta', explanation: 'huomen = morning', word: 'hyvää huomenta' },
      { type: 'choice', prompt: 'kiitos means…', options: ['sorry', 'thank you'], correct: 1, explanation: 'kiitos = thank you', word: 'kiitos' },
    ] }),
    tool('t3', 'schedule_review', { words: [{ fi: 'moi', result: 'good' }, { fi: 'xyzzy', result: 'again' }] }),
    tool('t4', 'start_mission', { title: 'Kahvilassa', scene: 'A cafe in Helsinki. I am the barista.', goal: 'Order a coffee', phrases: ['Yksi kahvi, kiitos'], chapter: 8 }),
    tool('t5', 'save_learner_notes', { notes: 'First language Bengali.', plan: ['Greetings quiz', 'Cafe role-play'] }),
    tool('t6', 'create_quiz', { title: 'bad', chapter: 1, items: [{ type: 'gap', prompt: 'no blank', answer: 'x', explanation: 'x' }, { type: 'gap', prompt: 'also no blank', answer: 'y', explanation: 'y' }] }),
  ] },
  { stop_reason: 'end_turn', content: [{ type: 'text', text: 'Here is a short quiz on greetings.' }] },
  { stop_reason: 'end_turn', content: [{ type: 'text', text: 'Hienoa! One small fix.' }] },
];

const browser = await chromium.launch();
const page = await browser.newPage();
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.route('https://esm.sh/**', r => r.fulfill({ contentType: 'application/javascript', body: FAKE_SDK }));
await page.addInitScript(script => {
  window.__reqs = []; window.__script = script;
  localStorage.setItem('puhutansin-anthropic-key', 'sk-test');
}, SCRIPT);

await page.goto(BASE + '/a1/#opettaja');
await page.waitForFunction(() => !document.querySelector('#send').disabled);
await page.fill('#msg', 'Quiz me please');
await page.click('#send');
await page.waitForSelector('.tcard');

const reqs = await page.evaluate(() => window.__reqs);
assert.equal(reqs.length, 3, 'three API calls in the first turn');
const r0 = reqs[0];
assert.equal(r0.model, 'claude-opus-5-5');
assert.deepEqual(r0.tools.map(t => t.name).sort(), ['create_quiz', 'end_mission', 'get_chapter', 'get_learner_profile', 'save_learner_notes', 'schedule_review', 'start_mission', 'suggest_game']);
assert.match(r0.messages[0].content, /^<tutor_instructions>/);
// The profile went back as a tool result.
const profile = JSON.parse(reqs[1].messages.at(-1).content[0].content);
assert.equal(profile.current_chapter, 1);
// Second batch: every call answered in one user message, errors marked.
const results = reqs[2].messages.at(-1).content;
assert.equal(results.length, 5);
assert.ok(results.every(r => r.type === 'tool_result'));
const byId = Object.fromEntries(results.map(r => [r.tool_use_id, r]));
assert.deepEqual(JSON.parse(byId.t3.content).not_in_course, ['xyzzy']);
assert.equal(byId.t6.is_error, true);
assert.match(byId.t6.content, /needs ___/);

// The UI shows the reply, the tool chips, the quiz card and the mission banner.
assert.equal(await page.locator('.tcard').count(), 1, 'only the valid quiz is shown');
assert.match(await page.textContent('#log'), /Here is a short quiz on greetings/);
assert.match(await page.textContent('.tchips'), /Checked your progress.*Wrote a quiz/);
assert.match(await page.textContent('#mission'), /Kahvilassa/);
const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('puhutansin-a1-v1')));
assert.equal(saved.tutor.notes, 'First language Bengali.');
assert.equal(saved.vocab.moi.box, 1);

// Answer the quiz: one right, one wrong. The result goes back to the tutor.
await page.fill('.tcard input', 'huomenta');
await page.selectOption('.tcard select', '0');
await page.click('[data-quiz]');
await page.waitForFunction(() => /Hienoa! One small fix/.test(document.querySelector('#log').textContent));
const followUp = await page.evaluate(() => window.__reqs.at(-1).messages.at(-1).content);
assert.match(followUp, /I finished the quiz "Tervehdykset": 1\/2\. Mistakes: "kiitos means…": I wrote "sorry"/);
const after = await page.evaluate(() => JSON.parse(localStorage.getItem('puhutansin-a1-v1')));
assert.equal(after.vocab['hyvää huomenta'].box, 1);
assert.equal(after.vocab.kiitos.box, 0);
assert.equal(after.tutor.quizzes[0].score, 1);
assert.match(await page.textContent('.qres'), /1\/2 · \+3 XP/);

await page.screenshot({ path: process.env.SHOT || '/tmp/tutor.png', fullPage: false });
assert.deepEqual(errors, []);
await browser.close();
console.log('tutor e2e: ok');
