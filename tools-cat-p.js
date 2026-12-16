// Category P tools (246-255) Travel. Clean-room originals; all local.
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

export const CAT_P_IDS=['packing-list-generator','travel-budget-planner','flight-duration-jetlag','timezone-meeting-planner','gps-distance-bearing','sunrise-sunset-calculator','country-calling-airport-codes','baggage-allowance-checker','road-trip-cost-splitter','holiday-countdown-itinerary'];
export function packingList(days,type,weather){
 days=Math.max(1,Math.min(60,Math.round(+days)||1));
 const base=['Passport / ID','Phone charger','Wallet and cards','Toothbrush and toothpaste','Deodorant','Underwear × '+Math.min(days,7),'Socks × '+Math.min(days,7),'Tops × '+Math.min(days,7),'Sleepwear','Medication','Hand sanitiser','Reusable water bottle'];
 const extra={beach:['Swimwear × 2','Sun cream','Towel','Sunglasses','Sandals','Dry bag'],business:['Smart outfit','Laptop and charger','Notebook','Wrinkle-release spray'],hiking:['Walking boots','Waterproof jacket','Torch / headlamp','First-aid kit','Snacks','Map offline'],family:['Snacks','Wipes','Change of clothes in hand luggage','Entertainment for kids','Plastic bags']};
 const wx={hot:['Hat','Extra sun cream','Light layers'],cold:['Warm coat','Hat and gloves','Thermal layers'],rain:['Umbrella','Waterproofs','Spare socks']};
 return [...base,...(extra[type]||[]),...(wx[weather]||[])];
}
export function travelBudget(days,people,stay,food,transport,activities,bufferPct=10){
 days=+days;people=+people;
 const perDay=[stay,food,transport,activities].map(x=>Math.max(0,+x||0)).reduce((a,b)=>a+b,0);
 if(!(days>0&&people>0))return{error:'Enter positive days and people.'};
 const subtotal=perDay*days*people;
 return{perDay,subtotal,total:subtotal*(1+(+bufferPct||0)/100),perPerson:subtotal*(1+(+bufferPct||0)/100)/people};
}
export function flightDuration(depart,arrive,tzDiff){
 const d=new Date(depart),a=new Date(arrive);
 if(isNaN(d)||isNaN(a))return{error:'Enter departure and arrival date-times.'};
 const hours=(a-d)/3600000-(+tzDiff||0);
 if(hours<=0)return{error:'Arrival must be after departure once time zones are allowed for.'};
 return{hours,jetlagDays:Math.ceil(Math.abs(+tzDiff||0)/1.5)};
}
export function convertTimeAcross(hour,minute,fromOffset,offsets){
 const utc=(+hour)+(+minute)/60-(+fromOffset||0);
 return offsets.map(o=>{let h=(utc+o)%24;if(h<0)h+=24;const hh=Math.floor(h),mm=Math.round((h-hh)*60)%60;return{offset:o,time:String(hh).padStart(2,'0')+':'+String(mm).padStart(2,'0')};});
}
export function haversine(lat1,lon1,lat2,lon2){
 const rad=x=>x*Math.PI/180,R=6371;
 const dLat=rad(lat2-lat1),dLon=rad(lon2-lon1);
 const a=Math.sin(dLat/2)**2+Math.cos(rad(lat1))*Math.cos(rad(lat2))*Math.sin(dLon/2)**2;
 const km=2*R*Math.asin(Math.sqrt(a));
 const y=Math.sin(dLon)*Math.cos(rad(lat2));
 const x=Math.cos(rad(lat1))*Math.sin(rad(lat2))-Math.sin(rad(lat1))*Math.cos(rad(lat2))*Math.cos(dLon);
 let bearing=Math.atan2(y,x)*180/Math.PI; if(bearing<0)bearing+=360;
 return{km,miles:km/1.609344,bearing};
}
export function sunriseSunset(dateStr,lat,lon,tzOffset){
 const d=new Date(dateStr+'T12:00:00Z');
 if(isNaN(d)||!Number.isFinite(+lat)||!Number.isFinite(+lon))return{error:'Enter a date, latitude and longitude.'};
 const rad=Math.PI/180,day=Math.floor((d-Date.UTC(d.getUTCFullYear(),0,0))/86400000);
 const decl=-23.44*Math.cos(rad*360/365*(day+10));
 const cosH=(Math.cos(rad*90.833)-Math.sin(rad*lat)*Math.sin(rad*decl))/(Math.cos(rad*lat)*Math.cos(rad*decl));
 if(cosH>1||cosH<-1)return{error:cosH>1?'Polar night — the sun does not rise on this date here.':'Midnight sun — the sun does not set on this date here.'};
 const H=Math.acos(cosH)/rad;
 const noon=12-(+lon)/15+(+tzOffset||0);
 const fmtH=h=>{h=((h%24)+24)%24;return String(Math.floor(h)).padStart(2,'0')+':'+String(Math.floor((h%1)*60)).padStart(2,'0');};
 return{sunrise:fmtH(noon-H/15),sunset:fmtH(noon+H/15),dayLength:H*2/15};
}
export const PLACES=[
['United Kingdom','+44','GBP','LHR London Heathrow · LGW Gatwick · MAN Manchester'],['Ireland','+353','EUR','DUB Dublin'],['France','+33','EUR','CDG Paris Charles de Gaulle · ORY Orly'],['Spain','+34','EUR','MAD Madrid · BCN Barcelona'],['Italy','+39','EUR','FCO Rome · MXP Milan'],['Germany','+49','EUR','FRA Frankfurt · MUC Munich · BER Berlin'],['Netherlands','+31','EUR','AMS Amsterdam'],['Portugal','+351','EUR','LIS Lisbon · OPO Porto'],['Greece','+30','EUR','ATH Athens'],['Turkey','+90','TRY','IST Istanbul'],['Israel','+972','ILS','TLV Tel Aviv Ben Gurion'],['United Arab Emirates','+971','AED','DXB Dubai · AUH Abu Dhabi'],['United States','+1','USD','JFK New York · LAX Los Angeles · ORD Chicago'],['Canada','+1','CAD','YYZ Toronto · YVR Vancouver'],['Australia','+61','AUD','SYD Sydney · MEL Melbourne'],['New Zealand','+64','NZD','AKL Auckland'],['Japan','+81','JPY','HND Tokyo Haneda · NRT Narita'],['India','+91','INR','DEL Delhi · BOM Mumbai'],['South Africa','+27','ZAR','JNB Johannesburg · CPT Cape Town'],['Switzerland','+41','CHF','ZRH Zurich · GVA Geneva'],['Austria','+43','EUR','VIE Vienna'],['Belgium','+32','EUR','BRU Brussels'],['Poland','+48','PLN','WAW Warsaw'],['Czechia','+420','CZK','PRG Prague'],['Hungary','+36','HUF','BUD Budapest'],['Croatia','+385','EUR','ZAG Zagreb · SPU Split'],['Cyprus','+357','EUR','LCA Larnaca · PFO Paphos'],['Malta','+356','EUR','MLA Malta'],['Iceland','+354','ISK','KEF Keflavik'],['Norway','+47','NOK','OSL Oslo'],['Sweden','+46','SEK','ARN Stockholm'],['Denmark','+45','DKK','CPH Copenhagen'],['Finland','+358','EUR','HEL Helsinki'],['Morocco','+212','MAD','RAK Marrakech'],['Egypt','+20','EGP','CAI Cairo'],['Thailand','+66','THB','BKK Bangkok'],['Singapore','+65','SGD','SIN Singapore'],['Hong Kong','+852','HKD','HKG Hong Kong'],['Brazil','+55','BRL','GRU Sao Paulo'],['Mexico','+52','MXN','MEX Mexico City · CUN Cancun']];
export function searchPlaces(q){
 q=String(q||'').trim().toLowerCase();
 if(!q)return PLACES;
 return PLACES.filter(p=>p.join(' ').toLowerCase().includes(q));
}
export function baggageCheck(bags,weightEach,allowanceKg,feePerKg){
 bags=+bags;weightEach=+weightEach;allowanceKg=+allowanceKg;feePerKg=+feePerKg||0;
 if(!(bags>0&&weightEach>0&&allowanceKg>0))return{error:'Enter bags, weight each and allowance.'};
 const total=bags*weightEach,over=Math.max(0,total-allowanceKg*bags);
 return{total,over,fee:over*feePerKg,ok:over===0};
}
export function roadTripSplit(fuel,tolls,food,other,people){
 people=+people; if(!(people>0))return{error:'Enter how many people are splitting.'};
 const total=[fuel,tolls,food,other].map(x=>Math.max(0,+x||0)).reduce((a,b)=>a+b,0);
 return{total,each:total/people};
}
export function holidayCountdown(dateStr,today=new Date()){
 const d=new Date(dateStr+'T00:00:00');
 if(isNaN(d))return{error:'Pick your holiday date.'};
 const t=new Date(today.getFullYear(),today.getMonth(),today.getDate());
 return{days:Math.round((d-t)/86400000)};
}
const M={
'packing-list-generator':(r,h,u)=>simple(r,u,'A packing checklist by trip length, type and weather. Tick items off in your notes app after copying.',
 numIn(u,'days','Days away',7)+selectIn(u,'type','Trip type',[['beach','Beach'],['business','Business'],['hiking','Hiking / outdoors'],['family','Family'],['city','City break']],'beach')+selectIn(u,'wx','Weather',[['hot','Hot / sunny'],['mild','Mild'],['cold','Cold'],['rain','Rainy']],'hot'),
 ()=>packingList(num(r,'days'),val(r,'type'),val(r,'wx')).map(x=>'☐ '+x).join('\n'),'packing-list.txt'),
'travel-budget-planner':(r,h,u)=>simple(r,u,'Whole-trip budget from daily costs per person, with a safety buffer.',
 numIn(u,'days','Days',7)+numIn(u,'people','People',2)+numIn(u,'stay','Stay per person/day (£)',60)+numIn(u,'food','Food per person/day (£)',40)+numIn(u,'trans','Transport per person/day (£)',15)+numIn(u,'act','Activities per person/day (£)',20)+numIn(u,'buf','Buffer (%)',10),
 ()=>{const x=travelBudget(num(r,'days'),num(r,'people'),num(r,'stay'),num(r,'food'),num(r,'trans'),num(r,'act'),num(r,'buf'));return x.error||`Per person per day: £${fmt(x.perDay)}\nSubtotal: £${fmt(x.subtotal)}\nWith buffer: £${fmt(x.total)} (£${fmt(x.perPerson)} each)`;},'travel-budget.txt'),
'flight-duration-jetlag':(r,h,u)=>simple(r,u,'Real flight time from local departure/arrival times and the time-zone difference, plus a rough jet-lag recovery estimate.',
 textIn(u,'dep','Departure (local)','2026-12-20T09:00')+textIn(u,'arr','Arrival (local)','2026-12-20T16:00')+numIn(u,'tz','Destination ahead of origin by (hours)',2),
 ()=>{const x=flightDuration(val(r,'dep'),val(r,'arr'),num(r,'tz'));return x.error||`Flight time: ${fmt(x.hours)} hours\nRough jet-lag recovery: about ${x.jetlagDays} day(s)\nTip: get daylight at the destination and sleep on local time.`;},'flight.txt'),
'timezone-meeting-planner':(r,h,u)=>simple(r,u,'One meeting time shown across world time-zone offsets. Offsets are hours from UTC — mind daylight saving.',
 numIn(u,'hour','Hour (24h)',15)+numIn(u,'min','Minute',0)+numIn(u,'from','Your offset from UTC (hours)',0),
 ()=>convertTimeAcross(num(r,'hour'),num(r,'min'),num(r,'from'),[-8,-5,0,1,2,3,5.5,8,10,12]).map(x=>`UTC${x.offset>=0?'+':''}${x.offset}: ${x.time}`).join('\n'),'timezones.txt'),
'gps-distance-bearing':(r,h,u)=>simple(r,u,'Straight-line distance and compass bearing between two GPS coordinates (great-circle).',
 numIn(u,'lat1','From latitude',51.5074,'step="0.0001"')+numIn(u,'lon1','From longitude',-0.1278,'step="0.0001"')+numIn(u,'lat2','To latitude',48.8566,'step="0.0001"')+numIn(u,'lon2','To longitude',2.3522,'step="0.0001"'),
 ()=>{const x=haversine(num(r,'lat1'),num(r,'lon1'),num(r,'lat2'),num(r,'lon2'));return `Distance: ${fmt(x.km)} km (${fmt(x.miles)} miles)\nInitial bearing: ${fmt(x.bearing)}°`;},'distance.txt'),
'sunrise-sunset-calculator':(r,h,u)=>simple(r,u,'Approximate sunrise, sunset and day length for any date and place. Good for planning; official times can differ by a few minutes.',
 textIn(u,'date','Date (YYYY-MM-DD)','2026-06-21')+numIn(u,'lat','Latitude',51.5074,'step="0.0001"')+numIn(u,'lon','Longitude',-0.1278,'step="0.0001"')+numIn(u,'tz','Time-zone offset from UTC (hours)',1),
 ()=>{const x=sunriseSunset(val(r,'date'),num(r,'lat'),num(r,'lon'),num(r,'tz'));return x.error||`Sunrise: ${x.sunrise}\nSunset: ${x.sunset}\nDay length: ${fmt(x.dayLength)} hours`;},'sunrise.txt'),
'country-calling-airport-codes':(r,h,u)=>simple(r,u,'Calling codes, currency and main airport codes for popular destinations. Search by country, code or airport.',
 textIn(u,'q','Search',''),
 ()=>searchPlaces(val(r,'q')).map(p=>`${p[0]} — dial ${p[1]} · ${p[2]} · ${p[3]}`).join('\n')||'No match in the built-in list.','country-codes.txt'),
'baggage-allowance-checker':(r,h,u)=>simple(r,u,'Check bags against your airline allowance and estimate excess fees. Always confirm your airline rules.',
 numIn(u,'bags','Checked bags',2)+numIn(u,'w','Weight each (kg)',23)+numIn(u,'allow','Allowance per bag (kg)',23)+numIn(u,'fee','Excess fee per kg (£)',12),
 ()=>{const x=baggageCheck(num(r,'bags'),num(r,'w'),num(r,'allow'),num(r,'fee'));return x.error||`Total weight: ${fmt(x.total)} kg\n`+(x.ok?'✅ Within allowance.':`⚠️ ${fmt(x.over)} kg over — about £${fmt(x.fee)} in excess fees.`);},'baggage.txt'),
'road-trip-cost-splitter':(r,h,u)=>simple(r,u,'Split fuel, tolls, food and other road-trip costs fairly between everyone in the car.',
 numIn(u,'fuel','Fuel (£)',120)+numIn(u,'tolls','Tolls & parking (£)',30)+numIn(u,'food','Food & stops (£)',60)+numIn(u,'other','Other (£)',0)+numIn(u,'people','People splitting',4),
 ()=>{const x=roadTripSplit(num(r,'fuel'),num(r,'tolls'),num(r,'food'),num(r,'other'),num(r,'people'));return x.error||`Trip total: £${fmt(x.total)}\nEach person pays: £${fmt(x.each)}`;},'road-trip.txt'),
'holiday-countdown-itinerary':(r,h,u)=>simple(r,u,'Days until your holiday plus a simple day-by-day itinerary you can copy and fill in.',
 textIn(u,'date','Holiday start (YYYY-MM-DD)','2026-12-25')+numIn(u,'days','Trip length (days)',7)+textIn(u,'place','Destination',''),
 ()=>{const x=holidayCountdown(val(r,'date'));if(x.error)return x.error;const n=Math.max(1,Math.min(30,Math.round(num(r,'days'))||1));const head=x.days>0?`🏖️ ${x.days} day(s) to go${val(r,'place')?' to '+val(r,'place'):''}!`:x.days===0?'🏖️ It starts today!':'That date has passed.';return head+'\n\n'+Array.from({length:n},(_,i)=>`Day ${i+1}: `).join('\n');},'itinerary.txt'),
};
export const mountCatP=makeMount(M,'p');
