// About: what Feedforward is (and is not), how its suggestions are made, and plain-language privacy for schools.
import { h, eyebrow } from "./ui.js";
import { startTour } from "./dialogs.js";
import { BANK } from "./bank.js";
import { MISSPELLINGS } from "./wordlists.js";

export function viewAbout() {
  const sec = (id, title, ...kids) => h("section", { class: "card prose", "aria-labelledby": id }, h("h2", { id }, title), ...kids);
  return h("div", { class: "view formview" }, eyebrow("About"), h("h1", { tabindex: "-1" }, "About Feedforward"),
    h("p", { class: "lede" }, "The name comes from “feedforward”: feedback that tells a pupil what to do next. Feedforward is a marking and feedback assistant that saves a teacher typing, so more time goes into teaching."),
    sec("ab-1", "Teacher judgement leads", h("p", {}, "Nothing here grades work automatically. You choose every rubric level and every score. The text evidence and the drafted comments are there to support your professional judgement, not to replace it. Every comment can be edited, and nothing is shared with a pupil until you print or copy it."),
      h("p", {}, "The evidence panel shows counts and patterns (readability, connectives, sentence variety, vocabulary range) as indicators. Short texts give rough numbers, and a readability formula cannot tell you whether writing is good.")),
    sec("ab-2", "How the suggestions are made", h("p", {}, `Feedforward is not a generative AI and has no connection to one. There is no model and no API key. Everything is done by plain rules running in your browser: counting words and sentences, matching a bundled list of ${Object.keys(MISSPELLINGS).length} commonly misspelled words and look-alike words, simple punctuation patterns, and picking from a bank of ${BANK.length} comments written by hand and tagged by skill, level, age and subject.`),
      h("p", {}, "Those rules are simple, so they get things wrong. A “possible comma splice” may be fine, and a word that is not on the list will not be flagged even if it is misspelled. That is why every prompt is a suggestion for you to accept or ignore, and why you should read all composed feedback before anyone else sees it.")),
    sec("ab-f", "What it does",
      h("ul", {}, h("li", {}, "Marks against a rubric, with text evidence and drafted feedback you edit, plus margin notes and quick marking codes (sp, //, ^) with a printable key."),
        h("li", {}, "Marks by question for tests: a keyboard grid, then which questions and topics were hard, what to reteach, and printable analysis."),
        h("li", {}, "Adds a pile of work in one go, then a marking run with a queue, a pace estimate and a break prompt."),
        h("li", {}, "Checks feedback for specific wording, a clear next step, balance and tone, and checks a whole class for consistency."),
        h("li", {}, "Keeps pupil profiles with targets, recurring errors and skills over time, with printable summaries and a parent-conversation sheet."),
        h("li", {}, "Supports moderation: a seeded, spread-out sample, drift during a session, and comparing your marks with a reference set or a colleague's marks file."),
        h("li", {}, "Manages a bank of over four hundred original comments: favourites, tags, edit, merge and share packs as a file or a link."),
        h("li", {}, "Connects to the other apps: send a quick-check quiz to Rally, and import a rubric file made in Scaffold.")),
      h("div", { class: "actions" }, h("button", { class: "btn ghost", type: "button", onclick: () => startTour() }, "Replay the tour"))),
    sec("ab-l", "Honest limits",
      h("ul", {}, h("li", {}, "The spelling check is a bundled list of common mistakes, not a full spellchecker, and the grammar rules are simple. They will miss things and sometimes flag what is fine."),
        h("li", {}, "Readability, connectives and similar numbers are indicators, not judgements. Short texts give rough numbers."),
        h("li", {}, "Feedback checks are plain rules about wording. They cannot tell whether feedback is true, kind or right for that child."),
        h("li", {}, "Question analysis needs enough pupils: with fewer than six marked, the discrimination figure is not shown. Facility and discrimination describe the marks you typed in, nothing more."),
        h("li", {}, "Moderation tools point to where a second look may help. Agreeing with a reference is not the same as being right."),
        h("li", {}, "Quizzes sent to Rally contain only questions and answers you can read first. Feedforward never invents an answer."),
        h("li", {}, "Because the data lives in one browser on one device, back it up. Clearing the browser's data deletes it."))),
    sec("ab-3", "Data and privacy", h("p", {}, h("strong", {}, "Pupil work never leaves this device.")),
      h("ul", {}, h("li", {}, h("strong", {}, "What is stored: "), "classes, pupils (initials or nicknames only), assignments, rubrics, the pupil text you paste in, your marks (levels and marks per question), margin notes and codes, feedback, improvement tasks, targets, reference sets for moderation, marking-run timings, and your saved comments with their favourites and use counts. Your print options and theme are kept separately."),
        h("li", {}, h("strong", {}, "Where: "), "in this browser's local storage on this device. There is no server, no account and no database elsewhere."),
        h("li", {}, h("strong", {}, "What is sent: "), "nothing. The page makes no network requests for data, uses no analytics, no cookies for tracking and no third-party scripts, fonts or images. A strict content security policy enforces this in the browser."),
        h("li", {}, h("strong", {}, "Names: "), "please use initials or nicknames. Feedforward never needs a full name, and keeping them out means a lost device or a shared screen reveals nothing about a child."),
        h("li", {}, h("strong", {}, "Deleting: "), "remove a pupil, assignment or class on its page, or use “Clear everything” under You. Clearing the site's data in the browser also removes everything."),
        h("li", {}, h("strong", {}, "Backups: "), "a backup is a JSON file you download yourself. It contains pupil work, so store it as securely as any other school data. Restoring never deletes what is already there.")),
      h("p", {}, "For a school's data-protection review: because the data stays on the teacher's device and is never transmitted to the developer or any third party, there is no processor relationship for Feedforward to describe. The school remains the controller of anything its staff enter. Under UK GDPR, data minimisation is built in (initials, no profiling, nothing collected). The design follows the spirit of the Age Appropriate Design Code: no tracking, no profiling, nothing designed to be shared. This describes how the app is built; it is not legal advice or a certification, and your school's own policies still apply.")),
    sec("ab-4", "Keyboard and accessibility", h("p", {}, "Everything can be done with the keyboard. While marking, J and K move between pupils, number keys choose the rubric level, C composes feedback, and M finishes a pupil. Press ? anywhere to see the list, or Ctrl or Cmd + K to open the command palette. Themes include a high-contrast option, motion respects your device's reduced-motion setting, and printed sheets have their own layout.")),
    sec("ab-5", "Credits", h("p", {}, "All comments, rubric descriptors, word lists and the example class were written for Feedforward. The readability numbers use the standard Flesch-Kincaid formulas. Fonts are those already on your device.")));
}
