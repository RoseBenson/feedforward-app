// Pupil profiles: targets, recurring errors, a skill-by-skill picture over time, and the wording of a parent-conversation sheet.
// Pure logic, no DOM. Nothing here ranks pupils against each other.
import { classById, recordId, today, makeId, LIMITS } from "./core.js";
import { rubricById } from "./core.js";
import { levelFraction, score, SKILLS } from "./rubrics.js";
import { analyse, KIND_INFO } from "./analysis.js";
import { progressFor, trend } from "./insights.js";

const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const sortedAssignments = (d, classId) => d.assignments.filter((a) => a.classId === classId).sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0));

/** Targets. */
export const targetsFor = (d, classId, pupilId) => (d.targets ?? []).filter((t) => t.classId === classId && t.pupilId === pupilId).sort((a, b) => (a.status === "open" ? 0 : 1) - (b.status === "open" ? 0 : 1) || (a.created < b.created ? 1 : -1));
export function addTarget(d, classId, pupilId, text, skill = "") {
  const t = String(text ?? "").trim().slice(0, 200); if (!t) return { ok: false, error: "Write the target first.", data: d };
  if ((d.targets ?? []).length >= LIMITS.targets) return { ok: false, error: "There are too many targets saved.", data: d };
  if (targetsFor(d, classId, pupilId).some((x) => x.status === "open" && x.text.toLowerCase() === t.toLowerCase())) return { ok: false, error: "That target is already set.", data: d };
  if (targetsFor(d, classId, pupilId).filter((x) => x.status === "open").length >= 3) return { ok: false, error: "Three open targets is plenty. Mark one as met or drop one first.", data: d };
  return { ok: true, data: { ...d, targets: [...(d.targets ?? []), { id: makeId(), classId, pupilId, text: t, skill: Object.hasOwn(SKILLS, skill) ? skill : "", created: today(), status: "open", met: "" }] } };
}
export const setTargetStatus = (d, id, status) => ({ ...d, targets: d.targets.map((t) => (t.id === id ? { ...t, status, met: status === "met" ? today() : "" } : t)) });
export const editTarget = (d, id, text) => ({ ...d, targets: d.targets.map((t) => (t.id === id && String(text).trim() ? { ...t, text: String(text).trim().slice(0, 200) } : t)) });
export const removeTarget = (d, id) => ({ ...d, targets: d.targets.filter((t) => t.id !== id) });

/** Errors that come back across different pieces of work: a kind counts as "recurring" once it shows in two or more assignments. */
export function recurringErrors(d, classId, pupilId) {
  const byKind = {};
  for (const a of sortedAssignments(d, classId)) {
    const rec = d.records.find((r) => r.id === recordId(a.id, pupilId)); if (!rec?.text?.trim()) continue; const seen = new Map();
    for (const f of analyse(rec.text).flags) { if (rec.flags?.[f.key] === "ignored") continue; const e = seen.get(f.kind) ?? { n: 0, words: [] }; e.n++; if (e.words.length < 3 && !e.words.includes(f.text.toLowerCase())) e.words.push(f.text.toLowerCase()); seen.set(f.kind, e); }
    for (const [kind, e] of seen) { const b = (byKind[kind] ??= { kind, label: KIND_INFO[kind]?.label ?? kind, cat: KIND_INFO[kind]?.cat ?? "", pieces: 0, total: 0, words: [], perPiece: [] }); b.pieces++; b.total += e.n; b.perPiece.push({ aid: a.id, title: a.title, n: e.n }); for (const w of e.words) if (b.words.length < 5 && !b.words.includes(w)) b.words.push(w); }
  }
  return Object.values(byKind).filter((b) => b.pieces >= 2).sort((a, b) => b.pieces - a.pieces || b.total - a.total);
}

