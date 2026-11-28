import json
import re
from collections import Counter

with open("data/jlpt.json", encoding="utf-8") as fh:
    words = json.load(fh)

print("total:", len(words))
print("levels:", Counter(w["level"] for w in words))
print("freq:", Counter(w.get("freqClass") for w in words))
print("sentences/word:", Counter(len(w["sentences"]) for w in words))
print("sentence types:", Counter(s["type"] for w in words for s in w["sentences"]))
print("empty defSC:", sum(1 for w in words if not w["defSC"]))
print("word == kana:", sum(1 for w in words if w["word"] == w["kana"]))
print("has plus:", sum(1 for w in words if w["plus"]))
print("duplicate words:", len(words) - len({w["word"] for w in words}))

bad_brackets = 0
bad_tags = 0
for w in words:
    for seg in w["segments"] + w.get("plusSegments", []) + [x for sent in w["sentences"] for x in sent["segments"]]:
        if "[" in seg.get("t", "") or "]" in seg.get("t", ""):
            bad_brackets += 1
        if re.search(r"<[a-zA-Z/]", seg.get("t", "")):
            bad_tags += 1
print("segments with stray brackets:", bad_brackets)
print("segments with stray tags:", bad_tags)

def show(w):
    print("-" * 60)
    print(w["level"], w["freqClass"], w["word"], "|", w["kana"], "|", w["pitch"], "|", w["posLabels"])
    print("  def:", w["defSC"])
    print("  plus:", w["plus"])
    print("  segs:", w["segments"])
    for s in w["sentences"]:
        print(f"  [{s['type']}] {s['kanji']} / {s['defSC']}")
        print("      ", s["segments"])

for target in ["なす", "高校", "丸", "昭和", "ぎゅうぎゅう"]:
    for w in words:
        if w["word"] == target:
            show(w)
            break

# longest sentence sets
print("=" * 60)
for w in sorted(words, key=lambda x: -len(x["sentences"]))[:2]:
    show(w)
