import type {
  ApplianceId,
  DietaryPreference,
  LanguageCode,
  PantryMode,
  PresetId,
  SpiceLevel,
} from '../types';

export interface Translations {
  splash: {
    subtitle: string;
    enterPrompt: string;
  };
  nav: {
    workspace: string;
    profile: string;
    saved: string;
    howItWorks: string;
    adaptVideo: string;
    openMenu: string;
    closeMenu: string;
  };
  hero: {
    kicker: string;
    headline: string;
    subhead: string;
    modeYoutube: string;
    modeNotes: string;
    urlPlaceholder: string;
    notesPlaceholder: string;
    adaptButton: string;
    adaptingButton: string;
    activeSetupLabel: string;
    servingsUnit: string;
    configTitle: string;
    fullProfileLink: string;
    activeEquipmentLabel: string;
    capabilities: Array<{ num: string; title: string; desc: string }>;
  };
  presets: Record<Exclude<PresetId, 'custom'>, { name: string; desc: string }>;
  appliances: Record<ApplianceId, string>;
  spiceLevels: Record<SpiceLevel, string>;
  dietaryOptions: Record<DietaryPreference, string>;
  pantryModes: Record<PantryMode, { title: string; desc: string }>;
  workspace: {
    emptyTitle: string;
    emptyDesc: string;
    pasteLinkBtn: string;
    configureSetupLink: string;
    loadingBanner: string;
    minSuffix: string;
    sourceVideo: string;
    servingsLabel: string;
    saveRecipe: string;
    savedRecipe: string;
    handsFreeBtn: string;
    ingredientsTab: string;
    swapsTab: string;
    readyCount: (checked: number, total: number) => string;
    swappedFrom: string;
    swapBtn: string;
    findingSwaps: string;
    applySwap: string;
    cancelSwap: string;
    noSwapsMade: string;
    adaptationTypes: Record<'ingredient' | 'appliance' | 'dietary' | 'spice', string>;
    stepOf: (current: number, total: number) => string;
    compareOriginal: string;
    showAdapted: string;
    originalLabel: string;
    heatAndPan: string;
    doneCue: string;
    talkHandsFree: string;
    previous: string;
    nextStep: string;
    finishStep: string;
    askAboutStep: (stepNum: number) => string;
    quickQuestionsLabel: string;
    noDoubtsYet: string;
    doubtPlaceholder: string;
    askBtn: string;
    thinkingBtn: string;
    stepBadge: (n: number) => string;
  };
  timer: {
    label: string;
    start: string;
    pause: string;
    restart: string;
    addMinute: string;
    reset: string;
    done: string;
  };
  profile: {
    sectionKicker: string;
    sectionTitle: string;
    sectionDesc: string;
    readaptBtn: string;
    card1Title: string;
    presetsLabel: string;
    appliancesLabel: string;
    atLeastOneHint: string;
    card2Title: string;
    languageLabel: string;
    spiceLabel: string;
    dietaryLabel: string;
    portionsLabel: string;
    soloSuffix: string;
    pantryLabel: string;
  };
  saved: {
    sectionKicker: string;
    sectionTitle: string;
    emptyTitle: string;
    emptyDesc: string;
    stepsSuffix: string;
    openInWorkspace: string;
    currentlyOpen: string;
    deleteAria: string;
  };
  howItWorks: {
    sectionKicker: string;
    sectionTitle: string;
    card1Title: string;
    card1Desc: string;
    card1Rows: Array<{ from: string; to: string; note: string }>;
    card2Title: string;
    card2Desc: string;
    card2Rows: Array<{ from: string; to: string; note: string }>;
  };
  footer: {
    tagline: string;
  };
  cookMode: {
    connecting: string;
    speaking: string;
    listening: string;
    paused: string;
    exit: string;
    stepLabel: (current: number, total: number) => string;
    servingsLabel: (n: number) => string;
    voiceAssistantTitle: string;
    youSaid: string;
    assistantSaid: string;
    waitingVoice: string;
    retryMic: string;
    muteMic: string;
    unmuteMic: string;
    topIngredients: string;
    hintsLabel: string;
    hints: string[];
    micPermissionError: string;
    connectionError: string;
  };
}

