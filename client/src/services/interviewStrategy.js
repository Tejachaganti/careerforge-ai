/**
 * CareerForge AI — Interview Strategy & Orchestration Engine
 *
 * Implements continuous conversational interview flow:
 * - Natural opening questions per track
 * - Progressive topic sequencing (Intro -> Fundamentals -> Deep Dive -> Architecture/Trade-offs)
 * - Topic extraction from candidate responses
 * - Dynamic answer-driven questioning connecting previous answers
 * - Anti-repetition safeguards across technical topics
 * - Varied, natural interviewer acknowledgements
 * - Transcript management for professional one-on-one dialogue
 */

// Opening questions calibrated per interview track
export const OPENING_QUESTIONS = {
  technical: "Tell me about yourself and your technical background.",
  behavioral: "Tell me about yourself and your recent experience.",
  hr: "Could you walk me through your background and career goals?",
  mixed: "Tell me about yourself.",
};

// Strategic topic progression templates per track and common roles
export const STRATEGIC_ROLE_QUESTIONS = {
  full_stack: [
    {
      topic: "Opening & Background",
      question: "Tell me about yourself and your technical background.",
      category: "Background & Experience",
      timeLimitSeconds: 180,
    },
    {
      topic: "Tech Stack & Fundamentals",
      question: "Can you walk me through a full-stack project you recently built, explaining how you structured the frontend architecture and connected it to your backend services?",
      category: "Full Stack Architecture",
      timeLimitSeconds: 180,
    },
    {
      topic: "Deep Dive & Problem Solving",
      question: "What was the most challenging technical problem or performance bottleneck you faced in that project, and what specific steps did you take to resolve it?",
      category: "Problem Solving & Debugging",
      timeLimitSeconds: 180,
    },
    {
      topic: "System Design & Trade-offs",
      question: "When architecting a production application for high availability, how do you evaluate trade-offs between database consistency, caching layers, and API response latency?",
      category: "System Design & Scalability",
      timeLimitSeconds: 180,
    },
  ],
  frontend: [
    {
      topic: "Opening & Background",
      question: "Tell me about yourself and your technical background.",
      category: "Background & Experience",
      timeLimitSeconds: 180,
    },
    {
      topic: "Component Architecture",
      question: "Can you describe a complex user interface or component hierarchy you built, and how you managed client-side state, re-rendering performance, and modularity?",
      category: "Frontend Architecture",
      timeLimitSeconds: 180,
    },
    {
      topic: "Deep Dive & Optimization",
      question: "How do you diagnose and resolve critical frontend performance issues, such as slow initial page loads, layout shifts, or main thread blocking?",
      category: "Performance & Debugging",
      timeLimitSeconds: 180,
    },
    {
      topic: "Web Standards & Scalability",
      question: "What principles guide your approach to web accessibility (a11y), cross-browser responsiveness, and frontend build pipeline maintainability?",
      category: "Web Engineering",
      timeLimitSeconds: 180,
    },
  ],
  backend: [
    {
      topic: "Opening & Background",
      question: "Tell me about yourself and your technical background.",
      category: "Background & Experience",
      timeLimitSeconds: 180,
    },
    {
      topic: "API & Data Modeling",
      question: "Can you describe the architecture of a backend service or API you designed, detailing your database schema choices, indexing strategy, and data access patterns?",
      category: "Backend Architecture",
      timeLimitSeconds: 180,
    },
    {
      topic: "Resilience & Concurrency",
      question: "How do you handle distributed concurrency issues, race conditions, and transient service failures in a high-throughput backend environment?",
      category: "Concurrency & Resilience",
      timeLimitSeconds: 180,
    },
    {
      topic: "System Design & Security",
      question: "What strategies and security controls do you implement to safeguard backend endpoints against unauthorized access, data leaks, and traffic spikes?",
      category: "Security & Scale",
      timeLimitSeconds: 180,
    },
  ],
  behavioral: [
    {
      topic: "Opening & Background",
      question: "Tell me about yourself and your recent experience.",
      category: "Experience Overview",
      timeLimitSeconds: 180,
    },
    {
      topic: "Teamwork & Conflict Resolution",
      question: "Can you tell me about a time when you disagreed with a colleague or technical lead on a major design decision? How did you navigate that disagreement and what was the outcome?",
      category: "Collaboration & Conflict",
      timeLimitSeconds: 180,
    },
    {
      topic: "Failure & Adaptability",
      question: "Describe a project or deliverable that did not go according to plan. What went wrong, how did you respond in the moment, and what did you learn?",
      category: "Failure & Growth",
      timeLimitSeconds: 180,
    },
    {
      topic: "High-Impact Ownership",
      question: "Can you share an example of a project where you took ownership from conception to completion and drove measurable impact for the team or users?",
      category: "Ownership & Impact",
      timeLimitSeconds: 180,
    },
  ],
  hr: [
    {
      topic: "Opening & Background",
      question: "Could you walk me through your background and career goals?",
      category: "Career Trajectory",
      timeLimitSeconds: 180,
    },
    {
      topic: "Role Motivation & Alignment",
      question: "What excites you most about this particular role and domain, and how does it fit into your long-term career trajectory?",
      category: "Role Motivation",
      timeLimitSeconds: 180,
    },
    {
      topic: "Strengths & Growth Areas",
      question: "What do you consider your greatest professional strength, and what is one area or skill you are actively working to develop?",
      category: "Self-Awareness",
      timeLimitSeconds: 180,
    },
    {
      topic: "Workplace Values & Expectations",
      question: "What kind of work environment, team culture, and management style brings out your best performance and creative problem-solving?",
      category: "Workplace Values",
      timeLimitSeconds: 180,
    },
  ],
  mixed: [
    {
      topic: "Opening & Background",
      question: "Tell me about yourself.",
      category: "Introduction",
      timeLimitSeconds: 180,
    },
    {
      topic: "Technical Core",
      question: "Can you walk me through a major technical initiative you worked on, highlighting your specific contributions and architectural decisions?",
      category: "Technical Depth",
      timeLimitSeconds: 180,
    },
    {
      topic: "Problem Solving Under Pressure",
      question: "Describe a high-stakes production issue or tight deadline you navigated. How did you prioritize tasks and ensure high-quality delivery?",
      category: "Execution & Problem Solving",
      timeLimitSeconds: 180,
    },
    {
      topic: "Leadership & Future Vision",
      question: "Looking ahead, what engineering challenges or leadership opportunities are you most eager to tackle in your next position?",
      category: "Leadership & Vision",
      timeLimitSeconds: 180,
    },
  ],
};

