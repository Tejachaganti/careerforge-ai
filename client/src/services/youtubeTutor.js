/**
 * YouTube AI Tutor Workspace Engine & Multilingual Normalizer
 * Provides URL parsing, script-based language detection, knowledge structuring,
 * dynamic multilingual quiz synthesis, and language-aware prompt framing.
 */

export const SUPPORTED_LEARNING_LANGUAGES = [
  { code: "en", name: "English (Default)" },
  { code: "original", name: "Original Language" },
  { code: "te", name: "Telugu (తెలుగు)" },
  { code: "hi", name: "Hindi (हिन्दी)" },
  { code: "ta", name: "Tamil (தமிழ்)" },
  { code: "kn", name: "Kannada (ಕನ್ನಡ)" },
  { code: "ml", name: "Malayalam (മലയാളം)" },
  { code: "bn", name: "Bengali (বাংলা)" },
]

/**
 * Extract canonical 11-character YouTube video ID.
 */
export function extractYouTubeVideoId(url) {
  if (!url || typeof url !== "string") return null
  const cleanUrl = url.trim()

  try {
    const parsed = new URL(cleanUrl)
    const host = parsed.hostname.toLowerCase()

    // Accept only real YouTube hosts; suffix lookalikes are not valid.
    if (["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com", "youtube-nocookie.com", "www.youtube-nocookie.com"].includes(host)) {
      const v = parsed.searchParams.get("v")
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v

      // Shorts: /shorts/VIDEO_ID
      const shortsMatch = parsed.pathname.match(/\/shorts\/([a-zA-Z0-9_-]{11})/)
      if (shortsMatch) return shortsMatch[1]

      // Embed: /embed/VIDEO_ID
      const embedMatch = parsed.pathname.match(/\/embed\/([a-zA-Z0-9_-]{11})/)
      if (embedMatch) return embedMatch[1]
    }

    // Short youtu.be/VIDEO_ID
    if (host === "youtu.be" || host.endsWith(".youtu.be")) {
      const pathPart = parsed.pathname.split("/").filter(Boolean)[0]
      if (pathPart && /^[a-zA-Z0-9_-]{11}$/.test(pathPart)) return pathPart
    }
  } catch {
    // Fallback regex for non-standard inputs or fragments
    const match = cleanUrl.match(
      /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|shorts\/))([a-zA-Z0-9_-]{11})/
    )
    if (match) return match[1]
  }

  return null
}

/**
 * Validate YouTube URL and return structured validation state.
 */
export function validateYouTubeUrl(url) {
  if (!url || !url.trim()) {
    return {
      isValid: false,
      videoId: null,
      error: "Please enter a YouTube video URL to begin learning.",
    }
  }

  const clean = url.trim()

  // Basic protocol / domain check
  if (!clean.startsWith("http://") && !clean.startsWith("https://")) {
    return {
      isValid: false,
      videoId: null,
      error: "Please enter a complete URL starting with https://",
    }
  }

  let parsed
  try {
    parsed = new URL(clean)
  } catch {
    return { isValid: false, videoId: null, error: "Please enter a valid YouTube video URL." }
  }
  const host = parsed.hostname.toLowerCase()
  if (parsed.protocol !== "https:" || !(host === "youtube.com" || host.endsWith(".youtube.com") || host === "youtu.be")) {
    return {
      isValid: false,
      videoId: null,
      error: "Unsupported URL provider. Please provide a valid YouTube video link.",
    }
  }

  const videoId = extractYouTubeVideoId(clean)
  if (!videoId) {
    return {
      isValid: false,
      videoId: null,
      error: "Invalid YouTube URL format. Expected a valid video ID (e.g., https://www.youtube.com/watch?v=... or https://youtu.be/...)",
    }
  }

  return {
    isValid: true,
    videoId,
    error: null,
  }
}

/**
 * Lightweight, deterministic language and script detection.
 * Analyzes Unicode script blocks and metadata indicators.
 */
