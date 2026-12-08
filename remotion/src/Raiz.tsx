import React from "react";
import {Composition} from "remotion";
import {Reels, Props} from "./Reels";

// Tamanho, fps e duração vêm do JSON que o motor gera (--props).
export const Raiz: React.FC = () => (
  <Composition
    id="Reels"
    component={Reels}
    durationInFrames={300}
    fps={30}
    width={1080}
    height={1920}
    defaultProps={{} as Props}
    calculateMetadata={({props}) => ({
      durationInFrames: props.quadros ?? 300,
      fps: props.fps ?? 30,
      width: props.largura ?? 1080,
      height: props.altura ?? 1920,
    })}
  />
);
