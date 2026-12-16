// Rubrics: your own, the bundled templates, and the builder (criteria x levels, descriptors, weightings, grade conversion).
import { ctx } from "./ctx.js";
import { makeId, parseImport } from "./core.js";
import { TEMPLATES, templateById, rubricFromTemplate, SKILLS, BAND_PRESETS, parseBands, bandsToText, validateRubric, score } from "./rubrics.js";
import { h, icon, put, field, errorSummary, plural, eyebrow } from "./ui.js";
import { notFound } from "./v-classes.js";

export function viewRubrics() {
  const d = ctx.data; const box = h("div", { class: "view" });
  const mine = d.rubrics.map((r) => { const n = d.assignments.filter((a) => a.rubricId === r.id).length; return h("li", { class: "card" }, h("h3", {}, h("a", { href: `#/rubrics/${r.id}` }, r.name)), h("p", { class: "muted" }, `${plural(r.criteria.length, "criterion", "criteria")} · ${r.levels.length} levels · used by ${plural(n, "assignment")}`),
    h("div", { class: "actions small" }, h("a", { class: "btn small ghost", href: `#/rubrics/${r.id}` }, icon("pencil"), "Edit"), h("button", { class: "btn small ghost", type: "button", onclick: () => { const copy = { ...structuredClone(r), id: makeId(), name: r.name + " (copy)", criteria: r.criteria.map((k) => ({ ...k, id: makeId() })) }; ctx.commit({ ...ctx.data, rubrics: [...ctx.data.rubrics, copy] }); ctx.say("Rubric duplicated."); ctx.go(`#/rubrics/${copy.id}`); } }, icon("copy"), "Duplicate"),
      h("button", { class: "btn small ghost danger", type: "button", disabled: n > 0, title: n ? "In use by an assignment" : "", onclick: () => { if (confirm(`Delete the rubric "${r.name}"?`)) { ctx.commit({ ...ctx.data, rubrics: ctx.data.rubrics.filter((x) => x.id !== r.id) }); ctx.say("Rubric deleted."); ctx.refresh(); } } }, icon("trash"), "Delete")));
  });
  put(box, eyebrow("Rubrics"), h("h1", { tabindex: "-1" }, "Rubrics"), h("p", { class: "lede" }, "A rubric is criteria across levels, each level with a descriptor, plus a weighting and a way to turn the chosen levels into a score, band or grade. Start from a template or build your own."),
    h("div", { class: "actions" }, h("a", { class: "btn", href: "#/rubrics/new" }, icon("plus"), "Build a rubric")), scaffoldImport(),
    h("section", { "aria-labelledby": "ru-1" }, h("h2", { id: "ru-1" }, "Your rubrics"), mine.length ? h("ul", { class: "cards" }, ...mine) : h("p", { class: "muted" }, "None yet. Copy a template below, or build one from scratch.")),
    h("section", { "aria-labelledby": "ru-2" }, h("h2", { id: "ru-2" }, "Templates"), h("p", { class: "muted" }, "Written for Feedforward. Copying one gives you your own editable version."),
      h("ul", { class: "cards" }, ...TEMPLATES.map((t) => h("li", { class: "card" }, h("h3", {}, t.name), h("p", { class: "muted small" }, `${t.subject} · ${t.kind === "marks" ? "marks-based" : `${t.levels.length} levels`}`), h("ul", { class: "tight" }, ...t.criteria.map((k) => h("li", {}, `${k.name} (×${k.weight})`))), h("a", { class: "btn small ghost", href: `#/rubrics/new/${t.id}` }, icon("copy"), "Use this template"))))));
  return box;
}

