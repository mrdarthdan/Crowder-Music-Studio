'use strict';
/* ===== Library: public-domain songs to listen to, play along, sing along and remix ===== */

const SONGS = [
  { id: 'hotcross', em: '🥯', title: 'Hot Cross Buns', who: 'Traditional English', bpm: 96, ts: [4, 4], level: 1,
    notes: 'E4 D4 C4:2 | E4 D4 C4:2 | C4:0.5 C4:0.5 C4:0.5 C4:0.5 D4:0.5 D4:0.5 D4:0.5 D4:0.5 | E4 D4 C4:2' },
  { id: 'mary', em: '🐑', title: 'Mary Had a Little Lamb', who: 'Traditional American, 1830s', bpm: 100, ts: [4, 4], level: 1,
    notes: 'E4 D4 C4 D4 | E4 E4 E4:2 | D4 D4 D4:2 | E4 G4 G4:2 | E4 D4 C4 D4 | E4 E4 E4 E4 | D4 D4 E4 D4 | C4:4' },
  { id: 'twinkle', em: '⭐', title: 'Twinkle, Twinkle, Little Star', who: 'French melody, 1761', bpm: 100, ts: [4, 4], level: 1,
    notes: 'C4 C4 G4 G4 | A4 A4 G4:2 | F4 F4 E4 E4 | D4 D4 C4:2 | G4 G4 F4 F4 | E4 E4 D4:2 | G4 G4 F4 F4 | E4 E4 D4:2 | C4 C4 G4 G4 | A4 A4 G4:2 | F4 F4 E4 E4 | D4 D4 C4:2' },
  { id: 'aucl', em: '🌙', title: 'Au Clair de la Lune', who: 'French folk song, 1700s', bpm: 96, ts: [4, 4], level: 1,
    notes: 'C4 C4 C4 D4 | E4:2 D4:2 | C4 E4 D4 D4 | C4:4 | C4 C4 C4 D4 | E4:2 D4:2 | C4 E4 D4 D4 | C4:4' },
  { id: 'lightly', em: '🚣', title: 'Lightly Row', who: 'German folk song', bpm: 104, ts: [4, 4], level: 2,
    notes: 'G4 E4 E4:2 | F4 D4 D4:2 | C4 D4 E4 F4 | G4 G4 G4:2 | G4 E4 E4:2 | F4 D4 D4:2 | C4 E4 G4 G4 | C4:4' },
  { id: 'frere', em: '🔔', title: 'Frère Jacques', who: 'French round, 1700s', bpm: 104, ts: [4, 4], level: 2,
    notes: 'C4 D4 E4 C4 | C4 D4 E4 C4 | E4 F4 G4:2 | E4 F4 G4:2 | G4:0.5 A4:0.5 G4:0.5 F4:0.5 E4 C4 | G4:0.5 A4:0.5 G4:0.5 F4:0.5 E4 C4 | C4 G3 C4:2 | C4 G3 C4:2' },
  { id: 'london', em: '🌉', title: 'London Bridge', who: 'Traditional English', bpm: 104, ts: [4, 4], level: 2,
    notes: 'G4:1.5 A4:0.5 G4 F4 | E4 F4 G4:2 | D4 E4 F4:2 | E4 F4 G4:2 | G4:1.5 A4:0.5 G4 F4 | E4 F4 G4:2 | D4:2 G4:2 | E4 C4:3' },
  { id: 'row', em: '⛵', title: 'Row, Row, Row Your Boat', who: 'Traditional, 1852', bpm: 80, ts: [6, 8], level: 2,
    notes: 'C4:1.5 C4:1.5 | C4 D4:0.5 E4:1.5 | E4 D4:0.5 E4 F4:0.5 | G4:3 | C5:0.5 C5:0.5 C5:0.5 G4:0.5 G4:0.5 G4:0.5 | E4:0.5 E4:0.5 E4:0.5 C4:0.5 C4:0.5 C4:0.5 | G4 F4:0.5 E4 D4:0.5 | C4:3' },
  { id: 'ode', em: '🎻', title: 'Ode to Joy', who: 'Ludwig van Beethoven, 1824', bpm: 100, ts: [4, 4], level: 3,
    notes: 'E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | E4:1.5 D4:0.5 D4:2 | E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4:1.5 C4:0.5 C4:2' },
  { id: 'oldmac', em: '🐄', title: 'Old MacDonald', who: 'Traditional American', bpm: 112, ts: [4, 4], level: 3,
    notes: 'G4 G4 G4 D4 | E4 E4 D4:2 | B4 B4 A4 A4 | G4:3 D4 | G4 G4 G4 D4 | E4 E4 D4:2 | B4 B4 A4 A4 | G4:4' },
  { id: 'jingle', em: '🛷', title: 'Jingle Bells (chorus)', who: 'James Lord Pierpont, 1857', bpm: 120, ts: [4, 4], level: 3,
    notes: 'E4 E4 E4:2 | E4 E4 E4:2 | E4 G4 C4:1.5 D4:0.5 | E4:4 | F4 F4 F4:1.5 F4:0.5 | F4 E4 E4 E4:0.5 E4:0.5 | E4 D4 D4 E4 | D4:2 G4:2 | E4 E4 E4:2 | E4 E4 E4:2 | E4 G4 C4:1.5 D4:0.5 | E4:4 | F4 F4 F4 F4 | F4 E4 E4 E4:0.5 E4:0.5 | G4 G4 F4 D4 | C4:4' },
];

