export const ISLAND_MUSIC_REVISION='konsep-lama-music-v1';
const MUSIC_URL='./audio/pagi-di-lembah-v1.mp3';
const PREFERENCE='lembah-asri-konsep-lama-music';
export function mountIslandMusic(nav:HTMLElement){
 const button=document.createElement('button');
 button.type='button';button.dataset.islandMusic=ISLAND_MUSIC_REVISION;nav.append(button);
 let permitted=true;
 try{permitted=localStorage.getItem(PREFERENCE)!=='off';}catch{/* No persistent preference in private mode. */}
 let active=false,pending=false,request=0,audio:HTMLAudioElement|undefined;
 const update=()=>{button.textContent=active?'Musik: nyala':'Musik: mati';button.setAttribute('aria-pressed',String(active));};
 update();
 const play=async()=>{
  if(active||pending)return;
  const generation=++request;pending=true;
  if(!audio){audio=new Audio(MUSIC_URL);audio.loop=true;audio.preload='none';audio.volume=.28;}
  try{await audio.play();if(request===generation)active=true;}
  catch{/* The browser can block audio until a genuine gesture. */}
  finally{if(request===generation){pending=false;update();}}
 };
 const pause=()=>{request++;audio?.pause();active=false;pending=false;update();};
 button.addEventListener('click',()=>{
  permitted=!(active||pending);
  try{localStorage.setItem(PREFERENCE,permitted?'on':'off');}catch{/* Runtime toggle still works. */}
  if(permitted)void play();else pause();
 });
 window.addEventListener('pagehide',pause,{once:true});
 return {startOnExplore(){if(permitted)void play();}};
}
