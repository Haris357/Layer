import { useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { disable, enable, isEnabled } from '@tauri-apps/plugin-autostart'
import {
  Info,
  Keyboard,
  Loader2,
  MonitorPlay,
  MousePointer2,
  Palette,
  SlidersHorizontal,
  LayoutDashboard,
  Check,
  type LucideIcon,
} from 'lucide-react'
import { useSettingsStore, type SecondaryShortcut, type Skin } from '../../store/settingsStore'
import { useThemeStatus } from '../../store/themeStatusStore'
import {
  getAppVersion,
  openUrl,
  previewScreensaver,
  quitApp,
  setShortcuts,
  taskbarApply,
  taskbarInstall,
  taskbarStatus,
  type TaskbarMode,
} from '../../lib/ipc'
import { buildShortcuts } from '../../hooks/useShortcuts'
import { useCanvasStore } from '../../store/canvasStore'
import { useMonitorStore } from '../../store/monitorStore'
import { getUpdate } from '../../lib/updater'
import { runUpdate } from '../../lib/updateFlow'
import { Toggle, Slider, Segmented, Select } from '../ui'
import { IS_STORE } from '../../lib/dist'
import { useTourStore } from '../../store/tourStore'
import { LANGUAGES, changeLanguage, type LanguageCode } from '../../lib/i18n'
import { releaseToShow } from '../whatsnew/releases'
import { PointerSettings } from './PointerSettings'
import { cn } from '../../lib/utils'
import { withSkinTransition } from '../../lib/skinTransition'

// Settings, as a page of the Layer Hub. Each section has its own entry in the
// hub's sidebar; the content is a centred column so it never stretches.

// ☕ Support link: direct-download build only (the Store rejects donation
// links). Flip on once the GitHub Sponsors page is live.
const SUPPORT_ENABLED = false
const SUPPORT_URL = 'https://github.com/sponsors/Haris357'

export type SettingsSection = 'general' | 'appearance' | 'pointer' | 'desktop' | 'screensaver' | 'shortcuts' | 'about'

export const SETTINGS_SECTIONS: { id: SettingsSection; icon: LucideIcon }[] = [
  { id: 'general', icon: SlidersHorizontal },
  { id: 'appearance', icon: Palette },
  { id: 'pointer', icon: MousePointer2 },
  { id: 'desktop', icon: LayoutDashboard },
  { id: 'screensaver', icon: MonitorPlay },
  { id: 'shortcuts', icon: Keyboard },
  { id: 'about', icon: Info },
]

function buildAccelerator(e: KeyboardEvent): string | null {
  if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return null
  const mods: string[] = []
  if (e.ctrlKey) mods.push('Ctrl')
  if (e.shiftKey) mods.push('Shift')
  if (e.altKey) mods.push('Alt')
  if (e.metaKey) mods.push('Super')
  if (mods.length === 0) return null
  const name = e.key === ' ' ? 'Space' : e.key.length === 1 ? e.key.toUpperCase() : e.key
  return [...mods, name].join('+')
}

function Kbd({ combo }: { combo: string }) {
  return (
    <span className="flex items-center gap-1">
      {combo.split('+').map((k, i) => (
        <kbd
          key={i}
          className="rounded-[5px] border border-[var(--border)] bg-[var(--fill-2)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)]"
        >
          {k}
        </kbd>
      ))}
    </span>
  )
}

/** A titled card of rows. */
function Group({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      {title && (
        <h3 className="px-1 text-[11px] font-semibold uppercase tracking-[0.6px] text-[var(--text-tertiary)]">{title}</h3>
      )}
      <div className="flex flex-col divide-y divide-[var(--border)] rounded-[14px] border border-[var(--border)] bg-[var(--fill-1)]">
        {children}
      </div>
    </section>
  )
}

/** One setting: what it is (and a line on what it does) left, the control right. */
function Row({ label, hint, children, stack }: { label: ReactNode; hint?: ReactNode; children?: ReactNode; stack?: boolean }) {
  return (
    <div className={cn('flex gap-x-6 gap-y-3 px-4 py-3.5', stack ? 'flex-col' : 'items-center justify-between')}>
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-[13px] font-medium text-[var(--text-primary)]">{label}</span>
        {hint && <span className="text-[11.5px] leading-snug text-[var(--text-tertiary)]">{hint}</span>}
      </div>
      {children && <div className={cn('flex items-center gap-2', !stack && 'shrink-0')}>{children}</div>}
    </div>
  )
}

const btn =
  'rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-[12px] font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] disabled:opacity-50'

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex flex-col items-start rounded-[9px] px-3 py-1.5 text-left text-[12px] font-medium transition-colors',
        active
          ? 'bg-[var(--accent)] text-[var(--on-accent)]'
          : 'border border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
      )}
    >
      {children}
    </button>
  )
}

