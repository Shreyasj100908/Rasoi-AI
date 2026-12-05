import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Check,
  ExternalLink,
  Loader2,
  Mic,
  Minus,
  Plus,
  RefreshCw,
  Send,
} from 'lucide-react';
import type { Translations } from '../i18n/translations';
import type {
  AdaptedRecipe,
  DoubtMessage,
  KitchenProfile,
  SwapOption,
} from '../types';
import { formatQuantity, isSafeYouTubeUrl } from '../utils/format';
import { StepTimer } from './StepTimer';

interface RecipeWorkspaceProps {
  t: Translations;
  recipe: AdaptedRecipe | null;
  profile: KitchenProfile;
  isLoading: boolean;
  servings: number;
  onServingsChange: (next: number) => void;
  currentStepIndex: number;
  onStepChange: (index: number) => void;
  completedSteps: number[];
  onToggleStepComplete: (stepNumber: number) => void;
  checkedIngredients: string[];
  onToggleIngredient: (ingredientId: string) => void;
  isSaved: boolean;
  onToggleSave: () => void;
  onLaunchVoiceMode: () => void;
  onApplyIngredientSwap: (ingredientId: string, substitute: string, note: string) => void;
  onFocusUrlInput: () => void;
  voiceModeOpen: boolean;
}

