"""Motor de edição de vídeo: descreva a edição num JSON e o motor gera o vídeo com o ffmpeg.

Uso em Python:

    from motor_edicao import carregar, renderizar
    renderizar(carregar("projetos/meu_video.json"))
"""

from .compilador import renderizar
from .projeto import carregar, de_dict
from .util import ErroProjeto

__all__ = ["carregar", "de_dict", "renderizar", "ErroProjeto"]
