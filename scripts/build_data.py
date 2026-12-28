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
# buildings: outlines fitted to the surveyed gate noses
B=[]
def b(name,h,*p): B.append({'n':name,'h':h,'p':[list(q) for q in p]})
def bar(name,h,a,c,w):
  L=math.dist(a,c);nx,ny=-(c[1]-a[1])/L*w/2,(c[0]-a[0])/L*w/2
  b(name,h,*[r1(q) for q in((a[0]+nx,a[1]+ny),(c[0]+nx,c[1]+ny),(c[0]-nx,c[1]-ny),(a[0]-nx,a[1]-ny))])
b('Terminal 1',28,(1195,-612),(1240,-650),(1268,-628),(1320,-572),(1392,-520),(1450,-498),(1520,-488),(1524,-404),(1440,-404),(1375,-432),(1300,-478),(1268,-448),(1215,-405),(1180,-380),(1160,-345),(1130,-305),(1100,-280),(1075,-265),(1052,-275),(1025,-295),(1000,-330),(1035,-355),(1065,-390),(1112,-405),(1165,-432),(1196,-470),(1200,-540))
b('Terminal 1',18,(1046,-752),(1066,-762),(1112,-706),(1146,-666),(1215,-606),(1195,-572),(1130,-640),(1098,-680),(1078,-716))
b('Terminal 1',18,(1438,-420),(1507,-420),(1508,-150),(1565,-125),(1585,-100),(1615,-50),(1600,-15),(1568,3),(1525,38),(1470,38),(1412,35),(1365,10),(1325,0),(1315,-45),(1335,-75),(1395,-100),(1438,-150))
b('Terminal 3',24,(642,-1262),(672,-1262),(690,-1190),(752,-1052),(925,-982),(905,-905),(868,-868),(844,-799),(834,-752),(825,-707),(833,-641),(840,-595),(818,-584),(795,-580),(770,-608),(738,-632),(746,-672),(783,-728),(806,-770),(815,-830),(800,-902),(735,-945),(705,-970),(640,-968),(590,-945),(552,-925),(528,-895),(500,-868),(476,-875),(480,-895),(512,-912),(548,-940),(577,-965),(606,-990),(640,-1050),(630,-1120))
bar('Terminal 3',14,(152,-1004),(420,-1240),24)
b('Parking',20,(1440,-830),(1580,-860),(1600,-690),(1560,-610),(1470,-610),(1425,-690))
b('Parking',16,(790,-1165),(850,-1190),(1050,-1110),(1040,-1040),(930,-1015),(800,-1060))
S={x['name']:x for x in stands}
def nose(x,d=38): t=math.radians(x['h']);return (x['p'][0]+d*math.sin(t),x['p'][1]-d*math.cos(t))
pt=[nose(S['Gate %d'%i]) for i in range(521,532)]
b('Infield',14,*[r1(p) for p in pt])
c1=[nose(S['Cargo Ramp %d'%i],55) for i in(601,609)]
for name,h,poly in (('Hangar',22,None),):
  for f in pave:
    xs=[p[0] for p in f['r'][0]];ys=[p[1] for p in f['r'][0]];cx,cy=sum(xs)/len(xs),sum(ys)/len(ys)
    if len(f['r'][0])<=6 and f['s']==1:
      A=abs(sum(f['r'][0][i-1][0]*f['r'][0][i][1]-f['r'][0][i][0]*f['r'][0][i-1][1] for i in range(len(xs))))/2
      if any(math.dist((cx,cy),q)<130 for q in((2500,700),(2250,960),(-70,390),(70,520),(200,560),(300,640),(-200,60),(20,190))) and 3000<A<130000:
        b(name,h,*[r1((cx+(p[0]-cx)*.72,cy+(p[1]-cy)*.72)) for p in f['r'][0]])
bar('FedEx',18,(-2440,-880),(-2290,-1040),95)
bar('Cargo',18,(-1905,-1640),(-1760,-1900),70)
bar('Cargo',18,(-1770,-1450),(-1600,-1290),60)
bar('Hangar',24,(-150,-1720),(60,-1610),110);bar('Hangar',24,(330,-1560),(640,-1330),110)
B=[q for q in B if q['n']!='Hangar' or math.dist(q['p'][0],q['p'][2])>40]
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
