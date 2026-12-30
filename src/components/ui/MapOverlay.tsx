import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { MapPin, Navigation, Route, ShoppingBag, X } from 'lucide-react';
import { STREET_TEXT } from '@/src/config/streetConfig';
import { TOWN_LAYOUT } from '@/src/config/townLayout';
import {
  buildRoadRoute,
  getMapPlaces,
  getRoadGraph,
  type MapPlaceInfo,
  type NavLocationId,
  type NavPoint,
} from '@/src/services/navigation';
import { type DeliveryOrder, formatOrderTimer } from '@/src/services/orders';
import { useGameStore } from '@/src/store/gameStore';
import { navRuntime } from '@/src/store/navRuntime';
import { ChunkyButton } from './ChunkyButton';

interface MapBounds {
  minX: number;
  minZ: number;
  width: number;
  height: number;
}

/** Computes padded SVG viewBox directly from `TOWN_LAYOUT` geometry. */
function computeMapBounds(): MapBounds {
  let minX: number = -TOWN_LAYOUT.mainRoad.spanHalf;
  let maxX: number = TOWN_LAYOUT.mainRoad.spanHalf;
  let minZ: number = TOWN_LAYOUT.oldQuarter.plazaZ - TOWN_LAYOUT.oldQuarter.plazaRadius;
  let maxZ: number = TOWN_LAYOUT.farm.junctionZ + TOWN_LAYOUT.farm.yardRadius;

  for (const n of TOWN_LAYOUT.neighborhoods) {
    minX = Math.min(minX, n.plazaX - n.plazaRadius);
    maxX = Math.max(maxX, n.plazaX + n.plazaRadius);
    minZ = Math.min(minZ, n.junctionZ - n.plazaRadius);
    maxZ = Math.max(maxZ, n.junctionZ + n.plazaRadius);
  }

  maxX = Math.max(maxX, TOWN_LAYOUT.farm.yardX + TOWN_LAYOUT.farm.yardRadius);

  const padX = 125;
  const padTop = 95;
  const padBottom = 95;
  return {
    minX: minX - padX,
    minZ: minZ - padTop,
    width: maxX - minX + padX * 2,
    height: maxZ - minZ + padTop + padBottom,
  };
}

function pointsToSvgPolyline(points: NavPoint[]): string {
  return points.map((p) => `${p.x.toFixed(1)},${p.z.toFixed(1)}`).join(' ');
}

function toPercentX(worldX: number, bounds: MapBounds): number {
  return ((worldX - bounds.minX) / bounds.width) * 100;
}

function toPercentY(worldZ: number, bounds: MapBounds): number {
  return ((worldZ - bounds.minZ) / bounds.height) * 100;
}

/**
 * Full-screen procedural top-down SVG map generated strictly from `TOWN_LAYOUT`.
 * Pauses gameplay while open (handled in ArenaCanvas/ArenaHud/controllers).
 * Uses NO backdrop-filter over WebGL for fast mobile rendering.
 */
