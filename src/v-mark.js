// The marking view: the pupil's text on the left (with highlights and margin notes), rubric, feedback, evidence and prompts on the right.
// Keyboard-first: J/K move between pupils, 1-9 choose the level for the highlighted criterion, C composes feedback, M finishes.
import { ctx } from "./ctx.js";
import { makeId, assignmentById, classById, rubricById, getRecord, putRecord, recordId, isMarked, TONES, VOICES, PERSONS, KINDS, LIMITS, progress } from "./core.js";
import { score, SKILLS } from "./rubrics.js";
import { analyse, KIND_INFO, locate, liveFlags } from "./analysis.js";
import { composeSection, SECTIONS } from "./compose.js";
import { CONNECTIVE_LABEL } from "./wordlists.js";
import { h, svg, icon, put, plural, field, copyText } from "./ui.js";
import { openBankPicker } from "./v-bank.js";
import { recordUse } from "./bankmgr.js";
import { notFound } from "./v-classes.js";
import { reduced, ticks } from "./motion.js";
import { activeCodes, codeNote, codeForFlag, makeTasks } from "./codes.js";
import { checkFeedback, applyFix, undoFix } from "./quality.js";
import { runFor, nextInRun, pace, fmtClock, breakDue, BREAK_MESSAGE } from "./run.js";

const QUICK_NOTES = ["Good point!", "Can you say more?", "What evidence supports this?", "Check this spelling.", "Say why this matters.", "Lovely word choice.", "Be more precise here.", "How does this link to the question?"];
const CATS = ["All", "Spelling", "Punctuation", "Grammar", "Style", "Vocabulary"];
const SECTION_LABEL = { well: "What went well", improve: "Even better if", next: "Next step", praise: "Praise (optional)" };

