# Monitoria Insper · Racionalidade Financeira

Os 7 formulários de análise de empresas do professor
(`racionalidadefinanceiraempresa1..7.netlify.app`) agora têm:

- **Uma página de entrada** (`/`) com um card para cada empresa.
- **Respostas salvas num banco** (o mesmo Upstash Redis do app de inglês, com chaves `mon:`)
  e **compartilhadas automaticamente**: quando alguém clica em **Salvar** num campo, os colegas
  com a página aberta recebem o texto em poucos segundos, sem recarregar.
- **Pergunta em cima, resposta embaixo.** O enunciado que antes ficava escondido no
  placeholder virou o título do bloco, com as perguntas listadas uma por linha.
- **A identidade visual do Insper**: vermelho Insper, topo branco e preto.

O conteúdo, os indicadores, os gráficos e os textos são **os mesmos do professor**.
Os dados de cada empresa foram copiados sem nenhuma alteração.

| # | Empresa | Página |
|---|---------|--------|
| 1 | TOTVS | `/empresas/totvs.html` |
| 2 | Grupo Casas Bahia | `/empresas/casas-bahia.html` |
| 3 | Ambev | `/empresas/ambev.html` |
| 4 | Klabin | `/empresas/klabin.html` |
| 5 | Ultrapar | `/empresas/ultrapar.html` |
| 6 | Alpargatas | `/empresas/alpargatas.html` |
| 7 | Magazine Luiza | `/empresas/magalu.html` |

Os endereços curtos `/empresa1` a `/empresa7` também funcionam (redirecionam).

## Como funciona o salvamento

| Situação | O que acontece |
|---|---|
| Aluno digita | O texto fica como **rascunho** só no navegador dele, e o botão Salvar fica vermelho. |
| Aluno clica **Salvar** (ou Ctrl+Enter) | O bloco é gravado no banco. Todos veem "Salvo ✓ por Ana às 14:32". |
| Colega está com a página aberta | Recebe o texto em ~5 a 10 segundos, sem recarregar, e o bloco pisca em verde. |
| Colega estava editando o mesmo campo | O texto dele **não é apagado**. Aparece "⚠ Ana salvou outra versão", com o botão "Carregar versão do colega". |
| Duas pessoas salvam o mesmo campo | A segunda recebe uma confirmação antes de sobrescrever. Toda versão salva também vai para a tabela de histórico. |
| Sem internet ou banco fora do ar | O rascunho continua no navegador e a pessoa pode tentar salvar de novo. |
| Sem banco configurado | O site funciona como o original: salva só no navegador (aparece "Modo local"). |

No topo da página aparecem o estado da conexão ("Sincronizado") e o campo
**Seu nome**, que identifica quem salvou cada resposta.

**Turmas (opcional).** Para separar as respostas de duas turmas que analisam a mesma
empresa, use `?turma=nome` no link, por exemplo `/?turma=2026-1A`. A página de
entrada repassa esse parâmetro para os links das empresas. Sem o parâmetro, as
respostas vão para a turma `principal`.

---

## Configuração (uma vez só)

O banco é o **Upstash Redis do app de inglês** (Opção A do
[guia do banco compartilhado](docs/banco-de-dados-compartilhado.md)). Não existe tabela a
criar: a Monitoria só grava chaves que começam com `mon:`. O app de inglês só lê e escreve
`br:progress` e `br:progress:at`, então os dois não se encostam.

O token do Upstash dá acesso total ao banco, por isso **ele fica só no servidor** (funções em
`api/`), nunca no navegador. As funções só aceitam gravar nas 7 empresas, numa lista fixa de
campos e com textos de até 20 mil caracteres, sempre em chaves `mon:`.

### Vercel (sem copiar nenhuma chave)

O banco já está ligado à Vercel pela integração **Upstash for Redis** do app de inglês. Basta
conectar **o mesmo banco** ao projeto da Monitoria: a Vercel cria as variáveis sozinha, e
ninguém precisa ver nem colar token.

1. **Add New → Project**, importe este repositório. Escolha um **projeto novo**: não reaproveite o
   do app de inglês. Framework Preset: **Other**. O `vercel.json` já faz o resto.
2. Na Vercel, abra **Storage**, no menu do time. Clique no banco Upstash que o app de inglês usa,
   depois em **Connect Project**, e escolha o projeto da Monitoria.
   - Ambientes: Production e Preview, mais Development se quiser.
   - **Prefixo das variáveis** (*Custom Prefix*): use **`MONITORIA`**, como recomenda o guia. Outro
     prefixo também funciona: o código aceita `MONITORIA_*`, `STORAGE_*`, `KV_*` e `UPSTASH_REDIS_REST_*`.
