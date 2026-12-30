"""Builds public/data/*.json from the survey files in scripts/source.
All coordinates are metres from the field centre: x east, y south."""
import re,json,math,heapq,os,collections
HERE=os.path.dirname(os.path.abspath(__file__));SRC=HERE+'/source/';OUT=HERE+'/../public/data/'
LA,LO=43.6767,-79.63;KX=111320*math.cos(math.radians(LA));KY=111130
xy=lambda la,lo:((lo-LO)*KX,-(la-LA)*KY)
r1=lambda p:[round(p[0],1),round(p[1],1)]
def parse():
  feats=[];cur=None;ring=[];rw=[];st=[];tower=None
  for l in open(SRC+'cyyz.dat',encoding='latin1'):
    t=l.split()
    if not t: continue
    c=t[0]
    if c in('110','120','130'):
      cur={'k':c,'surf':int(t[1]) if c=='110' else 0,'name':' '.join(t[4:] if c=='110' else t[1:]),'rings':[]};feats.append(cur);ring=[]
    elif c in('111','112','113','114','115','116') and cur:
      p=xy(float(t[1]),float(t[2]));ctl=xy(float(t[3]),float(t[4])) if c in('112','114','116') else None
      ring.append((p,ctl,[int(x) for x in t[5 if ctl else 3:]]))
      if c>='113': cur['rings'].append((c<'115',ring));ring=[]
    else:
      cur=None
      if c=='100': rw.append({'width':float(t[1]),'a':{'id':t[8],'p':r1(xy(float(t[9]),float(t[10]))),'displaced':float(t[11])},'b':{'id':t[17],'p':r1(xy(float(t[18]),float(t[19]))),'displaced':float(t[20])}})
      if c=='15': st.append({'p':r1(xy(float(t[1]),float(t[2]))),'h':round(float(t[3]),1),'name':' '.join(t[4:])})
      if c=='14': tower=r1(xy(float(t[1]),float(t[2])))
  return feats,rw,st,tower
def curve(a,b,n=5):
  p0,c0,_=a;p1,c1,_=b;o=[p0]
  if p0==p1: return o
  m=(2*p1[0]-c1[0],2*p1[1]-c1[1]) if c1 else None
  if c0 or m:
    for k in range(1,n):
      t=k/n
      if c0 and m: o.append(tuple((1-t)**3*p0[j]+3*(1-t)**2*t*c0[j]+3*(1-t)*t*t*m[j]+t**3*p1[j] for j in(0,1)))
      else:
        z=c0 or m;o.append(tuple((1-t)**2*p0[j]+2*(1-t)*t*z[j]+t*t*p1[j] for j in(0,1)))
  return o
feats,runways,stands,tower=parse()
pave=[];lines=collections.defaultdict(list)
for f in feats:
  if f['k']=='110':
    rs=[]
    for closed,r in f['rings']:
      q=[]
      for i in range(len(r)): q+=curve(r[i],r[(i+1)%len(r)])
      if len(q)>2: rs.append([r1(p) for p in q])
    if rs: pave.append({'s':f['surf'],'n':f['name'],'r':rs})
  if f['k'] in('110','120'):
    for closed,r in f['rings']:
      m=len(r);prev={}
      for i in range(m if closed else m-1):
        c=curve(r[i],r[(i+1)%m])+[r[(i+1)%m][0]]
        for code in r[i][2]:
          if not code: continue
          if code in prev and prev[code][0]==i-1: prev[code][1].extend(r1(p) for p in c[1:]);prev[code]=(i,prev[code][1])
          else:
            q=[r1(p) for p in c];lines[code].append(q);prev[code]=(i,q)
# 06L/24R was rebuilt after this survey: use the current published ends
for r in runways:
  if r['a']['id']=='06L': r['a'].update(p=r1(xy(43.661049,-79.623428)),displaced=0);r['b'].update(p=r1(xy(43.679373,-79.596845)),displaced=60)
# ends measured on the 2020-22 aerial photos: (move outward, move right as seen from that end, displaced threshold)
FIX={'06L':(0,0,0),'24R':(0,0,60),'05':(0,4,42),'23':(0,-8,200),'15L':(8,12,0),'33R':(25,-1,0),'15R':(0,13,172),'33L':(-8,38,180),'06R':(45,2,0),'24L':(-45,-1,0)}
for r in runways:
  A,B=r['a']['p'],r['b']['p'];L=math.dist(A,B);u=((B[0]-A[0])/L,(B[1]-A[1])/L)
  for e,s in ((r['a'],u),(r['b'],(-u[0],-u[1]))):
    o,k,d=FIX[e['id']];x,y=e['p'];e['p']=r1((x-s[0]*o-s[1]*k,y-s[1]*o+s[0]*k));e['displaced']=d
# taxi network
s=open(SRC+'groundnet.xml').read()
dm=lambda v:(1 if v[0] in'NE' else -1)*(float(v[1:].split()[0])+float(v.split()[1])/60)
at=lambda b:dict(re.findall(r'(\w+)="([^"]*)"',b))
nodes={}
for b in re.findall(r'<(?:node|Parking) ([^>]*)>',s):
  a=at(b);nodes[a['index']]={'p':r1(xy(dm(a['lat']),dm(a['lon']))),'rw':int(a.get('isOnRunway','0'))}
  if 'airlineCodes' in a: nodes[a['index']].update(gate=a['name'],codes=a['airlineCodes'])
