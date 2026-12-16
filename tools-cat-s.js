// Category S tools (256-267) Specialist & Everyday Life. Clean-room; all local.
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
const btn=(a,l,p=false)=>`<button type="button" class="btn ${p?'btn-primary':'btn-ghost'}" data-action="${a}">${esc(l)}</button>`;
const btnRow=(b)=>`<div class="row">${b}</div>`;
const outputBox=(uid,label='Result (copy / download)',rows=8,fn='result.txt')=>field(uid,'output',label,`<textarea id="${uid}-output" class="textarea output" data-output data-filename="${esc(fn)}" rows="${rows}" readonly aria-live="polite" spellcheck="false"></textarea>`);
const previewBox=(label)=>`<div class="field"><label>${esc(label)}</label><div data-preview aria-live="polite"></div></div>`;
const intro=(t)=>`<p class="muted">${esc(t)}</p>`;
const setOutput=(r,t)=>{const o=q(r,'[data-output]');if(o)o.value=String(t??'');};
const setPreview=(r,h)=>{const b=q(r,'[data-preview]');if(b)b.innerHTML=h;};
function onInput(r,fn){qa(r,'[data-field]').forEach(el=>{el.addEventListener('input',fn);el.addEventListener('change',fn);});}
function onAction(r,a,fn){q(r,`[data-action="${a}"]`)?.addEventListener('click',fn);}
const fmt=(x,d=6)=>{if(!Number.isFinite(x))return '—';const v=Number(x.toPrecision(d));return String(v);};
function makeMount(MOUNTERS,cat){return function(id,root,helpers={}){const h={setStatus:()=>{},...(helpers||{})};if(!root||typeof root!=='object')return()=>{};const m=MOUNTERS[id];if(!m){root.innerHTML=`<p class="error">Unknown tool: ${esc(id)}</p>`;return()=>{};}mountSeq+=1;const uid=`cat-${cat}-${mountSeq}`;root.dataset.toolId=id;try{m(root,h,uid);h.setStatus('Live — runs entirely on this device. Nothing is uploaded.','ok');}catch(e){root.innerHTML=`<p class="error">This tool failed to start (${esc(e?.message||e)}).</p>`;}return()=>{root.innerHTML='';};};}

function simple(root,uid,introText,fields,run,file){
 root.innerHTML=intro(introText)+fields+outputBox(uid,'Result (copy / download)',9,file);
 const go=()=>setOutput(root,run());
 onInput(root,go);go();
}