3. Faça o **Redeploy** do projeto da Monitoria. Se a página da empresa mostrar **"Sincronizado"**
   no topo, está tudo certo.

⚠️ Conectar a um projeto novo **não altera** o projeto do app de inglês. **Não** clique em
*Disconnect*, *Delete* ou *Rotate* nesse banco, nem no projeto do app de inglês: isso apaga ou
quebra o progresso de inglês.

O código usa estas variáveis, todas criadas pela integração:

| Variável | Uso |
|---|---|
| `MONITORIA_KV_REST_API_URL` | endereço do banco (obrigatória) |
| `MONITORIA_KV_REST_API_TOKEN` | gravações (obrigatória) |
| `MONITORIA_KV_REST_API_READ_ONLY_TOKEN` | consultas, se existir: quem só lê não consegue escrever |
| `MONITORIA_KEY_PREFIX` | opcional, criada à mão: `mon:test:` em testes; vazio = `mon:` |

### Chaves gravadas no Redis

| Chave | Tipo | Conteúdo |
|---|---|---|
| `mon:resp:<empresa>:<turma>` | hash | campo do formulário → JSON `{v: texto, a: autor, t: horário ISO}` |
| `mon:hist:<empresa>:<turma>` | list | todas as versões salvas, as últimas 2000; JSON `{c, v, a, t}` |

Para recuperar uma versão sobrescrita: console da Upstash → Data Browser → `mon:hist:totvs:principal`.

### Consumo da cota grátis (dividida com o app de inglês)

As páginas abertas buscam novidades a cada 5 s, ou a cada 20 s se a pessoa ficar 10 min parada,
e param quando a aba está em segundo plano. A resposta fica **4 s em cache na CDN da Vercel**,
então o banco recebe no máximo ~1 leitura a cada 4 s **por empresa**, não por aluno. Numa aula
de 2 h com as 7 empresas abertas, isso dá no máximo ~13 mil comandos, mais ~3 por clique em
Salvar. Confira o limite atual do plano no console da Upstash.

---

## Estrutura

```
api/
  respostas.js            GET/POST das respostas (o único lugar que fala com o banco)
  resumo.js               progresso das empresas para a página de entrada
  _lib/kv.js              acesso ao Upstash: função k() monta TODAS as chaves (sempre mon:)
  _lib/regras.js          empresas, campos e limites aceitos
public/
  index.html              página de entrada
  empresas/*.html         uma página por empresa (dados do professor, intactos)
  assets/empresa.css      CSS original do professor
  assets/insper.css       tema Insper + blocos de pergunta/resposta (por cima do original)
  assets/empresa.js       motor original do professor + sincronização (final do arquivo)
  assets/empresas.js      lista de empresas da página de entrada (gerada)
originais/                HTML original do professor, como estava no Netlify
scripts/importar.py       gera public/empresas/*.html a partir de originais/
scripts/dev.mjs           servidor local (páginas + api/), com banco simulado ou real
scripts/fake-upstash.mjs  Upstash simulado em memória (desenvolvimento e testes)
tests/e2e.cjs             teste ponta a ponta, inclui a não-regressão do app de inglês
docs/                     guia do banco compartilhado com o app de inglês
```

### Quando o professor atualizar uma empresa

1. Salve o novo HTML do Netlify em `originais/empresaN.html`.
2. Rode `python3 scripts/importar.py`.
3. Faça commit e push. A Vercel publica sozinha.

Para incluir uma 8ª empresa, adicione a entrada em `SLUGS` no `scripts/importar.py` e a
chave dela (`meta.key`) em `EMPRESAS`, no arquivo `api/_lib/regras.js`.

### Rodar localmente

```bash
python3 scripts/importar.py
node scripts/dev.mjs          # http://localhost:8080 com banco SIMULADO em memória
node tests/e2e.cjs            # testes (precisa do Playwright)
```

Para testar contra o banco real, use o prefixo `mon:test:` (regra 5 do guia). Com a
[Vercel CLI](https://vercel.com/docs/cli), `vercel env pull .env.local` baixa as variáveis do
projeto sem você precisar vê-las. Depois acrescente `MONITORIA_KEY_PREFIX=mon:test:` e rode:

```bash
set -a; . ./.env.local; set +a; node scripts/dev.mjs
```
