import api from "./api";

export const SUPPORTED_LANGUAGES = [
  { code: "en", name: "English", nativeName: "English", speechCode: "en-US" },
  { code: "te", name: "Telugu", nativeName: "తెలుగు", speechCode: "te-IN" },
  { code: "hi", name: "Hindi", nativeName: "हिन्दी", speechCode: "hi-IN" },
  { code: "ta", name: "Tamil", nativeName: "தமிழ்", speechCode: "ta-IN" },
  { code: "kn", name: "Kannada", nativeName: "ಕನ್ನಡ", speechCode: "kn-IN" },
  { code: "ml", name: "Malayalam", nativeName: "മലയാളം", speechCode: "ml-IN" },
  { code: "bn", name: "Bengali", nativeName: "বাংলা", speechCode: "bn-IN" },
  { code: "mr", name: "Marathi", nativeName: "मराठी", speechCode: "mr-IN" },
];

export const CONVERSATION_SCENARIOS = [
  {
    id: "daily",
    label: "Daily Conversation",
    mode: "casual",
    category: "Everyday",
    defaultPrompt: "Hey! Great to connect with you today. What did you do yesterday?",
    defaultPromptTe: "హాయ్! ఈ రోజు మీతో మాట్లాడటం చాలా బాగుంది. నిన్న మీరు ఏం చేశారు?",
  },
  {
    id: "introductions",
    label: "Self-Introductions",
    mode: "casual",
    category: "Everyday",
    defaultPrompt: "Hello! Let's practice introducing yourself clearly. Can you tell me your name, where you are from, and what you enjoy learning or doing?",
    defaultPromptTe: "నమస్కారం! మిమ్మల్ని మీరు స్పష్టంగా పరిచయం చేసుకోవడం ప్రాక్టీస్ చేద్దాం. మీ పేరు, మీరు ఎక్కడి నుండి వచ్చారో మరియు మీకు ఏం నేర్చుకోవడం లేదా చేయడం ఇష్టమో చెప్పగలరా?",
  },
  {
    id: "daily_routine",
    label: "Daily Routines",
    mode: "casual",
    category: "Everyday",
    defaultPrompt: "Good to see you! Walk me through your typical morning routine—what time do you wake up, and how do you start your day?",
    defaultPromptTe: "మిమ్మల్ని చూడటం సంతోషంగా ఉంది! మీ సాధారణ ఉదయపు దినచర్య గురించి చెప్పండి—మీరు ఎన్ని గంటలకు నిద్రలేస్తారు మరియు మీ రోజును ఎలా ప్రారంభిస్తారు?",
  },
  {
    id: "job_interview",
    label: "Job Interview",
    mode: "interview",
    category: "Interview",
    defaultPrompt: "Welcome to today's interview! Could you please introduce yourself and tell me a bit about your professional background?",
    defaultPromptTe: "ఈ రోజు ఇంటర్వ్యూకి స్వాగతం! దయచేసి మిమ్మల్ని పరిచయం చేసుకుని, మీ వృత్తిపరమైన అనుభవం గురించి కొంచెం చెప్పగలరా?",
  },
  {
    id: "software_developer",
    label: "Software Developer",
    mode: "workplace",
    category: "Technical",
    defaultPrompt: "Hi there! Let's talk about your recent technical project. What technologies did you build it with, and what architectural decisions did you make?",
    defaultPromptTe: "హాయ్! మీ ఇటీవలి టెక్నికల్ ప్రాజెక్ట్ గురించి మాట్లాడుకుందాం. దానిని ఏ టెక్నాలజీలతో నిర్మించారు మరియు ఏ ముఖ్యమైన ఆర్కిటెక్చర్ నిర్ణయాలు తీసుకున్నారు?",
  },
  {
    id: "hr_conversation",
    label: "HR Conversation",
    mode: "interview",
    category: "HR & Culture",
    defaultPrompt: "Hello! To help us understand your career aspirations, what kind of work environment and culture do you thrive in?",
    defaultPromptTe: "నమస్కారం! మీ కెరీర్ లక్ష్యాలను అర్థం చేసుకోవడానికి, ఎలాంటి పని వాతావరణం మరియు టీమ్ కల్చర్‌లో మీరు బాగా రాణిస్తారో చెప్పగలరా?",
  },
  {
    id: "workplace",
    label: "Workplace English",
    mode: "workplace",
    category: "Professional",
    defaultPrompt: "Good morning! Can you give me a concise status update on your current milestone and let me know if there are any blockers?",
    defaultPromptTe: "శుభోదయం! మీ ప్రస్తుత పని స్థితి గురించి సంక్షిప్తంగా చెప్పగలరా మరియు ఏవైనా అడ్డంకులు ఉన్నాయో తెలియజేయగలరా?",
  },
  {
    id: "professional_discussion",
    label: "Professional Discussions",
    mode: "meetings",
    category: "Professional",
    defaultPrompt: "Thanks for joining the discussion! When planning a new team project, what do you think is the most important factor for success, and why?",
    defaultPromptTe: "ఈ చర్చలో చేరినందుకు ధన్యవాదాలు! కొత్త టీమ్ ప్రాజెక్ట్‌ను ప్లాన్ చేసేటప్పుడు విజయానికి అత్యంత ముఖ్యమైన అంశం ఏమిటని మీరు అనుకుంటున్నారు, ఎందుకు?",
  },
  {
    id: "phone_conversation",
    label: "Phone Conversation",
    mode: "casual",
    category: "Everyday",
    defaultPrompt: "Hi there! Thanks for taking my call. Do you have a couple of minutes to discuss our upcoming project schedule?",
    defaultPromptTe: "హాయ్! నా కాల్ లిఫ్ట్ చేసినందుకు ధన్యవాదాలు. రాబోయే ప్రాజెక్ట్ షెడ్యూల్ గురించి మాట్లాడటానికి మీకు రెండు నిమిషాలు సమయం ఉందా?",
  },
  {
    id: "travel",
    label: "Travel",
    mode: "casual",
    category: "Travel",
    defaultPrompt: "Hello! Welcome to our travel assistance desk. Where are you planning your next journey, and how can I help you?",
    defaultPromptTe: "నమస్కారం! మా ట్రావెల్ సహాయ కేంద్రానికి స్వాగతం. మీరు తదుపరి ప్రయాణం ఎక్కడికి ప్లాన్ చేస్తున్నారు మరియు నేను మీకు ఎలా సహాయపడగలను?",
  },
  {
    id: "shopping",
    label: "Shopping",
    mode: "casual",
    category: "Customer Service",
    defaultPrompt: "Hello, welcome to our store! Are you looking for anything specific today, or would you like some recommendations?",
    defaultPromptTe: "నమస్కారం, మా స్టోర్‌కు స్వాగతం! ఈ రోజు మీరు ప్రత్యేకంగా ఏదైనా వెతుకుతున్నారా, లేక నా నుండి కొన్ని సూచనలు కావాలా?",
  },
  {
    id: "college",
    label: "College",
    mode: "casual",
    category: "Academics",
    defaultPrompt: "Hey! How are your college classes going this semester? What projects are you working on right now?",
    defaultPromptTe: "హాయ్! ఈ సెమిస్టర్‌లో మీ కాలేజీ క్లాసులు ఎలా జరుగుతున్నాయి? ప్రస్తుతం మీరు ఏ ప్రాజెక్ట్‌లపై పని చేస్తున్నారు?",
  },
  {
    id: "free",
    label: "Free Conversation",
    mode: "casual",
    category: "Open",
    defaultPrompt: "Hi! We can talk about anything you'd like today. What would you like to discuss?",
    defaultPromptTe: "హాయ్! ఈ రోజు మీకు నచ్చిన ఏ విషయంపైనైనా మనం మాట్లాడుకోవచ్చు. మీరు దేని గురించి మాట్లాడాలనుకుంటున్నారు?",
  },
];

