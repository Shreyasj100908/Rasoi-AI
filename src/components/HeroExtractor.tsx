import type { FormEvent, RefObject } from 'react';
import { ArrowRight, Check, Loader2 } from 'lucide-react';
import type { Translations } from '../i18n/translations';
import {
  KITCHEN_PRESETS,
  type KitchenProfile,
  type LanguageCode,
  type PresetId,
} from '../types';

interface HeroExtractorProps {
  t: Translations;
  profile: KitchenProfile;
  inputMode: 'youtube' | 'notes';
  onInputModeChange: (mode: 'youtube' | 'notes') => void;
  youtubeUrl: string;
  onYoutubeUrlChange: (val: string) => void;
  manualNotes: string;
  onManualNotesChange: (val: string) => void;
  isLoading: boolean;
  error: string | null;
  onSubmit: () => void;
  onLanguageChange: (lang: LanguageCode) => void;
  onPresetSelect: (preset: Exclude<PresetId, 'custom'>) => void;
  urlInputRef: RefObject<HTMLInputElement | null>;
}

const LANGUAGES: Array<{ code: LanguageCode; label: string }> = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिंदी' },
  { code: 'mr', label: 'मराठी' },
];

const PRESET_ORDER: Array<Exclude<PresetId, 'custom'>> = [
  'hostel-induction',
  'bachelor-studio',
  'full-home',
];

