// Category Y tools (328-339) Crypto, Science & Creativity. Clean-room; all local.
const esc=(v)=>String(v??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
let mountSeq=0;
const q=(r,s)=>r.querySelector(s); const qa=(r,s)=>[...r.querySelectorAll(s)];
const val=(r,k)=>q(r,`[data-field="${k}"]`)?.value??'';
const num=(r,k)=>Number(val(r,k));
function field(uid,key,label,inner,hint=''){return `<div class="field"><label for="${uid}-${key}">${esc(label)}</label>${inner}`+(hint?`<p class="field-hint">${esc(hint)}</p>`:'')+'</div>';}
const textIn=(uid,key,label,value='',extra='',hint='')=>field(uid,key,label,`<input id="${uid}-${key}" class="input" data-field="${key}" type="text" value="${esc(value)}" ${extra}>`,hint);
const numIn=(uid,key,label,value,extra='',hint='')=>field(uid,key,label,`<input id="${uid}-${key}" class="input" data-field="${key}" type="number" value="${esc(value)}" ${extra}>`,hint);
function selectIn(uid,key,label,options,value){const o=options.map(([v,l])=>`<option value="${esc(v)}"${String(v)===String(value)?' selected':''}>${esc(l)}</option>`).join('');return field(uid,key,label,`<select id="${uid}-${key}" class="select" data-field="${key}">${o}</select>`);}
const outputBox=(uid,label='Result (copy / download)',rows=9,fn='result.txt')=>field(uid,'output',label,`<textarea id="${uid}-output" class="textarea output" data-output data-filename="${esc(fn)}" rows="${rows}" readonly aria-live="polite" spellcheck="false"></textarea>`);
const intro=(t)=>`<p class="muted">${esc(t)}</p>`;
const setOutput=(r,t)=>{const o=q(r,'[data-output]');if(o)o.value=String(t??'');};
function onInput(r,fn){qa(r,'[data-field]').forEach(el=>{el.addEventListener('input',fn);el.addEventListener('change',fn);});}
const fmt=(x,d=6)=>{if(!Number.isFinite(x))return '—';return String(Number(x.toPrecision(d)));};
function makeMount(MOUNTERS,cat){return function(id,root,helpers={}){const h={setStatus:()=>{},...(helpers||{})};if(!root||typeof root!=='object')return()=>{};const m=MOUNTERS[id];if(!m){root.innerHTML=`<p class="error">Unknown tool: ${esc(id)}</p>`;return()=>{};}mountSeq+=1;const uid=`cat-${cat}-${mountSeq}`;root.dataset.toolId=id;let cleanup;try{cleanup=m(root,h,uid);h.setStatus('Live — runs entirely on this device. Nothing is uploaded.','ok');}catch(e){root.innerHTML=`<p class="error">This tool failed to start (${esc(e?.message||e)}).</p>`;}return()=>{try{cleanup?.();}catch{}root.innerHTML='';};};}
function simple(root,uid,introText,fields,run,file){root.innerHTML=intro(introText)+fields+outputBox(uid,'Result (copy / download)',10,file);const go=()=>setOutput(root,run());onInput(root,go);go();}
const areaIn=(uid,key,label,value='',rows=7,hint='')=>field(uid,key,label,`<textarea id="${uid}-${key}" class="textarea" data-field="${key}" rows="${rows}" spellcheck="false">${esc(value)}</textarea>`,hint);
export const CAT_Y_IDS=['pbkdf2-key-derivation','ssh-key-fingerprint','rail-fence-atbash-ciphers','encrypted-note-aes','astronomy-moon-telescope','blood-group-bmi-bsa','dilution-molarity-half-life','beam-pipe-calculator','room-layout-planner','ascii-image-converter','css-svg-animation-generator','noise-logo-font-generator'];

// ---- Pure logic ----
const enc=new TextEncoder();
export function bytesToHex(bytes){return [...bytes].map(b=>b.toString(16).padStart(2,'0')).join('');}
export function bytesToBase64(bytes){let s='';for(const b of bytes)s+=String.fromCharCode(b);return btoa(s);}
export async function pbkdf2Derive(password,salt,iterations=100000,hash='SHA-256',bits=256){
 const key=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveBits']);
 const out=await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode(salt),iterations,hash},key,bits);
 return new Uint8Array(out);}
