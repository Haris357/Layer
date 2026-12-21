use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::{Duration, Instant};
use tauri::{App, Emitter, Manager, WebviewWindow};

// Hot corner: flicking to the top-left corner cycles spaces.
static HOTCORNER: AtomicBool = AtomicBool::new(false);

pub fn set_hotcorner(on: bool) {
    HOTCORNER.store(on, Ordering::Relaxed);
}

// Peek mode. Hold (default): Layer floats above apps only while Ctrl+Shift+`
// is held. Toggle: each press flips it, so it can stay on top of everything
// (asked for in issue #9, for shells like WacOS that cover the desktop layer).
static PEEK_TOGGLE: AtomicBool = AtomicBool::new(false);
static PEEK_PINNED: AtomicBool = AtomicBool::new(false);

pub fn set_peek_toggle(on: bool) {
    PEEK_TOGGLE.store(on, Ordering::Relaxed);
    if !on {
        PEEK_PINNED.store(false, Ordering::Relaxed);
    }
}

// True while the given virtual key is physically held down.
#[cfg(target_os = "windows")]
fn key_down(vk: i32) -> bool {
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::GetAsyncKeyState;
    unsafe { (GetAsyncKeyState(vk) as u16 & 0x8000) != 0 }
}
#[cfg(not(target_os = "windows"))]
fn key_down(_vk: i32) -> bool {
    false
}

#[derive(Default)]
pub struct HitState {
    pub regions: Vec<[i32; 4]>,
    pub force: bool,
}

pub type SharedHits = Arc<Mutex<HitState>>;

pub fn setup_window(app: &App) -> Result<(), Box<dyn std::error::Error>> {
    let hits: SharedHits = Arc::new(Mutex::new(HitState::default()));
    app.manage(hits.clone());

    if let Some(window) = app.get_webview_window("main") {
        let _ = window.set_skip_taskbar(true);
        let _ = window.set_ignore_cursor_events(true);
        resize_to_virtual_desktop(&window);
        show_on_all_desktops(&window);
        set_noactivate(&window, true);
        set_layer(&window, false);
        start_hit_poll(window, hits);
    }
    Ok(())
}

// Toggles the WS_EX_NOACTIVATE extended window style. With it on, clicking
// a Layer widget never steals focus from whatever app the user was on —
// the foreground app stays foreground. We turn it off in edit mode so
// keyboard input (typing in notes, journal, etc.) works.
#[cfg(target_os = "windows")]
fn set_noactivate(window: &WebviewWindow, enabled: bool) {
    use windows_sys::Win32::Foundation::HWND;
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        GetWindowLongPtrW, SetWindowLongPtrW, GWL_EXSTYLE, WS_EX_NOACTIVATE,
    };
    let hwnd: HWND = match window.hwnd() {
        Ok(handle) => handle.0 as HWND,
        Err(_) => return,
    };
    unsafe {
        let cur = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
        let flag = WS_EX_NOACTIVATE as isize;
        let next = if enabled { cur | flag } else { cur & !flag };
        if next != cur {
            SetWindowLongPtrW(hwnd, GWL_EXSTYLE, next);
        }
    }
}

#[cfg(not(target_os = "windows"))]
fn set_noactivate(_window: &WebviewWindow, _enabled: bool) {}

// Windows assigns ordinary windows to one virtual desktop, so Layer could
// open on a desktop the user wasn't looking at. Tool windows belong to no
// desktop and show on all of them. The shell decides this when the window is
// shown, so hide it, change the style, and let set_layer show it again.
#[cfg(target_os = "windows")]
fn show_on_all_desktops(window: &WebviewWindow) {
    use windows_sys::Win32::Foundation::HWND;
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        GetWindowLongPtrW, SetWindowLongPtrW, ShowWindow, GWL_EXSTYLE, SW_HIDE,
        WS_EX_APPWINDOW, WS_EX_TOOLWINDOW,
    };
    let hwnd: HWND = match window.hwnd() {
        Ok(handle) => handle.0 as HWND,
        Err(_) => return,
    };
    unsafe {
        let cur = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
        let next = (cur | WS_EX_TOOLWINDOW as isize) & !(WS_EX_APPWINDOW as isize);
        if next != cur {
            ShowWindow(hwnd, SW_HIDE);
            SetWindowLongPtrW(hwnd, GWL_EXSTYLE, next);
        }
    }
}

