export type WidgetType =
  | 'note'
  | 'link'
  | 'clock'
  | 'image'
  | 'video'
  | 'gallery'
  | 'weather'
  | 'stats'
  | 'todo'
  | 'countdown'
  | 'worldclock'
  | 'calendar'
  | 'apps'
  | 'search'
  | 'nowplaying'
  | 'notifications'
  | 'converter'
  | 'pomodoro'
  | 'sticky'
  | 'inbox'
  | 'clipboard'
  | 'webembed'
  | 'diskinfo'
  | 'greeting'
  | 'shelf'
  | 'audio'
  | 'board'
  | 'camera'
  | 'keepawake'
  | 'mixer'
  | 'quick'
  | 'winget'
  | 'yearprogress'
  | 'screentime'
  | 'pet'

export type Mode = 'edit' | 'view'

export interface BaseWidget {
  id: string
  type: WidgetType
  x: number
  y: number
  width: number
  height: number
  zIndex: number
  locked: boolean
  opacity?: number
  background?: boolean
  // Per-widget theming. `accent` is a hex tint exposed as --widget-accent;
  // `appearance` overrides the global light/dark for this widget only.
  // Both are optional (older saved files simply lack them) and sync to cloud.
  accent?: string
  appearance?: 'auto' | 'light' | 'dark'
  // Set when the monitor this widget lives on is disconnected and it's moved
  // onto the main screen: where it really belongs (relative to the main
  // monitor's top-left) and which monitor that was. It goes back there when
  // that monitor returns; moving it by hand forgets this.
  parked?: { x: number; y: number; screen: string }
}

export interface NoteWidget extends BaseWidget {
  type: 'note'
  activeEntryId: string | null
  fontSize: number
  font: string
  theme: 'dark' | 'light'
}

export interface JournalEntry {
  id: string
  content: string
  createdAt: string
  updatedAt: string
  title?: string
  pinned?: boolean
  /** Number of completed freewriting sessions on this entry. */
  freewrites?: number
}

export interface JournalFile {
  version: 1
  entries: JournalEntry[]
  savedAt: string
}

export interface LinkWidget extends BaseWidget {
  type: 'link'
  url: string
  label: string
  iconKey: string
  background: boolean
}

export type ClockFont =
  | 'anurati'
  | 'oxanium'
  | 'wallpoet'
  | 'zendots'
  | 'audiowide'

export interface ClockWidget extends BaseWidget {
  type: 'clock'
  // grid = the clock made of 24 small clocks
  variant: 'digital' | 'analog' | 'display' | 'grid'
  format: '12h' | '24h'
  showSeconds: boolean
  showDate: boolean
  background: boolean
  // Display style only: which futuristic font to use.
  font?: ClockFont
}

export interface ImageWidget extends BaseWidget {
  type: 'image'
  src: string
  fit: 'cover' | 'contain'
  rounded: number
}

export interface VideoWidget extends BaseWidget {
  type: 'video'
  src: string
  loop: boolean
  muted: boolean
  autoplay: boolean
}

export interface GalleryWidget extends BaseWidget {
  type: 'gallery'
  sources: string[]
  layout: 'slideshow' | 'grid' | 'polaroid' | 'collage'
  interval: number
  rounded: number
}

export interface WeatherWidget extends BaseWidget {
  type: 'weather'
  city: string
  lat: number
  lon: number
  // Temperature/wind units: 'c' = °C + km/h, 'f' = °F + mph. Default 'c'.
  unit?: 'c' | 'f'
}

export type StatsMetric = 'cpu' | 'gpu' | 'memory' | 'disk' | 'battery' | 'network'

export interface StatsWidget extends BaseWidget {
  type: 'stats'
  // Which rows to show. Missing = the pre-toggle defaults (everything except
  // network), so widgets placed before network existed don't suddenly grow.
  metrics?: Partial<Record<StatsMetric, boolean>>
}

export interface TodoItem {
  id: string
  text: string
  done: boolean
}

export interface TodoWidget extends BaseWidget {
  type: 'todo'
  items: TodoItem[]
}

export interface CountdownWidget extends BaseWidget {
  type: 'countdown'
  label: string
  target: string
  background: boolean
}

export interface WorldZone {
  id: string
  label: string
  tz: string
}

export interface WorldClockWidget extends BaseWidget {
  type: 'worldclock'
  zones: WorldZone[]
}

export interface CalendarWidget extends BaseWidget {
  type: 'calendar'
  // Thin "year is N% done" line under the header.
  showProgress?: boolean
}

export interface PinnedApp {
  name: string
  path: string
  isFolder?: boolean
  icon?: string
}

