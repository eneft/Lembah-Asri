import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './ui/App';
import './ui/styles.css';

const root=document.getElementById('root')!;
const masterplanMode=new URLSearchParams(location.search).get('masterplan');
if(masterplanMode==='1'||masterplanMode==='play'){
  import('./world/masterplanPreview.ts').then(({mountMasterplan})=>mountMasterplan(root,masterplanMode==='play')).catch(error=>{
    console.error(error);root.textContent='Masterplan gagal dimuat. Kembali ke game tanpa parameter masterplan.';
  });
}else ReactDOM.createRoot(root).render(
  <React.StrictMode><App /></React.StrictMode>
);