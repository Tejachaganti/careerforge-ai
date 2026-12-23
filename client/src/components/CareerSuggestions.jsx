function CareerSuggestions({ career }) {
  const targetRole =
    career?.targetRole ||
    career?.career?.profile?.targetRole ||
    career?.career?.roleFit?.[0]?.role ||
    "Full Stack Developer"

  const roleReason =
    career?.analysis?.strengths?.[0]?.reason ||
    career?.career?.readiness?.summary ||
    (targetRole
      ? `Strong frontend and system skills aligned with target role of ${targetRole}.`
      : "Strong frontend skills detected. Improve backend architecture knowledge.")

  const skillGaps =
    career?.analysis?.topSkillGaps ||
    career?.analysis?.skillGaps ||
    career?.career?.skillGaps ||
    []

  const skillsToLearn =
    skillGaps.length > 0
      ? skillGaps.slice(0, 4).map((gap) => (typeof gap === "string" ? gap : gap.skill || gap.name))
      : ["Node.js", "MongoDB", "Docker", "REST APIs"]

  const matchScore =
    career?.state?.readiness?.score ??
    career?.career?.readiness?.score ??
    career?.career?.roleFit?.[0]?.score ??
    87

  const matchSummary =
    career?.career?.readiness?.summary ||
    "Excellent match for modern software engineering roles."

  return (
    <div className="mt-10">
      <h2 className="text-3xl font-bold text-white mb-6">
        AI Career Suggestions
      </h2>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white/5 border border-white/10 rounded-3xl p-6">
          <h3 className="text-xl font-semibold text-blue-400 mb-3">
            Recommended Career
          </h3>

          <p className="text-white text-2xl font-bold">
            {targetRole}
          </p>

          <p className="text-gray-400 mt-3">
            {roleReason}
          </p>
        </div>

        <div className="bg-white/5 border border-white/10 rounded-3xl p-6">
          <h3 className="text-xl font-semibold text-green-400 mb-3">
            Skills To Learn
          </h3>

          <ul className="text-gray-300 space-y-2">
            {skillsToLearn.map((skill) => (
              <li key={skill}>✓ {skill}</li>
            ))}
          </ul>
        </div>

        <div className="bg-white/5 border border-white/10 rounded-3xl p-6">
          <h3 className="text-xl font-semibold text-purple-400 mb-3">
            Career Match Score
          </h3>

          <p className="text-5xl font-bold text-white">
            {matchScore}%
          </p>

          <p className="text-gray-400 mt-3">
            {matchSummary}
          </p>
        </div>
      </div>
    </div>
  )
}

export default CareerSuggestions