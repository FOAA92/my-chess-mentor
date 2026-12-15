import zstandard, io, csv, random, json, os, collections
random.seed(15)
THEMES=['mateIn1','mateIn2','mateIn3','mateIn4','fork','pin','skewer','hangingPiece','discoveredAttack','doubleCheck','sacrifice','deflection','attraction','backRankMate','smotheredMate','trappedPiece','xRayAttack','interference','intermezzo','capturingDefender','clearance','zugzwang','exposedKing','kingsideAttack','queensideAttack','promotion','advancedPawn','defensiveMove','quietMove','endgame','rookEndgame','pawnEndgame','queenEndgame','bishopEndgame','knightEndgame','opening','middlegame','short','long','veryLong','oneMove','crushing','advantage','equality','mate','enPassant','castling','underPromotion','anastasiaMate','arabianMate','bodenMate','doubleBishopMate','dovetailMate','hookMate']
TI={t:i for i,t in enumerate(THEMES)}
BAND=200; per_band=560; keep_pool=4000
pools=collections.defaultdict(list); seen=collections.Counter()
focus=['fork','pin','skewer','hangingPiece','discoveredAttack','mateIn1','mateIn2','mateIn3','backRankMate','sacrifice','deflection','attraction','trappedPiece','endgame','rookEndgame','pawnEndgame','promotion','defensiveMove','quietMove','zugzwang','smotheredMate','doubleCheck','xRayAttack','intermezzo','capturingDefender','opening']
theme_pool=collections.defaultdict(list)
dctx=zstandard.ZstdDecompressor()
with open('lichess_db_puzzle.csv.zst','rb') as fh:
    rd=csv.reader(io.TextIOWrapper(dctx.stream_reader(fh),encoding='utf-8'))
    head=next(rd); n=0
    for row in rd:
        n+=1
        pid,fen,moves,rating,rd_,pop,plays,themes=row[:8]
        rating=int(rating); 
        if int(rd_)>80 or int(pop)<85 or int(plays)<400 or rating<400 or rating>=2600: continue
        b=(rating//BAND)*BAND; seen[b]+=1
        rec=[pid,fen,moves,rating,[TI[t] for t in themes.split() if t in TI]]
        pl=pools[b]
        if len(pl)<keep_pool: pl.append(rec)
        else:
            j=random.randrange(seen[b])
            if j<keep_pool: pl[j]=rec
        for t in themes.split():
            if t in focus and 800<=rating<2100:
                tp=theme_pool[t]
                if len(tp)<300: tp.append(rec)
                elif random.random()<0.02: tp[random.randrange(300)]=rec
print('rows',n)
chosen={}
for b,pl in pools.items():
    random.shuffle(pl)
    for r in pl[:per_band]: chosen[r[0]]=r
for t,tp in theme_pool.items():
    for r in tp[:120]: chosen[r[0]]=r
by=collections.defaultdict(list)
for r in chosen.values(): by[(r[3]//BAND)*BAND].append(r)
OUT='/home/claude/my-chess-mentor/data/puzzles'; os.makedirs(OUT,exist_ok=True)
index={'version':1,'source':'Lichess puzzle database (CC0), database.lichess.org, sampled 2026-12-15','themes':THEMES,'bands':{}}
for b,rs in sorted(by.items()):
    rs.sort(key=lambda r:r[3]); json.dump(rs,open(f'{OUT}/band_{b}.json','w'),separators=(',',':'))
    index['bands'][b]=len(rs)
tc=collections.Counter(t for r in chosen.values() for t in r[4])
index['themeCounts']={THEMES[i]:c for i,c in tc.items()}
json.dump(index,open(f'{OUT}/index.json','w'),separators=(',',':'),indent=None)
print(len(chosen), index['bands'])
print(sorted(index['themeCounts'].items(), key=lambda x:-x[1])[:40])
