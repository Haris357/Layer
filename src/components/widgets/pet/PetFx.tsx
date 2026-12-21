import type { ReactNode } from 'react'
import { motion } from 'framer-motion'

// Particles and pop-up icons around a Desktop Pebble. Everything is drawn here
// in the same style as its outfits (base + shade + highlight, a fine outline in
// a darker shade of the same hue): no emoji or text glyphs, so it looks the
// same on every PC. Loops run while a state holds; bursts play once. Transform
// and opacity only, a handful of elements each.

export type FxLoop = 'notes' | 'snow' | 'rain' | 'sweat' | 'breath' | 'steam'
export type FxBurst = 'confetti' | 'bang' | 'paper' | 'bolt' | 'egg' | 'boxes' | 'sparkles' | 'trophy' | 'wave' | 'drop' | 'cake' | 'camera' | 'stars' | 'splash' | 'flash' | 'loveRain'

const S = 46 // the pebble box (px)
const ease = [0.22, 1, 0.36, 1] as const

/** A small SVG in its own coordinate box. */
const Svg = ({ w, h, vb, children }: { w: number; h: number; vb: string; children: ReactNode }) => (
  <svg width={w} height={h} viewBox={vb} style={{ overflow: 'visible', display: 'block' }}>
    {children}
  </svg>
)

// ── little drawings ──────────────────────────────────────────────────────
const Note = ({ c, beam }: { c: string; beam?: boolean }) =>
  beam ? (
    <Svg w={14} h={14} vb="0 0 14 14">
      <path d="M4 3 L12 1 L12 3.4 L4 5.4 Z" fill={c} />
      <path d="M4 4 L4 11 M12 2 L12 9.6" stroke={c} strokeWidth={1.4} />
      <ellipse cx={2.6} cy={11.2} rx={2.4} ry={1.8} fill={c} transform="rotate(-20 2.6 11.2)" />
      <ellipse cx={10.6} cy={9.8} rx={2.4} ry={1.8} fill={c} transform="rotate(-20 10.6 9.8)" />
      <circle cx={2} cy={10.6} r={0.6} fill="#fff" opacity={0.7} />
    </Svg>
  ) : (
    <Svg w={11} h={14} vb="0 0 11 14">
      <path d="M5 11 L5 1.5 C7 2.5 9.5 3.5 9 6.5" fill="none" stroke={c} strokeWidth={1.5} strokeLinecap="round" />
      <ellipse cx={3.4} cy={11.4} rx={2.8} ry={2.1} fill={c} transform="rotate(-20 3.4 11.4)" />
      <circle cx={2.7} cy={10.8} r={0.7} fill="#fff" opacity={0.7} />
    </Svg>
  )

const Flake = () => (
  <Svg w={9} h={9} vb="-5 -5 10 10">
    {[0, 60, 120].map((a) => (
      <g key={a} transform={`rotate(${a})`}>
        <path d="M0 -4.4 L0 4.4 M-1.2 -3.2 L0 -2.2 L1.2 -3.2 M-1.2 3.2 L0 2.2 L1.2 3.2" stroke="#fff" strokeWidth={0.9} strokeLinecap="round" fill="none" />
      </g>
    ))}
    <circle r={0.9} fill="#fff" />
  </Svg>
)

const Drop = ({ c = '#7CC4FF', w = 6, h = 9 }: { c?: string; w?: number; h?: number }) => (
  <Svg w={w} h={h} vb="0 0 6 9">
    <path d="M3 0.4 C4.6 3 5.6 4.6 5.6 6 C5.6 7.6 4.4 8.6 3 8.6 C1.6 8.6 0.4 7.6 0.4 6 C0.4 4.6 1.4 3 3 0.4 Z" fill={c} stroke="#3D8BD6" strokeWidth={0.6} />
    <path d="M1.8 5.4 C1.8 4.6 2.2 4 2.6 3.6" stroke="#fff" strokeWidth={0.8} strokeLinecap="round" opacity={0.8} fill="none" />
  </Svg>
)

const Puff = ({ c = 'rgba(255,255,255,0.85)' }: { c?: string }) => (
  <Svg w={14} h={10} vb="0 0 14 10">
    <circle cx={4} cy={6} r={3.6} fill={c} />
    <circle cx={8} cy={4.4} r={4.2} fill={c} />
    <circle cx={11} cy={6.4} r={2.8} fill={c} />
  </Svg>
)

