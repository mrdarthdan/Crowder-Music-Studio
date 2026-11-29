'use strict';
/* ===== Progress: practice streaks per player, and singing pitch graphs over the weeks ===== */

const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DOW = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/* ---------- streaks ---------- */
const STREAK_GOALS = [3, 5, 7, 10, 14, 21, 30, 50, 75, 100, 150, 200, 365];
const Streak = {
  /** count today's practice for a player; returns the milestone reached today, if any */
  log(p) {
    p.days = p.days || {};
    const k = dayKey(), first = !p.days[k];
    p.days[k] = (p.days[k] || 0) + 1;
    if (!first) return null;
    const n = this.of(p).cur;
    return STREAK_GOALS.includes(n) ? n : null;
  },
  /** {cur, best, today}: cur stays alive through yesterday so kids can still practice today */
  of(p) {
    const days = p.days || {};
    const today = !!days[dayKey()];
    let cur = 0, d = today ? new Date() : addDays(new Date(), -1);
    while (days[dayKey(d)]) { cur++; d = addDays(d, -1); }
    let best = 0, run = 0, prev = null;
    for (const k of Object.keys(days).sort()) {
      const t = new Date(k + 'T12:00:00');
      run = prev && Math.round((t - prev) / 864e5) === 1 ? run + 1 : 1;
      best = Math.max(best, run); prev = t;
    }
    return { cur, best: Math.max(best, cur), today };
  },
  /** last n days, oldest first: [{key, dow, on, isToday}] */
  week(p, n = 7) {
    const days = p.days || {};
    return Array.from({ length: n }, (_, i) => { const d = addDays(new Date(), i - n + 1); return { key: dayKey(d), dow: DOW[d.getDay()], on: !!days[dayKey(d)], isToday: i === n - 1 }; });
  },
  nextGoal(n) { return STREAK_GOALS.find(g => g > n) || n + 50; },
};
function streakBadge(p, cls = '') {
  const s = Streak.of(p);
  if (!s.cur) return null;
  return h('span', { class: 'streak ' + cls + (s.today ? '' : ' cold'), title: s.today ? `${s.cur}-day practice streak` : `${s.cur}-day streak. Practice today to keep it going!` }, '🔥' + s.cur);
}
function weekDots(p) {
  return h('span', { class: 'week-dots' }, ...Streak.week(p).map(d => h('i', { class: (d.on ? 'on' : '') + (d.isToday ? ' today' : ''), title: d.key }, d.dow)));
}
function streakMessage(p) {
  const s = Streak.of(p);
  if (!s.cur) return 'Play any game, lesson or song today to start a streak! 🔥';
  if (!s.today) return `🔥 ${s.cur}-day streak. Practice today to keep it going!`;
  const g = Streak.nextGoal(s.cur);
  return `🔥 ${s.cur} day${s.cur > 1 ? 's' : ''} in a row! ${g - s.cur} more to reach ${g}.`;
}
function streakCard() {
  return h('div', { class: 'card', style: { marginTop: '20px' } },
    h('div', { class: 'row' }, h('h3', null, '🔥 Practice streaks'), h('span', { class: 'spacer' }), btn('📈 Singing progress', () => { go('practice'); SingProgress.render(); }, 'sm alt')),
    h('p', { class: 'muted small', style: { marginTop: 0 } }, 'Practice a little every day to grow your fire. Any game, lesson or song counts.'),
    h('div', { class: 'streak-list' }, ...Players.list.map(p => {
      const s = Streak.of(p);
      return h('div', { class: 'streak-row' + (p.id === Players.curId ? ' me' : '') },
        h('span', { class: 'av' }, p.emoji), h('b', { class: 'nm' }, p.name),
        h('span', { class: 'streak big' + (s.cur && !s.today ? ' cold' : '') + (s.cur ? '' : ' none') }, '🔥' + s.cur),
        weekDots(p), h('span', { class: 'muted small best' }, 'Best: ' + s.best));
    })),
    h('p', { class: 'small', style: { marginBottom: 0 } }, streakMessage(Players.cur)));
}
function celebrateStreak(n, from) {
  const bonus = n >= 14 ? 5 : n >= 7 ? 3 : 2;
  setTimeout(() => {
    burst(innerWidth / 2, innerHeight / 3, ['🔥', '⭐', '🎉', '✨'], 26); Sound.fanfare();
    toast(`🔥 ${n}-day streak, ${Players.cur.name}! +${bonus} bonus stars`, 3200);
    Players.cur.stars += bonus; Players.save();
  }, 700);
}

