// The marking run: an ordered queue for a class set, a per-pupil timer (kept on this device only), a pace estimate and a gentle
// prompt to take a break. Pure functions over the data; the view supplies the clock. Nothing here is sent anywhere or shown to pupils.
import { classById, getRecord, putRecord, isMarked, recordId } from "./core.js";

export const fmtClock = (s) => { s = Math.max(0, Math.round(s)); const m = Math.floor(s / 60); return `${m}:${String(s % 60).padStart(2, "0")}`; };
export const fmtMins = (s) => { const m = Math.round(s / 60); return m < 1 ? "under a minute" : m === 1 ? "about a minute" : m < 90 ? `about ${m} minutes` : `about ${Math.floor(m / 60)} h ${m % 60} min`; };
/** Counts elapsed time only while the teacher is active: gaps longer than idleMs (a lunch break, a phone call) add nothing. */
export const countable = (elapsedMs, idleMs = 90000) => (elapsedMs > 0 && elapsedMs <= idleMs ? elapsedMs / 1000 : 0);

export const runFor = (d, aid) => d.runs?.[aid] ?? null;
const order = (d, a) => { const c = classById(d, a.classId); const ids = new Set(c?.pupils.map((p) => p.id)); const saved = (runFor(d, a.id)?.order ?? []).filter((id) => ids.has(id)); const rest = (c?.pupils ?? []).map((p) => p.id).filter((id) => !saved.includes(id)); return [...saved, ...rest]; };
/** Starts (or resumes) a run. Resuming keeps the saved queue and time. */
export function startRun(d, aid, now = new Date().toISOString()) {
  const a = d.assignments.find((x) => x.id === aid); if (!a) return d; const prev = runFor(d, aid);
  return { ...d, runs: { ...d.runs, [aid]: { started: prev?.started || now, lastAt: now, secs: prev?.secs ?? 0, breaks: prev?.breaks ?? 0, on: true, order: order(d, a) } } };
}
export const stopRun = (d, aid) => (runFor(d, aid) ? { ...d, runs: { ...d.runs, [aid]: { ...d.runs[aid], on: false } } } : d);
/** The queue: every pupil in order with a status and the time spent. */
export function queue(d, a) {
  const c = classById(d, a.classId); const pupils = new Map((c?.pupils ?? []).map((p) => [p.id, p])); let seenCurrent = false;
  return order(d, a).map((id) => { const p = pupils.get(id); const rec = d.records.find((r) => r.id === recordId(a.id, id)); const done = isMarked(rec); const state = done ? "done" : !seenCurrent ? ((seenCurrent = true), "next") : "todo"; return { pupil: p, state, secs: rec?.secs ?? 0, hasText: !!rec?.text?.trim() }; }).filter((x) => x.pupil);
}
/** The next unmarked pupil after `afterId` in run order, wrapping round; null when everyone is marked. */
export function nextInRun(d, a, afterId) {
  const q = queue(d, a); const i = q.findIndex((x) => x.pupil.id === afterId); const rot = [...q.slice(i + 1), ...q.slice(0, i + 1)]; return rot.find((x) => x.state !== "done" && x.pupil.id !== afterId)?.pupil ?? null;
}
/** Adds seconds to a pupil's record and to the run, capped so a stray timer cannot record a day. */
export function addSecs(d, aid, pid, secs, now = new Date().toISOString()) {
  const s = Math.max(0, Math.min(600, secs)); if (!s) return d; const rec = getRecord(d, aid, pid); let out = putRecord(d, { ...rec, secs: Math.min(86400, (rec.secs ?? 0) + s), updated: rec.updated });
  if (out.runs?.[aid]) out = { ...out, runs: { ...out.runs, [aid]: { ...out.runs[aid], secs: out.runs[aid].secs + s, lastAt: now } } }; return out;
}
/** Pace: the average seconds per finished pupil that has a recorded time, and what that suggests for the rest. Null until two are timed. */
export function pace(d, a) {
  const q = queue(d, a); const timed = q.filter((x) => x.state === "done" && x.secs >= 20); const left = q.filter((x) => x.state !== "done").length; const done = q.filter((x) => x.state === "done").length;
  if (timed.length < 2) return { avg: null, left, done, total: q.length, etaSecs: null, text: left ? "Mark two pupils to see a pace estimate." : "Everyone is marked." };
  const avg = timed.reduce((s, x) => s + x.secs, 0) / timed.length; const eta = Math.round(avg * left);
  return { avg: Math.round(avg), left, done, total: q.length, etaSecs: eta, text: left ? `${fmtClock(avg)} per pupil so far, so ${fmtMins(eta)} for the other ${left}.` : "Everyone is marked." };
}
/** True when it is time to suggest a break: the active time since the last one has reached the teacher's chosen number of minutes. */
export const breakDue = (sinceBreakSecs, breakMins = 40) => sinceBreakSecs >= Math.max(10, breakMins) * 60;
export const BREAK_MESSAGE = (secs) => `You have been marking for ${fmtMins(secs)}. A short break helps you stay fair and accurate, and the next pupil deserves the same attention as the first.`;