const Heart = ({ c = '#FF6B9A' }: { c?: string }) => (
  <Svg w={12} h={11} vb="0 0 12 11">
    <path d="M6 10.4 C2 7.6 0.4 5.6 0.4 3.6 C0.4 1.8 1.8 0.6 3.4 0.6 C4.6 0.6 5.4 1.2 6 2.2 C6.6 1.2 7.4 0.6 8.6 0.6 C10.2 0.6 11.6 1.8 11.6 3.6 C11.6 5.6 10 7.6 6 10.4 Z" fill={c} stroke="#D6457A" strokeWidth={0.7} />
    <circle cx={3.4} cy={3.2} r={1} fill="#fff" opacity={0.6} />
  </Svg>
)

const Star4 = ({ c = '#FFD43B', s = 10 }: { c?: string; s?: number }) => (
  <Svg w={s} h={s} vb="-5 -5 10 10">
    <path d="M0 -5 Q0.6 -0.6 5 0 Q0.6 0.6 0 5 Q-0.6 0.6 -5 0 Q-0.6 -0.6 0 -5 Z" fill={c} />
  </Svg>
)

const Star5 = ({ c = '#FFD43B' }: { c?: string }) => (
  <Svg w={10} h={10} vb="-5 -5 10 10">
    <path d="M0 -4.6 L1.3 -1.5 L4.5 -1.4 L2 0.7 L2.9 4 L0 2.1 L-2.9 4 L-2 0.7 L-4.5 -1.4 L-1.3 -1.5 Z" fill={c} stroke="#D9A514" strokeWidth={0.6} strokeLinejoin="round" />
  </Svg>
)

