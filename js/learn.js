'use strict';
/* ===== Learn: kid-sized lessons adapted from Open Music Theory (CC BY-SA 4.0) ===== */

const OMT = 'https://viva.pressbooks.pub/openmusictheory/';
const MTN = 'https://www.musictheory.net';

const btn = (label, fn, cls = '') => h('button', { class: 'btn ' + cls, onclick: fn }, label);
const ltrBtn = (L, fn, cls = '') => h('button', { class: 'ltr ' + cls, style: letterBtnStyle(L), onclick: fn }, Settings.solfege ? SOLFEGE[L] : L);
function staffBox(items, opts = {}) { return h('div', { class: 'staff-wrap' }, staffSVG(items, { width: 560, showTime: false, bars: false, ...opts }).el); }
function seq(midis, gap = 0.4, opts = {}) { const t = Sound.now(); midis.forEach((m, i) => Sound.note(m, { when: t + i * gap, dur: gap * 0.95, ...opts })); }
function feedbackEl() { return h('div', { class: 'feedback' }); }
function say(el, text, good) { el.textContent = text; el.className = 'feedback ' + (good === true ? 'good' : good === false ? 'bad' : ''); }

/** mini quiz: n rounds of a question generator q(round) -> {prompt, el, check} */
function highLowQuiz(box, rounds = 3, minGap = 5) {
  let r = 0, score = 0, a, b;
  const fb = feedbackEl(), prompt = h('div', { class: 'prompt' });
  const b1 = btn('1️⃣ First sound', () => answer(a > b), 'alt big'), b2 = btn('2️⃣ Second sound', () => answer(b > a), 'alt big');
  const replay = btn('🔁 Listen again', play, 'sm warm');
  function next() {
    if (r >= rounds) { say(fb, `You got ${score} of ${rounds}! 🎉`, true); if (score === rounds) celebrate(); return; }
    a = 55 + Math.floor(Math.random() * 18); do { b = 55 + Math.floor(Math.random() * 18); } while (Math.abs(a - b) < minGap);
    prompt.textContent = `Round ${r + 1}: Which sound is HIGHER?`; say(fb, ''); setTimeout(play, 300);
  }
  function play() { seq([a, b], 0.8); }
  function answer(ok) { r++; if (ok) { score++; say(fb, 'Yes! 🐦', true); Sound.yes(); } else { say(fb, 'Not quite — listen again next time!', false); Sound.no(); } setTimeout(next, 1100); }
  box.append(prompt, h('div', { class: 'answer-row' }, b1, b2), replay, fb);
  next();
}

function tapAlong(box) {
  const ball = h('div', { class: 'bouncer' }), track = h('div', { class: 'ball-track' }, ball, h('div', { class: 'floor' }));
  const fb = feedbackEl(), score = { good: 0, n: 0 };
  let loop = null, beatTimes = [], raf = 0, bpm = 80;
  const pad = h('button', { class: 'drum-pad' }, '🥁');
  const startB = btn('▶ Start', start, 'good'), stopB = btn('⏹ Stop', stop, 'alt');
  const tempo = h('div', { class: 'seg' }, ...[['🐢 Slow', 60], ['🚶 Medium', 80], ['🐇 Fast', 110]].map(([l, v]) => h('button', { class: v === bpm ? 'on' : '', onclick: e => { bpm = v; $$('button', tempo).forEach(x => x.classList.toggle('on', x === e.target)); if (loop) { stop(); start(); } } }, l)));
  function animate() {
    raf = requestAnimationFrame(animate);
    if (!beatTimes.length) return;
    const now = Sound.ctx.currentTime, spb = 60 / bpm;
    const last = beatTimes.filter(t => t <= now).pop() ?? beatTimes[0] - spb;
    const ph = clamp((now - last) / spb, 0, 1);
    ball.style.top = (94 - Math.sin(ph * Math.PI) * 90) + 'px';
  }
  function start() { stop(); score.good = score.n = 0; beatTimes = []; loop = beatLoop({ bpm, onBeat: () => { } }); const t0 = Sound.ctx.currentTime + 0.12; for (let i = 0; i < 400; i++) beatTimes.push(t0 + i * 60 / bpm); animate(); say(fb, 'Tap the drum when the ball lands!'); }
  function stop() { loop && loop.stop(); loop = null; cancelAnimationFrame(raf); beatTimes = []; }
  function tap() {
    Sound.drum('drum'); pad.classList.add('hit'); setTimeout(() => pad.classList.remove('hit'), 90);
    if (!loop) return;
    const now = Sound.ctx.currentTime; const near = beatTimes.reduce((p, t) => Math.abs(t - now) < Math.abs(p - now) ? t : p, 1e9);
    const off = now - near; score.n++;
    if (Math.abs(off) < 0.09) { score.good++; say(fb, `🎯 Right on the beat! (${score.good})`, true); }
    else say(fb, off < 0 ? '⏩ A little early' : '⏪ A little late');
  }
  pad.addEventListener('pointerdown', e => { e.preventDefault(); tap(); });
  keyListeners.add(tapKey); function tapKey(e) { if (e.code === 'Space' && document.body.contains(pad)) { tap(); return true; } }
  Cleanup.add(() => { stop(); keyListeners.delete(tapKey); });
  box.append(tempo, track, h('div', { class: 'row', style: { justifyContent: 'center' } }, startB, stopB), h('div', { style: { margin: '14px 0', textAlign: 'center' } }, pad), fb, h('div', { class: 'muted small', style: { textAlign: 'center' } }, 'Tip: the space bar or any piano key works as a drum too.'));
  const offIn = Input.on((m) => { if (document.body.contains(pad)) { tap(); return 'mute'; } }); Cleanup.add(offIn);
}

