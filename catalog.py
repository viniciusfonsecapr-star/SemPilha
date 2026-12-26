import re,zipfile,pathlib
z=zipfile.ZipFile("build/ir.zip")
assert z.comment==b"677dcea60a8bcfb4071062bbb6bf518768505628"
keys=["up arrowup dpadup","left arrowleft dpadleft","ok enter select center","right arrowright dpadright","down arrowdown dpaddown","back return","home","voldn voldown volumedown vol- volminus volume- v-","volup volumeup vol+ volplus volume+ v+"]
profiles={}
models={"TVs":[]}
for path in sorted(z.namelist()):
 if not path.endswith(".ir") or path.split('/')[1] not in models:continue
 category=path.split('/')[1]
 brand=path.split('/')[2].replace('_',' ')
 rows={}
 for part in z.read(path).decode(errors="ignore").split('name: ')[1:]:
  name=re.sub(r'[_ ]','',part.splitlines()[0].lower())
  slot=next((i for i,k in enumerate(keys) if name in k.split()),None)
  if slot is None and category=="Projectors":slot={"exit":5,"esc":5,"escape":5,"upkey":0,"downkey":4}.get(name)
  if slot is None:continue
  d=dict(re.findall(r'^(protocol|address|command): (.+)$',part,re.M))
  if len(d)!=3:continue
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
  rows.setdefault(p,['-']*9)[slot]=code
 for p,row in rows.items():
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
