#!/usr/bin/env python3
"""Extract site data and images from the Moba Manager game repo.

Usage:  python tools/extract_game.py [--game ../mobanew] [--refresh-app-ads]

Reads the game repo (read only; Godot is never run) and writes, inside the site repo:
  src/data/game/{champions,releases,screens,assets}.json
  src/assets/game/**            brand, badges, backgrounds, cut-outs, trophies, champion art, screenshots
  public/models/<slug>.glb      champion 3D models
  public/og/<lang>.jpg          1200x630 share images
  public/app-ads.txt            byte copy of hanxgames/hanxgames.net app-ads.txt (gh api; only when missing
                                or with --refresh-app-ads)
  tools/extract_report.md       what fell back, what is missing, model findings

Same input gives the same bytes: files are rewritten only when their content changes, and stale files in the
generated asset folders are removed. Python 3 + Pillow; standard library otherwise.
"""
from __future__ import annotations

import argparse
import base64
import io
import json
import re
import struct
import subprocess
import sys
import unicodedata
from pathlib import Path

from PIL import Image

SITE = Path(__file__).resolve().parent.parent
LANGS = ["en", "tr", "id", "pt", "es", "vi", "de", "fr"]      # site languages (en default)
TRANSLATED = [l for l in LANGS if l != "tr"]                    # Turkish is the game's source language
SCENES = ["fight", "draft", "hub", "plan", "social", "signing", "trophy", "drawer"]
STORE_TO_SITE = {"en-US": "en", "tr-TR": "tr", "id": "id", "pt-BR": "pt", "es-419": "es", "vi": "vi",
                 "de-DE": "de", "fr-FR": "fr"}
NEVER_RELEASE: set[str] = set()             # versions numbered in the game repo but not released: never listed
# Releases the ledger's "Yayındaki sürümler" list does not show yet: Android version -> release day.
RELEASED_OVERRIDE = {"2.1.2": "2026-12-02"}  # live on Google Play 2 Dec 2026 (ledger "Durum (2 Ara 2026 ~15:16)")
# iOS builds still in review: the release is listed without an iOS version until they go live.
IOS_PENDING: set[str] = set()   # iOS builds of a listed release still in review (1.1.2 went live 2026-12-03)
DISPLAY_SCALE = 2.0                         # scripts/data/match_const.gd: on-screen time = simulation x 2

# Image quality (brief)
Q_ART, Q_SHOT, Q_BG, Q_OG, Q_WEBP = 88, 86, 86, 86, 90
SHOT_SIZE, SEQ_SIZE, OG_SIZE = (1920, 1080), (1280, 720), (1200, 630)
OG_MAX_UPSCALE = 1.25

# Role / class / curve labels exactly as the game builds them (Turkish source strings).
ROLE_KEYS = ["top", "jungle", "mid", "adc", "support"]
# scripts/app/champion_sheet.gd CLASS_NAMES; shown with Loc.tc("sınıf", ...)
CLASS_TR = {"tank": "Tank", "fighter": "Dövüşçü", "assassin": "Suikastçı", "mage": "Büyücü",
            "marksman": "Nişancı", "enchanter": "Büyüleyici", "warden": "Koruyucu"}
# scripts/data/champion_db.gd curve_label()
CURVE_TR = {"early": "Erken oyun", "mid": "Dengeli", "late": "Geç oyun"}

# Match slideshow: six frames per language from raw/<lang>/2560x1440/fight9, in time order, chosen by looking at
# every frame (fast-forward popups and empty lanes avoided). Numbers are the shot index (shot_NN_*.png); the
# nearest existing index is used if a capture changes. Every language has its own fight9 run (different match).
SEQ_FOLDER = "fight9"
SEQ_PICKS = {
    "en": [2, 4, 8, 11, 18, 21],
    "tr": [1, 6, 9, 13, 18, 20],
    "id": [2, 3, 12, 13, 17, 20],
    "pt": [2, 8, 11, 14, 17, 20],
    "es": [2, 4, 10, 13, 16, 21],
    "vi": [1, 4, 7, 11, 12, 17],
    "de": [1, 7, 10, 12, 15, 16],
    "fr": [1, 9, 10, 13, 17, 18],
}
# Screens whose picked frame has a popup covering it can be redirected here: {"<lang>/<scene>": "folder/file.png"}.
# Empty: all picked frames were checked by eye on 2026-12-02 (signing / trophy / drawer overlays are the scene).
SCREEN_OVERRIDES: dict[str, str] = {}

# Other in-game backgrounds (assets/ui/art) -> ASCII names
BG_OTHER = {
    "title.png": "island", "home.png": "castle-lake", "loading_vadi.png": "valley",
    "loading_anka.png": "phoenix", "loading_sahmeran.png": "serpent", "loading_geyik.png": "stag",
    "loading_baykus.png": "owl", "bg_gokkubbe.jpg": "zenith-arena", "bg_kitalar.jpg": "continental-arena",
    "bg_gala.png": "awards-stage", "bg_press.png": "press-room", "bg_boardroom.png": "boardroom",
    "matchday.png": "war-table", "season_end.png": "season-trophy", "draft_map.png": "map",
    "scn_kacis.png": "scenario-great-escape", "scn_cokus.png": "scenario-rock-bottom",
    "scn_akademi.png": "scenario-academy", "scn_dev.png": "scenario-fallen-giant", "scn_tac.png": "scenario-crown",
}
BG_SKIES = ["dawn", "sunset", "twilight", "night"]           # art/store/v2/src/bg_<name>.webp
TROPHIES = {"zirve": "apex-league", "kitalar": "continental-cup", "gokkubbe": "zenith-championship",
            "odul": "awards"}                                  # scripts/ui/kit/trophy_view.gd, comp_data.gd
CUT_EXTRA = {"cut_aurora.webp": "aurora", "cut_vesper.webp": "vesper", "coach_torvak.webp": "coach"}

# Releases older than the 10-language store-note files. Dates are the Android release days in the ledger
# (docs/ajanlar/surum.md); "ios" is the iOS build that shipped the same list (None: no iOS build for it).
LEGACY_RELEASES = [
    {"id": "2.0.9", "ios": "1.0.5", "date": "2026-11-16", "kind": "whatsnew_1_0_5"},
    {"id": "2.0.8", "ios": "1.0.3", "date": "2026-11-13", "kind": "store_listing"},
    {"id": "2.0.7", "ios": "1.0.2", "date": "2026-11-09", "kind": "ledger", "anchor": "### Sürüm notu (birleşik, 2.0.7"},
    {"id": "2.0.6", "ios": "1.0.1", "date": "2026-11-05", "kind": "ledger", "anchor": "### Sürüm notu (birleşik, 2.0.6"},
    {"id": "2.0.5", "ios": None, "date": "2026-11-04", "kind": "ledger", "anchor": "### Sürüm notu (birleşik, 2.0.5"},
    {"id": "2.0.4", "ios": None, "date": "2026-10-27", "kind": "ledger", "anchor": "### Sürüm notu (birleşik; Play"},
]

