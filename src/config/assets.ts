const BASE = import.meta.env.BASE_URL || './';

/**
 * Resolves a static file inside `public/` against Vite's configured base path
 * so URLs work on both web hosting and Capacitor Android (`base: './'`).
 */
export function resolveAssetUrl(relativePath: string): string {
  const normalizedBase = BASE.endsWith('/') ? BASE : `${BASE}/`;
  const normalizedPath = relativePath.startsWith('/')
    ? relativePath.slice(1)
    : relativePath;
  return `${normalizedBase}${normalizedPath}`;
}

export const MODEL_PATHS = {
  van: resolveAssetUrl('models/van.glb'),
  man: resolveAssetUrl('models/man.glb'),
} as const;

export type AudioTrackKey = 'menuMusic' | 'click' | 'start' | 'toggle' | 'back';

/**
 * Audio asset registry for Howler.
 * Leave entries empty (`null`) until real audio files are placed inside `public/audio/`.
 * Example once added: `click: resolveAssetUrl('audio/sfx_click.mp3')`.
 */
export const AUDIO_PATHS: Record<AudioTrackKey, string | null> = {
  menuMusic: null,
  click: null,
  start: null,
  toggle: null,
  back: null,
};
