import { Check, RefreshCw } from 'lucide-react';
import type { Translations } from '../i18n/translations';
import {
  ALL_APPLIANCES,
  ALL_DIETARY_PREFERENCES,
  ALL_PANTRY_MODES,
  ALL_SPICE_LEVELS,
  DEFAULT_SERVING_OPTIONS,
  type ApplianceId,
  type DietaryPreference,
  type KitchenProfile,
  type LanguageCode,
  type PantryMode,
  type PresetId,
  type SpiceLevel,
} from '../types';

interface KitchenProfilePanelProps {
  t: Translations;
  profile: KitchenProfile;
  hasActiveRecipe: boolean;
  isAdapting: boolean;
  onPresetSelect: (preset: Exclude<PresetId, 'custom'>) => void;
  onToggleAppliance: (appliance: ApplianceId) => void;
  onLanguageChange: (language: LanguageCode) => void;
  onSpiceChange: (spice: SpiceLevel) => void;
  onDietaryChange: (dietary: DietaryPreference) => void;
  onServingsChange: (servings: number) => void;
  onPantryChange: (pantry: PantryMode) => void;
  onReadaptRecipe: () => void;
}

const PRESET_ORDER: Array<Exclude<PresetId, 'custom'>> = [
  'hostel-induction',
  'bachelor-studio',
  'full-home',
];

const LANGUAGES: Array<{ code: LanguageCode; label: string }> = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिंदी' },
  { code: 'mr', label: 'मराठी' },
];

