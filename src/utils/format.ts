const UNICODE_FRACTIONS: Array<{ value: number; symbol: string }> = [
  { value: 0.125, symbol: '⅛' },
  { value: 0.25, symbol: '¼' },
  { value: 1 / 3, symbol: '⅓' },
  { value: 0.5, symbol: '½' },
  { value: 2 / 3, symbol: '⅔' },
  { value: 0.75, symbol: '¾' },
];

export function formatQuantity(quantity: number | null, scaleFactor = 1): string {
  if (quantity === null || !Number.isFinite(quantity) || quantity <= 0) {
    return '';
  }

  const scaled = quantity * scaleFactor;
  if (scaled >= 100) {
    return String(Math.round(scaled));
  }

  const whole = Math.floor(scaled);
  const remainder = scaled - whole;

  if (remainder < 0.06) {
    return String(Math.max(1, whole));
  }
  if (remainder > 0.94) {
    return String(whole + 1);
  }

  let closest = UNICODE_FRACTIONS[0];
  let minDiff = Math.abs(remainder - closest.value);
  for (const frac of UNICODE_FRACTIONS) {
    const diff = Math.abs(remainder - frac.value);
    if (diff < minDiff) {
      minDiff = diff;
      closest = frac;
    }
  }

  if (minDiff <= 0.075) {
    return whole > 0 ? `${whole} ${closest.symbol}` : closest.symbol;
  }

  const rounded = Math.round(scaled * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function formatTimerClock(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function isSafeYouTubeUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return (
      host === 'youtube.com' ||
      host === 'www.youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'youtu.be'
    );
  } catch {
    return false;
  }
}

export function playTimerChime(): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playTone = (freq: number, startOffset: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.22, now + startOffset + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
    };

    // Pleasant two-tone amber kitchen chime
    playTone(587.33, 0, 0.32); // D5
    playTone(880.0, 0.22, 0.48); // A5

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 1000);
  } catch {
    // Ignore Web Audio errors when autoplay is restricted
  }
}