export function SettingsPanel({ section, onClose }: { section: SettingsSection; onClose: () => void }) {
  const { t } = useTranslation()
  const [version, setVersion] = useState('1.0.0')

  useEffect(() => {
    getAppVersion().then(setVersion).catch(() => {})
  }, [])

  const body: Record<SettingsSection, ReactNode> = {
    general: <General />,
    appearance: <Appearance />,
    pointer: <PointerSettings />,
    desktop: <Desktop onClose={onClose} />,
    screensaver: <Screensaver />,
    shortcuts: <Shortcuts />,
    about: <About version={version} onClose={onClose} />,
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex w-full max-w-[640px] flex-col gap-6 px-6 pb-10 pt-7">
        <header className="flex flex-col gap-1">
          <h2 className="text-[20px] font-bold tracking-[-0.6px] text-[var(--text-primary)]">{t(`settings.tabs.${section}`)}</h2>
          <p className="text-[12.5px] leading-relaxed text-[var(--text-tertiary)]">{t(`settings.desc.${section}`)}</p>
        </header>
        {body[section]}
      </div>
    </div>
  )
}

// ── General ──────────────────────────────────────────────────────────────

function General() {
  const { t } = useTranslation()
  const language = useSettingsStore((s) => s.language)
  const setLanguage = useSettingsStore((s) => s.setLanguage)
  const [autostart, setAutostart] = useState(false)

  useEffect(() => {
    isEnabled().then(setAutostart).catch(() => {})
  }, [])

  const toggleAutostart = (value: boolean) => {
    setAutostart(value)
    ;(value ? enable() : disable()).catch(() => {})
  }

  return (
    <>
      <Group title={t('settings.general.language')}>
        <Row label={t('settings.general.language')} hint={t('settings.general.languageHint')}>
          <Select
            className="w-[190px]"
            value={language}
            options={LANGUAGES.map((l) => ({ value: l.code, label: l.label }))}
            onChange={(v) => {
              setLanguage(v)
              changeLanguage(v as LanguageCode)
            }}
          />
        </Row>
      </Group>
      <Group title={t('settings.groups.startup')}>
        <Row
          label={t('settings.general.launchOnStartup')}
          hint={IS_STORE ? t('settings.general.startupViaWindows') : t('settings.hints.startup')}
        >
          {!IS_STORE && <Toggle checked={autostart} onChange={toggleAutostart} />}
        </Row>
      </Group>
    </>
  )
}

// ── Appearance ───────────────────────────────────────────────────────────

// How each style looks, for its gallery card (kept in step with index.css).
const SKINS: { id: Skin; bg: string; panel: string; border: string; text: string; accent: string; radius: number; font?: string; glow?: string; rim?: boolean }[] = [
  { id: 'classic', bg: 'linear-gradient(135deg,#3a3f52,#1d2030)', panel: 'rgba(23,23,27,0.92)', border: 'rgba(255,255,255,0.14)', text: '#fff', accent: '#fff', radius: 9 },
  { id: 'glass', bg: 'linear-gradient(135deg,#5b8cff,#c86bff 55%,#ff9a6b)', panel: 'rgba(255,255,255,0.22)', border: 'rgba(255,255,255,0.55)', text: '#fff', accent: '#fff', radius: 11, rim: true },
]

