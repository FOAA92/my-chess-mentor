# Academy lessons added on 2026-12-22, run by tools/build_academy.py (it shares that script's helpers).
# New task type "find": a position, you find the move. The accepted moves come from Stockfish (the engine that ships with
# the app): every move within 0.35 pawns of the best one counts, and the build fails if the move named in the text is not one.
import io, os, chess.engine, chess.pgn

_EV = 'tools/.academy_evals.json'
_ev = json.load(open(_EV)) if os.path.exists(_EV) else {}
_eng = [None]
def top_moves(fen, depth=18, n=5):
    k = f'{fen}|{depth}|{n}'
    if k not in _ev:
        if not _eng[0]: _eng[0] = chess.engine.SimpleEngine.popen_uci(['node', 'vendor/stockfish/stockfish-19-lite-single.js'], timeout=60)
        bd = chess.Board(fen); r = _eng[0].analyse(bd, chess.engine.Limit(depth=depth), multipv=n)
        _ev[k] = [[bd.san(x['pv'][0]), x['pv'][0].uci(), x['score'].pov(bd.turn).score(mate_score=10000)] for x in r]
        json.dump(_ev, open(_EV, 'w'))
    return _ev[k]
def find(fen, q, move, why, hint=None, gap=35, source=None):
    bd = chess.Board(fen); T = top_moves(fen); best = T[0][2]
    ok = [t for t in T if best - t[2] <= gap]
    if move not in [t[0] for t in ok]: raise SystemExit(f'FIND: {move} is not among the best in {fen}: {T}')
    if len(ok) > 3: print('  many answers', move, [t[:1] + t[2:] for t in T], fen)
    t = {'type': 'find', 'fen': fen, 'me': 'w' if bd.turn else 'b', 'q': q, 'ok': [x[1] for x in ok], 'best': move, 'why': why}
    if hint: t['hint'] = hint
    if source: t['source'] = source
    return t
_CL = {g['id']: g for g in json.load(open('data/classics.json'))['games']}
def moment(gid, no, color, san):
    """The position in a classic game just before a move: (fen, 'White vs Black, place year')."""
    g = chess.pgn.read_game(io.StringIO(_CL[gid]['pgn'])); b = g.board()
    for m in g.mainline_moves():
        if b.fullmove_number == no and b.turn == (color == 'w') and b.san(m) == san: return b.fen()
        b.push(m)
    raise SystemExit(f'{gid}: {no} {san} not found')
def game_sans(gid):
    g = chess.pgn.read_game(io.StringIO(_CL[gid]['pgn'])); b = g.board(); out = []
    for m in g.mainline_moves(): out.append(b.san(m)); b.push(m)
    return out
def at(no, color): return (no - 1) * 2 + (1 if color == 'w' else 2)     # half-move number for replay notes
TBS = 'Lichess tablebase'

# ================= more king and pawn endings =================
lesson('pawns', 'far-opposition', 'The distant opposition', 'Kings can hold the opposition from far away: count the squares between them.',
    ['Two kings on the same file with one, three or five squares between them: whoever does not have to move has the opposition. An odd number of squares is what you want when it is his turn.',
     'From far away you can still choose it. Step to the square that leaves an odd number between the kings, and keep that number odd every move until you stand face to face.'],
    [quiz_tb('4k3/8/8/8/8/8/4P3/4K3 w - - 0 1', 'w', 'White to move. What is the result with best play?', PAWN_Q, PAWN_Q[0] if result_for('4k3/8/8/8/8/8/4P3/4K3 w - - 0 1', 'w')[0] == 'win' else PAWN_Q[1], 'The white king gets in front of its pawn. Count the squares between the kings after each king move: that decides it.'),
     play('4k3/8/8/8/8/8/3KP3/8 b - - 0 1', 'w', *(('win', 'promote') if result_for('4k3/8/8/8/8/8/3KP3/8 b - - 0 1', 'w')[0] == 'win' else ('draw', 'hold')), 'Black moves first. King in front of the pawn, keep the opposition, then queen it.')],
    ['Wikipedia, Opposition (chess)', TBS])
lesson('pawns', 'breakthrough', 'The breakthrough', 'Three pawns against three: give two, and the third one runs.',
    ['When all the pawns on one side face each other and the enemy king is far away, count whether a sacrifice makes a passed pawn. The kings do not matter if the pawn queens first.',
     'The classic pattern: your three pawns on the 5th rank against three on the 7th. Push the middle one. Whatever he takes, push the pawn on the other side.'],
    [find('7k/ppp5/8/PPP5/8/8/8/7K w - - 0 1', 'Three against three, and his king is far away. Which pawn goes first?', 'b6', 'The middle one. Both captures open a road for a neighbour.', 'Count what happens after each capture.'),
     find('7k/1pp5/1p6/P1P5/8/8/8/7K w - - 0 2', 'He took with the a-pawn. Which pawn now?', 'c6', 'Now the c-pawn gives itself up: after ...bxc6 the b-file is empty and a6 cannot be stopped.', 'You want the a-pawn to run. Who is in its way?'),
     find('7k/pp6/1p6/P1P5/8/8/8/7K w - - 0 2', 'And if he takes with the c-pawn?', 'a6', 'The mirror image: ...bxa6 and the c-pawn runs.', 'This time the c-pawn should run.'),
     quiz(None, 'Why does the middle pawn go first?', ['Either capture leaves a neighbour free to run', 'It is the strongest pawn', 'It is closest to the king'], 0, 'After b6, taking with the a-pawn frees your c-pawn and taking with the c-pawn frees your a-pawn. One of them always gets through.')],
    ['Our own text', 'Classic breakthrough pattern (public knowledge)', TBS])
lesson('pawns', 'triangle', 'Triangulation: lose a move on purpose', 'Take three moves where he can only take two, and it is his turn in the same position.',
    ['Sometimes the position is won only if it is the other side to move. A king can spend an extra move by walking a small triangle: three steps to come back to the same square.',
     'If his king has only two good squares (here c8 and d8), it cannot copy the triangle. You reach the same position with him to move, and he has to give way.'],
    [quiz_tb('2k5/8/p1P5/P2K4/8/8/8/8 b - - 0 1', 'w', 'Black to move. What is the result with best play?', PAWN_Q, PAWN_Q[0], 'He must give way: after ...Kc7 Kc5 the white king gets to b6 or d6. So White wants exactly this position, with Black to move.'),
     play('2k5/8/p1P5/P2K4/8/8/8/8 w - - 0 1', 'w', 'win', 'promote', 'Now it is your move, and going straight in does not work. Step back to the 4th rank, walk around, and come back to d5 when it is his turn.')],
    ['Our own text', 'Fahrni vs Alapin, 1912 (historical position)', TBS])

# ================= more rook endings =================
lesson('rooks', 'cut-off', 'Cut the king off', 'One rook move can be worth three pawns: build a wall the king cannot cross.',
    ['In rook endings the first question is where the enemy king is. A rook on a file or a rank is a wall. If his king is on the wrong side of it, your pawn walks.',
     'Do it early, before the pawn moves. A king cut off by two files usually loses against a pawn on the 5th rank.'],
    [play('8/7k/8/3KP3/8/8/r7/6R1 w - - 0 1', 'w', 'win', 'promote', 'Your rook on the g-file keeps his king out, two files away from the pawn. Bring the pawn home with your king.'),
     quiz_tb('8/4k3/8/3KP3/8/8/r7/5R2 w - - 0 1', 'w', 'The black king stands in front of the pawn. What is the result with best play?', ['White wins', 'Draw', 'Black wins'], 'Draw', 'With the king in front of the pawn the defence is easy. Compare it with the first position: there the king was cut off.')],
    ['Our own text', 'Capablanca, Chess Fundamentals (1921), public domain', TBS])
