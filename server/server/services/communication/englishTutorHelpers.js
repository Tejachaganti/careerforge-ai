"use strict";

const LANGUAGE_LABELS = {
  en: { code: "en", name: "English", nativeName: "English" },
  te: { code: "te", name: "Telugu", nativeName: "తెలుగు" },
  hi: { code: "hi", name: "Hindi", nativeName: "हिन्दी" },
  ta: { code: "ta", name: "Tamil", nativeName: "தமிழ்" },
  kn: { code: "kn", name: "Kannada", nativeName: "ಕನ್ನಡ" },
  ml: { code: "ml", name: "Malayalam", nativeName: "മലയാളം" },
  bn: { code: "bn", name: "Bengali", nativeName: "বাংলা" },
  mr: { code: "mr", name: "Marathi", nativeName: "मराठी" },
};

const INTERNAL_LEAK_PATTERNS = [
  /General Career Assistant/i,
  /No domain-specific trigger matched/i,
  /routing safely to general career assistant/i,
  /Target Role:\s*(?:Not specified|None)/i,
  /Verified Skills:\s*(?:None recorded|None)/i,
  /Executed request across authorized domain tools/i,
  /YOUR OBJECTIVES:/i,
  /CANDIDATE'S LATEST MESSAGE:/i,
  /PREVIOUS CONVERSATION:/i,
];

function containsInternalMetadata(value) {
  if (typeof value !== "string" || !value.trim()) return false;
  return INTERNAL_LEAK_PATTERNS.some((pattern) => pattern.test(value));
}

function sanitizeLearnerText(value, fallback = "") {
  if (typeof value !== "string") return fallback;
  const cleaned = value.replace(/\u0000/g, "").trim();
  if (!cleaned || containsInternalMetadata(cleaned)) {
    return fallback;
  }
  return cleaned;
}

