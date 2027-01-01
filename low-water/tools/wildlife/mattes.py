# Cuts the heron and the kingfisher out of their photographs: python3 mattes.py workdir
import sys, os
import cv2,numpy as np
K=2048/1932
def grab(src,poly,inner,out,it=8,W=1024,holes=()):
    a=cv2.imread(src);s=W/a.shape[1];b=cv2.resize(a,None,fx=s,fy=s,interpolation=cv2.INTER_AREA)
    m=np.zeros(b.shape[:2],np.uint8);p=lambda q:np.round(np.array(q,float)*s).astype(np.int32)
    cv2.fillPoly(m,[p(poly)],cv2.GC_PR_FGD)
    for q in inner:cv2.polylines(m,[p(q[1:])],False,cv2.GC_FGD,max(2,int(q[0]*s)))
    for q in holes:cv2.fillPoly(m,[p(q)],cv2.GC_BGD)
    bg=np.zeros((1,65));fg=np.zeros((1,65));cv2.grabCut(b,m,None,bg,fg,it,cv2.GC_INIT_WITH_MASK)
    r=((m&1)*255).astype(np.uint8);r=cv2.resize(cv2.GaussianBlur(r,(0,0),.8),(a.shape[1],a.shape[0]),interpolation=cv2.INTER_CUBIC)
    r=np.clip((r.astype(float)-90)*3,0,255).astype(np.uint8);cv2.imwrite(out,r)
    v=a*(r[...,None]/255.)+np.array([255,0,255])*(1-r[...,None]/255.);v=cv2.resize(v.astype(np.uint8),(1400,int(1400*a.shape[0]/a.shape[1])),interpolation=cv2.INTER_AREA)
    k=1400/a.shape[1]
    for g in range(0,a.shape[1],200):
        cv2.line(v,(int(g*k),0),(int(g*k),3000),(0,0,0),1);cv2.line(v,(0,int(g*k)),(3000,int(g*k)),(0,0,0),1);cv2.putText(v,str(g),(int(g*k)+2,12),0,.4,(0,0,0));cv2.putText(v,str(g),(2,int(g*k)+12),0,.4,(0,0,0))
    cv2.imwrite(out.replace('.png','_v.jpg'),v)
if __name__=='__main__':
    os.chdir(sys.argv[1])
    k=lambda L:[(x*K,y*K) for x,y in L]
    poly=k([(60,455),(200,310),(350,215),(440,110),(560,70),(700,110),(770,180),(770,330),(700,420),(660,500),(700,480),(800,340),(900,300),(1050,320),(1300,430),(1560,630),(1720,850),(1890,1200),(1880,1225),(1720,1270),(1550,1180),(1490,1110),(1440,1230),(1330,1380),(1290,1480),(1290,1670),(1230,1690),(1180,1560),(1160,1480),(1050,1660),(1000,1800),(880,1850),(860,1800),(1000,1690),(1060,1400),(1060,1200),(1000,980),(920,920),(700,790),(540,640),(450,480),(480,370),(560,320),(560,280),(400,340),(280,375)])
    inner=[[20]+k([(150,405),(400,260),(520,170),(620,120),(680,220),(670,350),(560,460),(560,560),(640,660),(900,700)]),[120]+k([(880,420),(1000,600),(1300,750),(1600,950)]),[20]+k([(1600,1000),(1830,1180)]),[22]+k([(1070,1000),(1085,1100),(1110,1290),(1080,1440),(1040,1660)]),[22]+k([(1420,1040),(1440,1110),(1380,1230),(1290,1370),(1240,1470),(1250,1560)]),[14]+k([(330,340),(480,270)]),[8]+k([(1520,1090),(1640,1160)])]
    grab('src/heron_729941218.jpg',poly,inner,'heron_m.png')
    k=2048/560
    P=lambda L:[((x-1680)*k,y*k) for x,y in L]
    poly=P([(1684,470),(1760,380),(1830,270),(1900,205),(1950,190),(1950,110),(1980,70),(2050,45),(2100,70),(2120,160),(2232,170),(2232,205),(2135,203),(2115,240),(2110,290),(2060,350),(2010,400),(2000,425),(1975,415),(1900,408),(1850,418),(1780,425),(1700,472)])
    inner=[[60]+P([(1990,140),(2060,150),(2090,180)]),[150]+P([(2020,240),(1950,280),(1870,330)]),[30]+P([(1870,340),(1780,400),(1720,450)]),[16]+P([(2110,175),(2220,178)]),[14]+P([(2110,190),(2210,193)]),[40]+P([(2060,320),(1990,380),(1900,390)])]
    grab('src/kingfisher_757703067.jpg',poly,inner,'king_m.png')
