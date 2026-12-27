import sys; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__))); from vor import *
async def f(pg):
    r=await pg.evaluate("""async()=>{const M=await import('./shared/audio.js');const C=Object.values(M).find(v=>typeof v==='function'&&v.prototype.fanfare);const out={};
      const ren=async(sec,fn)=>{const oc=new OfflineAudioContext(2,48000*sec,48000);const A=new C({});const o1=window.AudioContext;window.AudioContext=function(){return oc};try{A.unlock()}catch(e){out.err=String(e)}window.AudioContext=o1;Object.defineProperty(A,'ok',{get:()=>true});A.musicBus.gain.value=0;A.ambBus.gain.value=0;fn(A);const b=await oc.startRendering();const L=b.getChannelData(0),R=b.getChannelData(1),x=new Float32Array(L.length*2);let pk=0,sq=0;for(let i=0;i<L.length;i++){x[2*i]=L[i];x[2*i+1]=R[i];pk=Math.max(pk,Math.abs(L[i]));sq+=L[i]*L[i]}const u=new Uint8Array(x.buffer);let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return [btoa(s),+pk.toFixed(2),+(10*Math.log10(sq/L.length)).toFixed(1)]};
      out.alt=await ren(4,A=>A.fanfare(1));out.artA=await ren(4.6,A=>A.newSpecies('a',0.05));out.artB=await ren(4,A=>A.newSpecies('b',0.05));out.rekA=await ren(4.6,A=>A.record('a',0.05));out.rekB=await ren(4.2,A=>A.record('b',0.05));
      const at=(A,t,f)=>{const o=A.ctx;const p=Object.getOwnPropertyDescriptor(A,'ctx');A.ctx=new Proxy(o,{get:(q,k)=>k==='currentTime'?t:typeof q[k]==='function'?q[k].bind(q):q[k]});try{f()}finally{A.ctx=o}};
      out.klein=await ren(3.4,A=>{at(A,.02,()=>A.splash(1.2));at(A,.5,()=>A.catchJingle(false))});
      out.brust=await ren(5.4,A=>{at(A,.02,()=>A.splash(2));at(A,.52,()=>{A.splash(.7);A.stamp()});A.newSpecies('a',.8)});
      out.hoch=await ren(5.4,A=>{at(A,.02,()=>A.splash(2));at(A,.52,()=>{A.splash(.7);A.stamp()});A.record('a',.62)});return out}""")
    print(r.pop('err',None))
    for k,(b,pk,rms) in r.items(): print(k,pk,rms); open(f'/tmp/ton_{k}.f32','wb').write(base64.b64decode(b))
go(f,400,300,'low')