#[cfg(not(target_os = "windows"))]
fn show_on_all_desktops(_window: &WebviewWindow) {}

// Returns (x, y, width, height) of the entire virtual desktop (the union
// of every connected monitor). On a single-monitor machine this collapses
// to the primary screen.
#[cfg(target_os = "windows")]
pub fn virtual_screen_rect() -> (i32, i32, i32, i32) {
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        GetSystemMetrics, SM_CXVIRTUALSCREEN, SM_CYVIRTUALSCREEN,
        SM_XVIRTUALSCREEN, SM_YVIRTUALSCREEN,
    };
    unsafe {
        (
            GetSystemMetrics(SM_XVIRTUALSCREEN),
            GetSystemMetrics(SM_YVIRTUALSCREEN),
            GetSystemMetrics(SM_CXVIRTUALSCREEN),
            GetSystemMetrics(SM_CYVIRTUALSCREEN),
        )
    }
}

#[cfg(not(target_os = "windows"))]
pub fn virtual_screen_rect() -> (i32, i32, i32, i32) {
    (0, 0, 1920, 1080)
}

#[cfg(target_os = "windows")]
fn resize_to_virtual_desktop(window: &WebviewWindow) {
    use windows_sys::Win32::Foundation::HWND;
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        SetWindowPos, SWP_NOACTIVATE, SWP_NOZORDER,
    };
    let hwnd: HWND = match window.hwnd() {
        Ok(handle) => handle.0 as HWND,
        Err(_) => return,
    };
    let (x, y, w, h) = virtual_screen_rect();
    unsafe {
        SetWindowPos(
            hwnd,
            std::ptr::null_mut(),
            x,
            y,
            w,
            h,
            SWP_NOACTIVATE | SWP_NOZORDER,
        );
    }
}

#[cfg(not(target_os = "windows"))]
fn resize_to_virtual_desktop(_window: &WebviewWindow) {}

// Layer always sits at the bottom of the z-order — a true desktop layer.
// `front` is now just a no-op hint: edit/view mode is purely a UI state in
// the canvas, never a window-level change. The window is always
// NOACTIVATE so clicking widgets never claims focus from your apps, and
// we never call SetForegroundWindow / HWND_TOP.
#[cfg(target_os = "windows")]
pub fn set_layer(window: &WebviewWindow, _front: bool) {
    use windows_sys::Win32::Foundation::HWND;
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        SetWindowPos, ShowWindow, HWND_BOTTOM, SWP_NOACTIVATE, SW_SHOWNOACTIVATE,
    };
    let hwnd: HWND = match window.hwnd() {
        Ok(handle) => handle.0 as HWND,
        Err(_) => return,
    };
    set_noactivate(window, true);
    unsafe {
        // Make sure the window is visible (un-minimized) but without taking
        // focus, then pin to bottom.
        ShowWindow(hwnd, SW_SHOWNOACTIVATE);
        let (x, y, w, h) = virtual_screen_rect();
        SetWindowPos(hwnd, HWND_BOTTOM, x, y, w, h, SWP_NOACTIVATE);
    }
}

#[cfg(not(target_os = "windows"))]
pub fn set_layer(_window: &WebviewWindow, _front: bool) {}

// Quick Capture needs the exact opposite of `set_layer`: real, temporary OS
// focus so the popup is actually visible and typeable OVER whatever app the
// user is currently in — not pinned at the bottom of the z-order like normal
// desktop-layer mode. NOACTIVATE has to come off first (a NOACTIVATE window
// cannot be made the OS foreground window at all), then we bring it forward
// the same proven way the screensaver already does. Call `set_layer` again
// when the capture popup closes to restore normal pinned-to-bottom behaviour.
#[cfg(target_os = "windows")]
pub fn focus_capture_window(window: &WebviewWindow) {
    use windows_sys::Win32::Foundation::HWND;
    use windows_sys::Win32::UI::WindowsAndMessaging::{SetForegroundWindow, ShowWindow, SW_SHOW};
    let _ = window.unminimize();
    set_noactivate(window, false);
    let hwnd: HWND = match window.hwnd() {
        Ok(h) => h.0 as HWND,
        Err(_) => return,
    };
    unsafe {
        ShowWindow(hwnd, SW_SHOW);
        SetForegroundWindow(hwnd);
    }
    let _ = window.set_focus();
}