const Library = {
  render() {
    Cleanup.run();
    const v = $('#view-library');
    v.replaceChildren(h('h1', null, '📚 Songs'),
      h('p', { class: 'muted' }, 'Old favorites that belong to everyone (public domain). Listen, play along on the piano, sing along with the microphone, or remix one in Create.'),
      ...[1, 2, 3].map(lv => [h('h3', { style: { marginTop: '18px' } }, ['', '🌱 First songs', '🌿 A little longer', '🌳 Big kid songs'][lv]),
        h('div', { class: 'grid' }, ...SONGS.filter(s => s.level === lv).map(s => h('button', { class: 'song-card', onclick: () => this.open(s.id) }, h('span', { class: 'em' }, s.em), h('span', null, h('b', null, s.title), h('small', null, s.who)), Players.cur.done['song-' + s.id] ? h('span', { style: { marginLeft: 'auto' } }, '✅') : null)))]).flat());
  },
  open(id) {
    Cleanup.run(); Mic.stop();
    const s = SONGS.find(x => x.id === id), items = parseSong(s.notes), v = $('#view-library');
    let bpm = s.bpm, ctl = null, mode = null;
    const staffBox = h('div', { class: 'staff-wrap' });
    const fb = feedbackEl(), side = h('div');
    const draw = () => staffBox.replaceChildren(staffSVG(items, { width: 900, timeSig: s.ts }).el);
    const mark = i => { $$('.sn', staffBox).forEach(n => { const k = +n.dataset.i; n.classList.toggle('cur', k === i); n.classList.toggle('done', i >= 0 && k < i); }); Pianos.all.forEach(p => p.unmark('hint')); if (i >= 0 && !items[i].rest) Pianos.all.forEach(p => (items[i].ms || [items[i].m]).forEach(m => p.mark(m, 'hint'))); const el = $(`.sn[data-i="${i}"]`, staffBox); el && el.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }); };
    const stopAll = () => { ctl && ctl.stop(); ctl = null; mode && mode.stop && mode.stop(); mode = null; side.replaceChildren(); mark(-1); say(fb, ''); };
    const finish = el => { const first = !Players.cur.done['song-' + s.id]; Players.markDone('song-' + s.id); Players.addStars(first ? 3 : 1, el); celebrate(); say(fb, `You played "${s.title}"! 🎉`, true); };
    const tempo = h('input', { type: 'range', min: 50, max: 160, value: bpm, oninput: e => { bpm = +e.target.value; tl.textContent = bpm; } }), tl = h('b', null, bpm);

    function listen() { stopAll(); ctl = playItems(items, { bpm, onNote: mark }); say(fb, '👂 Listen and follow the notes'); }
    function playAlong() {
      stopAll(); let i = 0; while (items[i]?.rest) i++;
      say(fb, '🎹 Play the glowing key! The song waits for you.'); mark(i);
      const off = Input.on(m => {
        const it = items[i]; if (!it) return;
        const want = it.ms || [it.m];
        if (want.includes(m)) { i++; while (items[i]?.rest) i++; if (i >= items.length) { mark(-1); off(); finish(staffBox); } else mark(i); }
        else { staffBox.classList.remove('shake'); void staffBox.offsetWidth; staffBox.classList.add('shake'); say(fb, `That was ${PC[pcOf(m)]} — look for ${letterOf(want[0])}`, false); }
      });
      mode = { stop: off }; Cleanup.add(off);
    }
    async function singAlong() {
      stopAll();
      if (!(await Mic.start())) return;
      let i = 0; while (items[i]?.rest) i++;
      const guide = h('input', { type: 'checkbox', checked: true });
      const rec = makeSingRec('song-' + s.id); rec.note(items[i].m);
      const meter = makeSingMeter({ target: items[i].m, tolerance: 60, holdMs: 350, onDone: advance, onPitch: (p, c) => rec.pitch(p, c) });
      side.replaceChildren(h('div', { class: 'row', style: { justifyContent: 'center' } }, h('label', { class: 'chk' }, guide, 'Play each note first'), btn('🔊 Hear this note', () => hint(), 'sm warm')), meter.el);
      function hint() { Mic.mute(0.9); Sound.note(items[i].m, { dur: 0.7, inst: 'flute' }); }
      function advance() {
        i++; while (items[i]?.rest) i++;
        if (i >= items.length) {
          meter.stop(); Mic.stop(); mark(-1); finish(staffBox);
          side.replaceChildren(singResultEl(rec.finish(), singAlong, { extra: btn('🎹 Play along', playAlong, 'alt') }));
          side.scrollIntoView({ behavior: 'smooth', block: 'start' });
          return;
        }
        mark(i); meter.setTarget(items[i].m); rec.note(items[i].m); if (guide.checked) setTimeout(hint, 150);
      }
      mark(i); meter.start(); if (guide.checked) hint();
      say(fb, '🎤 Sing the glowing note. The song waits for you!');
      mode = { stop: () => { meter.stop(); Mic.stop(); } };
      Cleanup.add(() => { meter.stop(); Mic.stop(); });
    }
    v.replaceChildren(
      h('button', { class: 'back', onclick: () => { stopAll(); this.render(); } }, '← All songs'),
      h('div', { class: 'row' }, h('h2', null, `${s.em} ${s.title}`), h('span', { class: 'muted' }, s.who)),
      h('div', { class: 'row', style: { margin: '8px 0 12px' } },
        btn('▶ Listen', listen, 'good'), btn('🎹 Play along', playAlong), btn('🎤 Sing along', singAlong, 'warm'), btn('⏹ Stop', stopAll, 'alt'),
        h('span', { class: 'spacer' }), h('span', { class: 'row', style: { gap: '6px' } }, '🐢', tempo, '🐇', tl),
        btn('✨ Remix in Create', () => { stopAll(); Create.loadItems(s.title, items, s.bpm); go('create'); toast('Loaded into Create — change it however you like!'); }, 'sm alt')),
      staffBox, fb, side);
    draw();
    Cleanup.add(() => { ctl && ctl.stop(); Pianos.all.forEach(p => p.unmark('hint')); });
  },
};
