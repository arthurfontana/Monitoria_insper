# Banco de dados compartilhado com o app de inglês (Business Result)

> **Para quem vai ler isto:** uma sessão do Claude Code que vai construir a aplicação **Monitoria Insper**
> reaproveitando o banco de dados que o app de inglês já usa.
> **Regra número 1: o app de inglês não pode mudar nem quebrar. Tudo o que ele faz hoje continua igual; esta
> aplicação só ADICIONA dados novos.**

---

## 1. Qual é o banco

**Upstash Redis**, acessado pela **API REST** (HTTP), hospedado e ligado ao projeto na **Vercel** (Storage →
Upstash for Redis, plano grátis).

Pontos que mudam tudo para quem pensa em "criar tabela":

- **Redis não tem tabelas, colunas nem schema.** É chave → valor. O equivalente de "tabela" é um **prefixo de
  chave** (um *namespace*), e o equivalente de "linha" é uma chave ou um campo dentro de um *hash*.
- Não há `CREATE TABLE`, nem migração. Criar "tabela nova" = **começar a gravar chaves com um prefixo novo**.
- O acesso é por **URL + token REST**, não por string de conexão SQL.
- O app de inglês **não usa SQL, Prisma, Supabase nem Postgres**. Nada disso existe lá.

## 2. O que o app de inglês guarda hoje (NÃO TOCAR)

Código de referência (repositório `arthurfontana/business-result-app`):
`src/lib/progress-store.ts`, `src/app/api/progresso/route.ts`, `src/lib/progress-merge.ts`.

| Chave Redis | Tipo | Conteúdo |
|---|---|---|
| `br:progress` | **hash** | campo = chave do exercício (formato `unidade/id`, ex. `1/bc-3`, ou `_last`); valor = JSON do progresso (`{ at, answers, result, ... }`) |
| `br:progress:at` | **hash** | campo = mesma chave do exercício; valor = instante `at` (número, ms) usado para decidir qual cópia é a mais nova |

Comandos que o app de inglês executa (e **só** estes): `HGETALL br:progress:at`, `HMGET br:progress ...`,
`HMGET br:progress:at ...`, `HSET br:progress ...`, `HSET br:progress:at ...`, dentro de `MULTI/EXEC`.

Consequência importante: **o app de inglês só enxerga as duas chaves `br:progress` e `br:progress:at`.** Ele não
faz `KEYS *`, nem `SCAN`, nem `FLUSH`. Portanto, chaves com **qualquer outro prefixo** não afetam o app de inglês
de forma nenhuma.

Outras coisas do app de inglês que **não** estão no Redis (não confundir): senha/sessão (cookie assinado com
`AUTH_SECRET`), histórico de uso de tokens (`localStorage`), limite de requisições (memória do servidor).

## 3. Como o app de inglês se conecta

Variáveis de ambiente (só no servidor), lidas nesta ordem de prioridade:

1. `STORAGE_KV_REST_API_URL` + `STORAGE_KV_REST_API_TOKEN` ← **as que estão em uso na Vercel** (prefixo `STORAGE`)
2. `KV_REST_API_URL` + `KV_REST_API_TOKEN`
3. `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN`

As chamadas são `POST` com `Authorization: Bearer <token>` e corpo JSON com o comando, por exemplo
`["HGETALL","br:progress:at"]`, para a URL REST (ou `/multi-exec` para transações).

> **Os valores reais NUNCA entram neste repositório, nem em commit, nem em README, nem em chat.**
> Pegue-os no painel da Vercel (projeto do app de inglês → Settings → Environment Variables) ou no console da
> Upstash (console.upstash.com → o banco → aba REST API), e coloque só em `.env.local` (ignorado pelo git) e nas
> variáveis de ambiente do projeto novo na Vercel.

### 3.1 Variáveis que a Monitoria precisa (só os NOMES; valores nunca aqui)

**Obrigatórias (banco):**

| Variável da Monitoria | Copiar o valor de (app de inglês, na Vercel) | O que é |
|---|---|---|
| `MONITORIA_KV_REST_API_URL` | `STORAGE_KV_REST_API_URL` | URL REST do banco Upstash (começa com `https://` e termina em `.upstash.io`) |
| `MONITORIA_KV_REST_API_TOKEN` | `STORAGE_KV_REST_API_TOKEN` | Token de acesso total ao banco |

**Opcional:**