/** The one-shot pop-up icons. */
const ICONS: Record<'bang' | 'paper' | 'bolt' | 'egg' | 'boxes' | 'trophy' | 'wave' | 'drop' | 'cake' | 'camera', ReactNode> = {
  bang: (
    <Svg w={18} h={20} vb="0 0 18 20">
      <path d="M9 1 C13.4 1 17 4.2 17 8.2 C17 12.2 13.4 15.4 9 15.4 L5.4 19 L6 14.8 C3 13.6 1 11.1 1 8.2 C1 4.2 4.6 1 9 1 Z" fill="#fff" stroke="#E0475A" strokeWidth={1.2} strokeLinejoin="round" />
      <path d="M9 4.4 L9 9.6" stroke="#FF5D6C" strokeWidth={2.4} strokeLinecap="round" />
      <circle cx={9} cy={12.4} r={1.3} fill="#FF5D6C" />
    </Svg>
  ),
  paper: (
    <Svg w={15} h={18} vb="0 0 15 18">
      <path d="M1 1.5 L9.5 1.5 L14 6 L14 16.5 L1 16.5 Z" fill="#fff" stroke="#8E86A3" strokeWidth={1} strokeLinejoin="round" />
      <path d="M9.5 1.5 L9.5 6 L14 6" fill="#E4E0EE" stroke="#8E86A3" strokeWidth={1} strokeLinejoin="round" />
      <path d="M3.5 8.5 L11.5 8.5 M3.5 11 L11.5 11 M3.5 13.5 L8.5 13.5" stroke="#B9B2CC" strokeWidth={1.1} strokeLinecap="round" />
    </Svg>
  ),
  bolt: (
    <Svg w={14} h={20} vb="0 0 14 20">
      <path d="M8.6 0.8 L1.4 11.2 L6.4 11.2 L5 19.2 L12.6 7.8 L7.6 7.8 Z" fill="#FFD43B" stroke="#D9A514" strokeWidth={1} strokeLinejoin="round" />
      <path d="M7.6 3.2 L4 9" stroke="#fff" strokeWidth={1} strokeLinecap="round" opacity={0.7} />
    </Svg>
  ),
  egg: (
    <Svg w={22} h={16} vb="0 0 22 16">
      <path d="M2 9 C0 4 6 0.6 11 1.6 C16 0.4 22 4 20 9 C19 13.6 13 15.6 9 14.6 C4.6 14.8 2.6 12.4 2 9 Z" fill="#fff" stroke="#D7D2E3" strokeWidth={1} />
      <circle cx={11} cy={8} r={4} fill="#FFB627" stroke="#E8941A" strokeWidth={0.8} />
      <circle cx={9.6} cy={6.6} r={1.2} fill="#fff" opacity={0.75} />
    </Svg>
  ),
  boxes: (
    <Svg w={22} h={20} vb="0 0 22 20">
      {[[1, 9, 10, 10], [11, 9, 10, 10], [6, 0.6, 10, 9]].map(([x, y, w, h], i) => (
        <g key={i}>
          <rect x={x} y={y} width={w} height={h} rx={1} fill="#D9A46A" stroke="#9C6B37" strokeWidth={0.9} />
          <rect x={x! + w! - 3} y={y} width={3} height={h} fill="#C48C52" />
          <path d={`M${x! + w! / 2 - 1.5} ${y} L${x! + w! / 2 - 1.5} ${y! + 3.4} M${x! + w! / 2 + 1.5} ${y} L${x! + w! / 2 + 1.5} ${y! + 3.4}`} stroke="#F2E2C8" strokeWidth={1.2} />
        </g>
      ))}
    </Svg>
  ),
  trophy: (
    <Svg w={20} h={21} vb="0 0 20 21">
      <path d="M5 2.6 C2 2.6 1 4.4 1.6 6.4 C2.2 8.4 4.2 9.4 6 9.4 M15 2.6 C18 2.6 19 4.4 18.4 6.4 C17.8 8.4 15.8 9.4 14 9.4" fill="none" stroke="#D9A514" strokeWidth={1.6} />
      <path d="M4.6 1.4 L15.4 1.4 L15 7 C14.6 10.6 12.4 12.4 10 12.4 C7.6 12.4 5.4 10.6 5 7 Z" fill="#FFD43B" stroke="#D9A514" strokeWidth={1} strokeLinejoin="round" />
      <path d="M12.4 1.4 L15.4 1.4 L15 7 C14.7 9.6 13.4 11.3 11.8 12 C12.8 9.8 12.8 5 12.4 1.4 Z" fill="#F0B91F" />
      <path d="M7 3 L7.2 6.6" stroke="#fff" strokeWidth={1.2} strokeLinecap="round" opacity={0.7} />
      <path d="M8.6 12.2 L8 15.6 L12 15.6 L11.4 12.2 Z" fill="#E8B82A" />
      <rect x={5.6} y={15.6} width={8.8} height={4} rx={1.2} fill="#7C5CFF" stroke="#5A3FD1" strokeWidth={0.8} />
    </Svg>
  ),
  wave: (
    <Svg w={18} h={20} vb="0 0 18 20">
      <path d="M5.4 18.6 C2.6 17 1.2 14 1.6 11.4 L3 8 C3.4 7 4.8 7.2 4.8 8.4 L4.6 10.6 L5.6 3 C5.8 1.6 7.8 1.8 7.6 3.2 L7.2 8.6 L8.4 1.8 C8.6 0.4 10.6 0.6 10.4 2 L9.6 8.6 L11.2 2.8 C11.6 1.4 13.4 1.8 13.2 3.2 L11.8 9.4 L13.6 5.2 C14.2 4 15.8 4.6 15.4 5.8 L13.4 12.6 C12.6 15.6 10.6 18.2 8 18.8 Z" fill="#FFD9B8" stroke="#D89A6E" strokeWidth={0.9} strokeLinejoin="round" />
      <path d="M0 4 Q1.4 2.4 2.6 3.6 M14.6 0.4 Q16.4 0.6 16.8 2.4" fill="none" stroke="#B9B2CC" strokeWidth={1} strokeLinecap="round" />
    </Svg>
  ),
  drop: <Drop w={11} h={16} />,
  cake: (
    <Svg w={20} h={22} vb="0 0 20 22">
      <path d="M10 1.4 C11.6 3.4 11.4 5 10 5.4 C8.6 5 8.4 3.4 10 1.4 Z" fill="#FF9A3D" />
      <rect x={9.2} y={5.4} width={1.6} height={4.4} rx={0.6} fill="#7C5CFF" />
      <rect x={2} y={9.8} width={16} height={11} rx={2} fill="#FFE1EA" stroke="#D6457A" strokeWidth={0.9} />
      <path d="M2 12.6 C4 15 5.4 12 7 14 C8.6 16 10 12.4 12 14.4 C13.6 16 15.6 12.6 18 14" fill="none" stroke="#FF8FAB" strokeWidth={2} strokeLinecap="round" />
      <rect x={2} y={17.4} width={16} height={1.6} fill="#F7B9CB" />
      {[5, 10, 15].map((x) => (
        <circle key={x} cx={x} cy={11.4} r={0.8} fill={x === 10 ? '#38D9A9' : '#FFD43B'} />
      ))}
    </Svg>
  ),
  camera: (
    <Svg w={22} h={18} vb="0 0 22 18">
      <path d="M2 5 L7 5 L8.6 2.4 L13.4 2.4 L15 5 L20 5 C20.6 5 21 5.4 21 6 L21 15 C21 15.6 20.6 16 20 16 L2 16 C1.4 16 1 15.6 1 15 L1 6 C1 5.4 1.4 5 2 5 Z" fill="#4A4458" stroke="#2E2A3A" strokeWidth={0.9} strokeLinejoin="round" />
      <circle cx={11} cy={10.4} r={4} fill="#2E2A3A" stroke="#B8B1CC" strokeWidth={1.2} />
      <circle cx={11} cy={10.4} r={2.2} fill="#7C5CFF" />
      <circle cx={10.2} cy={9.6} r={0.8} fill="#fff" opacity={0.8} />
      <rect x={16.4} y={6.6} width={2.6} height={1.6} rx={0.6} fill="#FFD43B" />
    </Svg>
  ),
}

