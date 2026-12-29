import re,zipfile,pathlib
z=zipfile.ZipFile("build/ir.zip")
assert z.comment==b"677dcea60a8bcfb4071062bbb6bf518768505628"
keys=["up arrowup dpadup","left arrowleft dpadleft","ok enter select center","right arrowright dpadright","down arrowdown dpaddown","back return","home","voldn voldown volumedown vol- volminus volume- v-","volup volumeup vol+ volplus volume+ v+"]
extra=["mute volmute","power on/off poweron/off","playpause play/pause","rew rewind","ff fastforward","input source sources","chdown chdn channeldown ch-","chup channelup ch+"]
profiles={}
extras={}
models={"TVs":[],"Projectors":[]}
for path in sorted(z.namelist()):
 if not path.endswith(".ir") or path.split('/')[1] not in models:continue
 category=path.split('/')[1]
 brand=path.split('/')[2].replace('_',' ')
 rows={}
 for part in z.read(path).decode(errors="ignore").split('name: ')[1:]:
  name=re.sub(r'[_ ]','',part.splitlines()[0].lower())
  slot=next((i for i,k in enumerate(keys+extra) if name in k.split()),None)
  if slot is None and category=="Projectors":slot={"exit":5,"esc":5,"escape":5,"upkey":0,"downkey":4}.get(name)
  if slot is None:continue
  d=dict(re.findall(r'^(protocol|address|command): (.+)$',part,re.M))
  if len(d)!=3:
   raw=re.search(r"^data: (.+)$",part,re.M)
   if not raw or "frequency: 38000" not in part:continue
   spans=list(map(int,raw[1].split()))
   if len(spans)<67 or not 8000<=spans[0]<=10000 or not 3700<=spans[1]<=5100:continue
   if not all(350<=v<=800 for v in spans[2:67:2]):continue
   if not all(300<=v<=850 or 1300<=v<=2100 for v in spans[3:66:2]):continue
   word=int(''.join('1' if v>1000 else '0' for v in spans[3:66:2]),2)
   if (word&255)^((word>>8)&255)!=255:continue
   p="NEC" if word>>24 ^ ((word>>16)&255)==255 else "NECext"
   rows.setdefault(p,['-']*17)[slot]=f"{word:08X}"
   continue
  a,c=[int.from_bytes(bytes.fromhex(d[k]),"little") for k in ("address","command")]
  p=d["protocol"].strip()
  if p=="NEC" and max(a,c)<256:bits=a|((255-a)<<8)|(c<<16)|((255-c)<<24)
  elif p=="NECext" and max(a,c)<65536:bits=a|(c<<16)
  elif p=="Samsung32" and max(a,c)<256:bits=a|(a<<8)|(c<<16)|((255-c)<<24)
  elif p=="RCA" and a<16 and c<256:bits=a|(c<<4)|((15-a)<<12)|((255-c)<<16)
  elif p in ("SIRC","SIRC15","SIRC20") and c<128:bits=c|(a<<7)
  else:continue
  size={"RCA":24,"SIRC":12,"SIRC15":15,"SIRC20":20}.get(p,32)
  if bits>=1<<size:continue
  code=f"{int(format(bits,'0%db'%size)[::-1],2):08X}"
  rows.setdefault(p,['-']*17)[slot]=code
 for p,full in rows.items():
  row=full[:9]
  extras[(path.split('/',1)[1],p)]=full[9:]
  if any(row[i]!='-' for i in (0,4,7,8)) and len(set(row)-{'-'})>=2:
   models[category].append((brand,p,row,path.split('/',1)[1]))
  if category!="TVs":continue
  if '-' in row[7:] or row[7]==row[8]:continue
  key=(brand.lower(),p.replace("NECext","NEC"),*row[7:])
  if key not in profiles or profiles[key][2].count('-')>row.count('-'):
   profiles[key]=brand,p,row,path.split('/',1)[1]
pathlib.Path("assets").mkdir(exist_ok=True)
with open("assets/tvs.tsv","w",encoding="utf8") as f:
 for brand,p,row,path in sorted(profiles.values(),key=lambda r:(r[0].lower(),r[1]!="RCA",r[2].count('-'))):
  print(brand,p," ".join(row),path,sep="\t",file=f)
print(len(profiles),len({r[0] for r in profiles.values()}))
gm=next(r for r in models["Projectors"] if r[3].endswith('Gaimoo_GM300.ir'))
# Independent receiver measurements in irplus issue 666 match all nine GM300 keys.
assert [int(format(int(c,16),'032b')[::-1],2)>>16 & 255 for c in gm[2]]==[3,14,7,26,2,92,72,88,11]
models["Projectors"].extend([("Magcubic","NEC",gm[2],"HY300.ir"),("Magcubic","NEC",["-"]*7+gm[2][7:],"HY320 Pro (volume).ir")])
for cat,rows in models.items():
 with open("assets/"+cat.lower()+"-models.tsv","w",encoding="utf8") as f:
  for brand,p,row,path in rows:print(brand,p," ".join(row),path,sep="\t",file=f)
 print(cat,len(rows),len({x[0] for x in rows}),len({(x[1].replace("NECext","NEC"),tuple(x[2])) for x in rows}))

with open("assets/extra.tsv","w",encoding="utf8") as f:
 for cat,rows in models.items():
  for brand,p,row,path in rows:
   ext=extras.get((path,p),['-']*8)
   if path=="HY300.ir":ext=extras[(gm[3],gm[1])][:2]+['-']*6
   if not all(x=='-' for x in ext):print(path,p," ".join(ext),sep="\t",file=f)
