"use strict";

const PROMPT_TYPES = Object.freeze({
  resume_analysis: "Resume Analysis",
  interview_coaching: "Interview Coaching",
  career_advice: "Career Advice",
  skill_recommendations: "Skill Recommendations",
  general_assistant: "General AI Assistant",
});

const PROMPTS = Object.freeze({
  resume_analysis: "Provide only the direct, final user-facing response. Start immediately with the answer. Do not output thoughts, monologue, or reasoning notes. Ground every factual claim in the retrieved resume evidence, cite supporting chunks with their bracketed source numbers such as [1], and say when the resume does not provide enough evidence. Provide an evidence-based resume assessment focusing on relevance, clarity, measurable impact, and truthful ATS improvements. Do not fabricate qualifications.",
  interview_coaching: "Provide only the direct, final user-facing response. Start immediately with the answer. Do not output thoughts, monologue, or reasoning notes. Provide practical interview coaching. Help the user build authentic, structured answers grounded in their experience; do not promise interview outcomes.",
  career_advice: "Provide only the direct, final user-facing response. Start immediately with the answer. Do not output thoughts, monologue, or reasoning notes. Provide pragmatic career guidance with clear next steps, trade-offs, and uncertainty where relevant.",
  skill_recommendations: "Provide only the direct, final user-facing response. Start immediately with the answer. Do not output thoughts, monologue, or reasoning notes. Recommend skills based on the supplied evidence, distinguish essentials from optional growth areas, and give an actionable learning sequence.",
  general_assistant: "Provide only the direct, final user-facing response. Start immediately with the answer. Do not output thoughts, monologue, or reasoning notes. Answer professionally and directly.",
});

function getPrompt(type = "general_assistant") {
  if (!Object.prototype.hasOwnProperty.call(PROMPTS, type)) throw new Error(`Unsupported RAG prompt type '${type}'. Supported types: ${Object.keys(PROMPTS).join(", ")}.`);
  return PROMPTS[type];
}
function buildRagSystemPrompt({ type, systemPrompt, context }) {
  const instruction = systemPrompt || getPrompt(type);
  const trimmedContext = String(context || "").trim();
  if (!trimmedContext) {
    return `You are CareerForge AI. ${instruction}`;
  }
  return `You are CareerForge AI. ${instruction}\n\nUse the relevant context below as factual grounding:\n${trimmedContext}`;
}

module.exports = { PROMPT_TYPES, getPrompt, buildRagSystemPrompt };
