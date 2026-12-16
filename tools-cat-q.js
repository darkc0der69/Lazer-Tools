// Category Q tools (220-227) Science, Engineering & RF. Clean-room
// originals; standard physics constants/formulas. All local.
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

export const CAT_Q_IDS=['ohms-law-power-calculator','resistor-colour-code','led-resistor-calculator','wavelength-frequency-converter','antenna-length-calculator','dbm-power-link-budget','projectile-motion-calculator','orbital-escape-velocity'];
const C=299792458;
export function ohmsLaw(v,i,r){
  v=Number(v);i=Number(i);r=Number(r);
  const known=[v,i,r].filter(x=>Number.isFinite(x)&&x>0).length;
  if(known<2)return{error:'Enter any two of voltage, current and resistance.'};
  if(!(v>0))v=i*r; if(!(i>0))i=v/r; if(!(r>0))r=v/i;
  return{voltage:v,current:i,resistance:r,power:v*i};
}
function mountOhms(root,h,uid){
  root.innerHTML=intro('Enter any two of voltage (V), current (A) and resistance (Ω) — get the third plus power (W). Leave the unknown blank or 0.')
  +numIn(uid,'v','Voltage (V)',12)+numIn(uid,'i','Current (A)',0)+numIn(uid,'r','Resistance (Ω)',47)
  +outputBox(uid,'Result (copy / download)',5,'ohms-law.txt');
  const run=()=>{const r=ohmsLaw(num(root,'v'),num(root,'i'),num(root,'r'));
    setOutput(root,r.error?r.error:`Voltage: ${fmt(r.voltage)} V\nCurrent: ${fmt(r.current)} A (${fmt(r.current*1000)} mA)\nResistance: ${fmt(r.resistance)} Ω\nPower: ${fmt(r.power)} W`);};
  onInput(root,run);run();
}
export const RESISTOR_COLOURS=['black','brown','red','orange','yellow','green','blue','violet','grey','white'];
export function resistorValue(bands){
  const [d1,d2,mult,tol]=bands.map(x=>String(x).toLowerCase());
  const v=(RESISTOR_COLOURS.indexOf(d1)*10+RESISTOR_COLOURS.indexOf(d2))*Math.pow(10,RESISTOR_COLOURS.indexOf(mult));
  const tolerances={brown:1,red:2,green:0.5,blue:0.25,violet:0.1,grey:0.05,gold:5,silver:10,none:20};
  return{ohms:v,tolerance:tolerances[tol]??20};
}
export function formatOhms(v){return v>=1e6?fmt(v/1e6)+' MΩ':v>=1e3?fmt(v/1e3)+' kΩ':fmt(v)+' Ω';}
function mountResistor(root,h,uid){
  const opts=RESISTOR_COLOURS.map((c,i)=>[c,`${c} (${i})`]);
  root.innerHTML=intro('Read a 4-band resistor: two digits, multiplier, tolerance.')
  +selectIn(uid,'d1','Band 1 (digit)',opts,'yellow')+selectIn(uid,'d2','Band 2 (digit)',opts,'violet')
  +selectIn(uid,'mult','Band 3 (multiplier)',opts,'red')
  +selectIn(uid,'tol','Band 4 (tolerance)',[['gold','gold ±5%'],['silver','silver ±10%'],['brown','brown ±1%'],['red','red ±2%'],['none','none ±20%']],'gold')
  +outputBox(uid,'Result (copy / download)',4,'resistor.txt');
  const run=()=>{const r=resistorValue([val(root,'d1'),val(root,'d2'),val(root,'mult'),val(root,'tol')]);
    setOutput(root,`Resistance: ${formatOhms(r.ohms)} ±${r.tolerance}%\nRange: ${formatOhms(r.ohms*(1-r.tolerance/100))} – ${formatOhms(r.ohms*(1+r.tolerance/100))}`);};
  onInput(root,run);run();
}
export function ledResistor(supply,forward,ma){
  supply=Number(supply);forward=Number(forward);ma=Number(ma);
  if(![supply,forward,ma].every(x=>Number.isFinite(x)&&x>0))return{error:'Enter positive supply voltage, LED forward voltage and current.'};
  if(supply<=forward)return{error:'Supply voltage must be higher than the LED forward voltage.'};
  const ohms=(supply-forward)/(ma/1000);
  const standard=[10,12,15,18,22,27,33,39,47,56,68,82,100,120,150,180,220,270,330,390,470,560,680,820,1000];
  const e12=standard.find(x=>x>=ohms)||Math.ceil(ohms);
  return{ohms,power:(supply-forward)*(ma/1000),nearestE12:e12};
}
function mountLed(root,h,uid){
  root.innerHTML=intro('Series resistor for an LED: supply voltage, LED forward voltage (red ≈2V, white/blue ≈3.2V) and desired current.')
  +numIn(uid,'supply','Supply voltage (V)',5)+numIn(uid,'forward','LED forward voltage (V)',2)+numIn(uid,'ma','Current (mA)',20)
  +outputBox(uid,'Result (copy / download)',5,'led-resistor.txt');
  const run=()=>{const r=ledResistor(num(root,'supply'),num(root,'forward'),num(root,'ma'));
    setOutput(root,r.error?r.error:`Resistor: ${fmt(r.ohms)} Ω → use standard ${r.nearestE12} Ω\nResistor power: ${fmt(r.power*1000)} mW (use at least double for safety)`);};
  onInput(root,run);run();
}
export function wavelengthFreq(value,unit){
  value=Number(value);if(!Number.isFinite(value)||value<=0)return{error:'Enter a positive value.'};
  const hz=unit==='hz'?value:unit==='khz'?value*1e3:unit==='mhz'?value*1e6:unit==='ghz'?value*1e9:C/value;
  return{hz,wavelength:C/hz,period:1/hz};
}
function mountWave(root,h,uid){
  root.innerHTML=intro('Convert between frequency and wavelength (speed of light in vacuum).')
  +numIn(uid,'value','Value',100)+selectIn(uid,'unit','Unit',[['hz','Hz'],['khz','kHz'],['mhz','MHz'],['ghz','GHz'],['m','wavelength (m)']],'mhz')
  +outputBox(uid,'Result (copy / download)',5,'wavelength.txt');
  const run=()=>{const r=wavelengthFreq(num(root,'value'),val(root,'unit'));
    setOutput(root,r.error?r.error:`Frequency: ${fmt(r.hz)} Hz (${fmt(r.hz/1e6)} MHz)\nWavelength: ${fmt(r.wavelength)} m (${fmt(r.wavelength*100)} cm)\nPeriod: ${fmt(r.period*1e9)} ns`);};
  onInput(root,run);run();
}
export function antennaLengths(mhz,vf=0.95){
  mhz=Number(mhz);vf=Number(vf);
  if(!Number.isFinite(mhz)||mhz<=0)return{error:'Enter a frequency in MHz.'};
  const lambda=C/(mhz*1e6);
  return{lambda,quarter:lambda/4*vf,half:lambda/2*vf,full:lambda*vf};
}
function mountAntenna(root,h,uid){
  root.innerHTML=intro('Quarter-wave, half-wave dipole and full-wave lengths for a frequency, with velocity factor (wire ≈0.95).')
  +numIn(uid,'mhz','Frequency (MHz)',145)+numIn(uid,'vf','Velocity factor',0.95,'step="0.01" min="0.5" max="1"')
  +outputBox(uid,'Result (copy / download)',6,'antenna.txt');
  const run=()=>{const r=antennaLengths(num(root,'mhz'),num(root,'vf'));
    setOutput(root,r.error?r.error:`Wavelength: ${fmt(r.lambda)} m\nQuarter-wave: ${fmt(r.quarter)} m (${fmt(r.quarter*100)} cm)\nHalf-wave dipole (total): ${fmt(r.half)} m — each leg ${fmt(r.half/2)} m\nFull-wave loop: ${fmt(r.full)} m`);};
  onInput(root,run);run();
}
export function dbmToMw(dbm){return Math.pow(10,Number(dbm)/10);}
export function linkBudget(txDbm,txGain,rxGain,lossDb,sensitivity){
  const rx=Number(txDbm)+Number(txGain)+Number(rxGain)-Number(lossDb);
  return{rxDbm:rx,margin:rx-Number(sensitivity),txMw:dbmToMw(txDbm),rxMw:dbmToMw(rx)};
}
function mountDbm(root,h,uid){
  root.innerHTML=intro('dBm ↔ milliwatts plus a simple RF link budget: transmit power, antenna gains, path/cable loss, receiver sensitivity.')
  +numIn(uid,'tx','Transmit power (dBm)',20)+numIn(uid,'txg','TX antenna gain (dBi)',2)
  +numIn(uid,'rxg','RX antenna gain (dBi)',2)+numIn(uid,'loss','Path + cable loss (dB)',90)
  +numIn(uid,'sens','Receiver sensitivity (dBm)',-90)
  +outputBox(uid,'Result (copy / download)',6,'link-budget.txt');
  const run=()=>{const r=linkBudget(num(root,'tx'),num(root,'txg'),num(root,'rxg'),num(root,'loss'),num(root,'sens'));
    setOutput(root,`TX power: ${fmt(r.txMw)} mW\nReceived: ${fmt(r.rxDbm)} dBm (${fmt(r.rxMw)} mW)\nLink margin: ${fmt(r.margin)} dB ${r.margin>=10?'✅ healthy':r.margin>=0?'⚠️ tight':'❌ below sensitivity'}`);};
  onInput(root,run);run();
}
export function projectile(speed,angle,height=0,g=9.81){
  speed=Number(speed);angle=Number(angle);height=Number(height)||0;
  if(!Number.isFinite(speed)||speed<=0||!Number.isFinite(angle))return{error:'Enter a positive speed and an angle.'};
  const rad=angle*Math.PI/180,vx=speed*Math.cos(rad),vy=speed*Math.sin(rad);
  const time=(vy+Math.sqrt(vy*vy+2*g*height))/g;
  return{range:vx*time,maxHeight:height+vy*vy/(2*g),time,apexTime:vy/g};
}
function mountProjectile(root,h,uid){
  root.innerHTML=intro('Projectile motion without air resistance: range, peak height and flight time.')
  +numIn(uid,'speed','Launch speed (m/s)',20)+numIn(uid,'angle','Angle (degrees)',45)+numIn(uid,'height','Launch height (m)',0)
  +outputBox(uid,'Result (copy / download)',6,'projectile.txt');
  const run=()=>{const r=projectile(num(root,'speed'),num(root,'angle'),num(root,'height'));
    setOutput(root,r.error?r.error:`Range: ${fmt(r.range)} m\nMax height: ${fmt(r.maxHeight)} m\nFlight time: ${fmt(r.time)} s (apex at ${fmt(r.apexTime)} s)`);};
  onInput(root,run);run();
}
export const BODIES={Earth:{mu:3.986004418e14,radius:6371},Moon:{mu:4.9048695e12,radius:1737.4},Mars:{mu:4.282837e13,radius:3389.5},Jupiter:{mu:1.26686534e17,radius:69911}};
export function orbitalVelocity(body,altitudeKm){
  const b=BODIES[body];if(!b)return{error:'Unknown body.'};
  const r=(b.radius+Math.max(0,Number(altitudeKm)||0))*1000;
  const v=Math.sqrt(b.mu/r);
  return{orbital:v,escape:v*Math.SQRT2,period:2*Math.PI*r/v};
}
function mountOrbital(root,h,uid){
  root.innerHTML=intro('Circular-orbit and escape velocity above Earth, Moon, Mars or Jupiter.')
  +selectIn(uid,'body','Body',Object.keys(BODIES).map(k=>[k,k]),'Earth')
  +numIn(uid,'alt','Altitude above surface (km)',400)
  +outputBox(uid,'Result (copy / download)',6,'orbital-velocity.txt');
  const run=()=>{const r=orbitalVelocity(val(root,'body'),num(root,'alt'));
    setOutput(root,r.error?r.error:`Orbital velocity: ${fmt(r.orbital/1000)} km/s (${fmt(r.orbital*3.6)} km/h)\nEscape velocity: ${fmt(r.escape/1000)} km/s\nOrbital period: ${fmt(r.period/60)} minutes`);};
  onInput(root,run);run();
}
const MOUNTERS={'ohms-law-power-calculator':mountOhms,'resistor-colour-code':mountResistor,'led-resistor-calculator':mountLed,'wavelength-frequency-converter':mountWave,'antenna-length-calculator':mountAntenna,'dbm-power-link-budget':mountDbm,'projectile-motion-calculator':mountProjectile,'orbital-escape-velocity':mountOrbital};
export const mountCatQ=makeMount(MOUNTERS,'q');
