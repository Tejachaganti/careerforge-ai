/**
 * Practice Center Intelligence & Data Models
 * Configures practice domains, presets, company-style mock test templates,
 * question explanation formatting, weak topic identification, and timer utilities.
 */

import {
  FiCode,
  FiZap,
  FiTrendingUp,
  FiBookOpen,
  FiLayers,
  FiCpu,
  FiBriefcase,
  FiCompass,
} from "react-icons/fi"

/**
 * Core Practice Domains aligned with CareerForge Practice Engine v2
 */
export const PRACTICE_DOMAINS = [
  {
    id: "technical",
    type: "technical",
    title: "Technical Concepts",
    subtitle: "Software engineering, syntax, protocols & system design",
    description: "Language mechanics, web architectures, algorithms, databases, OOP, and system fundamentals.",
    icon: FiCode,
    badge: "Core Technical",
    tone: "indigo",
    supportedTopics: [
      "JavaScript",
      "React",
      "Python",
      "Java",
      "SQL",
      "Node.js",
      "DBMS",
      "Operating Systems",
      "Computer Networks",
      "OOP",
      "Git",
      "APIs",
      "Docker",
    ],
    defaultTopic: "JavaScript",
  },
  {
    id: "aptitude",
    type: "aptitude",
    title: "Quantitative Aptitude",
    subtitle: "Numerical fluency, mathematical reasoning & data interpretation",
    description: "Percentages, profit & loss, ratios, time & work, probability, averages, and numerical calculations.",
    icon: FiTrendingUp,
    badge: "Mathematical",
    tone: "emerald",
    supportedTopics: [
      "Percentages",
      "Profit and Loss",
      "Ratio",
      "Averages",
      "Time and Work",
      "Time Speed Distance",
      "Probability",
      "Simple Interest",
      "Compound Interest",
      "Permutation and Combination",
    ],
    defaultTopic: "Percentages",
  },
  {
    id: "logical_reasoning",
    type: "logical_reasoning",
    title: "Logical Reasoning",
    subtitle: "Deductive logic, pattern detection & analytical problem solving",
    description: "Number series, letter series, coding-decoding, blood relations, seating arrangements, and syllogisms.",
    icon: FiZap,
    badge: "Analytical",
    tone: "violet",
    supportedTopics: [
      "Number Series",
      "Letter Series",
      "Coding-Decoding",
      "Blood Relations",
      "Directions",
      "Seating Arrangement",
      "Syllogism",
      "Analogy",
      "Statement and Conclusion",
    ],
    defaultTopic: "Number Series",
  },
  {
    id: "verbal",
    type: "verbal",
    title: "English & Verbal Ability",
    subtitle: "Grammar rules, vocabulary precision & reading comprehension",
    description: "Grammar syntax, error detection, sentence correction, synonyms, antonyms, and verbal proficiency.",
    icon: FiBookOpen,
    badge: "Verbal / English",
    tone: "amber",
    supportedTopics: [
      "Grammar",
      "Vocabulary",
      "Synonyms",
      "Antonyms",
      "Sentence Correction",
      "Reading Comprehension",
      "Fill in the Blanks",
      "Para Jumbles",
    ],
    defaultTopic: "Grammar",
  },
  {
    id: "coding",
    type: "coding",
    title: "Interactive Coding Arena",
    subtitle: "Multi-language code execution with automated test cases",
    description: "Hands-on algorithmic challenges, data structures, and edge-case execution in live sandbox.",
    icon: FiLayers,
    badge: "Hands-On Arena",
    tone: "cyan",
    isExternalRoute: true,
    routePath: "/coding",
    supportedTopics: [
      "Arrays",
      "Strings",
      "Hash Maps",
      "Two Pointers",
      "Sorting",
      "Searching",
      "Recursion",
    ],
    defaultTopic: "Arrays",
  },
]

/**
 * Fast 1-click Quick Practice Topic Presets
 */