// Segmented's onChange carries no event, so remember where the last click was.
let lastPointer: { clientX: number; clientY: number } | null = null
if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', (e) => (lastPointer = { clientX: e.clientX, clientY: e.clientY }), true)
}

function SkinGallery() {
  const { t } = useTranslation()
  const skin = useSettingsStore((s) => s.skin)
  const setSkin = useSettingsStore((s) => s.setSkin)
  return (
    <div className="grid grid-cols-2 gap-2.5 p-3">
      {SKINS.map((k) => {
        const active = skin === k.id
        return (
          <button
            key={k.id}
            type="button"
            onClick={(e) =>
              skin !== k.id &&
              withSkinTransition(e, () => {
                setSkin(k.id)
                // set now (not in useTheme's effect) so the snapshot shows the new look
                document.documentElement.dataset.skin = k.id
              })
            }
            className={cn(
              'group flex flex-col gap-2 rounded-[12px] p-1.5 text-left transition-colors',
              active ? 'bg-[var(--fill-2)] ring-2 ring-[var(--accent)]' : 'hover:bg-[var(--fill-2)]',
            )}
          >
            {/* a tiny desktop with one widget on it */}
            <span className="relative flex h-[78px] items-center justify-center overflow-hidden rounded-[9px]" style={{ background: k.bg }}>
              <span
                className="flex w-[74%] flex-col gap-1.5 border px-2.5 py-2 transition-transform duration-300 group-hover:-translate-y-0.5"
                style={{
                  background: k.panel,
                  borderColor: k.border,
                  borderRadius: k.radius,
                  boxShadow: [k.glow, k.rim ? 'inset 0 1px 0 rgba(255,255,255,0.8)' : ''].filter(Boolean).join(',') || undefined,
                  fontFamily: k.font,
                }}
              >
                <span className="flex items-center justify-between">
                  <span className="text-[11px] font-bold" style={{ color: k.text }}>12:45</span>
                  <span className="h-1.5 w-1.5 rounded-full" style={{ background: k.accent }} />
                </span>
                <span className="h-[3px] w-[80%] rounded-full opacity-50" style={{ background: k.text }} />
                <span className="h-[3px] w-[55%] rounded-full opacity-30" style={{ background: k.text }} />
              </span>
              {active && (
                <span className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--on-accent)]">
                  <Check size={10} strokeWidth={3} />
                </span>
              )}
            </span>
            <span className="flex flex-col px-1 pb-0.5">
              <span className="text-[12px] font-semibold text-[var(--text-primary)]">{t(`settings.skins.${k.id}.name`)}</span>
              <span className="truncate text-[10.5px] text-[var(--text-tertiary)]">{t(`settings.skins.${k.id}.desc`)}</span>
            </span>
          </button>
        )
      })}
    </div>
  )
}

