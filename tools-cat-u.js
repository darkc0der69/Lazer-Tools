// Category U tools (280-315) Simulators & Electronics/RF. Clean-room; all local.
const esc=(v)=>String(v??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
let mountSeq=0;
const q=(r,s)=>r.querySelector(s); const qa=(r,s)=>[...r.querySelectorAll(s)];
const val=(r,k)=>q(r,`[data-field="${k}"]`)?.value??'';
const num=(r,k)=>Number(val(r,k));
function field(uid,key,label,inner,hint=''){return `<div class="field"><label for="${uid}-${key}">${esc(label)}</label>${inner}`+(hint?`<p class="field-hint">${esc(hint)}</p>`:'')+'</div>';}
const textIn=(uid,key,label,value='',extra='',hint='')=>field(uid,key,label,`<input id="${uid}-${key}" class="input" data-field="${key}" type="text" value="${esc(value)}" ${extra}>`,hint);
const numIn=(uid,key,label,value,extra='',hint='')=>field(uid,key,label,`<input id="${uid}-${key}" class="input" data-field="${key}" type="number" value="${esc(value)}" ${extra}>`,hint);
function selectIn(uid,key,label,options,value){const o=options.map(([v,l])=>`<option value="${esc(v)}"${String(v)===String(value)?' selected':''}>${esc(l)}</option>`).join('');return field(uid,key,label,`<select id="${uid}-${key}" class="select" data-field="${key}">${o}</select>`);}
const btn=(a,l,p=false)=>`<button type="button" class="btn ${p?'btn-primary':'btn-ghost'}" data-action="${a}">${esc(l)}</button>`;
const btnRow=(b)=>`<div class="row">${b}</div>`;
const outputBox=(uid,label='Result (copy / download)',rows=8,fn='result.txt')=>field(uid,'output',label,`<textarea id="${uid}-output" class="textarea output" data-output data-filename="${esc(fn)}" rows="${rows}" readonly aria-live="polite" spellcheck="false"></textarea>`);
const intro=(t)=>`<p class="muted">${esc(t)}</p>`;
const setOutput=(r,t)=>{const o=q(r,'[data-output]');if(o)o.value=String(t??'');};
function onInput(r,fn){qa(r,'[data-field]').forEach(el=>{el.addEventListener('input',fn);el.addEventListener('change',fn);});}
function onAction(r,a,fn){q(r,`[data-action="${a}"]`)?.addEventListener('click',fn);}
const fmt=(x,d=6)=>{if(!Number.isFinite(x))return '—';const v=Number(x.toPrecision(d));return String(v);};
function makeMount(MOUNTERS,cat){return function(id,root,helpers={}){const h={setStatus:()=>{},...(helpers||{})};if(!root||typeof root!=='object')return()=>{};const m=MOUNTERS[id];if(!m){root.innerHTML=`<p class="error">Unknown tool: ${esc(id)}</p>`;return()=>{};}mountSeq+=1;const uid=`cat-${cat}-${mountSeq}`;root.dataset.toolId=id;let cleanup;try{cleanup=m(root,h,uid);h.setStatus('Live — runs entirely on this device. Nothing is uploaded.','ok');}catch(e){root.innerHTML=`<p class="error">This tool failed to start (${esc(e?.message||e)}).</p>`;}return()=>{try{cleanup?.();}catch{}root.innerHTML='';};};}

function simple(root,uid,introText,fields,run,file){
 root.innerHTML=intro(introText)+fields+outputBox(uid,'Result (copy / download)',9,file);
 const go=()=>setOutput(root,run());
 onInput(root,go);go();
}
// --- Simulator helpers: sliders, canvas (DPR capped 1.5), rAF loop that pauses when hidden/paused ---
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
function rangeIn(uid,key,label,min,max,step,value,unit=''){
 return field(uid,key,label,`<input id="${uid}-${key}" class="input" data-field="${key}" type="range" min="${min}" max="${max}" step="${step}" value="${value}" style="width:100%"> <output data-val-for="${key}">${esc(value)}${esc(unit)}</output>`);
}
function wireRangeOutputs(root){
 qa(root,'input[type="range"][data-field]').forEach(el=>{
  const out=q(root,`[data-val-for="${el.dataset.field}"]`);
  const show=()=>{if(out)out.textContent=el.value+(out.dataset.unit||'');};
  if(out){const m=out.textContent.match(/[^0-9.\-]+$/);out.dataset.unit=m?m[0]:'';}
  el.addEventListener('input',show);show();
 });
}
const canvasField=(uid,label,w=640,h=380)=>field(uid,'canvas',label,`<canvas id="${uid}-canvas" data-canvas width="${w}" height="${h}" role="img" aria-label="${esc(label)}" style="width:100%;height:auto;display:block;border:1px solid rgba(128,128,128,.4);border-radius:12px;background:#071018;touch-action:none"></canvas>`);
function setupCanvas(root,w=640,h=380){
 const cv=q(root,'[data-canvas]');const dpr=Math.min(1.5,window.devicePixelRatio||1);
 cv.width=w*dpr;cv.height=h*dpr;const ctx=cv.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);
 return{cv,ctx,w,h};
}
function animator(draw){
 let raf=0,last=0,dead=false,playing=true;
 const frame=(t)=>{if(dead)return;raf=requestAnimationFrame(frame);
  if(document.hidden||!playing){last=t;return;}
  const dt=last?clamp((t-last)/1000,0,0.05):0.016;last=t;draw(dt,t/1000);};
 raf=requestAnimationFrame(frame);
 const vis=()=>{last=0;};document.addEventListener('visibilitychange',vis);
 return{setPlaying(v){playing=!!v;last=0;},isPlaying:()=>playing,
  stop(){dead=true;cancelAnimationFrame(raf);document.removeEventListener('visibilitychange',vis);}};
}
function playPause(root,anim,drawOnce){
 const b=q(root,'[data-action="play"]');if(!b)return;
 b.addEventListener('click',()=>{anim.setPlaying(!anim.isPlaying());b.textContent=anim.isPlaying()?'⏸ Pause':'▶ Play';if(drawOnce)drawOnce();});
}
function canvasPos(cv,e,w,h){const r=cv.getBoundingClientRect();return{x:(e.clientX-r.left)/r.width*w,y:(e.clientY-r.top)/r.height*h};}
function audioKit(){
 let ctx=null;
 return{get(){if(!ctx){const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;ctx=new AC();}
   if(ctx.state==='suspended')ctx.resume();return ctx;},
  close(){try{ctx?.close();}catch{}ctx=null;}};
}

export const CAT_U_IDS=['orbit-simulator','audio-synthesiser','circuit-simulator','physics-motion-simulator','virtual-breadboard','spectrum-analyser-sim','capacitor-code-calculator','voltage-divider-calculator','battery-runtime-calculator','coax-cable-loss-calculator','dtmf-tone-generator','solar-panel-estimator'];

