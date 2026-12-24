# My Chess Mentor: instructions for Claude Code

Owner: Remy Hamel (GitHub FOAA92). English. Live site: https://foaa92.github.io/my-chess-mentor/
(GitHub Pages, branch main, folder root; publishes about a minute after a push).

## What this is

Remy's own chess simulator to play, learn, test and train with. Target: a 2026, AAA-looking successor to
Chessmaster: Grandmaster Edition (2007), plus every chess.com Premium feature rebuilt our own way, free, with AI.
Personal use first; later maybe to train other people.

Full research, feature list and build order live in Remy's FLOW folder (Google Drive mirror of his laptop):
`FLOW/Operations/Live/Claude/My-Chess-Mentor/` (PLAN.md, Feature-Map.md) and the chess knowledge in
`FLOW/Foundation/Skills/Chess/` (Knowledge/Principles, Tactics, Strategy, Endgames, Masters, Glossary;
Game-Profile, Repertoire, Ponziani-Playbook). Read them before big decisions; do not copy them into this repo.

## Phase status

- P1 Play and review: LIVE (2026-12-05). v2 LIVE (2026-12-13): whole app in Remy's design system (css/tokens.css,
  css/components.css, js/icons.js: copy updates from FLOW Lab/Templates/Design-Systems/Dark-Prism, never edit here;
  never print the design system's name in the app), coach review (js/coach.js: think first, timed hints, options
  with pros and cons, after action debrief; every claim computed in code, no LLM), js/chessutil.js, js/drills.js.
- P2 Train: LIVE (2026-12-15). js/train.js (tabs Today, Puzzles, Openings, Mistakes), js/puzzles.js (data/puzzles:
  9,177 Lichess CC0 puzzles in rating bands, Elo-style rating, Rush, Lichess daily puzzle), js/openings.js (starter
  sets data/openings_builtin.json from the masters explorer; imports from PGN or Chess-Trainer.html stay in
  localStorage only, never in the repo; spaced repetition, mastered = two clean runs in a row, as in Remy's old
  trainer), js/drills.js (mistakes deck, also fed by missed puzzles). Rebuild data with tools/.
- Research behind v2: FLOW Operations/Live/Claude/Intel/Chess-Coach-Review/ (Dossier.md, Brief.html).
- 3D presentation layer: v1 LIVE (2026-12-13). js/board3d.js (three.js r187 in vendor/three, import map in
  index.html, loaded only when 3D is on), js/boardview.js (one board API, 2D or 3D), js/board_styles.js (sets and
  boards). v2 graphics (2026-12-15): js/board3d_assets.js loads assets/ (Poly Haven CC0 Staunton set as GLB,
  studio HDRI, oak and walnut veneer); pieces built in code only as a fallback. Neon set: Fresnel rim and glow
  pads; neon board reflects (Reflector). Post: MSAA, GTAO (High), bloom, vignette, Neutral tone mapping.
  Tiers: High (desktop), Medium (phones: no GTAO, 512 reflections), Low (no post, no reflections).
  Asset pipeline: gltf-transform (dedup, prune, 1k WebP) and OpenCV for HDR and textures; keep files small.
  Look and feel v3 (2026-12-15): js/board_styles.js is the catalog (styles, finishes, boards, scenes, motion,
  sounds, themes, defaults, migrate). Styles load lazily (assets/models: Staunton CC0, Modern CC BY 4.0 with credit
  in the app, Geometric in code, My set from my_set.glb when assets/models/sets.json says mine: true; kit in
  FLOW My-Chess-Mentor/My-Set_Kit.md). Scenes in assets/scenes (light HDR + background JPG, table under board).
  Sound: js/sound.js, Web Audio synthesis per material; BoardView classifies each move. Picture tiles in
  assets/thumbs, rebuilt with tools/make_thumbs.py whenever the catalog or the look changes.
- P3 Coach while you play: LIVE (2026-12-15). js/playcoach.js (lastMove with null-move threat check, candidates
  multipv 3 with pros and cons from coach.features, blunder check: win-chance loss of 10 points or more holds the move,
  plan from attack maps). Settings in localStorage mcm.coach.v1. Acceptance: tools/test_coach_50.mjs.