function Appearance() {
  const { t } = useTranslation()
  const theme = useSettingsStore((s) => s.theme)
  const setTheme = useSettingsStore((s) => s.setTheme)
  const uiScale = useSettingsStore((s) => s.uiScale)
  const setUiScale = useSettingsStore((s) => s.setUiScale)
  const wallpaperAccent = useSettingsStore((s) => s.wallpaperAccent)
  const setWallpaperAccent = useSettingsStore((s) => s.setWallpaperAccent)
  const wallpaperLoading = useThemeStatus((s) => s.wallpaperLoading)

  return (
    <>
      <Group title={t('settings.skins.title')}>
        <SkinGallery />
      </Group>
      <Group title={t('settings.appearance.theme')}>
        <Row label={t('settings.appearance.theme')} hint={t('settings.hints.theme')}>
          <Segmented
            value={theme}
            options={[
              { value: 'light', label: t('settings.appearance.light') },
              { value: 'dark', label: t('settings.appearance.dark') },
              { value: 'system', label: t('settings.appearance.system') },
            ]}
            onChange={(v) =>
              withSkinTransition(lastPointer, () => {
                const next = v as 'light' | 'dark' | 'system'
                setTheme(next)
                document.documentElement.dataset.theme =
                  next === 'system' ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : next
              })
            }
          />
        </Row>
        <Row label={t('settings.appearance.matchWallpaper')} hint={t('settings.hints.wallpaper')}>
          {wallpaperLoading && <Loader2 size={13} strokeWidth={2} className="animate-spin text-[var(--text-tertiary)]" />}
          <Toggle checked={wallpaperAccent} onChange={setWallpaperAccent} />
        </Row>
      </Group>
      <Group title={t('settings.appearance.uiScale')}>
        <Row label={t('settings.appearance.uiScale')} hint={t('settings.appearance.uiScaleHint')} stack>
          <div className="w-full flex-1">
            <Slider value={Math.round(uiScale * 100)} min={75} max={125} step={5} onChange={(v) => setUiScale(v / 100)} />
          </div>
          <span className="w-10 text-right text-[12px] font-semibold tabular-nums text-[var(--text-primary)]">{Math.round(uiScale * 100)}%</span>
          <button
            type="button"
            disabled={Math.abs(uiScale - 1) < 0.001}
            onClick={() => setUiScale(1)}
            className="rounded-[6px] px-1.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--fill-2)] hover:text-[var(--text-primary)] disabled:opacity-30 disabled:hover:bg-transparent"
          >
            {t('settings.appearance.uiScaleReset')}
          </button>
        </Row>
      </Group>
    </>
  )
}

// ── Desktop & widgets ────────────────────────────────────────────────────

