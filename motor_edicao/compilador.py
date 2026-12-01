"""Transforma o Projeto em comandos do ffmpeg e renderiza.

Ordem das camadas no vídeo final:
    clipes (trilha principal, com cortes/transições)
    -> sobreposições (logo, foto, vídeo picture-in-picture)
    -> efeitos quadro a quadro (buraco negro, tremor...), se houver
    -> textos e legendas (arquivo .ass), sempre por cima de tudo

Áudio em duas etapas, para o volume não "bombear":
    1. mixagem (clipes + vozes + música que abaixa sozinha + efeitos) num WAV
    2. mede o volume integrado e aplica UM ganho fixo + limitador de picos
"""

from __future__ import annotations

import math
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time

from .legendas import gerar_ass
from .projeto import Clipe, Projeto
from .util import ErroProjeto, cor_ff, fmt_tempo, fn

TAXA = 48000          # áudio sempre em 48 kHz estéreo
MICRO_FADE = 0.012    # s; tira o estalo dos cortes secos sem engolir som
LIMITE_PICO = 0.75    # ~ -2.5 dBFS antes do AAC (o AAC passa um pouco dos picos)

FILTROS_COR = {
    "preto_e_branco": "hue=s=0",
    "sepia": "colorchannelmixer=.393:.769:.189:0:.349:.686:.168:0:.272:.534:.131",
    "vinheta": "vignette=PI/5",
    "nitido": "unsharp=5:5:0.7",
    "quente": "colorbalance=rs=0.07:gs=0.01:bs=-0.07:rm=0.04:bm=-0.04",
    "frio": "colorbalance=rs=-0.06:bs=0.08:bm=0.04",
    "vintage": "curves=preset=vintage",
    "contraste_forte": "eq=contrast=1.22:saturation=1.12",
}


def _q(caminho: str) -> str:
    """Caminho seguro dentro do filtergraph (entre aspas simples)."""
    return "'" + caminho.replace("\\", "/").replace("'", r"'\''") + "'"


