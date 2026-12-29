import { useState } from "react";
import { FiCheckCircle, FiCode, FiHelpCircle, FiZap, FiArrowRight, FiX } from "react-icons/fi";
import learningHubService from "../../services/learningHub.service";
import { Badge, Button } from "../ui/DesignSystem";

const ACTIVITY_TYPES = [
  { id: "quiz", label: "Knowledge Check Quiz" },
  { id: "coding", label: "Coding Exercise" },
  { id: "debugging", label: "Debugging Challenge" },
  { id: "scenario", label: "Real-World Scenario" },
  { id: "interview", label: "Interview Drill" },
  { id: "mini_project", label: "Mini-Project Task" },
];

export default function LearningActivityPanel({
  sessionId = null,
  topic = "",
  level = "beginner",
  initialActivity = null,
  externalLoading = false,
  onCompleted,
  onPracticeBridge,
  onClose,
}) {
  const [activityType, setActivityType] = useState(initialActivity?.activityType || "quiz");
  const [activity, setActivity] = useState(initialActivity);
  const [answers, setAnswers] = useState({});
  const [responseText, setResponseText] = useState(initialActivity?.starterCode || "");
  const [evaluation, setEvaluation] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const isBusy = loading || externalLoading;

  const handleGenerate = async (requestedType = activityType) => {
    if (!topic?.trim()) {
      setError("Enter a topic first before generating an activity.");
      return;
    }
    setLoading(true);
    setError("");
    setEvaluation(null);
    setAnswers({});
    try {
      const data = await learningHubService.generateActivity({
        sessionId,
        activityType: requestedType,
        topic,
        level,
      });
      setActivity(data);
      setResponseText(data?.starterCode || "");
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Unable to generate activity.");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (!activity) return;
    setLoading(true);
    setError("");
    try {
      const payload =
        activity.activityType === "quiz"
          ? {
              sessionId,
              activityType: "quiz",
              topic,
              answers: (activity.questions || []).map((_, idx) => ({
                selectedOption: answers[idx] || "",
              })),
            }
          : {
              sessionId,
              activityType: activity.activityType,
              topic,
              responseText,
            };

      const res = await learningHubService.submitActivity(payload);
      setEvaluation(res);
      onCompleted?.(res);
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Submission failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-2xl border border-violet-500/30 bg-[#10141f] p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-500/20 text-violet-300">
            <FiZap />
          </span>
          <div>
            <h4 className="text-sm font-black text-slate-100">
              Learn by Doing — {topic || "Interactive Activity"}
            </h4>
            <p className="text-[11px] text-slate-400">
              Verify understanding through graded checkpoints rather than passive reading.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {onPracticeBridge && topic && (
            <Button
              variant="outline"
              size="xs"
              className="!border-slate-700 !text-slate-200 hover:!bg-slate-800"
              onClick={() => onPracticeBridge(topic)}
            >
              Adaptive Practice <FiArrowRight className="ml-1" />
            </Button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close activity panel"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
            >
              <FiX />
            </button>
          )}
        </div>
      </div>

      {/* Activity Mode Picker */}
      <div className="flex flex-wrap gap-1.5">
        {ACTIVITY_TYPES.map((t) => (
          <button
            key={t.id}
            type="button"
            disabled={loading}
            onClick={() => {
              setActivityType(t.id);
              handleGenerate(t.id);
            }}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
              activityType === t.id
                ? "bg-violet-600 border-violet-500 text-white"
                : "bg-[#141923] border-slate-700 text-slate-300 hover:border-slate-500"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-950/50 p-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      {!activity && !isBusy && (
        <div className="text-center py-6 space-y-3">
          <p className="text-xs text-slate-400">
            Select an activity type above or generate a checkpoint for <strong>{topic || "this topic"}</strong>.
          </p>
          <Button variant="primary" size="sm" onClick={() => handleGenerate(activityType)}>
            Generate {ACTIVITY_TYPES.find((a) => a.id === activityType)?.label || "Activity"}
          </Button>
        </div>
      )}

      {isBusy && (
        <div className="py-6 text-center text-xs text-slate-400">
          Preparing exercise & evaluation rubric...
        </div>
      )}

      {activity && !loading && activity.activityType === "quiz" && (
        <div className="space-y-4">
          {(activity.questions || []).map((q, qIdx) => {
            const evalItem = evaluation?.results?.find((r) => r.questionIndex === qIdx);
            return (
              <div key={qIdx} className="rounded-xl border border-slate-800 bg-[#141923] p-4 space-y-2.5">
                <p className="text-xs sm:text-sm font-bold text-slate-100">
                  {qIdx + 1}. {q.question}
                </p>
                <div className="space-y-1.5">
                  {(q.options || []).map((opt, oIdx) => {
                    const checked = answers[qIdx] === opt;
                    const isRight = evalItem && opt === evalItem.correctAnswer;
                    const isWrong = evalItem && checked && !evalItem.correct;
                    return (
                      <label
                        key={oIdx}
                        className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 text-xs cursor-pointer transition ${
                          isRight
                            ? "border-emerald-500/60 bg-emerald-950/40 text-emerald-100"
                            : isWrong
                            ? "border-rose-500/60 bg-rose-950/40 text-rose-100"
                            : checked
                            ? "border-violet-400 bg-violet-500/15 text-slate-100"
                            : "border-slate-800 bg-[#0e1118] text-slate-300 hover:border-slate-600"
                        }`}
                      >
                        <input
                          type="radio"
                          name={`hub-quiz-${qIdx}`}
                          checked={checked}
                          disabled={Boolean(evaluation)}
                          onChange={() => setAnswers((prev) => ({ ...prev, [qIdx]: opt }))}
                          className="accent-violet-500"
                        />
                        <span>{opt}</span>
                      </label>
                    );
                  })}
                </div>
                {evalItem && (
                  <div className="text-[11px] text-slate-300 bg-[#0e1118] p-2.5 rounded-lg border border-slate-800">
                    <strong className={evalItem.correct ? "text-emerald-300" : "text-rose-300"}>
                      {evalItem.correct ? "Correct ✓" : `Incorrect ✗ (Answer: ${evalItem.correctAnswer})`}
                    </strong>{" "}
                    — {evalItem.explanation}
                  </div>
                )}
              </div>
            );
          })}

          {!evaluation && (
            <Button
              variant="primary"
              size="sm"
              disabled={Object.keys(answers).length === 0 || loading}
              onClick={handleSubmit}
            >
              Submit Knowledge Check
            </Button>
          )}
        </div>
      )}

      {activity && !loading && activity.activityType !== "quiz" && (
        <div className="space-y-3 rounded-xl border border-slate-800 bg-[#141923] p-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h5 className="text-sm font-bold text-slate-100 flex items-center gap-1.5">
              <FiCode className="text-violet-300" /> {activity.title}
            </h5>
            <Badge tone="indigo" size="xs">
              {activity.activityType.replace("_", " ")}
            </Badge>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-wrap">
            {activity.prompt}
          </p>
          {Array.isArray(activity.hints) && activity.hints.length > 0 && (
            <div className="text-[11px] text-amber-200 bg-amber-950/30 border border-amber-500/30 rounded-lg p-2.5 flex items-start gap-2">
              <FiHelpCircle className="shrink-0 mt-0.5" />
              <span>Hint: {activity.hints[0]}</span>
            </div>
          )}
          <textarea
            rows={6}
            value={responseText}
            onChange={(e) => setResponseText(e.target.value)}
            placeholder="Write your code, debugging fix, or structured solution..."
            className="w-full rounded-xl border border-slate-700 bg-[#0b0e14] p-3 text-xs font-mono text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-500"
          />
          <Button variant="primary" size="sm" disabled={loading} onClick={handleSubmit}>
            Evaluate Submission
          </Button>
        </div>
      )}

      {evaluation && (
        <div
          className={`rounded-xl border p-4 space-y-2 text-xs ${
            evaluation.demonstrated
              ? "border-emerald-500/40 bg-emerald-950/40 text-emerald-100"
              : "border-amber-500/40 bg-amber-950/40 text-amber-100"
          }`}
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="font-black uppercase tracking-wider flex items-center gap-1.5">
              <FiCheckCircle /> Score: {evaluation.score}% ·{" "}
              {evaluation.demonstrated ? "Knowledge Demonstrated" : "Revision Recommended"}
            </span>
            <Button
              variant="outline"
              size="xs"
              className="!border-slate-600 !text-slate-100 hover:!bg-slate-800"
              onClick={() => handleGenerate(activityType)}
            >
              Try Another Question
            </Button>
          </div>
          <p>{evaluation.feedback}</p>
          {Array.isArray(evaluation.improvements) && evaluation.improvements.length > 0 && (
            <ul className="list-disc pl-4 space-y-0.5 text-[11px]">
              {evaluation.improvements.map((imp, idx) => (
                <li key={idx}>{imp}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
