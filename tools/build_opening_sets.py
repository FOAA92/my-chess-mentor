# Builds public starter opening sets from the Lichess masters explorer (most played master moves).
import json, time, urllib.request, urllib.parse, heapq, chess, os, sys
CACHE='/home/claude/open/cache.json'; cache=json.load(open(CACHE)) if os.path.exists(CACHE) else {}
def explore(ucis):
    k=','.join(ucis)
    if k in cache: return cache[k]
    url='https://explorer.lichess.ovh/masters?'+urllib.parse.urlencode({'play':k,'moves':6,'topGames':0})
    for attempt in range(5):
        try:
            d=json.load(urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent':'MyChessMentor-builder/1.0 (github.com/FOAA92/my-chess-mentor)'}), timeout=30)); cache[k]=d; json.dump(cache,open(CACHE,'w')); time.sleep(1.1); return d
        except Exception as e:
            print('retry',e,file=sys.stderr); time.sleep(65 if '429' in str(e) else 5)
    raise SystemExit('explorer failed')
def build(name, side, root_san, max_lines=12, max_ply=16, min_games=40, min_share=0.12):
    b=chess.Board(); root=[]
    for s in root_san: m=b.parse_san(s); root.append(m.uci()); b.push(m)
    heap=[(-1.0, root)]; done=[]
    while heap and len(done)+len(heap) < max_lines*3:
        p,uc=heapq.heappop(heap); p=-p
        bd=chess.Board(); [bd.push_uci(u) for u in uc]
        d=explore(uc); tot=d['white']+d['draws']+d['black']
        if len(uc)>=max_ply or tot<min_games or not d['moves']:
            done.append((p,uc)); continue
        mine=(bd.turn==chess.WHITE)==(side=='w')
        if mine:
            heapq.heappush(heap,(-p, uc+[d['moves'][0]['uci']]))
        else:
            opts=[m for m in d['moves'] if (m['white']+m['draws']+m['black'])/tot>=min_share][:3] or d['moves'][:1]
            for m in opts:
                share=(m['white']+m['draws']+m['black'])/tot
                heapq.heappush(heap,(-p*share, uc+[m['uci']]))
    done+= [(-p,u) for p,u in heap]
    done.sort(key=lambda x:-x[0]); done=done[:max_lines]
    # each line must end on the repertoire side's move
    lines=[]
    for p,uc in done:
        bd=chess.Board(); san=[]
        for u in uc: mv=chess.Move.from_uci(u); san.append(bd.san(mv)); bd.push(mv)
        if (len(san)%2==1)!=(side=='w'):   # last move was the opponent's: add our top reply
            d=explore(uc)
            if d['moves']: mv=chess.Move.from_uci(d['moves'][0]['uci']); san.append(bd.san(mv)); bd.push(mv)
        lines.append({'moves':san,'share':round(p*100,2)})
    # names: show the moves after the root
    out=[]
    for l in lines:
        tail=l['moves'][len(root_san):]; start=len(root_san)
        label=' '.join((f"{(start+i)//2+1}." if (start+i)%2==0 else (f"{(start+i)//2+1}..." if i==0 else ''))+m for i,m in enumerate(tail[:6]))
        out.append({'name':label.replace('  ',' ').strip(),'moves':l['moves'],'note':f"Most played master moves (Lichess masters database, built 2026-12-15). This line covers {l['share']}% of master games from the start of the set."})
    return {'name':name,'color':side,'lines':out}
SETS=[('ponziani','Ponziani (White)','w',['e4','e5','Nf3','Nc6','c3']),
      ('caro-adv','Caro-Kann: Advance (White)','w',['e4','c6','d4','d5','e5']),
      ('caro-2n','Caro-Kann: Two Knights (White)','w',['e4','c6','Nc3','d5','Nf3']),
      ('alapin','Sicilian: Alapin (White)','w',['e4','c5','c3']),
      ('scandi','Scandinavian: 3.Nc3 (White)','w',['e4','d5','exd5','Qxd5','Nc3']),
      ('qgd','Queen\'s pawn: 1.d4 d5 (Black)','b',['d4','d5'])]
res=[]
for sid,name,side,root in SETS:
    s=build(name,side,root); s['id']=sid; s['source']='builtin'; res.append(s); print(sid,len(s['lines']),file=sys.stderr)
os.makedirs('/home/claude/my-chess-mentor/data',exist_ok=True)
json.dump({'version':1,'built':'2026-12-15','sets':res},open('/home/claude/my-chess-mentor/data/openings_builtin.json','w'),separators=(',',':'))
