// Classes, pupils, assignments and the assignment overview (the marking list, scores and outputs).
import { ctx } from "./ctx.js";
import { makeId, validateClass, parsePupils, validateAssignment, classById, assignmentById, rubricById, progress, recordId, deleteClass, deleteAssignment, deletePupil, toCsv, NAME_NUDGE, PRONOUNS, LIMITS, today } from "./core.js";
import { TEMPLATES, rubricFromTemplate, score } from "./rubrics.js";
import { marksRows } from "./insights.js";
import { qlaAnalysis } from "./qla.js";
import { runFor } from "./run.js";
import { h, icon, ring, plural, fmtDate, field, errorSummary, val, put, eyebrow, download, slug, notice } from "./ui.js";
import { nextToMark, markHref, insightsHref } from "./v-desk.js";
import { ticks } from "./motion.js";

export function viewClasses() {
  const d = ctx.data; const box = h("div", { class: "view" }); let errors = {};
  function paint() {
    const form = h("form", { class: "qform", novalidate: true, onsubmit: (e) => { e.preventDefault(); const r = validateClass({ name: val(form, "cl-name"), year: val(form, "cl-year"), subject: val(form, "cl-subject") }); if (!r.ok) { errors = r.errors; paint(); document.getElementById("err-summary")?.focus(); return; }
      const id = makeId(); ctx.commit({ ...ctx.data, classes: [...ctx.data.classes, { id, ...r.value, pupils: [] }] }); ctx.say("Class added."); ctx.go(`#/class/${id}`); } },
      errorSummary(errors), field({ id: "cl-name", label: "Class name", required: true, hint: "For example 8B English or Year 5 Maple.", maxlength: LIMITS.name }, errors), h("div", { class: "row2" }, field({ id: "cl-year", label: "Year group", maxlength: 12 }, errors), field({ id: "cl-subject", label: "Subject", maxlength: 30 }, errors)), h("button", { class: "btn", type: "submit" }, icon("plus"), "Add class"));
    put(box, eyebrow("Classes"), h("h1", { tabindex: "-1" }, "Your classes"), h("p", { class: "lede" }, "A class holds pupils (initials or nicknames only) and the assignments you set them."),
      ctx.data.classes.length ? h("ul", { class: "cards" }, ...ctx.data.classes.map((c) => { const n = ctx.data.assignments.filter((a) => a.classId === c.id).length; return h("li", { class: "card" }, h("h2", {}, h("a", { href: `#/class/${c.id}` }, c.name)), h("p", { class: "muted" }, `${plural(c.pupils.length, "pupil")} · ${plural(n, "assignment")}${c.subject ? " · " + c.subject : ""}`)); })) : h("p", { class: "muted" }, "No classes yet."),
      h("section", { class: "card", "aria-labelledby": "nc-h" }, h("h2", { id: "nc-h" }, "Add a class"), form));
  }
  paint(); return box;
}