export const TRANSLATIONS: Record<LanguageCode, Translations> = {
  en: {
    splash: {
      subtitle: 'Interactive YouTube Kitchen Studio',
      enterPrompt: 'Click anywhere to enter',
    },
    nav: {
      workspace: 'Workspace',
      profile: 'Kitchen Profile',
      saved: 'Saved Recipes',
      howItWorks: 'How It Works',
      adaptVideo: 'Adapt a Video',
      openMenu: 'Open navigation menu',
      closeMenu: 'Close navigation menu',
    },
    hero: {
      kicker: 'Personalized Kitchen Studio',
      headline: 'Cook from any YouTube video without pausing or rewinding.',
      subhead:
        'Paste any cooking video link or rough recipe notes. RasoiAI rewrites every step for your exact appliances, spice tolerance, dietary rules, and Indian pantry — with hands-free voice control.',
      modeYoutube: 'YouTube Video Link',
      modeNotes: 'Paste Recipe Notes',
      urlPlaceholder: 'https://www.youtube.com/watch?v=...',
      notesPlaceholder: 'Paste ingredients, rough steps, or a recipe snippet here...',
      adaptButton: 'Adapt Recipe',
      adaptingButton: 'Adapting Recipe...',
      activeSetupLabel: 'Active setup:',
      servingsUnit: 'servings',
      configTitle: 'Active Kitchen Configuration',
      fullProfileLink: 'Full Profile',
      activeEquipmentLabel: 'Active equipment',
      capabilities: [
        {
          num: '01.',
          title: 'YouTube Link Extraction',
          desc: 'Pulls video details and captions directly into clean, sequential steps.',
        },
        {
          num: '02.',
          title: 'Indian Pantry Swaps',
          desc: 'Translates imported or hard-to-find items into everyday kitchen staples.',
        },
        {
          num: '03.',
          title: 'Appliance Adaptation',
          desc: 'Rewrites oven, flame, or mixer instructions for induction and kadhai setups.',
        },
        {
          num: '04.',
          title: 'Zero-Touch Voice Mode',
          desc: 'Navigate steps, run timers, and scale portions by voice while cooking.',
        },
      ],
    },
    presets: {
      'hostel-induction': {
        name: 'Hostel / PG Setup',
        desc: 'Induction cooktop, electric kettle, and heavy kadhai.',
      },
      'bachelor-studio': {
        name: 'Bachelor Studio',
        desc: 'Induction, gas stove, pressure cooker, kadhai, and microwave.',
      },
      'full-home': {
        name: 'Full Home Kitchen',
        desc: 'Gas stove, pressure cooker, kadhai, microwave, mixer, and oven.',
      },
    },
    appliances: {
      induction: 'Induction Cooktop',
      'gas-stove': 'Gas Stove',
      kettle: 'Electric Kettle',
      'pressure-cooker': 'Pressure Cooker',
      kadhai: 'Heavy Kadhai / Pan',
      microwave: 'Microwave',
      mixer: 'Mixer / Grinder',
      oven: 'Oven / Air Fryer',
    },
    spiceLevels: {
      mild: 'Mild',
      medium: 'Medium',
      'desi-spicy': 'Desi Spicy',
      'extra-hot': 'Extra Hot',
    },
    dietaryOptions: {
      none: 'No Restrictions',
      vegetarian: 'Vegetarian',
      eggetarian: 'Eggetarian',
      vegan: 'Vegan',
      jain: 'Jain (No Onion/Garlic)',
      'high-protein': 'High Protein',
      'gluten-free': 'Gluten-Free',
    },
    pantryModes: {
      'indian-swaps': {
        title: 'Indian Pantry Swaps',
        desc: 'Swap imported or exotic items with everyday Indian staples.',
      },
      'budget-hostel': {
        title: 'Budget Hostel Mode',
        desc: 'Minimal, affordable ingredients with zero leftover waste.',
      },
      original: {
        title: 'Original Pantry',
        desc: 'Keep original ingredients unless dietary rules require a change.',
      },
    },
    workspace: {
      emptyTitle: 'Your kitchen studio is ready',
      emptyDesc:
        'Paste any YouTube cooking video link above to build an adapted step-by-step recipe with smart timers and hands-free guidance.',
      pasteLinkBtn: 'Paste YouTube Link',
      configureSetupLink: 'Configure Kitchen Setup',
      loadingBanner: 'Analyzing video context and adapting ingredients, heat cues, and steps for your kitchen...',
      minSuffix: 'min',
      sourceVideo: 'Source video',
      servingsLabel: 'Servings',
      saveRecipe: 'Save Recipe',
      savedRecipe: 'Saved',
      handsFreeBtn: 'Hands-Free Voice Mode',
      ingredientsTab: 'Ingredients',
      swapsTab: 'Swaps Made',
      readyCount: (checked, total) => `${checked}/${total} ready`,
      swappedFrom: 'Swapped from',
      swapBtn: 'Swap',
      findingSwaps: 'Finding substitutes...',
      applySwap: 'Use this',
      cancelSwap: 'Close',
      noSwapsMade: 'No swaps were required — this recipe already fits your active kitchen profile.',
      adaptationTypes: {
        ingredient: 'Pantry',
        appliance: 'Appliance',
        dietary: 'Dietary',
        spice: 'Spice',
      },
      stepOf: (current, total) => `Step ${current} of ${total}`,
      compareOriginal: 'Compare Original',
      showAdapted: 'Show Adapted',
      originalLabel: 'Original instruction',
      heatAndPan: 'Heat & Pan',
      doneCue: 'Done cue',
      talkHandsFree: 'Talk Hands-Free (Zero Touch)',
      previous: 'Previous',
      nextStep: 'Next Step',
      finishStep: 'Complete Step',
      askAboutStep: (n) => `Ask About Step ${n}`,
      quickQuestionsLabel: 'Common doubts for this step',
      noDoubtsYet: 'Tap a quick question above or ask anything if something looks too thick, sticks to the pan, or needs a rescue.',
      doubtPlaceholder: 'e.g. Sauce is sticking on 800W — what should I do?',
      askBtn: 'Ask',
      thinkingBtn: 'Checking...',
      stepBadge: (n) => `Step ${n}`,
    },
    timer: {
      label: 'Step Timer',
      start: 'Start',
      pause: 'Pause',
      restart: 'Restart',
      addMinute: '+1m',
      reset: 'Reset',
      done: 'Time up',
    },
    profile: {
      sectionKicker: 'Kitchen Profile',
      sectionTitle: 'Tailor every recipe to your exact setup',
      sectionDesc:
        'Your appliances, language, spice level, and pantry style are saved locally and applied automatically to every adaptation.',
      readaptBtn: 'Re-adapt Open Recipe',
      card1Title: '01. Appliances & Kitchen Setup',
      presetsLabel: 'Quick Kitchen Presets',
      appliancesLabel: 'Available Appliances',
      atLeastOneHint: 'Keep at least one appliance active.',
      card2Title: '02. Language, Spice & Pantry',
      languageLabel: 'Interface & Voice Language',
      spiceLabel: 'Spice Level',
      dietaryLabel: 'Dietary Preference',
      portionsLabel: 'Default Portions',
      soloSuffix: '(solo)',
      pantryLabel: 'Pantry Swap Style',
    },
    saved: {
      sectionKicker: 'Saved Kitchen Guides',
      sectionTitle: 'Your offline recipe shelf',
      emptyTitle: 'No saved recipes yet',
      emptyDesc: 'Adapt a YouTube video and tap Save Recipe to keep your personalized steps ready for repeat cooking.',
      stepsSuffix: 'steps',
      openInWorkspace: 'Open in Workspace',
      currentlyOpen: 'Currently Open',
      deleteAria: 'Delete saved recipe',
    },
    howItWorks: {
      sectionKicker: 'How It Works',
      sectionTitle: 'Built for real Indian kitchens, not studio sets',
      card1Title: '01. Smart Ingredient Translation',
      card1Desc:
        'Replaces specialty supermarket ingredients with exact Indian pantry equivalents while balancing acidity, richness, and aroma.',
      card1Rows: [
        { from: 'Heavy Whipping Cream', to: 'Fresh Malai + Warm Milk', note: 'Whisked smooth for identical richness' },
        { from: 'Ricotta / Mascarpone', to: 'Fresh Crumbled Paneer + Hung Curd', note: 'Matched moisture and mild tang' },
        { from: 'Mirin / Rice Vinegar', to: 'Nimbu Juice + Pinch of Sugar', note: 'Clean sweet-tart balance in 10 seconds' },
      ],
      card2Title: '02. Equipment-First Step Rewriting',
      card2Desc:
        'Translates high-heat wok, oven, or blender instructions into precise cues for induction cooktops, heavy kadhais, and hostel kitchens.',
      card2Rows: [
        { from: 'Bake at 200°C for 18 min', to: 'Covered Heavy Kadhai on 600W', note: 'Preheated 4 min with salt bed or wire stand' },
        { from: 'Blend until velvety', to: 'Fine Mince + Simmer & Mash', note: 'Back-of-ladle mash when no mixer is available' },
        { from: 'Char over open gas flame', to: 'Dry-Roast in Hot Pan at 1000W', note: 'Smoky blistering without open fire' },
      ],
    },
    footer: {
      tagline: 'Personalized step-by-step kitchen studio for real cookware and zero-touch voice cooking.',
    },
    cookMode: {
      connecting: 'Connecting voice...',
      speaking: 'RasoiAI speaking',
      listening: 'Listening hands-free',
      paused: 'Voice paused',
      exit: 'Exit',
      stepLabel: (current, total) => `Step ${current} of ${total}`,
      servingsLabel: (n) => `${n} servings`,
      voiceAssistantTitle: 'Live Kitchen Chat',
      youSaid: 'You',
      assistantSaid: 'RasoiAI',
      waitingVoice: 'Captures kitchen commands & problems only — say "I don\'t have that", "stop", "next step", or "it\'s burning".',
      retryMic: 'Retry Voice & Mic',
      muteMic: 'Pause Mic',
      unmuteMic: 'Resume Mic',
      topIngredients: 'Key Scaled Ingredients',
      hintsLabel: 'Try saying:',
      hints: ['"Next step"', '"Start the timer"', '"Add one minute"', '"Scale to 4 servings"', '"Exit voice mode"'],
      micPermissionError: 'Microphone access was blocked. Allow microphone permission and retry.',
      connectionError: 'Voice connection interrupted. Tap retry to reconnect.',
    },
  },
  hi: {
    splash: {
      subtitle: 'इंटरैक्टिव यूट्यूब किचन स्टूडियो',
      enterPrompt: 'प्रवेश करने के लिए कहीं भी क्लिक करें',
    },
    nav: {
      workspace: 'वर्कस्पेस',
      profile: 'किचन प्रोफ़ाइल',
      saved: 'सेव की गई रेसिपी',
      howItWorks: 'यह कैसे काम करता है',
      adaptVideo: 'वीडियो अनुकूलित करें',
      openMenu: 'नेविगेशन मेनू खोलें',
      closeMenu: 'नेविगेशन मेनू बंद करें',
    },
    hero: {
      kicker: 'पर्सनलाइज़्ड किचन स्टूडियो',
      headline: 'बिना पॉज़ या रिवाइंड किए किसी भी यूट्यूब वीडियो से खाना बनाएं।',
      subhead:
        'कोई भी कुकिंग वीडियो लिंक या रेसिपी नोट्स पेस्ट करें। RasoiAI आपके उपकरणों, तीखेपन, डाइट और भारतीय रसोई के हिसाब से हर स्टेप तैयार करता है — हैंड्स-फ़्री वॉइस गाइडेंस के साथ।',
      modeYoutube: 'यूट्यूब वीडियो लिंक',
      modeNotes: 'रेसिपी नोट्स पेस्ट करें',
      urlPlaceholder: 'https://www.youtube.com/watch?v=...',
      notesPlaceholder: 'सामग्री, बनाने की विधि या रेसिपी नोट्स यहाँ पेस्ट करें...',
      adaptButton: 'रेसिपी तैयार करें',
      adaptingButton: 'रेसिपी तैयार हो रही है...',
      activeSetupLabel: 'सक्रिय सेटअप:',
      servingsUnit: 'लोगों के लिए',
      configTitle: 'सक्रिय किचन कॉन्फ़िगरेशन',
      fullProfileLink: 'पूरी प्रोफ़ाइल',
      activeEquipmentLabel: 'सक्रिय उपकरण',
      capabilities: [
        {
          num: '01.',
          title: 'यूट्यूब लिंक एक्सट्रैक्शन',
          desc: 'वीडियो विवरण और कैप्शन से साफ, क्रमबद्ध कुकिंग स्टेप्स बनाता है।',
        },
        {
          num: '02.',
          title: 'भारतीय पेंट्री विकल्प',
          desc: 'मुश्किल से मिलने वाली सामग्री को रोज़मर्रा के भारतीय विकल्पों में बदलता है।',
        },
        {
          num: '03.',
          title: 'उपकरण अनुकूलन',
          desc: 'ओवन, गैस या मिक्सर के स्टेप्स को इंडक्शन और कड़ाही के हिसाब से ढालता है।',
        },
        {
          num: '04.',
          title: 'ज़ीरो-टच वॉइस मोड',
          desc: 'खाना बनाते समय आवाज़ से स्टेप बदलें, टाइमर चलाएं और मात्रा समायोजित करें।',
        },
      ],
    },
    presets: {
      'hostel-induction': {
        name: 'हॉस्टल / पीजी सेटअप',
        desc: 'इंडक्शन कुकटॉप, इलेक्ट्रिक केटल और भारी कड़ाही।',
      },
      'bachelor-studio': {
        name: 'बैचलर स्टूडियो',
        desc: 'इंडक्शन, गैस स्टोव, प्रेशर कुकर, कड़ाही और माइक्रोवेव।',
      },
      'full-home': {
        name: 'फुल होम किचन',
        desc: 'गैस स्टोव, प्रेशर कुकर, कड़ाही, माइक्रोवेव, मिक्सर और ओवन।',
      },
    },
    appliances: {
      induction: 'इंडक्शन कुकटॉप',
      'gas-stove': 'गैस स्टोव',
      kettle: 'इलेक्ट्रिक केटल',
      'pressure-cooker': 'प्रेशर कुकर',
      kadhai: 'भारी कड़ाही / पैन',
      microwave: 'माइक्रोवेव',
      mixer: 'मिक्सर / ग्राइंडर',
      oven: 'ओवन / एयर फ्रायर',
    },
    spiceLevels: {
      mild: 'कम तीखा',
      medium: 'मध्यम',
      'desi-spicy': 'देसी तीखा',
      'extra-hot': 'बहुत तीखा',
    },
    dietaryOptions: {
      none: 'कोई प्रतिबंध नहीं',
      vegetarian: 'शाकाहारी',
      eggetarian: 'एगेटेरियन',
      vegan: 'वीगन',
      jain: 'जैन (बिना प्याज/लहसुन)',
      'high-protein': 'हाई प्रोटीन',
      'gluten-free': 'ग्लूटेन-फ्री',
    },
    pantryModes: {
      'indian-swaps': {
        title: 'भारतीय पेंट्री विकल्प',
        desc: 'विदेशी सामग्री को आसान भारतीय रसोई सामग्री से बदलें।',
      },
      'budget-hostel': {
        title: 'बजट हॉस्टल मोड',
        desc: 'कम खर्च और न्यूनतम सामग्री के साथ बिना बर्बादी के पकाएं।',
      },
      original: {
        title: 'मूल पेंट्री',
        desc: 'जब तक डाइट के लिए ज़रूरी न हो, मूल सामग्री बनाए रखें।',
      },
    },
    workspace: {
      emptyTitle: 'आपका किचन स्टूडियो तैयार है',
      emptyDesc:
        'स्मार्ट टाइमर और हैंड्स-फ़्री वॉइस गाइडेंस के साथ अनुकूलित स्टेप-बाय-स्टेप रेसिपी बनाने के लिए ऊपर यूट्यूब लिंक पेस्ट करें।',
      pasteLinkBtn: 'यूट्यूब लिंक पेस्ट करें',
      configureSetupLink: 'किचन सेटअप बदलें',
      loadingBanner: 'वीडियो का विश्लेषण कर रहे हैं और आपके किचन के अनुसार सामग्री व स्टेप्स तैयार कर रहे हैं...',
      minSuffix: 'मिनट',
      sourceVideo: 'मूल वीडियो',
      servingsLabel: 'सर्विंग्स',
      saveRecipe: 'रेसिपी सेव करें',
      savedRecipe: 'सेव किया गया',
      handsFreeBtn: 'हैंड्स-फ़्री वॉइस मोड',
      ingredientsTab: 'सामग्री',
      swapsTab: 'किए गए बदलाव',
      readyCount: (checked, total) => `${checked}/${total} तैयार`,
      swappedFrom: 'बदला गया:',
      swapBtn: 'विकल्प',
      findingSwaps: 'विकल्प खोज रहे हैं...',
      applySwap: 'इसे चुनें',
      cancelSwap: 'बंद करें',
      noSwapsMade: 'कोई बदलाव ज़रूरी नहीं था — यह रेसिपी आपके किचन सेटअप के अनुकूल है।',
      adaptationTypes: {
        ingredient: 'पेंट्री',
        appliance: 'उपकरण',
        dietary: 'डाइट',
        spice: 'तीखापन',
      },
      stepOf: (current, total) => `स्टेप ${current} / ${total}`,
      compareOriginal: 'मूल स्टेप देखें',
      showAdapted: 'अनुकूलित देखें',
      originalLabel: 'मूल निर्देश',
      heatAndPan: 'आंच और बर्तन',
      doneCue: 'पकने का संकेत',
      talkHandsFree: 'हैंड्स-फ़्री बात करें (ज़ीरो टच)',
      previous: 'पिछला',
      nextStep: 'अगला स्टेप',
      finishStep: 'स्टेप पूरा करें',
      askAboutStep: (n) => `स्टेप ${n} के बारे में पूछें`,
      quickQuestionsLabel: 'इस स्टेप के आम सवाल',
      noDoubtsYet: 'ऊपर किसी सवाल पर टैप करें या पकाते समय कोई भी संदेह पूछें।',
      doubtPlaceholder: 'जैसे: मसाला 800W पर चिपक रहा है — क्या करूँ?',
      askBtn: 'पूछें',
      thinkingBtn: 'जाँच रहे हैं...',
      stepBadge: (n) => `स्टेप ${n}`,
    },
    timer: {
      label: 'स्टेप टाइमर',
      start: 'शुरू करें',
      pause: 'रोकें',
      restart: 'फिर से',
      addMinute: '+1 मिनट',
      reset: 'रीसेट',
      done: 'समय पूरा',
    },
    profile: {
      sectionKicker: 'किचन प्रोफ़ाइल',
      sectionTitle: 'हर रेसिपी को अपने किचन के अनुसार ढालें',
      sectionDesc:
        'आपके उपकरण, भाषा, तीखापन और पेंट्री पसंद ब्राउज़र में सेव रहते हैं और हर नई रेसिपी पर लागू होते हैं।',
      readaptBtn: 'खुली रेसिपी फिर से ढालें',
      card1Title: '01. उपकरण और किचन सेटअप',
      presetsLabel: 'त्वरित किचन प्रीसेट',
      appliancesLabel: 'उपलब्ध उपकरण',
      atLeastOneHint: 'कम से कम एक उपकरण सक्रिय रखें।',
      card2Title: '02. भाषा, तीखापन और पेंट्री',
      languageLabel: 'इंटरफ़ेस और वॉइस भाषा',
      spiceLabel: 'तीखापन स्तर',
      dietaryLabel: 'खान-पान प्राथमिकता',
      portionsLabel: 'डिफ़ॉल्ट सर्विंग्स',
      soloSuffix: '(अकेले)',
      pantryLabel: 'पेंट्री बदलाव शैली',
    },
    saved: {
      sectionKicker: 'सेव की गई किचन गाइड्स',
      sectionTitle: 'आपकी ऑफ़लाइन रेसिपी शेल्फ़',
      emptyTitle: 'अभी कोई रेसिपी सेव नहीं है',
      emptyDesc: 'किसी यूट्यूब वीडियो को अनुकूलित करें और दोबारा पकाने के लिए रेसिपी सेव करें पर क्लिक करें।',
      stepsSuffix: 'स्टेप्स',
      openInWorkspace: 'वर्कस्पेस में खोलें',
      currentlyOpen: 'अभी खुली है',
      deleteAria: 'सेव रेसिपी हटाएं',
    },
    howItWorks: {
      sectionKicker: 'यह कैसे काम करता है',
      sectionTitle: 'असली भारतीय रसोई के लिए बनाया गया',
      card1Title: '01. स्मार्ट सामग्री रूपांतरण',
      card1Desc: 'महंगी या विदेशी सामग्री को स्वाद और टेक्सचर बनाए रखते हुए आसान भारतीय विकल्पों में बदलता है।',
      card1Rows: [
        { from: 'हेवी व्हिपिंग क्रीम', to: 'ताज़ा मलाई + गुनगुना दूध', note: 'एकदम वही मखमली स्वाद और गाढ़ापन' },
        { from: 'रिकोटा / मास्करपोन', to: 'ताज़ा मसला पनीर + हंग कर्ड', note: 'संतुलित नमी और हल्की खटास' },
        { from: 'मिरिन / राइस विनेगर', to: 'नींबू का रस + चुटकी भर चीनी', note: '10 सेकंड में खट्टा-मीठा संतुलन' },
      ],
      card2Title: '02. उपकरण-आधारित स्टेप रीराइटिंग',
      card2Desc: 'ओवन, तेज़ गैस या मिक्सर के स्टेप्स को इंडक्शन कुकटॉप और भारी कड़ाही के सटीक निर्देशों में बदलता है।',
      card2Rows: [
        { from: '200°C पर 18 मिनट बेक करें', to: '600W पर ढकी हुई भारी कड़ाही', note: '4 मिनट प्रीहीट और स्टैंड के साथ' },
        { from: 'बारीक ब्लेंड करें', to: 'बारीक काटें + धीमी आंच पर मैश', note: 'बिना मिक्सर के करछी से स्मूद ग्रेवी' },
        { from: 'खुली आंच पर भूनें', to: '1000W पर गर्म पैन में ड्राई-रोस्ट', note: 'बिना आग के स्मोकी स्वाद' },
      ],
    },
    footer: {
      tagline: 'असली रसोई उपकरणों और हैंड्स-फ़्री वॉइस कुकिंग के लिए पर्सनलाइज़्ड किचन स्टूडियो।',
    },
    cookMode: {
      connecting: 'वॉइस कनेक्ट हो रहा है...',
      speaking: 'RasoiAI बोल रहा है',
      listening: 'हैंड्स-फ़्री सुन रहा है',
      paused: 'वॉइस रुका हुआ है',
      exit: 'बाहर निकलें',
      stepLabel: (current, total) => `स्टेप ${current} / ${total}`,
      servingsLabel: (n) => `${n} सर्विंग्स`,
      voiceAssistantTitle: 'लाइव किचन चैट',
      youSaid: 'आप',
      assistantSaid: 'RasoiAI',
      waitingVoice: 'केवल किचन कमांड और समस्याएं सुनता है — जैसे "यह नहीं है", "रोको", "अगला स्टेप", या "जल रहा है"।',
      retryMic: 'माइक फिर से जोड़ें',
      muteMic: 'माइक रोकें',
      unmuteMic: 'माइक शुरू करें',
      topIngredients: 'प्रमुख सामग्री',
      hintsLabel: 'यह बोलकर देखें:',
      hints: ['"अगला स्टेप"', '"टाइमर शुरू करो"', '"1 मिनट बढ़ाओ"', '"4 लोगों के लिए बदलो"', '"वॉइस मोड बंद करो"'],
      micPermissionError: 'माइक्रोफ़ोन की अनुमति नहीं मिली। कृपया अनुमति दें और पुनः प्रयास करें।',
      connectionError: 'वॉइस कनेक्शन टूट गया। पुनः जुड़ने के लिए रीट्राई दबाएं।',
    },
  },
  mr: {
    splash: {
      subtitle: 'इंटरअॅक्टिव्ह यूट्यूब किचन स्टुडिओ',
      enterPrompt: 'प्रवेश करण्यासाठी कुठेही क्लिक करा',
    },
    nav: {
      workspace: 'वर्कस्पेस',
      profile: 'किचन प्रोफाइल',
      saved: 'जतन केलेल्या रेसिपी',
      howItWorks: 'हे कसे चालते',
      adaptVideo: 'व्हिडिओ रूपांतरित करा',
      openMenu: 'नेव्हिगेशन मेनू उघडा',
      closeMenu: 'नेव्हिगेशन मेनू बंद करा',
    },
    hero: {
      kicker: 'पर्सनलाइझ्ड किचन स्टुडिओ',
      headline: 'पॉझ किंवा रिवाइंड न करता कोणत्याही यूट्यूब व्हिडिओवरून स्वयंपाक करा.',
      subhead:
        'कोणतीही कुकिंग व्हिडिओ लिंक किंवा रेसिपी नोट्स पेस्ट करा. RasoiAI तुमच्या उपकरणांनुसार, तिखटपणानुसार, आहाराच्या नियमांनुसार आणि भारतीय स्वयंपाकघरानुसार प्रत्येक पायरी तयार करते — हँड्स-फ्री व्हॉइस मार्गदर्शनासह.',
      modeYoutube: 'यूट्यूब व्हिडिओ लिंक',
      modeNotes: 'रेसिपी नोट्स पेस्ट करा',
      urlPlaceholder: 'https://www.youtube.com/watch?v=...',
      notesPlaceholder: 'साहित्य, कृती किंवा रेसिपी नोट्स येथे पेस्ट करा...',
      adaptButton: 'रेसिपी तयार करा',
      adaptingButton: 'रेसिपी तयार होत आहे...',
      activeSetupLabel: 'सक्रिय सेटअप:',
      servingsUnit: 'जणांसाठी',
      configTitle: 'सक्रिय किचन कॉन्फिगरेशन',
      fullProfileLink: 'पूर्ण प्रोफाइल',
      activeEquipmentLabel: 'सक्रिय उपकरणे',
      capabilities: [
        {
          num: '01.',
          title: 'यूट्यूब लिंक एक्सट्रॅक्शन',
          desc: 'व्हिडिओ तपशील आणि कॅप्शनमधून स्वच्छ, क्रमवार पायऱ्या तयार करते.',
        },
        {
          num: '02.',
          title: 'भारतीय पँट्री पर्याय',
          desc: 'दुर्मीळ किंवा परदेशी साहित्याला रोजच्या भारतीय पर्यायांमध्ये बदलते.',
        },
        {
          num: '03.',
          title: 'उपकरण रूपांतरण',
          desc: 'ओव्हन, गॅस किंवा मिक्सरच्या पायऱ्या इंडक्शन आणि कढईसाठी सुटसुटीत करते.',
        },
        {
          num: '04.',
          title: 'झिरो-टच व्हॉइस मोड',
          desc: 'स्वयंपाक करताना आवाजाने पायरी बदला, टायमर लावा आणि प्रमाण बदला.',
        },
      ],
    },
    presets: {
      'hostel-induction': {
        name: 'हॉस्टेल / पीजी सेटअप',
        desc: 'इंडक्शन कुकटॉप, इलेक्ट्रिक केटल आणि जाड कढई.',
      },
      'bachelor-studio': {
        name: 'बॅचलर स्टुडिओ',
        desc: 'इंडक्शन, गॅस शेगडी, प्रेशर कुकर, कढई आणि मायक्रोवेव्ह.',
      },
      'full-home': {
        name: 'पूर्ण घरगुती स्वयंपाकघर',
        desc: 'गॅस शेगडी, प्रेशर कुकर, कढई, मायक्रोवेव्ह, मिक्सर आणि ओव्हन.',
      },
    },
    appliances: {
      induction: 'इंडक्शन कुकटॉप',
      'gas-stove': 'गॅस शेगडी',
      kettle: 'इलेक्ट्रिक केटल',
      'pressure-cooker': 'प्रेशर कुकर',
      kadhai: 'जाड कढई / पॅन',
      microwave: 'मायक्रोवेव्ह',
      mixer: 'मिक्सर / ग्राइंडर',
      oven: 'ओव्हन / एअर फ्रायर',
    },
    spiceLevels: {
      mild: 'कमी तिखट',
      medium: 'मध्यम',
      'desi-spicy': 'झणझणीत देसी',
      'extra-hot': 'खूप तिखट',
    },
    dietaryOptions: {
      none: 'कोणतेही बंधन नाही',
      vegetarian: 'शाकाहारी',
      eggetarian: 'एगेटेरियन',
      vegan: 'व्हीगन',
      jain: 'जैन (कांदा-लसूण विरहित)',
      'high-protein': 'हाय प्रोटीन',
      'gluten-free': 'ग्लुटेन-फ्री',
    },
    pantryModes: {
      'indian-swaps': {
        title: 'भारतीय पँट्री पर्याय',
        desc: 'परदेशी साहित्याऐवजी रोजचे भारतीय साहित्य वापरा.',
      },
      'budget-hostel': {
        title: 'बजेट हॉस्टेल मोड',
        desc: 'कमी खर्चात, मोजक्या साहित्यात आणि शून्य वाया घालवता स्वयंपाक.',
      },
      original: {
        title: 'मूळ पँट्री',
        desc: 'आहारासाठी गरज नसेल तर मूळ साहित्य तसेच ठेवा.',
      },
    },
    workspace: {
      emptyTitle: 'तुमचा किचन स्टुडिओ तयार आहे',
      emptyDesc:
        'स्मार्ट टायमर आणि हँड्स-फ्री व्हॉइस मार्गदर्शनासह तुमच्या स्वयंपाकघरानुसार रेसिपी तयार करण्यासाठी वर यूट्यूब लिंक पेस्ट करा.',
      pasteLinkBtn: 'यूट्यूब लिंक पेस्ट करा',
      configureSetupLink: 'किचन सेटअप बदला',
      loadingBanner: 'व्हिडिओचे विश्लेषण करत आहे आणि तुमच्या स्वयंपाकघरानुसार साहित्य व पायऱ्या तयार करत आहे...',
      minSuffix: 'मिनिटे',
      sourceVideo: 'मूळ व्हिडिओ',
      servingsLabel: 'जणांसाठी',
      saveRecipe: 'रेसिपी जतन करा',
      savedRecipe: 'जतन केले',
      handsFreeBtn: 'हँड्स-फ्री व्हॉइस मोड',
      ingredientsTab: 'साहित्य',
      swapsTab: 'केलेले बदल',
      readyCount: (checked, total) => `${checked}/${total} तयार`,
      swappedFrom: 'बदललेले:',
      swapBtn: 'पर्याय',
      findingSwaps: 'पर्याय शोधत आहे...',
      applySwap: 'हे निवडा',
      cancelSwap: 'बंद करा',
      noSwapsMade: 'कोणत्याही बदलाची गरज नव्हती — ही रेसिपी तुमच्या सेटअपसाठी आधीच योग्य आहे.',
      adaptationTypes: {
        ingredient: 'पँट्री',
        appliance: 'उपकरण',
        dietary: 'आहार',
        spice: 'तिखटपणा',
      },
      stepOf: (current, total) => `पायरी ${current} / ${total}`,
      compareOriginal: 'मूळ कृती पहा',
      showAdapted: 'अनुकूलित पहा',
      originalLabel: 'मूळ सूचना',
      heatAndPan: 'आच आणि भांडे',
      doneCue: 'शिजल्याची खूण',
      talkHandsFree: 'हँड्स-फ्री बोला (झिरो टच)',
      previous: 'मागील',
      nextStep: 'पुढील पायरी',
      finishStep: 'पायरी पूर्ण करा',
      askAboutStep: (n) => `पायरी ${n} बद्दल विचारा`,
      quickQuestionsLabel: 'या पायरीतील सामान्य शंका',
      noDoubtsYet: 'वरील प्रश्नावर टॅप करा किंवा स्वयंपाक करताना कोणतीही शंका विचारा.',
      doubtPlaceholder: 'उदा. 800W वर मसाला खाली चिकटतोय — काय करू?',
      askBtn: 'विचारा',
      thinkingBtn: 'तपासत आहे...',
      stepBadge: (n) => `पायरी ${n}`,
    },
    timer: {
      label: 'पायरी टायमर',
      start: 'सुरू करा',
      pause: 'थांबवा',
      restart: 'पुन्हा सुरू',
      addMinute: '+1 मिनिट',
      reset: 'रीसेट',
      done: 'वेळ पूर्ण',
    },
    profile: {
      sectionKicker: 'किचन प्रोफाइल',
      sectionTitle: 'प्रत्येक रेसिपी तुमच्या सेटअपनुसार जुळवून घ्या',
      sectionDesc:
        'तुमची उपकरणे, भाषा, तिखटपणा आणि पँट्री शैली स्थानिकरीत्या जतन होते आणि प्रत्येक रेसिपीवर आपोआप लागू होते.',
      readaptBtn: 'उघडलेली रेसिपी पुन्हा जुळवा',
      card1Title: '01. उपकरणे आणि किचन सेटअप',
      presetsLabel: 'झटपट किचन प्रीसेट',
      appliancesLabel: 'उपलब्ध उपकरणे',
      atLeastOneHint: 'किमान एक उपकरण सक्रिय ठेवा.',
      card2Title: '02. भाषा, तिखटपणा आणि पँट्री',
      languageLabel: 'इंटरफेस आणि व्हॉइस भाषा',
      spiceLabel: 'तिखटपणा पातळी',
      dietaryLabel: 'आहार प्राधान्य',
      portionsLabel: 'डीफॉल्ट प्रमाण',
      soloSuffix: '(एकट्यासाठी)',
      pantryLabel: 'पँट्री बदल शैली',
    },
    saved: {
      sectionKicker: 'जतन केलेल्या किचन गाइड्स',
      sectionTitle: 'तुमचा ऑफलाइन रेसिपी संग्रह',
      emptyTitle: 'अजून कोणतीही रेसिपी जतन केलेली नाही',
      emptyDesc: 'यूट्यूब व्हिडिओ रूपांतरित करा आणि पुन्हा बनवण्यासाठी रेसिपी जतन करा वर क्लिक करा.',
      stepsSuffix: 'पायऱ्या',
      openInWorkspace: 'वर्कस्पेसमध्ये उघडा',
      currentlyOpen: 'सध्या उघडी आहे',
      deleteAria: 'जतन केलेली रेसिपी हटवा',
    },
    howItWorks: {
      sectionKicker: 'हे कसे चालते',
      sectionTitle: 'खऱ्या भारतीय स्वयंपाकघरासाठी बनवलेले',
      card1Title: '01. स्मार्ट साहित्य रूपांतरण',
      card1Desc: 'परदेशी किंवा महागड्या साहित्याला चव आणि पोत कायम ठेवत सोप्या भारतीय पर्यायांमध्ये बदलते.',
      card1Rows: [
        { from: 'हेव्ही व्हिपिंग क्रीम', to: 'ताजी साय + कोमट दूध', note: 'तशीच मऊसूत आणि दाट चव' },
        { from: 'रिकोटा / मास्करपोन', to: 'ताजे कुस्करलेले पनीर + चक्का', note: 'योग्य ओलावा आणि सौम्य आंबटपणा' },
        { from: 'मिरिन / राइस व्हिनेगर', to: 'लिंबाचा रस + चिमूटभर साखर', note: '10 सेकंदात आंबट-गोड समतोल' },
      ],
      card2Title: '02. उपकरणानुसार पायरी लेखन',
      card2Desc: 'ओव्हन, मोठ्या आचेवरील गॅस किंवा मिक्सरच्या कृती इंडक्शन कुकटॉप आणि जाड कढईसाठी अचूकपणे रूपांतरित करते.',
      card2Rows: [
        { from: '200°C वर 18 मिनिटे बेक करा', to: '600W वर झाकलेली जाड कढई', note: '4 मिनिटे प्रीहीट आणि स्टँडसह' },
        { from: 'बारीक ब्लेंड करा', to: 'बारीक चिरा + मंद आचेवर मॅश करा', note: 'मिक्सरशिवाय पळीने गुळगुळीत ग्रेव्ही' },
        { from: 'थेट आचेवर भाजा', to: '1000W वर गरम पॅनमध्ये ड्राय-रोस्ट', note: 'उघड्या आगीशिवाय स्मोकी चव' },
      ],
    },
    footer: {
      tagline: 'खऱ्या स्वयंपाकघरातील उपकरणांसाठी आणि झिरो-टच व्हॉइस कुकिंगसाठी पर्सनलाइझ्ड किचन स्टुडिओ.',
    },
    cookMode: {
      connecting: 'व्हॉइस जोडत आहे...',
      speaking: 'RasoiAI बोलत आहे',
      listening: 'हँड्स-फ्री ऐकत आहे',
      paused: 'व्हॉइस थांबले आहे',
      exit: 'बाहेर पडा',
      stepLabel: (current, total) => `पायरी ${current} / ${total}`,
      servingsLabel: (n) => `${n} जणांसाठी`,
      voiceAssistantTitle: 'लाइव्ह किचन चॅट',
      youSaid: 'तुम्ही',
      assistantSaid: 'RasoiAI',
      waitingVoice: 'फक्त किचन कमांड्स आणि समस्या टिपते — उदा. "हे नाहीये", "थांबवा", "पुढील पायरी", किंवा "करपत आहे".',
      retryMic: 'माइक पुन्हा जोडा',
      muteMic: 'माइक थांबवा',
      unmuteMic: 'माइक सुरू करा',
      topIngredients: 'प्रमुख मोजलेले साहित्य',
      hintsLabel: 'हे बोलून पहा:',
      hints: ['"पुढील पायरी"', '"टायमर सुरू करा"', '"1 मिनिट वाढवा"', '"4 जणांसाठी करा"', '"व्हॉइस मोड बंद करा"'],
      micPermissionError: 'मायक्रोफोनची परवानगी नाकारली आहे. कृपया परवानगी द्या आणि पुन्हा प्रयत्न करा.',
      connectionError: 'व्हॉइस कनेक्शन खंडित झाले. पुन्हा जोडण्यासाठी रीट्राय दाबा.',
    },
  },
};
