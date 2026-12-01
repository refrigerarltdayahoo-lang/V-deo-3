"""Linha de comando do motor de edição.

    python3 -m motor_edicao renderizar projetos/meu_video.json
    python3 -m motor_edicao renderizar projetos/meu_video.json --previa
    python3 -m motor_edicao linha projetos/meu_video.json
    python3 -m motor_edicao info video.mp4
    python3 -m motor_edicao novo projetos/novo.json --video bruto.mp4
    python3 -m motor_edicao silencios bruto.mp4 -o projetos/sem_silencio.json
    python3 -m motor_edicao quadros saida/meu_video.mp4
"""

from __future__ import annotations

import argparse
import json
import os
import sys

from . import ferramentas
from .compilador import renderizar
from .midia import sondar
from .projeto import FORMATOS, carregar
from .util import ErroProjeto, fmt_tempo, tempo


def _cmd_renderizar(args) -> None:
    projeto = carregar(args.projeto)
    de = tempo(args.de, "--de") if args.de else None
    ate = tempo(args.ate, "--ate") if args.ate else None
    s = projeto.saida
    modo = "PRÉVIA (metade da resolução)" if args.previa else f"{s.largura}x{s.altura}"
    print(f"{os.path.basename(args.projeto)}: {len(projeto.clipes)} clipes, "
          f"{fmt_tempo(projeto.duracao)}, {modo}", file=sys.stderr)
    if args.so_audio:
        from .compilador import renderizar_so_audio
        renderizar_so_audio(projeto, args.saida)
        return
    renderizar(projeto, args.saida, previa=args.previa, de=de, ate=ate,
               mostrar_comando=args.mostrar_comando)


def _cmd_linha(args) -> None:
    ferramentas.imprimir_linha_do_tempo(carregar(args.projeto))


def _cmd_info(args) -> None:
    for arquivo in args.arquivos:
        i = sondar(os.path.abspath(arquivo))
        partes = []
        if i.eh_imagem:
            partes.append(f"imagem {i.largura}x{i.altura}")
        else:
            partes.append(f"{fmt_tempo(i.duracao)} ({i.duracao:.2f}s)")
            if i.tem_video:
                partes.append(f"{i.largura}x{i.altura} {i.fps:.2f} fps")
            partes.append("com áudio" if i.tem_audio else "sem áudio")
        print(f"{arquivo}: {', '.join(partes)}")


def _salvar_json(caminho: str, dados: dict, forcar: bool) -> None:
    if os.path.exists(caminho) and not forcar:
        raise ErroProjeto(f"{caminho} já existe (use --forcar para sobrescrever)")
    os.makedirs(os.path.dirname(os.path.abspath(caminho)), exist_ok=True)
    with open(caminho, "w", encoding="utf-8") as f:
        json.dump(dados, f, ensure_ascii=False, indent=2)
        f.write("\n")


def _cmd_novo(args) -> None:
    dados = ferramentas.projeto_novo(args.projeto, args.video or [], args.formato, args.musica)
    _salvar_json(args.projeto, dados, args.forcar)
    print(f"projeto criado: {args.projeto}")


def _cmd_silencios(args) -> None:
    saida = args.saida or os.path.splitext(args.video)[0] + "_sem_silencio.json"
    dados, original, final = ferramentas.projeto_sem_silencios(
        args.video, saida, formato=args.formato, zoom_alternado=args.zoom_alternado,
        limiar_db=args.limiar, minimo=args.minimo, margem=args.margem)
    _salvar_json(saida, dados, args.forcar)
    print(f"{len(dados['clipes'])} trechos com fala. {fmt_tempo(original)} -> {fmt_tempo(final)} "
          f"(tirou {fmt_tempo(original - final)} de silêncio)")
    print(f"projeto salvo em {saida}")


def _cmd_quadros(args) -> None:
    arquivo = os.path.abspath(args.video)
    saida = args.saida or os.path.splitext(arquivo)[0] + ("_quadro.png" if args.em else "_quadros.png")
    em = tempo(args.em, "--em") if args.em else None
    ferramentas.folha_de_quadros(arquivo, saida, n=args.n, largura=args.largura, em=em)
    print(saida)


def _frases(palavras, pausa: float = 0.5):
    """Agrupa palavras em linhas (quebra em pausa ou fim de frase) para mostrar na tela."""
    linhas, atual = [], []
    for p in palavras:
        if atual and (p.inicio - atual[-1].fim > pausa or atual[-1].texto[-1:] in ".!?…"):
            linhas.append(atual)
            atual = []
        atual.append(p)
    if atual:
        linhas.append(atual)
    return linhas


