// shared by story.html: clock, easing, text, whip cuts, grain
const W=1080,H=1920,g=c.getContext('2d');
const TEAL='#0d3d45',DEEP='#061f24',SAF='#f2b544',SAND='#e8d6b8',RED='#c2412a',WHITE='#fff',INK='#1b1a1f';
let t=0,frame=-1;
const cl=x=>Math.min(1,Math.max(0,x)),P=(a,b)=>cl((t-a)/(b-a)),mix=(a,b,k)=>a+(b-a)*k;
const out=x=>1-Math.pow(1-x,4),io=x=>x<.5?8*x**4:1-Math.pow(-2*x+2,4)/2,soft=x=>x*x*(3-2*x),inn=x=>x*x*x,back=x=>x<=0?0:1+2.7*(x-1)**3+1.7*(x-1)**2;
const wob=(a,f=18,d=5)=>t<a?0:Math.exp(-d*(t-a))*Math.sin(f*(t-a));
g.imageSmoothingQuality='high';
const rr=(x,y,w,h,r)=>{g.beginPath();g.roundRect(x,y,w,h,r)};
const R=(x,y,w,h,f,r=0)=>{g.fillStyle=f;if(r){rr(x,y,w,h,r);g.fill()}else g.fillRect(x,y,w,h)};
const C=(x,y,r,f,ry)=>{g.fillStyle=f;g.beginPath();g.ellipse(x,y,r,ry||r,0,0,7);g.fill()};
const D=(d,f)=>{g.fillStyle=f;g.fill(new Path2D(d))};
const L=(d,s,w=6,cap='round')=>{g.strokeStyle=s;g.lineWidth=w;g.lineCap=cap;g.lineJoin='round';g.stroke(new Path2D(d))};
const lin=(x0,y0,x1,y1,...s)=>{const l=g.createLinearGradient(x0,y0,x1,y1);s.forEach((q,i)=>l.addColorStop(i/(s.length-1),q));return l};
const glow=(x,y,r,col,a=1)=>{g.save();g.globalCompositeOperation='screen';g.globalAlpha*=a;const l=g.createRadialGradient(x,y,0,x,y,r);l.addColorStop(0,col);l.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=l;g.fillRect(x-r,y-r,r*2,r*2);g.restore()};
const at=(x,y,s,f,rot=0,sx=1)=>{g.save();g.translate(x,y);if(rot)g.rotate(rot);g.scale(s*sx,s);f();g.restore()};
const cam=(x,y,z,f)=>{g.save();g.translate(540,960);g.scale(z,z);g.translate(-x,-y);f();g.restore()};
const seed=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x)};
// words come one after the other: fog, rise or slam
function T(s,x,y,size,col,a,{b=1e9,how='fog',al='center',wt=700,gap=.09,d=.28,max=960,ltr=false}={}){if(t<a||t>b)return;
 g.save();g.direction=ltr?'ltr':'rtl';g.textAlign='center';g.font=`${wt} ${size}px Alx`;let full=g.measureText(s).width;if(full>max){size*=max/full;g.font=`${wt} ${size}px Alx`;full=g.measureText(s).width}
 const q=soft(P(b-.18,b)),ws=ltr?[s]:s.split(' '),sp=g.measureText(' ').width;let X=al=='center'?x+full/2:x;const A=g.globalAlpha;g.fillStyle=col;
 ws.forEach((w,i)=>{const k=cl((t-a-i*gap)/d),ww=g.measureText(w).width,cx=X-ww/2;X-=ww+sp;if(k<=0)return;g.save();
  if(how=='rise'){g.beginPath();g.rect(-3000,y-size*1.15,7000,size*1.65);g.clip();g.globalAlpha=A*cl(k*2)*(1-q);g.fillText(w,cx,y+(1-out(k))*size*1.5)}
  else{const e=out(k),z=how=='slam'?mix(2.1,1,e):mix(1.1,1,e);g.globalAlpha=A*cl(k*1.7)*(1-q);const bl=(1-e)*(how=='slam'?10:12)+q*6;if(bl>.4)g.filter=`blur(${bl}px)`;g.translate(cx,y-size*.35);g.scale(z,z);g.fillText(w,0,size*.35)}
  g.restore()});g.restore()}
const txt=(s,x,y,z,col,ltr=false,wt=700)=>{g.save();g.direction=ltr?'ltr':'rtl';g.textAlign='center';g.font=`${wt} ${z}px Alx`;g.fillStyle=col;g.fillText(s,x,y);g.restore()};
// a speech bubble that pops out of a mouth; lines come word by word
function say(lines,x,y,tx,ty,a,b,{z=78,fill=WHITE,col=INK}={}){if(t<a||t>b)return;g.save();g.font=`700 ${z}px Alx`;g.direction='rtl';const w=Math.max(...lines.map(l=>g.measureText(l).width))+100,h=lines.length*z*1.32+62,k=back(P(a,a+.26))*(1-inn(P(b-.14,b)));x=Math.min(W-w/2-30,Math.max(w/2+30,x));
 g.translate(tx,ty);g.scale(k,k);g.rotate(.015*Math.sin(t*3));g.translate(-tx,-ty);g.shadowColor='rgba(6,20,30,.35)';g.shadowBlur=40;g.shadowOffsetY=16;g.fillStyle=fill;
 const up=ty<y+h/2,by=up?y+20:y+h-20,mx=Math.min(x+w/2-110,Math.max(x-w/2+110,mix(x,tx,.55)));const p=new Path2D();p.roundRect(x-w/2,y,w,h,56);g.fill(p);g.shadowColor='transparent';g.beginPath();g.moveTo(mx-42,by);g.quadraticCurveTo(mx-6,(by+ty)/2,tx,ty);g.quadraticCurveTo(mx+30,(by+ty)/2,mx+42,by);g.fill();g.restore();
 if(k>.6){let n=0;lines.forEach((l,i)=>{T(l,x,y+z*1.18+i*z*1.32,z,col,a+.06+n*.09,{b,d:.18});n+=l.split(' ').length})}}
const arch=new Path2D('M4 60V32a28 28 0 0 1 56 0v28H46V34a14 14 0 0 0-28 0v26H4Z'),door=new Path2D('M18 60V34a14 14 0 0 1 28 0v26Z');
const logo=(x,y,s,a=WHITE,d=SAF,k=1)=>at(x,y,s,()=>{g.translate(-32,-34);g.fillStyle=a;g.fill(arch);C(32,43,7*k,d)});
const gr=[0,1,2,3].map(n=>{const k=document.createElement('canvas');k.width=k.height=540;const x=k.getContext('2d'),d=x.createImageData(540,540);let q=n*7919+1;for(let i=0;i<d.data.length;i+=4){q=(q*16807)%2147483647;d.data[i]=d.data[i+1]=d.data[i+2]=q&255;d.data[i+3]=255}x.putImageData(d,0,0);return k});
const acc=document.createElement('canvas');acc.width=W;acc.height=H;const A2=acc.getContext('2d');
const whip=T0=>{const p=P(T0-.25,T0+.45);return p<.36?.5*Math.pow(p/.36,3):1-.5*Math.pow(cl(1-(p-.36)/.64),4)};
// a big drawing that does not move is drawn once
const still={};const once=(k,w,h,f)=>{if(!still[k]){const o=document.createElement('canvas');o.width=w;o.height=h;const x=o.getContext('2d'),keep=g;G.g=x;f(x);G.g=keep;still[k]=o}return still[k]};
