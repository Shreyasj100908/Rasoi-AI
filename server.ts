import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import http from 'http';
import path from 'path';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import {
  EndSensitivity,
  GoogleGenAI,
  Modality,
  StartSensitivity,
  ThinkingLevel,
  Type,
  type FunctionDeclaration,
  type LiveServerMessage,
  type Schema,
} from '@google/genai';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Singleton Gemini clients (server-side only)
function getApiKey(): string {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return key;
}

const commonHttpHeaders = { 'User-Agent': 'aistudio-build' };

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || '',
  httpOptions: { headers: commonHttpHeaders },
});

const liveAiV1Beta = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || '',
  apiVersion: 'v1beta',
  httpOptions: { headers: commonHttpHeaders },
});

const liveAiV1Alpha = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || '',
  apiVersion: 'v1alpha',
  httpOptions: { headers: commonHttpHeaders },
});

// Bounded in-memory TTL cache (30 min)
class TtlCache<T> {
  private store = new Map<string, { value: T; expiresAt: number }>();
  private readonly ttlMs: number;
  private readonly maxEntries: number;

  constructor(ttlMs = 30 * 60 * 1000, maxEntries = 100) {
    this.ttlMs = ttlMs;
    this.maxEntries = maxEntries;
  }

  get(key: string): T | undefined {
    const entry = this.store.get(key);
    if (!entry) return undefined;
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return undefined;
    }
    // Refresh LRU order
    this.store.delete(key);
    this.store.set(key, entry);
    return entry.value;
  }

  set(key: string, value: T): void {
    if (this.store.size >= this.maxEntries && !this.store.has(key)) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }
    this.store.set(key, { value, expiresAt: Date.now() + this.ttlMs });
  }
}

interface VideoContext {
  videoId: string;
  canonicalUrl: string;
  title: string;
  creator: string;
  thumbnail: string;
  description: string;
  transcript: string;
  searchNotes?: string;
}

interface ServerKitchenProfile {
  language: 'en' | 'hi' | 'mr';
  preset: string;
  appliances: string[];
  spiceLevel: string;
  dietary: string;
  pantryMode: string;
  defaultServings: number;
}

const videoContextCache = new TtlCache<VideoContext>(30 * 60 * 1000, 120);
const adaptedRecipeCache = new TtlCache<Record<string, unknown>>(30 * 60 * 1000, 120);

const ALLOWED_YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
  'music.youtube.com',
]);

const VIDEO_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;

function extractYouTubeVideoId(rawUrl: string): string | null {
  try {
    const trimmed = rawUrl.trim();
    if (!trimmed || trimmed.length > 500) return null;
    const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(withProtocol);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    const host = parsed.hostname.toLowerCase();
    if (!ALLOWED_YOUTUBE_HOSTS.has(host)) return null;

    let id: string | null = null;
    if (host === 'youtu.be') {
      id = parsed.pathname.split('/').filter(Boolean)[0] ?? null;
    } else if (parsed.pathname === '/watch') {
      id = parsed.searchParams.get('v');
    } else {
      const match = parsed.pathname.match(/^\/(shorts|embed|live)\/([A-Za-z0-9_-]{11})(?:\/|$)/);
      if (match) {
        id = match[2];
      }
    }

    if (!id || !VIDEO_ID_REGEX.test(id)) return null;
    return id;
  } catch {
    return null;
  }
}

function isAllowedTimedTextUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    const isYouTubeDomain = host === 'youtube.com' || host.endsWith('.youtube.com');
    return isYouTubeDomain && parsed.pathname.startsWith('/api/timedtext');
  } catch {
    return false;
  }
}

