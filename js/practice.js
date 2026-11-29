'use strict';
/* ===== Practice: games with stars ===== */

const LEVELS = [['easy', '🌱 Easy'], ['medium', '🌿 Medium'], ['hard', '🌳 Hard']];
const naturalsBetween = (a, b) => { const out = []; for (let m = a; m <= b; m++) if (!isBlack(m)) out.push(m); return out; };

const GAMES = [
  { id: 'notes', em: '🎼', title: 'Note Names', desc: 'Read a note on the staff and name it.', more: [MTN + '/exercises/note', 'More note-reading drills'] },
  { id: 'keys', em: '🔍', title: 'Find the Key', desc: 'Find the letter on the piano.', more: [MTN + '/exercises/keyboard', 'More keyboard drills'] },
  { id: 'highlow', em: '🐘', title: 'High or Low?', desc: 'Which sound is higher?' },
  { id: 'copycat', em: '🐱', title: 'Copy Cat', desc: 'Listen to a tiny tune, then play it back.' },
  { id: 'rhythm', em: '🥁', title: 'Rhythm Echo', desc: 'Listen to a beat pattern and tap it back.' },
  { id: 'sing', em: '🎤', title: 'Sing It!', desc: 'Sing the note — the microphone listens.' },
];

const Practice = {
  level: Store.get('level', 'easy'),
  render() {
    Cleanup.run(); Mic.stop();
    const v = $('#view-practice');
    v.replaceChildren(
      h('h1', null, '🎯 Practice'),
      h('div', { class: 'row', style: { marginBottom: '14px' } }, h('span', { class: 'muted' }, `Playing as ${Players.cur.emoji} ${Players.cur.name} · ⭐ ${Players.cur.stars}`), streakBadge(Players.cur, 'pill'), h('span', { class: 'spacer' }), levelSeg(() => this.render())),
      h('div', { class: 'card streak-strip' }, h('span', null, streakMessage(Players.cur)), h('span', { class: 'spacer' }), weekDots(Players.cur), btn('📈 Singing progress', () => SingProgress.render(), 'sm alt')),
      h('div', { class: 'grid' }, ...GAMES.map(g => h('button', { class: 'lesson-card', onclick: () => this.open(g.id) },
        h('span', { class: 'em' }, g.em), h('span', null, h('b', null, g.title), h('div', { class: 'muted small' }, g.desc))))));
  },
  open(id, mode) {
    Cleanup.run();
    const g = GAMES.find(x => x.id === id);
    ({ notes: gameNotes, keys: gameKeys, highlow: gameHighLow, copycat: gameCopyCat, rhythm: gameRhythm, sing: gameSing })[id](g, mode);
  },
};
function levelSeg(onChange) {
  const seg = h('div', { class: 'seg' }, ...LEVELS.map(([k, l]) => h('button', { class: Practice.level === k ? 'on' : '', onclick: () => { Practice.level = k; Store.set('level', k); onChange && onChange(); } }, l)));
  return seg;
}

