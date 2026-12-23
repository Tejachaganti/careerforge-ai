"use strict";

const { randomUUID } = require("crypto");
const RAG = require("../../rag");
const { assistantRepository } = require("../../repositories/assistant.repository");
const { resumeRepository } = require("../../repositories/resume.repository");
const { routePrompt } = require("./promptRouter.service");
const { careerAgentService } = require("../career/careerAgent.service");
const { buildAIConfig, buildAIBudgetConfig } = require("../../ai/config/ai.config");
const AI = require("../../ai");
const { agentOrchestrator, AgentOrchestrator } = require("../../agent/agent.orchestrator");
const { estimateTokens, messagesTokenEstimate, assertPromptBudget } = require("../../ai/utils/promptBudget");
const logger = require("../../ai/utils/logger");

function cleanQuestion(value) {
  if (typeof value !== "string" || !value.trim()) throw new TypeError("question must be a non-empty string.");
  const question = value.replace(/\u0000/g, "").trim();
  const { maxQuestionCharacters } = buildAIBudgetConfig();
  if (question.length > maxQuestionCharacters) throw new Error(`question cannot exceed ${maxQuestionCharacters} characters.`);
  return question;
}

function summarize(messages) {
  return messages.slice(-12).map((message) => `${message.role}: ${message.content}`).join("\n").slice(0, 12000);
}

const MINIMAL_ASSISTANT_PROMPT = "You are CareerForge AI, a professional career-development assistant. Provide only the direct, final user-facing response. Start immediately with the answer. Do not output thoughts, monologue, or reasoning notes.";

function isSimpleConversation(question) {
  const text = String(question || "").toLowerCase().replace(/[^a-z\s]/g, " ").replace(/\s+/g, " ").trim();
  return (
    /^(hi|hello|hey|greetings|good morning|good afternoon|good evening|thanks|thank you|bye|goodbye|help|help me|who are you|what are you|what can you do|what can you help me with|how can you help me|what is careerforge ai|what is careerforge|tell me about careerforge ai|tell me about careerforge|introduce yourself|introduce yourself as careerforge ai)$/.test(text)
    || /^(hello|hi|hey|please) (introduce yourself|tell me about careerforge ai|tell me about careerforge|introduce yourself as careerforge ai|who are you|what can you do|what is careerforge ai)$/.test(text)
  );
}

function serializeSession(session) {
  const value = session?.toObject ? session.toObject() : session;
  return {
    ...value,
    messages: (value?.messages || []).map((message) => ({
      ...message,
      id: message.messageId || `${message.role}:${message.createdAt ? new Date(message.createdAt).toISOString() : Date.now()}:${message.content}`,
    })),
  };
}

function buildCareerAgentAnswer(result) {
  const readiness = result.state?.readiness;
  const nextAction = result.nextBestAction?.action;

  const skillGaps = result.analysis?.skillGaps || [];
  const strengths = result.analysis?.strengths || [];
  const weakAreas = result.analysis?.weakAreas || [];

  const lines = [
    "## Career Analysis",
    "",
    `**Career Readiness:** ${readiness?.score ?? "Not enough evidence"}`,
    "",
  ];

  if (strengths.length > 0) {
    lines.push("### Strengths");
    strengths.slice(0, 5).forEach((item) => {
      lines.push(`- ${item.area}: ${item.reason}`);
    });
    lines.push("");
  }

  if (weakAreas.length > 0) {
    lines.push("### Priority Areas");
    weakAreas.slice(0, 5).forEach((item) => {
      lines.push(`- **${item.area}** — ${item.reason}`);
    });
    lines.push("");
  }

  if (skillGaps.length > 0) {
    lines.push("### Skill Gaps");
    skillGaps.slice(0, 5).forEach((gap) => {
      lines.push(`- **${gap.skill}** (${gap.priority}) — ${gap.recommendedAction}`);
    });
    lines.push("");
  }

  if (nextAction) {
    lines.push("### Next Best Action");
    lines.push(`**${nextAction.title}**`);
    lines.push(nextAction.action || nextAction.reason || "");
  }

  return lines.join("\n");
}

function buildBoundedMessages(systemPrompt, history, userPrompt, maxTokens) {
  let currentHistory = [...history];
  let messages = [
    { role: "system", content: systemPrompt },
    ...currentHistory,
    { role: "user", content: userPrompt },
  ];
  while (currentHistory.length > 0 && messagesTokenEstimate(messages) > maxTokens) {
    currentHistory.shift();
    messages = [
      { role: "system", content: systemPrompt },
      ...currentHistory,
      { role: "user", content: userPrompt },
    ];
  }
  assertPromptBudget(messages, maxTokens);
  return messages;
}

class AssistantService {
  constructor({ repository = assistantRepository, resumes = resumeRepository, rag = RAG, ai = AI, orchestrator } = {}) {
    this.repository = repository;
    this.resumes = resumes;
    this.rag = rag;
    this.ai = ai;
    this.orchestrator = orchestrator || (ai !== AI ? new AgentOrchestrator({ ai }) : agentOrchestrator);
  }

