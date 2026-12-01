"""Transforma o Projeto em um único comando do ffmpeg (filter_complex) e renderiza.

Ordem das camadas no vídeo final:
    clipes (trilha principal, com cortes/transições)
    -> sobreposições (logo, foto, vídeo picture-in-picture)
    -> textos e legendas (arquivo .ass)
Áudio: áudio dos clipes + vozes, músicas (abaixam sozinhas quando alguém fala) e efeitos.
"""

from __future__ import annotations

import math
import os
import shutil
import subprocess
import sys
import tempfile
import time

from .legendas import gerar_ass
from .projeto import Clipe, Projeto
from .util import ErroProjeto, cor_ff, fmt_tempo, fn

TAXA = 48000  # áudio sempre em 48 kHz estéreo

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
        self.cadeias: list[str] = []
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
             prefixo: str = "x") -> str:
        if isinstance(filtros, list):
            filtros = ",".join(filtros) if filtros else "null"
        saidas = saidas or [self._rot(prefixo)]
        self.cadeias.append("".join(f"[{e}]" for e in entradas) + filtros + "".join(f"[{s}]" for s in saidas))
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

    def _clipe_video(self, c: Clipe, idx: int) -> str:
        W, H, F = self.W, self.H, self.F
        pre = ["setpts=PTS-STARTPTS"]
        if c.reverso:
            pre.append("reverse")
        if c.velocidade != 1:
            pre.append(f"setpts=PTS/{fn(c.velocidade)}")
        pre.append(f"fps={F}")
        if c.recorte:
            rx, ry, rw, rh = (fn(v) for v in c.recorte)
            pre.append(f"crop=w='2*trunc(iw*{rw}/2)':h='2*trunc(ih*{rh}/2)':x='iw*{rx}':y='ih*{ry}'")
        pre += {90: ["transpose=1"], 180: ["hflip", "vflip"], 270: ["transpose=2"]}.get(c.girar, [])
        if c.espelhar:
            pre.append("hflip")

        if c.enquadrar == "caber_desfocado":
            a, b = self._rot("fa"), self._rot("fb")
            self._add([f"{idx}:v"], pre + ["split=2"], [a, b])
            pw, ph = max(2, W // 16 * 2), max(2, H // 16 * 2)
            fundo = self._add([a], [
                f"scale=w='2*ceil(max({pw},{ph}*iw/ih)/2)':h='2*ceil(max({ph},{pw}*ih/iw)/2)'",
                f"crop={pw}:{ph}", "boxblur=lr='min(w,h)/20':lp=2:cr='min(cw,ch)/20':cp=2", f"scale={W}:{H}", "setsar=1",
                "eq=brightness=-0.07:saturation=1.1"], prefixo="fundo")
            frente = self._add([b], [
                f"scale=w='2*floor(min({W},{H}*iw/ih)/2)':h='2*floor(min({H},{W}*ih/iw)/2)'",
                "setsar=1"], prefixo="frente")
            atual = self._add([fundo, frente], "overlay=x='(W-w)/2':y='(H-h)/2'", prefixo="cd")
            entrada, pos = atual, []
        else:
            entrada, pos = f"{idx}:v", pre + self._enquadrar(c, W, H)

        ax, ay = fn(c.ancora[0]), fn(c.ancora[1])
        if c.zoom_de != 1 or c.zoom_para != 1:
            if c.zoom_de == c.zoom_para:
                z = fn(c.zoom_de)
                pos += [f"scale=w='2*ceil({W}*{z}/2)':h='2*ceil({H}*{z}/2)'",
                        f"crop={W}:{H}:'(iw-{W})*{ax}':'(ih-{H})*{ay}'"]
            else:
                z = f"({fn(c.zoom_de)}+{fn(c.zoom_para - c.zoom_de)}*min(t/{fn(c.duracao)},1))"
                pos += [f"scale=w='2*ceil({W}*{z}/2)':h='2*ceil({H}*{z}/2)':eval=frame",
                        f"crop={W}:{H}:'(2*ceil({W}*{z}/2)-{W})*{ax}':'(2*ceil({H}*{z}/2)-{H})*{ay}'"]
            pos.append("setsar=1")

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

    def _clipe_audio(self, c: Clipe, idx: int) -> str:
        D = c.duracao
        if c.mudo or c.volume == 0:
            return self._add([], [f"anullsrc=r={TAXA}:cl=stereo", f"atrim=duration={fn(D)}"], prefixo="a")
        f = ["asetpts=PTS-STARTPTS", f"aresample={TAXA}",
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
        if c.fade_entrada:
            f.append(f"afade=t=in:st=0:d={fn(c.fade_entrada)}")
        if c.fade_saida:
            f.append(f"afade=t=out:st={fn(D - c.fade_saida)}:d={fn(c.fade_saida)}")
        return self._add([f"{idx}:a"], f, prefixo="a")

    def _entrada_clipe(self, c: Clipe) -> int:
        if c.info.eh_imagem:
            return self._entrada(["-loop", "1", "-framerate", str(self.F), "-t", fn(c.duracao + 1),
                                  "-i", c.arquivo])
        trecho = c.fim - c.inicio
        return self._entrada(["-ss", fn(c.inicio), "-t", fn(trecho + 0.1), "-i", c.arquivo])

    def _trilha_principal(self) -> tuple[str, str]:
        clipes = self.p.clipes
        pistas = []
        for c in clipes:
            idx = self._entrada_clipe(c)
            pistas.append((self._clipe_video(c, idx), self._clipe_audio(c, idx), c.duracao))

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
            ent = [x for k in grupo for x in pistas[k][:2]]
            v, a = self._rot("gv"), self._rot("ga")
            self._add(ent, f"concat=n={len(grupo)}:v=1:a=1", [v, a])
            v = self._add([v], f"settb=1/{self.F}", prefixo="tb")  # o xfade exige a mesma base de tempo
            return v, a, sum(pistas[k][2] for k in grupo)

        v, a, dur = juntar(grupos[0])
        for grupo, (tipo, d) in zip(grupos[1:], transicoes):
            v2, a2, dur2 = juntar(grupo)
            v = self._add([v, v2], f"xfade=transition={tipo}:duration={fn(d)}:offset={fn(dur - d)}", prefixo="xv")
            a = self._add([a, a2], f"acrossfade=d={fn(d)}:c1=tri:c2=tri", prefixo="xa")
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
            v = self._add([v, img], f"overlay=x='{x}':y='{y}':eof_action=pass:"
                                    f"enable='between(t,{fn(em)},{fn(ate)})'", prefixo="ov")
            if s.volume > 0 and s.info.tem_audio and not s.info.eh_imagem:
                ms = round(em * 1000)
                sons.append(self._add([f"{idx}:a"], [
                    "asetpts=PTS-STARTPTS", f"aresample={TAXA}",
                    "aformat=sample_fmts=fltp:channel_layouts=stereo", f"volume={fn(s.volume)}",
                    f"atrim=duration={fn(vis)}", f"adelay=delays={ms}:all=1"], prefixo="sa"))
        return v

    # ------------------------------------------------------------------ textos
    def _textos(self, v: str) -> str:
        conteudo = gerar_ass(self.p)
        if conteudo is None:
            return v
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
        return self._add([v], filtro, prefixo="tx")

    # ------------------------------------------------------------------ áudio
    def _mixar(self, entradas: list[str], duracao: str = "first") -> str:
        if len(entradas) == 1:
            return entradas[0]
        return self._add(entradas, f"amix=inputs={len(entradas)}:duration={duracao}:normalize=0:dropout_transition=0",
                         prefixo="mx")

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
            f = ["asetpts=PTS-STARTPTS", f"aresample={TAXA}", "aformat=sample_fmts=fltp:channel_layouts=stereo"]
            if au.repetir and trecho < disponivel:
                f.append(f"aloop=loop=-1:size={math.ceil(trecho * TAXA)}")
                tam = disponivel
            else:
                tam = min(trecho, disponivel)
            f.append(f"atrim=duration={fn(tam)}")
            if au.volume != 1:
                f.append(f"volume={fn(au.volume)}")
            if au.fade_entrada:
                f.append(f"afade=t=in:st=0:d={fn(min(au.fade_entrada, tam))}")
            if au.fade_saida:
                fs = min(au.fade_saida, tam)
                f.append(f"afade=t=out:st={fn(tam - fs)}:d={fn(fs)}")
            if au.em > 0:
                f.append(f"adelay=delays={round(au.em * 1000)}:all=1")
            rot = self._add([f"{idx}:a"], f, prefixo="au")
            if au.tipo == "voz":
                vozes.append(rot)
            elif au.tipo == "musica" and au.abaixar_com_voz:
                musicas_abaixar.append(rot)
            else:
                outros.append(rot)

        voz = self._mixar(vozes)
        if musicas_abaixar:
            voz_mix, voz_sc = self._rot("vm"), self._rot("vs")
            self._add([voz], "asplit=2", [voz_mix, voz_sc])
            musica = self._mixar(musicas_abaixar, "longest")
            musica = self._add([musica], ["apad", f"atrim=duration={fn(T)}"], prefixo="mp")
            musica = self._add([musica, voz_sc],
                               "sidechaincompress=threshold=0.02:ratio=9:attack=15:release=450:makeup=1",
                               prefixo="duck")
            finais = [voz_mix, musica] + outros
        else:
            finais = [voz] + outros
        a = self._mixar(finais)
        s = self.p.saida
        if s.normalizar_audio:
            pos = [f"loudnorm=I={fn(s.lufs)}:TP=-1.5:LRA=11", f"aresample={TAXA}"]
        else:
            pos = ["alimiter=limit=0.97:level=false"]
        pos += ["apad", f"atrim=duration={fn(T)}", "asetpts=PTS-STARTPTS"]
        return self._add([a], pos, prefixo="afinal")

    # ------------------------------------------------------------------ comando
    def montar(self, arquivo_saida: str, de: float | None = None, ate: float | None = None) -> list[str]:
        v, a = self._trilha_principal()
        sons_extras: list[str] = []
        v = self._sobreposicoes(v, sons_extras)
        v = self._textos(v)
        self._add([v], ["format=yuv420p"], ["vout"])
        a = self._audio(a, sons_extras)
        self._add([a], "anull", ["aout"])

        script = os.path.join(self.temp, "grafo.txt")
        with open(script, "w", encoding="utf-8") as f:
            f.write(";\n".join(self.cadeias))

        s = self.p.saida
        preset, crf = ("veryfast", 26) if self.previa else (s.preset, s.crf)
        cmd = ["ffmpeg", "-hide_banner", "-y", "-nostdin"]
        for e in self.entradas:
            cmd += e
        cmd += ["-filter_complex_script", script, "-map", "[vout]", "-map", "[aout]"]
        if de is not None:
            cmd += ["-ss", fn(de)]
        if ate is not None:
            cmd += ["-to", fn(ate)]
        cmd += ["-c:v", "libx264", "-preset", preset, "-crf", str(crf), "-pix_fmt", "yuv420p",
                "-r", str(self.F), "-c:a", "aac", "-b:a", f"{s.audio_kbps}k", "-ar", str(TAXA),
                "-movflags", "+faststart", arquivo_saida]
        return cmd

    def grafo(self) -> str:
        return ";\n".join(self.cadeias)

    def limpar(self) -> None:
        shutil.rmtree(self.temp, ignore_errors=True)


def renderizar(projeto: Projeto, arquivo: str | None = None, previa: bool = False,
               de: float | None = None, ate: float | None = None,
               mostrar_comando: bool = False, silencioso: bool = False) -> str:
    """Renderiza o projeto e devolve o caminho do vídeo gerado."""
    arquivo = os.path.abspath(arquivo or projeto.saida.arquivo)
    if previa and arquivo == os.path.abspath(projeto.saida.arquivo):
        raiz, ext = os.path.splitext(arquivo)
        arquivo = f"{raiz}_previa{ext}"
    os.makedirs(os.path.dirname(arquivo) or ".", exist_ok=True)
    comp = Compilador(projeto, previa=previa)
    try:
        cmd = comp.montar(arquivo, de, ate)
        if mostrar_comando:
            print(" ".join(cmd), file=sys.stderr)
            print("\n--- grafo de filtros ---\n" + comp.grafo() + "\n", file=sys.stderr)
        total = (min(ate, projeto.duracao) if ate is not None else projeto.duracao) - (de or 0)
        cmd[1:1] = ["-loglevel", "error", "-nostats", "-progress", "pipe:1"]
        log = os.path.join(comp.temp, "ffmpeg.log")
        inicio = time.time()
        with open(log, "w") as erro, \
                subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=erro, text=True) as proc:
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
                        print(f"\r  renderizando {pct:3d}%  ({fmt_tempo(t)} de {fmt_tempo(total)})",
                              end="", file=sys.stderr, flush=True)
            proc.wait()
        if not silencioso:
            print(file=sys.stderr)
        if proc.returncode != 0:
            with open(log) as f:
                detalhes = f.read().strip().splitlines()[-25:]
            raise ErroProjeto("o ffmpeg falhou:\n  " + "\n  ".join(detalhes))
        if not silencioso:
            print(f"  pronto em {time.time() - inicio:.1f}s -> {arquivo}", file=sys.stderr)
        return arquivo
    finally:
        comp.limpar()
