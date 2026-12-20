import { CatActivity, CatState, DesktopActivitySnapshot } from './types';

export interface BrainDecision {
  activity: CatActivity;
  durationSec: number;
  poseVariant: number;
  reason: string;
}

/**
 * Translates Windows desktop activity + internal cat rhythms (hunger, cleanliness, energy)
 * into believable, cozy transitions across all 7 cat activities:
 * - lari (zoomies / energetic running)
 * - makan (eating from bowl)
 * - ngelus_muka (washing face with paw)
 * - mandi (licking & grooming fur)
 * - bermain (playing with yarn ball / chasing cursor)
 * - nongkrong (loafing or belly-up chilling, watching Bos)
 * - tidur (curled or belly-up sleeping when desktop is idle/AFK)
 */
export class ActivityBrain {
  private lastActivity: CatActivity = 'nongkrong';
  private lastReason = 'Lagi nemenin Bos santai di desktop';
  private mealCooldownSec = 90; // Avoid eating too frequently
  private recentFastCursorSec = 0;

  public getReason(): string {
    return this.lastReason;
  }

  public updateNeeds(state: CatState, desktop: DesktopActivitySnapshot, dt: number): void {
    this.mealCooldownSec = Math.max(0, this.mealCooldownSec - dt);

    if (desktop.cursorSpeed > 650) {
      this.recentFastCursorSec = Math.min(6, this.recentFastCursorSec + dt * 2.2);
    } else {
      this.recentFastCursorSec = Math.max(0, this.recentFastCursorSec - dt * 0.8);
    }

    // Hunger rises gently over time, drops while eating
    if (state.activity === 'makan') {
      state.hunger = Math.max(0, state.hunger - dt * 9.5);
    } else {
      const rate = state.activity === 'lari' || state.activity === 'bermain' ? 1.1 : 0.45;
      state.hunger = Math.min(100, state.hunger + dt * rate);
    }

    // Energy restores while sleeping/nongkrong, drains while running/playing
    if (state.activity === 'tidur') {
      state.energy = Math.min(100, state.energy + dt * 6.5);
    } else if (state.activity === 'nongkrong') {
      state.energy = Math.min(100, state.energy + dt * 1.4);
    } else if (state.activity === 'lari' || state.activity === 'bermain') {
      state.energy = Math.max(5, state.energy - dt * 2.8);
    }

    // Cleanliness restores while washing face or grooming
    if (state.activity === 'mandi' || state.activity === 'ngelus_muka') {
      state.cleanliness = Math.min(100, state.cleanliness + dt * 7.0);
    } else {
      const dirtyRate = state.activity === 'makan' ? 2.4 : state.activity === 'lari' ? 1.2 : 0.35;
      state.cleanliness = Math.max(0, state.cleanliness - dt * dirtyRate);
    }

    // Playfulness builds when Bos is active on desktop
    if (state.activity === 'bermain' || state.activity === 'lari') {
      state.playfulness = Math.max(10, state.playfulness - dt * 3.5);
    } else if (desktop.idleMs < 15000) {
      state.playfulness = Math.min(100, state.playfulness + dt * 1.1);
    }
  }

  /**
   * Check whether a sudden desktop event should interrupt the current activity immediately.
   */
  public checkInterrupt(
    state: CatState,
    desktop: DesktopActivitySnapshot,
    autoMode: boolean
  ): BrainDecision | null {
    if (!autoMode || state.isDragged) return null;

    // 1. Bos AFK / desktop idle >= 45s -> fall asleep!
    if (desktop.idleMs >= 45_000 && state.activity !== 'tidur') {
      return this.commit({
        activity: 'tidur',
        durationSec: 40,
        poseVariant: Math.random() < 0.48 ? 1 : 0, // 0=curled, 1=belly-up sprawl
        reason: 'Desktop lagi idle — kucing ikut bobok pulas',
      });
    }

    // 2. Wake up gently when Bos returns after sleeping
    if (state.activity === 'tidur' && desktop.idleMs < 2500 && state.activityTime > 4) {
      const wakeNext: CatActivity = Math.random() < 0.45 ? 'ngelus_muka' : 'nongkrong';
      return this.commit({
        activity: wakeNext,
        durationSec: 12,
        poseVariant: 0,
        reason: 'Bos balik lagi! Kucing bangun & siap nemenin',
      });
    }

    // 3. Fast playful cursor movement near the bottom triggers chase/play!
    if (
      this.recentFastCursorSec > 2.2 &&
      state.activity !== 'lari' &&
      state.activity !== 'bermain' &&
      state.activity !== 'makan' &&
      state.energy > 28 &&
      state.activityTime > 3.5
    ) {
      const next: CatActivity = Math.random() < 0.52 ? 'bermain' : 'lari';
      return this.commit({
        activity: next,
        durationSec: 11,
        poseVariant: 0,
        reason: 'Kursor Bos lagi lincah — kucing ikut semangat!',
      });
    }

    return null;
  }

