const {chromium}=require('playwright'),{spawn}=require('child_process');
require('fs').mkdirSync('stills',{recursive:true});
(async()=>{const b=await chromium.launch({args:['--allow-file-access-from-files']});const p=await b.newPage();p.on('pageerror',e=>console.log(e.message));
await p.goto('file://'+__dirname+'/apartment.html');await p.evaluate(()=>ready.then(()=>1));
const f=t=>p.evaluate(t=>{render(t);return c.toDataURL('image/jpeg',.97).split(',')[1]},t).then(s=>Buffer.from(s,'base64'));
if(process.argv[2]=='s'){for(const t of [3,3.4,3.55,3.65,3.75,3.9,4.2,4.5,4.8,4.95,5.05,5.15,5.4,5.8,6.4,7.9])require('fs').writeFileSync(`stills/s_${t.toFixed(2)}.jpg`,await f(t))}
else{const ff=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-c:v','mjpeg','-r','30','-i','-','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-c:v','libx264','-crf','16','-preset','slow','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-movflags','+faststart','out.mp4'],{stdio:['pipe','inherit','inherit']});
for(let i=0;i<240;i++)if(!ff.stdin.write(await f(i/30)))await new Promise(r=>ff.stdin.once('drain',r));ff.stdin.end();await new Promise(r=>ff.on('close',r))}
await b.close()})()
