(() => {
'use strict';
const KEY='detran_dez_2026_v10', OLD_KEYS=['detran_dez_2026_v9','detran_dez_2026_v8'], DELAY=2500, LOCAL_DELAY=500, TIMEOUT=45000;
const PAGE_ID=Date.now()+'-'+Math.random();
let priorAlerts=[];
const NO_DATES=/^n[aã]o h[aá] datas dispon[ií]veis para agendamento[.!]?$/i;
const initial=()=>({running:false,cities:[],i:0,limit:0,phase:'idle',at:0,places:null,j:0,returnSteps:0,partial:false,rows:[],completed:[],inconclusive:[],log:[],authorized:false,status:'idle',showResults:false,message:'Comece na tela de municípios.'});
const get=()=>{try{const raw=sessionStorage.getItem(KEY);if(raw)return {...initial(),...JSON.parse(raw)};const old=OLD_KEYS.map(k=>JSON.parse(sessionStorage.getItem(k)||'null')).find(Boolean);if(old){const migrated={...initial(),...old,running:false,status:old.i>=old.limit&&old.limit?'finished':'paused',message:'Progresso anterior recuperado. Volte ao menu de municípios e use Retomar.'};save(migrated);return migrated;}return initial();}catch{return initial()}};
const save=s=>sessionStorage.setItem(KEY,JSON.stringify(s));
const norm=t=>String(t||'').trim().replace(/\s+/g,' ');
const visible=e=>!!e&&e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden';
const menu=()=>{const m=document.querySelector('select#municipios');return visible(m)?m:null};
const opts=m=>[...m.options].slice(1).filter(o=>!o.disabled&&o.value&&norm(o.text));
const path=()=>location.pathname;
const radios=()=>[...document.querySelectorAll('input[type="radio"]')].filter(r=>visible(r)&&(/^customRadio(?::|$)/.test(r.id)||r.name==='customRadio'||r.classList.contains('ui-radio-clone'))).filter(r=>!r.id.endsWith('_clone')?!visible(document.getElementById(r.id+'_clone')):true);
const cal=()=>{const a=[...document.querySelectorAll('.ui-datepicker-calendar')].filter(visible);return a.length===1?a[0]:null};
function cityMode(){
 const candidates=[...document.querySelectorAll('a,button,[role=button],[onclick],h1,h2,h3,h4,h5,h6,span,p,div,strong')].filter(e=>visible(e)&&/^por cidade$/i.test(norm(e.textContent)));
 const other=[...document.querySelectorAll('a,button,[role=button],[onclick],h1,h2,h3,h4,h5,h6,span,p,div,strong')].some(e=>visible(e)&&/^por data mais pr[oó]xima$/i.test(norm(e.textContent)));
 if(!other||!candidates.length)return null;
 const el=candidates[candidates.length-1];
 return el.closest('a,button,[role=button],[onclick]')||el;
}
const screen=()=>menu()?'municipios':cal()&&/selecione\s+a\s+data/i.test(text())?'calendario':radios().length&&localTitle()?'locais':cityMode()?'modo':'desconhecida';
const text=()=>document.body.innerText||'';
function noDatesAlerts(){return [...document.querySelectorAll('body *')].filter(e=>e.childElementCount===0&&visible(e)&&NO_DATES.test(norm(e.textContent)));}
function freshNoDates(s){const a=noDatesAlerts();return a.length>0&&(s.submitPage!==PAGE_ID||a.some(e=>!priorAlerts.includes(e)));}
const blocked=()=>/captcha|acesso negado|too many requests|muitas requisições|sessão expirada|limite de acesso|temporariamente bloqueado|access denied/i.test(text());
const dateOf=a=>{const td=a.closest('td');const d=norm(a.textContent);return td?.dataset.year==='2026'&&Number(td.dataset.month)===11&&/^\d{1,2}$/.test(d)?'2026-12-'+d.padStart(2,'0'):null};
function dates(){const c=cal();if(!c)throw Error('Calendário não encontrado');const root=c.closest('.ui-datepicker')||c.parentElement;const h=norm(root.querySelector('.ui-datepicker-title')?.textContent||root.textContent);if(!/dezembro\s*(?:de\s*)?2026/i.test(h))throw Error('Calendário não confirmado como dezembro de 2026: '+h.slice(0,90));return [...c.querySelectorAll('td[data-year][data-month] a')].filter(a=>visible(a)&&!a.closest('td').matches('.ui-datepicker-unselectable,.ui-state-disabled,.ui-datepicker-other-month')&&!a.matches('.ui-state-disabled,[aria-disabled="true"]')).map(a=>({day:dateOf(a),el:a})).filter(x=>x.day).sort((a,b)=>a.day.localeCompare(b.day))}
function places(){return radios().map(r=>{let e=r.parentElement;for(let i=0;e&&i<8;i++,e=e.parentElement){if(radios().filter(x=>e.contains(x)).length>1)break;const t=norm(e.innerText);if(/(?:selecionar|escolher|usar|marcar|selecione|escolha)\s+este\s+endere[cç]o/i.test(t)){const a=norm(t.replace(/(?:selecionar|escolher|usar|marcar|selecione|escolha)\s+este\s+endere[cç]o/ig,''));if(a&&a.length<500&&/\d/.test(a))return {name:a,radio:r};}}throw Error('Endereço não reconhecido para '+r.id+'. Nenhum local foi selecionado.');})}
function record(s,city,place,day,status){let r=s.rows.find(r=>r.cidade===city&&r.local===place&&r.status===status);if(!r){r={cidade:city,local:place,datas:[],status};s.rows.push(r)}if(day&&!r.datas.includes(day)){r.datas.push(day);r.datas.sort()}}
function ordered(s){return [...s.rows].sort((a,b)=>(a.datas[0]||'9999').localeCompare(b.datas[0]||'9999')||a.cidade.localeCompare(b.cidade,'pt-BR')||a.local.localeCompare(b.local,'pt-BR'))}
function log(s,msg){s.log.push({hora:new Date().toISOString(),cidade:s.cities[s.i]||'',fase:s.phase,tela:screen(),mensagem:msg});if(s.log.length>4000)s.log.shift()}
function set(s,phase,msg){s.phase=phase;s.at=Date.now();s.message=msg;log(s,msg);save(s);render()}
function stop(s,msg,status='error'){s.running=false;s.status=status;s.message=msg;log(s,msg);save(s);render()}
function back(s){
 if(++s.returnSteps>4)return stop(s,'Retorno não progrediu. Resultados parciais preservados.');
 const b=[...document.querySelectorAll('a.btn-voltar')].find(e=>visible(e)&&/^voltar$/i.test(norm(e.textContent)));
 if(!b)return stop(s,'Voltar não encontrado; não será feita nova tentativa.');
 set(s,'return','Voltando pelo botão do portal.');b.click();
}
function openMode(s){const b=cityMode();if(!b)return stop(s,'Modo Por Cidade não reconhecido.');set(s,'waitMenu','Abrindo Por Cidade.');b.click();}
function pickCity(s){const m=menu(),city=s.cities[s.i];if(!m||m.disabled)return stop(s,'Menu de municípios indisponível.');const o=opts(m).find(o=>norm(o.text)===city);if(!o)return stop(s,'Município não encontrado: '+city);m.selectedIndex=o.index;if(m.selectedIndex!==o.index)return stop(s,'Seleção do município não aceita.');set(s,'waitPlaces','Consultando endereços de '+city);m.dispatchEvent(new Event('change',{bubbles:true}));}
function finishCity(s){const city=s.cities[s.i];(s.partial?s.inconclusive:s.completed).push(city);s.i++;s.places=null;s.j=0;s.returnSteps=0;s.partial=false;if(s.i>=s.limit)return stop(s,'Fim: '+s.completed.length+' concluídos; '+s.inconclusive.length+' inconclusivos. Exporte o CSV.','finished');return route(s);}
function route(s){const sc=screen();if(sc==='modo')return openMode(s);if(sc==='municipios')return set(s,'ready','Próximo município: '+s.cities[s.i]);return back(s);}
function localTitle(){return /locais\s+e\s+hor[aá]rios\s+dispon[ií]veis/i.test(text());}
function originalRadio(clone){
 if(!clone)return null;
 if(!clone.id.endsWith('_clone'))return clone.tagName==='INPUT'&&clone.type==='radio'&&clone.name==='customRadio'&&clone.form&&!clone.disabled&&!clone.matches(':disabled')?clone:null;
 if(!clone.name.endsWith('_clone'))return null;
 const r=document.getElementById(clone.id.slice(0,-6));
 if(!r||r===clone||r.tagName!=='INPUT'||r.type!=='radio'||r.name!==clone.name.slice(0,-6)||!r.form||r.disabled||r.matches(':disabled'))return null;
 if(clone.form&&clone.form!==r.form)return null;
 return r;
}
function submittedRadio(r){
 return !!r&&r.checked&&new FormData(r.form).getAll(r.name).some(v=>v===r.value);
}
function choosePlace(s){
 if(screen()!=='locais'||!localTitle())return stop(s,'Tela de locais não confirmada. Nenhum endereço selecionado.');
 const list=places();if(!list.length)return stop(s,'Nenhum endereço reconhecido.');
 const names=[...new Set(list.map(x=>x.name))];
 if(names.length!==list.length)return stop(s,'Endereços duplicados; impossível distinguir os locais.');
 if(s.places===null){s.places=names;s.j=0;save(s);}
 const name=s.places[s.j],p=list.find(x=>x.name===name);
 if(!p)return stop(s,'Endereço deixou de aparecer: '+name);
 if(p.radio.disabled||!originalRadio(p.radio))return stop(s,'Controle original do endereço não identificado ou desabilitado: '+name);
 s.returnSteps=0;
 set(s,'placeSelected','Endereço: '+name+' — aguardando calendário.');
 if(!p.radio.checked)p.radio.click();
}
function advancePlace(s,stay){
 s.j++;save(s);if(s.j>=s.places.length)return finishCity(s);
 if(stay)return set(s,'nextPlace','Sem datas no endereço anterior. Próximo endereço: '+s.places[s.j]);
 return back(s);
}
function collectNoDates(s){
 const city=s.cities[s.i],place=s.places?.[s.j];
 if(!city||!place)return stop(s,'Aviso sem endereço associado.');
 const list=places();if(list.length!==s.places.length||!s.places.every(n=>list.some(p=>p.name===n)))return stop(s,'Lista de endereços mudou após a consulta.');
 const marked=list.filter(p=>p.radio.checked);
 if(marked.length&&marked.some(p=>p.name!==place))return stop(s,'Aviso não corresponde ao endereço selecionado.');
 record(s,city,place,null,'Sem disponibilidade informada pelo portal');
 log(s,'Sem datas: '+place);return advancePlace(s,true);
}
function collect(s){
 if(screen()!=='calendario'||! /selecione\s+a\s+data/i.test(text()))return stop(s,'Tela de calendário não confirmada.');
 const city=s.cities[s.i],place=s.places?.[s.j];
 if(!place)return stop(s,'Calendário sem endereço confirmado. Não será atribuída data a um local desconhecido.');
 const ds=[...new Set(dates().map(x=>x.day))];
 if(ds.length)for(const day of ds)record(s,city,place,day,'Dia disponível no calendário');
 else record(s,city,place,null,'Sem dias selecionáveis em dezembro');
 return advancePlace(s,false);
}
function tick(){
 const s=get();if(!s.running)return;if(!s.authorized)return stop(s,'Condições de consulta não confirmadas.');
 if(blocked())return stop(s,'Proteção ou erro do portal detectado. Sem novas tentativas.');
 const wait=s.phase==='placeSelected'||s.phase==='verifyOriginal'||s.phase==='nextPlace'?LOCAL_DELAY:DELAY;
 if(Date.now()-s.at<wait)return;
 const sc=screen(),expired=Date.now()-s.at>TIMEOUT;
 if(/confirmar\s+(?:o\s+)?agendamento|agendamento realizado com sucesso|confirmação do agendamento/i.test(text())&&sc!=='calendario'&&sc!=='locais'&&sc!=='modo'&&sc!=='municipios')return stop(s,'Possível tela de confirmação. Nenhuma ação executada.');
 if(s.phase==='nextPlace'){if(sc==='locais')return choosePlace(s);if(expired)return stop(s,'Lista de endereços não disponível.');return;}
 if(s.phase==='waitMenu'){if(sc==='municipios')return set(s,'ready','Menu de municípios aberto.');if(expired)return stop(s,'Menu de municípios não abriu.');return;}
 if(s.phase==='ready'){if(sc==='modo')return openMode(s);if(sc==='municipios')return pickCity(s);return stop(s,'Inicie no menu de municípios.');}
 if(s.phase==='waitPlaces'){
   if(sc==='locais')return choosePlace(s);
   if(sc==='calendario')return stop(s,'Calendário aberto diretamente, sem identificação de endereço. Não é possível associar os dias a um local.');
   if(expired)return stop(s,'Lista de endereços não abriu. Tela: '+sc);return;
 }
 if(s.phase==='placeSelected'||s.phase==='verifyOriginal'){
   if(sc==='calendario')return collect(s);
   if(sc!=='locais'){if(expired)return stop(s,'Tela inesperada após escolher endereço: '+sc);return;}
   const name=s.places[s.j],p=places().find(x=>x.name===name);
   if(!p||!p.radio.checked){if(expired)return stop(s,'Endereço não confirmado pelo controle do portal: '+name);return;}
   const original=originalRadio(p.radio);
   if(!original)return stop(s,'Campo original do endereço não encontrado ou indisponível.');
   if(!submittedRadio(original)){
     if(s.phase==='verifyOriginal'||original.checked)return stop(s,'Endereço não confirmado no formulário. Continuar não foi acionado.');
     set(s,'verifyOriginal','Selecionando o controle original do endereço: '+name);
     original.click();return;
   }
   if(!localTitle()||cal()||/confirmação do agendamento|confirmar\s+(?:o\s+)?agendamento/i.test(text()))return stop(s,'A etapa de consulta de endereço não está confirmada.');
   const b=document.querySelector('a#btAvancar');if(!visible(b)||norm(b.textContent)!=='Continuar'||b.matches('[aria-disabled="true"],.disabled'))return stop(s,'Continuar da tela de endereços não reconhecido.');
   priorAlerts=noDatesAlerts();s.submitPage=PAGE_ID;
   set(s,'waitCalendar','Abrindo calendário de '+name);b.click();return;
 }
 if(s.phase==='waitCalendar'){
   if(sc==='calendario')return collect(s);
   if(sc==='locais'&&/campos marcados em vermelho.*preenchimento obrigat[oó]rio/is.test(text()))return stop(s,'O portal rejeitou o formulário do endereço. Sem novas tentativas.');
   if(sc==='locais'&&freshNoDates(s))return collectNoDates(s);
   if(expired)return stop(s,'Calendário não abriu após escolher endereço. Tela: '+sc);return;
 }
 if(s.phase==='return'){
   if(sc==='modo')return openMode(s);
   if(sc==='municipios')return set(s,'ready','Menu encontrado.');
   if(sc==='locais'&&s.places!==null&&s.j<s.places.length){const current=places().map(x=>x.name);if(current.length===s.places.length&&s.places.every(x=>current.includes(x)))return choosePlace(s);return back(s);}
   if(sc==='locais'||sc==='calendario')return back(s);
   if(expired)return stop(s,'Retorno não reconhecido: '+sc);return;
 }
 return stop(s,'Fase desconhecida: '+s.phase);
}
const host=document.createElement('div');host.style.cssText='position:fixed;right:12px;bottom:12px;z-index:2147483647';document.body.append(host);
const shadow=host.attachShadow({mode:'open'});
const css=document.createElement('style');css.textContent=`*{box-sizing:border-box} .panel{background:white;color:#17212b;border:1px solid #8b9aab;border-radius:12px;padding:14px;width:350px;max-width:90vw;max-height:85vh;overflow:auto;font:13px/1.45 system-ui;box-shadow:0 4px 24px #0003} h2{font-size:15px;margin:0 0 10px} .status{font-weight:700;font-size:13px;padding:6px 9px;border-radius:6px;background:#eef2f6;color:#334155} .status.running{color:#174a91;background:#e8f1ff} .status.paused{color:#8a520c;background:#fff3db} .status.error{color:#a12626;background:#feecec} .status.finished{color:#16643e;background:#e9f8ef} .dot{display:inline-block;width:9px;height:9px;border-radius:50%;background:currentColor;margin-right:6px}.running .dot{animation:pulse 1.2s infinite} @keyframes pulse{50%{opacity:.3}} .track{height:10px;border-radius:8px;background:#e4eaf1;overflow:hidden;margin:8px 0 3px}.fill{height:100%;background:#2563a9;transition:width .3s}.running .fill{background:repeating-linear-gradient(120deg,#205cae 0 10px,#4b86d0 10px 20px);background-size:40px 100%;animation:move 1.5s linear infinite}@keyframes move{to{background-position:40px 0}}.activity{height:3px;background:#e5edf7;overflow:hidden;margin:5px 0 8px}.activity:after{content:'';display:block;background:#2563a9;height:100%;width:33%;animation:sweep 1.4s ease-in-out infinite alternate}@keyframes sweep{to{transform:translateX(205%)}} .stats{font-size:12px;color:#475569;margin:6px 0}.msg{margin:8px 0;overflow-wrap:anywhere}label{display:block;margin:8px 0;font-size:12px}button{font:inherit;border:1px solid #aab8c8;background:#fff;color:#183555;border-radius:6px;padding:7px 9px;cursor:pointer;text-align:left}button:hover{background:#edf3fa}button:disabled{opacity:.5;cursor:default}.buttons{display:grid;grid-template-columns:1fr 1fr;gap:6px}.primary{background:#175ca8;color:#fff;border-color:#175ca8}.primary:hover{background:#164b86}.results{margin-top:12px;border-top:1px solid #dce3eb;padding-top:8px;max-height:240px;overflow:auto}.result{padding:7px 0;border-bottom:1px solid #e8edf2;overflow-wrap:anywhere}.date{font-weight:700;color:#145a42}.muted{font-size:11px;color:#64748b} [hidden]{display:none!important}`;shadow.append(css);
const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;};
const panel=make('div','panel');shadow.append(panel);panel.append(make('h2','','Detran · Dezembro 2026 · v1.10'));
const status=make('div','status'),dot=make('span','dot'),statusText=make('span');status.append(dot,statusText);panel.append(status);
const track=make('div','track'),fill=make('div','fill');track.append(fill);track.setAttribute('role','progressbar');track.setAttribute('aria-valuemin','0');track.setAttribute('aria-valuemax','100');panel.append(track);
const percent=make('div','muted'),activity=make('div','activity'),stats=make('div','stats'),info=make('div','msg');panel.append(percent,activity,stats,info);
const label=make('label'),perm=document.createElement('input');perm.type='checkbox';label.append(perm,document.createTextNode(' Confirmo que o portal permite a consulta automatizada e que selecionar endereço e clicar Continuar apenas abre o calendário, sem reservar vaga.'));panel.append(label);
const buttons=make('div','buttons');panel.append(buttons);const results=make('div','results');results.hidden=true;panel.append(results);
let resultSignature='';
function drawResults(s){results.hidden=!s.showResults;if(!s.showResults)return;const signature=JSON.stringify(s.rows);if(signature===resultSignature&&results.childNodes.length)return;resultSignature=signature;results.replaceChildren(make('strong','','Resultados — '+s.rows.length));const rows=ordered(s);if(!rows.length)results.append(make('p','muted','Nenhum calendário registrado até agora.'));for(const r of rows){const row=make('div','result');const date=r.datas[0]?r.datas[0].split('-').reverse().join('/'):'Sem disponibilidade';row.append(make('div','date',date),make('div','',r.cidade),make('div','muted',r.local),make('div','muted',r.datas.length?r.datas.length+' dia(s) selecionável(is)':r.status));results.append(row);}}
function render(){const s=get(),sc=screen(),pct=s.limit?Math.min(100,100*s.i/s.limit):0;const st=s.running?'running':s.status;status.className='status '+st;statusText.textContent=({running:'PESQUISANDO',paused:'PAUSADO',finished:'CONCLUÍDO',error:'INTERROMPIDO',idle:'PRONTO'})[st]||'PAUSADO';track.className='track '+(s.running?'running':'');fill.style.width=pct+'%';track.setAttribute('aria-valuenow',String(Math.round(pct)));percent.textContent=`${s.i}/${s.limit||0} municípios · ${pct.toFixed(1)}%`;activity.hidden=!s.running;stats.textContent=`Concluídos: ${s.completed.length} | Inconclusivos: ${s.inconclusive.length} | Registros: ${s.rows.length}`;info.textContent=`${s.message} | Tela: ${sc}${s.running&&s.cities[s.i]?' | Cidade: '+s.cities[s.i]:''}`;if(s.running&&s.authorized)perm.checked=true;pauseButton.disabled=!s.running;resumeButton.disabled=s.running||!s.limit||s.i>=s.limit;showButton.textContent=s.showResults?'Ocultar resultados':'Ver resultados';drawResults(s);}
function button(t,f,cls=''){const b=make('button',cls,t);b.type='button';b.addEventListener('click',()=>{try{f()}catch(e){stop(get(),e.message)}});buttons.append(b);return b;}
function start(test){const old=get();if(old.running)return;if(!perm.checked)return stop(old,'Confirme as condições de consulta antes de iniciar.');const m=menu();if(!m)return stop(old,'Volte até o menu de municípios antes de iniciar.');let cities=opts(m).map(o=>norm(o.text));if(test){const q=norm(prompt('Município para teste (nome exatamente como no menu):','SAO PAULO'));if(!q)return;const match=cities.find(c=>c.toUpperCase()===q.toUpperCase());if(!match)return stop(old,'Município não encontrado: '+q);cities=[match]}if(old.rows.length&&!confirm('Iniciar uma pesquisa nova e substituir os resultados atuais? Use Retomar para preservá-los.'))return;const s=initial();s.cities=cities;s.limit=cities.length;s.running=true;s.status='running';s.authorized=true;set(s,'ready','Consulta iniciada: '+cities[0]);}
function resume(){const s=get();if(s.running||s.i>=s.limit)return;if(!perm.checked)return stop(s,'Confirme as condições de consulta antes de retomar.');if(blocked())return stop(s,'Proteção ou erro do portal detectado. Sem novas tentativas.');const sc=screen();if((s.status==='error'||s.message.startsWith('Progresso anterior recuperado'))&&!['municipios','modo'].includes(sc))return stop(s,'Para retomar após uma falha, volte ao menu Por Cidade. Resultados preservados.');s.running=true;s.status='running';s.authorized=true;if(sc==='municipios'||sc==='modo'){s.returnSteps=0;return set(s,'ready','Retomando município: '+s.cities[s.i]);}return set(s,s.phase,'Retomando consulta: '+s.cities[s.i]);}
button('Testar 1 município',()=>start(true));button('Consultar todas as cidades',()=>start(false),'primary');const pauseButton=button('Pausar',()=>stop(get(),'Pausado pelo usuário.','paused'));const resumeButton=button('Retomar',resume,'primary');
function download(name,content,type){const u=URL.createObjectURL(new Blob([content],{type}));const a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000)}
const showButton=button('Ver resultados',()=>{const s=get();s.showResults=!s.showResults;save(s);render();});
button('Exportar CSV',()=>{const s=get();const q=x=>'"'+String(x??'').replace(/"/g,'""')+'"';const csv='\uFEFF'+[['Cidade','Local','Primeira data','Datas','Status'],...ordered(s).map(r=>[r.cidade,r.local,r.datas[0]||'',r.datas.join(', '),r.status]),...s.cities.slice(s.i).map(c=>[c,'','','','Consulta não concluída'])].map(a=>a.map(q).join(';')).join('\r\n');download('detran-dezembro-2026.csv',csv,'text/csv;charset=utf-8');});
button('Baixar diagnóstico',()=>{const s=get();download('detran-diagnostico.json',JSON.stringify({fase:s.phase,mensagem:s.message,status:s.status,tela:screen(),pagina:path(),cidade:s.cities[s.i],local:s.places?.[s.j],radios:[...document.querySelectorAll('input[type="radio"]')].map(r=>({id:r.id,name:r.name,visivel:visible(r),marcado:r.checked,desativado:r.disabled})),registros:s.rows,log:s.log},null,2),'application/json');});
if(get().authorized)perm.checked=true;
render();setInterval(()=>{try{tick();render()}catch(e){stop(get(),e.message)}},500);
})();
