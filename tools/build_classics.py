"""Build data/classics.json: the classic games library (My games > Classic games).
Games come from the PGN Mentor player collections (see build_greats.py for the download) plus three 19th-century
games typed in from the historical record. Game scores are facts; the titles and one-line notes are our own words.
Run: python3 tools/build_classics.py /path/to/pgn/folder"""
import chess, chess.pgn, json, os, sys
D = sys.argv[1]
def find(fn, w, b, y, rd=None, ev=None):
    with open(os.path.join(D, fn + '.pgn'), encoding='latin-1') as f:
        while True:
            g = chess.pgn.read_game(f)
            if g is None: return None
            h = g.headers
            if w.lower() in h.get('White', '').lower() and b.lower() in h.get('Black', '').lower() and h.get('Date', '')[:4] == str(y) and (rd is None or h.get('Round', '').split('.')[0] == rd) and (ev is None or ev in h.get('Event', '')):
                return g
def fromsans(sans, hdr):
    g = chess.pgn.Game(); n = g; b = chess.Board()
    for s in sans.split(): mv = b.parse_san(s); n = n.add_variation(mv); b.push(mv)
    for k, v in hdr.items(): g.headers[k] = v
    return g
EVERGREEN = 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 d4 exd4 O-O d3 Qb3 Qf6 e5 Qg6 Re1 Nge7 Ba3 b5 Qxb5 Rb8 Qa4 Bb6 Nbd2 Bb7 Ne4 Qf5 Bxd3 Qh5 Nf6+ gxf6 exf6 Rg8 Rad1 Qxf3 Rxe7+ Nxe7 Qxd7+ Kxd7 Bf5+ Ke8 Bd7+ Kf8 Bxe7#'
IMMORTAL = 'e4 e5 f4 exf4 Bc4 Qh4+ Kf1 b5 Bxb5 Nf6 Nf3 Qh6 d3 Nh5 Nh4 Qg5 Nf5 c6 g4 Nf6 Rg1 cxb5 h4 Qg6 h5 Qg5 Qf3 Ng8 Bxf4 Qf6 Nc3 Bc5 Nd5 Qxb2 Bd6 Bxg1 e5 Qxa1+ Ke2 Na6 Nxg7+ Kd8 Qf6+ Nxf6 Be7#'
L = [
 ('opera', lambda: find('Morphy', 'Morphy', 'Isouard', 1858), 'The Opera Game', 'Development and open lines beat material: every Morphy move brings a new piece, and he mates with his last two.'),
 ('immortal', lambda: fromsans(IMMORTAL, {'White': 'Anderssen, Adolf', 'Black': 'Kieseritzky, Lionel', 'Event': 'London (casual game)', 'Date': '1851.06.21', 'Result': '1-0'}), 'The Immortal Game', 'White gives a bishop, both rooks and the queen, then mates with three minor pieces.'),
 ('evergreen', lambda: fromsans(EVERGREEN, {'White': 'Anderssen, Adolf', 'Black': 'Dufresne, Jean', 'Event': 'Berlin (casual game)', 'Date': '1852.??.??', 'Result': '1-0'}), 'The Evergreen Game', 'An Evans Gambit that ends in a queen sacrifice and a mate with bishops and rook.'),
 ('lasker-bauer', lambda: find('Lasker', 'Lasker', 'Bauer', 1889), 'Two bishops sacrificed', 'Lasker gives both bishops to strip the king: the first famous double bishop sacrifice.'),
 ('steinitz-bardeleben', lambda: find('Steinitz', 'Steinitz', 'Bardeleben', 1895), 'The walk-out at Hastings', 'A rook that cannot be taken: Black left the hall rather than resign.'),
 ('capa-marshall', lambda: find('Capablanca', 'Capablanca', 'Marshall', 1918), 'The first Marshall Attack', 'Marshall springs his prepared gambit; Capablanca defends calmly and wins.'),
 ('capa-tartakower', lambda: find('Capablanca', 'Capablanca', 'Tartakower', 1924), 'The active king', 'A rook ending won by the king marching up the board: endgame technique at its clearest.'),
 ('reti-alekhine', lambda: find('Alekhine', 'Reti', 'Alekhine', 1925), "Alekhine's long combination", "Black's attack runs move after move with a rook deep in White's camp."),
 ('botvinnik-capa', lambda: find('Botvinnik', 'Botvinnik', 'Capablanca', 1938), 'AVRO 1938: 30.Ba3', 'A bishop sacrifice that clears the way for a central passed pawn.'),
 ('century', lambda: find('Fischer', 'Byrne', 'Fischer', 1956), 'The Game of the Century', 'Fischer, 13, lets his queen go for a crushing attack with the minor pieces.'),
 ('botvinnik-tal', lambda: find('Tal', 'Botvinnik', 'Tal', 1960, '6'), "Tal's knight sacrifice", 'World Championship 1960, game 6: Tal sacrifices a knight to open the position and wins.'),
 ('fischer-benko', lambda: find('Fischer', 'Fischer', 'Benko', 1963, None, 'USA'), 'Fischer: Rf6!', "A rook move into an attacked square that breaks the black king's cover."),
 ('tal-larsen', lambda: find('Tal', 'Tal', 'Larsen', 1965, '10'), 'Tal against Larsen', 'Candidates semi-final 1965, game 10: a piece sacrifice and a long, sharp attack.'),
 ('petrosian-spassky', lambda: find('Petrosian', 'Petrosian', 'Spassky', 1966, '10'), "Petrosian's exchange sacrifice", 'World Championship 1966, game 10: an exchange sacrifice and a queen sacrifice at the end.'),
 ('fischer-spassky-6', lambda: find('Fischer', 'Fischer', 'Spassky', 1972, '6'), 'Fischer and Spassky, game 6', 'Fischer opens 1.c4 and wins a model positional game; Spassky applauded it.'),
 ('karpov-unzicker', lambda: find('Karpov', 'Karpov', 'Unzicker', 1974), 'The squeeze', 'Karpov takes space and slowly takes away every useful black move.'),
 ('karpov-kasparov-16', lambda: find('Kasparov', 'Karpov', 'Kasparov', 1985, '16'), 'The knight on d3', 'World Championship 1985, game 16: a black knight on d3 paralyses White.'),
 ('kasparov-topalov', lambda: find('Kasparov', 'Kasparov', 'Topalov', 1999, None, 'Hoogovens'), "Kasparov's Immortal", 'Wijk aan Zee 1999: a rook sacrifice on d4 starts a king hunt across the board.'),
 ('carlsen-ernst', lambda: find('Carlsen', 'Carlsen', 'Ernst', 2004), 'Carlsen at 13', 'Wijk aan Zee 2004: a sacrificial attack that made Carlsen famous.'),
]
out = []
for gid, get, title, note in L:
    g = get(); assert g is not None, gid
    h = g.headers; b = g.board(); sans = []
    for mv in g.mainline_moves(): sans.append(b.san(mv)); b.push(mv)
    pg = f'[Event "{h.get("Event", "?")}"]\n[Date "{h.get("Date", "?")}"]\n[White "{h.get("White", "?")}"]\n[Black "{h.get("Black", "?")}"]\n[Result "{h.get("Result", "*")}"]\n\n' + ' '.join((f'{i // 2 + 1}. ' if i % 2 == 0 else '') + s for i, s in enumerate(sans)) + ' ' + h.get('Result', '*')
    out.append({'id': gid, 'title': title, 'white': h.get('White'), 'black': h.get('Black'), 'event': h.get('Event'), 'year': h.get('Date', '')[:4], 'result': h.get('Result'), 'plies': len(sans), 'note': note, 'pgn': pg})
p = os.path.join(os.path.dirname(__file__), '..', 'data', 'classics.json')
json.dump(out, open(p, 'w'), ensure_ascii=False, separators=(',', ':')); print(len(out), 'games')
