export const QUESTION_BANK_BATCH_SIZE = 4;
export const QUESTION_BANK_MAX_TOKENS = 1800;

export function buildQuestionBankPrompt({
  category = "Software Engineer",
  topic = "Core Concepts",
  company = "All",
  difficulty = "Intermediate",
  count = QUESTION_BANK_BATCH_SIZE,
  excludeQuestions = [],
} = {}) {
  const cleanCategory = String(category || "Software Engineer").trim();
  const cleanTopic = String(topic || "Core Concepts").trim();
  const cleanCompany = String(company || "All").trim() || "All";
  const cleanDifficulty = String(difficulty || "Intermediate").trim() || "Intermediate";
  const safeCount = Math.min(Math.max(Number(count) || QUESTION_BANK_BATCH_SIZE, 1), 8);

  const gdLine =
    cleanTopic === "Group Discussion"
      ? "Use Group Discussion topics covering current technology, workplace, or opinion debates."
      : "";

  const companyLine =
    cleanCompany !== "All"
      ? `Tailor to ${cleanCompany} interview style.`
      : "Use practical industry-standard interview questions.";

  const cleanExclusions = (Array.isArray(excludeQuestions) ? excludeQuestions : [])
    .map((q) => String(q || "").trim())
    .filter(Boolean)
    .slice(-8);

  const exclusionBlock =
    cleanExclusions.length > 0
      ? `\nDo NOT repeat these questions:\n- ${cleanExclusions.join("\n- ")}`
      : "";

  return `Generate ${safeCount} ${cleanDifficulty} interview Q&A items for ${cleanCategory} - "${cleanTopic}".
${companyLine} ${gdLine}${exclusionBlock}
Return ONLY a raw JSON array (no markdown fences, no commentary) of ${safeCount} objects:
[{"question":"","difficulty":"${cleanDifficulty}","answer":"","explanation":"","example":"","tip":""}]
Keep each item crisp and high-value:
- question: 1 direct sentence
- answer: 45-70 words
- explanation: 25-40 words
- example: 20-35 words
- tip: 15-25 words`;
}

export function mergeUniqueQuestions(existingQuestions = [], incomingQuestions = []) {
  const base = Array.isArray(existingQuestions) ? existingQuestions : [];
  const next = Array.isArray(incomingQuestions) ? incomingQuestions : [];
  const seen = new Set(
    base.map((item) => String(item?.question || "").trim().toLowerCase()).filter(Boolean)
  );
  const merged = [...base];

  for (const item of next) {
    const key = String(item?.question || "").trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    merged.push(item);
  }

  return merged;
}

/**
 * Strips markdown code fences and reasoning tags, then extracts and validates
 * the Question Bank JSON array returned by /api/ai/ask.
 */
export function parseTopicQuestionsReply(rawReply) {
  const makeInvalidFormatError = (message) => {
    const err = new Error(message);
    err.isInvalidAiFormat = true;
    return err;
  };

  if (Array.isArray(rawReply)) {
    const normalized = normalizeQuestionItems(rawReply);
    if (normalized.length === 0) {
      throw makeInvalidFormatError("AI response contained no valid question items.");
    }
    return normalized;
  }

  const text = String(rawReply || "")
    .replace(/<(think|thought|reasoning)>[\s\S]*?<\/\1>/gi, "")
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  if (!text) {
    throw makeInvalidFormatError("AI returned an empty response.");
  }

  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    const arrStart = text.indexOf("[");
    const arrEnd = text.lastIndexOf("]");
    if (arrStart >= 0 && arrEnd > arrStart) {
      try {
        parsed = JSON.parse(text.slice(arrStart, arrEnd + 1));
      } catch {
        throw makeInvalidFormatError("AI response did not contain valid JSON questions.");
      }
    } else {
      const objStart = text.indexOf("{");
      const objEnd = text.lastIndexOf("}");
      if (objStart >= 0 && objEnd > objStart) {
        try {
          parsed = JSON.parse(text.slice(objStart, objEnd + 1));
        } catch {
          throw makeInvalidFormatError("AI response did not contain valid JSON questions.");
        }
      } else {
        throw makeInvalidFormatError("AI response did not contain valid JSON questions.");
      }
    }
  }

  const items = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.questions)
    ? parsed.questions
    : Array.isArray(parsed?.data)
    ? parsed.data
    : null;

  const normalized = items ? normalizeQuestionItems(items) : [];
  if (normalized.length === 0) {
    throw makeInvalidFormatError("AI response contained no question items.");
  }

  return normalized;
}

