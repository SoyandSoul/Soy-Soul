# Lautstärke der Umgebung in dB: Wind, Wasser je Gewässer (am Ufer und weit weg), Vögel zum Vergleich
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from helfer import run
async def f(pg):
    await pg.evaluate("()=>{document.querySelectorAll('.modal').forEach(m=>m.classList.add('hidden'));}"); await pg.mouse.click(400,300); await pg.wait_for_timeout(400)
    r=await pg.evaluate("""async()=>{const A=__play.audio,c=A.ctx,P=Object.getPrototypeOf(A),out={};A.s.music=false;A.applySettings(true);const an=c.createAnalyser();an.fftSize=8192;A.ambBus.connect(an);const b=new Float32Array(8192),d=x=>Math.round(10*Math.log10(x+1e-12));
     A.setLight('noon','sun');A.setLight=()=>{};A.setWater=()=>{};const birds=A.birdRate;
     const run=async(name,place,near,wind,bird)=>{A.place=place;A.near=near;A.birdRate=bird?birds*3:0;A.windBase=wind;A.wind.next=0;A.nextLap=A.nextDrop=A.nextJump=0;await new Promise(r=>setTimeout(r,2500));let s=0,n=0,p=0;for(let i=0;i<50;i++){await new Promise(r=>setTimeout(r,160));an.getFloatTimeDomainData(b);let q=0;for(const v of b)q+=v*v;q/=b.length;s+=q;n++;p=Math.max(p,q)}out[name]=[d(s/n),d(p)]};
     await run('Wind normal','waldteich',0,.016,false);await run('Wind stürmisch','waldteich',0,.045,false);await run('Vögel','waldteich',0,0,true);
     for(const p of ['waldteich','see','fluss','nebelmoor','ostsee'])await run('Wasser '+p,p,1,0,false);return out}""")
    for k,v in r.items(): print(f'{k:20} Mittel {v[0]:4} dB, Spitze {v[1]:4} dB')
run(f,800,500,False,ls={'angelspiel.settings':'{"quality":"low"}','angelspiel.save':'{"xp":0,"tut":99,"story":1}'})
