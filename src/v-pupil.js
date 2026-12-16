// A pupil's profile: targets, recurring errors, skills over time. Printable summary and a parent-conversation sheet the teacher can edit.
import { ctx } from "./ctx.js";
import { pupilProfile, addTarget, setTargetStatus, editTarget, removeTarget, conversationSheet } from "./profile.js";
import { sparkPoints } from "./insights.js";
import { SKILLS } from "./rubrics.js";
import { h, icon, put, field, errorSummary, eyebrow, plural, sparkline, val, fmtDate } from "./ui.js";
import { printOptions, applyPrint } from "./v-printopts.js";
import { notFound } from "./v-classes.js";

const skillOptions = [["", "No particular skill"], ...Object.entries(SKILLS)];
const lines = (n) => h("div", { class: "ruled", "aria-hidden": "true" }, ...Array.from({ length: n }, () => h("span", { class: "rule" })));
// scaled to the pupil's own range so small changes are visible; the label still gives the real percentages
const spark = (pts, label) => { const lo = Math.max(0, Math.min(...pts.map((p) => p.pct)) - 8), hi = Math.min(100, Math.max(...pts.map((p) => p.pct)) + 8); const span = Math.max(20, hi - lo); const sc = sparkPoints(pts.map((p) => ({ ...p, pct: ((p.pct - lo) / span) * 100 })), 160, 44, 5); return sparkline(sc.map((q, i) => ({ ...q, pct: pts[i].pct })), { w: 160, h: 44, label }); };

export function viewPupil(cid, pid) {
  const box = h("div", { class: "view" }); let errors = {}; let msg = "";
  function paint() {
    const p = pupilProfile(ctx.data, cid, pid); if (!p) { put(box, h("h1", { tabindex: "-1" }, "Not here"), h("p", {}, "That pupil is not here."), h("a", { class: "btn", href: "#/classes" }, "Back to classes")); return; }
    const addForm = h("form", { class: "qform", novalidate: true, onsubmit: (e) => { e.preventDefault(); const r = addTarget(ctx.data, cid, pid, val(addForm, "tg-text"), val(addForm, "tg-skill")); if (!r.ok) { errors = { "tg-text": r.error }; paint(); document.getElementById("err-summary")?.focus(); return; } errors = {}; ctx.commit(r.data); msg = "Target set."; ctx.say(msg); paint(); document.getElementById("tg-text")?.focus(); } },
      errorSummary(errors), field({ id: "tg-text", label: "New target", maxlength: 200, hint: "One thing the pupil can act on. Up to three open at a time." }, errors), field({ id: "tg-skill", label: "Skill (optional)", type: "select", options: skillOptions, value: "" }), h("button", { class: "btn", type: "submit" }, icon("plus"), "Set target"));
    const tRow = (t) => h("li", { class: "trow " + t.status }, h("input", { type: "text", class: "taskin", value: t.text, maxlength: 200, "aria-label": `Target: ${t.text.slice(0, 40)}`, onchange: (e) => { ctx.commit(editTarget(ctx.data, t.id, e.target.value)); ctx.say("Target updated."); } }),
      t.status === "open" ? [h("button", { class: "btn small", type: "button", onclick: () => { ctx.commit(setTargetStatus(ctx.data, t.id, "met")); ctx.say("Target marked as met."); paint(); } }, icon("check"), "Met"), h("button", { class: "btn small ghost", type: "button", onclick: () => { ctx.commit(setTargetStatus(ctx.data, t.id, "dropped")); ctx.say("Target dropped."); paint(); } }, "Drop")] : h("span", { class: "chip " + (t.status === "met" ? "ok" : "") }, t.status === "met" ? `Met ${fmtDate(t.met)}` : "Dropped"),
      h("button", { class: "iconbtn small", type: "button", "aria-label": `Delete target: ${t.text.slice(0, 40)}`, onclick: () => { if (confirm("Delete this target?")) { ctx.commit(removeTarget(ctx.data, t.id)); ctx.say("Target deleted."); paint(); } } }, icon("trash")));
    put(box, eyebrow(p.cls.name), h("h1", { tabindex: "-1" }, h("span", { class: "tag big" }, p.pupil.tag), " profile"), h("p", { class: "lede" }, "Where this pupil is across the work marked so far, what keeps coming back, and the targets you have set. Built from your marks and plain rules; you decide what it means."),
      msg ? h("p", { class: "sr", role: "status" }, msg) : null,
      h("div", { class: "actions" }, h("a", { class: "btn", href: `#/print/pupil/${cid}/${pid}` }, icon("print"), "Printable summary"), h("a", { class: "btn ghost", href: `#/print/talk/${cid}/${pid}` }, icon("print"), "Parent conversation sheet"), h("a", { class: "btn ghost", href: `#/class/${cid}` }, "Back to the class")),
      h("section", { class: "card", "aria-labelledby": "pf-1" }, h("h2", { id: "pf-1" }, "Overall progress"), p.points.length ? h("div", { class: "progrow" }, spark(p.points, `${p.pupil.tag} overall`), h("p", {}, p.trend.text)) : h("p", { class: "muted" }, "Nothing fully marked yet."),
        p.points.length ? h("table", { class: "ltable" }, h("caption", { class: "sr" }, "Scores by piece of work"), h("thead", {}, h("tr", {}, h("th", { scope: "col" }, "Piece of work"), h("th", { scope: "col" }, "Date"), h("th", { scope: "col" }, "Score"))), h("tbody", {}, ...p.points.map((x) => h("tr", {}, h("th", { scope: "row" }, x.title), h("td", {}, fmtDate(x.date)), h("td", {}, `${Math.round(x.pct)}%${x.band ? ` · ${x.band}` : ""}`))))) : null),
      h("section", { class: "card", "aria-labelledby": "pf-2" }, h("h2", { id: "pf-2" }, "Skills over time"), p.skills.length ? h("ul", { class: "skillrows" }, ...p.skills.map((s) => h("li", { class: "progrow" }, h("strong", { class: "sk" }, s.label), spark(s.points, s.label), h("span", { class: "muted small" }, s.change == null ? "One piece so far" : `${s.change >= 0 ? "+" : ""}${s.change} points since the first`)))) : h("p", { class: "muted" }, "Mark some work to see skills.")),
      h("section", { class: "card", "aria-labelledby": "pf-3" }, h("h2", { id: "pf-3" }, "Errors that keep coming back"), p.recurring.length ? h("ul", { class: "bank-list" }, ...p.recurring.map((r) => h("li", {}, h("p", {}, h("strong", {}, r.label), ` in ${r.pieces} pieces of work (${plural(r.total, "time")} in all).`), r.words.length ? h("p", { class: "muted small" }, `For example: ${r.words.join(", ")}`) : null))) : h("p", { class: "muted" }, "Nothing has recurred across two or more pieces. Checked in the pupil's pasted writing only; it can miss things.")),
      h("section", { class: "card", "aria-labelledby": "pf-4" }, h("h2", { id: "pf-4" }, "Targets"), p.targets.length ? h("ul", { class: "targets" }, ...p.targets.map(tRow)) : h("p", { class: "muted" }, "No targets yet."), addForm,
        p.suggestions.length ? h("div", {}, h("h3", {}, "Suggestions"), h("p", { class: "muted small" }, "Taken from the latest next step, the lowest skill and the most recurring error. Use one, change it, or ignore them."), h("ul", { class: "bank-list" }, ...p.suggestions.map((s) => h("li", {}, h("p", {}, s.text), h("div", { class: "actions small" }, h("span", { class: "muted small" }, s.why), h("button", { class: "btn small ghost", type: "button", onclick: () => { const r = addTarget(ctx.data, cid, pid, s.text, s.skill); if (!r.ok) { ctx.say(r.error); msg = r.error; return paint(); } ctx.commit(r.data); ctx.say("Target set."); paint(); } }, "Set as a target")))))) : null));
  }
  paint(); return box;
}

