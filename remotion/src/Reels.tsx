import React, {createContext, useContext, useEffect, useState} from "react";
import {
  AbsoluteFill, OffthreadVideo, Sequence, continueRender, delayRender, interpolate, spring, staticFile,
  useCurrentFrame, useVideoConfig,
} from "remotion";
import {tema} from "./tema";

// --------------------------------------------------------------------------- dados (vêm do motor)
type Palavra = {t: number; fim: number; texto: string};
type Legenda = {em: number; ate: number; palavras: Palavra[]; destaque?: {texto: string; t: number} | null;
  posicao: "baixo" | "topo"};
type Capitulo = {em: number; titulo: string};
type Item = {texto: string; sub?: string; icone?: string; cor?: string; em?: number};
type Cartao = {tipo: "selo" | "lista" | "chips" | "prompt" | "comentario"; em: number; ate: number;
  posicao: "topo" | "baixo"; titulo?: string; titulo_destaque?: string; rotulo?: string; chip?: string;
  subtitulo?: string; texto?: string; rodape?: string; info?: string; itens?: Item[]; realces?: number[]};
type Cena = {tipo: "pastas"; em: number; ate: number; titulo: string; destaque: string; janela: string;
  itens: Item[]; realces?: number[]; atalho?: boolean};
type Atras = {texto: string; em: number; ate: number; y?: number; tamanho?: number};
export type Props = {
  fps: number; largura: number; altura: number; quadros: number; video: string;
  pessoa?: {src: string; em: number; ate: number}[];
  legendas: Legenda[]; capitulos: Capitulo[]; cartoes: Cartao[]; cenas: Cena[]; atras: Atras[];
  posicao_legenda?: number;
};

// --------------------------------------------------------------------------- vidro fosco
const VidroCtx = createContext<{x: number; y: number; video: string}>({x: 0, y: 0, video: ""});
const FundoVidro: React.FC = () => {
  const {x, y, video} = useContext(VidroCtx);
  if (!video) return null;
  return (
    <div style={{position: "absolute", inset: 0, zIndex: -1, overflow: "hidden", borderRadius: "inherit"}}>
      <OffthreadVideo src={staticFile(video)} muted style={{position: "absolute", left: -x, top: -y, width: 1080, height: 1920,
        filter: "blur(26px) saturate(1.5) brightness(1.08)", transform: "scale(1.06)"}} />
      <div style={{position: "absolute", inset: 0, background: "rgba(246,246,248,0.62)"}} />
    </div>
  );
};
const Vidro: React.FC<{style?: React.CSSProperties; children: React.ReactNode}> = ({style, children}) => (
  <div style={{...tema.vidro, background: "transparent", isolation: "isolate", ...style}}>
    <FundoVidro />
    {children}
  </div>
);

// --------------------------------------------------------------------------- utilidades
const useT = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  return f / fps;
};

const entrada = (t: number, em: number, ate: number, fps: number, saida = 0.22) => {
  const s = spring({frame: Math.round((t - em) * fps), fps, config: {damping: 15, mass: 0.7}});
  const fora = interpolate(t, [ate - saida, ate], [1, 0], {extrapolateLeft: "clamp", extrapolateRight: "clamp"});
  return {s: Math.min(1, s), visivel: Math.min(s, fora)};
};

