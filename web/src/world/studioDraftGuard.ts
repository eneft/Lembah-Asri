/** Protect transactionally saved local drafts, not the published snapshot. */
export function createStudioDraftGuard(status:HTMLElement,target:Pick<Window,'addEventListener'|'removeEventListener'>=window){
 let revision=0,baseline=0,wasSaved=false,listening=false,disposed=false;
 const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue=true;};
 if(!status.hasAttribute('role'))status.setAttribute('role','status');
 function render(){
  const dirty=revision!==baseline;
  status.dataset.draftDirty=String(dirty);
  const text=dirty?'Draf belum disimpan':wasSaved?'Draf tersimpan':'Draf lokal';
  if(status.textContent!==text)status.textContent=text;
  if(dirty&&!listening){target.addEventListener('beforeunload',warn);listening=true;}
  else if(!dirty&&listening){target.removeEventListener('beforeunload',warn);listening=false;}
 }
 render();
 return {
  get dirty(){return revision!==baseline;},
  get revision(){return revision;},
  markDirty(){if(!disposed){revision++;render();}},
  markSaved(savedRevision=revision){if(!disposed&&savedRevision===revision){baseline=revision;wasSaved=true;render();}},
  dispose(){if(listening)target.removeEventListener('beforeunload',warn);listening=false;disposed=true;},
 };
}