OWNED_ASSET_DIRS = ["src/assets/game", "public/models", "public/og"]


# ---------------------------------------------------------------------------------------------------------------
# Output helpers
# ---------------------------------------------------------------------------------------------------------------
class Out:
    def __init__(self, site: Path):
        self.site = site
        self.written: dict[str, int] = {}     # rel path -> bytes
        self.changed: list[str] = []

    def put(self, rel: str, data: bytes) -> None:
        p = self.site / rel
        p.parent.mkdir(parents=True, exist_ok=True)
        if not (p.exists() and p.read_bytes() == data):
            p.write_bytes(data)
            self.changed.append(rel)
        self.written[rel] = len(data)

    def json(self, rel: str, obj) -> None:
        self.put(rel, (json.dumps(obj, ensure_ascii=False, indent=2) + "\n").encode("utf-8"))

    def text(self, rel: str, s: str) -> None:
        self.put(rel, s.encode("utf-8"))

    def copy(self, rel: str, src: Path) -> None:
        self.put(rel, src.read_bytes())

    def image(self, rel: str, im: Image.Image, fmt: str, quality: int) -> None:
        buf = io.BytesIO()
        if fmt == "JPEG":
            im.convert("RGB").save(buf, "JPEG", quality=quality, optimize=True, progressive=True)
        elif fmt == "WEBP":
            if im.mode not in ("RGB", "RGBA"):
                im = im.convert("RGBA" if "A" in im.getbands() else "RGB")
            im.save(buf, "WEBP", quality=quality, method=6)
        else:
            raise ValueError(fmt)
        self.put(rel, buf.getvalue())

    def prune(self) -> list[str]:
        removed = []
        for d in OWNED_ASSET_DIRS:
            root = self.site / d
            if not root.exists():
                continue
            for p in sorted(root.rglob("*")):
                if p.is_file():
                    rel = p.relative_to(self.site).as_posix()
                    if rel not in self.written:
                        p.unlink()
                        removed.append(rel)
        return removed


class Report:
    def __init__(self):
        self.sections: dict[str, list[str]] = {}

    def add(self, section: str, line: str) -> None:
        self.sections.setdefault(section, []).append(line)


def slugify(name: str) -> str:
    s = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode("ascii").lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


def resize_to(im: Image.Image, size: tuple[int, int]) -> Image.Image:
    """Cover-resize and center-crop to size."""
    w, h = im.size
    tw, th = size
    s = max(tw / w, th / h)
    nw, nh = max(tw, round(w * s)), max(th, round(h * s))
    im = im.resize((nw, nh), Image.LANCZOS) if (nw, nh) != (w, h) else im
    x, y = (nw - tw) // 2, (nh - th) // 2
    return im.crop((x, y, x + tw, y + th))


# ---------------------------------------------------------------------------------------------------------------
# GDScript constant parser (dictionary / array / string / number / bool / Color("#hex") literals)
# ---------------------------------------------------------------------------------------------------------------
_TOKEN = re.compile(r'''
    (?P<ws>\s+) | (?P<comment>\#[^\n]*) | (?P<str>"(?:[^"\\\n]|\\.)*") |
    (?P<num>-?\d+(?:\.\d+)?(?:[eE][-+]?\d+)?) | (?P<id>[A-Za-z_][A-Za-z0-9_]*) | (?P<p>[{}\[\]():,])
''', re.X)


def _tokens(src: str, pos: int):
    while pos < len(src):
        m = _TOKEN.match(src, pos)
        if not m:
            raise SyntaxError(f"GDScript parse: unexpected {src[pos:pos + 20]!r}")
        pos = m.end()
        kind = m.lastgroup
        if kind in ("ws", "comment"):
            continue
        yield kind, m.group(kind)


def parse_gd_const(src: str, name: str):
    m = re.search(r"^const\s+" + re.escape(name) + r"\s*(?::=|=)\s*", src, re.M)
    if not m:
        raise KeyError(f"const {name} not found")
    toks = _tokens(src, m.end())
    look: list = []

    def nxt():
        return look.pop() if look else next(toks)

    def peek():
        if not look:
            look.append(next(toks))
        return look[-1]

    def expect(v):
        k, t = nxt()
        if t != v:
            raise SyntaxError(f"GDScript parse: expected {v!r}, got {t!r}")

    def value():
        k, t = nxt()
        if k == "p" and t in "{[":
            close = "}" if t == "{" else "]"
            out = {} if t == "{" else []
            while True:
                if peek()[1] == close:
                    nxt()
                    return out
                if t == "{":
                    key = value()
                    expect(":")
                    out[key] = value()
                else:
                    out.append(value())
                if peek()[1] == ",":
                    nxt()
        if k == "str":
            return json.loads(t)
        if k == "num":
            return float(t) if any(c in t for c in ".eE") else int(t)
        if k == "id":
            if t in ("true", "false"):
                return t == "true"
            if t == "null":
                return None
            expect("(")
            args = []
            while peek()[1] != ")":
                args.append(value())
                if peek()[1] == ",":
                    nxt()
            nxt()
            if t == "Color" and len(args) == 1 and isinstance(args[0], str):
                return args[0].upper()
            return {"__call__": t, "args": args}
        raise SyntaxError(f"GDScript parse: unexpected token {t!r}")

    return value()


