/*
 * PuhuTansin A1 · app logic
 * - Works as a plain static page (GitHub Pages etc.): progress in localStorage,
 *   speech through the browser's SpeechSynthesis.
 * - Inside a Claude artifact it also uses: db (progress synced to the viewer's
 *   account), tts (Claude voice), sample (AI tutor and extra exercises).
 */
(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const fmt = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const today = () => fmt(new Date());
  const addDays = (iso, n) => { const [y, m, d] = iso.split('-').map(Number); return fmt(new Date(y, m - 1, d + n)); };
  const use = name => (window.claude && window.claude.use) ? window.claude.use(name).catch(() => null) : Promise.resolve(null);
  const norm = s => String(s).toLowerCase().replace(/[.!?,"]/g, '').replace(/\s+/g, ' ').trim();
  const C = window.COURSE;

  /* ---------- state ---------- */
  const LS_KEY = 'puhutansin-a1-v1';
  const fresh = () => ({ v: 1, ch: {}, vocab: {}, days: [], chat: [], xp: 0, today: { d: '', xp: 0 }, games: {}, badges: [], dailyDone: '', sound: true });
  let S = fresh();
  try { const t = localStorage.getItem(LS_KEY); if (t) S = Object.assign(fresh(), JSON.parse(t)); } catch (e) { /* storage unavailable */ }
  const chState = id => (S.ch[id] = S.ch[id] || { best: 0, heard: false, spoke: false });

  let ref = null, online = false, saveTimer = null, saving = false, pending = false;
  const setStore = t => { $('#store').textContent = t; };
  function save() {
    try { localStorage.setItem(LS_KEY, JSON.stringify(S)); } catch (e) { /* ignore */ }
    if (!online) return;
    clearTimeout(saveTimer); saveTimer = setTimeout(flush, 1200);
  }
  async function flush() {
    if (saving) { pending = true; return; }
    saving = true;
    try { await ref.set(JSON.parse(JSON.stringify(S))); setStore('Progress saved to your account.'); }
    catch (e) { setStore('Could not save online just now. Saved on this device.'); }
    saving = false;
    if (pending) { pending = false; flush(); }
  }
  async function initStore() {
    setStore('Progress is saved on this device.');
    const [db, user] = await Promise.all([use('db'), use('user')]);
    if (!db || !user) return;
    try {
      const id = await user.id();
      ref = db.collection('data/users/' + id).doc('a1-progress');
      let timer;
      const snap = await Promise.race([ref.get(), new Promise((_, rej) => { timer = setTimeout(() => rej(new Error('timeout')), 10000); })]);
      clearTimeout(timer);
      if (snap.exists) { S = Object.assign(fresh(), JSON.parse(JSON.stringify(snap.data()))); online = true; renderAll(); }
      else if (!(snap.metadata && snap.metadata.fromCache)) { online = true; if (Object.keys(S.ch).length) flush(); }
      setStore(online ? 'Progress saved to your account.' : 'Could not reach your saved progress. Using this device for now.');
    } catch (e) { setStore('Could not reach your saved progress. Using this device for now.'); }
  }
  const markDay = () => { const t = today(); if (!S.days.includes(t)) S.days.push(t); };

  /* chapter is done when exercises ≥ 70 %, dialogue heard and sentences spoken */
  const pct = id => { const c = chState(id); return Math.round(((c.best >= 0.7 ? 1 : c.best / 0.7) * 0.6 + (c.heard ? 0.2 : 0) + (c.spoke ? 0.2 : 0)) * 100); };
  const isDone = id => pct(id) >= 100;

  /* ---------- speech ---------- */
  const ttsP = use('tts');
  const VOICES = { Liisa: 'airy', Rina: 'rounded' };
  function browserSay(text) {
    try {
      const u = new SpeechSynthesisUtterance(text); u.lang = 'fi-FI'; u.rate = 0.85;
      const v = speechSynthesis.getVoices().find(x => /^fi/i.test(x.lang)); if (v) u.voice = v;
      speechSynthesis.cancel(); speechSynthesis.speak(u);
    } catch (e) { /* no speech available */ }
  }
  async function say(lines) {
    const list = Array.isArray(lines) ? lines : [{ text: lines }];
    const tts = await ttsP;
    try {
      if (!tts) throw new Error('no tts');
      await tts.speak(list.map(l => ({ text: l.text, voice: l.voice, language: 'fi' })), { rate: 0.85 });
    } catch (e) {
      if (e && e.code === 'viewer_stopped') return;
      browserSay(list.map(l => l.text).join(' '));
    }
  }


  /* ---------- game layer: XP, levels, streak, badges ---------- */
  const LEVELS = [['Hiiri', 'mouse'], ['Orava', 'squirrel'], ['Jänis', 'hare'], ['Kettu', 'fox'], ['Ilves', 'lynx'],
    ['Poro', 'reindeer'], ['Hirvi', 'moose'], ['Karhu', 'bear'], ['Joutsen', 'swan'], ['Mestari', 'master']];
  const need = n => 25 * (n - 1) * (n + 2);              // XP needed to reach level n: 0, 100, 250, 450, 700…
  const levelOf = xp => { let n = 1; while (xp >= need(n + 1)) n++; return n; };
  const DAILY_GOAL = 50;
  function streak() {
    let n = 0, d = today();
    if (!S.days.includes(d)) d = addDays(d, -1);
    while (S.days.includes(d)) { n++; d = addDays(d, -1); }
    return n;
  }
  const wordsKnown = () => Object.values(S.vocab).filter(v => v.box >= 3).length;
  const BADGES = [
    ['eka', 'Ensimmäinen peli', 'Play your first game', () => Object.keys(S.games).length > 0],
    ['kappale', 'Kappale valmis', 'Finish a chapter', () => C.some(c => isDone(c.id))],
    ['putki3', 'Kolme päivää', '3-day streak', () => streak() >= 3],
    ['putki7', 'Viikko putkeen', '7-day streak', () => streak() >= 7],
    ['sanat50', '50 sanaa', 'Learn 50 words', () => wordsKnown() >= 50],
    ['tahdet', 'Kolme tähteä', 'Get 3 stars in a game', () => Object.values(S.games).some(g => Object.values(g).some(v => v === 3))],
    ['missio', 'Missiomestari', 'Complete 5 missions', () => Object.values(S.games).filter(g => g.mission).length >= 5],
    ['haaste', 'Haastaja', 'Do 5 daily challenges', () => (S.dailyCount || 0) >= 5],
    ['taso5', 'Ilves', 'Reach level 5', () => levelOf(S.xp) >= 5],
    ['valmis', 'A1 valmis!', 'Finish all 9 chapters', () => C.every(c => isDone(c.id))]
  ];
  const BADGE_SVG = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M14 4h20l-4 14H18z" fill="#0a3d91"/><circle cx="24" cy="30" r="14" fill="#f4c430"/><circle cx="24" cy="30" r="9" fill="none" stroke="#13213d" stroke-width="2"/><path d="M24 24l2 4 4 .5-3 3 .8 4-3.8-2-3.8 2 .8-4-3-3 4-.5z" fill="#13213d"/></svg>';
  function renderBadges() {
    $('#badges').innerHTML = BADGES.map(b => `<div class="badge ${S.badges.includes(b[0]) ? 'on' : ''}">${BADGE_SVG}<b>${esc(b[1])}</b>${esc(b[2])}</div>`).join('');
  }
  function renderHud() {
    const lv = levelOf(S.xp), name = LEVELS[Math.min(lv, LEVELS.length) - 1];
    $('#lvlName').textContent = name[0];
    $('#lvlText').textContent = `Taso ${lv} · ${S.xp} XP`;
    const from = need(lv), to = need(lv + 1);
    $('#lvlBar').style.width = ((S.xp - from) / (to - from) * 100) + '%';
    $('#lvlNext').textContent = `${to - S.xp} XP to level ${lv + 1}`;
    const st = streak();
    $('#streak').textContent = `Putki ${st} ${st === 1 ? 'päivä' : 'päivää'}`;
    const t = S.today.d === today() ? S.today.xp : 0;
    $('#goalArc').setAttribute('stroke-dasharray', `${Math.min(100, t / DAILY_GOAL * 100)} 100`);
    $('#goalText').textContent = `${Math.min(t, 999)}/${DAILY_GOAL}`;
    $('#sound').textContent = S.sound ? 'Ääni päällä' : 'Ääni pois';
    $('#sound').setAttribute('aria-pressed', String(!!S.sound));
  }
  function toast(text) {
    const el = $('#toast'); el.textContent = text; el.hidden = false;
    clearTimeout(toast.t); toast.t = setTimeout(() => { el.hidden = true; }, 2600);
    if (!$('#stage').hidden) return;
    // outside a game, show the toast in the page body too
    const tmp = document.createElement('div'); tmp.className = 'toast'; tmp.textContent = text;
    document.body.appendChild(tmp); setTimeout(() => tmp.remove(), 2600);
  }
  function addXP(n) {
    if (!n) return;
    const before = levelOf(S.xp), goalBefore = S.today.d === today() ? S.today.xp : 0;
    S.xp += n;
    if (S.today.d !== today()) S.today = { d: today(), xp: 0 };
    S.today.xp += n;
    markDay();
    const after = levelOf(S.xp);
    if (after > before) { const nm = LEVELS[Math.min(after, LEVELS.length) - 1]; toast(`Uusi taso! Level ${after}: ${nm[0]} (${nm[1]})`); sound('level'); }
    else if (goalBefore < DAILY_GOAL && S.today.xp >= DAILY_GOAL) toast('Päivän tavoite saavutettu! Daily goal reached.');
    BADGES.forEach(b => { if (!S.badges.includes(b[0]) && b[3]()) { S.badges.push(b[0]); toast(`Uusi merkki: ${b[1]}`); } });
    save(); renderHud();
  }

  /* tiny sound effects with Web Audio (no files) */
  let actx = null;
  function sound(kind) {
    if (!S.sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const notes = kind === 'right' ? [660, 880] : kind === 'wrong' ? [220, 180] : [523, 659, 784, 1047];
      notes.forEach((f, i) => {
        const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime + i * 0.09;
        o.type = kind === 'wrong' ? 'square' : 'triangle'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
        o.connect(g).connect(actx.destination); o.start(t); o.stop(t + 0.2);
      });
    } catch (e) { /* audio not available */ }
  }
  $('#sound').onclick = () => { S.sound = !S.sound; save(); renderHud(); };

  /* ---------- game stage ---------- */
  let session = null;
  const allWords = C.flatMap(c => c.words);
  const allLines = C.flatMap(c => c.dialogue.map(l => ({ who: l[0], fi: l[1], en: l[2], ch: c.id })));
  let fiVoice = false, ttsReady = false;
  ttsP.then(t => { ttsReady = !!t; });
  function checkVoices() { try { fiVoice = speechSynthesis.getVoices().some(v => /^fi/i.test(v.lang)); } catch (e) { fiVoice = false; } }
  checkVoices();
  try { speechSynthesis.onvoiceschanged = checkVoices; } catch (e) { /* ignore */ }

  function dailyPool() {
    const reached = C.filter(c => pct(c.id) > 0 || c.id === 1).map(c => c.id);
    const words = C.filter(c => reached.includes(c.id)).flatMap(c => c.words);
    const t = today();
    const due = words.filter(w => { const v = S.vocab[w[0]]; return !v || v.due <= t; });
    const rest = words.filter(w => !due.includes(w));
    return due.sort(() => Math.random() - 0.5).concat(rest.sort(() => Math.random() - 0.5));
  }

  function play(kind, chapter) {
    const id = Symbol('game');
    session = { id, xp: 0, combo: 0, quitFns: [] };
    const ctx = {
      body: $('#sBody'), ch: chapter, allWords, allLines, quit: false,
      pool: chapter ? chapter.words : dailyPool(),
      say: (text, who) => say([{ text, voice: VOICES[who] }]),
      canHear: () => ttsReady || fiVoice,
      progress: f => { $('#sProg').style.width = Math.round(f * 100) + '%'; },
      hearts: n => { $('#sHearts').textContent = '♥'.repeat(Math.max(0, n)) + '♡'.repeat(Math.max(0, 3 - n)); },
      right: x => {
        if (session.id !== id) return;
        session.combo++;
        const mult = session.combo >= 5 ? 3 : session.combo >= 3 ? 2 : 1;
        ctx.gain(x * mult, mult > 1 ? `Combo ×${mult}` : '');
        sound('right');
      },
      wrong: () => { if (session.id !== id) return; session.combo = 0; sound('wrong'); },
      gain: (x, label) => {
        if (session.id !== id) return;
        session.xp += x; $('#sXP').textContent = session.xp + ' XP';
        const p = document.createElement('div'); p.className = 'pop'; p.textContent = `+${x} XP${label ? ' · ' + label : ''}`;
        $('#stage').appendChild(p); setTimeout(() => p.remove(), 1000);
      },
      review: (w, ok) => {
        const v = S.vocab[w[0]] || { box: 0 };
        v.box = ok ? Math.min(6, v.box + 1) : 0; v.due = addDays(today(), ok ? INTERVAL[v.box] : 0); S.vocab[w[0]] = v;
      },
      onQuit: fn => session.quitFns.push(fn),
      end: r => {
        if (session.id !== id) return;
        if (r.stars === 3) ctx.gain(20, 'Perfect');
        const key = chapter ? chapter.id : 'daily';
        S.games[key] = S.games[key] || {};
        if (chapter) S.games[key][kind] = Math.max(S.games[key][kind] || 0, r.stars);
        if (r.mission) S.games[key].mission = Math.max(S.games[key].mission || 0, r.stars);
        if (r.daily && S.dailyDone !== today()) { S.dailyDone = today(); S.dailyCount = (S.dailyCount || 0) + 1; }
        const earned = session.xp;
        addXP(earned);
        sound(r.stars >= 2 ? 'level' : 'wrong');
        ctx.body.innerHTML = `<div class="result"><div class="big3">${'★'.repeat(r.stars)}${'☆'.repeat(3 - r.stars)}</div>
          <h2>${esc(r.title)}</h2><p>${esc(r.text)}</p><p class="xp">+${earned} XP</p>
          <div class="row" style="justify-content:center;margin-top:16px"><button id="again">Pelaa uudelleen</button><button class="pri" id="done">Valmis</button></div></div>`;
        $('#again').onclick = () => play(kind, chapter);
        $('#done').onclick = closeStage;
      }
    };
    $('#sProg').style.width = '0'; $('#sHearts').textContent = ''; $('#sXP').textContent = '0 XP';
    $('#stage').hidden = false; document.body.style.overflow = 'hidden';
    session.ctx = ctx;
    const g = kind === 'daily' ? window.PT_GAMES.daily : window.PT_GAMES.list.find(x => x.id === kind).run;
    if (!chapter && ctx.pool.length < 4) { ctx.body.innerHTML = '<p>Open chapter 1 first, then come back for the daily challenge.</p>'; return; }
    g(ctx);
  }
  function closeStage() {
    if (session) { session.quitFns.forEach(f => f()); if (session.ctx) session.ctx.quit = true; session.id = null; }
    $('#stage').hidden = true; document.body.style.overflow = '';
    try { speechSynthesis.cancel(); } catch (e) { /* ignore */ }
    save(); renderMap(); if (/^#k\d$/.test(location.hash)) renderChapter(ch.id);
  }
  $('#quit').onclick = closeStage;
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#stage').hidden) closeStage(); });
  $('#games').addEventListener('click', e => { const b = e.target.closest('[data-game]'); if (b) play(b.dataset.game, ch); });
  $('#dailyBtn').onclick = () => play('daily', null);

  /* ---------- AI tutor (optional) ---------- */
  const aiP = use('sample');
  aiP.then(ai => { if (!ai) { $('#more').hidden = true; $('#send').disabled = true; $('#chatSt').textContent = 'The AI tutor is available when this page is opened on claude.ai.'; } });
  const errText = e => e && e.code === 'rate_limited' ? 'The tutor is busy. Try again in a minute.' : (e && e.message) || 'Something went wrong. Try again.';
  async function ask(prompt, json) {
    const ai = await aiP;
    if (!ai) throw { message: 'The AI tutor is not available here.' };
    const r = await ai(prompt, { cache: false });
    const t = r.text || '';
    if (!json) return t.trim();
    const i = t.indexOf('{'), j = t.lastIndexOf('}');
    if (i < 0 || j < i) throw { message: 'Could not read the answer. Try again.' };
    return JSON.parse(t.slice(i, j + 1));
  }

  /* ---------- course map ---------- */
  function renderMap() {
    const doneCount = C.filter(c => isDone(c.id)).length;
    const current = (C.find(c => !isDone(c.id)) || C[C.length - 1]).id;
    $('#progText').textContent = `${doneCount} of ${C.length} chapters done · ${S.days.length} study days`;
    renderHud(); renderBadges();
    const dueN = dailyPool().length;
    $('#dailyText').textContent = S.dailyDone === today() ? 'Done for today! Come back tomorrow for a new challenge (+40 XP).' : `10 quick questions from words you have met (${dueN} ready). Daily review is what makes words stay. +40 XP`;
    $('#map').innerHTML = `<i class="fill" style="width:${Math.max(0, current - 1) / (C.length - 1) * 89}%"></i>` +
      C.map(c => `<a class="stop ${isDone(c.id) ? 'done' : ''} ${c.id === current ? 'now' : ''}" href="#k${c.id}"><b>${c.id}</b><span>${esc(c.en)}</span></a>`).join('');
    const nc = C.find(c => c.id === current);
    $('#nextTitle').textContent = `Kappale ${nc.id}: ${nc.title}`;
    $('#nextText').textContent = `${nc.topics}. ${pct(nc.id)} % done.`;
    $('#nextBtn').href = '#k' + nc.id;
    $('#navChap').href = '#k' + nc.id;
    $('#chaps').innerHTML = C.map(c => `<a href="#k${c.id}"><div class="mut">Kappale ${c.id}</div><div class="t">${esc(c.title)}</div><div class="mut">${esc(c.en)}</div><div class="meter"><i style="width:${pct(c.id)}%"></i></div></a>`).join('');
  }

  /* ---------- chapter page ---------- */
  let ch = C[0], showEn = true, extra = null;
  const isMC = x => Array.isArray(x[1]);

  function renderChapter(id) {
    ch = C.find(c => c.id === id) || C[0];
    extra = null;
    const st = chState(ch.id);
    $('#chNum').textContent = `Kappale ${ch.id} / ${C.length}`;
    $('#chTitle').textContent = ch.title;
    $('#chTopics').textContent = `${ch.en}. ${ch.topics}.`;
    document.querySelectorAll('.jump a').forEach(a => { a.href = '#k' + ch.id; });
    $('#lines').innerHTML = ch.dialogue.map((l, i) => `<div class="line"><div class="who">${esc(l[0])}</div><div><div>${esc(l[1])}</div><div class="en" ${showEn ? '' : 'hidden'}>${esc(l[2])}</div></div><button class="sm" data-line="${i}" aria-label="Listen">▶</button></div>`).join('');
    $('#toggleEn').textContent = showEn ? 'Hide English' : 'Show English';
    $('#words').innerHTML = ch.words.map((w, i) => `<button data-word="${i}">${esc(w[0])}<span>${esc(w[1])}</span></button>`).join('');
    $('#grammar').innerHTML = ch.grammar.map(g => `<h3 style="margin-top:14px;font-size:17px">${esc(g.h)}</h3><p>${esc(g.p)}</p>${g.table ? `<div class="scroll"><table>${g.table.map(r => `<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td></tr>`).join('')}</table></div>` : ''}`).join('');
    renderExercises(ch.exercises, '#exList', 'e');
    $('#exRes').innerHTML = st.best ? `<p class="mut">Best so far: ${Math.round(st.best * 100)} %</p>` : '';
    $('#moreBox').innerHTML = '';
    $('#speak').innerHTML = ch.speak.map((s, i) => `<div class="row" style="padding:6px 0"><button class="sm" data-sp="${i}" aria-label="Listen">▶</button><span style="font-size:18px">${esc(s)}</span></div>`).join('');
    $('#spoke').checked = !!st.spoke;
    const g = S.games[ch.id] || {};
    $('#games').innerHTML = window.PT_GAMES.list.map(x => `<button data-game="${x.id}"><b>${esc(x.fi)}</b><span>${esc(x.en)}</span><span class="stars" aria-label="${g[x.id] || 0} of 3 stars">${'★'.repeat(g[x.id] || 0)}${'☆'.repeat(3 - (g[x.id] || 0))}</span></button>`).join('');
    $('#cardsLink').onclick = () => { $('#deck').value = String(ch.id); };
    $('#prevCh').hidden = ch.id === 1; $('#prevCh').href = '#k' + (ch.id - 1);
    $('#nextCh').hidden = ch.id === C.length; $('#nextCh').href = '#k' + (ch.id + 1);
  }

  function renderExercises(list, target, prefix) {
    $(target).innerHTML = list.map((x, i) => {
      const body = isMC(x)
        ? x[1].map((o, j) => `<label><input type="radio" name="${prefix}${i}" value="${j}"> ${esc(o)}</label>`).join('')
        : `<input type="text" id="${prefix}${i}" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Answer ${i + 1}">`;
      return `<div class="ex"><div>${i + 1}. ${esc(x[0])}</div><div>${body} <span id="${prefix}r${i}"></span></div></div>`;
    }).join('');
  }

  function checkExercises(list, prefix) {
    let right = 0;
    list.forEach((x, i) => {
      let ok, answer;
      if (isMC(x)) {
        const v = document.querySelector(`input[name=${prefix}${i}]:checked`);
        ok = !!v && Number(v.value) === x[2]; answer = x[1][x[2]];
      } else {
        const accepted = String(x[1]).split('|').map(norm);
        ok = accepted.includes(norm($('#' + prefix + i).value)); answer = String(x[1]).split('|')[0];
      }
      if (ok) right++;
      $(`#${prefix}r${i}`).innerHTML = ok ? '<span class="ok">Oikein!</span>' : `<span class="pen">→ ${esc(answer)}</span>${x[3] ? ` <span class="mut">${esc(x[3])}</span>` : ''}`;
    });
    return right;
  }

  $('#lines').addEventListener('click', e => {
    const b = e.target.closest('[data-line]'); if (!b) return;
    const l = ch.dialogue[b.dataset.line]; say([{ text: l[1], voice: VOICES[l[0]] }]);
  });
  $('#playAll').onclick = () => {
    say(ch.dialogue.map(l => ({ text: l[1], voice: VOICES[l[0]] })));
    if (!chState(ch.id).heard) addXP(10);
    chState(ch.id).heard = true; markDay(); save(); renderMap();
  };
  $('#toggleEn').onclick = () => { showEn = !showEn; renderChapter(ch.id); };
  $('#words').addEventListener('click', e => { const b = e.target.closest('[data-word]'); if (b) say(ch.words[b.dataset.word][0]); });
  $('#speak').addEventListener('click', e => { const b = e.target.closest('[data-sp]'); if (b) say(ch.speak[b.dataset.sp].replace(/….*$/, '').replace(/\(.*?\)/g, '')); });
  $('#spoke').onchange = e => { if (e.target.checked && !chState(ch.id).spoke) addXP(15); chState(ch.id).spoke = e.target.checked; markDay(); save(); renderMap(); };
  $('#check').onclick = () => {
    const n = ch.exercises.length, right = checkExercises(ch.exercises, 'e'), st = chState(ch.id);
    st.best = Math.max(st.best, right / n); addXP(right * 5); markDay(); save(); renderMap();
    const good = right / n >= 0.7;
    $('#exRes').innerHTML = `<div class="row" style="margin-top:10px"><span class="score ${good ? 'good' : ''}">${right}/${n}</span><span>${good ? 'Hienoa! (Great!) You passed this part.' : 'Look at the red answers, then press Try again.'}</span></div>`;
  };
  $('#retry').onclick = () => { renderExercises(ch.exercises, '#exList', 'e'); $('#exRes').innerHTML = ''; };
  document.querySelector('.jump').addEventListener('click', e => {
    const a = e.target.closest('a[data-sec]'); if (!a) return;
    e.preventDefault(); document.getElementById(a.dataset.sec).scrollIntoView({ behavior: 'smooth' });
  });

  $('#more').onclick = async () => {
    const b = $('#more'); b.disabled = true;
    $('#moreBox').innerHTML = '<p class="st">The tutor is writing new exercises…</p>';
    try {
      const j = await ask(`You are a kind Finnish teacher for a complete beginner (CEFR A1) whose first language is Bengali and who reads English.
Write 6 NEW short exercises for this chapter. Use only words and grammar from this chapter and earlier ones.
Chapter ${ch.id}: ${ch.title} (${ch.en}). Topics: ${ch.topics}.
Grammar: ${ch.grammar.map(g => g.h).join('; ')}.
Words: ${ch.words.map(w => w[0]).join(', ')}.
Mix gap-fills (a Finnish sentence with ___ and the base word in brackets) and multiple choice with 3 options.
Return ONLY JSON: {"exercises":[{"q":"...","answer":"the gap word","why":"very short English reason"},{"q":"...","options":["a","b","c"],"correct":0,"why":"..."}]}`, true);
      extra = (j.exercises || []).slice(0, 8).map(x => Array.isArray(x.options)
        ? [String(x.q), x.options.map(String), Number(x.correct) || 0, String(x.why || '')]
        : [String(x.q), String(x.answer), undefined, String(x.why || '')]);
      $('#moreBox').innerHTML = '<h3 style="margin-top:16px">Lisäharjoitukset (extra)</h3><div id="moreList"></div><button class="pri" id="checkMore" style="margin-top:8px">Tarkista</button><div id="moreRes"></div>';
      renderExercises(extra, '#moreList', 'm');
    } catch (e) { $('#moreBox').innerHTML = `<p class="st err">${esc(errText(e))}</p>`; }
    b.disabled = false;
  };
  $('#moreBox').addEventListener('click', e => {
    if (e.target.id !== 'checkMore' || !extra) return;
    const right = checkExercises(extra, 'm'); markDay(); save();
    $('#moreRes').innerHTML = `<p><span class="score ${right / extra.length >= 0.7 ? 'good' : ''}" style="font-size:32px">${right}/${extra.length}</span></p>`;
  });

  /* ---------- flashcards (Leitner boxes) ---------- */
  const INTERVAL = [0, 1, 2, 4, 8, 16, 32];
  $('#deck').innerHTML = '<option value="all">All chapters</option>' + C.map(c => `<option value="${c.id}">Kappale ${c.id}: ${esc(c.title)}</option>`).join('');
  let queue = [], card = null, flipped = false;
  function deckWords() { const v = $('#deck').value; return v === 'all' ? C.flatMap(c => c.words) : C.find(c => String(c.id) === v).words; }
  function renderDeck() {
    const t = today(), list = deckWords();
    queue = list.filter(w => { const s = S.vocab[w[0]]; return !s || s.due <= t; });
    const known = list.filter(w => (S.vocab[w[0]] || {}).box >= 3).length;
    $('#due').textContent = `${queue.length} cards to practise now · ${known} of ${list.length} words learned`;
    card = queue[0] || null; flipped = false; drawCard();
  }
  function drawCard() {
    const el = $('#card');
    if (!card) { el.innerHTML = 'Valmis!<small>Nothing left for today in this list.</small>'; return; }
    const rev = $('#rev').checked, front = rev ? card[1] : card[0], back = rev ? card[0] : card[1];
    el.innerHTML = `<div>${esc(front)}<small>${flipped ? esc(back) : 'Tap to see the answer'}</small></div>`;
  }
  function grade(knew) {
    if (!card) return;
    const s = S.vocab[card[0]] || { box: 0 };
    s.box = knew ? Math.min(6, s.box + 1) : 0;
    s.due = addDays(today(), knew ? INTERVAL[s.box] : 0);
    S.vocab[card[0]] = s;
    if (knew) addXP(5);
    queue.shift(); if (!knew) queue.push(card);
    card = queue[0] || null; flipped = false; markDay(); save(); drawCard();
    $('#due').textContent = `${queue.length} cards to practise now`;
  }
  $('#card').onclick = () => { flipped = true; drawCard(); };
  $('#card').onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); flipped = true; drawCard(); } };
  $('#yes').onclick = () => grade(true);
  $('#no').onclick = () => grade(false);
  $('#hear').onclick = () => { if (card) say(card[0]); };
  $('#deck').onchange = renderDeck;
  $('#rev').onchange = drawCard;

  /* ---------- tutor chat ---------- */
  const GREETING = { r: 't', text: 'Hei! I am your Finnish tutor. Ask me anything about Finnish in English, or write "harjoitellaan" (let\'s practise) and we will have a very simple chat in Finnish.' };
  function renderChat() {
    const msgs = [GREETING].concat(S.chat);
    $('#log').innerHTML = msgs.map(m => `<div class="msg ${m.r === 'm' ? 'me' : ''}"><div class="bub">${esc(m.text)}</div></div>`).join('');
  }
  let busy = false;
  async function send() {
    const text = $('#msg').value.trim(); if (!text || busy) return;
    busy = true; $('#send').disabled = true; $('#msg').value = '';
    S.chat.push({ r: 'm', text }); renderChat();
    $('#chatSt').className = 'st'; $('#chatSt').textContent = 'Opettaja kirjoittaa…';
    const done = C.filter(c => pct(c.id) > 0).map(c => c.id);
    const reach = done.length ? Math.max(...done) : 1;
    const history = S.chat.slice(-12).map(m => (m.r === 'm' ? 'Learner: ' : 'Tutor: ') + m.text).join('\n');
    try {
      const reply = await ask(`You are a patient, warm Finnish tutor for a complete beginner (CEFR A1). Her first language is Bengali and she reads English well.
She is working through a 9-chapter course and has reached chapter ${reach}: ${C[reach - 1].title} (${C[reach - 1].topics}).
Answer in simple English, short (under 120 words), with Finnish examples and their English meaning. If she wants to practise, write very short, simple Finnish sentences using only grammar from chapters 1 to ${reach}, add the English in brackets, and gently correct her mistakes.
Plain text only, no markdown symbols.
Conversation:
${history}
Tutor:`, false);
      S.chat.push({ r: 't', text: reply.replace(/^Tutor:\s*/i, '') });
      if (S.chat.length > 40) S.chat = S.chat.slice(-40);
      $('#chatSt').textContent = ''; markDay(); save();
    } catch (e) {
      S.chat.pop(); $('#msg').value = text;
      $('#chatSt').className = 'st err'; $('#chatSt').textContent = errText(e);
    }
    renderChat(); busy = false; $('#send').disabled = false;
  }
  $('#send').onclick = send;
  $('#msg').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } };
  $('#clear').onclick = () => { S.chat = []; save(); renderChat(); };

  /* ---------- routing ---------- */
  function route() {
    const h = location.hash.slice(1);
    const m = /^k([1-9])$/.exec(h);
    const view = m ? 'kappale' : ['kartta', 'sanat', 'opettaja'].includes(h) ? h : 'kartta';
    ['kartta', 'kappale', 'sanat', 'opettaja'].forEach(v => { $('#v-' + v).hidden = v !== view; });
    if (m) { renderChapter(Number(m[1])); window.scrollTo(0, 0); }
    if (view === 'sanat') renderDeck();
    const navTarget = m ? 'navChap' : null;
    document.querySelectorAll('nav a').forEach(a => {
      const on = navTarget ? a.id === navTarget : a.getAttribute('href') === '#' + view;
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }
  window.addEventListener('hashchange', route);

  function renderAll() { renderMap(); renderChat(); route(); }
  renderAll();
  initStore();

  /* installable app (PWA) when hosted as a normal website; ignored inside a sandboxed frame */
  if ('serviceWorker' in navigator && window.top === window && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch(() => { /* not allowed here */ });
  }
})();
