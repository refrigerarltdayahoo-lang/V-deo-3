// Pós-processamento: profundidade de campo, bloom, tone mapping neutro, gradação de cor,
// vinheta, clarão/escurecimento e desfoque direcional (transição em chicote).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null }, contraste: { value: 1.06 }, saturacao: { value: 1.12 }, calor: { value: 0.0 },
    brilho: { value: 0.0 }, vinheta: { value: 0.28 }, flash: { value: 0.0 }, corFlash: { value: new THREE.Color(1, 1, 1) },
    escuro: { value: 0.0 }, aspecto: { value: 1080 / 1920 }, lavado: { value: 0.0 },
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float contraste, saturacao, calor, brilho, vinheta, flash, escuro, aspecto, lavado; uniform vec3 corFlash;
    varying vec2 vUv;
    void main(){
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      c += brilho;
      c = (c - 0.5) * contraste + 0.5;
      float l = dot(c, vec3(0.299, 0.587, 0.114));
      c = mix(vec3(l), c, saturacao);
      c += vec3(0.06, 0.015, -0.05) * calor;
      c = mix(c, vec3(1.0, 0.97, 0.9), lavado * smoothstep(0.35, 1.0, l));
      vec2 d = (vUv - 0.5) * vec2(aspecto, 1.0) * 1.6;
      c *= 1.0 - vinheta * smoothstep(0.35, 1.05, length(d));
      c = mix(c, corFlash, flash);
      c *= 1.0 - escuro;
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    }`,
};

const ChicoteShader = {
  uniforms: { tDiffuse: { value: null }, dir: { value: new THREE.Vector2(0, 0) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform vec2 dir; varying vec2 vUv;
    void main(){
      vec4 s = vec4(0.0); float tot = 0.0;
      for (int i = -12; i <= 12; i++) { float w = 1.0 - abs(float(i)) / 13.0; s += texture2D(tDiffuse, vUv + dir * float(i) / 12.0) * w; tot += w; }
      gl_FragColor = s / tot;
    }`,
};

export class Pos {
  constructor(renderer, cena, camera, w, h) {
    this.r = renderer;
    const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 });
    this.comp = new EffectComposer(renderer, rt);
    this.render = new RenderPass(cena, camera); this.comp.addPass(this.render);
    this.bokeh = new BokehPass(cena, camera, { focus: 5, aperture: 0.0, maxblur: 0.012 }); this.comp.addPass(this.bokeh);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(w / 2, h / 2), 0.32, 0.55, 0.86); this.comp.addPass(this.bloom);
    this.saida = new OutputPass(); this.comp.addPass(this.saida);
    this.grade = new ShaderPass(GradeShader); this.grade.uniforms.aspecto.value = w / h; this.comp.addPass(this.grade);
    this.chicote = new ShaderPass(ChicoteShader); this.comp.addPass(this.chicote);
  }
  ajustar({ foco = 5, abertura = 0, bloom = 0.32, limiarBloom = 0.86, contraste = 1.06, saturacao = 1.12, calor = 0, brilho = 0,
    vinheta = 0.28, flash = 0, corFlash = 0xffffff, escuro = 0, chicote = [0, 0], lavado = 0 } = {}) {
    this.bokeh.enabled = abertura > 1e-5;
    if (this.bokeh.enabled) {
      this.bokeh.uniforms.focus.value = foco; this.bokeh.uniforms.aperture.value = abertura; this.bokeh.uniforms.maxblur.value = 0.014;
    }
    this.bloom.strength = bloom; this.bloom.threshold = limiarBloom;
    const u = this.grade.uniforms;
    u.contraste.value = contraste; u.saturacao.value = saturacao; u.calor.value = calor; u.brilho.value = brilho;
    u.vinheta.value = vinheta; u.flash.value = flash; u.corFlash.value.set(corFlash); u.escuro.value = escuro; u.lavado.value = lavado;
    this.chicote.enabled = Math.hypot(chicote[0], chicote[1]) > 1e-4;
    this.chicote.uniforms.dir.value.set(chicote[0], chicote[1]);
  }
  usar(cena, camera) { this.render.scene = cena; this.render.camera = camera; this.bokeh.scene = cena; this.bokeh.camera = camera; }
  renderizar() { this.comp.render(); }
}
