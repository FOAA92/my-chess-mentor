"""Build data/classics.json: the classic games library (My games > Classic games), 100 games in 10 groups.
Games come from the PGN Mentor player collections, the AlphaZero games from the public Lichess study qRjZ04pa (saved as AlphaZero.pgn), (download the player zips from pgnmentor.com/players/ into one
folder and unzip them) plus three 19th-century games typed in from the historical record. Game scores are facts;
the titles and one-line notes are our own words.
Run: python3 tools/build_classics.py /path/to/pgn/folder"""
import chess, chess.pgn, glob, io, json, os, re, sys
D = sys.argv[1]

GROUPS = [
    ('top', 'Top 10 of all time'),
    ('romantic', 'Romantic era, 1834 to 1899'),
    ('classical', 'Classical masters, 1900 to 1945'),
    ('soviet', 'The Soviet school, 1946 to 1970'),
    ('crown', 'World Championship moments'),
    ('golden', 'Fischer to Kasparov, 1971 to 1999'),
    ('machine', 'Humans and machines'),
    ('modern', 'Modern era, 2000 to today'),
    ('master', 'Masterclass: endgames and quiet power'),
    ('rising', 'Prodigies and trailblazers'),
]

_cache = {}
def raw(fn):
    if fn not in _cache:
        txt = open(os.path.join(D, fn + '.pgn'), encoding='latin-1').read()
        _cache[fn] = [g for g in re.split(r'\n\s*\n(?=\[Event )', txt) if g.strip()]
    return _cache[fn]

def find(fn, w, b, y, rd=None, ev=None, res=None):
    """One game: White and Black name parts, year, optional round, event part and result. Must be unique."""
    hits = []
    for g in raw(fn):
        h = dict(re.findall(r'\[(\w+) "([^"]*)"\]', g))
        if w.lower() not in h.get('White', '').lower() or b.lower() not in h.get('Black', '').lower(): continue
        if not h.get('Date', '').startswith(str(y)): continue
        if rd is not None and h.get('Round', '') != rd and h.get('Round', '').split('.')[0] != rd: continue
        if ev is not None and ev.lower() not in h.get('Event', '').lower(): continue
        if res is not None and h.get('Result') != res: continue
        hits.append(g)
    games = {}
    for g in hits:
        pg = chess.pgn.read_game(io.StringIO(g))
        key = ' '.join(m.uci() for m in pg.mainline_moves())
        games.setdefault(key, pg)
    assert len(games) == 1, f'{fn} {w}-{b} {y} rd={rd} ev={ev} res={res}: {len(games)} games'
    return list(games.values())[0]

def fromsans(sans, hdr):
    g = chess.pgn.Game(); n = g; b = chess.Board()
    for s in sans.split(): mv = b.parse_san(s); n = n.add_variation(mv); b.push(mv)
    for k, v in hdr.items(): g.headers[k] = v
    return g

EVERGREEN = 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 d4 exd4 O-O d3 Qb3 Qf6 e5 Qg6 Re1 Nge7 Ba3 b5 Qxb5 Rb8 Qa4 Bb6 Nbd2 Bb7 Ne4 Qf5 Bxd3 Qh5 Nf6+ gxf6 exf6 Rg8 Rad1 Qxf3 Rxe7+ Nxe7 Qxd7+ Kxd7 Bf5+ Ke8 Bd7+ Kf8 Bxe7#'
IMMORTAL = 'e4 e5 f4 exf4 Bc4 Qh4+ Kf1 b5 Bxb5 Nf6 Nf3 Qh6 d3 Nh5 Nh4 Qg5 Nf5 c6 g4 Nf6 Rg1 cxb5 h4 Qg6 h5 Qg5 Qf3 Ng8 Bxf4 Qf6 Nc3 Bc5 Nd5 Qxb2 Bd6 Bxg1 e5 Qxa1+ Ke2 Na6 Nxg7+ Kd8 Qf6+ Nxf6 Be7#'

