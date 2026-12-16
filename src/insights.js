// Class insights, groupings, progress over time, whole-class feedback and termly report comments. Pure functions over the data.
// Everything is derived from levels the teacher chose and flags the teacher did not ignore; nothing is graded automatically.
import { classById, rubricById, recordsFor, recordId, isMarked } from "./core.js";
import { score, levelFraction, tier as tierOf, isLow, SKILLS } from "./rubrics.js";
import { analyse, KIND_INFO } from "./analysis.js";
import { BANK, voice } from "./bank.js";
import { rng } from "./compose.js";

const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const round = (n, d = 1) => Math.round(n * 10 ** d) / 10 ** d;
const lcSkill = (k) => (SKILLS[k] ?? k).toLowerCase();

// ---- the class grid: pupils x criteria ------------------------------------------------------------------------------------------
export function matrix(data, assignment) {
  const rubric = rubricById(data, assignment.rubricId); const cls = classById(data, assignment.classId); if (!rubric || !cls) return null;
  const rows = cls.pupils.map((p) => { const rec = data.records.find((r) => r.id === recordId(assignment.id, p.id)); const levels = rec?.levels ?? {}; return { pupil: p, rec, levels, marked: isMarked(rec), sc: score(rubric, levels) }; });
  const criteria = rubric.criteria.map((k) => {
    const scored = rows.filter((r) => levelFraction(rubric, r.levels[k.id]) != null); const fr = scored.map((r) => levelFraction(rubric, r.levels[k.id]));
    const dist = rubric.levels.map((_, i) => scored.filter((r) => r.levels[k.id] === i).length);
    return { k, n: scored.length, mean: fr.length ? round(mean(fr), 3) : null, dist };
  });
  const ranked = criteria.filter((c) => c.n).sort((a, b) => a.mean - b.mean);
  return { rubric, cls, rows, criteria, weakest: ranked.slice(0, 2), strongest: [...ranked].reverse().slice(0, 2), markedCount: rows.filter((r) => r.marked).length, scoredCount: rows.filter((r) => r.sc.marked > 0).length };
}

// ---- common errors across a class set --------------------------------------------------------------------------------------
export function commonErrors(data, assignment) {
  const recs = recordsFor(data, assignment.id).filter((r) => r.text.trim()); const byKind = {}; const words = {}; const examples = {};
  for (const r of recs) {
    const a = analyse(r.text); const seen = new Set();
    for (const f of a.flags) {
      if (r.flags[f.key] === "ignored") continue; const b = (byKind[f.kind] ??= { kind: f.kind, total: 0, pupils: 0, accepted: 0 }); b.total++; if (!seen.has(f.kind)) { b.pupils++; seen.add(f.kind); } if (r.flags[f.key] === "accepted") b.accepted++;
      if (["misspelling", "apostrophe", "homophone"].includes(f.kind)) { const key = f.text.toLowerCase() + "→" + (f.suggest[0] ?? "").toLowerCase(); (words[key] ??= { wrong: f.text, right: f.suggest[0] ?? "", count: 0, kind: f.kind }).count++; }
      if (!examples[f.kind] && f.kind !== "double-space") { const s = sentenceAround(r.text, f.start); if (s) examples[f.kind] = { sentence: s, wrong: f.text, suggest: f.suggest[0] ?? "" }; }
    }
  }
  const list = Object.values(byKind).sort((a, b) => b.pupils - a.pupils || b.total - a.total).map((e) => ({ ...e, label: KIND_INFO[e.kind]?.label ?? e.kind, cat: KIND_INFO[e.kind]?.cat ?? "", example: examples[e.kind] ?? null }));
  return { list, words: Object.values(words).sort((a, b) => b.count - a.count), pupils: recs.length };
}
function sentenceAround(text, at) { const a = Math.max(text.lastIndexOf(".", at - 1), text.lastIndexOf("\n", at - 1), text.lastIndexOf("!", at - 1), text.lastIndexOf("?", at - 1)) + 1; let b = at; const m = /[.!?\n]/.exec(text.slice(at)); b = m ? at + m.index + 1 : text.length; const s = text.slice(a, b).trim(); return s.length > 4 && s.length < 220 ? s : ""; }