#[cfg(not(target_os = "windows"))]
pub fn focus_capture_window(_window: &WebviewWindow) {}

#[cfg(target_os = "windows")]
fn cursor_pos() -> (i32, i32) {
    use windows_sys::Win32::Foundation::POINT;
    use windows_sys::Win32::UI::WindowsAndMessaging::GetCursorPos;
    let mut point = POINT { x: 0, y: 0 };
    unsafe {
        GetCursorPos(&mut point);
    }
    (point.x, point.y)
}

#[cfg(not(target_os = "windows"))]
fn cursor_pos() -> (i32, i32) {
    (0, 0)
}

// Screensaver mode: the same window, repurposed to sit on top of everything,
// span all monitors, and take input (so any key/mouse can dismiss it). The
// opposite of the normal desktop-pinned behaviour — so we skip the hit poll
// and never push it to the bottom.
pub fn setup_screensaver(app: &App) -> Result<(), Box<dyn std::error::Error>> {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.set_skip_taskbar(true);
        set_noactivate(&window, false); // we want focus + key/mouse input
        let _ = window.set_ignore_cursor_events(false);
        // True fullscreen via Tauri so it fills the whole monitor at native
        // resolution regardless of display scaling (manual sizing landed at the
        // logical, not physical, size on scaled displays).
        let _ = window.set_fullscreen(true);
        set_topmost(&window, true);
        let _ = window.show();
        let _ = window.set_focus();
        bring_to_front(&window);
        // Cover every other display too, so no monitor shows the desktop.
        spawn_extra_screensaver_windows(app, &window);
    }
    // OS-level failsafe: dismiss on any input even if the webview never loads,
    // so the screensaver can never get "stuck" on screen.
    start_screensaver_input_watch();
    Ok(())
}

// Opens a fullscreen screensaver window on each display other than the one the
// main window already covers. All windows live in this one process, so the
// single input watcher dismisses them all at once.
#[cfg(target_os = "windows")]
fn spawn_extra_screensaver_windows(app: &App, main: &WebviewWindow) {
    let primary = main.primary_monitor().ok().flatten().map(|m| {
        let p = m.position();
        (p.x, p.y)
    });
    let monitors = match main.available_monitors() {
        Ok(m) => m,
        Err(_) => return,
    };
    for (i, m) in monitors.iter().enumerate() {
        let pos = m.position();
        // Skip the primary monitor — the main window already covers it.
        if Some((pos.x, pos.y)) == primary {
            continue;
        }
        let label = format!("ss-{i}");
        let built = tauri::WebviewWindowBuilder::new(
            app,
            label,
            tauri::WebviewUrl::App("index.html".into()),
        )
        .transparent(true)
        .decorations(false)
        .skip_taskbar(true)
        .focused(false)
        .visible(false)
        .build();
        if let Ok(w) = built {
            let _ = w.set_position(tauri::PhysicalPosition::new(pos.x, pos.y));
            let _ = w.set_fullscreen(true);
            set_topmost(&w, true);
            let _ = w.show();
        }
    }
}

#[cfg(not(target_os = "windows"))]
fn spawn_extra_screensaver_windows(_app: &App, _main: &WebviewWindow) {}

