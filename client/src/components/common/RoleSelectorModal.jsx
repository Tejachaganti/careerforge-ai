import { useState } from "react"
import { FiX, FiCheck, FiBriefcase } from "react-icons/fi"
import api from "../../services/api"
import { Button } from "../ui/DesignSystem"

const POPULAR_ROLES = [
  "Frontend Developer",
  "Backend Developer",
  "Full Stack Developer",
  "Python Developer",
  "Software Engineer",
  "Data Analyst",
  "QA Engineer",
  "DevOps Engineer",
  "Mobile Developer",
]

function RoleSelectorModal({ isOpen, onClose, currentRole, onRoleUpdated }) {
  const [selectedRole, setSelectedRole] = useState(currentRole || "")
  const [customRole, setCustomRole] = useState("")
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState("")

  if (!isOpen) return null

  const handleSave = async (roleToSave) => {
    const finalRole = (roleToSave || selectedRole || customRole || "").trim()
    if (!finalRole) {
      setError("Please choose or enter a target role.")
      return
    }

    try {
      setIsSaving(true)
      setError("")
      await api.put("/profile", { careerGoal: finalRole, targetRole: finalRole })
      if (onRoleUpdated) {
        onRoleUpdated(finalRole)
      }
      onClose()
    } catch (err) {
      setError(err?.response?.data?.message || err.message || "Failed to update target role.")
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-3xl bg-white p-6 md:p-8 shadow-2xl space-y-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 font-bold">
              <FiBriefcase />
            </div>
            <div>
              <h3 className="text-lg font-black text-slate-900">Choose Your Target Role</h3>
              <p className="text-xs text-slate-500">Calibrates your roadmap, practice questions, and readiness score.</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 cursor-pointer p-1"
          >
            <FiX className="text-xl" />
          </button>
        </div>

        {error && (
          <div className="rounded-xl bg-rose-50 p-3 text-xs text-rose-700 font-medium border border-rose-200">
            {error}
          </div>
        )}

        <div className="space-y-3">
          <label className="text-xs font-black uppercase tracking-wider text-slate-400 block">
            Popular Career Tracks
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {POPULAR_ROLES.map((role) => {
              const isSelected = selectedRole === role
              return (
                <button
                  key={role}
                  type="button"
                  onClick={() => {
                    setSelectedRole(role)
                    setCustomRole("")
                  }}
                  className={`flex items-center justify-between rounded-xl p-3 text-left text-xs font-bold transition cursor-pointer border ${
                    isSelected
                      ? "border-indigo-600 bg-indigo-50/80 text-indigo-900 shadow-xs ring-2 ring-indigo-500/20"
                      : "border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-700"
                  }`}
                >
                  <span className="truncate">{role}</span>
                  {isSelected && <FiCheck className="text-indigo-600 shrink-0 ml-1" />}
                </button>
              )
            })}
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-700 block">Or Enter a Custom Role Title</label>
          <input
            type="text"
            placeholder="e.g. AI Engineer, Site Reliability Engineer..."
            value={customRole}
            onChange={(e) => {
              setCustomRole(e.target.value)
              setSelectedRole(e.target.value)
            }}
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs md:text-sm text-slate-900 outline-none focus:ring-2 focus:ring-indigo-600"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
          <Button variant="ghost" size="sm" onClick={onClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => handleSave(customRole || selectedRole)}
            disabled={isSaving || (!selectedRole && !customRole)}
          >
            {isSaving ? "Saving Role…" : "Apply Target Role"}
          </Button>
        </div>
      </div>
    </div>
  )
}

export default RoleSelectorModal
