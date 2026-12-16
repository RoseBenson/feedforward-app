// Question-level analysis for marks-based assignments: marks per question per pupil, facility and discrimination per question,
// topic summaries, a "what to reteach" list, and CSV in and out. Pure functions: no DOM, no storage, no network.
// An assignment holds qla: { questions: [{ id, label, max, tags[] }] } and each record holds marks: { questionId: number }.
// A blank mark means "not entered". The numbers are plain arithmetic on marks the teacher typed; nothing is graded for them.
import { classById, getRecord, putRecord, csvCell, parseCsv, cleanQla, recordId, makeId, LIMITS } from "./core.js";
import { RETEACH } from "./insights.js";
import { SKILLS } from "./rubrics.js";

const round = (n, d = 2) => Math.round(n * 10 ** d) / 10 ** d;
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);

/** "Q1 | 4 | fractions, ratio" per line (or tab or comma separated) -> questions. Existing ids are kept by position so marks stay attached. */
export function parseQuestionList(text, existing = []) {
  const questions = [], problems = []; let capped = false; const lines = String(text ?? "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  lines.forEach((line, i) => {
    if (questions.length >= LIMITS.questions) { if (!capped) problems.push(`Only the first ${LIMITS.questions} questions were kept.`); capped = true; return; }
    const f = /[|\t]/.test(line) ? line.split(/[|\t]/).map((s) => s.trim()) : line.split(",").map((s) => s.trim()); let label, max, tagText;
    if (f.length === 1 && /^\d+(\.5)?$/.test(f[0])) { label = `Q${i + 1}`; max = Number(f[0]); tagText = ""; } else { label = f[0]; max = Number(f[1]); tagText = f.slice(2).join(","); }
    if (!label) label = `Q${i + 1}`; if (!(max >= 1 && max <= 100)) { problems.push(`Line ${i + 1}: "${line.slice(0, 40)}" needs a maximum mark between 1 and 100.`); return; }
    const tags = [...new Set(tagText.split(/[,;]/).map((t) => t.trim().slice(0, 24)).filter(Boolean))].slice(0, 4);
    questions.push({ id: existing[questions.length]?.id ?? `q${makeId()}`, label: label.slice(0, 20), max: Math.round(max * 2) / 2, tags });
  });
  const qs = questions; const labels = new Set(); for (const q of qs) { let l = q.label, n = 2; while (labels.has(l)) l = `${q.label.slice(0, 17)} ${n++}`; labels.add(l); q.label = l; }
  return { questions: qs, problems };
}
export const questionListText = (qs) => (qs ?? []).map((q) => `${q.label} | ${q.max}${q.tags.length ? " | " + q.tags.join(", ") : ""}`).join("\n");

/** Reads a typed mark. Blank clears. Returns { ok, value (number or null), error }. */
export function parseMark(text, max) {
  const t = String(text ?? "").trim(); if (t === "") return { ok: true, value: null, error: "" };
  if (!/^\d+(\.\d)?$/.test(t)) return { ok: false, value: null, error: "Type a number, such as 3 or 2.5." };
  const v = Number(t); if (Math.round(v * 2) !== v * 2) return { ok: false, value: null, error: "Use whole or half marks." };
  if (v > max) return { ok: false, value: null, error: `The most this question can score is ${max}.` };
  return { ok: true, value: v, error: "" };
}

/** Facility words and discrimination words, so a number never stands alone. */
export const facilityWord = (f) => (f == null ? "no marks yet" : f < 0.3 ? "very hard" : f < 0.5 ? "hard" : f < 0.75 ? "about right" : f < 0.9 ? "easy" : "very easy");
export const discriminationWord = (d) => (d == null ? "not enough pupils" : d >= 0.4 ? "separates well" : d >= 0.3 ? "separates fairly" : d >= 0.2 ? "weak separation" : d >= 0 ? "poor separation" : "reverse: check the question or the marking");
/** Heat band 1 (lowest) to 4 (highest) for a mark out of max; null when not entered. */
export const heatBand = (mark, max) => (mark == null ? null : Math.min(4, Math.max(1, Math.ceil((mark / max) * 4))));

