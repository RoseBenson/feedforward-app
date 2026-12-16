// Data model, validation, backup and restore, merging, CSV. Pure functions: no DOM, no storage, no network.
// Shape of the data (everything lives in this browser):
//   classes[]      { id, name, year, subject, pupils: [{ id, tag, pro }] }       pupils are initials or nicknames, never full names
//   assignments[]  { id, classId, title, task, date, rubricId, qla? }       qla: { questions: [{ id, label, max, tags[] }] } for marks per question
//   targets[]      { id, classId, pupilId, text, skill, created, status, met }   a pupil's targets across assignments
//   mods[]         moderation references: agreed marks for named items, to compare your own marking with
//   runs{}         marking-run progress per assignment, so a run resumes where it stopped
//   bankMeta       { fav[], uses{} } favourites and usage counts for the built-in comments
//   rubrics[]      see rubrics.js
//   records[]      { id, assignmentId, pupilId, text, levels{critId:n}, marks{qid:n}, notes[], flags{key:state}, fb{}, tasks[], marked, markedAt, secs, updated }
//   bank[]         the teacher's own saved comments { id, kind, skill, text, fav, tags[], subject }
//   settings       { tone, voice, person, praise, theme }
let counter = 0;
export const makeId = () => Date.now().toString(36) + (counter++).toString(36) + Math.random().toString(36).slice(2, 6);
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

export const LIMITS = { text: 20000, name: 60, task: 1500, comment: 1200, tag: 24, pupils: 60, classes: 40, assignments: 400, records: 5000, bank: 3000, rubrics: 80, backupBytes: 40e6, notes: 60, questions: 40, targets: 3000, mods: 30, modItems: 80, tasks: 12, favs: 600, runs: 400, codes: 24 };
export const SCHEMA_VERSION = 2;
export const TONES = { warm: "Warm", concise: "Concise", formal: "Formal" };
export const VOICES = { older: "Older pupils (secondary)", younger: "Younger pupils (primary)" };
export const PERSONS = { you: "Speak to the pupil (you)", third: "About the pupil (third person, for reports)" };
export const PRONOUNS = { they: "they / them", she: "she / her", he: "he / him" };
export const KINDS = { well: "What went well", improve: "Even better if", next: "Next step", praise: "Praise" };

export const newSettings = () => ({ tone: "warm", voice: "older", person: "you", praise: true, name: "", codes: null, breakMins: 40 });
export const newData = () => ({ v: SCHEMA_VERSION, classes: [], assignments: [], rubrics: [], records: [], bank: [], targets: [], mods: [], runs: {}, bankMeta: { fav: [], uses: {} }, settings: newSettings(), meta: {} });

const str = (v, max) => (typeof v === "string" ? v.slice(0, max) : "");
const num = (v, lo, hi, d) => (Number.isFinite(v) && v >= lo && v <= hi ? v : d);
const arr = (v, max) => (Array.isArray(v) ? v.slice(0, max) : []);
const idOk = (v) => typeof v === "string" && /^[\w-]{1,40}$/.test(v) && !["__proto__", "constructor", "prototype"].includes(v);

// Hint shown wherever a pupil is added. Full names are discouraged on purpose.
export const NAME_NUDGE = "Use initials or a nickname, not a full name. Feedforward never needs one, and keeping names out means a lost device or a shared screen reveals nothing about a child.";
const FULLNAME = /^\p{Lu}\p{Ll}{2,}\s+\p{Lu}\p{Ll}{2,}/u;
export const looksLikeFullName = (s) => FULLNAME.test(String(s).trim());

export function validateClass(v) {
  const errors = {}; if (!String(v.name ?? "").trim()) errors["cl-name"] = "Give the class a name, for example 7B English."; else if (v.name.length > LIMITS.name) errors["cl-name"] = `Keep the name under ${LIMITS.name} characters.`;
  return { ok: !Object.keys(errors).length, errors, value: { name: str(v.name, LIMITS.name).trim(), year: str(v.year, 12).trim(), subject: str(v.subject, 30).trim() } };
}
// "AB, CD, Sparky" or one per line -> pupils. Duplicates within the class are removed and full-name-looking entries are reported.
export function parsePupils(text, existing = []) {
  const have = new Set(existing.map((p) => p.tag.toLowerCase())); const out = []; const warn = [];
  for (const raw of String(text ?? "").split(/[\n,;]+/)) { const tag = raw.trim().replace(/\s+/g, " ").slice(0, LIMITS.tag); if (!tag || have.has(tag.toLowerCase())) continue; have.add(tag.toLowerCase()); if (looksLikeFullName(tag)) warn.push(tag); out.push({ id: makeId(), tag, pro: "they" }); }
  return { pupils: out.slice(0, LIMITS.pupils - existing.length), fullNames: warn };
}
export function validateAssignment(v) {
  const errors = {}; if (!String(v.title ?? "").trim()) errors["as-title"] = "Give the assignment a title."; if (!v.classId) errors["as-class"] = "Choose a class."; if (!v.rubricId && !v.qla) errors["as-rubric"] = "Choose a rubric (you can edit it afterwards), or choose marks per question.";
  if (v.date && !/^\d{4}-\d{2}-\d{2}$/.test(v.date)) errors["as-date"] = "Use a valid date.";
  return { ok: !Object.keys(errors).length, errors, value: { classId: v.classId, rubricId: v.rubricId || "", title: str(v.title, 100).trim(), task: str(v.task, LIMITS.task).trim(), date: v.date || today() } };
}

