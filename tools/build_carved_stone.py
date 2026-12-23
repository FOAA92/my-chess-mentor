# Sources: Remy's Library/Generations/My-Chess-Mentor/Realistic-Board (Rooms, Textures). Set the paths below before running.
import cv2,numpy as np
im=cv2.imread('/mnt/user-data/uploads/FLOW/Operations/Live/Claude/My-Chess-Mentor/Realistic-Board/Work/Carved-Stone_2K.jpg'); print(im.shape)
im=cv2.resize(im,(1536,864),interpolation=cv2.INTER_AREA).astype(np.float32)/255
g=cv2.cvtColor(im,cv2.COLOR_BGR2GRAY); low=cv2.GaussianBlur(g,(0,0),90); g=g/low*.5
h=.55*cv2.GaussianBlur(g,(0,0),7)+.35*cv2.GaussianBlur(g,(0,0),2.5)+.1*g
dx=cv2.Sobel(h,cv2.CV_32F,1,0,ksize=3)*7; dy=cv2.Sobel(h,cv2.CV_32F,0,1,ksize=3)*7
n=np.dstack([np.ones_like(dx),dy,-dx]); n/=np.linalg.norm(n,axis=2,keepdims=True)   # BGR = z,y,x ; y up in GL
cv2.imwrite('../my-chess-mentor/assets/photo/carved_n.webp',((n*.5+.5)*255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,82])
c=im/low[...,None]*.42; c*=np.clip(.35+1.5*(cv2.GaussianBlur(g,(0,0),4)-.18),.3,1.15)[...,None]
cv2.imwrite('../my-chess-mentor/assets/photo/carved.webp',(np.clip(c,0,1)*255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,80])
