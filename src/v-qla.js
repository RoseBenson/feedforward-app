// Question-level analysis views: set up the questions, a fast keyboard grid for entering marks, the class analysis (heat map, facility,
// discrimination, topics, what to reteach) and a printable sheet. The numbers come from pure functions in qla.js.
import { ctx } from "./ctx.js";
import { assignmentById, classById } from "./core.js";
import { parseQuestionList, questionListText, parseMark, qlaAnalysis, qlaReteach, putMarks, qlaCsv, parseQlaCsv, applyQlaCsv, heatBand, facilityWord, discriminationWord } from "./qla.js";
import { h, icon, ring, put, plural, eyebrow, field, errorSummary, val, download, slug, fmtDate, copyText, notice } from "./ui.js";
import { notFound } from "./v-classes.js";
import { printOptions, applyPrint } from "./v-printopts.js";

const PRESETS = [["Ten questions, 2 marks each", Array.from({ length: 10 }, (_, i) => `Q${i + 1} | 2`).join("\n")], ["Six questions, 1 to 6 marks", "Q1 | 1\nQ2 | 2\nQ3 | 3\nQ4 | 4\nQ5 | 5\nQ6 | 6"], ["Four topics, two questions each", "Q1 | 3 | number\nQ2 | 2 | number\nQ3 | 3 | algebra\nQ4 | 2 | algebra\nQ5 | 3 | shape\nQ6 | 2 | shape\nQ7 | 3 | data\nQ8 | 2 | data"]];
const pctText = (f) => (f == null ? "–" : `${Math.round(f * 100)}%`);
const wrap = (label, table) => h("div", { class: "heatwrap", role: "region", "aria-label": label, tabindex: "0" }, table);

function setupForm(a, c, existing) {
  let errors = {}; const box = h("div", {});
  function paint(prefill) {
    const form = h("form", { class: "qform", novalidate: true, onsubmit: (e) => { e.preventDefault(); const r = parseQuestionList(val(form, "ql-list"), a.qla?.questions ?? []); if (!r.questions.length) { errors = { "ql-list": "Add at least one question, for example: Q1 | 4 | fractions." }; paint(val(form, "ql-list")); document.getElementById("err-summary")?.focus(); return; }
      const keep = new Set(r.questions.map((q) => q.id)); const d = { ...ctx.data, assignments: ctx.data.assignments.map((x) => (x.id === a.id ? { ...x, qla: { questions: r.questions } } : x)), records: ctx.data.records.map((rec) => (rec.assignmentId === a.id && rec.marks ? { ...rec, marks: Object.fromEntries(Object.entries(rec.marks).filter(([k]) => keep.has(k))) } : rec)) };
      ctx.commit(d); ctx.flash = r.problems.length ? `Saved. ${r.problems.join(" ")}` : "Questions saved."; ctx.say("Questions saved."); ctx.go(`#/qla/${a.id}`); } },
      errorSummary(errors), field({ id: "ql-list", label: "Questions", type: "textarea", rows: 8, value: prefill ?? (existing ? questionListText(a.qla.questions) : ""), spellcheck: false, hint: "One line per question: label | marks | topics. For example “Q3 | 4 | fractions, ratio”. Topics are optional and are used to group the analysis. Half marks are allowed." }, errors),
      h("div", { class: "chips", role: "group", "aria-label": "Starting points" }, ...PRESETS.map(([l, t]) => h("button", { class: "chipbtn2", type: "button", onclick: () => { paint(t); document.getElementById("ql-list")?.focus(); } }, l))),
      h("div", { class: "actions" }, h("button", { class: "btn", type: "submit" }, existing ? "Save questions" : "Set up the grid")));
    put(box, form);
  }
  paint(); return box;
}