# (id, group, getter, title, note)
L = [
 # Top 10 of all time
 ('opera', 'top', lambda: find('Morphy', 'Morphy', 'Isouard', 1858), 'The Opera Game', 'Development and open lines beat material: every Morphy move brings a new piece, and he mates with his last two.'),
 ('immortal', 'top', lambda: fromsans(IMMORTAL, {'White': 'Anderssen, Adolf', 'Black': 'Kieseritzky, Lionel', 'Event': 'London (casual game)', 'Date': '1851.06.21', 'Result': '1-0'}), 'The Immortal Game', 'White gives a bishop, both rooks and the queen, then mates with three minor pieces.'),
 ('evergreen', 'top', lambda: fromsans(EVERGREEN, {'White': 'Anderssen, Adolf', 'Black': 'Dufresne, Jean', 'Event': 'Berlin (casual game)', 'Date': '1852.??.??', 'Result': '1-0'}), 'The Evergreen Game', 'An Evans Gambit that ends in a queen sacrifice and a mate with bishops and rook.'),
 ('century', 'top', lambda: find('Fischer', 'Byrne, Donald', 'Fischer', 1956), 'The Game of the Century', 'Fischer, 13, lets his queen go for a crushing attack with the minor pieces.'),
 ('kasparov-topalov', 'top', lambda: find('Kasparov', 'Kasparov', 'Topalov', 1999, None, 'Hoogovens'), "Kasparov's Immortal", "Wijk aan Zee 1999: a rook sacrifice on d4 starts a king hunt across the board."),
 ('fischer-spassky-6', 'top', lambda: find('Fischer', 'Fischer', 'Spassky', 1972, '6'), 'Fischer and Spassky, game 6', 'Fischer opens 1.c4 and wins a model positional game; Spassky applauded it.'),
 ('karpov-kasparov-16', 'top', lambda: find('Kasparov', 'Karpov', 'Kasparov', 1985, '16'), 'The knight on d3', 'World Championship 1985, game 16: a black knight on d3 paralyses White.'),
 ('deepblue-kasparov-97-6', 'top', lambda: find('Kasparov', 'Deep Blue', 'Kasparov', 1997, '6'), 'The day the machine won', 'New York 1997, game 6: Deep Blue wins in 19 moves and takes the match, the first match a computer won against a world champion.'),
 ('botvinnik-capa', 'top', lambda: find('Botvinnik', 'Botvinnik', 'Capablanca', 1938), 'AVRO 1938: 30.Ba3', 'A bishop sacrifice that clears the way for a central passed pawn.'),
 ('rotlewi-rubinstein', 'top', lambda: pick_moves('Rubinstein', 'Rotlewi', 'Rubinstein', 1907, 25), "Rubinstein's Immortal", "Lodz 1907: Black gives the queen and offers both rooks; the bishops on the long diagonals finish it."),
 # Romantic era
 ('labourdonnais-62', 'romantic', lambda: find('McDonnell', 'McDonnell', 'Labourdonnais', 1834, '62'), 'The pawn roller', 'London 1834, match game 62: three connected black pawns march to d2, e2 and f2 and win.'),
 ('paulsen-morphy', 'romantic', lambda: find('Paulsen', 'Paulsen', 'Morphy', 1857, '6'), "Morphy's queen sacrifice", "New York 1857: Morphy gives his queen on f3 and the attack wins it back with interest."),
 ('zukertort-blackburne', 'romantic', lambda: pick_moves('Zukertort', 'Zukertort', 'Blackburne', 1883, 33), "Zukertort's queen sacrifice", "London 1883: a queen sacrifice on b4 opens the long diagonal for the bishops."),
 ('lasker-bauer', 'romantic', lambda: pick_moves('Lasker', 'Lasker', 'Bauer', 1889, 38), 'Two bishops sacrificed', 'Lasker gives both bishops to strip the king: the first famous double bishop sacrifice.'),
 ('chigorin-steinitz-23', 'romantic', lambda: find('Chigorin', 'Chigorin', 'Steinitz', 1892, '23'), 'The blunder that decided a title', 'World Championship 1892, game 23: Chigorin, close to winning, overlooks a mate in two.'),
 ('steinitz-bardeleben', 'romantic', lambda: find('Steinitz', 'Steinitz', 'Bardeleben', 1895), 'The walk-out at Hastings', 'A rook that cannot be taken: Black left the hall rather than resign.'),
 ('pillsbury-tarrasch', 'romantic', lambda: find('Pillsbury', 'Pillsbury', 'Tarrasch', 1895), 'Pillsbury at Hastings', "Hastings 1895: the young American's attack beats one of the favourites on his way to first place."),
 ('pillsbury-lasker-95', 'romantic', lambda: find('Lasker', 'Pillsbury', 'Lasker', 1895, '4'), "Lasker's rook sacrifice", "St Petersburg 1895: Lasker gives a rook on c3 and his attack breaks through."),
 # Classical masters
 ('levitsky-marshall', 'classical', lambda: find('Marshall', 'Levitsky', 'Marshall', 1912), 'The gold coins game', 'Breslau 1912: Marshall puts his queen where three white pieces can take it, and every capture loses.'),
 ('lasker-capa-1914', 'classical', lambda: find('Lasker', 'Lasker', 'Capablanca', 1914), 'Lasker against Capablanca', 'St Petersburg 1914: a quiet exchange line and a well-timed pawn push beat his main rival in the final stage.'),
 ('capa-marshall', 'classical', lambda: find('Capablanca', 'Capablanca', 'Marshall', 1918), 'The first Marshall Attack', 'Marshall springs his prepared gambit; Capablanca defends calmly and wins.'),
 ('bogo-alekhine', 'classical', lambda: find('Alekhine', 'Bogoljubow', 'Alekhine', 1922, None, 'Hastings'), "Alekhine's queenside pawn", "Hastings 1922: Alekhine's b-pawn and a stream of combinations promote in the end."),
 ('capa-tartakower', 'master', lambda: find('Capablanca', 'Capablanca', 'Tartakower', 1924), 'The active king', 'A rook ending won by the king marching up the board: endgame technique at its clearest.'),
 ('reti-alekhine', 'classical', lambda: find('Alekhine', 'Reti', 'Alekhine', 1925), "Alekhine's long combination", "Black's attack runs move after move with a rook deep in White's camp."),
 ('torre-lasker', 'classical', lambda: find('Lasker', 'Torre', 'Lasker', 1925), 'The windmill', 'Moscow 1925: a rook and bishop take pawn after pawn with discovered checks.'),
 ('alekhine-nimzo', 'classical', lambda: find('Alekhine', 'Alekhine', 'Nimzowitsch', 1930), 'Pieces tied up', 'San Remo 1930: Alekhine piles up on the c-file until Black can hardly move.'),
 ('rubinstein-lasker', 'classical', lambda: find('Rubinstein', 'Rubinstein', 'Lasker', 1909), 'Rubinstein beats Lasker', 'St Petersburg 1909: Rubinstein outplays the world champion, the start of his best years.'),
 # Soviet school
 ('averbakh-kotov', 'soviet', lambda: find('Kotov', 'Averbakh', 'Kotov', 1953, '14'), "Kotov's queen sacrifice", "Zurich 1953: Kotov gives his queen on h3 and hunts the king up the board."),
 ('geller-euwe', 'soviet', lambda: find('Euwe', 'Geller', 'Euwe', 1953), "Euwe's counter-attack", "Zurich 1953: White attacks first, but Euwe's counter-attack strikes harder and wins in 26 moves."),
 ('tal-smyslov', 'soviet', lambda: find('Tal', 'Tal', 'Smyslov', 1959, '8'), 'Tal against Smyslov', 'Candidates 1959: the young Tal beats a former world champion on his way to winning the tournament.'),
 ('spassky-bronstein', 'soviet', lambda: find('Spassky', 'Spassky', 'Bronstein', 1960), "The King's Gambit on film", "USSR championship 1960: a King's Gambit with a sharp attack; a version of the final position appears in a famous spy film."),
 ('petrosian-pachman', 'soviet', lambda: find('Petrosian', 'Petrosian', 'Pachman', 1961), "Petrosian's queen sacrifice", "Bled 1961: the defensive master gives his queen and mates the king in the centre."),
 ('byrne-fischer-63', 'soviet', lambda: find('Fischer', 'Byrne, Robert', 'Fischer', 1963), "Fischer's 21-move brilliancy", "US championship 1963: the commentators thought White was fine until Byrne resigned."),
 ('fischer-benko', 'soviet', lambda: find('Fischer', 'Fischer', 'Benko', 1963, None, 'USA'), 'Fischer: Rf6!', "A rook move into an attacked square that breaks the black king's cover."),
 ('tal-larsen', 'soviet', lambda: find('Tal', 'Tal', 'Larsen', 1965, '10'), 'Tal against Larsen', 'Candidates semi-final 1965, game 10: a piece sacrifice and a long, sharp attack.'),
 ('larsen-spassky', 'soviet', lambda: find('Spassky', 'Larsen', 'Spassky', 1970, '2'), 'Seventeen moves', 'USSR against the Rest of the World 1970: Spassky wins with a rook sacrifice in 17 moves.'),
 # World Championship moments
 ('steinitz-zukertort-86', 'crown', lambda: find('Steinitz', 'Steinitz', 'Zukertort', 1886, '18'), 'The first title match', "World Championship 1886: the first official title match; Steinitz wins this game on his way to the crown."),
 ('alekhine-capa-34', 'crown', lambda: find('Alekhine', 'Alekhine', 'Capablanca', 1927, '34'), 'Alekhine takes the crown', 'World Championship 1927, game 34: the last game of a 34-game match, won after 82 moves.'),
 ('euwe-alekhine-26', 'crown', lambda: find('Euwe', 'Euwe', 'Alekhine', 1935, '26'), 'The Pearl of Zandvoort', "World Championship 1935, game 26: Euwe's attack wins the game that turned the match."),
 ('botvinnik-tal-6', 'crown', lambda: find('Tal', 'Botvinnik', 'Tal', 1960, '6'), "Tal's knight sacrifice", "World Championship 1960, game 6: Tal sacrifices a knight to open the position and wins."),
 ('petrosian-spassky-10', 'crown', lambda: find('Petrosian', 'Petrosian', 'Spassky', 1966, '10'), "Petrosian's exchange sacrifice", "World Championship 1966, game 10: an exchange sacrifice and a queen sacrifice at the end."),
 ('spassky-fischer-13', 'crown', lambda: find('Fischer', 'Spassky', 'Fischer', 1972, '13'), 'Fischer and Spassky, game 13', 'World Championship 1972: Fischer wins a wild ending where his pawns outweigh a white rook.'),
 ('karpov-kasparov-24', 'crown', lambda: find('Kasparov', 'Karpov', 'Kasparov', 1985, '24'), 'Kasparov becomes champion', 'World Championship 1985, game 24: Karpov had to win; Kasparov counter-attacks and takes the title at 22.'),
 ('kasparov-karpov-87-24', 'crown', lambda: find('Kasparov', 'Kasparov', 'Karpov', 1987, '24'), 'Win on demand', 'World Championship 1987, game 24: Kasparov needs a win to keep his title and grinds one out.'),
 ('kasparov-karpov-90-20', 'crown', lambda: find('Kasparov', 'Kasparov', 'Karpov', 1990, '20'), 'The fifth match', "World Championship 1990, game 20: a Spanish where Kasparov's kingside attack wins."),
 ('kramnik-kasparov-10', 'crown', lambda: find('Kasparov', 'Kramnik', 'Kasparov', 2000, '10'), 'Kramnik ends the Kasparov era', 'World Championship 2000, game 10: a 25-move win on the way to taking the title without losing a game.'),
 ('topalov-anand-12', 'crown', lambda: find('Anand', 'Topalov', 'Anand', 2010, '12'), 'The last game in Sofia', 'World Championship 2010, game 12: Anand wins with Black in the final game to keep the title.'),
 ('carlsen-anand-5', 'crown', lambda: find('Carlsen', 'Carlsen', 'Anand', 2013, '5', 'WCh'), 'Carlsen draws first blood', 'World Championship 2013, game 5: a small edge squeezed into a won rook ending.'),
 ('carlsen-karjakin-tb4', 'crown', lambda: find('Carlsen', 'Carlsen', 'Karjakin', 2016, '4', 'Rapid TB'), 'Qh6+ on his birthday', 'World Championship 2016, rapid tiebreak game 4: Carlsen finishes with a queen sacrifice on h6.'),
 ('carlsen-nepo-6', 'crown', lambda: find('Carlsen', 'Carlsen', 'Nepomniachtchi', 2021, '6', 'WCh 2021'), 'The longest title game', 'World Championship 2021, game 6: 136 moves, the longest game in title match history.'),
 ('nepo-ding-tb4', 'crown', lambda: find('Ding', 'Nepomniachtchi', 'Ding', 2023, '4', 'Rapid TB'), 'Ding becomes champion', 'World Championship 2023, rapid tiebreak game 4: Ding wins with Black to take the title.'),
 ('ding-gukesh-14', 'crown', lambda: find('Gukesh', 'Ding', 'Gukesh', 2024, '14', 'WCh 2024'), 'The youngest champion', 'World Championship 2024, game 14: a drawn-looking ending, one slip by Ding, and Gukesh is champion at 18.'),
 # Fischer to Kasparov
 ('fischer-petrosian-7', 'golden', lambda: find('Petrosian', 'Fischer', 'Petrosian', 1971, '7'), 'Fischer: 22.Nxd7', 'Candidates final 1971, game 7: Fischer trades his good knight for a bad bishop and still wins the ending.'),
 ('karpov-unzicker', 'master', lambda: find('Karpov', 'Karpov', 'Unzicker', 1974), 'The squeeze', 'Karpov takes space and slowly takes away every useful black move.'),
 ('kasparov-portisch', 'golden', lambda: find('Kasparov', 'Kasparov', 'Portisch', 1983), 'Kasparov at Niksic', 'Niksic 1983: the young Kasparov chases the black king out into the open.'),
 ('beliavsky-nunn', 'golden', lambda: find('Beliavsky', 'Beliavsky', 'Nunn', 1985), "Nunn's Immortal", "Wijk aan Zee 1985: a King's Indian where Black sacrifices material for a mating attack."),
 ('short-timman', 'golden', lambda: find('Timman', 'Short', 'Timman', 1991, '4', 'Tilburg'), 'The king walk', "Tilburg 1991: White's king walks up the board to help mate its counterpart."),
 ('kasparov-anand-95-10', 'golden', lambda: find('Anand', 'Kasparov', 'Anand', 1995, '10'), 'The prepared rook sacrifice', "PCA World Championship 1995, game 10: Kasparov's home-prepared rook sacrifice turns the match."),
 ('topalov-shirov', 'golden', lambda: find('Shirov', 'Topalov', 'Shirov', 1998, '10', 'Linares'), "Shirov's Bh3!!", "Linares 1998: a bishop sacrifice in a bishop ending wins a tempo and the game."),
 ('kasparov-karpov-85-11', 'golden', lambda: find('Karpov', 'Kasparov', 'Karpov', 1985, '11'), "Kasparov's queen sacrifice", 'World Championship 1985, game 11: after one slip by Karpov, Kasparov gives his queen on d7 and wins in 25 moves.'),
 # Humans against machines
 ('larsen-deepblue-93', 'machine', lambda: find('Larsen', 'Larsen', 'Deep Blue', 1993, '1'), 'An early Deep Blue match', 'Copenhagen 1993: Bent Larsen against an early Deep Blue; the human wins this one.'),
 ('deepblue-kasparov-96-1', 'machine', lambda: find('Kasparov', 'Deep Blue', 'Kasparov', 1996, '1'), 'The first win by a machine', 'Philadelphia 1996, game 1: the first time a computer beat a world champion at a normal time control.'),
 ('kasparov-deepblue-96-2', 'machine', lambda: find('Kasparov', 'Kasparov', 'Deep Blue', 1996, '2'), 'Kasparov strikes back', 'Philadelphia 1996, game 2: Kasparov levels the match the next day with a long, patient win.'),
 ('kasparov-deepblue-96-6', 'machine', lambda: find('Kasparov', 'Kasparov', 'Deep Blue', 1996, '6'), 'Human wins the 1996 match', 'Philadelphia 1996, game 6: Kasparov wins and takes the match 4 to 2.'),
 ('kasparov-deepblue-97-1', 'machine', lambda: find('Kasparov', 'Kasparov', 'Deep Blue', 1997, '1'), 'The rematch opens', 'New York 1997, game 1: Kasparov wins the first game of the rematch.'),
 ('deepblue-kasparov-97-2', 'machine', lambda: find('Kasparov', 'Deep Blue', 'Kasparov', 1997, '2'), 'The game that shook Kasparov', 'New York 1997, game 2: the machine plays a quiet human-like move; Kasparov resigns in a position that was later found to be a draw.'),
 ('kramnik-fritz-02-2', 'machine', lambda: find('Kramnik', 'Kramnik', 'FRITZ', 2002, '2'), 'Brains in Bahrain', 'Bahrain 2002, game 2: Kramnik wins with White and later leads 3 to 1; the match ends 4 to 4.'),
 ('kasparov-junior-03-1', 'machine', lambda: find('Kasparov', 'Kasparov', 'JUNIOR', 2003, '1'), 'Kasparov against Deep Junior', 'New York 2003, game 1: Kasparov wins the opener of a six-game match that ended level.'),
 ('hydra-adams-05-1', 'machine', lambda: find('Adams', 'HYDRA', 'Adams', 2005, '1'), 'Hydra against Adams', 'London 2005: the machine wins this match 5.5 to 0.5 against a world top-10 player.'),
 ('fritz-kramnik-06-2', 'machine', lambda: find('Kramnik', 'FRITZ', 'Kramnik', 2006, '2'), 'The missed mate in one', 'Bonn 2006, game 2: the world champion overlooks a mate in one; machines are now clearly stronger.'),
 # Modern era
 ('aronian-anand', 'modern', lambda: find('Anand', 'Aronian', 'Anand', 2013), "Anand's Wijk brilliancy", "Wijk aan Zee 2013: Black sacrifices piece after piece and wins in 23 moves."),
 ('carlsen-caruana-14', 'modern', lambda: find('Carlsen', 'Carlsen', 'Caruana', 2014, '3', 'Sinquefield'), 'Caruana scores 7 out of 7', 'Sinquefield Cup 2014: Caruana beats the world champion on the way to seven wins in a row.'),
 ('wei-bruzon', 'modern', lambda: find('Wei', 'Wei', 'Bruzon', 2015), "Wei Yi's king hunt", "Danzhou 2015: a 16-year-old sacrifices and drives the black king to the middle of the board."),
 ('duda-carlsen-20', 'modern', lambda: find('Duda', 'Duda', 'Carlsen', 2020, '5', 'Norway'), 'The streak ends', "Norway Chess 2020: Duda ends Carlsen's run of 125 classical games without a loss."),
 ('pragg-carlsen-24', 'modern', lambda: find('Carlsen', 'Praggnanandhaa', 'Carlsen', 2024, '3', 'Norway Chess'), "Pragg's first classical win", "Norway Chess 2024: Praggnanandhaa beats Carlsen in a classical game for the first time."),
 ('ding-nepo-23-12', 'modern', lambda: find('Ding', 'Ding', 'Nepomniachtchi', 2023, '12', 'WCh 2023'), 'Ding fights back', 'World Championship 2023, game 12: a messy game Ding wins to level the match.'),
 ('kramnik-kasparov-2', 'modern', lambda: find('Kasparov', 'Kramnik', 'Kasparov', 2000, '2'), 'The Berlin Wall era begins', 'World Championship 2000, game 2: Kramnik wins with White while his Berlin Defence holds Kasparov off as Black.'),
 ('carlsen-ernst', 'rising', lambda: find('Carlsen', 'Carlsen', 'Ernst', 2004), 'Carlsen at 13', 'Wijk aan Zee 2004: a sacrificial attack that made Carlsen famous.'),
 # Masterclass
 ('saemisch-nimzo', 'master', lambda: find('Nimzowitsch', 'Saemisch', 'Nimzowitsch', 1923, None, 'Copenhagen'), 'The Immortal Zugzwang', 'Copenhagen 1923: White has moves but every one of them loses.'),
 ('fischer-taimanov-2', 'master', lambda: find('Fischer', 'Fischer', 'Taimanov', 1971, '2'), 'Bishop against knight', 'Candidates 1971, game 2: a long ending where the bishop slowly beats the knight.'),
 ('capa-alekhine-27-9', 'master', lambda: find('Alekhine', 'Capablanca', 'Alekhine', 1927, '9'), 'Capablanca holds', 'World Championship 1927, game 9: careful defence from the champion against a stronger structure.'),
 ('anand-carlsen-6', 'master', lambda: find('Carlsen', 'Anand', 'Carlsen', 2013, '6', 'WCh'), 'Another rook ending', 'World Championship 2013, game 6: Carlsen presses a small edge until Anand cracks.'),
 ('carlsen-karjakin-10', 'master', lambda: find('Carlsen', 'Carlsen', 'Karjakin', 2016, '10', 'WCh 2016'), 'The long squeeze', 'World Championship 2016, game 10: 75 moves of pressure level the match.'),
 ('kasparov-karpov-90-16', 'master', lambda: find('Karpov', 'Kasparov', 'Karpov', 1990, '16'), 'A 102-move fight', 'World Championship 1990, game 16: a long ending, won after 102 moves.'),
 # Prodigies and trailblazers
 ('polgar-kasparov-02', 'rising', lambda: find('PolgarJ', 'Polgar', 'Kasparov', 2002, '5', 'RUS'), 'Judit Polgar beats Kasparov', 'Russia against the Rest of the World 2002: the strongest woman ever beats the world number one.'),
 ('polgar-spassky-93', 'rising', lambda: find('PolgarJ', 'Polgar', 'Spassky', 1993, '2'), 'Polgar against a former champion', 'Budapest 1993: Judit Polgar, 16, beats Spassky in their match, which she won.'),

 ('morphy-anderssen-58', 'romantic', lambda: pick_moves('Morphy', 'Morphy', 'Anderssen', 1858, 19), 'Morphy against Anderssen', "Paris 1858: a short win in Morphy's match against Anderssen, then the leading player in Europe."),
 ('spassky-fischer-3', 'crown', lambda: find('Fischer', 'Spassky', 'Fischer', 1972, '3'), "Fischer's first win over Spassky", "World Championship 1972, game 3: played in a back room; Fischer's knight goes to the rim on h5 and he wins."),
 ('karpov-kasparov-84-47', 'golden', lambda: find('Kasparov', 'Karpov', 'Kasparov', 1984, '47'), 'The marathon turns', 'World Championship 1984, game 47: Kasparov finally wins a game in the 48-game match that was later stopped.'),
 ('fischer-spassky-92-1', 'golden', lambda: find('Fischer', 'Fischer', 'Spassky', 1992, '1'), "Fischer's return", "Sveti Stefan 1992, game 1: twenty years after Reykjavik, Fischer plays again and wins the opening game."),
 ('anand-kasparov-95-9', 'golden', lambda: find('Anand', 'Anand', 'Kasparov', 1995, '9', None, '1-0'), 'Anand strikes first', 'PCA World Championship 1995, game 9: after eight draws, Anand wins the first decisive game.'),
 ('kasparov-junior-03-3', 'machine', lambda: find('Kasparov', 'Kasparov', 'JUNIOR', 2003, '3'), 'Deep Junior hits back', 'New York 2003, game 3: the engine wins with Black to level the match.'),
 ('anand-kramnik-08-6', 'modern', lambda: find('Anand', 'Anand', 'Kramnik', 2008, '6', 'WCh'), 'Anand takes the title', 'World Championship 2008, game 6: Anand wins with White on his way to beating Kramnik.'),
 ('gukesh-ding-24-3', 'modern', lambda: find('Gukesh', 'Gukesh', 'Ding', 2024, '3', 'WCh 2024'), "Gukesh's first title-match win", 'World Championship 2024, game 3: Gukesh levels the match after losing game 1.'),
 ('gukesh-ding-24-11', 'modern', lambda: find('Gukesh', 'Gukesh', 'Ding', 2024, '11', 'WCh 2024'), 'Gukesh takes the lead', 'World Championship 2024, game 11: Gukesh goes ahead for the first time in the match.'),
 ('capa-corzo-1901', 'rising', lambda: find('Capablanca', 'Capablanca', 'Corzo', 1901, '11'), 'Capablanca at 12', "Havana 1901: the 12-year-old Capablanca wins a game in his match against Cuba's champion, and the match."),
 ('carlsen-kasparov-04', 'rising', lambda: find('Carlsen', 'Carlsen', 'Kasparov', 2004, '1.1'), 'A 13-year-old draws Kasparov', 'Reykjavik 2004, rapid: Carlsen holds the world number one to a draw.'),
 ('abdusattorov-carlsen-21', 'rising', lambda: find('Abdusattorov', 'Abdusattorov', 'Carlsen', 2021, '10', 'World Rapid'), 'A 17-year-old beats Carlsen', 'World Rapid 2021: Abdusattorov beats Carlsen and goes on to win the title.'),
 ('alphazero-stockfish-e15', 'machine', lambda: pick_moves('AlphaZero', 'AlphaZero', 'Stockfish', 2017, 60), 'The self-taught machine', 'AlphaZero against Stockfish 2017: a program that learned chess only by playing itself; in the 100-game match it won 28 and drew 72.'),
 ('stockfish-alphazero-c65', 'machine', lambda: pick_moves('AlphaZero', 'Stockfish', 'AlphaZero', 2017, 67), 'AlphaZero wins with Black', 'Stockfish against AlphaZero 2017: a Berlin Defence won by the self-taught program with the black pieces.'),
]

