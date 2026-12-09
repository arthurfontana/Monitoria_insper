// Teste ponta a ponta com Supabase simulado: node tests/e2e.cjs [pasta-de-screenshots]
const { chromium } = require('playwright');
const http=require('http'),fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..','public'), OUT=process.argv[2]||path.join(__dirname,'out');
fs.mkdirSync(OUT,{recursive:true});
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'};
const srv=http.createServer((req,res)=>{let p=decodeURIComponent(req.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';
 const f=path.join(ROOT,p);if(!f.startsWith(ROOT)||!fs.existsSync(f)){res.writeHead(404);return res.end();}
 res.writeHead(200,{'content-type':MIME[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res);}).listen(0);
const BASE=`http://127.0.0.1:${srv.address().port}`;
let fails=0; const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
(async()=>{
 const b=await chromium.launch();
 const ctx=await b.newContext({viewport:{width:1366,height:900}});
 await ctx.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.fulfill({status:200,body:''}));
 await ctx.route(/cdn\.jsdelivr\.net/,r=>r.fulfill({status:200,contentType:'text/javascript',body:fs.readFileSync(path.join(__dirname,'mock-supabase.js'),'utf8')}));
 await ctx.route(/\/config\.js$/,r=>r.fulfill({status:200,contentType:'text/javascript',body:'window.MONITORIA_CONFIG={supabaseUrl:"https://mock.supabase.co",supabaseAnonKey:"anon"};'}));
 const errs=[];
 const open=async(url)=>{const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>{p.__dialog=d.message();d.accept(p.__answer||'');});await p.goto(BASE+url);await p.waitForTimeout(300);return p;};

 // página de entrada
 const home=await open('/');
 ok(await home.locator('.card').count()===7,'entrada lista 7 empresas');
 await home.screenshot({path:path.join(OUT,'entrada.png'),fullPage:true});

 // dois alunos na mesma empresa
 const ana=await open('/empresas/totvs.html'), bia=await open('/empresas/totvs.html');
 ok((await ana.title()).startsWith('TOTVS'),'título da empresa');
 ok(await ana.locator('#syncState b').innerText()==='Sincronizado','estado Sincronizado');
 const nGroups=await ana.locator('[data-save-group]').count();
 ok(nGroups>=10,`blocos com Salvar: ${nGroups}`);
 ok(await ana.locator('#m1 .notes .qlist li').count()>1,'pergunta do M1 quebrada em lista');
 await ana.fill('#autor','Ana'); await ana.locator('#autor').dispatchEvent('change');
 await bia.fill('#autor','Bia'); await bia.locator('#autor').dispatchEvent('change');

 // Ana digita: não salva ainda → Bia não vê
 await ana.fill('#f_m1','Receita recorrente cresceu 15%.');
 ok(await ana.locator('[data-save="m1"]').evaluate(b=>b.classList.contains('dirty')),'botão Salvar destacado com alteração pendente');
 await bia.waitForTimeout(200);
 ok(await bia.inputValue('#f_m1')==='','sem salvar, colega não recebe');
 // Ana salva → Bia recebe em tempo real
 await ana.click('[data-save="m1"]'); await ana.waitForTimeout(300);
 ok(/Salvo ✓ por Ana/.test(await ana.locator('#st_m1').innerText()),'status "Salvo por Ana"');
 ok(await bia.inputValue('#f_m1')==='Receita recorrente cresceu 15%.','colega recebeu em tempo real');
 ok(/Salvo ✓ por Ana/.test(await bia.locator('#st_m1').innerText()),'colega vê quem salvou');

 // conflito: Bia edita sem salvar, Ana salva outra versão → Bia não perde texto e recebe aviso
 await bia.fill('#f_m1','Versão da Bia');
 await ana.fill('#f_m1','Versão nova da Ana'); await ana.click('[data-save="m1"]'); await ana.waitForTimeout(300);
 ok(await bia.inputValue('#f_m1')==='Versão da Bia','rascunho da colega preservado');
 ok(/salvou outra versão/.test(await bia.locator('#st_m1').innerText()),'aviso de versão do colega');
 await bia.locator('[data-save-group="m1"]').screenshot({path:path.join(OUT,'conflito.png')});
 // Bia tenta salvar → confirma substituição
 await bia.click('[data-save="m1"]'); await bia.waitForTimeout(300);
 ok(/versão diferente/.test(bia.__dialog||''),'confirmação antes de sobrescrever');
 ok(await ana.inputValue('#f_m1')==='Versão da Bia','após confirmar, todos recebem a versão da Bia');

 // bloco com vários campos (recomendação M8) e WACC
 await ana.fill('#f_m8_rec1','Recomprar ações'); await ana.fill('[data-note="m8_r1_dec"]','recompra 5%');
 await ana.click('[data-save="m8_rec1"]'); await ana.waitForTimeout(300);
 ok(await bia.inputValue('[data-note="m8_r1_dec"]')==='recompra 5%','inputs da recomendação sincronizados');
 const w0=await bia.locator('#w_wacc').innerText();
 await ana.fill('[data-note="wacc_beta"]','1.2'); await ana.click('[data-save="wacc"]'); await ana.waitForTimeout(300);
 ok(await bia.inputValue('[data-note="wacc_beta"]')==='1.2' && (await bia.locator('#w_wacc').innerText())!==w0,'WACC recalculado na tela da colega');

 // recarregar mantém dados (vêm do banco)
 const carla=await open('/empresas/totvs.html');
 ok(await carla.inputValue('#f_m1')==='Versão da Bia','nova aba carrega do banco');
 // rascunho sobrevive a recarregar
 await carla.fill('#f_m2','rascunho não salvo'); await carla.reload(); await carla.waitForTimeout(300);
 ok(await carla.inputValue('#f_m2')==='rascunho não salvo','rascunho não salvo sobrevive ao recarregar');
 // isolamento entre empresas
 const amb=await open('/empresas/ambev.html');
 ok(await amb.inputValue('#f_m1')==='','outra empresa não vê respostas da TOTVS');
 // falha de rede ao salvar → mantém rascunho
 await ana.evaluate(()=>window.__mockFail=true);
 await ana.fill('#f_m3','texto importante'); await ana.click('[data-save="m3"]'); await ana.waitForTimeout(300);
 ok(await ana.inputValue('#f_m3')==='texto importante' && /não salvas/.test(await ana.locator('#st_m3').innerText()),'falha ao salvar mantém rascunho');
 await ana.evaluate(()=>window.__mockFail=false);

 await ana.evaluate(()=>scrollTo({top:0,behavior:'instant'}));await ana.waitForTimeout(200); await ana.screenshot({path:path.join(OUT,'empresa-topo.png')});
 await ana.evaluate(()=>{const e=document.querySelector('[data-save-group="m1"]');scrollTo({top:e.getBoundingClientRect().top+scrollY-330,behavior:'instant'});});
 await ana.waitForTimeout(200); await ana.screenshot({path:path.join(OUT,'empresa-m1.png'),fullPage:false});
 await ana.evaluate(()=>document.getElementById('m8').scrollIntoView({behavior:'instant'}));await ana.waitForTimeout(200); await ana.screenshot({path:path.join(OUT,'empresa-m8.png')});
 const mob=await b.newPage({viewport:{width:390,height:844}});
 await mob.route(/fonts\.|cdn\.jsdelivr|config\.js/,r=>r.fulfill({status:200,body:''}));
 await mob.goto(BASE+'/empresas/magalu.html'); await mob.waitForTimeout(300); await mob.screenshot({path:path.join(OUT,'mobile.png')});
 ok(/Modo local/.test(await mob.locator('#syncState b').innerText()),'sem config → modo local');

 // modo local: salvar continua funcionando no navegador
 await mob.fill('#f_m1','nota local'); await mob.click('[data-save="m1"]'); await mob.reload(); await mob.waitForTimeout(300);
 ok(await mob.inputValue('#f_m1')==='nota local','modo local salva no navegador');

 ok(errs.length===0,'sem erros de JavaScript '+(errs.length?JSON.stringify(errs.slice(0,3)):''));
 await b.close(); srv.close();
 console.log(fails?`\n${fails} falha(s)`:'\nTodos os testes passaram'); process.exit(fails?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
