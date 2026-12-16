// Rubrics: skills, templates written for Feedforward, and the maths that turns chosen levels into a score, band or grade.
// Pure functions, no DOM. A "level" is an index (0 is the lowest). Nothing here marks work: the teacher chooses every level.
import { makeId } from "./core.js";

// The kinds of thing a criterion can be about. The comment bank is tagged by these, so a criterion's skill decides which comments are offered.
export const SKILLS = {
  ideas: "Ideas and purpose", structure: "Structure and organisation", vocab: "Vocabulary and language choices", spag: "Spelling, punctuation and grammar", tone: "Tone, audience and register",
  argument: "Argument and reasoning", evidence: "Use of evidence", analysis: "Analysis and interpretation", knowledge: "Subject knowledge", method: "Method and process",
  accuracy: "Accuracy and calculation", evaluation: "Evaluation and conclusions", presentation: "Presentation and layout",
};
export const LEVELS4 = ["Beginning", "Developing", "Secure", "Strong"];

export const BAND_PRESETS = {
  three: { label: "Three bands: working towards, expected, greater depth", bands: [{ min: 0, label: "Working towards" }, { min: 40, label: "Expected" }, { min: 75, label: "Greater depth" }] },
  nine: { label: "Grades 9 to 1 (indicative boundaries you can edit)", bands: [{ min: 0, label: "1" }, { min: 12, label: "2" }, { min: 22, label: "3" }, { min: 32, label: "4" }, { min: 44, label: "5" }, { min: 56, label: "6" }, { min: 68, label: "7" }, { min: 80, label: "8" }, { min: 90, label: "9" }] },
  letters: { label: "Letter grades A to E", bands: [{ min: 0, label: "E" }, { min: 35, label: "D" }, { min: 50, label: "C" }, { min: 65, label: "B" }, { min: 80, label: "A" }] },
  none: { label: "No grade, levels and percentage only", bands: [] },
};

const c = (name, skill, weight, desc) => ({ name, skill, weight, desc });
// Shared ladders for the technical criteria so every template stays consistent but each can still be edited.
const SPAG = c("Spelling, punctuation and grammar", "spag", 1, ["Frequent errors in basic punctuation and spelling make some sentences hard to read.", "Sentences are mostly marked correctly; errors with commas, apostrophes or common spellings recur.", "Accurate in most sentences, with a range of punctuation; occasional slips do not stop the reader.", "Controlled and varied punctuation used for effect; spelling is secure, including ambitious words."]);
const PRES = (what) => c("Presentation", "presentation", 0.5, [`${what} is hard to follow or incomplete.`, `${what} is readable but inconsistent.`, `${what} is clear, consistent and well organised.`, `${what} is polished and helps the reader at every point.`]);