// ---- re-teach points and five-minute misconception starters ------------------------------------------------------------------------
const STARTER = (title, steps) => ({ title, minutes: 5, steps });
export const RETEACH = {
  ideas: { point: "Developing an idea with a specific detail instead of a general statement.", starter: STARTER("Vague or vivid?", ["Put two sentences on the board: 'The park is nice.' and 'Moss softened the old bandstand where we ate chips every Friday.'", "Pairs decide in one minute which one a reader could picture, and underline the words that make the difference.", "Take feedback, then give everyone one general sentence from their own work to rewrite with a name, a number or a moment."]) },
  structure: { point: "Paragraphing: one main idea per paragraph, signalled in the first sentence.", starter: STARTER("Where does the paragraph break?", ["Display a short piece with no paragraph breaks (six or seven sentences covering two ideas).", "Pupils mark with a slash where a new paragraph should start and write the 'label' of each paragraph in three words.", "Compare the breaks as a class; ask what clue each pair used."]) },
  vocab: { point: "Swapping general words for precise ones.", starter: STARTER("Upgrade the weak word", ["Show 'The big dog went down the road.' Ask for three alternatives each for 'big', 'went' and 'road' in two minutes.", "Vote for the best version and ask what each choice adds to the picture.", "Pupils find one weak word in their own draft and upgrade it."]) },
  spag: { point: "Sentence boundaries and accurate punctuation.", starter: STARTER("Fix it or leave it?", ["Show five short sentences, three correct and two with an error taken from this set's common mistakes.", "Pupils hold up 'fix' or 'leave' cards and say why, using the rule in plain words.", "Finish by asking pupils to correct one error in their own work."]) },
  tone: { point: "Keeping a consistent register for the reader.", starter: STARTER("Would you say this to the headteacher?", ["Put three versions of the same request on the board: very casual, polite and formal.", "Pupils rank them for a letter to the headteacher and underline the words that decided it.", "Rewrite one casual phrase from their own draft in the polite register."]) },
  argument: { point: "Explaining why a point matters, not only stating it.", starter: STARTER("Because, therefore, so what?", ["Write 'School uniform should be abolished' and give two bare statements about it.", "Pupils add 'because' to each, then add 'which means' to the result, building a chain of reasoning.", "Share the longest well-linked chain, and ask whether it convinces."]) },
  evidence: { point: "Backing a claim with precise evidence and explaining it.", starter: STARTER("Prove it in a phrase", ["Give a claim about a class text or topic and three possible pieces of evidence, only one of which is precise.", "Pupils choose the strongest and cut it to the fewest words that still prove the point.", "Add one sentence that says what the evidence shows."]) },
  analysis: { point: "Moving from describing what is there to explaining its effect.", starter: STARTER("Describe, then explain", ["Show a short quotation. Ask pupils to write a 'what' sentence (what it says) and a 'so what' sentence (what it suggests).", "Pairs swap and underline any 'so what' that only repeats the 'what'.", "Share two strong examples and name what made them analysis."]) },
  knowledge: { point: "Recalling key facts and terms accurately.", starter: STARTER("Brain dump, then check", ["Two minutes: pupils write everything they remember about the topic without notes.", "Swap with a partner, check against the knowledge organiser and mark gaps in a different colour.", "Each pupil chooses one gap to fill with a short explanation."]) },
  method: { point: "Writing a method that someone else could repeat.", starter: STARTER("Follow my method", ["Read out a deliberately vague method ('add some water to a cup, heat it').", "Pupils list what questions they would need answered to repeat it.", "Rewrite one step with equipment, amount and unit."]) },
  accuracy: { point: "Checking working and including units.", starter: STARTER("Spot the slip", ["Show a worked example with one hidden error (a wrong sign or a missing unit).", "Pupils find it in one minute and say how they would catch it themselves.", "Agree a personal three-point checklist for their working."]) },
  evaluation: { point: "Reaching a balanced judgement that answers the question.", starter: STARTER("Weigh it up", ["Put a question on the board with two sides each given two short reasons.", "Pupils decide which single reason is strongest and finish 'On balance... because...'.", "Share and challenge: does the because really follow?"]) },
  presentation: { point: "Presenting work clearly with titles, labels and units.", starter: STARTER("Who can read it?", ["Show an unlabelled diagram or table next to a labelled one.", "Pupils list what is missing from the first in 90 seconds.", "Add a title, a label and a unit to one piece from their own book."]) },
};
export const ERROR_STARTERS = {
  "comma-splice": { point: "Comma splices: joining two sentences with only a comma.", starter: STARTER("Comma or full stop?", ["Show: 'The queue was long, we waited for ages.' Ask whether it is one sentence or two.", "Pupils fix it three ways: a full stop, a semicolon, a joining word like 'so' or 'because'.", "Find one comma in their own work that might be doing too much."]) },
  "capital-after-stop": { point: "Capital letters at the start of every sentence.", starter: STARTER("Capital detectives", ["Show a short paragraph with every capital missing.", "Pupils race to add the missing capitals and name the rule behind each (sentence, name, I).", "Ask them to check one paragraph of their own book the same way."]) },
  homophone: { point: "Look-alike words: their, there, they're; your, you're; to, too.", starter: STARTER("Long form test", ["Write: 'Their going to love it, there bikes are over they're.' on the board.", "Pupils swap each underlined word with the long form (they are) to see which fits.", "Each pupil writes a memorable sentence for one tricky pair."]) },
  apostrophe: { point: "Apostrophes for missing letters.", starter: STARTER("Where did the letters go?", ["Show five contractions without apostrophes (dont, cant, thats, theyre, its a).", "Pupils write the long form, then place the apostrophe where the letters were lost.", "Check with two tricky ones: its and it's."]) },
  "could-of": { point: "'Could have', not 'could of'.", starter: STARTER("Say it in full", ["Say 'I could've gone' and write it as 'could of'. Ask why the mistake happens.", "Pupils say each contraction in full and write the correct form.", "Write one sentence of their own with 'should have'."]) },
  misspelling: { point: "Commonly misspelled words from this set.", starter: STARTER("Look, say, cover, write, check", ["Choose the five most common misspellings from the class set and display them correctly.", "Pupils use look, say, cover, write, check on each in one minute.", "Quick quiz: partner reads the words aloud and checks."]) },
  "no-end-punct": { point: "Ending a paragraph with the right punctuation.", starter: STARTER("Close the paragraph", ["Show three paragraphs that stop without end punctuation.", "Pupils add the right mark and decide whether a question or exclamation would work better.", "Check the last line of their own work."]) },
  starter: { point: "Varying sentence openers.", starter: STARTER("Five ways to start", ["Show a sentence beginning with 'The'. Ask for five different ways to begin it in two minutes (adverb, connective, -ing word, prepositional phrase, subordinate clause).", "Pick the best two and discuss how each changes the emphasis.", "Rewrite two openers in their own work."]) },
  "weak-word": { point: "Replacing vague words with precise ones.", starter: STARTER("Banned words", ["Ban 'nice', 'good' and 'got' for the next five minutes of writing.", "Pupils rewrite a sentence from their draft using no banned words.", "Share the best swaps and say why they work."]) },
  "lone-i": { point: "'I' is always a capital.", starter: STARTER("Capital I", ["Show a paragraph where 'i' is lower case.", "Pupils correct it and write their own sentence with 'I' in the middle."]) },
};

