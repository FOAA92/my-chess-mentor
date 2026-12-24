# Assets and licences

Every asset shipped in this public repo, its source and its licence.

| Asset | Files | Source | Licence |
|---|---|---|---|
| Outfit font (400, 500, 600) | fonts/Outfit_*.woff2 | Google Fonts, Outfit by Rodrigo Fuenzalida | SIL Open Font License 1.1 |
| JetBrains Mono font | fonts/JetBrains-Mono_100-800.woff2 | Google Fonts, JetBrains Mono by JetBrains | SIL Open Font License 1.1 |
| App look (tokens, components, icons) | css/tokens.css, css/components.css, js/icons.js | Remy's own design system, made with Claude | Original work, GPL-3.0 with the app |
| Logo mark | img/logo.svg | Remy's own design system, made with Claude | Original work, GPL-3.0 with the app |
| Chess pieces | inline SVG symbols in index.html | Drawn for this app with Claude | Original work, GPL-3.0 with the app |
| three.js r187 (3D board) | vendor/three/ (three.module.min.js bundled from the npm package, plus addon files: controls, loaders, post-processing, Reflector, RoundedBoxGeometry, meshopt decoder) | three.js authors, npm package three 0.187.0 | MIT (vendor/three/LICENSE) |
| Chess set: pieces and marble board (3D model) | assets/models/chess_set_1k.glb (one of each piece plus the board, textures cut to 1k WebP) | Poly Haven, "Chess Set" by Riley Queen, https://polyhaven.com/a/chess_set | CC0 |
| Modern chess set (3D model, pieces and green marble board) | assets/models/modern_set_1k.glb (one of each piece plus the board, simplified, 1k WebP) | "A Beautiful Game" by Moeen Sayed and Mujtaba Sayed, released by the Academy Software Foundation; glTF by Ed Mackey; Khronos glTF Sample Assets, https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/ABeautifulGame | CC BY 4.0 (credit shown in the app under Look and feel, Pieces) |
| Scene: Lounge | assets/scenes/lounge_* | Poly Haven, "Lythwood Lounge", https://polyhaven.com/a/lythwood_lounge | CC0 |
| Scene: Fireside | assets/scenes/fireside_* | Poly Haven, "Fireplace" by Greg Zaal, https://polyhaven.com/a/fireplace (colour balance adjusted) | CC0 |
| Scene: Ballroom | assets/scenes/ballroom_* | Poly Haven, "Ballroom" by Sergej Majboroda, https://polyhaven.com/a/ballroom | CC0 |
| Scene: Castle | assets/scenes/castle_* | Poly Haven, "Monkstown Castle", https://polyhaven.com/a/monkstown_castle | CC0 |
| Scene: Neon studio | assets/scenes/neon-studio_* | Poly Haven, "Neon Photostudio" by Sergej Majboroda, https://polyhaven.com/a/neon_photostudio | CC0 |
| Picture tiles | assets/thumbs/*.webp | Rendered from this app (tools/make_thumbs.py) | Original work, GPL-3.0 with the app |
| Sounds | js/sound.js (synthesized live, no files) | Made for this app with Claude | Original work, GPL-3.0 with the app |
| Puzzles | data/puzzles/*.json (9,177 puzzles) | Lichess puzzle database, https://database.lichess.org/#puzzles | CC0 |
| Academy lessons | data/academy.json (119 lessons, 271 tasks, 18 units in Waitzkin's order) | Text written for this app with Claude; positions checked on the Lichess tablebase (https://tablebase.lichess.ovh), puzzles from the Lichess puzzle database, lines from the Lichess masters explorer; built by tools/build_academy.py | Text: original work, GPL-3.0 with the app. Puzzles: CC0. Moves and results: facts |
| Starter opening sets | data/openings_builtin.json (31 sets, 324 lines) | Move sequences from the Lichess masters explorer (most played master moves), https://lichess.org/analysis#explorer | Chess moves are facts; built by tools/build_opening_sets.py |
| Studio light map (HDRI) | assets/env/studio_512.hdr (cut to 512 x 256) | Poly Haven, "Studio Small 09", https://polyhaven.com/a/studio_small_09 | CC0 |
| Oak veneer texture | assets/textures/oak_*.webp | Poly Haven, "Oak Veneer 01", https://polyhaven.com/a/oak_veneer_01 | CC0 |
| Walnut veneer texture | assets/textures/walnut_*.webp | Poly Haven, "American Walnut Veneer", https://polyhaven.com/a/american_walnut_veneer | CC0 |
| Neon board, labels, effects, fallback pieces | js/board3d.js, js/board3d_assets.js (drawn in code) | Made for this app with Claude | Original work, GPL-3.0 with the app |
| Stockfish 19 lite | vendor/stockfish/ | Stockfish.js by Nathan Rugg | GPL-3.0 |
| chess.js 0.10.3 | vendor/chess.js | Jeff Hlywa | BSD-2-Clause |

Add a row here before adding any new model, texture, sound or font. Only CC0, public domain, or licences that
allow redistribution in a public repo.
| Human-like opponent model | vendor/maia3/maia3_5m_fp16.onnx (12,224,112 bytes) | Maia-3 5M, University of Toronto CSSLab, https://github.com/CSSLab/maia3; ONNX export from the npm package maia3-js 0.2.0 (MIT); converted to half precision by tools/convert_maia_fp16.py; details in vendor/maia3/README.md | AGPL-3.0 (vendor/maia3/LICENSE) |
| Model runtime | vendor/onnxruntime/ (ort.wasm.min.mjs, ort-wasm-simd-threaded.mjs and .wasm, 1.31.1) | ONNX Runtime Web, Microsoft, https://github.com/microsoft/onnxruntime | MIT (vendor/onnxruntime/LICENSE) |
| Famous player openings | data/greats/ (index.json plus one opening book per player, 17 players) | Built by tools/build_greats.py from the player game collections of PGN Mentor, https://www.pgnmentor.com/files.html#players; only counts and opening moves ship, never the game files | Game moves and results: facts. Numbers: original work, GPL-3.0 with the app |
| Opening names | data/eco.json (3,864 named positions) | Lichess chess-openings, https://github.com/lichess-org/chess-openings, built by tools/build_eco.py | CC0 |
| Classic games in the Academy | Morphy vs Duke of Brunswick and Count Isouard (Paris 1858), Anderssen vs Kieseritzky (London 1851), Byrne vs Fischer (New York 1956), Anderssen vs Dufresne (Berlin 1852), Steinitz vs von Bardeleben (Hastings 1895), Capablanca vs Tartakower (New York 1924), Botvinnik vs Capablanca (AVRO 1938), Short vs Timman (Tilburg 1991) | Historical game scores | Moves: facts (the 1851 and 1858 games are also public domain). Notes: original work, GPL-3.0 with the app |
| Classic games library | data/classics.json (19 famous games) | Built by tools/build_classics.py from the PGN Mentor player collections; the 1851 and 1852 games typed in from the historical record | Moves: facts (19th-century games are public domain). Titles and notes: original work, GPL-3.0 with the app |
| Opening tutorials, traps, club mistakes | data/opening_tutorials.json, data/opening_traps.json, data/opening_mistakes.json | Lichess masters explorer (moves and results); Maia-3 (move probabilities, run with the model in vendor/maia3); Stockfish 19 lite (evaluations) | Moves and statistics are facts; text is original work, GPL-3.0 with the app |
| Glossary | data/glossary.json | Written for the app | Original work, GPL-3.0 with the app |
| Playbook templates | data/playbook_templates.json | Written for the app; lines are the masters' most played moves from data/openings_builtin.json | Original work, GPL-3.0 with the app |

## Battle mode fighters (assets/battle)
- KayKit Character Pack: Adventurers 1.0 and Skeletons 1.0 by Kay Lousberg (kaylousberg.com), CC0 1.0. Source: github.com/KayKit-Game-Assets. Trimmed to the props each fighter uses, animations shared in anims.glb, compressed with meshopt (tools/build_battle_assets.mjs).

## Classic games
- Game scores from PGN Mentor player collections (pgnmentor.com) and the public Lichess study qRjZ04pa (AlphaZero against Stockfish, 2017). Game scores are facts; titles and notes are our own words.

## Party minigame props (assets/party/props.glb, 2026-12-17)

Made for this app in code: tools/build_party_props.py models them in Blender (bpy 5.3.1), tools/slim_party_props.mjs
compresses them (meshopt). No outside art. Same licence as the app. Props: gem, coin, star, meteor, bomb, chest base and
lid, jousting lance, arrow, trophy, power-up frame, spike trap. Preview: tools/preview_party_props.html.

## Graphics packs (assets/packs, 2026-12-17)

Optional downloads, made by tools/build_graphics_packs.py from the same Poly Haven rooms listed above (CC0): the
"Tonemapped JPG" (8192 x 4096) and the 1k and 2k HDR of lythwood_lounge, fireplace, ballroom, monkstown_castle and
neon_photostudio, colour-matched to the shipped standard files. HD: assets/packs/hd (4096 backgrounds, 1024 light).
Ultra: assets/packs/ultra (8192 backgrounds, 2048 light). Showroom crops: assets/packs/previews. Licence: CC0.

## My fighters kit (assets/battle/kit.glb, 2026-12-17)

Helmets (great helm, horned helm, crown, plumed helm), weapons (sword, great axe, war hammer, spear, mace) and shields
(round, kite, tower), made for this app in code: tools/build_fighter_kit.py (Blender, bpy) and tools/slim_party_props.mjs
kit. They attach to the bones of the CC0 KayKit fighters. Same licence as the app.

## Opening library and notes (2026-12-17)

data/opening_library.json: every named line of the Lichess chess-openings list (CC0, https://github.com/lichess-org/chess-openings),
built by tools/build_opening_library.py. data/opening_notes_e4.json and data/opening_notes_d4.json: written for this app from
standard opening theory; same licence as the app.

## Champions HD fighters (assets/champions, 2026-12-21)

The knights' round shields (js/champion_fixes.js, 2026-12-22) are drawn in code: original work, GPL-3.0 with the app.

Twelve Battle chess fighters made for this app on Remy's laptop: six Heroic (cw_*.glb) and six Undead skeletons (cb_*.glb).
Pipeline, all local, no paid service: design sheets with FLUX.2 [klein] 4B (Black Forest Labs, Apache-2.0) in ComfyUI;
3D shapes with TRELLIS.2-4B (Microsoft, MIT; its image encoder DINOv3 is under Meta's DINOv3 licence, which permits
commercial use; no DINOv3 weights or code are shipped here); colour painted from the sheets by our own script; rigging
with Make-It-Animatable (Apache-2.0 on its model page) through ComfyUI-UniRig; weapons made the same way from weapon
sheets (FLUX.2 klein 4B, TRELLIS.2, painted), the Undead knight's shield built in code. Animations are the CC0 KayKit clips in assets/battle/anims.glb, retargeted at run time
(js/fighter_retarget.js). Bone names follow the Mixamo naming scheme; no Mixamo assets are used. Same licence as the app.
Build notes and source files: Remy's FLOW, Operations/Live/Claude/My-Chess-Mentor/Fighters-Pilot.

## Photo looks (assets/photo, 2026-12-23)

Study at dusk, Dark modern, Candlelit hall and Crystal night (js/photo_looks.js, js/photo_light.js).

| Asset | File | Source | Licence |
|---|---|---|---|
| Four rooms (360 degree pictures and their light maps) | study_*, modern_*, hall_*, night_* | Made for this app by Remy and Claude in Google Flow (Nano Banana 2.1); light maps worked out from the pictures with tools/build_photo_rooms.py | Same licence as the app |
| Carved stone table | carved.webp, carved_n.webp | Made for this app in Google Flow (Nano Banana 2.1); relief worked out with tools/build_carved_stone.py | Same licence as the app |
| Maple squares | maple*.webp | Poly Haven, "White Maple Veneer", https://polyhaven.com/a/white_maple_veneer | CC0 |
| Walnut squares and frame | walnut*.webp | Poly Haven, "Walnut Veneer 02", https://polyhaven.com/a/walnut_veneer_02 | CC0 |
| Oak table | oak*.webp | Poly Haven, "Oak Veneer 01", https://polyhaven.com/a/oak_veneer_01 | CC0 |
| Wood, steel, marble, stone, gold and crystal of the pieces and boards | js/photo_looks.js (worked out in code) | Made for this app with Claude | Original work, GPL-3.0 with the app |

## Board sounds (assets/sounds, 2026-12-23)

Built by tools/build_piece_sounds.py from the public previews of these Freesound recordings, each marked Creative Commons 0
on its page (checked 2026-12-23). Nothing else is used.

| Used for | Recording | Author | Source | Licence |
|---|---|---|---|---|
| Wood | Chess Pieces Move (Close) | JJTaynos | https://freesound.org/s/733927/ | CC0 |
| Wood | chess pieces.wav | simone_ds | https://freesound.org/s/366065/ | CC0 |
| Wood | Chess Pieces | theunseenspirit | https://freesound.org/s/765866/ | CC0 |
| Weight of stone, glass and metal pieces | Glass: Putting down 1 | Sheyvan | https://freesound.org/s/471914/ | CC0 |
| Touch of stone | baduk2 (go stones) | Hongsungbock | https://freesound.org/s/840425/ | CC0 |
| Touch of glass | Glass cup on wood | nyxlitten | https://freesound.org/s/824378/ | CC0 |
| Touch of metal | Small Metal Object on Wooden Table | CheesyKirah | https://freesound.org/s/688725/ | CC0 |

## Scanned rooms and woods (assets/photo, 2026-12-23)

Built by tools/build_scanned_rooms.py. The two new piece shapes (js/piece_shapes.js) are made in code; their knights use the
head of the Chess Set by Riley Queen listed above (CC0).

| Asset | File | Source | Licence |
|---|---|---|---|
| Room: Old salon | salon_* | Poly Haven, "Combination Room" by Sergej Majboroda, https://polyhaven.com/a/combination_room | CC0 |
| Room: Chess cafe | cafe_* | Poly Haven, "Comfy Cafe" by Sergej Majboroda, https://polyhaven.com/a/comfy_cafe | CC0 |
| Room: Palace hall | palace_* | Poly Haven, "Old Hall" by Sergej Majboroda, https://polyhaven.com/a/old_hall | CC0 |
| Room: Wooden lounge | lodge_* | Poly Haven, "Wooden Lounge" by Greg Zaal, https://polyhaven.com/a/wooden_lounge | CC0 |
| Rosewood | rosewood*.webp | Poly Haven, "Rosewood Veneer1" by Jenelle van Heerden, https://polyhaven.com/a/rosewood_veneer1 | CC0 |
| Mahogany (sapele) | mahogany*.webp | Poly Haven, "Sapele Veneer" by Jenelle van Heerden, https://polyhaven.com/a/sapele_veneer | CC0 |
| Ash | ash*.webp | Poly Haven, "Ash Veneer" by Jenelle van Heerden, https://polyhaven.com/a/ash_veneer | CC0 |
| App icons | img/icon_*.png, img/icon-*.png | Rendered from img/logo.svg | Original work, GPL-3.0 with the app |
| Endgame drills | data/drills.json | Positions made for this app with tools/build_drills.mjs; results checked with the Lichess tablebase | Original work, GPL-3.0 with the app |
