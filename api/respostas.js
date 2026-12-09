// GET  /api/respostas?empresa=totvs&turma=principal  → respostas salvas da empresa
// POST /api/respostas  {empresa, turma, autor, campos:{campo:valor}, base:{campo:updated_at}, force}
//      → grava os campos; responde 409 com as versões atuais se alguém salvou antes (e força=false)
import { cmd, configurado, k, transacao } from './_lib/kv.js';
import { CAMPO, EMPRESAS, MAX_CAMPOS, MAX_HIST, MAX_VALOR, linhas, turmaDe } from './_lib/regras.js';

export default async function handler(req, res) {
  if (!configurado()) return res.status(503).json({ error: 'nao_configurado' });
  try {
    if (req.method === 'GET') return await ler(req, res);
    if (req.method === 'POST') return await gravar(req, res);
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'metodo' });
  } catch (e) {
    console.error('[monitoria]', e);
    return res.status(500).json({ error: 'falha_banco' });
  }
}

async function ler(req, res) {
  const empresa = String(req.query.empresa || '');
  const turma = turmaDe(req.query.turma);
  if (!EMPRESAS.has(empresa) || !turma) return res.status(400).json({ error: 'parametros' });
  const flat = await cmd(['HGETALL', k('resp', empresa, turma)]);
  // Cache curto na CDN da Vercel: com 60 alunos abertos, o banco recebe no máximo
  // ~1 leitura a cada 4 s por empresa, não 1 por aluno (economiza a cota grátis).
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=4, stale-while-revalidate=4');
  return res.status(200).json({ rows: linhas(flat) });
}

async function gravar(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const empresa = String(b.empresa || '');
  const turma = turmaDe(b.turma);
  const autor = String(b.autor || '').trim().slice(0, 60);
  const campos = b.campos && typeof b.campos === 'object' ? b.campos : {};
  const base = b.base && typeof b.base === 'object' ? b.base : {};
  const nomes = Object.keys(campos);
  if (!EMPRESAS.has(empresa) || !turma || !nomes.length || nomes.length > MAX_CAMPOS
      || nomes.some((c) => !CAMPO.test(c) || typeof campos[c] !== 'string' || campos[c].length > MAX_VALOR)) {
    return res.status(400).json({ error: 'parametros' });
  }
  const chave = k('resp', empresa, turma);

  // Alguém salvou uma versão diferente depois da que este aluno carregou?
  if (!b.force) {
    const atuais = await cmd(['HMGET', chave, ...nomes]);
    const conflitos = [];
    nomes.forEach((c, i) => {
      if (!atuais[i]) return;
      const j = JSON.parse(atuais[i]);
      if (j.t !== (base[c] || null) && j.v !== campos[c]) {
        conflitos.push({ campo: c, valor: j.v, autor: j.a || null, updated_at: j.t });
      }
    });
    if (conflitos.length) return res.status(409).json({ error: 'conflito', conflitos });
  }

  const t = new Date().toISOString();
  const hset = ['HSET', chave];
  const hist = ['LPUSH', k('hist', empresa, turma)];
  const rows = nomes.map((c) => {
    hset.push(c, JSON.stringify({ v: campos[c], a: autor || null, t }));
    hist.push(JSON.stringify({ c, v: campos[c], a: autor || null, t }));
    return { campo: c, valor: campos[c], autor: autor || null, updated_at: t };
  });
  await transacao([hset, hist, ['LTRIM', k('hist', empresa, turma), 0, MAX_HIST - 1]]);
  return res.status(200).json({ rows });
}