export function reteach(m, errors) {
  const out = []; for (const c of m?.weakest ?? []) { if (c.mean >= 0.85) continue; const r = RETEACH[c.k.skill]; if (r) out.push({ source: "criterion", label: c.k.name, skill: c.k.skill, point: r.point, starter: r.starter, evidence: `${Math.round(c.mean * 100)}% average across ${c.n} marked pupils` }); }
  for (const e of (errors?.list ?? []).slice(0, 5)) { const r = ERROR_STARTERS[e.kind]; if (r && e.pupils >= 2) out.push({ source: "error", label: e.label, skill: "spag", point: r.point, starter: r.starter, evidence: `${e.pupils} pupils, ${e.total} instance${e.total === 1 ? "" : "s"}` }); }
  return out.slice(0, 5);
}

// ---- small groups ----------------------------------------------------------------------------------------------------------------
export function groupings(m) {
  if (!m) return []; const out = [];
  for (const c of m.criteria) { if (!c.n) continue; const pull = m.rows.filter((r) => isLow(m.rubric, r.levels[c.k.id])).map((r) => r.pupil.tag); const stretch = m.rows.filter((r) => tierOf(m.rubric, r.levels[c.k.id]) === "h").map((r) => r.pupil.tag); if (pull.length || stretch.length) out.push({ criterion: c.k.name, skill: c.k.skill, pull, stretch }); }
  return out.sort((a, b) => b.pull.length - a.pull.length);
}

