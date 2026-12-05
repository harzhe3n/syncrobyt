import React from 'react';
import { useUi } from '../utils/i18n';

/** Official VAYNO mark from https://vayno.dev */
const VaynoMarkSvg: React.FC<{ className?: string }> = ({ className = 'h-5 w-auto' }) => (
  <svg viewBox="-2 -2 103 53" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="footer-vm-silver" x1="0" y1="0" x2="47" y2="40" gradientUnits="userSpaceOnUse">
        <stop offset="0" stopColor="#d4d4d8" />
        <stop offset=".5" stopColor="#a1a1aa" />
        <stop offset="1" stopColor="#71717a" />
      </linearGradient>
      <linearGradient id="footer-vm-green" x1="99" y1="0" x2="47" y2="48" gradientUnits="userSpaceOnUse">
        <stop offset="0" stopColor="#8fe39e" />
        <stop offset=".5" stopColor="#4caf5e" />
        <stop offset="1" stopColor="#2a8a42" />
      </linearGradient>
    </defs>
    <polygon points="0,0 15,0 47.5,32.5 40,40" fill="url(#footer-vm-silver)" />
    <polygon points="84,0 99,0 50.5,48.5 43,41" fill="url(#footer-vm-green)" />
  </svg>
);

export const Footer: React.FC = () => {
  const { t } = useUi();

  return (
    <footer className="border-t border-black/10 dark:border-white/10 bg-[#FAFAFC] dark:bg-[#090608] text-zinc-500 dark:text-white/50 transition-colors duration-300">
      {/* Dedicated Powered By VAYNO & AICE Logos Showcase */}
      <div
        data-testid="footer-powered-by"
        className="mx-auto max-w-[1200px] px-6 py-10 flex flex-col items-center gap-5 border-b border-black/8 dark:border-white/8"
      >
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-zinc-400 dark:text-white/40">
          {t.footer.poweredBy}
        </p>

        <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-6">
          {/* VAYNO — official mark from vayno.dev */}
          <a
            href="https://vayno.dev"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="VAYNO (vayno.dev)"
            className="group inline-flex items-center gap-3 rounded-2xl border border-black/10 dark:border-white/12 bg-white dark:bg-white/[0.04] hover:border-[#4caf5e]/50 px-5 py-3 transition-all duration-200 hover:-translate-y-0.5 shadow-sm dark:shadow-none"
          >
            <VaynoMarkSvg className="h-5 w-auto transition-transform duration-200 group-hover:scale-105" />
            <span className="text-sm font-extrabold tracking-[0.12em] text-zinc-900 dark:text-white">
              VAYNO
            </span>
          </a>

          <span aria-hidden="true" className="hidden sm:inline-block h-5 w-px bg-black/10 dark:bg-white/12" />

          {/* AICE — official AICE mark + lime dot */}
          <div
            aria-label="AICE"
            className="inline-flex items-center gap-3 rounded-2xl border border-black/10 dark:border-white/12 bg-white dark:bg-white/[0.04] px-5 py-3 shadow-sm dark:shadow-none select-none"
          >
            <span className="relative inline-block h-5 w-[43px] shrink-0">
              <img
                src="/assets/brands/aice-mark.png"
                alt=""
                aria-hidden="true"
                className="absolute inset-0 h-full w-full object-contain brightness-0 dark:brightness-100 dark:invert-0 transition-all"
              />
              <img
                src="/assets/brands/aice-dot.png"
                alt=""
                aria-hidden="true"
                className="absolute inset-0 h-full w-full object-contain"
              />
            </span>
            <span className="text-sm font-extrabold tracking-[0.12em] text-zinc-900 dark:text-white">
              AICE
            </span>
          </div>
        </div>
      </div>

      {/* Minimal Bottom Bar (No Updates Link) */}
      <div className="mx-auto max-w-[1200px] px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
        <div className="inline-flex items-center gap-2 text-zinc-700 dark:text-white/75 font-semibold select-none">
          <img
            src="/SyncroByt.png"
            alt="SyncroByt logo"
            referrerPolicy="no-referrer"
            className="h-4 w-4 object-contain brightness-0 dark:invert"
          />
          <span>{t.footer.copyright}</span>
        </div>

        <nav aria-label="Footer Navigation" className="flex items-center gap-7">
          <a href="#styles" className="hover:text-zinc-950 dark:hover:text-white transition-colors">
            {t.nav.styles}
          </a>
          <a href="#license" className="hover:text-zinc-950 dark:hover:text-white transition-colors">
            {t.nav.license}
          </a>
          <a href="#faq" className="hover:text-zinc-950 dark:hover:text-white transition-colors">
            {t.nav.faq}
          </a>
        </nav>
      </div>
    </footer>
  );
};
