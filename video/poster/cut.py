from PIL import Image,ImageDraw,ImageFilter
import numpy as np
from scipy import ndimage as nd
O='/home/user/atlassii/video/poster/';o=lambda n:Image.open(n+'.png').convert('RGBA')
save=lambda im,n:im.save(O+n+'.webp',quality=92,method=4)
def part(im,poly,blur=2):  # -> inside, outside
    m=Image.new('L',im.size,0);ImageDraw.Draw(m).polygon(poly,fill=255);m=np.asarray(m.filter(ImageFilter.GaussianBlur(blur)))/255.;a=np.asarray(im).astype(float);p=a.copy();q=a.copy();p[...,3]*=m;q[...,3]*=1-m
    return[Image.fromarray(v.astype(np.uint8)) for v in(p,q)]
T=lambda pts,dx,dy=4:[((x-dx)*2.7,(y-dy)*2.7) for x,y in pts]
save(o('case'),'case');save(o('cage'),'cage')
a=np.asarray(Image.open('case0.png').convert('RGB')).astype(float);ca=np.asarray(o('case'))[...,3]/255.
s=np.clip((a[...,0]-a[...,2]-50)/32,0,1);s*=np.clip((np.arange(2025)-1330)/60,0,1)[:,None]*(1-ca);s=np.minimum(s,nd.gaussian_filter((s>.4).astype(float),6)*2.2).clip(0,1)
s*=np.clip((1540-np.arange(1620))/110,0,1)[None]
save(Image.fromarray(np.dstack([a,s*255]).astype(np.uint8)),'sand')
b=o('bell');A=np.asarray(b)[...,3]>20;L,n=nd.label(A);sz=nd.sum(A,L,range(1,n+1));k=np.argsort(-sz);main=nd.binary_dilation(L==k[0]+1,iterations=3)
B=np.asarray(b).copy()
for i in range(4):
    m=nd.binary_dilation(L==k[i+1]+1,iterations=2);ys,xs=np.where(m);c=B.copy();c[...,3]=c[...,3]*m;Image.fromarray(c[ys.min():ys.max()+1,xs.min():xs.max()+1]).save(O+f'note{i}.webp',quality=90);print('note',i,xs.mean().round(),ys.mean().round(),sz[k[i+1]])
B[...,3]=B[...,3]*main
d,u=part(Image.fromarray(B),T([(700,376),(752,376),(790,362),(835,340),(870,323),(905,316),(945,312),(1000,304),(1070,298),(1090,60),(680,60)],612),3)
save(d,'dome');save(u,'bowl')
l,f=part(o('home'),[(0,0),(1620,0),(1620,1110),(0,1110)],.5);save(l,'lid');save(f,'base')
t,r=part(o('key'),[(x*2.7,y*2.7) for x,y in[(383,303),(420,285),(450,420),(430,720),(240,720),(256,640),(296,540),(352,380)]],1.5);save(t,'tassel');save(r,'key')