const TUTOR_SCENARIOS = {
  daily: {
    scenarioId: "daily",
    mode: "casual",
    title: "Daily Conversation",
    defaultPrompt: "Hey! Great to connect with you today. What did you do yesterday?",
    defaultPromptTe: "హాయ్! ఈ రోజు మీతో మాట్లాడటం చాలా బాగుంది. నిన్న మీరు ఏం చేశారు?",
  },
  introductions: {
    scenarioId: "introductions",
    mode: "casual",
    title: "Self-Introductions",
    defaultPrompt: "Hello! Let's practice introducing yourself clearly. Can you tell me your name, where you are from, and what you enjoy learning or doing?",
    defaultPromptTe: "నమస్కారం! మిమ్మల్ని మీరు స్పష్టంగా పరిచయం చేసుకోవడం ప్రాక్టీస్ చేద్దాం. మీ పేరు, మీరు ఎక్కడి నుండి వచ్చారో మరియు మీకు ఏం నేర్చుకోవడం లేదా చేయడం ఇష్టమో చెప్పగలరా?",
  },
  daily_routine: {
    scenarioId: "daily_routine",
    mode: "casual",
    title: "Daily Routines",
    defaultPrompt: "Good to see you! Walk me through your typical morning routine—what time do you wake up, and how do you start your day?",
    defaultPromptTe: "మిమ్మల్ని చూడటం సంతోషంగా ఉంది! మీ సాధారణ ఉదయపు దినచర్య గురించి చెప్పండి—మీరు ఎన్ని గంటలకు నిద్రలేస్తారు మరియు మీ రోజును ఎలా ప్రారంభిస్తారు?",
  },
  job_interview: {
    scenarioId: "job_interview",
    mode: "interview",
    title: "Job Interview",
    defaultPrompt: "Welcome to today's interview! Could you please introduce yourself and tell me a bit about your professional background?",
    defaultPromptTe: "ఈ రోజు ఇంటర్వ్యూకి స్వాగతం! దయచేసి మిమ్మల్ని పరిచయం చేసుకుని, మీ వృత్తిపరమైన అనుభవం గురించి కొంచెం చెప్పగలరా?",
  },
  workplace: {
    scenarioId: "workplace",
    mode: "workplace",
    title: "Workplace Communication",
    defaultPrompt: "Good morning! Can you give me a concise status update on your current milestone and let me know if there are any blockers?",
    defaultPromptTe: "శుభోదయం! మీ ప్రస్తుత పని స్థితి గురించి సంక్షిప్తంగా చెప్పగలరా మరియు ఏవైనా అడ్డంకులు ఉన్నాయో తెలియజేయగలరా?",
  },
  professional_discussion: {
    scenarioId: "professional_discussion",
    mode: "meetings",
    title: "Professional Discussions",
    defaultPrompt: "Thanks for joining the discussion! When planning a new team project, what do you think is the most important factor for success, and why?",
    defaultPromptTe: "ఈ చర్చలో చేరినందుకు ధన్యవాదాలు! కొత్త టీమ్ ప్రాజెక్ట్‌ను ప్లాన్ చేసేటప్పుడు విజయానికి అత్యంత ముఖ్యమైన అంశం ఏమిటని మీరు అనుకుంటున్నారు, ఎందుకు?",
  },
  software_developer: {
    scenarioId: "software_developer",
    mode: "workplace",
    title: "Software Developer",
    defaultPrompt: "Hi there! Let's talk about your recent technical project. What technologies did you build it with, and what architectural decisions did you make?",
    defaultPromptTe: "హాయ్! మీ ఇటీవలి టెక్నికల్ ప్రాజెక్ట్ గురించి మాట్లాడుకుందాం. దానిని ఏ టెక్నాలజీలతో నిర్మించారు మరియు ఏ ముఖ్యమైన ఆర్కిటెక్చర్ నిర్ణయాలు తీసుకున్నారు?",
  },
  hr_conversation: {
    scenarioId: "hr_conversation",
    mode: "interview",
    title: "HR Conversation",
    defaultPrompt: "Hello! To help us understand your career aspirations, what kind of work environment and culture do you thrive in?",
    defaultPromptTe: "నమస్కారం! మీ కెరీర్ లక్ష్యాలను అర్థం చేసుకోవడానికి, ఎలాంటి పని వాతావరణం మరియు టీమ్ కల్చర్‌లో మీరు బాగా రాణిస్తారో చెప్పగలరా?",
  },
  phone_conversation: {
    scenarioId: "phone_conversation",
    mode: "casual",
    title: "Phone Conversation",
    defaultPrompt: "Hi there! Thanks for taking my call. Do you have a couple of minutes to discuss our upcoming project schedule?",
    defaultPromptTe: "హాయ్! నా కాల్ లిఫ్ట్ చేసినందుకు ధన్యవాదాలు. రాబోయే ప్రాజెక్ట్ షెడ్యూల్ గురించి మాట్లాడటానికి మీకు రెండు నిమిషాలు సమయం ఉందా?",
  },
  travel: {
    scenarioId: "travel",
    mode: "casual",
    title: "Travel",
    defaultPrompt: "Hello! Welcome to our travel assistance desk. Where are you planning your next journey, and how can I help you?",
    defaultPromptTe: "నమస్కారం! మా ట్రావెల్ సహాయ కేంద్రానికి స్వాగతం. మీరు తదుపరి ప్రయాణం ఎక్కడికి ప్లాన్ చేస్తున్నారు మరియు నేను మీకు ఎలా సహాయపడగలను?",
  },
  shopping: {
    scenarioId: "shopping",
    mode: "casual",
    title: "Shopping",
    defaultPrompt: "Hello, welcome to our store! Are you looking for anything specific today, or would you like some recommendations?",
    defaultPromptTe: "నమస్కారం, మా స్టోర్‌కు స్వాగతం! ఈ రోజు మీరు ప్రత్యేకంగా ఏదైనా వెతుకుతున్నారా, లేక నా నుండి కొన్ని సూచనలు కావాలా?",
  },
  college: {
    scenarioId: "college",
    mode: "casual",
    title: "College",
    defaultPrompt: "Hey! How are your college classes going this semester? What projects are you working on right now?",
    defaultPromptTe: "హాయ్! ఈ సెమిస్టర్‌లో మీ కాలేజీ క్లాసులు ఎలా జరుగుతున్నాయి? ప్రస్తుతం మీరు ఏ ప్రాజెక్ట్‌లపై పని చేస్తున్నారు?",
  },
  free: {
    scenarioId: "free",
    mode: "casual",
    title: "Free Conversation",
    defaultPrompt: "Hi! We can talk about anything you'd like today. What would you like to discuss?",
    defaultPromptTe: "హాయ్! ఈ రోజు మీకు నచ్చిన ఏ విషయంపైనైనా మనం మాట్లాడుకోవచ్చు. మీరు దేని గురించి మాట్లాడాలనుకుంటున్నారు?",
  },
};

