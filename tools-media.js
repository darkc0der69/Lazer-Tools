// Shared media engine for Categories H (video) + I (audio), vorhand.co.uk.
// Zero external requests. Pure functions are Node-testable; browser functions
// use Canvas captureStream + MediaRecorder + WebAudio and label the actual
// output format the browser produced. No format is ever faked by renaming.
export const escM=(v)=>String(v??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
export const clampM=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
export function formatBytes(b){if(!Number.isFinite(b))return'—';const u=['B','KB','MB','GB'];let i=0;while(Math.abs(b)>=1024&&i<3){b/=1024;i++}return`${b.toFixed(i?2:0)} ${u[i]}`}
export function formatTime(s){if(!Number.isFinite(s)||s<0)return'0:00.0';const m=Math.floor(s/60),sec=s-m*60;return`${m}:${sec.toFixed(1).padStart(4,'0')}`}
export function parseTimecode(v){const s=String(v??'').trim();if(!s)return NaN;if(/^\d+(\.\d+)?$/.test(s))return Number(s);const p=s.split(':').map(Number);if(p.some(x=>!Number.isFinite(x)))return NaN;return p.reduce((a,x)=>a*60+x,0)}
export function clampRange(start,end,duration){let a=clampM(Number(start)||0,0,Math.max(0,duration||0));let b=clampM(Number(end)||duration||0,0,Math.max(0,duration||0));if(b<=a)b=Math.min(duration||a+0.1,a+0.1);return{start:a,end:b,duration:b-a}}
export function estimateBytes(durationSec,videoKbps,audioKbps=128){return Math.max(0,durationSec)*(videoKbps+audioKbps)*1000/8}
export function bitrateForTarget(targetMB,durationSec,audioKbps=128){if(!(durationSec>0))return 0;return Math.max(50,Math.floor(targetMB*1024*1024*8/durationSec/1000-audioKbps))}
export function evenDim(v){return Math.max(2,Math.round(v/2)*2)}
export function fitDimensions(srcW,srcH,maxW,maxH){const s=Math.min(1,maxW/srcW,maxH/srcH);return{width:evenDim(srcW*s),height:evenDim(srcH*s)}}
export function aspectDimensions(aspect,base=720){const[a,b]=aspect.split(':').map(Number);if(a>=b)return{width:evenDim(base*a/b>1280?1280:base*a/b),height:evenDim(base)};return{width:evenDim(base),height:evenDim(base*b/a>1280?1280:base*b/a)}}

/* ---- honest format detection ---- */
export const VIDEO_MIME_CANDIDATES=[
 {mime:'video/mp4;codecs="avc1.42E01E,mp4a.40.2"',ext:'mp4',label:'MP4 (H.264/AAC)'},
 {mime:'video/mp4',ext:'mp4',label:'MP4'},
 {mime:'video/webm;codecs=vp9,opus',ext:'webm',label:'WebM (VP9/Opus)'},
 {mime:'video/webm;codecs=vp8,opus',ext:'webm',label:'WebM (VP8/Opus)'},
 {mime:'video/webm',ext:'webm',label:'WebM'}];
export const AUDIO_MIME_CANDIDATES=[
 {mime:'audio/mp4;codecs="mp4a.40.2"',ext:'m4a',label:'M4A (AAC)'},
 {mime:'audio/ogg;codecs=opus',ext:'ogg',label:'OGG (Opus)'},
 {mime:'audio/webm;codecs=opus',ext:'webm',label:'WebM audio (Opus)'},
 {mime:'audio/webm',ext:'webm',label:'WebM audio'}];
export function pickMime(candidates,isSupported){for(const c of candidates){try{if(isSupported(c.mime))return c}catch{}}return null}
export function supportedVideoMime(prefer='auto'){if(typeof MediaRecorder==='undefined')return null;let list=VIDEO_MIME_CANDIDATES;if(prefer==='mp4')list=list.filter(c=>c.ext==='mp4');if(prefer==='webm')list=list.filter(c=>c.ext==='webm');return pickMime(list,m=>MediaRecorder.isTypeSupported(m))}
export function supportedAudioMime(){if(typeof MediaRecorder==='undefined')return null;return pickMime(AUDIO_MIME_CANDIDATES,m=>MediaRecorder.isTypeSupported(m))}
export function formatSupportNote(){const v=supportedVideoMime(),a=supportedAudioMime();return`This browser records video as ${v?v.label:'(MediaRecorder unsupported)'} and compressed audio as ${a?a.label:'WAV only'}. Input playback depends on codecs your browser can decode (MP4/WebM usually; MKV/AVI/MOV only if the codecs inside are supported). Exports are real-time capture, so processing takes about the clip length.`}

/* ---- WAV encoder (16-bit PCM) ---- */
export function encodeWav(channels,sampleRate){
 const nCh=channels.length,len=channels[0]?.length||0,bytes=44+len*nCh*2,buf=new ArrayBuffer(bytes),v=new DataView(buf);
 const wstr=(o,s)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i))};
 wstr(0,'RIFF');v.setUint32(4,bytes-8,true);wstr(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);
 v.setUint16(22,nCh,true);v.setUint32(24,sampleRate,true);v.setUint32(28,sampleRate*nCh*2,true);v.setUint16(32,nCh*2,true);v.setUint16(34,16,true);
 wstr(36,'data');v.setUint32(40,len*nCh*2,true);let o=44;
 for(let i=0;i<len;i++)for(let c=0;c<nCh;c++){const s=clampM(channels[c][i]||0,-1,1);v.setInt16(o,s<0?s*32768:s*32767,true);o+=2}
 return new Uint8Array(buf);
}
export function parseWavHeader(bytes){const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);const tag=o=>String.fromCharCode(...bytes.slice(o,o+4));
 if(tag(0)!=='RIFF'||tag(8)!=='WAVE')throw new Error('Not a WAV file');return{channels:v.getUint16(22,true),sampleRate:v.getUint32(24,true),bitsPerSample:v.getUint16(34,true),dataBytes:v.getUint32(40,true)}}

