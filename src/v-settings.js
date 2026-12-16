// "You": your name for the greeting, marking defaults, themes, backup and restore, and the example class.
import { ctx } from "./ctx.js";
import { persistent } from "./store.js";
import { today, newData, exportJson, parseImport, mergeData, TONES, VOICES, PERSONS, LIMITS } from "./core.js";
import { buildExample } from "./demo.js";
import { THEMES, getTheme, setTheme } from "./theme.js";
import { h, icon, put, plural, download, field, val, notice } from "./ui.js";

export function loadExample() { ctx.commit(buildExample(today())); ctx.say("Example class loaded."); ctx.go("#/"); }
export function startFresh() { ctx.commit({ ...newData(), settings: ctx.data.settings }); ctx.say("Started fresh."); ctx.go("#/"); }
const isEmpty = (d) => !d.classes.length && !d.records.length && !d.bank.length;

let deferred = null;
addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferred = e; });

export function viewYou() {
  const d = ctx.data; const box = h("div", { class: "view formview" });
  const status = h("p", { class: "muted", role: "status" }); const note = (t) => { status.textContent = t; ctx.say(t); };
  const saveSettings = (patch) => { ctx.commit({ ...ctx.data, settings: { ...ctx.data.settings, ...patch } }); };
  const nameForm = h("form", { class: "qform", novalidate: true, onsubmit: (e) => { e.preventDefault(); saveSettings({ name: val(nameForm, "pf-name").trim().slice(0, 40) }); ctx.say("Saved."); } },
    field({ id: "pf-name", label: "What should Feedforward call you?", value: d.settings.name, hint: "Used in the greeting on your desk. Optional, and it stays on this device.", maxlength: 40 }), h("button", { class: "btn", type: "submit" }, "Save"));
  const sel = (id, label, map, cur, key) => field({ id, label, type: "select", options: Object.entries(map), value: cur });
  const defaults = h("form", { class: "qform", novalidate: true, onsubmit: (e) => { e.preventDefault(); saveSettings({ tone: val(defaults, "df-tone"), voice: val(defaults, "df-voice"), person: val(defaults, "df-person"), praise: defaults.querySelector("#df-praise").checked }); ctx.say("Defaults saved."); } },
    sel("df-tone", "Tone of composed feedback", TONES, d.settings.tone), sel("df-voice", "Pupil age voice", VOICES, d.settings.voice), sel("df-person", "Who is the feedback addressed to?", PERSONS, d.settings.person),
    h("div", { class: "field check" }, h("label", { class: "checkrow" }, h("input", { type: "checkbox", id: "df-praise", checked: d.settings.praise }), h("span", {}, "Include a line of praise when composing"))),
    h("button", { class: "btn", type: "submit" }, "Save defaults"));
  const exportBtn = h("button", { class: "btn", type: "button", onclick: () => { download(`feedforward-backup-${today()}.json`, exportJson(ctx.data), "application/json"); note("Backup downloaded."); } }, icon("download"), "Download a backup");
  const importIn = h("input", { id: "restore", type: "file", accept: "application/json,.json", onchange: async (e) => {
    const f = e.target.files[0]; if (!f) return; if (f.size > LIMITS.backupBytes) { note("That file is too large to be a Feedforward backup."); return; }
    const r = parseImport(await f.text()); if (!r.ok) { note(r.error); return; } const m = mergeData(ctx.data, r.data); ctx.commit({ ...m.data, meta: ctx.data.meta }); note(m.added ? `Restored. ${plural(m.added, "item")} added.` : "Restored. Everything in that backup was already here."); } });
  const cur = getTheme();
  const standalone = matchMedia("(display-mode: standalone)").matches;
  put(box, h("h1", { tabindex: "-1" }, "You"), h("p", { class: "lede" }, "Your preferences, a backup copy of everything, and a fresh start when you want one. All of it lives in this browser."),
    h("section", { class: "card", "aria-labelledby": "yh-1" }, h("h2", { id: "yh-1" }, "About you"), nameForm),
    h("section", { class: "card", "aria-labelledby": "yh-2" }, h("h2", { id: "yh-2" }, "Marking defaults"), h("p", { class: "muted" }, "These set the starting point each time you compose feedback. You can change them for any pupil while marking."), defaults),
    h("section", { class: "card", "aria-labelledby": "yh-3" }, h("h2", { id: "yh-3" }, "Back up and restore"), h("p", { class: "muted" }, "A backup is one JSON file with your classes, rubrics, pupils' work, marks and saved comments. Keep it somewhere secure: it contains pupil work. Restoring adds what is missing and never removes anything you already have."),
      h("div", { class: "actions" }, exportBtn), h("div", { class: "field" }, h("label", { for: "restore" }, "Restore from a backup file"), importIn), status,
      !persistent ? notice("soft", "This browser is blocking storage, so changes will be lost when you close the tab. Download a backup before you leave.") : null),
    h("section", { class: "card", "aria-labelledby": "yh-4" }, h("h2", { id: "yh-4" }, "Appearance"), h("p", { class: "muted" }, "Light, dark or high contrast. Kept on this device."),
      h("div", { class: "seg wrapseg", role: "group", "aria-label": "Theme" }, ...Object.entries(THEMES).map(([k, l]) => h("button", { class: "segbtn", type: "button", "aria-pressed": String(k === cur), onclick: (e) => { setTheme(k); for (const b of e.currentTarget.parentElement.children) b.setAttribute("aria-pressed", String(b === e.currentTarget)); ctx.say(`${l} theme on.`); } }, l)))),
    h("section", { class: "card", "aria-labelledby": "yh-5" }, h("h2", { id: "yh-5" }, "Install"), h("p", { class: "muted" }, standalone ? "Feedforward is installed on this device." : "Add Feedforward to your desktop or home screen to open it like an app. After one visit it also works offline."),
      !standalone && deferred ? h("button", { class: "btn", type: "button", onclick: async () => { deferred.prompt(); await deferred.userChoice; deferred = null; ctx.refresh(); } }, icon("download"), "Install the app") : null),
    h("section", { class: "card", "aria-labelledby": "yh-6" }, h("h2", { id: "yh-6" }, "A fresh start"), h("p", { class: "muted" }, "Explore an invented class with eight pupils and real-looking letters, or clear everything and begin with your own."),
      h("div", { class: "actions" }, h("button", { class: "btn ghost", type: "button", onclick: () => { if (isEmpty(ctx.data) || confirm("Replace what is here with the example? Download a backup first if you want to keep it.")) loadExample(); } }, "Explore an example"),
        h("button", { class: "btn danger", type: "button", onclick: () => { if (confirm("Delete everything in Feedforward on this device, including pupils' work? This cannot be undone.")) startFresh(); } }, icon("trash"), "Clear everything"))));
  return box;
}