const TRANSLATION_PHRASES_EN_TO_TE = {
  "Hey! Great to connect with you today. What did you do yesterday?":
    "హాయ్! ఈ రోజు మీతో మాట్లాడటం చాలా బాగుంది. నిన్న మీరు ఏం చేశారు?",
  "Welcome to today's interview! Could you please introduce yourself and tell me a bit about your professional background?":
    "ఈ రోజు ఇంటర్వ్యూకి స్వాగతం! దయచేసి మిమ్మల్ని పరిచయం చేసుకుని, మీ వృత్తిపరమైన అనుభవం గురించి కొంచెం చెప్పగలరా?",
  "That's great! What did you find most engaging about that experience?":
    "చాలా బాగుంది! ఆ అనుభవంలో మీకు అత్యంత ఆసక్తికరంగా అనిపించిన విషయం ఏమిటి?",
  "That makes sense! Could you tell me one more detail about how you handled that?":
    "అది బాగుంది! మీరు దానిని ఎలా నిర్వహించారో మరో చిన్న విషయం చెప్పగలరా?",
  "I am looking for a software job.": "నేను సాఫ్ట్‌వేర్ ఉద్యోగం కోసం చూస్తున్నాను.",
  "I am looking for a job.": "నాకు ఉద్యోగం కావాలి.",
  "I need to prepare for an interview.": "నాకు ఇంటర్వ్యూకి సిద్ధం కావాలి.",
  "I went to college yesterday.": "నేను నిన్న కాలేజీకి వెళ్ళాను.",
  "Yesterday, I went to college.": "నిన్న నేను కాలేజీకి వెళ్ళాను.",
  "He and I worked on the project.": "అతను మరియు నేను ఆ ప్రాజెక్ట్‌పై పని చేశాము.",
  "I did it carefully.": "నేను దానిని జాగ్రత్తగా చేశాను.",
};

const TRANSLATION_PHRASES_TE_TO_EN = {
  "నాకు ఉద్యోగం కావాలి": "I am looking for a job.",
  "నాకు ఉద్యోగం కావాలి.": "I am looking for a job.",
  "నాకు ఇంటర్వ్యూకి సిద్ధం కావాలి": "I need to prepare for an interview.",
  "నాకు ఇంటర్వ్యూకి సిద్ధం కావాలి.": "I need to prepare for an interview.",
};

function getOpeningTranslation(scenarioId, fallbackPromptTe = "") {
  const entry = TUTOR_SCENARIOS[scenarioId];
  if (entry?.defaultPromptTe) return entry.defaultPromptTe;
  return fallbackPromptTe || "";
}

function lookupStaticTranslation(text = "", toLanguage = "te") {
  const clean = String(text || "").trim();
  if (!clean) return "";
  if (toLanguage === "te") {
    for (const sc of Object.values(TUTOR_SCENARIOS)) {
      if (sc.defaultPrompt === clean) return sc.defaultPromptTe;
    }
    return TRANSLATION_PHRASES_EN_TO_TE[clean] || "";
  }
  if (toLanguage === "en") {
    return TRANSLATION_PHRASES_TE_TO_EN[clean] || "";
  }
  return "";
}