/* ---- store-only ZIP writer ---- */
const CRC_TABLE=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
export function crc32(bytes){let c=0xFFFFFFFF;for(const b of bytes)c=CRC_TABLE[(c^b)&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0}
export function zipStore(files){ // [{name,data:Uint8Array}]
 const enc=new TextEncoder();let offset=0;const chunks=[],central=[];
 for(const f of files){const name=enc.encode(f.name),crc=crc32(f.data),h=new DataView(new ArrayBuffer(30));
  h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(8,0x0800,true);h.setUint32(14,crc,true);
  h.setUint32(18,f.data.length,true);h.setUint32(22,f.data.length,true);h.setUint16(26,name.length,true);
  chunks.push(new Uint8Array(h.buffer),name,f.data);
  const c=new DataView(new ArrayBuffer(46));c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);
  c.setUint16(10,0x0800,true);c.setUint32(16,crc,true);c.setUint32(20,f.data.length,true);c.setUint32(24,f.data.length,true);
  c.setUint16(28,name.length,true);c.setUint32(42,offset,true);central.push(new Uint8Array(c.buffer),name);
  offset+=30+name.length+f.data.length;}
 const centralSize=central.reduce((a,c)=>a+c.length,0),end=new DataView(new ArrayBuffer(22));
 end.setUint32(0,0x06054b50,true);end.setUint16(8,files.length,true);end.setUint16(10,files.length,true);
 end.setUint32(12,centralSize,true);end.setUint32(16,offset,true);
 const all=[...chunks,...central,new Uint8Array(end.buffer)],out=new Uint8Array(all.reduce((a,c)=>a+c.length,0));let o=0;
 for(const c of all){out.set(c,o);o+=c.length}return out;
}

/* ---- GIF89a encoder (uniform 256 palette + LZW) & decoder ---- */
function gifLzw(indices,minCode){
 const out=[];let clear=1<<minCode,eoi=clear+1,codeSize=minCode+1,next=eoi+1;
 let dict=new Map();const reset=()=>{dict=new Map();for(let i=0;i<clear;i++)dict.set(String(i),i);next=eoi+1;codeSize=minCode+1};
 let bitBuf=0,bitCnt=0;const emit=(code)=>{bitBuf|=code<<bitCnt;bitCnt+=codeSize;while(bitCnt>=8){out.push(bitBuf&255);bitBuf>>=8;bitCnt-=8}};
 reset();emit(clear);let prefix=[indices[0]];
 for(let i=1;i<indices.length;i++){const k=indices[i],joined=[...prefix,k],key=joined.join(',');
  if(dict.has(key)){prefix=joined;continue}
  emit(dict.get(prefix.join(',')));
  if(next<4096){dict.set(key,next++);if(next-1>=(1<<codeSize)&&codeSize<12)codeSize++;}
  else{emit(clear);reset();}
  prefix=[k];}
 emit(dict.get(prefix.join(',')));emit(eoi);if(bitCnt>0)out.push(bitBuf&255);
 return out;
}
export function encodeGif(frames,width,height,{delayCs=10,loop=0}={}){ // frames: Uint8ClampedArray RGBA
 const out=[];const push=(...b)=>out.push(...b);const str=s=>{for(const c of s)push(c.charCodeAt(0))};
 str('GIF89a');push(width&255,width>>8,height&255,height>>8,0xF7,0,0);
 for(let i=0;i<256;i++){push(((i>>5)&7)*36,((i>>2)&7)*36,(i&3)*85)} // 3-3-2 palette
 push(0x21,0xFF,11);str('NETSCAPE2.0');push(3,1,loop&255,loop>>8,0);
 for(const frame of frames){
  push(0x21,0xF9,4,0,delayCs&255,delayCs>>8,0,0);
  push(0x2C,0,0,0,0,width&255,width>>8,height&255,height>>8,0);
  const idx=new Uint8Array(width*height);
  for(let i=0;i<width*height;i++){idx[i]=((frame[i*4]>>5)<<5)|((frame[i*4+1]>>5)<<2)|(frame[i*4+2]>>6)}
  push(8);const data=gifLzw(idx,8);
  for(let i=0;i<data.length;i+=255){const chunk=data.slice(i,i+255);push(chunk.length,...chunk)}push(0);
 }
 push(0x3B);return new Uint8Array(out);
}
function gifLzwDecode(data,minCode,expected){
 const clear=1<<minCode,eoi=clear+1;let codeSize=minCode+1,next=eoi+1,dict=[];
 const reset=()=>{dict=[];for(let i=0;i<clear;i++)dict[i]=[i];dict[clear]=null;dict[eoi]=null;next=eoi+1;codeSize=minCode+1};
 reset();let bitPos=0;const read=()=>{let val=0;for(let i=0;i<codeSize;i++){const byte=data[bitPos>>3];if(byte===undefined)return eoi;val|=((byte>>(bitPos&7))&1)<<i;bitPos++}return val};
 const out=[];let prev=null;
 while(out.length<expected){const code=read();if(code===eoi)break;if(code===clear){reset();prev=null;continue}
  let entry;if(dict[code])entry=dict[code];else if(prev)entry=[...prev,prev[0]];else break;
  out.push(...entry);if(prev){dict[next++]=[...prev,entry[0]];if(next-1>=(1<<codeSize)&&codeSize<12)codeSize++}prev=entry;}
 return Uint8Array.from(out.slice(0,expected));
}
export function decodeGif(bytes){
 if(String.fromCharCode(...bytes.slice(0,6)).slice(0,3)!=='GIF')throw new Error('Not a GIF file');
 const width=bytes[6]|bytes[7]<<8,height=bytes[8]|bytes[9]<<8,packed=bytes[10];
 let pos=13;let gct=null;
 if(packed&0x80){const n=3*(1<<((packed&7)+1));gct=bytes.slice(pos,pos+n);pos+=n}
 const frames=[];let delayCs=10,disposal=0,transIndex=-1;
 const canvas=new Uint8ClampedArray(width*height*4);
 while(pos<bytes.length){const b=bytes[pos++];
  if(b===0x3B)break;
  if(b===0x21){const label=bytes[pos++];
   if(label===0xF9){const sz=bytes[pos++];disposal=(bytes[pos]>>2)&7;delayCs=bytes[pos+1]|bytes[pos+2]<<8;transIndex=bytes[pos]&1?bytes[pos+3]:-1;pos+=sz;pos++;}
   else{let sz;while((sz=bytes[pos++])>0)pos+=sz}}
  else if(b===0x2C){const x=bytes[pos]|bytes[pos+1]<<8,y=bytes[pos+2]|bytes[pos+3]<<8,w=bytes[pos+4]|bytes[pos+5]<<8,h=bytes[pos+6]|bytes[pos+7]<<8,ip=bytes[pos+8];pos+=9;
   let ct=gct;if(ip&0x80){const n=3*(1<<((ip&7)+1));ct=bytes.slice(pos,pos+n);pos+=n}
   const minCode=bytes[pos++];const chunks=[];let sz;while((sz=bytes[pos++])>0){chunks.push(...bytes.slice(pos,pos+sz));pos+=sz}
   const idx=gifLzwDecode(Uint8Array.from(chunks),minCode,w*h);
   const before=disposal===3?new Uint8ClampedArray(canvas):null;
   for(let row=0;row<h;row++){const srcRow=ip&0x40?(row< h/2?row*2:(row-h/2)*2+1):row; // approx interlace
    for(let col=0;col<w;col++){const ci=idx[srcRow*w+col];if(ci===transIndex)continue;const o=((y+row)*width+x+col)*4;
     canvas[o]=ct[ci*3];canvas[o+1]=ct[ci*3+1];canvas[o+2]=ct[ci*3+2];canvas[o+3]=255}}
   frames.push({rgba:new Uint8ClampedArray(canvas),delayCs:delayCs||10});
   if(disposal===2){for(let row=0;row<h;row++)for(let col=0;col<w;col++){const o=((y+row)*width+x+col)*4;canvas[o+3]=0}}
   else if(disposal===3&&before)canvas.set(before);
   delayCs=10;transIndex=-1;disposal=0;
  } else break;
 }
 if(!frames.length)throw new Error('No GIF frames found');
 return{width,height,frames,duration:frames.reduce((a,f)=>a+f.delayCs,0)/100};
}

