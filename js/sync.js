'use strict';
/* ===== Cloud save: sync players' stars/progress and saved songs across devices with a household code (+ optional email accounts) ===== */

const CLOUD = { url: 'https://htkbjbfjipbrzidnafrs.supabase.co', key: 'sb_publishable_XhiTniGMnL449MnIPNAGtw_7Hvi_T9i' };
/* ---- email accounts (Supabase Auth over plain fetch) ---- */
const Auth = {
  s: Store.get('auth', null),
  get signedIn() { return !!(this.s && this.s.refresh_token); },
  get email() { return this.s?.email || ''; },
  async api(path, body, { method = 'POST', token } = {}) {
    const r = await fetch(`${CLOUD.url}/auth/v1/${path}`, { method, headers: { apikey: CLOUD.key, 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(friendlyAuthError(j.msg || j.error_description || j.message || j.error || 'Error ' + r.status));
    return j;
  },
  keep(j) { this.s = { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: Date.now() + (j.expires_in || 3600) * 1000, email: j.user?.email || this.s?.email || jwtEmail(j.access_token) }; Store.set('auth', this.s); },
  clear() { this.s = null; Store.set('auth', null); },
  async token() {
    if (!this.signedIn) throw new Error('Please sign in first.');
    if (Date.now() > this.s.expires_at - 60000) {
      try { this.keep(await this.api('token?grant_type=refresh_token', { refresh_token: this.s.refresh_token })); }
      catch (e) { this.clear(); throw new Error('Please sign in again.'); }
    }
    return this.s.access_token;
  },
  back() { return location.origin + location.pathname; },
  async signUp(email, password) { const j = await this.api('signup?redirect_to=' + encodeURIComponent(this.back()), { email, password }); if (j.access_token) { this.keep(j); return 'in'; } return 'confirm'; },
  async signIn(email, password) { this.keep(await this.api('token?grant_type=password', { email, password })); },
  async recover(email) { await this.api('recover?redirect_to=' + encodeURIComponent(this.back()), { email }); },
  async setPassword(password) { await this.api('user', { password }, { method: 'PUT', token: await this.token() }); },
  async signOut() { if (this.s) try { await this.api('logout', null, { token: this.s.access_token }); } catch (e) { } this.clear(); },
  async rpc(fn, args = {}) {
    const r = await fetch(`${CLOUD.url}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: CLOUD.key, 'Content-Type': 'application/json', Authorization: 'Bearer ' + await this.token() }, body: JSON.stringify(args) });
    if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 120)}`);
    return r.json();
  },
  /** the app was opened from an email link (confirm sign-up / reset password) */
  fromUrl() {
    const hs = location.hash;
    if (!/access_token=|error_description=/.test(hs)) return null;
    const p = new URLSearchParams(hs.slice(1));
    history.replaceState(null, '', location.pathname + '#home');
    if (p.get('error_description')) return { error: p.get('error_description').replace(/\+/g, ' ') };
    this.keep({ access_token: p.get('access_token'), refresh_token: p.get('refresh_token'), expires_in: +p.get('expires_in') || 3600 });
    return { type: p.get('type') };
  },
};
function jwtEmail(t) { try { return JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).email || ''; } catch (e) { return ''; } }
function friendlyAuthError(m) {
  if (/invalid login/i.test(m)) return 'That email and password don\'t match. Try again, or use "Forgot password".';
  if (/not confirmed/i.test(m)) return 'Please confirm your email first — check your inbox for the link.';
  if (/already registered/i.test(m)) return 'That email already has an account. Try signing in.';
  if (/rate limit|too many/i.test(m)) return 'Too many tries — please wait a few minutes and try again.';
  if (/password/i.test(m) && /6/.test(m)) return 'Passwords need at least 6 characters.';
  return m;
}

const SYNC_KEYS = ['players', 'songs', 'deletedSongs'];
const CODE_WORDS = ['PIANO', 'DRUM', 'FLUTE', 'TUBA', 'HARP', 'BANJO', 'CELLO', 'VIOLA', 'BELL', 'GONG', 'CHIME', 'HORN', 'NOTE', 'BEAT', 'SONG', 'TUNE',
  'TIGER', 'PANDA', 'OTTER', 'MOOSE', 'EAGLE', 'ROBIN', 'WHALE', 'SHARK', 'ZEBRA', 'LLAMA', 'KOALA', 'BISON', 'GECKO', 'CAMEL', 'HIPPO', 'RHINO',
  'MOON', 'STAR', 'COMET', 'CLOUD', 'RIVER', 'OCEAN', 'MAPLE', 'CEDAR', 'APPLE', 'MANGO', 'LEMON', 'PEACH', 'BERRY', 'MELON', 'OLIVE', 'CANDY',
  'ROCKET', 'TRAIN', 'BOAT', 'KITE', 'CASTLE', 'BRIDGE', 'TOWER', 'GARDEN', 'FOREST', 'DESERT', 'CANYON', 'ISLAND', 'VALLEY', 'MEADOW', 'SUMMIT', 'HARBOR'];

const Sync = {
  code: Store.get('familyCode', null),
  ver: Store.get('syncVer', 0),
  dirty: Store.get('syncDirty', false),
  state: 'off', lastError: '', lastSynced: Store.get('syncAt', 0),
  _timer: 0, _busy: false, _again: false,

  /* ---- plumbing ---- */
  async rpc(fn, args) {
    const r = await fetch(`${CLOUD.url}/rest/v1/rpc/${fn}`, {
      method: 'POST', headers: { apikey: CLOUD.key, 'Content-Type': 'application/json' }, body: JSON.stringify(args),
    });
    if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 120)}`);
    return r.json();
  },
  setState(s, err = '') { this.state = s; this.lastError = err; renderSyncBadge(); const p = $('#syncPanelStatus'); if (p) p.replaceChildren(syncStatusLine()); },
  remember() { Store.set('familyCode', this.code); Store.set('syncVer', this.ver); Store.set('syncDirty', this.dirty); Store.set('syncAt', this.lastSynced); },
  normalize(c) { return (c || '').toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-+|-+$/g, ''); },
  newCode() {
    const r = new Uint32Array(8); crypto.getRandomValues(r);
    const words = [0, 1, 2, 3].map(i => CODE_WORDS[r[i] % CODE_WORDS.length]);
    const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
    const tail = [4, 5, 6, 7].map(i => chars[r[i] % chars.length]).join('');
    return [...words, tail].join('-');
  },

  /* ---- what gets synced ---- */
  payload() { return { v: 1, players: Players.list, songs: Store.get('songs', []), deletedSongs: Store.get('deletedSongs', []) }; },
  apply(d) {
    this._applying = true;
    if (Array.isArray(d.players) && d.players.length) {
      Players.list = d.players;
      if (!Players.list.find(p => p.id === Players.curId)) Players.curId = Players.list[0].id;
      Players.save();
    }
    Store.set('songs', d.songs || []); Store.set('deletedSongs', d.deletedSongs || []);
    this._applying = false;
    if (typeof currentView !== 'undefined' && ['home', 'learn', 'library'].includes(currentView) && !$('#modal:not([hidden])')) refreshAfterSync();
  },
  /** combine two copies without losing anyone's stars, lessons or songs */
  merge(a, b) {
    const players = new Map();
    [...(b.players || []), ...(a.players || [])].forEach(p => {
      const q = players.get(p.id);
      if (!q) { players.set(p.id, JSON.parse(JSON.stringify(p))); return; }
      q.name = p.name; q.emoji = p.emoji; // local wins for names
      q.stars = Math.max(q.stars || 0, p.stars || 0);
      for (const [k, t] of Object.entries(p.done || {})) q.done[k] = q.done[k] ? Math.min(q.done[k], t) : t;
      // practice days: keep every day either copy saw; singing tries: keep each one once
      if (p.days) { q.days = q.days || {}; for (const [k, n] of Object.entries(p.days)) q.days[k] = Math.max(q.days[k] || 0, n); }
      if (p.sing) { const seen = new Map((q.sing || []).map(x => [x.t + x.k, x])); p.sing.forEach(x => seen.set(x.t + x.k, x)); q.sing = [...seen.values()].sort((x, y) => x.t - y.t).slice(-400); }
    });
    const deleted = [...new Set([...(a.deletedSongs || []), ...(b.deletedSongs || [])])].slice(-500);
    const songs = new Map();
    [...(b.songs || []), ...(a.songs || [])].forEach(s => { const o = songs.get(s.id); if (!o || (s.updated || 0) >= (o.updated || 0)) songs.set(s.id, s); });
    return { v: 1, players: [...players.values()], songs: [...songs.values()].filter(s => !deleted.includes(s.id)).sort((x, y) => (y.updated || 0) - (x.updated || 0)), deletedSongs: deleted };
  },

  /* ---- syncing ---- */
  markDirty() { if (this._applying || !this.code) return; this.dirty = true; Store.set('syncDirty', true); clearTimeout(this._timer); this._timer = setTimeout(() => this.push(), 1500); this.setState('pending'); },
  async push() {
    if (!this.code) return;
    if (this._busy) { this._again = true; return; }
    this._busy = true; this.setState('saving');
    try {
      for (let tries = 0; tries < 4; tries++) {
        const res = await this.rpc('cms_save', { p_code: this.code, p_data: this.payload(), p_ver: this.ver });
        if (res.ok) { this.ver = res.ver; this.dirty = false; this.lastSynced = Date.now(); this.remember(); this.setState('ok'); break; }
        if (res.missing) { const c = await this.rpc('cms_create', { p_code: this.code, p_data: this.payload() }); if (c.ok) { this.ver = c.ver; this.dirty = false; this.lastSynced = Date.now(); this.remember(); this.setState('ok'); break; } continue; }
        if (res.conflict) { this.apply(this.merge(this.payload(), res.data)); this.ver = res.ver; this.remember(); }
      }
    } catch (e) { console.warn('cloud save failed', e); this.setState('error', e.message); }
    this._busy = false;
    if (this._again) { this._again = false; this.push(); }
  },
  async pull() {
    if (!this.code || this._busy) return;
    this._busy = true; this.setState('saving');
    let needPush = false;
    try {
      const res = await this.rpc('cms_load', { p_code: this.code });
      if (!res.found) { needPush = true; this.ver = 0; }
      else if (res.ver !== this.ver) {
        if (this.dirty) { this.apply(this.merge(this.payload(), res.data)); needPush = true; }
        else this.apply(res.data);
        this.ver = res.ver;
      } else if (this.dirty) needPush = true;
      this.lastSynced = Date.now(); this.remember(); this.setState(this.dirty ? 'pending' : 'ok');
    } catch (e) { console.warn('cloud load failed', e); this.setState('error', e.message); }
    this._busy = false;
    if (needPush) this.push();
  },
  async create() {
    this.setState('saving');
    try {
      for (let i = 0; i < 5; i++) {
        const code = this.newCode(), res = await this.rpc('cms_create', { p_code: code, p_data: this.payload() });
        if (res.ok) { this.code = code; this.ver = res.ver; this.dirty = false; this.lastSynced = Date.now(); this.remember(); this.setState('ok'); return code; }
      }
      throw new Error('could not make a code');
    } catch (e) { this.setState('error', e.message); throw e; }
  },
  async join(raw) {
    const code = this.normalize(raw);
    if (code.length < 12) throw new Error('That code looks too short.');
    const res = await this.rpc('cms_load', { p_code: code });
    if (!res.found) throw new Error('No household found for that code. Check the spelling?');
    const switching = this.code && this.code !== code; // leaving another household: don't mix its progress in
    this.code = code; this.ver = res.ver;
    const local = this.payload(), hasLocal = !switching && (local.players.some(p => p.stars || Object.keys(p.done || {}).length || Object.keys(p.days || {}).length || (p.sing || []).length) || local.songs.length);
    if (hasLocal) { this.apply(this.merge(local, res.data)); this.dirty = true; } else { this.apply(res.data); this.dirty = false; }
    this.lastSynced = Date.now(); this.remember(); this.setState('ok');
    if (this.dirty) await this.push();
  },
  /** after signing in: adopt the account's household, or link this device's household to the account */
  async afterSignIn() {
    const me = await Auth.rpc('hh_mine');
    if (me.found && me.code) { if (this.code !== me.code) await this.join(me.code); else this.pull(); return 'linked'; }
    if (this.code) { const r = await Auth.rpc('hh_join', { p_code: this.code }); if (r.ok) return 'linked'; }
    return 'none';
  },
  async createHousehold() { await this.create(); if (Auth.signedIn) await Auth.rpc('hh_join', { p_code: this.code }); },
  async joinHousehold(code) { await this.join(code); if (Auth.signedIn) await Auth.rpc('hh_join', { p_code: this.code }); },
  leave() { this.code = null; this.ver = 0; this.dirty = false; Store.set('familyCode', null); this.remember(); this.setState('off'); },

  init() {
    // any change to synced data schedules a cloud save
    const set = Store.set.bind(Store);
    Store.set = (k, v) => { set(k, v); if (SYNC_KEYS.includes(k)) this.markDirty(); };
    renderSyncBadge();
    const landed = Auth.fromUrl();
    addEventListener('hashchange', () => { const r = Auth.fromUrl(); if (r) handleAuthLanding(r); });
    if (landed) setTimeout(() => handleAuthLanding(landed), 300);
    else if (Auth.signedIn && !this.code) this.afterSignIn().catch(e => console.warn(e));
    const join = /join=([A-Za-z0-9-]+)/.exec(location.hash);
    if (join) { history.replaceState(null, '', location.pathname + '#home'); setTimeout(() => openCloud(join[1]), 300); }
    if (!this.code) return;
    this.pull();
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') this.pull(); else if (this.dirty) this.push(); });
    setInterval(() => { if (document.visibilityState === 'visible' && !this.dirty) this.pull(); }, 60000);
  },
};

function refreshAfterSync() { renderPlayers(); go(currentView, false); }
function renderSyncBadge() {
  const b = $('#syncBtn'); if (!b) return;
  const map = { off: ['☁️', 'Cloud save is off — tap to set up'], ok: ['☁️✓', 'Saved to the cloud'], pending: ['☁️…', 'Saving soon'], saving: ['☁️…', 'Saving…'], error: ['☁️⚠️', 'Cloud save problem — tap for details'] };
  const [t, tip] = map[Sync.state] || map.off;
  b.textContent = t; b.title = tip; b.classList.toggle('warn', Sync.state === 'error'); b.classList.toggle('dim', Sync.state === 'off');
}
function syncStatusLine() {
  if (!Sync.code) return h('span', { class: 'muted' }, 'Not connected — progress is only saved on this device.');
  const when = Sync.lastSynced ? new Date(Sync.lastSynced).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : 'not yet';
  return { ok: h('span', { class: 'pill ok' }, `✓ Saved to the cloud (last sync ${when})`), pending: h('span', { class: 'pill' }, 'Saving in a moment…'), saving: h('span', { class: 'pill' }, 'Syncing…'), error: h('span', { class: 'pill', style: { background: '#ffe3e3', color: '#b42318' } }, 'Could not reach the cloud — will keep trying. ' + Sync.lastError), off: h('span') }[Sync.state] || h('span');
}

async function handleAuthLanding(r) {
  if (r.error) { toast('That email link didn\'t work: ' + r.error, 5000); openCloud(); return; }
  if (r.type === 'recovery') {
    const pw = h('input', { type: 'password', placeholder: 'New password (6+ characters)', style: { width: '100%' } }), err = h('p', { class: 'feedback bad', style: { fontSize: '1rem' } });
    showModal(h('div', null, h('h2', null, '🔑 Choose a new password'), h('p', null, Auth.email), pw, err, h('div', { class: 'row', style: { marginTop: '12px' } },
      btn('Save password', async () => { try { await Auth.setPassword(pw.value); toast('Password updated!'); await Sync.afterSignIn().catch(() => { }); openCloud(); } catch (e) { err.textContent = e.message; } }, 'good'), btn('Later', closeModal, 'alt'))));
    return;
  }
  toast('✅ Email confirmed — you\'re signed in!', 3000);
  try { await Sync.afterSignIn(); refreshAfterSync(); } catch (e) { console.warn(e); }
  openCloud();
}

function openCloud(prefill) {
  const status = h('div', { id: 'syncPanelStatus', style: { margin: '6px 0 12px' } }, syncStatusLine());
  const err = h('p', { class: 'feedback bad', style: { fontSize: '1rem' } });
  const busy = async (b, fn) => { err.textContent = ''; b.disabled = true; try { await fn(); } catch (e) { err.textContent = /fetch|network|load failed/i.test(e.message) ? 'Could not reach the cloud. Check the internet connection.' : e.message; b.disabled = false; } };
  const sect = (title, ...kids) => h('div', { class: 'cloud-sect' }, h('h3', null, title), ...kids);

  /* --- account --- */
  let account;
  if (Auth.signedIn) {
    account = sect('👤 Account', h('p', null, 'Signed in as ', h('b', null, Auth.email || 'your account')),
      h('div', { class: 'row' }, btn('Sign out', async () => { await Auth.signOut(); toast('Signed out. This device still syncs with the household code.'); openCloud(); }, 'sm alt')));
  } else {
    const email = h('input', { type: 'email', placeholder: 'Email', autocomplete: 'email', style: { width: '100%', marginBottom: '8px' } });
    const pw = h('input', { type: 'password', placeholder: 'Password (6+ characters)', autocomplete: 'current-password', style: { width: '100%' } });
    const done = async () => { const r = await Sync.afterSignIn(); toast(r === 'linked' ? '☁️ Signed in — household connected!' : 'Signed in! Now start or join a household.'); refreshAfterSync(); openCloud(); };
    const inB = btn('Sign in', () => busy(inB, async () => { await Auth.signIn(email.value.trim(), pw.value); await done(); }), 'good');
    const upB = btn('Create account', () => busy(upB, async () => {
      const r = await Auth.signUp(email.value.trim(), pw.value);
      if (r === 'in') await done();
      else { showModal(h('div', null, h('h2', null, '📬 Check your email'), h('p', null, `We sent a confirmation link to ${email.value.trim()}. Open it on this device to finish — you'll come right back here, signed in.`), h('p', { class: 'muted small' }, 'Don\'t see it? Check spam. The email comes from Supabase Auth.'), btn('OK', () => openCloud(), 'good'))); }
    }), 'alt');
    const forgot = h('a', { href: '#', onclick: e => { e.preventDefault(); busy(upB, async () => { if (!email.value.trim()) throw new Error('Type your email first, then tap "Forgot password".'); await Auth.recover(email.value.trim()); toast('Password reset email sent!', 3000); upB.disabled = false; }); } }, 'Forgot password?');
    account = sect('👤 Account (optional)', h('p', { class: 'muted small' }, 'Grown-ups can sign in with email to get back to their household on any device — no code to remember.'),
      email, pw, h('div', { class: 'row', style: { marginTop: '8px' } }, inB, upB, h('span', { class: 'spacer' }), forgot));
  }

  /* --- household --- */
  let house;
  if (Sync.code) {
    const link = location.href.split('#')[0] + '#join=' + Sync.code;
    const members = h('div', { class: 'muted small' });
    if (Auth.signedIn) Auth.rpc('hh_mine').then(m => { if (m.found && m.members.length) members.replaceChildren('Grown-ups with accounts: ', ...m.members.flatMap((e, i) => [i ? ', ' : '', h('b', null, e || 'someone')])); }).catch(() => { });
    house = sect('🏠 Household',
      h('p', null, 'Stars, finished lessons and songs sync on every device in this household. Household code:'),
      h('div', { class: 'code-box' }, Sync.code),
      h('div', { class: 'row' },
        btn('📋 Copy code', () => navigator.clipboard?.writeText(Sync.code).then(() => toast('Code copied!')), 'sm alt'),
        btn('🔗 Copy join link', () => navigator.clipboard?.writeText(link).then(() => toast('Link copied — open it on the other device')), 'sm alt'),
        btn('🔄 Sync now', () => Sync.pull(), 'sm')),
      members,
      h('p', { class: 'muted small' }, 'To add another grown-up: they create an account here, choose "Join with a household code", and type this code. A kid\'s tablet can just use the code — no account needed. Keep the code private: anyone with it can see and change your household\'s progress.'),
      Auth.signedIn ? null : h('p', { class: 'muted small' }, '💡 Sign in above to link this household to your email.'),
      btn('Stop syncing on this device', () => { if (confirm('Stop syncing on this device? Progress stays here and in the cloud. You\'ll also be signed out here.')) { Sync.leave(); Auth.signOut(); openCloud(); } }, 'sm alt'));
  } else {
    const input = h('input', { type: 'text', placeholder: 'e.g. PIANO-TIGER-MOON-CEDAR-7KQ3', value: prefill ? Sync.normalize(prefill) : '', style: { width: '100%', textTransform: 'uppercase', fontWeight: 800 } });
    const joinB = btn('Join with a household code', () => busy(joinB, async () => { await Sync.joinHousehold(input.value); toast('☁️ Joined! Progress will sync.'); celebrate(); refreshAfterSync(); openCloud(); }), 'good');
    const newB = btn('✨ Start a new household', () => busy(newB, async () => { await Sync.createHousehold(); toast('☁️ Household created!'); if (currentView === 'home') go('home', false); openCloud(); }), 'big');
    house = sect('🏠 Household',
      h('p', null, Auth.signedIn ? 'Your account isn\'t in a household yet.' : 'Keep everyone\'s stars, finished lessons and saved songs in the cloud so they show up on every device.'),
      h('p', { class: 'muted small' }, 'First time? Start a new household — you\'ll get a household code to share.'),
      newB,
      h('p', { class: 'muted small', style: { marginTop: '14px' } }, 'Already have a household? Type its code:'),
      input, h('div', { class: 'row', style: { marginTop: '8px' } }, joinB),
      h('p', { class: 'muted small' }, 'Progress already on this device gets added in — nobody loses stars.'));
  }
  showModal(h('div', null, h('h2', null, '☁️ Cloud save'), status, house, account, err, h('div', { class: 'row', style: { marginTop: '14px' } }, btn('Close', closeModal, 'alt'))));
}
