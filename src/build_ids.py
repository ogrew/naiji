"""ids.json を作る：KanjiVG に字形がある字について、cjkvi-ids の IDS（[J] 優先）を 字 → IDS 文字列 で書き出す。

使い方:  python src/build_ids.py  kvg_all.json  data/cjkvi-ids/ids.txt  ids.json
"""
import json, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from ids import load

OPS = set("⿰⿱⿲⿳⿴⿵⿶⿷⿸⿹⿺⿻")

def main(kvg_path, ids_txt, out_path):
    d = json.load(open(kvg_path, encoding="utf-8"))
    t = load(ids_txt)
    table = {c: v for c, v in t.items() if v and v[0] in OPS and c in d["tree"]}
    json.dump(table, open(out_path, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(len(table), "chars ->", out_path)

if __name__ == "__main__":
    a = sys.argv[1:] + ["kvg_all.json", "data/cjkvi-ids/ids.txt", "ids.json"][len(sys.argv) - 1:]
    main(*a[:3])