/* ---- subtitles ---- */
export function parseSubtitles(text){
 const cues=[];const blocks=String(text).replace(/\r/g,'').split(/\n\n+/);
 for(const block of blocks){const lines=block.split('\n').filter(l=>l.trim()&&!/^WEBVTT/.test(l)&&!/^\d+$/.test(l.trim()));
  const ti=lines.findIndex(l=>l.includes('-->'));if(ti<0)continue;
  const[a,b]=lines[ti].split('-->').map(s=>s.trim().split(' ')[0]);
  const toSec=t=>{const p=t.replace(',','.').split(':').map(Number);return p.reduce((x,y)=>x*60+y,0)};
  cues.push({start:toSec(a),end:toSec(b),text:lines.slice(ti+1).join('\n').replace(/<[^>]+>/g,'')});}
 return cues.sort((a,b)=>a.start-b.start);
}
export const cueAt=(cues,t)=>cues.find(c=>t>=c.start&&t<=c.end)?.text||'';

/* ---- container metadata (MP4 boxes / WebM EBML sniff) ---- */
export function parseContainer(bytes){
 const tag=o=>String.fromCharCode(...bytes.slice(o,o+4));
 if(bytes.length>12&&tag(4)==='ftyp'){const brand=tag(8);let width=0,height=0,duration=0,timescale=0,codecs=[];
  const scan=(start,end,depth)=>{let p=start;while(p+8<=end&&depth<6){const size=new DataView(bytes.buffer,bytes.byteOffset+p,4).getUint32(0);const type=tag(p+4);
   if(size<8||p+size>bytes.length+8)break;
   if(['moov','trak','mdia','minf','stbl'].includes(type))scan(p+8,p+size,depth+1);
   else if(type==='tkhd'&&size>=16){const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);width=v.getUint32(p+size-8)/65536;height=v.getUint32(p+size-4)/65536}
   else if(type==='mvhd'){const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);const ver=bytes[p+8];timescale=v.getUint32(p+(ver?20:12));duration=v.getUint32(p+(ver?24:16))/(timescale||1)}
   else if(['avc1','hvc1','mp4v','mp4a','Opus','vp09','av01'].includes(type))codecs.push(type);
   p+=size}};
  scan(0,bytes.length,0);
  return{container:brand.startsWith('qt')?'MOV (QuickTime)':'MP4',brand,width,height,duration,codecs:[...new Set(codecs)]};
 }
 if(bytes[0]===0x1A&&bytes[1]===0x45&&bytes[2]===0xDF&&bytes[3]===0xA3){
  const text=new TextDecoder('latin1').decode(bytes.slice(0,Math.min(bytes.length,200000)));
  const codecs=['V_VP8','V_VP9','V_AV1','A_OPUS','A_VORBIS','A_AAC'].filter(c=>text.includes(c));
  return{container:text.includes('matroska')?'MKV (Matroska)':'WebM',brand:'ebml',width:0,height:0,duration:0,codecs};
 }
 if(tag(0)==='RIFF')return{container:'AVI/WAV (RIFF)',brand:tag(8),width:0,height:0,duration:0,codecs:[]};
 if(String.fromCharCode(...bytes.slice(0,3))==='ID3'||(bytes[0]===0xFF&&(bytes[1]&0xE0)===0xE0))return{container:'MP3',brand:'',width:0,height:0,duration:0,codecs:['mp3']};
 return{container:'Unknown',brand:'',width:0,height:0,duration:0,codecs:[]};
}

