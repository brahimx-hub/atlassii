// Anime engine for court.html. A drawing is shown through one shader: camera with real depth (near things move more), and "warps",
// soft regions of the drawing that move, turn, stretch or blow in the wind. Characters move on twos (12 poses a second), cameras on ones.
const W=1080,H=1920,g=c.getContext('2d'),gc=document.createElement('canvas');gc.width=W;gc.height=H;
const gl=gc.getContext('webgl',{preserveDrawingBuffer:true,premultipliedAlpha:false}),NW=8,tex={};
const cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),pr=(t,a,b)=>cl((t-a)/(b-a)),mix=(a,b,k)=>a+(b-a)*k,out=k=>1-(1-k)**3,io=k=>k<.5?4*k**3:1-(2-2*k)**3/2,back=k=>1+2.7*(k-1)**3+1.7*(k-1)**2;
const rnd=i=>{const x=Math.sin(i*127.1+3.7)*43758.5453;return x-Math.floor(x)},twos=t=>Math.floor(t*12+1e-4)/12;
const sh=(k,s)=>{const o=gl.createShader(k);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(o));return o};
const P=gl.createProgram();gl.attachShader(P,sh(gl.VERTEX_SHADER,'attribute vec2 a;void main(){gl_Position=vec4(a,0,1);}'));
gl.attachShader(P,sh(gl.FRAGMENT_SHADER,`precision highp float;uniform sampler2D A,B,D,E;uniform vec4 cam,M,tint;uniform vec3 par;uniform float mk,sat,gain,ink,soft;
uniform vec4 wa[${NW}],wb[${NW}],wc[${NW}];const vec2 S=vec2(1080.,1920.);
float dep(vec2 p,float k){return mix(texture2D(D,p/S).r,texture2D(E,p/S).r,k);}
vec2 sh(vec2 p,float k){vec2 q=p;for(int i=0;i<3;i++){float d=dep(q,k)-.4;q=p-par.xy*d-(p-cam.xy)*par.z*d;}return q;}
vec2 warp(vec2 p){for(int i=0;i<${NW};i++){vec4 a=wa[i];if(a.z<1.)continue;vec2 v=p-a.xy;float l=length(v/a.zw);if(l>=1.)continue;float w=1.-l*l*(3.-2.*l);
 vec4 b=wb[i],c=wc[i];float r=-b.z*w;v=mat2(cos(r),sin(r),-sin(r),cos(r))*v;v/=mix(vec2(1.),c.xy,w);v-=b.xy*w;v-=c.zw*w*sin(b.w+(a.x+v.x)*.011+(a.y+v.y)*.017);p=a.xy+v;}return p;}
vec3 pick(sampler2D t,vec2 p){vec3 q=texture2D(t,p/S).rgb;if(soft>0.){q*=.2;for(int i=0;i<4;i++){float n=float(i)*1.5708;q+=.2*texture2D(t,(p+soft*vec2(cos(n),sin(n)))/S).rgb;}}return q;}
void main(){vec2 f=vec2(gl_FragCoord.x,S.y-gl_FragCoord.y)-S*.5;float r=-cam.w;f=mat2(cos(r),sin(r),-sin(r),cos(r))*f/cam.z+cam.xy;
 vec2 p=warp(sh(f,0.));vec3 o=pick(A,p);if(mk>0.){float k=mk;if(M.z>0.)k*=smoothstep(1.,.72,length((p-M.xy)/M.zw));o=mix(o,pick(B,p),k);}
 float y=dot(o,vec3(.3,.59,.11));o=mix(vec3(y),o,sat)*gain;o=mix(o,o*tint.rgb*1.6,tint.a);if(ink>0.){float s=smoothstep(.2,.26,y);o=mix(o,ink>1.5?vec3(1.-s)*vec3(1.,.93,.8):vec3(s),1.);}gl_FragColor=vec4(o,1.);}`));
gl.linkProgram(P);gl.useProgram(P);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.bindAttribLocation(P,0,'a');gl.vertexAttribPointer(gl.getAttribLocation(P,'a'),2,gl.FLOAT,false,0,0);
const U=n=>gl.getUniformLocation(P,n),u={};for(const n of ['A','B','D','E','cam','M','tint','par','mk','sat','gain','ink','soft','wa','wb','wc'])u[n]=U(n);['A','B','D','E'].forEach((n,i)=>gl.uniform1i(u[n],i));
const loadTex=(k,s)=>new Promise((ok,no)=>{const i=new Image;i.onload=()=>{const t=tex[k]=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,i);
 for(const [a,b] of [[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]])gl.texParameteri(gl.TEXTURE_2D,a,b);ok()};i.onerror=()=>no(Error('no '+s));i.src=s});