function countBeats(box) {
  const nums = h('div', { class: 'count-nums' }, ...[1, 2, 3, 4].map(n => h('b', null, n)));
  let loop = null;
  const fb = feedbackEl();
  box.append(nums, h('div', { class: 'row', style: { justifyContent: 'center', margin: '12px 0' } },
    btn('▶ Count with me', () => { loop && loop.stop(); loop = beatLoop({ bpm: 84, onBeat: i => { $$('b', nums).forEach((b, k) => b.classList.toggle('on', k === i % 4)); if (i % 4 === 0) Sound.drum('kick'); } }); }, 'good'),
    btn('⏹ Stop', () => { loop && loop.stop(); $$('b', nums).forEach(b => b.classList.remove('on')); }, 'alt')), fb);
  say(fb, 'Hear the louder click? That is beat 1!');
  Cleanup.add(() => loop && loop.stop());
}

function interactiveStaff(box) {
  // click a line or space between C4 and G5 to place a note and hear it
  const fb = feedbackEl(); let placed = null;
  const wrap = h('div', { class: 'staff-wrap' });
  function draw() {
    wrap.replaceChildren(staffSVG(placed ? [{ m: placed, d: 4 }] : [], { width: 560, showTime: false, bars: false, letters: true }).el);
    const svg = $('svg', wrap); svg.style.cursor = 'pointer';
    svg.addEventListener('pointerdown', e => {
      const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
      const p = pt.matrixTransform(svg.getScreenCTM().inverse());
      const G = 12, top = G * 3.5, step = Math.round(30 + (top + G * 4 - p.y) / (G / 2));
      const s = clamp(step, 28, 39); const oct = Math.floor(s / 7), L = LETTERS[s % 7];
      placed = LETTER_PC[L] + (oct + 1) * 12; // step 28 = C4
      Sound.note(placed, { dur: 0.8 }); say(fb, `That's ${L}${Settings.solfege ? ' (' + SOLFEGE[L] + ')' : ''} — ${s % 2 === 0 ? 'on a line' : 'in a space'}${s === 28 ? ' (a ledger line!)' : ''}`, true);
      draw();
    });
  }
  draw(); box.append(wrap, fb); say(fb, 'Tap anywhere on the staff!');
}

