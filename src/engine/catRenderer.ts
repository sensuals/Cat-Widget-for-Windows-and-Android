import { CALICO_PALETTE as P } from './palette';
import {
  SPRITE_FRAME_H,
  SPRITE_FRAME_W,
  SpriteSheetName,
  spriteAtlas,
} from './spriteAtlas';
import { CatState, Particle } from './types';

interface SpriteSelection {
  sheet: SpriteSheetName;
  frame: number;
  flipX: boolean;
  offsetX: number;
  offsetY: number;
  scaleX: number;
  scaleY: number;
  rotation: number;
}

/**
 * Natural keyframe-weighted timelines so every cat activity feels organic & alive
 * rather than robotic constant-FPS looping.
 */
function pickTimedFrame(time: number, steps: [number, number][]): { frame: number; localProgress: number } {
  let total = 0;
  for (const [, dur] of steps) total += dur;
  let t = ((time % total) + total) % total;
  for (const [frame, dur] of steps) {
    if (t < dur) {
      return { frame, localProgress: t / dur };
    }
    t -= dur;
  }
  return { frame: steps[0][0], localProgress: 0 };
}

function selectSprite(state: CatState): SpriteSelection {
  const t = state.activityTime;
  const speed = Math.abs(state.vx);
  const flipX = state.facing === -1;

  // 1. Gently lifted / dragged by Bos: smooth pendulum sway + slightly stretched torso
  if (state.isDragged) {
    const sway = Math.max(-0.24, Math.min(0.24, -state.vx * 0.00055)) + Math.sin(state.time * 5.5) * 0.04;
    return {
      sheet: 'nongkrong',
      frame: 0,
      flipX: false,
      offsetX: 0,
      offsetY: -10,
      scaleX: 0.96,
      scaleY: 1.07,
      rotation: sway,
    };
  }

  // 2. Active petting reaction: happy closed eyes + cozy warm purr wiggle!
  if (state.petMeter > 0.35 && state.activity !== 'lari' && state.activity !== 'bermain') {
    const purr = Math.sin(state.time * 38) * 0.8 * state.petMeter;
    if (state.poseVariant === 1 && (state.activity === 'nongkrong' || state.activity === 'tidur')) {
      return {
        sheet: 'rebahan',
        frame: 3,
        flipX: false,
        offsetX: purr,
        offsetY: 0,
        scaleX: 1.02,
        scaleY: 0.99,
        rotation: 0,
      };
    }
    return {
      sheet: 'ngelus_muka',
      frame: 3, // serene happy smiling closed eyes sitting upright!
      flipX: false,
      offsetX: purr,
      offsetY: 0,
      scaleX: 1.02,
      scaleY: 0.985,
      rotation: Math.sin(state.time * 4) * 0.02,
    };
  }

  // 3. Natural locomotion: automatically blend stroll ('jalan') vs full gallop ('lari') by real speed!
  if (state.activity === 'lari' || speed > 14) {
    const isGalloping = state.activity === 'lari' && speed > 92;
    if (isGalloping) {
      // Distance-locked gallop phase so paws never slide!
      const frame = Math.floor(state.tailPhase) % 4;
      const bounce = frame === 1 ? -3.5 : frame === 3 ? 1.5 : 0;
      return {
        sheet: 'lari',
        frame,
        flipX,
        offsetX: 0,
        offsetY: bounce,
        scaleX: frame === 1 ? 1.03 : frame === 3 ? 0.97 : 1,
        scaleY: frame === 1 ? 0.98 : frame === 3 ? 1.02 : 1,
        rotation: 0,
      };
    } else {
      // Natural smooth strolling walk cycle (used when easing into/out of runs or strolling!)
      const frame = Math.floor(state.tailPhase) % 4;
      const bob = frame === 1 || frame === 3 ? -1.2 : 0;
      return {
        sheet: 'jalan',
        frame,
        flipX,
        offsetX: 0,
        offsetY: bob,
        scaleX: 1,
        scaleY: 1,
        rotation: 0,
      };
    }
  }

  // 4. Activity-specific natural pixel choreography
  switch (state.activity) {
    case 'makan': {
      // Look at kibble -> dip & crunch -> happy closed-eye chew -> lick lips
      const { frame, localProgress } = pickTimedFrame(t, [
        [0, 0.55],
        [1, 0.58],
        [2, 0.72],
        [1, 0.48],
        [3, 0.62],
      ]);
      const chewBob = frame === 1 || frame === 2 ? Math.sin(localProgress * Math.PI * 4) * 1.1 : 0;
      return {
        sheet: 'makan',
        frame,
        flipX,
        offsetX: 0,
        offsetY: chewBob,
        scaleX: 1,
        scaleY: 1 - chewBob * 0.008,
        rotation: 0,
      };
    }

    case 'ngelus_muka': {
      // Lick paw -> raise to cheek -> rub ear -> serene finishing wipe -> gentle rest
      const { frame } = pickTimedFrame(t, [
        [0, 0.55],
        [1, 0.3],
        [2, 0.42],
        [1, 0.28],
        [2, 0.38],
        [3, 0.62],
      ]);
      const breath = Math.sin(state.time * 2.4) * 0.012;
      return {
        sheet: 'ngelus_muka',
        frame,
        flipX: false,
        offsetX: 0,
        offsetY: 0,
        scaleX: 1 - breath * 0.5,
        scaleY: 1 + breath,
        rotation: 0,
      };
    }

    case 'mandi': {
      // Tilt down -> lick fluffy white chest -> sweep head upward -> groom flank
      const { frame } = pickTimedFrame(t, [
        [0, 0.44],
        [1, 0.52],
        [2, 0.46],
        [1, 0.48],
        [3, 0.68],
        [2, 0.42],
      ]);
      const breath = Math.sin(state.time * 2.2) * 0.012;
      return {
        sheet: 'mandi',
        frame,
        flipX: false,
        offsetX: 0,
        offsetY: 0,
        scaleX: 1 - breath * 0.4,
        scaleY: 1 + breath,
        rotation: 0,
      };
    }

    case 'bermain': {
      // Low stalk crouch -> cute butt-wiggle anticipation -> snappy pounce bat -> land patting yarn!
      const { frame, localProgress } = pickTimedFrame(t, [
        [0, 0.62],
        [1, 0.52],
        [2, 0.3],
        [3, 0.56],
      ]);
      const wiggleX = frame === 1 ? Math.sin(localProgress * Math.PI * 6) * 2.2 : 0;
      const pounceLift = frame === 2 ? -Math.sin(localProgress * Math.PI) * 8 : 0;
      return {
        sheet: 'bermain',
        frame,
        flipX,
        offsetX: wiggleX,
        offsetY: pounceLift,
        scaleX: frame === 1 ? 1.02 : 1,
        scaleY: frame === 1 ? 0.98 : 1,
        rotation: 0,
      };
    }

    case 'tidur': {
      const slowBreath = Math.sin(state.time * 1.45);
      if (state.poseVariant === 1) {
        // Iconic belly-up deep sleep (frames 2 & 3 of rebahan!)
        const { frame } = pickTimedFrame(t, [
          [3, 2.2],
          [2, 0.65],
          [3, 1.8],
        ]);
        return {
          sheet: 'rebahan',
          frame,
          flipX: false,
          offsetX: 0,
          offsetY: 0,
          scaleX: 1 - slowBreath * 0.012,
          scaleY: 1 + slowBreath * 0.025,
          rotation: 0,
        };
      }
      // Curled fluffy calico sleeping ball breathing peacefully
      const { frame } = pickTimedFrame(t, [
        [0, 1.05],
        [1, 0.95],
        [2, 0.85],
        [1, 0.85],
        [3, 1.15],
      ]);
      return {
        sheet: 'tidur',
        frame,
        flipX: false,
        offsetX: 0,
        offsetY: 0,
        scaleX: 1 - slowBreath * 0.01,
        scaleY: 1 + slowBreath * 0.022,
        rotation: 0,
      };
    }

    case 'nongkrong':
    default: {
      const calmBreath = Math.sin(state.time * 2.0) * 0.012;
      if (state.poseVariant === 1) {
        // Iconic belly-up chilling (watching Bos, slow blinking, wagging tail!)
        let frame = Math.sin(state.time * 1.3) > 0.25 ? 1 : 0;
        if (state.blinkProgress > 0.45) frame = 2;
        return {
          sheet: 'rebahan',
          frame,
          flipX: false,
          offsetX: 0,
          offsetY: 0,
          scaleX: 1 - calmBreath * 0.4,
          scaleY: 1 + calmBreath * 1.1,
          rotation: 0,
        };
      }

      // Sitting upright fluffy loaf: organic blink, gentle breathing, occasional cute blep!
      let frame = Math.sin(state.time * 1.55) > 0.35 ? 1 : 0;
      if (state.blepTimer > 0) {
        frame = 3; // adorable pink blep (IMG_0229!)
      } else if (state.blinkProgress > 0.4) {
        frame = 2; // natural slow blink
      }
      return {
        sheet: 'nongkrong',
        frame,
        flipX: false,
        offsetX: 0,
        offsetY: 0,
        scaleX: 1 - calmBreath * 0.5,
        scaleY: 1 + calmBreath,
        rotation: state.lookX * 0.025,
      };
    }
  }
}

