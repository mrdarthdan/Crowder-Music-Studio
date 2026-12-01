# AI team brief: Crowder Music Studio

Three AI tools work on this repo. Claude leads and makes every change; Gemini reviews; a local model (Qwen 3.5 9B) drafts bulk content. Helpers receive this file as context.

## What this app is
A music theory and composition app for learning together as a family, with practice streaks planned. Headed for TestFlight and the App Store.

## Roles
- **Claude**: builds features and fixes, runs releases, keeps the Benchwright "Release" chain current.
- **Gemini**: before each TestFlight or App Store release, reviews the codebase and checks App Store readiness; also checks music theory content for errors.
- **Local model**: practice exercises, quiz questions and lesson text drafts.

## What a Gemini release review checks
- Crash risks and audio problems (latency, interruptions, silent mode).
- Music theory accuracy: note names, intervals, scales, chords and rhythms.
- Microphone permission use, privacy labels, and suitability for children.

## Rules
- Reviews list findings; they never edit the repo.
- Local-model output is checked by Claude before it is committed, especially theory content.
