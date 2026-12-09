// Validação do que os alunos podem gravar.
export const EMPRESAS = new Set(['totvs', 'via_varejo', 'ambev', 'klabin', 'ultra', 'alpargatas', 'magalu']);
export const CAMPO = /^(empresa|m[1-7]|m8_(tese|onde|como|para|rec[1-3]|r[1-3]_(dec|op|fin|val))|wacc_(rf|erp|beta))$/;
export const TURMA = /^[a-z0-9_-]{1,40}$/;
export const MAX_VALOR = 20000;   // caracteres por campo (o guia pede valores pequenos)
export const MAX_CAMPOS = 10;     // campos por gravação (o maior bloco tem 5)
export const MAX_HIST = 2000;     // versões guardadas por empresa/turma

export const turmaDe = (t) => {
  const v = String(t || 'principal').trim().toLowerCase();
  return TURMA.test(v) ? v : null;
};

/** Converte o retorno de HGETALL (lista [campo, valor, ...]) em linhas. */
export function linhas(flat) {
  const out = [];
  for (let i = 0; flat && i < flat.length; i += 2) {
    try {
      const j = JSON.parse(flat[i + 1]);
      out.push({ campo: flat[i], valor: j.v, autor: j.a || null, updated_at: j.t });
    } catch { /* ignora valor malformado */ }
  }
  return out;
}
