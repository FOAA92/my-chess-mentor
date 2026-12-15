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
