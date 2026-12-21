import { create } from 'zustand'
import { getGpuStats, getNowPlaying, getSystemStats, getVolume, isTauri } from '../../../lib/ipc'
import { parseColor, textKind, toHex } from '../../../lib/clipKind'
import { detectLocation } from '../../../lib/location'
import { useCanvasStore } from '../../../store/canvasStore'
import { useClipboardStore } from '../../../store/clipboardStore'
import { useEventsStore, type CalendarEvent } from '../../../store/eventsStore'
import { useNotificationStore } from '../../../store/notificationStore'
import type { Widget } from '../../../types/widget'

// What Desktop Pebbles can sense about your desktop and PC. One shared loop,
// however many pebbles there are: gentle polling, edge-triggered events, and a
// per-kind cooldown so a pebble reacts to a change, never nags about a state.

export interface WeatherNow {
  code: number
  tempC: number
  isDay: boolean
  windKmh: number
}
export interface SysNow {
  cpu: number // %
  mem: number // %
  disk: number // %
  battery: number // %, -1 = no battery
  charging: boolean
  gpuTemp: number | null
  gpuUsage: number | null
}

export type PebbleEvent =
  | { kind: 'taskDone'; widgetId: string; all: boolean }
  | { kind: 'countdownDone'; widgetId: string; label: string }
  | { kind: 'eventSoon'; title: string; widgetId: string | null }
  | { kind: 'copied'; color: string | null; image: boolean }
  | { kind: 'volMax' }
  | { kind: 'volMute' }
  | { kind: 'theme'; dark: boolean }
  | { kind: 'widgetAdded'; type: string; id: string }
  | { kind: 'widgetRemoved'; id: string }
  | { kind: 'notify' }
  | { kind: 'songChange' }
  | { kind: 'plugged' }
  | { kind: 'batteryLow'; n: number }
  | { kind: 'cpuHot'; n: number; widgetId: string | null }
  | { kind: 'gpuHot'; n: number; widgetId: string | null }
  | { kind: 'memFull'; n: number; widgetId: string | null }
  | { kind: 'diskFull'; n: number; widgetId: string | null }
  | { kind: 'pomodoro'; phase: 'focus' | 'break' }
  | { kind: 'hour'; h: number }
  | { kind: 'preview'; id: string; what: string }

interface World {
  playing: boolean
  weather: WeatherNow | null
  sys: SysNow | null
  focus: boolean // a pomodoro focus session is running
  keepAwake: boolean
  typingAt: number // last keystroke in a note / sticky / whiteboard
  searchingAt: number // last keystroke in the Search widget
  drawingAt: number // last stroke on the whiteboard
}

export const usePebbleWorld = create<World>(() => ({ playing: false, weather: null, sys: null, focus: false, keepAwake: false, typingAt: 0, searchingAt: 0, drawingAt: 0 }))

// ── events ────────────────────────────────────────────────────────────────
const listeners = new Set<(e: PebbleEvent) => void>()
export function onPebbleEvent(fn: (e: PebbleEvent) => void) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
const lastFired = new Map<string, number>()
function emit(e: PebbleEvent, cooldownMs = 0) {
  const now = Date.now()
  if (cooldownMs && now - (lastFired.get(e.kind) ?? 0) < cooldownMs) return
  lastFired.set(e.kind, now)
  for (const fn of listeners) fn(e)
}

/** Settings → "Try it": show one outfit or moment on one pebble, now. */
export function previewPebble(id: string, what: string) {
  for (const fn of listeners) fn({ kind: 'preview', id, what })
}

// ── shared by widgets that already know things ────────────────────────────
let weatherFromWidget = 0
/** The Weather widget publishes what it shows (so no second fetch). */
export function shareWeather(w: WeatherNow) {
  weatherFromWidget = Date.now()
  usePebbleWorld.setState({ weather: w })
}
let lastPomo: { running: boolean; phase: string } | null = null
/** The Pomodoro widget publishes its state. */
export function sharePomodoro(running: boolean, phase: 'focus' | 'short' | 'long') {
  const focus = running && phase === 'focus'
  usePebbleWorld.setState({ focus })
  if (lastPomo && running && (lastPomo.phase !== phase || !lastPomo.running)) emit({ kind: 'pomodoro', phase: phase === 'focus' ? 'focus' : 'break' })
  lastPomo = { running, phase }
}

// ── the loop (started by the first pebble, stopped with the last) ─────────
let users = 0
let stop: (() => void) | null = null
export function useWorldLoop() {
  return {
    start() {
      users++
      if (users === 1) stop = startLoop()
    },
    end() {
      users = Math.max(0, users - 1)
      if (users === 0 && stop) {
        stop()
        stop = null
      }
    },
  }
}

const widgets = () => useCanvasStore.getState().widgets as Widget[]
const firstOf = (...types: string[]) => widgets().find((w) => types.includes(w.type))?.id ?? null

