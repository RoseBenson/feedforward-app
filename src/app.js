// Feedforward: routing, the top toolbar, keyboard shortcuts and the shortcuts dialog. The views live in v-*.js files.
import { ctx } from "./ctx.js";
import { load, save } from "./store.js";
import { applyTheme, setTheme, THEMES } from "./theme.js";
import { openPalette, startTour } from "./dialogs.js";
import { markHref, insightsHref, nextToMark } from "./v-desk.js";
import { exportJson, today } from "./core.js";
import { download } from "./ui.js";
import { h, icon, put, notice } from "./ui.js";
import { viewDesk } from "./v-desk.js";
import { viewClasses, viewClass, viewAssignment, viewAssignmentForm } from "./v-classes.js";
import { viewMark } from "./v-mark.js";
import { viewInsights, viewReports } from "./v-insights.js";
import { viewRubrics, viewRubric } from "./v-rubrics.js";
import { viewRally } from "./v-connect.js";
import { viewModerate, viewCalibrate } from "./v-moderate.js";
import { viewPupil, viewPupilSheet, viewTalkSheet } from "./v-pupil.js";
import { viewCodes, viewTaskSheets } from "./v-codes.js";
import { viewBank, viewBankPackImport } from "./v-bank.js";
import { viewSheet, viewSheets, viewClassSheet } from "./v-print.js";
import { viewAbout } from "./v-about.js";
import { viewQla, viewQlaAnalysis, viewQlaSheet } from "./v-qla.js";
import { viewRun } from "./v-run.js";
import { viewConsistency } from "./v-quality.js";
import { viewIntake } from "./v-intake.js";
import { viewYou } from "./v-settings.js";

const $ = (id) => document.getElementById(id);
const NAV = [["#/", "Desk", "desk", "home"], ["#/classes", "Classes", "classes", "users"], ["#/rubrics", "Rubrics", "rubrics", "grid"], ["#/bank", "Comment bank", "bank", "book"], ["#/about", "About", "about", "info"], ["#/you", "You", "you", "sliders"]];

ctx.data = load();
ctx.commit = (d) => { ctx.data = d; save(d); };
ctx.say = (m) => { const l = $("live"); l.textContent = ""; setTimeout(() => (l.textContent = m), 30); };
ctx.go = (hash) => { if (location.hash === hash) render(true); else location.hash = hash; };
ctx.refresh = () => render(false);
ctx.keys = null; // a view may set a handler for single-key shortcuts

function route() {
  const p = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean).map(decodeURIComponent); const [a, b, c] = p;
  const R = (view, nav, title) => ({ view, nav, title });
  if (!a) return R(viewDesk, "desk", "Desk");
  if (a === "classes") return R(viewClasses, "classes", "Classes");
  if (a === "class") return c === "new" ? R(() => viewAssignmentForm(null, b), "classes", "New assignment") : R(() => viewClass(b), "classes", "Class");
  if (a === "assignment") return c === "edit" ? R(() => viewAssignmentForm(b), "classes", "Edit assignment") : R(() => viewAssignment(b), "classes", "Assignment");
  if (a === "mark") return R(() => viewMark(b, c), "classes", "Marking");
  if (a === "qla") return b === "analysis" || c === "analysis" ? R(() => viewQlaAnalysis(b === "analysis" ? c : b), "classes", "Question-level analysis") : R(() => viewQla(b), "classes", "Marks per question");
  if (a === "consistency") return R(() => viewConsistency(b), "classes", "Feedback consistency");
  if (a === "run") return R(() => viewRun(b), "classes", "Marking run");
  if (a === "intake") return R(() => viewIntake(b), "classes", "Add work in bulk");
  if (a === "insights") return R(() => viewInsights(b), "classes", "Class insights");
  if (a === "reports") return R(() => viewReports(b), "classes", "Report comments");
  if (a === "rubrics") return b ? R(() => viewRubric(b, c), "rubrics", "Rubric") : R(viewRubrics, "rubrics", "Rubrics");
  if (a === "rally") return R(() => viewRally(b), "classes", "Send to Rally");
  if (a === "moderate") return R(() => viewModerate(b), "classes", "Moderation");
  if (a === "calibrate") return R(() => viewCalibrate(b), "classes", "Calibration");
  if (a === "pupil") return R(() => viewPupil(b, c), "classes", "Pupil profile");
  if (a === "codes") return R(viewCodes, "you", "Marking codes");
  if (a === "bankpack") return R(() => viewBankPackImport(b), "bank", "Add a comment pack");
  if (a === "bank") return R(viewBank, "bank", "Comment bank");
  if (a === "print") return b === "sheet" ? R(() => viewSheet(c, p[3]), "classes", "Feedback sheet") : b === "sheets" ? R(() => viewSheets(c), "classes", "Feedback sheets") : b === "class" ? R(() => viewClassSheet(c), "classes", "Whole-class sheet") : b === "qla" ? R(() => viewQlaSheet(c), "classes", "QLA sheet") : b === "pupil" ? R(() => viewPupilSheet(c, p[3]), "classes", "Pupil summary") : b === "talk" ? R(() => viewTalkSheet(c, p[3]), "classes", "Conversation sheet") : b === "tasks" ? R(() => viewTaskSheets(c, p[3]), "classes", "Improvement tasks") : R(viewDesk, "desk", "Desk");
  if (a === "about") return R(viewAbout, "about", "About");
  if (a === "you") return R(viewYou, "you", "You");
  return R(viewDesk, "desk", "Desk");
}