// ── loops ─────────────────────────────────────────────────────────────────
export function FxLoopLayer({ kind }: { kind: FxLoop }) {
  if (kind === 'notes')
    return (
      <div className="pointer-events-none absolute inset-0">
        {['#7C5CFF', '#FF6B9A', '#38BDF8'].map((c, i) => (
          <motion.span
            key={i}
            className="absolute"
            style={{ left: S * 0.72, top: S * 0.08, filter: 'drop-shadow(0 1px 1px rgba(0,0,0,0.25))' }}
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 1, 1, 0], x: [0, 8 + i * 4, 14 + i * 2, 20 - i * 6], y: [0, -12, -24, -36], rotate: [-12, 8, -6, 10], scale: [0.5, 1, 1, 0.85] }}
            transition={{ duration: 2.2, repeat: Infinity, delay: i * 0.72, ease: 'easeOut', times: [0, 0.25, 0.7, 1] }}
          >
            <Note c={c} beam={i === 1} />
          </motion.span>
        ))}
      </div>
    )
  if (kind === 'snow')
    return (
      <div className="pointer-events-none absolute" style={{ left: -20, top: -32, width: S + 40, height: S + 32 }}>
        {Array.from({ length: 7 }, (_, i) => (
          <motion.span
            key={i}
            className="absolute"
            style={{ left: 4 + i * 12, top: 0 }}
            animate={{ y: [0, S + 28], x: [0, i % 2 ? 7 : -7, 0], rotate: [0, 180], opacity: [0, 1, 1, 0] }}
            transition={{ duration: 2.8 + (i % 3) * 0.5, repeat: Infinity, delay: (i * 0.41) % 2.8, ease: 'linear', times: [0, 0.15, 0.85, 1] }}
          >
            <Flake />
          </motion.span>
        ))}
      </div>
    )
  if (kind === 'rain')
    return (
      <div className="pointer-events-none absolute" style={{ left: -18, top: -30, width: S + 36, height: S + 30 }}>
        {Array.from({ length: 8 }, (_, i) => (
          <motion.span
            key={i}
            className="absolute rounded-full"
            style={{ left: 2 + i * 10.5, top: 0, width: 1.8, height: 9, background: 'linear-gradient(rgba(150,200,255,0), rgba(120,180,255,0.95))', transform: 'rotate(8deg)' }}
            animate={{ y: [0, S + 26], opacity: [0, 0.95, 0] }}
            transition={{ duration: 0.72, repeat: Infinity, delay: (i * 0.29) % 0.72, ease: 'linear' }}
          />
        ))}
      </div>
    )
  if (kind === 'sweat')
    return (
      <motion.span className="pointer-events-none absolute" style={{ left: S * 0.1, top: S * 0.16 }} animate={{ y: [0, 9, 14], opacity: [0, 1, 0], scale: [0.6, 1, 0.9] }} transition={{ duration: 1.4, repeat: Infinity, repeatDelay: 0.7, ease: 'easeIn' }}>
        <Drop />
      </motion.span>
    )
  if (kind === 'breath')
    return (
      <motion.span className="pointer-events-none absolute" style={{ left: S * 0.9, top: S * 0.48 }} animate={{ x: [0, 9, 16], y: [0, -3, -6], scale: [0.35, 1, 1.35], opacity: [0, 0.85, 0] }} transition={{ duration: 1.4, repeat: Infinity, repeatDelay: 1.8, ease: 'easeOut' }}>
        <Puff />
      </motion.span>
    )
  // steam (hot GPU)
  return (
    <div className="pointer-events-none absolute inset-x-0" style={{ top: -8 }}>
      {[0, 1, 2].map((i) => (
        <motion.span key={i} className="absolute" style={{ left: S * 0.26 + i * 8 }} animate={{ y: [0, -24], x: [0, i % 2 ? 3 : -3], scale: [0.4, 1.3], opacity: [0, 0.8, 0] }} transition={{ duration: 1.7, repeat: Infinity, delay: i * 0.55, ease: 'easeOut' }}>
          <Puff c="rgba(225,225,235,0.75)" />
        </motion.span>
      ))}
    </div>
  )
}

