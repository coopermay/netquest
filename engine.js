// Course-agnostic game engine. A course is one COURSE object plus chapter({...}) calls (see chapters-*.js).
// chapter fields: id, act, title, topic, story, brief (html), goal, game(el, win), quiz [{q, a:[right, ...wrong], why}], field {intro, steps:[[cmd, note]]}
const chapters = [];
const chapter = c => chapters.push(c);
const PASS = 0.7;
const save = JSON.parse(localStorage.getItem('netquest') || '{}');
const persist = () => localStorage.setItem('netquest', JSON.stringify(save));
const prog = id => (save[id] ||= {});
const $app = () => document.getElementById('app');

function build(e, attrs, kids) {
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'html') e.innerHTML = v; // only ever our own course text, never user input
    else e.setAttribute(k, v);
  }
  e.append(...kids.flat().filter(k => k != null && k !== false));
  return e;
}
const h = (tag, attrs, ...kids) => build(document.createElement(tag), attrs, kids);
const s = (tag, attrs, ...kids) => build(document.createElementNS('http://www.w3.org/2000/svg', tag), attrs, kids);

// ---- building blocks for games -------------------------------------------------

// n problems in a row. make(box, answer, i) draws one and calls answer(ok, ...explanation) once.
function rounds(el, n, make, win) {
  let i = 0, right = 0;
  (function next() {
    if (i === n) return win(right / n);
    const box = h('div', { class: 'round' }), fb = h('div', { class: 'fb', role: 'status' });
    let open = true;
    el.replaceChildren(h('p', { class: 'count' }, `${i + 1} / ${n}`), box, fb);
    make(box, (ok, ...why) => {
      if (!open) return;
      open = false; i++; if (ok) right++;
      box.querySelectorAll('button, input').forEach(b => (b.disabled = true));
      fb.className = 'fb ' + (ok ? 'good' : 'bad');
      const go = h('button', { class: 'primary', onclick: next }, i === n ? 'Finish' : 'Next');
      fb.append(h('strong', {}, ok ? 'Correct. ' : 'Not quite. '), ...why, h('div', {}, go));
      go.focus();
    }, i);
  })();
}

// multiple choice, options in the order given
function mcq(box, prompt, opts, correct, why, answer) {
  const row = h('div', { class: 'opts' });
  opts.forEach((o, i) => row.append(h('button', {
    onclick: e => {
      row.children[correct].classList.add('right');
      if (i !== correct) e.currentTarget.classList.add('wrong');
      answer(i === correct, why);
    },
  }, String(o))));
  box.append(h('p', { class: 'q', html: prompt }), row);
}
// multiple choice, first option is the right one, shown shuffled
function pickOne(box, prompt, [right, ...wrong], why, answer) {
  const opts = L.shuffle([right, ...wrong]);
  mcq(box, prompt, opts, opts.indexOf(right), why, answer);
}
// typed answer, compared as text with spaces removed
function typed(box, prompt, correct, why, answer) {
  const inp = h('input', { type: 'text', autocomplete: 'off', 'aria-label': 'Your answer' });
  box.append(h('p', { class: 'q', html: prompt }), h('form', {
    onsubmit: e => {
      e.preventDefault();
      const v = inp.value.replace(/\s+/g, '');
      if (v) v === String(correct) ? answer(true, why) : answer(false, `The answer is ${correct}. `, why);
    },
  }, inp, h('button', {}, 'Check')));
  inp.focus();
}
// click the steps in the right order. decoys are [label, why it never belongs] pairs.
function order(el, prompt, seq, win, decoys = []) {
  let i = 0, miss = 0;
  const done = h('ol', { class: 'stack' }), pool = h('div', { class: 'opts' }), fb = h('div', { class: 'fb', role: 'status' });
  L.shuffle([...seq, ...decoys.map(d => d[0])]).forEach(label => pool.append(h('button', {
    onclick: e => {
      if (label !== seq[i]) {
        miss++;
        fb.className = 'fb bad';
        fb.textContent = (decoys.find(d => d[0] === label) || [0, 'Not yet. Something else has to happen first.'])[1];
        return;
      }
      done.append(h('li', {}, label)); e.currentTarget.remove(); fb.className = 'fb'; fb.textContent = '';
      if (++i < seq.length) return;
      const go = h('button', { class: 'primary', onclick: () => win(Math.max(0, 1 - miss / seq.length)) }, 'Continue');
      pool.replaceChildren(go); go.focus();
    },
  }, label)));
  el.replaceChildren(h('p', { class: 'q', html: prompt }), done, pool, fb);
}
// run several mini-games back to back, score is their average
function stages(el, list, win) {
  const scores = [];
  (function run(k) {
    if (k === list.length) return win(scores.reduce((a, b) => a + b) / scores.length);
    list[k](el, sc => { scores.push(sc); run(k + 1); });
  })(0);
}
const quiz = (el, items, win) => rounds(el, items.length, (box, answer, i) => pickOne(box, items[i].q, items[i].a, items[i].why, answer), win);

