import { useEffect } from 'react'
import { useSettingsStore } from '../store/settingsStore'
import { useMonitorStore } from '../store/monitorStore'
import { getWallpaperBlur, isTauri } from '../lib/ipc'

// Liquid Glass: Layer's window is transparent, so a CSS backdrop blur has
// nothing real to sample. Instead we paint a pre-blurred copy of the wallpaper
// across the window, cover-fitted onto each monitor exactly like Windows' own
// "Fill", and hand it to CSS as --glass-wall. Glass panels use it as a
// viewport-fixed background, so each one shows the blurred desktop that sits
// behind it. One small image, no per-frame cost.

const SCALE = 0.25 // the composite is tiny; the blur hides it

function load(src: string) {
  return new Promise<HTMLImageElement>((res, rej) => {
    const img = new Image()
    img.onload = () => res(img)
    img.onerror = rej
    img.src = src
  })
}

export function useGlassWallpaper(): void {
  const on = useSettingsStore((s) => s.skin === 'glass')
  const monitors = useMonitorStore((s) => s.monitors)

  useEffect(() => {
    const root = document.documentElement
    let url = ''
    let cancelled = false
    const clear = () => {
      root.style.removeProperty('--glass-wall')
      delete root.dataset.glassWall
      if (url) URL.revokeObjectURL(url)
      url = ''
    }
    if (!on || !isTauri()) return clear

    const apply = async () => {
      try {
        const img = await load(await getWallpaperBlur())
        if (cancelled) return
        const W = Math.max(1, Math.round(window.innerWidth * SCALE))
        const H = Math.max(1, Math.round(window.innerHeight * SCALE))
        const c = document.createElement('canvas')
        c.width = W
        c.height = H
        const g = c.getContext('2d')
        if (!g) return
        const rects = monitors.length ? monitors : [{ x: 0, y: 0, w: window.innerWidth, h: window.innerHeight }]
        for (const m of rects) {
          const mx = m.x * SCALE, my = m.y * SCALE, mw = m.w * SCALE, mh = m.h * SCALE
          const k = Math.max(mw / img.width, mh / img.height) // cover, like "Fill"
          const dw = img.width * k, dh = img.height * k
          g.save()
          g.beginPath()
          g.rect(mx, my, mw, mh)
          g.clip()
          // vivid and a touch brighter: what makes frosted glass read as glass
          g.filter = 'saturate(1.7) brightness(1.18)'
          g.drawImage(img, mx + (mw - dw) / 2, my + (mh - dh) / 2, dw, dh)
          g.restore()
        }
        const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.85))
        if (!blob || cancelled) return
        const next = URL.createObjectURL(blob)
        root.style.setProperty('--glass-wall', `url("${next}")`)
        root.dataset.glassWall = ''
        if (url) URL.revokeObjectURL(url)
        url = next
      } catch {
        // No wallpaper (solid colour / slideshow gap): the glass falls back to
        // a plain frosted tint, set in CSS.
      }
    }
    apply()
    // Follow wallpaper changes, like the accent sampler does.
    const onFocus = () => apply()
    window.addEventListener('focus', onFocus)
    const id = window.setInterval(apply, 5 * 60 * 1000)
    return () => {
      cancelled = true
      window.removeEventListener('focus', onFocus)
      window.clearInterval(id)
      clear()
    }
  }, [on, monitors])
}