// ── bursts ────────────────────────────────────────────────────────────────
const CONFETTI = ['#FF6B6B', '#FFD43B', '#69DB7C', '#4DABF7', '#9775FA', '#F783AC']
function ConfettiPiece({ i }: { i: number }) {
  const c = CONFETTI[i % CONFETTI.length]!
  const shape = i % 4
  return shape === 0 ? (
    <span style={{ display: 'block', width: 5, height: 8, borderRadius: 1.5, background: c }} />
  ) : shape === 1 ? (
    <span style={{ display: 'block', width: 6, height: 6, borderRadius: 9, background: c }} />
  ) : shape === 2 ? (
    <Svg w={10} h={6} vb="0 0 10 6">
      <path d="M1 4 Q3 0.5 5 3 Q7 5.5 9 2" fill="none" stroke={c} strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  ) : (
    <Svg w={7} h={7} vb="0 0 7 7">
      <path d="M3.5 0.5 L6.5 6.5 L0.5 6.5 Z" fill={c} />
    </Svg>
  )
}

export function FxBurstLayer({ kind }: { kind: FxBurst }) {
  if (kind === 'confetti')
    return (
      <div className="pointer-events-none absolute" style={{ left: S / 2, top: S * 0.3 }}>
        {Array.from({ length: 16 }, (_, i) => {
          const a = (i / 16) * Math.PI * 2 + (i % 2 ? 0.2 : 0)
          const r = 30 + (i % 3) * 11
          return (
            <motion.span
              key={i}
              className="absolute"
              style={{ marginLeft: -3 }}
              initial={{ x: 0, y: 0, rotate: 0, opacity: 1, scale: 0.4 }}
              animate={{ x: Math.cos(a) * r, y: [0, Math.sin(a) * r - 20, Math.sin(a) * r + 28], rotate: (i % 2 ? 1 : -1) * (300 + i * 30), opacity: [1, 1, 0], scale: [0.4, 1, 0.9] }}
              transition={{ duration: 1.5, ease: 'easeOut', times: [0, 0.38, 1] }}
            >
              <ConfettiPiece i={i} />
            </motion.span>
          )
        })}
      </div>
    )
  if (kind === 'sparkles')
    return (
      <div className="pointer-events-none absolute" style={{ left: S / 2, top: S * 0.3 }}>
        {Array.from({ length: 8 }, (_, i) => {
          const a = (i / 8) * Math.PI * 2
          return (
            <motion.span key={i} className="absolute" style={{ marginLeft: -5, marginTop: -5 }} initial={{ x: 0, y: 0, scale: 0, opacity: 0 }} animate={{ x: Math.cos(a) * 30, y: Math.sin(a) * 30, scale: [0, 1.2, 0], opacity: [0, 1, 0], rotate: 90 }} transition={{ duration: 1.1, ease, delay: (i % 2) * 0.08 }}>
              <Star4 c={i % 2 ? '#FFD43B' : '#fff'} s={i % 2 ? 10 : 7} />
            </motion.span>
          )
        })}
      </div>
    )
  if (kind === 'stars')
    // dizzy: little stars circling its head
    return (
      <motion.div className="pointer-events-none absolute" style={{ left: S / 2, top: S * 0.06, width: 0, height: 0 }} animate={{ rotate: 720 }} transition={{ duration: 1.8, ease: 'linear' }}>
        {[0, 1, 2].map((i) => (
          <motion.span key={i} className="absolute" style={{ left: Math.cos((i * 2 * Math.PI) / 3) * 18 - 5, top: Math.sin((i * 2 * Math.PI) / 3) * 6 - 5 }} animate={{ opacity: [0, 1, 1, 0], rotate: -720 }} transition={{ duration: 1.8, times: [0, 0.1, 0.8, 1], ease: 'linear' }}>
            <Star5 />
          </motion.span>
        ))}
      </motion.div>
    )
  if (kind === 'splash')
    return (
      <div className="pointer-events-none absolute" style={{ left: S / 2, top: S * 0.9 }}>
        <motion.span className="absolute rounded-[50%]" style={{ width: 30, height: 6, marginLeft: -15, marginTop: -3, border: '1.5px solid rgba(124,196,255,0.9)' }} initial={{ scale: 0.3, opacity: 1 }} animate={{ scale: 1.4, opacity: 0 }} transition={{ duration: 0.6, ease: 'easeOut' }} />
        {[-1, -0.5, 0.5, 1].map((d, i) => (
          <motion.span key={i} className="absolute" style={{ marginLeft: -2 }} initial={{ x: 0, y: 0, opacity: 1, scale: 0.6 }} animate={{ x: d * 18, y: [0, -13 - (1 - Math.abs(d)) * 6, 3], opacity: [1, 1, 0], scale: [0.6, 0.9, 0.7] }} transition={{ duration: 0.6, ease: 'easeOut' }}>
            <Drop w={4} h={6} />
          </motion.span>
        ))}
      </div>
    )
  if (kind === 'flash')
    return <motion.div className="pointer-events-none absolute rounded-full" style={{ inset: -30, background: 'radial-gradient(circle, rgba(255,250,220,0.95), rgba(255,250,220,0) 70%)' }} initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 0.2, 0.8, 0] }} transition={{ duration: 0.6 }} />
  if (kind === 'loveRain')
    return (
      <div className="pointer-events-none absolute" style={{ left: -24, top: -36, width: S + 48 }}>
        {Array.from({ length: 8 }, (_, i) => (
          <motion.span key={i} className="absolute" style={{ left: i * 12 }} initial={{ y: 0, opacity: 0 }} animate={{ y: [0, 64], opacity: [0, 1, 0], rotate: [-18, 18], scale: [0.6, 1, 0.8] }} transition={{ duration: 1.6, delay: i * 0.08, ease: 'easeIn' }}>
            <Heart c={i % 3 === 1 ? '#FF8FAB' : '#FF6B9A'} />
          </motion.span>
        ))}
      </div>
    )
  // pop-up icons: a little spring up, a hold, a float away (paper flies in)
  const fly = kind === 'paper'
  return (
    <motion.span
      className="pointer-events-none absolute"
      style={{ left: S * 0.56, top: -20, filter: 'drop-shadow(0 2px 2px rgba(0,0,0,0.22))' }}
      initial={fly ? { x: -60, y: -40, rotate: -40, opacity: 0, scale: 0.6 } : { y: 8, scale: 0.2, opacity: 0 }}
      animate={
        fly
          ? { x: [-60, -10, 0], y: [-40, -6, 12], rotate: [-40, 12, 0], opacity: [0, 1, 0], scale: [0.6, 1, 0.5] }
          : { y: [8, -6, -9, -16], scale: [0.2, 1.22, 1, 0.92], opacity: [0, 1, 1, 0], rotate: kind === 'wave' ? [0, 18, -12, 18, 0] : kind === 'bang' ? [0, -6, 4, 0] : 0 }
      }
      transition={{ duration: fly ? 0.9 : 1.7, ease, times: fly ? [0, 0.7, 1] : [0, 0.2, 0.75, 1] }}
    >
      {ICONS[kind]}
    </motion.span>
  )
}