// Watches for any mouse movement, mouse button, or key press and exits the
// process — independent of the webview's own dismiss handler.
#[cfg(target_os = "windows")]
fn start_screensaver_input_watch() {
    use windows_sys::Win32::Foundation::POINT;
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::GetAsyncKeyState;
    use windows_sys::Win32::UI::WindowsAndMessaging::GetCursorPos;
    thread::spawn(|| {
        // Grace period + baseline so the launch click/move doesn't dismiss it.
        thread::sleep(Duration::from_millis(900));
        let mut base = POINT { x: 0, y: 0 };
        unsafe {
            GetCursorPos(&mut base);
        }
        loop {
            thread::sleep(Duration::from_millis(60));
            unsafe {
                let mut p = POINT { x: 0, y: 0 };
                GetCursorPos(&mut p);
                let moved = (p.x - base.x).abs() > 6 || (p.y - base.y).abs() > 6;
                let mut key_down = false;
                for vk in 1..=254i32 {
                    if (GetAsyncKeyState(vk) as u16 & 0x8000) != 0 {
                        key_down = true;
                        break;
                    }
                }
                if moved || key_down {
                    instant_exit();
                }
            }
        }
    });
}

#[cfg(not(target_os = "windows"))]
fn start_screensaver_input_watch() {}

/// Leave the screensaver *now*. `process::exit` runs the WebView2 shutdown
/// hooks, which can wait on the browser helper processes while the
/// half-torn-down windows stay on screen — users saw a grey screen for ~30 s
/// (or until Ctrl+Alt+Del). Hide every window of ours first so the desktop is
/// back instantly, then terminate without the slow teardown.
#[cfg(target_os = "windows")]
pub fn instant_exit() -> ! {
    use windows_sys::core::BOOL;
    use windows_sys::Win32::Foundation::{HWND, LPARAM};
    use windows_sys::Win32::System::Threading::{GetCurrentProcess, GetCurrentProcessId, TerminateProcess};
    use windows_sys::Win32::UI::WindowsAndMessaging::{EnumWindows, GetWindowThreadProcessId, ShowWindow, SW_HIDE};
    unsafe extern "system" fn hide_ours(hwnd: HWND, pid: LPARAM) -> BOOL {
        let mut owner = 0u32;
        GetWindowThreadProcessId(hwnd, &mut owner);
        if owner as LPARAM == pid {
            ShowWindow(hwnd, SW_HIDE);
        }
        1
    }
    unsafe {
        EnumWindows(Some(hide_ours), GetCurrentProcessId() as LPARAM);
        TerminateProcess(GetCurrentProcess(), 0);
    }
    std::process::exit(0)
}
#[cfg(not(target_os = "windows"))]
pub fn instant_exit() -> ! {
    std::process::exit(0)
}

#[cfg(target_os = "windows")]
fn set_topmost(window: &WebviewWindow, on: bool) {
    use windows_sys::Win32::Foundation::HWND;
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        SetWindowPos, HWND_NOTOPMOST, HWND_TOPMOST, SWP_NOACTIVATE, SWP_NOMOVE,
        SWP_NOSIZE,
    };
    let hwnd: HWND = match window.hwnd() {
        Ok(h) => h.0 as HWND,
        Err(_) => return,
    };
    let after = if on { HWND_TOPMOST } else { HWND_NOTOPMOST };
    unsafe {
        SetWindowPos(
            hwnd,
            after,
            0,
            0,
            0,
            0,
            SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE,
        );
    }
}

#[cfg(not(target_os = "windows"))]
fn set_topmost(_window: &WebviewWindow, _on: bool) {}

#[cfg(target_os = "windows")]
fn bring_to_front(window: &WebviewWindow) {
    use windows_sys::Win32::Foundation::HWND;
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        SetForegroundWindow, ShowWindow, SW_SHOW,
    };
    let hwnd: HWND = match window.hwnd() {
        Ok(h) => h.0 as HWND,
        Err(_) => return,
    };
    unsafe {
        ShowWindow(hwnd, SW_SHOW);
        SetForegroundWindow(hwnd);
    }
}

#[cfg(not(target_os = "windows"))]
fn bring_to_front(_window: &WebviewWindow) {}

