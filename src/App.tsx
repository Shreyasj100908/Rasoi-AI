import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { TRANSLATIONS } from './i18n/translations';
import {
  DEFAULT_KITCHEN_PROFILE,
  KITCHEN_PRESETS,
  type AdaptedRecipe,
  type ApplianceId,
  type DietaryPreference,
  type KitchenProfile,
  type LanguageCode,
  type PantryMode,
  type PresetId,
  type SpiceLevel,
} from './types';
import { SplashScreen } from './components/SplashScreen';
import { TopNav } from './components/TopNav';
import { HeroExtractor } from './components/HeroExtractor';
import { RecipeWorkspace } from './components/RecipeWorkspace';
import { KitchenProfilePanel } from './components/KitchenProfilePanel';
import { HowItWorksAndSaved } from './components/HowItWorksAndSaved';
import { CookModeOverlay } from './components/CookModeOverlay';

const PROFILE_STORAGE_KEY = 'rasoiai_kitchen_profile_v1';
const SAVED_STORAGE_KEY = 'rasoiai_saved_recipes_v1';

function loadProfile(): KitchenProfile {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return DEFAULT_KITCHEN_PROFILE;
    const parsed = JSON.parse(raw) as Partial<KitchenProfile>;
    return {
      ...DEFAULT_KITCHEN_PROFILE,
      ...parsed,
      appliances:
        Array.isArray(parsed.appliances) && parsed.appliances.length > 0
          ? parsed.appliances
          : DEFAULT_KITCHEN_PROFILE.appliances,
    };
  } catch {
    return DEFAULT_KITCHEN_PROFILE;
  }
}

