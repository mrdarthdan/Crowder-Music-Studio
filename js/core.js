'use strict';
/* ===== Crowder Music Studio — core: helpers, storage, players, sound, input, piano, staff ===== */

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(Infinity)) if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(c));
  return el;
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------- music basics ---------- */
const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const PC = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const LETTER_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const COLORS = { C: '#e53935', D: '#fb8c00', E: '#f2c200', F: '#43a047', G: '#1e88e5', A: '#5e35b1', B: '#d81b60' };
const SOLFEGE = { C: 'Do', D: 'Re', E: 'Mi', F: 'Fa', G: 'Sol', A: 'La', B: 'Ti' };
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
const ftom = f => 69 + 12 * Math.log2(f / 440);
const pcOf = m => ((m % 12) + 12) % 12;
const isBlack = m => [1, 3, 6, 8, 10].includes(pcOf(m));
const letterOf = m => PC[pcOf(m)][0];
const noteName = m => PC[pcOf(m)] + (Math.floor(m / 12) - 1);
const colorOf = m => COLORS[letterOf(m)];
function parseNote(s) {
  const m = /^([A-G])([#♯b♭]?)(-?\d)$/.exec(s.trim());
  if (!m) throw new Error('bad note ' + s);
  let v = LETTER_PC[m[1]] + (m[3] * 1 + 1) * 12;
  if (m[2] === '#' || m[2] === '♯') v++; else if (m[2] === 'b' || m[2] === '♭') v--;
  return v;
}
// diatonic staff step (C0 = 0). Sharps sit on the letter below.
const stepOf = m => (Math.floor(m / 12) - 1) * 7 + LETTERS.indexOf(letterOf(m));
function letterBtnStyle(L) { return { background: COLORS[L] }; }

/* ---------- storage ---------- */
const Store = {
  get(k, d) { try { const v = localStorage.getItem('cms_' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('cms_' + k, JSON.stringify(v)); } catch (e) { } },
};
const Settings = Object.assign({ letters: true, colors: true, solfege: false, realPiano: true, instrument: 'piano', volume: 0.8 }, Store.get('settings', {}));
function saveSettings() { Store.set('settings', Settings); }

/* ---------- players ---------- */
const Players = {
  list: Store.get('players', [
    { id: 'p1', name: 'Kid 1', emoji: '🦊', stars: 0, done: {} },
    { id: 'p2', name: 'Kid 2', emoji: '🐼', stars: 0, done: {} },
    { id: 'p3', name: 'Dad', emoji: '🦁', stars: 0, done: {} },
  ]),
  curId: Store.get('cur', 'p1'),
  get cur() { return this.list.find(p => p.id === this.curId) || this.list[0]; },
  save() { Store.set('players', this.list); Store.set('cur', this.curId); renderPlayers(); },
  select(id) { this.curId = id; this.save(); document.dispatchEvent(new CustomEvent('player')); },
  addStars(n, from) { const goal = this.practiced(); this.cur.stars += n; this.save(); starBurst(from, n); if (goal) celebrateStreak(goal, from); },
  markDone(id) { const goal = this.practiced(); this.cur.done[id] = Date.now(); this.save(); if (goal) celebrateStreak(goal); },
  /** counts today toward the current player's practice streak (progress.js) */
  practiced() { return typeof Streak !== 'undefined' ? Streak.log(this.cur) : null; },
};
function renderPlayers() {
  const box = $('#players'); if (!box) return;
  box.replaceChildren(...Players.list.map(p => h('button', {
    class: 'player' + (p.id === Players.curId ? ' on' : ''), title: `Switch to ${p.name}`,
    onclick: () => Players.select(p.id)
  }, h('span', { class: 'av' }, p.emoji), h('span', { class: 'nm' }, p.name), h('span', { class: 'st' }, '⭐' + p.stars), typeof streakBadge === 'function' ? streakBadge(p) : null)));
}

/* ---------- fx ---------- */
function toast(msg, ms = 1800) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toast._t); toast._t = setTimeout(() => t.hidden = true, ms);
}
function burst(x, y, chars = ['⭐', '🎵', '✨', '🎶'], n = 14) {
  const fx = $('#fx');
  for (let i = 0; i < n; i++) {
    const s = h('span', null, pick(chars));
    const a = Math.random() * Math.PI * 2, d = 80 + Math.random() * 160;
    s.style.left = x + 'px'; s.style.top = y + 'px';
    s.style.setProperty('--dx', Math.cos(a) * d + 'px'); s.style.setProperty('--dy', Math.sin(a) * d - 60 + 'px');
    s.style.setProperty('--rot', (Math.random() * 360 - 180) + 'deg');
    fx.append(s); setTimeout(() => s.remove(), 1200);
  }
}
function starBurst(from, n = 1) {
  let x = innerWidth / 2, y = innerHeight / 2;
  if (from && from.getBoundingClientRect) { const r = from.getBoundingClientRect(); x = r.left + r.width / 2; y = r.top + r.height / 2; }
  burst(x, y, ['⭐', '✨'], Math.min(6 + n * 2, 24));
}
function celebrate() { burst(innerWidth / 2, innerHeight / 2.5, ['🎉', '⭐', '🎵', '🎶', '✨', '🥳'], 30); Sound.fanfare(); }
function showModal(content) {
  $('#modalBody').replaceChildren(content); $('#modal').hidden = false;
}
function closeModal() { $('#modal').hidden = true; }

/* ---------- sound ---------- */
const Sound = {
  ctx: null, out: null, sampled: null, sampledState: 'off', _noise: null,
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return this.ctx; }
    const AC = window.AudioContext || window.webkitAudioContext;
    const ctx = this.ctx = new AC();
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    comp.connect(ctx.destination);
    this.master = ctx.createGain(); this.master.gain.value = Settings.volume; this.master.connect(comp);
    // small room reverb
    const len = ctx.sampleRate * 1.6, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    const conv = ctx.createConvolver(); conv.buffer = ir;
    const wet = ctx.createGain(); wet.gain.value = 0.16; conv.connect(wet); wet.connect(this.master);
    this.out = ctx.createGain(); this.out.connect(this.master); this.out.connect(conv);
    if (Settings.realPiano) this.loadPiano();
    return ctx;
  },
  now() { return this.init().currentTime; },
  setVolume(v) { Settings.volume = v; saveSettings(); if (this.master) this.master.gain.value = v; },
  async loadPiano() {
    if (this.sampledState !== 'off') return;
    this.sampledState = 'loading'; updateSoundStatus();
    try {
      const mod = await import('https://esm.sh/smplr@0.16.1');
      const p = new mod.SplendidGrandPiano(this.ctx, { destination: this.out, volume: 100 });
      await (typeof p.loaded === 'function' ? p.loaded() : p.load);
      this.sampled = p; this.sampledState = 'ready';
    } catch (e) { console.warn('Sampled piano unavailable, using built-in synth', e); this.sampledState = 'failed'; }
    updateSoundStatus();
  },
  noise() {
    if (this._noise) return this._noise;
    const ctx = this.ctx, b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return this._noise = b;
  },
  /** play a note. opts: dur (s), when (ctx time), inst, vel 0..1 */
  note(midi, opts = {}) {
    const ctx = this.init();
    const t = Math.max(opts.when || 0, ctx.currentTime + 0.005);
    const dur = opts.dur ?? 0.6, vel = opts.vel ?? 0.8, inst = opts.inst || Settings.instrument;
    if (inst === 'piano' && this.sampled && Settings.realPiano) {
      try { this.sampled.start({ note: midi, velocity: Math.round(30 + vel * 90), time: t, duration: Math.max(dur, 0.12) }); return; } catch (e) { }
    }
    (VOICES[inst] || VOICES.piano)(ctx, this.out, mtof(midi), t, dur, vel);
  },
  chord(midis, opts = {}) { midis.forEach(m => this.note(m, opts)); },
  drum(name, when = 0, vel = 1) {
    const ctx = this.init(), t = Math.max(when, ctx.currentTime + 0.005);
    (DRUMS[name] || DRUMS.kick)(ctx, this.out, t, vel);
  },
  click(accent = false, when = 0) {
    const ctx = this.init(), t = Math.max(when, ctx.currentTime + 0.005);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = accent ? 1600 : 1000; o.connect(g); g.connect(this.out);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(accent ? 0.5 : 0.3, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    o.start(t); o.stop(t + 0.06);
  },
  yes() { const t = this.now(); [72, 76, 79].forEach((m, i) => this.note(m, { inst: 'musicbox', when: t + i * 0.08, dur: 0.3, vel: 0.6 })); },
  no() { const t = this.now(); [55, 54].forEach((m, i) => this.note(m, { inst: 'marimba', when: t + i * 0.14, dur: 0.25, vel: 0.5 })); },
  fanfare() { const t = this.now(); [60, 64, 67, 72, 67, 72].forEach((m, i) => this.note(m, { inst: 'musicbox', when: t + i * 0.1, dur: i === 5 ? 0.8 : 0.2, vel: 0.6 })); },
  stopAll() { try { this.sampled && this.sampled.stop(); } catch (e) { } },
};
function env(g, t, a, peak, decayTo, decayT, end, rel) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + a);
  g.gain.setTargetAtTime(decayTo, t + a, decayT);
  g.gain.setTargetAtTime(0.0001, end, rel);
}
const VOICES = {
  piano(ctx, out, f, t, dur, vel) {
    const end = t + Math.max(dur, 0.12), stop = end + 0.8;
    const g = ctx.createGain(), lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(Math.min(f * 9, 12000), t); lp.frequency.exponentialRampToValueAtTime(Math.max(f * 2.5, 400), t + 1.2);
    lp.connect(g); g.connect(out);
    env(g, t, 0.004, 0.32 * vel, 0.06 * vel, 0.9, end, 0.12);
    [[1, 1, 0], [2, 0.5, 2], [3, 0.25, -3], [4, 0.12, 4]].forEach(([mul, amp, det]) => {
      const o = ctx.createOscillator(), og = ctx.createGain();
      o.type = mul === 1 ? 'triangle' : 'sine'; o.frequency.value = f * mul; o.detune.value = det;
      og.gain.value = amp; o.connect(og); og.connect(lp); o.start(t); o.stop(stop);
    });
  },
  marimba(ctx, out, f, t, dur, vel) {
    const g = ctx.createGain(); g.connect(out);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.45 * vel, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.connect(g); o.start(t); o.stop(t + 1);
    const o2 = ctx.createOscillator(), g2 = ctx.createGain(); o2.frequency.value = f * 4; g2.gain.setValueAtTime(0.25 * vel, t); g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    o2.connect(g2); g2.connect(out); o2.start(t); o2.stop(t + 0.2);
  },
  musicbox(ctx, out, f, t, dur, vel) {
    const g = ctx.createGain(); g.connect(out);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.3 * vel, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
    [[1, 'sine', 1], [3, 'sine', 0.18], [5.4, 'sine', 0.06]].forEach(([mul, type, amp]) => {
      const o = ctx.createOscillator(), og = ctx.createGain(); o.type = type; o.frequency.value = f * mul * 2; og.gain.value = amp;
      o.connect(og); og.connect(g); o.start(t); o.stop(t + 1.7);
    });
  },
  flute(ctx, out, f, t, dur, vel) {
    const end = t + Math.max(dur, 0.15), g = ctx.createGain(); g.connect(out);
    env(g, t, 0.06, 0.28 * vel, 0.22 * vel, 0.3, end, 0.08);
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 5; lg.gain.value = f * 0.006; lfo.connect(lg); lg.connect(o.frequency);
    const o2 = ctx.createOscillator(), g2 = ctx.createGain(); o2.type = 'triangle'; o2.frequency.value = f * 2; g2.gain.value = 0.15;
    o.connect(g); o2.connect(g2); g2.connect(g);
    [o, o2, lfo].forEach(x => { x.start(t); x.stop(end + 0.5); });
  },
  synth(ctx, out, f, t, dur, vel) {
    const end = t + Math.max(dur, 0.12), g = ctx.createGain(), lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.Q.value = 6; lp.frequency.setValueAtTime(f * 8, t); lp.frequency.exponentialRampToValueAtTime(f * 2, t + 0.3);
    lp.connect(g); g.connect(out); env(g, t, 0.01, 0.2 * vel, 0.12 * vel, 0.2, end, 0.1);
    [-6, 6].forEach(d => { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = d; o.connect(lp); o.start(t); o.stop(end + 0.5); });
  },
};
const DRUMS = {
  kick(ctx, out, t, v) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(0.9 * v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.4);
  },
  snare(ctx, out, t, v) {
    const n = ctx.createBufferSource(); n.buffer = Sound.noise();
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1200;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.5 * v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    n.connect(hp); hp.connect(g); g.connect(out); n.start(t); n.stop(t + 0.2);
    const o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'triangle'; o.frequency.value = 190;
    og.gain.setValueAtTime(0.35 * v, t); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.1); o.connect(og); og.connect(out); o.start(t); o.stop(t + 0.12);
  },
  hihat(ctx, out, t, v) {
    const n = ctx.createBufferSource(); n.buffer = Sound.noise();
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 7000;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.28 * v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    n.connect(hp); hp.connect(g); g.connect(out); n.start(t); n.stop(t + 0.08);
  },
  clap(ctx, out, t, v) {
    [0, 0.012, 0.024].forEach(d => {
      const n = ctx.createBufferSource(); n.buffer = Sound.noise();
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1500; bp.Q.value = 1.2;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.5 * v, t + d); g.gain.exponentialRampToValueAtTime(0.0001, t + d + (d === 0.024 ? 0.15 : 0.02));
      n.connect(bp); bp.connect(g); g.connect(out); n.start(t + d); n.stop(t + d + 0.2);
    });
  },
  drum(ctx, out, t, v) { // tom for rhythm games
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(110, t + 0.15);
    g.gain.setValueAtTime(0.8 * v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.35);
  },
};
function updateSoundStatus() {
  const el = $('#soundStatus'); if (!el) return;
  el.textContent = { off: 'Built-in sound', loading: 'Loading real piano…', ready: 'Real piano loaded ✓', failed: 'Real piano could not load — using built-in sound' }[Sound.sampledState];
}

