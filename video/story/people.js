// cut-out characters. Feet at (0,0), about 640 tall. Arm and leg angles: 0 hangs down, + goes right, in degrees
const KIND={
 him:{skin:'#c98d5f',top:'#3b5570',top2:'#2a3e54',shirt:'#8d2f2a',pants:'#2b2d38',shoe:'#f1eee6',cap:'#c5281f',hair:'#231812',stub:1,bag:1},
 me:{skin:'#d3a47e',top:'#d9c2a0',top2:'#b59b76',shirt:'#ffffff',pants:'#cdb591',shoe:'#7a4b2b',hair:'#22150f',curly:1,glasses:1,beard:1,suit:1},
 driver:{skin:'#b57a4e',top:'#8db4dc',top2:'#6a92bd',shirt:'#8db4dc',pants:'#444',shoe:'#222',hair:'#8b8b8b',must:'#777'},
 lady:{skin:'#b97f55',top:'#1f9c9a',top2:'#14706f',shirt:'#1f9c9a',pants:'#1f9c9a',shoe:'#5a3a24',wrap:'#1f9c9a',wrap2:'#f0a53a'},
 sahr:{skin:'#a86f47',top:'#7fb4e0',top2:'#5a8dbb',shirt:'#fff',pants:'#7fb4e0',shoe:'#5a3a24',turban:'#20242e',beard:1,hair:'#20242e',robe:1},
 clerk:{skin:'#cf9a6e',top:'#23262f',top2:'#15171d',shirt:'#fff',pants:'#23262f',shoe:'#111',hair:'#15100d',slick:1,must:'#15100d',suit:1,tie:'#a3252a'},
 next:{skin:'#d2a077',top:'#e0a63a',top2:'#b57f22',shirt:'#fff',pants:'#3a4660',shoe:'#fff',hair:'#3a2417',curly:1,bag:1}};