function findKeys(box, targets, prompt) {
  const fb = feedbackEl(); let i = 0; const found = new Set();
  const p = makePiano({ lo: 48, hi: 84, labels: 'none', onPress: m => press(m) });
  const pr = h('div', { class: 'prompt' });
  function show() {
    if (typeof targets === 'string') { pr.textContent = prompt; return; }
    if (i >= targets.length) { pr.textContent = 'You found them all! 🎉'; celebrate(); return; }
    pr.innerHTML = `Find <span class="ltr sm" style="background:${COLORS[targets[i]]}">${targets[i]}</span>`;
  }
  function press(m) {
    Sound.note(m);
    const L = letterOf(m);
    if (typeof targets === 'string') { // find all of a letter
      if (L === targets && !isBlack(m)) { found.add(m); p.mark(m, 'good'); say(fb, `Yes! ${found.size} found`, true); if (found.size === 4) { say(fb, 'You found every C! 🎉', true); celebrate(); } }
      else { p.mark(m, 'bad', 400); say(fb, isBlack(m) ? 'That is a black key — C is white!' : `That's ${L}. Look for the two black keys!`, false); }
      return;
    }
    if (L === targets[i] && !isBlack(m)) { p.mark(m, 'good', 700); Sound.yes(); i++; say(fb, 'Great!', true); show(); }
    else { p.mark(m, 'bad', 400); say(fb, `That's ${isBlack(m) ? 'a black key' : L}. Try again!`, false); }
  }
  show(); box.append(pr, p.el, fb);
}

function chordBuilder(box) {
  const fb = feedbackEl(), got = new Set();
  const p = makePiano({ lo: 60, hi: 72, onPress: m => { Sound.note(m); got.add(pcOf(m)); p.mark(m, [0, 4, 7].includes(pcOf(m)) ? 'good' : 'bad', [0, 4, 7].includes(pcOf(m)) ? 0 : 400); check(m); } });
  function check(m) {
    if (![0, 4, 7].includes(pcOf(m))) { say(fb, `${letterOf(m)} isn't in the C chord. Skip a key!`, false); return; }
    const have = [0, 4, 7].filter(x => got.has(x)).length;
    say(fb, have === 3 ? 'You built the C chord! C – E – G 🎉' : `${have} of 3 notes…`, have === 3);
    if (have === 3) { Sound.chord([60, 64, 67], { dur: 1.5 }); celebrate(); got.clear(); setTimeout(() => p.unmark(), 1500); }
  }
  box.append(h('div', { class: 'prompt' }, 'Play C, then skip D and play E, then skip F and play G.'), p.el, fb);
}

function happySad(box) {
  const chords = [['C major 😊', [60, 64, 67], true], ['A minor 😢', [57, 60, 64], false], ['F major 😊', [53, 57, 60], true], ['D minor 😢', [50, 53, 57], false], ['G major 😊', [55, 59, 62], true], ['E minor 😢', [52, 55, 59], false]];
  const fb = feedbackEl(); let cur, r = 0, score = 0;
  const pr = h('div', { class: 'prompt' });
  function next() { if (r >= 4) { say(fb, `${score} of 4 — great ears!`, true); if (score === 4) celebrate(); return; } cur = pick(chords); pr.textContent = `Chord ${r + 1}: happy or sad?`; setTimeout(play, 300); }
  function play() { Sound.chord(cur[1], { dur: 1.6 }); }
  function ans(happy) { r++; const ok = happy === cur[2]; if (ok) { score++; Sound.yes(); } else Sound.no(); say(fb, (ok ? 'Yes! ' : 'That was ') + cur[0], ok); setTimeout(next, 1400); }
  box.append(h('div', { class: 'row' }, btn('C major 😊', () => Sound.chord([60, 64, 67], { dur: 1.5 }), 'alt sm'), btn('C minor 😢', () => Sound.chord([60, 63, 67], { dur: 1.5 }), 'alt sm')),
    h('hr', { style: { border: 0, borderTop: '2px dashed var(--line)', margin: '16px 0' } }), pr,
    h('div', { class: 'answer-row' }, btn('😊 Happy (major)', () => ans(true), 'big good'), btn('😢 Sad (minor)', () => ans(false), 'big')), btn('🔁 Again', play, 'sm warm'), fb);
  next();
}

