"""Build data/opening_traps.json: famous opening traps to set and to avoid (Train > Openings > Traps).

The move orders are classic, public chess knowledge; every word of text is written for the app. This script checks each
one with the Stockfish that ships with the app: all moves are legal, the "slip" really loses at least MIN_LOSS pawns
against the best move, and the better move shown is the engine's own choice (or within 0.30 of it).
A trap: (id, name, openings, side that sets it, moves, index of the slip, idea, how to avoid it, notes by half-move, better).
A note's key is the move it belongs to. When the same move is played twice (...Nxd5 after Nxd5), say which: 'Nxd5@10' is the
move with index 10 (0 = White's first move). The build stops on a key that could mean two moves.
Run: python3 tools/build_traps.py   (needs python-chess and node)
"""
import json, os
import chess, chess.engine

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ENGINE = ['node', os.path.join(ROOT, 'vendor/stockfish/stockfish-19-lite-single.js')]
DEPTH, MIN_LOSS = 18, 90
T = []
def trap(id, name, openings, side, moves, slip, idea, avoid, notes, better=None):
    T.append(dict(id=id, name=name, openings=openings, side=side, moves=moves.split(), slip=slip, idea=idea, avoid=avoid, notes=notes, better=better))

trap('fools-mate', "Fool's mate", [], 'b', 'f3 e5 g4 Qh4#', 'g4', "The fastest mate in chess: White opens the diagonal from h4 to e1 and has nothing to put in the way.",
     "Do not push the f- and g-pawns early: they guard your king.", {'f3': 'Opens the diagonal to the king and takes f3 from the knight.', 'Qh4#': 'No piece can block on f2 or g3 and the king has no square.'})
trap('scholars-mate', "Scholar's mate", ["Bishop's Opening", "King's Pawn Game"], 'w', 'e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7#', 'Nf6', "Queen and bishop both look at f7, the square only the king defends.",
     "See the threat to f7 first. 3...g6 stops it and chases the queen; ...Nf6 comes next with time won.", {'Qh5': 'Two threats at once: Qxe5+ and Qxf7 mate.', 'Nf6': 'Attacks the queen but forgets f7.', 'Qxf7#': 'The bishop on c4 protects the queen, so the king cannot take.'})
trap('legal', "Légal's mate", ['Philidor Defense', 'Italian Game'], 'w', 'e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6 Nxe5 Bxd1 Bxf7+ Ke7 Nd5#', 'Bxd1', "The knight is pinned to the queen, and moves anyway: three small pieces mate the king.",
     "Before you take a queen that is offered, look at the checks. 5...dxe5 costs a pawn, not the king.", {'Bg4': 'Pins the knight to the queen. A pin to the queen can be broken; a pin to the king cannot.', 'Nxe5': 'Ignores the pin. If Black takes the queen, White mates.', 'Bxf7+': 'The only square left is e7.', 'Nd5#': 'Both knights and the bishop cover every square around the king.'})
trap('fried-liver', 'The Fried Liver attack', ['Italian Game: Two Knights Defense'], 'w', 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7 Kxf7 Qf3+ Ke6 Nc3', 'Nxd5', "White gives a knight to drag the king into the centre, where every piece can reach it.",
     "Do not take back on d5. 5...Na5 hits the bishop and gives Black good play for the pawn.", {'Ng5': 'Two attackers on f7: knight and bishop.', 'd5': 'The right defence: closes the bishop\'s diagonal.', 'Nxf7': 'A fork of queen and rook, so the king must take.', 'Qf3+': 'Check and an attack on d5: the king has to come out to e6 to keep the knight.', 'Nc3': 'A third attacker on the pinned knight. The king will not find peace.'})
trap('shilling', 'The Blackburne Shilling trap', ['Italian Game'], 'b', 'e4 e5 Nf3 Nc6 Bc4 Nd4 Nxe5 Qg5 Nxf7 Qxg2 Rf1 Qxe4+ Be2 Nf3#', 'Nxf7', "Black leaves e5 hanging on purpose. The greedy knight goes for f7 and the white king is mated in his own house.",
     "The pawn on e5 is bait. Simply castle or play Nxd4. If you did take it, give up the bishop with Bxf7+ rather than going on with the knight.", {'Nd4': 'A bad move with a point: it hopes you take on e5.', 'Qg5': 'Attacks the knight and g2 together.', 'Nxf7': 'Forks queen and rook, and misses what is coming.', 'Qxe4+': 'Now the bishop has to block and shuts in its own king.', 'Nf3#@13': 'A smothered mate: the king\'s own pieces take away every square.'})
