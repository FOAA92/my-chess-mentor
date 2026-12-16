"""Build data/eco.json: opening names by position, from the Lichess chess-openings list (CC0,
https://github.com/lichess-org/chess-openings). Key: the first three FEN fields (placement, side, castling; en passant left out because chess.js and python-chess write it differently).
Used by Review to name the opening of any game, including games played in the app. Run: python3 tools/build_eco.py"""
import json, os, urllib.request, chess
out = {}
for f in 'abcde':
    t = urllib.request.urlopen(f'https://raw.githubusercontent.com/lichess-org/chess-openings/master/{f}.tsv').read().decode()
    for line in t.splitlines()[1:]:
        eco, name, pgn = line.split('\t')[:3]
        b = chess.Board()
        for tok in pgn.split():
            if tok[0].isdigit(): continue
            b.push_san(tok)
        out[' '.join(b.fen().split()[:3])] = [eco, name]
p = os.path.join(os.path.dirname(__file__), '..', 'data', 'eco.json')
json.dump(out, open(p, 'w'), separators=(',', ':'), ensure_ascii=False)
print(len(out), 'positions', os.path.getsize(p), 'bytes')