/**
 * Renders Bos's high-detail 32-bit pixel art calico cat + crisp pixel VFX particles.
 */
export function drawCatScene(
  ctx: CanvasRenderingContext2D,
  state: CatState,
  scale: number
): void {
  const sel = selectSprite(state);
  const img = spriteAtlas.get(sel.sheet);

  ctx.save();

  // Base visual size: 112x96 sprite rendered crisply at 1.45x (approx 162x139 px at scale 1.0)
  const renderScale = scale * 1.45;
  const drawW = SPRITE_FRAME_W * renderScale;
  const drawH = SPRITE_FRAME_H * renderScale;

  // Joyful click pop arc + squash & stretch on landing
  const popY = -Math.sin(state.tapBounce * Math.PI) * 18 * scale;
  const popSquashX = 1 - Math.sin(state.tapBounce * Math.PI) * 0.07;
  const popSquashY = 1 + Math.sin(state.tapBounce * Math.PI) * 0.08;

  // 1. Soft pixelated elliptical ground shadow right on taskbar edge
  const liftFactor = state.isDragged
    ? 0.55
    : Math.max(0.65, 1 - Math.sin(state.tapBounce * Math.PI) * 0.25);
  const shadowRx =
    (sel.sheet === 'rebahan' || sel.sheet === 'tidur'
      ? 56
      : sel.sheet === 'lari' || sel.sheet === 'bermain' || sel.sheet === 'makan'
        ? 52
        : 40) *
    scale *
    liftFactor;
  ctx.fillStyle = P.groundShadow;
  ctx.beginPath();
  ctx.ellipse(state.x, state.y - 3 * scale, shadowRx, 7.5 * scale * liftFactor, 0, 0, Math.PI * 2);
  ctx.fill();

  // 2. Draw crisp pixel-art sprite frame anchored to floor baseline
  if (img) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;

    const anchorX = Math.round(state.x + sel.offsetX * scale);
    const anchorY = Math.round(state.y + popY + sel.offsetY * scale);
    ctx.translate(anchorX, anchorY);
    ctx.rotate(sel.rotation);
    ctx.scale(
      (sel.flipX ? -1 : 1) * sel.scaleX * popSquashX,
      sel.scaleY * popSquashY
    );

    const sx = sel.frame * SPRITE_FRAME_W;
    ctx.drawImage(
      img,
      sx,
      0,
      SPRITE_FRAME_W,
      SPRITE_FRAME_H,
      Math.round(-drawW * 0.5),
      Math.round(-drawH + 5 * renderScale),
      Math.round(drawW),
      Math.round(drawH)
    );
    ctx.restore();
  }

  // 3. Crisp pixel-art VFX particles (hearts, dust puffs, kibble crumbs, sparkles, Zzz)
  for (const p of state.particles) {
    drawPixelParticle(ctx, p, scale);
  }

  ctx.restore();
}

