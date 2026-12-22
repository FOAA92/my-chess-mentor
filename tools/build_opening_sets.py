"""Builds the starter opening sets (data/openings_builtin.json) from the Lichess masters explorer.

Your side: the most played master move. The other side: every reply with MIN_SHARE of the games or more (up to 3), most
likely lines first, up to 'lines' per set. Sets already in the file keep their lines and order (the app stores progress by
position in the list); only new ids are built. Run: python3 tools/build_opening_sets.py   (uses tools/.explorer_cache.json)
"""
import datetime, heapq, json, os
import chess
from explorer import explorer

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PATH = os.path.join(ROOT, 'data', 'openings_builtin.json')
TODAY = datetime.date.today().isoformat()
SETS = [   # id, name, your side, first moves, lines
    ('italian-w', 'Italian Game (White)', 'w', 'e4 e5 Nf3 Nc6 Bc4', 10),
    ('ruy-w', 'Ruy Lopez (White)', 'w', 'e4 e5 Nf3 Nc6 Bb5', 12),
    ('scotch-w', 'Scotch Game (White)', 'w', 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4', 10),
    ('petrov-w', 'Against the Petrov (White)', 'w', 'e4 e5 Nf3 Nf6', 8),
    ('philidor-w', 'Against the Philidor (White)', 'w', 'e4 e5 Nf3 d6 d4', 8),
    ('french-w', 'Against the French: Advance (White)', 'w', 'e4 e6 d4 d5 e5', 10),
    ('pirc-w', 'Against the Pirc and Modern (White)', 'w', 'e4 d6 d4 Nf6 Nc3', 8),
    ('alekhine-w', 'Against the Alekhine Defence (White)', 'w', 'e4 Nf6 e5 Nd5 d4', 8),
    ('qg-w', "Queen's Gambit (White)", 'w', 'd4 d5 c4', 12),
    ('london-w', 'London System (White)', 'w', 'd4 d5 Nf3 Nf6 Bf4', 10),
    ('spanish-b', '1.e4 e5: against the Ruy Lopez (Black)', 'b', 'e4 e5 Nf3 Nc6 Bb5 a6', 12),
    ('italian-b', '1.e4 e5: against the Italian (Black)', 'b', 'e4 e5 Nf3 Nc6 Bc4', 10),
    ('scotch-b', '1.e4 e5: against the Scotch (Black)', 'b', 'e4 e5 Nf3 Nc6 d4 exd4', 10),
    ('gambits-b', "1.e4 e5: against the King's Gambit (Black)", 'b', 'e4 e5 f4', 8),
    ('vienna-b', '1.e4 e5: against the Vienna (Black)', 'b', 'e4 e5 Nc3 Nf6', 8),
    ('ponziani-b', '1.e4 e5: against the Ponziani (Black)', 'b', 'e4 e5 Nf3 Nc6 c3', 6),
    ('caro-b', 'Caro-Kann (Black)', 'b', 'e4 c6', 14),
    ('french-b', 'French Defence (Black)', 'b', 'e4 e6', 14),
    ('sicilian-b', 'Sicilian Defence (Black)', 'b', 'e4 c5', 14),
    ('alekhine-b', 'Alekhine Defence (Black)', 'b', 'e4 Nf6', 10),
    ('english-b', 'Against the English, 1.c4 e5 (Black)', 'b', 'c4 e5', 12),
    ('reti-b', 'Against 1.Nf3 (Black)', 'b', 'Nf3 d5', 10),
    ('london-b', 'Against the London System (Black)', 'b', 'd4 d5 Nf3 Nf6 Bf4', 8),
    ('nimzo-b', '1.d4 Nf6: Nimzo-Indian (Black)', 'b', 'd4 Nf6 c4 e6', 12),
    ('kid-b', "1.d4 Nf6: King's Indian (Black)", 'b', 'd4 Nf6 c4 g6', 12),
]


# White nearly always plays the same first moves here, so rarer replies and longer lines are needed to get a real set
SPECIAL = {'spanish-b': {'max_ply': 22, 'min_share': 4}}


def build(sid, name, side, root, max_lines, max_ply=16, min_games=40, min_share=11):
    b = chess.Board(); uc0 = [b.push_san(s).uci() for s in root.split()]
    heap, done, tick = [(-1.0, 0, uc0)], [], 1
    while heap and len(done) + len(heap) < max_lines * 3:
        p, _, uc = heapq.heappop(heap); bd = chess.Board(); [bd.push_uci(u) for u in uc]; d = explorer(uc)
        if len(uc) >= max_ply or d['total'] < min_games or not d['moves']: done.append((-p, uc)); continue
        if (bd.turn == chess.WHITE) == (side == 'w'): nxt = [(p, d['moves'][0]['uci'])]
        else: nxt = [(p * m['share'] / 100, m['uci']) for m in ([m for m in d['moves'] if m['share'] >= min_share][:3] or d['moves'][:1])]
        for q, u in nxt: heapq.heappush(heap, (q, tick, uc + [u])); tick += 1
    done += [(-p, u) for p, _, u in heap]; done.sort(key=lambda x: -x[0]); lines = []
    for p, uc in done[:max_lines]:
        bd = chess.Board(); san = []
        for u in uc: mv = chess.Move.from_uci(u); san.append(bd.san(mv)); bd.push(mv)
        if (len(san) % 2 == 1) != (side == 'w'):      # the line must end on your move
            d = explorer(uc)
            if d['moves']: san.append(bd.san(chess.Move.from_uci(d['moves'][0]['uci'])))
            else: san.pop()
        if not any(l['moves'][:len(san)] == san for l in lines): lines.append({'moves': san, 'share': round(p * 100, 2)})
    # the name shows where a line splits from the ones before it
    for i, l in enumerate(lines):
        k = max([len(uc0)] + [next((j for j, (x, y) in enumerate(zip(l['moves'], o['moves'])) if x != y), len(uc0)) for o in lines if o is not l])
        k = max(len(uc0), min(k, len(l['moves']) - 3)); tail = l['moves'][k:k + 5]
        l['name'] = ' '.join((f'{(k + j) // 2 + 1}.' if (k + j) % 2 == 0 else (f'{(k + j) // 2 + 1}...' if j == 0 else '')) + m for j, m in enumerate(tail))
        l['note'] = f"Most played master moves (Lichess masters database, built {TODAY}). This line covers {l.pop('share')}% of master games from the start of the set."
    return {'name': name, 'color': side, 'lines': [{'name': l['name'], 'moves': l['moves'], 'note': l['note']} for l in lines], 'id': sid, 'source': 'builtin'}


data = json.load(open(PATH)); have = {s['id'] for s in data['sets']}
for sid, name, side, root, n in SETS:
    if sid in have: continue
    s = build(sid, name, side, root, n, **SPECIAL.get(sid, {})); data['sets'].append(s); print(sid, len(s['lines']), 'lines', flush=True)
order = [s[0] for s in SETS]; data['sets'].sort(key=lambda s: order.index(s['id']) if s['id'] in order else -1)   # older sets stay first
data['version'] = 2; data['built'] = TODAY
json.dump(data, open(PATH, 'w'), separators=(',', ':'), ensure_ascii=False); print(len(data['sets']), 'sets')