/* ---------- input bus: on-screen keys, computer keys, MIDI keyboards ---------- */
const Input = {
  handlers: new Set(), lastSource: 'screen',
  on(fn) { this.handlers.add(fn); return () => this.handlers.delete(fn); },
  press(midi, source = 'screen', vel = 0.8) {
    this.lastSource = source;
    let consumed = false;
    for (const fn of [...this.handlers]) { if (fn(midi, source) === 'mute') consumed = true; }
    if (!consumed) Sound.note(midi, { vel, dur: 0.7 });
    Pianos.flash(midi);
  },
};
const KEYMAP = { a: 60, w: 61, s: 62, e: 63, d: 64, f: 65, t: 66, g: 67, y: 68, h: 69, u: 70, j: 71, k: 72, o: 73, l: 74, p: 75, ';': 76 };
const keyListeners = new Set();
document.addEventListener('keydown', e => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName)) return;
  for (const fn of keyListeners) if (fn(e) === true) { e.preventDefault(); return; }
  const m = KEYMAP[e.key.toLowerCase()];
  if (m != null) { e.preventDefault(); Input.press(m, 'computer'); }
});
const Midi = {
  inputs: 0,
  async init() {
    if (!navigator.requestMIDIAccess) { this.status('Use Chrome or Edge for USB keyboards'); return; }
    try {
      const acc = await navigator.requestMIDIAccess();
      const hook = () => {
        let n = 0;
        acc.inputs.forEach(inp => {
          n++;
          inp.onmidimessage = ev => {
            const [st, note, vel] = ev.data, cmd = st & 0xf0;
            if (cmd === 0x90 && vel > 0) { Sound.init(); Input.press(note, 'midi', vel / 127); }
          };
        });
        this.inputs = n;
        this.status(n ? `🎹 Keyboard connected${n > 1 ? ' (' + n + ')' : ''}` : 'No keyboard plugged in', !!n);
      };
      acc.onstatechange = hook; hook();
    } catch (e) { this.status('Keyboard access was blocked'); }
  },
  status(t, ok) { const el = $('#midiStatus'); if (el) { el.textContent = t; el.className = 'pill ' + (ok ? 'ok' : 'muted'); } },
};

