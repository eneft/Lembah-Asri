/// <reference types="vite/client" />
import * as THREE from 'three';
import {FBXLoader} from 'three/examples/jsm/loaders/FBXLoader.js';
import {isolateActorScene} from './actorSceneIsolation.ts';

const assets=import.meta.glob('./characterSet/*.{fbx,jpg,json}',{eager:true,query:'?url',import:'default'}) as Record<string,string>;
const url=(name:string)=>assets['./characterSet/'+name];
export const hasNewCharacterSet=['Idle.fbx','Hoeing.fbx','albedo.jpg','IdleCycle.json','Walking.json','Running.json','Jump.json'].every(name=>!!url(name));
export function characterClipURL(file:string){return hasNewCharacterSet?url(file):'./models/character/clips/'+file;}
export async function loadCharacterModel(){
 const base='./models/character/';
 const [model,atlas]=await Promise.all([new FBXLoader().loadAsync(hasNewCharacterSet?url('Idle.fbx'):base+'Idle.fbx'),new THREE.TextureLoader().loadAsync(hasNewCharacterSet?url('albedo.jpg'):base+'shaded.png')]);
 isolateActorScene(model);
 if(hasNewCharacterSet){
  atlas.userData.characterArmAtlas=true;
  const raw=await new THREE.FileLoader().loadAsync(url('IdleCycle.json'));
  model.animations[0]=THREE.AnimationClip.parse(JSON.parse(String(raw)));
 }
 return {model,atlas};
}
export const newHoeURL=()=>hasNewCharacterSet?url('Hoeing.fbx'):undefined;
export const newCharacterPaintURL=()=>hasNewCharacterSet?url('albedo.jpg'):undefined;

/** New watering animation, when the verified update archive is installed. */
export async function loadWateringClip(){
 const path=hasNewCharacterSet?url('Watering.json'):undefined;if(!path)return undefined;
 const data=await new THREE.FileLoader().loadAsync(path);const clip=THREE.AnimationClip.parse(JSON.parse(String(data)));
 if(!clip.validate()||Math.abs(clip.duration-5.6)>.05)throw Error('Invalid bundled Watering clip');
 return clip;
}