// ---- screens ---------------------------------------------------------------

const KINDS = ['game', 'boss', 'field'];
const stars = c => KINDS.filter(k => prog(c.id)[k] >= PASS).length;

function resultBox(score, again, onward, label) {
  const ok = score >= PASS;
  return h('div', { class: 'result ' + (ok ? 'good' : 'bad') },
    h('h2', {}, Math.round(score * 100) + '%'),
    h('p', {}, ok ? 'Passed.' : `The pass mark is ${PASS * 100}%. Read the briefing again, then have another go.`),
    h('button', { onclick: again }, 'Play again'), h('button', { class: 'primary', onclick: onward }, label));
}

function showMap() {
  const main = $app();
  main.replaceChildren(h('p', { class: 'lede' }, COURSE.intro));
  document.getElementById('stars').textContent = `${chapters.reduce((n, c) => n + stars(c), 0)} / ${chapters.length * 3} ★`;
  let act;
  chapters.forEach((c, i) => {
    if (c.act !== act) main.append(h('h2', {}, (act = c.act)));
    const locked = !save._all && i > 0 && !(prog(chapters[i - 1].id).game >= PASS);
    main.append(h('button', { class: 'card', disabled: locked && '', onclick: () => openChapter(c) },
      h('span', { class: 'num' }, locked ? '🔒' : String(i + 1).padStart(2, '0')),
      h('span', {}, h('strong', {}, c.title), h('small', {}, c.topic)),
      h('span', { class: 'stars', 'aria-label': `${stars(c)} of 3 stars` }, '★'.repeat(stars(c)) + '☆'.repeat(3 - stars(c)))));
  });
  main.append(h('h2', {}, 'Review'),
    h('button', { class: 'card', onclick: exam },
      h('span', { class: 'num' }, '??'),
      h('span', {}, h('strong', {}, 'Final exam'), h('small', {}, '15 random boss questions from every chapter')),
      h('span', { class: 'stars' }, save._exam ? `best ${Math.round(save._exam * 100)}%` : '')),
    h('p', { class: 'foot' },
      h('button', { onclick: () => { save._all = !save._all; persist(); showMap(); } }, save._all ? 'Lock chapters again' : 'Unlock every chapter'),
      h('button', { onclick: () => { if (confirm('Erase all progress?')) { localStorage.removeItem('netquest'); location.reload(); } } }, 'Reset progress')));
  scrollTo(0, 0);
}

function openChapter(c, step = 'brief') {
  const p = prog(c.id), steps = [['brief', 'Briefing'], ['game', 'Play'], ['boss', 'Boss quiz'], ['field', 'Field mission']];
  const stage = h('section', { class: 'stage' });
  const go = k => openChapter(c, k);
  const after = () => { const n = steps.findIndex(x => x[0] === step) + 1; n < steps.length ? go(steps[n][0]) : showMap(); };
  const done = score => {
    p[step] = Math.max(p[step] || 0, score); persist();
    stage.replaceChildren(resultBox(score, () => go(step), score >= PASS ? after : () => go('brief'), score >= PASS ? 'Continue' : 'Briefing'));
    stage.querySelector('.primary').focus();
  };
  $app().replaceChildren(
    h('nav', { class: 'steps', 'aria-label': 'Chapter steps' }, steps.map(([k, name]) =>
      h('button', { 'aria-current': k === step && 'step', onclick: () => go(k) }, name + (p[k] >= PASS ? ' ★' : '')))),
    h('h1', {}, `${chapters.indexOf(c) + 1}. ${c.title}`), stage);
  if (step === 'brief') stage.append(h('p', { class: 'story' }, c.story), h('div', { html: c.brief }), h('button', { class: 'primary', onclick: after }, 'Play'));
  if (step === 'game') { const g = h('div'); stage.append(h('p', { class: 'goal' }, c.goal), g); c.game(g, done); }
  if (step === 'boss') quiz(stage, L.shuffle(c.quiz), done);
  if (step === 'field') stage.append(h('p', {}, c.field.intro),
    h('ol', { class: 'field' }, c.field.steps.map(([cmd, note]) => h('li', {}, h('pre', {}, cmd), h('p', { html: note })))),
    h('button', { class: 'primary', onclick: () => { p.field = 1; persist(); showMap(); } }, 'I ran these'));
  scrollTo(0, 0);
}

function exam() {
  const stage = h('section', { class: 'stage' });
  $app().replaceChildren(h('h1', {}, 'Final exam'), stage);
  quiz(stage, L.shuffle(chapters.flatMap(c => c.quiz)).slice(0, 15), score => {
    save._exam = Math.max(save._exam || 0, score); persist();
    stage.replaceChildren(resultBox(score, exam, showMap, 'Back to the map'));
  });
}
