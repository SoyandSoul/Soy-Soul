from PIL import Image,ImageDraw,ImageFont
F=lambda n:ImageFont.truetype('/usr/share/fonts/truetype/google-fonts/Poppins-Bold.ttf',n)
R=lambda n:ImageFont.truetype('/usr/share/fonts/truetype/google-fonts/Poppins-Regular.ttf',n)
BG='#2a1d15'; CR='#f7ecd6'; GO='#f0c96a'; g=lambda p:Image.open(p).convert('RGB')
def cut(p,cx,w,y0,y1,W,H): im=g(p); a,b=im.size; return im.crop((int(a*cx-w*a/2),int(b*y0),int(a*cx+w*a/2),int(b*y1))).resize((W,H),Image.LANCZOS)
# Figur
im=g('/tmp/fig_0_0.png'); w,h=im.size; r=(265/520)*(h*.72)/w
s=Image.new('RGB',(1120,1330),BG); d=ImageDraw.Draw(s)
for i,(m,a,b) in enumerate([('0','Heute',''),('a','Figur A: Gemütlich','kurz, rund, großer Kopf'),('b','Figur B: Kräftig','größer, breite Schultern'),('c','Figur C: Kantig','große Hände und Stiefel')]):
    x,y=(i%2)*560+10,(i//2)*660+10; d.text((x+6,y),a,font=F(30),fill=CR); d.text((x+6,y+42),b or 'zum Vergleich',font=R(22),fill=GO)
    for j,yaw in enumerate((0,150)): s.paste(cut(f'/tmp/fig_{m}_{yaw}.png',.5,r,.24 if j==0 else .26,.86 if j==0 else .86,266,560),(x+j*272,y+84))
s.save('/home/claude/apk/Paket 3 Figur.png')
# Ausrüstung
W=1120; s=Image.new('RGB',(W,2110),BG); d=ImageDraw.Draw(s); y=10
def head(t,sub=''):
    global y
    d.text((14,y),t,font=F(30),fill=CR); d.text((14+d.textlength(t,F(30))+16,y+8),sub,font=R(22),fill=GO); y+=50
def lab(x,w,y,t): d.text((x+(w-d.textlength(t,F(20)))/2,y),t,font=F(20),fill=CR)
head('Ruten und Rollen','jede sieht anders aus')
N=['Bambus','Teleskop','Eisangel','Feeder','Spinn','Karpfen','Brandung']
for i in range(7): x=10+i*158; s.paste(cut(f'/tmp/rd_{i}.png',.5,.62,0,1,152,292),(x,y)); s.paste(cut(f'/tmp/rz_{i}.png',.56,.62,.0,.98,152,240),(x,y+296)); lab(x,152,y+540,N[i])
y+=590; head('Köder','hängen sichtbar an der Schnur')
B=['Brot','Mais','Made','Wurm','Teig','Gummifisch','Spinner','Boilie','Köderfisch','Wattwurm','Federn']
for i in range(11): r0,c=divmod(i,6); x=10+c*184+(92 if r0 else 0); s.paste(cut(f'/tmp/bt_{i}.png',.5,.62,.1,.84,178,204),(x,y+r0*246)); lab(x,178,y+r0*246+206,B[i])
y+=512; head('Werkzeug','Stirnlampe, Laterne, Kescher, Thermoskanne, Wathose')
for i,k in enumerate((3,2,0,1)): x=10+i*277; im=cut(f'/tmp/nt_{k}.png',.5,.72,.03,.97,270,420); s.paste(im,(x,y))
y+=430; s=s.crop((0,0,W,y)); s.save('/home/claude/apk/Paket 3 Ausruestung.png'); print(s.size)