export const recordId = (assignmentId, pupilId) => `${assignmentId}:${pupilId}`;
export const newRecord = (assignmentId, pupilId) => ({ id: recordId(assignmentId, pupilId), assignmentId, pupilId, text: "", levels: {}, marks: {}, notes: [], flags: {}, fb: { well: "", improve: "", next: "", praise: "", src: {}, seeds: {}, used: [] }, tasks: [], marked: false, markedAt: "", secs: 0, updated: "" });
export const getRecord = (data, aid, pid) => { const r = data.records.find((x) => x.id === recordId(aid, pid)); return r ? { ...newRecord(aid, pid), ...r, marks: r.marks ?? {}, tasks: r.tasks ?? [] } : newRecord(aid, pid); };
export function putRecord(data, rec) { const r = { ...rec, updated: new Date().toISOString() }; const has = data.records.some((x) => x.id === r.id); return { ...data, records: has ? data.records.map((x) => (x.id === r.id ? r : x)) : [...data.records, r] }; }
export const classById = (d, id) => d.classes.find((c) => c.id === id);
export const assignmentById = (d, id) => d.assignments.find((a) => a.id === id);
export const rubricById = (d, id) => d.rubrics.find((r) => r.id === id);
export const recordsFor = (d, aid) => d.records.filter((r) => r.assignmentId === aid);
export const isMarked = (r) => !!r?.marked;
export function progress(d, a) { const c = classById(d, a.classId); const total = c?.pupils.length ?? 0; const done = c ? c.pupils.filter((p) => isMarked(d.records.find((r) => r.id === recordId(a.id, p.id)))).length : 0; return { done, total }; }

// removing things also removes what points at them, so nothing is left dangling
const dropKeys = (o, keys) => Object.fromEntries(Object.entries(o ?? {}).filter(([k]) => !keys.has(k)));
export function deleteClass(d, id) { const aids = new Set(d.assignments.filter((a) => a.classId === id).map((a) => a.id)); return { ...d, classes: d.classes.filter((c) => c.id !== id), assignments: d.assignments.filter((a) => a.classId !== id), records: d.records.filter((r) => !aids.has(r.assignmentId)), targets: (d.targets ?? []).filter((t) => t.classId !== id), runs: dropKeys(d.runs, aids) }; }
export function deleteAssignment(d, id) { return { ...d, assignments: d.assignments.filter((a) => a.id !== id), records: d.records.filter((r) => r.assignmentId !== id), runs: dropKeys(d.runs, new Set([id])) }; }
export function deletePupil(d, classId, pid) { return { ...d, classes: d.classes.map((c) => (c.id === classId ? { ...c, pupils: c.pupils.filter((p) => p.id !== pid) } : c)), records: d.records.filter((r) => r.pupilId !== pid), targets: (d.targets ?? []).filter((t) => t.pupilId !== pid) }; }

// ---- time saved: an honest estimate ----------------------------------------------------------------------------------
export const SECONDS_PER_COMMENT = 40;
// A composed section the teacher kept as it came counts fully, one they edited counts half, one typed from scratch counts nothing.
export function timeSaved(d) {
  let credit = 0, sections = 0;
  for (const r of d.records) { if (!r.marked) continue; for (const k of ["well", "improve", "next", "praise"]) { const src = r.fb?.src?.[k]; if (!r.fb?.[k]) continue; sections++; if (src === "auto") credit += 1; else if (src === "edited") credit += 0.5; } }
  return { seconds: Math.round(credit * SECONDS_PER_COMMENT), sections, credit };
}
export const fmtDuration = (s) => (s < 60 ? `${s} seconds` : s < 3600 ? `${Math.round(s / 60)} minutes` : `${Math.floor(s / 3600)} h ${Math.round((s % 3600) / 60)} min`);

