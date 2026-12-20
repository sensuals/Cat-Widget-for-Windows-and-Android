export type SpriteSheetName =
  | 'nongkrong'
  | 'lari'
  | 'jalan'
  | 'makan'
  | 'ngelus_muka'
  | 'mandi'
  | 'bermain'
  | 'tidur'
  | 'rebahan';

export const SPRITE_FRAME_W = 112;
export const SPRITE_FRAME_H = 96;
export const SPRITE_FRAME_COUNT = 4;

const SHEET_NAMES: SpriteSheetName[] = [
  'nongkrong',
  'lari',
  'jalan',
  'makan',
  'ngelus_muka',
  'mandi',
  'bermain',
  'tidur',
  'rebahan',
];

export type DrawableSprite = ImageBitmap | HTMLImageElement;

/**
 * Pre-decodes every pixel-art sprite sheet into GPU-ready ImageBitmap instances
 * when supported, eliminating main-thread decode hiccups for locked 60 FPS playback.
 */
export class SpriteAtlas {
  private sprites = new Map<SpriteSheetName, DrawableSprite>();
  private ready = false;

  public async loadAll(baseUrl = '/sprites'): Promise<void> {
    const canBitmap = typeof createImageBitmap === 'function';

    const loads = SHEET_NAMES.map(async (name) => {
      try {
        const img = await loadHtmlImage(`${baseUrl}/${name}.png`);
        if (canBitmap) {
          try {
            const bmp = await createImageBitmap(img);
            this.sprites.set(name, bmp);
            return;
          } catch {
            // Fall back to HTMLImageElement if ImageBitmap fails in older WebViews
          }
        }
        this.sprites.set(name, img);
      } catch {
        // Skip failed sheet gracefully
      }
    });

    await Promise.all(loads);
    this.ready = true;
  }

  public isReady(): boolean {
    return this.ready;
  }

  public get(name: SpriteSheetName): DrawableSprite | undefined {
    return this.sprites.get(name);
  }
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = src;
  });
}

export const spriteAtlas = new SpriteAtlas();
