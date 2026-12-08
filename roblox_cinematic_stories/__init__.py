"""Roblox Cinematic Stories — módulo do motor que transforma um roteiro em vídeo vertical animado em 3D
no estilo de blocos (personagens originais), com narração, legendas dinâmicas, indicadores flutuantes,
trilha emocional e efeitos sonoros. Independente do motor_edicao (usa o motor só na mixagem final).

Fluxo: história (JSON) → narração com tempos de palavra → legendas → storyboard (cenas, ações, planos)
→ render 3D (renderer/, Three.js no Chromium sem tela) → trilha + efeitos → mixagem/loudness no motor_edicao.
"""
__all__ = ["PASTA", "RENDERER"]
import os

PASTA = os.path.dirname(os.path.abspath(__file__))
RENDERER = os.path.join(PASTA, "renderer")
