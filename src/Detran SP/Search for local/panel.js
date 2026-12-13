'use strict';

const root=document.getElementById('panel');

const make=(tag,cls,text)=>{
    const e=document.createElement(tag);

    if(cls)e.className=cls;
    if(text)e.textContent=text;

    return e;
};

const heading=make('h2');

const status=make('div','status'),
      dot=make('span','dot'),
      statusText=make('span');

status.append(dot,statusText);

const track=make('div','track'),
      fill=make('div','fill');

track.append(fill);

track.setAttribute('role','progressbar');
track.setAttribute('aria-valuemin','0');
track.setAttribute('aria-valuemax','100');

const percent=make('div','muted'),
      activity=make('div','activity'),
      stats=make('div','stats'),
      info=make('div','msg'),
      notice=make('div','notice');

const label=make('label'),
      perm=make('input');

perm.type='checkbox';

label.append(
    perm,
    document.createTextNode(
        ' I confirm that the portal permits automated searches and that selecting an address and clicking Continue only opens the calendar without reserving an appointment.'
    )
);

const buttons=make('div','buttons'),
      results=make('div','results');

results.hidden=true;

root.append(
    heading,
    status,
    track,
    percent,
    activity,
    stats,
    info,
    notice,
    label,
    buttons,
    results
);

let tabId=null,
    state=null,
    allowed=false,
    loading=false,
    busy=false,
    show=false,
    signature='',
    error='',
    request=0;

const monthLabel=key=>{
    const [y,m]=key.split('-').map(Number);

    return new Intl.DateTimeFormat('en-US',{
        month:'long',
        year:'numeric',
        timeZone:'UTC'
    }).format(new Date(Date.UTC(y,m-1,1)));
};

const monthNow=()=>{
    const p=new Intl.DateTimeFormat('en-CA',{
        timeZone:'America/Sao_Paulo',
        year:'numeric',
        month:'2-digit'
    }).formatToParts(new Date());

    return p.find(x=>x.type==='year').value+'-'+
           p.find(x=>x.type==='month').value;
};

const sorted=s=>
    [...(s?.rows||[])].sort((a,b)=>
        (a.dates[0]||'9999')
            .localeCompare(b.dates[0]||'9999')||
        a.city.localeCompare(b.city,'pt-BR')||
        a.address.localeCompare(b.address,'pt-BR')
    );

function button(t,fn,cls=''){
    const b=make('button',cls,t);

    b.type='button';
    b.onclick=fn;

    buttons.append(b);

    return b;
}

async function command(action,extra={}){
    if(busy||tabId===null)return;

    const id=tabId;

    busy=true;
    error='';

    render();

    try{
        const res=await chrome.runtime.sendMessage({
            type:'panel-command',
            tabId:id,
            action,
            confirmed:perm.checked,
            ...extra
        });

        if(!res?.ok)
            throw Error(res?.error||'Command failed.');

        if(tabId===id){
            state=res.snapshot||null;

            if(action==='reset'){
                perm.checked=false;
                show=false;
                signature='';
            }
        }

    }catch(e){
        if(tabId===id)
            error=e.message;

    }finally{
        busy=false;
        render();
        refresh();
    }
}

const start=button(
    'Search All Municipalities',
    ()=>{
        if(
            state?.rows?.length&&
            !confirm(
                'Start a new search and replace the current results?'
            )
        )return;

        command('start',{replace:true});
    },
    'primary'
);

const pause=button(
    'Pause',
    ()=>command('pause')
);

const resume=button(
    'Resume',
    ()=>command('resume'),
    'primary'
);

const view=button(
    'View Results',
    ()=>{
        show=!show;
        render();
    }
);

function download(name,content,type){
    const u=URL.createObjectURL(
        new Blob([content],{type})
    );

    const a=make('a');

    a.href=u;
    a.download=name;

    document.body.append(a);

    a.click();
    a.remove();

    setTimeout(()=>URL.revokeObjectURL(u),1000);
}

