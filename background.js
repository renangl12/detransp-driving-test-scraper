'use strict';
// Per-tab snapshots survive document transitions; no additional portal requests.
const isPortal=url=>{
 try{const u=new URL(url);return u.origin==='https://operacoes.sp.gov.br'&&u.pathname.startsWith('/DetranWeb/faces/pages/provaPratica/');}catch{return false;}
};
const key=(id,mode='local')=>'detran-tab-'+id+(mode==='date'?'-date':'');
const queues=new Map();
function serial(id,fn){
 const p=(queues.get(id)||Promise.resolve()).catch(()=>{}).then(fn);
 queues.set(id,p);p.finally(()=>{if(queues.get(id)===p)queues.delete(id);}).catch(()=>{});return p;
}
async function read(id,mode){return (await chrome.storage.session.get(key(id,mode)))[key(id,mode)]||{};}
async function write(id,state,mode){await chrome.storage.session.set({[key(id,mode)]:state});}
function halted(state,reason){
 state.halt=true;state.reason=reason;
 if(state.snapshot?.running){state.snapshot={...state.snapshot,running:false,status:'error',authorized:false,message:reason};}
 return state;
}
async function configure(){await chrome.sidePanel.setPanelBehavior({openPanelOnActionClick:true});}
chrome.runtime.onInstalled.addListener(()=>{configure().catch(console.error);});
chrome.runtime.onStartup.addListener(()=>{configure().catch(console.error);});
configure().catch(console.error);
chrome.tabs.onUpdated.addListener((id,change,tab)=>{
 if(!change.url&&!change.status)return;
 serial(id,async()=>{
  const url=change.url||tab.url;
  if(url&&!isPortal(url))for(const mode of ['local','date']){
   const state=await read(id,mode);if(!state.snapshot)continue;
   halted(state,'Left the practical exam portal. Authentication or navigation required; resume manually.');
   await write(id,state,mode);
  }
 }).catch(console.error);
});
chrome.tabs.onRemoved.addListener(id=>{serial(id,()=>chrome.storage.session.remove([key(id),key(id,'date')])).catch(console.error);});
chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
 if(sender.id!==chrome.runtime.id)return;
 const fromContent=msg.type==='search-hello'||msg.type==='search-snapshot';
 const fromPanel=msg.type==='panel-state'||msg.type==='panel-command';
 if(!fromContent&&!fromPanel)return;
 const id=fromContent?sender.tab?.id:msg.tabId;
 if(!Number.isInteger(id)){reply({ok:false,error:'No browser tab selected.'});return;}
 if(fromContent&&(!isPortal(sender.url)||sender.frameId!==0)){reply({ok:false,error:'Unsupported page.'});return;}
 if(fromPanel&&sender.url!==chrome.runtime.getURL('ui/panel.html')){reply({ok:false,error:'Unsupported sender.'});return;}
 serial(id,async()=>{
  const mode=msg.mode==='date'?'date':'local';
  const otherMode=mode==='date'?'local':'date';
  const state=await read(id,mode);
  const other=await read(id,otherMode);
  if(msg.type==='search-hello')return {ok:true,halt:!!state.halt||!!other.snapshot?.running,reason:other.snapshot?.running?'Other search mode is running.':state.reason};
  if(msg.type==='search-snapshot'){
   const tab=await chrome.tabs.get(id);
   if(!isPortal(tab.url)){if(state.snapshot)await write(id,halted(state,'Left the practical exam portal. Resume manually.'),mode);return {ok:true};}
   state.snapshot=msg.snapshot;
   if((state.halt||other.snapshot?.running)&&state.snapshot.running)halted(state,state.reason||'Other search mode is active or search paused.');
   await write(id,state,mode);return {ok:true};
  }
  const tab=await chrome.tabs.get(id),allowed=isPortal(tab.url),loading=tab.status==='loading';
  if(!allowed&&state.snapshot?.running){halted(state,'Left the practical exam portal. Resume manually.');await write(id,state,mode);}
  if(msg.type==='panel-state')return {ok:true,allowed,loading,snapshot:state.snapshot||null,otherRunning:!!other.snapshot?.running};
  const action=msg.action;
  if(!['start','resume','pause','reset','refresh'].includes(action))throw Error('Unknown action.');
  if(['start','resume'].includes(action)&&other.snapshot?.running)throw Error('Pause the other search mode before starting.');
  if(action==='pause'){
   halted(state,'Paused by user. Resume manually.');
   if(state.snapshot)state.snapshot.status='paused';
   await write(id,state,mode);
  }
  if(!allowed||loading){
   if(action==='pause')return {ok:true,snapshot:state.snapshot||null};
   throw Error('Wait for the practical exam portal to finish loading.');
  }
  let response;
  try{response=await chrome.tabs.sendMessage(id,{type:'search-command',mode,action,confirmed:msg.confirmed,replace:msg.replace},{frameId:0});}
  catch(e){if(action==='pause')return {ok:true,snapshot:state.snapshot||null};throw Error('Search engine unavailable. Refresh the Detran page.');}
  if(!response?.ok)throw Error(response?.error||'Search command failed.');
  if(['start','resume','reset'].includes(action)){state.halt=false;state.reason='';}
  if(response.snapshot)state.snapshot=response.snapshot;
  if(state.halt&&state.snapshot?.running)halted(state,state.reason);
  await write(id,state,mode);return {ok:true,snapshot:state.snapshot||null};
 }).then(reply,e=>reply({ok:false,error:e.message}));
 return true;
});