/* ---- audio pure ops (channel arrays) ---- */
export const peakOf=(ch)=>{let p=0;for(const c of ch)for(const s of c)p=Math.max(p,Math.abs(s));return p};
export const rmsOf=(ch)=>{let sum=0,n=0;for(const c of ch)for(const s of c){sum+=s*s;n++}return n?Math.sqrt(sum/n):0};
export const dbToGain=(db)=>10**(db/20), gainToDb=(g)=>20*Math.log10(g||1e-12);
export function applyGain(ch,gain){return ch.map(c=>Float32Array.from(c,s=>clampM(s*gain,-1,1)))}
export function normalizeChannels(ch,targetDb=-1){const peak=peakOf(ch);if(!peak)return{channels:ch,gain:1,peakBefore:0};const gain=dbToGain(targetDb)/peak;return{channels:applyGain(ch,gain),gain,peakBefore:peak}}
export function trimChannels(ch,startSample,endSample){return ch.map(c=>c.slice(startSample,endSample))}
export function reverseChannels(ch){return ch.map(c=>Float32Array.from(c).reverse())}
export function mergeChannels(list,{gapSamples=0,crossfadeSamples=0}={}){
 const nCh=Math.max(...list.map(c=>c.length));
 let total=list.reduce((a,c)=>a+(c[0]?.length||0),0)+gapSamples*Math.max(0,list.length-1)-crossfadeSamples*Math.max(0,list.length-1);
 const out=Array.from({length:nCh},()=>new Float32Array(Math.max(0,total)));let pos=0;
 list.forEach((clip,ci)=>{const len=clip[0]?.length||0;
  for(let c=0;c<nCh;c++){const src=clip[Math.min(c,clip.length-1)];
   for(let i=0;i<len;i++){let s=src[i]||0;
    if(ci>0&&crossfadeSamples&&i<crossfadeSamples)s*=i/crossfadeSamples;
    out[c][pos+i]=clampM((out[c][pos+i]||0)+s,-1,1)}}
  pos+=len-crossfadeSamples+gapSamples;});
 return out;
}
export function mixChannels(a,b,{gainA=1,gainB=1,offsetSamples=0,duck=false}={}){
 const nCh=Math.max(a.length,b.length),len=Math.max(a[0]?.length||0,offsetSamples+(b[0]?.length||0));
 const out=Array.from({length:nCh},()=>new Float32Array(len));
 for(let c=0;c<nCh;c++){const ca=a[Math.min(c,a.length-1)],cb=b[Math.min(c,b.length-1)];
  for(let i=0;i<len;i++){const sa=(ca[i]||0)*gainA;let sb=i>=offsetSamples?(cb[i-offsetSamples]||0)*gainB:0;
   if(duck&&Math.abs(sa)>0.08)sb*=0.35;out[c][i]=clampM(sa+sb,-1,1)}}
 return out;
}
export function fadeChannels(ch,{fadeInSamples=0,fadeOutSamples=0,curve='linear'}={}){
 const f=(x)=>curve==='exponential'?x*x:curve==='sine'?Math.sin(x*Math.PI/2):x;
 return ch.map(c=>{const out=Float32Array.from(c),len=c.length;
  for(let i=0;i<Math.min(fadeInSamples,len);i++)out[i]*=f(i/Math.max(1,fadeInSamples));
  for(let i=0;i<Math.min(fadeOutSamples,len);i++)out[len-1-i]*=f(i/Math.max(1,fadeOutSamples));
  return out});
}
export function resampleChannels(ch,ratio){ // ratio>1 = faster/shorter/higher pitch
 return ch.map(c=>{const len=Math.max(1,Math.floor(c.length/ratio)),out=new Float32Array(len);
  for(let i=0;i<len;i++){const p=i*ratio,i0=Math.floor(p),frac=p-i0;out[i]=(c[i0]||0)*(1-frac)+(c[i0+1]||0)*frac}return out});
}
export function pitchShiftChannels(ch,semitones){ // resample then WSOLA-ish overlap-add restore length (simple, labelled)
 const ratio=2**(semitones/12),shifted=resampleChannels(ch,ratio),target=ch[0].length;
 return shifted.map(c=>{const out=new Float32Array(target),win=1024,hopIn=Math.round(win/ratio),hopOut=win;
  // overlap-add grains from shifted signal stretched back to original length
  let inPos=0,outPos=0;const norm=new Float32Array(target);
  while(outPos<target){for(let i=0;i<win&&outPos+i<target;i++){const w=0.5-0.5*Math.cos(2*Math.PI*i/win);out[outPos+i]+=(c[inPos+i]||0)*w;norm[outPos+i]+=w}
   inPos+=hopIn;outPos+=hopOut;if(inPos>=c.length)break}
  for(let i=0;i<target;i++)if(norm[i]>0.01)out[i]=clampM(out[i]/norm[i],-1,1);
  return out});
}
export function findSilence(ch,sampleRate,{thresholdDb=-45,minSilenceSec=0.4}={}){
 const thresh=dbToGain(thresholdDb),len=ch[0]?.length||0,ranges=[];let start=-1;
 for(let i=0;i<len;i++){const loud=ch.some(c=>Math.abs(c[i]||0)>thresh);
  if(!loud&&start<0)start=i;if((loud||i===len-1)&&start>=0){const end=loud?i:len;if((end-start)/sampleRate>=minSilenceSec)ranges.push({start:start/sampleRate,end:end/sampleRate});start=-1}}
 return ranges;
}
export function removeSilence(ch,sampleRate,opts={}){
 const pad=Math.round((opts.paddingSec??0.05)*sampleRate),ranges=findSilence(ch,sampleRate,opts),len=ch[0]?.length||0;
 const keep=[];let pos=0;
 for(const r of ranges){let s=Math.round(r.start*sampleRate),e=Math.round(r.end*sampleRate);
  if(opts.mode==='ends'&&pos!==0&&e<len)continue;
  const keepEnd=Math.min(len,s+pad);if(keepEnd>pos)keep.push([pos,keepEnd]);pos=Math.max(pos,e-pad);}
 if(pos<len)keep.push([pos,len]);
 if(!keep.length)keep.push([0,len]);
 const total=keep.reduce((a,[s,e])=>a+e-s,0);
 const out=ch.map(()=>new Float32Array(total));let o=0;
 for(const[s,e]of keep){ch.forEach((c,ci)=>out[ci].set(c.slice(s,e),o));o+=e-s}
 return{channels:out,ranges,removedSec:(len-total)/sampleRate};
}
export function waveformPeaks(ch,buckets=400){const len=ch[0]?.length||0,out=[];
 for(let b=0;b<buckets;b++){const s=Math.floor(b*len/buckets),e=Math.max(s+1,Math.floor((b+1)*len/buckets));let mn=1,mx=-1;
  for(const c of ch)for(let i=s;i<e&&i<len;i++){mn=Math.min(mn,c[i]);mx=Math.max(mx,c[i])}out.push({min:mn===1?0:mn,max:mx===-1?0:mx})}
 return out;
}
/* FFT radix-2 */
export function fftMagnitudes(samples){
 let n=1;while(n<samples.length)n*=2;const re=new Float64Array(n),im=new Float64Array(n);
 for(let i=0;i<samples.length;i++){const w=0.5-0.5*Math.cos(2*Math.PI*i/Math.max(1,samples.length-1));re[i]=samples[i]*w}
 for(let i=1,j=0;i<n;i++){let bit=n>>1;for(;j&bit;bit>>=1)j^=bit;j^=bit;if(i<j){[re[i],re[j]]=[re[j],re[i]];[im[i],im[j]]=[im[j],im[i]]}}
 for(let len=2;len<=n;len*=2){const ang=-2*Math.PI/len;
  for(let i=0;i<n;i+=len)for(let k=0;k<len/2;k++){const wr=Math.cos(ang*k),wi=Math.sin(ang*k),a=i+k,b=i+k+len/2;
   const tr=re[b]*wr-im[b]*wi,ti=re[b]*wi+im[b]*wr;re[b]=re[a]-tr;im[b]=im[a]-ti;re[a]+=tr;im[a]+=ti}}
 return Float64Array.from({length:n/2},(_,i)=>Math.hypot(re[i],im[i]));
}
export function spectrogramData(ch,{fftSize=1024,hop=512}={}){const mono=ch[0]||new Float32Array(0),cols=[];
 for(let s=0;s+fftSize<=mono.length;s+=hop)cols.push(fftMagnitudes(mono.slice(s,s+fftSize)));
 return cols;
}
/* DTMF + BPM */
export const DTMF={1:[697,1209],2:[697,1336],3:[697,1477],A:[697,1633],4:[770,1209],5:[770,1336],6:[770,1477],B:[770,1633],7:[852,1209],8:[852,1336],9:[852,1477],C:[852,1633],'*':[941,1209],0:[941,1336],'#':[941,1477],D:[941,1633]};
export function synthTones(events,sampleRate=44100){ // [{freqs:[],start,dur,gain}]
 const total=Math.ceil(Math.max(0,...events.map(e=>e.start+e.dur))*sampleRate),out=new Float32Array(total);
 for(const e of events){const s=Math.round(e.start*sampleRate),len=Math.round(e.dur*sampleRate);
  for(let i=0;i<len&&s+i<total;i++){const env=Math.min(1,i/200,(len-i)/200);let v=0;
   for(const f of e.freqs)v+=Math.sin(2*Math.PI*f*i/sampleRate);
   out[s+i]+=v/Math.max(1,e.freqs.length)*(e.gain??0.5)*Math.max(0,env)}}
 return[out];
}
export function bpmFromTaps(tapsMs){if(tapsMs.length<2)return null;const iv=[];for(let i=1;i<tapsMs.length;i++)iv.push(tapsMs[i]-tapsMs[i-1]);
 const recent=iv.slice(-8),avg=recent.reduce((a,b)=>a+b,0)/recent.length;return{bpm:60000/avg,msPerBeat:avg,intervals:iv}}