| Variável | Para quê |
|---|---|
| `MONITORIA_KV_REST_API_READ_ONLY_TOKEN` | Token somente leitura (aba REST API do banco no console da Upstash). Útil para telas que só consultam, pois não consegue escrever nem apagar. |
| `MONITORIA_KEY_PREFIX` | Prefixo das chaves; valor `mon:` em produção e `mon:test:` em desenvolvimento/teste (ver seção 5, regra 5). O código deve usar `mon:` como padrão se ausente. |

Outras variáveis (senha de acesso, chave de assinatura de sessão, chaves de IA etc.) dependem do que a Monitoria
for ter; a sessão que a construir deve acrescentá-las **neste quadro**, só com o nome e a finalidade.

**Caminho recomendado: sem copiar valores (implementado em 09/12/2026).** Vercel → Storage → o banco
Upstash do app de inglês → **Connect Project** → projeto da Monitoria, com *Custom Prefix* `MONITORIA`.
A Vercel cria `MONITORIA_KV_REST_API_URL`, `MONITORIA_KV_REST_API_TOKEN` e
`MONITORIA_KV_REST_API_READ_ONLY_TOKEN` no projeto da Monitoria. Isso não mexe na conexão do app de
inglês (regra 6). O código (`api/_lib/kv.js`) também aceita `STORAGE_*`, `KV_*` e `UPSTASH_REDIS_REST_*`,
caso o prefixo escolhido seja outro, e usa o token somente leitura nas consultas quando ele existir.
`MONITORIA_KEY_PREFIX` é aceita (`mon:` padrão, `mon:test:` em teste).

**Onde conseguir os valores, se precisar copiá-los à mão (qualquer um dos dois caminhos):**

1. **Vercel** → projeto do app de inglês (`business-result-app`) → Settings → Environment Variables → ícone do olho
   ao lado de `STORAGE_KV_REST_API_URL` e `STORAGE_KV_REST_API_TOKEN`; ou
2. **Upstash** (console.upstash.com) → o banco → aba **REST API** → `UPSTASH_REDIS_REST_URL` e
   `UPSTASH_REDIS_REST_TOKEN`.

**Onde colocar os valores:**

- Desenvolvimento: arquivo `.env.local` na raiz do projeto da Monitoria (confirmar que `.env*` está no `.gitignore`).
- Produção: **projeto Vercel novo da Monitoria** → Settings → Environment Variables, com os nomes `MONITORIA_*`
  da tabela acima (Production e Preview).

Por que o nome `MONITORIA_*` e não `STORAGE_*`: assim os dois projetos nunca se confundem, e a Monitoria não depende
da integração Storage do app de inglês (que não deve ser mexida).

---

## DECISÃO TOMADA (09/12/2026): Opção A

O usuário escolheu a **Opção A**: mesmo banco Upstash do app de inglês, com prefixo **`mon:`** em todas as chaves.
**Não perguntar de novo.** As regras invioláveis da seção 5 valem integralmente.

---

## 4. Duas formas de compartilhar (decisão: Opção A)

### Opção A — Mesmo banco, prefixo próprio (o que foi pedido)

A Monitoria usa **a mesma URL/token**, mas grava **somente** chaves que começam com `mon:`.

- ✅ Sem custo extra, uma coisa só para administrar.
- ✅ Seguro para o app de inglês **desde que** as regras da seção 5 sejam seguidas.
- ⚠️ A isolação é **por convenção**: o token REST da Upstash dá acesso total ao banco (não há permissão por
  prefixo). Um comando errado (`FLUSHDB`, `DEL br:*`) apagaria o progresso de inglês. Por isso as regras abaixo
  são rígidas.
- ⚠️ Os dois apps dividem a mesma cota do plano grátis (armazenamento e comandos/mês). Confira os limites
  atuais no console da Upstash.

### Opção B — Banco Upstash separado (mais seguro, também grátis)

Criar um **segundo banco** na Upstash (console.upstash.com → Create Database) só para a Monitoria. Isolamento
total: nenhum erro da Monitoria consegue encostar nos dados de inglês, e cada app tem a própria cota.
Confira no console se o plano grátis atual permite mais de um banco.

**Recomendação:** se o plano permitir, a Opção B é a mais segura. Se for usar a Opção A, siga tudo da seção 5.
Em ambos os casos o padrão de chaves (`mon:`) deve ser o mesmo, assim dá para migrar de A para B depois sem
reescrever nada.

