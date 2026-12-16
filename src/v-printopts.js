// The "Print options" panel shown above every printable sheet. Choices are saved on this device (not in your data or backups) and are
// applied to each sheet as CSS custom properties, so what you see is what prints.
import { ctx } from "./ctx.js";
import { h, put, field } from "./ui.js";
import { FONTS, PAPERS, LINE_SIZES, PRINT_DEFAULT, DYSLEXIA_PRESET, cleanPrint, printVars, isDyslexiaPreset, parsePrefs } from "./printprefs.js";

const KEY = "feedforward.print";
export const getPrint = () => { try { return parsePrefs(localStorage.getItem(KEY)); } catch { return cleanPrint(null); } };
const savePrint = (p) => { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* storage blocked: the choice lasts for this visit */ } };
export function applyPrint(el, p = getPrint()) { for (const [k, v] of Object.entries(printVars(p))) el.style.setProperty(k, v); el.classList.toggle("pp-left", p.left); el.classList.toggle("pp-noital", p.noItalic); }
/** `sheets()` returns the sheet elements currently on the page, so a change reaches all of them. */
export function printOptions(sheets) {
  const box = h("details", { class: "card printopts noprint" }); let cur = getPrint();
  const set = (patch, say) => { cur = cleanPrint({ ...cur, ...patch }); savePrint(cur); for (const s of sheets()) applyPrint(s, cur); if (say) ctx.say(say); };
  function paint() {
    const sel = (id, label, obj, v, key) => field({ id, label, type: "select", options: Object.entries(obj).map(([k, x]) => [k, x[0]]), value: v });
    const wire = (id, fn) => box.querySelector("#" + id)?.addEventListener("change", fn);
    put(box, h("summary", {}, "Print options"), h("p", { class: "muted small" }, "Make sheets easier to read. Saved on this device and used for every printable sheet."),
      h("div", { class: "actions" }, h("button", { class: "btn small", type: "button", "aria-pressed": String(isDyslexiaPreset(cur)), onclick: () => { set(DYSLEXIA_PRESET, "Dyslexia-friendly preset applied."); paint(); box.querySelector("summary")?.focus(); } }, "Dyslexia-friendly preset"), h("button", { class: "btn ghost small", type: "button", onclick: () => { set(PRINT_DEFAULT, "Print options reset."); paint(); } }, "Reset to standard")),
      h("div", { class: "grid3" }, sel("po-font", "Font", FONTS, cur.font), field({ id: "po-size", label: "Text size (points)", type: "number", min: 9, max: 24, step: 1, value: cur.size }), field({ id: "po-line", label: "Line spacing", type: "number", min: 1.2, max: 2.4, step: 0.1, value: cur.line }),
        field({ id: "po-sp", label: "Letter spacing (em)", type: "number", min: 0, max: 0.16, step: 0.02, value: cur.spacing, hint: "0 to 0.16" }), sel("po-paper", "Paper tint", PAPERS, cur.paper), sel("po-lines", "Lined answer space", LINE_SIZES, cur.lines)),
      h("label", { class: "checkrow" }, h("input", { type: "checkbox", id: "po-left", checked: cur.left }), h("span", {}, "Always left-aligned")), h("label", { class: "checkrow" }, h("input", { type: "checkbox", id: "po-ital", checked: cur.noItalic }), h("span", {}, "No italics")),
      h("p", { class: "muted small" }, "Tinted paper is shown on screen and prints as chosen in Chrome and Edge. In other browsers, turn on “Background graphics” in the print dialogue."));
    wire("po-font", (e) => set({ font: e.target.value })); wire("po-size", (e) => set({ size: e.target.value })); wire("po-line", (e) => set({ line: e.target.value })); wire("po-sp", (e) => set({ spacing: e.target.value })); wire("po-paper", (e) => set({ paper: e.target.value })); wire("po-lines", (e) => set({ lines: e.target.value }));
    wire("po-left", (e) => set({ left: e.target.checked })); wire("po-ital", (e) => set({ noItalic: e.target.checked }));
  }
  paint(); return box;
}