function rhythmBuilder(box) {
  const bar = []; const fb = feedbackEl();
  const view = h('div');
  const parts = { 'ta (quarter)': [{ m: 67, d: 1 }], 'ti-ti (two eighths)': [{ m: 67, d: 0.5 }, { m: 67, d: 0.5 }], 'ta-a (half)': [{ m: 67, d: 2 }], 'shh (rest)': [{ rest: true, d: 1 }] };
  const total = () => bar.reduce((s, x) => s + x.d, 0);
  function draw() { view.replaceChildren(staffBox(bar.length ? bar : [{ rest: true, d: 4 }], { letters: false, bars: false })); say(fb, `${total()} of 4 beats used`, total() === 4); }
  const adders = Object.entries(parts).map(([k, v]) => btn(k, () => { const d = v.reduce((s, x) => s + x.d, 0); if (total() + d > 4) { say(fb, 'Too many beats! Clear and try again.', false); return; } bar.push(...v); draw(); }, 'alt sm'));
  box.append(h('div', { class: 'row' }, ...adders), view, h('div', { class: 'row' },
    btn('▶ Play my rhythm', () => { if (!bar.length) return; const items = bar; const t = Sound.now() + 0.6, spb = 60 / 90; for (let i = 0; i < 4; i++) Sound.click(i === 0, t - 4 * spb + i * spb + 0.0); let x = t; items.forEach(it => { if (!it.rest) Sound.drum('drum', x); x += it.d * spb; }); }, 'good'),
    btn('🧹 Clear', () => { bar.length = 0; draw(); }, 'alt')), fb);
  draw();
}

function durationDemo(items, label) {
  return box => {
    box.append(staffBox(items, { letters: false, bars: false }), h('div', { class: 'row', style: { marginTop: '10px' } },
      btn('▶ Play with the beat', () => {
        const spb = 60 / 84, t = Sound.now() + 0.15; let x = t; const total = items.reduce((s, i) => s + i.d, 0);
        for (let i = 0; i < total; i++) Sound.click(i % 4 === 0, t + i * spb);
        items.forEach(it => { if (!it.rest) Sound.note(it.m, { when: x, dur: it.d * spb * 0.95 }); x += it.d * spb; });
      }, 'good'), label ? h('span', { class: 'pill' }, label) : null));
  };
}

