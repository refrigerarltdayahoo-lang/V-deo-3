#!/usr/bin/env python3
"""Converte dados/roteiro.md (texto com marcadores [[tipo:arg]]) em dados/narracao.json, no mesmo formato
do documentário do Cruzeiro, com a MESMA configuração de voz (copiada de cruzeiro_documentario/dados/narracao.json).

Cada capítulo guarda:
  texto       o texto com os marcadores (a voz não lê os marcadores: tools/gerar_voz.py tira)
  marcadores  lista na ordem em que aparecem: {"tipo", "args", "paragrafo", "antes"} (antes = texto falado
              que vem antes do marcador no capítulo; o montador acha o tempo pela transcrição)
Uso: python3 tools/roteiro.py   (mostra palavras e duração estimada a 136 palavras por minuto)"""
import json, os, re
RAIZ = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
REF = os.path.join(RAIZ, "..", "cruzeiro_documentario", "dados", "narracao.json")
MARC = re.compile(r"\[\[([a-z_0-9]+)(?::([^\]]*))?\]\]\s*")
PRONUNCIA = {  # além das do Cruzeiro; só afeta o que a voz lê
    "Al Rayyan": "Al Raian", "Arena MRV": "Arena eme erre vê",
    "Hellmann": "Rélman", "O'Higgins": "Ôrríguins", "Seedorf": "Sídorf", "Barranquilla": "Barranquíja",
    "Weverton": "Uéverton", "Osorio": "Ossório", "Kerwin": "Kérvin", "Calleri": "Caléri", "Hulk": "Rúlqui",
    "Textor": "Téxtor", "Martinelli": "Martinéli", "Mancini": "Mancíni", "Bergantin": "Berganchín",
    "Arthur": "Artur", "Medida Provisória 1.394": "Medida Provisória mil trezentos e noventa e quatro",
    "G4": "gê quatro", "1º de fevereiro": "primeiro de fevereiro", "SAF do Botafogo": "Sáf do Botafogo",
    "LDU": "éle dê ú", "Pezzolano": "Pezoláno", "Nubank Parque": "Nubênk Parque",
}


def ler():
    s = open(os.path.join(RAIZ, "dados", "roteiro.md"), encoding="utf-8").read()
    s = re.sub(r"<!--.*?-->", "", s, flags=re.S)
    caps = []
    for bloco in re.split(r"^# ", s, flags=re.M)[1:]:
        cab, corpo = bloco.split("\n", 1)
        cid, titulo, clube = [x.strip() for x in cab.split("|")]
        corpo = corpo.strip()
        marcs, falado = [], ""
        for pi, par in enumerate([p.strip() for p in corpo.split("\n\n") if p.strip()]):
            pos = 0
            for m in MARC.finditer(par):
                falado += par[pos:m.start()]
                marcs.append({"tipo": m.group(1), "args": (m.group(2) or "").split("|") if m.group(2) else [],
                              "paragrafo": pi, "antes": re.sub(r"\s+", " ", falado).strip()})
                pos = m.end()
            falado += par[pos:] + "\n\n"
        caps.append({"id": cid, "titulo": titulo, "clube": None if clube == "-" else clube,
                     "texto": corpo, "marcadores": marcs})
    return caps


def main():
    ref = json.load(open(REF, encoding="utf-8"))
    caps = ler()
    out = {
        "_como_usar": "Mesmo formato e MESMA voz do documentário do Cruzeiro (voz neural grátis da Microsoft, Brian "
                      "multilíngue, +5%, mp3 96 kbps, pausa de 0,45 s entre parágrafos). Texto gerado a partir de "
                      "dados/roteiro.md por tools/roteiro.py; a voz é gerada por capítulo com tools/gerar_voz.py. "
                      "Não usa ElevenLabs.",
        "voz": ref["voz"], "pronuncia": PRONUNCIA, "capitulos": caps,
    }
    assert out["voz"]["voz"] == "en-US-BrianMultilingualNeural" and out["voz"]["velocidade"] == "+5%"
    json.dump(out, open(os.path.join(RAIZ, "dados", "narracao.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    tot = 0
    for c in caps:
        txt = MARC.sub("", c["texto"])
        n = len(re.findall(r"[\wÀ-ú']+", txt)); tot += n
        print(f"{c['id']} {c['titulo'][:28]:<28} {n:>4} palavras {len(c['marcadores']):>3} marcadores")
    print(f"total {tot} palavras, ~{tot / 136:.1f} min de fala")


if __name__ == "__main__":
    main()
