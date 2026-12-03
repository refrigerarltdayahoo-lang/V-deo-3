"""Estilos salvos: um jeito de editar guardado em estilos/<nome>.json e reaplicado em qualquer projeto.

No projeto: "estilo": "reels_falado". O estilo entra como padrão e o projeto sempre manda
(o que estiver escrito no projeto vence). Um estilo pode ter:

  "saida":          padrões da saída (formato, qualidade, tratar_voz...)
  "clipe":          padrões de todo clipe (marca_dagua, enquadrar...)
  "cortes":         jump cut automático: {"cortar_pausas": true, "pausa_minima": 0.3, "folga": 0.08,
                    "zoom_alternado": [1.0, 1.12], "zoom_lento": 0.03, "ancora_zoom": [0.5, 0.33]}
  "legendas":       padrões das legendas (automatico, estilo, correcoes)
  "sobreposicoes":  padrões de cada sobreposição (animacao, som, posicao...)
  "textos":         padrões de cada texto
  "audios":         sons/música que todo vídeo do estilo leva

Nos clipes, além do normal:
  "cortar_pausas": true/false        liga/desliga o jump cut naquele clipe
  "remover_falas": ["ensinar, a"]    tira gaguejadas/repetições pela frase (dentro do trecho do clipe)
  "remover": [[12.5, 13.1]]          tira trechos do arquivo original (segundos)
"""

from __future__ import annotations

import copy
import json
import os

from .util import ErroProjeto, numero, tempo

PASTA_ESTILOS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "estilos")


def carregar_estilo(nome: str, base: str) -> dict:
    candidatos = [os.path.join(base, nome), os.path.join(PASTA_ESTILOS, nome),
                  os.path.join(PASTA_ESTILOS, nome + ".json")]
    for c in candidatos:
        if os.path.isfile(c):
            with open(c, encoding="utf-8") as f:
                try:
                    return json.load(f)
                except json.JSONDecodeError as e:
                    raise ErroProjeto(f"estilo {c}: JSON inválido na linha {e.lineno}: {e.msg}") from None
    existentes = sorted(x[:-5] for x in os.listdir(PASTA_ESTILOS) if x.endswith(".json")) \
        if os.path.isdir(PASTA_ESTILOS) else []
    raise ErroProjeto(f"estilo {nome!r} não existe. Estilos salvos: {', '.join(existentes) or 'nenhum'}")


def _mesclar(padrao, proprio):
    """Dicionários se misturam (o do projeto vence); o resto, o do projeto substitui."""
    if isinstance(padrao, dict) and isinstance(proprio, dict):
        r = copy.deepcopy(padrao)
        for k, v in proprio.items():
            r[k] = _mesclar(r.get(k), v) if k in r else copy.deepcopy(v)
        return r
    return copy.deepcopy(proprio)


def aplicar_estilo(dados: dict, base: str) -> dict:
    est = carregar_estilo(str(dados["estilo"]), base)
    d = {k: v for k, v in dados.items() if k != "estilo"}
    d["saida"] = _mesclar(est.get("saida", {}), d.get("saida", {}))
    if est.get("legendas") is not None and d.get("legendas") is not False:
        d["legendas"] = _mesclar(est["legendas"], d.get("legendas") or {})
    elif d.get("legendas") is False:
        d.pop("legendas")
    for chave in ("sobreposicoes", "textos"):
        if est.get(chave) and d.get(chave):
            d[chave] = [_mesclar(est[chave], item) for item in d[chave]]
    if est.get("graficos") or d.get("graficos"):
        d["graficos"] = _mesclar(est.get("graficos", {}), d.get("graficos", {}))
    if est.get("audios"):
        d["audios"] = copy.deepcopy(est["audios"]) + list(d.get("audios", []))
    padrao_clipe = est.get("clipe", {})
    cortes = est.get("cortes", {})
    clipes = []
    for i, c in enumerate(d.get("clipes", [])):
        if isinstance(c, str):
            c = {"arquivo": c}
        c = _mesclar(padrao_clipe, c)
        clipes += _expandir_clipe(c, i, cortes, base)
    d["clipes"] = clipes
    return d


