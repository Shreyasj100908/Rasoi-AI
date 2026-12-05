import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Mic,
  MicOff,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  X,
} from 'lucide-react';
import type { Translations } from '../i18n/translations';
import type { AdaptedRecipe, KitchenProfile } from '../types';
import { formatQuantity, formatTimerClock, playTimerChime } from '../utils/format';

interface CookModeOverlayProps {
  t: Translations;
  recipe: AdaptedRecipe;
  profile: KitchenProfile;
  servings: number;
  currentStepIndex: number;
  onStepChange: (nextIndex: number) => void;
  onServingsChange: (nextServings: number) => void;
  onClose: () => void;
}

type VoiceStatus = 'connecting' | 'speaking' | 'listening' | 'paused';

function downsampleTo16kPcm16Base64(
  input: Float32Array,
  inputSampleRate: number,
  gain = 1
): string {
  const targetRate = 16000;
  let samples: Float32Array;

  if (inputSampleRate === targetRate) {
    samples = input;
  } else {
    const ratio = inputSampleRate / targetRate;
    const newLength = Math.max(1, Math.round(input.length / ratio));
    samples = new Float32Array(newLength);
    for (let i = 0; i < newLength; i++) {
      const pos = i * ratio;
      const idx = Math.floor(pos);
      const frac = pos - idx;
      const s0 = input[idx] ?? 0;
      const s1 = input[Math.min(input.length - 1, idx + 1)] ?? s0;
      samples[i] = s0 + (s1 - s0) * frac;
    }
  }

  const buffer = new ArrayBuffer(samples.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i] * gain));
    view.setInt16(i * 2, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
  }

  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function decode24kPcm16Base64(base64: string): Float32Array<ArrayBuffer> {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer);
  const sampleCount = Math.floor(len / 2);
  const floats = new Float32Array(new ArrayBuffer(sampleCount * 4));
  for (let i = 0; i < sampleCount; i++) {
    floats[i] = view.getInt16(i * 2, true) / 32768;
  }
  return floats;
}

