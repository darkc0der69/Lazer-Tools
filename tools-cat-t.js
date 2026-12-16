// Category T tools (268-279) Forensics & Android Labs. Clean-room; all local, no uploads.
const esc=(v)=>String(v??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
let mountSeq=0;
const q=(r,s)=>r.querySelector(s); const qa=(r,s)=>[...r.querySelectorAll(s)];
const val=(r,k)=>q(r,`[data-field="${k}"]`)?.value??'';
const num=(r,k)=>Number(val(r,k));
function field(uid,key,label,inner,hint=''){return `<div class="field"><label for="${uid}-${key}">${esc(label)}</label>${inner}`+(hint?`<p class="field-hint">${esc(hint)}</p>`:'')+'</div>';}
const textIn=(uid,key,label,value='',extra='',hint='')=>field(uid,key,label,`<input id="${uid}-${key}" class="input" data-field="${key}" type="text" value="${esc(value)}" ${extra}>`,hint);
const numIn=(uid,key,label,value,extra='',hint='')=>field(uid,key,label,`<input id="${uid}-${key}" class="input" data-field="${key}" type="number" value="${esc(value)}" ${extra}>`,hint);
const areaIn=(uid,key,label,value='',rows=6)=>field(uid,key,label,`<textarea id="${uid}-${key}" class="textarea" data-field="${key}" rows="${rows}">${esc(value)}</textarea>`);
function selectIn(uid,key,label,options,value){const o=options.map(([v,l])=>`<option value="${esc(v)}"${String(v)===String(value)?' selected':''}>${esc(l)}</option>`).join('');return field(uid,key,label,`<select id="${uid}-${key}" class="select" data-field="${key}">${o}</select>`);}
const fileIn=(uid,key,label,accept='',multiple=false)=>field(uid,key,label,`<input id="${uid}-${key}" class="input" data-file="${key}" type="file" accept="${esc(accept)}"${multiple?' multiple':''}>`,'Read on this device only — nothing is uploaded.');
const btn=(a,l,p=false)=>`<button type="button" class="btn ${p?'btn-primary':'btn-ghost'}" data-action="${a}">${esc(l)}</button>`;
const btnRow=(b)=>`<div class="row">${b}</div>`;
const outputBox=(uid,label='Result (copy / download)',rows=10,fn='result.txt')=>field(uid,'output',label,`<textarea id="${uid}-output" class="textarea output" data-output data-filename="${esc(fn)}" rows="${rows}" readonly aria-live="polite" spellcheck="false"></textarea>`);
const previewBox=(label)=>`<div class="field"><label>${esc(label)}</label><div data-preview aria-live="polite"></div></div>`;
const intro=(t)=>`<p class="muted">${esc(t)}</p>`;
const setOutput=(r,t)=>{const o=q(r,'[data-output]');if(o)o.value=String(t??'');};
const setPreview=(r,h)=>{const b=q(r,'[data-preview]');if(b)b.innerHTML=h;};
function onInput(r,fn){qa(r,'[data-field]').forEach(el=>{el.addEventListener('input',fn);el.addEventListener('change',fn);});}
function onAction(r,a,fn){q(r,`[data-action="${a}"]`)?.addEventListener('click',fn);}
const fmt=(x,d=6)=>{if(!Number.isFinite(x))return '—';const v=Number(x.toPrecision(d));return String(v);};
function makeMount(MOUNTERS,cat){return function(id,root,helpers={}){const h={setStatus:()=>{},...(helpers||{})};if(!root||typeof root!=='object')return()=>{};const m=MOUNTERS[id];if(!m){root.innerHTML=`<p class="error">Unknown tool: ${esc(id)}</p>`;return()=>{};}mountSeq+=1;const uid=`cat-${cat}-${mountSeq}`;root.dataset.toolId=id;try{m(root,h,uid);h.setStatus('Live — runs entirely on this device. Nothing is uploaded.','ok');}catch(e){root.innerHTML=`<p class="error">This tool failed to start (${esc(e?.message||e)}).</p>`;}return()=>{root.innerHTML='';};};}
function simple(root,uid,introText,fields,run,file){
 root.innerHTML=intro(introText)+fields+outputBox(uid,'Result (copy / download)',10,file);
 const go=()=>setOutput(root,run());
 onInput(root,go);go();
}
const encText=(s)=>{try{return new TextEncoder().encode(String(s??''));}catch(e){const t=String(s??'');const b=new Uint8Array(t.length);for(let i=0;i<t.length;i++)b[i]=t.charCodeAt(i)&255;return b;}};
const decText=(b,label='utf-8')=>{try{return new TextDecoder(label,{fatal:false}).decode(b);}catch(e){return [...b].map(c=>String.fromCharCode(c)).join('');}};
export function toBytes(input){
 if(input==null)return new Uint8Array(0);
 if(input instanceof Uint8Array)return input;
 if(input instanceof ArrayBuffer)return new Uint8Array(input);
 if(ArrayBuffer.isView(input))return new Uint8Array(input.buffer,input.byteOffset,input.byteLength);
 if(Array.isArray(input))return Uint8Array.from(input.map(x=>Number(x)&255));
 return encText(input);
}
const hex2=(b)=>b.toString(16).padStart(2,'0');
const sizeFmt=(n)=>n<1024?n+' B':n<1048576?fmt(n/1024,4)+' KB':fmt(n/1048576,4)+' MB';
async function readFiles(r,key){const el=q(r,`[data-file="${key}"]`);const files=el&&el.files?[...el.files]:[];const out=[];
 for(const f of files){try{out.push({name:f.name,size:f.size,bytes:new Uint8Array(await f.arrayBuffer())});}catch(e){out.push({name:f.name,size:f.size,bytes:new Uint8Array(0),error:String(e?.message||e)});}}
 return out;}

export const CAT_T_IDS=['hex-file-viewer','file-entropy-analyser','duplicate-file-detector','text-encoding-detector','apk-inspector','android-buildprop-viewer','android-permissions-analyser','android-log-analyser','vibration-pattern-designer','screen-dpi-calculator','android-intent-uri-builder','file-structure-visualiser'];

// ---------- 268 Hex viewer ----------
export function hexDump(input,perLine=16,maxBytes=65536){
 const bytes=toBytes(input);const n=Math.min(bytes.length,maxBytes);const lines=[];
 for(let off=0;off<n;off+=perLine){
  const chunk=bytes.subarray(off,Math.min(off+perLine,n));
  const hex=[...chunk].map(hex2).join(' ').padEnd(perLine*3-1,' ');
  const ascii=[...chunk].map(b=>b>=32&&b<127?String.fromCharCode(b):'.').join('');
  lines.push(off.toString(16).padStart(8,'0')+'  '+hex+'  |'+ascii+'|');
 }
 if(bytes.length>maxBytes)lines.push('… showing first '+maxBytes+' of '+bytes.length+' bytes');
 return lines.join('\n');
}
export function searchBytes(input,needle){
 const bytes=toBytes(input);let pat;
 const s=String(needle??'').trim();
 if(/^(0x)?[0-9a-fA-F]{2}([\s:-]?[0-9a-fA-F]{2})+$/.test(s)&&/[0-9a-fA-F]/.test(s)&&s.replace(/[^0-9a-fA-F]/g,'').length%2===0&&/[\s:-]|^0x/.test(s))
  pat=Uint8Array.from(s.replace(/^0x/,'').replace(/[\s:-]/g,'').match(/../g).map(x=>parseInt(x,16)));
 else pat=encText(s);
 if(!pat.length)return[];
 const hits=[];
 outer:for(let i=0;i+pat.length<=bytes.length;i++){for(let j=0;j<pat.length;j++)if(bytes[i+j]!==pat[j])continue outer;hits.push(i);if(hits.length>=200)break;}
 return hits;
}

// ---------- 269 Entropy ----------
export function byteHistogram(input){const bytes=toBytes(input);const h=new Array(256).fill(0);for(const b of bytes)h[b]++;return h;}
export function shannonEntropy(input){
 const bytes=toBytes(input);if(!bytes.length)return 0;
 const h=byteHistogram(bytes);let e=0;
 for(const c of h){if(c){const p=c/bytes.length;e-=p*Math.log2(p);}}
 return e;
}
export function entropyReport(input){
 const bytes=toBytes(input);const entropy=shannonEntropy(bytes);const h=byteHistogram(bytes);
 const distinct=h.filter(c=>c>0).length;
 const top=h.map((count,byte)=>({byte,count})).filter(x=>x.count).sort((a,b)=>b.count-a.count).slice(0,10);
 const verdict=!bytes.length?'Empty file':entropy<1?'Very low — mostly one repeated byte (padding / sparse)':
  entropy<4?'Low — plain text or simple structured data':entropy<6.5?'Medium — mixed text/binary, code or documents':
  entropy<7.5?'High — compressed, media or packed data':'Very high — likely encrypted, compressed or random data';
 return{size:bytes.length,entropy,distinct,top,verdict};
}

// ---------- 270 Duplicates ----------
export async function hashBytes(input){
 const bytes=toBytes(input);
 try{
  if(globalThis.crypto?.subtle?.digest){
   const d=await crypto.subtle.digest('SHA-256',bytes);
   return{algo:'SHA-256',hash:[...new Uint8Array(d)].map(hex2).join('')};
  }
 }catch(e){/* fall through to sample hash */}
 // Fallback: FNV-1a over size + head/middle/tail samples (not cryptographic).
 let h1=0x811c9dc5;const mix=(b)=>{h1^=b;h1=Math.imul(h1,0x01000193)>>>0;};
 const spans=[[0,Math.min(4096,bytes.length)],[Math.max(0,(bytes.length>>1)-2048),Math.min(bytes.length,(bytes.length>>1)+2048)],[Math.max(0,bytes.length-4096),bytes.length]];
 for(const[a,b]of spans)for(let i=a;i<b;i++)mix(bytes[i]);
 return{algo:'size+sample (FNV-1a fallback)',hash:bytes.length+':'+h1.toString(16).padStart(8,'0')};
}
export function groupDuplicates(items){
 const map=new Map();
 for(const it of items||[]){const k=(it.hash||'')+'|'+(it.size??'');if(!map.has(k))map.set(k,[]);map.get(k).push(it);}
 const groups=[...map.values()].filter(g=>g.length>1);
 const wasted=groups.reduce((s,g)=>s+(g[0].size||0)*(g.length-1),0);
 return{groups,unique:(items||[]).length-groups.reduce((s,g)=>s+g.length-1,0),wasted};
}

// ---------- 271 Encoding ----------
export function isValidUtf8(input){
 const b=toBytes(input);let i=0;
 while(i<b.length){const c=b[i];
  if(c<0x80){i++;continue;}
  let need=0,min=0;
  if((c&0xe0)===0xc0){need=1;min=0x80;}else if((c&0xf0)===0xe0){need=2;min=0x800;}
  else if((c&0xf8)===0xf0){need=3;min=0x10000;}else return false;
  if(i+need>=b.length)return false;
  let cp=c&(need===1?0x1f:need===2?0x0f:0x07);
  for(let j=1;j<=need;j++){if((b[i+j]&0xc0)!==0x80)return false;cp=(cp<<6)|(b[i+j]&0x3f);}
  if(cp<min||cp>0x10ffff||(cp>=0xd800&&cp<=0xdfff))return false;
  i+=need+1;
 }
 return true;
}
export function detectEncoding(input){
 const b=toBytes(input);
 const bom=b.length>=3&&b[0]===0xef&&b[1]===0xbb&&b[2]===0xbf?'UTF-8 BOM':
  b.length>=2&&b[0]===0xff&&b[1]===0xfe?'UTF-16 LE BOM':b.length>=2&&b[0]===0xfe&&b[1]===0xff?'UTF-16 BE BOM':
  b.length>=4&&b[0]===0xff&&b[1]===0xfe&&b[2]===0&&b[3]===0?'UTF-32 LE BOM':'none';
 const utf8Valid=isValidUtf8(b);
 const zeros=b.length?[...b].filter(x=>x===0).length/b.length:0;
 const high=b.length?[...b].filter(x=>x>=0x80).length/b.length:0;
 let encoding='ASCII',confidence='high',note='All bytes are plain ASCII.';
 if(bom.startsWith('UTF-16')){encoding=bom.slice(0,8);note='Byte order mark found at the start.';}
 else if(bom.startsWith('UTF-32')){encoding='UTF-32 LE';note='Byte order mark found at the start.';}
 else if(bom==='UTF-8 BOM'){encoding='UTF-8';note='UTF-8 byte order mark found.';}
 else if(zeros>0.15){encoding='UTF-16 (likely, no BOM)';confidence='medium';note='Many zero bytes suggest UTF-16 text.';}
 else if(utf8Valid&&high>0){encoding='UTF-8';note='Valid multi-byte UTF-8 sequences found.';}
 else if(!utf8Valid){encoding='Windows-1252 / Latin-1 (likely)';confidence='medium';note='Not valid UTF-8; single-byte Western encoding is most likely.';}
 // Mojibake fix preview: bytes read as Latin-1 that are really UTF-8.
 let mojibakeFix='';
 if(utf8Valid&&high>0){const asLatin1=[...b].map(c=>String.fromCharCode(c)).join('');if(/[ÃÂâ]/.test(decText(b))||/[ÃÂ]/.test(asLatin1))mojibakeFix=decText(b);}
 return{encoding,bom,utf8Valid,confidence,note,size:b.length,mojibakeFix};
}
export function fixMojibake(text){
 // Text that was UTF-8 but decoded as Latin-1/Windows-1252, e.g. "cafÃ©" -> "café".
 const s=String(text??'');const bytes=Uint8Array.from([...s].map(ch=>ch.charCodeAt(0)&255));
 return isValidUtf8(bytes)&&[...bytes].some(b=>b>=0x80)?decText(bytes):s;
}

// ---------- 272 APK / ZIP ----------
export function parseZipEntries(input){
 const b=toBytes(input);if(b.length<22)return[];
 const dv=new DataView(b.buffer,b.byteOffset,b.byteLength);
 const u16=(o)=>dv.getUint16(o,true),u32=(o)=>dv.getUint32(o,true);
 let eocd=-1;
 for(let i=b.length-22;i>=Math.max(0,b.length-22-65536);i--){if(u32(i)===0x06054b50){eocd=i;break;}}
 const entries=[];
 if(eocd>=0){
  const count=u16(eocd+10);let off=u32(eocd+16);
  for(let n=0;n<count&&off+46<=b.length&&u32(off)===0x02014b50;n++){
   const nameLen=u16(off+28),extraLen=u16(off+30),commentLen=u16(off+32);
   const name=decText(b.subarray(off+46,off+46+nameLen));
   entries.push({name,method:u16(off+10),compressedSize:u32(off+20),size:u32(off+24),localOffset:u32(off+42),isDir:name.endsWith('/')});
   off+=46+nameLen+extraLen+commentLen;
  }
  if(entries.length)return entries;
 }
 // Fallback: scan local file headers.
 for(let i=0;i+30<=b.length;i++){
  if(u32(i)!==0x04034b50)continue;
  const nameLen=u16(i+26),extraLen=u16(i+28);
  if(i+30+nameLen>b.length)break;
  const name=decText(b.subarray(i+30,i+30+nameLen));
  entries.push({name,method:u16(i+8),compressedSize:u32(i+18),size:u32(i+22),localOffset:i,isDir:name.endsWith('/')});
  i+=29+nameLen+extraLen;
 }
 return entries;
}
export function apkReport(input){
 const entries=parseZipEntries(input);
 const names=entries.map(e=>e.name);
 const abis=[...new Set(names.filter(n=>n.startsWith('lib/')).map(n=>n.split('/')[1]).filter(Boolean))];
 return{entries,count:entries.length,
  totalSize:entries.reduce((s,e)=>s+(e.size||0),0),
  hasManifest:names.includes('AndroidManifest.xml'),
  dex:names.filter(n=>/(^|\/)classes\d*\.dex$/.test(n)),
  certs:names.filter(n=>/^META-INF\/.*\.(RSA|DSA|EC|SF)$/i.test(n)),
  nativeLibs:names.filter(n=>n.startsWith('lib/')&&n.endsWith('.so')),abis,
  resources:names.filter(n=>n.startsWith('res/')||n==='resources.arsc'),
  assets:names.filter(n=>n.startsWith('assets/'))};
}
function sampleZip(){
 // Build a tiny stored (uncompressed) ZIP in memory so the tool demos without a file.
 const files=[['AndroidManifest.xml','<manifest package="com.example.demo"/>'],['classes.dex','dex\n035\0demo'],['classes2.dex','dex\n035\0demo2'],
  ['META-INF/CERT.RSA','demo-cert'],['META-INF/MANIFEST.MF','Manifest-Version: 1.0'],['lib/arm64-v8a/libdemo.so','ELF-demo'],
  ['lib/armeabi-v7a/libdemo.so','ELF-demo'],['res/layout/main.xml','<LinearLayout/>'],['resources.arsc','demo'],['assets/readme.txt','hello']];
 const chunks=[];const central=[];let offset=0;
 for(const[name,text]of files){
  const nb=encText(name),data=encText(text);
  const local=new Uint8Array(30+nb.length+data.length);const lv=new DataView(local.buffer);
  lv.setUint32(0,0x04034b50,true);lv.setUint16(4,20,true);lv.setUint32(18,data.length,true);lv.setUint32(22,data.length,true);lv.setUint16(26,nb.length,true);
  local.set(nb,30);local.set(data,30+nb.length);chunks.push(local);
  const cen=new Uint8Array(46+nb.length);const cv=new DataView(cen.buffer);
  cv.setUint32(0,0x02014b50,true);cv.setUint16(4,20,true);cv.setUint16(6,20,true);
  cv.setUint32(20,data.length,true);cv.setUint32(24,data.length,true);cv.setUint16(28,nb.length,true);cv.setUint32(42,offset,true);
  cen.set(nb,46);central.push(cen);offset+=local.length;
 }
 const cdSize=central.reduce((s,c)=>s+c.length,0);
 const end=new Uint8Array(22);const ev=new DataView(end.buffer);
 ev.setUint32(0,0x06054b50,true);ev.setUint16(8,files.length,true);ev.setUint16(10,files.length,true);
 ev.setUint32(12,cdSize,true);ev.setUint32(16,offset,true);
 const all=[...chunks,...central,end];const out=new Uint8Array(all.reduce((s,c)=>s+c.length,0));let p=0;
 for(const c of all){out.set(c,p);p+=c.length;}
 return out;
}

// ---------- 273 build.prop ----------
export function parseBuildProp(text){
 const props={};
 for(const raw of String(text??'').split(/\r?\n/)){
  const line=raw.trim();if(!line||line.startsWith('#'))continue;
  const eq=line.indexOf('=');if(eq<1)continue;
  props[line.slice(0,eq).trim()]=line.slice(eq+1).trim();
 }
 return props;
}
export function groupBuildProp(props){
 const groups={};
 for(const[k,v]of Object.entries(props||{})){
  const g=k.startsWith('ro.product')?'Product':k.startsWith('ro.build')?'Build':k.startsWith('ro.')?'System (ro.*)':
   k.startsWith('persist.')?'Persistent':k.startsWith('dalvik')||k.startsWith('art')?'Runtime':k.startsWith('net.')||k.startsWith('wifi')?'Network':'Other';
  (groups[g]??=[]).push([k,v]);
 }
 return groups;
}

// ---------- 274 Permissions ----------
export const PERMISSION_INFO={
 CAMERA:['high','Take photos and video with the camera.'],
 RECORD_AUDIO:['high','Record sound from the microphone.'],
 ACCESS_FINE_LOCATION:['high','Precise GPS location.'],
 ACCESS_COARSE_LOCATION:['medium','Approximate (network) location.'],
 ACCESS_BACKGROUND_LOCATION:['high','Location even when the app is closed.'],
 READ_CONTACTS:['high','Read your address book.'],
 WRITE_CONTACTS:['high','Change your address book.'],
 READ_SMS:['high','Read text messages (often OTP codes).'],
 SEND_SMS:['high','Send text messages, possibly costing money.'],
 READ_CALL_LOG:['high','See who you called and when.'],
 CALL_PHONE:['high','Make phone calls directly.'],
 READ_PHONE_STATE:['medium','Phone number, call state, device IDs.'],
 READ_EXTERNAL_STORAGE:['medium','Read shared files and photos (older Android).'],
 WRITE_EXTERNAL_STORAGE:['medium','Write shared files (older Android).'],
 READ_MEDIA_IMAGES:['medium','Read your photos.'],
 READ_MEDIA_VIDEO:['medium','Read your videos.'],
 READ_MEDIA_AUDIO:['medium','Read your music/audio files.'],
 INTERNET:['low','Access the internet. Normal for most apps.'],
 ACCESS_NETWORK_STATE:['low','See if you are online and connection type.'],
 ACCESS_WIFI_STATE:['low','See Wi-Fi connection details.'],
 BLUETOOTH:['low','Connect to paired Bluetooth devices (older Android).'],
 BLUETOOTH_CONNECT:['medium','Connect to Bluetooth devices.'],
 BLUETOOTH_SCAN:['medium','Scan for nearby Bluetooth devices (can imply location).'],
 NFC:['low','Use near-field communication (tap payments/tags).'],
 VIBRATE:['low','Make the phone vibrate.'],
 WAKE_LOCK:['low','Keep the CPU awake; can drain battery.'],
 RECEIVE_BOOT_COMPLETED:['medium','Start automatically when the phone boots.'],
 FOREGROUND_SERVICE:['medium','Run a visible long-running service.'],
 POST_NOTIFICATIONS:['low','Show notifications.'],
 SCHEDULE_EXACT_ALARM:['medium','Set exact alarms; can wake the device precisely.'],
 REQUEST_INSTALL_PACKAGES:['high','Install other apps (APKs). Big trust signal.'],
 SYSTEM_ALERT_WINDOW:['high','Draw over other apps — phishing/overlay risk.'],
 BIND_ACCESSIBILITY_SERVICE:['high','Accessibility control: can read screen and tap for you.'],
 QUERY_ALL_PACKAGES:['medium','See every installed app on the phone.'],
 MANAGE_EXTERNAL_STORAGE:['high','All-files access to shared storage.'],
 BODY_SENSORS:['high','Heart rate and other body sensor data.'],
 ACTIVITY_RECOGNITION:['medium','Detect walking, running, driving.'],
 GET_ACCOUNTS:['medium','List accounts on the device (older Android).'],
 USE_BIOMETRIC:['low','Ask for fingerprint/face unlock.'],
 FLASHLIGHT:['low','Use the camera flash as a torch.'],
};
export function analysePermissions(list){
 const items=Array.isArray(list)?list:String(list??'').split(/[\s,;]+/);
 return items.map(x=>String(x).trim()).filter(Boolean).map(raw=>{
  const name=raw.replace(/^android\.permission\./,'').toUpperCase();
  const info=PERMISSION_INFO[name];
  return{permission:raw,name,risk:info?info[0]:'unknown',description:info?info[1]:'Not in the built-in dictionary — check what this grants before trusting the app.'};
 });
}

// ---------- 275 Logcat ----------
export function analyseLogcat(text){
 const levels={V:0,D:0,I:0,W:0,E:0,F:0};const tags={};const errors=[];const crashes=[];let total=0;
 const levelName={VERBOSE:'V',DEBUG:'D',INFO:'I',WARN:'W',WARNING:'W',ERROR:'E',FATAL:'F'};
 for(const line of String(text??'').split(/\r?\n/)){
  if(!line.trim())continue;total++;
  let level='',tag='';
  let m=line.match(/^\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}\.\d+\s+\d+\s+\d+\s+([VDIWEF])\s+([^:]+):/); // threadtime
  if(m){level=m[1];tag=m[2].trim();}
  else if((m=line.match(/^([VDIWEF])\/([^(:]+)(?:\(\s*\d+\))?:/))){level=m[1];tag=m[2].trim();} // brief
  else if((m=line.match(/\b(VERBOSE|DEBUG|INFO|WARN|WARNING|ERROR|FATAL)\b/))){level=levelName[m[1]];}
  if(level&&levels[level]!==undefined)levels[level]++;
  if(tag)tags[tag]=(tags[tag]||0)+1;
  if(level==='E'||level==='F')errors.push(line);
  if(/FATAL EXCEPTION|AndroidRuntime|Process: .* has died|SIGSEGV|SIGABRT|ANR in |backtrace:/i.test(line))crashes.push(line);
 }
 const topTags=Object.entries(tags).sort((a,b)=>b[1]-a[1]).slice(0,15).map(([tag,count])=>({tag,count}));
 return{total,levels,tags,topTags,errors,crashes};
}

// ---------- 276 Vibration ----------
export const VIBRATION_PRESETS={short:[80],double:[80,80,80],long:[400],heartbeat:[60,120,60,400],sos:[100,100,100,100,100,300,300,100,300,100,300,300,100,100,100,100,100],alarm:[200,100,200,100,200,500]};
export function parsePattern(text){
 if(Array.isArray(text))return text.map(Number).filter(x=>Number.isFinite(x)&&x>=0).map(Math.round);
 return String(text??'').split(/[\s,]+/).map(Number).filter(x=>Number.isFinite(x)&&x>=0).map(Math.round);
}

// ---------- 277 DPI ----------
export function dpiCalc(widthPx,heightPx,diagonalIn){
 const w=+widthPx,h=+heightPx,d=+diagonalIn;
 if(!(w>0&&h>0&&d>0))return{error:'Enter width, height (pixels) and diagonal (inches).'};
 const ppi=Math.hypot(w,h)/d;
 const buckets=[[120,'ldpi',0.75],[160,'mdpi',1],[213,'tvdpi',1.33],[240,'hdpi',1.5],[320,'xhdpi',2],[480,'xxhdpi',3],[640,'xxxhdpi',4]];
 const bucket=buckets.reduce((best,b)=>Math.abs(b[0]-ppi)<Math.abs(best[0]-ppi)?b:best,buckets[0]);
 const density=ppi/160;
 return{ppi,bucket:bucket[1],bucketDpi:bucket[0],density,scale:bucket[2],
  dpWidth:w/density,dpHeight:h/density,smallestWidthDp:Math.min(w,h)/density};
}

// ---------- 278 Intent URI ----------
export function intentUri(opts={}){
 const o=opts||{};const action=String(o.action||'android.intent.action.VIEW').trim();
 const data=String(o.data||'').trim();const type=String(o.type||'').trim();
 const pkg=String(o.package||o.pkg||'').trim();const component=String(o.component||'').trim();
 const extras=o.extras&&typeof o.extras==='object'?o.extras:parseExtras(o.extras);
 let uri='intent:';
 if(data){try{const u=new URL(data);uri+=u.host+u.pathname+u.search;}catch(e){uri+=data.replace(/^[a-z][a-z0-9+.-]*:\/\//i,'');}}
 const parts=[];
 if(action)parts.push('action='+action);
 if(data){let scheme='';try{scheme=new URL(data).protocol.replace(':','');}catch(e){scheme=(data.match(/^([a-z][a-z0-9+.-]*):/i)||[])[1]||'';}if(scheme)parts.push('scheme='+scheme);}
 if(type)parts.push('type='+type);
 if(pkg)parts.push('package='+pkg);
 if(component)parts.push('component='+component);
 for(const[k,v]of Object.entries(extras))parts.push('S.'+k+'='+encodeURIComponent(v));
 uri+='#Intent;'+(parts.length?parts.join(';')+';':'')+'end';
 let adb='adb shell am start -a '+action;
 if(data)adb+=" -d '"+data.replace(/'/g,"'\\''")+"'";
 if(type)adb+=' -t '+type;
 if(component)adb+=' -n '+component;else if(pkg)adb+=' -p '+pkg;
 for(const[k,v]of Object.entries(extras))adb+=" --es "+k+" '"+String(v).replace(/'/g,"'\\''")+"'";
 return{uri,adb};
}
export function parseExtras(text){
 const out={};
 for(const line of String(text??'').split(/\r?\n/)){const i=line.indexOf('=');if(i>0)out[line.slice(0,i).trim()]=line.slice(i+1).trim();}
 return out;
}

// ---------- 279 Structure ----------
const MAGIC=[
 [[0x89,0x50,0x4e,0x47],'PNG image','png'],[[0xff,0xd8,0xff],'JPEG image','jpg'],
 [[0x47,0x49,0x46,0x38],'GIF image','gif'],[[0x25,0x50,0x44,0x46],'PDF document','pdf'],
 [[0x50,0x4b,0x03,0x04],'ZIP archive (APK/JAR/Office docx etc.)','zip'],
 [[0x7f,0x45,0x4c,0x46],'ELF executable / native library','so'],
 [[0x64,0x65,0x78,0x0a],'Android DEX bytecode','dex'],[[0x1f,0x8b],'GZIP archive','gz'],
 [[0x52,0x61,0x72,0x21],'RAR archive','rar'],[[0x37,0x7a,0xbc,0xaf],'7-Zip archive','7z'],
 [[0x4d,0x5a],'Windows PE executable','exe'],[[0xca,0xfe,0xba,0xbe],'Java class / Mach-O fat binary','class'],
 [[0x53,0x51,0x4c,0x69,0x74,0x65],'SQLite database','db'],[[0x49,0x44,0x33],'MP3 audio (ID3)','mp3'],
 [[0xff,0xfb],'MP3 audio','mp3'],[[0x52,0x49,0x46,0x46],'RIFF container (WAV/WebP/AVI)','riff'],
 [[0x4f,0x67,0x67,0x53],'OGG media','ogg'],[[0x42,0x4d],'BMP image','bmp'],
];
export function magicType(input){
 const b=toBytes(input);
 const hex=[...b.subarray(0,16)].map(hex2).join(' ');
 if(b.length>=12&&decText(b.subarray(4,8))==='ftyp')return{type:'MP4 / ISO media (ftyp '+decText(b.subarray(8,12)).trim()+')',extension:'mp4',hex};
 if(b.length>=12&&decText(b.subarray(0,4))==='RIFF'&&decText(b.subarray(8,12))==='WEBP')return{type:'WebP image',extension:'webp',hex};
 if(b.length>=12&&decText(b.subarray(0,4))==='RIFF'&&decText(b.subarray(8,12))==='WAVE')return{type:'WAV audio',extension:'wav',hex};
 for(const[sig,type,extension]of MAGIC)if(sig.every((v,i)=>b[i]===v))return{type,extension,hex};
 if(b.length&&isValidUtf8(b)&&[...b.subarray(0,512)].every(x=>x===9||x===10||x===13||x>=32))return{type:'Plain text (likely)',extension:'txt',hex};
 return{type:'Unknown / raw binary',extension:'bin',hex};
}
export function extractStrings(input,minLen=4,max=500){
 const b=toBytes(input);const out=[];let start=-1;
 for(let i=0;i<=b.length;i++){
  const printable=i<b.length&&b[i]>=32&&b[i]<=126;
  if(printable&&start<0)start=i;
  if(!printable&&start>=0){
   if(i-start>=minLen)out.push({offset:start,string:decText(b.subarray(start,i))});
   start=-1;if(out.length>=max)break;
  }
 }
 return out;
}
export function entropySegments(input,count=32){
 const b=toBytes(input);if(!b.length)return[];
 const size=Math.max(1,Math.ceil(b.length/count));const out=[];
 for(let i=0;i<b.length;i+=size)out.push({offset:i,size:Math.min(size,b.length-i),entropy:shannonEntropy(b.subarray(i,i+size))});
 return out;
}

// ---------- Mounters ----------
const SAMPLE_TEXT='Hello forensics! The quick brown fox jumps over the lazy dog 0123456789.';
const SAMPLE_PROP=['# sample build.prop','ro.product.brand=google','ro.product.model=Pixel 8','ro.product.device=husky',
 'ro.build.id=AP1A.240405.002','ro.build.version.release=14','ro.build.version.sdk=34','ro.build.fingerprint=google/husky/husky:14/AP1A/123:user/release-keys',
 'ro.hardware=husky','persist.sys.timezone=Europe/London','dalvik.vm.heapsize=512m','net.hostname=android'].join('\n');
const SAMPLE_LOG=['01-02 10:00:01.100  1234  1234 I ActivityManager: Start proc com.example.app',
 '01-02 10:00:01.250  1234  1240 D Network: connected to wifi','01-02 10:00:02.000  1234  1234 W System: low memory warning',
 '01-02 10:00:03.500  1234  1234 E AndroidRuntime: FATAL EXCEPTION: main',
 '01-02 10:00:03.501  1234  1234 E AndroidRuntime: Process: com.example.app, PID: 1234',
 '01-02 10:00:03.502  1234  1234 E AndroidRuntime: java.lang.NullPointerException: boom',
 '01-02 10:00:04.000  1234  1240 I Network: retrying'].join('\n');

function fileOrPaste(r,u,introText,fileLabel,accept,sample,extraFields,render,fileName){
 let current=encText(sample),currentName='sample text';
 r.innerHTML=intro(introText)+fileIn(u,'file',fileLabel,accept)+areaIn(u,'paste','…or paste text',sample,4)+extraFields+previewBox('Visual')+outputBox(u,'Result (copy / download)',12,fileName);
 const go=()=>{const out=render(current,currentName);if(typeof out==='string')setOutput(r,out);else{setOutput(r,out.text);setPreview(r,out.html||'');}};
 q(r,'[data-file="file"]').addEventListener('change',async()=>{const f=await readFiles(r,'file');if(f[0]){current=f[0].bytes;currentName=f[0].name;go();}});
 q(r,'[data-field="paste"]').addEventListener('input',()=>{current=encText(val(r,'paste'));currentName='pasted text';go();});
 qa(r,'[data-field]').forEach(el=>{if(el.dataset.field!=='paste'){el.addEventListener('input',go);el.addEventListener('change',go);}});
 go();
}

const M={
'hex-file-viewer':(r,h,u)=>fileOrPaste(r,u,'View any file as a hex dump (offset, hex bytes, ASCII). Search for text or hex bytes like DE AD BE EF. Files never leave this device.',
 'Choose a file','',SAMPLE_TEXT,textIn(u,'search','Search (text, or hex bytes separated by spaces)','fox'),
 (bytes,name)=>{const s=val(r,'search');const hits=s?searchBytes(bytes,s):[];
  return name+' · '+sizeFmt(bytes.length)+'\n'+(s?('Search "'+s+'": '+hits.length+' hit(s)'+(hits.length?' at offset(s) '+hits.slice(0,20).map(x=>'0x'+x.toString(16)).join(', '):'')+'\n'):'')+'\n'+hexDump(bytes);},'hex-dump.txt'),
'file-entropy-analyser':(r,h,u)=>fileOrPaste(r,u,'Shannon entropy (0–8 bits per byte) hints whether data is text, compressed or encrypted. Plus a byte histogram summary.',
 'Choose a file','',SAMPLE_TEXT+' '+SAMPLE_TEXT,'',
 (bytes,name)=>{const x=entropyReport(bytes);
  return [name+' · '+sizeFmt(x.size),'Entropy: '+fmt(x.entropy,5)+' bits/byte (max 8)','Verdict: '+x.verdict,
   'Distinct byte values: '+x.distinct+' / 256','','Most common bytes:',
   ...x.top.map(t=>'  0x'+hex2(t.byte)+' ('+(t.byte>=32&&t.byte<127?String.fromCharCode(t.byte):'.')+'): '+t.count+' ('+fmt(100*t.count/Math.max(1,x.size),4)+'%)')].join('\n');},'entropy.txt'),
'duplicate-file-detector':(r,h,u)=>{
 r.innerHTML=intro('Pick several files; identical ones are grouped by SHA-256 hash (computed locally). If SHA-256 is unavailable, a size + sample hash fallback is used and labelled.')
  +fileIn(u,'files','Choose files (multiple)','',true)+btnRow(btn('sample','Try sample files',true))+outputBox(u,'Result',12,'duplicates.txt');
 const show=async(items)=>{
  setOutput(r,'Hashing '+items.length+' file(s)…');
  const hashed=[];
  for(const it of items){const res=await hashBytes(it.bytes);hashed.push({name:it.name,size:it.size,...res});}
  const{groups,unique,wasted}=groupDuplicates(hashed);
  const lines=['Files checked: '+hashed.length+' · unique contents: '+unique+' · duplicate groups: '+groups.length+' · wasted space: '+sizeFmt(wasted),''];
  for(const it of hashed)lines.push(it.name+' · '+sizeFmt(it.size)+' · '+it.algo+' '+it.hash.slice(0,24)+(it.hash.length>24?'…':''));
  lines.push('');
  if(!groups.length)lines.push('No duplicates found. 🎉');
  groups.forEach((g,i)=>{lines.push('Duplicate group '+(i+1)+' ('+sizeFmt(g[0].size)+' each):');g.forEach(it=>lines.push('  - '+it.name));});
  setOutput(r,lines.join('\n'));
 };
 q(r,'[data-file="files"]').addEventListener('change',async()=>{const f=await readFiles(r,'files');if(f.length)show(f);});
 onAction(r,'sample',()=>show([
  {name:'photo-copy.jpg',size:11,bytes:encText('same-bytes!')},{name:'photo.jpg',size:11,bytes:encText('same-bytes!')},
  {name:'notes.txt',size:5,bytes:encText('hello')},{name:'notes-backup.txt',size:5,bytes:encText('hello')},
  {name:'unique.bin',size:4,bytes:encText('only')}]));
 setOutput(r,'Choose files above, or tap "Try sample files".');
},
'text-encoding-detector':(r,h,u)=>fileOrPaste(r,u,'Detect likely text encoding: BOM, UTF-8 validity, UTF-16 clues, and a mojibake (cafÃ© → café) fix preview.',
 'Choose a text file','.txt,.csv,.json,.xml,.html,.md',SAMPLE_TEXT+' Café — naïve résumé ☕',
 textIn(u,'moji','Mojibake fix: paste garbled text','cafÃ© â€” naÃ¯ve'),
 (bytes,name)=>{const x=detectEncoding(bytes);const fixed=fixMojibake(val(r,'moji'));
  return [name+' · '+sizeFmt(x.size),'Likely encoding: '+x.encoding+' ('+x.confidence+' confidence)','BOM: '+x.bom,
   'Valid UTF-8: '+(x.utf8Valid?'yes':'no'),x.note,'','Preview (decoded as UTF-8):',decText(bytes.subarray(0,500)),
   '','Mojibake fix preview: "'+val(r,'moji')+'" → "'+fixed+'"'].join('\n');},'encoding.txt'),
'apk-inspector':(r,h,u)=>{
 let current=null,currentName='';
 r.innerHTML=intro('Inspect an .apk (or any .zip) locally: entries and sizes, AndroidManifest.xml, DEX files, signing certs, native libraries and ABIs, resources. The ZIP central directory is parsed by hand — nothing is uploaded or installed.')
  +fileIn(u,'file','Choose .apk / .zip file','.apk,.zip,.jar')+btnRow(btn('sample','Try sample APK structure',true))+outputBox(u,'Result',14,'apk-report.txt');
 const show=()=>{
  if(!current){setOutput(r,'Choose an APK/ZIP file above, or tap "Try sample APK structure".');return;}
  const x=apkReport(current);
  if(!x.count){setOutput(r,currentName+': no ZIP entries found — is this really an APK/ZIP file?');return;}
  const lines=[currentName+' · '+sizeFmt(current.length)+' · '+x.count+' entries · uncompressed total '+sizeFmt(x.totalSize),'',
   'AndroidManifest.xml: '+(x.hasManifest?'present ✓':'MISSING ✗'),
   'DEX files ('+x.dex.length+'): '+(x.dex.join(', ')||'none'),
   'Signing certs ('+x.certs.length+'): '+(x.certs.join(', ')||'none found (unsigned or v2/v3-only signing)'),
   'Native ABIs: '+(x.abis.join(', ')||'none')+' · native libs: '+x.nativeLibs.length,
   'Resource entries: '+x.resources.length+' · asset entries: '+x.assets.length,'','Entries (name · size · compressed):',
   ...x.entries.slice(0,300).map(e=>'  '+e.name+' · '+sizeFmt(e.size)+' · '+sizeFmt(e.compressedSize)+(e.method===8?' · deflated':e.method===0?' · stored':' · method '+e.method))];
  if(x.entries.length>300)lines.push('  … and '+(x.entries.length-300)+' more');
  setOutput(r,lines.join('\n'));
 };
 q(r,'[data-file="file"]').addEventListener('change',async()=>{const f=await readFiles(r,'file');if(f[0]){current=f[0].bytes;currentName=f[0].name;show();}});
 onAction(r,'sample',()=>{current=sampleZip();currentName='sample.apk (built in your browser)';show();});
 show();
},
'android-buildprop-viewer':(r,h,u)=>{
 r.innerHTML=intro('Paste or upload an Android build.prop. Properties are grouped (Product, Build, System…) and searchable.')
  +fileIn(u,'file','Upload build.prop','.prop,.txt')+areaIn(u,'paste','…or paste build.prop',SAMPLE_PROP,8)
  +textIn(u,'search','Search keys / values','')+outputBox(u,'Result',14,'buildprop.txt');
 const go=()=>{
  const props=parseBuildProp(val(r,'paste'));const needle=val(r,'search').toLowerCase();
  const filtered=Object.fromEntries(Object.entries(props).filter(([k,v])=>!needle||k.toLowerCase().includes(needle)||v.toLowerCase().includes(needle)));
  const groups=groupBuildProp(filtered);const lines=[Object.keys(filtered).length+' of '+Object.keys(props).length+' properties shown',''];
  for(const[g,items]of Object.entries(groups)){lines.push('['+g+']');for(const[k,v]of items)lines.push('  '+k+' = '+v);lines.push('');}
  setOutput(r,lines.join('\n').trim()||'No properties found.');
 };
 q(r,'[data-file="file"]').addEventListener('change',async()=>{const f=await readFiles(r,'file');if(f[0]){q(r,'[data-field="paste"]').value=decText(f[0].bytes);go();}});
 onInput(r,go);go();
},
'android-permissions-analyser':(r,h,u)=>simple(r,u,'Paste Android permissions (one per line, with or without the android.permission. prefix) for a plain-English risk report from a built-in dictionary.',
 areaIn(u,'perms','Permissions','android.permission.CAMERA\nandroid.permission.ACCESS_FINE_LOCATION\nandroid.permission.INTERNET\nandroid.permission.READ_CONTACTS\nandroid.permission.VIBRATE',7),
 ()=>{const list=analysePermissions(val(r,'perms'));
  if(!list.length)return'Paste at least one permission.';
  const counts={high:0,medium:0,low:0,unknown:0};list.forEach(p=>counts[p.risk]++);
  const icon={high:'🔴',medium:'🟠',low:'🟢',unknown:'⚪'};
  return [list.length+' permission(s): '+counts.high+' high, '+counts.medium+' medium, '+counts.low+' low, '+counts.unknown+' unknown','',
   ...list.map(p=>icon[p.risk]+' '+p.name+' ('+p.risk+') — '+p.description)].join('\n');},'permissions.txt'),
'android-log-analyser':(r,h,u)=>simple(r,u,'Paste logcat output: counts by level and tag, error lines, and crash hints (FATAL EXCEPTION, ANR, native signals).',
 areaIn(u,'log','Logcat output',SAMPLE_LOG,9)
 +selectIn(u,'filter','Show',[['summary','Summary + errors + crashes'],['errors','Errors only'],['crashes','Crash hints only']],'summary'),
 ()=>{const x=analyseLogcat(val(r,'log'));const f=val(r,'filter');
  const head=['Lines: '+x.total,'Levels: V '+x.levels.V+' · D '+x.levels.D+' · I '+x.levels.I+' · W '+x.levels.W+' · E '+x.levels.E+' · F '+x.levels.F,
   'Top tags: '+(x.topTags.map(t=>t.tag+' ('+t.count+')').join(', ')||'none'),''];
  if(f==='errors')return[...head,'Error lines ('+x.errors.length+'):',...(x.errors.length?x.errors:['none'])].join('\n');
  if(f==='crashes')return[...head,'Crash hints ('+x.crashes.length+'):',...(x.crashes.length?x.crashes:['none spotted'])].join('\n');
  return[...head,'Crash hints ('+x.crashes.length+'):',...(x.crashes.length?x.crashes:['none spotted']),'',
   'Error lines ('+x.errors.length+'):',...(x.errors.slice(0,100).length?x.errors.slice(0,100):['none'])].join('\n');},'logcat-report.txt'),
'vibration-pattern-designer':(r,h,u)=>{
 r.innerHTML=intro('Design a vibration pattern: alternating vibrate/pause milliseconds. Preview uses navigator.vibrate where supported (mostly Android Chrome); export gives JS and Java/Kotlin snippets.')
  +textIn(u,'pattern','Pattern (ms, comma separated: vibrate, pause, vibrate…)','80, 80, 80')
  +selectIn(u,'preset','Preset',[['custom','Custom (use pattern above)'],...Object.keys(VIBRATION_PRESETS).map(k=>[k,k])],'custom')
  +btnRow(btn('play','▶ Vibrate preview',true)+btn('stop','Stop'))
  +outputBox(u,'Export',10,'vibration.txt');
 const current=()=>val(r,'preset')==='custom'?parsePattern(val(r,'pattern')):VIBRATION_PRESETS[val(r,'preset')];
 const go=()=>{const p=current();const total=p.reduce((a,b)=>a+b,0);
  setOutput(r,['Pattern: ['+p.join(', ')+']','Total duration: '+total+' ms','Supported here: '+('vibrate' in navigator?'yes':'no — export still works'),'',
   'JavaScript:','navigator.vibrate(['+p.join(', ')+']);','',
   'Java / Kotlin (Android):','val timings = longArrayOf(0, '+p.join(', ')+')',
   'vibrator.vibrate(VibrationEffect.createWaveform(timings, -1))',
   '// Needs <uses-permission android:name="android.permission.VIBRATE"/>'].join('\n'));};
 onInput(r,go);
 onAction(r,'play',()=>{try{if(navigator.vibrate)navigator.vibrate(current());}catch(e){/* unsupported */}go();});
 onAction(r,'stop',()=>{try{if(navigator.vibrate)navigator.vibrate(0);}catch(e){/* unsupported */}});
 go();
},
'screen-dpi-calculator':(r,h,u)=>simple(r,u,'Screen density from resolution and diagonal size: PPI, Android density bucket (mdpi…xxxhdpi) and size in dp.',
 numIn(u,'w','Width (pixels)',1080)+numIn(u,'h','Height (pixels)',2400)+numIn(u,'diag','Diagonal (inches)',6.7,'step="0.1"'),
 ()=>{const x=dpiCalc(num(r,'w'),num(r,'h'),num(r,'diag'));if(x.error)return x.error;
  return ['PPI: '+fmt(x.ppi,5),'Nearest Android bucket: '+x.bucket+' ('+x.bucketDpi+' dpi, ×'+x.scale+' scale)',
   'Density: '+fmt(x.density,5)+' (1 dp = '+fmt(x.density,4)+' px)',
   'Screen size: '+fmt(x.dpWidth,5)+' × '+fmt(x.dpHeight,5)+' dp',
   'Smallest width: '+fmt(x.smallestWidthDp,5)+' dp'+(x.smallestWidthDp>=600?' (tablet-class layout)':' (phone-class layout)')].join('\n');},'dpi.txt'),
'android-intent-uri-builder':(r,h,u)=>simple(r,u,'Build an Android intent:// URI (for web links into apps) plus the matching adb shell am start command. Extras: one key=value per line (sent as strings).',
 textIn(u,'action','Action','android.intent.action.VIEW')
 +textIn(u,'data','Data URI','https://example.com/page')
 +textIn(u,'type','MIME type (optional)','')
 +textIn(u,'pkg','Package (optional)','com.example.app')
 +textIn(u,'component','Component (optional, pkg/Class)','')
 +areaIn(u,'extras','String extras (key=value per line)','source=web\nref=home',3),
 ()=>{const x=intentUri({action:val(r,'action'),data:val(r,'data'),type:val(r,'type'),package:val(r,'pkg'),component:val(r,'component'),extras:val(r,'extras')});
  return 'Intent URI:\n'+x.uri+'\n\nADB command:\n'+x.adb+'\n\nTip: in a web page, link to the intent URI; add ;S.browser_fallback_url=… handling via your own fallback page if the app may be missing.';},'intent.txt'),
'file-structure-visualiser':(r,h,u)=>fileOrPaste(r,u,'What is this file really? Magic-byte type detection, an entropy-per-segment bar (spot packed/encrypted regions) and printable strings extraction.',
 'Choose a file','',SAMPLE_TEXT+' \x00\x01\x02 binary-ish tail with a hidden string: SECRET_TOKEN_HERE',
 numIn(u,'min','Minimum string length',4,'min="3" max="32"'),
 (bytes,name)=>{
  const magic=magicType(bytes);const segs=entropySegments(bytes,32);
  const strings=extractStrings(bytes,Math.max(3,num(r,'min')||4),200);
  const bars=segs.map(s=>{const pct=Math.round(s.entropy/8*100);
   return `<div title="offset ${s.offset}: ${s.entropy.toFixed(2)} bits/byte" style="flex:1;min-width:4px;height:${Math.max(4,pct)}px;background:var(--accent,#39ff88);opacity:${0.35+0.65*s.entropy/8};align-self:flex-end"></div>`;}).join('');
  const html='<div style="display:flex;gap:2px;height:100px;align-items:flex-end;border:1px solid rgba(128,128,128,.4);padding:4px">'+bars+'</div>'
   +'<p class="muted">Entropy per segment (tall/bright = random-looking, short = plain/repeated). Hover/tap a bar for its offset.</p>';
  const text=[name+' · '+sizeFmt(bytes.length),'Detected type: '+magic.type+' (.'+magic.extension+')',
   'First bytes: '+magic.hex,'Overall entropy: '+fmt(shannonEntropy(bytes),5)+' bits/byte','',
   'Segments: '+segs.map(s=>'@'+s.offset+' '+s.entropy.toFixed(2)).join(' · '),'',
   'Printable strings ('+strings.length+(strings.length>=200?', first 200':'')+'):',
   ...strings.map(s=>'  0x'+s.offset.toString(16)+'  '+s.string)].join('\n');
  return{text,html};
 },'structure.txt'),
};
export const mountCatT=makeMount(M,'t');