const INTERNAL_ROUTING_LEAK_RE =
  /General Career Assistant|No domain-specific trigger matched|routing safely to general career assistant|Target Role:\s*Not specified|Verified Skills:\s*None recorded/i;

// Fast dictionary for common educational & QA phrases
const TRANSLATION_MAP = {
  "నాకు ఉద్యోగం కావాలి": "I am looking for a job.",
  "నాకు ఉద్యోగం కావాలి.": "I am looking for a job.",
  "నాకు ఇంటర్వ్యూకి సిద్ధం కావాలి": "I need to prepare for an interview.",
  "నాకు ఇంటర్వ్యూకి సిద్ధం కావాలి.": "I need to prepare for an interview.",
  "I am looking for a software job.": "నేను సాఫ్ట్వేర్ ఉద్యోగం కోసం చూస్తున్నాను.",
  "I am looking for a job.": "నాకు ఉద్యోగం కావాలి.",
  "I need to prepare for an interview.": "నాకు ఇంటర్వ్యూకి సిద్ధం కావాలి.",
  "Hey! Great to connect with you today. What did you do yesterday?":
    "హాయ్! ఈ రోజు మీతో మాట్లాడటం చాలా బాగుంది. నిన్న మీరు ఏం చేశారు?",
};

const communicationService = {
  /**
   * Detect language script of a given text.
   */
  detectLanguage(text = "") {
    if (!text || typeof text !== "string") return "en";
    const trimmed = text.trim();
    if (/[\u0C00-\u0C7F]/.test(trimmed)) return "te"; // Telugu
    if (/[\u0B80-\u0BFF]/.test(trimmed)) return "ta"; // Tamil
    if (/[\u0C80-\u0CFF]/.test(trimmed)) return "kn"; // Kannada
    if (/[\u0D00-\u0D7F]/.test(trimmed)) return "ml"; // Malayalam
    if (/[\u0980-\u09FF]/.test(trimmed)) return "bn"; // Bengali
    if (/[\u0900-\u097F]/.test(trimmed)) return "hi"; // Hindi / Marathi (Devanagari)
    return "en";
  },

  /**
   * Translate text between practice and support languages.
   */
  async translateText({ text, toLanguage = "en", fromLanguage = "auto" }) {
    if (!text || !text.trim()) return "";
    const clean = text.trim();

    // Check fast cache map
    if (TRANSLATION_MAP[clean]) {
      return TRANSLATION_MAP[clean];
    }

    const targetLangObj =
      SUPPORTED_LANGUAGES.find((l) => l.code === toLanguage) ||
      SUPPORTED_LANGUAGES[0];

    // Check matching scenario prompt Telugu translation if target is Telugu
    if (targetLangObj.code === "te") {
      const scenarioMatch = CONVERSATION_SCENARIOS.find((s) => s.defaultPrompt === clean);
      if (scenarioMatch?.defaultPromptTe) return scenarioMatch.defaultPromptTe;
    }

    try {
      const response = await api.post("/communication/translate", {
        text: clean,
        toLanguage: targetLangObj.code,
        fromLanguage,
      });
      const raw =
        response.data?.translatedText ||
        response.data?.data?.translatedText ||
        response.data?.answer ||
        response.data?.reply ||
        (typeof response.data?.message === "string" ? response.data.message : null) ||
        (typeof response.data === "string" ? response.data : "");

      const result = String(raw || "").replace(/^```[a-z]*\s*/i, "").replace(/\s*```$/i, "").trim();
      if (!result || INTERNAL_ROUTING_LEAK_RE.test(result)) {
        return TRANSLATION_MAP[clean] || clean;
      }
      return result;
    } catch (err) {
      console.warn("Translation fallback:", err.message);
      return TRANSLATION_MAP[clean] || clean;
    }
  },

  /**
   * Create a new communication session personalized to candidate's target role.
   */
  async createSession({
    mode = "casual",
    scenarioId = "",
    supportLanguage = "te",
    difficultyLevel = "beginner",
    targetRole = "",
  } = {}) {
    const response = await api.post("/communication/session", {
      mode,
      scenarioId,
      supportLanguage,
      difficultyLevel,
      targetRole,
    });
    return response.data?.data || response.data;
  },

  /**
   * Get current user's active in-progress communication session.
   */
  async getActiveSession() {
    const response = await api.get("/communication/session/active");
    return response.data?.data || response.data?.session || response.data;
  },

  /**
   * Submit a conversational turn to a session.
   */
  async sendTurn(
    sessionId,
    {
      message,
      mode,
      scenarioId,
      supportLanguage = "te",
      inputMode = "text",
      difficultyLevel,
      conversation = [],
    } = {}
  ) {
    const response = await api.post(`/communication/session/${sessionId}/turn`, {
      message,
      mode,
      scenarioId,
      supportLanguage,
      inputMode,
      difficultyLevel,
      conversation,
    });
    return response.data?.data || response.data;
  },

  /**
   * Complete the communication session and obtain comprehensive session summary.
   */
  async completeSession(sessionId) {
    const response = await api.post(`/communication/session/${sessionId}/complete`);
    return response.data?.data || response.data;
  },

  /**
   * Retrieve a communication session by id.
   */
  async getSession(sessionId) {
    const response = await api.get(`/communication/session/${sessionId}`);
    return response.data?.data || response.data;
  },

  /**
   * Get communication session history.
   */
  async getHistory({ mode, limit = 20 } = {}) {
    const params = {};
    if (mode) params.mode = mode;
    if (limit) params.limit = limit;
    const response = await api.get("/communication/history", { params });
    return response.data?.data || response.data;
  },

  /**
   * Get longitudinal performance metrics and trends.
   */
  async getPerformance() {
    const response = await api.get("/communication/performance");
    return response.data?.data || response.data?.performance || response.data;
  },

  /**
   * Send a conversational message (backwards-compatible).
   */
  async sendMessage({ message, conversation = [], mode = "casual", sessionId }) {
    const response = await api.post("/communication/conversation", {
      message,
      conversation,
      mode,
      sessionId,
    });
    return response.data?.data || response.data;
  },

  /**
   * Upload recorded audio blob for pronunciation, reading accuracy, and speaking analysis.
   */
  async analyzePronunciation({ audioBlob, transcript = "", referenceText = "", mode = "casual", durationSeconds = null } = {}) {
    const formData = new FormData();
    if (audioBlob) {
      formData.append("audio", audioBlob, "recording.webm");
    }
    if (transcript) {
      formData.append("transcript", transcript);
    }
    if (referenceText) {
      formData.append("referenceText", referenceText);
    }
    if (mode) {
      formData.append("mode", mode);
    }
    if (durationSeconds != null) {
      formData.append("durationSeconds", String(durationSeconds));
    }

    const response = await api.post("/communication/pronunciation", formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
    return response.data;
  },
};

export const detectLanguage = (text) => communicationService.detectLanguage(text);
export const translateText = (params) => communicationService.translateText(params);

export default communicationService;
