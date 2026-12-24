# Walk every tour of the guide like a person: press what is lit, on desktop and phone size. Needs Playwright and a local server.
# python3 -m http.server 8765 (in the repo), then: python3 tools/walk_guide.py [desktop,phone] [folder for pictures]
import sys,os,glob
from playwright.sync_api import sync_playwright
ARGS=['--ignore-gpu-blocklist']
def start(p,kind='desktop'):
    b=p.chromium.launch(args=ARGS)
    c=b.new_context(viewport={'width':1600,'height':900} if kind=='desktop' else {'width':390,'height':844},device_scale_factor=1,has_touch=kind!='desktop',is_mobile=kind!='desktop',service_workers='block')
    pg=c.new_page(); log=[]
    pg.on('console',lambda m: log.append(m.text) if m.type=='error' else None); pg.on('pageerror',lambda e: log.append('PAGEERR '+str(e)))
    return b,pg,log

KIND = (sys.argv[1] if len(sys.argv) > 1 else 'desktop,phone').split(','); SHOT = sys.argv[2] if len(sys.argv) > 2 else ''
if SHOT: os.makedirs(SHOT, exist_ok=True)
Q="""()=>{const s=mcm.guide.state,c=document.querySelector('.gd-card'),r=document.querySelector('.gd-ring').getBoundingClientRect(),k=c.getBoundingClientRect();const o=Math.max(0,Math.min(r.right,k.right)-Math.max(r.left,k.left))*Math.max(0,Math.min(r.bottom,k.bottom)-Math.max(r.top,k.top));return {tour:s.tour,i:s.i,do:s.step&&s.step.do,t:c.querySelector('h3')?.textContent,lost:!!c.dataset.lost,ring:[r.left,r.top,r.width,r.height].map(Math.round),card:[k.left,k.top,k.right,k.bottom].map(Math.round),over:Math.round(o/(r.width*r.height+1)*100),vis:getComputedStyle(document.querySelector('.gd-ring')).opacity,end:document.querySelector('.gd').classList.contains('end'),off:k.left<0||k.top<0||k.right>innerWidth+1||k.bottom>innerHeight+1}}"""
with sync_playwright() as p:
    for kind in KIND:
        b,pg,log=start(p,kind); pg.goto('http://localhost:8765/'); pg.evaluate("localStorage.clear();localStorage.setItem('mcm.board.v1',JSON.stringify({mode:'2d',modeChosen:true}))"); pg.reload(); pg.wait_for_function('window.mcm&&mcm.guide'); pg.wait_for_timeout(1500)
        print(kind,'welcome open',pg.evaluate("mcm.guide.state.hub"))
        ids=pg.evaluate("[...document.querySelectorAll('[data-tour]')].map(x=>x.dataset.tour)")
        for id in ids:
            pg.evaluate("()=>{if(!mcm.guide.state.hub)mcm.guide.open()}"); pg.click(f'[data-tour="{id}"]'); prev=None
            for n in range(14):
                pg.wait_for_timeout(700)
                s=pg.evaluate(Q)
                if s['end']: print('  ',id,'finished after',n,'steps'); break
                for w in range(30):
                    if s['vis']!='0' and s['ring'][2]>4: break
                    pg.wait_for_timeout(300); s=pg.evaluate(Q)
                bad=[k for k in ('lost','off') if s[k]]+(['COVERED %d%%'%s['over']] if s['over']>25 else [])+(['NO TARGET'] if s['ring'][2]<=4 else [])+(['SAME STEP'] if prev==(s['tour'],s['i']) else [])
                print('  ',id,s['i']+1,s['t'],s['do'],s['ring'],bad or ''); prev=(s['tour'],s['i'])
                if SHOT: pg.screenshot(path=f"{SHOT}/{kind}_{id}_{s['i']+1}.png")
                x,y,w,h=s['ring']; cx,cy=x+w/2,y+h/2
                if s['do']=='click': (pg.mouse.click if kind=='desktop' else pg.touchscreen.tap)(cx,cy)
                elif s['do']=='move':
                    for sq in ('e2','e4'):
                        q=pg.evaluate("s=>{const b=mcm.board;if(b.is3d){const r=b.b3.screenOf(s,b.b3.map[s]?0.62:0.02);return [r.x,r.y]}const r=document.getElementById('board').getBoundingClientRect(),k=r.width/8;return [r.left+(s.charCodeAt(0)-97+.5)*k,r.top+(8-s[1]+.5)*k]}",sq); (pg.mouse.click if kind=='desktop' else pg.touchscreen.tap)(*q); pg.wait_for_timeout(500)
                    pg.wait_for_timeout(1500)
                else:
                    if id=='battle' and s['i']==0 : pg.click('.gd-card [data-g="next"]'); pg.wait_for_timeout(500)
                    pg.click('.gd-card [data-g="next"]')
            else: print('  ',id,'DID NOT FINISH')
            pg.wait_for_timeout(900)
            if SHOT and id=='first': pg.screenshot(path=f'{SHOT}/{kind}_end.png')
            pg.click('.gd-card [data-g="end"]')
        print(kind,'errors',log[:5],'done',pg.evaluate("Object.keys(mcm.guide.state.S.done).length")); pg.reload(); pg.wait_for_function('window.mcm&&mcm.guide'); pg.wait_for_timeout(800); print('second visit, welcome open:',pg.evaluate("mcm.guide.state.hub")); b.close()