  /**
   * Pick the next natural activity when the current one finishes.
   */
  public chooseNext(state: CatState, desktop: DesktopActivitySnapshot): BrainDecision {
    // 1. Desktop Idle -> Sleep
    if (desktop.idleMs >= 45_000) {
      return this.commit({
        activity: 'tidur',
        durationSec: 45,
        poseVariant: Math.random() < 0.5 ? 1 : 0,
        reason: 'Desktop idle — waktunya tidur siang',
      });
    }

    // 2. Classic cat habit: wash face right after eating!
    if (this.lastActivity === 'makan' && Math.random() < 0.78) {
      return this.commit({
        activity: 'ngelus_muka',
        durationSec: 10 + Math.random() * 5,
        poseVariant: 0,
        reason: 'Habis makan — ngelus & cuci muka dulu biar bersih',
      });
    }

    // 3. Meal time or hungry -> Eat
    const isMealHour =
      (desktop.localHour >= 7 && desktop.localHour <= 9) ||
      (desktop.localHour >= 12 && desktop.localHour <= 13) ||
      (desktop.localHour >= 18 && desktop.localHour <= 20);
    const hungerThreshold = isMealHour ? 58 : 76;
    if (state.hunger >= hungerThreshold && this.mealCooldownSec <= 0) {
      this.mealCooldownSec = 75;
      return this.commit({
        activity: 'makan',
        durationSec: 12 + Math.random() * 4,
        poseVariant: 0,
        reason: isMealHour ? 'Jam makan nih! Nyam-nyam dulu' : 'Perut keroncongan — makan dulu',
      });
    }

    // 4. Low energy or late night calm -> Nap
    const isLateNight = desktop.localHour >= 23 || desktop.localHour <= 5;
    if (state.energy < 22 || (isLateNight && desktop.idleMs > 15_000 && Math.random() < 0.55)) {
      return this.commit({
        activity: 'tidur',
        durationSec: 22 + Math.random() * 14,
        poseVariant: Math.random() < 0.5 ? 1 : 0,
        reason: isLateNight
          ? 'Udah malem, Bos — kucing tidur nemenin lembur'
          : 'Capek habis main — istirahat sebentar',
      });
    }

    // 5. Weighted selection shaped by current Windows desktop activity!
    const weights: Record<CatActivity, number> = {
      nongkrong: 26,
      ngelus_muka: 15,
      mandi: 15,
      bermain: 16,
      lari: 14,
      makan: state.hunger > 45 && this.mealCooldownSec <= 0 ? 10 : 2,
      tidur: desktop.idleMs > 18_000 ? 16 : 4,
    };

    switch (desktop.category) {
      case 'coding':
      case 'office':
        // Bos is typing/working steadily -> cozy companion + occasional zoomies/play
        weights.nongkrong += 18;
        weights.ngelus_muka += 8;
        weights.mandi += 8;
        weights.bermain += desktop.cursorSpeed > 250 ? 14 : 6;
        weights.lari += desktop.cpuUsage > 45 ? 14 : 6;
        break;
      case 'media':
        // Bos watching YouTube/Netflix/Spotify -> chill loaf, belly-up, grooming, nap
        weights.nongkrong += 28;
        weights.mandi += 14;
        weights.ngelus_muka += 10;
        weights.tidur += 14;
        weights.lari = 4;
        break;
      case 'gaming':
        // High energy desktop! -> zoomies & playing
        weights.lari += 26;
        weights.bermain += 24;
        weights.nongkrong += 6;
        break;
      case 'browsing':
      case 'chat':
        weights.nongkrong += 14;
        weights.bermain += 12;
        weights.ngelus_muka += 10;
        weights.mandi += 10;
        weights.lari += 10;
        break;
      case 'desktop':
      default:
        weights.lari += 12;
        weights.bermain += 12;
        weights.nongkrong += 12;
        break;
    }

    if (state.cleanliness < 45) {
      weights.mandi += 18;
      weights.ngelus_muka += 14;
    }
    if (state.playfulness > 65 && state.energy > 45) {
      weights.bermain += 14;
      weights.lari += 12;
    }

    // Avoid repeating the exact same activity twice in a row unless idle
    weights[this.lastActivity] *= 0.25;

    const picked = weightedPick(weights);
    const durationMap: Record<CatActivity, [number, number]> = {
      lari: [7, 12],
      makan: [11, 15],
      ngelus_muka: [9, 14],
      mandi: [11, 17],
      bermain: [10, 16],
      nongkrong: [13, 22],
      tidur: [18, 30],
    };

    const [minD, maxD] = durationMap[picked];
    const durationSec = minD + Math.random() * (maxD - minD);
    const poseVariant =
      picked === 'nongkrong' || picked === 'tidur' ? (Math.random() < 0.45 ? 1 : 0) : 0;

    return this.commit({
      activity: picked,
      durationSec,
      poseVariant,
      reason: describeReason(picked, desktop),
    });
  }

  private commit(decision: BrainDecision): BrainDecision {
    this.lastActivity = decision.activity;
    this.lastReason = decision.reason;
    return decision;
  }
}

function weightedPick(weights: Record<CatActivity, number>): CatActivity {
  const entries = Object.entries(weights) as [CatActivity, number][];
  const total = entries.reduce((acc, [, w]) => acc + Math.max(0, w), 0);
  let r = Math.random() * total;
  for (const [act, w] of entries) {
    r -= Math.max(0, w);
    if (r <= 0) return act;
  }
  return 'nongkrong';
}

function describeReason(activity: CatActivity, desktop: DesktopActivitySnapshot): string {
  switch (activity) {
    case 'lari':
      return desktop.category === 'gaming'
        ? 'Desktop lagi rame — kucing ikut zoomies!'
        : 'Energi penuh — waktunya lari-larian!';
    case 'makan':
      return 'Waktunya ngemil di mangkuk kesayangan';
    case 'ngelus_muka':
      return 'Ngelus muka biar makin kinclong & fluffy';
    case 'mandi':
      return 'Lagi jilat-jilat & sisir bulu calico';
    case 'bermain':
      return 'Bola benang keluar — kucing lagi asyik main!';
    case 'nongkrong':
      if (desktop.category === 'coding') return 'Nemenin Bos ngoding sambil mantau layar';
      if (desktop.category === 'media') return 'Ikut santai rebahan pas Bos lagi nonton';
      return 'Nongkrong santai sambil ngeliatin kursor Bos';
    case 'tidur':
      return 'Suasana adem — kucing bobok dulu ya, Bos';
  }
}