def pick_moves(fn, w, b, y, moves):
    for g in raw(fn):
        h = dict(re.findall(r'\[(\w+) "([^"]*)"\]', g))
        if w.lower() in h.get('White', '').lower() and b.lower() in h.get('Black', '').lower() and h.get('Date', '').startswith(str(y)):
            pg = chess.pgn.read_game(io.StringIO(g)); n = len(list(pg.mainline_moves()))
            if (n + 1) // 2 == moves: return pg
    raise AssertionError(f'{fn} {w}-{b} {y} {moves} moves not found')

NAMES = {'Comp Deep Blue': 'Deep Blue (computer)', 'DEEP FRITZ': 'Deep Fritz (computer)', 'DEEP JUNIOR': 'Deep Junior (computer)', 'HYDRA': 'Hydra (computer)', 'AlphaZero': 'AlphaZero (computer)', 'Stockfish': 'Stockfish (computer)'}
nm = lambda x: NAMES.get(x.strip(), x.strip())
out = []; miss = []
for gid, grp, get, title, note in L:
    if title is None: continue
    try: g = get()
    except AssertionError as e: miss.append(str(e)); continue
    h = g.headers; b = g.board(); sans = []
    for mv in g.mainline_moves(): sans.append(b.san(mv)); b.push(mv)
    pg = f'[Event "{h.get("Event", "?")}"]\n[Date "{h.get("Date", "?")}"]\n[White "{h.get("White", "?")}"]\n[Black "{h.get("Black", "?")}"]\n[Result "{h.get("Result", "*")}"]\n\n' + ' '.join((f'{i // 2 + 1}. ' if i % 2 == 0 else '') + s for i, s in enumerate(sans)) + ' ' + h.get('Result', '*')
    out.append({'id': gid, 'group': grp, 'title': title, 'white': nm(h.get('White', '')), 'black': nm(h.get('Black', '')), 'event': ('AlphaZero against Stockfish match, 2017' if 'Alphazero' in h.get('Event', '') else h.get('Event')), 'year': h.get('Date', '')[:4], 'result': h.get('Result'), 'plies': len(sans), 'note': note, 'pgn': pg})
print(len(out), 'games'); print('\n'.join(miss))
from collections import Counter; print(Counter(g['group'] for g in out))
p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'classics.json')
json.dump({'groups': [{'id': a, 'name': n} for a, n in GROUPS], 'games': out}, open(p, 'w'), ensure_ascii=False, separators=(',', ':'))
