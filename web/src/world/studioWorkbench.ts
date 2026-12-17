import './studioWorkbench.css';
import {STUDIO_MAPS,type StudioMap} from './studioMaps.ts';

const icon=(path:string)=>`<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
const box=icon('<path d="M12 3 3.5 8v8l8.5 5 8.5-5V8L12 3Z"/><path d="m4 8 8 5 8-5m-8 5v8"/>');
const list=icon('<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>');
const mapIcon=icon('<path d="M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6-14v16"/>');
const sliders=icon('<path d="M4 7h16M4 12h16M4 17h16"/><circle cx="8" cy="7" r="2" fill="#262c36"/><circle cx="15" cy="12" r="2" fill="#262c36"/><circle cx="10" cy="17" r="2" fill="#262c36"/>');
const search=icon('<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 5 5"/>');

export function createStudioWorkbench(host:HTMLElement,viewTools?:HTMLElement,map:StudioMap='baru',allowIslandTerrain=false){
 const panel=document.createElement('section');
 const simple=map==='lama';
 panel.className='studio-workbench'+(simple?' sw-simple':'');
 panel.setAttribute('aria-label','Studio Lembah Asri');
 panel.innerHTML=`
  <header class="sw-toolbar">
   <div class="sw-brand"><span class="sw-mark">${box}</span><span><strong>Lembah Asri</strong><small>WORLD STUDIO</small></span></div>
   <div class="sw-view-controls">
    <button type="button" aria-controls="studio-outliner" data-dock-toggle="outliner" title="Tampilkan atau sembunyikan daftar objek">${list}<span>Objek</span></button>
    <details class="sw-view" data-view-menu><summary>${mapIcon}<span>Map</span></summary><div data-view-body></div></details>
    <button type="button" aria-controls="studio-inspector" data-dock-toggle="inspector" title="Tampilkan atau sembunyikan properti">${sliders}<span>Properti</span></button>
   </div>
   <div class="sw-release-actions">
    <span class="sw-draft-badge" data-draft-status></span>
    <div class="sw-save-actions" data-edit-actions>
    <button type="button" data-save>Simpan draf lokal</button>
    <button type="button" class="sw-primary" data-island-cloud hidden>Draf online</button>
    <button type="button" class="sw-primary" data-island-publish hidden>Publish Konsep Lama</button>
    <button type="button" class="sw-primary" data-publish disabled>Publish ke game</button>
    </div>
   </div>
  </header>
  <aside class="sw-dock sw-outliner" id="studio-outliner" aria-label="Daftar objek" data-dock="outliner">
   <header class="sw-dock-title"><strong>Outliner</strong><span data-object-count></span></header>
   <label class="sw-search">${search}<input type="search" autocomplete="off" aria-label="Cari objek" placeholder="Cari objek…"></label>
   <select class="sw-object-list" data-slot size="12" aria-label="Objek di scene"></select>
   <p class="sw-no-objects" data-no-objects hidden>Tidak ada objek yang cocok.</p>
   <div class="sw-outliner-footer" data-object-group></div>
  </aside>
  <aside class="sw-dock sw-inspector" id="studio-inspector" aria-label="Properti" data-dock="inspector">
   <header class="sw-dock-title"><strong>Properties</strong><span>INSPECTOR</span></header>
   <div class="sw-inspector-scroll">
    <div data-edit-inspector>
     <div class="sw-edittools" aria-label="Aksi edit objek">
      <button type="button" data-history-undo disabled title="Batalkan edit objek (Ctrl/Cmd+Z)">↶ <span>Undo</span></button>
      <button type="button" data-history-redo disabled title="Ulangi edit objek (Ctrl/Cmd+Shift+Z)">↷ <span>Redo</span></button>
     </div>
     <div class="sw-tabs" role="tablist" aria-label="Alat Studio">
      <button role="tab" type="button" id="studio-tab-object" aria-controls="studio-panel-object" data-property-tab="object">Objek</button>
      <button role="tab" type="button" id="studio-tab-terrain" aria-controls="studio-panel-terrain" data-property-tab="terrain">Terrain</button>
      <button role="tab" type="button" id="studio-tab-animation" aria-controls="studio-panel-animation" data-property-tab="animation">Animasi</button>
     </div>
     <div class="sw-inspector-content" data-property-panel="object" id="studio-panel-object" role="tabpanel" aria-labelledby="studio-tab-object">
      <div class="sw-selected">${box}<strong data-selected-name>Objek terpilih</strong></div>
      <form class="sw-rename" data-rename-form><label>Nama objek <input type="text" data-rename maxlength="80" autocomplete="off" spellcheck="false"></label><button type="submit" data-rename-submit>Ubah nama</button></form>
      <section class="sw-block" data-material-row hidden aria-label="Material">
       <h3>Material</h3>
       <label data-material-part-row hidden>Bagian model <select data-material-part aria-label="Bagian material GLB"></select></label>
       <p data-material-count hidden></p>
       <label>Finishing <select data-material aria-label="Material objek"><option value="">Asli dari model</option><option value="hand-painted">Hand-painted · warna lebih terjaga</option><option value="matte">Dof · pantulan minimal</option><option value="satin">Satin · kilap lembut</option><option value="glossy">Glossy · mengilap</option></select></label>
      </section>
      <section class="sw-block"><h3>Transform</h3>
       <div class="sw-gizmo-modes" aria-label="Alat viewport">
        <button type="button" data-gizmo-mode="translate" aria-pressed="true" title="Geser lewat panah XYZ">Geser XYZ</button>
        <button type="button" data-gizmo-mode="rotate" aria-pressed="false" title="Putar objek pada sumbu Y">Putar Y</button>
        <button type="button" data-gizmo-mode="off" aria-pressed="false" title="Sembunyikan gizmo">Gizmo off</button>
       </div><div class="sw-transforms" data-layout></div>
       <label class="sw-check"><input type="checkbox" data-drag checked> Seret objek di map</label>
       <label>Kunci drag <select data-axis><option value="xz">XZ · ikuti tanah</option><option value="x">X saja</option><option value="y">Y saja · tinggi</option><option value="z">Z saja</option></select></label>
       <div class="sw-grid"><button type="button" data-focus>Lihat objek</button><button type="button" data-place>Pilih titik di map</button><button type="button" data-duplicate title="Duplikat objek (Shift+D)">Duplikat objek</button><button class="sw-danger" type="button" data-delete title="Hapus objek (Delete)">Hapus objek</button></div>
      </section>
      <details class="sw-block" data-model-library><summary>Pustaka aset GLB</summary><p>GLB mandiri, maks. 8 MiB per file. FBX hanya untuk draf lokal.</p>
       <label>Ganti model terpilih <input data-file type="file" accept=".glb,.fbx"></label>
       <label>Tambah objek GLB baru <input data-prop-file type="file" accept=".glb"></label>
       <label>Pakai ulang aset <select data-reuse></select></label><button type="button" data-reuse-add>Tambah ke map</button><p data-model-info></p>
      </details>
      <section class="sw-block"><h3>Tampilan dan fisika</h3>
       <div data-cat-texture-row hidden>
        <label>Tekstur kucing <input data-cat-texture type="file" accept="image/png,image/jpeg,.png,.jpg,.jpeg"></label>
        <p>PNG/JPG, maks. 4 MiB dan 2048 × 2048. Pakai susunan UV tekstur kucing yang sama.</p>
        <button type="button" data-cat-restore-texture>Kembalikan tekstur asli</button>
       </div>
       <label class="sw-check"><input type="checkbox" data-boxes> Lihat area tabrak</label>
       <button type="button" data-reset>Reset ke bawaan</button>
      </section>
     </div>
     <div class="sw-inspector-content" data-property-panel="terrain" id="studio-panel-terrain" role="tabpanel" aria-labelledby="studio-tab-terrain" hidden>
      <div class="sw-caption">Kuas untuk permukaan dan kontur map.</div><details class="sw-block" data-terrain-paint></details><details class="sw-block" data-terrain-contour></details>
     </div>
     <div class="sw-inspector-content" data-property-panel="animation" id="studio-panel-animation" role="tabpanel" aria-labelledby="studio-tab-animation" hidden>
      <section class="sw-block"><h3>Objek terpilih</h3><label>Animasi model <select data-clip></select></label></section>
      <details class="sw-block" data-player open><summary>Animasi pemain</summary>
       <fieldset data-player-controls disabled><label>Gerakan <select data-player-slot></select></label>
       <p>Gunakan klip dari rig karakter yang sama. Model, tekstur, dan fisika pemain tidak diganti.</p>
       <label>File klip (.fbx, .glb, .json)<input data-player-file type="file" accept=".fbx,.glb,.json"></label>
       <label data-player-choice-row hidden>Klip dalam file <select data-player-choice></select></label>
       <p data-player-current></p><button type="button" data-player-test>Coba animasi</button> <button type="button" data-player-reset>Pakai bawaan</button>
       <p aria-live="polite" data-player-status>Menunggu karakter dimuat…</p></fieldset>
      </details>
     </div>
    </div>
    <details class="sw-block sw-review"><summary>Sebelum Publish</summary><p>Bandingkan draf dan versi live dari kamera yang sama.</p>
     <div class="sw-grid"><button type="button" data-compare-live>Lihat versi live</button><button type="button" data-compare-walk>Uji jalan draf</button></div>
     <p role="status" data-compare-status></p><ul data-compare-diff hidden></ul>
     <a data-publish-history target="_blank" rel="noopener noreferrer">Versi &amp; rollback</a>
     <button type="button" class="sw-danger" data-discard-draft disabled>Hapus draf lokal &amp; kembali ke live</button>
    </details>
   </div>
  </aside>
  <input type="file" accept=".glb" data-quick-file hidden>
  <input type="file" accept=".glb" data-quick-replace-file hidden>
  <div class="sw-quick-menu" data-quick-menu role="group" aria-label="Aksi GLB" hidden>
   <button type="button" data-quick-add>Tambah GLB</button>
   <button type="button" data-quick-replace>Ganti GLB terpilih</button>
   <button type="button" data-quick-duplicate>Duplikat objek <kbd>Shift+D</kbd></button>
   <button type="button" data-quick-delete class="sw-danger">Hapus objek <kbd>Delete</kbd></button>
  </div>
  <div class="sw-live" aria-live="polite" hidden>VERSI LIVE · HANYA LIHAT</div>
  <footer class="sw-status"><span class="sw-mode"><i></i> <span data-workbench-mode>Mode edit</span></span>
   <span class="sw-view-hint">Seret tanah untuk orbit · Gulir untuk zoom</span><p role="status" data-note></p>
  </footer>`;
 const q=<T extends HTMLElement>(s:string)=>panel.querySelector<T>(s)!;
 const editor=q('[data-edit-inspector]'),releaseActions=q('[data-edit-actions]'),outliner=q('[data-dock=outliner]'),inspector=q('[data-dock=inspector]');
 const filter=q<HTMLInputElement>('input[type=search]'),slots=q<HTMLSelectElement>('[data-slot]');
 const compact=window.matchMedia('(max-width: 850px)');
 const shortTouch=window.matchMedia('(max-width: 1024px) and (max-height: 560px)');
 type LayoutPreference='auto'|'mobile'|'desktop';
 const layoutKey='lembah-asri-studio-layout';
 const parseLayout=(value:string|null):LayoutPreference=>value==='mobile'||value==='desktop'?value:'auto';
 let layout:LayoutPreference='auto';
 if(simple){try{layout=parseLayout(localStorage.getItem(layoutKey));}catch{}}
 const useMobile=()=>simple?(layout==='mobile'||layout==='auto'&&(compact.matches||shortTouch.matches)):compact.matches;
 function applyLayout(){if(simple)panel.dataset.layout=useMobile()?'mobile':'desktop';}
 applyLayout();
 const dockButtons=Array.from(panel.querySelectorAll<HTMLButtonElement>('[data-dock-toggle]'));
 function setDock(key:string,visible:boolean){
  (key==='outliner'?outliner:inspector).hidden=!visible;
  dockButtons.find(b=>b.dataset.dockToggle===key)?.setAttribute('aria-expanded',String(visible));
 }
 function setDefaultDocks(){setDock('outliner',!simple&&!compact.matches);setDock('inspector',!useMobile());}
 setDefaultDocks();
 const adapt=()=>{if(simple)applyLayout();else setDefaultDocks();};
 compact.addEventListener('change',adapt);
 if(simple)shortTouch.addEventListener('change',adapt);
 for(const button of dockButtons)button.onclick=()=>{
  const key=button.dataset.dockToggle!,visible=button.getAttribute('aria-expanded')!=='true';
  if((simple||compact.matches)&&visible)setDock(key==='outliner'?'inspector':'outliner',false);
  setDock(key,visible);
 };
 const menu=q<HTMLDetailsElement>('[data-view-menu]'),viewBody=q('[data-view-body]');
 const maps=document.createElement('div');maps.className='sw-map-options';maps.setAttribute('role','group');maps.setAttribute('aria-label','Pilih map yang diedit');
 for(const entry of STUDIO_MAPS){
  const item=document.createElement(entry.id===map?'span':'a');
  item.textContent=entry.label;item.dataset.studioMapChoice=entry.id;
  if(item instanceof HTMLAnchorElement)item.href=entry.href;
  else item.setAttribute('aria-current','page');
  maps.append(item);
 }
 viewBody.append(maps);
 if(viewTools){
  const label=document.createElement('p');label.className='sw-map-caption';label.textContent='Sudut kamera & uji jalan';
  viewBody.append(label,viewTools);viewTools.classList.add('sw-view-items');
  menu.addEventListener('click',event=>{if(event.target instanceof Element&&event.target.closest('[data-camera-preset]'))menu.open=false;});
 }
 if(simple){
  q('.sw-brand small').textContent='KONSEP LAMA';
  for(const selector of ['[data-publish]','.sw-review','[data-publish-history]','[data-property-tab="animation"]'])q(selector).hidden=true;
  if(!allowIslandTerrain)q('[data-property-tab="terrain"]').hidden=true;
  q('[data-island-cloud]').hidden=false;
  q('[data-island-publish]').hidden=false;
  const reset=q('[data-discard-draft]');reset.textContent='Reset draf lokal Konsep Lama';
  const localNote=document.createElement('p');localNote.className='sw-map-caption';localNote.textContent='Draf lokal disimpan di browser ini. Buka Draf online untuk menyimpan privat di perangkat lain.';
  const view=q('[data-view-menu] summary span');
  view.textContent='Map';view.parentElement!.setAttribute('aria-label','Pilih Map');
  const layoutLabel=document.createElement('label');
  layoutLabel.className='sw-layout-picker';layoutLabel.textContent='Tampilan Studio';
  const layoutSelect=document.createElement('select');layoutSelect.setAttribute('aria-label','Tampilan Studio');
  for(const [value,label] of [['auto','Otomatis'],['mobile','HP'],['desktop','Desktop']]){
   const option=document.createElement('option');option.value=value;option.textContent=label;layoutSelect.append(option);
  }
  layoutSelect.value=layout;layoutSelect.onchange=()=>{
   layout=parseLayout(layoutSelect.value);
   try{localStorage.setItem(layoutKey,layout);}catch{}
   applyLayout();
  };
  layoutLabel.append(layoutSelect);maps.after(layoutLabel);
  const controls=q('.sw-view-controls'),actions=q('[data-edit-actions]'),save=q('[data-save]');
  const inspectorHeader=q('.sw-inspector .sw-dock-title');
  inspectorHeader.querySelector('strong')!.textContent='Edit';
  inspectorHeader.querySelector('span')!.setAttribute('data-edit-context','');
  inspectorHeader.querySelector('span')!.textContent='Objek';
  inspector.setAttribute('aria-label','Edit');
  q('.sw-tabs').hidden=true;
  const outlinerToggle=q('[data-dock-toggle=outliner]');
  outlinerToggle.innerHTML=list;
  outlinerToggle.setAttribute('aria-label','Cari objek');
  const inspectorToggle=q('[data-dock-toggle=inspector]');
  inspectorToggle.innerHTML='Edit';inspectorToggle.setAttribute('aria-label','Tampilkan panel Edit');
  const close=document.createElement('button');close.type='button';close.textContent='×';close.setAttribute('aria-label','Tutup panel Edit');
  close.onclick=()=>{setDock('inspector',false);panel.dispatchEvent(new Event('studio-close-edit'));};
  const extra=document.createElement('div');extra.className='sw-edit-head-actions';extra.append(outlinerToggle,close);inspectorHeader.append(extra);
  const outlinerClose=close.cloneNode(true) as HTMLButtonElement;outlinerClose.setAttribute('aria-label','Tutup daftar objek');
  outlinerClose.onclick=()=>{setDock('outliner',false);setDock('inspector',true);};q('.sw-outliner .sw-dock-title').append(outlinerClose);
  const add=document.createElement('button');add.type='button';add.dataset.toolbarAdd='';add.textContent='+';add.setAttribute('aria-label','Tambah GLB');add.title='Tambah GLB';
  const editTools=q('.sw-edittools');editTools.setAttribute('aria-label','Riwayat edit');
  const walk=q<HTMLButtonElement>('[data-compare-walk]');walk.textContent='Tes Main';
  controls.append(add,editTools,walk,inspectorToggle);
  const originalWalk=viewTools?.querySelector<HTMLButtonElement>('[data-camera-preset=walk]');
  if(originalWalk){
   originalWalk.hidden=true;
   const syncWalk=()=>{walk.disabled=originalWalk.disabled;};
   new MutationObserver(syncWalk).observe(originalWalk,{attributes:true,attributeFilter:['disabled']});
   syncWalk();
  }
  save.textContent='Simpan';save.setAttribute('aria-label','Simpan draf lokal');
  const more=document.createElement('details');more.className='sw-save-menu';more.dataset.saveMenu='';
  more.innerHTML='<summary aria-label="Opsi simpan dan publish" title="Opsi simpan dan publish">▾</summary><div class="sw-save-menu-body"></div>';
  const body=more.querySelector('div')!;
  body.append(q('[data-island-cloud]'),q('[data-island-publish]'),localNote,reset);
  const limit=document.createElement('p');limit.textContent='Palet tekstur dan cat tepian masih lokal. Keduanya belum bisa dipublish.';body.append(limit);
  more.addEventListener('click',e=>{if(e.target instanceof Element&&e.target.closest('button'))more.open=false;});
  actions.append(more);
  panel.addEventListener('keydown',e=>{if(e.key==='Escape'&&more.open)more.open=false;});
  panel.addEventListener('pointerdown',e=>{if(e.target instanceof Node&&!more.contains(e.target))more.open=false;});
  // Keep model editing in the same inspector; rarely used controls stay folded.
  const advanced=document.createElement('details');advanced.className='sw-block sw-extra-object';
  advanced.innerHTML='<summary>Setelan tambahan</summary>';
  const transforms=q('[data-layout]').parentElement!;
  for(const el of Array.from(transforms.children)){
   if(el instanceof HTMLElement&&el.matches('label,.sw-grid'))advanced.append(el);
  }
  const diagnostics=q('[data-boxes]').closest('section')!;
  if(diagnostics instanceof HTMLElement)advanced.append(diagnostics);
  q('[data-property-panel=object]').append(advanced);
  if(allowIslandTerrain){q<HTMLDetailsElement>('[data-terrain-paint]').open=true;
   q('[data-property-panel=terrain] .sw-caption').textContent='Aktifkan kuas untuk mulai. Matikan kuas untuk memilih objek lagi.';}

 }

 const tabs=Array.from(panel.querySelectorAll<HTMLButtonElement>('[data-property-tab]:not([hidden])'));
 if(simple)for(const tab of tabs)q(`[data-property-panel="${tab.dataset.propertyTab}"]`).removeAttribute('aria-labelledby');
 function selectTab(tab:HTMLButtonElement){
  for(const t of tabs){const active=t===tab;t.setAttribute('aria-selected',String(active));t.tabIndex=active?0:-1;
   q(`[data-property-panel="${t.dataset.propertyTab}"]`).hidden=!active;}
  if(simple){
   const kind=tab.dataset.propertyTab!;
   panel.dataset.editContext=kind;
   q('[data-edit-context]').textContent=kind==='terrain'?'Terrain':'Objek';
  }
  panel.dispatchEvent(new CustomEvent('studio-property-tab',{detail:tab.dataset.propertyTab}));
 }
 for(const [i,tab] of tabs.entries()){
  tab.onclick=()=>selectTab(tab);
  tab.onkeydown=e=>{
   const index=e.key==='ArrowRight'?(i+1)%tabs.length:e.key==='ArrowLeft'?(i+tabs.length-1)%tabs.length:e.key==='Home'?0:e.key==='End'?tabs.length-1:-1;
   if(index!==-1){e.preventDefault();selectTab(tabs[index]);tabs[index].focus();}
  };
 }
 selectTab(tabs[0]);

 function filterList(){
  const word=filter.value.trim().toLocaleLowerCase('id-ID');
  let matches=0;
  for(const group of Array.from(slots.querySelectorAll('optgroup'))){
   let visible=0;
   for(const option of Array.from(group.querySelectorAll('option'))){
    const match=option.text.toLocaleLowerCase('id-ID').includes(word)||group.label.toLocaleLowerCase('id-ID').includes(word);
    if(match)matches++;
    option.hidden=!(match||option.selected);
    if(!option.hidden)visible++;
   }
   group.hidden=visible===0;
  }
  q('[data-object-count]').textContent=`${matches} objek`;
  q('[data-no-objects]').hidden=matches!==0||!word;
 }
 filter.oninput=filterList;
 filter.onkeydown=e=>{if(e.key==='Escape'&&filter.value){e.stopPropagation();filter.value='';filterList();}};
 host.append(panel);host.dataset.studioWorkbench='true';
 return {
  panel,
  openObjectProperties(){setDock('inspector',true);if(simple||compact.matches)setDock('outliner',false);if(panel.dataset.editContext!=='object'||!simple)selectTab(tabs[0]);},
  openTerrainProperties(){const tab=tabs.find(t=>t.dataset.propertyTab==='terrain');if(!tab)return;setDock('inspector',true);if(simple||compact.matches)setDock('outliner',false);if(panel.dataset.editContext!=='terrain'||!simple)selectTab(tab);},
  setTool(label:string){q('[data-workbench-mode]').textContent=label;},
  showSelection(name:string,group:string){q('[data-selected-name]').textContent=name;q('[data-object-group]').textContent=group;filterList();},
  setReviewOnly(active:boolean){
   editor.hidden=active;releaseActions.hidden=active;outliner.inert=active;q('.sw-live').hidden=!active;
   q('[data-workbench-mode]').textContent=active?'Bandingkan versi':'Mode edit';
   if(active)setDock('inspector',true);
  }
 };
}
