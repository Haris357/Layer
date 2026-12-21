import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { cn } from '../../../lib/utils'

// A clock made of 24 little clocks (3 rows × 8). Each digit is a 2×3 block of
// dials whose two hands point up/right/down/left, so their strokes join into
// the digit; dials a digit doesn't use park both hands on the same diagonal.
// When the minute turns, all 48 hands run a short choreography and settle on
// the new time. Hands only ever turn clockwise, like real ones.

// Angles in degrees, 0 = 12 o'clock, clockwise.
type Cell = readonly [number, number]
const U = 0, R = 90, D = 180, L = 270
const X: Cell = [225, 225] // parked: both hands on the lower-left diagonal

// Each digit: [row][col] for rows top/middle/bottom, cols left/right.
const DIGITS: Record<string, readonly (readonly [Cell, Cell])[]> = {
  '0': [[[R, D], [L, D]], [[U, D], [U, D]], [[U, R], [U, L]]],
  '1': [[X, [D, D]], [X, [U, D]], [X, [U, U]]],
  '2': [[[R, R], [L, D]], [[R, D], [U, L]], [[U, R], [L, L]]],
  '3': [[[R, R], [L, D]], [[R, R], [U, D]], [[R, R], [U, L]]],
  '4': [[[D, D], [D, D]], [[U, R], [U, D]], [X, [U, U]]],
  '5': [[[R, D], [L, L]], [[U, R], [L, D]], [[R, R], [U, L]]],
  '6': [[[R, D], [L, L]], [[U, D], [L, D]], [[U, R], [U, L]]],
  '7': [[[R, R], [L, D]], [X, [U, D]], [X, [U, U]]],
  '8': [[[R, D], [L, D]], [[U, R], [U, L]], [[U, R], [U, L]]],
  '9': [[[R, D], [L, D]], [[U, R], [U, D]], [[R, R], [U, L]]],
  ' ': [[X, X], [X, X], [X, X]],
}

const COLS = 8
const ROWS = 3

/** The 24 target cells for a four-character time string like "1025" or " 945". */
export function layout(time: string): Cell[] {
  const out: Cell[] = new Array(COLS * ROWS)
  for (let d = 0; d < 4; d++) {
    const g = DIGITS[time[d] ?? ' '] ?? DIGITS[' ']!
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < 2; c++) out[r * COLS + d * 2 + c] = g[r]![c]!
  }
  return out
}

function timeString(now: Date, format: '12h' | '24h'): string {
  let h = now.getHours()
  if (format === '12h') h = h % 12 || 12
  const hh = format === '12h' && h < 10 ? ` ${h}` : String(h).padStart(2, '0')
  return hh + String(now.getMinutes()).padStart(2, '0')
}

/** Smallest clockwise turn from `from` (cumulative) to the direction `to`, plus whole extra turns. */
function cw(from: number, to: number, extra = 0) {
  const delta = (((to - from) % 360) + 360) % 360
  return from + delta + extra * 360
}

// The in-between shapes the hands pass through on a minute change.
type Move = 'spin' | 'lines' | 'diagonal' | 'ripple'
const MOVES: Move[] = ['spin', 'lines', 'diagonal', 'ripple']

function delayFor(move: Move, i: number) {
  const r = Math.floor(i / COLS), c = i % COLS
  if (move === 'ripple') return Math.hypot(c - (COLS - 1) / 2, (r - 1) * 1.4) * 0.09
  if (move === 'diagonal') return (c + r) * 0.05
  return c * 0.06
}

function useMinute(): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    let id = 0
    const tick = () => {
      setNow(new Date())
      const d = new Date()
      id = window.setTimeout(tick, (60 - d.getSeconds()) * 1000 - d.getMilliseconds() + 30)
    }
    const d = new Date()
    id = window.setTimeout(tick, (60 - d.getSeconds()) * 1000 - d.getMilliseconds() + 30)
    return () => window.clearTimeout(id)
  }, [])
  return now
}

export function ClockOfClocks({ format, card }: { format: '12h' | '24h'; card: boolean }) {
  const now = useMinute()
  const time = timeString(now, format)

  // Cumulative angles: [hourHand, minuteHand] per dial. Starting on the time
  // means no animation on first paint.
  const [angles, setAngles] = useState<number[][]>(() => layout(time).map((c) => [c[0], c[1]]))
  const [timing, setTiming] = useState<{ move: Move; dur: number } | null>(null)
  const anglesRef = useRef(angles)
  anglesRef.current = angles
  const first = useRef(true)

  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    const target = layout(time)
    const move = MOVES[Math.floor(Math.random() * MOVES.length)]!
    const timers: number[] = []
    const cur = anglesRef.current

    if (move === 'spin' || move === 'ripple') {
      // one flowing move: a full extra turn on the way to the new time
      setTiming({ move, dur: 2.2 })
      setAngles(cur.map((a, i) => [cw(a[0]!, target[i]![0], 1), cw(a[1]!, target[i]![1], 2)]))
    } else {
      // two steps: everything lines up into a pattern, holds, then settles
      const mid: Cell = move === 'lines' ? [R, L] : [45, 225]
      setTiming({ move, dur: 1.3 })
      const midAngles = cur.map((a) => [cw(a[0]!, mid[0]), cw(a[1]!, mid[1])])
      setAngles(midAngles)
      timers.push(
        window.setTimeout(() => {
          setTiming({ move, dur: 1.5 })
          setAngles(midAngles.map((a, i) => [cw(a[0]!, target[i]![0]), cw(a[1]!, target[i]![1], 1)]))
        }, 2000),
      )
    }
    return () => timers.forEach((t) => window.clearTimeout(t))
  }, [time])

  return (
    <div
      className={cn(
        'flex h-full w-full items-center justify-center overflow-hidden rounded-[16px] p-3',
        card && 'glass border border-[var(--border)]',
      )}
    >
      {/* fit the 8:3 grid inside whatever box the widget has */}
      <div className="flex h-full w-full items-center justify-center" style={{ containerType: 'size' }}>
      <div
        className="grid"
        style={{
          gridTemplateColumns: `repeat(${COLS}, 1fr)`,
          gap: '1.2cqw',
          width: `min(100cqw, calc(100cqh * ${COLS} / ${ROWS}))`,
          aspectRatio: `${COLS} / ${ROWS}`,
        }}
      >
        {angles.map((a, i) => (
          <svg key={i} viewBox="0 0 100 100" className="h-full w-full" style={{ overflow: 'visible' }}>
            {/* a soft recessed dial */}
            <circle cx="50" cy="50" r="47" fill="var(--fill-1)" />
            <circle cx="50" cy="50" r="47" fill="none" stroke="var(--border)" strokeWidth="1.2" />
            <path d="M8 50 A42 42 0 0 1 92 50" fill="none" stroke="var(--fill-2)" strokeWidth="3" opacity="0.6" />
            {[0, 1].map((h) => (
              <motion.line
                key={h}
                x1="50"
                y1="50"
                x2="50"
                y2="8"
                stroke="var(--text-primary)"
                strokeWidth="9"
                strokeLinecap="round"
                style={{ originX: '50px', originY: '50px' }}
                initial={false}
                animate={{ rotate: a[h] }}
                transition={
                  timing
                    ? { duration: timing.dur, ease: [0.45, 0, 0.2, 1], delay: delayFor(timing.move, i) }
                    : { duration: 0 }
                }
              />
            ))}
            <circle cx="50" cy="50" r="5" fill="var(--text-primary)" />
          </svg>
        ))}
      </div>
      </div>
    </div>
  )
}