- P4 Academy: LIVE (2026-12-15). js/academy.js, data/academy.json built by tools/build_academy.py (29 lessons in 7 units,
  endgame first: basic mates, king and pawn, tactics, mate patterns, rook endings, defence, Ponziani). Tasks: play vs
  perfect play (Lichess tablebase; engine fallback offline, slips then unchecked), bundled Lichess puzzles by theme,
  questions (tablebase-checked answers where marked), opening lines. Lesson text is written for the app, never copied
  from FLOW. Review gaps 1, 3, 7, 14, 30, 60 days; progress in localStorage mcm.academy.v1. Rebuild after any edit.
- P6 My patterns: LIVE (2026-12-15). js/patterns_data.js (all public chess.com games, one monthly archive at a time,
  never in parallel; finished months fetched once; stored in IndexedDB mcm-patterns, not localStorage),
  js/patterns_stats.js (pure, testable in node: filters, breakdown by 15 dimensions, openings by name and by first
  moves, Wilson 95% ranges, score vs Elo expected, leak rules with minimum samples), js/patterns.js (filter bar with
  game-count and date ranges, custom dates, compare with the period before; drill-down chips; engine scan depth 9;
  fixes open Academy lessons or Train). Research: FLOW Operations/Live/Claude/Intel/My-Patterns/Dossier.md.
  Opponent tab (js/opponent.js, 2026-12-15): an opponent's public games (last 12 months, 3 years or all), what they play by
  colour, matchup labels (Strength, Weakness, Threat, Opportunity, rules shown in the app), head to head from your games,
  drill set from their lines into Train (localStorage). Chess data only: no times of day or other personal habits.
- P5 Sparring: built 2026-12-15. js/maia.js (Maia-3 5M fp16 in vendor/maia3, AGPL-3.0; ONNX Runtime Web 1.31.1 wasm,
  single thread, in vendor/onnxruntime, MIT; both cached in Cache Storage mcm-maia-v1 after the first download). Encoding
  checked equal to maia3-js on 1,708 positions; fp16 file agrees with fp32 on the top move in 99.42% of 345 positions.
  Play: Opponent = Engine or Human-like (rating 600 to 2600, Lichess blitz scale), opening variety (samples its first
  6 moves), human pause, Start from any Train set line (also opponent drill sets). Settings in mcm.opponent_play.v1.
- Profiles and data: LIVE (2026-12-15). js/data_panel.js (rail button Profiles and data): several profiles on one device
  (each holds its own copy of every personal localStorage key; switching saves the current set as mcm.bundle.<id> and loads
  the other), what is stored, backup file (optionally with downloaded games from IndexedDB), restore, reset profile, reset
  everything (localStorage mcm.*, IndexedDB mcm-patterns, Cache Storage mcm-*). Any new personal key must start with mcm.
- Remy's walkthrough fixes: LIVE (2026-12-15, evening). Feedback list in FLOW My-Chess-Mentor/Feedback-Remy_2026-12-15.md.
  Layout: the board is the centre on every page (css --bsz: as big as the screen height allows; the side panel scrolls on its
  own), player bars above and below with names, captured pieces and material lead, a capture chip and flash on the board
  (app.js trays()). Review: move panel first (#rv-focus, drawFocus: label, best move, what happened, options with pros and
  cons for EVERY move, both sides, noteFor per row, cached in rev.allNotes), show-the-best-move toggle, play from here,
  opening name (data/eco.json, tools/build_eco.py), back to My games, share (link with the game in the hash #review=,
  copy PGN or FEN, open on Lichess), clickable labels in the report, hover readout on the win chance graph, hint and
  solution buttons at once in key moments, more key moments (review.js keyMoments: up to 8 errors, 3 only-moves),
  reveal is a toggle. Keyboard shortcuts everywhere (press ?). Famous players: Play > Opponent > Famous player
  (data/greats, tools/build_greats.py; book first, then Maia at a chosen strength with a style lean; names only, no
  portraits or voices). Academy v2: 65 lessons in 13 units in Waitzkin's order (pieces, opening principles, endgames,
  tactics, mates, strategy, attack, defence, mind, classic games, Ponziani) with task types show, tapset, reach
  (academy.js). Look and feel: every change plays a sample on the board. My patterns explains the time controls.
