/*
 * PuhuTansin intensive · AI teacher agent for the Puhu (chat) tab
 *
 * Built on ../agent/harness.js, like the A1 tutor. In each reply the teacher
 * can read the learner's progress and today's study plan, correct the
 * learner's last message with red-pen notes, offer words for the word list,
 * schedule flashcard reviews, keep notes and a plan between sessions, and
 * suggest the next activity (a YKI task, the grammar lesson, flashcards).
 *
 * index.html calls PT_TEACHER.mount(app) with the API it shares.
 */
(() => {
  'use strict';
  const norm = s => String(s).toLowerCase().replace(/[.!?,"]/g, '').replace(/\s+/g, ' ').trim();
  const SKILLS = ['speak', 'write', 'read', 'listen'];
  const ACTIVITY = {
    get_learner_profile: () => 'Checked your progress',
    review_message: i => (i.correct ? 'Checked your Finnish' : 'Corrected your Finnish'),
    offer_words: i => `Picked ${i.words.length} ${i.words.length === 1 ? 'word' : 'words'} for you`,
    schedule_review: i => `Scheduled ${i.words.length} word ${i.words.length === 1 ? 'review' : 'reviews'}`,
    save_learner_notes: () => 'Updated your study plan',
    suggest_activity: () => 'Suggested what to do next',
  };

  const instructions = scenario => `You are PuhuTansin, a warm, patient Finnish teacher chatting with one adult learner on a 12-week intensive programme towards the YKI intermediate test (level 3 = B1) and then towards C1.

Scenario for this conversation: ${scenario}

Every reply:
1. Call review_message about the learner's LAST message: correct: true if it is fine (ignore capitals and punctuation, and English is fine when they are stuck), otherwise the corrected full sentence and up to 3 notes with a short, friendly English explanation (case endings, verb forms, word choice, word order, missing words).
2. Optionally call offer_words with up to 3 useful words or phrases from your reply, in basic form.
3. Answer in natural standard Finnish suited to their level, pushing slightly above it: 1-3 short sentences, then one question that keeps the conversation going. Stay in the role. If they ask how to say something, give the Finnish phrase, then continue.
4. End with a new line that starts with "EN:" followed by the English translation of your Finnish reply. Plain text only, no markdown.

Use the other tools when they help:
- get_learner_profile at the start of a conversation: level, YKI scores per skill, today's study plan, words due, and your notes from earlier sessions. Pitch your Finnish at their level and bring in this week's grammar topic.
- schedule_review when they use or miss words that are in their flashcards.
- save_learner_notes when you learn something lasting (work, family, recurring mistakes, what to practise next). Keep notes short.
- suggest_activity when a YKI task, the grammar lesson or flashcards would help more than chatting.`;

  function mount(app) {
    const S = () => app.getState();
    const T = () => {
      const s = S();
      s.teacher = Object.assign({ notes: '', plan: [] }, s.teacher || {});
      return s.teacher;
    };
    const allWords = () => app.decks().flatMap(d => d[1]).concat(S().custom.map(w => [w.fi, w.en]));
    const findWord = fi => allWords().find(w => norm(w[0]) === norm(fi));
    let turn = null; // what the tools collect during one reply

    const tools = [
      {
        name: 'get_learner_profile',
        description: 'Read the learner\'s profile and progress: their own description, estimated level, average YKI score per skill (1-6, 3 = B1), recent results, today\'s day in the 12-week programme with its grammar topic and tasks, flashcards due, and your notes and plan from earlier sessions.',
        inputSchema: { type: 'object', properties: {} },
        run: () => {
          const s = S(), t = T(), today = app.today();
          const skills = Object.fromEntries(SKILLS.map(k => {
            const h = s.history.filter(x => x.k === k).slice(-3);
            return [k, h.length ? Number((h.reduce((a, x) => a + x.s, 0) / h.length).toFixed(1)) : null];
          }));
          const due = Object.entries(s.vocab || {}).filter(([, v]) => v.due <= today).map(([fi]) => fi);
          return {
            about: s.profile, estimated_level: s.level || 'about A2 (not yet checked)', xp: s.xp,
            yki_average_by_skill: skills, recent_results: s.history.slice(-8).map(x => ({ date: x.d, skill: x.k, score: x.s, topic: x.t })),
            plan_today: app.plan(), words: { due_count: due.length, due: due.slice(0, 20), own_words: s.custom.length },
            exam_dates: { writing_and_listening: '2027-05-12', speaking_and_reading: '2027-06-02' },
            notes: t.notes, lesson_plan: t.plan, today,
          };
        },
      },
      {
        name: 'review_message',
        description: 'Mark the learner\'s last message. If it has real mistakes, set correct to false and give the corrected full sentence (better) and up to 3 notes. The learner sees this as red-pen corrections under their message.',
        inputSchema: {
          type: 'object',
          properties: {
            correct: { type: 'boolean' },
            better: { type: 'string', maxLength: 400 },
            notes: {
              type: 'array', maxItems: 3,
              items: { type: 'object', properties: { wrong: { type: 'string', maxLength: 80 }, right: { type: 'string', maxLength: 80 }, why: { type: 'string', maxLength: 200 } }, required: ['wrong', 'right', 'why'] },
            },
          },
          required: ['correct'],
        },
        run: ({ correct, better, notes }) => {
          if (!correct && !better) throw new Error('When correct is false, give the corrected sentence in better.');
          turn.cor = correct ? null : { better, notes: notes || [] };
          turn.reviewed = true;
          return { shown: true };
        },
      },
      {
        name: 'offer_words',
        description: 'Show up to 3 words or phrases from your reply as chips the learner can tap to add to their word list.',
        inputSchema: {
          type: 'object',
          properties: { words: { type: 'array', minItems: 1, maxItems: 3, items: { type: 'object', properties: { fi: { type: 'string', maxLength: 60 }, en: { type: 'string', maxLength: 80 } }, required: ['fi', 'en'] } } },
          required: ['words'],
        },
        run: ({ words }) => { turn.words = words; return { shown: true }; },
      },
      {
        name: 'schedule_review',
        description: 'Update the spaced-repetition schedule for words in the learner\'s flashcards (course decks and their own words): "again" (missed, review today), "good" (next box) or "easy" (skip a box).',
        inputSchema: {
          type: 'object',
          properties: { words: { type: 'array', minItems: 1, maxItems: 20, items: { type: 'object', properties: { fi: { type: 'string' }, result: { type: 'string', enum: ['again', 'good', 'easy'] } }, required: ['fi', 'result'] } } },
          required: ['words'],
        },
        run: ({ words }) => {
          const updated = [], unknown = [];
          words.forEach(({ fi, result }) => {
            const w = findWord(fi);
            if (!w) { unknown.push(fi); return; }
            updated.push(Object.assign({ fi: w[0] }, app.review(w[0], result)));
          });
          app.save();
          return { updated, not_in_flashcards: unknown };
        },
      },
      {
        name: 'save_learner_notes',
        description: 'Save what to remember about the learner for later sessions. Each field you send replaces the saved one. notes: short facts and recurring mistakes. plan: the next 1-6 things to practise, in order.',
        inputSchema: {
          type: 'object',
          properties: { notes: { type: 'string', maxLength: 1200 }, plan: { type: 'array', maxItems: 6, items: { type: 'string', maxLength: 160 } } },
        },
        run: ({ notes, plan }) => {
          const t = T();
          if (notes !== undefined) t.notes = notes;
          if (plan !== undefined) t.plan = plan;
          app.save();
          return { saved: true };
        },
      },
      {
        name: 'suggest_activity',
        description: 'Put a button under your reply that opens another part of the app: a YKI exam task for one skill, this week\'s grammar lesson, or the flashcards.',
        inputSchema: {
          type: 'object',
          properties: { kind: { type: 'string', enum: ['yki', 'lesson', 'words'] }, skill: { type: 'string', enum: SKILLS }, why: { type: 'string', maxLength: 100 } },
          required: ['kind'],
        },
        run: a => {
          if (a.kind === 'yki' && !a.skill) throw new Error('A YKI task needs a skill.');
          turn.acts.push({ kind: a.kind, skill: a.skill || null });
          return { shown: true };
        },
      },
    ];

    let sample = null;
    const ready = app.use('sample').then(s => { sample = s; return !!s; });

    function history() {
      return S().chat.map(m => ({ role: m.r === 'm' ? 'user' : 'assistant', content: m.r === 'm' ? m.fi : [m.fi, m.en && 'EN: ' + m.en].filter(Boolean).join('\n') }));
    }

    // Runs one reply. Returns { reply, en, words, acts, tools, cor } or throws.
    async function reply({ signal, onStatus = () => {} } = {}) {
      await ready;
      if (!sample) throw { message: 'The AI teacher is not available here.' };
      turn = { cor: null, reviewed: false, words: [], acts: [] };
      const agent = window.PT_AGENT.createAgent({
        sample, tools, instructions: instructions(app.scenario()), maxHistory: 14,
        onEvent: ev => { if (ev.type === 'tool_start') onStatus(ACTIVITY[ev.name](ev.input) + '…'); },
      });
      const r = await agent.run(history(), { signal });
      const [fi, en] = r.text.split(/\n\s*EN:\s*/);
      const used = [];
      r.trace.filter(s => !s.error).forEach(s => { const a = ACTIVITY[s.tool](s.input); if (!used.includes(a)) used.push(a); });
      const out = Object.assign({ fi: (fi || '').trim(), en: (en || '').trim(), tools: used }, turn);
      turn = null;
      return out;
    }

    return { reply, ready, tools };
  }

  window.PT_TEACHER = { mount, instructions };
})();
