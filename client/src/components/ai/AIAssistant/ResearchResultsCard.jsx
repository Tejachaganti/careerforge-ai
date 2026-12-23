import { FiExternalLink, FiBriefcase, FiGlobe, FiAlertCircle, FiCalendar } from "react-icons/fi";

export default function ResearchResultsCard({ research, jobsData }) {
  // Can receive research object (web search / company research) or jobsData (job_search results)
  const isJobSearch = Boolean(jobsData?.jobs && Array.isArray(jobsData.jobs) && jobsData.jobs.length > 0);
  const isWebSearch = Boolean(research?.results && Array.isArray(research.results) && research.results.length > 0);
  const isUnavailable = Boolean(research && research.available === false);

  if (!isJobSearch && !isWebSearch && !isUnavailable) {
    return null;
  }

  return (
    <div className="space-y-3 pt-2">
      {/* If research provider is unavailable, render honest status card */}
      {isUnavailable && (
        <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200 text-xs text-amber-800 space-y-1">
          <div className="flex items-center gap-1.5 font-bold">
            <FiAlertCircle className="text-amber-600 shrink-0 text-sm" />
            <span>Live Web Research Status</span>
          </div>
          <p className="text-[11px] text-amber-700 leading-relaxed">
            {research.message || "External web search provider is currently not configured in environment (TAVILY_API_KEY or SERPAPI_API_KEY). Structured Adzuna job search remains fully operational."}
          </p>
        </div>
      )}

      {/* Verified Web Research Section */}
      {isWebSearch && (
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <div className="flex items-center gap-2">
              <div className="h-7 w-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center text-sm font-bold">
                <FiGlobe />
              </div>
              <div>
                <h4 className="text-xs font-black text-slate-900">
                  Verified Web Research
                </h4>
                <p className="text-[10px] text-slate-400">
                  {research.provider && research.provider !== "none" ? `${research.provider.toUpperCase()} Search · ` : ""}
                  {research.results.length} live citations
                </p>
              </div>
            </div>

            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
              Live Sources
            </span>
          </div>

          <div className="space-y-2.5 divide-y divide-slate-100">
            {research.results.map((item, idx) => (
              <div key={item.url || idx} className="pt-2.5 first:pt-0 space-y-1.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-0.5 min-w-0">
                    <h5 className="text-xs font-bold text-slate-900 leading-snug">
                      {item.title}
                    </h5>
                    <div className="flex items-center gap-2 text-[10px] text-slate-400">
                      {item.source && (
                        <span className="font-semibold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded">
                          {item.source}
                        </span>
                      )}
                      {item.publishedAt && (
                        <span className="flex items-center gap-1">
                          <FiCalendar className="text-[9px]" /> {item.publishedAt}
                        </span>
                      )}
                    </div>
                  </div>

                  {item.url && (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[10px] font-bold text-indigo-600 hover:text-indigo-800 bg-indigo-50/60 hover:bg-indigo-100/70 px-2 py-1 rounded-md transition-colors shrink-0"
                      title="Open source page"
                    >
                      <span>Open Source</span>
                      <FiExternalLink className="text-[9px]" />
                    </a>
                  )}
                </div>

                {(item.snippet || item.content) && (
                  <p className="text-[11px] text-slate-600 line-clamp-2 leading-relaxed">
                    {item.snippet || item.content}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Adzuna Job Search Section */}
      {isJobSearch && (
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <div className="flex items-center gap-2">
              <div className="h-7 w-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center text-sm font-bold">
                <FiBriefcase />
              </div>
              <div>
                <h4 className="text-xs font-black text-slate-900">
                  Live Market Opportunities
                </h4>
                <p className="text-[10px] text-slate-400">
                  Adzuna Live Feed · {jobsData.count || jobsData.jobs.length} roles found
                </p>
              </div>
            </div>

            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              Adzuna Verified
            </span>
          </div>

          <div className="space-y-2.5 divide-y divide-slate-100">
            {jobsData.jobs.map((job, idx) => (
              <div key={job.id || idx} className="pt-2 first:pt-0 space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h5 className="text-xs font-extrabold text-slate-900 leading-snug">{job.title}</h5>
                    <p className="text-[11px] font-medium text-slate-500">
                      {job.company} · <span className="text-slate-400">{job.location}</span>
                    </p>
                  </div>

                  {job.redirectUrl && (
                    <a
                      href={job.redirectUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 hover:text-indigo-800 bg-indigo-50/60 hover:bg-indigo-100/70 px-2 py-1 rounded-lg transition-colors shrink-0"
                      title="Open job listing"
                    >
                      <span>View Role</span>
                      <FiExternalLink className="text-[10px]" />
                    </a>
                  )}
                </div>

                {job.descriptionSnippet && (
                  <p className="text-[11px] text-slate-600 line-clamp-2 leading-relaxed">
                    {job.descriptionSnippet}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
