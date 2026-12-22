"""Lichess masters explorer with a disk cache, shared by the opening build scripts (one request at a time)."""
import json, os, time, urllib.error, urllib.parse, urllib.request

CACHE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '.explorer_cache.json')
cache = json.load(open(CACHE)) if os.path.exists(CACHE) else {}
_new = 0


def save(): json.dump(cache, open(CACHE + '.tmp', 'w')); os.replace(CACHE + '.tmp', CACHE)


def explorer(ucis):
    """{'total', 'moves': [{san, uci, n, share, w, d, b}]} for a list of moves in UCI, shares and results in percent."""
    global _new
    key = ','.join(ucis)
    if key in cache: return cache[key]
    url = 'https://explorer.lichess.ovh/masters?moves=6&topGames=0&play=' + urllib.parse.quote(key)
    for _ in range(8):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'MyChessMentor-builder/1.0 (github.com/FOAA92/my-chess-mentor)'}), timeout=30) as r:
                d = json.load(r)
            break
        except urllib.error.HTTPError as e:
            if e.code == 429: time.sleep(65); continue
            raise
        except Exception: time.sleep(5)
    else: raise SystemExit('explorer did not answer for ' + key)
    tot = d['white'] + d['draws'] + d['black']; out = {'total': tot, 'moves': []}
    for m in d['moves']:
        n = m['white'] + m['draws'] + m['black']
        if n: out['moves'].append({'san': m['san'], 'uci': m['uci'], 'n': n, 'share': round(n / tot * 100, 2), 'w': round(m['white'] / n * 100, 2),
                                   'd': round(m['draws'] / n * 100, 2), 'b': round(m['black'] / n * 100, 2)})
    cache[key] = out; _new += 1
    if _new % 20 == 0: save()
    time.sleep(0.8); return out


import atexit; atexit.register(save)
