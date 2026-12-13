(() => {
'use strict';

const KEY='detran_current_month_v12',
OLD_KEYS=[
    'detran_mes_atual_v11',
    'detran_dez_2026_v10',
    'detran_dez_2026_v9',
    'detran_dez_2026_v8'
],
LEGACY_PREF_KEY='detran_mes_atual_pref',
NAV_DELAY=0,
LOCAL_DELAY=0,
RADIO_SETTLE=100,
TIMEOUT=45000;

const PORTAL_MONTHS=[
    'janeiro','fevereiro','março','abril',
    'maio','junho','julho','agosto',
    'setembro','outubro','novembro','dezembro'
];

const monthFormatter=new Intl.DateTimeFormat('en-CA',{
    timeZone:'America/Sao_Paulo',
    year:'numeric',
    month:'2-digit'
});

function currentMonth(now=new Date()){
    const p=monthFormatter.formatToParts(now);

    return p.find(x=>x.type==='year').value+'-'+
           p.find(x=>x.type==='month').value;
}

const labelFormatter=new Intl.DateTimeFormat('en-US',{
    month:'long',
    year:'numeric',
    timeZone:'UTC'
});

function monthLabel(key){
    const [y,m]=key.split('-').map(Number);

    return labelFormatter.format(
        new Date(Date.UTC(y,m-1,1))
    );
}

const canNavigate=s=>
    Date.now()-(s.lastRequestAt||0)>=NAV_DELAY;

const markNavigate=s=>{
    s.lastRequestAt=Date.now();
};

const PAGE_ID=Date.now()+'-'+Math.random();

let priorAlerts=[];

const NO_DATES=/^n[aã]o h[aá] datas dispon[ií]veis para agendamento[.!]?$/i;

const initial=()=>({
    running:false,
    cities:[],
    i:0,
    limit:0,
    phase:'idle',
    at:0,
    places:null,
    j:0,
    returnSteps:0,
    partial:false,
    rows:[],
    completed:[],
    inconclusive:[],
    log:[],
    authorized:false,
    status:'idle',
    showResults:false,
    targetMonth:currentMonth(),
    lastRequestAt:0,
    message:'Start on the municipality selection screen.'
});

const get=()=>{
    try{
        const raw=sessionStorage.getItem(KEY);

        if(raw)
            return {...initial(),...JSON.parse(raw)};

        for(const key of OLD_KEYS){
            const old=JSON.parse(
                sessionStorage.getItem(key)||'null'
            );

            if(!old)continue;

            const target=old.targetMonth||'2026-12';

            if(old.onlyCurrent===false||target!==currentMonth())
                continue;

            const {onlyCurrent,...previous}=old;

            const rows=(old.rows||[]).map(r=>({
                city:r.city??r.cidade,
                address:r.address??r.local,
                dates:(r.dates??r.datas??[])
                    .filter(d=>d.startsWith(target+'-')),
                status:legacyStatus(r.status,target)
            }));

            const screenNames={
                municipios:'municipalities',
                calendario:'calendar',
                locais:'addresses',
                modo:'mode',
                desconhecida:'unknown'
            };

            const history=(old.log||[]).map(e=>({
                time:e.time??e.hora,
                city:e.city??e.cidade,
                phase:e.phase??e.fase,
                screen:screenNames[e.screen??e.tela]??
                    e.screen??e.tela,
                message:e.message??e.mensagem
            }));

            const migrated={
                ...initial(),
                ...previous,
                rows,
                log:history,
                targetMonth:target,
                running:false,
                status:old.i>=old.limit&&old.limit
                    ?'finished':'paused',
                message:'Previous progress restored. Return to the municipality menu and use Resume.'
            };

            save(migrated);
            return migrated;
        }

        return initial();

    }catch{
        return initial();
    }
};

function legacyStatus(status,month){
    if(/dia dispon[ií]vel no calend[aá]rio/i.test(status))
        return 'Available day on calendar';

    if(/sem disponibilidade informada pelo portal/i.test(status))
        return 'No availability reported by the portal';

    if(/sem dias selecion[aá]veis/i.test(status))
        return 'No selectable days in '+monthLabel(month);

    if(/consulta n[aã]o conclu[ií]da/i.test(status))
        return 'Search not completed';

    return status||'Unknown status';
}

const save=s=>
    sessionStorage.setItem(KEY,JSON.stringify(s));

const norm=t=>
    String(t||'').trim().replace(/\s+/g,' ');

const visible=e=>
    !!e&&
    e.getClientRects().length>0&&
    getComputedStyle(e).visibility!=='hidden';

const menu=()=>{
    const m=document.querySelector('select#municipios');

    return visible(m)?m:null;
};

const opts=m=>
    [...m.options].slice(1)
        .filter(o=>!o.disabled&&o.value&&norm(o.text));

const path=()=>location.pathname;

const radios=()=>
    [...document.querySelectorAll('input[type="radio"]')]
        .filter(r=>(
            /^customRadio(?::|$)/.test(r.id)||
            r.name==='customRadio'||
            r.classList.contains('ui-radio-clone')
        )&&visible(r))
        .filter(r=>
            !r.id.endsWith('_clone')
                ?!visible(document.getElementById(r.id+'_clone'))
                :true
        );

const cal=()=>{
    const a=[
        ...document.querySelectorAll('.ui-datepicker-calendar')
    ].filter(visible);

    return a.length===1?a[0]:null;
};

function cityMode(){
    const elements=[
        ...document.querySelectorAll(
            'a,button,[role=button],[onclick],h1,h2,h3,h4,h5,h6,span,p,div,strong'
        )
    ];

    const candidates=elements.filter(e=>
        /^por cidade$/i.test(norm(e.textContent))&&visible(e)
    );

    const other=elements.some(e=>
        /^por data mais pr[oó]xima$/i.test(norm(e.textContent))&&
        visible(e)
    );

    if(!other||!candidates.length)return null;

    const el=candidates[candidates.length-1];

    return el.closest(
        'a,button,[role=button],[onclick]'
    )||el;
}

const screen=()=>
    menu()?'municipalities':
    cal()&&/selecione\s+a\s+data/i.test(text())?'calendar':
    radios().length&&localTitle()?'addresses':
    cityMode()?'mode':
    'unknown';

const text=()=>document.body.innerText||'';

function noDatesAlerts(){
    return [...document.querySelectorAll('body *')]
        .filter(e=>
            e.childElementCount===0&&
            NO_DATES.test(norm(e.textContent))&&
            visible(e)
        );
}

function freshNoDates(s){
    const a=noDatesAlerts();

    return a.length>0&&(
        s.submitPage!==PAGE_ID||
        a.some(e=>!priorAlerts.includes(e))
    );
}

const blocked=()=>
    /captcha|acesso negado|too many requests|muitas requisições|sessão expirada|limite de acesso|temporariamente bloqueado|access denied/i
        .test(text());

const dateOf=a=>{
    const td=a.closest('td');

    const d=norm(a.textContent),
          y=Number(td?.dataset.year),
          m=Number(td?.dataset.month),
          day=Number(d);

    if(
        !/^\d{4}$/.test(td?.dataset.year||'')||
        !Number.isInteger(m)||
        m<0||
        m>11||
        !/^\d{1,2}$/.test(d)||
        day<1||
        day>new Date(Date.UTC(y,m+1,0)).getUTCDate()
    )return null;

    return `${y}-${String(m+1).padStart(2,'0')}-${d.padStart(2,'0')}`;
};

function dates(s){
    const c=cal();

    if(!c)throw Error('Calendar not found');

    const root=c.closest('.ui-datepicker')||c.parentElement;

    const h=norm(
        root.querySelector('.ui-datepicker-title')?.textContent||''
    ).toLowerCase();

    const match=h.match(
        /(janeiro|fevereiro|março|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\s*(?:de\s*)?(\d{4})/i
    );

    if(!match)
        throw Error('Calendar month not identified: '+h.slice(0,90));

    const shown=match[2]+'-'+
        String(PORTAL_MONTHS.indexOf(match[1])+1).padStart(2,'0');

    if(shown!==s.targetMonth)
        throw Error(
            'Calendar opened in '+monthLabel(shown)+
            ', but the search is for '+monthLabel(s.targetMonth)+
            '. Not recorded as unavailable.'
        );

    return [
        ...c.querySelectorAll('td[data-year][data-month] a')
    ]
    .filter(a=>
        visible(a)&&
        !a.closest('td').matches(
            '.ui-datepicker-unselectable,.ui-state-disabled,.ui-datepicker-other-month'
        )&&
        !a.matches('.ui-state-disabled,[aria-disabled="true"]')
    )
    .map(a=>({day:dateOf(a),el:a}))
    .filter(x=>x.day&&x.day.startsWith(s.targetMonth+'-'))
    .sort((a,b)=>a.day.localeCompare(b.day));
}

function places(){
    const controls=radios();

    return controls.map(r=>{
        let e=r.parentElement;

        for(let i=0;e&&i<8;i++,e=e.parentElement){
            if(controls.filter(x=>e.contains(x)).length>1)
                break;

            const t=norm(e.innerText);

            if(
                /(?:selecionar|escolher|usar|marcar|selecione|escolha)\s+este\s+endere[cç]o/i
                .test(t)
            ){
                const a=norm(t.replace(
                    /(?:selecionar|escolher|usar|marcar|selecione|escolha)\s+este\s+endere[cç]o/ig,
                    ''
                ));

                if(a&&a.length<500&&/\d/.test(a))
                    return {name:a,radio:r};
            }
        }

        throw Error(
            'Address not recognized for '+r.id+
            '. No address was selected.'
        );
    });
}

function record(s,city,place,day,status){
    let r=s.rows.find(r=>
        r.city===city&&
        r.address===place&&
        r.status===status
    );

    if(!r){
        r={
            city:city,
            address:place,
            dates:[],
            status
        };

        s.rows.push(r);
    }

    if(day&&!r.dates.includes(day)){
        r.dates.push(day);
        r.dates.sort();
    }
}

function ordered(s){
    return [...s.rows].sort((a,b)=>
        (a.dates[0]||'9999').localeCompare(b.dates[0]||'9999')||
        a.city.localeCompare(b.city,'pt-BR')||
        a.address.localeCompare(b.address,'pt-BR')
    );
}

function log(s,msg){
    s.log.push({
        time:new Date().toISOString(),
        city:s.cities[s.i]||'',
        phase:s.phase,
        screen:screen(),
        message:msg
    });

    if(s.log.length>4000)s.log.shift();
}

function set(s,phase,msg){
    s.phase=phase;
    s.at=Date.now();
    s.message=msg;

    log(s,msg);
    save(s);
    render(s);
    schedule();
}

function stop(s,msg,status='error'){
    s.running=false;
    s.status=status;
    s.message=msg;

    log(s,msg);
    save(s);
    render(s);
}

function back(s){
    if(!canNavigate(s))return;

    if(++s.returnSteps>4)
        return stop(
            s,
            'Return navigation did not progress. Partial results preserved.'
        );

    const b=[
        ...document.querySelectorAll('a.btn-voltar')
    ].find(e=>
        visible(e)&&/^voltar$/i.test(norm(e.textContent))
    );

    if(!b)
        return stop(
            s,
            'Back button not found; no further attempt will be made.'
        );

    s.returnFromScreen=screen();

    markNavigate(s);

    set(
        s,
        'return',
        'Returning using the portal Back button.'
    );

    b.click();
}

function openMode(s){
    if(!canNavigate(s))return;

    const b=cityMode();

    if(!b)
        return stop(s,'By City mode not recognized.');

    markNavigate(s);
    set(s,'waitMenu','Opening By City mode.');
    b.click();
}

function pickCity(s){
    if(!canNavigate(s))return;

    const m=menu(),
          city=s.cities[s.i];

    if(!m||m.disabled)
        return stop(s,'Municipality menu unavailable.');

    const o=opts(m).find(o=>norm(o.text)===city);

    if(!o)
        return stop(s,'Municipality not found: '+city);

    m.selectedIndex=o.index;

    if(m.selectedIndex!==o.index)
        return stop(s,'Municipality selection was not accepted.');

    markNavigate(s);
    set(s,'waitPlaces','Searching addresses in '+city);

    m.dispatchEvent(
        new Event('change',{bubbles:true})
    );
}

function finishCity(s){
    const city=s.cities[s.i];

    (s.partial?s.inconclusive:s.completed).push(city);

    s.i++;
    s.places=null;
    s.j=0;
    s.returnSteps=0;
    s.partial=false;

    if(s.i>=s.limit)
        return stop(
            s,
            'Finished: '+s.completed.length+
            ' completed; '+s.inconclusive.length+
            ' inconclusive. Export the CSV.',
            'finished'
        );

    return set(
        s,
        'routePending',
        'Municipality completed. Preparing the next one.'
    );
}

function route(s){
    const sc=screen();

    if(sc==='mode')
        return openMode(s);

    if(sc==='municipalities')
        return set(
            s,
            'ready',
            'Next municipality: '+s.cities[s.i]
        );

    return back(s);
}

function localTitle(){
    return /locais\s+e\s+hor[aá]rios\s+dispon[ií]veis/i
        .test(text());
}

function originalRadio(clone){
    if(!clone)return null;

    if(!clone.id.endsWith('_clone'))
        return clone.tagName==='INPUT'&&
            clone.type==='radio'&&
            clone.name==='customRadio'&&
            clone.form&&
            !clone.disabled&&
            !clone.matches(':disabled')
            ?clone:null;

    if(!clone.name.endsWith('_clone'))
        return null;

    const r=document.getElementById(clone.id.slice(0,-6));

    if(
        !r||
        r===clone||
        r.tagName!=='INPUT'||
        r.type!=='radio'||
        r.name!==clone.name.slice(0,-6)||
        !r.form||
        r.disabled||
        r.matches(':disabled')
    )return null;

    if(clone.form&&clone.form!==r.form)
        return null;

    return r;
}

function submittedRadio(r){
    return !!r&&r.checked&&
        new FormData(r.form)
            .getAll(r.name)
            .some(v=>v===r.value);
}

function choosePlace(s){
    if(screen()!=='addresses'||!localTitle())
        return stop(
            s,
            'Address screen not confirmed. No address selected.'
        );

    const list=places();

    if(!list.length)
        return stop(s,'No address recognized.');

    const names=[...new Set(list.map(x=>x.name))];

    if(names.length!==list.length)
        return stop(
            s,
            'Duplicate addresses; locations cannot be distinguished.'
        );

    if(s.places===null){
        s.places=names;
        s.j=0;

        save(s);
    }

    const name=s.places[s.j],
          p=list.find(x=>x.name===name);

    if(!p)
        return stop(s,'Address is no longer listed: '+name);

    if(p.radio.disabled||!originalRadio(p.radio))
        return stop(
            s,
            'Original address control not identified or disabled: '+name
        );

    s.returnSteps=0;

    set(
        s,
        'placeSelected',
        'Address: '+name+' — waiting for calendar.'
    );

    if(!p.radio.checked)p.radio.click();
}

function advancePlace(s,stay){
    s.j++;
    save(s);

    if(s.j>=s.places.length)
        return finishCity(s);

    if(stay)
        return set(
            s,
            'nextPlace',
            'No dates at the previous address. Next address: '+s.places[s.j]
        );

    return set(
        s,
        'routeBack',
        'Preparing to return to the address list.'
    );
}

function collectNoDates(s){
    const city=s.cities[s.i],
          place=s.places?.[s.j];

    if(!city||!place)
        return stop(s,'Notice has no associated address.');

    const list=places();

    if(
        list.length!==s.places.length||
        !s.places.every(n=>list.some(p=>p.name===n))
    )
        return stop(s,'Address list changed after the search.');

    const marked=list.filter(p=>p.radio.checked);

    if(marked.length&&marked.some(p=>p.name!==place))
        return stop(
            s,
            'Notice does not match the selected address.'
        );

    record(
        s,
        city,
        place,
        null,
        'No availability reported by the portal'
    );

    log(s,'No dates: '+place);

    return advancePlace(s,true);
}

function collect(s){
    if(
        screen()!=='calendar'||
        !/selecione\s+a\s+data/i.test(text())
    )
        return stop(s,'Calendar screen not confirmed.');

    const city=s.cities[s.i],
          place=s.places?.[s.j];

    if(!place)
        return stop(
            s,
            'Calendar has no confirmed address. No date will be assigned to an unknown location.'
        );

    const ds=[...new Set(dates(s).map(x=>x.day))];

    if(ds.length){
        for(const day of ds)
            record(s,city,place,day,'Available day on calendar');

    }else{
        record(
            s,
            city,
            place,
            null,
            'No selectable days in '+monthLabel(s.targetMonth)
        );
    }

    return advancePlace(s,false);
}

function tick(){
    if(!initialized)return;

    const s=get();

    if(!s.running)return;

    if(!s.authorized)
        return stop(s,'Search conditions not confirmed.');

    if(blocked())
        return stop(
            s,
            'Portal protection or error detected. No further attempts.'
        );

    if(s.targetMonth!==currentMonth())
        return stop(
            s,
            'The month has changed. Export results and start a new current-month search.'
        );

    const wait=[
        'placeSelected',
        'verifyOriginal',
        'nextPlace'
    ].includes(s.phase)?LOCAL_DELAY:0;

    if(Date.now()-s.at<wait)return;

    const sc=screen(),
          expired=Date.now()-s.at>TIMEOUT;

    if(
        /confirmar\s+(?:o\s+)?agendamento|agendamento realizado com sucesso|confirmação do agendamento/i
            .test(text())&&
        sc!=='calendar'&&
        sc!=='addresses'&&
        sc!=='mode'&&
        sc!=='municipalities'
    )
        return stop(s,'Possible confirmation screen. No action taken.');

    if(s.phase==='routePending')
        return route(s);

    if(s.phase==='routeBack')
        return back(s);

    if(s.phase==='nextPlace'){
        if(sc==='addresses')
            return choosePlace(s);

        if(expired)
            return stop(s,'Address list unavailable.');

        return;
    }

    if(s.phase==='waitMenu'){
        if(sc==='municipalities')
            return set(s,'ready','Municipality menu opened.');

        if(expired)
            return stop(s,'Municipality menu did not open.');

        return;
    }

    if(s.phase==='ready'){
        if(sc==='mode')
            return openMode(s);

        if(sc==='municipalities')
            return pickCity(s);

        return stop(s,'Start on the municipality menu.');
    }

    if(s.phase==='waitPlaces'){
        if(sc==='addresses')
            return choosePlace(s);

        if(sc==='calendar')
            return stop(
                s,
                'Calendar opened directly without an identified address. Dates cannot be associated with a location.'
            );

        if(expired)
            return stop(
                s,
                'Address list did not open. Screen: '+sc
            );

        return;
    }

    if(
        s.phase==='placeSelected'||
        s.phase==='verifyOriginal'
    ){
        if(sc==='calendar')
            return collect(s);

        if(sc!=='addresses'){
            if(expired)
                return stop(
                    s,
                    'Unexpected screen after choosing an address: '+sc
                );

            return;
        }

        const name=s.places[s.j],
              p=places().find(x=>x.name===name);

        if(!p||!p.radio.checked){
            if(expired)
                return stop(
                    s,
                    'Address not confirmed by the portal control: '+name
                );

            return;
        }

        const original=originalRadio(p.radio);

        if(!original)
            return stop(
                s,
                'Original address field not found or unavailable.'
            );

        if(!submittedRadio(original)){
            if(Date.now()-s.at<RADIO_SETTLE)
                return;

            if(s.phase==='verifyOriginal'||original.checked)
                return stop(
                    s,
                    'Address not confirmed in the form. Continue was not clicked.'
                );

            set(
                s,
                'verifyOriginal',
                'Selecting the original address control: '+name
            );

            original.click();

            return;
        }

        if(
            !localTitle()||
            cal()||
            /confirmação do agendamento|confirmar\s+(?:o\s+)?agendamento/i
                .test(text())
        )
            return stop(s,'Address lookup stage not confirmed.');

        const b=document.querySelector('a#btAvancar');

        if(
            !visible(b)||
            norm(b.textContent)!=='Continuar'||
            b.matches('[aria-disabled="true"],.disabled')
        )
            return stop(
                s,
                'Continue button on the address screen not recognized.'
            );

        if(!canNavigate(s))return;

        priorAlerts=noDatesAlerts();
        s.submitPage=PAGE_ID;

        markNavigate(s);
        set(s,'waitCalendar','Opening calendar for '+name);

        b.click();

        return;
    }

    if(s.phase==='waitCalendar'){
        if(sc==='calendar')
            return collect(s);

        if(
            sc==='addresses'&&
            /campos marcados em vermelho.*preenchimento obrigat[oó]rio/is
                .test(text())
        )
            return stop(
                s,
                'The portal rejected the address form. No further attempts.'
            );

        if(sc==='addresses'&&freshNoDates(s))
            return collectNoDates(s);

        if(expired)
            return stop(
                s,
                'Calendar did not open after choosing an address. Screen: '+sc
            );

        return;
    }

    if(s.phase==='return'){
        if(sc===s.returnFromScreen){
            if(expired)
                return stop(
                    s,
                    'Return navigation timed out. No further attempt will be made.'
                );

            return;
        }

        if(!canNavigate(s))return;

        if(sc==='mode')
            return openMode(s);

        if(sc==='municipalities')
            return set(s,'ready','Menu found.');

        if(
            sc==='addresses'&&
            s.places!==null&&
            s.j<s.places.length
        ){
            const current=places().map(x=>x.name);

            if(
                current.length===s.places.length&&
                s.places.every(x=>current.includes(x))
            )
                return choosePlace(s);

            return back(s);
        }

        if(sc==='addresses'||sc==='calendar')
            return back(s);

        if(expired)
            return stop(s,'Return screen not recognized: '+sc);

        return;
    }

    return stop(s,'Unknown phase: '+s.phase);
}

let initialized=false;
let pending=false;

function schedule(){
    if(!initialized||pending)return;

    pending=true;

    setTimeout(()=>{
        pending=false;

        try{
            tick();
        }catch(e){
            stop(get(),e.message);
        }
    },0);
}

function snapshot(s=get()){
    return {
        ...s,
        screen:screen(),
        page:path(),
        currentMonth:currentMonth(),

        radios:[
            ...document.querySelectorAll('input[type="radio"]')
        ].map(r=>({
            id:r.id,
            name:r.name,
            visible:visible(r),
            checked:r.checked,
            disabled:r.disabled
        }))
    };
}

function render(s=get()){
    chrome.runtime.sendMessage({
        type:'search-snapshot',
        snapshot:snapshot(s)
    }).catch(()=>{});
}

function start(confirmed,replace){
    const old=get();

    if(old.running)
        throw Error('Search is already running.');

    if(!confirmed)
        throw Error('Confirm the search conditions before starting.');

    if(blocked())
        throw Error(
            'Portal protection or error detected. No further attempts.'
        );

    const m=menu();

    if(!m)
        throw Error(
            'Return to the municipality menu before starting.'
        );

    const cities=opts(m).map(o=>norm(o.text));

    if(!cities.length)
        throw Error('No municipalities found.');

    if(old.rows.length&&!replace)
        throw Error('Confirm replacement of previous results.');

    const s=initial();

    s.cities=cities;
    s.limit=cities.length;
    s.running=true;
    s.status='running';
    s.authorized=true;

    set(s,'ready','Search started: '+cities[0]);
}

function resume(confirmed){
    const s=get();

    if(s.running||s.i>=s.limit)
        throw Error('No paused search to resume.');

    if(s.targetMonth!==currentMonth())
        throw Error(
            'Search belongs to another month. Export results and start a new search.'
        );

    if(!confirmed)
        throw Error(
            'Confirm the search conditions before resuming.'
        );

    if(blocked())
        throw Error(
            'Portal protection or error detected. No further attempts.'
        );

    const sc=screen();

    if(
        (
            s.status==='error'||
            s.message.startsWith('Previous progress restored')
        )&&
        !['municipalities','mode'].includes(sc)
    )
        throw Error(
            'To resume after an error, return to the By City menu. Results preserved.'
        );

    s.running=true;
    s.status='running';
    s.authorized=true;

    if(sc==='municipalities'||sc==='mode'){
        s.returnSteps=0;

        return set(
            s,
            'ready',
            'Resuming municipality: '+s.cities[s.i]
        );
    }

    return set(
        s,
        s.phase,
        'Resuming search: '+s.cities[s.i]
    );
}

function resetSearch(){
    for(const key of [
        KEY,
        ...OLD_KEYS,
        LEGACY_PREF_KEY
    ])
        sessionStorage.removeItem(key);

    priorAlerts=[];

    const s=initial();

    s.message=
        'Search reset. Return to the municipality menu to start again.';

    save(s);
    render(s);
}

chrome.runtime.onMessage.addListener(
    (message,sender,reply)=>{
        if(
            sender.id!==chrome.runtime.id||
            message.type!=='search-command'
        )return;

        if(!initialized){
            reply({
                ok:false,
                error:'The portal page is still loading.'
            });

            return;
        }

        try{
            switch(message.action){
                case 'start':
                    start(
                        message.confirmed,
                        message.replace
                    );
                    break;

                case 'resume':
                    resume(message.confirmed);
                    break;

                case 'pause':{
                    const s=get();

                    if(s.running)
                        stop(
                            s,
                            'Paused by user.',
                            'paused'
                        );

                    break;
                }

                case 'reset':
                    resetSearch();
                    break;

                case 'refresh':
                    break;

                default:
                    throw Error('Unknown action.');
            }

            reply({
                ok:true,
                snapshot:snapshot()
            });

        }catch(e){
            reply({
                ok:false,
                error:e.message,
                snapshot:snapshot()
            });
        }
    }
);

async function initialize(){
    const s=get();

    try{
        const guard=await chrome.runtime.sendMessage({
            type:'search-hello'
        });

        if(!guard?.ok)
            throw Error('Could not verify search state.');

        if(guard.halt&&s.running){
            s.running=false;

            s.status=guard.reason?.startsWith('Paused by user')
                ?'paused':'error';

            s.authorized=false;

            s.message=guard.reason||
                'Search interrupted. Resume manually from the By City menu.';

            save(s);
        }

    }catch(e){
        if(s.running){
            s.running=false;
            s.status='error';
            s.authorized=false;

            s.message=
                'Search state could not be verified. Resume manually.';

            save(s);
        }
    }

    initialized=true;

    render(s);

    const watcher=new MutationObserver(schedule);

    watcher.observe(document.body,{
        childList:true,
        subtree:true,
        attributes:true,
        attributeFilter:[
            'class',
            'style',
            'disabled',
            'aria-disabled'
        ]
    });

    setInterval(schedule,100);

    schedule();
}

initialize();

})();