trap('noahs-ark', "Noah's Ark trap", ['Ruy Lopez'], 'b', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 d6 d4 b5 Bb3 Nxd4 Nxd4 exd4 Qxd4 c5 Qd5 Be6 Qc6+ Bd7 Qd5 c4', 'Qxd4', "Black's pawns walk forward with time won on the queen and close the door on the b3 bishop.",
     "Do not take back on d4 with the queen. 8.Bd5 or 8.c3 keeps the bishop safe.", {'b5': 'Pushes the bishop to b3.', 'Qxd4': 'Natural, and it lets the pawns come with tempo.', 'c5': 'Hits the queen.', 'Be6': 'Hits her again, defending against Qxa8.', 'c4': 'The bishop on b3 has no way out.'})
trap('mortimer', 'The Mortimer trap', ['Ruy Lopez: Berlin Defense', 'Ruy Lopez'], 'b', 'e4 e5 Nf3 Nc6 Bb5 Nf6 d3 Ne7 Nxe5 c6 Bc4 Qa5+ Nc3 Qxe5', 'Nxe5', "Black steps back with the knight and offers e5. After ...c6 the queen check on a5 picks up a piece.",
     "Do not take the bait. 5.Nc3 or 5.O-O develops, and Black has only lost time with the knight.", {'Ne7': 'Looks like a blunder of the e5 pawn.', 'c6': 'Attacks the bishop and opens the way to a5.', 'Qa5+': 'A fork: king and knight.', 'Qxe5': 'A clean knight up.'})
trap('fishing-pole', 'The Fishing Pole', ['Ruy Lopez: Berlin Defense', 'Ruy Lopez'], 'b', 'e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Ng4 h3 h5 hxg4 hxg4 Ne1 Qh4 f3 g3 d4 Qh1#', 'hxg4', "Black offers a knight on g4. Taking it opens the h-file straight at the castled king.",
     "Leave the knight alone: 6.d3 or 6.c3 and develop. It achieves nothing on g4 if you do not take.", {'Ng4': 'Moves a developed knight again, only to provoke h3.', 'h5': 'The point: if you take, the rook comes alive.', 'hxg4@11': 'Opens the file for the h8 rook.', 'Qh4': 'Threatens mate on h1 or h2.', 'g3': 'Closes the last way out: the king cannot run to f2.', 'Qh1#': 'The rook on h8 protects the queen.'})
trap('marshall-petrov', 'The copycat trap', ["Petrov's Defense"], 'w', 'e4 e5 Nf3 Nf6 Nxe5 Nxe4 Qe2 Nf6 Nc6+ Qe7 Nxe7', 'Nf6', "Black copies White's moves one time too many and loses the queen to a discovered check.",
     "Kick the knight first with 3...d6, and only then take on e4.", {'Nxe4': 'Copying White. The e-file is now open between the queens and kings.', 'Nf6@7': 'Saves the knight and forgets the e-file.', 'Nc6+': 'The knight uncovers check from the queen and attacks the black queen.'})
trap('halosar', 'The Halosar trap', ['Blackmar-Diemer Gambit'], 'w', 'd4 d5 e4 dxe4 Nc3 Nf6 f3 exf3 Qxf3 Qxd4 Be3 Qb4 O-O-O Bg4 Nb5 Bxf3 Nxc7#', 'Bxf3', "White castles into an attack and leaves the queen hanging. If Black takes, the knight mates.",
     "A queen left hanging is a question: what is the threat? Here it is Nxc7 mate, so cover c7 first.", {'Qxd4': 'A second pawn, at the cost of time.', 'O-O-O': 'The rook lands on the d-file: d8 is no longer safe for the king.', 'Bg4': 'Looks like it wins the queen or the rook.', 'Nb5': 'Lets the queen go: c7 is what matters.', 'Nxc7#': 'The rook on d1 covers d7 and d8.'})