const head = (title, p, sub) => h("header", { class: "sheet-head" }, h("p", { class: "wordmark" }, "Feedforward"), h("h2", {}, title), h("p", { class: "meta" }, `${p.pupil.tag} · ${p.cls.name}${sub ? " · " + sub : ""}`));
const editable = (title, items) => h("section", { class: "cbox" }, h("h3", {}, title), h("div", { class: "editable", contenteditable: "true", role: "textbox", "aria-multiline": "true", "aria-label": `${title} (editable before printing)`, tabindex: "0" }, items.map((t) => h("p", {}, t))));
function printShell(cid, pid, title, sheetFn) {
  const p = pupilProfile(ctx.data, cid, pid); if (!p) return notFound("That pupil is not here."); const host = h("div", {}, sheetFn(p)); const box = h("div", { class: "view printview" });
  put(box, h("h1", { class: "sr", tabindex: "-1" }, title), h("div", { class: "printbar noprint" }, h("a", { class: "btn ghost", href: `#/pupil/${cid}/${pid}` }, icon("left"), "Back to the profile"), h("button", { class: "btn", type: "button", onclick: () => window.print() }, icon("print"), "Print")), h("p", { class: "muted noprint" }, "Edit any box before you print."), printOptions(() => [...host.querySelectorAll(".sheet")]), host);
  host.querySelectorAll(".sheet").forEach((s) => applyPrint(s)); return box;
}
export const viewPupilSheet = (cid, pid) => printShell(cid, pid, "Pupil summary", (p) => h("article", { class: "sheet", "aria-label": `Summary for ${p.pupil.tag}` }, head("Pupil summary", p, fmtDate(new Date().toISOString().slice(0, 10))),
  editable("Progress", [p.trend.text, ...p.points.map((x) => `${x.title}: ${Math.round(x.pct)}%${x.band ? ` (${x.band})` : ""}`)]),
  editable("Skills (latest level reached)", p.skills.length ? p.skills.map((s) => `${s.label}: ${Math.round(s.latest)}%${s.change != null ? ` (${s.change >= 0 ? "+" : ""}${s.change} since the first piece)` : ""}`) : ["Not enough marked work yet."]),
  editable("Keeps coming back", p.recurring.length ? p.recurring.map((r) => `${r.label}: in ${r.pieces} pieces${r.words.length ? ` (${r.words.join(", ")})` : ""}`) : ["Nothing recurring found."]),
  editable("My targets", p.targets.length ? p.targets.map((t) => `${t.status === "met" ? "Met: " : t.status === "dropped" ? "Dropped: " : "Working on: "}${t.text}`) : ["No targets set yet."]),
  h("section", { class: "dirt" }, h("h3", {}, "My reflection"), lines(4))));
export const viewTalkSheet = (cid, pid) => printShell(cid, pid, "Parent conversation sheet", (p) => { const c = conversationSheet(p); return h("article", { class: "sheet", "aria-label": `Conversation sheet for ${p.pupil.tag}` }, head("Talking about progress", p),
  editable("What is going well", c.going), editable("What to work on next", c.next), editable("Questions to ask", c.questions), editable("Ways to help at home", c.help), h("section", { class: "dirt" }, h("h3", {}, "Notes from our conversation"), lines(6)), h("p", { class: "small muted" }, c.note)); });
