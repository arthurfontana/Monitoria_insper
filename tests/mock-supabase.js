// Supabase falso para testes locais: "banco" no localStorage + Realtime via BroadcastChannel.
// Usado só por tests/e2e.cjs (o site real carrega o supabase-js do CDN).
(function(){
 const DBK='__mockdb', bc=new BroadcastChannel('__mockrt');
 const load=()=>JSON.parse(localStorage.getItem(DBK)||'[]'), save=r=>localStorage.setItem(DBK,JSON.stringify(r));
 const listeners=[]; bc.onmessage=e=>listeners.forEach(f=>f(e.data));
 let clock=Date.now();
 function q(){
  const f=[];let up=null;
  const api={
   select(){return api}, eq(c,v){f.push(r=>r[c]===v);return api}, in(c,vs){f.push(r=>vs.includes(r[c]));return api},
   upsert(rows){up=rows;return api},
   then(res,rej){setTimeout(()=>{
    if(window.__mockFail){res({data:null,error:{message:'offline'}});return;}
    let all=load();
    if(up){const out=up.map(r=>{const row={...r,updated_at:new Date(Math.max(Date.now(),++clock)).toISOString()};
      const i=all.findIndex(x=>x.empresa===r.empresa&&x.turma===r.turma&&x.campo===r.campo);
      if(i>=0)all[i]=row;else all.push(row);return row;});
      save(all);out.forEach(row=>{bc.postMessage({eventType:'UPDATE',new:row});});res({data:out,error:null});return;}
    res({data:all.filter(r=>f.every(fn=>fn(r))),error:null});},15);}
  };return api;}
 window.supabase={createClient(){return{
  from(){return q()},
  channel(){const ch={_h:[],_p:{}, on(type,o,cb){ch._h.push({type,o,cb});return ch},
   subscribe(cb){listeners.push(m=>ch._h.filter(h=>h.type==='postgres_changes').forEach(h=>h.cb(m)));setTimeout(()=>cb('SUBSCRIBED'),5);return ch},
   presenceState(){return {me:[{}]}}, track(){}};return ch;}
 }}};
})();
