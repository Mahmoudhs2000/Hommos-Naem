import { getDifficultyConfig } from '@/src/config/difficulty';
import { TOWN_LOCATIONS } from '@/src/config/locations';
import { SHOP_CONFIG } from '@/src/config/streetConfig';
import { type TownAreaId } from '@/src/config/townLayout';
import { buildRoadRoute } from '@/src/services/navigation';

export interface CustomerAppearance {
  shirtColor: string;
  pantsColor: string;
  skinColor: string;
  hairColor: string;
  accentColor: string;
  hasMustache: boolean;
  hasHat: boolean;
  facingYaw: number;
}

export interface DeliveryOrder {
  id: string;
  customerName: string;
  areaId: TownAreaId;
  areaName: string;
  doorId: string;
  doorLabel: string;
  doorPosition: [number, number, number];
  parkingPosition: [number, number, number];
  requiredPlates: number;
  deliveredPlates: number;
  durationSec: number;
  remainingSec: number;
  timerFrozen: boolean;
  roadDistanceMeters: number;
  appearance: CustomerAppearance;
}

const SYRIAN_NAMES = [
  'أبو سامر',
  'أم خالد',
  'فادي',
  'رنا',
  'مازن',
  'نور',
  'طارق',
  'هبة',
  'ياسر',
  'سلمى',
  'باسل',
  'لينا',
  'رامي',
  'ندى',
  'وسيم',
  'ديما',
  'عمر',
  'منى',
  'أبو طارق',
  'أم ريم',
  'زياد',
  'دانا',
  'كريم',
  'سارة',
] as const;

const SHIRT_COLORS = [
  '#C65A47',
  '#3A6D8C',
  '#4A7C59',
  '#C88E26',
  '#7A5488',
  '#367D7F',
  '#B85E7A',
  '#D47A3C',
  '#5A6B8C',
  '#6E8C4A',
] as const;

const PANTS_COLORS = ['#2A364F', '#4A403A', '#3B4A4A', '#5C4B3B', '#2F333C'] as const;
const SKIN_COLORS = ['#E8B994', '#DDA67C', '#CFA078', '#E5BE9B'] as const;
const HAIR_COLORS = ['#2A1F18', '#4A3324', '#3D2B1F', '#6B5647'] as const;
const ACCENT_COLORS = ['#E9B44C', '#D9482B', '#FFF1D0', '#2F7D4A', '#3A5E7A'] as const;

function pickRandom<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

/**
 * Converts Arabic-Indic (٠-٩) and Eastern Arabic-Indic (۰-۹) digits to Western (0-9).
 */
