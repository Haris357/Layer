import { useEffect } from 'react'
import { useSettingsStore } from '../store/settingsStore'
import { listen } from '@tauri-apps/api/event'
import i18n from '../lib/i18n'
import { setHotcorner, setPeekToggle } from '../lib/ipc'
import { useToastStore } from '../store/toastStore'

// Keeps the Rust hot-corner watcher in sync with the setting.
export function useHotcorner(): void {
  const enabled = useSettingsStore((s) => s.hotCorner)
  useEffect(() => {
    setHotcorner(enabled).catch(() => {})
  }, [enabled])
}

// Keeps the Rust Peek watcher in sync with hold/toggle mode, and says so when
// a toggle press pins Layer on top or sends it back to the desktop.
export function usePeekMode(): void {
  const toggle = useSettingsStore((s) => s.peekToggle)
  useEffect(() => {
    setPeekToggle(toggle).catch(() => {})
  }, [toggle])
  useEffect(() => {
    const un = listen<boolean>('peek-pinned', (e) => {
      useToastStore.getState().showToast({
        message: i18n.t(e.payload ? 'settings.peek.pinned' : 'settings.peek.unpinned'),
        icon: 'lock',
        duration: 2500,
      })
    })
    return () => {
      un.then((f) => f()).catch(() => {})
    }
  }, [])
}