function importBox(a) {
  const msg = h("p", { class: "muted", role: "status" });
  const input = h("input", { id: "ql-file", type: "file", accept: ".csv,text/csv,.txt", onchange: async (e) => {
    const f = e.target.files[0]; if (!f) return; if (f.size > 1e6) { msg.textContent = "That file is too large for a marks sheet."; return; }
    const r = parseQlaCsv(await f.text(), { existing: a.qla?.questions }); if (!r.ok) { msg.textContent = r.error; ctx.say(r.error); return; }
    const res = applyQlaCsv(ctx.data, a.id, r); ctx.commit(res.data); const t = `Read ${plural(res.matched, "pupil")}.${res.unmatched.length ? ` Not in this class, so skipped: ${res.unmatched.slice(0, 6).join(", ")}.` : ""}${r.problems.length ? ` ${plural(r.problems.length, "cell")} needed attention: ${r.problems.slice(0, 2).join(" ")}` : ""}`;
    ctx.flash = t; ctx.say(t); ctx.go(`#/qla/${a.id}`); } });
  return h("div", { class: "field" }, h("label", { for: "ql-file" }, "Or read a marks sheet (CSV)"), h("p", { class: "hint" }, "A header row (Pupil, Q1, Q2 ...), an optional Max row and Topics row, then one row per pupil, matched by initials. Pupils not in this class are skipped. Nothing is uploaded."), input, msg);
}

export function viewQla(aid) {
  const d = ctx.data; const a = assignmentById(d, aid); if (!a) return notFound("That assignment is not here."); const c = classById(d, a.classId); if (!c) return notFound("That class is not here.");
  const box = h("div", { class: "view qlaview" });
  if (!a.qla) { put(box, eyebrow(c.name), h("h1", { tabindex: "-1" }, "Marks per question"), h("p", { class: "lede" }, `${a.title}. List the questions and their marks once, then type each pupil's marks into a keyboard grid.`), h("section", { class: "card", "aria-labelledby": "ql-h" }, h("h2", { id: "ql-h" }, "The questions"), setupForm(a, c, false), importBox(a)), h("a", { class: "btn ghost", href: `#/assignment/${a.id}` }, "Back to the assignment")); return box; }
  let down = true; const qs = a.qla.questions; const status = h("p", { class: "sr", role: "status" }); const warn = h("p", { class: "err", role: "alert" });
  const totals = new Map(); const foot = h("tfoot", {});
  const cellId = (pi, qi) => `qc-${pi}-${qi}`;
  const rowsData = () => qlaAnalysis(ctx.data, assignmentById(ctx.data, aid));
  function paintFoot() {
    const qa = rowsData(); put(foot, h("tr", {}, h("th", { scope: "row" }, "Facility"), ...qa.cols.map((x) => h("td", { title: facilityWord(x.facility) }, pctText(x.facility))), h("td", {})), h("tr", {}, h("th", { scope: "row" }, "Entered"), ...qa.cols.map((x) => h("td", {}, `${x.n}/${c.pupils.length}`)), h("td", {})));
    for (const r of qa.rows) { const t = totals.get(r.pupil.id); if (t) t.textContent = r.entered ? `${r.total}/${r.possible}` : "–"; }
    const prog = document.getElementById("ql-prog"); if (prog) prog.textContent = `${qa.completeCount} of ${plural(c.pupils.length, "pupil")} complete.`;
  }
  const saveRow = (pi) => { const pupil = c.pupils[pi]; const marks = {}; qs.forEach((q, qi) => { const el = document.getElementById(cellId(pi, qi)); const p = parseMark(el.value, q.max); if (p.ok && p.value != null) marks[q.id] = p.value; }); ctx.commit(putMarks(ctx.data, aid, pupil.id, marks)); paintFoot(); };
  const timers = {}; const later = (pi) => { clearTimeout(timers[pi]); timers[pi] = setTimeout(() => saveRow(pi), 250); };
  const focusCell = (pi, qi) => { const el = document.getElementById(cellId(pi, qi)); if (el) { el.focus(); el.select(); return true; } return false; };
  function onKey(e, pi, qi) {
    const k = e.key; const t = e.target; let to = null;
    if (k === "Enter") to = down ? [pi + (e.shiftKey ? -1 : 1), qi] : [pi, qi + (e.shiftKey ? -1 : 1)]; else if (k === "ArrowDown") to = [pi + 1, qi]; else if (k === "ArrowUp") to = [pi - 1, qi];
    else if (k === "ArrowRight" && t.selectionStart === t.value.length) to = [pi, qi + 1]; else if (k === "ArrowLeft" && t.selectionEnd === 0) to = [pi, qi - 1];
    if (!to) return; e.preventDefault(); clearTimeout(timers[pi]); saveRow(pi); if (!focusCell(to[0], to[1]) && k === "Enter" && !e.shiftKey) { if (down) focusCell(0, qi + 1); else focusCell(pi + 1, 0); }
  }
  const rows = c.pupils.map((p, pi) => { const rec = ctx.data.records.find((r) => r.assignmentId === aid && r.pupilId === p.id); const tot = h("td", { class: "scorecell", "aria-live": "off" }); totals.set(p.id, tot);
    return h("tr", {}, h("th", { scope: "row" }, p.tag), ...qs.map((q, qi) => h("td", { class: "qcell" }, h("input", { id: cellId(pi, qi), class: "qin", type: "text", inputmode: "decimal", autocomplete: "off", maxlength: 4, "aria-label": `${p.tag}, ${q.label}, out of ${q.max}`, value: rec?.marks?.[q.id] ?? "",
      oninput: (e) => { const r = parseMark(e.target.value, q.max); e.target.setAttribute("aria-invalid", r.ok ? "false" : "true"); if (!r.ok) { warn.textContent = `${p.tag}, ${q.label}: ${r.error}`; return; } warn.textContent = ""; later(pi); },
      onkeydown: (e) => onKey(e, pi, qi), onfocus: (e) => e.target.select() }))), tot); });
  const grid = h("table", { class: "heat qgrid" }, h("caption", { class: "sr" }, "Marks per pupil and question. Type a mark and press Enter to move on."), h("thead", {}, h("tr", {}, h("th", { scope: "col" }, "Pupil"), ...qs.map((q) => h("th", { scope: "col", title: q.tags.join(", ") }, h("span", {}, q.label), h("small", { class: "qmax" }, `/${q.max}`))), h("th", { scope: "col" }, "Total"))), h("tbody", {}, ...rows), foot);
  const seg = (v, label) => h("button", { class: "segbtn", type: "button", "aria-pressed": String(down === v), onclick: (e) => { down = v; for (const b of e.currentTarget.parentElement.children) b.setAttribute("aria-pressed", String(b === e.currentTarget)); ctx.say(v ? "Enter now moves down the pupils." : "Enter now moves across the questions."); } }, label);
  const csv = () => { download(`${slug(a.title)}-qla.csv`, qlaCsv(rowsData()), "text/csv"); ctx.say("Marks per question downloaded as CSV."); };
  put(box, eyebrow(c.name), h("h1", { tabindex: "-1" }, "Marks per question"), h("p", { class: "muted" }, a.title),
    h("p", { class: "lede" }, "Type a mark and press Enter. Arrow keys move between cells, a blank cell means not entered, and half marks are allowed. Marks save as you type."),
    h("div", { class: "actions" }, h("a", { class: "btn", href: `#/qla/${aid}/analysis` }, icon("chart"), "See the analysis"), h("a", { class: "btn ghost", href: `#/print/qla/${aid}` }, icon("print"), "Printable QLA sheet"), h("button", { class: "btn ghost", type: "button", onclick: csv }, icon("download"), "Marks as CSV"), h("a", { class: "btn ghost", href: `#/assignment/${aid}` }, "Back to the assignment")),
    h("div", { class: "filters" }, h("div", { class: "field" }, h("span", { class: "lbl", id: "en-l" }, "Enter moves"), h("div", { class: "seg", role: "group", "aria-labelledby": "en-l" }, seg(true, "Down the pupils"), seg(false, "Across the questions"))), h("p", { class: "muted", id: "ql-prog", role: "status" })),
    wrap("Marks grid: pupils by questions", grid), warn, status,
    h("details", { class: "card" }, h("summary", {}, "Edit the questions and topics"), h("p", { class: "muted small" }, "Changing a question's maximum keeps existing marks that still fit; marks above the new maximum are dropped when you next edit that cell."), setupForm(a, c, true)),
    h("details", { class: "card" }, h("summary", {}, "Read marks from a CSV file"), importBox(a)));
  paintFoot(); return box;
}

