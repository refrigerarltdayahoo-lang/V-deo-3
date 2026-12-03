#!/usr/bin/env python3
"""Gera entrega/FONTES_E_CREDITOS.md: fontes jornalísticas (do ROTEIRO_CRUZEIRO.md), contas feitas por nós,
manchetes reproduzidas e o crédito de cada foto/escudo que aparece no vídeo (lido da linha do tempo).
Uso: python3 tools/fontes.py   (depois de tools/montar.py)"""
import json
import os
import re

RAIZ = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
rot = open(os.path.join(RAIZ, "ROTEIRO_CRUZEIRO.md"), encoding="utf-8").read()
cred = json.load(open(os.path.join(RAIZ, "dados", "creditos_imagens.json"), encoding="utf-8"))
tl_txt = open(os.path.join(RAIZ, "src", "timeline.js"), encoding="utf-8").read()
TL = json.loads(tl_txt[tl_txt.index("{"):tl_txt.rindex("}") + 1])


def secao(titulo):
    i = rot.index(titulo)
    j = rot.find("\n## ", i + len(titulo))
    j2 = rot.find("\n### ", i + len(titulo))
    fim = min(x for x in (j, j2, len(rot)) if x > 0)
    return rot[i + len(titulo):fim].strip()


usadas = set()


def varre(o):
    if isinstance(o, dict):
        for v in o.values():
            varre(v)
    elif isinstance(o, list):
        for v in o:
            varre(v)
    elif isinstance(o, str) and re.search(r"\.(jpe?g|png)$", o, re.I):
        usadas.add(o)


varre(TL["planos"])
codigos = set(re.findall(r"'(?:casa|fora|c|de|para|escudo)':\s*'(\w{3})'", json.dumps(TL["planos"]).replace('"', "'")))
escudos = {"CRU": "escudo_cruzeiro.png", "FLA": "escudo_flamengo.png", "CAM": "escudo_atletico.png", "BOT": "escudo_botafogo.png",
           "INT": "escudo_inter.png", "GRE": "escudo_gremio.png", "MIR": "escudo_mirassol.png", "VIT": "escudo_vitoria.png",
           "CHA": "escudo_chapecoense.png", "FLU": "escudo_fluminense.png", "PAL": "escudo_palmeiras.png", "ZEN": "escudo_zenit.png"}
usadas |= {e for e in escudos.values()}          # a chamada final e os rankings mostram vários escudos
usadas.add("artur_jorge_2023.png")               # miniatura

linhas = []
for nome in sorted(usadas):
    c = cred.get(nome)
    if not c:
        linhas.append(f"| {nome} | **sem crédito registrado: conferir antes de publicar** | | |")
        continue
    autor = re.sub(r"\s+", " ", c.get("autor", "")).strip() or "autor não informado"
    linhas.append(f"| {nome} | {autor} | {c.get('licenca', '')} | [{c.get('titulo', 'página')}]({c.get('pagina', '')}) |")

manchetes = []
for p in TL["planos"]:
    m = p.get("manchete")
    if m:
        manchetes.append(f"- {m['fonte'].split('·')[0].strip()}: “{m['t']}”")

dur = TL["duracao"]
previa = TL.get("previa")
out = f"""# Fontes e créditos — “Ninguém Vai Querer Enfrentar Esse Cruzeiro em 2027”

Documentário esportivo (1920×1080, 30 fps{', prévia de ' + f'{int(dur // 60)}:{dur % 60:04.1f}' if previa else ', ' + f'{int(dur // 60)}:{dur % 60:04.1f}'}) sobre o Cruzeiro no Brasileirão 2026: o último lugar
em março, a chegada de Artur Jorge, o returno histórico e o 3º lugar. Informações verificadas em **03/12/2026**,
um dia depois da última rodada. Toda conta que não é dado publicado aparece com o selo **PROJEÇÃO** ou como
"conta nossa".

## 1. Dados e verificação jornalística

{secao("## Fontes (consultadas em 03/12/2026)")}

## 2. Contas feitas por nós (não são dados publicados)

{secao("### Contas feitas por nós (não são dados publicados)")}

Grades de resultados (Tite, primeiro turno de Artur Jorge, returno) mostram os jogos **agrupados por resultado**,
não na ordem das rodadas; o vídeo diz isso na tela.

### Manchetes reproduzidas na tela (só o título, com crédito)

{chr(10).join(manchetes) or "- nenhuma"}

### Citações

- Artur Jorge, após vitória no Brasileirão: “Temos que continuar a saber ganhar, mas nunca nos cansarmos de ganhar” (Terra).
- Artur Jorge, balanço da temporada: “Não fui tão burro nem cobarde como cheguei a ser exposto” (Bola na Rede, 03/12/2026).
- Nosso vídeo sobre o Internacional: “Contar com um Cruzeiro desmotivado pode ser um grande erro.”

As faixas “BURRO” e “COVARDE” são **recriação gráfica** (sem foto de faixa real nem de torcedores).

## 3. Imagens (Wikimedia Commons)

Fotos com licença livre (CC BY, CC BY-SA ou domínio público). Os escudos são marcas dos clubes, usados
para identificação jornalística. Recortes e tratamento de cor são nossos.

| Arquivo | Autor | Licença | Origem |
|---|---|---|---|
{chr(10).join(linhas)}

## 4. Som

- Narração: voz sintética neural da Microsoft (“Brian”, multilíngue, falando português), gerada de graça pelo serviço de leitura em voz alta
  (pacote edge-tts). O vídeo do Internacional usou a voz George da ElevenLabs, cujo plano grátis acabou.
- Trilha e efeitos: compostos e sintetizados por `tools/mixar.py` (nada de terceiros). Mix a −14 LUFS.
"""
os.makedirs(os.path.join(RAIZ, "entrega"), exist_ok=True)
open(os.path.join(RAIZ, "entrega", "FONTES_E_CREDITOS.md"), "w", encoding="utf-8").write(out)
falt = [l for l in linhas if "sem crédito" in l]
print("gravado entrega/FONTES_E_CREDITOS.md", f"({len(linhas)} imagens, {len(falt)} sem crédito)")