// show a drawing. cam x,y: the point of the drawing in the middle of the screen, z zoom, r roll; px,py,pz: depth moves in pixels / share
let V={x:540,y:960,z:1,r:0,px:0,py:0,pz:0};
function draw(name,o={}){V={x:540,y:960,z:1.04,r:0,px:0,py:0,pz:0,...o};const b=o.b||name;[name,b,name+'.d',b+'.d'].forEach((k,i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,tex[k])});
 const hw=540/V.z,hh=960/V.z;if(!o.free){V.x=cl(V.x,Math.min(hw,540),Math.max(1080-hw,540));V.y=cl(V.y,Math.min(hh,960),Math.max(1920-hh,960))} // never look past the edge of the drawing
 V.x+=o.sx||0;V.y+=o.sy||0;gl.uniform4f(u.cam,V.x,V.y,V.z,V.r);gl.uniform3f(u.par,V.px,V.py,V.pz);gl.uniform1f(u.mk,o.k||0);gl.uniform4f(u.M,...(o.m||[0,0,0,0]));gl.uniform4f(u.tint,...(o.tint||[1,1,1,0]));
 gl.uniform1f(u.sat,o.sat??1);gl.uniform1f(u.gain,o.gain??1);gl.uniform1f(u.ink,o.ink||0);gl.uniform1f(u.soft,o.soft||0);
 const A=[],B=[],C=[];for(let i=0;i<NW;i++){const w=(o.w||[])[i]||{};A.push(w.x||0,w.y||0,w.rx||0,w.ry||w.rx||0);B.push(w.dx||0,w.dy||0,w.a||0,w.ph||0);C.push(w.sx||1,w.sy||1,w.wx||0,w.wy||0)}
 gl.uniform4fv(u.wa,A);gl.uniform4fv(u.wb,B);gl.uniform4fv(u.wc,C);gl.viewport(0,0,W,H);gl.drawArrays(gl.TRIANGLES,0,3);g.drawImage(gc,0,0)}
// where a point of the drawing (at depth d) is on the screen; and drawing in the drawing's own pixels
const scr=(x,y,d=.4)=>{const e=d-.4,ix=(x+V.px*e-V.x*V.pz*-e*-1)/(1),X=(x+V.px*e+0*ix-V.x)/(1-V.pz*e),Y=(y+V.py*e-V.y)/(1-V.pz*e),k=Math.cos(V.r),s=Math.sin(V.r);return [540+V.z*(X*k-Y*s),960+V.z*(X*s+Y*k)]};
const inside=(d,f)=>{const [x,y]=scr(0,0,d),z=V.z/(1-V.pz*(d-.4));g.save();g.translate(x,y);g.rotate(V.r);g.scale(z,z);f();g.restore()};
// ---- anime effects
const add=f=>{g.save();g.globalCompositeOperation='screen';f();g.restore()};
const fill=(s,a=1)=>{if(a<=0)return;g.save();g.globalAlpha=a;g.fillStyle=s;g.fillRect(0,0,W,H);g.restore()};
function focus(x,y,r0,t,col='#fff',a=1,n=110,w=1){if(a<=0)return;const s=Math.floor(t*15);g.save();g.globalAlpha=a;g.fillStyle=col;g.beginPath(); // lines that rush to a point
 for(let i=0;i<n;i++){const q=(i+rnd(i+s*31))/n*Math.PI*2,r=r0*(1+.55*rnd(i*3+s*7)),d=(.004+.012*rnd(i*5+s))*w,R=1500;g.moveTo(x+Math.cos(q)*r,y+Math.sin(q)*r*1.25);g.lineTo(x+Math.cos(q-d)*R,y+Math.sin(q-d)*R*1.25);g.lineTo(x+Math.cos(q+d)*R,y+Math.sin(q+d)*R*1.25)}g.fill();g.restore()}
