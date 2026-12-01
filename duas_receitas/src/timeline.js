// Tempos da narração (em segundos do arquivo de voz original) medidos por detecção de pausas.
// V(t) converte tempo da voz em tempo do vídeo: entrada de 0,7 s antes da fala e duas pausas alongadas
// (depois de "Ahmad" e entre "Mariam" e "Nadia" no final).
(function () {
  const LEAD = 0.7;
  const INSERTS = [
    [52.18, 0.25], // silêncio depois de "esposa de Ahmad" (0,46 s -> 0,71 s)
    [82.745, 0.22], // pausa entre "Mariam." e "Nadia." no final (0,33 s -> 0,55 s)
  ];
  function V(tv) {
    let t = tv + LEAD;
    for (const [at, d] of INSERTS) if (tv >= at) t += d;
    return t;
  }
  const VOICE_END = 91.54;
  const DURATION = Math.round((V(VOICE_END) + 2.3) * 30) / 30; // pergunta final fica >2 s na tela

  // Legendas: blocos de sentido, até duas linhas ("\n" quebra a linha). *palavra* = destaque cobre.
  // null em text = sem legenda (o próprio texto composto na cena faz esse papel).
  const CUES = [
    [0.0, 2.23, 'Mariam e Nadia vão ao médico.'],
    [2.82, 5.56, 'Agora imagine as duas receitas\nsobre uma mesa.'],
    [6.04, 9.28, 'No campo onde você esperava\nler dois nomes diferentes,'],
    [9.6, 11.23, 'aparece a mesma palavra.'],
    [11.67, 12.4, '*Bibi.*'],
    [12.6, 14.2, 'Qual receita é de quem?'],
    [14.36, 16.5, 'Mariam e Nadia são exemplos.'],
    [16.9, 19.1, 'Mas a situação foi relatada\nem *Balkh*,'],
    [19.33, 21.42, 'uma província no norte\ndo Afeganistão.'],
    [21.89, 23.69, 'Em novembro de 2026,'],
    [23.93, 25.86, 'uma organização afegã\nrelatou casos'],
    [25.86, 28.25, 'em que médicos\nescreveram “*Bibi*”,'],
    [28.67, 31.05, 'uma forma respeitosa\nde tratar uma mulher,'],
    [31.32, 33.04, 'no lugar do nome da paciente.'],
    [33.48, 36.3, 'Quem teria dado essa orientação\nainda é incerto.'],
    [36.76, 38.81, 'A disputa pelo nome\nvem de antes.'],
    [39.17, 41.47, 'Em algumas famílias,\naté numa lápide,'],
    [41.75, 44.82, 'uma mulher podia ser identificada\nsó pelo parentesco.'],
    [45.26, 48.0, 'Imagine passar a vida\nsendo chamada de Mariam'],
    [48.27, 50.43, 'e, na pedra,\nalguém escrever apenas'],
    [50.72, 51.93, null], // "esposa de Ahmad" — a inscrição na lápide
    [52.42, 53.65, 'Em 2017,'],
    [53.86, 56.07, 'a ativista afegã\nLalah Osmany'],
    [56.25, 58.96, 'ajudou a lançar uma pergunta\nque virou campanha.'],
    [59.47, 60.96, null], // "Onde está o meu nome?" — digitado no celular
    [61.48, 63.69, 'Em 2020, veio uma conquista.'],
    [64.12, 65.83, 'O nome da mãe\npassou a poder aparecer'],
    [65.83, 67.86, 'na identidade dos filhos.'],
    [68.35, 71.31, 'Em 2021, o Talibã\nvoltou ao poder.'],
    [71.84, 75.13, 'Em 2024, novas regras\nrestringiram como as mulheres'],
    [75.13, 77.28, 'podiam mostrar o rosto'],
    [77.5, 79.01, 'e usar a voz em público.'],
    [79.6, 81.6, 'Agora, volte às duas receitas.'],
    [82.04, 82.58, null], // "Mariam." — sobreposição na receita
    [82.91, 83.37, null], // "Nadia."
    [83.82, 87.3, 'Bastam duas palavras pra você\nsaber qual pertence a quem.'],
    [87.74, 89.54, 'Era essa a pergunta da campanha.'],
    [90.06, 91.53, null], // "Onde está o meu nome?" — cartela final
  ];

  // Cenas (tempo de vídeo)
  const T = {
    s1: [0, V(16.55)],
    s2: [V(16.55), V(24.6)],
    s3a: [V(24.6), V(30.4)],
    s3b: [V(30.4), V(39.25)],
    s4: [V(39.25), V(52.34)], // lápide até o fim do silêncio depois de "Ahmad"
    s5: [V(52.34), V(68.2)],
    s6: [V(68.2), V(79.45)],
    s7: [V(79.45), DURATION],
  };

  // Batidas de papel no balcão (mesmo som na abertura e no encerramento)
  const PAPER_TAPS = [0.45, 0.62, T.s7[0] + 0.45, T.s7[0] + 0.62];

  window.TL = { V, LEAD, INSERTS, DURATION, CUES, T, PAPER_TAPS, VOICE_END };
})();
