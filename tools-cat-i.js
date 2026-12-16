// Category I audio tools 126-140. Native WebAudio/MediaRecorder only.
// Honest formats: WAV always; compressed OGG/WebM/M4A per browser.
// True MP3 encoding is NOT faked (no encoder bundled).
import * as M from './tools-media.js?v=1.73.0';
export const CAT_I_IDS=['video-to-mp3','universal-audio-format-converter','audio-compressor-and-bitrate-reducer','audio-trimmer-and-ringtone-clip-cutter','audio-merger-joiner','audio-volume-normalizer-and-gain-booster','audio-fade-in-and-fade-out-generator','audio-speed-and-pitch-shifter','audio-reverser','audio-mixer-overlay-two-tracks','silence-remover-trimmer','audio-spectrogram-and-waveform-image-exporter','audio-metadata-id3-tags-viewer-and-editor','dtmf-touch-tone-and-musical-note-synth','bpm-and-tap-tempo-beat-interval-calculator'];
const {escM:esc,q,fv,fn,fc}=M;
let seq=0;
const formatControls=(uid)=>M.selectIn(uid,'format','Export format (honest per browser)',[['wav','WAV 16-bit (lossless, large)'],['compressed','Compressed OGG/WebM/M4A (whatever this browser records)']],'wav')
 +M.numIn(uid,'bitrate','Compressed bitrate kbps',128,'step="16" min="32" max="320"');
async function exportChannels(ctx,channels,sampleRate,suffix){
 const fmt=fv(ctx.root,'format')||'wav';
 const res=await M.exportAudio(channels,sampleRate,fmt,{bitrateKbps:fn(ctx.root,'bitrate',128),
   onProgress:ctx.progress,isCancelled:ctx.isCancelled});
 M.showResult(ctx.root,ctx.h,`${M.baseName(ctx.files[0],'audio')}-${suffix}.${res.ext}`,res.blob,`· actual format: ${res.label}`);
 return res;
}
function drawWave(root,channels){
 const canvas=q(root,'[data-wave]');if(!canvas)return;
 const c=canvas.getContext('2d'),w=canvas.width=canvas.clientWidth*2||800,h=canvas.height=180;
 c.fillStyle='#050807';c.fillRect(0,0,w,h);c.fillStyle='#22ff88';
 const peaks=M.waveformPeaks(channels,Math.floor(w/3));
 peaks.forEach((p,i)=>{const x=i*3,y1=(1-p.max)*h/2,y2=(1-p.min)*h/2;c.fillRect(x,y1,2,Math.max(1,y2-y1))});
}
function mountAudio(root,h,uid,cfg){
 let files=[],decoded=null,cancelled=false;
 root.innerHTML=M.intro(cfg.intro)+M.honesty()
  +M.fileIn(uid,'file',cfg.fileLabel||'Audio file',cfg.accept||'audio/*,.mp3,.wav,.ogg,.oga,.m4a,.flac,.aac,.opus,.aif,.aiff,video/*,.mkv,.avi,.mov,.webm,.mp4,.m4v,.mpg,.mpeg,.3gp',cfg.multiple)
  +(cfg.extraFiles||'')
  +`<div data-meta class="muted small" style="margin:.5rem 0"></div><canvas data-wave style="width:100%;height:90px;border-radius:12px" hidden></canvas>`
  +(cfg.controls||formatControls(uid))
  +M.btnRow(M.btn('export',cfg.actionLabel||'Export audio',true)+M.btn('cancel','Cancel'))
  +M.progressHtml();
 q(root,'[data-field="file"]').addEventListener('change',async(e)=>{
   files=[...e.target.files];if(!files.length)return;
   if(cfg.noDecode){q(root,'[data-meta]').textContent=`${files[0].name} · ${M.formatBytes(files[0].size)}`;cfg.onFile?.({root,h,files});return}
   try{decoded=await M.decodeAudioFile(files[0]);
     q(root,'[data-meta]').textContent=`${files[0].name}: ${decoded.duration.toFixed(1)}s, ${decoded.channels.length}ch, ${decoded.sampleRate}Hz, peak ${(M.peakOf(decoded.channels)*100).toFixed(0)}%${files.length>1?` · +${files.length-1} more`:''}`;
     const w=q(root,'[data-wave]');w.hidden=false;drawWave(root,decoded.channels);
     const endEl=q(root,'[data-field="end"]');if(endEl&&!Number(endEl.value))endEl.value=decoded.duration.toFixed(1);
     h.setStatus('Audio decoded locally.','ok');
   }catch(err){h.setStatus(err.message,'error')}
 });
 q(root,'[data-action="cancel"]').addEventListener('click',()=>{cancelled=true;h.setStatus('Cancelling…')});
 q(root,'[data-action="export"]').addEventListener('click',async()=>{
   cancelled=false;
   if(!cfg.noFile&&!files.length){h.setStatus('Choose a file first.','error');return}
   const startedAt=Date.now();
   const job=h.progress?.('Audio processing',{onCancel:()=>{cancelled=true;}});
   try{h.setStatus('Processing locally…','ok');
     await cfg.run({root,h,files,decoded,isCancelled:()=>cancelled,
       progress:(f,t)=>{M.setProgress(root,f,t);job?.update(f,t);}});
     if(!cancelled){
       job?.done('Audio ready.');
       h.setStatus('Done.','ok');
       h.notifyJobDone?.('🎵 Audio ready','Your audio finished processing on this device.',startedAt);
     } else job?.fail('Cancelled.');
   }catch(e){job?.fail(e.message);h.setStatus(e.message,'error')}
 });
 cfg.wire?.(root,h,()=>({files,decoded}));
 return()=>{cancelled=true;root.innerHTML=''};
}
const needDecoded=(ctx)=>{if(!ctx.decoded)throw new Error('Audio not decoded yet — choose a file this browser can decode.');return ctx.decoded};
function simpleAudio(cfg){return(root,h,uid)=>mountAudio(root,h,uid,{...cfg,
 run:async(ctx)=>{const d=needDecoded(ctx);const out=await cfg.process(ctx,d);
   await exportChannels(ctx,out.channels||out,out.sampleRate||d.sampleRate,cfg.suffix)}})}