/** One line per skill: its level (0 to 1) in each piece of work, oldest first, with the latest and the change from the first. */
export function skillProfile(d, classId, pupilId) {
  const per = {};
  for (const a of sortedAssignments(d, classId)) { const rb = rubricById(d, a.rubricId); const rec = d.records.find((r) => r.id === recordId(a.id, pupilId)); if (!rb || !rec) continue;
    const bySk = {}; for (const k of rb.criteria) { const f = levelFraction(rb, rec.levels?.[k.id]); if (f != null) (bySk[k.skill] ??= []).push(f); }
    for (const [s, fr] of Object.entries(bySk)) (per[s] ??= []).push({ aid: a.id, title: a.title, date: a.date, pct: Math.round(mean(fr) * 1000) / 10 }); }
  return Object.entries(per).map(([skill, points]) => ({ skill, label: SKILLS[skill] ?? skill, points, mean: Math.round(mean(points.map((p) => p.pct)) * 10) / 10, latest: points[points.length - 1].pct, change: points.length > 1 ? Math.round((points[points.length - 1].pct - points[0].pct) * 10) / 10 : null })).sort((a, b) => a.latest - b.latest);
}

/** Suggested targets: the next step from the latest marked piece, the weakest skill, the most recurring error. Suggestions only. */
export function suggestTargets(d, classId, pupilId) {
  const out = []; const as = sortedAssignments(d, classId).reverse();
  for (const a of as) { const rec = d.records.find((r) => r.id === recordId(a.id, pupilId)); if (rec?.fb?.next?.trim()) { out.push({ text: rec.fb.next.trim().slice(0, 200), skill: "", why: `Your next step from "${a.title}"`.replace("Your", "The") }); break; } }
  const sp = skillProfile(d, classId, pupilId).filter((s) => s.latest < 60); if (sp[0]) out.push({ text: `Raise ${sp[0].label.toLowerCase()} to the next level in your next piece.`, skill: sp[0].skill, why: `Lowest skill recently (${sp[0].latest}%)` });
  const re = recurringErrors(d, classId, pupilId)[0]; if (re) out.push({ text: `Check for ${re.label.toLowerCase()} before handing in${re.words.length ? ` (for example: ${re.words.slice(0, 2).join(", ")})` : ""}.`, skill: "", why: `Seen in ${re.pieces} pieces of work` });
  return out.filter((s) => !targetsFor(d, classId, pupilId).some((t) => t.status === "open" && t.text.toLowerCase() === s.text.toLowerCase()));
}

/** Everything the profile page and the printable summary need. */
export function pupilProfile(d, classId, pupilId) {
  const cls = classById(d, classId); const pupil = cls?.pupils.find((p) => p.id === pupilId); if (!pupil) return null;
  const pts = progressFor(d, classId, pupilId); const tr = trend(pts); const targets = targetsFor(d, classId, pupilId);
  return { cls, pupil, points: pts, trend: tr, skills: skillProfile(d, classId, pupilId), recurring: recurringErrors(d, classId, pupilId), targets, open: targets.filter((t) => t.status === "open"), met: targets.filter((t) => t.status === "met"), suggestions: suggestTargets(d, classId, pupilId) };
}

/** A balanced parent-conversation sheet: strengths first, one area to grow, questions to ask, and honest limits. Text only; the teacher edits it. */
export function conversationSheet(p) {
  const strong = [...p.skills].sort((a, b) => b.latest - a.latest).filter((s) => s.latest >= 50).slice(0, 2);
  const grow = p.skills[0] && p.skills[0].latest < 75 ? p.skills[0] : null;
  const going = [];
  for (const s of strong) going.push(`${s.label} is a strength (${Math.round(s.latest)}% of the available levels in the latest piece).`);
  for (const t of p.met.slice(0, 2)) going.push(`A target has been met: ${t.text}`);
  if (p.trend.dir === "up") going.push(p.trend.text);
  if (!going.length) going.push("Add something specific that has gone well, in your own words.");
  const next = []; if (grow) next.push(`${grow.label} is the main area to develop (${Math.round(grow.latest)}% in the latest piece).`);
  for (const t of p.open.slice(0, 3)) next.push(`Target: ${t.text}`);
  const re = p.recurring[0]; if (re) next.push(`${re.label} has come up in ${re.pieces} pieces of work, so it is worth practising.`);
  if (p.trend.dir === "down") next.push(p.trend.text);
  if (!next.length) next.push("Add one thing to work on, in your own words.");
  return { going, next, questions: ["How does writing feel to you at home?", "What helps you most when you get stuck?", "Which target would you like to start with?"], help: ["Reading a short piece aloud together and listening for what sounds right.", "Talking through the next step before the next piece of work.", "Praising effort and the specific thing improved, not only the grade."], note: "These points come from marks and rules the teacher checked. They are a starting point for a conversation, not a verdict." };
}
