import { AnimatePresence, motion } from 'framer-motion'

// Outfits and props for Desktop Pebbles, drawn in the pebble's own 100×100
// space inside its SVG, so they squash, stretch and spin with the body.
//
// Style rules, so every piece belongs to the same world:
//  - three tones per material: base, shade (lower/right, away from the light
//    at upper left) and a light highlight;
//  - a fine outline in a darker shade of the same hue, never black;
//  - rounded joins, a little texture (knit ribs, fluff, pleats) where it reads;
//  - secondary motion on loose parts (pom-poms, tails, tassels) so they trail
//    the body instead of moving rigidly with it.
// The pebble's top slopes up to the right, so headwear is tilted to sit on it.

export type HeadGear = 'beanie' | 'santa' | 'party' | 'nightcap' | 'headband' | 'pumpkin' | null
export type FaceGear = 'sunglasses' | 'glasses' | null
export type HandGear = 'umbrella' | 'coffee' | 'magnifier' | 'crayon' | 'lantern' | 'fan' | null
export interface Gear {
  head: HeadGear
  face: FaceGear
  hand: HandGear
  headphones: boolean
  scarf: boolean
  windy: boolean
}
export const NO_GEAR: Gear = { head: null, face: null, hand: null, headphones: false, scarf: false, windy: false }

// Equip: drops on with a little squash and settle. Unequip: lifts off.
const equip = {
  initial: { opacity: 0, y: -14, scaleY: 0.7, scaleX: 1.15 },
  animate: { opacity: 1, y: 0, scaleY: 1, scaleX: 1 },
  exit: { opacity: 0, y: -10, scale: 0.85, transition: { duration: 0.2, ease: [0.4, 0, 1, 1] } },
  transition: { type: 'spring', stiffness: 520, damping: 17, mass: 0.7 },
} as const
const fill = (o: string) => ({ transformBox: 'fill-box' as const, transformOrigin: o })
const W = 1.1 // outline width

/** A fluffy pom-pom: overlapping tufts, a shade and a highlight. Bounces. */
function Pom({ x, y, r, base, shade, delay = 0 }: { x: number; y: number; r: number; base: string; shade: string; delay?: number }) {
  const tufts = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2
    return [x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62] as const
  })
  return (
    <motion.g style={fill('50% 100%')} animate={{ y: [0, -1.6, 0.4, 0], scaleY: [1, 0.92, 1.04, 1] }} transition={{ duration: 1.4, repeat: Infinity, repeatDelay: 1.2, delay, ease: 'easeInOut' }}>
      {tufts.map(([tx, ty], i) => (
        <circle key={i} cx={tx} cy={ty} r={r * 0.52} fill={i > 2 && i < 6 ? shade : base} />
      ))}
      <circle cx={x} cy={y} r={r * 0.72} fill={base} />
      <circle cx={x - r * 0.3} cy={y - r * 0.32} r={r * 0.28} fill="#fff" opacity={0.55} />
    </motion.g>
  )
}

// ── Headwear ───────────────────────────────────────────────────────────────
function Beanie() {
  return (
    <g transform="rotate(-9 52 26)">
      {/* knit dome */}
      <path d="M19 30 C17 9 44 -1 60 1 C76 3 88 12 86 28 Z" fill="#E36A5C" stroke="#B9473B" strokeWidth={W} strokeLinejoin="round" />
      <path d="M64 3 C78 6 88 14 86 28 L70 28 C72 18 70 9 64 3 Z" fill="#C9564A" />
      {/* knit columns */}
      {[28, 38, 48, 58, 68, 78].map((x, i) => (
        <path key={i} d={`M${x} ${28} C${x - 1} ${20 - (i === 0 || i === 5 ? -4 : 0)} ${x + 1} ${10 + Math.abs(i - 2.5) * 2} ${x + 2} ${4 + Math.abs(i - 2.5) * 2.5}`} fill="none" stroke="#B9473B" strokeWidth={0.9} opacity={0.55} />
      ))}
      <path d="M30 10 C38 4 48 3 54 3" fill="none" stroke="#fff" strokeWidth={1.6} strokeLinecap="round" opacity={0.35} />
      {/* ribbed cuff */}
      <rect x={15} y={21} width={74} height={12} rx={6} fill="#F39486" stroke="#C9564A" strokeWidth={W} />
      <rect x={15} y={28} width={74} height={5} rx={2.5} fill="#E07B6D" />
      {Array.from({ length: 12 }, (_, i) => (
        <path key={i} d={`M${20 + i * 5.8} 23 L${20 + i * 5.8} 32`} stroke="#E07B6D" strokeWidth={1.1} strokeLinecap="round" />
      ))}
      <Pom x={53} y={-1} r={7} base="#FFF2EE" shade="#F2D6CF" />
    </g>
  )
}