/* ---------- on-screen piano ---------- */
const Pianos = {
  all: new Set(),
  flash(midi) { for (const p of this.all) p.flash(midi); },
};
/** opts: lo, hi, onPress(midi) (default: Input.press), labels(bool|'force'|'none') */
function makePiano(opts = {}) {
  let lo = opts.lo ?? 60, hi = opts.hi ?? 84;
  const el = h('div', { class: 'piano' });
  const keys = new Map();
  function build() {
    el.replaceChildren(); keys.clear();
    if (isBlack(lo)) lo--; if (isBlack(hi)) hi++;
    const whites = []; for (let m = lo; m <= hi; m++) if (!isBlack(m)) whites.push(m);
    const W = whites.length;
    whites.forEach(m => {
      const L = letterOf(m);
      const k = h('div', { class: 'k wk', 'data-m': m }, h('span', { class: 'lab', style: { background: COLORS[L] } }, Settings.solfege ? SOLFEGE[L] : L));
      el.append(k); keys.set(m, k);
    });
    for (let m = lo; m <= hi; m++) if (isBlack(m)) {
      const wi = whites.indexOf(m - 1); if (wi < 0) continue;
      const bw = 62 / W;
      const k = h('div', { class: 'k bk', 'data-m': m, style: { left: `calc(${(wi + 1) * 100 / W}% - ${bw / 2}%)`, width: bw + '%' } });
      el.append(k); keys.set(m, k);
    }
    applyLabels();
  }
  function applyLabels() {
    const mode = opts.labels ?? 'auto';
    el.classList.toggle('nolabels', mode === 'none' || (mode === 'auto' && !Settings.letters));
    el.classList.toggle('nocolor', !Settings.colors);
    $$('.lab', el).forEach(l => { const m = +l.parentNode.dataset.m; l.textContent = Settings.solfege ? SOLFEGE[letterOf(m)] : letterOf(m); });
  }
  const down = new Map();
  el.addEventListener('pointerdown', e => {
    const k = e.target.closest('.k'); if (!k) return;
    e.preventDefault(); Sound.init();
    try { el.setPointerCapture(e.pointerId); } catch (_) { }
    down.set(e.pointerId, +k.dataset.m); trigger(+k.dataset.m);
  });
  el.addEventListener('pointermove', e => {
    if (!down.has(e.pointerId)) return;
    const k = document.elementFromPoint(e.clientX, e.clientY)?.closest('.k');
    if (k && el.contains(k) && +k.dataset.m !== down.get(e.pointerId)) { down.set(e.pointerId, +k.dataset.m); trigger(+k.dataset.m); }
  });
  const up = e => down.delete(e.pointerId);
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  function trigger(m) { (opts.onPress || Input.press.bind(Input))(m, 'screen'); if (opts.onPress) api.flash(m); }
  const api = {
    el,
    flash(m) { const k = keys.get(m); if (!k) return; k.classList.add('down'); clearTimeout(k._t); k._t = setTimeout(() => k.classList.remove('down'), 220); },
    mark(m, cls, ms) { const k = keys.get(m); if (!k) return; k.classList.add(cls); if (ms) setTimeout(() => k.classList.remove(cls), ms); },
    unmark(cls) { keys.forEach(k => k.classList.remove(...(cls ? [cls] : ['hint', 'good', 'bad', 'mark', 'mark2', 'mark3']))); },
    setRange(a, b) { lo = a; hi = b; build(); },
    relabel: applyLabels,
    destroy() { Pianos.all.delete(api); },
    get range() { return [lo, hi]; },
  };
  build();
  if (!opts.onPress) Pianos.all.add(api);
  if (!opts.dock) { // a piano inside the page: tuck the bottom piano away so there aren't two
    document.body.classList.add('inline-piano');
    Cleanup.add(() => { document.body.classList.remove('inline-piano'); api.destroy(); });
  }
  return api;
}

