/**
 * Configuration for the Damascene Syrian street world, main hummus shop,
 * model alignment, animation clips, and Arabic UI labels.
 */

export const STREET_WORLD = {
  /** Straight drivable street length along the Z axis */
  length: 200,
  halfLength: 100,
  /** Drivable asphalt width between sidewalks */
  roadWidth: 16,
  halfRoadWidth: 8,
  /** Sidewalk width on each side of the road */
  sidewalkWidth: 4.5,
  /** Total span from west building line to east building line */
  streetSpanHalf: 12.5,
  /** Circular turnaround plaza radius at both street ends (z = ±100) */
  plazaRadius: 21,
  /** Center Damascene fountain planter radius inside each turnaround plaza */
  fountainRadius: 2.2,
  /** Physics wall segments around each turnaround plaza */
  plazaWallSegments: 10,
  /** Visual boundary wall height along outer street/plaza edges */
  wallHeight: 2.2,
  gravity: -22,
} as const;

export const SHOP_CONFIG = {
  /** Main shop center sits on the West sidewalk line facing East (+X) */
  position: [-12.5, 0, 0] as [number, number, number],
  width: 11.5, // along Z
  depth: 6.2, // along X (extends into -X)
  height: 8.2,
  /** World-space point directly in front of the open counter (used for interaction distance) */
  counterInteractPoint: [-9.2, 0, 0] as [number, number, number],
  signText: 'بعمرو الحمص ما اجا ناعم',
  /** Display hummus plate spots along the shop counter */
  counterPlatePositions: [
    [-10.35, 1.07, -2.4],
    [-10.35, 1.07, -1.2],
    [-10.35, 1.07, 0.0],
    [-10.35, 1.07, 1.2],
    [-10.35, 1.07, 2.4],
  ] as [number, number, number][],
} as const;

export const WORLD_MODELS = {
  van: {
    targetMaxSize: 4.9,
    /** Adjust in Math.PI / 2 steps if van.glb faces a different axis */
    forwardRotationY: 0,
    colliderHalfExtents: [1.05, 1.05, 2.35] as [number, number, number],
    colliderCenterY: 1.05,
    /** Local offset to the driver's door (facing West sidewalk at spawnYaw = 0) */
    driverDoorLocalOffset: [-1.45, 0, 0.85] as [number, number, number],
    /** Local offset to the rear loading doors */
    backDoorLocalOffset: [0, 0, -2.95] as [number, number, number],
    exitFallbackOffsets: [
      [-1.95, 0, 0.85],
      [1.95, 0, 0.85],
      [0, 0, -3.2],
      [0, 0, 3.2],
    ] as [number, number, number][],
    /** Parked beside the shop on the main road, clear of the start camera's sightline to the shop sign */
    spawnPosition: [-4.4, 0.05, 5.2] as [number, number, number],
    spawnYaw: 0,
  },
  man: {
    targetMaxSize: 1.82,
    /** Adjust in Math.PI / 2 steps if man.glb faces a different axis */
    forwardRotationY: 0,
    colliderHalfHeight: 0.56,
    colliderRadius: 0.34,
    /** Starts on the sidewalk facing the main shop counter & sign */
    spawnPosition: [-8.0, 0.08, 0.35] as [number, number, number],
    spawnYaw: -Math.PI * 0.48,
    /**
     * Inspected updated `public/models/man.glb` (`rp_nathan_animated_003_walking`):
     * Contains 1 animation clip: `'Take 001'` (walking).
     * No dedicated idle or carry clip, so idle breathes subtly and carried plates
     * attach cleanly in front of the body (one per hand).
     */
    animations: {
      idle: null as string | null,
      walk: 'Take 001' as string | null,
      carry: null as string | null,
      idleFallbackPattern: /idle|stand|breath/i,
      walkFallbackPattern: /walk|take 001|run|move/i,
      carryFallbackPattern: /carry|hold/i,
      crossfadeDuration: 0.22,
    },
    /** Local offsets for carried hummus plates (one per hand) when no carry clip exists */
    carriedPlateOffsets: [
      [-0.29, 1.06, 0.46], // Left hand slot
      [0.29, 1.06, 0.46], // Right hand slot
    ] as [number, number, number][],
    proceduralMotion: {
      idleBreathFreq: 2.3,
      idleBreathScale: 0.015,
      walkBobFreq: 10.5,
      walkBobHeight: 0.04,
      walkSwayRoll: 0.04,
    },
  },
} as const;