lesson('rooks', 'behind-passed', 'Rooks belong behind passed pawns', 'Behind your own pawn to push it, behind his pawn to stop it.',
    ['A rook behind a passed pawn gets stronger with every step the pawn takes: it covers more squares. A rook in front of the pawn gets weaker, because it runs out of room.',
     'That is true for both sides. Defending against a passed pawn, go behind it too. This rule is named after Tarrasch.'],
    [find('6k1/5ppp/8/8/P7/8/5PPP/3R2K1 w - - 0 1', 'Your a-pawn is passed. Where does the rook belong?', 'Ra1', 'Behind the pawn. With every step the pawn takes, the rook gets one more square.') if 'Ra1' in [t[0] for t in top_moves('6k1/5ppp/8/8/P7/8/5PPP/3R2K1 w - - 0 1') if top_moves('6k1/5ppp/8/8/P7/8/5PPP/3R2K1 w - - 0 1')[0][2] - t[2] <= 35] else quiz('6k1/5ppp/8/8/P7/8/5PPP/3R2K1 w - - 0 1', 'Your a-pawn is passed. What is the ideal square for the rook?', ['a1, behind the pawn', 'a8, in front of it', 'd4, beside it'], 0, 'Behind the pawn. With every step the pawn takes, the rook gets one more square.'),
     quiz('8/5pk1/6p1/8/P7/6P1/5PK1/r7 w - - 0 1', 'Black\'s rook stands behind your passed pawn. Why is that good for Black?', ['The pawn cannot move without losing its cover, and the rook stays active', 'It threatens mate', 'It protects the black king'], 0, 'The rook attacks the pawn from behind and keeps all its freedom. Your pieces have to babysit the pawn.')],
    ['Our own text', 'Tarrasch\'s rule (public knowledge)'])
lesson('rooks', 'active-king', 'The active king', 'In a rook ending an active king is worth more than pawns.',
    ['Most players count pawns in the ending. Strong players look at the kings first. A king that walks into the enemy camp supports its passed pawn and makes mate threats together with the rook.',
     'The most famous example: Capablanca against Tartakower, New York 1924. Capablanca lets two pawns go to bring his king to f6.'],
    [find(moment('capa-tartakower', 35, 'w', 'Kg3'), 'Capablanca\'s move against Tartakower. Your rook already rules the 7th rank. What is missing?', 'Kg3', 'The king starts its walk to h4, g5 and f6. Black takes a pawn with check on c3, and it does not matter: king, rook and passed g-pawn are stronger.', 'Which piece is not playing yet?', source='Capablanca vs Tartakower, New York 1924'),
     quiz(None, 'You are in a rook ending, a pawn up, with your king on g1. What is usually the first job?', ['Bring the king towards the centre', 'Push the extra pawn at once', 'Trade rooks at any price'], 0, 'With the queens gone the king is a strong piece. The extra pawn needs its help.')],
    ['Capablanca vs Tartakower, New York 1924 (game score: historical record)', 'Our own text'])
lesson('rooks', 'side-checks', 'Defending from the side', 'When the third rank defence is gone, check from the long side.',
    ['If the enemy king has reached the 6th rank in front of its pawn, checks from behind may not be enough. Put your king on the short side of the pawn (the side with fewer files) and your rook on the long side.',
     'From the far side the rook has room to check along the ranks. It needs at least three files between itself and the pawn.'],
    [play('6k1/4R3/4PK2/8/8/8/8/r7 b - - 0 1', 'b', *(('draw', 'hold') if result_for('6k1/4R3/4PK2/8/8/8/8/r7 b - - 0 1', 'b')[0] == 'draw' else ('draw', 'hold')), 'You are Black: king on the short side, rook on the a-file. Hold for 8 moves with checks from the side.', hold=8)],
    ['Wikipedia, Rook and pawn versus rook endgame (short side defence)', TBS])

# ================= queens and minor pieces =================
lesson('minor', 'queen-pawn', 'Queen against a pawn on the 7th', 'Win a tempo with checks, then step closer with the king. Beware the c- and f-pawns.',
    ['A queen beats a pawn one step from queening, if she can force the king in front of its own pawn. Every time that happens the pawn stops, and your king gets one free move.',
     'Two exceptions: with a c- or f-pawn (and a- or h-pawn) the defender has a stalemate trick, and it is a draw unless your king is already close.'],
    [play('8/8/8/8/8/K7/3pk3/7Q w - - 0 1', 'w', 'win', 'mate', 'Win against the d-pawn. Check until his king stands on d1, then bring your king one step closer. Repeat.') if result_for('8/8/8/8/8/K7/3pk3/7Q w - - 0 1', 'w')[0] == 'win' else play('8/8/8/8/K7/8/3pk3/6Q1 w - - 0 1', 'w', 'win', 'mate', 'Win against the d-pawn.'),
     quiz_tb('K7/8/8/4Q3/8/8/2pk4/8 w - - 0 1', 'w', 'Now it is a c-pawn and your king is far away. What is the result with best play?', ['White wins', 'Draw', 'Black wins'], {'win': 'White wins', 'draw': 'Draw', 'loss': 'Black wins'}[result_for('K7/8/8/4Q3/8/8/2pk4/8 w - - 0 1', 'w')[0]], 'When the queen comes to b3 the king goes to the corner a1: taking on c2 is stalemate. That is why the c- and f-pawns are special.')],
    ['Wikipedia, Queen versus pawn endgame', TBS])
lesson('minor', 'wrong-bishop', 'The wrong bishop', 'Rook pawn plus a bishop that does not control the queening square: a draw.',
    ['King, bishop and pawn against a king is an easy win, with one famous exception. If the pawn is an a- or h-pawn and the bishop cannot control the corner where it queens, the defender goes to the corner and stays.',
     'It is worth half a point many times: as the defender you can give your last piece for the other pawns and run to the right corner. As the attacker, check the colour before you trade.'],
    [play('7k/8/8/6KP/8/8/3B4/8 b - - 0 1', 'b', 'draw', 'hold', 'You are Black. The queening square h8 is dark... and the bishop is dark-squared. Is it really a draw?', hold=6) if result_for('7k/8/8/6KP/8/8/3B4/8 b - - 0 1', 'b')[0] == 'draw' else play('7k/8/8/6KP/8/8/4B3/8 b - - 0 1', 'b', 'draw', 'hold', 'You are Black. The corner h8 is dark and the bishop is light-squared: the wrong bishop. Hold for 8 moves.', hold=8),
     quiz_tb('7k/8/8/6KP/8/8/3B4/8 b - - 0 1', 'w', 'The same position with a dark-squared bishop. What now?', ['White wins', 'Draw', 'Black wins'], 'White wins', 'The bishop controls h8, so the king is driven out of the corner and the pawn queens.')],
    ['Wikipedia, Wrong bishop', TBS])
lesson('minor', 'opposite-bishops', 'Opposite-coloured bishops', 'One bishop per colour: a pawn or even two may not be enough to win.',
    ['When each side has a bishop on a different colour, neither can challenge the other. The defender puts king and bishop on the colour he controls and builds a wall.',
     'In the ending this helps the side that is behind. In the middlegame, with queens on the board, it helps the attacker: the defender has no bishop to guard the squares you attack.'],
    [play('8/8/3k4/8/3PP3/3K4/2B5/6b1 b - - 0 1', 'b', *(('draw', 'hold')), 'You are Black, two pawns down. Keep the bishop aiming at d4 and hold for 8 moves.', hold=8) if result_for('8/8/3k4/8/3PP3/3K4/2B5/6b1 b - - 0 1', 'b')[0] == 'draw' else quiz(None, 'You are a pawn down in an ending. Which bishops do you want?', ['Opposite colours', 'Same colour'], 0, 'With opposite colours you can block the pawn on the colour your opponent cannot touch.'),
     quiz(None, 'Queens are still on the board, the bishops have opposite colours, and you are attacking the king. Who do they favour?', ['The attacker', 'The defender', 'Nobody: it is always a draw'], 0, 'On the colour of your bishop you have one piece more. The rule "opposite bishops draw" is for endings.')],
    ['Our own text', TBS])
lesson('minor', 'two-bishops-mate', 'Mate with two bishops', 'Two bishops side by side make a wall. Shrink the box, then mate in the corner.',
    ['Two bishops on neighbouring diagonals form a wall no king can cross. Move the wall forward one diagonal at a time while your own king helps.',
     'Drive the king to an edge, then to a corner: mate is only possible there. Keep one bishop move in hand to lose a tempo, and watch for stalemate.'],
    [play('8/8/8/4k3/8/8/8/2B1KB2 w - - 0 1', 'w', 'win', 'mate', 'Mate with the two bishops. The longest win takes 19 moves with perfect play, and the 50-move rule gives you plenty of time.')],
    ['Capablanca, Chess Fundamentals (1921), public domain', TBS])
