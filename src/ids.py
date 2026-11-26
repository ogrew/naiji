"""IDS (Ideographic Description Sequence) を木として読むための最小ツール。

cjkvi-ids/ids.txt の各行:  U+XXXX <tab> 字 <tab> IDS[タグ] <tab> IDS[タグ] ...
IDS は前置記法:  ⿰AB = A の右に B,  ⿱AB = A の下に B,  ⿵ABは A が B を上から囲む ...
"""
import re
from pathlib import Path

# 演算子 → 引数の数
BINARY = set("⿰⿱⿴⿵⿶⿷⿸⿹⿺⿻")
TERNARY = set("⿲⿳")
OP_NAME = {
    "⿰": "左右", "⿱": "上下", "⿲": "左中右", "⿳": "上中下",
    "⿴": "全包囲", "⿵": "上から囲む", "⿶": "下から囲む", "⿷": "左から囲む",
    "⿸": "左上から囲む", "⿹": "右上から囲む", "⿺": "左下から囲む", "⿻": "重ね",
}


def load(path, prefer_tag="J"):
    """字 → 採用した IDS 文字列。[J] タグのある候補を優先、無ければ最初の候補。"""
    table = {}
    for line in Path(path).read_text(encoding="utf-8").splitlines():
        if not line or line.startswith("#"):
            continue
        parts = line.split("\t")
        if len(parts) < 3:
            continue
        ch = parts[1]
        cands = parts[2:]
        chosen = None
        for c in cands:
            m = re.match(r"^(.*?)(\[([A-Z]+)\])?$", c)
            ids, tags = m.group(1), m.group(3) or ""
            if prefer_tag in tags:
                chosen = ids
                break
        if chosen is None:
            chosen = re.sub(r"\[[A-Z]+\]$", "", cands[0])
        table[ch] = chosen
    return table


def parse(ids):
    """IDS 文字列 → 木。葉は文字、節は (演算子, [子...])。"""
    chars = list(ids)
    pos = 0

    def node():
        nonlocal pos
        c = chars[pos]
        pos += 1
        if c in BINARY:
            return (c, [node(), node()])
        if c in TERNARY:
            return (c, [node(), node(), node()])
        return c

    tree = node()
    return tree


def leaves(tree):
    if isinstance(tree, str):
        return [tree]
    return [x for ch in tree[1] for x in leaves(ch)]


def expand(ch, table, depth=0, max_depth=6):
    """字を再帰的にほどく。ids.txt で自分自身にしか分解されない字が葉。"""
    ids = table.get(ch)
    if ids is None or ids == ch or depth >= max_depth:
        return ch
    tree = parse(ids)

    def rec(t):
        if isinstance(t, str):
            return expand(t, table, depth + 1, max_depth)
        return (t[0], [rec(c) for c in t[1]])

    return rec(tree)


def render(tree, indent=0):
    """木をインデント表示。"""
    pad = "  " * indent
    if isinstance(tree, str):
        return pad + tree
    op, kids = tree
    out = [pad + f"{op} {OP_NAME.get(op, '')}"]
    for k in kids:
        out.append(render(k, indent + 1))
    return "\n".join(out)


def to_ids(tree):
    if isinstance(tree, str):
        return tree
    return tree[0] + "".join(to_ids(k) for k in tree[1])