function Desktop({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation()
  const gridSize = useSettingsStore((s) => s.gridSize)
  const setGridSize = useSettingsStore((s) => s.setGridSize)
  const snapEnabled = useSettingsStore((s) => s.snapEnabled)
  const setSnapEnabled = useSettingsStore((s) => s.setSnapEnabled)
  const showNub = useSettingsStore((s) => s.showNub)
  const setShowNub = useSettingsStore((s) => s.setShowNub)
  const hotCorner = useSettingsStore((s) => s.hotCorner)
  const setHotCorner = useSettingsStore((s) => s.setHotCorner)
  const uiMonitor = useSettingsStore((s) => s.uiMonitor)
  const setUiMonitor = useSettingsStore((s) => s.setUiMonitor)
  const monitors = useMonitorStore((s) => s.monitors)
  const resetSpace = useCanvasStore((s) => s.resetSpace)
  const activeId = useCanvasStore((s) => s.activeId)
  const activeSpaceName = useCanvasStore((s) => s.spaces.find((x) => x.id === s.activeId)?.name ?? 'this space')
  const [confirmReset, setConfirmReset] = useState(false)

  return (
    <>
      <Group title={t('settings.groups.layout')}>
        <Row label={t('settings.general.snapToGrid')} hint={t('settings.hints.snap')}>
          <Toggle checked={snapEnabled} onChange={setSnapEnabled} />
        </Row>
        {snapEnabled && (
          <Row label={t('settings.general.gridSize', { size: gridSize })}>
            <div className="w-[170px]">
              <Slider value={gridSize} min={8} max={40} onChange={setGridSize} />
            </div>
          </Row>
        )}
      </Group>

      <Group title={t('settings.groups.toolbar')}>
        <Row label={t('settings.general.showNub')} hint={t('settings.hints.nub')}>
          <Toggle checked={showNub} onChange={setShowNub} />
        </Row>
        <Row label={t('settings.general.hotCorner')} hint={t('settings.hints.hotCorner')}>
          <Toggle checked={hotCorner} onChange={setHotCorner} />
        </Row>
      </Group>

      {monitors.length > 1 && (
        <Group title={t('settings.groups.displays')}>
          <Row label={t('settings.appearance.showOn')} hint={t('settings.appearance.showOnHint')} stack>
            <div className="flex flex-wrap gap-1.5">
              <Chip active={uiMonitor < 0} onClick={() => setUiMonitor(-1)}>
                {t('settings.appearance.autoPrimary')}
              </Chip>
              {monitors.map((m, i) => {
                const dpr = window.devicePixelRatio || 1
                return (
                  <Chip key={`${m.x},${m.y},${i}`} active={uiMonitor === i} onClick={() => setUiMonitor(i)}>
                    <span className="font-semibold">{t('settings.appearance.display', { n: i + 1 })}</span>
                    <span className="text-[10px] opacity-70">
                      {Math.round(m.w * dpr)}×{Math.round(m.h * dpr)}
                    </span>
                  </Chip>
                )
              })}
            </div>
          </Row>
        </Group>
      )}

      {!IS_STORE && <TaskbarGroup />}

      <Group title={t('settings.groups.danger')}>
        <Row label={t('settings.general.resetSpace')} hint={t('settings.hints.reset', { name: activeSpaceName })}>
          <button
            type="button"
            onClick={() => {
              if (!confirmReset) return setConfirmReset(true)
              resetSpace(activeId)
              setConfirmReset(false)
              onClose()
            }}
            onMouseLeave={() => setConfirmReset(false)}
            className={cn(
              'rounded-[8px] border px-3 py-1.5 text-[12px] font-semibold transition-colors',
              confirmReset
                ? 'border-[var(--danger)] bg-[var(--danger)] text-white'
                : 'border-[var(--border)] bg-[var(--surface)] text-[var(--danger)] hover:border-[var(--danger)]',
            )}
          >
            {confirmReset ? t('settings.general.resetSpaceConfirm', { name: activeSpaceName }) : t('settings.general.resetSpace')}
          </button>
        </Row>
      </Group>
    </>
  )
}

// ── Taskbar (through TranslucentTB) ──────────────────────────────────────

function TaskbarGroup() {
  const { t } = useTranslation()
  const mode = useSettingsStore((s) => s.taskbarMode)
  const setMode = useSettingsStore((s) => s.setTaskbarMode)
  const [installed, setInstalled] = useState<boolean | null>(null)
  const [busy, setBusy] = useState<'install' | 'apply' | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    taskbarStatus()
      .then((s) => setInstalled(s.installed))
      .catch(() => setInstalled(false))
  }, [])

  const apply = (next: TaskbarMode) => {
    const prev = mode
    setMode(next)
    setError('')
    setBusy('apply')
    taskbarApply(next)
      .catch(() => {
        setMode(prev)
        setError(t('settings.taskbar.failed'))
      })
      .finally(() => setBusy(null))
  }

  const install = () => {
    setError('')
    setBusy('install')
    taskbarInstall()
      .then(() => taskbarStatus())
      .then((s) => {
        setInstalled(s.installed)
        if (s.installed) apply('acrylic')
      })
      .catch(() => setError(t('settings.taskbar.installFailed')))
      .finally(() => setBusy((b) => (b === 'install' ? null : b)))
  }

  return (
    <Group title={t('settings.groups.taskbar')}>
      <Row
        label={t('settings.taskbar.label')}
        hint={error || (installed === false ? t('settings.taskbar.needs') : t('settings.taskbar.hint'))}
        stack={installed === true}
      >
        {installed === null ? (
          <Loader2 size={14} className="animate-spin text-[var(--text-tertiary)]" />
        ) : installed ? (
          <div className="flex items-center gap-2">
            <Segmented
              value={mode}
              options={[
                { value: 'off', label: t('settings.taskbar.off') },
                { value: 'clear', label: t('settings.taskbar.clear') },
                { value: 'blur', label: t('settings.taskbar.blur') },
                { value: 'acrylic', label: t('settings.taskbar.acrylic') },
              ]}
              onChange={(v) => v !== mode && apply(v as TaskbarMode)}
            />
            {busy === 'apply' && <Loader2 size={14} className="animate-spin text-[var(--text-tertiary)]" />}
          </div>
        ) : (
          <button type="button" disabled={busy === 'install'} onClick={install} className={cn(btn, 'inline-flex items-center gap-2')}>
            {busy === 'install' && <Loader2 size={13} className="animate-spin" />}
            {busy === 'install' ? t('settings.taskbar.installing') : t('settings.taskbar.install')}
          </button>
        )}
      </Row>
      <div className="px-4 py-2.5 text-[11px] leading-relaxed text-[var(--text-tertiary)]">
        {t('settings.taskbar.credit')}{' '}
        <button
          type="button"
          onClick={() => openUrl('https://github.com/TranslucentTB/TranslucentTB').catch(() => {})}
          className="font-medium text-[var(--text-secondary)] underline-offset-2 hover:underline"
        >
          TranslucentTB
        </button>
      </div>
    </Group>
  )
}

