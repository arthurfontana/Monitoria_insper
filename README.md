# Monitoria Insper · Racionalidade Financeira

Os 7 formulários de análise de empresas do professor
(`racionalidadefinanceiraempresa1..7.netlify.app`) agora têm:

- **Uma página de entrada** (`/`) com um card para cada empresa.
- **Respostas salvas num banco (Supabase)** e **compartilhadas em tempo real**: quando
  alguém clica em **Salvar** num campo, todos os colegas com a página aberta recebem
  o texto na hora, sem recarregar.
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
| Colega está com a página aberta | Recebe o texto em tempo real, e o bloco pisca em verde. |
| Colega estava editando o mesmo campo | O texto dele **não é apagado**. Aparece "⚠ Ana salvou outra versão", com o botão "Carregar versão do colega". |
| Duas pessoas salvam o mesmo campo | A segunda recebe uma confirmação antes de sobrescrever. Toda versão salva também vai para a tabela de histórico. |
| Sem internet ou banco fora do ar | O rascunho continua no navegador e a pessoa pode tentar salvar de novo. |
| Sem Supabase configurado | O site funciona como o original: salva só no navegador (aparece "Modo local"). |

No topo da página aparecem o estado da conexão ("Sincronizado · 3 online") e o campo
**Seu nome**, que identifica quem salvou cada resposta.

**Turmas (opcional).** Para separar as respostas de duas turmas que analisam a mesma
empresa, use `?turma=nome` no link, por exemplo `/?turma=2026-1A`. A página de
entrada repassa esse parâmetro para os links das empresas. Sem o parâmetro, as
respostas vão para a turma `principal`.

---

## Configuração (uma vez só)

### 1. Supabase: criar as tabelas

Dá para usar **o mesmo projeto Supabase de outro app**, como o app de inglês. O
script só cria objetos novos com o prefixo `monitoria_` e não mexe em nada que já existe.

1. Abra o projeto no Supabase e vá em **SQL Editor → New query**.
2. Cole o conteúdo de [`supabase/schema.sql`](supabase/schema.sql) e clique em **Run**.
3. Em **Project Settings → API** (ou **API Keys**), copie:
   - a **Project URL**, no formato `https://xxxx.supabase.co`;
   - a chave **anon public** ou **publishable** (`sb_publishable_…`).
   ⚠️ **Nunca** use a chave `service_role` ou `secret`. O build recusa essas chaves.

O que o script cria:

- `monitoria_respostas`: a resposta atual de cada campo;
- `monitoria_respostas_historico`: todas as versões já salvas, para recuperar algo sobrescrito;
- as regras de segurança (RLS): a chave pública só **lê, insere e atualiza** respostas
  das 7 empresas, não apaga nada e não lê o histórico;
- a publicação no Realtime.

### 2. Vercel: publicar

1. **Add New → Project**, importe este repositório do GitHub.
2. Framework Preset: **Other**. O `vercel.json` já define o build (`node scripts/build-config.mjs`)
   e a pasta publicada (`public`).
3. Em **Settings → Environment Variables**, adicione:
   - `SUPABASE_URL`: a Project URL;
   - `SUPABASE_ANON_KEY`: a chave anon ou publishable;
   - `MONITORIA_TURMA` (opcional): a turma padrão.

   Os nomes `NEXT_PUBLIC_SUPABASE_URL`, `VITE_SUPABASE_URL` e equivalentes também
   são aceitos, caso queira copiar as variáveis de outro projeto.
4. Faça o deploy. Se a página da empresa mostrar **"Sincronizado"** no topo, está tudo certo.

> Se alterar as variáveis depois, faça um **Redeploy**: o `config.js` é gerado no build.

---

## Estrutura

```
public/
  index.html              página de entrada
  empresas/*.html         uma página por empresa (dados do professor, intactos)
  assets/empresa.css      CSS original do professor
  assets/insper.css       tema Insper + blocos de pergunta/resposta (por cima do original)
  assets/empresa.js       motor original do professor + sincronização (final do arquivo)
  assets/empresas.js      lista de empresas da página de entrada (gerada)
originais/                HTML original do professor, como estava no Netlify
scripts/importar.py       gera public/empresas/*.html a partir de originais/
scripts/build-config.mjs  gera public/config.js com as variáveis da Vercel
supabase/schema.sql       tabelas, segurança e realtime
tests/                    teste ponta a ponta com Supabase simulado
```

### Quando o professor atualizar uma empresa

1. Salve o novo HTML do Netlify em `originais/empresaN.html`.
2. Rode `python3 scripts/importar.py`.
3. Faça commit e push. A Vercel publica sozinha.

Para incluir uma 8ª empresa, adicione a entrada em `SLUGS` no `scripts/importar.py` e a
chave dela (`meta.key`) na lista de empresas permitidas do `supabase/schema.sql`.

### Rodar localmente

```bash
python3 scripts/importar.py
SUPABASE_URL=... SUPABASE_ANON_KEY=... node scripts/build-config.mjs   # sem as variáveis, roda em modo local
python3 -m http.server -d public 8080                                  # abra http://localhost:8080
node tests/e2e.cjs                                                      # testes (precisa do Playwright)
```

### Consultas úteis para o professor

Estão no final do [`supabase/schema.sql`](supabase/schema.sql): ver as respostas de uma
empresa, recuperar uma versão antiga e zerar uma turma.