/** The fluffy white trim used on the Santa hat and the nightcap. */
function Fluff({ x, w, y, color = '#FFFFFF', shade = '#E4E1EC' }: { x: number; w: number; y: number; color?: string; shade?: string }) {
  const n = Math.round(w / 6)
  const bumps = Array.from({ length: n + 1 }, (_, i) => x + (i * w) / n)
  return (
    <g>
      <rect x={x} y={y - 4} width={w} height={9} rx={4.5} fill={color} />
      {bumps.map((bx, i) => (
        <circle key={i} cx={bx} cy={y + (i % 2 ? 1.5 : -1)} r={4} fill={i % 3 === 2 ? shade : color} />
      ))}
      <rect x={x + 2} y={y + 1.5} width={w - 4} height={3} rx={1.5} fill={shade} opacity={0.7} />
    </g>
  )
}

function Santa() {
  return (
    <g transform="rotate(-9 52 26)">
      <motion.g style={fill('0% 100%')} animate={{ rotate: [0, 3, -1, 0] }} transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}>
        <path d="M18 27 C22 6 52 -9 80 -3 C94 0 100 10 97 21 C92 14 84 13 80 18 C78 22 82 26 84 27 Z" fill="#E2403B" stroke="#B02A27" strokeWidth={W} strokeLinejoin="round" />
        <path d="M80 -3 C94 0 100 10 97 21 C92 14 84 13 80 18 C82 10 82 3 80 -3 Z" fill="#C33330" />
        <path d="M30 12 C40 3 54 -2 64 -3" fill="none" stroke="#fff" strokeWidth={1.6} strokeLinecap="round" opacity={0.35} />
        <Pom x={97} y={22} r={6.5} base="#FFFFFF" shade="#E4E1EC" delay={0.3} />
      </motion.g>
      <Fluff x={14} w={76} y={27} />
    </g>
  )
}

function Nightcap() {
  return (
    <g transform="rotate(-9 52 26)">
      <defs>
        <clipPath id="pebble-nightcap">
          <path d="M18 27 C22 2 66 -8 96 13 C103 18 104 28 99 31 C90 21 80 21 84 27 Z" />
        </clipPath>
      </defs>
      <motion.g style={fill('0% 100%')} animate={{ rotate: [0, 2.5, 0] }} transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}>
        <path d="M18 27 C22 2 66 -8 96 13 C103 18 104 28 99 31 C90 21 80 21 84 27 Z" fill="#5C6FD6" stroke="#3D4BA6" strokeWidth={W} strokeLinejoin="round" />
        {/* soft stripes */}
        <g clipPath="url(#pebble-nightcap)">
          {[30, 46, 62, 78, 94].map((x) => (
            <path key={x} d={`M${x} -10 L${x - 14} 40`} stroke="#7B8BE6" strokeWidth={6} />
          ))}
          <path d="M60 -6 C82 0 98 12 100 28 L84 27 C84 16 74 6 60 -6 Z" fill="#3D4BA6" opacity={0.35} />
        </g>
        {[[34, 13], [56, 6], [74, 9]].map(([x, y], i) => (
          <path key={i} d={`M${x} ${y! - 2.2} L${x! + 0.7} ${y! - 0.6} L${x! + 2.2} ${y} L${x! + 0.7} ${y! + 0.6} L${x} ${y! + 2.2} L${x! - 0.7} ${y! + 0.6} L${x! - 2.2} ${y} L${x! - 0.7} ${y! - 0.6} Z`} fill="#FFF4C2" />
        ))}
        <Pom x={100} y={32} r={5.5} base="#FFF4C2" shade="#F0DC8A" delay={0.5} />
      </motion.g>
      <Fluff x={14} w={76} y={27} color="#EEF0FF" shade="#CDD3F5" />
    </g>
  )
}

