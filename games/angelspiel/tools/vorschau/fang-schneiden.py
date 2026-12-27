from PIL import Image,ImageDraw,ImageFont
import subprocess
F=lambda n:ImageFont.truetype('/usr/share/fonts/truetype/google-fonts/Poppins-Bold.ttf',n)
R=lambda n:ImageFont.truetype('/usr/share/fonts/truetype/google-fonts/Poppins-Regular.ttf',n)
W,H=720,1280
def ov(a,b,y=30):
    o=Image.new('RGBA',(W,H),(0,0,0,0)); d=ImageDraw.Draw(o); w=max(d.textlength(a,F(40)),d.textlength(b,R(28)))+48; x=(W-w)/2; d.rounded_rectangle((x,y,x+w,y+118),18,fill=(34,24,18,220)); d.text((W/2,y+38),a,font=F(40),fill='#f7ecd6',anchor='mm'); d.text((W/2,y+84),b,font=R(28),fill='#f0c96a',anchor='mm'); return o
def seg(out,frames,wav,sec,fps=30):
    p=subprocess.Popen(f'ffmpeg -v error -y -f rawvideo -pix_fmt rgb24 -s {W}x{H} -r {fps} -i - -i {wav} -t {sec} -c:v libx264 -crf 24 -preset medium -pix_fmt yuv420p -c:a aac -b:a 160k -ar 48000 {out}'.split(),stdin=subprocess.PIPE)
    for f in frames: p.stdin.write(f)
    p.stdin.close(); p.wait()
def join(parts,out):
    open('/tmp/l.txt','w').write(''.join(f"file '{q}'\n" for q in parts)); subprocess.run(f'ffmpeg -v error -y -f concat -safe 0 -i /tmp/l.txt -c copy -movflags +faststart {out}'.split(),check=True)
im=lambda p:Image.open(p).convert('RGB').resize((W,H),Image.LANCZOS)
def fang():
    P=[]
    for ci,(n,wav,a,b) in enumerate([(96,'klein','Kleiner Fisch','schnell raus, zappelt an der Rute'),(150,'brust','Großer Fisch: Pose 1','quer vor der Brust'),(150,'hoch','Großer Fisch: Pose 2','über den Kopf gestemmt')]):
        o=ov(a,b)
        def fr():
            for i in range(n): q=im(f'/tmp/fang/{ci}_{i:03d}.jpg'); q.paste(o,(0,0),o); yield q.tobytes()
        seg(f'/tmp/sf{ci}.mp4',fr(),f'/tmp/ton_{wav}.wav',n/30); P.append(f'/tmp/sf{ci}.mp4')
    join(P,'/tmp/fang.mp4')
def melo():
    P=[]
    for k,(wav,sec,a,b,pic) in enumerate([('artA',4.5,'Neue Art: Melodie A','Entdeckung, Harfe und Glockenspiel','1_120'),('artB',3.9,'Neue Art: Melodie B','Wanderlied, Ziehharmonika','1_120'),('rekA',4.5,'Neuer Rekord: Melodie A','Triumph, Bläser und Pauke','2_120'),('rekB',4.1,'Neuer Rekord: Melodie B','Trommelwirbel und Tusch','2_120')]):
        q=im(f'/tmp/fang/{pic}.jpg'); o=ov(a,b); q.paste(o,(0,0),o); n=int(sec*30)
        def fr():
            for i in range(n): z=q.copy(); ImageDraw.Draw(z).rectangle((0,H-14,int(W*(i+1)/n),H),fill='#f0c96a'); yield z.tobytes()
        seg(f'/tmp/sm{k}.mp4',fr(),f'/tmp/ton_{wav}.wav',sec); P.append(f'/tmp/sm{k}.mp4')
    join(P,'/tmp/melo.mp4')
if __name__=='__main__': fang(); melo()
