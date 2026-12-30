import { useState } from "react"
import { Card, Badge, Button, ProgressBar } from "../ui/DesignSystem"
import {
  FiShield,
  FiAlertTriangle,
  FiCheckCircle,
  FiInfo,
  FiCpu,
  FiDatabase,
  FiLayers,
  FiTarget,
  FiFileText,
  FiTrendingUp,
} from "react-icons/fi"

export function AnalysisTrustBanner({ result }) {
  if (!result) return null
  const analysis = result.analysis || result.ats || {}
  const extracted = result.extractedData || result.parsedData || {}
  const diag = extracted.extractionDiagnostics || {}
  const confidence = analysis.confidence || { score: 65, level: "Moderate", factors: [] }
  const aiStatus = result.rag?.aiStatus || result.review?.aiStatus || {}
  const ragStatus = result.rag?.ragStatus || result.review?.ragStatus || {}
  const analysisSource = result.rag?.analysisSource || result.review?.analysisSource || "deterministic_fallback"
  const isAiGrounded = analysisSource === "ai" || aiStatus.succeeded === true
  const groundingMode = ragStatus.mode || result.rag?.groundingMode || result.review?.groundingMode || "lexical_section"

  return (
    <Card variant="default" className="p-4 bg-white border border-slate-200/80 rounded-2xl shadow-xs space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FiShield className="text-indigo-600 text-base" />
          <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
            {analysis.scoreLabel || "Estimated ATS Compatibility Score"} — Trust &amp; Telemetry
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={confidence.level === "High" ? "emerald" : confidence.level === "Moderate" ? "amber" : "rose"} size="sm">
            Confidence: {confidence.score}% ({confidence.level})
          </Badge>
          <Badge variant={isAiGrounded ? "indigo" : "amber"} size="sm">
            <FiCpu className="inline mr-1" />
            {isAiGrounded ? "AI Grounded Review" : "Deterministic Evidence Fallback"}
          </Badge>
          <Badge variant="default" size="sm">
            <FiDatabase className="inline mr-1" />
            {groundingMode.includes("vector") ? "Hybrid Vector RAG" : "Hybrid Lexical RAG"}
          </Badge>
          {typeof diag.completenessPercent === "number" && (
            <Badge variant={diag.completenessPercent >= 75 ? "emerald" : "amber"} size="sm">
              <FiLayers className="inline mr-1" />
              Extraction: {diag.completenessPercent}%
            </Badge>
          )}
        </div>
      </div>

      {Array.isArray(diag.warnings) && diag.warnings.length > 0 && (
        <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200/80 text-xs text-amber-900 flex items-start gap-2">
          <FiAlertTriangle className="text-amber-600 mt-0.5 shrink-0" />
          <div>
            <span className="font-semibold block">Parsing &amp; Structure Warnings</span>
            <span>{diag.warnings.join(" ")}</span>
          </div>
        </div>
      )}
    </Card>
  )
}