function loadSavedRecipes(): AdaptedRecipe[] {
  try {
    const raw = localStorage.getItem(SAVED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AdaptedRecipe[]) : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [profile, setProfile] = useState<KitchenProfile>(loadProfile);
  const [savedRecipes, setSavedRecipes] = useState<AdaptedRecipe[]>(loadSavedRecipes);

  const [inputMode, setInputMode] = useState<'youtube' | 'notes'>('youtube');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [manualNotes, setManualNotes] = useState('');
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);

  const [activeRecipe, setActiveRecipe] = useState<AdaptedRecipe | null>(null);
  const [lastSource, setLastSource] = useState<{ mode: 'youtube' | 'notes'; value: string } | null>(
    null
  );
  const [servings, setServings] = useState(profile.defaultServings);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);
  const [checkedIngredients, setCheckedIngredients] = useState<string[]>([]);
  const [voiceModeOpen, setVoiceModeOpen] = useState(false);

  const urlInputRef = useRef<HTMLInputElement | null>(null);

  const t = TRANSLATIONS[profile.language];

  // Persist profile automatically in localStorage
  useEffect(() => {
    try {
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // ignore quota errors
    }
  }, [profile]);

  // Persist saved recipes automatically in localStorage
  useEffect(() => {
    try {
      localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(savedRecipes));
    } catch {
      // ignore quota errors
    }
  }, [savedRecipes]);

  const scrollToWorkspace = () => {
    const el = document.getElementById('workspace');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const focusUrlInput = useCallback(() => {
    setInputMode('youtube');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    window.setTimeout(() => {
      urlInputRef.current?.focus();
    }, 280);
  }, []);

  const handleNavAdaptAction = () => {
    if (activeRecipe) {
      scrollToWorkspace();
    } else {
      focusUrlInput();
    }
  };

  const extractRecipe = async (
    overrideSource?: { mode: 'youtube' | 'notes'; value: string },
    overrideProfile?: KitchenProfile
  ) => {
    const mode = overrideSource?.mode ?? inputMode;
    const value = (overrideSource?.value ?? (mode === 'youtube' ? youtubeUrl : manualNotes)).trim();
    const effectiveProfile = overrideProfile ?? profile;

    if (!value) return;

    setIsExtracting(true);
    setExtractError(null);
    scrollToWorkspace();

    try {
      const res = await fetch('/api/extract-recipe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          mode === 'youtube'
            ? { youtubeUrl: value, profile: effectiveProfile }
            : { manualText: value, profile: effectiveProfile }
        ),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Unable to adapt recipe.');
      }

      const recipe = data.recipe as AdaptedRecipe;
      setActiveRecipe(recipe);
      setLastSource({ mode, value });
      setServings(recipe.baseServings || effectiveProfile.defaultServings);
      setCurrentStepIndex(0);
      setCompletedSteps([]);
      setCheckedIngredients([]);
    } catch (err) {
      setExtractError(err instanceof Error ? err.message : 'Unable to adapt recipe right now.');
    } finally {
      setIsExtracting(false);
    }
  };

  const handlePresetSelect = (preset: Exclude<PresetId, 'custom'>) => {
    setProfile((prev) => ({
      ...prev,
      preset,
      appliances: [...KITCHEN_PRESETS[preset].appliances],
    }));
  };

  const handleToggleAppliance = (applianceId: ApplianceId) => {
    setProfile((prev) => {
      const exists = prev.appliances.includes(applianceId);
      if (exists && prev.appliances.length <= 1) {
        return prev; // Always keep at least one appliance active
      }
      const nextAppliances = exists
        ? prev.appliances.filter((a) => a !== applianceId)
        : [...prev.appliances, applianceId];

      // Check if matches any preset
      let matchedPreset: PresetId = 'custom';
      for (const [key, value] of Object.entries(KITCHEN_PRESETS)) {
        const sortedPreset = [...value.appliances].sort().join(',');
        const sortedNext = [...nextAppliances].sort().join(',');
        if (sortedPreset === sortedNext) {
          matchedPreset = key as Exclude<PresetId, 'custom'>;
          break;
        }
      }

      return {
        ...prev,
        preset: matchedPreset,
        appliances: nextAppliances,
      };
    });
  };

  const handleLanguageChange = (language: LanguageCode) => {
    setProfile((prev) => ({ ...prev, language }));
  };

  const handleSpiceChange = (spiceLevel: SpiceLevel) => {
    setProfile((prev) => ({ ...prev, spiceLevel }));
  };

  const handleDietaryChange = (dietary: DietaryPreference) => {
    setProfile((prev) => ({ ...prev, dietary }));
  };

  const handleDefaultServingsChange = (defaultServings: number) => {
    setProfile((prev) => ({ ...prev, defaultServings }));
    if (!activeRecipe) {
      setServings(defaultServings);
    }
  };

  const handlePantryChange = (pantryMode: PantryMode) => {
    setProfile((prev) => ({ ...prev, pantryMode }));
  };

  const handleReadaptRecipe = () => {
    if (!activeRecipe) return;
    if (lastSource) {
      extractRecipe(lastSource, profile);
    } else if (activeRecipe.sourceType === 'youtube' && activeRecipe.sourceUrl) {
      extractRecipe({ mode: 'youtube', value: activeRecipe.sourceUrl }, profile);
    } else {
      const fallbackNotes = [
        activeRecipe.title,
        activeRecipe.summary,
        ...activeRecipe.ingredients.map((i) => `${i.quantity ?? ''} ${i.unit} ${i.name}`),
        ...activeRecipe.steps.map((s) => `${s.stepNumber}. ${s.title}: ${s.instruction}`),
      ].join('\n');
      extractRecipe({ mode: 'notes', value: fallbackNotes }, profile);
    }
  };

  const isRecipeSaved = activeRecipe
    ? savedRecipes.some((r) => r.id === activeRecipe.id)
    : false;

  const handleToggleSave = () => {
    if (!activeRecipe) return;
    setSavedRecipes((prev) => {
      const exists = prev.some((r) => r.id === activeRecipe.id);
      if (exists) {
        return prev.filter((r) => r.id !== activeRecipe.id);
      }
      return [activeRecipe, ...prev];
    });
  };

  const handleOpenSavedRecipe = (recipe: AdaptedRecipe) => {
    setActiveRecipe(recipe);
    setServings(recipe.baseServings || profile.defaultServings);
    setCurrentStepIndex(0);
    setCompletedSteps([]);
    setCheckedIngredients([]);
    if (recipe.sourceType === 'youtube' && recipe.sourceUrl) {
      setLastSource({ mode: 'youtube', value: recipe.sourceUrl });
    } else {
      setLastSource(null);
    }
    scrollToWorkspace();
  };

  const handleDeleteSavedRecipe = (recipeId: string) => {
    setSavedRecipes((prev) => prev.filter((r) => r.id !== recipeId));
  };

  const handleApplyIngredientSwap = (ingredientId: string, substitute: string, ratioNote: string) => {
    setActiveRecipe((prev) => {
      if (!prev) return prev;
      const target = prev.ingredients.find((i) => i.id === ingredientId);
      if (!target) return prev;

      const updatedIngredients = prev.ingredients.map((ing) =>
        ing.id === ingredientId
          ? {
              ...ing,
              originalName: ing.originalName || ing.name,
              name: substitute,
              prepNote: ratioNote || ing.prepNote,
            }
          : ing
      );

      const updatedAdaptations = [
        {
          from: target.originalName || target.name,
          to: substitute,
          type: 'ingredient' as const,
          reason: ratioNote,
        },
        ...prev.adaptations,
      ];

      const updated: AdaptedRecipe = {
        ...prev,
        ingredients: updatedIngredients,
        adaptations: updatedAdaptations,
      };

      // Also sync if this recipe is saved
      setSavedRecipes((saved) =>
        saved.map((item) => (item.id === updated.id ? updated : item))
      );

      return updated;
    });
  };

  return (
    <div className="min-h-screen bg-[#0B0B0D] text-[#F4F2EE] flex flex-col">
      <AnimatePresence>
        {showSplash && <SplashScreen t={t} onEnter={() => setShowSplash(false)} />}
      </AnimatePresence>

      <TopNav t={t} onAdaptAction={handleNavAdaptAction} />

      <main className="flex-1">
        <HeroExtractor
          t={t}
          profile={profile}
          inputMode={inputMode}
          onInputModeChange={setInputMode}
          youtubeUrl={youtubeUrl}
          onYoutubeUrlChange={setYoutubeUrl}
          manualNotes={manualNotes}
          onManualNotesChange={setManualNotes}
          isLoading={isExtracting}
          error={extractError}
          onSubmit={() => extractRecipe()}
          onLanguageChange={handleLanguageChange}
          onPresetSelect={handlePresetSelect}
          urlInputRef={urlInputRef}
        />

        <RecipeWorkspace
          t={t}
          recipe={activeRecipe}
          profile={profile}
          isLoading={isExtracting}
          servings={servings}
          onServingsChange={setServings}
          currentStepIndex={currentStepIndex}
          onStepChange={setCurrentStepIndex}
          completedSteps={completedSteps}
          onToggleStepComplete={(stepNum) =>
            setCompletedSteps((prev) =>
              prev.includes(stepNum) ? prev.filter((n) => n !== stepNum) : [...prev, stepNum]
            )
          }
          checkedIngredients={checkedIngredients}
          onToggleIngredient={(id) =>
            setCheckedIngredients((prev) =>
              prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
            )
          }
          isSaved={isRecipeSaved}
          onToggleSave={handleToggleSave}
          onLaunchVoiceMode={() => setVoiceModeOpen(true)}
          onApplyIngredientSwap={handleApplyIngredientSwap}
          onFocusUrlInput={focusUrlInput}
          voiceModeOpen={voiceModeOpen}
        />

        <KitchenProfilePanel
          t={t}
          profile={profile}
          hasActiveRecipe={Boolean(activeRecipe)}
          isAdapting={isExtracting}
          onPresetSelect={handlePresetSelect}
          onToggleAppliance={handleToggleAppliance}
          onLanguageChange={handleLanguageChange}
          onSpiceChange={handleSpiceChange}
          onDietaryChange={handleDietaryChange}
          onServingsChange={handleDefaultServingsChange}
          onPantryChange={handlePantryChange}
          onReadaptRecipe={handleReadaptRecipe}
        />

        <HowItWorksAndSaved
          t={t}
          savedRecipes={savedRecipes}
          activeRecipeId={activeRecipe?.id ?? null}
          onOpenRecipe={handleOpenSavedRecipe}
          onDeleteRecipe={handleDeleteSavedRecipe}
        />
      </main>

      {/* Single-Row Footer */}
      <footer className="bg-[#0B0B0D] border-t border-white/[0.08]">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6 py-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-baseline gap-2 sm:gap-4">
            <a
              href="#top"
              className="font-display text-lg font-semibold tracking-tight text-[#F4F2EE] whitespace-nowrap shrink-0"
            >
              Rasoi<span className="text-[#F59E0B]">AI</span>
            </a>
            <p className="text-xs sm:text-sm text-[#78756F]">{t.footer.tagline}</p>
          </div>

          <nav aria-label="Footer" className="flex flex-wrap items-center gap-5 text-xs sm:text-sm text-[#A19E98]">
            <a href="#workspace" className="hover:text-[#F4F2EE] transition-colors whitespace-nowrap">
              {t.nav.workspace}
            </a>
            <a href="#profile" className="hover:text-[#F4F2EE] transition-colors whitespace-nowrap">
              {t.nav.profile}
            </a>
            <a href="#saved" className="hover:text-[#F4F2EE] transition-colors whitespace-nowrap">
              {t.nav.saved}
            </a>
            <a href="#how-it-works" className="hover:text-[#F4F2EE] transition-colors whitespace-nowrap">
              {t.nav.howItWorks}
            </a>
          </nav>
        </div>
      </footer>

      {voiceModeOpen && activeRecipe && (
        <CookModeOverlay
          t={t}
          recipe={activeRecipe}
          profile={profile}
          servings={servings}
          currentStepIndex={currentStepIndex}
          onStepChange={setCurrentStepIndex}
          onServingsChange={setServings}
          onClose={() => setVoiceModeOpen(false)}
        />
      )}
    </div>
  );
}
