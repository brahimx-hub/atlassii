# cuts the pictures of case.html into moving layers -> poster/f/*.webp  (needs NAME.png and NAME_m.png, the isnet matte, in the current folder)
from PIL import Image,ImageDraw,ImageFilter
import numpy as np,os
from scipy import ndimage as nd
O='/home/user/atlassii/video/poster/f/';os.makedirs(O,exist_ok=True)
rgb=lambda n:np.asarray(Image.open(n+'.png').convert('RGB')).astype(float)
mat=lambda n:np.clip((np.asarray(Image.open(n+'_m.png')).astype(float)/255-.12)/.76,0,1)
def poly(sh,p,blur=1.2):m=Image.new('L',sh[1::-1],0);ImageDraw.Draw(m).polygon([tuple(q) for q in p],fill=255);return np.asarray(m.filter(ImageFilter.GaussianBlur(blur)))/255.
def save(a,al,n):Image.fromarray(np.dstack([a,al*255]).clip(0,255).astype(np.uint8)).save(O+n+'.webp',quality=91,method=4)
def handle(a,x0,y0,x1,y1): # the suitcase has one handle in the whole film: saffron
    s=a[y0:y1,x0:x1];t=np.clip((s[...,2]-s[...,0]-2)/14,0,1);t=nd.gaussian_filter(nd.grey_closing(t,5),1)[...,None];l=s.mean(2,keepdims=True)
    s[:]=s*(1-t)+t*np.clip(np.array([226,140,26.])*(l/82)**.8,0,255);return a
def unmix(a,m): # light things (steam, sparks, tea) on a dark wall -> colour and transparency
    w=(nd.maximum_filter(m,25)<.05).astype(float)+1e-4;B=np.dstack([nd.gaussian_filter(a[...,c]*w,90)/nd.gaussian_filter(w,90) for c in range(3)])
    al=np.clip(((a-B)/(250-B)).max(2)*1.25-.035,0,1);return np.clip(B+(a-B)/np.maximum(al,.05)[...,None],0,255),al
c=handle(rgb('chain'),600,300,1010,500);save(c,mat('chain'),'chain')
b=handle(rgb('belt'),560,360,845,482);q=lambda p:[((x-610)*2.285,(y-4)*2.285) for x,y in p]
save(b,np.maximum(mat('belt'),0)*poly(b.shape,q([(798,165),(1042,165),(1036,400),(1034,503),(1018,519),(985,526),(812,508),(803,494),(803,400)])),'rider')
k=rgb('book');m=mat('book');q=lambda p:[(x*1.879,y*1.879) for x,y in p]
R=[[(94,474),(117,356),(142,336),(326,336),(330,400),(327,626),(212,668),(111,617),(111,484)],[(312,400),(320,308),(545,308),(549,400),(540,628),(420,670),(327,626)],[(540,336),(750,336),(777,474),(760,484),(760,617),(650,668),(540,626)]]
P=[poly(k.shape,q(r)) for r in R];P[1]=P[1];P[0]=P[0]*(1-P[1]);P[2]=P[2]*(1-P[1])
for i in range(3):save(k,m*P[i],'room%d'%i)
inside=nd.binary_dilation(sum(P)>.3,iterations=5);y=np.arange(k.shape[0])[:,None]/1.879;base=k.copy();pg=np.array([236,226,208.])*(1-.10*np.clip((640-y)/60,0,1))[...,None];base[inside]=np.broadcast_to(pg,k.shape)[inside]
save(base,m*np.clip((y-588)/3,0,1),'book')
t=rgb('tea');m=mat('tea');q=lambda p:[((x-606)*1.587,(y-1078)*1.587) for x,y in p];pot=poly(t.shape,q([(1046,1322),(1080,1322),(1112,1345),(1125,1300),(1120,1095),(1420,1095),(1420,1480),(1180,1480),(1090,1440),(1066,1362),(1046,1348)]))
st=poly(t.shape,q([(1036,1346),(1064,1350),(1012,1500),(990,1610),(972,1720),(968,1802),(946,1802),(950,1720),(968,1600),(992,1500),(1012,1400)]));gl=poly(t.shape,q([(835,1750),(935,1748),(944,1790),(1020,1788),(1020,2092),(835,2092)]))
C,al=unmix(t,m);save(t,m*pot,'pot');save(t,m*gl,'glass');save(C,np.clip(al*1.5,0,1)*st*(1-pot)*(1-gl),'stream');save(C,al*(1-pot)*(1-gl)*(1-st*.85),'steam')
a=handle(rgb('ajar'),489,930,860,1140);m=mat('ajar');C,al=unmix(a,m);q=lambda p:[((x-862)*1.587,y*1.587) for x,y in p]
lid=poly(a.shape,q([(960,330),(1625,330),(1625,455),(1600,476),(985,476),(960,455)]));solid=nd.binary_opening(m>.9,iterations=12);sl=nd.gaussian_filter(solid.astype(float),1.5)
al2=np.maximum(m*np.clip(nd.gaussian_filter((m>.6).astype(float),1.2),0,1),al);col=np.where((m>.6)[...,None],a,C);save(a,m*lid,'ajarlid');save(col,al2*(1-lid),'ajar')
r=np.asarray(Image.open('ring7.png').convert('RGB')).astype(float);save(r,mat('ring7'),'ring')
if os.path.exists('empty.png'):save(rgb('empty'),mat('empty'),'belt')
for i in range(4): # plain bank notes: no country's money
    n=Image.open(O+f'../note{i}.webp').convert('RGBA');v=np.asarray(n).astype(float);A=v[...,3:]/255;w=nd.gaussian_filter(A[...,0],11)+1e-3;s=np.dstack([nd.gaussian_filter(v[...,c]*A[...,0],11)/w for c in range(3)]);e=nd.distance_transform_edt(A[...,0]>.5);L=((e>9)&(e<13))[...,None];s=s*(1+.35*nd.gaussian_filter(L[...,0].astype(float),1)[...,None]);save(s,A[...,0],f'note{i}')
print(os.listdir(O))
