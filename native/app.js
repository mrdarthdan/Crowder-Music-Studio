// native/app.js — iPhone/iPad app only (added to the page by scripts/build-www.mjs, before js/core.js).
(function () {
  // Links the app hands out (household join links, song links, sign-up and password emails)
  // point at the website, since the app's own address only exists inside the app.
  window.WEB_URL = 'https://darthdan.vpages.site/crowder-music/';

  // Play sound even when the ring/silent switch is on, and switch to record mode only while
  // the microphone is in use for the singing games.
  const session = navigator.audioSession;
  const setSession = t => { try { if (session && session.type !== t) session.type = t; } catch (e) { } };
  setSession('playback');
  const md = navigator.mediaDevices;
  if (md && md.getUserMedia) {
    const gum = md.getUserMedia.bind(md);
    md.getUserMedia = async c => { if (c && c.audio) setSession('play-and-record'); try { return await gum(c); } catch (e) { setSession('playback'); throw e; } };
    const stop = MediaStreamTrack.prototype.stop;
    MediaStreamTrack.prototype.stop = function () { stop.call(this); if (this.kind === 'audio') setTimeout(() => setSession('playback'), 50); };
  }

  // Saving a MIDI file: apps can't download files, so open the share sheet instead
  // (Save to Files, AirDrop, Messages, GarageBand...).
  const Cap = window.Capacitor;
  if (!Cap || !Cap.registerPlugin) return;
  const Filesystem = Cap.registerPlugin('Filesystem'), Share = Cap.registerPlugin('Share');
  const click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    const href = this.href || '', name = this.getAttribute('download');
    if (name == null || !/^(blob|data):/.test(href)) return click.call(this);
    (async () => {
      const blob = await (await fetch(href)).blob();
      const data = await new Promise((ok, bad) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = bad; r.readAsDataURL(blob); });
      const path = (name || 'file').replace(/[\/\\:]+/g, '-');
      const { uri } = await Filesystem.writeFile({ path, data, directory: 'CACHE' });
      await Share.share({ title: path, url: uri });
    })().catch(e => { if (!/cancel/i.test(String(e && e.message))) { console.warn(e); window.toast && toast('Could not share the file'); } });
  };
})();