function heatTable(qa, { print = false } = {}) {
  return h("table", { class: print ? "ltable heat" : "heat qa" }, h("caption", { class: "sr" }, "Marks for each pupil and question. Colour and number both show how well the pupil did; higher is stronger."),
    h("thead", {}, h("tr", {}, h("th", { scope: "col" }, "Pupil"), ...qa.qs.map((q) => h("th", { scope: "col", title: q.tags.join(", ") }, q.label, h("small", { class: "qmax" }, `/${q.max}`))), h("th", { scope: "col" }, "Total"))),
    h("tbody", {}, ...qa.rows.map((r) => h("tr", {}, h("th", { scope: "row" }, r.pupil.tag), ...qa.qs.map((q) => { const m = r.marks[q.id]; const b = heatBand(m, q.max); return h("td", { class: "lv lv" + (b ?? "x"), title: m == null ? "Not entered" : `${m} out of ${q.max}` }, m == null ? "–" : String(m)); }), h("td", { class: "scorecell" }, r.entered ? `${r.total}/${r.possible}` : "–")))),
    h("tfoot", {}, h("tr", {}, h("th", { scope: "row" }, "Facility"), ...qa.cols.map((c) => h("td", {}, pctText(c.facility))), h("td", {})), h("tr", {}, h("th", { scope: "row" }, "Discrimination"), ...qa.cols.map((c) => h("td", {}, c.discrimination == null ? "–" : c.discrimination.toFixed(2))), h("td", {}))));
}

