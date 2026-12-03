import React, { createContext, useContext, useEffect, useState } from 'react';
import type { StyleCategoryId, WallpaperModeId } from './lyricsEngine';

export type LangCode = 'en' | 'ku' | 'ar';
export type ThemeMode = 'dark' | 'light';

export interface LangMeta {
  code: LangCode;
  label: string;
  native: string;
  dir: 'ltr' | 'rtl';
}

export const LANGUAGES: LangMeta[] = [
  { code: 'en', label: 'EN', native: 'English', dir: 'ltr' },
  { code: 'ku', label: 'کوردی', native: 'کوردی (سۆرانی)', dir: 'rtl' },
  { code: 'ar', label: 'عربي', native: 'العربية', dir: 'rtl' },
];

export interface TranslationPack {
  nav: {
    modes: string;
    updates: string;
    license: string;
    faq: string;
    cta: string;
    switchToLight: string;
    switchToDark: string;
  };
  hero: {
    headlineTop: string[];
    headlineBottom: string[];
    subtitle: string;
    getSyncroByt: string;
    createAccount: string;
    myAccount: string;
    accountPossessive: (name: string) => string;
    tryAllModes: string;
    liveShowcase: string;
    features: [string, string, string, string];
  };
  preview: {
    sectionLabel: string;
    liveBadge: string;
    allModesCount: string;
  };
  modesSection: {
    eyebrow: string;
    heading: string;
    subheading: string;
    allFilter: string;
    categories: Record<StyleCategoryId, string>;
    active: string;
    preview: string;
    modeDesc: Record<WallpaperModeId, string>;
    bento: {
      c1Title: string;
      c1Body: string;
      c1DemoA: string;
      c1DemoB: string;
      c2Title: string;
      c2Body: string;
      c2Meta: string;
      c3Title: string;
      c3Body: string;
      c3Meta: string;
    };
  };
  licenseSection: {
    eyebrow: string;
    heading: string;
    oneTime: string;
    description: string;
    getWin: string;
    downloadUnavailable: string;
    payOnline: string;
    downloadBeforePayment: string;
  };
  faqSection: {
    eyebrow: string;
    heading: string;
    items: { id: string; question: string; answer: string }[];
  };
  footer: {
    copyright: string;
    madeIn: string;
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
      modes: 'Modes',
      updates: 'Updates',
      license: 'License',
      faq: 'FAQ',
      cta: 'Get SyncroByt',
      switchToLight: 'Switch to Light mode',
      switchToDark: 'Switch to Dark mode',
    },
    hero: {
      headlineTop: ['Lyrics', 'that', 'float'],
      headlineBottom: ['over', 'your', 'screen.'],
      subtitle:
        'Live click-through lyrics synced automatically from Spotify and Apple Music across 14 customizable visual modes. Built natively for Windows 10/11.',
      getSyncroByt: 'Get SyncroByt',
      createAccount: 'Create Account',
      myAccount: 'My Account',
      accountPossessive: (name) => `${name}'s Account`,
      tryAllModes: 'Explore all 14 modes',
      liveShowcase: 'Live Mode',
      features: [
        '14 Animated Modes',
        'Click-Through Overlay',
        'EN · کوردی · عربي + Custom Fonts',
        '< 2% GPU Engine',
      ],
    },
    preview: {
      sectionLabel: 'Interactive Desktop Preview',
      liveBadge: 'Live Sync',
      allModesCount: '14 Modes',
    },
    modesSection: {
      eyebrow: '14 Customizable Modes',
      heading: 'Built to blend into your desktop.',
      subheading:
        'Tap any of SyncroByt’s 14 modes below to watch it live on the stage above. Every mode is fully customizable with its own animations, fonts, colors, and placement.',
      allFilter: 'All 14 Modes',
      categories: {
        kinetic: 'Kinetic type',
        scenes: 'Motion scenes',
        phone: 'Phone screens',
        classic: 'SyncroByt',
      },
      active: 'Active',
      preview: 'Preview',
      modeDesc: {
        'kinetic-drift': 'Bold words drift in 3D space on the beat with custom entrances and emphasis.',
        'lens-pulse': 'A kinetic stack of words pulsing and bulging smoothly through an optical lens.',
        'kinetic-icons': 'Kinetic 3D lyrics paired with live word icons and a giant ambient backdrop glyph.',
        'lens-icons': 'Optical lens lyrics with reactive icons orbiting beside each word.',
        'code-flow': 'Your song typed live as code across Editor, Terminal, Classic, and Matrix themes.',
        'code-flow-icons': 'Live-typed code lyrics with animated icons popping beside each statement.',
        'luminous-vine': 'Bioluminescent vines weave across your screen, blooming flowers and fireflies on every word.',
        'web-slinger': 'Every word flies out as a silk web and splats into place with dynamic impact.',
        'constellation': 'Every word arrives with its own glowing star and linked chains under a living sky.',
        'pixel-run': 'A pixel hero runs, flips, and leaps across your lyrics right on the beat.',
        'text-thread': 'The song as a live phone message thread — each line typed into its own blooming bubble.',
        'glow': 'The line written word by word, kicking and glowing softly as each beat hits.',
        'movie-subtitle': 'A crisp, still cinema subtitle bar — the whole line at once with zero distraction.',
        'closed-captions': 'TV-style captions in customizable rounded boxes that roll up smoothly.',
      },
      bento: {
        c1Title: 'Click-Through Overlay',
        c1Body: 'Floats cleanly over your screen, wallpaper, or borderless games while passing every click right through to your work.',
        c1DemoA: 'floating cleanly',
        c1DemoB: 'over your screen',
        c2Title: 'Automatic Extraction',
        c2Body: 'Reads live Spotify or Apple Music playback locally and syncs word-level lyrics instantly with zero browser extensions.',
        c2Meta: 'Spotify & Apple Music · Local Sync',
        c3Title: 'Featherlight Engine',
        c3Body: 'Runs natively around 2% GPU with Eco, Balanced, and Smooth refresh modes, hiding automatically when music pauses.',
        c3Meta: '~2% GPU · Native Windows 10/11',
      },
    },
    licenseSection: {
      eyebrow: 'SyncroByt Desktop',
      heading: 'One app. Zero subscriptions.',
      oneTime: 'one-time',
      description:
        'Includes the Windows 10/11 installer, all 14 customizable lyric modes, full Kurdish & Arabic font support, and activation within 24 hours after payment.',
      getWin: 'Get for Windows',
      downloadUnavailable: 'Windows installer temporarily unavailable',
      payOnline: 'Pay online',
      downloadBeforePayment:
        'Sign up or sign in, send $3 via FIB, and wait up to 24 hours for admin activation to unlock your Windows download.',
    },
    faqSection: {
      eyebrow: 'FAQ',
      heading: 'Common questions',
      items: [
        {
          id: 'screen-overlay',
          question: 'Do the lyrics get in the way of clicking my apps or games?',
          answer:
            'Never. SyncroByt floats cleanly as a click-through overlay, so your mouse and keyboard pass straight through to whatever you are working on or playing. Press Ctrl+Alt+L anytime to toggle behind or above apps.',
        },
        {
          id: 'music-sources',
          question: 'Which music apps and languages are supported?',
          answer:
            'SyncroByt automatically extracts synced lyrics from Spotify (Free and Premium) and Apple Music with zero browser extensions. It includes built-in Kurdish Sorani, Arabic, and English typography.',
        },
        {
          id: 'pricing-model',
          question: 'Is SyncroByt a subscription?',
          answer:
            'No. A single $3 license is yours permanently and unlocks all 14 customizable modes, including Luminous Vine, Constellation, Text Thread, Code Flow, Kinetic Drift, and Lens Pulse.',
        },
        {
          id: 'gpu-usage',
          question: 'Does it affect battery life or gaming performance?',
          answer:
            'SyncroByt uses lightweight hardware rendering at around 2% GPU in Balanced mode (or Eco 20 fps for laptops) and pauses rendering completely when your music stops.',
        },
        {
          id: 'origin',
          question: 'Where is SyncroByt made?',
          answer:
            'SyncroByt is independently designed and engineered by AICE in Erbil, Kurdistan, built for listeners who want a cleaner, more expressive desktop.',
        },
      ],
    },
    footer: {
      copyright: '© 2026 SyncroByt by AICE',
      madeIn: 'Engineered in Erbil, Kurdistan',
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
      needAccountCheckout: 'Create an account or sign in first so your lifetime license key is saved permanently.',
      noLicenseYet: 'No active license on this account yet.',
      getLicenseNow: 'Get Lifetime License',
    },
  },

  ku: {
    nav: {
      modes: 'شێوازەکان',
      updates: 'نوێکردنەوە',
      license: 'مۆڵەت',
      faq: 'پرسیارەکان',
      cta: 'SyncroByt بەدەستبهێنە',
      switchToLight: 'گۆڕین بۆ دۆخی ڕووناک',
      switchToDark: 'گۆڕین بۆ دۆخی تاریک',
    },
    hero: {
      headlineTop: ['تێکستی', 'گۆرانی', 'بە زیندوویی'],
      headlineBottom: ['لەسەر', 'شاشەکەت', 'دەدرەوشێتەوە.'],
      subtitle:
        'تێکستی گۆرانی هاوکاتکراو بە شێوەی خۆکار لە Spotify و Apple Music بە ١٤ شێوازی جووڵاو و جوان بۆ ویندۆز ١٠/١١، بێ ئەوەی ڕێگری لە کلیککردن بکات.',
      getSyncroByt: 'SyncroByt بەدەستبهێنە',
      createAccount: 'هەژمار دروستبکە',
      myAccount: 'هەژمارەکەم',
      accountPossessive: (name) => `هەژماری ${name}`,
      tryAllModes: 'هەموو ١٤ شێوازەکە تاقیبکەرەوە',
      liveShowcase: 'شێوازی زیندوو',
      features: [
        '١٤ شێوازی جووڵاو',
        'چینی بێ ڕێگری کلیک',
        'کوردی · عربي · EN + فۆنتی خۆت',
        'کەمتر لە ٢٪ GPU',
      ],
    },
    preview: {
      sectionLabel: 'پێشبینینی زیندووی شاشە',
      liveBadge: 'هاوکاتکردنی زیندوو',
      allModesCount: '١٤ شێواز',
    },
    modesSection: {
      eyebrow: '١٤ شێوازی تایبەتمەند',
      heading: 'دیزاینکراوە بۆ جوانکردنی دێسکتۆپەکەت.',
      subheading:
        'کلیک لە هەر کام لە ١٤ شێوازەکەی SyncroByt بکە بۆ بینینی بە زیندوویی لە سەرەوە. هەموو شێوازێک جووڵە، فۆنت، ڕەنگ و شوێنی خۆی هەیە و بە تەواوی دەگۆڕدرێت.',
      allFilter: 'هەموو ١٤ شێوازەکە',
      categories: {
        kinetic: 'تایپی جووڵاو',
        scenes: 'دیمەنی جووڵاو',
        phone: 'شاشەی مۆبایل',
        classic: 'SyncroByt',
      },
      active: 'چالاکە',
      preview: 'پێشبینین',
      modeDesc: {
        'kinetic-drift': 'وشە گەورەکان بە شێوەی سێ ڕەهەندی لەگەڵ ڕیتمی گۆرانی دەجووڵێن و جەخت لە وشەکان دەکەن.',
        'lens-pulse': 'کۆمەڵێک وشە کە بە شێوەی هاوێنەی چاو (فیشئای) لە ناوەڕاستدا گەورە و بچووک دەبنەوە.',
        'kinetic-icons': 'تایپی جووڵاوی سێ ڕەهەندی لەگەڵ ئایکۆنی زیندوو و باکگراوندی سیمبول بۆ وشەکان.',
        'lens-icons': 'شێوازی هاوێنەی چاو لەگەڵ ئایکۆنی تایبەت کە بە دەوری وشەکاندا دەسووڕێنەوە.',
        'code-flow': 'گۆرانییەکەت وەک کۆدی پڕۆگرامسازی دەنووسرێتەوە لە شێوازی Editor و Terminal و Classic و Matrix.',
        'code-flow-icons': 'نووسینی تێکست وەک کۆد لەگەڵ دەرکەوتنی ئایکۆنی جووڵاو لە تەنیشت دێڕەکان.',
        'luminous-vine': 'لقی درەوشاوەی ڕووناک بەسەر شاشەکەتدا گەشە دەکات و لەگەڵ هەر وشەیەک گوڵ و پروشک دەپشکوێنێت.',
        'web-slinger': 'هەر وشەیەک وەک تۆڕی جاڵجاڵۆکە هەڵدەدرێتە سەر شاشە و بە هێزەوە دەچەسپێت.',
        'constellation': 'هەر وشەیەک لەگەڵ ئەستێرەیەکی درەوشاوە و هێڵی ئەستێرەیی لە ئاسمانێکی زیندوودا دەردەکەوێت.',
        'pixel-run': 'پاڵەوانێکی پێکسڵی بەسەر وشەکاندا ڕادەکات و لەگەڵ ڕیتمەکە باز دەدات.',
        'text-thread': 'گۆرانییەکە وەک چاتی نامەی مۆبایل — هەر دێڕێک لە بڵقی نامەی خۆیدا دەنووسرێت.',
        'glow': 'دێڕەکان وشە بە وشە دەنووسرێن و لەگەڵ گوتنی هەر وشەیەک بە نەرمی دەدرەوشێنەوە.',
        'movie-subtitle': 'ژێرنووسی فیلمی کلاسیک و سادە — هەموو دێڕەکە پێکەوە بێ هیچ جووڵەیەکی زیادە.',
        'closed-captions': 'ژێرنووسی تەلەفزیۆنی لە ناو سندوقی شەفافدا کە بە نەرمی بەرەو سەرەوە دەڕوات.',
      },
      bento: {
        c1Title: 'چینی بێ ڕێگری (Click-Through)',
        c1Body: 'بە نەرمی لەسەر شاشە و بەرنامە و یارییەکانت دەردەکەوێت بێ ئەوەی هیچ ڕێگرییەک لە ماوس و کیبۆرد بکات.',
        c1DemoA: 'بە نەرمی دەدرەوشێتەوە',
        c1DemoB: 'لەسەر شاشەکەت',
        c2Title: 'دەرهێنانی خۆکار',
        c2Body: 'بە شێوەی خۆکار لە Spotify و Apple Music گۆرانی دەناسێتەوە و تێکستەکان هاوکات دەکات بێ پێویستی بە هیچ زیادکراوێک.',
        c2Meta: 'Spotify و Apple Music · هاوکاتکردنی خۆکار',
        c3Title: 'بزوێنەری زۆر سووک',
        c3Body: 'بە نزیکەی ٢٪ کارتی گرافیک کار دەکات بە دۆخی Eco و Balanced و Smooth و کاتێک گۆرانی دەوەستێت خۆکار ون دەبێت.',
        c3Meta: '~٢٪ GPU · ویندۆز ١٠/١١',
      },
    },
    licenseSection: {
      eyebrow: 'SyncroByt Desktop',
      heading: 'یەک بەرنامە. بێ ئابوونەی مانگانە.',
      oneTime: 'تەنها یەکجار',
      description:
        'پێکدێت لە داگرتنی ویندۆز ١٠/١١، هەموو ١٤ شێوازە جووڵاوەکان، پشتگیری تەواوی فۆنتی کوردی و عەرەبی، و کاراکردن لە ماوەی ٢٤ کاتژمێردا دوای پارەدان.',
      getWin: 'داگرتن بۆ ویندۆز',
      downloadUnavailable: 'داگرتنی ویندۆز بە شێوەیەکی کاتی بەردەست نییە',
      payOnline: 'پارەدان بە ئۆنلاین',
      downloadBeforePayment:
        'هەژمار دروستبکە یان بچۆ ژوورەوە، ٣ دۆلار بە FIB بنێرە، و تا ٢٤ کاتژمێر چاوەڕێی کاراکردنی ئەدمین بکە بۆ کردنەوەی داگرتنی ویندۆز.',
    },
    faqSection: {
      eyebrow: 'پرسیارە باوەکان',
      heading: 'پرسیار و وەڵام',
      items: [
        {
          id: 'screen-overlay',
          question: 'ئایا تێکستەکان ڕێگری لە کلیککردن لەسەر بەرنامە و یارییەکانم دەکەن؟',
          answer:
            'هەرگیز. SyncroByt وەک چینێکی شەفاف و بێ ڕێگری کار دەکات، واتە ماوس و کیبۆرد ڕاستەوخۆ بە ناویدا تێدەپەڕن. هەر کاتێک بتەوێت بە Ctrl+Alt+L دەتوانیت بیبەیتە پشت بەرنامەکان.',
        },
        {
          id: 'music-sources',
          question: 'کام بەرنامەی مۆسیقا و زمانانە پشتگیری دەکرێن؟',
          answer:
            'SyncroByt بە خۆکار لە Spotify (خۆڕایی و پرێمیەم) و Apple Music کار دەکات بێ هیچ ئێکستێنشنێک. پشتگیری تەواوی فۆنتی کوردی سۆرانی، عەرەبی و ئینگلیزی دەکات.',
        },
        {
          id: 'pricing-model',
          question: 'ئایا SyncroByt ئابوونەی مانگانەی هەیە؟',
          answer:
            'نەخێر. بە تەنها ٣ دۆلار بۆ یەکجار مۆڵەتەکە بۆ هەمیشە هی خۆتە و هەموو ١٤ شێوازەکە لەوانە Luminous Vine، Constellation، Text Thread و Code Flow دەکاتەوە.',
        },
        {
          id: 'gpu-usage',
          question: 'ئایا کاریگەری لەسەر پاتری یان خێرایی یارییەکان دەبێت؟',
          answer:
            'SyncroByt زۆر سووکە و بە نزیکەی ٢٪ کارتی گرافیک کار دەکات و دۆخی Eco (20 fps)ـی هەیە بۆ لاپتۆپ و یاری، هەروەها کاتێک گۆرانی ڕادەوەستێت بە تەواوی دەوەستێت.',
        },
        {
          id: 'origin',
          question: 'SyncroByt لە کوێ دروستکراوە؟',
          answer:
            'SyncroByt بە سەربەخۆیی لە لایەن AICE لە هەولێر، کوردستان دیزاین و پەرەی پێدراوە بۆ گوێگرانی مۆسیقا کە دێسکتۆپێکی جوانتر و زیندووتریان دەوێت.',
        },
      ],
    },
    footer: {
      copyright: '© 2026 SyncroByt لە لایەن AICE',
      madeIn: 'دروستکراوە لە هەولێر، کوردستان',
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
      copyKey: 'کۆپیکردنی کلیل',
      copied: 'کۆپیکرا',
      downloadFor: 'داگرتن بۆ',
      downloaded: 'داگرتن دەستیپێکرد',
      choosePlatform: 'سیستەم هەڵبژێرە',
      alreadyHaveAccount: 'پێشتر هەژمارت هەیە؟ بچۆ ژوورەوە',
      needAccount: 'تازەیت لە SyncroByt؟ هەژمار دروستبکە',
      needAccountCheckout: 'سەرەتا هەژمارێک دروستبکە یان بچۆ ژوورەوە بۆ ئەوەی کلیلی مۆڵەتەکەت بە هەمیشەیی هەڵبگیرێت.',
      noLicenseYet: 'هێشتا هیچ مۆڵەتێکی چالاک لەسەر ئەم هەژمارە نییە.',
      getLicenseNow: 'مۆڵەتی هەمیشەیی بەدەستبهێنە',
    },
  },

  ar: {
    nav: {
      modes: 'الأنماط',
      updates: 'التحديثات',
      license: 'الترخيص',
      faq: 'الأسئلة',
      cta: 'احصل على SyncroByt',
      switchToLight: 'التبديل إلى الوضع الفاتح',
      switchToDark: 'التبديل إلى الوضع الداكن',
    },
    hero: {
      headlineTop: ['كلمات', 'تطفو', 'بأناقة'],
      headlineBottom: ['فوق', 'شاشتك', 'مباشرة.'],
      subtitle:
        'كلمات أغانٍ متزامنة تلقائياً من Spotify و Apple Music بـ 14 نمطاً بصرياً قابلاً للتخصيص الكامل لنظام Windows 10/11 دون اعتراض نقرات الماوس.',
      getSyncroByt: 'احصل على SyncroByt',
      createAccount: 'إنشاء حساب',
      myAccount: 'حسابي',
      accountPossessive: (name) => `حساب ${name}`,
      tryAllModes: 'استكشف جميع الأنماط الـ 14',
      liveShowcase: 'النمط المباشر',
      features: [
        '14 نمطاً متحركاً',
        'طبقة شفافة للنقر',
        'عربي · کوردی · EN + خطوطك الخاصة',
        'أقل من 2% GPU',
      ],
    },
    preview: {
      sectionLabel: 'معاينة حية لسطح المكتب',
      liveBadge: 'مزامنة فورية',
      allModesCount: '14 نمطاً',
    },
    modesSection: {
      eyebrow: '14 نمطاً قابلاً للتخصيص',
      heading: 'مصمم ليندمج بسلاسة مع سطح مكتبك.',
      subheading:
        'انقر على أي من أنماط SyncroByt الـ 14 أدناه لمشاهدته مباشرة على الشاشة أعلاه. كل نمط يمتلك حركاته وألوانه وخطوطه وإعداداته الخاصة.',
      allFilter: 'كل الأنماط (14)',
      categories: {
        kinetic: 'طباعة حركية',
        scenes: 'مشاهد متحركة',
        phone: 'شاشات الهاتف',
        classic: 'SyncroByt',
      },
      active: 'نشط',
      preview: 'معاينة',
      modeDesc: {
        'kinetic-drift': 'كلمات جريئة تطفو في فضاء ثلاثي الأبعاد مع الإيقاع وحركات دخول مخصصة.',
        'lens-pulse': 'تكدس حركي للكلمات يتمدد بسلاسة عبر عدسة بصرية نابضة مع اللحن.',
        'kinetic-icons': 'طباعة ثلاثية الأبعاد مقترنة بأيقونات حية ورمز خلفي عملاق لكل كلمة.',
        'lens-icons': 'كلمات العدسة البصرية مع أيقونات تفاعلية تدور بجانب كل كلمة.',
        'code-flow': 'تُكتب الأغنية مباشرة كشيفرة برمجية عبر أنماط Editor و Terminal و Classic و Matrix.',
        'code-flow-icons': 'كلمات برمجية حية مع أيقونات متحركة تظهر بجانب كل سطر.',
        'luminous-vine': 'أغصان مضيئة تنساب عبر الشاشة وتزهر بتلاتها وتطلق شرارات ضوئية مع كل كلمة.',
        'web-slinger': 'تندفع كل كلمة كشبكة حريرية وتلتصق بالشاشة بتأثير حركي ديناميكي.',
        'constellation': 'تصل كل كلمة مع نجمتها المتلألئة وسلاسل نجمية مترابطة في سماء حية.',
        'pixel-run': 'بطل بكسل يركض ويقفز فوق كلمات الأغنية تماماً على الإيقاع.',
        'text-thread': 'الأغنية كمحادثة رسائل هاتفية حية — كل سطر يُكتب داخل فقاعته المتفتحة.',
        'glow': 'السطر يُكتب كلمة بكلمة مع نبض وتوهج ناعم عند غناء كل كلمة.',
        'movie-subtitle': 'ترجمة سينمائية ثابتة ونقية — السطر كاملاً دفعة واحدة بلا تشتيت.',
        'closed-captions': 'ترجمة تلفزيونية داخل صناديق شفافة قابلة للتخصيص تصعد بسلاسة.',
      },
      bento: {
        c1Title: 'طبقة شفافة للنقر (Click-Through)',
        c1Body: 'تطفو بنعومة فوق شاشتك وتطبيقاتك وألعابك بينما تمر كل نقرات الماوس ولوحة المفاتيح مباشرة إلى عملك.',
        c1DemoA: 'تطفو بنعومة',
        c1DemoB: 'فوق شاشتك',
        c2Title: 'استخراج تلقائي فوري',
        c2Body: 'يقرأ تشغيل Spotify أو Apple Music محلياً ويزامن الكلمات كلمة بكلمة فوراً بدون أي إضافات للمتصفح.',
        c2Meta: 'Spotify و Apple Music · مزامنة محلية',
        c3Title: 'محرك فائق الخفة',
        c3Body: 'يعمل بكفاءة عالية بأقل من 2% من معالج الرسوميات مع أوضاع Eco و Balanced و Smooth ويختفي تلقائياً عند التوقف.',
        c3Meta: '~2% GPU · لنظام Windows 10/11',
      },
    },
    licenseSection: {
      eyebrow: 'SyncroByt لسطح المكتب',
      heading: 'تطبيق واحد. بلا اشتراكات.',
      oneTime: 'دفعة واحدة',
      description:
        'يتضمن مثبت Windows 10/11، جميع أنماط الكلمات الـ 14 القابلة للتخصيص، دعم كامل للخطوط العربية والكردية، والتفعيل خلال 24 ساعة بعد الدفع.',
      getWin: 'احصل على نسخة Windows',
      downloadUnavailable: 'تنزيل Windows غير متاح مؤقتًا',
      payOnline: 'ادفع عبر الإنترنت',
      downloadBeforePayment:
        'أنشئ حسابًا أو سجّل الدخول، ادفع 3 دولارات عبر FIB، وانتظر حتى 24 ساعة لتفعيل المسؤول وفتح تنزيل Windows.',
    },
    faqSection: {
      eyebrow: 'الأسئلة الشائعة',
      heading: 'أسئلة متكررة',
      items: [
        {
          id: 'screen-overlay',
          question: 'هل تعيق الكلمات النقر على تطبيقاتي أو ألعابي؟',
          answer:
            'أبداً. يعمل SyncroByt كطبقة عائمة شفافة للنقر، فتمر جميع نقرات الماوس ولوحة المفاتيح مباشرة إلى ما تعمل عليه. يمكنك التبديل خلف أو فوق التطبيقات في أي لحظة عبر Ctrl+Alt+L.',
        },
        {
          id: 'music-sources',
          question: 'ما هي تطبيقات الموسيقى واللغات المدعومة؟',
          answer:
            'يستخرج SyncroByt الكلمات المتزامنة تلقائياً من Spotify (المجاني والمدفوع) و Apple Music بدون إضافات متصفح، ويدعم الخطوط العربية والكردية والإنجليزية بسلاسة.',
        },
        {
          id: 'pricing-model',
          question: 'هل SyncroByt باشتراك شهري؟',
          answer:
            'لا. ترخيص واحد بقيمة 3 دولارات فقط يدوم مدى الحياة ويفتح جميع الأنماط الـ 14 بما فيها Luminous Vine و Constellation و Text Thread و Code Flow.',
        },
        {
          id: 'gpu-usage',
          question: 'هل يؤثر على البطارية أو أداء الألعاب؟',
          answer:
            'يعتمد SyncroByt على عرض خفيف جداً يستهلك نحو 2% من البطاقة الرسومية مع وضع Eco (20 إطاراً) للأجهزة المحمولة والألعاب، ويتوقف تماماً عند إيقاف الموسيقى.',
        },
        {
          id: 'origin',
          question: 'أين تم تطوير SyncroByt؟',
          answer:
            'تم تصميم وتطوير SyncroByt بشكل مستقل من قبل AICE في أربيل، كردستان، لعشاق الموسيقى الذين يرغبون بسطح مكتب أكثر جمالاً وتعبيرًا.',
        },
      ],
    },
    footer: {
      copyright: '© 2026 SyncroByt من AICE',
      madeIn: 'صُمم وطُوّر في أربيل، كردستان',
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
      alreadyHaveAccount: 'لديك حساب بالفعل؟ سجل الدخول',
      needAccount: 'جديد في SyncroByt؟ أنشئ حساباً',
      needAccountCheckout: 'أنشئ حساباً أو سجل الدخول أولاً لحفظ مفتاح الترخيص الدائم الخاص بك.',
      noLicenseYet: 'لا يوجد ترخيص نشط على هذا الحساب بعد.',
      getLicenseNow: 'احصل على الترخيص الدائم',
    },
  },
};

interface UiContextValue {
  lang: LangCode;
  setLang: (lang: LangCode) => void;
  t: TranslationPack;
  isRtl: boolean;
  theme: ThemeMode;
  toggleTheme: () => void;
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

  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = window.localStorage.getItem('syncrobyt_theme');
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {}
    return 'dark';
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

  const setLang = (next: LangCode) => setLangState(next);
  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));

  return React.createElement(
    UiContext.Provider,
    {
      value: {
        lang,
        setLang,
        t: TRANSLATIONS[lang],
        isRtl: lang !== 'en',
        theme,
        toggleTheme,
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