export function delayTable(bpm){const beat=60000/bpm;return[['1/1',beat*4],['1/2',beat*2],['1/4',beat],['1/4 dotted',beat*1.5],['1/4 triplet',beat*2/3],['1/8',beat/2],['1/8 dotted',beat*0.75],['1/8 triplet',beat/3],['1/16',beat/4]].map(([name,ms])=>({name,ms}))}
export const NOTE_FREQ={C:261.63,'C#':277.18,D:293.66,'D#':311.13,E:329.63,F:349.23,'F#':369.99,G:392,'G#':415.3,A:440,'A#':466.16,B:493.88};

/* ---- ID3v2 parse/write ---- */
const ID3_TEXT={TIT2:'title',TPE1:'artist',TALB:'album',TYER:'year',TDRC:'year',TCON:'genre',TRCK:'track',TCOM:'composer',TPE2:'albumArtist'};
export function parseId3(bytes){
 const out={tags:{},frames:[],audioStart:0,version:null,cover:null};
 if(bytes.length<10||String.fromCharCode(...bytes.slice(0,3))!=='ID3')return out;
 const major=bytes[3];out.version=`2.${major}.${bytes[4]}`;
 const size=((bytes[6]&127)<<21)|((bytes[7]&127)<<14)|((bytes[8]&127)<<7)|(bytes[9]&127);
 out.audioStart=10+size;let pos=10;const end=Math.min(bytes.length,out.audioStart);
 while(pos+10<=end){const id=String.fromCharCode(...bytes.slice(pos,pos+4));if(!/^[A-Z0-9]{4}$/.test(id))break;
  const fsize=major===4?(((bytes[pos+4]&127)<<21)|((bytes[pos+5]&127)<<14)|((bytes[pos+6]&127)<<7)|(bytes[pos+7]&127))
    :new DataView(bytes.buffer,bytes.byteOffset+pos+4,4).getUint32(0);
  const data=bytes.slice(pos+10,pos+10+fsize);out.frames.push({id,size:fsize});
  if(ID3_TEXT[id]&&data.length){const enc=data[0];let text;
   if(enc===1||enc===2)text=new TextDecoder('utf-16').decode(data.slice(1));
   else text=new TextDecoder(enc===3?'utf-8':'iso-8859-1').decode(data.slice(1));
   out.tags[ID3_TEXT[id]]=text.replace(/\0+$/g,'').trim();}
  if(id==='APIC'&&data.length>4){let p=1;while(p<data.length&&data[p]!==0)p++;const mime=new TextDecoder().decode(data.slice(1,p));p+=2;
   if(data[0]===1||data[0]===2){while(p+1<data.length&&!(data[p]===0&&data[p+1]===0))p+=2;p+=2}else{while(p<data.length&&data[p]!==0)p++;p++}
   out.cover={mime,data:data.slice(p)};}
  pos+=10+fsize;}
 return out;
}
export function writeId3(bytes,tags,cover){
 const existing=parseId3(bytes),audio=bytes.slice(existing.audioStart);
 const enc=new TextEncoder(),frames=[];
 const frame=(id,data)=>{const h=new Uint8Array(10);h.set(enc.encode(id));new DataView(h.buffer).setUint32(4,data.length);frames.push(h,data)};
 const rev={title:'TIT2',artist:'TPE1',album:'TALB',year:'TYER',genre:'TCON',track:'TRCK',composer:'TCOM',albumArtist:'TPE2'};
 for(const[key,id]of Object.entries(rev)){const val=tags[key];if(val)frame(id,new Uint8Array([3,...enc.encode(String(val))]))}
 const cov=cover||existing.cover;
 if(cov?.data?.length){const mime=enc.encode(cov.mime||'image/jpeg');frame('APIC',new Uint8Array([3,...mime,0,3,0,...cov.data]))}
 const bodyLen=frames.reduce((a,f)=>a+f.length,0),head=new Uint8Array(10);
 head.set(enc.encode('ID3'));head[3]=3;head[6]=(bodyLen>>21)&127;head[7]=(bodyLen>>14)&127;head[8]=(bodyLen>>7)&127;head[9]=bodyLen&127;
 const out=new Uint8Array(10+bodyLen+audio.length);out.set(head);let o=10;
 for(const f of frames){out.set(f,o);o+=f.length}out.set(audio,o);return out;
}

