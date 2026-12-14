// Agent harness (agent/harness.js): validation, conversation shaping, the
// tool wrapper and the tool budget. These run in Node, without a browser.
const { test } = require('@playwright/test');
const assert = require('node:assert/strict');
const { createAgent, validate, toMessages } = require('../agent/harness.js');

// A stand-in for the `sample` capability that plays back a script of tool calls.
const scripted = (calls, reply = 'Valmis!') => async (messages, opts) => {
  const results = [];
  for (const [name, input] of calls) {
    const tool = opts.tools.find(t => t.name === name);
    try { results.push(await tool.execute(input)); } catch (e) { results.push({ error: e.message }); }
  }
  return { text: reply, results, messages };
};

test('validate checks types, required fields, enums and limits', () => {
  const schema = {
    type: 'object', required: ['a', 'list'],
    properties: { a: { type: 'integer', minimum: 1, maximum: 9 }, b: { type: 'string', enum: ['x', 'y'] }, list: { type: 'array', maxItems: 2, items: { type: 'string' } } },
  };
  assert.deepEqual(validate(schema, { a: 3, list: ['q'] }), []);
  assert.match(validate(schema, { list: [] }).join(), /input\.a is required/);
  assert.match(validate(schema, { a: 12, list: [] }).join(), /at most 9/);
  assert.match(validate(schema, { a: 1.5, list: [] }).join(), /should be integer/);
  assert.match(validate(schema, { a: 1, b: 'z', list: [] }).join(), /one of x, y/);
  assert.match(validate(schema, { a: 1, list: ['a', 'b', 'c'] }).join(), /at most 2 items/);
  assert.match(validate(schema, { a: 1, list: [4] }).join(), /input\.list\[0\] should be string/);
});

test('toMessages drops a leading greeting, merges same-side turns and adds the instructions', () => {
  const m = toMessages([
    { role: 'assistant', content: 'Hei!' },
    { role: 'user', content: 'one' }, { role: 'user', content: 'two' },
    { role: 'assistant', content: 'reply' }, { role: 'user', content: 'three' },
  ], 'RULES', 16);
  assert.equal(m.length, 3);
  assert.equal(m[0].role, 'user');
  assert.match(m[0].content, /^<tutor_instructions>\nRULES\n<\/tutor_instructions>\n\none\n\ntwo$/);
  assert.equal(m[2].content, 'three');
  assert.throws(() => toMessages([{ role: 'user', content: 'a' }, { role: 'assistant', content: 'b' }], 'R', 16), /end with a message from the learner/);
});

test('tools run with valid input, and invalid input never reaches run()', async () => {
  let ran = 0;
  const tools = [{ name: 'add', description: 'add', inputSchema: { type: 'object', properties: { n: { type: 'integer' } }, required: ['n'] }, run: ({ n }) => { ran++; return { sum: n + 1 }; } }];
  const events = [];
  const agent = createAgent({ sample: scripted([['add', { n: 1 }], ['add', { n: 'x' }]]), instructions: 'I', tools, onEvent: e => events.push(e.type) });
  const r = await agent.run([{ role: 'user', content: 'hi' }]);
  assert.equal(r.text, 'Valmis!');
  assert.equal(ran, 1);
  assert.deepEqual(r.trace[0].result, { sum: 2 });
  assert.match(r.trace[1].error, /should be integer/);
  assert.deepEqual(events, ['turn_start', 'tool_start', 'tool_end', 'tool_error', 'turn_end']);
});

test('a tool that throws becomes an error result, and the tool budget is enforced', async () => {
  const tools = [
    { name: 'boom', description: '', inputSchema: { type: 'object' }, run: () => { throw new Error('No mission is active.'); } },
    { name: 'ok', description: '', inputSchema: { type: 'object' }, run: () => 1 },
  ];
  const sample = async (messages, opts) => {
    const out = [];
    for (const name of ['boom', 'ok', 'ok', 'ok']) { try { out.push(await opts.tools.find(t => t.name === name).execute({})); } catch (e) { out.push(e.message); } }
    return { text: JSON.stringify(out) };
  };
  const agent = createAgent({ sample, instructions: 'I', tools, maxToolCalls: 3 });
  const out = JSON.parse((await agent.run([{ role: 'user', content: 'go' }])).text);
  assert.equal(out[0], 'No mission is active.');
  assert.equal(out[1], 1);
  assert.match(out[3], /Tool limit reached/);
});