/* ---------- singing recorder ---------- */
const SING_KINDS = { match: '🎯 Match the Note', ladder: '🪜 Sing the Ladder' };
const singKindLabel = k => SING_KINDS[k] || (k.startsWith('song-') ? (() => { const s = SONGS.find(x => 'song-' + x.id === k); return s ? `${s.em} ${s.title}` : 'A song'; })() : k);
/** records sung pitch against each target note; finish() saves a summary for the player */
function makeSingRec(kind) {
  const t0 = performance.now(), samples = [], notes = [];
  let cur = -1, lastT = -1e9;
  return {
    kind,
    note(m) { notes.push({ m, cents: [], skipped: false }); cur = notes.length - 1; },
    skip() { if (notes[cur]) notes[cur].skipped = true; },
    pitch(p, c) {
      const n = notes[cur]; if (!n) return;
      n.cents.push(c);
      const t = performance.now() - t0;
      if (t - lastT >= 45) { samples.push([Math.round(t), cur, Math.round(clamp(c, -400, 400))]); lastT = t; }
    },
    finish() {
      const per = notes.map(n => {
        if (!n.cents.length) return null;
        const a = n.cents.map(Math.abs).sort((x, y) => x - y);
        return a[Math.floor(a.length * 0.4)]; // how close they got once they settled
      });
      const sung = per.filter(x => x != null);
      if (!sung.length) return null;
      const inTune = per.filter(x => x != null && x <= 50).length;
      const res = { t: Date.now(), k: kind, s: Math.round(inTune / notes.length * 100), c: Math.round(sung.reduce((a, b) => a + b, 0) / sung.length), n: notes.length };
      // keep a thinned copy of the pitch line on this device so the next try can be compared to it
      const step = Math.max(1, Math.ceil(samples.length / 500));
      const trace = { notes: notes.map(n => n.m), per: per.map(x => x == null ? null : Math.round(x)), pts: samples.filter((_, i) => i % step === 0), t: res.t };
      const p = Players.cur, prevTrace = Store.get(`trace_${p.id}_${kind}`, null);
      const prevScores = (p.sing || []).filter(x => x.k === kind);
      p.sing = (p.sing || []).concat(res).slice(-400);
      Store.set(`trace_${p.id}_${kind}`, trace);
      Players.save();
      return { res, trace, prevTrace, prev: prevScores[prevScores.length - 1] || null };
    },
  };
}

/* ---------- charts (SVG strings) ---------- */
/** the "pitch graph": target notes as steps, the sung line on top; an earlier try in grey */
function pitchGraphSVG(trace, prevTrace, opts = {}) {
  const W = opts.width || 720, H = 230, L = 34, R = 8, T = 10, B = 26;
  const n = trace.notes.length;
  // y: semitones relative to the lowest/highest target, with room for being off
  const lo = Math.min(...trace.notes) - 2, hi = Math.max(...trace.notes) + 2;
  const y = m => T + (hi - m) / (hi - lo) * (H - T - B);
  // x: each note gets the same width, samples spread across their note's slot
  const slot = (W - L - R) / n;
  const placed = tr => {
    const byNote = new Map();
    tr.pts.forEach(p => { if (!byNote.has(p[1])) byNote.set(p[1], []); byNote.get(p[1]).push(p); });
    const out = [];
    for (const [i, ps] of byNote) {
      if (i >= tr.notes.length || i >= n) continue;
      const t0 = ps[0][0], t1 = ps[ps.length - 1][0] || t0 + 1, span = Math.max(1, t1 - t0);
      ps.forEach(p => out.push({ i, x: L + slot * i + 4 + (p[0] - t0) / span * (slot - 8), y: y(tr.notes[i] + clamp(p[2], -250, 250) / 100) }));
    }
    return out.sort((a, b) => a.x - b.x);
  };
  const line = (pts, cls) => {
    let d = '', prevI = -1;
    pts.forEach(p => { d += (p.i !== prevI ? 'M' : 'L') + p.x.toFixed(1) + ' ' + p.y.toFixed(1) + ' '; prevI = p.i; });
    return d ? `<path class="${cls}" d="${d}"/>` : '';
  };
  let g = '';
  // lanes for each target note, green when that note was in tune
  trace.notes.forEach((m, i) => {
    const x = L + slot * i, good = trace.per[i] != null && trace.per[i] <= 50;
    const band = 0.5 / (hi - lo) * (H - T - B);
    g += `<rect class="pg-band ${good ? 'good' : trace.per[i] == null ? 'miss' : 'off'}" x="${(x + 2).toFixed(1)}" y="${(y(m) - band).toFixed(1)}" width="${(slot - 4).toFixed(1)}" height="${(band * 2).toFixed(1)}" rx="4"/>`;
    g += `<line class="pg-target" x1="${(x + 2).toFixed(1)}" x2="${(x + slot - 2).toFixed(1)}" y1="${y(m).toFixed(1)}" y2="${y(m).toFixed(1)}" style="stroke:${colorOf(m)}"/>`;
    if (n <= 40) g += `<text class="pg-lbl" x="${(x + slot / 2).toFixed(1)}" y="${H - 8}" text-anchor="middle" fill="${colorOf(m)}">${esc(Settings.solfege && !isBlack(m) ? SOLFEGE[letterOf(m)] : PC[pcOf(m)])}</text>`;
  });
  for (let m = Math.ceil(lo); m <= hi; m++) if (pcOf(m) === 0) g += `<text class="pg-axis" x="2" y="${(y(m) + 4).toFixed(1)}">C${Math.floor(m / 12) - 1}</text>`;
  if (prevTrace && prevTrace.notes.length === n) g += line(placed(prevTrace), 'pg-prev');
  g += line(placed(trace), 'pg-now');
  return `<svg class="pitch-graph" viewBox="0 0 ${W} ${H}" role="img" aria-label="Pitch graph: the colored steps are the notes, the purple line is your voice">${g}</svg>`;
}

