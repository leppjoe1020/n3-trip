#!/usr/bin/env python3
"""產生備援音檔：裝置沒有日語語音時才會用到。

用法：
  node scripts/dump.ts lines.json
  pip install pyopenjtalk-plus        # 另外需要 ffmpeg
  python scripts/make-audio.py lines.json          # 只補新的句子
  python scripts/make-audio.py lines.json --full   # 全部重做

輸出 public/audio/*.bin（每包約 50 句 mp3 接在一起）和 src/data/audio-index.json。
聲音是 HTS Voice "Mei"（名古屋工業大學 MMDAgent，CC BY 3.0），公開網站時要保留「我的」頁的出處。
"""
import hashlib
import json
import pathlib
import re
import subprocess
import sys
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor

import numpy as np
import pyopenjtalk

ROOT = pathlib.Path(__file__).resolve().parent.parent
PER_PACK = 50


def synth(ln: dict) -> tuple[np.ndarray, int, list[int]]:
    """合成一句，並算出每個詞塊從第幾毫秒唸到第幾毫秒（拆句時單獨播一塊要用）。

    引擎的音長只看每個音素自己的標籤，所以逐個音素合成、量長度，加起來就等於整句的時間。
    """
    labels = pyopenjtalk.extract_fullcontext(ln["say"])
    pcm, sr = pyopenjtalk.synthesize(labels, half_tone=ln.get("tone", 0))  # 男聲：同一個聲音降五個半音
    loud = np.flatnonzero(np.abs(pcm) > 260)  # 去掉頭尾靜音，前後各留 60 ms
    pad = int(sr * 0.06)
    lead = max(0, loud[0] - pad) if len(loud) else 0
    clip = pcm[lead: loud[-1] + pad] if len(loud) else pcm

    spans, at, begin = [], 0, None  # 每一拍的 [開始, 結束]
    for lab in labels:
        ph = re.search(r"-(.+?)\+", lab).group(1)
        size = len(pyopenjtalk.synthesize([lab])[0])
        if ph not in ("sil", "pau"):
            begin = at if begin is None else begin
            if ph in ("N", "cl") or ph.lower() in "aiueo":
                spans.append((begin, at + size))
                begin = None
        at += size
    times: list[int] = []
    if len(spans) == sum(ln["chunks"]):  # 拍數對不上就不寫，寧可不能單塊播，也不要切錯地方
        i = 0
        for n in ln["chunks"]:
            if n:
                times += [round((spans[i][0] - lead) / sr * 1000), round((spans[i + n - 1][1] - lead) / sr * 1000)]
            else:
                times += [0, 0]
            i += n
    return clip, sr, times


def encode(pcm: np.ndarray, sr: int) -> bytes:
    return subprocess.run(
        ["ffmpeg", "-loglevel", "error", "-f", "s16le", "-ar", str(sr), "-ac", "1", "-i", "-",
         "-ar", "24000", "-b:a", "24k", "-map_metadata", "-1", "-write_xing", "0", "-f", "mp3", "-"],
        input=pcm.astype(np.int16).tobytes(), stdout=subprocess.PIPE, check=True).stdout


def main(src: str, full: bool) -> None:
    lines = json.load(open(src, encoding="utf-8"))
    out = ROOT / "public" / "audio"
    out.mkdir(parents=True, exist_ok=True)
    index_file, lock_file = ROOT / "src/data/audio-index.json", ROOT / "scripts/audio.lock.json"
    old = json.loads(index_file.read_text(encoding="utf-8")) if index_file.exists() and not full else {"packs": [], "at": {}}
    lock = json.loads(lock_file.read_text(encoding="utf-8")) if lock_file.exists() and not full else {}

    # 只合成新句子或讀音改過的句子，放進新的音包；舊音包不動，git 才不會每次都多 6 MB
    want = {ln.get("key", ln["text"]): ln["say"] for ln in lines}
    source = {ln.get("key", ln["text"]): ln for ln in lines}
    index = {t: old["at"][t] for t, say in want.items() if t in old["at"] and lock.get(t) == say}
    todo = [t for t in want if t not in index]
    live = {v[0] for v in index.values()}
    packs = [p if i in live else None for i, p in enumerate(old["packs"])]

    with ProcessPoolExecutor() as pool:  # 合成很吃 CPU，有幾核就開幾個
        waves = list(pool.map(synth, [source[t] for t in todo], chunksize=8))
    with ThreadPoolExecutor(4) as pool:
        clips = list(pool.map(lambda w: encode(w[0], w[1]), waves))
    for i in range(0, len(todo), PER_PACK):
        body = b""
        for text, clip, wave in zip(todo[i:i + PER_PACK], clips[i:i + PER_PACK], waves[i:i + PER_PACK]):
            index[text] = [len(packs), len(body), len(clip), *wave[2]]
            body += clip
        name = f"p{len(packs):02d}-{hashlib.sha256(body).hexdigest()[:8]}.bin"
        (out / name).write_bytes(body)
        packs.append(name)

    # 沒有人用的音包拿掉，編號往前補
    keep = [i for i, p in enumerate(packs) if p]
    order = {i: n for n, i in enumerate(keep)}
    packs = [packs[i] for i in keep]
    index = {t: [order[v[0]], *v[1:]] for t, v in index.items()}
    for f in out.glob("*.bin"):
        if f.name not in packs:
            f.unlink()
    index_file.write_text(json.dumps({"packs": packs, "at": index}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    lock_file.write_text(json.dumps(want, ensure_ascii=False, separators=(",", ":"), sort_keys=True), encoding="utf-8")

    size = sum((out / p).stat().st_size for p in packs)
    waste = size - sum(v[2] for v in index.values())
    missing = [t for t, v in index.items() if len(v) == 3]
    if missing:
        print(f"{len(missing)} 句對不出詞塊時間，不能單塊播放：{'、'.join(missing[:5])}")
    print(f"{len(want)} 句，新合成 {len(todo)} 句，{len(packs)} 包，共 {size / 1e6:.1f} MB")
    if waste > size * 0.2:
        print(f"有 {waste / 1e6:.1f} MB 是舊句子留下的，可以加 --full 全部重做")


if __name__ == "__main__":
    main(sys.argv[1], "--full" in sys.argv)
