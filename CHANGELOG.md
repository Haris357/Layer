# Changelog

### v1.13.0 — 🫧 Liquid Glass, livelier Pebbles and a cleaner Settings
- 🫧 **Liquid Glass**: a new style in Settings → Appearance. Widgets, the toolbar and the Hub become frosted glass with your wallpaper blurred behind them, and switching styles plays a smooth reveal.
- 🪨 **Pebbles come alive**: your pebble reacts to your music, the weather, CPU and GPU load, todos, countdowns, calendar events, notifications and the time of day, with new hand-drawn outfits, props and effects. Double-click it and open "Try it" to see every reaction.
- ⚙️ **Settings, redesigned**: Settings now lives inside the Layer Hub, with its own sections (General, Appearance, Mouse pointer, Desktop & widgets, Screensaver, Shortcuts, About) and a clean layout that doesn't stretch on big screens.
- 🕰️ **Clock of clocks**: a new Clock style made of 24 little clocks whose hands spin into the time every minute.
- 🪟 **Translucent taskbar**: Clear, Blur or Acrylic, in Settings → Desktop & widgets. Powered by the free, open-source TranslucentTB, which Layer can install for you.
- 📌 **Peek toggle**: set Peek to Toggle in Settings → Shortcuts, and Ctrl+Shift+` keeps Layer above your apps until you press it again. Thanks to Equilph for the idea (#9).
- 🐛 **Fixes**: Pomodoro no longer loops or spams notifications after a session (thanks to albertsimonsen, #7), Calendar pop-ups open on the right monitor (#6), "Match accent to wallpaper" works with slideshow wallpapers, the currency Converter has a fallback when its rates source is down, and scrollbars are gone everywhere.


### v1.12.1 — ✏️ A real whiteboard, a smarter clipboard and Quick Paste
- ✏️ **Whiteboard**: the Idea board is now a full whiteboard. Pen, highlighter, shapes, text, sticky notes, images and a laser pointer, with pages, export to PNG/SVG and full screen. Drag the dots on any item to connect it to anything else.
- 📋 **Clipboard, upgraded**: text, links, colours, code, images and files, each as its own card, with the app it came from. Filters, pinboards, "copy as" transforms and multi-select. Password managers are never recorded.
- ⚡ **Quick Paste**: press **Win+Shift+V** in any app to search your clipboard history and paste straight into where you were.
- 🌦️ **Weather that moves**: animated scenes for every condition, day and night.
- 🖱️ **Mouse pointers**: 9 cursor themes in 5 sizes, 40 cursors each, in Settings → Appearance. Layer's own cursors switch to match.
- 🔍 **UI scale**: make Layer bigger or smaller (75–125%) for any screen.
- 🙈 **Hide the nub**: a toggle in Settings → General.
- 🎮 **GPU in System**: usage, temperature and VRAM.
- 📐 **Widgets never clip**: every widget's minimum size now fits its content.
- 🐛 **Fixes**: Show desktop no longer flickers on Windows 10, waking from the screensaver no longer leaves a grey screen, Calendar moves to the new day after midnight, and Countdowns land at your local midnight.


### v1.12.0 — ✨ Layer Hub, Desktop Pebbles and a calmer desktop
- 🧭 **Layer Hub**: pull the toolbar down to open it. Every widget with a live demo, plus Spaces, Notifications and Settings, in one sheet that hangs from the bar.
- 👆 **Pull to open**: a short pull on the Layer pill opens the toolbar; keep pulling and the Hub follows your cursor down. Push it back up to close.
- 🪨 **Desktop Pebbles**: a little companion that hops across your widgets. Grab it, throw it, watch it bounce. It naps when you step away.
- 🧹 **A cleaner toolbar**: related widgets now share one icon (34 down to 24). Pick a style from it: Clock → World clock, Calendar → Year progress or Countdown, Notes → Sticky note or Idea board, and more.
- ⏱️ **Screen Time**: see how long you spent in each app today, tracked privately on your PC.
- 📅 **Year progress**: how much of the year, month or week has passed, inside the Calendar.
- 🖥️ **Widgets stay put**: unplugging a monitor no longer scatters your layout, and widgets go back when you plug it in. File Explorer refreshes and Show desktop no longer hide or pile up your widgets.
- 🎓 **A guided tour** for new users, and a "What's new" tour after each update.
- 🐛 **Fixes**: countdowns now use your local time, calendar events open on the right day, typing works in every widget, and full-screen Notes keeps the taskbar clickable.


### v1.11.2 — 🩹 Fix: Layer freezing after copying certain file paths
- 🐛 **No more freezes from the clipboard** — copying a Windows file path that ends in a line number (like `C:\project\app.ts:142`) could freeze Layer completely, and the freeze came back every time Layer restarted. Fixed — and if you were stuck, this update unfreezes Layer on its own; you don't need to clear anything.
- 📋 **File paths with line numbers are recognized** — the Clipboard widget now shows paths like `app.ts:142` as paths.
- 🛡️ **Hardened everywhere** — we checked every pattern Layer uses on text you copy or type and fixed six more that could slow it down on very long or unusual text. A new automatic check now stops this kind of bug from ever shipping again.


### v1.11.1 — 🩹 Fixes from your feedback: virtual desktops, flicker, shortcuts and YouTube
- 🖥️ **Works with multiple virtual desktops** — Layer now shows on every desktop instead of opening on one you weren't looking at (which made it seem like nothing happened).
- ✨ **No more flickering** — fixed the screen blinking some people saw, especially alongside wallpaper apps like Lively or Wallpaper Engine.
- ⌨️ **Shortcuts no longer take over other apps** — Layer's shortcuts now only work while you're on the desktop, so your other apps get their key combos back. Want them everywhere? Turn on **Settings → Shortcuts → Work in every app**.
- ▶️ **YouTube works in the Web embed widget again** — fixed "Error 153", and Shorts and live links work too.
- 🌙 **The screensaver is now opt-in** — it's off by default on new installs, and uninstalling Layer now properly removes it from Windows.


### v1.11.0 — 🎛️ Five new widgets, network stats and a top bar that fits any screen
- 🎚️ **New: Volume Mixer** — a live slider and mute button for every app that's playing sound, plus your master volume. No more digging through Windows Settings.
- ⚡ **New: Quick Toggles** — dark mode, hide desktop icons, Night light, empty the Recycle Bin and lock your PC, one click each.
- 📦 **New: App Updates** — see which of your apps have updates waiting and install them one at a time or all at once, right from your desktop. Hide the ones you don't care about.
- ☕ **New: Keep Awake** — stop your PC from sleeping until you turn it off, or for 30 min, 1 h or 2 h. Optionally keeps the screen on too.
- 📷 **New: Camera** — a live mirror of your webcam, handy for a quick check before a call.
- 📶 **Network in Stats** — the Stats widget now shows live download and upload speed with a small graph and totals for the session. Every row can be shown or hidden from its settings.
- 🧭 **The top bar fits any screen** — the widget icons now scroll sideways (mouse wheel, the arrows, or click and drag), so the bar no longer runs off the edge on smaller screens.
- 🐛 **Widgets stay where you put them** — fixed widgets jumping to your first monitor and stacking on top of each other whenever File Explorer refreshed or the screen flickered.
- 🪟 **Only one Layer at a time** — opening Layer again no longer starts a second copy on top of the first.
- ⭐ **Rate and send feedback from Settings** — Settings → About now takes you straight to the Store's review page, and has a Give Feedback button.


### v1.10.0 — 🎯 Quick Capture now works over any app, plus Hide All and monitor profiles
- 🐛 **Quick Capture (Ctrl+Shift+N) now pops up over whatever you're using** — it was rendering behind other windows instead of on top, so it only ever seemed to work with nothing else open. Fixed.
- 🙈 **New: Hide everything, instantly** — `Ctrl+Shift+H` hides the whole canvas in one press (handy in public or before a screen share); press again to bring it back. Remappable in Settings → Shortcuts.
- 🖥️ **New: Layer remembers your setup** — switch between your office multi-monitor rig and your laptop, and Layer automatically switches to whichever Space you last used with that exact monitor setup. Fully automatic, nothing to configure.
- 📏 **New: Quick size presets** — right-click any widget for Small/Medium/Large sizing, scaled sensibly for that widget type.
- ✨ Reduced a visual flicker when adding new widgets.
- 🧹 Removed cloud sync and "export canvas as image." Everything now stays local — one less thing to configure, and one less service Layer depends on.


### v1.9.0 — 🗓️ Week start, shortcut fixes & a context-menu fix
- 🗓️ **Choose your week start** — the Calendar can now start the week on **Monday or Sunday**. Set it in the Calendar widget's settings gear; the month grid, week view and headers all follow.
- ⌨️ **Rebinding shortcuts actually works** — while you're setting a new shortcut, Layer now frees up its keys so any combo (even Ctrl+Shift+S/N/E) is captured correctly. The Shortcuts screen also explains how it works.
- 🖱️ **Context menu closes properly** — the right-click widget menu now closes when you click anywhere on the desktop, not just on another widget.


### v1.8.0 — ⌨️ Remap or disable any keyboard shortcut
- ⌨️ **Rebind every shortcut** — the edit-mode toggle, Quick capture, Cycle spaces and Preview screensaver can all be set to whatever key combo you like, in **Settings → Shortcuts**.
- 🚫 **Turn shortcuts off** — disable any of the secondary shortcuts so they no longer clash with other apps (e.g. Ctrl+Shift+S vs "Save As"). A disabled shortcut fully frees its keys system-wide.
- 🧠 **Your bindings stick** — custom shortcuts now persist correctly across restarts.


### v1.7.2 — 🩹 Fix top-bar flicker
- ✨ **No more flicker** — the top bar no longer strobes/blinks while the widget menu is expanded (it was most visible in dark mode). The open/close animation is unchanged.


### v1.7.1 — 🌍 Fuller translations & localized dates
- 🗓️ **Localized dates everywhere** — the Clock, World Clock and Calendar now show day and month names in your selected language.
- 🖱️ **Translated right-click menu** — the widget context menu (Duplicate, Bring to front, Color, Theme…) is now fully translated.
- 💬 **Everything else translated too** — toasts, notifications, the command palette, dialogs, cloud-sync messages and the screensaver now follow your language. If something was still showing in English, it shouldn't be anymore.


### v1.7.0 — 🌍 Layer speaks your language
- 🌍 **9 languages** — Layer's whole interface is now translated into English, Español, Français, Deutsch, Português (BR), Italiano, Русский, 简体中文 and 日本語. Pick yours in **Settings → General → Language**; it switches instantly.
- 💬 **Consistent tooltips everywhere** — every interactive button across all widgets now shows the same clean hover tooltip, so nothing is a mystery.
- 🧹 **Send-to-back / bring-to-front fixed** — widget layering now always behaves correctly; a widget can never get "stuck" behind the desktop again (and any layout already affected heals itself).
- 🩹 **Cleaner uninstall** — uninstalling Layer now also removes its screensaver, so it never lingers after the app is gone.


### v1.4.2 — Multi‑monitor, new widgets & stability
- 🖥️ **Multi‑monitor, sorted** — the pill & menu bar always sit on your primary screen (never the gap between mismatched monitors), **Settings is draggable**, all modals/palettes open on a real screen, and the desktop **auto‑extends to a monitor you plug in** (no restart).
- 🗄️ **Shelf** widget — drag any file/image/video onto it to stash it (hidden folder) with thumbnails; open, reveal, or remove anytime.
- 👋 **Greeting** widget — an ever‑changing greeting with your name (100+ lines, time‑of‑day aware) in Classic / Serif / Gradient styles.
- 💽 **Disk Info** widget — pick any drive for capacity, type (SSD/HDD), filesystem, and **live read / write / active** like Task Manager.
- 🎚️ **Now Playing rebuilt** — reliable, self‑healing media engine that can never freeze.
- 🧊 **Stability** — app‑wide freeze hardening; **quitting from the tray is instant**; Stats' combined drives now labelled **Storage**.

### v1.4.1 — A smoother update experience
- Updates **download quietly in the background** with live progress on the toast.
- When ready, **you choose when to restart** — Relaunch or Later. No more surprise "not responding" restarts.

### v1.4.0 — Spaces, Freewrite & calmer focus
- ✨ **Spaces** — multiple widget layouts; switch with `Ctrl+Shift+E` or the top‑left hot corner. **Peek** at your desktop with `Ctrl+Shift+` `` ` ``.
- 🖊️ **Freewrite** in Notes — timed, no‑backspace writing with a live word count.
- 🎧 **Ambient sounds** in Pomodoro (rain/ocean/forest/fireplace), gentle UI sounds, and rock‑solid background timers.
- 🌤️ **Wallpaper‑accent theming**, ambient/weather background effects, and **Use my location** in Weather.
- 🖥️ **Screensaver** styles (Ambient/Minimal/Quote) with live weather + now‑playing, per‑monitor.
- 📋 **Smart Clipboard** formatting (links, paths, code, JSON, colors…), new **Web embed** widget, redesigned **Calendar** week view.
- 💅 Silky‑smooth typing, custom tooltips, tabbed Settings with a Shortcuts section, per‑widget opacity.

### v1.3.2 — Interactive toasts
- One‑tap **update**, **undo** deletes, handy follow‑up actions, and calendar/focus reminders — all from the toast.
- Toasts no longer clip behind the taskbar; smoother animation.

### v1.3.1 — Screensaver fix
- The screensaver now fills the **entire screen** on high‑DPI / scaled displays.

### v1.3.0 — Screensaver & smarter location
- ✨ Layer can run as your **Windows screensaver** — clock, date, weather, now‑playing over an ambient backdrop. Toggle in Settings; preview with `Ctrl+Shift+S`.
- 📍 Weather gains **Use my location** with accurate system‑based location.

### v1.2.0 — Notifications, calendar & more widgets
- 🆕 **Pomodoro**, **Sticky notes**, **Inbox** + `Ctrl+Shift+N` quick‑capture, **Clipboard history**.
- 🔔 **Notifications** centre, 📅 full **Calendar** (month/week/day, recurring events), and 🖥️ **multi‑monitor** canvas.
- 🪟 **Desktop‑pinned** — Layer stays attached to the desktop and never steals focus.

### v1.1.0
- Template sharing: ZIP export/import + publish to the Space Gallery.

### v1.0.0
- First public release of Layer. 🎉