lesson('minor', 'bishop-knight-mate', 'Mate with bishop and knight', 'The hardest basic mate: drive the king to the corner of the bishop\'s colour.',
    ['It is rare, and it teaches more about how pieces work together than anything else. The knight covers the squares the bishop cannot.',
     'Mate happens only in a corner of the bishop\'s colour. The defender runs to the other corner. From there you walk him along the edge: the knight draws a W, the bishop and king close the door.',
     'Here the king is already on the edge near the wrong corner. Take your time and use Hint when you lose the thread.'],
    [play('7k/5K2/5N2/5B2/8/8/8/8 w - - 0 1' if result_for('7k/5K2/5N2/5B2/8/8/8/8 w - - 0 1', 'w')[0] == 'win' else '7k/8/5K2/5N2/5B2/8/8/8 w - - 0 1', 'w', 'win', 'mate', 'Your bishop is light-squared and h8 is dark: the wrong corner. Drive him to a8 or h1 and mate.')],
    ['Wikipedia, Bishop and knight checkmate', TBS])

# ================= calculation =================
lesson('calc', 'cct', 'Checks, captures, threats', 'Look at the forcing moves first: he has the fewest answers to them.',
    ['Calculation starts with a list. First every check, then every capture, then every threat. Forcing moves are easy to calculate because he has only a few replies.',
     'Look at all of them, including the ones that seem silly. Most missed tactics are a check nobody looked at.'],
    puzzles(['short'], [800, 1000, 1200], n=3) + [quiz(None, 'In which order do you look at your candidate moves?', ['Checks, captures, threats, then quiet moves', 'Quiet moves first, checks last', 'The first move that looks good'], 0, 'From the most forcing to the least forcing. The shortest lists come first.')],
    ['Lichess puzzle database (CC0)', 'Our own text'])
lesson('calc', 'candidates', 'Candidate moves', 'Pick two or three moves before you calculate any of them.',
    ['A common mistake is to fall in love with the first move you see and calculate it three times. First name two or three candidates, then look at each one once.',
     'If they all look equal, choose the one that improves your worst piece. If one wins by force, you have found it before spending ten minutes on another.'],
    [find(moment('evergreen', 20, 'w', 'Rxe7+'), 'Anderssen against Dufresne, 1852. Black threatens mate on g2 or f2. Name your checks first, then pick one.', 'Rxe7+', 'Everything else loses. The rook sacrifice opens the file; the queen follows on d7 and two bishops mate.', 'There are only a few checks on the board. Look at each one.', source='Anderssen vs Dufresne, Berlin 1852'),
     find(moment('fischer-benko', 19, 'w', 'Rf6'), 'Fischer against Benko, 1963. Qxh7 mate is what you want, but e5 is met by ...f5. How do you stop the f-pawn?', 'Rf6', 'The rook blocks the f7 pawn. Now e5 with mate on h7 cannot be stopped.', 'The f7 pawn is his only defence. Stand in its way.', source='Fischer vs Benko, New York 1963')],
    ['Kotov, Think Like a Grandmaster (1971): the idea of candidate moves, in our own words', 'Our own text'])
lesson('calc', 'counting', 'Count the captures', 'Attackers against defenders, and what each one is worth.',
    ['Before a series of captures on one square, count. How many pieces attack it, how many defend it? With more attackers than defenders you usually win something.',
     'Then look at the values: the cheapest piece should take first. Three attackers do not help if the first one is your queen.'],
    [quiz('3r2k1/3r1ppp/8/3p4/8/8/3R1PPP/3R2K1 w - - 0 1', 'Two rooks attack d5, two rooks defend it. What happens if White takes?', ['White loses a rook for a pawn and a rook: he comes out behind', 'White wins a pawn', 'It is an equal trade'], 0, 'Rxd5 Rxd5 Rxd5 Rxd5: White has given two rooks for a rook and a pawn. You need one attacker more than he has defenders.'),
     quiz('3r2k1/5ppp/2n5/3p4/8/2N5/3R1PPP/3R2K1 w - - 0 1', 'Count attackers and defenders of d5. Knight and two rooks attack; one rook defends. Which piece takes first?', ['The knight', 'A rook', 'Nobody: it is defended'], 0, 'Three against one. The cheapest piece goes first: Nxd5 wins a clean pawn.')]
    + puzzles(['hangingPiece'], [1200], n=1),
    ['Our own text', 'Lichess puzzle database (CC0)'])
lesson('calc', 'long-lines', 'See to the end of the line', 'Stop only when the position is quiet: no checks and no captures left.',
    ['Many mistakes come from stopping one move too early. Keep going until nobody has a check, a capture or a big threat. Then judge the position.',
     'Say the moves to yourself, and picture which squares are empty now. The three puzzles need three moves or more: find the whole line before you touch a piece.'],
    puzzles(['long'], [1000, 1200, 1400], n=3, max_len=8), ['Lichess puzzle database (CC0)', 'Our own text'])
