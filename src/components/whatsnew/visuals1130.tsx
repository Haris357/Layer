import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Bug, Keyboard, Info, MonitorPlay, MousePointer2, Palette, SlidersHorizontal, LayoutDashboard, Pin } from 'lucide-react'
import { PetArt } from '../widgets/pet/PetArt'
import { NO_GEAR, type Gear } from '../widgets/pet/PetGear'

// Looping mockups for the 1.13 "what's new" tour (same style as visuals1121).
const chip = 'rounded-[10px] border border-[var(--border)] bg-[var(--surface)] shadow-md'
const ease = [0.32, 0.72, 0, 1] as const
const WALL = 'linear-gradient(135deg,#4f6bff,#b66bff 55%,#ff8f6b)'

function useTick(n: number, ms: number) {
  const [i, setI] = useState(0)
  useEffect(() => {
    const id = window.setInterval(() => setI((x) => (x + 1) % n), ms)
    return () => window.clearInterval(id)
  }, [n, ms])
  return i
}

// ── Liquid Glass: a widget turns from solid to frosted glass ──────────────
export function GlassVisual() {
  const glass = useTick(2, 2400) === 1
  return (
    <div className="relative flex h-full items-center justify-center overflow-hidden rounded-[14px]" style={{ background: WALL }}>
      <div className="absolute left-[18%] top-[22%] h-16 w-16 rounded-full bg-white/70" />
      <div className="absolute bottom-[16%] right-[22%] h-20 w-20 rounded-full bg-[#ffd36b]" />
      <div className="relative h-[104px] w-[200px] overflow-hidden rounded-[16px] border border-white/30">
        {/* the blurred wallpaper behind the pane */}
        <motion.div className="absolute -inset-6" style={{ background: WALL, filter: 'blur(14px) saturate(1.6)' }} animate={{ opacity: glass ? 1 : 0 }} transition={{ duration: 0.7, ease }} />
        <motion.div
          className="absolute inset-0"
          animate={{ backgroundColor: glass ? 'rgba(20,20,28,0.28)' : 'rgba(23,23,27,0.94)', boxShadow: glass ? 'inset 0 1px 0 rgba(255,255,255,0.55)' : 'inset 0 1px 0 rgba(255,255,255,0)' }}
          transition={{ duration: 0.7, ease }}
        />
        <div className="relative flex h-full flex-col justify-center px-5 text-white">
          <span className="text-[30px] font-bold leading-none tracking-[-1px]">12:45</span>
          <span className="mt-1 text-[11px] opacity-70">Monday, 21 December</span>
        </div>
      </div>
    </div>
  )
}

// ── Pebbles: outfits change with what's happening ─────────────────────────
const LOOKS: Partial<Gear>[] = [
  { headphones: true },
  { hand: 'umbrella' },
  { head: 'santa', scarf: true },
  { face: 'sunglasses' },
  { hand: 'coffee', head: 'beanie' },
]
export function PebblesGearVisual() {
  const i = useTick(LOOKS.length, 1700)
  return (
    <div className="flex h-full items-center justify-center">
      <motion.div className="h-[120px] w-[120px]" animate={{ y: [0, -6, 0] }} transition={{ duration: 1.7, repeat: Infinity, ease: 'easeInOut' }}>
        <PetArt gear={{ ...NO_GEAR, ...LOOKS[i] }} eyes={i === 3 ? 'happy' : 'open'} blush={i === 2} />
      </motion.div>
    </div>
  )
}

// ── Settings in the hub: sections unfold, the page changes ────────────────
const SECTIONS = [SlidersHorizontal, Palette, MousePointer2, LayoutDashboard, MonitorPlay, Keyboard, Info]
export function SettingsHubVisual() {
  const i = useTick(SECTIONS.length, 1100)
  return (
    <div className="flex h-full items-center justify-center">
      <div className={`flex h-[130px] w-[260px] overflow-hidden ${chip}`}>
        <div className="flex w-[70px] flex-col gap-1 border-r border-[var(--border)] p-2">
          {SECTIONS.map((I, k) => (
            <span key={k} className="relative flex h-3.5 items-center gap-1.5 pl-2 text-[var(--text-secondary)]">
              {k === i && <motion.span layoutId="v113-sec" className="absolute left-0 h-2.5 w-[2px] rounded-full bg-[var(--accent)]" />}
              <I size={9} />
              <span className="h-[3px] flex-1 rounded-full bg-[var(--fill-3)]" />
            </span>
          ))}
        </div>
        <div className="flex flex-1 justify-center p-3">
          <AnimatePresence mode="wait">
            <motion.div key={i} className="flex w-full max-w-[150px] flex-col gap-1.5" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.25, ease }}>
              <span className="h-2.5 w-16 rounded-full bg-[var(--text-primary)] opacity-80" />
              <span className="h-1.5 w-24 rounded-full bg-[var(--fill-3)]" />
              {[0, 1].map((r) => (
                <span key={r} className="mt-1 flex items-center justify-between rounded-[6px] border border-[var(--border)] bg-[var(--fill-1)] px-2 py-1.5">
                  <span className="h-1.5 w-12 rounded-full bg-[var(--fill-3)]" />
                  <span className={`h-2.5 w-5 rounded-full ${(r + i) % 2 ? 'bg-[var(--accent)]' : 'bg-[var(--fill-3)]'}`} />
                </span>
              ))}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  )
}

