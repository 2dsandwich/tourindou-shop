// Japanese line breaking: browsers break Japanese between any two characters, which splits
// words (小鯛|焼, 陌草|園). We find phrase boundaries (文節: a word plus its particles) at build
// time and mark them with <wbr>; the CSS sets `word-break: keep-all` on Japanese text, so
// lines break only at those marks, at spaces and after punctuation.
//
// Phrases come from Node's built-in word segmenter (Intl.Segmenter), whose words are too
// small on their own, joined with a few rules: kanji/katakana/latin runs stay together,
// and a break is allowed after a particle, a verb or adjective ending, or punctuation.
// A ・ between kana or kanji joins names (小豆・抹茶): never a break after it, so a name group stays one unit;
// the group may break before a 作品 / 展 suffix instead (小豆・抹茶・柚子|展).

const seg = new Intl.Segmenter('ja', { granularity: 'word' });

const CJK = /[぀-ヿ㐀-鿿豈-﫿々〆ヵヶ]/;
const isHira = (c) => /[ぁ-ゟ]/.test(c);
const isWordChar = (c) => /[゠-ヿ㐀-鿿豈-﫿々〆ヵヶA-Za-z0-9０-９Ａ-ｚ]/.test(c);
// Never start a line with these, never end a line with OPEN.
const NO_START = /^[、。､｡，．,.)）」』】〕〉》！？!?：:；;・ー…ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮヵヶ〜～]/;
const OPEN = /[（(「『【〔〈《]$/;
const PUNCT_END = /[、。､｡，．,.!！?？：:；;・）)」』】〕〉》\s]$/;
// Hiragana tokens after which a new phrase may start.
const PARTICLES = new Set(['の', 'を', 'に', 'は', 'が', 'で', 'と', 'へ', 'も', 'や', 'か', 'から', 'まで',
  'ので', 'には', 'では', 'とは', 'にも', 'でも', 'との', 'への', 'による', 'によって', 'として', 'について',
  'です', 'ます', 'でした', 'ました', 'ください', 'ません', 'など', 'ね', 'よ']);
const VERB_END = /[るたいくしうすてばずだな]$/;
const PREFIX = new Set(['お', 'ご', '御']);
// Kana and kanji, without ・ (U+30FB).
const L = '[\\u3041-\\u309f\\u30a0-\\u30fa\\u30fc-\\u30ff\\u3400-\\u9fff\\uf900-\\ufaff々〆]';
const JOIN_END = new RegExp(`${L}・$`), JOINED = new RegExp(`${L}・${L}`), JOIN = new RegExp(`${L}・(${L})`, 'g');

// A closing bracket stays with the character before it: with overflow-wrap: anywhere, Safari puts the ） of 。） on a line of its own.
const CLOSE = /(?:[\d.,:]*[^\s<>;、。､｡])?[、。､｡]*[）」』】！？]+[、。､｡]*[ぁ-ん]?/g;
// ... and an opening one with what follows: a line may otherwise end in （ where such a span begins.
const OPENED = /([（(「『【〔〈《]+)<span class="nw">/g;

// Safari also breaks after an opening bracket, and inside 1,231 or 8:00.
const OPENS = /([（(「『【〔〈《]+)([A-Za-z0-9]+|[^\s<（(「『【〔〈《])/g, NUMBER = /[￥¥]?\d+(?:[-.,:：～][￥¥]?\d+)+(?:[円日時人年分本種個]|[a-z]+)?/g, nw = '<span class="nw">$&</span>';

// phrase: the phrase so far, up to and including prev.
function breakBefore(prev, cur, phrase) {
  if (!prev || !cur.trim() || !prev.trim()) return false;      // spaces already allow a break
  if (NO_START.test(cur) || OPEN.test(prev)) return false;
  if (/\d[:：.／/]$/.test(prev) && /^\d/.test(cur)) return false;  // 9:30, 2026.10.31, 10/31
  if (JOIN_END.test(phrase) && new RegExp(`^${L}`).test(cur)) return false;  // 小豆・|抹茶
  if (JOINED.test(phrase) && /^(作品|展)/.test(cur) && isWordChar(prev.at(-1))) return true;  // 柚子|展
  if (PARTICLES.has(cur) && cur !== 'など') return false;       // 旬(いま)|を: never start a line with a particle
  if (PUNCT_END.test(prev)) return true;
  const a = prev.at(-1), b = cur[0];
  if (PREFIX.has(prev)) return false;                           // ご|家族, お|茶
  if (PREFIX.has(cur)) return PARTICLES.has(prev) || VERB_END.test(prev); // を|ご紹介, の|お問い合わせ
  if (/納言$/.test(phrase) && cur.startsWith('寒天')) return true;  // 丹波大納言|寒天ぐるめ
  if (isWordChar(a) && isWordChar(b)) return false;             // 小鯛|焼, 陌草|園, 100|年
  if (phrase.length > 4 && /^[（(]$/.test(cur)) return true;                 // 近鉄八尾駅|（西出口）から
  if (phrase.length > 4 && (/^いただ/.test(cur) || (/[てで]$/.test(prev) && /^(おり|いま|いる|まい|くだ|ござ|おす)/.test(cur)))) return true;  // お楽しみ|いただけます, 取り扱って|おります
  if (isHira(b)) return PARTICLES.has(prev) && cur.length >= 2; // の|ことば, but not 立ち|寄り
  // cur starts a word: break after a particle or after a verb/adjective ending.
  return isHira(a) && (PARTICLES.has(prev) || (prev.length >= 2 && VERB_END.test(prev)) || (phrase.length > 4 && /^[たてるな]$/.test(prev)) || /[のをにはがでとへもや]$/.test(prev));
}

export function phrases(text) {
  const out = [];
  let prev = '', cur = '';
  for (const { segment } of seg.segment(text)) {
    const inNumber = /\d[:：.／/]$/.test(cur) && /^\d/.test(segment);   // 9:30, 2026.10.31: the segmenter splits these
    if (cur && !/^[（「『]?[ぁ-ゟ]$/.test(cur) && !inNumber && breakBefore(prev, segment, cur)) { out.push(cur); cur = ''; }
    cur += segment;
    prev = segment;
  }
  if (cur) out.push(cur);
  return out;
}

// Insert <wbr> between phrases in every HTML text node that contains Japanese. The browser itself breaks after ・
// even with keep-all, so a joining ・ goes in a nowrap span with the characters beside it.
// Skips <title>, <script>, <style> and attribute values (only text between tags is touched). The text
// match ends with a lookahead, so the next tag's `<` stays available for the skip rule.
// Both languages and every page share the header, footer and cards, so each text is split once per build.
const done = new Map();
export function addJaBreaks(html) {
  return html.replace(/(<(title|script|style|textarea)\b[^>]*>[\s\S]*?<\/\2>)|>([^<]+)(?=<)/g, (m, skip, _t, text) => {
    if (skip) return skip;
    if (!CJK.test(text)) return /\d:\d/.test(text) ? m.replace(/\d+:\d+/g, nw) : m;
    if (!done.has(text)) done.set(text, '>' + phrases(text).join('<wbr>').replace(/(も)<wbr>(なか)|(モミの)<wbr>(木)|(あ)<wbr>(ん玉)/g, '$1$2$3$4$5$6').replace(CLOSE, nw).replace(NUMBER, nw).replace(OPENED, '<span class="nw">$1').replace(OPENS, nw).replace(text.split('・').length > 3 ? /[^\s>]・/g : /(?!)/, nw).replace(JOIN, text.split('・').length > 3 ? '$&' : '<span class="nw">$&</span>'));
    return done.get(text);
  });
}