export function parseSshPublicKey(line){const parts=String(line).trim().split(/\s+/);if(parts.length<2)return{error:'Paste a full OpenSSH public key line, e.g. ssh-ed25519 AAAA… comment'};
 const type=parts[0];let blob;try{blob=Uint8Array.from(atob(parts[1]),c=>c.charCodeAt(0));}catch{return{error:'The key body is not valid base64.'};}
 // first length-prefixed string inside the blob is the algorithm name
 let algo='';if(blob.length>4){const len=(blob[0]<<24)|(blob[1]<<16)|(blob[2]<<8)|blob[3];if(len>0&&len<64&&4+len<=blob.length)algo=new TextDecoder().decode(blob.slice(4,4+len));}
 return{type,algo,comment:parts.slice(2).join(' '),blob};}
export async function sshFingerprint(line){const p=parseSshPublicKey(line);if(p.error)return p;
 const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',p.blob));
 return{...p,sha256:'SHA256:'+bytesToBase64(digest).replace(/=+$/,''),md5hex:null};}
export function atbash(text){return String(text).replace(/[a-z]/gi,c=>{const base=c<='Z'?65:97;return String.fromCharCode(base+(25-(c.charCodeAt(0)-base)));});}
export function railFence(text,rails=3,decode=false){const s=String(text);if(rails<2||s.length<2)return s;
 if(!decode){const rows=Array.from({length:rails},()=>[]);let rail=0,dir=1;for(const c of s){rows[rail].push(c);if(rail===0)dir=1;else if(rail===rails-1)dir=-1;rail+=dir;}return rows.map(r=>r.join('')).join('');}
 const pattern=[];let rail=0,dir=1;for(let i=0;i<s.length;i++){pattern.push(rail);if(rail===0)dir=1;else if(rail===rails-1)dir=-1;rail+=dir;}
 const counts=Array(rails).fill(0);pattern.forEach(r=>counts[r]++);const rows=[];let pos=0;for(let r=0;r<rails;r++){rows.push(s.slice(pos,pos+counts[r]).split(''));pos+=counts[r];}
 const idx=Array(rails).fill(0);return pattern.map(r=>rows[r][idx[r]++]).join('');}
export async function aesEncryptNote(text,password){const salt=crypto.getRandomValues(new Uint8Array(16));const iv=crypto.getRandomValues(new Uint8Array(12));
 const keyMaterial=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveKey']);
 const key=await crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:150000,hash:'SHA-256'},keyMaterial,{name:'AES-GCM',length:256},false,['encrypt']);
 const ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,enc.encode(text)));
 return 'LAZERNOTE1.'+[salt,iv,ct].map(bytesToBase64).join('.');}
export async function aesDecryptNote(payload,password){const parts=String(payload).trim().split('.');if(parts[0]!=='LAZERNOTE1'||parts.length!==4)throw new Error('Not a LAZERNOTE1 encrypted note.');
 const dec=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));const[salt,iv,ct]=parts.slice(1).map(dec);
 const keyMaterial=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveKey']);
 const key=await crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:150000,hash:'SHA-256'},keyMaterial,{name:'AES-GCM',length:256},false,['decrypt']);
 return new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv},key,ct));}
export function moonPhase(date=new Date()){const synodic=29.53058867;const known=Date.UTC(2000,0,6,18,14);const age=((date.getTime()-known)/864e5)%synodic;const a=age<0?age+synodic:age;
 const illum=(1-Math.cos(2*Math.PI*a/synodic))/2;const names=['New moon','Waxing crescent','First quarter','Waxing gibbous','Full moon','Waning gibbous','Last quarter','Waning crescent'];
 return{ageDays:a,illumination:illum,name:names[Math.floor(((a/synodic)*8)+0.5)%8]};}