// Polls the cursor and toggles per-region click-through, AND continuously
// snaps the window to the bottom of the z-order so Layer is pinned to the
// desktop — it can never float above another app, even momentarily.
fn start_hit_poll(window: WebviewWindow, hits: SharedHits) {
    thread::spawn(move || {
        let mut ignoring = true;
        // Hot-corner dwell tracking: when the cursor entered the corner, and
        // whether we've already fired for this dwell. A timed dwell (not an
        // instant flick) prevents accidental bumps from cycling spaces.
        let mut corner_since: Option<Instant> = None;
        let mut corner_fired = false;
        let mut was_peek = false;
        let mut was_combo = false;
        // Track the virtual desktop so we can re-cover it when a monitor is
        // plugged in / removed / rearranged — no app restart needed.
        let mut last_vrect = virtual_screen_rect();
        let mut tick: u32 = 0;
        loop {
            tick = tick.wrapping_add(1);
            // ~once a second, re-fit the window to the virtual desktop if it
            // changed (cheap; mirrors the SetWindowPos we already do here).
            if tick % 125 == 0 {
                let v = virtual_screen_rect();
                if v != last_vrect {
                    last_vrect = v;
                    resize_to_virtual_desktop(&window);
                }
            }
            let (cx, cy) = cursor_pos();
            let (ox, oy) = match window.outer_position() {
                Ok(p) => (p.x, p.y),
                Err(_) => (0, 0),
            };
            let lx = cx - ox;
            let ly = cy - oy;
            let inside = {
                let state = hits.lock().unwrap();
                state.force
                    || state.regions.iter().any(|r| {
                        lx >= r[0]
                            && lx < r[0] + r[2]
                            && ly >= r[1]
                            && ly < r[1] + r[3]
                    })
            };
            let want_ignore = !inside;
            if want_ignore != ignoring {
                let _ = window.set_ignore_cursor_events(want_ignore);
                ignoring = want_ignore;
            }

            // Peek: hold Ctrl+Shift+` to float Layer above apps; release to
            // send it back to the desktop. Polled (not a global hotkey) so the
            // hold/release is reliable and doesn't steal the combo from apps.
            let combo =
                key_down(0x11) && key_down(0x10) && key_down(0xC0); // Ctrl+Shift+`
            let peek = if PEEK_TOGGLE.load(Ordering::Relaxed) {
                // flip once per press (not every tick while held)
                if combo && !was_combo {
                    let pinned = !PEEK_PINNED.load(Ordering::Relaxed);
                    PEEK_PINNED.store(pinned, Ordering::Relaxed);
                    let _ = window.emit("peek-pinned", pinned);
                }
                PEEK_PINNED.load(Ordering::Relaxed)
            } else {
                combo
            };
            was_combo = combo;
            if peek {
                set_topmost(&window, true);
            } else {
                // Re-pin to the bottom every tick (faster than the eye can
                // resolve). Clear topmost first when leaving a peek.
                if was_peek {
                    set_topmost(&window, false);
                }
                enforce_ex_style(&window);
                keep_in_desktop_layer(&window);
            }
            was_peek = peek;

            // Hot corner: PARK the cursor in the top-left corner for ~300ms to
            // cycle spaces — a deliberate dwell, not a flick, so an accidental
            // bump into the corner never switches your space behind your back.
            if HOTCORNER.load(Ordering::Relaxed) {
                let in_corner = cx <= ox + 4 && cy <= oy + 4;
                if in_corner {
                    match corner_since {
                        None => corner_since = Some(Instant::now()),
                        Some(t) => {
                            if !corner_fired && t.elapsed() >= Duration::from_millis(300) {
                                let _ = window.emit("cycle-space", ());
                                corner_fired = true;
                            }
                        }
                    }
                } else {
                    corner_since = None;
                    corner_fired = false;
                }
            } else {
                corner_since = None;
                corner_fired = false;
            }

            thread::sleep(Duration::from_millis(8));
        }
    });
}

