import { PetController } from './engine/petController';
import { spriteAtlas } from './engine/spriteAtlas';
import {
  ACTIVITY_META,
  CatActivity,
  DesktopActivitySnapshot,
  DesktopWindowCategory,
} from './engine/types';

const canvas = document.getElementById('preview-canvas') as HTMLCanvasElement;
const ctx = canvas.getContext('2d', { alpha: true })!;
const statusAct = document.getElementById('status-activity')!;
const statusReason = document.getElementById('status-reason')!;
const actWrap = document.getElementById('activity-buttons')!;
const scenWrap = document.getElementById('scenario-buttons')!;

let simSnapshot: DesktopActivitySnapshot = {
  idleMs: 0,
  cursorX: 400,
  cursorY: 120,
  cursorSpeed: 120,
  activeTitle: 'Visual Studio Code',
  activeProcess: 'code.exe',
  category: 'coding',
  cpuUsage: 24,
  localHour: 14,
  windowX: 0,
  windowY: 0,
  screenWidth: window.innerWidth,
  screenHeight: 230,
};

let controller: PetController;

function resize(): void {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const rect = canvas.getBoundingClientRect();
  canvas.width = Math.round(rect.width * dpr);
  canvas.height = Math.round(rect.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  controller?.resize(rect.width, rect.height);
}

const ACTIVITIES: CatActivity[] = [
  'lari',
  'makan',
  'ngelus_muka',
  'mandi',
  'bermain',
  'nongkrong',
  'tidur',
];

const SCENARIOS: {
  id: string;
  label: string;
  category: DesktopWindowCategory;
  idleMs: number;
  cursorSpeed: number;
  cpuUsage: number;
  localHour: number;
  forceHint?: CatActivity;
  reason: string;
}[] = [
  {
    id: 'coding',
    label: '💻 Lagi Ngoding',
    category: 'coding',
    idleMs: 500,
    cursorSpeed: 280,
    cpuUsage: 35,
    localHour: 15,
    forceHint: 'nongkrong',
    reason: 'Nemenin Bos ngoding di VS Code',
  },
  {
    id: 'fast',
    label: '⚡ Mouse/Kerja Cepat',
    category: 'gaming',
    idleMs: 100,
    cursorSpeed: 980,
    cpuUsage: 68,
    localHour: 16,
    forceHint: 'lari',
    reason: 'Desktop aktif kenceng — kucing ikut zoomies!',
  },
  {
    id: 'media',
    label: '🎬 Nonton YouTube',
    category: 'media',
    idleMs: 8000,
    cursorSpeed: 20,
    cpuUsage: 18,
    localHour: 20,
    forceHint: 'nongkrong',
    reason: 'Ikut rebahan santai pas Bos lagi nonton',
  },
  {
    id: 'meal',
    label: '🕛 Jam Makan Siang',
    category: 'browsing',
    idleMs: 1200,
    cursorSpeed: 90,
    cpuUsage: 15,
    localHour: 12,
    forceHint: 'makan',
    reason: 'Jam makan siang — kucing langsung nyam-nyam!',
  },
  {
    id: 'idle',
    label: '🌙 Desktop Idle / AFK',
    category: 'desktop',
    idleMs: 65000,
    cursorSpeed: 0,
    cpuUsage: 4,
    localHour: 23,
    forceHint: 'tidur',
    reason: 'Desktop idle >45 detik — kucing ikut tidur pulas',
  },
];

function syncUI(act: CatActivity, reason: string): void {
  const meta = ACTIVITY_META[act];
  statusAct.textContent = `${meta.emoji} ${meta.label}`;
  statusReason.textContent = `• ${reason}`;
  actWrap.querySelectorAll('button').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.act === act);
  });
}

async function init(): Promise<void> {
  await spriteAtlas.loadAll('/sprites');
  const rect = canvas.getBoundingClientRect();
  controller = new PetController(rect.width, rect.height, { autoMode: true, scale: 1.05 }, syncUI);
  resize();
  window.addEventListener('resize', resize);

  for (const act of ACTIVITIES) {
    const meta = ACTIVITY_META[act];
    const btn = document.createElement('button');
    btn.dataset.act = act;
    btn.textContent = `${meta.emoji} ${meta.label}`;
    btn.onclick = () => {
      controller.config.autoMode = false;
      controller.setActivity(act, undefined, `Manual: ${meta.shortDesc}`);
      scenWrap.querySelectorAll('button').forEach((b) => b.classList.remove('active'));
    };
    actWrap.appendChild(btn);
  }

  for (const sc of SCENARIOS) {
    const btn = document.createElement('button');
    btn.textContent = sc.label;
    btn.onclick = () => {
      controller.config.autoMode = true;
      simSnapshot = {
        ...simSnapshot,
        category: sc.category,
        idleMs: sc.idleMs,
        cursorSpeed: sc.cursorSpeed,
        cpuUsage: sc.cpuUsage,
        localHour: sc.localHour,
      };
      if (sc.forceHint) {
        controller.setActivity(
          sc.forceHint,
          sc.id === 'media' || sc.id === 'idle' ? 1 : 0,
          sc.reason
        );
      }
      scenWrap.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b === btn));
    };
    scenWrap.appendChild(btn);
  }

  // Pointer interactions
  let downX = 0;
  let downY = 0;
  let downT = 0;
  let cap = false;

  canvas.addEventListener('pointerdown', (e) => {
    const r = canvas.getBoundingClientRect();
    const lx = e.clientX - r.left;
    const ly = e.clientY - r.top;
    if (controller.onPointerDown(lx, ly)) {
      downX = lx;
      downY = ly;
      downT = performance.now();
      cap = true;
      canvas.setPointerCapture(e.pointerId);
    }
  });

  window.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    const lx = e.clientX - r.left;
    const ly = e.clientY - r.top;
    simSnapshot.cursorX = lx;
    simSnapshot.cursorY = ly;
    controller.onPointerMove(lx, ly);
  });

  const end = (e: PointerEvent) => {
    if (!cap) return;
    cap = false;
    const r = canvas.getBoundingClientRect();
    const dist = Math.hypot(e.clientX - r.left - downX, e.clientY - r.top - downY);
    controller.onPointerUp(dist < 8 && performance.now() - downT < 280);
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);

  syncUI(controller.state.activity, controller.brain.getReason());

  const { Fixed60FpsLoop } = await import('./engine/frameLoop');
  const loop = new Fixed60FpsLoop(
    (fixedDt) => {
      controller.update(fixedDt, simSnapshot);
    },
    () => {
      controller.render(ctx);
    }
  );
  loop.start();
}

void init();