/** monday of the week that holds t */
const weekStart = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; };
/** weekly average in-tune score for each player: [{p, weeks:[{w, s, n}|null]}] over the last nWeeks */
function weeklySing(players, kind, nWeeks = 12) {
  const start = addDays(weekStart(Date.now()), -7 * (nWeeks - 1));
  const labels = Array.from({ length: nWeeks }, (_, i) => addDays(start, i * 7));
  return {
    labels, series: players.map(p => {
      const buckets = labels.map(() => []);
      (p.sing || []).filter(x => kind === 'all' || x.k === kind).forEach(x => {
        const i = Math.round((weekStart(x.t) - start) / (7 * 864e5));
        if (i >= 0 && i < nWeeks) buckets[i].push(x.s);
      });
      return { p, weeks: buckets.map(b => b.length ? { s: Math.round(b.reduce((a, c) => a + c, 0) / b.length), n: b.length, best: Math.max(...b) } : null) };
    })
  };
}
const LINE_COLORS = ['#6c4cf1', '#f5a524', '#22a861', '#e5484d', '#1e88e5', '#d81b60'];
function weeklyChartSVG(data, opts = {}) {
  const W = opts.width || 720, H = 250, L = 40, R = 30, T = 14, B = 30, nW = data.labels.length;
  const x = i => L + (nW === 1 ? (W - L - R) / 2 : i / (nW - 1) * (W - L - R)), y = s => T + (100 - s) / 100 * (H - T - B);
  let g = '';
  [0, 25, 50, 75, 100].forEach(s => g += `<line class="wc-grid" x1="${L}" x2="${W - R}" y1="${y(s)}" y2="${y(s)}"/><text class="wc-axis" x="${L - 6}" y="${y(s) + 4}" text-anchor="end">${s}%</text>`);
  data.labels.forEach((d, i) => { if (nW <= 8 || i % 2 === (nW - 1) % 2) g += `<text class="wc-axis" x="${x(i)}" y="${H - 10}" text-anchor="middle">${i === nW - 1 ? 'This wk' : MONTHS[d.getMonth()] + ' ' + d.getDate()}</text>`; });
  data.series.forEach((sr, si) => {
    const col = LINE_COLORS[Players.list.indexOf(sr.p) % LINE_COLORS.length] || LINE_COLORS[si];
    let d = '', on = false;
    sr.weeks.forEach((w, i) => { if (w) { d += (on ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(w.s).toFixed(1) + ' '; on = true; } }); // join across empty weeks
    if (d) g += `<path class="wc-line" d="${d}" style="stroke:${col}"/>`;
    sr.weeks.forEach((w, i) => { if (w) g += `<circle cx="${x(i).toFixed(1)}" cy="${y(w.s).toFixed(1)}" r="${Math.min(9, 4 + w.n)}" style="fill:${col}"><title>${esc(sr.p.name)} · week of ${MONTHS[data.labels[i].getMonth()]} ${data.labels[i].getDate()}: ${w.s}% in tune (best ${w.best}%) over ${w.n} tr${w.n > 1 ? 'ies' : 'y'}</title></circle>`; });
  });
  return `<svg class="weekly-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Weekly singing chart: percent of notes in tune each week">${g}</svg>`;
}
function weeklyChartEl(players, kind) {
  const data = weeklySing(players, kind);
  const any = data.series.some(s => s.weeks.some(Boolean));
  return any ? h('div', { class: 'chart-box', html: weeklyChartSVG(data) })
    : h('p', { class: 'muted' }, 'No singing yet in the last 12 weeks. Sing a song or a Sing It game and your dots will show up here.');
}
function trendLine(p, kind) {
  const ws = weeklySing([p], kind).series[0].weeks.filter(Boolean);
  if (ws.length < 2) return null;
  const a = ws[0].s, b = ws[ws.length - 1].s, d = b - a;
  return d > 0 ? `📈 Up ${d} points since your first week here. Your ears and voice are growing!` : d < 0 ? `Keep at it: ${b}% this time, ${a}% at the start. Some weeks are harder, and that's normal.` : `Steady at ${b}%. Try a harder level to keep growing!`;
}

/** result panel after a singing try: score, pitch graph, weekly chart, Sing it again */
function singResultEl(out, again, opts = {}) {
  if (!out) return h('div', { class: 'card sing-result' }, h('p', null, 'I didn\'t hear any singing that time. Check the microphone and try again!'), btn('🔁 Sing it again', again, 'good big'));
  const { res, trace, prevTrace, prev } = out;
  const diff = prev ? res.s - prev.s : null;
  const msg = res.s === 100 ? '🏆 Every note in tune!' : res.s >= 80 ? '🌟 Super singing!' : res.s >= 50 ? '🎶 Nice work!' : '💪 Good try! Sing it again.';
  const kindLbl = singKindLabel(res.k);
  return h('div', { class: 'card sing-result' },
    h('div', { class: 'row' }, h('h3', { style: { margin: 0 } }, msg), h('span', { class: 'spacer' }),
      h('span', { class: 'score-pill' }, `${res.s}% in tune`),
      diff == null ? null : h('span', { class: 'pill ' + (diff >= 0 ? 'ok' : '') }, diff > 0 ? `▲ ${diff} from last time` : diff < 0 ? `▼ ${-diff} from last time` : 'Same as last time')),
    h('p', { class: 'muted small' }, `${trace.per.filter(x => x != null && x <= 50).length} of ${res.n} notes in tune · about ${res.c} cents off on average (100 cents = 1 piano key)`),
    h('div', { class: 'chart-box', html: pitchGraphSVG(trace, prevTrace) }),
    h('div', { class: 'legend small' }, h('span', null, h('i', { class: 'lg now' }), 'Your voice this time'),
      prevTrace && prevTrace.notes.length === trace.notes.length ? h('span', null, h('i', { class: 'lg prev' }), 'Last time') : null,
      h('span', null, h('i', { class: 'lg band' }), 'In tune'), h('span', null, h('i', { class: 'lg off' }), 'Not quite')),
    opts.noAgain ? null : h('div', { class: 'row', style: { justifyContent: 'center', margin: '12px 0' } }, btn('🔁 Sing it again', again, 'good big'), opts.extra || null),
    h('h4', { style: { margin: '14px 0 4px' } }, `📅 ${kindLbl}: week by week`),
    weeklyChartEl([Players.cur], res.k),
    h('p', { class: 'small' }, trendLine(Players.cur, res.k) || 'Sing this again on other days and weeks to watch your line climb.'),
    h('div', { class: 'row' }, btn('📈 All my singing', () => { Cleanup.run(); Mic.stop(); go('practice'); SingProgress.render(); }, 'sm alt')));
}

/* ---------- Singing progress page ---------- */
const SingProgress = {
  kind: 'all', compare: false,
  render() {
    Cleanup.run(); Mic.stop();
    const v = $('#view-practice'), p = Players.cur;
    const kinds = [...new Set(Players.list.flatMap(x => (x.sing || []).map(s => s.k)))];
    const sel = h('select', { onchange: e => { this.kind = e.target.value; this.render(); } },
      h('option', { value: 'all', selected: this.kind === 'all' }, 'All singing'),
      ...kinds.map(k => h('option', { value: k, selected: this.kind === k }, singKindLabel(k))));
    const cmp = h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: this.compare, onchange: e => { this.compare = e.target.checked; this.render(); } }), 'Show everyone');
    const who = this.compare ? Players.list.filter(x => (x.sing || []).length) : [p];
    const mine = (p.sing || []).filter(x => this.kind === 'all' || x.k === this.kind);
    const best = mine.reduce((a, x) => Math.max(a, x.s), 0);
    const recent = mine.slice(-8).reverse();
    v.replaceChildren(
      h('button', { class: 'back', onclick: () => Practice.render() }, '← All games'),
      h('h2', null, '📈 Singing progress'),
      h('p', { class: 'muted' }, `How many notes ${this.compare ? 'each singer' : p.emoji + ' ' + p.name} sang in tune, week by week. Bigger dots mean more tries that week.`),
      h('div', { class: 'row', style: { marginBottom: '10px' } }, sel, cmp),
      h('div', { class: 'card' }, weeklyChartEl(who, this.kind),
        this.compare ? h('div', { class: 'legend small' }, ...who.map(x => h('span', null, h('i', { class: 'lg', style: { background: LINE_COLORS[Players.list.indexOf(x) % LINE_COLORS.length] } }), x.emoji + ' ' + x.name))) : null,
        !this.compare && trendLine(p, this.kind) ? h('p', { class: 'small' }, trendLine(p, this.kind)) : null),
      h('div', { class: 'row', style: { margin: '14px 0' } },
        h('span', { class: 'pill' }, `🎤 ${mine.length} tr${mine.length === 1 ? 'y' : 'ies'}`), h('span', { class: 'pill' }, `🏆 Best ${best}%`), streakBadge(p, 'pill')),
      recent.length ? h('div', { class: 'card' }, h('h3', null, 'Latest tries'),
        ...recent.map(x => h('div', { class: 'try-row' }, h('span', null, singKindLabel(x.k)), h('span', { class: 'muted small' }, new Date(x.t).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })), h('span', { class: 'spacer' }),
          h('span', { class: 'bar' }, h('i', { style: { width: x.s + '%' } })), h('b', null, x.s + '%'),
          x.k.startsWith('song-') ? btn('🔁', () => { go('library'); Library.open(x.k.slice(5)); }, 'sm alt') : btn('🔁', () => Practice.open('sing', x.k), 'sm alt')))) : null,
      h('p', { class: 'muted small', style: { marginTop: '14px' } }, 'Only the scores are saved (and synced with cloud save). The voice itself is never recorded.'));
  },
};