export function viewRubric(id, tplId) {
  const d = ctx.data; let R; const isNew = id === "new";
  if (isNew) { const t = tplId ? templateById(tplId) : null; R = t ? rubricFromTemplate(t) : { id: makeId(), name: "", subject: "", kind: "levels", levels: ["Beginning", "Developing", "Secure", "Strong"], task: "", scheme: { preset: "three", maxMarks: 0, bands: BAND_PRESETS.three.bands.map((b) => ({ ...b })) }, criteria: [1, 2, 3].map(() => ({ id: makeId(), name: "", skill: "ideas", weight: 1, desc: ["", "", "", ""] })) }; }
  else { const r = d.rubrics.find((x) => x.id === id); if (!r) return notFound("That rubric is not here."); R = structuredClone(r); }
  const box = h("div", { class: "view formview" }); let errors = {}; let preset = R.scheme.preset || "custom";
  const used = !isNew && d.assignments.some((a) => a.rubricId === R.id);

  const read = () => { // pull the form's current values into R before any redraw
    const g = (i) => box.querySelector("#" + CSS.escape(i)); if (!g("rb-name")) return;
    R.name = g("rb-name").value; R.subject = g("rb-subject").value; R.kind = g("rb-kind").value; const lv = g("rb-levels").value.split(",").map((x) => x.trim()).filter(Boolean).slice(0, 6); if (lv.length) R.levels = lv; R.levels = R.levels.length ? R.levels : ["Level 1", "Level 2"];
    R.criteria.forEach((k, i) => { k.name = g(`rb-c${i}-name`)?.value ?? k.name; k.skill = g(`rb-c${i}-skill`)?.value ?? k.skill; const w = Number(g(`rb-c${i}-weight`)?.value); k.weight = Number.isFinite(w) ? w : k.weight; k.desc = R.levels.map((_, li) => g(`rb-c${i}-d${li}`)?.value ?? k.desc[li] ?? ""); });
    R.scheme.maxMarks = Number(g("rb-max")?.value) || 0; preset = g("rb-preset").value; if (preset === "custom") R.scheme.bands = parseBands(g("rb-bands").value); else if (BAND_PRESETS[preset] && g("rb-bands").dataset.preset !== preset) R.scheme.bands = BAND_PRESETS[preset].bands.map((b) => ({ ...b })); else R.scheme.bands = parseBands(g("rb-bands").value);
    R.scheme.preset = preset;
  };
  function preview() {
    const rows = R.levels.map((lv, i) => { const levels = Object.fromEntries(R.criteria.map((k) => [k.id, i])); const sc = score(R, levels); return h("tr", {}, h("th", { scope: "row" }, `Every criterion at ${lv}`), h("td", {}, sc.pct != null ? `${sc.pct}%` : "–"), h("td", {}, R.kind === "marks" ? `${sc.marks} / ${sc.max}` : sc.band || "–")); });
    return h("table", { class: "ptable" }, h("caption", {}, "What the conversion gives"), h("thead", {}, h("tr", {}, h("th", { scope: "col" }, "If"), h("th", { scope: "col" }, "Score"), h("th", { scope: "col" }, R.kind === "marks" ? "Marks" : "Band or grade"))), h("tbody", {}, ...rows));
  }
  function paint() {
    const f = (o) => field(o, errors); const crits = R.criteria.map((k, i) => h("fieldset", { class: "critedit" }, h("legend", {}, `Criterion ${i + 1}`),
      h("div", { class: "row3" }, f({ id: `rb-c${i}-name`, label: "Name", value: k.name, required: true, maxlength: 80 }), f({ id: `rb-c${i}-skill`, label: "Skill (picks the comments)", type: "select", options: Object.entries(SKILLS), value: k.skill }), f({ id: `rb-c${i}-weight`, label: "Weighting", type: "number", min: 0.1, max: 10, step: 0.1, value: k.weight, hint: "1 is normal; 2 counts double." })),
      h("div", { class: "descs" }, ...R.levels.map((lv, li) => f({ id: `rb-c${i}-d${li}`, label: `${li + 1}. ${lv}: descriptor`, type: "textarea", rows: 2, value: k.desc[li] ?? "" }))),
      h("div", { class: "actions small" }, h("button", { class: "btn small ghost", type: "button", disabled: i === 0, onclick: () => move(i, -1) }, "Move up"), h("button", { class: "btn small ghost", type: "button", disabled: i === R.criteria.length - 1, onclick: () => move(i, 1) }, "Move down"),
        h("button", { class: "btn small ghost", type: "button", onclick: () => { read(); R.criteria.splice(i + 1, 0, { ...structuredClone(k), id: makeId(), name: k.name + " (copy)" }); paint(); } }, icon("copy"), "Duplicate"), h("button", { class: "btn small ghost danger", type: "button", onclick: () => { read(); R.criteria.splice(i, 1); paint(); ctx.say("Criterion removed."); } }, icon("trash"), "Remove"))));
    const form = h("form", { class: "qform", novalidate: true, onsubmit: (e) => { e.preventDefault(); read(); R.levels = R.levels.map((l) => l.slice(0, 30)); R.criteria.forEach((k) => (k.desc = R.levels.map((_, li) => k.desc[li] ?? ""))); const errs = validateRubric(R);
      if (errs && Object.keys(errs).length) { errors = errs; paint(); document.getElementById("err-summary")?.focus(); return; } const clean = { ...R, name: R.name.trim().slice(0, 80), criteria: R.criteria.map((k) => ({ ...k, name: k.name.trim().slice(0, 80) })) };
      ctx.commit({ ...ctx.data, rubrics: isNew ? [...ctx.data.rubrics, clean] : ctx.data.rubrics.map((x) => (x.id === R.id ? clean : x)) }); ctx.say("Rubric saved."); ctx.go("#/rubrics"); } },
      errorSummary(errors, box), f({ id: "rb-name", label: "Rubric name", value: R.name, required: true, maxlength: 80 }), h("div", { class: "row2" }, f({ id: "rb-subject", label: "Subject", value: R.subject, maxlength: 30, hint: "Picks subject-specific comments, for example English, Science, History, Maths." }), f({ id: "rb-kind", label: "How levels count", type: "select", options: [["levels", "Levels (lowest level still earns some credit)"], ["marks", "Marks (lowest level is zero)"]], value: R.kind })),
      f({ id: "rb-levels", label: "Level names, lowest first", value: R.levels.join(", "), hint: "Comma separated, between 2 and 6. Changing them keeps your descriptors in order.", required: true }),
      h("h2", {}, "Criteria"), used ? h("p", { class: "notice soft" }, "This rubric is used by an assignment. Changing level names is fine; if you change the number of levels, marks that no longer fit are left unscored.") : null,
      ...crits, h("button", { class: "btn ghost", id: "rb-add", type: "button", onclick: () => { read(); R.criteria.push({ id: makeId(), name: "", skill: "ideas", weight: 1, desc: R.levels.map(() => "") }); paint(); document.getElementById(`rb-c${R.criteria.length - 1}-name`)?.focus(); } }, icon("plus"), "Add a criterion"),
      h("h2", {}, "Score, band or grade"), h("div", { class: "row2" }, f({ id: "rb-preset", label: "Conversion", type: "select", options: [...Object.entries(BAND_PRESETS).map(([k, v]) => [k, v.label]), ["custom", "Custom boundaries"]], value: preset }), R.kind === "marks" ? f({ id: "rb-max", label: "Total marks available", type: "number", min: 0, max: 1000, value: R.scheme.maxMarks || "", hint: "Leave empty to use the sum of the weighted maximum marks." }) : h("div")),
      field({ id: "rb-bands", label: "Boundaries (minimum percentage, then label, one per line)", type: "textarea", rows: 5, value: bandsToText(R.scheme.bands), hint: "For example: 40 Expected. These are your boundaries: check them against your own school's guidance." }), preview(),
      h("div", { class: "actions" }, h("button", { class: "btn", type: "submit" }, "Save rubric"), h("a", { class: "btn ghost", href: "#/rubrics" }, "Cancel")));
    form.querySelector("#rb-bands").dataset.preset = preset; form.querySelector("#rb-preset").addEventListener("change", () => { read(); paint(); document.getElementById("rb-preset")?.focus(); });
    form.querySelector("#rb-kind").addEventListener("change", () => { read(); paint(); document.getElementById("rb-kind")?.focus(); }); form.querySelector("#rb-levels").addEventListener("change", () => { read(); R.criteria.forEach((k) => { k.desc = R.levels.map((_, li) => k.desc[li] ?? ""); }); paint(); document.getElementById("rb-levels")?.focus(); });
    put(box, eyebrow("Rubrics"), h("h1", { tabindex: "-1" }, isNew ? "Build a rubric" : "Edit rubric"), form);
  }
  function move(i, dir) { read(); const j = i + dir; if (j < 0 || j >= R.criteria.length) return; [R.criteria[i], R.criteria[j]] = [R.criteria[j], R.criteria[i]]; paint(); ctx.say(`Criterion moved ${dir < 0 ? "up" : "down"}.`); }
  paint(); return box;
}