export const CAT_S_IDS=['coffee-brewing-ratio','sourdough-bread-calculator','oven-temperature-converter','pet-age-feeding-calculator','aquarium-volume-stocking','clothing-shoe-size-converter','reading-ruler-accessibility','emergency-checklist-card','adb-fastboot-command-generator','aviation-crosswind-density','dna-codon-translator','pixel-art-editor'];
export function coffeeRatio(coffeeG,ratio=16){
 coffeeG=+coffeeG;ratio=+ratio;
 if(!(coffeeG>0&&ratio>0))return{error:'Enter coffee grams and a ratio.'};
 return{water:coffeeG*ratio,coffeeFor500:500/ratio};
}
export function sourdough(flourG,hydrationPct,starterPct=20,saltPct=2){
 flourG=+flourG;hydrationPct=+hydrationPct;
 if(!(flourG>0&&hydrationPct>0))return{error:'Enter flour weight and hydration.'};
 const starter=flourG*starterPct/100;
 return{water:flourG*hydrationPct/100,starter,salt:flourG*saltPct/100,total:flourG+flourG*hydrationPct/100+starter+flourG*saltPct/100};
}
export function ovenTemp(celsius){
 celsius=+celsius; if(!Number.isFinite(celsius))return{error:'Enter a temperature.'};
 const table=[[120,'1/2'],[140,'1'],[150,'2'],[170,'3'],[180,'4'],[190,'5'],[200,'6'],[220,'7'],[230,'8'],[240,'9'],[260,'10']];
 const gas=table.reduce((best,t)=>Math.abs(t[0]-celsius)<Math.abs(best[0]-celsius)?t:best,table[0])[1];
 return{fahrenheit:celsius*9/5+32,fan:celsius-20,gasMark:celsius<110?'below 1/2 (very low)':gas};
}
export function petAge(species,years){
 years=+years; if(!(years>=0))return{error:'Enter age in years.'};
 let human;
 if(species==='cat')human=years<=1?15*years:years<=2?15+9*(years-1):24+4*(years-2);
 else human=years<=1?15*years:years<=2?15+9*(years-1):24+5*(years-2);
 return{human};
}
export function petFood(weightKg,activity=1){
 weightKg=+weightKg; if(!(weightKg>0))return{error:'Enter pet weight in kg.'};
 // Rough dry-food guide: ~2% body weight, scaled by activity. Labelled estimate.
 return{gramsPerDay:weightKg*1000*0.02*(+activity||1)};
}
export function aquarium(lengthCm,widthCm,heightCm){
 const l=+lengthCm,w=+widthCm,h=+heightCm;
 if(![l,w,h].every(x=>x>0))return{error:'Enter tank dimensions in cm.'};
 const litres=l*w*h/1000;
 return{litres,gallons:litres/4.546,waterChange25:litres*0.25,heaterWatts:Math.ceil(litres)};
}
export const SHOE_SIZES=[[3,35.5,4],[4,36.5,5],[5,38,6],[6,39,7],[7,40.5,8],[8,42,9],[9,43,10],[10,44.5,11],[11,46,12],[12,47.5,13]];
export function shoeConvert(uk){
 const row=SHOE_SIZES.find(r=>r[0]===Math.round(+uk));
 return row?{uk:row[0],eu:row[1],usMen:row[2]}:{error:'UK sizes 3–12 in this table.'};
}
export function readingLines(text,wordsPerLine=8){
 const words=String(text||'').trim().split(/\s+/).filter(Boolean);
 const lines=[];
 for(let i=0;i<words.length;i+=wordsPerLine)lines.push(words.slice(i,i+wordsPerLine).join(' '));
 return lines;
}
export function emergencyCard(name,phone,contact,medical){
 return ['🚨 EMERGENCY CARD','Name: '+(name||'—'),'My phone: '+(phone||'—'),'Emergency contact: '+(contact||'—'),'Medical notes: '+(medical||'—'),'In an emergency call 999 (UK) / 112 (Europe).'].join('\n');
}
export function adbCommand(action,pkg=''){
 const p=String(pkg||'').trim()||'com.example.app';
 const cmds={devices:'adb devices',install:'adb install -r app.apk',uninstall:'adb uninstall '+p,clear:'adb shell pm clear '+p,logcat:'adb logcat *:E',screenshot:'adb exec-out screencap -p > screen.png',reboot:'adb reboot',bootloader:'adb reboot bootloader',fastbootDevices:'fastboot devices',fastbootReboot:'fastboot reboot'};
 return cmds[action]||cmds.devices;
}
export function crosswind(windSpeed,windDir,runwayHeading){
 const angle=((+windDir)-(+runwayHeading))*Math.PI/180;
 return{crosswind:Math.abs(+windSpeed*Math.sin(angle)),headwind:+windSpeed*Math.cos(angle)};
}
export function densityAltitude(pressureAltFt,oatC){
 const isa=15-1.98*(+pressureAltFt)/1000;
 return{isa,densityAlt:+pressureAltFt+120*((+oatC)-isa)};
}
const CODONS={TTT:'F',TTC:'F',TTA:'L',TTG:'L',CTT:'L',CTC:'L',CTA:'L',CTG:'L',ATT:'I',ATC:'I',ATA:'I',ATG:'M',GTT:'V',GTC:'V',GTA:'V',GTG:'V',TCT:'S',TCC:'S',TCA:'S',TCG:'S',CCT:'P',CCC:'P',CCA:'P',CCG:'P',ACT:'T',ACC:'T',ACA:'T',ACG:'T',GCT:'A',GCC:'A',GCA:'A',GCG:'A',TAT:'Y',TAC:'Y',TAA:'*',TAG:'*',CAT:'H',CAC:'H',CAA:'Q',CAG:'Q',AAT:'N',AAC:'N',AAA:'K',AAG:'K',GAT:'D',GAC:'D',GAA:'E',GAG:'E',TGT:'C',TGC:'C',TGA:'*',TGG:'W',CGT:'R',CGC:'R',CGA:'R',CGG:'R',AGT:'S',AGC:'S',AGA:'R',AGG:'R',GGT:'G',GGC:'G',GGA:'G',GGG:'G'};
export function dnaTools(seq){
 const s=String(seq||'').toUpperCase().replace(/[^ACGTU]/g,'').replace(/U/g,'T');
 if(!s)return{error:'Enter a DNA sequence using A, C, G, T.'};
 const comp={A:'T',T:'A',C:'G',G:'C'};
 const revComp=s.split('').reverse().map(b=>comp[b]).join('');
 let protein='';
 for(let i=0;i+2<s.length;i+=3)protein+=CODONS[s.slice(i,i+3)]||'?';
 const gc=(s.match(/[GC]/g)||[]).length/s.length*100;
 return{length:s.length,gc,revComp,rna:s.replace(/T/g,'U'),protein};
}
export function pixelGrid(size=16){return Array.from({length:size*size},()=>0);}
const M={
'coffee-brewing-ratio':(r,h,u)=>simple(r,u,'Coffee-to-water ratio for filter, cafetière or pour-over. 1:16 is a good starting point; adjust to taste.',
 numIn(u,'g','Coffee (grams)',30)+numIn(u,'ratio','Ratio (water per 1g coffee)',16),
 ()=>{const x=coffeeRatio(num(r,'g'),num(r,'ratio'));return x.error||`Water needed: ${fmt(x.water)} g/ml\nFor 500ml water use ${fmt(x.coffeeFor500)} g coffee.`;},'coffee.txt'),
'sourdough-bread-calculator':(r,h,u)=>simple(r,u,'Baker percentages for sourdough: water, starter and salt from flour weight and hydration.',
 numIn(u,'flour','Flour (grams)',500)+numIn(u,'hyd','Hydration (%)',70)+numIn(u,'starter','Starter (%)',20)+numIn(u,'salt','Salt (%)',2),
 ()=>{const x=sourdough(num(r,'flour'),num(r,'hyd'),num(r,'starter'),num(r,'salt'));return x.error||`Water: ${fmt(x.water)} g\nStarter: ${fmt(x.starter)} g\nSalt: ${fmt(x.salt)} g\nTotal dough: ${fmt(x.total)} g`;},'sourdough.txt'),
'oven-temperature-converter':(r,h,u)=>simple(r,u,'Convert oven temperatures between Celsius, fan, Fahrenheit and gas mark.',
 numIn(u,'c','Temperature (°C, conventional)',180),
 ()=>{const x=ovenTemp(num(r,'c'));return x.error||`${fmt(num(r,'c'))}°C conventional = ${fmt(x.fan)}°C fan = ${fmt(x.fahrenheit)}°F = Gas Mark ${x.gasMark}`;},'oven.txt'),
'pet-age-feeding-calculator':(r,h,u)=>simple(r,u,'Dog or cat age in human years (modern non-linear estimate) plus a rough daily dry-food guide. Your vet knows best.',
 selectIn(u,'sp','Pet',[['dog','Dog'],['cat','Cat']],'dog')+numIn(u,'age','Age (years)',5)+numIn(u,'w','Weight (kg)',15)+selectIn(u,'act','Activity',[['0.8','Calm / senior'],['1','Normal'],['1.2','Very active']],'1'),
 ()=>{const a=petAge(val(r,'sp'),num(r,'age')),f=petFood(num(r,'w'),num(r,'act'));return a.error||f.error||`Human-age equivalent: about ${fmt(a.human)} years\nRough dry food: about ${fmt(f.gramsPerDay)} g per day (check the packet and your vet).`;},'pet.txt'),
'aquarium-volume-stocking':(r,h,u)=>simple(r,u,'Tank volume, 25 percent water-change amount and a heater wattage guide from tank dimensions.',
 numIn(u,'l','Length (cm)',80)+numIn(u,'w','Width (cm)',35)+numIn(u,'h','Height (cm)',40),
 ()=>{const x=aquarium(num(r,'l'),num(r,'w'),num(r,'h'));return x.error||`Volume: ${fmt(x.litres)} litres (${fmt(x.gallons)} UK gallons)\n25% water change: ${fmt(x.waterChange25)} litres\nHeater guide: about ${x.heaterWatts}W\nStock slowly — research each species.`;},'aquarium.txt'),
'clothing-shoe-size-converter':(r,h,u)=>simple(r,u,'Shoe sizes UK to EU and US men, plus a quick clothing size guide. Brands vary — always check the label.',
 numIn(u,'uk','UK shoe size',9),
 ()=>{const x=shoeConvert(num(r,'uk'));return x.error||`UK ${x.uk} = EU ${x.eu} = US men ${x.usMen}\n\nClothing guide (women): UK 8=EU 36=US 4 · UK 10=EU 38=US 6 · UK 12=EU 40=US 8 · UK 14=EU 42=US 10 · UK 16=EU 44=US 12\nClothing guide (men chest): S 34-36" · M 38-40" · L 42-44" · XL 46-48"`;},'sizes.txt'),
'reading-ruler-accessibility':(r,h,u)=>simple(r,u,'Paste text and read it in short, spaced lines — easier tracking for dyslexia and tired eyes. Nothing leaves your device.',
 areaIn(u,'text','Your text','The quick brown fox jumps over the lazy dog. Reading in short lines with generous spacing can make long text much easier to follow.',6)+numIn(u,'wpl','Words per line',6),
 ()=>readingLines(val(r,'text'),Math.max(2,Math.min(20,num(r,'wpl')||6))).join('\n\n'),'reading.txt'),
'emergency-checklist-card':(r,h,u)=>simple(r,u,'An emergency contact card to copy, print or screenshot, plus a basic readiness checklist.',
 textIn(u,'name','Your name','')+textIn(u,'phone','Your phone','')+textIn(u,'contact','Emergency contact (name + number)','')+textIn(u,'medical','Allergies / medication / conditions',''),
 ()=>emergencyCard(val(r,'name'),val(r,'phone'),val(r,'contact'),val(r,'medical'))+'\n\n☐ Torch and batteries\n☐ Power bank charged\n☐ Water and long-life food\n☐ First-aid kit\n☐ Copies of key documents\n☐ Cash in small notes','emergency-card.txt'),
'adb-fastboot-command-generator':(r,h,u)=>simple(r,u,'Ready-to-paste ADB and Fastboot commands. This tool only writes the command — it never runs anything or touches your phone.',
 selectIn(u,'action','I want to…',[['devices','List connected devices (ADB)'],['install','Install an APK'],['uninstall','Uninstall an app'],['clear','Clear app data'],['logcat','Show error logs'],['screenshot','Take a screenshot'],['reboot','Reboot phone'],['bootloader','Reboot to bootloader'],['fastbootDevices','List fastboot devices'],['fastbootReboot','Reboot from fastboot']],'devices')+textIn(u,'pkg','App package name (if needed)','com.example.app'),
 ()=>'Run this on your computer:\n\n'+adbCommand(val(r,'action'),val(r,'pkg'))+'\n\n⚠️ Only use commands you understand. Unlocking/flashing can wipe your phone and void warranty.','adb-command.txt'),
'aviation-crosswind-density':(r,h,u)=>simple(r,u,'Crosswind and headwind components for a runway, plus density altitude. For learning and planning — always use official aviation data.',
 numIn(u,'wind','Wind speed (knots)',15)+numIn(u,'wdir','Wind direction (°)',240)+numIn(u,'rwy','Runway heading (°)',270)+numIn(u,'pa','Pressure altitude (ft)',1000)+numIn(u,'oat','Outside air temp (°C)',25),
 ()=>{const c=crosswind(num(r,'wind'),num(r,'wdir'),num(r,'rwy')),d=densityAltitude(num(r,'pa'),num(r,'oat'));return `Crosswind: ${fmt(c.crosswind)} kt\nHeadwind: ${fmt(c.headwind)} kt${c.headwind<0?' (tailwind!)':''}\nISA temp here: ${fmt(d.isa)}°C\nDensity altitude: about ${fmt(d.densityAlt)} ft`;},'aviation.txt'),
'dna-codon-translator':(r,h,u)=>simple(r,u,'DNA sequence tools: length, GC content, reverse complement, RNA and protein translation by codons. Education only.',
 areaIn(u,'seq','DNA sequence (A C G T)','ATGGCCATTGTAATGGGCCGCTGAAAGGGTGCCCGATAG',4),
 ()=>{const x=dnaTools(val(r,'seq'));return x.error||`Length: ${x.length} bases · GC content: ${fmt(x.gc)}%\nReverse complement: ${x.revComp}\nRNA: ${x.rna}\nProtein: ${x.protein}  (* = stop)`;},'dna.txt'),
'pixel-art-editor':(r,h,u)=>{
 const size=16;let colour='#39ff88';const cells=pixelGrid(size);
 r.innerHTML=intro('Tap squares to paint a 16×16 pixel picture. Pick a colour, clear, then download a PNG.')
 +field(u,'colour','Colour',`<input id="${u}-colour" class="input" data-field="colour" type="color" value="#39ff88">`)
 +previewBox('Canvas (tap to paint)')
 +btnRow(btn('clear','Clear')+btn('download','Download PNG',true))
 +outputBox(u,'Status',3,'pixel-art.txt');
 const box=q(r,'[data-preview]');
 const draw=()=>{box.innerHTML='<div style="display:grid;grid-template-columns:repeat(16,1fr);gap:1px;max-width:420px;aspect-ratio:1">'+cells.map((c,i)=>`<button type="button" data-cell="${i}" aria-label="pixel ${i+1}" style="aspect-ratio:1;border:1px solid rgba(128,128,128,.35);background:${c||'transparent'};padding:0;cursor:pointer"></button>`).join('')+'</div>';
  qa(box,'[data-cell]').forEach(b=>b.addEventListener('click',()=>{cells[+b.dataset.cell]=colour;b.style.background=colour;setOutput(r,'Painted pixels: '+cells.filter(Boolean).length+' of 256');}));};
 q(r,'[data-field="colour"]').addEventListener('input',e=>{colour=e.target.value;});
 onAction(r,'clear',()=>{cells.fill(0);draw();setOutput(r,'Cleared. Painted pixels: 0 of 256');});
 onAction(r,'download',()=>{
   try{const cv=document.createElement('canvas');cv.width=cv.height=512;const ctx=cv.getContext('2d');
   cells.forEach((c,i)=>{if(c){ctx.fillStyle=c;ctx.fillRect((i%16)*32,Math.floor(i/16)*32,32,32);}});
   const a=document.createElement('a');a.href=cv.toDataURL('image/png');a.download='pixel-art.png';a.click();
   setOutput(r,'Downloaded pixel-art.png (512×512).');}catch(e){setOutput(r,'Download not available in this browser.');}});
 draw();setOutput(r,'Painted pixels: 0 of 256');
},
};
export const mountCatS=makeMount(M,'s');
