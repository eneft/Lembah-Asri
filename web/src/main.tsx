import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './ui/App';
import './ui/styles.css';
import {resolveWorldRoute,previousWorldURL} from './world/worldRoute.ts';

const root=document.getElementById('root')!;
const route=resolveWorldRoute(location.search);
const query=new URLSearchParams(location.search);
if(route==='duplicate'&&query.get('map')==='konsep-lama'&&query.get('layout')==='lima-area'&&!query.has('studio')){
 import('./world/konsepLimaArea.ts').then(({mountKonsepLimaArea})=>mountKonsepLimaArea(root)).catch(error=>{
  console.error(error);const a=document.createElement('a');a.href='?scene=duplicate&map=konsep-lama';a.textContent='Pratinjau gagal dimuat. Buka Konsep Lama.';root.replaceChildren(a);
 });
}else if(route==='duplicate'){
 import('./world/duplicateScene.ts').then(({mountDuplicateScene})=>mountDuplicateScene(root)).catch(error=>{
  console.error(error);const a=document.createElement('a');a.href='?masterplan=1';a.textContent='Kembali ke map utama';root.replaceChildren(a);
 });
}else if(route==='previous'){
 ReactDOM.createRoot(root).render(<React.StrictMode><App /></React.StrictMode>);
}else{
 import('./world/masterplanPreview.ts').then(({mountMasterplan})=>mountMasterplan(root,route==='masterplan-play')).catch(error=>{
  console.error(error);root.replaceChildren();
  const message=document.createElement('p');message.textContent='Dunia masterplan gagal dimuat.';
  const fallback=document.createElement('a');fallback.href=previousWorldURL(location.search);fallback.textContent='Buka game sebelumnya';
  root.append(message,fallback);
 });
}
