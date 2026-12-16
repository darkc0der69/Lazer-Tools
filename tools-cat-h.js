// Category H video tools 101-125. Native browser media only; output format
// is whatever MediaRecorder honestly supports here (WebM or MP4), labelled.
import * as M from './tools-media.js?v=1.73.0';
export const CAT_H_IDS=['mp3-audio-to-mp4-video-maker','video-compressor-target-size-and-quality-slider','universal-video-format-converter','video-trimmer-and-clip-cutter','video-splitter-chapter-slicer','video-cropper-and-aspect-ratio-converter','video-resizer-and-resolution-scaler','frame-rate-fps-converter','video-speed-controller-slow-mo-and-time-lapse','video-reverser','video-rotator-and-flipper','video-merger-concatenator','video-to-gif-maker','gif-to-mp4-webm-converter','video-frame-screenshot-extractor','contact-sheet-video-thumbnail-grid-generator','video-watermark-and-text-overlay-tool','blur-pixelate-face-and-plate-redactor-for-video','video-color-and-brightness-contrast-tweak-tool','mute-remove-audio-track-from-video','replace-or-dub-audio-track-in-video','loop-video-n-times','video-metadata-and-stream-inspector','add-burned-in-subtitles-srt-vtt-to-video','webm-vp8-vp9-to-mp4-h-264-converter'];
const {escM:esc,q,qa,fv,fn,fc}=M;
let seq=0;

function standardControls(uid,{range=true,format=true}={}){
 return (range?M.numIn(uid,'start','Start (seconds)',0,'step="0.1" min="0"')+M.numIn(uid,'end','End (seconds, 0 = full)',0,'step="0.1" min="0"'):'')
  +M.selectIn(uid,'scale','Output size',[['1','Original size'],['0.75','75%'],['0.5','50% (720p-ish)'],['0.25','25%']],'1')
  +M.numIn(uid,'fps','Frame rate (fps)',30,'step="1" min="1" max="60"')
  +M.numIn(uid,'kbps','Video bitrate (kbps)',4000,'step="100" min="100"')
  +(format?M.selectIn(uid,'prefer','Output format (honest per browser)',[['auto','Auto (best this browser records)'],['webm','WebM'],['mp4','MP4 (only if this browser supports it)']],'auto'):'');
}
function mountVideo(root,h,uid,cfg){
 let files=[],meta=null,cancelled=false,previewUrl=null;
 root.innerHTML=M.intro(cfg.intro)+M.honesty()
  +M.fileIn(uid,'file',cfg.fileLabel||'Video file',cfg.accept||'video/*,.mkv,.avi,.mov,.webm,.mp4,.m4v,.mpg,.mpeg,.3gp',cfg.multiple)
  +(cfg.extraFiles||'')
  +`<div data-meta class="muted small" style="margin:.5rem 0"></div><video data-preview controls playsinline muted style="max-width:100%;border-radius:12px" hidden></video>`
  +(cfg.controls!==undefined?cfg.controls:standardControls(uid,cfg))
  +M.btnRow(M.btn('export',cfg.actionLabel||'Export video',true)+M.btn('cancel','Cancel'))
  +M.progressHtml();
 const fileEl=q(root,'[data-field="file"]');
 fileEl.addEventListener('change',async()=>{
   files=[...fileEl.files];if(!files.length)return;
   try{
     if(cfg.audioOnly){const dec=await M.decodeAudioFile(files[0]);meta={duration:dec.duration,width:1280,height:720};q(root,'[data-meta]').textContent=`${files[0].name}: ${dec.duration.toFixed(1)}s audio, ${M.formatBytes(files[0].size)}`;return}
     if(cfg.acceptGif&&/gif/i.test(files[0].type+files[0].name)){
       const dec=M.decodeGif(new Uint8Array(await files[0].arrayBuffer()));
       meta={width:dec.width,height:dec.height,duration:dec.duration,gif:dec};
       q(root,'[data-meta]').textContent=`GIF ${dec.width}×${dec.height}, ${dec.frames.length} frames, ${dec.duration.toFixed(1)}s, ${M.formatBytes(files[0].size)}`;
       return;
     }
     const loaded=await M.loadVideoFile(files[0]);meta=loaded;
     const pv=q(root,'[data-preview]');previewUrl=loaded.url;pv.src=loaded.url;pv.hidden=false;
     q(root,'[data-meta]').textContent=`${files[0].name}: ${loaded.width}×${loaded.height}, ${loaded.duration.toFixed(1)}s, ${M.formatBytes(files[0].size)}${files.length>1?` · +${files.length-1} more file(s)`:''}`;
     const endEl=q(root,'[data-field="end"]');if(endEl&&!Number(endEl.value))endEl.value=loaded.duration.toFixed(1);
     h.setStatus('Video loaded locally. Adjust settings, then Export.','ok');
   }catch(e){h.setStatus(e.message,'error')}
 });
 q(root,'[data-action="cancel"]').addEventListener('click',()=>{cancelled=true;h.setStatus('Cancelling…')});
 q(root,'[data-action="export"]').addEventListener('click',async()=>{
   cancelled=false;
   if(!files.length){h.setStatus('Choose a video file first.','error');return}
   const startedAt=Date.now();
   const job=h.progress?.('Video processing',{onCancel:()=>{cancelled=true;}});
   try{
     h.setStatus('Processing locally — keep this tab in front.','ok');
     await cfg.run({root,h,files,meta,isCancelled:()=>cancelled,
       progress:(f,t)=>{M.setProgress(root,f,t);job?.update(f,t);}});
     if(!cancelled){
       job?.done('Video ready.');
       h.setStatus('Done — check the downloaded file format label in the result.','ok');
       h.notifyJobDone?.('🎞️ Video ready','Your video finished processing on this device.',startedAt);
     } else job?.fail('Cancelled.');
   }catch(e){job?.fail(e.message);h.setStatus(e.message,'error')}
 });
 return()=>{cancelled=true;if(previewUrl)URL.revokeObjectURL(previewUrl);root.innerHTML=''};
}
async function runExport(ctx,{segments,draw,width,height,audio,reverse=false,suffix='export'}){
 const{root,h,files}=ctx;
 const scale=Number(fv(root,'scale')||1);
 const w=M.evenDim((width||ctx.meta.width)*scale),hh=M.evenDim((height||ctx.meta.height)*scale);
 const result=await M.exportVideo({segments,width:w,height:hh,
   fps:M.clampM(fn(root,'fps',30),1,60),videoKbps:fn(root,'kbps',4000),
   prefer:fv(root,'prefer')||'auto',draw,audio,reverse,
   onProgress:ctx.progress,isCancelled:ctx.isCancelled});
 M.showResult(root,h,`${M.baseName(files[0])}-${suffix}.${result.ext}`,result.blob,`· actual format: ${result.label}`);
 return result;
}
const rangeOf=(ctx)=>M.clampRange(fn(ctx.root,'start',0),fn(ctx.root,'end',0)||ctx.meta.duration,ctx.meta.duration);
const plainDraw=(ctx,w,h,video)=>M.drawContain(ctx,w,h,video);
function simple(cfg={}){return(root,h,uid)=>mountVideo(root,h,uid,{...cfg,
 run:async(ctx)=>{const r=rangeOf(ctx);
   const draw=cfg.draw?cfg.draw(ctx):plainDraw;
   const audio=cfg.audio?await cfg.audio(ctx):{mode:'original'};
   const segments=cfg.segments?await cfg.segments(ctx,r):[{file:ctx.files[0],start:r.start,end:r.end,speed:cfg.speed?cfg.speed(ctx):1,loop:cfg.loop?cfg.loop(ctx):1,preservesPitch:cfg.preservesPitch?cfg.preservesPitch(ctx):true}];
   const dims=cfg.dims?cfg.dims(ctx):{};
   await runExport(ctx,{segments,draw,audio,reverse:cfg.reverse,suffix:cfg.suffix,...dims});}})}