const joint=(x,y,l1,l2,a1,a2)=>{const r=Math.PI/180,ex=x+Math.sin(a1*r)*l1,ey=y+Math.cos(a1*r)*l1;return [ex,ey,ex+Math.sin(a2*r)*l2,ey+Math.cos(a2*r)*l2]};
function limb(x,y,l1,l2,a1,a2,w,col,dk){const [a,b,c0,d]=joint(x,y,l1,l2,a1,a2);L(`M${x} ${y}L${a} ${b}L${c0} ${d}`,dk,w+3);L(`M${x-3} ${y-2}L${a-3} ${b-2}L${c0-3} ${d-2}`,col,w-5);return [c0,d]}
const talk=(a,b)=>t>a&&t<b?.35+.65*Math.abs(Math.sin((t-a)*17))*(.6+.4*Math.sin((t-a)*7.3)):0;
const blink=(n=0)=>{const q=(t+n*1.37)%3.1;return q<.12?1:0};
function hand(x,y,k,o,up){C(x,y,20,k.skin);if(o=='point')L(`M${x} ${y}L${x+up[0]*42} ${y+up[1]*42}`,k.skin,13);if(o=='open')for(let i=-2;i<3;i++)L(`M${x} ${y}L${x+up[0]*32+i*9} ${y+up[1]*32+Math.abs(i)*4}`,k.skin,10)}
// e = {m mouth open, s smile -1..1, br brows up, ba brows worried(+)/angry(-), ex ey eyes, wide, shut, turn}
function head(kind,e={}){const k=KIND[kind],T0=(e.turn||0)*24,dark='rgba(70,25,20,.2)',sh=e.shut??blink(kind.length);
 if(k.wrap){D('M-104 40Q-124 -118 0 -128Q124 -118 104 40Q120 120 60 130H-60Q-120 120 -104 40Z',k.top2)}
 if(k.curly)for(let i=0;i<13;i++){const a=Math.PI*(1.0+i/12);C(Math.cos(a)*78,-26+Math.sin(a)*70,30+6*seed(i),k.hair)}
 C(-70+T0*.4,8,15,k.skin,20);C(70+T0*.4,8,15,k.skin,20);C(-70+T0*.4,8,8,dark,12);C(70+T0*.4,8,8,dark,12);
 const F=new Path2D('M-70 -30Q-72 -88 0 -90Q72 -88 70 -30L66 30Q56 92 0 96Q-56 92 -66 30Z');g.fillStyle=k.skin;g.fill(F);g.save();g.clip(F);D('M26 -100Q84 -20 40 100H100V-100Z','rgba(90,30,25,.16)');
 if(k.beard){g.fillStyle=k.hair;g.globalAlpha=.92;g.fill(new Path2D(`M-74 4Q-62 34 ${-40+T0} 36Q${T0} 20 ${40+T0} 36Q62 34 74 4V110H-74Z`));g.globalAlpha=1;C(T0,56,24,k.skin,13)}
 if(k.stub){g.globalAlpha=.2;D('M-74 26Q-40 44 0 34Q40 44 74 26V110H-74Z',k.hair);g.globalAlpha=1}g.restore();
 // eyes
 for(const m of [-1,1]){const x=m*29+T0,w=17*(1+(e.wide||0)*.35),h=(19+(e.wide||0)*11)*(1-sh*.92);if(sh>.6)L(`M${x-15} -6Q${x} 2 ${x+15} -6`,INK,6);else{C(x,-8,w,'#fff',h);g.save();g.beginPath();g.ellipse(x,-8,w,h,0,0,7);g.clip();const px=x+(e.ex||0)*8,py=-8+(e.ey||0)*6.5;C(px,py,9.5-(e.wide||0)*2.5,'#2a1a12');C(px+3,py-4,3,'#fff');g.restore();L(`M${x-w} ${-8-h*.35}Q${x} ${-8-h*1.22} ${x+w} ${-8-h*.35}`,INK,4)}
  const by=-42-(e.br||0)*18,q=(e.ba||0)*11;L(`M${x-20} ${by+(m<0?q:-q)}Q${x} ${by-9} ${x+20} ${by+(m<0?-q:q)}`,k.hair||'#3a241a',k.must=='#777'?9:9)}
 L(`M${T0*1.25+2} 0Q${T0*1.25+15} 20 ${T0*1.25-3} 23`,'rgba(95,40,25,.6)',6);
 const mx=T0*1.15,my=56,s=e.s||0,o=e.m||0;if(k.must)D(`M${mx-38} 44Q${mx} 18 ${mx+38} 44Q${mx} 36 ${mx-38} 44Z`,k.must);
 if(o>.12){g.save();const M=new Path2D(`M${mx-24} ${my-s*5}Q${mx} ${my-10-o*4} ${mx+24} ${my-s*5}Q${mx+17} ${my+10+o*30} ${mx} ${my+10+o*30}Q${mx-17} ${my+10+o*30} ${mx-24} ${my-s*5}Z`);g.fillStyle='#4a1216';g.fill(M);g.clip(M);R(mx-24,my-16,48,16,'#fff');C(mx,my+14+o*28,17,'#d8605c',13);g.restore()}
 else if(e.grin){g.save();const M=new Path2D(`M${mx-31} ${my-6}Q${mx} ${my+4} ${mx+31} ${my-6}Q${mx+20} ${my+24} ${mx} ${my+24}Q${mx-20} ${my+24} ${mx-31} ${my-6}Z`);g.fillStyle='#fff';g.fill(M);g.lineWidth=4;g.strokeStyle='#5a1a1a';g.stroke(M);g.restore()}
 else L(`M${mx-22} ${my-s*8}Q${mx} ${my+s*15} ${mx+22} ${my-s*8}`,'#6a2420',6);
 // hair, hats
 if(k.cap){at(0,-(e.hat||0),1,()=>{D('M-76 -34Q-80 -124 0 -126Q80 -124 76 -34Q0 -58 -76 -34Z',k.cap);D('M20 -124Q80 -112 76 -34Q56 -42 40 -46Q52 -92 20 -124Z','rgba(60,0,0,.22)');C(0,-126,8,'#8e1a14');D(`M${-74+T0} -40Q${T0*1.6} -72 ${74+T0} -40Q${60+T0*2.4} -12 ${T0*2.4} -16Q${-60+T0*2.4} -12 ${-74+T0} -40Z`,'#a11f17')})}
 if(k.curly&&!k.cap){[[-58,-62,28],[-34,-80,30],[-6,-88,31],[24,-84,30],[50,-68,28],[-46,-44,17],[-20,-56,19],[8,-60,20],[36,-52,18],[62,-40,16]].forEach(([x,y,r])=>C(x+T0*.3,y,r,k.hair));[[-40,-86],[-8,-98],[26,-90],[-18,-60]].forEach(([x,y])=>L(`M${x-9} ${y}q9 -12 18 0`,'rgba(150,95,60,.6)',4))}
 if(k.slick)D('M-74 -22Q-86 -108 4 -108Q86 -106 74 -22Q66 -62 30 -70Q-30 -60 -58 -66Q-70 -50 -74 -22Z',k.hair);
 if(kind=='driver'){D('M-74 -14Q-86 -104 0 -104Q86 -104 74 -14Q68 -66 0 -70Q-68 -66 -74 -14Z',k.hair)}
 if(k.wrap){D('M-104 60Q-122 -122 0 -130Q122 -122 104 60Q92 20 78 -20Q60 -78 0 -78Q-60 -78 -78 -20Q-92 20 -104 60Z',k.wrap);L('M-90 30Q-104 -96 0 -106Q104 -96 90 30',k.wrap2,6)}
 if(k.turban){D('M-88 -14Q-98 -122 0 -126Q98 -122 88 -14Q0 -58 -88 -14Z',k.turban);for(const y of [-104,-80,-56])L(`M-78 ${y+28}Q0 ${y-14} 78 ${y+22}`,'rgba(140,155,190,.35)',5);D('M-84 0Q-104 90 -40 150Q30 170 86 84L70 60Q40 116 -10 116Q-66 100 -70 8Z',k.turban)}
 if(k.glasses){g.lineWidth=6;g.strokeStyle='#1d1512';for(const m of [-1,1]){rr(m*31+T0-27,-28,54,44,15);g.fillStyle='rgba(200,225,240,.16)';g.fill();g.stroke()}L(`M${T0-5} -12H${T0+5}M${T0-58} -14L-70 -10M${T0+58} -14L70 -10`,'#1d1512',5)}}