// True if a real app window sits below Layer in the z-order — the only case
// that needs fixing. Calling SetWindowPos(HWND_BOTTOM) unconditionally every
// tick fought Explorer and wallpaper engines (which also keep their windows at
// the bottom) and made the whole screen flicker.
#[cfg(target_os = "windows")]
unsafe fn app_window_below(hwnd: windows_sys::Win32::Foundation::HWND) -> bool {
    use windows_sys::Win32::Graphics::Dwm::{DwmGetWindowAttribute, DWMWA_CLOAKED};
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        GetClassNameW, GetWindow, GetWindowLongPtrW, IsIconic, IsWindowVisible, GWL_EXSTYLE,
        GW_HWNDNEXT, WS_EX_TOOLWINDOW,
    };
    let mut next = GetWindow(hwnd, GW_HWNDNEXT);
    let mut checked = 0;
    while !next.is_null() && checked < 256 {
        checked += 1;
        let candidate = next;
        next = GetWindow(candidate, GW_HWNDNEXT);
        if IsWindowVisible(candidate) == 0 || IsIconic(candidate) != 0 {
            continue;
        }
        // Tool windows (other desktop widgets, overlays) aren't apps.
        if GetWindowLongPtrW(candidate, GWL_EXSTYLE) & WS_EX_TOOLWINDOW as isize != 0 {
            continue;
        }
        // Cloaked = on another virtual desktop, or a suspended UWP frame.
        let mut cloaked: u32 = 0;
        let hr = DwmGetWindowAttribute(
            candidate,
            DWMWA_CLOAKED as u32,
            &mut cloaked as *mut u32 as *mut _,
            4,
        );
        if hr >= 0 && cloaked != 0 {
            continue;
        }
        let mut buf = [0u16; 64];
        let len = GetClassNameW(candidate, buf.as_mut_ptr(), buf.len() as i32);
        let class = String::from_utf16_lossy(&buf[..len.max(0) as usize]);
        if class == "Progman" || class == "WorkerW" {
            continue;
        }
        return true;
    }
    false
}

// Keep TOOLWINDOW (show on every virtual desktop) and never APPWINDOW. One
// GetWindowLongPtr per tick; writes only when tao has reset them.
// NOACTIVATE is deliberately NOT enforced here: the window must be able to
// take keyboard focus so you can type into notes and fields. Forcing it on
// every tick made every text input in every widget dead.
#[cfg(target_os = "windows")]
fn enforce_ex_style(window: &WebviewWindow) {
    use windows_sys::Win32::Foundation::HWND;
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        GetWindowLongPtrW, SetWindowLongPtrW, GWL_EXSTYLE, WS_EX_APPWINDOW, WS_EX_TOOLWINDOW,
    };
    let hwnd: HWND = match window.hwnd() {
        Ok(handle) => handle.0 as HWND,
        Err(_) => return,
    };
    unsafe {
        let cur = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
        let want = (cur | WS_EX_TOOLWINDOW as isize) & !(WS_EX_APPWINDOW as isize);
        if want != cur {
            SetWindowLongPtrW(hwnd, GWL_EXSTYLE, want);
        }
    }
}
#[cfg(not(target_os = "windows"))]
fn enforce_ex_style(_window: &WebviewWindow) {}

