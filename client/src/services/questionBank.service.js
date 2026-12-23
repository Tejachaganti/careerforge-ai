/**
 * CareerForge AI V2 - Dynamic Question Bank Service
 * Interacts with backend AI question generator, manages browser-local bookmarks/attempts,
 * and generates clean, professional client-side PDF study guides.
 */

import jsPDF from "jspdf";
import api from "./api";
import {
  CATEGORIES,
  searchRoles,
  getRoleMetaById,
} from "../data/questionBankRoles";
import {
  getQuestionBankStats,
  getAllQuestionsFlat,
} from "../data/questionBank/index.js";

const BOOKMARKS_KEY = "cf_qb_bookmarks_v2";
const ATTEMPTS_KEY = "cf_qb_attempts_v2";

function safeGetStorage(key, defaultValue) {
  try {
    const val = localStorage.getItem(key);
    return val ? JSON.parse(val) : defaultValue;
  } catch (err) {
    console.warn(`[QuestionBank] Failed to read ${key} from localStorage:`, err);
    return defaultValue;
  }
}

function safeSetStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn(`[QuestionBank] Failed to write ${key} to localStorage:`, err);
  }
}

export const questionBankService = {
  /**
   * Return category filters
   */
  getCategories() {
    return CATEGORIES;
  },

  /**
   * Return roles filtered by category and search keyword
   */
  getRoles({ category = "all", search = "" } = {}) {
    return searchRoles(search, category);
  },

  /**
   * Return single role metadata by ID
   */
  getRoleById(roleId) {
    return getRoleMetaById(roleId);
  },

  /**
   * Live statistics derived from question bank
   */
  getStats() {
    return getQuestionBankStats();
  },

  /**
   * Search questions across tracks with category filter
   */
  searchQuestions(query, { category = "all" } = {}) {
    const all = getAllQuestionsFlat();
    if (!query || !query.trim()) return all;
    const q = query.trim().toLowerCase();
    return all.filter((item) => {
      if (category !== "all") {
        const catConfig = CATEGORIES.find((c) => c.id === category);
        if (catConfig && item.category !== catConfig.categoryName) return false;
      }
      return (
        item.question?.toLowerCase().includes(q) ||
        item.topicTitle?.toLowerCase().includes(q) ||
        item.roleTitle?.toLowerCase().includes(q) ||
        item.explanation?.toLowerCase().includes(q) ||
        item.modelAnswer?.toLowerCase().includes(q)
      );
    });
  },

  /**
   * Resolve Custom Role matching curated questions or generating via AI
   */
  async resolveCustomRole(roleTitle, { useAi = true, topics = [] } = {}) {
    if (useAi) {
      try {
        const generated = await this.generateQuestions({
          role: roleTitle,
          topics,
          difficulty: "mixed",
          experienceLevel: "Intermediate",
          count: 5,
        });
        return {
          id: `custom-${roleTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
          title: roleTitle,
          category: "Technical Roles",
          isCustom: true,
          icon: "FiZap",
          topics: [
            {
              id: "ai-generated-prep",
              title: `${roleTitle} Interview Prep`,
              questions: generated.questions,
            },
          ],
        };
      } catch (err) {
        console.warn("[QuestionBank] AI generation fallback for custom role:", err);
        throw err;
      }
    }
    // Curated matching fallback
    const allQuestions = getAllQuestionsFlat();
    const query = roleTitle.toLowerCase();
    const matches = allQuestions.filter(
      (q) =>
        q.question.toLowerCase().includes(query) ||
        q.roleTitle.toLowerCase().includes(query) ||
        q.topicTitle.toLowerCase().includes(query)
    );
    const questionsToUse = matches.length >= 3 ? matches.slice(0, 10) : allQuestions.slice(0, 5);
    return {
      id: `custom-${roleTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
      title: roleTitle,
      category: "Technical Roles",
      isCustom: true,
      icon: "FiZap",
      topics: [
        {
          id: "custom-matched-topic",
          title: `${roleTitle} Focus Topics`,
          questions: questionsToUse,
        },
      ],
    };
  },

  /**
   * Fallback questions matching role and competencies when external AI provider is rate limited
   */
  getFallbackQuestions({
    role,
    difficulty = "mixed",
    count = 5,
    topics = [],
  } = {}) {
    const all = getAllQuestionsFlat();
    const cleanRole = (role || "").toLowerCase();
    const cleanTopics = (topics || []).map((t) => t.toLowerCase());

    const scored = all.map((q) => {
      let score = 0;
      const qText = (q.question || "").toLowerCase();
      const rTitle = (q.roleTitle || "").toLowerCase();
      const tTitle = (q.topicTitle || "").toLowerCase();
      const expl = (q.explanation || q.modelAnswer || "").toLowerCase();

      if (rTitle.includes(cleanRole) || cleanRole.includes(rTitle)) score += 10;
      cleanTopics.forEach((t) => {
        if (qText.includes(t) || tTitle.includes(t) || expl.includes(t)) score += 5;
      });
      if (difficulty !== "mixed" && q.difficulty?.toLowerCase() === difficulty.toLowerCase()) {
        score += 2;
      }
      return { question: q, score };
    });

    scored.sort((a, b) => b.score - a.score);

    const picked = [];
    const seen = new Set();
    for (const item of scored) {
      if (!seen.has(item.question.id)) {
        seen.add(item.question.id);
        picked.push({
          ...item.question,
          id: `gen-${item.question.id}`,
          topic: item.question.topicTitle || item.question.topic || role,
        });
      }
      if (picked.length >= count) break;
    }

    return picked.length > 0 ? picked : all.slice(0, count);
  },

  /**
   * Generate questions dynamically via backend AI architecture with strict relevance & deduplication
   */
  async generateQuestions({
    role,
    category,
    topics = [],
    difficulty = "mixed",
    experienceLevel = "Intermediate",
    count = 5,
    questionType = "all",
    previousQuestions = [],
    lessonSessionId = null,
  }) {
    if (!role || !role.trim()) {
      throw new Error("Please specify a role to generate questions for.");
    }

    const payload = {
      role: role.trim(),
      category: category ? String(category).trim() : undefined,
      topics: Array.isArray(topics) ? topics : topics ? [topics] : [],
      difficulty: difficulty || "mixed",
      experienceLevel: experienceLevel || "Intermediate",
      count: parseInt(count, 10) || 5,
      questionType: questionType || "all",
      previousQuestions: Array.isArray(previousQuestions) ? previousQuestions : [],
      lessonSessionId: lessonSessionId || undefined,
    };

    try {
      const response = await api.post("/ai/question-bank/generate", payload, { timeout: 45000 });
      const data = response.data?.data || response.data;

      if (data && Array.isArray(data.questions) && data.questions.length > 0) {
        return data;
      }
    } catch (err) {
      console.error("[QuestionBank] AI generation error:", err?.response?.data || err.message);
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Failed to generate questions with the AI provider. Please retry.";
      const error = new Error(msg);
      error.code = err?.response?.data?.code || err.code || "AI_GENERATION_FAILED";
      error.status = err?.response?.status || err.status || 500;
      throw error;
    }

    throw new Error("No questions were returned by the AI generator. Please retry.");
  },

  /**
   * Fetch saved / persisted question banks for the authenticated user
   */
  async getSavedBanks() {
    try {
      const response = await api.get("/ai/question-bank/saved");
      const list = response.data?.data || response.data || [];
      return Array.isArray(list) ? list : [];
    } catch (err) {
      console.warn("[QuestionBank] Failed to fetch saved banks:", err?.response?.data || err.message);
      return [];
    }
  },

  /**
   * Fetch a specific persisted question bank by sessionId
   */
  async getBankBySessionId(sessionId) {
    if (!sessionId) return null;
    try {
      const response = await api.get(`/ai/question-bank/session/${encodeURIComponent(sessionId)}`);
      return response.data?.data || response.data || null;
    } catch (err) {
      console.warn("[QuestionBank] Failed to fetch bank by sessionId:", err?.response?.data || err.message);
      return null;
    }
  },

  /**
   * Browser-local bookmarking
   */
  getBookmarks() {
    return safeGetStorage(BOOKMARKS_KEY, []);
  },

  isBookmarked(questionId) {
    const bookmarks = this.getBookmarks();
    return bookmarks.includes(questionId);
  },

  toggleBookmark(questionId) {
    const bookmarks = this.getBookmarks();
    let updated;
    if (bookmarks.includes(questionId)) {
      updated = bookmarks.filter((id) => id !== questionId);
    } else {
      updated = [...bookmarks, questionId];
    }
    safeSetStorage(BOOKMARKS_KEY, updated);
    return updated;
  },

  /**
   * Browser-local practice attempts
   */
  getAttempts() {
    return safeGetStorage(ATTEMPTS_KEY, {});
  },

  getAttempt(questionId) {
    const attempts = this.getAttempts();
    return attempts[questionId] || null;
  },

  recordAttempt(questionId, attemptData) {
    const attempts = this.getAttempts();
    attempts[questionId] = {
      ...attemptData,
      timestamp: new Date().toISOString(),
    };
    safeSetStorage(ATTEMPTS_KEY, attempts);
    return attempts[questionId];
  },

  /**
   * Client-Side PDF Export using jsPDF
   * Exports the entire currently generated question set.
   * Respects includeAnswers toggle (Questions Only vs Questions + Answers).
   */
  exportQuestionsPDF({
    role = "Software Engineer",
    experienceLevel = "Intermediate",
    difficulty = "Mixed",
    questions = [],
    includeAnswers = true,
  }) {
    if (!questions || questions.length === 0) {
      throw new Error("No questions available to export.");
    }

    const doc = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
    });

    const sanitizedRole = role.replace(/[^a-zA-Z0-9]/g, "");
    const filename = `CareerForge-QuestionBank-${sanitizedRole || "Role"}.pdf`;

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 18;
    const contentWidth = pageWidth - margin * 2;
    let y = 20;

    const checkPageBreak = (neededHeight) => {
      if (y + neededHeight > pageHeight - 20) {
        doc.addPage();
        y = 20;
        return true;
      }
      return false;
    };

    // -------------------------------------------------------------------------
    // Document Header
    // -------------------------------------------------------------------------
    doc.setFont("helvetica", "bold");
    doc.setFontSize(20);
    doc.setTextColor(30, 41, 59); // slate-800
    doc.text("CareerForge AI", margin, y);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(99, 102, 241); // indigo-500
    doc.text("Professional Question Bank", margin + 55, y);
    y += 8;

    // Subtitle
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.setTextColor(15, 23, 42); // slate-900
    doc.text(`${role} Interview Question Bank`, margin, y);
    y += 7;

    // Metadata Bar
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139); // slate-500
    const dateStr = new Date().toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
    const modeLabel = includeAnswers ? "Study Guide (Questions + Answers)" : "Practice Assessment (Questions Only)";
    doc.text(
      `Level: ${experienceLevel}  |  Difficulty: ${difficulty.toUpperCase()}  |  Questions: ${questions.length}  |  Mode: ${modeLabel}`,
      margin,
      y
    );
    y += 4;
    doc.text(`Generated on: ${dateStr} via CareerForge AI Learning Hub`, margin, y);
    y += 6;

    // Divider
    doc.setDrawColor(226, 232, 240); // slate-200
    doc.setLineWidth(0.5);
    doc.line(margin, y, pageWidth - margin, y);
    y += 10;

    // -------------------------------------------------------------------------
    // Questions Loop
    // -------------------------------------------------------------------------
    questions.forEach((q, idx) => {
      checkPageBreak(35);

      // Question Number & Badges
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(79, 70, 229); // indigo-600
      const typeLabel = q.type === "mcq" ? "MCQ" : "Descriptive";
      doc.text(`Q${idx + 1}. [${typeLabel} · ${q.difficulty || "Medium"}] ${q.topic ? `— ${q.topic}` : ""}`, margin, y);
      y += 6;

      // Question Text
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(15, 23, 42); // slate-900
      const qLines = doc.splitTextToSize(q.question, contentWidth);
      checkPageBreak(qLines.length * 5 + 5);
      doc.text(qLines, margin, y);
      y += qLines.length * 5 + 4;

      // MCQ Options
      if (q.type === "mcq" && Array.isArray(q.options) && q.options.length > 0) {
        q.options.forEach((opt, optIdx) => {
          checkPageBreak(7);
          const letter = String.fromCharCode(65 + optIdx);
          const isCorrect = optIdx === q.correctAnswer;

          doc.setFont("helvetica", isCorrect && includeAnswers ? "bold" : "normal");
          doc.setFontSize(9);
          if (isCorrect && includeAnswers) {
            doc.setTextColor(16, 185, 129); // emerald-500
          } else {
            doc.setTextColor(51, 65, 85); // slate-700
          }

          const optText = `(${letter}) ${opt} ${isCorrect && includeAnswers ? "✓ [Correct Answer]" : ""}`;
          const optLines = doc.splitTextToSize(optText, contentWidth - 6);
          doc.text(optLines, margin + 4, y);
          y += optLines.length * 4.5 + 1.5;
        });
        y += 2;
      }

      // If including answers (Study Mode or explicit choice)
      if (includeAnswers) {
        // Model Answer for descriptive
        if (q.type === "descriptive" && q.modelAnswer) {
          checkPageBreak(25);
          doc.setFont("helvetica", "bold");
          doc.setFontSize(9);
          doc.setTextColor(67, 56, 202); // indigo-700
          doc.text("Model Answer:", margin + 4, y);
          y += 5;

          doc.setFont("helvetica", "normal");
          doc.setFontSize(9);
          doc.setTextColor(30, 41, 59); // slate-800
          const ansLines = doc.splitTextToSize(q.modelAnswer, contentWidth - 8);
          checkPageBreak(ansLines.length * 4.5 + 4);
          doc.text(ansLines, margin + 4, y);
          y += ansLines.length * 4.5 + 4;
        }

        // Explanation
        if (q.explanation || q.detailedExplanation) {
          const explText = q.detailedExplanation || q.explanation;
          checkPageBreak(20);
          doc.setFont("helvetica", "bold");
          doc.setFontSize(8.5);
          doc.setTextColor(100, 116, 139); // slate-500
          doc.text("Explanation & Analysis:", margin + 4, y);
          y += 4.5;

          doc.setFont("helvetica", "normal");
          doc.setFontSize(8.5);
          doc.setTextColor(71, 85, 105); // slate-600
          const explLines = doc.splitTextToSize(explText, contentWidth - 8);
          checkPageBreak(explLines.length * 4 + 4);
          doc.text(explLines, margin + 4, y);
          y += explLines.length * 4 + 4;
        }

        // Code Example
        if (q.codeExample && q.codeExample.code) {
          checkPageBreak(25);
          doc.setFont("courier", "bold");
          doc.setFontSize(8);
          doc.setTextColor(99, 102, 241);
          doc.text(`Code Example (${q.codeExample.language || "code"}):`, margin + 4, y);
          y += 4.5;

          doc.setFont("courier", "normal");
          doc.setFontSize(8);
          doc.setTextColor(30, 41, 59);
          const rawCode = q.codeExample.code.split("\n");
          rawCode.forEach((line) => {
            checkPageBreak(4.5);
            doc.text(line.slice(0, 85), margin + 4, y);
            y += 4;
          });
          y += 3;
        }

        // Key Points
        if (Array.isArray(q.keyPoints) && q.keyPoints.length > 0) {
          checkPageBreak(15);
          doc.setFont("helvetica", "bold");
          doc.setFontSize(8.5);
          doc.setTextColor(100, 116, 139);
          doc.text("Key Takeaways:", margin + 4, y);
          y += 4;

          doc.setFont("helvetica", "normal");
          doc.setFontSize(8.5);
          doc.setTextColor(71, 85, 105);
          q.keyPoints.forEach((pt) => {
            checkPageBreak(5);
            const ptLines = doc.splitTextToSize(`• ${pt}`, contentWidth - 8);
            doc.text(ptLines, margin + 6, y);
            y += ptLines.length * 4 + 1;
          });
          y += 2;
        }

        // Interview Tip
        if (q.interviewTip) {
          checkPageBreak(15);
          doc.setFont("helvetica", "bold");
          doc.setFontSize(8.5);
          doc.setTextColor(217, 119, 6); // amber-600
          doc.text(`Pro-Tip: ${q.interviewTip}`, margin + 4, y);
          y += 5.5;
        }
      }

      // Card separator line
      checkPageBreak(8);
      doc.setDrawColor(241, 245, 249); // slate-100
      doc.setLineWidth(0.3);
      doc.line(margin, y, pageWidth - margin, y);
      y += 8;
    });

    // -------------------------------------------------------------------------
    // Footer with Page Numbers
    // -------------------------------------------------------------------------
    const totalPages = doc.internal.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(148, 163, 184); // slate-400
      doc.text(
        `CareerForge AI Question Bank  ·  ${role}  ·  Page ${i} of ${totalPages}`,
        pageWidth / 2,
        pageHeight - 10,
        { align: "center" }
      );
    }

    doc.save(filename);
    return { success: true, filename, pageCount: totalPages };
  },
};

export default questionBankService;