/**
 * The class grid and per-question statistics.
 * facility = mean mark / max mark among pupils with that mark entered.
 * discrimination = facility among the top 27% of pupils minus facility among the bottom 27%, ranking pupils by their percentage
 * across the questions they have entered (needs at least 6 ranked pupils; the groups never overlap).
 */
export function qlaAnalysis(data, assignment) {
  const qs = assignment?.qla?.questions; const cls = classById(data, assignment?.classId); if (!qs?.length || !cls) return null;
  const rows = cls.pupils.map((pupil) => {
    const rec = data.records.find((r) => r.id === recordId(assignment.id, pupil.id)); const marks = rec?.marks ?? {}; const entered = qs.filter((q) => marks[q.id] != null);
    const got = entered.reduce((s, q) => s + marks[q.id], 0), possible = entered.reduce((s, q) => s + q.max, 0);
    return { pupil, rec, marks, entered: entered.length, total: got, possible, pct: possible ? round((got / possible) * 100, 1) : null, complete: entered.length === qs.length };
  });
  const ranked = rows.filter((r) => r.entered >= Math.max(1, Math.ceil(qs.length / 2))).sort((a, b) => b.pct - a.pct || a.pupil.tag.localeCompare(b.pupil.tag));
  const k = ranked.length >= 6 ? Math.max(1, Math.round(ranked.length * 0.27)) : 0; const top = ranked.slice(0, k), bottom = ranked.slice(ranked.length - k);
  const fac = (set, q) => { const m = set.filter((r) => r.marks[q.id] != null).map((r) => r.marks[q.id] / q.max); return m.length ? mean(m) : null; };
  const cols = qs.map((q) => {
    const got = rows.filter((r) => r.marks[q.id] != null); const f = got.length ? mean(got.map((r) => r.marks[q.id] / q.max)) : null;
    const ft = k ? fac(top, q) : null, fb = k ? fac(bottom, q) : null; const d = ft != null && fb != null ? round(ft - fb) : null;
    return { q, n: got.length, mean: got.length ? round(mean(got.map((r) => r.marks[q.id]))) : null, facility: f == null ? null : round(f), discrimination: d, missed: rows.filter((r) => r.marks[q.id] != null && r.marks[q.id] / q.max < 0.5).map((r) => r.pupil.tag), full: got.filter((r) => r.marks[q.id] === q.max).length };
  });
  const tagMap = new Map(); for (const c of cols) for (const t of c.q.tags) { const e = tagMap.get(t) ?? { tag: t, labels: [], got: 0, possible: 0 }; e.labels.push(c.q.label); for (const r of rows) if (r.marks[c.q.id] != null) { e.got += r.marks[c.q.id]; e.possible += c.q.max; } tagMap.set(t, e); }
  const topics = [...tagMap.values()].map((e) => ({ tag: e.tag, questions: e.labels, facility: e.possible ? round(e.got / e.possible) : null, n: e.possible })).sort((a, b) => (a.facility ?? 2) - (b.facility ?? 2));
  const done = rows.filter((r) => r.complete).length; const pcts = rows.filter((r) => r.pct != null).map((r) => r.pct);
  return { cls, qs, rows, cols, topics, completeCount: done, meanPct: pcts.length ? round(mean(pcts), 1) : null, rankedCount: ranked.length, groupSize: k, maxTotal: qs.reduce((s, q) => s + q.max, 0) };
}