// Layer's home is directly above the desktop window: under every app, over
// the wallpaper and icons. Two things knock it out of place:
//  - "Show desktop" (Win+D / the taskbar corner) raises the desktop above
//    everything, Layer included, so the widgets vanished;
//  - an app window ending up below Layer.
// Either way, slot Layer back in just above the desktop window — never
// HWND_TOP (that would cover apps when you merely click the desktop) — and do
// nothing while it's already there, so nothing fights over the z-order.
#[cfg(target_os = "windows")]
fn keep_in_desktop_layer(window: &WebviewWindow) {
    use windows_sys::w;
    use windows_sys::Win32::Foundation::HWND;
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        FindWindowW, GetWindow, SetWindowPos, GW_HWNDPREV, HWND_BOTTOM, HWND_TOP,
        SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSENDCHANGING, SWP_NOSIZE,
    };
    let hwnd: HWND = match window.hwnd() {
        Ok(handle) => handle.0 as HWND,
        Err(_) => return,
    };
    // Churn guard. On some setups (mostly Windows 10, wallpaper engines)
    // Explorer re-raises the desktop every time we step above it during
    // "Show desktop", and the two of us trade places every tick — the widgets
    // flicker. If we've had to move more than a few times in one second it's
    // a fight we can't win: stay put for a few seconds, then try again.
    let now = churn_clock();
    if now < CHURN_PAUSE_UNTIL.load(Ordering::Relaxed) {
        return;
    }
    unsafe {
        let desktop = match desktop_window_above(hwnd) {
            Some(d) => d,
            None if app_window_below(hwnd) => FindWindowW(w!("Progman"), core::ptr::null()),
            None => return,
        };
        let insert_after = if desktop.is_null() {
            HWND_BOTTOM
        } else {
            // SetWindowPos puts us *below* insert_after, i.e. between the
            // window currently above the desktop and the desktop itself.
            let above = GetWindow(desktop, GW_HWNDPREV);
            if above == hwnd {
                return;
            }
            if above.is_null() {
                HWND_TOP
            } else {
                above
            }
        };
        SetWindowPos(
            hwnd,
            insert_after,
            0,
            0,
            0,
            0,
            SWP_NOACTIVATE | SWP_NOMOVE | SWP_NOSIZE | SWP_NOSENDCHANGING,
        );
    }
    // Count this move; too many in a second = Explorer is fighting back.
    if now.saturating_sub(CHURN_WINDOW_START.load(Ordering::Relaxed)) > 1000 {
        CHURN_WINDOW_START.store(now, Ordering::Relaxed);
        CHURN_COUNT.store(0, Ordering::Relaxed);
    }
    if CHURN_COUNT.fetch_add(1, Ordering::Relaxed) + 1 > CHURN_LIMIT {
        CHURN_PAUSE_UNTIL.store(now + CHURN_BACKOFF_MS, Ordering::Relaxed);
        CHURN_COUNT.store(0, Ordering::Relaxed);
    }
}
#[cfg(not(target_os = "windows"))]
fn keep_in_desktop_layer(_window: &WebviewWindow) {}

// Churn-guard state (see keep_in_desktop_layer). A real Show desktop needs one
// or two moves; more than this many in a second means we're in a fight.
const CHURN_LIMIT: u32 = 6;
const CHURN_BACKOFF_MS: u64 = 4000;
static CHURN_WINDOW_START: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(0);
static CHURN_COUNT: std::sync::atomic::AtomicU32 = std::sync::atomic::AtomicU32::new(0);
static CHURN_PAUSE_UNTIL: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(0);
fn churn_clock() -> u64 {
    static START: std::sync::OnceLock<Instant> = std::sync::OnceLock::new();
    START.get_or_init(Instant::now).elapsed().as_millis() as u64
}

// The shell's desktop window (Progman, or the WorkerW that hosts the icons on
// older layouts) if it is above Layer in the z-order. Only the window that
// actually holds the desktop icons counts: Windows 10 and wallpaper engines
// keep an extra, empty WorkerW around, and chasing that one made Layer trade
// places with Explorer over and over (flicker).
#[cfg(target_os = "windows")]
unsafe fn desktop_window_above(
    hwnd: windows_sys::Win32::Foundation::HWND,
) -> Option<windows_sys::Win32::Foundation::HWND> {
    use windows_sys::w;
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        FindWindowExW, GetClassNameW, GetWindow, IsWindowVisible, GW_HWNDPREV,
    };
    let mut prev = GetWindow(hwnd, GW_HWNDPREV);
    let mut checked = 0;
    while !prev.is_null() && checked < 512 {
        checked += 1;
        if IsWindowVisible(prev) != 0 {
            let mut buf = [0u16; 16];
            let len = GetClassNameW(prev, buf.as_mut_ptr(), buf.len() as i32);
            let class = String::from_utf16_lossy(&buf[..len.max(0) as usize]);
            let hosts_icons = || {
                !FindWindowExW(prev, core::ptr::null_mut(), w!("SHELLDLL_DefView"), core::ptr::null()).is_null()
            };
            if class == "Progman" || (class == "WorkerW" && hosts_icons()) {
                return Some(prev);
            }
        }
        prev = GetWindow(prev, GW_HWNDPREV);
    }
    None
}