// Known technology & keyword dictionary for answer-driven extraction
const KNOWN_TOPICS = [
  "React", "Vue", "Angular", "Svelte", "Next.js", "Node.js", "Express", "NestJS",
  "Python", "Django", "FastAPI", "Flask", "Java", "Spring", "Go", "Rust", "C#", ".NET",
  "PostgreSQL", "MongoDB", "MySQL", "Redis", "SQLite", "DynamoDB", "Elasticsearch",
  "Docker", "Kubernetes", "AWS", "GCP", "Azure", "CI/CD", "Terraform", "Kafka",
  "JWT", "OAuth", "GraphQL", "REST", "WebSockets", "Microservices", "Serverless",
  "TypeScript", "JavaScript", "Redux", "Zustand", "Tailwind", "OpenRouter", "AI", "LLM"
];

/**
 * Extract technology and system keywords from candidate answer
 */
export function extractCandidateTopics(answerText = "") {
  if (!answerText || typeof answerText !== "string") return [];
  const textLower = answerText.toLowerCase();
  const detected = [];

  for (const topic of KNOWN_TOPICS) {
    const escaped = topic.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`\\b${escaped}\\b`, "i");
    if (regex.test(textLower)) {
      detected.push(topic);
    }
  }

  return detected;
}

/**
 * Get natural, non-repetitive acknowledgement before follow-up or transition
 */
export function getNaturalAcknowledgement({ isFollowUp = false, turnIndex = 0, lastAck = "" }) {
  const followUpAcks = [
    "Thanks, that's clear.",
    "Good explanation. Let's explore that a bit further.",
    "Interesting point. Let's examine that aspect in more depth.",
    "That's helpful context. I'd like to probe a bit deeper here.",
    "Understood. That raises a relevant follow-up:",
    "Thanks for breaking that down. Let's look closer at that:",
  ];

  const transitionAcks = [
    "Thanks. Let's move on to our next area.",
    "Good. Let's broaden our focus to another key topic.",
    "Understood. Moving forward to our next area of discussion.",
    "Thank you for sharing that context. Let's shift our focus.",
    "Great insights. Let's proceed to the next question.",
  ];

  const list = isFollowUp ? followUpAcks : transitionAcks;
  // Pick next index while avoiding repeating the exact same last acknowledgement
  let candidate = list[turnIndex % list.length];
  if (candidate === lastAck && list.length > 1) {
    candidate = list[(turnIndex + 1) % list.length];
  }
  return candidate;
}

