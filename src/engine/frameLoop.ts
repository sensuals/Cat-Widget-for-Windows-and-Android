/**
 * Locked 60 FPS fixed-timestep animation scheduler.
 *
 * Guarantees stable, identical motion physics & frame pacing across 60Hz, 120Hz,
 * 144Hz, and 240Hz monitors without speedup, slow-mo, or frame-spike teleportation:
 * - Fixed physics step: FIXED_DT = 1 / 60s (16.6667 ms)
 * - Caps frame delta at 100ms to prevent spiral-of-death after sleep/minimize
 * - Limits rendering to a steady 60 FPS cadence on high-refresh monitors (saving GPU/battery)
 * - Computes live smoothed FPS readout for verification
 */
export class Fixed60FpsLoop {
  public static readonly TARGET_FPS = 60;
  public static readonly FIXED_DT = 1 / 60;
  private static readonly FRAME_INTERVAL_MS = 1000 / 60;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private accumulator = 0;
  private lastRenderTimestamp = 0;

  // Live FPS telemetry (rolling 500ms window)
  private frameCounter = 0;
  private fpsWindowStart = 0;
  private currentFps = 60;

  private readonly onFixedUpdate: (dt: number) => void;
  private readonly onRender: (alpha: number, fps: number) => void;

  constructor(
    onFixedUpdate: (dt: number) => void,
    onRender: (alpha: number, fps: number) => void
  ) {
    this.onFixedUpdate = onFixedUpdate;
    this.onRender = onRender;
  }

  public start(): void {
    if (this.rafId !== null) return;
    const now = performance.now();
    this.lastTimestamp = now;
    this.lastRenderTimestamp = now;
    this.fpsWindowStart = now;
    this.accumulator = 0;
    this.frameCounter = 0;
    this.rafId = requestAnimationFrame(this.tick);
  }

  public stop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public getFps(): number {
    return this.currentFps;
  }

  private tick = (now: number): void => {
    this.rafId = requestAnimationFrame(this.tick);

    const rawDeltaMs = Math.min(100, Math.max(0, now - this.lastTimestamp));
    this.lastTimestamp = now;
    this.accumulator += rawDeltaMs / 1000;

    // Step simulation at exact 1/60s increments (max 4 steps per frame to avoid hitching)
    let steps = 0;
    while (this.accumulator >= Fixed60FpsLoop.FIXED_DT && steps < 4) {
      this.onFixedUpdate(Fixed60FpsLoop.FIXED_DT);
      this.accumulator -= Fixed60FpsLoop.FIXED_DT;
      steps++;
    }

    // Pace canvas present cleanly at 60 FPS (with 0.8ms tolerance so 60Hz VSync never skips a frame!)
    const sinceRender = now - this.lastRenderTimestamp;
    if (sinceRender >= Fixed60FpsLoop.FRAME_INTERVAL_MS - 0.8) {
      this.lastRenderTimestamp = now - (sinceRender % Fixed60FpsLoop.FRAME_INTERVAL_MS);
      const alpha = this.accumulator / Fixed60FpsLoop.FIXED_DT;

      this.frameCounter++;
      const elapsedFpsMs = now - this.fpsWindowStart;
      if (elapsedFpsMs >= 500) {
        this.currentFps = Math.min(
          60,
          Math.round((this.frameCounter * 1000) / elapsedFpsMs)
        );
        this.frameCounter = 0;
        this.fpsWindowStart = now;
      }

      this.onRender(alpha, this.currentFps);
    }
  };
}