  async resolveAttachment(userId, resumeId, session) {
    const requestedId = resumeId === undefined ? session?.attachment?.resumeId : resumeId;
    if (!requestedId) return null;
    const resume = await this.resumes.findById(requestedId, userId);
    if (!resume) throw new Error("Attached resume was not found.");
    return {
      resumeId: String(resume._id),
      documentId: resume.documentId,
      name: resume.fileName || resume.title,
      type: resume.mimeType || "resume",
    };
  }

  async ask({ userId, question, prompt: promptInput, sessionId, resumeId, clientMessageId, userContext, requestId = null }) {
    const prompt = cleanQuestion(question || promptInput);
    if (sessionId !== undefined && sessionId !== null) {
      if (typeof sessionId !== "string" || !sessionId.trim()) {
        throw new TypeError("sessionId must be a non-empty string.");
      }
    }
    const resolvedSessionId = sessionId ? sessionId.trim() : randomUUID();
    const session = await this.repository.getSession(userId, resolvedSessionId);
    if (!session && sessionId) {
      if (typeof this.repository.findBySessionId === "function") {
        const foreignSession = await this.repository.findBySessionId(resolvedSessionId);
        if (foreignSession && String(foreignSession.userId) !== String(userId)) {
          throw new Error("Conversation was not found or unauthorized.");
        }
      }
    }
    const messageId = clientMessageId || randomUUID();
    const existingUser = session?.messages?.find((message) => message.messageId === messageId && message.role === "user");
    const existingReply = session?.messages?.find((message) => message.replyTo === messageId && message.role === "assistant");
    if (existingUser && existingReply) {
      return {
        answer: existingReply.content,
        sources: existingReply.sources || [],
        sessionId: resolvedSessionId,
        session: serializeSession(session),
      };
    }

    const attachment = await this.resolveAttachment(userId, resumeId, session);
    let updated = await this.repository.appendMessage(userId, resolvedSessionId, { messageId, role: "user", content: prompt });
    if (attachment && (!session?.attachment || session.attachment.resumeId !== attachment.resumeId)) {
      updated = await this.repository.setAttachment(userId, resolvedSessionId, attachment);
    }

    const budgetConfig = buildAIBudgetConfig();
    const maxConversationMessages = budgetConfig.maxConversationMessages || 4;
    const maxPromptTokens = budgetConfig.maxPromptTokens || 384;

    const rawHistory = (session?.messages || [])
      .filter((m) => m && m.messageId !== messageId && (m.role === "user" || m.role === "assistant") && typeof m.content === "string");
    const conversationHistory = rawHistory
      .slice(-maxConversationMessages)
      .map((m) => ({
        role: m.role === "assistant" ? "assistant" : "user",
        content: m.content.trim().slice(0, 300),
      }))
      .filter((m) => m.content.length > 0);

    const promptType = attachment
      ? "resume_analysis"
      : routePrompt(prompt);
    const simpleConversation = !attachment && isSimpleConversation(prompt);
    const directPath = !attachment;
    const ragPath = Boolean(attachment);
    const requestPath = simpleConversation
      ? "simple_direct"
      : promptType === "career_agent"
      ? "career_agent_analysis"
      : directPath
      ? `direct_${promptType}`
      : `rag_${promptType}`;

    if (process.env.AI_DIAGNOSTICS === "true") {
      let providerHostname = "unknown";
      try {
        const baseUrl = process.env.OPENROUTER_BASE_URL || "https://openrouter.ai/api/v1";
        providerHostname = new URL(baseUrl).hostname;
      } catch (_) {}

      logger.info("Assistant route selected", {
        pid: process.pid,
        routeName: promptType,
        promptType,
        simpleConversation,
        directPath,
        ragPath,
        requestPath,
        promptCharacters: prompt.length,
        estimatedInputTokens: estimateTokens(prompt),
        historyMessagesCount: conversationHistory.length,
        model: process.env.OPENROUTER_MODEL || "openai/gpt-4o-mini",
        providerHostname,
      });
    }

    let result;

    if (simpleConversation) {
      const messages = buildBoundedMessages(
        MINIMAL_ASSISTANT_PROMPT,
        conversationHistory,
        prompt,
        maxPromptTokens
      );
      let answerText;
      try {
        answerText = await this.ai.generate(messages, { requestPath: "simple_direct" });
      } catch (_) {
        answerText = "Hello! I am CareerForge AI, your unified career acceleration assistant. How can I help you today with your resume, job search, interview prep, or technical skills?";
      }
      result = {
        answer: answerText,
        sources: [],
        intent: "general_assistant",
        agent: "general_assistant_agent",
        agentName: "General Assistant Agent",
        confidence: 1.0,
        toolsUsed: [],
      };
    } else if (attachment) {
      // Document attached: RAG path with attached document grounding
      const ragResult = await this.rag.answer({
        question: prompt,
        userId: String(userId),
        documentType: "resume",
        metadataFilter: {
          documentId: attachment.documentId,
        },
        promptType: "resume_analysis",
        conversation: conversationHistory,
        userContext: userContext || {},
        topK: budgetConfig.topK,
        maxContextCharacters: budgetConfig.maxContextCharacters,
      });
      result = {
        ...ragResult,
        intent: "resume_intelligence",
        agent: "resume_agent",
        agentName: "Resume Agent",
        confidence: 1.0,
        toolsUsed: ["rag_retrieval"],
      };
    } else {
      // General domain queries route through the unified multi-agent orchestrator
      const orchestrated = await this.orchestrator.orchestrate({
        userId,
        question: prompt,
        sessionId: resolvedSessionId,
        resumeId: attachment?.resumeId,
        userContext,
        conversation: conversationHistory,
        requestId,
      });
      result = {
        answer: orchestrated.answer,
        sources: orchestrated.sources || [],
        intent: orchestrated.intent,
        agent: orchestrated.agent,
        agentName: orchestrated.agentName,
        confidence: orchestrated.confidence,
        toolsUsed: orchestrated.toolsUsed || [],
        stepResults: orchestrated.stepResults || [],
        requiresApproval: orchestrated.requiresApproval || false,
        careerAgent: orchestrated.stepResults?.find((s) => s.tool === "career_intelligence")?.data,
        ...(orchestrated.requestId ? { requestId: orchestrated.requestId } : requestId ? { requestId } : {}),
        ...(orchestrated.uiActions ? { uiActions: orchestrated.uiActions } : {}),
        ...(orchestrated.notifications ? { notifications: orchestrated.notifications } : {}),
        ...(orchestrated.research ? { research: orchestrated.research } : {}),
        ...(orchestrated.jobs ? { jobs: orchestrated.jobs } : {}),
      };

      if (orchestrated.intent === "autonomous_workflow") {
        try {
          const { workflowService } = require("../../workflows/workflow.service");
          const wf = await workflowService.createWorkflow(userId, {
            type: orchestrated.workflowType || "job_search_and_match",
            title: `Autonomous Workflow: ${prompt.trim().slice(0, 50)}`,
            input: { query: prompt, ...(requestId ? { requestId } : {}) },
            ...(requestId ? { metadata: { requestId }, requestId } : {}),
          });

          const approvalNotice = wf.requiresApproval
            ? "\n- **Approval Notice**: Execution will pause for your review before drafting application packages."
            : "";

          result.answer = `I have initialized and queued the autonomous workflow **${wf.title}** for you.\n\n- **Workflow ID**: \`${wf.workflowId}\`\n- **Type**: \`${wf.type}\`\n- **Status**: \`${wf.status}\`\n- **Total Steps**: ${wf.steps.length}${approvalNotice}\n\nYou can track live execution, approvals, and events at \`/api/workflows/${wf.workflowId}\`.`;
          result.workflow = {
            workflowId: wf.workflowId,
            type: wf.type,
            status: wf.status,
            steps: wf.steps.length,
            requiresApproval: wf.requiresApproval,
          };
        } catch (wfErr) {
          result.answer = `I understood your workflow request, but encountered an issue launching it: ${wfErr.message}`;
        }
      }
    }

    updated = await this.repository.appendMessage(userId, resolvedSessionId, {
      messageId: randomUUID(),
      replyTo: messageId,
      role: "assistant",
      content: result.answer,
      sources: result.sources || [],
    });
    await this.repository.updateSummary(userId, resolvedSessionId, summarize(updated.messages));
    const savedSession = await this.repository.getSession(userId, resolvedSessionId);
    return {
      ...result,
      sessionId: resolvedSessionId,
      session: serializeSession(savedSession),
      relatedDocuments: (result.sources || [])
        .map((source) => ({
          documentId: source.metadata?.documentId,
          title: source.metadata?.title,
          type: source.metadata?.type,
        }))
        .filter((item) => item.documentId),
    };
  }

  async setAttachment({ userId, sessionId, resumeId }) {
    const session = await this.repository.getSession(userId, sessionId);
    if (!session) throw new Error("Conversation was not found.");
    const attachment = await this.resolveAttachment(userId, resumeId, session);
    return serializeSession(await this.repository.setAttachment(userId, sessionId, attachment));
  }

  async history(userId) {
    return this.repository.listSessions(userId);
  }

  async removeSession(userId, sessionId) {
    return Boolean(await this.repository.deleteSession(userId, sessionId));
  }

  async clearHistory(userId) {
    await this.repository.deleteAllSessions(userId);
  }
}

module.exports = {
  AssistantService,
  assistantService: new AssistantService(),
  isSimpleConversation,
  MINIMAL_ASSISTANT_PROMPT,
};
