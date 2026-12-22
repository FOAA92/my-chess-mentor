# Builds data/academy.json: the Academy lessons (P4). Text is written for this app; positions are checked here:
# endgame positions and quiz answers against the Lichess tablebase (perfect play), opening lines and puzzle moves
# for legality with python-chess, puzzles picked from the bundled Lichess puzzles (CC0) by theme.
# Run from the repo root: python3 tools/build_academy.py
import json, time, urllib.request, urllib.parse, chess, sys, datetime

TODAY = datetime.date.today().isoformat()
UA = {'User-Agent': 'MyChessMentor-builder/1.0 (github.com/FOAA92/my-chess-mentor)'}

TBC = 'tools/.academy_tb.json'
TBCACHE = json.load(open(TBC)) if __import__('os').path.exists(TBC) else {}
def tb(fen):
    if fen in TBCACHE: return TBCACHE[fen]
    d = tb_live(fen); TBCACHE[fen] = {'category': d['category'], 'dtm': d.get('dtm')}; json.dump(TBCACHE, open(TBC, 'w')); return d
def tb_live(fen):
    url = 'https://tablebase.lichess.ovh/standard?fen=' + urllib.parse.quote(fen)
    for _ in range(5):
        try:
            d = json.load(urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30)); time.sleep(0.5); return d
        except Exception as e:
            print('retry', e, file=sys.stderr); time.sleep(65 if '429' in str(e) else 3)
    raise SystemExit('tablebase failed')

# result for the side named "me" ('w' or 'b'), from a tablebase answer for the side to move
def result_for(fen, me):
    d = tb(fen); cat = d['category']; stm = fen.split()[1]
    if cat in ('unknown', None): raise SystemExit('tablebase does not know ' + fen)
    if cat in ('draw', 'cursed-win', 'blessed-loss'): return 'draw', d
    win_stm = cat == 'win'
    return ('win' if win_stm == (stm == me) else 'loss'), d

# ---------------- puzzles ----------------
IDX = json.load(open('data/puzzles/index.json')); BANDS = {}
def band(b):
    if b not in BANDS: BANDS[b] = json.load(open(f'data/puzzles/band_{b}.json'))
    return BANDS[b]
def puzzles(themes, bands, n=3, max_len=6, every=False):   # every=True: a puzzle must have all the themes, not just one
    ti = [IDX['themes'].index(t) for t in themes]
    cand = [r for b in bands for r in band(b) if (all if every else any)(t in r[4] for t in ti) and len(r[2].split()) <= max_len]
    cand.sort(key=lambda r: (r[3], r[0]))
    if len(cand) < n: raise SystemExit(f'not enough puzzles for {themes}: {len(cand)}')
    picks = [cand[round(i * (len(cand) - 1) / (n - 1))] for i in range(n)] if n > 1 else [cand[0]]
    out = []
    for r in picks:
        bd = chess.Board(r[1])
        for u in r[2].split(): m = chess.Move.from_uci(u); assert m in bd.legal_moves, (r[0], u); bd.push(m)
        out.append({'type': 'puzzle', 'id': r[0], 'fen': r[1], 'moves': r[2].split(), 'rating': r[3], 'themes': [IDX['themes'][i] for i in r[4]]})
    return out

# ---------------- task helpers ----------------
def play(fen, me, goal, until, note, hold=None):
    res, d = result_for(fen, me)
    assert res == goal, (fen, me, goal, res)
    t = {'type': 'tb', 'fen': fen, 'me': me, 'goal': goal, 'until': until, 'note': note, 'checked': TODAY}
    if d.get('dtm') is not None and goal == 'win': t['dtm'] = abs(d['dtm'])
    if hold: t['hold'] = hold
    return t

def quiz_tb(fen, me, q, options, answer_text, why):
    res, _ = result_for(fen, me)
    want = {'win': 0, 'draw': 1, 'loss': 2}[res]
    assert options[want] == answer_text, (fen, res, answer_text)
    return {'type': 'quiz', 'fen': fen, 'flip': me == 'b', 'q': q, 'options': options, 'answer': want, 'why': why, 'checked': TODAY}

def quiz(fen, q, options, answer, why):
    if fen: chess.Board(fen)
    return {'type': 'quiz', 'fen': fen, 'q': q, 'options': options, 'answer': answer, 'why': why}

def line(sans, me, note):
    bd = chess.Board()
    for s in sans: bd.push_san(s)
    return {'type': 'line', 'moves': sans, 'me': me, 'note': note}

PAWN_Q = ['White wins: the pawn queens', 'Draw: the king catches the pawn', 'Black wins']

# ---------------- teaching boards (2026-12-15, Waitzkin style: see the piece, then use it) ----------------
def attacks_of(fen, sq):
    bd = chess.Board(fen); s = chess.parse_square(sq); p = bd.piece_at(s)
    if p.piece_type == chess.PAWN:   # a pawn moves forward but attacks diagonally: show where it attacks
        return sorted(chess.square_name(x) for x in bd.attacks(s))
    return sorted(chess.square_name(x) for x in bd.attacks(s) if not (bd.piece_at(x) and bd.piece_at(x).color == p.color))

def page(fen, text, hl=(), arrows=(), dots_of=None, flip=False):
    chess.Board(fen)
    return {'fen': fen, 'text': text, 'hl': list(hl), 'arrows': list(arrows), 'dots': attacks_of(fen, dots_of) if dots_of else [], 'flip': flip}

def show(title, pages):
    return {'type': 'show', 'title': title, 'pages': pages}

def tapset(fen, q, squares, why, flip=False):
    chess.Board(fen)
    return {'type': 'tapset', 'fen': fen, 'q': q, 'squares': sorted(squares), 'why': why, 'flip': flip}

def reach(fen, frm, to, note, avoid=()):
    """Move one piece from frm to to, as few moves as possible. Other pieces block; 'avoid' squares are forbidden
    (for example squares an enemy pawn attacks). Par found by a search here."""
    bd = chess.Board(fen); s0 = chess.parse_square(frm); p = bd.piece_at(s0); goal = chess.parse_square(to)
    av = {chess.parse_square(x) for x in avoid}
    def nxt(sq):
        b2 = bd.copy(); b2.remove_piece_at(s0); b2.set_piece_at(sq, p)
        return [x for x in b2.attacks(sq) if not b2.piece_at(x) and x not in av]
    seen = {s0: 0}; q = [s0]
    while q:
        c = q.pop(0)
        for x in nxt(c):
            if x not in seen: seen[x] = seen[c] + 1; q.append(x)
    assert goal in seen, (fen, frm, to)
    return {'type': 'reach', 'fen': fen, 'from': frm, 'to': to, 'par': seen[goal], 'avoid': sorted(avoid), 'note': note}

def replay(title, sans, notes, me='w'):
    """A classic game move by move; notes keyed by half-move number (1 = White's first move). Our own words."""
    bd = chess.Board(); pages = [page(bd.fen(), notes.get(0, 'The start position.'))]
    for i, san in enumerate(sans, 1):
        mv = bd.parse_san(san); bd.push(mv)
        n = (i + 1) // 2; mvtxt = f"{n}.{san}" if i % 2 else f"{n}...{san}"
        pages.append({'fen': bd.fen(), 'text': mvtxt + ('. ' + notes[i] if i in notes else ''), 'hl': [], 'arrows': [], 'dots': [], 'last': mv.uci(), 'flip': me == 'b', 'key': i in notes})
    return {'type': 'show', 'title': title, 'pages': pages, 'replay': True}

# ---------------- the curriculum ----------------
# Order (Remy, 2026-12-15, after Waitzkin's Academy): the pieces and how they work together, opening principles,
# endgames, the arsenal of tactics and mates, strategy, attack, defence, the mind, classic games, his opening.
UNITS = [
    {'id': 'pieces', 'name': '1. The pieces and how they work together', 'why': 'Waitzkin starts here: each piece on an empty board, what it can do, then what it can do with the others. Everything later is built on this.'},
    {'id': 'principles', 'name': '2. Opening principles', 'why': 'Principles, not memorised openings: centre, development, king safety. They work in every opening you will ever meet.'},
    {'id': 'mates', 'name': '3. Endgame: the basic mates', 'why': 'Endgame next, as Capablanca and Waitzkin both taught. With few pieces on the board you see what each piece can really do.'},
    {'id': 'pawns', 'name': '4. Endgame: king and pawn', 'why': 'Every pawn ending comes down to these few ideas, and so do many endings with more pieces once they are traded.'},
    {'id': 'rooks', 'name': '5. Endgame: rook endings', 'why': 'Rook endings are the most common endings. Two positions, the Lucena and the Philidor, decide most of them.'},
    {'id': 'minor', 'name': '6. Endgame: queens, bishops and knights', 'why': 'Queen against pawn, the wrong bishop, and the two harder mates. A few exact positions that save or win half points for life.'},
    {'id': 'tactics', 'name': '7. Arsenal: the tactics', 'why': 'Most games at club level are decided by a short tactic. Naming the pattern is what lets you see it fast.'},
    {'id': 'mating', 'name': '8. Arsenal: checkmate patterns', 'why': 'Many club games end in a direct attack on the king. Know these pictures for both sides: to deliver them, and to see them coming.'},
    {'id': 'calc', 'name': '9. Calculation: see it before you play it', 'why': 'Tactics tell you what to look for; calculation is how you check that it works. Short lists, counted captures, and lines followed to the end.'},
    {'id': 'strategy', 'name': '10. Strategy: plans and good pieces', 'why': 'When there is no tactic, strategy tells you what to do: better pawns, better pieces, better squares. Most products skip this; it is what wins slow games.'},
    {'id': 'structures', 'name': '11. Pawn structures: what your opening gives you', 'why': 'The opening decides the pawns, and the pawns decide the plan. Eight structures cover most of your games: learn the breaks and the good squares once, use them in every opening.'},
    {'id': 'attack', 'name': '12. Middlegame: the attack', 'why': 'How a real attack is built: bring more pieces than the defender, open lines, and the quiet move that makes it work.'},
    {'id': 'defence', 'name': '13. Defence: the blunder check', 'why': 'Removing your own mistakes gains more than learning new things. Defence is half of tactics.'},
    {'id': 'mind', 'name': '14. The mind: learning and competing', 'why': 'Ideas from Waitzkin\'s The Art of Learning, in our own words: how to learn from losses, stay present, and play your best under pressure.'},
    {'id': 'games', 'name': '15. Classic games', 'why': 'Watch the ideas from every unit come together in famous games, move by move, with notes.'},
    {'id': 'openings', 'name': '16. How to study openings', 'why': 'How to learn an opening, what to do when he leaves the book, and how to meet gambits. The lines themselves are in Train, Openings.'},
    {'id': 'ponziani', 'name': '17. Your opening: the Ponziani', 'why': 'Your White opening, 1.e4 e5 2.Nf3 Nc6 3.c3. The plan is c3, then d4 for a two-pawn centre.'},
    {'id': 'caro', 'name': '18. Your opening: against the Caro-Kann', 'why': 'Your two systems against 1.e4 c6: the Advance and the Two Knights. Plans first, then the mistakes a player around 1200 is expected to make.'},
]