/** shared game frame: total rounds, round(api) renders one question into api.stage */
function GameShell(g, total, round, opts = {}) {
  const v = $('#view-practice');
  const dots = h('div', { class: 'dots' }, ...Array.from({ length: total }, () => h('i')));
  const stage = h('div', { class: 'stage' });
  const api = {
    stage, n: 0, score: 0, busy: false,
    result(ok, from) {
      if (api.busy) return; api.busy = true;
      dots.children[api.n].className = ok ? 'good' : 'bad';
      if (ok) { api.score++; Players.addStars(1, from); Sound.yes(); } else Sound.no();
      api.n++;
      setTimeout(() => { api.busy = false; api.n >= total ? finish() : next(); }, opts.pause ?? 1300);
    },
  };
  function next() { Cleanup.run(); stage.replaceChildren(); round(api); }
  function finish() {
    Cleanup.run();
    const perfect = api.score === total;
    if (api.score >= total * 0.8) celebrate();
    if (perfect) Players.addStars(3, stage);
    stage.replaceChildren(h('div', { class: 'huge' }, perfect ? '🏆' : api.score >= total * 0.6 ? '🌟' : '💪'),
      h('h2', null, `${api.score} out of ${total}!`),
      h('p', { class: 'muted' }, perfect ? 'Perfect! +3 bonus stars!' : api.score >= total * 0.6 ? 'Great job!' : 'Keep practicing — you are getting better!'),
      h('div', { class: 'row', style: { justifyContent: 'center' } }, btn(opts.againLabel || '🔁 Play again', () => Practice.open(g.id, opts.mode), 'big good'), btn('🎯 Other games', () => Practice.render(), 'alt big')),
      g.more ? h('p', { style: { marginTop: '18px' } }, h('a', { class: 'more-link', href: g.more[0], target: '_blank', rel: 'noopener' }, '🔗 ' + g.more[1] + ' on musictheory.net')) : '');
    opts.onFinish && opts.onFinish(stage);
  }
  v.replaceChildren(
    h('button', { class: 'back', onclick: () => (opts.onBack || (() => Practice.render()))() }, '← ' + (opts.backLabel || 'All games')),
    h('div', { class: 'game-head' }, h('h2', null, `${g.em} ${g.title}`), h('span', { class: 'spacer' }), opts.noLevel ? null : levelSeg(() => Practice.open(g.id, opts.mode))),
    dots, stage);
  next();
  return api;
}

/* ---- Note Names ---- */
function gameNotes(g) {
  const pool = { easy: naturalsBetween(60, 67), medium: naturalsBetween(60, 72), hard: naturalsBetween(57, 79) }[Practice.level];
  let prev;
  GameShell(g, 10, api => {
    let m; do { m = pick(pool); } while (m === prev); prev = m;
    const fb = feedbackEl();
    const answer = (L, el) => {
      if (api.busy) return;
      const ok = L === letterOf(m);
      Sound.note(m, { dur: 0.8 });
      say(fb, ok ? `Yes! That's ${letterOf(m)} 🎉` : `That one is ${letterOf(m)}`, ok);
      api.stage.querySelector('.staff-wrap').replaceChildren(staffSVG([{ m, d: 4 }], { width: 360, showTime: false, bars: false, letters: true, gap: 16 }).el);
      api.result(ok, el);
    };
    api.stage.append(h('div', { class: 'prompt' }, 'What is this note?'),
      h('div', { class: 'staff-wrap', style: { maxWidth: '400px', margin: '0 auto' } }, staffSVG([{ m, d: 4 }], { width: 360, showTime: false, bars: false, letters: false, gap: 16 }).el),
      h('div', { class: 'answer-row' }, ...LETTERS.map(L => ltrBtn(L, e => answer(L, e.currentTarget)))), fb,
      h('div', { class: 'muted small' }, 'You can also play the answer on the piano below.'));
    Cleanup.add(Input.on(midi => { if (!api.busy) answer(letterOf(midi), null); return 'mute'; }));
  });
}

/* ---- Find the Key ---- */
function gameKeys(g) {
  const lvl = Practice.level;
  const pool = lvl === 'hard' ? [60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71] : naturalsBetween(60, 71);
  let prev;
  GameShell(g, 10, api => {
    let t; do { t = pick(pool); } while (t === prev); prev = t;
    const fb = feedbackEl();
    const name = PC[pcOf(t)];
    const p = makePiano({ lo: 48, hi: 83, labels: lvl === 'easy' ? 'force' : 'none', onPress: m => press(m) });
    function press(m) {
      if (api.busy) return; Sound.note(m);
      const ok = pcOf(m) === pcOf(t);
      p.mark(m, ok ? 'good' : 'bad');
      if (!ok) for (let k = 48; k <= 83; k++) if (pcOf(k) === pcOf(t)) p.mark(k, 'hint');
      say(fb, ok ? 'You found it! 🎉' : `Oops, that was ${PC[pcOf(m)]}. ${name} is glowing.`, ok);
      api.result(ok, p.el);
    }
    api.stage.append(h('div', { class: 'prompt' }, 'Find this key:'),
      h('div', { class: 'huge', style: { color: COLORS[name[0]] } }, name + (Settings.solfege && !isBlack(t) ? ' · ' + SOLFEGE[name] : '')),
      h('div', { style: { margin: '16px 0' } }, p.el), fb,
      lvl === 'hard' ? h('div', { class: 'muted small' }, '♯ means "sharp": the black key just to the right.') : null);
    Cleanup.add(Input.on(m => { press(m); return 'mute'; }));
  });
}

