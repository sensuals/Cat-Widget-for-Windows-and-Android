#[cfg(desktop)]
mod desktop_monitor;

use serde::Serialize;

#[cfg(desktop)]
use desktop_monitor::{
    classify_activity, get_cursor_pos, get_foreground_info, get_idle_ms, get_work_area,
    CpuSampler, DesktopActivitySnapshot,
};
#[cfg(desktop)]
use std::sync::{Arc, Mutex};
#[cfg(desktop)]
use std::thread;
#[cfg(desktop)]
use std::time::{Duration, Instant};
#[cfg(desktop)]
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem, Submenu};
#[cfg(desktop)]
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
#[cfg(desktop)]
use tauri::{Emitter, Manager, PhysicalPosition, PhysicalSize, State};

#[cfg(desktop)]
const OVERLAY_HEIGHT_LOGICAL: f64 = 220.0;

#[derive(Debug, Clone, Serialize)]
#[allow(dead_code)]
struct TrayCommandPayload {
    kind: String,
    value: String,
}

#[cfg(desktop)]
#[derive(Debug, Clone)]
struct HitBoxState {
    x: f64,
    y: f64,
    width: f64,
    height: f64,
    menu_open: bool,
    window_x_logical: f64,
    window_y_logical: f64,
    window_w_logical: f64,
    scale_factor: f64,
}

#[cfg(desktop)]
impl Default for HitBoxState {
    fn default() -> Self {
        Self {
            x: 400.0,
            y: 90.0,
            width: 152.0,
            height: 132.0,
            menu_open: false,
            window_x_logical: 0.0,
            window_y_logical: 0.0,
            window_w_logical: 1280.0,
            scale_factor: 1.0,
        }
    }
}

#[cfg(desktop)]
struct SharedState {
    hitbox: Arc<Mutex<HitBoxState>>,
    auto_mode: Arc<Mutex<bool>>,
    always_on_top: Arc<Mutex<bool>>,
}

#[cfg(desktop)]
#[tauri::command]
fn update_cat_hitbox(
    x: f64,
    y: f64,
    width: f64,
    height: f64,
    menu_open: bool,
    state: State<'_, SharedState>,
) {
    if let Ok(mut hb) = state.hitbox.lock() {
        hb.x = x;
        hb.y = y;
        hb.width = width;
        hb.height = height;
        hb.menu_open = menu_open;
    }
}

#[cfg(not(desktop))]
#[tauri::command]
fn update_cat_hitbox(_x: f64, _y: f64, _width: f64, _height: f64, _menu_open: bool) {}

#[cfg(desktop)]
#[tauri::command]
fn set_always_on_top(enabled: bool, app: tauri::AppHandle, state: State<'_, SharedState>) {
    if let Ok(mut flag) = state.always_on_top.lock() {
        *flag = enabled;
    }
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.set_always_on_top(enabled);
    }
}

#[cfg(not(desktop))]
#[tauri::command]
fn set_always_on_top(_enabled: bool) {}

#[cfg(desktop)]
#[tauri::command]
fn sync_tray_tooltip(
    activity: String,
    auto_mode: bool,
    app: tauri::AppHandle,
    state: State<'_, SharedState>,
) {
    if let Ok(mut flag) = state.auto_mode.lock() {
        *flag = auto_mode;
    }
    if let Some(tray) = app.tray_by_id("calico-tray") {
        let mode_label = if auto_mode { "Auto Desktop" } else { "Manual" };
        let _ = tray.set_tooltip(Some(format!(
            "Calico Desktop Pet — {} ({})",
            activity, mode_label
        )));
    }
}

#[cfg(not(desktop))]
#[tauri::command]
fn sync_tray_tooltip(_activity: String, _auto_mode: bool) {}

#[tauri::command]
fn quit_app(app: tauri::AppHandle) {
    app.exit(0);
}

#[cfg(desktop)]
fn emit_tray_cmd(app: &tauri::AppHandle, kind: &str, value: &str) {
    let _ = app.emit(
        "tray-command",
        TrayCommandPayload {
            kind: kind.to_string(),
            value: value.to_string(),
        },
    );
}