export const QUICK_PRACTICE_PRESETS = [
  { label: "Percentages", type: "aptitude", topic: "Percentages", category: "Aptitude" },
  { label: "Profit & Loss", type: "aptitude", topic: "Profit and Loss", category: "Aptitude" },
  { label: "Time & Work", type: "aptitude", topic: "Time and Work", category: "Aptitude" },
  { label: "Number Series", type: "logical_reasoning", topic: "Number Series", category: "Logical" },
  { label: "Blood Relations", type: "logical_reasoning", topic: "Blood Relations", category: "Logical" },
  { label: "Grammar", type: "verbal", topic: "Grammar", category: "Verbal" },
  { label: "Vocabulary", type: "verbal", topic: "Vocabulary", category: "Verbal" },
  { label: "JavaScript", type: "technical", topic: "JavaScript", category: "Technical" },
  { label: "Python", type: "technical", topic: "Python", category: "Technical" },
  { label: "SQL & DBMS", type: "technical", topic: "SQL", category: "Technical" },
  { label: "React", type: "technical", topic: "React", category: "Technical" },
  { label: "APIs & REST", type: "technical", topic: "APIs", category: "Technical" },
]

/**
 * Company-Style Preparation Mock Test Templates
 * IMPORTANT: Explicitly presented as preparation simulations reflecting standard patterns.
 * Never claimed as official or confidential proprietary company material.
 */
export const COMPANY_MOCK_TEST_TEMPLATES = [
  {
    id: "tcs-style",
    companyName: "TCS-style Practice Test",
    subtitle: "National Qualifier Pattern Simulation",
    description: "Standard multi-sectional test covering numerical ability, reasoning logic, and technical foundations.",
    primaryType: "aptitude",
    primaryTopic: "Percentages",
    count: 15,
    durationMinutes: 20,
    difficulty: "medium",
    sections: ["Quantitative Aptitude", "Logical Reasoning", "Technical Knowledge"],
    icon: FiBriefcase,
    badge: "Mass Recruiter Pattern",
  },
  {
    id: "accenture-style",
    companyName: "Accenture-style Preparation",
    subtitle: "Cognitive & Technical Assessment",
    description: "Balanced evaluation of critical thinking, grammar nuances, and core programming principles.",
    primaryType: "logical_reasoning",
    primaryTopic: "Number Series",
    count: 15,
    durationMinutes: 18,
    difficulty: "medium",
    sections: ["Analytical Reasoning", "Verbal Ability", "Common Applications"],
    icon: FiCompass,
    badge: "Cognitive Assessment",
  },
  {
    id: "infosys-style",
    companyName: "Infosys-style Mock Test",
    subtitle: "Specialist & System Engineer Pattern",
    description: "Mathematical problem solving, data interpretation, and verbal comprehension speed test.",
    primaryType: "aptitude",
    primaryTopic: "Profit and Loss",
    count: 15,
    durationMinutes: 25,
    difficulty: "hard",
    sections: ["Mathematical Ability", "Reasoning Ability", "Verbal Ability"],
    icon: FiTrendingUp,
    badge: "Engineering Track",
  },
  {
    id: "cognizant-style",
    companyName: "Cognizant-style Practice",
    subtitle: "GenC & GenC Next Foundation",
    description: "Aptitude drills, error detection in grammar, and fundamental database query mechanics.",
    primaryType: "verbal",
    primaryTopic: "Grammar",
    count: 10,
    durationMinutes: 15,
    difficulty: "medium",
    sections: ["English Proficiency", "Logical Reasoning", "SQL & DBMS"],
    icon: FiBookOpen,
    badge: "Analytical & Verbal",
  },
  {
    id: "capgemini-style",
    companyName: "Capgemini-style Preparation",
    subtitle: "Excellence & Pseudocode Track",
    description: "Algorithmic thinking, pseudocode dry-running, and quick numerical calculation challenges.",
    primaryType: "technical",
    primaryTopic: "JavaScript",
    count: 10,
    durationMinutes: 15,
    difficulty: "medium",
    sections: ["Pseudocode Logic", "Quantitative Skills", "Behavioral Context"],
    icon: FiCpu,
    badge: "Pseudocode & Math",
  },
  {
    id: "amazon-style",
    companyName: "Amazon-style Technical Mock",
    subtitle: "SDE-1 Fundamental Screening",
    description: "Deep-dive technical assessment covering OOP, data structures, and database query optimization.",
    primaryType: "technical",
    primaryTopic: "SQL",
    count: 15,
    durationMinutes: 30,
    difficulty: "hard",
    sections: ["Core Computer Science", "Data Structures", "System Mechanics"],
    icon: FiLayers,
    badge: "Product Tech Screening",
  },
]

/**
 * Format raw seconds into readable MM:SS countdown.
 */
