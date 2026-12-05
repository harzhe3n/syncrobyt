import React, { createContext, useContext, useEffect, useState } from 'react';
import type { StyleCategoryId } from './lyricsEngine';

export type LangCode = 'en' | 'ku' | 'ar';
export type ThemeMode = 'dark' | 'light';

/** Seasonal Christmas theme default switch (matches SyncroByt-Rust/src/ui/christmas_theme.rs). */
export const CHRISTMAS_DEFAULT_ENABLED = true;

export interface LangMeta {
  code: LangCode;
  label: string;
  native: string;
  dir: 'ltr' | 'rtl';
}

export const LANGUAGES: LangMeta[] = [
  { code: 'en', label: 'EN', native: 'English', dir: 'ltr' },
  { code: 'ku', label: 'کوردی', native: 'کوردی', dir: 'rtl' },
  { code: 'ar', label: 'عربي', native: 'العربية', dir: 'rtl' },
];

export interface TranslationPack {
  nav: {
    styles: string;
    license: string;
    faq: string;
    cta: string;
    switchToLight: string;
    switchToDark: string;
    toggleChristmas: string;
  };
  hero: {
    badge: string;
    headlineTop: string;
    headlineBottom: string;
    subtitle: string;
    createAccount: string;
    myAccount: string;
    accountPossessive: (name: string) => string;
    exploreStyles: string;
    tutorialLabel: string;
    appPreviewLabel: string;
  };
  stylesSection: {
    eyebrow: string;
    heading: string;
    allFilter: string;
    holidayTag: string;
    newTag: string;
    categories: Record<StyleCategoryId, string>;
    highlights: [
      { title: string; meta: string },
      { title: string; meta: string },
      { title: string; meta: string },
    ];
  };
  licenseSection: {
    eyebrow: string;
    heading: string;
    oneTime: string;
    description: string;
    getWin: string;
    payOnline: string;
    downloadBeforePayment: string;
  };
  faqSection: {
    eyebrow: string;
    heading: string;
    items: { id: string; question: string; answer: string }[];
  };
  footer: {
    poweredBy: string;
    copyright: string;
  };
  modal: {
    createAccount: string;
    signIn: string;
    checkout: string;
    myAccount: string;
    fullName: string;
    email: string;
    phoneNumber: string;
    password: string;
    signOut: string;
    completeOrder: string;
    oneTimeLicense: string;
    activeLicense: string;
    copyKey: string;
    copied: string;
    downloadFor: string;
    downloaded: string;
    choosePlatform: string;
    alreadyHaveAccount: string;
    needAccount: string;
    needAccountCheckout: string;
    noLicenseYet: string;
    getLicenseNow: string;
  };
}