L = []
def lesson(unit, id, title, idea, text, tasks, sources):
    L.append({'id': id, 'unit': unit, 'title': title, 'idea': idea, 'text': text, 'tasks': tasks, 'sources': sources})

# Unit 1
lesson('mates', 'kq-mate', 'Mate with king and queen', 'Box the king in with the queen, then bring your own king.',
    ['The queen alone cannot mate. Use it to shrink the box the enemy king lives in: stand a knight\'s move away from the king so it has fewer squares each move.',
     'Once the king is on the edge, stop chasing it. Walk your own king up until it faces the enemy king, then mate on the edge.',
     'Watch for stalemate: if the enemy king has no square and is not in check, the game is a draw. Before each queen move, give him at least one legal move.'],
    [play('8/8/8/3k4/8/8/8/4KQ2 w - - 0 1', 'w', 'win', 'mate', 'Mate the black king. Perfect play does it in 8 moves; take your time.'),
     play('8/8/8/8/8/2k5/8/K6Q b - - 0 1', 'w', 'win', 'mate', 'He moves first this time. Drive him to an edge and mate.')],
    ['Capablanca, Chess Fundamentals (1921), public domain', 'Lichess tablebase'])
lesson('mates', 'kr-mate', 'Mate with king and rook', 'Kings face each other, then the rook checks along the edge.',
    ['The rook cuts the king off along a rank or a file. That line is a wall: the king cannot cross it.',
     'Bring your king up to face his king (one square between them). Now a rook check on the edge side is mate, or it pushes him one line back.',
     'When the kings do not face each other, make a waiting rook move along the wall, so he has to step into the opposition.'],
    [play('8/8/8/4k3/8/8/8/R3K3 w - - 0 1', 'w', 'win', 'mate', 'Mate with king and rook. Perfect play needs 14 moves; you may need more, and that is fine.')],
    ['Capablanca, Chess Fundamentals (1921), public domain', 'Lichess tablebase'])
lesson('mates', 'rr-mate', 'Two rooks: the ladder', 'The rooks take turns: one holds the wall, the other checks.',
    ['Two rooks mate without help from the king. One rook checks on a line, the other rook checks on the next line, and the king climbs down the ladder to the edge.',
     'If the king comes close to a rook, move that rook far away along its line, to the other side of the board, then carry on.'],
    [play('8/8/8/4k3/8/8/8/R3K2R w - - 0 1', 'w', 'win', 'mate', 'Use the ladder. Perfect play mates in 5 moves.')],
    ['Lichess tablebase'])

# Unit 2
lesson('pawns', 'square', 'The rule of the square', 'Draw a square from the pawn to its queening rank. Inside it, the king catches the pawn.',
    ['Count the squares from the pawn to its last rank, and draw a square of that size toward the defending king. If the king can step into the square, it catches the pawn. If not, the pawn queens alone.',
     'A pawn still on its starting square counts as one square further up, because it can move two squares at once.',
     'Read each position, then answer. Every answer here was checked with perfect play.'],
    [quiz_tb('8/8/8/8/P6k/8/8/7K w - - 0 1', 'w', 'White to move. Can the black king catch the a-pawn?', PAWN_Q, PAWN_Q[0], 'After a5 the square runs from a5 to d8. The king on h4 cannot step into it in time, so the pawn queens.'),
     quiz_tb('8/8/8/8/P3k3/8/8/7K w - - 0 1', 'w', 'White to move. Can the black king catch the a-pawn?', PAWN_Q, PAWN_Q[1], 'After a5 the square runs from a5 to d8. The king on e4 steps to d5, inside the square, and catches the pawn.'),
     quiz_tb('8/8/8/8/5k2/8/P7/7K b - - 0 1', 'w', 'Black to move. Can the black king catch the a-pawn?', PAWN_Q, PAWN_Q[1], 'The pawn on a2 counts as if it stood on a3, so the square runs from a3 to f8. Ke3 steps inside it and the king catches the pawn.')],
    ['Wikipedia, King and pawn versus king endgame', 'Lichess tablebase'])
lesson('pawns', 'opposition', 'The opposition', 'Kings facing each other with one square between: the side to move must give way.',
    ['When the two kings face each other with one square between them, neither can step forward. The side that has to move gives way, and the other king gets past.',
     'Same position, only the move changes: with White to move it is a draw, with Black to move White wins. That is the opposition in one picture.'],
    [quiz_tb('8/8/4k3/8/4K3/4P3/8/8 w - - 0 1', 'w', 'White to move. What is the result with best play?', PAWN_Q, PAWN_Q[1], 'White has to give way, so Black keeps the opposition and the king stays in front of the pawn.'),
     quiz_tb('8/8/4k3/8/4K3/4P3/8/8 b - - 0 1', 'w', 'Black to move. What is the result with best play?', PAWN_Q, PAWN_Q[0], 'Black has to give way. The white king walks forward to a key square and the pawn queens.'),
     play('8/8/4k3/8/4K3/4P3/8/8 b - - 0 1', 'w', 'win', 'promote', 'Black to move gives way. Win it: get your king in front, keep the opposition, queen the pawn.')],
    ['Wikipedia, Opposition (chess)', 'Lichess tablebase'])
lesson('pawns', 'key-squares', 'Key squares: king in front', 'Lead the pawn like a parent leads a child: the king goes first.',
    ['Each pawn has key squares. If your king reaches one, the pawn queens whatever the defender does. For a pawn on its 2nd to 4th rank, they are the three squares two ranks in front of it.',
     'So do not push the pawn first. Walk the king up in front of it, reach a key square, and only then push.'],
    [play('4k3/8/8/8/8/3K4/3P4/8 w - - 0 1', 'w', 'win', 'promote', 'The key squares of the d2 pawn are c4, d4 and e4. Get there with the king first, then queen the pawn.')],
    ['Wikipedia, King and pawn versus king endgame (Averbakh)', 'Lichess tablebase'])
lesson('pawns', 'rook-pawn', 'The rook pawn exception', 'Against an a- or h-pawn, the defender runs to the corner and draws.',
    ['The a- and h-pawns are the exception to the key square rules. If the defending king reaches the corner in front of the pawn, the attacker can only stalemate it or let it out.',
     'This time you defend. You are Black: get to the corner and stay there.'],
    [play('8/2k5/8/PK6/8/8/8/8 w - - 0 1', 'b', 'draw', 'hold', 'White moves first. Hold the draw for 8 moves: head for a8 or b8.', hold=8)],
    ['Wikipedia, King and pawn versus king endgame', 'Lichess tablebase'])
lesson('pawns', 'capablanca-rules', 'Capablanca\'s pawn rules', 'The outside passed pawn pulls the enemy king away; your king eats the rest.',
    ['Capablanca\'s rules for pawn endings: push the pawn that has no enemy pawn in front of it first. Act at once where you have more pawns. In endings, the king belongs in the centre.',
     'A passed pawn far from the other pawns is called an outside passed pawn. The enemy king must go and stop it, and while it does, your king takes the pawns it left behind.'],
    [play('8/6p1/4k3/8/P7/6P1/4K3/8 w - - 0 1', 'w', 'win', 'promote', 'Use the a-pawn as a decoy, then win the g-pawn with your king and queen a pawn.')],
    ['Capablanca, Chess Fundamentals (1921), public domain', 'Lichess tablebase'])

# Unit 3
TAC = [
    ('hanging', 'Hanging pieces', 'After every move ask: what is loose now?', ['hangingPiece'], [600, 800, 1000],
     ['A hanging piece is one that is not defended, or not defended enough. It can simply be taken.',
      'Most missed wins and most blunders at club level are a hanging piece. Before each move, look at what the last move left undefended, his and yours.']),
    ('fork', 'Forks', 'One move, two targets.', ['fork'], [600, 800, 1000],
     ['A fork attacks two things at once. He can save only one. Knights are the classic forkers, but queens, pawns and even kings fork too.',
      'Look for two enemy pieces a knight jump apart, or the king plus an undefended piece you can hit together.']),
    ('pin', 'Pins', 'The piece in front cannot move without losing the one behind.', ['pin'], [800, 1000, 1200],
     ['A pin attacks a piece that cannot move without exposing a more valuable piece behind it. Against the king, the pinned piece may not move at all.',
      'Once a piece is pinned, attack it again: it cannot run.']),
    ('skewer', 'Skewers', 'A pin the other way round: the big piece in front moves, the one behind falls.', ['skewer'], [600, 800, 1000],
     ['In a skewer the more valuable piece stands in front. It has to move, and the piece behind it is taken.',
      'Look for two enemy pieces on one line, the bigger one in front, often the king after a check.']),
    ('discovered', 'Discovered attacks', 'Move one piece to uncover an attack by the piece behind it.', ['discoveredAttack'], [600, 800, 1000],
     ['When one of your pieces stands between your long-range piece and an enemy target, moving it uncovers an attack. The moving piece is free to make its own threat at the same time.',
      'If both pieces give check, it is a double check, and only a king move can answer it.']),
    ('remove-defender', 'Remove the defender', 'Take or chase the guard, then take what it guarded.', ['capturingDefender'], [1000, 1200],
     ['A target defended exactly once falls if the defender disappears. Capture it, chase it, or give it a second job it cannot do (an overloaded piece).',
      'Count attackers and defenders on the target before and after.']),
    ('deflection', 'Deflection', 'Force a defender away from its job.', ['deflection'], [800, 1000],
     ['A deflection lures or forces a defending piece off the square or line it must guard, often with a check or a capture it has to answer.',
      'Ask: which enemy piece is doing an important job? Can I attack it, or offer it something it must take?']),
    ('attraction', 'Attraction', 'Drag the king or queen onto a square where a tactic works.', ['attraction'], [1000, 1200],
     ['Attraction, also called a decoy, usually sacrifices material to pull a piece, most often the king, onto a bad square. The follow-up is a fork, a pin or a mate.',
      'If a sacrifice would put his king on a forkable square, look one move deeper.']),
    ('intermezzo', 'In-between moves', 'Before you recapture, look for a check or a bigger threat first.', ['intermezzo'], [1000, 1200],
     ['An in-between move is a forcing move played instead of the expected one, usually instead of a recapture. The recapture can wait; the check cannot be ignored.',
      'Before every automatic recapture, ask: do I have a check or a bigger threat first?']),
    ('trapped', 'Trapped pieces', 'A piece with no safe square is lost.', ['trappedPiece'], [1000, 1200],
     ['A piece is trapped when it is attacked and every square it can go to is also attacked. Bishops on the rim, knights on the edge and a queen deep in enemy camp are the usual victims.',
      'Before you grab a pawn with a piece, check the way back out.']),
]
for id, title, idea, themes, bands, text in TAC:
    lesson('tactics', id, title, idea, text + ['Three puzzles follow, from easy to harder. The first move on the board is his; then find yours.'], puzzles(themes, bands), ['Lichess puzzle database (CC0) and puzzle themes'])

