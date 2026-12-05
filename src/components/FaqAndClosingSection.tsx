import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useUi } from '../utils/i18n';

const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const FaqAndClosingSection: React.FC = () => {
  const { t, christmas } = useUi();
  const [openId, setOpenId] = useState<string | null>(t.faqSection.items[0]?.id ?? null);

  const toggleItem = (id: string) => {
    setOpenId((prev) => (prev === id ? null : id));
  };

  return (
    <section
      id="faq"
      className="bg-[#FAFAFC] dark:bg-[#090608] text-zinc-950 dark:text-white mx-auto max-w-[780px] px-4 sm:px-8 py-16 sm:py-22 border-t border-black/10 dark:border-white/10 transition-colors duration-300"
    >
      <p
        className={`text-xs font-semibold mb-2 ${
          christmas ? 'text-[#E11D48] dark:text-[#FF7A90]' : 'text-[#7C3AED] dark:text-[#C084FC]'
        }`}
      >
        {t.faqSection.eyebrow}
      </p>
      <h2 className="text-2xl sm:text-3xl font-extrabold tracking-[-0.035em] text-zinc-950 dark:text-white mb-8">
        {t.faqSection.heading}
      </h2>

      <div className="divide-y divide-black/10 dark:divide-white/10 border-y border-black/10 dark:border-white/10">
        {t.faqSection.items.map((item) => {
          const isOpen = openId === item.id;
          return (
            <div key={item.id}>
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => toggleItem(item.id)}
                className="w-full py-4 flex items-center justify-between gap-4 text-start cursor-pointer group"
              >
                <span
                  className={`text-sm sm:text-base font-semibold text-zinc-950 dark:text-white transition-colors ${
                    christmas
                      ? 'group-hover:text-[#E11D48] dark:group-hover:text-[#FF7A90]'
                      : 'group-hover:text-[#7C3AED] dark:group-hover:text-[#E9D5FF]'
                  }`}
                >
                  {item.question}
                </span>
                <motion.span
                  animate={{ rotate: isOpen ? 180 : 0 }}
                  transition={{ type: 'spring', stiffness: 320, damping: 24 }}
                  className="shrink-0"
                >
                  <ChevronDown
                    className={`h-4 w-4 transition-colors ${
                      isOpen
                        ? christmas
                          ? 'text-[#E11D48] dark:text-[#FF7A90]'
                          : 'text-[#7C3AED] dark:text-[#C084FC]'
                        : 'text-zinc-400 dark:text-white/45'
                    }`}
                  />
                </motion.span>
              </button>

              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    key="answer"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
                    className="overflow-hidden"
                  >
                    <div className="pb-4 pe-6 text-sm text-zinc-600 dark:text-white/60 leading-relaxed">
                      {item.answer}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
    </section>
  );
};
