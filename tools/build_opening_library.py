"""Build data/opening_library.json: every named opening line from the Lichess chess-openings list (CC0,
https://github.com/lichess-org/chess-openings), for Train > Openings > Opening library.
Each entry: [eco, name, moves in SAN separated by spaces]. Run: python3 tools/build_opening_library.py (needs python-chess)."""
import json, os, urllib.request, chess
out = []
for f in 'abcde':
    t = urllib.request.urlopen(f'https://raw.githubusercontent.com/lichess-org/chess-openings/master/{f}.tsv').read().decode()
    for line in t.splitlines()[1:]:
        eco, name, pgn = line.split('\t')[:3]
        b = chess.Board(); sans = []
        for tok in pgn.split():
            if tok[0].isdigit(): continue
            b.push_san(tok); sans.append(tok)
        out.append([eco, name, ' '.join(sans)])
p = os.path.join(os.path.dirname(__file__), '..', 'data', 'opening_library.json')
json.dump(out, open(p, 'w'), separators=(',', ':'), ensure_ascii=False)
print(len(out), 'lines', os.path.getsize(p), 'bytes')