def _cmd_transcrever(args) -> None:
    from .fala import mapa
    m = mapa(os.path.abspath(args.arquivo))
    if m is None:
        raise ErroProjeto("análise de fala indisponível (python3 -m motor_edicao instalar-transcricao)")
    palavras = m.palavras_confiaveis()
    for linha in _frases(palavras):
        print(f"[{fmt_tempo(linha[0].inicio)} - {fmt_tempo(linha[-1].fim)}] " + " ".join(p.texto for p in linha))
        if args.palavras:
            print("    " + " ".join(f"{p.texto}({p.inicio:.2f})" for p in linha))
    if args.srt:
        from .legendas import escrever_srt
        from .projeto import ItemLegenda
        escrever_srt([ItemLegenda(l[0].inicio, l[-1].fim, " ".join(p.texto for p in l)) for l in _frases(palavras)],
                     args.srt)
        print(f"legenda salva em {args.srt}")


def _cmd_falas(args) -> None:
    projeto = carregar(args.projeto)
    palavras = projeto.palavras_saida()
    if not palavras:
        print("nenhuma fala transcrita no vídeo final")
    for linha in _frases(palavras):
        print(f"[{fmt_tempo(linha[0].inicio)} - {fmt_tempo(linha[-1].fim)}] " + " ".join(p.texto for p in linha))


def _cmd_conferir(args) -> None:
    from .conferencia import conferir
    projeto = carregar(args.projeto)
    video = os.path.abspath(args.video or projeto.saida.arquivo)
    if not os.path.isfile(video):
        raise ErroProjeto(f"vídeo não encontrado: {video} (renderize antes)")
    folha = os.path.splitext(video)[0] + "_cortes.png"
    print(f"conferindo {video}...", file=sys.stderr)
    rel = conferir(projeto, video, retranscrever=not args.rapido, folha=folha, previa=args.previa)
    print(rel.texto())


def _cmd_referencia(args) -> None:
    from .ferramentas import folha_de_quadros
    from .referencia import analisar, analisar_pasta, resumo_em_texto
    if os.path.isdir(args.video):
        r = analisar_pasta(args.video)
        print(f"{r['videos']} referências — {r['coerencia']}")
        for v in r["por_video"]:
            print(f"  {v['arquivo']}: {v['cortes_por_minuto']} cortes/min, zoom {v['zoom']}x, música: {'sim' if v['musica'] else 'não'}")
    else:
        r = analisar(args.video)
    print(resumo_em_texto(r))
    saida = args.saida or (os.path.join(os.path.abspath(args.video), "_analise.json") if os.path.isdir(args.video)
                           else os.path.splitext(os.path.abspath(args.video))[0] + "_analise.json")
    with open(saida, "w", encoding="utf-8") as f:
        json.dump(r, f, ensure_ascii=False, indent=2)
    folha = os.path.splitext(saida)[0] + "_quadros.png"
    if not os.path.isdir(args.video):
        folha_de_quadros(os.path.abspath(args.video), folha, n=24, largura=220)
    else:
        folha = "(uma por vídeo: rode analisar-referencia em cada arquivo para ver os quadros)"
    print(f"\nanálise: {saida}\nquadros: {folha}")


