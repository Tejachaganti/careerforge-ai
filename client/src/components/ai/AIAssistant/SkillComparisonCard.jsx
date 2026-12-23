import { FiCheck, FiX, FiTarget, FiAward } from "react-icons/fi";

export default function SkillComparisonCard({ matchData }) {
  if (!matchData) return null;

  // matchData can be { matchResults: [...], userSkills: [...] } or a single match item
  const matchResults = Array.isArray(matchData.matchResults)
    ? matchData.matchResults
    : Array.isArray(matchData)
    ? matchData
    : [matchData];

  if (matchResults.length === 0) return null;

  return (
    <div className="mt-3.5 space-y-3">
      {matchResults.map((item, idx) => {
        const title = item.jobTitle || item.title || "Target Role Requirements";
        const score = typeof item.matchScore === "number" ? Math.round(item.matchScore) : (item.score || 0);
        const matching = Array.isArray(item.matchingSkills) ? item.matchingSkills : [];
        const missing = Array.isArray(item.missingSkills) ? item.missingSkills : [];

        return (
          <div
            key={idx}
            className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs space-y-3"
          >
            {/* Header with Title & Match Score */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div className="flex items-center gap-2">
                <div className="h-7 w-7 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center text-sm font-bold">
                  <FiTarget />
                </div>
                <div>
                  <h4 className="text-xs font-black text-slate-900">{title}</h4>
                  <p className="text-[10px] text-slate-400">Profile-to-Market Skill Gap Analysis</p>
                </div>
              </div>

              {score > 0 && (
                <div className="flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-black bg-indigo-50 text-indigo-700 border border-indigo-200">
                  <FiAward className="text-xs text-indigo-600" />
                  <span>{score}% Match</span>
                </div>
              )}
            </div>

            {/* Score Progress Bar */}
            {score > 0 && (
              <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    score >= 70 ? "bg-emerald-500" : score >= 40 ? "bg-amber-500" : "bg-rose-500"
                  }`}
                  style={{ width: `${Math.min(score, 100)}%` }}
                />
              </div>
            )}

            {/* Skills Breakdown */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
              {/* Matched Skills */}
              <div className="p-3 rounded-xl bg-emerald-50/50 border border-emerald-100 space-y-2">
                <div className="flex items-center gap-1.5 font-bold text-emerald-800 text-[11px]">
                  <FiCheck className="text-emerald-600" />
                  <span>Verified / Matched ({matching.length})</span>
                </div>
                {matching.length === 0 ? (
                  <p className="text-[11px] text-emerald-600/80 italic">No matched skills identified.</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {matching.map((skill, sIdx) => (
                      <span
                        key={sIdx}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-white text-emerald-700 border border-emerald-200 shadow-2xs"
                      >
                        <FiCheck className="text-[8px]" /> {skill}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Missing Skills */}
              <div className="p-3 rounded-xl bg-amber-50/50 border border-amber-100 space-y-2">
                <div className="flex items-center gap-1.5 font-bold text-amber-800 text-[11px]">
                  <FiX className="text-amber-600" />
                  <span>Missing Gaps ({missing.length})</span>
                </div>
                {missing.length === 0 ? (
                  <p className="text-[11px] text-emerald-700 italic font-medium">Zero skill gaps found!</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {missing.map((skill, sIdx) => (
                      <span
                        key={sIdx}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-white text-rose-700 border border-rose-200 shadow-2xs"
                      >
                        <FiX className="text-[8px]" /> {skill}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