export function normalizeArabicDigits(raw: string): string {
  return raw
    .replace(/[٠-٩]/g, (ch) => String(ch.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (ch) => String(ch.charCodeAt(0) - 0x06f0));
}

/**
 * Keeps whole non-negative digits only (accepts Western and Arabic digits).
 */
export function sanitizeWholeNumberInput(raw: string): string {
  return normalizeArabicDigits(raw).replace(/[^0-9]/g, '');
}

/**
 * Parses a whole non-negative integer from Western/Arabic digits, or returns null.
 */
export function parseWholeNumber(raw: string): number | null {
  const cleaned = sanitizeWholeNumberInput(raw);
  if (cleaned.length === 0) {
    return null;
  }
  const value = Number.parseInt(cleaned, 10);
  if (!Number.isFinite(value) || value < 0) {
    return null;
  }
  return value;
}

/** Formats seconds into M:SS for order countdown badges. */
export function formatOrderTimer(seconds: number): string {
  const clamped = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

/** Weighted plate count strictly matching config/difficulty.ts quantityBuckets. */
function rollPlateQuantity(): number {
  const { quantityBuckets } = getDifficultyConfig().orders;
  const totalWeight = quantityBuckets.reduce((sum, b) => sum + b.weight, 0);
  let r = Math.random() * totalWeight;
  for (const bucket of quantityBuckets) {
    r -= bucket.weight;
    if (r <= 0) {
      const span = bucket.max - bucket.min + 1;
      return bucket.min + Math.floor(Math.random() * span);
    }
  }
  const last = quantityBuckets[quantityBuckets.length - 1];
  return last.min;
}

/**
 * Calculates order time limit from road distance, plates, and van max speed:
 * duration = roadDistance / (0.6 * vanMaxSpeed) + ceil(plates / 2) * 16 + 60
 * then * 1.25 and rounded up to next 30s.
 */
export function calculateOrderDurationSec(roadDistanceMeters: number, plates: number): number {
  const diff = getDifficultyConfig();
  const { timeLimit } = diff.orders;
  const vanMaxSpeed = diff.driving.maxForwardSpeed;

  const travelSec = roadDistanceMeters / (timeLimit.speedFactor * vanMaxSpeed);
  const handoffSec = Math.ceil(plates / 2) * timeLimit.secondsPerPairOfPlates;
  const rawSec = travelSec + handoffSec + timeLimit.bufferSeconds;
  const scaledSec = rawSec * timeLimit.multiplier;
  return Math.ceil(scaledSec / timeLimit.roundUpStepSec) * timeLimit.roundUpStepSec;
}

export function getRandomNextOrderDelaySec(): number {
  const { nextOrderMinDelaySec, nextOrderMaxDelaySec } = getDifficultyConfig().orders;
  return (
    nextOrderMinDelaySec + Math.random() * (nextOrderMaxDelaySec - nextOrderMinDelaySec)
  );
}

let orderIdCounter = 1;

/**
 * Generates a new random delivery order at a free door (never two active orders
 * at the same door), weighting the farm lower than residential/old-quarter areas.
 */
export function generateRandomOrder(activeDoorIds: Set<string>): DeliveryOrder | null {
  const { farmWeight, neighborhoodWeight } = getDifficultyConfig().orders;

  const areaCandidates = TOWN_LOCATIONS.map((area) => {
    const freeDoors = area.doors.filter((d) => !activeDoorIds.has(d.id));
    const weight = area.id === 'beit_kammouneh_farm' ? farmWeight : neighborhoodWeight;
    return { area, freeDoors, weight };
  }).filter((entry) => entry.freeDoors.length > 0);

  if (areaCandidates.length === 0) {
    return null;
  }

  const totalWeight = areaCandidates.reduce((sum, entry) => sum + entry.weight, 0);
  let r = Math.random() * totalWeight;
  let chosen = areaCandidates[areaCandidates.length - 1];
  for (const entry of areaCandidates) {
    r -= entry.weight;
    if (r <= 0) {
      chosen = entry;
      break;
    }
  }

  const door = pickRandom(chosen.freeDoors);
  const requiredPlates = rollPlateQuantity();
  const route = buildRoadRoute(0, SHOP_CONFIG.position[2], {
    x: door.parkingSpot.position[0],
    y: door.parkingSpot.position[1],
    z: door.parkingSpot.position[2],
  });
  const roadDistanceMeters = Math.round(route.totalMeters);
  const durationSec = calculateOrderDurationSec(roadDistanceMeters, requiredPlates);

  const facingYaw = Math.atan2(
    door.parkingSpot.position[0] - door.position[0],
    door.parkingSpot.position[2] - door.position[2],
  );

  return {
    id: `order-${orderIdCounter++}-${Date.now()}`,
    customerName: pickRandom(SYRIAN_NAMES),
    areaId: chosen.area.id,
    areaName: chosen.area.nameAr,
    doorId: door.id,
    doorLabel: door.label,
    doorPosition: door.position,
    parkingPosition: door.parkingSpot.position,
    requiredPlates,
    deliveredPlates: 0,
    durationSec,
    remainingSec: durationSec,
    timerFrozen: false,
    roadDistanceMeters,
    appearance: {
      shirtColor: pickRandom(SHIRT_COLORS),
      pantsColor: pickRandom(PANTS_COLORS),
      skinColor: pickRandom(SKIN_COLORS),
      hairColor: pickRandom(HAIR_COLORS),
      accentColor: pickRandom(ACCENT_COLORS),
      hasMustache: Math.random() < 0.45,
      hasHat: Math.random() < 0.55,
      facingYaw,
    },
  };
}