const MOUNTERS={
 'video-to-mp3':(root,h,uid)=>mountAudio(root,h,uid,{
   intro:'Extract audio from video. Honest note: true MP3 encoding needs an MP3 encoder, which is not bundled — you get WAV (lossless) or compressed OGG/WebM/M4A per browser, never a renamed fake .mp3.',
   fileLabel:'Video file',accept:'video/*,.mkv,.avi,.mov,.webm,.mp4,.m4v,.mpg,.mpeg,.3gp,audio/*,.mp3,.wav,.ogg,.oga,.m4a,.flac,.aac,.opus,.aif,.aiff',
   controls:formatControls(uid),actionLabel:'Extract audio',
   run:async(ctx)=>{const d=needDecoded(ctx);await exportChannels(ctx,d.channels,d.sampleRate,'audio')}}),
 'universal-audio-format-converter':simpleAudio({intro:'Convert between formats this browser can decode (MP3/WAV/OGG/M4A/FLAC…) to WAV or compressed OGG/WebM/M4A. MP3 output is not faked.',
   suffix:'converted',process:(ctx,d)=>d}),
 'audio-compressor-and-bitrate-reducer':(root,h,uid)=>mountAudio(root,h,uid,{
   intro:'Shrink audio: lower compressed bitrate, resample, or convert to mono. WAV stays large; compressed format depends on browser.',
   controls:M.selectIn(uid,'channels','Channels',[['keep','Keep'],['mono','Mono'],['stereo','Stereo']],'keep')
     +M.selectIn(uid,'rate','Sample rate',[['keep','Keep'],['44100','44.1 kHz'],['22050','22.05 kHz'],['16000','16 kHz'],['8000','8 kHz']],'keep')
     +formatControls(uid),
   run:async(ctx)=>{const d=needDecoded(ctx);let ch=d.channels,sr=d.sampleRate;
     const mode=fv(ctx.root,'channels');
     if(mode==='mono'&&ch.length>1){const len=ch[0].length,mono=new Float32Array(len);
       for(let i=0;i<len;i++)mono[i]=ch.reduce((a,c)=>a+c[i],0)/ch.length;ch=[mono]}
     if(mode==='stereo'&&ch.length===1)ch=[ch[0],ch[0]];
     const target=fv(ctx.root,'rate');
     if(target!=='keep'&&Number(target)!==sr){ch=M.resampleChannels(ch,sr/Number(target));sr=Number(target)}
     const before=ctx.files[0].size;
     const res=await exportChannels(ctx,ch,sr,'compressed');
     q(ctx.root,'[data-result]').insertAdjacentHTML('beforeend',`<p>Before ${M.formatBytes(before)} → after ${M.formatBytes(res.blob.size)}</p>`);}}),
 'audio-trimmer-and-ringtone-clip-cutter':(root,h,uid)=>mountAudio(root,h,uid,{
   intro:'Trim start/end (waveform shown above), optional tiny edge fades to avoid clicks.',
   controls:M.numIn(uid,'start','Start (seconds)',0,'step="0.1" min="0"')+M.numIn(uid,'end','End (seconds, 0=full)',0,'step="0.1" min="0"')
     +M.checkIn('edgeFade','0.05s edge fades',true)+formatControls(uid),
   run:async(ctx)=>{const d=needDecoded(ctx),r=M.clampRange(fn(ctx.root,'start',0),fn(ctx.root,'end',0)||d.duration,d.duration);
     let ch=M.trimChannels(d.channels,Math.floor(r.start*d.sampleRate),Math.floor(r.end*d.sampleRate));
     if(fc(ctx.root,'edgeFade'))ch=M.fadeChannels(ch,{fadeInSamples:d.sampleRate*0.05,fadeOutSamples:d.sampleRate*0.05});
     await exportChannels(ctx,ch,d.sampleRate,'trimmed')}}),
 'audio-merger-joiner':(root,h,uid)=>mountAudio(root,h,uid,{
   intro:'Join multiple audio files in order, with gap or crossfade.',
   multiple:true,fileLabel:'Audio files (in order)',
   controls:M.numIn(uid,'gap','Gap between (seconds)',0,'step="0.1" min="0"')
     +M.numIn(uid,'xfade','Crossfade (seconds)',0,'step="0.1" min="0"')+formatControls(uid),
   run:async(ctx)=>{if(ctx.files.length<2)throw new Error('Choose at least two files.');
     const parts=[];let sr=44100;
     for(const f of ctx.files){const d=await M.decodeAudioFile(f);sr=d.sampleRate;parts.push(d.channels)}
     const ch=M.mergeChannels(parts,{gapSamples:Math.round(fn(ctx.root,'gap',0)*sr),crossfadeSamples:Math.round(fn(ctx.root,'xfade',0)*sr)});
     await exportChannels(ctx,ch,sr,'merged')}}),
 'audio-volume-normalizer-and-gain-booster':(root,h,uid)=>mountAudio(root,h,uid,{
   intro:'Peak-normalize to a target dBFS or apply manual gain. Gain above 0dBFS clips — soft warning shown from peak analysis.',
   controls:M.selectIn(uid,'mode','Mode',[['normalize','Normalize peak'],['gain','Manual gain']],'normalize')
     +M.numIn(uid,'target','Target peak dBFS',-1,'step="0.5" max="0"')+M.numIn(uid,'gainDb','Manual gain dB',6,'step="0.5"')
     +formatControls(uid),
   run:async(ctx)=>{const d=needDecoded(ctx),peak=M.peakOf(d.channels),rms=M.rmsOf(d.channels);
     let ch,gain;
     if(fv(ctx.root,'mode')==='normalize'){const r=M.normalizeChannels(d.channels,fn(ctx.root,'target',-1));ch=r.channels;gain=r.gain}
     else{gain=M.dbToGain(fn(ctx.root,'gainDb',6));ch=M.applyGain(d.channels,gain);
       if(peak*gain>1)h.setStatus('Warning: gain pushes peaks over 0dBFS — clipping will occur.','error')}
     q(ctx.root,'[data-meta]').textContent=`Peak before ${M.gainToDb(peak).toFixed(1)} dBFS, RMS ${M.gainToDb(rms).toFixed(1)} dBFS, gain ×${gain.toFixed(2)}`;
     await exportChannels(ctx,ch,d.sampleRate,'normalized')}}),
 'audio-fade-in-and-fade-out-generator':(root,h,uid)=>mountAudio(root,h,uid,{
   intro:'Smooth fade-in/out with linear, exponential or sine curves.',
   controls:M.numIn(uid,'fadeIn','Fade in (seconds)',2,'step="0.1" min="0"')+M.numIn(uid,'fadeOut','Fade out (seconds)',3,'step="0.1" min="0"')
     +M.selectIn(uid,'curve','Curve',[['linear','Linear'],['exponential','Exponential'],['sine','Sine']],'sine')+formatControls(uid),
   run:async(ctx)=>{const d=needDecoded(ctx);
     const ch=M.fadeChannels(d.channels,{fadeInSamples:fn(ctx.root,'fadeIn',2)*d.sampleRate,fadeOutSamples:fn(ctx.root,'fadeOut',3)*d.sampleRate,curve:fv(ctx.root,'curve')});
     await exportChannels(ctx,ch,d.sampleRate,'faded')}}),
 'audio-speed-and-pitch-shifter':(root,h,uid)=>mountAudio(root,h,uid,{
   intro:'Speed change (pitch moves with it, resampling) or pitch shift in semitones (simple overlap-add, quality is basic — labelled honestly).',
   controls:M.selectIn(uid,'mode','Mode',[['speed','Speed (tempo+pitch)'],['pitch','Pitch shift only']],'speed')
     +M.numIn(uid,'speed','Speed × (0.25–4)',1.25,'step="0.05" min="0.25" max="4"')
     +M.numIn(uid,'semis','Pitch semitones (-12 to +12)',2,'step="1" min="-12" max="12"')+formatControls(uid),
   run:async(ctx)=>{const d=needDecoded(ctx);
     const ch=fv(ctx.root,'mode')==='speed'?M.resampleChannels(d.channels,M.clampM(fn(ctx.root,'speed',1.25),0.25,4))
       :M.pitchShiftChannels(d.channels,M.clampM(fn(ctx.root,'semis',2),-12,12));
     await exportChannels(ctx,ch,d.sampleRate,'shifted')}}),
 'audio-reverser':simpleAudio({intro:'Reverse audio exactly, sample for sample.',suffix:'reversed',
   process:(ctx,d)=>({channels:M.reverseChannels(d.channels)})}),
 'audio-mixer-overlay-two-tracks':(root,h,uid)=>mountAudio(root,h,uid,{
   intro:'Overlay track B over track A (voiceover over music) with volumes, offset and simple ducking.',
   fileLabel:'Track A (main)',extraFiles:M.fileIn(uid,'fileb','Track B (overlay)','audio/*,.mp3,.wav,.ogg,.oga,.m4a,.flac,.aac,.opus,.aif,.aiff,video/*,.mkv,.avi,.mov,.webm,.mp4,.m4v,.mpg,.mpeg,.3gp'),
   controls:M.rangeIn(uid,'gainA','Track A volume %',100,0,150)+M.rangeIn(uid,'gainB','Track B volume %',60,0,150)
     +M.numIn(uid,'offset','Track B starts at (seconds)',0,'step="0.1" min="0"')
     +M.checkIn('duck','Duck B when A is loud')+formatControls(uid),
   run:async(ctx)=>{const a=needDecoded(ctx);const bf=q(ctx.root,'[data-field="fileb"]')?.files?.[0];
     if(!bf)throw new Error('Choose track B.');
     const b=await M.decodeAudioFile(bf);
     let bch=b.channels;if(b.sampleRate!==a.sampleRate)bch=M.resampleChannels(bch,b.sampleRate/a.sampleRate);
     const ch=M.mixChannels(a.channels,bch,{gainA:fn(ctx.root,'gainA',100)/100,gainB:fn(ctx.root,'gainB',60)/100,
       offsetSamples:Math.round(fn(ctx.root,'offset',0)*a.sampleRate),duck:fc(ctx.root,'duck')});
     await exportChannels(ctx,ch,a.sampleRate,'mixed')}}),
 'silence-remover-trimmer':(root,h,uid)=>mountAudio(root,h,uid,{
   intro:'Detect silence below a threshold and trim it from ends or throughout, keeping small padding.',
   controls:M.numIn(uid,'thresh','Silence threshold dBFS',-45,'step="1"')
     +M.numIn(uid,'minSil','Minimum silence (seconds)',0.4,'step="0.1" min="0.05"')
     +M.numIn(uid,'pad','Padding kept (seconds)',0.05,'step="0.01" min="0"')
     +M.selectIn(uid,'mode','Mode',[['all','Remove throughout'],['ends','Ends only']],'all')+formatControls(uid),
   run:async(ctx)=>{const d=needDecoded(ctx);
     const r=M.removeSilence(d.channels,d.sampleRate,{thresholdDb:fn(ctx.root,'thresh',-45),minSilenceSec:fn(ctx.root,'minSil',0.4),paddingSec:fn(ctx.root,'pad',0.05),mode:fv(ctx.root,'mode')});
     q(ctx.root,'[data-meta]').textContent=`Found ${r.ranges.length} silence range(s), removed ${r.removedSec.toFixed(2)}s`;
     await exportChannels(ctx,r.channels,d.sampleRate,'desilenced')}}),
 'audio-spectrogram-and-waveform-image-exporter':(root,h,uid)=>mountAudio(root,h,uid,{
   intro:'Render waveform or spectrogram (hand-written radix-2 FFT) as PNG.',
   controls:M.selectIn(uid,'kind','Image',[['spectrogram','Spectrogram'],['waveform','Waveform']],'spectrogram')
     +M.selectIn(uid,'cmap','Colour map',[['green','Cyber green'],['heat','Heat'],['mono','Mono']],'green'),
   actionLabel:'Create image',
   run:async(ctx)=>{const d=needDecoded(ctx),kind=fv(ctx.root,'kind'),cmap=fv(ctx.root,'cmap');
     const canvas=document.createElement('canvas');canvas.width=1200;canvas.height=600;const c=canvas.getContext('2d');
     c.fillStyle='#050807';c.fillRect(0,0,1200,600);
     const colour=(v)=>cmap==='heat'?`rgb(${Math.min(255,v*510)},${Math.max(0,v*510-255)},${Math.max(0,128-v*255)})`
       :cmap==='mono'?`rgb(${v*255},${v*255},${v*255})`:`rgb(${v*40},${v*255},${v*160})`;
     if(kind==='waveform'){const peaks=M.waveformPeaks(d.channels,600);c.fillStyle='#22ff88';
       peaks.forEach((p,i)=>{const y1=(1-p.max)*300,y2=(1-p.min)*300;c.fillRect(i*2,y1,1.6,Math.max(1,y2-y1))});}
     else{const cols=M.spectrogramData(d.channels,{fftSize:1024,hop:Math.max(256,Math.floor((d.channels[0].length)/600))});
       const maxLog=Math.log1p(Math.max(...cols.flatMap(col=>[Math.max(...col)]),1));
       cols.forEach((col,x)=>{for(let y=0;y<300;y++){const bin=Math.floor(Math.pow(y/300,1.6)*col.length/2);
         const v=Math.log1p(col[bin]||0)/maxLog;c.fillStyle=colour(v);c.fillRect(x*(1200/Math.max(cols.length,1)),600-(y+1)*2,Math.ceil(1200/Math.max(cols.length,1)),2)}});
       c.fillStyle='#fff';c.font='16px monospace';c.fillText(`0 Hz bottom → ${d.sampleRate/2} Hz top (log-ish)`,12,24);}
     M.showResult(ctx.root,h,`${M.baseName(ctx.files[0])}-${kind}.png`,await M.canvasBlob(canvas));}}),
 'audio-metadata-id3-tags-viewer-and-editor':(root,h,uid)=>{
   let file=null,parsed=null,coverFile=null;
   root.innerHTML=M.intro('View/edit ID3v2 tags in an MP3 locally. Writing preserves the audio frames exactly; only the tag block changes.')
    +M.fileIn(uid,'file','MP3 file','.mp3,audio/mpeg')
    +`<div data-meta class="muted small"></div><div data-cover></div>`
    +M.textIn(uid,'title','Title')+M.textIn(uid,'artist','Artist')+M.textIn(uid,'album','Album')
    +M.textIn(uid,'year','Year')+M.textIn(uid,'genre','Genre')+M.textIn(uid,'track','Track')
    +M.fileIn(uid,'cover','Replace cover image (optional)','image/*,.heic,.heif,.avif,.svg,.bmp,.tif,.tiff,.ico')
    +M.btnRow(M.btn('export','Download tagged MP3',true))+M.progressHtml();
   q(root,'[data-field="file"]').addEventListener('change',async(e)=>{file=e.target.files[0];if(!file)return;
     const bytes=new Uint8Array(await file.arrayBuffer());parsed=M.parseId3(bytes);
     for(const k of['title','artist','album','year','genre','track']){const el=q(root,`[data-field="${k}"]`);if(el)el.value=parsed.tags[k]||''}
     q(root,'[data-meta]').textContent=parsed.version?`ID3v${parsed.version}, frames: ${parsed.frames.map(f=>f.id).join(', ')||'none'}, audio starts at byte ${parsed.audioStart}`:'No ID3v2 tag found — writing will add one.';
     if(parsed.cover){const url=URL.createObjectURL(new Blob([parsed.cover.data],{type:parsed.cover.mime}));
       q(root,'[data-cover]').innerHTML=`<img src="${url}" alt="Cover art" style="max-width:200px;border-radius:12px">`}
     h.setStatus('Tags loaded.','ok');});
   q(root,'[data-action="export"]').addEventListener('click',async()=>{
     if(!file){h.setStatus('Choose an MP3 first.','error');return}
     try{const bytes=new Uint8Array(await file.arrayBuffer());
       let cover=null;const cf=q(root,'[data-field="cover"]')?.files?.[0];
       if(cf)cover={mime:cf.type||'image/jpeg',data:new Uint8Array(await cf.arrayBuffer())};
       const tags={};for(const k of['title','artist','album','year','genre','track'])tags[k]=fv(root,k);
       const out=M.writeId3(bytes,tags,cover);
       M.showResult(root,h,`${M.baseName(file)}-tagged.mp3`,new Blob([out],{type:'audio/mpeg'}),'· audio frames preserved');
     }catch(e){h.setStatus(e.message,'error')}});
   return()=>{root.innerHTML=''};},
 'dtmf-touch-tone-and-musical-note-synth':(root,h,uid)=>{
   root.innerHTML=M.intro('DTMF keypad tones and musical notes/chords via WebAudio, exportable as WAV.')
    +M.textIn(uid,'digits','DTMF sequence','0123456789*#')
    +`<div class="row" style="display:flex;flex-wrap:wrap;gap:.4rem;margin:.6rem 0">${'123456789*0#ABCD'.split('').map(k=>`<button type="button" class="btn btn-ghost" data-key="${k}">${k}</button>`).join('')}</div>`
    +M.selectIn(uid,'note','Note',[['C','C'],['D','D'],['E','E'],['F','F'],['G','G'],['A','A (440Hz)'],['B','B']],'A')
    +M.selectIn(uid,'chord','Chord',[['single','Single note'],['major','Major triad'],['minor','Minor triad']],'single')
    +M.numIn(uid,'dur','Tone duration (seconds)',0.4,'step="0.05" min="0.05"')
    +M.btnRow(M.btn('playDtmf','Play DTMF',true)+M.btn('playNote','Play note/chord')+M.btn('export','Download WAV'))
    +M.progressHtml();
   const play=async(channels)=>{const ctx=M.audioCtx();await ctx.resume();
     const src=ctx.createBufferSource();src.buffer=M.bufferFromChannels(channels,44100);src.connect(ctx.destination);src.start()};
   const dtmfChannels=()=>{const seq=fv(root,'digits').toUpperCase().split('').filter(k=>M.DTMF[k]);
     const dur=fn(root,'dur',0.4);
     return M.synthTones(seq.map((k,i)=>({freqs:M.DTMF[k],start:i*(dur+0.08),dur,gain:0.5})),44100)};
   const noteChannels=()=>{const base=M.NOTE_FREQ[fv(root,'note')]||440,mode=fv(root,'chord');
     const ratios=mode==='major'?[1,5/4,3/2]:mode==='minor'?[1,6/5,3/2]:[1];
     return M.synthTones([{freqs:ratios.map(r=>base*r),start:0,dur:Math.max(0.6,fn(root,'dur',0.4)*2),gain:0.5}],44100)};
   root.querySelectorAll('[data-key]').forEach(b=>b.addEventListener('click',()=>{
     const el=q(root,'[data-field="digits"]');el.value+=b.dataset.key;
     play(M.synthTones([{freqs:M.DTMF[b.dataset.key],start:0,dur:0.25,gain:0.5}],44100));}));
   q(root,'[data-action="playDtmf"]').addEventListener('click',()=>play(dtmfChannels()));
   q(root,'[data-action="playNote"]').addEventListener('click',()=>play(noteChannels()));
   q(root,'[data-action="export"]').addEventListener('click',()=>{
     M.showResult(root,h,'dtmf.wav',new Blob([M.encodeWav(dtmfChannels(),44100)],{type:'audio/wav'}));});
   return()=>{root.innerHTML=''};},
 'bpm-and-tap-tempo-beat-interval-calculator':(root,h,uid)=>{
   let taps=[],metro=null;
   root.innerHTML=M.intro('Tap the big button (or spacebar) in time with the beat. BPM, ms/beat and delay times update live.')
    +M.btnRow(`<button type="button" class="btn btn-primary" data-action="tap" style="font-size:1.4rem;padding:1.2rem 2.4rem">TAP</button>`
      +M.btn('reset','Reset')+M.btn('metro','Metronome on/off'))
    +`<div data-result style="font-size:1.1rem;margin:.6rem 0">Tap at least twice…</div>`
    +M.numIn(uid,'manual','Or enter BPM manually',120,'step="0.1" min="20" max="300"')
    +`<div data-table></div>`;
   const render=(bpm)=>{const r=M.bpmFromTaps(taps);
     const useBpm=bpm||r?.bpm;if(!useBpm)return;
     q(root,'[data-result]').innerHTML=`<strong>${useBpm.toFixed(1)} BPM</strong> · ${(60000/useBpm).toFixed(1)} ms/beat · ${taps.length} taps`;
     q(root,'[data-table]').innerHTML='<table style="border-collapse:collapse"><tr><th style="text-align:left;padding:.3rem">Delay</th><th style="padding:.3rem">ms</th></tr>'
       +M.delayTable(useBpm).map(d=>`<tr><td style="padding:.3rem">${d.name}</td><td style="padding:.3rem">${d.ms.toFixed(1)}</td></tr>`).join('')+'</table>';};
   const tap=()=>{const now=performance.now();if(taps.length&&now-taps[taps.length-1]>2500)taps=[];taps.push(now);render()};
   q(root,'[data-action="tap"]').addEventListener('click',tap);
   const keyHandler=(e)=>{if(e.code==='Space'&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName||'')){e.preventDefault();tap()}};
   document.addEventListener('keydown',keyHandler);
   q(root,'[data-action="reset"]').addEventListener('click',()=>{taps=[];q(root,'[data-result]').textContent='Tap at least twice…';q(root,'[data-table]').innerHTML=''});
   q(root,'[data-field="manual"]').addEventListener('input',()=>render(fn(root,'manual',120)));
   q(root,'[data-action="metro"]').addEventListener('click',async()=>{
     if(metro){clearInterval(metro);metro=null;h.setStatus('Metronome off.');return}
     const bpm=M.bpmFromTaps(taps)?.bpm||fn(root,'manual',120),ctx=M.audioCtx();await ctx.resume();
     const click=()=>{const o=ctx.createOscillator(),g=ctx.createGain();o.frequency.value=1000;
       g.gain.setValueAtTime(0.25,ctx.currentTime);g.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+0.07);
       o.connect(g);g.connect(ctx.destination);o.start();o.stop(ctx.currentTime+0.08)};
     click();metro=setInterval(click,60000/bpm);h.setStatus(`Metronome at ${bpm.toFixed(1)} BPM.`,'ok');});
   render(120);
   return()=>{document.removeEventListener('keydown',keyHandler);if(metro)clearInterval(metro);root.innerHTML=''};},
};
export function mountCatI(id,root,helpers={}){
 const h={copy:()=>{},download:()=>{},setStatus:()=>{},...helpers};
 if(!root||typeof root!=='object')return()=>{};
 const m=MOUNTERS[id];
 if(!m){root.innerHTML=`<p class="error">Unknown tool: ${esc(id)}</p>`;h.setStatus(`Unknown tool: ${id}`);return()=>{}}
 seq++;root.dataset.toolId=id;
 const cleanup=m(root,h,`cat-i-${seq}`);
 h.setStatus('Ready — runs entirely on this device. Nothing is uploaded.','ok');
 return cleanup||(()=>{root.innerHTML=''});
}
