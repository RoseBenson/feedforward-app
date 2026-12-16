// Connections to the other apps in the family. Pure logic, no DOM.
//  - Send to Rally: a quick-check quiz made from the class's own spelling errors, word-choice upgrades and teacher-written questions
//    on weak topics. Feedforward never invents a question or guesses an answer: a question with no answer from you is left out.
//  - Scaffold: a rubric file from Scaffold arrives as a Feedforward backup that holds only a rubric (see parseImport).
import { assignmentById } from "./core.js";
import { classSheet } from "./insights.js";
import { qlaAnalysis, qlaReteach } from "./qla.js";
import { toPayload } from "./pack.js";
import { rng } from "./compose.js";

export const RALLY_URL = "https://rosebenson.github.io/rally-app/";
const clip = (s, n) => { const t = String(s ?? "").replace(/\s+/g, " ").trim(); return t.length <= n ? t : t.slice(0, n - 1).trimEnd() + "…"; };
const shuffled = (a, r) => { const o = [...a]; for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; };
// Rally treats choices as the same after lower-casing and removing apostrophes and punctuation, so "dont" and "don't" cannot be two choices
const norm = (s) => String(s ?? "").normalize("NFC").toLowerCase().replace(/['’‘`]/g, "").replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
const slugId = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24) || "x";

/** What could go into a quiz for this assignment, so the page can show it and ask for the missing answers. */
export function rallyMaterial(d, aid) {
  const a = assignmentById(d, aid); if (!a) return null;
  let spell = [], upgrade = [];
  if (a.rubricId) { const cs = classSheet(d, a); if (cs) { spell = cs.vocabulary.spell.filter((w) => w.wrong && w.right && !/\s/.test(w.right)); upgrade = cs.vocabulary.upgrade.filter((u) => u.alts.length); } }
  let topics = []; if (a.qla) { const qa = qlaAnalysis(d, a); topics = qlaReteach(qa).filter((r) => r.kind === "topic").map((r) => ({ tag: r.label, facility: r.facility })); }
  return { assignment: a, spell, upgrade, topics };
}

/** Build a Rally quiz (Rally's own shape: mc, match and short questions). opts.questions: [{ tag, q, answers }] written by the teacher. */
export function toRallyQuiz(d, aid, { spelling = true, words = true, questions = [], seed = 1 } = {}) {
  const m = rallyMaterial(d, aid); if (!m) return null; const r = rng(seed); const qs = []; const a = m.assignment;
  if (spelling) for (const w of m.spell.filter((x) => norm(x.right) !== norm(x.wrong)).slice(0, 6)) {
    const wrongs = shuffled(m.spell.filter((x) => x.right !== w.right).map((x) => x.wrong), r).slice(0, 2); const seen = new Set(); const uniq = [w.right, w.wrong, ...wrongs].filter((o) => o && !seen.has(norm(o)) && seen.add(norm(o))); const opts = shuffled(uniq, r).slice(0, 4); if (opts.length < 3 || !opts.includes(w.right)) continue;
    qs.push({ id: `sp${qs.length + 1}-${slugId(w.right)}`, type: "mc", prompt: "Which spelling is correct?", options: opts.map((o) => clip(o, 120)), correct: opts.indexOf(w.right), time: 0, points: 10, explain: `${w.right}` });
  }
  if (words && m.upgrade.length >= 3) qs.push({ id: `up${qs.length + 1}`, type: "match", prompt: "Match each plain word to a stronger choice", pairs: m.upgrade.slice(0, 6).map((u) => ({ a: clip(u.word, 120), b: clip(u.alts[0], 120) })), time: 0, points: 10, explain: "" });
  for (const x of questions) { const ans = (Array.isArray(x.answers) ? x.answers : String(x.answers ?? "").split("|")).map((s) => clip(s, 120)).filter(Boolean).slice(0, 10); const q = clip(x.q, 400); if (!q || !ans.length) continue; qs.push({ id: `q${qs.length + 1}-${slugId(x.tag ?? "q")}`, type: "short", prompt: q, answers: ans, numeric: false, tolerance: 0, strict: false, time: 0, points: 10, explain: "" }); }
  return { id: `ff-${slugId(a.id)}`.slice(0, 40), title: clip(`${a.title}: quick check`, 80), subject: "", topic: "", description: clip("Made in Feedforward from a class's own work.", 300), questions: qs.slice(0, 100) };
}
/** Rally's plain-text quiz format (what Rally's text import reads). */
export function rallyText(q) {
  const one = (s) => String(s).replace(/\s+/g, " "); const out = [`Title: ${q.title}`]; if (q.subject) out.push(`Subject: ${q.subject}`); if (q.topic) out.push(`Topic: ${q.topic}`); if (q.description) out.push(`Description: ${one(q.description)}`); out.push("");
  for (const x of q.questions) {
    if (x.type === "mc") { out.push(`Q: ${one(x.prompt)}`); x.options.forEach((o, i) => out.push(`${i === x.correct ? "*" : ""}${"ABCDEF"[i]}: ${one(o)}`)); } else if (x.type === "short") out.push(`SA: ${one(x.prompt)}`, `Answer: ${x.answers.join(" | ")}`); else if (x.type === "match") { out.push(`MATCH: ${one(x.prompt)}`); x.pairs.forEach((p) => out.push(`${one(p.a)} = ${one(p.b)}`)); }
    out.push("");
  }
  return out.join("\n");
}
/** Rally's link payload, shaped exactly as Rally's own share.js makes it: what a pupil needs to play, minus pictures. */
export async function rallyPayload(quiz, opts) { const qs = quiz.questions.map((x) => ({ ...x, time: x.time || undefined, explain: x.explain || undefined, points: x.points === 10 ? undefined : x.points })); return toPayload({ id: quiz.id, title: quiz.title, subject: quiz.subject || undefined, topic: quiz.topic || undefined, description: quiz.description || undefined, questions: qs }, opts); }
export const rallyLink = (payload) => `${RALLY_URL}#/s/${payload}`;
export const RALLY_LINK_MAX = 24000;
