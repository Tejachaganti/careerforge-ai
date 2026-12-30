import { useState, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import api from "../services/api"
import { useAuth } from "../context/AuthContext"
import navigationService from "../services/navigation.service"
import NotificationPreferencesPanel from "../components/settings/NotificationPreferencesPanel"
import {
  getSavedSettings,
  getSavedDarkMode,
  persistThemePreference,
} from "../utils/theme"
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
  FiLock,
  FiDownload,
  FiTrash2,
  FiLogOut,
  FiChevronDown,
  FiChevronUp,
  FiShield,
  FiUser,
  FiEye,
  FiEyeOff,
  FiRotateCcw,
  FiSliders,
} from "react-icons/fi"

function SettingsPage() {
  const navigate = useNavigate()
  const { user, logout } = useAuth()

  const [defaultAI, setDefaultAI] = useState(
    () => getSavedSettings().defaultAI || "Career Coach"
  )
  const [responseLength, setResponseLength] = useState(
    () => getSavedSettings().responseLength || "Detailed"
  )
  const [darkMode, setDarkMode] = useState(() => getSavedDarkMode())

  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showCurrentPw, setShowCurrentPw] = useState(false)
  const [showNewPw, setShowNewPw] = useState(false)
  const [showPasswordForm, setShowPasswordForm] = useState(false)
  const [passwordLoading, setPasswordLoading] = useState(false)
  const [navResetting, setNavResetting] = useState(false)
  const [feedback, setFeedback] = useState(null)

  useEffect(() => {
    try {
      const prev = getSavedSettings()
      localStorage.setItem(
        "careerforge_settings",
        JSON.stringify({
          ...prev,
          defaultAI,
          responseLength,
          darkMode,
        })
      )
    } catch {
      // Ignore storage quota issues cleanly
    }
  }, [defaultAI, responseLength, darkMode])

  const handleThemeToggle = (nextDark) => {
    setDarkMode(nextDark)
    persistThemePreference(nextDark)
    setFeedback({
      tone: "indigo",
      title: nextDark ? "Dark Theme Enabled" : "Light Theme Enabled",
      message: nextDark
        ? "Switched workspace interface to the Premium Dark palette."
        : "Switched workspace interface to the high-contrast Light palette.",
    })
  }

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

    if (newPassword.length < 6) {
      setFeedback({
        tone: "rose",
        title: "Weak Password",
        message: "New password must be at least 6 characters long.",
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
        token ? { headers: { Authorization: `Bearer ${token}` } } : undefined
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

  const handleResetNavigation = async () => {
    setNavResetting(true)
    setFeedback(null)
    try {
      await navigationService.resetPreferences()
      setFeedback({
        tone: "emerald",
        title: "Navigation Restored",
        message: "Sidebar navigation order and visibility have been reset to defaults.",
      })
    } catch (error) {
      setFeedback({
        tone: "rose",
        title: "Reset Failed",
        message: error.response?.data?.message || "Could not reset sidebar preferences.",
      })
    } finally {
      setNavResetting(false)
    }
  }

  const handleExportData = () => {
    try {
      const data = {
        user: JSON.parse(localStorage.getItem("careerforge_user") || "{}"),
        settings: getSavedSettings(),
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
        message: "Your local profile summary and workspace preferences JSON has been downloaded.",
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
      message: "Local conversation cache has been cleared from this browser.",
    })
  }

  const handleLogout = () => {
    if (typeof logout === "function") {
      logout()
    } else {
      localStorage.removeItem("careerforge_token")
      localStorage.removeItem("careerforge_user")
    }
    navigate("/login", { replace: true })
  }

  const handleClearLocalSession = () => {
    const confirmReset = window.confirm(
      "Are you sure you want to clear your local CareerForge browser cache and sign out?"
    )
    if (confirmReset) {
      localStorage.clear()
      window.location.href = "/login"
    }
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      <PageHeader
        eyebrow="Workspace & Account Control"
        title="Settings"
        description="Manage your account, security credentials, theme contrast, alert delivery, privacy exports, and application defaults."
      />

      {feedback && (
        <Alert
          tone={feedback.tone}
          title={feedback.title}
          message={feedback.message}
        />
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* 1. Account Settings */}
        <Card variant="default" className="p-6 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <div className="space-y-0.5">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2">
                <FiUser className="text-indigo-600" /> Account Settings
              </h3>
              <p className="text-xs text-slate-500">
                Active signed-in workspace identity and session controls.
              </p>
            </div>
            <Badge tone="indigo" size="xs">Account</Badge>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
            <p className="text-xs font-bold text-slate-900">
              {user?.fullName || user?.name || "CareerForge Member"}
            </p>
            <p className="text-xs text-slate-500">
              {user?.email || "Authenticated browser session"}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => navigate("/profile")}
            >
              Edit Profile &amp; Preferences
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleLogout}
            >
              <FiLogOut className="mr-1.5" /> Sign Out
            </Button>
          </div>
        </Card>

        {/* 2. Appearance & Themes */}
        <Card variant="default" className="p-6 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <div className="space-y-0.5">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2">
                {darkMode ? <FiMoon className="text-purple-600" /> : <FiSun className="text-amber-500" />} Appearance &amp; Themes
              </h3>
              <p className="text-xs text-slate-500">
                Switch between Premium Dark and Light themes with consistent contrast.
              </p>
            </div>
            <Badge tone="purple" size="xs">Theme</Badge>
          </div>

          <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Interface Theme">
            <button
              type="button"
              role="radio"
              aria-checked={darkMode}
              onClick={() => handleThemeToggle(true)}
              className={`p-3.5 rounded-xl border text-left transition cursor-pointer flex items-center gap-2.5 ${
                darkMode
                  ? "border-indigo-500 bg-indigo-50 text-indigo-900"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300"
              }`}
            >
              <FiMoon className="shrink-0" />
              <div>
                <span className="text-xs font-bold block">Dark Mode</span>
                <span className="text-[10px] opacity-80">Default dark UI</span>
              </div>
            </button>

            <button
              type="button"
              role="radio"
              aria-checked={!darkMode}
              onClick={() => handleThemeToggle(false)}
              className={`p-3.5 rounded-xl border text-left transition cursor-pointer flex items-center gap-2.5 ${
                !darkMode
                  ? "border-indigo-500 bg-indigo-50 text-indigo-900"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300"
              }`}
            >
              <FiSun className="shrink-0" />
              <div>
                <span className="text-xs font-bold block">Light Mode</span>
                <span className="text-[10px] opacity-80">Bright daylight</span>
              </div>
            </button>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-900">Dark Mode Theme</p>
              <p className="text-[11px] text-slate-500">
                Quick toggle persisted in browser workspace settings.
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                aria-label="Dark Mode Theme"
                checked={darkMode}
                onChange={() => handleThemeToggle(!darkMode)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-200 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
            </label>
          </div>
        </Card>

        {/* 3. Application Preferences */}
        <Card variant="default" className="p-6 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <div className="space-y-0.5">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2">
                <FiSliders className="text-indigo-600" /> Application Preferences
              </h3>
              <p className="text-xs text-slate-500">
                Assistant defaults and navigation layout saved in your workspace.
              </p>
            </div>
            <Badge tone="blue" size="xs">Workspace</Badge>
          </div>

          <div className="space-y-4">
            <div>
              <label htmlFor="pref-default-ai" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Default Assistant Persona
              </label>
              <select
                id="pref-default-ai"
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
              <label htmlFor="pref-response-length" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Response Detail Level
              </label>
              <select
                id="pref-response-length"
                value={responseLength}
                onChange={(e) => setResponseLength(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
              >
                <option>Short (Concise key takeaways)</option>
                <option>Medium (Balanced analysis)</option>
                <option>Detailed (Exhaustive step-by-step guidance)</option>
              </select>
            </div>

            <button
              type="button"
              onClick={handleResetNavigation}
              disabled={navResetting}
              className="w-full flex items-center justify-between p-3 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer disabled:opacity-50"
            >
              <span className="flex items-center gap-2">
                <FiRotateCcw className="text-indigo-600" />
                {navResetting ? "Resetting Sidebar..." : "Reset Sidebar Navigation Layout"}
              </span>
              <span className="text-[10px] text-slate-400">Account Synced</span>
            </button>
          </div>
        </Card>

        {/* 4. Notification Preferences (Backend-Persisted) */}
        <NotificationPreferencesPanel />

        {/* 5. Security Settings */}
        <Card variant="default" className="p-6 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <div className="space-y-0.5">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2">
                <FiLock className="text-rose-600" /> Security Settings
              </h3>
              <p className="text-xs text-slate-500">
                Manage account password credentials and active browser authentication.
              </p>
            </div>
            <Badge tone="rose" size="xs">Security</Badge>
          </div>

          <div className="rounded-xl border border-slate-200 p-4 space-y-3">
            <button
              type="button"
              onClick={() => setShowPasswordForm(!showPasswordForm)}
              aria-expanded={showPasswordForm}
              className="flex w-full items-center justify-between text-xs font-bold text-slate-800 cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <FiShield className="text-indigo-600" /> Change Account Password
              </span>
              {showPasswordForm ? <FiChevronUp /> : <FiChevronDown />}
            </button>

            {showPasswordForm && (
              <form onSubmit={handlePasswordUpdate} className="space-y-2.5 pt-2 border-t border-slate-100">
                <div className="relative">
                  <input
                    type={showCurrentPw ? "text" : "password"}
                    placeholder="Current Password"
                    aria-label="Current Password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 pr-9 text-xs focus:border-indigo-500 focus:outline-hidden"
                  />
                  <button
                    type="button"
                    aria-label={showCurrentPw ? "Hide current password" : "Show current password"}
                    onClick={() => setShowCurrentPw((v) => !v)}
                    className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showCurrentPw ? <FiEyeOff /> : <FiEye />}
                  </button>
                </div>

                <div className="relative">
                  <input
                    type={showNewPw ? "text" : "password"}
                    placeholder="New Password (min 6 chars)"
                    aria-label="New Password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 pr-9 text-xs focus:border-indigo-500 focus:outline-hidden"
                  />
                  <button
                    type="button"
                    aria-label={showNewPw ? "Hide new password" : "Show new password"}
                    onClick={() => setShowNewPw((v) => !v)}
                    className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showNewPw ? <FiEyeOff /> : <FiEye />}
                  </button>
                </div>

                <input
                  type={showNewPw ? "text" : "password"}
                  placeholder="Confirm New Password"
                  aria-label="Confirm New Password"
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
        </Card>

        {/* 6. Privacy & Data Controls */}
        <Card variant="default" className="p-6 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <div className="space-y-0.5">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2">
                <FiCpu className="text-emerald-600" /> Privacy &amp; Data Controls
              </h3>
              <p className="text-xs text-slate-500">
                Export workspace settings or clear local browser conversation caches.
              </p>
            </div>
            <Badge tone="emerald" size="xs">Privacy</Badge>
          </div>

          <div className="space-y-3">
            <button
              type="button"
              onClick={handleExportData}
              className="w-full flex items-center justify-between p-3 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <FiDownload className="text-indigo-600" /> Export Profile &amp; Settings JSON
              </span>
              <span className="text-[10px] text-slate-400">Download</span>
            </button>

            <button
              type="button"
              onClick={handleClearHistory}
              className="w-full flex items-center justify-between p-3 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <FiTrash2 className="text-amber-600" /> Clear Local Chat Cache
              </span>
              <span className="text-[10px] text-slate-400">Browser Only</span>
            </button>

            <button
              type="button"
              onClick={handleClearLocalSession}
              className="w-full flex items-center justify-between p-3 rounded-xl border border-rose-200 bg-rose-50/50 text-xs font-semibold text-rose-700 hover:bg-rose-50 transition cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <FiTrash2 className="text-rose-600" /> Reset Local Browser Cache &amp; Sign Out
              </span>
              <span className="text-[10px] text-rose-500">Reset Session</span>
            </button>
          </div>
        </Card>
      </div>
    </div>
  )
}

export default SettingsPage
