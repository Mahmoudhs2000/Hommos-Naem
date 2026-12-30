import * as THREE from 'three';
import { PALETTE } from '@/src/config/gameConfig';

export type ArabicSignVariant = 'shop' | 'gate' | 'farmGate';

let fontsReadyPromise: Promise<void> | null = null;

function ensureLalezarLoaded(): Promise<void> {
  if (fontsReadyPromise) {
    return fontsReadyPromise;
  }
  fontsReadyPromise = (async () => {
    if (typeof document === 'undefined' || !document.fonts) {
      return;
    }
    try {
      await document.fonts.load('400 92px "Lalezar"');
      await document.fonts.ready;
    } catch {
      // Proceed with fallback font if the Font Loading API rejects.
    }
  })();
  return fontsReadyPromise;
}

const textureCache = new Map<string, Promise<THREE.CanvasTexture | null>>();

/**
 * Generates and caches sharp sRGB CanvasTextures with properly connected
 * RTL Arabic text rendered after the bundled Lalezar font finishes loading.
 */
export function getArabicSignTexture(
  text: string,
  variant: ArabicSignVariant,
  maxAnisotropy: number,
  accentColor?: string,
): Promise<THREE.CanvasTexture | null> {
  const key = `${variant}|${accentColor ?? ''}|${text}`;
  const existing = textureCache.get(key);
  if (existing) {
    return existing;
  }

  const promise = (async () => {
    await ensureLalezarLoaded();

    if (typeof document === 'undefined') {
      return null;
    }

    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = variant === 'shop' ? 256 : 224;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return null;
    }

    const isShop = variant === 'shop';
    const isFarm = variant === 'farmGate';

    const bg = isShop
      ? PALETTE.tahiniCream
      : isFarm
        ? '#5E3D24'
        : (accentColor ?? PALETTE.nightBlue);
    const outerBorder = isShop
      ? PALETTE.paprikaRed
      : isFarm
        ? PALETTE.chickpeaGold
        : PALETTE.chickpeaGold;
    const innerBorder = isShop
      ? PALETTE.chickpeaGold
      : isFarm
        ? '#8B6240'
        : PALETTE.tahiniCream;
    const textFill = isShop ? PALETTE.nightBlue : PALETTE.tahiniCream;
    const textShadow = isShop ? PALETTE.paprikaRed : 'rgba(19, 27, 46, 0.72)';

    // Background enamel/painted panel
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Outer & inner decorative borders
    ctx.strokeStyle = outerBorder;
    ctx.lineWidth = isShop ? 22 : 18;
    ctx.strokeRect(11, 11, canvas.width - 22, canvas.height - 22);

    ctx.strokeStyle = innerBorder;
    ctx.lineWidth = isShop ? 8 : 6;
    ctx.strokeRect(30, 30, canvas.width - 60, canvas.height - 60);

    // Corner ornamental dots
    ctx.fillStyle = isShop ? PALETTE.parsleyGreen : PALETTE.chickpeaGold;
    const dots = [
      [52, 52],
      [canvas.width - 52, 52],
      [52, canvas.height - 52],
      [canvas.width - 52, canvas.height - 52],
    ];
    for (const [dx, dy] of dots) {
      ctx.beginPath();
      ctx.arc(dx, dy, isShop ? 10 : 8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw connected RTL Arabic text with auto-fit sizing so long names never clip
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    let fontSize = isShop ? 92 : 98;
    const maxTextWidth = canvas.width - 130;
    ctx.font = `400 ${fontSize}px "Lalezar", "Tajawal", sans-serif`;
    const measured = ctx.measureText(text).width;
    if (measured > maxTextWidth && measured > 0) {
      fontSize = Math.max(48, Math.floor(fontSize * (maxTextWidth / measured)));
      ctx.font = `400 ${fontSize}px "Lalezar", "Tajawal", sans-serif`;
    }

    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2 + 4;

    ctx.fillStyle = textShadow;
    ctx.fillText(text, centerX + 4, centerY + 6);

    ctx.fillStyle = textFill;
    ctx.fillText(text, centerX, centerY);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
    tex.needsUpdate = true;
    return tex;
  })();

  textureCache.set(key, promise);
  return promise;
}