export const TEMPLATES = [
  { id: "t-persuasive", task: "persuasive", name: "Persuasive writing", subject: "English", kind: "levels", levels: LEVELS4, criteria: [
    c("Purpose and viewpoint", "ideas", 1.5, ["The viewpoint is unclear or changes; the reader is not really being persuaded.", "A viewpoint is stated and mostly kept, but reasons are thin or general.", "A clear viewpoint is held throughout and each reason supports it.", "A compelling, sustained viewpoint; reasons build on each other to move the reader."]),
    c("Structure and flow", "structure", 1, ["Ideas appear in a loose order with little paragraphing.", "There is an opening and an ending; paragraphs exist but links between them are basic.", "Clear paragraphs, each with one main point, linked with sensible connectives.", "A shaped whole: a strong opening, purposeful sequencing and an ending that lands the argument."]),
    c("Persuasive techniques and vocabulary", "vocab", 1, ["Language is plain and mostly informal; no deliberate persuasive devices.", "A few devices appear (for example a question or a list) but are not always chosen for effect.", "Devices such as rhetorical questions, triples and direct address are used on purpose.", "Techniques are selected precisely and varied; vocabulary is ambitious and exact."]),
    c("Tone and audience", "tone", 1, ["The tone does not suit the reader; it slips between chatty and abrupt.", "The tone is mostly suitable but formality wavers.", "A consistent, appropriate tone for the named reader.", "The tone is controlled and shaped to win this particular reader over."]),
    SPAG] },
  { id: "t-narrative", task: "narrative", name: "Narrative writing", subject: "English", kind: "levels", levels: LEVELS4, criteria: [
    c("Ideas and story shape", "ideas", 1.5, ["The story is a list of events with no clear problem or ending.", "There is a beginning, middle and end, but the problem or turning point is underdeveloped.", "A clear story with a problem, a turning point and a satisfying resolution.", "An original, well-shaped story where small details and the ending feel deliberate."]),
    c("Structure and pacing", "structure", 1, ["Events are told at the same speed; paragraphs are missing.", "Some paragraphing; pace changes are not yet controlled.", "Paragraphs mark shifts in time, place or speaker; pace is varied.", "Pace is controlled to build tension and release it; openings and endings are crafted."]),
    c("Description and language choices", "vocab", 1.5, ["Description is general (nice, big, scary) and relies on telling.", "Some description appears, with occasional interesting word choices.", "Precise description that shows rather than tells, using some figurative language.", "Vivid, original language and imagery that builds atmosphere and character."]),
    c("Character and voice", "tone", 1, ["Characters are names only; dialogue is missing or unclear.", "Characters have simple traits; dialogue is present but not always punctuated or purposeful.", "Characters are distinct through action and speech; dialogue moves the story on.", "Characters feel real; voice and dialogue reveal motive and feeling."]),
    SPAG] },
  { id: "t-report", task: "report", name: "Non-fiction report", subject: "English", kind: "levels", levels: LEVELS4, criteria: [
    c("Purpose and information", "knowledge", 1.5, ["Information is sparse or mostly off the topic.", "Relevant information is present but includes repetition or gaps.", "Accurate, relevant information covers the topic in an organised way.", "Rich, accurate and well-chosen detail; the reader learns something they did not expect."]),
    c("Organisation and layout", "structure", 1.5, ["Little organisation; headings or paragraphs are missing.", "Some grouping of ideas, with headings that are not always helpful.", "Clear headings and paragraphs; each section does a defined job.", "A logical structure with signposting that guides a reader straight to what they need."]),
    c("Formal language and register", "tone", 1, ["Language is chatty or personal and tenses are mixed.", "Mostly impersonal, but formality and tense slip.", "Consistent impersonal, present-tense style suited to a report.", "A confident, precise, authoritative register throughout."]),
    c("Precision of vocabulary", "vocab", 1, ["Vocabulary is everyday; technical words are missing or misused.", "Some topic words used, not always accurately.", "Topic vocabulary is used accurately and explained where needed.", "Technical vocabulary is exact and used naturally."]),
    SPAG] },
  { id: "t-source", task: "source", name: "Source analysis (history or humanities)", subject: "History", kind: "levels", levels: LEVELS4, criteria: [
    c("Using the source (content and detail)", "evidence", 1.5, ["Describes the source in general terms or copies from it.", "Picks out some details but does not say what they show.", "Selects relevant details and says what they show.", "Selects telling details and combines them to build an inference."]),
    c("Inference and interpretation", "analysis", 1.5, ["Takes the source at face value.", "Makes simple inferences without explaining the clue.", "Explains inferences with a clue from the source.", "Makes supported, layered inferences and weighs more than one reading."]),
    c("Provenance: who, when and why", "analysis", 1, ["Provenance is not mentioned.", "Names the author or date but not why it matters.", "Links who made the source and why to how far it can be trusted.", "Weighs provenance against content to reach a judgement about usefulness."]),
    c("Own knowledge and context", "knowledge", 1, ["No outside knowledge is used.", "Some accurate background, loosely connected.", "Accurate context is used to explain or test the source.", "Wide, precise context shapes the argument about the source."]),
    c("Written communication", "spag", 0.5, SPAG.desc)] },
  { id: "t-extended", task: "extended", name: "Extended answer or essay", subject: "Any", kind: "levels", levels: LEVELS4, criteria: [
    c("Knowledge and understanding", "knowledge", 1.5, ["A few relevant facts, with errors or gaps.", "Mostly accurate knowledge, but with limited range or depth.", "Accurate, relevant knowledge that covers the question well.", "Detailed, precise knowledge used flexibly to answer the question set."]),
    c("Argument and line of reasoning", "argument", 1.5, ["Points are listed with no clear answer to the question.", "A simple answer is given, but reasons are not linked together.", "A clear line of reasoning; each paragraph builds towards an answer.", "A sustained, convincing argument with counter-points considered."]),
    c("Use of evidence and examples", "evidence", 1, ["Little or no evidence is given.", "Some examples are offered but are not explained.", "Relevant evidence is used to support each point and explained.", "Well-chosen evidence is integrated smoothly and evaluated."]),
    c("Evaluation and conclusion", "evaluation", 1, ["There is no conclusion, or it repeats the introduction.", "A conclusion is offered with a limited link to the points made.", "A conclusion follows from the argument and answers the question.", "A balanced, judgement-led conclusion that weighs the arguments."]),
    c("Structure and written communication", "structure", 1, ["Hard to follow; few paragraphs.", "A recognisable opening and ending; paragraphs vary in focus.", "Well organised paragraphs and clear expression.", "Fluent, well-shaped writing with precise subject vocabulary."])] },
  { id: "t-lab", task: "lab", name: "Lab report (science)", subject: "Science", kind: "levels", levels: LEVELS4, criteria: [
    c("Method and fair testing", "method", 1.5, ["The method is missing steps or could not be repeated by someone else.", "Most steps are given; variables are mentioned but not always controlled.", "A clear, repeatable method; the variables are identified and controlled.", "A precise method with sensible equipment choices and justified controls."]),
    c("Results and accuracy", "accuracy", 1.5, ["Results are incomplete or not recorded in a table.", "Results are in a table; units or headings are sometimes missing.", "A clear table and graph with units, correct scales and accurate plotting.", "Accurate, well-presented data with repeats, means and anomalies identified."]),
    c("Analysis and explanation", "analysis", 1.5, ["States the result but does not describe a pattern.", "Describes a pattern in the data without scientific explanation.", "Describes the pattern, then explains it with scientific ideas.", "Links the pattern to detailed science and quotes figures from the data."]),
    c("Evaluation and improvements", "evaluation", 1, ["No comment on how the investigation could be better.", "A general improvement is suggested (for example, be more careful).", "Identifies a specific weakness and a way to improve it.", "Judges how reliable the conclusion is and suggests improvements that tackle the cause."]),
    PRES("The report")] },
  { id: "t-short", task: "short", name: "Short-answer questions (marks)", subject: "Any", kind: "marks", levels: ["0 marks", "1 mark", "2 marks", "3 marks"], criteria: [
    c("Question 1", "knowledge", 1, ["No creditworthy point.", "One relevant point, with no development.", "Two points, or one developed point.", "A full answer with a developed, accurate explanation."]),
    c("Question 2", "knowledge", 1, ["No creditworthy point.", "One relevant point, with no development.", "Two points, or one developed point.", "A full answer with a developed, accurate explanation."]),
    c("Question 3", "analysis", 1, ["No creditworthy point.", "Identifies something relevant.", "Explains one reason or effect.", "Explains with evidence and links to the question."]),
    c("Question 4", "evaluation", 1, ["No creditworthy point.", "A simple opinion with no support.", "An opinion with one supported reason.", "A balanced judgement with reasons on both sides."])] },
  { id: "t-maths", task: "maths", name: "Problem solving (maths)", subject: "Maths", kind: "levels", levels: LEVELS4, criteria: [
    c("Choosing a method", "method", 1, ["Not sure where to start; an unsuitable method is used.", "A sensible start, but the method breaks down.", "A suitable method is chosen and followed through.", "An efficient method chosen with a reason, or more than one method compared."]),
    c("Accuracy of working", "accuracy", 1.5, ["Frequent arithmetic or recording errors.", "Mostly accurate, with slips that change the answer.", "Accurate working and a correct answer with units.", "Accurate, checked working; the answer is tested for sense."]),
    c("Showing and explaining reasoning", "argument", 1.5, ["Answers appear with no working.", "Some working shown but steps are missing.", "Each step is shown in order and can be followed.", "Reasoning is explained in words and symbols, so another pupil could learn from it."])] },
];

