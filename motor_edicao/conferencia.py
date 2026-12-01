"""Confere o vídeo que realmente saiu (decodifica o arquivo exportado).

Verifica: duração e formato, quadros pretos/brancos fora de transição, imagem congelada,
cortes no meio da fala, falas que sumiram na exportação (retranscreve o áudio final),
estalos nos cortes, volume (loudness, pico, saltos) e texto fora da área segura.
Gera também uma folha com o quadro antes/depois de cada corte.
"""

from __future__ import annotations

import json
import os
import re
import subprocess

from .midia import sondar
from .projeto import Projeto
from .util import fmt_tempo, fn

OK, AVISO, ERRO = "ok", "aviso", "erro"


class Relatorio:
    def __init__(self):
        self.itens: list[tuple[str, str, str]] = []   # (nivel, assunto, texto)

    def add(self, nivel: str, assunto: str, texto: str) -> None:
        self.itens.append((nivel, assunto, texto))

    def texto(self) -> str:
        simbolo = {OK: "✓", AVISO: "⚠", ERRO: "✗"}
        linhas = [f"{simbolo[n]} [{a}] {t}" for n, a, t in self.itens]
        n_erro = sum(1 for n, _, _ in self.itens if n == ERRO)
        n_aviso = sum(1 for n, _, _ in self.itens if n == AVISO)
        linhas.append(f"\nResumo: {n_erro} erro(s), {n_aviso} aviso(s), "
                      f"{sum(1 for n, _, _ in self.itens if n == OK)} verificação(ões) ok")
        return "\n".join(linhas)


def _pcm(arquivo: str, taxa: int = 48000):
    import numpy as np
    proc = subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-i", arquivo, "-vn", "-ac", "1",
                           "-af", f"aresample={taxa}:async=1:first_pts=0", "-f", "f32le", "-"], capture_output=True)
    return np.frombuffer(proc.stdout, np.float32)


def _intervalos_esperados(projeto: Projeto, tipos: tuple[str, ...]) -> list[tuple[float, float]]:
    """Trechos onde preto/branco é proposital (transição, fade)."""
    esperados = []
    linha = projeto.linha()
    for c, (a, b) in zip(projeto.clipes, linha):
        if c.transicao and c.transicao[0] in tipos:
            esperados.append((b - c.transicao[1] - 0.05, b + 0.05))
        if "fadeblack" in tipos:
            if c.fade_entrada:
                esperados.append((a - 0.05, a + c.fade_entrada + 0.05))
            if c.fade_saida:
                esperados.append((b - c.fade_saida - 0.05, b + 0.05))
    for e in projeto.efeitos:
        esperados.append((e.em - 0.05, e.ate + 0.05))
    for c in (projeto.graficos or {}).get("cenas", []):     # telas cheias da camada gráfica
        esperados.append((c["em"] - 0.1, c["ate"] + 0.1))
    return esperados


def _no_original(projeto: Projeto, t: float):
    """Qual clipe e que tempo do arquivo original aparecem no instante t do vídeo final."""
    for c, (a, b) in zip(projeto.clipes, projeto.linha()):
        if a <= t < b and not c.info.eh_imagem and not c.reverso:
            return c, c.inicio + (t - a) * c.velocidade
    return None, None


def _congelado_no_original(projeto: Projeto, x: float, y: float) -> bool:
    c, a = _no_original(projeto, x + 0.05)
    c2, b = _no_original(projeto, y - 0.05)
    if c is None or c is not c2:
        return False
    proc = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-ss", fn(max(0, a - 0.3)), "-t", fn(b - a + 0.6),
                           "-i", c.arquivo, "-an", "-vf", "freezedetect=n=-55dB:d=0.5", "-f", "null", "-"],
                          capture_output=True, text=True)
    dur = b - a + 0.6
    inicios = [float(x) for x in re.findall(r"freeze_start: ([\d.]+)", proc.stderr)]
    fins = [float(x) for x in re.findall(r"freeze_end: ([\d.]+)", proc.stderr)]
    parado = sum((fins[k] if k < len(fins) else dur) - ini for k, ini in enumerate(inicios))
    return parado >= 0.7 * (b - a)


