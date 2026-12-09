// Acesso ao Upstash Redis (o mesmo banco do app de inglês — Opção A do
// docs/banco-de-dados-compartilhado.md). ÚNICO lugar que monta chaves e fala com o banco.
//
// Garantias (seção 5 do guia):
//  - toda chave começa com "mon:" (função k); partes da chave só aceitam [a-z0-9_-];
//  - só comandos da lista COMANDOS são enviados, e só para chaves "mon:";
//  - nada de FLUSH*, KEYS, SCAN, DEL, EXPIRE, RENAME, SELECT, CONFIG, ACL;
//  - chaves "br:*" do app de inglês nunca são lidas nem escritas.
const BASE = (process.env.MONITORIA_KV_REST_API_URL || '').replace(/\/+$/, '');
const TOKEN = process.env.MONITORIA_KV_REST_API_TOKEN || '';
// Em desenvolvimento use MONITORIA_NAMESPACE=test → chaves "mon:test:..." (regra 5 do guia).
const NS = (process.env.MONITORIA_NAMESPACE || '').trim();

const PARTE = /^[a-z0-9_-]{1,60}$/;
const COMANDOS = new Set(['HGETALL', 'HMGET', 'HSET', 'LPUSH', 'LTRIM']);

if (NS && !PARTE.test(NS)) throw new Error('MONITORIA_NAMESPACE inválido');

export const configurado = () => Boolean(BASE && TOKEN);

/** Monta uma chave sempre dentro de "mon:". */
export function k(...partes) {
  for (const p of partes) {
    if (!PARTE.test(String(p))) throw new Error(`parte de chave inválida: ${p}`);
  }
  return ['mon', ...(NS ? [NS] : []), ...partes].join(':');
}

function conferir(c) {
  const nome = String(c[0]).toUpperCase();
  if (!COMANDOS.has(nome)) throw new Error(`comando não permitido: ${nome}`);
  if (!String(c[1]).startsWith('mon:')) throw new Error(`chave fora do prefixo mon: ${c[1]}`);
  return [nome, ...c.slice(1).map(String)];
}

async function post(url, body) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    cache: 'no-store',
  });
  const data = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
  if (!res.ok || (data && !Array.isArray(data) && data.error)) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

/** Um comando. */
export async function cmd(c) {
  const data = await post(BASE, conferir(c));
  return data.result;
}

/** Vários comandos numa transação (MULTI/EXEC), como o app de inglês faz. */
export async function transacao(cmds) {
  const data = await post(`${BASE}/multi-exec`, cmds.map(conferir));
  return data.map((r) => {
    if (r.error) throw new Error(r.error);
    return r.result;
  });
}
