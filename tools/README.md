# tools/extract_game.py: rerun after a game update

1. Update the game repo (`../mobanew`, read only here) and make sure Python 3 with Pillow is installed (`pip install pillow`).
2. From the site repo root run `python tools/extract_game.py --game ../mobanew`; it prints a summary and exits 0 when nothing is missing.
3. It rewrites `src/data/game/*.json`, `src/assets/game/**`, `public/models/*.glb`, `public/og/*.jpg` and `tools/extract_report.md`; unchanged files keep their bytes, stale generated files are deleted.
4. New champions come from `scripts/data/champion_db.gd` and `data/i18n/<lang>/*.json` automatically; read the "Translation fallbacks" table in the report.
5. A new release appears once `docs/ajanlar/magaza_notlar_<date>.md` (10-language notes) exists and the ledger `docs/ajanlar/surum.md` lists that Android version under "Yayındaki sürümler" with a date.
6. New screenshots: refresh `build/store_v2/raw/` and `tools/store/v2_picks.json` in the game, then open the new frames and adjust `SEQ_PICKS` / `SCREEN_OVERRIDES` at the top of the script if a frame shows a popup.
7. Backgrounds, cut-outs, trophies and badges use the name tables at the top of the script (`BG_OTHER`, `CUT_EXTRA`, `TROPHIES`); add a row for a new file.
8. `public/app-ads.txt` is fetched with `gh api` only when missing; pass `--refresh-app-ads` after the ads file changes on hanxgames.net.
9. Run it twice: the second run must report `0 changed this run`, otherwise something is not deterministic.
10. Commit the regenerated files together with the site change that needs them; check the total size line before committing.
