// The comment bank: browse the built-in comments, add your own, favourite and tag them, edit, merge and delete your own, see how often each
// is used, and share packs of your own comments as a file or a link. Also the picker used while marking.
import { ctx } from "./ctx.js";
import { BANK, voice } from "./bank.js";
import { SKILLS } from "./rubrics.js";
import { makeId, KINDS, LIMITS } from "./core.js";
import { toggleFav, isFav, useCount, recordUse, bankStats, editComment, deleteComments, mergeComments, findDuplicates, allTags, makeBankPack, unpackBankFile, bankPackPayload, bankPackUrl, importBankPack, unpackBankLink, bankPayloadFromHash } from "./bankmgr.js";
import { h, icon, put, field, errorSummary, val, eyebrow, plural, copyText, download, notice } from "./ui.js";
import { notFound } from "./v-classes.js";

const kindOptions = Object.entries(KINDS);
const skillOptions = [["", "Any skill"], ...Object.entries(SKILLS)];
export const allComments = (personal) => [...personal.map((p) => ({ ...p, builtin: false, tier: "*", age: "*", personal: true })), ...BANK];
const favOf = (b) => isFav(ctx.data, b);

// open a dialog to choose a comment; onPick receives text already voiced for the current person and pronouns
export function openBankPicker({ kind, skill = "", person = "you", pro = "they", onPick }) {
  const prev = document.activeElement; let q = "", sk = skill, k = kind;
  const list = h("ul", { class: "bank-list" }); const count = h("p", { class: "muted small", role: "status" });
  const dlg = h("dialog", { class: "dlg wide", "aria-labelledby": "bp-h" });
  function paint() {
    const items = allComments(ctx.data.bank).filter((b) => b.kind === k && (!sk || b.skill === sk || b.skill === "any") && (!q || b.text.toLowerCase().includes(q.toLowerCase()))).sort((a, b) => (favOf(b) ? 1 : 0) - (favOf(a) ? 1 : 0) || useCount(ctx.data, b) - useCount(ctx.data, a)).slice(0, 60);
    count.textContent = `${plural(items.length, "comment")} shown${items.length === 60 ? " (first 60; narrow your search)" : ""}. Favourites come first.`;
    put(list, ...items.map((b) => { const t = b.personal ? b.text : voice(b.text, { person, pro }); return h("li", {}, h("p", {}, favOf(b) ? h("span", { class: "fav" }, icon("star"), h("span", { class: "sr" }, "Favourite. ")) : null, t), h("div", { class: "actions" }, h("button", { class: "btn small", type: "button", onclick: () => { ctx.commit(recordUse(ctx.data, [b.id])); onPick(t, b); dlg.close(); } }, "Use this"), h("span", { class: "chip" }, SKILLS[b.skill] ?? "General"))); }));
  }
  put(dlg, h("h2", { id: "bp-h" }, `Choose a comment: ${KINDS[kind]}`), h("div", { class: "row2" }, field({ id: "bp-q", label: "Search", type: "search" }), field({ id: "bp-sk", label: "Skill", type: "select", options: skillOptions, value: sk })), count, list, h("div", { class: "actions" }, h("button", { class: "btn ghost", type: "button", onclick: () => dlg.close() }, "Close")));
  dlg.querySelector("#bp-q").addEventListener("input", (e) => { q = e.target.value; paint(); }); dlg.querySelector("#bp-sk").addEventListener("change", (e) => { sk = e.target.value; paint(); });
  dlg.addEventListener("close", () => { dlg.remove(); prev?.focus?.(); }); paint(); document.body.append(dlg); dlg.showModal();
}