/* ---------- staff renderer (SVG) ---------- */
/**
 * items: [{m: midi | ms:[midis], d: quarter-beats}, {rest:true, d}]
 * opts: {width, timeSig:[n,d], letters, clef, bars, gap, colorNotes, emptyBars}
 * Returns {svg, el} where el is a wrapper div. Notes are <g class="sn" data-i="i">.
 */
const DUR_OK = [4, 3, 2, 1.5, 1, 0.5];
function staffSVG(items, opts = {}) {
  const G = opts.gap || 12, width = opts.width || 760, letters = opts.letters ?? Settings.letters;
  const ts = opts.timeSig || [4, 4], barLen = ts[0] * 4 / ts[1];
  const sysH = G * 4 + G * 7 + (letters ? 26 : 8);
  const top0 = G * 3.5;
  const clefW = opts.clef === false ? 14 : 44, tsW = opts.showTime === false ? 0 : 28;
  // split into measures
  const measures = []; let cur = [], acc = 0;
  items.forEach((it, i) => { cur.push({ ...it, i }); acc += it.d; if (opts.bars !== false && acc >= barLen - 1e-6) { measures.push(cur); cur = []; acc = 0; } });
  if (cur.length) measures.push(cur);
  if (!measures.length) measures.push([]);
  const noteW = d => 30 + 16 * Math.min(d, 4);
  const mW = ms => Math.max(ms.reduce((s, it) => s + noteW(it.d), 14), opts.minBar || 60);
  // lay out systems
  const systems = []; let line = [], lw = 0;
  measures.forEach((ms, mi) => {
    const w = mW(ms), avail = width - (systems.length === 0 ? clefW + tsW : clefW) - 10;
    if (line.length && lw + w > avail) { systems.push(line); line = []; lw = 0; }
    line.push(ms); lw += w;
  });
  systems.push(line);
  let out = [];
  const H = systems.length * sysH + 6;
  systems.forEach((sys, si) => {
    const top = top0 + si * sysH, yOf = step => top + G * 4 - (step - 30) * G / 2;
    for (let l = 0; l < 5; l++) out.push(`<line x1="4" x2="${width - 4}" y1="${top + l * G}" y2="${top + l * G}" stroke="#8a83a6" stroke-width="1.3"/>`);
    out.push(`<line x1="4" x2="4" y1="${top}" y2="${top + 4 * G}" stroke="#8a83a6" stroke-width="1.5"/>`);
    let x = 8;
    if (opts.clef !== false) { out.push(`<text x="${x}" y="${top + G * 3.3}" font-size="${G * 5.6}" font-family="'Noto Music','Segoe UI Symbol','Apple Symbols','Bravura',Symbola,serif" fill="#2b2350">𝄞</text>`); x += clefW - 8; }
    if (si === 0 && tsW) { out.push(`<text x="${x + 4}" y="${top + G * 1.9}" font-size="${G * 2}" font-weight="900" fill="#2b2350" font-family="Georgia,serif">${ts[0]}</text><text x="${x + 4}" y="${top + G * 3.9}" font-size="${G * 2}" font-weight="900" fill="#2b2350" font-family="Georgia,serif">${ts[1]}</text>`); x += tsW; }
    const natural = sys.reduce((s, ms) => s + mW(ms), 0), availW = width - 8 - x;
    const stretch = opts.stretch === false || si === systems.length - 1 && natural < availW * 0.7 ? 1 : availW / natural;
    sys.forEach((ms, mi) => {
      let mx = x + 10; const mw = mW(ms) * stretch;
      ms.forEach(it => {
        const w = noteW(it.d) * stretch, cx = mx + 12;
        out.push(noteGlyph(it, cx, yOf, G, top, letters, opts));
        mx += w;
      });
      x += mw;
      if (opts.bars !== false && (mi < sys.length - 1 || si < systems.length - 1 || ms.reduce((s, it) => s + it.d, 0) >= barLen - 1e-6)) {
        const end = si === systems.length - 1 && mi === sys.length - 1;
        out.push(`<line x1="${x}" x2="${x}" y1="${top}" y2="${top + 4 * G}" stroke="#8a83a6" stroke-width="${end ? 3 : 1.5}"/>`);
      }
    });
  });
  const svg = `<svg viewBox="0 0 ${width} ${H}" width="${width}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="music staff">${out.join('')}</svg>`;
  const el = h('div', { class: 'staff', html: svg });
  return { svg, el };
}
function noteGlyph(it, cx, yOf, G, top, letters, opts) {
  const parts = [];
  const color = '#2b2350';
  if (it.rest) {
    const midY = top + 2 * G;
    if (it.d >= 4) parts.push(`<rect x="${cx - 7}" y="${top + G}" width="14" height="${G * 0.5}" fill="${color}"/>`);
    else if (it.d >= 2) parts.push(`<rect x="${cx - 7}" y="${midY - G * 0.5}" width="14" height="${G * 0.5}" fill="${color}"/>`);
    else if (it.d >= 1) parts.push(`<path d="M${cx - 3} ${midY - G * 1.5} l6 ${G * 0.8} l-6 ${G * 0.7} l6 ${G * 0.7} q-8 -2 -3 ${G * 0.9}" fill="none" stroke="${color}" stroke-width="2.6" stroke-linejoin="round"/>`);
    else parts.push(`<circle cx="${cx - 3}" cy="${midY - G * 0.4}" r="3" fill="${color}"/><path d="M${cx - 3} ${midY - G * 0.4} q5 2 7 -2 l-6 ${G * 1.8}" fill="none" stroke="${color}" stroke-width="2"/>`);
    if (it.d === 1.5 || it.d === 3) parts.push(`<circle cx="${cx + 10}" cy="${midY - G * 0.5}" r="2.4" fill="${color}"/>`);
    return `<g class="sn" data-i="${it.i}">${parts.join('')}</g>`;
  }
  const ms = it.ms || [it.m];
  const steps = ms.map(stepOf);
  const hollow = it.d >= 2, stem = it.d < 4;
  const avg = steps.reduce((a, b) => a + b, 0) / steps.length, up = avg < 34;
  const rx = G * 0.66, ry = G * 0.47;
  // ledger lines
  const lo = Math.min(...steps), hi = Math.max(...steps);
  for (let s = 28; s >= lo; s -= 2) parts.push(`<line x1="${cx - rx - 5}" x2="${cx + rx + 5}" y1="${yOf(s)}" y2="${yOf(s)}" stroke="#8a83a6" stroke-width="1.5"/>`);
  for (let s = 40; s <= hi; s += 2) parts.push(`<line x1="${cx - rx - 5}" x2="${cx + rx + 5}" y1="${yOf(s)}" y2="${yOf(s)}" stroke="#8a83a6" stroke-width="1.5"/>`);
  ms.forEach((m, k) => {
    const y = yOf(steps[k]);
    const fill = opts.colorNotes ? colorOf(m) : color;
    parts.push(`<ellipse cx="${cx}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(-20 ${cx} ${y})" fill="${hollow ? '#fff' : fill}" stroke="${fill}" stroke-width="${hollow ? 2.6 : 1}"/>`);
    if (isBlack(m)) parts.push(`<text x="${cx - rx - 13}" y="${y + G * 0.45}" font-size="${G * 1.5}" fill="${color}" font-weight="700">♯</text>`);
    if (it.d === 1.5 || it.d === 3) parts.push(`<circle cx="${cx + rx + 6}" cy="${y - (steps[k] % 2 === 0 ? G * 0.35 : 0)}" r="2.5" fill="${color}"/>`);
  });
  if (stem) {
    const sx = up ? cx + rx - 1 : cx - rx + 1;
    const y1 = up ? yOf(lo) : yOf(hi), y2 = up ? yOf(hi) - G * 3.4 : yOf(lo) + G * 3.4;
    parts.push(`<line x1="${sx}" x2="${sx}" y1="${y1}" y2="${y2}" stroke="${color}" stroke-width="1.8"/>`);
    if (it.d === 0.5) parts.push(up
      ? `<path d="M${sx} ${y2} q2 ${G * 1.2} ${G * 0.9} ${G * 1.6} q${G * 0.4} ${G * 0.5} 0 ${G * 1.5}" fill="none" stroke="${color}" stroke-width="2.4"/>`
      : `<path d="M${sx} ${y2} q2 ${-G * 1.2} ${G * 0.9} ${-G * 1.6} q${G * 0.4} ${-G * 0.5} 0 ${-G * 1.5}" fill="none" stroke="${color}" stroke-width="2.4"/>`);
  }
  if (letters) {
    const ly = top + G * 4 + G * 5.2;
    const L = letterOf(ms[ms.length - 1]);
    parts.push(`<circle cx="${cx}" cy="${ly}" r="10" fill="${Settings.colors ? COLORS[L] : '#eee'}"/><text x="${cx}" y="${ly + 4.5}" text-anchor="middle" font-size="12" font-weight="900" fill="${Settings.colors ? '#fff' : '#333'}" font-family="sans-serif">${Settings.solfege ? SOLFEGE[L] : L}</text>`);
  }
  return `<g class="sn" data-i="${it.i}">${parts.join('')}</g>`;
}
/** split a duration into staff-friendly pieces */
function splitDur(d) { const out = []; let r = d; while (r > 1e-6) { const p = DUR_OK.find(x => x <= r + 1e-6) || 0.5; out.push(p); r -= p; } return out; }