export function telescopeCalc({apertureMm=130,focalMm=650,eyepieceMm=25,weightKg=70}={}){const mag=focalMm/eyepieceMm;const fRatio=focalMm/apertureMm;const maxUseful=apertureMm*2;
 const planets={Mercury:0.38,Venus:0.91,Mars:0.38,Jupiter:2.53,Saturn:1.07,Uranus:0.89,Neptune:1.14,Moon:0.17};
 return{magnification:mag,fRatio,maxUsefulMagnification:maxUseful,exitPupilMm:apertureMm/mag,weights:Object.fromEntries(Object.entries(planets).map(([k,v])=>[k,weightKg*v]))};}
export function bloodCompatibility(group){const canReceive={'O-':['O-'],'O+':['O-','O+'],'A-':['O-','A-'],'A+':['O-','O+','A-','A+'],'B-':['O-','B-'],'B+':['O-','O+','B-','B+'],'AB-':['O-','A-','B-','AB-'],'AB+':['O-','O+','A-','A+','B-','B+','AB-','AB+']};
 const canDonateTo=Object.keys(canReceive).filter(g=>canReceive[g].includes(group));return{group,canReceiveFrom:canReceive[group]||[],canDonateTo};}
export function bmiBsa({weightKg=70,heightCm=175}={}){const m=heightCm/100;const bmi=weightKg/(m*m);const bsa=Math.sqrt(heightCm*weightKg/3600);
 const cat=bmi<18.5?'Underweight range':bmi<25?'Healthy range':bmi<30?'Overweight range':'Obese range';
 return{bmi,bsa,category:cat,healthyMinKg:18.5*m*m,healthyMaxKg:24.9*m*m};}
export function dilutionCalc({c1=1,v1=10,c2=0.1,moles=0.5,litres=1,halfLifeHours=6,elapsedHours=12,initial=100}={}){const v2=c2>0?c1*v1/c2:NaN;
 return{finalVolume:v2,solventToAdd:v2-v1,molarity:litres>0?moles/litres:NaN,remaining:initial*Math.pow(0.5,elapsedHours/halfLifeHours),halfLives:elapsedHours/halfLifeHours};}
export function beamCalc({spanM=4,loadKg=200,widthMm=50,depthMm=150}={}){const forceN=loadKg*9.81;const moment=forceN*spanM/4;const sectionModulus=(widthMm/1000)*(depthMm/1000)**2/6;
 const stressMPa=moment/sectionModulus/1e6;return{forceN,bendingMomentNm:moment,sectionModulusM3:sectionModulus,stressMPa,note:'Simply-supported beam, centre point load. Get a structural engineer for anything load-bearing.'};}
export function pipeCalc({diameterMm=25,flowLitresMin=20}={}){const area=Math.PI*(diameterMm/2000)**2;const flowM3s=flowLitresMin/1000/60;return{areaM2:area,velocityMs:flowM3s/area,flowLitresMin};}
export function roomLayout(roomW=4,roomL=3,itemsText='Sofa 2 x 0.9\nTable 1.2 x 0.8\nShelf 1 x 0.3'){const items=String(itemsText).split(/\n/).map(s=>s.trim()).filter(Boolean).map(line=>{const m=line.match(/^(.*?)\s+([\d.]+)\s*x\s*([\d.]+)$/i);return m?{name:m[1],w:Number(m[2]),l:Number(m[3])}:null;}).filter(Boolean);
 const roomArea=roomW*roomL;const used=items.reduce((s,i)=>s+i.w*i.l,0);
 const scale=100;let x=0,y=0,rowH=0;const placed=items.map(i=>{if(x+i.w>roomW){x=0;y+=rowH;rowH=0;}const p={...i,x,y};x+=i.w;rowH=Math.max(rowH,i.l);return p;});
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${roomW*scale}" height="${roomL*scale}" viewBox="0 0 ${roomW*scale} ${roomL*scale}"><rect width="100%" height="100%" fill="#0b1512" stroke="#22c55e"/>${placed.map(p=>`<rect x="${p.x*scale+2}" y="${p.y*scale+2}" width="${p.w*scale-4}" height="${p.l*scale-4}" fill="#14532d" stroke="#22c55e"/><text x="${p.x*scale+8}" y="${p.y*scale+20}" fill="#e7fff1" font-family="Arial" font-size="13">${esc(p.name)}</text>`).join('')}</svg>`;
 return{items,roomArea,usedArea:used,freeArea:roomArea-used,usedPct:used/roomArea*100,svg};}
