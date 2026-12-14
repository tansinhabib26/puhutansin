// A scripted stand-in for the Anthropic SDK that standalone.js loads from
// esm.sh. Serve it with page.route('https://esm.sh/**', ...). Each call to
// beta.messages.stream() records its params in window.__reqs and answers with
// the next message from window.__script.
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

module.exports = { FAKE_SDK };