function paintChrome(active) {
  put($("nav"), ...NAV.map(([href, label, k, ic]) => h("li", {}, h("a", { href, class: "navitem", "aria-current": active === k ? "page" : false }, icon(ic), h("span", {}, label)))));
  put($("tools"), h("button", { class: "iconbtn", type: "button", "aria-label": "Command palette", title: "Command palette (Ctrl or Cmd + K)", onclick: () => openPalette(commands()) }, icon("search")), h("button", { class: "iconbtn", type: "button", "aria-label": "Keyboard shortcuts", title: "Keyboard shortcuts (?)", onclick: () => openShortcuts() }, icon("help")));
}

function banner() {
  if (!ctx.data.meta.example) return null;
  return h("div", { class: "notice soft banner noprint" }, h("p", {}, h("strong", {}, "You are exploring an example. "), "Every class, pupil and piece of writing here is invented."),
    h("button", { class: "btn small", type: "button", onclick: () => { if (confirm("Clear the example and begin with your own classes?")) { ctx.commit({ ...ctx.data, classes: [], assignments: [], rubrics: [], records: [], bank: [], meta: {} }); ctx.say("Started fresh."); ctx.go("#/"); } } }, "Begin with my own"));
}

function render(focus = true) {
  const r = route(); const main = $("main"); const y = window.scrollY; ctx.keys = null;
  const flash = ctx.flash ? notice("soft", ctx.flash) : null; ctx.flash = "";
  document.documentElement.dataset.view = r.nav; document.body.classList.toggle("is-print", /^#\/print/.test(location.hash));
  put(main, flash, banner(), r.view());
  paintChrome(r.nav); document.title = `${r.title} · Feedforward`;
  if (focus) { (main.querySelector("h1") ?? main).focus({ preventScroll: true }); window.scrollTo(0, 0); } else window.scrollTo(0, y);
}

// ---- keyboard shortcuts ----------------------------------------------------------------------------------------------------------
export const SHORTCUTS = [
  ["Everywhere", [["Ctrl or Cmd + K", "Command palette: jump to any page, class, assignment or pupil"], ["?", "Show this list"], ["g then d", "Go to the desk"], ["g then c", "Go to your classes"]]],
  ["Marking a pupil", [["J / K", "Next / previous pupil"], ["1 to 5", "Set the level of the highlighted criterion (then move to the next)"], ["[ and ]", "Move the highlight between criteria"], ["C", "Compose feedback from the comment bank"], ["M", "Finish this pupil and move to the next unmarked one (press again to reopen)"], ["E", "Switch between reviewing and editing the text"], ["N", "Add a margin note"]]],
];
function commands() {
  const d = ctx.data; const out = []; const go = (hash) => () => ctx.go(hash);
  for (const [href, label] of [...NAV.map(([a, b]) => [a, b]), ["#/codes", "Marking codes"]]) out.push({ label: `Go to ${label}`, hint: "page", run: go(href) });
  for (const c of d.classes) { out.push({ label: `Class: ${c.name}`, hint: "class", run: go(`#/class/${c.id}`) }); for (const p of c.pupils) out.push({ label: `Profile: ${p.tag}`, hint: `pupil in ${c.name}`, run: go(`#/pupil/${c.id}/${p.id}`) }); }
  for (const a of d.assignments) { const p = nextToMark(d, a); const t = a.title;
    out.push({ label: `Open: ${t}`, hint: "assignment", run: go(`#/assignment/${a.id}`) }); if (p) out.push({ label: `Mark: ${t}`, hint: "assignment", run: go(markHref(a, p)) });
    out.push({ label: `Insights: ${t}`, hint: "assignment", run: go(insightsHref(a)) }, { label: `Marking run: ${t}`, hint: "assignment", run: go(`#/run/${a.id}`) }, { label: `Add work in bulk: ${t}`, hint: "assignment", run: go(`#/intake/${a.id}`) });
    if (a.rubricId) out.push({ label: `Consistency: ${t}`, hint: "assignment", run: go(`#/consistency/${a.id}`) }, { label: `Moderation: ${t}`, hint: "assignment", run: go(`#/moderate/${a.id}`) }, { label: `Print feedback sheets: ${t}`, hint: "assignment", run: go(`#/print/sheets/${a.id}`) });
    out.push({ label: `Send to Rally: ${t}`, hint: "assignment", run: go(`#/rally/${a.id}`) }); }
  for (const [k, l] of Object.entries(THEMES)) out.push({ label: `Theme: ${l}`, hint: "appearance", run: () => { setTheme(k); ctx.say(`Theme: ${l}.`); } });
  out.push({ label: "Keyboard shortcuts", hint: "help", run: () => openShortcuts() }, { label: "Take the tour", hint: "help", run: () => startTour() }, { label: "Download a backup", hint: "action", run: () => { download(`feedforward-backup-${today()}.json`, exportJson(ctx.data), "application/json"); ctx.say("Backup downloaded."); } });
  return out;
}
function openShortcuts() {
  const prev = document.activeElement; const dlg = h("dialog", { class: "dlg", "aria-labelledby": "sc-h" },
    h("h2", { id: "sc-h" }, "Keyboard shortcuts"), h("p", { class: "muted" }, "Shortcuts work when you are not typing in a box. Press Escape to close."),
    ...SHORTCUTS.map(([g, rows]) => h("section", {}, h("h3", {}, g), h("dl", { class: "keys" }, ...rows.flatMap(([k, d]) => [h("dt", {}, ...k.split(" ").map((x) => (/^(then|and|to|\/)$/.test(x) ? ` ${x} ` : h("kbd", {}, x)))), h("dd", {}, d)])))),
    h("div", { class: "actions" }, h("button", { class: "btn", type: "button", onclick: () => dlg.close() }, "Close")));
  dlg.addEventListener("close", () => { dlg.remove(); prev?.focus?.(); }); document.body.append(dlg); dlg.showModal();
}
let chord = 0;
addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === "k") { e.preventDefault(); if (!document.querySelector("dialog[open]")) openPalette(commands()); return; }
  if (e.metaKey || e.ctrlKey || e.altKey || document.querySelector("dialog[open]")) return;
  const t = e.target; if (t.closest?.("textarea, select, [contenteditable=true], input:not([type=radio]):not([type=checkbox]):not([type=button])") && e.key !== "Escape") return;
  if (e.key === "?") { e.preventDefault(); openShortcuts(); return; }
  if (chord && Date.now() - chord < 1200) { chord = 0; if (e.key === "d") { e.preventDefault(); ctx.go("#/"); return; } if (e.key === "c") { e.preventDefault(); ctx.go("#/classes"); return; } }
  if (e.key === "g") { chord = Date.now(); return; }
  if (ctx.keys && ctx.keys(e)) e.preventDefault();
});

applyTheme();
if ("serviceWorker" in navigator && (location.protocol === "https:" || ["127.0.0.1", "localhost"].includes(location.hostname))) navigator.serviceWorker.register("sw.js").catch(() => {});
addEventListener("hashchange", () => render(true));
render(true);

// a table that scrolls sideways (on a narrow screen) must be reachable by keyboard
const focusScrollers = () => { for (const t of document.querySelectorAll("#main .ltable")) { if (t.scrollWidth > t.clientWidth + 1) { t.tabIndex = 0; if (!t.getAttribute("aria-label")) t.setAttribute("aria-label", t.querySelector("caption")?.textContent || "Table"); } else t.removeAttribute("tabindex"); } };
new MutationObserver(focusScrollers).observe(document.getElementById("main"), { childList: true, subtree: true }); addEventListener("resize", focusScrollers);