// --- Pure logic (exported for tests) ---
export function orbitStep(state,dt,mu){
 let{x,y,vx,vy}=state||{};dt=+dt;mu=+mu;
 if(![x,y,vx,vy,dt,mu].every(Number.isFinite)||!(mu>0))return{error:'Need position, velocity, dt and mu > 0.'};
 const steps=clamp(Math.ceil(Math.abs(dt)/0.01),1,2000),h=dt/steps;
 const acc=(px,py)=>{const r2=px*px+py*py,r=Math.sqrt(r2)||1e-9,s=-mu/(r2*r);return[s*px,s*py,r];};
 for(let i=0;i<steps;i++){const[ax,ay]=acc(x,y);x+=vx*h+0.5*ax*h*h;y+=vy*h+0.5*ay*h*h;const[bx,by]=acc(x,y);vx+=0.5*(ax+bx)*h;vy+=0.5*(ay+by)*h;}
 const r=Math.hypot(x,y),speed=Math.hypot(vx,vy);
 return{x,y,vx,vy,r,speed,energy:0.5*speed*speed-mu/r,angularMomentum:x*vy-y*vx,bound:0.5*speed*speed-mu/r<0};
}
export function circuitCalc(v,rs,mode='series'){
 v=+v;const list=(Array.isArray(rs)?rs:[rs]).map(Number).filter(x=>x>0);
 if(!Number.isFinite(v)||!list.length)return{error:'Enter a voltage and at least one resistor above 0 Ω.'};
 if(mode==='parallel'){
  const req=1/list.reduce((s,r)=>s+1/r,0),currents=list.map(r=>v/r);
  return{mode,voltage:v,resistors:list,totalResistance:req,totalCurrent:v/req,totalPower:v*v/req,
   currents,voltages:list.map(()=>v),powers:list.map(r=>v*v/r)};
 }
 const req=list.reduce((s,r)=>s+r,0),i=v/req;
 return{mode:'series',voltage:v,resistors:list,totalResistance:req,totalCurrent:i,totalPower:v*i,
  currents:list.map(()=>i),voltages:list.map(r=>i*r),powers:list.map(r=>i*i*r)};
}
export function projectileCalc(v,angleDeg,g=9.81){
 v=+v;angleDeg=+angleDeg;g=+g;
 if(!(v>=0&&g>0)||!Number.isFinite(angleDeg))return{error:'Enter speed, angle and gravity > 0.'};
 const a=angleDeg*Math.PI/180,vx=v*Math.cos(a),vy=v*Math.sin(a);
 return{vx,vy,range:2*vx*vy/g,maxHeight:vy*vy/(2*g),flightTime:2*vy/g};
}
export function pendulumPeriod(lengthM,g=9.81){
 lengthM=+lengthM;g=+g;
 if(!(lengthM>0&&g>0))return{error:'Enter length and gravity above 0.'};
 const period=2*Math.PI*Math.sqrt(lengthM/g);
 return{period,frequency:1/period};
}
const CAP_TOL={F:[1,'±1%'],G:[2,'±2%'],J:[5,'±5%'],K:[10,'±10%'],M:[20,'±20%'],Z:[null,'+80% / −20%'],B:[0.1,'±0.1 pF'],C:[0.25,'±0.25 pF'],D:[0.5,'±0.5 pF']};
export function capacitorCode(code){
 let s=String(code||'').trim().toUpperCase().replace(/\s+/g,'');
 if(!s)return{error:'Enter a capacitor code, e.g. 104K.'};
 let tol=null;const last=s[s.length-1];
 if(/[A-Z]/.test(last)&&CAP_TOL[last]&&!/R/.test(s)){tol=CAP_TOL[last];s=s.slice(0,-1);}
 let pf;
 if(/^\d+R\d+$/.test(s))pf=parseFloat(s.replace('R','.')); // e.g. 4R7 = 4.7 pF
 else if(/^\d{3}$/.test(s)){const sig=+s.slice(0,2),m=+s[2];pf=sig*Math.pow(10,m===8?-2:m===9?-1:m);}
 else if(/^\d{1,2}$/.test(s))pf=+s;
 else return{error:'Use a 3-digit code (e.g. 104), optionally with a tolerance letter (104K).'};
 const nf=pf/1000,uf=pf/1e6;
 const formatted=uf>=1?fmt(uf)+' µF':nf>=1?fmt(nf)+' nF':fmt(pf)+' pF';
 return{picofarads:pf,nanofarads:nf,microfarads:uf,formatted,
  tolerancePercent:tol?tol[0]:null,toleranceLabel:tol?tol[1]:'not marked'};
}
export function voltageDivider(vin,r1,r2){
 vin=+vin;r1=+r1;r2=+r2;
 if(!Number.isFinite(vin)||!(r1>=0&&r2>0))return{error:'Enter Vin, R1 (top) ≥ 0 and R2 (to ground) > 0.'};
 const current=vin/(r1+r2),vout=vin*r2/(r1+r2);
 return{vout,current,ratio:r2/(r1+r2),powerTotal:vin*current,powerR1:current*current*r1,powerR2:vout*vout/r2};
}
const asFrac=(e,dflt)=>{e=+e;if(!Number.isFinite(e)||e<=0)return dflt;return e>1?e/100:e;};
export function batteryRuntime(mah,volts,loadW,efficiency=0.85){
 mah=+mah;volts=+volts;loadW=+loadW;const eff=asFrac(efficiency,0.85);
 if(!(mah>0&&volts>0&&loadW>0))return{error:'Enter capacity (mAh), voltage and load (W), all above 0.'};
 const wattHours=mah/1000*volts,usableWh=wattHours*eff,hours=usableWh/loadW;
 return{wattHours,usableWh,hours,minutes:hours*60,efficiency:eff,currentA:loadW/(volts*eff)};
}
// Approx attenuation: loss dB/100m ≈ k·√(freq MHz) (skin-effect scaling), fitted to typical datasheet figures.
export const COAX_TYPES={RG58:{label:'RG-58 (thin, 50 Ω)',k:1.6},RG213:{label:'RG-213 (50 Ω)',k:0.95},
 LMR240:{label:'LMR-240 type (50 Ω)',k:0.82},LMR400:{label:'LMR-400 type (50 Ω)',k:0.42}};
export function coaxLoss(type,freqMHz,lengthM){
 const t=COAX_TYPES[String(type||'').toUpperCase().replace(/[^A-Z0-9]/g,'')];freqMHz=+freqMHz;lengthM=+lengthM;
 if(!t)return{error:'Cable type must be RG58, RG213, LMR240 or LMR400.'};
 if(!(freqMHz>0&&lengthM>=0))return{error:'Enter frequency (MHz) and length (m).'};
 const per100=t.k*Math.sqrt(freqMHz),lossDb=per100*lengthM/100,fraction=Math.pow(10,-lossDb/10);
 return{type:t.label,freqMHz,lengthM,lossPer100m:per100,lossDb,powerFraction:fraction,powerOutPercent:fraction*100};
}
const DTMF_ROWS=[697,770,852,941],DTMF_COLS=[1209,1336,1477,1633];
const DTMF_KEYS={'1':[0,0],'2':[0,1],'3':[0,2],'A':[0,3],'4':[1,0],'5':[1,1],'6':[1,2],'B':[1,3],
 '7':[2,0],'8':[2,1],'9':[2,2],'C':[2,3],'*':[3,0],'0':[3,1],'#':[3,2],'D':[3,3]};
export function dtmfFreqs(key){
 const k=String(key||'').trim().toUpperCase(),pos=DTMF_KEYS[k];
 if(!pos)return{error:'Key must be 0-9, *, # or A-D.'};
 return{key:k,low:DTMF_ROWS[pos[0]],high:DTMF_COLS[pos[1]]};
}
export function solarEstimate(panelW,sunHours,efficiency=0.8,batteryWh=0){
 panelW=+panelW;sunHours=+sunHours;batteryWh=+batteryWh||0;const eff=asFrac(efficiency,0.8);
 if(!(panelW>0&&sunHours>=0))return{error:'Enter panel watts and peak sun hours per day.'};
 const dailyWh=panelW*sunHours*eff;
 return{dailyWh,dailyKwh:dailyWh/1000,monthlyKwh:dailyWh*30/1000,yearlyKwh:dailyWh*365/1000,efficiency:eff,
  chargeHours:batteryWh>0?batteryWh/(panelW*eff):null,
  chargeDays:batteryWh>0&&dailyWh>0?batteryWh/dailyWh:null};
}