// ── Screensaver ──────────────────────────────────────────────────────────

function Screensaver() {
  const { t } = useTranslation()
  const enabled = useSettingsStore((s) => s.screensaverEnabled)
  const setEnabled = useSettingsStore((s) => s.setScreensaverEnabled)
  const style = useSettingsStore((s) => s.screensaverTheme)
  const setStyle = useSettingsStore((s) => s.setScreensaverTheme)

  return (
    <>
      {IS_STORE ? (
        <div className="rounded-[14px] border border-[var(--border)] bg-[var(--fill-1)] px-4 py-3 text-[12px] leading-relaxed text-[var(--text-secondary)]">
          {t('settings.screensaver.storeNote')}
        </div>
      ) : (
        <Group>
          <Row label={t('settings.screensaver.useAsScreensaver')} hint={t('settings.screensaver.idleNote')}>
            <Toggle checked={enabled} onChange={setEnabled} />
          </Row>
        </Group>
      )}
      <Group title={t('settings.screensaver.style')}>
        {(['ambient', 'minimal', 'quote'] as const).map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => setStyle(value)}
            className="flex items-center justify-between gap-4 px-4 py-3 text-left transition-colors first:rounded-t-[14px] last:rounded-b-[14px] hover:bg-[var(--fill-2)]"
          >
            <span className="flex flex-col gap-0.5">
              <span className="text-[13px] font-medium text-[var(--text-primary)]">{t(`settings.screensaver.${value}`)}</span>
              <span className="text-[11.5px] text-[var(--text-tertiary)]">
                {t(`settings.screensaver.desc${value[0]!.toUpperCase()}${value.slice(1)}`)}
              </span>
            </span>
            <span
              className={cn(
                'flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 transition-colors',
                style === value ? 'border-[var(--accent)]' : 'border-[var(--border-strong)]',
              )}
            >
              {style === value && <span className="h-2 w-2 rounded-full bg-[var(--accent)]" />}
            </span>
          </button>
        ))}
      </Group>
      <div>
        <button type="button" onClick={() => previewScreensaver().catch(() => {})} className={btn}>
          {t('settings.screensaver.previewNow')}
        </button>
      </div>
    </>
  )
}

// ── Shortcuts ────────────────────────────────────────────────────────────