class Compilador:
    def __init__(self, projeto: Projeto, previa: bool = False):
        self.p = projeto
        self.previa = previa
        self.escala = 0.5 if previa else 1.0
        s = projeto.saida
        self.W = int(s.largura * self.escala) // 2 * 2
        self.H = int(s.altura * self.escala) // 2 * 2
        self.F = s.fps
        self.T = projeto.duracao
        self.entradas: list[list[str]] = []
        self.cadeias = {"v": [], "a": []}
        self.protegidos: list[tuple[int, list]] = []   # (clipe, caixas de interface preservadas)
        self._n = 0
        self.temp = tempfile.mkdtemp(prefix="motor_edicao_")

    # ------------------------------------------------------------------ utilidades
    def _rot(self, prefixo: str) -> str:
        self._n += 1
        return f"{prefixo}{self._n}"

    def _entrada(self, args: list[str]) -> int:
        self.entradas.append(args)
        return len(self.entradas) - 1

    def _add(self, entradas: list[str], filtros: list[str] | str, saidas: list[str] | None = None,
             prefixo: str = "x", tipo: str = "v") -> str:
        if isinstance(filtros, list):
            filtros = ",".join(filtros) if filtros else ("null" if tipo == "v" else "anull")
        saidas = saidas or [self._rot(prefixo)]
        self.cadeias[tipo].append("".join(f"[{e}]" for e in entradas) + filtros
                                  + "".join(f"[{s}]" for s in saidas))
        return saidas[0]

    # ------------------------------------------------------------------ clipes
    def _enquadrar(self, c: Clipe, w: int, h: int) -> list[str]:
        ax, ay = fn(c.ancora[0]), fn(c.ancora[1])
        if c.enquadrar == "esticar":
            return [f"scale={w}:{h}", "setsar=1"]
        if c.enquadrar == "caber":
            return [f"scale=w='2*floor(min({w},{h}*iw/ih)/2)':h='2*floor(min({h},{w}*ih/iw)/2)'",
                    "setsar=1",
                    f"pad={w}:{h}:'(ow-iw)*{ax}':'(oh-ih)*{ay}':color={cor_ff(self.p.saida.cor_fundo)}"]
        # preencher: cobre a tela toda e corta o que sobra (respeitando a âncora)
        return [f"scale=w='2*ceil(max({w},{h}*iw/ih)/2)':h='2*ceil(max({h},{w}*ih/iw)/2)'",
                f"crop={w}:{h}:'(iw-{w})*{ax}':'(ih-{h})*{ay}'", "setsar=1"]

    def _filtros_zoom(self, c: Clipe) -> list[str]:
        W, H = self.W, self.H
        ax, ay = fn(c.ancora[0]), fn(c.ancora[1])
        if c.zoom_de == c.zoom_para:
            z = fn(c.zoom_de)
            return [f"scale=w='2*ceil({W}*{z}/2)':h='2*ceil({H}*{z}/2)'",
                    f"crop={W}:{H}:'(iw-{W})*{ax}':'(ih-{H})*{ay}'", "setsar=1"]
        z = f"({fn(c.zoom_de)}+{fn(c.zoom_para - c.zoom_de)}*min(t/{fn(c.duracao)},1))"
        return [f"scale=w='2*ceil({W}*{z}/2)':h='2*ceil({H}*{z}/2)':eval=frame",
                f"crop={W}:{H}:'(2*ceil({W}*{z}/2)-{W})*{ax}':'(2*ceil({H}*{z}/2)-{H})*{ay}'",
                "setsar=1"]

    def _apagar_copias(self, c: Clipe, caixas) -> list[str]:
        W, H = self.W, self.H
        ax, ay = fn(c.ancora[0]), fn(c.ancora[1])
        if c.zoom_de == c.zoom_para:
            z = fn(c.zoom_de)
        else:
            z = f"({fn(c.zoom_de)}+{fn(c.zoom_para - c.zoom_de)}*min(t/{fn(c.duracao)},1))"
        filtros = []
        for x0, y0, x1, y1 in caixas:
            m = 6
            gx = f"({x0 - m}*{z}-(2*ceil({W}*{z}/2)-{W})*{ax})"
            gy = f"({y0 - m}*{z}-(2*ceil({H}*{z}/2)-{H})*{ay})"
            gw, gh = f"({x1 - x0 + 2 * m}*{z})", f"({y1 - y0 + 2 * m}*{z})"
            x = f"clip({gx},1,{W - 8})"
            y = f"clip({gy},1,{H - 8})"
            w = f"clip({gw}-max(0,1-{gx}),4,{W - 2}-{x})"
            h = f"clip({gh}-max(0,1-{gy}),4,{H - 2}-{y})"
            filtros.append(f"delogo=x='{x}':y='{y}':w='{w}':h='{h}'")
        return filtros

    def _clipe_video(self, c: Clipe, idx: int, k: int) -> str:
        W, H, F = self.W, self.H, self.F
        pre = ["setpts=PTS-STARTPTS"]
        if c.reverso:
            pre.append("reverse")
        if c.velocidade != 1:
            pre.append(f"setpts=PTS/{fn(c.velocidade)}")
        pre.append(f"fps={F}")
        if c.marcas:
            from .marca_dagua import filtros as filtros_marca
            pre += filtros_marca(c.marcas, c.info.largura, c.info.altura, c.modo_marca)
        if c.recorte:
            rx, ry, rw, rh = (fn(v) for v in c.recorte)
            pre.append(f"crop=w='2*trunc(iw*{rw}/2)':h='2*trunc(ih*{rh}/2)':x='iw*{rx}':y='ih*{ry}'")
        pre += {90: ["transpose=1"], 180: ["hflip", "vflip"], 270: ["transpose=2"]}.get(c.girar, [])
        if c.espelhar:
            pre.append("hflip")
        tem_zoom = c.zoom_de != 1 or c.zoom_para != 1

        if c.enquadrar == "caber_desfocado":
            a, b = self._rot("fa"), self._rot("fb")
            self._add([f"{idx}:v"], pre + ["split=2"], [a, b])
            pw, ph = max(2, W // 16 * 2), max(2, H // 16 * 2)
            fundo = self._add([a], [
                f"scale=w='2*ceil(max({pw},{ph}*iw/ih)/2)':h='2*ceil(max({ph},{pw}*ih/iw)/2)'",
                f"crop={pw}:{ph}", "boxblur=lr='min(w,h)/20':lp=2:cr='min(cw,ch)/20':cp=2",
                f"scale={W}:{H}", "setsar=1", "eq=brightness=-0.07:saturation=1.1"], prefixo="fundo")
            frente = self._add([b], [
                f"scale=w='2*floor(min({W},{H}*iw/ih)/2)':h='2*floor(min({H},{W}*ih/iw)/2)'",
                "setsar=1"], prefixo="frente")
            atual = self._add([fundo, frente], "overlay=x='(W-w)/2':y='(H-h)/2'", prefixo="cd")
            entrada, pos = atual, (self._filtros_zoom(c) if tem_zoom else [])
        elif tem_zoom and c.preservar_interface and not c.info.eh_imagem:
            from .interface import detectar
            base_filtros = pre + self._enquadrar(c, W, H)
            mascara, caixas = detectar(c.arquivo, c.inicio, c.fim, base_filtros, W, H)
            if mascara:
                self.protegidos.append((k, caixas))
                base = self._add([f"{idx}:v"], base_filtros, prefixo="base")
                za, ub = self._rot("za"), self._rot("ub")
                self._add([base], "split=2", [za, ub])
                # o zoom leva uma cópia ampliada da interface para outro lugar: apaga essa cópia
                # (preenche com o entorno) e depois repõe a interface original no lugar certo
                zoom = self._add([za], self._filtros_zoom(c) + self._apagar_copias(c, caixas), prefixo="z")
                midx = self._entrada(["-loop", "1", "-framerate", str(F), "-t", fn(c.duracao + 2),
                                      "-i", mascara])
                m = self._add([f"{midx}:v"], ["format=gray", f"scale={W}:{H}"], prefixo="mk")
                ui = self._add([ub, m], "alphamerge", prefixo="ui")
                entrada = self._add([zoom, ui], "overlay=0:0:format=auto:shortest=1", prefixo="zp")
                pos = []
            else:
                entrada, pos = f"{idx}:v", base_filtros + self._filtros_zoom(c)
        else:
            entrada, pos = f"{idx}:v", pre + self._enquadrar(c, W, H) + (self._filtros_zoom(c) if tem_zoom else [])

        cor = c.cor
        if (cor["brilho"], cor["contraste"], cor["saturacao"], cor["gama"]) != (0, 1, 1, 1):
            pos.append(f"eq=brightness={fn(cor['brilho'])}:contrast={fn(cor['contraste'])}:"
                       f"saturation={fn(cor['saturacao'])}:gamma={fn(cor['gama'])}")
        pos += [FILTROS_COR[f] for f in c.filtros]
        if c.lut:
            pos.append(f"lut3d=file={_q(c.lut)}")

        D = c.duracao
        pos += [f"tpad=stop_mode=clone:stop_duration={fn(c.congelar + 1)}",
                f"trim=duration={fn(D)}", "setpts=PTS-STARTPTS"]
        if c.fade_entrada:
            pos.append(f"fade=t=in:st=0:d={fn(c.fade_entrada)}")
        if c.fade_saida:
            pos.append(f"fade=t=out:st={fn(D - c.fade_saida)}:d={fn(c.fade_saida)}")
        pos += ["format=yuv420p", f"settb=1/{F}"]
        return self._add([entrada], pos, prefixo="v")

    def _clipe_audio(self, c: Clipe, idx: int, corte_antes: bool, corte_depois: bool) -> str:
        D = c.duracao
        if c.mudo or c.volume == 0:
            return self._add([], [f"anullsrc=r={TAXA}:cl=stereo", f"atrim=duration={fn(D)}"],
                             prefixo="a", tipo="a")
        f = [f"aresample={TAXA}:async=1:first_pts=0",
             "aformat=sample_fmts=fltp:channel_layouts=stereo"]
        if c.reverso:
            f.append("areverse")
        v = c.velocidade
        while v < 0.5:
            f.append("atempo=0.5")
            v /= 0.5
        while v > 2:
            f.append("atempo=2")
            v /= 2
        if abs(v - 1) > 1e-9:
            f.append(f"atempo={fn(v)}")
        if c.volume != 1:
            f.append(f"volume={fn(c.volume)}")
        f += ["apad", f"atrim=duration={fn(D)}", "asetpts=PTS-STARTPTS"]
        entrada = c.fade_entrada or (MICRO_FADE if corte_antes else 0)
        saida = c.fade_saida or (MICRO_FADE if corte_depois else 0)
        if entrada:
            f.append(f"afade=t=in:st=0:d={fn(entrada)}")
        if saida:
            f.append(f"afade=t=out:st={fn(D - saida)}:d={fn(saida)}")
        return self._add([f"{idx}:a"], f, prefixo="a", tipo="a")

    def _entrada_clipe(self, c: Clipe) -> int:
        if c.info.eh_imagem:
            return self._entrada(["-loop", "1", "-framerate", str(self.F), "-t", fn(c.duracao + 1),
                                  "-i", c.arquivo])
        trecho = c.fim - c.inicio
        return self._entrada(["-ss", fn(c.inicio), "-t", fn(trecho + 0.1), "-i", c.arquivo])

    def _trilha_principal(self) -> tuple[str, str]:
        clipes = self.p.clipes
        pistas = []
        for k, c in enumerate(clipes):
            idx = self._entrada_clipe(c)
            def continuo(x, y):   # y começa exatamente onde x termina (mesmo arquivo): som contínuo
                return (x.arquivo == y.arquivo and abs(x.fim - y.inicio) < 0.002 and x.velocidade == y.velocidade
                        and not x.reverso and not y.reverso and not x.congelar)
            corte_antes = (k == 0 or not clipes[k - 1].transicao) and not (k and continuo(clipes[k - 1], c))
            corte_depois = ((k == len(clipes) - 1 or not c.transicao)
                            and not (k + 1 < len(clipes) and continuo(c, clipes[k + 1])))
            pistas.append((self._clipe_video(c, idx, k), self._clipe_audio(c, idx, corte_antes, corte_depois),
                           c.duracao))

        # grupos de clipes com corte seco (concat); entre grupos vai uma transição (xfade)
        grupos: list[list[int]] = [[]]
        transicoes = []
        for i, c in enumerate(clipes):
            grupos[-1].append(i)
            if c.transicao and i < len(clipes) - 1:
                transicoes.append(c.transicao)
                grupos.append([])

        def juntar(grupo):
            if len(grupo) == 1:
                return pistas[grupo[0]]
            n = len(grupo)
            v = self._add([pistas[k][0] for k in grupo], f"concat=n={n}:v=1:a=0", prefixo="gv")
            v = self._add([v], f"settb=1/{self.F}", prefixo="tb")  # o xfade exige a mesma base de tempo
            a = self._add([pistas[k][1] for k in grupo], f"concat=n={n}:v=0:a=1", prefixo="ga", tipo="a")
            return v, a, sum(pistas[k][2] for k in grupo)

        v, a, dur = juntar(grupos[0])
        for grupo, (tipo, d) in zip(grupos[1:], transicoes):
            v2, a2, dur2 = juntar(grupo)
            v = self._add([v, v2], f"xfade=transition={tipo}:duration={fn(d)}:offset={fn(dur - d)}", prefixo="xv")
            a = self._add([a, a2], f"acrossfade=d={fn(d)}:c1=tri:c2=tri", prefixo="xa", tipo="a")
            dur = dur + dur2 - d
        return v, a

    # ------------------------------------------------------------------ sobreposições
    def _sobreposicoes(self, v: str, sons: list[str]) -> str:
        for s in self.p.sobreposicoes:
            em = s.em
            ate = min(s.ate if s.ate is not None else self.T, self.T)
            vis = ate - em
            if vis <= 0:
                print(f"aviso: sobreposição {os.path.basename(s.arquivo)} começa depois do fim do vídeo",
                      file=sys.stderr)
                continue
            if s.info.eh_imagem:
                idx = self._entrada(["-loop", "1", "-framerate", str(self.F), "-t", fn(vis), "-i", s.arquivo])
            else:
                idx = self._entrada(["-ss", fn(s.inicio), "-t", fn(vis), "-i", s.arquivo])
            f = [f"setpts=PTS-STARTPTS+{fn(em)}/TB", f"fps={self.F}"]
            if s.redondo:
                f.append("crop='min(iw,ih)':'min(iw,ih)'")
            f.append("format=rgba")
            if s.chroma:
                f.append(f"colorkey={cor_ff(s.chroma).split('@')[0]}:0.30:0.08")
            if s.largura is not None or s.altura is not None:
                lw = "-2" if s.largura is None else (
                    str(round(s.largura * self.W)) if s.largura <= 1 else str(round(s.largura * self.escala)))
                lh = "-2" if s.altura is None else (
                    str(round(s.altura * self.H)) if s.altura <= 1 else str(round(s.altura * self.escala)))
                if s.redondo and (lw == "-2" or lh == "-2"):
                    lw = lh = lw if lw != "-2" else lh
                f.append(f"scale={lw}:{lh}")
            elif self.escala != 1:
                f.append(f"scale='2*trunc(iw*{fn(self.escala)}/2)':-2")
            if s.animacao == "pop":
                # cresce passando um pouco do tamanho (efeito mola) e encolhe ao sair
                p = f"clip((t-{fn(em)})/0.32,0,1)"
                q = f"clip(({fn(ate)}-t)/0.18,0,1)"
                mola = f"(1+2.6*pow({p}-1,3)+1.6*pow({p}-1,2))"
                f.append(f"scale=w='max(2,2*trunc(iw*max(0.02,{mola}*{q})/2))':h=-2:eval=frame")
            if s.redondo:
                f.append("geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':"
                         "a='alpha(X,Y)*clip(W/2-hypot(X-W/2+0.5,Y-H/2+0.5),0,1)'")
            if s.opacidade < 1:
                f.append(f"colorchannelmixer=aa={fn(s.opacidade)}")
            if s.fade:
                fd = min(s.fade, vis / 2)
                f += [f"fade=t=in:st={fn(em)}:d={fn(fd)}:alpha=1",
                      f"fade=t=out:st={fn(ate - fd)}:d={fn(fd)}:alpha=1"]
            img = self._add([f"{idx}:v"], f, prefixo="sb")
            fx, fy, eh_nome = s.posicao
            m = fn(s.margem * self.escala)
            if eh_nome:
                x = f"{m}+(W-w-2*{m})*{fn(fx)}"
                y = f"{m}+(H-h-2*{m})*{fn(fy)}"
            else:
                x, y = f"W*{fn(fx)}-w/2", f"H*{fn(fy)}-h/2"
            v = self._add([v, img], f"overlay=x='{x}':y='{y}':eval=frame:eof_action=pass:"
                                    f"enable='between(t,{fn(em)},{fn(ate)})'", prefixo="ov")
            if s.volume > 0 and s.info.tem_audio and not s.info.eh_imagem:
                ms = round(em * 1000)
                sons.append(self._add([f"{idx}:a"], [
                    f"aresample={TAXA}:async=1:first_pts=0",
                    "aformat=sample_fmts=fltp:channel_layouts=stereo", f"volume={fn(s.volume)}",
                    f"atrim=duration={fn(vis)}", f"adelay=delays={ms}:all=1"], prefixo="sa", tipo="a"))
        return v

    # ------------------------------------------------------------------ textos
    def filtro_textos(self) -> str | None:
        conteudo = gerar_ass(self.p)
        if conteudo is None:
            return None
        caminho = os.path.join(self.temp, "textos.ass")
        with open(caminho, "w", encoding="utf-8") as f:
            f.write(conteudo)
        filtro = f"ass=filename={_q(caminho)}"
        if self.p.pastas_fontes:
            pasta = os.path.join(self.temp, "fontes")
            os.makedirs(pasta, exist_ok=True)
            for origem in self.p.pastas_fontes:
                for nome in os.listdir(origem):
                    if nome.lower().endswith((".ttf", ".otf", ".ttc")):
                        destino = os.path.join(pasta, nome)
                        if not os.path.exists(destino):
                            os.symlink(os.path.join(origem, nome), destino)
            filtro += f":fontsdir={_q(pasta)}"
        return filtro

    # ------------------------------------------------------------------ áudio
    def _mixar(self, entradas: list[str], duracao: str = "first") -> str:
        if len(entradas) == 1:
            return entradas[0]
        return self._add(entradas, f"amix=inputs={len(entradas)}:duration={duracao}:normalize=0:"
                                   "dropout_transition=0", prefixo="mx", tipo="a")

    @staticmethod
    def _expr_trechos(base: float, trechos, rampa: float = 0.25) -> str:
        """Expressão de volume que muda suavemente nos trechos pedidos (tempo do vídeo final)."""
        expr = fn(base)
        for tr in trechos:
            a, b = tr.em, tr.ate
            subida = f"clip((t-{fn(a - rampa)})/{fn(rampa)},0,1)*clip(({fn(b + rampa)}-t)/{fn(rampa)},0,1)"
            expr += f"+({fn(tr.volume - base)})*{subida}"
        return expr

    def _audio(self, principal: str, sons_extras: list[str]) -> str:
        T = self.T
        vozes, musicas_abaixar, outros = [principal], [], list(sons_extras)
        for k, au in enumerate(self.p.audios):
            disponivel = T - au.em
            if au.ate is not None:
                disponivel = min(disponivel, au.ate - au.em)
            if disponivel <= 0:
                print(f"aviso: audios[{k}] começa depois do fim do vídeo (ignorado)", file=sys.stderr)
                continue
            fim_fonte = au.fim if au.fim is not None else au.info.duracao
            trecho = fim_fonte - au.inicio
            if trecho <= 0:
                print(f"aviso: audios[{k}] não tem nada depois do início (ignorado)", file=sys.stderr)
                continue
            idx = self._entrada(["-ss", fn(au.inicio), "-t", fn(trecho), "-i", au.arquivo])
            f = [f"aresample={TAXA}:async=1:first_pts=0", "aformat=sample_fmts=fltp:channel_layouts=stereo"]
            if au.repetir and trecho < disponivel:
                f.append(f"aloop=loop=-1:size={math.ceil(trecho * TAXA)}")
                tam = disponivel
            else:
                tam = min(trecho, disponivel)
            f.append(f"atrim=duration={fn(tam)}")
            if au.fade_entrada:
                f.append(f"afade=t=in:st=0:d={fn(min(au.fade_entrada, tam))}")
            if au.fade_saida:
                fs = min(au.fade_saida, tam)
                f.append(f"afade=t=out:st={fn(tam - fs)}:d={fn(fs)}")
            if au.em > 0:
                f.append(f"adelay=delays={round(au.em * 1000)}:all=1")
            # depois do adelay, t é o tempo do vídeo final: dá para mudar o volume por trecho
            if au.trechos:
                f.append(f"volume='{self._expr_trechos(au.volume, au.trechos)}':eval=frame")
            elif au.volume != 1:
                f.append(f"volume={fn(au.volume)}")
            rot = self._add([f"{idx}:a"], f, prefixo="au", tipo="a")
            if au.tipo == "voz":
                vozes.append(rot)
            elif au.tipo == "musica" and au.abaixar_com_voz:
                musicas_abaixar.append(rot)
            else:
                outros.append(rot)

        voz = self._mixar(vozes)
        if self.p.saida.tratar_voz:
            # voz crua (celular): tira ronco grave e segura os picos das sílabas com compressão suave,
            # para a normalização não depender de esmagar cada palavra no limitador
            voz = self._add([voz], ["highpass=f=75", "acompressor=threshold=0.08:ratio=3:attack=6:release=160:"
                                                     "knee=3:makeup=1"], prefixo="tv", tipo="a")
        if musicas_abaixar:
            voz_mix, voz_sc = self._rot("vm"), self._rot("vs")
            self._add([voz], "asplit=2", [voz_mix, voz_sc], tipo="a")
            musica = self._mixar(musicas_abaixar, "longest")
            musica = self._add([musica], ["apad", f"atrim=duration={fn(T)}"], prefixo="mp", tipo="a")
            musica = self._add([musica, voz_sc],
                               "sidechaincompress=threshold=0.02:ratio=9:attack=15:release=450:makeup=1",
                               prefixo="duck", tipo="a")
            finais = [voz_mix, musica] + outros
        else:
            finais = [voz] + outros
        a = self._mixar(finais)
        return self._add([a], ["apad", f"atrim=duration={fn(T)}", "asetpts=PTS-STARTPTS"], ["amix"], tipo="a")

    # ------------------------------------------------------------------ montagem
    def montar(self) -> None:
        v, a = self._trilha_principal()
        sons_extras: list[str] = []
        v = self._sobreposicoes(v, sons_extras)
        self._add([v], ["format=yuv420p"], ["vbase"])
        self._audio(a, sons_extras)

    def _escrever_grafo(self, tipo: str, extra: list[str]) -> str:
        caminho = os.path.join(self.temp, f"grafo_{tipo}.txt")
        with open(caminho, "w", encoding="utf-8") as f:
            f.write(";\n".join(self.cadeias[tipo] + extra))
        return caminho

    def _args_entradas(self) -> list[str]:
        return [x for e in self.entradas for x in e]

    def cmd_audio(self, wav: str) -> list[str]:
        script = self._escrever_grafo("a", [])
        return ["ffmpeg", "-hide_banner", "-y", "-nostdin", *self._args_entradas(),
                "-filter_complex_script", script, "-map", "[amix]", "-c:a", "pcm_f32le", "-ar", str(TAXA), wav]

    def cmd_video(self, arquivo_saida: str, wav: str, de=None, ate=None) -> list[str]:
        """Um comando só: clipes + sobreposições + textos + áudio final."""
        textos = self.filtro_textos()
        extra = [f"[vbase]{textos},format=yuv420p[vout]" if textos else "[vbase]null[vout]"]
        script = self._escrever_grafo("v", extra)
        n = len(self.entradas)
        return ["ffmpeg", "-hide_banner", "-y", "-nostdin", *self._args_entradas(), "-i", wav,
                "-filter_complex_script", script, "-map", "[vout]", "-map", f"{n}:a",
                *self._recorte(de, ate), *self._codificacao(), arquivo_saida]

    def cmd_video_cru(self) -> list[str]:
        """Clipes + sobreposições em quadros RGB crus (para os efeitos em Python)."""
        script = self._escrever_grafo("v", ["[vbase]format=rgb24[vout]"])
        return ["ffmpeg", "-hide_banner", "-nostdin", *self._args_entradas(),
                "-filter_complex_script", script, "-map", "[vout]", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]

    def cmd_final_de_cru(self, arquivo_saida: str, wav: str, de=None, ate=None) -> list[str]:
        textos = self.filtro_textos()
        filtro = (textos + ",format=yuv420p") if textos else "format=yuv420p"
        return ["ffmpeg", "-hide_banner", "-y", "-nostdin", "-f", "rawvideo", "-pix_fmt", "rgb24",
                "-s", f"{self.W}x{self.H}", "-framerate", str(self.F), "-i", "-", "-i", wav,
                "-filter_complex", f"[0:v]{filtro}[vout]", "-map", "[vout]", "-map", "1:a",
                *self._recorte(de, ate), *self._codificacao(), arquivo_saida]

    @staticmethod
    def _recorte(de, ate) -> list[str]:
        r = []
        if de is not None:
            r += ["-ss", fn(de)]
        if ate is not None:
            r += ["-to", fn(ate)]
        return r

    def _codificacao(self) -> list[str]:
        s = self.p.saida
        preset, crf = ("veryfast", 26) if self.previa else (s.preset, s.crf)
        return ["-c:v", "libx264", "-preset", preset, "-crf", str(crf), "-pix_fmt", "yuv420p",
                # cutoff: o encoder AAC do ffmpeg passa dos picos quando codifica agudos altos
                "-r", str(self.F), "-c:a", "aac", "-b:a", f"{s.audio_kbps}k", "-ar", str(TAXA),
                "-cutoff", "18000" if s.audio_kbps >= 256 else "17000",
                "-movflags", "+faststart", "-shortest"]

    def grafo(self) -> str:
        return ";\n".join(self.cadeias["v"]) + "\n\n" + ";\n".join(self.cadeias["a"])

    def limpar(self) -> None:
        shutil.rmtree(self.temp, ignore_errors=True)


# --------------------------------------------------------------------------- volume

def medir_volume(wav: str) -> tuple[float | None, float | None]:
    """(loudness integrada em LUFS, pico verdadeiro em dBTP) de um arquivo."""
    proc = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", wav, "-af", "ebur128=peak=true",
                           "-f", "null", "-"], capture_output=True, text=True)
    resumo = proc.stderr[proc.stderr.rfind("Summary:"):]
    i = re.search(r"I:\s*(-?[\d.]+|-inf)\s*LUFS", resumo)
    p = re.search(r"Peak:\s*(-?[\d.]+|-inf)\s*dBFS", resumo)
    lufs = float(i.group(1)) if i and i.group(1) != "-inf" else None
    pico = float(p.group(1)) if p and p.group(1) != "-inf" else None
    return lufs, pico


