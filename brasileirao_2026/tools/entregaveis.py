#!/usr/bin/env python3
"""Gera os textos de entrega a partir dos dados do projeto (nada digitado à mão):
  entrega/ROTEIRO_COMPLETO.md        narração integral, por capítulo, com o tempo de cada capítulo no vídeo
  entrega/ROTEIRO_COM_MARCADORES.md  o mesmo texto com os marcadores visuais [[...]] que montam as cenas
  entrega/YOUTUBE.md                 título, descrição, capítulos com tempo e tags
  entrega/FONTES_E_CREDITOS.md       fontes de cada dado, licença de cada imagem, escudos, voz, trilha, mapa, fontes
  entrega/licencas_imagens.json      registro estruturado das imagens (origem, autor, licença, onde aparece)
  entrega/MINIATURAS.md              as três miniaturas: avaliação, escolhida, créditos, licenças e retoques
Uso: python3 tools/entregaveis.py   (depois de tools/montar.py)"""
import json
import os
import re
import shutil

RAIZ = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
ENT = os.path.join(RAIZ, "entrega")
_tl = open(os.path.join(RAIZ, "src", "timeline.js"), encoding="utf-8").read()
TL = json.loads(_tl[_tl.index("{"):_tl.rstrip().rstrip(";").rindex("}") + 1])
_d = open(os.path.join(RAIZ, "src", "dados.js"), encoding="utf-8").read()
DADOS = json.loads(_d[_d.index("{"):_d.rstrip().rstrip(";").rindex("}") + 1])
NARR = json.load(open(os.path.join(RAIZ, "dados", "narracao.json"), encoding="utf-8"))
PESQ = json.load(open(os.path.join(RAIZ, "dados", "pesquisa_verificada.json"), encoding="utf-8"))
CRED = json.load(open(os.path.join(RAIZ, "dados", "creditos_imagens.json"), encoding="utf-8"))
# a API do Commons passou a anexar ?utm_source=... às URLs: o registro guarda o endereço limpo
CRED = {k: {kk: (vv.split("?utm_")[0] if isinstance(vv, str) and vv.startswith("http") else vv) for kk, vv in v.items()}
        for k, v in CRED.items()}
ESC = json.load(open(os.path.join(RAIZ, "dados", "creditos_escudos.json"), encoding="utf-8"))
PLANO = json.load(open(os.path.join(RAIZ, "build", "plano_audio.json"), encoding="utf-8"))
MARC = re.compile(r"\[\[[^\]]*\]\]\s*")


def hms(t):
    t = int(t)
    return f"{t // 3600}:{t % 3600 // 60:02d}:{t % 60:02d}" if t >= 3600 else f"{t // 60}:{t % 60:02d}"


def titulo_cap(c):
    if c["clube"]:
        cl = DADOS["clubes"][c["clube"]]
        return f"{cl['pos']}º {cl['nome']}"
    return {"c00": "Abertura", "c22": "De olho em 2027 (o definido e as projeções)", "c23": "Fim"}.get(c["id"], c["titulo"])


def roteiro():
    caps = {c["id"]: c for c in TL["capitulos"]}
    out = ["# Brasileirão 2026: a história completa dos 20 clubes", "",
           f"Roteiro integral da narração. Data de referência dos dados: {PESQ.get('data_referencia', '4/12/2026')}.",
           "Os tempos indicam onde cada capítulo começa no vídeo final.", ""]
    total = 0
    for c in NARR["capitulos"]:
        txt = MARC.sub("", c["texto"]).strip()
        total += len(txt.split())
        out += [f"## {hms(caps[c['id']]['t0'])} · {titulo_cap(c)}", ""]
        out += [p.strip() + "\n" for p in txt.split("\n") if p.strip()]
    out += ["", f"_{total} palavras de narração._", ""]
    open(os.path.join(ENT, "ROTEIRO_COMPLETO.md"), "w", encoding="utf-8").write("\n".join(out))
    shutil.copy(os.path.join(RAIZ, "dados", "roteiro.md"), os.path.join(ENT, "ROTEIRO_COM_MARCADORES.md"))
    return total


RECUSADAS = json.load(open(os.path.join(RAIZ, "dados", "fotos_recusadas.json"), encoding="utf-8")) \
    if os.path.exists(os.path.join(RAIZ, "dados", "fotos_recusadas.json")) else {}


