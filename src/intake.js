// Batch intake: split a pasted or opened .txt/.csv of many pupils' work into one piece per pupil, with rules the teacher controls,
// and plan what importing it would do before anything is changed. Pure functions: no DOM, no storage, no network.
// Pupils are identified by initials or nicknames only. Anything that looks like a full name is flagged, never silently accepted.
import { LIMITS, looksLikeFullName, makeId, parseCsv, getRecord, putRecord } from "./core.js";

export const MODES = {
  marker: "A marker line starts each pupil, for example “### AK”",
  colon: "Each pupil starts with their initials and a colon, for example “AK: Dear Mrs…”",
  gap: "Pupils are separated by blank lines, and the first line of each is the initials",
  csv: "A CSV file: the first column is the initials, the second is the work",
};
export const DEFAULT_RULES = { mode: "marker", marker: "###", gap: 2, maxTag: 12 };
export const MAX_BATCH_CHARS = 2_000_000;
const clean = (s) => String(s ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").replace(/\r\n?/g, "\n");
const tidyTag = (s) => String(s ?? "").replace(/\s+/g, " ").replace(/^[#:\s]+|[#:\s]+$/g, "").trim();
const NAME_IN_TEXT = /\b(?:name|written by|by)\s*[:\-]\s*\p{Lu}\p{Ll}{2,}\s+\p{Lu}\p{Ll}{2,}/u;

function splitMarker(text, marker) {
  const out = []; let cur = null; const m = marker || "###";
  const lines = text.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.trim().startsWith(m)) { if (cur) out.push(cur); let tag = tidyTag(line.trim().slice(m.length)); let j = i; if (!tag) { while (j + 1 < lines.length && !lines[j + 1].trim()) j++; if (j + 1 < lines.length && !lines[j + 1].trim().startsWith(m)) { tag = tidyTag(lines[j + 1]); j++; } } cur = { tag, body: [], line: i + 1 }; i = j; }
    else if (cur) cur.body.push(line);
  }
  if (cur) out.push(cur); return out;
}
function splitColon(text, maxTag) {
  const out = []; let cur = null; const re = new RegExp(`^\\s*([\\p{L}\\p{N}][\\p{L}\\p{N}'’.\\-]{0,${Math.max(1, maxTag) - 1}})\\s*:[ \\t]*(.*)$`, "u");
  text.split("\n").forEach((line, i) => { const m = re.exec(line); if (m) { if (cur) out.push(cur); cur = { tag: m[1], body: [m[2]], line: i + 1 }; } else if (cur) cur.body.push(line); });
  if (cur) out.push(cur); return out;
}
function splitGap(text, gap) {
  const n = Math.max(1, Math.min(5, Number(gap) || 2)); const parts = text.split(new RegExp(`\\n(?:[ \\t]*\\n){${n}}`)); const out = []; let line = 1;
  for (const p of parts) { const trimmed = p.replace(/^\n+/, ""); const lines = trimmed.split("\n"); if (trimmed.trim()) out.push({ tag: tidyTag(lines[0]), body: lines.slice(1), line }); line += p.split("\n").length + n - 1; }
  return out;
}
function splitCsv(text) {
  const rows = parseCsv(text).filter((r) => r.some((c) => String(c).trim())); const start = rows.length && /^(pupil|initials|name|tag|nickname)$/i.test(String(rows[0][0]).trim()) ? 1 : 0;
  return rows.slice(start).map((r, i) => ({ tag: tidyTag(r[0]), body: [String(r[1] ?? "")], line: i + 1 + start }));
}

/** Splits a batch into { items: [{ tag, text, line, words, warnings[] }], problems[] } following the teacher's rules. */
export function parseBatch(input, rules = {}) {
  const r = { ...DEFAULT_RULES, ...rules }; const problems = []; let text = clean(input);
  if (text.length > MAX_BATCH_CHARS) { text = text.slice(0, MAX_BATCH_CHARS); problems.push("That was very long, so only the first two million characters were read."); }
  const raw = r.mode === "colon" ? splitColon(text, r.maxTag) : r.mode === "gap" ? splitGap(text, r.gap) : r.mode === "csv" ? splitCsv(text) : splitMarker(text, r.marker);
  if (!raw.length && text.trim()) problems.push(r.mode === "marker" ? `No line starts with “${r.marker}”. Check the marker, or choose a different way of splitting.` : "Nothing matched this way of splitting. Check the choice above, or the first line of each pupil.");
  const seen = new Map(); const items = [];
  for (const x of raw.slice(0, 400)) {
    const warnings = []; let tag = x.tag.replace(/\s+/g, " "); const body = x.body.join("\n").replace(/^\n+|\s+$/g, ""); const t = body.slice(0, LIMITS.text);
    if (!tag) warnings.push("noTag"); if (tag.length > LIMITS.tag) { tag = tag.slice(0, LIMITS.tag); warnings.push("tagCut"); }
    if (tag.length > r.maxTag && !warnings.includes("noTag")) warnings.push("longTag"); if (looksLikeFullName(tag) || (/\s/.test(tag) && tag.split(" ").length >= 2 && tag.split(" ").every((w) => /^\p{Lu}\p{Ll}+$/u.test(w)))) warnings.push("fullName");
    if (NAME_IN_TEXT.test(t)) warnings.push("nameInText"); if (!t.trim()) warnings.push("empty"); if (body.length > LIMITS.text) warnings.push("textCut");
    const key = tag.toLowerCase(); if (tag && seen.has(key)) warnings.push("duplicate"); else if (tag) seen.set(key, true);
    items.push({ tag, text: t, line: x.line, words: (t.match(/[\p{L}']+/gu) ?? []).length, warnings });
  }
  if (raw.length > 400) problems.push("Only the first 400 pieces were read.");
  return { items, problems };
}
export const WARNING_TEXT = {
  noTag: "No initials found, so this piece cannot be matched to a pupil.", tagCut: "The label was very long and has been cut short.", longTag: "This label is longer than usual initials. Is it a name or a sentence?", fullName: "This looks like a full name. Use initials or a nickname instead.",
  nameInText: "The work seems to contain a name (for example “Name: …”). Remove it before importing if it is a pupil's name.", empty: "There is no work under this label.", duplicate: "These initials appear earlier in the batch.", textCut: `The work was longer than ${LIMITS.text.toLocaleString("en-GB")} characters and has been cut.`,
};
export const BLOCKING = new Set(["noTag", "empty", "duplicate", "fullName"]); // excluded by default; the teacher can include them

/**
 * What importing would do, per item. options: { overwrite, addNew, exclude:Set<index> }.
 * actions: fill (set text on a pupil with none), replace (overwrite existing text, only if allowed), keep (pupil already has text),
 * add (new pupil, only if allowed and there is room), unknown (not in this class), skip (excluded or unusable).
 */
export function planBatch(items, cls, records, aid, { overwrite = false, addNew = false, exclude = new Set() } = {}) {
  const byTag = new Map(cls.pupils.map((p) => [p.tag.toLowerCase(), p])); let room = LIMITS.pupils - cls.pupils.length; const plan = []; const added = new Set();
  items.forEach((it, i) => {
    const base = { index: i, item: it };
    if (exclude.has(i) || !it.tag || !it.text.trim()) return plan.push({ ...base, action: "skip" });
    const p = byTag.get(it.tag.toLowerCase()); if (!p) { if (addNew && room > 0 && !added.has(it.tag.toLowerCase())) { room--; added.add(it.tag.toLowerCase()); return plan.push({ ...base, action: "add" }); } return plan.push({ ...base, action: "unknown" }); }
    const rec = records.find((r) => r.assignmentId === aid && r.pupilId === p.id); const has = !!rec?.text?.trim();
    plan.push({ ...base, pupil: p, action: has ? (overwrite ? "replace" : "keep") : "fill" });
  });
  const count = (a) => plan.filter((x) => x.action === a).length; return { plan, summary: { fill: count("fill"), replace: count("replace"), keep: count("keep"), add: count("add"), unknown: count("unknown"), skip: count("skip") } };
}
/** Applies a plan. Never touches marks, notes or feedback; only the text, and new pupils. */
export function applyBatch(data, classId, aid, plan) {
  let d = data; const cls = d.classes.find((c) => c.id === classId); if (!cls) return { data, changed: 0 }; let changed = 0; let pupils = [...cls.pupils];
  for (const x of plan.plan) if (x.action === "add") pupils.push({ id: makeId(), tag: x.item.tag, pro: "they" });
  d = { ...d, classes: d.classes.map((c) => (c.id === classId ? { ...c, pupils } : c)) }; const byTag = new Map(pupils.map((p) => [p.tag.toLowerCase(), p]));
  for (const x of plan.plan) { if (!["fill", "replace", "add"].includes(x.action)) continue; const p = byTag.get(x.item.tag.toLowerCase()); if (!p) continue; d = putRecord(d, { ...getRecord(d, aid, p.id), text: x.item.text }); changed++; }
  return { data: d, changed };
}