// ---- progress across assignments -----------------------------------------------------------------------------------------------------------
export function progressFor(data, classId, pupilId) {
  const pts = []; for (const a of data.assignments.filter((x) => x.classId === classId)) { const rec = data.records.find((r) => r.id === recordId(a.id, pupilId)); const rb = rubricById(data, a.rubricId); if (!rec || !rb) continue; const sc = score(rb, rec.levels); if (sc.pct != null && sc.complete) pts.push({ aid: a.id, title: a.title, date: a.date, pct: sc.pct, band: sc.band }); }
  return pts.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}
export function trend(points) {
  if (points.length < 2) return { dir: "none", text: points.length ? "One piece so far, so there is no trend yet." : "Nothing marked yet." };
  const first = points[0].pct, last = points[points.length - 1].pct; const n = points.length; const xs = points.map((_, i) => i); const mx = mean(xs), my = mean(points.map((p) => p.pct));
  const slope = xs.reduce((s, x, i) => s + (x - mx) * (points[i].pct - my), 0) / (xs.reduce((s, x) => s + (x - mx) ** 2, 0) || 1);
  const dir = slope > 3 ? "up" : slope < -3 ? "down" : "steady"; const d = Math.round(last - first);
  const text = dir === "up" ? `Rising across ${n} pieces: from ${Math.round(first)}% to ${Math.round(last)}% (${d >= 0 ? "+" : ""}${d} points).` : dir === "down" ? `Dipping across ${n} pieces: from ${Math.round(first)}% to ${Math.round(last)}%. Worth a conversation.` : `Steady across ${n} pieces, around ${Math.round(mean(points.map((p) => p.pct)))}%.`;
  return { dir, slope: round(slope, 2), text };
}
// points for an SVG sparkline in a w x h box with padding
export function sparkPoints(points, w = 120, h = 32, pad = 4) {
  if (!points.length) return []; const n = points.length; return points.map((p, i) => ({ x: n === 1 ? w / 2 : pad + (i * (w - 2 * pad)) / (n - 1), y: h - pad - ((Math.max(0, Math.min(100, p.pct)) / 100) * (h - 2 * pad)), pct: p.pct, title: p.title }));
}