#[cfg(desktop)]
fn position_overlay_above_taskbar(
    win: &tauri::WebviewWindow,
    hitbox: &Arc<Mutex<HitBoxState>>,
) {
    let scale = win.scale_factor().unwrap_or(1.0);
    let wa = get_work_area();
    let overlay_h_phys = (OVERLAY_HEIGHT_LOGICAL * scale).round() as i32;
    let width_phys = wa.width();
    let pos_x_phys = wa.left;
    let pos_y_phys = (wa.bottom - overlay_h_phys).max(wa.top);

    let _ = win.set_size(PhysicalSize::new(width_phys as u32, overlay_h_phys as u32));
    let _ = win.set_position(PhysicalPosition::new(pos_x_phys, pos_y_phys));

    if let Ok(mut hb) = hitbox.lock() {
        hb.scale_factor = scale;
        hb.window_x_logical = pos_x_phys as f64 / scale;
        hb.window_y_logical = pos_y_phys as f64 / scale;
        hb.window_w_logical = width_phys as f64 / scale;
    }

    #[cfg(not(target_os = "windows"))]
    {
        let _ = win.set_size(tauri::LogicalSize::new(1280.0, OVERLAY_HEIGHT_LOGICAL));
        let _ = win.set_position(tauri::LogicalPosition::new(0.0, 500.0));
    }
}