/* ---------- song text format: "C4 D4:2 r:1 | E4:0.5" ---------- */
function parseSong(str) {
  return str.split(/\s+/).filter(t => t && t !== '|').map(tok => {
    const [n, d] = tok.split(':'); const dur = d ? +d : 1;
    if (n === 'r') return { rest: true, d: dur };
    if (n.includes('+')) return { ms: n.split('+').map(parseNote), d: dur };
    return { m: parseNote(n), d: dur };
  });
}

/* ---------- metronome / timing helpers ---------- */
function beatLoop({ bpm, beats = Infinity, onBeat, accent = true, sound = true, perBar = 4 }) {
  const ctx = Sound.init(); const spb = 60 / bpm; let n = 0, next = ctx.currentTime + 0.12, stopped = false;
  const timers = [];
  const tick = () => {
    if (stopped) return;
    while (next < ctx.currentTime + 0.15 && n < beats) {
      const i = n, t = next;
      if (sound) Sound.click(accent && i % perBar === 0, t);
      timers.push(setTimeout(() => !stopped && onBeat && onBeat(i, t), Math.max(0, (t - ctx.currentTime) * 1000)));
      n++; next += spb;
    }
    if (n >= beats) return;
    timers.push(setTimeout(tick, 30));
  };
  tick();
  return { stop() { stopped = true; timers.forEach(clearTimeout); }, get spb() { return spb; } };
}