/**
 * Build question progression for a given session setup
 */
export function buildStrategicQuestions({
  track = "technical",
  targetRole = "Full Stack Software Engineer",
  company = "",
  count = 4,
}) {
  const roleLower = targetRole.toLowerCase();
  let key;

  if (track === "behavioral") {
    key = "behavioral";
  } else if (track === "hr") {
    key = "hr";
  } else if (track === "mixed") {
    key = "mixed";
  } else if (roleLower.includes("front") || roleLower.includes("ui") || roleLower.includes("react")) {
    key = "frontend";
  } else if (roleLower.includes("back") || roleLower.includes("api") || roleLower.includes("node") || roleLower.includes("python") || roleLower.includes("java")) {
    key = "backend";
  } else {
    key = "full_stack";
  }

  const baseQuestions = STRATEGIC_ROLE_QUESTIONS[key] || STRATEGIC_ROLE_QUESTIONS.full_stack;

  return baseQuestions.slice(0, count).map((item, idx) => {
    let qText = item.question;

    // Apply company context if provided and relevant
    if (company && company !== "All" && idx === 0 && (track === "hr" || track === "mixed")) {
      qText = `Could you walk me through your background and what specifically interests you about the ${targetRole} opportunity at ${company}?`;
    }

    return {
      questionId: `strat_${track}_${idx + 1}`,
      question: qText,
      category: item.category,
      difficulty: idx === 0 ? "easy" : idx <= 2 ? "medium" : "hard",
      topic: item.topic,
      timeLimitSeconds: item.timeLimitSeconds || 180,
    };
  });
}

/**
 * Contextualize a planned question with candidate's previously mentioned technologies
 */
export function contextualizeNextQuestion({
  baseQuestion = "",
  topicsCovered = [],
  questionIndex = 0,
}) {
  if (!baseQuestion || questionIndex === 0 || topicsCovered.length === 0) {
    return baseQuestion;
  }

  // Avoid double-contextualizing if the question already references a candidate topic
  const lowerQ = baseQuestion.toLowerCase();
  const hasMentionedTopic = topicsCovered.some((t) => lowerQ.includes(t.toLowerCase()));
  if (hasMentionedTopic) {
    return baseQuestion;
  }

  // Check if question asks about project or architecture
  const sampleTopics = topicsCovered.slice(-2).join(" and ");

  if (lowerQ.includes("full-stack project") || lowerQ.includes("recent project")) {
    return `You mentioned your experience with ${sampleTopics}. Can you tell me about a project where you used that stack, and how you architected the solution?`;
  }

  if (lowerQ.includes("challenging technical problem") || lowerQ.includes("performance bottleneck")) {
    return `In that ${sampleTopics} project, what was the most challenging technical problem or performance bottleneck you encountered, and how did you resolve it?`;
  }

  if (lowerQ.includes("high availability") || lowerQ.includes("production scale")) {
    return `Building on what you shared about working with ${sampleTopics}, how do you evaluate trade-offs between system consistency, caching layers, and latency when scaling to production?`;
  }

  return baseQuestion;
}

/**
 * Initialize a comprehensive interview context state machine
 */
export function createInterviewContext({
  candidate = "Candidate",
  targetRole = "Full Stack Software Engineer",
  targetCompany = "",
  track = "technical",
  difficulty = "adaptive",
  questions = [],
}) {
  return {
    candidate,
    targetRole,
    targetCompany,
    track,
    difficulty,
    currentQuestion: questions[0] || null,
    questionIndex: 0,
    questionsAsked: questions[0] ? [questions[0].questionId] : [],
    answers: [],
    topicsCovered: [],
    followUpsUsed: 0,
    followUpMap: {},
    remainingTime: questions[0]?.timeLimitSeconds || 180,
    transcript: [],
    lastAcknowledgement: "",
  };
}

