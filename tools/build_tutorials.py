"""Build data/opening_tutorials.json: one step-by-step course per opening that has written notes.

For each opening in data/opening_notes_e4.json and _d4.json:
  - its defining moves come from the Lichess opening list (data/opening_library.json), shortest line with that exact
    name, or from START below when the list has no clean line; PIN adds moves the main line must take, so that two
    courses do not teach the same line;
  - the main line continues with the move masters play most (Lichess masters explorer), up to MAX_PLIES in total,
    while at least MIN_GAMES master games reach the position;
  - more chapters: the opponent's other replies along the main line. Chapter 2 is his second choice at the first
    branch; the next ones are the replies most likely to come up (share of games along the way), up to MAX_CH chapters
    (MAX_MORE for the openings in MORE).
Each step stores the move and the top master moves in that position, so the app can show "what else was possible and
how it scored" offline. File format (kept small, unpacked by js/opening_tutorial.js): a step is
[san, master games, [[san, share, white, draw, black], ...]]; a sideline stores only the steps after its branch.
"rev" goes up when the main line of a course changes, so old progress is not shown for a new line.
Results are cached in tools/.explorer_cache.json (not in the repo).
Run: python3 tools/build_tutorials.py   (about 90 minutes the first time; reruns use the cache)
"""
import json, os, sys
import chess
from explorer import explorer

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MAX_PLIES, SIDE_PLIES, MIN_GAMES, MAX_CH, MAX_MORE = 20, 10, 30, 5, 7
START = {
    'London System': 'd4 d5 Nf3 Nf6 Bf4', 'Colle System': 'd4 d5 Nf3 Nf6 e3 e6 Bd3 c5 c3',
}
PIN = {   # after the defining moves
    'Caro-Kann Defense: Exchange Variation': 'cxd5 Bd3',
    'Slav Defense': 'Nf3 Nf6 Nc3 dxc4',
    'Semi-Slav Defense': 'e3 Nbd7',
    'Benoni Defense': 'd5 e5',
    'Italian Game: Giuoco Piano': 'c3 Nf6 d4',
    'French Defense': 'd4 d5 Nc3 Nf6',
    'English Opening': 'e5 Nc3 Nf6 Nf3 Nc6 g3',
    "Queen's Gambit": 'e6 Nc3 Nf6 Bg5',
}
CHANGED = set(START) | set(PIN)   # courses whose main line changed on 2026-12-22
MORE = {'Ponziani Opening', 'Caro-Kann Defense', 'Caro-Kann Defense: Advance Variation', 'Caro-Kann Defense: Two Knights Attack',
        'Sicilian Defense: Alapin Variation', "King's Pawn Game", "Queen's Pawn Game", 'Ruy Lopez'}
RARE = {'Ponziani Opening': 8, 'Englund Gambit': 8, 'Blackmar-Diemer Gambit': 8, 'Colle System': 8, 'Danish Gambit': 8, 'Center Game': 12}


def step(san, d):
    return [san, d['total'], [[a['san'], a['share'], a['w'], a['d'], a['b']] for a in d['moves'][:4]]]


def walk(sans, plies, need, first=0):
    """Follow the masters from a list of moves. Returns (moves, steps from ply 'first' on)."""
    b = chess.Board(); ucis = []; out = []; moves = []
    for i, s in enumerate(sans):
        if i >= first: out.append(step(s, explorer(ucis)))
        ucis.append(b.push_san(s).uci()); moves.append(s)
    while len(ucis) < plies:
        d = explorer(ucis)
        if d['total'] < need or not d['moves']: break
        mv = chess.Move.from_uci(d['moves'][0]['uci']); san = b.san(mv)
        out.append(step(san, d)); b.push(mv); ucis.append(mv.uci()); moves.append(san)
    return moves, out


def branches(sans, steps, start, side, need):
    """The opponent's other replies along the main line, first branch first, then by how likely they are."""
    b = chess.Board(); ucis = []; reach = 1.0; found = []
    for i, s in enumerate(sans):
        d = explorer(ucis); mover = 'w' if i % 2 == 0 else 'b'
        if i >= start and mover != side:
            for a in d['moves'][:5]:
                if a['uci'] == b.parse_san(s).uci() or a['n'] < need or a['share'] < 4: continue
                found.append({'at': i, 'uci': a['uci'], 'san': b.san(chess.Move.from_uci(a['uci'])), 'p': reach * a['share'] / 100})
            mine = next((a['share'] for a in d['moves'] if a['uci'] == b.parse_san(s).uci()), 50)
            reach *= mine / 100
        ucis.append(b.push_san(s).uci())
    if not found: return []
    return [found[0]] + sorted(found[1:], key=lambda f: -f['p'])


def main():
    lib = json.load(open(os.path.join(ROOT, 'data', 'opening_library.json')))
    notes = {}
    for f in ('e4', 'd4'):
        d = json.load(open(os.path.join(ROOT, 'data', f'opening_notes_{f}.json')))
        notes.update({k: v for k, v in d.items() if k != '_about'})
    out = {'_about': 'Built by tools/build_tutorials.py from the Lichess masters explorer. step = [move, master games, '
                     '[[move, share, white wins, draws, black wins] in percent]].', 'courses': []}
    names, only = list(notes), sys.argv[1:]
    for k, name in enumerate(names):
        if only and name not in only: continue
        cands = [e for e in lib if e[1] == name] or [e for e in lib if e[1].startswith(name + ':')]
        if name in START: start = START[name].split()
        elif cands: start = min(cands, key=lambda e: len(e[2].split()))[2].split()
        else: print('no library line for', name); continue
        side, need = notes[name].get('side', 'w'), RARE.get(name, MIN_GAMES)
        sans, steps = walk(start + PIN.get(name, '').split(), max(MAX_PLIES, len(start) + 8), need)
        chapters = [{'name': 'Main line', 'moves': sans, 'steps': steps, 'from': 0}]
        seen, most = {tuple(sans)}, MAX_MORE if name in MORE else MAX_CH
        for br in branches(sans, steps, len(start), side, need):
            if len(chapters) >= most: break
            i = br['at']; m, st = walk(sans[:i] + [br['san']], min(i + 1 + SIDE_PLIES, MAX_PLIES + 6), need, i)
            if len(m) - i < 5 or tuple(m) in seen: continue
            seen.add(tuple(m)); no = f"{i // 2 + 1}{'.' if i % 2 == 0 else '...'}"
            chapters.append({'name': f'If {"Black" if i % 2 else "White"} plays {no}{br["san"]}', 'moves': m, 'steps': st, 'from': i, 'p': round(br['p'] * 100, 2)})
        c = {'name': name, 'side': side, 'start': len(start), 'chapters': chapters}
        if name in CHANGED: c['rev'] = 2
        out['courses'].append(c)
        print(f'{k + 1}/{len(names)} {name}: main {len(sans)} plies, {len(chapters)} chapters', flush=True)
    path = os.path.join(ROOT, 'data', 'opening_tutorials.json')
    if only and os.path.exists(path):
        old = json.load(open(path)); new = {c['name']: c for c in out['courses']}
        out['courses'] = [new.pop(c['name'], c) for c in old['courses']] + list(new.values())
    json.dump(out, open(path, 'w'), separators=(',', ':'), ensure_ascii=False)
    print('wrote', path, len(out['courses']), 'courses')


if __name__ == '__main__': main()