export function viewBank() {
  const box = h("div", { class: "view" }); let f = { kind: "", skill: "", q: "", mine: false, fav: false, tag: "", sort: "" }, errors = {}; let shown = 40; const sel = new Set(); let editing = null; let msg = "";
  const commit = (d, say) => { ctx.commit(d); if (say) { msg = say; ctx.say(say); } };
  function paint() {
    const mineCount = ctx.data.bank.length; const st = bankStats(ctx.data, BANK); const tags = allTags(ctx.data.bank);
    const form = h("form", { class: "qform", novalidate: true, onsubmit: (e) => { e.preventDefault(); const text = val(form, "nb-text").trim(); if (!text) { errors = { "nb-text": "Write the comment first." }; paint(); document.getElementById("err-summary")?.focus(); return; }
      if (text.length > LIMITS.comment) { errors = { "nb-text": `Keep it under ${LIMITS.comment} characters.` }; paint(); return; }
      const tg = val(form, "nb-tags").split(",").map((t) => t.trim().slice(0, 20)).filter(Boolean).slice(0, 6); errors = {};
      commit({ ...ctx.data, bank: [...ctx.data.bank, { id: makeId(), kind: val(form, "nb-kind"), skill: val(form, "nb-skill"), text, fav: false, tags: tg, subject: "", uses: 0, last: "" }] }, "Comment saved to your bank."); paint(); document.getElementById("nb-text")?.focus(); } },
      errorSummary(errors), field({ id: "nb-text", label: "Comment", type: "textarea", rows: 3, required: true, hint: "Write it to the pupil (you, your). Your own comments are used exactly as written." }, errors),
      h("div", { class: "row3" }, field({ id: "nb-kind", label: "Kind", type: "select", options: kindOptions, value: "improve" }), field({ id: "nb-skill", label: "Skill", type: "select", options: skillOptions, value: "" }), field({ id: "nb-tags", label: "Tags", hint: "Comma separated, optional." })),
      h("button", { class: "btn", type: "submit" }, icon("plus"), "Save to my bank"));
    const bar = h("div", { class: "filters", role: "search" }, field({ id: "bk-q", label: "Search the bank", type: "search", value: f.q }), field({ id: "bk-kind", label: "Kind", type: "select", options: [["", "All kinds"], ...kindOptions], value: f.kind }), field({ id: "bk-skill", label: "Skill", type: "select", options: skillOptions, value: f.skill }),
      field({ id: "bk-tag", label: "Tag", type: "select", options: [["", "Any tag"], ...tags.map(([t, n]) => [t, `${t} (${n})`])], value: f.tag }), field({ id: "bk-sort", label: "Order", type: "select", options: [["", "Favourites first"], ["used", "Most used"], ["recent", "Recently used (yours)"]], value: f.sort }),
      h("div", { class: "field check" }, h("label", { class: "checkrow" }, h("input", { type: "checkbox", id: "bk-mine", checked: f.mine }), h("span", {}, "Mine only")), h("label", { class: "checkrow" }, h("input", { type: "checkbox", id: "bk-fav", checked: f.fav }), h("span", {}, "Favourites"))));
    bar.addEventListener("input", (e) => { if (e.target.id === "bk-q") { f.q = e.target.value; shown = 40; repaintList(); } });
    bar.addEventListener("change", (e) => { const id = e.target.id; if (id === "bk-kind") f.kind = e.target.value; else if (id === "bk-skill") f.skill = e.target.value; else if (id === "bk-tag") f.tag = e.target.value; else if (id === "bk-sort") f.sort = e.target.value; else if (id === "bk-mine") f.mine = e.target.checked; else if (id === "bk-fav") f.fav = e.target.checked; else return; shown = 40; repaintList(); });
    const out = h("div", {}); const selbar = h("div", { class: "actions selbar", role: "group", "aria-label": "Actions for the comments you ticked" });
    function paintSel() {
      put(selbar, h("span", { class: "muted small", role: "status" }, sel.size ? `${plural(sel.size, "comment")} ticked.` : "Tick your own comments to merge, delete or export them."),
        h("button", { class: "btn small ghost", type: "button", disabled: sel.size < 2, onclick: () => { const r = mergeComments(ctx.data, [...sel]); if (!r.ok) { ctx.say(r.error); msg = r.error; paint(); return; } sel.clear(); commit(r.data, `Merged ${r.merged} comments into one.`); paint(); } }, "Merge ticked"),
        h("button", { class: "btn small ghost danger", type: "button", disabled: !sel.size, onclick: () => { if (confirm(`Delete ${plural(sel.size, "comment")} from your bank?`)) { commit(deleteComments(ctx.data, [...sel]), `${plural(sel.size, "comment")} deleted.`); sel.clear(); paint(); } } }, icon("trash"), "Delete ticked"),
        h("button", { class: "btn small ghost", type: "button", disabled: !sel.size, onclick: () => { download("feedforward-comments.json", JSON.stringify(makeBankPack(ctx.data.bank, { ids: [...sel], name: "My comments" })), "application/json"); ctx.say("Comment pack downloaded."); } }, icon("download"), "Export ticked"));
    }
    function repaintList() {
      let its = allComments(ctx.data.bank).filter((b) => (!f.kind || b.kind === f.kind) && (!f.skill || b.skill === f.skill) && (!f.mine || b.personal) && (!f.fav || favOf(b)) && (!f.tag || (b.tags ?? []).includes(f.tag)) && (!f.q || b.text.toLowerCase().includes(f.q.toLowerCase())));
      if (f.sort === "used") its = its.sort((a, b) => useCount(ctx.data, b) - useCount(ctx.data, a)); else if (f.sort === "recent") its = its.filter((b) => b.personal).sort((a, b) => (b.last || "").localeCompare(a.last || "")); else its = its.sort((a, b) => (favOf(b) ? 1 : 0) - (favOf(a) ? 1 : 0));
      put(out, h("p", { class: "muted", role: "status" }, `${plural(its.length, "comment")} match.`), h("ul", { class: "bank-list" }, ...its.slice(0, shown).map(item)), its.length > shown ? h("button", { class: "btn ghost", type: "button", onclick: () => { shown += 40; repaintList(); } }, "Show more") : null);
    }
    function editor(b) {
      const fm = h("form", { class: "qform", novalidate: true, onsubmit: (e) => { e.preventDefault(); const r = editComment(ctx.data, b.id, { text: val(fm, "ed-text"), kind: val(fm, "ed-kind"), skill: val(fm, "ed-skill"), tags: val(fm, "ed-tags").split(",").map((t) => t.trim()).filter(Boolean) }); if (!r.ok) { ctx.say(r.error); put(fm.querySelector(".ed-err"), r.error); return; } editing = null; commit(r.data, "Comment updated."); paint(); } },
        field({ id: "ed-text", label: "Comment", type: "textarea", rows: 3, value: b.text }), h("div", { class: "row3" }, field({ id: "ed-kind", label: "Kind", type: "select", options: kindOptions, value: b.kind }), field({ id: "ed-skill", label: "Skill", type: "select", options: skillOptions, value: b.skill }), field({ id: "ed-tags", label: "Tags", value: b.tags.join(", ") })),
        h("p", { class: "err ed-err", role: "alert" }), h("div", { class: "actions" }, h("button", { class: "btn small", type: "submit" }, "Save changes"), h("button", { class: "btn small ghost", type: "button", onclick: () => { editing = null; paint(); } }, "Cancel"))); return fm;
    }
    function item(b) {
      const text = b.personal ? b.text : voice(b.text, { person: "you" }); const tg = b.personal ? b.tags : []; const n = useCount(ctx.data, b);
      if (b.personal && editing === b.id) return h("li", { class: "bank-item" }, editor(b));
      return h("li", { class: "bank-item" }, h("p", {}, favOf(b) ? h("span", { class: "fav" }, icon("star"), h("span", { class: "sr" }, "Favourite. ")) : null, text), h("div", { class: "actions small" }, h("span", { class: "chip kind-" + b.kind }, KINDS[b.kind]), h("span", { class: "chip" }, SKILLS[b.skill] ?? "General"), b.subject ? h("span", { class: "chip" }, b.subject) : null, b.age === "y" ? h("span", { class: "chip" }, "Younger pupils") : null, ...tg.map((t) => h("span", { class: "chip" }, "#" + t)),
        n ? h("span", { class: "muted small" }, `Used ${plural(n, "time")}${b.personal && b.last ? `, last ${b.last}` : ""}`) : b.personal ? h("span", { class: "muted small" }, "Not used yet") : null,
        b.personal ? h("label", { class: "checkrow compact" }, h("input", { type: "checkbox", checked: sel.has(b.id), "aria-label": `Tick to merge, delete or export: ${text.slice(0, 40)}`, onchange: (e) => { if (e.target.checked) sel.add(b.id); else sel.delete(b.id); paintSel(); } }), h("span", { class: "sr" }, "Tick")) : null,
        h("button", { class: "iconbtn small", type: "button", "aria-pressed": String(favOf(b)), "aria-label": `Favourite: ${text.slice(0, 40)}`, title: "Favourite: shown first, and chosen more often when composing", onclick: () => { commit(toggleFav(ctx.data, b.id), favOf(b) ? "Removed from favourites." : "Added to favourites."); repaintList(); paint(); } }, icon("star")),
        b.personal ? [h("button", { class: "iconbtn small", type: "button", "aria-label": `Edit comment: ${text.slice(0, 40)}`, onclick: () => { editing = b.id; paint(); document.getElementById("ed-text")?.focus(); } }, icon("pencil")),
          h("button", { class: "iconbtn small", type: "button", "aria-label": `Delete comment: ${text.slice(0, 40)}`, onclick: () => { if (confirm("Delete this comment from your bank?")) { sel.delete(b.id); commit(deleteComments(ctx.data, [b.id]), "Comment deleted."); paint(); } } }, icon("trash"))] : null,
        h("button", { class: "iconbtn small", type: "button", "aria-label": `Copy comment: ${text.slice(0, 40)}`, onclick: async () => { ctx.say((await copyText(text)) ? "Comment copied." : "Copy is not available here."); } }, icon("copy"))));
    }
    // duplicates
    const dups = findDuplicates(ctx.data.bank); const byId = new Map(ctx.data.bank.map((b) => [b.id, b]));
    const dupCard = dups.length ? h("section", { class: "card", "aria-labelledby": "dp-h" }, h("h2", { id: "dp-h" }, "Possible duplicates"), h("p", { class: "muted small" }, "Pairs of your own comments of the same kind that share most of their words. Merging keeps the first wording, joins the tags and adds the use counts."),
      h("ul", { class: "bank-list" }, ...dups.slice(0, 5).map((d) => h("li", {}, h("p", {}, byId.get(d.a).text), h("p", {}, byId.get(d.b).text), h("div", { class: "actions small" }, h("span", { class: "muted small" }, `${Math.round(d.similarity * 100)}% of words in common`), h("button", { class: "btn small ghost", type: "button", onclick: () => { const r = mergeComments(ctx.data, [d.a, d.b]); if (r.ok) { commit(r.data, "Merged."); paint(); } } }, "Merge these two")))))) : null;
    // packs
    const fileMsg = h("p", { class: "muted", role: "status" }); const linkOut = h("div", {});
    const packs = h("section", { class: "card", "aria-labelledby": "pk-h" }, h("h2", { id: "pk-h" }, "Share comment packs"), h("p", { class: "muted" }, "A pack holds only the wording of your own comments, with their kind, skill and tags. Favourites and use counts stay on your device. Packs travel as a file or a link; nothing goes through a server."),
      h("div", { class: "actions" }, h("button", { class: "btn ghost", type: "button", disabled: !mineCount, onclick: () => { download("feedforward-comments.json", JSON.stringify(makeBankPack(ctx.data.bank, { name: "My comments" })), "application/json"); ctx.say("Comment pack downloaded."); } }, icon("download"), "Download all of mine as a file"),
        h("button", { class: "btn ghost", type: "button", disabled: !mineCount, onclick: async () => { const pay = await bankPackPayload(makeBankPack(ctx.data.bank, { name: "My comments" })); const url = bankPackUrl(location.origin + location.pathname, pay); put(linkOut, h("div", { class: "field" }, h("label", { for: "pk-link" }, "Link to share"), h("textarea", { id: "pk-link", class: "linkbox", readonly: true, rows: 3 }, url), h("p", { class: "hint" }, `${url.length.toLocaleString("en-GB")} characters. Anyone with this link and this copy of Feedforward can add the comments to their own bank.`)), h("button", { class: "btn small", type: "button", onclick: async () => ctx.say((await copyText(url)) ? "Link copied." : "Select the link and copy it.") }, icon("copy"), "Copy the link")); } }, icon("copy"), "Make a link")), linkOut,
      h("div", { class: "field" }, h("label", { for: "pk-file" }, "Add comments from a pack file"), h("input", { id: "pk-file", type: "file", accept: "application/json,.json", onchange: async (e) => { const fl = e.target.files[0]; if (!fl) return; const r = unpackBankFile(fl.size > 1e6 ? null : await fl.text()); if (!r.ok) { fileMsg.textContent = r.error; ctx.say(r.error); return; } const ir = importBankPack(ctx.data, r); commit(ir.data, `Added ${plural(ir.added, "comment")}${ir.duplicates ? `; ${ir.duplicates} you already had were skipped` : ""}.`); paint(); } }), fileMsg),
      h("div", { class: "field" }, h("label", { for: "pk-paste" }, "Or paste a pack link"), h("input", { id: "pk-paste", type: "text", autocomplete: "off", spellcheck: "false", placeholder: "…#/bankpack/…", onchange: (e) => { const m = /#\/bankpack\/[^\s]*/.exec(e.target.value); if (m) ctx.go(m[0]); else { fileMsg.textContent = "That does not look like a comment pack link."; ctx.say(fileMsg.textContent); } } })));
    put(box, eyebrow("Comment bank"), h("h1", { tabindex: "-1" }, "Comment bank"), h("p", { class: "lede" }, `${BANK.length} original comments written for Feedforward, tagged by skill, level, age and subject, plus ${plural(mineCount, "comment")} of your own. Built-in comments are shown here in the second person; they are re-voiced automatically when you compose.`),
      h("dl", { class: "metrics bankstats" }, ...[["Your comments", st.mine], ["Favourites", st.favourites], ["Times used", st.uses], ["Yours never used", st.unusedMine]].map(([l, n]) => h("div", { class: "metric" }, h("dt", {}, l), h("dd", {}, h("strong", {}, String(n)))))),
      st.top.length ? h("p", { class: "muted small" }, h("strong", {}, "Most used: "), st.top.slice(0, 3).map((t) => `“${t.text.slice(0, 50)}${t.text.length > 50 ? "…" : ""}” (${t.uses})`).join(" · ")) : h("p", { class: "muted small" }, "Usage counts appear as you compose feedback and pick comments. They are kept only on this device."),
      msg ? h("p", { class: "sr", role: "status" }, msg) : null,
      h("details", { class: "card", open: mineCount === 0 }, h("summary", {}, "Add your own comment"), form), dupCard, h("section", { "aria-labelledby": "bk-h" }, h("h2", { id: "bk-h" }, "Browse"), bar, selbar, out), packs);
    paintSel(); repaintList();
  }
  paint(); return box;
}

/** #/bankpack/<payload>: preview a shared pack and add it to the bank on request. */
export function viewBankPackImport(payload) {
  const box = h("div", { class: "view formview" }); put(box, eyebrow("Comment bank"), h("h1", { tabindex: "-1" }, "Add a shared comment pack"), h("p", { class: "muted", role: "status" }, "Opening the pack…"));
  (async () => {
    const r = await unpackBankLink(payload ?? bankPayloadFromHash(location.hash));
    if (!r.ok) { put(box, eyebrow("Comment bank"), h("h1", { tabindex: "-1" }, "That pack could not be opened"), notice("bad", r.error), h("a", { class: "btn", href: "#/bank" }, "Back to the comment bank")); return; }
    put(box, eyebrow("Comment bank"), h("h1", { tabindex: "-1" }, r.name ? `Comment pack: ${r.name}` : "Add a shared comment pack"), h("p", { class: "lede" }, `${plural(r.comments.length, "comment")} found${r.dropped ? `; ${r.dropped} could not be used` : ""}. Nothing has been added yet. Read them first: they are text only, and they never replace your own.`),
      h("ul", { class: "bank-list" }, ...r.comments.slice(0, 30).map((c) => h("li", { class: "bank-item" }, h("p", {}, c.text), h("div", { class: "actions small" }, h("span", { class: "chip kind-" + c.kind }, KINDS[c.kind]), c.skill ? h("span", { class: "chip" }, SKILLS[c.skill]) : null, ...c.tags.map((t) => h("span", { class: "chip" }, "#" + t)))))), r.comments.length > 30 ? h("p", { class: "muted small" }, `And ${r.comments.length - 30} more.`) : null,
      h("div", { class: "actions" }, h("button", { class: "btn", type: "button", onclick: () => { const ir = importBankPack(ctx.data, r); ctx.commit(ir.data); ctx.flash = `Added ${plural(ir.added, "comment")}${ir.duplicates ? `; ${ir.duplicates} you already had were skipped` : ""}.`; ctx.go("#/bank"); } }, icon("plus"), "Add to my bank"), h("a", { class: "btn ghost", href: "#/bank" }, "Not now")));
  })();
  return box;
}
