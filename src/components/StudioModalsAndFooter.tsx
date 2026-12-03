import React from 'react';
import { motion } from 'motion/react';
import { useUi } from '../utils/i18n';

export const Footer: React.FC = () => {
  const { t } = useUi();

  return (
    <motion.footer
      initial={{ opacity: 0 }}
      whileInView={{ opacity: 1 }}
      viewport={{ once: true, amount: 0.3 }}
      transition={{ duration: 0.5 }}
      className="border-t border-black/10 dark:border-white/10 bg-[#FAFAFC] dark:bg-black text-zinc-500 dark:text-white/45 py-8 px-6 transition-colors duration-300"
    >
      <div className="mx-auto max-w-[1240px] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
        <div className="inline-flex flex-wrap items-center justify-center sm:justify-start gap-2.5 text-zinc-700 dark:text-white/80 font-semibold select-none">
          <img
            src="/SyncroByt.png"
            alt="SyncroByt logo"
            referrerPolicy="no-referrer"
            className="h-4 w-4 object-contain brightness-0 dark:invert"
          />
          <span>{t.footer.copyright}</span>
          <span className="text-zinc-400 dark:text-white/30">·</span>
          <span className="font-normal text-zinc-500 dark:text-white/50">{t.footer.madeIn}</span>
        </div>
        <nav aria-label="Footer Navigation" className="flex items-center gap-7">
          <a href="/updates/index.html" className="hover:text-zinc-950 dark:hover:text-white transition-colors">
            {t.nav.updates}
          </a>
          <a href="#modes" className="hover:text-zinc-950 dark:hover:text-white transition-colors">
            {t.nav.modes}
          </a>
          <a href="#license" className="hover:text-zinc-950 dark:hover:text-white transition-colors">
            {t.nav.license}
          </a>
          <a href="#faq" className="hover:text-zinc-950 dark:hover:text-white transition-colors">
            {t.nav.faq}
          </a>
        </nav>
      </div>
    </motion.footer>
  );
};
