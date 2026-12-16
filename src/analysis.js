// Local text analysis. Pure functions, no DOM, no network. Everything here produces EVIDENCE for a teacher to look at:
// counts, readability, connectives, and prompts ("flags") with an explanation. Nothing is a judgement; the teacher accepts or ignores each one.
import { MISSPELLINGS, US_SPELLINGS, CONNECTIVES, WEAK_CONNECTIVES, WEAK_WORDS, STOP, SUBORDINATORS } from "./wordlists.js";

const WORD = /[A-Za-zÀ-ɏ]+(?:['’][A-Za-zÀ-ɏ]+)*/g;
const norm = (s) => s.replace(/’/g, "'").toLowerCase();
export const MAX_TEXT = 20000;

// What each kind of prompt is called, how it is drawn (never colour alone: each has its own underline style), and why it is raised.
export const KIND_INFO = {
  misspelling: { label: "Possible spelling", cat: "Spelling", style: "u-spell", why: "This word is on the list of commonly misspelled words bundled with Feedforward. It is not a full spellchecker, so check the word yourself." },
  apostrophe: { label: "Missing apostrophe", cat: "Spelling", style: "u-spell", why: "Contractions and short forms need an apostrophe where letters are missing." },
  "us-spelling": { label: "American spelling", cat: "Spelling", style: "u-style", why: "This is a valid American spelling. UK schools usually expect the British one." },
  homophone: { label: "Word that sounds alike", cat: "Spelling", style: "u-word", why: "Words that sound the same are easy to mix up. The surrounding words suggest a different one may be needed here." },
  "could-of": { label: "'of' for 'have'", cat: "Grammar", style: "u-word", why: "In speech 'could have' sounds like 'could of'. In writing it is always 'have'." },
  "capital-after-stop": { label: "Capital letter needed", cat: "Punctuation", style: "u-punct", why: "A new sentence begins with a capital letter." },
  "lone-i": { label: "Capital 'I'", cat: "Punctuation", style: "u-punct", why: "The pronoun 'I' is always a capital letter." },
  "double-space": { label: "Double space", cat: "Punctuation", style: "u-punct", why: "Two spaces in a row. One space is enough between words." },
  "comma-splice": { label: "Possible comma splice", cat: "Punctuation", style: "u-punct", why: "A comma may be joining two complete sentences. A full stop, a semicolon, or a joining word such as 'and' or 'because' would be stronger. This is a heuristic and can be wrong." },
  "no-end-punct": { label: "Missing end punctuation", cat: "Punctuation", style: "u-punct", why: "This paragraph does not end with a full stop, question mark or exclamation mark." },
  "repeated-adjacent": { label: "Repeated word", cat: "Grammar", style: "u-word", why: "The same word appears twice in a row, which is often a slip." },
  starter: { label: "Same sentence opener", cat: "Style", style: "u-style", why: "Several sentences begin with the same word. Varying the openings usually reads better." },
  repeat: { label: "Overused word", cat: "Style", style: "u-style", why: "This content word comes up often. A synonym, a pronoun or a rephrase might help." },
  "weak-word": { label: "Vague word", cat: "Vocabulary", style: "u-style", why: "A very general word. A more precise choice often makes the writing sharper." },
  "long-sentence": { label: "Very long sentence", cat: "Grammar", style: "u-word", why: "A sentence this long may be hard to follow, or may be several sentences run together." },
};

// ---- basics ---------------------------------------------------------------------------------------------------
export function tokenise(text) { const out = []; let m; WORD.lastIndex = 0; while ((m = WORD.exec(text))) out.push({ w: m[0], l: norm(m[0]), start: m.index, end: m.index + m[0].length }); return out; }

const ABBR = new Set(["mr", "mrs", "ms", "dr", "st", "prof", "etc", "eg", "ie", "vs", "no", "fig", "approx"]);
export function splitSentences(text) {
  const out = []; let from = 0; const re = /[.!?]+["”’')\]]*(?=\s|$)|\n+/g; let m;
  const push = (a, b, terminated) => { const seg = text.slice(a, b); const lead = seg.length - seg.trimStart().length; const body = seg.trim(); if (body && /[A-Za-z0-9]/.test(body)) out.push({ start: a + lead, end: a + lead + body.length, text: body, terminated }); };
  while ((m = re.exec(text))) {
    if (m[0][0] === "." ) { const before = /([A-Za-z]+)$/.exec(text.slice(Math.max(0, m.index - 6), m.index)); if (before && (ABBR.has(before[1].toLowerCase()) || (before[1].length === 1 && /^[A-Z]$/.test(before[1])))) continue; }
    const hard = m[0][0] === "\n"; push(from, hard ? m.index : m.index + m[0].length, !hard && /[.!?]/.test(m[0])); from = m.index + m[0].length;
  }
  push(from, text.length, false); return out;
}
export function splitParagraphs(text) {
  const out = []; const re = /[^\n]+/g; let m; while ((m = re.exec(text))) { const body = m[0].trim(); if (!body) continue; const lead = m[0].length - m[0].trimStart().length; out.push({ start: m.index + lead, end: m.index + lead + body.length, text: body }); } return out;
}
export function syllables(word) {
  const w = word.toLowerCase().replace(/[^a-z]/g, ""); if (!w) return 0; if (w.length <= 3) return 1;
  const m = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "").replace(/^y/, "").match(/[aeiouy]{1,2}/g); return Math.max(1, m ? m.length : 1);
}
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const sd = (a) => { if (a.length < 2) return 0; const m = mean(a); return Math.sqrt(mean(a.map((x) => (x - m) ** 2))); };
const round = (n, d = 1) => Math.round(n * 10 ** d) / 10 ** d;

export function readability(words, sentences, syl) {
  if (!words || !sentences) return { grade: 0, ease: 0, readingAge: 0, label: "Too short to measure" };
  const grade = Math.max(0, Math.min(18, 0.39 * (words / sentences) + 11.8 * (syl / words) - 15.59)); const ease = Math.max(0, Math.min(100, 206.835 - 1.015 * (words / sentences) - 84.6 * (syl / words)));
  return { grade: round(grade), ease: round(ease, 0), readingAge: round(grade + 5, 0), label: words < 40 ? "Short text: treat as a rough guide" : "Indicative only" };
}
// moving-average type-token ratio: steadier than a plain ratio when texts differ in length
export function mattr(lowers, win = 50) {
  if (lowers.length < win) return lowers.length ? new Set(lowers).size / lowers.length : 0; let sum = 0, n = 0;
  for (let i = 0; i + win <= lowers.length; i++) { sum += new Set(lowers.slice(i, i + win)).size / win; n++; } return sum / n;
}
export function findConnectives(text) {
  const low = norm(text); const items = []; for (const [type, list] of Object.entries(CONNECTIVES)) for (const p of list) items.push({ type, p });
  items.sort((a, b) => b.p.length - a.p.length); const used = []; const byType = {}; const where = [];
  for (const { type, p } of items) {
    const re = new RegExp(`(?<![a-z'])${p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![a-z'])`, "g"); let m;
    while ((m = re.exec(low))) { const a = m.index, b = a + p.length; if (used.some(([x, y]) => a < y && b > x)) continue; used.push([a, b]); (byType[type] ??= {})[p] = (byType[type][p] ?? 0) + 1; where.push({ type, phrase: p, start: a, end: b }); }
  }
  const counts = Object.fromEntries(Object.keys(CONNECTIVES).map((t) => [t, Object.values(byType[t] ?? {}).reduce((a, b) => a + b, 0)]));
  const strong = where.filter((x) => !WEAK_CONNECTIVES.has(x.phrase)).length; const kinds = Object.keys(counts).filter((t) => counts[t] > 0).length;
  return { byType, counts, total: where.length, strong, kinds, missing: Object.keys(counts).filter((t) => counts[t] === 0), where };
}

// ---- prompts --------------------------------------------------------------------------------------------------
const cap = (s, like) => (like[0] === like[0].toUpperCase() && like[0] !== like[0].toLowerCase() ? s[0].toUpperCase() + s.slice(1) : s);
const mk = (kind, start, end, text, msg, suggest = [], note = "") => ({ key: `${kind}|${start}|${text.toLowerCase()}`, kind, cat: KIND_INFO[kind].cat, start, end, text, msg, suggest, note: note || msg });

// context rules for words that sound alike: [word, words that may follow, words that may precede, suggestion, explanation]
const HOMO = [
  ["your", ["going", "welcome", "right", "wrong", "not", "very", "so", "being", "doing", "always", "never", "really", "too", "all", "just", "a", "an", "the", "only", "still", "also", "sure", "correct", "late"], null, "you're", "'You're' means 'you are'; 'your' shows something belongs to you."],
  ["you're", ["own", "house", "friend", "friends", "family", "work", "teacher", "school", "mum", "dad", "car", "name", "opinion", "life", "parents", "turn", "idea"], null, "your", "Here something belongs to 'you', so 'your' is needed ('you're' means 'you are')."],
  ["its", ["a", "an", "the", "been", "not", "very", "so", "too", "really", "just", "only", "clear", "true", "important", "easy", "hard", "obvious", "likely", "possible", "worth", "time", "going", "getting", "about", "my", "your", "his", "her", "our", "also", "always", "never"], null, "it's", "'It's' is short for 'it is' or 'it has'. 'Its' shows that something belongs to it."],
  ["it's", ["own", "way", "purpose", "colour", "size", "shape", "name", "surface", "habitat", "tail", "head", "home", "nest", "food", "owner", "leg", "legs", "eyes", "fur", "job", "role", "effect", "meaning"], null, "its", "Here something belongs to 'it', so 'its' without an apostrophe is needed."],
  ["their", ["is", "are", "was", "were", "will", "would", "has", "have", "had", "a", "an", "the", "not", "very", "so", "too", "being", "going", "always", "never", "really", "no", "lots", "some", "many"], ["over", "from", "is", "was", "are"], "there", "'There' points to a place or begins a statement ('there is'); 'their' means belonging to them. If 'they are' is meant, it is 'they're'."],
  ["there", ["own", "house", "friends", "friend", "family", "parents", "names", "name", "work", "way", "lives", "home", "country", "opinion", "opinions", "points", "point", "teacher", "teachers", "school", "voices", "future", "best", "choice", "children", "pets", "bikes", "books", "homework"], ["in", "of", "by", "to", "for", "on", "with", "and", "all"], "their", "Here something belongs to 'them', so 'their' is needed."],
  ["they're", ["own", "house", "friends", "family", "parents", "names", "work", "way", "lives", "home", "country", "opinion", "school"], null, "their", "'They're' means 'they are'. Belonging to them is 'their'."],
  ["there", ["going", "being", "doing", "not", "very", "so", "always", "never", "really", "too", "all", "just", "still", "also", "both"], ["if", "because", "as", "and", "when", "so", "but", "that"], "they're", "'They're' means 'they are'. 'There' is for places and 'there is/are'."],
  ["to", ["much", "many", "late", "early", "big", "small", "long", "hard", "easy", "good", "bad", "few", "often", "soon", "busy", "tired", "expensive", "difficult", "short", "loud", "quiet", "slow", "fast", "cold", "hot", "warm", "heavy", "far", "wet", "dark", "bright", "noisy", "tight", "crowded", "scared", "dangerous", "complicated"], null, "too", "'Too' means 'as well' or 'more than is wanted'. 'To' goes before a verb or a place."],
  ["too", ["be", "go", "do", "make", "have", "get", "see", "take", "find", "help", "give", "say", "use", "stop", "keep", "try", "show", "live", "work", "play", "become", "look", "know", "ensure", "improve", "build", "buy"], ["want", "wants", "wanted", "need", "needs", "needed", "like", "likes", "going", "have", "has", "had", "able", "how", "ought", "used", "try", "trying", "seems", "hope", "forced", "allowed", "decide", "decided"], "to", "Before a verb the word is 'to'. 'Too' means 'also' or 'excessively'."],
  ["then", [], ["more", "less", "better", "worse", "bigger", "smaller", "rather", "other", "older", "younger", "faster", "slower", "greater", "fewer", "larger", "taller", "easier", "harder", "higher", "lower", "longer", "shorter", "healthier", "safer", "cheaper", "louder"], "than", "Comparisons use 'than'. 'Then' is about time or order."],
  ["effect", ["the", "their", "our", "many", "people", "everyone", "us", "them", "her", "him", "my", "your", "his", "children", "pupils", "students", "how", "whether", "all", "every", "each"], ["will", "would", "can", "could", "may", "might", "to", "not", "also", "it", "which", "that", "does", "did", "doesn't", "didn't", "don't"], "affect", "'Affect' is usually the verb (to have an influence on); 'effect' is usually the noun (a result)."],
  ["affect", [], ["the", "an", "a", "no", "any", "this", "that", "its", "their", "negative", "positive", "lasting", "big", "huge", "major", "side", "main", "great", "real"], "effect", "'Effect' is usually the noun (a result); 'affect' is usually the verb (to influence)."],
  ["loose", [], ["to", "will", "would", "could", "might", "not", "don't", "doesn't", "didn't", "cannot", "can't", "may", "should", "must", "always", "often", "never", "easily", "quickly"], "lose", "'Lose' (one 'o') means to fail to keep something; 'loose' means not tight."],
  ["where", [], ["we", "you", "they", "there", "people", "children", "pupils", "who", "these", "those", "students", "teachers", "then"], "were", "'Were' is the past of 'are'. 'Where' is about places."],
  ["quiet", ["a", "an", "good", "bit", "lot", "often", "well", "different", "likely", "sure", "few", "many", "important", "common", "difficult", "possible", "clear"], ["is", "was", "it's", "isn't", "not", "very", "pretty", "fairly"], "quite", "'Quite' means fairly or completely; 'quiet' means making little noise."],
];
const HOMO_USED = HOMO;

function homophones(toks, text) {
  const flags = [];
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i], w = t.l, next = toks[i + 1]?.l ?? "", prev = toks[i - 1]?.l ?? "";
    if (["could", "would", "should", "must", "might", "may"].includes(prev) && w === "of") { flags.push(mk("could-of", t.start, t.end, t.w, `'${prev} of' should be '${prev} have'.`, ["have"], `Careful: it is "${prev} have", never "${prev} of".`)); continue; }
    for (const [word, follows, precedes, sug, why] of HOMO_USED) {
      if (w !== word) continue;
      const okNext = follows?.length ? follows.includes(next) : false; const okPrev = precedes?.length ? precedes.includes(prev) : false;
      if (okNext || okPrev) {
        // keep false alarms down for the commonest valid pairs
        if (word === "to" && /^(the|a)$/.test(next)) continue; if (word === "their" && (prev === "over" || prev === "from") && ["a", "an", "the"].includes(next)) { /* "over their the"? rare */ }
        if (word === "there" && okNext === false && okPrev && ["all", "and"].includes(prev)) continue;
        flags.push(mk("homophone", t.start, t.end, t.w, `Check '${t.w}': did you mean '${cap(sug, t.w)}'? ${why}`, [cap(sug, t.w)], `Check "${t.w}": I think you need "${sug}" here. ${why}`));
        break;
      }
    }
  }
  return flags;
}