export function RecipeWorkspace({
  t,
  recipe,
  profile,
  isLoading,
  servings,
  onServingsChange,
  currentStepIndex,
  onStepChange,
  completedSteps,
  onToggleStepComplete,
  checkedIngredients,
  onToggleIngredient,
  isSaved,
  onToggleSave,
  onLaunchVoiceMode,
  onApplyIngredientSwap,
  onFocusUrlInput,
  voiceModeOpen,
}: RecipeWorkspaceProps) {
  const [leftTab, setLeftTab] = useState<'ingredients' | 'swaps'>('ingredients');
  const [showOriginal, setShowOriginal] = useState(false);

  // Ingredient swap state
  const [swapIngredientId, setSwapIngredientId] = useState<string | null>(null);
  const [swapLoading, setSwapLoading] = useState(false);
  const [swapOptions, setSwapOptions] = useState<SwapOption[]>([]);
  const [swapError, setSwapError] = useState<string | null>(null);

  // Ask-a-doubt state
  const [doubtInput, setDoubtInput] = useState('');
  const [doubtLoading, setDoubtLoading] = useState(false);
  const [doubtError, setDoubtError] = useState<string | null>(null);
  const [doubts, setDoubts] = useState<DoubtMessage[]>([]);

  // Reset per-recipe local UI states when active recipe changes
  useEffect(() => {
    setLeftTab('ingredients');
    setShowOriginal(false);
    setSwapIngredientId(null);
    setSwapOptions([]);
    setSwapError(null);
    setDoubts([]);
    setDoubtInput('');
    setDoubtError(null);
  }, [recipe?.id]);

  // Reset compare original toggle when switching step
  useEffect(() => {
    setShowOriginal(false);
  }, [currentStepIndex]);

  // Keyboard Left/Right arrow step navigation
  useEffect(() => {
    if (!recipe || voiceModeOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'ArrowRight' && currentStepIndex < recipe.steps.length - 1) {
        onStepChange(currentStepIndex + 1);
      } else if (e.key === 'ArrowLeft' && currentStepIndex > 0) {
        onStepChange(currentStepIndex - 1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [recipe, currentStepIndex, onStepChange, voiceModeOpen]);

  const handleRequestSwap = async (ingredientId: string, name: string, quantityText: string) => {
    if (!recipe) return;
    if (swapIngredientId === ingredientId) {
      setSwapIngredientId(null);
      return;
    }

    setSwapIngredientId(ingredientId);
    setSwapLoading(true);
    setSwapOptions([]);
    setSwapError(null);

    try {
      const res = await fetch('/api/ingredient-swap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ingredientName: name,
          quantityText,
          recipeTitle: recipe.title,
          profile,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not find substitutes.');
      }
      setSwapOptions(Array.isArray(data.options) ? data.options : []);
    } catch (err) {
      setSwapError(err instanceof Error ? err.message : 'Could not fetch substitutes.');
    } finally {
      setSwapLoading(false);
    }
  };

  const askQuestion = async (questionText: string) => {
    if (!recipe) return;
    const trimmed = questionText.trim();
    if (!trimmed || doubtLoading) return;

    const activeStep = recipe.steps[currentStepIndex];
    if (!activeStep) return;

    setDoubtLoading(true);
    setDoubtError(null);
    setDoubtInput('');

    const scaleFactor = servings / (recipe.baseServings || 1);

    try {
      const res = await fetch('/api/ask-doubt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipeTitle: recipe.title,
          currentStep: activeStep,
          servings,
          ingredients: recipe.ingredients.map((ing) => ({
            name: ing.name,
            displayQty: formatQuantity(ing.quantity, scaleFactor),
            unit: ing.unit,
          })),
          profile,
          question: trimmed,
          history: doubts.slice(-6),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Unable to answer right now.');
      }

      const now = new Date();
      const timestamp = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

      setDoubts((prev) => [
        ...prev,
        {
          id: `dbt-${Date.now()}`,
          stepNumber: activeStep.stepNumber,
          question: trimmed,
          answer: String(data.answer || '').trim(),
          timestamp,
        },
      ]);
    } catch (err) {
      setDoubtError(err instanceof Error ? err.message : 'Unable to answer right now.');
    } finally {
      setDoubtLoading(false);
    }
  };

  const handleDoubtSubmit = (e: FormEvent) => {
    e.preventDefault();
    askQuestion(doubtInput);
  };

  // Loading state
  if (isLoading) {
    return (
      <section id="workspace" className="bg-[#0B0B0D] py-16 sm:py-20">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6 space-y-6">
          <div className="rounded-xl border border-[#F59E0B]/35 bg-[#F59E0B]/10 px-5 py-4 flex items-center gap-3 text-sm text-[#F4F2EE]">
            <Loader2 className="w-4 h-4 text-[#F59E0B] animate-spin shrink-0" />
            <span>{t.workspace.loadingBanner}</span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {[0, 1, 2].map((col) => (
              <div
                key={col}
                className="lg:col-span-4 rounded-xl border border-white/[0.08] bg-[#141519] p-6 space-y-4 animate-pulse"
              >
                <div className="h-5 w-1/2 rounded bg-white/[0.08]" />
                <div className="space-y-2.5 pt-2">
                  <div className="h-4 w-full rounded bg-white/[0.06]" />
                  <div className="h-4 w-5/6 rounded bg-white/[0.06]" />
                  <div className="h-4 w-4/6 rounded bg-white/[0.06]" />
                </div>
                <div className="h-24 w-full rounded-lg bg-white/[0.05] mt-4" />
                <div className="space-y-2 pt-2">
                  <div className="h-4 w-full rounded bg-white/[0.06]" />
                  <div className="h-4 w-3/4 rounded bg-white/[0.06]" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  // Empty state
  if (!recipe) {
    return (
      <section id="workspace" className="bg-[#0B0B0D] py-16 sm:py-20">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <div className="max-w-2xl mx-auto rounded-xl border border-white/[0.08] bg-[#141519] p-8 sm:p-12 text-center space-y-5">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#F4F2EE]">
              {t.workspace.emptyTitle}
            </h2>
            <p className="text-sm sm:text-[15px] leading-relaxed text-[#A19E98]">
              {t.workspace.emptyDesc}
            </p>
            <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onFocusUrlInput}
                className="inline-flex items-center justify-center h-11 px-5 rounded-lg bg-[#F59E0B] hover:bg-[#FBBF24] text-[#0B0B0D] text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                {t.workspace.pasteLinkBtn}
              </button>
              <a
                href="#profile"
                className="inline-flex items-center justify-center h-11 px-5 rounded-lg border border-white/[0.12] bg-[#0B0B0D] hover:bg-[#181A20] text-[#F4F2EE] text-sm font-medium transition-colors whitespace-nowrap"
              >
                {t.workspace.configureSetupLink}
              </a>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const activeStep = recipe.steps[currentStepIndex] ?? recipe.steps[0];
  const scaleFactor = servings / (recipe.baseServings || 1);
  const progressPercent =
    recipe.steps.length > 0 ? ((currentStepIndex + 1) / recipe.steps.length) * 100 : 0;
  const safeExternalUrl = isSafeYouTubeUrl(recipe.sourceUrl) ? recipe.sourceUrl : null;

  return (
    <section id="workspace" className="bg-[#0B0B0D] py-14 sm:py-16">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 space-y-6">
        {/* Recipe Header Strip */}
        <div className="rounded-xl border border-white/[0.08] bg-[#141519] p-5 sm:p-6 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
            <div className="space-y-2.5 max-w-3xl">
              {/* Unboxed text metadata */}
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#A19E98]">
                <span className="font-medium text-[#F4F2EE]">{recipe.creator}</span>
                <span className="text-[#78756F]" aria-hidden="true">·</span>
                <span className="font-mono-tabular">
                  {recipe.totalMinutes} {t.workspace.minSuffix}
                </span>
                <span className="text-[#78756F]" aria-hidden="true">·</span>
                <span>{recipe.difficulty}</span>
                {safeExternalUrl && (
                  <>
                    <span className="text-[#78756F]" aria-hidden="true">·</span>
                    <a
                      href={safeExternalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#F59E0B] hover:text-[#FBBF24] underline-offset-4 hover:underline"
                    >
                      <span>{t.workspace.sourceVideo}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </>
                )}
              </div>

              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#F4F2EE] leading-tight">
                {recipe.title}
              </h2>

              <p className="text-sm sm:text-[15px] leading-relaxed text-[#A19E98]">
                {recipe.summary}
              </p>
            </div>

            {/* Action Cluster: Serving Stepper, Save Toggle, Hands-Free Voice Launch */}
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {/* Serving scaler stepper (1-10) */}
              <div className="inline-flex items-center h-11 rounded-lg border border-white/[0.1] bg-[#0B0B0D] px-1.5 gap-2">
                <span className="pl-2 text-xs text-[#78756F]">{t.workspace.servingsLabel}</span>
                <button
                  type="button"
                  onClick={() => onServingsChange(Math.max(1, servings - 1))}
                  disabled={servings <= 1}
                  aria-label="Decrease servings"
                  className="inline-flex items-center justify-center w-8 h-8 rounded-md hover:bg-[#181A20] text-[#F4F2EE] disabled:opacity-35 cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="font-mono-tabular text-sm font-semibold text-[#F4F2EE] min-w-[1.5rem] text-center">
                  {servings}
                </span>
                <button
                  type="button"
                  onClick={() => onServingsChange(Math.min(10, servings + 1))}
                  disabled={servings >= 10}
                  aria-label="Increase servings"
                  className="inline-flex items-center justify-center w-8 h-8 rounded-md hover:bg-[#181A20] text-[#F4F2EE] disabled:opacity-35 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={onToggleSave}
                className={`inline-flex items-center justify-center gap-2 h-11 px-4 rounded-lg border text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isSaved
                    ? 'border-[#F59E0B]/45 bg-[#181A20] text-[#F59E0B]'
                    : 'border-white/[0.1] bg-[#0B0B0D] hover:bg-[#181A20] text-[#F4F2EE]'
                }`}
              >
                {isSaved ? (
                  <>
                    <BookmarkCheck className="w-4 h-4" />
                    <span>{t.workspace.savedRecipe}</span>
                  </>
                ) : (
                  <>
                    <Bookmark className="w-4 h-4" />
                    <span>{t.workspace.saveRecipe}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onLaunchVoiceMode}
                className="inline-flex items-center justify-center gap-2 h-11 px-4 rounded-lg bg-[#F59E0B] hover:bg-[#FBBF24] text-[#0B0B0D] text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Mic className="w-4 h-4" />
                <span>{t.workspace.handsFreeBtn}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Main 3-Column Studio (4/4/4 grid) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Column 1: Ingredients & Swaps Made */}
          <div className="lg:col-span-4 rounded-xl border border-white/[0.08] bg-[#141519] overflow-hidden flex flex-col">
            {/* Segmented Tab Bar */}
            <div className="p-4 border-b border-white/[0.08] flex items-center justify-between gap-2">
              <div className="inline-flex items-center p-1 rounded-lg bg-[#0B0B0D] border border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setLeftTab('ingredients')}
                  className={`h-8 px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    leftTab === 'ingredients'
                      ? 'bg-[#181A20] text-[#F4F2EE]'
                      : 'text-[#A19E98] hover:text-[#F4F2EE]'
                  }`}
                >
                  {t.workspace.ingredientsTab}{' '}
                  <span className="font-mono-tabular text-[#78756F]">
                    ({recipe.ingredients.length})
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setLeftTab('swaps')}
                  className={`h-8 px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    leftTab === 'swaps'
                      ? 'bg-[#181A20] text-[#F4F2EE]'
                      : 'text-[#A19E98] hover:text-[#F4F2EE]'
                  }`}
                >
                  {t.workspace.swapsTab}{' '}
                  <span className="font-mono-tabular text-[#78756F]">
                    ({recipe.adaptations.length})
                  </span>
                </button>
              </div>

              {leftTab === 'ingredients' && (
                <span className="font-mono-tabular text-xs text-[#A19E98] whitespace-nowrap">
                  {t.workspace.readyCount(checkedIngredients.length, recipe.ingredients.length)}
                </span>
              )}
            </div>

            {leftTab === 'ingredients' ? (
              <ul className="divide-y divide-white/[0.06] max-h-[640px] overflow-y-auto">
                {recipe.ingredients.map((ing) => {
                  const isChecked = checkedIngredients.includes(ing.id);
                  const qtyStr = formatQuantity(ing.quantity, scaleFactor);
                  const qtyUnit = [qtyStr, ing.unit].filter(Boolean).join(' ');
                  const isSwapOpen = swapIngredientId === ing.id;

                  return (
                    <li key={ing.id} className="p-4 space-y-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <label className="flex items-start gap-3 cursor-pointer flex-1 min-w-0">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => onToggleIngredient(ing.id)}
                            className="mt-1 w-4 h-4 rounded border-white/25 bg-[#0B0B0D] accent-[#F59E0B] cursor-pointer shrink-0"
                          />
                          <div className="min-w-0 space-y-0.5">
                            <div
                              className={`text-sm leading-snug ${
                                isChecked
                                  ? 'line-through text-[#78756F]'
                                  : 'text-[#F4F2EE]'
                              }`}
                            >
                              {qtyUnit && (
                                <span className="font-mono-tabular font-medium text-[#FBBF24] mr-1.5">
                                  {qtyUnit}
                                </span>
                              )}
                              <span className="font-medium">{ing.name}</span>
                            </div>

                            {ing.prepNote && (
                              <p className="text-xs text-[#A19E98]">{ing.prepNote}</p>
                            )}

                            {ing.originalName && (
                              <p className="text-xs text-[#78756F]">
                                {t.workspace.swappedFrom}{' '}
                                <span className="text-[#A19E98]">{ing.originalName}</span>
                              </p>
                            )}
                          </div>
                        </label>

                        <button
                          type="button"
                          onClick={() => handleRequestSwap(ing.id, ing.name, qtyUnit)}
                          className="h-8 px-2.5 rounded-md border border-white/[0.08] bg-[#0B0B0D] hover:border-[#F59E0B]/50 text-xs font-medium text-[#A19E98] hover:text-[#F4F2EE] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {isSwapOpen ? t.workspace.cancelSwap : t.workspace.swapBtn}
                        </button>
                      </div>

                      {isSwapOpen && (
                        <div className="ml-7 rounded-lg bg-[#0F1013] border border-white/[0.08] p-3 space-y-2.5">
                          {swapLoading ? (
                            <div className="flex items-center gap-2 text-xs text-[#A19E98] py-1">
                              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#F59E0B]" />
                              <span>{t.workspace.findingSwaps}</span>
                            </div>
                          ) : swapError ? (
                            <p className="text-xs text-red-300">{swapError}</p>
                          ) : (
                            <div className="divide-y divide-white/[0.06]">
                              {swapOptions.map((opt, idx) => (
                                <div key={idx} className="py-2 first:pt-0 last:pb-0 space-y-1">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-semibold text-[#F4F2EE]">
                                      {opt.substitute}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onApplyIngredientSwap(ing.id, opt.substitute, opt.ratio);
                                        setSwapIngredientId(null);
                                      }}
                                      className="text-xs font-semibold text-[#F59E0B] hover:text-[#FBBF24] whitespace-nowrap cursor-pointer"
                                    >
                                      {t.workspace.applySwap}
                                    </button>
                                  </div>
                                  <p className="text-[11px] font-mono-tabular text-[#A19E98]">
                                    {opt.ratio}
                                  </p>
                                  <p className="text-xs text-[#78756F] leading-snug">{opt.note}</p>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="p-4 max-h-[640px] overflow-y-auto">
                {recipe.adaptations.length === 0 ? (
                  <p className="text-sm text-[#A19E98] py-6 text-center">
                    {t.workspace.noSwapsMade}
                  </p>
                ) : (
                  <div className="divide-y divide-white/[0.08]">
                    {recipe.adaptations.map((ad, idx) => (
                      <div key={idx} className="py-3.5 first:pt-0 last:pb-0 space-y-1.5">
                        <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-[#F59E0B]">
                          {t.workspace.adaptationTypes[ad.type]}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 text-sm">
                          <span className="text-[#A19E98] line-through decoration-white/30">
                            {ad.from}
                          </span>
                          <ArrowRight className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" />
                          <span className="font-semibold text-[#F4F2EE]">{ad.to}</span>
                        </div>
                        <p className="text-xs leading-relaxed text-[#A19E98]">{ad.reason}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Column 2: Focused Step Stage */}
          <div className="lg:col-span-4 rounded-xl border border-white/[0.1] bg-[#181A20] overflow-hidden flex flex-col">
            {/* Top Amber Progress Bar */}
            <div className="h-1 w-full bg-white/[0.08]">
              <div
                className="h-full bg-[#F59E0B] transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            <div className="p-5 sm:p-6 space-y-5 flex-1 flex flex-col justify-between">
              <div className="space-y-5">
                {/* Step Counter + Compare Original Toggle */}
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-tabular text-xs font-semibold text-[#F59E0B]">
                    {t.workspace.stepOf(activeStep.stepNumber, recipe.steps.length)}
                  </span>

                  {activeStep.originalInstruction && (
                    <button
                      type="button"
                      onClick={() => setShowOriginal((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A19E98] hover:text-[#F4F2EE] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>
                        {showOriginal ? t.workspace.showAdapted : t.workspace.compareOriginal}
                      </span>
                    </button>
                  )}
                </div>

                {/* Horizontal Step Number Tabs */}
                <div
                  role="tablist"
                  aria-label="Recipe steps"
                  className="flex items-center gap-1.5 overflow-x-auto pb-1"
                >
                  {recipe.steps.map((step, idx) => {
                    const isCurrent = idx === currentStepIndex;
                    const isDone = completedSteps.includes(step.stepNumber);
                    return (
                      <button
                        key={step.stepNumber}
                        type="button"
                        role="tab"
                        aria-selected={isCurrent}
                        onClick={() => onStepChange(idx)}
                        className={`h-9 min-w-[2.25rem] px-2.5 rounded-lg font-mono-tabular text-xs font-semibold flex items-center justify-center gap-1 border transition-colors shrink-0 cursor-pointer ${
                          isCurrent
                            ? 'bg-[#F59E0B] border-[#F59E0B] text-[#0B0B0D]'
                            : isDone
                              ? 'bg-[#0F1013] border-[#F59E0B]/40 text-[#F59E0B]'
                              : 'bg-[#0F1013] border-white/[0.08] text-[#A19E98] hover:text-[#F4F2EE]'
                        }`}
                      >
                        {isDone && !isCurrent ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <span>{step.stepNumber}</span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Step Title & Instruction */}
                <div className="space-y-3">
                  <h3 className="font-display text-xl sm:text-2xl font-semibold text-[#F4F2EE] leading-snug">
                    {activeStep.title}
                  </h3>

                  {showOriginal && activeStep.originalInstruction ? (
                    <div className="rounded-lg bg-[#0F1013] border border-white/[0.08] p-4 space-y-1.5">
                      <p className="text-xs font-medium text-[#78756F]">
                        {t.workspace.originalLabel}
                      </p>
                      <p className="text-sm sm:text-[15px] leading-relaxed text-[#A19E98]">
                        {activeStep.originalInstruction}
                      </p>
                    </div>
                  ) : (
                    <p className="text-[15px] sm:text-base leading-relaxed text-[#F4F2EE]/95">
                      {activeStep.instruction}
                    </p>
                  )}
                </div>

                {/* Heat & Pan + Done Cue Rows */}
                <div className="divide-y divide-white/[0.08] border-y border-white/[0.08]">
                  <div className="py-3 grid grid-cols-12 gap-2 text-sm">
                    <span className="col-span-4 text-xs font-medium text-[#78756F] pt-0.5">
                      {t.workspace.heatAndPan}
                    </span>
                    <span className="col-span-8 text-[#F4F2EE] leading-snug">
                      {activeStep.equipmentCue}
                    </span>
                  </div>
                  <div className="py-3 grid grid-cols-12 gap-2 text-sm">
                    <span className="col-span-4 text-xs font-medium text-[#78756F] pt-0.5">
                      {t.workspace.doneCue}
                    </span>
                    <span className="col-span-8 text-[#F4F2EE] leading-snug">
                      {activeStep.sensoryCue}
                    </span>
                  </div>
                </div>

                {/* Conditional StepTimer */}
                {activeStep.durationSeconds && activeStep.durationSeconds > 0 && (
                  <StepTimer
                    t={t}
                    initialSeconds={activeStep.durationSeconds}
                    stepKey={`${recipe.id}-${activeStep.stepNumber}`}
                  />
                )}
              </div>

              {/* Footer Actions: Talk Hands-Free + Prev/Next */}
              <div className="pt-4 space-y-3">
                <button
                  type="button"
                  onClick={onLaunchVoiceMode}
                  className="w-full h-11 px-4 rounded-lg border border-[#F59E0B]/45 bg-[#0F1013] hover:bg-[#F59E0B]/10 text-[#FBBF24] text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Mic className="w-4 h-4" />
                  <span>{t.workspace.talkHandsFree}</span>
                </button>

                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => onStepChange(Math.max(0, currentStepIndex - 1))}
                    disabled={currentStepIndex === 0}
                    className="inline-flex items-center justify-center gap-1.5 h-11 px-4 rounded-lg border border-white/[0.1] bg-[#0F1013] hover:bg-[#141519] disabled:opacity-35 text-[#F4F2EE] text-sm font-medium transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>{t.workspace.previous}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (!completedSteps.includes(activeStep.stepNumber)) {
                        onToggleStepComplete(activeStep.stepNumber);
                      }
                      if (currentStepIndex < recipe.steps.length - 1) {
                        onStepChange(currentStepIndex + 1);
                      }
                    }}
                    className="inline-flex items-center justify-center gap-1.5 h-11 px-4 rounded-lg bg-[#F59E0B] hover:bg-[#FBBF24] text-[#0B0B0D] text-sm font-semibold transition-colors cursor-pointer"
                  >
                    <span>
                      {currentStepIndex < recipe.steps.length - 1
                        ? t.workspace.nextStep
                        : t.workspace.finishStep}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Column 3: Ask About Step N */}
          <div className="lg:col-span-4 rounded-xl border border-white/[0.08] bg-[#141519] p-5 sm:p-6 flex flex-col justify-between gap-4 min-h-[540px] max-h-[700px]">
            <div className="space-y-4 overflow-hidden flex flex-col flex-1">
              <div className="space-y-1">
                <h3 className="font-display text-lg font-semibold text-[#F4F2EE]">
                  {t.workspace.askAboutStep(activeStep.stepNumber)}
                </h3>
                <p className="text-xs text-[#78756F]">{t.workspace.quickQuestionsLabel}</p>
              </div>

              {/* 3 Step-specific Quick Doubt Buttons */}
              <div className="space-y-2">
                {activeStep.quickDoubts.slice(0, 3).map((q, idx) => (
                  <button
                    key={idx}
                    type="button"
                    disabled={doubtLoading}
                    onClick={() => askQuestion(q)}
                    className="w-full text-left px-3.5 py-2.5 rounded-lg border border-white/[0.08] bg-[#0F1013] hover:border-[#F59E0B]/45 hover:text-[#F4F2EE] text-xs sm:text-sm text-[#A19E98] transition-colors leading-snug cursor-pointer disabled:opacity-50"
                  >
                    {q}
                  </button>
                ))}
              </div>

              {/* Scrollable Q&A History */}
              <div className="flex-1 overflow-y-auto space-y-3 pt-2 border-t border-white/[0.08] pr-1">
                {doubts.length === 0 ? (
                  <p className="text-xs leading-relaxed text-[#78756F] py-4">
                    {t.workspace.noDoubtsYet}
                  </p>
                ) : (
                  doubts.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-lg bg-[#0F1013] border border-white/[0.08] p-3.5 space-y-2"
                    >
                      <div className="flex items-center justify-between text-[11px] font-mono-tabular text-[#78756F]">
                        <span className="text-[#F59E0B]">
                          {t.workspace.stepBadge(item.stepNumber)}
                        </span>
                        <span>{item.timestamp}</span>
                      </div>
                      <p className="text-xs font-semibold text-[#F4F2EE] leading-snug">
                        {item.question}
                      </p>
                      <p className="text-sm text-[#A19E98] leading-relaxed">{item.answer}</p>
                    </div>
                  ))
                )}

                {doubtLoading && (
                  <div className="flex items-center gap-2 text-xs text-[#A19E98] py-2">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#F59E0B]" />
                    <span>{t.workspace.thinkingBtn}</span>
                  </div>
                )}

                {doubtError && <p className="text-xs text-red-300">{doubtError}</p>}
              </div>
            </div>

            {/* Question Input Form */}
            <form onSubmit={handleDoubtSubmit} className="pt-3 border-t border-white/[0.08] flex gap-2">
              <input
                type="text"
                value={doubtInput}
                onChange={(e) => setDoubtInput(e.target.value)}
                placeholder={t.workspace.doubtPlaceholder}
                disabled={doubtLoading}
                className="flex-1 h-11 px-3.5 rounded-lg bg-[#0B0B0D] border border-white/[0.1] text-sm text-[#F4F2EE] placeholder:text-[#78756F] focus:outline-none focus:border-[#F59E0B] disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={doubtLoading || !doubtInput.trim()}
                aria-label={t.workspace.askBtn}
                className="inline-flex items-center justify-center h-11 px-4 rounded-lg bg-[#F59E0B] hover:bg-[#FBBF24] disabled:opacity-45 text-[#0B0B0D] text-sm font-semibold transition-colors shrink-0 cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
