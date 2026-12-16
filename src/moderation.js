// Moderation and calibration. Pure logic, no DOM.
//  - marks files: an anonymous, shareable set of scripts and the levels given (a reference set, an exemplar, or a colleague's marks)
//  - agreement: how closely your own marks match a reference, per criterion
//  - drift: whether marks moved during a marking session (a prompt to look again, not a verdict)
//  - sample: a seeded, spread-out sample of scripts to moderate
import { assignmentById, classById, rubricById, recordId, cleanMod, makeId, today, LIMITS } from "./core.js";
import { score } from "./rubrics.js";
import { rng } from "./compose.js";

const FILE_APP = "feedforward-marks";
const round = (x, p = 1) => Math.round(x * 10 ** p) / 10 ** p;
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;

/** Build a shareable marks file from an assignment. Scripts are labelled "Script 1..n" (no names, tags or text). Only marked scripts are included. */
export function makeMarksFile(d, aid, { title, ids } = {}) {
  const a = assignmentById(d, aid); const cls = a && classById(d, a.classId); const rb = a && rubricById(d, a.rubricId); if (!cls || !rb) return null;
  const rows = cls.pupils.filter((p) => !ids || ids.includes(p.id)).map((p) => d.records.find((r) => r.id === recordId(aid, p.id))).filter((r) => r && rb.criteria.some((k) => Number.isInteger(r.levels?.[k.id])));
  return { app: FILE_APP, v: 1, title: String(title || a.title).slice(0, 80), date: today(), levels: rb.levels, criteria: rb.criteria.map((k) => k.name), items: rows.slice(0, LIMITS.modItems).map((r, i) => ({ label: `Script ${i + 1}`, marks: rb.criteria.map((k) => (Number.isInteger(r.levels[k.id]) ? r.levels[k.id] : null)) })) };
}
/** Read a marks file (text). Never trusts it: everything goes through the same cleaner as a saved set. */
export function parseMarksFile(text, source = "colleague") {
  if (typeof text !== "string" || !text.trim()) return { ok: false, error: "That file is empty." }; if (text.length > 400000) return { ok: false, error: "That file is too large to be a marks file." };
  let j; try { j = JSON.parse(text); } catch { return { ok: false, error: "That is not a marks file: it could not be read as JSON." }; }
  if (!j || typeof j !== "object" || j.app !== FILE_APP) return { ok: false, error: "That file is not a Feedforward marks file. Export one from the moderation page." };
  const m = cleanMod({ id: makeId(), title: j.title, date: j.date, source, levels: j.levels, criteria: j.criteria, items: j.items }); if (!m) return { ok: false, error: "That marks file has no criteria or levels." };
  if (!m.items.length) return { ok: false, error: "That marks file has no scripts in it." };
  if (m.items.every((i) => i.marks.every((x) => x == null))) return { ok: false, error: "That marks file has no marks in it." };
  return { ok: true, mod: m };
}
export const saveMod = (d, mod) => ({ ...d, mods: [...(d.mods ?? []).filter((m) => m.id !== mod.id), mod].slice(-LIMITS.mods) });
export const removeMod = (d, id) => ({ ...d, mods: (d.mods ?? []).filter((m) => m.id !== id) });
/** Record your own mark for one script and criterion (use null to clear). */
export function setOwn(mod, item, crit, level) {
  const own = (mod.own ?? mod.items.map(() => mod.criteria.map(() => null))).map((r) => [...r]); own[item][crit] = Number.isInteger(level) && level >= 0 && level < mod.levels.length ? level : null; return { ...mod, own };
}
/** Agreement between your marks and the reference, per criterion and overall. Only pairs where both have a mark are compared.
 *  bias = mean of (yours - reference) in levels: positive means you were more generous. */
