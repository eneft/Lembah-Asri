import {JUMP_GRAVITY,JUMP_UPWARD_SPEED} from './characterAnimation.ts';
/** Exact ballistic displacement within each bounded physics sweep. */
export function jumpSweep(vy:number,dt:number){
 return {dy:vy*dt-.5*JUMP_GRAVITY*dt*dt,vy:vy-JUMP_GRAVITY*dt};
}
export const MASTERPLAN_JUMP_SPEED=JUMP_UPWARD_SPEED;
export function jumpSubsteps(seconds:number){
 const duration=Math.max(0,Math.min(.25,seconds));
 const count=Math.max(1,Math.ceil(duration*60));
 return {count,dt:duration/count};
}
