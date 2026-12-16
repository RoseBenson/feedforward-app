// Printable outputs: one feedback sheet per pupil (with a next-step box and a "my response" DIRT box), and the whole-class feedback sheet.
import { ctx } from "./ctx.js";
import { assignmentById, classById, rubricById, getRecord, KINDS } from "./core.js";
import { score } from "./rubrics.js";
import { classSheet, classSheetText } from "./insights.js";
import { h, icon, put, fmtDate, copyText, plural } from "./ui.js";
import { notFound } from "./v-classes.js";
import { printOptions, applyPrint } from "./v-printopts.js";
import { activeCodes, usedKey } from "./codes.js";

const toolbar = (back, label, extra = []) => h("div", { class: "printbar noprint" }, h("a", { class: "btn ghost", href: back }, icon("left"), label), ...extra, h("button", { class: "btn", type: "button", onclick: () => window.print() }, icon("print"), "Print"));

function lines(n) { return h("div", { class: "ruled", "aria-hidden": "true" }, ...Array.from({ length: n }, () => h("span", { class: "rule" }))); }

function sheetFor(d, a, cls, rb, pupil, withText) {
  const rec = getRecord(d, a.id, pupil.id); const sc = score(rb, rec.levels); const fb = rec.fb;
  const levelRows = rb.criteria.map((k) => h("tr", {}, h("th", { scope: "row" }, k.name), h("td", {}, rec.levels[k.id] != null ? `${rec.levels[k.id] + 1}. ${rb.levels[rec.levels[k.id]]}` : "Not marked"), h("td", { class: "small" }, rec.levels[k.id] != null ? k.desc[rec.levels[k.id]] : "")));
  const block = (cls2, title, text) => (text ? h("section", { class: "fb " + cls2 }, h("h3", {}, title), h("p", {}, text)) : null);
  const notes = rec.notes.map((n, i) => ({ n, i })); const textBlock = withText && rec.text.trim() ? h("section", { class: "marked-text" }, h("h3", {}, "Your writing, with margin notes"), ...rec.text.split("\n").map((line, li, arr) => { let off = arr.slice(0, li).reduce((s, x) => s + x.length + 1, 0); const here = notes.filter(({ n }) => n.end > off && n.end <= off + line.length + 1 && n.end > 0); return h("p", {}, line || " ", ...here.map(({ i }) => h("sup", { class: "nref" }, String(i + 1)))); })) : null;
  return h("article", { class: "sheet", "aria-label": `Feedback sheet for ${pupil.tag}` }, h("header", { class: "sheet-head" }, h("p", { class: "wordmark" }, "Feedforward"), h("h2", {}, a.title), h("p", { class: "meta" }, `${pupil.tag} · ${cls.name} · ${fmtDate(a.date)}`)),
    a.task ? h("p", { class: "taskline small" }, h("strong", {}, "The task: "), a.task) : null,
    h("div", { class: "sheet-score" }, sc.pct != null ? h("p", { class: "big" }, `${Math.round(sc.pct)}%${sc.band ? ` · ${sc.band}` : ""}`) : null), h("table", { class: "ltable" }, h("caption", { class: "sr" }, "Levels reached"), h("thead", {}, h("tr", {}, h("th", { scope: "col" }, "Criterion"), h("th", { scope: "col" }, "Level"), h("th", { scope: "col" }, "What it looks like"))), h("tbody", {}, ...levelRows)),
    block("well", KINDS.well, fb.well), block("improve", KINDS.improve, fb.improve), fb.next ? h("section", { class: "fb next" }, h("h3", {}, "My next step"), h("p", { class: "step" }, fb.next)) : null, block("praise", "A word of praise", fb.praise),
    notes.length ? h("section", { class: "mnotes" }, h("h3", {}, "Margin notes"), h("ol", {}, ...notes.map(({ n }) => h("li", { class: n.kind }, n.quote ? h("em", {}, `“${n.quote.slice(0, 60)}” `) : null, n.text)))) : null, textBlock,
    usedKey(rec.notes, activeCodes(d.settings)).length ? h("section", { class: "codes-used" }, h("h3", {}, "Marking codes in my work"), h("ul", { class: "keylist" }, ...usedKey(rec.notes, activeCodes(d.settings)).map((c) => h("li", {}, h("b", { class: "mcode" }, c.code), " ", c.meaning)))) : null,
    rec.tasks.length ? h("section", { class: "tasks" }, h("h3", {}, "Improvement tasks"), h("ol", { class: "tasklist" }, ...rec.tasks.map((t) => h("li", {}, h("span", { class: "tick", "aria-hidden": "true" }), t.text)))) : null,
    h("section", { class: "dirt" }, h("h3", {}, "My response"), h("p", { class: "small" }, "Improvement time: read the next step, then show what you did to act on it. Redraft a paragraph, fix three errors, or write what you will do differently."), lines(6)));
}