const GENERIC = {
  low: { point: "Teach this again from the start rather than reviewing it.", steps: ["Model one worked example aloud, saying why each step is taken.", "Pupils try a second example alongside you, then a third in pairs while you circulate.", "Finish with three similar questions done independently and check them straight away."] },
  mid: { point: "Most of the class has the idea; sharpen it with targeted practice.", steps: ["Show two answers to a question like this, one full-mark and one that loses a mark, and ask pupils to say what is different.", "Pupils redo the lost-mark answer in their own words.", "Set a short set of similar questions for the next lesson's starter."] },
};
const skillFromTag = (tag) => { const t = String(tag).toLowerCase(); return Object.keys(SKILLS).find((k) => k === t || SKILLS[k].toLowerCase() === t) ?? ""; };
/** What to reteach: weak topics first, then individual weak questions not already covered. Honest about its basis: marks entered, nothing more. */
export function qlaReteach(qa, { threshold = 0.6 } = {}) {
  if (!qa) return []; const out = []; const covered = new Set();
  for (const t of qa.topics) {
    if (t.facility == null || t.facility >= threshold) continue; t.questions.forEach((l) => covered.add(l)); const sk = skillFromTag(t.tag); const base = sk ? RETEACH[sk] : null; const g = t.facility < 0.4 ? GENERIC.low : GENERIC.mid;
    const who = [...new Set(qa.cols.filter((c) => t.questions.includes(c.q.label)).flatMap((c) => c.missed))];
    out.push({ kind: "topic", label: t.tag, questions: t.questions, facility: t.facility, pupils: who, point: base?.point ?? g.point, steps: base?.starter.steps ?? g.steps, title: base?.starter.title ?? "Worked example, then practice", evidence: `${Math.round(t.facility * 100)}% of the available marks across ${t.questions.join(", ")}` });
  }
  for (const c of [...qa.cols].filter((x) => x.facility != null && x.facility < Math.min(threshold, 0.5)).sort((a, b) => a.facility - b.facility)) {
    if (covered.has(c.q.label)) continue; const g = c.facility < 0.4 ? GENERIC.low : GENERIC.mid;
    out.push({ kind: "question", label: c.q.label, questions: [c.q.label], facility: c.facility, pupils: c.missed, point: g.point, steps: g.steps, title: "Worked example, then practice", evidence: `${Math.round(c.facility * 100)}% of the marks on ${c.q.label}` });
  }
  return out.sort((a, b) => a.facility - b.facility).slice(0, 8);
}

/** Records a pupil's marks (a { qid: number } object; null or missing clears). A pupil counts as marked once every question has a mark. */
export function putMarks(data, assignmentId, pupilId, marks) {
  const a = data.assignments.find((x) => x.id === assignmentId); const qs = a?.qla?.questions ?? []; const rec = { ...getRecord(data, assignmentId, pupilId) }; const clean = {};
  for (const q of qs) if (marks[q.id] != null && parseMark(String(marks[q.id]), q.max).ok) clean[q.id] = Number(marks[q.id]);
  rec.marks = clean; const complete = qs.length > 0 && qs.every((q) => clean[q.id] != null); const was = rec.marked; rec.marked = complete; if (complete && !was) rec.markedAt = new Date().toISOString(); return putRecord(data, rec);
}

