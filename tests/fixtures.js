// Shared test setup for PuhuTansin.
//
// Every test gets:
//  - a fixed date and fake timers (page.clock), so streaks, daily goals and
//    game timers are predictable and the tests don't have to wait in real time
//  - outside requests (fonts, CDNs, the Claude API) answered locally, so the
//    tests never touch the network
//  - a check that the page logged no errors and threw no exceptions
//
// Use `mockAI(page, reply)` before page.goto() to give the page a fake
// window.claude with an AI tutor. `reply(prompt)` returns the text the tutor
// should answer. Use it for tests of the AI tutor and any future AI agent.
const base = require('@playwright/test');

const NOW = new Date('2026-12-14T09:00:00+02:00');

const test = base.test.extend({
  page: async ({ page }, use, testInfo) => {
    const errors = [];
    page.on('pageerror', e => errors.push(`exception: ${e.message}`));
    page.on('console', m => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
    await page.route(url => url.hostname !== 'localhost', route => route.fulfill({ status: 200, body: '' }));
    await page.clock.install({ time: NOW });
    await use(page);
    if (!testInfo.annotations.some(a => a.type === 'allow-errors')) {
      base.expect(errors, 'the page logged errors').toEqual([]);
    }
  },
});

/** Give the page a fake `window.claude` whose `sample` answers with reply(prompt). */
async function mockAI(page, reply) {
  await page.exposeFunction('__ptReply', prompt => reply(prompt));
  await page.addInitScript(() => {
    window.claude = {
      use: name => Promise.resolve(name === 'sample'
        ? async input => ({ text: await window.__ptReply(typeof input === 'string' ? input : input.map(m => m.content).join('\n\n')) })
        : null),
    };
  });
}

/** Read a value from localStorage as JSON. */
const stored = (page, key) => page.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), key);

/** Let fake time pass (game delays, timers, animations). */
const wait = (page, ms) => page.clock.runFor(ms);

module.exports = { test, expect: base.expect, mockAI, stored, wait, NOW };