// ---- the one-page whole-class feedback sheet ---------------------------------------------------------------------------------------------------
export function classSheet(data, assignment) {
  const m = matrix(data, assignment); if (!m) return null; const errors = commonErrors(data, assignment);
  const strengths = m.strongest.filter((c) => c.mean >= 0.55).map((c) => ({ name: c.k.name, note: `Average ${Math.round(c.mean * 100)}% across the class.`, skill: c.k.skill }));
  const spag = errors.list.filter((e) => ["Punctuation", "Grammar", "Spelling"].includes(e.cat) && e.pupils >= 1).slice(0, 4).map((e) => ({ rule: e.label, why: KIND_INFO[e.kind]?.why ?? "", pupils: e.pupils, example: e.example }));
  const vocabulary = vocabLists(data, assignment, errors);
  const scored = m.rows.filter((r) => r.sc.pct != null && r.marked).sort((a, b) => b.sc.pct - a.sc.pct);
  const shouts = []; if (scored[0]) shouts.push(`${scored[0].pupil.tag}: a top-scoring piece.`);
  const gains = m.rows.map((r) => ({ r, tr: trend(progressFor(data, assignment.classId, r.pupil.id)) })).filter((x) => x.tr.dir === "up").sort((a, b) => b.tr.slope - a.tr.slope);
  if (gains[0]) shouts.push(`${gains[0].r.pupil.tag}: most improved across recent pieces.`);
  const best = m.rows.filter((r) => r.marked && r.rec).map((r) => ({ r, n: r.rec.notes.filter((x) => x.kind === "strength").length })).sort((a, b) => b.n - a.n)[0]; if (best?.n) shouts.push(`${best.r.pupil.tag}: several lines marked as strengths.`);
  return { m, errors, strengths, spag, vocabulary, shouts, reteach: reteach(m, errors) };
}
function vocabLists(data, assignment, errors) {
  const recs = recordsFor(data, assignment.id).filter((r) => r.text.trim()); const spell = errors.words.filter((w) => w.kind !== "homophone").slice(0, 8).map((w) => ({ wrong: w.wrong, right: w.right }));
  const weak = {}; for (const r of recs) for (const f of analyse(r.text).flags) if (f.kind === "weak-word" && r.flags[f.key] !== "ignored") (weak[f.text.toLowerCase()] ??= { word: f.text.toLowerCase(), alts: f.suggest.slice(0, 3), count: 0 }).count++;
  return { spell, upgrade: Object.values(weak).sort((a, b) => b.count - a.count).slice(0, 5) };
}
export function classSheetText(cs, assignment, cls) {
  const L = [`Whole-class feedback: ${assignment.title} (${cls.name})`, ""];
  L.push("Common strengths:"); for (const s of cs.strengths) L.push(`- ${s.name}. ${s.note}`); if (!cs.strengths.length) L.push("- (mark more work to see these)");
  L.push("", "Common errors to fix:"); for (const e of cs.errors.list.slice(0, 5)) L.push(`- ${e.label}: ${e.pupils} pupil${e.pupils === 1 ? "" : "s"}`);
  L.push("", "SPaG fixes:"); for (const s of cs.spag) L.push(`- ${s.rule}${s.example ? `. Example: "${s.example.sentence}"` : ""}`);
  L.push("", "Vocabulary:"); for (const w of cs.vocabulary.spell) L.push(`- ${w.wrong} -> ${w.right}`); for (const w of cs.vocabulary.upgrade) L.push(`- Upgrade "${w.word}": ${w.alts.join(", ")}`);
  L.push("", "Shout-outs:"); for (const s of cs.shouts) L.push(`- ${s}`);
  return L.join("\n");
}