// --------------------------------------------------------------------------- ícones (desenho próprio)
const Pasta: React.FC<{cor?: string; tam?: number}> = ({cor = "#4D8DF7", tam = 46}) => (
  <svg width={tam} height={tam * 0.8} viewBox="0 0 50 40">
    <path d="M2 6a4 4 0 0 1 4-4h12l5 5h21a4 4 0 0 1 4 4v23a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4z" fill={cor} />
    <path d="M2 13h46v21a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4z" fill={cor} opacity={0.85} />
  </svg>
);
const Icone: React.FC<{nome?: string; cor?: string}> = ({nome = "pasta", cor = tema.limao}) => {
  const fundo = {limao: tema.limao, pessego: "#FFD2C2", azul: "#D3E2FF", laranja: "#E8774B"}[cor] ?? cor;
  const desenho: Record<string, React.ReactNode> = {
    pasta: <path d="M8 14h9l3 3h12v13H8z" fill="#2B2B2B" />,
    tesoura: <g stroke="#C2452D" strokeWidth={3} fill="none"><circle cx={13} cy={28} r={4} /><circle cx={27} cy={28} r={4} />
      <path d="M15 25 29 10M25 25 11 10" /></g>,
    camadas: <g fill="#3E6FD8"><path d="M20 9 33 16 20 23 7 16z" /><path d="M9 21l11 6 11-6 2 1-13 7-13-7z" opacity={0.7} /></g>,
    texto: <path d="M11 11h18v4h-7v16h-4V15h-7z" fill="#2B2B2B" />,
    brilho: <path d="M20 6c1 7 3 9 10 10-7 1-9 3-10 10-1-7-3-9-10-10 7-1 9-3 10-10z" fill="#fff" />,
    pessoa: <g fill="#2B2B2B"><circle cx={20} cy={15} r={5} /><path d="M10 31c1-6 5-9 10-9s9 3 10 9z" /></g>,
  };
  return (
    <svg width={64} height={64} viewBox="0 0 40 40">
      <rect width={40} height={40} rx={10} fill={fundo} />
      {desenho[nome] ?? desenho.pasta}
    </svg>
  );
};

// --------------------------------------------------------------------------- legenda (karaokê + palavra-chave)
const Legendas: React.FC<{lista: Legenda[]; y: number}> = ({lista, y}) => {
  const t = useT();
  const {fps} = useVideoConfig();
  const leg = lista.find((l) => t >= l.em && t < l.ate);
  if (!leg) return null;
  const {s, visivel} = entrada(t, leg.em, leg.ate, fps, 0.12);
  const topo = leg.posicao === "topo";
  const d = leg.destaque;
  const ds = d ? spring({frame: Math.round((t - d.t) * fps), fps, config: {damping: 12, mass: 0.6}}) : 0;
  return (
    <div style={{position: "absolute", left: 60, right: 60, top: topo ? 230 : y * 1920 - 40, textAlign: "center",
      opacity: visivel, transform: `translateY(${(1 - s) * 18}px)`}}>
      {leg.palavras.length > 0 && (
        <div style={{fontFamily: tema.sans, fontWeight: 600, fontSize: 52, color: "#fff", lineHeight: 1.15,
          letterSpacing: -0.5, textShadow: "0 2px 14px rgba(0,0,0,0.45)"}}>
          {leg.palavras.map((p, k) => (
            <span key={k} style={{opacity: interpolate(t, [p.t - 0.04, p.t + 0.08], [0.32, 1],
              {extrapolateLeft: "clamp", extrapolateRight: "clamp"})}}>{p.texto}{k < leg.palavras.length - 1 ? " " : ""}</span>
          ))}
        </div>
      )}
      {d && t >= d.t - 0.05 && (
        <div style={{fontFamily: tema.serif, fontStyle: "italic", fontSize: 150, lineHeight: 0.95, color: tema.limao,
          marginTop: 4, letterSpacing: -2, textShadow: "0 4px 30px rgba(0,0,0,0.35)",
          transform: `scale(${0.82 + 0.18 * ds})`, opacity: Math.min(1, ds * 1.4)}}>{d.texto}</div>
      )}
    </div>
  );
};

// --------------------------------------------------------------------------- pílula de capítulo
const Capitulos: React.FC<{lista: Capitulo[]}> = ({lista}) => {
  const t = useT();
  const {fps, durationInFrames} = useVideoConfig();
  if (!lista.length || t < lista[0].em) return null;
  let k = 0;
  lista.forEach((c, i) => { if (t >= c.em) k = i; });
  const atual = lista[k];
  const fimAtual = k + 1 < lista.length ? lista[k + 1].em : durationInFrames / fps;
  const progresso = Math.min(1, (t - atual.em) / Math.max(0.1, fimAtual - atual.em));
  const {s} = entrada(t, lista[0].em, 1e9, fps);
  const troca = spring({frame: Math.round((t - atual.em) * fps), fps, config: {damping: 16}});
  return (
    <div style={{position: "absolute", top: 58 - (1 - s) * 60, left: "50%", transform: "translateX(-50%)",
      ...tema.pilula, borderRadius: 60, padding: "16px 30px 16px 16px", display: "flex", alignItems: "center", gap: 20,
      opacity: s}}>
      <div style={{width: 60, height: 60, borderRadius: 30, background: tema.limao, display: "flex", alignItems: "center",
        justifyContent: "center", fontFamily: tema.mono, fontSize: 24, color: tema.tinta}}>
        <b style={{fontSize: 28}}>{k + 1}</b>/{lista.length}
      </div>
      <div style={{opacity: 0.4 + 0.6 * troca}}>
        <div style={{fontFamily: tema.mono, fontSize: 18, color: tema.cinza, letterSpacing: 2}}>PASSO {String(k + 1).padStart(2, "0")}</div>
        <div style={{fontFamily: tema.sans, fontWeight: 700, fontSize: 32, color: tema.tinta, marginTop: -2,
          whiteSpace: "nowrap"}}>{atual.titulo}</div>
      </div>
      <div style={{display: "flex", gap: 10, marginLeft: 26}}>
        {lista.map((_, i) => (
          <div key={i} style={{width: 46, height: 8, borderRadius: 4, background: "#D6D6DA", overflow: "hidden"}}>
            <div style={{height: "100%", width: i < k ? "100%" : i === k ? `${progresso * 100}%` : "0%",
              background: i < k ? tema.limaoForte : tema.tinta}} />
          </div>
        ))}
      </div>
    </div>
  );
};

