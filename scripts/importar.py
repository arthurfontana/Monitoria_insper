#!/usr/bin/env python3
"""Importa as páginas do professor (as do Netlify) para este projeto.

Cada página original traz os dados da empresa num único bloco
`window.__APP__ = {...}`. Este script copia esse bloco, sem alterar nada,
para `public/empresas/<slug>.html`, que usa o motor compartilhado
(`public/assets/empresa.js` e `empresa.css`). Também gera
`public/assets/empresas.js`, a lista usada pela página de entrada.

Uso (com as páginas salvas em originais/empresa1.html ... empresa7.html):

    python3 scripts/importar.py

Para atualizar uma empresa, salve a nova versão do HTML do professor em
`originais/empresaN.html` e rode o script de novo.
"""
import html
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ORIG = ROOT / "originais"
OUT = ROOT / "public" / "empresas"

# ordem = número do site do professor (racionalidadefinanceiraempresaN)
SLUGS = {
    1: "totvs",
    2: "casas-bahia",
    3: "ambev",
    4: "klabin",
    5: "ultrapar",
    6: "alpargatas",
    7: "magalu",
}

TEMPLATE = """<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>{title}</title>
<link rel="icon" href="../assets/favicon.svg" type="image/svg+xml"/>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600;700&family=IBM+Plex+Sans+Condensed:wght@500;600;700&family=IBM+Plex+Mono:wght@400;500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="../assets/empresa.css"/>
<link rel="stylesheet" href="../assets/insper.css"/>
</head>
<body>
<header class="topbar">
 <a class="brandmark" href="../" title="Voltar para a lista de empresas">
  <span class="logo">Insper</span>
  <span class="bm-txt">
   <span class="k">Comitê de Investimento</span>
   <span class="t">Ciclo da Racionalidade Financeira · M1–M8</span>
  </span>
 </a>
 <div class="tb-actions">
  <span class="sync" id="syncState" title="Estado da sincronização"><i></i><b>Conectando…</b></span>
  <label class="who" title="Seu nome aparece para os colegas quando você salva">Seu nome
   <input id="autor" maxlength="60" placeholder="ex.: Ana" autocomplete="name"/></label>
  <button id="btnPrint" title="Gerar PDF do memorando">PDF</button>
  <button id="btnExport" title="Exportar as notas do grupo">Exportar</button>
  <button id="btnClear" title="Descartar as alterações que você ainda não salvou">Descartar rascunhos</button>
 </div>
 <div class="co">
  <span class="n" id="coName">—</span>
  <span class="m" id="coMeta">—</span>
 </div>
 <span class="yrbadge" id="yrBadge">—</span>
</header>

<nav class="mobnav" id="mobnav"></nav>

<div class="wrap">
 <aside class="spine">
  <a class="back" href="../">← Todas as empresas</a>
  <p class="lead">Percurso</p>
  <div class="rail" id="rail"><div class="railfill" id="railfill"></div></div>
 </aside>
 <main id="main"></main>
</div>
<div class="wrap"><div class="spine"></div><footer class="footer" id="footnote"></footer></div>
<div class="toast" id="toast" role="status" aria-live="polite"></div>

<script>
{app_line}
</script>
<script src="../config.js"></script>
<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js"></script>
<script src="../assets/empresa.js"></script>
</body>
</html>
"""


def main() -> int:
    OUT.mkdir(parents=True, exist_ok=True)
    manifest = []
    for n, slug in SLUGS.items():
        src = ORIG / f"empresa{n}.html"
        if not src.exists():
            print(f"faltando: {src}", file=sys.stderr)
            return 1
        text = src.read_text(encoding="utf-8")
        m = re.search(r"^window\.__APP__ = .*$", text, re.M)
        if not m:
            print(f"bloco window.__APP__ não encontrado em {src}", file=sys.stderr)
            return 1
        app_line = m.group(0)
        data = json.loads(app_line[len("window.__APP__ = "):].rstrip().rstrip(";"))
        meta = data["meta"]
        title = html.escape(f"{meta['name']} · Racionalidade Financeira M1–M8")
        (OUT / f"{slug}.html").write_text(
            TEMPLATE.replace("{title}", title).replace("{app_line}", app_line),
            encoding="utf-8",
        )
        years = data["data"]["years"]
        manifest.append({
            "n": n,
            "slug": slug,
            "key": meta["key"],
            "name": meta["name"],
            "ticker": meta["ticker"],
            "setor": meta["setor"],
            "descricao": meta["descricao"],
            "anos": f"{years[0]}–{years[-1]}",
        })
        print(f"ok  {n} → empresas/{slug}.html  ({meta['name']})")
    (ROOT / "public" / "assets" / "empresas.js").write_text(
        "// Gerado por scripts/importar.py — não edite à mão.\nwindow.EMPRESAS = "
        + json.dumps(manifest, ensure_ascii=False, indent=1)
        + ";\n",
        encoding="utf-8",
    )
    print("ok  assets/empresas.js")
    return 0


if __name__ == "__main__":
    sys.exit(main())
