import numpy as np, scipy.signal as s, json, scipy.io.wavfile as w
from loops import lade,spur,schleife,R
Z=32000; aus=[]; plan={}; pos=0; d={n:lade(n) for n in ('496171_1784475','814880_5337613','472610_288104','273334_4168822','385934_7097737','385937_7097737','385938_7097737','385940_7097737','659544_13241413')}
def leg(name,x,f=0,r=R,laut=.22,fest=None):
    global pos
    x=s.resample_poly(np.tile(x,3) if f else x,320,441); 
    if f: n=len(x)//3; x=x[n:2*n]
    x=x-x.mean(); 
    if f: # tiefes Brummen unter 30 Hz weg, Rest auf gleiche Lautheit
        X=np.fft.rfft(x); q=np.fft.rfftfreq(len(x),1/Z); X*=1/(1+(28/np.maximum(q,1e-3))**6); x=np.fft.irfft(X,len(x)); x*=laut/np.sqrt((x**2).mean()); x=np.tanh(x*1.15)/1.15
    else: x*=.92/np.abs(x).max()
    aus.append(np.clip(x,-1,1)); aus.append(np.zeros(64)); plan.setdefault(name,[]).append([pos,len(x),round(float(f),2)]); pos+=len(x)+64
def bank(name,n,t0,t1,f0,ob,ts,zyk=12,dauer=1.0,mal=1):
    T,F=spur(d[n],t0,t1,f0,ob)
    for t in ts:
        y,f=schleife(d[n],T,F,t,zyk=zyk,dauer=dauer); ac=np.fft.irfft(np.abs(np.fft.rfft(np.tile(y,2)*np.hanning(2*len(y)),8*len(y)))**2); p=R/f; print(name,t,'Grundton %.1f'%f,'Länge %.2f s'%(len(y)/R),'Gleichlauf 2 Takte %.2f'%(ac[int(round(p*4))]/ac[0]),'Naht %.3f'%(abs(y[0]-y[-1])/np.abs(np.diff(y)).max())); leg(name,y,f*mal)
bank('r4',  '814880_5337613',96.8,102,120,5,[97.55,98.2,98.9,100.0,101.55],zyk=8)
bank('r4h', '814880_5337613',83.2,86.6,120,5,[83.62,84.5,85.4,86.2],zyk=8,dauer=.8)
bank('r6',  '496171_1784475',11.8,25.4,163,6,[12.8,19.4,21.2,22.8,24.3],zyk=12,dauer=1.0)
bank('v8',  '814880_5337613',53.8,57.5,120,5,[54.4,55.4,56.7],zyk=8,dauer=1.1)
bank('alt', '472610_288104',26.5,34,85,4,[27.2,29.6,30.7,31.4],zyk=8,dauer=1.1)
bank('schub','273334_4168822',24.9,27.3,160,4,[25.4,26.0,26.75],zyk=8,dauer=.9)
T=np.linspace(1,6,50); y,f=schleife(d['273334_4168822'],T,np.full(50,24.2),3.4,zyk=8,dauer=2.1); print('leer',len(y)/R); leg('leer',y,f)
for n,k in (('385934_7097737','bremskies'),('385937_7097737','blech'),('385938_7097737','stein'),('385940_7097737','plastik')): leg(k,np.trim_zeros(np.where(np.abs(d[n])<.004,0,d[n])))
[plan[k].sort(key=lambda q:q[2]) for k in plan if plan[k][0][2]]; a=np.concatenate(aus); w.write('/home/claude/soy-soul/games/rallye/ton/klang.wav',Z,(a*32767).astype(np.int16)); json.dump(plan,open('plan.json','w')); print(json.dumps(plan)); print(len(a)/Z,'s',len(a)*2/1e6,'MB')
