import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { motion, useScroll, useSpring } from 'motion/react';
import { PortalTab } from './AccountModal';
import { LANGUAGES, useUi } from '../utils/i18n';

interface NavbarProps {
  onOpenPortal: (tab: PortalTab) => void;
}

export const Navbar: React.FC<NavbarProps> = ({ onOpenPortal }) => {
  const { lang, setLang, t, theme, toggleTheme } = useUi();
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 28,
    restDelta: 0.001,
  });

  const navLinks = [
    { href: '/updates/index.html', label: t.nav.updates },
    { href: '#modes', label: t.nav.modes },
    { href: '#license', label: t.nav.license },
    { href: '#faq', label: t.nav.faq },
  ];

  return (
    <motion.header
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="sticky top-0 z-40 border-b border-black/10 dark:border-white/10 bg-white/85 dark:bg-black/82 backdrop-blur-xl transition-colors duration-300"
    >
      <div className="mx-auto flex max-w-[1240px] items-center justify-between gap-4 px-4 sm:px-6 h-16">
        {/* Zone 1: Brand */}
        <a
          href="#top"
          data-testid="navbar-brand"
          className="inline-flex items-center gap-2.5 text-base font-extrabold tracking-tight text-zinc-950 dark:text-white whitespace-nowrap shrink-0 select-none"
        >
          <img
            src="/SyncroByt.png"
            alt="SyncroByt logo"
            referrerPolicy="no-referrer"
            className="h-6 w-6 object-contain brightness-0 dark:invert transition-all"
          />
          <span>SyncroByt</span>
        </a>

        {/* Zone 2: Navigation */}
        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center gap-6 text-sm text-zinc-600 dark:text-white/60"
        >
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="group relative py-1 hover:text-zinc-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              <span>{link.label}</span>
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 -bottom-0.5 h-[1.5px] origin-center scale-x-0 bg-gradient-to-r from-[#7C3AED] to-[#A855F7] dark:from-[#A855F7] dark:to-white transition-transform duration-200 ease-out group-hover:scale-x-100"
              />
            </a>
          ))}
        </nav>

        {/* Zone 3: Language Switcher + Dark/Light Toggle + CTA */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          {/* Language Switcher (EN / کوردی / عربي) */}
          <div
            role="group"
            aria-label="Language"
            className="inline-flex items-center rounded-full border border-black/10 dark:border-white/12 bg-zinc-100/90 dark:bg-white/[0.06] p-0.5"
          >
            {LANGUAGES.map((l) => {
              const active = lang === l.code;
              return (
                <button
                  key={l.code}
                  type="button"
                  onClick={() => setLang(l.code)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all duration-200 cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#8B5CF6] text-white shadow-[0_0_14px_rgba(139,92,246,0.45)]'
                      : 'text-zinc-600 dark:text-white/60 hover:text-zinc-950 dark:hover:text-white'
                  }`}
                >
                  {l.label}
                </button>
              );
            })}
          </div>

          {/* Dark / Light Mode Toggle (Crisp SVG Sun / Moon) */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? t.nav.switchToLight : t.nav.switchToDark}
            title={theme === 'dark' ? t.nav.switchToLight : t.nav.switchToDark}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-black/10 dark:border-white/12 bg-zinc-100/90 dark:bg-white/[0.06] text-zinc-700 dark:text-white/80 hover:text-zinc-950 dark:hover:text-white hover:border-[#8B5CF6]/50 transition-colors cursor-pointer shrink-0"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-[#FDE047]" />
            ) : (
              <Moon className="h-4 w-4 text-[#7C3AED]" />
            )}
          </button>

          {/* Primary Action */}
          <motion.button
            type="button"
            onClick={() => onOpenPortal('checkout')}
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 440, damping: 24 }}
            className="hidden sm:inline-flex px-4 py-2 rounded-full text-xs font-semibold text-white dark:text-black bg-zinc-950 dark:bg-white hover:bg-[#7C3AED] dark:hover:bg-[#E9D5FF] transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-[0_4px_20px_rgba(139,92,246,0.22)]"
          >
            {t.nav.cta}
          </motion.button>
        </div>
      </div>

      {/* Subtle Scroll Progress Hairline */}
      <motion.div
        aria-hidden="true"
        style={{ scaleX }}
        className="h-[1.5px] w-full origin-left bg-gradient-to-r from-[#7C3AED] via-[#C084FC] to-zinc-900/40 dark:to-white/90"
      />
    </motion.header>
  );
};
