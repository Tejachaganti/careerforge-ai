import { useEffect, useState, useMemo } from "react"
import { useNavigate } from "react-router-dom"
import {
  FiCircle,
  FiBookOpen,
  FiCode,
  FiArrowRight,
  FiExternalLink,
  FiX,
  FiCompass,
  FiChevronRight,
  FiActivity,
  FiUserCheck,
  FiCheck,
  FiClock,
  FiAlertCircle,
} from "react-icons/fi"
import api from "../../services/api"
import {
  normalizeCanonicalSkill,
  toCanonicalKey,
  deduplicateSkills,
  isSameSkill,
} from "../../services/canonicalSkill"

function CareerRoadmap() {
  const navigate = useNavigate()
  const [targetRole, setTargetRole] = useState("")
  const [roadmap, setRoadmap] = useState(null)

  // Visual journey state
  const [selectedTopic, setSelectedTopic] = useState(null) // Active topic in drawer
  const [showAllSkills, setShowAllSkills] = useState(false)
  const [careerIntelligenceNextAction, setCareerIntelligenceNextAction] = useState(null)
  const [serverSkillProgress, setServerSkillProgress] = useState([])
  const [careerGaps, setCareerGaps] = useState([])
  const [careerReadiness, setCareerReadiness] = useState(null)

  // 1. Prepopulate from existing cached roadmap or V2 profile & career agent
  useEffect(() => {
    // Use Profile, Career Intelligence, and canonical Skill Progress as the
    // roadmap's evidence sources. Interview and application metrics stay in
    // their own systems.
    const preloadContext = async () => {
      let resolvedRole = ""
      let resolvedSkills = []
      let identifiedGaps = []
      let hasReadiness = false
      let nextActionTitle = ""

      try {
        const [profileRes, careerRes, skillsRes] = await Promise.allSettled([
          api.get("/profile"),
          api.get("/career-agent"),
          api.get("/skills/progress"),
        ])

        if (profileRes.status === "fulfilled" && profileRes.value.data) {
          const p = profileRes.value.data
          if (p.targetRole || p.careerGoal) {
            resolvedRole = p.targetRole || p.careerGoal
            setTargetRole(resolvedRole)
          }
          if (p.skills) {
            resolvedSkills = Array.isArray(p.skills) ? p.skills : String(p.skills).split(",")
          }
        }

        if (careerRes.status === "fulfilled" && careerRes.value.data) {
          const c = careerRes.value.data?.data || careerRes.value.data
          const intel = c?.intelligence || {}
          if (c?.targetRole || intel?.roleFit?.[0]?.role) {
            resolvedRole = c.targetRole || intel.roleFit?.[0]?.role
            setTargetRole(resolvedRole)
          }
          if (intel?.readiness?.score != null) {
            setCareerReadiness(intel.readiness)
            hasReadiness = true
          }
          if (intel?.nextBestAction) {
            setCareerIntelligenceNextAction(intel.nextBestAction)
            nextActionTitle = intel.nextBestAction.title || ""
          }
          if (Array.isArray(intel?.skillGaps) && intel.skillGaps.length > 0) {
            identifiedGaps = deduplicateSkills(intel.skillGaps.map((g) => g.skill || g).filter(Boolean))
            setCareerGaps(identifiedGaps)
          }
        }

        if (skillsRes.status === "fulfilled" && skillsRes.value.data) {
          const sData = skillsRes.value.data?.skills || (Array.isArray(skillsRes.value.data) ? skillsRes.value.data : [])
          setServerSkillProgress(sData)
        }

      } catch (err) {
        console.warn("Context preload non-blocking", err)
      }

      // Preserve real profile/role state while avoiding a fabricated roadmap.
      setRoadmap((resolvedRole || identifiedGaps.length || nextActionTitle || hasReadiness ? {
        targetRole: resolvedRole,
        currentSkills: deduplicateSkills(resolvedSkills.map((skill) => String(skill).trim()).filter(Boolean)),
        skillGaps: identifiedGaps,
      } : null))
    }

    preloadContext()
  }, [])

  // Close drawer on Escape
  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === "Escape") setSelectedTopic(null)
    }
    window.addEventListener("keydown", handleKey)
    return () => window.removeEventListener("keydown", handleKey)
  }, [])

  // Roadmap uses the Career Intelligence gap list and Skill Progress ordering.
  const allJourneyMilestones = useMemo(() => careerGaps.map((gap) => {
    const canonical = normalizeCanonicalSkill(gap)
    const progress = serverSkillProgress.find((item) =>
      toCanonicalKey(item.skill || item.name) === canonical.key
    )
    const status = progress?.status === "completed" || Number(progress?.progress || 0) >= 80
      ? "completed"
      : progress?.status === "in_progress" || progress?.status === "practicing" || Number(progress?.progress || 0) > 0
        ? "in_progress"
        : "not_started"

    return {
      id: canonical.key,
      name: canonical.display || gap,
      rawName: gap,
      canonicalKey: canonical.key,
      isSkillGap: true,
      isExistingSkill: false,
      status,
      resources: [],
      weeklyTasks: [],
    }
  }), [careerGaps, serverSkillProgress])
  // Next Best Step recommendation (Prioritizes canonical Career Intelligence action, then real skill gaps)
  const nextBestStep = useMemo(() => {
    // 1. Prioritize canonical Next Best Action from Career Intelligence
    if (careerIntelligenceNextAction && careerIntelligenceNextAction.title) {
      const match = allJourneyMilestones.find((m) =>
        isSameSkill(m.name, careerIntelligenceNextAction.title) ||
        toCanonicalKey(m.name) === toCanonicalKey(careerIntelligenceNextAction.title)
      )
      return {
        title: careerIntelligenceNextAction.title,
        stage: careerIntelligenceNextAction.priority
          ? `${careerIntelligenceNextAction.priority} PRIORITY ACTION`
          : "NEXT BEST STEP",
        reason:
          careerIntelligenceNextAction.reason ||
          `Career Intelligence prioritized ${careerIntelligenceNextAction.title} for ${targetRole || roadmap?.targetRole || "your target role"}.`,
        action:
          careerIntelligenceNextAction.action ||
          `Learn ${careerIntelligenceNextAction.title} in Learning Hub, then practice it in Practice Center.`,
        route:
          careerIntelligenceNextAction.route ||
          `/learning?skill=${encodeURIComponent(careerIntelligenceNextAction.title)}`,
        topic: match || null,
      }
    }

    // 2. Use only Career Intelligence gaps as the next learning priority.
    if (careerGaps.length > 0) {
      const gap = careerGaps[0]
      return {
        title: gap,
        stage: "PRIORITY SKILL GAP",
        reason: `Career Intelligence identified ${gap} as a gap for ${targetRole || "your target role"}.`,
        action: `Learn ${gap} in Learning Hub, then practice it in Practice Center.`,
        route: `/learning?skill=${encodeURIComponent(gap)}`,
      }
    }

    return null
  }, [roadmap, targetRole, careerIntelligenceNextAction, allJourneyMilestones, careerGaps])

  const profileSkills = useMemo(() => {
    if (!roadmap) return []
    const explicit = roadmap.currentSkills || []
    return Array.isArray(explicit) ? deduplicateSkills(explicit) : []
  }, [roadmap])

  const keyBuildSkills = useMemo(() => {
    const sorted = [...allJourneyMilestones].sort((a, b) => {
      if (a.isSkillGap && !b.isSkillGap) return -1
      if (!a.isSkillGap && b.isSkillGap) return 1
      if (a.status === "in_progress" && b.status !== "in_progress") return -1
      if (a.status !== "in_progress" && b.status === "in_progress") return 1
      return 0
    })
    return showAllSkills ? sorted : sorted.slice(0, 3)
  }, [allJourneyMilestones, showAllSkills])

  const getTopicReason = (topic) => {
    if (topic.isSkillGap) return `Identified priority gap for ${targetRole || roadmap?.targetRole || "target role"}`
    if (topic.isExistingSkill) return "Listed on profile"
    return `Required for ${targetRole || roadmap?.targetRole || "target role"}`
  }

  return (
    <div className="space-y-6">
      {/* 1. ROADMAP HEADER */}
      <div className="rounded-3xl bg-white p-6 lg:p-8 shadow-xs border border-slate-200">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="inline-block w-2.5 h-2.5 rounded-full bg-[#6D5CE7]" />
              <span className="text-[10px] font-bold tracking-wider uppercase text-slate-500">
                PERSONALIZED CAREER PATHWAY
              </span>
            </div>
            <h1 className="text-2xl lg:text-3xl font-extrabold tracking-tight text-slate-900">
              Career Roadmap
            </h1>
            <p className="mt-1 text-xs lg:text-sm text-slate-600">
              Your personalized path from where you are today to your target role.
            </p>
          </div>

          {/* Quick Metrics Bar */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-xl bg-[#F8F9FC] border border-slate-200/80 px-3.5 py-2">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Target Role</span>
              <strong className="text-xs font-bold text-slate-900 truncate max-w-[160px] block">
                {targetRole || roadmap?.targetRole || "Add target role"}
              </strong>
            </div>

            <div className="rounded-xl bg-[#F4F3FF] border border-[#E0DBFD] px-3.5 py-2">
              <span className="text-[10px] uppercase font-bold text-[#6D5CE7] block">Career Readiness</span>
              <strong className="text-xs font-extrabold text-[#6D5CE7] block">
                {careerReadiness?.score != null ? `${careerReadiness.score}%` : "Not assessed"}
              </strong>
            </div>

          </div>
        </div>
      </div>

      {/* 2. ROADMAP RESULTS & INTERACTIVE VISUAL JOURNEY */}
      {!roadmap && (
        <div className="flex items-center justify-between gap-3 text-sm text-slate-600">
          <span>Set a target role in your profile and complete the Career Intelligence assessment to get a next action.</span>
          <button type="button" onClick={() => navigate("/profile")} className="text-[#6D5CE7] font-semibold hover:underline">
            Open Profile <FiArrowRight className="inline" />
          </button>
        </div>
      )}
      {roadmap && (
        <div className="space-y-6">
          {/* NEXT BEST STEP (Dominant Visual Focal Point on Soft Lavender #F4F3FF) */}
          {nextBestStep && (
            <div className="cf-journey-next-step">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-block px-2.5 py-0.5 rounded-md bg-white border border-[#E0DBFD] text-[#6D5CE7] text-[10px] font-extrabold uppercase tracking-wider shadow-2xs">
                      NEXT BEST STEP
                    </span>
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      {nextBestStep.stage}
                    </span>
                  </div>
                  <h3 className="text-lg lg:text-xl font-extrabold text-slate-900">
                    {nextBestStep.title}
                  </h3>
                  <p className="text-xs lg:text-sm text-slate-600 max-w-2xl leading-relaxed">
                    <strong className="text-slate-800 font-semibold">Why this matters: </strong>
                    {nextBestStep.reason}
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      if (nextBestStep.topic) setSelectedTopic(nextBestStep.topic)
                      else navigate(`/learning?skill=${encodeURIComponent(nextBestStep.title)}`)
                    }}
                    className="px-4 py-2.5 rounded-xl bg-[#6D5CE7] hover:bg-[#5B4BD8] text-white text-xs font-semibold shadow-xs transition cursor-pointer inline-flex items-center gap-2"
                  >
                    <span>Start Learning</span>
                    <FiArrowRight />
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate(`/practice?skill=${encodeURIComponent(nextBestStep.title)}`)}
                    className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold transition cursor-pointer"
                  >
                    Practice Now
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* VIEW A: 5-STAGE PROGRESSIVE CAREER JOURNEY */}
            <div className="space-y-4">
              <div className="cf-journey-flow">
                {/* STAGE 1: CURRENT STATE (Where you are) */}
                <div className="cf-journey-stage-card">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="cf-journey-badge bg-slate-100 text-slate-700 border border-slate-200">
                      STAGE 1
                    </span>
                    <span className="text-[11px] font-semibold text-slate-400">Where you are</span>
                  </div>

                  <h3 className="text-base font-bold text-slate-900 mb-0.5">
                    CURRENT STATE
                  </h3>
                  <div className="space-y-2 mb-4 flex-1">
                    {profileSkills.slice(0, 3).map((skill, idx) => (
                      <div
                        key={idx}
                        className="cf-skill-state"
                        title="Listed on profile"
                      >
                        <span className="truncate">{skill}</span>
                        <span className="flex items-center gap-1 text-[10px] font-bold shrink-0">
                          <FiCircle className="text-slate-400" />
                          <span>On profile</span>
                        </span>
                      </div>
                    ))}
                    {profileSkills.length > 3 && (
                      <p className="text-[11px] text-slate-400 font-medium pt-1 text-center">
                        + {profileSkills.length - 3} more profile skills
                      </p>
                    )}
                    {profileSkills.length === 0 && (
                      <p className="text-xs text-slate-400 italic py-2 text-center">No skills configured yet.</p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => navigate("/profile")}
                    className="w-full mt-auto py-2 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition cursor-pointer text-center"
                  >
                    Update Profile Skills →
                  </button>
                </div>

                {/* STAGE 2: BUILD SKILLS (What to learn) */}
                <div className="cf-journey-stage-card">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="cf-journey-badge bg-indigo-50 text-[#6D5CE7] border border-indigo-100">
                      STAGE 2
                    </span>
                    <span className="text-[11px] font-semibold text-slate-400">What to learn</span>
                  </div>

                  <h3 className="text-base font-bold text-slate-900 mb-0.5">
                    BUILD SKILLS
                  </h3>
                  <p className="text-xs text-slate-500 mb-3 truncate">
                    Top milestones for {targetRole || "role"}
                  </p>

                  <div className="space-y-2 mb-4 flex-1">
                    {keyBuildSkills.map((topic) => {
                      return (
                        <div
                          key={topic.id}
                          onClick={() => setSelectedTopic(topic)}
                          className={`cf-skill-state ${topic.isSkillGap ? "is-priority-gap" : "is-not-started"}`}
                          title="Click to view topic details and resources"
                        >
                          <div className="min-w-0 pr-2">
                            <span className="truncate block font-semibold">{topic.name}</span>
                            <span className="text-[10px] opacity-75 block truncate">
                              {getTopicReason(topic)}
                            </span>
                          </div>
                          <span className="text-[10px] font-bold shrink-0">
                            {topic.isSkillGap ? "Priority Gap" : "Plan Item"}
                          </span>
                        </div>
                      )
                    })}
                  </div>

                  {allJourneyMilestones.length > 3 && (
                    <button
                      type="button"
                      onClick={() => setShowAllSkills((prev) => !prev)}
                      className="w-full mt-auto py-2 px-3 rounded-xl border border-slate-200 bg-white hover:bg-[#F4F3FF] hover:border-[#6D5CE7]/40 text-[#6D5CE7] text-xs font-semibold transition cursor-pointer text-center"
                    >
                      {showAllSkills ? "Show top 3 milestones" : `+ ${allJourneyMilestones.length - 3} more • View all`}
                    </button>
                  )}
                </div>

                {/* STAGE 3: BUILD PROJECT (What to build) */}
                <div className="cf-journey-stage-card">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="cf-journey-badge bg-indigo-50 text-[#6D5CE7] border border-indigo-100">
                      STAGE 3
                    </span>
                    <span className="text-[11px] font-semibold text-slate-400">What to build</span>
                  </div>

                  <h3 className="text-base font-bold text-slate-900 mb-0.5">
                    BUILD PROJECT
                  </h3>
                  <p className="text-xs text-slate-500 mb-3">
                    Projects you have built
                  </p>

                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2 mb-4 flex-1"><p className="text-[11px] text-slate-600 leading-relaxed">Add a project you have built to your profile to use it as career evidence.</p></div><button
                    type="button"
                    onClick={() => navigate("/profile")}
                    className="w-full mt-auto py-2 px-3 rounded-xl bg-[#6D5CE7] hover:bg-[#5B4BD8] text-white text-xs font-semibold shadow-xs transition cursor-pointer text-center inline-flex items-center justify-center gap-1.5"
                  >
                    <span>Add Profile Evidence</span>
                    <FiArrowRight />
                  </button>
                </div>

                {/* STAGE 4: PROVE SKILLS (How to prove) */}
                <div className="cf-journey-stage-card">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="cf-journey-badge bg-emerald-50 text-emerald-700 border border-emerald-100">
                      STAGE 4
                    </span>
                    <span className="text-[11px] font-semibold text-slate-400">How to prove</span>
                  </div>

                  <h3 className="text-base font-bold text-slate-900 mb-0.5">
                    PROVE SKILLS
                  </h3>
                  <p className="text-xs text-slate-500 mb-3">
                    Learn → Practice → Build → Prove
                  </p>

                  <div className="space-y-1.5 mb-4 flex-1">
                    <button
                      type="button"
                      onClick={() => navigate("/practice")}
                      className="w-full p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 hover:border-[#6D5CE7]/50 text-left transition cursor-pointer flex items-center justify-between group"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="w-5 h-5 rounded-md bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                          <FiActivity className="text-xs" />
                        </div>
                        <div className="min-w-0">
                          <strong className="text-xs font-bold text-slate-800 block truncate group-hover:text-[#6D5CE7]">
                            Practice Drills
                          </strong>
                          <span className="text-[9px] text-slate-400 block truncate">Timed MCQs</span>
                        </div>
                      </div>
                      <FiChevronRight className="text-slate-400 text-xs shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={() => navigate("/coding")}
                      className="w-full p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 hover:border-[#6D5CE7]/50 text-left transition cursor-pointer flex items-center justify-between group"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="w-5 h-5 rounded-md bg-indigo-50 text-[#6D5CE7] flex items-center justify-center shrink-0">
                          <FiCode className="text-xs" />
                        </div>
                        <div className="min-w-0">
                          <strong className="text-xs font-bold text-slate-800 block truncate group-hover:text-[#6D5CE7]">
                            Coding Arena
                          </strong>
                          <span className="text-[9px] text-slate-400 block truncate">Live code challenges</span>
                        </div>
                      </div>
                      <FiChevronRight className="text-slate-400 text-xs shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={() => navigate("/profile")}
                      className="w-full p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 hover:border-[#6D5CE7]/50 text-left transition cursor-pointer flex items-center justify-between group"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="w-5 h-5 rounded-md bg-purple-50 text-purple-700 flex items-center justify-center shrink-0">
                          <FiUserCheck className="text-xs" />
                        </div>
                        <div className="min-w-0">
                          <strong className="text-xs font-bold text-slate-800 block truncate group-hover:text-[#6D5CE7]">
                            Profile Proof
                          </strong>
                          <span className="text-[9px] text-slate-400 block truncate">Portfolio & GitHub</span>
                        </div>
                      </div>
                      <FiChevronRight className="text-slate-400 text-xs shrink-0" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => navigate(careerReadiness?.score == null ? "/dashboard" : "/profile")}
                    className="w-full mt-auto py-2 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition cursor-pointer text-center"
                  >
                    Open Assessments →
                  </button>
                </div>

                {/* STAGE 5: CAREER READY (Am I ready?) */}
                <div className="cf-journey-stage-card border-emerald-200 bg-emerald-50/20">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="cf-journey-badge bg-emerald-100 text-emerald-800 border border-emerald-200">
                      STAGE 5
                    </span>
                    <span className="text-[11px] font-semibold text-emerald-700">Am I ready?</span>
                  </div>

                  <h3 className="text-base font-bold text-slate-900 mb-0.5">
                    CAREER READY
                  </h3>
                  <p className="text-xs text-slate-500 mb-3">Readiness from Career Intelligence</p><div className="rounded-xl border border-slate-200 bg-white p-2 mb-4 flex-1"><div className="flex items-center justify-between text-[11px]"><span className="font-semibold text-slate-600">Readiness</span><span className="font-bold text-slate-800">{careerReadiness?.score != null ? `${careerReadiness.score}%` : "Complete assessment"}</span></div>{careerReadiness?.level && <p className="text-[11px] text-slate-500 mt-2">{careerReadiness.level}</p>}</div><button
                    type="button"
                    onClick={() => navigate(careerReadiness?.score == null ? "/dashboard" : "/profile")}
                    className="w-full mt-auto py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition cursor-pointer text-center"
                  >
                    {careerReadiness?.score == null ? "Complete Assessment" : "View Profile Evidence"}
                  </button>
                </div>
              </div>

              {/* View Full Curriculum Shortcut Link */}
              <div className="text-center pt-2">
                <button
                  type="button"
                  onClick={() => navigate("/learning")}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6D5CE7] hover:underline cursor-pointer"
                >
                  <FiBookOpen className="text-xs" />
                  <span>Open Learning Hub for lessons →</span>
                </button>
              </div>
            </div>
          </div>
      )}

      {/* 4. INTERACTIVE TOPIC DETAIL DRAWER (SLIDEOVER) */}
      {selectedTopic && (
        <>
          {/* Backdrop Scrim */}
          <div
            className="cf-roadmap-drawer-scrim"
            onClick={() => setSelectedTopic(null)}
          />

          {/* Drawer Container */}
          <aside
            role="dialog"
            aria-label={`Topic details: ${selectedTopic.name}`}
            className="cf-roadmap-drawer"
          >
            {/* Drawer Header */}
            <div className="p-5 border-b border-slate-200 flex items-start justify-between gap-3 bg-[#F8F9FC] shrink-0">
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#6D5CE7] block">
                  {selectedTopic.stageTitle || "CAREER MILESTONE"}
                </span>
                <h3 className="text-lg font-bold text-slate-900 mt-0.5">
                  {selectedTopic.name}
                </h3>
                <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                  {/* 4 Simple Skill States */}
                  {selectedTopic.status === "completed" && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 flex items-center gap-1">
                      <FiCheck className="text-xs" />
                      <span>Verified</span>
                    </span>
                  )}
                  {selectedTopic.status === "in_progress" && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#E0DBFD] text-[#6D5CE7] flex items-center gap-1">
                      <FiClock className="text-xs" />
                      <span>In Progress</span>
                    </span>
                  )}
                  {selectedTopic.status === "not_started" && selectedTopic.isSkillGap && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 flex items-center gap-1">
                      <FiAlertCircle className="text-xs" />
                      <span>Priority Gap</span>
                    </span>
                  )}
                  {selectedTopic.status === "not_started" && !selectedTopic.isSkillGap && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-200 text-slate-700 flex items-center gap-1">
                      <FiCircle className="text-xs" />
                      <span>Not Started</span>
                    </span>
                  )}

                  {/* Career Intelligence Tag */}
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600">
                    {selectedTopic.isSkillGap
                      ? "Identified Profile Gap"
                      : selectedTopic.isExistingSkill
                      ? "Verified Profile Skill"
                      : "Required for Target Role"}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedTopic(null)}
                aria-label="Close topic drawer"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition cursor-pointer"
              >
                <FiX className="text-base" />
              </button>
            </div>

            {/* Drawer Content */}
            <div className="p-5 space-y-6 flex-1 overflow-y-auto">
              {/* CareerForge Differentiator: Why this is on your roadmap */}
              <div className="rounded-2xl bg-[#F8F9FC] border border-slate-200 p-4 space-y-1.5">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <FiCompass className="text-[#6D5CE7]" /> Why this is on your roadmap
                </h4>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {selectedTopic.isSkillGap ? (
                    <>
                      <strong>{selectedTopic.name}</strong> was identified as a critical skill gap in your profile for{" "}
                      <strong>{targetRole || roadmap.targetRole || "target role"}</strong>. Closing this gap directly boosts your candidate match rating.
                    </>
                  ) : selectedTopic.isExistingSkill ? (
                    <>
                      <strong>{selectedTopic.name}</strong> is verified on your profile. Advancing through this milestone reinforces your production-grade portfolio evidence.
                    </>
                  ) : (
                    <>
                      Core prerequisite competency for <strong>{targetRole || roadmap.targetRole || "target role"}</strong>, directly evaluated during technical screens and system design rounds.
                    </>
                  )}
                </p>
              </div>

              {/* Connected CareerForge Actions */}
              <div className="space-y-2.5 pt-2">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  Practice & Learning Bridges
                </h4>
                <div className="grid grid-cols-1 gap-2">
                  <button
                    type="button"
                    onClick={() => navigate(`/learning?skill=${encodeURIComponent(selectedTopic.name)}`)}
                    className="w-full p-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 hover:border-[#6D5CE7] text-left transition cursor-pointer flex items-center justify-between"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-lg bg-[#F4F3FF] text-[#6D5CE7] flex items-center justify-center">
                        <FiBookOpen className="text-xs" />
                      </div>
                      <div>
                        <strong className="text-xs font-bold text-slate-900 block">
                          Learn in Learning Hub
                        </strong>
                        <span className="text-[10px] text-slate-500">
                          Interactive lessons, dynamic blueprints & curriculum
                        </span>
                      </div>
                    </div>
                    <FiArrowRight className="text-slate-400 text-xs" />
                  </button>

                  <button
                    type="button"
                    onClick={() => navigate(`/practice?skill=${encodeURIComponent(selectedTopic.name)}`)}
                    className="w-full p-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 hover:border-[#6D5CE7] text-left transition cursor-pointer flex items-center justify-between"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
                        <FiActivity className="text-xs" />
                      </div>
                      <div>
                        <strong className="text-xs font-bold text-slate-900 block">
                          Practice in Practice Center
                        </strong>
                        <span className="text-[10px] text-slate-500">
                          Topic drills, timed MCQs & assessment quizzes
                        </span>
                      </div>
                    </div>
                    <FiArrowRight className="text-slate-400 text-xs" />
                  </button>

                  <button
                    type="button"
                    onClick={() => navigate(`/coding?tag=${encodeURIComponent(selectedTopic.name)}`)}
                    className="w-full p-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 hover:border-[#6D5CE7] text-left transition cursor-pointer flex items-center justify-between"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center">
                        <FiCode className="text-xs" />
                      </div>
                      <div>
                        <strong className="text-xs font-bold text-slate-900 block">
                          Code in Coding Arena
                        </strong>
                        <span className="text-[10px] text-slate-500">
                          Live code execution & algorithmic challenges
                        </span>
                      </div>
                    </div>
                    <FiArrowRight className="text-slate-400 text-xs" />
                  </button>
                </div>
              </div>

              {/* Recommended Resources */}
              {selectedTopic.resources && selectedTopic.resources.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    Recommended Resources
                  </h4>
                  <ul className="space-y-1.5 text-xs text-slate-700">
                    {selectedTopic.resources.map((res, idx) => (
                      <li
                        key={idx}
                        className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/80 flex items-center justify-between"
                      >
                        <span className="truncate">{typeof res === "string" ? res : res.name || res.title}</span>
                        <FiExternalLink className="text-slate-400 text-xs shrink-0" />
                      </li>
                    ))}
                  </ul>
                </div>
              )}

            </div>
          </aside>
        </>
      )}
    </div>
  )
}

export default CareerRoadmap
