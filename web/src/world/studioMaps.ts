export type StudioMap='baru'|'lama';
export const STUDIO_MAPS=[
 {id:'baru',label:'Map Baru',href:'?masterplan=1&studio=1'},
 {id:'lama',label:'Konsep Lama',href:'?scene=duplicate&map=konsep-lama&studio=1'},
] as const;

export function studioDraftDatabase(map:StudioMap){
 // Preserve the editor's existing main-map draft and its original keys.
 return map==='lama'?'lembah-asri-studio-konsep-lama-v1':'lembah-asri-studio-v1';
}

export function islandStudioCopySource(id:string){
 return /^copy:[0-9a-f]{16}:(old:[A-Za-z0-9_.:-]+)$/.exec(id)?.[1];
}
