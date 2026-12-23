// The owner: one flat drawing (me-image.js) brought to life in a shader. Coordinates are pixels of the 1024x1536 drawing.
// meDraw(x, y, s, {m: mouth 0..1, shut: eyelids 0..1, tilt: head in radians, br: brows 0..1, lift: tablet up in px, s: smile 0..1})
const MW=1024,MH=1536,mc=document.createElement('canvas');mc.width=MW;mc.height=MH;
const ml=mc.getContext('webgl',{premultipliedAlpha:true,preserveDrawingBuffer:true});let mu={};
const FS=`precision highp float;uniform sampler2D T;uniform float mo,shut,tilt,br,lift,smile,breath;const vec2 S=vec2(1024.,1536.);
const float A=.3316;vec2 to(vec2 p,vec2 c){p-=c;return vec2(p.x*cos(A)+p.y*sin(A),-p.x*sin(A)+p.y*cos(A));}vec2 fro(vec2 q,vec2 c){return c+vec2(q.x*cos(A)-q.y*sin(A),q.x*sin(A)+q.y*cos(A));}
vec4 tx(vec2 p){vec4 c=texture2D(T,p/S);return c;}
const vec2 M=vec2(573.,416.8);
float lip(float u){ // the line between the lips, in face axes
 float x=clamp(u,-36.,36.);return x<-23.?mix(0.,-1.,(x+36.)/13.):x<-8.?mix(-1.,-.4,(x+23.)/15.):x<6.?mix(-.4,1.5,(x+8.)/14.):x<18.?mix(1.5,-.6,(x-6.)/12.):x<27.?mix(-.6,.9,(x-18.)/9.):mix(.9,0.,(x-27.)/9.);}
vec4 eye(vec2 p,vec2 c,vec4 col,float hw){vec2 q=to(p,c);float n=1.-q.x*q.x/(hw*hw);if(n<=0.)return col;float top=-10.*n-1.,bot=7.*n+.5,e=mix(top,bot,shut);
 if(q.y>top&&q.y<e){vec4 sk=(tx(fro(vec2(q.x*.7,15.),c))+tx(fro(vec2(q.x*.5+3.,18.),c)))*.5;sk.rgb*=mix(.8,.97,smoothstep(top,bot,q.y));col=mix(col,sk,smoothstep(0.,.25,n)*smoothstep(top,top+1.5,q.y));}
 float l=smoothstep(2.1,.7,abs(q.y-e))*smoothstep(.05,.4,shut)*smoothstep(0.,.2,n);col.rgb=mix(col.rgb,vec3(.13,.08,.07),l*.9);return col;}
void main(){vec2 p=vec2(gl_FragCoord.x,S.y-gl_FragCoord.y);
 p.y+=breath*smoothstep(1400.,600.,p.y);
 vec2 d=(p-vec2(820.,1110.))/vec2(250.,250.);p.y+=lift*exp(-dot(d,d)*1.6);
 float k=1.-smoothstep(405.,560.,p.y-abs(p.x-575.)*.12);float a=-tilt*k;vec2 n=vec2(560.,520.);p=n+mat2(cos(a),sin(a),-sin(a),cos(a))*(p-n);
 vec2 q=to(p,M);float D=17.*mo;
 q.y+=smile*5.*exp(-pow((abs(q.x)-34.)/15.,2.))*exp(-pow(q.y/20.,2.)); // corners up
 float L=lip(q.x);bool in_=false;float gap=D*max(0.,1.-pow(abs(q.x)/33.,2.4));float v=q.y-L;
 if(v>0.){if(v<gap&&abs(q.x)<33.)in_=true;else{float s=v;for(int i=0;i<6;i++){float h=33.+max(s,0.)*1.5;float w=max(0.,1.-pow(abs(q.x)/h,2.4));float f=1.-smoothstep(28.,95.,s);s=v-D*w*f;}q.y=L+max(s,.4);}}
 else q.y+=mo*2.5*exp(-pow(q.x/26.,2.))*exp(-pow((v+4.)/7.,2.));
 vec4 c;if(in_){float t=v/max(gap,.01),e=min(v,gap-v);vec3 m=mix(vec3(.30,.07,.08),vec3(.16,.03,.05),smoothstep(0.,.6,t));
   float th=smoothstep(.0,1.2,v-.6)*smoothstep(1.2,.0,v-min(6.5,gap*.5))*smoothstep(27.,21.,abs(q.x));m=mix(m,vec3(.90,.85,.79)*(1.-.3*smoothstep(10.,26.,abs(q.x))),th*smoothstep(2.5,6.,D));
   float tg=smoothstep(1.,.55,length(vec2(q.x/19.,(v-gap)/(gap*.42+.01))));m=mix(m,vec3(.78,.36,.34),tg*.9*smoothstep(5.,10.,D));m*=mix(.55,1.,smoothstep(0.,2.2,e));c=vec4(m,1.);}
 else{vec2 r=fro(q,M);for(int i=0;i<2;i++){vec2 b=i==0?vec2(566.,302.):vec2(655.,331.);vec2 z=to(r,b);r.y+=br*5.*exp(-pow(z.x/26.,2.)-pow(z.y/9.,2.));}c=tx(r);if(shut>.02){c=eye(r,vec2(560.,317.6),c,21.);c=eye(r,vec2(644.5,346.),c,20.);}}
 gl_FragColor=vec4(c.rgb*c.a,c.a);}`;
const meReady=new Promise((ok,no)=>{const i=new Image;i.onerror=()=>no(Error('portrait'));i.onload=()=>{const g=ml,sh=(k,s)=>{const o=g.createShader(k);g.shaderSource(o,s);g.compileShader(o);if(!g.getShaderParameter(o,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(o));return o};
 try{const p=g.createProgram();g.attachShader(p,sh(g.VERTEX_SHADER,'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'));g.attachShader(p,sh(g.FRAGMENT_SHADER,FS));g.linkProgram(p);g.useProgram(p);
 g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),g.STATIC_DRAW);g.enableVertexAttribArray(0);g.bindAttribLocation(p,0,'a');g.vertexAttribPointer(g.getAttribLocation(p,'a'),2,g.FLOAT,false,0,0);
 g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);g.bindTexture(g.TEXTURE_2D,g.createTexture());g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,i);for(const [k,v] of [[g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE],[g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE],[g.TEXTURE_MIN_FILTER,g.LINEAR],[g.TEXTURE_MAG_FILTER,g.LINEAR]])g.texParameteri(g.TEXTURE_2D,k,v);
 for(const k of ['mo','shut','tilt','br','lift','smile','breath'])mu[k]=g.getUniformLocation(p,k);g.viewport(0,0,MW,MH);ok()}catch(e){no(e)}};i.src=ME_SRC});
function meDraw(x,y,s,o={}){const v={mo:o.m||0,shut:o.shut||0,tilt:o.tilt||0,br:o.br||0,lift:o.lift||0,smile:o.s||0,breath:o.still?0:2.5*Math.sin(t*2)};for(const k in v)ml.uniform1f(mu[k],v[k]);ml.clear(ml.COLOR_BUFFER_BIT);ml.drawArrays(ml.TRIANGLES,0,3);g.drawImage(mc,x,y,MW*s,MH*s)}