# ---------------------------------------------------------------------------------------------------------------
# Translation lookup: reproduces scripts/core/loc.gd (Loc.t / Loc.tc)
# ---------------------------------------------------------------------------------------------------------------
class Loc:
    def __init__(self, game: Path):
        self.tables: dict[str, dict[str, str]] = {}
        for l in TRANSLATED:
            msgs: dict[str, str] = {}
            d = game / "data" / "i18n" / l
            for f in sorted(p.name for p in d.glob("*.json")):     # _table(): file names sorted, later wins
                data = json.loads((d / f).read_text(encoding="utf-8"))
                for k, v in data.items():
                    if isinstance(v, list):
                        msgs[k] = str(v[0])                           # plural: message = first form
                    elif isinstance(v, str) and v != "":
                        msgs[k] = v
            self.tables[l] = msgs

    def _msg(self, key: str, lang: str):
        m = self.tables[lang].get(key)
        if m:
            return m, lang
        if lang != "en":
            m = self.tables["en"].get(key)
            if m:
                return m, "en"
        return None, None

    def t(self, s: str, lang: str):
        """-> (text, where): where is lang (found), 'en' (English fallback) or 'tr' (Turkish source fallback)."""
        if lang == "tr" or not s:
            return s, "tr" if lang == "tr" else lang
        m, where = self._msg(s, lang)
        return (m, where) if m else (s, "tr")

    def tc(self, ctx: str, s: str, lang: str):
        if lang == "tr" or not s:
            return s, "tr" if lang == "tr" else lang
        m, where = self._msg(ctx + "|" + s, lang)
        return (m, where) if m else self.t(s, lang)


def loc8(loc: Loc, rep: Report, s: str, who: str, field: str, ctx: str | None = None) -> dict[str, str]:
    out = {}
    for l in LANGS:
        text, where = loc.tc(ctx, s, l) if ctx else loc.t(s, l)
        if l != "tr" and where != l:
            src = "English" if where == "en" else "Turkish source (no English either)"
            rep.add("Translation fallbacks", f"| {l} | {who} | {field} | {src} |")
        out[l] = text
    return out


# ---------------------------------------------------------------------------------------------------------------
# Champions
# ---------------------------------------------------------------------------------------------------------------
def build_champions(game: Path, loc: Loc, rep: Report, generated: str):
    src = (game / "scripts/data/champion_db.gd").read_text(encoding="utf-8")
    champs = parse_gd_const(src, "CHAMPIONS")
    role_tr = parse_gd_const(src, "ROLE_NAMES")
    labels = {
        "roles": {k: loc8(loc, rep, role_tr[k], "(label)", f"role {k}") for k in ROLE_KEYS},
        "classes": {k: loc8(loc, rep, CLASS_TR[k], "(label)", f"class {k}", ctx="sınıf") for k in CLASS_TR},
        "curves": {k: loc8(loc, rep, CURVE_TR[k], "(label)", f"curve {k}") for k in CURVE_TR},
    }
    out = []
    slugs = set()
    for order, (cid, d) in enumerate(champs.items()):
        name = d["name"]
        slug = slugify(name)
        if slug in slugs:
            raise ValueError(f"duplicate slug {slug}")
        slugs.add(slug)
        roles = [d["role"]] + [r for r in d.get("roles", []) if r != d["role"]]
        roles = list(dict.fromkeys(roles))
        abilities = []
        for ab in d["abilities"]:
            k = ab["id"]
            abilities.append({
                "key": k,
                "ult": bool(ab.get("ult", False)),
                "cooldown": int(ab["cd"] * DISPLAY_SCALE) if "cd" in ab else None,
                "name": loc8(loc, rep, ab["name"], name, f"{k}.name"),
                "desc": loc8(loc, rep, ab["desc"], name, f"{k}.desc"),
            })
        if [a["key"] for a in abilities] != ["q", "w", "e", "r"]:
            raise ValueError(f"{cid}: abilities are not q w e r")
        out.append({
            "id": cid,
            "slug": slug,
            "name": name,
            "order": order,
            "role": d["role"],
            "roles": roles,
            "class": d["class"],
            "curve": d["curve"],
            "color": d["color"],
            "melee": bool(d["melee"]),
            "title": loc8(loc, rep, d.get("title", ""), name, "title"),
            "identity": loc8(loc, rep, d.get("identity", ""), name, "identity"),
            "passive": {"name": loc8(loc, rep, d["passive"]["name"], name, "passive.name"),
                        "desc": loc8(loc, rep, d["passive"]["desc"], name, "passive.desc")},
            "abilities": abilities,
            "hasModel": False,                       # set after the models are copied
        })
    return {"generated": generated, "labels": labels, "champions": out}


# ---------------------------------------------------------------------------------------------------------------
# Releases
# ---------------------------------------------------------------------------------------------------------------
def _code_block_after(lines: list[str], i: int):
    """Lines of the first ``` block after line i -> (lines, index after block)."""
    j = i + 1
    while j < len(lines) and not lines[j].startswith("```"):
        j += 1
    body = []
    j += 1
    while j < len(lines) and not lines[j].startswith("```"):
        body.append(lines[j])
        j += 1
    return body, j + 1


def _clean_note_lines(body: list[str]) -> list[str]:
    out = []
    for l in body:
        l = re.sub(r"^\s*(?:[•\-*]\s+)", "", l).strip()
        if l:
            out.append(l)
    return out


def _released_dates(surum: str) -> dict[str, str]:
    """Android version -> release date from the ledger's "Yayındaki sürümler" section."""
    m = re.search(r"^## Yayındaki sürümler\n(.*?)(?=^---|^## )", surum, re.M | re.S)
    dates = {}
    if not m:
        return dates
    bullets = re.split(r"\n(?=\* )", m.group(1))
    for b in bullets:
        b = re.sub(r"\n\s+", " ", b)
        bm = re.match(r"^\*\s+\**Android (\d+\.\d+\.\d+)", b)
        if not bm or "yayında" not in b:
            continue
        dm = re.search(r"(20\d\d-\d\d-\d\d)", b)
        if dm:
            dates.setdefault(bm.group(1), dm.group(1))
    return dates


def _store_note_files(game: Path, rep: Report):
    res = []
    for p in sorted((game / "docs/ajanlar").glob("magaza_notlar_*.md")):
        lines = p.read_text(encoding="utf-8").splitlines()
        m = re.match(r'^# Mağaza "Yenilikler" notları: Android (\S+) \((\d+)\) / iOS (\S+) \((\d+)\)(.*)$', lines[0])
        if not m:
            rep.add("Releases", f"- skipped `{p.name}`: title not recognised")
            continue
        if "ESKİ" in m.group(5):
            rep.add("Releases", f"- skipped `{p.name}`: marked ESKİ (replaced by a later file)")
            continue
        notes = {}
        for i, l in enumerate(lines):
            hm = re.match(r"^### .*?: Play `([^`]+)` / App Store `([^`]+)`", l)
            if not hm or hm.group(1) not in STORE_TO_SITE:
                continue
            j = i + 1
            while j < len(lines) and not lines[j].startswith("### "):
                if lines[j].startswith("**Play"):
                    body, _ = _code_block_after(lines, j)
                    notes[STORE_TO_SITE[hm.group(1)]] = _clean_note_lines(body)
                    break
                j += 1
        res.append({"android": m.group(1), "ios": m.group(3), "notes": notes, "source": f"docs/ajanlar/{p.name}"})
    return res