# --------------------------------------------------------------------------- jump cut

def _dividir_por_frases(ilhas, palavras, passo: float):
    """Divide trechos longos de fala corrida em fronteiras de palavra (para trocar o zoom).

    Prefere pausinhas e fim de frase perto de cada 'passo' segundos; não tira tempo nenhum.
    """
    novas = []
    for a, b in ilhas:
        if b - a < passo * 1.5:
            novas.append((a, b))
            continue
        fronteiras = []
        for k in range(len(palavras) - 1):
            p, q = palavras[k], palavras[k + 1]
            if a + 1.0 < p.fim < b - 1.0 and q.inicio >= p.fim - 0.01:
                bonus = 0.6 if p.texto[-1:] in ".!?,;:" else 0.0
                fronteiras.append(((p.fim + q.inicio) / 2, min(0.3, q.inicio - p.fim) + bonus))
        inicio = a
        alvo = a + passo
        while alvo < b - passo * 0.6 and fronteiras:
            candidatas = [(abs(t - alvo) - nota, t) for t, nota in fronteiras if t - inicio >= 1.2 and b - t >= 1.2]
            candidatas = [x for x in candidatas if x[0] < 1.4]
            if not candidatas:
                break
            _, t = min(candidatas)
            novas.append((inicio, round(t, 3)))
            inicio = round(t, 3)
            alvo = t + passo
        novas.append((inicio, b))
    return novas