// ---- CSV ------------------------------------------------------------------------------------------------------------------
// Cells starting with = + - @ are prefixed with an apostrophe so a spreadsheet never runs pupil text as a formula.
export const csvCell = (v) => { let s = String(v ?? ""); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
/** A small, strict CSV reader: quoted cells, doubled quotes, CRLF or LF. Returns rows of strings. Never evaluates anything. */
export function parseCsv(text) {
  const rows = []; let row = [], cell = "", q = false; const t = String(text ?? "");
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) { if (ch === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
    else if (ch === '"' && cell === "") q = true; else if (ch === ",") { row.push(cell); cell = ""; } else if (ch === "\n" || ch === "\r") { if (ch === "\r" && t[i + 1] === "\n") i++; row.push(cell); cell = ""; rows.push(row); row = []; } else cell += ch;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); } return rows;
}
export const toCsv = (rows) => rows.map((r) => r.map(csvCell).join(",")).join("\r\n");

// ---- backup and restore ----------------------------------------------------------------------------------------------------
export const exportJson = (data) => JSON.stringify({ app: "feedforward", exportedAt: new Date().toISOString(), data });

const ISO = /^\d{4}-\d{2}-\d{2}(T[\d:.]+Z?)?$/;
const isoOr = (v, d = "") => (typeof v === "string" && ISO.test(v) && v.length <= 30 ? v : d);
const half = (v, hi) => (Number.isFinite(v) && v >= 0 && v <= hi && Math.round(v * 2) === v * 2 ? v : null);
/** Marks per question: [{ id, label, max, tags[] }]. Anything unexpected is dropped. */
export function cleanQla(q) {
  if (!q || typeof q !== "object" || !Array.isArray(q.questions)) return null; const seen = new Set();
  const questions = q.questions.slice(0, LIMITS.questions).filter((x) => x && idOk(x.id) && !seen.has(x.id) && seen.add(x.id) && Number.isFinite(x.max) && x.max >= 1 && x.max <= 100).map((x) => ({ id: x.id, label: str(x.label, 20).trim() || "Q", max: Math.round(x.max * 2) / 2, tags: arr(x.tags, 4).map((t) => str(t, 24).trim()).filter(Boolean) }));
  return questions.length ? { questions } : null;
}
function cleanNotes(v) { return arr(v, LIMITS.notes).filter((n) => n && typeof n === "object").map((n) => ({ id: idOk(n.id) ? n.id : makeId(), kind: ["strength", "fix", "note"].includes(n.kind) ? n.kind : "note", code: str(n.code, 8), text: str(n.text, LIMITS.comment), fk: str(n.fk, 120), start: num(n.start, 0, LIMITS.text, 0), end: num(n.end, 0, LIMITS.text, 0), quote: str(n.quote, 200) })); }
function cleanRubric(r) {
  const levels = arr(r.levels, 6).map((l) => str(l, 30)).filter(Boolean); if (levels.length < 2 || !idOk(r.id)) return null;
  const crit = arr(r.criteria, 20).filter((k) => k && idOk(k.id)).map((k) => ({ id: k.id, name: str(k.name, 80), skill: str(k.skill, 20) || "ideas", weight: num(k.weight, 0.1, 10, 1), desc: levels.map((_, i) => str(k.desc?.[i], 400)) }));
  const bands = arr(r.scheme?.bands, 12).filter((b) => b && Number.isFinite(b.min)).map((b) => ({ min: num(b.min, 0, 100, 0), label: str(b.label, 40) }));
  return { id: r.id, name: str(r.name, 80), subject: str(r.subject, 30), kind: r.kind === "marks" ? "marks" : "levels", levels, criteria: crit, template: str(r.template, 30), task: str(r.task, 12), scheme: { preset: str(r.scheme?.preset, 10), maxMarks: num(r.scheme?.maxMarks, 0, 1000, 0), bands } };
}
function cleanRecord(r) {
  if (!r || typeof r.id !== "string" || !idOk(r.assignmentId) || !idOk(r.pupilId)) return null; const levels = {}; for (const [k, v] of Object.entries(r.levels ?? {}).slice(0, 20)) if (idOk(k) && Number.isInteger(v) && v >= 0 && v < 6) levels[k] = v;
  const flags = {}; for (const [k, v] of Object.entries(r.flags ?? {}).slice(0, 400)) if (typeof k === "string" && k.length < 120 && ["ignored", "accepted"].includes(v)) flags[k] = v;
  const fb = r.fb ?? {}; const src = {}; for (const k of ["well", "improve", "next", "praise"]) if (["auto", "edited", "manual"].includes(fb.src?.[k])) src[k] = fb.src[k];
  const marks = {}; for (const [k, v] of Object.entries(r.marks ?? {}).slice(0, LIMITS.questions)) if (idOk(k) && half(v, 100) != null) marks[k] = v;
  const tasks = arr(r.tasks, LIMITS.tasks).filter((t) => t && typeof t === "object" && str(t.text, 300)).map((t) => ({ id: idOk(t.id) ? t.id : makeId(), text: str(t.text, 300), done: t.done === true }));
  return { id: r.id.slice(0, 90), assignmentId: r.assignmentId, pupilId: r.pupilId, text: str(r.text, LIMITS.text), levels, marks, tasks, markedAt: isoOr(r.markedAt), secs: num(r.secs, 0, 86400, 0), notes: cleanNotes(r.notes), flags, marked: r.marked === true, updated: str(r.updated, 30),
    fb: { well: str(fb.well, LIMITS.comment), improve: str(fb.improve, LIMITS.comment), next: str(fb.next, LIMITS.comment), praise: str(fb.praise, LIMITS.comment), src, seeds: {}, used: arr(fb.used, 40).filter((x) => typeof x === "string" && x.length < 20) } };
}
export function cleanMod(m) {
  if (!m || typeof m !== "object" || !idOk(m.id)) return null; const levels = arr(m.levels, 6).map((l) => str(l, 30)).filter(Boolean); const criteria = arr(m.criteria, 20).map((c) => str(c, 80)).filter(Boolean); if (!criteria.length) return null;
  const items = arr(m.items, LIMITS.modItems).filter((i) => i && typeof i === "object" && str(i.label, LIMITS.tag)).map((i) => ({ label: str(i.label, LIMITS.tag), marks: criteria.map((_, k) => (Number.isInteger(i.marks?.[k]) && i.marks[k] >= 0 && i.marks[k] < 6 ? i.marks[k] : null)) }));
  const own = Array.isArray(m.own) ? items.map((_, i) => criteria.map((__, k) => (Number.isInteger(m.own[i]?.[k]) && m.own[i][k] >= 0 && m.own[i][k] < 6 ? m.own[i][k] : null))) : null;
  return { id: m.id, title: str(m.title, 80), date: isoOr(m.date, today()), source: m.source === "colleague" ? "colleague" : "own", levels, criteria, items, own };
}
/** Marking codes the teacher has set up: [{ code, meaning, kind }] or null for the defaults. */
export function cleanCodes(v) {
  if (!Array.isArray(v)) return null; const seen = new Set();
  const out = v.slice(0, LIMITS.codes).filter((c) => c && typeof c === "object").map((c) => ({ code: str(c.code, 6).trim(), meaning: str(c.meaning, 120).trim(), kind: ["strength", "fix", "note"].includes(c.kind) ? c.kind : "fix" })).filter((c) => c.code && c.meaning && !seen.has(c.code) && seen.add(c.code));
  return out.length ? out : null;
}
// Validates and sanitises a whole backup. Anything unexpected is dropped; strings are truncated; nothing is ever executed.
export function parseImport(text) {
  if (typeof text !== "string" || text.length > LIMITS.backupBytes) return { ok: false, error: "That file is too large to be a Feedforward backup." };
  let j; try { j = JSON.parse(text); } catch { return { ok: false, error: "That file is not valid JSON, so it cannot be a Feedforward backup." }; }
  if (!j || typeof j !== "object" || j.app !== "feedforward" || !j.data || typeof j.data !== "object") return { ok: false, error: "That does not look like a Feedforward backup." };
  const d = j.data; const out = newData();
  out.classes = arr(d.classes, LIMITS.classes).filter((c) => c && idOk(c.id)).map((c) => ({ id: c.id, name: str(c.name, LIMITS.name), year: str(c.year, 12), subject: str(c.subject, 30), pupils: arr(c.pupils, LIMITS.pupils).filter((p) => p && idOk(p.id) && str(p.tag, LIMITS.tag)).map((p) => ({ id: p.id, tag: str(p.tag, LIMITS.tag), pro: ["she", "he", "they"].includes(p.pro) ? p.pro : "they" })) }));
  out.assignments = arr(d.assignments, LIMITS.assignments).filter((a) => a && idOk(a.id) && idOk(a.classId)).map((a) => ({ id: a.id, classId: a.classId, rubricId: str(a.rubricId, 40), title: str(a.title, 100), task: str(a.task, LIMITS.task), date: /^\d{4}-\d{2}-\d{2}$/.test(a.date) ? a.date : today(), ...(cleanQla(a.qla) ? { qla: cleanQla(a.qla) } : {}) }));
  out.rubrics = arr(d.rubrics, LIMITS.rubrics).map((r) => cleanRubric(r ?? {})).filter(Boolean);
  out.records = arr(d.records, LIMITS.records).map(cleanRecord).filter(Boolean);
  out.bank = arr(d.bank, LIMITS.bank).filter((b) => b && idOk(b.id) && ["well", "improve", "next", "praise"].includes(b.kind) && str(b.text, LIMITS.comment)).map((b) => ({ id: b.id, kind: b.kind, skill: str(b.skill, 20), text: str(b.text, LIMITS.comment), fav: b.fav === true, tags: arr(b.tags, 6).map((t) => str(t, 20)).filter(Boolean), subject: str(b.subject, 30), uses: num(b.uses, 0, 1e6, 0), last: isoOr(b.last) }));
  out.targets = arr(d.targets, LIMITS.targets).filter((t) => t && idOk(t.id) && idOk(t.classId) && idOk(t.pupilId) && str(t.text, 200).trim()).map((t) => ({ id: t.id, classId: t.classId, pupilId: t.pupilId, text: str(t.text, 200).trim(), skill: str(t.skill, 20), created: isoOr(t.created, today()), status: ["open", "met", "dropped"].includes(t.status) ? t.status : "open", met: isoOr(t.met) }));
  out.mods = arr(d.mods, LIMITS.mods).map(cleanMod).filter(Boolean);
  out.runs = {}; for (const [k, v] of Object.entries(d.runs ?? {}).slice(0, LIMITS.runs)) if (idOk(k) && v && typeof v === "object") out.runs[k] = { started: isoOr(v.started), lastAt: isoOr(v.lastAt), secs: num(v.secs, 0, 1e7, 0), breaks: num(v.breaks, 0, 1000, 0), on: v.on === true, order: arr(v.order, LIMITS.pupils).filter(idOk) };
  out.bankMeta = { fav: [...new Set(arr(d.bankMeta?.fav, LIMITS.favs).filter((x) => typeof x === "string" && x.length < 40))], uses: {} }; for (const [k, v] of Object.entries(d.bankMeta?.uses ?? {}).slice(0, 1500)) if (typeof k === "string" && k.length < 40 && Number.isInteger(v) && v > 0 && v < 1e6) out.bankMeta.uses[k] = v;
  const s = d.settings ?? {}; out.settings = { tone: Object.hasOwn(TONES, s.tone) ? s.tone : "warm", voice: Object.hasOwn(VOICES, s.voice) ? s.voice : "older", person: Object.hasOwn(PERSONS, s.person) ? s.person : "you", praise: s.praise !== false, name: str(s.name, 40), codes: cleanCodes(s.codes), breakMins: num(s.breakMins, 10, 180, 40) };
  out.meta = { example: d.meta?.example === true };
  return { ok: true, data: out };
}
// Adds what is missing. Items that already exist (same id) keep the version already here, and nothing is ever removed.
export function mergeData(base, inc) {
  let added = 0; const out = { ...base, settings: base.settings, meta: base.meta };
  const mergeList = (key, extra) => { const have = new Set(base[key].map((x) => x.id)); const fresh = inc[key].filter((x) => !have.has(x.id)); added += fresh.length; out[key] = [...base[key], ...fresh]; if (extra) extra(); };
  mergeList("rubrics"); mergeList("assignments"); mergeList("records"); mergeList("bank"); mergeList("targets"); mergeList("mods");
  out.runs = { ...(inc.runs ?? {}), ...(base.runs ?? {}) }; out.bankMeta = { fav: [...new Set([...(base.bankMeta?.fav ?? []), ...(inc.bankMeta?.fav ?? [])])], uses: { ...(inc.bankMeta?.uses ?? {}), ...(base.bankMeta?.uses ?? {}) } };
  // pupils added to a class that already exists are merged too
  const haveClass = new Map(base.classes.map((c) => [c.id, c])); const classes = base.classes.map((c) => { const i = inc.classes.find((x) => x.id === c.id); if (!i) return c; const ids = new Set(c.pupils.map((p) => p.id)); const more = i.pupils.filter((p) => !ids.has(p.id)); added += more.length; return { ...c, pupils: [...c.pupils, ...more] }; });
  const newClasses = inc.classes.filter((c) => !haveClass.has(c.id)); added += newClasses.length; out.classes = [...classes, ...newClasses];
  return { data: out, added };
}
