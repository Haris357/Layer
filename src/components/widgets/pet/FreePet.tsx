import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type MouseEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { AnimatePresence, motion, useMotionValue } from 'framer-motion'
import { Heart } from 'lucide-react'
import type { PetBrain, PetWidget, Widget } from '../../../types/widget'
import { getIdleMs, isTauri, setForceInteractive } from '../../../lib/ipc'
import { useCanvasStore } from '../../../store/canvasStore'
import { useMonitorStore, type MonitorRect } from '../../../store/monitorStore'
import { SettingsPopover } from '../SettingsPopover'
import { DEFAULT_PET_COLOR, PetArt, type Eyes, type Mouth } from './PetArt'
import { newBrain, pick, todayKey, usualBedtime } from './petBrain'
import { onPebbleEvent, usePebbleWorld, useWorldLoop, type PebbleEvent } from './pebbleWorld'
import { NO_GEAR, type Gear } from './PetGear'
import { FxBurstLayer, FxLoopLayer, type FxBurst, type FxLoop } from './PetFx'

// A Desktop Pebble lives on the whole canvas, not in a card. It hops along the
// tops of your widgets and the bottom of the screen, jumps between them, and
// can be picked up and thrown.
//
// Motion model (one engine, no competing keyframe animations):
//  - fixed 120 Hz physics step, so it feels the same on any refresh rate;
//  - the body is a damped spring ("jelly"): impacts kick it, it wobbles and
//    settles on its own, and it stretches along fast motion;
//  - rotation is a second spring: spin decays in the air, rights itself on
//    landing;
//  - dragging pulls the pebble with a spring, so it trails the cursor and the
//    throw velocity is smooth rather than the last jittery mouse delta;
//  - it never slides: getting around is a series of small hops.

// ── Tunables ─────────────────────────────────────────────────────────────
export const PET_SIZE = 46
const FOOT = PET_SIZE * 0.93 // where it touches the ground, from the box top
const STEP = 1 / 120 // physics step (s)
const GRAVITY = 2400 // px/s²
const MAX_THROW = 3000 // px/s
const BOUNCE_AT = 320 // impact speed that still bounces
const RESTITUTION = 0.52 // bounce height kept per bounce
const SKID = 0.8 // horizontal speed kept per bounce
const WALL = 0.6 // speed kept off a wall
const HOP_T = 0.3 // air time of one little hop (s)
const HOP_DX = 52 // farthest a single hop goes (px)
const HOP_GAP = 0.09 // pause between hops (s)
// Jelly spring (squash/stretch). Underdamped: a couple of soft wobbles.
const JELLY_K = 420
const JELLY_C = 11
// Upright spring for rotation on the ground / while held.
const TILT_K = 240
const TILT_C = 19
// Drag follow spring: slightly under critical so it trails, never overshoots far.
const DRAG_K = 650
const DRAG_C = 46

const POLL_MS = 5_000
const AWAY_MS = 5 * 60_000
const BREAK_AFTER_MS = 90 * 60_000
const LEARN_EVERY_MS = 60_000
const BUBBLE_MS = 4_500

type Phase = 'ground' | 'air' | 'drag'
type Mood = 'idle' | 'walk' | 'sleep' | 'happy' | 'held' | 'air' | 'crouch'

interface Surface {
  x1: number
  x2: number
  y: number
  id: string | null // null = the bottom of the screen
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

function viewportRect(): MonitorRect {
  return { x: 0, y: 0, w: window.innerWidth, h: window.innerHeight }
}

// The work area (screen minus taskbar) that contains a point, else the
// nearest one, so a pebble thrown into the gap between monitors comes back.
function monitorAt(x: number, y: number): MonitorRect {
  const work = useMonitorStore.getState().work
  if (!work.length) return viewportRect()
  let best = work[0]!
  let bestD = Infinity
  for (const m of work) {
    const dx = x < m.x ? m.x - x : x > m.x + m.w ? x - m.x - m.w : 0
    const dy = y < m.y ? m.y - y : y > m.y + m.h ? y - m.y - m.h : 0
    const d = dx * dx + dy * dy
    if (d < bestD) {
      bestD = d
      best = m
    }
  }
  return best
}

// Things to stand on: the top edge of every widget on this screen, plus the
// screen's bottom edge.
function surfaces(mon: MonitorRect, selfId: string): Surface[] {
  const out: Surface[] = [{ x1: mon.x, x2: mon.x + mon.w, y: mon.y + mon.h, id: null }]
  for (const w of useCanvasStore.getState().widgets as Widget[]) {
    if (w.id === selfId || w.type === 'pet') continue
    if (w.y <= mon.y + FOOT || w.y >= mon.y + mon.h) continue
    if (w.x + w.width < mon.x || w.x > mon.x + mon.w) continue
    out.push({ x1: w.x, x2: w.x + w.width, y: w.y, id: w.id })
  }
  return out
}

function Zzz() {
  return (
    <div className="pointer-events-none absolute -top-1 right-0">
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="absolute text-[11px] font-extrabold"
          style={{ color: '#8C7BFF', textShadow: '0 0 3px #fff, 0 0 1px #fff' }}
          initial={{ opacity: 0, x: 0, y: 0, scale: 0.6 }}
          animate={{ opacity: [0, 1, 0], x: [0, 5, 10], y: [0, -12, -24], scale: [0.6, 1, 1.15] }}
          transition={{ duration: 2.6, repeat: Infinity, delay: i * 0.85, ease: 'easeOut' }}
        >
          z
        </motion.span>
      ))}
    </div>
  )
}

function Hearts() {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0">
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="absolute left-1/2"
          initial={{ opacity: 0, y: 0, x: -5, scale: 0.3 }}
          animate={{ opacity: [0, 1, 0], y: -26 - i * 5, x: -5 + (i - 1) * 12, scale: [0.3, 1, 0.85] }}
          transition={{ duration: 1, delay: i * 0.09, ease: [0.22, 1, 0.36, 1] }}
        >
          <Heart size={10} fill="#FF6B9A" strokeWidth={0} />
        </motion.span>
      ))}
    </div>
  )
}