export const templateById = (id) => TEMPLATES.find((t) => t.id === id);

// Make a stored rubric (with fresh ids) from a template.
export function rubricFromTemplate(t) {
  return { id: makeId(), name: t.name, subject: t.subject ?? "", kind: t.kind ?? "levels", levels: [...t.levels], scheme: { preset: "three", maxMarks: 0, bands: BAND_PRESETS.three.bands.map((b) => ({ ...b })) },
    criteria: t.criteria.map((k) => ({ id: makeId(), name: k.name, skill: k.skill, weight: k.weight, desc: [...k.desc] })), template: t.id, task: t.task ?? "" };
}

// ---- scoring --------------------------------------------------------------------------------------------------------
// Fraction (0 to 1) for a level. A "levels" rubric treats the lowest level as some credit; a "marks" rubric starts at zero.
export const levelFraction = (rubric, level) => { const n = rubric.levels.length; if (!Number.isInteger(level) || level < 0 || level >= n) return null; return rubric.kind === "marks" ? (n > 1 ? level / (n - 1) : 0) : (level + 1) / n; };
export function maxMarks(rubric) { if (rubric.scheme?.maxMarks > 0) return rubric.scheme.maxMarks; return rubric.kind === "marks" ? rubric.criteria.reduce((s, k) => s + k.weight * (rubric.levels.length - 1), 0) : 100; }