#[cfg(desktop)]
fn setup_desktop(
    app: &mut tauri::App,
    hitbox: Arc<Mutex<HitBoxState>>,
    auto_mode: Arc<Mutex<bool>>,
    always_on_top: Arc<Mutex<bool>>,
) -> Result<(), Box<dyn std::error::Error>> {
    let main_win = app
        .get_webview_window("main")
        .expect("main overlay window missing");

    // Anchor frameless transparent strip right above the Windows taskbar
    position_overlay_above_taskbar(&main_win, &hitbox);

    // Start 100% click-through so Bos's desktop is completely unobstructed
    let _ = main_win.set_ignore_cursor_events(true);

    // --- Native Windows System Tray Menu ---
    let auto_item = MenuItem::with_id(
        app,
        "toggle_auto",
        "Mode Auto (Ikuti Aktivitas Desktop)",
        true,
        None::<&str>,
    )?;
    let sep1 = PredefinedMenuItem::separator(app)?;
    let act_lari = MenuItem::with_id(app, "act_lari", "Lari-larian", true, None::<&str>)?;
    let act_makan = MenuItem::with_id(app, "act_makan", "Makan", true, None::<&str>)?;
    let act_muka = MenuItem::with_id(app, "act_ngelus_muka", "Ngelus Muka", true, None::<&str>)?;
    let act_mandi = MenuItem::with_id(app, "act_mandi", "Mandi (Jilat Badan)", true, None::<&str>)?;
    let act_main = MenuItem::with_id(app, "act_bermain", "Bermain", true, None::<&str>)?;
    let act_nongkrong = MenuItem::with_id(app, "act_nongkrong", "Nongkrong", true, None::<&str>)?;
    let act_tidur = MenuItem::with_id(app, "act_tidur", "Tidur", true, None::<&str>)?;

    let activities_sub = Submenu::with_items(
        app,
        "Pilih Aktivitas Kucing",
        true,
        &[
            &act_lari,
            &act_makan,
            &act_muka,
            &act_mandi,
            &act_main,
            &act_nongkrong,
            &act_tidur,
        ],
    )?;

    let size_s = MenuItem::with_id(app, "scale_0.8", "Kecil (80%)", true, None::<&str>)?;
    let size_m = MenuItem::with_id(app, "scale_1.0", "Normal (100%)", true, None::<&str>)?;
    let size_l = MenuItem::with_id(app, "scale_1.25", "Besar (125%)", true, None::<&str>)?;
    let size_sub = Submenu::with_items(app, "Ukuran Kucing", true, &[&size_s, &size_m, &size_l])?;

    let fps_item = MenuItem::with_id(app, "toggle_fps", "Toggle Indikator 60 FPS", true, None::<&str>)?;
    let top_item = MenuItem::with_id(app, "toggle_top", "Toggle Always on Top", true, None::<&str>)?;
    let sep2 = PredefinedMenuItem::separator(app)?;
    let quit_item = MenuItem::with_id(app, "quit", "Keluar", true, None::<&str>)?;

    let tray_menu = Menu::with_items(
        app,
        &[
            &auto_item,
            &sep1,
            &activities_sub,
            &size_sub,
            &fps_item,
            &top_item,
            &sep2,
            &quit_item,
        ],
    )?;

    let auto_clone = Arc::clone(&auto_mode);
    let top_clone = Arc::clone(&always_on_top);

    let mut tray_builder = TrayIconBuilder::with_id("calico-tray")
        .menu(&tray_menu)
        .tooltip("Calico Desktop Pet — Nemenin Bos (60 FPS)")
        .on_menu_event(move |app, event| match event.id().as_ref() {
            "toggle_auto" => {
                if let Ok(mut flag) = auto_clone.lock() {
                    *flag = !*flag;
                    emit_tray_cmd(app, "auto_mode", if *flag { "true" } else { "false" });
                }
            }
            "toggle_fps" => emit_tray_cmd(app, "toggle_fps", "toggle"),
            "toggle_top" => {
                if let Ok(mut flag) = top_clone.lock() {
                    *flag = !*flag;
                    if let Some(w) = app.get_webview_window("main") {
                        let _ = w.set_always_on_top(*flag);
                    }
                    emit_tray_cmd(
                        app,
                        "always_on_top",
                        if *flag { "true" } else { "false" },
                    );
                }
            }
            "scale_0.8" => emit_tray_cmd(app, "scale", "0.8"),
            "scale_1.0" => emit_tray_cmd(app, "scale", "1.0"),
            "scale_1.25" => emit_tray_cmd(app, "scale", "1.25"),
            "quit" => app.exit(0),
            id if id.starts_with("act_") => {
                let act = id.trim_start_matches("act_");
                emit_tray_cmd(app, "activity", act);
            }
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                let app = tray.app_handle();
                emit_tray_cmd(app, "auto_mode", "true");
            }
        });

    if let Some(icon) = app.default_window_icon() {
        tray_builder = tray_builder.icon(icon.clone());
    }
    let _tray = tray_builder.build(app)?;

    // --- Background Thread: Smart Click-Through (45ms) + Desktop Activity Monitor (225ms) ---
    let app_handle = app.handle().clone();
    let hb_thread = Arc::clone(&hitbox);

    thread::spawn(move || {
        let mut cpu = CpuSampler::new();
        let mut last_cursor = get_cursor_pos();
        let mut last_cursor_time = Instant::now();
        let mut smoothed_speed = 0.0_f64;
        let mut currently_ignoring = true;
        let mut tick_count: u32 = 0;

        loop {
            thread::sleep(Duration::from_millis(45));
            tick_count = tick_count.wrapping_add(1);

            let (cx_phys, cy_phys) = get_cursor_pos();
            let now = Instant::now();
            let dt = now.duration_since(last_cursor_time).as_secs_f64().max(0.016);
            let dist = (((cx_phys - last_cursor.0) as f64).powi(2)
                + ((cy_phys - last_cursor.1) as f64).powi(2))
            .sqrt();
            let inst_speed = dist / dt;
            smoothed_speed = smoothed_speed * 0.65 + inst_speed * 0.35;
            last_cursor = (cx_phys, cy_phys);
            last_cursor_time = now;

            let (hover_interactive, win_x, win_y, win_w, scale) = {
                let hb = hb_thread.lock().unwrap();
                let sc = hb.scale_factor.max(0.5);
                let lx = (cx_phys as f64 / sc) - hb.window_x_logical;
                let ly = (cy_phys as f64 / sc) - hb.window_y_logical;

                let pad = 10.0;
                let over_cat = lx >= (hb.x - pad)
                    && lx <= (hb.x + hb.width + pad)
                    && ly >= (hb.y - pad)
                    && ly <= (hb.y + hb.height + pad);

                (
                    hb.menu_open || over_cat,
                    hb.window_x_logical,
                    hb.window_y_logical,
                    hb.window_w_logical,
                    sc,
                )
            };

            let should_ignore = !hover_interactive;
            if should_ignore != currently_ignoring {
                if let Some(w) = app_handle.get_webview_window("main") {
                    let _ = w.set_ignore_cursor_events(should_ignore);
                    currently_ignoring = should_ignore;
                }
            }

            if tick_count % 5 == 0 {
                let idle_ms = get_idle_ms();
                let (proc_name, title) = get_foreground_info();
                let category = classify_activity(&proc_name, &title).to_string();
                let cpu_usage = cpu.sample();

                let snap = DesktopActivitySnapshot {
                    idle_ms,
                    cursor_x: cx_phys as f64 / scale,
                    cursor_y: cy_phys as f64 / scale,
                    cursor_speed: smoothed_speed / scale,
                    active_title: title,
                    active_process: proc_name,
                    category,
                    cpu_usage,
                    window_x: win_x,
                    window_y: win_y,
                    screen_width: win_w,
                    screen_height: OVERLAY_HEIGHT_LOGICAL,
                };
                let _ = app_handle.emit("desktop-activity", snap);
            }
        }
    });

    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default().invoke_handler(tauri::generate_handler![
        update_cat_hitbox,
        set_always_on_top,
        sync_tray_tooltip,
        quit_app
    ]);

    #[cfg(desktop)]
    let builder = {
        let hitbox = Arc::new(Mutex::new(HitBoxState::default()));
        let auto_mode = Arc::new(Mutex::new(true));
        let always_on_top = Arc::new(Mutex::new(true));

        let shared = SharedState {
            hitbox: Arc::clone(&hitbox),
            auto_mode: Arc::clone(&auto_mode),
            always_on_top: Arc::clone(&always_on_top),
        };

        builder.manage(shared).setup(move |app| {
            setup_desktop(app, hitbox, auto_mode, always_on_top)
        })
    };

    builder
        .run(tauri::generate_context!())
        .expect("error while running Calico Desktop Pet");
}