// A small soft puff where it lands hard.
function Dust({ x, y }: { x: number; y: number }) {
  return (
    <div className="pointer-events-none absolute" style={{ left: x, top: y, zIndex: 4980 }}>
      {[-1, -0.4, 0.4, 1].map((d, i) => (
        <motion.span
          key={i}
          className="absolute rounded-full"
          style={{ width: 6, height: 6, marginLeft: -3, marginTop: -3, background: 'rgba(255,255,255,0.75)' }}
          initial={{ x: 0, y: 0, scale: 0.5, opacity: 0.9 }}
          animate={{ x: d * 22, y: -6 - (1 - Math.abs(d)) * 6, scale: 1.25, opacity: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        />
      ))}
    </div>
  )
}

/** True for `ms` after the timestamp `at` (typing, drawing…). */
function useRecent(at: number, ms: number) {
  const [on, setOn] = useState(false)
  useEffect(() => {
    if (!at) return
    setOn(true)
    const id = window.setTimeout(() => setOn(false), Math.max(0, ms - (Date.now() - at)))
    return () => window.clearTimeout(id)
  }, [at, ms])
  return on
}

export function FreePet({ widget }: { widget: PetWidget }) {
  const { t } = useTranslation()
  const liveUpdateWidget = useCanvasStore((s) => s.liveUpdateWidget)
  const isSelected = useCanvasStore((s) => s.selectedId === widget.id)
  const setSelected = useCanvasStore((s) => s.setSelected)

  // Rendered values. The engine writes these once per frame; React never
  // re-renders for motion.
  const px = useMotionValue(widget.x)
  const py = useMotionValue(widget.y)
  const rot = useMotionValue(0)
  const sqX = useMotionValue(1)
  const sqY = useMotionValue(1)
  const shX = useMotionValue(widget.x + PET_SIZE / 2)
  const shY = useMotionValue(widget.y + FOOT)
  const shS = useMotionValue(1)

  const [mood, setMoodState] = useState<Mood>('air')
  const [facing, setFacing] = useState<1 | -1>(1)
  const [eyes, setEyes] = useState<Eyes>('open')
  const [bubble, setBubble] = useState<string | null>(null)
  const [hearts, setHearts] = useState(0)
  const [dust, setDust] = useState<{ id: number; x: number; y: number }[]>([])
  // Reactions: one-shot particle bursts, pink cheeks, a party hat for a while,
  // low-battery droop, reading glasses while you type, where its eyes follow.
  const [bursts, setBursts] = useState<{ id: number; kind: FxBurst }[]>([])
  const [blush, setBlush] = useState(false)
  const [partyUntil, setPartyUntil] = useState(0)
  const [droopUntil, setDroopUntil] = useState(0)
  const [reading, setReading] = useState(false)
  const [gaze, setGaze] = useState(0)
  const [dizzyUntil, setDizzyUntil] = useState(0) // spun / shaken too hard
  const [tint, setTint] = useState<string | null>(null) // you copied a colour: it turns that colour
  const [sunUntil, setSunUntil] = useState(0) // switched to light mode: shades on
  const [startledUntil, setStartledUntil] = useState(0) // lightning, a loud speaker
  const [lookUp, setLookUp] = useState(false) // catching a snowflake
  const dizzyNext = useRef(false) // land, then be dizzy
  const shake = useRef({ dir: 0, x: 0, flips: 0, at: 0 })
  const rainyRef = useRef(false)
  const gearRef = useRef(true)
  // Settings → "Try it": an outfit / effect shown for a few seconds on demand.
  const [preview, setPreview] = useState<{ gear: Partial<Gear>; loops: FxLoop[]; vibe: boolean } | null>(null)
  const previewTimer = useRef<number | undefined>(undefined)
  const lean = useRef(0) // wind: degrees it leans into the gust

  // ── Engine state (refs: read and written every physics step) ──────────
  const pos = useRef({ x: widget.x, y: widget.y })
  const vel = useRef({ x: 0, y: 0 })
  const jelly = useRef({ s: 0, v: 0, target: 0 }) // s < 0 squash, s > 0 stretch
  const tilt = useRef({ a: 0, v: 0 }) // degrees
  const phase = useRef<Phase>('air')
  const soft = useRef(false) // next landing is a planned one: no bounce
  const support = useRef<Surface | null>(null)
  const walkTo = useRef<number | null>(null)
  const hop = useRef<{ at: number; vx: number; vy: number } | null>(null)
  const nextHopAt = useRef(0)
  const dragTarget = useRef<{ x: number; y: number } | null>(null)
  const mon = useRef<MonitorRect>(monitorAt(widget.x, widget.y))
  const clock = useRef(0) // engine time (s)
  const raf = useRef<number | null>(null)
  const lastFrame = useRef(0)
  const acc = useRef(0)
  const moodRef = useRef<Mood>('air')
  const selectedRef = useRef(isSelected)
  selectedRef.current = isSelected

  const brain = widget.brain ?? newBrain()
  const brainRef = useRef(brain)
  brainRef.current = brain
  const name = widget.ownerName || t('pet.friend')

  const setMood = useCallback((m: Mood) => {
    if (moodRef.current === m) return
    moodRef.current = m
    setMoodState(m)
  }, [])

  const say = useCallback(
    (text: string) => {
      if (widget.bubbles === false) return
      setBubble(text)
      window.setTimeout(() => setBubble((b) => (b === text ? null : b)), BUBBLE_MS)
    },
    [widget.bubbles],
  )

  const saveBrain = useCallback(
    (patch: Partial<PetBrain>) => liveUpdateWidget(widget.id, { brain: { ...brainRef.current, ...patch } }),
    [liveUpdateWidget, widget.id],
  )

  const savePos = useCallback(() => {
    liveUpdateWidget(widget.id, { x: Math.round(pos.current.x), y: Math.round(pos.current.y), width: PET_SIZE, height: PET_SIZE })
  }, [liveUpdateWidget, widget.id])

  const puff = useCallback(() => {
    const id = Date.now() + Math.random()
    setDust((d) => [...d, { id, x: pos.current.x + PET_SIZE / 2, y: pos.current.y + FOOT }])
    window.setTimeout(() => setDust((d) => d.filter((p) => p.id !== id)), 600)
  }, [])

  // Kick the jelly: negative squashes (landing, crouch), positive stretches.
  const wobble = (impulse: number) => {
    jelly.current.v += impulse
  }

  // Plan a hop (or a bigger jump) with an anticipation crouch first.
  const planHop = (vx: number, vy: number, crouch: number, delay: number) => {
    wobble(-crouch)
    hop.current = { at: clock.current + delay, vx, vy }
    if (Math.abs(vx) > 5) setFacing(vx > 0 ? 1 : -1)
  }

  // ── Landing ───────────────────────────────────────────────────────────
  const land = (s: Surface, impact: number) => {
    const p = pos.current
    const v = vel.current
    p.y = s.y - FOOT
    support.current = s
    // in the rain, a hard landing splashes
    if (rainyRef.current && impact > 260) burst('splash')
    // squash in proportion to how hard it hit
    wobble(-clamp((impact / 1000) * 2.4, 0.5, 5))
    if (!soft.current && impact >= BOUNCE_AT) {
      v.y = -impact * RESTITUTION
      v.x *= SKID
      tilt.current.v *= 0.6
      if (impact > 850) puff()
      return
    }
    soft.current = false
    v.x = 0
    v.y = 0
    phase.current = 'ground'
    if (dizzyNext.current) {
      dizzyNext.current = false
      window.setTimeout(() => {
        setDizzyUntil(Date.now() + 1800)
        burst('stars')
        say(t('pet.lines.dizzy'))
      }, 0)
    }
    if (walkTo.current !== null) {
      setMood('walk')
      nextHopAt.current = clock.current + HOP_GAP
    } else {
      if (moodRef.current !== 'sleep') setMood('idle')
      savePos()
    }
  }

  // ── One physics step ──────────────────────────────────────────────────
  const tick = (dt: number) => {
    const p = pos.current
    const v = vel.current
    const j = jelly.current
    const r = tilt.current
    let m = mon.current
    let tiltTarget = 0
    j.target = 0

    if (phase.current === 'drag' && dragTarget.current) {
      // spring toward the cursor
      const tx = dragTarget.current.x
      const ty = dragTarget.current.y
      v.x += ((tx - p.x) * DRAG_K - v.x * DRAG_C) * dt
      v.y += ((ty - p.y) * DRAG_K - v.y * DRAG_C) * dt
      p.x += v.x * dt
      p.y += v.y * dt
      // dangle against the motion, stretch with speed
      tiltTarget = clamp(-v.x * 0.03, -30, 30)
      j.target = clamp(Math.hypot(v.x, v.y) / 5000, 0, 0.12)
      m = mon.current = monitorAt(p.x + PET_SIZE / 2, p.y + FOOT / 2)
    } else if (phase.current === 'air') {
      m = mon.current = monitorAt(p.x + PET_SIZE / 2, p.y + FOOT / 2)
      const prevFeet = p.y + FOOT
      v.y += GRAVITY * dt
      p.x += v.x * dt
      p.y += v.y * dt
      if (p.x < m.x) {
        p.x = m.x
        v.x = Math.abs(v.x) * WALL
        r.v = -r.v * 0.5
        wobble(-0.8)
      } else if (p.x > m.x + m.w - PET_SIZE) {
        p.x = m.x + m.w - PET_SIZE
        v.x = -Math.abs(v.x) * WALL
        r.v = -r.v * 0.5
        wobble(-0.8)
      }
      if (p.y < m.y) {
        p.y = m.y
        v.y = Math.abs(v.y) * 0.3
      }
      // free spin, slowly losing energy
      r.a += r.v * dt
      r.v *= Math.exp(-0.8 * dt)
      // stretch along a fast fall or rise
      j.target = clamp(Math.abs(v.y) / 3800, 0, 0.14)
      if (v.y > 0) {
        const feet = p.y + FOOT
        const cx = p.x + PET_SIZE / 2
        let hit: Surface | null = null
        for (const s of surfaces(m, widget.id)) {
          if (cx < s.x1 + 4 || cx > s.x2 - 4) continue
          if (prevFeet <= s.y + 0.5 && feet >= s.y && (!hit || s.y < hit.y)) hit = s
        }
        // Below the floor (it moved, or the pebble was saved off-screen):
        // the floor still catches it, never an endless fall.
        const floorY = m.y + m.h
        if (!hit && feet >= floorY) hit = { x1: m.x, x2: m.x + m.w, y: floorY, id: null }
        if (hit) land(hit, v.y)
      }
    } else {
      tiltTarget = lean.current
      // On the ground: launch a planned hop, or plan the next one.
      const h = hop.current
      if (h && clock.current >= h.at) {
        hop.current = null
        support.current = null
        v.x = h.vx
        v.y = h.vy
        phase.current = 'air'
        soft.current = true
        if (moodRef.current === 'crouch') setMood('air')
      } else if (!h && walkTo.current !== null && clock.current >= nextHopAt.current) {
        const dx = walkTo.current - p.x
        if (Math.abs(dx) < 3) {
          walkTo.current = null
          setMood('idle')
          savePos()
        } else {
          const step = Math.sign(dx) * Math.min(Math.abs(dx), HOP_DX)
          planHop(step / HOP_T, (-GRAVITY * HOP_T) / 2, 1.3, 0.07)
        }
      }
    }

    // Rotation: free in the air, sprung upright (or to the dangle) otherwise.
    if (phase.current !== 'air') {
      r.v += (-(r.a - tiltTarget) * TILT_K - r.v * TILT_C) * dt
      r.a += r.v * dt
    }
    // Jelly spring.
    j.v += (-(j.s - j.target) * JELLY_K - j.v * JELLY_C) * dt
    j.s = clamp(j.s + j.v * dt, -0.45, 0.3)
  }

  // ── Frame: run fixed steps, then draw once ────────────────────────────
  const draw = () => {
    const p = pos.current
    const j = jelly.current
    px.set(p.x)
    py.set(p.y)
    rot.set(tilt.current.a)
    // volume-ish: squashing widens, stretching narrows
    sqY.set(1 + j.s)
    sqX.set(1 - j.s * 0.85)
    // shadow on whatever is underneath, smaller and fainter with height
    const cx = p.x + PET_SIZE / 2
    const feet = p.y + FOOT
    let below = mon.current.y + mon.current.h
    for (const s of surfaces(mon.current, widget.id)) {
      if (cx >= s.x1 && cx <= s.x2 && s.y >= feet - 1 && s.y < below) below = s.y
    }
    shX.set(cx)
    shY.set(below)
    shS.set((1 - clamp((below - feet) / 380, 0, 0.75)) * (1 - j.s * 0.6))
  }

  const resting = () => {
    const j = jelly.current
    const r = tilt.current
    return (
      phase.current === 'ground' &&
      walkTo.current === null &&
      hop.current === null &&
      Math.abs(j.s) < 0.002 &&
      Math.abs(j.v) < 0.02 &&
      Math.abs(r.a - lean.current) < 0.1 &&
      Math.abs(r.v) < 0.1
    )
  }

  const kick = useCallback(() => {
    if (raf.current !== null) return
    lastFrame.current = performance.now()
    acc.current = 0
    const frame = (now: number) => {
      acc.current += Math.min(0.05, (now - lastFrame.current) / 1000)
      lastFrame.current = now
      while (acc.current >= STEP) {
        tick(STEP)
        clock.current += STEP
        acc.current -= STEP
      }
      if (resting()) {
        // settle exactly, then stop until something happens
        jelly.current = { s: 0, v: 0, target: 0 }
        tilt.current = { a: lean.current, v: 0 }
        draw()
        raf.current = null
        return
      }
      draw()
      raf.current = requestAnimationFrame(frame)
    }
    raf.current = requestAnimationFrame(frame)
    // tick/draw/resting read only refs; a stable kick is what we want
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Start by dropping onto whatever's below.
  useEffect(() => {
    phase.current = 'air'
    kick()
    return () => {
      if (raf.current !== null) cancelAnimationFrame(raf.current)
      raf.current = null
    }
  }, [kick])

  // While standing, keep checking the ground: ride along with a widget that
  // moves, fall when it's dragged away or deleted.
  useEffect(() => {
    const id = window.setInterval(() => {
      if (phase.current !== 'ground') return
      const p = pos.current
      const s = support.current
      const cx = p.x + PET_SIZE / 2
      if (s?.id) {
        const w = useCanvasStore.getState().widgets.find((x) => x.id === s.id)
        if (w && cx >= w.x && cx <= w.x + w.width) {
          support.current = { x1: w.x, x2: w.x + w.width, y: w.y, id: w.id }
          if (Math.abs(w.y - s.y) > 0.5) {
            p.y = w.y - FOOT
            draw()
          }
          return
        }
      } else {
        const m = monitorAt(cx, p.y + FOOT)
        mon.current = m
        if (Math.abs(p.y + FOOT - (m.y + m.h)) <= 0.5) return
      }
      // nothing under it any more: fall
      support.current = null
      walkTo.current = null
      hop.current = null
      vel.current = { x: 0, y: 0 }
      phase.current = 'air'
      if (moodRef.current !== 'sleep') setMood('air')
      kick()
    }, 120)
    return () => window.clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kick, setMood])

  // Jump onto a surface (a widget's top or the floor). Solves the arc that
  // lands exactly on it, with a deeper crouch first. Returns the flight time.
  const jumpOnto = (dest: Surface, at?: number): number => {
    const lo = Math.max(dest.x1, mon.current.x)
    const hi = Math.min(dest.x2, mon.current.x + mon.current.w) - PET_SIZE
    const gx = at !== undefined ? clamp(at, lo, Math.max(lo, hi)) : lo + Math.random() * Math.max(0, hi - lo)
    const dx = gx - pos.current.x
    const dy = dest.y - FOOT - pos.current.y
    const T = clamp(Math.hypot(dx, dy) / 560, 0.42, 0.9)
    walkTo.current = null
    setMood('crouch')
    planHop(dx / T, (dy - 0.5 * GRAVITY * T * T) / T, 2.4, 0.16)
    kick()
    return T + 0.16
  }

  /** Go stand on a widget (if it's on this screen), then do `then`. */
  const visit = (widgetId: string | null, then: () => void) => {
    const s = widgetId ? surfaces(mon.current, widget.id).find((x) => x.id === widgetId) : null
    if (!s || phase.current !== 'ground' || moodRef.current === 'sleep' || support.current?.id === widgetId) {
      then()
      return
    }
    const T = jumpOnto(s, s.x1 + (s.x2 - s.x1) / 2 - PET_SIZE / 2)
    window.setTimeout(then, T * 1000 + 260)
  }

  // Wandering: hop along the current surface, or jump to another widget.
  useEffect(() => {
    let id: number
    const next = () => {
      id = window.setTimeout(() => {
        // Stays put during a focus session, and mostly while it's vibing to music.
        const world = usePebbleWorld.getState()
        const settled = world.focus || (world.playing && Math.random() < 0.75)
        if (phase.current === 'ground' && moodRef.current === 'idle' && !selectedRef.current && !settled) {
          const s = support.current
          const x = pos.current.x
          const r = Math.random()
          if (r < 0.55 && s) {
            const lo = Math.max(s.x1, mon.current.x)
            const hi = Math.min(s.x2, mon.current.x + mon.current.w) - PET_SIZE
            if (hi - lo > 16) {
              const goal = lo + Math.random() * (hi - lo)
              if (Math.abs(goal - x) > 20) {
                walkTo.current = goal
                nextHopAt.current = clock.current
                setMood('walk')
                kick()
              }
            }
          } else if (r < 0.8) {
            const options = surfaces(mon.current, widget.id).filter((p) => p.x2 - p.x1 >= PET_SIZE + 8 && p.id !== s?.id)
            const dest = options.length ? pick(options) : null
            if (dest) jumpOnto(dest)
          }
        }
        next()
      }, 3500 + Math.random() * 5000)
    }
    next()
    return () => window.clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kick, setMood, widget.id])

  // Blinking.
  useEffect(() => {
    if (mood === 'sleep' || mood === 'happy') return
    let id: number
    const loop = () => {
      id = window.setTimeout(() => {
        setEyes('blink')
        window.setTimeout(() => setEyes('open'), 120)
        loop()
      }, 2200 + Math.random() * 3200)
    }
    loop()
    return () => window.clearTimeout(id)
  }, [mood])

  // Greeting.
  useEffect(() => {
    const h = new Date().getHours()
    const key = h < 12 ? 'pet.lines.morning' : h < 18 ? 'pet.lines.hello' : 'pet.lines.evening'
    const id = window.setTimeout(() => say(t(key, { name })), 1200)
    return () => window.clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // The brain: sleep while you're away, greet you back, learn your hours,
  // nudge a break, yawn near your usual bedtime. All on-device.
  useEffect(() => {
    let activeSince = Date.now()
    let nudged = false
    let lastLearn = Date.now()
    let alive = true
    const tickBrain = async () => {
      const idle = isTauri() ? await getIdleMs().catch(() => 0) : 0
      if (!alive) return
      const now = Date.now()
      if (idle >= AWAY_MS) {
        if (moodRef.current !== 'sleep' && phase.current === 'ground') {
          walkTo.current = null
          hop.current = null
          setMood('sleep')
        }
        activeSince = now
        nudged = false
        return
      }
      if (moodRef.current === 'sleep') {
        wake()
        say(t('pet.lines.welcomeBack', { name }))
      }
      if (!nudged && now - activeSince >= BREAK_AFTER_MS) {
        nudged = true
        say(t('pet.lines.break', { name, h: Math.round(((now - activeSince) / 3_600_000) * 10) / 10 }))
      }
      if (now - lastLearn >= LEARN_EVERY_MS) {
        lastLearn = now
        const b = brainRef.current
        const hours = b.hours.map((v) => v * 0.999)
        const hr = new Date().getHours()
        hours[hr] = (hours[hr] ?? 0) + 1
        const patch: Partial<PetBrain> = { hours, affection: Math.max(0, b.affection - 0.01) }
        const bed = usualBedtime(hours)
        const day = todayKey()
        if (bed !== null && new Date().getHours() >= bed && b.lastYawnDay !== day) {
          patch.lastYawnDay = day
          say(t('pet.lines.sleepy', { name }))
        }
        saveBrain(patch)
      }
    }
    const id = window.setInterval(tickBrain, POLL_MS)
    tickBrain()
    return () => {
      alive = false
      window.clearInterval(id)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name, say, saveBrain])

  // ── Senses & reactions ────────────────────────────────────────────────
  const aware = widget.aware !== false
  const loop = useRef(useWorldLoop()).current
  useEffect(() => {
    loop.start()
    return () => loop.end()
  }, [loop])

  const burst = useCallback((kind: FxBurst) => {
    const id = Date.now() + Math.random()
    setBursts((b) => [...b.slice(-3), { id, kind }])
    window.setTimeout(() => setBursts((b) => b.filter((x) => x.id !== id)), 1700)
  }, [])

  // Lines it volunteers on its own: never during focus, never back to back.
  const lastLine = useRef(0)
  const remark = useCallback(
    (text: string, gap = 40_000) => {
      if (usePebbleWorld.getState().focus) return
      const now = Date.now()
      if (now - lastLine.current < gap) return
      lastLine.current = now
      say(text)
    },
    [say],
  )

  // A small celebratory hop (no physics surprises if it's mid-air).
  const cheer = (big = false) => {
    if (phase.current !== 'ground' || moodRef.current === 'sleep') return
    setMood('happy')
    setHearts((n) => n + 1)
    planHop(0, big ? -720 : -520, big ? 2 : 1.4, 0.06)
    kick()
    window.setTimeout(() => moodRef.current === 'happy' && setMood('idle'), 1400)
  }

  const react = useRef<(e: PebbleEvent) => void>(() => {})
  const showFor = (p: { gear?: Partial<Gear>; loops?: FxLoop[]; vibe?: boolean }, ms = 5000) => {
    window.clearTimeout(previewTimer.current)
    setPreview({ gear: p.gear ?? {}, loops: p.loops ?? [], vibe: !!p.vibe })
    previewTimer.current = window.setTimeout(() => setPreview(null), ms)
  }
  const runPreview = (what: string) => {
    if (moodRef.current === 'sleep') setMood('idle')
    const outfits: Record<string, { gear?: Partial<Gear>; loops?: FxLoop[]; vibe?: boolean }> = {
      music: { gear: { headphones: true }, loops: ['notes'], vibe: true },
      cold: { gear: { head: 'beanie', scarf: true }, loops: ['breath'] },
      snow: { gear: { head: 'beanie', scarf: true }, loops: ['snow'] },
      rain: { gear: { hand: 'umbrella' }, loops: ['rain'] },
      hot: { gear: { face: 'sunglasses', hand: 'fan' }, loops: ['sweat'] },
      windy: { gear: { scarf: true, windy: true } },
      santa: { gear: { head: 'santa' } },
      party: { gear: { head: 'party' } },
      pumpkin: { gear: { head: 'pumpkin' } },
      nightcap: { gear: { head: 'nightcap', hand: 'lantern' } },
      focus: { gear: { head: 'headband' } },
      glasses: { gear: { face: 'glasses' } },
      coffee: { gear: { hand: 'coffee' } },
      magnifier: { gear: { hand: 'magnifier' } },
      crayon: { gear: { hand: 'crayon' } },
      gpu: { loops: ['steam', 'sweat'] },
    }
    if (outfits[what]) return showFor(outfits[what]!)
    const go = (fx: FxBurst) => burst(fx)
    switch (what) {
      case 'confetti': go('confetti'); cheer(); break
      case 'trophy': go('trophy'); go('confetti'); cheer(true); break
      case 'dizzy': setDizzyUntil(Date.now() + 1800); go('stars'); break
      case 'tint': { const c = pick(['#FF6B6B', '#FFD43B', '#69DB7C', '#4DABF7', '#9775FA', '#F783AC']); setTint(c); window.setTimeout(() => setTint((x) => (x === c ? null : x)), 4000); break }
      case 'pet': setBlush(true); window.setTimeout(() => setBlush(false), 2200); cheer(); break
      case 'sneeze': say(t('pet.lines.achoo')); wobble(2.8); tilt.current.v += 260; kick(); break
      case 'hiccup': [0, 1, 2].forEach((i) => window.setTimeout(() => { planHop(0, -240, 0.6, 0.02); kick(); if (i === 0) say(t('pet.lines.hic')) }, i * 900)); break
      case 'lightning': go('flash'); setStartledUntil(Date.now() + 1400); wobble(-2.2); kick(); break
      case 'snowflake': showFor(outfits.snow!, 3000); setLookUp(true); planHop(0, -380, 1, 0.05); kick(); window.setTimeout(() => { setLookUp(false); go('sparkles') }, 900); break
      case 'loud': setStartledUntil(Date.now() + 1800); wobble(2.6); kick(); break
      case 'spin': tilt.current.v = 820; planHop(0, -460, 1.2, 0.05); kick(); break
      case 'splash': go('splash'); planHop(0, -300, 0.8, 0.02); kick(); break
      default: go(what as FxBurst)
    }
  }
  react.current = (e: PebbleEvent) => {
    if (e.kind === 'preview') {
      if (e.id === widget.id && phase.current !== 'drag') runPreview(e.what)
      return
    }
    if (!aware || moodRef.current === 'held') return
    const asleepNow = moodRef.current === 'sleep'
    switch (e.kind) {
      case 'taskDone':
        visit(e.widgetId, () => {
          burst(e.all ? 'trophy' : 'confetti')
          if (e.all) window.setTimeout(() => burst('confetti'), 350)
          cheer(e.all)
          remark(t(e.all ? 'pet.lines.allDone' : 'pet.lines.taskDone', { name }), 6000)
        })
        break
      case 'countdownDone':
        visit(e.widgetId, () => {
          setPartyUntil(Date.now() + 60_000)
          burst('confetti')
          cheer(true)
          remark(t('pet.lines.countdownDone', { label: e.label || '🎉' }), 0)
        })
        break
      case 'eventSoon':
        visit(e.widgetId, () => {
          burst('bang')
          remark(t('pet.lines.eventSoon', { title: e.title }), 0)
        })
        break
      case 'copied':
        if (asleepNow) return
        burst(e.image ? 'camera' : 'paper')
        // copy a colour and it tries it on for a few seconds
        if (e.color && gearRef.current) {
          setTint(e.color)
          window.setTimeout(() => setTint((c) => (c === e.color ? null : c)), 5000)
        }
        wobble(-1.2)
        kick()
        break
      case 'volMax':
        if (asleepNow) return
        setStartledUntil(Date.now() + 1800)
        wobble(2.6)
        kick()
        remark(t('pet.lines.loud'), 60_000)
        break
      case 'volMute':
        if (asleepNow) return
        remark(t('pet.lines.mute'), 60_000)
        break
      case 'theme':
        if (asleepNow) return
        if (!e.dark && gearRef.current) setSunUntil(Date.now() + 4500)
        remark(t(e.dark ? 'pet.lines.darkMode' : 'pet.lines.lightMode'), 30_000)
        break
      case 'widgetAdded': {
        if (asleepNow) return
        const w = useCanvasStore.getState().widgets.find((x) => x.id === e.id)
        if (w) setFacing(w.x > pos.current.x ? 1 : -1)
        if (e.type === 'camera') {
          burst('wave')
          remark(t('pet.lines.camera'), 0)
        } else {
          burst('bang')
          if (Math.random() < 0.4) remark(t('pet.lines.newWidget'), 5 * 60_000)
        }
        break
      }
      case 'widgetRemoved':
        // the widget it was standing on just vanished
        if (support.current?.id === e.id && !asleepNow) {
          setStartledUntil(Date.now() + 1200)
          say(t('pet.lines.whoa'))
        }
        break
      case 'notify':
        if (asleepNow) return
        burst('bang')
        wobble(1)
        kick()
        break
      case 'songChange':
        if (asleepNow || phase.current !== 'ground') return
        tilt.current.v = 820 * (Math.random() < 0.5 ? 1 : -1)
        planHop(0, -460, 1.2, 0.05)
        kick()
        break
      case 'plugged':
        burst('bolt')
        if (!asleepNow) cheer()
        setDroopUntil(0)
        remark(t('pet.lines.plugged'), 0)
        break
      case 'batteryLow':
        setDroopUntil(Date.now() + 10 * 60_000)
        remark(t('pet.lines.batteryLow', { n: e.n }), 0)
        break
      case 'cpuHot':
        if (asleepNow) return
        visit(e.widgetId, () => {
          burst('drop')
          remark(t('pet.lines.cpuHot', { n: e.n }), 0)
        })
        break
      case 'gpuHot':
        if (asleepNow) return
        visit(e.widgetId, () => {
          burst('egg')
          remark(t('pet.lines.gpuHot', { n: e.n }), 0)
        })
        break
      case 'memFull':
        if (asleepNow) return
        visit(e.widgetId, () => {
          wobble(-3.2)
          kick()
          remark(t('pet.lines.memFull', { n: e.n }), 0)
        })
        break
      case 'diskFull':
        if (asleepNow) return
        visit(e.widgetId, () => {
          burst('boxes')
          remark(t('pet.lines.diskFull', { n: e.n }), 0)
        })
        break
      case 'pomodoro':
        if (e.phase === 'focus') {
          lastLine.current = 0
          say(t('pet.lines.focus'))
        } else if (!asleepNow) {
          wobble(2.4) // a big stretch
          kick()
          lastLine.current = 0
          remark(t('pet.lines.breakTime', { name }), 0)
        }
        break
      case 'hour':
        if (!asleepNow && Math.random() < 0.3) {
          wobble(-1)
          kick()
          remark(t('pet.lines.hour', { h: e.h % 12 || 12 }))
        }
        break
    }
  }
  useEffect(() => {
    const off = onPebbleEvent((e) => react.current(e))
    return () => {
      off()
    }
  }, [])

  // What it's wearing and what's floating around it.
  const world = usePebbleWorld()
  useEffect(() => {
    if (!world.typingAt) return
    setReading(true)
    const id = window.setTimeout(() => setReading(false), 6000)
    return () => window.clearTimeout(id)
  }, [world.typingAt])
  const searching = useRecent(world.searchingAt, 5000)
  const drawing = useRecent(world.drawingAt, 4000)
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000)
    return () => window.clearInterval(id)
  }, [])
  const wx = world.weather
  const code = wx?.code ?? -1
  const cold = !!wx && (wx.tempC <= 8 || (code >= 71 && code <= 86))
  const snowy = code >= 71 && code <= 86
  const rainy = (code >= 51 && code <= 67) || (code >= 80 && code <= 82)
  const stormy = code >= 95
  const hot = !!wx && wx.tempC >= 29 && wx.isDay
  const windy = !!wx && wx.windKmh >= 30
  const hr = now.getHours()
  const night = hr >= 22 || hr < 6
  const month = now.getMonth()
  const day = now.getDate()
  const party = Date.now() < partyUntil || (month === 11 && day === 31) || (month === 0 && day === 1)
  const santa = month === 11 && day <= 26
  const halloween = month === 9 && day === 31
  const md = `${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
  const birthday = !!widget.birthday && widget.birthday === md
  rainyRef.current = rainy || stormy
  const sleepingNow = mood === 'sleep'
  const vibing = (world.playing || !!preview?.vibe) && !sleepingNow && mood !== 'held'
  const gearOn = widget.gear !== false
  gearRef.current = gearOn
  const baseGear: Gear = !gearOn
    ? NO_GEAR
    : {
        head: party || birthday ? 'party' : world.focus ? 'headband' : sleepingNow && night ? 'nightcap' : halloween ? 'pumpkin' : santa ? 'santa' : cold ? 'beanie' : null,
        face: (hot || Date.now() < sunUntil) && !sleepingNow ? 'sunglasses' : reading && !sleepingNow ? 'glasses' : null,
        hand: sleepingNow
          ? null
          : rainy || stormy
            ? 'umbrella'
            : drawing
              ? 'crayon'
              : searching
                ? 'magnifier'
                : world.keepAwake
                  ? 'coffee'
                  : hot
                    ? 'fan'
                    : night
                      ? 'lantern'
                      : null,
        headphones: vibing,
        scarf: cold || windy,
        windy,
      }
  // never mutate NO_GEAR: a preview is layered on a fresh copy
  const gear: Gear = preview ? { ...baseGear, ...preview.gear } : baseGear
  const loops: FxLoop[] = []
  if (preview) for (const l of preview.loops) if (!loops.includes(l)) loops.push(l)
  if (gearOn && vibing) loops.push('notes')
  if (gearOn && aware && world.sys && (world.sys.cpu >= 85 || hot)) loops.push('sweat')
  if (gearOn && aware && world.sys?.gpuTemp && world.sys.gpuTemp >= 83) loops.push('steam')
  if (gearOn && snowy) loops.push('snow')
  else if (gearOn && (rainy || stormy)) loops.push('rain')
  if (gearOn && cold && !snowy && !sleepingNow) loops.push('breath')

  // Wind: lean into it. Cold or a storm: a shiver now and then.
  useEffect(() => {
    lean.current = gearOn && windy ? -7 : 0
    kick()
  }, [gearOn, windy, kick])
  useEffect(() => {
    if (!gearOn || !(cold || stormy)) return
    const id = window.setInterval(() => {
      if (phase.current !== 'ground' || moodRef.current === 'sleep') return
      wobble(stormy ? -1.6 : -0.7)
      kick()
      if (stormy && Math.random() < 0.15) remark(t('pet.lines.storm'), 120_000)
    }, stormy ? 2600 : 5200)
    return () => window.clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gearOn, cold, stormy, kick, remark])

  // A word about the weather when it changes into something notable.
  const lastSky = useRef('')
  useEffect(() => {
    const sky = stormy ? 'storm' : snowy ? 'snow' : rainy ? 'rain' : hot ? 'hot' : cold ? 'cold' : windy ? 'windy' : ''
    if (sky && lastSky.current && sky !== lastSky.current) remark(t(`pet.lines.${sky}`, { temp: Math.round(wx?.tempC ?? 0) }), 60_000)
    if (sky) lastSky.current = sky
    else lastSky.current = 'calm'
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stormy, snowy, rainy, hot, cold, windy])

  // Music starting / stopping.
  const wasPlaying = useRef(world.playing)
  useEffect(() => {
    if (world.playing && !wasPlaying.current && Math.random() < 0.5) remark(t('pet.lines.vibe'), 90_000)
    if (!world.playing && wasPlaying.current && moodRef.current !== 'sleep' && Math.random() < 0.4) remark(t('pet.lines.musicStop'), 90_000)
    wasPlaying.current = world.playing
  }, [world.playing, remark, t])

  // Late at night, once: a sleepy nudge.
  useEffect(() => {
    if (!aware || hr < 0 || hr >= 4 || moodRef.current === 'sleep') return
    if (hr >= 1 && Math.random() < 0.5) remark(t('pet.lines.lateNight', { name }), 3 * 60 * 60_000)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hr])

  // Eyes follow your cursor while it's resting.
  useEffect(() => {
    let raf = 0
    const onMove = (e: globalThis.MouseEvent) => {
      if (raf) return
      raf = requestAnimationFrame(() => {
        raf = 0
        const cx = pos.current.x + PET_SIZE / 2
        const dx = e.clientX - cx
        const g = Math.abs(dx) < 30 || Math.abs(dx) > 700 ? 0 : Math.sign(dx) * (Math.abs(dx) > 200 ? 1 : 0.5)
        setGaze((cur) => (cur === g ? cur : g))
      })
    }
    window.addEventListener('mousemove', onMove, { passive: true })
    return () => {
      window.removeEventListener('mousemove', onMove)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [])

  // Petting: wiggle the cursor back and forth over it.
  const pet = useRef({ dir: 0, x: 0, flips: 0, at: 0, cool: 0 })
  const onHoverMove = (e: { clientX: number }) => {
    if (grab.current) return
    const p = pet.current
    const now2 = performance.now()
    const d = Math.sign(e.clientX - p.x)
    if (d && p.dir && d !== p.dir) {
      p.flips = now2 - p.at < 500 ? p.flips + 1 : 1
      p.at = now2
      if (p.flips >= 4 && now2 > p.cool && moodRef.current !== 'sleep') {
        p.flips = 0
        p.cool = now2 + 3000
        setBlush(true)
        window.setTimeout(() => setBlush(false), 2200)
        cheer()
        saveBrain({ affection: Math.min(100, brainRef.current.affection + 1) })
        if (Math.random() < 0.4) say(t('pet.lines.petted', { name }))
      }
    }
    if (d) p.dir = d
    p.x = e.clientX
  }

  // Two pebbles meeting say hi.
  useEffect(() => {
    const id = window.setInterval(() => {
      if (phase.current !== 'ground' || moodRef.current !== 'idle') return
      const me = pos.current
      const other = (useCanvasStore.getState().widgets as Widget[]).find(
        (w) => w.type === 'pet' && w.id !== widget.id && (w as PetWidget).petName && Math.abs(w.x - me.x) < 80 && Math.abs(w.y - me.y) < 24,
      )
      if (!other || Math.random() > 0.35) return
      setFacing(other.x > me.x ? 1 : -1)
      burst('wave')
      cheer()
      remark(t('pet.lines.friend', { name: (other as PetWidget).petName }), 120_000)
    }, 5000)
    return () => window.clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [widget.id])

  // Little moments that just happen: a sneeze in the cold, catching a
  // snowflake, a lightning startle, the hiccups, boredom when you're away a bit.
  const cond = useRef({ cold: false, snowy: false, stormy: false })
  cond.current = { cold: gearOn && cold, snowy: gearOn && snowy, stormy: gearOn && stormy }
  useEffect(() => {
    const id = window.setInterval(() => {
      if (phase.current !== 'ground' || moodRef.current !== 'idle' || usePebbleWorld.getState().focus) return
      const c = cond.current
      const r = Math.random()
      if (c.stormy && r < 0.18) {
        burst('flash')
        setStartledUntil(Date.now() + 1400)
        wobble(-2.2)
        kick()
      } else if (c.snowy && r < 0.2) {
        setLookUp(true)
        planHop(0, -380, 1, 0.05)
        kick()
        window.setTimeout(() => {
          setLookUp(false)
          burst('sparkles')
        }, 900)
      } else if (c.cold && r < 0.05) {
        say(t('pet.lines.achoo'))
        wobble(2.8)
        tilt.current.v += 260
        kick()
      } else if (r < 0.006) {
        // the hiccups: three little jolts
        ;[0, 1, 2].forEach((i) =>
          window.setTimeout(() => {
            if (phase.current !== 'ground') return
            planHop(0, -240, 0.6, 0.02)
            kick()
            if (i === 0) say(t('pet.lines.hic'))
          }, i * 900),
        )
      }
    }, 7000)
    return () => window.clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Bored: you're at the PC but haven't touched it for a couple of minutes.
  useEffect(() => {
    if (!aware) return
    const id = window.setInterval(async () => {
      if (moodRef.current !== 'idle' || !isTauri()) return
      const idle = await getIdleMs().catch(() => 0)
      if (idle > 150_000 && idle < AWAY_MS && Math.random() < 0.25) {
        setGaze(-1)
        window.setTimeout(() => setGaze(1), 900)
        window.setTimeout(() => setGaze(0), 1800)
        remark(t('pet.lines.bored', { name }), 10 * 60_000)
      }
    }, 30_000)
    return () => window.clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aware])

  // Special days and moments, once each (remembered in its brain).
  useEffect(() => {
    const date = todayKey(now)
    const had = brainRef.current.specials ?? []
    const dow = now.getDay()
    const moments: [string, string, FxBurst][] = []
    if (birthday) moments.push(['birthday', 'pet.lines.birthday', 'cake'])
    if (month === 1 && day === 14) moments.push(['valentine', 'pet.lines.valentine', 'loveRain'])
    if (halloween) moments.push(['halloween', 'pet.lines.halloween', 'sparkles'])
    if (month === 0 && day === 1) moments.push(['newyear', 'pet.lines.newYear', 'sparkles'])
    if (month === 11 && day === 25) moments.push(['christmas', 'pet.lines.christmas', 'sparkles'])
    if (dow === 5 && hr >= 17) moments.push(['weekend', 'pet.lines.weekend', 'confetti'])
    if (dow === 1 && hr >= 6 && hr < 11) moments.push(['monday', 'pet.lines.monday', 'drop'])
    if (hr === 0 && now.getMinutes() < 10) moments.push(['newday', 'pet.lines.newDay', 'sparkles'])
    const todo = moments.find(([k]) => !had.includes(`${k}:${date}`))
    if (!todo) return
    const [k, line, fx] = todo
    saveBrain({ specials: [...had.slice(-12), `${k}:${date}`] })
    const id = window.setTimeout(() => {
      burst(fx)
      if (fx === 'confetti' || fx === 'cake') cheer(fx === 'cake')
      say(t(line, { name }))
    }, 2400)
    return () => window.clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hr, day])

  // A happy little hop straight up, with hearts.
  const wake = () => {
    if (phase.current !== 'ground') return
    walkTo.current = null
    setMood('happy')
    setHearts((n) => n + 1)
    planHop(0, -560, 1.6, 0.06)
    kick()
    window.setTimeout(() => moodRef.current === 'happy' && setMood('idle'), 1300)
  }

  const onPet = () => {
    if (moodRef.current === 'sleep') {
      say(t('pet.lines.wokeUp'))
      setMood('idle')
      wake()
      return
    }
    if (phase.current !== 'ground' || hop.current) return
    wake()
    saveBrain({ affection: Math.min(100, brainRef.current.affection + 2) })
    if (Math.random() < 0.45) say(t(pick(['pet.lines.yay', 'pet.lines.hehe', 'pet.lines.again']), { name }))
  }

  // ── Grab, drag and throw ──────────────────────────────────────────────
  const clickTimer = useRef<number | null>(null)
  const grab = useRef<{ ox: number; oy: number; sx: number; sy: number; moved: boolean } | null>(null)

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    // The settings popover lives inside the pebble's element; a press there
    // must reach its buttons, not start a grab (pointer capture would
    // swallow it).
    if ((e.target as HTMLElement).closest('[data-popover]')) return
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    grab.current = {
      ox: e.clientX - pos.current.x,
      oy: e.clientY - pos.current.y,
      sx: e.clientX,
      sy: e.clientY,
      moved: false,
    }
  }

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const g = grab.current
    if (!g) return
    if (!g.moved) {
      if (Math.hypot(e.clientX - g.sx, e.clientY - g.sy) < 5) return
      g.moved = true
      // Picked up: the whole window takes the pointer so the drag can go
      // anywhere, not just over the pebble's own hit box.
      setForceInteractive(true).catch(() => {})
      phase.current = 'drag'
      walkTo.current = null
      hop.current = null
      support.current = null
      vel.current = { x: 0, y: 0 }
      setSelected(null)
      setMood('held')
      wobble(0.9) // a little stretch as it's lifted
      if (Math.random() < 0.3) say(t('pet.lines.held'))
      kick()
    }
    dragTarget.current = { x: e.clientX - g.ox, y: e.clientY - g.oy }
    // shaking it back and forth makes it dizzy
    const sh = shake.current
    const d = Math.sign(e.clientX - sh.x)
    if (Math.abs(e.clientX - sh.x) > 6) {
      if (d && sh.dir && d !== sh.dir) {
        const t2 = performance.now()
        sh.flips = t2 - sh.at < 350 ? sh.flips + 1 : 1
        sh.at = t2
      }
      sh.dir = d
      sh.x = e.clientX
    }
  }

  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const g = grab.current
    grab.current = null
    if (!g) return
    e.currentTarget.releasePointerCapture?.(e.pointerId)
    if (!g.moved) {
      // Wait a beat so a double-click can open the settings instead.
      if (clickTimer.current) {
        window.clearTimeout(clickTimer.current)
        clickTimer.current = null
        walkTo.current = null
        setSelected(selectedRef.current ? null : widget.id)
        return
      }
      clickTimer.current = window.setTimeout(() => {
        clickTimer.current = null
        onPet()
      }, 240)
      return
    }
    setForceInteractive(false).catch(() => {})
    dragTarget.current = null
    // Throw with the spring's own velocity: smooth, never a jittery delta.
    const v = vel.current
    const sp = Math.hypot(v.x, v.y)
    if (sp > MAX_THROW) {
      v.x = (v.x / sp) * MAX_THROW
      v.y = (v.y / sp) * MAX_THROW
    }
    tilt.current.v = clamp(v.x * 0.35, -900, 900)
    phase.current = 'air'
    soft.current = false
    setMood('air')
    if (Math.abs(v.x) > 30) setFacing(v.x > 0 ? 1 : -1)
    // a hard throw or a good shake: it lands dizzy
    if (sp > 2300 || shake.current.flips >= 6) dizzyNext.current = true
    shake.current = { dir: 0, x: 0, flips: 0, at: 0 }
    if (sp > 1400 && Math.random() < 0.6) say(t('pet.lines.wee'))
    kick()
  }

  // No right-click menu for the pebble; double-click opens its settings.
  const onContextMenu = (e: MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
  }

  // ── Look ─────────────────────────────────────────────────────────────
  const asleep = mood === 'sleep'
  const happy = mood === 'happy'
  const held = mood === 'held'
  const droopy = Date.now() < droopUntil && !world.sys?.charging
  const dizzy = Date.now() < dizzyUntil
  const startled = Date.now() < startledUntil
  const shownEyes: Eyes = asleep ? 'closed' : dizzy ? 'dizzy' : happy ? 'happy' : held || startled || (gearOn && stormy) ? 'wide' : lookUp ? 'open' : vibing && mood === 'idle' ? 'happy' : eyes
  const mouth: Mouth = asleep ? 'sleep' : happy ? 'open' : held || mood === 'air' || lookUp || startled || dizzy ? 'o' : droopy ? 'frown' : 'smile'
  // The face slides toward where it's heading, or toward your cursor.
  const look = mood === 'walk' || mood === 'air' || mood === 'crouch' ? facing * 0.8 : mood === 'idle' ? gaze * 0.7 : 0
  const breathing = (mood === 'idle' && !vibing) || asleep
  // Vibing to music: a bob on the beat and a little side-to-side sway.
  const bobbing = vibing && (mood === 'idle' || mood === 'walk')

  return (
    <>
      {/* soft contact shadow on whatever is underneath */}
      <motion.div
        className="pointer-events-none absolute left-0 top-0 rounded-[50%]"
        style={{
          x: shX,
          y: shY,
          scale: shS,
          opacity: shS,
          width: PET_SIZE * 0.66,
          height: 6,
          marginLeft: -PET_SIZE * 0.33,
          marginTop: -3,
          background: 'radial-gradient(closest-side, rgba(0,0,0,0.28), rgba(0,0,0,0))',
          zIndex: 4979,
        }}
      />
      {dust.map((d) => (
        <Dust key={d.id} x={d.x} y={d.y} />
      ))}

      <motion.div
        data-hit
        data-widget-id={widget.id}
        className="absolute left-0 top-0 select-none"
        style={{
          x: px,
          y: py,
          width: PET_SIZE,
          height: PET_SIZE,
          zIndex: 4981,
          cursor: held ? 'grabbing' : 'grab',
          touchAction: 'none',
        }}
        initial={{ opacity: 0, scale: 0.3 }}
        animate={{ opacity: widget.opacity ?? 1, scale: 1 }}
        transition={{ type: 'spring', stiffness: 420, damping: 18 }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onContextMenu={onContextMenu}
        onMouseMove={onHoverMove}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <AnimatePresence>
          {bubble && (
            <motion.div
              key={bubble}
              initial={{ opacity: 0, y: 6, scale: 0.8 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.92 }}
              transition={{ type: 'spring', stiffness: 420, damping: 26 }}
              style={{ originY: 1, background: 'rgba(255,255,255,0.97)', color: '#2E2A3A', border: '1.5px solid rgba(46,42,58,0.14)' }}
              className="pointer-events-none absolute bottom-full left-1/2 mb-2.5 w-max max-w-[180px] -translate-x-1/2 rounded-[12px] px-2.5 py-1.5 text-center text-[11.5px] font-semibold leading-snug"
            >
              {bubble}
              <span
                className="absolute left-1/2 top-full -translate-x-1/2"
                style={{ width: 0, height: 0, borderLeft: '6px solid transparent', borderRight: '6px solid transparent', borderTop: '6px solid rgba(255,255,255,0.96)' }}
              />
            </motion.div>
          )}
        </AnimatePresence>
        <AnimatePresence>{asleep && <motion.div key="z" exit={{ opacity: 0 }}><Zzz /></motion.div>}</AnimatePresence>
        <AnimatePresence>{hearts > 0 && happy && <Hearts key={hearts} />}</AnimatePresence>
        {[...new Set(loops)].map((k) => (
          <FxLoopLayer key={k} kind={k} />
        ))}
        {bursts.map((b) => (
          <FxBurstLayer key={b.id} kind={b.kind} />
        ))}

        {/* rotation spring */}
        <motion.div className="h-full w-full" style={{ rotate: rot, originY: 0.62 }}>
          {/* jelly squash & stretch, anchored at the base */}
          <motion.div className="h-full w-full" style={{ scaleX: sqX, scaleY: sqY, originY: 0.93 }}>
            {/* music: sway side to side */}
            <motion.div
              className="h-full w-full"
              style={{ originY: 0.93 }}
              animate={bobbing ? { rotate: [-5, 5, -5] } : { rotate: 0 }}
              transition={bobbing ? { duration: 1.1, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.3 }}
            >
              {/* breathing while resting, a bob on the beat while vibing; everything else is physics */}
              <motion.div
                className="h-full w-full"
                style={{ originY: 0.93 }}
                animate={
                  bobbing
                    ? { scaleY: [1, 0.9, 1.04, 1], scaleX: [1, 1.08, 0.97, 1], y: [0, 1, -2, 0] }
                    : breathing
                      ? { scaleY: [1, asleep ? 0.96 : droopy ? 0.97 : 1.02, 1], scaleX: [1, asleep ? 1.03 : 0.99, 1], y: 0 }
                      : { scaleY: 1, scaleX: 1, y: 0 }
                }
                transition={bobbing ? { duration: 0.55, repeat: Infinity, ease: 'easeInOut' } : breathing ? { duration: asleep || droopy ? 3.6 : 2.8, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.2 }}
              >
                <PetArt color={tint ?? (widget.accent || DEFAULT_PET_COLOR)} eyes={shownEyes} mouth={mouth} look={look} glow={widget.glow === true} gear={gear} blush={blush} />
              </motion.div>
            </motion.div>
          </motion.div>
        </motion.div>

        <AnimatePresence>{isSelected && <SettingsPopover widget={widget} />}</AnimatePresence>
      </motion.div>
    </>
  )
}