export function score(rubric, levels = {}) {
  let num = 0, den = 0, marked = 0;
  for (const k of rubric.criteria) { const f = levelFraction(rubric, levels[k.id]); if (f == null) continue; num += k.weight * f; den += k.weight; marked++; }
  const total = rubric.criteria.length; const complete = marked === total && total > 0;
  if (!den) return { pct: null, marks: null, max: maxMarks(rubric), band: "", marked, total, complete: false };
  const pct = Math.round((num / den) * 1000) / 10; const max = maxMarks(rubric);
  return { pct, marks: Math.round(((pct / 100) * max) * 10) / 10, max, band: bandFor(pct, rubric.scheme?.bands), marked, total, complete };
}
export function bandFor(pct, bands = []) { let out = ""; for (const b of [...bands].sort((a, z) => a.min - z.min)) if (pct >= b.min) out = b.label; return out; }
// "0 Working towards" lines <-> band objects, so boundaries can be edited as plain text
export function parseBands(text) {
  const bands = []; for (const line of String(text ?? "").split(/\n/)) { const m = /^\s*(\d{1,3}(?:\.\d+)?)\s*%?\s*[:\-]?\s+(.{1,40})$/.exec(line); if (m && Number(m[1]) <= 100) bands.push({ min: Number(m[1]), label: m[2].trim() }); }
  return bands.sort((a, b) => a.min - b.min);
}
export const bandsToText = (bands = []) => bands.map((b) => `${b.min} ${b.label}`).join("\n");
// "Strong" criteria are in the top half of the levels; "weak" in the bottom half (used to pick comments and groupings)
export function tier(rubric, level) { const n = rubric.levels.length; if (level == null) return null; if (n <= 1) return "m"; const r = level / (n - 1); return r >= 0.9 ? "h" : r <= 0.2 ? "l" : "m"; }
// "low" for grouping purposes: the bottom third of the levels, so a small-group list is not limited to the very lowest level
export function isLow(rubric, level) { const n = rubric.levels.length; return Number.isInteger(level) && n > 1 && level / (n - 1) <= 0.34; }
export const nextLevelDescriptor = (rubric, crit, level) => (level != null && level + 1 < rubric.levels.length ? crit.desc[level + 1] ?? "" : "");

// ---- checking a rubric the teacher has built --------------------------------------------------------------------------
export function validateRubric(r) {
  const errors = {}; if (!r.name?.trim()) errors["rb-name"] = "Give the rubric a name."; if (r.levels.length < 2 || r.levels.length > 6) errors["rb-levels"] = "Use between 2 and 6 levels.";
  if (r.levels.some((l) => !l.trim())) errors["rb-levels"] = "Every level needs a name.";
  if (!r.criteria.length) errors["rb-add"] = "Add at least one criterion."; r.criteria.forEach((k, i) => { if (!k.name.trim()) errors[`rb-c${i}-name`] = `Criterion ${i + 1} needs a name.`; if (!(k.weight > 0 && k.weight <= 10)) errors[`rb-c${i}-weight`] = `Criterion ${i + 1}: the weighting must be above 0 and at most 10.`; });
  return errors;
}
