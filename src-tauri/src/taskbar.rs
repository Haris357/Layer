// Translucent taskbar, done by TranslucentTB (free, open source, GPL-3.0:
// https://github.com/TranslucentTB/TranslucentTB). On Windows 11 the taskbar
// draws its own background, so making it clear needs code inside Explorer;
// TranslucentTB maintains that. Layer only installs it (winget), writes its
// settings.json and starts it. TranslucentTB watches that file and applies
// changes live. Layer never touches Explorer itself.

use serde::Serialize;
use serde_json::{json, Value};
use std::path::PathBuf;

pub const WINGET_ID: &str = "CharlesMilette.TranslucentTB";

#[derive(Serialize)]
pub struct Status {
    pub installed: bool,
    pub running: bool,
}

/// The package folder (named after the package family) under
/// %LOCALAPPDATA%\Packages, e.g. 28017CharlesMilette.TranslucentTB_xxxx.
fn package_dir() -> Option<PathBuf> {
    let base = PathBuf::from(std::env::var("LOCALAPPDATA").ok()?).join("Packages");
    std::fs::read_dir(&base).ok()?.flatten().map(|e| e.path()).find(|p| {
        p.is_dir()
            && p
                .file_name()
                .and_then(|n| n.to_str())
                .map(|n| n.to_ascii_lowercase().contains("translucenttb"))
                .unwrap_or(false)
    })
}

fn running() -> bool {
    use sysinfo::{ProcessRefreshKind, RefreshKind, System};
    let sys = System::new_with_specifics(RefreshKind::nothing().with_processes(ProcessRefreshKind::nothing()));
    sys.processes()
        .values()
        .any(|p| p.name().to_string_lossy().eq_ignore_ascii_case("TranslucentTB.exe"))
}

pub fn status() -> Status {
    Status { installed: package_dir().is_some(), running: running() }
}

fn launch(pfn: &str) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        std::process::Command::new("explorer.exe")
            .arg(format!("shell:AppsFolder\\{pfn}!TranslucentTB"))
            .creation_flags(CREATE_NO_WINDOW)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(not(target_os = "windows"))]
    let _ = pfn;
    Ok(())
}

/// mode: "off" | "clear" | "blur" | "acrylic".
pub fn apply(mode: &str) -> Result<(), String> {
    let dir = package_dir().ok_or("not-installed")?;
    let pfn = dir.file_name().and_then(|n| n.to_str()).ok_or("not-installed")?.to_string();
    let file = dir.join("RoamingState").join("settings.json");

    // Keep whatever else the user set in TranslucentTB; only change the looks.
    let mut cfg: Value = std::fs::read_to_string(&file)
        .ok()
        .and_then(|s| serde_json::from_str(&s).ok())
        .filter(|v: &Value| v.is_object())
        .unwrap_or_else(|| json!({ "$schema": "https://TranslucentTB.github.io/settings.schema.json" }));

    let (accent, color) = match mode {
        "clear" => ("clear", "#00000000"),
        "blur" => ("blur", "#00000020"),
        "acrylic" => ("acrylic", "#00000020"),
        _ => ("normal", "#00000000"),
    };
    let on = accent != "normal";
    let obj = cfg.as_object_mut().ok_or("bad-config")?;
    for key in ["desktop_appearance", "visible_window_appearance", "maximized_window_appearance"] {
        let entry = obj.entry(key).or_insert_with(|| json!({}));
        if !entry.is_object() {
            *entry = json!({});
        }
        let e = entry.as_object_mut().unwrap();
        e.insert("accent".into(), json!(accent));
        e.insert("color".into(), json!(color));
        e.insert("show_line".into(), json!(false));
        if key != "desktop_appearance" {
            e.insert("enabled".into(), json!(on));
        }
    }

    std::fs::create_dir_all(file.parent().unwrap()).map_err(|e| e.to_string())?;
    let text = serde_json::to_string_pretty(&cfg).map_err(|e| e.to_string())?;
    std::fs::write(&file, text).map_err(|e| e.to_string())?;

    // Running already: it reloads the file by itself. Otherwise start it.
    if on && !running() {
        launch(&pfn)?;
    }
    Ok(())
}
