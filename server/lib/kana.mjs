/** Kana → Hepburn-ish romaji. Good enough for display and search. */

const MONO = {
  あ: "a", い: "i", う: "u", え: "e", お: "o",
  か: "ka", き: "ki", く: "ku", け: "ke", こ: "ko",
  さ: "sa", し: "shi", す: "su", せ: "se", そ: "so",
  た: "ta", ち: "chi", つ: "tsu", て: "te", と: "to",
  な: "na", に: "ni", ぬ: "nu", ね: "ne", の: "no",
  は: "ha", ひ: "hi", ふ: "fu", へ: "he", ほ: "ho",
  ま: "ma", み: "mi", む: "mu", め: "me", も: "mo",
  や: "ya", ゆ: "yu", よ: "yo",
  ら: "ra", り: "ri", る: "ru", れ: "re", ろ: "ro",
  わ: "wa", を: "o", ん: "n",
  が: "ga", ぎ: "gi", ぐ: "gu", げ: "ge", ご: "go",
  ざ: "za", じ: "ji", ず: "zu", ぜ: "ze", ぞ: "zo",
  だ: "da", ぢ: "ji", づ: "zu", で: "de", ど: "do",
  ば: "ba", び: "bi", ぶ: "bu", べ: "be", ぼ: "bo",
  ぱ: "pa", ぴ: "pi", ぷ: "pu", ぺ: "pe", ぽ: "po",
  ゔ: "vu",
};

const DIGRAPHS = {
  きゃ: "kya", きゅ: "kyu", きょ: "kyo", きぇ: "kye",
  しゃ: "sha", しゅ: "shu", しょ: "sho", しぇ: "she",
  ちゃ: "cha", ちゅ: "chu", ちょ: "cho", ちぇ: "che",
  にゃ: "nya", にゅ: "nyu", にょ: "nyo",
  ひゃ: "hya", ひゅ: "hyu", ひょ: "hyo",
  みゃ: "mya", みゅ: "myu", みょ: "myo",
  りゃ: "rya", りゅ: "ryu", りょ: "ryo",
  ぎゃ: "gya", ぎゅ: "gyu", ぎょ: "gyo",
  じゃ: "ja", じゅ: "ju", じょ: "jo", じぇ: "je",
  びゃ: "bya", びゅ: "byu", びょ: "byo",
  ぴゃ: "pya", ぴゅ: "pyu", ぴょ: "pyo",
  ふぁ: "fa", ふぃ: "fi", ふぇ: "fe", ふぉ: "fo",
  てぃ: "ti", でぃ: "di", うぇ: "we", うぃ: "wi",
  ヴ: "vu",
};

const KATAKANA_START = 0x30a1;
const KATAKANA_END = 0x30f6;

export function toHiragana(text) {
  return [...text]
    .map((ch) => {
      const code = ch.charCodeAt(0);
      if (code >= KATAKANA_START && code <= KATAKANA_END) {
        return String.fromCharCode(code - 0x60);
      }
      return ch;
    })
    .join("");
}

export function toRomaji(input) {
  const text = toHiragana(String(input || ""));
  let out = "";
  let i = 0;
  let geminate = false;
  while (i < text.length) {
    const pair = text.slice(i, i + 2);
    if (DIGRAPHS[pair]) {
      let roma = DIGRAPHS[pair];
      if (geminate) {
        out += roma[0];
        geminate = false;
      }
      out += roma;
      i += 2;
      continue;
    }
    const ch = text[i];
    if (ch === "っ") {
      geminate = true;
      i += 1;
      continue;
    }
    if (ch === "ー") {
      const last = out.slice(-1);
      if ("aeiou".includes(last)) out += last;
      i += 1;
      continue;
    }
    const mono = MONO[ch];
    if (mono) {
      if (geminate) {
        out += mono[0] === "c" ? "t" : mono[0];
        geminate = false;
      }
      out += mono;
    } else {
      // Keep non-kana characters as-is instead of silently dropping them.
      out += ch;
    }
    i += 1;
  }
  return out;
}