def recusadas_md():
    if not RECUSADAS:
        return ""
    ls = [f"- `{k}` ([{v['titulo_commons']}]({v['pagina']})): {v['motivo']}" for k, v in RECUSADAS.items()]
    return "**Fotos baixadas e depois recusadas na conferência de licença (não aparecem no vídeo nem na miniatura):**\n" + "\n".join(ls) + "\n"


# ------------------------------------------------------------------------------------------ miniaturas
CMIN = json.load(open(os.path.join(RAIZ, "dados", "creditos_miniatura.json"), encoding="utf-8"))
ESCOLHIDA = 3
# peça: (arquivo, registro de créditos, versões, retoques)
PECAS_MINI = [
    ("Troféu do Brasileirão", "trofeu_brasileirao.jpg", CMIN, "V1, V2, V3",
     "recorte do fundo; borda da asa direita refeita (o recorte saía serrilhado); gravação \"Betano\" da base apagada "
     "(a gravação \"BRASILEIRÃO\" fica); contraste e brilho. É o exemplar de 2024 exposto no Botafogo: mesmo modelo de taça."),
    ("Pedro (Flamengo)", "pedro.png", None, "V1, V2, V3",
     "recorte do fundo; logotipo de aposta da camisa (FLABET) apagado com o próprio tecido; cor e luz de recorte"),
    ("Jhon Arias (Palmeiras)", "arias_2026.jpg", CMIN, "V1, V2, V3",
     "recorte do fundo; logotipo de aposta da camisa (sportingbet) apagado com o próprio tecido; cor e luz de recorte"),
    ("Ramón Sosa (Palmeiras)", "sosa_2026_b.jpg", CMIN, "V1, V2, V3",
     "recorte do fundo (pela cor do gramado); logotipo de aposta (sportingbet) apagado com o próprio tecido; cor, luz e desfoque de profundidade"),
    ("Neymar (Santos)", "neymar_novorizontino.jpg", CMIN, "V1, V2, V3",
     "recorte do fundo; logotipo de aposta (Blaze) apagado com o próprio tecido; cor, luz e desfoque de profundidade"),
    ("Estádio lotado (Couto Pereira)", "couto_pereira.jpg", None, "V1, V3",
     "desfoque, brilho, saturação e luzes coloridas por cima"),
    ("Estádio lotado (Arena Corinthians)", "neo_quimica.jpg", None, "V2",
     "desfoque, brilho, saturação e luzes coloridas por cima"),
]


def creditos_miniatura(curto=False):
    out = []
    for nome, arq, reg, onde, ret in PECAS_MINI:
        c = (reg or CRED).get(arq, {})
        aut = (c.get("autor") or "autor não informado").replace("|", "/")
        if curto:
            out.append(f"{nome}: {aut}, {c.get('licenca', '')}, Wikimedia Commons")
        else:
            out.append(f"| {nome} | [{c.get('titulo', '')}]({c.get('pagina', '')}) | {aut[:60]} | "
                       f"[{c.get('licenca', '')}]({c.get('licenca_url', '')}) | {str(c.get('data', ''))[:10]} | {onde} | {ret} |")
    return out


