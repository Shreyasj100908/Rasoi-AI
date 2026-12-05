import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { Translations } from '../i18n/translations';

interface TopNavProps {
  t: Translations;
  onAdaptAction: () => void;
}

export function TopNav({ t, onAdaptAction }: TopNavProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [
    { href: '#workspace', label: t.nav.workspace },
    { href: '#profile', label: t.nav.profile },
    { href: '#saved', label: t.nav.saved },
    { href: '#how-it-works', label: t.nav.howItWorks },
  ];

  return (
    <header className="sticky top-0 z-40 bg-[#0B0B0D]/90 backdrop-blur-md border-b border-white/[0.08]">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single wordmark */}
        <a
          href="#top"
          className="font-display text-xl font-semibold tracking-tight text-[#F4F2EE] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F59E0B] rounded-sm"
        >
          Rasoi<span className="text-[#F59E0B]">AI</span>
        </a>

        {/* Zone 2: 4 single-line anchor links */}
        <nav aria-label="Primary" className="hidden md:flex items-center gap-7">
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-[#A19E98] hover:text-[#F4F2EE] transition-colors duration-150 whitespace-nowrap shrink-0 underline-offset-8 hover:underline decoration-white/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F59E0B] rounded-sm"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: 1 primary amber action + mobile drawer button */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onAdaptAction}
            className="hidden sm:inline-flex items-center justify-center h-10 px-4 rounded-lg bg-[#F59E0B] hover:bg-[#FBBF24] text-[#0B0B0D] text-sm font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B0B0D]"
          >
            {t.nav.adaptVideo}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? t.nav.closeMenu : t.nav.openMenu}
            aria-expanded={mobileOpen}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg border border-white/[0.08] bg-[#141519] text-[#F4F2EE] hover:bg-[#181A20] transition-colors cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Responsive mobile drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-white/[0.08] bg-[#0F1013] px-4 py-4">
          <nav aria-label="Mobile" className="flex flex-col gap-1">
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="px-3 py-3 rounded-lg text-sm font-medium text-[#F4F2EE] hover:bg-[#181A20] transition-colors"
              >
                {link.label}
              </a>
            ))}
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onAdaptAction();
              }}
              className="mt-3 w-full h-11 px-4 rounded-lg bg-[#F59E0B] hover:bg-[#FBBF24] text-[#0B0B0D] text-sm font-semibold transition-colors cursor-pointer"
            >
              {t.nav.adaptVideo}
            </button>
          </nav>
        </div>
      )}
    </header>
  );
}
