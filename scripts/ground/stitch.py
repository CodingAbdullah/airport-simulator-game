import glob,os,json,cv2,numpy as np
D=sorted(glob.glob('/tmp/claude-tool-results/*/mcp-remote-browser-blob-*.jpg'),key=lambda f:int(os.path.basename(f).split('-')[4]))
t=lambda f:int(os.path.basename(f).split('-')[4])
core=[f for f in D if 1798382157000<t(f)<1798382166000]; last=[f for f in D if t(f)==1798382137661]
core+=last; b=[f for f in D if 1798382180000<t(f)<1798382188000]; o=[f for f in D if 1798382211000<t(f)<1798382217000]; T=[f for f in D if 1798382294000<=t(f)<1798382302000]
print(len(core),len(b),len(o),len(T))
R=cv2.imread
c22=np.vstack([np.hstack([R(core[r*3+c]) for c in range(3)]) for r in range(5)])
c21=np.vstack([np.hstack([R(b[r*2+c]) for c in range(2)]) for r in range(3)])
c20=np.vstack([np.hstack([R(b[6+r*2+c]) for c in range(2)]) for r in range(3)])
cv2.imwrite('c22.png',c22);cv2.imwrite('c21.png',c21);cv2.imwrite('c20.png',c20)
W,H=1520,784
M=np.zeros((5*H,3*W,3),np.uint8);TT=M.copy()
for f,(c,r) in zip(o,[(1,0),(1,1),(1,2),(1,3),(1,4),(0,1),(0,2),(0,3),(0,4)]): M[r*H:r*H+H,c*W:c*W+W]=R(f)
for f,(c,r) in zip(T,[(1,0),(1,1),(1,2),(1,3),(2,0),(2,1),(2,2),(2,3),(2,4)]): TT[r*H:r*H+H,c*W:c*W+W]=R(f)
cv2.imwrite('oM.png',M);cv2.imwrite('oT.png',TT);print(c22.shape,c21.shape,M.shape)
