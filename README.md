# Audiobookshelf App

A Cross-platform Audiobookshelf client built on [Capacitor](https://capacitorjs.com), [Nuxt](https://nuxt.com) and [Ionic](https://ionicframework.com/).

## Android TV

This fork adds Android TV support: the app detects TV devices and switches to a
10-foot UI with D-pad remote navigation. On many devices a mouse or touch is
required for parts of the UI; the TV path replaces that with remote-key focus
movement and larger hit targets.

**Device support is verified on:**
- Onn 4K Pro (`10.27.6.164`) — fully working, including background audio playback
- Onn 4K Plus (`10.27.119.148`) — installed; may need a device reboot to recover from
  WebView focus issues (see troubleshooting)

Feature details, the file list, build steps and installation instructions:
[`docs/ANDROID_TV.md`](docs/ANDROID_TV.md).

### Quick install on a TV device

```bash
# 1. Cover every dependency on the dev box (JDK, Android SDK) — see docs/ANDROID_TV.md
# 2. Build the APK
cd android && ./gradlew assembleDebug
# APK at: android/app/build/outputs/apk/debug/app-debug.apk

# 3. Install on the TV (adb over Wi-Fi)
adb connect <TV_IP>:5555
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

The app appears in the TV's Apps list. In-app settings require an on-screen or
companion keyboard.

### What it does on a TV

| Feature | Behavior |
| --- | --- |
| Auto-detection | UA check: `AnyTV + TV + AFT*` (Amazon Fire OS), `onn` (Onn devices) |
| Focus navigation | D-pad moves focus geometrically between focusable elements |
| Activation | OK / Enter / Select acts on the focused card (opens books, play-list) |
| Text fields | Skipped by the focus manager; use a companion keyboard app |
| Cast / Chromecast | Degrades gracefully if the device lacks Google Cast services |

## Contributing

This is a personal fork. If you want to use a different server or device,
edit `store/settings.js` server defaults and the detection settings in
`utils/tvFocus.js`.