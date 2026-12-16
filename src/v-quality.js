// Class-wide feedback consistency: are pupils at similar levels getting similar amounts and kinds of feedback?
import { ctx } from "./ctx.js";
import { assignmentById } from "./core.js";
import { consistency } from "./quality.js";
import { h, put, plural, eyebrow, notice, icon } from "./ui.js";
import { notFound } from "./v-classes.js";

export function viewConsistency(aid) {
  const d = ctx.data; const a = assignmentById(d, aid); if (!a) return notFound("That assignment is not here."); const c = consistency(d, a); if (!c) return notFound("This view needs a class and a rubric.");
  const box = h("div", { class: "view" });
  put(box, eyebrow("Feedback"), h("h1", { tabindex: "-1" }, "Is the feedback consistent?"), h("p", { class: "muted" }, a.title),
    h("p", { class: "lede" }, "Pupils at similar levels deserve similar amounts of feedback, aimed at their own weakest area. This view compares the marked pupils in thirds by score. It points to places to look; it cannot know what you said aloud."),
    !c.enough ? notice("soft", "Mark and write feedback for at least three pupils to see this comparison.") : [
      h("section", { "aria-labelledby": "cs-1" }, h("h2", { id: "cs-1" }, "Amount of feedback by level"), h("div", { class: "heatwrap", role: "region", "aria-label": "Feedback length by score group", tabindex: "0" }, h("table", { class: "heat prev" }, h("caption", { class: "sr" }, "Each score group, its range of scores, how many pupils and the typical number of feedback words."), h("thead", {}, h("tr", {}, h("th", { scope: "col" }, "Group"), h("th", { scope: "col" }, "Scores"), h("th", { scope: "col" }, "Pupils"), h("th", { scope: "col" }, "Typical words"))), h("tbody", {}, ...c.groups.map((g) => h("tr", {}, h("th", { scope: "row" }, g.label), h("td", {}, g.range), h("td", { class: "left" }, g.pupils.join(", ")), h("td", {}, String(g.medianWords)))))))),
      h("section", { "aria-labelledby": "cs-2" }, h("h2", { id: "cs-2" }, "Worth a second look"), c.findings.length ? h("ul", { class: "qfind" }, ...c.findings.map((f) => h("li", { class: "qf note" }, h("p", {}, f.message), h("div", { class: "actions small" }, ...f.pupils.slice(0, 4).map((t) => { const p = ctx.data.classes.find((x) => x.id === a.classId)?.pupils.find((x) => x.tag === t); return p ? h("a", { class: "btn small ghost", href: `#/mark/${aid}/${p.id}` }, icon("pen"), `Open ${t}`) : null; }))))) : h("p", { class: "ok" }, "Nothing stands out. Feedback looks even across levels, as far as these rules can tell.")),
      notice("soft", "Differences are not always wrong: you may have spoken to a pupil, or a pupil may need less. Longer is not better either. Use this to check that nobody was rushed.")],
    h("div", { class: "actions" }, h("a", { class: "btn ghost", href: `#/assignment/${aid}` }, "Back to the assignment")));
  return box;
}
