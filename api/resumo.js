// GET /api/resumo?turma=principal → progresso de cada empresa para a página de entrada
import { configurado, k, transacao } from './_lib/kv.js';
import { EMPRESAS, linhas, turmaDe } from './_lib/regras.js';

export default async function handler(req, res) {
  if (!configurado()) return res.status(503).json({ error: 'nao_configurado' });
  const turma = turmaDe(req.query.turma);
  if (!turma) return res.status(400).json({ error: 'parametros' });
  try {
    const lista = [...EMPRESAS];
    const todos = await transacao(lista.map((e) => ['HGETALL', k('resp', e, turma)]));
    const out = {};
    lista.forEach((e, i) => {
      // conta só respostas de texto (não os parâmetros do WACC nem os campos curtos das recomendações)
      const r = linhas(todos[i]).filter((x) => x.valor && x.valor.trim() && !/^wacc_|^m8_r\d_/.test(x.campo));
      if (r.length) out[e] = { n: r.length, t: r.reduce((m, x) => (x.updated_at > m ? x.updated_at : m), '') };
    });
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=30, stale-while-revalidate=60');
    return res.status(200).json(out);
  } catch (e) {
    console.error('[monitoria]', e);
    return res.status(500).json({ error: 'falha_banco' });
  }
}