function Shortcuts() {
  const { t } = useTranslation()
  const hotkey = useSettingsStore((s) => s.hotkey)
  const setHotkey = useSettingsStore((s) => s.setHotkey)
  const secondary = useSettingsStore((s) => s.secondaryShortcuts)
  const setSecondary = useSettingsStore((s) => s.setSecondaryShortcut)
  const everywhere = useSettingsStore((s) => s.shortcutsEverywhere)
  const setEverywhere = useSettingsStore((s) => s.setShortcutsEverywhere)
  const [capturing, setCapturing] = useState<'toggle' | SecondaryShortcut | null>(null)
  const peekToggle = useSettingsStore((s) => s.peekToggle)
  const setPeekToggle = useSettingsStore((s) => s.setPeekToggle)

  useEffect(() => {
    if (!capturing) return
    const handler = (e: KeyboardEvent) => {
      e.preventDefault()
      if (e.key === 'Escape') return setCapturing(null)
      const accel = buildAccelerator(e)
      if (!accel) return
      if (capturing === 'toggle') setHotkey(accel)
      else setSecondary(capturing, { accelerator: accel, enabled: true })
      setCapturing(null)
    }
    window.addEventListener('keydown', handler, true)
    return () => window.removeEventListener('keydown', handler, true)
  }, [capturing, setHotkey, setSecondary])

  // While rebinding, free every global shortcut so Windows doesn't swallow the
  // combo; re-apply the saved set when rebinding ends (or the page closes).
  useEffect(() => {
    if (capturing) {
      setShortcuts([]).catch(() => {})
      return
    }
    const s = useSettingsStore.getState()
    setShortcuts(buildShortcuts(s.hotkey, s.secondaryShortcuts)).catch(() => {})
  }, [capturing])
  useEffect(
    () => () => {
      const s = useSettingsStore.getState()
      setShortcuts(buildShortcuts(s.hotkey, s.secondaryShortcuts)).catch(() => {})
    },
    [],
  )

  const keyBtn =
    'min-w-[96px] rounded-[7px] border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[12px] font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] disabled:opacity-40 disabled:hover:border-[var(--border)]'

  return (
    <>
      <Group title={t('settings.shortcuts.keyboard')}>
        <Row label={t('settings.shortcuts.toggleEdit')}>
          <button type="button" onClick={() => setCapturing('toggle')} className={keyBtn}>
            {capturing === 'toggle' ? t('settings.shortcuts.pressKeys') : hotkey}
          </button>
        </Row>
        {(
          [
            ['capture', 'quickCapture'],
            ['cycle', 'cycleSpaces'],
            ['screensaver', 'previewScreensaver'],
            ['hideAll', 'hideEverything'],
          ] as [SecondaryShortcut, string][]
        ).map(([action, labelKey]) => {
          const cfg = secondary[action]
          return (
            <Row key={action} label={t(`settings.shortcuts.${labelKey}`)}>
              <button type="button" disabled={!cfg.enabled} onClick={() => setCapturing(action)} className={keyBtn}>
                {capturing === action ? t('settings.shortcuts.pressKeys') : cfg.enabled ? cfg.accelerator : t('settings.shortcuts.disabled')}
              </button>
              <Toggle checked={cfg.enabled} onChange={(v) => setSecondary(action, { enabled: v })} />
            </Row>
          )
        })}
        <Row label={t('settings.peek.label')} hint={peekToggle ? t('settings.peek.toggleHint') : t('settings.peek.holdHint')}>
          <Kbd combo="Ctrl+Shift+`" />
          <Segmented
            value={peekToggle ? 'toggle' : 'hold'}
            options={[
              { value: 'hold', label: t('settings.peek.hold') },
              { value: 'toggle', label: t('settings.peek.toggle') },
            ]}
            onChange={(v) => setPeekToggle(v === 'toggle')}
          />
        </Row>
      </Group>
      <Group title={t('settings.groups.behaviour')}>
        <Row label={t('settings.shortcuts.everywhere')} hint={t('settings.shortcuts.everywhereHint')}>
          <Toggle checked={everywhere} onChange={setEverywhere} />
        </Row>
      </Group>
      <p className="px-1 text-[11.5px] leading-relaxed text-[var(--text-tertiary)]">{t('settings.shortcuts.remapHint')}</p>
    </>
  )
}

// ── About ────────────────────────────────────────────────────────────────