/* ---- High or Low ---- */
function gameHighLow(g) {
  const [minGap, maxGap] = { easy: [7, 14], medium: [3, 6], hard: [1, 2] }[Practice.level];
  GameShell(g, 10, api => {
    const a = 55 + Math.floor(Math.random() * 18), gap = minGap + Math.floor(Math.random() * (maxGap - minGap + 1));
    const b = Math.random() < 0.5 ? a + gap : a - gap;
    const fb = feedbackEl();
    const play = () => seq([a, b], 0.9, { dur: 0.8 });
    const answer = (firstHigher, el) => { if (api.busy) return; const ok = firstHigher === a > b; say(fb, ok ? 'Great ears! 👂' : `The ${a > b ? 'first' : 'second'} one was higher.`, ok); api.result(ok, el); };
    api.stage.append(h('div', { class: 'prompt' }, 'Which sound is HIGHER?'),
      h('div', { class: 'answer-row' }, btn('1️⃣ First', e => answer(true, e.currentTarget), 'big alt'), btn('2️⃣ Second', e => answer(false, e.currentTarget), 'big alt')),
      btn('🔁 Listen again', play, 'warm'), fb);
    setTimeout(play, 350);
  });
}

/* ---- Copy Cat ---- */
function gameCopyCat(g) {
  const cfg = { easy: [2, [60, 62, 64]], medium: [3, [60, 62, 64, 65, 67]], hard: [4, naturalsBetween(60, 72)] }[Practice.level];
  GameShell(g, 8, api => {
    const tune = Array.from({ length: cfg[0] }, () => pick(cfg[1]));
    let pos = 0, listening = false;
    const fb = feedbackEl();
    const marks = h('div', { class: 'answer-row' }, ...tune.map(() => h('span', { class: 'ltr sm', style: { background: '#e5ddcc' } }, '?')));
    const p = makePiano({ lo: 60, hi: 72, labels: Practice.level === 'hard' ? 'none' : 'auto', onPress: m => press(m) });
    function play() { listening = false; say(fb, '👂 Listen…'); seq(tune, 0.6, { dur: 0.55 }); tune.forEach((m, i) => setTimeout(() => p.mark(m, 'hint', 450), i * 600 + 100)); setTimeout(() => { listening = true; pos = 0; say(fb, '🐱 Your turn! Play it back.'); }, tune.length * 600 + 300); }
    function press(m) {
      Sound.note(m);
      if (!listening || api.busy) return;
      if (m === tune[pos]) {
        const s = marks.children[pos]; s.textContent = letterOf(m); s.style.background = colorOf(m); pos++;
        if (pos === tune.length) { say(fb, 'Purr-fect! 😺', true); api.result(true, p.el); }
      } else {
        p.mark(m, 'bad', 400); say(fb, `Not quite — it was ${tune.map(letterOf).join(' ')}`, false);
        tune.forEach((t, i) => { const s = marks.children[i]; s.textContent = letterOf(t); s.style.background = colorOf(t); });
        api.result(false, p.el);
      }
    }
    api.stage.append(h('div', { class: 'prompt' }, `Copy the ${tune.length}-note tune!`), marks, h('div', { style: { margin: '12px 0' } }, p.el), btn('🔁 Hear it again', play, 'warm'), fb);
    Cleanup.add(Input.on(m => { press(m); return 'mute'; }));
    setTimeout(play, 500);
  });
}