function Party() {
  return (
    <g transform="rotate(12 56 22)">
      <defs>
        <clipPath id="pebble-party">
          <path d="M39 25 L56 -15 L72 23 Q56 29 39 25 Z" />
        </clipPath>
      </defs>
      <path d="M39 25 L56 -15 L72 23 Q56 29 39 25 Z" fill="#7C5CFF" stroke="#5A3FD1" strokeWidth={W} strokeLinejoin="round" />
      <g clipPath="url(#pebble-party)">
        <path d="M56 -15 L72 23 L60 26 Z" fill="#6646E8" />
        {[[47, 16, '#FFD43B'], [61, 10, '#FF6B9A'], [53, 3, '#38D9A9'], [64, 20, '#FFD43B'], [57, -6, '#FF6B9A']].map(([x, y, c], i) => (
          <circle key={i} cx={x as number} cy={y as number} r={2.3} fill={c as string} />
        ))}
        <path d="M45 18 L55 -8" stroke="#fff" strokeWidth={1.6} strokeLinecap="round" opacity={0.3} />
      </g>
      {/* frilly tassel */}
      <motion.g style={fill('50% 100%')} animate={{ rotate: [-8, 8, -8] }} transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}>
        {[-3, 0, 3].map((d, i) => (
          <path key={i} d={`M56 -15 L${56 + d * 1.8} -24`} stroke={['#FFD43B', '#FF6B9A', '#38D9A9'][i]} strokeWidth={2.4} strokeLinecap="round" />
        ))}
      </motion.g>
      <path d="M39 25 Q56 30 72 23" fill="none" stroke="#FFD43B" strokeWidth={2.2} strokeLinecap="round" />
    </g>
  )
}

function Headband() {
  return (
    <g>
      {/* terry sweatband following the brow */}
      <path d="M13 37 C25 21 58 13 87 22" fill="none" stroke="#C93849" strokeWidth={9} strokeLinecap="round" />
      <path d="M13 37 C25 21 58 13 87 22" fill="none" stroke="#FF5D6C" strokeWidth={7.4} strokeLinecap="round" />
      <path d="M14 34.5 C26 19.5 58 11.5 86 19.5" fill="none" stroke="#FF8D97" strokeWidth={1.6} strokeLinecap="round" />
      <path d="M15 38.5 C27 24 58 16.5 86 24.5" fill="none" stroke="#fff" strokeWidth={1.3} strokeLinecap="round" strokeDasharray="1.5 2.6" opacity={0.7} />
      {/* knot + flapping tails */}
      <circle cx={13} cy={37} r={3.6} fill="#E0475A" stroke="#C93849" strokeWidth={W} />
      <motion.g style={fill('100% 0%')} animate={{ rotate: [0, -14, 4, 0] }} transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}>
        <path d="M11 36 C6 33 2 33 -1 35 C2 36 5 38 9 39 Z" fill="#FF5D6C" stroke="#C93849" strokeWidth={0.9} strokeLinejoin="round" />
        <path d="M11 38 C7 41 4 45 3 48 C6 46 9 43 12 41 Z" fill="#E0475A" stroke="#C93849" strokeWidth={0.9} strokeLinejoin="round" />
      </motion.g>
    </g>
  )
}

