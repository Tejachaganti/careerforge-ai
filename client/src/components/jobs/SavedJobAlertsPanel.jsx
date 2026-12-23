import { useCallback, useEffect, useState } from "react";
import { FiBell, FiEdit2, FiPause, FiPlay, FiPlus, FiRefreshCw, FiTrash2, FiX } from "react-icons/fi";
import jobAlertsService from "../../services/jobAlerts.service";

const EMPTY = { title: "", keywords: "", skills: "", location: "", workMode: "all", experienceLevel: "all", employmentType: "all", minMatchScore: "", frequency: "daily" };
const toInput = (alert) => ({
  ...EMPTY,
  title: alert.criteria.title,
  keywords: (alert.criteria.keywords || []).join(", "),
  skills: (alert.criteria.skills || []).join(", "),
  location: alert.criteria.location || "",
  workMode: alert.criteria.workMode || "all",
  experienceLevel: alert.criteria.experienceLevel || "all",
  employmentType: alert.criteria.employmentType || "all",
  minMatchScore: alert.criteria.minMatchScore ?? "",
  frequency: alert.frequency || "daily",
});
const splitList = (value) => value.split(",").map((item) => item.trim()).filter(Boolean);
const humanize = (value) => value.replaceAll("_", " ");

export default function SavedJobAlertsPanel() {
  const [alerts, setAlerts] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [expanded, setExpanded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(() => jobAlertsService.list(), []);

  useEffect(() => {
    let active = true;
    load()
      .then((items) => { if (active) setAlerts(items); })
      .catch((err) => { if (active) setError(err.response?.data?.message || "Could not load saved job alerts."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [load]);

  const startCreate = () => { setEditingId(null); setForm(EMPTY); setExpanded(true); setError(""); };
  const startEdit = (alert) => { setEditingId(alert._id); setForm(toInput(alert)); setExpanded(true); setError(""); };
  const cancelEdit = () => { setEditingId(null); setForm(EMPTY); setExpanded(false); setError(""); };
  const setField = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    const payload = {
      frequency: form.frequency,
      criteria: {
        title: form.title,
        keywords: splitList(form.keywords),
        skills: splitList(form.skills),
        location: form.location,
        workMode: form.workMode,
        experienceLevel: form.experienceLevel,
        employmentType: form.employmentType,
        minMatchScore: form.minMatchScore === "" ? null : Number(form.minMatchScore),
      },
    };
    try {
      if (editingId) await jobAlertsService.update(editingId, payload);
      else await jobAlertsService.create(payload);
      cancelEdit();
      setAlerts(await load());
    } catch (err) {
      setError(err.response?.data?.message || "Could not save this job alert.");
    } finally { setSaving(false); }
  };

  const toggleStatus = async (alert) => {
    setError("");
    try {
      if (alert.status === "active") await jobAlertsService.pause(alert._id);
      else await jobAlertsService.resume(alert._id);
      setAlerts(await load());
    } catch (err) { setError(err.response?.data?.message || "Could not update this alert."); }
  };

  const remove = async (alert) => {
    setError("");
    try { await jobAlertsService.remove(alert._id); setAlerts(await load()); }
    catch (err) { setError(err.response?.data?.message || "Could not delete this alert."); }
  };

  return (
    <section className="mb-6 rounded-2xl border border-indigo-100 bg-white p-4 shadow-sm sm:p-5" aria-labelledby="saved-job-alerts-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 rounded-xl bg-indigo-50 p-2 text-indigo-600"><FiBell /></span>
          <div>
            <h2 id="saved-job-alerts-title" className="text-sm font-bold text-slate-900">Saved job alerts</h2>
            <p className="mt-0.5 text-xs text-slate-500">Adzuna searches, matched against your criteria. Checks run through the background worker.</p>
          </div>
        </div>
        <button type="button" onClick={startCreate} className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-bold text-white hover:bg-indigo-700"><FiPlus /> Create alert</button>
      </div>

      {error && <p role="alert" className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>}
      {loading ? <div className="flex items-center gap-2 py-6 text-xs text-slate-500"><FiRefreshCw className="animate-spin" /> Loading alerts…</div> : alerts.length === 0 ? (
        <div className="mt-4 rounded-xl border border-dashed border-slate-200 px-4 py-5 text-center text-xs text-slate-500">No saved job alerts yet. Add a role to start checking Adzuna for matching listings.</div>
      ) : (
        <ul className="mt-4 divide-y divide-slate-100">
          {alerts.map((alert) => (
            <li key={alert._id} className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="truncate text-xs font-bold text-slate-800">{alert.criteria.title}</h3>
                  <span className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${alert.status === "active" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{alert.status}</span>
                  <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[9px] font-semibold capitalize text-indigo-700">{alert.frequency}</span>
                </div>
                <p className="mt-1 truncate text-[10px] text-slate-500">
                  {[alert.criteria.location, alert.criteria.workMode !== "all" && humanize(alert.criteria.workMode), alert.criteria.experienceLevel !== "all" && humanize(alert.criteria.experienceLevel), alert.criteria.employmentType !== "all" && humanize(alert.criteria.employmentType), alert.criteria.minMatchScore != null && `${alert.criteria.minMatchScore}%+ match`].filter(Boolean).join(" · ") || "All locations · Any workplace"}
                </p>
                <p className="mt-1 text-[10px] text-slate-400">{alert.lastCheckedAt ? `Last checked ${new Date(alert.lastCheckedAt).toLocaleString()}` : "Waiting for the first scheduled check"}{alert.lastError ? ` · ${alert.lastError}` : ""}</p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button type="button" onClick={() => startEdit(alert)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label={`Edit ${alert.criteria.title}`} title="Edit"><FiEdit2 /></button>
                <button type="button" onClick={() => toggleStatus(alert)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label={`${alert.status === "active" ? "Pause" : "Resume"} ${alert.criteria.title}`} title={alert.status === "active" ? "Pause" : "Resume"}>{alert.status === "active" ? <FiPause /> : <FiPlay />}</button>
                <button type="button" onClick={() => remove(alert)} className="rounded-lg p-2 text-rose-500 hover:bg-rose-50" aria-label={`Delete ${alert.criteria.title}`} title="Delete"><FiTrash2 /></button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {expanded && (
        <form onSubmit={submit} className="mt-4 grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-[10px] font-semibold text-slate-600 sm:col-span-2">Role or job title<input required maxLength={120} value={form.title} onChange={setField("title")} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800" placeholder="e.g. Backend Engineer" /></label>
          <label className="text-[10px] font-semibold text-slate-600">Keywords<input value={form.keywords} onChange={setField("keywords")} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs" placeholder="Node.js, platform" /></label>
          <label className="text-[10px] font-semibold text-slate-600">Skills<input value={form.skills} onChange={setField("skills")} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs" placeholder="React, PostgreSQL" /></label>
          <label className="text-[10px] font-semibold text-slate-600">Location<input value={form.location} onChange={setField("location")} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs" placeholder="Bengaluru, remote" /></label>
          {[["workMode", "Workplace", [["all", "Any"], ["remote", "Remote"], ["hybrid", "Hybrid"], ["onsite", "On-site"]]], ["experienceLevel", "Experience", [["all", "Any"], ["entry", "Entry"], ["mid", "Mid-level"], ["senior", "Senior"]]], ["employmentType", "Employment", [["all", "Any"], ["full_time", "Full-time"], ["part_time", "Part-time"], ["contract", "Contract"], ["permanent", "Permanent"]]], ["frequency", "Frequency", [["daily", "Daily"], ["weekly", "Weekly"]]]].map(([field, label, options]) => (
            <label key={field} className="text-[10px] font-semibold text-slate-600">{label}<select value={form[field]} onChange={setField(field)} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs">{options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select></label>
          ))}
          <label className="text-[10px] font-semibold text-slate-600">Minimum profile match<input type="number" min="0" max="100" value={form.minMatchScore} onChange={setField("minMatchScore")} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs" placeholder="Optional, 0–100" /></label>
          <p className="text-[10px] leading-relaxed text-slate-500 sm:col-span-2 lg:col-span-4">Adzuna applies title, keywords, location, and employment type at search time. Workplace and experience are filtered from the returned listing text; they may be unspecified by the provider. Match threshold uses CareerForge’s existing profile skill score.</p>
          <div className="flex justify-end gap-2 sm:col-span-2 lg:col-span-4">
            <button type="button" onClick={cancelEdit} className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-200"><FiX /> Cancel</button>
            <button type="submit" disabled={saving} className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-bold text-white disabled:opacity-50">{saving ? "Saving…" : editingId ? "Save changes" : "Save alert"}</button>
          </div>
        </form>
      )}
    </section>
  );
}