export function viewClass(id) {
  const d = ctx.data; const c = classById(d, id); if (!c) return notFound("That class is not here.");
  const box = h("div", { class: "view" }); let warn = [], msg = "";
  function paint() {
    const cc = classById(ctx.data, id);
    const addForm = h("form", { class: "qform", novalidate: true, onsubmit: (e) => { e.preventDefault(); const r = parsePupils(val(addForm, "pp-add"), cc.pupils); if (!r.pupils.length) { msg = "Type at least one new set of initials or a nickname."; warn = []; paint(); return; }
      ctx.commit({ ...ctx.data, classes: ctx.data.classes.map((x) => (x.id === id ? { ...x, pupils: [...x.pupils, ...r.pupils] } : x)) }); warn = r.fullNames; msg = `${plural(r.pupils.length, "pupil")} added.`; ctx.say(msg); paint(); document.getElementById("pp-add")?.focus(); } },
      field({ id: "pp-add", label: "Add pupils", type: "textarea", rows: 3, hint: `One per line, or separated by commas. ${NAME_NUDGE}`, spellcheck: false }), h("button", { class: "btn", type: "submit" }, icon("plus"), "Add"));
    const pupilRows = cc.pupils.map((p) => h("li", { class: "pupilrow" }, h("span", { class: "tag" }, p.tag), h("a", { class: "small", href: `#/pupil/${id}/${p.id}`, "aria-label": `Profile for ${p.tag}` }, "Profile"),
      h("label", { class: "inl" }, h("span", { class: "sr" }, `Pronouns for ${p.tag}`), h("select", { "aria-label": `Pronouns for ${p.tag}`, onchange: (e) => { ctx.commit({ ...ctx.data, classes: ctx.data.classes.map((x) => (x.id === id ? { ...x, pupils: x.pupils.map((q) => (q.id === p.id ? { ...q, pro: e.target.value } : q)) } : x)) }); ctx.say(`Pronouns for ${p.tag} saved.`); } }, ...Object.entries(PRONOUNS).map(([v, l]) => h("option", { value: v, selected: p.pro === v }, l)))),
      h("button", { class: "iconbtn small", type: "button", "aria-label": `Remove ${p.tag} and their work`, title: "Remove pupil", onclick: () => { if (confirm(`Remove ${p.tag} and all of their marks and text from this class?`)) { ctx.commit(deletePupil(ctx.data, id, p.id)); ctx.say(`${p.tag} removed.`); paint(); } } }, icon("trash"))));
    const asg = ctx.data.assignments.filter((a) => a.classId === id).sort((a, b) => (a.date < b.date ? 1 : -1));
    put(box, eyebrow(cc.year || "Class"), h("h1", { tabindex: "-1" }, cc.name), h("p", { class: "muted" }, `${plural(cc.pupils.length, "pupil")}${cc.subject ? " · " + cc.subject : ""}`),
      h("div", { class: "actions" }, h("a", { class: "btn", href: `#/class/${id}/new` }, icon("plus"), "New assignment"), h("a", { class: "btn ghost", href: `#/reports/${id}` }, icon("file"), "Report comments"),
        h("button", { class: "btn ghost danger", type: "button", onclick: () => { if (confirm(`Delete ${cc.name}, its assignments and all pupil work? This cannot be undone.`)) { ctx.commit(deleteClass(ctx.data, id)); ctx.say("Class deleted."); ctx.go("#/classes"); } } }, icon("trash"), "Delete class")),
      h("section", { "aria-labelledby": "as-h" }, h("h2", { id: "as-h" }, "Assignments"), asg.length ? h("ul", { class: "tasks" }, ...asg.map((a) => { const p = progress(ctx.data, a); const nxt = nextToMark(ctx.data, a); return h("li", { class: "task" }, ring(p.done, p.total, { size: 56 }), h("div", { class: "task-main" }, h("h3", {}, h("a", { href: `#/assignment/${a.id}` }, a.title)), h("p", { class: "muted small" }, `Set ${fmtDate(a.date)} · ${rubricById(ctx.data, a.rubricId)?.name ?? (a.qla ? "Marks per question" : "No rubric")}`)),
        nxt && p.total ? h("a", { class: "btn small", href: markHref(a, nxt) }, icon("pen"), "Mark") : null); })) : h("p", { class: "muted" }, "No assignments yet. Set one to start marking.")),
      h("section", { class: "card", "aria-labelledby": "pu-h" }, h("h2", { id: "pu-h" }, "Pupils"), notice("soft", h("strong", {}, "Initials or nicknames, please. "), NAME_NUDGE), cc.pupils.length ? h("ul", { class: "pupils" }, ...pupilRows) : h("p", { class: "muted" }, "No pupils yet."),
        addForm, warn.length ? h("div", { class: "notice bad", role: "alert" }, h("p", {}, `${warn.map((w) => `"${w}"`).join(", ")} ${warn.length === 1 ? "looks" : "look"} like a full name. It has been added, but consider removing it and using initials instead.`)) : null, msg ? h("p", { class: "muted", role: "status" }, msg) : null));
  }
  paint(); return box;
}
const notFound = (t) => h("div", { class: "view" }, h("h1", { tabindex: "-1" }, "Not here"), h("p", {}, t), h("a", { class: "btn", href: "#/" }, "Back to the desk"));
export { notFound };