function person(kind,x,y,s,o={}){const k=KIND[kind];at(x,y,s,()=>{const tall=o.y>50?0:46,hy=-250-tall+(o.y||0),sy=hy-186,le=o.lean||0;if(!o.noShadow)C(0,0,110,'rgba(20,10,20,.28)',15);
 const leg=o.legs||[[-4,-2],[4,2]];leg.forEach(([a,b],i)=>{const [fx,fy]=limb((i?1:-1)*30,hy,122+tall/2,118+tall/2,a,b,50,k.pants,'rgba(0,0,0,.0)');at(fx+(o.foot||6),fy+4,1,()=>D('M-26 10V-14Q0 -26 14 -10Q42 -8 44 10Z',k.shoe))});
 g.translate(0,hy);g.rotate(le);g.translate(0,-hy);
 if(k.bag&&!o.noBag){R(-98,sy-14,196,220,lin(-98,0,98,0,'#76865a','#4c5a38'),50);R(-86,sy+96,172,90,'#5f6e47',26)}
 const arms=[o.aL||[-10,-4],o.aR||[10,4]],hs=o.hands||[];const arm=i=>{const m=i?1:-1,[a,b]=arms[i],[hx,hyy]=limb(m*74,sy+26,104,98,a,b,46,k.top,k.top2);const r=b*Math.PI/180;hand(hx,hyy,k,hs[i],[Math.sin(r),Math.cos(r)])};if(!o.front)arm(0);
 const B=new Path2D(k.robe||k.wrap?`M-92 ${sy+22}Q-70 ${sy-8} 0 ${sy-8}Q70 ${sy-8} 92 ${sy+22}L132 ${hy+170}Q0 ${hy+200} -132 ${hy+170}Z`:`M-98 ${sy+30}Q-92 ${sy-4} -40 ${sy-8}H40Q92 ${sy-4} 98 ${sy+30}L78 ${hy+22}Q0 ${hy+36} -78 ${hy+22}Z`);g.fillStyle=k.top;g.fill(B);g.save();g.clip(B);D(`M40 ${sy-20}L70 ${hy+200}H160V${sy-20}Z`,'rgba(30,15,40,.16)');
 if(k.wrap){for(let i=0;i<6;i++)L(`M${-120+i*24} ${hy+190}Q${-40+i*20} ${sy+90} ${70+i*8} ${sy}`,i%2?k.wrap2:'rgba(0,60,60,.4)',i%2?5:8)}else if(k.robe){L(`M-40 ${sy}L0 ${sy+90}L40 ${sy}`,'#f3d27a',7);L(`M0 ${sy+90}V${hy+200}`,'rgba(20,60,110,.35)',5);R(18,sy+76,48,60,'rgba(243,210,122,.5)',6)}
 else{D(`M-32 ${sy-10}H32L22 ${hy+40}H-22Z`,k.shirt);if(k.suit){D(`M-34 ${sy-10}L-62 ${sy+34}L-14 ${sy+124}Z`,k.top2);D(`M34 ${sy-10}L62 ${sy+34}L14 ${sy+124}Z`,k.top2);C(-2,sy+140,5,k.top2);if(k.tie)D(`M-9 ${sy}H9L14 ${sy+88}L0 ${sy+106}L-14 ${sy+88}Z`,k.tie)}else{L(`M-34 ${sy-6}L-24 ${hy+40}M34 ${sy-6}L24 ${hy+40}`,k.top2,7);R(-74,sy+64,34,34,k.top2,5)}}
 if(k.bag&&!o.noBag)L(`M-62 ${sy}Q-70 ${sy+60} -72 ${sy+130}M62 ${sy}Q70 ${sy+60} 72 ${sy+130}`,'#3f4b2e',15);g.restore();
 D(`M-24 ${sy-44}H24L30 ${sy+4}Q0 ${sy+30} -30 ${sy+4}Z`,'#a06b45');if(k.suit||k.robe)D(`M-34 ${sy-14}L-6 ${sy+34}L0 ${sy+16}L6 ${sy+34}L34 ${sy-14}L24 ${sy-6}Q0 ${sy+12} -24 ${sy-6}Z`,k.shirt);
 at((o.hx||0),sy-86+(o.hyy||0),.9,()=>head(kind,o.e),(o.tilt||0));if(o.front)arm(0);arm(1)},0,o.f||1)}
