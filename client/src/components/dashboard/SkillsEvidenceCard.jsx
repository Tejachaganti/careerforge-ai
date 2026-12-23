import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  FiCpu,
  FiCheckCircle,
  FiAlertCircle,
  FiArrowRight,
  FiLayers,
} from "react-icons/fi";
import { Card, Badge, Button } from "../ui/DesignSystem";
import profileService from "../../services/profile.service";

export function SkillsEvidenceCard({ skillGap, roleFit }) {
  const navigate = useNavigate();
  const [evidenceData, setEvidenceData] = useState(null);

  useEffect(() => {
    let isMounted = true;
    profileService
      .getCareerEvidence()
      .then((data) => {
        if (isMounted && data) {
          setEvidenceData(data);
        }
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, []);

  // Prepare categorized skills
  const categorized = [];

  if (evidenceData?.skills && Array.isArray(evidenceData.skills)) {
    // 1. Live evidence graph skills
    evidenceData.skills.slice(0, 8).forEach((item) => {
      let strengthLabel = "Mentioned";
      let tone = "slate";

      if (item.strength === "STRONGLY_SUPPORTED") {
        strengthLabel = "Strong";
        tone = "emerald";
      } else if (item.strength === "SUPPORTED") {
        strengthLabel = "Supported";
        tone = "blue";
      } else if (item.strength === "MENTIONED") {
        strengthLabel = "Mentioned";
        tone = "amber";
      }

      categorized.push({
        name: item.skill,
        strength: strengthLabel,
        tone,
        sources: item.sources || [],
        isGap: false,
      });
    });
  } else {
    // Fallback to snapshot strongest skills
    (skillGap?.strongestSkills || []).slice(0, 4).forEach((skill) => {
      categorized.push({
        name: skill,
        strength: "Strong",
        tone: "emerald",
        sources: ["Verified Evidence"],
        isGap: false,
      });
    });

    // Fallback to matched skills from role fit
    (roleFit?.matchedSkills || []).slice(0, 3).forEach((skill) => {
      if (!categorized.some((c) => c.name.toLowerCase() === skill.toLowerCase())) {
        categorized.push({
          name: skill,
          strength: "Supported",
          tone: "blue",
          sources: ["Role Match"],
          isGap: false,
        });
      }
    });
  }

  // Add top skill gaps (actual missing requirements)
  const gaps = skillGap?.topGaps || [];
  gaps.slice(0, 3).forEach((gap) => {
    const gapName = typeof gap === "string" ? gap : gap.skill;
    if (gapName && !categorized.some((c) => c.name.toLowerCase() === gapName.toLowerCase())) {
      categorized.push({
        name: gapName,
        strength: "Skill Gap",
        tone: "rose",
        sources: [gap.priority ? `${gap.priority} Priority` : "Market Gap"],
        isGap: true,
      });
    }
  });

  const verifiedCount = categorized.filter((c) => !c.isGap).length;
  const gapCount = categorized.filter((c) => c.isGap).length;

  return (
    <Card
      variant="interactive"
      className="p-5 md:p-6 space-y-4"
      onClick={() => navigate("/profile")}
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 text-sm font-bold">
            <FiCpu />
          </span>
          <div>
            <h3 className="text-base font-black text-slate-900 leading-tight">
              Skills & Career Evidence Graph
            </h3>
            <p className="text-xs text-slate-500">
              Verified skills across resume, GitHub, and portfolio projects
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-600">
            {verifiedCount} Verified · {gapCount} Gaps
          </span>
          <Button
            size="xs"
            variant="outline"
            onClick={(e) => {
              e.stopPropagation();
              navigate("/profile");
            }}
          >
            <span>Evidence</span>
            <FiArrowRight className="ml-1" />
          </Button>
        </div>
      </div>

      {/* Body: Skills Pill Grid */}
      {categorized.length === 0 ? (
        <div className="p-6 rounded-xl bg-slate-50 text-center space-y-2">
          <FiLayers className="text-2xl text-slate-300 mx-auto" />
          <p className="text-xs font-semibold text-slate-700">No career evidence recorded yet</p>
          <p className="text-[11px] text-slate-400 max-w-sm mx-auto">
            Upload your resume or connect your GitHub repository to generate your multi-source evidence graph.
          </p>
          <Button
            size="xs"
            variant="primary"
            onClick={(e) => {
              e.stopPropagation();
              navigate("/resume-analyzer");
            }}
          >
            Scan Resume
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {categorized.map((item, idx) => (
            <div
              key={`${item.name}-${idx}`}
              className={`p-2.5 px-3 rounded-xl border flex items-center justify-between transition-colors ${
                item.isGap
                  ? "bg-rose-50/50 border-rose-200/80 hover:bg-rose-50"
                  : "bg-slate-50/70 border-slate-200/80 hover:bg-slate-100/80"
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                {item.isGap ? (
                  <FiAlertCircle className="text-rose-500 text-xs shrink-0" />
                ) : (
                  <FiCheckCircle className="text-emerald-500 text-xs shrink-0" />
                )}
                <span className="text-xs font-bold text-slate-900 truncate">
                  {item.name}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {item.sources && item.sources.length > 0 && (
                  <span className="text-[10px] text-slate-400 font-medium hidden md:inline truncate max-w-[90px]">
                    {item.sources.join(", ")}
                  </span>
                )}
                <Badge tone={item.tone} size="xs">
                  {item.strength}
                </Badge>
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

export default SkillsEvidenceCard;