const M={
// 280 Orbit simulator
'orbit-simulator':(r,h,u)=>{
 r.innerHTML=intro('A planet orbits a star under gravity (velocity-Verlet integration). Change speed or star mass live, or drag the planet to a new starting point — it launches sideways from there. Energy below zero means a bound orbit; above zero it escapes.')
  +rangeIn(u,'vel','Launch speed (× circular-orbit speed)',0.5,1.6,0.01,1,'×')
  +rangeIn(u,'mass','Star mass (relative)',0.4,3,0.1,1.2,'×')
  +canvasField(u,'Orbit simulation — drag the planet',640,400)
  +btnRow(btn('play','⏸ Pause')+btn('reset','Reset orbit',true)+btn('trail','Clear trail'))
  +outputBox(u,'Readout',5,'orbit.txt');
 wireRangeOutputs(r);
 const{cv,ctx,w,h:ch}=setupCanvas(r,640,400),cx=w/2,cy=ch/2;
 const stars=Array.from({length:90},(_,i)=>({x:(Math.sin(i*127.1)*43758.5%1+1)%1*w,y:(Math.sin(i*311.7)*12543.8%1+1)%1*ch}));
 let s,trail=[],frame=0;
 const mu=()=>num(r,'mass')*1e6;
 const reset=()=>{const d=170,v=num(r,'vel')*Math.sqrt(mu()/d);s={x:d,y:0,vx:0,vy:v};trail=[];};
 reset();
 const draw=()=>{
  ctx.fillStyle='#071018';ctx.fillRect(0,0,w,ch);
  ctx.fillStyle='rgba(255,255,255,.55)';stars.forEach(p=>ctx.fillRect(p.x,p.y,1.6,1.6));
  ctx.strokeStyle='rgba(90,200,255,.75)';ctx.lineWidth=1.6;ctx.beginPath();
  trail.forEach((p,i)=>i?ctx.lineTo(cx+p.x,cy+p.y):ctx.moveTo(cx+p.x,cy+p.y));ctx.stroke();
  const glow=ctx.createRadialGradient(cx,cy,2,cx,cy,34);glow.addColorStop(0,'#fff3b0');glow.addColorStop(0.4,'#ffb703');glow.addColorStop(1,'rgba(255,183,3,0)');
  ctx.fillStyle=glow;ctx.beginPath();ctx.arc(cx,cy,34,0,7);ctx.fill();
  ctx.fillStyle='#ffd60a';ctx.beginPath();ctx.arc(cx,cy,13,0,7);ctx.fill();
  ctx.fillStyle='#4cc9f0';ctx.beginPath();ctx.arc(cx+s.x,cy+s.y,8,0,7);ctx.fill();
  ctx.strokeStyle='#caf0f8';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(cx+s.x,cy+s.y);
  ctx.lineTo(cx+s.x+s.vx*0.45,cy+s.y+s.vy*0.45);ctx.stroke();
 };
 const readout=()=>{const e=0.5*(s.vx*s.vx+s.vy*s.vy)-mu()/Math.hypot(s.x,s.y);
  setOutput(r,`Distance from star: ${fmt(Math.hypot(s.x,s.y),4)} units\nSpeed: ${fmt(Math.hypot(s.vx,s.vy),4)} units/s\nSpecific orbital energy: ${fmt(e,5)} (${e<0?'bound orbit':'escape trajectory!'})`);};
 const anim=animator((dt)=>{s=orbitStep(s,dt,mu());
  if(!trail.length||Math.hypot(s.x-trail[trail.length-1].x,s.y-trail[trail.length-1].y)>2){trail.push({x:s.x,y:s.y});if(trail.length>700)trail.shift();}
  draw();if(++frame%6===0)readout();});
 playPause(r,anim,draw);
 q(r,'[data-field="vel"]').addEventListener('input',()=>{ // rescale speed, keep direction
  const d=Math.hypot(s.x,s.y),sp=Math.hypot(s.vx,s.vy)||1,target=num(r,'vel')*Math.sqrt(mu()/d);
  s.vx*=target/sp;s.vy*=target/sp;readout();});
 q(r,'[data-field="mass"]').addEventListener('input',readout);
 onAction(r,'reset',()=>{reset();draw();readout();});
 onAction(r,'trail',()=>{trail=[];draw();});
 let dragging=false;
 const dragTo=(e)=>{const p=canvasPos(cv,e,w,ch);let x=p.x-cx,y=p.y-cy;const d=clamp(Math.hypot(x,y),45,290);
  x*=d/Math.hypot(x,y);y*=d/Math.hypot(x,y);const v=num(r,'vel')*Math.sqrt(mu()/d);
  s={x,y,vx:-y/d*v,vy:x/d*v};trail=[];draw();readout();};
 cv.addEventListener('pointerdown',e=>{dragging=true;cv.setPointerCapture?.(e.pointerId);dragTo(e);});
 cv.addEventListener('pointermove',e=>{if(dragging)dragTo(e);});
 cv.addEventListener('pointerup',()=>dragging=false);cv.addEventListener('pointercancel',()=>dragging=false);
 draw();readout();
 return()=>anim.stop();
},
// 281 Audio synthesiser
'audio-synthesiser':(r,h,u)=>{
 const NOTES=[['C',0],['C#',1],['D',2],['D#',3],['E',4],['F',5],['F#',6],['G',7],['G#',8],['A',9],['A#',10],['B',11],['C5',12]];
 r.innerHTML=intro('A tiny synthesiser: pick a waveform, shape it with the filter and envelope, then play the piano strip or your keyboard (A S D F G H J K = white keys, W E T Y U = black keys). Sound starts on your first tap or key press.')
  +selectIn(u,'wave','Waveform',[['sine','Sine'],['triangle','Triangle'],['square','Square'],['sawtooth','Sawtooth']],'triangle')
  +rangeIn(u,'ref','Reference C4 frequency (Hz)',110,523,1,262,' Hz')
  +rangeIn(u,'cutoff','Filter cutoff (Hz)',100,8000,50,2400,' Hz')
  +rangeIn(u,'reso','Filter resonance (Q)',0.5,15,0.5,1,'')
  +rangeIn(u,'attack','Attack (seconds)',0.01,1,0.01,0.02,' s')
  +rangeIn(u,'release','Release (seconds)',0.05,2,0.05,0.4,' s')
  +rangeIn(u,'vol','Volume (%)',5,100,1,60,'%')
  +field(u,'piano','Piano (tap / hold)',`<div style="display:flex;gap:4px;flex-wrap:wrap">${NOTES.map(([n,semi])=>`<button type="button" class="btn ${n.includes('#')?'btn-primary':'btn-ghost'}" data-note="${semi}" data-name="${n}" style="flex:1 1 40px;min-height:56px;padding:4px 2px">${n}</button>`).join('')}</div>`)
  +canvasField(u,'Waveform analyser',640,220)
  +btnRow(btn('tone','▶ Play reference tone'))
  +outputBox(u,'Readout',4,'synth.txt');
 wireRangeOutputs(r);
 const{ctx,w,h:ch}=setupCanvas(r,640,220);
 const audio=audioKit();let analyser=null;const voices=new Map();
 const freqOf=(semi)=>num(r,'ref')*Math.pow(2,semi/12);
 function noteOn(id,semi,name){
  if(voices.has(id))return;const ac=audio.get();if(!ac){setOutput(r,'WebAudio is not available in this browser.');return;}
  if(!analyser){analyser=ac.createAnalyser();analyser.fftSize=1024;analyser.connect(ac.destination);}
  const osc=ac.createOscillator(),filter=ac.createBiquadFilter(),gain=ac.createGain();
  osc.type=val(r,'wave');osc.frequency.value=freqOf(semi);
  filter.type='lowpass';filter.frequency.value=num(r,'cutoff');filter.Q.value=num(r,'reso');
  const t=ac.currentTime,vol=num(r,'vol')/100*0.5,atk=num(r,'attack');
  gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(vol,t+atk);
  gain.gain.setTargetAtTime(vol*0.7,t+atk,0.12);
  osc.connect(filter);filter.connect(gain);gain.connect(analyser);osc.start();
  voices.set(id,{osc,filter,gain});
  setOutput(r,`Playing ${name} — ${fmt(freqOf(semi),5)} Hz · ${val(r,'wave')} · cutoff ${num(r,'cutoff')} Hz`);
 }
 function noteOff(id){
  const v=voices.get(id);if(!v)return;voices.delete(id);
  const ac=audio.get(),t=ac?ac.currentTime:0,rel=num(r,'release');
  try{v.gain.gain.cancelScheduledValues(t);v.gain.gain.setTargetAtTime(0,t,rel/3);v.osc.stop(t+rel+0.1);}catch{}
 }
 qa(r,'[data-note]').forEach(b=>{
  const semi=+b.dataset.note,name=b.dataset.name;
  b.addEventListener('pointerdown',e=>{e.preventDefault();noteOn('p'+semi,semi,name);});
  ['pointerup','pointerleave','pointercancel'].forEach(ev=>b.addEventListener(ev,()=>noteOff('p'+semi)));
  b.addEventListener('click',e=>{if(e.detail===0){noteOn('p'+semi,semi,name);setTimeout(()=>noteOff('p'+semi),600);}});
 });
 const KEYMAP={a:[0,'C'],w:[1,'C#'],s:[2,'D'],e:[3,'D#'],d:[4,'E'],f:[5,'F'],t:[6,'F#'],g:[7,'G'],y:[8,'G#'],h:[9,'A'],u:[10,'A#'],j:[11,'B'],k:[12,'C5']};
 const kd=(e)=>{if(e.repeat||e.metaKey||e.ctrlKey||e.altKey)return;
  if(/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName||''))return;
  const m=KEYMAP[e.key.toLowerCase()];if(m)noteOn('k'+e.key.toLowerCase(),m[0],m[1]);};
 const ku=(e)=>noteOff('k'+e.key.toLowerCase());
 document.addEventListener('keydown',kd);document.addEventListener('keyup',ku);
 onInput(r,()=>{voices.forEach(v=>{v.filter.frequency.value=num(r,'cutoff');v.filter.Q.value=num(r,'reso');v.osc.type=val(r,'wave');});});
 let toneOn=false;
 onAction(r,'tone',()=>{toneOn=!toneOn;const b=q(r,'[data-action="tone"]');
  b.textContent=toneOn?'⏸ Stop reference tone':'▶ Play reference tone';
  if(toneOn)noteOn('ref',0,'C4 reference');else noteOff('ref');});
 const data=new Uint8Array(1024);
 const anim=animator((dt,t)=>{
  ctx.fillStyle='#071018';ctx.fillRect(0,0,w,ch);
  ctx.strokeStyle='rgba(120,200,255,.25)';ctx.beginPath();ctx.moveTo(0,ch/2);ctx.lineTo(w,ch/2);ctx.stroke();
  ctx.strokeStyle='#39ff88';ctx.lineWidth=2;ctx.beginPath();
  if(analyser&&voices.size){analyser.getByteTimeDomainData(data);
   for(let i=0;i<w;i++){const v=data[Math.floor(i/w*data.length)]/255,y=v*ch;i?ctx.lineTo(i,y):ctx.moveTo(i,y);}}
  else{const f=num(r,'ref'),wave=val(r,'wave');
   for(let i=0;i<w;i++){const p=(i/w*3+t*f/60)%1;let v=Math.sin(p*2*Math.PI);
    if(wave==='square')v=Math.sign(v)*0.8;else if(wave==='sawtooth')v=p*2-1;else if(wave==='triangle')v=2*Math.abs(2*p-1)-1;
    const y=ch/2-v*ch*0.32;i?ctx.lineTo(i,y):ctx.moveTo(i,y);}}
  ctx.stroke();
 });
 setOutput(r,'Tap a piano key, press A–K, or play the reference tone.');
 return()=>{anim.stop();document.removeEventListener('keydown',kd);document.removeEventListener('keyup',ku);
  [...voices.keys()].forEach(noteOff);audio.close();};
},
// 282 Circuit simulator
'circuit-simulator':(r,h,u)=>{
 r.innerHTML=intro('Build a DC circuit: set the supply voltage and three resistors, choose series or parallel, and watch the electrons flow (dots move faster with more current). Tap a resistor in the diagram to highlight it.')
  +rangeIn(u,'v','Supply voltage (V)',1,24,0.5,9,' V')
  +rangeIn(u,'r1','R1 (Ω)',10,1000,10,220,' Ω')
  +rangeIn(u,'r2','R2 (Ω)',10,1000,10,330,' Ω')
  +rangeIn(u,'r3','R3 (Ω)',10,1000,10,470,' Ω')
  +selectIn(u,'mode','Wiring',[['series','Series (one loop)'],['parallel','Parallel (three branches)']],'series')
  +canvasField(u,'Circuit schematic with moving electrons',640,380)
  +btnRow(btn('play','⏸ Pause'))
  +outputBox(u,'Readout',8,'circuit.txt');
 wireRangeOutputs(r);
 const{cv,ctx,w,h:ch}=setupCanvas(r,640,380);
 let phase=0,selected=0;
 const calc=()=>circuitCalc(num(r,'v'),[num(r,'r1'),num(r,'r2'),num(r,'r3')],val(r,'mode'));
 const centres=()=>val(r,'mode')==='series'?[[205,80],[330,80],[455,80]]:[[335,90],[335,190],[335,290]];
 function resistor(x,y,label,value,sel){
  ctx.strokeStyle=sel?'#ffd60a':'#caf0f8';ctx.lineWidth=sel?3:2;ctx.beginPath();
  ctx.moveTo(x-45,y);let px=x-35;ctx.lineTo(px,y);
  for(let i=0;i<6;i++){ctx.lineTo(px+6,y+(i%2?9:-9));px+=12;}
  ctx.lineTo(x+45,y);ctx.stroke();
  ctx.fillStyle=sel?'#ffd60a':'#e0fbfc';ctx.font='bold 15px system-ui';ctx.textAlign='center';
  ctx.fillText(`${label} ${value}Ω`,x,y-20);
 }
 function battery(x,y,v){
  ctx.strokeStyle='#caf0f8';ctx.lineWidth=2;ctx.beginPath();
  ctx.moveTo(x,y-55);ctx.lineTo(x,y-12);ctx.moveTo(x,y+12);ctx.lineTo(x,y+55);ctx.stroke();
  ctx.beginPath();ctx.moveTo(x-16,y-12);ctx.lineTo(x+16,y-12);ctx.stroke();
  ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(x-9,y+12);ctx.lineTo(x+9,y+12);ctx.stroke();
  ctx.fillStyle='#e0fbfc';ctx.font='bold 15px system-ui';ctx.textAlign='center';
  ctx.fillText('+',x-26,y-8);ctx.fillText('−',x-26,y+18);ctx.fillText(v+'V',x,y+78);
 }
 function dots(points,speed,count){
  // points: closed polyline; place count dots spaced by phase along it
  const segs=[];let total=0;
  for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length];
   const len=Math.hypot(b[0]-a[0],b[1]-a[1]);segs.push([a,b,len]);total+=len;}
  ctx.fillStyle='#39ff88';
  for(let d=0;d<count;d++){let dist=((phase*speed+d*total/count)%total+total)%total;
   for(const[a,b,len]of segs){if(dist<=len){const t=len?dist/len:0;
     ctx.beginPath();ctx.arc(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,3.4,0,7);ctx.fill();break;}dist-=len;}}
 }
 function draw(){
  const c=calc(),rs=[num(r,'r1'),num(r,'r2'),num(r,'r3')];
  ctx.fillStyle='#071018';ctx.fillRect(0,0,w,ch);
  ctx.strokeStyle='#5bc0de';ctx.lineWidth=2;
  const speed=clamp(c.totalCurrent*260,6,170); // px/s, capped for readability
  if(val(r,'mode')==='series'){
   ctx.strokeRect(90,80,460,220);battery(90,190,num(r,'v'));
   centres().forEach(([x,y],i)=>resistor(x,y,'R'+(i+1),rs[i],i===selected));
   dots([[90,300],[550,300],[550,80],[90,80]],speed,26); // electrons: − to + outside battery
  }else{
   ctx.beginPath();ctx.moveTo(150,90);ctx.lineTo(150,290);ctx.moveTo(520,90);ctx.lineTo(520,290);
   [90,190,290].forEach(y=>{ctx.moveTo(150,y);ctx.lineTo(520,y);});
   ctx.moveTo(150,190);ctx.lineTo(90,190);ctx.moveTo(90,190);ctx.stroke();
   battery(90,190,num(r,'v'));
   ctx.beginPath();ctx.moveTo(90,135);ctx.lineTo(90,90);ctx.lineTo(150,90);
   ctx.moveTo(90,245);ctx.lineTo(90,290);ctx.lineTo(150,290);ctx.stroke();
   centres().forEach(([x,y],i)=>resistor(x,y,'R'+(i+1),rs[i],i===selected));
   [90,190,290].forEach((y,i)=>dots([[520,y],[150,y],[150,290],[520,290]],speed*clamp(c.currents[i]/Math.max(c.totalCurrent,1e-9)*3,0.25,1.6),12));
  }
 }
 function readout(){const c=calc();
  setOutput(r,`Mode: ${c.mode} · Supply: ${fmt(c.voltage)} V\nTotal resistance: ${fmt(c.totalResistance,5)} Ω\nTotal current: ${fmt(c.totalCurrent*1000,5)} mA\nTotal power: ${fmt(c.totalPower,5)} W\n`+
   c.resistors.map((rv,i)=>`R${i+1} ${rv}Ω — ${fmt(c.voltages[i],4)} V · ${fmt(c.currents[i]*1000,4)} mA · ${fmt(c.powers[i],4)} W`).join('\n'));}
 const anim=animator((dt)=>{phase+=dt;draw();});
 playPause(r,anim,draw);
 onInput(r,()=>{draw();readout();});
 cv.addEventListener('pointerdown',e=>{const p=canvasPos(cv,e,w,ch);
  let best=0,bd=1e9;centres().forEach(([x,y],i)=>{const d=Math.hypot(p.x-x,p.y-y);if(d<bd){bd=d;best=i;}});
  selected=best;draw();readout();});
 draw();readout();
 return()=>anim.stop();
},