def _finalizar_audio(mix: str, final: str, projeto: Projeto) -> str:
    """Ganho fixo até o alvo de loudness + limitador de picos (sem compressão que 'bombeia').

    Depois confere o pico verdadeiro do AAC de verdade (o encoder passa um pouco dos picos em
    transientes) e, se passar de -1 dBTP, desce o ganho na medida exata e refaz.
    """
    s = projeto.saida
    ganho = 0.0
    lufs, pico = medir_volume(mix)
    if s.normalizar_audio and lufs is not None and lufs > -60:
        ganho = s.lufs - lufs
        if pico is not None:   # no máximo 9 dB de limitação em picos curtos (impacto, explosão)
            ganho = min(ganho, 20 * math.log10(LIMITE_PICO) + 9 - pico)
    teste = final + ".teste.m4a"
    for _ in range(3):
        filtro = (f"volume={ganho:.2f}dB,aresample={TAXA * 4},"
                  f"alimiter=limit={LIMITE_PICO}:level=false:attack=4:release=60:latency=1,aresample={TAXA}")
        proc = subprocess.run(["ffmpeg", "-hide_banner", "-v", "error", "-y", "-nostdin", "-i", mix, "-af", filtro,
                               "-c:a", "pcm_f32le", final], capture_output=True, text=True)
        if proc.returncode != 0:
            raise ErroProjeto("falha ao finalizar o áudio: " + proc.stderr.strip()[-400:])
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", final, "-c:a", "aac", "-b:a", f"{s.audio_kbps}k",
                        "-ar", str(TAXA), "-cutoff", "18000" if s.audio_kbps >= 256 else "17000", teste],
                       capture_output=True)
        _, pico_aac = medir_volume(teste)
        if pico_aac is None or pico_aac <= -1.0:
            break
        ganho -= pico_aac + 1.3
    if os.path.exists(teste):
        os.remove(teste)
    return final


