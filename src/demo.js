// The example class: entirely invented. Eight pupils (initials and one nickname), three assignments, and original pupil letters that
// contain realistic slips so the text evidence has something to find. No real pupil, school or person is represented.
import { newData, makeId } from "./core.js";
import { rubricFromTemplate, templateById, score } from "./rubrics.js";
import { composeAll } from "./compose.js";
import { analyse, locate } from "./analysis.js";
import { BANK } from "./bank.js";
import { DEFAULT_CODES, codeForFlag, makeTasks } from "./codes.js";
import { makeMarksFile, parseMarksFile, saveMod, setOwn } from "./moderation.js";

const dayShift = (iso, days) => { const d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() + days); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

export const TASK = "Write a letter to the headteacher, Mrs Okafor, persuading her to open the school library at lunchtime. Use a polite but firm tone, give at least three reasons, and answer one objection.";

export const LETTERS = {
  AK: `Dear Mrs Okafor,

I am writing to urge you to open the school library at lunchtime, because I believe it would transform how many of us spend the middle of our day.

At the moment the library is locked from the second the lunch bell rings until afternoon registration. Surely a room full of books, computers and quiet tables is too valuable to sit empty for an hour every day? Last week I counted eleven pupils in my own class who would rather read than stand in the cold playground.

Some people may argue that a supervised library would cost too much. However, our Year 10 library volunteers have already offered to help, and a rota would cost the school nothing. In addition, schools that have extended their library hours report better reading scores, which can only help our results.

For these reasons, I hope you will agree to a three week trial. I would be delighted to present my plan to the school council.

Yours sincerely,
AK`,
  BM: `Dear Mrs Okafor,

I am writing to you about the libary being shut at lunchtime. I think it should be open because lots of people would use it.

Firstly, many pupils have homework to finish and the computers at home are not always working. If the library was open they could finish their work in peace, then they would have more free time in the evening. Secondly, reading is good for your brain and it helps you to get better at spelling. Their are lots of pupils who never get the chance to borrow books because the library is only open after school and they have to catch the bus.

Some teachers might say that it would be too noisy but we could have a rule that its a quiet space.

I hope you will think about my idea. Thank you for reading my letter.

Yours sincerely,
BM`,
  CL: `Dear Mrs Okafor

i am writing about the libary. its always shut at lunch and thats not fair, we dont have anything to do at lunch when its raining. the library is a big room with alot of books and nobody uses it. i think we should be able to go in there because it would be nice and quiet.

Also my friends would go to it and so would other people. It would be good for everybody. You should open it. it wouldnt cost much.

from CL`,
  DP: `dear mrs okafor,
i want the library open at lunch becuase its boring in the playground and there is nothing to do. i think its a good idea and thier is loads of books in there. my freind says he would go to. the teachers could take turns to watch it. i like reading and i think other people do as well. please can you open it i think it would be a really good thing and everyone would be happy and it would be a nice place to go when it is cold and wet and also we could do our homework in there and the librarian could help us find books`,
  EJ: `Dear Mrs Okafor,

I am writing to persuade you to open the library at lunchtime. Currently it is locked for the whole hour, this means that over six hundred pupils have nowhere quiet to go. Surely that cannot be right?

There are many benefits to an open library. Firstly, pupils would read more, they would also improve their vocabulary and their writing. Secondly, it would give anxious pupils a safe space, its a place where nobody is shouting or kicking a ball. Finally, the library would be used by pupils who do not have internet at home, they could research and print their work for free.

Of course, some people will say there are not enough staff. But sixth formers could volunteer as librarians, they would gain experience for their university applications.

I strongly urge you to agree to a trial. You will not regret it.

Yours sincerely,
EJ`,
  Fizz: `Dear Mrs Okafor,

I think the library should be open at lunch. I think this because it is a nice place and I think lots of people would go there. I think reading is very good for you and it is really good for your english. The library has got lots of good books and some of them are really interesting. I also think it would be good for people who dont have many friends because they could go there and read and it would be nice for them.

Some people might say it would be messy. I think we could just tidy up.

I really hope you say yes. It would be really good for the school and everyone would be happy.

Yours sincerely
Fizz`,
  GH: `Dear Mrs Okafor,

I am writing to ask you to open the library at lunchtime. As a pupil who loves books I feel that this would benefit the whole school.

First of all, a library is a calm place. Our playground can be loud and crowded, and some pupils would like to get away from it. If the library was open they could relax and read. Second, we have a brand new set of graphic novels that nobody has seen yet because we cant borrow them. You could of seen the excitement in the faces of Year 7 when they were shown the books on the tour.

On the other hand you might think pupils would damage the books. But I think that we are mature enough to look after them and we could sign a library promise.

To sum up, opening the library would be good for reading, for calmness and for community. I hope you agree and I look forward to your reply.

Yours sincerely,
GH`,
  HR: `Dear Mrs Okafor,

I am writing to propose that the school library should be open every lunchtime. I believe that this small change would make a very big difference to many pupils.

To begin with, studies show that children who read for pleasure do better in every subject. A lunchtime library would give pupils like me the chance to read for fifteen minutes each day without having to rush home. Moreover, the library is warm, bright and quiet; during winter, that is far more inviting than the playground.

It could be argued that staffing would be a problem. Yet the PE department already runs a lunchtime football club with a rota of teachers, so a library rota would work in the same way. Furthermore, I have spoken to the librarian and she is happy to help

In conclusion, an open library would benefit reading, behaviour and wellbeing. I would be grateful if you would consider a trial, and I am ready to help in any way I can`,
};

