/** Canonical game entry. Old home and diagnostic routes are retained explicitly. */
export type WorldRoute='masterplan-play'|'masterplan-overview'|'previous'|'duplicate';
export function resolveWorldRoute(search:string):WorldRoute{
 const q=new URLSearchParams(search),mode=q.get('masterplan');
 if(q.get('scene')==='duplicate')return 'duplicate';
 if(mode==='0')return 'previous';
 if(mode==='1')return 'masterplan-overview';
 if(mode==='play')return 'masterplan-play';
 if(q.has('scene')||q.has('terrain')||q.has('view'))return 'previous';
 return 'masterplan-play';
}
export function previousWorldURL(search:string){
 const q=new URLSearchParams(search);q.set('masterplan','0');return '?'+q.toString();
}