export function viewAssignmentForm(aid, classId) {
  const d = ctx.data; const existing = aid ? assignmentById(d, aid) : null; if (aid && !existing) return notFound("That assignment is not here."); if (!existing && !d.classes.length) return h("div", { class: "view" }, h("h1", { tabindex: "-1" }, "New assignment"), h("p", {}, "Add a class first."), h("a", { class: "btn", href: "#/classes" }, "Add a class"));
  const box = h("div", { class: "view formview" }); let errors = {}; const init = existing ?? { classId: classId ?? d.classes[0]?.id, title: "", task: "", date: today(), rubricId: "" };
  function paint() {
    const rubOptions = [["", "Choose a rubric"], ["qla:", "No rubric: marks per question (question-level analysis)"], ...d.rubrics.map((r) => [r.id, `${r.name} (yours)`]), ...TEMPLATES.map((t) => [`tpl:${t.id}`, `${t.name} (template)`])];
    const form = h("form", { class: "qform", novalidate: true, onsubmit: (e) => { e.preventDefault(); const v = { classId: val(form, "as-class"), title: val(form, "as-title"), task: val(form, "as-task"), date: val(form, "as-date"), rubricId: val(form, "as-rubric") }; v.qla = v.rubricId === "qla:"; const r = validateAssignment(v);
      if (!r.ok) { errors = r.errors; Object.assign(init, v); paint(); document.getElementById("err-summary")?.focus(); return; }
      let data = ctx.data; let rid = r.value.rubricId === "qla:" ? "" : r.value.rubricId; if (rid.startsWith("tpl:")) { const rb = rubricFromTemplate(TEMPLATES.find((t) => t.id === rid.slice(4))); data = { ...data, rubrics: [...data.rubrics, rb] }; rid = rb.id; }
      const id = existing?.id ?? makeId(); const a = { ...(existing ?? {}), id, ...r.value, rubricId: rid }; data = { ...data, assignments: existing ? data.assignments.map((x) => (x.id === id ? a : x)) : [...data.assignments, a] }; ctx.commit(data); ctx.say("Assignment saved."); ctx.go(!rid && !a.qla ? `#/qla/${id}` : `#/assignment/${id}`); } },
      errorSummary(errors), field({ id: "as-title", label: "Title", required: true, value: init.title, maxlength: 100, hint: "For example: Persuasive letter, Autumn term." }, errors),
      field({ id: "as-class", label: "Class", type: "select", required: true, options: d.classes.map((c) => [c.id, c.name]), value: init.classId }, errors),
      field({ id: "as-task", label: "The task", type: "textarea", rows: 3, value: init.task, hint: "What pupils were asked to do. Shown on feedback sheets." }, errors),
      field({ id: "as-date", label: "Date set", type: "date", value: init.date }, errors),
      field({ id: "as-rubric", label: "Rubric", type: "select", required: true, options: rubOptions, value: init.rubricId || (existing?.qla ? "qla:" : ""), hint: "Templates are copied, so you can change your copy freely. You can also build your own under Rubrics." }, errors),
      h("div", { class: "actions" }, h("button", { class: "btn", type: "submit" }, existing ? "Save changes" : "Create assignment"), h("a", { class: "btn ghost", href: existing ? `#/assignment/${existing.id}` : "#/classes" }, "Cancel")));
    put(box, h("h1", { tabindex: "-1" }, existing ? "Edit assignment" : "New assignment"), form);
  }
  paint(); return box;
}