/* ================= browser engine ================= */
export const blobUrl=(blob)=>URL.createObjectURL(blob);
export function downloadBlob(helpers,name,blob){
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;
  document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);
  helpers?.setStatus?.(`Downloaded ${name} (${formatBytes(blob.size)}).`,'ok');
}
export function loadVideoFile(file){
  return new Promise((resolve,reject)=>{
    const url=URL.createObjectURL(file),video=document.createElement('video');
    video.muted=true;video.playsInline=true;video.preload='auto';video.src=url;
    const fail=()=>{URL.revokeObjectURL(url);reject(new Error(`This browser cannot play/decode "${file.name}". Its container/codec is not supported here (MKV/AVI/MOV depend on the codecs inside). Try MP4 (H.264) or WebM.`))};
    video.addEventListener('loadedmetadata',()=>resolve({video,url,width:video.videoWidth,height:video.videoHeight,duration:video.duration}),{once:true});
    video.addEventListener('error',fail,{once:true});
    setTimeout(()=>{if(!video.videoWidth)fail()},15000);
  });
}
export function seekVideo(video,t){return new Promise(res=>{const done=()=>{video.removeEventListener('seeked',done);res()};
  video.addEventListener('seeked',done);video.currentTime=clampM(t,0,Math.max(0,(video.duration||t)-0.01));
  setTimeout(done,1200);})}
let sharedCtx=null;
export const audioCtx=()=>{sharedCtx??=new (window.AudioContext||window.webkitAudioContext)();return sharedCtx};
export async function decodeAudioFile(file){
  const buf=await file.arrayBuffer();
  try{const audio=await audioCtx().decodeAudioData(buf.slice(0));
    return{channels:Array.from({length:audio.numberOfChannels},(_,i)=>audio.getChannelData(i).slice()),sampleRate:audio.sampleRate,duration:audio.duration,audioBuffer:audio};}
  catch{throw new Error(`This browser could not decode audio from "${file.name}". Supported decoding varies (MP3/WAV/OGG/M4A/FLAC and audio inside MP4/WebM usually work; MKV/AVI often do not).`)}
}
export function bufferFromChannels(channels,sampleRate){
  const ctx=audioCtx(),buf=ctx.createBuffer(channels.length,channels[0]?.length||1,sampleRate);
  channels.forEach((c,i)=>buf.copyToChannel(c,i));return buf;
}
export async function encodeCompressedAudio(channels,sampleRate,{bitrateKbps=128,onProgress,isCancelled}={}){
  const pick=supportedAudioMime();if(!pick)throw new Error('MediaRecorder compressed audio is not supported in this browser — use WAV export.');
  const ctx=audioCtx();await ctx.resume();
  const dest=ctx.createMediaStreamDestination(),src=ctx.createBufferSource();
  src.buffer=bufferFromChannels(channels,sampleRate);src.connect(dest);
  const rec=new MediaRecorder(dest.stream,{mimeType:pick.mime,audioBitsPerSecond:bitrateKbps*1000});
  const chunks=[];rec.addEventListener('dataavailable',e=>e.data.size&&chunks.push(e.data));
  const done=new Promise(res=>rec.addEventListener('stop',res,{once:true}));
  const started=performance.now(),dur=(channels[0]?.length||0)/sampleRate;
  rec.start(250);src.start();
  const tick=setInterval(()=>{onProgress?.(clampM((performance.now()-started)/1000/Math.max(dur,0.1),0,1));
    if(isCancelled?.()){try{src.stop()}catch{}rec.stop()}},200);
  src.addEventListener('ended',()=>{if(rec.state!=='inactive')rec.stop()});
  await done;clearInterval(tick);
  if(isCancelled?.())throw new Error('Cancelled.');
  return{blob:new Blob(chunks,{type:pick.mime}),ext:pick.ext,label:pick.label};
}
export async function exportAudio(channels,sampleRate,format,opts={}){
  if(format==='wav')return{blob:new Blob([encodeWav(channels,sampleRate)],{type:'audio/wav'}),ext:'wav',label:'WAV (16-bit PCM)'};
  return encodeCompressedAudio(channels,sampleRate,opts);
}

/* Video export: segments [{file,start,end,speed,loop}] drawn via draw(ctx,w,h,video,t,segIndex).
   audio: {mode:'original'|'none'|'replace'|'buffer', bufferChannels, sampleRate, gain, originalGain} */
