import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useUi } from '../utils/i18n';

const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const FaqAndClosingSection: React.FC = () => {
  const { t } = useUi();
  const [openId, setOpenId] = useState<string | null>(t.faqSection.items[0]?.id ?? null);

  const toggleItem = (id: string) => {
    setOpenId((prev) => (prev === id ? null : id));
  };

  return (
    <section
      id="faq"
      className="bg-[#FAFAFC] dark:bg-black text-zinc-950 dark:text-white mx-auto max-w-[820px] px-4 sm:px-8 py-20 sm:py-28 border-t border-black/10 dark:border-white/10 transition-colors duration-300"
    >
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.05 }}
        transition={{ duration: 0.5, ease: EASE_OUT_EXPO }}
      >
        <p className="text-xs font-semibold text-[#7C3AED] dark:text-[#C084FC] mb-3">
          {t.faqSection.eyebrow}
        </p>
        <h2 className="text-3xl sm:text-4xl font-extrabold tracking-[-0.035em] text-zinc-950 dark:text-white mb-10">
          {t.faqSection.heading}
        </h2>
      </motion.div>

      <div className="divide-y divide-black/10 dark:divide-white/10 border-y border-black/10 dark:border-white/10">
        {t.faqSection.items.map((item, idx) => {
          const isOpen = openId === item.id;
          return (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.05 }}
              transition={{ duration: 0.42, delay: idx * 0.05, ease: EASE_OUT_EXPO }}
            >
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => toggleItem(item.id)}
                className="w-full py-5 flex items-center justify-between gap-4 text-start cursor-pointer group"
              >
                <span className="text-sm sm:text-base font-semibold text-zinc-950 dark:text-white group-hover:text-[#7C3AED] dark:group-hover:text-[#E9D5FF] transition-colors">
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
                        ? 'text-[#7C3AED] dark:text-[#C084FC]'
                        : 'text-zinc-400 dark:text-white/45 group-hover:text-zinc-900 dark:group-hover:text-white/80'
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
                    transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
                    className="overflow-hidden"
                  >
                    <div className="pb-5 pe-8 text-sm text-zinc-600 dark:text-white/60 leading-relaxed">
                      {item.answer}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
};