def _ledger_notes(surum_lines: list[str], anchor: str) -> dict[str, list[str]]:
    i = next(k for k, l in enumerate(surum_lines) if l.startswith(anchor))
    notes = {}
    j = i + 1
    while j < len(surum_lines):
        l = surum_lines[j]
        if l.startswith("### ") or l.startswith("## ") or l.startswith("**iOS"):
            break
        if l.strip() in ("TR:", "EN:", "ID:"):
            body, j = _code_block_after(surum_lines, j)
            notes.setdefault(l.strip()[:2].lower(), _clean_note_lines(body))
            continue
        j += 1
    return notes


def _notes_2_0_9(game: Path, surum: str) -> dict[str, list[str]]:
    """Play note of 2.0.9 = iOS 1.0.5 What's New (10 locales, docs/MAC_YAPILACAKLAR.md) with the Windows sentence
    (docs/ajanlar/surum.md) inserted before the last sentence ("Bug fixes and improvements.")."""
    mac = (game / "docs/MAC_YAPILACAKLAR.md").read_text(encoding="utf-8").splitlines()
    i = next(k for k, l in enumerate(mac) if l.startswith("**What's New 1.0.5"))
    block = []
    for l in mac[i + 1:]:
        if not l.strip():
            break
        block.append(l)
    ios = {}
    code_map = {"en-US": "en", "tr": "tr", "id": "id", "pt-BR": "pt", "es-MX": "es", "vi": "vi", "de": "de", "fr": "fr"}
    for b in re.split(r"\n(?=\* )", "\n".join(block).strip()):
        b = re.sub(r"\s*\n\s+", " ", b)
        bm = re.match(r'^\* (.+?): "(.*)"$', b.strip())
        if not bm:
            continue
        for code in bm.group(1).split(" ve "):
            if code.strip() in code_map:
                ios[code_map[code.strip()]] = bm.group(2)
    wm = re.search(r"Play notu = o metin(.*?)(?=\n\* |\n  \* )", surum, re.S)
    win = dict(re.findall(r'\b(en|tr|id|pt|es|vi|de|fr) "([^"]+)"', re.sub(r"\s*\n\s+", " ", wm.group(1))))
    notes = {}
    for l, text in ios.items():
        sents = re.split(r"(?<=[.!?])\s+(?=\S)", text.strip())
        if len(sents) < 3 or l not in win:
            raise ValueError(f"2.0.9 note for {l} not understood")
        notes[l] = [" ".join(sents[:-2]), sents[-2], win[l], sents[-1]]
    return notes


def _notes_store_listing(game: Path) -> dict[str, list[str]]:
    notes = {}
    for code, l in STORE_TO_SITE.items():
        lines = (game / f"docs/magaza/girisler/{code}.md").read_text(encoding="utf-8").splitlines()
        i = next(k for k, x in enumerate(lines) if x.startswith("### play.whatsnew"))
        body, _ = _code_block_after(lines, i)
        notes[l] = _clean_note_lines(body)
    return notes


def build_releases(game: Path, rep: Report):
    surum = (game / "docs/ajanlar/surum.md").read_text(encoding="utf-8")
    surum_lines = surum.splitlines()
    dates = _released_dates(surum)
    rels = []
    for f in _store_note_files(game, rep):
        if f["android"] in NEVER_RELEASE or f["ios"] in NEVER_RELEASE:
            continue
        date = RELEASED_OVERRIDE.get(f["android"]) or dates.get(f["android"])
        if not date:
            rep.add("Releases", f"- skipped Android {f['android']} / iOS {f['ios']} (`{f['source']}`): not listed as "
                                "released in the ledger")
            continue
        ios = None if f["ios"] in IOS_PENDING else f["ios"]
        rels.append({"id": f["android"], "date": date, "android": f["android"], "ios": ios,
                     "notes": f["notes"], "_src": f["source"] + " (Play block)"})
    known = {r["id"] for r in rels}
    for lr in LEGACY_RELEASES:
        if lr["id"] in known or lr["id"] in NEVER_RELEASE:
            continue
        if lr["kind"] == "ledger":
            notes, srcname = _ledger_notes(surum_lines, lr["anchor"]), "docs/ajanlar/surum.md"
        elif lr["kind"] == "store_listing":
            notes, srcname = _notes_store_listing(game), "docs/magaza/girisler/<lang>.md play.whatsnew"
        else:
            notes, srcname = _notes_2_0_9(game, surum), "docs/MAC_YAPILACAKLAR.md (iOS 1.0.5) + surum.md Windows line"
        rels.append({"id": lr["id"], "date": lr["date"], "android": lr["id"], "ios": lr["ios"], "notes": notes,
                     "_src": srcname})
    rels.sort(key=lambda r: (r["date"], [int(x) for x in r["id"].split(".")]), reverse=True)
    for r in rels:
        r["notes"] = {l: r["notes"][l] for l in LANGS if l in r["notes"]}
        missing = [l for l in LANGS if l not in r["notes"]]
        if "en" not in r["notes"] or "tr" not in r["notes"]:
            raise ValueError(f"release {r['id']} lacks en/tr notes")
        rep.add("Releases", f"- {r['id']} / iOS {r['ios'] or '—'} ({r['date']}): {len(r['notes'])} languages "
                            f"from {r.pop('_src')}" + (f"; no notes in {', '.join(missing)} (site falls back to en)"
                                                      if missing else ""))
    return {"releases": rels}


# ---------------------------------------------------------------------------------------------------------------
# Screens
# ---------------------------------------------------------------------------------------------------------------
_SHOT = re.compile(r"^shot_(\d+)_([\d.]+)s\.png$")


def _frames(folder: Path):
    fr = []
    for p in folder.glob("shot_*.png"):
        m = _SHOT.match(p.name)
        if m:
            fr.append((int(m.group(1)), float(m.group(2)), p))
    return sorted(fr)


def _pick_key(picks: dict, lang: str, scene: str):
    for k in (f"{lang}/2560x1440/{scene}", f"{lang}/*/{scene}", f"*/2560x1440/{scene}", f"*/*/{scene}"):
        if k in picks:
            return picks[k], k
    return None, None