function Pumpkin() {
  const lobes = [
    { cx: 36, rx: 10, fill: '#F07D22' },
    { cx: 68, rx: 10, fill: '#E06B12' },
    { cx: 44, rx: 11, fill: '#FF9A3D' },
    { cx: 60, rx: 11, fill: '#F2852A' },
    { cx: 52, rx: 12, fill: '#FFA54F' },
  ]
  return (
    <g transform="rotate(-9 52 22)">
      {lobes.map((l, i) => (
        <ellipse key={i} cx={l.cx} cy={20} rx={l.rx} ry={12.5} fill={l.fill} stroke="#C2570E" strokeWidth={W} />
      ))}
      <path d="M45 11 C47 8 50 7 52 7" fill="none" stroke="#fff" strokeWidth={1.6} strokeLinecap="round" opacity={0.45} />
      {/* stem, curly vine, leaf */}
      <path d="M50 9 C50 4 52 0 56 -2 L58 1 C55 3 54 6 54 9 Z" fill="#5E8C3A" stroke="#3F6624" strokeWidth={0.9} strokeLinejoin="round" />
      <path d="M57 1 C62 -1 64 3 61 5 C59 6 58 4 60 3" fill="none" stroke="#5E8C3A" strokeWidth={1.2} strokeLinecap="round" />
      <path d="M56 3 C61 -3 69 -3 71 1 C66 4 60 5 56 3 Z" fill="#79B04C" stroke="#4E8A30" strokeWidth={0.9} strokeLinejoin="round" />
      <path d="M58 2.5 C62 1 66 0.5 69 1" fill="none" stroke="#4E8A30" strokeWidth={0.7} />
    </g>
  )
}

