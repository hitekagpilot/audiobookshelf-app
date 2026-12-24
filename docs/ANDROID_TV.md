# Android TV Support

This fork adds Android TV support to the Audiobookshelf mobile app. It reuses the
existing Capacitor app (no separate codebase) and adds three things:

1. **TV launcher registration** — the app declares a `LEANBACK_LAUNCHER` entry so it
   appears on the Android TV home screen.
2. **D-pad remote navigation** — a focus manager maps the remote's arrow keys to
   focus movement and OK/Enter to activation.
3. **10-foot UI** — larger typography, bigger hit targets, and a wrapping bookshelf
   grid that reads well from across the room.

## What was added

| File | Purpose |
| --- | --- |
| `utils/tvFocus.js` | D-pad focus manager: arrow-key focus movement, Enter/OK activation, typing-target guard. |
| `plugins/tv.client.js` | Client plugin: detects Android TV, sets `body.tv-mode`, enables the focus manager. |
| `assets/tv.css` | 10-foot UI styles (focus rings, larger text, wrapping shelf grid), scoped under `body.tv-mode`. |
| `nuxt.config.js` | Registers `assets/tv.css` and `plugins/tv.client.js`. |
| `android/app/src/main/AndroidManifest.xml` | Adds `LEANBACK_LAUNCHER` category + `leanback`/no-touchscreen `uses-feature`. |

Background audio playback already exists via the native `PlayerNotificationService`
(`android:foregroundServiceType="mediaPlayback"`) and `MediaButtonReceiver`, so no
changes were needed there.

## Enabling TV mode

TV mode is auto-detected (Android user agent with no touch screen, or an explicit
TV user-agent marker). To force it on or off for testing, set a `localStorage` flag
in the app's web view:

```js
localStorage.setItem('absIsTV', '1') // force TV mode on
localStorage.setItem('absIsTV', '0') // force off
```

`plugins/tv.client.js` reads this on load. When TV mode is active it adds
`body.tv-mode` and `html[data-tv="true"]`, which activates `assets/tv.css` and the
D-pad focus manager.

## Remote control behavior

| Remote key | Action |
| --- | --- |
| D-pad Up/Down/Left/Right | Move focus to the nearest focusable element in that direction |
| OK / Enter / Center | Activate the focused element (opens books, toggles play, etc.) |
| Back | Handled natively by Capacitor (`backButton`) — closes modals / goes back |
| Home | Handled by the TV system (returns to TV home) |
| Media play/pause | Handled by the native player service / `MediaButtonReceiver` |

Text inputs (search, server address) are skipped by the focus manager so typing
still works; on a TV without a keyboard you may need a companion keyboard app to
enter text.

## Building the APK

Building requires an Android toolchain: **JDK 21** (@capacitor/android 7.x pins
Java 21; a newer JDK fails with an IC mismatch), **Android SDK** (platform 34+
with build-tools), and the Gradle wrapper (Gradle 8.11, downloaded
automatically). This repo does not bundle the SDK.

### Option A — Android Studio (easiest)

1. Open the `android/` folder in Android Studio (or the project root).
2. Let it sync Gradle and install any missing SDK packages.
3. `Build > Build Bundle(s) / APK(s) > Build APK(s)`.
4. The APK is written to `android/app/build/outputs/apk/debug/app-debug.apk`.

### Option B — Command line

From the repo root:

```bash
# 1. Install deps (once)
npm install

# 2. Build the web assets and sync them into the Android project
npm run sync
# Note: on Node 17+ you may need:
#   NODE_OPTIONS=--openssl-legacy-provider npm run sync

# 3. Build the debug APK (JDK 21 is required — @capacitor/android 7.x pins Java 21)
export JAVA_HOME=/path/to/jdk21            # e.g. /home/<user>/android-toolchain/jdk21
export ANDROID_HOME=/path/to/android-sdk   # e.g. /home/<user>/android-toolchain/android-sdk
cd android
./gradlew assembleDebug

# The APK is at:
#   android/app/build/outputs/apk/debug/app-debug.apk

# For a signed standalone APK:
./gradlew assembleRelease
# The APK is at:
#   android/app/build/outputs/apk/release/app-release.apk
# Sign the release build with the keystore configured in
# android/app/build.gradle (audiobookshelf-release.keystore).
```

> `npm run sync` runs `nuxt generate && npx cap sync`. `cap sync` copies the static
> web build into `android/app/src/main/assets/public`.

## Installing on an Android TV device

1. On the TV, enable **Developer options** (Settings > Device > About > click
   *Build* 7 times) and turn on **USB debugging** (or network debugging).
2. Connect over the network (adb over Wi-Fi is typical for TVs):

```bash
adb connect <TV_IP>:5555
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

3. The app appears in the TV's **Apps** list (it has a `LEANBACK_LAUNCHER` entry).

## Verifying on a device

- Launch the app from the TV home screen; it should open the bookshelf.
- Press a D-pad arrow: a focus ring should appear and move between cards/nav.
- Press OK on a book: it should open the book / start playback.
- Press Back: it should go back / close.
- Start playback, press Home, then return: playback should continue (native
  foreground media service).

## Known limitations / future work

- **Text input on TV**: the connect/search forms need a keyboard. Consider an
  on-screen keyboard or server auto-discovery for a smoother TV setup flow.
- **Leanback-native UI**: this is a WebView-based approach (fast to ship, reuses the
  existing UI). A native Leanback/Jetpack interface would be a larger, separate effort.
- **Focus polish**: the geometric focus navigation is good for grids/rows but may
  need tuning on dense screens (e.g. series view).