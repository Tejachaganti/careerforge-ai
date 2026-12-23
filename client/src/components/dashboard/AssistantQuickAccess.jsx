import { useNavigate } from "react-router-dom";
import { Card, Badge, Button } from "../ui/DesignSystem";
import { FiMessageSquare, FiArrowRight, FiZap, FiHelpCircle } from "react-icons/fi";

export function AssistantQuickAccess({ targetRole = null }) {
  const navigate = useNavigate();

  const promptStarters = [
    {
      label: "Evaluate Career Readiness",
      prompt: targetRole
        ? `Evaluate my overall readiness for ${targetRole} and suggest top improvements.`
        : "Evaluate my overall career readiness score and missing qualifications.",
    },
    {
      label: "Identify Skill Gaps",
      prompt: "What are my highest-priority skill gaps and what should I learn first?",
    },
    {
      label: "Search Matched Jobs",
      prompt: "Find and analyze jobs that strongly match my current verified skills.",
    },
    {
      label: "Interview Coaching",
      prompt: "Simulate a mock technical interview question for my target role.",
    },
  ];

  const handleLaunchPrompt = (promptText) => {
    navigate("/ai-assistant", {
      state: { initialPrompt: promptText },
    });
  };

  return (
    <Card
      variant="default"
      className="p-5 md:p-6 space-y-4 bg-gradient-to-br from-[#0B0F19] to-[#151D2E] text-white border-slate-800 shadow-md relative overflow-hidden"
    >
      {/* Background ambient lighting */}
      <div className="absolute -top-16 -right-16 w-48 h-48 bg-indigo-500/15 rounded-full blur-2xl pointer-events-none" />

      {/* Header */}
      <div className="relative z-10 flex items-center justify-between pb-2 border-b border-slate-800">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-indigo-500 to-violet-500 text-white font-bold shadow-xs">
            <FiZap className="text-lg" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white">Ask CareerForge Assistant</h3>
            <p className="text-xs text-slate-400">
              Context-aware career copilot backed by multi-agent intelligence
            </p>
          </div>
        </div>

        <Badge tone="indigo" size="xs" className="bg-indigo-950/80 text-indigo-300 border-indigo-700/60">
          Agent Copilot
        </Badge>
      </div>

      {/* Description */}
      <p className="relative z-10 text-xs text-slate-300 leading-relaxed">
        The CareerForge assistant has full context over your resume ATS scores, skill mastery, active applications, and autonomous workflows.
      </p>

      {/* Quick Prompt Chips */}
      <div className="relative z-10 space-y-2">
        <span className="text-[10px] font-black uppercase tracking-wider text-indigo-300 flex items-center gap-1">
          <FiHelpCircle /> Instant Inquiries
        </span>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {promptStarters.map((starter, idx) => (
            <button
              key={idx}
              onClick={() => handleLaunchPrompt(starter.prompt)}
              className="text-left p-2.5 rounded-xl bg-slate-900/80 hover:bg-slate-800/90 border border-slate-800 hover:border-indigo-500/60 text-xs font-semibold text-slate-200 transition-all flex items-center justify-between gap-2 group cursor-pointer"
            >
              <span className="truncate group-hover:text-white transition-colors">
                {starter.label}
              </span>
              <FiArrowRight className="text-slate-500 group-hover:text-indigo-400 text-xs shrink-0 transition-transform group-hover:translate-x-0.5" />
            </button>
          ))}
        </div>
      </div>

      {/* Footer CTA */}
      <div className="relative z-10 pt-2 flex items-center justify-between">
        <span className="text-[11px] text-slate-400">
          Ready for natural language dialogue
        </span>

        <Button
          variant="gradient"
          size="xs"
          onClick={() => navigate("/ai-assistant")}
          className="gap-1.5 shadow-md"
        >
          <FiMessageSquare className="text-xs" />
          <span>Open Full Assistant</span>
          <FiArrowRight className="text-xs" />
        </Button>
      </div>
    </Card>
  );
}

export default AssistantQuickAccess;

