export type GraphicsQuality = 'low' | 'high';

export const PALETTE = {
  chickpeaGold: '#E9B44C',
  chickpeaGoldDark: '#C88E26',
  tahiniCream: '#FFF1D0',
  tahiniCreamDark: '#E8D2A1',
  parsleyGreen: '#2F7D4A',
  parsleyGreenDark: '#1E5631',
  paprikaRed: '#D9482B',
  paprikaRedDark: '#A53018',
  nightBlue: '#1F2A44',
  nightBlueDeep: '#131B2E',
  skyZenith: '#3A5379',
  skyMid: '#B97A6A',
  skyHorizon: '#F4B66D',
  fogColor: '#EAB877',
  asphalt: '#3A3E48',
  asphaltDark: '#2C3039',
  sidewalk: '#C9B596',
  curb: '#A89477',
  sandstoneA: '#E8C596',
  sandstoneB: '#DFAA7C',
  sandstoneC: '#F0D9B5',
  terracotta: '#C66A4B',
  oliveLeaf: '#527846',
  warmBulb: '#FFE199',
} as const;

export const STORAGE_KEYS = {
  settings: 'hummus_naem_settings_v1',
  wallet: 'hummus_naem_wallet_v1',
} as const;

export const MODEL_TUNING = {
  van: {
    targetMaxSize: 4.5,
    position: [-1.15, 0, 0.35] as [number, number, number],
    rotationY: 0.56,
  },
  man: {
    targetMaxSize: 1.78,
    position: [0.95, 0, 1.55] as [number, number, number],
    rotationY: 0.34,
  },
} as const;

/**
 * Camera framing shifts lookAt slightly to the right in world space (+X)
 * so the van & man sit cleanly in the left-center of the screen,
 * leaving the right side (Arabic RTL) unobstructed for the title sign and buttons.
 */
export const CAMERA_CONFIG = {
  fov: 38,
  near: 0.2,
  far: 120,
  basePosition: [2.45, 2.35, 8.65] as [number, number, number],
  baseTarget: [1.15, 1.28, 0.4] as [number, number, number],
  driftX: 0.48,
  driftY: 0.14,
  driftZ: 0.32,
  driftSpeed: 0.28,
  targetDriftX: 0.16,
  targetDriftY: 0.06,
  damping: 3.2,
} as const;

export const RENDER_CONFIG = {
  maxPixelRatio: 1.5,
  softwarePixelRatio: 1.0,
  qualityPresets: {
    low: {
      pixelRatioCap: 1.0,
      shadows: false,
      shadowMapSize: 512,
      enableRimLight: false,
      enableLampGlowLights: false,
      antialias: false,
    },
    high: {
      pixelRatioCap: 1.5,
      shadows: true,
      shadowMapSize: 1024,
      enableRimLight: false,
      enableLampGlowLights: false,
      antialias: true,
    },
  } as Record<
    GraphicsQuality,
    {
      pixelRatioCap: number;
      shadows: boolean;
      shadowMapSize: number;
      enableRimLight: boolean;
      enableLampGlowLights: boolean;
      antialias: boolean;
    }
  >,
  loadingMinDisplayMs: 950,
  loadingFinishDelayMs: 320,
} as const;

export const DEBUG_CONFIG = {
  /** Set to true to display live pointer & input state over the game screen */
  showInputOverlay: false,
  /** Set to true to display Rapier physics collider wireframes in the 3D scene */
  showColliders: false,
  /** Set to true to display live FPS, draw calls, triangles, geometries & textures */
  showPerfOverlay: false,
} as const;

export const ARABIC_TEXT = {
  gameTitle: 'حمص ناعم',
  gameSubtitle: 'توصيل طازج بالحارة',
  playButton: 'يلا نوصّل',
  settingsButton: 'الإعدادات',
  howToPlayButton: 'كيف تلعب',
  rotateTitle: 'لفّ موبايلك',
  rotateHint: 'اللعبة مصممة بالعرض لأحلى تجربة',
  loadingLabel: 'عم نحضّر صحن الحمص...',
  loadingReady: 'الحمص جاهز!',
  settings: {
    title: 'الإعدادات',
    sound: 'الأصوات',
    music: 'الموسيقى',
    vibration: 'الاهتزاز',
    graphics: 'جودة الرسومات',
    graphicsLow: 'خفيفة',
    graphicsHigh: 'عالية',
    perfOverlay: 'إحصائيات الأداء',
    on: 'شغّال',
    off: 'مطفي',
    marketPrice: 'سعر صحن الحمص الرائج',
    currency: 'ل.س',
    close: 'تمام',
  },
  howToPlay: {
    title: 'كيف تلعب',
    body: 'قريباً بتقدر تسوق الفان بشوارع المدينة وتوصّل طلبات الحمص الطازجة لأهل الحارة قبل ما تبرد! خليك جاهز، المطبخ عم يحضّر الطلبيات.',
    close: 'فهمت',
  },
  gamePlaceholder: {
    title: 'المشوار الجاي',
    body: 'شاشة اللعب قيد التجهيز. حالياً الفان جاهز والشارع بانتظارك!',
    backButton: 'رجوع للقائمة',
  },
  webglFallbackTitle: 'تعذّر تشغيل المشهد ثلاثي الأبعاد',
  webglFallbackBody: 'يمكن المتصفح ما بيدعم WebGL حالياً، بس فيك تكمل وتتصفح القائمة.',
} as const;