/* ---- Rhythm Echo ---- */
const RHYTHMS = {
  easy: ['1010 1010', '1010 1000', '1000 1000', '1010 0010', '1000 1010'],
  medium: ['1110 1010', '1010 1110', '1111 1010', '1011 1010', '1110 1110', '1010 1111'],
  hard: ['1111 1110', '1101 1010', '1011 1011', '1110 1101', '1111 1111', '1011 1110'],
};
function rhythmItems(pat) {
  // 8 eighth-note slots, read one beat (2 slots) at a time
  const s = pat.replace(/\s/g, ''), items = [];
  for (let b = 0; b < 4; b++) {
    const p = s.slice(b * 2, b * 2 + 2);
    if (p === '10') items.push({ m: 67, d: 1 });
    else if (p === '11') items.push({ m: 67, d: 0.5 }, { m: 67, d: 0.5 });
    else if (p === '01') items.push({ rest: true, d: 0.5 }, { m: 67, d: 0.5 });
    else { const last = items[items.length - 1]; if (last && !last.rest && last.d === 1 && b % 2 === 1) last.d = 2; else items.push({ rest: true, d: 1 }); }
  }
  return items;
}
function gameRhythm(g) {
  const bpm = { easy: 72, medium: 80, hard: 90 }[Practice.level], tol = { easy: 0.17, medium: 0.13, hard: 0.1 }[Practice.level];
  let prev;
  GameShell(g, 8, api => {
    let pat; do { pat = pick(RHYTHMS[Practice.level]); } while (pat === prev); prev = pat;
    const slots = pat.replace(/\s/g, '').split('').map(Number), spb = 60 / bpm;
    const fb = feedbackEl(), beats = h('div', { class: 'beat-dots' }, ...[0, 1, 2, 3].map(() => h('i')));
    const pad = h('button', { class: 'drum-pad' }, '🥁');
    let phase = 'idle', expected = [], taps = [], loop = null;
    const staff = h('div', { class: 'staff-wrap', style: { maxWidth: '520px', margin: '0 auto' } }, staffSVG(rhythmItems(pat), { width: 480, letters: false, showTime: true, timeSig: [4, 4] }).el);
    function lightBeat(i) { $$('i', beats).forEach((d, k) => d.classList.toggle('on', k === i % 4)); }
    function demo() {
      if (phase === 'demo' || phase === 'yours') return; phase = 'demo'; say(fb, '👂 Listen…');
      const ctx = Sound.init(), t0 = ctx.currentTime + 0.2;
      for (let i = 0; i < 4; i++) { Sound.click(i === 0, t0 + i * spb); setTimeout(() => lightBeat(i), (t0 + i * spb - ctx.currentTime) * 1000); }
      const s0 = t0 + 4 * spb;
      slots.forEach((v, i) => { if (v) Sound.drum('drum', s0 + i * spb / 2); });
      for (let i = 0; i < 4; i++) { Sound.click(false, s0 + i * spb); setTimeout(() => lightBeat(i), (s0 + i * spb - ctx.currentTime) * 1000); }
      setTimeout(yourTurn, (s0 + 4 * spb - ctx.currentTime) * 1000);
    }
    function yourTurn() {
      phase = 'count'; say(fb, '🥁 Your turn! 1… 2… 3… 4… then tap!');
      const ctx = Sound.ctx, t0 = ctx.currentTime + 0.05, s0 = t0 + 4 * spb;
      for (let i = 0; i < 8; i++) { Sound.click(i % 4 === 0, t0 + i * spb); setTimeout(() => lightBeat(i), (t0 + i * spb - ctx.currentTime) * 1000); }
      expected = slots.map((v, i) => v ? s0 + i * spb / 2 : null).filter(x => x != null); taps = [];
      setTimeout(() => phase = 'yours', (s0 - ctx.currentTime - tol) * 1000);
      setTimeout(judge, (s0 + 4 * spb - ctx.currentTime + 0.15) * 1000);
    }
    function tap() {
      Sound.drum('drum'); pad.classList.add('hit'); setTimeout(() => pad.classList.remove('hit'), 90);
      if (phase === 'yours') taps.push(Sound.ctx.currentTime);
    }
    function judge() {
      if (!document.body.contains(pad)) return;
      phase = 'done'; lightBeat(-1);
      const used = new Set(); let hits = 0;
      expected.forEach(t => { let best = -1, bd = 1; taps.forEach((x, k) => { if (!used.has(k) && Math.abs(x - t) < bd) { bd = Math.abs(x - t); best = k; } }); if (best >= 0 && bd <= tol) { used.add(best); hits++; } });
      const extra = taps.length - used.size, ok = hits === expected.length && extra === 0;
      say(fb, ok ? 'You echoed it perfectly! 🎉' : !taps.length ? 'I didn\'t hear any taps!' : `${hits} of ${expected.length} taps on time${extra > 0 ? `, ${extra} extra` : ''}.`, ok);
      if (ok || taps.length) api.result(ok, pad);
      else { phase = 'idle'; }
    }
    pad.addEventListener('pointerdown', e => { e.preventDefault(); tap(); });
    function onKey(e) { if (e.code === 'Space' && document.body.contains(pad)) { tap(); return true; } }
    keyListeners.add(onKey); Cleanup.add(() => keyListeners.delete(onKey));
    Cleanup.add(Input.on(() => { tap(); return 'mute'; }));
    api.stage.append(h('div', { class: 'prompt' }, 'Listen, then tap it back on the drum'), staff, beats,
      h('div', { style: { margin: '10px 0' } }, pad), h('div', { class: 'row', style: { justifyContent: 'center' } }, btn('▶ Start', demo, 'good big')), fb,
      h('div', { class: 'muted small' }, 'Tap the drum, press the space bar, or hit any piano key.'));
  });
}