export function viewAssignment(aid) {
  const d = ctx.data; const a = assignmentById(d, aid); if (!a) return notFound("That assignment is not here."); const c = classById(d, a.classId); const rb = rubricById(d, a.rubricId);
  const box = h("div", { class: "view" }); const p = progress(d, a); const nxt = nextToMark(d, a);
  const qa = a.qla ? qlaAnalysis(d, a) : null; const qrow = (pu) => qa?.rows.find((r) => r.pupil.id === pu.id);
  const rows = (c?.pupils ?? []).map((pu) => { const rec = d.records.find((r) => r.id === recordId(a.id, pu.id)); const sc = rb ? score(rb, rec?.levels ?? {}) : qrow(pu)?.pct != null ? { pct: qrow(pu).pct, band: "", marked: qrow(pu).entered } : null; const words = rec?.text ? (rec.text.match(/[A-Za-z']+/g) ?? []).length : 0;
    const status = rec?.marked ? "Marked" : sc?.marked ? "In progress" : rec?.text ? "Text added" : "Not started";
    return h("li", { class: "prow" }, h("span", { class: "tag" }, pu.tag), h("span", { class: "chip " + (rec?.marked ? "ok" : "") }, rec?.marked ? icon("check") : null, status), h("span", { class: "muted small" }, words ? `${words} words` : ""),
      h("span", { class: "score" }, sc?.pct != null ? `${Math.round(sc.pct)}%${sc.band ? " · " + sc.band : ""}` : "–"), h("a", { class: "btn small ghost", href: markHref(a, pu), "aria-label": `${rec?.marked ? "Review" : "Mark"} ${pu.tag}` }, icon("pen"), rec?.marked ? "Review" : "Mark")); });
  const csv = () => { download(`${slug(a.title)}-marks.csv`, toCsv(marksRows(ctx.data, a)), "text/csv"); ctx.say("Marks downloaded as CSV."); };
  put(box, eyebrow(c?.name ?? ""), h("h1", { tabindex: "-1" }, a.title), h("p", { class: "muted" }, `Set ${fmtDate(a.date, true)} · ${rb ? "Rubric: " + rb.name : "Marks per question"}`), a.task ? h("blockquote", { class: "task-quote" }, a.task) : null,
    h("div", { class: "overview" }, ring(p.done, p.total, { size: 104 }), h("div", {}, h("p", { class: "big" }, p.total ? (p.done === p.total ? "Every pupil is marked." : `${p.done} of ${plural(p.total, "pupil")} marked.`) : "Add pupils to this class to begin."), h("p", { class: "muted" }, "Marking is yours: the evidence panel and composed comments are drafts for you to edit."),
      h("div", { class: "actions" }, nxt && p.total ? h("a", { class: "btn", href: markHref(a, nxt) }, icon("pen"), p.done === p.total ? "Review marking" : "Continue marking") : null, h("a", { class: "btn ghost", href: insightsHref(a) }, icon("chart"), "Class insights"), rb ? h("a", { class: "btn ghost", href: `#/run/${a.id}` }, icon("pen"), runFor(d, a.id)?.started ? "Marking run" : "Start a marking run") : null, rb ? h("a", { class: "btn ghost", href: `#/intake/${a.id}` }, icon("file"), "Add work in bulk") : null))),
    h("section", { "aria-labelledby": "pl-h" }, h("h2", { id: "pl-h" }, "Pupils"), rows.length ? h("ul", { class: "prows" }, ...rows) : h("p", { class: "muted" }, "No pupils in this class yet.")),
    h("section", { class: "card", "aria-labelledby": "ou-h" }, h("h2", { id: "ou-h" }, "Outputs"), h("div", { class: "actions" }, rb ? [h("a", { class: "btn ghost", href: `#/print/sheets/${a.id}` }, icon("print"), "Feedback sheets for every pupil"), h("a", { class: "btn ghost", href: `#/print/class/${a.id}` }, icon("print"), "Whole-class feedback sheet")] : null, a.qla ? [h("a", { class: "btn ghost", href: `#/qla/${a.id}` }, icon("pencil"), "Marks per question"), h("a", { class: "btn ghost", href: `#/qla/${a.id}/analysis` }, icon("chart"), "Question-level analysis"), h("a", { class: "btn ghost", href: `#/print/qla/${a.id}` }, icon("print"), "QLA sheet")] : h("a", { class: "btn ghost", href: `#/qla/${a.id}` }, icon("plus"), "Add marks per question"), rb ? h("button", { class: "btn ghost", type: "button", onclick: csv }, icon("download"), "Marks as CSV") : null)),
    h("div", { class: "actions" }, h("a", { class: "btn ghost", href: `#/assignment/${a.id}/edit` }, icon("pencil"), "Edit"), rb ? h("a", { class: "btn ghost", href: `#/rubrics/${rb.id}` }, "Edit the rubric") : null,
      h("button", { class: "btn ghost danger", type: "button", onclick: () => { if (confirm(`Delete "${a.title}" and all marks and text for it? This cannot be undone.`)) { ctx.commit(deleteAssignment(ctx.data, a.id)); ctx.say("Assignment deleted."); ctx.go(`#/class/${a.classId}`); } } }, icon("trash"), "Delete")));
  const seen = (k, set) => { try { if (set) sessionStorage.setItem(k, "1"); return sessionStorage.getItem(k) === "1"; } catch { return false; } }; // storage may be blocked
  if (p.total && p.done === p.total) queueMicrotask(() => { const r = box.querySelector(".ring"); if (r && !seen("ff.celebrated." + a.id)) { seen("ff.celebrated." + a.id, true); ticks(r); } });
  return box;
}
