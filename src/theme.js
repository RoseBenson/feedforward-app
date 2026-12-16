// Themes: follow the device, or choose Light, Dark or High contrast. The choice is kept in this browser only.
export const THEMES = { auto: "Follow my device", light: "Light", dark: "Dark", contrast: "High contrast" };
const KEY = "feedforward.theme";
export const getTheme = () => { try { const t = localStorage.getItem(KEY); return Object.hasOwn(THEMES, t) ? t : "auto"; } catch { return "auto"; } };
export function setTheme(t) {
  if (!Object.hasOwn(THEMES, t)) t = "auto"; try { localStorage.setItem(KEY, t); } catch { /* storage blocked: the theme lasts for this visit */ }
  if (t === "auto") delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t;
}
export const applyTheme = () => setTheme(getTheme());