// 283 Physics motion simulator
'physics-motion-simulator':(r,h,u)=>{
 r.innerHTML=intro('Projectile motion and a swinging pendulum (small-angle period, no air resistance). Drag on the canvas to aim the launch or pull the pendulum, or use the sliders.')
  +selectIn(u,'mode','Simulation',[['projectile','Projectile launch'],['pendulum','Pendulum swing']],'projectile')
  +rangeIn(u,'speed','Launch speed (m/s)',5,60,1,28,' m/s')
  +rangeIn(u,'angle','Angle (°)',5,80,1,45,'°')
  +rangeIn(u,'g','Gravity (m/s²) — Earth 9.8, Moon 1.6',1,25,0.1,9.8,'')
  +rangeIn(u,'len','Pendulum length (m)',0.3,3,0.1,1.2,' m')
  +canvasField(u,'Physics simulation — drag to aim',640,380)
  +btnRow(btn('play','⏸ Pause')+btn('reset','↺ Relaunch / restart',true))
  +outputBox(u,'Readout',6,'physics.txt');
 wireRangeOutputs(r);
 const{cv,ctx,w,h:ch}=setupCanvas(r,640,380);
 let t=0,hold=0,trail=[];
 const reset=()=>{t=0;hold=0;trail=[];};
 function drawProjectile(){
  const p=projectileCalc(num(r,'speed'),num(r,'angle'),num(r,'g'));
  const ox=55,oy=330,scale=Math.min(545/Math.max(p.range,1),255/Math.max(p.maxHeight,1));
  ctx.strokeStyle='rgba(120,200,255,.3)';ctx.setLineDash([5,6]);ctx.beginPath();
  for(let i=0;i<=40;i++){const tt=p.flightTime*i/40,x=ox+p.vx*tt*scale,y=oy-(p.vy*tt-0.5*num(r,'g')*tt*tt)*scale;
   i?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.stroke();ctx.setLineDash([]);
  ctx.strokeStyle='#5bc0de';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(20,oy);ctx.lineTo(w-20,oy);ctx.stroke();
  const a=num(r,'angle')*Math.PI/180;
  ctx.strokeStyle='#ffd60a';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(ox,oy);
  ctx.lineTo(ox+Math.cos(a)*42,oy-Math.sin(a)*42);ctx.stroke();
  const tt=Math.min(t,p.flightTime),x=ox+p.vx*tt*scale,y=oy-(p.vy*tt-0.5*num(r,'g')*tt*tt)*scale;
  ctx.strokeStyle='rgba(57,255,136,.8)';ctx.lineWidth=2;ctx.beginPath();
  trail.forEach((pt,i)=>i?ctx.lineTo(pt[0],pt[1]):ctx.moveTo(pt[0],pt[1]));ctx.stroke();
  ctx.fillStyle='#39ff88';ctx.beginPath();ctx.arc(x,y,9,0,7);ctx.fill();
  ctx.fillStyle='#e0fbfc';ctx.font='14px system-ui';ctx.textAlign='left';
  ctx.fillText(`t = ${fmt(tt,3)} s`,24,34);
  return{x,y,p};
 }
 function drawPendulum(){
  const per=pendulumPeriod(num(r,'len'),num(r,'g')),theta0=num(r,'angle')*Math.PI/180;
  const theta=theta0*Math.cos(2*Math.PI*t/per.period);
  const px=w/2,py=45,pixLen=110+num(r,'len')*55;
  const x=px+Math.sin(theta)*pixLen,y=py+Math.cos(theta)*pixLen;
  ctx.strokeStyle='rgba(120,200,255,.35)';ctx.setLineDash([4,6]);ctx.beginPath();
  ctx.moveTo(px,py);ctx.lineTo(px,py+pixLen+24);ctx.stroke();ctx.setLineDash([]);
  ctx.strokeStyle='rgba(57,255,136,.7)';ctx.lineWidth=2;ctx.beginPath();
  trail.forEach((pt,i)=>i?ctx.lineTo(pt[0],pt[1]):ctx.moveTo(pt[0],pt[1]));ctx.stroke();
  ctx.strokeStyle='#caf0f8';ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(x,y);ctx.stroke();
  ctx.fillStyle='#ffd60a';ctx.beginPath();ctx.arc(px,py,6,0,7);ctx.fill();
  ctx.fillStyle='#4cc9f0';ctx.beginPath();ctx.arc(x,y,17,0,7);ctx.fill();
  ctx.fillStyle='#e0fbfc';ctx.font='14px system-ui';ctx.textAlign='left';
  ctx.fillText(`angle now: ${fmt(theta*180/Math.PI,3)}°`,24,34);
  return{x,y};
 }
 function draw(){
  ctx.fillStyle='#071018';ctx.fillRect(0,0,w,ch);
  const pos=val(r,'mode')==='projectile'?drawProjectile():drawPendulum();
  if(!trail.length||Math.hypot(pos.x-trail[trail.length-1][0],pos.y-trail[trail.length-1][1])>3){
   trail.push([pos.x,pos.y]);if(trail.length>260)trail.shift();}
 }
 function readout(){
  if(val(r,'mode')==='projectile'){const p=projectileCalc(num(r,'speed'),num(r,'angle'),num(r,'g'));
   setOutput(r,`Launch: ${num(r,'speed')} m/s at ${num(r,'angle')}°, gravity ${num(r,'g')} m/s²\nRange: ${fmt(p.range,5)} m\nHighest point: ${fmt(p.maxHeight,5)} m\nFlight time: ${fmt(p.flightTime,5)} s`);}
  else{const p=pendulumPeriod(num(r,'len'),num(r,'g'));
   setOutput(r,`Pendulum: ${num(r,'len')} m, released from ${num(r,'angle')}°, gravity ${num(r,'g')} m/s²\nPeriod (one full swing): ${fmt(p.period,5)} s\nFrequency: ${fmt(p.frequency,5)} Hz\n(Period barely depends on angle or bob mass.)`);}
 }
 const anim=animator((dt)=>{
  if(val(r,'mode')==='projectile'){const p=projectileCalc(num(r,'speed'),num(r,'angle'),num(r,'g'));
   if(t<p.flightTime)t+=dt;else{hold+=dt;if(hold>0.9)reset();}}
  else t+=dt;
  draw();
 });
 playPause(r,anim,draw);
 onInput(r,()=>{reset();draw();readout();});
 onAction(r,'reset',()=>{reset();draw();readout();});
 let dragging=false;
 const dragTo=(e)=>{const p=canvasPos(cv,e,w,ch);
  const setSlider=(k,v)=>{const el=q(r,`[data-field="${k}"]`);el.value=clamp(v,+el.min,+el.max);
   el.dispatchEvent(new Event('input',{bubbles:true}));};
  if(val(r,'mode')==='projectile'){const dx=p.x-55,dy=330-p.y;
   setSlider('angle',Math.round(clamp(Math.atan2(dy,Math.max(dx,1))*180/Math.PI,5,80)));
   setSlider('speed',Math.round(clamp(Math.hypot(dx,dy)/6,5,60)));}
  else setSlider('angle',Math.round(clamp(Math.abs(Math.atan2(p.x-w/2,Math.max(p.y-45,1)))*180/Math.PI,5,80)));
 };
 cv.addEventListener('pointerdown',e=>{dragging=true;cv.setPointerCapture?.(e.pointerId);dragTo(e);});
 cv.addEventListener('pointermove',e=>{if(dragging)dragTo(e);});
 cv.addEventListener('pointerup',()=>dragging=false);cv.addEventListener('pointercancel',()=>dragging=false);
 draw();readout();
 return()=>anim.stop();
},
// 284 Virtual breadboard (honestly simplified continuity model)
'virtual-breadboard':(r,h,u)=>{
 const TOOLS=[['battery','🔋 Battery'],['resistor','〰 Resistor'],['led','💡 LED'],['switch','⏻ Switch'],['wire','— Wire'],['eraser','⌫ Eraser']];
 r.innerHTML=intro('Tap a part, then tap the board to place it. Build one connected loop — battery, switch, resistor and LED joined by wires — and the LED lights. Simplified model: parts just need to touch in one connected chain; it does not check polarity or real breadboard rails. Tap a placed switch (with Switch selected) to open/close it.')
  +field(u,'palette','Part to place',`<div class="row">${TOOLS.map(([k,l])=>`<button type="button" class="btn btn-ghost" data-tool="${k}" aria-pressed="${k==='led'}">${l}</button>`).join('')}</div>`)
  +canvasField(u,'Breadboard grid — tap a hole to place the selected part',640,400)
  +btnRow(btn('preset','Load a working example',true)+btn('clear','Clear board')+btn('play','⏸ Pause'))
  +outputBox(u,'Circuit check',6,'breadboard.txt');
 const{cv,ctx,w,h:ch}=setupCanvas(r,640,400);
 const COLS=10,ROWS=6,CELL=56,OX=40,OY=36;
 const cells=new Map();let tool='led',switchClosed=true;
 const key=(x,y)=>x+','+y;
 function check(){
  const has=(t)=>[...cells.values()].includes(t);
  const missing=['battery','resistor','led','switch'].filter(t=>!has(t));
  let connected=false;
  const start=[...cells.entries()].find(([,t])=>t==='battery');
  if(start){const seen=new Set([start[0]]),queue=[start[0]];
   while(queue.length){const[x,y]=queue.pop().split(',').map(Number);
    [[1,0],[-1,0],[0,1],[0,-1]].forEach(([dx,dy])=>{const k=key(x+dx,y+dy);
     if(cells.has(k)&&!seen.has(k)){seen.add(k);queue.push(k);}});}
   connected=['resistor','led','switch'].every(t=>
    [...cells.entries()].some(([k,v])=>v===t&&seen.has(k)));}
  const lit=!missing.length&&connected&&switchClosed;
  return{missing,connected,lit};
 }
 function draw(t=0){
  const{lit}=check();
  ctx.fillStyle='#0b1c2c';ctx.fillRect(0,0,w,ch);
  ctx.fillStyle='#12314a';ctx.fillRect(OX-18,OY-18,COLS*CELL+36,ROWS*CELL+36);
  for(let x=0;x<COLS;x++)for(let y=0;y<ROWS;y++){
   ctx.fillStyle='#071018';ctx.beginPath();
   ctx.arc(OX+x*CELL+CELL/2,OY+y*CELL+CELL/2,5,0,7);ctx.fill();}
  cells.forEach((type,k)=>{
   const[x,y]=k.split(',').map(Number),cx=OX+x*CELL+CELL/2,cy=OY+y*CELL+CELL/2;
   ctx.lineWidth=3;ctx.textAlign='center';ctx.font='bold 13px system-ui';
   if(type==='wire'){ctx.strokeStyle='#ffd60a';ctx.beginPath();ctx.moveTo(cx-CELL/2,cy);ctx.lineTo(cx+CELL/2,cy);ctx.stroke();
    ctx.fillStyle='#ffd60a';ctx.beginPath();ctx.arc(cx,cy,5,0,7);ctx.fill();}
   else if(type==='battery'){ctx.strokeStyle='#caf0f8';ctx.strokeRect(cx-20,cy-14,40,28);
    ctx.fillStyle='#39ff88';ctx.fillText('+',cx+12,cy+5);ctx.fillStyle='#ff6b6b';ctx.fillText('−',cx-13,cy+5);
    ctx.fillStyle='#e0fbfc';ctx.fillText('9V',cx,cy+30);}
   else if(type==='resistor'){ctx.strokeStyle='#f4a261';ctx.beginPath();ctx.moveTo(cx-26,cy);let px=cx-18;ctx.lineTo(px,cy);
    for(let i=0;i<4;i++){ctx.lineTo(px+5,cy+(i%2?9:-9));px+=9;}ctx.lineTo(cx+26,cy);ctx.stroke();
    ctx.fillStyle='#e0fbfc';ctx.fillText('220Ω',cx,cy+30);}
   else if(type==='switch'){ctx.strokeStyle='#caf0f8';ctx.beginPath();
    ctx.moveTo(cx-26,cy);ctx.lineTo(cx-12,cy);ctx.moveTo(cx+12,cy);ctx.lineTo(cx+26,cy);
    ctx.moveTo(cx-12,cy);ctx.lineTo(cx+12,switchClosed?cy:cy-20);ctx.stroke();
    ctx.fillStyle='#e0fbfc';ctx.fillText(switchClosed?'ON':'OFF',cx,cy+30);}
   else if(type==='led'){
    if(lit){const pulse=0.75+0.25*Math.sin(t*4);
     const glow=ctx.createRadialGradient(cx,cy,2,cx,cy,44*pulse);
     glow.addColorStop(0,'rgba(255,240,150,.95)');glow.addColorStop(1,'rgba(255,214,10,0)');
     ctx.fillStyle=glow;ctx.beginPath();ctx.arc(cx,cy,44*pulse,0,7);ctx.fill();}
    ctx.strokeStyle=lit?'#fff3b0':'#8ecae6';ctx.lineWidth=2.5;
    ctx.beginPath();ctx.arc(cx,cy,16,0,7);ctx.stroke();
    ctx.beginPath();ctx.moveTo(cx-8,cy-9);ctx.lineTo(cx-8,cy+9);ctx.lineTo(cx+8,cy);ctx.closePath();
    ctx.fillStyle=lit?'#ffd60a':'rgba(142,202,230,.35)';ctx.fill();
    ctx.beginPath();ctx.moveTo(cx+10,cy-9);ctx.lineTo(cx+10,cy+9);ctx.stroke();
    ctx.fillStyle='#e0fbfc';ctx.fillText(lit?'LED ON':'LED',cx,cy+32);}
  });
 }
 function readout(){
  const{missing,connected,lit}=check();const lines=[];
  if(lit)lines.push('💡 LED is ON — complete circuit: battery → switch → resistor → LED.');
  else{
   if(missing.length)lines.push('Still to place: '+missing.join(', ')+'.');
   if(!missing.length&&!connected)lines.push('All parts are on the board but not joined up — add wires so every part touches the next in one chain (diagonals do not count).');
   if(!missing.length&&connected&&!switchClosed)lines.push('Circuit is complete but the switch is OFF — tap the switch to close it.');
   if(!cells.size)lines.push('Tip: tap “Load a working example”, then try removing a wire or opening the switch.');
  }
  lines.push('Remember: a real LED needs the resistor to limit current, and polarity (+/−) matters.');
  setOutput(r,lines.join('\n'));
 }
 qa(r,'[data-tool]').forEach(b=>b.addEventListener('click',()=>{
  tool=b.dataset.tool;
  qa(r,'[data-tool]').forEach(x=>{x.setAttribute('aria-pressed',String(x===b));
   x.style.outline=x===b?'2px solid currentColor':'';});}));
 q(r,'[data-tool="led"]').style.outline='2px solid currentColor';
 cv.addEventListener('pointerdown',e=>{
  const p=canvasPos(cv,e,w,ch);
  const x=Math.floor((p.x-OX)/CELL),y=Math.floor((p.y-OY)/CELL);
  if(x<0||y<0||x>=COLS||y>=ROWS)return;
  const k=key(x,y),existing=cells.get(k);
  if(tool==='eraser')cells.delete(k);
  else if(existing==='switch'&&tool==='switch')switchClosed=!switchClosed;
  else cells.set(k,tool);
  draw();readout();
 });
 onAction(r,'preset',()=>{cells.clear();switchClosed=true;
  [[1,2,'battery'],[2,2,'wire'],[3,2,'resistor'],[4,2,'led'],[5,2,'switch'],[6,2,'wire'],
   [6,3,'wire'],[6,4,'wire'],[5,4,'wire'],[4,4,'wire'],[3,4,'wire'],[2,4,'wire'],[1,4,'wire'],[1,3,'wire']]
   .forEach(([x,y,t])=>cells.set(key(x,y),t));
  draw();readout();});
 onAction(r,'clear',()=>{cells.clear();draw();readout();});
 const anim=animator((dt,t)=>draw(t));
 playPause(r,anim,()=>draw());
 draw();readout();
 return()=>anim.stop();
},
// 285 Spectrum analyser simulator (generated signal, computed DFT — no microphone)
'spectrum-analyser-sim':(r,h,u)=>{
 r.innerHTML=intro('A spectrum analyser fed by a generated mix of three tones plus noise — no microphone needed. The bars are a real DFT (discrete Fourier transform) of the simulated signal. Drag on the graph to sweep Tone A.')
  +rangeIn(u,'f1','Tone A frequency (Hz)',60,3500,10,440,' Hz')
  +rangeIn(u,'a1','Tone A level (%)',0,100,1,80,'%')
  +rangeIn(u,'f2','Tone B frequency (Hz)',60,3500,10,880,' Hz')
  +rangeIn(u,'a2','Tone B level (%)',0,100,1,50,'%')
  +rangeIn(u,'f3','Tone C frequency (Hz)',60,3500,10,1320,' Hz')
  +rangeIn(u,'a3','Tone C level (%)',0,100,1,30,'%')
  +rangeIn(u,'noise','Noise level (%)',0,60,1,10,'%')
  +canvasField(u,'Spectrum graph — drag to sweep Tone A',640,360)
  +btnRow(btn('play','⏸ Pause'))
  +outputBox(u,'Readout',5,'spectrum.txt');
 wireRangeOutputs(r);
 const{cv,ctx,w,h:ch}=setupCanvas(r,640,360);
 const N=256,SR=8000,BINS=N/2;let frameNo=0;
 function spectrum(t){
  const tones=[[num(r,'f1'),num(r,'a1')/100],[num(r,'f2'),num(r,'a2')/100],[num(r,'f3'),num(r,'a3')/100]];
  let seed=1234567+frameNo*99991;
  const rand=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648*2-1;};
  const samples=new Float64Array(N);
  for(let i=0;i<N;i++){const tt=t+i/SR;let v=rand()*num(r,'noise')/100*0.6;
   tones.forEach(([f,a])=>v+=a*Math.sin(2*Math.PI*f*tt));
   samples[i]=v*(0.5-0.5*Math.cos(2*Math.PI*i/(N-1)));} // Hann window
  const mags=new Float64Array(BINS);
  for(let k=0;k<BINS;k++){let re=0,im=0;
   for(let i=0;i<N;i++){const ang=-2*Math.PI*k*i/N;re+=samples[i]*Math.cos(ang);im+=samples[i]*Math.sin(ang);}
   mags[k]=Math.hypot(re,im)/N*4;}
  return mags;
 }
 function draw(t=0){
  frameNo++;const mags=spectrum(t);
  ctx.fillStyle='#071018';ctx.fillRect(0,0,w,ch);
  const base=ch-38,top=24,bw=(w-56)/BINS;
  ctx.strokeStyle='rgba(120,200,255,.25)';ctx.fillStyle='#8ecae6';ctx.font='12px system-ui';ctx.textAlign='center';
  [0,1000,2000,3000,4000].forEach(f=>{const x=40+f/4000*(w-56);
   ctx.beginPath();ctx.moveTo(x,top);ctx.lineTo(x,base);ctx.stroke();ctx.fillText(f===0?'0':(f/1000)+'k',x,ch-16);});
  ctx.fillText('Hz',w-22,ch-16);
  for(let k=0;k<BINS;k++){
   const db=20*Math.log10(mags[k]+1e-6),frac=clamp((db+70)/70,0,1),bh=frac*(base-top);
   ctx.fillStyle=frac>0.75?'#ff6b6b':frac>0.45?'#ffd60a':'#39ff88';
   ctx.fillRect(40+k*bw,base-bh,Math.max(bw-0.6,1),bh);}
  ctx.strokeStyle='#5bc0de';ctx.beginPath();ctx.moveTo(40,base);ctx.lineTo(w-16,base);ctx.stroke();
 }
 function readout(){
  const peaks=[[num(r,'f1'),num(r,'a1'),'A'],[num(r,'f2'),num(r,'a2'),'B'],[num(r,'f3'),num(r,'a3'),'C']]
   .filter(([,a])=>a>0).sort((x,y)=>y[1]-x[1]);
  setOutput(r,(peaks.length?'Strongest peaks: '+peaks.map(([f,a,n])=>`Tone ${n} at ${f} Hz (${a}%)`).join(' · '):'All tones are at 0% — only noise is showing.')
   +`\nNoise floor rises with the noise slider. Graph: 0–4 kHz, bar height in decibels (log scale), DFT size ${N}.`);
 }
 const anim=animator((dt,t)=>draw(t));
 playPause(r,anim,()=>draw());
 onInput(r,()=>{draw();readout();});
 let dragging=false;
 const dragTo=(e)=>{const p=canvasPos(cv,e,w,ch);
  const el=q(r,'[data-field="f1"]');el.value=clamp(Math.round((p.x-40)/(w-56)*4000/10)*10,60,3500);
  el.dispatchEvent(new Event('input',{bubbles:true}));};
 cv.addEventListener('pointerdown',e=>{dragging=true;cv.setPointerCapture?.(e.pointerId);dragTo(e);});
 cv.addEventListener('pointermove',e=>{if(dragging)dragTo(e);});
 cv.addEventListener('pointerup',()=>dragging=false);cv.addEventListener('pointercancel',()=>dragging=false);
 draw();readout();
 return()=>anim.stop();
},

