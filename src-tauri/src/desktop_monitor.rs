use serde::Serialize;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DesktopActivitySnapshot {
    pub idle_ms: u64,
    pub cursor_x: f64,
    pub cursor_y: f64,
    pub cursor_speed: f64,
    pub active_title: String,
    pub active_process: String,
    pub category: String,
    pub cpu_usage: f64,
    pub window_x: f64,
    pub window_y: f64,
    pub screen_width: f64,
    pub screen_height: f64,
}

#[derive(Debug, Clone, Copy)]
pub struct WorkArea {
    pub left: i32,
    pub top: i32,
    pub right: i32,
    pub bottom: i32,
}

impl WorkArea {
    pub fn width(&self) -> i32 {
        (self.right - self.left).max(640)
    }
}

pub fn classify_activity(process: &str, title: &str) -> &'static str {
    let p = process.to_lowercase();
    let t = title.to_lowercase();

    // Media & video streaming (check title first for browser tabs like YouTube/Netflix)
    if p.contains("spotify")
        || p.contains("vlc")
        || p.contains("mpv")
        || p.contains("potplayer")
        || p.contains("wmplayer")
        || t.contains("youtube")
        || t.contains("netflix")
        || t.contains("twitch")
        || t.contains("disney+")
        || t.contains("prime video")
        || t.contains("bilibili")
        || t.contains("spotify")
    {
        return "media";
    }

    // Coding & development tools
    if p.contains("code")
        || p.contains("cursor")
        || p.contains("windsurf")
        || p.contains("idea")
        || p.contains("pycharm")
        || p.contains("webstorm")
        || p.contains("devenv")
        || p.contains("rider")
        || p.contains("zed")
        || p.contains("sublime")
        || p.contains("windowsterminal")
        || p == "wt.exe"
        || p.contains("powershell")
        || p.contains("cmd.exe")
        || p.contains("alacritty")
        || p.contains("wezterm")
    {
        return "coding";
    }

    // Gaming
    if p.contains("steam")
        || p.contains("valorant")
        || p.contains("genshin")
        || p.contains("dota")
        || p.contains("cs2")
        || p.contains("minecraft")
        || p.contains("roblox")
        || p.contains("epicgames")
        || p.contains("leagueoflegends")
        || p.contains("starrail")
        || p.contains("wuthering")
    {
        return "gaming";
    }

    // Chat & messaging
    if p.contains("discord")
        || p.contains("whatsapp")
        || p.contains("telegram")
        || p.contains("slack")
        || p.contains("teams")
        || p.contains("line")
    {
        return "chat";
    }

    // Office & notes
    if p.contains("winword")
        || p.contains("excel")
        || p.contains("powerpnt")
        || p.contains("notion")
        || p.contains("obsidian")
        || p.contains("figma")
        || p.contains("photoshop")
        || p.contains("premiere")
    {
        return "office";
    }

    // Browsers
    if p.contains("chrome")
        || p.contains("msedge")
        || p.contains("firefox")
        || p.contains("brave")
        || p.contains("opera")
        || p.contains("vivaldi")
        || p.contains("arc")
    {
        return "browsing";
    }

    if p.contains("explorer") || p.is_empty() {
        return "desktop";
    }

    "other"
}