def miniaturas():
    esc = []
    for s in ("FLA", "PAL", "CRU", "SAN"):
        e = ESC[s]
        esc.append(f"| {DADOS['clubes'][s]['nome']} | [{e.get('titulo', '')}]({str(e.get('pagina', '')).split('?')[0]}) | {e.get('licenca', '')} |")
    txt = f"""# Miniaturas do YouTube: BRASILEIRÃO 2026 / O ANO DA LOUCURA

Três versões em 1280 × 720 (PNG), desenhadas em 2560 × 1440 e reduzidas com filtro lanczos:
`MINIATURA_V1.png`, `MINIATURA_V2.png`, `MINIATURA_V3.png`. A escolhida também está como `MINIATURA_YOUTUBE.png`.
Tudo é fotografia real com licença livre (Wikimedia Commons), recortada e tratada; luz, raios, faixas e tipografia são
desenhados (`src/miniaturas.html`). Nenhuma imagem gerada por inteligência artificial.

## As três versões
- **V1 · pôster clássico**: troféu no centro, Pedro e Arias na frente, Neymar e Sosa atrás, quatro escudos em cima, título embaixo.
- **V2 · editorial**: título gigante em duas linhas à esquerda; à direita o troféu entre Pedro e Arias, com Sosa e Neymar atrás.
- **V3 · confronto**: título em cima, Pedro e Arias em close nas bordas, troféu no centro entre os dois, Neymar e Sosa ao lado da taça, faixa embaixo.

## Avaliação: a de maior impacto é a V{ESCOLHIDA}
Conferidas em 1280 × 720, 320 × 180 (celular) e 168 × 94 (lista lateral).
- **V3 (escolhida)**: tem os maiores rostos (Pedro e Arias de rosto inteiro, cada um com cerca de um terço da altura). É o que
  ainda se reconhece em 168 × 94, e rosto é o que mais prende o olhar numa miniatura. O troféu fica exatamente entre os dois
  olhares, o que dá a tensão de confronto. O título, em largura total no topo, é a primeira coisa lida. As três luzes
  (vermelha, dourada e azul) aparecem mais fortes, e a faixa vermelha embaixo fecha a composição. O canto inferior direito, onde o
  YouTube põe a duração do vídeo, só tem um escudo, nada essencial.
- **V1**: a mais equilibrada e simétrica, com o maior título. Os rostos são menores, então perde força no celular, e o "2026"
  fica no canto inferior direito, embaixo do selo de duração do YouTube.
- **V2**: o texto mais legível das três (o "2026" gigante). A metade com imagem fica apertada, com cinco elementos em pouco mais
  de meia tela: o troféu aparece menor, e Sosa e Neymar ficam pequenos.

## Créditos e licenças das fotos
| Elemento | Arquivo no Commons | Autor | Licença | Data | Versões | Retoques |
|---|---|---|---|---|---|---|
{chr(10).join(creditos_miniatura())}

Os logotipos de casas de apostas foram apagados das camisas e do troféu porque o vídeo trata as apostas de forma
jornalística e não pode anunciar nenhuma delas. Rostos, escudos dos clubes, números e cores não foram alterados.
A montagem junta jogadores fotografados em jogos diferentes: é um pôster, não o registro de um momento real.

**Licença das miniaturas:** como adaptam fotos CC BY-SA, as miniaturas ficam sob CC BY-SA 4.0. As demais fotos (CC BY 4.0 e CC0)
são compatíveis. Para cumprir a atribuição, cole na descrição do vídeo:

> Miniatura: {"; ".join(creditos_miniatura(curto=True))}. Fotos recortadas e tratadas; logotipos de apostas removidos. Miniatura sob CC BY-SA 4.0.

## Escudos
Banco do projeto (`assets/escudos/`), na proporção original, sem recolorir nem deformar; só sombra e halo atrás.

| Clube | Arquivo no Commons | Licença |
|---|---|---|
{chr(10).join(esc)}

## Tipografia
Barlow Condensed 900 e 900 itálico (SIL Open Font License, `assets/fonts/LICENSE-BarlowCondensed.txt`).

## Limitações (o que não foi possível e por quê)
- **Referência do YouTube** (youtube.com/watch?v=Z8wzAiDhvrQ): a rede deste ambiente bloqueia youtube.com e i.ytimg.com, então
  a miniatura de referência não pôde ser vista. A composição segue a descrição escrita do pedido.
- **Comemoração**: o Commons não tem, com licença livre, foto de comemoração dos protagonistas de 2026 em resolução útil (as de
  Neymar comemorando foram tiradas da arquibancada, de longe). As expressões usadas são de tensão e concentração.
- **Kaio Jorge** foi retirado: a única foto dele no Commons tem licença não verificável (crédito a um site de emissora). Saiu
  também do documentário. Detalhes em `FONTES_E_CREDITOS.md`.
- **Cruzeiro (3º colocado)** aparece só pelo escudo: não há no Commons foto livre de jogador do Cruzeiro de 2025–2026.
  O quarto jogador é Ramón Sosa, autor do gol do título da Libertadores 2026 (Palmeiras).
- **Samuel Lino** (craque do campeonato) só tem foto livre com a camisa do Atlético de Madrid. Não foi usado para não mostrar o
  clube errado.
- **Neymar**: a foto livre de 2025 é de longe. Por isso ele fica em segundo plano, um pouco desfocado.

## Como refazer
```
python3 tools/miniaturas_preparar.py [--refazer]   # recortes e retoques em build/miniatura/
node tools/miniaturas.js                           # V1, V2, V3 + MINIATURA_YOUTUBE.png (= V{ESCOLHIDA})
```
"""
    open(os.path.join(ENT, "MINIATURAS.md"), "w", encoding="utf-8").write(txt)