export function formatTimeRemaining(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0))
  const mins = Math.floor(total / 60)
  const secs = total % 60
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`
}

/**
 * Format duration elapsed in minutes & seconds.
 */
export function formatDurationElapsed(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0))
  if (total < 60) return `${total}s`
  const mins = Math.floor(total / 60)
  const secs = total % 60
  return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`
}

/**
 * Structure question evaluation into beginner-friendly 4-part format:
 * 1. Correct Answer
 * 2. Simple Explanation
 * 3. Concrete Example (when applicable)
 * 4. Key Point / Remember callout
 */
export function buildStructuredExplanation(q, resultItem = null) {
  const rawExplanation = String(
    resultItem?.explanation || q?.explanation || ""
  ).trim()

  const topic = String(q?.topic || resultItem?.topic || "Concept").toLowerCase()
  const correctAnswer = String(resultItem?.correctAnswer || q?.correctAnswer || "Option")

  // Default structured breakdown
  let simpleExplanation = rawExplanation || "The selected correct option directly satisfies the underlying rule or mathematical principle."
  let example = null
  let keyPoint = `Always inspect constraints and verify the core rule before selecting an answer in ${q?.topic || "this topic"}.`

  // Topic-specific enrichment for high clarity
  if (topic.includes("sql")) {
    example = "SELECT u.name, o.total FROM Users u JOIN Orders o ON u.id = o.user_id;"
    keyPoint = "JOIN connects matching rows between tables; WHERE filters rows; GROUP BY aggregates."
  } else if (topic.includes("javascript") || topic.includes("js")) {
    example = "const add = (a, b) => a + b; // Arrow function preserves lexical 'this'"
    keyPoint = "Understand execution order: microtasks (Promises) drain before macrotasks (setTimeout)."
  } else if (topic.includes("react")) {
    example = "const [count, setCount] = useState(0); // State changes trigger re-render"
    keyPoint = "Never mutate state directly; always use the setter function to schedule predictable updates."
  } else if (topic.includes("python")) {
    example = "numbers = [x * 2 for x in range(5)] # List comprehension -> [0, 2, 4, 6, 8]"
    keyPoint = "Python emphasizes readability and explicit syntax: indentation defines code blocks."
  } else if (topic.includes("percent")) {
    example = "Formula: Percentage = (Part / Whole) × 100%. If price increases by 20%, multiply by 1.20."
    keyPoint = "Convert percentages to fractions for rapid mental math (e.g., 25% = 1/4, 20% = 1/5)."
  } else if (topic.includes("profit")) {
    example = "Profit = Selling Price - Cost Price. Profit % = (Profit / Cost Price) × 100."
    keyPoint = "Profit and loss percentages are almost always calculated on Cost Price (CP), not Selling Price (SP)."
  } else if (topic.includes("number series") || topic.includes("series")) {
    example = "Pattern: 2, 4, 8, 16 (+2, +4, +8... or ×2 progression)."
    keyPoint = "Check the difference between consecutive numbers first. If difference grows, check ratios or squares."
  } else if (topic.includes("grammar")) {
    example = "Subject-Verb Agreement: 'The group of students IS studying' (Subject is singular 'group')."
    keyPoint = "Identify the core subject of the sentence and ensure the verb matches its singular/plural number."
  } else if (topic.includes("vocabulary") || topic.includes("synonym") || topic.includes("antonym")) {
    example = "Contextual usage: Analyze the sentence tone (positive vs negative) to deduce word meaning."
    keyPoint = "Look at word roots, prefixes, and sentence tone when encountering unfamiliar words."
  }

  return {
    correctAnswer,
    simpleExplanation,
    example,
    keyPoint,
  }
}

/**
 * Identify distinct weak topics from evaluated results.
 */
export function identifyWeakTopics(results = []) {
  if (!Array.isArray(results) || results.length === 0) return []

  const weakMap = new Map()

  results.forEach((item) => {
    if (!item.correct && !item.isCorrect) {
      const topic = item.concept || item.topic || item.category || "Core Competency"
      const current = weakMap.get(topic) || { topic, incorrectCount: 0 }
      current.incorrectCount += 1
      weakMap.set(topic, current)
    }
  })

  return Array.from(weakMap.values()).sort((a, b) => b.incorrectCount - a.incorrectCount)
}

