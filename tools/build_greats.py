"""Build data/greats/ (index.json plus one book per player): opening books and facts for the famous-player opponents.

Source: player game collections from PGN Mentor (https://www.pgnmentor.com/files.html#players), downloaded by hand
into a folder outside the repo. Game scores are facts; only derived numbers (opening books, counts) ship in the repo,
never the PGN files. Run: python3 tools/build_greats.py /path/to/pgn/folder
Style numbers (attack lean, randomness) are our own reading of each player's well-known style, shown in the app.
"""
import io, json, sys, collections, os
import chess.pgn

BOOK_PLIES, MIN_SEEN = 14, 2
GREATS = [
    # id, file, display name, years, attack, randomness, one-line style note (our own words)
    ('morphy', 'Morphy', 'Paul Morphy', '1837 to 1884', 1.5, 0.3, 'Fast development and open lines; attacks before the opponent is ready.'),
    ('steinitz', 'Steinitz', 'Wilhelm Steinitz', '1836 to 1900', -0.5, 0.3, 'The first positional player: collects small advantages and defends calmly.'),
    ('lasker', 'Lasker', 'Emanuel Lasker', '1868 to 1941', 0.0, 0.5, 'Practical fighter: picks the move that is hardest for this opponent.'),
    ('capablanca', 'Capablanca', 'José Raúl Capablanca', '1888 to 1942', -1.0, 0.1, 'Simple, clear moves and perfect endings; avoids complications.'),
    ('alekhine', 'Alekhine', 'Alexander Alekhine', '1892 to 1946', 1.2, 0.4, 'Deep combinations built on long preparation; always looking for the initiative.'),
    ('botvinnik', 'Botvinnik', 'Mikhail Botvinnik', '1911 to 1995', -0.3, 0.2, 'Scientific: strong plans from the opening, solid structure.'),
    ('tal', 'Tal', 'Mikhail Tal', '1936 to 1992', 2.0, 0.7, 'The magician: sacrifices for attack and drags you into chaos.'),
    ('petrosian', 'Petrosian', 'Tigran Petrosian', '1929 to 1984', -1.8, 0.2, 'Prophylaxis: stops your plan before you start it.'),
    ('spassky', 'Spassky', 'Boris Spassky', '1937 to 2025', 0.5, 0.4, 'Universal: attacks or defends, whatever the position asks.'),
    ('fischer', 'Fischer', 'Bobby Fischer', '1943 to 2008', 0.6, 0.1, 'Classical and precise: active pieces, clear plans, no mercy.'),
    ('karpov', 'Karpov', 'Anatoly Karpov', 'born 1951', -1.2, 0.1, 'Boa constrictor: takes space and squeezes slowly.'),
    ('kasparov', 'Kasparov', 'Garry Kasparov', 'born 1963', 1.4, 0.3, 'Dynamic and aggressive, deeply prepared openings.'),
    ('kramnik', 'Kramnik', 'Vladimir Kramnik', 'born 1975', -0.8, 0.1, 'Solid, hard to beat, strong in quiet positions.'),
    ('anand', 'Anand', 'Viswanathan Anand', 'born 1969', 0.6, 0.3, 'Quick sight of tactics and flexible openings.'),
    ('carlsen', 'Carlsen', 'Magnus Carlsen', 'born 1990', -0.3, 0.2, 'Plays on in equal positions and grinds wins out of endings.'),
    ('nakamura', 'Nakamura', 'Hikaru Nakamura', 'born 1987', 0.8, 0.5, 'Fighting chess with unusual openings and fast tactics.'),
    ('caruana', 'Caruana', 'Fabiano Caruana', 'born 1992', 0.2, 0.1, 'Deep preparation and precise calculation.'),
]


def surname(full):
    return full.split()[-1].lower()


def main(folder):
    out = []
    for gid, fname, name, years, attack, rnd, style in GREATS:
        path = os.path.join(folder, fname + '.pgn')
        if not os.path.exists(path):
            print('missing', path); continue
        key = surname(name) if gid != 'capablanca' else 'capablanca'
        book = collections.defaultdict(collections.Counter)
        res = collections.Counter(); ops = {'w': collections.Counter(), 'b': collections.Counter()}; nw = nb = 0; yrs = []
        with open(path, encoding='latin-1') as f:
            while True:
                g = chess.pgn.read_game(f)
                if g is None: break
                h = g.headers
                if key in h.get('White', '').lower(): col = 'w'
                elif key in h.get('Black', '').lower(): col = 'b'
                else: continue
                b = g.board(); sans = []
                for mv in g.mainline_moves():
                    if len(sans) >= BOOK_PLIES: break
                    sans.append(b.san(mv)); b.push(mv)
                if not sans: continue
                nw += col == 'w'; nb += col == 'b'
                r = h.get('Result', '*')
                res['win' if (r == '1-0') == (col == 'w') and r in ('1-0', '0-1') else 'draw' if r == '1/2-1/2' else 'loss' if r in ('1-0', '0-1') else 'other'] += 1
                y = h.get('Date', '????')[:4]
                if y.isdigit(): yrs.append(int(y))
                op = h.get('Opening') or h.get('ECO') or ''
                if op: ops[col][op] += 1
                for i, s in enumerate(sans):
                    if (i % 2 == 0) != (col == 'w'): continue
                    book[' '.join(sans[:i])][s] += 1
        bk = {k: dict(c) for k, c in book.items() if sum(c.values()) >= MIN_SEEN}
        out.append({'id': 'great-' + gid, 'kind': 'great', 'name': name, 'years': years, 'attack': attack, 'randomness': rnd, 'style': style,
                    'games': nw + nb, 'gamesW': nw, 'gamesB': nb, 'from': min(yrs) if yrs else None, 'to': max(yrs) if yrs else None,
                    'results': dict(res), 'openingsW': ops['w'].most_common(3), 'openingsB': ops['b'].most_common(3), 'book': bk})
        print(f'{name}: {nw + nb} games, {len(bk)} book positions')
    d = os.path.join(os.path.dirname(__file__), '..', 'data', 'greats'); os.makedirs(d, exist_ok=True)
    for g in out:   # one book file per player, loaded only when that player is picked
        with open(os.path.join(d, g['id'] + '.json'), 'w') as f: json.dump(g.pop('book'), f, separators=(',', ':'))
    with open(os.path.join(d, 'index.json'), 'w') as f: json.dump(out, f, separators=(',', ':'), ensure_ascii=False)
    print('wrote', d)


if __name__ == '__main__':
    main(sys.argv[1])