export function viewQlaAnalysis(aid) {
  const d = ctx.data; const a = assignmentById(d, aid); const qa = a && qlaAnalysis(d, a); if (!a) return notFound("That assignment is not here."); if (!qa) return notFound("This assignment has no questions set up yet. Open Marks per question first.");
  const rt = qlaReteach(qa); const box = h("div", { class: "view insights" }); const enough = qa.completeCount >= 2;
  const copyRt = async (r) => { const t = `${r.label}: ${r.point}\n${r.title}\n${r.steps.map((s, i) => `${i + 1}. ${s}`).join("\n")}`; ctx.say((await copyText(t)) ? "Copied." : "Copy is not available here."); };
  put(box, eyebrow(qa.cls.name), h("h1", { tabindex: "-1" }, "Question-level analysis"), h("p", { class: "muted" }, a.title),
    h("div", { class: "overview" }, ring(qa.completeCount, qa.rows.length, { size: 96 }), h("div", {}, h("p", { class: "big" }, `${qa.completeCount} of ${plural(qa.rows.length, "pupil")} fully entered`), h("p", { class: "muted" }, qa.meanPct == null ? "Enter some marks to see the analysis." : `Class mean ${qa.meanPct}% of the marks entered. ${enough ? "Read these as a guide to what to teach next, not as a verdict on any pupil or question." : "Enter marks for at least two pupils for the patterns to mean much."}`),
      h("div", { class: "actions" }, h("a", { class: "btn", href: `#/print/qla/${aid}` }, icon("print"), "Printable QLA sheet"), h("a", { class: "btn ghost", href: `#/qla/${aid}` }, icon("pencil"), "Enter or edit marks"), h("a", { class: "btn ghost", href: `#/rally/${aid}` }, icon("spark"), "Send re-teach points to Rally"), h("button", { class: "btn ghost", type: "button", onclick: () => download(`${slug(a.title)}-qla.csv`, qlaCsv(qa), "text/csv") }, icon("download"), "CSV")))),
    h("section", { "aria-labelledby": "qa-1" }, h("h2", { id: "qa-1" }, "Heat map"), wrap("Heat map: pupils by questions", heatTable(qa)), h("p", { class: "muted small" }, "Cells show the mark as well as colour (four shades from lowest to highest share of the marks). Facility is the share of available marks the class earned. Discrimination compares the top and bottom 27% of pupils on the question" + (qa.groupSize ? ` (${qa.groupSize} pupils in each group).` : "; it needs at least six pupils with marks, so it is blank here."))),
    h("section", { "aria-labelledby": "qa-2" }, h("h2", { id: "qa-2" }, "Each question"), h("ul", { class: "critbars" }, ...qa.cols.map((c) => h("li", {}, h("div", { class: "cb-head" }, h("strong", {}, `${c.q.label} (${c.q.max} ${c.q.max === 1 ? "mark" : "marks"})`), c.q.tags.length ? h("span", { class: "muted small" }, c.q.tags.join(", ")) : null, h("span", { class: "muted small" }, `${pctText(c.facility)} · ${facilityWord(c.facility)}`)),
      h("div", { class: "bar", role: "img", "aria-label": `${c.q.label}: ${Math.round((c.facility ?? 0) * 100)} percent of the marks` }, h("span", { class: "fill", style: `width:${Math.round((c.facility ?? 0) * 100)}%` })), h("p", { class: "muted small" }, `Discrimination ${c.discrimination == null ? "n/a" : c.discrimination.toFixed(2)} (${discriminationWord(c.discrimination)}). Full marks: ${c.full} of ${c.n}.${c.missed.length && c.missed.length <= 8 ? " Under half marks: " + c.missed.join(", ") + "." : c.missed.length ? ` ${c.missed.length} pupils under half marks.` : ""}`))))),
    qa.topics.length ? h("section", { "aria-labelledby": "qa-3" }, h("h2", { id: "qa-3" }, "By topic or skill"), h("ul", { class: "critbars" }, ...qa.topics.map((t) => h("li", {}, h("div", { class: "cb-head" }, h("strong", {}, t.tag), h("span", { class: "muted small" }, `${pctText(t.facility)} across ${t.questions.join(", ")}`)), h("div", { class: "bar", role: "img", "aria-label": `${t.tag}: ${Math.round((t.facility ?? 0) * 100)} percent` }, h("span", { class: "fill" + (t.facility != null && t.facility < 0.6 ? " alt" : ""), style: `width:${Math.round((t.facility ?? 0) * 100)}%` })))))) : null,
    h("section", { "aria-labelledby": "qa-4" }, h("h2", { id: "qa-4" }, "What to reteach"), rt.length ? h("ul", { class: "cards" }, ...rt.map((r) => h("li", { class: "card" }, h("h3", {}, r.kind === "topic" ? `Topic: ${r.label}` : `Question ${r.label}`), h("p", { class: "muted small" }, r.evidence), h("p", {}, h("strong", {}, "Re-teach: "), r.point), r.pupils.length ? h("p", { class: "small" }, h("strong", {}, "Lost marks: "), r.pupils.slice(0, 12).join(", ")) : null, h("h4", {}, r.title), h("ol", {}, ...r.steps.map((s) => h("li", {}, s))), h("button", { class: "btn small ghost", type: "button", onclick: () => copyRt(r) }, icon("copy"), "Copy")))) : h("p", { class: "muted" }, enough ? "No topic or question is below 60% of the marks. A short retrieval starter on the lowest topic would still help." : "Enter more marks to see suggestions.")),
    notice("soft", "This analysis is arithmetic on the marks you entered. The re-teach suggestions are built-in teaching patterns, not generated by an AI, and they cannot know why a question went badly. A question that most pupils lost marks on may also be badly worded or mis-marked, so check it before you reteach."));
  return box;
}

