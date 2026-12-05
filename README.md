# My Chess Mentor

Remy's own chess trainer: play against an engine, review any game move by move, and open his chess.com games.
Built with Claude. Phase 1 of 7 (see the plan in Remy's FLOW folder: Operations/Live/Claude/My-Chess-Mentor).

## What phase 1 does

- **Play:** play the engine at level 1 to 20, take back, flip, resign, optional engine number.
- **Review:** every move checked by Stockfish in your browser; win-chance graph; your accuracy; each move
  labelled (Only move, Best, Good, Inaccuracy, Mistake, Missed chance, Blunder); key moments; best line;
  "Try this move again" on your mistakes.
- **My games:** load your latest chess.com games (public data) or paste any PGN; games are saved on this device.

## Privacy

No accounts, no tracking. Games and reviews are stored only in the browser of the device you use
(localStorage). The only outside call is to chess.com's public games API when you press "Load my latest games".

## How the labels work

Win chance comes from the engine score with the formula Lichess publishes. A move's label depends on how many
points of win chance it gave away: under 5 Good, 5 to 10 Inaccuracy, 10 to 20 Mistake, 20 or more Blunder.
Accuracy per move uses Lichess's accuracy formula; game accuracy here is the plain average of your moves.
These are our own labels; this app is not affiliated with chess.com or Lichess.

## Licences

- This app: GPL-3.0 (see LICENSE), because it ships the Stockfish engine.
- Stockfish 19 lite via Stockfish.js by Nathan Rugg: GPL-3.0 (vendor/stockfish/Copying.txt).
- chess.js 0.10.3 by Jeff Hlywa: BSD-2-Clause (vendor/chess.js.LICENSE).
