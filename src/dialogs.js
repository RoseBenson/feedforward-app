// The command palette (Ctrl or Cmd + K) and the first-run tour. Both are native modal dialogs, so focus is trapped and Escape closes them,
// and focus goes back to where it came from.
import { h, put } from "./ui.js";
import { ctx } from "./ctx.js";

/** Commands match when every typed word appears in the label or hint. Pure, so it can be tested. */
export function filterCommands(commands, query, max = 12) {
  const t = String(query ?? "").toLowerCase().split(/\s+/).filter(Boolean);
  return commands.filter((c) => t.every((w) => `${c.label} ${c.hint ?? ""}`.toLowerCase().includes(w))).slice(0, max);
}

export function openPalette(commands) {
  const prev = document.activeElement; let results = commands.slice(0, 12), at = 0;
  const list = h("ul", { id: "pal-list", class: "plain pal-list", role: "listbox", "aria-label": "Matching commands" }); const status = h("p", { class: "sr", role: "status" });
  const input = h("input", { id: "pal-in", type: "text", role: "combobox", "aria-expanded": "true", "aria-controls": "pal-list", "aria-autocomplete": "list", "aria-label": "Type to find a page or action", placeholder: "Type to find a page or action", autocomplete: "off", spellcheck: "false" });
  const dlg = h("dialog", { class: "dlg pal", "aria-label": "Command palette" });
  const choose = (c) => { dlg.close(); c.run(); };
  function paint() {
    put(list, ...results.map((c, i) => h("li", { id: `pal-${i}`, role: "option", class: i === at ? "on" : "", "aria-selected": String(i === at), onmousedown: (e) => { e.preventDefault(); choose(c); } }, h("span", {}, c.label), c.hint ? h("span", { class: "muted small" }, c.hint) : null)));
    input.setAttribute("aria-activedescendant", results.length ? `pal-${at}` : ""); status.textContent = results.length ? `${results.length} ${results.length === 1 ? "match" : "matches"}` : "No matches"; list.children[at]?.scrollIntoView?.({ block: "nearest" });
  }
  input.addEventListener("input", () => { results = filterCommands(commands, input.value); at = 0; paint(); });
  input.addEventListener("keydown", (e) => { if (e.key === "ArrowDown") { e.preventDefault(); at = Math.min(results.length - 1, at + 1); paint(); } else if (e.key === "ArrowUp") { e.preventDefault(); at = Math.max(0, at - 1); paint(); } else if (e.key === "Enter") { e.preventDefault(); if (results[at]) choose(results[at]); } });
  put(dlg, h("h2", { class: "sr" }, "Command palette"), input, status, list, h("p", { class: "muted small" }, "Up and down to choose, Enter to go, Escape to close."));
  dlg.addEventListener("close", () => { dlg.remove(); prev?.focus?.(); }); paint(); document.body.append(dlg); dlg.showModal(); input.focus();
}

export const TOUR = [
  ["Welcome to Feedforward", "A calm place to mark writing and give feedback that tells pupils what to do next. It uses plain rules, not generative AI, and everything stays on this device. This tour takes about a minute and you can skip it."],
  ["Marking, your way", "Paste a pupil's writing, choose a level for each criterion, and Feedforward drafts feedback from the comment bank. You decide every level and every word. Use margin codes such as sp and // for speed, then make improvement tasks."],
  ["Marks by question", "For a test with no rubric, set up its questions and type marks into the grid. See which questions and topics the class found hard, and what to reteach."],
  ["Mark a whole set", "Add a pile of work in one go, then use the marking run: a queue, a pace estimate and a gentle break prompt. The timer counts only while you are active, and nothing leaves this device."],
  ["Check and calibrate", "Check a piece of feedback for specific wording and a clear next step. Look across the class for consistency, pick a spread-out sample to moderate, and compare your marking with a colleague's marks file."],
  ["Pupils, targets and sharing", "Each pupil has a profile with targets and recurring errors, and printable summaries. Send a quick quiz to Rally, import a rubric from Scaffold, and print with dyslexia-friendly options. Press ? for shortcuts, or Ctrl or Cmd + K to jump anywhere."],
];
export const TOUR_KEY = "feedforward.tour";
export const tourSeen = () => { try { return !!localStorage.getItem(TOUR_KEY); } catch { return true; } };
export const markTour = () => { try { localStorage.setItem(TOUR_KEY, "done"); } catch { /* ignore */ } };
export function startTour() {
  const prev = document.activeElement; let i = 0; const dlg = h("dialog", { class: "dlg", "aria-labelledby": "tour-h" }); const body = h("div", {});
  const finish = () => { markTour(); dlg.close(); };
  function paint() {
    const [t, p] = TOUR[i]; put(body, h("p", { class: "eyebrow" }, `Step ${i + 1} of ${TOUR.length}`), h("h2", { id: "tour-h", tabindex: "-1" }, t), h("p", {}, p),
      h("div", { class: "actions" }, i > 0 ? h("button", { class: "btn ghost", type: "button", onclick: () => { i--; paint(); } }, "Back") : null, i < TOUR.length - 1 ? h("button", { class: "btn", type: "button", id: "tour-next", onclick: () => { i++; paint(); document.getElementById("tour-h")?.focus(); } }, "Next") : h("button", { class: "btn", type: "button", id: "tour-next", onclick: finish }, "Finish"),
        i < TOUR.length - 1 ? h("button", { class: "btn ghost", type: "button", onclick: finish }, "Skip the tour") : null));
    ctx.say(`Tour step ${i + 1} of ${TOUR.length}: ${t}.`);
  }
  put(dlg, body); dlg.addEventListener("close", () => { markTour(); dlg.remove(); prev?.focus?.(); ctx.refresh?.(); }); paint(); document.body.append(dlg); dlg.showModal(); document.getElementById("tour-h")?.focus();
}