#[cfg(target_os = "windows")]
mod platform {
    use super::WorkArea;
    use std::mem::size_of;
    use windows_sys::Win32::Foundation::{CloseHandle, FILETIME, POINT, RECT};
    use windows_sys::Win32::System::SystemInformation::GetTickCount;
    use windows_sys::Win32::System::Threading::{
        GetSystemTimes, OpenProcess, QueryFullProcessImageNameW, PROCESS_QUERY_LIMITED_INFORMATION,
    };
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::{GetLastInputInfo, LASTINPUTINFO};
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        GetCursorPos, GetForegroundWindow, GetWindowTextW, GetWindowThreadProcessId,
        SystemParametersInfoW, SPI_GETWORKAREA,
    };

    pub struct CpuSampler {
        prev_idle: u64,
        prev_kernel: u64,
        prev_user: u64,
        initialized: bool,
    }

    impl CpuSampler {
        pub fn new() -> Self {
            Self {
                prev_idle: 0,
                prev_kernel: 0,
                prev_user: 0,
                initialized: false,
            }
        }

        pub fn sample(&mut self) -> f64 {
            unsafe {
                let mut idle = FILETIME {
                    dwLowDateTime: 0,
                    dwHighDateTime: 0,
                };
                let mut kernel = FILETIME {
                    dwLowDateTime: 0,
                    dwHighDateTime: 0,
                };
                let mut user = FILETIME {
                    dwLowDateTime: 0,
                    dwHighDateTime: 0,
                };
                if GetSystemTimes(&mut idle, &mut kernel, &mut user) == 0 {
                    return 0.0;
                }
                let idle_u = ft_to_u64(idle);
                let kernel_u = ft_to_u64(kernel);
                let user_u = ft_to_u64(user);

                if !self.initialized {
                    self.prev_idle = idle_u;
                    self.prev_kernel = kernel_u;
                    self.prev_user = user_u;
                    self.initialized = true;
                    return 10.0;
                }

                let d_idle = idle_u.saturating_sub(self.prev_idle);
                let d_kernel = kernel_u.saturating_sub(self.prev_kernel);
                let d_user = user_u.saturating_sub(self.prev_user);

                self.prev_idle = idle_u;
                self.prev_kernel = kernel_u;
                self.prev_user = user_u;

                let total = d_kernel.saturating_add(d_user);
                if total == 0 {
                    return 0.0;
                }
                let busy = total.saturating_sub(d_idle);
                ((busy as f64 / total as f64) * 100.0).clamp(0.0, 100.0)
            }
        }
    }

    fn ft_to_u64(ft: FILETIME) -> u64 {
        ((ft.dwHighDateTime as u64) << 32) | (ft.dwLowDateTime as u64)
    }

    pub fn get_idle_ms() -> u64 {
        unsafe {
            let mut lii = LASTINPUTINFO {
                cbSize: size_of::<LASTINPUTINFO>() as u32,
                dwTime: 0,
            };
            if GetLastInputInfo(&mut lii) != 0 {
                let now = GetTickCount();
                now.wrapping_sub(lii.dwTime) as u64
            } else {
                0
            }
        }
    }

    pub fn get_cursor_pos() -> (i32, i32) {
        unsafe {
            let mut pt = POINT { x: 0, y: 0 };
            if GetCursorPos(&mut pt) != 0 {
                (pt.x, pt.y)
            } else {
                (0, 0)
            }
        }
    }

    pub fn get_work_area() -> WorkArea {
        unsafe {
            let mut rect = RECT {
                left: 0,
                top: 0,
                right: 1920,
                bottom: 1040,
            };
            let _ = SystemParametersInfoW(
                SPI_GETWORKAREA,
                0,
                &mut rect as *mut RECT as *mut _,
                0,
            );
            WorkArea {
                left: rect.left,
                top: rect.top,
                right: rect.right,
                bottom: rect.bottom,
            }
        }
    }

    pub fn get_foreground_info() -> (String, String) {
        unsafe {
            let hwnd = GetForegroundWindow();
            if hwnd.is_null() {
                return (String::new(), String::new());
            }

            let mut title_buf = [0u16; 256];
            let len = GetWindowTextW(hwnd, title_buf.as_mut_ptr(), title_buf.len() as i32);
            let title = if len > 0 {
                String::from_utf16_lossy(&title_buf[..len as usize])
            } else {
                String::new()
            };

            let mut pid: u32 = 0;
            GetWindowThreadProcessId(hwnd, &mut pid);
            let mut process_name = String::new();

            if pid != 0 {
                let handle = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, pid);
                if !handle.is_null() {
                    let mut path_buf = [0u16; 512];
                    let mut size = path_buf.len() as u32;
                    if QueryFullProcessImageNameW(handle, 0, path_buf.as_mut_ptr(), &mut size) != 0
                    {
                        let full = String::from_utf16_lossy(&path_buf[..size as usize]);
                        if let Some(name) = full.rsplit('\\').next() {
                            process_name = name.to_string();
                        }
                    }
                    CloseHandle(handle);
                }
            }

            (process_name, title)
        }
    }
}

#[cfg(not(target_os = "windows"))]
mod platform {
    use super::WorkArea;

    pub struct CpuSampler;
    impl CpuSampler {
        pub fn new() -> Self {
            Self
        }
        pub fn sample(&mut self) -> f64 {
            12.0
        }
    }

    pub fn get_idle_ms() -> u64 {
        0
    }

    pub fn get_cursor_pos() -> (i32, i32) {
        (640, 120)
    }

    pub fn get_work_area() -> WorkArea {
        WorkArea {
            left: 0,
            top: 0,
            right: 1280,
            bottom: 720,
        }
    }

    pub fn get_foreground_info() -> (String, String) {
        ("explorer.exe".to_string(), "Desktop".to_string())
    }
}

pub use platform::{get_cursor_pos, get_foreground_info, get_idle_ms, get_work_area, CpuSampler};