# Unit 4
MATES = [
    ('back-rank', 'Back rank mate', 'A king stuck behind its own pawns on the first rank.', ['backRankMate'], [600, 800, 1000],
     ['A rook or queen mates a king that sits on its first rank behind its own pawns. It is the most common mate in practice.',
      'Defence: give your king an escape square (a pawn move like h3, called luft) before the back rank becomes a problem.']),
    ('smothered', 'Smothered mate', 'A knight mates a king hemmed in by its own pieces.', ['smotheredMate'], [600, 800, 1000],
     ['When the king is surrounded by its own pieces, a single knight check is mate. The classic pattern sacrifices the queen next to the king to force a piece onto the last free square.',
      'A cornered king with its rook and pawns around it is the warning sign.']),
    ('arabian-anastasia', 'Arabian and Anastasia mates', 'Knight and rook together: the knight takes the escape squares.', ['arabianMate', 'anastasiaMate'], [600, 800, 1000, 1200, 1400],
     ['In the Arabian mate the knight guards the rook and an escape square, and the rook mates the cornered king.',
      'In Anastasia\'s mate the knight cuts the king off from the inside while a rook or queen mates along the edge file.']),
    ('two-bishops', 'Boden and the two bishops', 'Bishops on crossing diagonals mate a king boxed in by its own pieces.', ['bodenMate', 'doubleBishopMate'], [600, 800],
     ['Two bishops can mate together when the king\'s own pieces block its escape squares. In Boden\'s mate the bishops attack along two diagonals that cross next to the king.',
      'A king castled long with open diagonals toward it is the usual target.']),
]
for id, title, idea, themes, bands, text in MATES:
    lesson('mating', id, title, idea, text + ['Three puzzles follow. Find the mate.'], puzzles(themes, bands), ['Lichess puzzle database (CC0) and puzzle themes'])

# Unit 5
lesson('rooks', 'lucena', 'The Lucena position: build a bridge', 'Cut the king off, bring the rook to the 4th rank, then block the checks.',
    ['In the Lucena position your king stands on the queening square in front of your pawn on the 7th rank, and the enemy king is cut off. It is a win with the right method.',
     'First keep his king cut off. Then bring your rook to the 4th rank. When your king steps out, his rook checks; walk down and block the checks with your rook. That is the bridge.',
     'The method works for every pawn except a rook pawn.'],
    [play('2K5/2P2k2/8/8/8/8/1r6/7R w - - 0 1', 'w', 'win', 'promote', 'Win the Lucena: Re1 keeps the king cut off, then Re4 builds the bridge. Queen the pawn.')],
    ['Wikipedia, Lucena position', 'Lichess tablebase'])
lesson('rooks', 'philidor', 'The Philidor position: the third rank defence', 'Rook on your 3rd rank; when the pawn steps up, check from behind.',
    ['In the Philidor position you defend with your king in front of the pawn. Keep your rook on your 3rd rank (the 6th rank for Black), so the enemy king cannot come forward.',
     'As soon as the pawn steps onto that rank, the enemy king loses its shelter. Swing your rook to the back and check from behind, again and again.'],
    [play('4k3/7R/r7/3KP3/8/8/8/8 b - - 0 1', 'b', 'draw', 'hold', 'You are Black. Hold the draw for 10 moves: rook on the 6th rank, then checks from behind.', hold=10)],
    ['Wikipedia, Philidor position', 'Lichess tablebase'])

# Unit 6
lesson('defence', 'his-threat', 'What does he threaten?', 'Before your move: what would he play if it were his move again?',
    ['The move routine has three steps. What did his last move change? What are my candidate moves? Is my chosen move safe? The coach in Play follows the same three steps.',
     'The first step is the one most often skipped. Imagine it is his move again: what checks, captures and threats does he have? Then pick a move that deals with the real one.',
     'The puzzles below are defensive: the right move saves the game or the material. Several are about stopping his idea, not about attacking.'],
    puzzles(['defensiveMove'], [800, 1000, 1200], n=3),
    ['Lichess puzzle database (CC0)', 'Dan Heisman and Alexander Kotov (the move routine)'])
lesson('defence', 'blunder-check', 'The blunder check', 'After choosing a move, look at it from his side once more.',
    ['A blunder check takes ten seconds: after your chosen move, can he check, capture, or attack something loose? Is every piece of yours defended?',
     'Answer the questions. Each one is a position where the natural move loses material.'],
    [quiz('r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3', 'White to move. Which move fails the blunder check?', ['Bb5', 'Bc4', 'Nxe5', 'd4'], 2, 'Nxe5 grabs a pawn defended by the c6 knight: after Nxe5 Nxe5 White has lost a knight for a pawn.'),
     quiz('rnbqkbnr/ppp2ppp/8/3pp3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 3', 'White to move. Black just played d5. What should you check first?', ['That e5 is attacked', 'That d5 attacks e4', 'That Black can castle'], 1, 'His last move attacks your e4 pawn. Step one of the routine: what does his last move attack?'),
     quiz('6k1/5ppp/8/8/8/8/5PPP/3rR1K1 w - - 0 1', 'White to move. Black just played Rd1. What do you play?', ['Rxd1', 'h3', 'Kf1'], 0, 'His rook on d1 attacks yours on e1 and is not defended, so Rxd1 wins a rook. h3 or Kf1 ignores his move: after h3 Rxe1+ Black wins a whole rook.')],
    ['Dan Heisman and Alexander Kotov (the move routine)'])

# Unit 7
lesson('ponziani', 'ponz-idea', 'The Ponziani idea', 'c3 prepares d4 and opens a4 for the queen.',
    ['3.c3 prepares d4, to build a centre with pawns on e4 and d4. It also opens the a4 square for the queen, where Qa4 pins the c6 knight so the e5 pawn can hang.',
     'If Black plays slowly (3...Bc5, 3...d6, 3...Be7), White gets the big centre with gain of time. If Black hits back at once (3...Nf6 or 3...d5), you need a few concrete lines. The next two lessons are those lines.'],
    [line(['e4', 'e5', 'Nf3', 'Nc6', 'c3', 'Bc5', 'd4', 'exd4', 'cxd4', 'Bb4+', 'Nc3', 'd5', 'exd5', 'Qxd5', 'Be2'], 'w', 'Against 3...Bc5, d4 gains time on the bishop and builds the centre.'),
     line(['e4', 'e5', 'Nf3', 'Nc6', 'c3', 'd6', 'd4', 'Bg4', 'Qb3'], 'w', 'Once the bishop leaves c8, Qb3 hits b7.')],
    ['Lichess masters explorer'])
lesson('ponziani', 'ponz-nf6', '3...Nf6 4.d4 exd4 5.e5!', 'Push e5 and chase the knight. Not 5.cxd4, which lets Black take on e4.',
    ['After 3...Nf6 4.d4 exd4, the natural recapture 5.cxd4 lets Black take your e4 pawn with the knight. Masters almost always play 5.e5, kicking the knight first.',
     'After 5...Nd5 6.cxd4 you have the centre. After 5...Ne4 6.Qe2 pins the knight to the king.'],
    [line(['e4', 'e5', 'Nf3', 'Nc6', 'c3', 'Nf6', 'd4', 'exd4', 'e5', 'Nd5', 'cxd4', 'd6', 'Bb5'], 'w', 'The main line: 5.e5 Nd5 6.cxd4 d6 7.Bb5.'),
     line(['e4', 'e5', 'Nf3', 'Nc6', 'c3', 'Nf6', 'd4', 'exd4', 'e5', 'Ne4', 'Qe2', 'f5', 'exf6', 'd5', 'Nbd2'], 'w', '5...Ne4 6.Qe2 pins; after 6...f5 take en passant, then Nbd2 hits the knight.')],
    ['Lichess masters explorer'])
lesson('ponziani', 'ponz-d5', '3...d5 4.Qa4!', 'Pin the c6 knight, so e5 hangs.',
    ['Against 3...d5 the strong move is 4.Qa4, which pins the c6 knight. Now the e5 pawn is no longer really defended.',
     'The second line is a trap to know: if Black grabs on e4 and later recaptures on c6 with the queen, Bb5 pins the queen to the king.'],
    [line(['e4', 'e5', 'Nf3', 'Nc6', 'c3', 'd5', 'Qa4', 'f6', 'Bb5', 'Ne7', 'exd5', 'Qxd5', 'd4', 'Bd7'], 'w', 'The solid reply 4...f6, about equal.'),
     line(['e4', 'e5', 'Nf3', 'Nc6', 'c3', 'd5', 'Qa4', 'dxe4', 'Nxe5', 'Qd5', 'Nxc6', 'Qxc6', 'Bb5'], 'w', 'The trap: 6...Qxc6?? 7.Bb5 pins and wins the queen.')],
    ['Lichess masters explorer'])


# ================= New units (2026-12-15): pieces, principles, strategy, attack, mind, classic games =================
E = '8/8/8/8/8/8/8/8 w - - 0 1'
def legal_to(fen, frm):
    bd = chess.Board(fen); s = chess.parse_square(frm)
    return sorted({chess.square_name(m.to_square) for m in bd.legal_moves if m.from_square == s})