// ── Clock of clocks: a row of dials spins and lands ───────────────────────
export function ClockGridVisual() {
  const step = useTick(2, 2600)
  // two states: every hand parked, then a "12" shape
  const shapes: [number, number][][] = [
    Array.from({ length: 12 }, () => [225, 225] as [number, number]),
    [[225, 225], [180, 180], [90, 90], [270, 180], [225, 225], [0, 180], [90, 180], [0, 270], [225, 225], [0, 0], [0, 90], [270, 270]],
  ]
  const cells = shapes[step]!
  return (
    <div className="flex h-full items-center justify-center">
      <div className={`grid grid-cols-4 gap-1.5 p-3 ${chip}`}>
        {cells.map((c, k) => (
          <svg key={k} viewBox="0 0 100 100" width="34" height="34">
            <circle cx="50" cy="50" r="47" fill="var(--fill-1)" stroke="var(--border)" strokeWidth="1.5" />
            {c.map((a, h) => (
              <motion.line
                key={h}
                x1="50" y1="50" x2="50" y2="8"
                stroke="var(--text-primary)" strokeWidth="10" strokeLinecap="round"
                style={{ originX: '50px', originY: '50px' }}
                animate={{ rotate: a + step * 360 + h * 360 }}
                transition={{ duration: 1.6, ease: [0.45, 0, 0.2, 1], delay: (k % 4) * 0.08 }}
              />
            ))}
          </svg>
        ))}
      </div>
    </div>
  )
}

// ── Translucent taskbar: the bar fades from solid to clear ────────────────
export function TaskbarVisual() {
  const clear = useTick(2, 2200) === 1
  return (
    <div className="relative flex h-full items-end justify-center overflow-hidden rounded-[14px]" style={{ background: WALL }}>
      <motion.div
        className="flex h-9 w-full items-center justify-center gap-2"
        animate={{ backgroundColor: clear ? 'rgba(255,255,255,0.08)' : 'rgba(30,30,36,0.96)' }}
        transition={{ duration: 0.8, ease }}
      >
        {['#3b82f6', '#f59e0b', '#10b981', '#ef4444', '#a855f7'].map((c) => (
          <span key={c} className="h-5 w-5 rounded-[5px]" style={{ background: c }} />
        ))}
      </motion.div>
    </div>
  )
}

// ── Peek toggle: a press pins the widgets above an app ────────────────────
export function PeekVisual() {
  const on = useTick(2, 2000) === 1
  return (
    <div className="relative flex h-full items-center justify-center">
      <div className={`absolute h-[66px] w-[110px] ${chip}`} style={{ left: 'calc(50% - 90px)', top: 'calc(50% - 40px)', zIndex: on ? 3 : 1 }}>
        <div className="p-2 text-[18px] font-bold text-[var(--text-primary)]">12:45</div>
      </div>
      <div className="absolute h-[90px] w-[150px] rounded-[10px] border border-[var(--border)] bg-[var(--fill-3)] shadow-xl" style={{ left: 'calc(50% - 40px)', top: 'calc(50% - 50px)', zIndex: 2 }} />
      <motion.div className={`absolute bottom-3 flex items-center gap-1.5 px-2 py-1 text-[10px] font-semibold text-[var(--text-primary)] ${chip}`} animate={{ scale: on ? [1, 0.92, 1] : 1 }} transition={{ duration: 0.3 }}>
        <Pin size={11} /> Ctrl + Shift + `
      </motion.div>
    </div>
  )
}

// ── And more: fixes ───────────────────────────────────────────────────────
export function More113Visual() {
  return (
    <div className="flex h-full items-center justify-center gap-2.5">
      {[Bug, Keyboard, MonitorPlay].map((I, i) => (
        <motion.span
          key={i}
          className={`flex h-12 w-12 items-center justify-center text-[var(--text-primary)] ${chip}`}
          animate={{ y: [0, -8, 0] }}
          transition={{ duration: 0.6, delay: i * 0.15, repeat: Infinity, repeatDelay: 1.2, ease: 'easeInOut' }}
        >
          <I size={20} strokeWidth={1.7} />
        </motion.span>
      ))}
    </div>
  )
}
