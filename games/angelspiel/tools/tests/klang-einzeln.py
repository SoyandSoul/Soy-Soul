# Jeder Klang einzeln und ohne Hall gemessen (dB, Spitze). So fällt auf, wenn einer aus der Reihe tanzt: Der Frosch war bis v0.36 24 dB zu laut.
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from helfer import run
async def f(pg):
    r=await pg.evaluate("""async()=>{const {GameAudio}=await import('./shared/audio.js');const out={};
    const go=async(n,fn,sec=4)=>{let mx=0,rl=0,rt=0,ph=0;for(let k=0;k<4;k++){const c=new OfflineAudioContext(2,44100*sec,44100),A=new GameAudio({});A.ctx=c;const G=v=>{const g=c.createGain();g.gain.value=v;g.connect(c.destination);return g};A.master=G(1);A.musicBus=G(.45);A.ambBus=G(.6);A.ambVerb=G(0);A.sfxBus=G(.75);A.verb=G(0);A.delay=c.createDelay();Object.defineProperty(A,'ok',{get:()=>true});A.noise=A._noiseBuffer(3);fn(A);
      const b=await c.startRendering(),d=b.getChannelData(0),e=b.getChannelData(1);let w=0;const W=4410;for(let i=0;i+W<d.length;i+=W/2){let s=0;for(let j=0;j<W;j++){const v=(d[i+j]+e[i+j])/2;s+=v*v}w=Math.max(w,s/W)}rt+=w/4;for(const v of d)mx=Math.max(mx,Math.abs(v))}
      out[n]=[Math.round(10*Math.log10(rt+1e-12)),+mx.toFixed(3)]};
    await go('Grille',A=>A._cricket(.1));await go('Ente',A=>A._duck(.1));await go('Vogel',A=>A._bird(.1));await go('Eule',A=>A.owl());await go('Knurren',A=>A.growl());await go('Herz',A=>A.heart(.5));await go('Fisch springt',A=>A._jump(.1,1));await go('Blubbern',A=>A._bubbles(.1,1));await go('Welle',A=>A._lap(.1,1));
    await go('Nachtbrummen',A=>A._drone(.1,55,10,.022),11);await go('Nachtakkord',A=>A._pad(.1,110,10,520),11);await go('Bass am Tag',A=>A._bass(.1,87,3));await go('Zupfton',A=>A._pluck(.1,440,.07));return out}""")
    for k,v in sorted(r.items(),key=lambda x:-x[1][0]):print(f'{k:16}{v}')
    print('ok  ' if max(v[0] for k,v in r.items() if k not in ('Herz','Knurren'))<=-33 else 'FEHLT','kein Umgebungsklang sticht heraus')
run(f,500,300,ls={'angelspiel.save':'{"xp":0,"tut":99,"story":1}'})
