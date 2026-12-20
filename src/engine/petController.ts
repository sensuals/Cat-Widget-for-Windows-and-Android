import { ActivityBrain } from './activityBrain';
import { drawCatScene } from './catRenderer';
import {
  CatActivity,
  CatState,
  DesktopActivitySnapshot,
  Particle,
  PetConfig,
} from './types';

export interface HitBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export class PetController {
  public state: CatState;
  public config: PetConfig;
  public brain: ActivityBrain;

  private width = 900;
  private height = 220;
  private floorY = 208;

  // Interactive pointer tracking
  private lastPointerX = 0;
  private petStrokeAccum = 0;
  private dragOffsetX = 0;
  private dragOffsetY = 0;
  private particleTimer = 0;
  private strollCooldown = 6.5;
  private isStrolling = false;
  private onActivityChange?: (activity: CatActivity, reason: string) => void;

  constructor(
    initialWidth: number,
    initialHeight: number,
    config?: Partial<PetConfig>,
    onActivityChange?: (activity: CatActivity, reason: string) => void
  ) {
    this.width = initialWidth;
    this.height = initialHeight;
    this.floorY = Math.max(130, initialHeight - 10);
    this.onActivityChange = onActivityChange;

    this.config = {
      autoMode: true,
      scale: 1.0,
      alwaysOnTop: true,
      showFps: false,
      ...config,
    };

    this.brain = new ActivityBrain();
    this.state = {
      activity: 'nongkrong',
      poseVariant: 0,
      activityTime: 0,
      activityDuration: 15,
      x: initialWidth * 0.52,
      y: this.floorY,
      vx: 0,
      vy: 0,
      facing: 1,
      targetX: initialWidth * 0.52,
      hunger: 32,
      energy: 78,
      cleanliness: 82,
      playfulness: 55,
      isDragged: false,
      isPetted: false,
      petMeter: 0,
      tapBounce: 0,
      blepTimer: 0,
      time: 0,
      blinkTimer: 2.6,
      blinkProgress: 0,
      lookX: 0,
      lookY: 0,
      tailPhase: 0,
      earTwitchL: 0,
      earTwitchR: 0,
      yarn: {
        visible: false,
        x: initialWidth * 0.52 + 65,
        y: this.floorY - 12,
        vx: 0,
        vy: 0,
        rotation: 0,
        radius: 11,
      },
      bowlX: initialWidth * 0.52 + 54,
      bowlVisible: 0,
      particles: [],
    };
  }

  public resize(width: number, height: number): void {
    this.width = Math.max(240, width);
    this.height = Math.max(140, height);
    this.floorY = this.height - 10;
    if (!this.state.isDragged) {
      this.state.y = this.floorY;
    }
    this.state.x = this.clampX(this.state.x);
  }

  public setActivity(activity: CatActivity, poseVariant?: number, customReason?: string): void {
    const s = this.state;
    s.activity = activity;
    s.activityTime = 0;
    this.isStrolling = false;

    s.poseVariant =
      poseVariant !== undefined
        ? poseVariant
        : activity === 'nongkrong' || activity === 'tidur'
          ? (s.poseVariant === 0 ? 1 : 0)
          : 0;
    s.activityDuration = activity === 'lari' ? 9.5 : activity === 'tidur' ? 24 : 14;

    if (activity === 'lari') {
      this.pickNewRunTarget();
    } else if (activity === 'makan') {
      s.facing = s.x > this.width - 170 ? -1 : 1;
      s.vx = 0;
    } else if (activity === 'bermain') {
      s.facing = s.x > this.width - 170 ? -1 : 1;
      s.vx = 0;
    } else {
      s.vx = 0;
    }

    const reason = customReason ?? this.brain.getReason();
    this.onActivityChange?.(activity, reason);
  }

  public getHitBox(): HitBox {
    const sc = this.config.scale;
    const w = 152 * sc;
    const h = 132 * sc;
    return {
      x: this.state.x - w * 0.5,
      y: this.state.y - h + 8 * sc,
      width: w,
      height: h,
    };
  }

  public isPointOverCat(localX: number, localY: number): boolean {
    const box = this.getHitBox();
    return (
      localX >= box.x &&
      localX <= box.x + box.width &&
      localY >= box.y &&
      localY <= box.y + box.height
    );
  }