# --------------------------------------------------------------------------- execução

def _rodar(cmd: list[str], log: str, total: float, silencioso: bool, rotulo: str, stdin=None) -> None:
    cmd = cmd[:1] + ["-loglevel", "error", "-nostats", "-progress", "pipe:1"] + cmd[1:]
    with open(log, "a") as erro, subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=erro, text=True,
                                                  stdin=stdin) as proc:
        ultimo = -1
        for linha in proc.stdout:
            if linha.startswith("out_time_us=") and not silencioso:
                try:
                    t = int(linha.split("=")[1]) / 1e6
                except ValueError:
                    continue
                pct = int(100 * min(1.0, t / total)) if total > 0 else 0
                if pct != ultimo:
                    ultimo = pct
                    print(f"\r  {rotulo} {pct:3d}%  ({fmt_tempo(t)} de {fmt_tempo(total)})",
                          end="", file=sys.stderr, flush=True)
        proc.wait()
    if not silencioso:
        print(file=sys.stderr)
    if proc.returncode != 0:
        with open(log) as f:
            detalhes = f.read().strip().splitlines()[-25:]
        raise ErroProjeto("o ffmpeg falhou:\n  " + "\n  ".join(detalhes))


def renderizar(projeto: Projeto, arquivo: str | None = None, previa: bool = False,
               de: float | None = None, ate: float | None = None,
               mostrar_comando: bool = False, silencioso: bool = False) -> str:
    """Renderiza o projeto e devolve o caminho do vídeo gerado."""
    arquivo = os.path.abspath(arquivo or projeto.saida.arquivo)
    if previa and arquivo == os.path.abspath(projeto.saida.arquivo):
        raiz, ext = os.path.splitext(arquivo)
        arquivo = f"{raiz}_previa{ext}"
    os.makedirs(os.path.dirname(arquivo) or ".", exist_ok=True)
    if projeto.graficos:
        # camada animada no Remotion: o motor faz a base (sem texto) e o Remotion desenha por cima
        import copy
        from . import remotion
        base_proj = copy.copy(projeto)
        base_proj.graficos, base_proj.legendas, base_proj.textos = None, None, []
        base_proj.saida = copy.copy(projeto.saida)
        base_proj.saida.crf = min(projeto.saida.crf, 14)
        pasta = tempfile.mkdtemp(prefix="motor_base_")
        try:
            base = renderizar(base_proj, os.path.join(pasta, "base.mp4"), previa=previa,
                              mostrar_comando=mostrar_comando, silencioso=silencioso)
            from .midia import sondar
            info = sondar(base)
            inicio = time.time()
            inteiro = os.path.join(pasta, "inteiro.mp4") if (de is not None or ate is not None) else arquivo
            remotion.renderizar(projeto, base, inteiro, info.largura, info.altura, projeto.saida.fps,
                                silencioso=silencioso, rascunho=previa)
            if inteiro != arquivo:
                subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", inteiro, *Compilador._recorte(de, ate),
                                "-c:v", "libx264", "-crf", "18", "-c:a", "copy", arquivo], check=True)
            if not silencioso:
                print(f"  camada gráfica pronta em {time.time() - inicio:.1f}s -> {arquivo}", file=sys.stderr)
            return arquivo
        finally:
            shutil.rmtree(pasta, ignore_errors=True)
    comp = Compilador(projeto, previa=previa)
    inicio = time.time()
    try:
        comp.montar()
        log = os.path.join(comp.temp, "ffmpeg.log")
        mix, wav = os.path.join(comp.temp, "mix.wav"), os.path.join(comp.temp, "final.wav")
        cmd_a = comp.cmd_audio(mix)
        if mostrar_comando:
            print(" ".join(cmd_a) + "\n\n--- grafo ---\n" + comp.grafo() + "\n", file=sys.stderr)
        _rodar(cmd_a, log, projeto.duracao, silencioso, "áudio      ")
        _finalizar_audio(mix, wav, projeto)

        total = (min(ate, projeto.duracao) if ate is not None else projeto.duracao) - (de or 0)
        if projeto.efeitos:
            from .efeitos import Processador
            proc_efeitos = Processador(projeto, comp.W, comp.H, comp.F, comp.escala)
            cru = comp.cmd_video_cru()
            final = comp.cmd_final_de_cru(arquivo, wav, de, ate)
            final = final[:1] + ["-loglevel", "error", "-nostats"] + final[1:]
            with open(log, "a") as erro:
                leitor = subprocess.Popen(cru[:1] + ["-loglevel", "error"] + cru[1:], stdout=subprocess.PIPE,
                                          stderr=erro)
                escritor = subprocess.Popen(final, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL,
                                            stderr=erro, text=False)
                try:
                    proc_efeitos.processar_fluxo(leitor.stdout, escritor.stdin, silencioso, projeto.duracao)
                finally:
                    try:
                        escritor.stdin.close()
                    except BrokenPipeError:
                        pass
                    escritor.wait()
                    leitor.stdout.close()
                    leitor.kill()
                    leitor.wait()
            if escritor.returncode != 0:
                with open(log) as f:
                    detalhes = f.read().strip().splitlines()[-25:]
                raise ErroProjeto("o ffmpeg falhou nos efeitos:\n  " + "\n  ".join(detalhes))
        else:
            cmd_v = comp.cmd_video(arquivo, wav, de, ate)
            if mostrar_comando:
                print(" ".join(cmd_v), file=sys.stderr)
            _rodar(cmd_v, log, total, silencioso, "renderizando")
        if not silencioso:
            for k, caixas in comp.protegidos:
                print(f"  clipe {k}: interface fixa preservada no zoom ({len(caixas)} elemento(s))",
                      file=sys.stderr)
            print(f"  pronto em {time.time() - inicio:.1f}s -> {arquivo}", file=sys.stderr)
        return arquivo
    finally:
        comp.limpar()