- Phone fixes (2026-12-16, after a friend's phone test): 3D player camera steeper on phones (polar 0.5), taps choose between the
  piece hit and the square under the finger (board3d.js choosePick), phones use the low tier, phones START IN 2D until the
  person picks a mode on that device (boardview.js isPhone, v.modeChosen), the game in progress is saved
  in mcm.play_current.v1 and resumes after a reload, webglcontextlost switches to 2D (boardview.js lost3d). Test phones with
  taps on piece bodies, not square centres.
- Remy's four next features (2026-12-16): Playbooks (js/playbooks.js data, js/playbook_ui.js section; any number of user
  playbooks, chapters = opening sets in mcm.openings.user.v1 with plan and traps; templates in data/playbook_templates.json;
  practise vs the computer answers from the book (app.js practiceBook, bookNext); check games vs My patterns records;
  export/import JSON. Remy's own playbook is NOT in the repo: it is a file in FLOW (My-Chess-Mentor/Playbook_Remy_v1.json)
  imported on his devices). Progress (js/progress.js, js/progress_ui.js: points only for real practice via the
  window event mcm:xp, daily goal, streak with freezes, 18 badges, lesson stars in mcm.academy.v1 st.stars, mini-games
  Coordinates, Knight route, Find the fork, Family tab with profile switch and kids mode). Arena (js/arena.js: ranked
  games with Elo K 40 then 20 in mcm.ranked.v1, no coach and no take-backs while ranked; round-robin tournaments between
  computer players in mcm.tourney.v1, paused when leaving the page). Classic games library (data/classics.json from
  tools/build_classics.py, My games > Classic games, opens in Review).
- Classic games v2 (2026-12-16): data/classics.json is { groups, games }: 100 games in 10 groups (top 10, eras, title matches,
  humans and machines with Deep Blue 1996/1997, Deep Fritz, Deep Junior, Hydra, AlphaZero, modern, masterclass, prodigies),
  built by tools/build_classics.py from PGN Mentor player files plus the public Lichess AlphaZero study. Group chips in My games.
- Battle mode (2026-12-16): Play > Battle mode = Off, Fight every capture, Quick resolve (mcm.battle.v1). Normal chess on the
  board; a capture becomes a side-view duel: win and the capture happens, lose and the attacker is removed and the turn passes
  (king left in check, or a king losing a fight = that side loses). Attacker +10% health, own square colour +10%, damage carries
  over (play.btl.hp). js/battle_rules.js (classes, health, FEN after a lost attack), js/battle_sim.js (60 Hz duel, AI, autoDuel),
  js/battle_view.js (three.js arena; graphics 'phone' or 'full', Automatic picks by device), js/battle.js (Play glue).
  Fighters: KayKit Adventurers (white) and Skeletons (black), CC0, built by tools/build_battle_assets.mjs into assets/battle
  (one shared anims.glb, meshopt). Tests: node tools/test_battle.mjs (rules plus balance table). Battle games are not saved
  to My games and take-backs are off. Research: FLOW Operations/Live/Claude/Intel/Battle-Chess/Dossier.md.
- Battle v2 (2026-12-16, three rounds): Play > Game type = Normal chess, Battle chess, Arcade battle; Fights = I fight, the
  computer fights for me (watch), instant result; Your team = Heroes or Undead; His fighting skill = matches his chess
  strength, Easy, Normal, Hard; Fight graphics. Arcade extras (js/battle_arcade.js, each switchable): spells (bishop alive,
  once per game, cost the turn: Heal, Shield, Chains, Smite, Revive; the computer casts too), hidden traps (2 per side on
  its own half), power squares d4 and e5, shifting knights, king's last stand (checkmate leads to a fight). Positions stay
  legal chess, so chess.js and the engine keep working. Board markers via board.set({ marks: [{ sq, kind }] }) in 2D and 3D.
  Fight feel: input buffer 0.15 s, hit stop, screen shake, vibration. Arena > Fight ladder (mcm.ladder.v1): six fights
  in a row, pawn to king. Battle games keep their own move list (play.btl.moves) and cannot go to Review.