export async function exportVideo({segments,width,height,fps=30,videoKbps=4000,audioKbps=128,prefer='auto',draw,audio={mode:'original'},onProgress,isCancelled,reverse=false}){
  const pick=supportedVideoMime(prefer);
  if(!pick)throw new Error(prefer==='mp4'?'This browser cannot record MP4 (H.264). Safari and some Chrome builds can; here the honest output is WebM — choose Auto/WebM.':'MediaRecorder is not supported in this browser, so video export is unavailable here.');
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#000';ctx.fillRect(0,0,width,height);
  const stream=canvas.captureStream(reverse?0:fps);
  let actx=null,dest=null,bufferSrc=null;
  const totalDur=segments.reduce((a,s)=>a+((s.end-s.start)/(s.speed||1))*(s.loop||1),0);
  if(audio.mode!=='none'){
    actx=audioCtx();await actx.resume();dest=actx.createMediaStreamDestination();
    dest.stream.getAudioTracks().forEach(t=>stream.addTrack(t));
    if(audio.mode==='replace'||audio.mode==='buffer'){
      bufferSrc=actx.createBufferSource();bufferSrc.buffer=bufferFromChannels(audio.bufferChannels,audio.sampleRate);
      const g=actx.createGain();g.gain.value=audio.gain??1;bufferSrc.connect(g);g.connect(dest);
      bufferSrc.loop=Boolean(audio.loop);
    }
  }
  const rec=new MediaRecorder(stream,{mimeType:pick.mime,videoBitsPerSecond:videoKbps*1000,audioBitsPerSecond:audioKbps*1000});
  const chunks=[];rec.addEventListener('dataavailable',e=>e.data.size&&chunks.push(e.data));
  const stopped=new Promise(res=>rec.addEventListener('stop',res,{once:true}));
  rec.start(250);bufferSrc?.start();
  const startedAt=performance.now();let elapsedBase=0;
  try{
    for(let si=0;si<segments.length;si++){
      const seg=segments[si];
      for(let loopI=0;loopI<(seg.loop||1);loopI++){
        if(isCancelled?.())throw new Error('Cancelled.');
        const {video,url}=await loadVideoFile(seg.file);
        video.muted=false;video.volume=audio.originalGain??1;video.playbackRate=seg.speed||1;
        if('preservesPitch' in video)video.preservesPitch=seg.preservesPitch!==false;
        let srcNode=null;
        if(actx&&dest&&(audio.mode==='original'||audio.mode==='mix')){
          srcNode=actx.createMediaElementSource(video);const g=actx.createGain();
          g.gain.value=audio.mode==='mix'?(audio.originalGain??0.5):1;srcNode.connect(g);g.connect(dest);
        } else video.muted=true;
        const segDur=(seg.end-seg.start)/(seg.speed||1);
        if(reverse){
          video.pause();const frames=Math.max(1,Math.floor(segDur*fps));
          const track=stream.getVideoTracks()[0];
          for(let f=0;f<=frames;f++){
            if(isCancelled?.())throw new Error('Cancelled.');
            const t=seg.end-(f/frames)*(seg.end-seg.start);
            await seekVideo(video,t);draw(ctx,width,height,video,t,si);
            track.requestFrame?.();
            onProgress?.(clampM((elapsedBase+segDur*f/frames)/Math.max(totalDur,0.1),0,1),`Reversing frame ${f}/${frames} — keep this tab in front.`);
            await new Promise(r=>setTimeout(r,1000/fps));
          }
        }else{
          await seekVideo(video,seg.start);
          await video.play().catch(()=>{throw new Error('Playback was blocked. Tap Export again and keep this tab visible.')});
          await new Promise((resolve)=>{
            const step=()=>{
              if(isCancelled?.()){video.pause();resolve();return}
              const t=video.currentTime;
              draw(ctx,width,height,video,t,si);
              const done=clampM((t-seg.start)/(seg.speed||1),0,segDur);
              onProgress?.(clampM((elapsedBase+done)/Math.max(totalDur,0.1),0,1),
                `Recording in real time — ${formatTime(done)} / ${formatTime(segDur)} this segment. Keep this tab in front; switching away can drop frames.`);
              if(t>=seg.end-0.03||video.ended){video.pause();resolve();return}
              requestAnimationFrame(step);
            };step();
          });
          if(isCancelled?.())throw new Error('Cancelled.');
        }
        elapsedBase+=segDur;
        try{srcNode?.disconnect()}catch{}
        video.removeAttribute('src');video.load();URL.revokeObjectURL(url);
      }
    }
  }finally{
    try{bufferSrc?.stop()}catch{}
    if(rec.state!=='inactive')rec.stop();
    await stopped;stream.getTracks().forEach(t=>t.stop());
  }
  if(isCancelled?.())throw new Error('Cancelled.');
  const blob=new Blob(chunks,{type:pick.mime});
  return{blob,ext:pick.ext,label:pick.label,seconds:(performance.now()-startedAt)/1000};
}
export function drawContain(ctx,w,h,video,{filter='',rotate=0,flipX=false,flipY=false,crop=null,fill='black'}={}){
  ctx.save();ctx.fillStyle=fill;ctx.fillRect(0,0,w,h);
  if(filter)ctx.filter=filter;
  const vw=crop?crop.w:video.videoWidth,vh=crop?crop.h:video.videoHeight;
  const scale=Math.min(w/vw,h/vh),dw=vw*scale,dh=vh*scale;
  ctx.translate(w/2,h/2);ctx.rotate(rotate*Math.PI/180);ctx.scale(flipX?-1:1,flipY?-1:1);
  const swapped=rotate%180!==0,tw=swapped?dh:dw,th=swapped?dw:dh;
  if(crop)ctx.drawImage(video,crop.x,crop.y,crop.w,crop.h,-tw/2,-th/2,tw,th);
  else ctx.drawImage(video,-tw/2,-th/2,tw,th);
  ctx.restore();
}
export function drawCoverBlur(ctx,w,h,video){
  ctx.save();ctx.filter='blur(24px) brightness(.6)';
  const s=Math.max(w/video.videoWidth,h/video.videoHeight);
  ctx.drawImage(video,(w-video.videoWidth*s)/2,(h-video.videoHeight*s)/2,video.videoWidth*s,video.videoHeight*s);
  ctx.restore();
}
export function drawTextOverlay(ctx,w,h,text,{pos='bottom',opacity=0.9,size=0.05,color='#ffffff'}={}){
  if(!text)return;ctx.save();ctx.globalAlpha=opacity;ctx.fillStyle=color;
  ctx.font=`700 ${Math.round(h*size)}px system-ui,sans-serif`;ctx.textAlign='center';
  ctx.shadowColor='rgba(0,0,0,.8)';ctx.shadowBlur=6;
  const y=pos==='top'?h*0.1:pos==='center'?h/2:h*0.92;
  text.split('\n').forEach((line,i)=>ctx.fillText(line,w/2,y+i*h*size*1.25));
  ctx.restore();
}
export async function captureFrame(file,t,width,height,draw){
  const{video,url}=await loadVideoFile(file);await seekVideo(video,t);
  const canvas=document.createElement('canvas');canvas.width=width||video.videoWidth;canvas.height=height||video.videoHeight;
  const ctx=canvas.getContext('2d');
  if(draw)draw(ctx,canvas.width,canvas.height,video,t);else ctx.drawImage(video,0,0,canvas.width,canvas.height);
  URL.revokeObjectURL(url);return canvas;
}
export const canvasBlob=(canvas,type='image/png',q=0.92)=>new Promise(res=>canvas.toBlob(res,type,q));