function occursToday(e: CalendarEvent, now: Date): Date | null {
  if (e.allDay) return null
  const s = new Date(e.start)
  if (Number.isNaN(s.getTime())) return null
  const at = new Date(now)
  at.setHours(s.getHours(), s.getMinutes(), 0, 0)
  const sameDay = s.toDateString() === now.toDateString()
  const ok =
    e.recurrence === 'none' ? sameDay
    : e.recurrence === 'daily' ? s <= now
    : e.recurrence === 'weekly' ? s <= now && s.getDay() === now.getDay()
    : e.recurrence === 'monthly' ? s <= now && s.getDate() === now.getDate()
    : s <= now && s.getDate() === now.getDate() && s.getMonth() === now.getMonth()
  return ok ? at : null
}

function startLoop(): () => void {
  const timers: number[] = []
  const unsubs: (() => void)[] = []
  const every = (ms: number, fn: () => void) => {
    fn()
    timers.push(window.setInterval(fn, ms))
  }
  const tauri = isTauri()

  // music
  let lastTitle = ''
  if (tauri)
    every(3000, () => {
      getNowPlaying()
        .then((np) => {
          const playing = np.hasSession && np.playing
          usePebbleWorld.setState({ playing })
          if (playing && np.title && lastTitle && np.title !== lastTitle) emit({ kind: 'songChange' }, 20_000)
          if (np.title) lastTitle = np.title
        })
        .catch(() => {})
    })

  // volume: all the way up, or muted (edges only)
  let vol = -1
  if (tauri)
    every(3000, () => {
      getVolume()
        .then((v) => {
          if (v < 0) return
          if (vol >= 0 && vol < 0.95 && v >= 0.95) emit({ kind: 'volMax' }, 60_000)
          if (vol > 0.01 && v <= 0.01) emit({ kind: 'volMute' }, 60_000)
          vol = v
        })
        .catch(() => {})
    })

  // system: thresholds must hold for a while before a pebble says anything
  const held: Record<string, number> = {}
  const hold = (k: string, on: boolean) => (held[k] = on ? (held[k] ?? 0) + 1 : 0)
  let wasCharging: boolean | null = null
  if (tauri)
    every(6000, () => {
      Promise.all([getSystemStats(), getGpuStats().catch(() => null)])
        .then(([s, g]) => {
          const sys: SysNow = {
            cpu: s.cpu,
            mem: (s.memUsed / Math.max(1, s.memTotal)) * 100,
            disk: (s.diskUsed / Math.max(1, s.diskTotal)) * 100,
            battery: s.battery,
            charging: s.charging,
            gpuTemp: g?.temperature ?? null,
            gpuUsage: g?.usage ?? null,
          }
          usePebbleWorld.setState({ sys })
          const stats = firstOf('stats')
          const R = 20 * 60_000
          if (hold('cpu', sys.cpu >= 85) === 3) emit({ kind: 'cpuHot', n: Math.round(sys.cpu), widgetId: stats }, R)
          if (sys.gpuTemp !== null && hold('gpu', sys.gpuTemp >= 83) === 3) emit({ kind: 'gpuHot', n: Math.round(sys.gpuTemp), widgetId: stats }, R)
          if (hold('mem', sys.mem >= 90) === 3) emit({ kind: 'memFull', n: Math.round(sys.mem), widgetId: stats }, R)
          if (hold('disk', sys.disk >= 90) === 1) emit({ kind: 'diskFull', n: Math.round(sys.disk), widgetId: firstOf('diskinfo', 'stats') }, 6 * 60 * 60_000)
          if (sys.battery >= 0 && !sys.charging && hold('bat', sys.battery <= 15) === 1) emit({ kind: 'batteryLow', n: sys.battery }, 30 * 60_000)
          if (sys.battery >= 0 && wasCharging === false && sys.charging) emit({ kind: 'plugged' }, 60_000)
          if (sys.battery >= 0) wasCharging = sys.charging
        })
        .catch(() => {})
    })

  // weather: the Weather widget shares its data; otherwise fetch our own
  let place: { lat: number; lon: number } | null = null
  every(30 * 60_000, () => {
    if (Date.now() - weatherFromWidget < 40 * 60_000) return
    const w = widgets().find((x) => x.type === 'weather') as { lat?: number; lon?: number } | undefined
    const get = async () => {
      if (w?.lat !== undefined && w.lon !== undefined) place = { lat: w.lat, lon: w.lon }
      if (!place) {
        const loc = await detectLocation().catch(() => null)
        if (loc) place = { lat: loc.lat, lon: loc.lon }
      }
      if (!place) return
      const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${place.lat}&longitude=${place.lon}&current=temperature_2m,weather_code,wind_speed_10m,is_day&timezone=auto`)
      const j = await r.json()
      usePebbleWorld.setState({ weather: { code: j.current.weather_code, tempC: j.current.temperature_2m, isDay: j.current.is_day !== 0, windKmh: j.current.wind_speed_10m } })
    }
    get().catch(() => {})
  })

  // tasks, countdowns, keep-awake: watch the canvas
  const doneCount = new Map<string, number>()
  const seed = () => {
    for (const w of widgets()) if (w.type === 'todo') doneCount.set(w.id, (w as { items: { done: boolean }[] }).items.filter((i) => i.done).length)
  }
  seed()
  let ids = new Set(widgets().map((w) => w.id))
  unsubs.push(
    useCanvasStore.subscribe((s) => {
      const now = new Set((s.widgets as Widget[]).map((w) => w.id))
      if (now.size !== ids.size || [...now].some((id) => !ids.has(id))) {
        for (const w of s.widgets as Widget[]) if (!ids.has(w.id) && w.type !== 'pet') emit({ kind: 'widgetAdded', type: w.type, id: w.id }, 4000)
        for (const id of ids) if (!now.has(id)) emit({ kind: 'widgetRemoved', id })
        ids = now
      }
      for (const w of s.widgets as Widget[]) {
        if (w.type === 'todo') {
          const items = (w as { items: { done: boolean }[] }).items
          const n = items.filter((i) => i.done).length
          const was = doneCount.get(w.id)
          if (was !== undefined && n > was) emit({ kind: 'taskDone', widgetId: w.id, all: n === items.length && items.length > 1 }, 4000)
          doneCount.set(w.id, n)
        }
      }
      const ka = (s.widgets as Widget[]).some((w) => w.type === 'keepawake' && (w as { enabled?: boolean }).enabled)
      if (ka !== usePebbleWorld.getState().keepAwake) usePebbleWorld.setState({ keepAwake: ka })
    }),
  )
  const counted = new Set<string>()
  const seen = new Set<string>()
  every(30_000, () => {
    const now = new Date()
    for (const w of widgets()) {
      if (w.type !== 'countdown') continue
      const c = w as { id: string; target: string; label: string }
      const due = new Date(c.target).getTime() <= now.getTime()
      if (!seen.has(c.id)) {
        seen.add(c.id)
        if (due) counted.add(c.id) // already over when we started: not news
        continue
      }
      if (due && !counted.has(c.id)) {
        counted.add(c.id)
        emit({ kind: 'countdownDone', widgetId: c.id, label: c.label })
      }
    }
    // calendar: something starting in about 10 minutes
    const cal = firstOf('calendar')
    const ev = useEventsStore.getState()
    for (const e of [...ev.events, ...ev.externalEvents]) {
      const at = occursToday(e, now)
      if (!at) continue
      const mins = (at.getTime() - now.getTime()) / 60_000
      const key = `ev:${e.id}:${now.toDateString()}`
      if (mins > 8.5 && mins <= 10.5 && !counted.has(key)) {
        counted.add(key)
        emit({ kind: 'eventSoon', title: e.title, widgetId: cal })
      }
    }
    if (now.getMinutes() === 0 && !counted.has(`h${now.getHours()}`)) {
      counted.add(`h${now.getHours()}`)
      emit({ kind: 'hour', h: now.getHours() })
    }
  })

  // clipboard + notifications
  let lastClip = useClipboardStore.getState().items[0]?.id
  unsubs.push(
    useClipboardStore.subscribe((s) => {
      const id = s.items[0]?.id
      const top = s.items[0]
      if (id && top && id !== lastClip) {
        const c = top.kind === 'text' && textKind(top.text ?? '') === 'color' ? parseColor(top.text ?? '') : null
        emit({ kind: 'copied', color: c ? toHex(c) : null, image: top.kind === 'image' }, 4000)
      }
      lastClip = id
    }),
  )
  let lastN = useNotificationStore.getState().items.length
  unsubs.push(
    useNotificationStore.subscribe((s) => {
      if (s.items.length > lastN) emit({ kind: 'notify' }, 20_000)
      lastN = s.items.length
    }),
  )

  // typing in a note, sticky or the whiteboard
  const onInput = (e: Event) => {
    const el = (e.target as HTMLElement | null)?.closest?.('[data-widget-id]')
    const id = el?.getAttribute('data-widget-id')
    const w = id ? widgets().find((x) => x.id === id) : undefined
    if (w && (w.type === 'note' || w.type === 'sticky' || w.type === 'board' || w.type === 'inbox')) usePebbleWorld.setState({ typingAt: Date.now() })
    if (w && w.type === 'search') usePebbleWorld.setState({ searchingAt: Date.now() })
  }
  document.addEventListener('input', onInput, true)
  const onDraw = (e: Event) => {
    const el = (e.target as HTMLElement | null)?.closest?.('[data-widget-id]')
    const id = el?.getAttribute('data-widget-id')
    if (id && widgets().find((x) => x.id === id)?.type === 'board') usePebbleWorld.setState({ drawingAt: Date.now() })
  }
  document.addEventListener('pointerdown', onDraw, true)
  // light / dark theme switches
  let dark = document.documentElement.dataset.theme !== 'light'
  const mo = new MutationObserver(() => {
    const d = document.documentElement.dataset.theme !== 'light'
    if (d !== dark) emit({ kind: 'theme', dark: d }, 5000)
    dark = d
  })
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })

  return () => {
    timers.forEach((t) => window.clearInterval(t))
    unsubs.forEach((u) => u())
    document.removeEventListener('input', onInput, true)
    document.removeEventListener('pointerdown', onDraw, true)
    mo.disconnect()
  }
}