function spelling(toks) {
  const out = [];
  for (const t of toks) {
    const l = t.l; if (l.length < 2) continue;
    if (US_SPELLINGS[l]) { out.push(mk("us-spelling", t.start, t.end, t.w, `'${t.w}' is the American spelling; the British spelling is '${cap(US_SPELLINGS[l], t.w)}'.`, [cap(US_SPELLINGS[l], t.w)], `In British English this is spelt "${US_SPELLINGS[l]}".`)); continue; }
    const fix = MISSPELLINGS[l]; if (!fix) continue; const apostrophe = fix.includes("'") && !l.includes("'");
    if (apostrophe) out.push(mk("apostrophe", t.start, t.end, t.w, `'${t.w}' needs an apostrophe: '${cap(fix, t.w)}'.`, [cap(fix, t.w)], `Apostrophe needed: "${fix}". It shows where letters are missing.`));
    else out.push(mk("misspelling", t.start, t.end, t.w, `'${t.w}' may be misspelled; the usual spelling is '${cap(fix, t.w)}'.`, [cap(fix, t.w)], `Check the spelling of "${t.w}". Look, say, cover, write, check: it is "${fix}".`));
  }
  return out;
}

const LEAD_ADVERBIALS = new Set("in on at for during with by from of without within according finally firstly secondly thirdly however therefore moreover furthermore also then now today yesterday personally honestly overall instead meanwhile sometimes usually often recently luckily sadly unfortunately obviously clearly basically generally eventually later next first second third lastly certainly".split(" "));
const SUBJ = "he|she|it|they|we|i|you|there|this|that|these|those|people|everyone|children|pupils|students|teachers|schools";
const SPLICE = new RegExp(`,\\s+(${SUBJ})\\s+(is|are|was|were|has|have|had|can|could|will|would|should|do|does|did|must|might|may|[a-z]+ed|[a-z]{3,}s)\\b`, "gi");
function punctuation(text, sents, paras) {
  const out = [];
  // capital after a full stop, and at the very start
  sents.forEach((s, i) => {
    const first = /[A-Za-z]/.exec(s.text); if (!first) return; const at = s.start + first.index; const ch = text[at];
    if (ch !== ch.toLowerCase() || /[0-9]/.test(s.text.slice(0, first.index))) return; if (first.index > 2) return; // lower case start: skip text such as "(a)" lists
    const word = /^[A-Za-z']+/.exec(text.slice(at))?.[0] ?? ch; if (word === "i" || /^i'/.test(word)) return; // reported as the pronoun I
    const prevEnded = i === 0 || sents[i - 1].terminated || /\n/.test(text.slice(sents[i - 1].end, s.start));
    if (prevEnded) out.push(mk("capital-after-stop", at, at + word.length, word, i === 0 ? "The text starts with a lower-case letter." : "A new sentence starts with a lower-case letter.", [cap(word, "A")], "Capital letter needed to start this sentence."));
  });
  for (const m of text.matchAll(/(?<![A-Za-z'’])i(?=$|[^A-Za-z]|'[a-z])(?:'(?:m|ll|ve|d))?/g)) { const w = m[0]; out.push(mk("lone-i", m.index, m.index + w.length, w, `'${w}' should have a capital: '${"I" + w.slice(1)}'.`, ["I" + w.slice(1)], "The word “I” always has a capital letter.")); }
  for (const m of text.matchAll(/(?<=\S)( {2,})(?=\S)/g)) out.push(mk("double-space", m.index, m.index + m[1].length, m[1], "There are two spaces in a row here.", ["one space"], "Just one space between words."));
  for (const s of sents) { // comma splices, heuristically
    SPLICE.lastIndex = 0; let m;
    while ((m = SPLICE.exec(s.text))) {
      const before = s.text.slice(0, m.index).split(/[;:,]/).pop().trim().split(/\s+/).filter(Boolean); // the clause just before this comma
      if (before.length < 3) continue; const lead = norm(before[0].replace(/[^A-Za-z']/g, ""));
      if (SUBORDINATORS.has(lead) || LEAD_ADVERBIALS.has(lead)) continue;
      if (/\b(and|but|or|so|yet|because|which|who)\s*$/i.test(s.text.slice(0, m.index))) continue;
      const a = s.start + m.index; out.push(mk("comma-splice", a, a + m[0].replace(/\s+\S+$/, "").length, m[0].replace(/\s+\S+$/, ""), "This comma may be joining two complete sentences (a comma splice).", ["full stop", "semicolon", "'and' or 'because'"], "Comma splice? Two full sentences are joined by a comma. Try a full stop, a semicolon, or a joining word."));
    }
  }
  for (const p of paras) { // missing end punctuation
    const wc = (p.text.match(WORD) ?? []).length; if (wc < 5 || /[.!?…"”')]$/.test(p.text) || /[,:]$/.test(p.text)) continue;
    const last = /[A-Za-z0-9À-ɏ']+$/.exec(p.text); if (!last) continue; const a = p.start + last.index;
    out.push(mk("no-end-punct", a, p.end, last[0], "This paragraph ends without a full stop, question mark or exclamation mark.", ["."], "End punctuation missing here."));
  }
  return out;
}

function styleFlags(text, toks, sents) {
  const out = [];
  for (let i = 1; i < toks.length; i++) if (toks[i].l === toks[i - 1].l && !["had", "that", "very"].includes(toks[i].l) && /^\s+$/.test(text.slice(toks[i - 1].end, toks[i].start))) out.push(mk("repeated-adjacent", toks[i - 1].start, toks[i].end, text.slice(toks[i - 1].start, toks[i].end), `'${toks[i].w}' appears twice in a row.`, [toks[i].w], `Repeated word: "${toks[i].w} ${toks[i].w}".`));
  // overused starters
  const starts = sents.map((s) => { const m = /[A-Za-z']+/.exec(s.text); return m ? { l: norm(m[0]), at: s.start + m.index, w: m[0] } : null; }).filter(Boolean);
  const sc = {}; for (const s of starts) sc[s.l] = (sc[s.l] ?? 0) + 1;
  if (starts.length >= 5) for (const s of starts) if (sc[s.l] >= 3 && sc[s.l] / starts.length >= 0.25 && !["dear"].includes(s.l)) out.push(mk("starter", s.at, s.at + s.w.length, s.w, `${sc[s.l]} of ${starts.length} sentences begin with '${s.w}'.`, ["a different opening"], `Lots of sentences start with "${s.w}". Try varying how you begin them.`));
  // overused content words: flag the occurrences from the fourth onwards
  const counts = {}; for (const t of toks) if (t.l.length >= 4 && !STOP.has(t.l)) (counts[t.l] ??= []).push(t);
  const limit = Math.max(5, Math.ceil(toks.length * 0.035));
  for (const [w, arr] of Object.entries(counts)) if (arr.length >= limit) for (const t of arr.slice(3)) out.push(mk("repeat", t.start, t.end, t.w, `'${w}' is used ${arr.length} times in this text.`, ["a synonym", "a pronoun"], `You use "${w}" ${arr.length} times. Can you vary it?`));
  // vague words, capped so the page stays calm
  let weak = 0; const low = norm(text);
  for (const [w, alts] of Object.entries(WEAK_WORDS)) {
    const re = new RegExp(`(?<![a-z'])${w}(?![a-z'])`, "g"); let m;
    while ((m = re.exec(low)) && weak < 12) { weak++; out.push(mk("weak-word", m.index, m.index + w.length, text.slice(m.index, m.index + w.length), `'${w}' is a general word. Stronger choices: ${alts.slice(0, 3).join(", ")}.`, alts, `"${w}" is vague. Could you use something more precise, such as ${alts.slice(0, 3).join(", ")}?`)); }
  }
  for (const s of sents) { const n = (s.text.match(WORD) ?? []).length; if (n > 40) out.push(mk("long-sentence", s.start, s.end, s.text.slice(0, 40), `This sentence is ${n} words long.`, ["split it into two or three sentences"], `This sentence is ${n} words long. Could it be split up?`)); }
  return out;
}

// ---- the whole analysis -----------------------------------------------------------------------------------------
export function analyse(input) {
  const text = String(input ?? "").slice(0, MAX_TEXT); const toks = tokenise(text); const sents = splitSentences(text); const paras = splitParagraphs(text);
  const words = toks.length; const syl = toks.reduce((n, t) => n + syllables(t.w), 0); const lowers = toks.map((t) => t.l);
  const lens = sents.map((s) => toks.filter((t) => t.start >= s.start && t.end <= s.end).length).filter((n) => n > 0);
  const types = new Set(lowers).size; const spread = sd(lens);
  const stats = {
    words, sentences: sents.length, paragraphs: paras.length, chars: text.length, avgSentence: round(mean(lens)), longest: Math.max(0, ...lens), shortest: lens.length ? Math.min(...lens) : 0,
    sentenceSd: round(spread), shortSentences: lens.filter((n) => n <= 6).length, longSentences: lens.filter((n) => n >= 25).length, lengths: lens,
    variety: words < 30 ? "Too short to say" : spread < 3 ? "Quite uniform" : spread < 5.5 ? "Some variety" : "Good variety",
    types, ttr: words ? round(types / words, 2) : 0, mattr: round(mattr(lowers), 2), longWordPct: words ? round((100 * toks.filter((t) => t.w.length >= 7).length) / words, 0) : 0,
    avgWordLength: words ? round(toks.reduce((n, t) => n + t.w.length, 0) / words, 1) : 0, ...readability(words, lens.length, syl),
  };
  stats.rangeLabel = words < 40 ? "Too short to say" : stats.mattr >= 0.78 ? "Wide range" : stats.mattr >= 0.68 ? "Typical range" : "Fairly repetitive";
  const sc = {}; for (const s of sents) { const m = /[A-Za-z']+/.exec(s.text); if (m) sc[norm(m[0])] = (sc[norm(m[0])] ?? 0) + 1; }
  const starters = Object.entries(sc).filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).map(([word, count]) => ({ word, count }));
  const rc = {}; for (const t of toks) if (t.l.length >= 4 && !STOP.has(t.l)) rc[t.l] = (rc[t.l] ?? 0) + 1;
  const repeats = Object.entries(rc).filter(([, n]) => n >= 3).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([word, count]) => ({ word, count }));
  const conn = findConnectives(text);
  const flags = [...spelling(toks), ...homophones(toks, text), ...punctuation(text, sents, paras), ...styleFlags(text, toks, sents)].sort((a, b) => a.start - b.start || a.end - b.end);
  const seen = new Set(); const unique = flags.filter((f) => (seen.has(f.key) ? false : seen.add(f.key)));
  // paragraph structure: an observation, not a flag
  const para = paras.map((p) => ({ start: p.start, end: p.end, words: (p.text.match(WORD) ?? []).length, sentences: sents.filter((s) => s.start >= p.start && s.end <= p.end).length }));
  const notes = [];
  if (words >= 80 && para.length === 1) notes.push("The writing is one block. Paragraphs would help the reader follow the shape of it.");
  if (para.some((p) => p.words > 150)) notes.push("At least one paragraph is over 150 words, so it may be covering more than one idea.");
  if (para.length >= 3 && para.every((p) => p.sentences <= 1)) notes.push("Every paragraph is a single sentence; ideas may need developing.");
  const last = para[para.length - 1]; const lastText = last ? text.slice(last.start, last.end).toLowerCase() : "";
  const closes = para.length >= 2 && (/(in conclusion|to conclude|to sum up|overall|in summary|for these reasons|i hope|i urge|i look forward|yours|thank you|finally)/.test(lastText));
  if (para.length >= 2) notes.push(closes ? "The final paragraph uses closing language." : "The final paragraph does not use obvious closing language (a conclusion or sign-off).");
  if (conn.total === 0 && words >= 40) notes.push("No connectives from the bundled list were found, so links between ideas may be implicit.");
  else if (conn.kinds <= 2 && words >= 80) notes.push(`Connectives come from only ${conn.kinds} of 8 groups; a wider range may help reasoning.`);
  return { text, stats, starters, repeats, connectives: conn, paragraphs: para, structureNotes: notes, flags: unique, flagCounts: countBy(unique, "kind") };
}
export const countBy = (arr, k) => arr.reduce((o, x) => ((o[x[k]] = (o[x[k]] ?? 0) + 1), o), {});

// Flags the teacher has not ignored (accepted ones stay). `states` maps flag key to "ignored" | "accepted".
export const liveFlags = (flags, states = {}) => flags.filter((f) => states[f.key] !== "ignored");

// Find the first place a quotation appears, for attaching a margin note by typing the words it refers to.
export function locate(text, quote, from = 0) {
  const q = String(quote ?? "").trim(); if (!q) return null; let i = text.indexOf(q, from); if (i < 0) i = text.toLowerCase().indexOf(q.toLowerCase(), from); if (i < 0 && from) return locate(text, q, 0);
  return i < 0 ? null : { start: i, end: i + q.length };
}
