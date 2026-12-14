import {RELEASE_ORIGIN} from './studioReleaseClient.ts';

export function createIslandDraftPortal(handlers:{
 note:(message:string)=>void;
 snapshot:()=>Promise<{draft:unknown;files:Record<string,File>}>;
 saved:(changedAt:string)=>void;
 restore:(draft:unknown,files:unknown)=>Promise<void>;
}){
 let portal:Window|null=null;
 const send=(tab:Window,type:string,data:Record<string,unknown>={})=>tab.postMessage({type,...data},RELEASE_ORIGIN);
 const message=(e:MessageEvent)=>{
  const tab=portal;
  if(!tab||e.source!==tab||e.origin!==RELEASE_ORIGIN||!e.data)return;
  const data=e.data;
  switch(data.type){
   case 'la-old-ready':
    send(tab,'la-old-connected');handlers.note('Draf online terbuka di tab penyimpanan.');break;
   case 'la-old-snapshot-request':
    void handlers.snapshot().then(result=>send(tab,'la-old-snapshot',result)).catch(error=>
     send(tab,'la-old-snapshot-error',{message:error instanceof Error?error.message:'Studio gagal menyiapkan draf.'}));break;
   case 'la-old-saved':
    if(typeof data.changedAt==='string')handlers.saved(data.changedAt);break;
   case 'la-old-restore':
    void handlers.restore(data.draft,data.files).then(()=>send(tab,'la-old-apply-result',{message:'Draf dibuka di tab Studio.'})).catch(error=>{
     const message=error instanceof Error?error.message:'Draf online gagal dibuka.';
     handlers.note(message);send(tab,'la-old-apply-result',{message});
    });break;
  }
 };
 window.addEventListener('message',message);
 return ()=>{
  if(portal&&!portal.closed){portal.focus();return;}
  portal=window.open(RELEASE_ORIGIN+'/konsep-lama-draft','lembahAsriKonsepLamaDraft');
  handlers.note(portal?'Buka tab Draf online. Masuk dengan akun ChatGPT pemilik bila diminta.':'Izinkan tab baru untuk membuka draf online.');
 };
}