/* ---- shared UI builders ---- */
let uidSeq=0;
export const nextUid=(p)=>`${p}-${++uidSeq}`;
export const q=(root,s)=>root.querySelector(s);
export const qa=(root,s)=>[...root.querySelectorAll(s)];
export const fv=(root,k)=>q(root,`[data-field="${k}"]`)?.value??'';
export const fn=(root,k,fb=0)=>{const n=Number(fv(root,k));return Number.isFinite(n)?n:fb};
export const fc=(root,k)=>Boolean(q(root,`[data-field="${k}"]`)?.checked);
export const field=(uid,key,label,inner)=>`<div class="field"><label for="${uid}-${key}">${escM(label)}</label>${inner}</div>`;
export const numIn=(uid,key,label,value,extra='step="any"')=>field(uid,key,label,`<input id="${uid}-${key}" class="input" data-field="${key}" type="number" value="${escM(value)}" ${extra}>`);
export const textIn=(uid,key,label,value='')=>field(uid,key,label,`<input id="${uid}-${key}" class="input" data-field="${key}" type="text" value="${escM(value)}">`);
export const rangeIn=(uid,key,label,value,min,max,step=1)=>field(uid,key,`${label}`,`<input id="${uid}-${key}" class="input" data-field="${key}" type="range" value="${value}" min="${min}" max="${max}" step="${step}">`);
export const selectIn=(uid,key,label,options,value)=>field(uid,key,label,`<select id="${uid}-${key}" class="select" data-field="${key}">${options.map(([v,l])=>`<option value="${escM(v)}"${String(v)===String(value)?' selected':''}>${escM(l)}</option>`).join('')}</select>`);
export const checkIn=(key,label,checked=false)=>`<label class="check"><input type="checkbox" data-field="${key}"${checked?' checked':''}> ${escM(label)}</label>`;
export const fileIn=(uid,key,label,accept,multiple=false)=>field(uid,key,label,`<input id="${uid}-${key}" class="input" data-field="${key}" type="file" accept="${accept}"${multiple?' multiple':''}>`);
export const btn=(action,label,primary=false)=>`<button type="button" class="btn ${primary?'btn-primary':'btn-ghost'}" data-action="${action}">${escM(label)}</button>`;
export const btnRow=(b)=>`<div class="row" style="display:flex;flex-wrap:wrap;gap:.5rem;margin:.6rem 0">${b}</div>`;
export const intro=(t)=>`<p class="muted small" style="margin:0 0 .75rem">${escM(t)}</p>`;
export const honesty=()=>`<p class="muted small" style="margin:0 0 .75rem;border:1px solid var(--border,#2a3a32);border-radius:12px;padding:.6rem .8rem">${escM(formatSupportNote())} Short clips work best; very long/high-res files can run out of memory.</p>`;
export const progressHtml=()=>`<div data-progress-wrap hidden style="margin:.6rem 0"><progress data-progress max="1" value="0" style="width:100%" aria-label="Processing progress"></progress><p class="muted small" data-progress-text aria-live="polite"></p></div><div data-result style="margin:.6rem 0"></div>`;
const progressStarts=new WeakMap();
export function setProgress(root,frac,text){
  const w=q(root,'[data-progress-wrap]');if(w)w.hidden=false;
  const p=q(root,'[data-progress]');
  const clamped=Math.min(1,Math.max(0,Number(frac)||0));
  if(!progressStarts.has(root)||clamped<0.02)progressStarts.set(root,Date.now());
  const elapsed=Date.now()-progressStarts.get(root);
  if(p){p.value=clamped;p.setAttribute('aria-valuenow',String(Math.round(clamped*100)));}
  const t=q(root,'[data-progress-text]');
  if(t){
    const eta=clamped>0.02&&clamped<1?Math.round((elapsed/clamped)*(1-clamped)/1000):null;
    t.textContent=`${Math.round(clamped*100)}%${text?` · ${text}`:''} · ${Math.round(elapsed/1000)}s elapsed${eta!=null?` · about ${eta}s left`:''}`;
  }
  if(clamped>=1)progressStarts.delete(root);
}
export function showResult(root,helpers,name,blob,extra=''){
  const box=q(root,'[data-result]');const url=URL.createObjectURL(blob);
  if(box)box.innerHTML=`<p><strong>${escM(name)}</strong> · ${formatBytes(blob.size)} ${escM(extra)}</p>`
    +(blob.type.startsWith('video/')?`<video src="${url}" controls playsinline style="max-width:100%;border-radius:12px"></video>`:'')
    +(blob.type.startsWith('audio/')?`<audio src="${url}" controls style="width:100%"></audio>`:'')
    +(blob.type.startsWith('image/')?`<img src="${url}" alt="Result preview" style="max-width:100%;border-radius:12px">`:'');
  downloadBlob(helpers,name,blob);
}
export function baseName(file,fallback='media'){return(file?.name||fallback).replace(/\.[^.]+$/,'').replace(/[^\w-]+/g,'-')||fallback}
