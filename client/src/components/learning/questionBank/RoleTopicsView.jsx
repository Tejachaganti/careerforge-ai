import { useState, useMemo } from "react";
import {
  FiArrowLeft,
  FiSearch,
  FiChevronRight,
  FiBookOpen,
  FiLayers,
  FiAlertCircle,
  FiZap,
} from "react-icons/fi";
import RoleIcon from "./RoleIcon";

export default function RoleTopicsView({ role, onSelectTopic, onBack }) {
  const [topicSearch, setTopicSearch] = useState("");

  const topics = useMemo(() => role.topics || [], [role.topics]);

  // Compute real question count derived strictly from actual data
  const totalQuestions = useMemo(() => {
    return topics.reduce((acc, t) => acc + (t.questions?.length || 0), 0);
  }, [topics]);

  const filteredTopics = useMemo(() => {
    if (!topicSearch.trim()) return topics;
    const q = topicSearch.trim().toLowerCase();
    return topics.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        (t.description && t.description.toLowerCase().includes(q))
    );
  }, [topics, topicSearch]);

  return (
    <div className="space-y-6 text-slate-900">
      {/* Breadcrumb & Back Button */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div className="flex items-center gap-2 text-xs md:text-sm text-slate-500 font-medium">
          <button
            type="button"
            onClick={onBack}
            className="hover:text-indigo-600 transition-colors"
          >
            Question Bank
          </button>
          <span>/</span>
          <span className="text-slate-900 font-bold">{role.title}</span>
        </div>

        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs md:text-sm font-semibold rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 transition-colors shadow-2xs"
        >
          <FiArrowLeft className="w-4 h-4 text-slate-500" /> Back to Question Bank
        </button>
      </div>

      {/* Role Hero Card */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 md:p-8 shadow-xs relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-start gap-4 md:gap-5">
          {/* Icon */}
          <div className="w-12 h-12 md:w-14 md:h-14 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center flex-shrink-0 text-indigo-600">
            <RoleIcon name={role.icon} className="w-6 h-6 md:w-7 md:h-7 text-indigo-600" />
          </div>

          {/* Details */}
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="px-2.5 py-0.5 text-xs font-bold rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                {role.category}
              </span>
              {role.isAiGenerated && (
                <span className="px-2.5 py-0.5 text-xs font-bold rounded-full bg-purple-100 text-purple-700 border border-purple-200 flex items-center gap-1">
                  <FiZap className="w-3 h-3 text-purple-600" /> AI-Generated
                </span>
              )}
            </div>

            <h1 className="text-xl md:text-2xl font-black text-slate-900 mb-2">
              {role.title}
            </h1>

            <p className="text-sm text-slate-600 leading-relaxed max-w-3xl mb-4">
              {role.description}
            </p>

            {/* Minimal Real Counts */}
            <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-600">
              <span className="flex items-center gap-1.5 bg-slate-100 px-3 py-1.5 rounded-lg border border-slate-200/80">
                <FiLayers className="w-3.5 h-3.5 text-indigo-600" />
                {topics.length} {topics.length === 1 ? "Topic" : "Topics"}
              </span>
              <span className="flex items-center gap-1.5 bg-slate-100 px-3 py-1.5 rounded-lg border border-slate-200/80">
                <FiBookOpen className="w-3.5 h-3.5 text-emerald-600" />
                {totalQuestions} Verified {totalQuestions === 1 ? "Question" : "Questions"}
              </span>
            </div>
          </div>
        </div>

        {/* Fallback Notice if AI generation fell back */}
        {role.fallbackNotice && (
          <div className="mt-5 p-4 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-xs text-amber-900">
            <FiAlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
            <span className="font-medium leading-relaxed">{role.fallbackNotice}</span>
          </div>
        )}
      </div>

      {/* Search and Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Available Topics
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Select a topic to explore detailed questions, model answers, and practice modes.
          </p>
        </div>

        {/* Search Input for Topics */}
        {topics.length > 3 && (
          <div className="relative w-full sm:w-64">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
            <input
              type="text"
              value={topicSearch}
              onChange={(e) => setTopicSearch(e.target.value)}
              placeholder="Search topics..."
              className="w-full pl-8 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
          </div>
        )}
      </div>

      {/* Topic Card Grid */}
      {filteredTopics.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredTopics.map((topic) => {
            const qCount = topic.questions?.length || 0;
            return (
              <div
                key={topic.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelectTopic(topic)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelectTopic(topic);
                  }
                }}
                className="group p-5 md:p-6 bg-white hover:border-indigo-300 hover:shadow-md border border-slate-200/80 rounded-2xl transition-all duration-200 text-left flex flex-col justify-between cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-500/50 shadow-2xs"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <h3 className="font-bold text-slate-900 group-hover:text-indigo-600 transition-colors text-base">
                      {topic.title}
                    </h3>
                    <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-slate-100 text-slate-700 border border-slate-200 group-hover:bg-indigo-50 group-hover:text-indigo-700 group-hover:border-indigo-200 transition-colors whitespace-nowrap">
                      {qCount} {qCount === 1 ? "Question" : "Questions"}
                    </span>
                  </div>

                  <p className="text-xs md:text-sm text-slate-600 line-clamp-2 leading-relaxed">
                    {topic.description}
                  </p>
                </div>

                <div className="pt-4 mt-3 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-slate-500 group-hover:text-indigo-600 transition-colors">
                  <span>Start Preparing</span>
                  <FiChevronRight className="w-4 h-4 transform group-hover:translate-x-1 transition-transform text-slate-400 group-hover:text-indigo-600" />
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="text-center py-10 px-4 bg-white border border-slate-200 rounded-2xl text-xs text-slate-500">
          No topics matched "{topicSearch}".
        </div>
      )}
    </div>
  );
}