// ---- termly report comments ------------------------------------------------------------------------------------------------------------------------
const OPEN = ["{N} {has} completed {n} assessed {pieces} this term, including {titles}.", "This term {N} {has} been assessed on {n} {pieces}, among them {titles}.", "Across {n} marked {pieces} this term ({titles}), {N} {has} built up a clear picture of {p} strengths."];
const TREND = { up: ["{P} results have risen over the term, which reflects real effort.", "There is a clear upward trend in {p} marks across the term."], steady: ["{P} results have been consistent across the term.", "{N} {has} maintained a steady standard across the term."], down: ["{P} most recent result is lower than earlier work, and it will help to look at why together.", "Results have dipped a little recently, which is worth discussing."], none: [] };
export function termReport(data, classId, pupilId, o = {}) {
  const cls = classById(data, classId); const p = cls?.pupils.find((x) => x.id === pupilId); if (!p) return null;
  const from = o.from || "0000-00-00", to = o.to || "9999-99-99"; const person = o.person ?? "third"; const pro = p.pro ?? "they"; const rand = rng(o.seed ?? 7 + pupilId.length);
  const items = []; for (const a of data.assignments.filter((x) => x.classId === classId && x.date >= from && x.date <= to)) { const rec = data.records.find((r) => r.id === recordId(a.id, pupilId)); const rb = rubricById(data, a.rubricId); if (!rec?.marked || !rb) continue; items.push({ a, rec, rb, sc: score(rb, rec.levels) }); }
  if (!items.length) return { text: "", n: 0, items: [] };
  items.sort((x, y) => (x.a.date < y.a.date ? -1 : 1));
  const bySkill = {}; for (const it of items) for (const k of it.rb.criteria) { const f = levelFraction(it.rb, it.rec.levels[k.id]); if (f != null) (bySkill[k.skill] ??= []).push(f); }
  const skills = Object.entries(bySkill).map(([s, f]) => ({ s, f: mean(f) })).sort((a, b) => b.f - a.f); const top = skills.filter((x) => x.f >= 0.6).slice(0, 2); const low = [...skills].reverse().filter((x) => x.f < 0.85 && !top.some((t) => t.s === x.s)).slice(0, 2);
  const tr = trend(progressFor(data, classId, pupilId).filter((x) => x.date >= from && x.date <= to)); const name = o.useName === false ? (pro === "they" ? "This pupil" : pro === "she" ? "She" : "He") : p.tag;
  const pr = (cap) => { const w = person === "you" ? "your" : pro === "she" ? "her" : pro === "he" ? "his" : "their"; return cap ? w[0].toUpperCase() + w.slice(1) : w; };
  const hasv = person === "you" || pro === "they" ? "have" : "has"; const subj = person === "you" ? "You" : name;
  const fill = (t) => t.replace(/\{N\}/g, subj).replace(/\{has\}/g, hasv).replace(/\{n\}/g, String(items.length)).replace("{pieces}", items.length === 1 ? "piece" : "pieces").replace("{titles}", items.slice(-2).map((i) => i.a.title.replace(/\s*\(example\)\s*/i, "")).join(" and ")).replace("{P}", pr(true)).replace("{p}", pr(false));
  const parts = [fill(OPEN[Math.floor(rand() * OPEN.length)])];
  const wellFor = (skill) => { const pool = BANK.filter((b) => b.kind === "well" && b.skill === skill && !b.subject && b.age === "o" && (b.tier === "h" || b.tier === "m" || b.tier === "*")); return pool.length ? voice(pool[Math.floor(rand() * pool.length)].text, { person, pro }) : ""; };
  for (const t of top) { const w = wellFor(t.s); if (w) parts.push(w); }
  if (!top.length) parts.push(fill("{N} {has} made a positive start and shown willingness to try every task."));
  const tl = TREND[tr.dir] ?? []; if (tl.length) parts.push(fill(tl[Math.floor(rand() * tl.length)]));
  for (const l of low.slice(0, 1)) { const pool = BANK.filter((b) => b.kind === "next" && b.skill === l.s && !b.subject && !b.flag && b.age === "o"); if (pool.length) parts.push(`${person === "you" ? "Your" : pr(true)} main target is ${lcSkill(l.s)}. ${voice(pool[Math.floor(rand() * pool.length)].text, { person, pro })}`.replace(/\s+/g, " ")); }
  const text = parts.join(" ").replace(/\s+/g, " "); return { text, n: items.length, items: items.map((i) => ({ title: i.a.title, pct: i.sc.pct, band: i.sc.band })), trend: tr };
}

// ---- marks as rows, for CSV export -----------------------------------------------------------------------------------------------------------------------
export function marksRows(data, assignment) {
  const m = matrix(data, assignment); if (!m) return []; const head = ["Pupil", ...m.rubric.criteria.map((k) => k.name), "Score %", "Band", "Status"]; const rows = [head];
  for (const r of m.rows) rows.push([r.pupil.tag, ...m.rubric.criteria.map((k) => m.rubric.levels[r.levels[k.id]] ?? ""), r.sc.pct ?? "", r.sc.band, r.marked ? "Marked" : r.sc.marked ? "In progress" : "Not started"]);
  return rows;
}
