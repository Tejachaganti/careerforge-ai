import {
  FiAward,
  FiDownload,
  FiRotateCcw,
  FiMic,
  FiCheckCircle,
  FiCheck,
  FiZap,
  FiCornerDownRight,
  FiBookOpen,
  FiArrowRight,
  FiAlertCircle,
  FiTarget,
  FiShield,
} from "react-icons/fi";
import { Badge, Button, ProgressBar } from "../ui/DesignSystem";

export default function InterviewReportView({
  reportData,
  customRole = "",
  isModal = false,
  onClose,
  onExportPdf,
  onRetake,
  onLaunchRecommended,
  onNavigateLearning,
  onNavigatePractice,
}) {
  if (!reportData) return null;

  const ev = reportData.evaluation || reportData;
  const questions = reportData.questions || [];
  const answers = reportData.answers || [];
  const reviews = ev.questionReviews || reportData.questionReviews || [];
  const categoryScores = ev.categoryScores || {};
  const repeatedMistakes = Array.isArray(ev.repeatedMistakes) ? ev.repeatedMistakes : [];
  const missingConcepts = Array.isArray(ev.missingConcepts) ? ev.missingConcepts : [];
  const recommendations = Array.isArray(ev.recommendations) ? ev.recommendations : [];
  const strongestAreas =
    Array.isArray(ev.strongestAreas) && ev.strongestAreas.length > 0
      ? ev.strongestAreas
      : ev.strengths || [];
  const weakestAreas =
    Array.isArray(ev.weakestAreas) && ev.weakestAreas.length > 0
      ? ev.weakestAreas
      : ev.weakAreas || [];
  const recommendedNext =
    reportData.recommendedNextInterview || ev.recommendedNextInterview || null;
  const metadata = ev.evaluationMetadata || {};

  const criteriaGrid = [
    {
      label: "Technical Correctness",
      score: ev.technicalCorrectnessScore ?? ev.technicalScore,
      color: "indigo",
    },
    {
      label: "Relevance",
      score: ev.relevanceScore,
      color: "indigo",
    },
    {
      label: "Conceptual Understanding",
      score: ev.conceptualUnderstandingScore ?? ev.technicalScore,
      color: "purple",
    },
    {
      label: "Communication Clarity",
      score: ev.communicationClarityScore ?? ev.communicationScore,
      color: "emerald",
    },
    {
      label: "Explanation Quality",
      score: ev.explanationQualityScore ?? ev.communicationScore,
      color: "emerald",
    },
    {
      label: "Problem Solving",
      score: ev.problemSolvingScore,
      color: "indigo",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
            {(reportData.type || "Interview").replace(/_/g, " ").toUpperCase()} REPORT
          </span>
          <h2 className="text-xl lg:text-2xl font-black text-slate-900 mt-0.5">
            {isModal ? reportData.targetRole || customRole : "Interview Evaluation Report"}
          </h2>
          <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-slate-500">
            <span>
              Role: <strong>{reportData.targetRole || customRole}</strong> • Difficulty:{" "}
              <strong className="capitalize">{reportData.difficulty || "medium"}</strong>
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-[10px] font-semibold text-slate-700">
              <FiShield className="text-indigo-600" />{" "}
              {metadata.isAiEstimate ? "AI-Evaluated Estimate" : "Deterministic Rubric"} ·{" "}
              Written Text Analysis Only
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onExportPdf && (
            <Button type="button" variant="outline" size="sm" onClick={() => onExportPdf(reportData)}>
              <FiDownload className="mr-1.5" /> Export PDF
            </Button>
          )}
          {onRetake && (
            <Button type="button" variant="primary" size="sm" onClick={onRetake}>
              <FiRotateCcw className="mr-1.5" /> Retake Mock
            </Button>
          )}
          {isModal && onClose && (
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Close
            </Button>
          )}
        </div>
      </div>

      {/* Overall + 6 Criteria Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
        <div className="lg:col-span-3 rounded-2xl bg-slate-950 text-white p-5 flex flex-col justify-center text-center shadow-sm">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Overall Score
          </span>
          <p className="text-4xl font-black text-indigo-400 mt-1">
            {ev.overallScore != null ? `${ev.overallScore}%` : "—"}
          </p>
          <span className="text-[11px] font-semibold text-emerald-400 mt-1">
            {Number(ev.overallScore) >= 80
              ? "Strong Candidate"
              : Number(ev.overallScore) >= 65
              ? "Developing Proficiency"
              : "Needs Focused Practice"}
          </span>
        </div>

        <div className="lg:col-span-9 grid grid-cols-2 sm:grid-cols-3 gap-3">
          {criteriaGrid.map((c) => (
            <div
              key={c.label}
              className="rounded-2xl bg-slate-50/70 border border-slate-200/80 p-3.5"
            >
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                {c.label}
              </span>
              <p className="text-xl font-black text-slate-900 mt-1">
                {c.score != null ? `${c.score}%` : "—"}
              </p>
              <ProgressBar value={c.score || 0} color={c.color} size="sm" className="mt-2" />
            </div>
          ))}
        </div>
      </div>

      {/* Category Scores Breakdown */}
      {Object.keys(categoryScores).length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 flex flex-wrap items-center gap-3">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Category Scores:
          </span>
          {Object.entries(categoryScores).map(([cat, stats]) => (
            <Badge key={cat} tone={stats.averageScore >= 75 ? "emerald" : "indigo"} size="sm">
              <span className="capitalize">{cat.replace(/_/g, " ")}:</span>{" "}
              {stats.averageScore}% ({stats.count} Q)
            </Badge>
          ))}
        </div>
      )}

      {/* Executive Summary */}
      {ev.summary && (
        <div className="rounded-2xl bg-indigo-50/50 p-5 border border-indigo-100 text-xs md:text-sm text-slate-700 leading-relaxed space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-950 uppercase tracking-wider">
            <FiAward className="text-indigo-600" /> Executive Evaluation Summary
          </div>
          <p>{ev.summary}</p>
        </div>
      )}

      {/* Written Communication Metrics (Explicitly non-biometric) */}
      {ev.communicationMetrics && (
        <div className="rounded-2xl bg-slate-50/70 border border-slate-200 p-5 space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
              <FiMic className="text-indigo-600" /> Written Structure &amp; Clarity Metrics (No Voice Biometrics)
            </span>
            <div className="flex items-center gap-2">
              {ev.communicationMetrics.clarityScore != null && (
                <Badge tone="indigo">
                  Structure Clarity: {ev.communicationMetrics.clarityScore}%
                </Badge>
              )}
              {ev.communicationMetrics.wordCount != null && (
                <Badge tone="slate">{ev.communicationMetrics.wordCount} total words</Badge>
              )}
            </div>
          </div>

          <div className="text-xs text-slate-600">
            <span className="font-bold text-slate-800">Filler Phrases in Transcript: </span>
            {Array.isArray(ev.communicationMetrics.fillerWords) &&
            ev.communicationMetrics.fillerWords.length > 0 ? (
              <span className="inline-flex flex-wrap gap-1.5 ml-1">
                {ev.communicationMetrics.fillerWords.map((fw, fwi) => (
                  <span
                    key={fwi}
                    className="px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-semibold"
                  >
                    {fw}
                  </span>
                ))}
              </span>
            ) : (
              <span className="text-emerald-700 font-medium">
                None detected in submitted responses.
              </span>
            )}
          </div>
        </div>
      )}

      {/* Strengths / Weaknesses / Missing Concepts / Repeated Mistakes */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/30 p-5 space-y-2.5">
          <span className="text-xs font-bold text-emerald-900 uppercase tracking-wider flex items-center gap-1.5">
            <FiCheckCircle className="text-emerald-600 text-sm" /> Strongest Areas
          </span>
          <div className="space-y-2">
            {strongestAreas.length > 0 ? (
              strongestAreas.map((st, i) => (
                <div
                  key={i}
                  className="rounded-xl bg-white p-3 text-xs text-emerald-950 border border-emerald-200/70 flex items-start gap-2"
                >
                  <FiCheck className="text-emerald-600 shrink-0 mt-0.5" />
                  <span>{st}</span>
                </div>
              ))
            ) : (
              <div className="rounded-xl bg-white p-3 text-xs text-slate-500 italic">
                Complete more technical turns to surface verified strong areas.
              </div>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-amber-200/80 bg-amber-50/30 p-5 space-y-2.5">
          <span className="text-xs font-bold text-amber-900 uppercase tracking-wider flex items-center gap-1.5">
            <FiZap className="text-amber-600 text-sm" /> Weakest Areas &amp; Missing Concepts
          </span>
          <div className="space-y-2">
            {weakestAreas.map((w, i) => (
              <div
                key={i}
                className="rounded-xl bg-white p-3 text-xs text-amber-950 border border-amber-200/70 flex items-start gap-2"
              >
                <FiCornerDownRight className="text-amber-600 shrink-0 mt-0.5" />
                <span>{w}</span>
              </div>
            ))}
            {(missingConcepts.length > 0 || repeatedMistakes.length > 0) && (
              <div className="rounded-xl bg-white p-3 border border-amber-200/70 space-y-1.5">
                {missingConcepts.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="font-bold text-amber-900">Missing Concepts:</span>
                    {missingConcepts.map((mc) => (
                      <span
                        key={mc}
                        className="px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-900 font-medium"
                      >
                        {mc}
                      </span>
                    ))}
                  </div>
                )}
                {repeatedMistakes.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="font-bold text-rose-800 flex items-center gap-1">
                      <FiAlertCircle /> Repeated Gaps:
                    </span>
                    {repeatedMistakes.map((rm) => (
                      <span
                        key={rm}
                        className="px-2 py-0.5 rounded bg-rose-50 border border-rose-200 text-rose-800 font-medium"
                      >
                        {rm}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Actionable Personalized Next Steps */}
      {recommendations.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2.5">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-800 block">
            Personalized Improvement Plan
          </span>
          <ul className="space-y-1.5 text-xs text-slate-700">
            {recommendations.map((rec, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="text-indigo-600 font-bold">{idx + 1}.</span>
                <span>{rec}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Question-by-Question Diagnostic Breakdown */}
      <div className="space-y-4 pt-1">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2">
          <span className="text-xs font-bold text-slate-900 uppercase tracking-wider">
            Question-by-Question Diagnostic Review
          </span>
          <span className="text-xs text-slate-400 font-medium">
            {questions.length} Questions Evaluated
          </span>
        </div>

        <div className="space-y-4">
          {questions.map((q, idx) => {
            const review =
              reviews.find((r) => String(r.questionId) === String(q.questionId)) || reviews[idx];
            const ans =
              answers.find((a) => String(a.questionId) === String(q.questionId)) || answers[idx];

            return (
              <div
                key={q.questionId || idx}
                className="rounded-2xl border border-slate-200 bg-slate-50/60 p-5 space-y-3.5 text-xs"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Question {idx + 1} • {(q.category || "General").replace(/_/g, " ")} •{" "}
                      {q.difficulty || "medium"}
                    </span>
                    <h4 className="font-bold text-slate-900 mt-1 text-sm md:text-base leading-snug">
                      {q.question}
                    </h4>
                  </div>
                  {review?.score != null && (
                    <Badge
                      tone={
                        review.score >= 75 ? "emerald" : review.score >= 50 ? "indigo" : "amber"
                      }
                    >
                      {review.score}% Score
                    </Badge>
                  )}
                </div>

                {ans?.answer && (
                  <div className="rounded-xl bg-white p-3.5 border border-slate-200 text-slate-800">
                    <span className="font-bold block mb-1 text-[11px] uppercase tracking-wider text-slate-500">
                      Candidate Response:
                    </span>
                    <p className="italic text-xs leading-relaxed text-slate-700 whitespace-pre-line">
                      {ans.answer}
                    </p>
                  </div>
                )}

                {review && (
                  <>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {review.whatWasGood && (
                        <div className="rounded-xl bg-emerald-50/80 p-3 border border-emerald-200 text-emerald-950 space-y-0.5">
                          <span className="font-bold block text-[11px]">✓ Strengths:</span>
                          <p className="leading-relaxed">{review.whatWasGood}</p>
                        </div>
                      )}
                      {review.whatWasMissing && (
                        <div className="rounded-xl bg-amber-50/80 p-3 border border-amber-200 text-amber-950 space-y-0.5">
                          <span className="font-bold block text-[11px]">
                            △ Weaknesses &amp; Missing Concepts:
                          </span>
                          <p className="leading-relaxed">{review.whatWasMissing}</p>
                        </div>
                      )}
                    </div>

                    {review.evaluationExplanation && (
                      <p className="text-[11px] text-slate-600">{review.evaluationExplanation}</p>
                    )}

                    {(review.suggestedImprovedAnswer || review.idealAnswerOutline) && (
                      <div className="rounded-xl bg-indigo-50/70 p-3.5 border border-indigo-100 text-xs text-indigo-950 space-y-1">
                        <span className="font-bold block uppercase tracking-wider text-[10px] text-indigo-700">
                          Suggested Improved Sample Answer:
                        </span>
                        <p className="leading-relaxed">
                          {review.suggestedImprovedAnswer || review.idealAnswerOutline}
                        </p>
                      </div>
                    )}
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Recommended Next Interview + Bridges */}
      {!isModal && (
        <div className="rounded-2xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-6 flex flex-col sm:flex-row items-center justify-between gap-5 shadow-sm">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-300 flex items-center gap-1">
              <FiTarget /> Recommended Next Interview &amp; Study Bridge
            </span>
            <h4 className="text-base font-bold text-white mt-1">
              {recommendedNext
                ? `${(recommendedNext.type || "technical").replace(/_/g, " ")} (${(recommendedNext.difficulty || "medium").toUpperCase()})`
                : reportData.nextBestAction?.title || "Remediate Detected Skill Gaps"}
            </h4>
            <p className="text-xs text-slate-300 mt-1 max-w-xl leading-relaxed">
              {recommendedNext?.reason ||
                reportData.nextBestAction?.action ||
                "Strengthen weak concepts in Learning Hub and launch a targeted follow-up session."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {recommendedNext && onLaunchRecommended && (
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => onLaunchRecommended(recommendedNext)}
              >
                Start Next Interview <FiArrowRight className="ml-1" />
              </Button>
            )}
            {onNavigateLearning && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-white border-white/20 hover:bg-white/10"
                onClick={() => onNavigateLearning(weakestAreas[0] || "")}
              >
                <FiBookOpen className="mr-1.5" /> Learning Hub
              </Button>
            )}
            {onNavigatePractice && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-white border-white/20 hover:bg-white/10"
                onClick={() => onNavigatePractice(weakestAreas[0] || "")}
              >
                <FiAward className="mr-1.5" /> Practice Arena
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