lesson('calc', 'blind', 'See the board without looking', 'Follow two moves in your head. It is the skill behind all calculation.',
    ['The pieces on your board do not move while you think: you have to move them in your head. Train it in small steps.',
     'In each question the board shows the position before the moves. Play them in your mind, then answer.'],
    [quiz('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 'Play in your head: 1.e4 e5 2.Nf3 Nc6 3.Bb5. Which black piece does the bishop attack?', ['The knight on c6', 'The pawn on e5', 'The king'], 0, 'From b5 the bishop looks at c6 (the knight), and behind it at d7 and e8.'),
     quiz('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 'Play in your head: 1.e4 c6 2.d4 d5 3.e5 Bf5 4.g4. What does the g-pawn attack?', ['The bishop on f5', 'The pawn on h7', 'Nothing'], 0, 'The pawn on g4 attacks f5 and h5. The bishop has to move: e4, g6 or d7.'),
     quiz('r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', 'From this position: 4.Ng5 d5 5.exd5 Nxd5 6.Nxf7 Kxf7 7.Qf3+. Which black piece stands in line with the queen and the king?', ['No piece: the f-file is open between them', 'The knight on f6', 'The bishop on f8'], 0, 'The f6 knight went to d5 and was not replaced, the f7 pawn is gone. The queen gives check along the open file.'),
     quiz('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', 'Play Rd8 in your head. Can Black stop it being mate?', ['No: it is mate', 'Yes: the king goes to h7', 'Yes: the king goes to f8'], 0, 'The h7, g7 and f7 squares hold black pawns, and f8 is on the rook\'s line. Back rank mate.')],
    ['Our own text'])

# ================= more strategy =================
lesson('strategy', 'weak-squares', 'Weak squares and holes', 'A square no pawn can guard any more belongs to whoever puts a piece there.',
    ['Every pawn that moves leaves the squares next to it behind. A square in his camp that no pawn of his can ever attack again is a hole. A knight there is worth nearly a rook.',
     'In the 16th game of their 1985 match Kasparov put a knight on d3, deep in Karpov\'s camp. White\'s pieces never got free again.'],
    [find(moment('karpov-kasparov-16', 16, 'b', 'Nd3'), 'You are Kasparov. Which hole in White\'s camp is waiting for a knight?', 'Nd3', 'Nothing can chase the knight from d3. It takes the squares b2, c1, e1 and f2 from White and ties up both rooks.', 'Look at the squares on the d-file that no white pawn can guard.', gap=2, source='Karpov vs Kasparov, Moscow 1985, game 16'),
     quiz('6k1/pp3p1p/3p2p1/2p5/2P1P3/8/PP3PPP/6K1 w - - 0 1', 'Which black square is a hole on the d-file?', ['d5', 'd7', 'd8'], 0, 'No black pawn stands on the c- or e-file behind d5: the c-pawn has passed and the e-pawn is gone. A white knight or rook on d5 can never be chased by a pawn.')],
    ['Karpov vs Kasparov, Moscow 1985 (game score: historical record)', 'Our own text'])
lesson('strategy', 'pawn-breaks', 'Pawn breaks', 'A closed position opens with a pawn move. Find it, prepare it, play it.',
    ['When the pawns are locked, pieces run out of things to do. The plan is a break: a pawn move that attacks his pawn chain and opens a file.',
     'Every structure has its breaks. Against pawns on d4 and e5, Black breaks with ...c5 or ...f6. Prepare it with pieces first, then push.',
     'Look at the last example too: a break can also be a sacrifice that frees a square.'],
    [quiz('r1bqkbnr/pp3ppp/2n1p3/2ppP3/3P4/2P2N2/PP3PPP/RNBQKB1R b KQkq - 1 5', 'Black has already played one break, ...c5. Which pawn is it aimed at?', ['d4, the base White needs to hold e5', 'e5, the front of the chain', 'c3'], 0, 'Attack a chain at the pawn that holds up the rest. If d4 falls, e5 falls next.'),
     find(moment('steinitz-bardeleben', 17, 'w', 'd5'), 'Steinitz at Hastings, 1895. The black king is stuck on the e-file. Your d-pawn blocks your own knight. What now?', 'd5', 'The pawn gives itself up to clear d4 for the knight. After ...cxd5 Nd4 the knight heads for e6.', 'Which of your pawns stands on a square a knight would love?', source='Steinitz vs von Bardeleben, Hastings 1895')],
    ['Steinitz vs von Bardeleben, Hastings 1895 (public domain game)', 'Our own text'])
lesson('strategy', 'space', 'Space: squeeze, then strike', 'With more space keep the pieces on; with less, trade them.',
    ['The side whose pawns are further forward has more room. Its pieces change wings quickly while his step on each other\'s feet.',
     'With more space: avoid trades, stop his breaks, and get ready on both sides. With less space: trade pieces and look for a break.',
     'Karpov showed the quiet version against Unzicker in 1974. A bishop on a7 closes the only open file until White is ready to use it himself.'],
    [find(moment('karpov-unzicker', 24, 'w', 'Ba7'), 'Karpov against Unzicker, 1974. Black wants to trade rooks on the a-file. How do you keep the file for yourself?', 'Ba7', 'The bishop blocks the file. Behind it White doubles rooks at leisure, then steps away and owns the a-file.', 'You do not have to trade: you can close the door.', gap=20, source='Karpov vs Unzicker, Nice 1974'),
     quiz(None, 'You have much more space. He offers a trade of rooks. What is usually right?', ['Keep the pieces on', 'Trade at once', 'It makes no difference'], 0, 'Every trade gives his remaining pieces more room. A cramped side breathes again after two or three trades.')],
    ['Karpov vs Unzicker, Nice 1974 (game score: historical record)', 'Our own text'])
lesson('strategy', 'good-trades', 'Trade a good piece for the win', 'A trade is right when it leaves you the better piece on the board.',
    ['Players hold on to their best piece. Fischer did the opposite: he gave his beautiful knight on c5 for Petrosian\'s poor-looking bishop, because the bishop was the only piece that held Black together.',
     'Before a trade do not ask what the pieces are worth. Ask what is left afterwards, and who is happier with it.'],
    [quiz(moment('fischer-petrosian-7', 22, 'w', 'Nxd7+'), 'Fischer against Petrosian, 1971. He now played 22.Nxd7+. What did he get for the strong knight?', ['Open files for his rooks and no defenders left for Black', 'A pawn', 'A quick mate'], 0, 'After the trade the white rooks enter on the open files and nothing in Black\'s camp can meet them. The engine rates 22.a4 a little higher; the game made this trade a model of how to think.'),
     quiz('6k1/pp3ppp/2n1p3/3pP3/3P4/2P2N2/2B2PPP/6K1 b - - 0 1', 'You are Black. White\'s bishop is strong, your knight is fine. Which trade would you like?', ['Knight for bishop', 'Pawns only', 'None: never trade a knight for a bishop'], 0, 'The bishop on c2 looks at h7 and has open diagonals. Without it White has nothing to attack with.')],
    ['Fischer vs Petrosian, Buenos Aires 1971 (game score: historical record)', 'Our own text'])
lesson('strategy', 'two-weaknesses', 'The second weakness', 'One weakness can be defended. Make another one far away.',
    ['A good defender holds one weak pawn all day. So do not only push there: open a second front on the other side of the board. His pieces have to run between the two, and one of them comes late.',
     'It works best with more space or a more active king. Do not hurry: tie him to the first weakness, then switch.'],
    [quiz('8/5pk1/p5p1/1p5p/1P5P/P3K1P1/5P2/8 w - - 0 1', 'Pawn ending, equal pawns. Where does a second weakness come from?', ['From a pawn break on the side where his king is not', 'From waiting', 'From moving the king back'], 0, 'Make him guard two places at once. His king can only be on one side.'),
     quiz(None, 'He defends his weak a-pawn with two pieces and holds. What next?', ['Open play on the kingside', 'Add a third attacker and hope', 'Offer a draw'], 0, 'His two defenders are far from the kingside. That is where you now have more pieces.')],
    ['Our own text', 'Principle of two weaknesses (public knowledge)'])
lesson('strategy', 'exchange-sac', 'The exchange sacrifice', 'A rook for a bishop or a knight can be a good trade when your pieces rule the squares.',
    ['Rook 5, bishop 3: on paper you lose two points. In return you may get a dominating knight, a ruined pawn shield, or the only defender of his king.',
     'Petrosian made it famous as a defensive weapon, Tal and Kasparov used it to attack. Ask what his rooks can do afterwards: with no open files a rook is not worth five.'],
    [find(moment('rotlewi-rubinstein', 22, 'b', 'Rxc3'), 'Rubinstein, with Black, in 1907. The white bishop on e4 blocks your own bishop on b7. What holds it there, and can you remove it?', 'Rxc3', 'The knight on c3 holds e4. After it goes the bishops break through, and Rubinstein gives the queen as well. It is called Rubinstein\'s Immortal.', 'Which white piece protects e4 and can be taken?', source='Rotlewi vs Rubinstein, Lodz 1907'),
     quiz(None, 'When is a rook weakest?', ['When there are no open files', 'In the endgame', 'When it stands behind a pawn'], 0, 'A rook without a file is a spectator. That is the moment to give yours for an active bishop or knight.')],
    ['Rotlewi vs Rubinstein, Lodz 1907 (public domain game)', 'Our own text'])
lesson('strategy', 'zugzwang', 'Zugzwang: when every move hurts', 'Take away all his good moves and pass the turn.',
    ['In chess you must move. When every legal move makes the position worse, that is zugzwang. It decides many endings, and now and then a full middlegame.',
     'The method: first tie his pieces to their duties, then make a useful waiting move. In 1923 Nimzowitsch played a small pawn move on move 25, and White, with nearly all his pieces on the board, resigned.'],
    [find(moment('saemisch-nimzo', 25, 'b', 'h6'), 'Nimzowitsch, with Black, 1923. White\'s pieces cannot move without losing something. What do you play?', 'h6', 'A quiet move that changes nothing, except that it is White\'s turn. Every white move now loses material.', 'You do not need a threat. You need to pass.', gap=60, source='Saemisch vs Nimzowitsch, Copenhagen 1923')]
    + puzzles(['zugzwang'], [1000, 1200, 1400, 1600], n=2),
    ['Saemisch vs Nimzowitsch, Copenhagen 1923 (game score: historical record)', 'Lichess puzzle database (CC0)'])
lesson('strategy', 'deflect-blockader', 'Passed pawns and blockaders', 'A passed pawn is a criminal: keep it under lock. If it is yours, get rid of the guard.',
    ['Nimzowitsch\'s picture: a passed pawn must be blocked. The best blocker is a knight, the worst is a queen, because she has better things to do and is easily chased.',
     'With the passed pawn on your side, look for a way to pull the blocker away. Botvinnik gave a whole bishop for it against Capablanca in 1938.'],
    [find(moment('botvinnik-capa', 30, 'w', 'Ba3'), 'Botvinnik against Capablanca, 1938. The queen on e7 blocks your e-pawn. How do you pull her away?', 'Ba3', 'If the queen takes, Nh5+ opens the king and the e-pawn runs. If she does not, the bishop takes her.', 'Offer her something she cannot refuse.', source='Botvinnik vs Capablanca, AVRO 1938'),
     quiz(None, 'Which piece is the best blockader?', ['A knight', 'A queen', 'A rook'], 0, 'A knight loses nothing by standing still: it jumps over the pawn and attacks from there. A queen or a rook is wasted as a guard.')],
    ['Botvinnik vs Capablanca, AVRO 1938 (game score: historical record)', 'Nimzowitsch, My System (1925): the blockade, in our own words'])

# ================= structures =================
def pawns_page(fen, text, hl=(), arrows=(), flip=False): return page(fen, text, hl=hl, arrows=arrows, flip=flip)
lesson('structures', 'iqp', 'The isolated queen\'s pawn', 'A pawn on d4 with no neighbours: strong in the middlegame, weak in the ending.',
    ['It comes from the Caro-Kann Panov Attack, the Tarrasch Defence, the Alapin Sicilian and many Queen\'s Gambits. One side has a d-pawn with no pawn on the c- or e-file.',
     'With the pawn: keep pieces on, use e5 and the open files, attack, and look for the push d4-d5.',
     'Against it: trade pieces, put a knight right in front of it, and win it in the ending.'],
    [show('The isolated pawn', [
        pawns_page('6k1/pp3ppp/4p3/8/3P4/8/PP3PPP/6K1 w - - 0 1', 'The bones of it: White\'s pawn on d4 has no friends on the c- and e-file.', hl=['d4']),
        pawns_page('6k1/pp3ppp/4p3/8/3P4/8/PP3PPP/6K1 w - - 0 1', 'What White gets: the e5 and c5 squares for pieces, and half-open files for the rooks.', hl=['c5', 'e5']),
        pawns_page('6k1/pp3ppp/4p3/8/3P4/8/PP3PPP/6K1 w - - 0 1', 'What Black gets: the square d5 in front of the pawn. A knight there can never be chased by a pawn.', hl=['d5']),
        pawns_page('6k1/pp3ppp/4p3/8/3P4/8/PP3PPP/6K1 w - - 0 1', 'White\'s dream: the push d4-d5. It trades the weakness and opens every line for his pieces.', arrows=['d4d5'])]),
     tapset('6k1/pp3ppp/4p3/8/3P4/8/PP3PPP/6K1 b - - 0 1', 'You are Black. Tap the square where your knight belongs.', ['d5'], 'Right in front of the isolated pawn: it blocks d4-d5 and cannot be chased away.', flip=True),
     quiz(None, 'You have the isolated pawn. He offers to trade queens and a pair of knights. What do you think?', ['No thanks: my pawn gets weaker with every trade', 'Yes: endings are always safer', 'It does not matter'], 0, 'The pawn lives from activity. With few pieces left it is only a target.')],
    ['Our own text', 'Soltis, Pawn Structure Chess, and Flores Rios, Chess Structures: the classification of structures'])
lesson('structures', 'carlsbad', 'The Carlsbad structure', 'White\'s d4 and e3 against Black\'s d5 and c6: the minority attack.',
    ['It comes from the Exchange Variation of the Queen\'s Gambit and, with colours reversed, from the Exchange Caro-Kann.',
     'White has two queenside pawns against three. He pushes the b-pawn to b5 to break up Black\'s chain: fewer pawns attack more pawns, so it is called the minority attack.',
     'Black\'s plan is on the other side: a knight on e4, pieces towards the king.'],
    [show('The Carlsbad structure', [
        pawns_page('6k1/pp3ppp/2p5/3p4/3P4/4P3/PP3PPP/6K1 w - - 0 1', 'White: d4 and e3. Black: d5 and c6. The c-file is half-open for White, the e-file for Black.', hl=['d4', 'e3', 'd5', 'c6']),
        pawns_page('6k1/pp3ppp/2p5/1P1p4/3P4/4P3/P4PPP/6K1 b - - 0 1', 'The minority attack: b2-b4-b5. If Black takes, d5 is weak; if White takes on c6, the c6 pawn is weak.', arrows=['b5c6'], hl=['b5']),
        pawns_page('6k1/p4ppp/2p5/3p4/3P4/4P3/P4PPP/6K1 w - - 0 1', 'After bxc6 bxc6 Black has a backward pawn on c6, on a half-open file: no white pawn stands in front of it. That is what White was playing for.', hl=['c6']),
        pawns_page('6k1/pp3ppp/2p5/3p4/3P4/4P3/PP3PPP/6K1 b - - 0 1', 'Black\'s side of the story: e4 for a knight, and the kingside.', hl=['e4'])]),
     quiz('6k1/pp3ppp/2p5/3p4/3P4/4P3/PP3PPP/6K1 w - - 0 1', 'Which pawn does White push for the minority attack?', ['The b-pawn', 'The h-pawn', 'The e-pawn'], 0, 'b2-b4-b5 attacks c6, the base of Black\'s chain.'),
     tapset('6k1/p4ppp/2p5/3p4/3P4/4P3/P4PPP/6K1 w - - 0 1', 'After the minority attack: tap the black pawn White will attack.', ['c6'], 'No pawn can defend c6 from behind any more. It stands on a half-open file.')],
    ['Our own text', 'Soltis, Pawn Structure Chess, and Flores Rios, Chess Structures: the classification of structures'])
lesson('structures', 'french-chain', 'The French chain', 'd4 and e5 against d5 and e6: play on the side where your chain points.',
    ['It comes from the French Defence and the Caro-Kann Advance. The centre is locked, so both sides play on the wings.',
     'White\'s chain points to the kingside: space and attack there. Black\'s chain points to the queenside: ...c5 hits the base on d4.',
     'Black\'s problem is the light-squared bishop. In the French it sits behind e6; in the Caro-Kann it comes out to f5 first. That is the main difference between the two openings.'],
    [show('The chain', [
        pawns_page('6k1/ppp2ppp/4p3/3pP3/3P4/8/PPP2PPP/6K1 w - - 0 1', 'Two chains locked together. Each one points to the side where its owner has more room.', arrows=['d4e5', 'e6d5']),
        pawns_page('6k1/pp3ppp/4p3/2ppP3/3P4/2P5/PP3PPP/6K1 b - - 0 1', 'Black breaks with ...c5 against the base. White supports it with c3.', hl=['c5', 'd4'], arrows=['c5d4']),
        pawns_page('6k1/pp4pp/4pp2/2ppP3/3P4/2P5/PP3PPP/6K1 w - - 0 1', 'The second break is ...f6, against the front of the chain. It opens the f-file and gives the pieces air.', hl=['f6', 'e5'], arrows=['f6e5'])]),
     quiz('6k1/ppp2ppp/4p3/3pP3/3P4/8/PPP2PPP/6K1 b - - 0 1', 'Black to play a plan. Which break attacks the base of White\'s chain?', ['...c5', '...f6', '...g5'], 0, 'The base is d4. ...f6 attacks the front, which is the second-best idea and often the follow-up.'),
     quiz('rnbqkbnr/pp2pppp/2p5/3pP3/3P4/8/PPP2PPP/RNBQKBNR b KQkq - 0 3', 'This is the Caro-Kann Advance. What does Black want to do before ...e6?', ['Bring the bishop out to f5', 'Castle', 'Play ...h6'], 0, 'After ...e6 the bishop on c8 is shut in. 3...Bf5 first, then ...e6: a French with a good bishop.')],
    ['Our own text', 'Nimzowitsch, My System (1925): the pawn chain, in our own words'])
lesson('structures', 'caro-slav', 'The Caro-Kann and Slav structure', 'Pawns on c6 and e6 against d4: solid, with one break to remember.',
    ['After the trade of Black\'s d-pawn for White\'s e-pawn (Classical Caro-Kann) or c-pawn (Slav), Black has pawns on c6 and e6 and White has d4.',
     'White has more space and can use e5 as an outpost. Black has no weaknesses and frees himself with ...c5 or ...e5. If he never plays the break, he suffocates.'],
    [show('c6 and e6 against d4', [
        pawns_page('6k1/pp3ppp/2p1p3/8/3P4/8/PPP2PPP/6K1 w - - 0 1', 'The Classical Caro-Kann after ...dxe4: White has d4 and more room, Black a firm wall.', hl=['c6', 'e6', 'd4']),
        pawns_page('6k1/pp3ppp/2p1p3/8/3P4/8/PPP2PPP/6K1 w - - 0 1', 'White\'s square: e5. A knight there presses on f7 and c6.', hl=['e5']),
        pawns_page('6k1/pp3ppp/4p3/2p5/3P4/8/PPP2PPP/6K1 w - - 0 1', 'Black\'s break: ...c5. It trades the d4 pawn and frees every piece.', arrows=['c5d4'])]),
     quiz('6k1/pp3ppp/2p1p3/8/3P4/8/PPP2PPP/6K1 b - - 0 1', 'You are Black. Which move frees your game?', ['...c5', '...a6', '...g5'], 0, 'It challenges d4, the pawn that gives White his space.'),
     quiz(None, 'You are White here with more space. What do you do about ...c5?', ['Watch it and be ready with dxc5 or d5', 'Ignore it', 'Trade all pieces first'], 0, 'With more space you want the pieces on and his break stopped or punished.')],
    ['Our own text', 'Soltis, Pawn Structure Chess, and Flores Rios, Chess Structures: the classification of structures'])
lesson('structures', 'open-sicilian', 'The open Sicilian', 'White has the centre and time, Black has the c-file and one centre pawn more.',
    ['White trades his d-pawn for Black\'s c-pawn. He gets quick development and space; Black gets a half-open c-file and two centre pawns against one.',
     'So White usually attacks on the kingside, and Black counterattacks on the queenside. If the attack runs dry, Black\'s extra centre pawn tells in the ending.',
     'The square to watch is d5. When Black gets ...d5 in safely, he is usually fine.'],
    [show('The open Sicilian', [
        pawns_page('6k1/pp3ppp/3pp3/8/4P3/8/PPP2PPP/6K1 w - - 0 1', 'The small centre with d6 and e6 (Scheveningen). Solid, and ready for ...d5.', hl=['d6', 'e6']),
        pawns_page('6k1/pp3ppp/3p4/4p3/4P3/8/PPP2PPP/6K1 w - - 0 1', 'With ...e5 (Najdorf, Sveshnikov) Black takes space and leaves a hole on d5. White wants a knight there.', hl=['d5']),
        pawns_page('6k1/pp2pp1p/3p2p1/8/2P1P3/8/PP3PPP/6K1 b - - 0 1', 'The Maroczy Bind: pawns on c4 and e4 hold d5 and squeeze. Black needs ...b5 or ...f5.', hl=['c4', 'e4', 'd5'])]),
     tapset('6k1/pp3ppp/3p4/4p3/4P3/8/PPP2PPP/6K1 w - - 0 1', 'You are White. Tap the hole in Black\'s position.', ['d5'], 'No black pawn can guard d5: the c-pawn is gone and the e-pawn has passed. It is home for a knight.'),
     quiz(None, 'Which half-open file does Black use in the open Sicilian?', ['The c-file', 'The e-file', 'The g-file'], 0, 'The c-pawn was traded for the d-pawn. Rooks go to c8, often with pressure on c3.')],
    ['Our own text', 'Soltis, Pawn Structure Chess, and Flores Rios, Chess Structures: the classification of structures'])
lesson('structures', 'kid-chain', 'The King\'s Indian chain', 'd5 and e4 against d6 and e5: a race on two sides.',
    ['White\'s chain points to the queenside, Black\'s to the kingside. White breaks with c4-c5, Black with ...f5. Then both run.',
     'It is the clearest example of "attack where your pawns point". The side that hesitates loses the race.'],
    [show('The race', [
        pawns_page('6k1/ppp2ppp/3p4/3Pp3/2P1P3/8/PP3PPP/6K1 w - - 0 1', 'The centre is closed. White has more room on the left, Black on the right.', arrows=['e4d5', 'd6e5']),
        pawns_page('6k1/ppp2ppp/3p4/2PPp3/4P3/8/PP3PPP/6K1 b - - 0 1', 'White\'s break: c5 against d6, the base.', arrows=['c5d6'], hl=['d6']),
        pawns_page('6k1/ppp3pp/3p4/3Ppp2/2P1P3/8/PP3PPP/6K1 w - - 0 1', 'Black\'s break: ...f5 against e4, followed by ...f4 and ...g5 towards the king.', arrows=['f5e4'], hl=['e4'])]),
     quiz('6k1/ppp2ppp/3p4/3Pp3/2P1P3/8/PP3PPP/6K1 b - - 0 1', 'You are Black. Which break fits your chain?', ['...f5', '...c5', '...a5'], 0, 'Your chain d6 and e5 points to the kingside, and ...f5 hits the base of White\'s chain on e4.')],
    ['Our own text', 'Nimzowitsch, My System (1925): the pawn chain, in our own words'])
lesson('structures', 'hanging-pawns', 'Hanging pawns', 'Two pawns side by side with no support: a battering ram or two targets.',
    ['Pawns on c4 and d4 (or c5 and d5) with nothing on the b- and e-files. They control a lot of squares, and no pawn can protect them.',
     'With them: keep them side by side and look for the moment to push d5. Against them: attack until one has to step forward, then block it and take the other.'],
    [show('Hanging pawns', [
        pawns_page('6k1/pp3ppp/4p3/8/2PP4/8/P4PPP/6K1 w - - 0 1', 'c4 and d4 side by side: they cover b5, c5, d5 and e5.', hl=['b5', 'c5', 'd5', 'e5']),
        pawns_page('6k1/pp3ppp/4p3/8/2PP4/8/P4PPP/6K1 w - - 0 1', 'White\'s break: d5, opening lines for bishops and rooks.', arrows=['d4d5']),
        pawns_page('6k1/pp3ppp/4p3/2P5/3P4/8/P4PPP/6K1 b - - 0 1', 'If one is forced to step forward, the other is left behind: d4 is weak and d5 belongs to Black.', hl=['d4', 'd5'])]),
     tapset('6k1/pp3ppp/4p3/2P5/3P4/8/P4PPP/6K1 b - - 0 1', 'c4-c5 has been played. You are Black: tap your new outpost.', ['d5'], 'The c-pawn no longer guards d5. A knight there blocks d4 and cannot be chased by a pawn.', flip=True)],
    ['Our own text', 'Soltis, Pawn Structure Chess, and Flores Rios, Chess Structures: the classification of structures'])
lesson('structures', 'ponziani-centre', 'The Ponziani and Italian centre', 'c3 and d4: get two pawns in the centre, or a target for Black.',
    ['Your Ponziani, the Alapin Sicilian and the Italian Game share one idea: c3, then d4. If Black takes, the c-pawn takes back and you have e4 and d4 side by side.',
     'The full centre is strong while it can move. If Black blocks it with ...d5 at the right moment, one pawn is left alone on d4: the isolated pawn from the first lesson.'],
    [show('c3 and d4', [
        page('r1bqkb1r/pppp1ppp/2n2n2/4p3/3PP3/2P2N2/PP3PPP/RNBQKB1R b KQkq - 0 4', 'The Ponziani after 3...Nf6 4.d4: the centre is on the table before Black has castled.', hl=['d4', 'e4']),
        pawns_page('6k1/pppp1ppp/8/8/3PP3/8/PP3PPP/6K1 b - - 0 1', 'If Black takes on d4 and White takes back with the c-pawn: the ideal centre.', hl=['d4', 'e4', 'c5', 'd5', 'e5', 'f5']),
        pawns_page('6k1/ppp2ppp/8/3p4/3PP3/8/PP3PPP/6K1 w - - 0 1', 'Black\'s answer is always the same: ...d5 at once, before the centre rolls.', arrows=['d5e4'])]),
     quiz('r1bqk2r/pppp1ppp/2n2n2/2b5/3PP3/5N2/PP3PPP/RNBQKB1R b KQkq - 0 6', 'You are Black and White has the full centre, with d4 hitting your bishop. Which idea keeps you in the game?', ['...Bb4+ and then ...d5', '...Bb6 and wait', '...Be7 and wait'], 0, 'Check first, so White has no time for e5, then strike with ...d5. Waiting lets the pawns roll.')],
    ['Our own text', 'Lichess masters explorer'])

# ================= how to study openings =================
lesson('openings', 'how-to-learn', 'How to learn an opening', 'Ideas first, then one line, then your own games. One move at a time.',
    ['Four steps. 1: read the idea and the plans of both sides (Train, Openings, Tutorials, the overview). 2: play through the main line and answer why at every move. 3: do the recall run, then put the line in your schedule. 4: play it.',
     'After each game find the first move where you left your book, and add only that move. Ten games later you have a repertoire that fits what your opponents really play.',
     'Do not learn six openings. One with White, one against 1.e4 and one against 1.d4 are enough for years.'],
    [quiz(None, 'You lost a game in your new opening. What do you add to your book?', ['The first move where you left it', 'Twenty moves of the main line', 'Another opening'], 0, 'One move per game. It sticks, because you remember the game it came from.'),
     quiz(None, 'What should you know before the exact moves?', ['The plans for both sides', 'The names of the variations', 'The games of the world champion'], 0, 'When he plays something new, the plan still works. Memorised moves do not.')],
    ['Our own text'])
lesson('openings', 'leaves-book', 'When he leaves the book', 'A strange move is either harmless or a mistake. Ask three questions.',
    ['At club level somebody leaves the book by move five. That is good news. Ask: 1, does it threaten something? 2, what did it stop doing (a square it no longer guards, a piece it left)? 3, if nothing is hanging, which developing move do I play anyway?',
     'Do not try to punish everything. If you see nothing in a minute, develop. The tasks are real club mistakes: here there is something.'],
    ['CLUB'], ['Maia-3 (University of Toronto CSSLab): which moves club players choose', 'Stockfish 19 lite', 'Our own text'])
lesson('openings', 'gambits', 'Gambits: take, develop, give back', 'Accept the pawn if you like, but return it for development when the pressure grows.',
    ['A gambit gives a pawn for time. If you spend three more moves holding on to it, the gambit has worked.',
     'Good answers: take it and develop fast; give it back at the right moment; or decline and develop. The move ...d5 solves many gambits after 1.e4 e5.'],
    [line(['e4', 'e5', 'd4', 'exd4', 'c3', 'd5', 'exd5', 'Qxd5', 'cxd4', 'Nc6', 'Nf3', 'Bg4'], 'b', 'The Danish Gambit declined with ...d5: Black gives the pawn back and develops freely.'),
     line(['e4', 'e5', 'f4', 'exf4', 'Nf3', 'd5', 'exd5', 'Nf6'], 'b', 'The King\'s Gambit, modern defence: ...d5 opens the game for Black\'s pieces.'),
     quiz(None, 'You are a pawn up after a gambit, with your king in the centre and three pieces at home. Which plan is best?', ['Give the pawn back to finish development', 'Win a second pawn', 'Trade the developed pieces of your own'], 0, 'Time was what he bought with the pawn. Sell it back.')],
    ['Our own text', 'Lichess masters explorer'])
lesson('openings', 'transpositions', 'Move orders and transpositions', 'The same position can come from different openings: know the picture, not only the moves.',
    ['A transposition means reaching a known position by another road. 1.d4 d5 2.c4 e6 3.Nc3 Nf6 and 1.c4 Nf6 2.Nc3 e6 3.d4 d5 end in the same place.',
     'It helps you twice: you need to learn less, and you can avoid lines you dislike by choosing the order. When something looks strange, ask whether you already know this position.'],
    [quiz(None, 'Is 1.Nf3 d5 2.d4 the same position as 1.d4 d5 2.Nf3?', ['Yes: only the order changed', 'No: they are different openings'], 0, 'Same pieces on the same squares, same side to move. That is a transposition.'),
     line(['c4', 'Nf6', 'Nc3', 'e6', 'd4', 'd5'], 'w', 'The English turns into the Queen\'s Gambit Declined.')],
    ['Our own text'])

# ================= more Ponziani, and the Caro-Kann =================
lesson('ponziani', 'ponz-plan', 'After the opening: your Ponziani plans', 'Space, an early queen move, and pressure on the kingside.',
    ['In the main line (3...Nf6 4.d4 Nxe4 5.d5 Ne7 6.Nxe5 Ng6 7.Nxg6 hxg6) you have more space and the easier development. Black has the half-open h-file.',
     'Your plan: Bd3 or Qe2 to ask the e4 knight, castle, then c4 and Nc3 to hold the space. Watch the h-file before you castle short.',
     'Black\'s pawn on d6 blocks his own bishop; yours on d5 takes c6 and e6 from him. Keep it there.'],
    [line(['e4', 'e5', 'Nf3', 'Nc6', 'c3', 'Nf6', 'd4', 'Nxe4', 'd5', 'Ne7', 'Nxe5', 'Ng6', 'Nxg6', 'hxg6', 'Bd3'], 'w', 'The main line up to the first moment you have to think for yourself.'),
     quiz(None, 'In the main line Black\'s h-file is half open. What do you check before you castle short?', ['Whether his queen can join the rook on the h-file', 'Whether your a-pawn is safe', 'Nothing: always castle'], 0, 'A rook on h8 plus a queen on h4 is a real attack. Often Qe2 or Nd2 first is safer.')],
    ['Lichess masters explorer', 'Our own text'])
lesson('ponziani', 'ponz-club', 'What club players get wrong against the Ponziani', 'Few of them know it. These are the mistakes you can expect most often.',
    ['The positions come from a model of human play: the moves players around 1200 choose most often here, checked with the engine. The third one is the most common of all.',
     'If you find these on the first try, you already know more about the Ponziani than nearly everyone you will meet.'],
    ['CLUB'], ['Maia-3 (University of Toronto CSSLab)', 'Stockfish 19 lite'])
lesson('caro', 'caro-idea', 'What the Caro-Kann wants', '1...c6 prepares ...d5 and keeps the light bishop free.',
    ['Black plays 1...c6 to support ...d5. Unlike the French, the c8 bishop is not locked in, so Black gets a solid game without a bad piece.',
     'As White you choose how to meet it: take space (Advance, 3.e5), develop fast (Two Knights, 2.Nc3 and 3.Nf3), or trade (Exchange, 3.exd5). In every line ask the same question: where does the c8 bishop go, and can I make it uncomfortable?'],
    [line(['e4', 'c6', 'd4', 'd5', 'e5', 'Bf5', 'Nf3', 'e6', 'Be2'], 'w', 'The Advance, calm version: space first, then normal development.'),
     line(['e4', 'c6', 'Nc3', 'd5', 'Nf3', 'Bg4', 'h3', 'Bxf3', 'Qxf3'], 'w', 'The Two Knights: h3 asks the bishop at once, and you get the bishop pair.'),
     quiz(None, 'What is the main difference from the French Defence?', ['The light-squared bishop gets out before ...e6', 'Black castles long', 'Black never plays ...c5'], 0, 'That bishop is the whole point of 1...c6.')],
    ['Lichess masters explorer', 'Our own text'])
lesson('caro', 'caro-advance', 'The Advance: your plan', 'Hold d4, castle, gain space on the kingside or play c4.',
    ['After 3.e5 Bf5 4.Nf3 e6 5.Be2 you develop calmly: O-O, then Nbd2 to b3 or c4 to open the queenside.',
     'Black breaks with ...c5 against d4. If he takes there, recapture so that a piece lands on d4 with tempo on the f5 bishop.',
     'The other reply is 3...c5 at once. Take the pawn and make him work to get it back.'],
    [line(['e4', 'c6', 'd4', 'd5', 'e5', 'Bf5', 'Nf3', 'e6', 'Be2', 'c5', 'Be3'], 'w', 'Against the early ...c5: Be3 holds d4 and develops.'),
     line(['e4', 'c6', 'd4', 'd5', 'e5', 'c5', 'dxc5'], 'w', 'Against 3...c5: take, and he spends time winning the pawn back.'),
     quiz('rn1qkbnr/pp3ppp/4p3/2ppPb2/3P4/5N2/PPP1BPPP/RNBQK2R w KQkq - 0 6', 'Black just hit d4 with ...c5. Which move holds the centre and develops?', ['Be3', 'g4', 'a4'], 0, 'Be3 guards d4 and is ready for c4 or dxc5. g4 chases the bishop but opens your own king.')],
    ['Lichess masters explorer', 'Our own text'])
lesson('caro', 'caro-club', 'What club players get wrong in the Caro-Kann', 'Real mistakes from both sides of your two systems.',
    ['The same method as in the Ponziani lesson: moves that players around 1200 choose often, and that lose something. You are White.',
     'Most of them have one cause: the light-squared bishop has too few squares, or the king stays in the centre too long.'],
    ['CLUB'], ['Maia-3 (University of Toronto CSSLab)', 'Stockfish 19 lite'])

# ================= more classic games with notes =================
def notes_ok(gid, notes, last=None):
    s = game_sans(gid); return s, notes
EG = game_sans('evergreen')
lesson('games', 'evergreen', 'Anderssen: the Evergreen Game (Berlin, 1852)', 'A quiet rook move, then rook and queen are given for mate.',
    ['Anderssen plays the Evans Gambit against Dufresne: a pawn for open lines. Watch the 19th move, a rook quietly brought to d1 while Black threatens mate, and what it is for.'],
    [replay('The Evergreen Game', EG, {0: 'Anderssen (White) against Dufresne. An Evans Gambit.', at(4, 'w'): 'The Evans Gambit: the b-pawn buys time to build a centre.', at(19, 'w'): 'The famous quiet move. The rook looks at d7 through three pieces. The engine likes 19.Be4 a little more; nobody remembers 19.Be4.', at(20, 'w'): 'Rook takes knight with check. The file is opening.', at(21, 'w'): 'And the queen. If the king takes, a double check follows.', len(EG): 'Two bishops and a pawn mate. Black was one move from mate himself.'})],
    ['Anderssen vs Dufresne, Berlin 1852 (public domain game)', 'Our own notes'])
SB = game_sans('steinitz-bardeleben')
lesson('games', 'steinitz-hastings', 'Steinitz: the walk-out at Hastings (1895)', 'A king stuck in the centre, and a rook nobody can take.',
    ['Steinitz keeps the black king on e8 with one threat after another. From move 22 his rook stands on the 7th rank, attacked every move, and can never be taken.',
     'Von Bardeleben saw what was coming, put on his coat and left the hall without a word.'],
    [replay('Steinitz against von Bardeleben', SB, {0: 'Steinitz (White) against von Bardeleben, Hastings 1895. An Italian Game.', at(17, 'w'): 'A pawn is given to clear d4 for the knight.', at(22, 'w'): 'Rook takes on e7 with check. If the king takes, Re1+ drags it into the open. If the queen takes, the rook on c8 falls.', at(23, 'w'): 'Still there. Every capture loses.', len(SB): 'Black left the room here. Steinitz showed the finish to the spectators: mate in ten.'})],
    ['Steinitz vs von Bardeleben, Hastings 1895 (public domain game)', 'Our own notes'])
CT = game_sans('capa-tartakower')
lesson('games', 'capa-king', 'Capablanca: the active king (New York, 1924)', 'Two pawns are given for one king walk. The most famous rook ending ever played.',
    ['The first part is a normal Dutch Defence. The lesson starts when the queens and most pieces are gone: watch the white rook reach the 7th rank and the king walk to f6.'],
    [replay('Capablanca against Tartakower', CT, {0: 'Capablanca (White) against Tartakower, New York 1924. A Dutch Defence.', at(35, 'w'): 'The move of the game. The king leaves for g5, and the c3 and d4 pawns are allowed to fall.', at(36, 'w'): 'No time for the pawn: on to g5.', at(37, 'w'): 'The g-pawn becomes passed.', at(38, 'w'): 'Closer, with mate threats in the air.', len(CT): 'Black resigned. King, rook and pawn work as one piece.'})],
    ['Capablanca vs Tartakower, New York 1924 (game score: historical record)', 'Our own notes'])
BC = game_sans('botvinnik-capa')
lesson('games', 'botvinnik-capa', 'Botvinnik: 30.Ba3 (AVRO, 1938)', 'A centre pawn majority, a passed pawn, and a bishop given to free it.',
    ['Botvinnik lets Capablanca win a pawn far away on the queenside and rolls his centre pawns instead. The passed pawn on e6 decides, but the black queen stands in front of it. Look for the moment she is pulled away.'],
    [replay('Botvinnik against Capablanca', BC, {0: 'Botvinnik (White) against Capablanca, AVRO tournament 1938. A Nimzo-Indian Defence.', at(30, 'w'): 'The bishop offers itself. If the queen takes, she no longer blocks the e-pawn.', at(31, 'w'): 'A second piece, to open the king.', at(32, 'w'): 'The queen comes in with check.', len(BC): 'Black resigned: the checks run out and the new queen decides.'})],
    ['Botvinnik vs Capablanca, AVRO 1938 (game score: historical record)', 'Our own notes'])
ST = game_sans('short-timman')
lesson('games', 'short-king', 'Short: the king walks to mate (Tilburg, 1991)', 'With every black piece tied down, the white king itself joins the attack.',
    ['It breaks every rule about king safety, and it is right. All black pieces guard something, so nobody can touch the king as it walks up the board.',
     'Before you try this at home: count the pieces he can still move. Here the answer is none.'],
    [replay('Short against Timman', ST, {0: 'Nigel Short (White) against Jan Timman, Tilburg 1991. An Alekhine Defence.', at(31, 'w'): 'The walk begins. Where to? g5 and h6, to help the queen mate on g7.', at(32, 'w'): 'Second step.', at(33, 'w'): 'Third step, in the middle of a board full of pieces.', at(34, 'w'): 'Black resigned: Kh6 and Qg7 mate cannot be stopped.'})],
    ['Short vs Timman, Tilburg 1991 (game score: historical record)', 'Our own notes'])


def fill_club():
    """Lessons with ['CLUB'] take real club mistakes from data/opening_mistakes.json."""
    M = json.load(open('data/opening_mistakes.json'))['courses']
    want = {'ponz-club': [('Ponziani Opening', 5)], 'caro-club': [('Caro-Kann Defense: Advance Variation', 3), ('Caro-Kann Defense: Two Knights Attack', 3)],
            'leaves-book': [('Italian Game', 1), ('Queen\'s Gambit', 1), ('Sicilian Defense: Alapin Variation', 1), ('London System', 1)]}
    for l in L:
        if l['tasks'] != ['CLUB']: continue
        l['tasks'] = []
        for name, n in want[l['id']]:
            xs = sorted(M.get(name, []), key=lambda x: -x['p'])[:n]
            if not xs: print('no club mistakes for', name)
            for x in sorted(xs, key=lambda x: len(x['m'])):
                bd = chess.Board(); [bd.push_san(s) for s in x['m']]; mover = 'White' if bd.turn else 'Black'; no = bd.fullmove_number; dots = '.' if bd.turn else '...'
                bd.push_san(x['bad']); fen = bd.fen(); mvs = ' '.join((f'{i // 2 + 1}.' if i % 2 == 0 else '') + s for i, s in enumerate(x['m']))
                t = {'type': 'find', 'fen': fen, 'me': 'w' if bd.turn else 'b', 'q': f"{name}: after {mvs}, {mover} plays {no}{dots}{x['bad']}. How do you punish it?", 'ok': x['ok'], 'best': x['line'][0],
                     'why': f"{x['line'][0]} is the answer. Best line: {' '.join(x['line'])}. A player rated about 1200 is expected to play {x['bad']} here in {x['p']:.2f}% of games; {x['should']} was right.", 'hint': 'What does his last move leave without a guard, or let you attack with time won?'}
                bd2 = chess.Board(fen); last = chess.Board(); [last.push_san(s) for s in x['m']]; t['last'] = last.parse_san(x['bad']).uci(); l['tasks'].append(t)
        if not l['tasks']: print('LEFT OUT (no data yet):', l['id'])
    L[:] = [l for l in L if l['tasks']]
