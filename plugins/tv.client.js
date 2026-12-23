import { Capacitor } from '@capacitor/core'
import { detectAndroidTV, getTVFocusManager } from '@/utils/tvFocus'

/**
 * Android TV support plugin (client-side only).
 *
 * On Android TV this:
 *   1. Detects the device and marks it globally (`html[data-tv="true"]` +
 *      `body.tv-mode`) so CSS can apply the 10-foot UI.
 *   2. Enables the D-pad focus manager (utils/tvFocus.js) so the remote
 *      arrows move focus and OK/Enter activates the focused element.
 *
 * Runs only on Android platforms (Capacitor.getPlatform() === 'android');
 * desktop/mobile keep their normal touch/mouse behavior.
 */

function applyTVMode(isTV) {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  const body = document.body
  if (!root || !body) return

  if (isTV) {
    root.setAttribute('data-tv', 'true')
    body.classList.add('tv-mode')
  } else {
    root.removeAttribute('data-tv')
    body.classList.remove('tv-mode')
  }
  getTVFocusManager()[isTV ? 'enable' : 'disable']()
}

export default function tvPlugin(context) {
  const { app } = context

  if (typeof window === 'undefined') return
  if (Capacitor.getPlatform() !== 'android') return

  // Allow an explicit override (e.g. for testing on non-TV devices or in case
  // heuristic detection misses a device). Set localStorage 'absIsTV' = '1'/'0'.
  let isTV = detectAndroidTV()
  try {
    const override = localStorage.getItem('absIsTV')
    if (override === '1') isTV = true
    else if (override === '0') isTV = false
  } catch (e) {
    // localStorage unavailable (e.g. private mode) — ignore override.
  }

  // Expose on the Vue prototype so components can react to TV mode.
  app.$isAndroidTV = isTV

  if (document.body) {
    applyTVMode(isTV)
  } else {
    // Body not ready yet; apply as soon as the DOM is ready.
    document.addEventListener('DOMContentLoaded', () => applyTVMode(isTV), { once: true })
  }
}