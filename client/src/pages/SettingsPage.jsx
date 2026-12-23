import { useState, useEffect } from "react"
import api from "../services/api"
import NotificationPreferencesPanel from "../components/settings/NotificationPreferencesPanel"
import {
  Card,
  Button,
  Badge,
  PageHeader,
  Alert,
} from "../components/ui/DesignSystem"
import {
  FiCpu,
  FiMoon,
  FiSun,
  FiBell,
  FiLock,
  FiDownload,
  FiTrash2,
  FiLogOut,
  FiChevronDown,
  FiChevronUp,
  FiShield,
} from "react-icons/fi"

function getSavedSettings() {
  try {
    return JSON.parse(localStorage.getItem("careerforge_settings")) || {}
  } catch {
    return {}
  }
}

function SettingsPage() {
  const [defaultAI, setDefaultAI] = useState(
    () => getSavedSettings().defaultAI || "Career Coach"
  )
  const [responseLength, setResponseLength] = useState(
    () => getSavedSettings().responseLength || "Detailed"
  )
  const [darkMode, setDarkMode] = useState(
    () => getSavedSettings().darkMode || false
  )
  const [emailNotifications, setEmailNotifications] = useState(
    () => getSavedSettings().emailNotifications ?? true
  )
  const [jobAlerts, setJobAlerts] = useState(
    () => getSavedSettings().jobAlerts ?? true
  )
  const [careerTips, setCareerTips] = useState(
    () => getSavedSettings().careerTips ?? true
  )
  const [interviewReminders, setInterviewReminders] = useState(
    () => getSavedSettings().interviewReminders ?? true
  )

  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showPasswordForm, setShowPasswordForm] = useState(false)
  const [passwordLoading, setPasswordLoading] = useState(false)
  const [feedback, setFeedback] = useState(null) // { tone: "emerald" | "rose" | "indigo", title, message }

  useEffect(() => {
    localStorage.setItem(
      "careerforge_settings",
      JSON.stringify({
        defaultAI,
        responseLength,
        darkMode,
        emailNotifications,
        jobAlerts,
        careerTips,
        interviewReminders,
      })
    )
  }, [
    defaultAI,
    responseLength,
    darkMode,
    emailNotifications,
    jobAlerts,
    careerTips,
    interviewReminders,
  ])

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add("dark")
    } else {
      document.documentElement.classList.remove("dark")
    }
  }, [darkMode])

  const handlePasswordUpdate = async (e) => {
    e.preventDefault()
    setFeedback(null)

    if (!currentPassword || !newPassword || !confirmPassword) {
      setFeedback({
        tone: "rose",
        title: "Incomplete Fields",
        message: "Please provide your current password and specify a new matching password.",
      })
      return
    }

    if (newPassword !== confirmPassword) {
      setFeedback({
        tone: "rose",
        title: "Password Mismatch",
        message: "New password and confirmation do not match.",
      })
      return
    }

    setPasswordLoading(true)
    try {
      const token = localStorage.getItem("careerforge_token")
      const { data } = await api.post(
        "/auth/change-password",
        { currentPassword, newPassword },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      )

      setFeedback({
        tone: "emerald",
        title: "Password Updated",
        message: data.message || "Your password has been changed successfully.",
      })
      setCurrentPassword("")
      setNewPassword("")
      setConfirmPassword("")
      setShowPasswordForm(false)
    } catch (error) {
      setFeedback({
        tone: "rose",
        title: "Update Failed",
        message:
          error.response?.data?.message ||
          error.message ||
          "Password update failed. Please verify your current password.",
      })
    } finally {
      setPasswordLoading(false)
    }
  }

  const handleExportData = () => {
    try {
      const data = {
        user: JSON.parse(localStorage.getItem("careerforge_user") || "{}"),
        settings: JSON.parse(localStorage.getItem("careerforge_settings") || "{}"),
        exportedAt: new Date().toISOString(),
      }

      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: "application/json",
      })
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = `careerforge-data-${Date.now()}.json`
      a.click()
      URL.revokeObjectURL(url)

      setFeedback({
        tone: "emerald",
        title: "Export Complete",
        message: "Your profile and configuration data has been downloaded.",
      })
    } catch {
      setFeedback({
        tone: "rose",
        title: "Export Failed",
        message: "Failed to compile your local data for export.",
      })
    }
  }

  const handleClearHistory = () => {
    localStorage.removeItem("careerforge_chats")
    setFeedback({
      tone: "indigo",
      title: "History Cleared",
      message: "Local conversation cache has been purged.",
    })
  }

  const handleLogout = () => {
    localStorage.removeItem("careerforge_token")
    localStorage.removeItem("careerforge_user")
    window.location.href = "/login"
  }

  const handleDeleteAccount = () => {
    const confirmDelete = window.confirm(
      "Are you sure you want to delete your local CareerForge session data? This cannot be undone."
    )
    if (confirmDelete) {
      localStorage.clear()
      window.location.href = "/login"
    }
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      <PageHeader
        eyebrow="System Configuration"
        title="Settings"
        description="Manage your assistant preferences, notification channels, security parameters, and data footprint."
      />

      {feedback && (
        <Alert
          tone={feedback.tone}
          title={feedback.title}
          message={feedback.message}
        />
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* AI Preferences */}
        <Card variant="default" className="p-6 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <div className="space-y-0.5">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2">
                <FiCpu className="text-indigo-600" /> AI Assistant Persona
              </h3>
              <p className="text-xs text-slate-500">
                Configure your primary intelligence agent behavior.
              </p>
            </div>
            <Badge tone="indigo" size="xs">Model Tuning</Badge>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Default Assistant Persona
              </label>
              <select
                value={defaultAI}
                onChange={(e) => setDefaultAI(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
              >
                <option>Career Coach</option>
                <option>Resume Expert</option>
                <option>Interview Coach</option>
                <option>Coding Assistant</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Response Detail Level
              </label>
              <select
                value={responseLength}
                onChange={(e) => setResponseLength(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
              >
                <option>Short (Concise key takeaways)</option>
                <option>Medium (Balanced analysis)</option>
                <option>Detailed (Exhaustive step-by-step guidance)</option>
              </select>
            </div>
          </div>
        </Card>

        {/* Appearance & Interface */}
        <Card variant="default" className="p-6 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <div className="space-y-0.5">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2">
                {darkMode ? <FiMoon className="text-purple-600" /> : <FiSun className="text-amber-500" />} Interface Theme
              </h3>
              <p className="text-xs text-slate-500">
                Customize the visual environment and contrast.
              </p>
            </div>
            <Badge tone="purple" size="xs">Workspace</Badge>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-900">Dark Mode Theme</p>
              <p className="text-[11px] text-slate-500">
                Switch between high-contrast light mode and dark palette.
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={darkMode}
                onChange={() => setDarkMode(!darkMode)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-200 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
            </label>
          </div>
        </Card>

        {/* Notifications */}
        <Card variant="default" className="p-6 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <div className="space-y-0.5">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2">
                <FiBell className="text-emerald-600" /> Notification Channels
              </h3>
              <p className="text-xs text-slate-500">
                Receive proactive job match alerts and interview prep reminders.
              </p>
            </div>
            <Badge tone="emerald" size="xs">Alerts</Badge>
          </div>

          <div className="space-y-3">
            {[
              { label: "Email Notifications", checked: emailNotifications, set: setEmailNotifications, desc: "Critical pipeline events and agent actions" },
              { label: "Job Opportunity Alerts", checked: jobAlerts, set: setJobAlerts, desc: "High-match incoming listings (>85% score)" },
              { label: "Weekly Career Roadmaps", checked: careerTips, set: setCareerTips, desc: "Milestone progression & skill recommendations" },
              { label: "Interview Preparation Reminders", checked: interviewReminders, set: setInterviewReminders, desc: "Upcoming interview drill prompts" },
            ].map((item, idx) => (
              <label key={idx} className="flex items-center justify-between p-3 rounded-xl bg-slate-50/70 border border-slate-200/60 cursor-pointer hover:bg-slate-50 transition">
                <div className="pr-4">
                  <span className="text-xs font-bold text-slate-900 block">{item.label}</span>
                  <span className="text-[11px] text-slate-500">{item.desc}</span>
                </div>
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={(e) => item.set(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
              </label>
            ))}
          </div>
        </Card>

        <NotificationPreferencesPanel />

        {/* Account & Security */}
        <Card variant="default" className="p-6 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <div className="space-y-0.5">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2">
                <FiLock className="text-rose-600" /> Account Security & Access
              </h3>
              <p className="text-xs text-slate-500">
                Update credentials and manage platform privacy.
              </p>
            </div>
            <Badge tone="rose" size="xs">Security</Badge>
          </div>

          <div className="space-y-3">
            {/* Change Password Collapsible */}
            <div className="rounded-xl border border-slate-200 p-4 space-y-3">
              <button
                type="button"
                onClick={() => setShowPasswordForm(!showPasswordForm)}
                className="flex w-full items-center justify-between text-xs font-bold text-slate-800 cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <FiShield className="text-indigo-600" /> Change Account Password
                </span>
                {showPasswordForm ? <FiChevronUp /> : <FiChevronDown />}
              </button>

              {showPasswordForm && (
                <form onSubmit={handlePasswordUpdate} className="space-y-2.5 pt-2 border-t border-slate-100">
                  <input
                    type="password"
                    placeholder="Current Password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-hidden"
                  />
                  <input
                    type="password"
                    placeholder="New Password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-hidden"
                  />
                  <input
                    type="password"
                    placeholder="Confirm New Password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-hidden"
                  />
                  <Button
                    type="submit"
                    variant="primary"
                    size="xs"
                    className="w-full"
                    disabled={passwordLoading}
                  >
                    {passwordLoading ? "Updating..." : "Update Password"}
                  </Button>
                </form>
              )}
            </div>

            {/* Export Data */}
            <button
              type="button"
              onClick={handleExportData}
              className="w-full flex items-center justify-between p-3 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <FiDownload className="text-indigo-600" /> Export Profile & Settings JSON
              </span>
              <span className="text-[10px] text-slate-400">Download</span>
            </button>

            {/* Clear Chat History */}
            <button
              type="button"
              onClick={handleClearHistory}
              className="w-full flex items-center justify-between p-3 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <FiTrash2 className="text-amber-600" /> Clear Local Chat Cache
              </span>
              <span className="text-[10px] text-slate-400">Purge</span>
            </button>

            {/* Logout */}
            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center justify-between p-3 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <FiLogOut className="text-slate-600" /> Sign Out of CareerForge
              </span>
              <span className="text-[10px] text-slate-400">End Session</span>
            </button>

            {/* Delete Account */}
            <button
              type="button"
              onClick={handleDeleteAccount}
              className="w-full flex items-center justify-between p-3 rounded-xl border border-rose-200 bg-rose-50/50 text-xs font-semibold text-rose-700 hover:bg-rose-50 transition cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <FiTrash2 className="text-rose-600" /> Reset Local State & Clear All Data
              </span>
              <span className="text-[10px] text-rose-500">Destructive</span>
            </button>
          </div>
        </Card>
      </div>
    </div>
  )
}

export default SettingsPage
