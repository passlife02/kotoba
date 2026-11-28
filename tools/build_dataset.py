"""Build a clean dataset from the eggrolls-JLPT10k v3.5 Anki export.

Column layout (verified against the deck templates):

  0  notetype          1  deck (level / frequency class)   2  note guid
  3  VocabKanji        4  VocabPitch   5  VocabPoS   6  VocabFurigana
  7  VocabDefSC        8  VocabDefTC   9  VocabPlus 10  VocabAudio
  11..34  4 sentence slots, each: Type, Kanji, Furigana, DefSC, DefTC, Audio
  35 sort key          36 Alt1         37 Alt2
  38 tags

Output:
  data/jlpt.json             structured words
  data/media-manifest.json   audio usage / missing files
  data/dataset-report.txt    sanity report
"""
import csv
import json
import os
import re
import unicodedata
from collections import Counter
from html import unescape

SRC = os.environ.get("DECK_SOURCE") or os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "deck-source"
)
CSV_PATH = os.path.join(SRC, "notes.csv")
MEDIA_DIR = os.path.join(SRC, "medias")
OUT_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data")

SOUND_RE = re.compile(r"^\[sound:(.+)\]$")
FURI_RE = re.compile(r"([^\[\]<>]+)\[([^\[\]]+)\]")
TAG_RE = re.compile(r"</?([a-zA-Z0-9]+)[^>]*>")

LEVEL_FROM_DECK = {"1": "N5", "2": "N4", "3": "N3", "4": "N2", "5": "N1"}
FREQ_CLASSES = ("高频", "中频", "低频")

POS_ZH = {
    "名": "名词", "代": "代词", "形": "形容词", "形動": "形容动词", "副": "副词",
    "連体": "连体词", "接続": "接续词", "感動": "感叹词", "接頭": "接头词",
    "接尾": "接尾词", "助動": "助动词", "助詞": "助词", "連語": "惯用语",
    "ナ形": "ナ形容词", "イ形": "イ形容词", "自他動": "自他动词", "造": "构词成分",
    "接": "接辞", "成句": "惯用句", "感": "感叹词", "補動": "补助动词",
    "準体": "准体词", "連語": "惯用语",
}


def read_rows():
    with open(CSV_PATH, "r", encoding="utf-8", newline="") as fh:
        # Anki export preamble: #separator / #html / #notetype column / ...
        pos = fh.tell()
        line = fh.readline()
        while line.startswith("#"):
            pos = fh.tell()
            line = fh.readline()
        fh.seek(pos)
        reader = csv.reader(fh, delimiter="\t", quotechar='"')
        yield from reader


def parse_runtime(raw: str):
    """Turn an Anki furigana string into renderable segments.

    `妹[いもうと]は<b> 高校[こうこう]</b>に` ->
      [{t: '妹', r: 'いもうと'}, {t: 'は'}, {t: ' ', hi: True},
       {t: '高校', r: 'こうこう', hi: True}, {t: 'に'}]
    Plain text stays as `t`; `[reading]` becomes `r`; `<b>` marks the target.
    """
    raw = raw.strip()
    if not raw:
        return []
    highlighted = False
    segments = []
    pos = 0
    # Split on tags first so we know which parts are highlighted.
    for m in list(TAG_RE.finditer(raw)) + [None]:
        end = m.start() if m else len(raw)
        chunk = raw[pos:end]
        if chunk:
            segments.extend(_parse_chunk(chunk, highlighted))
        if m:
            name = m.group(1).lower()
            if name == "b":
                highlighted = not m.group(0).startswith("</")
        pos = m.end() if m else len(raw)
    return [s for s in segments if s.get("t") or s.get("r")]


def _parse_chunk(chunk: str, highlighted: bool):
    out = []
    pos = 0
    for m in FURI_RE.finditer(chunk):
        if m.start() > pos:
            out.append(_seg(unescape(chunk[pos:m.start()]), None, highlighted))
        out.append(_seg(unescape(m.group(1)), unescape(m.group(2)), highlighted))
        pos = m.end()
    if pos < len(chunk):
        out.append(_seg(unescape(chunk[pos:]), None, highlighted))
    return out


def _seg(text, reading, highlighted):
    seg = {"t": text}
    if reading:
        seg["r"] = reading
    if highlighted:
        seg["hi"] = True
    return seg


def plain(segments):
    return "".join(s["t"] for s in segments)


def parse_sound(value: str):
    m = SOUND_RE.match(value.strip())
    return m.group(1) if m else None