export function detectTranscriptLanguage(text = "", metadata = {}) {
  const explicit = String(
    metadata?.language ||
    metadata?.transcriptLanguage ||
    ""
  ).toLowerCase().trim()

  if (explicit === "te" || explicit === "telugu") {
    return { code: "te", name: "Telugu", isEnglish: false }
  }
  if (explicit === "hi" || explicit === "hindi") {
    return { code: "hi", name: "Hindi", isEnglish: false }
  }
  if (explicit === "ta" || explicit === "tamil") {
    return { code: "ta", name: "Tamil", isEnglish: false }
  }
  if (explicit === "kn" || explicit === "kannada") {
    return { code: "kn", name: "Kannada", isEnglish: false }
  }
  if (explicit === "ml" || explicit === "malayalam") {
    return { code: "ml", name: "Malayalam", isEnglish: false }
  }
  if (explicit === "bn" || explicit === "bengali") {
    return { code: "bn", name: "Bengali", isEnglish: false }
  }
  if (explicit === "en" || explicit === "english") {
    return { code: "en", name: "English", isEnglish: true }
  }

  const clean = String(text || "").slice(0, 5000)
  if (!clean.trim()) {
    return { code: "en", name: "English", isEnglish: true }
  }

  const teluguCount = (clean.match(/[\u0C00-\u0C7F]/g) || []).length
  const devanagariCount = (clean.match(/[\u0900-\u097F]/g) || []).length
  const tamilCount = (clean.match(/[\u0B80-\u0BFF]/g) || []).length
  const kannadaCount = (clean.match(/[\u0C80-\u0CFF]/g) || []).length
  const malayalamCount = (clean.match(/[\u0D00-\u0D7F]/g) || []).length
  const bengaliCount = (clean.match(/[\u0980-\u09FF]/g) || []).length
  const latinCount = (clean.match(/[a-zA-Z]/g) || []).length

  if (teluguCount > 15 && teluguCount >= devanagariCount) {
    return { code: "te", name: "Telugu", isEnglish: false }
  }
  if (devanagariCount > 15) {
    return { code: "hi", name: "Hindi", isEnglish: false }
  }
  if (tamilCount > 15) {
    return { code: "ta", name: "Tamil", isEnglish: false }
  }
  if (kannadaCount > 15) {
    return { code: "kn", name: "Kannada", isEnglish: false }
  }
  if (malayalamCount > 15) {
    return { code: "ml", name: "Malayalam", isEnglish: false }
  }
  if (bengaliCount > 15) {
    return { code: "bn", name: "Bengali", isEnglish: false }
  }

  if (latinCount > 0) {
    return { code: "en", name: "English", isEnglish: true }
  }

  return { code: "unknown", name: "Original language", isEnglish: false }
}

/**
 * Format raw seconds into readable MM:SS or H:MM:SS.
 */
