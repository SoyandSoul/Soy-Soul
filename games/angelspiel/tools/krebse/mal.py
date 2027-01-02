# Krebstiere selbst gemalt: Einzelteile mit Wölbung, Licht, Flecken und Umriss, danach auf Pixelgröße wie die Fischbilder
import numpy as np, math
from PIL import Image
from scipy.ndimage import gaussian_filter, distance_transform_edt, binary_dilation
rng=np.random.default_rng(4)
class Bild:
    def __init__(s,w,h): s.w,s.h=w,h; s.Y,s.X=np.mgrid[0:h,0:w].astype(float); s.c=np.zeros((h,w,3)); s.a=np.zeros((h,w),bool); s.n={k:s.noise(k) for k in (3,7,18,45)}
    def noise(s,k): q=gaussian_filter(rng.standard_normal((s.h,s.w)),k); return q/q.std()
    def teil(s,m,col,r=40,spots=(),tex=.10,hell=1,edge=7,dark=.42,grad=None):
        """m = Maske; Wölbung aus dem Abstand zum Rand, r = Rundung in Pixeln"""
        if not m.any(): return
        d=distance_transform_edt(m); q=np.clip(d/r,0,1); H=np.sqrt(1-(1-q)**2)*r; H=gaussian_filter(H,2.5)+s.n[7]*tex*9; gy,gx=np.gradient(H); N=1/np.sqrt(gx*gx+gy*gy+1); L=(gx*.45+gy*.62)*N*1.0+N*.64
        L=np.clip(.30+L*.95,.22,1.5); C=np.array(col,float)[None,None]*np.ones((s.h,s.w,1))
        if grad is not None: k=np.clip(grad[1],0,1)[...,None]; C=C*(1-k)+np.array(grad[0],float)*k
        for (co,k,th,al) in spots: v=np.clip((s.n[k]-th)*2.2,0,1)[...,None]*al; C=C*(1-v)+np.array(co,float)*v
        C=C*(1+s.n[3]*tex)[...,None]*L[...,None]*hell; sp=np.clip((L-1.17)*2.4,0,.55)[...,None]; C=C*(1-sp)+np.array([255,246,226])*sp
        e=np.clip(1-d/edge,0,1)[...,None]; C=C*(1-e*(1-dark)); s.c[m]=C[m]; s.a|=m
    def ell(s,x,y,a,b,r=0): c,n=math.cos(r),math.sin(r); u=(s.X-x)*c+(s.Y-y)*n; v=-(s.X-x)*n+(s.Y-y)*c; return (u/a)**2+(v/b)**2<1
    def kap(s,p,q,r0,r1):
        (x0,y0),(x1,y1)=p,q; dx,dy=x1-x0,y1-y0; t=np.clip(((s.X-x0)*dx+(s.Y-y0)*dy)/(dx*dx+dy*dy+1e-9),0,1); return np.hypot(s.X-x0-dx*t,s.Y-y0-dy*t)<r0+(r1-r0)*t
    def poly(s,P):
        m=np.zeros((s.h,s.w),bool); n=len(P); j=n-1
        for i in range(n):
            (xi,yi),(xj,yj)=P[i],P[j]; c=((yi>s.Y)!=(yj>s.Y)); 
            with np.errstate(divide='ignore',invalid='ignore'): m^=c&(s.X<(xj-xi)*(s.Y-yi)/(yj-yi+1e-12)+xi)
            j=i
        return m
    def glatt(s,P,n=14): # geschlossene Kurve durch die Punkte
        P=np.array(P,float); N=len(P); o=[]
        for i in range(N):
            a,b,c,d=P[i-1],P[i],P[(i+1)%N],P[(i+2)%N]
            for t in np.linspace(0,1,n,endpoint=False): o.append(.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t**3))
        return s.poly([tuple(p) for p in o])
    def bein(s,P,R,col,spitze=None,**k): # Gliederbein: Punkte und Radien, Spitze dunkel
        for i in range(len(P)-1): s.teil(s.kap(P[i],P[i+1],R[i],R[i+1]),col if not(spitze and i==len(P)-2) else spitze,r=max(4,R[i]*.9),edge=5,**k)
    def linie(s,P,r0,r1,col):
        for i in range(len(P)-1):
            a=i/(len(P)-1); b=(i+1)/(len(P)-1); m=s.kap(P[i],P[i+1],r0+(r1-r0)*a,r0+(r1-r0)*b); s.c[m]=col; s.a|=m
    def spiegeln(s): # linke Hälfte fertig: rechts gespiegelt, Licht kommt trotzdem von oben links, daher nur Maske im Aufrufer nutzen
        pass
    def fertig(s,W,stark=1.12):
        ys,xs=np.where(s.a); p=4; x0,x1,y0,y1=max(0,xs.min()-p),xs.max()+p,max(0,ys.min()-p),ys.max()+p; C=s.c[y0:y1,x0:x1]; A=s.a[y0:y1,x0:x1].astype(float); H=max(1,round(W*(y1-y0)/(x1-x0))); pm=np.dstack([np.clip(C,0,255)*A[...,None],A*255]); im=[Image.fromarray(pm[...,i].astype(np.float32),'F').resize((W,H),Image.BOX) for i in range(4)]; q=np.dstack([np.array(i) for i in im]); a=q[...,3]/255; rgb=q[...,:3]/np.maximum(a,1e-3)[...,None]; on=a>.42
        g=rgb.mean(axis=2,keepdims=True); rgb=g+(rgb-g)*1.15; rgb=(rgb-118)*stark+118; B=np.array([[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]])/16-.5; T=np.tile(B,(H//4+1,W//4+1))[:H,:W,None]; rgb=np.round((rgb+T*16)/17)*17; rgb=np.clip(rgb,14,250)
        from scipy.ndimage import binary_erosion; rand=on&~binary_erosion(on,border_value=0); rgb[rand]=rgb[rand]*.42+np.array([10,7,4])
        out=np.zeros((H,W,4),np.uint8); out[...,:3]=rgb; out[...,3]=on*255; return Image.fromarray(out)
