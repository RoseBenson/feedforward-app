// Composes feedback from the comment bank and the levels a teacher has chosen. Rule-based: it picks comments by skill, level and
// subject, avoids repeating wording used for other pupils in the same set, and re-voices them for tone and person. Pure functions.
// A draft only: the teacher reads and edits all of it.
import { BANK, voice } from "./bank.js";
import { levelFraction, tier as tierOf, nextLevelDescriptor, score } from "./rubrics.js";

export const SECTIONS = ["well", "improve", "next", "praise"];
const hash = (s) => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const lc = (s) => (/^(I\b|I')/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1));

const CONNECT = {
  warm: { well: ["Also, ", "I also noticed that ", "On top of that, "], improve: ["Linked to this, ", "Another thing to look at: ", "Also, "] },
  formal: { well: ["In addition, ", "Furthermore, ", "Moreover, "], improve: ["In addition, ", "Further to this, ", "Moreover, "] },
  concise: { well: [""], improve: [""] },
};
const STRETCH = ["To push {name} further, keep aiming for this standard: {desc}", "{name} is already a strength; to stretch it, look for ways to make it more original and more precise.", "Even at this level there is room to grow in {name}: try varying the approach to keep it fresh."];

function pool(kind, skill, tier, o) {
  const subj = (o.subject ?? "").toLowerCase(); const younger = o.voice === "younger"; const person = o.person ?? "you";
  const ok = (b) => b.kind === kind && !b.flag && (!b.task || b.task === o.task) && (b.skill === skill || b.skill === "any") && (!b.subject || (subj && subj !== "any" && (subj.includes(b.subject.toLowerCase()) || b.subject.toLowerCase().includes(subj))));
  let list = BANK.filter(ok).filter((b) => (b.age === "y" ? younger : true));
  const fitTier = (b) => b.tier === "*" || !tier || b.tier === tier || kind === "next"; let fit = list.filter(fitTier); if (!fit.length) fit = list;
  const out = fit.map((b) => ({ id: b.id, text: b.text, w: (b.subject ? 3 : 1) * (b.age === "y" ? 3 : 1) * (b.tier === tier ? 1.5 : 1) * (o.favs?.has(b.id) ? 3 : 1), literal: false }));
  for (const p of o.personal ?? []) if (p.kind === kind && (!p.skill || p.skill === skill || p.skill === "any") && (!p.subject || (subj && subj.includes(p.subject.toLowerCase()))) && (person === "you" || !/\byou(r|rs|rself)?\b/i.test(p.text))) out.push({ id: p.id, text: p.text, w: p.fav ? 4 : 2, literal: true });
  return out;
}
function pick(list, rand, avoid) {
  if (!list.length) return null; const ws = list.map((x) => x.w * (avoid.has(x.id) ? 0.08 : 1)); let r = rand() * ws.reduce((a, b) => a + b, 0);
  for (let i = 0; i < list.length; i++) { r -= ws[i]; if (r <= 0) return list[i]; } return list[list.length - 1];
}
const say = (c, o) => (c.literal ? c.text : voice(c.text, { person: o.person, pro: o.pro }));
const join = (parts, kind, o, rand) => parts.map((p, i) => { if (i === 0) return p; const list = CONNECT[o.tone]?.[kind] ?? [""]; const c = list[Math.floor(rand() * list.length)]; return c ? c + lc(p) : p; }).join(" ");

// Which criteria are strongest and weakest? Returns criteria with their fraction and tier, sorted.
export function rank(rubric, levels) {
  return rubric.criteria.map((k) => ({ k, level: levels[k.id], f: levelFraction(rubric, levels[k.id]), tier: tierOf(rubric, levels[k.id]) })).filter((x) => x.f != null);
}

// o: { rubric, levels, tone, voice, person, praise, subject, pro, tag, key, seeds, avoid:Set, personal, flagKinds:{kind:count} }
export function composeSection(section, o) {
  o = { task: o.rubric?.task, subject: o.rubric?.subject, ...o };
  const seed = hash(`${o.key ?? ""}|${section}|${o.seeds?.[section] ?? 0}`); const rand = rng(seed); const avoid = o.avoid ?? new Set(); const rk = rank(o.rubric, o.levels); const ids = [];
  const take = (kind, skill, tier) => { const c = pick(pool(kind, skill, tier, o), rand, new Set([...avoid, ...ids])); if (!c) return ""; ids.push(c.id); return say(c, o); };
  if (!rk.length && section !== "praise") return { text: "", ids };
  const byStrong = [...rk].sort((a, b) => b.f - a.f); const byWeak = [...rk].sort((a, b) => a.f - b.f); const n = o.tone === "concise" ? 1 : 2; let parts = [];
  if (section === "well") {
    const good = byStrong.filter((x) => x.tier === "h" || x.tier === "m"); const seen = new Set();
    for (const x of good) { if (parts.length >= n) break; if (seen.has(x.k.skill) && good.length > n) continue; seen.add(x.k.skill); const t = take("well", x.k.skill, x.tier); if (t) parts.push(t); }
    if (!parts.length) { const c = pick(pool("praise", "any", "l", o), rand, avoid); if (c) { ids.push(c.id); parts.push(say(c, o)); } }
    return { text: join(parts, "well", o, rand), ids };
  }
  if (section === "improve") {
    const weak = byWeak.filter((x) => x.tier === "l" || x.tier === "m"); const seen = new Set();
    for (const x of weak) { if (parts.length >= n) break; if (seen.has(x.k.skill)) continue; seen.add(x.k.skill); const t = take("improve", x.k.skill, x.tier); if (t) parts.push(t); }
    if (!parts.length && byWeak[0]) { const x = byWeak[0]; const tpl = STRETCH[Math.floor(rand() * STRETCH.length)]; parts.push(voice(tpl.replace("{name}", x.k.name.toLowerCase()).replace("{desc}", x.k.desc[x.level] ?? ""), { person: o.person, pro: o.pro }).trim()); }
    let text = join(parts, "improve", o, rand); const w = byWeak[0];
    if (w && o.tone !== "concise" && w.tier !== "h") { const d = nextLevelDescriptor(o.rubric, w.k, w.level); if (d) text += ` Aiming for ${o.rubric.levels[w.level + 1]} in ${w.k.name.toLowerCase()}: ${d}`; }
    return { text, ids };
  }
  if (section === "next") {
    const w = byWeak[0]; const flagKinds = Object.entries(o.flagKinds ?? {}).filter(([, c]) => c >= 2).sort((a, b) => b[1] - a[1]); const spagWeak = rk.find((x) => x.k.skill === "spag" && x.tier !== "h");
    let t = "";
    if (flagKinds.length && (spagWeak || !w || w.tier === "h" || w.k.skill === "spag")) { const kind = flagKinds[0][0]; const opts = BANK.filter((b) => b.flag === kind); const c = pick(opts.map((b) => ({ id: b.id, text: b.text, w: 1 })), rand, avoid); if (c) { ids.push(c.id); t = voice(c.text, { person: o.person, pro: o.pro }); } }
    if (!t && w) t = take("next", w.k.skill, w.tier);
    return { text: t, ids };
  }
  // praise
  if (!o.praise || o.tone === "concise") return { text: "", ids };
  const sc = score(o.rubric, o.levels); const tr = sc.pct == null ? "m" : sc.pct >= 67 ? "h" : sc.pct <= 34 ? "l" : "m";
  const c = pick(pool("praise", "any", tr, o), rand, avoid); if (!c) return { text: "", ids }; ids.push(c.id);
  return { text: say(c, o), ids };
}
export function composeAll(o) {
  const out = { src: {}, used: [] }; for (const s of SECTIONS) { const r = composeSection(s, o); out[s] = r.text; if (r.text) out.src[s] = "auto"; out.used.push(...r.ids); }
  return out;
}
// How varied is a set of drafts? Used in tests and as a quick check that repeated use does not feel robotic.
export const distinctRatio = (texts) => (texts.length ? new Set(texts).size / texts.length : 1);