/* ---- Sing It ---- */
function gameSing(g, mode) {
  const v = $('#view-practice');
  if (!mode) {
    v.replaceChildren(h('button', { class: 'back', onclick: () => Practice.render() }, '← All games'), h('h2', null, '🎤 Sing It!'),
      h('p', { class: 'muted' }, 'These games use the microphone. Your voice stays on this device; nothing is recorded or sent anywhere.'),
      h('div', { class: 'grid' },
        h('button', { class: 'lesson-card', onclick: () => gameSing(g, 'match') }, h('span', { class: 'em' }, '🎯'), h('span', null, h('b', null, 'Match the Note'), h('div', { class: 'muted small' }, 'Hear a note, then sing it.'))),
        h('button', { class: 'lesson-card', onclick: () => gameSing(g, 'ladder') }, h('span', { class: 'em' }, '🪜'), h('span', null, h('b', null, 'Sing the Ladder'), h('div', { class: 'muted small' }, 'Do Re Mi all the way up!'))),
        h('button', { class: 'lesson-card', onclick: () => gameSing(g, 'free') }, h('span', { class: 'em' }, '🔎'), h('span', null, h('b', null, 'What Am I Singing?'), h('div', { class: 'muted small' }, 'See your note live on the piano.'))),
        h('button', { class: 'lesson-card', onclick: () => SingProgress.render() }, h('span', { class: 'em' }, '📈'), h('span', null, h('b', null, 'My Singing Progress'), h('div', { class: 'muted small' }, 'See your pitch get better week by week.')))),
      h('p', { class: 'muted small', style: { marginTop: '16px' } }, 'Tip: grown-ups and kids sing in different octaves — that\'s OK! The game counts any octave of the right note (except on Hard).'));
    return;
  }
  const tol = { easy: 60, medium: 40, hard: 28 }[Practice.level], anyOct = Practice.level !== 'hard';
  const startMic = async stage => {
    const ok = await Mic.start();
    if (!ok) stage.prepend(h('p', { class: 'feedback bad' }, 'Please allow the microphone, then press Play again.'));
    return ok;
  };
  if (mode === 'free') {
    Cleanup.run();
    const big = h('div', { class: 'huge' }, '🎤'), sub = h('div', { class: 'muted' }, 'Start singing!');
    const p = makePiano({ lo: 48, hi: 79, onPress: m => Sound.note(m) });
    let raf, lastM = null;
    v.replaceChildren(h('button', { class: 'back', onclick: () => gameSing(g) }, '← Sing games'), h('h2', null, '🔎 What Am I Singing?'),
      h('div', { class: 'stage' }, big, sub, h('div', { style: { marginTop: '14px' } }, p.el)));
    startMic(v).then(ok => {
      if (!ok) return;
      const loop = () => {
        raf = requestAnimationFrame(loop);
        const r = Mic.read(); if (!r) return;
        const m = Math.round(r.midi), c = Math.round((r.midi - m) * 100);
        if (m !== lastM) { if (lastM != null) p.unmark('hint'); p.mark(m, 'hint'); lastM = m; }
        big.textContent = PC[pcOf(m)] + (Settings.solfege && !isBlack(m) ? ' · ' + SOLFEGE[letterOf(m)] : '');
        big.style.color = colorOf(m);
        sub.textContent = Math.abs(c) < 15 ? '🎯 Right in tune!' : c < 0 ? 'a tiny bit flat (low)' : 'a tiny bit sharp (high)';
      };
      loop();
    });
    Cleanup.add(() => { cancelAnimationFrame(raf); Mic.stop(); });
    return;
  }
  const ladder = mode === 'ladder';
  const pool = { easy: [60, 62, 64, 65, 67], medium: naturalsBetween(60, 69), hard: naturalsBetween(57, 72) }[Practice.level];
  const ladderNotes = Practice.level === 'easy' ? [60, 62, 64, 65, 67] : [60, 62, 64, 65, 67, 69, 71, 72];
  let prev;
  const rec = makeSingRec(mode);
  const api = GameShell({ ...g, title: ladder ? 'Sing the Ladder' : 'Match the Note' }, ladder ? ladderNotes.length : 6, api => {
    let target; if (ladder) target = ladderNotes[api.n]; else { do { target = pick(pool); } while (target === prev); prev = target; }
    const L = letterOf(target);
    let giveUp;
    rec.note(target);
    const meter = makeSingMeter({
      target, tolerance: tol, anyOctave: anyOct, holdMs: ladder ? 700 : 900,
      onPitch: (p, c) => rec.pitch(p, c),
      onDone: () => { meter.stop(); clearTimeout(giveUp); Sound.note(target, { dur: 0.6 }); api.result(true, meter.el); },
    });
    const play = () => { Mic.mute(1.3); Sound.note(target, { dur: 1.1, inst: 'flute' }); };
    api.stage.append(
      h('div', { class: 'prompt' }, ladder ? `Step ${api.n + 1}: sing ${SOLFEGE[L]}!` : 'Listen, then sing this note:'),
      h('div', { class: 'row', style: { justifyContent: 'center' } }, h('span', { class: 'ltr', style: letterBtnStyle(L) }, L), h('b', { style: { fontSize: '1.6rem' } }, SOLFEGE[L])),
      meter.el,
      h('div', { class: 'row', style: { justifyContent: 'center' } }, btn('🔊 Hear the note', play, 'warm'), btn('⏭ Skip', () => { meter.stop(); rec.skip(); api.result(false, null); }, 'alt sm')));
    startMic(api.stage).then(ok => { if (ok) { play(); meter.start(); } });
    Cleanup.add(() => { meter.stop(); clearTimeout(giveUp); });
  }, {
    mode, pause: 900, onBack: () => { Cleanup.run(); Mic.stop(); gameSing(g); }, backLabel: 'Sing games', againLabel: '🔁 Sing it again',
    onFinish: stage => { Mic.stop(); stage.append(singResultEl(rec.finish(), () => Practice.open('sing', mode), { noAgain: true })); },
  });
}
