import { flushSync } from 'react-dom'

// A smooth, whole-app change when the style or light/dark switches: the old
// look is snapshotted and the new one is revealed in a growing circle from
// where you clicked (View Transitions API, built into WebView2). Without the
// API, colours cross-fade instead (see .skin-fading in index.css).

let fadeTimer = 0

export function withSkinTransition(from: { clientX: number; clientY: number } | null, apply: () => void) {
  const root = document.documentElement
  const x = from ? from.clientX : window.innerWidth / 2
  const y = from ? from.clientY : window.innerHeight / 2
  root.style.setProperty('--vt-x', `${x}px`)
  root.style.setProperty('--vt-y', `${y}px`)

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown }
  if (doc.startViewTransition && !reduce) {
    doc.startViewTransition(() => flushSync(apply))
    return
  }
  root.classList.add('skin-fading')
  apply()
  window.clearTimeout(fadeTimer)
  fadeTimer = window.setTimeout(() => root.classList.remove('skin-fading'), 450)
}