function buildTranslationPrompt({ text, toLanguage = "te", fromLanguage = "auto" }) {
  const target = LANGUAGE_LABELS[toLanguage] || LANGUAGE_LABELS.te;
  const source = LANGUAGE_LABELS[fromLanguage];
  const sourceHint = source
    ? `Source language: ${source.name}.`
    : "Detect the source language automatically from the text.";

  return `You are a bilingual English and ${target.name} language tutor.
${sourceHint}
Translate the following text into natural, idiomatic everyday ${target.name} (${target.nativeName}).
Avoid stiff literal word-for-word phrasing. Preserve meaning and polite conversational tone.
Return ONLY the translated text cleanly without quotes, markdown headings, or extra commentary.

Text:
${text}`;
}

function analyzeEnglishMistakes(rawText = "") {
  const original = String(rawText || "").replace(/\s+/g, " ").trim();
  if (!original) {
    return {
      hasMistakes: false,
      correctedSentence: "",
      naturalAlternative: "",
      corrections: [],
      grammarFeedback: [],
      learningTip: "",
      learningTipTranslation: "",
      grammarScore: 100,
      sentenceConstructionScore: 100,
      vocabularyFeedback: [],
    };
  }

  // Skip English grammar rule analysis for non-Latin scripts (e.g. Telugu/Hindi input)
  if (/[\u0900-\u0DFF]/.test(original)) {
    return {
      hasMistakes: false,
      correctedSentence: "",
      naturalAlternative: "",
      corrections: [],
      grammarFeedback: [],
      learningTip: "",
      learningTipTranslation: "",
      grammarScore: 80,
      sentenceConstructionScore: 80,
      vocabularyFeedback: [],
    };
  }

  let updated = original;
  const corrections = [];

  const rules = [
    {
      regex: /\bi\s+am\s+go\b/i,
      category: "tense",
      replacement: (m, whole) => (/yesterday|last\s+week|ago/i.test(whole) ? "I went" : "I am going"),
      whyIncorrect: "'am go' combines 'am' with a base verb, which is ungrammatical in English.",
      grammarExplanation: "Use simple past ('I went') for completed past actions or present continuous ('I am going') for ongoing plans.",
      example: "Yesterday, I went to college on time.",
      explanationTranslation: "గతంలో పూర్తయిన పనికి 'went' అని, ప్రస్తుతం జరుగుతున్న పనికి 'am going' అని ఉపయోగించాలి. 'am go' అని రాయకూడదు.",
    },
    {
      regex: /\bi\s+go\b(?=.*\b(?:yesterday|last\s+night|last\s+week|last\s+month|ago)\b)/i,
      category: "tense",
      replacement: () => "I went",
      whyIncorrect: "Present tense 'go' does not match past time markers like 'yesterday' or 'last week'.",
      grammarExplanation: "When a sentence mentions a completed past time, switch the main verb to the simple past tense ('went').",
      example: "I went to the library yesterday afternoon.",
      explanationTranslation: "'yesterday' లేదా 'last week' వంటి గతాన్ని సూచించే పదాలు ఉన్నప్పుడు 'go' బదులుగా భూతకాల క్రియ 'went' ఉపయోగించాలి.",
    },
    {
      regex: /\bi\s+done\b/i,
      category: "grammar",
      replacement: () => "I did",
      whyIncorrect: "'done' is a past participle and needs 'have/has' (or use simple past 'did').",
      grammarExplanation: "Use 'I did' for simple past actions, or 'I have done' for present perfect.",
      example: "I did my practice exercises before dinner.",
      explanationTranslation: "'I done' బదులు 'I did' లేదా 'I have done' అని ఉపయోగించాలి.",
    },
    {
      regex: /\bi\s+seen\b/i,
      category: "grammar",
      replacement: () => "I saw",
      whyIncorrect: "'seen' requires a helping verb like 'have', whereas simple past takes 'saw'.",
      grammarExplanation: "Say 'I saw' for past events or 'I have seen' for experiences.",
      example: "I saw my manager during the morning stand-up.",
      explanationTranslation: "సహాయక క్రియ లేకుండా 'I seen' అని చెప్పకూడదు; 'I saw' లేదా 'I have seen' అని చెప్పాలి.",
    },
    {
      regex: /\bme\s+and\s+(him|her|them)\b/i,
      category: "grammar",
      replacement: (m) => {
        if (/him/i.test(m)) return "he and I";
        if (/her/i.test(m)) return "she and I";
        return "they and I";
      },
      whyIncorrect: "Object pronouns ('me', 'him', 'her') should not be used as the subject of a verb.",
      grammarExplanation: "When people perform the action, use subject pronouns ('he/she/they and I').",
      example: "He and I worked together on the report.",
      explanationTranslation: "వాక్యంలో పని చేసేవారిని సూచించేటప్పుడు 'me and him' బదులు 'he and I' వంటి సబ్జెక్ట్ సర్వనామాలు వాడాలి.",
    },
    {
      regex: /\b(he|she|it)\s+don't\b/i,
      category: "grammar",
      replacement: (m) => {
        const subj = m.split(/\s+/)[0];
        return `${subj} doesn't`;
      },
      whyIncorrect: "Third-person singular subjects ('he', 'she', 'it') take 'doesn't', not 'don't'.",
      grammarExplanation: "Match 'does / doesn't' with singular he/she/it subjects in the present tense.",
      example: "She doesn't commute on Fridays.",
      explanationTranslation: "'he', 'she', 'it' వచ్చినప్పుడు 'don't' కాకుండా 'doesn't' ఉపయోగించాలి.",
    },
    {
      regex: /\bi\s+has\b/i,
      category: "grammar",
      replacement: () => "I have",
      whyIncorrect: "The pronoun 'I' always pairs with 'have', never 'has'.",
      grammarExplanation: "Use 'have' with I, you, we, and they.",
      example: "I have two meetings scheduled today.",
      explanationTranslation: "'I' తర్వాత ఎల్లప్పుడూ 'have' మాత్రమే ఉపయోగించాలి, 'has' కాదు.",
    },
    {
      regex: /\bmore\s+better\b/i,
      category: "word_usage",
      replacement: () => "better",
      whyIncorrect: "'better' is already a comparative adjective, so adding 'more' creates a double comparative.",
      grammarExplanation: "Use 'better' alone, or 'much better' for emphasis.",
      example: "My explanation sounded much better after practicing.",
      explanationTranslation: "'better' అనేది ఇప్పటికే తులనాత్మక పదం కాబట్టి దాని ముందు 'more' చేర్చకూడదు.",
    },
    {
      regex: /\bteh\b/i,
      category: "spelling",
      replacement: () => "the",
      whyIncorrect: "'teh' is a spelling typo for 'the'.",
      grammarExplanation: "Check common high-frequency spellings before sending.",
      example: "I read the email carefully.",
      explanationTranslation: "'teh' అనేది స్పెల్లింగ్ తప్పు; సరైన పదం 'the'.",
    },
    {
      regex: /\brecieve\b/i,
      category: "spelling",
      replacement: () => "receive",
      whyIncorrect: "'recieve' swaps 'e' and 'i'.",
      grammarExplanation: "Remember the rule: 'i before e, except after c' (receive).",
      example: "Did you receive the feedback today?",
      explanationTranslation: "'recieve' తప్పు స్పెల్లింగ్; 'c' తర్వాత 'ei' వస్తుంది కనుక 'receive' అని రాయాలి.",
    },
    {
      regex: /\bdidnt\b/i,
      category: "punctuation",
      replacement: () => "didn't",
      whyIncorrect: "Contractions like 'didn't' need an apostrophe replacing the omitted 'o'.",
      grammarExplanation: "Always place an apostrophe between 'n' and 't' in negative contractions.",
      example: "I didn't miss the morning stand-up.",
      explanationTranslation: "'didnt' లో అపాస్ట్రఫీ (') అవసరం: 'didn't' అని రాయాలి.",
    },
    {
      regex: /\b(?<![A-Za-z])i(?![A-Za-z'])\b/,
      category: "punctuation",
      replacement: () => "I",
      whyIncorrect: "The pronoun 'I' is always capitalized in English.",
      grammarExplanation: "Always capitalize 'I' whether it appears at the start or middle of a sentence.",
      example: "Yesterday I practiced speaking for ten minutes.",
      explanationTranslation: "ఇంగ్లీష్‌లో 'I' (నేను) ఎక్కడ వచ్చినా పెద్ద అక్షరంతోనే రాయాలి.",
    },
  ];

  for (const rule of rules) {
    const match = updated.match(rule.regex);
    if (match) {
      const originalPhrase = match[0];
      const replacementText = rule.replacement(originalPhrase, updated);
      if (replacementText && replacementText !== originalPhrase) {
        updated = updated.replace(rule.regex, replacementText);
        corrections.push({
          originalPhrase,
          correctedPhrase: replacementText,
          category: rule.category,
          whyIncorrect: rule.whyIncorrect,
          grammarExplanation: rule.grammarExplanation,
          example: rule.example,
          explanationTranslation: rule.explanationTranslation,
        });
      }
    }
  }

  // Sentence capitalization & terminal punctuation
  if (/^[a-z]/.test(updated)) {
    const firstWordMatch = updated.match(/^\S+/);
    const firstWord = firstWordMatch ? firstWordMatch[0] : updated;
    const capWord = firstWord.charAt(0).toUpperCase() + firstWord.slice(1);
    updated = capWord + updated.slice(firstWord.length);
    if (corrections.length === 0) {
      corrections.push({
        originalPhrase: firstWord,
        correctedPhrase: capWord,
        category: "punctuation",
        whyIncorrect: "Sentences should begin with a capital letter.",
        grammarExplanation: "Capitalize the first letter of every new sentence for clear written communication.",
        example: "Today I practiced explaining my project clearly.",
        explanationTranslation: "ప్రతి వాక్యాన్ని పెద్ద అక్షరంతో (Capital letter) ప్రారంభించాలి.",
      });
    }
  }

  if (!/[.!?]$/.test(updated) && updated.split(/\s+/).length >= 3) {
    updated = `${updated}.`;
  }

  const normalizeCompare = (s) => String(s || "").trim();
  const hasMistakes =
    corrections.length > 0 || normalizeCompare(updated) !== normalizeCompare(original);

  const wordCount = original.split(/\s+/).filter(Boolean).length;
  const grammarScore = Math.max(45, Math.min(98, 96 - corrections.length * 14));
  const sentenceConstructionScore = Math.max(
    45,
    Math.min(98, (wordCount >= 6 ? 88 : 74) - corrections.length * 12)
  );

  const primaryWhy = corrections[0]?.whyIncorrect || "";

  return {
    hasMistakes,
    correctedSentence: hasMistakes ? updated : "",
    naturalAlternative: hasMistakes ? updated : "",
    corrections,
    grammarFeedback: corrections.map((c) => c.whyIncorrect),
    learningTip: primaryWhy,
    learningTipTranslation: corrections[0]?.explanationTranslation || "",
    grammarScore,
    sentenceConstructionScore,
    vocabularyFeedback: wordCount < 5 ? ["Expand your sentence with a specific detail or reason."] : [],
  };
}

function assessProficiencyLevel(userTurns = []) {
  const validTurns = (Array.isArray(userTurns) ? userTurns : []).filter(
    (t) => t && t.role === "user"
  );
  if (validTurns.length < 2) return "beginner";

  const recent = validTurns.slice(-4);
  const avgGrammar =
    recent.reduce((sum, t) => sum + (Number(t.grammarScore) || 75), 0) / recent.length;
  const avgWords =
    recent.reduce(
      (sum, t) => sum + String(t.content || "").split(/\s+/).filter(Boolean).length,
      0
    ) / recent.length;

  if (avgGrammar >= 88 && avgWords >= 12 && validTurns.length >= 3) {
    return "advanced";
  }
  if (avgGrammar >= 76 && avgWords >= 7) {
    return "intermediate";
  }
  return "beginner";
}

module.exports = {
  LANGUAGE_LABELS,
  TUTOR_SCENARIOS,
  containsInternalMetadata,
  sanitizeLearnerText,
  getOpeningTranslation,
  lookupStaticTranslation,
  buildTranslationPrompt,
  analyzeEnglishMistakes,
  assessProficiencyLevel,
};
