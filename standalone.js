/*
 * PuhuTansin standalone adapter
 *
 * PuhuTansin is built as a Claude artifact. On claude.ai the page gets AI,
 * speech and storage through `window.claude.use(...)`. This file supplies the
 * parts it can when the page runs anywhere else (GitHub Pages, a local server):
 *
 *   sample     -> Claude Messages API, called from the browser with the
 *                 visitor's own Anthropic API key (kept in localStorage only).
 *                 With `tools` it runs the agent loop (see agent/harness.js).
 *   dictation  -> the browser's Web Speech API (Chrome, Edge, Safari)
 *   tts        -> not provided: the app falls back to speechSynthesis itself
 *   db, user   -> not provided: the app falls back to localStorage itself
 *
 * When the page is opened inside claude.ai, `window.claude` already exists
 * and this file does nothing.
 */
(() => {
  if (window.claude && window.claude.use) return;

  const KEY = 'puhutansin-anthropic-key';
  const MODEL = 'claude-opus-5-5';
  const getKey = () => { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } };

  let clientP = null;
  const client = () => clientP ??= import('https://esm.sh/@anthropic-ai/sdk')
    .then(({ default: Anthropic }) => new Anthropic({ apiKey: getKey(), dangerouslyAllowBrowser: true }));

  const toError = e => {
    if (e && e.status === 429) return { code: 'rate_limited', message: 'Rate limited' };
    if (e && e.status === 401) return { message: 'The API key was not accepted. Use the key button to change it.' };
    if (e && e.name === 'AbortError') return { code: 'aborted', message: 'Stopped.' };
    return { message: (e && e.message) || 'Could not reach Claude.' };
  };

  // Same shape as the claude.ai `sample` capability:
  //   sample(input, { tools, onText, signal, modelTier })  ->  { text, truncated }
  // `input` is a prompt string or [{ role, content }] ending on the user.
  // With `tools` ([{ name, description, inputSchema, execute }]) this runs the
  // agent loop: Claude asks for a tool, the page runs it, the result goes back,
  // until Claude answers in text.
  const MAX_STEPS = 16;
  async function sample(input, opts = {}) {
    const c = await client();
    const tools = opts.tools || [];
    const messages = typeof input === 'string' ? [{ role: 'user', content: input }] : input.map(m => ({ role: m.role, content: m.content }));
    const params = {
      model: MODEL,
      max_tokens: 64000,
      output_config: { effort: opts.modelTier === 'fast' || opts.modelTier === 'quick' ? 'low' : 'medium' },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      cache_control: { type: 'ephemeral' },
    };
    if (tools.length) {
      params.tools = tools.map(t => ({
        name: t.name,
        description: t.description,
        input_schema: t.inputSchema || { type: 'object', properties: {} },
        eager_input_streaming: true,
      }));
    }
    let text = '', retries = 0;
    for (let step = 0; step < MAX_STEPS; step++) {
      let msg, turnText = '';
      try {
        const stream = c.beta.messages.stream({ ...params, messages }, { signal: opts.signal });
        stream.on('text', delta => {
          turnText += delta;
          if (opts.onText) opts.onText({ text: text + turnText, delta });
        });
        msg = await stream.finalMessage();
        retries = 0;
      } catch (e) {
        // A tool input that could not be parsed, or a dropped connection, is
        // retried; errors from the API itself are not.
        if ((e && e.status) || (e && e.name === 'AbortError') || retries++ >= 2) throw toError(e);
        continue;
      }
      if (msg.stop_reason === 'refusal') throw { message: 'The teacher could not answer that one. Try again.', text };
      text += msg.content.filter(b => b.type === 'text').map(b => b.text).join('');
      const uses = msg.content.filter(b => b.type === 'tool_use');
      if (msg.stop_reason === 'pause_turn') { messages.push({ role: 'assistant', content: msg.content }); continue; }
      if (!uses.length) return { text, truncated: msg.stop_reason === 'max_tokens' };
      if (msg.stop_reason === 'max_tokens') throw { message: 'The answer was too long. Try again.', text };
      messages.push({ role: 'assistant', content: msg.content });
      const results = [];
      for (const u of uses) {
        const tool = tools.find(t => t.name === u.name);
        try {
          if (!tool) throw new Error(`Unknown tool ${u.name}`);
          const out = await tool.execute(u.input);
          results.push({ type: 'tool_result', tool_use_id: u.id, content: typeof out === 'string' ? out : JSON.stringify(out) });
        } catch (e) {
          results.push({ type: 'tool_result', tool_use_id: u.id, content: String((e && e.message) || e), is_error: true });
        }
      }
      messages.push({ role: 'user', content: results });
      if (text && !/\s$/.test(text)) text += '\n\n';
    }
    throw { message: 'The teacher took too many steps. Try a simpler question.', text };
  }

  function dictation() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return null;
    const finals = [], states = [];
    let rec = null;
    const emit = state => states.forEach(f => f({ state }));
    return {
      onFinal: f => finals.push(f),
      onState: f => states.push(f),
      start: () => new Promise((resolve, reject) => {
        rec = new SR();
        rec.lang = 'fi-FI';
        rec.continuous = true;
        rec.interimResults = false;
        rec.onresult = ev => {
          for (let i = ev.resultIndex; i < ev.results.length; i++) {
            if (ev.results[i].isFinal) finals.forEach(f => f({ text: ev.results[i][0].transcript.trim() }));
          }
        };
        rec.onstart = () => { emit('listening'); resolve(); };
        rec.onend = () => emit('idle');
        rec.onerror = ev => {
          emit('idle');
          if (ev.error === 'not-allowed') reject({ code: 'not_granted' });
        };
        rec.start();
      }),
      stop: async () => { if (rec) rec.stop(); },
    };
  }

  window.PT_STANDALONE = true;
  window.claude = {
    use(name) {
      if (name === 'sample') return Promise.resolve(getKey() ? sample : null);
      if (name === 'dictation') return Promise.resolve(dictation());
      return Promise.resolve(null);
    },
  };

  // A small control to add, change or remove the API key.
  function keyButton() {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = getKey() ? 'API key ✓' : 'Add API key for AI';
    b.title = 'Your Anthropic API key stays in this browser and is sent only to api.anthropic.com.';
    b.style.cssText = 'position:fixed;right:12px;bottom:12px;z-index:50;min-height:40px;font-size:14px;box-shadow:0 2px 8px #0003';
    b.onclick = () => {
      const v = prompt('Paste your Anthropic API key to turn on the AI teacher.\nIt is stored only in this browser. Leave empty to remove it.', getKey());
      if (v === null) return;
      try { v.trim() ? localStorage.setItem(KEY, v.trim()) : localStorage.removeItem(KEY); } catch {}
      location.reload();
    };
    document.body.appendChild(b);
  }
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', keyButton) : keyButton();
})();
