import React, { useEffect, useState } from 'react';
import { Moon, Snowflake, Sun } from 'lucide-react';
import { AnimatePresence, motion, useScroll, useSpring } from 'motion/react';
import { PortalTab } from './AccountModal';
import { LANGUAGES, useUi } from '../utils/i18n';
import { ChristmasGarland, SantaHatSvg } from './ChristmasDecor';

interface NavbarProps {
  onOpenPortal: (tab: PortalTab) => void;
}

export const Navbar: React.FC<NavbarProps> = ({ onOpenPortal }) => {
  const { lang, setLang, langSwitchCount, t, theme, toggleTheme, christmas, toggleChristmas } =
    useUi();
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 28,
    restDelta: 0.001,
  });

  const [showLangToast, setShowLangToast] = useState(false);

  useEffect(() => {
    if (langSwitchCount === 0) return;
    setShowLangToast(true);
    const id = window.setTimeout(() => setShowLangToast(false), 1150);
    return () => window.clearTimeout(id);
  }, [langSwitchCount]);

  const currentLangMeta = LANGUAGES.find((l) => l.code === lang) ?? LANGUAGES[0];

  const navLinks = [
    { href: '#styles', label: t.nav.styles },
    { href: '#license', label: t.nav.license },
    { href: '#faq', label: t.nav.faq },
  ];

  const accentBg = christmas
    ? 'bg-[#E11D48] shadow-[0_0_14px_rgba(225,29,72,0.5)]'
    : 'bg-[#8B5CF6] shadow-[0_0_14px_rgba(139,92,246,0.45)]';

  const hoverUnderline = christmas
    ? 'from-[#E11D48] to-[#FFD88A] dark:from-[#FF7A90] dark:to-[#FFD88A]'
    : 'from-[#7C3AED] to-[#A855F7] dark:from-[#A855F7] dark:to-white';

  const progressBar = christmas
    ? 'from-[#E11D48] via-[#FF7A90] to-[#FFD88A]'
    : 'from-[#7C3AED] via-[#C084FC] to-zinc-900/40 dark:to-white/90';

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-black/10 dark:border-white/10 bg-white/85 dark:bg-[#090608]/85 backdrop-blur-xl transition-colors duration-300">
        {christmas && <ChristmasGarland />}

        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-3 px-4 sm:px-6 h-16">
          {/* Brand */}
          <a
            href="#top"
            data-testid="navbar-brand"
            className="relative inline-flex items-center gap-2.5 text-base font-extrabold tracking-tight text-zinc-950 dark:text-white whitespace-nowrap shrink-0 select-none"
          >
            <span className="relative inline-flex items-center justify-center">
              <img
                src="/SyncroByt.png"
                alt="SyncroByt logo"
                referrerPolicy="no-referrer"
                className="h-6 w-6 object-contain brightness-0 dark:invert transition-all"
              />
              {christmas && (
                <SantaHatSvg className="pointer-events-none absolute -top-2.5 -right-2 h-4 w-4 rotate-6" />
              )}
            </span>
            <span>SyncroByt</span>
          </a>

          {/* Primary Navigation (No Updates link!) */}
          <nav
            aria-label="Primary Navigation"
            className="hidden md:flex items-center gap-7 text-sm text-zinc-600 dark:text-white/60"
          >
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="group relative py-1 hover:text-zinc-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span
                    key={`${lang}-${link.href}`}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.18 }}
                    className="inline-block"
                  >
                    {link.label}
                  </motion.span>
                </AnimatePresence>
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-x-0 -bottom-0.5 h-[1.5px] origin-center scale-x-0 bg-gradient-to-r ${hoverUnderline} transition-transform duration-200 ease-out group-hover:scale-x-100`}
                />
              </a>
            ))}
          </nav>

          {/* Controls: Animated Language Switcher + Christmas Toggle + Dark/Light + CTA */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Animated Language Switcher (EN / کوردی / عربي) */}
            <div
              role="group"
              aria-label="Language"
              dir="ltr"
              className="relative inline-flex items-center rounded-full border border-black/10 dark:border-white/12 bg-zinc-100/90 dark:bg-white/[0.06] p-0.5"
            >
              {LANGUAGES.map((l) => {
                const active = lang === l.code;
                return (
                  <button
                    key={l.code}
                    type="button"
                    onClick={() => setLang(l.code)}
                    className={`relative z-10 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors duration-200 cursor-pointer whitespace-nowrap ${
                      active
                        ? 'text-white'
                        : 'text-zinc-600 dark:text-white/60 hover:text-zinc-950 dark:hover:text-white'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="active-lang-pill"
                        transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                        className={`absolute inset-0 -z-10 rounded-full ${accentBg}`}
                      />
                    )}
                    {l.label}
                  </button>
                );
              })}
            </div>

            {/* Christmas Theme Toggle */}
            <motion.button
              type="button"
              onClick={toggleChristmas}
              whileTap={{ scale: 0.9 }}
              aria-label={t.nav.toggleChristmas}
              aria-pressed={christmas}
              title={t.nav.toggleChristmas}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-full border transition-colors cursor-pointer shrink-0 ${
                christmas
                  ? 'border-[#E11D48]/50 bg-[#E11D48]/15 text-[#FF7A90] shadow-[0_0_12px_rgba(225,29,72,0.28)]'
                  : 'border-black/10 dark:border-white/12 bg-zinc-100/90 dark:bg-white/[0.06] text-zinc-500 dark:text-white/55 hover:text-zinc-950 dark:hover:text-white'
              }`}
            >
              <Snowflake className={`h-4 w-4 transition-transform duration-300 ${christmas ? 'rotate-45' : ''}`} />
            </motion.button>

            {/* Dark / Light Mode Toggle */}
            <motion.button
              type="button"
              onClick={toggleTheme}
              whileTap={{ scale: 0.9 }}
              aria-label={theme === 'dark' ? t.nav.switchToLight : t.nav.switchToDark}
              title={theme === 'dark' ? t.nav.switchToLight : t.nav.switchToDark}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-black/10 dark:border-white/12 bg-zinc-100/90 dark:bg-white/[0.06] text-zinc-700 dark:text-white/80 hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer shrink-0"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-[#FDE047]" />
              ) : (
                <Moon className={`h-4 w-4 ${christmas ? 'text-[#E11D48]' : 'text-[#7C3AED]'}`} />
              )}
            </motion.button>

            {/* Primary CTA */}
            <motion.button
              type="button"
              onClick={() => onOpenPortal('checkout')}
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 440, damping: 24 }}
              className={`hidden sm:inline-flex px-4 py-2 rounded-full text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                christmas
                  ? 'bg-[#E11D48] hover:bg-[#BE123C] shadow-[0_4px_18px_rgba(225,29,72,0.34)]'
                  : 'bg-zinc-950 dark:bg-white dark:text-black hover:bg-[#7C3AED] dark:hover:bg-[#E9D5FF]'
              }`}
            >
              {t.nav.cta}
            </motion.button>
          </div>
        </div>

        {/* Scroll Progress Hairline */}
        <motion.div
          aria-hidden="true"
          style={{ scaleX }}
          className={`h-[1.5px] w-full origin-left bg-gradient-to-r ${progressBar}`}
        />
      </header>

      {/* Silky Language-Switch Floating Toast Indicator */}
      <AnimatePresence>
        {showLangToast && (
          <motion.div
            key={`lang-toast-${lang}-${langSwitchCount}`}
            initial={{ opacity: 0, y: -12, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.95 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none fixed top-20 left-1/2 -translate-x-1/2 z-50"
          >
            <div
              className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-semibold backdrop-blur-xl shadow-lg ${
                christmas
                  ? 'border-[#FF7A90]/40 bg-[#180C10]/90 text-white'
                  : 'border-[#C084FC]/40 bg-zinc-950/90 text-white'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${christmas ? 'bg-[#FF7A90]' : 'bg-[#C084FC]'}`}
              />
              <span>{currentLangMeta.native}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
