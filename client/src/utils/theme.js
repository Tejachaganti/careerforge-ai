const SETTINGS_KEY = "careerforge_settings";

export function getSavedSettings() {
  try {
    return JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {};
  } catch {
    return {};
  }
}

export function getSavedDarkMode() {
  const saved = getSavedSettings();
  if (typeof saved.darkMode === "boolean") {
    return saved.darkMode;
  }
  return true;
}

export function applyThemeClass(isDark) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.classList.toggle("dark", Boolean(isDark));
  root.classList.toggle("cf-light", !isDark);
  root.style.colorScheme = isDark ? "dark" : "light";
}

export function initTheme() {
  const isDark = getSavedDarkMode();
  applyThemeClass(isDark);
  return isDark;
}

export function persistThemePreference(isDark) {
  const next = { ...getSavedSettings(), darkMode: Boolean(isDark) };
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors cleanly
  }
  applyThemeClass(Boolean(isDark));
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("careerforge:theme-changed", { detail: { isDark: Boolean(isDark) } }));
  }
  return next;
}
