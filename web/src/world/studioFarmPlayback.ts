import * as THREE from 'three';
import type {FarmAction} from './farmPlots.ts';

export function createStudioFarmPlayback(mixer:THREE.AnimationMixer){
 let state:{slot:FarmAction;action:THREE.AnimationAction;elapsed:number;duration:number;effect?:()=>void;recovering:boolean}|undefined;
 return {
  get slot(){return state?.slot;},
  get clip(){return state?.action.getClip();},
  get elapsed(){return state?.elapsed??0;},
  start(slot:FarmAction,clip:THREE.AnimationClip,from?:THREE.AnimationAction,effect?:()=>void){
   if(state)return false;
   const action=mixer.clipAction(clip);action.reset().setLoop(THREE.LoopOnce,1);
   action.clampWhenFinished=true;action.setEffectiveWeight(1).setEffectiveTimeScale(1).play();
   const fade=Math.min(.14,clip.duration*.25);
   if(from)from.crossFadeTo(action,fade,false);
   state={slot,action,elapsed:0,duration:clip.duration,effect,recovering:false};return true;
  },
  advance(seconds:number,recover:(clip:THREE.AnimationAction,duration:number)=>void){
   if(!state)return;
   state.elapsed+=Math.max(0,seconds);
   if(state.elapsed>=state.duration*.55&&state.effect){const apply=state.effect;state.effect=undefined;apply();}
   const fade=Math.min(.20,state.duration*.3);
   if(!state.recovering&&state.elapsed>=state.duration-fade){state.recovering=true;recover(state.action,fade);}
   if(state.elapsed>=state.duration+fade){state.action.stop();state=undefined;}
  },
  cancel(){if(state){state.action.stop();state=undefined;}},
 };
}
