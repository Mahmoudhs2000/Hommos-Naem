import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Banknote, Check } from 'lucide-react';
import { STREET_TEXT } from '@/src/config/streetConfig';
import { parseWholeNumber, sanitizeWholeNumberInput } from '@/src/services/orders';
import { useGameStore } from '@/src/store/gameStore';
import { ChunkyButton } from './ChunkyButton';

/**
 * Mandatory payment modal shown after the final plate of an order is delivered.
 * Accepts Western and Arabic-Indic digits (whole non-negative integers only).
 * Pauses gameplay and physics until explicitly confirmed.
 */
export function PaymentModal() {
  const pendingPaymentOrderId = useGameStore((s) => s.pendingPaymentOrderId);
  const orders = useGameStore((s) => s.orders);
  const marketPrice = useGameStore((s) => s.settings.marketPrice);
  const confirmOrderPayment = useGameStore((s) => s.confirmOrderPayment);

  const [inputValue, setInputValue] = useState('');

  const order = pendingPaymentOrderId
    ? orders.find((o) => o.id === pendingPaymentOrderId) ?? null
    : null;

  useEffect(() => {
    if (order) {
      setInputValue('');
    }
  }, [order?.id]);

  const parsedAmount = parseWholeNumber(inputValue);
  const suggestedTotal = order ? order.requiredPlates * marketPrice : 0;

  const handleConfirm = () => {
    if (!order || parsedAmount === null) return;
    confirmOrderPayment(order.id, parsedAmount);
  };

  return (
    <AnimatePresence>
      {order && (
        <motion.div
          key="payment-modal-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          dir="rtl"
          className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#131B2E]/90 safe-area-inset"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 12 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="flex w-full max-w-[380px] flex-col gap-3 rounded-[26px] border-[4px] border-[#1F2A44] bg-[#FFF1D0] p-5 text-[#1F2A44]"
            style={{
              boxShadow: '0 10px 0 #1F2A44, 0 20px 42px rgba(10, 14, 26, 0.65)',
            }}
          >
            {/* Header */}
            <div className="flex items-center gap-2.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border-[3px] border-[#1F2A44] bg-[#2F7D4A] text-[#FFF1D0]">
                <Banknote className="h-6 w-6" strokeWidth={2.6} />
              </span>
              <div className="flex flex-col leading-tight">
                <h2 className="font-display text-2xl">{STREET_TEXT.paymentTitle}</h2>
                <span className="font-body text-xs font-extrabold text-[#1F2A44]/75">
                  {order.customerName} • {order.requiredPlates} صحن
                </span>
              </div>
            </div>

            {/* Numeric input */}
            <label className="flex flex-col gap-1.5">
              <span className="font-body text-sm font-extrabold text-[#1F2A44]">
                {STREET_TEXT.amountRequestedLabel} ({STREET_TEXT.currency})
              </span>
              <input
                type="text"
                inputMode="numeric"
                autoComplete="off"
                value={inputValue}
                onChange={(e) => setInputValue(sanitizeWholeNumberInput(e.target.value))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && parsedAmount !== null) {
                    handleConfirm();
                  }
                }}
                placeholder="0"
                className="min-h-[52px] w-full rounded-2xl border-[3px] border-[#1F2A44] bg-white px-4 text-center font-display text-3xl tabular-nums text-[#1F2A44] focus:border-[#2F7D4A] focus:outline-none"
              />
            </label>

            {/* Market price hint + quick fill button */}
            <div className="flex flex-col gap-2 rounded-2xl border-[2.5px] border-[#1F2A44]/15 bg-[#F5E4BE]/75 p-3">
              <p className="text-center font-body text-sm font-extrabold text-[#1F2A44]">
                {STREET_TEXT.marketPricePrefix}{' '}
                <span className="tabular-nums text-[#2F7D4A]">
                  {suggestedTotal} {STREET_TEXT.currency}
                </span>
              </p>

              <button
                type="button"
                onClick={() => setInputValue(String(suggestedTotal))}
                className="flex min-h-[42px] w-full items-center justify-center rounded-xl border-[2.5px] border-[#1F2A44] bg-[#E9B44C] px-3 font-body text-sm font-extrabold text-[#1F2A44] active:translate-y-[1px]"
                style={{ boxShadow: '0 3px 0 #1F2A44' }}
              >
                {STREET_TEXT.fillMarketPrice}
              </button>
            </div>

            {/* Confirm button */}
            <ChunkyButton
              variant="parsley"
              size="lg"
              soundKey="click"
              hapticStyle="medium"
              disabled={parsedAmount === null}
              icon={<Check className="h-6 w-6" strokeWidth={3} />}
              onClick={handleConfirm}
              className="w-full"
            >
              {STREET_TEXT.confirmPayment}
            </ChunkyButton>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
