# Rock Star School – TODO

## Branding & Setup
- [x] Generate app logo (rock-themed, red/dark)
- [x] Update theme colors to dark rock palette
- [x] Update app name in app.config.ts

## Core UI
- [x] Home screen: YouTube URL input + Load button
- [x] Song info card (thumbnail, title, artist)
- [x] Processing status indicator (spinner + status text)
- [x] Play/pause button + seek bar
- [x] Vocal toggle switch (On/Off)
- [x] Vocal level slider (0–100%)
- [x] Speed slider (50%–100%, pitch-preserved label)
- [x] Recent tracks list (last 5 songs)
- [x] Settings screen (about, clear history)
- [x] Tab navigation (Player + Settings)

## Audio Processing (Server)
- [x] Server endpoint: POST /api/process-youtube (download + separate vocals)
- [x] YouTube audio download (yt-dlp)
- [x] Vocal separation (Demucs htdemucs model)
- [x] Return vocal + instrumental audio file URLs
- [x] Client: stream/play two audio tracks simultaneously
- [x] Vocal volume control (mix vocal + instrumental)
- [x] Pitch-preserving speed change (expo-audio setPlaybackRate with PitchCorrectionQuality.high)

## Persistence
- [x] Save recent tracks to AsyncStorage (last 5)
- [x] Cache processed audio files locally (.audio-cache dir)

## Polish
- [x] Loading animations (ActivityIndicator + status text)
- [x] Error handling (invalid URL, network error, processing failure)
- [x] Haptic feedback on key interactions

## v1.1 Updates
- [x] Rename app to "Rockstar University" (app.config.ts + UI header)
- [x] Redesign player to look like a standard music player (large album art, prominent play/pause, seek bar, track info)
- [x] Style play/pause as a large centered button like a real music player

## v1.2 Fixes
- [x] Debug and fix YouTube song loading failure
- [x] Add multi-step progress bar (Downloading → Separating Vocals → Ready)
- [x] Add real-time status messages during processing
- [x] Fix API base URL so mobile device can reach the server (PYTHONPATH env fix)

## v1.3 Fixes
- [x] Diagnose and fix YouTube track loading failure (root cause: tsx watch restarted server when audio files were created inside project dir; fixed by moving cache to /tmp/rockstar-audio-cache)

## v1.4 Updates
- [x] Fix YouTube track loading on the app (set EXPO_PUBLIC_API_BASE_URL to deployed domain)
- [x] Shrink album art square to show more controls on screen (220px → 140px, reduced padding/gaps)

## v1.5 Updates
- [x] Add server startup dependency check for yt-dlp and demucs
- [x] Remove album art thumbnail from player (keep only controls and seek bar)
