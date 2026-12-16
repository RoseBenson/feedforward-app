// Sharing without a server: an object is squeezed into text that fits after a # in a link ("c" plus deflated, or "p" plus plain).
// Everything that arrives this way is untrusted: it is size-limited before and after unpacking and rebuilt field by field by the caller.
export const MAX_HASH = 60000; export const MAX_JSON = 400000; export const MAX_FILE = 1_000_000;
const b64 = (bytes) => { let s = ""; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
const unb64 = (t) => Uint8Array.from(atob(t.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
export const canCompress = () => typeof CompressionStream === "function" && typeof DecompressionStream === "function";
async function pipe(bytes, stream, limit = Infinity) {
  const reader = new Blob([bytes]).stream().pipeThrough(stream).getReader(); const out = []; let n = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; n += value.length; if (n > limit) { await reader.cancel(); throw new RangeError("too large"); } out.push(value); }
  const all = new Uint8Array(n); let o = 0; for (const c of out) { all.set(c, o); o += c.length; } return all;
}
export async function toPayload(obj, { compress = true } = {}) {
  const json = new TextEncoder().encode(JSON.stringify(obj));
  if (compress && canCompress()) { try { return "c" + b64(await pipe(json, new CompressionStream("deflate-raw"))); } catch { /* use plain */ } }
  return "p" + b64(json);
}
/** The reverse. Size-limited before and after unpacking; never throws. Returns { ok, value } or { ok: false, error }. */
export async function fromPayload(payload, { maxHash = MAX_HASH, maxJson = MAX_JSON, what = "pack" } = {}) {
  const fail = (error) => ({ ok: false, error });
  if (typeof payload !== "string" || payload.length < 2) return fail(`This link has no ${what} in it.`);
  if (payload.length > maxHash) return fail(`This link is too big to be a ${what}, so it was not opened.`);
  if (!/^[cp][A-Za-z0-9_-]+$/.test(payload)) return fail(`This link is damaged: it has characters a ${what} never uses.`);
  let json;
  try {
    const bytes = unb64(payload.slice(1));
    if (payload[0] === "p") { if (bytes.length > maxJson) return fail("This link is too big to open."); json = bytes; }
    else { if (!canCompress()) return fail(`This browser cannot open compressed links. Ask for the ${what} as a file instead.`); json = await pipe(bytes, new DecompressionStream("deflate-raw"), maxJson); }
  } catch (e) { return fail(e instanceof RangeError ? `This link unpacks to far more than a ${what} should, so it was not opened.` : "This link is damaged or incomplete. Ask for it to be sent again."); }
  try { return { ok: true, value: JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(json)) }; } catch { return fail("This link is damaged or incomplete. Ask for it to be sent again."); }
}
