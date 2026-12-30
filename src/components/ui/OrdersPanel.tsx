import { AnimatePresence, motion } from 'framer-motion';
import {
  Clock,
  MapPin,
  Navigation,
  Plus,
  ShoppingBag,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { getDifficultyConfig } from '@/src/config/difficulty';
import { STREET_TEXT } from '@/src/config/streetConfig';
import { formatOrderTimer } from '@/src/services/orders';
import { useGameStore } from '@/src/store/gameStore';
import { ChunkyButton } from './ChunkyButton';

/**
 * Full-screen active orders panel (no backdrop-filter over WebGL).
 * Pauses timers and gameplay while open.
 */
export function OrdersPanel() {
  const ordersPanelOpen = useGameStore((s) => s.ordersPanelOpen);
  const orders = useGameStore((s) => s.orders);
  const marketPrice = useGameStore((s) => s.settings.marketPrice);
  const setOrdersPanelOpen = useGameStore((s) => s.setOrdersPanelOpen);
  const setDestination = useGameStore((s) => s.setDestination);
  const spawnOrderNow = useGameStore((s) => s.spawnOrderNow);

  const { warningSeconds } = getDifficultyConfig().orders.timeLimit;
  const { maxActive, enableDebugSpawnButton } = getDifficultyConfig().orders;

  return (
    <AnimatePresence>
      {ordersPanelOpen && (
        <motion.div
          key="orders-panel-overlay"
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
            className="flex max-h-[90vh] w-full max-w-[760px] flex-col gap-3 rounded-[24px] border-[4px] border-[#1F2A44] bg-[#F5E4BE] p-4 text-[#1F2A44]"
            style={{
              boxShadow: '0 10px 0 #1F2A44, 0 20px 42px rgba(10, 14, 26, 0.65)',
            }}
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl border-[3px] border-[#1F2A44] bg-[#D9482B] text-[#FFF1D0]">
                  <ShoppingBag className="h-5 w-5" strokeWidth={2.7} />
                </span>
                <h2 className="font-display text-2xl sm:text-3xl">
                  {STREET_TEXT.ordersTitle} ({orders.length}/{maxActive})
                </h2>
              </div>

              <div className="flex items-center gap-2">
                {enableDebugSpawnButton && (
                  <button
                    type="button"
                    onClick={() => spawnOrderNow()}
                    disabled={orders.length >= maxActive}
                    className="flex min-h-[44px] items-center gap-1 rounded-xl border-[3px] border-[#1F2A44] bg-[#E9B44C] px-3 font-body text-xs font-extrabold text-[#1F2A44] disabled:opacity-45 active:translate-y-[2px]"
                    style={{ boxShadow: '0 3px 0 #1F2A44' }}
                  >
                    <Plus className="h-4 w-4" strokeWidth={3} />
                    <span>{STREET_TEXT.debugSpawnOrder}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setOrdersPanelOpen(false)}
                  aria-label={STREET_TEXT.closeMap}
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border-[3px] border-[#1F2A44] bg-[#FFF1D0] text-[#1F2A44] active:translate-y-[2px]"
                  style={{ boxShadow: '0 3px 0 #1F2A44' }}
                >
                  <X className="h-6 w-6" strokeWidth={3} />
                </button>
              </div>
            </div>

            {/* Active orders list */}
            {orders.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border-[3px] border-[#1F2A44]/20 bg-[#FFF1D0] px-4 py-10 text-center">
                <ShoppingBag className="h-10 w-10 text-[#C66A4B]" strokeWidth={2.2} />
                <p className="font-display text-xl text-[#1F2A44]">
                  {STREET_TEXT.ordersEmpty}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 overflow-y-auto pb-1 sm:grid-cols-2 lg:grid-cols-3">
                {orders.map((order) => {
                  const isWarning = !order.timerFrozen && order.remainingSec <= warningSeconds;
                  const marketValue = order.requiredPlates * marketPrice;
                  const remaining = order.requiredPlates - order.deliveredPlates;

                  return (
                    <div
                      key={order.id}
                      className="flex flex-col justify-between gap-2.5 rounded-2xl border-[3px] border-[#1F2A44] bg-[#FFF1D0] p-3.5"
                      style={{ boxShadow: '0 4px 0 #1F2A44' }}
                    >
                      <div className="flex flex-col gap-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-display text-xl leading-tight text-[#1F2A44]">
                            {order.customerName}
                          </h3>

                          {/* Timer / frozen badge */}
                          <span
                            className={`flex shrink-0 items-center gap-1 rounded-xl border-[2px] border-[#1F2A44] px-2 py-0.5 font-body text-xs font-extrabold tabular-nums ${
                              order.timerFrozen
                                ? 'bg-[#2F7D4A] text-[#FFF1D0]'
                                : isWarning
                                  ? 'bg-[#D9482B] text-[#FFF1D0]'
                                  : 'bg-[#E9B44C] text-[#1F2A44]'
                            }`}
                          >
                            <Clock className="h-3.5 w-3.5" strokeWidth={2.8} />
                            <span>
                              {order.timerFrozen
                                ? STREET_TEXT.timeFrozen
                                : formatOrderTimer(order.remainingSec)}
                            </span>
                          </span>
                        </div>

                        {/* Area & house */}
                        <div className="flex items-start gap-1.5 text-xs font-bold text-[#1F2A44]/85">
                          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D9482B]" strokeWidth={2.6} />
                          <span className="leading-snug">
                            {order.areaName} — {order.doorLabel}
                          </span>
                        </div>

                        {/* Plates delivered & required */}
                        <div className="flex items-center justify-between rounded-xl border-[2px] border-[#1F2A44]/15 bg-[#F5E4BE]/70 px-2.5 py-1.5 text-xs font-extrabold">
                          <span className="flex items-center gap-1.5">
                            <UtensilsCrossed className="h-3.5 w-3.5 text-[#2F7D4A]" strokeWidth={2.6} />
                            {STREET_TEXT.deliveredProgress}:{' '}
                            <span className="tabular-nums">
                              {order.deliveredPlates}/{order.requiredPlates}
                            </span>
                          </span>
                          <span className="tabular-nums text-[#D9482B]">
                            {STREET_TEXT.remainingPlates} {remaining}
                          </span>
                        </div>

                        {/* Estimated market value */}
                        <div className="flex items-center justify-between text-xs font-extrabold text-[#1F2A44]/85">
                          <span>{STREET_TEXT.marketValueLabel}:</span>
                          <span className="tabular-nums text-[#2F7D4A]">
                            {marketValue} {STREET_TEXT.currency}
                          </span>
                        </div>
                      </div>

                      <ChunkyButton
                        variant="parsley"
                        size="sm"
                        soundKey="start"
                        icon={<Navigation className="h-4 w-4" strokeWidth={2.8} />}
                        onClick={() => {
                          setDestination(order.areaId, order.doorId);
                          setOrdersPanelOpen(false);
                        }}
                        className="w-full"
                      >
                        {STREET_TEXT.navigate}
                      </ChunkyButton>
                    </div>
                  );
                })}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