## 5. Regras invioláveis (Opção A)

1. **Prefixo obrigatório `mon:`** em toda chave criada pela Monitoria. Nada sem prefixo.
2. **Nunca** tocar em chaves que começam com `br:`. Nem ler para "ajudar", nem renomear, nem expirar.
3. **Proibido** no código e em scripts da Monitoria: `FLUSHDB`, `FLUSHALL`, `KEYS *`, `SCAN` sem `MATCH mon:*`,
   `DEL`/`UNLINK`/`EXPIRE`/`RENAME`/`RESTORE`/`MOVE`/`COPY` em qualquer chave que não comece com `mon:`,
   `SELECT` (não trocar de banco), `CONFIG`, `ACL`.
4. **Centralize os nomes das chaves** em um único arquivo (ex. `src/lib/keys.ts`) com uma função
   `k(...partes) => "mon:" + partes.join(":")`. Nenhuma outra parte do código monta chave na mão. Assim é
   impossível, por descuido, escrever fora do prefixo.
5. **Limpeza de dados de teste só por prefixo e com `SCAN MATCH mon:test:*`.** Dados de teste usam
   `mon:test:` para poder ser apagados sem risco.
6. **Não rotacionar nem recriar** o token, o banco, nem a integração Storage da Vercel do app de inglês.
   Desconectar a integração ou apagar o banco **destrói o progresso de inglês**. Se a Monitoria precisar de
   credenciais próprias, conecte o banco ao **novo projeto Vercel** com **outro prefixo de variáveis**
   (ex. `MONITORIA`) em vez de mexer na conexão existente.
7. **Não altere o repositório `business-result-app`** nem o projeto Vercel dele. Esta aplicação é independente:
   repositório próprio (este), deploy próprio.
8. **Valores grandes:** o app de inglês limita cada entrada a 256 KB por convenção. Mantenha cada valor da
   Monitoria pequeno (alguns KB). Dados volumosos (arquivos, PDFs) **não** vão no Redis.

## 6. Como "criar tabelas" em Redis (modelagem)

Convenção de chaves: `mon:<entidade>:<id>` para registros e `mon:<entidade>:idx:<critério>` para índices.

| Em SQL você faria | Em Redis, na Monitoria |
|---|---|
| Tabela `alunos` com linhas | Um **hash por registro**: `mon:aluno:<id>` com campos `nome`, `email`, ... ; ou um hash único `mon:alunos` com campo = id e valor = JSON (como o app de inglês faz) |
| `SELECT *` / listar todos | Um **set** de ids: `mon:alunos:ids` (`SADD`, `SMEMBERS`), e depois `HGETALL` por id |
| Índice / `ORDER BY data` | **Sorted set**: `mon:sessoes:idx:data` com score = timestamp (`ZADD`, `ZRANGE`) |
| Chave estrangeira | Guardar o id do outro registro no hash e/ou um set `mon:aluno:<id>:sessoes` |
| Auto-incremento | `INCR mon:seq:aluno` |
| Transação | `MULTI ... EXEC` (a API REST aceita `POST /multi-exec`, como o app de inglês usa) |

Modelo mais simples e parecido com o que já existe (recomendado para começar): **um hash por entidade**, campo =
id, valor = JSON.

```
mon:alunos            hash   campo=<id>  valor=JSON do aluno
mon:sessoes           hash   campo=<id>  valor=JSON da sessão
mon:alunos:ids        set    <id> ...    (para listar rápido, opcional)
mon:sessoes:idx:data  zset   score=timestamp  membro=<id da sessão>
mon:seq:sessao        string contador (INCR)
```

Mantenha, **neste arquivo**, a tabela de registro de chaves da seção 8, atualizada a cada chave nova. Ela é o
"schema" do Redis.

### Exemplo de acesso (mesmo estilo do app de inglês, sem dependência nova)

```ts
const BASE = process.env.MONITORIA_KV_REST_API_URL!;   // mesma URL do banco (ou do banco novo, opção B)
const TOKEN = process.env.MONITORIA_KV_REST_API_TOKEN!;

export const k = (...p: (string | number)[]) => ["mon", ...p].join(":"); // ÚNICO lugar que monta chaves

async function cmd<T>(args: (string | number)[]): Promise<T> {
  const res = await fetch(BASE, {
    method: "POST",
    headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(args.map(String)),
    cache: "no-store",
  });
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  return data.result as T;
}

// gravar / ler um aluno
await cmd(["HSET", k("alunos"), id, JSON.stringify(aluno)]);
const raw = await cmd<string | null>(["HGET", k("alunos"), id]);
```