def _cmd_instalar(args) -> None:
    """Instala tudo que o motor usa: FFmpeg (confere), Whisper, OpenCV, Remotion e o modelo de recorte."""
    import shutil
    import subprocess as sp
    raiz = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    if not shutil.which("ffmpeg"):
        raise ErroProjeto("FFmpeg não encontrado. Instale com: sudo apt install ffmpeg (Linux) ou brew install ffmpeg (Mac)")
    print("✓ FFmpeg", sp.run(["ffmpeg", "-version"], capture_output=True, text=True).stdout.split()[2])
    try:
        import cv2  # noqa: F401
        import faster_whisper  # noqa: F401
        import onnxruntime  # noqa: F401
    except ImportError:
        print("instalando Whisper (faster-whisper), OpenCV e onnxruntime (PyPI)...")
        sp.run([sys.executable, "-m", "pip", "install", "--quiet", "--break-system-packages", "-r",
                os.path.join(raiz, "requirements.txt")], check=True)
    from .transcricao import instalar_modelo
    print(f"✓ Whisper (modelo em {instalar_modelo()})")
    from .recorte import instalar_modelo as modelo_recorte
    print(f"✓ recorte de pessoa (modelo em {modelo_recorte()})")
    if args.sem_remotion:
        return
    if not shutil.which("npm"):
        raise ErroProjeto("Node.js não encontrado (precisa para o Remotion): https://nodejs.org")
    print("instalando Remotion (npm)...")
    sp.run(["npm", "install", "--no-audit", "--no-fund", "--loglevel=error"], cwd=os.path.join(raiz, "remotion"), check=True)
    from .remotion import chromium
    print("✓ Remotion" + (f" (navegador: {chromium()})" if chromium() else " (baixa o navegador na 1ª vez)"))
    print("\ntudo instalado. Teste: python3 -m unittest discover -s tests")


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(prog="python3 -m motor_edicao",
                                 description="Motor de edição de vídeo (projeto JSON -> vídeo final).")
    sub = ap.add_subparsers(dest="comando", required=True)

    p = sub.add_parser("renderizar", help="gera o vídeo final a partir do projeto")
    p.add_argument("projeto")
    p.add_argument("-o", "--saida", help="arquivo de saída (padrão: saida.arquivo do projeto)")
    p.add_argument("--previa", action="store_true", help="metade da resolução, bem mais rápido")
    p.add_argument("--de", help="renderiza só a partir deste tempo do vídeo final")
    p.add_argument("--ate", help="renderiza só até este tempo do vídeo final")
    p.add_argument("--mostrar-comando", action="store_true", help="mostra o comando do ffmpeg")
    p.add_argument("--so-audio", action="store_true",
                   help="refaz só o áudio (música, volumes) no vídeo já pronto, sem refazer a imagem")
    p.set_defaults(func=_cmd_renderizar)

    p = sub.add_parser("linha", help="mostra a linha do tempo (onde cada clipe cai no vídeo final)")
    p.add_argument("projeto")
    p.set_defaults(func=_cmd_linha)

    p = sub.add_parser("info", help="duração, resolução e fps de arquivos")
    p.add_argument("arquivos", nargs="+")
    p.set_defaults(func=_cmd_info)

    p = sub.add_parser("novo", help="cria um projeto inicial")
    p.add_argument("projeto")
    p.add_argument("--video", action="append", help="vídeo(s) para a trilha principal (pode repetir)")
    p.add_argument("--musica")
    p.add_argument("--formato", default="vertical", choices=sorted(FORMATOS))
    p.add_argument("--forcar", action="store_true")
    p.set_defaults(func=_cmd_novo)

    p = sub.add_parser("silencios", help="corta os silêncios de um vídeo falado (gera um projeto)")
    p.add_argument("video")
    p.add_argument("-o", "--saida", help="projeto .json a criar")
    p.add_argument("--limiar", type=float, default=-35, help="volume (dB) abaixo do qual é silêncio [-35]")
    p.add_argument("--minimo", type=float, default=0.5, help="silêncio mínimo para cortar, em s [0.5]")
    p.add_argument("--margem", type=float, default=0.12, help="folga mantida antes/depois da fala [0.12]")
    p.add_argument("--zoom-alternado", type=float, help="zoom nos trechos pares (ex: 1.12) p/ disfarçar cortes")
    p.add_argument("--formato", default="vertical", choices=sorted(FORMATOS))
    p.add_argument("--forcar", action="store_true")
    p.set_defaults(func=_cmd_silencios)

    p = sub.add_parser("quadros", help="imagem com vários quadros do vídeo (para conferir)")
    p.add_argument("video")
    p.add_argument("-o", "--saida")
    p.add_argument("--n", type=int, default=8, help="quantos quadros [8]")
    p.add_argument("--largura", type=int, default=270, help="largura de cada quadro [270]")
    p.add_argument("--em", help="um quadro só, neste tempo")
    p.set_defaults(func=_cmd_quadros)

    p = sub.add_parser("transcrever", help="mostra o que é falado num arquivo (com tempos)")
    p.add_argument("arquivo")
    p.add_argument("--palavras", action="store_true", help="mostra o tempo de cada palavra")
    p.add_argument("--srt", help="salva também uma legenda .srt")
    p.set_defaults(func=_cmd_transcrever)

    p = sub.add_parser("falas", help="falas do vídeo final com os tempos (para âncoras e legendas)")
    p.add_argument("projeto")
    p.set_defaults(func=_cmd_falas)

    p = sub.add_parser("conferir", help="confere o vídeo exportado (imagem, áudio, fala, texto)")
    p.add_argument("projeto")
    p.add_argument("video", nargs="?", help="vídeo a conferir (padrão: saida.arquivo do projeto)")
    p.add_argument("--previa", help="compara também com esta prévia")
    p.add_argument("--rapido", action="store_true", help="não retranscreve o áudio exportado")
    p.set_defaults(func=_cmd_conferir)

    p = sub.add_parser("analisar-referencia", help="mede o estilo de edição de um vídeo de referência")
    p.add_argument("video")
    p.add_argument("-o", "--saida", help="arquivo .json da análise")
    p.set_defaults(func=_cmd_referencia)

    for nome in ("instalar", "instalar-transcricao"):
        p = sub.add_parser(nome, help="instala tudo: FFmpeg (confere), Whisper, OpenCV, Remotion, modelos")
        p.add_argument("--sem-remotion", action="store_true", help="não instala o Remotion (camada gráfica)")
        p.set_defaults(func=_cmd_instalar)

    args = ap.parse_args(argv)
    try:
        args.func(args)
    except ErroProjeto as e:
        print(f"erro: {e}", file=sys.stderr)
        return 1
    except KeyboardInterrupt:
        print("\ncancelado", file=sys.stderr)
        return 130
    return 0


if __name__ == "__main__":
    sys.exit(main())
