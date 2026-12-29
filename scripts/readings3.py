#!/usr/bin/env python3
"""第三套字典（Sudachi）核對讀音。kuromoji 和 OpenJTalk 同源，會一起讀錯；這一套不同源，抓得到漏網的。

用法：
  pip install sudachipy sudachidict-core
  node scripts/dump.ts .cache/lines.json --marks
  python3 scripts/readings3.py .cache/marks.json            # 列出沒看過的不一致
  python3 scripts/readings3.py .cache/marks.json --accept   # 逐句看過沒錯，記下來

2026-12-29 第一次跑就抓到兩個前兩套都沒抓到的：學校へ通う 標成 とおう、帰す 標成 きす。
"""
import json
import pathlib
import re
import sys

from sudachipy import Dictionary, SplitMode

OK = pathlib.Path(__file__).with_name("readings3.ok.json")
tok = Dictionary().tokenizer()
hira = lambda s: "".join(chr(ord(c) - 0x60) if "ァ" <= c <= "ヶ" else c for c in s)
only = lambda s: re.sub(r"[^ぁ-ゖー]", "", hira(s))
# 兩種讀法都對，或只是數字連在一起的音變，不用每次都問
SAME = [("わたくし", "わたし"), ("にっぽん", "にほん"), ("なんに", "なにに"), ("なんを", "なにを"), ("なんが", "なにが"), ("なんか", "なにか"),
        ("なんも", "なにも"), ("きゅうじ", "くじ"), ("ななじ", "しちじ"), ("という", "とゆう")]


def level(s: str) -> str:
    for a, b in SAME:
        s = s.replace(a, b)
    s = re.sub("いち(?=[かさたはぱこちしきぽ])", "いっ", s)
    s = re.sub("ろく(?=[かはぱこ])", "ろっ", s)
    return re.sub("じゅう(?=[かさたはぱふぷこぴ])", "じゅっ", s)


def main() -> int:
    rows = json.loads(pathlib.Path(sys.argv[1]).read_text(encoding="utf-8"))
    ok = set(json.loads(OK.read_text(encoding="utf-8"))) if OK.exists() else set()
    new = []
    for text, kana in rows:
        if re.search(r"[0-9０-９A-Za-zＡ-Ｚ]", text):
            continue  # 阿拉伯數字另外有規則算，Sudachi 會一位一位唸
        got = "".join(hira(m.reading_form()) if re.search(r"[一-龯々]", m.surface()) else hira(m.surface()) for m in tok.tokenize(text, SplitMode.C))
        a, b = level(only(kana)), level(only(got))
        # 音變（一歩 いっぽ、三百 さんびゃく）Sudachi 常常不做，所以比對時放寬；反過來是我們沒做音變，就要抓
        if re.search("いち(ほ|とう|かい|さい|さつ|ちゃく|ひき|ほん|はい|そく|けん|こ[をがはもで]|てん)", only(kana)):
            a += "（一＋量詞要音變）"
        if "あした" in a:
            b = b.replace("あす", "あした")
        if a != b and f"{text}｜{kana}" not in ok:
            new.append((text, kana, a, b))
    if "--accept" in sys.argv:
        OK.write_text(json.dumps(sorted(ok | {f"{t}｜{k}" for t, k, *_ in new}), ensure_ascii=False, indent=0), encoding="utf-8")
        print(f"記下 {len(new)} 句")
        return 0
    for t, _k, a, b in new:
        i = next((i for i, (x, y) in enumerate(zip(a, b)) if x != y), 0)
        print(f"{t}\n    標記 …{a[max(0, i - 4):i + 8]}\n    字典 …{b[max(0, i - 4):i + 8]}")
    print(f"{len(rows)} 句，待看 {len(new)}")
    return 1 if new else 0


sys.exit(main())