trap('elephant', 'The Elephant trap', ["Queen's Gambit Declined"], 'b', 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Nbd7 cxd5 exd5 Nxd5 Nxd5 Bxd8 Bb4+ Qd2 Bxd2+ Kxd2 Kxd8', 'Nxd5', "White thinks the f6 knight is pinned to the queen. It takes anyway, and a bishop check wins the queen back with interest.",
     "The pin is not real while ...Bb4+ is there. Develop with e3 and the pressure stays.", {'Nbd7': 'Seems to leave d5 undefended.', 'Nxd5@10': 'Counts on the pin, and misses the check on b4.', 'Bb4+': 'The only way to block is with the queen.', 'Kxd8': 'Black has won a piece for a pawn.'})
trap('lasker', 'The Lasker trap', ["Queen's Gambit Declined: Albin Countergambit"], 'b', 'd4 d5 c4 e5 dxe5 d4 e3 Bb4+ Bd2 dxe3 Bxb4 exf2+ Ke2 fxg1=N+ Rxg1 Bg4+ Ke1 Qxd1+', 'Bxb4', "The famous promotion to a knight: a queen on g1 would not do it, the knight gives check.",
     "Do not play an early e3 against the d4 pawn; 4.Nf3 is correct. If you did, take on e3 with the f-pawn, not on b4.", {'d4@5': 'This pawn is the whole point of the gambit.', 'e3': 'Natural, and the start of the trouble.', 'Bxb4': 'Wins a bishop and loses the game.', 'exf2+': 'The king cannot take: the queen on d1 would fall.', 'fxg1=N+': 'Check with a new knight: the king has no time to breathe.', 'Bg4+': 'A skewer: behind the king stands the queen.'})
trap('rubinstein', 'The Rubinstein trap', ["Queen's Gambit Declined"], 'w', 'd4 d5 Nf3 Nf6 c4 e6 Bg5 Nbd7 e3 Be7 Nc3 O-O Rc1 Re8 Qc2 a6 cxd5 exd5 Bd3 c6 O-O Ne4 Bf4 f5 Nxd5 cxd5 Bc7', 'f5', "After the pawn on d5 is lured away the bishop lands on c7 and the queen has no square. A strong player fell into it twice.",
     "Before you support the knight with ...f5, ask who guards d5. 12...Ndf6 adds a guard to d5 and keeps everything together.", {'Ne4': 'The usual freeing jump.', 'Bf4': 'Keeps the bishop and eyes c7.', 'f5': 'Supports the knight and forgets d5.', 'Nxd5': 'The point: if Black takes, c7 opens.', 'Bc7': 'The queen is trapped in her own camp.'})
trap('siberian', 'The Siberian trap', ['Sicilian Defense: Smith-Morra Gambit'], 'b', 'e4 c5 d4 cxd4 c3 dxc3 Nxc3 Nc6 Nf3 e6 Bc4 Qc7 O-O Nf6 Qe2 Ng4 h3 Nd4 Nxd4 Qh2#', 'h3', "Queen and knight aim at h2. The natural h3 lets the other knight in with a double threat.",
     "Do not kick the knight. 9.Rd1 stops ...Nd4, which is the real threat.", {'Qc7': 'Looks quietly down the diagonal to h2.', 'Ng4': 'Now h2 is attacked twice.', 'h3': 'Chases a knight that is not going to move.', 'Nd4': 'Hits the queen and removes the only defender of h2, the knight on f3.', 'Qh2#': 'The g4 knight protects the queen.'})
trap('magnus-smith', 'The Magnus Smith trap', ['Sicilian Defense'], 'w', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 Nc6 Bc4 g6 Nxc6 bxc6 e5 dxe5 Bxf7+ Kxf7 Qxd8', 'dxe5', "White opens the d-file and pulls the king away from the queen it protects.",
     "After e5 do not open the d-file. 8...Ng4 keeps everything protected.", {'g6': 'Mixing the Dragon with this move order is what allows the trick.', 'Nxc6': 'First the exchange...', 'e5': '...then the pawn push that offers a pawn to open the d-file.', 'Bxf7+': 'The king has to leave d8 without a guard.', 'Qxd8': 'A queen for a bishop.'})
