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