- Party minigames v2 (2026-12-16, full pack, Remy: no MVP): Play > A capture is settled by = A fight, A minigame, Mix
  (mcm.battle.v1 contest). 12 minigames, 45 s each: js/party_games.js (shared core: 12 by 12 field, stick plus one button,
  power-ups weighted to whoever is behind, traps with warnings, tie goes to the attacker, wounded pieces slower; rules for
  Gem Rush, Meteor Storm, Ring Out) and js/party_more.js (hooks: Lance Duel, Tug of War, Hot Bomb, Lava Floor, Treasure Dig,
  Dash Race, Shield Wall, Memory March, King of the Hill). js/party3d.js draws every game in three.js with the rigged
  Battle chess fighters (SkeletonUtils clone, shared anims), scene backdrops per game, full level bloom, shadows and HDR
  light. js/party.js runs a game (intro card, countdown, touch stick, skip, results). Arena > Party: practice, Party night.
  Tests: node tools/test_party.mjs (all 12: no errors, skill matters, even matches close). Laptop art pipeline (Blender
  5.1 connector, ComfyUI with Hunyuan3D 2.0 and FLUX Klein) planned next. Research: FLOW Intel/Fight-Game-Build/.
- Remy's "get it all done" round (2026-12-17):
  Lichess: js/patterns_data.js syncLichess (streams /api/games/user ndjson, only games after the newest stored on update,
  records like chess.com's; account key "name@lichess" in the same IndexedDB), site picker beside every username box
  (My patterns, Opponent, My games quick list), simulations of Lichess players use the rating as is (no +150).
  The cloud sandbox cannot reach the Lichess game export (404 page); test from a real browser.
  Party props: assets/party/props.glb from tools/build_party_props.py (bpy) + tools/slim_party_props.mjs (meshopt, scene
  quantisation volume). party3d.js propKit(prop(name, pivot)); chest opens on each Treasure Dig find; stage.win(i) puts a
  trophy over the winner; code-built shapes stay as fallback. Preview: tools/preview_party_props.html.
  Graphics packs: js/packs.js (Standard built in; HD 15.85 MB and Ultra 56.92 MB in assets/packs, built by
  tools/build_graphics_packs.py from Poly Haven CC0 colour-matched to the shipped rooms; Cache Storage mcm-pack-<lvl>,
  state mcm.packs.v1). Look and feel > Graphics packs shows comparison pictures first. All room loads go through
  Packs.sceneUrl (board3d_assets, party3d, battle_view).
  My fighters: js/fighter_kit.js (mcm.fighters.v1, applyLook on a SkeletonUtils clone: helmet on head, weapon on handslotr,
  shield on handslotl; three.js drops the dots from bone names), js/fighter_preview.js (turning preview), Arena > My
  fighters editor, Play > Your team = My fighters (battle.js dress()). Parts: assets/battle/kit.glb from
  tools/build_fighter_kit.py. Strength stays with the chess piece.
  Laptop AI 3D pass (ComfyUI + Hunyuan3D) still possible later for richer parts; the Blender connector needs Blender open
  with its MCP server started and enough free memory (eject LM Studio models first).
- Openings v2 (Remy 2026-12-17): Train > Openings starts with "What do you want to practise?": My playbooks, My imports,
  Built-in sets, Opening library (all 3,865 named lines of the Lichess list, data/opening_library.json from
  tools/build_opening_library.py), with filters (side, first move, reply, ECO group, search) in js/opening_lib.js.
  js/opening_explain.js explains every move: written notes (data/opening_notes_e4.json and _d4.json: idea, plans, strengths,
  weaknesses, traps, notes on key moves; validated by a script, every move list legal) plus facts worked out in code
  (development, centre, lines, castling, pins, gambits; costs: tempo, early queen, blocked pieces, king safety, structure,
  material), plus the masters' share and results and the Lichess cloud engine before and after. Test:
  node tools/test_opening_explain.mjs (from tools/). Library lines use ids lib:<n> in the same schedule; "Keep going"
  adds the masters' most played moves after a line ends (practice only).
- Remy's round of 2026-12-17 (evening): minigames 30 s max, practice round (15 s, does not count) and keyboard table on
  every intro card; Look > Scene background Sharp / Soft / Blurred (backBlur); Academy opening principles = the classic 10 plus
  Remy's 11th (make room for the king); Progress mini-games: intro card, medal goals, clear You win / Not this time, Next.
  Layout (js/layout.js): on screens 1280 px and wider every page is three columns, board in the centre, cards become windows
  in a left and right dock (drag the title bar to move, minimise, close; Windows menu top right with show/hide and layouts
  Balanced, All right, All left, Board focus, Reset; saved per page in mcm.layout.v1). Cards with data-nowin stay plain; a card
  can name its window with data-win-title. Phones keep one column with the board first.
  Opening tutorials (js/opening_tutorial.js, data/opening_tutorials.json from tools/build_tutorials.py, masters explorer,
  cached in tools/.explorer_cache.json): one course per opening with notes; chapters = main line (most played master moves)
  plus the opponent's main sideline; you find your own moves (hint, arrow after two misses), every move explained (note,
  what it does and costs, master share and score, the other master moves and why not the main alternative); recall run;
  "Add this line to my schedule" makes a My imports set. Progress in mcm.tutorials.v1. Train > Openings > Tutorials.
  Party pack two (js/party_extra_a.js, js/party_extra_b.js): 24 more minigames, 36 in all. Hooks add view(S) (generic 3D
  objects drawn by party3d.js makeObj), S.msg (line under the timer), button, keys ('aim', 'updown', 'dirs'), noStick,
  powers, p.z. tools/test_party.mjs covers all 36.
  Next-level fighters: research in FLOW Operations/Live/Claude/Intel/Fighter-Graphics-Pipeline/ (Dossier.md, Brief.html);
  no Mixamo or marketplace assets (public repo); pipeline waits for Remy's choice.