/** Import a rubric file (for example from Scaffold). Only the rubrics in the file are added; nothing else is touched. */
function scaffoldImport() {
  const out = h("div", { role: "status" }); let pending = null;
  const paintOut = (err) => put(out, err ? h("p", { class: "err", role: "alert" }, err) : null, pending ? h("div", { class: "card flat" }, h("p", {}, h("strong", {}, plural(pending.length, "rubric")), " found in the file:"), h("ul", {}, ...pending.map((r) => h("li", {}, `${r.name} (${plural(r.criteria.length, "criterion", "criteria")}, ${r.levels.length} levels)`))), h("p", { class: "muted small" }, "Nothing else in the file will be added."),
    h("div", { class: "actions" }, h("button", { class: "btn small", type: "button", onclick: () => { const have = new Set(ctx.data.rubrics.map((r) => r.id)); const add = pending.map((r) => (have.has(r.id) ? { ...r, id: makeId() } : r)); ctx.commit({ ...ctx.data, rubrics: [...ctx.data.rubrics, ...add] }); ctx.say(`${plural(add.length, "rubric")} added.`); pending = null; ctx.refresh(); } }, "Add to my rubrics"), h("button", { class: "btn small ghost", type: "button", onclick: () => { pending = null; paintOut(); } }, "Cancel"))) : null);
  return h("section", { class: "card", "aria-labelledby": "si-h" }, h("h2", { id: "si-h" }, "Import a rubric file"), h("p", { class: "muted" }, "Scaffold can turn a lesson's success criteria into a rubric file. Choose that file here, or any Feedforward backup, to add its rubrics. Pupils' work in a backup is never added from here."),
    h("div", { class: "field" }, h("label", { for: "si-file" }, "Rubric file"), h("input", { id: "si-file", type: "file", accept: "application/json,.json", onchange: async (e) => { const f = e.target.files[0]; if (!f) return; if (f.size > 5e6) { pending = null; return paintOut("That file is too large to be a rubric file."); } const r = parseImport(await f.text()); if (!r.ok) { pending = null; return paintOut(r.error); } if (!r.data.rubrics.length) { pending = null; return paintOut("That file has no rubrics in it."); } pending = r.data.rubrics; paintOut(); } })), out);
}
