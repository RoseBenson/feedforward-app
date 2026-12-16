// Marking codes: set up your own symbols, print the key for pupils, and print improvement tasks for a class.
import { ctx } from "./ctx.js";
import { assignmentById, classById, rubricById, getRecord } from "./core.js";
import { activeCodes, DEFAULT_CODES, parseCodeLines, codeLines } from "./codes.js";
import { h, icon, put, field, eyebrow, plural, fmtDate, val } from "./ui.js";
import { printOptions, applyPrint } from "./v-printopts.js";
import { notFound } from "./v-classes.js";
import { KINDS } from "./core.js";

const KIND_WORD = { strength: "Strength", fix: "Fix", note: "Note" };
export function keyTable(codes) { return h("table", { class: "ltable codekey" }, h("caption", { class: "sr" }, "Marking codes"), h("thead", {}, h("tr", {}, h("th", { scope: "col" }, "Code"), h("th", { scope: "col" }, "What it means"), h("th", { scope: "col" }, "Type"))), h("tbody", {}, ...codes.map((c) => h("tr", {}, h("th", { scope: "row", class: "codecell" }, c.code), h("td", {}, c.meaning), h("td", { class: "small" }, KIND_WORD[c.kind]))))); }

export function viewCodes() {
  const box = h("div", { class: "view" }); let msg = "", err = "";
  const sheet = () => h("article", { class: "sheet codesheet", "aria-label": "Marking codes key" }, h("header", { class: "sheet-head" }, h("p", { class: "wordmark" }, "Feedforward"), h("h2", {}, "Marking codes: what the marks in the margin mean"), h("p", { class: "meta" }, "Keep this in your book. When you see a code, find it here, then fix it.")), keyTable(activeCodes(ctx.data.settings)));
  function paint() {
    const codes = activeCodes(ctx.data.settings); const custom = !!ctx.data.settings.codes; const host = h("div", { class: "printview" }, sheet());
    const form = h("form", { class: "qform", novalidate: true, onsubmit: (e) => { e.preventDefault(); const c = parseCodeLines(val(form, "cd-text")); if (!c) { err = "Write at least one code, like: sp = Spelling: check this word"; msg = ""; paint(); document.getElementById("cd-text")?.focus(); return; } err = ""; ctx.commit({ ...ctx.data, settings: { ...ctx.data.settings, codes: c } }); msg = `${plural(c.length, "code")} saved.`; ctx.say(msg); paint(); } },
      field({ id: "cd-text", label: "Your codes", type: "textarea", rows: Math.min(14, codes.length + 2), value: codeLines(codes), hint: "One per line: code = meaning. Add  | strength  or  | note  at the end if it is not a fix. Codes are up to 6 characters." }, err ? { "cd-text": err } : {}),
      h("div", { class: "actions" }, h("button", { class: "btn", type: "submit" }, "Save codes"), h("button", { class: "btn ghost", type: "button", disabled: !custom, onclick: () => { ctx.commit({ ...ctx.data, settings: { ...ctx.data.settings, codes: null } }); msg = "Back to the standard codes."; ctx.say(msg); paint(); } }, "Use the standard codes")));
    put(box, eyebrow("Marking"), h("h1", { tabindex: "-1" }, "Marking codes"), h("p", { class: "lede" }, "Quick symbols for the margin. In the marking view, switch on margin-code mode, select the words, and tap a code. The pupil sees the code in their margin and the meaning in their key."), msg ? h("p", { class: "sr", role: "status" }, msg) : null,
      h("div", { class: "split2" }, h("section", { class: "card", "aria-labelledby": "cd-h" }, h("h2", { id: "cd-h" }, "Set up your codes"), form), h("section", { "aria-labelledby": "ck-h" }, h("h2", { id: "ck-h" }, "Printable key"), printOptions(() => [...host.querySelectorAll(".sheet")]), h("div", { class: "actions noprint" }, h("button", { class: "btn", type: "button", onclick: () => window.print() }, icon("print"), "Print the key")), host)));
    host.querySelectorAll(".sheet").forEach((s) => applyPrint(s));
  }
  paint(); return box;
}

/** Printable improvement tasks: one page per pupil, from the tasks saved while marking. */
export function viewTaskSheets(aid, pid) {
  const d = ctx.data; const a = assignmentById(d, aid); const cls = a && classById(d, a.classId); const rb = a && rubricById(d, a.rubricId); if (!cls) return notFound("That assignment is not available.");
  const pupils = cls.pupils.filter((p) => (!pid || p.id === pid) && getRecord(d, aid, p.id).tasks.length);
  const host = h("div", {}); const lines = (n) => h("div", { class: "ruled", "aria-hidden": "true" }, ...Array.from({ length: n }, () => h("span", { class: "rule" })));
  put(host, ...pupils.map((p) => { const r = getRecord(d, aid, p.id); return h("article", { class: "sheet", "aria-label": `Improvement tasks for ${p.tag}` }, h("header", { class: "sheet-head" }, h("p", { class: "wordmark" }, "Feedforward"), h("h2", {}, `Improvement tasks: ${a.title}`), h("p", { class: "meta" }, `${p.tag} · ${cls.name} · ${fmtDate(a.date)}`)),
    r.fb.next ? h("section", { class: "fb next" }, h("h3", {}, "My next step"), h("p", { class: "step" }, r.fb.next)) : null,
    h("section", {}, h("h3", {}, "Do these in improvement time"), h("ol", { class: "tasklist" }, ...r.tasks.map((t) => h("li", {}, h("span", { class: "tick", "aria-hidden": "true" }), t.text)))),
    h("section", { class: "dirt" }, h("h3", {}, "My response"), lines(6))); }));
  const box = h("div", { class: "view printview" });
  put(box, h("h1", { tabindex: "-1" }, "Improvement tasks"), h("p", { class: "muted noprint" }, pupils.length ? `${plural(pupils.length, "sheet")}, one per page. Tasks are made while marking: open a pupil, then choose "Make improvement tasks" in the feedback panel. You can edit every task.` : "No tasks have been made yet. Open a pupil's marking, then choose \"Make improvement tasks\" in the feedback panel."),
    h("div", { class: "printbar noprint" }, h("a", { class: "btn ghost", href: pid ? `#/mark/${aid}/${pid}` : `#/assignment/${aid}` }, icon("left"), "Back"), h("button", { class: "btn", type: "button", onclick: () => window.print(), disabled: !pupils.length }, icon("print"), "Print")), printOptions(() => [...host.querySelectorAll(".sheet")]), host);
  host.querySelectorAll(".sheet").forEach((s) => applyPrint(s)); return box;
}