/* ---------- hooks into the core app ---------- */
// every star, finished lesson or song counts today toward the current player's streak
{
  const addStars = Players.addStars, markDone = Players.markDone;
  Players.addStars = function (n, from) { const goal = Streak.log(this.cur); addStars.call(this, n, from); if (goal) celebrateStreak(goal, from); };
  Players.markDone = function (id) { const goal = Streak.log(this.cur); markDone.call(this, id); if (goal) celebrateStreak(goal); };
}
// 🔥 on the player chips in the top bar
{
  const base = renderPlayers;
  renderPlayers = function () {
    base();
    $$('#players .player').forEach((el, i) => { const b = Players.list[i] && streakBadge(Players.list[i]); if (b) el.append(b); });
  };
}
// cloud save: keep every practice day either copy saw, and each singing try once
{
  const merge = Sync.merge.bind(Sync);
  Sync.merge = function (a, b) {
    const out = merge(a, b);
    out.players.forEach(q => {
      const copies = [...(b.players || []), ...(a.players || [])].filter(p => p.id === q.id);
      const days = {}; copies.forEach(p => Object.entries(p.days || {}).forEach(([k, n]) => days[k] = Math.max(days[k] || 0, n)));
      const sing = new Map(); copies.forEach(p => (p.sing || []).forEach(x => sing.set(x.t + x.k, x)));
      q.days = days; q.sing = [...sing.values()].sort((x, y) => x.t - y.t).slice(-400);
    });
    return out;
  };
}