// --------------------------------------------------------------------------- cartões de vidro
const Cartoes: React.FC<{lista: Cartao[]; video: string}> = ({lista, video}) => {
  const t = useT();
  const {fps} = useVideoConfig();
  return (
    <>
      {lista.filter((c) => t >= c.em - 0.05 && t < c.ate).map((c, i) => {
        const {s, visivel} = entrada(t, c.em, c.ate, fps);
        const topo = c.posicao === "topo" ? 190 : 1290;
        return (
          <VidroCtx.Provider key={i} value={{x: 90, y: topo, video}}>
            <div style={{position: "absolute", left: 90, right: 90, top: topo, opacity: visivel,
              transform: `translateY(${(1 - s) * (c.posicao === "topo" ? -40 : 50)}px) scale(${0.95 + 0.05 * s})`}}>
              <CorpoCartao c={c} t={t} fps={fps} />
            </div>
          </VidroCtx.Provider>
        );
      })}
    </>
  );
};

const Mono: React.FC<{children: React.ReactNode; cor?: string; tam?: number}> = ({children, cor = tema.cinza, tam = 20}) => (
  <span style={{fontFamily: tema.mono, fontSize: tam, color: cor, letterSpacing: 2}}>{children}</span>
);

const CorpoCartao: React.FC<{c: Cartao; t: number; fps: number}> = ({c, t, fps}) => {
  if (c.tipo === "selo") {
    return (
      <Vidro style={{padding: 26, display: "flex", gap: 30, alignItems: "center"}}>
        <div style={{width: 170, height: 190, borderRadius: 26, background: "linear-gradient(145deg,#F6B58A,#E8774B 60%,#C9552F)",
          display: "flex", alignItems: "center", justifyContent: "center", transform: "rotate(-4deg)",
          boxShadow: "0 10px 30px rgba(0,0,0,0.25)"}}>
          <svg width={90} height={90} viewBox="0 0 40 40"><path d="M20 4c1.4 9 4.6 12.6 14 14-9.4 1.4-12.6 5-14 14-1.4-9-4.6-12.6-14-14 9.4-1.4 12.6-5 14-14z" fill="#fff" /></svg>
        </div>
        <div>
          <div style={{display: "flex", gap: 14, alignItems: "center"}}>
            <Mono>{c.rotulo}</Mono>
            {c.chip && <span style={{background: tema.limao, borderRadius: 30, padding: "4px 14px", fontFamily: tema.sans,
              fontWeight: 700, fontSize: 20}}>{c.chip}</span>}
          </div>
          <div style={{fontFamily: tema.sans, fontWeight: 800, fontSize: 62, color: tema.tinta, marginTop: 6}}>{c.titulo}</div>
          {c.subtitulo && <div style={{fontFamily: tema.serif, fontStyle: "italic", fontSize: 40, color: "#55555B"}}>{c.subtitulo}</div>}
        </div>
      </Vidro>
    );
  }
  if (c.tipo === "lista") {
    const realce = (c.realces ?? []).reduce((acc, r, k) => (t >= r ? k : acc), -1);
    return (
      <Vidro style={{padding: "26px 30px"}}>
        <div style={{display: "flex", alignItems: "center", gap: 16, marginBottom: 14}}>
          <Pasta cor={tema.limaoForte} tam={44} />
          <span style={{fontFamily: tema.sans, fontWeight: 700, fontSize: 36, color: tema.tinta, flex: 1}}>{c.titulo}</span>
          <Mono>{c.info}</Mono>
        </div>
        {(c.itens ?? []).map((it, k) => (
          <div key={k} style={{display: "flex", alignItems: "center", gap: 18, padding: "12px 16px", borderRadius: 18,
            background: k === realce ? tema.limao : "transparent"}}>
            <Mono>{String(k + 1).padStart(2, "0")}</Mono>
            <Pasta tam={40} />
            <span style={{fontFamily: tema.sans, fontWeight: 600, fontSize: 34, color: tema.tinta, flex: 1}}>{it.texto}</span>
            <Mono>{it.sub}</Mono>
          </div>
        ))}
      </Vidro>
    );
  }
  if (c.tipo === "chips") {
    return (
      <Vidro style={{padding: 28}}>
        <div style={{fontFamily: tema.sans, fontWeight: 600, fontSize: 34, color: tema.tinta, marginBottom: 18}}>
          {c.titulo} <span style={{fontFamily: tema.serif, fontStyle: "italic", fontWeight: 400, fontSize: 44}}>{c.titulo_destaque}</span>
        </div>
        <div style={{display: "flex", flexWrap: "wrap", gap: 16}}>
          {(c.itens ?? []).map((it, k) => {
            const em = it.em ?? c.em;
            const s = t < em - 0.05 ? 0 : spring({frame: Math.round((t - em) * fps), fps, config: {damping: 13, mass: 0.6}});
            return (
              <div key={k} style={{width: "48%", background: "#fff", borderRadius: 22, padding: "14px 16px", display: "flex",
                alignItems: "center", gap: 16, boxShadow: "0 4px 14px rgba(0,0,0,0.06)", transform: `scale(${0.85 + 0.15 * s})`,
                opacity: Math.min(1, s * 1.3)}}>
                <Icone nome={it.icone} cor={it.cor} />
                <div>
                  <div style={{fontFamily: tema.sans, fontWeight: 700, fontSize: 32, color: tema.tinta}}>{it.texto}</div>
                  <Mono tam={17}>{it.sub}</Mono>
                </div>
              </div>
            );
          })}
        </div>
      </Vidro>
    );
  }
  if (c.tipo === "prompt") {
    const letras = Math.floor(interpolate(t, [c.em + 0.2, c.ate - 0.4], [0, (c.texto ?? "").length],
      {extrapolateLeft: "clamp", extrapolateRight: "clamp"}));
    return (
      <Vidro style={{padding: 28, minHeight: 230}}>
        <div style={{display: "flex", gap: 14, alignItems: "center", marginBottom: 18}}>
          <div style={{width: 36, height: 36, borderRadius: 8, background: "#E8774B"}} />
          <span style={{fontFamily: tema.sans, fontWeight: 700, fontSize: 32}}>{c.titulo}</span>
        </div>
        <div style={{background: "rgba(255,255,255,0.7)", borderRadius: 16, padding: "16px 20px", fontFamily: tema.mono,
          fontSize: 28, color: tema.tinta}}>› {(c.texto ?? "").slice(0, letras)}<span style={{opacity: (Math.floor(t * 3) % 2) ? 1 : 0}}>▍</span></div>
      </Vidro>
    );
  }
  // comentário (chamada para comentar)
  return (
    <div>
      <Vidro style={{borderRadius: 60, padding: "16px 18px", display: "flex", alignItems: "center", gap: 20}}>
        <div style={{width: 62, height: 62, borderRadius: 31, background: tema.limao, display: "flex", alignItems: "center",
          justifyContent: "center"}}><svg width={34} height={34} viewBox="0 0 40 40"><circle cx={20} cy={14} r={6} fill="#222" /><path d="M8 33c1-7 6-11 12-11s11 4 12 11z" fill="#222" /></svg></div>
        <span style={{fontFamily: tema.sans, fontWeight: 800, fontSize: 46, color: tema.tinta, flex: 1, letterSpacing: 1}}>{c.texto}</span>
        <div style={{width: 62, height: 62, borderRadius: 31, background: tema.limaoForte, display: "flex", alignItems: "center",
          justifyContent: "center"}}><svg width={30} height={30} viewBox="0 0 30 30"><path d="M15 25V6M7 13l8-8 8 8" stroke="#111" strokeWidth={3.4} fill="none" strokeLinecap="round" /></svg></div>
      </Vidro>
      {c.rodape && <div style={{textAlign: "center", marginTop: 26}}><Mono cor="#EDEDED" tam={22}>{c.rodape}</Mono></div>}
      {c.chip && <div style={{display: "flex", justifyContent: "center", marginTop: 18}}>
        <span style={{background: tema.limao, borderRadius: 30, padding: "8px 22px", fontFamily: tema.sans, fontWeight: 700,
          fontSize: 26, display: "flex", gap: 10, alignItems: "center"}}><Pasta cor="#2B2B2B" tam={26} />{c.chip}</span></div>}
    </div>
  );
};

