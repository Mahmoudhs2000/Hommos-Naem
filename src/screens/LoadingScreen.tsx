import { useEffect, useRef, useState } from 'react';
import { useProgress } from '@react-three/drei';
import { motion } from 'framer-motion';
import { ARABIC_TEXT, RENDER_CONFIG } from '@/src/config/gameConfig';
import { useGameStore } from '@/src/store/gameStore';
import { HummusBowlLoader } from '@/src/components/ui/HummusBowlLoader';

export function LoadingScreen() {
  const { progress, active, total, loaded, errors } = useProgress();
  const modelStatuses = useGameStore((s) => s.modelStatuses);
  const finishLoading = useGameStore((s) => s.finishLoading);

  const [displayProgress, setDisplayProgress] = useState(0);
  const [isReady, setIsReady] = useState(false);
  const mountTimeRef = useRef<number>(Date.now());
  const finishedRef = useRef(false);

  const allModelsResolved =
    modelStatuses.van !== 'pending' && modelStatuses.man !== 'pending';
  const loaderSettled =
    allModelsResolved || (!active && (total > 0 || loaded > 0 || errors.length > 0));

  // Derive target progress from real useProgress() while respecting resolved fallbacks.
  const targetProgress = loaderSettled
    ? 100
    : Math.max(
        progress,
        (modelStatuses.van !== 'pending' ? 45 : 0) +
          (modelStatuses.man !== 'pending' ? 45 : 0),
      );

  useEffect(() => {
    const rafId = window.setInterval(() => {
      setDisplayProgress((prev) => {
        if (prev >= targetProgress) {
          return prev;
        }
        const step = Math.max(2, (targetProgress - prev) * 0.22);
        return Math.min(targetProgress, prev + step);
      });
    }, 32);

    return () => window.clearInterval(rafId);
  }, [targetProgress]);

  // Safety fallback in case a WebView never fires final LoadingManager callback on missing GLBs.
  useEffect(() => {
    const fallbackTimer = window.setTimeout(() => {
      setDisplayProgress(100);
      setIsReady(true);
    }, 3500);

    return () => window.clearTimeout(fallbackTimer);
  }, []);

  useEffect(() => {
    if (!loaderSettled || isReady) {
      return;
    }
    const elapsed = Date.now() - mountTimeRef.current;
    const waitMs = Math.max(0, RENDER_CONFIG.loadingMinDisplayMs - elapsed);

    const timer = window.setTimeout(() => {
      setDisplayProgress(100);
      setIsReady(true);
    }, waitMs);

    return () => window.clearTimeout(timer);
  }, [loaderSettled, isReady]);

  useEffect(() => {
    if (!isReady || finishedRef.current) {
      return;
    }
    const timer = window.setTimeout(() => {
      finishedRef.current = true;
      finishLoading();
    }, RENDER_CONFIG.loadingFinishDelayMs);

    return () => window.clearTimeout(timer);
  }, [isReady, finishLoading]);

  return (
    <motion.div
      key="loading-screen"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.03 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
      className="fixed inset-0 z-30 flex flex-col items-center justify-center bg-gradient-to-b from-[#1F2A44] via-[#273452] to-[#1A243B] safe-area-inset"
    >
      {/* Subtle warm radial glow behind the hummus bowl */}
      <div
        className="pointer-events-none absolute h-72 w-72 rounded-full opacity-25"
        style={{
          background: 'radial-gradient(circle, #E9B44C 0%, rgba(233,180,76,0) 70%)',
        }}
      />

      <div className="relative z-10 flex flex-col items-center text-center">
        <h1
          className="font-display mb-4 text-5xl text-[#E9B44C]"
          style={{
            WebkitTextStroke: '1.5px #131B2E',
            textShadow: '0 4px 0 #131B2E, 2px 5px 0 #D9482B',
          }}
        >
          {ARABIC_TEXT.gameTitle}
        </h1>

        <HummusBowlLoader progress={displayProgress} />

        <p className="mt-3 font-body text-base font-bold text-[#FFF1D0]/90">
          {isReady ? ARABIC_TEXT.loadingReady : ARABIC_TEXT.loadingLabel}
        </p>
      </div>
    </motion.div>
  );
}
