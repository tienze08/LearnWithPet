// Romaji typed without a Japanese keyboard -> hiragana, built from the app's own kana chart.
import { getKanaForSection, ROMAJI_VARIANTS } from "./kana";

const SECTIONS = ["basic", "dakuten", "handakuten", "yoon"] as const;
const CHART = SECTIONS.flatMap((s) => getKanaForSection("hiragana", s));

const TABLE = new Map<string, string>([
  // Foreign sounds the chart does not have.
  ["fa", "ふぁ"],
  ["fi", "ふぃ"],
  ["fe", "ふぇ"],
  ["fo", "ふぉ"],
  ["she", "しぇ"],
  ["che", "ちぇ"],
  ["je", "じぇ"],
  ["thi", "てぃ"],
  ["dhi", "でぃ"],
  ["-", "ー"],
]);
for (const { kana, romaji } of CHART)
  for (const spelling of [romaji, ...(ROMAJI_VARIANTS[romaji] ?? [])]) TABLE.set(spelling, kana);

export function romajiToHiragana(text: string): string {
  const s = text.toLowerCase();
  let out = "";
  let i = 0;
  while (i < s.length) {
    // A doubled consonant ("kitte", "matcha") is a small tsu.
    if (/[bcdfghjkmpqrstvwz]/.test(s[i]) && (s[i + 1] === s[i] || s.startsWith("tch", i))) {
      out += "っ";
      i++;
      continue;
    }
    const size = [3, 2, 1].find((n) => TABLE.has(s.slice(i, i + n)));
    if (size && !(s[i] === "n" && size === 1)) {
      out += TABLE.get(s.slice(i, i + size));
      i += size;
    } else if (s[i] === "n") {
      out += "ん";
      // "nn" and "n'" spell one ん, except before a vowel ("konnichiwa"), where the second n starts a kana.
      const double = s[i + 1] === "n" && !/[aiueoy]/.test(s[i + 2] ?? "");
      i += double || s[i + 1] === "'" ? 2 : 1;
    } else out += s[i++];
  }
  return out;
}

const VOWELS: Record<string, string> = { a: "あ", i: "い", u: "う", e: "え", o: "お" };
const VOWEL_OF = new Map(CHART.map((k) => [k.kana.at(-1)!, VOWELS[k.romaji.at(-1)!]]));

/** "こーひー" -> "こおひい", so a long mark and a doubled vowel ("koohii") compare alike. */
export const spellLongVowels = (kana: string) =>
  [...kana].reduce((out, c) => out + (c === "ー" ? (VOWEL_OF.get(out.at(-1) ?? "") ?? c) : c), "");