  /* --- DIRECT INTERACTION HANDLERS --- */

  public onPointerDown(localX: number, localY: number): boolean {
    if (!this.isPointOverCat(localX, localY)) return false;
    this.state.isDragged = true;
    this.isStrolling = false;
    this.dragOffsetX = this.state.x - localX;
    this.dragOffsetY = this.state.y - localY;
    this.lastPointerX = localX;
    return true;
  }

  public onPointerMove(localX: number, localY: number): void {
    const s = this.state;
    if (s.isDragged) {
      const nextX = this.clampX(localX + this.dragOffsetX);
      const nextY = Math.max(108 * this.config.scale, Math.min(this.floorY, localY + this.dragOffsetY));
      s.vx = (nextX - s.x) * 26;
      s.x = nextX;
      s.y = nextY;
      this.lastPointerX = localX;
      return;
    }

    // Petting / Elus detection when moving cursor back & forth over the cat!
    if (this.isPointOverCat(localX, localY)) {
      const dx = Math.abs(localX - this.lastPointerX);
      if (dx > 1.4 && dx < 85) {
        this.petStrokeAccum = Math.min(1.5, this.petStrokeAccum + dx * 0.015);
        if (this.petStrokeAccum > 0.32) {
          s.isPetted = true;
        }
      }
    } else {
      s.isPetted = false;
    }
    this.lastPointerX = localX;
  }

  public onPointerUp(wasClick: boolean): void {
    const s = this.state;
    const wasDragged = s.isDragged;
    s.isDragged = false;

    if (wasClick) {
      s.tapBounce = 1.0;
      s.blepTimer = 2.6;
      this.spawnParticle({
        x: s.x + (Math.random() - 0.5) * 22,
        y: s.y - 108 * this.config.scale,
        vx: (Math.random() - 0.5) * 16,
        vy: -34,
        life: 1.15,
        maxLife: 1.15,
        size: 13,
        kind: 'note',
        text: Math.random() < 0.5 ? 'mew~' : 'prrr~',
      });
      if (s.activity === 'tidur') {
        this.setActivity('nongkrong', 0, 'Bos colek — bangun deh!');
      }
    } else if (wasDragged) {
      s.vy = 0;
      s.vx = 0;
    }
  }

  /* --- MAIN 60FPS UPDATE LOOP WITH NATURAL MOTION PHYSICS --- */