// 286 Capacitor code calculator
'capacitor-code-calculator':(r,h,u)=>simple(r,u,'Decode the 3-digit code printed on ceramic and film capacitors: first two digits, then the number of zeros, in picofarads. Add the tolerance letter if there is one (J = ±5%, K = ±10%, M = ±20%).',
 textIn(u,'code','Capacitor code','104K','','Examples: 104K, 472J, 103, 4R7'),
 ()=>{const x=capacitorCode(val(r,'code'));return x.error||
  `${val(r,'code').trim().toUpperCase()} = ${x.formatted}\n= ${fmt(x.picofarads)} pF = ${fmt(x.nanofarads)} nF = ${fmt(x.microfarads)} µF\nTolerance: ${x.toleranceLabel}`;},
 'capacitor.txt'),
// 287 Voltage divider calculator
'voltage-divider-calculator':(r,h,u)=>simple(r,u,'Two resistors in series split a voltage. R1 is the top resistor (to Vin), R2 goes to ground — the output is taken across R2. Assumes nothing else is connected to the output; a load there will pull the voltage down.',
 numIn(u,'vin','Input voltage Vin (V)',12)+numIn(u,'r1','R1 — top resistor (Ω)',1000)+numIn(u,'r2','R2 — bottom resistor to ground (Ω)',1000),
 ()=>{const x=voltageDivider(num(r,'vin'),num(r,'r1'),num(r,'r2'));return x.error||
  `Vout = ${fmt(x.vout,5)} V  (ratio ${fmt(x.ratio,4)} of Vin)\nCurrent through both resistors: ${fmt(x.current*1000,5)} mA\nPower: R1 ${fmt(x.powerR1,4)} W · R2 ${fmt(x.powerR2,4)} W · total ${fmt(x.powerTotal,4)} W\nPick resistors rated at least double their power above.`;},
 'voltage-divider.txt'),