// ── Neck & ears ────────────────────────────────────────────────────────────
function Scarf({ windy }: { windy: boolean }) {
  return (
    <g>
      {/* the wrap follows the body: front band, lower edge in shade */}
      <path d="M10 60 C30 71 70 71 91 58 L92 70 C71 83 30 83 11 72 Z" fill="#E36A5C" stroke="#B9473B" strokeWidth={W} strokeLinejoin="round" />
      <path d="M11 68 C30 78 70 78 92 66 L92 70 C71 83 30 83 11 72 Z" fill="#C9564A" />
      {/* two cream stripes */}
      <path d="M10.5 63.5 C30 74.5 70 74.5 91.5 61.5" fill="none" stroke="#FFE4D6" strokeWidth={1.8} />
      <path d="M11 67 C30 78 70 78 92 65" fill="none" stroke="#FFE4D6" strokeWidth={1.8} opacity={0.85} />
      <path d="M22 66 C36 72 54 72 66 69" fill="none" stroke="#fff" strokeWidth={1.2} strokeLinecap="round" opacity={0.3} />
      {/* knot */}
      <path d="M66 70 C70 66 78 66 81 71 C79 77 70 78 66 74 Z" fill="#D35E51" stroke="#B9473B" strokeWidth={W} strokeLinejoin="round" />
      {/* hanging tails: they lag behind the body, and flap in the wind */}
      <motion.g
        style={fill('20% 0%')}
        animate={windy ? { rotate: [10, -40, 4, -32, 10] } : { rotate: [0, 5, -2, 0] }}
        transition={windy ? { duration: 0.9, repeat: Infinity, ease: 'easeInOut' } : { duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
      >
        <path d="M68 73 L79 73 L78 97 L67 95 Z" fill="#E36A5C" stroke="#B9473B" strokeWidth={W} strokeLinejoin="round" />
        <path d="M68 80 L78.6 80.5 M68 86 L78.3 86.6" stroke="#FFE4D6" strokeWidth={1.6} />
        {[68.5, 71, 73.5, 76, 78].map((x, i) => (
          <path key={i} d={`M${x} ${96 - (i === 4 ? 1.5 : 0)} L${x + 0.4} ${100.5}`} stroke="#C9564A" strokeWidth={1.4} strokeLinecap="round" />
        ))}
      </motion.g>
      <motion.g
        style={fill('20% 0%')}
        animate={windy ? { rotate: [4, -28, 8, -22, 4] } : { rotate: [0, -3, 2, 0] }}
        transition={windy ? { duration: 1.05, repeat: Infinity, ease: 'easeInOut', delay: 0.12 } : { duration: 3.2, repeat: Infinity, ease: 'easeInOut', delay: 0.3 }}
      >
        <path d="M75 74 L84 75 L86 92 L77 93 Z" fill="#C9564A" stroke="#B9473B" strokeWidth={W} strokeLinejoin="round" />
        <path d="M76 81 L85 81.6" stroke="#FFE4D6" strokeWidth={1.4} opacity={0.85} />
      </motion.g>
    </g>
  )
}

function Headphones() {
  return (
    <g>
      {/* headband with a padded top */}
      <path d="M11 48 C7 6 95 1 93 46" fill="none" stroke="#2E2A3A" strokeWidth={6.2} strokeLinecap="round" />
      <path d="M11 48 C7 6 95 1 93 46" fill="none" stroke="#F1EEF9" strokeWidth={4.4} strokeLinecap="round" />
      <path d="M32 16.5 C44 12 62 11.4 74 14.6" fill="none" stroke="#C9C2DE" strokeWidth={4.4} strokeLinecap="round" />
      <path d="M33 15 C45 10.6 61 10 73 13" fill="none" stroke="#fff" strokeWidth={1.3} strokeLinecap="round" />
      {/* sliders */}
      <rect x={6.5} y={30} width={6} height={9} rx={2} fill="#B8B1CC" stroke="#2E2A3A" strokeWidth={0.9} />
      <rect x={90} y={28} width={6} height={9} rx={2} fill="#B8B1CC" stroke="#2E2A3A" strokeWidth={0.9} />
      {/* ear cups: shell, cushion, accent cap, glint */}
      {[[2, 37], [87, 35]].map(([x, y], i) => (
        <g key={i}>
          <rect x={x} y={y} width={15} height={24} rx={7} fill="#2E2A3A" />
          <rect x={x! + (i ? -1.5 : 9.5)} y={y! + 2} width={7} height={20} rx={3.5} fill="#4A4458" />
          <rect x={x! + 3} y={y! + 4} width={9} height={16} rx={4.5} fill="#7C5CFF" />
          <rect x={x! + 3} y={y! + 12} width={9} height={8} rx={4} fill="#6646E8" />
          <path d={`M${x! + 5} ${y! + 7} L${x! + 5} ${y! + 11}`} stroke="#fff" strokeWidth={1.4} strokeLinecap="round" opacity={0.6} />
        </g>
      ))}
    </g>
  )
}

// ── Held props ─────────────────────────────────────────────────────────────
function Umbrella() {
  const panels = ['#FFD43B', '#FF6B6B', '#FFD43B', '#FF6B6B']
  return (
    <g>
      {/* shaft and J handle held at the side */}
      <path d="M89 66 L72 -3" stroke="#5B4A3F" strokeWidth={2.4} strokeLinecap="round" />
      <path d="M89 66 C91 72 85 75 82 71" fill="none" stroke="#7A4A2C" strokeWidth={3} strokeLinecap="round" />
      <motion.g style={fill('50% 100%')} animate={{ rotate: [-3, 3, -3] }} transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}>
        <g transform="translate(8 0)">
        {/* four panels, each with its own shade toward the right */}
        {panels.map((c, i) => {
          const x0 = 22 + i * 21
          return <path key={i} d={`M${x0} 2 Q${x0 + 10.5} ${-4 - (i === 1 || i === 2 ? 2 : 0)} ${x0 + 21} 2 L64 -22 Z`} fill={c} stroke={i % 2 ? '#D6484A' : '#E0B42F'} strokeWidth={0.9} strokeLinejoin="round" />
        })}
        <path d="M64 -22 L85 2 Q95.5 -4 106 2 Z" fill="#000" opacity={0.08} />
        {/* scalloped hem */}
        {panels.map((_, i) => (
          <path key={i} d={`M${22 + i * 21} 2 Q${32.5 + i * 21} 6.5 ${43 + i * 21} 2`} fill="none" stroke={i % 2 ? '#D6484A' : '#E0B42F'} strokeWidth={1.1} />
        ))}
        <path d="M30 -2 C40 -12 52 -18 62 -20" fill="none" stroke="#fff" strokeWidth={1.6} strokeLinecap="round" opacity={0.45} />
        <path d="M64 -22 L64 -27" stroke="#5B4A3F" strokeWidth={2} strokeLinecap="round" />
        <circle cx={64} cy={-27.5} r={1.6} fill="#5B4A3F" />
        </g>
      </motion.g>
    </g>
  )
}

function Coffee() {
  return (
    <g>
      {[0, 1].map((i) => (
        <motion.path
          key={i}
          d={`M${80.5 + i * 5} 54 C${78 + i * 5} 51 ${83 + i * 5} 48 ${80.5 + i * 5} 44`}
          fill="none"
          stroke="#C9C2DE"
          strokeWidth={1.4}
          strokeLinecap="round"
          animate={{ opacity: [0, 0.9, 0], y: [2, -4, -9] }}
          transition={{ duration: 2.2, repeat: Infinity, delay: i * 1, ease: 'easeOut' }}
        />
      ))}
      {/* ceramic mug: body, shade, rim, coffee with a latte heart */}
      <path d="M76 58 L91 58 L90 73 C90 75 88 76 86 76 L81 76 C79 76 77 75 77 73 Z" fill="#FFFFFF" stroke="#8E86A3" strokeWidth={W} strokeLinejoin="round" />
      <path d="M86 58 L91 58 L90 73 C90 75 88 76 86 76 Z" fill="#E4E0EE" />
      <path d="M91 61 C97 61 97 70 90 70" fill="none" stroke="#8E86A3" strokeWidth={2.6} strokeLinecap="round" />
      <path d="M91 61 C97 61 97 70 90 70" fill="none" stroke="#fff" strokeWidth={1.2} strokeLinecap="round" />
      <ellipse cx={83.5} cy={58.5} rx={7.5} ry={2} fill="#8B5A3C" stroke="#8E86A3" strokeWidth={0.8} />
      <path d="M83.5 59.6 C82 58.4 82.6 57.4 83.5 58.1 C84.4 57.4 85 58.4 83.5 59.6 Z" fill="#F3DCC8" />
      <path d="M79 62 L79 71" stroke="#fff" strokeWidth={1.4} strokeLinecap="round" opacity={0.8} />
      <rect x={79} y={65} width={8} height={4} rx={2} fill="#FF8FAB" opacity={0.8} />
    </g>
  )
}

function Magnifier() {
  return (
    <motion.g style={fill('100% 100%')} animate={{ rotate: [-6, 6, -6], x: [0, 1, 0] }} transition={{ duration: 1.7, repeat: Infinity, ease: 'easeInOut' }}>
      {/* wooden handle with a brass ferrule */}
      <path d="M101 69 L110 79" stroke="#6E3F23" strokeWidth={5} strokeLinecap="round" />
      <path d="M101 69 L110 79" stroke="#A0643C" strokeWidth={3} strokeLinecap="round" />
      <path d="M100 68 L103 71" stroke="#C99A3A" strokeWidth={5} strokeLinecap="butt" />
      {/* brass rim + glass */}
      <circle cx={95} cy={62} r={9.5} fill="#D6A94A" stroke="#9C7426" strokeWidth={W} />
      <circle cx={95} cy={62} r={7.4} fill="#CFEFFF" opacity={0.75} />
      <circle cx={95} cy={62} r={7.4} fill="none" stroke="#9C7426" strokeWidth={0.6} />
      <path d="M90.5 59 C91.5 56.8 93.5 55.6 95.5 55.6" fill="none" stroke="#fff" strokeWidth={1.8} strokeLinecap="round" />
      <circle cx={98.5} cy={65.5} r={1} fill="#fff" opacity={0.8} />
    </motion.g>
  )
}

function Crayon() {
  return (
    <motion.g style={fill('0% 100%')} animate={{ rotate: [-12, 10, -4, 12, -12], x: [0, 2, -1, 2, 0], y: [0, -1, 0, -1, 0] }} transition={{ duration: 0.85, repeat: Infinity, ease: 'easeInOut' }}>
      <g transform="rotate(-40 86 62)">
        <rect x={79} y={58} width={24} height={8} rx={2} fill="#8B6CFF" stroke="#5A3FD1" strokeWidth={W} />
        <rect x={84} y={58} width={13} height={8} fill="#F4F1FF" stroke="#5A3FD1" strokeWidth={0.6} />
        <path d="M84 60 L86 62 L88 60 L90 62 L92 60 L94 62 L96 60" fill="none" stroke="#8B6CFF" strokeWidth={0.8} />
        <path d="M85 64 L96 64" stroke="#8B6CFF" strokeWidth={0.7} />
        <path d="M103 58 L111 62 L103 66 Z" fill="#7C5CFF" stroke="#5A3FD1" strokeWidth={W} strokeLinejoin="round" />
        <path d="M108.5 60.8 L111 62 L108.5 63.2 Z" fill="#5A3FD1" />
        <path d="M80 59.5 L102 59.5" stroke="#fff" strokeWidth={0.9} opacity={0.5} />
      </g>
    </motion.g>
  )
}

function Lantern() {
  return (
    <motion.g style={fill('50% 0%')} animate={{ rotate: [-5, 5, -5] }} transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}>
      <motion.circle cx={92} cy={68} r={15} fill="#FFD66B" animate={{ opacity: [0.18, 0.34, 0.22, 0.3, 0.18] }} transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }} />
      <path d="M85 57 C85 50 99 50 99 57" fill="none" stroke="#6B5A3A" strokeWidth={1.6} strokeLinecap="round" />
      {/* cap, glass with a flickering flame, base */}
      <path d="M84 59 L100 59 L97 55 L87 55 Z" fill="#C99A3A" stroke="#8A6420" strokeWidth={W} strokeLinejoin="round" />
      <rect x={86} y={59} width={12} height={15} rx={2.5} fill="#FFF3C4" stroke="#8A6420" strokeWidth={W} />
      <motion.path
        d="M92 70 C89 68 90 64 92 61 C94 64 95 68 92 70 Z"
        fill="#FF9A3D"
        style={fill('50% 100%')}
        animate={{ scaleY: [1, 1.18, 0.92, 1.1, 1], scaleX: [1, 0.92, 1.06, 0.95, 1] }}
        transition={{ duration: 0.9, repeat: Infinity, ease: 'easeInOut' }}
      />
      <path d="M92 69 C91 68 91.4 66 92 65 C92.6 66 93 68 92 69 Z" fill="#FFE68A" />
      <path d="M88 61 L88 72 M96 61 L96 72" stroke="#8A6420" strokeWidth={0.7} opacity={0.6} />
      <path d="M84 74 L100 74 L98 78 L86 78 Z" fill="#C99A3A" stroke="#8A6420" strokeWidth={W} strokeLinejoin="round" />
    </motion.g>
  )
}