def youtube():
    caps = [(c["t0"], titulo_cap(c)) for c in TL["capitulos"]]
    caps[0] = (0, caps[0][1])
    linhas = [f"{hms(t)} {s}" for t, s in caps]
    camp = DADOS["tabela"][0]
    texto = f"""# YouTube

## Título
Brasileirão 2026: a história completa dos 20 clubes, do último ao campeão

Alternativas:
- O Brasileirão 2026 explicado: os 20 clubes, um por um
- Brasileirão 2026: o que aconteceu com cada um dos 20 clubes

## Descrição
O Flamengo foi campeão brasileiro de 2026 com {camp['pts']} pontos, o Palmeiras ganhou a Libertadores e quatro clubes caíram, entre eles o campeão de 2024. Neste documentário analisamos cada um dos 20 clubes da Série A, do 20º ao 1º lugar: expectativas, elencos, contratações, técnicos, melhores e piores momentos, números e o que cada um leva para 2027.

Os dados vêm da CBF (classificação e os 380 resultados oficiais) e da imprensa esportiva citada na tela. Recortes como turno, returno, mandante, visitante e sequências são contas nossas a partir dos resultados oficiais. No capítulo sobre 2027, o que é projeção aparece marcado como projeção: é análise, não previsão.

Sobre apostas: o documentário trata a Medida Provisória 1.394/2026 e a dependência dos clubes em relação às casas de apostas de forma jornalística. Não há patrocínio, código promocional nem incentivo a apostar.

Capítulos
{chr(10).join(linhas)}

Fontes, licenças das fotos e créditos completos: ver FONTES_E_CREDITOS.md (anexo à publicação).
Fotos: Wikimedia Commons, com licenças livres e autor creditado na tela. Escudos: marcas dos respectivos clubes, uso editorial sem alteração.
Miniatura: {"; ".join(creditos_miniatura(curto=True))}. Fotos recortadas e tratadas; logotipos de apostas removidos. Miniatura sob CC BY-SA 4.0. Trilha e efeitos: compostos para este vídeo. Nenhuma imagem foi gerada por inteligência artificial.

## Tags
Brasileirão 2026, Série A 2026, Campeonato Brasileiro 2026, Flamengo campeão 2026, Palmeiras Libertadores 2026, rebaixados 2026, Cruzeiro 2026, Botafogo rebaixado, documentário futebol, análise Brasileirão, tabela Brasileirão 2026, 2027

## Capítulos (para colar)
{chr(10).join(linhas)}
"""
    open(os.path.join(ENT, "YOUTUBE.md"), "w", encoding="utf-8").write(texto)
    return linhas


def imagens_usadas():
    onde = {}
    for p in TL["planos"]:
        cap = p["cap"]
        for k in [p.get("img")] + list(p.get("fotos") or []):
            if k:
                onde.setdefault(k, set()).add(cap)
    for s, ts in DADOS["tecnicos"].items():
        for t in ts:
            if t.get("foto"):
                caps = [c["id"] for c in TL["capitulos"] if c["clube"] == s]
                onde.setdefault(t["foto"], set()).update(caps)
    return {k: sorted(v) for k, v in onde.items()}