function drawPixelParticle(ctx: CanvasRenderingContext2D, p: Particle, scale: number): void {
  const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.imageSmoothingEnabled = false;
  const px = Math.round(p.x);
  const py = Math.round(p.y);
  const u = Math.max(2, Math.round(2.5 * scale)); // crisp pixel block unit

  switch (p.kind) {
    case 'heart': {
      // Crisp 7x6 pixel-art heart matching IMG_1528's cozy pixel aesthetic!
      const pattern = [
        '0110110',
        '1111111',
        '1111111',
        '0111110',
        '0011100',
        '0001000',
      ];
      ctx.fillStyle = P.heartPink;
      const ox = px - Math.floor((7 * u) / 2);
      const oy = py - Math.floor((6 * u) / 2);
      for (let r = 0; r < pattern.length; r++) {
        for (let c = 0; c < pattern[r].length; c++) {
          if (pattern[r][c] === '1') {
            ctx.fillRect(ox + c * u, oy + r * u, u, u);
          }
        }
      }
      // Single bright pixel highlight on heart
      ctx.fillStyle = '#FFD3DC';
      ctx.fillRect(ox + u, oy + u, u, u);
      break;
    }

    case 'sparkle': {
      // Crisp 5x5 pixel-art star sparkle
      ctx.fillStyle = '#FFE07A';
      ctx.fillRect(px, py - u * 2, u, u * 5);
      ctx.fillRect(px - u * 2, py, u * 5, u);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(px, py, u, u);
      break;
    }

    case 'dust': {
      // Soft pixel dust puffs behind running paws
      const s = Math.max(3, Math.round(p.size * scale));
      ctx.fillStyle = 'rgba(242, 234, 222, 0.85)';
      ctx.fillRect(px - s, py - s, s * 2, s * 2);
      ctx.fillStyle = 'rgba(218, 206, 189, 0.65)';
      ctx.fillRect(px - s - 2, py, s, s);
      break;
    }

    case 'crumb': {
      const s = Math.max(2, Math.round(p.size * scale));
      ctx.fillStyle = P.kibbleLight;
      ctx.fillRect(px, py, s, s);
      break;
    }

    case 'zzz': {
      ctx.font = `700 ${Math.round(p.size * scale)}px "Consolas", "Courier New", monospace`;
      ctx.fillStyle = P.sleepBubble;
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 3;
      ctx.strokeText(p.text || 'z', px, py);
      ctx.fillText(p.text || 'z', px, py);
      break;
    }

    case 'note': {
      ctx.font = `700 ${Math.round(p.size * scale)}px "Consolas", "Courier New", monospace`;
      ctx.fillStyle = P.gingerBase;
      ctx.strokeStyle = 'rgba(255,255,255,0.92)';
      ctx.lineWidth = 3;
      ctx.strokeText(p.text || 'mew~', px, py);
      ctx.fillText(p.text || 'mew~', px, py);
      break;
    }
  }

  ctx.restore();
}