def build_screens(game: Path, out: Out, rep: Report, generated: str):
    raw = game / "build/store_v2/raw"
    picks = json.loads((game / "tools/store/v2_picks.json").read_text(encoding="utf-8"))
    manifest = {"generated": generated, "scenes": SCENES, "screens": {}, "seq": {}}
    for l in LANGS:
        base = raw / l / "2560x1440"
        manifest["screens"][l] = {}
        for scene in SCENES:
            pick = SCREEN_OVERRIDES.get(f"{l}/{scene}")
            how = "override"
            if not pick:
                pick, key = _pick_key(picks, l, scene)
                how = f"pick `{key}`"
            if not pick:
                rep.add("Screens", f"- {l}/{scene}: no pick and no override; skipped")
                continue
            folder, fname = pick.split("/", 1)
            src = base / folder / fname
            if not src.exists():
                frames = _frames(base / folder)
                if not frames:
                    rep.add("Screens", f"- {l}/{scene}: folder `{folder}` missing at 2560x1440; skipped")
                    continue
                m = _SHOT.match(fname)
                t = float(m.group(2)) if m else 0.0
                src = min(frames, key=lambda f: (abs(f[1] - t), f[1]))[2]
                rep.add("Screens", f"- {l}/{scene}: picked `{pick}` not at 2560x1440, nearest frame `{src.name}` used")
            im = resize_to(Image.open(src), SHOT_SIZE)
            rel = f"src/assets/game/screens/{l}/{scene}.jpg"
            out.image(rel, im, "JPEG", Q_SHOT)
            manifest["screens"][l][scene] = {"path": f"screens/{l}/{scene}.jpg", "width": SHOT_SIZE[0],
                                             "height": SHOT_SIZE[1], "source": f"{folder}/{src.name}", "how": how}
        frames = _frames(base / SEQ_FOLDER)
        seq = []
        for n, want in enumerate(SEQ_PICKS.get(l, []), 1):
            if not frames:
                break
            f = min(frames, key=lambda f: (abs(f[0] - want), f[0]))
            if f[0] != want:
                rep.add("Screens", f"- {l}/seq/{n:02d}: shot {want} missing, used `{f[2].name}`")
            im = resize_to(Image.open(f[2]), SEQ_SIZE)
            rel = f"src/assets/game/screens/{l}/seq/{n:02d}.jpg"
            out.image(rel, im, "JPEG", Q_SHOT)
            seq.append({"path": f"screens/{l}/seq/{n:02d}.jpg", "width": SEQ_SIZE[0], "height": SEQ_SIZE[1],
                        "source": f"{SEQ_FOLDER}/{f[2].name}"})
        if len(seq) != 6:
            rep.add("Screens", f"- {l}: match slideshow has {len(seq)} frames (want 6)")
        manifest["seq"][l] = seq
    return manifest


# ---------------------------------------------------------------------------------------------------------------
# Models
# ---------------------------------------------------------------------------------------------------------------
def glb_info(data: bytes) -> dict:
    magic, _ver, _len = struct.unpack("<4sII", data[:12])
    if magic != b"glTF":
        raise ValueError("not a GLB")
    clen, ctype = struct.unpack("<I4s", data[12:20])
    j = json.loads(data[20:20 + clen])
    attrs = set()
    for m in j.get("meshes", []):
        for p in m.get("primitives", []):
            attrs |= set(p.get("attributes", {}))
    acc = j.get("accessors", [])
    anims = []
    for a in j.get("animations", []):
        length = max((acc[s["input"]].get("max", [0])[0] for s in a.get("samplers", [])), default=0)
        anims.append({"name": a.get("name"), "seconds": round(float(length), 2)})
    # rest-pose bounds in scene space (node TRS applied to each primitive's POSITION min/max corners)
    nodes = j.get("nodes", [])

    def mat(n):
        tx, ty, tz = n.get("translation", [0, 0, 0])
        qx, qy, qz, qw = n.get("rotation", [0, 0, 0, 1])
        sx, sy, sz = n.get("scale", [1, 1, 1])
        if "matrix" in n:
            m = n["matrix"]
            return [[m[0], m[4], m[8], m[12]], [m[1], m[5], m[9], m[13]], [m[2], m[6], m[10], m[14]], [0, 0, 0, 1]]
        r = [[1 - 2 * (qy * qy + qz * qz), 2 * (qx * qy - qz * qw), 2 * (qx * qz + qy * qw)],
             [2 * (qx * qy + qz * qw), 1 - 2 * (qx * qx + qz * qz), 2 * (qy * qz - qx * qw)],
             [2 * (qx * qz - qy * qw), 2 * (qy * qz + qx * qw), 1 - 2 * (qx * qx + qy * qy)]]
        return [[r[0][0] * sx, r[0][1] * sy, r[0][2] * sz, tx], [r[1][0] * sx, r[1][1] * sy, r[1][2] * sz, ty],
                [r[2][0] * sx, r[2][1] * sy, r[2][2] * sz, tz], [0, 0, 0, 1]]

    def mul(a, b):
        return [[sum(a[i][k] * b[k][jj] for k in range(4)) for jj in range(4)] for i in range(4)]

    lo, hi = [1e9] * 3, [-1e9] * 3

    def walk(ni, parent):
        n = nodes[ni]
        m = mul(parent, mat(n))
        if "mesh" in n:
            for p in j["meshes"][n["mesh"]]["primitives"]:
                a = acc[p["attributes"]["POSITION"]]
                for cx in (a["min"][0], a["max"][0]):
                    for cy in (a["min"][1], a["max"][1]):
                        for cz in (a["min"][2], a["max"][2]):
                            for i in range(3):
                                v = m[i][0] * cx + m[i][1] * cy + m[i][2] * cz + m[i][3]
                                lo[i], hi[i] = min(lo[i], v), max(hi[i], v)
        for c in n.get("children", []):
            walk(c, m)

    ident = [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]]
    scenes = j.get("scenes", [])
    roots = scenes[j.get("scene", 0)]["nodes"] if scenes else range(len(nodes))
    for r in roots:
        walk(r, ident)
    team = [m.get("pbrMetallicRoughness", {}).get("baseColorFactor") for m in j.get("materials", [])
            if m.get("name") == "M_Team"]
    return {
        "bounds": [[round(x, 2) for x in lo], [round(x, 2) for x in hi]],
        "teamColor": [round(x, 2) for x in team[0]] if team and team[0] else None,
        "animations": anims,
        "vertexColors": "COLOR_0" in attrs,
        "textures": len(j.get("images", [])),
        "externalUris": [b["uri"] for b in j.get("buffers", []) + j.get("images", []) if b.get("uri")],
        "skins": len(j.get("skins", [])),
        "materials": [m.get("name") for m in j.get("materials", [])],
        "extensions": j.get("extensionsUsed", []),
        "nodes": [n.get("name") for n in j.get("nodes", [])],
    }


