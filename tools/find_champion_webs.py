# Finds the triangles left over from cutting the Champions' weapons free, and writes assets/champions/fixes.json.
# How: every fighter is posed in many moments of his own moves (js/fighter_motion.js); a triangle whose edge grows far beyond
# its size at rest, in the upper body, is a web between parts that should be separate. The knights' shield places are measured.
# Run a local server on 8765 first (python3 -m http.server 8765). Needs playwright. Models are read untouched (raw = true).
import json, os, sys
from playwright.sync_api import sync_playwright
ARGS = ['--ignore-gpu-blocklist']; HERE = os.path.dirname(os.path.abspath(__file__))
JS = r"""async()=>{const u=x=>new URL('js/'+x,location.href).href;const T=await import('three');const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');const {MeshoptDecoder}=await import('three/addons/libs/meshopt_decoder.module.js');const {clone}=await import('three/addons/utils/SkeletonUtils.js');const C=await import(u('champions.js')),M=await import(u('fighter_motion.js')),X=await import(u('fight_fx.js')),R=await import(u('fighter_retarget.js')),RU=await import(u('battle_rules.js')),FX=await import(u('champion_fixes.js'));
const L=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),out={},info={},nm=b=>b.name.replace(/^mixamorig:?/,'');
for(const k of ['cw','cb'])for(const t of 'pnbrqk'){const id=k+'_'+t,f=await C.fighter(L,k,t,clone,true);let me=null;f.traverse(q=>{if(q.isSkinnedMesh)me=q});FX.rebind(me,id);const g=me.geometry,ix=g.index,P=g.attributes.position,si=g.attributes.skinIndex,sw=g.attributes.skinWeight,sk=me.skeleton,N=P.count,nt=ix.count/3;
 const A=[];for(let i=0;i<N;i++)A.push(new T.Vector3().fromBufferAttribute(P,i).applyMatrix4(me.bindMatrix));const bb=new T.Box3().setFromPoints(A),H=bb.max.y-bb.min.y;
 const bx=R.restBox(f).clone(),s=2/(bx.max.y-bx.min.y);f.scale.setScalar(s);f.position.y=-bx.min.y*s;const o=new T.Group();o.add(f);const m=M.createMotion(o,f,t,X.weaponTip(f)),CL=RU.CLASSES[t],drop=new Uint8Array(nt),v=new T.Vector3(),B=[];for(let i=0;i<N;i++)B.push(new T.Vector3());
 const st={x:0,dir:1,act:'idle',t:0,C:CL,combo:0,vx:0};const check=()=>{o.updateMatrixWorld(true);sk.update();for(let i=0;i<N;i++){me.getVertexPosition(i,v);B[i].copy(v).applyMatrix4(me.matrixWorld)}for(let q=0;q<nt;q++){if(drop[q])continue;const a=ix.getX(q*3),b=ix.getX(q*3+1),c=ix.getX(q*3+2);if((A[a].y+A[b].y+A[c].y)/3<bb.min.y+.47*H)continue;for(const [i,j] of [[a,b],[b,c],[c,a]]){const l0=A[i].distanceTo(A[j])*2/H,l1=B[i].distanceTo(B[j]);if(l1>.1&&l1>l0*3.2){drop[q]=1;break}}}};
 const run=(act,d,n,combo=0,over=false)=>{st.act=act;st.t=0;st.combo=combo;for(let i=1;i<=Math.round(d*60);i++){st.t+=1/60;m.update(1/60,st,over);if(i%n===0)check()}};
 run('idle',1,30);for(const c of [0,1,2]){run('attack',CL.wind+CL.act+CL.rec,6,c);run('idle',.2,99)}run('special',{lunge:.5,bash:.45,bolt:.5,spin:.7,shot:.42,rally:.8}[CL.special.kind],6);run('idle',.2,99);run('block',.4,12);run('idle',.8,24,0,true);run('idle',.5,30);
 const up=(bn)=>{const b=f.getObjectByProperty('isBone',true)&&sk.bones.find(b=>nm(b)===bn);b.updateWorldMatrix(true,false);return new T.Vector3(0,1,0).transformDirection(b.matrixWorld.clone().invert())};
 const F={};info[id]=drop.reduce((a,b)=>a+b,0);
 if(id==='cw_n'){ // lance spike: far from the shaft; old shield: tied to the forearm but far from it
  const par=new Int32Array(N).map((_,i)=>i),fd=i=>{while(par[i]!==i){par[i]=par[par[i]];i=par[i]}return i},key=new Map();for(let i=0;i<N;i++){const q=[A[i].x,A[i].y,A[i].z].map(v=>Math.round(v/H*3000)).join();if(key.has(q))par[fd(i)]=fd(key.get(q));else key.set(q,i)}for(let q=0;q<nt;q++){par[fd(ix.getX(q*3))]=fd(ix.getX(q*3+1));par[fd(ix.getX(q*3+1))]=fd(ix.getX(q*3+2))}
  const cn={};for(let i=0;i<N;i++){const r=fd(i);cn[r]=(cn[r]||0)+1}const spear=+Object.entries(cn).sort((a,b)=>b[1]-a[1])[1][0],V=[];for(let i=0;i<N;i++)if(fd(i)===spear)V.push(A[i]);const lo=V.reduce((a,b)=>b.y<a.y?b:a),hi=V.reduce((a,b)=>b.y>a.y?b:a),ln=new T.Line3(lo,hi),c=new T.Vector3();
  const bi=n=>sk.bones.findIndex(b=>nm(b)===n),pos=n=>new T.Vector3().setFromMatrixPosition(sk.boneInverses[bi(n)].clone().invert()),arm=new T.Line3(pos('LeftForeArm'),pos('LeftHand')),fa=bi('LeftForeArm');const off=i=>{if(fd(i)===spear){ln.closestPointToPoint(A[i],true,c);return c.distanceTo(A[i])>.024*H}let w=0;for(let e=0;e<4;e++)if(si.getComponent(i,e)===fa)w+=sw.getComponent(i,e);if(w<.4)return false;arm.closestPointToPoint(A[i],true,c);return c.distanceTo(A[i])>.085*H};
  for(let q=0;q<nt;q++)if([0,1,2].filter(e=>off(ix.getX(q*3+e))).length>=1)drop[q]=1;
  const w=new T.Vector3(0,1,0).transformDirection(sk.bones[fa].matrixWorld.clone().invert()).transformDirection(sk.boneInverses[fa].clone().invert());F.shield={c:[.338,-.2,.0],n:[.9904,-.048,.1298],u:w.toArray().map(x=>+x.toFixed(4)),r:.43}}
 if(id==='cb_n'){F.shield={c:[0,0,0],n:[.7413,.4196,.5238],u:up('LeftForeArm').toArray().map(x=>+x.toFixed(4)),r:1.07}}
 const rl=[];let i=0;while(i<nt){let a=i;while(i<nt&&!drop[i])i++;if(i>=nt)break;const skip=i-a;a=i;while(i<nt&&drop[i])i++;rl.push(skip,i-a)}if(rl.length)F.drop=rl;info[id]=[info[id],drop.reduce((a,b)=>a+b,0),nt];if(Object.keys(F).length)out[id]=F}
return [out,info]}"""
with sync_playwright() as p:
    b = p.chromium.launch(args=ARGS); pg = b.new_page(); pg.goto('http://localhost:8765/'); pg.wait_for_timeout(800)
    out, info = pg.evaluate(JS); b.close()
json.dump(out, open(os.path.join(HERE, '..', 'assets', 'champions', 'fixes.json'), 'w'), separators=(',', ':'))
for k, v in info.items(): print(k, 'webs', v[0], 'removed', v[1], 'of', v[2])