export function HeroExtractor({
  t,
  profile,
  inputMode,
  onInputModeChange,
  youtubeUrl,
  onYoutubeUrlChange,
  manualNotes,
  onManualNotesChange,
  isLoading,
  error,
  onSubmit,
  onLanguageChange,
  onPresetSelect,
  urlInputRef,
}: HeroExtractorProps) {
  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!isLoading) {
      onSubmit();
    }
  };

  const activeLanguageLabel = LANGUAGES.find((l) => l.code === profile.language)?.label ?? 'English';
  const activeAppliancesText = profile.appliances.map((id) => t.appliances[id]).join(', ');

  return (
    <section id="top" className="bg-[#0B0B0D] pt-10 pb-14 sm:pt-14 sm:pb-16 border-b border-white/[0.08]">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
        {/* 7/5 Desktop Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left 7 columns */}
          <div className="lg:col-span-7 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <p className="text-sm font-medium text-[#F59E0B] tracking-wide">
                {t.hero.kicker}
              </p>
              <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-semibold leading-[1.12] tracking-tight text-[#F4F2EE]">
                {t.hero.headline}
              </h1>
              <p className="text-[15px] sm:text-base leading-relaxed text-[#A19E98] max-w-2xl">
                {t.hero.subhead}
              </p>
            </div>

            {/* Extraction Card */}
            <form
              onSubmit={handleFormSubmit}
              className="bg-[#141519] border border-white/[0.08] rounded-xl p-5 sm:p-6 space-y-4"
            >
              {/* Mode Toggle + Inline Language Switcher */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div
                  role="tablist"
                  aria-label="Input mode"
                  className="inline-flex items-center p-1 rounded-lg bg-[#0B0B0D] border border-white/[0.08]"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={inputMode === 'youtube'}
                    onClick={() => onInputModeChange('youtube')}
                    className={`h-9 px-3.5 rounded-md text-xs sm:text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                      inputMode === 'youtube'
                        ? 'bg-[#181A20] text-[#F4F2EE]'
                        : 'text-[#A19E98] hover:text-[#F4F2EE]'
                    }`}
                  >
                    {t.hero.modeYoutube}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={inputMode === 'notes'}
                    onClick={() => onInputModeChange('notes')}
                    className={`h-9 px-3.5 rounded-md text-xs sm:text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                      inputMode === 'notes'
                        ? 'bg-[#181A20] text-[#F4F2EE]'
                        : 'text-[#A19E98] hover:text-[#F4F2EE]'
                    }`}
                  >
                    {t.hero.modeNotes}
                  </button>
                </div>

                {/* Inline Language Switcher */}
                <div
                  role="group"
                  aria-label={t.profile.languageLabel}
                  className="inline-flex items-center p-1 rounded-lg bg-[#0B0B0D] border border-white/[0.08]"
                >
                  {LANGUAGES.map((lang) => (
                    <button
                      key={lang.code}
                      type="button"
                      onClick={() => onLanguageChange(lang.code)}
                      className={`h-8 px-2.5 rounded-md text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                        profile.language === lang.code
                          ? 'bg-[#F59E0B] text-[#0B0B0D] font-semibold'
                          : 'text-[#A19E98] hover:text-[#F4F2EE]'
                      }`}
                    >
                      {lang.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Input + Primary Submit */}
              {inputMode === 'youtube' ? (
                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    ref={urlInputRef}
                    type="url"
                    value={youtubeUrl}
                    onChange={(e) => onYoutubeUrlChange(e.target.value)}
                    placeholder={t.hero.urlPlaceholder}
                    aria-label={t.hero.modeYoutube}
                    disabled={isLoading}
                    className="flex-1 h-12 px-4 rounded-lg bg-[#0B0B0D] border border-white/[0.1] text-sm text-[#F4F2EE] placeholder:text-[#78756F] focus:outline-none focus:border-[#F59E0B] transition-colors disabled:opacity-60"
                  />
                  <button
                    type="submit"
                    disabled={isLoading || !youtubeUrl.trim()}
                    className="inline-flex items-center justify-center gap-2 h-12 px-6 rounded-lg bg-[#F59E0B] hover:bg-[#FBBF24] disabled:opacity-50 disabled:cursor-not-allowed text-[#0B0B0D] text-sm font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>{t.hero.adaptingButton}</span>
                      </>
                    ) : (
                      <>
                        <span>{t.hero.adaptButton}</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <textarea
                    rows={4}
                    value={manualNotes}
                    onChange={(e) => onManualNotesChange(e.target.value)}
                    placeholder={t.hero.notesPlaceholder}
                    aria-label={t.hero.modeNotes}
                    disabled={isLoading}
                    className="w-full p-4 rounded-lg bg-[#0B0B0D] border border-white/[0.1] text-sm text-[#F4F2EE] placeholder:text-[#78756F] focus:outline-none focus:border-[#F59E0B] transition-colors resize-y disabled:opacity-60"
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={isLoading || !manualNotes.trim()}
                      className="inline-flex items-center justify-center gap-2 h-11 px-6 rounded-lg bg-[#F59E0B] hover:bg-[#FBBF24] disabled:opacity-50 disabled:cursor-not-allowed text-[#0B0B0D] text-sm font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {isLoading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>{t.hero.adaptingButton}</span>
                        </>
                      ) : (
                        <>
                          <span>{t.hero.adaptButton}</span>
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}

              {/* Inline Error Banner */}
              {error && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-500/35 bg-red-950/35 px-4 py-3 text-sm text-red-200"
                >
                  {error}
                </div>
              )}

              {/* Active Setup Summary Line (unboxed text metadata) */}
              <div className="pt-3 border-t border-white/[0.08] text-xs leading-relaxed text-[#A19E98]">
                <span className="text-[#78756F] mr-1.5">{t.hero.activeSetupLabel}</span>
                <span className="text-[#F4F2EE] font-medium">{activeLanguageLabel}</span>
                <span className="mx-1.5 text-[#78756F]" aria-hidden="true">·</span>
                <span>{activeAppliancesText}</span>
                <span className="mx-1.5 text-[#78756F]" aria-hidden="true">·</span>
                <span>{t.spiceLevels[profile.spiceLevel]}</span>
                <span className="mx-1.5 text-[#78756F]" aria-hidden="true">·</span>
                <span>{t.dietaryOptions[profile.dietary]}</span>
                <span className="mx-1.5 text-[#78756F]" aria-hidden="true">·</span>
                <span>{t.pantryModes[profile.pantryMode].title}</span>
                <span className="mx-1.5 text-[#78756F]" aria-hidden="true">·</span>
                <span className="font-mono-tabular">
                  {profile.defaultServings} {t.hero.servingsUnit}
                </span>
              </div>
            </form>
          </div>

          {/* Right 5 columns: Active Kitchen Configuration Card */}
          <div className="lg:col-span-5">
            <div className="h-full bg-[#141519] border border-white/[0.08] rounded-xl p-5 sm:p-6 flex flex-col justify-between gap-5">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <h2 className="font-display text-lg font-semibold text-[#F4F2EE]">
                    {t.hero.configTitle}
                  </h2>
                  <a
                    href="#profile"
                    className="text-xs font-medium text-[#F59E0B] hover:text-[#FBBF24] transition-colors whitespace-nowrap shrink-0 underline-offset-4 hover:underline"
                  >
                    {t.hero.fullProfileLink}
                  </a>
                </div>

                <div className="space-y-2.5">
                  {PRESET_ORDER.map((presetId) => {
                    const isSelected = profile.preset === presetId;
                    const presetCopy = t.presets[presetId];
                    const count = KITCHEN_PRESETS[presetId].appliances.length;
                    return (
                      <button
                        key={presetId}
                        type="button"
                        onClick={() => onPresetSelect(presetId)}
                        className={`w-full text-left p-4 rounded-lg border transition-colors duration-150 cursor-pointer ${
                          isSelected
                            ? 'bg-[#181A20] border-[#F59E0B]/60'
                            : 'bg-[#0F1013] border-white/[0.08] hover:border-white/[0.16]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-sm font-semibold text-[#F4F2EE]">
                            {presetCopy.name}
                          </span>
                          <span className="inline-flex items-center gap-1.5 text-xs font-mono-tabular text-[#A19E98] shrink-0">
                            {isSelected && <Check className="w-3.5 h-3.5 text-[#F59E0B]" />}
                            <span>{count}</span>
                          </span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-[#A19E98]">
                          {presetCopy.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-4 border-t border-white/[0.08]">
                <p className="text-xs font-medium text-[#78756F] mb-1.5">
                  {t.hero.activeEquipmentLabel}
                </p>
                <p className="text-sm text-[#F4F2EE] leading-relaxed">
                  {activeAppliancesText}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* 4-column numbered capability strip */}
        <div className="mt-12 pt-10 border-t border-white/[0.08] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
          {t.hero.capabilities.map((cap) => (
            <div key={cap.num} className="space-y-1.5">
              <div className="flex items-baseline gap-2">
                <span className="font-mono-tabular text-xs font-semibold text-[#F59E0B]">
                  {cap.num}
                </span>
                <h3 className="font-display text-base font-semibold text-[#F4F2EE]">
                  {cap.title}
                </h3>
              </div>
              <p className="text-sm leading-relaxed text-[#A19E98]">{cap.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