function Fan() {
  // a folding paper fan: alternating pleats, a painted pattern, bamboo ribs
  const pleats = 7
  return (
    <motion.g style={fill('50% 100%')} animate={{ rotate: [-20, 16, -20] }} transition={{ duration: 0.5, repeat: Infinity, ease: 'easeInOut' }}>
      {Array.from({ length: pleats }, (_, i) => {
        const a0 = Math.PI + (i / pleats) * Math.PI * 0.62 + Math.PI * 0.19
        const a1 = Math.PI + ((i + 1) / pleats) * Math.PI * 0.62 + Math.PI * 0.19
        const R = 22
        const p = (a: number) => `${96 + Math.cos(a) * R} ${80 + Math.sin(a) * R}`
        return <path key={i} d={`M96 80 L${p(a0)} A${R} ${R} 0 0 1 ${p(a1)} Z`} fill={i % 2 ? '#FFB3C8' : '#FF9DBB'} stroke="#D26A8B" strokeWidth={0.7} strokeLinejoin="round" />
      })}
      <path d="M80.5 63 A22 22 0 0 1 111.5 63" fill="none" stroke="#D26A8B" strokeWidth={1.2} />
      {[[88, 64], [96, 61], [104, 64]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={1.7} fill="#fff" opacity={0.85} />
      ))}
      <path d="M96 80 L96 74" stroke="#8A6420" strokeWidth={2} strokeLinecap="round" />
      <circle cx={96} cy={80} r={1.6} fill="#C99A3A" stroke="#8A6420" strokeWidth={0.6} />
    </motion.g>
  )
}

