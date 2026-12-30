import { TOWN_LAYOUT, type TownAreaId } from './townLayout';

export interface DeliveryDoor {
  id: string;
  label: string;
  /** World position right at the house/building front door */
  position: [number, number, number];
  /** Nearby free road parking spot for the van (for the next delivery phase) */
  parkingSpot: {
    position: [number, number, number];
    yaw: number;
  };
}

export interface TownAreaLocation {
  id: TownAreaId;
  nameAr: string;
  /** Area gate entrance center (world space) */
  gatePosition: [number, number, number];
  /** Area turnaround square center (world space) */
  center: [number, number, number];
  /** Rough radius covering the neighborhood */
  radius: number;
  /** 4–6 deliverable house/shop doors inside this area */
  doors: DeliveryDoor[];
}

const [yahmour, mintar, husseinBahr] = TOWN_LAYOUT.neighborhoods;
const oq = TOWN_LAYOUT.oldQuarter;
const farm = TOWN_LAYOUT.farm;

/**
 * Delivery addresses prepared for the next gameplay phase.
 * No markers or delivery logic are attached yet.
 */
export const TOWN_LOCATIONS: TownAreaLocation[] = [
  {
    id: 'yahmour',
    nameAr: yahmour.nameAr,
    gatePosition: [yahmour.gateOffsetX, 0, yahmour.junctionZ],
    center: [yahmour.plazaX, 0, yahmour.junctionZ],
    radius: 135,
    doors: [
      {
        id: 'yahmour-door-1',
        label: 'عمارة الياسمين - باب ١',
        position: [72, 0, yahmour.junctionZ - 10.6],
        parkingSpot: { position: [72, 0, yahmour.junctionZ - 4.2], yaw: Math.PI / 2 },
      },
      {
        id: 'yahmour-door-2',
        label: 'بناية الأرز - باب ٢',
        position: [122, 0, yahmour.junctionZ + 10.6],
        parkingSpot: { position: [122, 0, yahmour.junctionZ + 4.2], yaw: Math.PI / 2 },
      },
      {
        id: 'yahmour-door-3',
        label: 'دار الزيتون - باب ٣',
        position: [172, 0, yahmour.junctionZ - 10.6],
        parkingSpot: { position: [172, 0, yahmour.junctionZ - 4.2], yaw: Math.PI / 2 },
      },
      {
        id: 'yahmour-door-4',
        label: 'برج الساعة - الدكان الشرقي',
        position: [218, 0, yahmour.junctionZ + 10.6],
        parkingSpot: { position: [218, 0, yahmour.junctionZ + 4.2], yaw: Math.PI / 2 },
      },
      {
        id: 'yahmour-door-5',
        label: 'ساحة يحمور - عمارة النور',
        position: [yahmour.plazaX + 20.5, 0, yahmour.junctionZ - 2],
        parkingSpot: { position: [yahmour.plazaX + 12.5, 0, yahmour.junctionZ], yaw: 0 },
      },
    ],
  },
  {
    id: 'mintar',
    nameAr: mintar.nameAr,
    gatePosition: [-mintar.gateOffsetX, 0, mintar.junctionZ],
    center: [mintar.plazaX, 0, mintar.junctionZ],
    radius: 135,
    doors: [
      {
        id: 'mintar-door-1',
        label: 'عمارة النسيم - باب ١',
        position: [-72, 0, mintar.junctionZ - 10.6],
        parkingSpot: { position: [-72, 0, mintar.junctionZ - 4.2], yaw: -Math.PI / 2 },
      },
      {
        id: 'mintar-door-2',
        label: 'دار المنطار - باب ٢',
        position: [-122, 0, mintar.junctionZ + 10.6],
        parkingSpot: { position: [-122, 0, mintar.junctionZ + 4.2], yaw: -Math.PI / 2 },
      },
      {
        id: 'mintar-door-3',
        label: 'بناية الخزان - باب ٣',
        position: [-176, 0, mintar.junctionZ - 10.6],
        parkingSpot: { position: [-176, 0, mintar.junctionZ - 4.2], yaw: -Math.PI / 2 },
      },
      {
        id: 'mintar-door-4',
        label: 'مجمع السنديان - باب ٤',
        position: [-224, 0, mintar.junctionZ + 10.6],
        parkingSpot: { position: [-224, 0, mintar.junctionZ + 4.2], yaw: -Math.PI / 2 },
      },
      {
        id: 'mintar-door-5',
        label: 'ساحة المنطار - عمارة الهنا',
        position: [mintar.plazaX - 20.5, 0, mintar.junctionZ + 2],
        parkingSpot: { position: [mintar.plazaX - 12.5, 0, mintar.junctionZ], yaw: Math.PI },
      },
    ],
  },
  {
    id: 'hussein_bahr',
    nameAr: husseinBahr.nameAr,
    gatePosition: [husseinBahr.gateOffsetX, 0, husseinBahr.junctionZ],
    center: [husseinBahr.plazaX, 0, husseinBahr.junctionZ],
    radius: 135,
    doors: [
      {
        id: 'hussein-door-1',
        label: 'عمارة الموج - باب ١',
        position: [74, 0, husseinBahr.junctionZ - 10.6],
        parkingSpot: { position: [74, 0, husseinBahr.junctionZ - 4.2], yaw: Math.PI / 2 },
      },
      {
        id: 'hussein-door-2',
        label: 'دار الصيادين - باب ٢',
        position: [126, 0, husseinBahr.junctionZ + 10.6],
        parkingSpot: { position: [126, 0, husseinBahr.junctionZ + 4.2], yaw: Math.PI / 2 },
      },
      {
        id: 'hussein-door-3',
        label: 'بناية الشاطئ - باب ٣',
        position: [176, 0, husseinBahr.junctionZ - 10.6],
        parkingSpot: { position: [176, 0, husseinBahr.junctionZ - 4.2], yaw: Math.PI / 2 },
      },
      {
        id: 'hussein-door-4',
        label: 'قوس البحر - الدار الشمالية',
        position: [220, 0, husseinBahr.junctionZ - 10.6],
        parkingSpot: { position: [220, 0, husseinBahr.junctionZ - 4.2], yaw: Math.PI / 2 },
      },
      {
        id: 'hussein-door-5',
        label: 'ساحة حصين البحر - عمارة النخيل',
        position: [husseinBahr.plazaX + 20.5, 0, husseinBahr.junctionZ],
        parkingSpot: { position: [husseinBahr.plazaX + 12.5, 0, husseinBahr.junctionZ], yaw: 0 },
      },
    ],
  },
  {
    id: 'dweir_sheikh_saad',
    nameAr: oq.nameAr,
    gatePosition: [0, 0, oq.gateZ],
    center: [0, oq.elevation, oq.plazaZ],
    radius: 110,
    doors: [
      {
        id: 'dweir-door-1',
        label: 'بيت الحجر - أول الطلعة',
        position: [-8.6, oq.elevation, -334],
        parkingSpot: { position: [-3.2, oq.elevation, -334], yaw: Math.PI },
      },
      {
        id: 'dweir-door-2',
        label: 'دار المختار - الحارة القديمة',
        position: [8.6, oq.elevation, -352],
        parkingSpot: { position: [3.2, oq.elevation, -352], yaw: Math.PI },
      },
      {
        id: 'dweir-door-3',
        label: 'بيت التين - الزقاق الغربي',
        position: [-8.6, oq.elevation, -372],
        parkingSpot: { position: [-3.2, oq.elevation, -372], yaw: Math.PI },
      },
      {
        id: 'dweir-door-4',
        label: 'فرن الشيخ سعد',
        position: [8.6, oq.elevation, -384],
        parkingSpot: { position: [3.2, oq.elevation, -384], yaw: Math.PI },
      },
      {
        id: 'dweir-door-5',
        label: 'ساحة البير - الدار العتيقة',
        position: [0, oq.elevation, oq.plazaZ - 17.8],
        parkingSpot: { position: [0, oq.elevation, oq.plazaZ - 10.5], yaw: Math.PI / 2 },
      },
    ],
  },
  {
    id: 'beit_kammouneh_farm',
    nameAr: farm.nameAr,
    gatePosition: [farm.gateX, 0, farm.junctionZ],
    center: [farm.yardX, 0, farm.junctionZ],
    radius: 140,
    doors: [
      {
        id: 'farm-door-1',
        label: 'البيت الرئيسي - مزرعة بيت كمونة',
        position: [farm.yardX, 0, farm.junctionZ - 21.5],
        parkingSpot: { position: [farm.yardX, 0, farm.junctionZ - 12.5], yaw: Math.PI / 2 },
      },
      {
        id: 'farm-door-2',
        label: 'مخزن الزيتون',
        position: [farm.yardX + 21.5, 0, farm.junctionZ - 6],
        parkingSpot: { position: [farm.yardX + 13.5, 0, farm.junctionZ - 6], yaw: 0 },
      },
      {
        id: 'farm-door-3',
        label: 'بيت الناطور',
        position: [farm.yardX - 18.5, 0, farm.junctionZ - 16],
        parkingSpot: { position: [farm.yardX - 11.5, 0, farm.junctionZ - 10], yaw: Math.PI / 2 },
      },
      {
        id: 'farm-door-4',
        label: 'سقيفة الحقل الجنوبي',
        position: [farm.yardX + 10, 0, farm.junctionZ + 22.0],
        parkingSpot: { position: [farm.yardX + 10, 0, farm.junctionZ + 14.0], yaw: -Math.PI / 2 },
      },
    ],
  },
];

export function getLocationById(id: TownAreaId): TownAreaLocation | undefined {
  return TOWN_LOCATIONS.find((loc) => loc.id === id);
}
