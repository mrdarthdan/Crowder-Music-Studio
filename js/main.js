'use strict';
/* ===== App shell: navigation, home, settings, dock piano ===== */

let currentView = 'home';
function go(name, push = true) {
  if (name !== currentView) { Cleanup.run(); Create.stop(); Mic.stop(); if (window.speechSynthesis) speechSynthesis.cancel(); }
  currentView = name;
  $$('.view').forEach(v => v.classList.toggle('on', v.id === 'view-' + name));
  $$('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.go === name));
  ({ home: renderHome, learn: () => Learn.render(), practice: () => Practice.render(), create: () => Create.render(), library: () => Library.render() })[name]();
  if (push && location.hash.slice(1) !== name) history.replaceState(null, '', '#' + name);
  scrollTo({ top: 0 });
}

function renderHome() {
  const p = Players.cur, done = LESSONS.filter(l => p.done[l.id]).length;
  const nextLesson = LESSONS.find(l => !p.done[l.id]);
  $('#view-home').replaceChildren(
    h('div', { class: 'hero' }, h('span', { class: 'big-av' }, p.emoji),
      h('div', null, h('h1', null, `Hi ${p.name}!`), h('div', { class: 'muted' }, `⭐ ${p.stars} stars · ${done} of ${LESSONS.length} lessons done`), h('div', { class: 'small', style: { marginTop: '4px' } }, streakMessage(p)))),
    h('div', { class: 'home-cards' },
      h('button', { class: 'home-card hc-learn', onclick: () => nextLesson ? (go('learn'), Learn.open(nextLesson.id)) : go('learn') }, h('span', { class: 'em' }, '📖'), h('b', null, 'Learn'), h('span', null, nextLesson ? `Next up: ${nextLesson.title}` : 'All lessons done — try them again!')),
      h('button', { class: 'home-card hc-practice', onclick: () => go('practice') }, h('span', { class: 'em' }, '🎯'), h('b', null, 'Practice'), h('span', null, 'Games for your eyes, ears, hands and voice')),
      h('button', { class: 'home-card hc-create', onclick: () => go('create') }, h('span', { class: 'em' }, '🎨'), h('b', null, 'Create'), h('span', null, 'Make your own song with notes and drums')),
      h('button', { class: 'home-card hc-library', onclick: () => go('library') }, h('span', { class: 'em' }, '📚'), h('b', null, 'Songs'), h('span', null, 'Play and sing old favorites'))),
    h('div', { class: 'card', style: { marginTop: '20px' } },
      h('h3', null, '👨‍👧‍👦 Who\'s playing?'),
      h('div', { class: 'row' }, ...Players.list.map(x => h('button', { class: 'player' + (x.id === Players.curId ? ' on' : ''), onclick: () => Players.select(x.id) }, h('span', { class: 'av' }, x.emoji), h('span', null, x.name), h('span', { class: 'st' }, '⭐' + x.stars))),
        btn('✏️ Edit names', editPlayers, 'sm alt')),
      Sync.code ? null : h('div', { class: 'row', style: { marginTop: '10px' } }, btn('☁️ Turn on cloud save', () => openCloud(), 'sm warm'), h('span', { class: 'muted small' }, 'Keep stars and songs in sync across your devices.')),
      h('p', { class: 'muted small' }, 'Tip: plug in a USB keyboard (Chrome or Edge) and it works everywhere — games, songs and the composer. Singing games need the microphone.')),
    streakCard());
}

const EMOJIS = ['🦊', '🐼', '🦁', '🐯', '🐸', '🐵', '🦄', '🐙', '🐶', '🐱', '🐻', '🐰', '🦖', '🐧', '🦉', '🐝'];
function editPlayers() {
  const rows = Players.list.map(p => {
    const name = h('input', { type: 'text', value: p.name, style: { width: '140px' } });
    const em = h('select', null, ...EMOJIS.map(e => h('option', { value: e, selected: e === p.emoji }, e)));
    return { p, name, em, el: h('div', { class: 'row', style: { marginBottom: '8px' } }, em, name, h('span', { class: 'muted small' }, '⭐' + p.stars)) };
  });
  showModal(h('div', null, h('h2', null, '✏️ Players'), ...rows.map(r => r.el),
    h('div', { class: 'row', style: { marginTop: '12px' } },
      btn('Save', () => { rows.forEach(r => { r.p.name = r.name.value.trim() || r.p.name; r.p.emoji = r.em.value; }); Players.save(); closeModal(); go(currentView, false); }, 'good'),
      btn('+ Add player', () => { Players.list.push({ id: 'p' + Date.now(), name: 'Player ' + (Players.list.length + 1), emoji: pick(EMOJIS), stars: 0, done: {} }); Players.save(); editPlayers(); }, 'alt'),
      btn('Cancel', closeModal, 'alt'))));
}

function openSettings() {
  const chk = (key, label, after) => h('label', { class: 'chk', style: { display: 'flex', margin: '8px 0' } }, h('input', { type: 'checkbox', checked: Settings[key], onchange: e => { Settings[key] = e.target.checked; saveSettings(); after && after(); refreshLabels(); } }), label);
  showModal(h('div', null, h('h2', null, '⚙️ Settings'),
    chk('letters', 'Show letter names on keys and notes'),
    chk('colors', 'Use rainbow note colors'),
    chk('solfege', 'Show Do-Re-Mi names instead of letters'),
    chk('realPiano', 'Real piano sound (downloads piano recordings)', () => { if (Settings.realPiano) Sound.loadPiano(); }),
    h('div', { class: 'row', style: { margin: '8px 0' } }, h('span', null, 'Default sound:'), h('select', { onchange: e => { Settings.instrument = e.target.value; saveSettings(); Sound.note(64); } }, ...INSTRUMENTS.map(([k, l]) => h('option', { value: k, selected: k === Settings.instrument }, l)))),
    h('div', { class: 'row', style: { margin: '8px 0' } }, '🔈', h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: Settings.volume, oninput: e => Sound.setVolume(+e.target.value) }), '🔊'),
    h('p', { class: 'muted small', id: 'soundStatus' }),
    h('div', { class: 'row', style: { margin: '8px 0' } }, btn('☁️ Cloud save…', () => openCloud(), 'sm alt'), h('span', { class: 'muted small' }, Sync.code ? 'On — syncing across devices' : 'Off')),
    h('hr', { style: { border: 0, borderTop: '2px dashed var(--line)' } }),
    h('h3', null, 'About'),
    h('p', { class: 'small' }, 'Lessons adapted from ', h('a', { href: OMT, target: '_blank' }, 'Open Music Theory'), ' (CC BY-SA 4.0). Extra practice links go to ', h('a', { href: MTN, target: '_blank' }, 'musictheory.net'), '. Real piano sound: Splendid Grand Piano via the open-source smplr library. Songs are public domain. Progress is saved on this device, and in the cloud when cloud save is on.'),
    h('div', { class: 'row' }, btn('Done', closeModal, 'good'), h('span', { class: 'spacer' }), btn('Reset all stars & progress', () => { if (confirm('Reset stars, lesson progress, streaks and singing scores for everyone?')) { Players.list.forEach(p => { p.stars = 0; p.done = {}; p.days = {}; p.sing = []; }); Players.save(); closeModal(); go(currentView, false); } }, 'sm alt'))));
  updateSoundStatus();
}
function refreshLabels() { Pianos.all.forEach(p => p.relabel()); go(currentView, false); }

