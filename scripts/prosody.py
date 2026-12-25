#!/usr/bin/env python3
"""用 OpenJTalk 推算每句的音高與無聲母音，順便比對讀音。

用法：
  node scripts/dump.ts lines.json
  pip install pyopenjtalk-plus
  python scripts/prosody.py lines.json src/data/prosody.json

輸出的每個字元對應一拍：0 低、1 高、2 低且無聲、3 高且無聲。
讀音和資料不同的句子會列出來，也不寫音高。請人工確認：
資料錯了就改資料；資料沒錯、是引擎唸錯，就把那個字加進 src/core/ruby.ts 的 MISREAD。
"""
import json
import re
import sys

import pyopenjtalk

SMALL = "ゃゅょぁぃぅぇぉゎ"
VOWEL = {}
for row, v in (("あかさたなはまやらわがざだばぱぁゃゎ", "あ"), ("いきしちにひみりぎじぢびぴぃゐ", "い"),
               ("うくすつぬふむゆるぐずづぶぷぅゅゔ", "う"), ("えけせてねへめれげぜでべぺぇゑ", "え"),
               ("おこそとのほもよろをごぞどぼぽぉょ", "お")):
    for c in row:
        VOWEL[c] = v


def hira(s):
    return "".join(chr(ord(c) - 0x60) if "ァ" <= c <= "ヶ" else c for c in s)


def split_moras(pron):
    """OpenJTalk 的 pron → [(拍, 是否無聲)]。’ 表示前一拍的母音無聲"""
    out = []
    for c in hira(pron):
        if c == "’":
            out[-1] = (out[-1][0], True)
        elif c in SMALL and out:
            out[-1] = (out[-1][0] + c, out[-1][1])
        elif re.match(r"[ぁ-ゖー]", c):
            out.append((c, False))
    return out


def norm(m, prev):
    """比對讀音用：長音統一成母音，を＝お、づ＝ず、ぢ＝じ"""
    m = {"を": "お", "づ": "ず", "ぢ": "じ", "ゑ": "え"}.get(m, m)
    if m == "ー":
        return VOWEL.get(prev[-1], m) if prev else m
    if prev and VOWEL.get(prev[-1]) == "お" and m == "う":
        return "お"
    if prev and VOWEL.get(prev[-1]) == "え" and m == "い":
        return "え"
    return m


def normalize(ms):
    out = []
    for m in ms:
        out.append(norm(m, out[-1] if out else ""))
    return out


def analyze(text):
    """回傳 [(拍, 音高字元)]"""
    phrases = []
    for n in pyopenjtalk.run_frontend(text):
        ms = split_moras(n["pron"])
        if not ms:
            continue
        if n["chain_flag"] != 1 or not phrases:
            phrases.append({"acc": n["acc"], "ms": []})
        phrases[-1]["ms"] += ms
    out = []
    for p in phrases:
        n, acc = len(p["ms"]), p["acc"]
        for i, (m, quiet) in enumerate(p["ms"], 1):
            high = (i == 1) if acc == 1 else (i > 1 and (acc == 0 or i <= acc))
            if n == 1:
                high = acc == 1
            out.append((m, str(int(high) + (2 if quiet else 0))))
    return out


def main(src, dst):
    lines = json.load(open(src, encoding="utf-8"))
    result, bad = {}, []
    for ln in lines:
        got = analyze(ln["say"])
        want = normalize(ln["moras"])
        have = normalize([m for m, _ in got])
        if want == have:
            if not ln.get("listen"):  # 聽解只比對讀音，畫面上不畫音高
                result[ln["text"]] = "".join(p for _, p in got)
        else:
            bad.append((ln["text"], "".join(ln["moras"]), "".join(hira(m) for m, _ in got)))
    json.dump(result, open(dst, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"), sort_keys=True)
    print(f"{len(result)}/{len(lines)} 句讀音一致，已寫入音高")
    for t, w, g in bad:
        print(f"讀音不同  {t}\n    資料     {w}\n    OpenJTalk {g}")
    return len(bad)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
