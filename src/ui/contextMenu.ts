import { ACTIVITY_META, CatActivity, PetConfig } from '../engine/types';

export interface ContextMenuCallbacks {
  onSelectActivity: (activity: CatActivity) => void;
  onToggleAutoMode: () => void;
  onChangeScale: (scale: number) => void;
  onToggleAlwaysOnTop: () => void;
  onToggleFps: () => void;
  onQuit: () => void;
  onVisibilityChange: (visible: boolean) => void;
}

const ORDERED_ACTIVITIES: CatActivity[] = [
  'lari',
  'makan',
  'ngelus_muka',
  'mandi',
  'bermain',
  'nongkrong',
  'tidur',
];

export class CatContextMenu {
  private el: HTMLDivElement;
  private visible = false;
  private callbacks: ContextMenuCallbacks;

  constructor(callbacks: ContextMenuCallbacks) {
    this.callbacks = callbacks;
    this.el = document.createElement('div');
    this.el.className = 'calico-menu';
    this.el.style.display = 'none';
    document.body.appendChild(this.el);

    window.addEventListener('pointerdown', (e) => {
      if (this.visible && !this.el.contains(e.target as Node)) {
        this.hide();
      }
    });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.visible) {
        this.hide();
      }
    });
  }

  public isVisible(): boolean {
    return this.visible;
  }

  public show(
    x: number,
    y: number,
    currentActivity: CatActivity,
    config: PetConfig,
    reason: string,
    showQuit: boolean
  ): void {
    this.el.innerHTML = '';

    const header = document.createElement('div');
    header.className = 'cm-header';
    header.innerHTML = `
      <span class="cm-title">Calico Desktop Pet</span>
      <span class="cm-sub">${escapeHtml(reason)}</span>
    `;
    this.el.appendChild(header);

    // Auto mode toggle
    const autoBtn = document.createElement('button');
    autoBtn.className = `cm-item cm-toggle ${config.autoMode ? 'active' : ''}`;
    autoBtn.innerHTML = `<span>Mode Auto (Ikuti Desktop)</span><span class="cm-pill">${config.autoMode ? 'ON' : 'OFF'}</span>`;
    autoBtn.onclick = () => {
      this.callbacks.onToggleAutoMode();
      this.hide();
    };
    this.el.appendChild(autoBtn);

    const sep1 = document.createElement('div');
    sep1.className = 'cm-sep';
    this.el.appendChild(sep1);

    // 7 Activity quick triggers
    const grid = document.createElement('div');
    grid.className = 'cm-grid';
    for (const act of ORDERED_ACTIVITIES) {
      const meta = ACTIVITY_META[act];
      const btn = document.createElement('button');
      btn.className = `cm-chip ${act === currentActivity ? 'active' : ''}`;
      btn.textContent = `${meta.emoji} ${meta.label}`;
      btn.onclick = () => {
        this.callbacks.onSelectActivity(act);
        this.hide();
      };
      grid.appendChild(btn);
    }
    this.el.appendChild(grid);

    const sep2 = document.createElement('div');
    sep2.className = 'cm-sep';
    this.el.appendChild(sep2);

    // Scale selector
    const scaleRow = document.createElement('div');
    scaleRow.className = 'cm-scale-row';
    const sizes: [string, number][] = [
      ['Kecil', 0.8],
      ['Normal', 1.0],
      ['Besar', 1.25],
    ];
    for (const [label, val] of sizes) {
      const b = document.createElement('button');
      b.className = `cm-size ${Math.abs(config.scale - val) < 0.05 ? 'active' : ''}`;
      b.textContent = label;
      b.onclick = () => {
        this.callbacks.onChangeScale(val);
        this.hide();
      };
      scaleRow.appendChild(b);
    }
    this.el.appendChild(scaleRow);

    const fpsBtn = document.createElement('button');
    fpsBtn.className = `cm-item ${config.showFps ? 'active' : ''}`;
    fpsBtn.innerHTML = `<span>Indikator FPS (60 FPS)</span><span class="cm-pill">${config.showFps ? 'ON' : 'OFF'}</span>`;
    fpsBtn.onclick = () => {
      this.callbacks.onToggleFps();
      this.hide();
    };
    this.el.appendChild(fpsBtn);

    if (showQuit) {
      const topBtn = document.createElement('button');
      topBtn.className = `cm-item ${config.alwaysOnTop ? 'active' : ''}`;
      topBtn.innerHTML = `<span>Selalu di Atas (Always on Top)</span><span class="cm-pill">${config.alwaysOnTop ? 'ON' : 'OFF'}</span>`;
      topBtn.onclick = () => {
        this.callbacks.onToggleAlwaysOnTop();
        this.hide();
      };
      this.el.appendChild(topBtn);

      const quitBtn = document.createElement('button');
      quitBtn.className = 'cm-item cm-danger';
      quitBtn.textContent = 'Keluar Widget';
      quitBtn.onclick = () => {
        this.hide();
        this.callbacks.onQuit();
      };
      this.el.appendChild(quitBtn);
    }

    this.el.style.display = 'block';
    this.visible = true;
    this.callbacks.onVisibilityChange(true);

    // Position cleanly inside viewport
    const rect = this.el.getBoundingClientRect();
    const left = Math.max(8, Math.min(window.innerWidth - rect.width - 8, x - rect.width * 0.5));
    const top = Math.max(8, Math.min(window.innerHeight - rect.height - 8, y - rect.height - 12));
    this.el.style.left = `${left}px`;
    this.el.style.top = `${top}px`;
  }

  public hide(): void {
    if (!this.visible) return;
    this.el.style.display = 'none';
    this.visible = false;
    this.callbacks.onVisibilityChange(false);
  }
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (ch) => {
    switch (ch) {
      case '&':
        return '&amp;';
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '"':
        return '&quot;';
      default:
        return '&#39;';
    }
  });
}