/** play a parsed song: items, bpm, onNote(i) callback; returns controller */
function playItems(items, { bpm = 100, onNote, onEnd, inst, startAt = 0 } = {}) {
  const ctx = Sound.init(), spb = 60 / bpm; let t = ctx.currentTime + 0.1; const timers = []; let stopped = false;
  items.slice(startAt).forEach((it, k) => {
    const i = k + startAt;
    if (!it.rest) Sound.chord(it.ms || [it.m], { when: t, dur: it.d * spb * 0.95, inst });
    const at = t;
    timers.push(setTimeout(() => !stopped && onNote && onNote(i), (at - ctx.currentTime) * 1000));
    t += it.d * spb;
  });
  timers.push(setTimeout(() => { if (!stopped) { onNote && onNote(-1); onEnd && onEnd(); } }, (t - ctx.currentTime) * 1000 + 100));
  return { stop() { stopped = true; timers.forEach(clearTimeout); Sound.stopAll(); onNote && onNote(-1); } };
}

/* ---------- microphone pitch detection ---------- */
const Mic = {
  stream: null, analyser: null, buf: null, hist: [], muteUntil: 0,
  async start() {
    const ctx = Sound.init();
    if (this.stream) return true;
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    } catch (e) { toast('Microphone is blocked — allow it in the browser to play singing games', 3500); return false; }
    const src = ctx.createMediaStreamSource(this.stream);
    this.analyser = ctx.createAnalyser(); this.analyser.fftSize = 2048; src.connect(this.analyser);
    this.buf = new Float32Array(2048);
    return true;
  },
  stop() { if (this.stream) this.stream.getTracks().forEach(t => t.stop()); this.stream = null; this.analyser = null; },
  /** ignore the mic while the app itself is playing a reference note */
  mute(sec) { this.muteUntil = Math.max(this.muteUntil, performance.now() + sec * 1000); this.hist = []; },
  /** returns {midi (float), freq, level} or null */
  read() {
    if (!this.analyser || performance.now() < this.muteUntil) return null;
    this.analyser.getFloatTimeDomainData(this.buf);
    const f = autoCorrelate(this.buf, this.ctxRate());
    if (f < 70 || f > 1400) { this.hist = []; return null; }
    const m = ftom(f);
    this.hist.push(m); if (this.hist.length > 5) this.hist.shift();
    if (this.hist.length < 3) return null;
    const s = this.hist.slice().sort((a, b) => a - b), med = s[Math.floor(s.length / 2)];
    return { midi: med, freq: mtof(med) };
  },
  ctxRate() { return Sound.ctx.sampleRate; },
};
function autoCorrelate(buf, rate) {
  let SIZE = buf.length, rms = 0;
  for (let i = 0; i < SIZE; i++) rms += buf[i] * buf[i];
  rms = Math.sqrt(rms / SIZE); if (rms < 0.012) return -1;
  let r1 = 0, r2 = SIZE - 1; const th = 0.2;
  for (let i = 0; i < SIZE / 2; i++) if (Math.abs(buf[i]) < th) { r1 = i; break; }
  for (let i = 1; i < SIZE / 2; i++) if (Math.abs(buf[SIZE - i]) < th) { r2 = SIZE - i; break; }
  const b = buf.slice(r1, r2); SIZE = b.length;
  const maxLag = Math.min(SIZE, Math.ceil(rate / 70));
  const c = new Float32Array(maxLag);
  for (let i = 0; i < maxLag; i++) { let s = 0; for (let j = 0; j < SIZE - i; j++) s += b[j] * b[j + i]; c[i] = s; }
  let d = 0; while (d < maxLag - 1 && c[d] > c[d + 1]) d++;
  let maxv = -1, maxp = -1;
  for (let i = d; i < maxLag; i++) if (c[i] > maxv) { maxv = c[i]; maxp = i; }
  if (maxp <= 0 || maxv / c[0] < 0.55) return -1;
  let T0 = maxp; const x1 = c[T0 - 1], x2 = c[T0], x3 = c[T0 + 1] ?? x2;
  const a = (x1 + x3 - 2 * x2) / 2, bb = (x3 - x1) / 2; if (a) T0 -= bb / (2 * a);
  return rate / T0;
}
/** cents distance from target, optionally ignoring octave */
function centsOff(sung, target, anyOctave = true) {
  let d = (sung - target) * 100;
  if (anyOctave) { d = ((d % 1200) + 1200) % 1200; if (d > 600) d -= 1200; }
  return d;
}

