/*
 * PuhuTansin A1 · AI tutor agent
 *
 * The Opettaja (tutor) tab. The tutor is an agent built on ../agent/harness.js:
 * each reply can call the tools below to read the learner's saved progress,
 * look up the course, write a quiz, schedule word reviews, keep a lesson plan
 * and run role-play missions. All tools work on the app's own saved state, so
 * nothing leaves the browser except the conversation with Claude.
 *
 * app.js calls PT_TUTOR.mount(app) with the small API it shares (state,
 * saving, XP, course data, games). Without the `sample` capability the tab
 * explains how to turn the tutor on and everything else keeps working.
 */
(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const norm = s => String(s).toLowerCase().replace(/[.!?,"]/g, '').replace(/\s+/g, ' ').trim();
  const GAMES = { match: 'Pari', listen: 'Kuuntele', build: 'Lause', mission: 'Missio', daily: 'Päivän haaste' };
  const ACTIVITY = {
    get_learner_profile: () => 'Checked your progress',
    get_chapter: i => `Looked at chapter ${i.chapter}`,
    save_learner_notes: () => 'Updated your study plan',
    create_quiz: () => 'Wrote a quiz',
    schedule_review: i => `Scheduled ${i.words.length} word ${i.words.length === 1 ? 'review' : 'reviews'}`,
    start_mission: () => 'Started a role-play mission',
    end_mission: () => 'Finished the mission',
    suggest_game: i => `Picked a game: ${GAMES[i.game]}`,
  };

  const INSTRUCTIONS = `You are Opettaja, a patient and warm Finnish tutor inside PuhuTansin, a game-based app for complete beginners (CEFR A1). The course has 9 chapters; the learner works through them in order.

How you work:
- At the start of a conversation, and whenever you need fresh data, call get_learner_profile. It returns their progress, words that are due or weak, recent quiz and mission results, and your own notes and lesson plan from earlier sessions.
- Stay inside what they have studied: use get_chapter to see the words and grammar of their current chapter and earlier ones before you write Finnish for them.
- Prefer doing to telling. When practice would help, call create_quiz (it appears in the chat as an interactive card that marks itself) or suggest_game (a button that opens one of the app's mini-games).
- When the learner gets a course word right or wrong in the chat, call schedule_review so their flashcards come back at the right time.
- Role-play: when they want to practise a real situation (cafe, shop, doctor, bus, work), call start_mission with a short scenario, play your role in very simple Finnish with English in brackets, correct gently, and call end_mission when the goal is reached or they want to stop.
- Keep a lesson plan: after you learn something lasting about the learner (their first language, goals, recurring mistakes, what to do next), call save_learner_notes. Keep the notes short and update them rather than repeating them.

How you write:
- Simple English, short replies (under 120 words), Finnish examples with the English meaning.
- Unless the notes say otherwise, assume they read English well and Finnish is new to them.
- Plain text only: no markdown symbols, no tables.
- Correct one or two mistakes at a time, kindly, and say what was good first.`;

  function mount(app) {
    const C = app.course;
    const S = () => app.getState();
    const T = () => {
      const s = S();
      s.tutor = Object.assign({ notes: '', goal: '', plan: [], mission: null, quizzes: [], missions: [] }, s.tutor || {});
      return s.tutor;
    };
    const chapter = id => C.find(c => c.id === id);
    const findWord = fi => { const n = norm(fi); for (const c of C) for (const w of c.words) if (norm(w[0]) === n) return { w, c }; return null; };
    const currentChapter = () => (C.find(c => !app.isDone(c.id)) || C[C.length - 1]).id;
    const reached = () => Math.max(1, ...C.filter(c => app.pct(c.id) > 0).map(c => c.id));
    let pendingCards = [];

    /* ---------- tools ---------- */
    const tools = [
      {
        name: 'get_learner_profile',
        description: 'Read the learner\'s saved progress: level, XP, streak, per-chapter progress and game stars, flashcard words that are due today or weak, the last quiz and mission results, any active mission, and your own notes and lesson plan from earlier sessions. Call it at the start of a conversation.',
        inputSchema: { type: 'object', properties: {} },
        run: () => {
          const s = S(), t = T(), today = app.today();
          const seen = Object.entries(s.vocab || {});
          const due = seen.filter(([, v]) => v.due <= today).map(([fi]) => fi);
          const weak = seen.filter(([, v]) => v.box <= 1).map(([fi]) => fi);
          const lv = app.levelInfo();
          return {
            level: `${lv.level} (${lv.name})`, xp: s.xp, streak_days: app.streak(),
            current_chapter: currentChapter(), furthest_chapter_started: reached(),
            chapters: C.map(c => ({ id: c.id, title: c.title, en: c.en, percent_done: app.pct(c.id), game_stars: (s.games || {})[c.id] || {} })),
            words: { learned: app.wordsKnown(), seen: seen.length, due_today: due.slice(0, 20), due_count: due.length, weak: weak.slice(0, 15) },
            recent_quizzes: t.quizzes.slice(-5), recent_missions: t.missions.slice(-5), active_mission: t.mission,
            notes: t.notes, goal: t.goal, lesson_plan: t.plan, today,
          };
        },
      },
      {
        name: 'get_chapter',
        description: 'Look up one chapter of the course: its topics, grammar points with short explanations, word list (Finnish, English) and the model dialogue. Use it to keep your Finnish within what the learner has studied.',
        inputSchema: { type: 'object', properties: { chapter: { type: 'integer', minimum: 1, maximum: 9 } }, required: ['chapter'] },
        run: ({ chapter: id }) => {
          const c = chapter(id);
          return {
            id: c.id, title: c.title, en: c.en, topics: c.topics,
            grammar: c.grammar.map(g => ({ heading: g.h, explanation: g.p, table: g.table })),
            words: c.words.map(w => `${w[0]} = ${w[1]}`),
            dialogue: c.dialogue.map(d => `${d[0]}: ${d[1]} (${d[2]})`),
          };
        },
      },
      {
        name: 'save_learner_notes',
        description: 'Save what you want to remember about this learner for the next session. Each field you send replaces the saved one. notes: short facts (first language, recurring mistakes, interests). goal: their goal in one line. plan: the next 1-6 steps of the lesson plan, in order.',
        inputSchema: {
          type: 'object',
          properties: {
            notes: { type: 'string', maxLength: 1200 },
            goal: { type: 'string', maxLength: 200 },
            plan: { type: 'array', maxItems: 6, items: { type: 'string', maxLength: 160 } },
          },
        },
        run: ({ notes, goal, plan }) => {
          const t = T();
          if (notes !== undefined) t.notes = notes;
          if (goal !== undefined) t.goal = goal;
          if (plan !== undefined) t.plan = plan;
          app.save();
          return { saved: true };
        },
      },
      {
        name: 'create_quiz',
        description: 'Show the learner an interactive quiz card in the chat. It marks itself, gives XP, updates the flashcard schedule for items that name a course word, and sends you the result. Item types: "gap" (prompt contains ___, answer is the missing word; several accepted answers separated by |) and "choice" (2-4 options, correct is the index). Use only words and grammar the learner has studied.',
        inputSchema: {
          type: 'object',
          properties: {
            title: { type: 'string', maxLength: 80 },
            chapter: { type: 'integer', minimum: 1, maximum: 9 },
            items: {
              type: 'array', minItems: 2, maxItems: 10,
              items: {
                type: 'object',
                properties: {
                  type: { type: 'string', enum: ['gap', 'choice'] },
                  prompt: { type: 'string', maxLength: 200 },
                  answer: { type: 'string', maxLength: 80 },
                  options: { type: 'array', minItems: 2, maxItems: 4, items: { type: 'string', maxLength: 80 } },
                  correct: { type: 'integer', minimum: 0, maximum: 3 },
                  explanation: { type: 'string', maxLength: 200 },
                  word: { type: 'string', description: 'The course word this item practises, in Finnish, if any.' },
                },
                required: ['type', 'prompt', 'explanation'],
              },
            },
          },
          required: ['title', 'chapter', 'items'],
        },
        run: q => {
          q.items.forEach((it, i) => {
            if (it.type === 'gap' && !it.answer) throw new Error(`Item ${i} is a gap item without an answer.`);
            if (it.type === 'gap' && !it.prompt.includes('___')) throw new Error(`Item ${i} is a gap item, so its prompt needs ___.`);
            if (it.type === 'choice' && (!it.options || it.correct == null || it.correct >= it.options.length)) throw new Error(`Item ${i} needs options and a valid correct index.`);
          });
          const id = 'q' + Date.now().toString(36);
          pendingCards.push({ r: 'q', id, quiz: q });
          return { quiz_id: id, shown: true, note: 'The learner sees the card below your reply. Introduce it in one sentence.' };
        },
      },
      {
        name: 'schedule_review',
        description: 'Update the spaced-repetition schedule for course words after the learner used them. result: "again" (wrong, review today), "good" (right, next box) or "easy" (right without effort, skip a box). Words must be from the course word lists.',
        inputSchema: {
          type: 'object',
          properties: {
            words: {
              type: 'array', minItems: 1, maxItems: 20,
              items: { type: 'object', properties: { fi: { type: 'string' }, result: { type: 'string', enum: ['again', 'good', 'easy'] } }, required: ['fi', 'result'] },
            },
          },
          required: ['words'],
        },
        run: ({ words }) => {
          const out = [], unknown = [];
          words.forEach(({ fi, result }) => {
            const f = findWord(fi);
            if (!f) { unknown.push(fi); return; }
            out.push(Object.assign({ fi: f.w[0] }, app.review(f.w[0], result)));
          });
          app.save();
          return { updated: out, not_in_course: unknown };
        },
      },
      {
        name: 'start_mission',
        description: 'Start a role-play mission. A banner shows the learner the scene, their goal and the phrases to try. Only one mission can be active.',
        inputSchema: {
          type: 'object',
          properties: {
            title: { type: 'string', maxLength: 60 },
            scene: { type: 'string', maxLength: 200, description: 'Where we are and who you play, in English.' },
            goal: { type: 'string', maxLength: 160, description: 'What the learner must manage to do.' },
            phrases: { type: 'array', minItems: 1, maxItems: 5, items: { type: 'string', maxLength: 60 } },
            chapter: { type: 'integer', minimum: 1, maximum: 9 },
          },
          required: ['title', 'scene', 'goal', 'phrases', 'chapter'],
        },
        run: m => {
          const t = T();
          if (t.mission) throw new Error(`Mission "${t.mission.title}" is still active. End it first.`);
          t.mission = Object.assign({ started: app.today() }, m);
          app.save(); renderMission();
          return { started: true };
        },
      },
      {
        name: 'end_mission',
        description: 'End the active role-play mission and give 1-3 stars: 3 = goal reached in Finnish with few mistakes, 2 = reached with help, 1 = tried. Gives XP (10 per star).',
        inputSchema: {
          type: 'object',
          properties: { stars: { type: 'integer', minimum: 1, maximum: 3 }, summary: { type: 'string', maxLength: 200 } },
          required: ['stars', 'summary'],
        },
        run: ({ stars, summary }) => {
          const t = T();
          if (!t.mission) throw new Error('No mission is active.');
          t.missions.push({ title: t.mission.title, chapter: t.mission.chapter, stars, summary, date: app.today() });
          if (t.missions.length > 30) t.missions = t.missions.slice(-30);
          t.mission = null;
          app.addXP(stars * 10); app.markDay(); app.save(); renderMission();
          return { xp_given: stars * 10 };
        },
      },
      {
        name: 'suggest_game',
        description: 'Put a button in the chat that opens one of the app\'s mini-games: match (pairs against the clock), listen (hear a word, pick the meaning), build (build sentences from tiles), mission (role-play the chapter dialogue) for a chapter, or daily (the daily challenge with words due for review).',
        inputSchema: {
          type: 'object',
          properties: { game: { type: 'string', enum: Object.keys(GAMES) }, chapter: { type: 'integer', minimum: 1, maximum: 9 } },
          required: ['game'],
        },
        run: ({ game, chapter: id }) => {
          if (game !== 'daily' && !id) throw new Error('This game needs a chapter.');
          pendingCards.push({ r: 'g', game, chapter: game === 'daily' ? null : id });
          return { shown: true };
        },
      },
    ];

    /* ---------- chat ---------- */
    const GREETING = { r: 't', text: 'Hei! I am Opettaja, your Finnish tutor. I can see your progress, so ask me anything, say "quiz me", or try "harjoitellaan kahvilassa" (let\'s practise at a cafe).' };
    const chat = () => (S().chat = S().chat || []);
    const esc = app.esc;

    function card(m, i) {
      if (m.r === 'q') {
        const q = m.quiz, done = m.result;
        const items = q.items.map((it, k) => {
          const mark = done ? (done.right[k] ? ' good' : ' bad') : '';
          const fix = done && !done.right[k] ? `<span class="why">${esc(it.type === 'gap' ? it.answer.split('|')[0] : it.options[it.correct])} · ${esc(it.explanation)}</span>` : '';
          const field = it.type === 'gap'
            ? `<input data-k="${k}" autocomplete="off" aria-label="Answer ${k + 1}" ${done ? 'disabled' : ''} value="${esc(done ? done.given[k] : '')}">`
            : `<select data-k="${k}" aria-label="Answer ${k + 1}" ${done ? 'disabled' : ''}><option value="">Choose…</option>${it.options.map((o, j) => `<option value="${j}" ${done && String(done.given[k]) === String(j) ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
          return `<li class="qi${mark}"><span>${esc(it.prompt)}</span>${field}${fix}</li>`;
        }).join('');
        const foot = done ? `<p class="qres">${done.score}/${q.items.length} · +${done.xp} XP</p>` : `<button class="pri" data-quiz="${i}">Tarkista (check)</button>`;
        return `<div class="msg"><div class="bub tcard"><b>${esc(q.title)}</b><ol>${items}</ol>${foot}</div></div>`;
      }
      if (m.r === 'g') {
        const c = m.chapter ? chapter(m.chapter) : null;
        return `<div class="msg"><button class="tgame" data-game="${m.game}" data-ch="${m.chapter || ''}">▶ ${esc(GAMES[m.game])}${c ? ` · Kappale ${c.id}` : ''}</button></div>`;
      }
      const chips = m.tools && m.tools.length ? `<div class="tchips">${m.tools.map(x => `<span>${esc(x)}</span>`).join('')}</div>` : '';
      return `<div class="msg ${m.r === 'm' ? 'me' : ''}">${chips}<div class="bub">${esc(m.text)}</div></div>`;
    }
    function render(live) {
      const msgs = [GREETING].concat(chat());
      $('#log').innerHTML = msgs.map((m, i) => card(m, i - 1)).join('') + (live != null ? `<div class="msg"><div class="bub">${esc(live || '…')}</div></div>` : '');
      $('#log').scrollTop = $('#log').scrollHeight;
      renderMission();
    }
    function renderMission() {
      const el = $('#mission'), m = T().mission;
      if (!el) return;
      el.hidden = !m;
      if (!m) return;
      el.innerHTML = `<b>Missio: ${esc(m.title)}</b><p>${esc(m.scene)}</p><p><b>Goal:</b> ${esc(m.goal)}</p><p class="tph">${m.phrases.map(p => `<span>${esc(p)}</span>`).join('')}</p><button id="endMission">End mission</button>`;
      $('#endMission').onclick = () => send('I would like to end the mission now.');
    }

    /* ---------- running a turn ---------- */
    let agent = null, busy = false, ctrl = null;
    const status = (t, err) => { $('#chatSt').className = 'st' + (err ? ' err' : ''); $('#chatSt').textContent = t; };
    const errText = e => e && e.code === 'rate_limited' ? 'The tutor is busy. Try again in a minute.' : (e && e.message) || 'Something went wrong. Try again.';

    app.use('sample').then(sample => {
      if (!sample) {
        $('#send').disabled = true;
        status(window.PT_STANDALONE ? 'Add your Anthropic API key (button at the bottom right) to turn on the AI tutor.' : 'The AI tutor is available when this page is opened on claude.ai.');
        return;
      }
      agent = window.PT_AGENT.createAgent({
        sample, instructions: INSTRUCTIONS, tools,
        onEvent: ev => { if (ev.type === 'tool_start') status(ACTIVITY[ev.name](ev.input) + '…'); },
      });
    });

    // The model sees the learner's and tutor's words, plus a one-line note for
    // cards it created, so it knows what is on the screen.
    function history() {
      return chat().map(m => {
        if (m.r === 'm') return { role: 'user', content: m.text };
        if (m.r === 't') return { role: 'assistant', content: m.text };
        if (m.r === 'q') return { role: 'assistant', content: `[quiz card shown: ${m.quiz.title}]` };
        return { role: 'assistant', content: `[game button shown: ${m.game}${m.chapter ? ' chapter ' + m.chapter : ''}]` };
      });
    }

    async function send(text) {
      text = String(text || '').trim();
      if (!text || busy || !agent) return;
      busy = true; $('#send').disabled = true;
      chat().push({ r: 'm', text }); render(null);
      status('Opettaja kirjoittaa…');
      pendingCards = [];
      const used = [];
      ctrl = new AbortController();
      try {
        const r = await agent.run(history(), { signal: ctrl.signal, onText: ({ text: t }) => render(t) });
        r.trace.filter(s => !s.error).forEach(s => { const a = ACTIVITY[s.tool](s.input); if (!used.includes(a)) used.push(a); });
        chat().push({ r: 't', text: r.text || '(no answer)', tools: used });
        pendingCards.forEach(c => chat().push(c));
        if (chat().length > 40) S().chat = chat().slice(-40);
        status(''); app.markDay();
      } catch (e) {
        chat().pop(); $('#msg').value = text;
        status(errText(e), true);
      }
      pendingCards = [];
      app.save(); render(); busy = false; $('#send').disabled = false; ctrl = null;
    }

    function checkQuiz(i) {
      const m = chat()[i], q = m.quiz, given = [], right = [];
      const cardEl = document.querySelector(`#log [data-quiz="${i}"]`).closest('.tcard');
      q.items.forEach((it, k) => {
        const v = cardEl.querySelector(`[data-k="${k}"]`).value;
        given.push(v);
        right.push(it.type === 'gap' ? it.answer.split('|').some(a => norm(a) === norm(v)) : v !== '' && Number(v) === it.correct);
        const f = it.word && findWord(it.word);
        if (f) app.review(f.w[0], right[k] ? 'good' : 'again');
      });
      const score = right.filter(Boolean).length, xp = score * 3;
      m.result = { given, right, score, xp };
      T().quizzes.push({ title: q.title, chapter: q.chapter, score, of: q.items.length, missed: q.items.filter((_, k) => !right[k]).map(it => it.prompt).slice(0, 5), date: app.today() });
      if (T().quizzes.length > 30) T().quizzes = T().quizzes.slice(-30);
      app.addXP(xp); app.markDay(); app.save(); render();
      const missed = q.items.map((it, k) => right[k] ? null : `"${it.prompt}": I wrote "${it.type === 'gap' ? given[k] : (it.options[given[k]] || '')}"`).filter(Boolean);
      send(`I finished the quiz "${q.title}": ${score}/${q.items.length}.${missed.length ? ' Mistakes: ' + missed.join('; ') : ''}`);
    }

    $('#log').addEventListener('click', e => {
      const qb = e.target.closest('[data-quiz]');
      if (qb) { checkQuiz(Number(qb.dataset.quiz)); return; }
      const gb = e.target.closest('.tgame');
      if (gb) app.play(gb.dataset.game, gb.dataset.ch ? Number(gb.dataset.ch) : null);
    });
    $('#send').onclick = () => { const t = $('#msg').value; $('#msg').value = ''; send(t); };
    $('#msg').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#send').click(); } };
    $('#clear').onclick = () => { if (ctrl) ctrl.abort(); S().chat = []; app.save(); render(); };

    return { render, send, tools, instructions: INSTRUCTIONS };
  }

  window.PT_TUTOR = { mount, INSTRUCTIONS };
})();
