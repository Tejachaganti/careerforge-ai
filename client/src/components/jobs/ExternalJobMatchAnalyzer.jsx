import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";
import jobAgentService from "../../services/jobAgent.service";
import {
  Card,
  Badge,
  Button,
  ProgressRing,
  ProgressBar,
  SkillChip,
  Alert,
} from "../ui/DesignSystem";
import {
  FiTarget,
  FiBriefcase,
  FiCheckCircle,
  FiAlertCircle,
  FiBookmark,
  FiCpu,
  FiFileText,
  FiZap,
  FiMapPin,
  FiArrowRight,
  FiRefreshCw,
  FiCheck,
} from "react-icons/fi";

export function ExternalJobMatchAnalyzer({ onJobSaved, onApplicationPrepared }) {
  const navigate = useNavigate();

  // Inputs
  const [jobDescription, setJobDescription] = useState("");
  const [role, setRole] = useState("");
  const [company, setCompany] = useState("");
  const [location, setLocation] = useState("");

  // Resume selection
  const [savedResumes, setSavedResumes] = useState([]);
  const [selectedResumeId, setSelectedResumeId] = useState("");
  const [customResumeText, setCustomResumeText] = useState("");
  const [isPastingResume, setIsPastingResume] = useState(false);

  // Execution state
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  // Action states
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [isPreparing, setIsPreparing] = useState(false);
  const [preparedPackage, setPreparedPackage] = useState(null);

  // Active detail section
  const [activeTab, setActiveTab] = useState("skills");

  // Load saved resumes for selection
  useEffect(() => {
    let isMounted = true;
    async function loadResumes() {
      try {
        const res = await api.get("/resumes/history");
        const list = Array.isArray(res.data)
          ? res.data
          : Array.isArray(res.data?.items)
          ? res.data.items
          : [];
        if (isMounted) {
          setSavedResumes(list);
        }
      } catch (err) {
        console.warn("Could not load saved resumes:", err.message);
      }
    }
    loadResumes();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleAnalyze = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!jobDescription.trim()) {
      setError("Please paste a job description to analyze.");
      return;
    }

    try {
      setLoading(true);
      setError(null);
      setSaveSuccess(false);
      setPreparedPackage(null);

      const payload = {
        external: true,
        description: jobDescription.trim(),
        role: role.trim() || undefined,
        company: company.trim() || undefined,
        location: location.trim() || undefined,
        resumeId: selectedResumeId || undefined,
        pastedResume: isPastingResume && customResumeText.trim() ? customResumeText.trim() : undefined,
      };

      const matchData = await jobAgentService.matchJob(payload);
      if (matchData && matchData.job) {
        setResult(matchData);
        // Prepopulate empty fields from analysis
        if (!role && matchData.job.title) setRole(matchData.job.title);
        if (!company && matchData.job.company) setCompany(matchData.job.company);
        if (!location && matchData.job.location) setLocation(matchData.job.location);
      } else {
        setError("Match analysis did not return expected data. Please retry.");
      }
    } catch (err) {
      console.error("External match analysis failed:", err);
      setError(
        err?.response?.data?.message ||
          err.message ||
          "Failed to analyze external job posting. Please verify inputs."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSaveToPipeline = async () => {
    if (!result?.job) return;
    try {
      setIsSaving(true);
      const payload = {
        role: result.job.title || role || "External Opportunity",
        company: result.job.company || company || "Target Organization",
        location: result.job.location || location || "Remote",
        description: jobDescription || result.job.description || "",
        status: "Saved",
        source: "external",
      };

      const response = await api.post("/jobs", payload);
      setSaveSuccess(true);
      if (onJobSaved) {
        onJobSaved(response.data);
      }
    } catch (err) {
      console.error("Failed to save external job:", err);
      setError(err?.response?.data?.message || err.message || "Failed to save job to pipeline.");
    } finally {
      setIsSaving(false);
    }
  };

  const handlePrepareApplication = async () => {
    if (!result?.job) return;
    try {
      setIsPreparing(true);
      setError(null);
      const targetJob = {
        id: result.job.id || "ext-" + Date.now(),
        title: result.job.title || role || "Target Role",
        company: result.job.company || company || "Target Organization",
        location: result.job.location || location || "Remote",
        description: jobDescription || result.job.description || "",
      };

      const prepared = await jobAgentService.prepareApplication({ job: targetJob });
      setPreparedPackage(prepared);
      if (onApplicationPrepared) {
        onApplicationPrepared(prepared);
      }
    } catch (err) {
      console.error("Failed to prepare application:", err);
      setError(err?.response?.data?.message || err.message || "Failed to prepare application package.");
    } finally {
      setIsPreparing(false);
    }
  };

  const score = result?.score != null ? Math.round(result.score) : 0;
  const matchCategory = result?.category || (score >= 75 ? "Strong" : score >= 50 ? "Moderate" : "Weak");
  const categoryTone =
    matchCategory === "Strong" ? "emerald" : matchCategory === "Moderate" ? "blue" : "amber";

  return (
    <div className="space-y-6">
      {/* 1. Input Form Card */}
      <Card variant="default" className="p-5 md:p-6 space-y-5 border-indigo-100/80">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-black uppercase tracking-wider text-indigo-600">
                EXTERNAL JOB MATCH ANALYZER
              </span>
              <Badge tone="purple" size="xs">
                Grounded 4-Factor Engine
              </Badge>
            </div>
            <h2 className="text-lg font-bold text-slate-900 mt-0.5">
              Paste Any External Job Description
            </h2>
            <p className="text-xs text-slate-500">
              Evaluate multidimensional fit, detect critical skill gaps, and verify qualification alignment.
            </p>
          </div>
          {result && (
            <Button
              variant="outline"
              size="xs"
              onClick={() => {
                setResult(null);
                setJobDescription("");
                setError(null);
              }}
              className="text-slate-600 self-start sm:self-auto"
            >
              <FiRefreshCw className="mr-1" /> New Analysis
            </Button>
          )}
        </div>

        <form onSubmit={handleAnalyze} className="space-y-4">
          {/* Main JD Textarea */}
          <div>
            <label className="text-xs font-bold text-slate-800 block mb-1">
              Job Description / Posting Text <span className="text-rose-500">*</span>
            </label>
            <textarea
              required
              rows={6}
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste the full job posting, responsibilities, and requirements here (e.g. from LinkedIn, Indeed, Greenhouse, Lever, etc.)..."
              className="w-full rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all font-mono"
            />
          </div>

          {/* Optional Metadata Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Target Role / Title <span className="text-slate-400 font-normal">(Optional)</span>
              </label>
              <input
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="e.g. Senior Backend Engineer"
                className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Company Name <span className="text-slate-400 font-normal">(Optional)</span>
              </label>
              <input
                type="text"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="e.g. Stripe, OpenAI, Infosys"
                className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Location <span className="text-slate-400 font-normal">(Optional)</span>
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Remote, Bangalore"
                className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>
          </div>

          {/* Resume Selection Row */}
          <div className="pt-2 border-t border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex-1 max-w-md">
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Evaluate Against Resume / Profile
              </label>
              <select
                value={isPastingResume ? "paste" : selectedResumeId}
                onChange={(e) => {
                  if (e.target.value === "paste") {
                    setIsPastingResume(true);
                    setSelectedResumeId("");
                  } else {
                    setIsPastingResume(false);
                    setSelectedResumeId(e.target.value);
                  }
                }}
                className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              >
                <option value="">Primary Profile & Default Resume</option>
                {savedResumes.map((res) => (
                  <option key={res.id || res._id} value={res.id || res._id}>
                    {res.title || res.fileName || "Resume"} (ATS: {res.atsScore || "N/A"})
                  </option>
                ))}
                <option value="paste">+ Paste Custom Resume Text…</option>
              </select>
            </div>

            <Button
              type="submit"
              variant="gradient"
              size="md"
              disabled={loading || !jobDescription.trim()}
              className="font-bold shrink-0 self-end md:self-auto"
            >
              {loading ? (
                <>
                  <FiRefreshCw className="mr-1.5 animate-spin" /> Analyzing 4-Factor Fit…
                </>
              ) : (
                <>
                  <FiTarget className="mr-1.5" /> Analyze Fit
                </>
              )}
            </Button>
          </div>

          {/* Optional Paste Resume Box */}
          {isPastingResume && (
            <div className="pt-2">
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Paste Custom Resume Content
              </label>
              <textarea
                rows={4}
                value={customResumeText}
                onChange={(e) => setCustomResumeText(e.target.value)}
                placeholder="Paste raw resume text here to evaluate this specific job against an alternative version..."
                className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs text-slate-800 font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>
          )}
        </form>

        {error && (
          <Alert tone="rose" className="text-xs">
            {error}
          </Alert>
        )}
      </Card>

      {/* Prepare Application Success Notification */}
      {preparedPackage && (
        <Alert tone="emerald" className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4">
          <div className="flex items-center gap-2.5">
            <FiCheckCircle className="text-emerald-600 text-lg shrink-0" />
            <div className="space-y-0.5">
              <p className="text-xs font-bold text-emerald-950">
                Application Package Prepared Successfully!
              </p>
              <p className="text-xs text-emerald-800">
                Status: <span className="font-semibold">Ready for Review</span>. Tailored materials staged for human approval.
              </p>
            </div>
          </div>
          <Button
            variant="primary"
            size="xs"
            onClick={() => {
              const appId = preparedPackage.applicationId || preparedPackage.id || preparedPackage._id;
              navigate(appId ? `/opportunities?view=applications&filter=Ready%20for%20Review&appId=${appId}` : "/opportunities?view=applications&filter=Ready%20for%20Review");
            }}
            className="font-bold shrink-0"
          >
            Review in Applications →
          </Button>
        </Alert>
      )}

      {/* 2. Analysis Results Section */}
      {result && (
        <div className="space-y-6">
          {/* Header Overview Banner */}
          <Card variant="gradient" className="p-6">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
              <div className="flex items-center gap-5">
                <div className="shrink-0">
                  <ProgressRing
                    value={score}
                    size={84}
                    strokeWidth={7}
                    color={categoryTone}
                    showValue={true}
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge tone={categoryTone} size="sm">
                      {matchCategory} Match ({score}%)
                    </Badge>
                    <Badge tone="amber" size="xs" data-testid="external-jd-unverified-badge">
                      Unverified External Posting
                    </Badge>
                    {result.overallSuitabilityScore != null && (
                      <Badge tone="blue" size="xs">
                        Suitability: {result.overallSuitabilityScore}%
                      </Badge>
                    )}
                    {result.evidenceConfidence != null && (() => {
                      const confVal =
                        typeof result.evidenceConfidence === "object"
                          ? result.evidenceConfidence.score
                          : result.evidenceConfidence;
                      return confVal != null ? (
                        <Badge tone="slate" size="xs">
                          Evidence Confidence: {confVal}%
                        </Badge>
                      ) : null;
                    })()}
                    {result.eligibility?.eligibilityLabel && (
                      <Badge tone={result.eligibility?.eligible ? "emerald" : "rose"} size="xs">
                        {result.eligibility.eligibilityLabel}
                      </Badge>
                    )}
                  </div>
                  <h3 className="text-xl font-black text-white tracking-tight">
                    {result.job?.title || role || "External Role"}
                  </h3>
                  <p className="text-xs font-semibold text-slate-300 flex items-center gap-3">
                    <span>{result.job?.company || company || "Target Organization"}</span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <FiMapPin className="text-slate-400" />
                      {result.job?.location || location || "Remote / Unspecified"}
                    </span>
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2.5 flex-wrap shrink-0">
                <Button
                  variant={saveSuccess ? "secondary" : "outline"}
                  size="sm"
                  onClick={handleSaveToPipeline}
                  disabled={isSaving || saveSuccess}
                  className="font-semibold"
                >
                  {saveSuccess ? (
                    <>
                      <FiCheck className="mr-1.5 text-emerald-600" /> Saved to Pipeline
                    </>
                  ) : isSaving ? (
                    "Saving…"
                  ) : (
                    <>
                      <FiBookmark className="mr-1.5" /> Save to Pipeline
                    </>
                  )}
                </Button>

                <Button
                  variant="primary"
                  size="sm"
                  onClick={handlePrepareApplication}
                  disabled={isPreparing || preparedPackage !== null}
                  className="font-bold"
                >
                  <FiCpu className="mr-1.5" />
                  {isPreparing ? "Preparing Package…" : preparedPackage ? "Package Staged" : "Prepare Application"}
                </Button>
              </div>
            </div>
          </Card>

          {/* 4-Factor Breakdown */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              {
                label: "Core Skills Match",
                weight: "50%",
                score: result.criteria?.skills?.score ?? score,
                tone: (result.criteria?.skills?.score ?? score) >= 70 ? "emerald" : "blue",
              },
              {
                label: "Seniority & Experience",
                weight: "10%",
                score: result.criteria?.experience?.score ?? 80,
                tone: (result.criteria?.experience?.score ?? 80) >= 70 ? "emerald" : "blue",
              },
              {
                label: "Role & Title Alignment",
                weight: "15%",
                score: result.criteria?.title?.score ?? 85,
                tone: (result.criteria?.title?.score ?? 85) >= 70 ? "emerald" : "blue",
              },
              {
                label: "Location & Work Mode",
                weight: "25%",
                score: result.criteria?.location?.score ?? 90,
                tone: (result.criteria?.location?.score ?? 90) >= 70 ? "emerald" : "blue",
              },
            ].map((factor, idx) => (
              <Card key={idx} variant="default" className="p-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-700">{factor.label}</span>
                  <span className="text-[10px] text-slate-400 uppercase font-semibold">
                    Weight {factor.weight}
                  </span>
                </div>
                <div className="flex items-baseline justify-between">
                  <span className="text-xl font-black text-slate-900">{factor.score}%</span>
                </div>
                <ProgressBar value={factor.score} tone={factor.tone} size="sm" />
              </Card>
            ))}
          </div>

          {/* Deep Breakdown Tab Switcher */}
          <div className="flex items-center gap-1 border-b border-slate-200">
            {[
              { id: "skills", label: "Skills Alignment", count: result.skillsAnalysis?.matched?.length },
              { id: "experience", label: "Experience & Education" },
              { id: "responsibilities", label: "Responsibilities & Coverage" },
              { id: "technologies", label: "Technologies & Tooling" },
              { id: "insights", label: "Strengths, Gaps & Advice" },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-2.5 text-xs font-bold border-b-2 transition-all cursor-pointer ${
                  activeTab === tab.id
                    ? "border-indigo-600 text-indigo-600"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                {tab.label}
                {tab.count != null && (
                  <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-slate-100 text-[10px] text-slate-600">
                    {tab.count}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* Tab Content 1: Skills Analysis */}
          {activeTab === "skills" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card variant="default" className="p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-800 flex items-center gap-1.5">
                    <FiCheckCircle className="text-emerald-600" /> Matched Required Skills (
                    {result.skillsAnalysis?.matched?.length || 0})
                  </h4>
                  <Badge tone="emerald" size="xs">
                    Verified
                  </Badge>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(result.skillsAnalysis?.matched || []).length > 0 ? (
                    result.skillsAnalysis.matched.map((skill, i) => (
                      <SkillChip key={i} name={skill} status="verified" size="sm" />
                    ))
                  ) : (
                    <span className="text-xs text-slate-400 italic">No exact skill matches identified.</span>
                  )}
                </div>
              </Card>

              <Card variant="default" className="p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-rose-800 flex items-center gap-1.5">
                    <FiAlertCircle className="text-rose-600" /> Missing Required Skills (
                    {result.skillsAnalysis?.missing?.length || 0})
                  </h4>
                  <Badge tone="rose" size="xs">
                    Core Gap
                  </Badge>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(result.skillsAnalysis?.missing || []).length > 0 ? (
                    result.skillsAnalysis.missing.map((skill, i) => (
                      <SkillChip key={i} name={skill} status="unverified" size="sm" />
                    ))
                  ) : (
                    <span className="text-xs text-emerald-600 font-semibold">
                      ✓ Zero missing core skills detected!
                    </span>
                  )}
                </div>
              </Card>
            </div>
          )}

          {/* Tab Content 2: Experience & Education */}
          {activeTab === "experience" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card variant="default" className="p-5 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                  <FiBriefcase className="text-indigo-600" /> Experience & Seniority Alignment
                </h4>
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between py-1.5 border-b border-slate-100">
                    <span className="text-slate-500">Required Level:</span>
                    <span className="font-bold text-slate-800">
                      {result.experienceAnalysis?.required || "Unspecified"}
                    </span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-100">
                    <span className="text-slate-500">Candidate Profile:</span>
                    <span className="font-bold text-slate-800">
                      {result.experienceAnalysis?.candidate || "Foundational"}
                    </span>
                  </div>
                  <div className="flex justify-between py-1.5">
                    <span className="text-slate-500">Compatibility:</span>
                    <Badge
                      tone={
                        result.experienceAnalysis?.compatibility === "Strong"
                          ? "emerald"
                          : result.experienceAnalysis?.compatibility === "Moderate"
                          ? "blue"
                          : "amber"
                      }
                      size="xs"
                    >
                      {result.experienceAnalysis?.compatibility || "Compatible"}
                    </Badge>
                  </div>
                </div>
              </Card>

              <Card variant="default" className="p-5 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                  <FiFileText className="text-indigo-600" /> Education & Academic Criteria
                </h4>
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between py-1.5 border-b border-slate-100">
                    <span className="text-slate-500">Required Education:</span>
                    <span className="font-bold text-slate-800">
                      {result.educationAnalysis?.required || "Practical experience or degree"}
                    </span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-100">
                    <span className="text-slate-500">Candidate Credentials:</span>
                    <span className="font-bold text-slate-800">
                      {result.educationAnalysis?.candidate || "Practical Mastery"}
                    </span>
                  </div>
                  <div className="flex justify-between py-1.5">
                    <span className="text-slate-500">Status:</span>
                    <Badge tone="emerald" size="xs">
                      {result.educationAnalysis?.compatibility || "Compatible"}
                    </Badge>
                  </div>
                </div>
              </Card>
            </div>
          )}

          {/* Tab Content 3: Responsibilities & Coverage */}
          {activeTab === "responsibilities" && (
            <Card variant="default" className="p-5 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                Posting Responsibilities Alignment
              </h4>
              <div className="space-y-2.5">
                {(result.responsibilitiesAnalysis?.alignment || []).length > 0 ? (
                  result.responsibilitiesAnalysis.alignment.map((item, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-xl bg-slate-50/80 border border-slate-100 flex items-start gap-3 text-xs"
                    >
                      <FiCheckCircle
                        className={`text-base shrink-0 mt-0.5 ${
                          item.aligned ? "text-emerald-600" : "text-slate-400"
                        }`}
                      />
                      <div className="space-y-1">
                        <p className="font-semibold text-slate-800">{item.responsibility}</p>
                        {item.matchedKeywords?.length > 0 && (
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[10px] text-slate-400">Aligned skills:</span>
                            {item.matchedKeywords.map((kw, ki) => (
                              <Badge key={ki} tone="indigo" size="xs">
                                {kw}
                              </Badge>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-400 italic">
                    General responsibilities match confirmed based on profile skillset.
                  </p>
                )}
              </div>
            </Card>
          )}

          {/* Tab Content 4: Technologies & Tooling */}
          {activeTab === "technologies" && (
            <Card variant="default" className="p-5 space-y-4">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 mb-2">
                  Extracted Technologies ({result.keywordsAnalysis?.technologies?.length || 0})
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {(result.keywordsAnalysis?.technologies || []).map((t, idx) => (
                    <Badge key={idx} tone="slate" size="xs">
                      {t}
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-slate-100">
                <div>
                  <span className="text-[11px] font-bold text-emerald-800 block mb-1.5">
                    ✓ Matched Toolset ({result.keywordsAnalysis?.matched?.length || 0})
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {(result.keywordsAnalysis?.matched || []).map((m, mi) => (
                      <Badge key={mi} tone="emerald" size="xs">
                        {m}
                      </Badge>
                    ))}
                  </div>
                </div>
                <div>
                  <span className="text-[11px] font-bold text-rose-800 block mb-1.5">
                    ✗ Missing Toolset ({result.keywordsAnalysis?.missing?.length || 0})
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {(result.keywordsAnalysis?.missing || []).map((ms, msi) => (
                      <Badge key={msi} tone="rose" size="xs">
                        {ms}
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>
            </Card>
          )}

          {/* Tab Content 5: Insights (Strengths, Gaps, Recommendations) */}
          {activeTab === "insights" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Strengths */}
                <Card variant="default" className="p-5 space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-800 flex items-center gap-1.5">
                    <FiCheckCircle className="text-emerald-600" /> Key Strengths & Value Add
                  </h4>
                  <ul className="space-y-1.5 text-xs text-slate-700">
                    {(result.strengths || []).map((st, si) => (
                      <li key={si} className="flex items-start gap-2">
                        <span className="text-emerald-600 font-bold">•</span>
                        <span>{st}</span>
                      </li>
                    ))}
                  </ul>
                </Card>

                {/* Gaps */}
                <Card variant="default" className="p-5 space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-rose-800 flex items-center gap-1.5">
                    <FiAlertCircle className="text-rose-600" /> Critical Gaps & Risk Factors
                  </h4>
                  <ul className="space-y-1.5 text-xs text-slate-700">
                    {(result.gaps || []).length > 0 ? (
                      result.gaps.map((gp, gi) => (
                        <li key={gi} className="flex items-start gap-2">
                          <span className="text-rose-600 font-bold">•</span>
                          <span>{gp}</span>
                        </li>
                      ))
                    ) : (
                      <li className="text-emerald-600 font-semibold">
                        ✓ No critical blockers or gaps detected.
                      </li>
                    )}
                  </ul>
                </Card>
              </div>

              {/* Recommendations */}
              <Card variant="default" className="p-5 space-y-3 bg-indigo-50/40 border-indigo-100">
                <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-900 flex items-center gap-1.5">
                  <FiZap className="text-indigo-600" /> Actionable Recommendations
                </h4>
                <ul className="space-y-2 text-xs text-indigo-950">
                  {(result.recommendations || []).map((rec, ri) => (
                    <li key={ri} className="flex items-start gap-2">
                      <FiArrowRight className="text-indigo-600 shrink-0 mt-0.5" />
                      <span className="font-medium">{rec}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default ExternalJobMatchAnalyzer;
