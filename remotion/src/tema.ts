import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import "@fontsource/inter/800.css";
import "@fontsource/instrument-serif/400.css";
import "@fontsource/instrument-serif/400-italic.css";
import "@fontsource/jetbrains-mono/500.css";

// Medidas pensadas para 1080 x 1920 (a composição é escalada para outros tamanhos).
export const tema = {
  limao: "#CDF35A",
  limaoForte: "#BEEB3C",
  tinta: "#111114",
  cinza: "#8A8A90",
  sans: "Inter, sans-serif",
  serif: "'Instrument Serif', serif",
  mono: "'JetBrains Mono', monospace",
  // vidro fosco SEM backdrop-filter (no Chromium sem GPU ele às vezes não termina de pintar):
  // o fundo borrado vem do componente FundoVidro (o próprio vídeo, borrado com filter comum)
  vidro: {
    position: "relative",
    overflow: "hidden",
    background: "rgba(246,246,248,0.62)",
    border: "1.5px solid rgba(255,255,255,0.75)",
    boxShadow: "0 24px 70px rgba(0,0,0,0.28)",
    borderRadius: 46,
  } as React.CSSProperties,
  pilula: {
    background: "rgba(250,250,252,0.9)",
    border: "1.5px solid rgba(255,255,255,0.8)",
    boxShadow: "0 12px 40px rgba(0,0,0,0.22)",
  } as React.CSSProperties,
};