trap('englund', 'The Englund trap', ['Englund Gambit'], 'b', 'd4 e5 dxe5 Nc6 Nf3 Qe7 Bf4 Qb4+ Bd2 Qxb2 Bc3 Bb4 Qd2 Bxc3 Qxc3 Qc1#', 'Bc3', "The queen looks trapped on b2. The bishop that comes to punish her gets pinned, and she mates on c1.",
     "Do not attack the queen with the bishop. 6.Nc3 develops, protects everything and leaves White much better.", {'Qe7': 'Attacks e5, and prepares the check on b4.', 'Qb4+': 'King, bishop and b2 at once.', 'Bc3': 'Seems to win the queen and the rook is safe... for one move.', 'Bb4': 'Pins the bishop to the king.', 'Qc1#': 'The back rank is empty except for the king.'})
trap('kieninger', 'The Kieninger trap', ['Indian Defense: Budapest Gambit'], 'b', 'd4 Nf6 c4 e5 dxe5 Ng4 Bf4 Nc6 Nf3 Bb4+ Nbd2 Qe7 a3 Ngxe5 axb4 Nd3#', 'axb4', "Black leaves the bishop hanging. The e-pawn is pinned by the queen on e7, so the knight on d3 cannot be taken.",
     "First deal with the knight: 8.Nxe5 Nxe5 9.e3, and only then the bishop.", {'Qe7': 'Attacks e5, and lines up with the king on e1.', 'a3': 'Asks the bishop what it wants.', 'Ngxe5': 'Ignores the question.', 'axb4': 'Takes the bishop and allows mate.', 'Nd3#': 'The e2 pawn is pinned and the king\'s own pieces fill every square.'})
trap('caro-smothered', 'The Caro-Kann smothered mate', ['Caro-Kann Defense', 'Caro-Kann Defense: Classical Variation'], 'w', 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nd7 Qe2 Ngf6 Nd6#', 'Ngf6', "The queen on e2 pins the e7 pawn to the king. One natural developing move and it is mate in six.",
     "When the queen comes to e2, look at the e-file. 5...Ndf6 gives the king air on d7.", {'Nd7': 'Prepares ...Ngf6 without doubled pawns: a main line.', 'Qe2': 'Odd-looking: it blocks the bishop, and it pins e7.', 'Ngf6': 'The move Black wanted to play all along.', 'Nd6#': 'The e7 pawn cannot take. The king is walled in.'})
trap('owen-mate', "The Owen's Defence mate", ['Owen Defense'], 'w', 'e4 b6 d4 Bb7 Bd3 f5 exf5 Bxg2 Qh5+ g6 fxg6 Nf6 gxh7+ Nxh5 Bg6#', 'Nf6', "White lets the rook on h1 go and opens the light squares around the black king.",
     "Do not open your own king with ...f5. If it is already there, 6...Bg7 gives the king a square on f8.", {'f5': 'Goes for the g2 pawn through the long diagonal.', 'exf5': 'White lets it happen.', 'Bxg2': 'Wins the rook on h1, but the king is in the draught.', 'Qh5+': 'The only block is ...g6.', 'Nf6': 'Attacks the queen, and misses the pawn check.', 'gxh7+': 'A discovered check: the queen can go.', 'Bg6#': 'The king has no square.'})
trap('dutch-mate', 'The Dutch bishop hunt', ['Dutch Defense'], 'w', 'd4 f5 Bg5 h6 Bh4 g5 Bg3 f4 e3 h5 Bd3 Rh6 Qxh5+ Rxh5 Bg6#', 'Rh6', "Black chases the bishop with pawns and forgets that those pawns were the king's cover.",
     "Do not chase a piece by opening your own king. 2...g6 is a calm answer to 2.Bg5.", {'h6': 'Starts the chase.', 'g5': 'Every pawn move leaves a hole behind it.', 'f4': 'Shuts the bishop in, and opens the diagonal h5 to e8.', 'e3': 'Threatens Qh5 mate.', 'Qxh5+': 'Pulls the rook away from g6.', 'Bg6#': 'One bishop, one open diagonal.'})
