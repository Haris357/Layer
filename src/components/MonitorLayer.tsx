import type { ReactNode } from 'react'
import { useAnchorMonitor, useMonitorStore } from '../store/monitorStore'

// Positions its children within the primary monitor's rectangle, so overlays
// (modals, palettes) open on a real screen instead of the empty gap that can
// sit between mismatched/stacked monitors. Falls back to the full viewport
// when monitor info isn't available (e.g. running in a browser).
export function MonitorLayer({
  children,
  align = 'center',
  className = '',
  at,
}: {
  children: ReactNode
  align?: 'center' | 'start'
  className?: string
  // Open on the monitor containing this point (e.g. where a widget was
  // clicked) instead of the primary one.
  at?: { x: number; y: number } | null
}) {
  const anchor = useAnchorMonitor()
  const work = useMonitorStore((s) => s.work)
  const primary = (at && work.find((m) => at.x >= m.x && at.x < m.x + m.w && at.y >= m.y && at.y < m.y + m.h)) || anchor
  return (
    <div
      className={`absolute flex justify-center ${
        align === 'start' ? 'items-start' : 'items-center'
      } ${className}`}
      style={{
        left: primary ? primary.x : 0,
        top: primary ? primary.y : 0,
        width: primary ? primary.w : '100%',
        height: primary ? primary.h : '100%',
      }}
    >
      {children}
    </div>
  )
}
