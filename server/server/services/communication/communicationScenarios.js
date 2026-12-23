"use strict";

const COMMUNICATION_MODES = {
  casual: {
    mode: "casual",
    title: "Casual Conversation",
    category: "Everyday",
    badge: "Fluency & Flow",
    description: "Practice natural everyday dialogue, personal interests, travel, and informal conversational rhythm.",
    defaultPrompt:
      "Hey! Great to connect with you today. How has your week been going so far? Have you had any time to dive into fun hobbies or interesting side projects?",
    hints: [
      "Keep your tone relaxed and conversational.",
      "Share genuine details about your routine or interests.",
      "Ask a natural follow-up question when appropriate.",
    ],
  },
  workplace: {
    mode: "workplace",
    title: "Workplace Communication",
    category: "Professional",
    badge: "Clarity & Precision",
    description: "Practice concise project updates, task explanations, discussing priorities, and manager check-ins.",
    defaultPrompt:
      "Good morning. Imagine you're giving your manager a concise status update on your current milestone. What progress did you achieve, what is in flight, and are there any blockers?",
    hints: [
      "State progress first, followed by blockers or next steps.",
      "Keep technical explanations clear and business-relevant.",
      "Avoid overly casual filler words in professional updates.",
    ],
  },
  meetings: {
    mode: "meetings",
    title: "Meeting Participation",
    category: "Collaboration",
    badge: "Meeting Presence",
    description: "Practice pitching ideas, asking clarifying questions, disagreeing professionally, and summarizing action items.",
    defaultPrompt:
      "Welcome to the architecture review meeting. We're discussing whether to refactor our current service or adopt a new framework. What is your perspective on the trade-offs?",
    hints: [
      "Acknowledge other viewpoints before offering your proposal.",
      "Structure your points with clear transitions (First, Furthermore, In conclusion).",
      "Focus on impact, scalability, and timeline.",
    ],
  },
  team: {
    mode: "team",
    title: "Team Collaboration",
    category: "Teamwork",
    badge: "Diplomacy & Alignment",
    description: "Practice resolving misunderstandings, requesting clarification from teammates, and constructive feedback.",
    defaultPrompt:
      "A teammate's recent changes accidentally broke a shared module you're relying on for today's deadline. How do you reach out to them on Slack to resolve it constructively?",
    hints: [
      "Focus on the problem and mutual goal rather than assigning blame.",
      "Offer specific diagnostic observations or error snippets.",
      "Suggest a quick sync or pairing session to unblock together.",
    ],
  },
  networking: {
    mode: "networking",
    title: "Professional Networking",
    category: "Career Growth",
    badge: "Impact & Storytelling",
    description: "Practice your elevator pitch, talking with recruiters, introducing your background, and conference small talk.",
    defaultPrompt:
      "Hi! Great meeting you at this tech networking event. So, tell me a bit about your professional background and the kinds of problems you love solving!",
    hints: [
      "Deliver a 45-60 second natural elevator pitch.",
      "Highlight your core competencies and what drives your curiosity.",
      "Leave an open door for mutual conversation.",
    ],
  },
  interview: {
    mode: "interview",
    title: "Interview Communication",
    category: "Interview",
    badge: "STAR Storytelling",
    description: "Practice verbal clarity, STAR structuring, and succinct communicative confidence for behavioral interviews.",
    defaultPrompt:
      "Let's practice your conversational delivery. Tell me about a time when you had to quickly learn a new tool or framework under a tight deadline.",
    hints: [
      "Use Situation, Task, Action, Result as your mental compass.",
      "Emphasize your individual contributions and key decisions.",
      "Quantify your results and what you learned.",
    ],
  },
};

const FILLER_WORDS = [
  "basically",
  "literally",
  "actually",
  "honestly",
  "like",
  "you know",
  "sort of",
  "kind of",
  "i mean",
  "um",
  "uh",
  "right?",
];

function analyzeFillerWords(text) {
  if (typeof text !== "string") return [];
  const lower = text.toLowerCase();
  const detected = [];

  for (const filler of FILLER_WORDS) {
    const escaped = filler.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`\\b${escaped}\\b`, "gi");
    const matches = lower.match(regex);
    if (matches && matches.length > 0) {
      detected.push(`${filler} (${matches.length}x)`);
    }
  }

  return detected;
}

function getPersonalizedScenario({ mode = "casual", targetRole = "", careerGoal = "", skills = [] } = {}) {
  const normalizedMode = String(mode || "casual").toLowerCase().trim();
  const base = COMMUNICATION_MODES[normalizedMode] || COMMUNICATION_MODES.casual;

  const role = String(targetRole || careerGoal || "").trim();
  const topSkill = Array.isArray(skills) && skills.length > 0 ? String(skills[0]).trim() : "";

  let scenarioTitle = base.title;
  let scenarioPrompt = base.defaultPrompt;

  // Personalize workplace scenario based on user target role
  if (normalizedMode === "workplace" && role) {
    scenarioTitle = `${role} Milestone Update`;
    scenarioPrompt = topSkill
      ? `Imagine you are meeting with your engineering manager to review progress on your ${role} deliverables involving ${topSkill}. What would you report regarding completed tasks, current focus, and any dependencies?`
      : `Imagine you are giving your engineering manager a quick status update on your current ${role} deliverables. What progress did you achieve, what is in flight, and are there any blockers?`;
  } else if (normalizedMode === "meetings" && role) {
    scenarioTitle = `${role} Architecture Discussion`;
    scenarioPrompt = `You are participating in a cross-functional sprint planning meeting for a major product update. As the ${role} on the team, how do you explain your technical approach and estimate effort to the stakeholders?`;
  } else if (normalizedMode === "networking" && role) {
    scenarioTitle = `${role} Introduction`;
    scenarioPrompt = `You are at an industry networking mixer talking to an engineering recruiter looking for high-potential ${role} talent. They ask: "What makes your engineering background unique and what are you most excited about right now?" How do you respond?`;
  } else if (normalizedMode === "team" && role) {
    scenarioTitle = `${role} Cross-Team Collaboration`;
    scenarioPrompt = `You are collaborating on a shared feature with another engineer. You've noticed an architectural conflict between your ${role} components and their service. How do you raise this issue constructively?`;
  } else if (normalizedMode === "casual" && role) {
    scenarioTitle = "Casual Professional Small Talk";
    scenarioPrompt = `Hey there! Great running into you today. How is your work as a ${role} going, and are you working on any exciting personal passions or side projects outside of work?`;
  }

  return {
    mode: base.mode,
    scenarioTitle,
    scenarioPrompt,
    category: base.category,
    badge: base.badge,
    description: base.description,
    hints: base.hints,
    targetRole: role,
  };
}

module.exports = {
  COMMUNICATION_MODES,
  FILLER_WORDS,
  analyzeFillerWords,
  getPersonalizedScenario,
};
