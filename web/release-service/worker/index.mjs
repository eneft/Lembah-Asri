const GAME='https://eneft.github.io';
const noStore={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const json=(data,status=200,extra={})=>Response.json(data,{status,headers:{...noStore,...extra}});
const publicRead={'Access-Control-Allow-Origin':GAME};
const csp="default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";
const page=(content,status=200)=>new Response('<!doctype html><html lang="id"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Rilis Lembah Asri</title><style>body{font:17px system-ui;background:#fff8e8;color:#332416;max-width:38rem;margin:3rem auto;padding:0 1rem}button,a{margin:.5rem 0}button{background:#335c3c;color:white;font-size:1rem;padding:.65rem 1rem;border:0;border-radius:.4rem}button:disabled{opacity:.5}</style><h1>Rilis Lembah Asri</h1>'+content+'</html>',{status,headers:{...noStore,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':csp,'Referrer-Policy':'no-referrer'}});
const bridge=`
const get=id=>document.getElementById(id);
const GAME='https://eneft.github.io';
let data,base;
const status=get('status'),publish=get('publish'),rollback=get('rollback');
async function refresh(){
 const res=await fetch('/api/live',{cache:'no-store'});
 const current=await res.json();rollback.disabled=!current.rollback;
 get('current').textContent=current.version==='base'?'Bawaan game':current.changedAt;
 return current.version;
}
let active;
refresh().then(v=>active=v).catch(()=>{status.textContent='Gagal membaca versi aktif.'});
addEventListener('message',event=>{
 if(event.origin!==GAME||event.source!==opener||event.data?.type!=='la-draft')return;
 data=event.data.data;base=event.data.version;
 get('summary').textContent=Object.keys(data.objects).length+' perubahan objek · '+Object.keys(data.clips).length+' klip animasi'+(data.terrain===undefined?'':data.terrain===null?' · cat terrain bawaan':' · cat terrain')+(data.contour===undefined?'':data.contour===null?' · kontur bawaan':' · kontur tanah')+'.';
 publish.disabled=false;status.textContent='Belum ada perubahan yang dikirim ke game.';
});
if(opener)opener.postMessage({type:'la-ready'},GAME);
async function submit(path,body){
 publish.disabled=rollback.disabled=true;
 try{
  const res=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const out=await res.json();if(!res.ok)throw Error(out.error||'Gagal menyimpan rilis.');
  publish.disabled=true;
  status.textContent='Rilis aktif. Buka ulang game utama untuk melihat hasilnya.';
  opener?.postMessage({type:'la-published',version:out.version},GAME);active=await refresh();
 }catch(e){status.textContent=e.message;publish.disabled=!data;await refresh().catch(()=>{});}
}
publish.onclick=()=>{if(data&&confirm('Terbitkan perubahan ini ke game publik?'))void submit('/api/publish',{base,data});};
rollback.onclick=()=>{if(active&&confirm('Balik ke versi sebelumnya untuk semua pemain?'))void submit('/api/rollback',{base:active});};
`;
async function boundedJSON(req){
 const reader=req.body?.getReader();if(!reader)throw Error('Draf kosong.');
 const chunks=[];let size=0;
 while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;
  if(size>PUBLISH_LIMIT+2048){await reader.cancel();throw Error('Draf terlalu besar.');}chunks.push(value);}
 const bytes=new Uint8Array(size);let at=0;for(const part of chunks){bytes.set(part,at);at+=part.length;}
 return JSON.parse(new TextDecoder().decode(bytes));
}
export default {async fetch(req,env){
 const url=new URL(req.url),path=url.pathname;
 const owner=!!env.PUBLISH_OWNER_EMAIL&&!!req.headers.get('oai-authenticated-user-id')&&req.headers.get('oai-authenticated-user-email')?.toLowerCase()===env.PUBLISH_OWNER_EMAIL.toLowerCase();
 if(path==='/api/live'&&req.method==='GET'){
  try{
   const row=await env.DB.prepare('SELECT version,current_json,changed_at,previous_json IS NOT NULL AS rollback FROM studio_release WHERE id=1').first();
   if(!row)return json({version:'base',data:emptyRelease()},200,publicRead);
   return json({version:row.version,changedAt:row.changed_at,rollback:!!row.rollback,data:JSON.parse(row.current_json)},200,publicRead);
  }catch{return json({error:'Data rilis belum tersedia.'},503,publicRead);}
 }
 if((path==='/'||path==='/studio-release')&&req.method==='GET'){
  if(!req.headers.get('oai-authenticated-user-id'))return page('<p>Masuk dengan ChatGPT. Setelah itu kembali ke Studio dan klik Publish lagi.</p><a href="/signin-with-chatgpt?return_to=%2Fstudio-release">Masuk dengan ChatGPT</a>');
  if(!owner)return page('<p>Akun ini tidak punya akses menerbitkan rilis.</p>',403);
  return page('<p>Versi aktif: <span id="current">Memuat…</span></p><p id="summary">Buka menu Publish di Studio untuk mengirim draf.</p><p id="status" role="status"></p><button id="publish" disabled>Terbitkan ke game publik</button> <button id="rollback" disabled>Balik ke versi sebelumnya</button><p><a href="https://eneft.github.io/Lembah-Asri/">Buka game utama</a></p><script src="/bridge.js" defer></script>');
 }
 if(path==='/bridge.js'&&owner&&req.method==='GET')return new Response(bridge,{headers:{...noStore,'Content-Type':'text/javascript; charset=utf-8'}});
 if((path==='/api/publish'||path==='/api/rollback')&&req.method==='POST'){
  if(!owner||req.headers.get('origin')!==url.origin||!/^application\/json(?:;|$)/i.test(req.headers.get('content-type')??''))return json({error:'Hanya pemilik yang bisa menerbitkan.'},403);
  let body,data;
  try{body=await boundedJSON(req);if(typeof body.base!=='string'||body.base.length>64)throw Error('Versi dasar tidak valid.');
   if(path==='/api/publish')data=validateGameRelease(body.data);
  }catch(e){return json({error:e.message||'Draf tidak valid.'},400);}
  const version=crypto.randomUUID(),now=new Date().toISOString();
  try{
   if(data&&(data.terrain===undefined||data.contour===undefined)){
    // Older editors leave the field out. Only an explicit null clears public paint.
    const current=await env.DB.prepare('SELECT current_json FROM studio_release WHERE id=1 AND version=?').bind(body.base).first();
    if(current){
     const previous=JSON.parse(current.current_json);
     for(const key of ['terrain','contour'])if(data[key]===undefined&&previous[key]!==undefined)data[key]=previous[key];
     try{data=validateGameRelease(data);}catch(e){return json({error:e.message},400);}
    }
   }
   const result=path==='/api/publish'
    ?await env.DB.prepare('UPDATE studio_release SET previous_json=current_json,current_json=?,version=?,changed_at=? WHERE id=1 AND version=?').bind(JSON.stringify(data),version,now,body.base).run()
    :await env.DB.prepare('UPDATE studio_release SET current_json=previous_json,previous_json=current_json,version=?,changed_at=? WHERE id=1 AND version=? AND previous_json IS NOT NULL').bind(version,now,body.base).run();
   if(result.meta.changes!==1)return json({error:'Versi publik berubah atau belum ada versi sebelumnya. Muat ulang Studio.'},409);
   return json({version},201);
  }catch{return json({error:'Rilis gagal disimpan. Versi aktif tidak berubah.'},503);}
 }
 return json({error:'Tidak ditemukan.'},404);
}};