def _nivel(sinal, centro: float, raio: float = 1.5) -> float:
    import numpy as np
    k = int(centro * 48000)
    janela = sinal[max(0, k - int(raio * 48000)):k + int(raio * 48000)]
    return float(20 * np.log10(np.sqrt(np.mean(janela ** 2)) + 1e-9)) if len(janela) else -120.0


def _salto_vem_do_original(projeto: Projeto, saida_pcm, t0: float, t1: float) -> bool:
    """O salto de volume entre t0 e t1 já existe no arquivo original (mesma régua dos dois lados)?"""
    c, a = _no_original(projeto, t0)
    c2, b = _no_original(projeto, t1)
    if c is None or c is not c2:
        return False
    original = _pcm_trecho(c.arquivo, a - 1.5, b - a + 3.0)
    d_orig = _nivel(original, 1.5 + (b - a)) - _nivel(original, 1.5)
    d_saida = _nivel(saida_pcm, t1) - _nivel(saida_pcm, t0)
    return abs(d_orig - d_saida) <= 3.0


def _pcm_trecho(arquivo: str, inicio: float, dur: float):
    import numpy as np
    proc = subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-ss", fn(max(0.0, inicio)), "-t", fn(dur), "-i",
                           arquivo, "-vn", "-ac", "1", "-af", "aresample=48000:async=1:first_pts=0", "-f", "f32le", "-"],
                          capture_output=True)
    return np.frombuffer(proc.stdout, np.float32)


def _no_vale(arquivo: str, t: float) -> bool:
    """O corte cai num vale de energia (junção entre sílabas) e não no meio de um som?"""
    import numpy as np
    x = _pcm_trecho(arquivo, t - 0.2, 0.4)
    if len(x) < 48000 * 0.3:
        return True
    q = 480  # 10 ms
    e = np.array([20 * np.log10(np.sqrt(np.mean(x[i:i + q] ** 2)) + 1e-9) for i in range(0, len(x) - q + 1, q)])
    centro = len(e) // 2
    aqui = e[max(0, centro - 2):centro + 3].min()
    perto = e[max(0, centro - 15):centro + 16]
    if aqui <= perto.min() + 6 and aqui <= np.median(perto) - 6:
        return True
    # ou está numa pausa: bem abaixo do nível da fala em volta (±1 s)
    largo = _pcm_trecho(arquivo, t - 1.0, 2.0)
    if len(largo) < q * 20:
        return False
    el = np.array([20 * np.log10(np.sqrt(np.mean(largo[i:i + q] ** 2)) + 1e-9) for i in range(0, len(largo) - q + 1, q)])
    return aqui <= np.percentile(el, 90) - 24


def _dentro(a: float, b: float, intervalos) -> bool:
    return any(x <= a and b <= y for x, y in intervalos)