export const TRANSLATIONS: Record<LangCode, TranslationPack> = {
  en: {
    nav: {
      styles: 'Styles',
      license: 'License',
      faq: 'FAQ',
      cta: 'Get SyncroByt',
      switchToLight: 'Light theme',
      switchToDark: 'Dark theme',
      toggleChristmas: 'Christmas theme',
    },
    hero: {
      badge: 'Christmas Edition',
      headlineTop: 'Lyrics over',
      headlineBottom: 'your screen.',
      subtitle: 'Live lyrics for Spotify & Apple Music on Windows.',
      createAccount: 'Account',
      myAccount: 'My Account',
      accountPossessive: (name) => name,
      exploreStyles: '19 Styles',
      tutorialLabel: 'Quick Tutorial',
      appPreviewLabel: 'Live App Style',
    },
    stylesSection: {
      eyebrow: '19 Styles',
      heading: 'Every song, your style.',
      allFilter: 'All',
      holidayTag: 'Holiday',
      newTag: 'New',
      categories: {
        kinetic: 'Kinetic',
        scenes: 'Scenes',
        phone: 'Phone',
        classic: 'Classic',
      },
      highlights: [
        { title: 'Click-Through', meta: 'Never blocks apps or games' },
        { title: 'Auto-Sync', meta: 'Spotify & Apple Music' },
        { title: '~2% GPU', meta: 'Native Windows 10/11' },
      ],
    },
    licenseSection: {
      eyebrow: 'Windows 10/11',
      heading: 'Lifetime License.',
      oneTime: 'one-time',
      description: 'All 19 styles · EN / کوردی / عربي · Zero subscriptions.',
      getWin: 'Download for Windows',
      payOnline: 'Get License',
      downloadBeforePayment:
        'Sign in, pay $3 via FIB, and unlock your Windows download once activated.',
    },
    faqSection: {
      eyebrow: 'FAQ',
      heading: 'Quick answers',
      items: [
        {
          id: 'screen-overlay',
          question: 'Does it block mouse clicks?',
          answer: 'No. SyncroByt is fully click-through. Press Ctrl+Alt+L anytime to toggle layering.',
        },
        {
          id: 'music-sources',
          question: 'Which music apps work?',
          answer: 'Spotify (Free & Premium) and Apple Music — with built-in English, Kurdish, and Arabic fonts.',
        },
        {
          id: 'pricing-model',
          question: 'Is it a subscription?',
          answer: 'No. One $3 payment unlocks all 19 styles permanently.',
        },
        {
          id: 'gpu-usage',
          question: 'Does it slow down games?',
          answer: 'Runs natively at ~2% GPU and pauses automatically when music stops.',
        },
        {
          id: 'origin',
          question: 'Who built SyncroByt?',
          answer: 'Engineered by AICE and VAYNO in Erbil, Kurdistan.',
        },
      ],
    },
    footer: {
      poweredBy: 'Powered by',
      copyright: '© 2026 SyncroByt',
    },
    modal: {
      createAccount: 'Create Account',
      signIn: 'Sign In',
      checkout: 'Checkout',
      myAccount: 'My Account',
      fullName: 'Full name',
      email: 'Email address',
      phoneNumber: 'Phone number',
      password: 'Password',
      signOut: 'Sign Out',
      completeOrder: 'Complete Purchase',
      oneTimeLicense: 'Lifetime Desktop License',
      activeLicense: 'Active License Key',
      copyKey: 'Copy key',
      copied: 'Copied',
      downloadFor: 'Download for',
      downloaded: 'Download started',
      choosePlatform: 'Choose platform',
      alreadyHaveAccount: 'Already have an account? Sign in',
      needAccount: 'New to SyncroByt? Create an account',
      needAccountCheckout: 'Sign in or create an account to save your lifetime license.',
      noLicenseYet: 'No active license yet.',
      getLicenseNow: 'Get License',
    },
  },

  ku: {
    nav: {
      styles: 'شێوازەکان',
      license: 'مۆڵەت',
      faq: 'پرسیارەکان',
      cta: 'بەدەستیهێنە',
      switchToLight: 'ڕووناک',
      switchToDark: 'تاریک',
      toggleChristmas: 'تیمی کریسمس',
    },
    hero: {
      badge: 'وەشانی کریسمس',
      headlineTop: 'تێکستی گۆرانی',
      headlineBottom: 'لەسەر شاشەکەت.',
      subtitle: 'هاوکاتکردنی زیندوو بۆ Spotify و Apple Music لەسەر ویندۆز.',
      createAccount: 'هەژمار',
      myAccount: 'هەژمارەکەم',
      accountPossessive: (name) => name,
      exploreStyles: '١٩ شێواز',
      tutorialLabel: 'ڤیدیۆی فێرکاری',
      appPreviewLabel: 'جووڵەی بەرنامە',
    },
    stylesSection: {
      eyebrow: '١٩ شێواز',
      heading: 'هەر گۆرانییەک بە شێوازی خۆت.',
      allFilter: 'هەمووی',
      holidayTag: 'کریسمس',
      newTag: 'تازە',
      categories: {
        kinetic: 'جووڵاو',
        scenes: 'دیمەن',
        phone: 'مۆبایل',
        classic: 'کلاسیک',
      },
      highlights: [
        { title: 'بێ ڕێگری کلیک', meta: 'ڕێگری لە بەرنامە و یاری ناکات' },
        { title: 'هاوکاتکردنی خۆکار', meta: 'Spotify و Apple Music' },
        { title: '~٢٪ GPU', meta: 'ویندۆز ١٠/١١' },
      ],
    },
    licenseSection: {
      eyebrow: 'ویندۆز ١٠/١١',
      heading: 'مۆڵەتی هەمیشەیی.',
      oneTime: 'تەنها یەکجار',
      description: 'هەموو ١٩ شێوازەکە · کوردی / عربي / EN · بێ ئابوونە.',
      getWin: 'داگرتن بۆ ویندۆز',
      payOnline: 'مۆڵەت بەدەستبهێنە',
      downloadBeforePayment:
        'بچۆ ژوورەوە، ٣ دۆلار بە FIB بنێرە، و دوای کاراکردن داگرتنی ویندۆز دەکرێتەوە.',
    },
    faqSection: {
      eyebrow: 'پرسیارەکان',
      heading: 'وەڵامە خێراکان',
      items: [
        {
          id: 'screen-overlay',
          question: 'ئایا ڕێگری لە کلیک دەکات؟',
          answer: 'نەخێر، بە تەواوی شەفافە بۆ کلیک. بە Ctrl+Alt+L شوێنی چینەکە دەگۆڕیت.',
        },
        {
          id: 'music-sources',
          question: 'کام بەرنامانە کار دەکەن؟',
          answer: 'Spotify و Apple Music لەگەڵ فۆنتی کوردی، عەرەبی و ئینگلیزی.',
        },
        {
          id: 'pricing-model',
          question: 'ئایا ئابوونەی مانگانەی هەیە؟',
          answer: 'نەخێر، تەنها ٣ دۆلار بۆ یەکجار هەموو ١٩ شێوازەکە بۆ هەمیشە دەکاتەوە.',
        },
        {
          id: 'gpu-usage',
          question: 'ئایا یارییەکان خاو دەکاتەوە؟',
          answer: 'تەنها نزیکەی ٢٪ GPU بەکاردەهێنێت و کاتێک گۆرانی دەوەستێت خۆکار دەوەستێت.',
        },
        {
          id: 'origin',
          question: 'کێ SyncroBytـی دروستکردووە؟',
          answer: 'لە لایەن AICE و VAYNO لە هەولێر، کوردستان پەرەی پێدراوە.',
        },
      ],
    },
    footer: {
      poweredBy: 'بە پشتگیری',
      copyright: '© 2026 SyncroByt',
    },
    modal: {
      createAccount: 'دروستکردنی هەژمار',
      signIn: 'چوونەژوورەوە',
      checkout: 'کڕین',
      myAccount: 'هەژمارەکەم',
      fullName: 'ناوی تەواو',
      email: 'ئیمەیڵ',
      phoneNumber: 'ژمارەی مۆبایل',
      password: 'وشەی نهێنی',
      signOut: 'چوونەدەرەوە',
      completeOrder: 'تەواوکردنی کڕین',
      oneTimeLicense: 'مۆڵەتی هەمیشەیی دێسکتۆپ',
      activeLicense: 'کلیلی مۆڵەتی چالاک',
      copyKey: 'کۆپیکردن',
      copied: 'کۆپیکرا',
      downloadFor: 'داگرتن بۆ',
      downloaded: 'داگرتن دەستیپێکرد',
      choosePlatform: 'سیستەم هەڵبژێرە',
      alreadyHaveAccount: 'پێشتر هەژمارت هەیە؟ بچۆ ژوورەوە',
      needAccount: 'تازەیت؟ هەژمار دروستبکە',
      needAccountCheckout: 'بچۆ ژوورەوە بۆ هەڵگرتنی مۆڵەتە هەمیشەییەکەت.',
      noLicenseYet: 'هێشتا هیچ مۆڵەتێکی چالاک نییە.',
      getLicenseNow: 'مۆڵەت بەدەستبهێنە',
    },
  },

  ar: {
    nav: {
      styles: 'الأنماط',
      license: 'الترخيص',
      faq: 'الأسئلة',
      cta: 'احصل عليه',
      switchToLight: 'الوضع الفاتح',
      switchToDark: 'الوضع الداكن',
      toggleChristmas: 'ثيم الكريسماس',
    },
    hero: {
      badge: 'إصدار الكريسماس',
      headlineTop: 'كلمات تطفو',
      headlineBottom: 'فوق شاشتك.',
      subtitle: 'مزامنة فورية مع Spotify و Apple Music لنظام Windows.',
      createAccount: 'الحساب',
      myAccount: 'حسابي',
      accountPossessive: (name) => name,
      exploreStyles: '19 نمطاً',
      tutorialLabel: 'فيديو الشرح',
      appPreviewLabel: 'حركة التطبيق',
    },
    stylesSection: {
      eyebrow: '19 نمطاً',
      heading: 'كل أغنية بأسلوبك.',
      allFilter: 'الكل',
      holidayTag: 'موسمي',
      newTag: 'جديد',
      categories: {
        kinetic: 'حركي',
        scenes: 'مشاهد',
        phone: 'هاتف',
        classic: 'كلاسيكي',
      },
      highlights: [
        { title: 'شفاف للنقر', meta: 'لا يعيق التطبيقات أو الألعاب' },
        { title: 'مزامنة تلقائية', meta: 'Spotify و Apple Music' },
        { title: '~2% GPU', meta: 'لنظام Windows 10/11' },
      ],
    },
    licenseSection: {
      eyebrow: 'Windows 10/11',
      heading: 'ترخيص مدى الحياة.',
      oneTime: 'دفعة واحدة',
      description: 'جميع الأنماط الـ 19 · عربي / کوردی / EN · بلا اشتراكات.',
      getWin: 'تحميل لنظام Windows',
      payOnline: 'احصل على الترخيص',
      downloadBeforePayment:
        'سجّل الدخول، ادفع 3 دولارات عبر FIB، وافتح تحميل Windows فور التفعيل.',
    },
    faqSection: {
      eyebrow: 'الأسئلة',
      heading: 'إجابات سريعة',
      items: [
        {
          id: 'screen-overlay',
          question: 'هل يعيق النقر بالماوس؟',
          answer: 'لا، الطبقة شفافة للنقر بالكامل. اضغط Ctrl+Alt+L للتبديل في أي وقت.',
        },
        {
          id: 'music-sources',
          question: 'ما التطبيقات المدعومة؟',
          answer: 'Spotify و Apple Music مع خطوط عربية وكردية وإنجليزية مدمجة.',
        },
        {
          id: 'pricing-model',
          question: 'هل هو اشتراك شهري؟',
          answer: 'لا، دفعة واحدة بقيمة 3 دولارات تفتح جميع الأنماط الـ 19 مدى الحياة.',
        },
        {
          id: 'gpu-usage',
          question: 'هل يؤثر على الألعاب؟',
          answer: 'يستهلك نحو 2% فقط من البطاقة الرسومية ويتوقف تلقائياً عند إيقاف الموسيقى.',
        },
        {
          id: 'origin',
          question: 'من طوّر SyncroByt؟',
          answer: 'صُمم وطُوّر بواسطة AICE و VAYNO في أربيل، كردستان.',
        },
      ],
    },
    footer: {
      poweredBy: 'بدعم من',
      copyright: '© 2026 SyncroByt',
    },
    modal: {
      createAccount: 'إنشاء حساب',
      signIn: 'تسجيل الدخول',
      checkout: 'الدفع',
      myAccount: 'حسابي',
      fullName: 'الاسم الكامل',
      email: 'البريد الإلكتروني',
      phoneNumber: 'رقم الهاتف',
      password: 'كلمة المرور',
      signOut: 'تسجيل الخروج',
      completeOrder: 'إتمام الشراء',
      oneTimeLicense: 'ترخيص مدى الحياة لسطح المكتب',
      activeLicense: 'مفتاح الترخيص النشط',
      copyKey: 'نسخ المفتاح',
      copied: 'تم النسخ',
      downloadFor: 'تحميل لنظام',
      downloaded: 'بدأ التحميل',
      choosePlatform: 'اختر النظام',
      alreadyHaveAccount: 'لديك حساب؟ سجل الدخول',
      needAccount: 'جديد هنا؟ أنشئ حساباً',
      needAccountCheckout: 'سجل الدخول أو أنشئ حساباً لحفظ ترخيصك الدائم.',
      noLicenseYet: 'لا يوجد ترخيص نشط بعد.',
      getLicenseNow: 'احصل على الترخيص',
    },
  },
};