// pupil tag -> levels for the five persuasive criteria (0 to 3), for the five already marked
const MARKED = { AK: [3, 3, 3, 3, 3], BM: [1, 2, 1, 2, 1], CL: [0, 0, 0, 1, 0], DP: [0, 0, 1, 0, 0], EJ: [3, 2, 2, 2, 1] };
const PROGRESS = { // earlier assignments: five levels each, for all eight pupils
  narrative: { AK: [2, 2, 3, 2, 3], BM: [1, 1, 2, 1, 2], CL: [1, 0, 1, 1, 0], DP: [0, 1, 0, 0, 1], EJ: [2, 2, 2, 2, 1], Fizz: [1, 1, 1, 1, 1], GH: [2, 2, 2, 1, 2], HR: [3, 2, 3, 3, 2] },
  report: { AK: [3, 2, 3, 3, 3], BM: [2, 1, 2, 2, 1], CL: [1, 1, 1, 1, 1], DP: [1, 0, 1, 1, 0], EJ: [2, 3, 2, 2, 2], Fizz: [1, 1, 2, 1, 1], GH: [2, 2, 2, 2, 2], HR: [3, 3, 3, 2, 3] },
};

// marks per question for the maths check: question maxima, topics, and eight pupils' marks (invented)
const QLA_Q = [["Q1", 2, ["fractions"]], ["Q2", 2, ["fractions"]], ["Q3", 3, ["fractions"]], ["Q4", 2, ["ratio"]], ["Q5", 3, ["ratio"]], ["Q6", 2, ["percentages"]], ["Q7", 3, ["percentages"]], ["Q8", 4, ["problem solving"]]];
const QLA_MARKS = { AK: [2, 2, 3, 2, 3, 2, 3, 3], BM: [2, 1, 2, 1, 2, 2, 2, 1], CL: [1, 1, 1, 0, 1, 1, 1, 0], DP: [2, 1, 1, 0, 0, 1, 1, 0], EJ: [2, 2, 3, 2, 2, 2, 2, 2], Fizz: [1, 2, 2, 1, 1, 1, 0, 1], GH: [2, 2, 2, 1, 2, 2, 3, 2], HR: [2, 2, 3, 2, 3, 2, 3, 4] };