# ---------------------------------------------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------------------------------------------
def fmt_size(n: int) -> str:
    return f"{n / 1048576:.1f} MB" if n >= 1048576 else f"{n / 1024:.0f} KB"


def main() -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--game", default=str(SITE.parent / "mobanew"), help="game repo (default ../mobanew)")
    ap.add_argument("--refresh-app-ads", action="store_true", help="fetch app-ads.txt again with gh api")
    args = ap.parse_args()
    game = Path(args.game).resolve()
    if not (game / "scripts/data/champion_db.gd").exists():
        print(f"error: {game} does not look like the game repo", file=sys.stderr)
        return 2
    out = Out(SITE)
    rep = Report()

    # Generation date: the game repo's last commit day (stable between runs).
    try:
        generated = subprocess.run(["git", "-C", str(game), "log", "-1", "--format=%cs"], capture_output=True,
                                   text=True, check=True).stdout.strip()
    except Exception:
        generated = ""
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", generated or ""):
        import datetime
        generated = datetime.date.today().isoformat()

    # --- champions -----------------------------------------------------------------------------------------
    loc = Loc(game)
    champs = build_champions(game, loc, rep, generated)
    by_id = {c["id"]: c for c in champs["champions"]}
    art = game / "assets/ui/art"
    for c in champs["champions"]:
        cid, slug = c["id"], c["slug"]
        base = f"src/assets/game/champions/{slug}"
        p = art / f"champ_{cid}.png"
        if p.exists():
            out.image(f"{base}/art.jpg", Image.open(p), "JPEG", Q_ART)
        else:
            rep.add("Missing", f"- {slug}: no key art `{p.relative_to(game).as_posix()}`")
        p = game / f"assets/ui/portraits/{cid}.png"
        if p.exists():
            im = Image.open(p)
            if im.size != (256, 256):
                im = resize_to(im, (256, 256))
            out.image(f"{base}/portrait.webp", im, "WEBP", Q_WEBP)
        else:
            rep.add("Missing", f"- {slug}: no portrait")
        for s in "pqwer":
            p = game / f"assets/ui/skills/{cid}_{s}.png"
            if p.exists():
                out.image(f"{base}/skills/{s}.webp", Image.open(p), "WEBP", Q_WEBP)
            else:
                rep.add("Missing", f"- {slug}: no skill icon {s}")
        p = game / f"assets/champions/champ_{cid}.glb"
        if p.exists():
            out.copy(f"public/models/{slug}.glb", p)
            c["hasModel"] = True
        else:
            rep.add("Missing", f"- {slug}: no 3D model")

    # --- models: findings --------------------------------------------------------------------------------------
    models = {}
    for c in champs["champions"]:
        if c["hasModel"]:
            models[c["slug"]] = glb_info((SITE / f"public/models/{c['slug']}.glb").read_bytes())
    meta_p = game / "assets/champions/anim_meta.json"
    anim_meta = json.loads(meta_p.read_text(encoding="utf-8")) if meta_p.exists() else {}

    # --- releases, screens -------------------------------------------------------------------------------------
    releases = build_releases(game, rep)
    screens = build_screens(game, out, rep, generated)

    # --- brand, badges, backgrounds, cut-outs, trophies ---------------------------------------------------------
    out.copy("src/assets/game/brand/wordmark.png", art / "logo_wordmark.png")
    out.copy("src/assets/game/brand/icon.png", game / "assets/icon/icon_1024.png")
    out.copy("src/assets/game/brand/hanx-white.svg", game / "art/brand/hanx/hanx-primary-white.svg")
    out.copy("src/assets/game/brand/hanx-black.svg", game / "art/brand/hanx/hanx-primary-black.svg")

    badges = {"app-store": {}, "google-play": {}}
    stores = game / "art/brand/stores"
    for p in sorted(stores.glob("*_badge_*.*")):
        m = re.match(r"^(app_store|google_play)_badge_([a-z]{2})\.(svg|png)$", p.name)
        if not m or m.group(2) not in LANGS:
            continue
        kind = m.group(1).replace("_", "-")
        if kind == "google-play" and m.group(3) != "png":
            continue
        rel = f"badges/{kind}-{m.group(2)}.{m.group(3)}"
        out.copy(f"src/assets/game/{rel}", p)
        badges[kind].setdefault(m.group(2), []).append(rel)
    for kind in badges:
        missing = [l for l in LANGS if l not in badges[kind]]
        rep.add("Store badges", f"- {kind}: files for {', '.join(sorted(badges[kind])) or 'none'}; no file for "
                                f"{', '.join(missing) or 'none'} (use the English badge)")

    for sky in BG_SKIES:
        out.copy(f"src/assets/game/bg/{sky}.webp", game / f"art/store/v2/src/bg_{sky}.webp")
    for srcname, name in BG_OTHER.items():
        out.image(f"src/assets/game/bg/{name}.jpg", Image.open(art / srcname), "JPEG", Q_BG)
    cuts = {}
    for p in sorted((game / "art/store/v2/src").glob("*.webp")):
        if p.name.startswith("cut_") and p.stem[4:] in by_id:
            name = by_id[p.stem[4:]]["slug"]
        elif p.name in CUT_EXTRA:
            name = CUT_EXTRA[p.name]
        else:
            continue
        out.copy(f"src/assets/game/cut/{name}.webp", p)
        cuts[name] = p.name
    for gid, name in TROPHIES.items():
        out.copy(f"src/assets/game/trophy/{name}.png", art / f"trophy_{gid}.png")

    # --- share images ------------------------------------------------------------------------------------------
    og_src = {}
    for l in LANGS:
        cands = [game / f"build/store_v2/out/{l}/feature/F1_play_feature.png",
                 game / f"build/store_v2/out/{l}/header/H1_header_21x9.png"]
        chosen = None
        for p in cands:
            if not p.exists():
                continue
            w, h = Image.open(p).size
            s = max(OG_SIZE[0] / w, OG_SIZE[1] / h)
            if s <= OG_MAX_UPSCALE:
                chosen = (p, s)
                break
            rep.add("Share images", f"- {l}: `{p.relative_to(game).as_posix()}` skipped (needs {s:.2f}x upscale)")
        if not chosen:
            rep.add("Missing", f"- og/{l}.jpg: no localized marketing image within {OG_MAX_UPSCALE}x")
            continue
        out.image(f"public/og/{l}.jpg", resize_to(Image.open(chosen[0]), OG_SIZE), "JPEG", Q_OG)
        og_src[l] = chosen[0].relative_to(game).as_posix()
        rep.add("Share images", f"- {l}: from `{og_src[l]}` (scale {chosen[1]:.3f}, center crop)")

    # --- app-ads.txt -------------------------------------------------------------------------------------------
    ads = SITE / "public/app-ads.txt"
    if args.refresh_app_ads or not ads.exists():
        try:
            b64 = subprocess.run(["gh", "api", "repos/hanxgames/hanxgames.net/contents/app-ads.txt", "--jq", ".content"],
                                 capture_output=True, text=True, check=True).stdout
            out.put("public/app-ads.txt", base64.b64decode("".join(b64.split())))
        except Exception as e:     # keep going; report it
            rep.add("Missing", f"- public/app-ads.txt: gh api failed ({e.__class__.__name__})")
    else:
        out.written["public/app-ads.txt"] = ads.stat().st_size

    # --- data files --------------------------------------------------------------------------------------------
    out.json("src/data/game/champions.json", champs)
    out.json("src/data/game/releases.json", releases)
    out.json("src/data/game/screens.json", screens)
    out.json("src/data/game/assets.json", {
        "generated": generated,
        "badges": {k: {l: v for l, v in sorted(badges[k].items())} for k in badges},
        "badgeFallback": "en",
        "bg": [f"bg/{s}.webp" for s in BG_SKIES] + [f"bg/{n}.jpg" for n in BG_OTHER.values()],
        "cut": [f"cut/{n}.webp" for n in sorted(cuts)],
        "trophy": [f"trophy/{n}.png" for n in TROPHIES.values()],
        "og": {l: f"/og/{l}.jpg" for l in og_src},
        "models": {s: {"path": f"/models/{s}.glb", "animations": [a["name"] for a in m["animations"]],
                       "suggested": next((a["name"] for a in m["animations"] if a["name"] == "cast_r"),
                                         m["animations"][0]["name"] if m["animations"] else None)}
                   for s, m in models.items()},
    })

    removed = out.prune()

    # --- checks ------------------------------------------------------------------------------------------------
    expected = ["src/assets/game/brand/wordmark.png", "src/assets/game/brand/icon.png",
                "src/assets/game/brand/hanx-white.svg", "src/assets/game/brand/hanx-black.svg",
                "public/app-ads.txt"] + [f"src/assets/game/bg/{s}.webp" for s in BG_SKIES]
    for c in champs["champions"]:
        b = f"src/assets/game/champions/{c['slug']}"
        expected += [f"{b}/art.jpg", f"{b}/portrait.webp"] + [f"{b}/skills/{s}.webp" for s in "pqwer"]
        expected.append(f"public/models/{c['slug']}.glb")
    for l in LANGS:
        expected += [f"src/assets/game/screens/{l}/{s}.jpg" for s in SCENES]
        expected += [f"src/assets/game/screens/{l}/seq/{n:02d}.jpg" for n in range(1, 7)]
        expected.append(f"public/og/{l}.jpg")
    missing = [p for p in expected if not (SITE / p).exists()]
    for p in missing:
        rep.add("Missing", f"- `{p}`")
    n_champ = len(champs["champions"])
    bad_lang = [c["slug"] for c in champs["champions"]
                if any(set(x) != set(LANGS) for x in [c["title"], c["identity"], c["passive"]["name"], c["passive"]["desc"]]
                       + [a[f] for a in c["abilities"] for f in ("name", "desc")])]

    # --- report ------------------------------------------------------------------------------------------------
    total = sum(out.written.values())
    by_dir: dict[str, int] = {}
    for rel, n in out.written.items():
        parts = rel.split("/")
        key = "/".join(parts[:3]) if parts[0] == "src" else "/".join(parts[:2])
        if rel.startswith("src/assets/game/"):
            key = "/".join(parts[:4])
        by_dir[key] = by_dir.get(key, 0) + n
    write_report(rep, champs, releases, screens, models, anim_meta, out, total, by_dir, removed, generated)
    out.written["tools/extract_report.md"] = (SITE / "tools/extract_report.md").stat().st_size

    fb = len(rep.sections.get("Translation fallbacks", []))
    print(f"Moba Manager site extraction from {game}")
    print(f"  champions: {n_champ} ({sum(c['hasModel'] for c in champs['champions'])} with models), "
          f"8 languages each{'' if not bad_lang else '; INCOMPLETE: ' + ', '.join(bad_lang)}")
    print(f"  translation fallbacks: {fb} (see tools/extract_report.md)")
    print(f"  releases: {len(releases['releases'])} ({', '.join(r['id'] for r in releases['releases'])})")
    print(f"  screens: {sum(len(v) for v in screens['screens'].values())} + slideshow "
          f"{sum(len(v) for v in screens['seq'].values())} frames, {len(LANGS)} languages")
    print(f"  files: {len(out.written)} written/kept, {len(out.changed)} changed this run, {len(removed)} stale removed")
    print(f"  total size: {fmt_size(total)}")
    print(f"  missing expected paths: {len(missing)}")
    return 0 if not missing and not bad_lang and n_champ == 40 else 1


