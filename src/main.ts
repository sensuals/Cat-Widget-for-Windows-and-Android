import { DesktopBridge, isTauriRuntime } from './bridge/desktopBridge';
import { Fixed60FpsLoop } from './engine/frameLoop';
import { PetController } from './engine/petController';
import { spriteAtlas } from './engine/spriteAtlas';
import { ACTIVITY_META, CatActivity } from './engine/types';
import { CatContextMenu } from './ui/contextMenu';

const canvas = document.getElementById('pet-canvas') as HTMLCanvasElement;
const ctx = canvas.getContext('2d', { alpha: true, desynchronized: true })!;
const fpsBadge = document.getElementById('fps-badge') as HTMLDivElement | null;
const mobileMenuBtn = document.getElementById('mobile-menu-btn') as HTMLButtonElement | null;

const bridge = new DesktopBridge();
let controller: PetController;
let contextMenu: CatContextMenu;

const isMobilePlatform = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

function resizeCanvas(): void {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  controller?.resize(w, h);
}

function updateFpsVisibility(): void {
  if (!fpsBadge) return;
  fpsBadge.style.display = controller.config.showFps ? 'block' : 'none';
}

async function boot(): Promise<void> {
  await spriteAtlas.loadAll('/sprites');

  // Enable clean mobile companion chrome automatically on Android / Play Store builds
  if (isMobilePlatform) {
    document.body.classList.add('mobile-mode');
  }

  controller = new PetController(
    window.innerWidth,
    window.innerHeight,
    {
      autoMode: true,
      scale: isMobilePlatform ? 1.15 : 1.0,
      alwaysOnTop: true,
      showFps: false,
    },
    (activity) => {
      void bridge.syncTrayState(activity, controller.config.autoMode);
    }
  );

  contextMenu = new CatContextMenu({
    onSelectActivity: (activity: CatActivity) => {
      controller.config.autoMode = false;
      controller.setActivity(
        activity,
        undefined,
        `Mode manual: ${ACTIVITY_META[activity].label}`
      );
      void bridge.syncTrayState(activity, false);
    },
    onToggleAutoMode: () => {
      controller.config.autoMode = !controller.config.autoMode;
      void bridge.syncTrayState(controller.state.activity, controller.config.autoMode);
    },
    onChangeScale: (scale: number) => {
      controller.config.scale = scale;
    },
    onToggleAlwaysOnTop: () => {
      controller.config.alwaysOnTop = !controller.config.alwaysOnTop;
      void bridge.setAlwaysOnTop(controller.config.alwaysOnTop);
    },
    onToggleFps: () => {
      controller.config.showFps = !controller.config.showFps;
      updateFpsVisibility();
    },
    onQuit: () => {
      void bridge.quitApp();
    },
    onVisibilityChange: (open) => {
      void bridge.reportHitBox(controller.getHitBox(), open);
    },
  });

  if (mobileMenuBtn) {
    mobileMenuBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const rect = mobileMenuBtn.getBoundingClientRect();
      contextMenu.show(
        rect.left,
        rect.top,
        controller.state.activity,
        controller.config,
        controller.brain.getReason(),
        false
      );
    });
  }

  resizeCanvas();
  updateFpsVisibility();
  window.addEventListener('resize', resizeCanvas);

  // Pointer & touch interaction on canvas
  let pointerDownX = 0;
  let pointerDownY = 0;
  let pointerDownTime = 0;
  let pointerCaptured = false;

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button === 2) return;
    if (controller.onPointerDown(e.clientX, e.clientY)) {
      pointerDownX = e.clientX;
      pointerDownY = e.clientY;
      pointerDownTime = performance.now();
      pointerCaptured = true;
      canvas.setPointerCapture(e.pointerId);
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    controller.onPointerMove(e.clientX, e.clientY);
    canvas.style.cursor = controller.state.isDragged
      ? 'grabbing'
      : controller.isPointOverCat(e.clientX, e.clientY)
        ? 'grab'
        : 'default';
  });

  const endPointer = (e: PointerEvent) => {
    if (!pointerCaptured) return;
    pointerCaptured = false;
    const dist = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
    const elapsed = performance.now() - pointerDownTime;
    const wasClick = dist < 8 && elapsed < 280;
    controller.onPointerUp(wasClick);
  };

  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);

  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    if (controller.isPointOverCat(e.clientX, e.clientY)) {
      contextMenu.show(
        e.clientX,
        e.clientY,
        controller.state.activity,
        controller.config,
        controller.brain.getReason(),
        isTauriRuntime() && !isMobilePlatform
      );
    }
  });

  // Connect Tauri desktop telemetry & System Tray commands
  await bridge.init((cmd) => {
    if (cmd.kind === 'activity') {
      const act = cmd.value as CatActivity;
      controller.config.autoMode = false;
      controller.setActivity(act, undefined, `Dipilih dari Tray: ${ACTIVITY_META[act].label}`);
    } else if (cmd.kind === 'auto_mode') {
      controller.config.autoMode = cmd.value === 'true';
    } else if (cmd.kind === 'scale') {
      const parsed = parseFloat(cmd.value);
      if (!Number.isNaN(parsed)) controller.config.scale = parsed;
    } else if (cmd.kind === 'always_on_top') {
      controller.config.alwaysOnTop = cmd.value === 'true';
    } else if (cmd.kind === 'toggle_fps') {
      controller.config.showFps = !controller.config.showFps;
      updateFpsVisibility();
    }
    void bridge.syncTrayState(controller.state.activity, controller.config.autoMode);
  });

  // Locked 60 FPS fixed-timestep simulation + paced rendering loop!
  let hitSyncAccum = 0;
  let lastShownFps = -1;

  const loop = new Fixed60FpsLoop(
    (fixedDt) => {
      const snapshot = bridge.getSnapshot();
      controller.update(fixedDt, snapshot);

      hitSyncAccum += fixedDt;
      if (hitSyncAccum >= 0.06) {
        hitSyncAccum = 0;
        void bridge.reportHitBox(controller.getHitBox(), contextMenu.isVisible());
      }
    },
    (_alpha, fps) => {
      controller.render(ctx);
      if (controller.config.showFps && fpsBadge && fps !== lastShownFps) {
        lastShownFps = fps;
        fpsBadge.textContent = `${fps} FPS`;
      }
    }
  );

  loop.start();
}

void boot();
