import { useState } from "react";
import { Card, Badge, Button, ProgressBar } from "../ui/DesignSystem";
import { FiAward, FiAlertTriangle, FiLayers, FiPlay } from "react-icons/fi";

function formatRecency(value) {
  if (!value) return "Not practiced yet";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Recent";
  return date.toLocaleDateString([], { month: "short", day: "numeric" });
}

function getConfidenceLabel(confidence) {
  if (confidence === "verified") return { text: "Verified", tone: "emerald" };
  if (confidence === "developing") return { text: "Developing", tone: "indigo" };
  return { text: "Needs Evidence", tone: "slate" };
}

export default function SkillIntelligencePanel({
  skillIntelligence,
  activeTopic,
  isSubmitting,
  onSelectSkill,
  onPracticeSkill,
}) {
  const [activeTab, setActiveTab] = useState("improving");
  const strongSkills = skillIntelligence?.strongSkills || [];
  const improvingSkills = skillIntelligence?.improvingSkills || [];
  const weakConcepts = skillIntelligence?.weakConcepts || [];

  const tabs = [
    { id: "improving", label: `Needs Improvement (${improvingSkills.length})` },
    { id: "strong", label: `Strong Skills (${strongSkills.length})` },
    { id: "concepts", label: `Weak Concepts (${weakConcepts.length})` },
  ];

  return (
    <Card variant="default" className="p-5 md:p-6 space-y-4 border-slate-800 bg-slate-900/90 flex flex-col justify-between">
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-500/15 border border-sky-500/30 text-sky-300">
              <FiLayers />
            </span>
            <div>
              <h2 className="text-sm font-black uppercase tracking-wider text-slate-100">
                Your Skill Intelligence
              </h2>
              <p className="text-xs text-slate-400">
                Strengths, weak skills, weak concepts, and real evidence confidence
              </p>
            </div>
          </div>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Skill intelligence views">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                activeTab === tab.id
                  ? "bg-violet-500/20 text-violet-200 border border-violet-400/50"
                  : "bg-slate-950/60 text-slate-400 border border-slate-800 hover:text-slate-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab Body */}
        <div role="tabpanel" className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
          {activeTab === "improving" && (
            improvingSkills.length === 0 ? (
              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-5 text-center space-y-1.5">
                <p className="text-xs font-bold text-slate-200">No improvement gaps recorded yet</p>
                <p className="text-[11px] text-slate-400">
                  Complete a practice session or update your Career Profile skills to identify targeted gaps.
                </p>
              </div>
            ) : (
              improvingSkills.map((item) => {
                const isSelected = String(activeTopic || "").toLowerCase() === String(item.skill || "").toLowerCase();
                const conf = getConfidenceLabel(item.confidence);
                return (
                  <div
                    key={item.skill}
                    className={`rounded-xl border p-3 space-y-2 transition ${
                      isSelected
                        ? "border-violet-400 bg-violet-500/10"
                        : "border-slate-800 bg-slate-950/60 hover:border-slate-700"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <button
                          type="button"
                          onClick={() => onSelectSkill?.(item.skill, item.type)}
                          className="text-xs font-bold text-slate-100 hover:text-violet-300 text-left cursor-pointer"
                        >
                          {item.skill}
                        </button>
                        <p className="text-[10px] text-slate-400">
                          Source: {item.evidenceSource || "Practice"} · {formatRecency(item.lastPracticedAt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Badge tone={conf.tone} size="xs">{conf.text}</Badge>
                        <Badge tone={item.accuracy != null && item.accuracy < 50 ? "rose" : "amber"} size="xs">
                          {item.accuracy != null ? `${item.accuracy}%` : "Needs Baseline"}
                        </Badge>
                      </div>
                    </div>
                    {item.accuracy != null && (
                      <ProgressBar value={item.accuracy} color={item.accuracy < 50 ? "rose" : "amber"} size="sm" />
                    )}
                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <span className="text-[10px] text-slate-400">
                        {item.answered > 0 ? `${item.answered} answered` : "No practice attempts yet"}
                      </span>
                      <Button
                        variant="outline"
                        size="xs"
                        disabled={isSubmitting}
                        onClick={() => onPracticeSkill?.(item.skill, item.type || "technical", item.adaptation?.recommendedDifficulty || "adaptive")}
                      >
                        <FiPlay className="mr-1 text-[10px]" /> Practice Skill
                      </Button>
                    </div>
                  </div>
                );
              })
            )
          )}

          {activeTab === "strong" && (
            strongSkills.length === 0 ? (
              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-5 text-center space-y-1.5">
                <FiAward className="mx-auto text-slate-500 text-lg" />
                <p className="text-xs font-bold text-slate-200">No verified strong skills yet</p>
                <p className="text-[11px] text-slate-400">
                  Score 80%+ on at least 2 questions in a topic (or verify skills in Resume/GitHub) to build strong-skill evidence.
                </p>
              </div>
            ) : (
              strongSkills.map((item) => {
                const conf = getConfidenceLabel(item.confidence || "verified");
                return (
                  <div key={item.skill} className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <button
                          type="button"
                          onClick={() => onSelectSkill?.(item.skill, item.type)}
                          className="text-xs font-bold text-slate-100 hover:text-violet-300 text-left cursor-pointer"
                        >
                          {item.skill}
                        </button>
                        <p className="text-[10px] text-slate-400">
                          {item.evidenceSource} · {formatRecency(item.lastPracticedAt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Badge tone={conf.tone} size="xs">{conf.text}</Badge>
                        <Badge tone="emerald" size="xs">
                          {item.accuracy != null ? `${item.accuracy}%` : "Verified"}
                        </Badge>
                      </div>
                    </div>
                    {item.accuracy != null && <ProgressBar value={item.accuracy} color="emerald" size="sm" />}
                    <div className="flex items-center justify-between pt-0.5">
                      <span className="text-[10px] text-slate-400">
                        {item.answered > 0 ? `${item.answered} answered` : "Cross-source verified"}
                      </span>
                      <Button
                        variant="outline"
                        size="xs"
                        disabled={isSubmitting}
                        onClick={() => onPracticeSkill?.(item.skill, item.type || "technical", item.adaptation?.recommendedDifficulty || "adaptive")}
                      >
                        Challenge Next
                      </Button>
                    </div>
                  </div>
                );
              })
            )
          )}

          {activeTab === "concepts" && (
            weakConcepts.length === 0 ? (
              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-5 text-center space-y-1.5">
                <FiAlertTriangle className="mx-auto text-slate-500 text-lg" />
                <p className="text-xs font-bold text-slate-200">No weak concepts tracked yet</p>
                <p className="text-[11px] text-slate-400">
                  Missed questions from completed sessions appear here with concept-level accuracy.
                </p>
              </div>
            ) : (
              weakConcepts.map((item) => (
                <div key={`${item.topic}-${item.concept}`} className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-xs font-bold text-slate-100 block">{item.concept}</span>
                      <span className="text-[10px] text-slate-400">
                        {item.topic} · {item.incorrectCount} missed / {item.answered} answered · {formatRecency(item.lastPracticedAt)}
                      </span>
                    </div>
                    <Badge tone="rose" size="xs">
                      {item.accuracy != null ? `${item.accuracy}%` : "Review"}
                    </Badge>
                  </div>
                  <div className="flex justify-end">
                    <Button
                      variant="outline"
                      size="xs"
                      disabled={isSubmitting}
                      onClick={() => onPracticeSkill?.(item.topic || item.concept, item.type || "technical", "adaptive")}
                    >
                      Practice {item.topic}
                    </Button>
                  </div>
                </div>
              ))
            )
          )}
        </div>
      </div>
    </Card>
  );
}
