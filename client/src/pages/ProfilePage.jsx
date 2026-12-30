import { useState, useEffect } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import { useAuth } from "../context/AuthContext"
import api from "../services/api"
import profileService from "../services/profile.service"
import {
  Card,
  Button,
  Badge,
  PageHeader,
  Tabs,
  ProgressRing,
  Alert,
} from "../components/ui/DesignSystem"
import {
  FiUser,
  FiLinkedin,
  FiGithub,
  FiGlobe,
  FiCamera,
  FiSave,
  FiCheckCircle,
  FiAlertCircle,
  FiCode,
  FiAward,
  FiLayers,
  FiExternalLink,
  FiSearch,
  FiCheck,
  FiX,
  FiRefreshCw,
  FiBookOpen,
  FiFileText,
  FiBriefcase,
} from "react-icons/fi"

const defaultProfile = {
  fullName: "",
  email: "",
  phone: "",
  location: "",
  linkedin: "",
  github: "",
  portfolio: "",
  skills: "",
  careerGoal: "",
  profileImage: "",
  workModePreference: "any",
  experienceLevel: "unspecified",
  yearsOfExperience: "",
  educationDegree: "",
  graduationYear: "",
  expectedSalaryMin: "",
}

function ProfilePage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [profile, setProfile] = useState(defaultProfile)
  const [resumeSummary, setResumeSummary] = useState(null)
  const [activeTab, setActiveTab] = useState(() => {
    const tab = searchParams.get("tab")
    return ["overview", "evidence", "linkedin", "github", "portfolio"].includes(tab) ? tab : "overview"
  })
  const [saving, setSaving] = useState(false)
  const [saveStatus, setSaveStatus] = useState(null) // { type: "success" | "error", message: string }

  // Career Evidence Graph states
  const [evidence, setEvidence] = useState(null)
  const [evidenceLoading, setEvidenceLoading] = useState(false)
  const [evidenceError, setEvidenceError] = useState(null)
  const [selectedSkill, setSelectedSkill] = useState(null)
  const [skillSearch, setSkillSearch] = useState("")
  const [skillStrengthFilter, setSkillStrengthFilter] = useState("all")

  // Custom tool inputs for analyzer tabs
  const [linkedinLoading, setLinkedinLoading] = useState(false)
  const [linkedinError, setLinkedinError] = useState(null)
  const [linkedinResult, setLinkedinResult] = useState(null)

  const [githubLoading, setGithubLoading] = useState(false)
  const [githubError, setGithubError] = useState(null)
  const [githubResult, setGithubResult] = useState(null)

  const [portfolioLoading, setPortfolioLoading] = useState(false)
  const [portfolioError, setPortfolioError] = useState(null)
  const [portfolioResult, setPortfolioResult] = useState(null)
  const [linkedinUrl, setLinkedinUrl] = useState("")
  const [githubUser, setGithubUser] = useState("")
  const [portfolioUrl, setPortfolioUrl] = useState("")
  const [linkedinFallbackText, setLinkedinFallbackText] = useState("")
  const [showLinkedinFallback, setShowLinkedinFallback] = useState(false)

  const profileFields = [
    profile.fullName,
    profile.email,
    profile.phone,
    profile.location,
    profile.linkedin,
    profile.github,
    profile.portfolio,
    profile.skills,
    profile.careerGoal,
    profile.educationDegree,
    profile.graduationYear ? String(profile.graduationYear) : "",
    profile.experienceLevel && profile.experienceLevel !== "unspecified"
      ? profile.experienceLevel
      : "",
  ]

  const completedFields = profileFields.filter(
    (field) => field && String(field).trim() !== ""
  ).length

  const completionPercentage = Math.round(
    (completedFields / profileFields.length) * 100
  )

  useEffect(() => {
    const loadProfile = async () => {
      try {
        const { data } = await api.get("/profile")
        if (data) {
          setProfile({
            ...defaultProfile,
            ...data,
            fullName: data.fullName || user?.name || "",
            email: data.email || user?.email || "",
          })
          if (data.linkedin) setLinkedinUrl(data.linkedin)
          if (data.github) setGithubUser(data.github)
          if (data.portfolio) setPortfolioUrl(data.portfolio)
        } else if (user) {
          setProfile((prev) => ({
            ...prev,
            fullName: user.name || "",
            email: user.email || "",
          }))
        }
      } catch (error) {
        console.error("Failed to load profile:", error)
      }
    }

    loadProfile()

    const loadPastAnalyses = async () => {
      try {
        const [li, gh, pf, ev, rh] = await Promise.allSettled([
          profileService.getLinkedInAnalysis(),
          profileService.getGitHubAnalysis(),
          profileService.getPortfolioAnalysis(),
          profileService.getCareerEvidence(),
          api.get("/resume/history"),
        ])
        if (li.status === "fulfilled" && li.value) setLinkedinResult(li.value)
        if (gh.status === "fulfilled" && gh.value) setGithubResult(gh.value)
        if (pf.status === "fulfilled" && pf.value) setPortfolioResult(pf.value)
        if (ev.status === "fulfilled" && ev.value) setEvidence(ev.value)
        if (rh.status === "fulfilled" && rh.value?.data) {
          const payload = rh.value.data
          const list = Array.isArray(payload)
            ? payload
            : Array.isArray(payload.resumes)
            ? payload.resumes
            : Array.isArray(payload.items)
            ? payload.items
            : []
          if (list.length > 0) setResumeSummary(list[0])
        }
      } catch (e) {
        console.warn("Could not load past analyses:", e)
      }
    }
    loadPastAnalyses()
  }, [user])

  const loadCareerEvidence = async () => {
    try {
      setEvidenceLoading(true)
      setEvidenceError(null)
      const data = await profileService.getCareerEvidence()
      if (data) setEvidence(data)
    } catch {
      setEvidenceError("Failed to load career evidence graph.")
    } finally {
      setEvidenceLoading(false)
    }
  }


  const handleChange = (e) => {
    setProfile({
      ...profile,
      [e.target.name]: e.target.value,
    })
  }

  const handleImageUpload = (e) => {
    const file = e.target.files[0]
    if (!file) return

    const reader = new FileReader()
    reader.onloadend = () => {
      setProfile((prev) => ({
        ...prev,
        profileImage: reader.result,
      }))
    }
    reader.readAsDataURL(file)
  }

  const saveProfile = async () => {
    setSaving(true)
    setSaveStatus(null)
    try {
      await api.put("/profile", profile)
      setSaveStatus({
        type: "success",
        message: "Profile updated successfully! Career insights and roadmap will re-index.",
      })
      setTimeout(() => setSaveStatus(null), 4000)
    } catch (error) {
      console.error(error)
      setSaveStatus({
        type: "error",
        message:
          error.response?.data?.message ||
          error.message ||
          "Failed to save profile. Please check your network connection.",
      })
    } finally {
      setSaving(false)
    }
  }

  const handleAnalyzeLinkedIn = async (useFallback = false) => {
    if (!linkedinUrl.trim() && !linkedinFallbackText.trim()) return
    try {
      setLinkedinLoading(true)
      setLinkedinError(null)
      const res = await profileService.analyzeLinkedIn({
        profileUrl: linkedinUrl.trim(),
        fallbackText: useFallback || showLinkedinFallback ? linkedinFallbackText.trim() : "",
        careerGoal: profile.careerGoal,
        name: profile.fullName,
        skills: profile.skills
          ? typeof profile.skills === "string"
            ? profile.skills.split(",").map((s) => s.trim()).filter(Boolean)
            : profile.skills
          : [],
      })
      if (res) {
        setLinkedinResult(res)
        if (res.status === "BLOCKED") {
          setShowLinkedinFallback(true)
        }
        loadCareerEvidence()
      }
    } catch (err) {
      setLinkedinError(err?.response?.data?.message || err.message || "Failed to analyze LinkedIn profile.")
    } finally {
      setLinkedinLoading(false)
    }
  }

  const handleAnalyzeGitHub = async () => {
    if (!githubUser.trim()) return
    try {
      setGithubLoading(true)
      setGithubError(null)
      const res = await profileService.analyzeGitHub({
        githubUrl: githubUser.trim(),
      })
      if (res) {
        setGithubResult(res)
        loadCareerEvidence()
      }
    } catch (err) {
      setGithubError(err?.response?.data?.message || err.message || "Failed to scan GitHub profile.")
    } finally {
      setGithubLoading(false)
    }
  }

  const handleAnalyzePortfolio = async () => {
    if (!portfolioUrl.trim()) return
    try {
      setPortfolioLoading(true)
      setPortfolioError(null)
      const res = await profileService.analyzePortfolio({
        portfolioUrl: portfolioUrl.trim(),
        careerGoal: profile.careerGoal,
      })
      if (res) {
        setPortfolioResult(res)
        loadCareerEvidence()
      }
    } catch (err) {
      setPortfolioError(err?.response?.data?.message || err.message || "Failed to audit portfolio.")
    } finally {
      setPortfolioLoading(false)
    }
  }

  const tabs = [
    { id: "overview", label: "Profile Overview", icon: FiUser },
    { id: "evidence", label: "Career Evidence Graph", icon: FiLayers },
    { id: "linkedin", label: "LinkedIn Analyzer", icon: FiLinkedin },
    { id: "github", label: "GitHub Analyzer", icon: FiGithub },
    { id: "portfolio", label: "Portfolio Analyzer", icon: FiGlobe },
  ]


  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      <PageHeader
        eyebrow="Profile Intelligence"
        title="Profile Analyzer"
        description="Manage your verified professional identity, evaluate cross-platform recruiter footprints, and optimize profile discoverability."
        actions={
          <Button
            variant="primary"
            size="sm"
            onClick={saveProfile}
            disabled={saving}
          >
            <FiSave className="mr-1.5" />
            {saving ? "Saving Changes..." : "Save Profile"}
          </Button>
        }
      />

      {saveStatus && (
        <Alert
          tone={saveStatus.type === "success" ? "emerald" : "rose"}
          title={saveStatus.type === "success" ? "Profile Updated" : "Save Error"}
          message={saveStatus.message}
        />
      )}

      {/* Tabs */}
      <Tabs
        tabs={tabs}
        activeTab={activeTab}
        onChange={setActiveTab}
        variant="pills"
      />

      {/* TAB 1: OVERVIEW */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          {/* Top Row: Completion Gauge & Identity Summary */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Completion Gauge Card */}
            <Card variant="default" className="lg:col-span-4 p-6 flex flex-col items-center justify-center text-center space-y-4">
              <span className="text-xs font-black uppercase tracking-wider text-slate-400">
                Profile Completeness
              </span>
              <ProgressRing
                value={completionPercentage}
                size={110}
                strokeWidth={10}
                color={completionPercentage >= 80 ? "emerald" : completionPercentage >= 50 ? "indigo" : "amber"}
              />
              <div className="space-y-1">
                <p className="text-sm font-bold text-slate-900">
                  {completionPercentage === 100
                    ? "Fully Comprehensive Profile"
                    : `${profileFields.length - completedFields} attribute(s) remaining`}
                </p>
                <p className="text-xs text-slate-500 max-w-xs">
                  Adding verified skills, education, graduation year, and preferences improves ATS and Job Match precision.
                </p>
              </div>
            </Card>

            {/* Profile Avatar & Identity Card */}
            <Card variant="default" className="lg:col-span-8 p-6 space-y-5">
              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5">
                <div className="relative group">
                  {profile.profileImage ? (
                    <img
                      src={profile.profileImage}
                      alt="Profile"
                      className="h-24 w-24 rounded-2xl border-2 border-slate-200 object-cover shadow-xs"
                    />
                  ) : (
                    <div className="flex h-24 w-24 items-center justify-center rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-3xl font-black text-white shadow-xs">
                      {profile.fullName
                        ? profile.fullName.charAt(0).toUpperCase()
                        : user?.name ? user.name.charAt(0).toUpperCase() : "U"}
                    </div>
                  )}
                  <label className="absolute -bottom-2 -right-2 p-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white cursor-pointer shadow-md transition">
                    <FiCamera className="text-xs" />
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="space-y-1.5 text-center sm:text-left flex-1">
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                    <h2 className="text-xl font-bold text-slate-900">
                      {profile.fullName || user?.name || "CareerForge Member"}
                    </h2>
                    <Badge tone="indigo">Verified Member</Badge>
                  </div>
                  <p className="text-xs text-slate-500">
                    {profile.email || user?.email || "No email on record"}
                  </p>
                  <p className="text-xs text-slate-600 font-medium">
                    {profile.careerGoal ? `Target: ${profile.careerGoal}` : "No target role declared"}
                  </p>
                  <div className="flex flex-wrap justify-center sm:justify-start gap-1.5 pt-1">
                    {profile.educationDegree && (
                      <Badge tone="slate" size="xs">{profile.educationDegree}</Badge>
                    )}
                    {profile.graduationYear && (
                      <Badge tone="blue" size="xs">Class of {profile.graduationYear}</Badge>
                    )}
                    {profile.location && (
                      <Badge tone="purple" size="xs">{profile.location}</Badge>
                    )}
                  </div>
                </div>

                <Button
                  variant="primary"
                  size="sm"
                  onClick={saveProfile}
                  disabled={saving}
                >
                  <FiSave className="mr-1.5" />
                  {saving ? "Saving..." : "Save"}
                </Button>
              </div>

              {/* Strengths & Gaps Checklist */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-slate-100">
                <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200/80 space-y-1">
                  <span className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider flex items-center gap-1.5">
                    <FiCheckCircle className="text-emerald-600" /> Strengths
                  </span>
                  <ul className="text-xs text-emerald-900 space-y-0.5">
                    {profile.fullName && <li>• Full name & contact identity verified</li>}
                    {profile.skills && <li>• Technical skill baseline configured</li>}
                    {profile.careerGoal && <li>• Career trajectory & goal specified</li>}
                    {(!profile.fullName && !profile.skills && !profile.careerGoal) && (
                      <li className="text-slate-500 italic">Fill out basic details below to build strengths</li>
                    )}
                  </ul>
                </div>

                <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200/80 space-y-1">
                  <span className="text-[11px] font-bold text-amber-800 uppercase tracking-wider flex items-center gap-1.5">
                    <FiAlertCircle className="text-amber-600" /> Optimization Gaps
                  </span>
                  <ul className="text-xs text-amber-900 space-y-0.5">
                    {!profile.linkedin && <li>• Connect LinkedIn URL for network footprint</li>}
                    {!profile.github && <li>• Link GitHub profile for codebase proof</li>}
                    {!profile.portfolio && <li>• Add live Portfolio site for project showcase</li>}
                    {profile.linkedin && profile.github && profile.portfolio && (
                      <li className="text-emerald-700 font-medium">All social footprint links connected!</li>
                    )}
                  </ul>
                </div>
              </div>
            </Card>
          </div>

          {/* Resume Information Snapshot */}
          <Card variant="default" className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-600 shrink-0">
                <FiFileText className="text-base" />
              </div>
              <div className="space-y-0.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm font-bold text-slate-900">Resume Information</h3>
                  {resumeSummary?.ats?.score !== undefined && (
                    <Badge tone="emerald" size="xs">ATS {Math.round(resumeSummary.ats.score)}%</Badge>
                  )}
                </div>
                {resumeSummary ? (
                  <p className="text-xs text-slate-600">
                    Latest file: <strong className="text-slate-900">{resumeSummary.fileName || resumeSummary.title || "Uploaded Resume"}</strong>
                    {Array.isArray(resumeSummary.parsedData?.skills)
                      ? ` • ${resumeSummary.parsedData.skills.length} extracted skills`
                      : ""}
                  </p>
                ) : (
                  <p className="text-xs text-slate-500">
                    No analyzed resume on file yet. Upload a PDF or DOCX in Resume Analyzer to ground your profile.
                  </p>
                )}
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => navigate("/resume-analyzer")}
            >
              {resumeSummary ? "View in Resume Analyzer" : "Upload Resume"}
            </Button>
          </Card>

          {/* Form Fields Card */}
          <Card variant="default" className="p-6 space-y-6">
            <div>
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900">
                Personal Information &amp; Links
              </h3>
              <p className="text-xs text-slate-500">
                Feeds your Resume Tailoring, Job Matching, and Application Package generators.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  name="fullName"
                  placeholder="e.g. Alex Chen"
                  value={profile.fullName}
                  onChange={handleChange}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  name="email"
                  placeholder="e.g. alex.chen@example.com"
                  value={profile.email}
                  onChange={handleChange}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Phone Number
                </label>
                <input
                  type="tel"
                  name="phone"
                  placeholder="e.g. +1 (555) 019-2834"
                  value={profile.phone}
                  onChange={handleChange}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Location / Timezone
                </label>
                <input
                  type="text"
                  name="location"
                  placeholder="e.g. San Francisco, CA (Remote)"
                  value={profile.location}
                  onChange={handleChange}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  LinkedIn Profile URL
                </label>
                <div className="relative">
                  <FiLinkedin className="absolute left-3.5 top-3 text-slate-400 text-xs" />
                  <input
                    type="url"
                    name="linkedin"
                    placeholder="https://linkedin.com/in/username"
                    value={profile.linkedin}
                    onChange={handleChange}
                    className="w-full rounded-xl border border-slate-200 pl-9 pr-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  GitHub Profile URL
                </label>
                <div className="relative">
                  <FiGithub className="absolute left-3.5 top-3 text-slate-400 text-xs" />
                  <input
                    type="url"
                    name="github"
                    placeholder="https://github.com/username"
                    value={profile.github}
                    onChange={handleChange}
                    className="w-full rounded-xl border border-slate-200 pl-9 pr-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Personal Portfolio / Blog URL
                </label>
                <div className="relative">
                  <FiGlobe className="absolute left-3.5 top-3 text-slate-400 text-xs" />
                  <input
                    type="url"
                    name="portfolio"
                    placeholder="https://yourportfolio.dev"
                    value={profile.portfolio}
                    onChange={handleChange}
                    className="w-full rounded-xl border border-slate-200 pl-9 pr-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="md:col-span-2 pt-3 border-t border-slate-100">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                  <FiBriefcase className="text-indigo-600" /> Skills, Experience &amp; Career Preferences
                </h4>
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Target Role / Career Goal
                </label>
                <input
                  type="text"
                  name="careerGoal"
                  placeholder="e.g. Senior Full-Stack Engineer / Cloud Systems Architect"
                  value={profile.careerGoal}
                  onChange={handleChange}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Technical Skills &amp; Competencies (comma separated)
                </label>
                <textarea
                  name="skills"
                  rows={3}
                  placeholder="e.g. React, TypeScript, Node.js, Python, PostgreSQL, Docker, AWS, GraphQL"
                  value={profile.skills}
                  onChange={handleChange}
                  className="w-full rounded-xl border border-slate-200 p-3.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Work Mode Preference
                </label>
                <select
                  name="workModePreference"
                  value={profile.workModePreference || "any"}
                  onChange={handleChange}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs text-slate-900 bg-white focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
                >
                  <option value="any">Any Work Mode</option>
                  <option value="remote">Remote</option>
                  <option value="hybrid">Hybrid</option>
                  <option value="onsite">On-site</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Experience Level
                </label>
                <select
                  name="experienceLevel"
                  value={profile.experienceLevel || "unspecified"}
                  onChange={handleChange}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs text-slate-900 bg-white focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
                >
                  <option value="unspecified">Unspecified</option>
                  <option value="intern">Intern</option>
                  <option value="fresher">Fresher / New Grad</option>
                  <option value="entry">Entry (0-2 yrs)</option>
                  <option value="mid">Mid (3-5 yrs)</option>
                  <option value="senior">Senior (5+ yrs)</option>
                  <option value="lead">Lead / Staff</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Years of Experience
                </label>
                <input
                  type="number"
                  min="0"
                  max="60"
                  name="yearsOfExperience"
                  placeholder="e.g. 2"
                  value={profile.yearsOfExperience ?? ""}
                  onChange={handleChange}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div className="md:col-span-2 pt-3 border-t border-slate-100">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                  <FiBookOpen className="text-indigo-600" /> Education &amp; Compensation Preferences
                </h4>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Graduation Year
                </label>
                <input
                  type="number"
                  min="1980"
                  max="2035"
                  name="graduationYear"
                  placeholder="e.g. 2025"
                  value={profile.graduationYear ?? ""}
                  onChange={handleChange}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Education / Degree
                </label>
                <input
                  type="text"
                  name="educationDegree"
                  placeholder="e.g. B.Tech Computer Science"
                  value={profile.educationDegree || ""}
                  onChange={handleChange}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Minimum Expected Salary (Annual)
                </label>
                <input
                  type="number"
                  min="0"
                  name="expectedSalaryMin"
                  placeholder="Optional"
                  value={profile.expectedSalaryMin ?? ""}
                  onChange={handleChange}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
              <Button
                variant="primary"
                size="md"
                onClick={saveProfile}
                disabled={saving}
              >
                <FiSave className="mr-1.5" />
                {saving ? "Saving Changes..." : "Save Profile"}
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* TAB: CAREER EVIDENCE GRAPH */}
      {activeTab === "evidence" && (
        <div className="space-y-6">
          {evidenceError && (
            <Alert tone="rose" title="Evidence Graph Error" message={evidenceError} />
          )}

          {/* Section 1: Profile Health & Source Connection Overview */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Resume Card */}
            <Card variant="default" className="p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-lg bg-blue-50 text-blue-600">
                    <FiAward className="w-5 h-5" />
                  </div>
                  <span className="font-bold text-sm text-slate-800">Resume</span>
                </div>
                <Badge variant={evidence?.sources?.resume?.connected ? "success" : "neutral"} size="sm">
                  {evidence?.sources?.resume?.connected ? "Connected" : "Not Found"}
                </Badge>
              </div>
              <div className="text-xs text-slate-500 space-y-1">
                {evidence?.sources?.resume?.connected ? (
                  <>
                    <p className="font-medium text-slate-700 truncate">{evidence.sources.resume.fileName || "Uploaded Resume"}</p>
                    <p>ATS Score: <span className="font-semibold text-slate-800">{evidence.sources.resume.atsScore ?? "Audited"}</span></p>
                    <p>{evidence.sources.resume.skillsCount || 0} skills &middot; {evidence.sources.resume.projectsCount || 0} projects</p>
                  </>
                ) : (
                  <p className="text-slate-400">Upload a resume to index ATS credentials.</p>
                )}
              </div>
            </Card>

            {/* LinkedIn Card */}
            <Card variant="default" className="p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-lg bg-sky-50 text-sky-600">
                    <FiLinkedin className="w-5 h-5" />
                  </div>
                  <span className="font-bold text-sm text-slate-800">LinkedIn</span>
                </div>
                <Badge variant={evidence?.sources?.linkedin?.connected ? "success" : "neutral"} size="sm">
                  {evidence?.sources?.linkedin?.connected ? "Connected" : "Not Found"}
                </Badge>
              </div>
              <div className="text-xs text-slate-500 space-y-1">
                {evidence?.sources?.linkedin?.connected ? (
                  <>
                    <p className="font-medium text-slate-700 truncate">{evidence.sources.linkedin.headline || "Audited Profile"}</p>
                    <p>Score: <span className="font-semibold text-slate-800">{evidence.sources.linkedin.score ?? "Audited"}/100</span></p>
                    <p>{evidence.sources.linkedin.skillsCount || 0} verified profile skills</p>
                  </>
                ) : (
                  <p className="text-slate-400">Scan LinkedIn URL in analyzer tab.</p>
                )}
              </div>
            </Card>

            {/* GitHub Card */}
            <Card variant="default" className="p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-lg bg-slate-100 text-slate-800">
                    <FiGithub className="w-5 h-5" />
                  </div>
                  <span className="font-bold text-sm text-slate-800">GitHub</span>
                </div>
                <Badge variant={evidence?.sources?.github?.connected ? "success" : "neutral"} size="sm">
                  {evidence?.sources?.github?.connected ? "Connected" : "Not Found"}
                </Badge>
              </div>
              <div className="text-xs text-slate-500 space-y-1">
                {evidence?.sources?.github?.connected ? (
                  <>
                    <p className="font-medium text-slate-700">@{evidence.sources.github.username}</p>
                    <p>Score: <span className="font-semibold text-slate-800">{evidence.sources.github.score ?? "Audited"}/100</span></p>
                    <p>{evidence.sources.github.repoCount || 0} repos &middot; {evidence.sources.github.languagesCount || 0} languages</p>
                  </>
                ) : (
                  <p className="text-slate-400">Scan GitHub handle in analyzer tab.</p>
                )}
              </div>
            </Card>

            {/* Portfolio Card */}
            <Card variant="default" className="p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-lg bg-purple-50 text-purple-600">
                    <FiGlobe className="w-5 h-5" />
                  </div>
                  <span className="font-bold text-sm text-slate-800">Portfolio</span>
                </div>
                <Badge variant={evidence?.sources?.portfolio?.connected ? "success" : "neutral"} size="sm">
                  {evidence?.sources?.portfolio?.connected ? "Connected" : "Not Found"}
                </Badge>
              </div>
              <div className="text-xs text-slate-500 space-y-1">
                {evidence?.sources?.portfolio?.connected ? (
                  <>
                    <p className="font-medium text-slate-700 truncate">{evidence.sources.portfolio.url}</p>
                    <p>Score: <span className="font-semibold text-slate-800">{evidence.sources.portfolio.score ?? "Audited"}/100</span></p>
                    <p>{evidence.sources.portfolio.projectsCount || 0} audited showcase projects</p>
                  </>
                ) : (
                  <p className="text-slate-400">Audit portfolio site in analyzer tab.</p>
                )}
              </div>
            </Card>
          </div>

          {/* Section 2: Evidence Overview Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <Card variant="default" className="p-4 text-center border-l-4 border-l-emerald-500">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Strongly Supported</span>
              <p className="text-2xl font-black text-emerald-600 mt-1">{evidence?.summary?.stronglySupportedSkills || 0}</p>
              <p className="text-2xs text-slate-500 mt-0.5">3+ sources or code artifacts</p>
            </Card>

            <Card variant="default" className="p-4 text-center border-l-4 border-l-blue-500">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Supported</span>
              <p className="text-2xl font-black text-blue-600 mt-1">{evidence?.summary?.supportedSkills || 0}</p>
              <p className="text-2xs text-slate-500 mt-0.5">2 sources or project code</p>
            </Card>

            <Card variant="default" className="p-4 text-center border-l-4 border-l-amber-500">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Mentioned Only</span>
              <p className="text-2xl font-black text-amber-600 mt-1">{evidence?.summary?.mentionedSkills || 0}</p>
              <p className="text-2xs text-slate-500 mt-0.5">Self-claimed without code</p>
            </Card>

            <Card variant="default" className="p-4 text-center border-l-4 border-l-indigo-500">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Verified Projects</span>
              <p className="text-2xl font-black text-indigo-600 mt-1">{evidence?.summary?.totalProjects || 0}</p>
              <p className="text-2xs text-slate-500 mt-0.5">{evidence?.summary?.multiSourceProjects || 0} cross-validated</p>
            </Card>
          </div>

          {/* Section 3: Skill Evidence Table with Filtering */}
          <Card variant="default" className="p-6 space-y-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <FiLayers className="text-indigo-600" /> Evidence-Backed Skills Graph
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Click any skill to view supporting artifacts, repository proofs, and cross-source traceability.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                <div className="relative flex-1 sm:w-48">
                  <FiSearch className="absolute left-3 top-2.5 text-slate-400 text-xs" />
                  <input
                    type="text"
                    placeholder="Filter skills..."
                    value={skillSearch}
                    onChange={(e) => setSkillSearch(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 focus:border-indigo-500 focus:outline-hidden"
                  />
                </div>

                <select
                  value={skillStrengthFilter}
                  onChange={(e) => setSkillStrengthFilter(e.target.value)}
                  className="text-xs rounded-lg border border-slate-200 px-2 py-1.5 bg-white text-slate-700"
                >
                  <option value="all">All Strengths</option>
                  <option value="STRONGLY_SUPPORTED">Strongly Supported</option>
                  <option value="SUPPORTED">Supported</option>
                  <option value="MENTIONED">Mentioned Only</option>
                </select>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={loadCareerEvidence}
                  disabled={evidenceLoading}
                >
                  <FiRefreshCw className={`mr-1.5 ${evidenceLoading ? "animate-spin" : ""}`} />
                  Refresh
                </Button>
              </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="bg-slate-50 text-2xs font-bold uppercase tracking-wider text-slate-400 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">Skill / Competency</th>
                    <th className="py-2.5 px-3">Category</th>
                    <th className="py-2.5 px-3">Evidence Sources</th>
                    <th className="py-2.5 px-3">Strength Level</th>
                    <th className="py-2.5 px-3">Confidence</th>
                    <th className="py-2.5 px-3 text-right">Traceability</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(evidence?.skills || [])
                    .filter((s) => {
                      if (skillSearch && !s.skill.toLowerCase().includes(skillSearch.toLowerCase())) return false
                      if (skillStrengthFilter !== "all" && s.strength !== skillStrengthFilter) return false
                      return true
                    })
                    .map((item, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-3 font-semibold text-slate-900">{item.skill}</td>
                        <td className="py-3 px-3 capitalize">
                          <span className="inline-block px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-2xs font-medium">
                            {item.category.replace("_", " ")}
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {item.sources.map((src) => (
                              <span
                                key={src}
                                className={`inline-block px-2 py-0.5 rounded text-2xs font-bold uppercase tracking-wider ${
                                  src === "github" ? "bg-slate-800 text-white" :
                                  src === "portfolio" ? "bg-purple-100 text-purple-700" :
                                  src === "resume" ? "bg-blue-100 text-blue-700" :
                                  src === "linkedin" ? "bg-sky-100 text-sky-700" :
                                  "bg-slate-100 text-slate-600"
                                }`}
                              >
                                {src}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <Badge
                            variant={
                              item.strength === "STRONGLY_SUPPORTED" ? "success" :
                              item.strength === "SUPPORTED" ? "primary" :
                              item.strength === "MENTIONED" ? "warning" : "neutral"
                            }
                            size="sm"
                          >
                            {item.strength.replace("_", " ")}
                          </Badge>
                        </td>
                        <td className="py-3 px-3 font-mono font-medium text-slate-600">
                          {Math.round(item.confidence * 100)}%
                        </td>
                        <td className="py-3 px-3 text-right">
                          <Button
                            variant="ghost"
                            size="xs"
                            onClick={() => setSelectedSkill(item)}
                          >
                            Inspect Evidence
                          </Button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>

              {(!evidence?.skills || evidence.skills.length === 0) && (
                <div className="text-center py-8 text-slate-400 text-xs">
                  No evidence-backed skills found. Scan your LinkedIn, GitHub, or Portfolio in the adjacent tabs to populate this graph.
                </div>
              )}
            </div>
          </Card>

          {/* Section 4: Project Evidence Showcase (Part 7) */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <FiCode className="text-indigo-600" /> Cross-Source Project Evidence
                </h3>
                <p className="text-xs text-slate-500">
                  Deduplicated projects identified and corroborated across GitHub, Portfolio, and Resume.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {(evidence?.projects || []).map((p, idx) => (
                <Card key={idx} variant="default" className="p-4 space-y-3 flex flex-col justify-between">
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="font-bold text-sm text-slate-900 truncate">{p.name}</h4>
                      <Badge
                        variant={
                          p.evidenceStrength === "STRONGLY_SUPPORTED" ? "success" :
                          p.evidenceStrength === "SUPPORTED" ? "primary" : "neutral"
                        }
                        size="xs"
                      >
                        {p.evidenceStrength.replace("_", " ")}
                      </Badge>
                    </div>

                    <p className="text-xs text-slate-600 line-clamp-2">{p.description}</p>

                    <div className="flex flex-wrap gap-1 pt-1">
                      {p.technologies.slice(0, 5).map((tech, tIdx) => (
                        <span key={tIdx} className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-2xs font-medium">
                          {tech}
                        </span>
                      ))}
                      {p.technologies.length > 5 && (
                        <span className="text-2xs text-slate-400 self-center">+{p.technologies.length - 5} more</span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs">
                    <div className="flex items-center gap-1">
                      <span className="text-2xs text-slate-400">Corroborated by:</span>
                      {p.sources.map((s) => (
                        <span key={s} className="text-2xs font-bold text-slate-700 uppercase">
                          {s}
                        </span>
                      ))}
                    </div>

                    <div className="flex items-center gap-2">
                      {p.repositoryUrl && (
                        <a
                          href={p.repositoryUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-slate-700 hover:text-indigo-600 text-xs font-semibold flex items-center gap-0.5"
                        >
                          <FiGithub className="w-3.5 h-3.5" /> Code
                        </a>
                      )}
                      {p.liveUrl && (
                        <a
                          href={p.liveUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-indigo-600 hover:text-indigo-800 text-xs font-semibold flex items-center gap-0.5"
                        >
                          <FiExternalLink className="w-3.5 h-3.5" /> Demo
                        </a>
                      )}
                    </div>
                  </div>
                </Card>
              ))}

              {(!evidence?.projects || evidence.projects.length === 0) && (
                <div className="col-span-full py-8 text-center text-slate-400 text-xs">
                  No projects detected. Connect your GitHub or Portfolio to showcase your verified engineering artifacts.
                </div>
              )}
            </div>
          </div>

          {/* Section 5: Cross-Source Consistency & Contradictions (Part 6) */}
          {evidence?.contradictions?.length > 0 && (
            <Card variant="default" className="p-5 space-y-3 border-l-4 border-l-amber-500">
              <h4 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <FiAlertCircle className="text-amber-500" /> Cross-Source Observations
              </h4>
              <div className="space-y-2">
                {evidence.contradictions.map((c, idx) => (
                  <div key={idx} className="p-3 rounded-xl bg-amber-50/50 border border-amber-200/60 text-xs space-y-1">
                    <p className="font-medium text-amber-900">{c.message}</p>
                    {c.recommendation && (
                      <p className="text-amber-700 text-2xs">{c.recommendation}</p>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* Section 6: Actionable Recommendations & Bridge to Learning (Part 12 - 15) */}
          <Card variant="default" className="p-5 space-y-4">
            <h4 className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <FiBookOpen className="text-indigo-600" /> Evidence Strengthening Roadmap
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {(evidence?.gaps || []).map((gap, idx) => (
                <div key={idx} className="p-3 rounded-xl border border-slate-200 flex flex-col justify-between space-y-2">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-xs text-slate-900">{gap.skill}</span>
                      <Badge variant="warning" size="xs">Needs Proof</Badge>
                    </div>
                    <p className="text-xs text-slate-600 mt-1">{gap.reason}</p>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                    <span className="text-2xs text-slate-500">{gap.recommendation}</span>
                    <a
                      href={gap.actionLink || `/learning?skill=${encodeURIComponent(gap.skill)}`}
                      className="text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                    >
                      Start Learning &rarr;
                    </a>
                  </div>
                </div>
              ))}

              {(!evidence?.gaps || evidence.gaps.length === 0) && (
                <p className="text-xs text-slate-500 col-span-full py-2">
                  No urgent evidence gaps identified. Your demonstrated skills are backed by cross-source proof.
                </p>
              )}
            </div>
          </Card>

          {/* Drilldown Modal (Part 17) */}
          {selectedSkill && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
              <Card variant="default" className="w-full max-w-lg p-6 space-y-4 shadow-xl">
                <div className="flex items-start justify-between pb-3 border-b border-slate-100">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-lg font-black text-slate-900">{selectedSkill.skill}</h3>
                      <Badge
                        variant={
                          selectedSkill.strength === "STRONGLY_SUPPORTED" ? "success" :
                          selectedSkill.strength === "SUPPORTED" ? "primary" : "warning"
                        }
                        size="sm"
                      >
                        {selectedSkill.strength.replace("_", " ")}
                      </Badge>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Confidence Level: <span className="font-semibold text-slate-800">{Math.round(selectedSkill.confidence * 100)}%</span>
                    </p>
                  </div>

                  <button
                    onClick={() => setSelectedSkill(null)}
                    className="text-slate-400 hover:text-slate-600 text-sm p-1 cursor-pointer"
                  >
                    <FiX className="w-5 h-5" />
                  </button>
                </div>

                {/* Evidence Sources Checklist */}
                <div className="space-y-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Verified In Sources</span>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    {["resume", "github", "portfolio", "linkedin"].map((src) => {
                      const present = selectedSkill.sources.includes(src)
                      return (
                        <div
                          key={src}
                          className={`flex items-center gap-2 p-2 rounded-lg border ${
                            present ? "border-emerald-200 bg-emerald-50/50 text-emerald-800" : "border-slate-100 bg-slate-50 text-slate-400"
                          }`}
                        >
                          {present ? <FiCheck className="text-emerald-600 font-bold" /> : <FiX className="text-slate-300" />}
                          <span className="capitalize font-medium">{src}</span>
                        </div>
                      )
                    })}
                  </div>
                </div>

                {/* Specific Artifact Snippets */}
                <div className="space-y-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Supporting Evidence Snippets</span>
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {selectedSkill.evidence?.map((ev, idx) => (
                      <div key={idx} className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 text-xs">
                        <span className="font-bold uppercase tracking-wider text-2xs text-slate-500 mr-2">[{ev.source}]</span>
                        <span className="text-slate-700">{ev.detail}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex justify-end pt-3 border-t border-slate-100">
                  <Button variant="outline" size="sm" onClick={() => setSelectedSkill(null)}>
                    Close
                  </Button>
                </div>
              </Card>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: LINKEDIN ANALYZER */}
      {activeTab === "linkedin" && (

        <div className="space-y-6">
          {linkedinError && (
            <Alert tone="rose" title="LinkedIn Analysis Error" message={linkedinError} />
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Input Card (5 cols) */}
            <Card variant="default" className="lg:col-span-5 p-6 space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <div className="space-y-0.5">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2">
                    <FiLinkedin className="text-blue-600" /> LinkedIn URL Scanner
                  </h3>
                  <p className="text-xs text-slate-500">
                    Audit headline keywords, about summary impact, and recruiter visibility.
                  </p>
                </div>
                <Badge tone="emerald" size="xs">Live API</Badge>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    LinkedIn Profile URL
                  </label>
                  <input
                    type="url"
                    value={linkedinUrl}
                    onChange={(e) => setLinkedinUrl(e.target.value)}
                    placeholder="https://www.linkedin.com/in/username"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-hidden"
                  />
                </div>

                <Button
                  variant="primary"
                  className="w-full"
                  onClick={() => handleAnalyzeLinkedIn(false)}
                  disabled={linkedinLoading || !linkedinUrl.trim()}
                >
                  {linkedinLoading ? "Analyzing Profile..." : "Analyze LinkedIn Profile"}
                </Button>
                <p className="text-[11px] text-slate-400 text-center">
                  Scans profile completeness, career alignment, and recruiter search visibility.
                </p>

                {/* Safe Fallback Text Form */}
                <div className="pt-3 border-t border-slate-100 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700">Paste Profile Text</span>
                    <button
                      type="button"
                      onClick={() => setShowLinkedinFallback(!showLinkedinFallback)}
                      className="text-2xs text-indigo-600 hover:text-indigo-800 font-semibold cursor-pointer"
                    >
                      {showLinkedinFallback ? "Hide Form" : "Paste Text Form"}
                    </button>
                  </div>
                  {(showLinkedinFallback || linkedinResult?.status === "BLOCKED") && (
                    <div className="space-y-2 pt-1">
                      <textarea
                        rows={4}
                        value={linkedinFallbackText}
                        onChange={(e) => setLinkedinFallbackText(e.target.value)}
                        placeholder="Paste your LinkedIn Headline, About section, Experience, Skills, Education, and Projects here (e.g. Headline: Senior Engineer&#10;About: Experienced full stack dev&#10;Experience: Tech Corp - Lead Developer&#10;Skills: React, Node.js, Python)..."
                        className="w-full rounded-xl border border-slate-200 p-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-hidden"
                      />
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full"
                        onClick={() => handleAnalyzeLinkedIn(true)}
                        disabled={linkedinLoading || !linkedinFallbackText.trim()}
                      >
                        {linkedinLoading ? "Evaluating Pasted Text..." : "Analyze Pasted Profile Text"}
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            </Card>

            {/* Results or Heuristic Audit Checklist (7 cols) */}
            <Card variant="default" className="lg:col-span-7 p-6 space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2">
                  <FiAward className="text-indigo-600" /> {linkedinResult ? "LinkedIn Diagnostic Report" : "LinkedIn Optimization Checklist"}
                </h3>
                {linkedinResult && (
                  <Badge
                    tone={
                      linkedinResult.status === "BLOCKED"
                        ? "amber"
                        : linkedinResult.status === "PARTIAL"
                        ? "blue"
                        : linkedinResult.score >= 75
                        ? "emerald"
                        : linkedinResult.score >= 50
                        ? "amber"
                        : "rose"
                    }
                    size="xs"
                  >
                    {linkedinResult.status === "BLOCKED"
                      ? "Blocked by LinkedIn"
                      : linkedinResult.status === "PARTIAL"
                      ? "Partial Profile"
                      : (linkedinResult.level || "Analyzed")}
                  </Badge>
                )}
              </div>

              {linkedinResult ? (
                <div className="space-y-4 text-xs">
                  {/* Honest Blocked State Notice */}
                  {linkedinResult.status === "BLOCKED" && (
                    <div className="p-4 rounded-xl bg-amber-50/80 border border-amber-200 text-amber-900 space-y-2">
                      <div className="flex items-start gap-2">
                        <FiAlertCircle className="shrink-0 mt-0.5 text-amber-600 text-base" />
                        <div>
                          <p className="font-bold text-xs text-amber-950">LinkedIn Automated Access Restricted</p>
                          <p className="text-2xs font-semibold text-amber-900 mt-0.5">LinkedIn couldn't be accessed automatically.</p>
                          <p className="text-2xs text-amber-800 mt-1 leading-relaxed">
                            {linkedinResult.message || "LinkedIn does not expose enough public information for automated analysis."}
                          </p>
                          <p className="text-2xs text-amber-700 mt-1 font-semibold">
                            👉 Paste your public Headline, About section, Experience, or Skills into the fallback form to receive your complete diagnostic audit.
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Score KPI Row (only when genuine score is computed and not blocked) */}
                  {linkedinResult.status !== "BLOCKED" && linkedinResult.score !== null && linkedinResult.score !== undefined && (
                    <div className="grid grid-cols-3 gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-center">
                      <div>
                        <span className="text-[10px] uppercase font-bold text-slate-400">Score</span>
                        <p className="text-lg font-black text-indigo-600">{linkedinResult.score || 0}/100</p>
                      </div>
                      <div>
                        <span className="text-[10px] uppercase font-bold text-slate-400">Completeness</span>
                        <p className="text-lg font-black text-emerald-600">{linkedinResult.completeness?.score || 0}%</p>
                      </div>
                      <div>
                        <span className="text-[10px] uppercase font-bold text-slate-400">Alignment</span>
                        <p className="text-lg font-black text-blue-600">{linkedinResult.careerAlignment?.score || 0}%</p>
                      </div>
                    </div>
                  )}

                  {/* Strengths */}
                  {Array.isArray(linkedinResult.strengths) && linkedinResult.strengths.length > 0 && (
                    <div className="space-y-1.5">
                      <span className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">Strengths</span>
                      <div className="space-y-1">
                        {linkedinResult.strengths.map((s, idx) => (
                          <div key={idx} className="flex items-start gap-2 text-emerald-800 bg-emerald-50/70 p-2 rounded-lg border border-emerald-100">
                            <FiCheckCircle className="shrink-0 mt-0.5 text-emerald-600" />
                            <span>{s}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Recommendations */}
                  {Array.isArray(linkedinResult.recommendations) && linkedinResult.recommendations.length > 0 && (
                    <div className="space-y-1.5">
                      <span className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">Actionable Recommendations</span>
                      <div className="space-y-1">
                        {linkedinResult.recommendations.map((r, idx) => (
                          <div key={idx} className="flex items-start gap-2 text-slate-700 bg-slate-50 p-2 rounded-lg border border-slate-200">
                            <FiAward className="shrink-0 mt-0.5 text-indigo-600" />
                            <span>{r}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Evidence Bridge Action */}
                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                    <Button variant="ghost" size="xs" onClick={() => setActiveTab("evidence")}>
                      View in Career Evidence Graph &rarr;
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3 text-xs">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900">1. Headline Keyword Density</span>
                      <Badge tone="purple" size="xs">Recruiter Search</Badge>
                    </div>
                    <p className="text-slate-600 leading-relaxed">
                      Include primary technical stack and domain in your 220-character headline (e.g. <em>Senior Full-Stack Engineer | React, Node.js, Cloud</em>).
                    </p>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900">2. About Section First 3 Lines</span>
                      <Badge tone="indigo" size="xs">Fold Engagement</Badge>
                    </div>
                    <p className="text-slate-600 leading-relaxed">
                      Recruiters see only the first 3 lines before clicking "see more". Hook them immediately with your core value proposition and career trajectory.
                    </p>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900">3. Featured Project Proof</span>
                      <Badge tone="emerald" size="xs">Proof of Work</Badge>
                    </div>
                    <p className="text-slate-600 leading-relaxed">
                      Feature at least 2 high-impact GitHub repositories, live demo links, or technical publications directly in your Featured section.
                    </p>
                  </div>
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* TAB 3: GITHUB ANALYZER */}
      {activeTab === "github" && (
        <div className="space-y-6">
          {githubError && (
            <Alert tone="rose" title="GitHub Scanner Error" message={githubError} />
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Input Card (5 cols) */}
            <Card variant="default" className="lg:col-span-5 p-6 space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <div className="space-y-0.5">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2">
                    <FiGithub className="text-slate-900" /> GitHub Repository Scanner
                  </h3>
                  <p className="text-xs text-slate-500">
                    Analyze public repositories, languages, commit cadence, and PR activity.
                  </p>
                </div>
                <Badge tone="emerald" size="xs">Live API</Badge>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    GitHub Username / URL
                  </label>
                  <input
                    type="text"
                    value={githubUser}
                    onChange={(e) => setGithubUser(e.target.value)}
                    placeholder="e.g. torvalds or https://github.com/torvalds"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-hidden"
                  />
                </div>

                <Button
                  variant="primary"
                  className="w-full"
                  onClick={handleAnalyzeGitHub}
                  disabled={githubLoading || !githubUser.trim()}
                >
                  {githubLoading ? "Scanning Repositories..." : "Scan Repositories"}
                </Button>
                <p className="text-[11px] text-slate-400 text-center">
                  Live GitHub repository audit measuring code quality, documentation, and cadence.
                </p>
              </div>
            </Card>

            {/* Results or GitHub Audit Criteria (7 cols) */}
            <Card variant="default" className="lg:col-span-7 p-6 space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2">
                  <FiCode className="text-emerald-600" /> {githubResult ? "Engineering Footprint Report" : "Engineering Footprint Criteria"}
                </h3>
                {githubResult && (
                  <Badge tone={githubResult.score >= 75 ? "emerald" : githubResult.score >= 50 ? "amber" : "rose"} size="xs">
                    {githubResult.level || "Scanned"}
                  </Badge>
                )}
              </div>

              {githubResult ? (
                <div className="space-y-4 text-xs">
                  {/* Repo Stats Row */}
                  <div className="grid grid-cols-4 gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-center">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400">Score</span>
                      <p className="text-lg font-black text-indigo-600">{githubResult.score || 0}/100</p>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400">Repos</span>
                      <p className="text-lg font-black text-slate-800">{githubResult.repositoryStats?.total || 0}</p>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400">Stars</span>
                      <p className="text-lg font-black text-amber-600">{githubResult.repositoryStats?.totalStars || 0}</p>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400">Documented</span>
                      <p className="text-lg font-black text-emerald-600">{githubResult.repositoryStats?.documented || 0}</p>
                    </div>
                  </div>

                  {/* Languages */}
                  {Array.isArray(githubResult.languages) && githubResult.languages.length > 0 && (
                    <div className="space-y-1.5">
                      <span className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">Top Languages</span>
                      <div className="flex flex-wrap gap-1.5">
                        {githubResult.languages.map((l, idx) => (
                          <span key={idx} className="px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-100 text-[11px] font-semibold text-indigo-700">
                            {l.name} {l.percentage ? "(" + l.percentage + "%)" : ""}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Strengths */}
                  {Array.isArray(githubResult.strengths) && githubResult.strengths.length > 0 && (
                    <div className="space-y-1.5">
                      <span className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">Strengths</span>
                      <div className="space-y-1">
                        {githubResult.strengths.map((s, idx) => (
                          <div key={idx} className="flex items-start gap-2 text-emerald-800 bg-emerald-50/70 p-2 rounded-lg border border-emerald-100">
                            <FiCheckCircle className="shrink-0 mt-0.5 text-emerald-600" />
                            <span>{s}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Recommendations */}
                  {Array.isArray(githubResult.recommendations) && githubResult.recommendations.length > 0 && (
                    <div className="space-y-1.5">
                      <span className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">Recommendations</span>
                      <div className="space-y-1">
                        {githubResult.recommendations.map((r, idx) => (
                          <div key={idx} className="flex items-start gap-2 text-slate-700 bg-slate-50 p-2 rounded-lg border border-slate-200">
                            <FiAward className="shrink-0 mt-0.5 text-indigo-600" />
                            <span>{r}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Technologies */}
                  {Array.isArray(githubResult.technologies) && githubResult.technologies.length > 0 && (
                    <div className="space-y-1.5">
                      <span className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">Technologies Detected</span>
                      <div className="flex flex-wrap gap-1.5">
                        {githubResult.technologies.slice(0, 10).map((t, idx) => (
                          <span key={idx} className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-2xs font-semibold">
                            {t}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Actions */}
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                    <a
                      href={`https://github.com/${githubResult.username || githubUser}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900 text-xs font-semibold"
                    >
                      <FiExternalLink /> Open GitHub Profile
                    </a>
                    <Button variant="ghost" size="xs" onClick={() => setActiveTab("evidence")}>
                      View in Career Evidence Graph &rarr;
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3 text-xs">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900">1. Pinned Repositories with Comprehensive READMEs</span>
                      <Badge tone="emerald" size="xs">Documentation</Badge>
                    </div>
                    <p className="text-slate-600 leading-relaxed">
                      Senior engineering reviewers look for architectural diagrams, setup instructions, and architecture decisions in pinned project READMEs.
                    </p>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900">2. Commit Consistency & Message Quality</span>
                      <Badge tone="indigo" size="xs">Cadence</Badge>
                    </div>
                    <p className="text-slate-600 leading-relaxed">
                      Consistent contribution graphs demonstrate continuous learning. Prefer conventional commit formats (feat:, fix:, chore:).
                    </p>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900">3. Test Coverage & CI/CD Pipelines</span>
                      <Badge tone="purple" size="xs">Reliability</Badge>
                    </div>
                    <p className="text-slate-600 leading-relaxed">
                      Repositories equipped with GitHub Actions, automated tests, and linting passes indicate production-ready engineering standards.
                    </p>
                  </div>
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* TAB 4: PORTFOLIO ANALYZER */}
      {activeTab === "portfolio" && (
        <div className="space-y-6">
          {portfolioError && (
            <Alert tone="rose" title="Portfolio Audit Error" message={portfolioError} />
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Input Card (5 cols) */}
            <Card variant="default" className="lg:col-span-5 p-6 space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <div className="space-y-0.5">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2">
                    <FiGlobe className="text-purple-600" /> Portfolio Site Crawler
                  </h3>
                  <p className="text-xs text-slate-500">
                    Audit mobile responsiveness, performance scores, and case study clarity.
                  </p>
                </div>
                <Badge tone="emerald" size="xs">Live API</Badge>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Live Portfolio URL
                  </label>
                  <input
                    type="url"
                    value={portfolioUrl}
                    onChange={(e) => setPortfolioUrl(e.target.value)}
                    placeholder="https://yourportfolio.dev"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-hidden"
                  />
                </div>

                <Button
                  variant="primary"
                  className="w-full"
                  onClick={handleAnalyzePortfolio}
                  disabled={portfolioLoading || !portfolioUrl.trim()}
                >
                  {portfolioLoading ? "Auditing Portfolio..." : "Audit Portfolio"}
                </Button>
                <p className="text-[11px] text-slate-400 text-center">
                  Live portfolio analysis checking case studies, technical depth, and responsiveness.
                </p>
              </div>
            </Card>

            {/* Results or Portfolio Best Practices Checklist (7 cols) */}
            <Card variant="default" className="lg:col-span-7 p-6 space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2">
                  <FiLayers className="text-purple-600" /> {portfolioResult ? "Portfolio Diagnostic Report" : "Portfolio Audit Checklist"}
                </h3>
                {portfolioResult && (
                  <Badge
                    tone={
                      portfolioResult.status === "PARTIAL"
                        ? "amber"
                        : portfolioResult.score >= 75
                        ? "emerald"
                        : portfolioResult.score >= 50
                        ? "amber"
                        : "rose"
                    }
                    size="xs"
                  >
                    {portfolioResult.status === "PARTIAL" ? "Partial Analysis" : (portfolioResult.level || "Audited")}
                  </Badge>
                )}
              </div>

              {portfolioResult ? (
                <div className="space-y-4 text-xs">
                  {/* Partial Client-Rendered Notice */}
                  {portfolioResult.status === "PARTIAL" && (
                    <div className="p-3.5 rounded-xl bg-amber-50/80 border border-amber-200 text-amber-900 space-y-1">
                      <div className="flex items-start gap-2">
                        <FiAlertCircle className="shrink-0 mt-0.5 text-amber-600 text-base" />
                        <div>
                          <p className="font-bold text-xs">Partial Client-Side Analysis</p>
                          <p className="text-2xs text-amber-800 mt-0.5 leading-relaxed">
                            {portfolioResult.message || "Portfolio site was reached, but project components rely heavily on client-side JavaScript rendering."}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Score KPI Row */}
                  <div className="grid grid-cols-3 gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-center">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400">Score</span>
                      <p className="text-lg font-black text-indigo-600">{portfolioResult.score || 0}/100</p>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400">Completeness</span>
                      <p className="text-lg font-black text-emerald-600">{portfolioResult.completeness?.score || 0}%</p>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400">Project Quality</span>
                      <p className="text-lg font-black text-purple-600">{portfolioResult.projectQuality?.score || 0}%</p>
                    </div>
                  </div>

                  {/* Detected Sections */}
                  {portfolioResult.sections && (
                    <div className="space-y-1.5">
                      <span className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">Sections Detected</span>
                      <div className="flex flex-wrap gap-1.5">
                        {Object.entries(portfolioResult.sections).map(([sec, detected]) => (
                          <span key={sec} className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold capitalize ${detected ? "bg-emerald-50 text-emerald-800 border-emerald-200" : "bg-slate-50 text-slate-400 border-slate-200"}`}>
                            {sec}: {detected ? "✓ Found" : "Missing"}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Strengths */}
                  {Array.isArray(portfolioResult.strengths) && portfolioResult.strengths.length > 0 && (
                    <div className="space-y-1.5">
                      <span className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">Strengths</span>
                      <div className="space-y-1">
                        {portfolioResult.strengths.map((s, idx) => (
                          <div key={idx} className="flex items-start gap-2 text-emerald-800 bg-emerald-50/70 p-2 rounded-lg border border-emerald-100">
                            <FiCheckCircle className="shrink-0 mt-0.5 text-emerald-600" />
                            <span>{s}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Recommendations */}
                  {Array.isArray(portfolioResult.recommendations) && portfolioResult.recommendations.length > 0 && (
                    <div className="space-y-1.5">
                      <span className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">Recommendations</span>
                      <div className="space-y-1">
                        {portfolioResult.recommendations.map((r, idx) => (
                          <div key={idx} className="flex items-start gap-2 text-slate-700 bg-slate-50 p-2 rounded-lg border border-slate-200">
                            <FiAward className="shrink-0 mt-0.5 text-indigo-600" />
                            <span>{r}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Extracted Projects */}
                  {Array.isArray(portfolioResult.projects) && portfolioResult.projects.length > 0 && (
                    <div className="space-y-1.5">
                      <span className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">
                        Extracted Projects ({portfolioResult.projects.length})
                      </span>
                      <div className="space-y-2">
                        {portfolioResult.projects.slice(0, 3).map((p, idx) => (
                          <div key={idx} className="p-2.5 rounded-lg border border-slate-200 bg-white space-y-1">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-slate-900 text-xs">{p.name}</span>
                              <div className="flex items-center gap-2">
                                {p.githubUrl && (
                                  <a
                                    href={p.githubUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-2xs text-slate-600 hover:text-indigo-600 font-semibold flex items-center gap-0.5"
                                  >
                                    <FiGithub className="w-3 h-3" /> Code
                                  </a>
                                )}
                                {p.liveUrl && (
                                  <a
                                    href={p.liveUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-2xs text-indigo-600 hover:text-indigo-800 font-semibold flex items-center gap-0.5"
                                  >
                                    <FiExternalLink className="w-3 h-3" /> Demo
                                  </a>
                                )}
                              </div>
                            </div>
                            {p.description && (
                              <p className="text-2xs text-slate-600 line-clamp-2">{p.description}</p>
                            )}
                            {p.technologies?.length > 0 && (
                              <div className="flex flex-wrap gap-1 pt-0.5">
                                {p.technologies.map((t, tidx) => (
                                  <span key={tidx} className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-3xs font-medium">
                                    {t}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Detected Technologies */}
                  {Array.isArray(portfolioResult.technologies) && portfolioResult.technologies.length > 0 && (
                    <div className="space-y-1.5">
                      <span className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">Technologies Detected</span>
                      <div className="flex flex-wrap gap-1.5">
                        {portfolioResult.technologies.slice(0, 10).map((t, idx) => (
                          <span key={idx} className="px-2 py-0.5 rounded-md bg-purple-50 text-purple-700 border border-purple-100 text-2xs font-semibold">
                            {t}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Evidence Bridge Action */}
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                    <a
                      href={portfolioResult.portfolioUrl || portfolioUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900 text-xs font-semibold"
                    >
                      <FiExternalLink /> Visit Live Site
                    </a>
                    <Button variant="ghost" size="xs" onClick={() => setActiveTab("evidence")}>
                      View in Career Evidence Graph &rarr;
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3 text-xs">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900">1. Case Study Structure (Problem, Solution, Impact)</span>
                      <Badge tone="indigo" size="xs">Case Studies</Badge>
                    </div>
                    <p className="text-slate-600 leading-relaxed">
                      Don't just post screenshots; articulate the business problem, technical hurdles, architecture tradeoffs, and concrete performance metrics.
                    </p>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900">2. Mobile Viewport & Touch Optimization</span>
                      <Badge tone="emerald" size="xs">Responsiveness</Badge>
                    </div>
                    <p className="text-slate-600 leading-relaxed">
                      Over 50% of hiring managers open candidate portfolios on mobile devices. Ensure fluid layouts and readable typography across all screen widths.
                    </p>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900">3. Working Live Demos & Fast TTFB</span>
                      <Badge tone="purple" size="xs">Performance</Badge>
                    </div>
                    <p className="text-slate-600 leading-relaxed">
                      Verify all project external links are active with 0 broken 404s, and aim for sub-1.5s First Contentful Paint.
                    </p>
                  </div>
                </div>
              )}
            </Card>
          </div>
        </div>
      )}
    </div>
  )
}

export default ProfilePage
