export type LanguageCode = 'en' | 'hi' | 'mr';

export type PresetId = 'hostel-induction' | 'bachelor-studio' | 'full-home' | 'custom';

export type ApplianceId =
  | 'induction'
  | 'gas-stove'
  | 'kettle'
  | 'pressure-cooker'
  | 'kadhai'
  | 'microwave'
  | 'mixer'
  | 'oven';

export type SpiceLevel = 'mild' | 'medium' | 'desi-spicy' | 'extra-hot';

export type DietaryPreference =
  | 'none'
  | 'vegetarian'
  | 'eggetarian'
  | 'vegan'
  | 'jain'
  | 'high-protein'
  | 'gluten-free';

export type PantryMode = 'indian-swaps' | 'budget-hostel' | 'original';

export interface KitchenProfile {
  language: LanguageCode;
  preset: PresetId;
  appliances: ApplianceId[];
  spiceLevel: SpiceLevel;
  dietary: DietaryPreference;
  pantryMode: PantryMode;
  defaultServings: number;
}

export interface RecipeAdaptation {
  from: string;
  to: string;
  type: 'ingredient' | 'appliance' | 'dietary' | 'spice';
  reason: string;
}

export interface RecipeIngredient {
  id: string;
  name: string;
  quantity: number | null;
  unit: string;
  prepNote?: string;
  originalName?: string;
}

export interface RecipeStep {
  stepNumber: number;
  title: string;
  instruction: string;
  originalInstruction?: string;
  equipmentCue: string;
  sensoryCue: string;
  durationSeconds: number | null;
  quickDoubts: string[];
}

export interface AdaptedRecipe {
  id: string;
  sourceType: 'youtube' | 'notes';
  sourceUrl?: string;
  videoId?: string;
  createdAt: number;
  language: LanguageCode;
  title: string;
  creator: string;
  baseServings: number;
  totalMinutes: number;
  difficulty: string;
  summary: string;
  adaptations: RecipeAdaptation[];
  ingredients: RecipeIngredient[];
  steps: RecipeStep[];
}

export interface DoubtMessage {
  id: string;
  stepNumber: number;
  question: string;
  answer: string;
  timestamp: string;
}

export interface SwapOption {
  substitute: string;
  ratio: string;
  note: string;
}

export const DEFAULT_KITCHEN_PROFILE: KitchenProfile = {
  language: 'en',
  preset: 'hostel-induction',
  appliances: ['induction', 'kettle', 'kadhai'],
  spiceLevel: 'medium',
  dietary: 'vegetarian',
  pantryMode: 'indian-swaps',
  defaultServings: 2,
};

export const KITCHEN_PRESETS: Record<
  Exclude<PresetId, 'custom'>,
  { appliances: ApplianceId[] }
> = {
  'hostel-induction': {
    appliances: ['induction', 'kettle', 'kadhai'],
  },
  'bachelor-studio': {
    appliances: ['induction', 'gas-stove', 'kadhai', 'pressure-cooker', 'microwave'],
  },
  'full-home': {
    appliances: ['gas-stove', 'pressure-cooker', 'kadhai', 'microwave', 'mixer', 'oven'],
  },
};

export const ALL_APPLIANCES: ApplianceId[] = [
  'induction',
  'gas-stove',
  'kettle',
  'pressure-cooker',
  'kadhai',
  'microwave',
  'mixer',
  'oven',
];

export const ALL_SPICE_LEVELS: SpiceLevel[] = ['mild', 'medium', 'desi-spicy', 'extra-hot'];

export const ALL_DIETARY_PREFERENCES: DietaryPreference[] = [
  'none',
  'vegetarian',
  'eggetarian',
  'vegan',
  'jain',
  'high-protein',
  'gluten-free',
];

export const ALL_PANTRY_MODES: PantryMode[] = ['indian-swaps', 'budget-hostel', 'original'];

export const DEFAULT_SERVING_OPTIONS = [1, 2, 3, 4, 6];