const extraAudio=(uid)=>M.fileIn(uid,'audiofile','Audio file','audio/*,.mp3,.wav,.ogg,.oga,.m4a,.flac,.aac,.opus,.aif,.aiff,video/*,.mkv,.avi,.mov,.webm,.mp4,.m4v,.mpg,.mpeg,.3gp');

const MOUNTERS={
 'mp3-audio-to-mp4-video-maker':(root,h,uid)=>mountVideo(root,h,uid,{
   intro:'Combine audio with a cover image or animated visual into a video. Output is MP4 only where this browser records it, otherwise WebM — labelled honestly.',
   fileLabel:'Audio file (MP3/WAV/OGG/M4A)',accept:'audio/*,.mp3,.wav,.ogg,.oga,.m4a,.flac,.aac,.opus,.aif,.aiff',audioOnly:true,
   controls:M.fileIn(uid,'image','Cover image (optional)','image/*,.heic,.heif,.avif,.svg,.bmp,.tif,.tiff,.ico')
     +M.textIn(uid,'title','Title text on video','')
     +M.selectIn(uid,'visual','Visual',[['image','Cover image'],['wave','Animated bars'],['pulse','Pulsing rings']],'wave')
     +M.selectIn(uid,'size','Size',[['1280x720','1280×720'],['1080x1080','1080×1080'],['720x1280','720×1280']],'1280x720')
     +M.numIn(uid,'fps','Frame rate',30,'step="1" min="1" max="60"')+M.numIn(uid,'kbps','Video bitrate (kbps)',2500,'step="100"')
     +M.selectIn(uid,'prefer','Output format',[['auto','Auto'],['webm','WebM'],['mp4','MP4 if supported']],'auto'),
   run:async(ctx)=>{
     const audio=await M.decodeAudioFile(ctx.files[0]);
     let img=null;const imgFile=q(ctx.root,'[data-field="image"]')?.files?.[0];
     if(imgFile){img=new Image();img.src=URL.createObjectURL(imgFile);await img.decode()}
     const[w,hh]=fv(ctx.root,'size').split('x').map(Number),visual=fv(ctx.root,'visual'),title=fv(ctx.root,'title');
     const peaks=M.waveformPeaks(audio.channels,240);
     // dummy segment: use a generated silent video? Instead record canvas with a 1-frame segment trick:
     // exportVideo needs a video segment; create one from canvas capture of image is complex, so use audio duration via a blank segment file = audio file won't load as video.
     // Use direct MediaRecorder here.
     const pick=M.supportedVideoMime(fv(ctx.root,'prefer')||'auto');
     if(!pick)throw new Error('This browser cannot record video (or MP4 specifically). Try Auto/WebM.');
     const canvas=document.createElement('canvas');canvas.width=w;canvas.height=hh;const c=canvas.getContext('2d');
     const stream=canvas.captureStream(fn(ctx.root,'fps',30));
     const actx=M.audioCtx();await actx.resume();const dest=actx.createMediaStreamDestination();
     dest.stream.getAudioTracks().forEach(t=>stream.addTrack(t));
     const src=actx.createBufferSource();src.buffer=M.bufferFromChannels(audio.channels,audio.sampleRate);src.connect(dest);
     const rec=new MediaRecorder(stream,{mimeType:pick.mime,videoBitsPerSecond:fn(ctx.root,'kbps',2500)*1000});
     const chunks=[];rec.addEventListener('dataavailable',e=>e.data.size&&chunks.push(e.data));
     const stopped=new Promise(r=>rec.addEventListener('stop',r,{once:true}));
     rec.start(250);src.start();const t0=performance.now();
     await new Promise(resolve=>{const step=()=>{const t=(performance.now()-t0)/1000;
       if(ctx.isCancelled()||t>=audio.duration){resolve();return}
       c.fillStyle='#050807';c.fillRect(0,0,w,hh);
       if(img&&(visual==='image'||visual==='wave')){const s=Math.max(w/img.width,hh/img.height);c.globalAlpha=visual==='wave'?0.45:1;c.drawImage(img,(w-img.width*s)/2,(hh-img.height*s)/2,img.width*s,img.height*s);c.globalAlpha=1}
       if(visual==='wave'){const idx=Math.floor(t/audio.duration*peaks.length);c.fillStyle='#22ff88';
         for(let i=0;i<64;i++){const p=peaks[(idx+i)%peaks.length];const bh=Math.max(4,Math.abs(p.max)*hh*0.5);c.fillRect(w*0.08+i*(w*0.84/64),hh/2-bh/2,w*0.84/128,bh)}}
       if(visual==='pulse'){for(let i=0;i<5;i++){c.strokeStyle=`rgba(34,255,136,${0.7-i*0.12})`;c.lineWidth=3;c.beginPath();c.arc(w/2,hh/2,((t*60+i*70)%350)+20,0,7);c.stroke()}}
       M.drawTextOverlay(c,w,hh,title,{pos:'bottom',size:0.045});
       ctx.progress(t/audio.duration,`Recording ${M.formatTime(t)} / ${M.formatTime(audio.duration)} — real time, keep tab in front.`);
       requestAnimationFrame(step)};step()});
     try{src.stop()}catch{}rec.stop();await stopped;
     if(ctx.isCancelled())throw new Error('Cancelled.');
     M.showResult(ctx.root,h,`${M.baseName(ctx.files[0])}-video.${pick.ext}`,new Blob(chunks,{type:pick.mime}),`· actual format: ${pick.label}`);
   }}),
 'video-compressor-target-size-and-quality-slider':(root,h,uid)=>mountVideo(root,h,uid,{
   intro:'Compress by re-recording at lower resolution/bitrate/fps. Real-time; before/after sizes shown. Target size sets bitrate from duration.',
   controls:standardControls(uid)+M.numIn(uid,'targetMB','Target size MB (0 = use bitrate above)',0,'step="0.5" min="0"'),
   run:async(ctx)=>{const r=rangeOf(ctx);const target=fn(ctx.root,'targetMB',0);
     if(target>0){const kbps=M.bitrateForTarget(target,r.duration);q(ctx.root,'[data-field="kbps"]').value=kbps;
       h.setStatus(`Target ${target}MB over ${r.duration.toFixed(1)}s → ~${kbps} kbps video. Actual size varies with content.`,'ok')}
     const before=ctx.files[0].size;
     const res=await runExport(ctx,{segments:[{file:ctx.files[0],start:r.start,end:r.end}],draw:plainDraw,suffix:'compressed'});
     q(ctx.root,'[data-result]').insertAdjacentHTML('beforeend',`<p>Before ${M.formatBytes(before)} → after ${M.formatBytes(res.blob.size)} (${before?Math.round(100*(1-res.blob.size/before)):0}% smaller)</p>`);}}),
 'universal-video-format-converter':simple({intro:'Convert any video this browser can play to WebM or MP4 (per browser recording support). MKV/AVI/MOV input only works if codecs are supported.',suffix:'converted'}),
 'video-trimmer-and-clip-cutter':simple({intro:'Trim to start/end seconds. Use the preview to find times, then export the segment.',suffix:'trimmed'}),
 'video-splitter-chapter-slicer':(root,h,uid)=>mountVideo(root,h,uid,{
   intro:'Split into equal chunks or custom timestamps (comma-separated seconds). Downloads a ZIP of clips; each chunk records in real time.',
   controls:M.numIn(uid,'chunks','Equal chunks (if no timestamps)',3,'step="1" min="2" max="20"')
     +M.textIn(uid,'stamps','Custom cut timestamps e.g. 10,25,40','')+standardControls(uid,{range:false}),
   run:async(ctx)=>{const dur=ctx.meta.duration;let cuts=fv(ctx.root,'stamps').split(',').map(s=>M.parseTimecode(s)).filter(x=>x>0&&x<dur).sort((a,b)=>a-b);
     if(!cuts.length){const n=M.clampM(fn(ctx.root,'chunks',3),2,20);cuts=Array.from({length:n-1},(_,i)=>dur*(i+1)/n)}
     const bounds=[0,...cuts,dur],files=[];
     for(let i=0;i<bounds.length-1;i++){
       const res=await M.exportVideo({segments:[{file:ctx.files[0],start:bounds[i],end:bounds[i+1]}],
         width:M.evenDim(ctx.meta.width*Number(fv(ctx.root,'scale')||1)),height:M.evenDim(ctx.meta.height*Number(fv(ctx.root,'scale')||1)),
         fps:fn(ctx.root,'fps',30),videoKbps:fn(ctx.root,'kbps',4000),prefer:fv(ctx.root,'prefer')||'auto',draw:plainDraw,
         onProgress:(f,t)=>ctx.progress((i+f)/(bounds.length-1),`Chunk ${i+1}/${bounds.length-1}: ${t}`),isCancelled:ctx.isCancelled});
       files.push({name:`part-${i+1}.${res.ext}`,data:new Uint8Array(await res.blob.arrayBuffer())});}
     M.showResult(ctx.root,h,`${M.baseName(ctx.files[0])}-split.zip`,new Blob([M.zipStore(files)],{type:'application/zip'}),`· ${files.length} clips`);}}),
 'video-cropper-and-aspect-ratio-converter':(root,h,uid)=>mountVideo(root,h,uid,{
   intro:'Reframe to 16:9, 9:16, 1:1 or 4:5. Crop uses centre region; fill mode letterboxes or blur-fills instead.',
   controls:M.selectIn(uid,'aspect','Aspect',[['16:9','16:9 landscape'],['9:16','9:16 Reels/TikTok'],['1:1','1:1 square'],['4:5','4:5 portrait']],'9:16')
     +M.selectIn(uid,'mode','Mode',[['crop','Crop centre'],['letterbox','Letterbox'],['blur','Blur fill']],'crop')
     +M.rangeIn(uid,'cx','Crop centre X %',50,0,100)+M.rangeIn(uid,'cy','Crop centre Y %',50,0,100)
     +standardControls(uid),
   run:async(ctx)=>{const r=rangeOf(ctx),aspect=fv(ctx.root,'aspect'),mode=fv(ctx.root,'mode');
     const dims=M.aspectDimensions(aspect,720);
     const draw=(c,w,hh,video)=>{if(mode==='blur')M.drawCoverBlur(c,w,hh,video);
       if(mode==='crop'){const[a,b]=aspect.split(':').map(Number),target=a/b;let cw=video.videoWidth,ch=video.videoHeight;
         if(cw/ch>target)cw=ch*target;else ch=cw/target;
         const x=M.clampM(video.videoWidth*fn(ctx.root,'cx',50)/100-cw/2,0,video.videoWidth-cw);
         const y=M.clampM(video.videoHeight*fn(ctx.root,'cy',50)/100-ch/2,0,video.videoHeight-ch);
         c.drawImage(video,x,y,cw,ch,0,0,w,hh);}
       else M.drawContain(c,w,hh,video,{fill:mode==='blur'?'transparent':'#000'});};
     await runExport(ctx,{segments:[{file:ctx.files[0],start:r.start,end:r.end}],draw,width:dims.width,height:dims.height,suffix:'reframed'});}}),
 'video-resizer-and-resolution-scaler':(root,h,uid)=>mountVideo(root,h,uid,{
   intro:'Resize to a target height or custom dimensions (aspect preserved unless custom width+height set). Upscaling cannot add detail.',
   controls:M.selectIn(uid,'preset','Preset height',[['2160','2160p 4K'],['1080','1080p'],['720','720p'],['480','480p'],['360','360p']],'720')
     +M.numIn(uid,'cw','Custom width (0=auto)',0,'step="2" min="0"')+M.numIn(uid,'ch','Custom height (0=preset)',0,'step="2" min="0"')
     +standardControls(uid),
   run:async(ctx)=>{const r=rangeOf(ctx);let w=fn(ctx.root,'cw',0),hh=fn(ctx.root,'ch',0)||Number(fv(ctx.root,'preset'));
     if(!w)w=ctx.meta.width*hh/ctx.meta.height;
     await runExport(ctx,{segments:[{file:ctx.files[0],start:r.start,end:r.end}],draw:plainDraw,width:w,height:hh,suffix:'resized'});}}),
 'frame-rate-fps-converter':simple({intro:'Re-record at a target frame rate (frame sampling). Lower fps = smaller file; higher fps cannot invent frames.',suffix:'fps'}),
 'video-speed-controller-slow-mo-and-time-lapse':(root,h,uid)=>mountVideo(root,h,uid,{
   intro:'Speed up or slow down. Export duration changes; pitch preservation depends on browser support.',
   controls:M.selectIn(uid,'speed','Speed',[['0.25','0.25× slow-mo'],['0.5','0.5×'],['0.75','0.75×'],['1.25','1.25×'],['1.5','1.5×'],['2','2×'],['4','4×'],['8','8× time-lapse']],'2')
     +M.checkIn('pitch','Preserve audio pitch (if supported)',true)+standardControls(uid),
   run:async(ctx)=>{const r=rangeOf(ctx);
     await runExport(ctx,{segments:[{file:ctx.files[0],start:r.start,end:r.end,speed:Number(fv(ctx.root,'speed')),preservesPitch:fc(ctx.root,'pitch')}],draw:plainDraw,suffix:'speed'});}}),
 'video-reverser':(root,h,uid)=>mountVideo(root,h,uid,{
   intro:'Reverse by stepping frames backwards — slower than real time, best for short clips. Audio is muted or reversed separately if this browser can decode it.',
   controls:M.selectIn(uid,'aud','Audio',[['none','Muted'],['reverse','Try reversed audio']],'none')+standardControls(uid),
   run:async(ctx)=>{const r=rangeOf(ctx);let audio={mode:'none'};
     if(fv(ctx.root,'aud')==='reverse'){try{const dec=await M.decodeAudioFile(ctx.files[0]);
       const sr=dec.sampleRate,s=Math.floor(r.start*sr),e=Math.floor(r.end*sr);
       audio={mode:'buffer',bufferChannels:M.reverseChannels(M.trimChannels(dec.channels,s,e)),sampleRate:sr};}
       catch(e){h.setStatus(e.message+' Exporting muted.','error')}}
     await runExport(ctx,{segments:[{file:ctx.files[0],start:r.start,end:r.end}],draw:plainDraw,audio,reverse:true,suffix:'reversed'});}}),
 'video-rotator-and-flipper':(root,h,uid)=>mountVideo(root,h,uid,{
   intro:'Rotate 90/180/270 or flip to fix sideways phone footage.',
   controls:M.selectIn(uid,'rotate','Rotate',[['0','0°'],['90','90° clockwise'],['180','180°'],['270','270° clockwise']],'90')
     +M.checkIn('flipx','Flip horizontal')+M.checkIn('flipy','Flip vertical')+standardControls(uid),
   run:async(ctx)=>{const r=rangeOf(ctx),rot=Number(fv(ctx.root,'rotate'));
     const swap=rot%180!==0;
     await runExport(ctx,{segments:[{file:ctx.files[0],start:r.start,end:r.end}],
       draw:(c,w,hh,v)=>M.drawContain(c,w,hh,v,{rotate:rot,flipX:fc(ctx.root,'flipx'),flipY:fc(ctx.root,'flipy')}),
       width:swap?ctx.meta.height:ctx.meta.width,height:swap?ctx.meta.width:ctx.meta.height,suffix:'rotated'});}}),
 'video-merger-concatenator':(root,h,uid)=>mountVideo(root,h,uid,{
   intro:'Join multiple clips end-to-end, normalised to the first clip size. Select files in order. Crossfade is a simple fade-to-black between clips.',
   multiple:true,fileLabel:'Video files (in order)',
   controls:M.selectIn(uid,'trans','Between clips',[['none','Hard cut'],['fade','Fade through black']],'none')+standardControls(uid,{range:false}),
   run:async(ctx)=>{const segments=[];
     for(const f of ctx.files){const m=await M.loadVideoFile(f);segments.push({file:f,start:0,end:m.duration});URL.revokeObjectURL(m.url)}
     const fade=fv(ctx.root,'trans')==='fade';
     await runExport(ctx,{segments,suffix:'merged',draw:(c,w,hh,v,t,si)=>{M.drawContain(c,w,hh,v);
       if(fade){const seg=segments[si],edge=Math.min(t-seg.start,seg.end-t);
         if(edge<0.4){c.fillStyle=`rgba(0,0,0,${1-edge/0.4})`;c.fillRect(0,0,w,hh)}}}});}}),
 'video-to-gif-maker':(root,h,uid)=>mountVideo(root,h,uid,{
   intro:'Make an animated GIF with a hand-written GIF89a/LZW encoder. Keep range short and width small — GIFs get huge fast.',
   controls:M.numIn(uid,'start','Start (seconds)',0,'step="0.1" min="0"')+M.numIn(uid,'end','End (seconds)',3,'step="0.1" min="0"')
     +M.numIn(uid,'gifFps','GIF fps',10,'step="1" min="1" max="24"')+M.numIn(uid,'gifW','Width px',360,'step="10" min="80" max="720"')
     +M.numIn(uid,'loop','Loop count (0 = forever)',0,'step="1" min="0"'),
   actionLabel:'Create GIF',
   run:async(ctx)=>{const r=M.clampRange(fn(ctx.root,'start',0),fn(ctx.root,'end',3),ctx.meta.duration);
     const fps=M.clampM(fn(ctx.root,'gifFps',10),1,24),w=M.clampM(fn(ctx.root,'gifW',360),80,720);
     const hh=Math.round(w*ctx.meta.height/ctx.meta.width),frames=[],count=Math.max(1,Math.floor(r.duration*fps));
     if(count>240)throw new Error('Too many frames (max 240). Shorten the range or lower fps.');
     const{video,url}=await M.loadVideoFile(ctx.files[0]);
     const canvas=document.createElement('canvas');canvas.width=w;canvas.height=hh;const c=canvas.getContext('2d');
     for(let i=0;i<count;i++){if(ctx.isCancelled())throw new Error('Cancelled.');
       await M.seekVideo(video,r.start+i/fps);c.drawImage(video,0,0,w,hh);
       frames.push(c.getImageData(0,0,w,hh).data);
       ctx.progress(i/count,`Capturing GIF frame ${i+1}/${count}`);}
     URL.revokeObjectURL(url);
     const gif=M.encodeGif(frames,w,hh,{delayCs:Math.round(100/fps),loop:fn(ctx.root,'loop',0)});
     M.showResult(ctx.root,h,`${M.baseName(ctx.files[0])}.gif`,new Blob([gif],{type:'image/gif'}),`· ${count} frames ${w}×${hh}`);}}),
 'gif-to-mp4-webm-converter':(root,h,uid)=>mountVideo(root,h,uid,{
   intro:'Convert GIF to video with a hand-written GIF decoder. Output MP4 only where supported, otherwise WebM — labelled.',
   fileLabel:'GIF file',acceptGif:true,
   controls:M.numIn(uid,'loops','Loop GIF times in output',1,'step="1" min="1" max="10"')
     +M.numIn(uid,'fps','Frame rate',30,'step="1" min="1" max="60"')+M.numIn(uid,'kbps','Video bitrate (kbps)',2000,'step="100"')
     +M.selectIn(uid,'prefer','Output format',[['auto','Auto'],['webm','WebM'],['mp4','MP4 if supported']],'auto'),
   run:async(ctx)=>{const dec=ctx.meta.gif||M.decodeGif(new Uint8Array(await ctx.files[0].arrayBuffer()));
     const pick=M.supportedVideoMime(fv(ctx.root,'prefer')||'auto');
     if(!pick)throw new Error('This browser cannot record that format. Try Auto/WebM.');
     const canvas=document.createElement('canvas');canvas.width=dec.width;canvas.height=dec.height;const c=canvas.getContext('2d');
     const stream=canvas.captureStream(fn(ctx.root,'fps',30));
     const rec=new MediaRecorder(stream,{mimeType:pick.mime,videoBitsPerSecond:fn(ctx.root,'kbps',2000)*1000});
     const chunks=[];rec.addEventListener('dataavailable',e=>e.data.size&&chunks.push(e.data));
     const stopped=new Promise(r=>rec.addEventListener('stop',r,{once:true}));rec.start(250);
     const loops=fn(ctx.root,'loops',1);
     for(let l=0;l<loops;l++)for(let i=0;i<dec.frames.length;i++){
       if(ctx.isCancelled()){rec.stop();throw new Error('Cancelled.')}
       const img=new ImageData(dec.frames[i].rgba,dec.width,dec.height);c.putImageData(img,0,0);
       ctx.progress((l*dec.frames.length+i)/(loops*dec.frames.length),`Frame ${i+1}/${dec.frames.length}`);
       await new Promise(r=>setTimeout(r,dec.frames[i].delayCs*10));}
     rec.stop();await stopped;
     M.showResult(ctx.root,h,`${M.baseName(ctx.files[0])}.${pick.ext}`,new Blob(chunks,{type:pick.mime}),`· actual format: ${pick.label}`);}}),
 'video-frame-screenshot-extractor':(root,h,uid)=>mountVideo(root,h,uid,{
   intro:'Extract still frames at timestamps (comma-separated seconds) as PNG/JPG, single image or ZIP.',
   controls:M.textIn(uid,'times','Timestamps (seconds)','0')+M.selectIn(uid,'fmt','Format',[['image/png','PNG'],['image/jpeg','JPG']],'image/png'),
   actionLabel:'Extract frames',
   run:async(ctx)=>{const times=fv(ctx.root,'times').split(',').map(s=>M.parseTimecode(s)).filter(Number.isFinite);
     if(!times.length)throw new Error('Enter at least one timestamp.');
     const fmt=fv(ctx.root,'fmt'),ext=fmt==='image/png'?'png':'jpg',outs=[];
     for(let i=0;i<times.length;i++){const canvas=await M.captureFrame(ctx.files[0],times[i]);
       const blob=await M.canvasBlob(canvas,fmt);outs.push({name:`frame-${times[i].toFixed(1)}s.${ext}`,blob});
       ctx.progress((i+1)/times.length,`Frame ${i+1}/${times.length}`);}
     if(outs.length===1)M.showResult(ctx.root,h,outs[0].name,outs[0].blob);
     else{const files=[];for(const o of outs)files.push({name:o.name,data:new Uint8Array(await o.blob.arrayBuffer())});
       M.showResult(ctx.root,h,'frames.zip',new Blob([M.zipStore(files)],{type:'application/zip'}),`· ${files.length} frames`);}}}),
 'contact-sheet-video-thumbnail-grid-generator':(root,h,uid)=>mountVideo(root,h,uid,{
   intro:'Grid of evenly spaced frames with timestamps, as one PNG.',
   controls:M.numIn(uid,'cols','Columns',4,'step="1" min="1" max="8"')+M.numIn(uid,'rows','Rows',4,'step="1" min="1" max="8"')
     +M.numIn(uid,'thumbW','Thumbnail width',320,'step="10" min="120" max="640"'),
   actionLabel:'Create contact sheet',
   run:async(ctx)=>{const cols=fn(ctx.root,'cols',4),rows=fn(ctx.root,'rows',4),tw=fn(ctx.root,'thumbW',320);
     const th=Math.round(tw*ctx.meta.height/ctx.meta.width),labelH=22;
     const canvas=document.createElement('canvas');canvas.width=cols*tw;canvas.height=rows*(th+labelH);
     const c=canvas.getContext('2d');c.fillStyle='#050807';c.fillRect(0,0,canvas.width,canvas.height);
     const{video,url}=await M.loadVideoFile(ctx.files[0]);
     for(let i=0;i<cols*rows;i++){const t=ctx.meta.duration*(i+0.5)/(cols*rows);
       await M.seekVideo(video,t);const x=(i%cols)*tw,y=Math.floor(i/cols)*(th+labelH);
       c.drawImage(video,x,y,tw,th);c.fillStyle='#22ff88';c.font='14px monospace';c.fillText(M.formatTime(t),x+6,y+th+16);
       ctx.progress((i+1)/(cols*rows),`Frame ${i+1}/${cols*rows}`);}
     URL.revokeObjectURL(url);
     M.showResult(ctx.root,h,`${M.baseName(ctx.files[0])}-contact-sheet.png`,await M.canvasBlob(canvas));}}),
 'video-watermark-and-text-overlay-tool':(root,h,uid)=>mountVideo(root,h,uid,{
   intro:'Burn text or a logo image onto the video for a time range.',
   controls:M.textIn(uid,'wmText','Watermark text','vorhand.co.uk')
     +M.fileIn(uid,'logo','Logo image (optional)','image/*,.heic,.heif,.avif,.svg,.bmp,.tif,.tiff,.ico')
     +M.selectIn(uid,'pos','Position',[['bottom','Bottom'],['top','Top'],['center','Centre']],'bottom')
     +M.rangeIn(uid,'opacity','Opacity %',80,5,100)
     +M.numIn(uid,'wmStart','Show from (s)',0,'step="0.5" min="0"')+M.numIn(uid,'wmEnd','Show until (s, 0=always)',0,'step="0.5" min="0"')
     +standardControls(uid),
   run:async(ctx)=>{const r=rangeOf(ctx);let logo=null;
     const lf=q(ctx.root,'[data-field="logo"]')?.files?.[0];
     if(lf){logo=new Image();logo.src=URL.createObjectURL(lf);await logo.decode()}
     await runExport(ctx,{segments:[{file:ctx.files[0],start:r.start,end:r.end}],suffix:'watermarked',
       draw:(c,w,hh,v,t)=>{M.drawContain(c,w,hh,v);
         const from=fn(ctx.root,'wmStart',0),until=fn(ctx.root,'wmEnd',0)||1e9;
         if(t<from||t>until)return;
         if(logo){const lw=w*0.18,lh=lw*logo.height/logo.width;c.save();c.globalAlpha=fn(ctx.root,'opacity',80)/100;
           c.drawImage(logo,w-lw-16,hh-lh-16,lw,lh);c.restore()}
         M.drawTextOverlay(c,w,hh,fv(ctx.root,'wmText'),{pos:fv(ctx.root,'pos'),opacity:fn(ctx.root,'opacity',80)/100});}});}}),
 'blur-pixelate-face-and-plate-redactor-for-video':(root,h,uid)=>mountVideo(root,h,uid,{
   intro:'Blur/pixelate boxes over faces or plates. Box coordinates are % of frame; add up to 3 boxes with time ranges. Preview the video to estimate positions.',
   controls:[1,2,3].map(i=>M.numIn(uid,`x${i}`,`Box ${i} X %`,i===1?35:0,'step="1" min="0" max="100"')
     +M.numIn(uid,`y${i}`,`Box ${i} Y %`,i===1?30:0,'step="1" min="0" max="100"')
     +M.numIn(uid,`w${i}`,`Box ${i} width %`,i===1?30:0,'step="1" min="0" max="100"')
     +M.numIn(uid,`h${i}`,`Box ${i} height %`,i===1?25:0,'step="1" min="0" max="100"')
     +M.numIn(uid,`from${i}`,`Box ${i} from (s)`,0,'step="0.5" min="0"')
     +M.numIn(uid,`until${i}`,`Box ${i} until (s, 0=always)`,0,'step="0.5" min="0"')).join('')
     +M.selectIn(uid,'mode','Mode',[['pixelate','Pixelate'],['blur','Blur'],['black','Black box']],'pixelate')
     +standardControls(uid),
   run:async(ctx)=>{const r=rangeOf(ctx);
     await runExport(ctx,{segments:[{file:ctx.files[0],start:r.start,end:r.end}],suffix:'redacted',
       draw:(c,w,hh,v,t)=>{M.drawContain(c,w,hh,v);
         for(let i=1;i<=3;i++){const bw=fn(ctx.root,`w${i}`,0)/100*w,bh=fn(ctx.root,`h${i}`,0)/100*hh;
           if(!bw||!bh)continue;const from=fn(ctx.root,`from${i}`,0),until=fn(ctx.root,`until${i}`,0)||1e9;
           if(t<from||t>until)continue;
           const x=fn(ctx.root,`x${i}`,0)/100*w,y=fn(ctx.root,`y${i}`,0)/100*hh,mode=fv(ctx.root,'mode');
           if(mode==='black'){c.fillStyle='#000';c.fillRect(x,y,bw,bh)}
           else if(mode==='blur'){c.save();c.beginPath();c.rect(x,y,bw,bh);c.clip();c.filter='blur(18px)';c.drawImage(v,0,0,w,hh);c.restore()}
           else{const px=14,tmp=document.createElement('canvas');tmp.width=Math.max(1,bw/px);tmp.height=Math.max(1,bh/px);
             tmp.getContext('2d').drawImage(c.canvas,x,y,bw,bh,0,0,tmp.width,tmp.height);
             c.save();c.imageSmoothingEnabled=false;c.drawImage(tmp,x,y,bw,bh);c.restore()}}}});}}),
 'video-color-and-brightness-contrast-tweak-tool':(root,h,uid)=>mountVideo(root,h,uid,{
   intro:'Adjust brightness, contrast, saturation, gamma-ish (via contrast/brightness combo) or apply a preset.',
   controls:M.rangeIn(uid,'bright','Brightness %',100,0,200)+M.rangeIn(uid,'contrast','Contrast %',100,0,200)
     +M.rangeIn(uid,'sat','Saturation %',100,0,300)+M.rangeIn(uid,'hue','Hue rotate °',0,-180,180)
     +M.selectIn(uid,'preset','Preset',[['none','None (sliders)'],['vivid','Vivid'],['mono','Mono'],['warm','Warm'],['cool','Cool'],['vintage','Vintage']],'none')
     +standardControls(uid),
   run:async(ctx)=>{const r=rangeOf(ctx),preset=fv(ctx.root,'preset');
     const filters={vivid:'saturate(1.6) contrast(1.15)',mono:'grayscale(1) contrast(1.1)',warm:'sepia(.35) saturate(1.3)',cool:'hue-rotate(-12deg) saturate(1.2) brightness(1.05)',vintage:'sepia(.6) contrast(.9) brightness(1.05)'};
     const filter=preset!=='none'?filters[preset]:`brightness(${fn(ctx.root,'bright',100)}%) contrast(${fn(ctx.root,'contrast',100)}%) saturate(${fn(ctx.root,'sat',100)}%) hue-rotate(${fn(ctx.root,'hue',0)}deg)`;
     await runExport(ctx,{segments:[{file:ctx.files[0],start:r.start,end:r.end}],suffix:'graded',
       draw:(c,w,hh,v)=>M.drawContain(c,w,hh,v,{filter})});}}),
 'mute-remove-audio-track-from-video':simple({intro:'Export a silent copy (no audio track recorded).',suffix:'muted',audio:async()=>({mode:'none'})}),
 'replace-or-dub-audio-track-in-video':(root,h,uid)=>mountVideo(root,h,uid,{
   intro:'Replace the soundtrack with a new audio file, optionally mixed under/over the original, looped or trimmed to fit.',
   controls:extraAudio(uid)+M.rangeIn(uid,'newGain','New audio volume %',100,0,150)
     +M.rangeIn(uid,'origGain','Original audio volume % (0 = replace)',0,0,100)
     +M.checkIn('loopAudio','Loop new audio to fit video',true)+standardControls(uid),
   run:async(ctx)=>{const r=rangeOf(ctx);const af=q(ctx.root,'[data-field="audiofile"]')?.files?.[0];
     if(!af)throw new Error('Choose the new audio file.');
     const dec=await M.decodeAudioFile(af);
     const orig=fn(ctx.root,'origGain',0)/100;
     await runExport(ctx,{segments:[{file:ctx.files[0],start:r.start,end:r.end}],draw:plainDraw,suffix:'dubbed',
       audio:{mode:orig>0?'mix':'replace',bufferChannels:dec.channels,sampleRate:dec.sampleRate,
         gain:fn(ctx.root,'newGain',100)/100,originalGain:orig,loop:fc(ctx.root,'loopAudio')}});}}),
 'loop-video-n-times':(root,h,uid)=>mountVideo(root,h,uid,{
   intro:'Repeat the clip N times into one longer file.',
   controls:M.numIn(uid,'loops','Times to loop',3,'step="1" min="2" max="50"')+standardControls(uid),
   run:async(ctx)=>{const r=rangeOf(ctx);
     await runExport(ctx,{segments:[{file:ctx.files[0],start:r.start,end:r.end,loop:M.clampM(fn(ctx.root,'loops',3),2,50)}],draw:plainDraw,suffix:'looped'});}}),
 'video-metadata-and-stream-inspector':(root,h,uid)=>mountVideo(root,h,uid,{
   intro:'Inspect container, dimensions, duration, estimated bitrate and codec hints locally. FPS is measured during a short playback sample.',
   controls:'',actionLabel:'Inspect',
   run:async(ctx)=>{const file=ctx.files[0],bytes=new Uint8Array(await file.arrayBuffer());
     const cont=M.parseContainer(bytes);
     let fps='—';
     try{const{video,url}=await M.loadVideoFile(file);
       if(video.requestVideoFrameCallback){await video.play();
         fps=await new Promise(res=>{let frames=0;const t0=performance.now();
           const cb=()=>{frames++;if(performance.now()-t0<2000)video.requestVideoFrameCallback(cb);else{video.pause();res((frames/2).toFixed(1))}};
           video.requestVideoFrameCallback(cb);setTimeout(()=>res(fps),3000)});}
       URL.revokeObjectURL(url);}catch{}
     let audioInfo='not decoded';
     try{const dec=await M.decodeAudioFile(file);audioInfo=`${dec.channels.length} channel(s), ${dec.sampleRate} Hz (decoded)`}catch{audioInfo='audio not decodable by this browser (may still exist)'}
     const bitrate=ctx.meta.duration?Math.round(file.size*8/ctx.meta.duration/1000):0;
     const text=[`File: ${file.name} (${M.formatBytes(file.size)})`,`Container: ${cont.container}${cont.brand?` (${cont.brand})`:''}`,
       `Resolution: ${ctx.meta.width}×${ctx.meta.height}`,`Duration: ${ctx.meta.duration.toFixed(2)}s`,
       `Measured frame rate (2s sample): ${fps} fps`,`Average bitrate: ~${bitrate} kbps`,
       `Codec hints in container: ${cont.codecs.join(', ')||'none found'}`,`Audio: ${audioInfo}`,
       `Browser can play it: yes (metadata loaded)`].join('\n');
     q(ctx.root,'[data-result]').innerHTML=`<pre style="white-space:pre-wrap">${esc(text)}</pre>`;
     M.downloadBlob(h,`${M.baseName(file)}-metadata.txt`,new Blob([text],{type:'text/plain'}));}}),
 'add-burned-in-subtitles-srt-vtt-to-video':(root,h,uid)=>mountVideo(root,h,uid,{
   intro:'Burn SRT/VTT captions into the video frames.',
   controls:M.fileIn(uid,'subs','Subtitle file (.srt/.vtt)','.srt,.vtt,text/plain,text/vtt,application/x-subrip')
     +M.rangeIn(uid,'subSize','Text size % of height',5,2,10)+M.textIn(uid,'subColor','Text colour','#ffffff')
     +standardControls(uid),
   run:async(ctx)=>{const r=rangeOf(ctx);const sf=q(ctx.root,'[data-field="subs"]')?.files?.[0];
     if(!sf)throw new Error('Choose a subtitle file.');
     const cues=M.parseSubtitles(await sf.text());
     if(!cues.length)throw new Error('No subtitle cues parsed — check the SRT/VTT format.');
     h.setStatus(`${cues.length} cues loaded.`,'ok');
     await runExport(ctx,{segments:[{file:ctx.files[0],start:r.start,end:r.end}],suffix:'subtitled',
       draw:(c,w,hh,v,t)=>{M.drawContain(c,w,hh,v);
         const text=M.cueAt(cues,t);if(!text)return;
         c.save();c.fillStyle='rgba(0,0,0,.55)';const bh=hh*0.16;c.fillRect(0,hh-bh,w,bh);c.restore();
         M.drawTextOverlay(c,w,hh,text,{pos:'bottom',size:fn(ctx.root,'subSize',5)/100,color:fv(ctx.root,'subColor')||'#fff'});}});}}),
 'webm-vp8-vp9-to-mp4-h-264-converter':(root,h,uid)=>mountVideo(root,h,uid,{
   intro:'Switch between WebM and MP4. Honest limit: MP4 output only exists where the browser records H.264 (Safari, some Chrome); elsewhere you get WebM and it will say so.',
   controls:M.selectIn(uid,'target','Target',[['mp4','MP4 (H.264)'],['webm','WebM (VP8/VP9)']],'mp4')+standardControls(uid,{format:false}),
   run:async(ctx)=>{const r=rangeOf(ctx);q(ctx.root,'[data-field="fps"]');
     const target=fv(ctx.root,'target');
     if(target==='mp4'&&!M.supportedVideoMime('mp4'))
       h.setStatus('This browser cannot record MP4 — exporting WebM instead, labelled as WebM (not renamed).','error');
     const scale=Number(fv(ctx.root,'scale')||1);
     const res=await M.exportVideo({segments:[{file:ctx.files[0],start:r.start,end:r.end}],
       width:M.evenDim(ctx.meta.width*scale),height:M.evenDim(ctx.meta.height*scale),
       fps:fn(ctx.root,'fps',30),videoKbps:fn(ctx.root,'kbps',4000),
       prefer:M.supportedVideoMime(target)?target:'auto',draw:plainDraw,onProgress:ctx.progress,isCancelled:ctx.isCancelled});
     M.showResult(ctx.root,h,`${M.baseName(ctx.files[0])}.${res.ext}`,res.blob,`· actual format: ${res.label}`);}}),
};
export function mountCatH(id,root,helpers={}){
 const h={copy:()=>{},download:()=>{},setStatus:()=>{},...helpers};
 if(!root||typeof root!=='object')return()=>{};
 const m=MOUNTERS[id];
 if(!m){root.innerHTML=`<p class="error">Unknown tool: ${esc(id)}</p>`;h.setStatus(`Unknown tool: ${id}`);return()=>{}}
 seq++;root.dataset.toolId=id;
 const cleanup=m(root,h,`cat-h-${seq}`);
 h.setStatus('Ready — runs entirely on this device. Nothing is uploaded.','ok');
 return cleanup||(()=>{root.innerHTML=''});
}
export { M as mediaH };
