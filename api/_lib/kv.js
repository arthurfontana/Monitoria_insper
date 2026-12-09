// Acesso ao Upstash Redis (o mesmo banco do app de inglês — Opção A do
// docs/banco-de-dados-compartilhado.md). ÚNICO lugar que monta chaves e fala com o banco.
//
// Garantias (seção 5 do guia):
//  - toda chave começa com "mon:" (função k); partes da chave só aceitam [a-z0-9_-];
//  - só comandos da lista COMANDOS são enviados, e só para chaves "mon:";
//  - nada de FLUSH*, KEYS, SCAN, DEL, EXPIRE, RENAME, SELECT, CONFIG, ACL;
//  - chaves "br:*" do app de inglês nunca são lidas nem escritas.

// Variáveis aceitas (a primeira que existir vale). Ao conectar o banco Upstash ao projeto
// da Monitoria pela Vercel (Storage → banco → Connect Project), a Vercel cria sozinha
// <PREFIXO>_KV_REST_API_URL / _TOKEN / _READ_ONLY_TOKEN — com o prefixo MONITORIA, STORAGE
// ou nenhum, todos funcionam. Ninguém precisa copiar valores.
const PREFIXOS_ENV = ['MONITORIA_', 'STORAGE_', ''];
const env = (sufixo) => {
  for (const p of PREFIXOS_ENV) { const v = process.env[p + sufixo]; if (v && v.trim()) return v.trim(); }
  return '';
};
const BASE = (env('KV_REST_API_URL') || process.env.UPSTASH_REDIS_REST_URL || '').replace(/\/+$/, '');
const TOKEN = env('KV_REST_API_TOKEN') || process.env.UPSTASH_REDIS_REST_TOKEN || '';
// Token somente leitura (opcional): usado nas consultas, que assim não conseguem escrever nada.
const TOKEN_LEITURA = env('KV_REST_API_READ_ONLY_TOKEN') || TOKEN;

// Prefixo das chaves: "mon:" em produção; "mon:test:" em desenvolvimento (regra 5 do guia).
// MONITORIA_KEY_PREFIX=mon:test:  (ou o antigo MONITORIA_NAMESPACE=test)
const NS = (process.env.MONITORIA_NAMESPACE || '').trim();
const PREFIXO = (process.env.MONITORIA_KEY_PREFIX || '').trim() || (NS ? `mon:${NS}:` : 'mon:');
if (!/^mon:([a-z0-9_-]{1,30}:)*$/.test(PREFIXO)) throw new Error('MONITORIA_KEY_PREFIX inválido (use mon: ou mon:test:)');

const PARTE = /^[a-z0-9_-]{1,60}$/;
const COMANDOS = new Set(['HGETALL', 'HMGET', 'HSET', 'LPUSH', 'LTRIM']);
const LEITURA = new Set(['HGETALL', 'HMGET']);

export const configurado = () => Boolean(BASE && TOKEN);

/** Monta uma chave sempre dentro de "mon:". */
export function k(...partes) {
  for (const p of partes) {
    if (!PARTE.test(String(p))) throw new Error(`parte de chave inválida: ${p}`);
  }
  return PREFIXO + partes.join(':');
}

function conferir(c) {
  const nome = String(c[0]).toUpperCase();
  if (!COMANDOS.has(nome)) throw new Error(`comando não permitido: ${nome}`);
  if (!String(c[1]).startsWith('mon:')) throw new Error(`chave fora do prefixo mon: ${c[1]}`);
  return [nome, ...c.slice(1).map(String)];
}

async function post(url, body, token) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    cache: 'no-store',
  });
  const data = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
  if (!res.ok || (data && !Array.isArray(data) && data.error)) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

/** Um comando. */
export async function cmd(c) {
  const c2 = conferir(c);
  const data = await post(BASE, c2, LEITURA.has(c2[0]) ? TOKEN_LEITURA : TOKEN);
  return data.result;
}

/** Vários comandos numa transação (MULTI/EXEC), como o app de inglês faz. */
export async function transacao(cmds) {
  const cs = cmds.map(conferir);
  const data = await post(`${BASE}/multi-exec`, cs, cs.every((c) => LEITURA.has(c[0])) ? TOKEN_LEITURA : TOKEN);
  return data.map((r) => {
    if (r.error) throw new Error(r.error);
    return r.result;
  });
}
