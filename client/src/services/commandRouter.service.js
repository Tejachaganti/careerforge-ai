import api from "./api";

/**
 * Natural language parser for job queries: extracts structured filters.
 */
export function parseJobFilters(text) {
  const query = (text || "").toLowerCase();

  // Role extraction
  let role = "";
  if (/front\s*end|react|vue|angular/i.test(query)) role = "Frontend Developer";
  else if (/back\s*end|node|express|django|spring/i.test(query)) role = "Backend Developer";
  else if (/full\s*stack|mern|mean/i.test(query)) role = "Full Stack Developer";
  else if (/devops|cloud|aws|kubernetes/i.test(query)) role = "DevOps Engineer";
  else if (/data\s*engineer|data\s*analyst|machine\s*learning|ai/i.test(query)) role = "Data Engineer";
  else if (/software\s*(?:developer|engineer)|developer|programmer/i.test(query)) role = "Software Developer";

  // Experience level
  let experience = "Any";
  if (/fresher|entry|junior|graduate|0\s*years/i.test(query)) experience = "Fresher";
  else if (/senior|lead|principal|5\+|7\+/i.test(query)) experience = "Senior";
  else if (/mid|intermediate|2\+|3\+/i.test(query)) experience = "Mid-Level";

  // Location
  let location;
  const isRemote = /remote|work\s*from\s*home|wfh/i.test(query);
  if (/hyderabad/i.test(query)) location = isRemote ? "Hyderabad / Remote" : "Hyderabad";
  else if (/bangalore|bengaluru/i.test(query)) location = isRemote ? "Bangalore / Remote" : "Bangalore";
  else if (/mumbai/i.test(query)) location = isRemote ? "Mumbai / Remote" : "Mumbai";
  else if (/pune/i.test(query)) location = isRemote ? "Pune / Remote" : "Pune";
  else if (/delhi|noida|gurgaon|gurugram/i.test(query)) location = isRemote ? "Delhi NCR / Remote" : "Delhi NCR";
  else if (isRemote) location = "Remote";
  else location = "India";

  // Salary
  let salary = "";
  const salaryMatch = query.match(/(?:above|>|over|₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)\s*(?:-|to)?\s*(\d+(?:\.\d+)?)?\s*(?:lpa|lakhs?|lac)/i);
  if (salaryMatch) {
    salary = salaryMatch[2] ? `₹${salaryMatch[1]}–${salaryMatch[2]} LPA` : `Above ₹${salaryMatch[1]} LPA`;
  }

  // Min Match %
  let minMatch = null;
  const matchResult = query.match(/(?:minimum|min|at least|over|>)?\s*(\d{1,2}|100)%\s*(?:match)?/i);
  if (matchResult && matchResult[1]) {
    minMatch = parseInt(matchResult[1], 10);
  }

  const knownSkills = ["React", "JavaScript", "TypeScript", "Node.js", "Python", "HTML", "CSS", "SQL", "Git", "Docker", "Next.js", "Express", "MongoDB", "Tailwind"];
  const skills = [];
  for (const sk of knownSkills) {
    if (new RegExp(`\\b${sk}\\b`, "i").test(query)) {
      skills.push(sk);
    }
  }

  return {
    role,
    experience,
    location,
    salary: salary || "Competitive",
    skills,
    remote: isRemote,
    minMatch,
  };
}