def conferir(projeto: Projeto, arquivo: str, retranscrever: bool = True, folha: str | None = None,
             previa: str | None = None) -> Relatorio:
    import numpy as np

    r = Relatorio()
    info = sondar(os.path.abspath(arquivo))
    s = projeto.saida
    T = projeto.duracao

    # ---------------------------------------------------------------- arquivo
    dados = json.loads(subprocess.run(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json",
                                       arquivo], capture_output=True, text=True).stdout or "{}")
    streams = {st["codec_type"]: st for st in dados.get("streams", [])}
    v, a = streams.get("video", {}), streams.get("audio", {})
    dv, da = float(v.get("duration", 0)), float(a.get("duration", 0))
    if abs(dv - T) <= 0.1:
        r.add(OK, "arquivo", f"duração {fmt_tempo(dv)} igual à do projeto")
    else:
        r.add(ERRO, "arquivo", f"duração do vídeo {dv:.2f}s, projeto pede {T:.2f}s")
    if not a:
        r.add(ERRO, "arquivo", "sem trilha de áudio")
    elif abs(dv - da) > 0.08:
        r.add(AVISO, "arquivo", f"áudio ({da:.2f}s) e vídeo ({dv:.2f}s) com durações diferentes")
    else:
        r.add(OK, "arquivo", "áudio e vídeo com a mesma duração")
    if (info.largura, info.altura) != (s.largura, s.altura):
        r.add(AVISO, "arquivo", f"resolução {info.largura}x{info.altura}, projeto pede {s.largura}x{s.altura}")
    if v.get("codec_name") == "h264" and v.get("pix_fmt") == "yuv420p":
        r.add(OK, "arquivo", f"H.264 yuv420p {info.largura}x{info.altura} {info.fps:.0f} fps (abre em qualquer celular)")
    else:
        r.add(AVISO, "arquivo", f"codec {v.get('codec_name')} {v.get('pix_fmt')}: pode não abrir em todo celular")

    # ---------------------------------------------------------------- imagem
    filtros = ("blackdetect=d=0.06:pix_th=0.08:pic_th=0.97,"
               "signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-,"
               "freezedetect=n=-55dB:d=0.7")
    proc = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", arquivo, "-an", "-vf", filtros,
                           "-f", "null", "-"], capture_output=True, text=True)
    saida = proc.stdout + proc.stderr
    pretos = [(float(x), float(y)) for x, y in re.findall(r"black_start:([\d.]+) black_end:([\d.]+)", saida)]
    esperados_pretos = _intervalos_esperados(projeto, ("fadeblack", "fade", "dissolve"))
    estranhos = [(x, y) for x, y in pretos if not _dentro(x, y, esperados_pretos)]
    if estranhos:
        for x, y in estranhos:
            r.add(ERRO, "imagem", f"tela preta inesperada {fmt_tempo(x)}–{fmt_tempo(y)}")
    else:
        r.add(OK, "imagem", f"nenhuma tela preta fora de transição/fade ({len(pretos)} proposital(is))")
    # brancos: média de luminância muito alta
    ts = re.findall(r"pts_time:([\d.]+)", proc.stdout)
    ys = re.findall(r"lavfi\.signalstats\.YAVG=([\d.]+)", proc.stdout)
    brancos, inicio_b = [], None
    for t, y in zip(map(float, ts), map(float, ys)):
        if y > 225 and inicio_b is None:
            inicio_b = t
        elif y <= 225 and inicio_b is not None:
            brancos.append((inicio_b, t))
            inicio_b = None
    esperados_brancos = _intervalos_esperados(projeto, ("fadewhite",))
    estranhos = [(x, y) for x, y in brancos if not _dentro(x, y, esperados_brancos)]
    for x, y in estranhos:
        r.add(ERRO, "imagem", f"quadro branco inesperado {fmt_tempo(x)}–{fmt_tempo(y)}")
    if not estranhos:
        r.add(OK, "imagem", f"nenhum quadro branco fora de flash/transição ({len(brancos)} proposital(is))")
    congelados = [(float(x), float(y)) for x, y in
                  re.findall(r"freeze_start: ([\d.]+).*?freeze_end: ([\d.]+)", saida, re.S)]
    cenas = [(c["em"] - 0.1, c["ate"] + 0.1) for c in (projeto.graficos or {}).get("cenas", [])]
    congelados = [(x, y) for x, y in congelados if not _dentro(x, y, cenas)]   # tela cheia parada é proposital
    do_original = [(x, y) for x, y in congelados if _congelado_no_original(projeto, x, y)]
    for x, y in congelados:
        if (x, y) not in do_original:
            r.add(AVISO, "imagem", f"imagem parada {fmt_tempo(x)}–{fmt_tempo(y)} ({y - x:.1f}s) criada na edição")
    if len(do_original) == len(congelados):
        extra = f" ({len(do_original)} trecho(s) parado(s) já vêm assim do original)" if do_original else ""
        r.add(OK, "imagem", "nenhum congelamento criado pela edição" + extra)

    # pedacinhos de outro plano grudados num corte (2-8 quadros piscando)
    proc = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", arquivo, "-an", "-vf",
                           "scale=240:-2,scdet=threshold=15,metadata=print:file=-", "-f", "null", "-"],
                          capture_output=True, text=True)
    trocas = [float(t) for t in re.findall(r"lavfi\.scd\.time=([\d.]+)", proc.stdout)]
    fragmentos = []
    for k, (a, _) in enumerate(projeto.linha()[1:], 1):
        if projeto.clipes[k - 1].transicao:
            continue
        for t in trocas:
            if 0.03 < abs(t - a) <= 0.3:
                fragmentos.append((a, t))
    if fragmentos:
        for a, t in fragmentos:
            r.add(ERRO, "imagem", f"corte em {fmt_tempo(a)} deixa {abs(t - a):.2f}s de outro plano "
                                  f"({'depois' if t > a else 'antes'} do corte)")
    else:
        r.add(OK, "imagem", "nenhum pedaço de outro plano piscando nos cortes")

    # ---------------------------------------------------------------- fala
    from . import fala
    linha = projeto.linha()
    ruins, entre_palavras = [], 0
    clipes = projeto.clipes

    def continuo(x, y):     # som contínuo: y começa onde x termina no mesmo arquivo (só troca de zoom)
        return x.arquivo == y.arquivo and abs(x.fim - y.inicio) < 0.002 and x.velocidade == y.velocidade

    for k, (c, (ini, fim)) in enumerate(zip(clipes, linha)):
        if c.mudo or c.info.eh_imagem:
            continue
        m = fala.mapa(c.arquivo)
        if not m:
            continue
        for lado, t, t_out in (("inicio", c.inicio, ini), ("fim", c.fim, fim)):
            if (lado == "inicio" and t < 0.05) or (lado == "fim" and t > c.info.duracao - 0.05):
                continue
            if (lado == "inicio" and k and continuo(clipes[k - 1], c)) or \
                    (lado == "fim" and k + 1 < len(clipes) and continuo(c, clipes[k + 1])):
                continue
            _, motivo = m.ajustar_corte(t, lado)
            if not motivo:
                continue
            # a transcrição erra o tempo das palavras por ~0,1 s; o som decide: corte em vale = junção
            if not _no_vale(c.arquivo, t):
                ruins.append(f"clipe {k} ({c.rotulo or os.path.basename(c.arquivo)}) {lado} em {fmt_tempo(t_out)}")
            else:
                entre_palavras += 1
    if ruins:
        for x in ruins:
            r.add(ERRO, "fala", f"corte dentro de palavra: {x}")
    else:
        extra = f" ({entre_palavras} corte(s) proposital(is) na fronteira entre duas palavras)" if entre_palavras else ""
        r.add(OK, "fala", "nenhum corte cai dentro de palavra" + extra)

    esperadas = projeto.palavras_saida()
    if retranscrever and esperadas:
        import difflib
        from .transcricao import Palavra, _normalizar, transcrever
        ouvidas = transcrever(arquivo, avisar=False)
        if projeto.correcoes:   # as mesmas correções dos dois lados (o reconhecimento erra igual)
            from .legendas import _corrigir
            esperadas = [Palavra(t, a, b) for a, b, t in _corrigir(esperadas, projeto.correcoes)]
            ouvidas = [Palavra(t, a, b) for a, b, t in _corrigir(ouvidas, projeto.correcoes)]
        e_norm = [_normalizar(p.texto) for p in esperadas]
        o_norm = [_normalizar(p.texto) for p in ouvidas]
        sm = difflib.SequenceMatcher(a=e_norm, b=o_norm, autojunk=False)
        voz_exportada = fala._vad(arquivo, T)
        perdidas, diferentes = [], []
        for op, i1, i2, j1, j2 in sm.get_opcodes():
            if op in ("delete", "replace") and i2 - i1 >= 2:
                a, b = esperadas[i1].inicio, esperadas[i2 - 1].fim
                coberto = sum(max(0.0, min(y, b) - max(x, a)) for x, y in voz_exportada)
                trecho = (a, " ".join(p.texto for p in esperadas[i1:i2]),
                          " ".join(p.texto for p in ouvidas[j1:j2]))
                (diferentes if coberto >= 0.6 * (b - a) else perdidas).append(trecho)
        taxa = sm.ratio()
        for t, txt, _ in perdidas:
            r.add(ERRO, "fala", f"perto de {fmt_tempo(t)} a fala \"{txt}\" sumiu do arquivo exportado")
        if not perdidas:
            extra = ""
            if diferentes:
                exemplos = "; ".join(f"\"{e}\" ≈ \"{o}\"" for _, e, o in diferentes[:2])
                extra = f"; {len(diferentes)} trecho(s) com voz mas transcrito diferente ({exemplos})"
            r.add(OK, "fala", f"todas as falas esperadas estão no áudio exportado ({taxa:.0%} de concordância "
                              f"na retranscrição{extra})")

    # ---------------------------------------------------------------- áudio
    amostras = _pcm(arquivo)
    taxa_a = 48000
    estalos = []
    for k in range(1, len(projeto.clipes)):
        if projeto.clipes[k - 1].transicao:
            continue
        n = int(linha[k][0] * taxa_a)
        if n < 24000 or n + 240 > len(amostras):
            continue
        salto = float(np.max(np.abs(np.diff(amostras[n - 240:n + 240]))))
        tipico = float(np.percentile(np.abs(np.diff(amostras[n - 24000:n - 480])), 99.9)) + 1e-6
        if salto > 2.0 * tipico and salto > 0.02:
            estalos.append((linha[k][0], salto / tipico))
    for t, x in estalos:
        r.add(AVISO, "áudio", f"possível estalo no corte em {fmt_tempo(t)} ({x:.1f}x acima do normal)")
    if not estalos:
        r.add(OK, "áudio", "sem estalos nos cortes secos")
    proc = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", arquivo, "-vn",
                           "-af", "ebur128=peak=true:metadata=1,ametadata=print:key=lavfi.r128.S:file=-",
                           "-f", "null", "-"], capture_output=True, text=True)
    resumo = proc.stderr[proc.stderr.rfind("Summary:"):]
    integ = re.search(r"I:\s*(-?[\d.]+) LUFS", resumo)
    pico = re.search(r"Peak:\s*(-?[\d.]+|-inf) dBFS", resumo)
    if integ:
        lufs = float(integ.group(1))
        nivel = OK if abs(lufs - s.lufs) <= 1.5 or not s.normalizar_audio else AVISO
        r.add(nivel, "áudio", f"volume integrado {lufs:.1f} LUFS (alvo {s.lufs:.0f})")
    if pico and pico.group(1) != "-inf":
        tp = float(pico.group(1))
        r.add(OK if tp <= -1.0 else AVISO, "áudio", f"pico verdadeiro {tp:.1f} dBTP" +
              ("" if tp <= -1.0 else " (pode distorcer no celular; ideal abaixo de -1)"))
    # saltos bruscos de volume (loudness de 3 s) fora dos cortes
    st = [float(x) for x in re.findall(r"lavfi\.r128\.S=(-?[\d.]+)", proc.stdout)]
    if st:
        passo = T / max(1, len(st))
        saltos = []
        for k in range(10, len(st)):
            if st[k] > -70 and st[k - 10] > -70 and abs(st[k] - st[k - 10]) > 9:
                t = k * passo
                if not any(abs(t - a) < 1.5 for a, _ in linha):
                    saltos.append((t, st[k] - st[k - 10]))
        criados = []
        for t, d in saltos:
            if not _salto_vem_do_original(projeto, amostras, t - 1.0, t):
                criados.append((t, d))
        if criados:
            t, d = criados[0]
            r.add(AVISO, "áudio", f"mudança brusca de volume perto de {fmt_tempo(t)} ({d:+.0f} dB em 1 s)")
        else:
            extra = f" ({len(saltos)} variação(ões) forte(s) já existem no original)" if saltos else ""
            r.add(OK, "áudio", "sem mudanças bruscas de volume criadas pela edição" + extra)
    # o ganho aplicado em cada plano deve ser constante (sem compressor "bombeando" a música)
    somados = []
    for au in projeto.audios:
        dur = (au.fim if au.fim is not None else au.info.duracao) - au.inicio
        fim_au = min(T, au.ate if au.ate is not None else (T if au.repetir else au.em + dur))
        somados.append((au.em - 0.3, fim_au + 0.3))
    for sb in projeto.sobreposicoes:
        if sb.volume > 0:
            somados.append((sb.em, sb.ate if sb.ate is not None else T))
    variacoes = []
    for k, (c, (ini, fim)) in enumerate(zip(projeto.clipes, linha)):
        if c.mudo or c.info.eh_imagem or c.reverso or c.velocidade != 1:
            continue
        original = _pcm_trecho(c.arquivo, c.inicio, c.fim - c.inicio)
        util_ini = 0.05 + (projeto.clipes[k - 1].transicao[1] if k and projeto.clipes[k - 1].transicao else 0)
        util_fim = c.duracao - (c.transicao[1] if c.transicao else 0) - c.fade_saida - 0.3
        ganhos = []
        for x in np.arange(util_ini + c.fade_entrada, util_fim, 0.25):
            if any(a < ini + x + 0.25 and ini + x < b for a, b in somados):
                continue        # tem som somado (música/efeito): não dá para comparar com o original
            o = amostras[int((ini + x) * 48000):int((ini + x + 0.25) * 48000)]
            f_ = original[int(x * 48000):int((x + 0.25) * 48000)]
            if len(o) == len(f_) == 12000:
                nf = 20 * np.log10(np.sqrt(np.mean(f_ ** 2)) + 1e-9)
                if nf > -40:
                    ganhos.append(20 * np.log10(np.sqrt(np.mean(o ** 2)) + 1e-9) - nf)
        if len(ganhos) >= 4:
            g = np.array(ganhos)
            variacoes.append((k, float(np.percentile(g, 95) - np.percentile(g, 5))))
    if s.tratar_voz:      # compressão de voz é proposital: o ganho varia por desenho
        variacoes = []
        r.add(OK, "áudio", "voz tratada com compressor suave (variação de ganho proposital)")
    ruins = [(k, v) for k, v in variacoes if v > 2.5]
    for k, v in ruins:
        r.add(AVISO, "áudio", f"ganho do plano {k} ({projeto.clipes[k].rotulo or ''}) varia {v:.1f} dB: "
                              "a música/ambiente sobe e desce sozinha")
    if variacoes and not ruins:
        r.add(OK, "áudio", f"ganho constante dentro de cada plano (variação máxima "
                           f"{max(v for _, v in variacoes):.1f} dB em relação ao original)")

    silencios = re.findall(r"silence_start: ([\d.]+)[\s\S]*?silence_end: ([\d.]+)",
                           subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", arquivo, "-vn", "-af",
                                           "silencedetect=noise=-60dB:d=1.2", "-f", "null", "-"],
                                          capture_output=True, text=True).stderr)
    buracos = [(float(x), float(y)) for x, y in silencios if 0.3 < float(x) and float(y) < T - 0.3]
    for x, y in buracos:
        r.add(AVISO, "áudio", f"silêncio total {fmt_tempo(x)}–{fmt_tempo(y)}")
    if not buracos:
        r.add(OK, "áudio", "sem buracos de silêncio total no meio do vídeo")

    # ---------------------------------------------------------------- texto
    from . import layout
    from .legendas import blocos_de_texto
    x0, x1, y0, y1 = layout.caixa_segura(s)
    fora = []
    for tipo, i, em, ate, x, y, w, h, _, linhas in blocos_de_texto(projeto):
        if x - w / 2 < x0 - 2 or x + w / 2 > x1 + 2 or y - h / 2 < y0 - 2 or y + h / 2 > y1 + 2:
            fora.append(f"{tipo} \"{' '.join(linhas)[:30]}\" em {fmt_tempo(em)}")
    if fora:
        for f_ in fora[:6]:
            r.add(AVISO, "texto", f"fora da área segura: {f_}")
    elif projeto.textos or projeto.legendas:
        r.add(OK, "texto", "todo texto e legenda cabe na área segura (nada cortado nem sob os botões do app)")

    # ---------------------------------------------------------------- prévia x final
    if previa and os.path.isfile(previa):
        ip = sondar(os.path.abspath(previa))
        if abs(ip.duracao - info.duracao) > 0.1:
            r.add(ERRO, "prévia", f"prévia tem {ip.duracao:.2f}s e o final {info.duracao:.2f}s")
        else:
            notas = []
            for t in [T * k / 6 for k in range(1, 6)]:
                cmd = ["ffmpeg", "-hide_banner", "-nostats", "-ss", fn(t), "-i", arquivo, "-ss", fn(t), "-i", previa,
                       "-filter_complex", f"[0:v]scale={ip.largura}:{ip.altura}[a];[a][1:v]ssim", "-frames:v", "1",
                       "-f", "null", "-"]
                m = re.search(r"All:([\d.]+)", subprocess.run(cmd, capture_output=True, text=True).stderr)
                if m:
                    notas.append((t, float(m.group(1))))
            ruins = [(t, n) for t, n in notas if n < 0.85]
            if ruins:
                for t, n in ruins:
                    r.add(AVISO, "prévia", f"prévia diferente do final em {fmt_tempo(t)} (SSIM {n:.2f})")
            else:
                r.add(OK, "prévia", f"prévia igual ao final em {len(notas)} pontos (SSIM mínimo "
                                    f"{min(n for _, n in notas):.2f})")

    # ---------------------------------------------------------------- folha de cortes
    if folha:
        folha_de_cortes(arquivo, [a for a, _ in linha[1:]], folha)
        r.add(OK, "imagem", f"folha com antes/depois de cada corte: {folha}")
    return r


