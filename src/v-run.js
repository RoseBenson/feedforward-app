// Marking run: the queue for one class set, with progress, time per pupil (kept on this device only) and a pace estimate.
import { ctx } from "./ctx.js";
import { assignmentById, classById, progress } from "./core.js";
import { startRun, stopRun, queue, pace, runFor, fmtClock, fmtMins } from "./run.js";
import { h, icon, ring, put, plural, eyebrow, notice } from "./ui.js";
import { notFound } from "./v-classes.js";

export function viewRun(aid) {
  const d = ctx.data; const a = assignmentById(d, aid); const c = a && classById(d, a.classId); if (!a || !c) return notFound("That assignment is not here.");
  if (!a.rubricId) return notFound("A marking run follows the rubric marking view. This assignment uses marks per question, which has its own keyboard grid.");
  const box = h("div", { class: "view runview" }); const run = runFor(d, aid); const q = queue(d, a); const pc = pace(d, a); const p = progress(d, a); const next = q.find((x) => x.state === "next");
  const total = q.reduce((s, x) => s + x.secs, 0);
  const begin = () => { ctx.commit(startRun(ctx.data, aid)); const n = queue(ctx.data, a).find((x) => x.state === "next"); ctx.say(run ? "Run resumed." : "Run started."); ctx.go(n ? `#/mark/${aid}/${n.pupil.id}` : `#/assignment/${aid}`); };
  put(box, eyebrow(c.name), h("h1", { tabindex: "-1" }, "Marking run"), h("p", { class: "muted" }, a.title),
    h("div", { class: "overview" }, ring(p.done, p.total, { size: 104 }), h("div", {}, h("p", { class: "big" }, p.done === p.total && p.total ? "Every pupil is marked." : `${p.done} of ${plural(p.total, "pupil")} marked`), h("p", { class: "muted" }, pc.text), total ? h("p", { class: "muted small" }, `Time recorded so far: ${fmtMins(total)}. Times stay on this device and are only used for your own pace estimate.`) : null,
      h("div", { class: "actions" }, next && p.total ? h("button", { class: "btn", type: "button", onclick: begin }, icon("pen"), run?.started ? `Resume with ${next.pupil.tag}` : `Start with ${next.pupil.tag}`) : null,
        run?.on ? h("button", { class: "btn ghost", type: "button", onclick: () => { ctx.commit(stopRun(ctx.data, aid)); ctx.say("Run ended."); ctx.refresh(); } }, "End the run") : null, h("a", { class: "btn ghost", href: `#/intake/${aid}` }, icon("file"), "Add work in bulk"), h("a", { class: "btn ghost", href: `#/assignment/${aid}` }, "Back to the assignment")))),
    h("section", { "aria-labelledby": "rq-h" }, h("h2", { id: "rq-h" }, "The queue"), h("ol", { class: "runq" }, ...q.map((x, i) => h("li", { class: "runrow " + x.state }, h("span", { class: "runn", "aria-hidden": "true" }, String(i + 1)), h("span", { class: "tag" }, x.pupil.tag),
      h("span", { class: "chip " + (x.state === "done" ? "ok" : "") }, x.state === "done" ? icon("check") : null, x.state === "done" ? "Marked" : x.state === "next" ? "Up next" : "To mark"), h("span", { class: "muted small" }, x.secs ? fmtClock(x.secs) : x.hasText ? "Has work" : "No work yet"),
      h("a", { class: "btn small ghost", href: `#/mark/${aid}/${x.pupil.id}`, "aria-label": `${x.state === "done" ? "Review" : "Mark"} ${x.pupil.tag}` }, icon("pen"), x.state === "done" ? "Review" : "Mark"))))),
    notice("soft", "A run gives you a queue and a clock, nothing more. The pace estimate is a plain average of your own recorded times. It is there to help you plan your evening, not to judge you, and it never leaves this device. If a break is due, you will be asked once, kindly."));
  return box;
}