// --------------------------------------------------------------------------- cena cheia (pastas)
const FundoPastel: React.FC = () => (
  <AbsoluteFill style={{background: "#F2F3EE", overflow: "hidden"}}>
    {[["#D9F57A", -200, -150, 760], ["#FFC9A6", 520, 1350, 820], ["#CFE2FF", 650, 300, 600], ["#FFE6B0", -260, 1500, 640]].map(
      ([cor, x, y, r], k) => (
        <div key={k} style={{position: "absolute", left: x as number, top: y as number, width: r as number, height: r as number,
          borderRadius: "50%", background: cor as string, filter: "blur(110px)", opacity: 0.85}} />
      ))}
  </AbsoluteFill>
);

const Cenas: React.FC<{lista: Cena[]}> = ({lista}) => {
  const t = useT();
  const {fps} = useVideoConfig();
  const cena = lista.find((c) => t >= c.em && t < c.ate);
  if (!cena) return null;
  const {s, visivel} = entrada(t, cena.em, cena.ate, fps, 0.15);
  const ds = spring({frame: Math.round((t - cena.em - 0.25) * fps), fps, config: {damping: 11, mass: 0.6}});
  const realce = (cena.realces ?? []).reduce((acc, r, k) => (t >= r ? k : acc), -1);
  return (
    <AbsoluteFill style={{opacity: Math.min(1, visivel * 1.5), transform: `scale(${1.04 - 0.04 * s})`}}>
      <FundoPastel />
      <div style={{position: "absolute", top: 300, left: 0, right: 0, textAlign: "center"}}>
        <div style={{fontFamily: tema.sans, fontWeight: 800, fontSize: 76, color: tema.tinta, letterSpacing: -1.5}}>{cena.titulo}</div>
        <div style={{display: "inline-block", marginTop: 14, background: tema.limao, padding: "0 40px 10px", borderRadius: 18,
          transform: `rotate(-2.5deg) scale(${0.7 + 0.3 * Math.min(1, ds)})`, opacity: Math.min(1, ds * 1.5)}}>
          <span style={{fontFamily: tema.serif, fontStyle: "italic", fontSize: 150, color: tema.tinta, lineHeight: 1.05}}>{cena.destaque}</span>
        </div>
      </div>
      <div style={{position: "absolute", top: 720, left: 90, right: 90, height: 640, background: "#fff", borderRadius: 34,
        boxShadow: "0 40px 100px rgba(0,0,0,0.18)", overflow: "hidden", transform: `translateY(${(1 - s) * 80}px)`}}>
        <div style={{height: 70, borderBottom: "1px solid #ECECEC", display: "flex", alignItems: "center", padding: "0 26px", gap: 12}}>
          {["#FF5F57", "#FEBC2E", "#28C840"].map((c) => <div key={c} style={{width: 20, height: 20, borderRadius: 10, background: c}} />)}
          <span style={{flex: 1, textAlign: "center", fontFamily: tema.sans, fontWeight: 600, fontSize: 28, color: "#333",
            marginRight: 80}}>{cena.janela}</span>
        </div>
        <div style={{display: "flex", height: 570}}>
          <div style={{width: 250, background: "#F5F5F7", padding: "26px 22px", fontFamily: tema.sans, fontSize: 26, color: "#555"}}>
            <div style={{fontFamily: tema.mono, fontSize: 17, color: tema.cinza, marginBottom: 14}}>FAVORITOS</div>
            {["Recentes", "Mesa", "Documentos", "Downloads", "Filmes"].map((n) => (
              <div key={n} style={{padding: "8px 12px", borderRadius: 10, marginBottom: 4,
                background: n === "Mesa" ? "#E4E4E8" : "transparent", color: n === "Mesa" ? "#111" : "#555"}}>{n}</div>))}
          </div>
          <div style={{flex: 1, display: "flex", flexWrap: "wrap", alignContent: "flex-start", gap: 30, padding: 40}}>
            {cena.itens.map((it, k) => {
              const em = cena.em + 0.35 + k * 0.18;
              const si = spring({frame: Math.round((t - em) * fps), fps, config: {damping: 12, mass: 0.6}});
              return (
                <div key={k} style={{width: 170, textAlign: "center", transform: `scale(${(t >= em ? 0.6 + 0.4 * si : 0)})`}}>
                  <Pasta cor={k === realce ? tema.limaoForte : "#9BC3FF"} tam={130} />
                  <div style={{fontFamily: tema.sans, fontWeight: 600, fontSize: 24, color: "#222", marginTop: 8,
                    background: k === realce ? tema.limao : "transparent", borderRadius: 8, padding: "2px 6px"}}>{it.texto}</div>
                  <Mono tam={16}>{it.sub}</Mono>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      {cena.atalho && (
        <div style={{position: "absolute", top: 1420, left: 0, right: 0, display: "flex", justifyContent: "center", gap: 14,
          alignItems: "center", opacity: s}}>
          {["shift", "cmd", "N"].map((k) => <span key={k} style={{background: "#fff", borderRadius: 12, padding: "8px 18px",
            fontFamily: tema.mono, fontSize: 26, boxShadow: "0 3px 0 #D4D4D8"}}>{k}</span>)}
          <span style={{fontFamily: tema.sans, fontSize: 28, color: "#555", marginLeft: 8}}>nova pasta</span>
        </div>
      )}
    </AbsoluteFill>
  );
};

// --------------------------------------------------------------------------- texto gigante atrás da pessoa
const Atras: React.FC<{lista: Atras[]}> = ({lista}) => {
  const t = useT();
  const {fps} = useVideoConfig();
  return (
    <>
      {lista.filter((a) => t >= a.em - 0.05 && t < a.ate).map((a, i) => {
        const {s, visivel} = entrada(t, a.em, a.ate, fps, 0.2);
        return (
          <div key={i} style={{position: "absolute", left: 0, right: 0, top: (a.y ?? 0.2) * 1920, textAlign: "center",
            fontFamily: tema.serif, fontStyle: "italic", fontSize: a.tamanho ?? 330, lineHeight: 0.86, color: tema.limao,
            letterSpacing: -6, opacity: visivel, transform: `translateY(-50%) scale(${0.9 + 0.1 * s})`,
            textShadow: "0 10px 60px rgba(0,0,0,0.25)"}}>{a.texto}</div>
        );
      })}
    </>
  );
};

// --------------------------------------------------------------------------- composição
export const Reels: React.FC<Props> = (p) => {
  const [aguarde] = useState(() => delayRender("carregando fontes"));
  useEffect(() => {
    document.fonts.ready.then(() => continueRender(aguarde));
  }, [aguarde]);
  const {width, fps} = useVideoConfig();
  const escala = width / 1080;
  return (
    <AbsoluteFill style={{background: "#000"}}>
      <OffthreadVideo src={staticFile(p.video)} muted />
      <AbsoluteFill style={{width: 1080, height: 1920, transform: `scale(${escala})`, transformOrigin: "top left"}}>
        <Atras lista={p.atras ?? []} />
      </AbsoluteFill>
      {(p.pessoa ?? []).map((r, k) => (
        <Sequence key={k} from={Math.round(r.em * fps)} durationInFrames={Math.max(1, Math.round((r.ate - r.em) * fps))}>
          <OffthreadVideo src={staticFile(r.src)} transparent muted />
        </Sequence>
      ))}
      <AbsoluteFill style={{width: 1080, height: 1920, transform: `scale(${escala})`, transformOrigin: "top left"}}>
        <Cenas lista={p.cenas ?? []} />
        <Cartoes lista={p.cartoes ?? []} video={p.video} />
        <Legendas lista={p.legendas ?? []} y={p.posicao_legenda ?? 0.74} />
        <Capitulos lista={p.capitulos ?? []} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
