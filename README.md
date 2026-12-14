# PuhuTansin: an AI Finnish teacher

**Live demo:** https://tansinhabib26.github.io/puhutansin/

*Puhu* means "speak" in Finnish. PuhuTansin is a mobile-first web app for learning Finnish with an AI tutor. I built it for my own study towards the Finnish YKI language test (intermediate level, B1), and then added a beginner course for complete starters.

![PuhuTansin 12-week intensive: daily plan with YKI exam countdown and skill meters](docs/screenshots/intensive-plan.png)

## Two courses

| Course | Level | What it does |
|---|---|---|
| [`a1/`](a1/) ([live](https://tansinhabib26.github.io/puhutansin/a1/)) | Complete beginner (A1) | **Kipinä's journey:** Kipinä is a little alien learning Finnish. A space level map leads through 9 planets and 45 levels that unlock one by one, and each planet ends with a boss mission. Nine chapters, from greetings to the first day at work. Each chapter has a dialogue you can listen to, spaced-repetition flashcards, grammar explained in simple English, self-checking exercises, speaking practice and **four mini-games**: Pari (match pairs against the clock), Kuuntele (listening), Lause (build sentences from tiles) and Missio (role-play the dialogue). There is a **daily challenge** and an optional AI tutor. It installs as an app (PWA) and works offline. |
| [`intensive/`](intensive/) ([live](https://tansinhabib26.github.io/puhutansin/intensive/)) | A2 → B1 → towards C1 | A 12-week intensive programme built around the YKI test, shown as a space level map of 12 planets (one per week) with 84 day levels and a weekly YKI boss mini-exam: a daily study plan, AI grammar lessons, chat role-plays with red-pen corrections, YKI-style speaking, writing, reading and listening tasks scored on the YKI 1–6 scale, flashcards, a 60-second word game, a level check and progress tracking. |

## Features
- **Game-based, built on how people learn.** You earn XP and level up through Finnish animals (Hiiri → Orava → … → Karhu → Joutsen → Mestari), with day streaks, a daily XP goal, badges, combo multipliers, lives and three-star ratings. Every game uses retrieval practice (recalling the answer, not re-reading), shows the right answer straight away, and comes in short rounds of 1–3 minutes. The daily challenge brings back words that are due for review.
- **AI tutor agent.** In the A1 course the tutor is an agent with tools: it reads the learner's saved progress, writes interactive quizzes, schedules flashcard reviews, runs role-play missions and keeps a lesson plan between sessions (see [The tutor agent](#the-tutor-agent)). In the intensive course the chat teacher is an agent too: it corrects your last message with red-pen notes, follows your 12-week plan and YKI scores, offers words for your list and suggests the next YKI task. Exam tasks are graded on YKI criteria (task completion, vocabulary range, accuracy, coherence).
- **Real-life role-plays.** Chat scenarios such as a customer in a taxi, a visit to the health centre, a Kela office, a neighbour and a job interview.
- **Spaced repetition.** Flashcards use a Leitner-box scheduler (intervals of 1, 2, 4, 8, 16 and 32 days).
- **Sanasto: 3000 words.** A shared vocabulary of 3,007 everyday Finnish words for levels A1, A2 and B1 (YKI 3), grouped by topic (work, Kela and Migri, health, housing, traffic and taxi, shopping and more). Every word has its English meaning, word class, key forms (genitive and partitive for nouns, verb type and the *minä* form for verbs) and an original example sentence with a translation. In both courses the words are searchable (in Finnish without ä/ö, or in English) and each level is a flashcard deck that adds 15 new words a day on top of the reviews that are due. The list is also a [spreadsheet](vocab/sanasto-3000.csv). See [`vocab/`](vocab/).
- **Voice.** Dialogues and words are read aloud, and speech-to-text is available for speaking tasks.
- **Progress.** Progress syncs to the user's account when hosted as a Claude artifact. Otherwise it is kept in `localStorage`.
- **Works without AI.** The A1 course, the flashcards, the exercises, the plan and the level quiz all work as a plain static site.
- **Installable and offline.** The A1 course is a PWA with an offline app shell, ready to wrap as an Android or iOS app later (for example with Capacitor or a TWA). Sound effects are generated with the Web Audio API, so there are no audio files.
- **Safe and light.** No build step and no dependencies: vanilla JS, CSS grid, dark and light themes, and a layout that works down to 360 px. Text from the AI is always inserted as text, never as HTML.

| A1 course map with XP, streak and daily challenge | YKI exam tasks | Phone |
|---|---|---|
| ![A1 course map with nine chapters](docs/screenshots/a1-course.png) | ![YKI task picker with skill, topic and target level](docs/screenshots/intensive-yki.png) | ![Intensive course on a phone](docs/screenshots/mobile-intensive.png) |

## How it works

PuhuTansin was first built as a **Claude artifact**, a web page that runs inside claude.ai. There, the page asks the host for capabilities through `window.claude.use(name)`, and every one of them is optional:

| Capability | Used for | Without it |
|---|---|---|
| `sample` | The LLM tutor. Prompts ask for structured JSON (corrections, scores, exercises), which the app parses and renders. | AI features are switched off, everything else works |
| `db`, `user` | Per-user progress in the cloud | Progress is kept in `localStorage` |
| `tts` | Natural Finnish voices | The browser's `speechSynthesis` with a `fi-FI` voice |
| `dictation` | Speech-to-text for speaking tasks | The microphone button is hidden |

### Running outside claude.ai

[`standalone.js`](standalone.js) is a small adapter that provides `window.claude.use` when the page runs anywhere else, such as GitHub Pages or your own machine. It does nothing on claude.ai.

- **AI tutor:** click **Add API key for AI** and paste your own [Anthropic API key](https://console.anthropic.com/). The key is stored only in your browser's `localStorage` and is sent only to `api.anthropic.com`, through the official Anthropic JavaScript SDK. Requests use Claude Opus 5.5. Use a key with a spending limit, because anyone using your browser can use it.
- **Speech-to-text:** uses the browser's Web Speech API (Chrome, Edge and Safari).
- **Voice and progress:** the app's own fallbacks (`speechSynthesis`, `localStorage`).

## The tutor agent

Both AI teachers are small agents, not single prompts: the A1 tutor (the **Opettaja** tab) and the intensive course's chat teacher (the **Puhu** tab). Each reply is an agent loop: Claude decides which tools to call, the page runs them against the learner's own saved data, and Claude answers once it has what it needs.

```
learner message
      │
      ▼
agent/harness.js ── builds the conversation, validates every tool input,
      │             caps tool calls per reply, reports activity to the UI
      ▼
sample(messages, { tools })        ← claude.ai: the host runs the loop
      │                              elsewhere: standalone.js runs it in the
      ▼                              browser against the Messages API
Claude ⇄ tools in a1/tutor.js  ──►  progress, flashcards, notes (localStorage or the user's account)
```

| Tool | What it does |
|---|---|
| `get_learner_profile` | Level, XP, streak, progress and game stars per chapter, words due today and weak words, recent quiz and mission results, and the tutor's own notes and lesson plan |
| `get_chapter` | Words, grammar and the dialogue of a chapter, so the tutor only uses Finnish the learner has studied |
| `create_quiz` | Puts an interactive quiz card in the chat. It marks itself, gives XP, updates the flashcard schedule and sends the result back to the tutor for feedback |
| `schedule_review` | Moves course words between Leitner boxes after the learner used them in the chat |
| `start_mission`, `end_mission` | Role-play missions (cafe, shop, doctor…) with a banner showing the scene, goal and phrases, and 1–3 stars at the end |
| `save_learner_notes` | Lesson-plan memory per learner: notes, goal and next steps, saved with their progress |
| `suggest_game` | A button that opens one of the app's mini-games for the right chapter |

The intensive teacher ([`intensive/tutor.js`](intensive/tutor.js)) uses the same harness with its own tools: `get_learner_profile` (YKI scores per skill, today's day in the 12-week plan, words due, notes), `review_message` (red-pen corrections under the learner's message), `offer_words`, `schedule_review`, `save_learner_notes` and `suggest_activity` (a button to a YKI task, the grammar lesson or the flashcards).

Design choices:
- **One interface, two runtimes.** The harness only needs a `sample(messages, { tools })` function. On claude.ai that is the artifact's built-in Claude capability; on GitHub Pages it is [`standalone.js`](standalone.js), which runs the tool loop in the browser with the visitor's own key (Claude Opus 5.5, streaming, prompt caching, refusal fallbacks). There is no server and nothing to host.
- **Tool input is untrusted.** Every input is checked against the tool's JSON Schema before the tool runs; a bad input goes back to Claude as an error so it can fix it. Tools also check meaning (a gap item needs `___`, only one mission at a time, only course words can be scheduled). Text from Claude is always inserted as text, never as HTML.
- **Bounded.** At most 12 tool calls per reply in the harness and 16 model calls in the standalone loop, and the last 16 chat messages are sent.
- **Cost.** With your own key, a tutor reply costs roughly 3–8 US cents on Claude Opus 5.5, depending on how many tools it uses.

Tests: [`tests/harness.spec.js`](tests/harness.spec.js) covers the harness, and [`tests/tutor.spec.js`](tests/tutor.spec.js) and [`tests/teacher.spec.js`](tests/teacher.spec.js) run the whole loop in a real browser with a scripted stand-in for the API (quizzes, reviews, missions, notes, game buttons, error results).

## Run locally
```bash
git clone https://github.com/tansinhabib26/puhutansin
cd puhutansin
python3 -m http.server 8000
# open http://localhost:8000/
```

## Tests
Automated browser tests (Playwright) play the site the way a learner would, on a desktop and a phone screen:
- the level map: one planet per chapter, only the first level open, and playing planet 1 in order unlocks each level and then planet 2
- every planet's lesson opens its chapter
- every A1 mini-game and the daily challenge are won with 3 stars by a robot player that knows the answers, and XP, stars and progress are saved and survive a reload
- the intensive course: its tabs, its level map (ticking a day's blocks wins the level and unlocks the next one), and its 60-second word game (XP, best score and saving)
- the landing page, the API key button, and the AI tutor with a fake AI
- no test may log a console error

```bash
npm install
npx playwright install chromium
npm test
```

GitHub Actions runs the tests on every push and pull request, and the site is only deployed to GitHub Pages when they pass. The tests use a fixed date and fake timers, and answer outside requests locally, so they are fast and don't need the internet. A new A1 game gets a test automatically. It only needs a robot player in `tests/a1-players.js`. For AI features, `mockAI()` in `tests/fixtures.js` gives the page a fake `window.claude`.

## Project structure
```
index.html            landing page that links both courses
a1/index.html         A1 course: layout and styles
a1/course.js          A1 course content as data (chapters, dialogues, words, exercises)
a1/games.js           A1 mini-games, XP, levels, streaks and badges
a1/app.js             A1 app logic: navigation, flashcards, exercises
a1/tutor.js           A1 tutor agent: tools, instructions and chat UI
a1/manifest.webmanifest, a1/sw.js, a1/icon*  PWA manifest, offline service worker and icons
intensive/index.html  12-week intensive course
intensive/tutor.js    intensive chat teacher agent: tools and instructions
standalone.js         adapter for running outside claude.ai (runs the agent loop there)
agent/harness.js      agent harness shared by the courses
docs/screenshots/     images used in this README
tests/                Playwright tests (fixtures, robot players, specs)
.github/workflows/    tests and deploy to GitHub Pages
```

## Content note
The A1 chapters follow the usual topic and grammar order of beginner Finnish coursebooks, so the course can be used alongside one. All dialogues, word lists, explanations and exercises in this repository are original.

## How I built it
The courses are shaped by my own needs as a learner in Finland preparing for YKI. I built the app with AI-assisted development (Claude) as a learning project.

## Licence
[MIT](LICENSE) © 2026 Tansin Habib