export function asciiFromPixels(pixels,width,chars=' .:-=+*#%@'){const rows=[];for(let y=0;y<pixels.length/width;y++){let row='';for(let x=0;x<width;x++){const v=pixels[y*width+x];row+=chars[Math.min(chars.length-1,Math.floor(v/256*chars.length))];}rows.push(row);}return rows.join('\n');}
export function cssAnimation({name='float',duration=2,from='translateY(0)',to='translateY(-12px)',easing='ease-in-out'}={}){const safe=String(name).replace(/[^a-z0-9-]/gi,'')||'anim';
 return `@keyframes ${safe} {\n  from { transform: ${from}; }\n  to { transform: ${to}; }\n}\n.${safe} {\n  animation: ${safe} ${duration}s ${easing} infinite alternate;\n}\n@media (prefers-reduced-motion: reduce) {\n  .${safe} { animation: none; }\n}`;}
export function svgAnimation({duration=3,shape='circle',color='#22c55e'}={}){const el=shape==='rect'?`<rect x="70" y="70" width="60" height="60" rx="12" fill="${color}"><animateTransform attributeName="transform" type="rotate" from="0 100 100" to="360 100 100" dur="${duration}s" repeatCount="indefinite"/></rect>`
 :`<circle cx="100" cy="60" r="28" fill="${color}"><animate attributeName="cy" values="60;140;60" dur="${duration}s" repeatCount="indefinite"/></circle>`;
 return `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200"><rect width="200" height="200" fill="#071018"/>${el}</svg>`;}
