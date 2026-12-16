// Motion that adds delight without getting in the way. All decoration, skipped when the device asks for reduced motion.
export const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
// Animate a number up to its target (used on the desk counters).
export function countUp(el) {
  const target = Number(el.dataset.count); if (!Number.isFinite(target) || reduced() || target < 2) { el.textContent = String(target); return; }
  const start = performance.now(), dur = 700; const tick = (t) => { const p = Math.min(1, (t - start) / dur); el.textContent = String(Math.round(target * (1 - Math.pow(1 - p, 3)))); if (p < 1) requestAnimationFrame(tick); }; requestAnimationFrame(tick);
}
// A short burst of red-pen ticks, for completing a class set.
export function ticks(el) {
  if (!el || reduced()) return; const r = el.getBoundingClientRect(); const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  for (let i = 0; i < 14; i++) { const a = (Math.PI * 2 * i) / 14, dist = 50 + ((i * 29) % 60); const s = document.createElement("span"); s.className = "tick-pop"; s.setAttribute("aria-hidden", "true"); s.textContent = "✓"; s.style.cssText = `left:${cx}px;top:${cy}px;--dx:${Math.round(Math.cos(a) * dist)}px;--dy:${Math.round(Math.sin(a) * dist)}px;--rot:${(i * 47) % 60 - 30}deg`; document.body.append(s); setTimeout(() => s.remove(), 1200); }
}