async function fetchWithTimeout(url: string, timeoutMs: number, headers?: Record<string, string>): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9,hi;q=0.8,mr;q=0.7',
        ...headers,
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function extractBalancedJson(source: string, marker: string): Record<string, unknown> | null {
  const idx = source.indexOf(marker);
  if (idx === -1) return null;
  const startBrace = source.indexOf('{', idx + marker.length);
  if (startBrace === -1) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;
  const limit = Math.min(source.length, startBrace + 600_000);

  for (let i = startBrace; i < limit; i++) {
    const ch = source[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === '{') {
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0) {
        try {
          return JSON.parse(source.slice(startBrace, i + 1)) as Record<string, unknown>;
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

function parseCaptionXml(xml: string): string {
  const segments: string[] = [];
  const regex = /<(?:text|s)[^>]*>([\s\S]*?)<\/(?:text|s)>/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(xml)) !== null) {
    const clean = decodeHtmlEntities(match[1].replace(/<[^>]+>/g, ' '))
      .replace(/\s+/g, ' ')
      .trim();
    if (clean) segments.push(clean);
  }
  return segments.join(' ').slice(0, 12000);
}

async function fetchYouTubeContext(videoId: string): Promise<VideoContext> {
  const cached = videoContextCache.get(videoId);
  if (cached) return cached;

  const canonicalUrl = `https://www.youtube.com/watch?v=${videoId}`;
  const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(canonicalUrl)}&format=json`;

  const [oembedResult, watchResult] = await Promise.allSettled([
    fetchWithTimeout(oembedUrl, 2500),
    fetchWithTimeout(`${canonicalUrl}&hl=en`, 3500),
  ]);

  let title = '';
  let creator = '';
  let thumbnail = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
  let description = '';
  let transcript = '';

  if (oembedResult.status === 'fulfilled' && oembedResult.value.ok) {
    try {
      const oembed = (await oembedResult.value.json()) as {
        title?: string;
        author_name?: string;
        thumbnail_url?: string;
      };
      if (oembed.title) title = oembed.title.trim();
      if (oembed.author_name) creator = oembed.author_name.trim();
      if (oembed.thumbnail_url) thumbnail = oembed.thumbnail_url;
    } catch {
      // ignore oEmbed parse error
    }
  }

  let captionUrl: string | null = null;
  if (watchResult.status === 'fulfilled' && watchResult.value.ok) {
    try {
      const html = await watchResult.value.text();
      const playerResponse = extractBalancedJson(html, 'var ytInitialPlayerResponse =') ??
        extractBalancedJson(html, 'ytInitialPlayerResponse =');

      if (playerResponse) {
        const videoDetails = playerResponse.videoDetails as
          | { title?: string; author?: string; shortDescription?: string }
          | undefined;
        if (!title && videoDetails?.title) title = videoDetails.title.trim();
        if (!creator && videoDetails?.author) creator = videoDetails.author.trim();
        if (videoDetails?.shortDescription) {
          description = videoDetails.shortDescription.trim().slice(0, 8000);
        }

        const captions = playerResponse.captions as
          | {
              playerCaptionsTracklistRenderer?: {
                captionTracks?: Array<{ baseUrl?: string; languageCode?: string }>;
              };
            }
          | undefined;

        const tracks = captions?.playerCaptionsTracklistRenderer?.captionTracks ?? [];
        if (tracks.length > 0) {
          const preferred =
            tracks.find((t) => t.languageCode?.startsWith('en')) ??
            tracks.find((t) => t.languageCode?.startsWith('hi')) ??
            tracks.find((t) => t.languageCode?.startsWith('mr')) ??
            tracks[0];
          if (preferred?.baseUrl && isAllowedTimedTextUrl(preferred.baseUrl)) {
            captionUrl = preferred.baseUrl;
          }
        }
      }

      if (!title) {
        const titleMatch = html.match(/<meta\s+name="title"\s+content="([^"]+)"/i);
        if (titleMatch) title = decodeHtmlEntities(titleMatch[1]).trim();
      }
      if (!description) {
        const descMatch = html.match(/<meta\s+name="description"\s+content="([^"]+)"/i);
        if (descMatch) description = decodeHtmlEntities(descMatch[1]).trim();
      }
    } catch {
      // ignore watch page parse error
    }
  }

  if (captionUrl) {
    try {
      const capRes = await fetchWithTimeout(captionUrl, 2000);
      if (capRes.ok) {
        const xml = await capRes.text();
        transcript = parseCaptionXml(xml);
      }
    } catch {
      // caption fetch optional
    }
  }

  const context: VideoContext = {
    videoId,
    canonicalUrl,
    title: title || `YouTube Recipe (${videoId})`,
    creator: creator || 'YouTube Creator',
    thumbnail,
    description,
    transcript,
  };

  videoContextCache.set(videoId, context);
  return context;
}

function isTransientError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  const status = (err as { status?: number; code?: number })?.status ?? (err as { code?: number })?.code;
  if (status === 429 || status === 503 || status === 500 || status === 504) return true;
  return /429|503|500|504|RESOURCE_EXHAUSTED|UNAVAILABLE|overloaded|deadline|ECONNRESET|ETIMEDOUT/i.test(msg);
}

function isNotFoundError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  const status = (err as { status?: number; code?: number })?.status ?? (err as { code?: number })?.code;
  return status === 404 || /404|NOT_FOUND|not found/i.test(msg);
}

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function generateWithFallback(params: {
  contents: string;
  systemInstruction?: string;
  responseMimeType?: string;
  responseSchema?: Schema;
  useGoogleSearch?: boolean;
}): Promise<string> {
  getApiKey();

  const buildConfig = (isFallback: boolean) => {
    const config: Record<string, unknown> = {};
    if (params.systemInstruction) config.systemInstruction = params.systemInstruction;
    if (params.responseMimeType) config.responseMimeType = params.responseMimeType;
    if (params.responseSchema) config.responseSchema = params.responseSchema;
    if (params.useGoogleSearch) config.tools = [{ googleSearch: {} }];
    if (isFallback) {
      config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
    }
    return config;
  };

  // Try primary model: gemini-3.1-flash-lite with exponential backoff
  const maxPrimaryAttempts = 2;
  let lastError: unknown;
  for (let attempt = 0; attempt < maxPrimaryAttempts; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents: params.contents,
        config: buildConfig(false),
      });
      const text = response.text?.trim();
      if (text) return text;
      throw new Error('Empty response from primary model');
    } catch (err) {
      lastError = err;
      if (!isTransientError(err) && !isNotFoundError(err)) {
        throw err;
      }
      if (attempt < maxPrimaryAttempts - 1) {
        await sleep(500 * Math.pow(2, attempt));
      }
    }
  }

  // Automatic fallback to gemini-4-hydrogen with ThinkingLevel.LOW
  try {
    const fallbackResponse = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: params.contents,
      config: buildConfig(true),
    });
    const text = fallbackResponse.text?.trim();
    if (text) return text;
    throw new Error('Empty response from fallback model');
  } catch (fallbackErr) {
    throw fallbackErr ?? lastError;
  }
}

const LANGUAGE_LABELS: Record<'en' | 'hi' | 'mr', string> = {
  en: 'English',
  hi: 'Hindi (हिंदी — written in Devanagari script)',
  mr: 'Marathi (मराठी — written in Devanagari script)',
};

const APPLIANCE_LABELS: Record<string, string> = {
  induction: 'Induction Cooktop',
  'gas-stove': 'Gas Stove',
  kettle: 'Electric Kettle',
  'pressure-cooker': 'Pressure Cooker',
  kadhai: 'Heavy Kadhai / Pan',
  microwave: 'Microwave',
  mixer: 'Mixer / Grinder',
  oven: 'Oven / Air Fryer',
};

const SPICE_LABELS: Record<string, string> = {
  mild: 'Mild',
  medium: 'Medium',
  'desi-spicy': 'Desi Spicy',
  'extra-hot': 'Extra Hot',
};

const DIETARY_LABELS: Record<string, string> = {
  none: 'No Restrictions',
  vegetarian: 'Vegetarian',
  eggetarian: 'Eggetarian',
  vegan: 'Vegan',
  jain: 'Jain (No Onion/Garlic)',
  'high-protein': 'High Protein',
  'gluten-free': 'Gluten-Free',
};

const PANTRY_LABELS: Record<string, string> = {
  'indian-swaps': 'Indian Pantry Swaps (replace hard-to-find Western/exotic items with everyday Indian kitchen equivalents)',
  'budget-hostel': 'Budget Hostel Mode (keep ingredients minimal, affordable, and zero-waste for students/bachelors)',
  original: 'Original Pantry (stay faithful to original ingredients unless dietary or appliance rules require a swap)',
};

function sanitizeProfile(raw: unknown): ServerKitchenProfile | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const lang = obj.language === 'hi' || obj.language === 'mr' ? obj.language : 'en';
  const appliances = Array.isArray(obj.appliances)
    ? obj.appliances.filter((a): a is string => typeof a === 'string' && a in APPLIANCE_LABELS)
    : ['induction', 'kettle', 'kadhai'];
  const spiceLevel = typeof obj.spiceLevel === 'string' && obj.spiceLevel in SPICE_LABELS ? obj.spiceLevel : 'medium';
  const dietary = typeof obj.dietary === 'string' && obj.dietary in DIETARY_LABELS ? obj.dietary : 'vegetarian';
  const pantryMode = typeof obj.pantryMode === 'string' && obj.pantryMode in PANTRY_LABELS ? obj.pantryMode : 'indian-swaps';
  const defaultServings = Math.max(1, Math.min(10, Math.round(Number(obj.defaultServings) || 2)));
  const preset = typeof obj.preset === 'string' ? obj.preset.slice(0, 40) : 'hostel-induction';

  return {
    language: lang,
    preset,
    appliances: appliances.length > 0 ? appliances : ['induction', 'kadhai'],
    spiceLevel,
    dietary,
    pantryMode,
    defaultServings,
  };
}

function formatProfileForPrompt(profile: ServerKitchenProfile): string {
  const equipNames = profile.appliances.map((id) => APPLIANCE_LABELS[id] || id).join(', ');
  return [
    `- Output Language: ${LANGUAGE_LABELS[profile.language]}`,
    `- Available Appliances ONLY: ${equipNames}`,
    `- Spice Level: ${SPICE_LABELS[profile.spiceLevel]}`,
    `- Dietary Preference: ${DIETARY_LABELS[profile.dietary]}`,
    `- Pantry Mode: ${PANTRY_LABELS[profile.pantryMode]}`,
    `- Target Servings: ${profile.defaultServings}`,
  ].join('\n');
}

const recipeResponseSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING, description: 'Clear recipe title in the target language.' },
    creator: { type: Type.STRING, description: 'Creator or channel name.' },
    baseServings: { type: Type.INTEGER, description: 'Servings this adapted recipe yields (matches target servings).' },
    totalMinutes: { type: Type.INTEGER, description: 'Estimated total active + cooking time in minutes.' },
    difficulty: { type: Type.STRING, description: 'Easy, Medium, or Advanced (localized in target language).' },
    summary: { type: Type.STRING, description: 'Concise 1-2 sentence overview of the dish and key kitchen adaptations.' },
    adaptations: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          from: { type: Type.STRING, description: 'Original ingredient, appliance, or method.' },
          to: { type: Type.STRING, description: 'Adapted replacement used in this recipe.' },
          type: { type: Type.STRING, description: 'One of: ingredient, appliance, dietary, spice' },
          reason: { type: Type.STRING, description: 'Short practical explanation of why this adaptation helps.' },
        },
        required: ['from', 'to', 'type', 'reason'],
      },
    },
    ingredients: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING, description: 'Ingredient name in target language.' },
          quantity: { type: Type.NUMBER, nullable: true, description: 'Numeric quantity (use null for to-taste items).' },
          unit: { type: Type.STRING, description: 'Unit such as tbsp, tsp, cup, g, ml, pcs, or to taste.' },
          prepNote: { type: Type.STRING, description: 'Short prep note like finely chopped or soaked, or empty string.' },
          originalName: { type: Type.STRING, description: 'Original ingredient name ONLY if swapped, otherwise empty string.' },
        },
        required: ['name', 'unit', 'prepNote', 'originalName'],
      },
    },
    steps: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          stepNumber: { type: Type.INTEGER },
          title: { type: Type.STRING, description: 'Short action title for this step.' },
          instruction: { type: Type.STRING, description: 'Clear, adapted step-by-step cooking instruction.' },
          originalInstruction: {
            type: Type.STRING,
            description: 'Original video instruction if adapted for appliance/diet/pantry, else empty string.',
          },
          equipmentCue: { type: Type.STRING, description: 'Specific pan/heat/wattage cue using only available appliances.' },
          sensoryCue: { type: Type.STRING, description: 'Visual, aroma, or texture cue indicating step completion.' },
          durationSeconds: {
            type: Type.INTEGER,
            nullable: true,
            description: 'Timer duration in seconds if this step has a timed phase, otherwise null.',
          },
          quickDoubts: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Exactly 3 realistic, short cooking questions a cook might ask during this exact step.',
          },
        },
        required: [
          'stepNumber',
          'title',
          'instruction',
          'originalInstruction',
          'equipmentCue',
          'sensoryCue',
          'quickDoubts',
        ],
      },
    },
  },
  required: [
    'title',
    'creator',
    'baseServings',
    'totalMinutes',
    'difficulty',
    'summary',
    'adaptations',
    'ingredients',
    'steps',
  ],
};

const swapResponseSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    options: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          substitute: { type: Type.STRING, description: 'Name of substitute ingredient.' },
          ratio: { type: Type.STRING, description: 'Conversion ratio or quantity guidance.' },
          note: { type: Type.STRING, description: 'How it affects taste/texture and when to add it.' },
        },
        required: ['substitute', 'ratio', 'note'],
      },
    },
  },
  required: ['options'],
};

function parseSafeJson<T>(raw: string): T {
  const cleaned = raw
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/, '')
    .trim();
  return JSON.parse(cleaned) as T;
}

const liveTools: FunctionDeclaration[] = [
  {
    name: 'go_to_step',
    description: 'Navigate the recipe workspace to the next step, previous step, or a specific 1-based step number.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: {
          type: Type.STRING,
          description: 'Navigation action: next, previous, or goto.',
        },
        stepNumber: {
          type: Type.INTEGER,
          description: '1-based step number when action is goto.',
        },
      },
      required: ['action'],
    },
  },
  {
    name: 'control_timer',
    description: 'Start, pause, reset, add 1 minute, or set a custom duration on the active step countdown timer.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: {
          type: Type.STRING,
          description: 'Timer action: start, pause, reset, add_minute, or set.',
        },
        seconds: {
          type: Type.INTEGER,
          description: 'Custom timer length in seconds when action is set.',
        },
      },
      required: ['action'],
    },
  },
  {
    name: 'scale_servings',
    description: 'Update the recipe serving count between 1 and 10 and dynamically rescale ingredients.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        servings: {
          type: Type.INTEGER,
          description: 'Target number of servings from 1 to 10.',
        },
      },
      required: ['servings'],
    },
  },
  {
    name: 'exit_hands_free',
    description: 'Close hands-free voice cook mode when the user says stop, exit, done cooking, or close voice mode.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        reason: {
          type: Type.STRING,
          description: 'Short reason for exiting.',
        },
      },
    },
  },
];

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'into', 'from', 'this', 'that', 'then', 'when', 'your', 'about',
  'have', 'will', 'just', 'like', 'some', 'very', 'only', 'over', 'until', 'make', 'take', 'keep',
]);

const KITCHEN_KEYWORDS = new Set([
  // Navigation, timer & control
  'next', 'previous', 'prev', 'back', 'repeat', 'again', 'step', 'steps', 'stop', 'exit', 'close',
  'quit', 'pause', 'resume', 'start', 'reset', 'timer', 'minute', 'minutes', 'min', 'mins',
  'second', 'seconds', 'sec', 'secs', 'add', 'scale', 'serving', 'servings', 'portion', 'portions',
  'people', 'person', 'read', 'wait', 'hold', 'done', 'ready', 'finished', 'skip', 'mute',
  // Missing ingredients & kitchen rescues
  'missing', 'substitute', 'swap', 'replace', 'alternative', 'instead', 'burning', 'burnt', 'burn',
  'char', 'charred', 'sticking', 'stuck', 'thick', 'thicken', 'thin', 'watery', 'runny', 'dry',
  'salty', 'salt', 'spicy', 'spice', 'spices', 'masala', 'bland', 'sour', 'sweet', 'bitter', 'raw',
  'undercooked', 'overcooked', 'curdled', 'curdle', 'split', 'lumps', 'lumpy', 'boil', 'boiling',
  'simmer', 'fry', 'frying', 'saute', 'roast', 'bake', 'steam', 'cook', 'cooking', 'cooked', 'heat',
  'flame', 'watt', 'watts', 'wattage', 'low', 'medium', 'high', 'smoke', 'smoking', 'oil', 'ghee',
  'butter', 'water', 'milk', 'cream', 'curd', 'yogurt', 'dahi', 'sugar', 'chilli', 'chili', 'pepper',
  'garlic', 'ginger', 'onion', 'tomato', 'paneer', 'chicken', 'egg', 'eggs', 'rice', 'flour', 'atta',
  'maida', 'besan', 'dal', 'lemon', 'lime', 'coriander', 'cumin', 'turmeric', 'haldi', 'jeera',
  'taste', 'tastes', 'smell', 'aroma', 'color', 'colour', 'texture', 'soft', 'crispy', 'crunchy',
  'brown', 'golden', 'lid', 'cover', 'uncover', 'stir', 'mix', 'whisk', 'mash', 'chop', 'slice',
  'grate', 'grind', 'soak', 'drain', 'strain', 'pan', 'kadhai', 'kadai', 'tawa', 'pot', 'vessel',
  'cooker', 'whistle', 'whistles', 'induction', 'gas', 'stove', 'kettle', 'oven', 'microwave',
  'mixer', 'blender', 'grinder', 'spoon', 'tbsp', 'tsp', 'cup', 'cups', 'gram', 'grams', 'ml',
  'help', 'problem', 'issue', 'fix', 'save', 'rescue', 'less', 'more', 'recipe', 'ingredient',
  'ingredients', 'kitchen', 'dish', 'gravy', 'sauce', 'batter', 'dough', 'tadka', 'tempering',
  'garnish', 'rinse', 'wash', 'peel', 'cut', 'dice', 'mince', 'knead', 'flip', 'turn',
]);

const KITCHEN_PHRASE_PATTERNS: RegExp[] = [
  /\b(i\s+don'?t\s+have|dont\s+have|do\s+not\s+have|haven'?t\s+got|no\s+\w+\s+here)\b/i,
  /\b(out\s+of|ran\s+out|instead\s+of|what\s+can\s+i\s+use|can\s+i\s+use|can\s+i\s+skip|without)\b/i,
  /\b(how\s+long|how\s+much|how\s+many|what\s+next|what\s+now|which\s+step|is\s+it\s+(done|ready|cooked))\b/i,
  /\b(too\s+(salty|spicy|hot|thick|thin|watery|dry|sour|sweet|bitter|oily|runny|soft|hard))\b/i,
  /\b(not\s+(working|boiling|cooking|heating|thickening|melting|browning))\b/i,
];

const DEVANAGARI_KITCHEN_TERMS = [
  'अगला', 'पिछला', 'स्टेप', 'पायरी', 'पुढील', 'मागील', 'टाइमर', 'टायमर', 'रोको', 'थांबवा',
  'बंद', 'शुरू', 'सुरू', 'मिनट', 'मिनिट', 'नहीं', 'नाही', 'बदलो', 'पर्याय', 'जल', 'करप',
  'चिपक', 'चिकट', 'नमक', 'मीठ', 'तीखा', 'तिखट', 'पानी', 'पाणी', 'तेल', 'घी', 'तूप',
  'दूध', 'दही', 'पनीर', 'प्याज', 'कांदा', 'लहसुन', 'लसूण', 'टमाटर', 'टोमॅटो', 'गैस', 'गॅस',
  'इंडक्शन', 'कड़ाही', 'कढई', 'कुकर', 'कितना', 'किती', 'कैसे', 'कसे', 'मदद', 'मदत',
  'स्वाद', 'चव', 'गाढ़ा', 'घट्ट', 'पतला', 'पातळ', 'कच्चा', 'पक', 'शिज', 'मसाला', 'आंच',
  'आच', 'भून', 'भाज', 'तड़का', 'फोडणी', 'बर्तन', 'भांडे', 'खत्म', 'संपले', 'रोक', 'थांब',
  'दोबारा', 'पुन्हा', 'बचा', 'कम', 'ज्यादा', 'जास्त', 'थोड़ा', 'थोडे', 'उबाल', 'उकळी',
];

function cleanTranscriptForLanguage(raw: string, language: 'en' | 'hi' | 'mr'): string {
  const cleaned =
    language === 'en'
      ? raw.replace(/[^A-Za-z0-9\s'.,?!-]/g, ' ')
      : raw.replace(/[^A-Za-z0-9\u0900-\u097F\s'.,?!।-]/g, ' ');
  return cleaned.replace(/\s+/g, ' ').trim();
}

function buildRecipeVocabulary(
  recipe: {
    title: string;
    ingredients: Array<{ name: string; unit: string; prepNote?: string }>;
    steps: Array<{ title: string; instruction: string; equipmentCue: string; sensoryCue: string }>;
  },
  appliances: string[]
): Set<string> {
  const vocab = new Set<string>();
  const addTokens = (text?: string) => {
    if (!text) return;
    const tokens = text
      .toLowerCase()
      .replace(/[^a-z0-9\u0900-\u097f\s]/g, ' ')
      .split(/\s+/);
    for (const tok of tokens) {
      if (tok.length >= 3 && !STOP_WORDS.has(tok)) {
        vocab.add(tok);
      }
    }
  };

  addTokens(recipe.title);
  for (const ing of recipe.ingredients) {
    addTokens(ing.name);
    addTokens(ing.unit);
    addTokens(ing.prepNote);
  }
  for (const step of recipe.steps) {
    addTokens(step.title);
    addTokens(step.instruction);
    addTokens(step.equipmentCue);
    addTokens(step.sensoryCue);
  }
  for (const appId of appliances) {
    addTokens(APPLIANCE_LABELS[appId] || appId);
  }
  return vocab;
}

function isKitchenRelevantText(
  text: string,
  recipeVocab: Set<string>,
  language: 'en' | 'hi' | 'mr'
): boolean {
  const trimmed = text.trim();
  if (trimmed.length < 2) return false;

  for (const pattern of KITCHEN_PHRASE_PATTERNS) {
    if (pattern.test(trimmed)) return true;
  }

  const lower = trimmed.toLowerCase();
  const tokens = lower.replace(/[^a-z0-9\u0900-\u097f\s]/g, ' ').split(/\s+/).filter(Boolean);
  for (const token of tokens) {
    if (KITCHEN_KEYWORDS.has(token) || recipeVocab.has(token)) {
      return true;
    }
  }

  if (language === 'hi' || language === 'mr') {
    for (const term of DEVANAGARI_KITCHEN_TERMS) {
      if (trimmed.includes(term)) return true;
    }
  }

  return false;
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/extract-recipe', async (req, res) => {
    try {
      const { youtubeUrl, manualText, profile: rawProfile } = req.body ?? {};
      const profile = sanitizeProfile(rawProfile);
      if (!profile) {
        res.status(400).json({ error: 'Valid kitchen profile is required.' });
        return;
      }

      const hasUrl = typeof youtubeUrl === 'string' && youtubeUrl.trim().length > 0;
      const hasNotes = typeof manualText === 'string' && manualText.trim().length > 0;

      if (!hasUrl && !hasNotes) {
        res.status(400).json({ error: 'Please provide a YouTube video link or paste recipe notes.' });
        return;
      }

      let sourceType: 'youtube' | 'notes' = 'notes';
      let sourceUrl: string | undefined;
      let videoId: string | undefined;
      let sourceContent = '';
      let sourceCacheKey = '';
      let detectedCreator = 'Personal Notes';

      if (hasUrl) {
        const parsedId = extractYouTubeVideoId(youtubeUrl);
        if (!parsedId) {
          res.status(400).json({
            error: 'Please enter a valid YouTube link (youtube.com/watch?v=..., youtu.be/..., /shorts/..., /live/...).',
          });
          return;
        }
        sourceType = 'youtube';
        videoId = parsedId;
        const ctx = await fetchYouTubeContext(parsedId);
        sourceUrl = ctx.canonicalUrl;
        detectedCreator = ctx.creator;

        // If transcript + description are sparse, run one compact googleSearch call and cache notes
        const combinedLen = (ctx.transcript?.length || 0) + (ctx.description?.length || 0);
        if (combinedLen < 280 && !ctx.searchNotes) {
          try {
            const notes = await generateWithFallback({
              contents: `Find the exact ingredients, measurements, and step-by-step cooking method for the YouTube cooking video titled "${ctx.title}" by "${ctx.creator}" (${ctx.canonicalUrl}). Return concise bullet points of ingredients and steps.`,
              useGoogleSearch: true,
            });
            ctx.searchNotes = notes.slice(0, 6000);
            videoContextCache.set(parsedId, ctx);
          } catch {
            // proceed with title + creator + partial description
          }
        }

        sourceContent = [
          `Video Title: ${ctx.title}`,
          `Creator / Channel: ${ctx.creator}`,
          `Video URL: ${ctx.canonicalUrl}`,
          ctx.description ? `Video Description:\n${ctx.description}` : '',
          ctx.transcript ? `Video Transcript:\n${ctx.transcript}` : '',
          ctx.searchNotes ? `Reference Recipe Notes:\n${ctx.searchNotes}` : '',
        ]
          .filter(Boolean)
          .join('\n\n');

        sourceCacheKey = `yt:${parsedId}`;
      } else {
        const notes = String(manualText).trim().slice(0, 20000);
        if (notes.length < 15) {
          res.status(400).json({ error: 'Please paste a bit more detail about the recipe (ingredients or steps).' });
          return;
        }
        sourceType = 'notes';
        sourceContent = `Pasted Recipe Notes:\n${notes}`;
        sourceCacheKey = `notes:${crypto.createHash('sha256').update(notes).digest('hex')}`;
      }

      const profileKey = JSON.stringify({
        language: profile.language,
        appliances: [...profile.appliances].sort(),
        spiceLevel: profile.spiceLevel,
        dietary: profile.dietary,
        pantryMode: profile.pantryMode,
        defaultServings: profile.defaultServings,
      });
      const cacheKey = crypto.createHash('sha256').update(`${sourceCacheKey}|${profileKey}`).digest('hex');

      const cachedRecipe = adaptedRecipeCache.get(cacheKey);
      if (cachedRecipe) {
        res.json({ recipe: cachedRecipe, cached: true });
        return;
      }

      const systemInstruction = `You are RasoiAI, an expert culinary instructor and Indian kitchen adaptation specialist.
Your job is to convert the provided recipe source into a structured, practical, step-by-step cooking guide tailored strictly to the user's Kitchen Profile.

CRITICAL RULES:
1. LANGUAGE: Write EVERY single field (title, difficulty, summary, adaptations, ingredients, prepNote, steps, equipmentCue, sensoryCue, quickDoubts) strictly in ${LANGUAGE_LABELS[profile.language]}. Do not mix languages unless a brand/creator name requires it.
2. APPLIANCES: Rewrite cooking techniques so they ONLY use the user's available appliances. Never tell the user to use an oven, mixer, or gas flame if it is NOT in their appliance list. Give concrete induction wattage / pan heat cues (e.g., "600W–800W medium-low in heavy kadhai") when using Induction Cooktop.
3. DIETARY & SPICE: Strictly honor the dietary preference (e.g., for Jain, omit onion/garlic/root veggies and substitute with hing/ginger-free aromatics; for Vegetarian/Vegan, replace meat/dairy/eggs cleanly) and adjust chili/masala heat to match their spice level.
4. PANTRY MODE: Follow their pantry preference. Whenever you swap an ingredient, appliance, or dietary item, record it in "adaptations" AND set "originalName" on the ingredient and "originalInstruction" on the modified step so the cook can compare original vs adapted.
5. STEP CLARITY: Create 5 to 10 logical, focused steps. Each step must have a vivid "sensoryCue" (what to look/smell/hear for), a concrete "equipmentCue", an accurate "durationSeconds" whenever timing matters (else null), and exactly 3 concise "quickDoubts" tailored to that step.
6. QUANTITIES: Scale all ingredient quantities cleanly to ${profile.defaultServings} servings and set "baseServings" to ${profile.defaultServings}.`;

      const userPrompt = `User Kitchen Profile:\n${formatProfileForPrompt(profile)}\n\nSource Recipe Information:\n${sourceContent}\n\nGenerate the adapted step-by-step JSON recipe now.`;

      const rawJson = await generateWithFallback({
        contents: userPrompt,
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: recipeResponseSchema,
      });

      const parsed = parseSafeJson<Record<string, unknown>>(rawJson);

      const rawIngredients = Array.isArray(parsed.ingredients) ? parsed.ingredients : [];
      const normalizedIngredients = rawIngredients.map((item: unknown, idx: number) => {
        const ing = (item ?? {}) as Record<string, unknown>;
        const qty = typeof ing.quantity === 'number' && Number.isFinite(ing.quantity) && ing.quantity > 0 ? ing.quantity : null;
        return {
          id: `ing-${idx + 1}`,
          name: String(ing.name || '').trim() || `Ingredient ${idx + 1}`,
          quantity: qty,
          unit: String(ing.unit || '').trim(),
          prepNote: String(ing.prepNote || '').trim() || undefined,
          originalName: String(ing.originalName || '').trim() || undefined,
        };
      });

      const rawSteps = Array.isArray(parsed.steps) ? parsed.steps : [];
      const normalizedSteps = rawSteps.map((item: unknown, idx: number) => {
        const st = (item ?? {}) as Record<string, unknown>;
        const dur =
          typeof st.durationSeconds === 'number' && Number.isFinite(st.durationSeconds) && st.durationSeconds >= 10
            ? Math.round(st.durationSeconds)
            : null;
        const doubts = Array.isArray(st.quickDoubts)
          ? st.quickDoubts
              .filter((d): d is string => typeof d === 'string' && d.trim().length > 0)
              .slice(0, 3)
          : [];
        return {
          stepNumber: idx + 1,
          title: String(st.title || `Step ${idx + 1}`).trim(),
          instruction: String(st.instruction || '').trim(),
          originalInstruction: String(st.originalInstruction || '').trim() || undefined,
          equipmentCue: String(st.equipmentCue || '').trim(),
          sensoryCue: String(st.sensoryCue || '').trim(),
          durationSeconds: dur,
          quickDoubts: doubts,
        };
      });

      const rawAdaptations = Array.isArray(parsed.adaptations) ? parsed.adaptations : [];
      const normalizedAdaptations = rawAdaptations.map((item: unknown) => {
        const ad = (item ?? {}) as Record<string, unknown>;
        const rawType = String(ad.type || 'ingredient').toLowerCase();
        const type =
          rawType === 'appliance' || rawType === 'dietary' || rawType === 'spice' ? rawType : 'ingredient';
        return {
          from: String(ad.from || '').trim(),
          to: String(ad.to || '').trim(),
          type,
          reason: String(ad.reason || '').trim(),
        };
      }).filter((a) => a.from && a.to);

      const recipe = {
        id: `rcp-${crypto.randomBytes(6).toString('hex')}`,
        sourceType,
        sourceUrl,
        videoId,
        createdAt: Date.now(),
        language: profile.language,
        title: String(parsed.title || 'Adapted Recipe').trim(),
        creator: String(parsed.creator || detectedCreator).trim(),
        baseServings: Math.max(1, Math.min(10, Math.round(Number(parsed.baseServings) || profile.defaultServings))),
        totalMinutes: Math.max(5, Math.min(360, Math.round(Number(parsed.totalMinutes) || 25))),
        difficulty: String(parsed.difficulty || 'Medium').trim(),
        summary: String(parsed.summary || '').trim(),
        adaptations: normalizedAdaptations,
        ingredients: normalizedIngredients,
        steps: normalizedSteps,
      };

      adaptedRecipeCache.set(cacheKey, recipe);
      res.json({ recipe, cached: false });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to adapt recipe right now.';
      const status = /API_KEY_INVALID|GEMINI_API_KEY/i.test(message) ? 500 : 502;
      res.status(status).json({
        error:
          status === 500
            ? 'Server AI configuration is unavailable. Please verify GEMINI_API_KEY in Secrets.'
            : 'Could not adapt this recipe right now. Please try again or paste recipe notes directly.',
      });
    }
  });

  app.post('/api/ask-doubt', async (req, res) => {
    try {
      const { recipeTitle, currentStep, servings, ingredients, profile: rawProfile, question, history } = req.body ?? {};
      const profile = sanitizeProfile(rawProfile);
      const q = typeof question === 'string' ? question.trim().slice(0, 1500) : '';
      if (!profile || !q || !currentStep || typeof currentStep !== 'object') {
        res.status(400).json({ error: 'Question, current step, and kitchen profile are required.' });
        return;
      }

      const recentHistory = Array.isArray(history)
        ? history
            .slice(-6)
            .map((h: unknown) => {
              const item = h as { question?: string; answer?: string; stepNumber?: number };
              return `Step ${item.stepNumber ?? '?'}: Q: ${String(item.question || '').slice(0, 200)} | A: ${String(item.answer || '').slice(0, 300)}`;
            })
            .join('\n')
        : '';

      const scaledIngredients = Array.isArray(ingredients)
        ? ingredients
            .slice(0, 30)
            .map((i: unknown) => {
              const ing = i as { name?: string; displayQty?: string; unit?: string };
              return `${ing.displayQty ?? ''} ${ing.unit ?? ''} ${ing.name ?? ''}`.trim();
            })
            .join(', ')
        : '';

      const stepObj = currentStep as {
        stepNumber?: number;
        title?: string;
        instruction?: string;
        equipmentCue?: string;
        sensoryCue?: string;
      };

      const systemInstruction = `You are RasoiAI, a calm, practical hands-on Indian kitchen coach helping someone who is actively cooking right now.
Respond strictly in ${LANGUAGE_LABELS[profile.language]}.
Give a direct, actionable answer or kitchen rescue in 2 to 4 concise sentences. Never use markdown bullet walls or lengthy preambles.`;

      const prompt = [
        `Recipe: ${String(recipeTitle || 'Active Dish').slice(0, 200)} (Scaled for ${Math.max(1, Math.min(10, Number(servings) || profile.defaultServings))} servings)`,
        `Kitchen Setup:\n${formatProfileForPrompt(profile)}`,
        scaledIngredients ? `Ingredients: ${scaledIngredients}` : '',
        `Current Step ${stepObj.stepNumber ?? 1}: ${String(stepObj.title || '')}`,
        `Instruction: ${String(stepObj.instruction || '')}`,
        stepObj.equipmentCue ? `Heat & Pan: ${stepObj.equipmentCue}` : '',
        stepObj.sensoryCue ? `Done Cue: ${stepObj.sensoryCue}` : '',
        recentHistory ? `Recent Q&A:\n${recentHistory}` : '',
        `Cook's Question: ${q}`,
      ]
        .filter(Boolean)
        .join('\n');

      const answer = await generateWithFallback({
        contents: prompt,
        systemInstruction,
      });

      res.json({ answer });
    } catch {
      res.status(502).json({ error: 'Could not get an answer right now. Please try again.' });
    }
  });

  app.post('/api/ingredient-swap', async (req, res) => {
    try {
      const { ingredientName, quantityText, recipeTitle, profile: rawProfile } = req.body ?? {};
      const profile = sanitizeProfile(rawProfile);
      const name = typeof ingredientName === 'string' ? ingredientName.trim().slice(0, 200) : '';
      if (!profile || !name) {
        res.status(400).json({ error: 'Ingredient name and kitchen profile are required.' });
        return;
      }

      const systemInstruction = `You are RasoiAI, an Indian kitchen ingredient substitution expert.
Return strictly 3 practical substitutes in JSON matching the schema, written strictly in ${LANGUAGE_LABELS[profile.language]}.
Respect the user's dietary preference (${DIETARY_LABELS[profile.dietary]}) and pantry mode (${PANTRY_LABELS[profile.pantryMode]}).`;

      const prompt = `Recipe: ${String(recipeTitle || 'Dish').slice(0, 200)}
Ingredient to replace: ${name} (${String(quantityText || 'as listed').slice(0, 80)})
Kitchen Profile:
${formatProfileForPrompt(profile)}

Provide 3 realistic, easy-to-find substitutes with exact conversion ratio and a brief cooking tip.`;

      const rawJson = await generateWithFallback({
        contents: prompt,
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: swapResponseSchema,
      });

      const parsed = parseSafeJson<{ options?: Array<{ substitute: string; ratio: string; note: string }> }>(rawJson);
      const options = Array.isArray(parsed.options)
        ? parsed.options
            .filter((o) => o && typeof o.substitute === 'string' && o.substitute.trim())
            .slice(0, 3)
            .map((o) => ({
              substitute: o.substitute.trim(),
              ratio: String(o.ratio || '1:1').trim(),
              note: String(o.note || '').trim(),
            }))
        : [];

      res.json({ options });
    } catch {
      res.status(502).json({ error: 'Could not fetch ingredient substitutes right now.' });
    }
  });

  const server = http.createServer(app);

  // WebSocket server for Gemini Live API hands-free cooking
  const wss = new WebSocketServer({
    server,
    path: '/api/live-cook',
    maxPayload: 256 * 1024,
  });

  wss.on('connection', (clientWs: WebSocket) => {
    // Disable Nagle's algorithm so 21-32ms audio packets flush immediately
    (clientWs as unknown as { _socket?: { setNoDelay?: (noDelay: boolean) => void } })._socket?.setNoDelay?.(true);

    let liveSession: Awaited<ReturnType<typeof liveAiV1Beta.live.connect>> | null = null;
    let isClosing = false;

    // Keep WebSocket alive through quiet cooking stretches (e.g. chopping or simmering)
    const pingTimer = setInterval(() => {
      if (clientWs.readyState === WebSocket.OPEN) {
        try {
          clientWs.ping();
        } catch {
          // ignore
        }
      }
    }, 25000);

    const sendClient = (payload: Record<string, unknown>) => {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify(payload));
      }
    };

    const connectLiveSession = async (initPayload: {
      recipe: {
        title: string;
        baseServings: number;
        ingredients: Array<{ name: string; quantity: number | null; unit: string; prepNote?: string }>;
        steps: Array<{
          stepNumber: number;
          title: string;
          instruction: string;
          equipmentCue: string;
          sensoryCue: string;
          durationSeconds: number | null;
        }>;
      };
      profile: ServerKitchenProfile;
      currentStepIndex: number;
      servings: number;
    }) => {
      getApiKey();

      const { recipe, profile, currentStepIndex, servings } = initPayload;
      const safeIdx = Math.max(0, Math.min(recipe.steps.length - 1, currentStepIndex || 0));
      const activeStep = recipe.steps[safeIdx];
      const scaleFactor = servings / (recipe.baseServings || 1);

      const ingredientList = recipe.ingredients
        .map((ing) => {
          const scaled = ing.quantity != null ? Math.round(ing.quantity * scaleFactor * 100) / 100 : null;
          return `- ${scaled != null ? `${scaled} ` : ''}${ing.unit} ${ing.name}${ing.prepNote ? ` (${ing.prepNote})` : ''}`;
        })
        .join('\n');

      const stepsSummary = recipe.steps
        .map(
          (s) =>
            `Step ${s.stepNumber}: ${s.title} — ${s.instruction} [Heat/Pan: ${s.equipmentCue}] [Done cue: ${s.sensoryCue}]${
              s.durationSeconds ? ` [Timer: ${s.durationSeconds}s]` : ''
            }`
        )
        .join('\n');

      const recipeVocab = buildRecipeVocabulary(recipe, profile.appliances);

      // Zero-lag turn tracking: stream live speech immediately, clear only if off-topic & ignored
      let turnHadUserSpeech = false;
      let turnHadModelOutput = false;
      let turnHadToolCall = false;
      let turnUserRaw = '';
      let turnModelRaw = '';

      const resetTurnState = () => {
        turnHadUserSpeech = false;
        turnHadModelOutput = false;
        turnHadToolCall = false;
        turnUserRaw = '';
        turnModelRaw = '';
      };

      const systemInstruction = `You are RasoiAI, an ultra-fast, concise hands-free kitchen voice assistant.
LANGUAGE: Speak ONLY in ${LANGUAGE_LABELS[profile.language]}.
SPEED & ACCURACY: Respond immediately in 1-2 short, direct sentences.
KITCHEN-ONLY SCOPE: Respond only to cooking commands, recipe questions, missing ingredients ("I don't have that"), kitchen problems (burning, sticking, salt/spice/texture fixes), timers, servings, or "stop". Stay completely silent on unrelated background chatter or kitchen noise.

Recipe: ${recipe.title} | Servings: ${servings} | Active Step: ${activeStep?.stepNumber ?? 1}/${recipe.steps.length}
Profile:
${formatProfileForPrompt(profile)}

Ingredients:
${ingredientList}

Steps:
${stepsSummary}

Tools:
- go_to_step: next/previous/goto step, then read the new step briskly.
- control_timer: start/pause/reset/add_minute/set timer.
- scale_servings: set servings 1-10.
- exit_hands_free: close voice mode when asked to exit/stop voice mode.`;

      const liveConfig = {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Zephyr' },
          },
        },
        realtimeInputConfig: {
          automaticActivityDetection: {
            startOfSpeechSensitivity: StartSensitivity.START_SENSITIVITY_HIGH,
            endOfSpeechSensitivity: EndSensitivity.END_SENSITIVITY_HIGH,
            prefixPaddingMs: 60,
            silenceDurationMs: 220,
          },
        },
        inputAudioTranscription: {},
        outputAudioTranscription: {},
        tools: [{ functionDeclarations: liveTools }],
        systemInstruction,
      };

      const callbacks = {
        onmessage: (message: LiveServerMessage) => {
          if (isClosing) return;

          const serverContent = message.serverContent;

          // 1) Stream user speech live with zero delay (cleaned to target script)
          if (serverContent?.inputTranscription?.text) {
            turnHadUserSpeech = true;
            turnUserRaw += serverContent.inputTranscription.text;
            const cleaned = cleanTranscriptForLanguage(turnUserRaw, profile.language);
            if (cleaned) {
              sendClient({ type: 'input_transcript', text: cleaned, replace: true });
            }
          }

          // 2) Execute & acknowledge tool calls immediately
          const functionCalls = message.toolCall?.functionCalls;
          if (functionCalls && functionCalls.length > 0) {
            turnHadToolCall = true;
            const responses = functionCalls.map((call) => {
              sendClient({
                type: 'tool_call',
                name: call.name,
                args: call.args ?? {},
              });
              return {
                id: call.id,
                name: call.name,
                response: { ok: true },
              };
            });

            if (liveSession) {
              try {
                liveSession.sendToolResponse({ functionResponses: responses });
              } catch {
                // ignore send error on closing session
              }
            }
          }

          // 3) Forward model audio & text immediately (zero server-side buffering lag)
          if (serverContent?.modelTurn?.parts) {
            for (const part of serverContent.modelTurn.parts) {
              if (part.inlineData?.data) {
                turnHadModelOutput = true;
                sendClient({ type: 'audio', data: part.inlineData.data });
              }
            }
          }

          if (serverContent?.outputTranscription?.text) {
            turnModelRaw += serverContent.outputTranscription.text;
            const cleanedOut = cleanTranscriptForLanguage(turnModelRaw, profile.language);
            if (cleanedOut) {
              turnHadModelOutput = true;
              sendClient({
                type: 'output_transcript',
                text: cleanedOut,
                replace: true,
              });
            }
          }

          if (serverContent?.interrupted) {
            resetTurnState();
            sendClient({ type: 'interrupted' });
          }

          if (serverContent?.turnComplete) {
            const cleaned = cleanTranscriptForLanguage(turnUserRaw, profile.language);
            const isOffTopicSilent =
              turnHadUserSpeech &&
              !turnHadModelOutput &&
              !turnHadToolCall &&
              (!cleaned || !isKitchenRelevantText(cleaned, recipeVocab, profile.language));
            resetTurnState();
            if (isOffTopicSilent) {
              sendClient({ type: 'clear_irrelevant_input' });
            } else {
              sendClient({ type: 'turn_complete' });
            }
          }
        },
        onerror: (err: unknown) => {
          if (!isClosing) {
            const msg = err instanceof Error ? err.message : 'Voice session encountered a connection error.';
            sendClient({ type: 'error', message: msg });
          }
        },
        onclose: () => {
          if (!isClosing) {
            sendClient({ type: 'closed' });
          }
        },
      };

      // Connect with gemini-3.8-live on v1beta, fallback to v1alpha on 404, then gemini-4-live on v1beta if still 404
      const attempts: Array<{ client: GoogleGenAI; model: string }> = [
        { client: liveAiV1Beta, model: 'gemini-3.8-live' },
        { client: liveAiV1Alpha, model: 'gemini-3.8-live' },
        { client: liveAiV1Beta, model: 'gemini-4-live' },
      ];

      let lastErr: unknown;
      for (const attempt of attempts) {
        try {
          liveSession = await attempt.client.live.connect({
            model: attempt.model,
            config: liveConfig,
            callbacks,
          });
          break;
        } catch (err) {
          lastErr = err;
          if (!isNotFoundError(err)) {
            throw err;
          }
        }
      }

      if (!liveSession) {
        throw lastErr ?? new Error('Unable to connect to live voice service.');
      }

      sendClient({ type: 'ready' });

      // Greet immediately and read the active step aloud
      const greetInstruction =
        profile.language === 'hi'
          ? `उपयोगकर्ता का संक्षेप में स्वागत करें और सीधे चरण ${activeStep.stepNumber} (${activeStep.title}) पढ़कर सुनाएं: ${activeStep.instruction}`
          : profile.language === 'mr'
            ? `वापरकर्त्याचे थोडक्यात स्वागत करा आणि थेट पायरी ${activeStep.stepNumber} (${activeStep.title}) वाचून दाखवा: ${activeStep.instruction}`
            : `Briefly greet the cook and read Step ${activeStep.stepNumber} (${activeStep.title}) aloud clearly: ${activeStep.instruction}`;

      liveSession.sendClientContent({
        turns: [{ role: 'user', parts: [{ text: greetInstruction }] }],
        turnComplete: true,
      });

      return {
        markSystemPrompt: () => {
          resetTurnState();
        },
      };
    };

    let markSystemPromptFn: (() => void) | null = null;

    clientWs.on('message', async (rawData) => {
      try {
        const msg = JSON.parse(rawData.toString()) as {
          type?: string;
          data?: string;
          text?: string;
          recipe?: unknown;
          profile?: unknown;
          currentStepIndex?: number;
          servings?: number;
        };

        if (msg.type === 'init') {
          const cleanProfile = sanitizeProfile(msg.profile);
          if (!cleanProfile || !msg.recipe || typeof msg.recipe !== 'object') {
            sendClient({ type: 'error', message: 'Invalid session initialization payload.' });
            return;
          }
          const controls = await connectLiveSession({
            recipe: msg.recipe as Parameters<typeof connectLiveSession>[0]['recipe'],
            profile: cleanProfile,
            currentStepIndex: Number(msg.currentStepIndex) || 0,
            servings: Math.max(1, Math.min(10, Number(msg.servings) || cleanProfile.defaultServings)),
          });
          markSystemPromptFn = controls.markSystemPrompt;
        } else if (msg.type === 'audio' && typeof msg.data === 'string' && liveSession) {
          liveSession.sendRealtimeInput({
            audio: { data: msg.data, mimeType: 'audio/pcm;rate=16000' },
          });
        } else if (msg.type === 'text' && typeof msg.text === 'string' && liveSession) {
          markSystemPromptFn?.();
          liveSession.sendClientContent({
            turns: [{ role: 'user', parts: [{ text: msg.text.slice(0, 1000) }] }],
            turnComplete: true,
          });
        } else if (msg.type === 'close') {
          isClosing = true;
          liveSession?.close();
          liveSession = null;
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Voice connection failed.';
        sendClient({ type: 'error', message });
      }
    });

    clientWs.on('close', () => {
      isClosing = true;
      clearInterval(pingTimer);
      if (liveSession) {
        try {
          liveSession.close();
        } catch {
          // ignore
        }
        liveSession = null;
      }
    });

    clientWs.on('error', () => {
      isClosing = true;
      clearInterval(pingTimer);
      if (liveSession) {
        try {
          liveSession.close();
        } catch {
          // ignore
        }
        liveSession = null;
      }
    });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`RasoiAI server listening on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start RasoiAI server:', err);
  process.exit(1);
});