// ── Face ───────────────────────────────────────────────────────────────────
/** Gear worn on the face: drawn inside the face group so it slides with the look. */
export function FaceGearArt({ face }: { face: FaceGear }) {
  return (
    <AnimatePresence initial={false}>
      {face && (
        <motion.g key={face} {...equip} style={fill('50% 50%')}>
          {face === 'sunglasses' ? (
            <g>
              <defs>
                <linearGradient id="pebble-lens" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#3C3550" />
                  <stop offset="1" stopColor="#141020" />
                </linearGradient>
              </defs>
              <path d="M36 41 Q36 38 39 38 L54 38 Q57 38 56.6 41 L55.6 48 Q55 52 50.5 52 L42 52 Q37.6 52 36.8 48 Z" fill="url(#pebble-lens)" stroke="#120E1C" strokeWidth={1.3} />
              <path d="M59.4 41 Q59 38 62 38 L77 38 Q80 38 80 41 L79.2 48 Q78.4 52 74 52 L65.5 52 Q61 52 60.4 48 Z" fill="url(#pebble-lens)" stroke="#120E1C" strokeWidth={1.3} />
              <path d="M56.6 41.5 Q58 39.6 59.4 41.5" fill="none" stroke="#120E1C" strokeWidth={1.8} />
              <path d="M40 41.5 L47 41.5 M41 44.5 L44 44.5" stroke="#fff" strokeWidth={1.3} strokeLinecap="round" opacity={0.55} />
              <path d="M63 41.5 L70 41.5 M64 44.5 L67 44.5" stroke="#fff" strokeWidth={1.3} strokeLinecap="round" opacity={0.55} />
            </g>
          ) : (
            <g>
              <circle cx={47.5} cy={46} r={8.2} fill="#DFF3FF" opacity={0.25} />
              <circle cx={68.5} cy={46} r={8.2} fill="#DFF3FF" opacity={0.25} />
              <circle cx={47.5} cy={46} r={8.2} fill="none" stroke="#8A6420" strokeWidth={1.5} />
              <circle cx={68.5} cy={46} r={8.2} fill="none" stroke="#8A6420" strokeWidth={1.5} />
              <path d="M55.7 45.5 Q58 43.2 60.3 45.5" fill="none" stroke="#8A6420" strokeWidth={1.4} />
              <path d="M42.5 42.5 Q44.5 40.6 47 40.6 M63.5 42.5 Q65.5 40.6 68 40.6" fill="none" stroke="#fff" strokeWidth={1.2} strokeLinecap="round" opacity={0.75} />
            </g>
          )}
        </motion.g>
      )}
    </AnimatePresence>
  )
}

