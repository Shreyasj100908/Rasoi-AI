import { useEffect, useRef, useState } from 'react';
import { Pause, Play, Plus, RotateCcw } from 'lucide-react';
import type { Translations } from '../i18n/translations';
import { formatTimerClock, playTimerChime } from '../utils/format';

interface StepTimerProps {
  t: Translations;
  initialSeconds: number;
  stepKey: string;
}

export function StepTimer({ t, initialSeconds, stepKey }: StepTimerProps) {
  const [totalSeconds, setTotalSeconds] = useState(initialSeconds);
  const [remainingSeconds, setRemainingSeconds] = useState(initialSeconds);
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(false);
  const chimePlayedRef = useRef(false);

  useEffect(() => {
    setTotalSeconds(initialSeconds);
    setRemainingSeconds(initialSeconds);
    setRunning(false);
    setFinished(false);
    chimePlayedRef.current = false;
  }, [initialSeconds, stepKey]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          setRunning(false);
          setFinished(true);
          if (!chimePlayedRef.current) {
            chimePlayedRef.current = true;
            playTimerChime();
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  const progressPct =
    totalSeconds > 0
      ? Math.min(100, Math.max(0, ((totalSeconds - remainingSeconds) / totalSeconds) * 100))
      : 0;

  const handleToggle = () => {
    if (finished || remainingSeconds === 0) {
      setRemainingSeconds(initialSeconds);
      setTotalSeconds(initialSeconds);
      setFinished(false);
      chimePlayedRef.current = false;
      setRunning(true);
      return;
    }
    setRunning((prev) => !prev);
  };

  const handleAddMinute = () => {
    setRemainingSeconds((prev) => prev + 60);
    setTotalSeconds((prev) => prev + 60);
    setFinished(false);
    chimePlayedRef.current = false;
  };

  const handleReset = () => {
    setRunning(false);
    setTotalSeconds(initialSeconds);
    setRemainingSeconds(initialSeconds);
    setFinished(false);
    chimePlayedRef.current = false;
  };

  return (
    <div className="rounded-lg bg-[#0F1013] border border-white/[0.08] p-4 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="space-y-0.5">
          <p className="text-xs font-medium text-[#78756F]">{t.timer.label}</p>
          <div className="flex items-baseline gap-2.5">
            <span
              className={`font-mono-tabular text-2xl sm:text-3xl font-semibold tracking-tight ${
                finished ? 'text-[#F59E0B]' : 'text-[#F4F2EE]'
              }`}
            >
              {formatTimerClock(remainingSeconds)}
            </span>
            {finished && (
              <span className="text-xs font-medium text-[#F59E0B]">{t.timer.done}</span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleToggle}
            className="inline-flex items-center justify-center gap-1.5 h-10 px-3.5 rounded-lg bg-[#F59E0B] hover:bg-[#FBBF24] text-[#0B0B0D] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {running ? (
              <>
                <Pause className="w-3.5 h-3.5" />
                <span>{t.timer.pause}</span>
              </>
            ) : finished ? (
              <>
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t.timer.restart}</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" />
                <span>{t.timer.start}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleAddMinute}
            className="inline-flex items-center justify-center gap-1 h-10 px-3 rounded-lg border border-white/[0.1] bg-[#141519] hover:bg-[#181A20] text-[#F4F2EE] text-xs font-mono-tabular font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            <span>{t.timer.addMinute.replace(/^\+/, '')}</span>
          </button>

          <button
            type="button"
            onClick={handleReset}
            aria-label={t.timer.reset}
            title={t.timer.reset}
            className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-white/[0.1] bg-[#141519] hover:bg-[#181A20] text-[#A19E98] hover:text-[#F4F2EE] transition-colors shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="h-1 w-full rounded-full bg-white/[0.08] overflow-hidden">
        <div
          className="h-full bg-[#F59E0B] transition-all duration-300"
          style={{ width: `${progressPct}%` }}
        />
      </div>
    </div>
  );
}