trap('tennison', 'The Tennison queen trap', ['Zukertort Opening: Tennison Gambit', 'Scandinavian Defense'], 'w', 'e4 d5 Nf3 dxe4 Ng5 Nf6 d3 exd3 Bxd3 h6 Nxf7 Kxf7 Bg6+ Kxg6 Qxd8', 'h6', "A knight and a bishop are given to drag the king away from the queen on the open d-file.",
     "Do not ask the knight with ...h6. 5...Nc6 develops and covers d8.", {'d3': 'Opens the d-file. That is worth more to White than the pawn.', 'h6': 'A move that feels free, and is not.', 'Nxf7': 'Fork: the king must take.', 'Bg6+': 'A discovered attack on d8 with check.', 'Qxd8': 'The queen falls.'})
trap('french-queen', 'The French Advance queen trap', ['French Defense: Advance Variation'], 'w', 'e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 Bd3 cxd4 cxd4 Nxd4 Nxd4 Qxd4 Bb5+ Bd7 Qxd4', 'Nxd4', "The d4 pawn looks free. The bishop check on b5 uncovers the queen on d1.",
     "Put a piece on d7 first: after 7...Bd7 there is no check on b5 and d4 really is attacked.", {'Bd3': 'Leaves d4 with one defender too few, on purpose.', 'Nxd4@13': 'Counts attackers and defenders, not checks.', 'Bb5+': 'A discovered attack: the d-file opens onto the black queen.', 'Qxd4@18': 'The queen for a bishop.'})
trap('stafford-legal', 'The Stafford mate on f2', ["Petrov's Defense: Stafford Gambit"], 'b', 'e4 e5 Nf3 Nf6 Nxe5 Nc6 Nxc6 dxc6 d3 Bc5 Bg5 Nxe4 Bxd8 Bxf2+ Ke2 Bg4#', 'Bg5', "White pins the knight to the queen. The knight moves anyway: the same idea as Légal's mate, for Black.",
     "Do not play Bg5 here. 6.Be2 or 6.c3 is calm and keeps the extra pawn.", {'Nc6': 'The Stafford Gambit: a pawn for quick piece play.', 'Bc5': 'Points at f2.', 'Bg5': 'Pins the knight, or so it seems.', 'Nxe4': 'Leaves the queen. dxe4 loses to ...Bxf2+ and the white queen falls.', 'Bxf2+': 'The king has one square.', 'Bg4#': 'Three black pieces and no way out.'})
trap('qga-greedy', 'Holding on to the c4 pawn', ["Queen's Gambit Accepted"], 'w', 'd4 d5 c4 dxc4 e3 b5 a4 c6 axb5 cxb5 Qf3', 'c6', "Black tries to keep the gambit pawn. The queen on f3 attacks the rook in the corner along the open diagonal.",
     "Let the pawn go. Black should use the time to develop with ...Nf6 and ...e6.", {'e3': 'Opens the bishop towards c4.', 'b5': 'Holds on to the pawn.', 'a4': 'Attacks the chain at its base.', 'c6': 'Supports b5 and opens the long diagonal for White later.', 'axb5': 'Opens the a-file and removes the c6 pawn.', 'Qf3': 'The rook on a8 cannot be saved without losing a piece.'})
trap('alekhine-knight', 'The Alekhine Defence knight hunt', ['Alekhine Defense'], 'w', 'e4 Nf6 e5 Ne4 d3 Nc5 d4 Ne4 f3 Ng5 Bxg5', 'Ne4', "A knight alone in the enemy camp runs out of squares.",
     "After 2.e5 the knight belongs on d5. If it did go to e4, 4...Ne6 is the way out: going back to e4 loses it.", {'e5': 'Chases the knight. The normal answer is 2...Nd5.', 'Ne4@3': 'Too far forward: no friend covers it.', 'd3': 'Hits the knight.', 'd4': 'Again.', 'f3': 'And now it has nowhere good to go.', 'Bxg5': 'A whole piece.'})