const LESSONS = [
  {
    id: 'high-low', em: '🐘', title: 'High and Low Sounds', steps: [
      { say: 'Every sound has a PITCH. Pitch means how high or low a sound is. Elephants make low sounds. Birds make high sounds.', show: b => b.append(h('div', { class: 'answer-row' }, btn('🐘 Low sound', () => seq([36, 43], 0.5), 'big'), btn('🐦 High sound', () => seq([84, 88, 91], 0.15), 'big warm'))) },
      { say: 'On a piano, the keys on the LEFT sound low. The keys on the RIGHT sound high. Slide your finger from left to right and hear the sound climb!', show: b => b.append(makePiano({ lo: 36, hi: 84 }).el) },
      { say: 'Ear game! Listen to two sounds. Which one is higher?', show: b => highLowQuiz(b, 4, 4) },
    ]
  },
  {
    id: 'beat', em: '💓', title: 'The Steady Beat', steps: [
      { say: 'Music has a heartbeat called the BEAT. It keeps going, steady like a clock: tick, tick, tick, tick.', show: b => tapAlong(b) },
      { say: 'We count beats in groups. Lots of songs count 1-2-3-4, 1-2-3-4. Beat 1 is the strong one!', show: b => countBeats(b) },
    ]
  },
  {
    id: 'alphabet', em: '🔤', title: 'The Music Alphabet', steps: [
      { say: 'Music uses only 7 letters: A B C D E F G. After G, we start over at A again!', show: b => { const notes = [57, 59, 60, 62, 64, 65, 67, 69]; b.append(h('div', { class: 'answer-row' }, ...['A', 'B', 'C', 'D', 'E', 'F', 'G', 'A'].map((L, i) => ltrBtn(L, () => Sound.note(notes[i])))), h('div', { class: 'row', style: { justifyContent: 'center' } }, btn('▶ Play them all', () => seq(notes, 0.35), 'good'))); } },
      { say: 'Look at the black keys. They come in little families: groups of 2 and groups of 3.', show: b => { const p = makePiano({ lo: 48, hi: 84, labels: 'none' }); for (let m = 48; m <= 84; m++) { if ([1, 3].includes(pcOf(m))) p.mark(m, 'mark2'); if ([6, 8, 10].includes(pcOf(m))) p.mark(m, 'mark3'); } b.append(p.el, h('p', { class: 'muted', style: { textAlign: 'center' } }, '🟠 groups of 2   🔵 groups of 3')); } },
      { say: 'C lives just to the LEFT of the 2 black keys. Can you find all four C\'s?', show: b => findKeys(b, 'C', 'Tap every C you can find!') },
      { say: 'Now find more! D is between the 2 black keys. F is left of the 3 black keys.', show: b => findKeys(b, ['D', 'F', 'E', 'G', 'A', 'B']) },
    ]
  },
  {
    id: 'staff', em: '🎼', title: 'Meet the Staff', more: [MTN + '/lessons/10', 'The Staff, Clefs & Ledger Lines'], steps: [
      { say: 'Music is written on a STAFF: 5 lines with 4 spaces in between. Count them with your finger!', show: b => b.append(staffBox([], { clef: false })) },
      { say: 'Notes sit ON a line or IN a space. The higher a note sits on the staff, the higher it sounds. Try it!', show: b => interactiveStaff(b) },
      { say: 'This curly sign is the TREBLE CLEF. It curls around the second line from the bottom — so that line is G!', show: b => b.append(staffBox([{ m: 67, d: 4 }]), h('div', { class: 'row' }, btn('▶ Hear G', () => Sound.note(67, { dur: 1 }), 'good'))) },
      { say: 'Memory tricks! The lines are E G B D F: "Every Good Boy Does Fine". The spaces spell a word: F A C E!', show: b => { const lines = parseSong('E4 G4 B4 D5 F5').map(x => ({ ...x, d: 1 })), sp = parseSong('F4 A4 C5 E5'); b.append(h('h3', null, 'Lines: Every Good Boy Does Fine'), staffBox(lines), btn('▶ Play lines', () => seq(lines.map(x => x.m), 0.4), 'sm good'), h('h3', { style: { marginTop: '14px' } }, 'Spaces: F A C E'), staffBox(sp), btn('▶ Play spaces', () => seq(sp.map(x => x.m), 0.4), 'sm good')); } },
      { say: 'MIDDLE C sits below the staff on its own little line, called a ledger line. It\'s right in the middle of the piano!', show: b => { const p = makePiano({ lo: 48, hi: 72 }); p.mark(60, 'hint'); b.append(staffBox([{ m: 60, d: 4 }]), p.el); } },
    ]
  },
  {
    id: 'lengths', em: '⏱️', title: 'Long and Short Notes', more: [MTN + '/lessons/11', 'Note Duration'], steps: [
      { say: 'Notes also tell us how LONG to play. A QUARTER NOTE gets 1 beat. Say "ta"!', show: durationDemo(parseSong('G4 G4 G4 G4'), 'ta ta ta ta') },
      { say: 'Two EIGHTH NOTES share 1 beat. Say "ti-ti"! See the little flag?', show: durationDemo(parseSong('G4 G4:0.5 G4:0.5 G4 G4:0.5 G4:0.5'), 'ta ti-ti ta ti-ti') },
      { say: 'A HALF NOTE lasts 2 beats: "ta-a". It\'s hollow inside!', show: durationDemo(parseSong('G4:2 G4:2'), 'ta-a ta-a') },
      { say: 'A WHOLE NOTE lasts 4 beats: "ta-a-a-a". It has no stem at all!', show: durationDemo(parseSong('G4:4'), 'ta-a-a-a') },
      { say: 'A REST means be quiet. Shh! This squiggly rest lasts 1 beat.', show: durationDemo(parseSong('G4 r:1 G4 r:1'), 'ta shh ta shh') },
      { say: 'Your turn: build a 4-beat rhythm, then play it!', show: rhythmBuilder },
    ]
  },
  {
    id: 'scale', em: '🪜', title: 'Do Re Mi: The Scale Ladder', more: [MTN + '/exercises/keyboard', 'Practice finding keys'], steps: [
      { say: 'A SCALE is a ladder of notes going up one step at a time. The C major scale uses only white keys: C D E F G A B C.', show: b => { const sc = [60, 62, 64, 65, 67, 69, 71, 72]; const p = makePiano({ lo: 60, hi: 72 }); b.append(staffBox(sc.map(m => ({ m, d: 1 }))), p.el, h('div', { class: 'row' }, btn('▶ Climb the ladder', () => { seq(sc, 0.45); sc.forEach((m, i) => setTimeout(() => p.mark(m, 'hint', 420), i * 450 + 100)); }, 'good'))); } },
      { say: 'Each step has a singing name: Do Re Mi Fa Sol La Ti Do! Tap the ladder and sing along.', show: b => { const sc = [60, 62, 64, 65, 67, 69, 71, 72]; b.append(h('div', { class: 'ladder' }, ...sc.map((m, i) => h('button', { style: { background: colorOf(m), width: (140 + i * 18) + 'px' }, onclick: () => Sound.note(m, { dur: 0.8 }) }, SOLFEGE[letterOf(m)] + ' · ' + letterOf(m)))), h('div', { class: 'row', style: { justifyContent: 'center', marginTop: '12px' } }, btn('▶ Sing up', () => seq(sc, 0.6), 'good'), btn('▼ Sing down', () => seq(sc.slice().reverse(), 0.6), 'alt'))); } },
      { say: 'Most steps are WHOLE steps (a key in between). Two are HALF steps — no key in between: Mi–Fa and Ti–Do. Can you see them?', show: b => { const p = makePiano({ lo: 60, hi: 72 }); [64, 65, 71, 72].forEach(m => p.mark(m, 'mark')); b.append(p.el, h('div', { class: 'row' }, btn('Mi → Fa', () => seq([64, 65], 0.6), 'alt sm'), btn('Ti → Do', () => seq([71, 72], 0.6), 'alt sm'), btn('Do → Re (whole)', () => seq([60, 62], 0.6), 'alt sm'))); } },
      { say: 'Now sing it into the microphone! The Sing It game will listen and tell you when you hit each note.', show: b => b.append(btn('🎤 Play "Sing the Ladder"', () => { go('practice'); Practice.open('sing', 'ladder'); }, 'big warm')) },
    ]
  },
  {
    id: 'chords', em: '🎹', title: 'Chords: Notes Together', steps: [
      { say: 'A CHORD is 3 or more notes played at the same time. It makes music sound big and full!', show: b => b.append(h('div', { class: 'answer-row' }, btn('One at a time', () => seq([60, 64, 67], 0.4), 'alt big'), btn('All together!', () => Sound.chord([60, 64, 67], { dur: 1.5 }), 'big good'))) },
      { say: 'Use the SKIP trick: play a key, skip one, play, skip one, play. C – E – G is the C chord!', show: chordBuilder },
      { say: 'MAJOR chords sound happy. MINOR chords sound sad. Can you hear the difference?', show: happySad },
      { say: 'Songs travel between chords. Listen: C → F → G → C. That last chord feels like coming home!', show: b => { const prog = [['C', [48, 60, 64, 67]], ['F', [53, 60, 65, 69]], ['G', [55, 59, 62, 67]], ['C', [48, 60, 64, 67]]]; const lbl = h('div', { class: 'answer-row' }, ...prog.map(([n]) => h('span', { class: 'ltr', style: letterBtnStyle(n) }, n))); b.append(lbl, h('div', { class: 'row', style: { justifyContent: 'center' } }, btn('▶ Play the journey', () => { const t = Sound.now(); prog.forEach(([n, ms], i) => { Sound.chord(ms, { when: t + i * 1.1, dur: 1 }); setTimeout(() => $$('.ltr', lbl).forEach((x, k) => x.classList.toggle('dim', k !== i)), i * 1100); }); setTimeout(() => $$('.ltr', lbl).forEach(x => x.classList.remove('dim')), 4600); }, 'good'))); } },
    ]
  },
  {
    id: 'loud-fast', em: '🔊', title: 'Loud, Soft, Fast, Slow', steps: [
      { say: 'Music words often come from Italian! FORTE (f) means loud. PIANO (p) means soft. The piano got its name because it can play soft AND loud!', show: b => { const mel = [67, 64, 65, 62, 60]; b.append(h('div', { class: 'answer-row' }, ...[['p  soft', 0.25], ['mp  medium soft', 0.45], ['mf  medium loud', 0.7], ['f  loud', 1]].map(([l, v]) => btn(l, () => seq(mel, 0.3, { vel: v }), 'alt')))); } },
      { say: 'TEMPO is how fast the beat goes. ADAGIO means slow, like a turtle. ALLEGRO means fast, like a rabbit!', show: b => { const tw = parseSong('C4 C4 G4 G4 A4 A4 G4:2'); let c; b.append(h('div', { class: 'answer-row' }, ...[['🐢 Adagio', 60], ['🚶 Moderato', 100], ['🐇 Allegro', 150]].map(([l, bpm]) => btn(l, () => { c && c.stop(); c = playItems(tw, { bpm }); }, 'big alt')))); Cleanup.add(() => c && c.stop()); } },
      { say: 'Getting louder little by little is a CRESCENDO. Getting softer is a DECRESCENDO. Listen!', show: b => { const notes = [60, 62, 64, 65, 67, 69, 71, 72]; b.append(h('div', { class: 'answer-row' }, btn('📈 Crescendo', () => { const t = Sound.now(); notes.forEach((m, i) => Sound.note(m, { when: t + i * 0.32, vel: 0.12 + i * 0.12 })); }, 'big good'), btn('📉 Decrescendo', () => { const t = Sound.now(); notes.slice().reverse().forEach((m, i) => Sound.note(m, { when: t + i * 0.32, vel: 1 - i * 0.12 })); }, 'big'))); } },
    ]
  },
];

