/**
 * Android TV D-pad focus navigation.
 *
 * A Capacitor app running on Android TV receives remote-control input as DOM
 * key events (KEYCODE_DPAD_UP/DOWN/LEFT/RIGHT -> ArrowUp/Down/Left/Right,
 * KEYCODE_DPAD_CENTER / KEYCODE_ENTER -> Enter). Browsers do not move focus
 * between elements on these keys by default, so this module implements a
 * focus manager that:
 *
 *   - moves focus to the nearest focusable element in the pressed direction
 *     (geometric nearest-neighbor, so it feels natural on grids and rows)
 *   - activates the focused element with Enter/OK
 *   - skips text inputs so typing still works
 *   - ignores hidden elements (display:none, aria-hidden, zero-size)
 *
 * The manager is a module-level singleton so multiple entry points share one
 * keydown listener.
 */

/** Selector for elements that can receive D-pad focus. */
const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
  '[tv-focusable]'
].join(', ')

/** Map DOM key names to movement directions. */
const DIRECTIONS = {
  ArrowRight: 'right',
  ArrowLeft: 'left',
  ArrowUp: 'up',
  ArrowDown: 'down'
}

/**
 * Detect whether the current device is an Android TV.
 *
 * Heuristics, in order of reliability:
 *  1. Android TV / Google TV / SmartTV user-agent markers.
 *  2. Android platform with no touch support (TVs have no touchscreen;
 *     phones/tablets always report touch).
 *
 * @returns {boolean}
 */
export function detectAndroidTV() {
  /* istanbul ignore next - only meaningful in a browser */
  if (typeof navigator === 'undefined') return false

  const ua = navigator.userAgent || ''
  if (!/Android/i.test(ua)) return false

  // Explicit TV user-agent markers (Google TV, Android TV, Chromecast, shields, etc.)
  if (/Android.*(TV|SmartTV|GoogleTV|Chromecast|LENOVO|SHIELD|AFT)/i.test(ua)) return true

  // No touch screen on an Android device => almost certainly a TV / set-top box.
  const hasTouch = 'ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0
  if (!hasTouch) return true

  return false
}

export class TVFocusManager {
  constructor() {
    this.enabled = false
    this._handleKeydown = this._handleKeydown.bind(this)
  }

  enable() {
    if (this.enabled) return
    this.enabled = true
    // Capture phase so we run before component-level handlers.
    document.addEventListener('keydown', this._handleKeydown, true)
  }

  disable() {
    if (!this.enabled) return
    this.enabled = false
    document.removeEventListener('keydown', this._handleKeydown, true)
  }

  /** All currently focusable, visible elements in the document. */
  _getFocusables() {
    const nodes = Array.from(document.querySelectorAll(FOCUSABLE_SELECTOR))
    return nodes.filter((el) => this._isVisible(el))
  }

  _isVisible(el) {
    if (!el || typeof el.getBoundingClientRect !== 'function') return false
    const rect = el.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return false

    const style = window.getComputedStyle(el)
    if (style.display === 'none' || style.visibility === 'hidden') return false

    // Skip elements inside an aria-hidden subtree (closed modals, inert UI).
    let node = el
    while (node && node !== document.body) {
      if (node.getAttribute && node.getAttribute('aria-hidden') === 'true') return false
      node = node.parentElement
    }
    return true
  }

  _isTypingTarget(el) {
    if (!el) return false
    const tag = el.tagName
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true
    if (el.isContentEditable) return true
    return false
  }

  /**
   * Find the closest visible focusable element in the given direction relative
   * to `currentEl`. Uses distance-to-center plus a perpendicular penalty so the
   * chosen element tends to stay aligned with the current column/row.
   *
   * @param {Element} currentEl
   * @param {'up'|'down'|'left'|'right'} direction
   * @returns {Element|null}
   */
  _findTarget(currentEl, direction) {
    const candidates = this._getFocusables().filter((el) => el !== currentEl)
    if (!candidates.length) return null

    const cur = currentEl.getBoundingClientRect()
    const curCx = cur.left + cur.width / 2
    const curCy = cur.top + cur.height / 2

    let best = null
    let bestScore = Infinity

    for (const el of candidates) {
      const r = el.getBoundingClientRect()
      const cx = r.left + r.width / 2
      const cy = r.top + r.height / 2
      const dx = cx - curCx
      const dy = cy - curCy

      let inDirection = false
      let primary = 0
      let secondary = 0
      switch (direction) {
        case 'right':
          inDirection = dx > 0
          primary = dx
          secondary = Math.abs(dy)
          break
        case 'left':
          inDirection = dx < 0
          primary = -dx
          secondary = Math.abs(dy)
          break
        case 'down':
          inDirection = dy > 0
          primary = dy
          secondary = Math.abs(dx)
          break
        case 'up':
          inDirection = dy < 0
          primary = -dy
          secondary = Math.abs(dx)
          break
      }
      if (!inDirection) continue

      // Penalize the perpendicular axis so we prefer aligned targets.
      const score = primary + secondary * 1.5
      if (score < bestScore) {
        bestScore = score
        best = el
      }
    }
    return best
  }

  _handleKeydown(e) {
    if (!this.enabled) return

    const active = document.activeElement
    // Never hijack keys while the user is typing in a field.
    if (this._isTypingTarget(active)) return

    const direction = DIRECTIONS[e.key]
    if (direction) {
      let current = active && active !== document.body ? active : null
      if (!current) {
        // Nothing focused yet: focus the first focusable element in the DOM.
        const first = this._getFocusables()[0]
        if (first) {
          first.focus()
          e.preventDefault()
          e.stopPropagation()
        }
        return
      }
      const target = this._findTarget(current, direction)
      if (target) {
        target.focus()
        if (typeof target.scrollIntoView === 'function') {
          target.scrollIntoView({ block: 'nearest', inline: 'nearest' })
        }
        e.preventDefault()
        e.stopPropagation()
      }
      return
    }

    // Enter / OK activates the focused element. (`active` = document.activeElement)
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
      if (!active || active === document.body) return

      // Buttons and links activate natively on Enter/Space — let the browser
      // handle them to avoid a double activation. Everything else that is
      // focusable (e.g. a <div tabindex="0" @click="...">) needs a synthetic
      // click.
      const tag = active.tagName
      const isNative = tag === 'BUTTON' || tag === 'A' || tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA'
      if (isNative) return

      if (typeof active.click === 'function') {
        e.preventDefault()
        e.stopPropagation()
        active.click()
      }
      return
    }
  }
}

/** Module-level singleton so the whole app shares one listener. */
let manager = null
export function getTVFocusManager() {
  if (!manager) manager = new TVFocusManager()
  return manager
}

export default getTVFocusManager