def _expandir_clipe(c: dict, i: int, cortes: dict, base: str) -> list[dict]:
    onde = f"clipes[{i}]"
    cortar = c.pop("cortar_pausas", cortes.get("cortar_pausas", False))
    remover = c.pop("remover", [])
    remover_falas = c.pop("remover_falas", [])
    if not cortar and not remover and not remover_falas:
        return [c]
    from . import fala
    from .midia import sondar
    caminho = os.path.normpath(os.path.join(base, os.path.expanduser(c["arquivo"])))
    info = sondar(caminho)
    m = fala.mapa(caminho)
    if m is None or info.eh_imagem:
        return [c]
    ini = tempo(c.get("inicio", 0), f"{onde}.inicio") or 0.0
    fim = tempo(c.get("fim"), f"{onde}.fim")
    if c.get("de_fala") or c.get("ate_fala"):
        a, b, _ = m.trecho_da_frase(c.get("de_fala") or c.get("ate_fala"),
                                    tempo(c.get("depois_de", -1), f"{onde}.depois_de"),
                                    ate_frase=c.get("ate_fala") if c.get("de_fala") else None)
        ini = a if c.get("de_fala") else ini
        fim = b if (c.get("ate_fala") or fim is None) else fim
    fim = info.duracao if fim is None else fim

    # trechos com voz (o detector de voz manda), com uma folga em volta de cada fala
    pausa = numero(cortes.get("pausa_minima", 0.3), "estilo.cortes.pausa_minima", 0.05, 5)
    folga = numero(cortes.get("folga", 0.08), "estilo.cortes.folga", 0, 1)
    if cortar:
        ilhas: list[list[float]] = []
        for a, b in m.voz:
            if b <= ini or a >= fim:
                continue
            a, b = max(a, ini), min(b, fim)
            if ilhas and a - ilhas[-1][1] < pausa:
                ilhas[-1][1] = b
            else:
                ilhas.append([a, b])
        for k, ilha in enumerate(ilhas):
            antes = ilhas[k - 1][1] if k else ini
            depois = ilhas[k + 1][0] if k + 1 < len(ilhas) else fim
            ilha[0] = max(antes + (ilha[0] - antes) / 2, ilha[0] - folga, ini)
            ilha[1] = min(depois - (depois - ilha[1]) / 2, ilha[1] + folga, fim)
    else:
        ilhas = [[ini, fim]]

    # tira o que foi pedido (gaguejada, repetição, trecho)
    tirar = [(tempo(a, onde), tempo(b, onde)) for a, b in remover]
    from .transcricao import achar_frase
    palavras = m.palavras_confiaveis()
    for frase in remover_falas:
        achado = achar_frase(palavras, frase, ini - 0.05)
        if achado is None or palavras[achado[0]].inicio > fim:
            raise ErroProjeto(f"{onde}.remover_falas: não achei {frase!r} neste trecho")
        a, b = palavras[achado[0]].inicio, palavras[achado[1]].fim
        # corta na fronteira com as palavras vizinhas (meio do vão entre elas)
        k0, k1 = achado
        if k0 > 0:
            a = (palavras[k0 - 1].fim + a) / 2 if a - palavras[k0 - 1].fim < 0.25 else a - 0.04
        if k1 + 1 < len(palavras):
            b = (b + palavras[k1 + 1].inicio) / 2 if palavras[k1 + 1].inicio - b < 0.25 else b + 0.04
        tirar.append((a, b))
    # cada ponta do que sai vai para o vale de energia mais próximo (não corta sílaba)
    # cada ponta vai para o vale (junção entre palavras) a no máximo 0,08 s: mais longe que isso já
    # seria a junção vizinha (devolveria ou comeria uma sílaba)
    tirar = [(fala.vale_mais_proximo(caminho, a, raio=0.08), fala.vale_mais_proximo(caminho, b, raio=0.08))
             for a, b in tirar]
    for a, b in sorted(tirar):
        novas = []
        for x, y in ilhas:
            if b <= x or a >= y:
                novas.append([x, y])
                continue
            if a > x:
                novas.append([x, a])
            if b < y:
                novas.append([b, y])
        ilhas = novas
    ilhas = [(round(a, 3), round(b, 3)) for a, b in ilhas if b - a >= 0.22]
    passo = float(cortes.get("trocar_zoom_a_cada", 0) or 0)
    if passo and ilhas:
        ilhas = _dividir_por_frases(ilhas, palavras, passo)
    if not ilhas:
        raise ErroProjeto(f"{onde}: depois de cortar pausas não sobrou fala nenhuma")

    zooms = cortes.get("zoom_alternado") or [1.0]
    lento = float(cortes.get("zoom_lento", 0))
    ancora = cortes.get("ancora_zoom", "centro")
    rotulo = c.get("rotulo", c.get("id", ""))
    partes = []
    for k, (a, b) in enumerate(ilhas):
        p = {kk: copy.deepcopy(v) for kk, v in c.items()
             if kk not in ("inicio", "fim", "duracao", "de_fala", "ate_fala", "depois_de", "rotulo", "id")}
        p["inicio"], p["fim"] = a, b
        p["respeitar_fala"] = False          # os cortes já estão nas pausas/fronteiras de palavra
        if "zoom" not in c:
            z = float(zooms[k % len(zooms)])
            p["zoom"] = {"de": z, "para": round(z + lento, 3)} if lento else z
            p.setdefault("ancora", ancora)
            if z != 1.0 or lento:
                p.setdefault("preservar_interface", False)
        if rotulo:
            p["rotulo"] = rotulo if k == 0 else f"{rotulo} ({k + 1})"
        if k > 0:                               # fade/antecipar só no começo do clipe original
            for chave in ("fade_entrada", "antecipar"):
                p.pop(chave, None)
        if k < len(ilhas) - 1:                  # transição/fade/segurar só no fim
            for chave in ("fade_saida", "transicao", "segurar", "congelar"):
                p.pop(chave, None)
        if "fade" in p:
            f = p.pop("fade")
            if k == 0:
                p.setdefault("fade_entrada", f)
            if k == len(ilhas) - 1:
                p.setdefault("fade_saida", f)
        partes.append(p)
    return partes
