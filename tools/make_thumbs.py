import asyncio, json, io
from playwright.async_api import async_playwright
from PIL import Image
OUT='/home/claude/my-chess-mentor/assets/thumbs'
FEN='r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 6 5'
CLOSE="(()=>{const b=window.mcm.board.b3; b.camera.clearViewOffset(); b.controls.enabled=false; b.camera.position.set(-0.4,2.6,6.4); b.camera.lookAt(0.6,0.7,2.4); b.camera.updateProjectionMatrix(); b.req();})()"
LOW="(()=>{const b=window.mcm.board.b3; b.camera.clearViewOffset(); b.controls.enabled=false; b.camera.position.set(0,3.2,11.5); b.camera.lookAt(0,1.2,0); b.camera.updateProjectionMatrix(); b.req();})()"
PH=('study_dusk','dark_modern','candle_hall','crystal_night','cafe_club','old_salon','jade_palace','brass_lounge'); PR={'study':0,'modernhome':1,'stonehall':2,'rainynight':3,'cafe':4,'salon':5,'palace':6,'lodge':7}; PF=('boxwood','steel','marblegold','crystalnight','rosewood','redbone','jade','brass'); PB=('walnutmaple','blackstone','marblegold','darkglass','rosewoodash','mahogany','greenmarble','oakbrass')
SEAT="(()=>{const b=window.mcm.board.b3; b.camera.clearViewOffset(); b.nudge=()=>{}; b.controls.enabled=false; b.camera.position.set(1.2,2.9,10.2); b.camera.lookAt(0.2,0.9,0); b.camera.updateProjectionMatrix(); b.target.set(0.2,0.9,0); b.req();})()"
BASE={'style':'staunton','set':'classic','board':'walnut','scene':'dark','highlight':'off','cam':'player'}
JOBS=[]
from_styles=json.loads(open('/home/claude/catalog.json').read())
import sys
ONLY=sys.argv[1] if len(sys.argv)>1 else None
for t in from_styles['themes']: JOBS.append(('theme',t,{'theme':t},SEAT if t in PH else None))
for s in from_styles['styles']: JOBS.append(('style',s,{**BASE,'style':s,**({'set':'rosewood','board':'rosewoodash','scene':'cafe'} if s in ('tall','club') else {'board':'walnut'})},CLOSE))
for f in from_styles['finishes']: JOBS.append(('finish',f,{**BASE,'set':f,'board':'neon' if f=='neon' else PB[PF.index(f)] if f in PF else 'marble','scene':list(PR)[PF.index(f)] if f in PF else 'dark'},CLOSE))
for b in from_styles['boards']: JOBS.append(('board',b,{**BASE,'board':b,'cam':'top','scene':list(PR)[PB.index(b)] if b in PB else 'dark'},None))
for sc in from_styles['scenes']:
  if sc in PR: JOBS.append(('scene',sc,{**BASE,'scene':sc,'set':PF[PR[sc]],'board':PB[PR[sc]]},SEAT))
  else: JOBS.append(('scene',sc,{**BASE,'scene':sc,'board':'walnut' if sc not in ('dark','neonstudio','courtyardnight') else 'neon','set':'classic' if sc not in ('dark','neonstudio','courtyardnight') else 'neon'},LOW))
if ONLY: JOBS=[j for j in JOBS if f'{j[0]}_{j[1]}' in ONLY.split(',')]
JOBS=[('skip','a',{'theme':'grandmaster'},None),('skip','b',{'theme':'royal'},None)]+JOBS   # the first pictures come before everything is loaded: throw them away
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg=await b.new_page(viewport={'width':1366,'height':900}, device_scale_factor=1)
        await pg.add_init_script("localStorage.setItem('mcm.board.v1', JSON.stringify({quality:'high',lookV:2}));localStorage.setItem('mcm.guide.v1','{\"seen\":true}')")
        await pg.goto('http://localhost:8765/index.html'); await pg.wait_for_function('window.mcm && window.mcm.board.is3d', timeout=90000)
        await pg.evaluate(f"window.mcm.board.set({{fen:'{FEN}'}})")
        el=await pg.query_selector('.bbox')
        for kind,id,opts,cam in JOBS:
            await pg.evaluate(f"window.mcm.board.update({json.dumps(opts)})")
            await pg.wait_for_function('!document.querySelector(".bbox").classList.contains("loading3d")', timeout=120000)
            await pg.evaluate("(()=>{const b=window.mcm.board.b3; b.controls.enabled=b.fine; b.target.set(0,0,0.3); b.place(false);})()")
            if cam: await pg.evaluate(cam)
            await pg.wait_for_timeout(9000 if id in PH+PF+PB+('tall','club') or id in PR else 1200)
            im=Image.open(io.BytesIO(await el.screenshot())).convert('RGB'); w,h=im.size
            ch=int(w*0.62); top=int(h*0.16) if not cam else int((h-ch)/2)
            im=im.crop((int(w*0.0),top,w,top+ch)).resize((336,210),Image.LANCZOS)
            if kind=='skip': continue
            im.save(f'{OUT}/{kind}_{id}.webp','WEBP',quality=80); print(kind,id)
        await b.close()
asyncio.run(main())
