"""Parâmetros medidos no vídeo de referência (engenharia reversa, ver ANALISE_REFERENCIA.md).

São os alvos do diretor automático e das validações; mude aqui para mudar o "padrão" do formato.
"""

# Ritmo de montagem (74,3 s, 36 planos): média 2,06 s, mediana 2,0 s, mínimo 0,57 s, máximo 8,3 s
PLANO_MEDIO = 2.05
PLANO_MIN = 0.75
PLANO_MAX_FIXO = 3.2          # acima disso a câmera precisa se mover (push/órbita/travelling)
PLANO_MAX = 4.6
CORTE_ANTES_DA_PALAVRA = 0.05  # os cortes caem ~50 ms antes do início de uma palavra

# Narração: ~2,58 palavras/s, pausa de fim de frase ~0,46 s, gancho nos 2 primeiros segundos
PALAVRAS_POR_SEGUNDO = 2.58
PAUSA_FIM_DE_FRASE = 0.46
DURACAO_ALVO = (60.0, 90.0)

# Som: -14 LUFS integrado; trilha 15–18 dB abaixo da voz; ~94 BPM; energia sobe até o clímax
LUFS = -14.0
BPM = 94
TRILHA_VOLUME = 0.24          # com abaixar_com_voz o motor tira mais ~10 dB enquanto há fala
SFX_VOLUME = 0.85

# Legendas: 1–2 palavras por vez (até 3 curtas), MAIÚSCULAS, branco + amarelo nas palavras-chave,
# contorno escuro, centro em ~72% da altura (desce/sobe para não cobrir rosto)
LEGENDA_MAX_PALAVRAS = 2
LEGENDA_MAX_CARACTERES = 14
LEGENDA_ALTURA = 0.72

# Vídeo
LARGURA, ALTURA = 1080, 1920
FPS = 30

# Narrador padrão (Microsoft Edge TTS, gratuito, com tempo de cada palavra)
VOZ_PADRAO = "pt-BR-AntonioNeural"
VELOCIDADE_PADRAO = "+6%"

# Emoção do trecho → enquadramentos preferidos (do mais ao menos provável) e movimento
GRAMATICA = {
    "gancho":     [("close", "zoom_rapido"), ("medio", "push"), ("contra_plongee", "push")],
    "apresentacao": [("geral", "push"), ("aereo", "grua"), ("corpo", "orbita")],
    "neutro":     [("medio", "push"), ("close", "fixo"), ("corpo", "travelling"), ("dois", "orbita")],
    "misterio":   [("close", "push"), ("geral", "revelar"), ("sobre_ombro", "fixo")],
    "suspense":   [("close_extremo", "push"), ("sobre_ombro", "push"), ("plongee", "fixo")],
    "preocupacao": [("close", "push"), ("plongee", "push"), ("medio", "fixo")],
    "tristeza":   [("plongee", "push"), ("close", "pull"), ("medio", "fixo")],
    "surpresa":   [("close", "zoom_rapido"), ("close_extremo", "zoom_rapido"), ("medio", "tremor")],
    "medo":       [("close_extremo", "tremor"), ("contra_plongee", "push")],
    "humor":      [("medio", "fixo"), ("corpo", "orbita"), ("close", "zoom_rapido")],
    "alegria":    [("corpo", "orbita"), ("contra_plongee", "push"), ("medio", "travelling")],
    "emocao":     [("dois", "orbita"), ("close", "push"), ("medio", "pull")],
    "reviravolta": [("close_extremo", "zoom_rapido"), ("medio", "tremor"), ("contra_plongee", "push")],
    "conclusao":  [("dois", "pull"), ("geral", "pull"), ("aereo", "grua")],
}

# Emoção → humor da trilha
TRILHA_HUMOR = {
    "gancho": "misterio", "apresentacao": "leve", "neutro": "leve", "misterio": "misterio", "suspense": "tensao",
    "preocupacao": "tensao", "tristeza": "triste", "surpresa": "tensao", "medo": "tensao", "humor": "comico",
    "alegria": "alegre", "emocao": "emocao", "reviravolta": "tensao", "conclusao": "emocao",
}
EMOCOES = list(GRAMATICA)
