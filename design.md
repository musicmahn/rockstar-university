# Rock Star School – Mobile App Design Plan

## App Concept
A vocal training companion for iPhone. Students paste a YouTube URL, the app downloads the audio, separates the vocal track from the instrumental, and lets them:
- Toggle vocals on/off
- Blend vocal level with a slider (0–100%)
- Slow down playback without changing pitch (50–100% speed)

---

## Color Palette
| Token | Light | Dark | Purpose |
|-------|-------|------|---------|
| `primary` | `#E63946` | `#FF6B6B` | Accent – rock red |
| `background` | `#0D0D0D` | `#0D0D0D` | Near-black stage feel |
| `surface` | `#1A1A2E` | `#1A1A2E` | Card / panel background |
| `foreground` | `#F1FAEE` | `#F1FAEE` | Primary text |
| `muted` | `#A8DADC` | `#A8DADC` | Secondary text / labels |
| `border` | `#2D2D44` | `#2D2D44` | Dividers |
| `success` | `#2EC4B6` | `#2EC4B6` | Active/playing state |
| `warning` | `#FFB703` | `#FFB703` | Loading/processing |
| `error` | `#E63946` | `#FF6B6B` | Error states |

---

## Screen List

### 1. Home / Player Screen (main screen)
The single primary screen. Everything happens here.

**Content:**
- App logo + title at top
- YouTube URL text input with "Load" button
- Song info card (thumbnail, title, artist) – shown after load
- Processing status indicator (loading spinner + status text)
- Large play/pause button
- Seek bar (progress + duration)
- **Vocal Controls section:**
  - Vocal toggle switch (On/Off)
  - Vocal level slider (0–100%)
- **Playback Controls section:**
  - Speed slider (50%–100%, pitch-preserved)
- Recent tracks list (last 5 loaded songs, tap to reload)

### 2. Settings Screen (tab 2)
- About / version info
- Clear recent tracks
- Audio quality preference (future)

---

## Key User Flows

### Load a YouTube Track
1. User opens app → Home screen
2. User pastes YouTube URL into input field
3. User taps "Load" button
4. App shows processing spinner ("Downloading & separating audio…")
5. Server downloads audio, runs vocal separation (Demucs/Spleeter)
6. App receives two audio streams: vocals + instrumental
7. Song info card appears, play button becomes active

### Sing Along (Karaoke Mode)
1. User taps play → music starts (vocals + instrumental mixed at 100%)
2. User toggles vocal switch OFF → vocals muted (instrumental only)
3. User drags vocal slider to 30% → subtle backing vocals remain
4. User drags speed slider to 70% → song slows to 70% speed, pitch unchanged

### Reload Recent Track
1. User taps a recent track card at the bottom
2. App reloads that track (uses cached audio if available)
3. Player is ready immediately

---

## Layout Principles
- **Dark theme always** – matches a stage/studio feel
- **One-handed use** – all primary controls in the bottom 60% of screen
- **Large touch targets** – sliders and toggle at minimum 44pt height
- **Minimal tabs** – 2 tabs max (Player + Settings)
- **No login required** – fully local/offline after initial download
