// Small DOM helpers and shared components. Text only, never HTML, so nothing typed or pasted can run as code.
export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag); const late = {};
  for (const [k, v] of Object.entries(attrs ?? {})) {
    if (v === false || v == null) continue;
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "class") el.className = v;
    else if (k === "style") el.style.cssText = v; // set through the style object: the page's CSP forbids style attributes
    else if (k === "value" || k === "checked" || k === "selected") late[k] = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const kid of kids.flat(Infinity)) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  for (const [k, v] of Object.entries(late)) el[k] = v;
  return el;
}
const NS = "http://www.w3.org/2000/svg";
export function svg(tag, attrs, ...kids) { const el = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs ?? {})) el.setAttribute(k, v); el.append(...kids.flat().filter((k) => k != null && k !== false).map((k) => (k.nodeType ? k : document.createTextNode(String(k))))); return el; }
const ICONS = {
  search: "M9 15a6 6 0 100-12 6 6 0 000 12zM13.5 13.5L17 17", plus: "M10 4v12M4 10h12", check: "M5 10.5l3.2 3.2L15 6.5", x: "M5.5 5.5l9 9M14.5 5.5l-9 9", trash: "M4.5 6h11M8 6V4h4v2M6 6l.7 10h6.6L14 6", pencil: "M4 16l.8-3.4L13.5 4a1.5 1.5 0 012.1 2.1l-8.7 8.6L4 16z",
  copy: "M7 7h9v9H7V7zM4 13V4h9", download: "M10 3v9M6.5 8.5L10 12l3.5-3.5M4 16h12", left: "M12 5l-5 5 5 5", right: "M8 5l5 5-5 5", star: "M10 3l2.1 4.4 4.9.6-3.6 3.3.9 4.8L10 13.7 5.7 16.1l.9-4.8L3 8l4.9-.6L10 3z",
  spark: "M10 3l1.4 4.6L16 9l-4.6 1.4L10 15l-1.4-4.6L4 9l4.6-1.4L10 3z", print: "M6 8V3.5h8V8M6 14H3.5V8h13v6H14M6 12h8v5H6v-5z", help: "M10 17a7 7 0 100-14 7 7 0 000 14zM8.2 8a1.9 1.9 0 113.4 1.2c-.6.7-1.6 1-1.6 2M10 13.6v.1",
  pen: "M4 16l1-3.5L14 3.5l2.5 2.5L7.5 15 4 16zM12 5.5l2.5 2.5", users: "M7.5 9a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM2.5 16c0-2.6 2.2-4.5 5-4.5s5 1.9 5 4.5M13 8.5a2 2 0 100-4M14 11.7c1.9.3 3.5 1.8 3.5 4.3",
  grid: "M3.5 3.5h5v5h-5v-5zM11.5 3.5h5v5h-5v-5zM3.5 11.5h5v5h-5v-5zM11.5 11.5h5v5h-5v-5z", sliders: "M4 6h12M4 10h12M4 14h12M7 4.5v3M13 8.5v3M9 12.5v3", book: "M4 4.5C6.5 3.5 8.5 4 10 5.5c1.5-1.5 3.5-2 6-1v11c-2.5-1-4.5-.5-6 1-1.5-1.5-3.5-2-6-1v-11zM10 5.5v11",
  chart: "M4 16V9M8 16V5M12 16v-5M16 16V7", home: "M4 16V8.5L10 4l6 4.5V16H4zM8 16v-4.5h4V16", info: "M10 17a7 7 0 100-14 7 7 0 000 14zM10 9v4.5M10 6.6v.1", eye: "M2.5 10S5 5 10 5s7.5 5 7.5 5-2.5 5-7.5 5-7.5-5-7.5-5zM10 12.2a2.2 2.2 0 100-4.4 2.2 2.2 0 000 4.4z",
  note: "M4 4.5h12v8.5H9l-3 3v-3H4V4.5z", flag: "M5 17V3.5M5 4h9l-1.5 3L14 10H5", undo: "M7 5L3.5 8.5 7 12M4 8.5h8a4 4 0 010 8H9", file: "M5 3h6l4 4v10H5V3zM11 3v4h4",
};
export const icon = (key) => svg("svg", { viewBox: "0 0 20 20", fill: "none", stroke: "currentColor", "stroke-width": "1.6", "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true", focusable: "false" }, svg("path", { d: ICONS[key] ?? ICONS.spark }));
export const put = (el, ...kids) => el.replaceChildren(...kids.flat(Infinity).filter((k) => k != null && k !== false));
export const plural = (n, w, ws) => `${n} ${n === 1 ? w : ws ?? w + "s"}`;
export const fmtDate = (iso, long = false) => { if (!iso) return ""; const d = new Date(iso + "T00:00:00"); const y = d.getFullYear() !== new Date().getFullYear(); return d.toLocaleDateString("en-GB", { weekday: long ? "long" : undefined, day: "numeric", month: long ? "long" : "short", ...(y ? { year: "numeric" } : {}) }); };
export const download = (name, text, type) => { const url = URL.createObjectURL(new Blob([text], { type })); const a = h("a", { href: url, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000); };
export const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "feedforward";
export const val = (root, id) => root.querySelector("#" + CSS.escape(id))?.value ?? "";
export const eyebrow = (t) => h("p", { class: "eyebrow" }, t);
export const notice = (kind, ...kids) => h("div", { class: "notice " + kind, role: kind === "bad" ? "alert" : false }, ...kids);
export const copyText = async (text) => { try { await navigator.clipboard.writeText(text); return true; } catch { const t = h("textarea", { "aria-hidden": "true", class: "offscreen" }, text); document.body.append(t); t.select(); let ok = false; try { ok = document.execCommand("copy"); } catch { /* no clipboard */ } t.remove(); return ok; } };

// a labelled form control with its hint and error wired up for screen readers
export function field(o, errors = {}) {
  const err = errors[o.errKey ?? o.id];
  const desc = [o.hint ? o.id + "-hint" : "", err ? o.id + "-err" : ""].filter(Boolean).join(" ") || false;
  const common = { id: o.id, name: o.id, "aria-describedby": desc, "aria-invalid": err ? "true" : false, "aria-required": o.required ? "true" : false, autocomplete: o.autocomplete ?? "off", list: o.list, spellcheck: o.spellcheck === false ? "false" : false };
  let ctl;
  if (o.type === "textarea") ctl = h("textarea", { ...common, rows: o.rows ?? 3, value: o.value ?? "" });
  else if (o.type === "select") { ctl = h("select", common, ...o.options.map(([v, l]) => h("option", { value: v }, l))); ctl.value = o.value ?? ""; }
  else ctl = h("input", { ...common, type: o.type ?? "text", min: o.min, max: o.max, step: o.step, inputmode: o.inputmode, maxlength: o.maxlength, value: o.value ?? "" });
  return h("div", { class: "field" }, h("label", { for: o.id }, o.label, o.required ? h("span", { class: "sr" }, " (required)") : ""), o.hint && h("p", { class: "hint", id: o.id + "-hint" }, o.hint), ctl, err && h("p", { class: "err", id: o.id + "-err" }, err));
}
export const errorSummary = (errors, root) => Object.keys(errors).length > 0 ? h("div", { class: "notice bad", role: "alert", tabindex: "-1", id: "err-summary" }, h("p", {}, h("strong", {}, `Please fix ${plural(Object.keys(errors).length, "thing")}:`)),
  h("ul", {}, ...Object.entries(errors).map(([k, m]) => h("li", {}, h("a", { href: "#", onclick: (e) => { e.preventDefault(); (root ?? document).querySelector("#" + CSS.escape(k))?.focus(); } }, m))))) : null;

// A ring showing how much of a class set is marked. Draws itself on arrival (not under reduced motion) and turns green when complete.
export function ring(done, total, { size = 84, label = "marked" } = {}) {
  const r = 34, c = 2 * Math.PI * r; const frac = total ? done / total : 0; const complete = total > 0 && done === total;
  const arc = svg("circle", { cx: 40, cy: 40, r, class: "ring-arc", fill: "none", "stroke-width": 7, "stroke-linecap": "round", "stroke-dasharray": c.toFixed(1), "stroke-dashoffset": (c * (1 - frac)).toFixed(1), transform: "rotate(-90 40 40)" });
  return h("div", { class: "ring" + (complete ? " complete" : ""), role: "img", "aria-label": `${done} of ${total} ${label}${complete ? ", complete" : ""}`, style: `width:${size}px;height:${size}px;--c:${c.toFixed(1)};--off:${(c * (1 - frac)).toFixed(1)}` },
    svg("svg", { viewBox: "0 0 80 80", "aria-hidden": "true", focusable: "false" }, svg("circle", { cx: 40, cy: 40, r, class: "ring-track", fill: "none", "stroke-width": 7 }), arc, complete ? svg("path", { d: "M27 41l9 9 18-20", class: "ring-tick", fill: "none", "stroke-width": 5, "stroke-linecap": "round", "stroke-linejoin": "round" }) : null),
    h("span", { class: "ring-num", "aria-hidden": "true" }, complete ? "" : `${done}/${total}`));
}
// a tiny line chart of a pupil's scores over time
export function sparkline(pts, { w = 120, h: hh = 32, label = "Scores over time" } = {}) {
  if (!pts.length) return h("span", { class: "muted small" }, "No data yet");
  const d = pts.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("");
  return svg("svg", { class: "spark", viewBox: `0 0 ${w} ${hh}`, width: w, height: hh, role: "img", "aria-label": `${label}: ${pts.map((p) => Math.round(p.pct) + "%").join(", ")}` },
    pts.length > 1 ? svg("path", { d, fill: "none", "stroke-width": 2, "stroke-linecap": "round", "stroke-linejoin": "round", class: "spark-line" }) : null, ...pts.map((p, i) => svg("circle", { cx: p.x.toFixed(1), cy: p.y.toFixed(1), r: i === pts.length - 1 ? 3.4 : 2.4, class: "spark-dot" })));
}
