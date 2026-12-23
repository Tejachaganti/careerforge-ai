import { useNavigate } from "react-router-dom";
import { Card, Badge, Button, ProgressRing } from "../ui/DesignSystem";
import {
  FiAward,
  FiMessageSquare,
  FiArrowRight,
  FiMic,
  FiInfo,
} from "react-icons/fi";

export function InterviewCommunicationCard({ interview = {}, communication = {} }) {
  const navigate = useNavigate();

  const interviewScore = interview.recentScore ?? interview.averageScore ?? null;
  const interviewSessions = interview.totalSessions ?? 0;
  const isInterviewCalibrating = interviewScore === null;

  const commScore = communication.recentScore ?? communication.averageScore ?? null;
  const commSessions = communication.totalSessions ?? 0;
  const isCommCalibrating = commScore === null;
  const fluency = communication.fluency ?? null;
  const clarity = communication.clarity ?? null;

  return (
    <Card variant="default" className="p-5 md:p-6 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 font-bold">
            <FiAward className="text-lg" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">Interview & Communication Readiness</h3>
            <p className="text-xs text-slate-500">
              Technical simulation benchmarks and conversational fluency metrics
            </p>
          </div>
        </div>

        <Badge
          tone={!isInterviewCalibrating || !isCommCalibrating ? "emerald" : "slate"}
          size="xs"
        >
          {!isInterviewCalibrating || !isCommCalibrating ? "Evaluated" : "Awaiting Drills"}
        </Badge>
      </div>

      {/* Two-Column Side-by-Side: Interview vs Communication */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Left: Mock Interview Prep */}
        <div className="rounded-xl p-4 bg-slate-50/70 border border-slate-200/60 space-y-3 flex flex-col justify-between">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <FiAward className="text-indigo-600" /> Mock Interview
              </span>
              <span className="text-[10px] text-slate-400 font-medium">
                {interviewSessions} session{interviewSessions === 1 ? "" : "s"}
              </span>
            </div>

            <div className="flex items-center gap-3 pt-1">
              <ProgressRing
                progress={isInterviewCalibrating ? 0 : interviewScore}
                size={50}
                strokeWidth={4.5}
                tone={interviewScore >= 75 ? "emerald" : interviewScore >= 50 ? "indigo" : "amber"}
              >
                <span className="text-[11px] font-black text-slate-900">
                  {isInterviewCalibrating ? "--" : `${interviewScore}%`}
                </span>
              </ProgressRing>

              <div className="space-y-0.5">
                <p className="text-xs font-bold text-slate-900">
                  {isInterviewCalibrating ? "No Sessions Recorded" : `${interviewScore}% Average Score`}
                </p>
                <p className="text-[10px] text-slate-500">
                  {isInterviewCalibrating ? "Complete a mock interview arena" : "Technical & behavioral drill"}
                </p>
              </div>
            </div>

            {/* Strengths / Weaknesses preview */}
            {interview.strengths?.length > 0 ? (
              <div className="pt-1 flex flex-wrap gap-1">
                {interview.strengths.slice(0, 2).map((s, i) => (
                  <span key={i} className="text-[10px] px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 font-medium border border-emerald-200/60">
                    ✓ {typeof s === "string" ? s : s.name}
                  </span>
                ))}
              </div>
            ) : null}
          </div>

          <Button
            variant="outline"
            size="xs"
            onClick={() => navigate("/interview-prep")}
            className="w-full justify-center text-xs mt-2"
          >
            Enter Interview Arena
          </Button>
        </div>

        {/* Right: English & Communication Practice */}
        <div className="rounded-xl p-4 bg-slate-50/70 border border-slate-200/60 space-y-3 flex flex-col justify-between">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <FiMessageSquare className="text-blue-600" /> Communication
              </span>
              <span className="text-[10px] text-slate-400 font-medium">
                {commSessions} drill{commSessions === 1 ? "" : "s"}
              </span>
            </div>

            <div className="flex items-center gap-3 pt-1">
              <ProgressRing
                progress={isCommCalibrating ? 0 : commScore}
                size={50}
                strokeWidth={4.5}
                tone={commScore >= 75 ? "emerald" : commScore >= 50 ? "blue" : "amber"}
              >
                <span className="text-[11px] font-black text-slate-900">
                  {isCommCalibrating ? "--" : `${commScore}%`}
                </span>
              </ProgressRing>

              <div className="space-y-0.5">
                <p className="text-xs font-bold text-slate-900">
                  {isCommCalibrating ? "No Drills Recorded" : `${commScore}% Fluency Score`}
                </p>
                <div className="flex items-center gap-2 text-[10px] text-slate-500">
                  {fluency != null && <span>Fluency: {fluency}%</span>}
                  {clarity != null && <span>Clarity: {clarity}%</span>}
                  {fluency == null && clarity == null && <span>Speech & grammar metrics</span>}
                </div>
              </div>
            </div>

            {/* Pronunciation Engine Honest Status */}
            <div className="rounded-lg bg-blue-50/80 border border-blue-200/60 p-2 text-[10px] space-y-0.5">
              <div className="flex items-center justify-between font-bold text-blue-900">
                <span className="flex items-center gap-1">
                  <FiMic className="text-blue-600" /> Pronunciation Pipeline
                </span>
                <span className="text-[9px] px-1.5 py-0.2 rounded bg-blue-100 text-blue-800 uppercase font-black tracking-wider">
                  Active
                </span>
              </div>
              <p className="text-blue-700 leading-tight">
                Text, fluency, grammar & clarity analysis verified. Speech engine listening active.
              </p>
            </div>
          </div>

          <Button
            variant="outline"
            size="xs"
            onClick={() => navigate("/communication")}
            className="w-full justify-center text-xs mt-2"
          >
            Practice Speaking & English
          </Button>
        </div>
      </div>

      {/* Footer Navigation */}
      <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs">
        <div className="flex items-center gap-1.5 text-slate-400 text-[11px]">
          <FiInfo className="text-slate-400 shrink-0" />
          <span>Scores reflect verified AI evaluator sessions, not self-reported estimates.</span>
        </div>

        <button
          onClick={() => navigate("/interview-prep")}
          className="text-indigo-600 hover:text-indigo-700 font-bold flex items-center gap-1 cursor-pointer shrink-0"
        >
          <span>All Practice Hubs</span>
          <FiArrowRight className="text-xs" />
        </button>
      </div>
    </Card>
  );
}

export default InterviewCommunicationCard;