interface UiContextValue {
  lang: LangCode;
  setLang: (lang: LangCode) => void;
  langSwitchCount: number;
  t: TranslationPack;
  isRtl: boolean;
  theme: ThemeMode;
  toggleTheme: () => void;
  christmas: boolean;
  toggleChristmas: () => void;
}

const UiContext = createContext<UiContextValue | null>(null);

export const UiProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<LangCode>(() => {
    try {
      const saved = window.localStorage.getItem('syncrobyt_lang');
      if (saved === 'en' || saved === 'ku' || saved === 'ar') return saved;
    } catch {}
    return 'en';
  });

  const [langSwitchCount, setLangSwitchCount] = useState(0);

  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = window.localStorage.getItem('syncrobyt_theme');
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {}
    return 'dark';
  });

  const [christmas, setChristmas] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem('syncrobyt_christmas');
      if (saved === '1') return true;
      if (saved === '0') return false;
    } catch {}
    return CHRISTMAS_DEFAULT_ENABLED;
  });

  useEffect(() => {
    const meta = LANGUAGES.find((l) => l.code === lang) ?? LANGUAGES[0];
    document.documentElement.lang = meta.code;
    document.documentElement.dir = meta.dir;
    try {
      window.localStorage.setItem('syncrobyt_lang', lang);
    } catch {}
  }, [lang]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem('syncrobyt_theme', theme);
    } catch {}
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    if (christmas) {
      root.classList.add('christmas');
    } else {
      root.classList.remove('christmas');
    }
    try {
      window.localStorage.setItem('syncrobyt_christmas', christmas ? '1' : '0');
    } catch {}
  }, [christmas]);

  const setLang = (next: LangCode) => {
    if (next === lang) return;
    setLangState(next);
    setLangSwitchCount((c) => c + 1);
  };
  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  const toggleChristmas = () => setChristmas((prev) => !prev);

  return React.createElement(
    UiContext.Provider,
    {
      value: {
        lang,
        setLang,
        langSwitchCount,
        t: TRANSLATIONS[lang],
        isRtl: lang !== 'en',
        theme,
        toggleTheme,
        christmas,
        toggleChristmas,
      },
    },
    children
  );
};

export function useUi(): UiContextValue {
  const ctx = useContext(UiContext);
  if (!ctx) throw new Error('useUi must be used inside UiProvider');
  return ctx;
}
