import { useNavigate } from "react-router-dom";
import { Card, Badge, Button, ProgressRing } from "../ui/DesignSystem";
import {
  FiLinkedin,
  FiGithub,
  FiGlobe,
  FiArrowRight,
  FiCheckCircle,
  FiShare2,
} from "react-icons/fi";

export function ProfileIntelligenceCard({ profileIntelligence = {} }) {
  const navigate = useNavigate();

  const overallScore = profileIntelligence?.overallScore ?? null;
  const linkedin = profileIntelligence?.linkedin || null;
  const github = profileIntelligence?.github || null;
  const portfolio = profileIntelligence?.portfolio || null;

  const linkedinScore = linkedin?.score ?? null;
  const githubScore = github?.score ?? null;
  const portfolioScore = portfolio?.score ?? null;

  const auditedCount = [linkedinScore, githubScore, portfolioScore].filter((s) => s !== null).length;

  return (
    <Card variant="default" className="p-5 md:p-6 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 font-bold">
            <FiShare2 className="text-lg" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">Profile Intelligence</h3>
            <p className="text-xs text-slate-500">
              Multi-channel public profile optimization & recruiter visibility
            </p>
          </div>
        </div>

        <Badge
          tone={overallScore >= 75 ? "emerald" : overallScore >= 50 ? "indigo" : auditedCount > 0 ? "amber" : "slate"}
          size="xs"
        >
          {overallScore != null ? `${overallScore}% Optimized` : "Not Scanned"}
        </Badge>
      </div>

      {/* Overall Score Banner */}
      <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50/70 border border-slate-200/60">
        <div className="flex items-center gap-3">
          <ProgressRing
            progress={overallScore ?? 0}
            size={52}
            strokeWidth={4.5}
            tone={overallScore >= 75 ? "emerald" : overallScore >= 50 ? "indigo" : "amber"}
          >
            <span className="text-xs font-black text-slate-900">
              {overallScore != null ? `${overallScore}%` : "--"}
            </span>
          </ProgressRing>
          <div className="space-y-0.5">
            <p className="text-xs font-bold text-slate-900">
              {overallScore != null ? "Overall Profile Health" : "Awaiting Profile Audit"}
            </p>
            <p className="text-[11px] text-slate-500">
              {auditedCount}/3 channels evaluated by CareerForge analyzers
            </p>
          </div>
        </div>

        <Button
          variant="outline"
          size="xs"
          onClick={() => navigate("/profile")}
          className="shrink-0 text-xs"
        >
          Audit Profiles
        </Button>
      </div>

      {/* Channels 3-Column Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {/* LinkedIn Channel */}
        <div className="rounded-xl p-3 bg-white border border-slate-200/70 hover:border-blue-300 transition-all space-y-2 flex flex-col justify-between shadow-2xs">
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <FiLinkedin className="text-blue-600 text-sm" />
                <span>LinkedIn</span>
              </div>
              <span className="text-[10px] font-black text-slate-700">
                {linkedinScore != null ? `${linkedinScore}%` : "--"}
              </span>
            </div>

            {linkedin?.headline ? (
              <p className="text-[11px] text-slate-500 line-clamp-2 leading-tight">
                {linkedin.headline}
              </p>
            ) : (
              <p className="text-[11px] text-slate-400 italic">
                {linkedinScore != null ? "Profile scanned" : "Not connected"}
              </p>
            )}

            {linkedin?.strengths?.length > 0 && (
              <div className="text-[10px] text-emerald-600 font-semibold flex items-center gap-1 pt-0.5">
                <FiCheckCircle className="text-[9px]" /> {linkedin.strengths.length} strengths
              </div>
            )}
          </div>

          <button
            onClick={() => navigate("/profile")}
            className="text-[11px] font-bold text-blue-600 hover:text-blue-700 text-left pt-1"
          >
            {linkedinScore != null ? "View Audit →" : "Connect →"}
          </button>
        </div>

        {/* GitHub Channel */}
        <div className="rounded-xl p-3 bg-white border border-slate-200/70 hover:border-slate-400 transition-all space-y-2 flex flex-col justify-between shadow-2xs">
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <FiGithub className="text-slate-900 text-sm" />
                <span>GitHub</span>
              </div>
              <span className="text-[10px] font-black text-slate-700">
                {githubScore != null ? `${githubScore}%` : "--"}
              </span>
            </div>

            {github?.username ? (
              <p className="text-[11px] text-slate-600 font-semibold truncate">
                @{github.username}
              </p>
            ) : (
              <p className="text-[11px] text-slate-400 italic">
                {githubScore != null ? "Repositories scanned" : "Not connected"}
              </p>
            )}

            {github?.topLanguages?.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-0.5">
                {github.topLanguages.slice(0, 2).map((lang, idx) => (
                  <span key={idx} className="text-[9px] px-1.5 py-0.2 rounded bg-slate-100 text-slate-700 font-medium">
                    {typeof lang === "string" ? lang : lang.language}
                  </span>
                ))}
              </div>
            )}
          </div>

          <button
            onClick={() => navigate("/profile")}
            className="text-[11px] font-bold text-slate-800 hover:text-indigo-600 text-left pt-1"
          >
            {githubScore != null ? "View Audit →" : "Connect →"}
          </button>
        </div>

        {/* Portfolio Channel */}
        <div className="rounded-xl p-3 bg-white border border-slate-200/70 hover:border-emerald-300 transition-all space-y-2 flex flex-col justify-between shadow-2xs">
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <FiGlobe className="text-emerald-600 text-sm" />
                <span>Portfolio</span>
              </div>
              <span className="text-[10px] font-black text-slate-700">
                {portfolioScore != null ? `${portfolioScore}%` : "--"}
              </span>
            </div>

            {portfolio?.url ? (
              <p className="text-[11px] text-slate-500 truncate leading-tight">
                {portfolio.url.replace(/^https?:\/\//, "")}
              </p>
            ) : (
              <p className="text-[11px] text-slate-400 italic">
                {portfolioScore != null ? "Site analyzed" : "Not connected"}
              </p>
            )}

            {portfolio?.strengths?.length > 0 && (
              <div className="text-[10px] text-emerald-600 font-semibold flex items-center gap-1 pt-0.5">
                <FiCheckCircle className="text-[9px]" /> {portfolio.strengths.length} highlights
              </div>
            )}
          </div>

          <button
            onClick={() => navigate("/profile")}
            className="text-[11px] font-bold text-emerald-600 hover:text-emerald-700 text-left pt-1"
          >
            {portfolioScore != null ? "View Audit →" : "Analyze →"}
          </button>
        </div>
      </div>

      {/* Footer Navigation */}
      <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs">
        <span className="text-slate-400 text-[11px]">
          Recruiter discovery and signal alignment
        </span>

        <button
          onClick={() => navigate("/profile")}
          className="text-indigo-600 hover:text-indigo-700 font-bold flex items-center gap-1 cursor-pointer"
        >
          <span>Manage Profile Hub</span>
          <FiArrowRight className="text-xs" />
        </button>
      </div>
    </Card>
  );
}

export default ProfileIntelligenceCard;