def write_report(rep, champs, releases, screens, models, anim_meta, out, total, by_dir, removed, generated):
    L = [f"# Extraction report", "",
         f"Generated by `tools/extract_game.py` from the game repo (last game commit {generated}). Rewritten on every run.",
         ""]
    L += ["## Summary", "",
          f"- Champions: {len(champs['champions'])}; strings in {len(LANGS)} languages ({', '.join(LANGS)}).",
          f"- Releases: {len(releases['releases'])}, newest first: "
          + ", ".join(f"{r['id']} ({r['date']})" for r in releases["releases"]) + ".",
          f"- Screens: {sum(len(v) for v in screens['screens'].values())} stills (1920x1080) and "
          f"{sum(len(v) for v in screens['seq'].values())} slideshow frames (1280x720).",
          f"- Files: {len(out.written)}, total {fmt_size(total)}."
          + (f" Removed stale: {', '.join(removed)}." if removed else ""), ""]
    L += ["| Folder | Size |", "|---|---|"] + [f"| `{k}` | {fmt_size(v)} |" for k, v in sorted(by_dir.items())] + [""]
    L += ["## Notes on the data", "",
          "- `cooldown` is the number the game shows on the champion card: `cd` in `champion_db.gd` x "
          "`MatchConst.DISPLAY_SCALE` (2), cut to an integer (`champion_sheet.gd`). Torvak Q: `cd` 8 -> shown 16 s.",
          "- Strings are looked up like `Loc.t` in `scripts/core/loc.gd`: `data/i18n/<lang>/*.json` read in file-name "
          "order (later file wins), plural arrays use their first form, empty strings are ignored; a missing string "
          "falls back to English, and English falls back to the Turkish source. Class labels use the context key "
          "`sınıf|<label>` first (`Loc.tc`), as the champion card does, so the class `marksman` is 'Marksman' while the "
          "role `adc` is 'ADC'.",
          "- Labels are in natural case; the game shows role, class and curve chips upper-cased.",
          "- `releases[].date` is the Android release day. `ios` is the iOS build that shipped the same list; it is "
          "`null` for 2.0.5 and 2.0.4 (no iOS build carried those lists on their own; iOS launched with 1.0.0 on "
          "2026-11-04 and got them in 1.0.1). iOS 1.0.4 (2026-11-15, purchase-receipt fix only, 'Bug fixes and "
          "improvements.') has no row of its own; its fix also shipped in 1.0.5 (row 2.0.9).",
          "- Notes are the Google Play 'What's new' lines (Android; the App Store text of the same release is longer "
          "for 2.1.0 and drops the low-end-phone line in 2.1.1). 2.1.2 / 1.1.2 is never listed.",
          "- The 2.0.8 note starts with the heading line 'The big career update:' (kept as the first line).", ""]
    for sec in ["Releases", "Store badges", "Share images", "Screens", "Missing"]:
        if rep.sections.get(sec):
            L += [f"## {sec}", ""] + rep.sections[sec] + [""]
    if not rep.sections.get("Screens"):
        L += ["## Screens", "", "- Every scene used the picked frame from `tools/store/v2_picks.json` at 2560x1440; all "
              "64 picks and the 48 slideshow frames (`SEQ_PICKS`) were checked by eye on 2026-12-02 (no covering popups; "
              "signing, trophy and drawer overlays are the scene itself). Look again after new captures.", ""]
    if not rep.sections.get("Missing"):
        L += ["## Missing", "", "- Nothing: every path in the contract exists for all 40 champions and 8 languages.", ""]
    fbs = rep.sections.get("Translation fallbacks", [])
    L += ["## Translation fallbacks", ""]
    if fbs:
        L += ["| Language | Champion | Field | Shown instead |", "|---|---|---|---|"] + fbs + [""]
    else:
        L += ["- None: every champion string and label has its own translation in all 7 translated languages.", ""]
    # models
    L += ["## 3D models (public/models/<slug>.glb)", ""]
    if models:
        allanims = {}
        for s, m in models.items():
            allanims.setdefault(tuple(a["name"] for a in m["animations"]), []).append(s)
        self_contained = all(not m["externalUris"] for m in models.values())
        vcols = all(m["vertexColors"] for m in models.values())
        tex = sum(m["textures"] for m in models.values())
        skins = sum(m["skins"] for m in models.values())
        exts = sorted({e for m in models.values() for e in m["extensions"]})
        mats = sorted({x for m in models.values() for x in m["materials"]})
        sizes = [out.written[f"public/models/{s}.glb"] for s in models]
        parts = sorted({x for m in models.values() for x in m["nodes"] if x and not x.startswith("champ_")})
        ult = [a["seconds"] for m in models.values() for a in m["animations"] if a["name"] == "cast_r"]
        heights = {s: m["bounds"][1][1] - m["bounds"][0][1] for s, m in models.items()}
        bottoms = [m["bounds"][0][1] for m in models.values()]
        teams = sorted({tuple(m["teamColor"]) for m in models.values() if m["teamColor"]})
        lo_s, hi_s = min(heights, key=heights.get), max(heights, key=heights.get)
        L += [f"- {len(models)} files, {fmt_size(sum(sizes))} together ({fmt_size(min(sizes))} to {fmt_size(max(sizes))}).",
              f"- Self-contained: {'yes' if self_contained else 'NO'}: one embedded binary buffer, no external URIs, "
              f"{tex} textures in total. Colour comes from vertex colours (`COLOR_0` on every mesh: "
              f"{'yes' if vcols else 'no'}) on plain PBR materials (metallic 0, roughness 0.85).",
              f"- Materials: {', '.join(mats)}. `M_Vertex` = white base x vertex colour; `M_Team` baseColorFactor "
              f"{' / '.join(str(list(t)) for t in teams) or 'none'} (the game swaps in the team colour with its own "
              "shader; on the web it stays as exported); `M_Glow` is emissive white with "
              "`KHR_materials_emissive_strength` (three.js / model-viewer support it).",
              f"- Extensions used: {', '.join(exts) or 'none'}. Skins: {skins} (no skeleton): each model is a root node "
              f"with rigid part nodes ({', '.join(parts)}) animated by translation / rotation / scale channels.",
              f"- Size in rest pose (Y up): {heights[lo_s]:.2f} ({lo_s}) to {heights[hi_s]:.2f} ({hi_s}) units tall; "
              f"lowest point y = {min(bottoms):.2f} to {max(bottoms):.2f} (origin is roughly at ground level). Frame "
              "the camera on the bounding box rather than a fixed distance.",
              "- Animations: only the ability clips baked in Blender; **there is no idle or walk clip** (the game "
              "animates idle, breathing and walking procedurally in `scripts/match/unit_visual.gd`). For the web viewer: "
              "show the rest pose with a slow turntable and play `cast_r` (the ultimate, "
              f"{min(ult):.1f} to {max(ult):.1f} s, in {len(ult)} of {len(models)} models) once on load or on click; "
              "loop it with a pause rather than continuously. Clip sets:"]
        for names, slugs in sorted(allanims.items(), key=lambda x: -len(x[1])):
            L.append(f"  - `{'`, `'.join(names)}`: {len(slugs)} model{'s' if len(slugs) != 1 else ''} "
                     f"({', '.join(sorted(slugs))})")
        L.append("- Per-clip length and hit timing are in the game's `assets/champions/anim_meta.json` "
                 f"({len(anim_meta)} entries); `src/data/game/assets.json` lists each model's clips.")
        L.append("")
    (SITE / "tools").mkdir(exist_ok=True)
    (SITE / "tools/extract_report.md").write_bytes("\n".join(L).rstrip("\n").encode("utf-8") + b"\n")


if __name__ == "__main__":
    sys.exit(main())
