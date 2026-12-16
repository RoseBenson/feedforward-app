// Print options for every printable sheet: a system font stack, size, spacing, tinted paper, alignment and the height of ruled answer
// lines. Pure: it only turns a saved preference into CSS custom properties. No DOM, no storage.
export const FONTS = {
  serif: ["Serif (the default)", 'Iowan Old Style, "Palatino Linotype", Palatino, Georgia, "Times New Roman", serif'],
  sans: ["Clear sans-serif", 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif'],
  arial: ["Arial or Helvetica", 'Arial, Helvetica, "Liberation Sans", sans-serif'],
  verdana: ["Verdana or Tahoma (wide letters)", 'Verdana, Tahoma, "DejaVu Sans", Geneva, sans-serif'],
  friendly: ["Rounded and friendly", '"Trebuchet MS", "Comic Sans MS", "Comic Neue", "Segoe UI", sans-serif'],
  mono: ["Monospace", 'ui-monospace, "Cascadia Mono", Consolas, "Courier New", monospace'],
};
export const PAPERS = { white: ["White", "#ffffff"], cream: ["Cream", "#fbf3dc"], blue: ["Pale blue", "#e3f0fb"], green: ["Pale green", "#e4f4e4"] };
export const LINE_SIZES = { small: ["Small (narrow ruled lines)", "1.7rem"], medium: ["Medium", "2.2rem"], large: ["Large (for bigger handwriting)", "3rem"] };
export const PRINT_DEFAULT = { font: "serif", size: 11, line: 1.5, spacing: 0, paper: "white", left: false, noItalic: false, lines: "medium" };
export const DYSLEXIA_PRESET = { font: "verdana", size: 13, line: 1.9, spacing: 0.06, paper: "cream", left: true, noItalic: true, lines: "large" };
const num = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n * 100) / 100)) : d; };
export function cleanPrint(p) {
  const o = p && typeof p === "object" && !Array.isArray(p) ? p : {}; const d = PRINT_DEFAULT;
  return { font: Object.hasOwn(FONTS, o.font) ? o.font : d.font, size: num(o.size, 9, 24, d.size), line: num(o.line, 1.2, 2.4, d.line), spacing: num(o.spacing, 0, 0.16, d.spacing),
    paper: Object.hasOwn(PAPERS, o.paper) ? o.paper : d.paper, left: o.left === true, noItalic: o.noItalic === true, lines: Object.hasOwn(LINE_SIZES, o.lines) ? o.lines : d.lines };
}
/** The CSS custom properties for a print preference, keyed by property name. */
export function printVars(prefs) {
  const p = cleanPrint(prefs);
  return { "--pp-font": FONTS[p.font][1], "--pp-size": `${p.size}pt`, "--pp-line": String(p.line), "--pp-spacing": `${p.spacing}em`, "--pp-paper": PAPERS[p.paper][1], "--pp-align": p.left ? "left" : "start", "--pp-style": p.noItalic ? "normal" : "italic", "--pp-rule": LINE_SIZES[p.lines][1] };
}
export const isDyslexiaPreset = (prefs) => { const p = cleanPrint(prefs); return Object.keys(DYSLEXIA_PRESET).every((k) => p[k] === DYSLEXIA_PRESET[k]); };
/** Reads a stored preference (a JSON string, possibly damaged) safely. */
export function parsePrefs(text) { try { return cleanPrint(JSON.parse(String(text ?? "null"))); } catch { return cleanPrint(null); } }