export function buildExample(todayIso) {
  let d = newData(); const pupilsDef = [["AK", "she"], ["BM", "he"], ["CL", "they"], ["DP", "he"], ["EJ", "she"], ["Fizz", "they"], ["GH", "he"], ["HR", "she"]];
  const cls = { id: "ex-class", name: "Year 8 Eng: persuasive letters (example)", year: "Year 8", subject: "English", pupils: pupilsDef.map(([tag, pro], i) => ({ id: `ex-p${i + 1}`, tag, pro })) };
  const pid = Object.fromEntries(cls.pupils.map((p) => [p.tag, p.id]));
  const rub = (tid, id) => ({ ...rubricFromTemplate(templateById(tid)), id });
  const rP = rub("t-persuasive", "ex-rub-p"), rN = rub("t-narrative", "ex-rub-n"), rR = rub("t-report", "ex-rub-r"); d.rubrics = [rP, rN, rR];
  d.classes = [cls];
  d.assignments = [
    { id: "ex-a-narr", classId: cls.id, rubricId: rN.id, title: "Narrative openings (example)", task: "Write the opening of a story that begins with a mystery.", date: dayShift(todayIso, -63) },
    { id: "ex-a-rep", classId: cls.id, rubricId: rR.id, title: "Report: an animal of your choice (example)", task: "Write a non-fiction report about an animal.", date: dayShift(todayIso, -35) },
    { id: "ex-a-pers", classId: cls.id, rubricId: rP.id, title: "Persuasive letter: the lunchtime library (example)", task: TASK, date: dayShift(todayIso, -3) },
  ];
  const mk = (aid, tag, levelsArr, rubric, text, marked) => ({ id: `${aid}:${pid[tag]}`, assignmentId: aid, pupilId: pid[tag], text: text ?? "", levels: Object.fromEntries(rubric.criteria.map((k, i) => [k.id, levelsArr?.[i]]).filter(([, v]) => v != null)), notes: [], flags: {}, fb: { well: "", improve: "", next: "", praise: "", src: {}, seeds: {}, used: [] }, marked, updated: new Date().toISOString() });
  for (const [aid, rubric, key] of [["ex-a-narr", rN, "narrative"], ["ex-a-rep", rR, "report"]]) for (const p of cls.pupils) d.records.push(mk(aid, p.tag, PROGRESS[key][p.tag], rubric, "", true));
  const used = new Set();
  for (const p of cls.pupils) {
    const marked = p.tag in MARKED; const rec = mk("ex-a-pers", p.tag, MARKED[p.tag], rP, LETTERS[p.tag], marked);
    // accept a few of the text prompts, ignore one, and add a margin note, so the example looks lived in
    const a = analyse(rec.text); let accepted = 0;
    if (marked) for (const f of a.flags) { if (["misspelling", "homophone", "comma-splice", "apostrophe", "lone-i", "capital-after-stop", "could-of"].includes(f.kind) && accepted < 6) { rec.flags[f.key] = "accepted"; rec.notes.push({ id: makeId(), kind: "fix", code: codeForFlag(f.kind, DEFAULT_CODES), text: f.note, start: f.start, end: f.end, quote: f.text }); accepted++; } else if (f.kind === "weak-word") rec.flags[f.key] = "ignored"; }
    if (p.tag === "AK") { const q = locate(rec.text, "Surely a room full of books"); if (q) rec.notes.push({ id: makeId(), kind: "strength", text: "A confident rhetorical question that makes the reader see the empty room.", ...q, quote: "Surely a room full of books" }); }
    if (p.tag === "EJ") { const q = locate(rec.text, "Of course, some people will say"); if (q) rec.notes.push({ id: makeId(), kind: "strength", text: "Good: you answer the objection before the reader raises it.", ...q, quote: "Of course, some people will say" }); }
    if (marked) { const kinds = {}; for (const f of a.flags) if (rec.flags[f.key] === "accepted") kinds[f.kind] = (kinds[f.kind] ?? 0) + 1; const fb = composeAll({ rubric: rP, levels: rec.levels, tone: "warm", voice: "older", person: "you", praise: true, subject: "English", pro: p.pro, key: rec.id, avoid: used, flagKinds: kinds }); for (const k of ["well", "improve", "next", "praise"]) rec.fb[k] = fb[k]; rec.fb.src = fb.src; rec.fb.used = fb.used; for (const u of fb.used) used.add(u); }
    d.records.push(rec);
  }
  d.assignments.push({ id: "ex-a-maths", classId: cls.id, rubricId: "", title: "Fractions, ratio and percentages check (example)", task: "A twenty-minute check with eight questions.", date: dayShift(todayIso, -10), qla: { questions: QLA_Q.map(([label, max, tags], i) => ({ id: `ex-q${i + 1}`, label, max, tags })) } });
  for (const p of cls.pupils) { const marks = Object.fromEntries(QLA_MARKS[p.tag].map((m, i) => [`ex-q${i + 1}`, m])); d.records.push({ ...mk("ex-a-maths", p.tag, null, rP, "", true), marks, fb: undefined, levels: {}, markedAt: new Date().toISOString() }); }
  d.records.forEach((r) => { r.tasks ??= []; r.marks ??= {}; r.markedAt ??= ""; r.secs ??= 0; r.fb ??= { well: "", improve: "", next: "", praise: "", src: {}, seeds: {}, used: [] }; });
  // lived-in extras so every newer feature has something to show: marking times, codes and tasks, targets, a reference set, a run, bank favourites
  const t0 = Date.parse(todayIso + "T09:00:00"); let k = 0;
  for (const r of d.records.filter((x) => x.assignmentId === "ex-a-pers" && x.marked)) { r.markedAt = new Date(t0 + k * 7 * 60000).toISOString(); r.secs = 330 + k * 40; k++;
    if (r.pupilId === pid.AK) { const q = locate(r.text, "Dear Mrs Okafor"); r.notes.push({ id: makeId(), kind: "strength", code: "✓", text: "Well done: this works", ...(q ?? {}), quote: q ? "Dear Mrs Okafor" : "" }); }
    r.tasks = makeTasks(r, rP, DEFAULT_CODES, 3).map((t) => ({ id: makeId(), text: t.text, done: false })); }
  d.runs = { "ex-a-pers": { started: new Date(t0).toISOString(), lastAt: new Date(t0 + 40 * 60000).toISOString(), secs: 1860, breaks: 0, on: false, order: cls.pupils.map((p) => p.id) } };
  const T = (tag, text, status, skill = "") => ({ id: `ex-t-${tag}-${text.length}`, classId: cls.id, pupilId: pid[tag], text, skill, created: dayShift(todayIso, -30), status, met: status === "met" ? dayShift(todayIso, -5) : "" });
  d.targets = [T("BM", "Start each paragraph with a clear topic sentence.", "open", "structure"), T("BM", "Check apostrophes in contractions before handing in.", "met"), T("CL", "Write at least three full sentences for every reason.", "open", "ideas"), T("EJ", "Use one connective that shows contrast in each piece.", "open")];
  const ref = parseMarksFile(JSON.stringify(makeMarksFile(d, "ex-a-pers", { title: "Year 8 persuasive: colleague's marks (example)" })), "colleague"); if (ref.ok) { let m = ref.mod; m = { ...m, id: "ex-mod-1" }; [[0, 0, 3], [0, 1, 3], [1, 0, 1], [1, 1, 3], [2, 0, 0]].forEach(([i, c, v]) => { m = setOwn(m, i, c, v); }); d = saveMod(d, m); }
  const nextBuiltIn = BANK.filter((b) => b.kind === "next").slice(0, 2).map((b) => b.id);
  d.bankMeta = { fav: nextBuiltIn, uses: { [nextBuiltIn[0]]: 6, [nextBuiltIn[1]]: 2, "ex-b1": 4 } };
  d.bank = [{ id: "ex-b1", kind: "next", skill: "argument", text: "Find a place where you state a reason and add 'which means that...' to show the reader why it matters.", fav: true, tags: ["example", "argument"], subject: "English", uses: 4, last: dayShift(todayIso, -2) },
    { id: "ex-b2", kind: "well", skill: "argument", text: "You answered the objection before the reader could raise it, which makes your case harder to argue with.", fav: false, tags: ["argument"], subject: "English", uses: 0, last: "" }];
  d.meta = { example: true }; d.settings = { ...d.settings, name: "" };
  return d;
}
export const exampleScores = (d, aid) => d.records.filter((r) => r.assignmentId === aid).map((r) => score(d.rubrics.find((x) => x.id === d.assignments.find((a) => a.id === aid).rubricId), r.levels).pct);
