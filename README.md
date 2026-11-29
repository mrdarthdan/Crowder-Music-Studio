# Crowder Music Studio

Music lessons, ear-training games, a song maker and sing-along songs for kids, made to learn together.

- **Web:** https://darthdan.vpages.site/crowder-music/ (the files at the top of this repo: `index.html`, `styles.css`, `js/`)
- **iPhone / iPad app:** the same web files wrapped with Capacitor, built by GitHub Actions

## iPhone / iPad app

Every push to `main` runs **Build iOS app** (`.github/workflows/ios.yml`) and produces an unsigned
`MusicStudio.ipa` as a run artifact (kept 30 days). Download it from the run page, unzip it, and install with
Sideloadly or AltStore, which sign it with your Apple ID.

App-only pieces live in `native/` and are added by `scripts/build-www.mjs`:

- safe-area padding for the notch and home indicator, no pinch-zoom, USB-keyboard (Web MIDI) hints hidden
- sound plays with the silent switch on; the mic switches the audio session only during singing games
- **MIDI file** opens the share sheet (Save to Files, AirDrop, GarageBand…) instead of a download
- household join links, song links and account emails point at the website

Version 1.1 adds **practice streaks** (a 🔥 day count per player; any game, lesson or song counts, with bonus
stars at 3, 5, 7, 10, 14… days) and **singing progress**: after a sing-along or a Sing It game you get a pitch
graph of your voice against the notes, a **Sing it again** button that overlays your last try, and a
week-by-week chart of how many notes were in tune (Practice → Sing It → My Singing Progress). Streak days and
singing scores sync with cloud save; the pitch line of the last try stays on the device.

The real-piano sound downloads its recordings, so it needs an internet connection; without one the app uses
its built-in synth sounds.

Local build (needs a Mac with Xcode):

```
npm install
npm run build:www
npx cap add ios
npx cap sync ios
npx cap open ios
```