/* dock piano sizes itself to the screen */
let dockPiano;
function sizeDock() {
  const w = innerWidth, [lo, hi] = w >= 1000 ? [48, 84] : w >= 640 ? [55, 79] : [60, 76];
  if (!dockPiano) { dockPiano = makePiano({ lo, hi, dock: true }); $('#dockPiano').append(dockPiano.el); }
  else if (dockPiano.range[0] !== lo || dockPiano.range[1] !== hi) dockPiano.setRange(lo, hi);
  document.body.style.setProperty('--dockh', $('#dock').offsetHeight + 16 + 'px');
}

function init() {
  renderPlayers();
  $$('[data-go]').forEach(b => b.addEventListener('click', () => go(b.dataset.go)));
  $('#settingsBtn').addEventListener('click', openSettings);
  $('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });
  const dock = $('#dock');
  if (Store.get('dockClosed', false)) dock.classList.add('closed');
  $('#dockToggle').addEventListener('click', () => { dock.classList.toggle('closed'); Store.set('dockClosed', dock.classList.contains('closed')); sizeDock(); });
  addEventListener('resize', sizeDock); sizeDock();
  document.addEventListener('player', () => go(currentView, false));
  // unlock audio on first touch (browsers require a tap before sound)
  const unlock = () => { Sound.init(); removeEventListener('pointerdown', unlock); removeEventListener('keydown', unlock); };
  addEventListener('pointerdown', unlock); addEventListener('keydown', unlock);
  Midi.init();
  $('#syncBtn').addEventListener('click', () => openCloud());
  Sync.init();
  const hash = location.hash.slice(1);
  if (hash.startsWith('song=')) { if (Create.loadShared(hash.slice(5))) return go('create'); }
  go(['learn', 'practice', 'create', 'library'].includes(hash) ? hash : 'home', false);
}
init();
