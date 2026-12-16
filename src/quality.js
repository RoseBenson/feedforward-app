// Feedback quality checker. It looks at a pupil's written feedback and says what a careful colleague might: is it specific, is the next step
// clear, is it balanced, is the reading level right for the pupil, is there jargon, is the tone kind. There is deliberately no score out of
// 100: each check says "fine" or "look again", with one-click fixes where a fix is simple and safe. Rules, not an AI; the teacher decides.
// It also looks across a class: are pupils at similar levels getting similar amounts and kinds of feedback? Pure functions.
import { tokenise, splitSentences, syllables, readability } from "./analysis.js";
import { BANK_BY_ID } from "./bank.js";
import { classById, rubricById, recordId } from "./core.js";
import { score, SKILLS } from "./rubrics.js";

const SECTIONS = ["well", "improve", "next"];
const WORDS = (t) => tokenise(String(t ?? "")).length;
const median = (a) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const whole = (map) => Object.entries(map).sort((a, b) => b[0].length - a[0].length).map(([k, v]) => [new RegExp(`\\b${k}\\b`, "gi"), v]);
const keepCase = (from, to) => (to && from.length > 1 && from !== from.toUpperCase() && from[0] === from[0].toUpperCase() ? to[0].toUpperCase() + to.slice(1) : to);
function swap(text, pairs) {
  let changed = false; let out = text; const used = new Set(); for (const [re, v] of pairs) out = out.replace(re, (m) => { changed = true; if (/^[aeiou]/i.test(v)) used.add(v); return keepCase(m, v); });
  for (const v of used) out = out.replace(new RegExp(`\\b([Aa]) (${v.split(" ")[0]})\\b`, "g"), (m, a, w) => `${a}n ${w}`);
  out = out.replace(/ {2,}/g, " ").replace(/\s+([,.;!?])/g, "$1").replace(/(^|[.!?]\s+)([a-z])/g, (m, a, c) => a + c.toUpperCase()); return { text: out, changed };
}

export const GENERIC = ["good work", "well done", "nice work", "great job", "keep it up", "try harder", "must try harder", "could do better", "needs improvement", "improve your work", "be more careful", "good effort", "satisfactory", "more detail needed", "needs more detail", "work on your spelling", "check your work"];
const HARSH = { lazy: "rushed", careless: "hurried", sloppy: "untidy", terrible: "not yet secure", awful: "far from secure", pathetic: "not yet strong", stupid: "mistaken", useless: "not yet working", hopeless: "not yet secure", rubbish: "not yet strong", disappointing: "not yet at your best", "no effort": "little effort showing here", "you never": "you do not yet", "you always": "you often", obviously: "", clearly: "", "everyone else": "others", "better than": "stronger than" };
const JARGON_COMMON = { "WWW": "what went well", "EBI": "even better if", "DIRT": "improvement time", "AO[1-4]": "the assessment focus", "MATTR": "variety of words", "TTR": "variety of words", syntax: "sentence structure", semantic: "meaning", lexical: "word", morphology: "word parts" };
const JARGON_YOUNG = { "subordinate clause": "extra part of a sentence", "subordinate clauses": "extra parts of a sentence", "fronted adverbial": "opening phrase that says when or where", "fronted adverbials": "opening phrases that say when or where", "modal verbs?": "words like might and must", inference: "reading between the lines", inferences: "clues you worked out", "discourse markers?": "linking words", "figurative language": "picture-making language", "rhetorical devices?": "persuasive tricks", "determiners?": "small words like the and a", conjunctions: "joining words", "complex sentences?": "longer sentences", "tense": "when it happened" };
const PLAIN = { subsequently: "then", demonstrate: "show", demonstrates: "shows", utilise: "use", utilises: "uses", approximately: "about", consequently: "so", additionally: "also", ascertain: "find out", commence: "start", endeavour: "try", sufficient: "enough", numerous: "many", assistance: "help", furthermore: "also", nevertheless: "but", therefore: "so", predominantly: "mostly", subsequent: "next", appropriate: "suitable" };
const IMPERATIVE = /^(?:a good next step is to |next step: |next time,? |before [^,]+, |when [^,]+, |once [^,]+, |if [^,]+, |for [^,]+, |in [^,]+, )?(?:please )?(re-?read|re-?write|re-?draft|add|choose|pick|find|use|write|make|plan|underline|circle|check|try|replace|swap|cross|start|finish|read|look|say|explain|show|give|join|split|correct|fix|compare|link|label|highlight|number|copy|list|practise|practice|learn|redraft|proofread|test|aim|set|build|include|put|try|keep|begin|complete|revise|improve|develop)\b/i;
const FIRST_PERSON = /\b(next time|you (?:could|should|can|will|might|need to)|try to|aim to|remember to)\b/i;