// 288 Battery runtime calculator
'battery-runtime-calculator':(r,h,u)=>simple(r,u,'How long a battery will run a load. Efficiency covers converter losses and not draining the battery completely — 80–90% is realistic for a power bank, less for an old battery.',
 numIn(u,'mah','Battery capacity (mAh)',10000)+numIn(u,'v','Battery voltage (V)',3.7,'','Phone/power-bank cells are usually 3.7V; USB output is 5V.')
 +numIn(u,'load','Load power (W)',5)+numIn(u,'eff','Efficiency / usable capacity (%)',85),
 ()=>{const x=batteryRuntime(num(r,'mah'),num(r,'v'),num(r,'load'),num(r,'eff'));return x.error||
  `Stored energy: ${fmt(x.wattHours,5)} Wh\nUsable after losses: ${fmt(x.usableWh,5)} Wh\nRuntime at ${fmt(num(r,'load'))} W: about ${fmt(x.hours,4)} hours (${fmt(x.minutes,4)} minutes)\nAverage current drawn: about ${fmt(x.currentA,4)} A`;},
 'battery-runtime.txt'),
// 289 Coax cable loss calculator
'coax-cable-loss-calculator':(r,h,u)=>simple(r,u,'Approximate signal loss in common 50 Ω coax cables (typical datasheet figures, loss rising with the square root of frequency). Your exact cable, connectors and bends will differ a bit — treat this as a planning estimate.',
 selectIn(u,'type','Cable type',Object.entries(COAX_TYPES).map(([k,v])=>[k,v.label]),'RG58')
 +numIn(u,'freq','Frequency (MHz)',145)+numIn(u,'len','Cable length (m)',15)+numIn(u,'power','Transmitter power in (W)',10),
 ()=>{const x=coaxLoss(val(r,'type'),num(r,'freq'),num(r,'len'));if(x.error)return x.error;
  const pin=num(r,'power');
  return `${x.type} at ${fmt(x.freqMHz)} MHz\nLoss: about ${fmt(x.lossPer100m,4)} dB per 100 m\nYour ${fmt(x.lengthM)} m run loses about ${fmt(x.lossDb,4)} dB\nPower reaching the antenna: ${fmt(x.powerOutPercent,4)}%`+
   (pin>0?` — ${fmt(pin*x.powerFraction,4)} W out for ${fmt(pin)} W in (${fmt(pin*(1-x.powerFraction),4)} W warmed the cable).`:'.');},
 'coax-loss.txt'),
