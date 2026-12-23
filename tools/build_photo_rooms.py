# Sources: Remy's Library/Generations/My-Chess-Mentor/Realistic-Board (Rooms, Textures). Set the paths below before running.
# Flow panoramas -> assets/photo/<id>_back.jpg (2048x1024) + <id>_light.hdr (512x256)
import cv2,numpy as np,glob,sys
U='/mnt/user-data/uploads/FLOW/Operations/Live/Claude/My-Chess-Mentor/Realistic-Board/Work/'
R={'study':('Empty_study',.43,(1.0,14)),'modern':('Modern_dark',.40,(1.0,9)),'hall':('Empty_gothic',.50,(1.0,26)),'night':('Modern_living',.53,(1.0,16))}
import os
O='/home/claude/my-chess-mentor/assets/photo/'; os.makedirs(O,exist_ok=True)
for k,(f,cu,(g,boost)) in R.items():
    im=cv2.imread(glob.glob(U+f+'*')[0]); h,w=im.shape[:2]; print(k,w,h)
    im=im.astype(np.float32); s=int(w*.05)      # overlap blend so the two ends join
    a=np.linspace(0,1,s,dtype=np.float32)[None,:,None]; L=im[:,:s]*a+im[:,w-s:]*(1-a); im=np.hstack([L,im[:,s:w-s]]); w=im.shape[1]
    im=np.roll(im,int(w*(.25-(cu*(w+s)-s*0)/(w))),1)
    im=cv2.resize(im,(2048,1024),interpolation=cv2.INTER_AREA)
    # poles: average along the row so ceiling and floor centre do not pinch
    for y in range(40):
        for yy in (y,1023-y):
            t=(1-y/40)**1.5; im[yy]=im[yy]*(1-t)+im[yy].mean(0)*t
    cv2.imwrite(O+f'{k}_back.jpg',np.clip(im,0,255).astype(np.uint8),[cv2.IMWRITE_JPEG_QUALITY,84])
    x=cv2.resize(im,(512,256),interpolation=cv2.INTER_AREA)/255; lin=np.where(x<=.04045,x/12.92,((x+.055)/1.055)**2.4)
    m=x.max(2,keepdims=True); t=np.clip((m-.72)/.28,0,1); lin=lin*(1+boost*t*t)
    # the board stands on a table: what shines up from below is the table, not the room's floor
    tab={'study':(.016,.030,.055),'modern':(.020,.018,.017),'hall':(.030,.045,.065),'night':(.012,.009,.010)}[k]; yy=np.arange(256)[:,None,None]; q=np.clip((yy-126)/10,0,1); far=np.clip((yy-126)/130,0,1)
    row=lin[128:].mean(0,keepdims=True); row=cv2.GaussianBlur(np.tile(row,(3,3,1)),(0,0),30)[1:2,512:1024]; lin=lin*(1-q)+q*(np.array(tab,np.float32)*(1.4-far)+row*.10*(1-far)**2)
    cv2.imwrite(O+f'{k}_light.hdr',lin.astype(np.float32)); print(k,'mean',lin.reshape(-1,3).mean(0)[::-1].round(3),'max',lin.max().round(1))
# lens-blurred rooms: like a real camera focused on the board, bright points open into small discs
for k,rad in (('study',5),('modern',6),('hall',5),('night',5)):
    im=cv2.imread(O+f'{k}_back.jpg').astype(np.float32)/255; lin=im**2.2; m=lin.max(2,keepdims=True); lin=lin*(1+{'study':2.5,'modern':1,'hall':5,'night':7}[k]*np.clip((m-.72)/.28,0,1)**2)
    p=40; lin=np.hstack([lin[:,-p:],lin,lin[:,:p]]); y,x=np.mgrid[-rad:rad+1,-rad:rad+1]; ker=np.clip(rad+.5-np.hypot(x,y),0,1).astype(np.float32); ker/=ker.sum()
    b=cv2.filter2D(lin,-1,ker)[:,p:-p]; b=b/(1+np.maximum(0,b-.8)*.55); cv2.imwrite(O+f'{k}_soft.jpg',(np.clip(b,0,1)**(1/2.2)*255).astype(np.uint8),[cv2.IMWRITE_JPEG_QUALITY,86])
