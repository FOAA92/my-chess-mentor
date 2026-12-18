"""Build data/opening_tutorials.json: one step-by-step course per opening that has written notes.

For each opening in data/opening_notes_e4.json and _d4.json:
  - its defining moves come from the Lichess opening list (data/opening_library.json), shortest line with that exact name;
  - the main line continues with the move masters play most (Lichess masters explorer), up to MAX_PLIES in total,
    while at least MIN_GAMES master games reach the position;
  - one sideline: at the first move after the defining moves where the OPPONENT of the learner chooses, his second most
    played reply, continued the same way for SIDE_PLIES plies.
Each step stores the move and the top master moves in that position (share and results), so the app can show
"what else was possible and how it scored" offline. Results are cached in tools/.tutorial_cache.json.
Run: python3 tools/build_tutorials.py   (about 30 minutes the first time; reruns use the cache)
"""
import json, os, sys, time, urllib.request, urllib.parse
import chess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, 'tools', '.tutorial_cache.json')
MAX_PLIES, SIDE_PLIES, MIN_GAMES = 20, 8, 30
cache = json.load(open(CACHE)) if os.path.exists(CACHE) else {}


def explorer(ucis):
    key = ','.join(ucis)
    if key in cache: return cache[key]
    url = 'https://explorer.lichess.ovh/masters?moves=5&topGames=0&play=' + urllib.parse.quote(key)
    for attempt in range(6):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'my-chess-mentor build'}), timeout=30) as r:
                d = json.load(r)
            break
        except urllib.error.HTTPError as e:
            if e.code == 429: time.sleep(65); continue
            raise
        except Exception:
            time.sleep(5)
    else:
        raise SystemExit('explorer did not answer for ' + key)
    tot = d['white'] + d['draws'] + d['black']
    out = {'total': tot, 'moves': []}
    for m in d['moves']:
        n = m['white'] + m['draws'] + m['black']
        if not n: continue
        out['moves'].append({'san': m['san'], 'uci': m['uci'], 'n': n, 'share': round(n / tot * 100, 2) if tot else 0,
                             'w': round(m['white'] / n * 100, 2), 'd': round(m['draws'] / n * 100, 2), 'b': round(m['black'] / n * 100, 2)})
    cache[key] = out
    json.dump(cache, open(CACHE, 'w'))
    time.sleep(1.1)
    return out


def walk(start_sans, plies):
    """Return the moves (SAN list) and per-ply master data along the most played path."""
    b = chess.Board(); ucis = []
    for s in start_sans: ucis.append(b.push_san(s).uci())
    steps = []
    # master data for every defining move too, so each step can show its alternatives
    bb = chess.Board(); pre = []
    for s in start_sans:
        d = explorer(pre)
        mv = bb.push_san(s); steps.append({'san': bb.san(mv) if False else s, 'alt': d['moves'][:5], 'total': d['total']}); pre.append(mv.uci())
    while len(ucis) < plies:
        d = explorer(ucis)
        if d['total'] < MIN_GAMES or not d['moves']: break
        top = d['moves'][0]
        mv = chess.Move.from_uci(top['uci']); san = b.san(mv); b.push(mv); ucis.append(mv.uci())
        steps.append({'san': san, 'alt': d['moves'][:5], 'total': d['total']})
    return steps


def main():
    lib = json.load(open(os.path.join(ROOT, 'data', 'opening_library.json')))
    notes = {}
    for f in ('e4', 'd4'):
        d = json.load(open(os.path.join(ROOT, 'data', f'opening_notes_{f}.json')))
        notes.update({k: v for k, v in d.items() if k != '_about'})
    out = {'_about': 'Built by tools/build_tutorials.py from the Lichess masters explorer (main line = most played move, '
                     'alt = top master moves in that position with share and results in percent).', 'courses': []}
    names = list(notes)
    only = sys.argv[1:]
    for k, name in enumerate(names):
        if only and name not in only: continue
        cands = [e for e in lib if e[1] == name] or [e for e in lib if e[1].startswith(name + ':')]
        if not cands: print('no library line for', name); continue
        start = min(cands, key=lambda e: len(e[2].split()))[2].split()
        side = notes[name].get('side', 'w')
        main_steps = walk(start, max(MAX_PLIES, len(start) + 6))
        sans = [s['san'] for s in main_steps]
        chapters = [{'name': 'Main line', 'moves': sans, 'steps': main_steps, 'from': 0}]
        # sideline: first opponent decision after the defining moves
        for i in range(len(start), len(sans)):
            mover = 'w' if i % 2 == 0 else 'b'
            if mover == side: continue
            alts = main_steps[i]['alt']
            if len(alts) > 1 and alts[1]['n'] >= MIN_GAMES:
                pre = sans[:i] + [alts[1]['san']]
                b = chess.Board()
                for s in sans[:i]: b.push_san(s)
                alt_san = b.san(chess.Move.from_uci(alts[1]['uci']))
                st = walk(sans[:i] + [alt_san], min(i + 1 + SIDE_PLIES, MAX_PLIES + 4))
                chapters.append({'name': f'If {"Black" if mover == "b" else "White"} plays {alt_san}', 'moves': [s['san'] for s in st], 'steps': st, 'from': i})
            break
        out['courses'].append({'name': name, 'side': side, 'start': len(start), 'chapters': chapters})
        print(f'{k + 1}/{len(names)} {name}: main {len(sans)} plies, {len(chapters)} chapters', flush=True)
    path = os.path.join(ROOT, 'data', 'opening_tutorials.json')
    if only and os.path.exists(path):
        old = json.load(open(path)); keep = [c for c in old['courses'] if c['name'] not in only]; out['courses'] = keep + out['courses']
    json.dump(out, open(path, 'w'), separators=(',', ':'))
    print('wrote', path, len(out['courses']), 'courses')


main()