export function noiseSvg(size=400,opacity=0.5,seed=7){let s=seed;const rnd=()=>{s=(s*1103515245+12345)%2147483648;return s/2147483648;};let rects='';
 for(let i=0;i<900;i++){const g=Math.floor(rnd()*255);rects+=`<rect x="${Math.floor(rnd()*size)}" y="${Math.floor(rnd()*size)}" width="3" height="3" fill="rgb(${g},${g},${g})" opacity="${opacity}"/>`;}
 return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="100%" height="100%" fill="#071018"/>${rects}</svg>`;}
export const FONT_PAIRS=[['Georgia (headings) + Arial (body)','Classic, readable everywhere'],['Verdana + Verdana','Maximum legibility, accessibility-first'],['Courier New + Arial','Techy headings, clean body'],['Arial Black + Arial','Bold poster headings'],['Times New Roman + Verdana','Editorial headings, clear body']];
export function logoConcepts(name='LAZER'){const clean=String(name).trim()||'LAZER';const initial=clean[0].toUpperCase();
 return[`${initial} in a rounded square — app-icon style`,`>_ ${clean} — terminal prompt mark`,`${clean} with the last letter in accent green`,`${initial} monogram in a circle — badge style`,`${clean} stacked over a thin rule — minimal wordmark`];}

const M={
'pbkdf2-key-derivation':(r,h,u)=>{r.innerHTML=intro('Derive a key from a password with PBKDF2 (WebCrypto, on-device). Higher iterations are slower for attackers and for you. For password storage prefer Argon2/bcrypt on a server; this is for key derivation and learning.')+textIn(u,'pw','Password','correct horse battery staple')+textIn(u,'salt','Salt','lazer-salt')+numIn(u,'iter','Iterations',100000)+selectIn(u,'hash','Hash',[['SHA-256','SHA-256'],['SHA-512','SHA-512'],['SHA-1','SHA-1 (legacy)']],'SHA-256')+`<div class="row"><button type="button" class="btn btn-primary" data-action="go">Derive key</button></div>`+outputBox(u,'Derived key',7,'pbkdf2.txt');
 let alive=true;q(r,'[data-action="go"]').addEventListener('click',async()=>{setOutput(r,'Deriving…');try{const out=await pbkdf2Derive(val(r,'pw'),val(r,'salt'),Math.min(2000000,Math.max(1,num(r,'iter')||100000)),val(r,'hash'));if(alive)setOutput(r,`Hex:\n${bytesToHex(out)}\n\nBase64:\n${bytesToBase64(out)}`);}catch(e){if(alive)setOutput(r,'Error: '+e.message);}});return()=>{alive=false;};},
'ssh-key-fingerprint':(r,h,u)=>{r.innerHTML=intro('Paste an OpenSSH public key line to see its SHA256 fingerprint — the same fingerprint ssh-keygen shows — plus algorithm and comment. Public keys only; never paste a private key anywhere.')+areaIn(u,'key','Public key','ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOMqqnkVzrm0SdG6UOoqKLsabgH5C9okWi0dh2l9GKJl user@host',4)+`<div class="row"><button type="button" class="btn btn-primary" data-action="go">Fingerprint</button></div>`+outputBox(u,'Fingerprint',7,'ssh-fingerprint.txt');
 let alive=true;const go=async()=>{const x=await sshFingerprint(val(r,'key'));if(!alive)return;setOutput(r,x.error||`Type: ${x.type}\nAlgorithm in blob: ${x.algo||'—'}\nComment: ${x.comment||'—'}\nFingerprint: ${x.sha256}`);};
 q(r,'[data-action="go"]').addEventListener('click',go);go();return()=>{alive=false;};},
'rail-fence-atbash-ciphers':(r,h,u)=>simple(r,u,'Classic ciphers for learning and puzzles — rail fence transposition and Atbash substitution. These are NOT secure encryption; use the AES tool for real secrets.',areaIn(u,'paste','Text','WE ARE DISCOVERED FLEE AT ONCE',4)+numIn(u,'rails','Rails',3)+selectIn(u,'mode','Mode',[['enc','Encode'],['dec','Decode']],'enc'),()=>{const rails=Math.min(10,Math.max(2,num(r,'rails')||3));
 return `Rail fence (${rails} rails, ${val(r,'mode')==='enc'?'encoded':'decoded'}):\n${railFence(val(r,'paste'),rails,val(r,'mode')==='dec')}\n\nAtbash:\n${atbash(val(r,'paste'))}`;},'ciphers.txt'),
'encrypted-note-aes':(r,h,u)=>{r.innerHTML=intro('Encrypt a note with AES-256-GCM and a password (PBKDF2, 150k iterations), entirely on this device. Share the LAZERNOTE1 text anywhere; only the password opens it. Forgotten passwords cannot be recovered.')+areaIn(u,'note','Note / encrypted text','Meet at the usual place at 7.',5)+textIn(u,'pw','Password','')+`<div class="row"><button type="button" class="btn btn-primary" data-action="enc">Encrypt</button><button type="button" class="btn btn-ghost" data-action="dec">Decrypt</button></div>`+outputBox(u,'Result',8,'encrypted-note.txt');
 let alive=true;
 q(r,'[data-action="enc"]').addEventListener('click',async()=>{if(!val(r,'pw')){setOutput(r,'Enter a password first.');return;}try{const out=await aesEncryptNote(val(r,'note'),val(r,'pw'));if(alive)setOutput(r,out);}catch(e){if(alive)setOutput(r,'Error: '+e.message);}});
 q(r,'[data-action="dec"]').addEventListener('click',async()=>{try{const out=await aesDecryptNote(val(r,'note'),val(r,'pw'));if(alive)setOutput(r,out);}catch{if(alive)setOutput(r,'Could not decrypt — wrong password or damaged text.');}});
 return()=>{alive=false;};},
'astronomy-moon-telescope':(r,h,u)=>simple(r,u,'Moon phase for today, telescope magnification and limits, and what you would weigh on other worlds. Approximate astronomy for planning a night outside.',numIn(u,'ap','Telescope aperture (mm)',130)+numIn(u,'fl','Focal length (mm)',650)+numIn(u,'ep','Eyepiece (mm)',25)+numIn(u,'kg','Your weight (kg)',70),()=>{const moon=moonPhase();const t=telescopeCalc({apertureMm:num(r,'ap'),focalMm:num(r,'fl'),eyepieceMm:num(r,'ep'),weightKg:num(r,'kg')});
 return `Moon tonight: ${moon.name}, ${fmt(moon.illumination*100,3)}% lit, age ${fmt(moon.ageDays,3)} days.\n\nTelescope: magnification ${fmt(t.magnification,4)}× · f/${fmt(t.fRatio,3)} · exit pupil ${fmt(t.exitPupilMm,3)} mm\nMaximum useful magnification: about ${fmt(t.maxUsefulMagnification,4)}×\n\nYour weight elsewhere:\n`+Object.entries(t.weights).map(([k,v])=>`- ${k}: ${fmt(v,4)} kg`).join('\n');},'astronomy.txt'),
'blood-group-bmi-bsa':(r,h,u)=>simple(r,u,'Blood group compatibility reference plus BMI and body surface area. Education only — transfusion decisions belong to medical professionals, and BMI is a rough population measure.',selectIn(u,'group','Blood group',['O-','O+','A-','A+','B-','B+','AB-','AB+'].map(g=>[g,g]),'O+')+numIn(u,'kg','Weight (kg)',70)+numIn(u,'cm','Height (cm)',175),()=>{const b=bloodCompatibility(val(r,'group'));const x=bmiBsa({weightKg:num(r,'kg'),heightCm:num(r,'cm')});
 return `${b.group} can receive red cells from: ${b.canReceiveFrom.join(', ')}\n${b.group} can donate red cells to: ${b.canDonateTo.join(', ')}\n\nBMI: ${fmt(x.bmi,3)} (${x.category})\nBody surface area: ${fmt(x.bsa,3)} m²\nHealthy-range weight for this height: about ${fmt(x.healthyMinKg,3)}–${fmt(x.healthyMaxKg,3)} kg`;},'blood-bmi.txt'),
'dilution-molarity-half-life':(r,h,u)=>simple(r,u,'Lab maths in one place: dilution (C1V1 = C2V2), molarity, and radioactive/decay half-life remaining amount.',numIn(u,'c1','Starting concentration C1',1)+numIn(u,'v1','Starting volume V1',10)+numIn(u,'c2','Target concentration C2',0.1)+numIn(u,'moles','Moles of solute',0.5)+numIn(u,'litres','Solution volume (litres)',1)+numIn(u,'hl','Half-life (hours)',6)+numIn(u,'elapsed','Elapsed time (hours)',12)+numIn(u,'initial','Starting amount',100),()=>{const x=dilutionCalc({c1:num(r,'c1'),v1:num(r,'v1'),c2:num(r,'c2'),moles:num(r,'moles'),litres:num(r,'litres'),halfLifeHours:num(r,'hl')||6,elapsedHours:num(r,'elapsed'),initial:num(r,'initial')});
 return `Dilution: make up to ${fmt(x.finalVolume,4)} total volume (add ${fmt(x.solventToAdd,4)} solvent).\nMolarity: ${fmt(x.molarity,4)} mol/L\nHalf-life: after ${fmt(x.halfLives,3)} half-lives, about ${fmt(x.remaining,4)} remains.`;},'lab-maths.txt'),
'beam-pipe-calculator':(r,h,u)=>simple(r,u,'Quick construction estimates: bending stress in a simply-supported beam with a centre load, and water velocity in a pipe. Estimates only — structural work needs a qualified engineer.',numIn(u,'span','Beam span (m)',4)+numIn(u,'load','Centre load (kg)',200)+numIn(u,'bw','Beam width (mm)',50)+numIn(u,'bd','Beam depth (mm)',150)+numIn(u,'dia','Pipe inside diameter (mm)',25)+numIn(u,'flow','Flow (litres/min)',20),()=>{const b=beamCalc({spanM:num(r,'span'),loadKg:num(r,'load'),widthMm:num(r,'bw'),depthMm:num(r,'bd')});const p=pipeCalc({diameterMm:num(r,'dia'),flowLitresMin:num(r,'flow')});
 return `Beam: load ${fmt(b.forceN,5)} N · bending moment ${fmt(b.bendingMomentNm,5)} N·m\nBending stress: about ${fmt(b.stressMPa,4)} MPa\n${b.note}\n\nPipe: area ${fmt(p.areaM2*10000,4)} cm² · water velocity ${fmt(p.velocityMs,3)} m/s at ${p.flowLitresMin} L/min.`;},'beam-pipe.txt'),
'room-layout-planner':(r,h,u)=>simple(r,u,'Sketch a room layout to scale: room size in metres, furniture as Name width x length per line. Download the SVG plan from the result box.',numIn(u,'rw','Room width (m)',4)+numIn(u,'rl','Room length (m)',3)+areaIn(u,'items','Furniture (Name w x l in metres)','Sofa 2 x 0.9\nTable 1.2 x 0.8\nShelf 1 x 0.3',6),()=>{const x=roomLayout(num(r,'rw')||4,num(r,'rl')||3,val(r,'items'));
 return `Room: ${fmt(x.roomArea,3)} m² · Furniture footprint: ${fmt(x.usedArea,3)} m² (${fmt(x.usedPct,3)}%) · Free floor: ${fmt(x.freeArea,3)} m²\n\nSVG plan:\n${x.svg}`;},'room-layout.svg'),
'ascii-image-converter':(r,h,u)=>{r.innerHTML=intro('Turn a picture into ASCII art on this device. Pick an image; it is scaled down and mapped to characters by brightness. Nothing is uploaded.')+field(u,'file','Image file',`<input id="${u}-file" class="input" data-file type="file" accept="image/*">`)+numIn(u,'width','Width (characters)',80)+outputBox(u,'ASCII art',16,'ascii-art.txt');
 let alive=true;const input=q(r,'[data-file]');
 input.addEventListener('change',()=>{const file=input.files?.[0];if(!file)return;const url=URL.createObjectURL(file);const img=new Image();
  img.onload=()=>{URL.revokeObjectURL(url);if(!alive)return;const w=Math.min(200,Math.max(10,num(r,'width')||80));const hgt=Math.max(1,Math.round(img.height/img.width*w*0.5));
   const cv=document.createElement('canvas');cv.width=w;cv.height=hgt;const ctx=cv.getContext('2d');ctx.drawImage(img,0,0,w,hgt);
   const data=ctx.getImageData(0,0,w,hgt).data;const pixels=[];for(let i=0;i<data.length;i+=4)pixels.push(0.2126*data[i]+0.7152*data[i+1]+0.0722*data[i+2]);
   setOutput(r,asciiFromPixels(pixels,w));};
  img.onerror=()=>{URL.revokeObjectURL(url);if(alive)setOutput(r,'Could not read that image.');};img.src=url;});
 setOutput(r,'Pick an image to convert.');return()=>{alive=false;};},
'css-svg-animation-generator':(r,h,u)=>simple(r,u,'Generate a small CSS keyframe animation (with reduced-motion respect built in) or a self-animating SVG. Copy, paste, done.',textIn(u,'name','Animation name','float')+numIn(u,'dur','Duration (seconds)',2)+selectIn(u,'kind','Type',[['css','CSS keyframes'],['svg','Animated SVG']],'css')+selectIn(u,'shape','SVG shape',[['circle','Bouncing circle'],['rect','Rotating square']],'circle'),()=>val(r,'kind')==='svg'?svgAnimation({duration:num(r,'dur')||2,shape:val(r,'shape')}):cssAnimation({name:val(r,'name'),duration:num(r,'dur')||2}),'animation.txt'),
'noise-logo-font-generator':(r,h,u)=>simple(r,u,'Creative starters: a noise-texture SVG, logo concept directions for a name, and font pairings that work with system fonts — no downloads needed.',textIn(u,'name','Brand name','LAZER')+numIn(u,'size','Noise texture size (px)',400)+numIn(u,'seed','Noise seed',7),()=>`Logo concepts for ${val(r,'name')}:\n`+logoConcepts(val(r,'name')).map(c=>`- ${c}`).join('\n')+'\n\nFont pairings:\n'+FONT_PAIRS.map(([p,note])=>`- ${p} — ${note}`).join('\n')+`\n\nNoise texture SVG:\n${noiseSvg(Math.min(1200,Math.max(50,num(r,'size')||400)),0.5,num(r,'seed')||7)}`,'creative-starters.txt'),
};
export const mountCatY=makeMount(M,'y');
