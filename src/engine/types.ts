export type CatActivity =
  | 'lari'
  | 'makan'
  | 'ngelus_muka'
  | 'mandi'
  | 'bermain'
  | 'nongkrong'
  | 'tidur';

export const ACTIVITY_META: Record<
  CatActivity,
  { label: string; emoji: string; shortDesc: string }
> = {
  lari: {
    label: 'Lari-larian',
    emoji: '💨',
    shortDesc: 'Zoomies lincah di sepanjang bawah layar',
  },
  makan: {
    label: 'Makan',
    emoji: '🥣',
    shortDesc: 'Nyam-nyam di mangkuk makanan',
  },
  ngelus_muka: {
    label: 'Ngelus Muka',
    emoji: '🐾',
    shortDesc: 'Cuci muka pakai cakar bulu',
  },
  mandi: {
    label: 'Mandi (Jilat Badan)',
    emoji: '✨',
    shortDesc: 'Jilat-jilat & rapihin bulu lebat',
  },
  bermain: {
    label: 'Bermain',
    emoji: '🧶',
    shortDesc: 'Main & menerkam bola benang / kursor',
  },
  nongkrong: {
    label: 'Nongkrong',
    emoji: '😺',
    shortDesc: 'Duduk manis / rebahan sambil nemenin Bos',
  },
  tidur: {
    label: 'Tidur',
    emoji: '💤',
    shortDesc: 'Bobok pulas pas desktop lagi santai/AFK',
  },
};

export type DesktopWindowCategory =
  | 'coding'
  | 'browsing'
  | 'media'
  | 'gaming'
  | 'chat'
  | 'office'
  | 'desktop'
  | 'other';

export interface DesktopActivitySnapshot {
  /** Milliseconds since last keyboard or mouse input across Windows */
  idleMs: number;
  /** Global cursor X in logical screen coordinates */
  cursorX: number;
  /** Global cursor Y in logical screen coordinates */
  cursorY: number;
  /** Smoothed cursor speed in px/sec */
  cursorSpeed: number;
  /** Foreground window title (lowercase normalized or raw) */
  activeTitle: string;
  /** Foreground process executable name (e.g. code.exe, chrome.exe) */
  activeProcess: string;
  /** High-level inferred category of what Bos is doing */
  category: DesktopWindowCategory;
  /** CPU load percentage 0..100 */
  cpuUsage: number;
  /** Local hour 0..23 */
  localHour: number;
  /** Overlay window origin in screen coordinates */
  windowX: number;
  windowY: number;
  /** Screen / overlay logical width & height */
  screenWidth: number;
  screenHeight: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  kind: 'dust' | 'heart' | 'zzz' | 'crumb' | 'sparkle' | 'note';
  text?: string;
  rotation?: number;
}

export interface YarnBallState {
  visible: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rotation: number;
  radius: number;
}

export interface CatState {
  activity: CatActivity;
  /** Variant within activity (e.g. 0 = loaf/curled, 1 = iconic belly-up sprawl!) */
  poseVariant: number;
  /** Elapsed time inside current activity (seconds) */
  activityTime: number;
  /** Target duration before considering next auto activity (seconds) */
  activityDuration: number;
  /** Position along the overlay floor (px) */
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Facing direction: 1 = right, -1 = left */
  facing: 1 | -1;
  /** Target X when running or walking */
  targetX: number;
  /** Internal needs (0..100) for organic transitions */
  hunger: number;
  energy: number;
  cleanliness: number;
  playfulness: number;

  /** Interactive states */
  isDragged: boolean;
  isPetted: boolean;
  petMeter: number; // 0..1 smooth petting warmth
  tapBounce: number; // 0..1 joyful click pop
  blepTimer: number; // seconds showing cute IMG_0229 tongue blep

  /** Smooth animation drivers */
  time: number;
  blinkTimer: number;
  blinkProgress: number; // 0 = open, 1 = closed
  lookX: number; // -1..1 normalized eye gaze toward cursor
  lookY: number; // -1..1
  tailPhase: number;
  earTwitchL: number;
  earTwitchR: number;

  /** Props & VFX */
  yarn: YarnBallState;
  bowlX: number;
  bowlVisible: number; // 0..1 smooth fade/pop
  particles: Particle[];
}

export interface PetConfig {
  autoMode: boolean;
  scale: number; // 0.8 | 1.0 | 1.25
  alwaysOnTop: boolean;
  showFps: boolean;
}