export function CookModeOverlay({
  t,
  recipe,
  profile,
  servings,
  currentStepIndex,
  onStepChange,
  onServingsChange,
  onClose,
}: CookModeOverlayProps) {
  const [voiceStatus, setVoiceStatus] = useState<VoiceStatus>('connecting');
  const [micMuted, setMicMuted] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [userCaption, setUserCaption] = useState('');
  const [assistantCaption, setAssistantCaption] = useState('');
  const [meterBars, setMeterBars] = useState<number[]>([18, 28, 22, 32, 20]);

  const activeStep = recipe.steps[currentStepIndex] ?? recipe.steps[0];
  const defaultDuration = activeStep?.durationSeconds ?? 0;

  const [timerRemaining, setTimerRemaining] = useState(defaultDuration);
  const [timerTotal, setTimerTotal] = useState(defaultDuration);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerDone, setTimerDone] = useState(false);

  // Refs to prevent stale closures inside WebSocket & audio callbacks
  const wsRef = useRef<WebSocket | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const inputNodesRef = useRef<AudioNode[]>([]);
  const nextStartTimeRef = useRef(0);
  const activeSourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const micMutedRef = useRef(false);
  const turnPhaseRef = useRef<'idle' | 'user' | 'assistant'>('idle');
  const stepIndexRef = useRef(currentStepIndex);
  const onStepChangeRef = useRef(onStepChange);
  const onServingsChangeRef = useRef(onServingsChange);
  const onCloseRef = useRef(onClose);
  const timerDoneChimeRef = useRef(false);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const intentionalCloseRef = useRef(false);
  const lastMeterUpdateRef = useRef(0);
  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);
  const modelTurnActiveRef = useRef(false);
  const playbackCooldownUntilRef = useRef(0);

  useEffect(() => {
    micMutedRef.current = micMuted;
  }, [micMuted]);

  // Keep live kitchen chat scrolled to the newest words
  useEffect(() => {
    const el = chatScrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [userCaption, assistantCaption]);

  useEffect(() => {
    stepIndexRef.current = currentStepIndex;
  }, [currentStepIndex]);

  useEffect(() => {
    onStepChangeRef.current = onStepChange;
    onServingsChangeRef.current = onServingsChange;
    onCloseRef.current = onClose;
  }, [onStepChange, onServingsChange, onClose]);

  // Reset step timer whenever the active step changes
  useEffect(() => {
    const dur = recipe.steps[currentStepIndex]?.durationSeconds ?? 0;
    setTimerTotal(dur);
    setTimerRemaining(dur);
    setTimerRunning(false);
    setTimerDone(false);
    timerDoneChimeRef.current = false;
  }, [currentStepIndex, recipe.steps]);

  // Countdown tick with chime + Live Voice notification on finish
  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setTimerRemaining((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          setTimerRunning(false);
          setTimerDone(true);
          if (!timerDoneChimeRef.current) {
            timerDoneChimeRef.current = true;
            playTimerChime();
            const ws = wsRef.current;
            if (ws && ws.readyState === WebSocket.OPEN) {
              turnPhaseRef.current = 'idle';
              setUserCaption('');
              setAssistantCaption('');
              ws.send(
                JSON.stringify({
                  type: 'text',
                  text: `The timer for Step ${stepIndexRef.current + 1} has finished! Briefly alert the cook and ask if they are ready for the next step.`,
                })
              );
            }
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const stopPlaybackQueue = useCallback(() => {
    for (const src of activeSourcesRef.current) {
      try {
        src.stop();
      } catch {
        // ignore already stopped
      }
    }
    activeSourcesRef.current = [];
    nextStartTimeRef.current = 0;
    modelTurnActiveRef.current = false;
    playbackCooldownUntilRef.current = 0;
  }, []);

  const play24kAudioChunk = useCallback((base64Data: string) => {
    const ctx = outputCtxRef.current;
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const floats = decode24kPcm16Base64(base64Data);
    if (floats.length === 0) return;

    // Update meter from playback RMS (throttled to ~13fps to avoid excessive re-renders)
    const nowMs = performance.now();
    if (nowMs - lastMeterUpdateRef.current >= 75) {
      lastMeterUpdateRef.current = nowMs;
      let sumSq = 0;
      for (let i = 0; i < floats.length; i += 8) {
        sumSq += floats[i] * floats[i];
      }
      const rms = Math.sqrt(sumSq / Math.max(1, Math.ceil(floats.length / 8)));
      const level = Math.min(100, Math.max(16, Math.round(rms * 380)));
      setMeterBars([
        Math.max(16, Math.round(level * 0.7)),
        Math.max(20, Math.round(level * 0.95)),
        level,
        Math.max(18, Math.round(level * 0.85)),
        Math.max(16, Math.round(level * 0.65)),
      ]);
    }

    const audioBuffer = ctx.createBuffer(1, floats.length, 24000);
    audioBuffer.copyToChannel(floats, 0);

    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(ctx.destination);

    const now = ctx.currentTime;
    const startTime = Math.max(now + 0.005, nextStartTimeRef.current);
    source.start(startTime);
    nextStartTimeRef.current = startTime + audioBuffer.duration;

    activeSourcesRef.current.push(source);
    source.onended = () => {
      activeSourcesRef.current = activeSourcesRef.current.filter((s) => s !== source);
      if (activeSourcesRef.current.length === 0 && !modelTurnActiveRef.current) {
        playbackCooldownUntilRef.current = performance.now() + 260;
        setVoiceStatus((prev) => (prev === 'speaking' ? (micMutedRef.current ? 'paused' : 'listening') : prev));
      }
    };
  }, []);

  const cleanupSession = useCallback(() => {
    intentionalCloseRef.current = true;
    stopPlaybackQueue();

    if (wakeLockRef.current) {
      wakeLockRef.current.release().catch(() => {});
      wakeLockRef.current = null;
    }

    if (processorRef.current) {
      try {
        processorRef.current.disconnect();
      } catch {
        // ignore
      }
      processorRef.current.onaudioprocess = null;
      processorRef.current = null;
    }

    for (const node of inputNodesRef.current) {
      try {
        node.disconnect();
      } catch {
        // ignore
      }
    }
    inputNodesRef.current = [];

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }

    if (inputCtxRef.current) {
      inputCtxRef.current.close().catch(() => {});
      inputCtxRef.current = null;
    }

    if (outputCtxRef.current) {
      outputCtxRef.current.close().catch(() => {});
      outputCtxRef.current = null;
    }

    if (wsRef.current) {
      try {
        if (wsRef.current.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ type: 'close' }));
        }
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }
  }, [stopPlaybackQueue]);

  const handleToolCall = useCallback(
    (name: string, args: Record<string, unknown>) => {
      if (name === 'go_to_step') {
        const action = String(args.action || '').toLowerCase();
        const current = stepIndexRef.current;
        if (action === 'next') {
          onStepChangeRef.current(Math.min(recipe.steps.length - 1, current + 1));
        } else if (action === 'previous') {
          onStepChangeRef.current(Math.max(0, current - 1));
        } else if (action === 'goto' && typeof args.stepNumber === 'number') {
          const idx = Math.max(0, Math.min(recipe.steps.length - 1, Math.round(args.stepNumber) - 1));
          onStepChangeRef.current(idx);
        }
      } else if (name === 'control_timer') {
        const action = String(args.action || '').toLowerCase();
        if (action === 'start') {
          setTimerRemaining((prev) => {
            if (prev <= 0) {
              const fallback = recipe.steps[stepIndexRef.current]?.durationSeconds ?? 180;
              setTimerTotal(fallback);
              return fallback;
            }
            return prev;
          });
          setTimerDone(false);
          timerDoneChimeRef.current = false;
          setTimerRunning(true);
        } else if (action === 'pause') {
          setTimerRunning(false);
        } else if (action === 'reset') {
          const base = recipe.steps[stepIndexRef.current]?.durationSeconds ?? 0;
          setTimerRunning(false);
          setTimerTotal(base);
          setTimerRemaining(base);
          setTimerDone(false);
          timerDoneChimeRef.current = false;
        } else if (action === 'add_minute') {
          setTimerRemaining((prev) => prev + 60);
          setTimerTotal((prev) => prev + 60);
          setTimerDone(false);
          timerDoneChimeRef.current = false;
        } else if (action === 'set' && typeof args.seconds === 'number' && args.seconds > 0) {
          const secs = Math.min(7200, Math.max(10, Math.round(args.seconds)));
          setTimerTotal(secs);
          setTimerRemaining(secs);
          setTimerDone(false);
          timerDoneChimeRef.current = false;
          setTimerRunning(true);
        }
      } else if (name === 'scale_servings') {
        if (typeof args.servings === 'number') {
          const next = Math.max(1, Math.min(10, Math.round(args.servings)));
          onServingsChangeRef.current(next);
        }
      } else if (name === 'exit_hands_free') {
        cleanupSession();
        onCloseRef.current();
      }
    },
    [cleanupSession, recipe.steps]
  );

  const startVoiceSession = useCallback(async () => {
    cleanupSession();
    intentionalCloseRef.current = false;
    setErrorMsg(null);
    setVoiceStatus('connecting');
    turnPhaseRef.current = 'idle';
    setUserCaption('');
    setAssistantCaption('');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          sampleRate: 16000,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      mediaStreamRef.current = stream;

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

      const inputCtx = new AudioCtx({ sampleRate: 16000 });
      const outputCtx = new AudioCtx({ sampleRate: 24000 });
      await inputCtx.resume().catch(() => {});
      await outputCtx.resume().catch(() => {});
      inputCtxRef.current = inputCtx;
      outputCtxRef.current = outputCtx;

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/api/live-cook`);
      wsRef.current = ws;

      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            type: 'init',
            recipe,
            profile,
            currentStepIndex: stepIndexRef.current,
            servings,
          })
        );

        const source = inputCtx.createMediaStreamSource(stream);

        // Low-latency kitchen speech conditioning (preserves full voice loudness while cutting rumble/hiss)
        const highPass = inputCtx.createBiquadFilter();
        highPass.type = 'highpass';
        highPass.frequency.value = 100;
        highPass.Q.value = 0.75;

        const lowPass = inputCtx.createBiquadFilter();
        lowPass.type = 'lowpass';
        lowPass.frequency.value = 4800;
        lowPass.Q.value = 0.7;

        const presence = inputCtx.createBiquadFilter();
        presence.type = 'peaking';
        presence.frequency.value = 2000;
        presence.Q.value = 1.0;
        presence.gain.value = 2.5;

        const limiter = inputCtx.createDynamicsCompressor();
        limiter.threshold.value = -12;
        limiter.knee.value = 12;
        limiter.ratio.value = 4;
        limiter.attack.value = 0.002;
        limiter.release.value = 0.08;

        // 21-32ms ultra-low-latency audio chunks for <0.9s end-to-end voice response
        const bufferSize = inputCtx.sampleRate >= 44100 ? 1024 : 512;
        const processor = inputCtx.createScriptProcessor(bufferSize, 1, 1);
        const zeroGain = inputCtx.createGain();
        zeroGain.gain.value = 0;

        processorRef.current = processor;
        inputNodesRef.current = [source, highPass, lowPass, presence, limiter, zeroGain];

        // Soft adaptive noise suppressor: never drops words, drops ambient noise -18dB within 120ms of pause
        const frameDurationMs = (bufferSize / inputCtx.sampleRate) * 1000;
        const maxHoldoverFrames = Math.max(2, Math.ceil(120 / frameDurationMs));
        let noiseFloor = 0.006;
        let holdoverFrames = 0;

        processor.onaudioprocess = (event) => {
          if (micMutedRef.current) return;
          if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;

          // Half-duplex guard: do not capture or send user mic audio while AI is speaking or speaker echo is decaying
          const assistantSpeaking =
            modelTurnActiveRef.current ||
            activeSourcesRef.current.length > 0 ||
            performance.now() < playbackCooldownUntilRef.current;
          if (assistantSpeaking) {
            holdoverFrames = 0;
            return;
          }

          const channelData = event.inputBuffer.getChannelData(0);

          let sumSq = 0;
          for (let i = 0; i < channelData.length; i += 4) {
            sumSq += channelData[i] * channelData[i];
          }
          const rms = Math.sqrt(sumSq / Math.max(1, Math.ceil(channelData.length / 4)));

          const speechThreshold = Math.max(0.007, noiseFloor * 1.55);
          const isSpeech = rms >= speechThreshold;

          if (isSpeech) {
            holdoverFrames = maxHoldoverFrames;
          } else if (holdoverFrames > 0) {
            holdoverFrames--;
          } else {
            const alpha = rms < noiseFloor ? 0.14 : 0.035;
            noiseFloor = Math.min(0.06, Math.max(0.002, noiseFloor * (1 - alpha) + rms * alpha));
          }

          const nowMs = performance.now();
          if (nowMs - lastMeterUpdateRef.current >= 75) {
            lastMeterUpdateRef.current = nowMs;
            const speechExcess = Math.max(0, rms - noiseFloor * 0.8);
            const level = Math.min(95, Math.max(12, Math.round(speechExcess * 720)));
            setMeterBars([
              Math.max(12, Math.round(level * 0.65)),
              Math.max(14, Math.round(level * 0.9)),
              level,
              Math.max(14, Math.round(level * 0.85)),
              Math.max(12, Math.round(level * 0.6)),
            ]);
          }

          // Full gain during speech + 120ms tail; gentle -18dB attenuation on ambient noise so Gemini VAD snaps shut fast
          const frameGain = isSpeech || holdoverFrames > 0 ? 1.0 : 0.12;
          const base64 = downsampleTo16kPcm16Base64(channelData, inputCtx.sampleRate, frameGain);
          wsRef.current.send(JSON.stringify({ type: 'audio', data: base64 }));
        };

        source.connect(highPass);
        highPass.connect(lowPass);
        lowPass.connect(presence);
        presence.connect(limiter);
        limiter.connect(processor);
        processor.connect(zeroGain);
        zeroGain.connect(inputCtx.destination);
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data) as {
            type?: string;
            data?: string;
            text?: string;
            replace?: boolean;
            name?: string;
            args?: Record<string, unknown>;
            message?: string;
          };

          if (msg.type === 'ready') {
            setVoiceStatus(micMutedRef.current ? 'paused' : 'listening');
          } else if (msg.type === 'audio' && msg.data) {
            modelTurnActiveRef.current = true;
            setVoiceStatus('speaking');
            play24kAudioChunk(msg.data);
          } else if (msg.type === 'interrupted') {
            stopPlaybackQueue();
            turnPhaseRef.current = 'idle';
            setUserCaption('');
            setAssistantCaption('');
            setVoiceStatus(micMutedRef.current ? 'paused' : 'listening');
          } else if (msg.type === 'turn_complete') {
            modelTurnActiveRef.current = false;
            turnPhaseRef.current = 'idle';
            if (activeSourcesRef.current.length === 0) {
              playbackCooldownUntilRef.current = performance.now() + 220;
              setVoiceStatus(micMutedRef.current ? 'paused' : 'listening');
            }
          } else if (msg.type === 'input_transcript' && msg.text) {
            // Do not capture or overwrite captions with user speech while AI is speaking
            if (modelTurnActiveRef.current || activeSourcesRef.current.length > 0) {
              return;
            }
            const chunk = msg.text;
            if (turnPhaseRef.current !== 'user') {
              turnPhaseRef.current = 'user';
              setAssistantCaption('');
              setUserCaption(chunk.trimStart());
            } else if (msg.replace) {
              setUserCaption(chunk.trimStart());
            } else {
              setUserCaption((prev) => `${prev}${chunk}`);
            }
          } else if (msg.type === 'output_transcript' && msg.text) {
            modelTurnActiveRef.current = true;
            setVoiceStatus('speaking');
            const chunk = msg.text;
            if (turnPhaseRef.current !== 'assistant') {
              if (turnPhaseRef.current === 'idle') {
                setUserCaption('');
              }
              turnPhaseRef.current = 'assistant';
              setAssistantCaption(chunk.trimStart());
            } else if (msg.replace) {
              setAssistantCaption(chunk.trimStart());
            } else {
              setAssistantCaption((prev) => `${prev}${chunk}`);
            }
          } else if (msg.type === 'clear_irrelevant_input') {
            turnPhaseRef.current = 'idle';
            setUserCaption('');
          } else if (msg.type === 'tool_call' && msg.name) {
            handleToolCall(msg.name, msg.args ?? {});
          } else if (msg.type === 'error') {
            setErrorMsg(msg.message || t.cookMode.connectionError);
            setVoiceStatus('paused');
          } else if (msg.type === 'closed') {
            setMeterBars([14, 14, 14, 14, 14]);
            setVoiceStatus('paused');
          }
        } catch {
          // ignore malformed frames
        }
      };

      ws.onerror = () => {
        if (!intentionalCloseRef.current) {
          setErrorMsg(t.cookMode.connectionError);
          setMeterBars([14, 14, 14, 14, 14]);
          setVoiceStatus('paused');
        }
      };

      ws.onclose = () => {
        if (!intentionalCloseRef.current) {
          stopPlaybackQueue();
          setMeterBars([14, 14, 14, 14, 14]);
          setVoiceStatus('paused');
          setErrorMsg((prev) => prev || t.cookMode.connectionError);
        }
      };
    } catch (err) {
      const isDenied =
        err instanceof DOMException &&
        (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError');
      setErrorMsg(isDenied ? t.cookMode.micPermissionError : t.cookMode.connectionError);
      setVoiceStatus('paused');
    }
  }, [
    cleanupSession,
    handleToolCall,
    play24kAudioChunk,
    profile,
    recipe,
    servings,
    stopPlaybackQueue,
    t.cookMode.connectionError,
    t.cookMode.micPermissionError,
  ]);

  // Connect once on mount, keep screen awake while cooking, and clean up on unmount
  useEffect(() => {
    startVoiceSession();

    const requestWakeLock = async () => {
      try {
        const nav = navigator as Navigator & {
          wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
        };
        if (nav.wakeLock && document.visibilityState === 'visible') {
          wakeLockRef.current = await nav.wakeLock.request('screen');
        }
      } catch {
        // Wake Lock unsupported or denied — safe to ignore
      }
    };
    requestWakeLock();

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && !wakeLockRef.current) {
        requestWakeLock();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      cleanupSession();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Close on Escape key
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        cleanupSession();
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [cleanupSession, onClose]);

  const statusText =
    voiceStatus === 'connecting'
      ? t.cookMode.connecting
      : voiceStatus === 'speaking'
        ? t.cookMode.speaking
        : voiceStatus === 'listening'
          ? t.cookMode.listening
          : t.cookMode.paused;

  const progressPercent =
    recipe.steps.length > 0 ? ((currentStepIndex + 1) / recipe.steps.length) * 100 : 0;
  const scaleFactor = servings / (recipe.baseServings || 1);
  const topIngredients = recipe.ingredients.slice(0, 5);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={recipe.title}
      className="fixed inset-0 z-50 bg-[#0B0B0D] text-[#F4F2EE] flex flex-col overflow-y-auto"
    >
      {/* Top Progress Hairline */}
      <div className="h-1 w-full bg-white/[0.08] shrink-0">
        <div
          className="h-full bg-[#F59E0B] transition-all duration-300"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Header */}
      <div className="border-b border-white/[0.08] bg-[#0F1013] shrink-0">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="min-w-0 flex items-center gap-3 text-sm">
            <span className="font-mono-tabular font-semibold text-[#F59E0B] whitespace-nowrap">
              {t.cookMode.stepLabel(activeStep.stepNumber, recipe.steps.length)}
            </span>
            <span className="text-[#78756F]" aria-hidden="true">·</span>
            <span className="font-mono-tabular text-[#A19E98] whitespace-nowrap">
              {t.cookMode.servingsLabel(servings)}
            </span>
            <span className="hidden sm:inline text-[#78756F]" aria-hidden="true">·</span>
            <span className="hidden sm:inline font-display font-semibold text-[#F4F2EE] truncate">
              {recipe.title}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="text-xs font-mono-tabular text-[#FBBF24] whitespace-nowrap">
              {statusText}
            </span>

            <button
              type="button"
              onClick={() => {
                cleanupSession();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg border border-white/[0.12] bg-[#141519] hover:bg-[#181A20] text-sm font-medium text-[#F4F2EE] transition-colors whitespace-nowrap cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>{t.cookMode.exit}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main 8/4 Grid */}
      <div className="flex-1 mx-auto w-full max-w-[1200px] px-4 sm:px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left 8 Columns: Large Readable Step Stage */}
        <div className="lg:col-span-8 rounded-xl border border-white/[0.08] bg-[#181A20] p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <p className="text-sm font-medium text-[#F59E0B]">{activeStep.equipmentCue}</p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#F4F2EE] leading-tight">
              {activeStep.title}
            </h2>
          </div>

          <p className="text-lg sm:text-xl leading-relaxed text-[#F4F2EE]/95">
            {activeStep.instruction}
          </p>

          <div className="pt-4 border-t border-white/[0.08] flex flex-col sm:flex-row sm:items-baseline gap-1.5 sm:gap-4">
            <span className="text-xs font-medium text-[#78756F] shrink-0">
              {t.workspace.doneCue}
            </span>
            <p className="text-base text-[#A19E98] leading-relaxed">{activeStep.sensoryCue}</p>
          </div>

          {/* Voice-Controlled Countdown Timer */}
          {(timerTotal > 0 || timerRemaining > 0) && (
            <div className="rounded-lg bg-[#0F1013] border border-white/[0.08] p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs text-[#78756F]">{t.timer.label}</p>
                <div className="flex items-baseline gap-3">
                  <span
                    className={`font-mono-tabular text-4xl font-semibold ${
                      timerDone ? 'text-[#F59E0B]' : 'text-[#F4F2EE]'
                    }`}
                  >
                    {formatTimerClock(timerRemaining)}
                  </span>
                  {timerDone && (
                    <span className="text-xs font-semibold text-[#F59E0B]">{t.timer.done}</span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (timerDone || timerRemaining === 0) {
                      const base = defaultDuration || 180;
                      setTimerTotal(base);
                      setTimerRemaining(base);
                      setTimerDone(false);
                      timerDoneChimeRef.current = false;
                      setTimerRunning(true);
                    } else {
                      setTimerRunning((prev) => !prev);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-[#F59E0B] hover:bg-[#FBBF24] text-[#0B0B0D] text-xs font-semibold cursor-pointer"
                >
                  {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{timerRunning ? t.timer.pause : t.timer.start}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTimerRemaining((p) => p + 60);
                    setTimerTotal((p) => p + 60);
                    setTimerDone(false);
                    timerDoneChimeRef.current = false;
                  }}
                  className="inline-flex items-center gap-1 h-10 px-3 rounded-lg border border-white/[0.1] bg-[#141519] text-xs font-mono-tabular text-[#F4F2EE] cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>1m</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTimerRunning(false);
                    setTimerTotal(defaultDuration);
                    setTimerRemaining(defaultDuration);
                    setTimerDone(false);
                    timerDoneChimeRef.current = false;
                  }}
                  aria-label={t.timer.reset}
                  className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-white/[0.1] bg-[#141519] text-[#A19E98] hover:text-[#F4F2EE] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Direct Step Fallback Controls */}
          <div className="pt-2 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                stopPlaybackQueue();
                turnPhaseRef.current = 'idle';
                setUserCaption('');
                setAssistantCaption('');
                onStepChange(Math.max(0, currentStepIndex - 1));
              }}
              disabled={currentStepIndex === 0}
              className="inline-flex items-center gap-1.5 h-11 px-4 rounded-lg border border-white/[0.1] bg-[#0F1013] hover:bg-[#141519] disabled:opacity-35 text-sm font-medium text-[#F4F2EE] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{t.workspace.previous}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                stopPlaybackQueue();
                turnPhaseRef.current = 'idle';
                setUserCaption('');
                setAssistantCaption('');
                onStepChange(Math.min(recipe.steps.length - 1, currentStepIndex + 1));
              }}
              disabled={currentStepIndex >= recipe.steps.length - 1}
              className="inline-flex items-center gap-1.5 h-11 px-5 rounded-lg bg-[#F59E0B] hover:bg-[#FBBF24] disabled:opacity-35 text-[#0B0B0D] text-sm font-semibold cursor-pointer"
            >
              <span>{t.workspace.nextStep}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Right 4 Columns: Audio Meter, Live Captions, Top 5 Ingredients */}
        <div className="lg:col-span-4 space-y-6">
          {/* Voice Panel */}
          <div className="rounded-xl border border-white/[0.08] bg-[#141519] p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-display text-base font-semibold text-[#F4F2EE]">
                {t.cookMode.voiceAssistantTitle}
              </h3>

              {/* Animated 5-Bar Live Audio Meter */}
              <div className="flex items-end gap-1 h-6" aria-hidden="true">
                {meterBars.map((height, idx) => (
                  <span
                    key={idx}
                    className={`w-1 rounded-full transition-all duration-100 ${
                      voiceStatus === 'speaking'
                        ? 'bg-[#F59E0B]'
                        : voiceStatus === 'listening'
                          ? 'bg-[#F4F2EE]/80'
                          : 'bg-white/25'
                    }`}
                    style={{ height: `${Math.max(18, Math.min(100, height))}%` }}
                  />
                ))}
              </div>
            </div>

            {errorMsg ? (
              <div className="rounded-lg border border-red-500/35 bg-red-950/35 p-3.5 space-y-3">
                <p className="text-xs leading-relaxed text-red-200">{errorMsg}</p>
                <button
                  type="button"
                  onClick={startVoiceSession}
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#F59E0B] hover:bg-[#FBBF24] text-[#0B0B0D] text-xs font-semibold cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{t.cookMode.retryMic}</span>
                </button>
              </div>
            ) : (
              <div className="space-y-3 text-sm">
                <div
                  ref={chatScrollRef}
                  className="rounded-lg bg-[#0F1013] border border-white/[0.06] p-3.5 min-h-[112px] max-h-[180px] overflow-y-auto space-y-2.5"
                >
                  {assistantCaption || userCaption ? (
                    <>
                      {userCaption && (
                        <p className="text-xs text-[#A19E98] leading-relaxed">
                          <span className="font-semibold text-[#F4F2EE] mr-1.5">
                            {t.cookMode.youSaid}:
                          </span>
                          {userCaption}
                        </p>
                      )}
                      {assistantCaption && (
                        <p className="text-xs text-[#F4F2EE] leading-relaxed">
                          <span className="font-semibold text-[#F59E0B] mr-1.5">
                            {t.cookMode.assistantSaid}:
                          </span>
                          {assistantCaption}
                        </p>
                      )}
                    </>
                  ) : (
                    <p className="text-xs text-[#78756F] leading-relaxed">
                      {t.cookMode.waitingVoice}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMicMuted((prev) => {
                        const next = !prev;
                        if (next) {
                          setMeterBars([14, 14, 14, 14, 14]);
                          setVoiceStatus('paused');
                        } else {
                          inputCtxRef.current?.resume().catch(() => {});
                          outputCtxRef.current?.resume().catch(() => {});
                          setVoiceStatus(activeSourcesRef.current.length > 0 ? 'speaking' : 'listening');
                        }
                        return next;
                      });
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 h-10 px-3 rounded-lg border border-white/[0.1] bg-[#0B0B0D] hover:bg-[#181A20] text-xs font-medium text-[#F4F2EE] cursor-pointer"
                  >
                    {micMuted ? <MicOff className="w-3.5 h-3.5 text-[#F59E0B]" /> : <Mic className="w-3.5 h-3.5 text-[#F59E0B]" />}
                    <span>{micMuted ? t.cookMode.unmuteMic : t.cookMode.muteMic}</span>
                  </button>

                  <button
                    type="button"
                    onClick={startVoiceSession}
                    aria-label={t.cookMode.retryMic}
                    title={t.cookMode.retryMic}
                    className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-white/[0.1] bg-[#0B0B0D] hover:bg-[#181A20] text-[#A19E98] hover:text-[#F4F2EE] cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Top 5 Scaled Ingredients */}
          <div className="rounded-xl border border-white/[0.08] bg-[#141519] p-5 space-y-3">
            <h3 className="font-display text-base font-semibold text-[#F4F2EE]">
              {t.cookMode.topIngredients}
            </h3>
            <ul className="divide-y divide-white/[0.06]">
              {topIngredients.map((ing) => {
                const qty = formatQuantity(ing.quantity, scaleFactor);
                const qtyUnit = [qty, ing.unit].filter(Boolean).join(' ');
                return (
                  <li key={ing.id} className="py-2.5 first:pt-0 last:pb-0 flex items-baseline justify-between gap-3 text-sm">
                    <span className="text-[#F4F2EE]">{ing.name}</span>
                    <span className="font-mono-tabular text-xs text-[#FBBF24] shrink-0">
                      {qtyUnit}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>

      {/* Bottom Voice Command Hint Bar */}
      <div className="border-t border-white/[0.08] bg-[#0F1013] shrink-0">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6 py-3.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#A19E98]">
          <span className="font-medium text-[#78756F]">{t.cookMode.hintsLabel}</span>
          {t.cookMode.hints.map((hint, idx) => (
            <span key={idx} className="font-mono-tabular text-[#F4F2EE]/85">
              {hint}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