const Learn = {
  render() {
    const v = $('#view-learn'); Cleanup.run();
    const done = Players.cur.done;
    v.replaceChildren(
      h('h1', null, '📖 Learn'),
      h('p', { class: 'muted' }, `Short lessons to do together. ${Players.cur.emoji} ${Players.cur.name} has finished ${LESSONS.filter(l => done[l.id]).length} of ${LESSONS.length}.`),
      h('div', { class: 'grid' }, ...LESSONS.map((l, i) => h('button', { class: 'lesson-card', onclick: () => this.open(l.id) },
        h('span', { class: 'em' }, l.em), h('span', null, h('div', { class: 'num' }, 'LESSON ' + (i + 1)), h('b', null, l.title)), done[l.id] ? h('span', { class: 'done' }, '✅') : null))),
      attribution());
  },
  open(id, stepIdx = 0) {
    const l = LESSONS.find(x => x.id === id); if (!l) return this.render();
    Cleanup.run();
    const v = $('#view-learn');
    const s = l.steps[stepIdx], last = stepIdx === l.steps.length - 1;
    const vis = h('div', { class: 'lesson-visual' });
    v.replaceChildren(h('div', { class: 'lesson' },
      h('button', { class: 'back', onclick: () => this.render() }, '← All lessons'),
      h('h2', null, `${l.em} ${l.title}`),
      h('div', { class: 'dots' }, ...l.steps.map((_, i) => h('i', { class: i <= stepIdx ? 'on' : '' }))),
      h('div', { class: 'card' },
        h('div', { class: 'lesson-text' }, s.say),
        h('div', { class: 'row' }, btn('🔊 Read to me', () => speak(s.say), 'sm alt')),
        vis),
      h('div', { class: 'row', style: { marginTop: '16px' } },
        stepIdx > 0 ? btn('← Back', () => this.open(id, stepIdx - 1), 'alt') : null,
        h('span', { class: 'spacer' }),
        last ? btn('🎉 I did it!', e => { if (!Players.cur.done[l.id]) { Players.markDone(l.id); Players.addStars(3, e.currentTarget); } celebrate(); setTimeout(() => this.render(), 900); }, 'good big')
          : btn('Next →', () => this.open(id, stepIdx + 1), 'big')),
      l.more && last ? h('p', { style: { marginTop: '18px' } }, h('a', { class: 'more-link', href: l.more[0], target: '_blank', rel: 'noopener' }, '🔗 Want more? musictheory.net: ' + l.more[1])) : null,
      attribution()));
    s.show(vis);
    scrollTo({ top: 0, behavior: 'smooth' });
  },
};
function attribution() {
  return h('p', { class: 'attrib' }, 'Lesson ideas adapted from ', h('a', { href: OMT, target: '_blank', rel: 'noopener' }, 'Open Music Theory'),
    ' by Mark Gotham, Kyle Gullings, Chelsey Hamm, Bryn Hughes, Brian Jarvis, Megan Lavengood & John Peterson (CC BY-SA 4.0). These kid-sized versions are shared under the same ',
    h('a', { href: 'https://creativecommons.org/licenses/by-sa/4.0/', target: '_blank', rel: 'noopener' }, 'CC BY-SA 4.0'), ' license.');
}
function speak(text) {
  if (!('speechSynthesis' in window)) return toast('Read-aloud is not available in this browser');
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(/[A-Z]{2,}/g, w => w.toLowerCase())); u.rate = 0.92; u.pitch = 1.1;
  speechSynthesis.speak(u);
}
