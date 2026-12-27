import numpy as np, scipy.io.wavfile as w, scipy.signal as s, subprocess, json, sys
R=44100
def lade(n):
    subprocess.run(['ffmpeg','-v','error','-y','-i',n+'.mp3','-ac','1','-ar',str(R),n+'_44.wav']); r,d=w.read(n+'_44.wav'); return d.astype(float)/32768
def spur(d,t0,t1,f0,ob=5,sprung=.035,lo=50,hi=520):
    """Grundton verfolgen: Summe der Obertöne, nur kleine Sprünge erlaubt"""
    N=8192; H=512; W=np.hanning(N); T=[];F=[]; f=f0
    for i in range(int(t0*R),int(t1*R)-N,H):
        X=np.abs(np.fft.rfft(d[i:i+N]*W,4*N)); c=f*np.exp(np.linspace(-sprung,sprung,61)); c=c[(c>lo)&(c<hi)]; best=[]
        for q in c: k=(q*np.arange(1,ob+1)*4*N/R); best.append(sum(np.log(1e-6+X[int(round(z))]) for z in k))
        b=np.array(best)-2.2*(np.log(c/f)/sprung)**2*.35; f=c[int(np.argmax(b))]; T.append((i+N/2)/R); F.append(f)
    F=s.medfilt(np.array(F),9); F=s.savgol_filter(F,15,2); return np.array(T),F
def schleife(d,T,F,t,ziel=None,zyk=12,dauer=.9):
    """Um Zeit t herum auf festen Grundton ziehen und nahtlos schließen"""
    f=np.interp(t,T,F); a,b=t-dauer*.75,t+dauer*.75; a=max(a,T[0]); b=min(b,T[-1]); n=np.arange(int(a*R),int(b*R)); fi=np.interp(n/R,T,F); ph=np.cumsum(fi)/R; per=ph[-1]; kn=int(dauer*.62*f/zyk)*zyk; kn=max(kn,zyk); ueber=min(int(kn*.45),int((per-kn-1)))
    if ueber<3: ueber=3
    L=int(round(kn*R/f)); U=int(round(ueber*R/f)); st=(per-kn-ueber)/2; g=st+np.arange(L+U)*(kn/L); idx=np.interp(g,ph,np.arange(len(n))); x=s.resample_poly(d[n[0]:n[0]+len(n)+8],4,1); pos=idx*4; i0=pos.astype(int); fr=pos-i0; y=x[i0]*(1-fr)+x[i0+1]*fr
    o=y[:L].copy(); u=np.arange(U)/U; o[:U]=y[:U]*np.sin(u*np.pi/2)+y[L:L+U]*np.cos(u*np.pi/2); return o,f*1.0
if __name__=='__main__':
    import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as p
    J=[('496171_1784475',11.8,25.4,163,6),('496171_1784475',2.6,4.1,125,4),('814880_5337613',83.2,86.6,120,5),('814880_5337613',19.3,24,120,5),('814880_5337613',37.4,41,140,5),('814880_5337613',96.8,102,120,5),('814880_5337613',53.8,57.5,120,5),('472610_288104',26.5,34,85,4),('273334_4168822',24.9,27.3,160,4),('273334_4168822',16.4,18.9,150,4)]
    fig,a=p.subplots(5,2,figsize=(20,24)); a=a.ravel()
    for i,(n,t0,t1,f,ob) in enumerate(J):
        d=lade(n); T,F=spur(d,t0,t1,f,ob); Q,Z,S=s.spectrogram(d[int(t0*R):int(t1*R)],R,nperseg=8192,noverlap=7168); m=Q<1000; a[i].pcolormesh(Z+t0,Q[m],10*np.log10(S[m]+1e-12),cmap='magma',vmin=-90,vmax=-30); 
        for k in (1,2,3): a[i].plot(T,F*k,'c-',lw=.8)
        a[i].set_title(f'{n} {t0}-{t1}: {F[0]:.0f}->{F[-1]:.0f}')
    p.tight_layout(); p.savefig('spur.png',dpi=60)