Alternativa: a biblioteca oficial `@upstash/redis` (`Redis({ url, token })`) — funciona igual, só precisa ser
instalada **no projeto da Monitoria**.

Use nomes de variáveis **próprios** (`MONITORIA_KV_REST_API_URL` / `_TOKEN`), nunca os `STORAGE_*` do app de
inglês, para que os dois projetos não se confundam. Os **valores** são os mesmos (Opção A) ou os do banco novo
(Opção B).

## 7. Passo a passo para a sessão que vai construir a Monitoria

1. Ler este arquivo inteiro. A decisão já foi tomada: **Opção A** (seção 4). Não precisa perguntar.
2. Criar o projeto da Monitoria **neste repositório**, independente do `business-result-app`
   (framework livre; o app de inglês é Next.js 16 + React 19 + TypeScript, mas não há obrigação de igualar).
3. Criar `src/lib/keys.ts` (ou equivalente) com a função `k()` e **todas** as chaves.
4. Pedir ao usuário os valores das variáveis da seção 3.1 (ele sabe onde achar; está explicado lá). Colocar só em `.env.local` e garantir que
   `.env*` está no `.gitignore` **antes** do primeiro commit. Fornecer um `.env.example` com os nomes e **sem**
   valores.
5. Desenvolver com prefixo **`mon:test:`** (seção 5, regra 5) e só depois passar para `mon:`.
6. Antes de qualquer deploy, rodar a **verificação de não-regressão** (abaixo).
7. Fazer o deploy num **projeto Vercel novo** (não reaproveitar o do app de inglês).
8. Atualizar a seção 8 (registro de chaves) e commitar.

### Verificação de não-regressão (provar que o inglês não foi afetado)

Comandos somente de leitura, para rodar antes e depois dos testes da Monitoria e comparar:

```
HLEN br:progress          # número de exercícios guardados; deve ser idêntico antes/depois
HLEN br:progress:at       # idem, e igual ao anterior
```

E, no app de inglês, abrir logado e conferir que a tela inicial mostra **"Sincronizado às HH:MM"** (nuvem ok).
Nenhuma chave `br:*` deve ter sido criada, alterada ou removida pela Monitoria.

## 8. Registro de chaves da Monitoria (manter atualizado)

| Chave | Tipo | Descrição | Criada em |
|---|---|---|---|
| `mon:resp:<empresa>:<turma>` | hash | campo do formulário (`m1`, `m8_tese`, `wacc_beta`…) → JSON `{v, a, t}` (texto, autor, horário ISO) | 09/12/2026 |
| `mon:hist:<empresa>:<turma>` | list | histórico de versões salvas (LPUSH + LTRIM 0 1999), JSON `{c, v, a, t}` | 09/12/2026 |
| `mon:test:…` | — | mesmas chaves acima quando `MONITORIA_NAMESPACE=test` (desenvolvimento) | 09/12/2026 |

Implementação: `api/_lib/kv.js` (função `k()`, única que monta chaves; recusa comandos fora de
`HGETALL, HMGET, HSET, LPUSH, LTRIM` e chaves fora de `mon:`). `<empresa>` ∈ {totvs, via_varejo,
ambev, klabin, ultra, alpargatas, magalu}; `<turma>` = `[a-z0-9_-]{1,40}`, padrão `principal`.
Não-regressão coberta por `tests/e2e.cjs` (`br:progress`/`br:progress:at` intactos).

## 9. O que pode dar errado (e como evitar)

- **Apagar dados de inglês sem querer** → regras 2, 3 e 4 da seção 5; preferir Opção B.
- **Estourar a cota do plano grátis** → valores pequenos, sem laços de leitura em massa, conferir o console da
  Upstash.
- **Vazar o token** → ele nunca vai para o git; se vazar, é preciso rotacionar na Upstash **e** atualizar a Vercel
  dos **dois** projetos (isso afeta o app de inglês, então avise o usuário antes).
- **Confundir tabela SQL com Redis** → aqui não há schema nem migração; o "schema" é a convenção de chaves
  documentada na seção 8.
