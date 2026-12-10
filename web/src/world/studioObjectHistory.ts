export type StudioEdit<T>={id:string;before:T|undefined;after:T|undefined};
/** Keep one history entry per gesture. Only advance after a successful restore. */
export function createStudioObjectHistory<T>(limit=60){
 const past:StudioEdit<T>[]=[],future:StudioEdit<T>[]=[];
 return {
  get canUndo(){return past.length>0;},
  get canRedo(){return future.length>0;},
  record(edit:StudioEdit<T>){past.push(edit);if(past.length>limit)past.shift();future.length=0;},
  async step(direction:'undo'|'redo',apply:(id:string,state:T|undefined)=>Promise<void>){
   const from=direction==='undo'?past:future,to=direction==='undo'?future:past,edit=from.at(-1);
   if(!edit)return false;
   await apply(edit.id,direction==='undo'?edit.before:edit.after);
   from.pop();to.push(edit);return true;
  }
 };
}
