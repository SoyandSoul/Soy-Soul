from PIL import Image,ImageDraw,ImageFont
import subprocess
F=lambda n:ImageFont.truetype('/usr/share/fonts/truetype/google-fonts/Poppins-Bold.ttf',n)
L=[('0','Heute','181 Schritte pro Minute'),('a','Gang 1: Gemächlich','126 Schritte, ruhig'),('b','Gang 2: Kräftig','122 Schritte, weit und schwer'),('c','Gang 3: Stapfend','114 Schritte, breitbeinig')]
W,H=540,500; ov=Image.new('RGBA',(W*2,H*2),(0,0,0,0)); d=ImageDraw.Draw(ov)
for i,(m,a,b) in enumerate(L):
    x,y=(i%2)*W,(i//2)*H; w=max(d.textlength(a,F(26)),d.textlength(b,F(17)))+28; d.rounded_rectangle((x+12,y+12,x+12+w,y+82),12,fill=(34,24,18,215)); d.text((x+26,y+14),a,font=F(26),fill='#f7ecd6'); d.text((x+26,y+50),b,font=F(17),fill='#f0c96a')
d.rectangle((W-2,0,W+1,H*2),fill=(34,24,18,255)); d.rectangle((0,H-2,W*2,H+1),fill=(34,24,18,255))
p=subprocess.Popen('ffmpeg -v error -y -f rawvideo -pix_fmt rgb24 -s 1080x1000 -r 24 -i - -c:v libx264 -crf 27 -preset medium -pix_fmt yuv420p -movflags +faststart /tmp/gang.mp4'.split(),stdin=subprocess.PIPE)
for i in range(240):
    im=Image.new('RGB',(W*2,H*2))
    for j,(m,_,_) in enumerate(L): im.paste(Image.open(f'/tmp/gang/{m}_{i:03d}.jpg').resize((W,H)),((j%2)*W,(j//2)*H))
    im.paste(ov,(0,0),ov); p.stdin.write(im.tobytes())
    if i in(50,54,58,150,200): im.save(f'/tmp/gv_{i}.png')
p.stdin.close(); p.wait()
s=Image.new('RGB',(1620,1000)); [s.paste(Image.open(f'/tmp/gv_{i}.png').resize((540,500)),((k%3)*540,(k//3)*500)) for k,i in enumerate((50,54,58,150,200))]; s.save('/tmp/gv.png')
