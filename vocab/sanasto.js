/*
 * PuhuTansin Sanasto · shared helper for the 3000-word vocabulary
 * Both courses load vocab/sanasto-data.js and this file. It gives them:
 *   SANASTO.decks()            deck options for the flashcard list (one per level)
 *   SANASTO.cards(deckValue)   the cards of a deck as [fi, en, info] (info = example, forms…)
 *   SANASTO.pick(cards, vocab, today, newPerDay)
 *                              which cards to practise now: due reviews plus a few new words
 *   SANASTO.back(card, esc, rev)  the HTML for the answer side of a card
 *   SANASTO.mountSearch(el, { esc, say })   a searchable word list
 */
(function () {
  const D = window.SANASTO_DATA;
  if (!D) return;
  const PREFIX = 'sanasto:';
  const words = D.words.map(r => ({ fi: r[0], en: r[1], level: D.levels[r[2]], topic: D.topics[r[3]], pos: r[4], forms: r[5], ex: r[6], exEn: r[7] }));
  const fold = s => s.toLowerCase().replace(/[äå]/g, 'a').replace(/ö/g, 'o');
  words.forEach(w => { w.key = fold(w.fi); w.keyEn = w.en.toLowerCase(); });
  const card = w => [w.fi, w.en, w];

  const LABEL = { A1: 'beginner', A2: 'elementary', B1: 'intermediate, YKI 3' };
  function decks() {
    return D.levels.map(l => ({ value: PREFIX + l, label: `Sanasto ${l} (${words.filter(w => w.level === l).length} words, ${LABEL[l]})` }));
  }
  const isDeck = v => typeof v === 'string' && v.startsWith(PREFIX);
  function cards(value) {
    const level = String(value).slice(PREFIX.length);
    return words.filter(w => w.level === level).map(card);
  }
  // A 1000-word list would put 1000 cards in front of you on day one. Show the
  // cards that are due, then at most `newPerDay` words you have not seen yet.
  function pick(list, vocab, today, newPerDay = 15) {
    const due = list.filter(c => vocab[c[0]] && vocab[c[0]].due <= today);
    const fresh = list.filter(c => !vocab[c[0]]).slice(0, newPerDay);
    return due.concat(fresh);
  }
  function back(c, esc, rev) {
    const w = c[2], main = esc(rev ? c[0] : c[1]);
    if (!w || !w.ex) return main;
    const meta = [w.pos, w.forms].filter(Boolean).join(' · ');
    return `${main}<span class="sx-meta">${esc(meta)}</span><span class="sx-ex">${esc(w.ex)}<br><i>${esc(w.exEn)}</i></span>`;
  }

  function search(q, level, limit = 40) {
    const f = fold(q.trim());
    let list = level ? words.filter(w => w.level === level) : words;
    if (!f) return { total: list.length, hits: list.slice(0, limit) };
    const starts = [], has = [], en = [];
    for (const w of list) {
      if (w.key.startsWith(f)) starts.push(w);
      else if (w.key.includes(f)) has.push(w);
      else if (w.keyEn.includes(f)) en.push(w);
    }
    const all = starts.concat(has, en);
    return { total: all.length, hits: all.slice(0, limit) };
  }

  function mountSearch(el, { esc, say }) {
    el.innerHTML = `
      <h3>Sanasto · ${words.length} words</h3>
      <p class="mut">Search in Finnish or English. Each word has its forms, an example sentence and the English meaning. a works for ä, o for ö. <a href="../vocab/sanasto-3000.csv" download>Download all as a spreadsheet (CSV)</a></p>
      <div class="row"><input id="sxQ" type="search" placeholder="Hae sanaa · search" aria-label="Search the word list" style="flex:1 1 200px">
      <select id="sxL" aria-label="Level"><option value="">All levels</option>${D.levels.map(l => `<option>${l}</option>`).join('')}</select></div>
      <p class="mut" id="sxN" aria-live="polite"></p><div id="sxR" class="sx-list"></div>`;
    const q = el.querySelector('#sxQ'), lv = el.querySelector('#sxL'), out = el.querySelector('#sxR'), n = el.querySelector('#sxN');
    let shown = [];
    function draw() {
      const r = search(q.value, lv.value);
      shown = r.hits;
      n.textContent = r.total ? (r.total > r.hits.length ? `Showing ${r.hits.length} of ${r.total} words` : `${r.total} word${r.total === 1 ? '' : 's'}`) : 'No words found.';
      out.innerHTML = shown.map((w, i) => `<div class="sx-item"><div><b lang="fi">${esc(w.fi)}</b> <span class="mut">${esc([w.pos, w.forms].filter(Boolean).join(' · '))}</span> <span class="sx-lv">${w.level}</span><br>${esc(w.en)}<br><span lang="fi">${esc(w.ex)}</span><br><i class="mut">${esc(w.exEn)}</i></div><button class="sm" data-say="${i}" aria-label="Kuuntele ${esc(w.fi)}">🔊</button></div>`).join('');
    }
    q.addEventListener('input', draw); lv.addEventListener('change', draw);
    out.addEventListener('click', e => { const b = e.target.closest('[data-say]'); if (b) { const w = shown[b.dataset.say]; say(w.fi + '. ' + w.ex); } });
    draw();
  }

  window.SANASTO = { words, decks, isDeck, cards, pick, back, search, mountSearch };
})();
