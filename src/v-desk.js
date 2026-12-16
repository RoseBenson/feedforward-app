// The desk: where marking is waiting, the progress rings, and an honest time-saved estimate.
import { ctx } from "./ctx.js";
import { h, icon, ring, plural, eyebrow, fmtDate } from "./ui.js";
import { progress, classById, timeSaved, fmtDuration, recordId, isMarked, SECONDS_PER_COMMENT } from "./core.js";
import { countUp } from "./motion.js";
import { loadExample } from "./v-settings.js";
import { tourSeen, markTour, startTour } from "./dialogs.js";

/** A quiet first-run card: take the one-minute tour, or dismiss it for good. */
function tourCard() {
  if (tourSeen()) return null; const card = h("section", { class: "card tourcard", "aria-labelledby": "tc-h" }, h("h2", { id: "tc-h" }, "New here?"), h("p", {}, "A one-minute tour shows marking, marks by question, marking runs, checks and sharing. You can skip it and replay it any time from About."),
    h("div", { class: "actions" }, h("button", { class: "btn", type: "button", onclick: () => startTour() }, "Take the tour"), h("button", { class: "btn ghost", type: "button", onclick: () => { markTour(); card.remove(); ctx.say("Tour skipped. You can replay it from About."); } }, "Skip")));
  return card;
}

const greeting = () => { const hr = new Date().getHours(); return hr < 5 ? "Burning the midnight oil" : hr < 12 ? "Good morning" : hr < 18 ? "Good afternoon" : "Good evening"; };

// the first pupil in an assignment who has not been marked yet (or the first pupil if all are done)
/** Where "mark" leads: the rubric marking view, or the marks grid when the assignment has no rubric. */
export const markHref = (a, p) => (a.rubricId ? `#/mark/${a.id}/${p.id}` : `#/qla/${a.id}`);
export const insightsHref = (a) => (a.rubricId ? `#/insights/${a.id}` : `#/qla/${a.id}/analysis`);
export function nextToMark(d, a) { const c = classById(d, a.classId); if (!c) return null; return c.pupils.find((p) => !isMarked(d.records.find((r) => r.id === recordId(a.id, p.id)))) ?? c.pupils[0] ?? null; }

export function viewDesk() {
  const d = ctx.data; const box = h("div", { class: "view" }); const name = d.settings.name ? `, ${d.settings.name}` : "";
  if (!d.classes.length) {
    box.append(eyebrow("Feedforward"), h("h1", { tabindex: "-1" }, `${greeting()}${name}.`), tourCard() ?? "", h("p", { class: "lede" }, "A marking and feedback assistant. It reads the writing for evidence, drafts feedback from a bank of original comments, and shows you what the whole class needs next. You decide every mark and edit every word."),
      h("section", { class: "card welcome", "aria-labelledby": "wl-h" }, h("h2", { id: "wl-h" }, "Begin"), h("p", {}, "Add a class (pupils by initials or nickname), set an assignment with a rubric, and start marking. Or step into a worked example to see it lived in."),
        h("div", { class: "actions" }, h("a", { class: "btn", href: "#/classes" }, icon("plus"), "Add a class"), h("button", { class: "btn ghost", type: "button", onclick: loadExample }, icon("spark"), "Explore an example"))),
      principles());
    return box;
  }
  const ts = timeSaved(d); const marked = d.records.filter((r) => r.marked).length;
  const stat = (n, label, id) => h("div", { class: "stat" }, h("span", { class: "stat-n", "data-count": n, id }, String(n)), h("span", { class: "stat-l" }, label));
  const list = d.assignments.slice().sort((a, b) => (a.date < b.date ? 1 : -1)).map((a) => { const p = progress(d, a); const c = classById(d, a.classId); const nxt = nextToMark(d, a); const done = p.total > 0 && p.done === p.total;
    return h("li", { class: "task" + (done ? " done" : "") }, ring(p.done, p.total, { size: 64 }), h("div", { class: "task-main" }, h("h3", {}, h("a", { href: `#/assignment/${a.id}` }, a.title)), h("p", { class: "muted small" }, `${c?.name ?? "Class removed"} · set ${fmtDate(a.date)}`),
      h("p", { class: "small" }, done ? "All marked. Time for the class insights." : p.total ? `${plural(p.total - p.done, "pupil")} still to mark.` : "No pupils in this class yet.")),
      h("div", { class: "actions" }, nxt && p.total ? h("a", { class: "btn small" + (done ? " ghost" : ""), href: markHref(a, nxt) }, icon("pen"), done ? "Review" : "Keep marking") : null, h("a", { class: "btn small ghost", href: insightsHref(a) }, icon("chart"), "Insights"))); });
  box.append(eyebrow("Your desk"), h("h1", { tabindex: "-1" }, `${greeting()}${name}.`), tourCard() ?? "",
    h("p", { class: "lede" }, "Here is where your marking stands. Nothing is marked for you: the text evidence and drafted comments are there to save you typing, and your judgement leads."),
    h("div", { class: "stats", role: "group", "aria-label": "Summary" }, stat(marked, marked === 1 ? "piece marked" : "pieces marked", "st-marked"), stat(d.classes.length, d.classes.length === 1 ? "class" : "classes", "st-classes"),
      h("div", { class: "stat wide" }, h("span", { class: "stat-n small", id: "st-time" }, ts.seconds ? fmtDuration(ts.seconds) : "None yet"), h("span", { class: "stat-l" }, "estimated time saved"), h("span", { class: "stat-n-note" }, `A rough guide: ${SECONDS_PER_COMMENT} seconds credited for each composed comment you kept (half if you edited it, nothing if you wrote it yourself).`))),
    h("section", { "aria-labelledby": "dk-h" }, h("div", { class: "sechead" }, h("h2", { id: "dk-h" }, "Assignments"), h("a", { class: "btn small ghost", href: "#/classes" }, "Manage classes")),
      d.assignments.length ? h("ul", { class: "tasks" }, ...list) : h("p", { class: "muted" }, "No assignments yet. Open a class and set the first one.")));
  queueMicrotask(() => { for (const el of box.querySelectorAll(".stat-n[data-count]")) countUp(el); });
  return box;
}
function principles() {
  return h("section", { class: "grid3", "aria-labelledby": "pr-h" }, h("h2", { id: "pr-h", class: "sr" }, "What Feedforward does"),
    ...[["Evidence, not verdicts", "Counts, readability, connectives and possible slips are shown as prompts to look at. You accept or ignore each one."], ["Feedback that points forward", "What went well, even better if, and one specific next step, drawn from a large bank of original comments."], ["Private by design", "Pupil work stays on this device. No accounts, no uploads, no tracking, and pupils are initials or nicknames."]]
      .map(([t, p]) => h("div", { class: "card flat" }, h("h3", {}, t), h("p", {}, p))));
}