def pos_label(raw: str):
    """`[他動1]` / `名・他動3` -> human labels + raw."""
    raw = raw.strip()
    if not raw:
        return "", []
    labels = []
    for part in re.split(r"[・/、,]", raw):
        part = part.strip()
        if not part:
            continue
        if part.startswith("[") and part.endswith("]"):
            part = part[1:-1]
        m = re.match(r"^(自他動|他動|自動|他|自)?(\d)$", part)
        if m:
            kind_intro = {
                "他動": "他动词", "自動": "自动词", "自他動": "自他动词",
                "他": "他动词", "自": "自动词",
            }.get(m.group(1) or "", "动词")
            kind = {"1": "五段", "2": "一段", "3": "サ变/カ变"}.get(m.group(2), "")
            labels.append(f"{kind_intro}·{kind}" if kind else kind_intro)
            continue
        labels.append(POS_ZH.get(part, part))
    return raw, labels


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    media_names = set(os.listdir(MEDIA_DIR))
    media_used = Counter()
    missing = set()

    words = []
    stats = Counter()
    tags_seen = Counter()
    pos_seen = Counter()
    level_seen = Counter()

    for row in read_rows():
        if len(row) < 38 or not row[3].strip():
            continue
        deck = row[1]
        # Deck path is `...::<n>-<level>[::<freq>-<class>]`; only the second
        # segment carries the level, the third one must not be matched.
        deck_parts = deck.split("::")
        level = None
        if len(deck_parts) > 1:
            m = re.match(r"^(\d)-", deck_parts[1])
            if m:
                level = LEVEL_FROM_DECK.get(m.group(1))
        tags = row[38].split()
        freq_class = None
        for t in tags:
            for fc in FREQ_CLASSES:
                if t.endswith("::" + fc) or t.endswith(fc):
                    freq_class = fc
        if not freq_class:
            m = re.search(r"(高频|中频|低频)$", deck)
            if m:
                freq_class = m.group(1)

        kanji_segments = parse_runtime(row[3])
        plus_segments = parse_runtime(row[9]) if row[9].strip() else []
        audio = parse_sound(row[10])
        if audio:
            media_used[audio] += 1
            if audio not in media_names:
                missing.add(audio)

        sentences = []
        for i in range(4):
            base = 11 + i * 6
            if base + 5 >= len(row):
                break
            s_type, s_kanji, s_furi, s_sc, s_tc, s_audio = row[base:base + 6]
            if not s_kanji.strip():
                continue
            segs = parse_runtime(s_furi) if s_furi.strip() else []
            if not segs:
                segs = parse_runtime(s_kanji)
            s_file = parse_sound(s_audio)
            if s_file:
                media_used[s_file] += 1
                if s_file not in media_names:
                    missing.add(s_file)
            sentences.append({
                "type": s_type.strip() or "例",
                "kanji": s_kanji.strip(),
                "segments": segs,
                "defSC": s_sc.strip(),
                "defTC": s_tc.strip(),
                "audio": s_file,
            })

        raw_pos, pos_labels = pos_label(row[5])
        for p in pos_labels:
            pos_seen[p] += 1
        for t in tags:
            tags_seen[t] += 1

        sort_key = None
        try:
            sort_key = float(row[35]) if row[35].strip() else None
        except ValueError:
            sort_key = None

        entry = {
            "id": row[2],
            "idx": level_seen[level],
            "level": level,
            "freqClass": freq_class,
            "word": row[3].strip(),
            "segments": kanji_segments,
            "kana": row[6].strip(),
            "pitch": row[4].strip(),
            "pos": raw_pos,
            "posLabels": pos_labels,
            "defSC": row[7].strip(),
            "defTC": row[8].strip(),
            "plus": plain(plus_segments),
            "plusSegments": plus_segments,
            "audio": audio,
            "sentences": sentences,
            "sortKey": sort_key,
            "tags": tags,
        }
        words.append(entry)
        stats[level] += 1
        level_seen[level] += 1

    # Deterministic order: N5 -> N1, keeping the original deck order inside a level.
    order = {"N5": 0, "N4": 1, "N3": 2, "N2": 3, "N1": 4}
    words.sort(key=lambda w: (order.get(w["level"], 9), w["idx"]))

    with open(os.path.join(OUT_DIR, "jlpt.json"), "w", encoding="utf-8") as fh:
        json.dump(words, fh, ensure_ascii=False)

    referenced = {n for n in media_names if n in media_used}
    manifest = {
        "mediaDir": "deck-source/medias",
        "totalFiles": len(media_names),
        "referenced": len(media_used),
        "missing": sorted(missing),
        "unusedCount": len(media_names) - len(referenced),
        "files": {name: media_used[name] for name in sorted(media_used)},
    }
    with open(os.path.join(OUT_DIR, "media-manifest.json"), "w", encoding="utf-8") as fh:
        json.dump(manifest, fh, ensure_ascii=False)

    lines = [
        f"words: {len(words)}",
        "by level: " + json.dumps(stats, ensure_ascii=False),
        f"with audio: {sum(1 for w in words if w['audio'])}",
        f"sentences: {sum(len(w['sentences']) for w in words)}",
        f"missing media: {len(missing)}",
        f"media referenced: {len(media_used)} / on disk {len(media_names)}",
        f"pos labels: {pos_seen.most_common(20)}",
        f"freq classes: {Counter(w['freqClass'] for w in words if w['freqClass'])}",
        "tag samples: " + json.dumps(tags_seen.most_common(25), ensure_ascii=False),
    ]
    with open(os.path.join(OUT_DIR, "dataset-report.txt"), "w", encoding="utf-8") as fh:
        fh.write("\n".join(lines))
    print("\n".join(lines))


if __name__ == "__main__":
    main()