- Champions HD (2026-12-21): Play > Your team = Champions HD (Heroic or Undead), the default team on every device
  (old saved 'heroes' moves over once, flag teamPicked in mcm.battle.v1). 12 fighters in assets/champions (cw_* Heroic,
  cb_* Undead skeletons, weapons as separate files, champions.json lists each fighter's file and held weapons, preview.jpg),
  about 10 MB, downloaded once on the first Champions fight with a progress bar (champions.js ensure()) and kept in Cache Storage mcm-champions-v<version> (js/champions.js; bump version in champions.json when files change). Made on Remy's laptop:
  FLUX.2 klein 4B sheets, TRELLIS.2 shapes, sheet painter, Make-It-Animatable rig, AI-made weapons (same chain from weapon sheets; Undead shield in code) (sources and scripts in
  FLOW My-Chess-Mentor/Fighters-Pilot). They use the KayKit clips through js/fighter_retarget.js (runtime retarget, done in the
  fighter's own frame). Minigames use them too (party3d.js, same retarget; standard fighters if they cannot load).
  Queens' long gowns follow the hips (Edit_Rig.py in FLOW) so they do not split when walking.
- Teaching and openings round (2026-12-22, "make the app better, on your own"):
  Data bugs fixed: importing a PGN into a playbook deleted a same-named set in My imports (openings.js parseText does not
  save); deleting a playbook line moved the drill progress of the lines after it (dropLineProgress); two lessons shared the
  id "plans", so the strategy one could not be opened (now making-plan; test_content.mjs checks ids).
  Phones: the section bar has a name under each icon and slides sideways (data-short in index.html).
  Layout: always give a card data-win-title when its first line changes (questions, counts), or each title makes a new
  saved window in mcm.layout.v1.
  Academy v3: 119 lessons in 18 units (new: 6 minor pieces and queens, 9 calculation, 11 pawn structures, 16 how to study
  openings, 18 Caro-Kann). tools/build_academy.py runs tools/academy_more.py. New task type find (moves accepted within
  0.35 pawns of the engine's best, checked in the build). Quiz answers are shown in random order. Units fold, lesson
  search, "I know this: test out" (6 tasks, one miss allowed), Glossary tab (data/glossary.json, tools/build_glossary.py).
  Tutorials v2: 92 courses, 452 chapters; compact file format, unpacked in opening_tutorial.js; "rev" hides progress made
  on an older main line. Builder: tools/build_tutorials.py with tools/explorer.py (shared cache tools/.explorer_cache.json).
  Traps (js/opening_traps.js, data/opening_traps.json, tools/build_traps.py): watch, set, avoid; every trap checked with
  the engine. Club mistakes (data/opening_mistakes.json, tools/build_club_mistakes.mjs): Maia-3 at 1200 says what people
  play, Stockfish says what loses; misses go to the Mistakes deck. Progress for both in mcm.traps.v1.
  tools/maia_node.mjs runs the app's Maia in node. The Lichess player database needs a login since 2026, so it is not used.
  Playbooks: Find the holes (playbooks.js findHoles, fillHole), Add to a playbook from any line or tutorial, 7 templates.
  Built-in sets: 31 (new ids are appended; never reorder lines inside a set, progress is stored by index).
  Tests: node tools/test_content.mjs checks every lesson, line, trap, set and link offline. Run it after any data change.
- Fixes after an outside review (2026-12-22, second round; Gemini reviewed, each claim was tested before fixing):
  Data safety: js/storage_guard.js (imported first in app.js) announces a failed save (event mcm:storagefull, warning in app.js)
  and holds replaceAll(): swap the personal storage all or nothing, used by profile switch and restore. Always use it when
  replacing many keys. Downloaded games are shared between profiles: remove them only through onlyUsedBy(id) in data_panel.js.
  New profiles start without a username. Profiles and data > Free up space removes saved engine reviews.
  Opening progress follows the moves when a set is replaced (openings.js moveProgress) and goes when a set is removed.
  Delayed steps in Train and Academy use later(), which stops when the task changed (T.mode.run for tutorial chapters).
  Ranked games survive a reload. Review adds a mistake to the deck when its explanation is seen; the switch shows the truth.
  Playbook chapters with one line start after 5 half-moves; chapters with different first moves start at move one.
  Trap notes: a key must mean one move ('Nxd5@10' when a move is played twice). puzzles(..., every=True) = all themes.
  Tests: node tools/test_data_safety.mjs (run after any change to storage, profiles, openings or playbooks);
  test_content.mjs now also checks that text, puzzles and positions fit each other. Never take a replacement position from
  a reviewer without the tablebase or engine: one suggested "fix" was a draw.
- 3D upgrade (2026-12-22, "look and move like a real 2026 game"; ranked list and log in FLOW My-Chess-Mentor/3D-Upgrade/):
  Fight arena: js/arena3d.js, all built in code: chessboard floor, colonnade, statues, banners, fire bowls, mist, sky; mood
  dusk (light squares) or night (dark squares); light(scene) makes the reflections from the arena itself. Lighting rule: stage
  darker and hazier than the fighters, bright sky behind them, two strong lights from behind. battle_view.js: GRADE pass,
  camera pulls back fast and closes slowly, pace() lowers the resolution when a device is slow (never raises it).
  Champions materials: js/fighter_look.js dress(root, { army, type, full }) sorts each painted picture by colour into gold,
  plate, steel, bone, leather, cloth and glow (metal, shine, relief, light in the eyes), once, at load; also holds the hit
  flash and the burn-away effect. Any new shader on fighters must guard against invalid normals: one bad pixel blackens the
  whole picture through the bloom pass.
  Fight effects: js/fight_fx.js createFx (fixed pools: sparks, burst, ring, dust, weapon trails, bolts) and weaponTip(); each army
  has its magic colour (Heroic violet, Undead green). battle_view SCRUB pass removes invalid pixels before bloom.
  Retarget: floor motion follows body height, up and down follows leg length, feet planted in every frame.
  Champions animation: js/fighter_motion.js createMotion (stance, three attacks, special, guard, victory per piece as key poses in
  arm and leg lengths; springs between them; planted feet that step; two-bone reach for arms and legs; weapon aimed by
  weaponTip). Timing follows battle_sim.js (wind, act, rec). The shared clips are only used for falling and in minigames.
  Film shots (battle_view.js setShot, hero): a hero shot of each fighter before the count, the knockout in slow motion from low
  down, the loser is thrown (fallen, thrown: drawing only), burns away (look.burn), then the winner's pose. A tap or key skips
  them; reduced motion turns them off. fighter_motion.js also does the fall (KO, FALL), so the Death clip is only for standard fighters.
  Cloth: js/fighter_cloth.js createCloth (after dress and createMotion): each skin point gets a looseness (attribute aCloth: far from
  the bones and low = loose), two springs lag behind the body and the vertex shader moves the point. No model change.
  Minigames (party3d.js): the field stands in the fight courtyard (buildArena, lowered by DROP; NOFLOOR for lava games), camera
  fitted to the field's corners in resize(), fighters drawn 1.22 times larger with dress() and createCloth(). js/fight_passes.js
  holds the picture passes shared with the fights. Keep field colours under about 0.75, or the glow pass blows them out.
  3D board: captures in js/board3d_break.js (the piece is cut into chunks once per shape, moved in the vertex shader from one time
  value; setting key 'sparks' = Break apart, 'fade' = Knocked over); a capturing piece winds up and strikes (tween hits, STRIKE),
  pieces settle after landing, sound is timed by landing(). Rooms are white balanced at load (board3d_assets.js balance()).
  Scenes with yard use the fight courtyard with its own lights off. Rebuild tiles: tools/make_thumbs.py id,id (first shots thrown away).
  Fight sound: js/fight_sound.js createKit(ctx, out), played through sound.fight(kind, { type, on, heavy, army, pan }): layers for
  swing, weapon, target (plate, bone, cloth), thump and courtyard echo; ambience() returns its own stop function.
  Champions repairs: js/champion_fixes.js, run by champions.js fighter() on every model: drop list assets/champions/fixes.json (webs
  between arm, weapon and cape; rebuild with tools/find_champion_webs.py whenever a model or a move changes), queens' shoes and the
  king's hammer tied to the right bone, painted shields for both knights in code. fighter(..., raw = true) gives the model untouched.
- Photo looks (2026-12-23, Remy: "ultra-realistic ... our chessboards, pieces, the room, and everything"; all four picked): themes
  study_dusk, dark_modern, candle_hall, crystal_night. js/photo_looks.js (loaded only when used): piece materials cut from the solid
  (RECIPES, worked out in 3D from the place inside the block), boards built in code, tables, lamps per room (RIGS), Mirror (the pieces
  reflected in the board), crystal() (own glass maths: bend, cross, bounce; no transmission pass, so it also runs on phones).
  js/photo_light.js StillPhoto: once nothing moves, 40 pictures (High) or 14 (Medium) with lamps and lens a hair apart are averaged:
  soft shadows, smooth edges, lens blur; any movement stops it. Not on Low. Rooms: assets/photo/<room>_soft.jpg (lens blur is in the
  picture), _back.jpg (only for Sharp), _light.hdr (what shines up from below is the table). Method and targets: FLOW
  My-Chess-Mentor/Realistic-Board. Fill lamps must not mirror into the player view (the hall's moon did). Camera Seated shows the room.
- Guide (2026-12-23, Remy: "highlighted on the screen where I could go ... guide me step by step"): js/guide.js. Welcome on the first
  visit (not from a shared link), Guide button in the bar, Show me in every page header. TOURS = 8 tours of 5 to 7 steps; a step names the
  real element (sel), what it waits for (do: click, change, move, look) and when to leave it out (skip). The engine finds the element
  again every 120 ms, reopens closed windows (layout.js reveal), brings it back into view and never dead ends. Progress in mcm.guide.v1.
  A one-time card with the fight controls comes before the first fight. WHEN A PAGE CHANGES (ids, data-tab, new option): update its step,
  then walk every tour on desktop and phone: python3 tools/walk_guide.py (local server on port 8765, Playwright).
- Realism round (2026-12-23, evening; Remy: "realism is my thing ... clean up all the shitty ones"):
  Sound: js/sound.js plays real CC0 recordings (assets/sounds/<wood|stone|glass|metal>.wav, tools/build_piece_sounds.py): 8 placements,
  3 light touches, king laid down; never the same twice in a row; pitch and strength by piece. NO bells, beeps or synth tones on the board.
  Measured target: energy at 300 to 1,200 Hz, 20 dB down within 10 to 50 ms. soundPack(v): the set decides first, then the board.
  Minigames use the fight kit (KIT map in sound.js).
  Looks: default for everyone is crystal_night; freshLook() moves people off the old neon default once (lookV 2), later choices stay.
  Crystal: about a third of the see-through light is scattered inside (body in photo_looks.js crystal()). 4 new themes: cafe_club, old_salon,
  jade_palace, brass_lounge. New shapes tall and club in js/piece_shapes.js (Prof = lathe profile; parts marked alt take the other side's
  material). Scanned rooms from Poly Haven HDRIs: tools/build_scanned_rooms.py; put the RIGS lamps where the photo's windows are.
  OLDER in board_styles.js: what goes under "Older looks" in Look and feel. New looks must be realistic; do not add to the older ones.
  When the computer captures, guide.attacked() asks first (play it, or quick result; battle.ask); two contests in a row used to start by
  themselves. The board plays every move sound: never add sound.play for a move in app.js.
  Guide: the last card never puts a "go on" button where Next was, and ignores presses for 0.7 s.
- Complete-the-app rounds (2026-12-24, Remy: "iterate 3 to 10 times ... better and more complete ... compare with Gemini"):
  Table: js/play_table.js (clocks, piece choice, draw answer), Opponent = Another person on this device (play.two), dragging in 2D and 3D
  (js/board.js dragPieces, js/board3d.js held): a drag is two taps, so pages keep their own rules.
  Your own arrows and rings (right mouse button): js/boardview.js `own`, passed to both boards as `mine`; never put them in board.o.
  Analysis board (section analyse, key A): js/move_tree.js (tree, PGN with side lines, position checks; pure) and js/analysis.js. Engine jobs
  use engine.analyse(..., { tag, stale }) and engine.halt(tag); halt only stops that tag. The tablebase has no castling: ask it only with '-'.
  Offline: sw.js (code and data from the site first with revalidation, assets from the copy first; a page opened from the copy stays on the copy),
  js/offline.js (parts, status, install), offline.json from tools/build_offline_list.mjs: REBUILD IT AFTER ANY CHANGE to a shipped file
  (test_offline_list.mjs fails otherwise). Maia, Champions and packs keep their own caches. Tests must block service workers or use another port.
  Train: js/daily.js (today's session; plan() is pure), js/endgames.js + data/drills.json (23 endings, 204 positions checked with the tablebase,
  tools/build_drills.mjs), js/see_ahead.js (See ahead, Guess the move), js/puzzles.js (skill ratings, Survival and Streak, levels, sets to repeat).
  A session task has T.mode.sess; sessBar() reads the result once through stepOver().
  Opponents: js/opponents.js (ladder of 12, starting positions as opp.start 'pos:<id>'); measure strength with tools/measure_climb.mjs after any
  change to slip, randomness, attack or guard. Games that do not begin at the start have a FEN header: replay from it, never from new Chess().
  Archive: js/archive.js (IndexedDB mcm-archive, key '<profile>:<id>', no limit); store.games keeps the last 60 with their reviews. Backup,
  restore, reset and profile deletion include it. year() feeds Progress > Your year.
  The gear is gone: glow, glass and colour-blind settings are under Look and feel > Effects.
- Then: P7 optional Claude coach chat (parked by Remy 2026-12-15). Details in Feature-Map.md.
- Rule (Remy, 2026-12-15): research before implementing anything new (what works, what to avoid), then build.

## Architecture rules

- Static site, no build server needed by Pages. A build step (for example Vite) is fine if the output is committed
  or deployed by a GitHub Actions workflow; ask Remy before adding Actions.
- Rules: chess.js 0.10.3 (global `Chess`). Engine: Stockfish 19 lite single-threaded (vendor/stockfish), in a
  Web Worker through js/engine.js. Keep the engine and rules independent of the renderer so 2D and 3D share them.
- 3D: three.js is the default choice. Keep a performance tier for phones (lower shadows, smaller textures).
- Data stays on the device (localStorage). Never put personal data, keys or tokens in the repo; it is public.
- Outside calls allowed: chess.com public API (works from the live site), Lichess APIs (cloud eval, explorer,
  tablebase). Anything else: ask Remy first.

## Asset and licence rules

- App licence: GPL-3.0 (ships Stockfish). chess.js BSD-2. Maia-3 is AGPL-3.0.
- 3D models, textures, sounds, fonts: only CC0, public domain, or licences that allow redistribution in a public
  repo; record each asset's source and licence in ASSETS.md. Remy can also make assets on his laptop (Blender,
  ComfyUI with Hunyuan3D, FLUX).
- No chess.com, Chessmaster or other brand names, art, UI copies or terms (chess.com asks for this explicitly).
  No real people's likeness or voices.

## Working rules (Remy's)

- Plain, self-explanatory names. File names: underscores between parts, hyphens within, no spaces.
- No em dashes anywhere (code comments, UI text, docs).
- Precise numbers, no rounding in anything he reads (show decimals).
- Big changes: outline first, then build in pieces; test in a real browser (Playwright) on desktop and phone sizes.
- Ask Remy before: new names, money, new third-party services or installs, publishing anywhere new.
- Commit message ends with the Co-Authored-By line Claude Code adds.
