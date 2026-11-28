'use strict';
/* ===== Create: grid composer with staff view, save/share and MIDI export ===== */

const SCALES = {
  major: { name: '🎼 Major (C D E…)', rows: [60, 62, 64, 65, 67, 69, 71, 72, 74, 76] },
  penta: { name: '🌈 Always sounds good', rows: [60, 62, 64, 67, 69, 72, 74, 76, 79, 81] },
};
const DRUM_ROWS = [['hihat', '🔔 Tick'], ['clap', '👏 Clap'], ['snare', '🪘 Snap'], ['kick', '🥁 Boom']];
const INSTRUMENTS = [['piano', '🎹 Piano'], ['marimba', '🪵 Marimba'], ['musicbox', '🎁 Music box'], ['flute', '🪈 Flute'], ['synth', '🤖 Synth']];
const SPB_STEPS = 2; // grid steps per beat (eighth notes)

function blankSong() { return { name: 'My Song', bpm: 100, inst: 'piano', scale: 'major', bars: 4, notes: [], drums: [] }; }

const Create = {
  song: Store.get('draft', null) || blankSong(),
  playing: null, cursor: 0, showStaff: false, stepLen: 2,
  get cols() { return this.song.bars * 4 * SPB_STEPS; },
  has(col, m) { return this.song.notes.some(n => n[0] === col && n[1] === m); },
  hasDrum(col, d) { return this.song.drums.some(n => n[0] === col && n[1] === d); },
  toggle(col, m, on) {
    const i = this.song.notes.findIndex(n => n[0] === col && n[1] === m);
    if (on && i < 0) this.song.notes.push([col, m]); else if (!on && i >= 0) this.song.notes.splice(i, 1);
  },
  toggleDrum(col, d, on) {
    const i = this.song.drums.findIndex(n => n[0] === col && n[1] === d);
    if (on && i < 0) this.song.drums.push([col, d]); else if (!on && i >= 0) this.song.drums.splice(i, 1);
  },
  save() { Store.set('draft', this.song); },

  render() {
    Cleanup.run(); this.stop();
    const v = $('#view-create'), S = this.song;
    const sel = (opts, val, on) => h('select', { onchange: e => on(e.target.value) }, ...opts.map(([k, l]) => h('option', { value: k, selected: k == val }, l)));
    const tempo = h('input', { type: 'range', min: 60, max: 170, value: S.bpm, oninput: e => { S.bpm = +e.target.value; tl.textContent = S.bpm; this.save(); } });
    const tl = h('b', null, S.bpm);
    this.playBtn = btn('▶ Play', () => this.playing ? this.stop() : this.play(), 'good');
    v.replaceChildren(
      h('div', { class: 'row' }, h('h1', null, '🎨 Create'), h('span', { class: 'spacer' }),
        h('input', { type: 'text', value: S.name, 'aria-label': 'Song name', style: { maxWidth: '220px', fontWeight: 800 }, oninput: e => { S.name = e.target.value; this.save(); } })),
      h('div', { class: 'comp-tools' },
        h('div', { class: 'grp' }, this.playBtn),
        h('div', { class: 'grp' }, '🐢', tempo, '🐇', tl),
        h('div', { class: 'grp' }, sel(INSTRUMENTS, S.inst, x => { S.inst = x; this.save(); Sound.note(64, { inst: x }); })),
        h('div', { class: 'grp' }, sel(Object.entries(SCALES).map(([k, s]) => [k, s.name]), S.scale, x => this.setScale(x))),
        h('div', { class: 'grp' }, sel([[2, '2 bars'], [4, '4 bars'], [8, '8 bars']], S.bars, x => { S.bars = +x; S.notes = S.notes.filter(n => n[0] < this.cols); S.drums = S.drums.filter(n => n[0] < this.cols); this.save(); this.render(); })),
        h('div', { class: 'grp' }, h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: this.showStaff, onchange: e => { this.showStaff = e.target.checked; this.drawStaff(); } }), '🎼 Show as sheet music'))),
      h('div', { class: 'comp' }, this.gridEl = h('div', { class: 'cgrid' })),
      this.staffEl = h('div', { style: { marginTop: '14px' } }),
      h('div', { class: 'row', style: { marginTop: '14px' } },
        btn('💾 Save', () => this.saveAs(), 'sm'), btn('📂 My songs', () => this.openList(), 'sm alt'),
        btn('🆕 New', () => { if (confirm('Start a new song? (Save first if you want to keep this one.)')) { this.song = blankSong(); this.save(); this.render(); } }, 'sm alt'),
        btn('🧹 Clear notes', () => { if (confirm('Clear all notes and drums?')) { S.notes = []; S.drums = []; this.save(); this.render(); } }, 'sm alt'),
        h('span', { class: 'spacer' }),
        btn('🔗 Share link', () => this.share(), 'sm alt'), btn('⬇️ MIDI file', () => this.exportMidi(), 'sm alt')),
      h('p', { class: 'muted small' }, 'Tap squares to add notes — drag to paint. Tap a number on top to move the ✏️ cursor, then play the piano (or a USB keyboard) to type notes in. MIDI files open in MuseScore, GarageBand and most music apps.'));
    this.drawGrid(); this.drawStaff();
    const off = Input.on(m => {
      if (this.playing) return;
      const rows = SCALES[S.scale].rows;
      let target = rows.includes(m) ? m : rows.find(r => pcOf(r) === pcOf(m));
      if (target == null) { toast(`${PC[pcOf(m)]} isn't in this scale`); return; }
      this.toggle(this.cursor, target, true); this.save();
      this.cursor = (this.cursor + this.stepLen) % this.cols; this.drawGrid(); this.drawStaff();
    });
    Cleanup.add(off); Cleanup.add(() => this.stop());
  },
  setScale(k) {
    const rows = SCALES[k].rows, lost = this.song.notes.filter(n => !rows.includes(n[1])).length;
    if (lost && !confirm(`${lost} note(s) aren't in this scale and will be removed. OK?`)) return this.render();
    this.song.scale = k; this.song.notes = this.song.notes.filter(n => rows.includes(n[1])); this.save(); this.render();
  },
  drawGrid() {
    const S = this.song, g = this.gridEl, cols = this.cols, rows = SCALES[S.scale].rows.slice().reverse();
    g.style.gridTemplateColumns = `auto repeat(${cols}, auto)`;
    const kids = [h('div', { class: 'rl' }, '✏️')];
    for (let c = 0; c < cols; c++) kids.push(h('div', { class: 'hdr' + (c % 8 === 0 && c ? ' bar' : '') + (c === this.cursor ? ' cursor' : ''), onclick: () => { this.cursor = c; this.drawGrid(); } }, c % 2 === 0 ? String(c / 2 % 4 + 1) : '·'));
    rows.forEach(m => {
      const L = letterOf(m);
      kids.push(h('div', { class: 'rl' }, Settings.solfege ? SOLFEGE[L] : '', h('span', { class: 'ltr', style: letterBtnStyle(L) }, L)));
      for (let c = 0; c < cols; c++) {
        const on = this.has(c, m);
        kids.push(h('div', { class: 'cell' + ((c >> 1) % 2 ? ' q2' : '') + (c % 8 === 0 && c ? ' bar' : '') + (on ? ' on' : ''), 'data-c': c, 'data-m': m, style: on ? { background: COLORS[L] } : null }));
      }
    });
    kids.push(h('div', { class: 'sep' }));
    DRUM_ROWS.forEach(([d, lab]) => {
      kids.push(h('div', { class: 'rl' }, lab));
      for (let c = 0; c < cols; c++) kids.push(h('div', { class: 'cell drum' + ((c >> 1) % 2 ? ' q2' : '') + (c % 8 === 0 && c ? ' bar' : '') + (this.hasDrum(c, d) ? ' on' : ''), 'data-c': c, 'data-d': d }));
    });
    g.replaceChildren(...kids);
    if (!g._wired) this.wire(g);
  },
  wire(g) {
    g._wired = true; let mode = null;
    const apply = cell => {
      if (!cell || !cell.classList.contains('cell')) return;
      const c = +cell.dataset.c;
      if (cell.dataset.d) { const d = cell.dataset.d, on = this.hasDrum(c, d); if (mode == null) mode = !on; if (on === mode) return; this.toggleDrum(c, d, mode); cell.classList.toggle('on', mode); if (mode) Sound.drum(d); }
      else { const m = +cell.dataset.m, on = this.has(c, m); if (mode == null) mode = !on; if (on === mode) return; this.toggle(c, m, mode); cell.classList.toggle('on', mode); cell.style.background = mode ? colorOf(m) : ''; if (mode) Sound.note(m, { inst: this.song.inst, dur: 0.35 }); }
      this.save();
    };
    g.addEventListener('pointerdown', e => { if (!e.target.classList.contains('cell')) return; e.preventDefault(); Sound.init(); mode = null; g._down = true; apply(e.target); });
    g.addEventListener('pointermove', e => { if (!g._down) return; apply(document.elementFromPoint(e.clientX, e.clientY)); });
    const up = () => { if (g._down) { g._down = false; this.drawStaff(); } };
    window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  },
  /** melody -> staff items (quarter-beat durations, split at bars) */
  toItems() {
    const S = this.song, cols = this.cols, byCol = new Map();
    S.notes.forEach(([c, m]) => { if (!byCol.has(c)) byCol.set(c, []); byCol.get(c).push(m); });
    const onsets = [...byCol.keys()].sort((a, b) => a - b), items = [];
    const pushRest = (from, to) => { let c = from; while (c < to) { const barEnd = (Math.floor(c / 8) + 1) * 8, seg = Math.min(to, barEnd) - c; splitDur(seg / 2).forEach(d => items.push({ rest: true, d })); c += seg; } };
    let pos = 0;
    onsets.forEach((c, k) => {
      if (c > pos) pushRest(pos, c);
      const next = onsets[k + 1] ?? cols, barEnd = (Math.floor(c / 8) + 1) * 8, end = Math.min(next, barEnd, c + 8);
      const ms = byCol.get(c).sort((a, b) => a - b), pieces = splitDur((end - c) / 2);
      items.push({ ms, d: pieces[0], col: c });
      if (pieces.length > 1) pieces.slice(1).forEach(d => items.push({ rest: true, d }));
      pos = end;
    });
    if (pos < cols) pushRest(pos, cols);
    return items;
  },
  drawStaff() {
    if (!this.staffEl) return;
    if (!this.showStaff) { this.staffEl.replaceChildren(); return; }
    this.staffEl.replaceChildren(h('div', { class: 'staff-wrap' }, staffSVG(this.toItems(), { width: 900, timeSig: [4, 4], letters: Settings.letters }).el));
  },
  play() {
    const S = this.song, ctx = Sound.init(), cols = this.cols;
    const stepT = () => 60 / S.bpm / SPB_STEPS;
    const onsets = [...new Set(S.notes.map(n => n[0]))].sort((a, b) => a - b);
    let col = 0, next = ctx.currentTime + 0.1, timer, stopped = false;
    const vis = [];
    const sched = () => {
      while (next < ctx.currentTime + 0.12) {
        const c = col, t = next;
        const nextOn = onsets.find(o => o > c) ?? (onsets[0] + cols);
        const len = Math.min(nextOn - c, 8) * stepT();
        S.notes.filter(n => n[0] === c).forEach(n => Sound.note(n[1], { when: t, dur: len * 0.95, inst: S.inst, vel: 0.75 }));
        S.drums.filter(n => n[0] === c).forEach(n => Sound.drum(n[1], t, 0.9));
        vis.push(setTimeout(() => this.highlight(c), (t - ctx.currentTime) * 1000));
        col = (col + 1) % cols; next += stepT();
      }
      if (!stopped) timer = setTimeout(sched, 25);
    };
    sched();
    this.playing = { stop: () => { stopped = true; clearTimeout(timer); vis.forEach(clearTimeout); this.highlight(-1); } };
    this.playBtn.textContent = '⏹ Stop';
  },
  stop() { if (this.playing) { this.playing.stop(); this.playing = null; } if (this.playBtn) this.playBtn.textContent = '▶ Play'; },
  highlight(c) { if (!this.gridEl) return; $$('.cell.play', this.gridEl).forEach(x => x.classList.remove('play')); if (c >= 0) $$(`.cell[data-c="${c}"]`, this.gridEl).forEach(x => x.classList.add('play')); },

  allSongs() { return Store.get('songs', []); },
  saveAs() {
    const S = this.song, list = this.allSongs();
    if (!S.id) S.id = 's' + Date.now();
    S.owner = Players.cur.id; S.updated = Date.now();
    const i = list.findIndex(x => x.id === S.id); if (i >= 0) list[i] = S; else list.unshift(S);
    Store.set('songs', list); this.save(); toast(`💾 Saved "${S.name}"`);
    if (i < 0) Players.addStars(1, null);
  },
  openList() {
    const list = this.allSongs();
    const body = h('div', null, h('h2', null, '📂 Our songs'),
      list.length ? h('div', { class: 'songs-list' }, ...list.map(s => {
        const p = Players.list.find(x => x.id === s.owner);
        return h('div', { class: 'it' }, h('span', null, p ? p.emoji : '🎵'), h('b', null, s.name), h('span', { class: 'muted small' }, new Date(s.updated).toLocaleDateString()), h('span', { class: 'spacer' }),
          btn('Open', () => { this.song = JSON.parse(JSON.stringify(s)); this.save(); closeModal(); this.render(); }, 'sm'),
          btn('🗑', () => { if (confirm(`Delete "${s.name}"?`)) { Store.set('deletedSongs', [...Store.get('deletedSongs', []), s.id].slice(-500)); Store.set('songs', this.allSongs().filter(x => x.id !== s.id)); closeModal(); this.openList(); } }, 'sm alt'));
      })) : h('p', { class: 'muted' }, 'No saved songs yet. Make something and press 💾 Save!'),
      h('div', { class: 'row', style: { marginTop: '14px' } }, btn('Close', closeModal, 'alt')));
    showModal(body);
  },
  share() {
    const S = this.song, data = { n: S.name, b: S.bpm, i: S.inst, s: S.scale, r: S.bars, t: S.notes, d: S.drums };
    const code = btoa(unescape(encodeURIComponent(JSON.stringify(data))));
    const url = location.href.split('#')[0] + '#song=' + code;
    navigator.clipboard?.writeText(url).then(() => toast('🔗 Link copied!'), () => prompt('Copy this link:', url));
    if (!navigator.clipboard) prompt('Copy this link:', url);
  },
  loadShared(code) {
    try {
      const d = JSON.parse(decodeURIComponent(escape(atob(code))));
      this.song = { name: d.n, bpm: d.b, inst: d.i, scale: d.s, bars: d.r, notes: d.t, drums: d.d };
      this.save(); return true;
    } catch (e) { toast('That song link looks broken'); return false; }
  },
  /** load parsed library items as a new song (remix) */
  loadItems(title, items, bpm) {
    const rows = SCALES.major.rows; let col = 0; const notes = [];
    items.forEach(it => {
      if (!it.rest) (it.ms || [it.m]).forEach(m => {
        let r = m; while (r < rows[0]) r += 12; while (r > rows[rows.length - 1]) r -= 12;
        if (!rows.includes(r)) r = rows.find(x => pcOf(x) === pcOf(r)) ?? rows.reduce((a, b) => Math.abs(b - r) < Math.abs(a - r) ? b : a);
        notes.push([col, r]);
      });
      col += Math.round(it.d * SPB_STEPS);
    });
    const bars = col <= 16 ? 2 : col <= 32 ? 4 : 8;
    this.song = { name: title + ' (remix)', bpm, inst: 'piano', scale: 'major', bars, notes: notes.filter(n => n[0] < bars * 8), drums: [] };
    this.save();
  },
  exportMidi() {
    const S = this.song, ppq = 480, step = ppq / SPB_STEPS, ev = [];
    const onsets = [...new Set(S.notes.map(n => n[0]))].sort((a, b) => a - b);
    S.notes.forEach(([c, m]) => { const nx = onsets.find(o => o > c) ?? this.cols; const len = Math.min(nx - c, 8) * step; ev.push([c * step, 0x90, m, 90], [c * step + len - 10, 0x80, m, 0]); });
    const dm = { kick: 36, snare: 38, clap: 39, hihat: 42 };
    S.drums.forEach(([c, d]) => { ev.push([c * step, 0x99, dm[d], 100], [c * step + step / 2, 0x89, dm[d], 0]); });
    ev.sort((a, b) => a[0] - b[0] || (a[1] & 0xf0) - (b[1] & 0xf0));
    const prog = { piano: 0, marimba: 12, musicbox: 10, flute: 73, synth: 81 }[S.inst] || 0;
    const vlq = n => { const b = [n & 0x7f]; while ((n >>= 7)) b.unshift((n & 0x7f) | 0x80); return b; };
    const tempo = Math.round(60000000 / S.bpm);
    let trk = [0, 0xff, 0x51, 3, (tempo >> 16) & 255, (tempo >> 8) & 255, tempo & 255, 0, 0xff, 0x58, 4, 4, 2, 24, 8, 0, 0xc0, prog];
    let last = 0; ev.forEach(([t, st, a, b]) => { trk.push(...vlq(Math.max(0, t - last)), st, a, b); last = Math.max(last, t); });
    trk.push(0, 0xff, 0x2f, 0);
    const len = trk.length, bytes = new Uint8Array([0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, (ppq >> 8) & 255, ppq & 255, 0x4d, 0x54, 0x72, 0x6b, (len >> 24) & 255, (len >> 16) & 255, (len >> 8) & 255, len & 255, ...trk]);
    const a = h('a', { href: URL.createObjectURL(new Blob([bytes], { type: 'audio/midi' })), download: (S.name || 'song').replace(/[^\w\- ]+/g, '') + '.mid' });
    document.body.append(a); a.click(); a.remove();
  },
};
