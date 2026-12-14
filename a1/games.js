/*
 * PuhuTansin A1 · mini-games
 * Each game receives a ctx object from app.js:
 *   ctx.body             element to render into
 *   ctx.ch               current chapter (null for the daily challenge)
 *   ctx.pool             words to practise  [[fi, en], …]
 *   ctx.allWords         every word in the course (for distractors)
 *   ctx.allLines         every dialogue line [{who, fi, en, ch}]
 *   ctx.say(text, who)   speak Finnish
 *   ctx.canHear()        true when Finnish speech is available
 *   ctx.progress(0..1)   progress bar
 *   ctx.hearts(n)        show lives
 *   ctx.right(xp)        correct answer (combo, sound, XP)
 *   ctx.wrong()          wrong answer (breaks combo, sound)
 *   ctx.gain(xp, label)  bonus XP
 *   ctx.end({title, text, stars})
 *   ctx.onQuit(fn)       cleanup when the player leaves
 * Learning design: retrieval practice (recall over re-reading), immediate
 * feedback with the right answer, spaced review in the daily challenge, and
 * short rounds (1–3 minutes) that fit a busy day.
 */
window.PT_GAMES = (() => {
  'use strict';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const pick = (a, n) => shuffle(a).slice(0, n);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const SPEAKER = '<svg viewBox="0 0 24 24" width="34" height="34" aria-hidden="true"><path fill="currentColor" d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/></svg>';
  const starsFor = (lives, max) => lives === max ? 3 : lives >= 2 ? 2 : lives >= 1 ? 1 : 0;   // 0 stars = level not won

  /* Pari · match Finnish and English pairs against the clock */
  function match(ctx) {
    const words = pick(ctx.pool.filter(w => w[0].length <= 24 && w[1].length <= 28), 6);
    const tiles = shuffle(words.flatMap((w, k) => [{ k, t: w[0], fi: true }, { k, t: w[1], fi: false }]));
    let left = words.length, sel = null, misses = 0;
    const t0 = Date.now();
    ctx.body.innerHTML = `<p class="gq">Yhdistä parit <span>Match the pairs</span></p>
      <div class="tiles">${tiles.map((x, i) => `<button class="tile ${x.fi ? 'fi' : ''}" data-i="${i}">${esc(x.t)}</button>`).join('')}</div>
      <p class="gclock" id="gClock">0 s</p>`;
    const timer = setInterval(() => { const el = document.getElementById('gClock'); if (el) el.textContent = Math.floor((Date.now() - t0) / 1000) + ' s'; }, 500);
    ctx.onQuit(() => clearInterval(timer));
    ctx.body.querySelector('.tiles').addEventListener('click', e => {
      const b = e.target.closest('.tile'); if (!b || b.disabled) return;
      const x = tiles[b.dataset.i];
      if (x.fi) ctx.say(x.t);
      if (!sel) { sel = b; b.classList.add('sel'); return; }
      if (sel === b) { b.classList.remove('sel'); sel = null; return; }
      const y = tiles[sel.dataset.i];
      if (y.k === x.k && y.fi !== x.fi) {
        [sel, b].forEach(z => { z.classList.remove('sel'); z.classList.add('gone'); z.disabled = true; });
        sel = null; left--; ctx.right(10); ctx.progress(1 - left / words.length);
        if (!left) {
          clearInterval(timer);
          const s = Math.floor((Date.now() - t0) / 1000);
          ctx.gain(s < 30 ? 30 : s < 60 ? 15 : 5, 'Speed bonus');
          ctx.end({ title: 'Kaikki parit!', text: `All pairs in ${s} seconds with ${misses} ${misses === 1 ? 'miss' : 'misses'}.`, stars: misses === 0 ? 3 : misses <= 2 ? 2 : 1 });
        }
      } else {
        misses++; ctx.wrong();
        const a = sel; sel = null;
        [a, b].forEach(z => z.classList.add('shake'));
        setTimeout(() => [a, b].forEach(z => z.classList.remove('shake', 'sel')), 420);
      }
    });
  }

  /* shared engine for multiple-choice rounds with lives */
  async function choiceRounds(ctx, rounds, render) {
    let lives = 3, done = 0;
    ctx.hearts(lives);
    for (const r of rounds) {
      if (lives <= 0) break;
      const ok = await render(r);
      done++;
      if (!ok) { lives--; ctx.hearts(lives); }
      ctx.progress(done / rounds.length);
    }
    return { lives, done };
  }
  function ask(ctx, html, options, correct, after) {
    return new Promise(resolve => {
      ctx.body.innerHTML = html + `<div class="opts">${options.map((o, j) => `<button class="opt" data-j="${j}">${esc(o)}</button>`).join('')}</div><div class="gfb" id="gFb"></div>`;
      const rep = ctx.body.querySelector('[data-replay]');
      if (rep) rep.onclick = () => ctx.say(rep.dataset.replay);
      const box = ctx.body.querySelector('.opts');
      box.addEventListener('click', async function h(e) {
        const b = e.target.closest('.opt'); if (!b) return;
        box.removeEventListener('click', h);
        const btns = ctx.body.querySelectorAll('.opt'); btns.forEach(x => { x.disabled = true; });
        const ok = Number(b.dataset.j) === correct;
        btns[correct].classList.add('right');
        if (ok) ctx.right(10); else { b.classList.add('miss'); ctx.wrong(); }
        if (after) document.getElementById('gFb').innerHTML = after;
        await wait(ok ? 900 : 1900);
        resolve(ok);
      });
    });
  }

  /* Kuuntele · hear a word, pick its meaning */
  async function listen(ctx) {
    const hear = ctx.canHear();
    const words = pick(ctx.pool, 8);
    const res = await choiceRounds(ctx, words, w => {
      const opts = shuffle([w, ...pick(ctx.allWords.filter(x => x[1] !== w[1] && x[0] !== w[0]), 3)]);
      const head = hear
        ? `<p class="gq">Kuuntele ja valitse <span>Listen and choose the meaning</span></p><button class="speak" data-replay="${esc(w[0])}" aria-label="Play again">${SPEAKER}</button>`
        : `<p class="gq">Lue ja valitse <span>Your device has no Finnish voice, so read the word</span></p><div class="gword">${esc(w[0])}</div>`;
      if (hear) setTimeout(() => ctx.say(w[0]), 150);
      return ask(ctx, head, opts.map(o => o[1]), opts.indexOf(w), `<span class="fiw">${esc(w[0])}</span> = ${esc(w[1])}`);
    });
    ctx.end({ title: res.lives > 0 ? 'Hyvä korva!' : 'Peli loppui', text: res.lives > 0 ? 'Great listening. Words you hear often stick faster.' : 'Out of lives. Try again, the words come back in a new order.', stars: starsFor(res.lives, 3) });
  }

  /* Lause · build a sentence from word tiles */
  async function build(ctx) {
    const src = ctx.ch ? ctx.ch.dialogue.map(l => ({ fi: l[1], en: l[2] })) : ctx.allLines;
    const lines = pick(src.filter(l => { const n = l.fi.split(/\s+/).length; return n >= 3 && n <= 9; }), 5);
    const res = await choiceRounds(ctx, lines, line => new Promise(resolve => {
      const target = line.fi.split(/\s+/);
      const bank = shuffle(target.map((t, i) => ({ t, i })));
      const built = [];
      const draw = () => {
        ctx.body.innerHTML = `<p class="gq">Rakenna lause <span>Build the sentence</span></p><p class="gen">${esc(line.en)}</p>
          <div class="answer" id="gAns">${built.map((x, j) => `<button class="chipw" data-out="${j}">${esc(x.t)}</button>`).join('') || '<span class="mut">Tap the words in order</span>'}</div>
          <div class="bank">${bank.map((x, j) => `<button class="chipw" data-in="${j}" ${built.includes(x) ? 'disabled' : ''}>${esc(x.t)}</button>`).join('')}</div>
          <div class="row" style="justify-content:center;margin-top:14px"><button class="pri" id="gCheck" ${built.length === target.length ? '' : 'disabled'}>Tarkista</button></div><div class="gfb" id="gFb"></div>`;
      };
      draw();
      const onClick = async e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.in != null) { const x = bank[b.dataset.in]; built.push(x); ctx.say(x.t.replace(/[.,!?]/g, '')); draw(); }
        else if (b.dataset.out != null) { built.splice(Number(b.dataset.out), 1); draw(); }
        else if (b.id === 'gCheck') {
          ctx.body.removeEventListener('click', onClick);
          const ok = built.map(x => x.t).join(' ') === line.fi;
          if (ok) ctx.right(15); else ctx.wrong();
          document.getElementById('gAns').classList.add(ok ? 'good' : 'bad');
          document.getElementById('gFb').innerHTML = ok ? '<span class="ok">Oikein!</span>' : `<span class="pen">${esc(line.fi)}</span>`;
          ctx.say(line.fi);
          await wait(ok ? 1200 : 2600);
          resolve(ok);
        }
      };
      ctx.body.addEventListener('click', onClick);
    }));
    ctx.end({ title: res.lives > 0 ? 'Lauseet valmiina!' : 'Peli loppui', text: 'Building sentences trains word order and endings together.', stars: starsFor(res.lives, 3) });
  }

  /* Missio · role-play the dialogue: choose what to say */
  async function mission(ctx) {
    const d = ctx.ch.dialogue;
    const me = d.filter(l => l[0] === 'Rina').length ? 'Rina' : d[1][0];
    const others = ctx.allLines.filter(l => l.who === me && l.ch !== ctx.ch.id);
    let lives = 3, steps = 0;
    const mine = d.filter(l => l[0] === me).length;
    ctx.hearts(lives);
    const log = [];
    const drawLog = extra => {
      ctx.body.innerHTML = `<p class="gq">Missio: ${esc(ctx.ch.en)} <span>You are ${esc(me)}. Choose what to say.</span></p>
        <div class="mlog">${log.map(l => `<div class="mb ${l.me ? 'me' : ''}"><b>${esc(l.who)}</b>${esc(l.fi)}<small>${esc(l.en)}</small></div>`).join('')}</div>${extra || ''}`;
      const m = ctx.body.querySelector('.mlog'); m.scrollTop = m.scrollHeight;
    };
    for (const l of d) {
      if (ctx.quit) return;
      if (l[0] !== me) {
        log.push({ who: l[0], fi: l[1], en: l[2] }); drawLog('<p class="mut" style="text-align:center">…</p>');
        ctx.say(l[1], l[0]); await wait(Math.min(3200, 900 + l[1].length * 45));
        continue;
      }
      const opts = shuffle([l[1], ...pick(others, 2).map(o => o.fi)]);
      const ok = await new Promise(resolve => {
        drawLog(`<div class="opts col">${opts.map((o, j) => `<button class="opt" data-j="${j}">${esc(o)}</button>`).join('')}</div>`);
        const box = ctx.body.querySelector('.opts');
        box.addEventListener('click', async function h(e) {
          const b = e.target.closest('.opt'); if (!b) return;
          box.removeEventListener('click', h);
          const good = opts[b.dataset.j] === l[1];
          ctx.body.querySelectorAll('.opt').forEach(x => { x.disabled = true; if (x.textContent === l[1]) x.classList.add('right'); });
          if (good) ctx.right(10); else { b.classList.add('miss'); ctx.wrong(); }
          await wait(good ? 500 : 1500);
          resolve(good);
        });
      });
      steps++; ctx.progress(steps / mine);
      if (!ok) { lives--; ctx.hearts(lives); }
      log.push({ who: me, fi: l[1], en: l[2], me: true }); drawLog(); ctx.say(l[1], me);
      if (lives <= 0) break;
      await wait(Math.min(2600, 700 + l[1].length * 40));
    }
    if (lives > 0) ctx.gain(30, 'Mission complete');
    ctx.end({ title: lives > 0 ? 'Missio suoritettu!' : 'Missio epäonnistui', text: lives > 0 ? 'You got through the whole conversation.' : 'Too many wrong replies. Read the dialogue once more and try again.', stars: starsFor(lives, 3), mission: lives > 0 });
  }

  /* Päivän haaste · daily mixed review of due words in both directions */
  async function daily(ctx) {
    const words = ctx.pool.slice(0, 10);
    const res = await choiceRounds(ctx, words, w => {
      const toEn = Math.random() < 0.5;
      const opts = shuffle([w, ...pick(ctx.allWords.filter(x => x[1] !== w[1] && x[0] !== w[0]), 3)]);
      const head = `<p class="gq">Päivän haaste <span>${toEn ? 'What does it mean?' : 'How do you say it in Finnish?'}</span></p><div class="gword">${esc(toEn ? w[0] : w[1])}</div>`;
      if (toEn) setTimeout(() => ctx.say(w[0]), 150);
      return ask(ctx, head, opts.map(o => toEn ? o[1] : o[0]), opts.indexOf(w), `<span class="fiw">${esc(w[0])}</span> = ${esc(w[1])}`).then(ok => { ctx.review(w, ok); return ok; });
    });
    if (res.lives > 0) ctx.gain(40, 'Daily challenge');
    ctx.end({ title: res.lives > 0 ? 'Haaste suoritettu!' : 'Huomenna uudestaan', text: 'Daily review moves words into long-term memory.', stars: starsFor(res.lives, 3), daily: res.lives > 0 });
  }

  return {
    list: [
      { id: 'match', fi: 'Pari', en: 'Match pairs against the clock', run: match },
      { id: 'listen', fi: 'Kuuntele', en: 'Hear a word, pick its meaning', run: listen },
      { id: 'build', fi: 'Lause', en: 'Build sentences from tiles', run: build },
      { id: 'mission', fi: 'Missio', en: 'Role-play the dialogue', run: mission }
    ],
    daily
  };
})();
