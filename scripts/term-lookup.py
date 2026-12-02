"""Find how the game itself says something in a given language.

The game's strings are Turkish in code; data/i18n/<lang>/*.json maps the Turkish string to the translation.
This looks an English (or Turkish) phrase up in the English table and prints the game's wording in the target language.

usage: python scripts/term-lookup.py "<english or turkish phrase>" <lang> [--game C:/path/to/mobanew] [--exact]
  lang: tr, en, id, pt, es, vi, de, fr
"""
import json
import sys
from pathlib import Path


def load(game: Path, lang: str) -> dict:
    table = {}
    folder = game / "data" / "i18n" / lang
    if not folder.is_dir():
        return table
    for file in sorted(folder.glob("*.json")):
        try:
            data = json.loads(file.read_text(encoding="utf-8"))
        except ValueError:
            continue
        if isinstance(data, dict):
            for key, value in data.items():
                if isinstance(value, str):
                    table.setdefault(key, value)
    return table


def main() -> int:
    sys.stdout.reconfigure(encoding="utf-8")
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if len(args) < 2:
        print(__doc__)
        return 2
    query, lang = args[0].casefold(), args[1]
    game = Path(__file__).resolve().parent.parent.parent / "mobanew"
    if "--game" in sys.argv:
        game = Path(sys.argv[sys.argv.index("--game") + 1])
    exact = "--exact" in sys.argv
    en = load(game, "en")
    target = en if lang == "en" else load(game, lang)
    hits = []
    for tr_key, en_value in en.items():
        hay_en, hay_tr = en_value.casefold(), tr_key.casefold()
        ok = (query == hay_en or query == hay_tr) if exact else (query in hay_en or query in hay_tr)
        if ok:
            out = tr_key if lang == "tr" else target.get(tr_key, "(no translation in the game)")
            hits.append((len(en_value), en_value, tr_key, out))
    hits.sort()
    for _, en_value, tr_key, out in hits[:25]:
        print(f"EN: {en_value}\nTR: {tr_key}\n{lang.upper()}: {out}\n")
    print(f"{len(hits)} match(es); shortest 25 shown." if len(hits) > 25 else f"{len(hits)} match(es).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