export function ExplainableCriteriaPanel({ criteriaBreakdown = [] }) {
  if (!Array.isArray(criteriaBreakdown) || criteriaBreakdown.length === 0) return null

  return (
    <Card variant="default" className="p-5 bg-white border border-slate-200/80 rounded-2xl shadow-xs space-y-4">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            Explainable ATS Evaluation Breakdown
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Weighted normalized criteria grounded in extracted resume evidence (no double counting).
          </p>
        </div>
        <Badge variant="indigo" size="sm">
          {criteriaBreakdown.length} Criteria
        </Badge>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {criteriaBreakdown.map((item) => {
          const applicable = item.applicable !== false && typeof item.score === "number"
          const val = applicable ? item.score : 0
          return (
            <div key={item.key} className="p-3.5 rounded-xl bg-slate-50/90 border border-slate-200/70 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-xs font-bold text-slate-900 block">
                    {item.label}
                  </span>
                  <span className="text-[10px] font-medium text-slate-500">
                    Weight: {item.normalizedWeight ?? item.weight}%
                  </span>
                </div>
                {applicable ? (
                  <Badge variant={val >= 75 ? "emerald" : val >= 55 ? "amber" : "rose"} size="sm">
                    {val}%
                  </Badge>
                ) : (
                  <Badge variant="default" size="sm">N/A</Badge>
                )}
              </div>

              {applicable && (
                <ProgressBar
                  value={val}
                  max={100}
                  size="sm"
                  variant={val >= 75 ? "success" : val >= 55 ? "warning" : "danger"}
                />
              )}

              <p className="text-[11px] text-slate-600 leading-snug">
                {item.explanation}
              </p>

              {Array.isArray(item.evidenceUsed) && item.evidenceUsed.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {item.evidenceUsed.slice(0, 4).map((ev, idx) => (
                    <span key={`${item.key}-ev-${idx}`} className="text-[10px] px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-600">
                      {ev}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </Card>
  )
}

export function SkillEvidenceBreakdown({ skillEvidence }) {
  if (!skillEvidence) return null
  const demonstrated = skillEvidence.explicitlyDemonstrated || []
  const projectInferred = skillEvidence.inferredFromProjects || []
  const declaredOnly = skillEvidence.declaredWithoutEvidence || []
  const missingReq = skillEvidence.missingFromResume?.required || []
  const missingPref = skillEvidence.missingFromResume?.preferred || []

  if (
    demonstrated.length === 0
    && projectInferred.length === 0
    && declaredOnly.length === 0
    && missingReq.length === 0
  ) {
    return null
  }

  return (
    <Card variant="default" className="p-5 bg-white border border-slate-200/80 rounded-2xl shadow-xs space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            Skill Evidence Classification
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Distinguishes skills backed by real work/project bullets from list-only skills or JD gaps.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Badge variant="emerald" size="sm">{demonstrated.length} Verified</Badge>
          <Badge variant="indigo" size="sm">{projectInferred.length} Project-Inferred</Badge>
          <Badge variant="amber" size="sm">{declaredOnly.length} Declared Only</Badge>
          {missingReq.length > 0 && (
            <Badge variant="rose" size="sm">{missingReq.length} Missing Required</Badge>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Verified Demonstrated Skills */}
        <div className="p-3.5 rounded-xl bg-emerald-50/50 border border-emerald-200/70 space-y-2">
          <span className="text-xs font-bold text-emerald-900 uppercase tracking-wide flex items-center gap-1.5">
            <FiCheckCircle className="text-emerald-600" /> Verified in Experience / Projects
          </span>
          {demonstrated.length === 0 ? (
            <p className="text-xs text-slate-500">No skills matched directly within experience or project bullets.</p>
          ) : (
            <div className="space-y-1.5">
              {demonstrated.slice(0, 6).map((item, idx) => (
                <div key={`demo-${idx}`} className="text-xs bg-white/80 p-2 rounded-lg border border-emerald-100">
                  <span className="font-bold text-emerald-900">{item.skill}</span>
                  <span className="text-[10px] text-emerald-700 ml-1.5 uppercase">({item.evidenceSection})</span>
                  {item.evidenceSnippet && (
                    <p className="text-[11px] text-slate-600 mt-0.5 line-clamp-2 italic">&ldquo;{item.evidenceSnippet}&rdquo;</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Declared Without Evidence + Inferred + Missing */}
        <div className="space-y-3">
          {declaredOnly.length > 0 && (
            <div className="p-3.5 rounded-xl bg-amber-50/60 border border-amber-200/80 space-y-1.5">
              <span className="text-xs font-bold text-amber-900 uppercase tracking-wide flex items-center gap-1.5">
                <FiAlertTriangle className="text-amber-600" /> Declared Without Supporting Evidence
              </span>
              <p className="text-[11px] text-amber-800">
                Listed in your Skills section but not referenced in Experience, Internships, or Projects:
              </p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {declaredOnly.map((item, idx) => (
                  <span key={`decl-${idx}`} className="text-[11px] px-2 py-0.5 rounded-md bg-white border border-amber-200 text-amber-900 font-medium">
                    {item.skill}
                  </span>
                ))}
              </div>
            </div>
          )}

          {projectInferred.length > 0 && (
            <div className="p-3.5 rounded-xl bg-indigo-50/50 border border-indigo-200/70 space-y-1.5">
              <span className="text-xs font-bold text-indigo-900 uppercase tracking-wide">
                Inferred From Projects &amp; Credentials
              </span>
              <div className="flex flex-wrap gap-1.5">
                {projectInferred.map((item, idx) => (
                  <span key={`inf-${idx}`} className="text-[11px] px-2 py-0.5 rounded-md bg-white border border-indigo-200 text-indigo-900 font-medium">
                    {item.skill}
                  </span>
                ))}
              </div>
            </div>
          )}

          {(missingReq.length > 0 || missingPref.length > 0) && (
            <div className="p-3.5 rounded-xl bg-rose-50/50 border border-rose-200/70 space-y-1.5">
              <span className="text-xs font-bold text-rose-900 uppercase tracking-wide">
                Missing Job Description Requirements
              </span>
              {missingReq.length > 0 && (
                <div className="text-[11px] text-rose-900">
                  <span className="font-semibold">Required: </span>
                  {missingReq.join(", ")}
                </div>
              )}
              {missingPref.length > 0 && (
                <div className="text-[11px] text-slate-700">
                  <span className="font-semibold">Preferred: </span>
                  {missingPref.join(", ")}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </Card>
  )
}

export function JdComparisonPanel({ result, onBenchmarkJd, analyzing }) {
  const [jdDraft, setJdDraft] = useState("")
  const jdComparison = result?.analysis?.jdComparison || result?.ats?.jdComparison || null
  const parsedJd = result?.analysis?.parsedJobDescription || result?.ats?.parsedJobDescription || null

  const submitJd = (e) => {
    e.preventDefault()
    if (!jdDraft.trim() || !onBenchmarkJd) return
    onBenchmarkJd(jdDraft.trim())
  }

  return (
    <Card variant="default" className="p-5 bg-white border border-slate-200/80 rounded-2xl shadow-xs space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <FiTarget className="text-indigo-600 text-base" />
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Job Description Alignment &amp; Benchmarking
            </h3>
            <p className="text-xs text-slate-500">
              Compare your resume against specific required skills, preferred qualifications, experience, and education criteria.
            </p>
          </div>
        </div>
        {typeof jdComparison?.overallFitRate === "number" && (
          <Badge variant={jdComparison.overallFitRate >= 75 ? "emerald" : jdComparison.overallFitRate >= 50 ? "amber" : "rose"} size="sm">
            JD Fit: {jdComparison.overallFitRate}%
          </Badge>
        )}
      </div>

      {jdComparison && parsedJd?.hasJobDescription ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 space-y-1.5">
            <span className="font-bold text-slate-800 block">
              Required Skills Matched ({jdComparison.matchedRequired?.length || 0})
            </span>
            <p className="text-slate-600">
              {jdComparison.matchedRequired?.length ? jdComparison.matchedRequired.join(", ") : "None matched"}
            </p>
            {jdComparison.missingRequired?.length > 0 && (
              <p className="text-rose-700 pt-1">
                <span className="font-semibold">Missing Required: </span>
                {jdComparison.missingRequired.join(", ")}
              </p>
            )}
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 space-y-1.5">
            <span className="font-bold text-slate-800 block">Experience &amp; Education Fit</span>
            <p className="text-slate-600">
              <span className="font-semibold">Experience:</span> {jdComparison.experienceAlignment}
            </p>
            <p className="text-slate-600">
              <span className="font-semibold">Education:</span> {jdComparison.educationAlignment}
            </p>
          </div>
        </div>
      ) : null}

      <form onSubmit={submitJd} className="space-y-2">
        <label className="text-xs font-semibold text-slate-700 block">
          {jdComparison ? "Re-Benchmark Against a New Job Description" : "Paste Target Job Description"}
        </label>
        <textarea
          rows={3}
          value={jdDraft}
          onChange={(e) => setJdDraft(e.target.value)}
          placeholder="Paste required skills, preferred qualifications, and role responsibilities..."
          className="w-full text-xs p-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-indigo-500 font-mono"
        />
        <div className="flex justify-end">
          <Button type="submit" variant="outline" size="sm" loading={analyzing} disabled={!jdDraft.trim()}>
            <FiTarget className="mr-1.5" /> Benchmark Job Description
          </Button>
        </div>
      </form>
    </Card>
  )
}

export function RecommendationsAndLimitationsPanel({ result }) {
  if (!result) return null
  const recommendations = result.analysis?.structuredRecommendations || result.review?.structuredRecommendations || []
  const limitations = result.analysis?.limitations || result.review?.limitations || []
  const versionDiff = result.review?.versionComparison || null

  return (
    <div className="space-y-4">
      {versionDiff && (
        <Card variant="default" className="p-4 bg-indigo-50/40 border border-indigo-200/80 rounded-2xl shadow-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-800 flex items-center gap-1.5">
              <FiTrendingUp /> Progress vs. Previous Version
            </span>
            <Badge variant={versionDiff.scoreChange >= 0 ? "emerald" : "amber"} size="sm">
              {versionDiff.scoreChange >= 0 ? `+${versionDiff.scoreChange}` : versionDiff.scoreChange} pts
            </Badge>
          </div>
          <p className="text-xs text-slate-700">{versionDiff.summary}</p>
          {Array.isArray(versionDiff.addedSkills) && versionDiff.addedSkills.length > 0 && (
            <p className="text-[11px] text-emerald-800 font-medium">
              Added skills: {versionDiff.addedSkills.join(", ")}
            </p>
          )}
        </Card>
      )}

      {recommendations.length > 0 && (
        <Card variant="default" className="p-5 bg-white border border-slate-200/80 rounded-2xl shadow-xs space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Evidence-Grounded Recommendations
              </h3>
              <p className="text-xs text-slate-500">
                Prioritized findings cited directly from extracted resume evidence — without fabricated metrics.
              </p>
            </div>
            <Badge variant="indigo" size="sm">{recommendations.length} Findings</Badge>
          </div>

          <div className="space-y-3">
            {recommendations.map((rec) => (
              <div key={rec.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-slate-900">{rec.title}</span>
                  <div className="flex items-center gap-1.5">
                    <Badge variant="default" size="sm">{rec.category}</Badge>
                    <Badge variant={rec.priority === "High" ? "rose" : rec.priority === "Medium" ? "amber" : "default"} size="sm">
                      {rec.priority} Priority
                    </Badge>
                  </div>
                </div>
                <p className="text-slate-700">{rec.finding}</p>
                <p className="text-[11px] text-slate-500">
                  <span className="font-semibold text-slate-600">Evidence:</span> {rec.supportingEvidence}
                </p>
                <p className="text-[11px] text-indigo-900 bg-indigo-50/70 p-2 rounded-lg border border-indigo-100">
                  <span className="font-semibold">Suggested Action:</span> {rec.suggestedImprovement}
                </p>
                <p className="text-[10px] text-slate-500">
                  Expected Impact: {rec.expectedImpact} · Confidence: {rec.confidence}%
                </p>
              </div>
            ))}
          </div>
        </Card>
      )}

      {limitations.length > 0 && (
        <Card variant="default" className="p-5 bg-white border border-slate-200/80 rounded-2xl shadow-xs space-y-3">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
            <FiInfo className="text-amber-600 text-base" />
            <h3 className="text-base font-bold text-slate-900">
              Analysis Limitations &amp; Transparency
            </h3>
          </div>
          <div className="space-y-2">
            {limitations.map((lim, idx) => (
              <div
                key={`${lim.code || "lim"}-${idx}`}
                className={`p-3 rounded-xl border text-xs flex items-start gap-2.5 ${
                  lim.severity === "warning"
                    ? "bg-amber-50/70 border-amber-200/80 text-amber-950"
                    : "bg-slate-50 border-slate-200/70 text-slate-700"
                }`}
              >
                <FiFileText className="mt-0.5 shrink-0 text-slate-500" />
                <div>
                  <span className="font-bold block">{lim.title}</span>
                  <span className="text-[11px] leading-relaxed">{lim.detail}</span>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  )
}