/**
 * Sing meter widget. opts: {target, tolerance (cents), holdMs, anyOctave, onDone, onPitch}
 * Returns {el, start(), stop(), setTarget(m)}
 */
function makeSingMeter(opts) {
  let target = opts.target, raf = 0, held = 0, last = 0, done = false;
  const tol = () => opts.tolerance || 50, RANGE = 250;
  const zone = h('div', { class: 'zone' }), ball = h('div', { class: 'ball off' }, '🎤');
  const meter = h('div', { class: 'meter' }, zone, ball);
  const ringC = 2 * Math.PI * 52;
  const ring = h('div', { html: `<svg class="hold-ring" viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" fill="none" stroke="#eee" stroke-width="12"/><circle class="arc" cx="60" cy="60" r="52" fill="none" stroke="#22a861" stroke-width="12" stroke-linecap="round" stroke-dasharray="${ringC}" stroke-dashoffset="${ringC}" transform="rotate(-90 60 60)"/><text class="rt" x="60" y="68" text-anchor="middle" font-size="26" font-weight="900" fill="#2b2350">–</text></svg>` });
  const hintEl = h('div', { class: 'feedback' }, 'Sing when you are ready!');
  const el = h('div', null, h('div', { class: 'sing-wrap' }, meter, ring), hintEl);
  function layout() { const zh = tol() / RANGE * 150; zone.style.top = (150 - zh) + 'px'; zone.style.height = (zh * 2) + 'px'; }
  layout();
  function frame(ts) {
    raf = requestAnimationFrame(frame);
    const dt = last ? ts - last : 16; last = ts;
    const p = Mic.read();
    if (!p) { ball.classList.add('off'); held = Math.max(0, held - dt * 0.5); paint(); return; }
    const c = centsOff(p.midi, target, opts.anyOctave !== false);
    ball.classList.remove('off');
    ball.style.top = clamp(150 - c / RANGE * 150, 10, 290) + 'px';
    const L = letterOf(Math.round(p.midi));
    ball.textContent = isBlack(Math.round(p.midi)) ? PC[pcOf(Math.round(p.midi))] : L;
    const ok = Math.abs(c) <= tol();
    ball.classList.toggle('ok', ok);
    $('.rt', ring).textContent = ball.textContent;
    if (ok) { held += dt; hintEl.textContent = 'Yes! Hold it…'; hintEl.className = 'feedback good'; }
    else { held = Math.max(0, held - dt); hintEl.textContent = c < 0 ? '⬆️ A little higher' : '⬇️ A little lower'; hintEl.className = 'feedback'; }
    opts.onPitch && opts.onPitch(p, c, ok);
    paint();
    if (!done && held >= (opts.holdMs || 900)) { done = true; opts.onDone && opts.onDone(); }
  }
  function paint() { $('.arc', ring).setAttribute('stroke-dashoffset', ringC * (1 - clamp(held / (opts.holdMs || 900), 0, 1))); }
  return {
    el,
    start() { cancelAnimationFrame(raf); last = 0; done = false; held = 0; raf = requestAnimationFrame(frame); },
    stop() { cancelAnimationFrame(raf); },
    setTarget(m) { target = m; held = 0; done = false; paint(); hintEl.textContent = 'Sing when you are ready!'; hintEl.className = 'feedback'; },
    setTolerance(t) { opts.tolerance = t; layout(); },
  };
}

/* ---------- simple view registry used by main.js ---------- */
const Views = {};
const Cleanup = { fns: [], add(f) { this.fns.push(f); }, run() { this.fns.splice(0).forEach(f => { try { f(); } catch (e) { console.warn(e); } }); } };
