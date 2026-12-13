(() => {
'use strict';
const formatter = new Intl.DateTimeFormat('en-CA', {timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'});
function remainingDates(now=new Date()){
 const p=Object.fromEntries(formatter.formatToParts(now).map(x=>[x.type,x.value]));
 const last=new Date(Date.UTC(Number(p.year),Number(p.month),0)).getUTCDate();
 return Array.from({length:last-Number(p.day)+1},(_,i)=>`${p.year}-${p.month}-${String(Number(p.day)+i).padStart(2,'0')}`);
}
function sortResults(rows){return [...rows].sort((a,b)=>a.date.localeCompare(b.date)||a.city.localeCompare(b.city,'pt-BR')||a.address.localeCompare(b.address,'pt-BR'));}
globalThis.DetranDateSearch=Object.freeze({remainingDates,sortResults});
if(location.origin!=='https://operacoes.sp.gov.br')return;
const {NAV_DELAY,LOCAL_DELAY,RADIO_SETTLE,TIMEOUT}=globalThis.DetranSearchConfig;
const KEY='detran_date_search_v1', PAGE=String(Date.now())+'-'+Math.random();
const months=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const today=()=>remainingDates()[0],month=()=>today().slice(0,7);
const norm=t=>String(t||'').trim().replace(/\s+/g,' ');
const visible=e=>!!e&&e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden';
const text=()=>document.body.innerText||'';
const file=()=>location.pathname.split('/').pop();
const enabled=e=>visible(e)&&!e.matches(':disabled,[aria-disabled="true"],.disabled,.ui-state-disabled');
const menu=()=>{const e=document.querySelector('select#municipios');return visible(e)?e:null;};
const options=m=>[...m.options].filter(o=>!o.disabled&&o.value&&norm(o.text)&&!/^(selecione|clique|escolha)/i.test(norm(o.text))).map(o=>({name:norm(o.text),el:o}));
const calendar=()=>{const a=[...document.querySelectorAll('.ui-datepicker-calendar')].filter(visible);return a.length===1?a[0]:null;};
function modeButton(){const list=[...document.querySelectorAll('a,button,[role=button],[onclick],h1,h2,h3,h4,h5,h6,span,p,div,strong')].filter(e=>visible(e)&&/^por data mais pr[oó]xima$/i.test(norm(e.textContent)));const e=list.at(-1);return e&&(e.closest('a,button,[role=button],[onclick]')||e);}
function addressRadios(){return [...document.querySelectorAll('input[type="radio"]')].filter(r=>(/^customRadio(?::|$)/.test(r.id)||r.name==='customRadio'||r.classList.contains('ui-radio-clone'))&&visible(r)).filter(r=>r.id.endsWith('_clone')||!visible(document.getElementById(r.id+'_clone')));}
function screen(){
 const pageText=text();
 if(/endere[cç]os dispon[ií]veis/i.test(pageText)){
  if(menu())return 'municipalities';
  if(addressRadios().length&&/selecione um endere[cç]o/i.test(pageText))return 'addresses';
 }
 if(calendar()&&/selecione\s+a\s+data/i.test(pageText))return 'calendar';
 if(modeButton()&&/por cidade/i.test(pageText))return 'mode';
 return 'unknown';
}
function selectable(){
 const c=calendar();if(!c)throw Error('Calendar not recognized.');
 const root=c.closest('.ui-datepicker')||c.parentElement;
 const title=norm(root.querySelector('.ui-datepicker-title')?.textContent).toLowerCase();
 const match=title.match(/(janeiro|fevereiro|março|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\s*(?:de\s*)?(\d{4})/);
 if(!match||match[2]+'-'+String(months.indexOf(match[1])+1).padStart(2,'0')!==month())throw Error('Current-month calendar not verified: '+title);
 const cells=[...c.querySelectorAll('td[data-year][data-month] a')];
 return cells.filter(a=>enabled(a)&&!a.closest('td').matches('.ui-datepicker-unselectable,.ui-state-disabled,.ui-datepicker-other-month')).map(a=>{
  const td=a.closest('td'),d=norm(a.textContent),y=Number(td.dataset.year),m=Number(td.dataset.month);
  if(!/^\d{4}$/.test(td.dataset.year||'')||!Number.isInteger(m)||m<0||m>11||!/^\d{1,2}$/.test(d)||Number(d)<1||Number(d)>new Date(Date.UTC(y,m+1,0)).getUTCDate())return null;
  return {date:`${y}-${String(m+1).padStart(2,'0')}-${d.padStart(2,'0')}`,el:a};
 }).filter(x=>x&&x.date.startsWith(month()+'-')&&x.date>=today()).sort((a,b)=>a.date.localeCompare(b.date));
}
function addresses(){
 const radios=addressRadios();return radios.map(r=>{
  for(let e=r.parentElement,i=0;e&&i<8;e=e.parentElement,i++){
   if(radios.filter(x=>e.contains(x)).length>1)break;
   const t=norm(e.innerText),pattern=/(?:selecionar|escolher|usar|marcar|selecione|escolha)\s+este\s+endere[cç]o/i;
   if(pattern.test(t)){const a=norm(t.replace(pattern,''));if(a&&a.length<500&&/\d/.test(a))return a;}
  }
  throw Error('Address card not recognized. No address was selected.');
 });
}
function blocked(){return /captcha|acesso negado|too many requests|muitas requisições|sessão expirada|limite de acesso|temporariamente bloqueado|access denied|service unavailable/i.test(text());}
const initial=()=>({running:false,authorized:false,status:'idle',phase:'idle',targetMonth:month(),dates:[],i:0,limit:0,cities:[],j:0,rows:[],completed:[],inconclusive:[],at:0,lastRequestAt:0,message:'Open By Nearest Date and stay on the calendar.',log:[]});
function get(){try{return {...initial(),...JSON.parse(sessionStorage.getItem(KEY)||'{}')};}catch{return initial();}}
function snapshot(s=get()){let calendarDetails=null;try{calendarDetails=calendarDiagnostic(s);}catch{}return {...s,searchMode:'date',screen:screen(),page:file(),currentDate:s.dates[s.i],currentCity:s.cities[s.j],calendarDetails};}
function publish(s){chrome.runtime.sendMessage({type:'search-snapshot',mode:'date',snapshot:snapshot(s)}).catch(()=>{});}
function save(s){sessionStorage.setItem(KEY,JSON.stringify(s));publish(s);}
function update(s,phase,message){s.phase=phase;s.at=Date.now();s.message=message;s.log.push({time:new Date().toISOString(),phase,screen:screen(),message});if(s.log.length>4000)s.log.shift();save(s);schedule();}
function stop(s,message,status='error'){s.running=false;s.authorized=false;s.status=status;update(s,s.phase,message);}
function navigate(s,phase,message,fn){if(Date.now()-s.lastRequestAt<NAV_DELAY)return;s.lastRequestAt=Date.now();s.fromPage=PAGE;update(s,phase,message);fn();}
function back(s,phase){const candidates=[...document.querySelectorAll('a.btn-voltar,a,button')].filter(e=>enabled(e)&&/^voltar$/i.test(norm(e.textContent)));if(candidates.length!==1)return stop(s,'Back control not uniquely identified. Results preserved.');navigate(s,phase,'Returning via the portal Back button.',()=>candidates[0].click());}
function selectedDate(s){
 const a=selectable().find(x=>x.date===s.dates[s.i])?.el;
 if(!a)return false;
 const marker='.ui-state-active,.selected,.is-selected,[aria-selected="true"],[aria-pressed="true"]';
 return a.matches(marker)||a.closest('td').matches(marker+',.ui-datepicker-current-day');
}
function continueCandidates(){
 if(screen()!=='calendar')return [];
 return [...document.querySelectorAll('a,button,input[type="button"],input[type="submit"],[role="button"]')].filter(e=>visible(e)&&/^continuar$/i.test(norm(e.tagName==='INPUT'?e.value:e.textContent)));
}
function calendarDiagnostic(s){
 if(screen()!=='calendar')return null;
 const a=selectable().find(x=>x.date===s.dates[s.i])?.el;
 return {selected:!!selectedDate(s),dayClass:a?.className||'',cellClass:a?.closest('td')?.className||'',continueControls:continueCandidates().map(e=>({tag:e.tagName,id:e.id,enabled:enabled(e)}))};
}
function openDate(s){const d=s.dates[s.i],a=selectable().find(x=>x.date===d)?.el;if(!a){s.inconclusive.push(d);return finishDate(s,false);}navigate(s,'waitDate','Selecting '+d,()=>a.click());}
function finishDate(s,ok=true){if(ok&&!s.completed.includes(s.dates[s.i]))s.completed.push(s.dates[s.i]);s.i++;s.cities=[];s.j=0;s.returnCount=0;if(s.i>=s.limit)return stop(s,'Search completed. Review results and inconclusive dates.','finished');update(s,'route','Next date: '+s.dates[s.i]);}
function selectCity(s){const m=menu();if(!m||m.disabled)return stop(s,'Municipality selector unavailable.');const opts=options(m);if(!s.cities.length){if(!opts.length)return stop(s,'No recognized municipality options; not recorded as unavailable.');s.cities=[...new Set(opts.map(x=>x.name))];s.j=0;}
 if(s.j>=s.cities.length)return finishDate(s);
 const city=s.cities[s.j],o=opts.find(x=>x.name===city)?.el;if(!o)return stop(s,'Municipality no longer available: '+city);
 navigate(s,'waitAddresses','Reading addresses in '+city,()=>{m.selectedIndex=o.index;m.dispatchEvent(new Event('change',{bubbles:true}));});
}
function cityVerified(s){const c=s.cities[s.j];if(!c)return false;return [...document.querySelectorAll('h1,h2,h3,h4,h5,h6,div,span,strong,p')].some(e=>visible(e)&&norm(e.textContent).localeCompare(c,'pt-BR',{sensitivity:'base'})===0);}
function collect(s){if(!cityVerified(s))return stop(s,'The visible municipality does not match the requested one.');const list=addresses();if(!list.length)return stop(s,'No recognized address cards.');for(const address of list){const r={date:s.dates[s.i],city:s.cities[s.j],address};if(!s.rows.some(x=>x.date===r.date&&x.city===r.city&&x.address===r.address))s.rows.push(r);}
 s.j++;s.returnCount=0;if(s.j>=s.cities.length)return finishDate(s);update(s,'route','Municipality recorded. Preparing the next one.');}
function tick(){const s=get();if(!s.running)return;if(!s.authorized||blocked())return stop(s,'Portal protection, error or missing permission. Search stopped.');if(s.targetMonth!==month())return stop(s,'The month changed. Export results and start again.');
 const sc=screen(),elapsed=Date.now()-s.at,expired=elapsed>TIMEOUT;
 if(expired){
  if(s.phase==='waitDate'&&sc==='calendar'){
   const d=calendarDiagnostic(s);
   return stop(s,!d.selected?'Date selection could not be verified. No automatic retry.':d.continueControls.filter(x=>x.enabled).length!==1?'Expected exactly one enabled Continue control on the calendar. No automatic retry.':'Calendar navigation timed out. No automatic retry.');
  }
  return stop(s,'Timed out in '+s.phase+' on '+sc+'. No automatic retry.');
 }
 if(sc==='unknown')return; // never interact on an unidentified or confirmation page
 if(s.phase==='route'){
  if(sc==='calendar')return openDate(s);
  if(sc==='mode'){const b=modeButton();if(!b)return stop(s,'Date mode not recognized.');return navigate(s,'waitMode','Opening By Nearest Date.',()=>b.click());}
  if(sc==='municipalities'&&s.cities.length&&s.j<s.cities.length)return selectCity(s);
  if(sc==='addresses'||sc==='municipalities'){if((s.returnCount=(s.returnCount||0)+1)>3)return stop(s,'Return navigation did not progress.');return back(s,'waitBack');}
 }
 if(s.phase==='waitMode'){if(sc==='calendar')return update(s,'route','Calendar opened.');return;}
 if(s.phase==='waitDate'){
  if(sc==='municipalities')return update(s,'routeCities','Date opened: '+s.dates[s.i]);
  if(sc==='calendar'&&elapsed>=RADIO_SETTLE&&selectedDate(s)){
   const candidates=continueCandidates().filter(enabled);if(candidates.length!==1)return;const b=candidates[0];return navigate(s,'waitCities','Opening municipality list for '+s.dates[s.i],()=>b.click());
  }return;
 }
 if(s.phase==='waitCities'){if(sc==='municipalities')return update(s,'routeCities','Municipality list opened.');return;}
 if(s.phase==='routeCities'){if(sc==='municipalities')return selectCity(s);return;}
 if(s.phase==='waitAddresses'){if(sc==='addresses'&&elapsed>=LOCAL_DELAY&&cityVerified(s))return collect(s);return;}
 if(s.phase==='waitBack'){if(sc==='addresses')return;if(sc==='municipalities'&&s.cities.length&&s.j<s.cities.length)return update(s,'routeCities','Municipality menu returned.');if(sc==='calendar'||sc==='mode')return update(s,'route','Returned to date selection.');if(sc==='municipalities'&&!s.cities.length&&s.returnCount<3)return update(s,'route','Returning to the calendar.');return;}
}
let ready=false,pending=false;
function schedule(){if(!ready||pending)return;pending=true;setTimeout(()=>{pending=false;try{tick();}catch(e){stop(get(),e.message);}},0);}
function start(confirmed,replace){if(!confirmed)throw Error('Confirm that automated availability searches are permitted.');if(blocked())throw Error('Portal protection or error detected.');if(screen()!=='calendar')throw Error('Open By Nearest Date and stay on the calendar before starting. Detected page: '+file()+'; calendar element: '+(calendar()?'found':'not found')+'; screen: '+screen()+'.');const old=get();if(old.running)throw Error('Search is already running.');if(old.rows.length&&!replace)throw Error('Confirm replacement of existing results.');const dates=[...new Set(selectable().map(x=>x.date))];if(!dates.length)throw Error('No selectable dates recognized. Verify the calendar HTML before proceeding.');const s=initial();Object.assign(s,{dates,limit:dates.length,running:true,authorized:true,status:'running'});update(s,'route','Date Search started.');}
function resume(confirmed){const s=get();if(!confirmed||blocked())throw Error('Confirm permission and ensure the portal is available.');if(s.running||s.i>=s.limit||s.targetMonth!==month())throw Error('No resumable current-month search.');if(screen()!=='calendar')throw Error('Return to the date calendar before resuming.');s.running=true;s.authorized=true;s.status='running';s.returnCount=0;update(s,'route','Resuming from the calendar.');}
chrome.runtime.onMessage.addListener((msg,sender,reply)=>{if(sender.id!==chrome.runtime.id||msg.type!=='search-command'||msg.mode!=='date')return;if(!ready){reply({ok:false,error:'Date Search is initializing.'});return;}try{switch(msg.action){case 'start':start(msg.confirmed,msg.replace);break;case 'resume':resume(msg.confirmed);break;case 'pause':{const s=get();if(s.running)stop(s,'Paused by user.','paused');break;}case 'reset':save(initial());break;case 'refresh':break;default:throw Error('Unknown action.');}reply({ok:true,snapshot:snapshot()});}catch(e){reply({ok:false,error:e.message,snapshot:snapshot()});}});
(async()=>{const s=get();try{const g=await chrome.runtime.sendMessage({type:'search-hello',mode:'date'});if(!g?.ok||g.halt){if(s.running){s.running=false;s.authorized=false;s.status='paused';s.message=g?.reason||'Resume manually.';sessionStorage.setItem(KEY,JSON.stringify(s));}}}catch{if(s.running){s.running=false;s.authorized=false;s.status='error';s.message='Search state could not be verified.';sessionStorage.setItem(KEY,JSON.stringify(s));}}ready=true;publish(s);new MutationObserver(schedule).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class','style','disabled','aria-disabled','aria-selected']});setInterval(schedule,100);schedule();})();
})();