export function viewSheet(aid, pid) {
  const d = ctx.data; const a = assignmentById(d, aid); const cls = a && classById(d, a.classId); const rb = a && rubricById(d, a.rubricId); const p = cls?.pupils.find((x) => x.id === pid); if (!p || !rb) return notFound("That feedback sheet is not available.");
  let withText = true; const host = h("div", {}); const paint = () => { put(host, sheetFor(ctx.data, a, cls, rb, p, withText)); host.querySelectorAll(".sheet").forEach((s) => applyPrint(s)); };
  const box = h("div", { class: "view printview" }); put(box, h("h1", { class: "sr", tabindex: "-1" }, `Feedback sheet for ${p.tag}`), toolbar(`#/mark/${aid}/${pid}`, "Back to marking", [h("label", { class: "checkrow" }, h("input", { type: "checkbox", checked: true, onchange: (e) => { withText = e.target.checked; paint(); } }), h("span", {}, "Include the pupil's writing"))]), printOptions(() => [...host.querySelectorAll(".sheet")]), host); paint(); return box;
}
export function viewSheets(aid) {
  const d = ctx.data; const a = assignmentById(d, aid); const cls = a && classById(d, a.classId); const rb = a && rubricById(d, a.rubricId); if (!cls || !rb) return notFound("That assignment is not available.");
  const marked = cls.pupils.filter((p) => { const r = getRecord(d, aid, p.id); return r.marked || Object.keys(r.levels).length; }); let withText = false; const host = h("div", {}); const paint = () => { put(host, ...marked.map((p) => sheetFor(ctx.data, a, cls, rb, p, withText))); host.querySelectorAll(".sheet").forEach((s) => applyPrint(s)); };
  const box = h("div", { class: "view printview" }); put(box, h("h1", { tabindex: "-1" }, "Feedback sheets"), h("p", { class: "muted noprint" }, `${plural(marked.length, "sheet")}, one per page. Pupils without any marks are left out.`),
    toolbar(`#/assignment/${aid}`, "Back to the assignment", [h("label", { class: "checkrow" }, h("input", { type: "checkbox", onchange: (e) => { withText = e.target.checked; paint(); } }), h("span", {}, "Include each pupil's writing"))]), printOptions(() => [...host.querySelectorAll(".sheet")]), marked.length ? host : h("p", { class: "muted" }, "Nobody has been marked yet.")); paint(); return box;
}

export function viewClassSheet(aid) {
  const d = ctx.data; const a = assignmentById(d, aid); if (!a) return notFound("That assignment is not available."); const cs = classSheet(d, a); if (!cs) return notFound("The class or rubric is missing."); const cls = cs.m.cls;
  const area = (title, items, empty) => h("section", { class: "cbox" }, h("h3", {}, title), h("div", { class: "editable", contenteditable: "true", role: "textbox", "aria-multiline": "true", "aria-label": `${title} (editable before printing)`, tabindex: "0" }, items.length ? items.map((t) => h("p", {}, t)) : h("p", {}, empty)));
  const strengths = cs.strengths.map((s) => `${s.name}. ${s.note}`);
  const errors = cs.errors.list.slice(0, 5).map((e) => `${e.label} (${plural(e.pupils, "pupil")})`);
  const vocab = [...cs.vocabulary.spell.map((w) => `${w.wrong} → ${w.right}`), ...cs.vocabulary.upgrade.map((w) => `Upgrade "${w.word}": ${w.alts.join(", ")}`)];
  const spag = cs.spag.map((s) => (s.example ? `${s.rule}. Fix this one: “${s.example.sentence.slice(0, 120)}”` : s.rule));
  const box = h("div", { class: "view printview" });
  put(box, h("h1", { class: "sr", tabindex: "-1" }, "Whole-class feedback sheet"), toolbar(`#/insights/${aid}`, "Back to insights", [h("button", { class: "btn ghost", type: "button", onclick: async () => ctx.say((await copyText(classSheetText(cs, a, cls))) ? "Copied as text." : "Copy is not available here.") }, icon("copy"), "Copy as text")]),
    h("p", { class: "muted noprint" }, "Edit any box before you print. Examples are taken from pupils' writing without names; remove any you would rather not show."),
    h("article", { class: "sheet classsheet", "aria-label": "Whole-class feedback" }, h("header", { class: "sheet-head" }, h("p", { class: "wordmark" }, "Feedforward"), h("h2", {}, `Whole-class feedback: ${a.title}`), h("p", { class: "meta" }, `${cls.name} · ${fmtDate(a.date)}`)),
      h("div", { class: "cgrid" }, area("Common strengths", strengths, "Mark more work to see strengths."), area("Common errors to fix", errors, "No common errors found."), area("Vocabulary", vocab, "Nothing to add."), area("SPaG fixes", spag, "No SPaG patterns found."), area("Shout-outs", cs.shouts, "Add your own shout-outs here.")),
      h("section", { class: "dirt" }, h("h3", {}, "My response"), h("p", { class: "small" }, "Pick one thing from this sheet and fix it in your own work. Write what you changed."), lines(5))));
  return box;
}
