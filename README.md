# My Chess Mentor

Remy's own chess trainer: play against an engine, review any game move by move, and open his chess.com games.
Built with Claude. Phase 1 v2 (coach review) and the start of phase 2 (drills). Plan in Remy's FLOW folder:
Operations/Live/Claude/My-Chess-Mentor.

## What it does

- **Look and feel** (the cube button): pick by picture. Themes set everything at once (Neon night, Grandmaster
  study, Fireside, Marble hall, Crystal, Emerald, Royal, Neon studio); change one thing and it becomes Custom.
  Pieces: shape (Staunton, Modern, Geometric, and My set once added) times finish (Original, Neon, Crystal,
  Gold and silver). Boards: Neon grid, Walnut, Marble, Green marble. Scenes: Dark, Studio, Lounge, Fireside,
  Ballroom, Castle, Neon studio (rooms add a table). Motion: speed, Arc, Slide or Hop, capture effect, last-move
  highlight. Sound: synthesized to match the board, volume, on or off. View: 3D or 2D, camera, quality.
- **Coach while you play** (on by default, in Play): follows the move routine from Remy's learning method. 1. His
  last move: checks, captures, new attacks on your pieces, and what he threatens next (mate threats first).
  2. Your candidates, only when you ask: top three moves with pros, cons and the line, plus a Hint. 3. Blunder
  check: your move is held until checked; if it drops your win chance by 10 points or more you can take it back.
  Plus a short plan (loose pieces, castle, develop, targets) and optional read-aloud warnings.
- **Play:** play the engine at level 1 to 20 with tap-to-move and legal-move dots; take back, flip, resign,
  optional engine number (off by default: better practice).
- **Review, in three steps plus a report:**
  1. **Your take:** before any engine verdict, flag up to 3 of your moves you think went wrong and write one
     line about your plan. Time per move comes from the PGN clock.
  2. **Key moments:** for each turning point you first try to find a better move on the board (two timed hints,
     then "Show me"). Then the coach explains it: what happened, why (f7 counts, forks, discovered attacks,
     loose pieces, mate threats, all checked in code), the cause, your options with pros, cons and a line to
     step through, the long game (material, king, endgame) and one rule to keep.
  3. **Debrief:** an after action review: plan, what happened, why, what went right, and up to 3 "next time"
     points.
  - **Full report:** accuracy (reference only), labels, accuracy by phase, time per move, every move.
- **Sparring (in Play):** choose Opponent: Engine (Stockfish levels) or Human-like, a model of real players at a
  rating from 600 to 2600 (Maia-3, University of Toronto, runs in your browser; about 27 MB downloaded once). Vary the
  opening, take a human pause, and start from any line in Train, including a drill set made from an opponent's games.
- **Train:** four tabs.
  - Today: what is due (mistakes, opening lines, puzzles, puzzle of the day).
  - Puzzles: 9,177 Lichess puzzles (CC0) built in and offline, your own puzzle rating, 24 themes, Rush (3 or 5
    minutes), and the Lichess puzzle of the day. Missed puzzles go to Mistakes.
  - Openings: 92 step-by-step tutorials (every move explained, several chapters each), 29 opening traps to set and to
    avoid, club mistakes (the moves a model of 1200-rated players, Maia-3, expects to go wrong in an
    opening, checked with the engine, and how to punish them), 31 starter
    sets from master games with spaced repetition, your imports, and a library of all 3,865 named lines.
  - Mistakes: key positions from your reviews come back at growing gaps.
- **Academy:** 119 short lessons in 18 units, in a deliberate order: the pieces, opening principles, endgames, tactics and
  mates, calculation, strategy, pawn structures, attack, defence, the mind, classic games, and your openings. Each lesson
  ends with tasks on the board: teaching pages, tap the squares, find the move (checked with the engine), endings
  against perfect play (Lichess tablebase; a move that throws the result away is caught and can be taken back), puzzles
  and opening lines. Finished lessons come back at 1, 3, 7, 14, 30 and 60 days. Search, test out of a unit you already
  know, and a glossary of 104 chess words (30 with a board).
- **Playbooks:** your own opening books, as many as you like, each with chapters, plans and traps. Start from a template,
  record lines on the board, or import a PGN. Drill them, practise against the computer, check where your real games left
  the book, and find the holes: common master replies your lines do not answer yet, with one tap to add an answer.
- **My patterns:** downloads all your public chess.com games once (one month at a time) and keeps them in this
  browser. One filter bar drives every panel: last 100 or 500 games, date presets or custom dates, compare with the
  period before, time control, rated, colour, opponent strength. Panels: score cards (with the 95% likely range and
  the score your rating gap predicted), What to work on (leaks with evidence, the games behind them and a fix in the
  Academy or Train), score broken down by 15 dimensions (time of day, game in a session, after a loss, lowest clock,
  game length, opening and more), rating by date or game number, openings by name or first moves, clock and
  accuracy, an engine scan that sorts your big mistakes by type, and the game list (tap to review).
  The Opponent tab downloads a player's public games and shows what they play with each colour, how your openings
  match up against theirs, your games against them, and makes a drill set in Train from their main lines.
- **My games:** load your latest chess.com games (public data) or paste any PGN; games are saved on this device.

Every square, piece and line the coach names comes from the engine or from code that checks the board. No
language model writes the explanations, so nothing is invented. A live talking coach is a later phase.

## Privacy

No accounts, no tracking. Games and reviews are stored only in the browser of the device you use
(localStorage). Outside calls go only to chess.com and Lichess: public games when you ask for
them, and Lichess for master statistics, cloud evaluations, endgame tables and the puzzle of the day.

## How the labels work

Win chance comes from the engine score with the formula Lichess publishes. A move's label depends on how many
points of win chance it gave away: under 5 Good, 5 to 10 Inaccuracy, 10 to 20 Mistake, 20 or more Blunder.
Accuracy per move uses Lichess's accuracy formula; game accuracy here is the plain average of your moves.
These are our own labels; this app is not affiliated with chess.com or Lichess.

## Licences

- This app: GPL-3.0 (see LICENSE), because it ships the Stockfish engine.
- Stockfish 19 lite via Stockfish.js by Nathan Rugg: GPL-3.0 (vendor/stockfish/Copying.txt).
- chess.js 0.10.3 by Jeff Hlywa: BSD-2-Clause (vendor/chess.js.LICENSE).
- three.js r187: MIT (vendor/three/LICENSE).
- Fonts, logo, 3D pieces and look: see ASSETS.md.
