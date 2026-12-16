// Category O tools (212-219) Education & Learning. Clean-room originals;
// element names/symbols/masses are standard reference facts. All local.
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

export const CAT_O_IDS=['flashcards-spaced-repetition','times-tables-trainer','periodic-table-explorer','fraction-calculator','triangle-geometry-solver','prime-factorisation','molar-mass-calculator','equation-solver'];
/* Flashcards + spaced repetition (SM-2-lite, on-device) */
export function parseCards(text){return String(text||'').split('\n').map(l=>l.trim()).filter(Boolean).map(l=>{const i=l.indexOf('|');return i<0?{front:l,back:''}:{front:l.slice(0,i).trim(),back:l.slice(i+1).trim()};}).filter(c=>c.front);}
export function reviewCard(card,grade,today=new Date()){
  const g=Math.max(0,Math.min(5,Number(grade)||0));
  let {ease=2.5,interval=0,reps=0}=card||{};
  if(g<3){reps=0;interval=1;}else{reps+=1;interval=reps===1?1:reps===2?6:Math.round(interval*ease);}
  ease=Math.max(1.3,ease+(0.1-(5-g)*(0.08+(5-g)*0.02)));
  const due=new Date(today);due.setDate(due.getDate()+interval);
  return {...card,ease:Number(ease.toFixed(2)),interval,reps,due:due.toISOString().slice(0,10)};
}
function mountFlash(root,h,uid){
  root.innerHTML=intro('Make flashcards (front | back, one per line), flip them, grade yourself — spaced repetition schedules the next review. Deck and progress stay on this device.')
  +areaIn(uid,'deck','Your deck (front | back)','Capital of France | Paris\nH2O | Water\n7 × 8 | 56',5)
  +btnRow(btn('start','Start review',true)+btn('save','Save deck'))
  +previewBox('Card')+outputBox(uid,'Deck summary (copy / download)',4,'flashcards.txt');
  let cards=[],idx=0,flipped=false;
  const load=()=>{try{return JSON.parse(localStorage.getItem('vorhand-flashcards')||'null');}catch{return null;}};
  const saved=load(); if(saved?.text) q(root,'[data-field="deck"]').value=saved.text;
  function show(){
    if(!cards.length){setPreview(root,'<p>No cards yet.</p>');return;}
    const c=cards[idx%cards.length];
    setPreview(root,`<div style="border:1px solid rgba(127,160,140,.4);border-radius:16px;padding:22px;text-align:center;min-height:110px;display:grid;place-items:center"><div><p style="font-size:1.4rem;font-weight:750;margin:.2rem">${esc(flipped?c.back||'(no back)':c.front)}</p><p class="muted">Card ${(idx%cards.length)+1} of ${cards.length}${c.due?' · due '+esc(c.due):''}</p></div></div>`
    +btnRow(btn('flip',flipped?'Show front':'Flip')+btn('again','Again')+btn('good','Good',true)+btn('easy','Easy')));
    onAction(root,'flip',()=>{flipped=!flipped;show();});
    for(const [a,g] of [['again',1],['good',4],['easy',5]]) onAction(root,a,()=>{
      cards[idx%cards.length]=reviewCard(cards[idx%cards.length],g);idx++;flipped=false;
      try{localStorage.setItem('vorhand-flashcards',JSON.stringify({text:val(root,'deck'),cards}));}catch{}
      show();summary();
    });
  }
  function summary(){setOutput(root,cards.map(c=>`${c.front} | ${c.back}${c.due?' | due '+c.due+' (every '+c.interval+'d)':''}`).join('\n'));}
  onAction(root,'start',()=>{cards=parseCards(val(root,'deck'));idx=0;flipped=false;show();summary();});
  onAction(root,'save',()=>{cards=parseCards(val(root,'deck'));try{localStorage.setItem('vorhand-flashcards',JSON.stringify({text:val(root,'deck'),cards}));}catch{}h.setStatus('Deck saved on this device.','ok');summary();});
  cards=parseCards(val(root,'deck'));show();summary();
}
/* Times tables */
export function timesQuestion(table,seed){const a=table==='mix'?2+Math.floor(seed*11):Number(table);const b=2+Math.floor(((seed*997)%1)*11);return{a,b,answer:a*b};}
function mountTimes(root,h,uid){
  root.innerHTML=intro('Practise multiplication tables with instant feedback and a running score.')
  +selectIn(uid,'table','Table',[['mix','Mixed 2–12'],...Array.from({length:11},(_,i)=>[String(i+2),(i+2)+' times table'])],'mix')
  +previewBox('Question')+numIn(uid,'answer','Your answer','','inputmode="numeric"')
  +btnRow(btn('check','Check',true)+btn('next','Next question'))+outputBox(uid,'Score (copy / download)',3,'times-tables.txt');
  let qn=timesQuestion('mix',Math.random()),score=0,total=0,streak=0;
  const show=()=>setPreview(root,`<p style="font-size:2rem;font-weight:800;text-align:center">${qn.a} × ${qn.b} = ?</p>`);
  const summary=()=>setOutput(root,`Score: ${score}/${total}${total?' ('+Math.round(score/total*100)+'%)':''} · streak ${streak}`);
  onAction(root,'check',()=>{total++;if(Number(val(root,'answer'))===qn.answer){score++;streak++;h.setStatus('Correct! 🎉','ok');}else{streak=0;h.setStatus(`Not quite — ${qn.a} × ${qn.b} = ${qn.answer}.`,'error');}summary();qn=timesQuestion(val(root,'table'),Math.random());q(root,'[data-field="answer"]').value='';show();});
  onAction(root,'next',()=>{qn=timesQuestion(val(root,'table'),Math.random());show();});
  show();summary();
}
/* Periodic table */
const ELEMENTS_RAW='H Hydrogen 1.008|He Helium 4.003|Li Lithium 6.94|Be Beryllium 9.012|B Boron 10.81|C Carbon 12.011|N Nitrogen 14.007|O Oxygen 15.999|F Fluorine 18.998|Ne Neon 20.180|Na Sodium 22.990|Mg Magnesium 24.305|Al Aluminium 26.982|Si Silicon 28.085|P Phosphorus 30.974|S Sulfur 32.06|Cl Chlorine 35.45|Ar Argon 39.948|K Potassium 39.098|Ca Calcium 40.078|Sc Scandium 44.956|Ti Titanium 47.867|V Vanadium 50.942|Cr Chromium 51.996|Mn Manganese 54.938|Fe Iron 55.845|Co Cobalt 58.933|Ni Nickel 58.693|Cu Copper 63.546|Zn Zinc 65.38|Ga Gallium 69.723|Ge Germanium 72.630|As Arsenic 74.922|Se Selenium 78.971|Br Bromine 79.904|Kr Krypton 83.798|Rb Rubidium 85.468|Sr Strontium 87.62|Y Yttrium 88.906|Zr Zirconium 91.224|Nb Niobium 92.906|Mo Molybdenum 95.95|Tc Technetium 98|Ru Ruthenium 101.07|Rh Rhodium 102.91|Pd Palladium 106.42|Ag Silver 107.87|Cd Cadmium 112.41|In Indium 114.82|Sn Tin 118.71|Sb Antimony 121.76|Te Tellurium 127.60|I Iodine 126.90|Xe Xenon 131.29|Cs Caesium 132.91|Ba Barium 137.33|La Lanthanum 138.91|Ce Cerium 140.12|Pr Praseodymium 140.91|Nd Neodymium 144.24|Pm Promethium 145|Sm Samarium 150.36|Eu Europium 151.96|Gd Gadolinium 157.25|Tb Terbium 158.93|Dy Dysprosium 162.50|Ho Holmium 164.93|Er Erbium 167.26|Tm Thulium 168.93|Yb Ytterbium 173.05|Lu Lutetium 174.97|Hf Hafnium 178.49|Ta Tantalum 180.95|W Tungsten 183.84|Re Rhenium 186.21|Os Osmium 190.23|Ir Iridium 192.22|Pt Platinum 195.08|Au Gold 196.97|Hg Mercury 200.59|Tl Thallium 204.38|Pb Lead 207.2|Bi Bismuth 208.98|Po Polonium 209|At Astatine 210|Rn Radon 222|Fr Francium 223|Ra Radium 226|Ac Actinium 227|Th Thorium 232.04|Pa Protactinium 231.04|U Uranium 238.03|Np Neptunium 237|Pu Plutonium 244|Am Americium 243|Cm Curium 247|Bk Berkelium 247|Cf Californium 251|Es Einsteinium 252|Fm Fermium 257|Md Mendelevium 258|No Nobelium 259|Lr Lawrencium 266|Rf Rutherfordium 267|Db Dubnium 268|Sg Seaborgium 269|Bh Bohrium 270|Hs Hassium 277|Mt Meitnerium 278|Ds Darmstadtium 281|Rg Roentgenium 282|Cn Copernicium 285|Nh Nihonium 286|Fl Flerovium 289|Mc Moscovium 290|Lv Livermorium 293|Ts Tennessine 294|Og Oganesson 294';
export const ELEMENTS=ELEMENTS_RAW.split('|').map((s,i)=>{const p=s.split(' ');return{n:i+1,symbol:p[0],name:p[1],mass:Number(p[2])};});
export function findElement(query){const q=String(query||'').trim().toLowerCase();if(!q)return null;return ELEMENTS.find(e=>e.symbol.toLowerCase()===q||e.name.toLowerCase()===q||String(e.n)===q)||ELEMENTS.find(e=>e.name.toLowerCase().includes(q))||null;}
function mountPeriodic(root,h,uid){
  root.innerHTML=intro('All 118 elements: search by symbol, name or atomic number, or tap a tile.')
  +textIn(uid,'query','Search (e.g. Fe, iron, 26)','Fe')+previewBox('Element')+outputBox(uid,'Element facts (copy / download)',5,'element.txt');
  function run(){
    const e=findElement(val(root,'query'));
    const grid=ELEMENTS.map(x=>`<button type="button" data-el="${x.symbol}" title="${esc(x.name)}" style="min-height:44px;border-radius:10px;border:1px solid rgba(127,160,140,${e&&x.n===e.n?'.95':'.35'});background:${e&&x.n===e.n?'rgba(46,229,157,.18)':'transparent'};color:inherit;cursor:pointer;padding:2px"><small>${x.n}</small><br><strong>${x.symbol}</strong></button>`).join('');
    setPreview(root,(e?`<p style="font-size:1.3rem"><strong>${e.n}. ${esc(e.name)} (${e.symbol})</strong> · atomic mass ≈ ${e.mass}</p>`:'<p>No element matches.</p>')
      +`<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(52px,1fr));gap:6px">${grid}</div>`);
    qa(root,'[data-el]').forEach(b=>b.addEventListener('click',()=>{q(root,'[data-field="query"]').value=b.dataset.el;run();}));
    setOutput(root,e?`${e.n}. ${e.name} (${e.symbol})\nAtomic mass ≈ ${e.mass} u`:'No element matches.');
  }
  onInput(root,run);run();
}
/* Fractions */
const gcd=(a,b)=>b?gcd(b,a%b):Math.abs(a);
export function fractionCalc(a,b,c,d,op){
  a=Number(a);b=Number(b);c=Number(c);d=Number(d);
  if(![a,b,c,d].every(Number.isFinite)||b===0||d===0)return{error:'Denominators cannot be zero.'};
  let n,den;
  if(op==='+'){n=a*d+c*b;den=b*d;}else if(op==='-'){n=a*d-c*b;den=b*d;}
  else if(op==='×'){n=a*c;den=b*d;}else{if(c===0)return{error:'Cannot divide by zero.'};n=a*d;den=b*c;}
  const g=gcd(n,den)||1;n/=g;den/=g;if(den<0){n=-n;den=-den;}
  return{numerator:n,denominator:den,decimal:n/den,mixed:den===1?String(n):`${Math.trunc(n/den)} ${Math.abs(n%den)}/${den}`.replace(/^0 /,'')};
}
function mountFraction(root,h,uid){
  root.innerHTML=intro('Add, subtract, multiply and divide fractions — simplified, with decimal and mixed-number forms.')
  +numIn(uid,'a','First numerator',3)+numIn(uid,'b','First denominator',4)
  +selectIn(uid,'op','Operation',[['+','+ add'],['-','− subtract'],['×','× multiply'],['÷','÷ divide']],'+')
  +numIn(uid,'c','Second numerator',1)+numIn(uid,'d','Second denominator',6)
  +outputBox(uid,'Result (copy / download)',4,'fraction.txt');
  const run=()=>{const r=fractionCalc(num(root,'a'),num(root,'b'),num(root,'c'),num(root,'d'),val(root,'op'));
    setOutput(root,r.error?r.error:`= ${r.numerator}/${r.denominator}\nMixed: ${r.mixed}\nDecimal: ${fmt(r.decimal)}`);};
  onInput(root,run);run();
}
/* Triangle */
export function triangleSolve(a,b,c){
  a=Number(a);b=Number(b);c=Number(c);
  if(![a,b,c].every(x=>Number.isFinite(x)&&x>0))return{error:'Enter three positive side lengths.'};
  if(a+b<=c||a+c<=b||b+c<=a)return{error:'Those sides cannot form a triangle (triangle inequality).'};
  const s=(a+b+c)/2,area=Math.sqrt(s*(s-a)*(s-b)*(s-c));
  const ang=(x,y,z)=>Math.acos(Math.min(1,Math.max(-1,(y*y+z*z-x*x)/(2*y*z))))*180/Math.PI;
  const type=a===b&&b===c?'Equilateral':(a===b||b===c||a===c)?'Isosceles':'Scalene';
  const right=Math.abs(a*a+b*b-c*c)<1e-9||Math.abs(b*b+c*c-a*a)<1e-9||Math.abs(a*a+c*c-b*b)<1e-9;
  return{perimeter:a+b+c,area,angles:[ang(a,b,c),ang(b,a,c),ang(c,a,b)],type:right?type+' right-angled':type};
}
function mountTriangle(root,h,uid){
  root.innerHTML=intro('Enter three side lengths: get angles, area (Heron), perimeter and triangle type.')
  +numIn(uid,'a','Side a',3)+numIn(uid,'b','Side b',4)+numIn(uid,'c','Side c',5)
  +outputBox(uid,'Result (copy / download)',6,'triangle.txt');
  const run=()=>{const r=triangleSolve(num(root,'a'),num(root,'b'),num(root,'c'));
    setOutput(root,r.error?r.error:`Type: ${r.type}\nAngles: ${r.angles.map(x=>fmt(x,5)+'°').join(', ')}\nArea: ${fmt(r.area)}\nPerimeter: ${fmt(r.perimeter)}`);};
  onInput(root,run);run();
}
/* Primes */
export function primeFactorise(n){
  n=Math.floor(Math.abs(Number(n)));if(!Number.isFinite(n)||n<2)return{error:'Enter a whole number of 2 or more.'};
  if(n>1e12)return{error:'Keep it under 1,000,000,000,000 for instant factoring.'};
  const f=[];let x=n;
  for(let p=2;p*p<=x;p+=p===2?1:2){while(x%p===0){f.push(p);x/=p;}}
  if(x>1)f.push(x);
  const powers=[];for(const p of f){const last=powers[powers.length-1];if(last&&last[0]===p)last[1]++;else powers.push([p,1]);}
  return{factors:f,powers,isPrime:f.length===1};
}
function mountPrime(root,h,uid){
  root.innerHTML=intro('Break any whole number into prime factors, with powers.')
  +numIn(uid,'n','Number',360)+outputBox(uid,'Result (copy / download)',4,'prime-factors.txt');
  const run=()=>{const n=num(root,'n'),r=primeFactorise(n);
    setOutput(root,r.error?r.error:`${Math.floor(Math.abs(n))} = ${r.factors.join(' × ')}\n= ${r.powers.map(([p,e])=>e>1?p+'^'+e:p).join(' × ')}${r.isPrime?'\nThis number is prime.':''}`);};
  onInput(root,run);run();
}
/* Molar mass */
const MASSES=Object.fromEntries(ELEMENTS.map(e=>[e.symbol,e.mass]));
export function molarMass(formula){
  const s=String(formula||'').trim();if(!s)return{error:'Enter a formula like H2O or Ca(OH)2.'};
  let i=0;
  function parse(stop){
    let total=0;const counts={};
    while(i<s.length&&s[i]!==stop){
      if(s[i]==='('){i++;const inner=parse(')');if(inner.error)return inner;if(s[i]!==')')return{error:'Missing closing bracket.'};i++;
        let num='';while(/\d/.test(s[i]||''))num+=s[i++];const m=num?Number(num):1;
        total+=inner.total*m;for(const k in inner.counts)counts[k]=(counts[k]||0)+inner.counts[k]*m;}
      else if(/[A-Z]/.test(s[i])){let sym=s[i++];if(/[a-z]/.test(s[i]||''))sym+=s[i++];
        if(!(sym in MASSES))return{error:'Unknown element: '+sym};
        let num='';while(/\d/.test(s[i]||''))num+=s[i++];const m=num?Number(num):1;
        total+=MASSES[sym]*m;counts[sym]=(counts[sym]||0)+m;}
      else return{error:'Unexpected character: '+s[i]};
    }
    return{total,counts};
  }
  const r=parse('');if(r.error)return r;if(i<s.length)return{error:'Unexpected closing bracket.'};
  return{...r,total:Number(r.total.toFixed(3))};
}
function mountMolar(root,h,uid){
  root.innerHTML=intro('Molar mass from a chemical formula, brackets included — e.g. H2O, CO2, Ca(OH)2, C6H12O6.')
  +textIn(uid,'formula','Formula','Ca(OH)2')+outputBox(uid,'Result (copy / download)',5,'molar-mass.txt');
  const run=()=>{const r=molarMass(val(root,'formula'));
    setOutput(root,r.error?r.error:`Molar mass ≈ ${r.total} g/mol\nAtoms: ${Object.entries(r.counts).map(([k,v])=>k+' × '+v).join(', ')}`);};
  onInput(root,run);run();
}
/* Equations */
export function solveEquation(a,b,c){
  a=Number(a);b=Number(b);c=Number(c);
  if(![a,b,c].every(Number.isFinite))return{error:'Enter numbers for a, b and c.'};
  if(a===0){if(b===0)return{error:c===0?'Every x works (identity).':'No solution.'};return{roots:[-c/b],kind:'Linear'};}
  const disc=b*b-4*a*c;
  if(disc<0)return{kind:'Quadratic',discriminant:disc,roots:[],note:'No real roots (discriminant is negative).'};
  const sq=Math.sqrt(disc);
  return{kind:'Quadratic',discriminant:disc,roots:[(-b+sq)/(2*a),(-b-sq)/(2*a)]};
}
function mountEquation(root,h,uid){
  root.innerHTML=intro('Solve ax² + bx + c = 0 (or a linear equation with a = 0).')
  +numIn(uid,'a','a',1)+numIn(uid,'b','b',-5)+numIn(uid,'c','c',6)
  +outputBox(uid,'Result (copy / download)',5,'equation.txt');
  const run=()=>{const r=solveEquation(num(root,'a'),num(root,'b'),num(root,'c'));
    setOutput(root,r.error?r.error:`${r.kind}${r.discriminant!==undefined?'\nDiscriminant: '+fmt(r.discriminant):''}\n${r.roots.length?'x = '+r.roots.map(x=>fmt(x)).join('  or  x = '):r.note}`);};
  onInput(root,run);run();
}
const MOUNTERS={'flashcards-spaced-repetition':mountFlash,'times-tables-trainer':mountTimes,'periodic-table-explorer':mountPeriodic,'fraction-calculator':mountFraction,'triangle-geometry-solver':mountTriangle,'prime-factorisation':mountPrime,'molar-mass-calculator':mountMolar,'equation-solver':mountEquation};
export const mountCatO=makeMount(MOUNTERS,'o');