def fontes_e_creditos():
    onde = imagens_usadas()
    reg, linhas_img, faltando = [], [], []
    for arq in sorted(onde):
        c = CRED.get(arq)
        if not c or not os.path.exists(os.path.join(RAIZ, "assets", "fotos", arq)):
            faltando.append(arq)
            continue
        legenda = DADOS["legendas"].get(arq, "")
        reg.append({"arquivo": arq, "titulo_commons": c.get("titulo"), "pagina": c.get("pagina"), "autor": c.get("autor"),
                    "licenca": c.get("licenca"), "licenca_url": c.get("licenca_url"), "data": c.get("data"),
                    "descricao": c.get("descricao"), "legenda_no_video": legenda, "capitulos": onde[arq],
                    "observacao": c.get("reaproveitada_de", "")})
        autor = (c.get("autor") or "autor não informado").replace("|", "/")
        linhas_img.append(f"| {arq} | [{c.get('titulo', '')}]({c.get('pagina', '')}) | {autor[:80]} | {c.get('licenca', '')} | {', '.join(onde[arq])} |")
    json.dump(reg, open(os.path.join(ENT, "licencas_imagens.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    esc = []
    for s in sorted(ESC):
        e = ESC[s]
        lic = e.get("licenca", "")
        obs = "não livre: marca registrada, uso editorial sem alteração" if "restrit" in lic.lower() or "non-free" in lic.lower() or "fair" in lic.lower() else "logotipo simples (domínio público no Commons); marca registrada do clube"
        esc.append(f"| {DADOS['clubes'][s]['nome']} | [{e.get('titulo', '')}]({e.get('pagina', '')}) | {lic} | {obs} |")
    fontes = PESQ.get("fontes", {})
    usados = set(DADOS["fontes"])
    fl = [f"- `{k}`: {v}" for k, v in fontes.items() if k in usados] + [f"- `{k}`: {v}" for k, v in fontes.items() if k not in usados]
    txt = f"""# Fontes e créditos

Documentário: **Brasileirão 2026: a história completa dos 20 clubes**. Data de referência: {PESQ.get('data_referencia', '4/12/2026')}.

## Método
- Classificação, pontos, vitórias, gols, cartões e os 380 resultados: CBF (cópias das páginas em `fontes_brutas/`).
- Posição rodada a rodada, turno e returno, mandante e visitante, sequências, confrontos com os 4 primeiros e com os 4 rebaixados: **cálculo nosso** a partir dos resultados oficiais da CBF (`tools/analisar.py`). Na tela aparecem como "cálculo nosso".
- Campanhas de técnicos: períodos da imprensa e da Wikipédia; o retrospecto só aparece na tela quando confere com os jogos (interinos e períodos sem fonte firme mostram só o número de jogos).
- Capítulo de 2027: o que já está definido (vagas, rebaixados, técnicos anunciados) vem das fontes abaixo; o resto é **projeção nossa**, marcada na tela com o selo "PROJEÇÃO · ANÁLISE NOSSA".
- Nenhum número foi inventado ou arredondado para a animação. Onde as fontes divergem, o vídeo diz (ex.: gols de Kaio Jorge: 16 pelos nossos dados, 17 pela CBF).
- Apostas: tratamento jornalístico da MP 1.394/2026. Sem patrocínio, sem código promocional, sem incentivo.

## Fontes dos dados
{chr(10).join(fl)}

## Imagens (Wikimedia Commons, licenças livres)
Cada foto aparece com autor e licença na tela. Fotos antigas ou de outra fase da carreira têm o ano na tela (ex.: "foto de 2015").
Nenhuma foto é de transmissão esportiva, e nenhuma imagem foi gerada por inteligência artificial.

| Arquivo | Página no Commons | Autor | Licença | Capítulos |
|---|---|---|---|---|
{chr(10).join(linhas_img)}
{('' if not faltando else chr(10) + '**Imagens previstas que não foram usadas (download indisponível):** ' + ', '.join(faltando) + chr(10))}
{recusadas_md()}
## Escudos (banco `assets/escudos/`)
Desenhados sempre na proporção original, sem recolorir nem deformar. Clubes estrangeiros aparecem só com o nome (não inventamos escudos).

| Clube | Arquivo | Licença no Commons | Observação |
|---|---|---|---|
{chr(10).join(esc)}

## Narração
Voz neural `en-US-BrianMultilingualNeural` (Microsoft Edge, via edge-tts), velocidade +5%, a mesma do documentário do Cruzeiro. Sem ElevenLabs e sem serviço pago.

## Trilha e efeitos
Compostos para este vídeo por síntese (`tools/sintese.py`, `tools/mixar.py`): nenhuma música ou efeito de terceiros. Mix a -14 LUFS.

## Mapa e tipografia
- Contorno do Brasil: Natural Earth (domínio público).
- Fontes: Barlow Condensed e Inter (SIL Open Font License), em `assets/fonts/`.
"""
    open(os.path.join(ENT, "FONTES_E_CREDITOS.md"), "w", encoding="utf-8").write(txt)
    return len(reg), faltando


if __name__ == "__main__":
    os.makedirs(ENT, exist_ok=True)
    n = roteiro()
    caps = youtube()
    miniaturas()
    ni, falt = fontes_e_creditos()
    print(f"roteiro: {n} palavras · {len(caps)} capítulos no YouTube · {ni} imagens registradas · faltando: {falt or 'nenhuma'}")