arcs=[[*(at(b)[k] for k in('begin','end','name')),int(at(b)['isPushBackRoute'])] for b in re.findall(r'<arc ([^>]*)>',s)]
ids={k:i for i,k in enumerate(nodes)}
net={'nodes':list(nodes.values()),'arcs':[[ids[a],ids[b],n,p] for a,b,n,p in arcs if a in ids and b in ids]}
# taxiway letters: one sign every ~700 m along each named taxiway
signs=[];by=collections.defaultdict(list)
for a,b,n,p in net['arcs']:
  if re.fullmatch(r'[A-Z]{1,2}\d?',n or '') and a<b:
    A,B=net['nodes'][a]['p'],net['nodes'][b]['p'];by[n].append((math.dist(A,B),[(A[0]+B[0])/2,(A[1]+B[1])/2]))
for n,l in by.items():
  got=[]
  for d,m in sorted(l,reverse=True):
    if all(math.dist(m,g)>(700 if len(n)==1 else 400) for g in got): got.append(m)
  signs+=[{'n':n,'p':r1(m)} for m in got]
# buildings: outlines traced from the aerial photo, used to keep the dark apron tint off the roofs
B=[]
def b(name,h,*p): B.append({'n':name,'h':h,'p':[list(q) for q in p]})
b('Terminal 1',28,(1282,-535),(1338,-588),(1372,-556),(1410,-532),(1452,-520),(1500,-518),(1548,-527),(1590,-548),(1630,-578),(1686,-522),(1625,-470),(1620,-418),(1574,-405),(1532,-380),(1496,-345),(1493,-40),(1499,-34),(1532,-59),(1586,-16),(1565,7),(1529,28),(1493,38),(1457,40),(1422,34),(1386,16),(1354,-14),(1413,-66),(1440,-38),(1449,-40),(1453,-333),(1433,-363),(1389,-405),(1347,-429),(1293,-444),(1233,-444),(1089,-284),(1056,-275),(1022,-314),(1089,-372),(1197,-462),(1209,-477),(1206,-555),(1222,-545),(1229,-470),(1293,-470),(1310,-492))
b('Terminal 1',18,(1095,-675),(1107,-687),(1161,-642),(1233,-573),(1293,-507),(1284,-495),(1245,-531),(1203,-573))
b('Terminal 1',14,(1639,-414),(1709,-352),(1731,-381),(1775,-341),(1797,-341),(1848,-286),(1892,-275),(1914,-256),(1888,-231),(1855,-227),(1833,-216),(1709,-341),(1635,-405))
b('Terminal 3',24,(648,-1188),(678,-1188),(680,-1137),(707,-1080),(751,-1029),(811,-990),(865,-969),(928,-962),(979,-960),(976,-899),(926,-898),(859,-892),(853,-886),(802,-706),(847,-703),(844,-676),(812,-674),(825,-620),(825,-599),(787,-597),(757,-610),(727,-637),(713,-663),(763,-706),(778,-754),(817,-874),(826,-916),(799,-931),(740,-975),(698,-1029),(686,-1022),(647,-1023),(507,-925),(477,-898),(456,-922),(462,-943),(498,-957),(606,-1029),(609,-1077),(594,-1101),(585,-1143),(603,-1167),(627,-1161))
b('Terminal 3',14,(198,-1074),(244,-1119),(259,-1113),(337,-1193),(348,-1178),(220,-1057))
b('Parking',20,(1301,-766),(1380,-844),(1426,-828),(1469,-795),(1513,-830),(1548,-804),(1580,-756),(1588,-716),(1582,-673),(1559,-639),(1521,-615),(1479,-612),(1436,-618),(1415,-633))
b('Parking',16,(790,-1165),(850,-1190),(1050,-1110),(1040,-1040),(930,-1015),(800,-1060))
b('Infield',14,(-583,-360),(-433,-497),(-360,-417),(-377,-393),(-437,-447),(-527,-363),(-473,-303),(-503,-280))
b('Cargo',14,(-213,-410),(-145,-350),(-330,-175),(-393,-240))
b('Cargo',14,(-420,-203),(-387,-170),(-480,-71),(-523,-120))
b('Cargo',14,(-207,77),(-7,-100),(63,-27),(-143,153))
b('Cargo',12,(30,-113),(57,-130),(150,-53),(100,-10))
b('Cargo',14,(209,212),(405,421),(312,487),(150,289))
b('Tower',20,(50,130),(103,170),(40,197),(21,173))
b('Hangar',16,(97,90),(210,0),(267,43),(163,147))
b('Hangar',14,(-44,359),(7,307),(95,403),(51,480),(0,410))
b('Hangar',12,(183,575),(246,527),(268,531),(301,568),(235,626))
b('Hangar',24,(-33,-1361),(103,-1490),(162,-1407),(37,-1290))
b('Hangar',24,(183,-1583),(240,-1643),(307,-1577),(253,-1510))
b('Hangar',24,(240,-1492),(302,-1555),(425,-1453),(506,-1351),(506,-1334),(467,-1298),(434,-1289))
b('Hangar',20,(265,-1289),(343,-1214),(277,-1151),(196,-1223))
b('FedEx',16,(-2416,-784),(-2323,-895),(-2251,-835),(-2359,-724))
b('FedEx',14,(-2448,-1023),(-2374,-1089),(-2293,-1020),(-2401,-963))
b('Hangar',16,(-1989,-1704),(-1938,-1752),(-1887,-1692),(-1938,-1656))
b('Hangar',16,(-1920,-1626),(-1878,-1659),(-1807,-1617),(-1860,-1566))
b('Hangar',16,(-1756,-1845),(-1684,-1912),(-1651,-1887),(-1729,-1815))
b('Hangar',16,(-1630,-1848),(-1579,-1896),(-1534,-1848),(-1579,-1806))
b('Hangar',16,(-1644,-1709),(-1566,-1782),(-1508,-1719),(-1584,-1647))
b('Cargo',12,(-1504,-1718),(-1477,-1745),(-1434,-1703),(-1463,-1674))
b('Cargo',12,(-1510,-1589),(-1480,-1619),(-1438,-1583),(-1408,-1559),(-1450,-1526),(-1471,-1544))
b('Cargo',10,(-1378,-1631),(-1354,-1652),(-1338,-1631),(-1354,-1610))
b('Hangar',14,(-1765,-1542),(-1711,-1587),(-1690,-1563),(-1741,-1515))
json.dump({'runways':runways,'pavement':pave,'lines':lines,'stands':stands,'tower':tower,'net':net,'signs':signs,'buildings':B},open(OUT+'airfield.json','w'),separators=(',',':'))
# ---- roads ----
R=json.load(open(SRC+'roads_raw.json'))
key=lambda p:(round(p[0]/4),round(p[1]/4));G=collections.defaultdict(dict)
for l in R:
  for p,q in zip(l,l[1:]):
    a,c=key(p),key(q)
    if a!=c: d=math.dist(p,q);G[a][c]=d;G[c][a]=d