function rush(t,col,a=1,ang=0,n=60){if(a<=0)return;const s=Math.floor(t*15);g.save();g.globalAlpha=a;g.translate(540,960);g.rotate(ang);g.fillStyle=col;for(let i=0;i<n;i++){const y=(rnd(i+s*17)-.5)*2300,l=500+1300*rnd(i*3+s),x=(rnd(i*7+s*5)-.5)*2200-l/2,h=2+9*rnd(i*11+s)**2;g.beginPath();g.moveTo(x,y);g.lineTo(x+l,y-h/2);g.lineTo(x+l,y+h/2);g.fill()}g.restore()}
function dust(t,n=60,col='#ffe2a0',a=.8,vx=8,vy=-14){add(()=>{for(let i=0;i<n;i++){const z=.4+rnd(i),x=((rnd(i*3)*1200+vx*z*t*3+30*Math.sin(t*.7+i))%1200+1200)%1200-60,y=((rnd(i*7)*2000+vy*z*t*3)%2000+2000)%2000-40,r=(1.2+4*rnd(i*5)**3)*z*1.6;g.globalAlpha=a*(.35+.65*Math.abs(Math.sin(t*1.3+i*2)));const G=g.createRadialGradient(x,y,0,x,y,r*2.4);G.addColorStop(0,col);G.addColorStop(1,'#0000');g.fillStyle=G;g.fillRect(x-r*3,y-r*3,r*6,r*6)}})}
function rays(x,y,t,a=.3,col='255,214,130',n=9,from=0,to=Math.PI*2){add(()=>{for(let i=0;i<n;i++){const q=mix(from,to,(i+.5+.25*Math.sin(t*.5+i*2))/n),d=.05+.05*rnd(i),G=g.createRadialGradient(x,y,40,x,y,1900);G.addColorStop(0,`rgba(${col},${a*(.6+.4*Math.sin(t*1.1+i*1.7))})`);G.addColorStop(1,`rgba(${col},0)`);g.fillStyle=G;g.beginPath();g.moveTo(x,y);g.lineTo(x+2300*Math.cos(q-d),y+2300*Math.sin(q-d));g.lineTo(x+2300*Math.cos(q+d),y+2300*Math.sin(q+d));g.fill()}})}
function glow(x,y,r,col,a=1){if(a<=0)return;add(()=>{g.globalAlpha=a;const G=g.createRadialGradient(x,y,0,x,y,r);G.addColorStop(0,col);G.addColorStop(1,'#0000');g.fillStyle=G;g.fillRect(x-r,y-r,2*r,2*r)})}
function star(x,y,r,k,rot=0){if(k<=0)return;add(()=>{g.translate(x,y);g.rotate(rot);g.globalAlpha=cl(k*1.5);g.fillStyle='#fff';for(let i=0;i<4;i++){g.rotate(Math.PI/2);g.beginPath();g.moveTo(-r*.05,0);g.quadraticCurveTo(0,-r*.05,0,-r*(i%2?1:.55));g.quadraticCurveTo(0,-r*.05,r*.05,0);g.fill()}});glow(x,y,r*.8,'#fff6d8',.8*k)}
function sweat(x,y,s,k){if(k<=0||k>=1)return;g.save();g.translate(x,y+s*2.4*k*k);g.scale(s/20,s/20);g.globalAlpha=cl(k*8)*cl((1-k)*5);g.beginPath();g.moveTo(0,-20);g.bezierCurveTo(4,-8,12,0,12,8);g.arc(0,8,12,0,Math.PI);g.bezierCurveTo(-12,0,-4,-8,0,-20);g.fillStyle='#d8f3ff';g.fill();g.lineWidth=2.4;g.strokeStyle='#28333c';g.stroke();g.fillStyle='#fff';g.beginPath();g.ellipse(-4,8,2.5,5,.3,0,7);g.fill();g.restore()}
function vignette(a=.6,col='0,0,0'){const G=g.createRadialGradient(540,900,620,540,960,1230);G.addColorStop(0,`rgba(${col},0)`);G.addColorStop(1,`rgba(${col},${a})`);g.fillStyle=G;g.fillRect(0,0,W,H)}
const bars=k=>{g.fillStyle='#000';g.fillRect(0,0,W,120*k);g.fillRect(0,H-120*k,W,120*k)};
function txt(s,x,y,z,col='#fff',o={}){g.save();g.translate(x,y);g.rotate(o.r||0);const k=o.k??1;g.scale(k,k);g.globalAlpha=o.a??1;g.font=`${o.wt||700} ${z}px Alx`;g.textAlign='center';g.textBaseline='middle';g.direction='rtl';g.lineJoin='round';
 if(o.sk){g.strokeStyle=o.sk;g.lineWidth=o.sw||z*.2;g.strokeText(s,0,0)}if(o.glow){g.shadowColor=o.glow;g.shadowBlur=o.gb||40}g.fillStyle=col;g.fillText(s,0,0);g.restore()}
const arch=new Path2D('M4 60V32a28 28 0 0 1 56 0v28H46V34a14 14 0 0 0-28 0v26H4Z');
const logo=(x,y,s,a,d,k=1)=>{g.save();g.translate(x,y);g.scale(s,s);g.translate(-32,-34);g.fillStyle=a;g.fill(arch);g.fillStyle=d;g.beginPath();g.arc(32,43,7*k,0,7);g.fill();g.restore()};