function About({ version, onClose }: { version: string; onClose: () => void }) {
  const { t } = useTranslation()
  const release = releaseToShow(version)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  const checkUpdates = async () => {
    setBusy(true)
    setMsg(t('settings.about.checking'))
    try {
      const update = await getUpdate()
      setBusy(false)
      if (!update) return setMsg(t('settings.about.upToDate'))
      // The toast flow downloads it and offers Relaunch / Later.
      setMsg('')
      onClose()
      runUpdate(update)
    } catch {
      setBusy(false)
      setMsg(t('settings.about.updateFailed'))
    }
  }

  const leave = (fn: () => void) => () => {
    onClose()
    fn()
  }

  return (
    <>
      <div className="flex items-center gap-4 rounded-[14px] border border-[var(--border)] bg-[var(--fill-1)] px-4 py-4">
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="text-[16px] font-bold tracking-[-0.4px] text-[var(--text-primary)]">{t('settings.version', { version })}</span>
          <span className="text-[12px] text-[var(--text-secondary)]">{t('settings.about.tagline')}</span>
        </div>
      </div>

      <Group title={t('settings.groups.updates')}>
        {IS_STORE ? (
          <Row label={t('settings.about.storeUpdates')} />
        ) : (
          <Row label={t('settings.about.checkUpdates')} hint={msg || undefined}>
            <button type="button" disabled={busy} onClick={() => checkUpdates()} className={btn}>
              {busy ? <Loader2 size={13} className="animate-spin" /> : t('settings.about.checkUpdates')}
            </button>
          </Row>
        )}
      </Group>

      {release && (
        <Group title={t('settings.about.whatsNewTitle', { version: release.version })}>
          <div className="flex flex-col gap-3 px-4 py-3.5">
            <ul className="flex flex-col gap-1.5">
              {release.notes.map(({ id, icon: Icon }) => (
                <li key={id} className="flex items-start gap-2.5 text-[12px] leading-relaxed text-[var(--text-secondary)]">
                  <Icon size={14} strokeWidth={1.7} className="mt-0.5 shrink-0 text-[var(--text-primary)]" />
                  {t(`whatsNew.${release.key}.notes.${id}`)}
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={leave(() => useTourStore.getState().openWhatsNew())}
                className="rounded-[8px] bg-[var(--accent)] px-3 py-1.5 text-[12px] font-semibold text-[var(--on-accent)]"
              >
                {t('settings.about.openWhatsNew')}
              </button>
              <button type="button" onClick={leave(() => useTourStore.getState().start('whatsnew'))} className={btn}>
                {t('settings.about.tourWhatsNew')}
              </button>
            </div>
          </div>
        </Group>
      )}

      <Group title={t('settings.groups.links')}>
        <div className="flex flex-wrap gap-2 px-4 py-3.5">
          <button
            type="button"
            onClick={() =>
              openUrl(
                IS_STORE ? 'ms-windows-store://review/?ProductId=9NL577X16L1N' : 'https://apps.microsoft.com/detail/9NL577X16L1N',
              ).catch(() => {})
            }
            className={cn(btn, 'inline-flex items-center gap-2')}
          >
            <span className="grid grid-cols-2 grid-rows-2 gap-[2px]">
              <i className="h-[6px] w-[6px] rounded-[1px]" style={{ background: '#f25022' }} />
              <i className="h-[6px] w-[6px] rounded-[1px]" style={{ background: '#7fba00' }} />
              <i className="h-[6px] w-[6px] rounded-[1px]" style={{ background: '#00a4ef' }} />
              <i className="h-[6px] w-[6px] rounded-[1px]" style={{ background: '#ffb900' }} />
            </span>
            {IS_STORE ? t('settings.about.rateStore') : t('settings.about.store')}
          </button>
          <button type="button" onClick={() => openUrl('https://github.com/Haris357/Layer-releases').catch(() => {})} className={btn}>
            {t('settings.about.github')}
          </button>
          <button
            type="button"
            onClick={() => openUrl('mailto:harisimran7857@gmail.com?subject=Layer%20feedback').catch(() => {})}
            className={btn}
          >
            {t('settings.about.feedback')}
          </button>
          <button type="button" onClick={leave(() => useTourStore.getState().start())} className={btn}>
            {t('settings.about.replayTour')}
          </button>
          {!IS_STORE && SUPPORT_ENABLED && (
            <button type="button" onClick={() => openUrl(SUPPORT_URL).catch(() => {})} className={btn}>
              {t('settings.about.support')}
            </button>
          )}
        </div>
      </Group>

      <div>
        <button
          type="button"
          onClick={() => quitApp().catch(() => {})}
          className="rounded-[8px] px-1 py-1 text-[12.5px] font-semibold text-[var(--danger)] transition-opacity hover:opacity-80"
        >
          {t('common.quit')}
        </button>
      </div>
    </>
  )
}
