"""Efeitos quadro a quadro sobre a filmagem (numpy + OpenCV), depois dos clipes e antes do texto.

Tipos:
  buraco_negro  nasce num ponto (ex.: na mão, no estalo), vai para o lugar de descanso preso ao
                cenário (acompanha o movimento da câmera), distorce a luz em volta (lente
                gravitacional) e tem disco de acreção girando. Opções de roteiro:
                  "engolir":  {"em": ..., "duracao": 1.0}  a cena inteira é sugada em espiral
                  "devolver": {"em": ..., "duracao": 0.9}  a cena volta do buraco
                  "explodir": {"em": ..., "duracao": 1.3}  implode, clarão, onda de choque, escurece
  tremor        câmera tremendo (intensidade em pixels da saída nominal)
  flash         clarão branco (ou da cor pedida)

Todos os tempos aceitam âncoras (clipe/fala), como o resto do projeto.
"""

from __future__ import annotations

import math
import sys

from .util import ErroProjeto, numero, posicao, rgba, tempo

TIPOS = {"buraco_negro", "tremor", "flash"}


# --------------------------------------------------------------------------- leitura

def ler_efeito(e: dict, i: int, t, projeto):
    from .projeto import Efeito, _conferir_chaves
    onde = f"efeitos[{i}]"
    if not isinstance(e, dict) or e.get("tipo") not in TIPOS:
        raise ErroProjeto(f"{onde}.tipo: use {', '.join(sorted(TIPOS))}")
    tipo = e["tipo"]
    comuns = {"tipo", "em", "ate", "duracao"}
    especificas = {
        "buraco_negro": {"de", "para", "tamanho", "mover_em", "mover_duracao", "engolir", "devolver",
                         "explodir", "fixar_no_cenario", "cor"},
        "tremor": {"intensidade"},
        "flash": {"cor", "intensidade"},
    }[tipo]
    _conferir_chaves(e, comuns | especificas, onde)
    em = t(e.get("em"), f"{onde}.em")
    if em is None:
        raise ErroProjeto(f"{onde}: falta \"em\"")
    padrao_dur = {"buraco_negro": None, "tremor": 0.5, "flash": 0.35}[tipo]
    ate = t(e.get("ate"), f"{onde}.ate")
    if ate is None:
        dur = tempo(e.get("duracao", padrao_dur), f"{onde}.duracao")
        ate = projeto.duracao if dur is None else em + dur
    if ate <= em:
        raise ErroProjeto(f"{onde}: \"ate\" precisa ser depois de \"em\"")
    o: dict = {}
    if tipo == "buraco_negro":
        o["de"] = posicao(e.get("de", "centro"), f"{onde}.de")
        o["para"] = posicao(e.get("para", e.get("de", "centro")), f"{onde}.para")
        o["tamanho"] = numero(e.get("tamanho", 0.07), f"{onde}.tamanho", 0.01, 0.4)
        o["mover_em"] = tempo(e.get("mover_em", 0.3), f"{onde}.mover_em")
        o["mover_duracao"] = tempo(e.get("mover_duracao", 0.9), f"{onde}.mover_duracao")
        o["fixar_no_cenario"] = bool(e.get("fixar_no_cenario", True))
        o["cor"] = rgba(e.get("cor", "#FFB066"), f"{onde}.cor")[:3]
        for chave, dur_padrao in (("engolir", 1.0), ("devolver", 0.9), ("explodir", 1.3)):
            if e.get(chave):
                sub = e[chave]
                _conferir_chaves(sub, {"em", "duracao"}, f"{onde}.{chave}")
                se = t(sub.get("em"), f"{onde}.{chave}.em")
                if se is None:
                    raise ErroProjeto(f"{onde}.{chave}: falta \"em\"")
                o[chave] = (se, tempo(sub.get("duracao", dur_padrao), f"{onde}.{chave}.duracao"))
        if "engolir" in o and "devolver" in o and o["devolver"][0] < o["engolir"][0] + o["engolir"][1]:
            raise ErroProjeto(f"{onde}: \"devolver\" começa antes de \"engolir\" terminar")
    elif tipo == "tremor":
        o["intensidade"] = numero(e.get("intensidade", 14), f"{onde}.intensidade", 0, 200)
    elif tipo == "flash":
        o["cor"] = rgba(e.get("cor", "branco"), f"{onde}.cor")[:3]
        o["intensidade"] = numero(e.get("intensidade", 0.9), f"{onde}.intensidade", 0, 1)
    return Efeito(tipo=tipo, em=em, ate=ate, opcoes=o)