export function viewMark(aid, pid) {
  const d0 = ctx.data; const a = assignmentById(d0, aid); const cls = a && classById(d0, a.classId); const rb = a && rubricById(d0, a.rubricId); const pupil = cls?.pupils.find((p) => p.id === pid);
  if (!a || !cls || !pupil) return notFound("That pupil or assignment is not here.");
  if (!rb) return notFound("This assignment has no rubric. Edit the assignment and choose one.");
  const S = { rec: structuredClone(getRecord(d0, aid, pid)), mode: "review", panel: "rubric", crit: 0, sel: null, cat: "All", showIgnored: false, fresh: null, an: null, opts: { ...ctx.data.settings } };
  S.an = analyse(S.rec.text); if (!S.rec.text.trim()) S.mode = "edit";
  const box = h("div", { class: "view markview" });
  const pupils = cls.pupils; const idx = pupils.findIndex((p) => p.id === pid);
  let timer = null;

  // ---- saving ----------------------------------------------------------------------------------------------------------------
  const persist = () => { clearTimeout(timer); timer = null; S.secsDirty = false; ctx.commit(putRecord(ctx.data, S.rec)); };
  const later = () => { clearTimeout(timer); timer = setTimeout(persist, 450); };
  const flush = () => { if (timer || S.secsDirty) persist(); };
  const go = (p) => { flush(); ctx.go(`#/mark/${aid}/${p.id}`); };
  const step = (n) => { const p = pupils[(idx + n + pupils.length) % pupils.length]; if (p && p.id !== pid) go(p); };
  const reanalyse = () => { S.an = analyse(S.rec.text); relocate(); };
  function relocate() { // keep margin notes attached to their words after the text is edited
    S.rec.notes = S.rec.notes.map((n) => { if (!n.quote) return n; if (S.rec.text.slice(n.start, n.end) === n.quote) return n; const f = locate(S.rec.text, n.quote); return f ? { ...n, ...f } : { ...n, start: 0, end: 0, quote: "" }; });
  }
  const flagState = (f) => S.rec.flags[f.key];

  // ---- marking run: a gentle bar with the timer, pace and break prompt, shown only while a run is on ----
  const runOn = () => !!runFor(ctx.data, aid)?.on;
  const runbar = h("div", { class: "runbar noprint", role: "group", "aria-label": "Marking run" }); let paused = false, since = 0, lastActive = Date.now(), breakShown = false;
  function paintRun() {
    if (!runOn()) { put(runbar); runbar.hidden = true; return; } runbar.hidden = false; const pc = pace(ctx.data, a); const done = pc.done + (S.rec.marked ? 0 : 0);
    put(runbar, h("p", { class: "runline" }, h("strong", {}, `Run: ${pc.done} of ${pc.total} marked`), h("span", { class: "runtime", id: "run-clock" }, `This pupil ${fmtClock(S.rec.secs ?? 0)}${paused ? " (paused)" : ""}`), h("span", { class: "muted small" }, pc.avg ? pc.text : "Pace appears after two pupils.")),
      h("progress", { max: Math.max(1, pc.total), value: pc.done, "aria-label": "Marked so far", class: "runprog" }),
      h("div", { class: "actions small" }, h("button", { class: "btn small ghost", type: "button", "aria-pressed": String(paused), onclick: () => { paused = !paused; paintRun(); say(paused ? "Timer paused." : "Timer running."); } }, paused ? "Resume the timer" : "Pause the timer"), h("a", { class: "btn small ghost", href: `#/run/${aid}`, onclick: () => flush() }, "Queue")),
      breakShown ? h("div", { class: "notice soft", role: "status" }, h("p", {}, BREAK_MESSAGE(ctx.data.runs?.[aid]?.secs || since)), h("div", { class: "actions small" }, h("button", { class: "btn small", type: "button", onclick: () => { paused = true; breakShown = false; since = 0; paintRun(); say("Timer paused for your break."); } }, "Take a break (pause the timer)"), h("button", { class: "btn small ghost", type: "button", onclick: () => { breakShown = false; since = 0; paintRun(); } }, "Keep going"))) : null);
  }
  if (runOn()) {
    const act = () => { lastActive = Date.now(); if (paused && false) paused = false; }; for (const ev of ["keydown", "pointerdown", "input"]) box.addEventListener(ev, act, true);
    const tick = setInterval(() => { if (!box.isConnected) { clearInterval(tick); flush(); return; } if (document.hidden || paused || Date.now() - lastActive > 90000) return; S.rec.secs = (S.rec.secs ?? 0) + 1; since++; S.secsDirty = true; const clock = document.getElementById("run-clock"); if (clock) clock.textContent = `This pupil ${fmtClock(S.rec.secs)}`; if (S.rec.secs % 20 === 0) persist(); if (!breakShown && breakDue(since, ctx.data.settings.breakMins)) { breakShown = true; paintRun(); say("It may be time for a short break."); } }, 1000);
  }

  // ---- header -------------------------------------------------------------------------------------------------------------------
  const head = h("header", { class: "markhead" }); const statusLive = h("p", { class: "sr", role: "status" });
  function paintHead() {
    const sc = score(rb, S.rec.levels); const prog = progress(ctx.data, a);
    put(head, h("p", { class: "crumb" }, h("a", { href: `#/assignment/${aid}` }, a.title), " · ", cls.name), h("div", { class: "markline" }, h("h1", { tabindex: "-1" }, h("span", { class: "sr" }, "Marking "), h("span", { class: "tag big" }, pupil.tag)),
      h("div", { class: "pupilnav" }, h("button", { class: "iconbtn", type: "button", onclick: () => step(-1), "aria-label": "Previous pupil (K)", title: "Previous pupil (K)" }, icon("left")),
        h("select", { "aria-label": "Choose pupil", onchange: (e) => { const p = pupils.find((x) => x.id === e.target.value); if (p) go(p); } }, ...pupils.map((p) => h("option", { value: p.id, selected: p.id === pid }, `${p.tag}${isMarked(ctx.data.records.find((r) => r.id === recordId(aid, p.id))) ? " ✓" : ""}`))),
        h("button", { class: "iconbtn", type: "button", onclick: () => step(1), "aria-label": "Next pupil (J)", title: "Next pupil (J)" }, icon("right"))),
      h("span", { class: "scorechip", "aria-label": "Current score" }, sc.pct != null ? `${Math.round(sc.pct)}%${sc.band ? " · " + sc.band : ""}` : "Not scored", sc.marked && !sc.complete ? h("small", {}, ` (${sc.marked}/${sc.total} criteria)`) : null),
      h("button", { class: "btn" + (S.rec.marked ? " ghost" : ""), type: "button", "aria-pressed": String(S.rec.marked), onclick: toggleMarked }, icon("check"), S.rec.marked ? "Marked: reopen" : "Finish this pupil")),
      h("p", { class: "muted small" }, `${prog.done} of ${prog.total} marked in this class.`), statusLive);
  }
  function toggleMarked() {
    S.rec.marked = !S.rec.marked; persist(); paintHead(); say(S.rec.marked ? `${pupil.tag} marked as finished.` : `${pupil.tag} reopened.`);
    if (!S.rec.marked) head.querySelector(".markline > .btn")?.focus();
    if (S.rec.marked) { const p2 = progress(ctx.data, a); if (p2.done === p2.total) { ticks(head); say("Every pupil in this class is marked."); setTimeout(() => ctx.go(runOn() ? `#/run/${aid}` : `#/assignment/${aid}`), reduced() ? 400 : 1300); return; } const nxt = runOn() ? nextInRun(ctx.data, a, pid) : pupils.slice(idx + 1).concat(pupils.slice(0, idx)).find((p) => !isMarked(ctx.data.records.find((r) => r.id === recordId(aid, p.id)))); if (nxt) go(nxt); }
  }
  const say = (m) => ctx.say(m);

  // ---- the pupil's text -------------------------------------------------------------------------------------------------------
  const textPane = h("section", { class: "pane textpane", "aria-labelledby": "tp-h" }); const paperHost = h("div", {}); const noteForm = h("div", { class: "noteform" });
  function marksFor() {
    const out = []; const text = S.rec.text;
    for (const f of S.an.flags) { const st = flagState(f); if (st === "ignored" && !S.showIgnored) continue; out.push({ start: f.start, end: f.end, cls: (KIND_INFO[f.kind]?.style ?? "u-style") + (st === "accepted" ? " accepted" : st === "ignored" ? " ignored" : ""), title: `${KIND_INFO[f.kind]?.label}: ${f.msg}`, flag: f.key }); }
    S.rec.notes.forEach((n, i) => { if (n.end > n.start && n.end <= text.length) out.push({ start: n.start, end: n.end, cls: "nt-" + n.kind, title: `Margin note ${i + 1}: ${n.text}`, note: n.id }); });
    return out;
  }
  function paintPaper() {
    const text = S.rec.text;
    if (S.mode === "edit") {
      const ta = h("textarea", { id: "pw-text", class: "pw-text", rows: 16, maxlength: LIMITS.text, spellcheck: "true", lang: "en-GB", "aria-label": `${pupil.tag}'s writing`, placeholder: "Paste or type the pupil's writing here. It stays on this device.", value: text,
        oninput: (e) => { S.rec.text = e.target.value; clearTimeout(S.at); S.at = setTimeout(() => { reanalyse(); paintCount(); paintPanel(); }, 350); later(); paintCount(); } });
      put(paperHost, ta, h("p", { class: "muted small", id: "pw-count" })); paintCount(); return;
    }
    if (!text.trim()) { put(paperHost, h("p", { class: "muted" }, "There is no text yet. Choose Edit text to paste or type the pupil's writing, or mark from the rubric alone.")); return; }
    const marks = marksFor(); const lines = text.split("\n"); let off = 0; const notesByLine = new Map(); const numbering = new Map(S.rec.notes.map((n, i) => [n.id, i + 1]));
    const paras = lines.map((line, li) => {
      const start = off, end = off + line.length; off = end + 1;
      const bounds = new Set([start, end]); for (const m of marks) { if (m.end > start && m.start < end) { bounds.add(Math.max(start, m.start)); bounds.add(Math.min(end, m.end)); } }
      const pts = [...bounds].sort((x, y) => x - y); const segs = [];
      for (let i = 0; i < pts.length - 1; i++) { const s = pts[i], e = pts[i + 1]; if (e <= s) continue; const cover = marks.filter((m) => m.start < e && m.end > s); const label = cover.length ? cover.map((m) => m.title).join(" | ") : null;
        const noteHere = cover.find((m) => m.note && m.end === e); const el = h(cover.length ? "span" : "span", { class: cover.length ? "tx " + cover.map((m) => m.cls).join(" ") : false, "data-start": s, title: label, "data-flag": cover.find((m) => m.flag)?.flag, "data-note": cover.find((m) => m.note)?.note }, text.slice(s, e));
        segs.push(el); if (noteHere) segs.push(h("sup", { class: "nref", "aria-label": `margin note ${numbering.get(noteHere.note)}` }, String(numbering.get(noteHere.note)))); }
      if (!segs.length) segs.push(h("br"));
      return { li, start, end, el: h("p", { class: "para" + (line.trim() ? "" : " blank") }, ...segs) };
    });
    const lastPara = paras.findLast((p) => p.el.textContent.trim()) ?? paras[0];
    for (const n of S.rec.notes) { const target = n.end > 0 ? (paras.find((p) => n.end > p.start && n.end <= p.end + 1) ?? lastPara) : paras.find((p) => p.el.textContent.trim()) ?? paras[0]; (notesByLine.get(target.li) ?? notesByLine.set(target.li, []).get(target.li)).push(n); }
    put(paperHost, h("div", { class: "paper", id: "paper", tabindex: "0", role: "region", "aria-label": `${pupil.tag}'s writing with highlights and margin notes. Select words to attach a margin note.` },
      ...paras.map((p) => h("div", { class: "row" }, p.el, h("div", { class: "margin" }, ...(notesByLine.get(p.li) ?? []).map((n) => marginNote(n, numbering.get(n.id))))))));
    S.fresh = null;
  }
  function marginNote(n, num) {
    const fresh = S.fresh === n.id && !reduced();
    return h("div", { class: `mnote ${n.kind}${fresh ? " fresh" : ""}` }, h("span", { class: "mn-num" }, `${num}`), h("span", { class: "mn-text" }, n.code ? h("b", { class: "mcode", title: n.text }, n.code) : null, n.code ? " " : "", n.text, n.quote ? h("span", { class: "sr" }, ` (about: ${n.quote})`) : null),
      svg("svg", { class: "pen", viewBox: "0 0 100 6", preserveAspectRatio: "none", "aria-hidden": "true", focusable: "false" }, svg("path", { d: "M1 4C15 1 30 5 50 3s35 1 49 0", fill: "none", "stroke-width": 2, "stroke-linecap": "round", pathLength: 1 })),
      h("button", { class: "iconbtn tiny", type: "button", "aria-label": `Remove margin note ${num}`, onclick: () => removeNote(n.id) }, icon("x")));
  }
  function removeNote(id) { const n = S.rec.notes.find((x) => x.id === id); S.rec.notes = S.rec.notes.filter((x) => x.id !== id); if (n?.fk && S.rec.flags[n.fk] === "accepted") delete S.rec.flags[n.fk]; persist(); paintPaper(); paintPanel(); say("Margin note removed."); }
  const paintCount = () => { const c = document.getElementById("pw-count"); if (c) c.textContent = `${plural(S.an.stats.words, "word")} · ${S.rec.text.length} of ${LIMITS.text} characters`; };
  function paintTextHead() {
    const modeBtn = (m, label) => h("button", { class: "segbtn", type: "button", "aria-pressed": String(S.mode === m), onclick: () => setMode(m) }, label);
    put(textPane.querySelector(".pane-head"), h("h2", { id: "tp-h" }, "Pupil's work"), h("div", { class: "seg", role: "group", "aria-label": "Text view" }, modeBtn("review", "Review"), modeBtn("edit", "Edit text")));
  }
  function setMode(m) { S.mode = m; if (m === "review") { reanalyse(); persist(); } paintTextHead(); paintPaper(); paintNoteForm(); paintPanel(); if (m === "edit") document.getElementById("pw-text")?.focus(); else document.getElementById("paper")?.focus(); say(m === "edit" ? "Editing the text." : "Reviewing the text."); }

  // selecting words in the text offers to attach a margin note to them
  function readSelection() {
    const sel = getSelection(); const paper = document.getElementById("paper"); if (!paper || !sel || sel.isCollapsed || !sel.rangeCount) return; const r = sel.getRangeAt(0); if (!paper.contains(r.startContainer) || !paper.contains(r.endContainer)) return;
    const pos = (node, o) => { const el = node.nodeType === 3 ? node.parentElement.closest("[data-start]") : node.closest?.("[data-start]"); if (!el) return null; return Number(el.dataset.start) + (node.nodeType === 3 ? o : 0); };
    const a1 = pos(r.startContainer, r.startOffset), b1 = pos(r.endContainer, r.endOffset); if (a1 == null || b1 == null || b1 <= a1) return;
    S.sel = { start: a1, end: Math.min(b1, a1 + 300) }; const q = document.getElementById("mn-quote"); if (q) { q.value = S.rec.text.slice(S.sel.start, S.sel.end).replace(/\s+/g, " "); }
  }
  const onSel = () => { if (S.mode === "review") readSelection(); }; document.addEventListener("selectionchange", onSel);
  const stopSel = () => { if (!box.isConnected) document.removeEventListener("selectionchange", onSel); }; addEventListener("hashchange", stopSel, { once: true });

  function paintNoteForm() {
    if (S.mode === "edit") { put(noteForm); return; }
    let kind = "note"; const quote = h("input", { id: "mn-quote", type: "text", maxlength: 200, "aria-describedby": "mn-qh", autocomplete: "off" }); const msg = h("textarea", { id: "mn-text", rows: 2, maxlength: 400, "aria-label": "Margin note text" });
    const add = (viaCode) => { const text = viaCode ? viaCode.meaning : msg.value.trim(); if (!text) { msg.focus(); say("Write the note first."); return; } let loc = null; const q = quote.value.trim(); if (S.sel && S.rec.text.slice(S.sel.start, S.sel.end).replace(/\s+/g, " ") === q) loc = S.sel; else if (q) { loc = locate(S.rec.text, q); if (!loc) { say("Those words were not found in the text, so the note was added without a place."); } }
      const n = { id: makeId(), kind: viaCode ? viaCode.kind : kind, code: viaCode ? viaCode.code : "", text: text.slice(0, 400), start: loc?.start ?? 0, end: loc?.end ?? 0, quote: loc ? S.rec.text.slice(loc.start, loc.end).slice(0, 200) : "", fk: "" }; S.rec.notes = [...S.rec.notes, n]; S.fresh = n.id; S.sel = null; persist(); paintPaper(); paintNoteForm(); paintPanel(); say(viaCode ? `Margin code ${viaCode.code} added.` : "Margin note added."); document.getElementById("mn-text")?.focus(); };
    const kinds = [["strength", "Strength"], ["fix", "Fix"], ["note", "Note"]];
    put(noteForm, h("h3", {}, "Add a margin note"), h("p", { class: "hint", id: "mn-qh" }, "Select words in the text, or type the words the note is about. Leave it empty for a general note."),
      h("div", { class: "row2" }, h("div", { class: "field" }, h("label", { for: "mn-quote" }, "Words it refers to"), quote), h("div", { class: "field" }, h("label", { for: "mn-kind" }, "Type"), h("select", { id: "mn-kind", onchange: (e) => { kind = e.target.value; } }, ...kinds.map(([v, l]) => h("option", { value: v, selected: v === "note" }, l))))),
      h("div", { class: "field" }, h("label", { for: "mn-text" }, "Note"), msg), h("div", { class: "chips", role: "group", "aria-label": "Quick notes" }, ...QUICK_NOTES.map((t) => h("button", { class: "chipbtn2", type: "button", onclick: () => { msg.value = t; msg.focus(); } }, t))),
      h("button", { class: "btn small", type: "button", onclick: () => add() }, icon("pen"), "Add margin note"),
      h("div", { class: "codebox" }, h("label", { class: "checkrow" }, h("input", { type: "checkbox", id: "mn-codemode", checked: !!S.codeMode, onchange: (e) => { S.codeMode = e.target.checked; paintNoteForm(); document.getElementById("mn-codemode")?.focus(); } }), h("span", {}, "Margin-code mode: tap a code to add it at once")),
        S.codeMode ? h("div", { class: "chips", role: "group", "aria-label": "Marking codes" }, ...activeCodes(ctx.data.settings).map((c) => h("button", { class: "chipbtn2 codebtn", type: "button", title: c.meaning, "aria-label": `${c.code}: ${c.meaning}`, onclick: () => add(c) }, c.code))) : null,
        h("a", { class: "small", href: "#/codes" }, "Set up codes and print the key")));
  }

  // ---- right-hand panels ------------------------------------------------------------------------------------------------------------
  const tabs = h("div", { class: "seg tabs", role: "group", "aria-label": "Marking panels" }); const panel = h("div", { class: "panel" });
  const live = () => liveFlags(S.an.flags, S.rec.flags);
  function paintTabs() {
    const pend = live().filter((f) => S.rec.flags[f.key] !== "accepted").length;
    put(tabs, ...[["rubric", "Rubric"], ["feedback", "Feedback"], ["evidence", "Evidence"], ["prompts", `Prompts${pend ? ` (${pend})` : ""}`]].map(([k, l]) => h("button", { class: "segbtn", type: "button", "aria-pressed": String(S.panel === k), onclick: () => setPanel(k) }, l)));
  }
  function setPanel(k) { S.panel = k; paintTabs(); paintPanel(); }
  function paintPanel() { paintTabs(); ({ rubric: panelRubric, feedback: panelFeedback, evidence: panelEvidence, prompts: panelPrompts })[S.panel](); }

  // rubric: radio groups so arrow keys work natively; number keys set the highlighted criterion
  let summary, descs = [];
  function panelRubric() {
    descs = []; summary = h("p", { class: "summary", role: "status" });
    const groups = rb.criteria.map((k, i) => {
      const desc = h("p", { class: "descriptor" }); descs.push(desc); const cur = S.rec.levels[k.id];
      const g = h("fieldset", { class: "crit" + (i === S.crit ? " active" : ""), "data-i": i, onfocusin: () => setCrit(i, false) }, h("legend", {}, k.name, h("span", { class: "muted small" }, ` · weight ${k.weight}`)),
        h("div", { class: "levels" }, ...rb.levels.map((lv, li) => h("label", { class: "lvl" }, h("input", { type: "radio", name: "crit-" + k.id, value: li, checked: cur === li, onchange: () => setLevel(i, li, false) }), h("span", {}, h("b", {}, String(li + 1)), ` ${lv}`)))),
        desc, h("p", { class: "skilltag small muted" }, SKILLS[k.skill] ?? ""));
      showDesc(i); return g;
    });
    put(panel, h("h3", { class: "sr" }, "Rubric"), h("p", { class: "muted small" }, "Choose a level for each criterion. Press 1 to " + rb.levels.length + " to set the highlighted one; [ and ] move between criteria."), ...groups, summary); paintSummary();
  }
  function showDesc(i) { const k = rb.criteria[i]; const lv = S.rec.levels[k.id]; const el = descs[i]; if (!el) return; el.textContent = lv != null ? `${rb.levels[lv]}: ${k.desc[lv] || "(no descriptor written)"}` : "Not yet chosen."; el.classList.toggle("empty", lv == null); }
  function paintSummary() { if (!summary) return; const sc = score(rb, S.rec.levels); summary.textContent = sc.pct == null ? "Choose a level for at least one criterion to see a score." : `${Math.round(sc.pct)}%${sc.band ? ` · ${sc.band}` : ""}${rb.kind === "marks" ? ` · ${sc.marks} of ${sc.max} marks` : ""} · ${sc.marked} of ${sc.total} criteria chosen`; }
  function setCrit(i, focus = true) { S.crit = Math.max(0, Math.min(rb.criteria.length - 1, i)); for (const f of panel.querySelectorAll(".crit")) f.classList.toggle("active", Number(f.dataset.i) === S.crit); if (focus) panel.querySelector(`.crit[data-i="${S.crit}"] input:checked, .crit[data-i="${S.crit}"] input`)?.focus(); }
  function setLevel(i, li, advance) {
    const k = rb.criteria[i]; if (li == null) delete S.rec.levels[k.id]; else S.rec.levels[k.id] = li; persist(); showDesc(i); paintSummary(); paintHead();
    const inp = panel.querySelectorAll(`.crit[data-i="${i}"] input`); inp.forEach((x, n) => { x.checked = n === li; });
    say(li == null ? `${k.name} cleared.` : `${k.name}: ${rb.levels[li]}.`);
    if (advance && i < rb.criteria.length - 1) setCrit(i + 1, false); else if (advance) setCrit(i, false);
  }

  // feedback
  function composeOpts(section) {
    const kinds = {}; for (const f of S.an.flags) if (S.rec.flags[f.key] === "accepted") kinds[f.kind] = (kinds[f.kind] ?? 0) + 1; const avoid = new Set(); for (const r of ctx.data.records) if (r.assignmentId === aid && r.id !== S.rec.id) for (const u of r.fb?.used ?? []) avoid.add(u);
    return { rubric: rb, levels: S.rec.levels, tone: S.opts.tone, voice: S.opts.voice, person: S.opts.person, praise: S.opts.praise, pro: pupil.pro, key: S.rec.id, seeds: S.rec.fb.seeds, avoid, personal: ctx.data.bank, flagKinds: kinds, subject: rb.subject, favs: new Set(ctx.data.bankMeta?.fav ?? []) };
  }
  function compose(sections, reroll) {
    if (!Object.keys(S.rec.levels).length) { say("Choose at least one rubric level first, so the comments fit."); return false; }
    const usedNow = []; for (const s of sections) { if (reroll) S.rec.fb.seeds[s] = (S.rec.fb.seeds[s] ?? 0) + 1; const r = composeSection(s, composeOpts(s)); S.rec.fb[s] = r.text; S.rec.fb.src[s] = r.text ? "auto" : undefined; if (!r.text) delete S.rec.fb.src[s]; S.rec.fb.used = [...new Set([...(S.rec.fb.used ?? []).slice(-30), ...r.ids])]; usedNow.push(...r.ids); }
    ctx.commit(recordUse(ctx.data, usedNow)); persist(); return true;
  }
  function panelFeedback() {
    const ctl = (id, label, map, cur) => field({ id, label, type: "select", options: Object.entries(map), value: cur });
    const controls = h("div", { class: "fbctl" }, ctl("fb-tone", "Tone", TONES, S.opts.tone), ctl("fb-voice", "Pupil voice", VOICES, S.opts.voice), ctl("fb-person", "Addressed to", PERSONS, S.opts.person),
      h("div", { class: "field check" }, h("label", { class: "checkrow" }, h("input", { type: "checkbox", id: "fb-use-praise", checked: S.opts.praise }), h("span", {}, "Include praise"))));
    controls.addEventListener("change", (e) => { const id = e.target.id; if (id === "fb-tone") S.opts.tone = e.target.value; else if (id === "fb-voice") S.opts.voice = e.target.value; else if (id === "fb-person") S.opts.person = e.target.value; else if (id === "fb-use-praise") S.opts.praise = e.target.checked; });
    const areas = {}; const rows = SECTIONS.map((s) => {
      const ta = h("textarea", { id: "fb-" + s, rows: s === "praise" ? 2 : 4, maxlength: LIMITS.comment, value: S.rec.fb[s] ?? "", oninput: (e) => { S.rec.fb[s] = e.target.value; if (S.rec.fb.src[s] === "auto") S.rec.fb.src[s] = "edited"; else if (!S.rec.fb.src[s]) S.rec.fb.src[s] = "manual"; later(); } }); areas[s] = ta;
      return h("div", { class: "fbrow" }, h("div", { class: "field" }, h("label", { for: "fb-" + s }, SECTION_LABEL[s]), ta),
        h("div", { class: "actions small" }, h("button", { class: "btn small ghost", type: "button", onclick: () => { if (compose([s], true)) { ta.value = S.rec.fb[s]; say(`${SECTION_LABEL[s]}: another wording.`); } } }, icon("undo"), "Another wording"),
          h("button", { class: "btn small ghost", type: "button", onclick: () => openBankPicker({ kind: s, skill: weakestSkill(s), person: S.opts.person, pro: pupil.pro, onPick: (t) => { ta.value = (ta.value ? ta.value.trimEnd() + " " : "") + t; ta.dispatchEvent(new Event("input")); ta.focus(); } }) }, icon("book"), "From the bank"),
          h("button", { class: "btn small ghost", type: "button", onclick: () => { const t = ta.value.trim(); if (!t) return; ctx.commit({ ...ctx.data, bank: [...ctx.data.bank, { id: makeId(), kind: s, skill: weakestSkill(s) || "", text: t, fav: false, tags: [], subject: rb.subject === "Any" ? "" : rb.subject ?? "" }] }); say("Saved to your comment bank."); } }, icon("star"), "Save to my bank")));
    });
    // quality check: findings with one-click fixes and undo. No score: each check is "fine" or "look again".
    const qBox = h("section", { class: "card flat qcheck", "aria-labelledby": "qc-h" }); const undo = []; let res = null;
    const quality = () => checkFeedback(S.rec.fb, { voice: S.opts.voice, person: S.opts.person, tone: S.opts.tone, criteria: rb.criteria.map((k) => k.name), quotes: S.rec.notes.map((n) => n.quote).filter(Boolean), suggest: { next: () => composeSection("next", composeOpts("next")).text, well: () => composeSection("well", composeOpts("well")).text } });
    function paintCheck(focusSel) {
      put(qBox, h("h4", { id: "qc-h" }, "Check this feedback"), h("p", { class: "muted small" }, "Looks for specific wording, a clear next step, balance, reading level, jargon and tone. Plain rules, not an AI; they can be wrong. It never gives a score, and nothing changes unless you press a fix."),
        h("div", { class: "actions" }, h("button", { class: "btn small", type: "button", id: "qc-run", onclick: () => { res = quality(); paintCheck("#qc-res"); say(res.findings.length ? `${res.findings.length} ${res.findings.length === 1 ? "thing" : "things"} to look at.` : "Nothing to flag."); } }, icon("check"), "Check"), undo.length ? h("button", { class: "btn small ghost", type: "button", id: "qc-undo", onclick: () => { const u = undo.pop(); S.rec.fb = undoFix(S.rec.fb, u); areas[u.section].value = S.rec.fb[u.section] ?? ""; persist(); res = quality(); paintCheck("#qc-run"); say("Change undone."); } }, icon("undo"), `Undo last fix (${undo.length})`) : null),
        res ? h("div", { id: "qc-res", tabindex: "-1" }, h("ul", { class: "qchecks" }, ...res.checks.map((c) => h("li", { class: c.ok ? "ok" : "look" }, h("span", { class: "chip " + (c.ok ? "ok" : "weak") }, c.ok ? icon("check") : null, c.ok ? "Fine" : "Look again"), " ", c.label))),
          res.findings.length ? h("ul", { class: "qfind" }, ...res.findings.map((f) => h("li", { class: "qf " + f.level }, h("p", {}, h("strong", {}, f.title)), h("p", { class: "small" }, f.message), f.fix ? h("div", { class: "actions small" }, h("button", { class: "btn small", type: "button", onclick: () => { const a = applyFix(S.rec.fb, f.fix); if (!a.undo) return; undo.push(a.undo); S.rec.fb = a.fb; areas[f.fix.section].value = S.rec.fb[f.fix.section]; persist(); res = quality(); paintCheck("#qc-undo"); say(`Applied: ${f.fix.label}. You can undo it.`); } }, icon("spark"), f.fix.label)) : null))) : h("p", { class: "ok small" }, "Nothing to flag. That is not a guarantee: read it once as the pupil would.")) : null);
      if (focusSel) document.querySelector(focusSel)?.focus();
    }
    // improvement tasks: suggested from the marking, editable, printable
    const tBox = h("section", { class: "card flat tasks", "aria-labelledby": "tk-h" });
    function paintTasks(focus) {
      const ts = S.rec.tasks;
      put(tBox, h("h4", { id: "tk-h" }, "Improvement tasks"), h("p", { class: "muted small" }, "Suggested from the next step, the codes you used and the criteria still to reach. Edit them, remove any, add your own."),
        ts.length ? h("ul", { class: "tasklist edit" }, ...ts.map((t, i) => h("li", {}, h("input", { type: "text", class: "taskin", maxlength: 300, value: t.text, "aria-label": `Task ${i + 1}`, onchange: (e) => { t.text = e.target.value.trim() || t.text; persist(); } }), h("button", { class: "iconbtn small", type: "button", "aria-label": `Remove task ${i + 1}`, onclick: () => { S.rec.tasks = S.rec.tasks.filter((x) => x !== t); persist(); paintTasks("#tk-make"); say("Task removed."); } }, icon("x"))))) : h("p", { class: "muted small" }, "No tasks yet."),
        h("div", { class: "actions small" }, h("button", { class: "btn small", type: "button", id: "tk-make", onclick: () => { const made = makeTasks(S.rec, rb, activeCodes(ctx.data.settings)); if (!made.length) { say("Nothing to make tasks from yet: add levels, a next step or margin codes."); return; } S.rec.tasks = made.map((t) => ({ id: makeId(), text: t.text, done: false })); persist(); paintTasks("#tk-make"); say(`${plural(made.length, "task")} made. Please read and edit them.`); } }, icon("spark"), ts.length ? "Make them again" : "Make improvement tasks"),
          h("button", { class: "btn small ghost", type: "button", disabled: S.rec.tasks.length >= 12, onclick: () => { S.rec.tasks = [...S.rec.tasks, { id: makeId(), text: "Write your own task here.", done: false }]; persist(); paintTasks(); document.querySelectorAll(".taskin")[S.rec.tasks.length - 1]?.select(); } }, "Add a task"), ts.length ? h("a", { class: "btn small ghost", href: `#/print/tasks/${aid}/${pid}`, onclick: () => flush() }, icon("print"), "Print tasks") : null));
      if (focus) document.querySelector(focus)?.focus();
    }
    paintTasks(); paintCheck();
    put(panel, h("h3", { class: "sr" }, "Feedback"), h("p", { class: "muted small" }, "Composed from the comment bank to fit the levels you chose. Edit anything, and treat it as a draft."), controls,
      h("div", { class: "actions" }, h("button", { class: "btn", type: "button", onclick: () => { if (compose(SECTIONS, false)) { for (const s of SECTIONS) areas[s].value = S.rec.fb[s]; say("Feedback composed. Please read and edit it."); } } }, icon("spark"), "Compose feedback (C)"),
        h("button", { class: "btn ghost", type: "button", onclick: async () => { const t = feedbackText(); ctx.say(t ? ((await copyText(t)) ? "Feedback copied." : "Copy is not available here.") : "There is no feedback to copy yet."); } }, icon("copy"), "Copy as text"),
        h("a", { class: "btn ghost", href: `#/print/sheet/${aid}/${pid}`, onclick: () => flush() }, icon("print"), "Feedback sheet")), ...rows, qBox, tBox);
  }
  function weakestSkill() { const r = rb.criteria.map((k) => ({ k, l: S.rec.levels[k.id] })).filter((x) => x.l != null).sort((x, y) => x.l / (rb.levels.length - 1) - y.l / (rb.levels.length - 1)); return r[0]?.k.skill ?? ""; }
  const feedbackText = () => { const f = S.rec.fb; return [f.well && `${SECTION_LABEL.well}: ${f.well}`, f.improve && `${SECTION_LABEL.improve}: ${f.improve}`, f.next && `${SECTION_LABEL.next}: ${f.next}`, f.praise && f.praise].filter(Boolean).join("\n\n"); };

  // evidence
  function panelEvidence() {
    const st = S.an.stats; const cn = S.an.connectives; if (!st.words) { put(panel, h("h3", { class: "sr" }, "Evidence"), h("p", { class: "muted" }, "Add the pupil's text to see evidence about it.")); return; }
    const m = (label, value, note) => h("div", { class: "metric" }, h("dt", {}, label), h("dd", {}, h("strong", {}, String(value)), note ? h("span", { class: "muted small" }, ` ${note}`) : null));
    const bars = svg("svg", { class: "lenbars", viewBox: `0 0 ${Math.max(10, st.lengths.length * 8)} 40`, preserveAspectRatio: "none", role: "img", "aria-label": `Sentence lengths in order: ${st.lengths.join(", ")} words` }, ...st.lengths.map((n, i) => svg("rect", { x: i * 8 + 1, y: 40 - Math.min(40, n), width: 6, height: Math.min(40, n), class: n >= 25 ? "bar long" : n <= 6 ? "bar short" : "bar" })));
    put(panel, h("h3", { class: "sr" }, "Evidence"), h("p", { class: "muted small" }, "Indicators to help you look, not judgements. Short texts give rough numbers."),
      h("dl", { class: "metrics" }, m("Words", st.words), m("Sentences", st.sentences), m("Paragraphs", st.paragraphs), m("Average sentence", `${st.avgSentence} words`, `(longest ${st.longest})`), m("Sentence variety", st.variety, `(spread ${st.sentenceSd})`),
        m("Readability", st.words >= 30 ? `Grade ${st.grade}` : "n/a", st.words >= 30 ? `(reading age about ${st.readingAge}; ease ${st.ease})` : ""), m("Vocabulary range", st.rangeLabel, st.words >= 40 ? `(MATTR ${st.mattr}; ${st.longWordPct}% long words)` : ""), m("Different words", `${st.types} of ${st.words}`, `(TTR ${st.ttr})`)),
      h("h4", {}, "Sentence lengths"), bars, h("p", { class: "muted small" }, `Short (6 or fewer): ${st.shortSentences}. Long (25 or more): ${st.longSentences}.`),
      h("h4", {}, "Connectives and discourse markers"), h("p", { class: "muted small" }, cn.total ? `${cn.total} found across ${cn.kinds} of 8 groups (${cn.strong} beyond the commonest such as 'and' and 'but').` : "None from the bundled list were found."),
      h("ul", { class: "conn" }, ...Object.entries(CONNECTIVE_LABEL).map(([t, l]) => h("li", { class: cn.counts[t] ? "has" : "none" }, h("strong", {}, l), ": ", cn.counts[t] ? Object.entries(cn.byType[t]).map(([p, n]) => (n > 1 ? `${p} (${n})` : p)).join(", ") : "none"))),
      S.an.repeats.length ? [h("h4", {}, "Words used often"), h("p", {}, S.an.repeats.map((r) => `${r.word} (${r.count})`).join(", "))] : null, S.an.starters.length ? [h("h4", {}, "Repeated sentence openers"), h("p", {}, S.an.starters.map((r) => `${r.word} (${r.count})`).join(", "))] : null,
      h("h4", {}, "Paragraph structure"), h("p", { class: "muted small" }, S.an.paragraphs.map((p, i) => `P${i + 1}: ${p.words} words`).join(" · ")), S.an.structureNotes.length ? h("ul", {}, ...S.an.structureNotes.map((t) => h("li", {}, t))) : null);
  }

  // prompts: every one is a suggestion to look, accepted or ignored by the teacher
  function panelPrompts() {
    const all = S.an.flags.filter((f) => S.cat === "All" || f.cat === S.cat || (S.cat === "Vocabulary" && f.kind === "weak-word")); const shown = all.filter((f) => S.showIgnored || flagState(f) !== "ignored");
    const catSel = h("select", { id: "pr-cat", "aria-label": "Show prompts of type", onchange: (e) => { S.cat = e.target.value; paintPanel(); document.getElementById("pr-cat")?.focus(); } }, ...CATS.map((c) => h("option", { value: c, selected: c === S.cat }, c)));
    const list = h("ul", { class: "prompts" });
    shown.forEach((f, i) => {
      const st = flagState(f); const info = KIND_INFO[f.kind];
      list.append(h("li", { class: "prompt " + (st ?? ""), "data-key": f.key }, h("div", { class: "pr-top" }, h("span", { class: "chip " + info.style }, info.label), h("span", { class: "quote" }, `“${f.text.length > 40 ? f.text.slice(0, 40) + "…" : f.text}”`), st ? h("span", { class: "chip " + (st === "accepted" ? "ok" : "") }, st === "accepted" ? "Added as a note" : "Ignored") : null),
        h("p", { class: "pr-msg" }, f.msg), f.suggest.length && !["repeat", "starter", "long-sentence"].includes(f.kind) ? h("p", { class: "muted small" }, `Suggestion: ${f.suggest.slice(0, 3).join(", ")}`) : null, h("p", { class: "muted small why" }, info.why),
        h("div", { class: "actions small" }, st === "accepted" ? h("button", { class: "btn small ghost", type: "button", onclick: () => undoFlag(f) }, icon("undo"), "Undo") : h("button", { class: "btn small", type: "button", onclick: () => acceptFlag(f, i) }, icon("check"), "Accept as comment"),
          st === "ignored" ? h("button", { class: "btn small ghost", type: "button", onclick: () => undoFlag(f) }, icon("undo"), "Restore") : st ? null : h("button", { class: "btn small ghost", type: "button", onclick: () => ignoreFlag(f, i) }, icon("x"), "Ignore"),
          h("button", { class: "btn small ghost", type: "button", onclick: () => reveal(f) }, icon("eye"), "Show in text"))));
    });
    const hidden = all.length - shown.length;
    put(panel, h("h3", { id: "pr-h", tabindex: "-1" }, "Prompts to look at"), h("p", { class: "muted small" }, "Found by simple local rules, so some will be wrong. Nothing here is counted unless you accept it."),
      h("div", { class: "filters" }, h("div", { class: "field" }, h("label", { for: "pr-cat" }, "Type"), catSel), h("div", { class: "field check" }, h("label", { class: "checkrow" }, h("input", { type: "checkbox", checked: S.showIgnored, onchange: (e) => { S.showIgnored = e.target.checked; paintPanel(); paintPaper(); } }), h("span", {}, `Show ignored${hidden ? ` (${hidden})` : ""}`)))),
      shown.length ? list : h("p", { class: "muted" }, S.an.flags.length ? "Nothing more to look at in this category." : S.rec.text.trim() ? "No prompts found. That does not mean the work is error-free." : "Add the pupil's text to see prompts."));
  }
  function acceptFlag(f, i) { S.rec.flags[f.key] = "accepted"; const n = { id: makeId(), kind: ["misspelling", "apostrophe", "homophone", "could-of", "capital-after-stop", "lone-i", "comma-splice", "no-end-punct", "double-space", "repeated-adjacent", "us-spelling"].includes(f.kind) ? "fix" : "note", code: S.codeMode ? codeForFlag(f.kind, activeCodes(ctx.data.settings)) : "", text: f.note.slice(0, 400), start: f.start, end: f.end, quote: f.text.slice(0, 200), fk: f.key }; S.rec.notes = [...S.rec.notes, n]; S.fresh = n.id; persist(); paintPaper(); paintPanel(); focusPrompt(i); say("Added as a margin note."); }
  function ignoreFlag(f, i) { S.rec.flags[f.key] = "ignored"; persist(); paintPaper(); paintPanel(); focusPrompt(i); say("Ignored."); }
  function undoFlag(f) { delete S.rec.flags[f.key]; S.rec.notes = S.rec.notes.filter((n) => n.fk !== f.key); persist(); paintPaper(); paintPanel(); say("Restored."); }
  function focusPrompt(i) { const items = panel.querySelectorAll(".prompt"); (items[Math.min(i, items.length - 1)]?.querySelector("button") ?? document.getElementById("pr-h"))?.focus(); }
  function reveal(f) { if (S.mode === "edit") setMode("review"); const el = [...document.querySelectorAll("#paper .tx[data-flag]")].find((x) => x.dataset.flag === f.key); if (el) { el.scrollIntoView({ block: "center", behavior: reduced() ? "auto" : "smooth" }); el.classList.add("pulse"); setTimeout(() => el.classList.remove("pulse"), 1600); } }

  // clicking a highlight shows the matching prompt
  textPane.addEventListener("click", (e) => { const s = e.target.closest?.(".tx[data-flag]"); if (s && S.mode === "review" && getSelection().isCollapsed) { S.panel = "prompts"; paintPanel(); const li = [...panel.querySelectorAll(".prompt")].find((x) => x.dataset.key === s.dataset.flag); li?.scrollIntoView({ block: "nearest" }); li?.classList.add("pulse"); setTimeout(() => li?.classList.remove("pulse"), 1600); } });

  // ---- keys -----------------------------------------------------------------------------------------------------------------
  ctx.keys = (e) => {
    const k = e.key.toLowerCase(); if (e.shiftKey && !/[?]/.test(e.key) && k.length > 1) return false;
    if (k === "j") { step(1); return true; } if (k === "k") { step(-1); return true; }
    if (/^[0-9]$/.test(k)) { const n = Number(k); if (S.panel !== "rubric") setPanel("rubric"); if (n === 0) { setLevel(S.crit, null, false); return true; } if (n <= rb.levels.length) { setLevel(S.crit, n - 1, true); return true; } return false; }
    if (k === "]") { if (S.panel !== "rubric") setPanel("rubric"); setCrit(S.crit + 1); return true; } if (k === "[") { if (S.panel !== "rubric") setPanel("rubric"); setCrit(S.crit - 1); return true; }
    if (k === "c") { setPanel("feedback"); if (compose(SECTIONS, false)) { panelFeedback(); say("Feedback composed. Please read and edit it."); } return true; }
    if (k === "m") { toggleMarked(); return true; } if (k === "e") { setMode(S.mode === "edit" ? "review" : "edit"); return true; }
    if (k === "n") { if (S.mode === "edit") setMode("review"); document.getElementById("mn-text")?.focus(); return true; }
    return false;
  };

  // ---- assemble ---------------------------------------------------------------------------------------------------------------------
  textPane.append(h("div", { class: "pane-head" }), paperHost, noteForm);
  box.append(head, runbar, h("div", { class: "split" }, textPane, h("section", { class: "pane markpane", "aria-labelledby": "mk-h" }, h("div", { class: "pane-head" }, h("h2", { id: "mk-h" }, "Marking"), tabs), panel)));
  paintHead(); paintRun(); paintTextHead(); paintPaper(); paintNoteForm(); paintPanel();
  return box;
}
