// Marking codes and improvement tasks. Pure logic, no DOM. The teacher can use the default symbols or set up their own; a margin-code
// note carries only the code, and the printable key explains each one to the pupil.
import { cleanCodes } from "./core.js";

export const DEFAULT_CODES = [
  { code: "sp", meaning: "Spelling: check this word", kind: "fix" },
  { code: "//", meaning: "New paragraph needed here", kind: "fix" },
  { code: "^", meaning: "A word is missing here", kind: "fix" },
  { code: "P", meaning: "Punctuation: check this", kind: "fix" },
  { code: "Gr", meaning: "Grammar: read this aloud and listen", kind: "fix" },
  { code: "T", meaning: "Tense: keep to one tense", kind: "fix" },
  { code: "?", meaning: "Unclear: say it more simply", kind: "fix" },
  { code: "~", meaning: "Reword: a stronger choice is possible", kind: "fix" },
  { code: "V", meaning: "Vocabulary: upgrade this word", kind: "fix" },
  { code: "Ev", meaning: "Evidence needed to support this point", kind: "note" },
  { code: "✓", meaning: "Well done: this works", kind: "strength" },
  { code: "!", meaning: "Excellent: a strong choice", kind: "strength" },
];

/** The codes in use: the teacher's own set, or the defaults. */
export const activeCodes = (settings) => cleanCodes(settings?.codes) ?? DEFAULT_CODES;
export const codeInfo = (codes, code) => codes.find((c) => c.code === code) ?? null;

/** Which code suits a flag the checker found (only if that code is in the teacher's set). */
const FLAG_CODE = { misspelling: "sp", homophone: "sp", "us-spelling": "sp", apostrophe: "P", "capital-after-stop": "P", "lone-i": "P", "comma-splice": "P", "no-end-punct": "P", "could-of": "Gr", "repeated-adjacent": "Gr", "double-space": "P" };
export function codeForFlag(kind, codes) { const c = FLAG_CODE[kind]; return c && codeInfo(codes, c) ? c : ""; }

/** Build a margin note from a code. The text is the code's meaning, so the pupil can read it even without the key. */
export function codeNote(code, codes, id, loc = null, quote = "") {
  const info = codeInfo(codes, code); if (!info) return null;
  return { id, kind: info.kind, code: info.code, text: info.meaning, fk: "", start: loc?.start ?? 0, end: loc?.end ?? 0, quote: quote.slice(0, 200) };
}
/** How many times each code was used on one piece of work, most used first. */
export function codeCounts(notes) { const m = new Map(); for (const n of notes) if (n.code) m.set(n.code, (m.get(n.code) ?? 0) + 1); return [...m].map(([code, n]) => ({ code, n })).sort((a, b) => b.n - a.n || a.code.localeCompare(b.code)); }
/** A one-line key for codes actually used (for the bottom of a feedback sheet). */
export function usedKey(notes, codes) { return codeCounts(notes).map(({ code }) => codeInfo(codes, code)).filter(Boolean); }
/** Parse a teacher's edited code list, one per line: "code = meaning" or "code = meaning | strength". */
export function parseCodeLines(text) {
  const out = []; for (const raw of String(text ?? "").split(/\r?\n/)) { const line = raw.trim(); if (!line) continue; const m = /^(\S{1,6})\s*[=:]\s*(.+?)(?:\s*\|\s*(strength|fix|note))?$/i.exec(line); if (m) out.push({ code: m[1], meaning: m[2], kind: (m[3] ?? "fix").toLowerCase() }); }
  return cleanCodes(out);
}
export const codeLines = (codes) => codes.map((c) => `${c.code} = ${c.meaning}${c.kind === "fix" ? "" : ` | ${c.kind}`}`).join("\n");

const cut = (s, n) => (s.length <= n ? s : s.slice(0, n - 1).trimEnd() + "…");
/** Improvement tasks for one pupil, made from what was actually marked. Deterministic. Each is a plain suggestion for the teacher to edit.
 *  rec: record; rb: rubric; max: how many. Returns [{ text }]. */
export function makeTasks(rec, rb, codes, max = 5) {
  const out = []; const top = (rb?.levels?.length ?? 1) - 1;
  if (rec.fb?.next?.trim()) out.push(cut(`Act on your next step: ${rec.fb.next.trim()} Show what you changed.`, 300));
  const counts = codeCounts(rec.notes ?? []);
  for (const { code, n } of counts.slice(0, 3)) { const info = codeInfo(codes, code); if (!info || info.kind === "strength") continue; out.push(cut(`Find the ${n} ${n === 1 ? "place" : "places"} marked ${code} and fix ${n === 1 ? "it" : "them"}. (${info.meaning}.)`, 300)); }
  if (rb?.criteria) {
    const weak = rb.criteria.map((k) => ({ k, l: rec.levels?.[k.id] })).filter((x) => x.l != null && x.l < top).sort((a, b) => a.l / top - b.l / top);
    for (const { k, l } of weak.slice(0, 2)) { const goal = k.desc?.[l + 1]; out.push(cut(`${k.name}: you are at "${rb.levels[l]}". To reach "${rb.levels[l + 1]}", ${goal ? `aim for this: ${goal.replace(/^[A-Z]/, (c) => c.toLowerCase())}` : "redraft one paragraph."}`, 300)); }
  }
  const unmarkedQuote = (rec.notes ?? []).find((n) => n.kind === "fix" && n.quote && !n.code);
  if (unmarkedQuote && out.length < max) out.push(cut(`Rewrite “${unmarkedQuote.quote.slice(0, 60)}” so the problem is fixed.`, 300));
  return out.slice(0, max).map((text) => ({ text }));
}
