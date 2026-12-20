import { CatActivity, DesktopActivitySnapshot } from '../engine/types';
import { HitBox } from '../engine/petController';

export interface TrayCommandPayload {
  kind: 'activity' | 'auto_mode' | 'scale' | 'always_on_top' | 'toggle_fps';
  value: string;
}

type UnlistenFn = () => void;

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export class DesktopBridge {
  private latestSnapshot: DesktopActivitySnapshot;
  private lastCursorX = 0;
  private lastCursorY = 0;
  private lastCursorTime = performance.now();
  private lastInputTime = performance.now();
  private unlisteners: UnlistenFn[] = [];
  private lastSentHitBoxKey = '';

  constructor() {
    this.latestSnapshot = {
      idleMs: 0,
      cursorX: window.innerWidth * 0.5,
      cursorY: window.innerHeight * 0.5,
      cursorSpeed: 0,
      activeTitle: 'Desktop',
      activeProcess: 'explorer.exe',
      category: 'desktop',
      cpuUsage: 12,
      localHour: new Date().getHours(),
      windowX: 0,
      windowY: 0,
      screenWidth: window.innerWidth,
      screenHeight: window.innerHeight,
    };
  }

  public async init(onTrayCommand: (cmd: TrayCommandPayload) => void): Promise<void> {
    if (isTauriRuntime()) {
      const { listen } = await import('@tauri-apps/api/event');
      const unlistenActivity = await listen<DesktopActivitySnapshot>(
        'desktop-activity',
        (event) => {
          this.latestSnapshot = {
            ...event.payload,
            localHour: new Date().getHours(),
          };
        }
      );
      const unlistenTray = await listen<TrayCommandPayload>('tray-command', (event) => {
        onTrayCommand(event.payload);
      });
      this.unlisteners.push(unlistenActivity, unlistenTray);
    } else {
      // Browser fallback telemetry
      window.addEventListener('pointermove', (e) => {
        const now = performance.now();
        const dt = Math.max(0.016, (now - this.lastCursorTime) / 1000);
        const dist = Math.hypot(e.clientX - this.lastCursorX, e.clientY - this.lastCursorY);
        const instantSpeed = dist / dt;
        this.latestSnapshot.cursorSpeed =
          this.latestSnapshot.cursorSpeed * 0.65 + instantSpeed * 0.35;
        this.latestSnapshot.cursorX = e.clientX;
        this.latestSnapshot.cursorY = e.clientY;
        this.lastCursorX = e.clientX;
        this.lastCursorY = e.clientY;
        this.lastCursorTime = now;
        this.lastInputTime = now;
      });
      window.addEventListener('keydown', () => {
        this.lastInputTime = performance.now();
      });
    }
  }

  public getSnapshot(override?: Partial<DesktopActivitySnapshot>): DesktopActivitySnapshot {
    if (!isTauriRuntime()) {
      const now = performance.now();
      this.latestSnapshot.idleMs = Math.max(0, now - this.lastInputTime);
      if (now - this.lastCursorTime > 120) {
        this.latestSnapshot.cursorSpeed *= 0.85;
      }
      this.latestSnapshot.localHour = new Date().getHours();
      this.latestSnapshot.screenWidth = window.innerWidth;
      this.latestSnapshot.screenHeight = window.innerHeight;
    }
    return override ? { ...this.latestSnapshot, ...override } : this.latestSnapshot;
  }

  public async reportHitBox(box: HitBox, menuOpen: boolean): Promise<void> {
    if (!isTauriRuntime()) return;
    const key = `${Math.round(box.x / 4)},${Math.round(box.y / 4)},${Math.round(box.width / 4)},${Math.round(box.height / 4)},${menuOpen ? 1 : 0}`;
    if (key === this.lastSentHitBoxKey) return;
    this.lastSentHitBoxKey = key;

    try {
      const { invoke } = await import('@tauri-apps/api/core');
      await invoke('update_cat_hitbox', {
        x: box.x,
        y: box.y,
        width: box.width,
        height: box.height,
        menuOpen,
      });
    } catch {
      // Ignore transient IPC errors during startup/shutdown
    }
  }

  public async setAlwaysOnTop(enabled: boolean): Promise<void> {
    if (!isTauriRuntime()) return;
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      await invoke('set_always_on_top', { enabled });
    } catch {
      // no-op
    }
  }

  public async quitApp(): Promise<void> {
    if (!isTauriRuntime()) return;
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      await invoke('quit_app');
    } catch {
      // no-op
    }
  }

  public async syncTrayState(activity: CatActivity, autoMode: boolean): Promise<void> {
    if (!isTauriRuntime()) return;
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      await invoke('sync_tray_tooltip', { activity, autoMode });
    } catch {
      // no-op
    }
  }

  public destroy(): void {
    for (const fn of this.unlisteners) fn();
    this.unlisteners = [];
  }
}