export function viewQlaSheet(aid) {
  const d = ctx.data; const a = assignmentById(d, aid); const qa = a && qlaAnalysis(d, a); if (!qa) return notFound("That QLA sheet is not available.");
  const rt = qlaReteach(qa); const sheet = h("article", { class: "sheet qlasheet", "aria-label": "Question-level analysis" },
    h("header", { class: "sheet-head" }, h("p", { class: "wordmark" }, "Feedforward"), h("h2", {}, `Question-level analysis: ${a.title}`), h("p", { class: "meta" }, `${qa.cls.name} · ${fmtDate(a.date)} · class mean ${qa.meanPct ?? "–"}%`)), heatTable(qa, { print: true }),
    h("p", { class: "small" }, "Facility is the share of the available marks earned. Discrimination compares the top and bottom 27% of pupils. Both are plain arithmetic on the marks entered."),
    qa.topics.length ? h("section", { class: "cbox" }, h("h3", {}, "By topic"), h("p", {}, qa.topics.map((t) => `${t.tag} ${pctText(t.facility)}`).join(" · "))) : null,
    h("section", { class: "cbox" }, h("h3", {}, "What to reteach"), rt.length ? h("ol", {}, ...rt.map((r) => h("li", {}, h("strong", {}, `${r.kind === "topic" ? r.label : r.label} (${pctText(r.facility)}). `), r.point, r.pupils.length ? ` Lost marks: ${r.pupils.slice(0, 10).join(", ")}.` : ""))) : h("p", {}, "No topic or question is below 60% of the marks.")),
    h("section", { class: "dirt" }, h("h3", {}, "Planned response"), h("p", { class: "small" }, "What will I change in the next two lessons?"), h("div", { class: "ruled", "aria-hidden": "true" }, ...Array.from({ length: 4 }, () => h("span", { class: "rule" })))));
  applyPrint(sheet); const box = h("div", { class: "view printview" });
  put(box, h("h1", { class: "sr", tabindex: "-1" }, "Question-level analysis sheet"), h("div", { class: "printbar noprint" }, h("a", { class: "btn ghost", href: `#/qla/${aid}/analysis` }, icon("left"), "Back to the analysis"), h("button", { class: "btn", type: "button", onclick: () => window.print() }, icon("print"), "Print")), printOptions(() => [sheet]), sheet); return box;
}