const HEAD = { beanie: Beanie, santa: Santa, nightcap: Nightcap, party: Party, headband: Headband, pumpkin: Pumpkin } as const
const HAND = { umbrella: Umbrella, coffee: Coffee, magnifier: Magnifier, crayon: Crayon, lantern: Lantern, fan: Fan } as const

/** Everything else, layered over the body. Already-worn gear shows at once
 *  (no pop-in when a pebble appears); changes spring on and lift off. */
export function BodyGearArt({ gear }: { gear: Gear }) {
  const Head = gear.head ? HEAD[gear.head] : null
  const Hand = gear.hand ? HAND[gear.hand] : null
  return (
    <>
      <AnimatePresence initial={false}>
        {gear.scarf && (
          <motion.g
            key="scarf"
            initial={{ opacity: 0, scaleX: 0.3 }}
            animate={{ opacity: 1, scaleX: 1 }}
            exit={{ opacity: 0, scaleX: 0.4, transition: { duration: 0.2 } }}
            transition={{ type: 'spring', stiffness: 380, damping: 20 }}
            style={fill('50% 50%')}
          >
            <Scarf windy={gear.windy} />
          </motion.g>
        )}
      </AnimatePresence>
      <AnimatePresence initial={false}>
        {Head && (
          <motion.g key={gear.head} {...equip} style={fill('50% 100%')}>
            <Head />
          </motion.g>
        )}
      </AnimatePresence>
      <AnimatePresence initial={false}>
        {gear.headphones && (
          <motion.g
            key="hp"
            initial={{ opacity: 0, y: -22, scaleX: 0.85 }}
            animate={{ opacity: 1, y: 0, scaleX: 1 }}
            exit={{ opacity: 0, y: 12, transition: { duration: 0.22 } }}
            transition={{ type: 'spring', stiffness: 420, damping: 16 }}
            style={fill('50% 50%')}
          >
            <Headphones />
          </motion.g>
        )}
      </AnimatePresence>
      <AnimatePresence initial={false}>
        {Hand && (
          <motion.g key={gear.hand} {...equip} style={fill('30% 100%')}>
            <Hand />
          </motion.g>
        )}
      </AnimatePresence>
    </>
  )
}
