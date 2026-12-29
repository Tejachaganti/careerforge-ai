import { useState, useEffect, useCallback, useMemo } from "react";
import { FiBookmark, FiSend, FiVideo, FiAlertTriangle, FiAward } from "react-icons/fi";
import learningService from "../../services/learning.service";
import learningHubService from "../../services/learningHub.service";
import { validateYouTubeUrl, buildVideoQuiz, evaluateVideoQuiz } from "../../services/youtubeTutor";
import { Badge, Button } from "../ui/DesignSystem";

export default function YouTubeLearningPanel({ initialUrl = "", defaultTopic = "General", onSavedToLibrary }) {
  const [urlInput, setUrlInput] = useState(initialUrl);
  const [topicInput, setTopicInput] = useState(defaultTopic);
  const [savedVideos, setSavedVideos] = useState([]);
  const [activeVideo, setActiveVideo] = useState(null);
  const [questionText, setQuestionText] = useState("");
  const [qaHistory, setQaHistory] = useState([]);
  const [showQuiz, setShowQuiz] = useState(false);
  const [quizAnswers, setQuizAnswers] = useState({});
  const [quizEvaluation, setQuizEvaluation] = useState(null);
  const [loading, setLoading] = useState(false);
  const [qaLoading, setQaLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [savedConfirm, setSavedConfirm] = useState(false);

  const videoQuizQuestions = useMemo(() => {
    if (!activeVideo) return [];
    return buildVideoQuiz(activeVideo, { language: "en" });
  }, [activeVideo]);

  const loadVideos = useCallback(async () => {
    try {
      const list = await learningService.getUserContent();
      setSavedVideos(Array.isArray(list) ? list : []);
    } catch {
      // Optional load
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      loadVideos();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadVideos]);

  const handleIngest = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setSavedConfirm(false);

    const validation = validateYouTubeUrl(urlInput);
    if (!validation.isValid) {
      setErrorMsg(validation.error || "Please enter a valid YouTube URL.");
      return;
    }

    setLoading(true);
    try {
      const content = await learningService.addYouTubeContent({
        skill: topicInput.trim() || "General",
        sourceUrl: urlInput.trim(),
      });
      setActiveVideo(content);
      setQaHistory([]);
      setShowQuiz(false);
      setQuizAnswers({});
      setQuizEvaluation(null);
      await loadVideos();
    } catch (err) {
      setErrorMsg(
        err?.response?.data?.message ||
          err?.message ||
          "Transcript is unavailable or this video is unsupported."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleAskVideo = async (e) => {
    e.preventDefault();
    if (!activeVideo || !questionText.trim() || qaLoading) return;
    const q = questionText.trim();
    setQuestionText("");
    setQaLoading(true);
    setErrorMsg("");

    try {
      const res = await learningService.askContentQuestion({
        contentId: activeVideo._id || activeVideo.contentId,
        question: q,
        conversationHistory: qaHistory.slice(-6),
      });
      setQaHistory((prev) => [
        ...prev,
        { role: "user", content: q },
        { role: "assistant", content: res?.answer || "No grounded answer returned." },
      ]);
    } catch (err) {
      setErrorMsg(err?.response?.data?.message || "Could not answer from video transcript.");
    } finally {
      setQaLoading(false);
    }
  };

  const handleSaveToDigitalLibrary = async () => {
    if (!activeVideo) return;
    const concepts = Array.isArray(activeVideo.structuredSummary?.concepts)
      ? activeVideo.structuredSummary.concepts.join("\n- ")
      : "";
    const contentText = [
      activeVideo.summary || activeVideo.structuredSummary?.overview || "",
      concepts ? `\nKey Concepts:\n- ${concepts}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    try {
      await learningHubService.saveToLibrary({
        type: "youtube",
        title: activeVideo.title || "YouTube Video Study Notes",
        topic: activeVideo.skill || topicInput || "youtube",
        summary: activeVideo.structuredSummary?.overview || activeVideo.summary || "",
        content: contentText,
        externalUrl: activeVideo.sourceUrl || urlInput,
        provider: "YouTube",
        sourceKind: "youtube_transcript",
        linkedContentId: String(activeVideo._id || activeVideo.contentId || ""),
      });
      setSavedConfirm(true);
      onSavedToLibrary?.();
    } catch (err) {
      setErrorMsg(err?.response?.data?.message || "Could not save video notes to library.");
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-800 bg-[#0e1118] p-5 space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-500/20 text-rose-300 border border-rose-500/30">
              <FiVideo />
            </span>
            <div>
              <h3 className="text-sm font-black text-slate-100">YouTube Learning Agent</h3>
              <p className="text-xs text-slate-400">
                Extract available transcripts, generate grounded study notes, ask follow-up questions, and save to Digital Library.
              </p>
            </div>
          </div>
          <Badge tone="indigo" size="xs">
            Transcript-Grounded Only
          </Badge>
        </div>

        <form onSubmit={handleIngest} className="grid grid-cols-1 md:grid-cols-[1fr_180px_auto] gap-2.5">
          <input
            type="url"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="Paste YouTube URL (https://www.youtube.com/watch?v=...)"
            className="rounded-xl border border-slate-700 bg-[#141923] px-3.5 py-2.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500"
          />
          <input
            type="text"
            value={topicInput}
            onChange={(e) => setTopicInput(e.target.value)}
            placeholder="Topic (e.g. System Design)"
            className="rounded-xl border border-slate-700 bg-[#141923] px-3 py-2.5 text-xs text-slate-100 placeholder-slate-500"
          />
          <Button variant="primary" size="sm" type="submit" disabled={loading}>
            {loading ? "Extracting..." : "Analyze Video"}
          </Button>
        </form>

        {errorMsg && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/50 p-3 text-xs text-rose-200 flex items-center gap-2">
            <FiAlertTriangle className="shrink-0 text-rose-300" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>

      {activeVideo && (
        <div className="rounded-2xl border border-slate-800 bg-[#0e1118] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-violet-300">
                Grounded Video Study Notes · {activeVideo.skill}
              </span>
              <h4 className="text-base font-black text-slate-100 mt-0.5">
                {activeVideo.title || "YouTube Study Material"}
              </h4>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {videoQuizQuestions.length > 0 && (
                <Button
                  variant="outline"
                  size="xs"
                  className="!border-violet-500/40 !text-violet-200 hover:!bg-violet-950/60"
                  onClick={() => setShowQuiz((prev) => !prev)}
                >
                  <FiAward className="mr-1" /> {showQuiz ? "Hide Quiz" : `Video Quiz (${videoQuizQuestions.length})`}
                </Button>
              )}
              <Button variant="secondary" size="xs" onClick={handleSaveToDigitalLibrary}>
                <FiBookmark className="mr-1" /> {savedConfirm ? "Saved to Library ✓" : "Save to Library"}
              </Button>
            </div>
          </div>

          {showQuiz && videoQuizQuestions.length > 0 && (
            <div className="rounded-xl border border-violet-500/30 bg-[#141923] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h5 className="text-xs font-black text-violet-200">
                  Transcript-Grounded Video Quiz
                </h5>
                {quizEvaluation && (
                  <Badge tone={quizEvaluation.scorePercent >= 75 ? "emerald" : "amber"} size="xs">
                    Score: {quizEvaluation.scorePercent}% ({quizEvaluation.correctCount}/{quizEvaluation.totalQuestions})
                  </Badge>
                )}
              </div>
              {videoQuizQuestions.map((q, qIdx) => {
                const res = quizEvaluation?.results?.[qIdx];
                return (
                  <div key={qIdx} className="rounded-lg border border-slate-800 bg-[#0e1118] p-3 space-y-2">
                    <p className="text-xs font-bold text-slate-100">
                      {qIdx + 1}. {q.question}
                    </p>
                    <div className="space-y-1">
                      {(q.options || []).map((opt, optIdx) => (
                        <label
                          key={optIdx}
                          className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer"
                        >
                          <input
                            type="radio"
                            name={`yt-quiz-${qIdx}`}
                            checked={quizAnswers[qIdx] === optIdx}
                            disabled={Boolean(quizEvaluation)}
                            onChange={() => setQuizAnswers((p) => ({ ...p, [qIdx]: optIdx }))}
                          />
                          <span>{opt}</span>
                        </label>
                      ))}
                    </div>
                    {res && (
                      <p className={`text-[11px] font-semibold ${res.isCorrect ? "text-emerald-300" : "text-rose-300"}`}>
                        {res.isCorrect ? "Correct — " : "Needs review — "}
                        {res.explanation || q.explanation}
                      </p>
                    )}
                  </div>
                );
              })}
              <div className="flex justify-end gap-2">
                {quizEvaluation ? (
                  <Button
                    variant="outline"
                    size="xs"
                    className="!border-slate-700 !text-slate-200"
                    onClick={() => {
                      setQuizAnswers({});
                      setQuizEvaluation(null);
                    }}
                  >
                    Retake Video Quiz
                  </Button>
                ) : (
                  <Button
                    variant="primary"
                    size="xs"
                    disabled={Object.keys(quizAnswers).length < videoQuizQuestions.length}
                    onClick={() => setQuizEvaluation(evaluateVideoQuiz(videoQuizQuestions, quizAnswers))}
                  >
                    Grade Video Quiz
                  </Button>
                )}
              </div>
            </div>
          )}

          <p className="text-xs text-slate-200 leading-relaxed whitespace-pre-wrap">
            {activeVideo.structuredSummary?.overview || activeVideo.summary || "Transcript extracted cleanly."}
          </p>

          {Array.isArray(activeVideo.structuredSummary?.concepts) &&
            activeVideo.structuredSummary.concepts.length > 0 && (
              <div className="space-y-1.5">
                <h5 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Extracted Concepts
                </h5>
                <ul className="list-disc pl-5 text-xs text-slate-300 space-y-1">
                  {activeVideo.structuredSummary.concepts.map((c, idx) => (
                    <li key={idx}>{c}</li>
                  ))}
                </ul>
              </div>
            )}

          {/* Grounded Q&A */}
          <div className="pt-3 border-t border-slate-800 space-y-3">
            <h5 className="text-xs font-bold text-slate-200">Ask About This Video</h5>
            {qaHistory.map((m, idx) => (
              <div
                key={idx}
                className={`rounded-xl p-3 text-xs ${
                  m.role === "user"
                    ? "bg-violet-600/20 border border-violet-500/30 text-violet-100 ml-8"
                    : "bg-[#141923] border border-slate-800 text-slate-200 mr-8"
                }`}
              >
                {m.content}
              </div>
            ))}
            <form onSubmit={handleAskVideo} className="flex gap-2">
              <input
                type="text"
                value={questionText}
                onChange={(e) => setQuestionText(e.target.value)}
                placeholder="Ask a question grounded in the transcript..."
                className="flex-1 rounded-xl border border-slate-700 bg-[#141923] px-3 py-2 text-xs text-slate-100"
              />
              <Button variant="primary" size="xs" type="submit" disabled={qaLoading}>
                <FiSend className="mr-1" /> Ask
              </Button>
            </form>
          </div>
        </div>
      )}

      {savedVideos.length > 0 && !activeVideo && (
        <div className="rounded-2xl border border-slate-800 bg-[#0e1118] p-4 space-y-2.5">
          <h4 className="text-xs font-black uppercase tracking-wider text-slate-300">
            Previously Processed Videos
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {savedVideos.slice(0, 6).map((v) => (
              <button
                key={v._id}
                type="button"
                onClick={async () => {
                  const full = await learningService.getContent(v._id).catch(() => v);
                  setActiveVideo(full || v);
                  setQaHistory([]);
                }}
                className="text-left rounded-xl border border-slate-800 bg-[#141923] hover:border-slate-600 p-3 cursor-pointer"
              >
                <span className="text-xs font-bold text-slate-100 block truncate">
                  {v.title || v.sourceUrl}
                </span>
                <span className="text-[11px] text-slate-400">
                  {v.skill} · {v.processingStatus}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