export function agreement(mod) {
  if (!mod?.own) return null;
  const per = mod.criteria.map((name, k) => {
    const pairs = mod.items.map((it, i) => [mod.own[i]?.[k], it.marks[k]]).filter(([a, b]) => a != null && b != null); const n = pairs.length;
    if (!n) return { name, n: 0, exact: null, within1: null, bias: null, mad: null };
    const diffs = pairs.map(([a, b]) => a - b);
    return { name, n, exact: round(diffs.filter((x) => x === 0).length / n, 3), within1: round(diffs.filter((x) => Math.abs(x) <= 1).length / n, 3), bias: round(mean(diffs), 2), mad: round(mean(diffs.map(Math.abs)), 2) };
  });
  const all = per.filter((p) => p.n); const N = all.reduce((s, p) => s + p.n, 0);
  const overall = N ? { n: N, exact: round(all.reduce((s, p) => s + p.exact * p.n, 0) / N, 3), within1: round(all.reduce((s, p) => s + p.within1 * p.n, 0) / N, 3), bias: round(all.reduce((s, p) => s + p.bias * p.n, 0) / N, 2) } : null;
  return { per, overall };
}
export function agreementWords(p) {
  if (p.n < 3) return "Too few scripts to say much."; const b = p.bias; const dir = b > 0.25 ? "a little more generous than the reference" : b < -0.25 ? "a little tougher than the reference" : "close to the reference on average";
  return `${Math.round(p.exact * 100)}% the same level, ${Math.round(p.within1 * 100)}% within one level; ${dir}.`;
}

/** Drift: put the marked scripts in the order they were marked, split in half, and compare the mean level fraction on each criterion.
 *  Needs 8 or more timed scripts. Pupils differ, so a difference is only a prompt to re-check a few early scripts. */
export function drift(d, aid) {
  const a = assignmentById(d, aid); const rb = a && rubricById(d, a.rubricId); if (!rb) return null;
  const recs = d.records.filter((r) => r.assignmentId === aid && r.markedAt && rb.criteria.some((k) => Number.isInteger(r.levels?.[k.id]))).sort((x, y) => (x.markedAt < y.markedAt ? -1 : x.markedAt > y.markedAt ? 1 : 0));
  if (recs.length < 8) return { enough: false, n: recs.length, need: 8 };
  const h = Math.floor(recs.length / 2); const first = recs.slice(0, h), second = recs.slice(recs.length - h); const top = rb.levels.length - 1;
  const per = rb.criteria.map((k) => { const m = (g) => { const v = g.map((r) => r.levels[k.id]).filter(Number.isInteger); return v.length ? mean(v) : null; }; const a1 = m(first), a2 = m(second); return { name: k.name, first: a1 == null ? null : round(a1, 2), second: a2 == null ? null : round(a2, 2), change: a1 == null || a2 == null ? null : round(a2 - a1, 2) }; });
  const flagged = per.filter((p) => p.change != null && Math.abs(p.change) >= 0.5);
  void score; void top; return { enough: true, n: recs.length, half: h, per, flagged, note: "Different pupils were marked in each half, so a difference can be real. Treat it as a prompt to re-check a few early scripts, not as a fault." };
}

/** A spread-out sample: marked scripts ranked by score and cut into k equal bands; one script is picked at random from each band
 *  (seeded, so the same seed gives the same sample). Returns [{ pupilId, band, rank, pct }]. */
export function sample(d, aid, k = 4, seed = 1) {
  const a = assignmentById(d, aid); const cls = a && classById(d, a.classId); const rb = a && rubricById(d, a.rubricId); if (!cls || !rb) return [];
  const ranked = cls.pupils.map((p) => { const r = d.records.find((x) => x.id === recordId(aid, p.id)); return r ? { p, pct: score(rb, r.levels).pct } : null; }).filter((x) => x && x.pct != null).sort((x, y) => x.pct - y.pct || (x.p.tag < y.p.tag ? -1 : 1));
  const n = ranked.length; k = Math.max(1, Math.min(k, n)); if (!n) return []; const rand = rng(seed); const out = [];
  for (let b = 0; b < k; b++) { const lo = Math.floor((b * n) / k), hi = Math.floor(((b + 1) * n) / k); const i = lo + Math.floor(rand() * (hi - lo)); out.push({ pupilId: ranked[i].p.id, tag: ranked[i].p.tag, band: b + 1, bands: k, rank: i + 1, of: n, pct: ranked[i].pct }); }
  return out;
}