def folha_de_cortes(arquivo: str, cortes: list[float], saida: str, largura: int = 180) -> str:
    """Imagem com o último quadro antes e o primeiro depois de cada corte, lado a lado."""
    import tempfile
    pasta = tempfile.mkdtemp(prefix="cortes_")
    pares = []
    info = sondar(os.path.abspath(arquivo))
    meio = 0.5 / (info.fps or 30)
    for k, t in enumerate(cortes):
        for lado, tt in (("antes", max(0, t - meio * 3)), ("depois", t + meio)):
            out = os.path.join(pasta, f"{len(pares):04d}.png")
            rotulo = fmt_tempo(t).replace(":", "\\:") + " " + lado
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", fn(tt), "-i", arquivo, "-frames:v", "1", "-vf",
                            f"scale={largura}:-2,drawtext=text='{rotulo}':x=4:y=4:fontsize=13:fontcolor=yellow:"
                            "box=1:boxcolor=black@0.7", out], capture_output=True)
            pares.append(out)
    if pares:
        colunas = min(6, len(pares))
        linhas = -(-len(pares) // colunas)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-framerate", "1", "-i", os.path.join(pasta, "%04d.png"),
                        "-vf", f"tile={colunas}x{linhas}:padding=4:color=0x202020", "-frames:v", "1", saida],
                       capture_output=True)
    import shutil
    shutil.rmtree(pasta, ignore_errors=True)
    return saida
