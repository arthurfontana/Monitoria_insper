// Teste ponta a ponta: páginas reais + funções reais de api/ + Upstash simulado em memória.
//   node tests/e2e.cjs [pasta-de-screenshots]
// Inclui a verificação de não-regressão do guia (docs/banco-de-dados-compartilhado.md):
// as chaves br:* do app de inglês não podem mudar e toda chave usada precisa começar com mon:.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), { pathToFileURL } = require('url');
const OUT = process.argv[2] || path.join(__dirname, 'out');
fs.mkdirSync(OUT, { recursive: true });
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const SEED = {
  'br:progress': { type: 'hash', v: { '1/bc-3': '{"at":1,"answers":["a"]}', '_last': '"1/bc-3"' } },
  'br:progress:at': { type: 'hash', v: { '1/bc-3': '1', '_last': '1' } },
};

(async () => {
  const { startDev } = await import(pathToFileURL(path.join(__dirname, '..', 'scripts', 'dev.mjs')).href);
  const dev = await startDev({ fake: true, seed: SEED });
  const BASE = dev.url;
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1366, height: 900 } });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, body: '' }));
  await ctx.addInitScript(() => { window.__MONITORIA_POLL_MS = window.name === 'lento' ? 600000 : 300; });
  const errs = [];
  const open = async (url, { lento = false } = {}) => {
    const p = await ctx.newPage();
    if (lento) await p.addInitScript(() => { window.name = 'lento'; });
    p.on('pageerror', (e) => errs.push(e.message));
    p.on('dialog', (d) => { p.__dialog = d.message(); d.accept(p.__answer || ''); });
    await p.goto(BASE + url); await p.waitForTimeout(400); return p;
  };
  const espera = (ms = 700) => new Promise((r) => setTimeout(r, ms));

  // página de entrada
  const home = await open('/');
  ok(await home.locator('.card').count() === 7, 'entrada lista 7 empresas');
  ok(await home.locator('[data-prog="totvs"]').innerText() === 'Nenhuma resposta ainda', 'entrada mostra progresso via /api/resumo');

  // dois alunos na mesma empresa
  const ana = await open('/empresas/totvs.html'), bia = await open('/empresas/totvs.html');
  ok((await ana.title()).startsWith('TOTVS'), 'título da empresa');
  ok(await ana.locator('#syncState b').innerText() === 'Sincronizado', 'estado Sincronizado');
  ok(await ana.locator('[data-save-group]').count() >= 10, 'blocos com Salvar');
  ok(await ana.locator('#m1 .notes .qlist li').count() > 1, 'pergunta do M1 quebrada em lista');
  await ana.fill('#autor', 'Ana'); await ana.locator('#autor').dispatchEvent('change');
  await bia.fill('#autor', 'Bia'); await bia.locator('#autor').dispatchEvent('change');

  await ana.fill('#f_m1', 'Receita recorrente cresceu 15%.');
  ok(await ana.locator('[data-save="m1"]').evaluate((x) => x.classList.contains('dirty')), 'Salvar destacado com alteração pendente');
  await espera();
  ok(await bia.inputValue('#f_m1') === '', 'sem salvar, colega não recebe');
  await ana.click('[data-save="m1"]'); await espera();
  ok(/Salvo ✓ por Ana/.test(await ana.locator('#st_m1').innerText()), 'status "Salvo por Ana"');
  ok(await bia.inputValue('#f_m1') === 'Receita recorrente cresceu 15%.', 'colega recebe automaticamente');
  ok(/Salvo ✓ por Ana/.test(await bia.locator('#st_m1').innerText()), 'colega vê quem salvou');

  // Bia edita sem salvar; Ana salva outra versão → rascunho da Bia preservado + aviso
  await bia.fill('#f_m1', 'Versão da Bia');
  await ana.fill('#f_m1', 'Versão nova da Ana'); await ana.click('[data-save="m1"]'); await espera();
  ok(await bia.inputValue('#f_m1') === 'Versão da Bia', 'rascunho da colega preservado');
  ok(/salvou outra versão/.test(await bia.locator('#st_m1').innerText()), 'aviso de versão do colega');
  await bia.locator('[data-save-group="m1"]').screenshot({ path: path.join(OUT, 'conflito.png') });
  await bia.click('[data-save="m1"]'); await espera();
  ok(/versão diferente/.test(bia.__dialog || ''), 'confirmação antes de sobrescrever (aviso na tela)');
  ok(await ana.inputValue('#f_m1') === 'Versão da Bia', 'após confirmar, todos recebem a versão da Bia');

  // conflito detectado pelo servidor (409): página que ainda não viu a versão nova
  const carlos = await open('/empresas/totvs.html', { lento: true });
  await carlos.fill('#autor', 'Carlos');
  await carlos.fill('#f_m2', 'texto do Carlos');
  await ana.fill('#f_m2', 'texto da Ana'); await ana.click('[data-save="m2"]'); await espera(300);
  carlos.__answer = ''; carlos.__dialog = '';
  await carlos.evaluate(() => { window.confirm = (m) => { window.__msg = m; return false; }; });
  await carlos.click('[data-save="m2"]'); await espera(400);
  ok(/versão diferente/.test(await carlos.evaluate(() => window.__msg || '')), 'servidor detecta conflito (409) e pergunta');
  ok(await ana.inputValue('#f_m2') === 'texto da Ana' && await carlos.inputValue('#f_m2') === 'texto do Carlos', 'ao cancelar, nada é sobrescrito');

  // bloco com vários campos e WACC
  await ana.fill('#f_m8_rec1', 'Recomprar ações'); await ana.fill('[data-note="m8_r1_dec"]', 'recompra 5%');
  await ana.click('[data-save="m8_rec1"]'); await espera();
  ok(await bia.inputValue('[data-note="m8_r1_dec"]') === 'recompra 5%', 'campos da recomendação sincronizados');
  const w0 = await bia.locator('#w_wacc').innerText();
  await ana.fill('[data-note="wacc_beta"]', '1.2'); await ana.click('[data-save="wacc"]'); await espera();
  ok(await bia.inputValue('[data-note="wacc_beta"]') === '1.2' && (await bia.locator('#w_wacc').innerText()) !== w0, 'WACC recalculado na tela da colega');

  const dani = await open('/empresas/totvs.html');
  ok(await dani.inputValue('#f_m1') === 'Versão da Bia', 'nova aba carrega do banco');
  await dani.fill('#f_m3', 'rascunho não salvo'); await dani.reload(); await espera(400);
  ok(await dani.inputValue('#f_m3') === 'rascunho não salvo', 'rascunho sobrevive ao recarregar');
  const amb = await open('/empresas/ambev.html');
  ok(await amb.inputValue('#f_m1') === '', 'outra empresa não vê respostas da TOTVS');
  const t2 = await open('/empresas/totvs.html?turma=Turma B');
  ok(await t2.inputValue('#f_m1') === '', 'outra turma não vê respostas da turma principal');

  // falha do banco ao salvar → rascunho mantido
  await ana.route('**/api/respostas', (r) => (r.request().method() === 'POST' ? r.fulfill({ status: 500, body: '{}' }) : r.continue()));
  await ana.fill('#f_m4', 'texto importante'); await ana.click('[data-save="m4"]'); await espera(300);
  ok(await ana.inputValue('#f_m4') === 'texto importante' && /não salvas/.test(await ana.locator('#st_m4').innerText()), 'falha ao salvar mantém rascunho');
  await ana.unroute('**/api/respostas');

  // a API recusa o que não deve gravar
  const bad = async (body) => (await ana.request.post(BASE + '/api/respostas', { data: body })).status();
  ok(await bad({ empresa: 'xx', turma: 'principal', campos: { m1: 'a' } }) === 400, 'API recusa empresa desconhecida');
  ok(await bad({ empresa: 'totvs', turma: 'principal', campos: { 'br:progress': 'a' } }) === 400, 'API recusa campo fora da lista');
  ok(await bad({ empresa: 'totvs', turma: '../br', campos: { m1: 'a' } }) === 400, 'API recusa turma inválida');
  ok(await bad({ empresa: 'totvs', turma: 'principal', campos: { m1: 'x'.repeat(20001) } }) === 400, 'API recusa texto grande demais');

  // entrada mostra progresso
  await home.reload(); await espera(300);
  ok(/respostas? salvas?/.test(await home.locator('[data-prog="totvs"]').innerText()), 'entrada mostra respostas salvas da TOTVS');
  await home.screenshot({ path: path.join(OUT, 'entrada.png'), fullPage: true });

  // sem banco → modo local, salva no navegador
  const ctx2 = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx2.route(/fonts\./, (r) => r.fulfill({ status: 200, body: '' }));
  await ctx2.route('**/api/**', (r) => r.fulfill({ status: 404, body: '' }));
  const mob = await ctx2.newPage();
  await mob.goto(BASE + '/empresas/magalu.html'); await mob.waitForTimeout(300);
  ok(/Modo local/.test(await mob.locator('#syncState b').innerText()), 'sem banco → modo local');
  await mob.fill('#f_m1', 'nota local'); await mob.click('[data-save="m1"]'); await mob.reload(); await mob.waitForTimeout(300);
  ok(await mob.inputValue('#f_m1') === 'nota local', 'modo local salva no navegador');
  await mob.screenshot({ path: path.join(OUT, 'mobile.png') });

  // ---- não-regressão do app de inglês (seção 7 do guia) ----
  const db = dev.upstash.db;
  ok(JSON.stringify(db.get('br:progress')) === JSON.stringify(SEED['br:progress']) &&
     JSON.stringify(db.get('br:progress:at')) === JSON.stringify(SEED['br:progress:at']), 'br:progress e br:progress:at intactos (HLEN e conteúdo)');
  const chaves = [...new Set(dev.upstash.log.map((c) => c[1]))];
  ok(chaves.every((x) => x.startsWith('mon:')), 'toda chave usada começa com mon: → ' + chaves.join(', '));
  const cmds = [...new Set(dev.upstash.log.map((c) => c[0]))];
  ok(cmds.every((c) => ['HGETALL', 'HMGET', 'HSET', 'LPUSH', 'LTRIM'].includes(c)), 'só comandos permitidos: ' + cmds.join(', '));

  ok(errs.length === 0, 'sem erros de JavaScript ' + (errs.length ? JSON.stringify(errs.slice(0, 3)) : ''));
  await b.close(); dev.close();
  console.log(fails ? `\n${fails} falha(s)` : '\nTodos os testes passaram'); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