K=list(G)
# join tile seams
grid=collections.defaultdict(list)
for k in K: grid[(k[0]//4,k[1]//4)].append(k)
for k in K:
  if len(G[k])==1:
    for dx in(-1,0,1):
      for dy in(-1,0,1):
        for m in grid[(k[0]//4+dx,k[1]//4+dy)]:
          if m!=k and m not in G[k] and math.dist(k,m)<5: G[k][m]=G[m][k]=math.dist(k,m)*4
near=lambda p:min(K,key=lambda k:math.dist((k[0]*4,k[1]*4),p))
def route(w):
  o=[]
  for a,c in zip(w,w[1:]):
    a,c=near(a),near(c);d={a:0};pr={};h=[(0,a)]
    while h:
      x,u=heapq.heappop(h)
      if u==c: break
      if x>d[u]: continue
      for v,z in G[u].items():
        if x+z<d.get(v,1e18): d[v]=x+z;pr[v]=u;heapq.heappush(h,(x+z,v))
    if c not in d: print('no path',a,c);continue
    q=[c]
    while q[-1]!=a: q.append(pr[q[-1]])
    o+=[(k[0]*4,k[1]*4) for k in q[::-1]][1 if o else 0:]
  return o
def dp(p,e):
  if len(p)<3: return p
  a,c=p[0],p[-1];L=math.dist(a,c) or 1;m,i=max((abs((c[0]-a[0])*(a[1]-q[1])-(a[0]-q[0])*(c[1]-a[1]))/L if a!=c else math.dist(a,q),j) for j,q in enumerate(p[1:-1],1))
  return dp(p[:i+1],e)[:-1]+dp(p[i:],e) if m>e else [a,c]
W=json.load(open(SRC+'road_waypoints.json'));named=[]
for n,o in W.items():
  p=dp([tuple(q) for q in o.get('pre',[])]+route(o['via'])+[tuple(q) for q in o.get('post',[])],4 if o['lanes']>2 else 3);L=sum(math.dist(a,c) for a,c in zip(p,p[1:]));direct=sum(math.dist(a,c) for a,c in zip(o['via'],o['via'][1:]))
  print(n,len(p),round(L),'ratio',round(L/direct,2));named.append({'n':n,'lanes':o['lanes'],'kmh':o['kmh'],'shield':o.get('shield',0),'p':[[round(a),round(c)] for a,c in p]})
loc=[[[round(a),round(c)] for a,c in dp(l,2)] for l in R]
json.dump({'named':named,'local':loc},open(OUT+'roads.json','w'),separators=(',',':'))
for f in('airfield','roads'): print(f,os.path.getsize(OUT+f+'.json')//1024,'KB')
print(len(pave),'pavements',len(stands),'stands',len(net['nodes']),'taxi nodes',{k:len(v) for k,v in lines.items()},len(B),'buildings',len(signs),'signs')
