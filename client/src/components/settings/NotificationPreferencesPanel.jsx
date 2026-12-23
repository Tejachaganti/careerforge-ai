import { useEffect, useState } from "react";
import api from "../../services/api";

const DEFAULTS = {
  jobAlertsEnabled: true,
  careerRecommendationsEnabled: true,
  jobAlertFrequency: "daily",
  channels: { inApp: true, webPush: true },
  quietHours: { enabled: false, start: "22:00", end: "08:00", timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC" },
};

export default function NotificationPreferencesPanel() {
  const [preferences, setPreferences] = useState(DEFAULTS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/notifications/preferences")
      .then(({ data }) => setPreferences({ ...DEFAULTS, ...data, channels: { ...DEFAULTS.channels, ...data?.channels }, quietHours: { ...DEFAULTS.quietHours, ...data?.quietHours } }))
      .catch(() => setError("Could not load saved notification preferences."))
      .finally(() => setLoading(false));
  }, []);

  const save = async (patch) => {
    const previous = preferences;
    const next = { ...preferences, ...patch };
    setPreferences(next);
    setSaving(true);
    setError("");
    try {
      const { data } = await api.put("/notifications/preferences", patch);
      setPreferences({ ...DEFAULTS, ...data, channels: { ...DEFAULTS.channels, ...data?.channels }, quietHours: { ...DEFAULTS.quietHours, ...data?.quietHours } });
    } catch (err) {
      setPreferences(previous);
      setError(err.response?.data?.message || "Could not save notification preferences.");
    } finally { setSaving(false); }
  };

  const toggle = (label, checked, onChange) => (
    <label className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 p-3">
      <span className="text-sm text-slate-700">{label}</span>
      <input type="checkbox" checked={checked} disabled={loading || saving} onChange={(event) => onChange(event.target.checked)} className="h-4 w-4 accent-indigo-600" />
    </label>
  );

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
      <div>
        <h3 className="font-semibold text-slate-900">Saved alert delivery</h3>
        <p className="text-xs text-slate-500 mt-1">These settings are stored with your account and apply across your devices.</p>
      </div>
      {toggle("Job alerts", preferences.jobAlertsEnabled, (value) => save({ jobAlertsEnabled: value }))}
      {toggle("Career recommendations", preferences.careerRecommendationsEnabled, (value) => save({ careerRecommendationsEnabled: value }))}
      <label className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 p-3 text-sm text-slate-700">
        Job alert frequency
        <select disabled={loading || saving} value={preferences.jobAlertFrequency} onChange={(event) => save({ jobAlertFrequency: event.target.value })} className="rounded-lg border border-slate-300 px-2 py-1">
          <option value="daily">Daily</option><option value="weekly">Weekly</option>
        </select>
      </label>
      {toggle("In-app notifications", preferences.channels.inApp, (value) => save({ channels: { inApp: value } }))}
      {toggle("Browser push notifications", preferences.channels.webPush, (value) => save({ channels: { webPush: value } }))}
      {toggle("Quiet hours for browser push", preferences.quietHours.enabled, (value) => save({ quietHours: { ...preferences.quietHours, enabled: value } }))}
      {preferences.quietHours.enabled && <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <label className="text-xs text-slate-600">Start<input type="time" value={preferences.quietHours.start} onChange={(event) => save({ quietHours: { ...preferences.quietHours, start: event.target.value } })} className="mt-1 block w-full rounded-lg border border-slate-300 p-2" /></label>
        <label className="text-xs text-slate-600">End<input type="time" value={preferences.quietHours.end} onChange={(event) => save({ quietHours: { ...preferences.quietHours, end: event.target.value } })} className="mt-1 block w-full rounded-lg border border-slate-300 p-2" /></label>
        <label className="text-xs text-slate-600">Timezone<input value={preferences.quietHours.timezone} onChange={(event) => setPreferences((current) => ({ ...current, quietHours: { ...current.quietHours, timezone: event.target.value } }))} onBlur={() => save({ quietHours: preferences.quietHours })} className="mt-1 block w-full rounded-lg border border-slate-300 p-2" /></label>
      </div>}
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
    </section>
  );
}