# --------------------------------------------------------------------------- utilidades

def _suave(x):
    import numpy as np
    x = np.clip(x, 0.0, 1.0)
    return x * x * (3 - 2 * x)


def _volta(x: float) -> float:
    """easeOutBack: passa um pouco e volta (nascimento 'com pressão')."""
    x = min(max(x, 0.0), 1.0)
    c1 = 1.9
    return 1 + (c1 + 1) * (x - 1) ** 3 + c1 * (x - 1) ** 2


def _ceu(W: int, H: int, semente: int = 7):
    """Espaço: estrelas + nebulosa discreta (float32 0-255)."""
    import cv2
    import numpy as np
    rng = np.random.default_rng(semente)
    ceu = np.zeros((H, W, 3), np.float32)
    n = W * H // 900
    ys, xs = rng.integers(0, H, n), rng.integers(0, W, n)
    brilho = rng.power(4, n) * 255
    tons = rng.choice(np.array([[1, 1, 1], [0.8, 0.9, 1], [1, 0.9, 0.75]], np.float32), n)
    ceu[ys, xs] = tons * brilho[:, None]
    ceu = cv2.GaussianBlur(ceu, (0, 0), 0.8) * 2.4
    # nebulosa: duas camadas de ruído bem borradas, só tons frios
    nebulosa = np.zeros((H, W), np.float32)
    for escala_ruido, peso in ((140, 0.65), (60, 0.35)):
        ruido = rng.random((H // escala_ruido + 2, W // escala_ruido + 2)).astype(np.float32)
        ruido = cv2.resize(ruido, (W, H), interpolation=cv2.INTER_CUBIC)
        nebulosa += peso * cv2.GaussianBlur(ruido, (0, 0), escala_ruido * 0.6)
    nebulosa = np.clip((nebulosa - 0.5) * 2.2, 0, 1) ** 1.6
    tom = np.array([55, 25, 85], np.float32) * 0.55
    nebulosa = nebulosa[..., None] * tom
    return np.clip(ceu + nebulosa, 0, 255)


class _Rastreador:
    """Movimento da câmera (translação), para o efeito ficar preso ao cenário."""

    def __init__(self, W: int, H: int):
        self.escala = 4
        self.w, self.h = W // self.escala, H // self.escala
        self.anterior = None
        self.pontos = None
        self.desloc = [0.0, 0.0]
        self.suave = [0.0, 0.0]

    def atualizar(self, quadro) -> tuple[float, float]:
        import cv2
        import numpy as np
        cinza = cv2.cvtColor(cv2.resize(quadro, (self.w, self.h), interpolation=cv2.INTER_AREA), cv2.COLOR_RGB2GRAY)
        if self.anterior is not None:
            if self.pontos is None or len(self.pontos) < 12:
                mascara = np.zeros_like(cinza)
                mascara[: int(self.h * 0.42), :] = 255          # parte de cima: parede/teto (cenário)
                self.pontos = cv2.goodFeaturesToTrack(self.anterior, 80, 0.01, 6, mask=mascara)
            if self.pontos is not None and len(self.pontos):
                novos, ok, _ = cv2.calcOpticalFlowPyrLK(self.anterior, cinza, self.pontos, None,
                                                       winSize=(21, 21), maxLevel=3)
                ok = ok.reshape(-1).astype(bool)
                if ok.sum() >= 6:
                    d = (novos[ok] - self.pontos[ok]).reshape(-1, 2)
                    med = np.median(d, axis=0)
                    boas = np.linalg.norm(d - med, axis=1) < 1.5
                    if boas.sum() >= 5:
                        dx, dy = np.median(d[boas], axis=0)
                        self.desloc[0] += float(dx) * self.escala
                        self.desloc[1] += float(dy) * self.escala
                    self.pontos = novos[ok][boas].reshape(-1, 1, 2) if boas.sum() >= 12 else None
                else:
                    self.pontos = None
        self.anterior = cinza
        for k in range(2):
            self.suave[k] += 0.45 * (self.desloc[k] - self.suave[k])
        return self.suave[0], self.suave[1]


# --------------------------------------------------------------------------- buraco negro

class BuracoNegro:
    def __init__(self, ef, W: int, H: int, F: int):
        o = ef.opcoes
        self.W, self.H, self.F = W, H, F
        self.t0, self.t1 = ef.em, ef.ate
        self.de = (o["de"][0] * W, o["de"][1] * H)
        self.para = (o["para"][0] * W, o["para"][1] * H)
        self.mover_em = self.t0 + o["mover_em"]
        self.mover_dur = max(0.05, o["mover_duracao"])
        self.R = o["tamanho"] * W
        self.cor = o["cor"]
        self.engolir = o.get("engolir")
        self.devolver = o.get("devolver")
        self.explodir = o.get("explodir")
        self.rastreador = _Rastreador(W, H) if o["fixar_no_cenario"] else None
        self.palco = (0.5 * W, 0.34 * H)
        self._ceu = None
        self.ultimo_centro = None

    @property
    def ceu(self):
        if self._ceu is None:
            self._ceu = _ceu(self.W, self.H)
        return self._ceu

    def ativo(self, t: float) -> bool:
        fim = self.t1
        if self.explodir:
            fim = max(fim, self.explodir[0] + self.explodir[1] + 2)
        return self.t0 - 1 / self.F <= t <= fim

    # ---- estado em t
    def _centro(self, t: float, desloc) -> tuple[float, float]:
        p = float(_suave((t - self.mover_em) / self.mover_dur))
        x = self.de[0] + (self.para[0] - self.de[0]) * p + desloc[0]
        y = self.de[1] + (self.para[1] - self.de[1]) * p + desloc[1]
        # enquanto engole a cena ele vai para o meio do palco (o espaço não acompanha a câmera)
        m = self._sumido(t)
        x += (self.palco[0] - x) * m
        y += (self.palco[1] - y) * m
        # a sombra nunca sai da tela
        borda = 1.7 * self.R * (1 + 0.45 * m)
        return min(max(x, borda), self.W - borda), min(max(y, borda), self.H - borda)

    def _sumido(self, t: float) -> float:
        """0 = cena normal; 1 = cena toda engolida (só espaço)."""
        u = 0.0
        if self.engolir:
            a, d = self.engolir
            u = float(_suave((t - a) / d)) if t >= a else 0.0
        if self.devolver and t >= self.devolver[0]:
            a, d = self.devolver
            u = 1.0 - float(_suave((t - a) / d))
        return u

    def _escala(self, t: float, sumido: float) -> float:
        s = _volta((t - self.t0) / 0.4) if t < self.t0 + 0.4 else 1.0
        s *= 1 + 0.45 * sumido
        if t > self.t1 - 0.3 and not self.explodir:
            s *= max(0.0, (self.t1 - t) / 0.3)
        return max(0.0, s)

    # ---- desenho
    def aplicar(self, quadro, t: float):
        import numpy as np
        desloc = self.rastreador.atualizar(quadro) if self.rastreador else (0.0, 0.0)
        if t < self.t0:
            return quadro
        c = self._centro(t, desloc)
        self.ultimo_centro = c
        img = quadro.astype(np.float32)

        exp = self.explodir
        if exp and t >= exp[0]:
            return self._explodir(img, t, c)

        sumido = self._sumido(t)
        if sumido > 0:
            img = self._espiral(img, c, sumido, +1 if not (self.devolver and t >= self.devolver[0]) else -1, t)
        s = self._escala(t, sumido)
        if s > 0.02:
            img = self._desenhar(img, c, self.R * s, t)
        # clarão e onda de choque do nascimento
        idade = t - self.t0
        if idade < 0.7:
            img = self._onda(img, c, idade / 0.7, amplitude=self.R * 0.9, alcance=self.W * 0.75)
            img = self._brilho(img, c, self.R * 3.5, max(0.0, 1 - idade / 0.3) * 0.85)
        return np.clip(img, 0, 255).astype(np.uint8)

    def _grade(self, c, raio: float):
        import numpy as np
        x0, x1 = int(max(0, c[0] - raio)), int(min(self.W, c[0] + raio))
        y0, y1 = int(max(0, c[1] - raio)), int(min(self.H, c[1] + raio))
        if x1 - x0 < 2 or y1 - y0 < 2:
            return None
        xs = np.arange(x0, x1, dtype=np.float32) - c[0]
        ys = np.arange(y0, y1, dtype=np.float32) - c[1]
        dx, dy = np.meshgrid(xs, ys)
        return (x0, x1, y0, y1), dx, dy

    def _desenhar(self, img, c, R: float, t: float):
        """Lente gravitacional + horizonte + disco de acreção com brilho, numa região em volta."""
        import cv2
        import numpy as np
        alcance = 4.5 * R
        g = self._grade(c, alcance)
        if g is None:
            return img
        (x0, x1, y0, y1), dx, dy = g
        r = np.sqrt(dx * dx + dy * dy) + 1e-3
        queda = np.clip((alcance - r) / (1.6 * R), 0, 1)
        lente = 1 + 1.3 * (R / r) ** 2 * queda
        giro = 0.6 * (R / r) ** 1.3 * queda
        cos, sen = np.cos(giro), np.sin(giro)
        sx = c[0] + (dx * cos - dy * sen) * lente
        sy = c[1] + (dx * sen + dy * cos) * lente
        recorte = cv2.remap(img, sx.astype(np.float32), sy.astype(np.float32), cv2.INTER_LINEAR,
                            borderMode=cv2.BORDER_REFLECT)
        horizonte = np.clip((r - R) / 2.0, 0, 1)[..., None]
        recorte *= horizonte

        # disco de acreção quase de lado: faixa fina que cruza a FRENTE da sombra; a parte de trás
        # aparece desviada pela gravidade como um halo por cima (forte) e por baixo (fraco)
        incl = 0.14
        ey = dy / incl
        rd = np.sqrt(dx * dx + ey * ey)
        ang = np.arctan2(ey, dx)
        perfil = np.clip((rd - 1.35 * R) / (0.25 * R), 0, 1) * (1.35 * R / np.maximum(rd, 1.35 * R)) ** 1.4
        perfil *= np.clip((3.9 * R - rd) / (0.8 * R), 0, 1)
        textura = (0.6 + 0.22 * np.sin(11 * ang - 2.8 * t + rd / R * 2.4)
                   + 0.18 * np.sin(23 * ang + 4.3 * t - rd / R * 3.3))
        doppler = 0.45 + 0.55 * (0.5 + 0.5 * np.cos(ang - math.pi))      # lado esquerdo vem na nossa direção
        disco = perfil * textura * doppler
        frente = dy > 0
        disco = np.where(frente, disco, disco * horizonte[..., 0])
        cima = np.clip(-dy / r, 0, 1)
        baixo = np.clip(dy / r, 0, 1)
        halo = (np.exp(-((r - 1.42 * R) / (0.16 * R)) ** 2) * (0.25 + 0.85 * cima ** 0.7)
                + np.exp(-((r - 1.18 * R) / (0.08 * R)) ** 2) * 0.45 * baixo) * horizonte[..., 0]
        anel = np.exp(-((r - 1.03 * R) / (0.035 * R)) ** 2) * 0.9
        emissao = (1.9 * disco + 0.9 * halo + anel)[..., None]
        cor = np.array(self.cor, np.float32)
        quente = emissao * cor + np.clip(emissao - 0.6, 0, None) * np.array([90, 110, 150], np.float32)
        brilho = cv2.GaussianBlur(quente, (0, 0), max(1.0, 0.22 * R))
        recorte = recorte + quente + 0.45 * brilho
        # a sombra continua preta: só a faixa da frente do disco passa por cima dela
        sombra = (1 - np.clip((r - 0.97 * R) / 2.0, 0, 1))[..., None]
        frente_disco = np.where(frente, np.clip(disco * 3.0, 0, 1), 0)[..., None]
        recorte = recorte * (1 - sombra * (1 - frente_disco))
        img[y0:y1, x0:x1] = recorte
        return img

    def _onda(self, img, c, p: float, amplitude: float, alcance: float, luz: float = 40.0):
        """Anel de distorção que se expande a partir de c (p de 0 a 1)."""
        import cv2
        import numpy as np
        if p <= 0 or p >= 1:
            return img
        rho = alcance * float(_suave(p) ** 0.8)
        largura = max(8.0, 0.09 * alcance)
        A = amplitude * (1 - p) ** 1.5
        g = self._grade(c, rho + 3 * largura)
        if g is None:
            return img
        (x0, x1, y0, y1), dx, dy = g
        r = np.sqrt(dx * dx + dy * dy) + 1e-3
        d = A * np.exp(-((r - rho) / largura) ** 2)
        fator = 1 - d / r
        sx = (c[0] + dx * fator).astype(np.float32)
        sy = (c[1] + dy * fator).astype(np.float32)
        img[y0:y1, x0:x1] = cv2.remap(img, sx, sy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
        anel = np.exp(-((r - rho) / largura) ** 2) * (1 - p)
        cor = np.array(self.cor, np.float32) / 255.0
        img[y0:y1, x0:x1] += anel[..., None] * luz * (0.35 + 0.65 * cor)
        return img

    def _brilho(self, img, c, raio: float, forca: float, cor=(255, 235, 210)):
        import numpy as np
        if forca <= 0.01:
            return img
        g = self._grade(c, raio * 2.5)
        if g is None:
            return img
        (x0, x1, y0, y1), dx, dy = g
        a = np.exp(-(dx * dx + dy * dy) / (raio * raio))[..., None] * forca
        img[y0:y1, x0:x1] = img[y0:y1, x0:x1] * (1 - a) + np.array(cor, np.float32) * a
        return img

    def _espiral(self, img, c, u: float, sentido: int, t: float):
        """A cena toda é sugada (u: 0 = normal, 1 = engolida) girando para dentro do buraco."""
        import cv2
        import numpy as np
        ys, xs = np.mgrid[0:self.H, 0:self.W].astype(np.float32)
        dx, dy = xs - c[0], ys - c[1]
        r = np.sqrt(dx * dx + dy * dy) + 1e-3
        # redemoinho: perto do buraco gira muito mais que longe (forma braços de espiral) e a cena
        # é puxada para o centro, devagar no começo e de vez no final
        k = 1 + 11 * u ** 2.6
        giro = sentido * (11 * u ** 1.3) * np.exp(-r / (0.42 * self.W))
        cos, sen = np.cos(giro), np.sin(giro)
        sx = c[0] + (dx * cos - dy * sen) * k
        sy = c[1] + (dx * sen + dy * cos) * k
        cena = cv2.remap(img, sx, sy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=(0, 0, 0))
        valido = cv2.remap(np.ones((self.H, self.W), np.float32), sx, sy, cv2.INTER_LINEAR,
                           borderMode=cv2.BORDER_CONSTANT, borderValue=0)[..., None]
        apagar = 1 - u ** 3
        ceu = self._ceu_girando(t)
        return cena * valido * apagar + ceu * (1 - valido * apagar)

    def _ceu_girando(self, t: float):
        return self.ceu * (0.92 + 0.08 * math.sin(t * 3.1))

    def _explodir(self, img, t: float, c):
        import cv2
        import numpy as np
        a, dur = self.explodir
        p = (t - a) / dur
        implosao = 0.25 / dur
        if p < implosao:            # encolhe e puxa a cena um pouco
            q = p / implosao
            img = self._espiral(img, c, 0.28 * float(_suave(q)), +1, t)
            img = self._desenhar(img, c, self.R * (1 - 0.85 * q), t)
            img = self._brilho(img, c, self.R * (0.6 + 2 * q), 0.6 * q, cor=(255, 255, 255))
        else:
            q = (p - implosao) / (1 - implosao)
            # tremor que diminui
            forca = max(0.0, 1 - q / 0.6) * 0.03 * self.W
            if forca > 0.5:
                ang = t * 91.0
                mx, my = forca * math.sin(ang), forca * math.cos(ang * 1.3)
                M = np.float32([[1.04, 0, mx - 0.02 * self.W], [0, 1.04, my - 0.02 * self.H]])
                img = cv2.warpAffine(img, M, (self.W, self.H), borderMode=cv2.BORDER_REFLECT)
            img = self._onda(img, c, min(0.999, q / 0.75), amplitude=self.R * 2.2, alcance=self.H * 1.15,
                             luz=260)
            img = self._onda(img, c, min(0.999, max(0.001, (q - 0.08) / 0.8)), amplitude=self.R * 1.2,
                             alcance=self.H * 0.9, luz=150)
            clarao = max(0.0, 1 - q / 0.28) ** 1.8
            img = img * (1 - clarao) + 255 * clarao
            escuro = float(_suave((q - 0.55) / 0.45))
            img = img * (1 - escuro)
        return np.clip(img, 0, 255).astype(np.uint8)


# --------------------------------------------------------------------------- simples

class Tremor:
    def __init__(self, ef, W, H, F, escala):
        self.t0, self.t1, self.W, self.H = ef.em, ef.ate, W, H
        self.forca = ef.opcoes["intensidade"] * escala

    def ativo(self, t):
        return self.t0 <= t <= self.t1

    def aplicar(self, quadro, t):
        import cv2
        import numpy as np
        p = (t - self.t0) / max(1e-3, self.t1 - self.t0)
        f = self.forca * (1 - p) ** 1.5
        mx, my = f * math.sin(t * 87), f * math.cos(t * 113)
        z = 1 + 2.2 * self.forca / self.W
        M = np.float32([[z, 0, mx - (z - 1) * self.W / 2], [0, z, my - (z - 1) * self.H / 2]])
        return cv2.warpAffine(quadro, M, (self.W, self.H), borderMode=cv2.BORDER_REFLECT)


class Flash:
    def __init__(self, ef, W, H, F, escala):
        self.t0, self.t1 = ef.em, ef.ate
        self.cor, self.forca = ef.opcoes["cor"], ef.opcoes["intensidade"]

    def ativo(self, t):
        return self.t0 <= t <= self.t1

    def aplicar(self, quadro, t):
        import numpy as np
        p = (t - self.t0) / max(1e-3, self.t1 - self.t0)
        a = self.forca * (1 - p) ** 2
        return np.clip(quadro * (1 - a) + np.array(self.cor, np.float32) * a, 0, 255).astype(np.uint8)


# --------------------------------------------------------------------------- execução

class Processador:
    def __init__(self, projeto, W: int, H: int, F: int, escala: float):
        try:
            import cv2  # noqa: F401
            import numpy  # noqa: F401
        except ImportError:
            raise ErroProjeto("efeitos precisam de numpy e opencv (pip install opencv-python-headless)") from None
        self.W, self.H, self.F = W, H, F
        self.efeitos = []
        for ef in projeto.efeitos:
            if ef.tipo == "buraco_negro":
                self.efeitos.append(BuracoNegro(ef, W, H, F))
            elif ef.tipo == "tremor":
                self.efeitos.append(Tremor(ef, W, H, F, escala))
            elif ef.tipo == "flash":
                self.efeitos.append(Flash(ef, W, H, F, escala))

    def processar_fluxo(self, entrada, saida, silencioso: bool, total: float) -> None:
        import numpy as np
        tamanho = self.W * self.H * 3
        n, ultimo = 0, -1
        while True:
            buf = entrada.read(tamanho)
            if not buf or len(buf) < tamanho:
                break
            t = n / self.F
            ativos = [e for e in self.efeitos if e.ativo(t)]
            if ativos:
                quadro = np.frombuffer(buf, np.uint8).reshape(self.H, self.W, 3).copy()
                for e in ativos:
                    quadro = e.aplicar(quadro, t)
                buf = quadro.tobytes()
            try:
                saida.write(buf)
            except BrokenPipeError:      # o ffmpeg de saída já tem o que pediu (--ate)
                break
            n += 1
            if not silencioso:
                pct = int(100 * min(1.0, t / total)) if total > 0 else 0
                if pct != ultimo:
                    ultimo = pct
                    print(f"\r  efeitos     {pct:3d}%", end="", file=sys.stderr, flush=True)
        if not silencioso:
            print(file=sys.stderr)
