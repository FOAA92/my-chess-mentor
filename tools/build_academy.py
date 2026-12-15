# Builds data/academy.json: the Academy lessons (P4). Text is written for this app; positions are checked here:
# endgame positions and quiz answers against the Lichess tablebase (perfect play), opening lines and puzzle moves
# for legality with python-chess, puzzles picked from the bundled Lichess puzzles (CC0) by theme.
# Run from the repo root: python3 tools/build_academy.py
import json, time, urllib.request, urllib.parse, chess, sys, datetime

TODAY = datetime.date.today().isoformat()
UA = {'User-Agent': 'MyChessMentor-builder/1.0 (github.com/FOAA92/my-chess-mentor)'}

def tb(fen):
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
    if cat in ('draw', 'cursed-win', 'blessed-loss'): return 'draw', d
    win_stm = cat == 'win'
    return ('win' if win_stm == (stm == me) else 'loss'), d

# ---------------- puzzles ----------------
IDX = json.load(open('data/puzzles/index.json')); BANDS = {}
def band(b):
    if b not in BANDS: BANDS[b] = json.load(open(f'data/puzzles/band_{b}.json'))
    return BANDS[b]
def puzzles(themes, bands, n=3, max_len=6):
    ti = [IDX['themes'].index(t) for t in themes]
    cand = [r for b in bands for r in band(b) if any(t in r[4] for t in ti) and len(r[2].split()) <= max_len]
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

# ---------------- the curriculum ----------------
UNITS = [
    {'id': 'mates', 'name': 'Endgame 1: the basic mates', 'why': 'Endgame first, as Capablanca and Waitzkin both taught. With few pieces on the board you see what each piece can really do.'},
    {'id': 'pawns', 'name': 'Endgame 2: king and pawn', 'why': 'Every pawn ending comes down to these few ideas, and so do many endings with more pieces once they are traded.'},
    {'id': 'tactics', 'name': 'Tactics: the motifs', 'why': 'Most games at club level are decided by a short tactic. Naming the pattern is what lets you see it fast.'},
    {'id': 'mating', 'name': 'Checkmate patterns', 'why': 'Many club games end in a direct attack on the king. Know these pictures for both sides: to deliver them, and to see them coming.'},
    {'id': 'rooks', 'name': 'Endgame 3: rook endings', 'why': 'Rook endings are the most common endings. Two positions, the Lucena and the Philidor, decide most of them.'},
    {'id': 'defence', 'name': 'Defence: the blunder check', 'why': 'Removing your own mistakes gains more than learning new things. Defence is half of tactics.'},
    {'id': 'ponziani', 'name': 'Opening: the Ponziani', 'why': 'Your White opening, 1.e4 e5 2.Nf3 Nc6 3.c3. The plan is c3, then d4 for a two-pawn centre.'},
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

out = {'version': 1, 'built': TODAY, 'units': UNITS, 'lessons': L}
for l in L: assert l['unit'] in [u['id'] for u in UNITS], l['id']
json.dump(out, open('data/academy.json', 'w'), separators=(',', ':'))
txt = json.dumps(out)
assert chr(0x2014) not in txt and chr(0x2013) not in txt, 'no long dashes'
print(len(L), 'lessons,', sum(len(l['tasks']) for l in L), 'tasks')
