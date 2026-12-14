/*
 * PuhuTansin agent harness
 *
 * A small, dependency-free agent harness for the AI tutor. It turns a chat into
 * an agent loop: Claude reads the learner's saved progress, looks up the
 * course, writes quizzes, schedules spaced-repetition reviews and runs
 * role-play missions by calling tools that the page defines.
 *
 * The harness talks to Claude only through the `sample` capability:
 *
 *   const sample = await window.claude.use('sample');
 *   await sample(messages, { tools, onText, signal })
 *
 * - On claude.ai (the page runs as a Claude artifact) the host provides
 *   `sample` and runs the tool loop itself.
 * - Anywhere else (GitHub Pages, localhost) ../standalone.js provides the same
 *   function and runs the loop in the browser against the Claude Messages API
 *   with the visitor's own API key.
 *
 * So the same tutor code runs in both places, with no server.
 *
 * A tool is { name, description, inputSchema, run(input) }. `run` returns a
 * small JSON-serialisable value, or throws an Error whose message Claude sees.
 * Inputs are checked against `inputSchema` before `run` is called, because a
 * model's tool input is untrusted until it has been validated.
 */
(() => {
  'use strict';

  /* ---------- input validation (the JSON Schema subset the tools use) ---------- */
  function check(schema, value, path, errors) {
    if (!schema) return;
    const t = schema.type;
    const is = {
      object: v => v !== null && typeof v === 'object' && !Array.isArray(v),
      array: Array.isArray,
      string: v => typeof v === 'string',
      number: v => typeof v === 'number' && Number.isFinite(v),
      integer: Number.isInteger,
      boolean: v => typeof v === 'boolean',
    };
    if (t && is[t] && !is[t](value)) { errors.push(`${path} should be ${t}`); return; }
    if (schema.enum && !schema.enum.includes(value)) errors.push(`${path} should be one of ${schema.enum.join(', ')}`);
    if (t === 'string') {
      if (schema.minLength != null && value.length < schema.minLength) errors.push(`${path} is too short`);
      if (schema.maxLength != null && value.length > schema.maxLength) errors.push(`${path} is longer than ${schema.maxLength} characters`);
    }
    if ((t === 'number' || t === 'integer')) {
      if (schema.minimum != null && value < schema.minimum) errors.push(`${path} should be at least ${schema.minimum}`);
      if (schema.maximum != null && value > schema.maximum) errors.push(`${path} should be at most ${schema.maximum}`);
    }
    if (t === 'array') {
      if (schema.minItems != null && value.length < schema.minItems) errors.push(`${path} needs at least ${schema.minItems} items`);
      if (schema.maxItems != null && value.length > schema.maxItems) errors.push(`${path} allows at most ${schema.maxItems} items`);
      value.forEach((v, i) => check(schema.items, v, `${path}[${i}]`, errors));
    }
    if (t === 'object') {
      (schema.required || []).forEach(k => { if (value[k] === undefined) errors.push(`${path}.${k} is required`); });
      Object.entries(schema.properties || {}).forEach(([k, s]) => { if (value[k] !== undefined) check(s, value[k], `${path}.${k}`, errors); });
    }
  }
  function validate(schema, value) {
    const errors = [];
    check(schema, value, 'input', errors);
    return errors;
  }

  /* ---------- conversation shaping ---------- */
  // The Messages API wants turns that alternate and start and end with the
  // user. The app's chat log may start with a greeting from the tutor and may
  // hold two messages from the same side in a row, so tidy it up here.
  function toMessages(history, instructions, maxHistory) {
    const turns = [];
    history.slice(-maxHistory).forEach(m => {
      const role = m.role === 'assistant' ? 'assistant' : 'user';
      const content = String(m.content || '').trim();
      if (!content) return;
      const last = turns[turns.length - 1];
      if (last && last.role === role) last.content += '\n\n' + content;
      else turns.push({ role, content });
    });
    while (turns.length && turns[0].role !== 'user') turns.shift();
    if (!turns.length || turns[turns.length - 1].role !== 'user') throw new Error('The conversation must end with a message from the learner.');
    // `sample` is memoryless and has no separate system prompt, so the
    // tutor's standing instructions travel at the start of the first turn.
    turns[0] = { role: 'user', content: `<tutor_instructions>\n${instructions}\n</tutor_instructions>\n\n${turns[0].content}` };
    return turns;
  }

  /* ---------- the agent ---------- */
  function createAgent({ sample, instructions, tools, maxHistory = 16, maxToolCalls = 12, modelTier = 'default', onEvent = () => {} }) {
    if (typeof sample !== 'function') throw new Error('createAgent needs a sample function.');
    const byName = new Map(tools.map(t => [t.name, t]));
    if (byName.size !== tools.length) throw new Error('Tool names must be unique.');

    async function run(history, { onText, signal } = {}) {
      const trace = [];
      let calls = 0;
      const wrapped = tools.map(tool => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
        execute: async input => {
          const step = { tool: tool.name, input };
          trace.push(step);
          if (++calls > maxToolCalls) {
            step.error = 'tool budget used up';
            throw new Error(`Tool limit reached (${maxToolCalls} calls in one reply). Answer the learner now with what you have.`);
          }
          const errors = validate(tool.inputSchema, input);
          if (errors.length) {
            step.error = errors.join('; ');
            onEvent({ type: 'tool_error', name: tool.name, error: step.error });
            throw new Error(`Invalid input for ${tool.name}: ${step.error}. Fix the input and call the tool again.`);
          }
          onEvent({ type: 'tool_start', name: tool.name, input });
          try {
            const result = await tool.run(input);
            step.result = result;
            onEvent({ type: 'tool_end', name: tool.name, input, result });
            return result === undefined ? { ok: true } : result;
          } catch (e) {
            step.error = (e && e.message) || String(e);
            onEvent({ type: 'tool_error', name: tool.name, error: step.error });
            throw new Error(step.error);
          }
        },
      }));

      const messages = toMessages(history, instructions, maxHistory);
      onEvent({ type: 'turn_start' });
      const r = await sample(messages, { tools: wrapped, onText, signal, modelTier, cache: false });
      const text = String((r && r.text) || '').trim();
      onEvent({ type: 'turn_end', text, trace });
      return { text, trace, truncated: !!(r && r.truncated) };
    }

    return { run, tools: [...byName.keys()] };
  }

  const api = { createAgent, validate, toMessages };
  if (typeof window !== 'undefined') window.PT_AGENT = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