trap('caro-h4', 'The Caro-Kann Advance: the bishop runs out of squares', ['Caro-Kann Defense: Advance Variation', 'Caro-Kann Defense'], 'w', 'e4 c6 d4 d5 e5 Bf5 h4 e6 g4 Be4 f3 Bg6 h5', 'e6', "White's h-pawn takes the bishop's way home. The natural ...e6 closes the other one.",
     "Give the bishop a square first: 4...h5 stops the pawns.", {'e5': 'Takes space. Black brings the bishop out before closing it in.', 'h4': 'Not an attack on the king: it aims at the bishop.', 'e6': 'What Black plays in every other line. Here it shuts the back door.', 'g4': 'Starts the hunt.', 'Be4': 'Attacks the rook, but the pawn move comes with tempo.', 'f3': 'Nowhere to hide except g6.', 'h5': 'The bishop is lost for a pawn.'})
trap('caro-qh5', 'The Two Knights trap: queen on h5', ['Caro-Kann Defense: Two Knights Attack', 'Caro-Kann Defense'], 'w', 'e4 c6 Nc3 d5 Nf3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Ne5 Bh7 Qh5 g6 Bc4 gxh5 Bxf7#', 'gxh5', "In the Two Knights the f3 knight reaches e5 in one jump. That makes 4...Bf5, good in the Classical line, a mistake here.",
     "Against the Two Knights play 4...Nf6 or 4...Bg4, not 4...Bf5. If it has gone this far, leave the queen alone: 9...e6 closes the diagonal to f7.", {'Nf3': 'The Two Knights: both knights out before the d-pawn.', 'Bf5': 'Copies the Classical line. The difference is the knight on f3.', 'h4': 'Threatens to trap the bishop with h5.', 'Ne5': 'Attacks the bishop and looks at f7.', 'Qh5': 'Threatens mate on f7.', 'g6': 'Stops the mate and attacks the queen. White does not mind.', 'Bc4': 'Leaves the queen where she is: f7 is worth more.', 'gxh5': 'A queen for free, and mate next move.', 'Bxf7#': 'Knight and bishop are enough.'})
trap('scandi-peru', 'The queen sacrifice against castling long', ['Scandinavian Defense'], 'w', 'e4 d5 exd5 Qxd5 Nc3 Qa5 d4 c6 Nf3 Bg4 Bf4 e6 h3 Bxf3 Qxf3 Bb4 Be2 Nd7 a3 O-O-O axb4 Qxa1+ Kd2 Qxh1 Qxc6+ bxc6 Ba6#', 'O-O-O', "White lets both rooks go. The queen gives herself on c6 and two bishops mate on crossing diagonals.",
     "Do not castle into two open diagonals, one to a6 and one to c7. Trade on c3 first.", {'Qa5': 'The main square for the queen in this opening.', 'Bb4': 'Pins the knight.', 'a3': 'Asks the bishop. Black thinks the a-pawn is pinned to the rook.', 'O-O-O': 'Looks active, and it is the losing move.', 'axb4': 'Gives the rook on a1...', 'Qxh1': '...and the other one too.', 'Qxc6+': 'Opens the b-file side: the pawn must take.', 'Ba6#': 'The bishop on f4 covers b8 and c7, the one on a6 gives mate.'})
trap('ponz-d6', 'The Ponziani check on b5', ['Ponziani Opening'], 'w', 'e4 e5 Nf3 Nc6 c3 Nf6 d4 Nxe4 d5 Ne7 Nxe5 d6 Bb5+ c6 dxc6 bxc6 Nxc6', 'd6', "Black kicks the knight on e5 before the king is safe. The bishop check on b5 tears the queenside open.",
     "In the main line 6...Ng6 challenges the knight without opening the king.", {'d5': 'Chases the knight from c6.', 'Nxe5': 'Material is level again.', 'd6': 'Attacks the knight, and opens the diagonal from b5 to e8.', 'Bb5+': 'The answer to a pawn that attacks: a check.', 'dxc6': 'Opens the b-file and the long diagonal.', 'Nxc6': 'Wins a pawn with discovered threats.'})