function normalizeQuestionItems(items) {
  return items
    .filter((item) => item && typeof item === "object" && String(item.question || "").trim())
    .map((item) => ({
      question: String(item.question || "").trim(),
      difficulty: String(item.difficulty || "Intermediate").trim(),
      answer: String(item.answer || "Review core fundamentals and explain concrete trade-offs.").trim(),
      explanation: String(item.explanation || "Focus on how the mechanism operates under real production constraints.").trim(),
      example: String(item.example || "Describe a real implementation from a recent project or production system.").trim(),
      tip: String(item.tip || "State your assumptions clearly before diving into implementation details.").trim(),
    }));
}

/**
 * Provides structured offline fallback study questions when AI generation is unavailable,
 * preserving Question Bank usability and PDF export capability without faking AI output.
 */
export function buildCuratedTopicFallback({
  category = "Software Engineer",
  topic = "Core Concepts",
  difficulty = "Intermediate",
  company = "All",
}) {
  const companyLabel = company && company !== "All" ? `${company} engineering` : "industry-standard";
  const cleanTopic = String(topic || "Core Concepts").trim();
  const cleanCategory = String(category || "Software Engineer").trim();

  return [
    {
      question: `What are the core principles behind ${cleanTopic} in ${cleanCategory}, and why do they matter in production?`,
      difficulty,
      answer: `In ${cleanCategory}, ${cleanTopic} forms a foundational building block for reliable, maintainable systems. Strong candidates explain both the high-level purpose and the underlying mechanics clearly, contrast alternative approaches, and highlight operational boundaries such as latency, memory footprint, consistency, and failure recovery expected in ${companyLabel} interviews.`,
      explanation: `Interviewers ask foundational ${cleanTopic} questions to verify you understand first principles rather than memorizing surface syntax.`,
      example: `When building a service using ${cleanTopic}, profiling bottlenecks early and establishing clear monitoring metrics prevents cascading production regressions.`,
      tip: `Define ${cleanTopic} in two crisp sentences first, then connect it to one measurable production trade-off.`,
    },
    {
      question: `Walk through a real scenario where applying ${cleanTopic} resolved a scaling, quality, or reliability challenge.`,
      difficulty,
      answer: `Start with the concrete bottleneck or requirement, explain why naive alternatives fell short, describe the exact design adjustments made with ${cleanTopic}, and quantify the outcome (e.g., latency reduction, lower error rate, faster release cadence, or improved test coverage). Highlight any edge cases or trade-offs discovered during rollout.`,
      explanation: `Scenario-based questions test practical ownership, debugging discipline, and architectural judgment under constraints.`,
      example: `Applying ${cleanTopic} cleanly isolated high-traffic load paths while keeping backwards compatibility for existing clients.`,
      tip: `Use Context -> Decision -> Trade-off -> Measurable Result so your explanation stays focused and structured.`,
    },
    {
      question: `What are the most common pitfalls, security risks, or anti-patterns when working with ${cleanTopic}?`,
      difficulty,
      answer: `Common mistakes around ${cleanTopic} include overlooking boundary inputs, skipping validation or observability, tightly coupling modules, and over-optimizing prematurely without profiling. Mitigate these with automated tests, explicit error handling, clear ownership boundaries, and incremental rollouts.`,
      explanation: `Knowing failure modes demonstrates production maturity and separates senior engineering thinking from textbook familiarity.`,
      example: `Adding structured validation and fallback paths prevented silent failures when downstream dependencies degraded.`,
      tip: `Mention both how you detect the failure mode early and what safeguard prevents it from recurring.`,
    },
    {
      question: `How would you compare two competing approaches or tools within ${cleanTopic} for a ${cleanCategory} team?`,
      difficulty,
      answer: `Compare approaches across concrete engineering dimensions: complexity vs. maintainability, performance characteristics under load, team learning curve, ecosystem maturity, and long-term operational cost. Emphasize that architectural choices depend on workload shape and team constraints rather than one-size-fits-all preferences.`,
      explanation: `Trade-off analysis shows balanced decision-making aligned with ${companyLabel} architecture reviews.`,
      example: `Choosing a simpler maintainable pattern first while keeping interfaces clean made future scaling transitions straightforward.`,
      tip: `Always state when you would NOT pick your preferred option—it immediately signals architectural maturity.`,
    },
  ];
}

export function filterQuestionBankCategories(categories = [], searchTerm = "") {
  const query = String(searchTerm || "").trim().toLowerCase();
  if (!query) return categories;
  return categories.filter((category) => {
    const nameMatch = String(category?.category || "").toLowerCase().includes(query);
    const topicMatch = Array.isArray(category?.topics)
      ? category.topics.some((t) => String(t || "").toLowerCase().includes(query))
      : false;
    return nameMatch || topicMatch;
  });
}

export function filterTopicQuestionsByDifficulty(questions = [], difficultyFilter = "All") {
  if (!Array.isArray(questions)) return [];
  const target = String(difficultyFilter || "All").trim().toLowerCase();
  if (!target || target === "all") return questions;
  return questions.filter(
    (item) => String(item?.difficulty || "").trim().toLowerCase() === target
  );
}
