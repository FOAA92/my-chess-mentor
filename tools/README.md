# Asset tools

Scripts used to build the files in assets/. They run on a developer machine, not in the app.

- slim_staunton.mjs: Poly Haven chess set (2k glTF) to assets/models/chess_set_1k.glb (one of each piece plus the board, 1k WebP).
- slim_modern.mjs: Khronos "A Beautiful Game" GLB to assets/models/modern_set_1k.glb (one of each piece plus the board, simplified, quantized, meshopt, 1k WebP).
  Needs: npm i @gltf-transform/core @gltf-transform/functions @gltf-transform/extensions sharp meshoptimizer
- make_thumbs.py: renders the picture tiles in assets/thumbs from the running app (python -m http.server 8765 in the repo, then python make_thumbs.py).
  Reads the catalog from a JSON dump of js/board_styles.js (see the script). Needs: playwright, pillow.
- Scenes: each Poly Haven HDRI (2k .hdr) becomes NAME_light.hdr (512 x 256, for lighting) and NAME_back.jpg (2048 x 1024, ACES tone mapped, for the background), made with OpenCV.
- sample_puzzles.py: reads lichess_db_puzzle.csv.zst (database.lichess.org, CC0) and writes data/puzzles/ (9,177 puzzles in 200-point bands: rating deviation 80 or less, popularity 85 or more, 400 plays or more, at least 120 per focus theme).
- build_opening_sets.py: builds data/openings_builtin.json from the Lichess masters explorer (your side: most played master move; other side: replies with 12% or more, up to 3). Line names are then shortened to where each line splits from the others (see the commit of 2026-12-15).
- test_coach_50.mjs: acceptance test for the coach while you play (P3). Runs js/playcoach.js on 50 bundled puzzle positions with native Stockfish (set the path in the script): the solution must never be flagged, wrong moves should be, and every move the coach names must be legal. Result on 2026-12-15: 0 false alarms, 49 of 50 wrong moves flagged, 0 claim failures.
- build_academy.py: builds data/academy.json (P4 Academy). Lessons are written in the script; endgame positions and quiz answers are checked against the Lichess tablebase, puzzles are picked from data/puzzles by theme, lines and puzzle moves are checked with python-chess. Run from the repo root.
- build_greats.py: builds data/greats/ (famous player opponents). Download the PGN Mentor player zips (Morphy, Steinitz, Lasker, Capablanca, Alekhine, Botvinnik, Tal, Petrosian, Spassky, Fischer, Karpov, Kasparov, Kramnik, Anand, Carlsen, Nakamura, Caruana) into a folder outside the repo, unzip, then run `python3 tools/build_greats.py FOLDER`. Book: the player's own moves in the first 14 half-moves, kept where a position came up in 2 or more of their games. Style numbers are set in the script.
- build_eco.py: builds data/eco.json (opening names by position) from the Lichess chess-openings TSV files (CC0). Key: placement, side to move and castling (en passant left out).
- build_academy.py also builds the 2026-12-15 units (pieces, opening principles, strategy, attack, the mind, classic games) with three new task types: show (pages on a teaching board; replay = a game move by move with notes), tapset (tap every square that ...; answers computed with python-chess) and reach (move one piece to a square in the fewest moves; par found by a search).
- build_classics.py: builds data/classics.json (Classic games tab) from the same PGN Mentor folder as build_greats.py: `python3 tools/build_classics.py FOLDER`.

- build_battle_assets.mjs: builds assets/battle from the KayKit Adventurers and Skeletons packs (needs @gltf-transform and meshoptimizer installed where you run it).
- test_battle.mjs: node test for Battle mode rules, plus the attacker win rate table for every piece pairing.

- test_party.mjs: party minigame checks (no errors, sane scores, skill matters, even matches close). Run: node tools/test_party.mjs

- explorer.py: Lichess masters explorer with a disk cache, used by the opening builders (one request at a time).
- build_tutorials.py, build_opening_sets.py: tutorials and starter sets from the masters explorer (see the notes at the top of each).
- build_traps.py: opening traps, each move order and every "mistake" checked with the engine in vendor/stockfish.
- build_club_mistakes.mjs: mistakes club players make in each tutorial's lines (Maia-3 for how people play, Stockfish for what loses). Run after build_tutorials.py.
- academy_more.py: lessons added on 2026-12-22; run through build_academy.py. Run after build_club_mistakes.mjs, because three lessons use its data.
- build_glossary.py: the glossary. Run after build_academy.py (it checks the lesson links).
- maia_node.mjs: runs the app's human-like model in node.
- test_content.mjs: checks all teaching data offline: node tools/test_content.mjs
- test_coach_50.mjs now uses the engine that ships with the app. Result on 2026-12-22: 0 false alarms, 50 of 50 wrong moves flagged, 0 claim failures.
- test_data_safety.mjs: saved progress cannot be lost (profiles, restore, replaced sets), with a small fake storage: node tools/test_data_safety.mjs