const csv=button('Export CSV',()=>{
    if(!state)return;

    const q=x=>
        '"'+String(x??'').replace(/"/g,'""')+'"';

    const rows=[
        ['City','Address','Earliest Date','Dates','Status'],

        ...sorted(state).map(r=>[
            r.city,
            r.address,
            r.dates[0]||'',
            r.dates.join(', '),
            r.status
        ]),

        ...state.cities.slice(state.i).map(c=>[
            c,
            '',
            '',
            '',
            'Search not completed'
        ])
    ];

    download(
        'detran-'+state.targetMonth+'.csv',
        '\uFEFF'+rows.map(r=>r.map(q).join(';')).join('\r\n'),
        'text/csv;charset=utf-8'
    );
});

const diag=button('Download Diagnostics',()=>{
    if(state)
        download(
            'detran-diagnostics.json',

            JSON.stringify({
                phase:state.phase,
                message:state.message,
                status:state.status,
                month:state.targetMonth,
                currentMonthOnly:true,
                screen:state.screen,
                page:state.page,
                city:state.cities[state.i],
                address:state.places?.[state.j],
                radios:state.radios,
                records:state.rows,
                log:state.log
            },null,2),

            'application/json'
        );
});

const reset=button(
    'Reset Search',
    ()=>{
        if(confirm(
            'Reset the search? All results, progress and diagnostics will be deleted.'
        ))
            command('reset');
    },
    'reset'
);

function render(){
    const s=state||{},
          running=!!s.running,
          pct=s.limit?Math.min(100,100*s.i/s.limit):0;

    const st=running?'running':s.status||'idle';

    heading.textContent=
        'Detran · Current Month ('+
        monthLabel(monthNow())+
        ') · v'+
        chrome.runtime.getManifest().version;

    status.className='status '+st;

    statusText.textContent=({
        running:'SEARCHING',
        paused:'PAUSED',
        finished:'COMPLETED',
        error:'INTERRUPTED',
        idle:'READY'
    })[st]||'READY';

    track.className='track '+(running?'running':'');

    fill.style.width=pct+'%';

    track.setAttribute(
        'aria-valuenow',
        String(Math.round(pct))
    );

    percent.textContent=
        `${s.i||0}/${s.limit||0} municipalities · ${pct.toFixed(1)}%`;

    activity.hidden=!running;

    stats.textContent=
        `Completed: ${s.completed?.length||0} | Inconclusive: ${s.inconclusive?.length||0} | Records: ${s.rows?.length||0}`;

    info.textContent=
        (s.message||'Start on the municipality selection screen.')+
        (s.screen?' | Screen: '+s.screen:'')+
        (
            running&&s.cities?.[s.i]
                ?' | City: '+s.cities[s.i]
                :''
        );

    notice.textContent=
        error||
        (
            !allowed
                ?'Open the practical exam portal to start or resume. Saved results remain available.'
                :loading
                    ?'Loading next page…'
                    :!state
                        ?'Connecting to the search engine…'
                        :''
        );

    notice.className='notice'+(error?' errorText':'');

    if(running&&s.authorized)
        perm.checked=true;

    start.disabled=
        busy||!allowed||loading||!state||running;

    pause.disabled=busy||!running;

    resume.disabled=
        busy||!allowed||loading||running||
        !s.limit||s.i>=s.limit;

    reset.disabled=
        busy||!allowed||loading||!state;

    csv.disabled=diag.disabled=!state;

    view.textContent=
        show?'Hide Results':'View Results';

    results.hidden=!show;

    if(show){
        const sig=JSON.stringify(s.rows||[]);

        if(sig!==signature||!results.childNodes.length){
            signature=sig;

            results.replaceChildren(
                make('strong','','Results — '+(s.rows?.length||0))
            );

            if(!s.rows?.length)
                results.append(
                    make('p','muted','No calendars recorded yet.')
                );

            for(const r of sorted(s)){
                const row=make('div','result');

                row.append(
                    make(
                        'div',
                        'date',
                        r.dates[0]
                            ?r.dates[0].split('-').reverse().join('/')
                            :'No availability'
                    ),

                    make('div','',r.city),

                    make('div','muted',r.address),

                    make(
                        'div',
                        'muted',
                        r.dates.length
                            ?r.dates.length+' selectable day(s)'
                            :r.status
                    )
                );

                results.append(row);
            }
        }
    }
}

async function refresh(){
    if(busy)return;

    const token=++request;

    try{
        const [tab]=await chrome.tabs.query({
            active:true,
            currentWindow:true
        });

        if(token!==request)return;
        if(!tab?.id)return;

        if(tabId!==tab.id){
            tabId=tab.id;
            state=null;
            perm.checked=false;
            error='';
            signature='';
        }

        const res=await chrome.runtime.sendMessage({
            type:'panel-state',
            tabId
        });

        if(token!==request||busy)return;

        if(!res?.ok)
            throw Error(
                res?.error||'Cannot read search state.'
            );

        allowed=res.allowed;
        loading=res.loading;
        state=res.snapshot||null;

        render();

    }catch(e){
        if(token===request){
            error=e.message;
            render();
        }
    }
}

chrome.tabs.onActivated.addListener(refresh);

chrome.tabs.onUpdated.addListener((id,change)=>{
    if(
        id===tabId&&
        (change.status||change.url)
    )
        refresh();
});

chrome.storage.onChanged.addListener((changes,area)=>{
    if(
        area==='session'&&
        tabId!==null&&
        changes['detran-tab-'+tabId]
    )
        refresh();
});

render();
refresh();

setInterval(refresh,1500);