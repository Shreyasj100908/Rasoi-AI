import { useEffect } from 'react';
import { motion } from 'motion/react';
import type { Translations } from '../i18n/translations';

interface SplashScreenProps {
  t: Translations;
  onEnter: () => void;
}

export function SplashScreen({ t, onEnter }: SplashScreenProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onEnter();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onEnter]);

  return (
    <motion.div
      role="button"
      tabIndex={0}
      aria-label={t.splash.enterPrompt}
      onClick={onEnter}
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.45, ease: [0.16, 1, 0.3, 1] } }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-between bg-[#0B0B0D] px-6 py-12 cursor-pointer select-none overflow-hidden focus:outline-none"
    >
      {/* Thin top amber hairline */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-[#F59E0B]/70 to-transparent"
      />

      {/* Subtle amber radial glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[560px] h-[560px] rounded-full"
        style={{
          background:
            'radial-gradient(circle, rgba(245, 158, 11, 0.09) 0%, rgba(245, 158, 11, 0.025) 42%, rgba(11, 11, 13, 0) 72%)',
        }}
      />

      <div className="h-6" aria-hidden="true" />

      <div className="relative z-10 flex flex-col items-center text-center max-w-xl">
        <motion.h1
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="font-display text-6xl sm:text-7xl md:text-8xl font-semibold tracking-tight text-[#F4F2EE]"
        >
          Rasoi<span className="text-[#F59E0B]">AI</span>
        </motion.h1>

        <motion.div
          initial={{ scaleX: 0, opacity: 0 }}
          animate={{ scaleX: 1, opacity: 1 }}
          transition={{ duration: 0.65, delay: 0.16, ease: [0.16, 1, 0.3, 1] }}
          className="my-6 h-px w-48 sm:w-64 bg-gradient-to-r from-transparent via-white/25 to-transparent"
        />

        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="text-base sm:text-lg text-[#A19E98] font-normal tracking-wide"
        >
          {t.splash.subtitle}
        </motion.p>
      </div>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.6, delay: 0.4 }}
        className="relative z-10 text-xs font-mono-tabular uppercase tracking-[0.24em] text-[#78756F]"
      >
        {t.splash.enterPrompt}
      </motion.div>
    </motion.div>
  );
}
