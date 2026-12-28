import cv2,json,numpy as np
F=np.float32;f3=lambda m:cv2.merge([m]*3)
c22=cv2.imread('c22.png');W,H=4864,3920
def place(img,res,x0,y0,w=W,h=H,R=1.25,X=-3050,Y=-2500,inter=cv2.INTER_CUBIC):
  s=res/R;M=F([[s,0,(x0-X)/R+(s-1)/2],[0,s,(y0-Y)/R+(s-1)/2]]);return cv2.warpAffine(img,M,(w,h),flags=inter)
a2=place(c22,1.25,-3050,-2500);b2=place(cv2.imread('c21.png'),2,-3050,-2400);c2=place(cv2.imread('c20.png'),2,-3050,-2400)
# fine registration of the older years to 2022
g=lambda i:cv2.cvtColor(i,cv2.COLOR_BGR2GRAY)
for n,im in(('21',b2),('20',c2)):
  s=[cv2.phaseCorrelate(F(g(a2)[y:y+1024,x:x+1024]),F(g(im)[y:y+1024,x:x+1024]),cv2.createHanningWindow((1024,1024),cv2.CV_32F)) for x,y in((200,1200),(1500,900),(2400,1500),(1500,2300))];print(n,[(round(p[0][0],1),round(p[0][1],1),round(p[1],2)) for p in s])
ok=lambda i:cv2.erode((i.max(2)>8).astype(np.uint8),np.ones((5,5)))
def match(i,m,ref,rm):
  k=(m>0)&(rm>0);o=F(i)
  for c in range(3):
    p=i[...,c][k];q=ref[...,c][k];o[...,c]=(o[...,c]-p.mean())*(q.std()/p.std())+q.mean()
  return np.clip(o,0,255).astype(np.uint8)
big=lambda m:cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((25,25)))
ma,mb,mc=[big(ok(i)) for i in(a2,b2,c2)];ma[:,4540:]=0
b2=match(b2,mb,a2,ma);c2=match(c2,mc,a2,ma)
tor=cv2.imread('oT.png');mis=cv2.imread('oM.png')
def tmask(t):
  k=((t.max(2)>10)&(t.min(2)<250)).astype(np.uint8);k=cv2.morphologyEx(k,cv2.MORPH_CLOSE,np.ones((41,41)));k=cv2.morphologyEx(k,cv2.MORPH_OPEN,np.ones((61,61)));return cv2.erode(k,np.ones((13,13)))
