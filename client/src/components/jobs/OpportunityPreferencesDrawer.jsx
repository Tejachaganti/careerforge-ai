import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import profileService from "../../services/profile.service";
import { Button, Badge, Alert } from "../ui/DesignSystem";
import { FiX, FiSave, FiSliders } from "react-icons/fi";

const DEFAULT_PREFS = {
  targetRoles: "",
  preferredLocations: "",
  workModePreference: "any",
  experienceLevel: "unspecified",
  yearsOfExperience: "",
  educationDegree: "",
  graduationYear: "",
  expectedSalaryMin: "",
  preferredEmploymentTypes: "",
  preferredCompanies: "",
};

const toCsv = (arr) => (Array.isArray(arr) ? arr.join(", ") : String(arr || ""));
const parseCsv = (str) =>
  String(str || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

export function OpportunityPreferencesDrawer({ isOpen, onClose, onSaved }) {
  const [form, setForm] = useState(DEFAULT_PREFS);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState(null);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    Promise.resolve().then(async () => {
      if (!active) return;
      setLoading(true);
      setStatus(null);
      try {
        const data = await profileService.getProfile();
        if (!active || !data) return;
        setForm({
          targetRoles: toCsv(data.targetRoles || (data.careerGoal ? [data.careerGoal] : [])),
          preferredLocations: toCsv(data.preferredLocations || (data.location ? [data.location] : [])),
          workModePreference: data.workModePreference || "any",
          experienceLevel: data.experienceLevel || "unspecified",
          yearsOfExperience: data.yearsOfExperience != null ? String(data.yearsOfExperience) : "",
          educationDegree: data.educationDegree || "",
          graduationYear: data.graduationYear != null ? String(data.graduationYear) : "",
          expectedSalaryMin: data.expectedSalaryMin != null ? String(data.expectedSalaryMin) : "",
          preferredEmploymentTypes: toCsv(data.preferredEmploymentTypes),
          preferredCompanies: toCsv(data.preferredCompanies),
        });
      } catch {
        // Keep form editable even if profile doesn't exist yet
      } finally {
        if (active) setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      setStatus(null);
      const payload = {
        targetRoles: parseCsv(form.targetRoles),
        preferredLocations: parseCsv(form.preferredLocations),
        workModePreference: form.workModePreference || "any",
        experienceLevel: form.experienceLevel || "unspecified",
        yearsOfExperience: form.yearsOfExperience !== "" ? Number(form.yearsOfExperience) : null,
        educationDegree: form.educationDegree.trim(),
        graduationYear: form.graduationYear !== "" ? Number(form.graduationYear) : null,
        expectedSalaryMin: form.expectedSalaryMin !== "" ? Number(form.expectedSalaryMin) : null,
        preferredEmploymentTypes: parseCsv(form.preferredEmploymentTypes),
        preferredCompanies: parseCsv(form.preferredCompanies),
      };
      const updated = await profileService.updateProfile(payload);
      setStatus({ type: "success", message: "Job discovery & eligibility preferences saved." });
      if (onSaved) onSaved(updated);
    } catch (err) {
      setStatus({
        type: "error",
        message: err?.response?.data?.message || err.message || "Could not save preferences.",
      });
    } finally {
      setSaving(false);
    }
  };

  const drawerNode = (
    <div className="cf-modal-portal">
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-xs">
      <div
        data-testid="opportunity-preferences-drawer"
        className="w-full max-w-lg h-full bg-white shadow-2xl overflow-y-auto p-6 flex flex-col justify-between space-y-6"
      >
        <div className="space-y-4">
          <div className="flex items-start justify-between border-b border-slate-100 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-indigo-600 flex items-center gap-1">
                  <FiSliders /> Candidate Fit Profile
                </span>
                <Badge tone="indigo" size="xs">
                  Drives Ranking &amp; Agent
                </Badge>
              </div>
              <h2 className="text-lg font-black text-slate-900 mt-1">
                Target Roles, Eligibility &amp; Preferences
              </h2>
            </div>
            <button
              type="button"
              data-testid="preferences-close-btn"
              onClick={onClose}
              className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            >
              <FiX className="text-lg" />
            </button>
          </div>

          {status && (
            <Alert
              tone={status.type === "success" ? "emerald" : "rose"}
              title={status.type === "success" ? "Preferences Updated" : "Update Error"}
              message={status.message}
            />
          )}

          {loading ? (
            <p className="text-xs text-slate-500">Loading your saved preferences...</p>
          ) : (
            <form id="opportunity-preferences-form" onSubmit={handleSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Target Roles (comma-separated)
                </label>
                <input
                  type="text"
                  data-testid="pref-target-roles"
                  value={form.targetRoles}
                  onChange={(e) => setForm({ ...form, targetRoles: e.target.value })}
                  placeholder="e.g. Backend Engineer, Full Stack Developer, Platform Engineer"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Preferred Locations (comma-separated)
                </label>
                <input
                  type="text"
                  data-testid="pref-locations"
                  value={form.preferredLocations}
                  onChange={(e) => setForm({ ...form, preferredLocations: e.target.value })}
                  placeholder="e.g. Remote, Bangalore, Hyderabad"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Work Mode</label>
                  <select
                    data-testid="pref-work-mode"
                    value={form.workModePreference}
                    onChange={(e) => setForm({ ...form, workModePreference: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900 bg-white"
                  >
                    <option value="any">Any Work Mode</option>
                    <option value="remote">Remote</option>
                    <option value="hybrid">Hybrid</option>
                    <option value="onsite">On-site</option>
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Experience Level</label>
                  <select
                    data-testid="pref-experience-level"
                    value={form.experienceLevel}
                    onChange={(e) => setForm({ ...form, experienceLevel: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900 bg-white"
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
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Years of Experience</label>
                  <input
                    type="number"
                    min="0"
                    max="60"
                    data-testid="pref-years-exp"
                    value={form.yearsOfExperience}
                    onChange={(e) => setForm({ ...form, yearsOfExperience: e.target.value })}
                    placeholder="e.g. 2"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Graduation Year</label>
                  <input
                    type="number"
                    min="1980"
                    max="2035"
                    data-testid="pref-graduation-year"
                    value={form.graduationYear}
                    onChange={(e) => setForm({ ...form, graduationYear: e.target.value })}
                    placeholder="e.g. 2025"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Education / Degree</label>
                  <input
                    type="text"
                    data-testid="pref-education"
                    value={form.educationDegree}
                    onChange={(e) => setForm({ ...form, educationDegree: e.target.value })}
                    placeholder="e.g. B.Tech Computer Science"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Min Expected Salary</label>
                  <input
                    type="number"
                    min="0"
                    data-testid="pref-salary-min"
                    value={form.expectedSalaryMin}
                    onChange={(e) => setForm({ ...form, expectedSalaryMin: e.target.value })}
                    placeholder="Annual figure (optional)"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Preferred Employment Types (comma-separated)
                </label>
                <input
                  type="text"
                  value={form.preferredEmploymentTypes}
                  onChange={(e) => setForm({ ...form, preferredEmploymentTypes: e.target.value })}
                  placeholder="e.g. full_time, internship, contract"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Target Official Employers (comma-separated)
                </label>
                <input
                  type="text"
                  value={form.preferredCompanies}
                  onChange={(e) => setForm({ ...form, preferredCompanies: e.target.value })}
                  placeholder="e.g. Stripe, OpenAI, Cloudflare, Figma"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900"
                />
              </div>
            </form>
          )}
        </div>

        <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2">
          <Button variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
          <Button
            type="submit"
            form="opportunity-preferences-form"
            variant="primary"
            size="sm"
            data-testid="pref-save-btn"
            disabled={saving || loading}
          >
            {saving ? "Saving..." : (
              <>
                <FiSave className="mr-1" /> Save Fit Preferences
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(drawerNode, document.body) : drawerNode;
}

export default OpportunityPreferencesDrawer;