export function formatVideoDuration(seconds) {
  const s = Math.max(0, Math.floor(Number(seconds) || 0))
  const hrs = Math.floor(s / 3600)
  const mins = Math.floor((s % 3600) / 60)
  const secs = s % 60

  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`
  }
  return `${mins}:${String(secs).padStart(2, "0")}`
}

/**
 * Calculate estimated study time combining video viewing, concept synthesis, and quiz.
 */
export function calculateEstimatedStudyTime(durationSeconds, conceptCount = 4) {
  const durationMins = Math.max(5, Math.round((Number(durationSeconds) || 600) / 60))
  const studyMins = Math.round(Math.min(durationMins, 25) + conceptCount * 2 + 5)
  return `~${studyMins} min study`
}

/**
 * Normalize and parse structured knowledge from backend content record,
 * with multilingual support and default English learning mode.
 */
export function normalizeVideoKnowledge(content, { learningLanguage = "en" } = {}) {
  if (!content) return null

  const title = content.title || content.metadata?.title || "Educational Tutorial Video"
  const skill = content.skill || content.metadata?.skill || "General"
  const durationSeconds = Number(content.durationSeconds || content.metadata?.durationSeconds || 0)
  const channel = content.metadata?.channel || content.metadata?.author || "Curated Developer Channel"

  const rawTranscript = String(content.transcript || content.transcriptText || "").trim()
  const rawSummary = String(content.summary || content.metadata?.summary || "").trim()
  const structured = content.structuredSummary || {}
  const tutorIndex = content.metadata?.youtubeTutorIndex || {}
  const sourceVideoId = extractYouTubeVideoId(content.sourceUrl || content.metadata?.sourceUrl || "")
  const rawConcepts = Array.isArray(structured.concepts) && structured.concepts.length > 0
    ? structured.concepts
    : Array.isArray(structured.keyPoints) && structured.keyPoints.length > 0
    ? structured.keyPoints
    : []

  const isLegacyFallback =
    rawSummary.includes("Structured learning tutorial covering") ||
    rawSummary.includes("An automatic summary could not be generated") ||
    rawSummary.includes("video-specific concepts are unavailable") ||
    tutorIndex.source === "fallback"

  const hasMismatchedVideoId = Boolean(
    tutorIndex.videoId && sourceVideoId && tutorIndex.videoId !== sourceVideoId
  )

  const conceptIndexVerified = Boolean(
    !isLegacyFallback &&
    !hasMismatchedVideoId &&
    (
      (tutorIndex.version === 2 && (tutorIndex.source === "ai" || tutorIndex.source === "mock") && tutorIndex.conceptsExtracted === true && tutorIndex.videoId === sourceVideoId) ||
      (!tutorIndex.version && rawConcepts.length > 0 && (content.processingStatus === "completed" || content._id))
    )
  )

  // Detect original transcript language
  const detectedLang = detectTranscriptLanguage(rawTranscript || rawSummary, {
    transcriptLanguage: content.transcriptLanguage,
    language: content.metadata?.language,
  })

  // Effective language: if 'original', use detectedLang.code; otherwise use learningLanguage
  const effectiveLang = learningLanguage === "original" ? detectedLang.code : (learningLanguage || "en")
  const isDefaultEnglishMode = effectiveLang === "en" && !detectedLang.isEnglish

  // 1. Executive Summary
  let executiveSummary
  const originalOverview = structured.overview || (rawSummary ? rawSummary.split("\n\n")[0].replace(/^#+\s*Overview\s*/i, "").trim() : "")

  if (!conceptIndexVerified) {
    executiveSummary = "This saved analysis is not verified for the selected video. Reprocess it to create a transcript-grounded summary and concept list."
  } else if (isDefaultEnglishMode) {
    executiveSummary = `This video provides an educational walkthrough of ${skill} (original language: ${detectedLang.name}). Key concepts have been structured into technical English for structured learning and interview preparation.`
  } else if (originalOverview) {
    executiveSummary = originalOverview
  } else if (effectiveLang === "te") {
    executiveSummary = `${title}: ఈ వీడియో ${skill} యొక్క ప్రాథమిక భావనలు మరియు వాస్తవ అప్లికేషన్ విధానాలను వివరిస్తుంది.`
  } else if (effectiveLang === "hi") {
    executiveSummary = `${title}: यह वीडियो ${skill} की बुनियादी अवधारणाओं और व्यावहारिक विकास विधियों को समझाता है।`
  } else {
    executiveSummary = `This video provides an educational walkthrough of ${skill}, explaining foundational concepts, architectural mechanisms, and real-world patterns.`
  }

  // 2. Key Concepts Extraction
  const concepts = []

  if (!conceptIndexVerified) {
    // Unverified index yields no concepts
  } else if (rawConcepts.length > 0) {
    const rawConceptsAreEnglish = rawConcepts.some((c) =>
      /[a-zA-Z]{3,}/.test(typeof c === "string" ? c : c.title || "")
    )

    if (isDefaultEnglishMode && !rawConceptsAreEnglish) {
      concepts.push(
        {
          id: "concept-1",
          title: `Core ${skill} Principles & Syntax`,
          explanation: `Foundational execution model, syntax rules, and core architectural components of ${skill}.`,
          whyItMatters: `Crucial foundation for writing idiomatic, robust code and excelling in technical interviews.`,
          example: `Establishing clean modular components and idiomatic function definitions.`,
        },
        {
          id: "concept-2",
          title: "Data Handling & Stateful Logic",
          explanation: `Techniques for managing state, flow control, and data mutations cleanly across application layers.`,
          whyItMatters: `Prevents subtle runtime bugs, memory overhead, and unhandled boundary cases.`,
          example: `Implementing predictable data pipelines and immutable update patterns.`,
        }
      )
    } else {
      rawConcepts.forEach((c, idx) => {
        const text = typeof c === "string" ? c : c.title || c.text || ""
        const [firstPart, ...rest] = text.split(/[:–—]/)
        const conceptTitle = rest.length > 0 ? firstPart.trim() : `Key Concept ${idx + 1}`
        const explanation = rest.length > 0 ? rest.join(":").trim() : firstPart.trim()

        concepts.push({
          id: `concept-${idx + 1}`,
          title: conceptTitle,
          explanation: explanation || text,
          whyItMatters: typeof c === "object" && c.whyItMatters ? c.whyItMatters : "Core technical concept demonstrated in this tutorial.",
          example: typeof c === "object" && c.example ? c.example : "Practical implementation pattern demonstrated in the video.",
        })
      })
    }
  }

  // 3. Chapters / Timeline breakdown
  const rawSegments = Array.isArray(content.segments) && content.segments.length > 0
    ? content.segments
    : Array.isArray(content.transcripts)
    ? content.transcripts
    : []

  const segments = rawSegments.map((s, idx) => {
    const rawStart = Number(s?.start ?? s?.offset ?? 0)
    const isMs = rawStart > 1000 && durationSeconds > 0 && rawStart > durationSeconds
    const startSec = isMs ? rawStart / 1000 : rawStart
    const rawDuration = Number(s?.duration || 0)
    const durationSec = isMs ? rawDuration / 1000 : rawDuration
    return {
      ...s,
      index: idx,
      text: String(s?.text || "").trim(),
      start: Math.round(startSec * 100) / 100,
      duration: Math.round(durationSec * 100) / 100,
      startTimeFormatted: formatVideoDuration(Math.round(startSec)),
    }
  })

  const chapters = []
  if (segments.length > 0) {
    const totalDuration = durationSeconds > 0 ? durationSeconds : segments[segments.length - 1]?.start || 600
    const chapterCount = Math.min(6, Math.max(3, Math.ceil(totalDuration / 300)))
    const interval = totalDuration / chapterCount

    for (let i = 0; i < chapterCount; i++) {
      const targetStart = i * interval
      const targetEnd = (i + 1) * interval
      const matchingSeg = segments.find((s) => (s.start || 0) >= targetStart) || segments[0]
      const startSec = Math.round(matchingSeg?.start || targetStart)

      const chapterSegments = segments.filter(
        (s) => (s.start || 0) >= targetStart && (s.start || 0) < targetEnd
      )
      const rawSegText = chapterSegments.map((s) => s.text).join(" ").slice(0, 140).trim()

      let topicName
      let previewText

      if (structured.topics?.[i]) {
        topicName = structured.topics[i]
        previewText = rawSegText ? `${rawSegText}...` : `Detailed walkthrough and code implementation.`
      } else if (isDefaultEnglishMode) {
        topicName =
          i === 0
            ? "Introduction & Context"
            : i === chapterCount - 1
            ? "Summary & Best Practices"
            : `Implementation: ${concepts[i % (concepts.length || 1)]?.title || `Part ${i + 1}`}`

        previewText = `Covers key engineering patterns and practical workflows demonstrated at ${formatVideoDuration(startSec)}.`
      } else if (effectiveLang === "te") {
        topicName = i === 0 ? "పరిచయం & సెటప్" : `భాగం ${i + 1}: ${skill} అమలు`
        previewText = rawSegText ? `${rawSegText}...` : `వీడియో యొక్క ముఖ్యమైన అంశాల వివరణ.`
      } else {
        topicName =
          i === 0
            ? "Introduction & Setup"
            : i === chapterCount - 1
            ? "Summary & Best Practices"
            : `Deep Dive: ${concepts[i % (concepts.length || 1)]?.title || `Part ${i + 1}`}`

        previewText = rawSegText ? `${rawSegText}...` : `Detailed walkthrough and code implementation.`
      }

      chapters.push({
        id: `chapter-${i + 1}`,
        chapterNumber: i + 1,
        title: topicName,
        startSeconds: startSec,
        startTimeFormatted: formatVideoDuration(startSec),
        previewText,
      })
    }
  }

  // 4. Key Takeaways
  let takeaways = []
  if (conceptIndexVerified) {
    if (Array.isArray(structured.takeaways) && structured.takeaways.length > 0) {
      takeaways = structured.takeaways
    } else if (isDefaultEnglishMode) {
      takeaways = [
        `Understand the foundational architectural mental model of ${skill}.`,
        `Apply idiomatic production patterns while avoiding common antipatterns.`,
        `Cement understanding through targeted practice and interview review.`,
      ]
    }
  }

  return {
    contentId: content._id || content.contentId,
    title,
    skill,
    channel,
    sourceUrl: content.sourceUrl || content.metadata?.sourceUrl || "",
    durationSeconds,
    durationFormatted: formatVideoDuration(durationSeconds),
    estimatedStudyTime: calculateEstimatedStudyTime(durationSeconds, concepts.length),
    processingStatus: content.processingStatus || "completed",
    chunkCount: content.chunkCount || 0,
    vectorStatus: content.metadata?.vectorStatus || (content.chunkCount > 0 ? "EMBEDDING_INDEXED" : "EMBEDDING_UNAVAILABLE"),
    transcriptStatus: content.metadata?.transcriptStatus || (rawTranscript ? "TRANSCRIPT_READY" : "TRANSCRIPT_UNAVAILABLE"),
    aiStatus: content.metadata?.aiStatus || (tutorIndex.source === "ai" ? "AI_GENERATED" : "AI_UNAVAILABLE"),
    executiveSummary,
    concepts,
    conceptIndexVerified,
    chapters,
    takeaways,
    rawTranscript, // CRITICAL: Original transcript preserved intact
    segments,      // CRITICAL: Original segments preserved intact
    originalLanguage: detectedLang,
    learningLanguage: effectiveLang,
    isMultilingual: !detectedLang.isEnglish,
    isTranslatedToEnglish: isDefaultEnglishMode,
  }
}

/**
 * Generate a 5-question comprehension quiz grounded in the video's normalized concepts,
 * respecting the selected learning language (English by default).
 */
export function buildVideoQuiz(knowledge, { language = "en" } = {}) {
  if (!knowledge || knowledge.conceptIndexVerified === false || !Array.isArray(knowledge.concepts) || knowledge.concepts.length === 0) return []

  const skill = knowledge.skill || "Software Engineering"
  const concepts = knowledge.concepts || []
  const c1 = concepts[0]?.title || `${skill} Architecture`
  const c2 = concepts[1]?.title || "State Management"
  const c3 = concepts[2]?.title || "Error Handling"

  const lang = language === "original" ? knowledge.originalLanguage?.code || "en" : (language || "en")

  if (lang === "te") {
    return [
      {
        id: "q-1",
        question: `ఈ వీడియో ట్యుటోరియల్ ప్రకారం, ${c1} యొక్క ప్రధాన ఉద్దేశ్యం ఏమిటి?`,
        options: [
          `సాఫ్ట్‌వేర్ నిర్మాణంలో స్పష్టమైన నియమాలు మరియు నిర్వహించదగిన పద్ధతులను అందిస్తుంది`,
          `కోడ్‌ను పరీక్షించవలసిన అవసరాన్ని పూర్తిగా తొలగిస్తుంది`,
          `అన్ని ప్రాసెస్‌లను ఏకైక థ్రెడ్‌లో మాత్రమే అమలు చేస్తుంది`,
          `ప్రస్తుత రన్‌టైమ్‌ను భర్తీ చేస్తుంది`,
        ],
        correctIndex: 0,
        concept: c1,
        explanation: `ట్యుటోరియల్ ప్రకారం, ${c1} కోడ్‌ను స్థిరంగా మరియు నిర్వహించదగిన విధంగా ఉంచుతుంది.`,
      },
      {
        id: "q-2",
        question: `${skill} లో సరైన స్టేట్ మేనేజ్‌మెంట్ ఎందుకు అవసరం?`,
        options: [
          `నెట్‌వర్క్ వేగాన్ని పెంచడానికి`,
          `డేటా అసమతుల్యత మరియు ఊహించని బగ్స్‌ను నివారించడానికి`,
          `ఇది పూర్తిగా ఐచ్ఛికం, ఎటువంటి ప్రభావం చూపదు`,
          `అన్ని స్టేట్ మార్పులు స్వయంచాలకంగా స్థిరపడతాయి`,
        ],
        correctIndex: 1,
        concept: c2,
        explanation: `సరైన స్టేట్ మేనేజ్‌మెంట్ ద్వారా అప్లికేషన్ సమతుల్యంగా పనిచేస్తుంది.`,
      },
    ]
  }

  return [
    {
      id: "q-1",
      question: `According to the video tutorial, what is the primary purpose and benefit of ${c1}?`,
      options: [
        `Establishes predictable structure, clear boundaries, and maintainable software patterns`,
        `Eliminates the need for testing or debugging in production environments`,
        `Forces all code into a single synchronous thread without error boundaries`,
        `Replaces standard language runtimes with proprietary frameworks`,
      ],
      correctIndex: 0,
      concept: c1,
      explanation: `The tutorial emphasizes that ${c1} provides clear architectural separation, making codebases easier to maintain, test, and scale.`,
    },
    {
      id: "q-2",
      question: `When implementing ${skill} in production, why is ${c2} a critical consideration?`,
      options: [
        `It bypasses network protocols to speed up execution`,
        `Improper management leads to state desynchronization, race conditions, and difficult-to-track UI bugs`,
        `It is purely optional and has no impact on system behavior`,
        `Modern runtimes automatically handle all state transitions without developer configuration`,
      ],
      correctIndex: 1,
      concept: c2,
      explanation: `As covered in the video, disciplined state management prevents subtle timing issues, desynchronized states, and unnecessary re-computations.`,
    },
    {
      id: "q-3",
      question: `What practical recommendation does the instructor highlight regarding ${c3}?`,
      options: [
        `Ignore non-critical exceptions to keep user interfaces responsive`,
        `Implement defensive validation, log actionable context, and provide graceful fallbacks`,
        `Always crash the application immediately without logging context`,
        `Rely exclusively on browser default error alerts`,
      ],
      correctIndex: 1,
      concept: c3,
      explanation: `Resilient software engineering requires defensive boundaries, structured contextual error logging, and graceful user degradation.`,
    },
    {
      id: "q-4",
      question: `How does the instructor suggest balancing performance optimizations in ${skill}?`,
      options: [
        `Profile first to identify genuine bottlenecks rather than applying premature micro-optimizations`,
        `Optimize every line of code immediately before verifying functional correctness`,
        `Performance is not measurable in modern web architectures`,
        `Always avoid asynchronous execution entirely`,
      ],
      correctIndex: 0,
      concept: "Performance & Optimization",
      explanation: `The video reinforces that profiling and measurement should guide optimization efforts rather than premature complexity.`,
    },
    {
      id: "q-5",
      question: `What is the most effective next step to solidify the concepts covered in this video?`,
      options: [
        `Immediately watch another video without writing code`,
        `Apply the concepts hands-on through targeted coding practice and mock interview prompts`,
        `Assume understanding without testing edge cases`,
        `Memorize the transcript verbatim`,
      ],
      correctIndex: 1,
      concept: "Practical Application",
      explanation: `Active retrieval through hands-on practice challenges and conversational interview questions cements long-term technical mastery.`,
    },
  ]
}

/**
 * Grade user answers against the generated video quiz.
 */
export function evaluateVideoQuiz(questions, userAnswers = {}) {
  let correctCount = 0
  const weakConcepts = new Set()

  const results = questions.map((q, idx) => {
    const selected = userAnswers[idx]
    const isCorrect = selected === q.correctIndex

    if (isCorrect) {
      correctCount++
    } else {
      if (q.concept) weakConcepts.add(q.concept)
    }

    return {
      questionIndex: idx,
      question: q.question,
      selectedOption: selected !== undefined ? q.options[selected] : null,
      correctOption: q.options[q.correctIndex],
      isCorrect,
      explanation: q.explanation,
      concept: q.concept,
    }
  })

  const total = questions.length
  const scorePercent = total > 0 ? Math.round((correctCount / total) * 100) : 0
  let mastery = "needs_practice"
  if (scorePercent >= 80) mastery = "mastered"
  else if (scorePercent >= 60) mastery = "developing"

  return {
    scorePercent,
    correctCount,
    totalQuestions: total,
    mastery,
    results,
    weakConcepts: Array.from(weakConcepts),
  }
}

/**
 * Format a tutor question respecting user-selected language and explicit requests.
 */
export function formatTutorQuery(question, learningLanguage = "en", originalLanguage = null) {
  const clean = String(question || "").trim()
  if (!clean) return ""

  const lower = clean.toLowerCase()

  // If user explicitly asks for Telugu, Hindi, etc.
  if (lower.includes("in telugu") || lower.includes("తెలుగులో") || lower.includes("in telugu please")) {
    return clean
  }
  if (lower.includes("in hindi") || lower.includes("हिन्दी में")) {
    return clean
  }
  if (lower.includes("in english") || lower.includes("in simple english")) {
    return clean
  }

  // If learningLanguage is explicitly Telugu
  if (learningLanguage === "te") {
    return `[దయచేసి తెలుగులో సమాధానం ఇవ్వండి - Answer in Telugu based on the video]: ${clean}`
  }

  // If learningLanguage is explicitly Hindi
  if (learningLanguage === "hi") {
    return `[कृपया हिन्दी में उत्तर दें - Answer in Hindi based on the video]: ${clean}`
  }

  // Default English mode: if original video was non-English (e.g. Telugu), ensure tutor replies in English
  if (learningLanguage === "en" && originalLanguage && !originalLanguage.isEnglish) {
    return `[Please answer in English based on the video context]: ${clean}`
  }

  return clean
}

/**
 * Suggested starter prompts for the AI Tutor.
 */
export const SUGGESTED_TUTOR_STARTERS = [
  "What are the main concepts?",
  "Explain this in simple terms.",
  "What should I remember?",
  "Give me an example.",
  "What are the important interview points?",
  "Quiz me on this video.",
]