  public update(dtRaw: number, desktop: DesktopActivitySnapshot): void {
    const dt = Math.min(0.05, Math.max(0.001, dtRaw));
    const s = this.state;
    s.time += dt;
    s.activityTime += dt;

    // 1. Update internal needs & check auto desktop activity transitions
    this.brain.updateNeeds(s, desktop, dt);
    if (this.config.autoMode && !s.isDragged) {
      const interrupt = this.brain.checkInterrupt(s, desktop, this.config.autoMode);
      if (interrupt) {
        this.setActivity(interrupt.activity, interrupt.poseVariant, interrupt.reason);
      } else if (s.activityTime >= s.activityDuration && !this.isStrolling) {
        const next = this.brain.chooseNext(s, desktop);
        this.setActivity(next.activity, next.poseVariant, next.reason);
      }
    }

    // 2. Smooth gaze toward Bos's cursor
    const cursorLocalX = desktop.cursorX - desktop.windowX;
    const cursorLocalY = desktop.cursorY - desktop.windowY;
    const dx = cursorLocalX - s.x;
    const dy = cursorLocalY - (s.y - 68 * this.config.scale);
    s.lookX += (Math.max(-1, Math.min(1, dx / 220)) - s.lookX) * Math.min(1, dt * 6);
    s.lookY += (Math.max(-1, Math.min(1, dy / 180)) - s.lookY) * Math.min(1, dt * 6);

    // 3. Organic blinking rhythm (natural pauses + crisp 220ms blink)
    s.blinkTimer -= dt;
    if (s.blinkTimer <= 0) {
      s.blinkProgress = Math.min(1, s.blinkProgress + dt * 9.5);
      if (s.blinkProgress >= 1) {
        s.blinkTimer = 2.4 + Math.random() * 4.2;
      }
    } else if (s.blinkProgress > 0) {
      s.blinkProgress = Math.max(0, s.blinkProgress - dt * 8.5);
    }

    // 4. Petting & tap bounce smoothing
    this.petStrokeAccum = Math.max(0, this.petStrokeAccum - dt * 0.65);
    if (this.petStrokeAccum < 0.14) s.isPetted = false;
    s.petMeter += ((s.isPetted ? 1 : 0) - s.petMeter) * Math.min(1, dt * 6);
    s.tapBounce = Math.max(0, s.tapBounce - dt * 2.5);
    s.blepTimer = Math.max(0, s.blepTimer - dt);

    if (s.petMeter > 0.42 && Math.random() < dt * 3.2) {
      this.spawnParticle({
        x: s.x + (Math.random() - 0.5) * 56 * this.config.scale,
        y: s.y - 102 * this.config.scale,
        vx: (Math.random() - 0.5) * 16,
        vy: -32 - Math.random() * 12,
        life: 1.25,
        maxLife: 1.25,
        size: 8,
        kind: 'heart',
      });
    }

    // 5. Natural gravity back onto taskbar edge after drop
    if (!s.isDragged && s.y < this.floorY) {
      s.vy += 1050 * dt;
      s.y = Math.min(this.floorY, s.y + s.vy * dt);
      if (s.y >= this.floorY) {
        s.vy = 0;
        s.tapBounce = 0.28;
      }
    }

    // 6. Natural feline locomotion & activity-specific VFX
    if (!s.isDragged) {
      this.updateNaturalMovementAndVfx(dt);
    }

    // 7. Update particles
    for (let i = s.particles.length - 1; i >= 0; i--) {
      const p = s.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'crumb') {
        p.vy += 190 * dt;
      } else if (p.kind === 'zzz') {
        p.x += Math.sin(s.time * 2.6 + p.size) * 8 * dt;
      }
      if (p.life <= 0) {
        s.particles.splice(i, 1);
      }
    }
  }

  private updateNaturalMovementAndVfx(dt: number): void {
    const s = this.state;
    const sc = this.config.scale;
    this.particleTimer += dt;

    if (s.activity === 'lari') {
      // Natural gallop with smooth acceleration & deceleration through walk frames!
      const dist = s.targetX - s.x;
      const absDist = Math.abs(dist);
      if (absDist < 20) {
        this.pickNewRunTarget();
      } else {
        const dir: 1 | -1 = dist > 0 ? 1 : -1;
        s.facing = dir;
        // Ease down near turn-around point so the cat naturally transitions gallop -> walk -> turn!
        const desiredSpeed = absDist < 70 ? 68 * sc : 172 * sc;
        const targetVx = dir * desiredSpeed;
        s.vx += (targetVx - s.vx) * Math.min(1, dt * 6.5);
        s.x = this.clampX(s.x + s.vx * dt);
        // Advance animation cycle proportional to actual speed (zero foot sliding!)
        const strideRate = Math.abs(s.vx) > 92 ? Math.abs(s.vx) / 17.5 : Math.abs(s.vx) / 11.5;
        s.tailPhase += strideRate * dt;
      }

      if (Math.abs(s.vx) > 105 && this.particleTimer > 0.16) {
        this.particleTimer = 0;
        this.spawnParticle({
          x: s.x - s.facing * 32 * sc,
          y: s.y - 6 * sc,
          vx: -s.facing * (22 + Math.random() * 16),
          vy: -12 - Math.random() * 10,
          life: 0.42,
          maxLife: 0.42,
          size: 3.5,
          kind: 'dust',
        });
      }
    } else if (s.activity === 'nongkrong' && s.poseVariant === 0 && !s.isPetted) {
      // Occasional natural casual stroll ('jalan') to a new spot on the taskbar!
      if (!this.isStrolling) {
        this.strollCooldown -= dt;
        s.vx *= Math.pow(0.02, dt);
        if (this.strollCooldown <= 0 && this.width > 360) {
          this.isStrolling = true;
          this.strollCooldown = 7 + Math.random() * 7;
          const offset = (Math.random() < 0.5 ? -1 : 1) * (95 + Math.random() * 140);
          s.targetX = this.clampX(s.x + offset);
          s.facing = s.targetX >= s.x ? 1 : -1;
        }
      } else {
        const dist = s.targetX - s.x;
        if (Math.abs(dist) < 10) {
          this.isStrolling = false;
          s.vx = 0;
        } else {
          const dir: 1 | -1 = dist > 0 ? 1 : -1;
          s.facing = dir;
          const targetVx = dir * 62 * sc;
          s.vx += (targetVx - s.vx) * Math.min(1, dt * 6);
          s.x = this.clampX(s.x + s.vx * dt);
          s.tailPhase += (Math.abs(s.vx) / 10.5) * dt;
        }
      }
    } else {
      // Smooth brake to stop when transitioning into stationary activities
      s.vx *= Math.pow(0.01, dt);
      if (Math.abs(s.vx) < 2) s.vx = 0;
      else {
        s.x = this.clampX(s.x + s.vx * dt);
        s.tailPhase += (Math.abs(s.vx) / 10.5) * dt;
      }

      if (s.activity === 'makan') {
        if (this.particleTimer > 0.55) {
          this.particleTimer = 0;
          this.spawnParticle({
            x: s.x + s.facing * 36 * sc + (Math.random() - 0.5) * 14,
            y: s.y - 22 * sc,
            vx: (Math.random() - 0.5) * 28,
            vy: -50 - Math.random() * 24,
            life: 0.45,
            maxLife: 0.45,
            size: 3,
            kind: 'crumb',
          });
        }
      } else if (s.activity === 'ngelus_muka' || s.activity === 'mandi') {
        if (this.particleTimer > 1.35) {
          this.particleTimer = 0;
          this.spawnParticle({
            x: s.x + (Math.random() - 0.5) * 58 * sc,
            y: s.y - (64 + Math.random() * 38) * sc,
            vx: (Math.random() - 0.5) * 8,
            vy: -15,
            life: 0.85,
            maxLife: 0.85,
            size: 6,
            kind: 'sparkle',
          });
        }
      } else if (s.activity === 'bermain') {
        // Gentle playful forward step during pounce cycle
        const cycle = s.activityTime % 2.0;
        if (cycle > 1.14 && cycle < 1.44) {
          const hopStep = s.facing * 24 * sc * dt;
          const next = s.x + hopStep;
          if (next > 85 * sc && next < this.width - 85 * sc) {
            s.x = next;
          } else {
            s.facing = s.facing === 1 ? -1 : 1;
          }
        }
        if (this.particleTimer > 1.1) {
          this.particleTimer = 0;
          this.spawnParticle({
            x: s.x + s.facing * 42 * sc,
            y: s.y - 34 * sc,
            vx: (Math.random() - 0.5) * 20,
            vy: -28,
            life: 0.55,
            maxLife: 0.55,
            size: 6,
            kind: 'sparkle',
          });
        }
      } else if (s.activity === 'tidur') {
        if (this.particleTimer > 1.5) {
          this.particleTimer = 0;
          const headX = s.poseVariant === 1 ? 40 * sc : -22 * sc;
          this.spawnParticle({
            x: s.x + headX,
            y: s.y - 68 * sc,
            vx: 9,
            vy: -22,
            life: 2.3,
            maxLife: 2.3,
            size: Math.random() < 0.45 ? 14 : 11,
            kind: 'zzz',
            text: Math.random() < 0.45 ? 'Z' : 'z',
          });
        }
      }
    }
  }

  public render(ctx: CanvasRenderingContext2D): void {
    ctx.clearRect(0, 0, this.width, this.height);
    drawCatScene(ctx, this.state, this.config.scale);
  }

  private pickNewRunTarget(): void {
    const pad = 94 * this.config.scale;
    const minX = pad;
    const maxX = Math.max(pad + 40, this.width - pad);
    let candidate = minX + Math.random() * (maxX - minX);
    if (Math.abs(candidate - this.state.x) < (maxX - minX) * 0.38) {
      candidate = this.state.x < (minX + maxX) * 0.5 ? maxX - Math.random() * 70 : minX + Math.random() * 70;
    }
    this.state.targetX = this.clampX(candidate);
    this.state.facing = this.state.targetX >= this.state.x ? 1 : -1;
  }

  private clampX(x: number): number {
    const pad = 80 * this.config.scale;
    return Math.max(pad, Math.min(Math.max(pad, this.width - pad), x));
  }

  private spawnParticle(p: Particle): void {
    if (this.state.particles.length > 36) {
      this.state.particles.shift();
    }
    this.state.particles.push(p);
  }
}