export interface AppsWidget extends BaseWidget {
  type: 'apps'
  pinned: PinnedApp[]
  layout: 'list' | 'grid'
}

export interface SearchWidget extends BaseWidget {
  type: 'search'
  engine: 'google' | 'bing' | 'duckduckgo' | 'custom'
  // For engine === 'custom': a URL template; `%s` is replaced with the query.
  customUrl?: string
}

export interface NowPlayingWidget extends BaseWidget {
  type: 'nowplaying'
  // Blur the album art behind the player with a matching color wash (default on).
  artBackground?: boolean
}

export interface NotificationsWidget extends BaseWidget {
  type: 'notifications'
}

export interface ConverterWidget extends BaseWidget {
  type: 'converter'
  category: 'length' | 'weight' | 'temperature' | 'currency'
  from: string
  to: string
}

export interface PomodoroWidget extends BaseWidget {
  type: 'pomodoro'
  workMinutes: number
  shortBreak: number
  longBreak: number
  cyclesUntilLong: number
  completedToday: number
  statsDate: string
  sound:
    | 'none'
    | 'rain'
    | 'ocean'
    | 'forest'
    | 'fireplace'
    | 'brown'
    | 'pink'
    | 'white'
  soundVolume: number
}

export type StickyColor =
  | 'yellow'
  | 'pink'
  | 'blue'
  | 'green'
  | 'orange'
  | 'lilac'

export interface StickyWidget extends BaseWidget {
  type: 'sticky'
  text: string
  color: StickyColor
}

export interface InboxWidget extends BaseWidget {
  type: 'inbox'
}

export interface ClipboardWidget extends BaseWidget {
  type: 'clipboard'
}

export interface WebEmbedWidget extends BaseWidget {
  type: 'webembed'
  url: string
  zoom: number // 1 = 100%
  refreshSec: number // 0 = no auto-refresh
}

export interface DiskInfoWidget extends BaseWidget {
  type: 'diskinfo'
  // Which disk to show (mount/name from getDisks). Default = first disk.
  disk?: string
}

export type GreetingStyle =
  | 'classic'
  | 'serif'
  | 'gradient'
  | 'mono'
  | 'script'
  | 'playfair'
  | 'modern'

export type GreetingAlign = 'left' | 'center' | 'right'

export interface GreetingWidget extends BaseWidget {
  type: 'greeting'
  name: string
  style: GreetingStyle
  align?: GreetingAlign
}

export interface ShelfWidget extends BaseWidget {
  type: 'shelf'
}

export interface AudioWidget extends BaseWidget {
  type: 'audio'
  // Which device lists to show.
  show: 'both' | 'output' | 'input'
  background: boolean
}

export interface CameraWidget extends BaseWidget {
  type: 'camera'
  // Picked from navigator.mediaDevices.enumerateDevices(); unset = OS default.
  deviceId?: string
  // Flip horizontally for a natural "mirror" feel. Default true (unset).
  mirrored?: boolean
}

export interface KeepAwakeWidget extends BaseWidget {
  type: 'keepawake'
  enabled: boolean
  // Also keep the display on, not just prevent sleep/lock.
  keepDisplayOn: boolean
  // Selected duration in minutes; null = indefinite (until toggled off).
  timerMinutes: number | null
  // Epoch ms the timer should end at; null = no active timer. Computed from
  // timerMinutes at the moment it's turned on, not re-derived on the fly, so
  // a countdown resumes correctly across an app restart.
  endsAt: number | null
}

export interface MixerWidget extends BaseWidget {
  type: 'mixer'
  // Pin a master (device-level) slider above the per-app ones.
  showMaster: boolean
  background: boolean
}

export type QuickTile = 'dark' | 'icons' | 'nightlight' | 'recycle' | 'lock'

export interface QuickWidget extends BaseWidget {
  type: 'quick'
  // Which tiles to show. Missing = all of them.
  tiles?: Partial<Record<QuickTile, boolean>>
}

export interface WingetWidget extends BaseWidget {
  type: 'winget'
  // Package ids the user chose to hide from the list.
  ignored?: string[]
}

export interface YearProgressWidget extends BaseWidget {
  type: 'yearprogress'
  mode: 'year' | 'month' | 'week' | 'life'
  // Life-in-weeks mode only.
  birthYear?: number
  lifespan?: number
}

export interface ScreenTimeWidget extends BaseWidget {
  type: 'screentime'
  // How many apps to list.
  topN: number
}

