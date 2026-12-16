// Category R tools (228-245) Home, DIY, Automotive, Construction & Gardening.
// Clean-room originals; standard formulas. All local.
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

export const CAT_R_IDS=['paint-quantity-calculator','wallpaper-roll-calculator','flooring-tile-calculator','concrete-volume-calculator','brick-mortar-calculator','roof-pitch-area-calculator','staircase-calculator','insulation-plasterboard-calculator','electricity-cost-calculator','tyre-size-comparison','wheel-offset-calculator','gear-speed-calculator','power-to-weight-0-60','engine-displacement-compression','plant-spacing-seed-calculator','soil-compost-volume','fertiliser-dilution-watering','timber-volume-calculator'];
const pos=(...xs)=>xs.every(x=>Number.isFinite(x)&&x>0);
export function paintQuantity(length,width,height,coats,coverage,openings=0){
 length=+length;width=+width;height=+height;coats=+coats;coverage=+coverage;openings=+openings||0;
 if(!pos(length,width,height,coats,coverage))return{error:'Enter positive room size, coats and coverage.'};
 const wallArea=Math.max(0,2*(length+width)*height-openings);
 const litres=wallArea*coats/coverage;
 return{wallArea,litres,tins5:Math.ceil(litres/5),tins25:Math.ceil(litres/2.5)};
}
export function wallpaperRolls(perimeter,height,rollLength=10.05,rollWidth=0.53,patternRepeat=0){
 perimeter=+perimeter;height=+height;rollLength=+rollLength;rollWidth=+rollWidth;patternRepeat=+patternRepeat||0;
 if(!pos(perimeter,height,rollLength,rollWidth))return{error:'Enter positive wall and roll sizes.'};
 const drop=height+patternRepeat+0.1;
 const dropsPerRoll=Math.max(1,Math.floor(rollLength/drop));
 const drops=Math.ceil(perimeter/rollWidth);
 return{drops,dropsPerRoll,rolls:Math.ceil(drops/dropsPerRoll),dropLength:drop};
}
export function flooringTiles(length,width,tileLengthCm,tileWidthCm,wastePct=10,perPack=10){
 length=+length;width=+width;tileLengthCm=+tileLengthCm;tileWidthCm=+tileWidthCm;wastePct=+wastePct||0;perPack=+perPack||1;
 if(!pos(length,width,tileLengthCm,tileWidthCm,perPack))return{error:'Enter positive floor and tile sizes.'};
 const area=length*width,tileArea=(tileLengthCm/100)*(tileWidthCm/100);
 const tiles=Math.ceil(area/tileArea*(1+wastePct/100));
 return{area,tileArea,tiles,packs:Math.ceil(tiles/perPack)};
}
export function concreteVolume(length,width,depthCm){
 length=+length;width=+width;depthCm=+depthCm;
 if(!pos(length,width,depthCm))return{error:'Enter positive length, width and depth.'};
 const volume=length*width*depthCm/100;
 return{volume,litres:volume*1000,bags25:Math.ceil(volume*1000/12),weightKg:volume*2400};
}
export function brickMortar(length,height,brickLengthMm=215,brickHeightMm=65,jointMm=10){
 length=+length;height=+height;brickLengthMm=+brickLengthMm;brickHeightMm=+brickHeightMm;jointMm=+jointMm||0;
 if(!pos(length,height,brickLengthMm,brickHeightMm))return{error:'Enter positive wall and brick sizes.'};
 const perM2=1/(((brickLengthMm+jointMm)/1000)*((brickHeightMm+jointMm)/1000));
 const bricks=Math.ceil(length*height*perM2*1.05);
 return{area:length*height,perM2,bricks,mortarM3:length*height*0.03};
}
export function roofPitch(span,rise,buildingLength){
 span=+span;rise=+rise;buildingLength=+buildingLength;
 if(!pos(span,rise,buildingLength))return{error:'Enter positive span, rise and length.'};
 const rafter=Math.hypot(span/2,rise);
 return{angle:Math.atan2(rise,span/2)*180/Math.PI,rafter,roofArea:2*rafter*buildingLength,planArea:span*buildingLength};
}
export function staircase(totalRiseMm,targetRiserMm=175,goingMm=250){
 totalRiseMm=+totalRiseMm;targetRiserMm=+targetRiserMm;goingMm=+goingMm;
 if(!pos(totalRiseMm,targetRiserMm,goingMm))return{error:'Enter positive rise and step sizes.'};
 const risers=Math.max(2,Math.round(totalRiseMm/targetRiserMm));
 const riser=totalRiseMm/risers,treads=risers-1;
 return{risers,treads,riser,going:goingMm,totalRun:treads*goingMm,angle:Math.atan2(riser,goingMm)*180/Math.PI};
}
export function insulationBoards(length,width,boardLength=2.4,boardWidth=1.2,wastePct=10){
 length=+length;width=+width;boardLength=+boardLength;boardWidth=+boardWidth;wastePct=+wastePct||0;
 if(!pos(length,width,boardLength,boardWidth))return{error:'Enter positive area and board sizes.'};
 const area=length*width,boardArea=boardLength*boardWidth;
 return{area,boardArea,boards:Math.ceil(area/boardArea*(1+wastePct/100))};
}
export function electricityCost(watts,hoursPerDay,days,pricePerKwh){
 watts=+watts;hoursPerDay=+hoursPerDay;days=+days;pricePerKwh=+pricePerKwh;
 if(!pos(watts,hoursPerDay,days)||!(pricePerKwh>=0))return{error:'Enter positive watts, hours and days, plus a price.'};
 const kwh=watts/1000*hoursPerDay*days;
 return{kwh,cost:kwh*pricePerKwh,perDay:kwh/days*pricePerKwh};
}
export function parseTyre(s){
 const m=String(s||'').trim().match(/^(\d{3})\/(\d{2,3})\s*R\s*(\d{2})$/i);
 if(!m)return null;
 const width=+m[1],aspect=+m[2],rim=+m[3];
 const sidewall=width*aspect/100,diameter=rim*25.4+2*sidewall;
 return{width,aspect,rim,sidewall,diameter,circumference:Math.PI*diameter};
}
export function tyreCompare(a,b){
 const x=parseTyre(a),y=parseTyre(b);
 if(!x||!y)return{error:'Use sizes like 205/55 R16.'};
 return{a:x,b:y,diameterDiffPct:(y.diameter-x.diameter)/x.diameter*100,speedoAt60:60*y.diameter/x.diameter};
}
export function wheelOffset(widthInches,offsetMm,newWidthInches,newOffsetMm){
 widthInches=+widthInches;offsetMm=+offsetMm;newWidthInches=+newWidthInches;newOffsetMm=+newOffsetMm;
 if(!pos(widthInches,newWidthInches)||![offsetMm,newOffsetMm].every(Number.isFinite))return{error:'Enter wheel widths and offsets.'};
 const oldHalf=widthInches*25.4/2,newHalf=newWidthInches*25.4/2;
 return{innerChange:(newHalf+newOffsetMm)-(oldHalf+offsetMm),outerChange:(newHalf-newOffsetMm)-(oldHalf-offsetMm)};
}
export function gearSpeed(rpm,gearRatio,finalDrive,tyreDiameterMm){
 rpm=+rpm;gearRatio=+gearRatio;finalDrive=+finalDrive;tyreDiameterMm=+tyreDiameterMm;
 if(!pos(rpm,gearRatio,finalDrive,tyreDiameterMm))return{error:'Enter positive rpm, ratios and tyre diameter.'};
 const wheelRpm=rpm/(gearRatio*finalDrive);
 const kmh=wheelRpm*Math.PI*tyreDiameterMm/1000*60/1000;
 return{wheelRpm,kmh,mph:kmh/1.609344};
}
export function powerToWeight(bhp,kg){
 bhp=+bhp;kg=+kg;
 if(!pos(bhp,kg))return{error:'Enter positive power and weight.'};
 const perTonne=bhp/(kg/1000);
 // Rough road-car estimate only, labelled as such in the UI.
 const zero60=2.2+900/Math.max(perTonne,1);
 return{perTonne,kw:bhp*0.7457,zero60};
}
export function engineCalc(boreMm,strokeMm,cylinders,clearanceCc){
 boreMm=+boreMm;strokeMm=+strokeMm;cylinders=+cylinders;clearanceCc=+clearanceCc;
 if(!pos(boreMm,strokeMm,cylinders))return{error:'Enter positive bore, stroke and cylinders.'};
 const sweptCc=Math.PI/4*Math.pow(boreMm/10,2)*(strokeMm/10);
 const totalCc=sweptCc*cylinders;
 return{sweptCc,totalCc,litres:totalCc/1000,compression:clearanceCc>0?(sweptCc+clearanceCc)/clearanceCc:null};
}
export function plantSpacing(lengthM,widthM,spacingCm,rowSpacingCm){
 lengthM=+lengthM;widthM=+widthM;spacingCm=+spacingCm;rowSpacingCm=+rowSpacingCm||spacingCm;
 if(!pos(lengthM,widthM,spacingCm,rowSpacingCm))return{error:'Enter positive bed size and spacing.'};
 const perRow=Math.max(1,Math.floor(lengthM*100/spacingCm));
 const rows=Math.max(1,Math.floor(widthM*100/rowSpacingCm));
 return{perRow,rows,plants:perRow*rows,area:lengthM*widthM};
}
export function soilVolume(lengthM,widthM,depthCm,bagLitres=50){
 lengthM=+lengthM;widthM=+widthM;depthCm=+depthCm;bagLitres=+bagLitres||50;
 if(!pos(lengthM,widthM,depthCm,bagLitres))return{error:'Enter positive bed size, depth and bag size.'};
 const litres=lengthM*widthM*depthCm/100*1000;
 return{litres,cubicMetres:litres/1000,bags:Math.ceil(litres/bagLitres)};
}
export function fertiliserDilution(rateMlPerLitre,waterLitres,areaM2,waterPerM2=5){
 rateMlPerLitre=+rateMlPerLitre;waterLitres=+waterLitres;areaM2=+areaM2||0;waterPerM2=+waterPerM2||5;
 if(!pos(rateMlPerLitre,waterLitres))return{error:'Enter a positive dilution rate and water volume.'};
 return{concentrateMl:rateMlPerLitre*waterLitres,waterForArea:areaM2*waterPerM2,concentrateForArea:rateMlPerLitre*areaM2*waterPerM2};
}
export function timberVolume(lengthM,widthMm,thicknessMm,pieces=1,pricePerM3=0){
 lengthM=+lengthM;widthMm=+widthMm;thicknessMm=+thicknessMm;pieces=+pieces||1;pricePerM3=+pricePerM3||0;
 if(!pos(lengthM,widthMm,thicknessMm,pieces))return{error:'Enter positive timber sizes and quantity.'};
 const each=lengthM*(widthMm/1000)*(thicknessMm/1000);
 return{each,total:each*pieces,boardFeet:each*pieces*423.776,cost:each*pieces*pricePerM3};
}
function simple(root,uid,introText,fields,run,file){
 root.innerHTML=intro(introText)+fields+outputBox(uid,'Result (copy / download)',7,file);
 const go=()=>setOutput(root,run());
 onInput(root,go);go();
}
const M={
'paint-quantity-calculator':(r,h,u)=>simple(r,u,'Wall paint needed for a room, allowing for doors/windows and coats.',
 numIn(u,'l','Room length (m)',4)+numIn(u,'w','Room width (m)',3)+numIn(u,'h','Wall height (m)',2.4)+numIn(u,'coats','Coats',2)+numIn(u,'cov','Coverage (m² per litre)',12)+numIn(u,'open','Doors/windows area to subtract (m²)',4),
 ()=>{const x=paintQuantity(num(r,'l'),num(r,'w'),num(r,'h'),num(r,'coats'),num(r,'cov'),num(r,'open'));return x.error||`Wall area to paint: ${fmt(x.wallArea)} m²\nPaint needed: ${fmt(x.litres)} litres\nBuy: ${x.tins25} × 2.5L tins (or ${x.tins5} × 5L)\nAdd a little extra for touch-ups and rough walls.`;},'paint.txt'),
'wallpaper-roll-calculator':(r,h,u)=>simple(r,u,'Wallpaper rolls from wall perimeter, height and pattern repeat. Standard UK roll is 10.05m × 0.53m.',
 numIn(u,'p','Total wall length / perimeter (m)',14)+numIn(u,'h','Wall height (m)',2.4)+numIn(u,'rl','Roll length (m)',10.05)+numIn(u,'rw','Roll width (m)',0.53)+numIn(u,'rep','Pattern repeat (m, 0 if none)',0),
 ()=>{const x=wallpaperRolls(num(r,'p'),num(r,'h'),num(r,'rl'),num(r,'rw'),num(r,'rep'));return x.error||`Drops needed: ${x.drops}\nDrops per roll: ${x.dropsPerRoll} (drop length ${fmt(x.dropLength)} m incl. trimming)\nRolls to buy: ${x.rolls}\nBuy one spare roll from the same batch if you can.`;},'wallpaper.txt'),
'flooring-tile-calculator':(r,h,u)=>simple(r,u,'Tiles or flooring packs for a room, including cutting waste.',
 numIn(u,'l','Room length (m)',4)+numIn(u,'w','Room width (m)',3)+numIn(u,'tl','Tile length (cm)',60)+numIn(u,'tw','Tile width (cm)',30)+numIn(u,'waste','Waste allowance (%)',10)+numIn(u,'pack','Tiles per pack',10),
 ()=>{const x=flooringTiles(num(r,'l'),num(r,'w'),num(r,'tl'),num(r,'tw'),num(r,'waste'),num(r,'pack'));return x.error||`Floor area: ${fmt(x.area)} m²\nTiles needed incl. waste: ${x.tiles}\nPacks to buy: ${x.packs}`;},'flooring.txt'),
'concrete-volume-calculator':(r,h,u)=>simple(r,u,'Concrete volume for a slab or base, plus rough bag count and weight. Always confirm mix and depth for structural work.',
 numIn(u,'l','Length (m)',3)+numIn(u,'w','Width (m)',2)+numIn(u,'d','Depth (cm)',10),
 ()=>{const x=concreteVolume(num(r,'l'),num(r,'w'),num(r,'d'));return x.error||`Volume: ${fmt(x.volume)} m³ (${fmt(x.litres)} litres)\nApprox. 25kg ready-mix bags: ${x.bags25} (at ~12L per bag)\nApprox. weight: ${fmt(x.weightKg)} kg`;},'concrete.txt'),
'brick-mortar-calculator':(r,h,u)=>simple(r,u,'Bricks for a single-skin wall including 5% breakage, and rough mortar volume.',
 numIn(u,'l','Wall length (m)',5)+numIn(u,'h','Wall height (m)',2)+numIn(u,'bl','Brick length (mm)',215)+numIn(u,'bh','Brick height (mm)',65)+numIn(u,'j','Mortar joint (mm)',10),
 ()=>{const x=brickMortar(num(r,'l'),num(r,'h'),num(r,'bl'),num(r,'bh'),num(r,'j'));return x.error||`Wall area: ${fmt(x.area)} m² (${fmt(x.perM2)} bricks per m²)\nBricks incl. 5% waste: ${x.bricks}\nMortar: roughly ${fmt(x.mortarM3)} m³`;},'bricks.txt'),
'roof-pitch-area-calculator':(r,h,u)=>simple(r,u,'Roof pitch angle, rafter length and roof area from span, rise and building length (simple gable roof, no overhangs).',
 numIn(u,'span','Span across building (m)',8)+numIn(u,'rise','Rise to ridge (m)',2.5)+numIn(u,'len','Building length (m)',10),
 ()=>{const x=roofPitch(num(r,'span'),num(r,'rise'),num(r,'len'));return x.error||`Pitch: ${fmt(x.angle)}°\nRafter length (each side): ${fmt(x.rafter)} m\nRoof area (both sides): ${fmt(x.roofArea)} m²\nPlan area: ${fmt(x.planArea)} m²`;},'roof.txt'),
'staircase-calculator':(r,h,u)=>simple(r,u,'Even risers for a staircase from floor-to-floor height. Check local building rules before building.',
 numIn(u,'rise','Floor-to-floor height (mm)',2600)+numIn(u,'target','Target riser height (mm)',175)+numIn(u,'going','Going / tread depth (mm)',250),
 ()=>{const x=staircase(num(r,'rise'),num(r,'target'),num(r,'going'));return x.error||`Risers: ${x.risers} × ${fmt(x.riser)} mm\nTreads: ${x.treads} × ${fmt(x.going)} mm\nTotal run: ${fmt(x.totalRun)} mm\nPitch: ${fmt(x.angle)}°\nUK homes: riser max 220mm, going min 220mm, pitch max 42°.`;},'stairs.txt'),
'insulation-plasterboard-calculator':(r,h,u)=>simple(r,u,'Insulation or plasterboard sheets for a wall, ceiling or floor area including waste.',
 numIn(u,'l','Length (m)',5)+numIn(u,'w','Width / height (m)',2.4)+numIn(u,'bl','Board length (m)',2.4)+numIn(u,'bw','Board width (m)',1.2)+numIn(u,'waste','Waste allowance (%)',10),
 ()=>{const x=insulationBoards(num(r,'l'),num(r,'w'),num(r,'bl'),num(r,'bw'),num(r,'waste'));return x.error||`Area: ${fmt(x.area)} m²\nBoard area: ${fmt(x.boardArea)} m² each\nBoards needed incl. waste: ${x.boards}`;},'boards.txt'),
'electricity-cost-calculator':(r,h,u)=>simple(r,u,'Running cost of any appliance from watts, hours used and your price per kWh (check your bill).',
 numIn(u,'watts','Power (watts)',2000)+numIn(u,'hours','Hours per day',2)+numIn(u,'days','Days',30)+numIn(u,'price','Price per kWh (£)',0.245,'step="0.001"'),
 ()=>{const x=electricityCost(num(r,'watts'),num(r,'hours'),num(r,'days'),num(r,'price'));return x.error||`Energy used: ${fmt(x.kwh)} kWh\nCost: £${fmt(x.cost)}\nPer day: £${fmt(x.perDay)}`;},'electricity-cost.txt'),
'tyre-size-comparison':(r,h,u)=>simple(r,u,'Compare two tyre sizes: diameter, circumference and speedometer error. Keep overall diameter within about ±2.5%.',
 textIn(u,'a','Current tyre','205/55 R16')+textIn(u,'b','New tyre','225/45 R17'),
 ()=>{const x=tyreCompare(val(r,'a'),val(r,'b'));return x.error||`Current: ${fmt(x.a.diameter)} mm diameter, ${fmt(x.a.circumference)} mm around\nNew: ${fmt(x.b.diameter)} mm diameter, ${fmt(x.b.circumference)} mm around\nDiameter change: ${fmt(x.diameterDiffPct)}%\nSpeedo reading 60 mph = actual ${fmt(x.speedoAt60)} mph`;},'tyres.txt'),
'wheel-offset-calculator':(r,h,u)=>simple(r,u,'How much a new wheel pokes out or tucks in versus your current wheel (width and ET offset).',
 numIn(u,'w','Current width (inches)',7)+numIn(u,'et','Current offset ET (mm)',45)+numIn(u,'nw','New width (inches)',8)+numIn(u,'net','New offset ET (mm)',35),
 ()=>{const x=wheelOffset(num(r,'w'),num(r,'et'),num(r,'nw'),num(r,'net'));return x.error||`Inner edge: ${fmt(Math.abs(x.innerChange))} mm ${x.innerChange>0?'closer to suspension':'more clearance'}\nOuter edge: ${fmt(Math.abs(x.outerChange))} mm ${x.outerChange>0?'more poke out':'more tucked in'}\nCheck arch and strut clearance at full lock.`;},'wheel-offset.txt'),
'gear-speed-calculator':(r,h,u)=>simple(r,u,'Road speed in any gear from engine rpm, gear ratio, final drive and tyre diameter.',
 numIn(u,'rpm','Engine rpm',3000)+numIn(u,'gear','Gear ratio',1)+numIn(u,'final','Final drive ratio',3.9)+numIn(u,'tyre','Tyre diameter (mm)',632),
 ()=>{const x=gearSpeed(num(r,'rpm'),num(r,'gear'),num(r,'final'),num(r,'tyre'));return x.error||`Wheel speed: ${fmt(x.wheelRpm)} rpm\nRoad speed: ${fmt(x.mph)} mph (${fmt(x.kmh)} km/h)`;},'gear-speed.txt'),
'power-to-weight-0-60':(r,h,u)=>simple(r,u,'Power-to-weight ratio and a rough 0–60 mph estimate for a road car. Gearing, grip and driver change the real time.',
 numIn(u,'bhp','Power (bhp)',200)+numIn(u,'kg','Weight with driver (kg)',1400),
 ()=>{const x=powerToWeight(num(r,'bhp'),num(r,'kg'));return x.error||`Power: ${fmt(x.kw)} kW\nPower-to-weight: ${fmt(x.perTonne)} bhp per tonne\nRough 0–60 mph estimate: about ${fmt(x.zero60)} seconds`;},'power-to-weight.txt'),
'engine-displacement-compression':(r,h,u)=>simple(r,u,'Engine capacity from bore, stroke and cylinders, plus compression ratio if you know clearance volume.',
 numIn(u,'bore','Bore (mm)',86)+numIn(u,'stroke','Stroke (mm)',86)+numIn(u,'cyl','Cylinders',4)+numIn(u,'clear','Clearance volume per cylinder (cc, 0 if unknown)',55),
 ()=>{const x=engineCalc(num(r,'bore'),num(r,'stroke'),num(r,'cyl'),num(r,'clear'));return x.error||`Swept volume per cylinder: ${fmt(x.sweptCc)} cc\nTotal capacity: ${fmt(x.totalCc)} cc (${fmt(x.litres)} litres)`+(x.compression?`\nCompression ratio: ${fmt(x.compression)} : 1`:'');},'engine.txt'),
'plant-spacing-seed-calculator':(r,h,u)=>simple(r,u,'How many plants fit a bed at a given spacing, in rows.',
 numIn(u,'l','Bed length (m)',3)+numIn(u,'w','Bed width (m)',1.2)+numIn(u,'s','Plant spacing (cm)',30)+numIn(u,'rs','Row spacing (cm)',30),
 ()=>{const x=plantSpacing(num(r,'l'),num(r,'w'),num(r,'s'),num(r,'rs'));return x.error||`Bed area: ${fmt(x.area)} m²\n${x.rows} rows × ${x.perRow} plants = ${x.plants} plants\nBuy seed/seedlings for ${x.plants} plus a few spares.`;},'planting.txt'),
'soil-compost-volume':(r,h,u)=>simple(r,u,'Soil or compost needed to fill a bed, planter or area to a set depth.',
 numIn(u,'l','Length (m)',2)+numIn(u,'w','Width (m)',1)+numIn(u,'d','Depth (cm)',20)+numIn(u,'bag','Bag size (litres)',50),
 ()=>{const x=soilVolume(num(r,'l'),num(r,'w'),num(r,'d'),num(r,'bag'));return x.error||`Volume: ${fmt(x.litres)} litres (${fmt(x.cubicMetres)} m³)\nBags to buy: ${x.bags} × ${fmt(num(r,'bag'))}L\nSoil settles — top up after watering.`;},'soil.txt'),
'fertiliser-dilution-watering':(r,h,u)=>simple(r,u,'Liquid feed dilution: how much concentrate for your watering can, and for a whole bed. Always follow the product label.',
 numIn(u,'rate','Label rate (ml per litre of water)',5)+numIn(u,'water','Watering can / tank (litres)',10)+numIn(u,'area','Bed area (m²)',10)+numIn(u,'per','Water per m² (litres)',5),
 ()=>{const x=fertiliserDilution(num(r,'rate'),num(r,'water'),num(r,'area'),num(r,'per'));return x.error||`For ${fmt(num(r,'water'))}L water: add ${fmt(x.concentrateMl)} ml concentrate\nFor ${fmt(num(r,'area'))} m²: ${fmt(x.waterForArea)}L water + ${fmt(x.concentrateForArea)} ml concentrate`;},'fertiliser.txt'),
'timber-volume-calculator':(r,h,u)=>simple(r,u,'Timber volume in cubic metres and board feet, with optional cost per cubic metre.',
 numIn(u,'l','Length each (m)',2.4)+numIn(u,'w','Width (mm)',100)+numIn(u,'t','Thickness (mm)',50)+numIn(u,'n','Pieces',10)+numIn(u,'price','Price per m³ (£, 0 if unknown)',600),
 ()=>{const x=timberVolume(num(r,'l'),num(r,'w'),num(r,'t'),num(r,'n'),num(r,'price'));return x.error||`Each piece: ${fmt(x.each)} m³\nTotal: ${fmt(x.total)} m³ (${fmt(x.boardFeet)} board feet)`+(x.cost?`\nCost at your price: £${fmt(x.cost)}`:'');},'timber.txt'),
};
export const mountCatR=makeMount(M,'r');