// 290 DTMF tone generator
'dtmf-tone-generator':(r,h,u)=>{
 const KEYS=['1','2','3','A','4','5','6','B','7','8','9','C','*','0','#','D'];
 r.innerHTML=intro('The two-tone beeps a phone keypad makes (DTMF): each key mixes one row tone and one column tone. Tap keys to hear them and build a sequence, or type a number and play it back. Sound starts on your first tap.')
  +field(u,'keypad','Keypad',`<div style="display:grid;grid-template-columns:repeat(4,minmax(52px,72px));gap:8px">${KEYS.map(k=>`<button type="button" class="btn ${'ABCD'.includes(k)?'btn-ghost':'btn-primary'}" data-key="${k}" style="min-height:52px;font-size:1.15rem">${k}</button>`).join('')}</div>`)
  +textIn(u,'seq','Sequence','0800 123 456','','Digits, *, # and A–D. Spaces are ignored.')
  +rangeIn(u,'vol','Volume (%)',5,100,1,50,'%')
  +btnRow(btn('playseq','▶ Play sequence',true)+btn('stop','⏸ Stop')+btn('clear','Clear sequence'))
  +outputBox(u,'Readout',4,'dtmf.txt');
 wireRangeOutputs(r);
 const audio=audioKit();let timers=[],playing=false;
 function tone(key,dur=0.2){
  const f=dtmfFreqs(key);if(f.error)return;
  const ac=audio.get();if(!ac){setOutput(r,'WebAudio is not available in this browser.');return;}
  const gain=ac.createGain(),t=ac.currentTime,vol=num(r,'vol')/100*0.28;
  gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(vol,t+0.012);
  gain.gain.setValueAtTime(vol,t+dur-0.03);gain.gain.linearRampToValueAtTime(0,t+dur);
  gain.connect(ac.destination);
  [f.low,f.high].forEach(fr=>{const o=ac.createOscillator();o.type='sine';o.frequency.value=fr;
   o.connect(gain);o.start(t);o.stop(t+dur+0.05);});
  setOutput(r,`Key ${f.key}: ${f.low} Hz + ${f.high} Hz`);
 }
 const stop=()=>{timers.forEach(clearTimeout);timers=[];playing=false;};
 qa(r,'[data-key]').forEach(b=>{
  const press=()=>{tone(b.dataset.key);
   const el=q(r,'[data-field="seq"]');el.value=(el.value+b.dataset.key).slice(-40);};
  b.addEventListener('pointerdown',e=>{e.preventDefault();press();});
  b.addEventListener('click',e=>{if(e.detail===0)press();});
 });
 onAction(r,'clear',()=>{q(r,'[data-field="seq"]').value='';setOutput(r,'Sequence cleared.');});
 onAction(r,'stop',()=>{stop();setOutput(r,'Stopped.');});
 onAction(r,'playseq',()=>{
  stop();const seq=val(r,'seq').toUpperCase().replace(/[^0-9*#ABCD]/g,'');
  if(!seq){setOutput(r,'Type or tap a sequence first.');return;}
  playing=true;
  [...seq].forEach((k,i)=>timers.push(setTimeout(()=>{
   tone(k,0.22);
   if(i===seq.length-1){playing=false;setTimeout(()=>{if(!playing)setOutput(r,`Played ${seq.length} keys: ${seq}`);},300);}
  },i*340)));
 });
 setOutput(r,'Tap a key, or press Play sequence.');
 return()=>{stop();audio.close();};
},
// 315 Solar panel estimator
'solar-panel-estimator':(r,h,u)=>simple(r,u,'Rough solar yield: panel watts × peak sun hours per day. UK peak sun hours average roughly 1 in winter to 4–5 in summer (about 2.5–3 across the year in the south). Efficiency covers inverter, wiring, dirt and not pointing perfectly at the sun.',
 numIn(u,'w','Panel rating (W each)',400)+numIn(u,'count','Number of panels',6)
 +numIn(u,'hours','Peak sun hours per day',3,'','Try 1 for a UK winter day, 4.5 for summer.')
 +numIn(u,'eff','System efficiency (%)',82)+numIn(u,'batt','Battery size (Wh, 0 if none)',5000,'','e.g. a 5 kWh home battery = 5000.'),
 ()=>{const totalW=num(r,'w')*Math.max(num(r,'count')||0,0);
  const x=solarEstimate(totalW,num(r,'hours'),num(r,'eff'),num(r,'batt'));return x.error||
  `Array size: ${fmt(totalW)} W peak\nPer day: about ${fmt(x.dailyKwh,4)} kWh\nPer month (30 days): about ${fmt(x.monthlyKwh,4)} kWh\nPer year at this rate: about ${fmt(x.yearlyKwh,4)} kWh`+
  (x.chargeHours?`\nCharging a ${fmt(num(r,'batt'))} Wh battery from empty: about ${fmt(x.chargeHours,4)} peak-sun hours, i.e. roughly ${fmt(x.chargeDays,3)} days of this sunshine (ignoring what the house uses meanwhile).`:'');},
 'solar-estimate.txt'),
};
export const mountCatU=makeMount(M,'u');