export function KitchenProfilePanel({
  t,
  profile,
  hasActiveRecipe,
  isAdapting,
  onPresetSelect,
  onToggleAppliance,
  onLanguageChange,
  onSpiceChange,
  onDietaryChange,
  onServingsChange,
  onPantryChange,
  onReadaptRecipe,
}: KitchenProfilePanelProps) {
  return (
    <section id="profile" className="bg-[#0F1013] py-16 sm:py-20 border-t border-white/[0.08]">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <p className="text-sm font-medium text-[#F59E0B]">{t.profile.sectionKicker}</p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#F4F2EE]">
              {t.profile.sectionTitle}
            </h2>
            <p className="text-sm sm:text-[15px] leading-relaxed text-[#A19E98]">
              {t.profile.sectionDesc}
            </p>
          </div>

          {hasActiveRecipe && (
            <button
              type="button"
              onClick={onReadaptRecipe}
              disabled={isAdapting}
              className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-lg bg-[#F59E0B] hover:bg-[#FBBF24] disabled:opacity-50 text-[#0B0B0D] text-sm font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${isAdapting ? 'animate-spin' : ''}`} />
              <span>{t.profile.readaptBtn}</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
          {/* Card 1: Appliances & Kitchen Setup */}
          <div className="bg-[#141519] border border-white/[0.08] rounded-xl p-6 space-y-6">
            <h3 className="font-display text-lg font-semibold text-[#F4F2EE]">
              {t.profile.card1Title}
            </h3>

            {/* Presets */}
            <div className="space-y-2.5">
              <p className="text-xs font-medium text-[#78756F]">{t.profile.presetsLabel}</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {PRESET_ORDER.map((presetId) => {
                  const selected = profile.preset === presetId;
                  return (
                    <button
                      key={presetId}
                      type="button"
                      onClick={() => onPresetSelect(presetId)}
                      className={`text-left p-3.5 rounded-lg border transition-colors duration-150 cursor-pointer ${
                        selected
                          ? 'bg-[#181A20] border-[#F59E0B]/60 text-[#F4F2EE]'
                          : 'bg-[#0B0B0D] border-white/[0.08] text-[#A19E98] hover:border-white/[0.18] hover:text-[#F4F2EE]'
                      }`}
                    >
                      <div className="text-sm font-semibold text-[#F4F2EE]">
                        {t.presets[presetId].name}
                      </div>
                      <p className="mt-1 text-xs leading-snug text-[#A19E98]">
                        {t.presets[presetId].desc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 8 Toggleable Appliances */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-[#78756F]">{t.profile.appliancesLabel}</p>
                <span className="text-xs text-[#78756F]">{t.profile.atLeastOneHint}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {ALL_APPLIANCES.map((applianceId) => {
                  const active = profile.appliances.includes(applianceId);
                  return (
                    <button
                      key={applianceId}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onToggleAppliance(applianceId)}
                      className={`h-11 px-3.5 rounded-lg border flex items-center justify-between gap-2 text-sm transition-colors duration-150 cursor-pointer ${
                        active
                          ? 'bg-[#181A20] border-[#F59E0B]/55 text-[#F4F2EE] font-medium'
                          : 'bg-[#0B0B0D] border-white/[0.08] text-[#A19E98] hover:border-white/[0.16] hover:text-[#F4F2EE]'
                      }`}
                    >
                      <span className="truncate">{t.appliances[applianceId]}</span>
                      <span
                        className={`w-4 h-4 rounded-sm flex items-center justify-center shrink-0 border ${
                          active
                            ? 'bg-[#F59E0B] border-[#F59E0B] text-[#0B0B0D]'
                            : 'border-white/20'
                        }`}
                      >
                        {active && <Check className="w-3 h-3 stroke-[3]" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Card 2: Language, Spice & Pantry */}
          <div className="bg-[#141519] border border-white/[0.08] rounded-xl p-6 space-y-6">
            <h3 className="font-display text-lg font-semibold text-[#F4F2EE]">
              {t.profile.card2Title}
            </h3>

            {/* Language */}
            <div className="space-y-2">
              <p className="text-xs font-medium text-[#78756F]">{t.profile.languageLabel}</p>
              <div className="grid grid-cols-3 gap-2">
                {LANGUAGES.map((lang) => {
                  const active = profile.language === lang.code;
                  return (
                    <button
                      key={lang.code}
                      type="button"
                      onClick={() => onLanguageChange(lang.code)}
                      className={`h-10 px-3 rounded-lg border text-sm font-medium transition-colors duration-150 whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-[#F59E0B] border-[#F59E0B] text-[#0B0B0D] font-semibold'
                          : 'bg-[#0B0B0D] border-white/[0.08] text-[#A19E98] hover:border-white/[0.18] hover:text-[#F4F2EE]'
                      }`}
                    >
                      {lang.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Spice Level */}
            <div className="space-y-2">
              <p className="text-xs font-medium text-[#78756F]">{t.profile.spiceLabel}</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {ALL_SPICE_LEVELS.map((level) => {
                  const active = profile.spiceLevel === level;
                  return (
                    <button
                      key={level}
                      type="button"
                      onClick={() => onSpiceChange(level)}
                      className={`h-10 px-3 rounded-lg border text-xs sm:text-sm font-medium transition-colors duration-150 whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-[#181A20] border-[#F59E0B]/60 text-[#F4F2EE]'
                          : 'bg-[#0B0B0D] border-white/[0.08] text-[#A19E98] hover:border-white/[0.18] hover:text-[#F4F2EE]'
                      }`}
                    >
                      {t.spiceLevels[level]}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Dietary + Default Portions Selects */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block space-y-2">
                <span className="block text-xs font-medium text-[#78756F]">
                  {t.profile.dietaryLabel}
                </span>
                <select
                  value={profile.dietary}
                  onChange={(e) => onDietaryChange(e.target.value as DietaryPreference)}
                  className="w-full h-11 px-3.5 rounded-lg bg-[#0B0B0D] border border-white/[0.1] text-sm text-[#F4F2EE] focus:outline-none focus:border-[#F59E0B]"
                >
                  {ALL_DIETARY_PREFERENCES.map((diet) => (
                    <option key={diet} value={diet} className="bg-[#141519] text-[#F4F2EE]">
                      {t.dietaryOptions[diet]}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-2">
                <span className="block text-xs font-medium text-[#78756F]">
                  {t.profile.portionsLabel}
                </span>
                <select
                  value={profile.defaultServings}
                  onChange={(e) => onServingsChange(Number(e.target.value))}
                  className="w-full h-11 px-3.5 rounded-lg bg-[#0B0B0D] border border-white/[0.1] text-sm font-mono-tabular text-[#F4F2EE] focus:outline-none focus:border-[#F59E0B]"
                >
                  {DEFAULT_SERVING_OPTIONS.map((count) => (
                    <option key={count} value={count} className="bg-[#141519] text-[#F4F2EE]">
                      {count === 1 ? `1 ${t.profile.soloSuffix}` : String(count)}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {/* 3 Pantry Swap Mode Cards */}
            <div className="space-y-2">
              <p className="text-xs font-medium text-[#78756F]">{t.profile.pantryLabel}</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {ALL_PANTRY_MODES.map((mode) => {
                  const active = profile.pantryMode === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => onPantryChange(mode)}
                      className={`text-left p-3.5 rounded-lg border transition-colors duration-150 cursor-pointer ${
                        active
                          ? 'bg-[#181A20] border-[#F59E0B]/60'
                          : 'bg-[#0B0B0D] border-white/[0.08] hover:border-white/[0.18]'
                      }`}
                    >
                      <div className="text-sm font-semibold text-[#F4F2EE]">
                        {t.pantryModes[mode].title}
                      </div>
                      <p className="mt-1 text-xs leading-snug text-[#A19E98]">
                        {t.pantryModes[mode].desc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