const finding = (check, id, level, title, message, extra = {}) => ({ check, id, level, title, message, ...extra });
const sectionText = (fb, s) => String(fb?.[s] ?? "").trim();

/** Does this text contain something concrete: a quoted word, a number, a criterion or skill name, or a word the teacher noted? */
export function anchors(text, o = {}) {
  const t = String(text ?? ""); let n = 0; if (/[“"‘'][^“”"‘’']{3,60}[”"’']/.test(t) && /[“”"]/.test(t)) n++; if (/\b\d+\b|\b(one|two|three|four|five|first|second|third)\b/i.test(t)) n++;
  const lower = t.toLowerCase(); for (const name of [...(o.criteria ?? []), ...Object.values(SKILLS)]) for (const w of String(name).toLowerCase().split(/[^a-z]+/).filter((x) => x.length >= 6)) if (lower.includes(w)) { n++; break; }
  for (const q of o.quotes ?? []) if (q && q.length >= 3 && lower.includes(q.toLowerCase().slice(0, 20))) { n++; break; } return n;
}
const genericHits = (text) => GENERIC.filter((g) => new RegExp(`\\b${g}\\b`, "i").test(text));
const readingOf = (text) => { const toks = tokenise(text); const sent = splitSentences(text); const syl = toks.reduce((s, t) => s + syllables(t.w), 0); return { words: toks.length, ...readability(toks.length, sent.length, syl) }; };
/** The reading level a pupil's age voice should aim for (grade, American-style Flesch-Kincaid) */
export const TARGET_GRADE = { younger: 4, older: 9 };

function simplifyText(text) {
  const pairs = whole(PLAIN); let { text: t } = swap(text, pairs);
  t = t.split(/(?<=[.!?])\s+/).map((s) => { const n = WORDS(s); if (n < 24) return s; const cut = s.replace(/;\s+/g, ". ").replace(/,\s+(and|but|so|which|because)\s+/i, (m, w) => `. ${w[0].toUpperCase()}${w.slice(1)} `); return cut.replace(/\.\s+([a-z])/g, (m, c) => `. ${c.toUpperCase()}`); }).join(" ");
  return t.replace(/\.\./g, ".").replace(/\s+/g, " ").trim();
}
const sentenceCase = (s) => s.replace(/\b[A-Z]{4,}\b/g, (w) => w[0] + w.slice(1).toLowerCase());

/**
 * Runs every check on one pupil's feedback. fb: { well, improve, next, praise }.
 * o: { voice: "older"|"younger", person: "you"|"third", tone, criteria: [names], quotes: [accepted note quotes], suggest: { next(): string, well(): string } }
 * Returns { findings: [{ check, id, level, title, message, fix? }], checks: [{ check, label, ok, count }], words }.
 * A fix is { section, text, label }: replacing that section's text. Nothing is changed until the teacher applies it.
 */
export function checkFeedback(fb, o = {}) {
  const f = []; const voice = o.voice === "younger" ? "younger" : "older"; const texts = Object.fromEntries(SECTIONS.map((s) => [s, sectionText(fb, s)])); const all = [texts.well, texts.improve, texts.next, sectionText(fb, "praise")].filter(Boolean).join(" "); const total = WORDS(all);
  if (!all) return { findings: [finding("all", "empty", "attention", "There is no feedback yet", "Compose or write some feedback, then check it.")], checks: CHECKS.map(([check, label]) => ({ check, label, ok: true, count: 0 })), words: 0 };
  // specificity
  const specText = SECTIONS.map((s) => texts[s]).join(" "); const hits = genericHits(specText);
  if (!anchors(specText, o)) { const q = (o.quotes ?? []).find((x) => x && x.length >= 3); f.push(finding("specificity", "no-anchor", "attention", "The feedback is general", "Nothing here points to a particular word, number or part of the pupil's work. Naming one concrete thing makes feedback far more useful.", q && texts.improve ? { fix: { section: "improve", text: `${texts.improve.replace(/\s+$/, "")} For example, look again at “${q.slice(0, 40)}”.`, label: "Add an example from a margin note" } } : {})); }
  if (hits.length) f.push(finding("specificity", "generic", "note", "Some phrases could say more", `“${hits.slice(0, 3).join("”, “")}” could be made specific: say what was good, or what to change, and where.`));
  // next step
  if (!texts.next) f.push(finding("nextstep", "no-next", "attention", "There is no next step", "A pupil needs one clear thing to do. Add a next step.", o.suggest?.next ? (() => { const t = o.suggest.next(); return t ? { fix: { section: "next", text: t, label: "Add a next step from the comment bank" } } : {}; })() : {}));
  else { const n = WORDS(texts.next); const vague = /\b(improve|work on|try harder|be better|do better)\b/i.test(texts.next) && !anchors(texts.next, o); if (n < 6) f.push(finding("nextstep", "short-next", "note", "The next step is very short", "Say what to do, to what, and how they will know it is done.")); if (vague) f.push(finding("nextstep", "vague-next", "note", "The next step is hard to act on", "“Improve” or “work on” does not say how. Name one small thing to do.")); else if (!IMPERATIVE.test(texts.next) && !FIRST_PERSON.test(texts.next)) f.push(finding("nextstep", "not-action", "note", "The next step does not start with an action", "A clear next step usually opens with a doing word: reread, add, choose, rewrite, check.")); }
  // balance
  const wellW = WORDS(texts.well), impW = WORDS(texts.improve) + WORDS(texts.next);
  if (!texts.well) f.push(finding("balance", "no-well", "attention", "No strengths are named", "Naming what worked tells the pupil what to keep doing.", o.suggest?.well ? (() => { const t = o.suggest.well(); return t ? { fix: { section: "well", text: t, label: "Add a strength from the comment bank" } } : {}; })() : {}));
  else if (!impW) f.push(finding("balance", "no-direction", "note", "Only praise, no direction", "Even strong work has a next step to stretch it."));
  else if (impW > Math.max(30, wellW * 3.5)) f.push(finding("balance", "heavy", "note", "The balance leans heavily towards what to fix", `There are ${impW} words on improving and ${wellW} on strengths. Pupils hear a long list of faults more than a short one.`));
  // reading level
  const rd = readingOf(all); const target = TARGET_GRADE[voice];
  if (rd.words >= 25 && rd.grade > target + 1.5) { const fix = {}; const nextTexts = Object.fromEntries(SECTIONS.map((s) => [s, simplifyText(texts[s])])); const sec = SECTIONS.filter((s) => nextTexts[s] && nextTexts[s] !== texts[s]); if (sec.length) { const s = sec[0]; Object.assign(fix, { fix: { section: s, text: nextTexts[s], label: `Simplify the “${s}” section` } }); } f.push(finding("reading", "level", "attention", voice === "younger" ? "This may be hard for a younger pupil to read" : "The reading level is high for this pupil", `Reading age about ${rd.readingAge} against a target of about ${target + 5} or lower. Shorter sentences and everyday words help. (A rough guide only.)`, fix)); }
  // jargon
  const jpairs = whole({ ...JARGON_COMMON, ...(voice === "younger" ? JARGON_YOUNG : {}) }); const jhits = []; for (const [re] of jpairs) { const m = all.match(re); if (m) jhits.push(m[0]); }
  if (jhits.length) { const sec = SECTIONS.concat("praise").find((s) => jpairs.some(([re]) => sectionText(fb, s).search(re) >= 0)); const rep = sec ? swap(sectionText(fb, sec), jpairs) : null; f.push(finding("jargon", "jargon", "note", "Some terms may not be familiar to the pupil", `“${[...new Set(jhits)].slice(0, 4).join("”, “")}” may need explaining or a plainer word.`, rep?.changed ? { fix: { section: sec, text: rep.text, label: "Swap in plainer words" } } : {})); }
  // tone
  const hh = whole(HARSH); const harsh = []; for (const [re] of hh) { const m = all.match(re); if (m) harsh.push(m[0]); }
  const shouting = all.match(/\b[A-Z]{4,}\b/g)?.filter((w) => !/^(AO\d|WWW|EBI|DIRT|MATTR|SPAG)$/.test(w)) ?? []; const bangs = /!{2,}/.test(all) || (all.match(/!/g)?.length ?? 0) > 3;
  if (harsh.length || shouting.length || bangs) { const sec = SECTIONS.concat("praise").find((s) => { const t = sectionText(fb, s); return hh.some(([re]) => t.search(re) >= 0) || /\b[A-Z]{4,}\b/.test(t) || /!{2,}/.test(t); }); let fix = {}; if (sec) { let t = swap(sectionText(fb, sec), hh).text; t = sentenceCase(t).replace(/!{2,}/g, "!"); if (t !== sectionText(fb, sec)) fix = { fix: { section: sec, text: t, label: "Soften the wording" } }; }
    f.push(finding("tone", "harsh", "attention", "Some wording may feel harsh", harsh.length ? `“${[...new Set(harsh)].slice(0, 3).join("”, “")}” describes the pupil rather than the work. Describe the work instead.` : shouting.length ? "Capital letters read as shouting." : "Several exclamation marks can read as sharp rather than warm.", fix)); }
  if (o.tone === "concise" && total > 120) f.push(finding("tone", "long", "note", "Longer than a concise tone suggests", `${total} words. Trim it to the strengths and the one next step that matter most.`));
  if (o.person === "you" && /\b(the pupil|this pupil)\b/i.test(all)) f.push(finding("voice", "person", "note", "Mixed voices", "This is meant to speak to the pupil (you), but it also refers to “the pupil”."));
  if (o.person === "third" && /\byou(r|rs|rself)?\b/i.test(all)) f.push(finding("voice", "person3", "note", "Mixed voices", "This is meant to be about the pupil, but it also says “you”."));
  const checks = CHECKS.map(([check, label]) => ({ check, label, ok: !f.some((x) => x.check === check), count: f.filter((x) => x.check === check).length }));
  return { findings: f, checks, words: total, reading: rd };
}
export const CHECKS = [["specificity", "Specific"], ["nextstep", "Clear next step"], ["balance", "Balanced"], ["reading", "Reading level"], ["jargon", "Plain language"], ["tone", "Kind tone"], ["voice", "Consistent voice"]];

/** Applies a fix to a copy of the feedback and returns what is needed to undo it. */
export function applyFix(fb, fix) {
  if (!fix || ![...SECTIONS, "praise"].includes(fix.section)) return { fb, undo: null };
  const undo = { section: fix.section, text: fb[fix.section] ?? "", src: fb.src?.[fix.section] }; const src = { ...(fb.src ?? {}), [fix.section]: fb.src?.[fix.section] === "manual" ? "manual" : "edited" };
  return { fb: { ...fb, [fix.section]: String(fix.text).slice(0, 1200), src }, undo };
}
export function undoFix(fb, undo) {
  if (!undo) return fb; const src = { ...(fb.src ?? {}) }; if (undo.src === undefined) delete src[undo.section]; else src[undo.section] = undo.src; return { ...fb, [undo.section]: undo.text, src };
}

// ---- across a class -------------------------------------------------------------------------------------------------------------------
const compSkillOf = (ids) => [...new Set((ids ?? []).map((id) => BANK_BY_ID.get(id)).filter((b) => b && b.skill !== "any" && (b.kind === "improve" || b.kind === "next")).map((b) => b.skill))];
/**
 * Are similar levels getting similar feedback? Works from the marked pupils' scores and feedback:
 * thin or very long feedback for the group's level, comments that do not touch the weakest criterion, and the same bank comment
 * reused for pupils whose scores are far apart. The teacher decides what, if anything, to change.
 */
export function consistency(data, assignment) {
  const rb = rubricById(data, assignment.rubricId); const cls = classById(data, assignment.classId); if (!rb || !cls) return null;
  const rows = []; for (const p of cls.pupils) { const rec = data.records.find((r) => r.id === recordId(assignment.id, p.id)); if (!rec?.marked) continue; const sc = score(rb, rec.levels); if (sc.pct == null) continue;
    const text = ["well", "improve", "next", "praise"].map((s) => rec.fb?.[s] ?? "").join(" ").trim(); const weak = rb.criteria.filter((k) => rec.levels[k.id] != null).sort((a, b) => (rec.levels[a.id] / (rb.levels.length - 1)) - (rec.levels[b.id] / (rb.levels.length - 1)))[0];
    rows.push({ pupil: p, rec, pct: sc.pct, words: WORDS(text), weakSkill: weak?.skill ?? "", weakName: weak?.name ?? "", skills: compSkillOf(rec.fb?.used), used: new Set(rec.fb?.used ?? []), hasFb: !!text }); }
  const findings = []; if (rows.length < 3) return { rows, groups: [], findings, enough: false };
  const sorted = [...rows].sort((a, b) => a.pct - b.pct); const third = Math.max(1, Math.round(rows.length / 3)); const groups = [["Lower scores", sorted.slice(0, third)], ["Middle scores", sorted.slice(third, rows.length - third)], ["Higher scores", sorted.slice(rows.length - third)]].filter(([, g]) => g.length).map(([label, g]) => ({ label, pupils: g.map((r) => r.pupil.tag), medianWords: Math.round(median(g.filter((r) => r.hasFb).map((r) => r.words))), range: `${Math.round(g[0].pct)}% to ${Math.round(g[g.length - 1].pct)}%` }));
  for (const [i, g] of [[0, sorted.slice(0, third)], [1, sorted.slice(third, rows.length - third)], [2, sorted.slice(rows.length - third)]]) { const have = g.filter((r) => r.hasFb); if (have.length < 2) continue; const med = median(have.map((r) => r.words));
    for (const r of g) { if (!r.hasFb) findings.push({ kind: "none", pupils: [r.pupil.tag], message: `${r.pupil.tag} is marked but has no written feedback, while others at a similar level do.` }); else if (r.words < med * 0.5 && med >= 20) findings.push({ kind: "thin", pupils: [r.pupil.tag], message: `${r.pupil.tag}'s feedback is ${r.words} words; pupils at a similar level have about ${Math.round(med)}.` }); else if (r.words > med * 2 && r.words > 60) findings.push({ kind: "long", pupils: [r.pupil.tag], message: `${r.pupil.tag}'s feedback is ${r.words} words; pupils at a similar level have about ${Math.round(med)}.` }); } }
  for (const r of rows) if (r.hasFb && r.skills.length && r.weakSkill && !r.skills.includes(r.weakSkill) && r.rec.fb.used?.length) findings.push({ kind: "focus", pupils: [r.pupil.tag], message: `${r.pupil.tag}'s weakest criterion is ${r.weakName}, but the improvement comments are about ${r.skills.map((s) => (SKILLS[s] ?? s).toLowerCase()).join(" and ")}.` });
  const byId = new Map(); for (const r of rows) for (const id of r.used) { const b = BANK_BY_ID.get(id); if (b && b.kind !== "praise") (byId.get(id) ?? byId.set(id, []).get(id)).push(r); }
  for (const [id, rs] of byId) { if (rs.length < 2) continue; const spread = Math.max(...rs.map((r) => r.pct)) - Math.min(...rs.map((r) => r.pct)); if (spread >= 40) findings.push({ kind: "same", pupils: rs.map((r) => r.pupil.tag), message: `${rs.map((r) => r.pupil.tag).join(", ")} received the same comment although their scores are ${Math.round(spread)} points apart.` }); }
  return { rows, groups, findings, enough: true };
}
