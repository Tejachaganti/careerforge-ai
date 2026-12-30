import {
  FiCheckCircle,
  FiInfo,
  FiArrowRight,
  FiFileText,
  FiSliders,
} from "react-icons/fi";
import { Button, Badge } from "../ui/DesignSystem";

const EXPERIENCE_LEVELS = [
  { id: "fresher", label: "Fresher / 2026 Grad" },
  { id: "junior", label: "Junior (0-2 yrs)" },
  { id: "mid", label: "Mid-Level (2-5 yrs)" },
  { id: "senior", label: "Senior (5+ yrs)" },
  { id: "lead", label: "Lead / Staff" },
];

const QUESTION_COUNTS = [3, 4, 6];

export default function InterviewConfigurator({
  tracks = [],
  difficultyLevels = [],
  selectedTrack,
  onSelectTrack,
  customRole,
  roleSource,
  onRoleChange,
  experienceLevel,
  onExperienceLevelChange,
  specialization,
  onSpecializationChange,
  targetCompany,
  onTargetCompanyChange,
  difficulty,
  onDifficultyChange,
  questionCount = 4,
  onQuestionCountChange,
  useResume = true,
  onUseResumeChange,
  interviewContext = null,
  loading = false,
  onStart,
}) {
  const resumeAvailable = Boolean(interviewContext?.resumeAvailable);
  const resumeSummary = interviewContext?.resumeSummary;

  return (
    <div className="rounded-3xl bg-white border border-slate-200/80 p-6 lg:p-8 shadow-xs space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
            Setup Simulation
          </span>
          <h2 className="text-xl lg:text-2xl font-black text-slate-900 mt-0.5">
            Configure Mock Interview
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Configure category, role, experience level, specialization, difficulty, and resume context for a non-duplicate dynamic session.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-[11px] font-bold text-indigo-700 self-start">
          <FiSliders /> Adaptive Engine Active
        </span>
      </div>

      {/* 1. Interview Category */}
      <div className="space-y-3">
        <label className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
          1. Choose Interview Track
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {tracks.map((track) => {
            const isSelected = selectedTrack?.type === track.type;
            const IconComponent = track.icon;

            return (
              <div
                key={track.type}
                role="button"
                tabIndex={0}
                onClick={() => onSelectTrack(track)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelectTrack(track);
                  }
                }}
                className={`cursor-pointer rounded-2xl border p-4 flex flex-col justify-between transition-all select-none ${
                  isSelected
                    ? "border-indigo-600 bg-indigo-50/30 shadow-xs ring-2 ring-indigo-500/20"
                    : "border-slate-200/80 bg-white hover:border-slate-300 hover:bg-slate-50/50"
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-indigo-50 border border-indigo-200 text-xs font-bold text-indigo-700">
                      <IconComponent className="text-xs" /> {track.badge}
                    </span>
                    {isSelected && <FiCheckCircle className="text-indigo-600 text-lg" />}
                  </div>
                  <h3 className="font-bold text-slate-900 text-sm sm:text-base">{track.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{track.description}</p>
                </div>

                <div className="pt-3 mt-3 border-t border-slate-100 text-[11px] text-slate-500 font-medium">
                  Focus: {track.focus}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. Target Role, Experience Level, Specialization */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
        <div className="space-y-1.5">
          <label
            htmlFor="target-role-input"
            className="text-xs font-bold text-slate-800 uppercase tracking-wider block"
          >
            2. Target Role / Job Title
          </label>
          <input
            id="target-role-input"
            type="text"
            value={customRole}
            onChange={(e) => onRoleChange(e.target.value)}
            placeholder="e.g. Senior Full Stack Engineer"
            className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600 font-medium"
          />
          <span className="text-[11px] text-slate-400 block">Source: {roleSource}</span>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="experience-level-select"
            className="text-xs font-bold text-slate-800 uppercase tracking-wider block"
          >
            3. Experience Level
          </label>
          <select
            id="experience-level-select"
            value={experienceLevel}
            onChange={(e) => onExperienceLevelChange(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600 font-medium"
          >
            {EXPERIENCE_LEVELS.map((lvl) => (
              <option key={lvl.id} value={lvl.id}>
                {lvl.label}
              </option>
            ))}
          </select>
          <span className="text-[11px] text-slate-400 block">
            Calibrates depth &amp; expectations
          </span>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="specialization-input"
            className="text-xs font-bold text-slate-800 uppercase tracking-wider block"
          >
            4. Technical Specialization
          </label>
          <input
            id="specialization-input"
            type="text"
            value={specialization}
            onChange={(e) => onSpecializationChange(e.target.value)}
            placeholder="e.g. Distributed Systems, React, DSA, SQL"
            className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600 font-medium"
          />
          <span className="text-[11px] text-slate-400 block">
            Optional stack or domain focus
          </span>
        </div>
      </div>

      {/* 3. Company, Difficulty, Question Count & Resume Integration */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="space-y-1.5">
          <label
            htmlFor="target-company-input"
            className="text-xs font-bold text-slate-800 uppercase tracking-wider block"
          >
            5. Target Company (Optional)
          </label>
          <input
            id="target-company-input"
            type="text"
            value={targetCompany}
            onChange={(e) => onTargetCompanyChange(e.target.value)}
            placeholder="e.g. Google, Startup, or All"
            className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600 font-medium"
          />
          <span className="text-[11px] text-slate-400 block">
            Calibrates company focus &amp; style
          </span>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
            6. Difficulty Level
          </label>
          <div className="grid grid-cols-2 gap-1.5">
            {difficultyLevels.map((lvl) => (
              <button
                key={lvl.id}
                type="button"
                onClick={() => onDifficultyChange(lvl.id)}
                className={`px-3 py-2 rounded-xl text-xs font-bold transition text-center cursor-pointer border ${
                  difficulty === lvl.id
                    ? "bg-slate-950 text-white border-slate-950 shadow-xs"
                    : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                }`}
              >
                {lvl.label}
              </button>
            ))}
          </div>
          <span className="text-[11px] text-slate-400 block">
            {difficultyLevels.find((l) => l.id === difficulty)?.description}
          </span>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
            7. Session Length &amp; Resume
          </label>
          <div className="flex items-center gap-1.5">
            {QUESTION_COUNTS.map((cnt) => (
              <button
                key={cnt}
                type="button"
                onClick={() => onQuestionCountChange(cnt)}
                className={`flex-1 px-2.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                  questionCount === cnt
                    ? "bg-indigo-600 text-white border-indigo-600"
                    : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                }`}
              >
                {cnt} Qs
              </button>
            ))}
          </div>

          <label
            className={`flex items-start gap-2.5 rounded-xl border p-2.5 text-xs transition ${
              resumeAvailable
                ? "border-slate-200 bg-slate-50/70 cursor-pointer"
                : "border-slate-200/70 bg-slate-50/40 opacity-75"
            }`}
          >
            <input
              type="checkbox"
              checked={resumeAvailable ? useResume : false}
              disabled={!resumeAvailable}
              onChange={(e) => onUseResumeChange(e.target.checked)}
              className="mt-0.5 rounded accent-indigo-600"
            />
            <span className="leading-snug">
              <strong className="text-slate-800 flex items-center gap-1">
                <FiFileText className="text-indigo-600" /> Resume-Based Questions
              </strong>
              <span className="text-[11px] text-slate-500 block">
                {resumeAvailable
                  ? `Using ${resumeSummary?.fileName || "uploaded resume"} (${resumeSummary?.skills?.length || 0} indexed skills)`
                  : "No analyzed resume found — upload one in Resume Analyzer to enable"}
              </span>
            </span>
          </label>
        </div>
      </div>

      {/* Start Action Bar */}
      <div className="rounded-2xl bg-slate-50/80 border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-xs text-slate-600">
          <FiInfo className="text-indigo-600 shrink-0" />
          <span>
            Ready to launch a <strong>{questionCount}-question {selectedTrack?.title}</strong> for{" "}
            <strong>{customRole}</strong> ({difficulty.toUpperCase()})
            {specialization ? ` · ${specialization}` : ""}.{" "}
            {interviewContext?.weakSkills?.length > 0 && (
              <Badge tone="indigo" size="xs">
                Probes: {interviewContext.weakSkills.slice(0, 2).join(", ")}
              </Badge>
            )}
          </span>
        </div>

        <Button
          type="button"
          variant="primary"
          size="md"
          onClick={onStart}
          disabled={loading}
          className="w-full sm:w-auto"
        >
          {loading ? "Calibrating Questions…" : "Start AI Interview"}{" "}
          <FiArrowRight className="ml-1.5" />
        </Button>
      </div>
    </div>
  );
}