# ---- Unit: the pieces ----
lesson('pieces', 'board', 'The board and the goal', 'Files go up, ranks go across, and the goal is to trap the king.',
    ['The board has 64 squares. The columns are files, named a to h. The rows are ranks, numbered 1 to 8 from White\'s side. So every square has a name: e4 is the e-file, 4th rank.',
     'Set the board so the corner square on your right is light ("light on the right"). White moves first.',
     'The goal is not to take pieces. It is checkmate: attack the king so it cannot escape. Everything else serves that goal.'],
    [show('Reading the board', [
        page('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 'The start position. White at the bottom, the light square h1 on your right. Queens start on their own colour: the white queen on the light square d1.', hl=['h1', 'd1']),
        page(E, 'A file: the e-file runs from e1 up to e8.', hl=[f'e{i}' for i in range(1, 9)]),
        page(E, 'A rank: the 4th rank runs from a4 across to h4.', hl=[f'{c}4' for c in 'abcdefgh']),
        page(E, 'A diagonal: squares of one colour touching at the corners, like a1 to h8.', hl=[c + str(i + 1) for i, c in enumerate('abcdefgh')]),
        page(E, 'The centre: d4, e4, d5 and e5. Pieces in the centre reach the most squares, so both sides fight for it.', hl=['d4', 'e4', 'd5', 'e5'])]),
     tapset(E, 'Tap the four centre squares.', ['d4', 'e4', 'd5', 'e5'], 'd4, e4, d5 and e5. Later, opening principle number one is: fight for these squares.'),
     tapset(E, 'Tap every square of the long diagonal from a1 to h8.', [c + str(i + 1) for i, c in enumerate('abcdefgh')], 'a1, b2, c3, d4, e5, f6, g7, h8: all dark squares. A bishop on this diagonal sees right across the board.')],
    ['Our own text', 'FIDE Laws of Chess'])

lesson('pieces', 'rook', 'The rook', 'Straight lines, as far as it likes, until something is in the way.',
    ['The rook moves along files and ranks, any distance, but cannot jump. It stops in front of its own piece, or takes the first enemy piece in its way.',
     'Rooks love open lines. A rook on an open file (no pawns on it) or on the 7th rank attacks a lot. Worth about 5 pawns.',
     'Together with the king, a rook is a wall: the enemy king cannot cross the line the rook controls.'],
    [show('What the rook does', [
        page('8/8/8/8/3R4/8/8/8 w - - 0 1', 'On an empty board the rook on d4 reaches 14 squares, wherever it stands.', dots_of='d4'),
        page('8/8/3P4/8/3R2n1/8/8/8 w - - 0 1', 'Your pawn on d6 blocks it. The black knight on g4 can be taken, but the rook stops there.', dots_of='d4'),
        page('8/8/8/4k3/8/8/R7/4K3 w - - 0 1', 'Teamwork with the king: the rook on the 2nd rank is a wall. The black king cannot cross it. This is how the rook mate starts.', hl=[f'{c}2' for c in 'abcdefgh'])]),
     tapset('8/8/3P4/8/3R2n1/8/8/8 w - - 0 1', 'Tap every square the rook on d4 can move to.', attacks_of('8/8/3P4/8/3R2n1/8/8/8 w - - 0 1', 'd4'), 'Up to d5 (your pawn blocks), down to d1, left to a4, right to g4 where it can take the knight.'),
     reach('8/8/8/8/8/8/8/R7 w - - 0 1', 'a1', 'h8', 'Bring the rook from a1 to h8 in as few moves as you can.')],
    ['Our own text'])

lesson('pieces', 'bishop', 'The bishop', 'Diagonals only, and always on the same colour.',
    ['The bishop moves diagonally, any distance, without jumping. A bishop that starts on a dark square stays on dark squares all game.',
     'That makes it half-blind: it can never touch the other colour. Two bishops together (the bishop pair) cover both colours and are strong.',
     'A bishop blocked by its own pawns on its colour is a "bad" bishop. Keep your pawns on the other colour and the bishop stays free. Worth about 3 pawns.'],
    [show('What the bishop does', [
        page('8/8/8/8/4B3/8/8/8 w - - 0 1', 'From the centre the bishop on e4 reaches 13 squares, all light.', dots_of='e4'),
        page('8/8/8/3P1P2/4B3/3P1P2/8/8 w - - 0 1', 'Here its own pawns on light squares box it in: it cannot move at all. That is a bad bishop.', dots_of='e4'),
        page('8/8/8/8/8/8/8/2B2B2 w - - 0 1', 'The bishop pair: one on light squares, one on dark. Together they cover the whole board.', dots_of='c1')]),
     tapset('8/6p1/8/8/2B5/8/4P3/8 w - - 0 1', 'Tap every square the bishop on c4 can move to.', attacks_of('8/6p1/8/8/2B5/8/4P3/8 w - - 0 1', 'c4'), 'Up and right all the way to g8, up and left to a6, down and left to a2, and down and right only to d3: your own pawn on e2 blocks the rest. The black pawn on g7 is on none of its diagonals.'),
     quiz('8/8/8/8/8/8/8/2B5 w - - 0 1', 'The bishop starts on c1 (a dark square). Can it ever reach d3?', ['Yes, in two moves', 'No, never'], 1, 'd3 is a light square. A dark-squared bishop never leaves the dark squares.')],
    ['Our own text'])

lesson('pieces', 'queen', 'The queen', 'A rook and a bishop in one piece: the strongest attacker.',
    ['The queen moves like a rook and like a bishop: any straight line or diagonal. Worth about 9 pawns.',
     'Because she is so valuable, she is easy to chase. Bring her out after the knights and bishops, not before.'],
    [show('What the queen does', [
        page('8/8/8/8/3Q4/8/8/8 w - - 0 1', 'From d4 the queen reaches 27 squares: rook lines plus bishop lines.', dots_of='d4'),
        page('8/8/1n6/8/3Q4/8/5b2/8 w - - 0 1', 'She attacks two black pieces at once here (b6 and f2): a double attack, the queen\'s favourite weapon.', dots_of='d4')]),
     tapset('8/8/1n6/8/3Q4/8/5b2/8 w - - 0 1', 'Tap every black piece the queen attacks.', [x for x in attacks_of('8/8/1n6/8/3Q4/8/5b2/8 w - - 0 1', 'd4') if x in ('b6', 'f2')], 'The knight on b6 and the bishop on f2. One position, two targets: that is a double attack.'),
     reach('8/8/8/8/8/8/8/3Q4 w - - 0 1', 'd1', 'h6', 'Bring the queen from d1 to h6 in as few moves as you can.')],
    ['Our own text'])

KN = '8/3p4/8/8/8/8/8/6N1 w - - 0 1'
lesson('pieces', 'knight', 'The knight', 'An L-shape: two squares one way, one square to the side. It jumps.',
    ['The knight moves two squares straight and then one to the side, an L. It is the only piece that jumps over others.',
     'Every knight move changes the colour of its square. That is why a knight can fork pieces a bishop never could.',
     'A knight on the edge reaches only 4 squares, in the corner only 2: "a knight on the rim is dim". In the centre it reaches 8. Worth about 3 pawns.'],
    [show('What the knight does', [
        page('8/8/8/8/4N3/8/8/8 w - - 0 1', 'From e4 the knight reaches 8 squares. Notice: all of them are dark, and e4 is light.', dots_of='e4'),
        page('8/8/8/8/8/8/8/N7 w - - 0 1', 'From the corner a1, only 2 squares. Knights belong near the centre.', dots_of='a1'),
        page('4k3/3q4/8/8/4N3/8/8/4K3 w - - 0 1', 'The famous knight fork: Nf6+ attacks the king on e8 and the queen on d7. He must save the king; the queen falls.', arrows=['e4f6'], hl=['e8', 'd7']),
        page('8/8/8/n2B4/8/8/8/8 w - - 0 1', 'Knight against bishop: on the rim, the knight on a5 has no safe square. The bishop on d5 covers all four: b3, c4, c6 and b7.', dots_of='a5')]),
     tapset('8/8/8/8/4N3/8/8/8 w - - 0 1', 'Tap every square the knight on e4 can jump to.', attacks_of('8/8/8/8/4N3/8/8/8 w - - 0 1', 'e4'), 'c3, c5, d2, d6, f2, f6, g3, g5: eight squares, all dark.'),
     reach('8/8/8/8/8/8/8/6N1 w - - 0 1', 'g1', 'g8', 'Jump the knight from g1 to g8 in as few moves as you can.'),
     reach('8/8/2p1p3/8/8/8/8/6N1 w - - 0 1', 'g1', 'e5', 'Now reach e5, without ever landing on a square a black pawn attacks: b5, d5 and f5 are forbidden.', avoid=['b5', 'd5', 'f5'])],
    ['Our own text', 'Waitzkin, Attacking Chess (1995): the fork'])

KG = '4k3/8/8/r7/4K3/8/8/8 w - - 0 1'
lesson('pieces', 'king', 'The king', 'One square in any direction, never into check. In the endgame, a fighter.',
    ['The king moves one square in any direction. It may never move onto a square the enemy attacks.',
     'Castling is the one move with two pieces: the king goes two squares toward a rook, and the rook jumps over to the other side of it. Not allowed out of check, through check, or after the king or that rook has moved.',
     'In the opening the king hides. In the endgame, with the queens gone, it becomes a strong piece: bring it to the centre.'],
    [show('What the king does', [
        page('8/8/8/8/4K3/8/8/8 w - - 0 1', 'From e4 the king reaches 8 squares, one step each way.', dots_of='e4'),
        page(KG, 'The black rook on a5 controls the whole 5th rank. The white king may not step onto d5, e5 or f5.', hl=['d5', 'e5', 'f5'], dots_of=None),
        page('r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1', 'Castling: kingside the king goes e1 to g1 and the rook h1 to f1. Queenside the king goes to c1 and the rook to d1.', arrows=['e1g1', 'h1f1'])]),
     tapset(KG, 'White to move. Tap every square the white king can move to.', legal_to(KG, 'e4'), 'Only the 3rd and 4th ranks: d3, e3, f3, d4, f4. The rook on a5 guards the whole 5th rank.'),
     quiz('r3k2r/8/8/8/2b5/8/8/R3K2R w KQkq - 0 1', 'White to move. Can White castle kingside (O-O)?', ['Yes', 'No: the king would cross an attacked square'], 1, 'The bishop on c4 attacks f1. The king may not pass through check, so O-O is illegal here. Queenside (O-O-O) is still allowed.')],
    ['FIDE Laws of Chess (castling)', 'Our own text'])
assert chess.Move.from_uci('e1g1') not in chess.Board('r3k2r/8/8/8/2b5/8/8/R3K2R w KQkq - 0 1').legal_moves

EP = 'rnbqkbnr/ppp1pppp/8/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 3'
assert chess.Move.from_uci('e5d6') in chess.Board(EP).legal_moves
lesson('pieces', 'pawn', 'The pawn', 'Forward to move, diagonal to capture, and a queen at the end.',
    ['A pawn moves one square forward, or two from its starting square. It cannot go back. It captures one square diagonally forward, never straight ahead.',
     'En passant: if a pawn moves two squares and lands right next to your pawn, you may take it as if it had moved only one, but only on the very next move.',
     'A pawn that reaches the last rank becomes a queen (or a rook, bishop or knight). That is why pawns near the end matter so much.'],
    [show('What the pawn does', [
        page('8/8/8/8/8/8/4P3/8 w - - 0 1', 'From its starting square e2 the pawn may go to e3 or e4.', hl=['e3', 'e4']),
        page('8/8/8/3n1b2/4P3/8/8/8 w - - 0 1', 'It captures diagonally: the pawn on e4 attacks d5 and f5, so the knight and the bishop are both attacked.', dots_of='e4'),
        page(EP, 'Black just played d7-d5, landing next to your e5 pawn. En passant: exd6 takes it, landing on d6.', arrows=['e5d6']),
        page('8/4P3/8/8/8/8/8/8 w - - 0 1', 'One step more and the pawn becomes a queen.', arrows=['e7e8'])]),
     tapset('8/8/8/3n1b2/4P3/8/8/8 w - - 0 1', 'Tap the squares the pawn on e4 attacks.', ['d5', 'f5'], 'd5 and f5: diagonally forward. The square in front, e5, is where it moves, not where it captures.'),
     quiz(EP, 'White to move. Black just played d7-d5. Can White take the pawn?', ['Yes: exd6 en passant', 'No: pawns only capture pieces that stand diagonally in front'], 0, 'The d-pawn moved two squares and landed next to your e5 pawn, so exd6 en passant is legal, on this move only.')],
    ['FIDE Laws of Chess (en passant, promotion)', 'Our own text'])

QV = '6k1/r7/1n6/8/3Q2b1/8/8/6K1 w - - 0 1'
def undefended_attacked(fen, sq):
    bd = chess.Board(fen); s = chess.parse_square(sq); out = []
    for x in bd.attacks(s):
        p = bd.piece_at(x)
        if p and p.color != bd.piece_at(s).color and p.piece_type != chess.KING and not bd.attackers(p.color, x): out.append(chess.square_name(x))
    return sorted(out)
lesson('pieces', 'values', 'What the pieces are worth', 'Pawn 1, knight 3, bishop 3, rook 5, queen 9: count before you trade.',
    ['The usual values: pawn 1, knight 3, bishop 3, rook 5, queen 9. The king is beyond value: lose it and the game is over.',
     'Before every capture, count: what do I take, what can he take back? Giving a knight (3) for a rook (5) wins 2 points; giving a bishop for a pawn loses 2.',
     'A piece that is attacked and not defended is "hanging". Spot them on both sides, every move.'],
    [quiz('6k1/8/4n3/2r5/8/3N4/8/6K1 w - - 0 1', 'Your knight can take a rook, but then his knight takes your knight. Is the trade good for you?', ['Yes: you win 2 points (5 for 3)', 'No: you lose 2 points', 'It is even'], 0, 'You take a rook (5) and lose a knight (3): you are 2 points up. That is called winning the exchange.'),
     tapset(QV, 'Tap every black piece the queen attacks that has no defender.', undefended_attacked(QV, 'd4'), 'Attacked and undefended means free to take. Count the defenders of each target before you grab it.'),
     quiz(None, 'You can give your bishop for three pawns. In points, the trade is:', ['About even (3 for 3)', 'A big win', 'A big loss'], 0, 'Bishop 3, three pawns 3: about even. Then the position decides: three connected passed pawns in an endgame can be stronger than the bishop.')],
    ['Our own text'])

TW = '8/8/8/8/8/8/1B6/R7 w - - 0 1'
QN = '5rk1/5ppp/8/6N1/8/8/8/6KQ w - - 0 1'
_b = chess.Board(QN); assert _b.is_valid(); _b.push_san('Qxh7'); assert _b.is_checkmate()
both = sorted(set(attacks_of(TW, 'a1')) & set(attacks_of(TW, 'b2')))
lesson('pieces', 'teamwork', 'Teamwork: pieces that help each other', 'Two pieces on one line form a battery; pieces guarding each other cannot be taken for free.',
    ['Pieces are strongest together. A queen behind a bishop on one diagonal (a battery) hits the target twice. Two rooks on one file (doubled rooks) push through an open file.',
     'Knight and queen work well together because they move so differently: the knight covers the squares the queen cannot reach.',
     'And pieces that defend each other are safe: a lone piece is a target.'],
    [show('Pieces together', [
        page('6k1/5ppp/8/8/8/3B4/2Q5/6K1 w - - 0 1', 'A battery: queen c2 behind bishop d3, both aiming at h7. Here h7 is defended, but with one more attacker it would fall.', arrows=['c2h7']),
        page('6k1/5ppp/8/8/8/8/4R3/4R1K1 w - - 0 1', 'Doubled rooks: both on the open e-file, one behind the other. They back each other up and push into the enemy camp.', hl=[f'e{i}' for i in range(1, 9)]),
        page(QN, 'Knight and queen: the knight on g5 guards h7. Qxh7 is mate: the queen is protected, and the king\'s own rook and pawns take its escape squares.', arrows=['h1h7'], dots_of='g5')]),
     tapset(TW, 'Tap every square that both the rook on a1 and the bishop on b2 attack.', both, 'Where their lines cross. Squares two pieces control together are the ones you can safely land on or attack.' if both else 'They share no square here: a rook and a bishop rarely overlap, which is why they complement each other.')],
    ['Our own text'])

M1 = '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1'
STL = '7k/5Q2/6K1/8/8/8/8/8 b - - 0 1'
assert chess.Board(STL).is_stalemate()
MT = '6Rk/6pp/8/8/8/8/8/6K1 b - - 0 1'
assert not chess.Board(MT).is_checkmate()
MT2 = 'R5k1/5ppp/8/8/8/8/8/6K1 b - - 0 1'
assert chess.Board(MT2).is_checkmate()
lesson('pieces', 'check-mate', 'Check, checkmate and stalemate', 'Check: the king is attacked. Mate: and it cannot escape. Stalemate: no move at all, and a draw.',
    ['Check means the king is attacked. You must get out at once: move the king, block the line, or take the attacker.',
     'Checkmate is check with no way out. The game ends.',
     'Stalemate is when the side to move has no legal move but is not in check. It is a draw, even if you have a queen more. Always leave his king a move until you mate.'],
    [quiz(MT2, 'Black to move. Is this checkmate?', ['Yes: checkmate', 'No: just check', 'Stalemate'], 0, 'The rook checks along the 8th rank and the king\'s own pawns block f7, g7 and h7. No escape, no block, no capture: mate. This is the back rank mate.'),
     quiz(STL, 'Black to move. What is it?', ['Checkmate', 'Stalemate: a draw', 'Black is fine'], 1, 'The black king is not in check, but every square around it is covered (g8 by the queen, g7 and h7 by queen and king). No legal move and no check: stalemate.'),
     quiz(MT, 'Black to move. Is this checkmate?', ['Yes', 'No: the king can take the rook'], 1, 'The rook on g8 gives check but nobody defends it, so Kxg8 escapes.')] + puzzles(['mateIn1'], [600, 800], n=2),
    ['FIDE Laws of Chess', 'Lichess puzzle database (CC0)'])

# ---- Unit: opening principles ----
lesson('principles', 'centre', 'Fight for the centre', 'Put pawns and pieces where they control d4, e4, d5 and e5.',
    ['The first principle: control the centre. A piece in the centre reaches more squares and can switch sides fast.',
     'Your first move is usually a centre pawn: 1.e4 or 1.d4. It controls centre squares and opens lines for the bishop and the queen.',
     'Side pawn moves like a4 or h4 do nothing for the centre and cost a whole move.'],
    [show('The centre', [
        page('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', '1.e4: the pawn claims d5 and f5, and opens the diagonals for the queen and the f1 bishop.', dots_of='e4'),
        page('rnbqkbnr/pppp1ppp/8/4p3/3PP3/8/PPP2PPP/RNBQKBNR b KQkq - 0 2', 'Two pawns side by side on e4 and d4: the ideal centre. Black must hit back at once.', hl=['d4', 'e4'])]),
     quiz('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 'Which first move follows the principle best?', ['1.e4', '1.a4', '1.h3'], 0, '1.e4 controls two centre-side squares and frees two pieces. 1.a4 and 1.h3 ignore the centre.'),
     line(['e4', 'e5', 'Nf3', 'Nc6', 'd4', 'exd4', 'Nxd4'], 'w', 'The Scotch: White strikes in the centre with d4 at once.')],
    ['Our own text', 'Lichess masters explorer'])
lesson('principles', 'develop', 'Develop your pieces', 'Knights and bishops out, each one once, before anything else.',
    ['Development means bringing pieces off the back rank. Knights usually first (they have short reach), then bishops.',
     'Move each piece once in the opening and do not move the same piece twice without a reason. Every move should bring a new piece into play.',
     'Count the developed pieces on both sides. The side that is ahead in development may open the position and attack.'],
    [quiz('rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', 'Which move develops a piece toward the centre?', ['2.Nf3', '2.h3', '2.Ke2'], 0, 'Nf3 develops a knight and attacks the e5 pawn. h3 develops nothing; Ke2 blocks your own bishop and endangers the king.'),
     line(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd4'], 'w', 'The Italian Game: knight, bishop, then c3 and d4 for the centre.')],
    ['Our own text', 'Lichess masters explorer'])
lesson('principles', 'purpose', 'Develop towards the centre, with a purpose', 'Every piece goes to its best square, aimed at the centre or at a target.',
    ['Developing is not just moving pieces off the back rank: each piece should go where it does the most. Knights towards the centre (f3, c3, f6, c6), bishops on open diagonals.',
     'A knight on the rim is dim: on a3 or h3 it reaches only four squares instead of eight in the centre.',
     'Best of all, develop with a threat: the move that brings out a piece and attacks something wins time, because he has to answer it.'],
    [quiz('rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', 'Which knight move follows the principle?', ['2.Nf3', '2.Na3', '2.Nh3'], 0, 'Nf3 goes towards the centre and attacks e5 at the same time. Na3 and Nh3 put the knight on the edge, where it controls less and attacks nothing.'),
     line(['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'], 'w', 'Developing with threats: Nf3 attacks e5, then Bb5 attacks the knight that defends it.')],
    ['Our own text', 'Reuben Fine, The Ideas Behind the Chess Openings (general principles)'])
lesson('principles', 'once', 'Move each piece once before moving one twice', 'Every move in the opening should bring a new piece into play.',
    ['Each time you move a piece that is already out, another piece stays at home. Before about move 10, move a developed piece again only for a concrete reason: to escape an attack, to win material, or to answer a threat.',
     'Count it: if he has four pieces out and you have two, he is two moves ahead, and the side ahead in development is the one who can open the game and attack.'],
    [quiz('r1bqkb1r/pppp1ppp/2n2n2/4p3/4P3/2N2N2/PPPP1PPP/R1BQKB1R w KQkq - 4 4', 'Four knights are out. Which move follows the principle?', ['4.Bb5', '4.Nd5', '4.Ng5'], 0, 'Bb5 brings a new piece out and puts pressure on the c6 knight, the defender of e5. Nd5 and Ng5 move a knight a second time while the bishops are still at home.')],
    ['Our own text', 'chess.com, Daniel Rensch, The Principles of the Opening (rule 4)'])
lesson('principles', 'pawns', 'Only the pawn moves you need', 'One or two centre pawns, then pieces. A pawn move is not development.',
    ['Pawn moves free your pieces and fight for the centre, but they do not bring a piece into play. In most openings one or two pawn moves are enough before the pieces come out.',
     'Pawns cannot move back: every pawn move leaves squares behind it that no pawn can ever guard again. Moves like a3 or h3 in the first moves cost time and can weaken your camp.'],
    [quiz('r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3', 'Which move follows the principle?', ['3.Bc4', '3.a3', '3.h3'], 0, 'Bc4 develops a piece on its best diagonal. a3 and h3 are pawn moves that bring nothing into play.')],
    ['Our own text', 'Reuben Fine, The Ideas Behind the Chess Openings (one or two pawn moves)'])
lesson('principles', 'queen-early', 'Do not bring the queen out too early', 'An early queen gets chased, and every chase move develops his pieces.',
    ['The queen is your most valuable piece. If she comes out early, he attacks her with knights and pawns, developing with every move, while you waste moves running.',
     'In this line you are Black. White tries the early queen attack; defend calmly and develop with tempo.'],
    [line(['e4', 'e5', 'Qh5', 'Nc6', 'Bc4', 'g6', 'Qf3', 'Nf6', 'Ne2', 'Bg7'], 'b', 'Against 2.Qh5: Nc6 guards e5, g6 chases the queen, Nf6 develops and blocks. Black is ahead in development.'),
     quiz('rnbqkbnr/pppp1ppp/8/4p2Q/4P3/8/PPPP1PPP/RNB1KBNR b KQkq - 1 2', 'White played 2.Qh5. Why is it not a good move?', ['The queen can be chased while Black develops', 'It is illegal', 'It wins a pawn by force'], 0, 'It threatens e5 and f7, but Nc6 and g6 (or Nf6) parry it with tempo. Each chase move develops a black piece.')],
    ['Our own text', 'Lichess masters explorer'])
lesson('principles', 'castle', 'Castle early: king safety', 'Get the king out of the centre before the centre opens.',
    ['In the centre the king stands on the files that open first. Castle early, usually within the first ten moves.',
     'After castling, the rook joins the game and the king hides behind pawns. Do not push those pawns without a reason.'],
    [line(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'O-O', 'Nf6', 'd3', 'O-O'], 'w', 'Develop the kingside pieces, then castle. Black does the same.'),
     quiz('r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', 'White to move. Which move follows the principles?', ['O-O', 'Ke2', 'Rg1'], 0, 'Knight and bishop are out, the way is clear: castle. Ke2 and Rg1 move the king and rook the wrong way.')],
    ['Our own text'])
lesson('principles', 'rooks', 'Connect the rooks, then bring them to open files', 'The opening is over when the back rank is clear and the rooks see each other.',
    ['After castling, finish developing the minor pieces and move the queen one square up (for example Qe2 or Qc2). Then nothing stands between the rooks: they are connected and defend each other.',
     'Connected rooks can go to the open or half-open files (no pawns, or only enemy pawns), where they press on the enemy position.'],
    [quiz('r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2PP1N2/PP3PPP/RNBQ1RK1 w - - 0 7', 'Both sides castled. Which move works towards connecting the rooks?', ['7.Nbd2', '7.a4', '7.h3'], 0, 'Nbd2 develops the last knight and clears b1. Next come the c1 bishop and a modest queen move, and the rooks are connected. a4 and h3 leave the back rank as it is.')],
    ['Our own text', 'chess.com, Daniel Rensch, The Principles of the Opening (rule 8)'])
lesson('principles', 'plans', 'Make a plan, not just moves', 'Your pawns show where to play: attack on the side where they gain space.',
    ['Once the pieces are out, ask: what is the plan? The pawn structure answers it. Play on the side of the board where your pawns point and give you more space.',
     'In the French Advance, White\'s pawn on e5 gains space on the kingside, so White usually attacks there; Black\'s pawn chain points to the queenside, so Black plays ...c5, ...Qb6 and ...Nc6 there.'],
    [quiz('rnbqkbnr/pp3ppp/4p3/2ppP3/3P4/8/PPP2PPP/RNBQKBNR w KQkq - 0 4', 'White\'s pawn on e5 points to the kingside. Where does White usually play for an attack?', ['On the kingside', 'On the queenside', 'Nowhere: just wait'], 0, 'Attack in the direction of your pawns: the e5 pawn gives White space on the kingside, so pieces and pawns go there. Black hits back on the queenside, where his pawns point.')],
    ['Our own text', 'chess.com, Daniel Rensch, The Principles of the Opening (rules 9 and 10)'])
lesson('principles', 'threats', 'Respect his threats; attack only when ready', 'Before every move, ask what his last move threatens. Attack when your pieces are out.',
    ['Principles never switch off tactics. Before you move, ask: what does his last move attack? What does it threaten next move?',
     'Do not start an attack with one or two pieces: wait until enough pieces can join, or the attack runs out and leaves holes behind.'],
    [quiz('r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3', 'White played 3.Qh5 with the bishop on c4. What do you play?', ['3...g6', '3...Nf6', '3...Bc5'], 0, 'Queen and bishop both hit f7: Qxf7 would be mate. g6 stops it and attacks the queen. 3...Nf6?? and 3...Bc5?? develop, but allow Qxf7 checkmate. Principles first, but threats before principles.')],
    ['Our own text', '365Chess, 10 Chess Opening Principles (respect the threats, attack only when ready)'])
lesson('principles', 'king-room', 'Remy\'s 11th: make room for your king', 'First clear the way to castle; later, give the castled king a little air, at the right time.',
    ['Make room for your king, in two steps. Early: clear the squares between king and rook (develop the knight and bishop on that side) so you can castle.',
     'Later, once castled and developed: give the king an escape square, often with h3 (h6 for Black), so a check on the back rank cannot be mate. It is called luft, German for air.',
     'Timing is the skill. Too early, h3 is a wasted pawn move and can weaken the king. At the right moment, it does two jobs: it asks a pinning bishop on g4 and makes room for the king.'],
    [quiz('r2q1rk1/ppp2ppp/2np1n2/2b1p3/2B1P1b1/2PP1N2/PP1N1PPP/R1BQ1RK1 w - - 4 8', 'Everyone is castled and Black pinned the knight with ...Bg4. Which move makes room for the king and asks the bishop?', ['8.h3', '8.Kh1', '8.g3'], 0, 'h3 asks the bishop to decide and gives the king the h2 square. Kh1 moves the king without making room, and g3 weakens the light squares around the king while the knight is pinned.')],
    ['Our own text', 'Remy Hamel (his own 11th principle)'])
lesson('principles', 'golden-rules', 'The 11 opening principles together', 'All eleven in one checklist, then puzzles where someone broke them.',
    ['The 11 opening principles: 1. Fight for the centre. 2. Develop the knights and bishops. 3. Develop towards the centre, with a purpose and with threats. 4. Move each piece once before moving one twice. 5. Only the pawn moves you need. 6. Do not bring the queen out early. 7. Castle early. 8. Connect the rooks, then bring them to open files. 9. Make a plan: play where your pawns point. 10. Respect his threats and attack only when ready. 11. Make room for your king, at the right time (Remy\'s own).',
     'Break a rule only for a concrete reason: winning material, or punishing his mistake. The puzzles below are opening positions where someone broke the rules.'],
    puzzles(['opening'], [600, 800, 1000], n=3),
    ['Our own text', 'Lichess puzzle database (CC0)'])

# ---- Unit: strategy ----
def outposts(fen, color=chess.WHITE):
    bd = chess.Board(fen); out = []
    for s in chess.SQUARES:
        r = chess.square_rank(s); f = chess.square_file(s)
        if not (3 <= r <= 5) or bd.piece_at(s): continue
        enemy = [x for x in bd.pieces(chess.PAWN, not color) if abs(chess.square_file(x) - f) == 1 and chess.square_rank(x) > r]
        if enemy: continue
        if any(chess.square_name(x) for x in bd.attackers(color, s) if bd.piece_type_at(x) == chess.PAWN): out.append(chess.square_name(s))
    return sorted(out)
OP = 'r4rk1/pp3ppp/2p1b3/3p4/3P4/2P1PN2/PP3PPP/R4RK1 w - - 0 1'
OP2 = '6k1/pp4pp/3p4/2pP4/2P5/8/PP3PPP/6K1 w - - 0 1'
assert outposts(OP2), outposts(OP2)
lesson('strategy', 'pawn-structure', 'Pawn structure: isolated, doubled, passed', 'Pawns cannot go back, so every pawn move changes the position for good.',
    ['An isolated pawn has no friendly pawn on the files next to it: no pawn can defend it, and the square in front of it is a home for enemy pieces.',
     'Doubled pawns stand one behind the other on a file. They are clumsy and often weak.',
     'A passed pawn has no enemy pawn in front of it or on the files next to it. Nothing but pieces can stop it: "passed pawns must be pushed".'],
    [show('Pawn shapes', [
        page('6k1/pp3ppp/8/3p4/8/8/PP3PPP/6K1 w - - 0 1', 'Black\'s d5 pawn is isolated: no black pawn on the c- or e-file can ever defend it. d4, in front of it, is a great square for a white piece.', hl=['d5', 'd4']),
        page('6k1/pp4pp/8/8/8/2P5/P1P2PPP/6K1 w - - 0 1', 'White\'s c-pawns are doubled (c2 and c3). They cannot defend each other.', hl=['c2', 'c3']),
        page('6k1/6pp/8/P7/8/8/6PP/6K1 w - - 0 1', 'White\'s a5 pawn is passed: no black pawn on the a- or b-file can stop it, and the black king is far away.', hl=['a5', 'a6', 'a7', 'a8'])]),
     quiz('6k1/6pp/8/P7/8/8/6PP/6K1 w - - 0 1', 'Which white pawn is a passed pawn?', ['a5', 'g2', 'h2'], 0, 'a5: nothing on the a- or b-file can block or take it. The g2 and h2 pawns face the black g7 and h7 pawns.')],
    ['Our own text', 'Capablanca, Chess Fundamentals (1921), public domain'])
lesson('strategy', 'good-bad-bishop', 'Good and bad bishops', 'Pawns on the colour of your bishop make it bad; on the other colour, good.',
    ['A bishop is "bad" when your own pawns stand on its colour and block it. It is "good" when your pawns are on the other colour and its diagonals are open.',
     'Plan: put your pawns on the opposite colour to your remaining bishop, and his pawns on the colour of yours so it can attack them.'],
    [show('Good and bad', [
        page('2b3k1/5ppp/4p3/3pP3/3P4/3B4/5PPP/6K1 w - - 0 1', 'White\'s bishop on d3 is good: White\'s centre pawns stand on dark squares (d4, e5), so its light diagonals are open toward h7. Black\'s bishop on c8 is bad: its own pawns on d5 and e6 stand on light squares and block it.', hl=['d3', 'c8', 'd5', 'e6'])]),
     quiz(None, 'Your remaining bishop is dark-squared. Where should your centre pawns stand?', ['On light squares', 'On dark squares'], 0, 'Pawns on light squares leave the dark diagonals open for your bishop, and they cover the light squares the bishop cannot.')],
    ['Our own text'])
lesson('strategy', 'outposts', 'Outposts for knights', 'A square no enemy pawn can attack, defended by your pawn: a knight there is a monster.',
    ['An outpost is a square in his half that no enemy pawn can ever attack, protected by one of your pawns. A knight on an outpost cannot be chased away.',
     'Look for holes: squares his pawns have left behind. Then route a knight there, even if it takes three moves.'],
    [show('Outposts', [
        page(OP2, 'The highlighted squares are outposts for White: a white pawn protects them, and no black pawn can ever attack them (Black has no f-pawn, and the d6 pawn cannot go backward). A white knight on e6 would be a monster.', hl=outposts(OP2))]),
     tapset(OP2, 'Tap every outpost for White in Black\'s half: a square on the 4th to 6th rank no black pawn can attack, defended by a white pawn.', outposts(OP2), 'These squares are protected by your pawns and safe from his pawns forever: perfect homes for a knight.')],
    ['Our own text'])
lesson('strategy', 'open-files', 'Rooks: open files and the 7th rank', 'Put rooks on open files; a rook on the 7th rank eats pawns and traps the king.',
    ['Rooks need open files (no pawns) or half-open files (only enemy pawns). Put them there early.',
     'A rook that reaches the 7th rank attacks the pawns that have not moved and boxes in the king. Two rooks there are called "pigs": they eat everything. Waitzkin gives this a whole chapter.'],
    [show('Rooks at work', [
        page('6k1/1R3ppp/p7/8/8/8/5PPP/6K1 w - - 0 1', 'The rook on the 7th rank attacks f7, can go behind the a-pawn at any time, and keeps the king on the back rank.', dots_of='b7'),
        page('6k1/RR3ppp/8/8/8/8/5PPP/6K1 w - - 0 1', 'Two rooks on the 7th: the pigs. Rxf7 and Rxg7 are coming, with mate threats.', hl=['a7', 'b7'])]),
     quiz('r5k1/5ppp/8/8/2p5/8/5PPP/R5K1 w - - 0 1', 'Which rook move follows the plan?', ['Rd1, taking the open d-file', 'Rb1', 'Stay on a1 and wait'], 0, 'The d-file has no pawns: from d1 the rook goes to d7 next move, onto the 7th rank.')],
    ['Our own text', 'Waitzkin, Attacking Chess (1995): The Seventh Rank and the Pig'])
lesson('strategy', 'worst-piece', 'Improve your worst piece', 'No tactic? Find your worst piece and give it a job.',
    ['When nothing is happening, ask: which of my pieces does the least? Then find it a better square. Often a knight on the rim or a bishop behind its pawns.',
     'This simple question beats aimless moves. Strong players make these small improvements until a tactic appears.'],
    [quiz('r4rk1/pp3ppp/2p5/4p3/4P3/2N5/PPP2PPP/R1B2RK1 w - - 0 1', 'Which white piece is doing the least?', ['The bishop on c1', 'The knight on c3', 'The rook on f1'], 0, 'The bishop on c1 has not moved and blocks the a1 rook. Be3 or Bg5 brings it into play and connects the rooks.')],
    ['Our own text', 'Silman, How to Reassess Your Chess (the idea of improving pieces)'])
lesson('strategy', 'prophylaxis', 'Prophylaxis: what does he want?', 'Find his plan and stop it before it starts.',
    ['Prophylaxis means preventing his idea, not only answering threats. Ask every few moves: if it were his move, what would he like to do?',
     'Petrosian, the master of this, often made a quiet move that took away the one square his opponent needed. The puzzles below reward the defensive, quiet move.'],
    puzzles(['quietMove'], [800, 1000, 1200], n=3),
    ['Our own text', 'Lichess puzzle database (CC0)', 'Nimzowitsch, My System (1925): prophylaxis'])
lesson('strategy', 'trades', 'When to trade', 'Ahead: trade pieces, not pawns. Behind: keep pieces on. Trade his best piece, keep yours.',
    ['If you are ahead in material, trade pieces: the fewer pieces left, the bigger your extra material counts. Keep your pawns, they will win the endgame.',
     'If you are behind, avoid trades and look for complications.',
     'Trade his best piece and his defenders; keep your good pieces.'],
    [quiz(None, 'You are a knight up. What should you trade?', ['Pieces, not pawns', 'Pawns, not pieces', 'Nothing at all'], 0, 'With fewer pieces, your extra knight matters more. Keep pawns: they become queens in the endgame.'),
     quiz(None, 'You are two pawns down in a sharp middlegame. What do you do?', ['Keep pieces on and create threats', 'Trade queens at once', 'Offer a draw immediately'], 0, 'An endgame two pawns down is usually lost. Keep pieces on and play for an attack or complications.')],
    ['Our own text'])
lesson('strategy', 'making-plan', 'Making a plan', 'Read the position: pawns, pieces, king safety, then pick one target.',
    ['A plan starts with a look at the differences: who has the better pawns, the better pieces, the safer king, more space? Then pick one target: a weak pawn, a hole, the king.',
     'A simple plan you follow beats a brilliant plan you keep changing. Write one line in Review before the game ("solid e5, castle fast"); afterwards check it.'],
    [quiz('r4rk1/pp3ppp/2p5/3p4/3P4/4P3/PP3PPP/R4RK1 w - - 0 1', 'Pawn structure only: what is a good plan for White?', ['Minority attack: b4-b5 against Black\'s c6 pawn', 'Push the kingside pawns at once', 'Do nothing'], 0, 'This is the classic Carlsbad structure. White uses two queenside pawns against three to create a weak black pawn on c6 or d5.')],
    ['Our own text'])

# ---- Unit: attack ----
lesson('attack', 'more-attackers', 'Bring more attackers than defenders', 'Count: attackers near his king against defenders. Add one more before you strike.',
    ['An attack works when you have more pieces near his king than he has defending it. Bring them first; the sacrifice comes last.',
     'Open lines toward the king: files for rooks, diagonals for bishops. The puzzles show kingside attacks finished off.'],
    puzzles(['kingsideAttack'], [800, 1000, 1200], n=3), ['Lichess puzzle database (CC0)', 'Our own text'])
lesson('attack', 'quiet-moves', 'Quiet moves in attack', 'Sometimes the winning move is not a check or a capture.',
    ['In an attack we look at checks and captures first. But sometimes the killer is a quiet move: it takes away an escape square or adds an attacker, and the defence cannot cope. Waitzkin gives this a chapter of its own.',
     'Each puzzle below has a quiet move in the solution.'],
    puzzles(['quietMove', 'middlegame'], [800, 1000, 1200, 1400, 1600], n=3, max_len=8, every=True), ['Lichess puzzle database (CC0)', 'Waitzkin, Attacking Chess (1995): Quiet Moves in Attack'])
lesson('attack', 'sac-for-mate', 'Sacrifice for mate', 'Give material if it forces mate: count only the checks.',
    ['A sacrifice gives up material to rip open the king. Before you play it, follow every check and capture to the end. If it ends in mate, the material does not matter.',
     'The puzzles are mates in two that start with a sacrifice.'],
    puzzles(['sacrifice', 'mateIn2'], [800, 1000, 1200], n=3, every=True), ['Lichess puzzle database (CC0)', 'Waitzkin, Attacking Chess (1995): Sac for Mate'])
lesson('attack', 'double-check', 'Double check and the exposed king', 'Two checks at once: only the king can move.',
    ['In a double check two pieces give check together. Blocking or capturing one is not enough: the king must move. That makes it the strongest discovered attack.',
     'An exposed king (pawns gone, no defenders) loses to repeated checks. The puzzles use both ideas.'],
    puzzles(['doubleCheck'], [800, 1000, 1200], n=2) + puzzles(['exposedKing'], [1000], n=1), ['Lichess puzzle database (CC0)'])
lesson('attack', 'clearance', 'Clearance, interference and x-ray', 'Move a piece out of the way, cut his lines, or attack through a piece.',
    ['Clearance: your own piece stands where another of yours wants to go; move it with tempo.',
     'Interference: put a piece between his defender and what it defends.',
     'X-ray: a piece attacks through another piece on the same line.'],
    puzzles(['clearance'], [1000, 1200], n=1) + puzzles(['interference'], [1000, 1200], n=1) + puzzles(['xRayAttack'], [1000, 1200], n=1), ['Lichess puzzle database (CC0)'])

# ---- Unit: the mind (ideas from The Art of Learning, our own words) ----
lesson('mind', 'investment-loss', 'Investment in loss', 'Every loss is tuition. Review it before your next game.',
    ['Waitzkin calls it investment in loss: you give up the comfort of winning now to learn something real. Losing is how you find out what you do not know yet.',
     'Practical rule in this app: after a loss, open it in Review before you play again. Find the turning point yourself first, then reveal the coach.'],
    [quiz(None, 'You just lost a game. What helps you most?', ['Review it before the next game', 'Play another game at once to win it back', 'Forget it'], 0, 'Playing on tilt repeats the same mistake. Ten minutes of review turns the loss into a lesson.')],
    ['Waitzkin, The Art of Learning (2007): Losing to Win (idea, our own words)'])
lesson('mind', 'smaller-circles', 'Making smaller circles', 'Learn a few things deeply rather than many things a little.',
    ['Waitzkin\'s idea: take one small thing, like king and pawn against king, and study it until you truly understand it. Depth in small things gives you a feel that carries over to everything.',
     'That is why this Academy starts with single pieces on an empty board, and why the endgame comes early.'],
    [quiz(None, 'Which study plan fits "making smaller circles"?', ['Master the opposition with a few pawn endings', 'Skim twenty openings', 'Only play fast games'], 0, 'A few positions understood completely teach more than many seen once.')],
    ['Waitzkin, The Art of Learning (2007): Making Smaller Circles (idea, our own words)'])
lesson('mind', 'numbers', 'Numbers to leave numbers', 'Learn the rules so well that you stop thinking about them.',
    ['At first you count points and recite principles. With practice they sink in, and you see the right move without counting. Waitzkin calls this numbers to leave numbers.',
     'So the drills in Train repeat: each repetition moves a rule from thinking into feeling.'],
    [quiz(None, 'Why repeat the same drills over days?', ['So the rule becomes intuition', 'To get bored', 'It does not help'], 0, 'Spaced repetition moves knowledge from slow thinking into fast seeing, which is what you need on the clock.')],
    ['Waitzkin, The Art of Learning (2007): the idea of numbers to leave numbers, in our own words'])
lesson('mind', 'downward-spiral', 'After a mistake: stop the spiral', 'One mistake often leads to the next. Reset before your next move.',
    ['After a blunder, most players rush: angry or scared, they make the next mistake. Waitzkin calls this the downward spiral.',
     'Reset: breathe, then look at the position as if you just sat down. What is the best plan now, from here?'],
    [quiz(None, 'You just blundered a pawn. What now?', ['Stop, breathe, and judge the position fresh', 'Attack at once to win it back', 'Resign'], 0, 'A pawn down is often still fine. A rushed second mistake is what loses the game.')],
    ['Waitzkin, The Art of Learning (2007): The Downward Spiral (idea, our own words)'])
lesson('mind', 'trigger', 'Build your trigger', 'A short routine before every game puts you in your best state.',
    ['Waitzkin teaches building a routine (a trigger) linked to being calm and focused: the same few minutes before every game. Over time, the routine alone brings that state.',
     'Example: two minutes of slow breathing, then write your one-line plan in Review, then play.'],
    [quiz(None, 'What is a "trigger" in Waitzkin\'s sense?', ['A short routine that brings your best focus', 'A chess opening', 'A move that sets a trap'], 0, 'A routine practised in calm moments that you can use before a stressful game.')],
    ['Waitzkin, The Art of Learning (2007): Building Your Trigger (idea, our own words)'])

# ---- Unit: classic games (public domain games, our own notes) ----
OPERA = 'e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6 Qb3 Qe7 Nc3 c6 Bg5 b5 Nxb5 cxb5 Bxb5+ Nbd7 O-O-O Rd8 Rxd7 Rxd7 Rd1 Qe6 Bxd7+ Nxd7 Qb8+ Nxb8 Rd8#'.split()
lesson('games', 'opera-game', 'Morphy: the Opera Game (Paris, 1858)', 'Development, open lines, and a queen sacrifice: the opening principles winning by themselves.',
    ['Paul Morphy played this in a box at the Paris opera against two noblemen consulting together. It is the most famous lesson in development ever played.',
     'Watch how every Morphy move brings a new piece or opens a line, while Black\'s pieces stay at home. Use Next to go through it; the key moves have notes.'],
    [replay('The Opera Game', OPERA, {
        0: 'Morphy (White) against the Duke of Brunswick and Count Isouard, playing together.',
        6: 'Pinning the knight looks active, but Black soon has to give up this bishop.',
        8: 'Black gives the bishop pair. White gets the queen out with gain of time.',
        11: 'Bc4 develops with a threat: Qxf7 mate is in the air.',
        13: 'Qb3 attacks f7 and b7 at once: a double attack.',
        17: 'Bg5 pins the f6 knight. Black has only two pieces developed; White has all of his minor pieces out.',
        19: 'A knight sacrifice to open lines toward the black king. Development beats material.',
        23: 'Castling long brings the rook straight onto the open d-file.',
        25: 'Rook takes knight to remove a defender.',
        27: 'The second rook joins: everything White has is now attacking.',
        31: 'Queen sacrifice! Qb8+ forces the knight away from d7...',
        33: '...and Rd8 is mate, with the last two pieces. A perfect model of development and open lines.'})],
    ['Morphy vs Duke of Brunswick and Count Isouard, Paris 1858 (public domain game)', 'Our own notes'])
IMMORTAL = 'e4 e5 f4 exf4 Bc4 Qh4+ Kf1 b5 Bxb5 Nf6 Nf3 Qh6 d3 Nh5 Nh4 Qg5 Nf5 c6 g4 Nf6 Rg1 cxb5 h4 Qg6 h5 Qg5 Qf3 Ng8 Bxf4 Qf6 Nc3 Bc5 Nd5 Qxb2 Bd6 Bxg1 e5 Qxa1+ Ke2 Na6 Nxg7+ Kd8 Qf6+ Nxf6 Be7#'.split()
lesson('games', 'immortal', 'Anderssen: the Immortal Game (London, 1851)', 'Give everything, keep the attack: mate with three minor pieces.',
    ['Adolf Anderssen gave up a bishop, both rooks and his queen, and still mated. Modern engines find faster wins, but the idea of the game is eternal: activity beats material when the enemy king is exposed.'],
    [replay('The Immortal Game', IMMORTAL, {
        0: 'Anderssen (White) against Kieseritzky, a casual game in London.',
        3: 'The King\'s Gambit: White offers a pawn for fast development and the open f-file.',
        IMMORTAL.index('Qh4+') + 1: 'Black checks at once; the white king has to walk to f1 and loses the right to castle.',
        IMMORTAL.index('cxb5') + 1: 'Black takes the bishop. Material for Black, development and time for White.',
        IMMORTAL.index('Bd6') + 1: 'White leaves the g1 rook hanging and offers the other rook too. Every white piece points at the black king.',
        IMMORTAL.index('Qxa1+') + 1: 'Both white rooks are gone. White plays on with two knights, a bishop and the queen.',
        IMMORTAL.index('Qf6+') + 1: 'Queen sacrifice: Qf6+ forces Nxf6...',
        len(IMMORTAL): '...and Be7 is mate. Three minor pieces against a whole army.'})],
    ['Anderssen vs Kieseritzky, London 1851 (public domain game)', 'Our own notes'])
CENTURY = 'Nf3 Nf6 c4 g6 Nc3 Bg7 d4 O-O Bf4 d5 Qb3 dxc4 Qxc4 c6 e4 Nbd7 Rd1 Nb6 Qc5 Bg4 Bg5 Na4 Qa3 Nxc3 bxc3 Nxe4 Bxe7 Qb6 Bc4 Nxc3 Bc5 Rfe8+ Kf1 Be6 Bxb6 Bxc4+ Kg1 Ne2+ Kf1 Nxd4+ Kg1 Ne2+ Kf1 Nc3+ Kg1 axb6 Qb4 Ra4 Qxb6 Nxd1 h3 Rxa2 Kh2 Nxf2 Re1 Rxe1 Qd8+ Bf8 Nxe1 Bd5 Nf3 Ne4 Qb8 b5 h4 h5 Ne5 Kg7 Kg1 Bc5+ Kf1 Ng3+ Ke1 Bb4+ Kd1 Bb3+ Kc1 Ne2+ Kb1 Nc3+ Kc1 Rc2#'.split()
lesson('games', 'century', 'Fischer, age 13: the Game of the Century (New York, 1956)', 'The famous queen sacrifice: Black lets the queen go for a crushing attack.',
    ['Bobby Fischer was 13 when he beat Donald Byrne with this game. Fischer is Black: the board is shown from his side.',
     'Watch move 17...Be6!!: Fischer lets his queen be taken, and in return his pieces hunt the white king across the board.'],
    [replay('The Game of the Century', CENTURY, {
        0: 'Donald Byrne (White) against Bobby Fischer (Black). Fischer is 13.',
        22: '11...Na4!: a surprising knight move that starts the fight for e4.',
        26: '13...Nxe4: Black gives the e7 pawn to open the e-file.',
        34: '17...Be6!!: the queen sacrifice. If White takes the queen, Black gets a "windmill" of checks.',
        36: '18...Bxc4+ begins the windmill: discovered checks pick up material.',
        46: '23...axb6: Fischer has rook, two bishops and a knight for the queen, and the White king is still exposed.',
        76: 'The bishops and knight weave a net around the white king.',
        len(CENTURY): 'Rc2 mate. Pieces working together beat the queen.'}, me='b')],
    ['Byrne vs Fischer, New York 1956 (game score: historical record)', 'Our own notes'])

exec(compile(open('tools/academy_more.py').read(), 'tools/academy_more.py', 'exec'))
fill_club()
if _eng[0]: _eng[0].quit()

# Lessons in unit order: the next lesson to start follows the order of the units.
ORDER = [u['id'] for u in UNITS]
L.sort(key=lambda l: ORDER.index(l['unit']))
out = {'version': 3, 'built': TODAY, 'units': UNITS, 'lessons': L}
for l in L: assert l['unit'] in [u['id'] for u in UNITS], l['id']
json.dump(out, open('data/academy.json', 'w'), separators=(',', ':'))
txt = json.dumps(out)
assert chr(0x2014) not in txt and chr(0x2013) not in txt, 'no long dashes'
print(len(L), 'lessons,', sum(len(l['tasks']) for l in L), 'tasks')