def renderizar_so_audio(projeto: Projeto, arquivo: str | None = None, silencioso: bool = False) -> str:
    """Refaz só o áudio (música, volumes, efeitos) e troca no vídeo já pronto, sem refazer a imagem."""
    from .midia import sondar
    arquivo = os.path.abspath(arquivo or projeto.saida.arquivo)
    if not os.path.isfile(arquivo):
        raise ErroProjeto(f"{arquivo} ainda não existe: renderize o vídeo inteiro uma vez antes")
    info = sondar(arquivo)
    if abs(info.duracao - projeto.duracao) > 0.1:
        raise ErroProjeto(f"o vídeo pronto tem {info.duracao:.2f}s e o projeto {projeto.duracao:.2f}s: "
                          "a montagem mudou, renderize o vídeo inteiro")
    comp = Compilador(projeto)
    try:
        comp.montar()
        log = os.path.join(comp.temp, "ffmpeg.log")
        mix, wav = os.path.join(comp.temp, "mix.wav"), os.path.join(comp.temp, "final.wav")
        _rodar(comp.cmd_audio(mix), log, projeto.duracao, silencioso, "áudio      ")
        _finalizar_audio(mix, wav, projeto)
        s = projeto.saida
        tmp = os.path.join(comp.temp, "novo.mp4")
        proc = subprocess.run(["ffmpeg", "-v", "error", "-y", "-nostdin", "-i", arquivo, "-i", wav, "-map", "0:v",
                               "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", f"{s.audio_kbps}k", "-ar", str(TAXA),
                               "-cutoff", "18000" if s.audio_kbps >= 256 else "17000", "-shortest",
                               "-movflags", "+faststart", tmp], capture_output=True, text=True)
        if proc.returncode != 0:
            raise ErroProjeto("falha ao trocar o áudio: " + proc.stderr.strip()[-300:])
        shutil.move(tmp, arquivo)
        if not silencioso:
            print(f"  áudio trocado -> {arquivo}", file=sys.stderr)
        return arquivo
    finally:
        comp.limpar()
