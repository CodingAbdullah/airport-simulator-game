import cv2,numpy as np
F=np.float32;st=lambda x,a,b:np.clip((x-a)/(b-a),0,1)
import json
AF=json.load(open('/root/pearson-tower/public/data/airfield.json'))
PROP=[[-3000,350],[-2700,-650],[-1950,-2080],[-1300,-2250],[-250,-2250],[400,-1650],[720,-1180],[950,-960],[1250,-600],[1660,-540],[2350,-960],[2800,-600],[2900,0],[2950,500],[2300,1330],[900,2250],[400,2150],[300,1400],[-600,750],[-1500,60],[-2500,650]]
def make(name,px,q):
  im=F(cv2.imread(name+'.png'))/255;im=np.clip((im-.045)*1.04,0,1);B,G,R=cv2.split(im);mx=im.max(2)+.02;L=.114*B+.587*G+.299*R
  Ls=cv2.GaussianBlur(L,(0,0),max(.6,6/px));sm=cv2.GaussianBlur(im,(0,0),2.6/px**.5);b,g,r=cv2.split(sm);m2=sm.max(2)+.02
  warm=(r-b)/m2;grn=(g-(r+b)/2)/m2;red=(r-g)/m2
  x0,y0=(-3050,-2500) if name=='core' else (-11400,-9800);P=lambda r:np.int32([[(x-x0)/px*8,(y-y0)/px*8] for x,y in r])
  pv=np.zeros(L.shape,np.uint8)
  for pq in AF['pavement']: cv2.fillPoly(pv,[P(r) for r in pq['r']],255,cv2.LINE_AA,3)
  pr=np.zeros(L.shape,np.uint8);cv2.fillPoly(pr,[P(PROP)],255,cv2.LINE_AA,3);pv=F(cv2.GaussianBlur(pv,(0,0),max(.6,1.2/px)))/255;pr=F(cv2.GaussianBlur(pr,(0,0),12/px))/255
  lo=.165-.045*pr
  veg=np.maximum(st(warm,lo,lo+.075)*(1-st(red,.15,.2)*st(Ls,.27,.33)),st(grn,.045,.085)*st(warm,.1,.16))*(1-st(Ls,.62,.74));veg=cv2.GaussianBlur(veg,(0,0),.9)*(1-pv*(1-st(warm,.17,.225)))
  tree=veg*(1-st(Ls,.27,.36));v=veg[...,None];t=tree[...,None];l=L[...,None]
  C=lambda r,g,b:F([b,g,r]);im=np.clip(im*F([1.085,1.0,.985]),0,1)
  mix=lambda a,b,k:a*(1-k)+b*k
  grass=l*C(.93,1.08,.60)*.96;wood=(l*.95+.035)*C(.70,1.03,.55)
  summer=mix(im,mix(grass,wood,t/np.maximum(v,1e-3)),v*.92)
  spring=mix(im,summer,.5)
  h,w=L.shape;rn=np.random.default_rng(5);n=lambda s:cv2.resize(F(rn.random((int(h*px/s)+2,int(w*px/s)+2))),(w,h),interpolation=cv2.INTER_CUBIC)[...,None]
  a=n(26);fw=np.where(a<.4,(l+.05)*C(1.45,.86,.42),np.where(a<.7,(l+.05)*C(1.42,1.08,.42),(l+.03)*C(.86,1.02,.5)));fw=cv2.GaussianBlur(F(fw),(0,0),.6)
  fall=mix(im,mix(l*C(1.06,1.03,.62),fw,t/np.maximum(v,1e-3)),v*.92)
  sn=n(90)*.05;snow=(.80+(l-.42)*.55+sn-.02)*C(.965,.985,1.02);win=im*.9+.07*C(.93,.96,1.)
  roof=(st(Ls,.55,.7)*(1-veg))[...,None];win=mix(win,win*.75+.25,roof*.6);winter=mix(win,mix(snow,(l*.8+.27)*C(.97,.98,1.),t/np.maximum(v,1e-3)*.75),v*.96)
  for k,x in dict(summer=summer,spring=spring,fall=fall,winter=winter).items():
    y=np.clip(x*255,0,255).astype(np.uint8);cv2.imwrite(f'/root/pearson-tower/public/map/{name}-{k}.webp',y,[cv2.IMWRITE_WEBP_QUALITY,q])
    if name=='core': cv2.imwrite(f'se-{k}.jpg',cv2.resize(y,(1216,980),interpolation=cv2.INTER_AREA))
    else: cv2.imwrite(f'so-{k}.jpg',cv2.resize(y,(1140,980),interpolation=cv2.INTER_AREA))
    if k=='summer' and name=='core': cv2.imwrite('z1.jpg',y[1000:2200,2700:4300])
make('core',1.25,68);make('outer',5,60)