// What the desktop pet has learned. Lives with the widget, so it travels with
// export/import and never leaves the PC.
export interface PetBrain {
  born: number
  // 0-100; grows when you pet it, slowly fades if ignored.
  affection: number
  // Minutes you were active in each hour of the day (0-23), slowly decayed
  // so it follows your current routine rather than all of history.
  hours: number[]
  // Day ("YYYY-MM-DD") of the last bedtime yawn, so it happens once a day.
  lastYawnDay?: string
  // "month-day" of the last special-day greeting (New Year, Christmas).
  lastSpecial?: string
  // Special moments already had ("weekend:2026-12-04"…), most recent last.
  specials?: string[]
}

export interface PetWidget extends BaseWidget {
  type: 'pet'
  // Empty until the setup card is completed.
  petName: string
  ownerName?: string
  // Soft glow of its own color around it (default on). The pet's color is
  // the widget accent.
  glow?: boolean
  bubbles?: boolean
  // Outfits & props (weather clothes, headphones, umbrella…). Default on.
  gear?: boolean
  // Reacts to your PC: tasks, timers, system load, notifications. Default on.
  aware?: boolean
  // "MM-DD": a party hat and cake on your birthday.
  birthday?: string
  brain?: PetBrain
}

export interface BoardCard {
  id: string
  x: number
  y: number
  w: number
  h: number
  text: string
  color: StickyColor
}

export interface BoardConnection {
  id: string
  from: string // card id
  to: string // card id
}

// ── Whiteboard ──────────────────────────────────────────────────────────────
export type WbKind = 'stroke' | 'rect' | 'ellipse' | 'diamond' | 'line' | 'arrow' | 'text' | 'sticky' | 'image'
export type WbDash = 'solid' | 'dashed' | 'dotted'
export type WbFill = 'none' | 'semi' | 'solid'

export interface WbElement {
  id: string
  kind: WbKind
  // Box (board coordinates). Strokes/lines/arrows derive theirs from points.
  x: number
  y: number
  w: number
  h: number
  rotation?: number // degrees, box shapes only
  // stroke: [x, y, pressure][]; line/arrow: [[x1, y1], [x2, y2]] (absolute)
  points?: number[][]
  stroke: string // a colour, or 'ink' (the theme's text colour)
  fill?: WbFill
  width: number
  dash?: WbDash
  opacity?: number
  highlighter?: boolean
  text?: string
  fontSize?: number
  color?: StickyColor // stickies
  src?: string // images (asset path)
  startId?: string // arrows/lines attached to elements
  endId?: string
  curved?: boolean
  arrowStart?: boolean
  groupId?: string
  locked?: boolean
}

export interface WbPage {
  id: string
  name: string
  elements: WbElement[]
  panX: number
  panY: number
  zoom: number
}

export interface BoardWidget extends BaseWidget {
  type: 'board'
  // Legacy Idea board data: migrated into the first page on first open.
  cards: BoardCard[]
  connections: BoardConnection[]
  panX?: number
  panY?: number
  pages?: WbPage[]
  pageId?: string
  bg?: 'dots' | 'grid' | 'lines' | 'none'
  snap?: boolean
}

export type Widget =
  | NoteWidget
  | LinkWidget
  | ClockWidget
  | ImageWidget
  | VideoWidget
  | GalleryWidget
  | WeatherWidget
  | StatsWidget
  | TodoWidget
  | CountdownWidget
  | WorldClockWidget
  | CalendarWidget
  | AppsWidget
  | SearchWidget
  | NowPlayingWidget
  | NotificationsWidget
  | ConverterWidget
  | PomodoroWidget
  | StickyWidget
  | InboxWidget
  | ClipboardWidget
  | WebEmbedWidget
  | DiskInfoWidget
  | GreetingWidget
  | ShelfWidget
  | AudioWidget
  | BoardWidget
  | CameraWidget
  | KeepAwakeWidget
  | MixerWidget
  | QuickWidget
  | WingetWidget
  | YearProgressWidget
  | ScreenTimeWidget
  | PetWidget

export type NewWidget = Omit<Widget, 'id' | 'zIndex'>

export interface CanvasFile {
  version: 1
  widgets: Widget[]
  savedAt: string
}

export interface Space {
  id: string
  name: string
  builtin: boolean
  widgets: Widget[]
}

export interface SpacesFile {
  version: 1
  templates: Space[]
  activeId: string
  savedAt: string
  // Where the main monitor's top-left sat on the canvas when this was saved.
  // Widget positions are canvas coordinates (the canvas starts at the top-left
  // of ALL monitors), so when that corner moves (a monitor added or removed
  // left of / above the main one) everything is shifted by the difference.
  anchor?: { x: number; y: number }
  // The monitors (canvas coords, same moment as anchor) the layout was saved
  // for, so a monitor unplugged while Layer was closed is still recognised.
  screens?: { x: number; y: number; w: number; h: number }[]
}