export function MapOverlay() {
  const mapOpen = useGameStore((s) => s.mapOpen);
  const navDestination = useGameStore((s) => s.navDestination);
  const navRoute = useGameStore((s) => s.navRoute);
  const orders = useGameStore((s) => s.orders);
  const setMapOpen = useGameStore((s) => s.setMapOpen);
  const setDestination = useGameStore((s) => s.setDestination);
  const clearDestination = useGameStore((s) => s.clearDestination);

  const [selectedId, setSelectedId] = useState<NavLocationId | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [playerPose, setPlayerPose] = useState({ x: 0, z: 0, yaw: 0 });

  const bounds = useMemo(() => computeMapBounds(), []);
  const graph = useMemo(() => getRoadGraph(), []);
  const places = useMemo(() => getMapPlaces(), []);

  // Snapshot live player pose when opening the map
  useEffect(() => {
    if (!mapOpen) return;
    setPlayerPose({
      x: navRuntime.playerX,
      z: navRuntime.playerZ,
      yaw: navRuntime.playerYaw,
    });
    const activeOrder = navDestination?.doorId
      ? orders.find((o) => o.doorId === navDestination.doorId)
      : undefined;
    if (activeOrder) {
      setSelectedOrderId(activeOrder.id);
      setSelectedId(null);
    } else {
      setSelectedOrderId(null);
      setSelectedId(navDestination?.locationId ?? null);
    }
  }, [mapOpen, navDestination?.locationId, navDestination?.doorId, orders]);

  const selectedOrder: DeliveryOrder | null = useMemo(
    () => (selectedOrderId ? orders.find((o) => o.id === selectedOrderId) ?? null : null),
    [orders, selectedOrderId],
  );

  const selectedPlace: MapPlaceInfo | null = useMemo(
    () => (selectedId ? places.find((p) => p.id === selectedId) ?? null : null),
    [places, selectedId],
  );

  // Preview A* route for selected order door OR selected place
  const previewRoute = useMemo(() => {
    if (!mapOpen) return null;
    if (selectedOrder) {
      return buildRoadRoute(playerPose.x, playerPose.z, {
        x: selectedOrder.parkingPosition[0],
        y: selectedOrder.parkingPosition[1],
        z: selectedOrder.parkingPosition[2],
      });
    }
    if (selectedPlace) {
      return buildRoadRoute(playerPose.x, playerPose.z, selectedPlace.position);
    }
    return null;
  }, [mapOpen, selectedOrder, selectedPlace, playerPose.x, playerPose.z]);

  // Display preview route when selecting an order/place; otherwise display active route
  const displayedRoute = previewRoute ?? navRoute;
  const activeNavMatchesSelection = Boolean(
    navDestination &&
      ((selectedOrder && navDestination.doorId === selectedOrder.doorId) ||
        (selectedPlace &&
          !navDestination.doorId &&
          navDestination.locationId === selectedPlace.id)),
  );

  // Heading angle for SVG arrow pointing UP (0, -1) = North (-Z)
  const playerDeg = 180 - (playerPose.yaw * 180) / Math.PI;

  // Build SVG edge segments directly from graph
  const roadSegments = useMemo(() => {
    return graph.edges.map((edge, idx) => {
      const a = graph.nodes.get(edge.from)!;
      const b = graph.nodes.get(edge.to)!;
      const isRamp = edge.from.startsWith('oq-') && edge.to.startsWith('oq-');
      const isRural =
        edge.from === 'farm-yard' ||
        edge.to === 'farm-yard' ||
        (edge.from === 'j-hussein' && edge.to === 'j-farm');
      const width = isRamp
        ? TOWN_LAYOUT.oldQuarter.rampHalfWidth * 2
        : isRural
          ? TOWN_LAYOUT.mainRoad.ruralHalfWidth * 2
          : TOWN_LAYOUT.mainRoad.width;
      return {
        key: `${edge.from}-${edge.to}-${idx}`,
        x1: a.x,
        y1: a.z,
        x2: b.x,
        y2: b.z,
        width,
        isRamp,
        isRural,
      };
    });
  }, [graph]);

  const handleNavigate = () => {
    if (selectedOrder) {
      setDestination(selectedOrder.areaId, selectedOrder.doorId);
      setMapOpen(false);
      return;
    }
    if (!selectedPlace) return;
    setDestination(selectedPlace.id);
    setMapOpen(false);
  };

  const handleCancelGuidance = () => {
    clearDestination();
  };

  const oq = TOWN_LAYOUT.oldQuarter;
  const farm = TOWN_LAYOUT.farm;

  return (
    <AnimatePresence>
      {mapOpen && (
        <motion.div
          key="map-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          dir="rtl"
          className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-[#131B2E]/90 safe-area-inset"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="flex h-full max-h-[680px] w-full max-w-[920px] flex-col gap-3 rounded-[24px] border-[4px] border-[#1F2A44] bg-[#F5E4BE] p-3 text-[#1F2A44] sm:flex-row sm:p-4"
            style={{
              boxShadow: '0 10px 0 #1F2A44, 0 20px 42px rgba(10, 14, 26, 0.65)',
            }}
          >
            {/* Side control panel (title, close button, selected place card) */}
            <div className="flex shrink-0 flex-col justify-between gap-2.5 sm:w-[250px] md:w-[280px]">
              {/* Header row */}
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-2xl text-[#1F2A44] sm:text-3xl">
                  {STREET_TEXT.mapTitle}
                </h2>
                <button
                  type="button"
                  onClick={() => setMapOpen(false)}
                  aria-label={STREET_TEXT.closeMap}
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border-[3px] border-[#1F2A44] bg-[#FFF1D0] text-[#1F2A44] active:translate-y-[2px]"
                  style={{ boxShadow: '0 3px 0 #1F2A44' }}
                >
                  <X className="h-6 w-6" strokeWidth={3} />
                </button>
              </div>

              {/* Selected place card */}
              <div
                className="flex flex-col gap-2.5 rounded-2xl border-[3px] border-[#1F2A44] bg-[#FFF1D0] p-3.5"
                style={{ boxShadow: '0 4px 0 #1F2A44' }}
              >
                {selectedOrder && previewRoute ? (
                  <>
                    <div className="flex items-center gap-2">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border-[2.5px] border-[#1F2A44] bg-[#D9482B] text-[#FFF1D0]">
                        <ShoppingBag className="h-4 w-4" strokeWidth={2.8} />
                      </span>
                      <div className="flex min-w-0 flex-col leading-tight">
                        <span className="truncate font-display text-xl text-[#1F2A44]">
                          {selectedOrder.customerName}
                        </span>
                        <span className="truncate font-body text-xs font-bold text-[#1F2A44]/75">
                          {selectedOrder.doorLabel}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 rounded-xl border-[2px] border-[#1F2A44]/15 bg-[#F5E4BE]/70 px-3 py-2 font-body text-xs font-extrabold text-[#1F2A44]">
                      <span className="flex items-center gap-1 tabular-nums">
                        <Route className="h-4 w-4 shrink-0 text-[#2F7D4A]" strokeWidth={2.6} />
                        {Math.round(previewRoute.totalMeters)} {STREET_TEXT.metersShort}
                      </span>
                      <span className="tabular-nums text-[#D9482B]">
                        {STREET_TEXT.remainingPlates}{' '}
                        {selectedOrder.requiredPlates - selectedOrder.deliveredPlates}
                      </span>
                      <span className="tabular-nums text-[#1F2A44]">
                        {selectedOrder.timerFrozen
                          ? STREET_TEXT.timeFrozen
                          : formatOrderTimer(selectedOrder.remainingSec)}
                      </span>
                    </div>

                    <ChunkyButton
                      variant="parsley"
                      size="md"
                      soundKey="start"
                      icon={<Navigation className="h-5 w-5" strokeWidth={2.8} />}
                      onClick={handleNavigate}
                      className="w-full"
                    >
                      {STREET_TEXT.navigate}
                    </ChunkyButton>

                    {navDestination && activeNavMatchesSelection && (
                      <ChunkyButton
                        variant="paprika"
                        size="sm"
                        soundKey="back"
                        icon={<X className="h-4 w-4" strokeWidth={2.8} />}
                        onClick={handleCancelGuidance}
                        className="w-full"
                      >
                        {STREET_TEXT.cancelNav}
                      </ChunkyButton>
                    )}
                  </>
                ) : selectedPlace && previewRoute ? (
                  <>
                    <div className="flex items-center gap-2">
                      <span
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border-[2.5px] border-[#1F2A44] text-[#FFF1D0]"
                        style={{ backgroundColor: selectedPlace.accentColor }}
                      >
                        <MapPin className="h-4 w-4" strokeWidth={2.8} />
                      </span>
                      <span className="truncate font-display text-2xl text-[#1F2A44]">
                        {selectedPlace.label}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 rounded-xl border-[2px] border-[#1F2A44]/15 bg-[#F5E4BE]/70 px-3 py-2 font-body text-sm font-extrabold text-[#1F2A44]">
                      <Route className="h-4 w-4 shrink-0 text-[#2F7D4A]" strokeWidth={2.6} />
                      <span className="tabular-nums">
                        {Math.round(previewRoute.totalMeters)} {STREET_TEXT.metersShort}
                      </span>
                    </div>

                    <ChunkyButton
                      variant="parsley"
                      size="md"
                      soundKey="start"
                      icon={<Navigation className="h-5 w-5" strokeWidth={2.8} />}
                      onClick={handleNavigate}
                      className="w-full"
                    >
                      {STREET_TEXT.navigate}
                    </ChunkyButton>

                    {navDestination && activeNavMatchesSelection && (
                      <ChunkyButton
                        variant="paprika"
                        size="sm"
                        soundKey="back"
                        icon={<X className="h-4 w-4" strokeWidth={2.8} />}
                        onClick={handleCancelGuidance}
                        className="w-full"
                      >
                        {STREET_TEXT.cancelNav}
                      </ChunkyButton>
                    )}
                  </>
                ) : (
                  <div className="flex flex-col items-center gap-2 py-2 text-center">
                    <MapPin className="h-7 w-7 text-[#C66A4B]" strokeWidth={2.4} />
                    <p className="font-body text-sm font-bold text-[#1F2A44]/85">
                      {STREET_TEXT.mapTitle}
                    </p>
                    {navDestination && (
                      <ChunkyButton
                        variant="paprika"
                        size="sm"
                        soundKey="back"
                        icon={<X className="h-4 w-4" strokeWidth={2.8} />}
                        onClick={handleCancelGuidance}
                        className="mt-1 w-full"
                      >
                        {STREET_TEXT.cancelNav}
                      </ChunkyButton>
                    )}
                  </div>
                )}
              </div>

              {/* Quick legend for current guidance (desktop/landscape room) */}
              {navDestination && (
                <div className="hidden items-center gap-2 rounded-xl border-[2.5px] border-[#1F2A44] bg-[#2F7D4A] px-3 py-2 text-xs font-extrabold text-[#FFF1D0] sm:flex">
                  <Navigation className="h-4 w-4 shrink-0" strokeWidth={2.6} />
                  <span className="truncate">{navDestination.label}</span>
                </div>
              )}
            </div>

            {/* Procedural top-down SVG map frame */}
            <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-2xl border-[3px] border-[#1F2A44] bg-[#DFC798]">
              {/* Exact aspect-ratio stage so HTML 48px tap targets align sub-pixel with SVG */}
              <div
                className="relative h-full max-h-full max-w-full"
                style={{ aspectRatio: `${bounds.width} / ${bounds.height}` }}
              >
                <svg
                  viewBox={`${bounds.minX} ${bounds.minZ} ${bounds.width} ${bounds.height}`}
                  className="block h-full w-full"
                  role="img"
                  aria-label={STREET_TEXT.mapTitle}
                >
                  {/* Warm terrain base */}
                  <rect
                    x={bounds.minX}
                    y={bounds.minZ}
                    width={bounds.width}
                    height={bounds.height}
                    fill="#DFC798"
                  />

                  {/* Old quarter hill plateau contour */}
                  <ellipse
                    cx={0}
                    cy={oq.plazaZ + 22}
                    rx={120}
                    ry={108}
                    fill="#D2B684"
                    stroke="#B89966"
                    strokeWidth={4}
                  />
                  <ellipse
                    cx={0}
                    cy={oq.plazaZ + 12}
                    rx={82}
                    ry={78}
                    fill="#C9AA76"
                    stroke="#B08F5C"
                    strokeWidth={3}
                  />

                  {/* Farm green fields */}
                  <rect
                    x={farm.yardX - 115}
                    y={farm.junctionZ - 85}
                    width={215}
                    height={175}
                    rx={26}
                    fill="#BFD198"
                    stroke="#8EA866"
                    strokeWidth={4}
                  />
                  <rect
                    x={farm.yardX - 95}
                    y={farm.junctionZ + 18}
                    width={82}
                    height={54}
                    rx={8}
                    fill="#A8C07A"
                    opacity={0.85}
                  />
                  <rect
                    x={farm.yardX + 18}
                    y={farm.junctionZ - 64}
                    width={62}
                    height={52}
                    rx={8}
                    fill="#A8C07A"
                    opacity={0.85}
                  />

                  {/* Road curb outlines generated from graph */}
                  {roadSegments.map((seg) => (
                    <line
                      key={`curb-${seg.key}`}
                      x1={seg.x1}
                      y1={seg.y1}
                      x2={seg.x2}
                      y2={seg.y2}
                      stroke="#1F2A44"
                      strokeWidth={seg.width + 18}
                      strokeLinecap="round"
                    />
                  ))}

                  {/* Turnaround plaza outlines */}
                  {TOWN_LAYOUT.neighborhoods.map((n) => (
                    <circle
                      key={`plaza-curb-${n.id}`}
                      cx={n.plazaX}
                      cy={n.junctionZ}
                      r={n.plazaRadius + 10}
                      fill="#1F2A44"
                    />
                  ))}
                  <circle cx={0} cy={oq.plazaZ} r={oq.plazaRadius + 10} fill="#1F2A44" />
                  <circle cx={farm.yardX} cy={farm.junctionZ} r={farm.yardRadius + 9} fill="#1F2A44" />

                  {/* Road inner asphalt/stone/rural fill */}
                  {roadSegments.map((seg) => (
                    <line
                      key={`fill-${seg.key}`}
                      x1={seg.x1}
                      y1={seg.y1}
                      x2={seg.x2}
                      y2={seg.y2}
                      stroke={seg.isRural ? '#C4A87C' : seg.isRamp ? '#8A8378' : '#646D7A'}
                      strokeWidth={seg.width + 8}
                      strokeLinecap="round"
                    />
                  ))}

                  {/* Turnaround plaza fills + central landmark rings */}
                  {TOWN_LAYOUT.neighborhoods.map((n) => (
                    <g key={`plaza-fill-${n.id}`}>
                      <circle cx={n.plazaX} cy={n.junctionZ} r={n.plazaRadius + 4} fill="#646D7A" />
                      <circle
                        cx={n.plazaX}
                        cy={n.junctionZ}
                        r={n.fountainRadius + 4}
                        fill={n.accentColor}
                        stroke="#FFF1D0"
                        strokeWidth={2.5}
                      />
                    </g>
                  ))}
                  <circle cx={0} cy={oq.plazaZ} r={oq.plazaRadius + 4} fill="#8A8378" />
                  <circle
                    cx={0}
                    cy={oq.plazaZ}
                    r={oq.wellRadius + 4}
                    fill={oq.accentColor}
                    stroke="#FFF1D0"
                    strokeWidth={2.5}
                  />
                  <circle cx={farm.yardX} cy={farm.junctionZ} r={farm.yardRadius + 3} fill="#C4A87C" />

                  {/* Subtle center dashed lane marks */}
                  {roadSegments.map((seg) => (
                    <line
                      key={`lane-${seg.key}`}
                      x1={seg.x1}
                      y1={seg.y1}
                      x2={seg.x2}
                      y2={seg.y2}
                      stroke="#FFF1D0"
                      strokeOpacity={0.45}
                      strokeWidth={2.5}
                      strokeDasharray="12 12"
                    />
                  ))}

                  {/* Route polyline (preview or active guidance) */}
                  {displayedRoute && displayedRoute.points.length >= 2 && (
                    <>
                      <polyline
                        points={pointsToSvgPolyline(displayedRoute.points)}
                        fill="none"
                        stroke="#1F2A44"
                        strokeWidth={18}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <polyline
                        points={pointsToSvgPolyline(displayedRoute.points)}
                        fill="none"
                        stroke="#FFD24C"
                        strokeWidth={11}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeDasharray="20 14"
                      />
                    </>
                  )}

                  {/* Compass N indicator */}
                  <g transform={`translate(${bounds.minX + 58}, ${bounds.minZ + 62})`}>
                    <circle cx={0} cy={0} r={30} fill="#FFF1D0" stroke="#1F2A44" strokeWidth={5} />
                    <polygon points="0,-18 9,10 0,4 -9,10" fill="#D9482B" />
                  </g>

                  {/* Live player position & directional heading chevron */}
                  <g transform={`translate(${playerPose.x}, ${playerPose.z}) rotate(${playerDeg})`}>
                    <circle cx={0} cy={0} r={22} fill="#2F7D4A" fillOpacity={0.28} />
                    <polygon
                      points="0,-24 17,16 0,7 -17,16"
                      fill="#2F7D4A"
                      stroke="#FFF1D0"
                      strokeWidth={5}
                      strokeLinejoin="round"
                    />
                  </g>
                </svg>

                {/* HTML overlay pins guaranteeing >= 48x48px touch targets and crisp non-overlapping Arabic labels */}
                {places.map((place) => {
                  const leftPct = toPercentX(place.position.x, bounds);
                  const topPct = toPercentY(place.position.z, bounds);
                  const isSelected = selectedPlace?.id === place.id;
                  const isActiveDest = navDestination?.locationId === place.id;

                  // Position label cleanly relative to pin dot so zero labels collide or clip
                  let labelClass = 'left-1/2 -translate-x-1/2 bottom-[calc(50%+15px)]';
                  if (place.id === 'hussein_bahr' || place.id === 'beit_kammouneh_farm') {
                    labelClass = 'left-1/2 -translate-x-1/2 top-[calc(50%+15px)]';
                  } else if (place.id === 'shop') {
                    labelClass = 'right-[calc(50%+15px)] top-1/2 -translate-y-1/2';
                  }

                  return (
                    <button
                      key={place.id}
                      type="button"
                      onClick={() => {
                        setSelectedOrderId(null);
                        setSelectedId(place.id);
                      }}
                      aria-label={place.label}
                      className="group absolute flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full focus:outline-none"
                      style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                    >
                      {/* Visible pin dot */}
                      <span
                        className={`flex items-center justify-center rounded-full border-[3px] border-[#1F2A44] transition-transform ${
                          isSelected
                            ? 'h-6 w-6 scale-110 bg-[#FFD24C]'
                            : isActiveDest
                              ? 'h-6 w-6 bg-[#FFD24C]'
                              : 'h-4.5 w-4.5'
                        }`}
                        style={{
                          backgroundColor: isSelected || isActiveDest ? '#FFD24C' : place.accentColor,
                          boxShadow: isSelected
                            ? '0 0 0 3px #FFF1D0, 0 3px 0 #1F2A44'
                            : '0 2px 0 #1F2A44',
                        }}
                      />

                      {/* Crisp non-overlapping label pill */}
                      <span
                        className={`pointer-events-none absolute whitespace-nowrap rounded-lg border-[2px] border-[#1F2A44] px-1.5 py-0.5 font-display text-[12px] leading-none shadow-sm ${labelClass} ${
                          isSelected
                            ? 'z-20 bg-[#1F2A44] text-[#FFD24C]'
                            : 'z-10 bg-[#FFF1D0] text-[#1F2A44]'
                        }`}
                      >
                        {place.label}
                      </span>
                    </button>
                  );
                })}

                {/* Active order delivery spots on map */}
                {orders.map((order) => {
                  const leftPct = toPercentX(order.doorPosition[0], bounds);
                  const topPct = toPercentY(order.doorPosition[2], bounds);
                  const isSelected = selectedOrder?.id === order.id;
                  const remaining = Math.max(0, order.requiredPlates - order.deliveredPlates);

                  return (
                    <button
                      key={order.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(null);
                        setSelectedOrderId(order.id);
                      }}
                      aria-label={`${order.customerName} - ${order.doorLabel}`}
                      className="absolute z-20 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full focus:outline-none"
                      style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                    >
                      <span
                        className={`flex h-7 w-7 items-center justify-center rounded-full border-[3px] border-[#1F2A44] font-display text-sm leading-none text-[#FFF1D0] transition-transform ${
                          isSelected ? 'scale-125 bg-[#2F7D4A]' : 'bg-[#D9482B]'
                        }`}
                        style={{
                          boxShadow: isSelected
                            ? '0 0 0 3px #FFD24C, 0 3px 0 #1F2A44'
                            : '0 0 0 2px #FFF1D0, 0 3px 0 #1F2A44',
                        }}
                      >
                        {remaining}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
