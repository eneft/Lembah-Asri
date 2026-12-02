import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './ui/App';
import './ui/styles.css';
import {resolveWorldRoute,previousWorldURL} from './world/worldRoute.ts';

const root=document.getElementById('root')!;
const route=resolveWorldRoute(location.search);
if(route==='previous'){
 ReactDOM.createRoot(root).render(<React.StrictMode><App /></React.StrictMode>);
}else{
 import('./world/masterplanPreview.ts').then(({mountMasterplan})=>mountMasterplan(root,route==='masterplan-play')).catch(error=>{
  console.error(error);root.replaceChildren();
  const message=document.createElement('p');message.textContent='Dunia masterplan gagal dimuat.';
  const fallback=document.createElement('a');fallback.href=previousWorldURL(location.search);fallback.textContent='Buka game sebelumnya';
  root.append(message,fallback);
 });
}