// ---- CSV -------------------------------------------------------------------------------------------------------------------------
/** Pupil, one column per question, total and percentage; a Max row and a Topics row first, a facility row last. Formula-looking cells are neutralised. */
export function qlaCsv(qa) {
  if (!qa) return ""; const L = [];
  L.push(["Pupil", ...qa.qs.map((q) => q.label), "Total", "Percent"], ["Max", ...qa.qs.map((q) => q.max), qa.maxTotal, ""], ["Topics", ...qa.qs.map((q) => q.tags.join("; ")), "", ""]);
  for (const r of qa.rows) L.push([r.pupil.tag, ...qa.qs.map((q) => r.marks[q.id] ?? ""), r.entered ? r.total : "", r.pct ?? ""]);
  L.push(["Facility", ...qa.cols.map((c) => (c.facility == null ? "" : c.facility)), "", ""], ["Discrimination", ...qa.cols.map((c) => (c.discrimination == null ? "" : c.discrimination)), "", ""]);
  return L.map((r) => r.map(csvCell).join(",")).join("\r\n");
}
const unApos = (s) => String(s ?? "").replace(/^'(?=[=+\-@])/, "").trim();
/** Reads a marks sheet. Layout: a header row (Pupil, Q1, Q2...), an optional Max row, an optional Topics row, then one row per pupil. "Q1 (4)" in a header sets that question's maximum. */
export function parseQlaCsv(text, { existing = [] } = {}) {
  const problems = []; const raw = String(text ?? "").slice(0, 1e6); const rows = parseCsv(raw).filter((r) => r.some((c) => String(c).trim()));
  if (rows.length < 2) return { ok: false, error: "That file needs a header row and at least one pupil.", problems };
  const head = rows[0].map(unApos); const total = head.findIndex((h, i) => i > 0 && /^(total|percent|%|score)$/i.test(h)); const qEnd = total > 0 ? total : head.length; const labels = head.slice(1, qEnd);
  if (!labels.length) return { ok: false, error: "There are no question columns in that file.", problems }; if (labels.length > LIMITS.questions) problems.push(`Only the first ${LIMITS.questions} question columns were read.`);
  const maxes = labels.map((l) => { const m = /\(\s*(\d+(?:\.5)?)\s*\)\s*$/.exec(l); return m ? Number(m[1]) : null; }); const clean = labels.map((l) => l.replace(/\(\s*\d+(?:\.5)?\s*\)\s*$/, "").trim().slice(0, 20) || "Q");
  let at = 1; let topics = labels.map(() => []);
  const first = (r) => unApos(r[0]).toLowerCase();
  if (first(rows[at] ?? []) === "max") { rows[at].slice(1, qEnd).forEach((c, i) => { const n = Number(c); if (n >= 1 && n <= 100) maxes[i] = n; }); at++; }
  if (first(rows[at] ?? []) === "topics") { rows[at].slice(1, qEnd).forEach((c, i) => { topics[i] = String(c).split(/[;,]/).map((t) => unApos(t).slice(0, 24)).filter(Boolean).slice(0, 4); }); at++; }
  const missing = maxes.findIndex((m, i) => m == null && i < LIMITS.questions); if (missing >= 0) return { ok: false, error: `The maximum mark for "${clean[missing]}" is missing. Add a Max row, or write it in the header, like Q1 (4).`, problems };
  const questions = clean.slice(0, LIMITS.questions).map((label, i) => ({ id: existing[i]?.id ?? `q${makeId()}`, label, max: maxes[i], tags: topics[i] }));
  const out = []; const seen = new Set();
  for (const r of rows.slice(at)) {
    const tag = unApos(r[0]).slice(0, LIMITS.tag); if (!tag || /^(facility|discrimination|mean|average|class)$/i.test(tag)) continue; if (seen.has(tag.toLowerCase())) { problems.push(`${tag} appears twice, so the second row was skipped.`); continue; } seen.add(tag.toLowerCase());
    const marks = {}; questions.forEach((q, i) => { const c = String(r[i + 1] ?? "").trim(); if (!c) return; const p = parseMark(c, q.max); if (p.ok && p.value != null) marks[q.id] = p.value; else problems.push(`${tag}, ${q.label}: "${c.slice(0, 12)}" was not a valid mark, so it was left blank.`); });
    out.push({ tag, marks });
  }
  return { ok: true, questions, rows: out, problems };
}
/** Applies a parsed sheet to an assignment: sets the questions (if the assignment has none) and the marks of pupils matched by initials. */
export function applyQlaCsv(data, assignmentId, parsed) {
  const a = data.assignments.find((x) => x.id === assignmentId); const cls = a && classById(data, a.classId); if (!a || !cls || !parsed?.ok) return { data, matched: 0, unmatched: [] };
  let d = a.qla ? data : { ...data, assignments: data.assignments.map((x) => (x.id === assignmentId ? { ...x, qla: cleanQla({ questions: parsed.questions }) } : x)) };
  const qs = (a.qla ?? { questions: parsed.questions }).questions; const unmatched = []; let matched = 0;
  for (const row of parsed.rows) {
    const p = cls.pupils.find((x) => x.tag.toLowerCase() === row.tag.toLowerCase()); if (!p) { unmatched.push(row.tag); continue; }
    const marks = {}; parsed.questions.forEach((pq, i) => { const q = qs[i]; if (q && row.marks[pq.id] != null && row.marks[pq.id] <= q.max) marks[q.id] = row.marks[pq.id]; });
    d = putMarks(d, assignmentId, p.id, marks); matched++;
  }
  return { data: d, matched, unmatched };
}
