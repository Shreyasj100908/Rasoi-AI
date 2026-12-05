import { ArrowRight, Trash2 } from 'lucide-react';
import type { Translations } from '../i18n/translations';
import type { AdaptedRecipe } from '../types';

interface HowItWorksAndSavedProps {
  t: Translations;
  savedRecipes: AdaptedRecipe[];
  activeRecipeId: string | null;
  onOpenRecipe: (recipe: AdaptedRecipe) => void;
  onDeleteRecipe: (recipeId: string) => void;
}

export function HowItWorksAndSaved({
  t,
  savedRecipes,
  activeRecipeId,
  onOpenRecipe,
  onDeleteRecipe,
}: HowItWorksAndSavedProps) {
  return (
    <>
      {/* Saved Kitchen Guides */}
      <section id="saved" className="bg-[#0B0B0D] py-16 sm:py-20 border-t border-white/[0.08]">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6 space-y-8">
          <div className="space-y-2">
            <p className="text-sm font-medium text-[#F59E0B]">{t.saved.sectionKicker}</p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#F4F2EE]">
              {t.saved.sectionTitle}
            </h2>
          </div>

          {savedRecipes.length === 0 ? (
            <div className="bg-[#141519] border border-white/[0.08] rounded-xl p-10 text-center max-w-2xl mx-auto space-y-2">
              <h3 className="font-display text-xl font-semibold text-[#F4F2EE]">
                {t.saved.emptyTitle}
              </h3>
              <p className="text-sm leading-relaxed text-[#A19E98]">{t.saved.emptyDesc}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {savedRecipes.map((recipe) => {
                const isOpen = recipe.id === activeRecipeId;
                return (
                  <article
                    key={recipe.id}
                    className={`rounded-xl border p-6 flex flex-col justify-between gap-5 transition-colors ${
                      isOpen
                        ? 'bg-[#181A20] border-[#F59E0B]/45'
                        : 'bg-[#141519] border-white/[0.08]'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="text-xs text-[#A19E98] flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="truncate max-w-[160px] text-[#F4F2EE]/90 font-medium">
                          {recipe.creator}
                        </span>
                        <span className="text-[#78756F]" aria-hidden="true">·</span>
                        <span className="font-mono-tabular">
                          {recipe.totalMinutes} {t.workspace.minSuffix}
                        </span>
                        <span className="text-[#78756F]" aria-hidden="true">·</span>
                        <span className="font-mono-tabular">
                          {recipe.steps.length} {t.saved.stepsSuffix}
                        </span>
                      </div>

                      <h3 className="font-display text-xl font-semibold text-[#F4F2EE] leading-snug">
                        {recipe.title}
                      </h3>

                      <p className="text-sm leading-relaxed text-[#A19E98] line-clamp-3">
                        {recipe.summary}
                      </p>
                    </div>

                    <div className="pt-4 border-t border-white/[0.08] flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => onOpenRecipe(recipe)}
                        disabled={isOpen}
                        className={`flex-1 h-10 px-4 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                          isOpen
                            ? 'bg-[#0B0B0D] text-[#F59E0B] border border-[#F59E0B]/35 cursor-default'
                            : 'bg-[#F59E0B] hover:bg-[#FBBF24] text-[#0B0B0D]'
                        }`}
                      >
                        {isOpen ? t.saved.currentlyOpen : t.saved.openInWorkspace}
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteRecipe(recipe.id)}
                        aria-label={t.saved.deleteAria}
                        className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-white/[0.08] bg-[#0B0B0D] text-[#A19E98] hover:text-red-300 hover:border-red-500/40 transition-colors cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="bg-[#0F1013] py-16 sm:py-20 border-t border-white/[0.08]">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6 space-y-8">
          <div className="space-y-2 max-w-2xl">
            <p className="text-sm font-medium text-[#F59E0B]">{t.howItWorks.sectionKicker}</p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#F4F2EE]">
              {t.howItWorks.sectionTitle}
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Card 01: Smart Ingredient Translation */}
            <div className="bg-[#141519] border border-white/[0.08] rounded-xl p-6 space-y-6">
              <div className="space-y-2">
                <h3 className="font-display text-xl font-semibold text-[#F4F2EE]">
                  {t.howItWorks.card1Title}
                </h3>
                <p className="text-sm leading-relaxed text-[#A19E98]">
                  {t.howItWorks.card1Desc}
                </p>
              </div>

              <div className="divide-y divide-white/[0.08] border-t border-white/[0.08]">
                {t.howItWorks.card1Rows.map((row, idx) => (
                  <div key={idx} className="py-4 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="text-[#A19E98] line-through decoration-white/30">
                        {row.from}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" />
                      <span className="font-semibold text-[#F4F2EE]">{row.to}</span>
                    </div>
                    <p className="text-xs text-[#78756F]">{row.note}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Card 02: Equipment-First Step Rewriting */}
            <div className="bg-[#141519] border border-white/[0.08] rounded-xl p-6 space-y-6">
              <div className="space-y-2">
                <h3 className="font-display text-xl font-semibold text-[#F4F2EE]">
                  {t.howItWorks.card2Title}
                </h3>
                <p className="text-sm leading-relaxed text-[#A19E98]">
                  {t.howItWorks.card2Desc}
                </p>
              </div>

              <div className="divide-y divide-white/[0.08] border-t border-white/[0.08]">
                {t.howItWorks.card2Rows.map((row, idx) => (
                  <div key={idx} className="py-4 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="text-[#A19E98] line-through decoration-white/30">
                        {row.from}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" />
                      <span className="font-semibold text-[#F4F2EE]">{row.to}</span>
                    </div>
                    <p className="text-xs text-[#78756F]">{row.note}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