function formatNavTitle(key) {
  if (!key) return "Item";
  return key
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

/**
 * Universal Command Interpreter & Router.
 * Directs user text/speech commands to the canonical backend Agent Router (POST /api/ai/ask).
 */
export async function routeCommand(prompt, { onProgress } = {}) {
  const cleanPrompt = (prompt || "").trim();
  if (!cleanPrompt) {
    throw new Error("Command prompt cannot be empty.");
  }

  onProgress?.({ step: "understanding", message: "Connecting to CareerForge Canonical Agent Router..." });

  try {
    const response = await api.post("/ai/ask", { question: cleanPrompt });
    const data = response.data || {};

    const intent = data.intent || "general_assistant";
    const agent = data.agent || "general_assistant_agent";
    const agentName = data.agentName || "CareerForge AI";
    const confidence = typeof data.confidence === "number" ? data.confidence : 0.9;
    const toolsUsed = Array.isArray(data.toolsUsed) ? data.toolsUsed : [];
    const uiActions = Array.isArray(data.uiActions) ? data.uiActions : [];
    const stepResults = Array.isArray(data.stepResults) ? data.stepResults : [];
    const requestId = data.requestId || null;
    const backendWorkflow = data.workflow || null;
    const hasPausedStep = stepResults.some((s) => s?.status === "awaiting_approval");
    const requiresApproval = Boolean(
      data.requiresApproval || backendWorkflow?.requiresApproval || hasPausedStep
    );

    onProgress?.({ step: "executing", message: `Executing via ${agentName}...` });

    // 0. Durable Autonomous Workflow Created / Paused
    if (intent === "autonomous_workflow" || backendWorkflow) {
      const wfStatus = backendWorkflow?.status || (requiresApproval ? "awaiting_approval" : "queued");
      onProgress?.({
        step: requiresApproval ? "awaiting_approval" : wfStatus,
        message: requiresApproval
          ? "Workflow queued and will pause for your approval."
          : `Workflow ${wfStatus} (${backendWorkflow?.workflowId || "pending"}).`,
      });

      return {
        intent: "autonomous_workflow",
        title: "Autonomous Workflow",
        statusMessage: `Workflow ${wfStatus}: ${backendWorkflow?.workflowId || ""}`.trim(),
        summary: data.answer || `Workflow ${backendWorkflow?.workflowId || ""} is ${wfStatus}.`,
        agent,
        agentName,
        confidence,
        toolsUsed,
        requestId,
        requiresApproval,
        workflow: backendWorkflow,
        stepResults,
        action: requiresApproval
          ? { label: "Review in Approval Center →", route: "/approvals" }
          : { label: "Track in Workflows →", route: "/workflows" },
      };
    }

    // 1. Process UI Actions (Navigation and Sidebar preferences)
    for (const action of uiActions) {
      if (["NAV_HIDE", "NAV_SHOW", "NAV_REORDER", "NAV_RESET"].includes(action.type)) {
        // Immediately notify Sidebar component
        window.dispatchEvent(
          new CustomEvent("careerforge:nav-updated", { detail: action.payload })
        );

        let statusMessage = "✓ Sidebar navigation updated immediately.";
        let summary = "Your navigation preferences have been saved to your profile.";

        if (action.type === "NAV_HIDE") {
          const itemTitle = formatNavTitle(action.payload?.item);
          statusMessage = `✓ ${itemTitle} hidden from sidebar`;
          summary = `The ${itemTitle} section was hidden from your sidebar. Refreshing or logging in will preserve this preference.`;
        } else if (action.type === "NAV_SHOW") {
          const itemTitle = formatNavTitle(action.payload?.item);
          statusMessage = `✓ ${itemTitle} restored to sidebar`;
          summary = `The ${itemTitle} section is now visible in your sidebar.`;
        } else if (action.type === "NAV_REORDER") {
          statusMessage = "✓ Sidebar layout reordered";
          summary = "Your custom sidebar item ordering has been saved and applied.";
        } else if (action.type === "NAV_RESET") {
          statusMessage = "✓ Sidebar restored to canonical default layout";
          summary = "All default navigation sections and item ordering have been restored.";
        }

        onProgress?.({ step: "completed", message: statusMessage });

        return {
          intent: "sidebar_preference",
          title: "Sidebar Navigation Layout",
          statusMessage,
          summary,
          agent,
          agentName,
          confidence,
          toolsUsed,
          uiAction: action,
          action: { label: "Reset Navigation Defaults →", route: "/settings" },
        };
      }

      if (action.type === "PAGE_OPEN") {
        const targetPath = action.payload?.path || "/dashboard";
        const targetTitle = action.payload?.title || "Page";
        const statusMessage = `✓ Opening ${targetTitle}...`;
        const summary = `Navigating to ${targetTitle} (${targetPath}).`;

        onProgress?.({ step: "completed", message: statusMessage });

        return {
          intent: "ui_navigation",
          title: targetTitle,
          statusMessage,
          summary,
          agent,
          agentName,
          confidence,
          toolsUsed,
          uiAction: action,
          action: { label: `Go to ${targetTitle} →`, route: targetPath },
        };
      }

      if (action.type === "EXTERNAL_PAGE_OPEN") {
        const targetUrl = action.payload?.url;
        const targetTitle = action.payload?.title || "External Source";
        const targetSource = action.payload?.source || "Web";
        const statusMessage = `✓ Opening external source: ${targetTitle}...`;
        const summary = `Validated and opened external resource (${targetUrl}).`;

        onProgress?.({ step: "completed", message: statusMessage });

        return {
          intent: "external_page_open",
          title: targetTitle,
          statusMessage,
          summary,
          agent,
          agentName,
          confidence,
          toolsUsed,
          uiAction: action,
          action: { label: `Visit ${targetSource} →`, url: targetUrl },
        };
      }
    }

    // 2. Compound Workflow: Job Search + Live Market Research + Skill Gap Analysis (Phase 19.4)
    if (intent === "compound_search_research_and_skill_gap") {
      const jobsList = data.jobs?.jobs || [];
      const jobsCount = data.jobs?.count || jobsList.length;
      const research = data.research;
      const matchData = data.stepResults?.find((s) => s.tool === "job_matching")?.data;

      onProgress?.({ step: "completed", message: "Job search, market research, and skill gap analysis completed." });

      return {
        intent: "compound_search_research_and_skill_gap",
        title: "Job Discovery, Market Research & Skill Gap Analysis",
        statusMessage: `Found ${jobsCount} live opportunities with live research and analyzed skill alignment.`,
        summary: data.answer || "Retrieved live opportunities, researched current market skill requirements, and extracted missing skills compared to your verified profile.",
        data: {
          jobs: jobsList,
          total: jobsCount,
          research,
          matchData,
          stepResults: data.stepResults,
        },
        agent,
        agentName,
        confidence,
        toolsUsed,
        action: { label: "View Career Roadmap & Skill Gaps →", route: "/career-roadmap" },
      };
    }

    // 2b. Compound Workflow: Job Search + Skill Gap Analysis
    if (intent === "compound_search_and_skill_gap") {
      const jobsList = data.jobs?.jobs || [];
      const jobsCount = data.jobs?.count || jobsList.length;
      const matchData = data.stepResults?.find((s) => s.tool === "job_matching")?.data;

      onProgress?.({ step: "completed", message: "Job search and skill gap analysis completed." });

      return {
        intent: "compound_search_and_skill_gap",
        title: "Job Discovery & Skill Gap Analysis",
        statusMessage: `Found ${jobsCount} live opportunities and analyzed skill alignment.`,
        summary: data.answer || "Retrieved live opportunities and extracted missing skills compared to your verified profile.",
        data: {
          jobs: jobsList,
          total: jobsCount,
          matchData,
          stepResults: data.stepResults,
        },
        agent,
        agentName,
        confidence,
        toolsUsed,
        action: { label: "View Career Roadmap & Skill Gaps →", route: "/career-roadmap" },
      };
    }

    // 3. Compound Workflow: Job Search + Market Web Research
    if (intent === "compound_search_and_research") {
      const jobsList = data.jobs?.jobs || [];
      const jobsCount = data.jobs?.count || jobsList.length;
      const research = data.research;

      onProgress?.({ step: "completed", message: "Job search and live market research completed." });

      return {
        intent: "compound_search_and_research",
        title: "Job Discovery & Market Intelligence",
        statusMessage: `Retrieved ${jobsCount} live opportunities and external market trends.`,
        summary: data.answer || "Combined live Adzuna listings with real external market research.",
        data: {
          jobs: jobsList,
          total: jobsCount,
          research,
          stepResults: data.stepResults,
        },
        agent,
        agentName,
        confidence,
        toolsUsed,
        action: { label: "Explore All Matching Jobs →", route: "/job-tracker" },
      };
    }

    // 4. Profile-Aware Market Research
    if (intent === "profile_aware_research") {
      const research = data.research;
      const matchData = data.stepResults?.find((s) => s.tool === "job_matching")?.data;

      onProgress?.({ step: "completed", message: "Profile-aware market research completed." });

      return {
        intent: "profile_aware_research",
        title: "Profile-Aware Market Research",
        statusMessage: "Researched role requirements and evaluated against your profile evidence.",
        summary: data.answer || "Analyzed real market role requirements against your verified skills and highlighted missing areas.",
        data: {
          research,
          matchData,
          stepResults: data.stepResults,
        },
        agent,
        agentName,
        confidence,
        toolsUsed,
        action: { label: "View Skill Roadmap →", route: "/career-roadmap" },
      };
    }

    // 5. Career & Web Research
    if (intent === "career_research" || data.research) {
      const research = data.research;
      const isUnavailable = !research || research.available === false || research.code === "RESEARCH_PROVIDER_NOT_CONFIGURED";

      onProgress?.({ step: "completed", message: isUnavailable ? "Web research provider status retrieved." : "Web research completed." });

      return {
        intent: "career_research",
        title: "Career & Market Research",
        statusMessage: isUnavailable
          ? "Research provider is not configured."
          : `Found ${research.results?.length || 0} verified research items.`,
        summary: isUnavailable
          ? (research?.message || "Live web search requires an external provider key (e.g. TAVILY_API_KEY or SERPAPI_API_KEY). Structured Adzuna job search remains fully operational.")
          : (data.answer || "Extracted live career research insights."),
        data: {
          research,
          jobs: data.jobs?.jobs || [],
          stepResults: data.stepResults,
        },
        agent,
        agentName,
        confidence,
        toolsUsed,
        action: isUnavailable
          ? { label: "Search Live Jobs with Adzuna →", route: "/job-tracker" }
          : { label: "Explore Market Insights →", route: "/analytics" },
      };
    }

    // 6. Structured Job Search
    if (intent === "job_search" || data.jobs) {
      const jobsList = data.jobs?.jobs || [];
      const jobsCount = data.jobs?.count || jobsList.length;
      const queryText = data.jobs?.query || cleanPrompt;

      onProgress?.({ step: "completed", message: `Retrieved ${jobsCount} live opportunities.` });

      return {
        intent: "job_search",
        title: "Job Discovery Engine",
        statusMessage: `Found ${jobsCount} opportunities for "${queryText}".`,
        summary: data.answer || `Found ${jobsCount} live job listings matching your search criteria.`,
        data: {
          jobs: jobsList,
          total: jobsCount,
          research: data.research,
          stepResults: data.stepResults,
        },
        agent,
        agentName,
        confidence,
        toolsUsed,
        action: {
          label: "View All Matching Jobs →",
          route: `/job-tracker?query=${encodeURIComponent(queryText)}`,
        },
      };
    }

    // 7. Market Skill Comparison
    if (intent === "market_skill_comparison") {
      onProgress?.({ step: "completed", message: "Market skill comparison analyzed." });

      return {
        intent: "market_skill_comparison",
        title: "Market Skill Comparison",
        statusMessage: "Analyzed market requirements against your verified profile skills.",
        summary: data.answer || "Compared target job requirements with your verified profile evidence.",
        data: {
          stepResults: data.stepResults,
          matchData: data.stepResults?.find((s) => s.tool === "job_matching")?.data,
          jobs: data.jobs?.jobs || [],
        },
        agent,
        agentName,
        confidence,
        toolsUsed,
        action: { label: "View Career Roadmap & Skill Gaps →", route: "/career-roadmap" },
      };
    }

    // 5. Application Preparation (Approval Required)
    if (intent === "application_prepare" || requiresApproval) {
      onProgress?.({
        step: "awaiting_approval",
        message: "Execution paused — awaiting your human approval.",
      });

      return {
        intent: intent === "application_prepare" ? "job_prepare" : intent,
        title: "Approval Required",
        statusMessage: "Paused for your explicit review and approval.",
        summary: data.answer || "Action prepared and paused for your explicit review and approval.",
        data: { stepResults },
        stepResults,
        requestId,
        requiresApproval: true,
        agent,
        agentName,
        confidence,
        toolsUsed,
        action: { label: "Review & Approve →", route: "/approvals" },
      };
    }

    // 6. Coding Challenge
    if (intent === "coding_challenge") {
      onProgress?.({ step: "completed", message: "Coding challenge calibrated." });

      return {
        intent: "practice",
        title: "Coding Challenge",
        statusMessage: "Recommended adaptive coding challenge for your profile.",
        summary: data.answer,
        data: { stepResults: data.stepResults },
        agent,
        agentName,
        confidence,
        toolsUsed,
        action: { label: "Start Coding Challenge →", route: "/coding" },
      };
    }

    // 7. Interview Preparation
    if (intent === "interview_coaching") {
      onProgress?.({ step: "completed", message: "Interview simulation ready." });

      return {
        intent: "interview",
        title: "Interview Arena",
        statusMessage: "Calibrated interview simulation questions.",
        summary: data.answer,
        data: { stepResults: data.stepResults },
        agent,
        agentName,
        confidence,
        toolsUsed,
        action: { label: "Start Interview Session →", route: "/interview-prep" },
      };
    }

    // 8. Learning Resources
    if (intent === "learning_resources") {
      onProgress?.({ step: "completed", message: "Learning resources curated." });

      return {
        intent: "learning",
        title: "Learning Roadmap & Resources",
        statusMessage: "Curated learning resources for your skill gaps.",
        summary: data.answer,
        data: { stepResults: data.stepResults },
        agent,
        agentName,
        confidence,
        toolsUsed,
        action: { label: "Open Learning Hub →", route: "/learning" },
      };
    }

    // 9. Communication & Fluency
    if (intent === "communication_coaching") {
      onProgress?.({ step: "completed", message: "Communication session prepared." });

      return {
        intent: "communication",
        title: "Communication Coach",
        statusMessage: "Prepared conversational fluency coaching.",
        summary: data.answer,
        data: { stepResults: data.stepResults },
        agent,
        agentName,
        confidence,
        toolsUsed,
        action: { label: "Start Speaking Session →", route: "/communication" },
      };
    }

    // 10. Default General Assistant Outcome
    const hasFailedStep = stepResults.some((s) => ["failed", "timed_out"].includes(s?.status));
    onProgress?.({
      step: hasFailedStep ? "partial" : "completed",
      message: hasFailedStep ? "Completed with partial or failed steps." : "Action completed.",
    });

    return {
      intent: intent || "assistant",
      title: agentName,
      statusMessage: hasFailedStep
        ? "Completed with partial step failures."
        : "CareerForge AI processed your query.",
      summary: data.answer || "Query processed successfully.",
      agent,
      agentName,
      confidence,
      toolsUsed,
      requestId,
      requiresApproval,
      workflow: backendWorkflow,
      stepResults,
      action: { label: "Open AI Assistant →", route: "/ai-assistant" },
    };
  } catch (err) {
    console.error("routeCommand API error:", err);
    const msg = err.response?.data?.message || err.message || "Failed to communicate with CareerForge Agent Router.";

    return {
      intent: "error",
      title: "Execution Notice",
      statusMessage: "Could not execute command at this moment.",
      summary: msg,
      agent: "general_assistant_agent",
      agentName: "CareerForge AI",
      confidence: 0,
      toolsUsed: [],
      action: { label: "Explore Dashboard →", route: "/dashboard" },
    };
  }
}

export default {
  parseJobFilters,
  routeCommand,
};