def main():
    eng = chess.engine.SimpleEngine.popen_uci(ENGINE, timeout=60); out = []; bad = 0
    cf = os.path.join(ROOT, 'tools', '.trap_evals.json'); C = json.load(open(cf)) if os.path.exists(cf) else {}
    def ev(b, color, mv=None):
        k = f'{b.fen()}|{color}|{mv}'
        if k in C: return C[k][0], chess.Move.from_uci(C[k][1]) if C[k][1] else None
        r = ev0(b, color, mv); C[k] = [r[0], r[1].uci() if r[1] else None]; json.dump(C, open(cf, 'w')); return r
    def ev0(b, color, mv=None):
        i = eng.analyse(b, chess.engine.Limit(depth=DEPTH), root_moves=[mv] if mv else None)
        return i['score'].pov(color).score(mate_score=10000), (i.get('pv') or [None])[0]
    for t in T:
        b = chess.Board(); sans = []; at = None; loser = chess.BLACK if t['side'] == 'w' else chess.WHITE
        for i, s in enumerate(t['moves']):
            try: mv = b.parse_san(s)
            except Exception as e: print('ILLEGAL', t['id'], i, s, e); bad += 1; break
            if s == t['slip'] and b.turn == loser: at = i
            sans.append(b.san(mv)); b.push(mv)
        else:
            if at is None: print('NO SLIP', t['id']); bad += 1; continue
            p = chess.Board(); [p.push_san(s) for s in sans[:at]]
            best, bm = ev(p, loser); after, _ = ev(p, loser, p.parse_san(sans[at])); loss = best - after
            bs, note = p.san(bm), ''
            if t['better']:
                v, _ = ev(p, loser, p.parse_san(t['better']))
                if best - v > 30: print('BETTER WEAK', t['id'], t['better'], v, 'engine', bs, best)
                else: bs = t['better']
            end, _ = ev(b, loser) if not b.is_game_over() else (-10000, None)
            # every move of the side that sets the trap after the slip must be good (no move throws the win away)
            q = chess.Board(); worst = 0
            for i, s in enumerate(sans):
                if i > at and q.turn != loser:
                    x, xm = ev(q, not loser); y, _ = ev(q, not loser, q.parse_san(s))
                    if x < 9000 and x - y > 60: print('  weak follow-up', t['id'], s, y, 'best', q.san(xm), x); worst = 1
                q.push_san(s)
            strip = lambda x: x.replace('+', '').replace('#', ''); notes = [''] * len(sans)
            for k, v in t['notes'].items():
                name, _, idx = k.partition('@')
                hits = [int(idx)] if idx else [i for i, x in enumerate(sans) if x == name] or [i for i, x in enumerate(sans) if strip(x) == strip(name)]
                if not idx and len([i for i, x in enumerate(sans) if strip(x) == strip(name)]) > 1: hits = []
                if len(hits) != 1 or strip(sans[hits[0]]) != strip(name): print('NOTE KEY', t['id'], k, 'is not exactly one move'); bad += 1; continue
                notes[hits[0]] = v
            print(f"{t['id']:18} slip {sans[at]:7} best {bs:6} {best:6} -> {after:6} loss {loss:6} end {end}{'  MATE' if b.is_checkmate() else ''}{'   <<< SMALL' if loss < MIN_LOSS else ''}")
            out.append({'id': t['id'], 'name': t['name'], 'openings': t['openings'], 'side': t['side'], 'moves': sans, 'slip': at, 'better': bs, 'before': best, 'after': after,
                        'end': 'mate' if b.is_checkmate() else end, 'idea': t['idea'], 'avoid': t['avoid'], 'notes': notes})
    eng.quit()
    txt = json.dumps(out, ensure_ascii=False); assert '\u2014' not in txt and '\u2013' not in txt
    if bad: raise SystemExit(f'{bad} problems')
    json.dump({'_about': 'Built by tools/build_traps.py. before/after: centipawns for the side that falls into the trap (Stockfish 19 lite, depth %d), with the better move and with the slip.' % DEPTH, 'traps': out},
              open(os.path.join(ROOT, 'data', 'opening_traps.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
    print(len(out), 'traps')


main()
