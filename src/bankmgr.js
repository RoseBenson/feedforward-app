// Comment bank management: favourites, usage counts, edit, merge and delete your own comments, and bank packs you can share as a file
// or a link. Pure functions over the data. Packs are untrusted input and are rebuilt field by field.
import { LIMITS, KINDS, makeId, today } from "./core.js";
import { SKILLS } from "./rubrics.js";
import { toPayload, fromPayload } from "./pack.js";

export const PACK_APP = "feedforward-bank"; export const MAX_PACK = 200;
const str = (v, max) => (typeof v === "string" ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").slice(0, max) : "");
const isObj = (o) => o && typeof o === "object" && !Array.isArray(o);
export const norm = (t) => String(t ?? "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
const cleanSkill = (s) => (Object.hasOwn(SKILLS, s) ? s : "");

/** Rebuilds one comment from anything. Returns null when it is unusable. */
export function cleanComment(c) {
  if (!isObj(c)) return null; const text = str(c.text, LIMITS.comment).trim(); if (!text || !Object.hasOwn(KINDS, c.kind)) return null;
  return { kind: c.kind, skill: cleanSkill(c.skill), text, tags: (Array.isArray(c.tags) ? c.tags : []).slice(0, 6).map((t) => str(t, 20).trim()).filter(Boolean), subject: str(c.subject, 30).trim() };
}
/** A shareable pack of your own comments (all, or the chosen ids). Favourites, usage and ids stay private. */
export function makeBankPack(bank, { ids, name = "" } = {}) {
  const pick = bank.filter((b) => !ids || ids.includes(b.id)).slice(0, MAX_PACK).map(({ kind, skill, text, tags, subject }) => ({ kind, skill, text, tags, subject }));
  return { app: PACK_APP, v: 1, name: str(name, 60).trim(), comments: pick };
}
/** Checks a pack. Duplicates inside the pack are dropped; anything else wrong is counted, not trusted. */
export function validateBankPack(raw) {
  if (!isObj(raw) || raw.app !== PACK_APP || raw.v !== 1 || !Array.isArray(raw.comments)) return { ok: false, error: "This is not a Feedforward comment pack." };
  const seen = new Set(); const comments = []; let dropped = 0;
  for (const c of raw.comments.slice(0, MAX_PACK * 2)) { const k = cleanComment(c); const key = k && norm(k.text); if (!k || seen.has(key) || comments.length >= MAX_PACK) { dropped++; continue; } seen.add(key); comments.push(k); }
  if (!comments.length) return { ok: false, error: "There were no usable comments in this pack." };
  return { ok: true, name: str(raw.name, 60).trim(), comments, dropped: dropped + Math.max(0, raw.comments.length - MAX_PACK * 2) };
}
export function unpackBankFile(text) {
  if (typeof text !== "string" || text.length > 1_000_000) return { ok: false, error: "That file is too large to be a comment pack." };
  let raw; try { raw = JSON.parse(text); } catch { return { ok: false, error: "That file is not a Feedforward comment pack." }; } return validateBankPack(raw);
}
export const bankPackPayload = (pack, opts) => toPayload(pack, opts);
export async function unpackBankLink(payload) { const r = await fromPayload(payload, { what: "comment pack" }); return r.ok ? validateBankPack(r.value) : r; }
export const bankPackUrl = (base, payload) => `${String(base).replace(/#.*$/, "")}#/bankpack/${payload}`;
export const bankPayloadFromHash = (hash) => { const m = /^#\/bankpack\/([^/?]*)/.exec(String(hash)); return m ? m[1] : null; };
/** Adds the pack's comments to your bank with fresh ids, skipping any you already have (same words). Nothing is overwritten or removed. */
export function importBankPack(data, pack) {
  const have = new Set(data.bank.map((b) => norm(b.text))); const room = Math.max(0, LIMITS.bank - data.bank.length); const fresh = []; let dup = 0;
  for (const c of pack.comments) { if (have.has(norm(c.text))) { dup++; continue; } if (fresh.length >= room) break; have.add(norm(c.text)); fresh.push({ id: makeId(), ...c, fav: false, uses: 0, last: "" }); }
  return { data: { ...data, bank: [...data.bank, ...fresh] }, added: fresh.length, duplicates: dup };
}

// ---- favourites and use ----------------------------------------------------------------------------------------------------------
export const isFav = (data, c) => { const mine = data.bank.find((b) => b.id === c.id); return mine ? !!mine.fav : (data.bankMeta?.fav ?? []).includes(c.id); };
export function toggleFav(data, id) {
  const mine = data.bank.find((b) => b.id === id); if (mine) return { ...data, bank: data.bank.map((b) => (b.id === id ? { ...b, fav: !b.fav } : b)) };
  const fav = data.bankMeta?.fav ?? []; const next = fav.includes(id) ? fav.filter((x) => x !== id) : [...fav, id].slice(-LIMITS.favs); return { ...data, bankMeta: { ...data.bankMeta, fav: next } };
}
/** Counts that comments were composed into feedback or picked by hand. Your own comments also remember the last date. */
export function recordUse(data, ids) {
  if (!ids?.length) return data; const mine = new Set(data.bank.map((b) => b.id)); const uses = { ...(data.bankMeta?.uses ?? {}) }; let bank = data.bank;
  for (const id of ids) { if (mine.has(id)) bank = bank.map((b) => (b.id === id ? { ...b, uses: (b.uses ?? 0) + 1, last: today() } : b)); else if (typeof id === "string" && id.length < 40) uses[id] = (uses[id] ?? 0) + 1; }
  return { ...data, bank, bankMeta: { ...data.bankMeta, uses } };
}
export const useCount = (data, c) => (data.bank.find((b) => b.id === c.id)?.uses ?? data.bankMeta?.uses?.[c.id] ?? 0);
export function bankStats(data, builtin) {
  const mineUses = data.bank.reduce((s, b) => s + (b.uses ?? 0), 0); const bu = data.bankMeta?.uses ?? {}; const builtinUses = Object.values(bu).reduce((s, n) => s + n, 0);
  const top = [...data.bank.map((b) => ({ id: b.id, text: b.text, uses: b.uses ?? 0, mine: true })), ...Object.entries(bu).map(([id, n]) => ({ id, text: builtin.find((x) => x.id === id)?.text ?? "", uses: n, mine: false }))].filter((x) => x.uses > 0 && x.text).sort((a, b) => b.uses - a.uses || a.text.localeCompare(b.text)).slice(0, 5);
  return { mine: data.bank.length, favourites: data.bank.filter((b) => b.fav).length + (data.bankMeta?.fav ?? []).length, uses: mineUses + builtinUses, unusedMine: data.bank.filter((b) => !b.uses).length, top };
}

// ---- edit, merge, delete ---------------------------------------------------------------------------------------------------------------
export function editComment(data, id, patch) {
  const old = data.bank.find((b) => b.id === id); if (!old) return { ok: false, error: "That comment is not here.", data };
  const c = cleanComment({ kind: patch.kind ?? old.kind, skill: patch.skill ?? old.skill, text: patch.text ?? old.text, tags: patch.tags ?? old.tags, subject: patch.subject ?? old.subject }); if (!c) return { ok: false, error: "A comment needs some words and a kind.", data };
  return { ok: true, data: { ...data, bank: data.bank.map((b) => (b.id === id ? { ...b, ...c } : b)) } };
}
export const deleteComments = (data, ids) => ({ ...data, bank: data.bank.filter((b) => !ids.includes(b.id)), bankMeta: { ...data.bankMeta, fav: (data.bankMeta?.fav ?? []).filter((f) => !ids.includes(f)) } });
/** Merges several of your comments into the first: one wording (the first, unless you supply another), tags joined, use counts added, favourite if any was. */
export function mergeComments(data, ids, { text } = {}) {
  const items = ids.map((id) => data.bank.find((b) => b.id === id)).filter(Boolean); if (items.length < 2) return { ok: false, error: "Choose at least two comments to merge.", data };
  const [keep, ...rest] = items; const kindOk = items.every((b) => b.kind === keep.kind); if (!kindOk) return { ok: false, error: "Only comments of the same kind can be merged.", data };
  const merged = { ...keep, text: str(text ?? keep.text, LIMITS.comment).trim() || keep.text, tags: [...new Set(items.flatMap((b) => b.tags))].slice(0, 6), uses: items.reduce((s, b) => s + (b.uses ?? 0), 0), fav: items.some((b) => b.fav), last: items.map((b) => b.last).filter(Boolean).sort().at(-1) ?? "" };
  const drop = new Set(rest.map((b) => b.id)); return { ok: true, data: { ...data, bank: data.bank.filter((b) => !drop.has(b.id)).map((b) => (b.id === keep.id ? merged : b)) }, merged: rest.length + 1 };
}
const words = (t) => new Set(norm(t).split(" ").filter((w) => w.length > 2));
export const similarity = (a, b) => { const x = words(a), y = words(b); if (!x.size || !y.size) return 0; let n = 0; for (const w of x) if (y.has(w)) n++; return n / (x.size + y.size - n); };
/** Pairs of your own comments of the same kind that say nearly the same thing (word overlap of at least `min`), best candidates for merging. */
export function findDuplicates(bank, min = 0.7) {
  const out = []; for (let i = 0; i < bank.length; i++) for (let j = i + 1; j < bank.length; j++) { if (bank[i].kind !== bank[j].kind) continue; const s = similarity(bank[i].text, bank[j].text); if (s >= min) out.push({ a: bank[i].id, b: bank[j].id, similarity: Math.round(s * 100) / 100 }); }
  return out.sort((p, q) => q.similarity - p.similarity).slice(0, 20);
}
export function allTags(bank) { const m = new Map(); for (const b of bank) for (const t of b.tags) m.set(t, (m.get(t) ?? 0) + 1); return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])); }
