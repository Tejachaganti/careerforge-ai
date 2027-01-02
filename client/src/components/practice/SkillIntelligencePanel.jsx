import { useState } from "react";
import { FiAlertTriangle, FiAward, FiLayers, FiPlay } from "react-icons/fi";

function formatRecency(value) {
  if (!value) return "Not practiced yet";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Recent";
  return date.toLocaleDateString([], { month: "short", day: "numeric" });
}

function getConfidenceMeta(confidence) {
  if (confidence === "verified") {
    return {
      text: "Verified",
      cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
    };
  }
  if (confidence === "developing") {
    return {
      text: "Developing",
      cls: "bg-sky-50 text-sky-700 border-sky-200",
    };
  }
  return {
    text: "Needs Evidence",
    cls: "bg-slate-100 text-slate-600 border-slate-200",
  };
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
    <div className="rounded-2xl border border-slate-200 bg-white p-5 md:p-6 shadow-sm space-y-4 flex flex-col justify-between">
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 border border-sky-200 text-sky-600">
              <FiLayers />
            </span>
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900">
                Your Skill Intelligence
              </h2>
              <p className="text-xs text-slate-500">
                Strengths, weak skills, weak concepts, and real evidence confidence
              </p>
            </div>
          </div>
        </div>

        {/* Sub-navigation Tabs */}
        <div
          className="flex flex-wrap gap-1.5"
          role="tablist"
          aria-label="Skill intelligence views"
        >
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer border ${
                activeTab === tab.id
                  ? "bg-sky-50 text-sky-700 border-sky-300"
                  : "bg-slate-50 text-slate-600 border-slate-200 hover:text-slate-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab Body */}
        <div role="tabpanel" className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
          {activeTab === "improving" &&
            (improvingSkills.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 text-center space-y-1.5">
                <p className="text-xs font-bold text-slate-800">
                  No improvement gaps recorded yet
                </p>
                <p className="text-[11px] text-slate-500">
                  Complete a practice session or update your Career Profile skills to identify targeted gaps.
                </p>
              </div>
            ) : (
              improvingSkills.map((item) => {
                const isSelected =
                  String(activeTopic || "").toLowerCase() ===
                  String(item.skill || "").toLowerCase();
                const conf = getConfidenceMeta(item.confidence);
                const barCls =
                  item.accuracy != null && item.accuracy < 50
                    ? "bg-rose-500"
                    : "bg-amber-500";
                const accBadgeCls =
                  item.accuracy != null && item.accuracy < 50
                    ? "bg-rose-50 text-rose-700 border-rose-200"
                    : "bg-amber-50 text-amber-700 border-amber-200";

                return (
                  <div
                    key={item.skill}
                    className={`rounded-xl border p-3 space-y-2 transition ${
                      isSelected
                        ? "border-sky-400 bg-sky-50/40"
                        : "border-slate-200 bg-slate-50/60 hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <button
                          type="button"
                          onClick={() => onSelectSkill?.(item.skill, item.type)}
                          className="text-xs font-bold text-slate-900 hover:text-sky-700 text-left cursor-pointer"
                        >
                          {item.skill}
                        </button>
                        <p className="text-[10px] text-slate-500">
                          Source: {item.evidenceSource || "Practice"} ·{" "}
                          {formatRecency(item.lastPracticedAt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${conf.cls}`}
                        >
                          {conf.text}
                        </span>
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${accBadgeCls}`}
                        >
                          {item.accuracy != null ? `${item.accuracy}%` : "Needs Baseline"}
                        </span>
                      </div>
                    </div>
                    {item.accuracy != null && (
                      <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${barCls}`}
                          style={{
                            width: `${Math.min(100, Math.max(0, item.accuracy))}%`,
                          }}
                        />
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <span className="text-[10px] text-slate-500">
                        {item.answered > 0
                          ? `${item.answered} answered`
                          : "No practice attempts yet"}
                      </span>
                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={() =>
                          onPracticeSkill?.(
                            item.skill,
                            item.type || "technical",
                            item.adaptation?.recommendedDifficulty || "adaptive"
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-sky-400 hover:text-sky-700 disabled:opacity-60 transition cursor-pointer"
                      >
                        <FiPlay className="text-[10px]" /> Practice Skill
                      </button>
                    </div>
                  </div>
                );
              })
            ))}

          {activeTab === "strong" &&
            (strongSkills.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 text-center space-y-1.5">
                <FiAward className="mx-auto text-slate-400 text-lg" />
                <p className="text-xs font-bold text-slate-800">
                  No verified strong skills yet
                </p>
                <p className="text-[11px] text-slate-500">
                  Score 80%+ on at least 2 questions in a topic to build strong-skill evidence.
                </p>
              </div>
            ) : (
              strongSkills.map((item) => {
                const conf = getConfidenceMeta(item.confidence || "verified");
                return (
                  <div
                    key={item.skill}
                    className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <button
                          type="button"
                          onClick={() => onSelectSkill?.(item.skill, item.type)}
                          className="text-xs font-bold text-slate-900 hover:text-sky-700 text-left cursor-pointer"
                        >
                          {item.skill}
                        </button>
                        <p className="text-[10px] text-slate-500">
                          {item.evidenceSource} · {formatRecency(item.lastPracticedAt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${conf.cls}`}
                        >
                          {conf.text}
                        </span>
                        <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                          {item.accuracy != null ? `${item.accuracy}%` : "Verified"}
                        </span>
                      </div>
                    </div>
                    {item.accuracy != null && (
                      <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-emerald-500"
                          style={{
                            width: `${Math.min(100, Math.max(0, item.accuracy))}%`,
                          }}
                        />
                      </div>
                    )}
                    <div className="flex items-center justify-between pt-0.5">
                      <span className="text-[10px] text-slate-500">
                        {item.answered > 0
                          ? `${item.answered} answered`
                          : "Profile verified"}
                      </span>
                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={() =>
                          onPracticeSkill?.(
                            item.skill,
                            item.type || "technical",
                            item.adaptation?.recommendedDifficulty || "adaptive"
                          )
                        }
                        className="inline-flex items-center rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-sky-400 hover:text-sky-700 disabled:opacity-60 transition cursor-pointer"
                      >
                        Challenge Next
                      </button>
                    </div>
                  </div>
                );
              })
            ))}

          {activeTab === "concepts" &&
            (weakConcepts.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 text-center space-y-1.5">
                <FiAlertTriangle className="mx-auto text-slate-400 text-lg" />
                <p className="text-xs font-bold text-slate-800">
                  No weak concepts tracked yet
                </p>
                <p className="text-[11px] text-slate-500">
                  Missed questions from completed sessions appear here with concept-level accuracy.
                </p>
              </div>
            ) : (
              weakConcepts.map((item) => (
                <div
                  key={`${item.topic}-${item.concept}`}
                  className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-xs font-bold text-slate-900 block">
                        {item.concept}
                      </span>
                      <span className="text-[10px] text-slate-500">
                        {item.topic} · {item.incorrectCount} missed / {item.answered}{" "}
                        answered · {formatRecency(item.lastPracticedAt)}
                      </span>
                    </div>
                    <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
                      {item.accuracy != null ? `${item.accuracy}%` : "Review"}
                    </span>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() =>
                        onPracticeSkill?.(
                          item.topic || item.concept,
                          item.type || "technical",
                          "adaptive"
                        )
                      }
                      className="inline-flex items-center rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-sky-400 hover:text-sky-700 disabled:opacity-60 transition cursor-pointer"
                    >
                      Practice {item.topic}
                    </button>
                  </div>
                </div>
              ))
            ))}
        </div>
      </div>
    </div>
  );
}
