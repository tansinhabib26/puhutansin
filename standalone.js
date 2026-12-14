/*
 * PuhuTansin standalone adapter
 *
 * PuhuTansin is built as a Claude artifact. On claude.ai the page gets AI,
 * speech and storage through `window.claude.use(...)`. This file supplies the
 * parts it can when the page runs anywhere else (GitHub Pages, a local server):
 *
 *   sample     -> Claude Messages API, called from the browser with the
 *                 visitor's own Anthropic API key (kept in localStorage only)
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

  async function sample(prompt, opts = {}) {
    const c = await client();
    let r;
    try {
      r = await c.beta.messages.create({
        model: MODEL,
        max_tokens: 16000,
        output_config: { effort: opts.modelTier === 'fast' ? 'low' : 'medium' },
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        messages: [{ role: 'user', content: String(prompt) }],
      });
    } catch (e) {
      if (e && e.status === 429) throw { code: 'rate_limited', message: 'Rate limited' };
      if (e && e.status === 401) throw { message: 'The API key was not accepted. Use the key button to change it.' };
      throw { message: (e && e.message) || 'Could not reach Claude.' };
    }
    if (r.stop_reason === 'refusal') throw { message: 'The teacher could not answer that one. Try again.' };
    const text = r.content.filter(b => b.type === 'text').map(b => b.text).join('');
    return { text };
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