mt=tmask(tor);mm=cv2.erode(big((mis.max(2)>8).astype(np.uint8)),np.ones((9,9)))
tor=match(tor,mt,mis,mm)
t2=place(tor,5,-11400,-9800);mt2=place(mt*255,5,-11400,-9800,inter=1)//128
fill=lambda base,m,i:np.where(f3(m)>0,i,base)
mi2=place(mis,5,-11400,-9800);A=fill(fill(fill(fill(t2,place(mm*255,5,-11400,-9800,inter=1)//128,mi2),mc,c2),mb,b2),ma,a2);B=fill(A,mb,b2);C=fill(A,mc,c2)
med=np.maximum(np.minimum(A,B),np.minimum(np.maximum(A,B),C))
# 2022 is sharpest: keep it unless it differs from what the other two years agree on
d=cv2.GaussianBlur(np.abs(F(A)-F(med)).max(2),(0,0),2.2);agree=cv2.GaussianBlur(np.abs(F(B)-F(C)).max(2),(0,0),2.5)
a=json.load(open('/root/pearson-tower/public/data/airfield.json'));P=lambda r:np.int32([[(x+3050)/1.25,(y+2500)/1.25] for x,y in r])
apron=np.zeros((H,W),np.uint8)
for q in a['pavement']: cv2.fillPoly(apron,[P(r) for r in q['r']],255)
apron=cv2.dilate(apron,np.ones((13,13)))
for r in a['runways']: cv2.line(apron,tuple(int(v) for v in P([r['a']['p']])[0]),tuple(int(v) for v in P([r['b']['p']])[0]),255,130)
lim=np.where(apron>0,9.,60.);k=np.clip((d-lim)/8,0,1)
k=cv2.GaussianBlur(cv2.dilate(F(k),np.ones((7,7))),(0,0),2)
out=F(A)*(1-f3(k))+F(med)*f3(k)
# aprons: aircraft standing there on the day of the photo are painted out by hand-marked spots; terminal roofs are protected
PL=[(2890,1138,14),(2809,1214,20),(2780,1234,20),(2767,1270,16),(2792,1293,18),(2811,1315,18),(2842,1322,18),(2898,1260,18),(2985,1230,18),(2963,1355,20),(3156,1325,18),(3135,1530,32),(3266,1506,18),(3365,1565,20),(3368,1608,20),(3288,1650,20),(3257,1670,20),(3231,1708,20),(3218,1779,20),(3455,1685,20),(3489,1693,20),(3425,1704,14),(3429,1752,20),(3393,1764,20),(3555,1724,20),(3690,1762,18),(3695,1815,20),(3563,1842,20),(3518,1908,34),(3479,1945,18),(3237,1890,36),(3753,2029,20),(3508,2050,36),(3725,1709,18),(3557,2086,18),(3668,2088,36),(3958,1512,38),(4034,1497,36),(3908,1541,16),(4128,1600,42),(3861,1685,18),(3885,1713,18),(4170,1662,20),(4195,1637,20),(3926,1789,14),(2018,1614,18),(1973,1664,18),(2175,1632,20),(2360,1752,32),(2230,1878,32),(2353,1922,20),(2333,1950,20),(2285,1988,20),(2263,2014,20),(2627,2114,16),(2701,2082,18),(2743,2121,14),(2680,2060,14),(2805,2226,20),(2177,730,36),(2510,705,18),(2588,760,16),(2348,819,20),(2297,856,18),(2586,1266,14),(2537,1027,16),(2508,1062,34),(2613,1079,16),(2572,1117,18),(2778,1015,36),(2752,1070,18),(2929,994,16),(2924,1022,14),(2907,1048,16),(2892,1074,16),(2895,1139,14),(695,1330,20),(662,1367,28),(628,1399,30),(555,1466,20),(702,1478,24),(667,1514,24),(1065,800,11),(1068,871,11),(1028,894,10),(1043,905,11),(1048,918,10),(1061,930,11),(1086,945,11),(1104,936,14),(1122,914,14),(1187,865,12),(1141,499,10),(1095,527,11),(1066,556,11),(1154,553,11),(1138,567,11),(1109,593,11),(1012,628,20),(971,674,20),(1248,668,11),(1199,707,11),(1085,765,11),(4283,1379,42),(4328,1397,20),(4388,1462,34),(4431,1516,36),(3280,1392,18),(3272,1419,12),(3911,1542,14),(4278,1580,18)]
ROOF=[[(2975,1165),(2940,1170),(2845,1228),(2805,1262),(2815,1285),(2835,1285),(2855,1260),(2960,1180)],[(2905,1080),(2930,1175),(2990,1180),(3090,1255),(3180,1285),(3225,1285),(3225,1080)],[(3100,1250),(3125,1255),(3085,1435),(3100,1520),(3060,1525),(3010,1470),(3050,1430)],[(3400,1610),(3435,1650),(3290,1785),(3258,1745)],[(3310,1440),(3420,1540),(3435,1620),(3400,1615),(3405,1560),(3390,1535),(3310,1455)],[(3420,1620),(3480,1622),(3560,1645),(3620,1690),(3690,1645),(3735,1640),(3735,1662),(3690,1680),(3638,1725),(3600,1725),(3550,1675),(3480,1650),(3425,1650)],[(3602,1715),(3636,1715),(3636,1975),(3602,1975)],[(3560,1940),(3600,1970),(3640,1970),(3665,1945),(3712,1992),(3680,2020),(3620,2035),(3560,2020),(3520,1990)],[(1975,1705),(2090,1600),(2155,1668),(2135,1690),(2085,1640),(2025,1700),(2060,1755),(2040,1775)],[(3825,1725),(3830,1700),(3920,1810),(3910,1825)]]
con=np.zeros((H,W),np.uint8)
for q in a['pavement']:
  if q['s']==2: cv2.fillPoly(con,[P(r) for r in q['r']],255)
near=cv2.dilate(cv2.resize(con,None,fx=.25,fy=.25,interpolation=0),np.ones((9,9)));near=cv2.resize(near,(W,H),interpolation=0)
roof=np.zeros((H,W),np.uint8);[cv2.fillPoly(roof,[np.int32(r)],255) for r in ROOF]
kk=f3(F((near>0)|(roof>0)));out=out*(1-kk)+F(A)*kk
rn=np.random.default_rng(3)
for x,y,r in PL:
  R0=int(r*2.2);s=np.s_[max(0,y-R0):y+R0,max(0,x-R0):x+R0];p=out[s];h,w=p.shape[:2];yy,xx=np.mgrid[0:h,0:w];dd=np.hypot(yy-(y-s[0].start),xx-(x-s[1].start));free=(dd>r)&(roof[s]==0)
  L0=p.mean(2);v=p[free];md=np.median(v,0);kp=np.abs(v.mean(1)-md.mean())<16;v=v[kp];yf=yy[free][kp];xf=xx[free][kp];Q=np.c_[np.ones(len(v)),yf,xf];co=np.linalg.lstsq(Q,v,rcond=None)[0]
  tone=np.stack([co[0,c]+co[1,c]*yy+co[2,c]*xx for c in range(3)],2)+rn.normal(0,3,(h,w,1))
  m=((np.abs(p-tone).max(2)>15)&(dd<r)&(roof[s]==0)).astype(np.uint8);m=cv2.GaussianBlur(F(cv2.dilate(m,np.ones((5,5))))*(roof[s]==0),(0,0),1.6);out[s]=p*(1-m[...,None])+tone*m[...,None]
core=np.clip(out,0,255).astype(np.uint8);cv2.imwrite('core.png',core)
# surroundings, 5 m a pixel
sat=place(cv2.imread('sat.png'),10,-11400,-9800+0,4560,3920,5,-11400,-9800)
ms=np.zeros((3920,4560),np.uint8);ms[:,:3030]=1;sat[:,3040:]=60
sat=match(sat,ms,mis,mm)
fe=lambda m,s=9:f3(np.clip(cv2.GaussianBlur(F(cv2.erode(m,np.ones((s*2+1,)*2))),(0,0),s*.6),0,1))
o=F(sat);w=fe(mt);o=o*(1-w)+F(tor)*w;w=fe(mm);o=o*(1-w)+F(mis)*w
# feather the sharp centre photo into the surroundings so no edge shows
up=cv2.resize(np.clip(o,0,255).astype(np.uint8)[1460:1460+980,1670:1670+1216],(W,H),interpolation=cv2.INTER_CUBIC);e=np.zeros((H,W),F);e[90:-90,90:-90]=1;e=f3(cv2.GaussianBlur(e,(0,0),32));core=np.clip(F(core)*e+F(up)*(1-e),0,255).astype(np.uint8);cv2.imwrite('core.png',core)
cc=cv2.resize(core,(1216,980),interpolation=cv2.INTER_AREA);x0=int((-3050+11400)/5);y0=int((-2500+9800)/5);o[y0:y0+980,x0:x0+1216]=cc
cv2.imwrite('outer.png',np.clip(o,0,255).astype(np.uint8))
cv2.imwrite('v1.jpg',core[900:2500,2700:4300]);cv2.imwrite('v2.jpg',cv2.resize(cv2.imread('outer.png'),(1500,1290),interpolation=cv2.INTER_AREA))