export const WORLD_CAMERA = {
  fov: 52,
  near: 0.3,
  far: 360,
  wallClipMargin: 1.05,
  minHeight: 1.25,
  onFoot: {
    distance: 8.6,
    height: 3.15,
    lookAtHeight: 2.85,
    positionDamping: 6.5,
    targetDamping: 9.0,
    recenterDamping: 7.5,
    recenterEpsilonRad: 0.015,
  },
  driving: {
    distance: 10.2,
    height: 4.55,
    lookAtHeight: 1.55,
    lookAheadDistance: 2.6,
    positionDamping: 5.2,
    targetDamping: 7.8,
  },
} as const;

export const TOUCH_TUNING = {
  /** Radial dead zone (0..1) before movement starts */
  joystickDeadzone: 0.15,
  /** Response curve exponent (>1 gives finer slow-walk control on light pushes) */
  joystickResponseCurve: 1.65,
  /** Maximum thumb travel radius (px) from floating joystick center */
  joystickMaxRadius: 50,
  /** Horizontal camera orbit sensitivity (radians per pixel dragged) */
  cameraDragSensitivity: 0.0065,
  /** Ignore sub-pixel touch jitter before starting horizontal camera turn */
  cameraDragDeadzonePx: 2,
} as const;

export const STREET_TEXT = {
  enterVan: 'اركب',
  exitVan: 'انزل',
  resetVan: 'رجّع الفان',
  resetVanToast: 'رجّعنا الفان للطريق',
  recenterCamera: 'توسيط الكاميرا',
  shopPlaceName: 'المحل',
  mapTitle: 'خريطة المدينة',
  navigate: 'دلّني',
  cancelNav: 'إلغاء',
  arrivedToast: 'وصلت!',
  metersShort: 'م',
  closeMap: 'إغلاق',
  gas: 'بنزين',
  brake: 'فرامل',
  takePlate: 'احمل صحن',
  returnPlate: 'رجّع للمحل',
  loadVan: 'حمّل عالفان',
  unloadVan: 'تفريغ',
  handsHud: 'بالإيد',
  vanHud: 'بالفان',
  mustDropPlatesToast: 'حط الصحون بالأول',
  vanFullToast: 'الفان مليان!',
  unloadPanelTitle: 'تفريغ الفان',
  unloadPanelHint: 'اختار الصحون يلي بدك تحملها',
  unloadEmpty: 'الفان فاضي حالياً',
  handsFullHint: 'إيديك مليانين',
  confirm: 'تأكيد',
  cancel: 'إلغاء',
  classicPlate: 'كلاسيك',
  pauseTitle: 'استراحة',
  resume: 'كمّل',
  reset: 'إعادة ضبط',
  backToMenu: 'رجوع للقائمة',
  pauseLabel: 'إيقاف مؤقت',
  ordersTitle: 'الطلبات',
  ordersEmpty: 'ما في طلبات حالياً — الطلب الجاي قريب!',
  quickTakePlates: 'خد صحون',
  deliverPlate: 'قدّم صحن',
  noPlatesInHands: 'ما معك صحون!',
  deliveredProgress: 'التسليم',
  remainingPlates: 'باقي',
  timeFrozen: 'الوقت متوقف',
  marketValueLabel: 'بسعر السوق',
  currency: 'ل.س',
  paymentTitle: 'الحساب',
  amountRequestedLabel: 'المبلغ المطلوب',
  marketPricePrefix: 'السعر الرائج:',
  fillMarketPrice: 'عبّي السعر الرائج',
  confirmPayment: 'تأكيد واستلام',
  newOrderToast: 'طلب جديد',
  orderExpiredToast: 'انتهى وقت الطلب',
  maxOrdersToast: 'عندك 3 طلبات حالياً',
  paidToast: 'قبضت',
  debugSpawnOrder: '+ طلب تجريبي',
} as const;
