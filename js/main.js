/* =====================================================
   CHRISTMAS RUN — A NOITE DE NATAL
   Arquivo: js/main.js
   Cena 3D, personagens, controles, obstáculos, itens,
   pontuação, cadastro e ranking local.
   ===================================================== */

import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

/* -----------------------------------------------------
   Utilitários
   ----------------------------------------------------- */
const $ = (id) => document.getElementById(id);
const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const damp = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));

const LANES = [-2.4, 0, 2.4];
const STAND_H = 2.0;
const SLIDE_H = 0.85;
const GRAVITY = 32;
const STORAGE_KEY = "christmasRun.v1";

// Progressão e bônus
const GIFTS_PER_LEVEL = 100;   // presentes para subir de nível
const BASE_SPEED = 15;         // velocidade no nível 1
const LEVEL_SPEED_STEP = 1.8;  // quanto a velocidade sobe por nível (~12%)
const MAX_SPEED = 38;
const START_LIVES = 3;
const MAX_LIVES = 5;
const MAX_SHIELD = 3;
const HIT_GRACE = 2;           // segundos piscando após perder uma vida
const STAR_TIME = 6;           // invencibilidade da estrela
const MAGNET_TIME = 9;         // duração do ímã
const GIFT_POINTS = 50;
const GOLD_VALUE = 5;          // o dourado vale 5 presentes

/* -----------------------------------------------------
   Armazenamento local (cadastro + ranking)
   ----------------------------------------------------- */
const store = {
  async load() {
    try {
      const response = await fetch('/api/data');
      if (!response.ok) throw new Error('Falha ao carregar dados');
      const data = await response.json();
      if (data && data.players) return data;
    } catch (e) { console.error('Não foi possível carregar o banco do servidor:', e); }
    return { players: {}, current: null };
  },
  async save(data) {
    try {
      const response = await fetch('/api/data', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      if (!response.ok) throw new Error('Falha ao salvar dados');
    } catch (e) { console.error('Não foi possível salvar no servidor:', e); }
  }
};
let db = await store.load();

/* -----------------------------------------------------
   Áudio (sintetizado — não precisa de arquivos)
   Barramentos separados para música e efeitos.
   ----------------------------------------------------- */
const PREFS_KEY = "christmasRun.prefs";
const prefs = (() => {
  try { return { music: true, sound: true, ...JSON.parse(localStorage.getItem(PREFS_KEY) || "{}") }; }
  catch (e) { return { music: true, sound: true }; }
})();
const savePrefs = () => { try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch (e) { /* ignora */ } };

const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);

// Jingle Bells (domínio público, J. L. Pierpont, 1857) — em Dó maior.
// Cada item: [nota MIDI, duração em colcheias]. 8 colcheias = 1 compasso.
const G4 = 67, A4 = 69, B4 = 71, C5 = 72, D5 = 74, E5 = 76, F5 = 77, G5 = 79, A5 = 81;
const SONG = [
  // "Dashing through the snow..."
  [G4, 2], [E5, 2], [D5, 2], [C5, 2], [G4, 6], [G4, 1], [G4, 1],
  [G4, 2], [E5, 2], [D5, 2], [C5, 2], [A4, 8],
  [A4, 2], [F5, 2], [E5, 2], [D5, 2], [B4, 8],
  [G5, 2], [G5, 2], [F5, 2], [D5, 2], [E5, 8],
  [G4, 2], [E5, 2], [D5, 2], [C5, 2], [G4, 8],
  [G4, 2], [E5, 2], [D5, 2], [C5, 2], [A4, 6], [A4, 2],
  [A4, 2], [F5, 2], [E5, 2], [D5, 2], [G5, 2], [G5, 2], [G5, 2], [G5, 2],
  [A5, 2], [G5, 2], [F5, 2], [D5, 2], [C5, 4], [G5, 4],
  // "Jingle bells, jingle bells..."
  [E5, 2], [E5, 2], [E5, 4], [E5, 2], [E5, 2], [E5, 4],
  [E5, 2], [G5, 2], [C5, 3], [D5, 1], [E5, 8],
  [F5, 2], [F5, 2], [F5, 3], [F5, 1], [F5, 2], [E5, 2], [E5, 2], [E5, 1], [E5, 1],
  [E5, 2], [D5, 2], [D5, 2], [E5, 2], [D5, 4], [G5, 4],
  [E5, 2], [E5, 2], [E5, 4], [E5, 2], [E5, 2], [E5, 4],
  [E5, 2], [G5, 2], [C5, 3], [D5, 1], [E5, 8],
  [F5, 2], [F5, 2], [F5, 3], [F5, 1], [F5, 2], [E5, 2], [E5, 2], [E5, 1], [E5, 1],
  [G5, 2], [G5, 2], [F5, 2], [D5, 2], [C5, 8]
];
// um acorde por compasso (32 compassos)
const SONG_CHORDS = "CCCF FGGC CCCF FGGC CCCC FCDG CCCC FCGC".replace(/ /g, "").split("");
const CHORDS = {
  C: { bass: 48, notes: [60, 64, 67] },
  F: { bass: 41, notes: [60, 65, 69] },
  G: { bass: 43, notes: [59, 62, 67] },
  D: { bass: 50, notes: [62, 66, 69] }
};
const SONG_EVENTS = (() => {
  const ev = [];
  let u = 0;
  SONG.forEach(([m, d]) => { ev[u] = { m, d }; u += d; });
  ev.length = u;
  return ev;
})();
const SONG_LEN = SONG_EVENTS.length; // 256 colcheias

const audio = {
  ctx: null,
  master: null,
  sfx: null,
  musicBus: null,
  noise: null,
  timer: null,
  u: 0,
  next: 0,
  bpm: 128,

  init() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.55;
      this.master.connect(this.ctx.destination);
      this.sfx = this.ctx.createGain();
      this.sfx.gain.value = prefs.sound ? 1 : 0;
      this.sfx.connect(this.master);
      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = prefs.music ? 0.6 : 0;
      this.musicBus.connect(this.master);
      // ruído branco para os guizos do trenó
      const len = Math.floor(this.ctx.sampleRate * 0.25);
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    } catch (e) { this.ctx = null; }
  },

  setSound(on) {
    prefs.sound = on; savePrefs();
    if (this.sfx) this.sfx.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, 0.03);
  },

  setMusic(on) {
    prefs.music = on; savePrefs();
    if (this.musicBus) this.musicBus.gain.setTargetAtTime(on ? 0.6 : 0, this.ctx.currentTime, 0.08);
    if (on) this.startMusic();
  },

  setLevel(level) { this.bpm = Math.min(170, 128 + (level - 1) * 7); },

  // nota com envelope; "at" é o tempo absoluto do AudioContext
  voice(freq, at, dur, { type = "sine", gain = 0.2, slide = 0, attack = 0.012, dest } = {}) {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, at);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), at + dur);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(gain, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g);
    g.connect(dest || this.sfx);
    o.start(at);
    o.stop(at + dur + 0.05);
  },

  tone(freq, dur = 0.2, { delay = 0, ...opts } = {}) {
    if (!this.ctx || !prefs.sound) return;
    this.voice(freq, this.ctx.currentTime + delay, dur, opts);
  },

  bells(at, gain) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    const hp = this.ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 6500;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.11);
    src.connect(hp); hp.connect(g); g.connect(this.musicBus);
    src.start(at);
    src.stop(at + 0.13);
  },

  click() { this.tone(660, 0.07, { type: "triangle", gain: 0.12 }); },
  move()  { this.tone(420, 0.08, { type: "triangle", gain: 0.07, slide: 120 }); },
  jump()  { this.tone(300, 0.2, { type: "triangle", gain: 0.14, slide: 340 }); },
  slide() { this.tone(240, 0.22, { type: "sawtooth", gain: 0.05, slide: -120 }); },
  gift()  { this.tone(880, 0.12, { gain: 0.16 }); this.tone(1320, 0.22, { gain: 0.14, delay: 0.07 }); },
  gold()  { [988, 1319, 1568, 1976].forEach((f, i) => this.tone(f, 0.25, { type: "triangle", gain: 0.12, delay: i * 0.06 })); },
  heart() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.3, { gain: 0.16, delay: i * 0.08 })); },
  star()  { [523, 784, 1047, 1568, 2093].forEach((f, i) => this.tone(f, 0.35, { type: "square", gain: 0.05, delay: i * 0.05 })); },
  magnet(){ this.tone(220, 0.45, { type: "sawtooth", gain: 0.06, slide: 660 }); this.tone(330, 0.45, { gain: 0.08, slide: 990, delay: 0.05 }); },
  shield(){ this.tone(520, 0.3, { type: "square", gain: 0.08, slide: 400 }); },
  smash() { this.tone(180, 0.18, { type: "square", gain: 0.1, slide: -90 }); this.tone(900, 0.15, { type: "triangle", gain: 0.08, delay: 0.03 }); },
  hurt()  { this.tone(200, 0.35, { type: "sawtooth", gain: 0.16, slide: -120 }); },
  hit()   { this.tone(150, 0.5, { type: "sawtooth", gain: 0.22, slide: -100 }); },
  levelUp() {
    [[523, 0], [659, 0.12], [784, 0.24], [1047, 0.36], [784, 0.52], [1047, 0.64]].forEach(([f, d]) =>
      this.tone(f, 0.32, { type: "triangle", gain: 0.15, delay: d }));
  },

  startMusic() {
    if (this.timer || !this.ctx) return;
    this.next = this.ctx.currentTime + 0.1;
    this.timer = setInterval(() => this.schedule(), 30);
  },

  schedule() {
    if (document.hidden || !prefs.music) return;
    const now = this.ctx.currentTime;
    if (this.next < now - 0.1) this.next = now + 0.05; // voltou de uma pausa longa
    const unit = 60 / this.bpm / 2; // duração de uma colcheia
    while (this.next < now + 0.2) {
      this.playUnit(this.u, this.next, unit);
      this.next += unit;
      this.u = (this.u + 1) % SONG_LEN;
    }
  },

  playUnit(u, at, unit) {
    const bus = this.musicBus;
    const ev = SONG_EVENTS[u];
    if (ev) {
      const f = midi(ev.m);
      const dur = Math.max(0.18, ev.d * unit * 0.95);
      this.voice(f, at, dur, { type: "triangle", gain: 0.085, dest: bus });
      this.voice(f * 2, at, dur * 0.6, { gain: 0.025, dest: bus });     // brilho de caixinha de música
    }
    const beat = u % 8;
    const chord = CHORDS[SONG_CHORDS[Math.floor(u / 8)]];
    if (beat === 0 || beat === 4) {
      const b = chord.bass + (beat === 4 ? 7 : 0);
      this.voice(midi(b), at, unit * 3.4, { type: "triangle", gain: 0.11, dest: bus });
    }
    if (beat === 0) {
      chord.notes.forEach((n) => this.voice(midi(n), at, unit * 7.5, { gain: 0.016, attack: 0.18, dest: bus }));
    }
    if (beat % 2 === 0) this.bells(at, beat === 0 ? 0.05 : 0.03);
    else this.bells(at, 0.012);
  }
};

/* -----------------------------------------------------
   Renderer / Cena / Câmera
   ----------------------------------------------------- */
const canvas = $("game-canvas");
const IS_MOBILE = matchMedia("(pointer: coarse)").matches || Math.min(window.innerWidth, window.innerHeight) < 600;
// Qualidade gráfica: no celular a cena é mais leve (menos luzes, sem bloom,
// resolução menor e sombras simples) para não travar.
const LOW = IS_MOBILE;
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: !LOW, powerPreference: "high-performance", stencil: false });
} catch (err) {
  document.body.insertAdjacentHTML(
    "beforeend",
    '<p style="position:fixed;inset:0;display:flex;align-items:center;justify-content:center;text-align:center;padding:30px;color:#fff;z-index:99;background:#050b1a">Seu navegador não conseguiu iniciar o WebGL. Tente usar o Chrome ou o Edge atualizados.</p>'
  );
  throw err;
}
// Resolução de renderização (diminui sozinha se o aparelho não aguentar)
const MAX_PIXEL_RATIO = Math.min(window.devicePixelRatio || 1, LOW ? 1 : 2);
const MIN_PIXEL_RATIO = LOW ? 0.6 : 0.85;
let pixelRatio = LOW ? Math.min(MAX_PIXEL_RATIO, 0.85) : MAX_PIXEL_RATIO;
renderer.setPixelRatio(pixelRatio);
// sombras desligadas no celular; no computador, sombras suaves
renderer.shadowMap.enabled = !LOW;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

const FOG_COLOR = 0x101d3d;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x050c1f);
scene.fog = new THREE.FogExp2(FOG_COLOR, LOW ? 0.019 : 0.0165);

const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 400);

// Pós-processamento: brilho suave (bloom) nas luzes, janelas e itens mágicos
// (desligado no celular: é o efeito mais pesado da cena)
let composer = null;
if (!LOW) {
  try {
    const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    composer = new EffectComposer(renderer, rt);
    composer.addPass(new RenderPass(scene, camera));
    // só o que é mais claro que 1.25 brilha: lâmpadas, luzinhas, lua, janelas e itens
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(512, 512), 0.65, 0.5, 1.25));
    composer.addPass(new OutputPass());
  } catch (e) { composer = null; }
}

// Luzes noturnas
scene.add(new THREE.HemisphereLight(0x8fb0ff, 0x1a2140, 0.6));

// luar: vem da frente (onde está a lua), as sombras se alongam em direção à câmera
const moonLight = new THREE.DirectionalLight(0xc4d4ff, 1.2);
moonLight.castShadow = !LOW;
moonLight.shadow.mapSize.set(LOW ? 512 : 2048, LOW ? 512 : 2048);
moonLight.shadow.camera.left = -16;
moonLight.shadow.camera.right = 16;
moonLight.shadow.camera.top = 22;
moonLight.shadow.camera.bottom = -16;
moonLight.shadow.camera.near = 1;
moonLight.shadow.camera.far = 70;
moonLight.shadow.bias = -0.0005;
moonLight.shadow.normalBias = 0.03;
scene.add(moonLight);
scene.add(moonLight.target);
const MOON_OFFSET = new THREE.Vector3(-9, 17, -12);

// luz quente que acompanha o jogador (ilumina as costas do personagem)
const warmLight = new THREE.PointLight(0xffc27a, 34, 18, 2);
warmLight.position.set(0, 3.5, 3);
scene.add(warmLight);

// luz de contorno fria (destaca a silhueta do personagem)
const rimLight = new THREE.SpotLight(0x9cc2ff, 26, 16, 0.6, 0.6, 1.6);
rimLight.position.set(2.5, 4, -5);
scene.add(rimLight);
scene.add(rimLight.target);

// luz mágica dos poderes (estrela / ímã)
const powerLight = new THREE.PointLight(0xffd36b, 0, 9, 2);
scene.add(powerLight);

/* -----------------------------------------------------
   Materiais e geometrias compartilhadas
   ----------------------------------------------------- */
const M = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0, ...opts });

const SPHERE = LOW ? new THREE.SphereGeometry(1, 18, 12) : new THREE.SphereGeometry(1, 28, 20);
const CYL = new THREE.CylinderGeometry(1, 1, 1, LOW ? 14 : 20);
const BOX = new THREE.BoxGeometry(1, 1, 1);
const CONE = new THREE.ConeGeometry(1, 1, LOW ? 14 : 22);
const CAPSULE = new THREE.CapsuleGeometry(0.4, 0.45, 6, 18);

// textura procedural (canvas) — usada para pelúcia, saco de pano e neve
function canvasTexture(size, draw, repeat = 1) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  draw(c.getContext("2d"), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  return t;
}
// relevo de pelúcia: muitos tufinhos claros/escuros
const furBump = canvasTexture(128, (g, s) => {
  g.fillStyle = "#808080"; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 900; i++) {
    const v = Math.floor(rand(60, 230));
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.beginPath(); g.arc(rand(0, s), rand(0, s), rand(1, 3.2), 0, Math.PI * 2); g.fill();
  }
}, 3);
// trama de tecido (veludo e saco)
const clothBump = canvasTexture(128, (g, s) => {
  g.fillStyle = "#808080"; g.fillRect(0, 0, s, s);
  for (let y = 0; y < s; y += 2) { g.fillStyle = y % 4 ? "#8a8a8a" : "#747474"; g.fillRect(0, y, s, 1); }
  for (let x = 0; x < s; x += 2) { g.fillStyle = x % 4 ? "rgba(140,140,140,.5)" : "rgba(110,110,110,.5)"; g.fillRect(x, 0, 1, s); }
}, 4);

// veludo com brilho (sheen) no PC; material padrão, mais leve, no celular
const velvet = (color, roughness, sheen, sheenColor, sheenRoughness) => LOW
  ? M(color, { roughness, bumpMap: clothBump, bumpScale: 0.6 })
  : new THREE.MeshPhysicalMaterial({ color, roughness, sheen, sheenColor: new THREE.Color(sheenColor), sheenRoughness, bumpMap: clothBump, bumpScale: 0.6 });
const mats = {
  red: velvet(0xc81b27, 0.7, 1, 0xff7a7a, 0.45),
  redDark: velvet(0x96121d, 0.75, 0.8, 0xff6060, 0.5),
  white: M(0xf7f9fc, { roughness: 0.95 }),
  fur: M(0xf6f8fb, { roughness: 1, bumpMap: furBump, bumpScale: 2.2 }),
  beard: M(0xf1f3f6, { roughness: 1, bumpMap: furBump, bumpScale: 1.6 }),
  skin: M(0xf5c09c, { roughness: 0.72 }),
  pink: M(0xf0877f, { roughness: 0.65 }),
  nose: M(0xec7b76, { roughness: 0.35 }),
  black: M(0x14110f, { roughness: 0.6 }),
  leather: M(0x16110e, { roughness: 0.32, metalness: 0.1 }),
  sole: M(0x2a1d14, { roughness: 0.85 }),
  eye: M(0x1a120c, { roughness: 0.2 }),
  shine: new THREE.MeshBasicMaterial({ color: 0xffffff }),
  mouth: M(0x8b2a2e),
  gold: M(0xf2bd33, { roughness: 0.28, metalness: 0.75 }),
  burlap: M(0x9a6a3a, { roughness: 1, bumpMap: clothBump, bumpScale: 2.5 }),
  rope: M(0xd8b47a, { roughness: 0.9 })
};

function mesh(geo, mat, pos = [0, 0, 0], scale = [1, 1, 1]) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(pos[0], pos[1], pos[2]);
  m.scale.set(scale[0], scale[1], scale[2]);
  return m;
}

// geometrias de anel reaproveitadas (evita criar/enviar geometria nova à GPU a cada obstáculo)
const torusCache = new Map();
function torusGeo(radius, tube) {
  const key = radius + ":" + tube;
  let g = torusCache.get(key);
  if (!g) { g = new THREE.TorusGeometry(radius, tube, LOW ? 8 : 12, LOW ? 24 : 36); torusCache.set(key, g); }
  return g;
}
function torus(radius, tube, mat, pos, scaleZ = 1) {
  const m = new THREE.Mesh(torusGeo(radius, tube), mat);
  m.rotation.x = Math.PI / 2;
  m.position.set(pos[0], pos[1], pos[2]);
  m.scale.set(1, scaleZ, 1);
  return m;
}

/* -----------------------------------------------------
   PERSONAGENS
   Todos retornam { root, body, legL, legR, armL, armR, hatPivot, pompom }
   Os modelos "olham" para +Z.
   ----------------------------------------------------- */

// ---- NOEL: Papai Noel redondo, gordinho e fofo (versão detalhada) ----
function makeNoel() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // pernas: calça de veludo + bota de couro com pelúcia e sola
  const makeLeg = (x) => {
    const p = new THREE.Group();
    p.position.set(x, 0.55, 0);
    p.add(mesh(CYL, mats.redDark, [0, -0.17, 0], [0.2, 0.34, 0.2]));
    p.add(mesh(CYL, mats.leather, [0, -0.38, 0], [0.205, 0.26, 0.205]));
    p.add(mesh(SPHERE, mats.fur, [0, -0.25, 0], [0.245, 0.075, 0.245]));
    p.add(mesh(SPHERE, mats.leather, [0, -0.47, 0.09], [0.215, 0.12, 0.32]));
    p.add(mesh(BOX, mats.sole, [0, -0.545, 0.07], [0.38, 0.04, 0.6]));
    root.add(p);
    return p;
  };
  const legL = makeLeg(-0.24);
  const legR = makeLeg(0.24);

  // barriga enorme e redonda
  body.add(mesh(SPHERE, mats.red, [0, 0.95, 0], [0.72, 0.62, 0.68]));
  // ombros arredondados
  [-1, 1].forEach((s) => body.add(mesh(SPHERE, mats.red, [s * 0.42, 1.33, -0.02], [0.27, 0.22, 0.3])));
  // barra de pelúcia (dupla, fofinha) e gola
  body.add(torus(0.47, 0.1, mats.fur, [0, 0.45, 0], 0.94));
  body.add(torus(0.42, 0.07, mats.fur, [0, 0.37, 0], 0.94));
  body.add(torus(0.4, 0.12, mats.fur, [0, 1.47, 0], 0.94));
  // faixa de pelúcia que acompanha a curva da barriga
  for (let y = 0.5; y <= 1.42; y += 0.075) {
    if (y > 0.84 && y < 1.06) continue; // cinto
    const k = (y - 0.95) / 0.62;
    const z = 0.68 * Math.sqrt(Math.max(0, 1 - k * k));
    body.add(mesh(SPHERE, mats.fur, [0, y, z - 0.015], [0.11, 0.07, 0.06]));
  }
  // botões dourados sobre a pelúcia
  [1.28, 0.7].forEach((y) => {
    const k = (y - 0.95) / 0.62;
    body.add(mesh(SPHERE, mats.gold, [0, y, 0.68 * Math.sqrt(1 - k * k) + 0.04], [0.04, 0.04, 0.025]));
  });
  // cinto de couro + fivela dourada com furo
  body.add(mesh(CYL, mats.leather, [0, 0.95, 0], [0.735, 0.14, 0.695]));
  body.add(mesh(BOX, mats.gold, [0, 0.95, 0.7], [0.32, 0.24, 0.05]));
  body.add(mesh(BOX, mats.leather, [0, 0.95, 0.73], [0.18, 0.12, 0.03]));
  body.add(mesh(BOX, mats.gold, [0, 0.95, 0.75], [0.03, 0.13, 0.02]));

  // saco de presentes nas costas
  const sack = new THREE.Group();
  sack.position.set(0.05, 1.18, -0.7);
  sack.rotation.set(0.18, 0, 0.12);
  sack.add(mesh(SPHERE, mats.burlap, [0, 0, 0], [0.42, 0.54, 0.38]));
  sack.add(mesh(CYL, mats.burlap, [0, 0.55, 0], [0.18, 0.2, 0.15]));
  sack.add(torus(0.17, 0.035, mats.rope, [0, 0.5, 0], 0.8));
  sack.add(mesh(SPHERE, mats.burlap, [0, 0.7, 0], [0.24, 0.1, 0.2]));
  const giftTop = mesh(BOX, M(0x1f8a4c), [0.08, 0.78, 0], [0.18, 0.18, 0.18]);
  giftTop.rotation.set(0.3, 0.5, 0.2);
  sack.add(giftTop);
  sack.add(mesh(BOX, mats.gold, [0.08, 0.78, 0], [0.19, 0.04, 0.19]));
  const giftTop2 = mesh(BOX, M(0x2a62c9), [-0.1, 0.74, 0.04], [0.14, 0.14, 0.14]);
  giftTop2.rotation.set(-0.3, 0.2, -0.4);
  sack.add(giftTop2);
  body.add(sack);
  // braços gordinhos com punho de pelúcia e luvas com polegar
  const SLEEVE = new THREE.CylinderGeometry(0.16, 0.2, 0.58, 18);
  const makeArm = (x, baseZ) => {
    const p = new THREE.Group();
    p.position.set(x, 1.3, 0);
    p.userData.baseZ = baseZ;
    p.rotation.z = baseZ;
    p.add(mesh(SPHERE, mats.red, [0, 0, 0], [0.2, 0.2, 0.2]));
    p.add(mesh(SLEEVE, mats.red, [0, -0.3, 0]));
    p.add(torus(0.18, 0.075, mats.fur, [0, -0.58, 0]));
    p.add(mesh(SPHERE, mats.leather, [0, -0.72, 0], [0.16, 0.17, 0.15]));
    p.add(mesh(SPHERE, mats.leather, [x > 0 ? -0.1 : 0.1, -0.67, 0.09], [0.06, 0.08, 0.06]));
    root.add(p);
    return p;
  };
  const armL = makeArm(-0.62, -0.25);
  const armR = makeArm(0.62, 0.25);

  // cabeça
  const head = new THREE.Group();
  head.position.set(0, 1.82, 0.04);
  root.add(head);
  head.add(mesh(SPHERE, mats.skin, [0, 0, 0], [0.34, 0.33, 0.33]));
  // cabelo branco atrás e dos lados
  head.add(mesh(SPHERE, mats.beard, [0, -0.02, -0.12], [0.36, 0.3, 0.28]));
  [-1, 1].forEach((s) => {
    head.add(mesh(SPHERE, mats.beard, [s * 0.29, -0.06, -0.02], [0.12, 0.17, 0.16]));
    head.add(mesh(SPHERE, mats.skin, [s * 0.33, 0, 0.02], [0.06, 0.09, 0.07])); // orelhas
  });
  [-1, 1].forEach((s) => {
    // olhos com brilho
    head.add(mesh(SPHERE, mats.eye, [s * 0.12, 0.05, 0.3], [0.042, 0.048, 0.03]));
    head.add(mesh(SPHERE, mats.shine, [s * 0.12 + 0.014, 0.066, 0.326], [0.012, 0.012, 0.008]));
    // sobrancelhas fartas
    [0, 1, 2].forEach((i) => {
      const b = mesh(SPHERE, mats.beard, [s * (0.07 + i * 0.05), 0.135 + (i === 1 ? 0.012 : 0), 0.285], [0.045, 0.03, 0.04]);
      head.add(b);
    });
    // bochechas rosadas
    head.add(mesh(SPHERE, mats.pink, [s * 0.2, -0.04, 0.24], [0.09, 0.065, 0.05]));
    // óculos redondos dourados
    const lens = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.009, 8, 28), mats.gold);
    lens.position.set(s * 0.12, 0.05, 0.335);
    head.add(lens);
    const arm = mesh(BOX, mats.gold, [s * 0.25, 0.06, 0.2], [0.012, 0.012, 0.24]);
    arm.rotation.y = s * 0.35;
    head.add(arm);
  });
  head.add(mesh(BOX, mats.gold, [0, 0.06, 0.338], [0.1, 0.01, 0.01]));
  // nariz redondo e brilhante
  head.add(mesh(SPHERE, mats.nose, [0, -0.02, 0.35], [0.085, 0.078, 0.078]));

  // barba farta em cachos, afunilando sobre o peito
  head.add(mesh(SPHERE, mats.beard, [0, -0.2, 0.12], [0.38, 0.34, 0.32]));
  const curls = [
    [-0.27, -0.18, 0.1, 0.13], [0.27, -0.18, 0.1, 0.13],
    [-0.25, -0.32, 0.14, 0.16], [0.25, -0.32, 0.14, 0.16],
    [-0.13, -0.4, 0.26, 0.15], [0.13, -0.4, 0.26, 0.15],
    [0, -0.36, 0.3, 0.14], [-0.17, -0.5, 0.2, 0.13], [0.17, -0.5, 0.2, 0.13],
    [0, -0.52, 0.24, 0.16], [-0.08, -0.63, 0.22, 0.11], [0.08, -0.63, 0.22, 0.11], [0, -0.72, 0.2, 0.09]
  ];
  curls.forEach(([x, y, z, r]) => head.add(mesh(SPHERE, mats.beard, [x, y, z], [r, r * 0.95, r * 0.9])));
  head.add(mesh(SPHERE, mats.mouth, [0, -0.17, 0.43], [0.065, 0.032, 0.03]));
  // bigode volumoso com pontas enroladas
  [-1, 1].forEach((s) => {
    const m = mesh(SPHERE, mats.beard, [s * 0.11, -0.09, 0.36], [0.15, 0.07, 0.09]);
    m.rotation.z = s * 0.3;
    head.add(m);
    head.add(mesh(SPHERE, mats.beard, [s * 0.24, -0.05, 0.31], [0.06, 0.05, 0.06]));
  });

  // gorro de veludo que cai para trás, com pelúcia e pompom
  const hatPivot = new THREE.Group();
  hatPivot.position.set(0, 0.2, 0);
  hatPivot.rotation.set(-0.25, 0, -0.3);
  hatPivot.userData.baseZ = -0.3;
  head.add(hatPivot);
  hatPivot.add(mesh(new THREE.CylinderGeometry(0.24, 0.35, 0.34, 24), mats.red, [0, 0.18, 0]));
  hatPivot.add(torus(0.33, 0.11, mats.fur, [0, 0.02, 0]));
  const tip1 = new THREE.Group();
  tip1.position.set(0, 0.34, 0);
  tip1.rotation.set(-0.55, 0, -0.15);
  tip1.userData.baseZ = -0.15;
  hatPivot.add(tip1);
  tip1.add(mesh(new THREE.CylinderGeometry(0.13, 0.24, 0.3, 20), mats.red, [0, 0.14, 0]));
  const tip2 = new THREE.Group();
  tip2.position.set(0, 0.28, 0);
  tip2.rotation.set(-0.7, 0, -0.1);
  tip2.userData.baseZ = -0.1;
  tip1.add(tip2);
  tip2.add(mesh(new THREE.CylinderGeometry(0.04, 0.13, 0.32, 18), mats.red, [0, 0.15, 0]));
  const pompom = mesh(SPHERE, mats.fur, [0, 0.33, 0], [0.12, 0.12, 0.12]);
  tip2.add(pompom);

  root.scale.setScalar(0.8);
  return { root, body, legL, legR, armL, armR, hatPivot, pompom, tips: [tip1, tip2], sack, kind: "noel" };
}

// ---- ALEX / LUNA: corredores genéricos ----
function makeHumanoid(o) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const coat = M(o.coat);
  const pants = M(o.pants);
  const shoe = M(o.shoe);
  const hair = M(o.hair);
  const scarf = M(o.scarf);

  const makeLeg = (x) => {
    const p = new THREE.Group();
    p.position.set(x, 0.85, 0);
    p.add(mesh(CYL, pants, [0, -0.42, 0], [0.15, 0.84, 0.15]));
    p.add(mesh(SPHERE, shoe, [0, -0.78, 0.07], [0.19, 0.12, 0.28]));
    root.add(p);
    return p;
  };
  const legL = makeLeg(-0.19);
  const legR = makeLeg(0.19);

  const torso = new THREE.Mesh(CAPSULE, coat);
  torso.position.set(0, 1.2, 0);
  torso.scale.set(1, 1, 0.8);
  body.add(torso);
  body.add(torus(0.36, 0.1, scarf, [0, 1.76, 0]));

  const makeArm = (x, baseZ) => {
    const p = new THREE.Group();
    p.position.set(x, 1.55, 0);
    p.userData.baseZ = baseZ;
    p.rotation.z = baseZ;
    p.add(mesh(CYL, coat, [0, -0.3, 0], [0.12, 0.6, 0.12]));
    p.add(mesh(SPHERE, mats.white, [0, -0.64, 0], [0.13, 0.13, 0.13]));
    root.add(p);
    return p;
  };
  const armL = makeArm(-0.5, -0.18);
  const armR = makeArm(0.5, 0.18);

  const head = new THREE.Group();
  head.position.set(0, 2.08, 0);
  root.add(head);
  head.add(mesh(SPHERE, mats.skin, [0, 0, 0], [0.3, 0.3, 0.3]));
  head.add(mesh(SPHERE, hair, [0, 0.06, -0.06], [0.33, 0.3, 0.32]));
  if (o.longHair) head.add(mesh(SPHERE, hair, [0, -0.2, -0.17], [0.3, 0.45, 0.18]));
  [-1, 1].forEach((s) => {
    head.add(mesh(SPHERE, mats.black, [s * 0.1, 0.03, 0.27], [0.035, 0.04, 0.03]));
    head.add(mesh(SPHERE, mats.pink, [s * 0.17, -0.07, 0.23], [0.07, 0.045, 0.04]));
    if (o.ears) {
      const ear = mesh(CONE, mats.skin, [s * 0.32, 0.02, 0], [0.07, 0.24, 0.05]);
      ear.rotation.z = -s * 1.35;
      head.add(ear);
    }
  });
  head.add(mesh(SPHERE, mats.pink, [0, -0.03, 0.3], [0.045, 0.04, 0.04]));
  head.add(mesh(SPHERE, mats.mouth, [0, -0.13, 0.285], [0.06, 0.02, 0.02]));

  const hatPivot = new THREE.Group();
  hatPivot.position.set(0, 0.2, 0);
  hatPivot.rotation.set(-0.2, 0, -0.25);
  hatPivot.userData.baseZ = -0.25;
  head.add(hatPivot);
  const hatMat = M(o.hat);
  hatPivot.add(mesh(CONE, hatMat, [0, o.hatH / 2, 0], [0.33, o.hatH, 0.33]));
  hatPivot.add(torus(0.3, 0.08, o.hatTrim === "gold" ? mats.gold : mats.white, [0, 0.02, 0]));
  const pompom = mesh(SPHERE, o.hatTrim === "gold" ? mats.gold : mats.white, [0, o.hatH + 0.02, 0], [0.1, 0.1, 0.1]);
  hatPivot.add(pompom);

  root.scale.setScalar(0.82);
  return { root, body, legL, legR, armL, armR, hatPivot, pompom, kind: o.kind };
}

const CHARACTERS = {
  alex: {
    label: "Alex",
    laneSpeed: 14, jump: 10.5, shield: 0,
    build: () => makeHumanoid({
      kind: "alex", coat: 0x2b6fd6, pants: 0x262b46, shoe: 0x3a2a1e, hair: 0x4a2c17,
      scarf: 0xd71f2c, hat: 0xd71f2c, hatH: 0.55, hatTrim: "white"
    })
  },
  luna: {
    label: "Luna",
    laneSpeed: 21, jump: 11.5, shield: 0,
    build: () => makeHumanoid({
      kind: "luna", coat: 0x1f9d55, pants: 0x6a2d8f, shoe: 0x5a2a14, hair: 0xe9b948,
      scarf: 0xf2bd33, hat: 0x168043, hatH: 0.7, hatTrim: "gold", longHair: true, ears: true
    })
  },
  noel: {
    label: "Noel",
    laneSpeed: 12, jump: 10, shield: 1,
    build: makeNoel
  }
};

/* -----------------------------------------------------
   Animação dos personagens
   ----------------------------------------------------- */
function animateFigure(fig, t, mode, speed) {
  fig.root.rotation.x = 0;
  fig.root.position.y = 0;
  fig.legL.rotation.set(0, 0, 0);
  fig.legR.rotation.set(0, 0, 0);
  fig.armL.rotation.set(0, 0, fig.armL.userData.baseZ);
  fig.armR.rotation.set(0, 0, fig.armR.userData.baseZ);
  fig.body.position.y = 0;
  fig.body.scale.set(1, 1, 1);
  fig.hatPivot.rotation.z = fig.hatPivot.userData.baseZ;
  fig.pompom.position.y = fig.pompom.userData.baseY ?? (fig.pompom.userData.baseY = fig.pompom.position.y);
  if (fig.tips) fig.tips.forEach((p) => { p.rotation.z = p.userData.baseZ; });
  if (fig.sack) fig.sack.position.y = fig.sack.userData.baseY ?? (fig.sack.userData.baseY = fig.sack.position.y);

  if (mode === "run") {
    const ph = t * (9 + speed * 0.18);
    const s = Math.sin(ph);
    fig.legL.rotation.x = s * 0.95;
    fig.legR.rotation.x = -s * 0.95;
    fig.armL.rotation.x = -s * 0.9;
    fig.armR.rotation.x = s * 0.9;
    fig.body.position.y = Math.abs(Math.cos(ph)) * 0.07;
    fig.root.rotation.x = 0.12;
    if (fig.kind === "noel") {
      // a barriga balança!
      fig.body.scale.set(1 + Math.cos(ph * 2) * 0.018, 1 + Math.sin(ph * 2) * 0.035, 1 + Math.cos(ph * 2) * 0.018);
    }
    fig.hatPivot.rotation.z += Math.sin(ph - 0.8) * 0.07;
    fig.pompom.position.y += Math.abs(Math.sin(ph)) * 0.02;
    if (fig.tips) fig.tips.forEach((p, i) => { p.rotation.z += Math.sin(ph - 1.2 - i * 0.7) * 0.16; });
    if (fig.sack) fig.sack.position.y += Math.abs(Math.sin(ph + 0.6)) * 0.06;
  } else if (mode === "air") {
    fig.legL.rotation.x = -0.9;
    fig.legR.rotation.x = 0.5;
    fig.armL.rotation.x = -2.4;
    fig.armR.rotation.x = -2.4;
    fig.root.rotation.x = 0.05;
    if (fig.kind === "noel") fig.body.scale.set(1.03, 0.97, 1.03);
  } else if (mode === "slide") {
    fig.root.rotation.x = -1.1;
    fig.root.position.y = 0.32;
    fig.legL.rotation.x = -0.15;
    fig.legR.rotation.x = -0.25;
    fig.armL.rotation.x = -1.5;
    fig.armR.rotation.x = -1.5;
  } else if (mode === "fall") {
    const k = clamp(speed, 0, 1);
    fig.root.rotation.x = -1.45 * k;
    fig.root.position.y = 0.35 * k;
    fig.armL.rotation.z = fig.armL.userData.baseZ - 0.8 * k;
    fig.armR.rotation.z = fig.armR.userData.baseZ + 0.8 * k;
  } else {
    // parado: respirando
    const b = Math.sin(t * 2);
    fig.body.scale.set(1 + b * 0.012, 1 + b * 0.012, 1 + b * 0.012);
    fig.armL.rotation.x = Math.sin(t * 1.6) * 0.08;
    fig.armR.rotation.x = -Math.sin(t * 1.6) * 0.08;
    fig.hatPivot.rotation.z += Math.sin(t * 1.4) * 0.04;
  }
}

/* -----------------------------------------------------
   Jogador
   ----------------------------------------------------- */
const playerRoot = new THREE.Group();
const holder = new THREE.Group();
playerRoot.add(holder);
scene.add(playerRoot);

let selectedCharacter = "noel";
let figure = null;

function setCharacter(key) {
  selectedCharacter = CHARACTERS[key] ? key : "alex";
  if (figure) holder.remove(figure.root);
  figure = CHARACTERS[selectedCharacter].build();
  figure.root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  holder.add(figure.root);
  document.querySelectorAll(".character-card").forEach((c) => {
    c.classList.toggle("selected", c.dataset.character === selectedCharacter);
  });
}

const player = {
  lane: 1, x: 0, y: 0, vy: 0, onGround: true, sliding: 0, flash: 0
};

/* -----------------------------------------------------
   Cenário: céu, estrada, neve acumulada, prédios, postes,
   árvores, luzinhas, neblina e neve em camadas
   ----------------------------------------------------- */
const ROAD_LEN = 200;
const ROAD_TILES = 20;
const HDR = (hex, k) => new THREE.Color(hex).multiplyScalar(k);

// Céu noturno em degradê (segue a câmera)
const skyTex = (() => {
  const c = document.createElement("canvas");
  c.width = 4; c.height = 256;
  const g = c.getContext("2d");
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, "#01030b");
  grad.addColorStop(0.3, "#061232");
  grad.addColorStop(0.46, "#1c2d5c");
  grad.addColorStop(0.5, "#101d3d");
  grad.addColorStop(1, "#101d3d");
  g.fillStyle = grad;
  g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();
const skyDome = new THREE.Mesh(
  new THREE.SphereGeometry(320, 32, 16),
  new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false })
);
skyDome.renderOrder = -1;
scene.add(skyDome);

// Brilho radial (postes, lua, itens)
const glowTex = (() => {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.35, "rgba(255,255,255,0.35)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();
const glowSprite = (color, size, opacity = 1) => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity
  }));
  s.scale.set(size, size, 1);
  return s;
};
// versão com material compartilhado, para itens que aparecem e somem o tempo todo
const sharedGlowMats = new Map();
const sharedGlow = (color, size, opacity = 1) => {
  const key = color + ":" + opacity;
  let mat = sharedGlowMats.get(key);
  if (!mat) {
    mat = new THREE.SpriteMaterial({ map: glowTex, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity });
    sharedGlowMats.set(key, mat);
  }
  const s = new THREE.Sprite(mat);
  s.scale.set(size, size, 1);
  return s;
};

// Lua com halo
const moon = new THREE.Mesh(new THREE.SphereGeometry(6, 24, 16), new THREE.MeshBasicMaterial({ color: HDR(0xfff3d1, 1.6), fog: false }));
moon.position.set(-55, 55, -150);
scene.add(moon);
const moonHalo = glowSprite(0xbcd0ff, 70, 0.55);
moonHalo.material.fog = false;
moonHalo.position.copy(moon.position);
scene.add(moonHalo);

(function makeStars() {
  const n = 600;
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const a = rand(0, Math.PI * 2);
    const e = rand(0.12, 1.2);
    const r = 220;
    pos[i * 3] = Math.cos(a) * Math.cos(e) * r;
    pos[i * 3 + 1] = Math.sin(e) * r * 0.8 + 10;
    pos[i * 3 + 2] = -Math.abs(Math.sin(a) * Math.cos(e) * r) - 20;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const stars = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.85 }));
  scene.add(stars);
})();

// Estrada: asfalto molhado, marcas de pneu e neve acumulada nas bordas
function makeRoadTexture() {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 512;
  const g = c.getContext("2d");
  g.fillStyle = "#262d47";
  g.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 2200; i++) {
    g.fillStyle = Math.random() > 0.5 ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.14)";
    g.fillRect(Math.random() * 256, Math.random() * 512, 2, 2);
  }
  // trilhas de pneu mais escuras (asfalto molhado)
  [52, 76, 180, 204].forEach((x) => {
    g.fillStyle = "rgba(10,14,30,0.35)";
    g.fillRect(x - 7, 0, 14, 512);
  });
  // neve acumulada junto ao meio-fio
  [[0, 1], [256, -1]].forEach(([x0, dir]) => {
    const grad = g.createLinearGradient(x0, 0, x0 + dir * 40, 0);
    grad.addColorStop(0, "rgba(232,240,252,1)");
    grad.addColorStop(0.45, "rgba(220,232,248,0.75)");
    grad.addColorStop(1, "rgba(220,232,248,0)");
    g.fillStyle = grad;
    g.fillRect(dir > 0 ? 0 : 216, 0, 40, 512);
    for (let i = 0; i < 40; i++) {
      g.fillStyle = "rgba(230,238,250," + rand(0.25, 0.7) + ")";
      g.beginPath();
      g.ellipse(x0 + dir * rand(14, 44), rand(0, 512), rand(4, 12), rand(8, 26), 0, 0, Math.PI * 2);
      g.fill();
    }
  });
  // manchas de neve pisada no meio
  for (let i = 0; i < 26; i++) {
    g.fillStyle = "rgba(210,224,245," + rand(0.08, 0.22) + ")";
    g.beginPath();
    g.ellipse(rand(40, 216), rand(0, 512), rand(5, 16), rand(10, 30), 0, 0, Math.PI * 2);
    g.fill();
  }
  // tracejado entre as pistas
  g.fillStyle = "rgba(255,240,200,0.6)";
  [89, 166].forEach((x) => g.fillRect(x - 3, 0, 6, 220));
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, ROAD_TILES);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}
const roadTex = makeRoadTexture();

const road = new THREE.Mesh(
  new THREE.PlaneGeometry(8, ROAD_LEN),
  new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.45, metalness: 0.15 })
);
road.rotation.x = -Math.PI / 2;
road.position.set(0, 0, -80);
road.receiveShadow = true;
scene.add(road);

// Campo de neve com cristais que brilham
const SNOW_TILES = 30;
const snowTex = (() => {
  const t = canvasTexture(256, (g, s) => {
    g.fillStyle = "#d9e4f4"; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 160; i++) {
      g.fillStyle = `rgba(${rand() > 0.5 ? "170,190,225" : "255,255,255"},${rand(0.1, 0.3)})`;
      g.beginPath(); g.ellipse(rand(0, s), rand(0, s), rand(6, 22), rand(3, 10), rand(0, 3), 0, Math.PI * 2); g.fill();
    }
    for (let i = 0; i < 260; i++) { g.fillStyle = "#ffffff"; g.fillRect(rand(0, s), rand(0, s), 1.5, 1.5); }
  });
  t.repeat.set(12, SNOW_TILES);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();
const snowField = new THREE.Mesh(
  new THREE.PlaneGeometry(90, ROAD_LEN),
  new THREE.MeshStandardMaterial({ map: snowTex, roughness: 0.95, bumpMap: furBump, bumpScale: 0.6 })
);
snowField.rotation.x = -Math.PI / 2;
snowField.position.set(0, -0.03, -80);
snowField.receiveShadow = true;
scene.add(snowField);

const snowMat = M(0xeef4fd, { roughness: 1, bumpMap: furBump, bumpScale: 1.2 });
[-1, 1].forEach((s) => {
  const curb = new THREE.Mesh(BOX, M(0xcfd9ea, { roughness: 0.95 }));
  curb.scale.set(0.35, 0.18, ROAD_LEN);
  curb.position.set(s * 4.15, 0.07, -80);
  curb.receiveShadow = true;
  scene.add(curb);
});

// Texturas dos prédios (janelas acesas)
function makeBuildingMaterial(base) {
  const make = (lit) => {
    const c = document.createElement("canvas");
    c.width = 256; c.height = 256;
    const g = c.getContext("2d");
    g.fillStyle = lit ? "#000" : base;
    g.fillRect(0, 0, 256, 256);
    const cols = 8, rows = 8;
    const cw = 256 / cols, ch = 256 / rows;
    const seedRand = (() => { let s = base.length * 997 + base.charCodeAt(2) * 31 + 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        const on = seedRand() > 0.52;
        if (lit && !on) continue;
        g.fillStyle = lit ? (seedRand() > 0.7 ? "#ffb870" : "#ffe3a0") : "#101728";
        g.fillRect(col * cw + 7, r * ch + 8, cw - 14, ch - 16);
        if (!lit) { g.fillStyle = "#e8eef8"; g.fillRect(col * cw + 5, r * ch + ch - 9, cw - 10, 3); } // neve na janela
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  return new THREE.MeshStandardMaterial({
    map: make(false), emissive: 0xffffff, emissiveMap: make(true), emissiveIntensity: 2.0, roughness: 0.9
  });
}
const buildingMats = ["#2a2f4a", "#3a2d3f", "#243349", "#33413f", "#40302a"].map(makeBuildingMaterial);

// Postes: cone de luz na neblina e círculo iluminado no chão
const coneTex = (() => {
  const c = document.createElement("canvas");
  c.width = 4; c.height = 128;
  const g = c.getContext("2d");
  const grad = g.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, "#ffffff");
  grad.addColorStop(1, "#000000");
  g.fillStyle = grad;
  g.fillRect(0, 0, 4, 128);
  return new THREE.CanvasTexture(c);
})();
const lightConeMat = new THREE.MeshBasicMaterial({
  map: coneTex, color: 0xffc983, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending,
  depthWrite: false, side: THREE.DoubleSide
});
const LIGHT_CONE = new THREE.ConeGeometry(1.7, 4.8, 24, 1, true);
const poolMat = new THREE.MeshBasicMaterial({
  map: glowTex, color: 0xffb46a, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false
});
const POOL = new THREE.PlaneGeometry(5.5, 5.5);
const poleMat = M(0x2c2f3c, { metalness: 0.5, roughness: 0.5 });
const bulbMat = new THREE.MeshBasicMaterial({ color: HDR(0xffe2a8, 4) });
const treeGreen = M(0x1f6b3a, { roughness: 0.9 });
const trunkMat = M(0x5a3a22);
const LIGHT_COLORS = [0xff3b3b, 0xffd24a, 0x4aa8ff, 0xffffff, 0x6dff8a];
const lightMats = LIGHT_COLORS.map((c) => new THREE.MeshBasicMaterial({ color: HDR(c, 7) }));
const bulbGeo = new THREE.SphereGeometry(1, 8, 6);
const hdrWhite = new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 7, 7) });
const wreathMat = M(0x1d5c34, { roughness: 0.85, bumpMap: furBump, bumpScale: 2 });
const doorMat = M(0x3a2316, { roughness: 0.7 });

function bulbString(points, size) {
  const inst = new THREE.InstancedMesh(bulbGeo, hdrWhite, points.length);
  const m4 = new THREE.Matrix4();
  const col = new THREE.Color();
  points.forEach((p, i) => {
    m4.makeScale(size, size, size).setPosition(p);
    inst.setMatrixAt(i, m4);
    inst.setColorAt(i, col.set(LIGHT_COLORS[i % LIGHT_COLORS.length]));
  });
  return inst;
}

const SEG_LEN = 12;
const SEG_COUNT = LOW ? 10 : 12;
const RING = SEG_LEN * SEG_COUNT;
const scenery = [];

function buildLamp(side) {
  const g = new THREE.Group();
  g.position.x = side * 5.1;
  const pole = mesh(CYL, poleMat, [0, 2.5, 0], [0.07, 5, 0.07]);
  pole.castShadow = true;
  g.add(pole);
  g.add(mesh(BOX, poleMat, [-side * 0.45, 5.0, 0], [0.95, 0.07, 0.07]));
  g.add(mesh(SPHERE, snowMat, [-side * 0.4, 5.07, 0], [0.5, 0.05, 0.08]));   // neve no braço
  g.add(mesh(SPHERE, snowMat, [0, 5.03, 0], [0.11, 0.06, 0.11]));
  g.add(mesh(SPHERE, bulbMat, [-side * 0.85, 4.92, 0], [0.16, 0.16, 0.16]));
  const glow = sharedGlow(0xffd36b, 3.2);
  glow.position.set(-side * 0.85, 4.92, 0);
  g.add(glow);
  const cone = new THREE.Mesh(LIGHT_CONE, lightConeMat);
  cone.position.set(-side * 0.85, 2.52, 0);
  g.add(cone);
  const pool = new THREE.Mesh(POOL, poolMat);
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(-side * 0.85, 0.03, 0);
  g.add(pool);
  // guirlanda no poste
  g.add(torus(0.22, 0.06, wreathMat, [0, 3.1, 0]));
  return g;
}

function buildTree(side) {
  const g = new THREE.Group();
  g.position.x = side * rand(6.3, 7.4);
  g.add(mesh(CYL, trunkMat, [0, 0.4, 0], [0.22, 0.8, 0.22]));
  const tiers = [[1.35, 1.7, 1.2], [1.05, 1.5, 2.2], [0.75, 1.3, 3.1]];
  tiers.forEach(([r, h, y]) => {
    const t = mesh(CONE, treeGreen, [0, y, 0], [r, h, r]);
    t.castShadow = true;
    g.add(t);
    // neve acumulada em cada camada
    g.add(mesh(CONE, snowMat, [0, y + h * 0.24, 0], [r * 0.86, h * 0.55, r * 0.86]));
  });
  const pts = [];
  for (let i = 0; i < 18; i++) {
    const a = rand(0, Math.PI * 2);
    const tier = tiers[i % 3];
    const k = rand(0.1, 0.45);
    const r = tier[0] * (1 - k) + 0.03;
    pts.push(new THREE.Vector3(Math.cos(a) * r, tier[2] - tier[1] / 2 + k * tier[1], Math.sin(a) * r));
  }
  g.add(bulbString(pts, 0.085));
  g.add(mesh(SPHERE, new THREE.MeshBasicMaterial({ color: HDR(0xffd24a, 4) }), [0, 3.85, 0], [0.22, 0.22, 0.22]));
  // montinho de neve na base
  g.add(mesh(SPHERE, snowMat, [0, 0, 0], [1.3, 0.25, 1.3]));
  return g;
}

function buildSegment(i) {
  const g = new THREE.Group();
  g.userData.lamps = [];
  [-1, 1].forEach((side) => {
    const h = pick([9, 12, 15, 18, 11]);
    const b = new THREE.Mesh(BOX, pick(buildingMats));
    const bx = side * rand(9.5, 11);
    b.scale.set(6, h, 11);
    b.position.set(bx, h / 2, 0);
    g.add(b);
    // neve no telhado, com beiral acumulado
    g.add(mesh(BOX, snowMat, [bx, h + 0.2, 0], [6.3, 0.4, 11.3]));
    g.add(mesh(SPHERE, snowMat, [bx - side * 3.1, h + 0.05, 0], [0.35, 0.3, 5.7]));
    const front = bx - side * 3;
    // porta e guirlanda na fachada
    const dz = rand(-3, 3);
    g.add(mesh(BOX, doorMat, [front - side * 0.04, 1.15, dz], [0.1, 2.3, 1.3]));
    const wreath = torus(0.42, 0.13, wreathMat, [front - side * 0.12, 3.0, dz]);
    wreath.rotation.set(0, Math.PI / 2, 0);
    g.add(wreath);
    g.add(mesh(SPHERE, mats.red, [front - side * 0.2, 2.6, dz], [0.1, 0.1, 0.16]));
    // neve acumulada junto à parede e ao meio-fio
    g.add(mesh(SPHERE, snowMat, [front - side * 0.25, 0, rand(-3, 3)], [0.9, 0.5, rand(2.5, 4)]));
    for (let k = 0; k < (LOW ? 1 : 3); k++) {
      g.add(mesh(SPHERE, snowMat, [side * rand(4.5, 4.85), 0.05, -4.5 + k * 4.5 + rand(-1, 1)], [rand(0.45, 0.7), rand(0.22, 0.38), rand(1.4, 2.4)]));
    }
    const lamp = buildLamp(side);
    g.add(lamp);
    g.userData.lamps.push(side * 5.1 - side * 0.85);
    if ((i + (side > 0 ? 1 : 0)) % 2 === 0) {
      const tree = buildTree(side);
      tree.position.z = rand(-2, 2);
      g.add(tree);
    }
  });
  // cordão de luzinhas atravessando a rua
  if (i % 2 === 0) {
    const pts = [];
    const n = 23;
    for (let k = 0; k < n; k++) {
      const t = k / (n - 1);
      const x = -6.6 + t * 13.2;
      pts.push(new THREE.Vector3(x, 7.6 - Math.sin(t * Math.PI) * 1.6, 3));
    }
    g.add(bulbString(pts, 0.11));
    const wire = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x0b0f1c }));
    g.add(wire);
  }
  return g;
}

for (let i = 0; i < SEG_COUNT; i++) {
  const group = buildSegment(i);
  group.position.z = 14 - i * SEG_LEN;
  scene.add(group);
  scenery.push(group);
}

// Luzes reais dos postes: 4 luzes (2 no celular) reaproveitadas pelos postes mais próximos
const lampLights = Array.from({ length: LOW ? 2 : 4 }, () => {
  const l = new THREE.PointLight(0xffc27a, 22, 13, 1.8);
  scene.add(l);
  return l;
});
const lampCandidates = [];

// Neblina baixa: camadas translúcidas que passam pela rua
const mistTex = canvasTexture(256, (g, s) => {
  for (let i = 0; i < 26; i++) {
    const x = rand(30, s - 30), y = rand(s * 0.35, s * 0.75), r = rand(30, 70);
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, "rgba(200,215,245,0.35)");
    grad.addColorStop(1, "rgba(200,215,245,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, s, s);
  }
});
mistTex.wrapS = mistTex.wrapT = THREE.ClampToEdgeWrapping;
mistTex.repeat.set(1, 1);
const MIST_N = LOW ? 4 : 7;
const MIST_SPAN = 98;
const mists = [];
for (let i = 0; i < MIST_N; i++) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(44, 7),
    new THREE.MeshBasicMaterial({ map: mistTex, transparent: true, opacity: 0.5, depthWrite: false, color: 0xb8c8ee })
  );
  m.position.set(rand(-6, 6), 1.6, 4 - i * (MIST_SPAN / MIST_N));
  m.userData.base = rand(0.35, 0.6);
  scene.add(m);
  mists.push(m);
}

// Neve caindo em 3 camadas (fina/longe, média, flocos grandes perto da câmera)
const flakeTex = (() => {
  const c = document.createElement("canvas");
  c.width = c.height = 32;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.5, "rgba(255,255,255,0.7)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
})();
function makeSnowLayer(n, size, opacity, xr, yr, z0, z1, fall, drift) {
  const pos = new Float32Array(n * 3);
  const vel = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    pos[i * 3] = rand(-xr, xr);
    pos[i * 3 + 1] = rand(0, yr);
    pos[i * 3 + 2] = rand(z0, z1);
    vel[i] = rand(fall[0], fall[1]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({
    color: 0xffffff, size: 1, map: flakeTex, transparent: true, opacity, depthWrite: false
  }));
  scene.add(pts);
  return { n, pos, vel, geo, yr, z0, z1, drift };
}
const snowLayers = [
  makeSnowLayer(LOW ? 380 : 1500, 0.08, 0.75, 22, 18, -90, 10, [1.2, 2.4], 0.2),
  makeSnowLayer(LOW ? 200 : 700, 0.15, 0.9, 14, 14, -50, 10, [1.8, 3.2], 0.35),
  makeSnowLayer(LOW ? 60 : 110, 0.32, 0.65, 6, 8, -12, 9, [2.4, 4], 0.6)
];

function updateWorld(dt, worldSpeed) {
  // estrada e campo de neve
  roadTex.offset.y += (worldSpeed * dt) / (ROAD_LEN / ROAD_TILES);
  snowTex.offset.y += (worldSpeed * dt) / (ROAD_LEN / SNOW_TILES);
  // prédios, postes e árvores
  lampCandidates.length = 0;
  scenery.forEach((g) => {
    g.position.z += worldSpeed * dt;
    if (g.position.z > 16) g.position.z -= RING;
    if (g.position.z > -34 && g.position.z < 8) g.userData.lamps.forEach((x) => lampCandidates.push(x, g.position.z));
  });
  // as 4 luzes vão para os postes mais próximos à frente do jogador
  const order = [];
  for (let i = 0; i < lampCandidates.length; i += 2) order.push(i);
  order.sort((a, b) => Math.abs(lampCandidates[a + 1] + 7) - Math.abs(lampCandidates[b + 1] + 7));
  lampLights.forEach((l, k) => {
    const i = order[k];
    if (i === undefined) { l.intensity = 0; return; }
    l.intensity = 22;
    l.position.set(lampCandidates[i], 4.6, lampCandidates[i + 1]);
  });
  // neve
  snowLayers.forEach((L) => {
    const span = L.z1 - L.z0;
    for (let i = 0; i < L.n; i++) {
      const j = i * 3;
      L.pos[j + 1] -= L.vel[i] * dt;
      L.pos[j + 2] += worldSpeed * dt * 0.9;
      L.pos[j] += Math.sin(time * 0.6 + i) * dt * L.drift;
      if (L.pos[j + 1] < 0) L.pos[j + 1] += L.yr;
      if (L.pos[j + 2] > L.z1) L.pos[j + 2] -= span;
    }
    L.geo.attributes.position.needsUpdate = true;
  });
  // neblina baixa (some suavemente perto da câmera)
  mists.forEach((m, i) => {
    m.position.z += worldSpeed * dt * 0.95;
    m.position.x += Math.sin(time * 0.15 + i) * dt * 0.4;
    if (m.position.z > 6) m.position.z -= MIST_SPAN;
    const near = clamp((6 - m.position.z) / 12, 0, 1);
    m.material.opacity = m.userData.base * near;
  });
}

/* -----------------------------------------------------
   Obstáculos e presentes
   ----------------------------------------------------- */
const OM = {
  giftA: M(0xc8202b), giftB: M(0x1f8a4c), giftC: M(0x2a62c9), giftD: M(0x8a3fc4),
  ribbon: M(0xf2bd33, { roughness: 0.4, metalness: 0.4 }),
  wood: M(0x7a4a24), woodDark: M(0x4a2c14),
  snow: M(0xf4f8ff, { roughness: 0.95 }),
  carrot: M(0xf08a24), coal: M(0x15151a),
  candyRed: M(0xe0243a, { roughness: 0.5 }), candyWhite: M(0xffffff, { roughness: 0.5 })
};
const GIFT_MATS = [OM.giftA, OM.giftB, OM.giftC, OM.giftD];

function makeGiftBox(w, h, d, mat) {
  const g = new THREE.Group();
  g.add(mesh(BOX, mat, [0, 0, 0], [w, h, d]));
  g.add(mesh(BOX, OM.ribbon, [0, 0, 0], [w * 1.02, h * 1.02, d * 0.2]));
  g.add(mesh(BOX, OM.ribbon, [0, 0, 0], [w * 0.2, h * 1.02, d * 1.02]));
  g.add(mesh(SPHERE, OM.ribbon, [-w * 0.12, h / 2 + 0.05, 0], [w * 0.14, w * 0.09, w * 0.1]));
  g.add(mesh(SPHERE, OM.ribbon, [w * 0.12, h / 2 + 0.05, 0], [w * 0.14, w * 0.09, w * 0.1]));
  return g;
}

function buildLowObstacle() {
  const g = new THREE.Group();
  const v = Math.floor(Math.random() * 3);
  if (v === 0) {
    const a = makeGiftBox(1.5, 0.55, 1.1, OM.giftA); a.position.y = 0.275; g.add(a);
    const b = makeGiftBox(1.0, 0.4, 0.8, OM.giftB); b.position.set(0.1, 0.75, 0); b.rotation.y = 0.3; g.add(b);
  } else if (v === 1) {
    g.add(mesh(BOX, OM.wood, [0, 0.45, 0], [1.5, 0.9, 1.1]));
    [-0.5, 0, 0.5].forEach((x) => g.add(mesh(BOX, OM.woodDark, [x, 0.45, 0.56], [0.1, 0.92, 0.04])));
    g.add(mesh(BOX, OM.snow, [0, 0.95, 0], [1.56, 0.12, 1.16]));
  } else {
    g.add(mesh(CYL, OM.candyRed, [0, 0.47, 0], [0.7, 0.94, 0.7]));
    [0.2, 0.5, 0.8].forEach((y) => g.add(torus(0.71, 0.06, OM.candyWhite, [0, y, 0])));
    g.add(mesh(CYL, OM.snow, [0, 0.96, 0], [0.72, 0.08, 0.72]));
  }
  return { group: g, bottom: 0, top: 0.95, halfW: 0.8, depth: 1.3 };
}

function buildBlockObstacle() {
  const g = new THREE.Group();
  if (Math.random() > 0.5) {
    // boneco de neve gigante
    g.add(mesh(SPHERE, OM.snow, [0, 0.9, 0], [0.95, 0.9, 0.95]));
    g.add(mesh(SPHERE, OM.snow, [0, 2.0, 0], [0.7, 0.68, 0.7]));
    g.add(mesh(SPHERE, OM.snow, [0, 2.85, 0], [0.48, 0.46, 0.48]));
    const nose = mesh(CONE, OM.carrot, [0, 2.82, 0.55], [0.07, 0.35, 0.07]);
    nose.rotation.x = Math.PI / 2;
    g.add(nose);
    [-1, 1].forEach((s) => g.add(mesh(SPHERE, OM.coal, [s * 0.16, 2.95, 0.42], [0.05, 0.05, 0.05])));
    [0, 1, 2].forEach((i) => g.add(mesh(SPHERE, OM.coal, [0, 2.25 - i * 0.28, 0.66 - i * 0.02], [0.06, 0.06, 0.06])));
    g.add(mesh(CYL, OM.coal, [0, 3.3, 0], [0.3, 0.38, 0.3]));
    g.add(mesh(CYL, OM.coal, [0, 3.14, 0], [0.5, 0.05, 0.5]));
    g.add(torus(0.5, 0.11, OM.candyRed, [0, 2.45, 0]));
  } else {
    // torre de presentes
    const sizes = [1.7, 1.5, 1.3, 1.1];
    let y = 0;
    sizes.forEach((w, i) => {
      const b = makeGiftBox(w, 0.7, w * 0.85, GIFT_MATS[i % 4]);
      b.position.y = y + 0.35;
      b.rotation.y = (i % 2 ? 0.15 : -0.1);
      g.add(b);
      y += 0.7;
    });
    g.add(mesh(SPHERE, OM.ribbon, [0, y + 0.1, 0], [0.3, 0.16, 0.2]));
  }
  return { group: g, bottom: 0, top: 3.0, halfW: 0.9, depth: 1.4 };
}

function buildHighObstacle() {
  const g = new THREE.Group();
  [-1, 1].forEach((s) => g.add(mesh(CYL, OM.wood, [s * 1.15, 1.2, 0], [0.1, 2.4, 0.1])));
  for (let i = 0; i < 7; i++) {
    const seg = mesh(CYL, i % 2 ? OM.candyWhite : OM.candyRed, [-1.02 + i * 0.34, 1.4, 0], [0.17, 0.34, 0.17]);
    seg.rotation.z = Math.PI / 2;
    g.add(seg);
  }
  for (let i = 0; i < 6; i++) {
    g.add(mesh(SPHERE, lightMats[i % lightMats.length], [-0.85 + i * 0.34, 1.2, 0.12], [0.07, 0.07, 0.07]));
  }
  return { group: g, bottom: 1.1, top: 1.7, halfW: 1.1, depth: 0.9 };
}

// presente comum ou dourado
const goldBoxMat = M(0xffc93c, { roughness: 0.22, metalness: 0.85, emissive: 0x7a5200, emissiveIntensity: 1.6 });
function makeGift(gold = false) {
  const g = gold ? makeGiftBox(0.62, 0.62, 0.62, goldBoxMat) : makeGiftBox(0.5, 0.5, 0.5, pick(GIFT_MATS));
  const holderG = new THREE.Group();
  holderG.add(g);
  if (gold) {
    g.children[1].material = g.children[2].material = OM.giftA; // fita vermelha
    holderG.add(sharedGlow(0xffd36b, 2.2, 0.8));
  }
  holderG.userData.inner = g;
  return holderG;
}

// ---- Itens especiais (estrela, coração, escudo, ímã) ----
function starShape(outer, inner, points = 5) {
  const s = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 ? inner : outer;
    const a = (i / (points * 2)) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y); else s.lineTo(x, y);
  }
  s.closePath();
  return s;
}
function heartShape() {
  const s = new THREE.Shape();
  s.moveTo(0, -0.42);
  s.bezierCurveTo(-0.08, -0.3, -0.48, -0.1, -0.44, 0.14);
  s.bezierCurveTo(-0.4, 0.4, -0.08, 0.42, 0, 0.2);
  s.bezierCurveTo(0.08, 0.42, 0.4, 0.4, 0.44, 0.14);
  s.bezierCurveTo(0.48, -0.1, 0.08, -0.3, 0, -0.42);
  return s;
}
const EXTRUDE = { depth: 0.14, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 3 };
const STAR_GEO = new THREE.ExtrudeGeometry(starShape(0.5, 0.22), EXTRUDE).center();
const HEART_GEO = new THREE.ExtrudeGeometry(heartShape(), EXTRUDE).center();
const PW_MATS = {
  star: M(0xffd84a, { roughness: 0.25, metalness: 0.6, emissive: 0xffb400, emissiveIntensity: 3 }),
  heart: M(0xff2f57, { roughness: 0.3, metalness: 0.2, emissive: 0xff1040, emissiveIntensity: 2.5 }),
  shield: new THREE.MeshStandardMaterial({ color: 0x8fdcff, emissive: 0x2a8cff, emissiveIntensity: 0.9, transparent: true, opacity: 0.45, roughness: 0.1, depthWrite: false }),
  snowflake: new THREE.MeshBasicMaterial({ color: HDR(0xdff4ff, 3) }),
  magnet: M(0xe0243a, { roughness: 0.35, metalness: 0.3 }),
  steel: M(0xd8dde6, { roughness: 0.2, metalness: 0.95 })
};
const PW_GLOW = { star: 0xffd36b, heart: 0xff5a7a, shield: 0x6cc8ff, magnet: 0xff7b7b };

const SHIELD_GEO = new THREE.IcosahedronGeometry(0.42, 2);
const MAGNET_GEO = new THREE.TorusGeometry(0.24, 0.1, 12, 24, Math.PI);
function makePowerupModel(type) {
  const g = new THREE.Group();
  const inner = new THREE.Group();
  g.add(inner);
  if (type === "star") {
    inner.add(new THREE.Mesh(STAR_GEO, PW_MATS.star));
  } else if (type === "heart") {
    inner.add(new THREE.Mesh(HEART_GEO, PW_MATS.heart));
  } else if (type === "shield") {
    inner.add(mesh(SHIELD_GEO, PW_MATS.shield));
    for (let k = 0; k < 3; k++) {
      const arm = mesh(BOX, PW_MATS.snowflake, [0, 0, 0], [0.5, 0.05, 0.05]);
      arm.rotation.z = (k * Math.PI) / 3;
      inner.add(arm);
    }
  } else if (type === "magnet") {
    const u = new THREE.Mesh(MAGNET_GEO, PW_MATS.magnet);
    inner.add(u);
    [-1, 1].forEach((s) => {
      inner.add(mesh(CYL, PW_MATS.magnet, [s * 0.24, -0.12, 0], [0.1, 0.24, 0.1]));
      inner.add(mesh(CYL, PW_MATS.steel, [s * 0.24, -0.3, 0], [0.1, 0.12, 0.1]));
    });
  }
  g.add(sharedGlow(PW_GLOW[type], 2.4, 0.85));
  g.userData.inner = inner;
  return g;
}

const obstacles = [];
const gifts = [];
const powerups = [];
const sparkles = [];
const sparkGeo = new THREE.SphereGeometry(0.06, 6, 6);
const sparkMats = {
  gold: new THREE.MeshBasicMaterial({ color: HDR(0xffe08a, 3) }),
  snow: new THREE.MeshBasicMaterial({ color: 0xf2f6ff }),
  red: new THREE.MeshBasicMaterial({ color: HDR(0xff5a7a, 2) }),
  blue: new THREE.MeshBasicMaterial({ color: HDR(0x8fdcff, 2) })
};

function addObstacle(kind, lane, z) {
  const spec = kind === "low" ? buildLowObstacle() : kind === "block" ? buildBlockObstacle() : buildHighObstacle();
  spec.group.position.set(LANES[lane], 0, z);
  spec.group.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  scene.add(spec.group);
  obstacles.push({ kind, lane, x: LANES[lane], z, ...spec, hit: false, fly: null });
}

function addGift(lane, z, y, gold = false) {
  const g = makeGift(gold);
  g.position.set(LANES[lane], y, z);
  scene.add(g);
  gifts.push({ group: g, x: LANES[lane], y, z, baseY: y, phase: rand(0, 6), gold, pulled: false });
}

function addGiftLine(lane, zCenter, count, y, arc = false) {
  for (let i = 0; i < count; i++) {
    const z = zCenter + (i - (count - 1) / 2) * 1.9;
    const yy = arc ? 0.9 + Math.sin((i / (count - 1)) * Math.PI) * 1.0 : y;
    addGift(lane, z, yy, Math.random() < 0.04);
  }
}

function addPowerup(type, lane, z) {
  const g = makePowerupModel(type);
  const y = 1.05;
  g.position.set(LANES[lane], y, z);
  scene.add(g);
  powerups.push({ type, group: g, x: LANES[lane], y, z, baseY: y, phase: rand(0, 6) });
}

// sorteia um item especial no fim da fila de presentes (pista livre)
function maybeSpecial(lane, z) {
  if (Math.random() > 0.32) return;
  const w = [
    ["gold", 32],
    ["magnet", game.magnet > 0 ? 4 : 17],
    ["shield", game.shield >= MAX_SHIELD ? 3 : 16],
    ["star", game.star > 0 ? 3 : 13],
    ["heart", game.lives >= MAX_LIVES ? 3 : game.lives <= 1 ? 26 : 13]
  ];
  let r = rand(0, w.reduce((a, b) => a + b[1], 0));
  const type = w.find(([, n]) => (r -= n) < 0)?.[0] || "gold";
  if (type === "gold") addGift(lane, z, 1.0, true);
  else addPowerup(type, lane, z);
}

function clearWorldObjects() {
  obstacles.forEach((o) => scene.remove(o.group));
  gifts.forEach((g) => scene.remove(g.group));
  powerups.forEach((p) => scene.remove(p.group));
  sparkles.forEach((s) => scene.remove(s.mesh));
  obstacles.length = 0;
  gifts.length = 0;
  powerups.length = 0;
  sparkles.length = 0;
}

const SPAWN_Z = -95;

function spawnWave() {
  const d = clamp(Math.max(game.distance / 1800, (game.level - 1) * 0.3), 0, 1);
  const lanes = [0, 1, 2];
  const shuffled = lanes.sort(() => Math.random() - 0.5);
  const [a, b, c] = shuffled;

  const patterns = ["block", "low", "high"];
  if (d > 0.15) patterns.push("two", "mixA");
  if (d > 0.35) patterns.push("two", "mixB", "highTwo");
  const pat = pick(patterns);
  let free = b;

  switch (pat) {
    case "block":
      addObstacle("block", a, SPAWN_Z);
      addGiftLine(b, SPAWN_Z, 5, 0.9);
      break;
    case "low":
      lanes.forEach((l) => addObstacle("low", l, SPAWN_Z));
      addGiftLine(b, SPAWN_Z, 5, 0.9, true);
      free = -1;
      break;
    case "high":
      lanes.forEach((l) => addObstacle("high", l, SPAWN_Z));
      addGiftLine(c, SPAWN_Z, 5, 0.55);
      free = -1;
      break;
    case "two":
      addObstacle("block", a, SPAWN_Z);
      addObstacle("block", b, SPAWN_Z);
      addGiftLine(c, SPAWN_Z, 6, 0.9);
      free = c;
      break;
    case "mixA":
      addObstacle("block", a, SPAWN_Z);
      addObstacle("low", b, SPAWN_Z);
      addGiftLine(c, SPAWN_Z, 5, 0.9);
      free = c;
      break;
    case "mixB":
      addObstacle("high", a, SPAWN_Z);
      addObstacle("block", b, SPAWN_Z);
      addGiftLine(c, SPAWN_Z, 5, 0.9);
      free = c;
      break;
    case "highTwo":
      addObstacle("high", a, SPAWN_Z);
      addObstacle("high", b, SPAWN_Z);
      addGiftLine(c, SPAWN_Z, 5, 0.9);
      free = c;
      break;
    default:
      addObstacle("block", a, SPAWN_Z);
  }

  // item especial logo depois dos presentes, numa pista sem obstáculo
  maybeSpecial(free >= 0 ? free : pick(lanes), SPAWN_Z - 7);

  // às vezes uma sequência extra só de presentes entre as ondas
  if (Math.random() > 0.55) addGiftLine(pick(lanes), SPAWN_Z + 12, 4, 0.9);
}

const MAX_SPARKLES = LOW ? 40 : 160;
function burst(x, y, z, kind = "gold", count = 8) {
  if (LOW) count = Math.ceil(count / 2);
  count = Math.min(count, MAX_SPARKLES - sparkles.length);
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(sparkGeo, sparkMats[kind] || sparkMats.gold);
    m.position.set(x, y, z);
    scene.add(m);
    sparkles.push({ mesh: m, vx: rand(-2, 2), vy: rand(1, 4), vz: rand(-2, 2), life: 0.5 });
  }
}

// ---- Efeitos ao redor do jogador ----
const starAura = glowSprite(0xffd36b, 4.2, 0.9);
starAura.position.y = 1.0;
starAura.visible = false;
playerRoot.add(starAura);

const shieldBubble = new THREE.Mesh(
  new THREE.SphereGeometry(1.15, 32, 20),
  new THREE.MeshStandardMaterial({ color: 0x8fd8ff, emissive: 0x2f8fff, emissiveIntensity: 0.6, transparent: true, opacity: 0.16, roughness: 0.1, depthWrite: false, side: THREE.DoubleSide })
);
shieldBubble.position.y = 0.95;
shieldBubble.scale.set(1, 1.08, 1);
shieldBubble.visible = false;
playerRoot.add(shieldBubble);

const magnetRing = new THREE.Mesh(
  new THREE.TorusGeometry(0.95, 0.04, 8, 48),
  new THREE.MeshBasicMaterial({ color: HDR(0xff7b9a, 3), transparent: true, opacity: 0.8 })
);
magnetRing.rotation.x = Math.PI / 2;
magnetRing.position.y = 0.08;
magnetRing.visible = false;
playerRoot.add(magnetRing);

/* -----------------------------------------------------
   Estado do jogo
   ----------------------------------------------------- */
const game = {
  state: "menu",     // menu | playing | paused | over
  view: "menu",      // menu | select | play
  speed: 0,
  distance: 0,
  gifts: 0,
  score: 0,
  bonus: 0,          // pontos de presentes e bônus
  level: 1,
  levelDist: 0,
  lives: START_LIVES,
  shield: 0,
  invincible: 0,     // piscando após uma batida
  star: 0,           // invencibilidade da estrela (segundos)
  magnet: 0,         // ímã de presentes (segundos)
  spawnDist: 0,
  nextGap: 20,
  overT: 0,
  shake: 0,
  lastHud: {}
};
let time = 0;

const VIEWS = {
  menu:   { pos: new THREE.Vector3(-0.8, 3.0, 8.4), look: new THREE.Vector3(-2.7, 1.3, -4), fov: 55 },
  select: { pos: new THREE.Vector3(0, 1.7, 5.6), look: new THREE.Vector3(0, -0.15, 0), fov: 48 },
  play:   { pos: new THREE.Vector3(0, 4.3, 7.4), look: new THREE.Vector3(0, 1.3, -9), fov: 62 }
};
const camPos = VIEWS.menu.pos.clone();
const camLook = VIEWS.menu.look.clone();
let camFov = VIEWS.menu.fov;

/* -----------------------------------------------------
   Interface
   ----------------------------------------------------- */
const screens = Array.from(document.querySelectorAll(".screen"));
const hud = $("hud");
const toastEl = $("toast");
let toastTimer = null;
let rankingReturn = "welcome-screen";

const levelBanner = $("level-banner");
let bannerTimer = null;
function showLevelBanner(level, extraShield) {
  levelBanner.innerHTML = "<small>NÍVEL</small><b>" + level + "</b><span>Mais rápido!" + (extraShield ? " +1 escudo de bônus 🛡" : "") + "</span>";
  levelBanner.classList.remove("show");
  void levelBanner.offsetWidth; // reinicia a animação
  levelBanner.classList.add("show");
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => levelBanner.classList.remove("show"), 2600);
}

function hitFlash() {
  const f = $("hit-flash");
  f.classList.remove("show");
  void f.offsetWidth;
  f.classList.add("show");
}

function showToast(msg, ms = 1900) {
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("show"), ms);
}

function showScreen(id) {
  screens.forEach((s) => s.classList.toggle("active", s.id === id));
  if (game.state !== "playing" && game.state !== "paused") {
    game.view = id === "character-screen" ? "select" : "menu";
  }
}

function hideScreens() {
  screens.forEach((s) => s.classList.remove("active"));
}

function updateHud(force = false) {
  const dist = Math.floor(game.distance);
  const score = dist + game.bonus;
  game.score = score;
  const L = game.lastHud;
  if (force || L.dist !== dist) { $("distance").textContent = dist + " m"; L.dist = dist; }
  if (force || L.gifts !== game.gifts) {
    $("gift-count").textContent = game.gifts;
    const inLevel = game.gifts % GIFTS_PER_LEVEL;
    $("level-progress").textContent = inLevel + " / " + GIFTS_PER_LEVEL;
    $("level-bar").style.width = (inLevel / GIFTS_PER_LEVEL) * 100 + "%";
    L.gifts = game.gifts;
  }
  if (force || L.level !== game.level) { $("level").textContent = game.level; L.level = game.level; }
  if (force || L.score !== score) { $("score").textContent = String(score).padStart(6, "0"); L.score = score; }
  if (force || L.lives !== game.lives) {
    const box = $("lives");
    box.replaceChildren();
    for (let i = 0; i < MAX_LIVES; i++) box.appendChild(el("span", "heart" + (i < game.lives ? " on" : ""), "♥"));
    L.lives = game.lives;
  }
  if (force || L.shield !== game.shield) {
    $("shield-count").textContent = game.shield;
    $("pw-shield").classList.toggle("hidden", game.shield <= 0);
    L.shield = game.shield;
  }
  // barras de tempo da estrela e do ímã
  $("pw-star").classList.toggle("hidden", game.star <= 0);
  $("pw-magnet").classList.toggle("hidden", game.magnet <= 0);
  if (game.star > 0) $("star-bar").style.width = (game.star / STAR_TIME) * 100 + "%";
  if (game.magnet > 0) $("magnet-bar").style.width = (game.magnet / MAGNET_TIME) * 100 + "%";
}

/* -----------------------------------------------------
   Cadastro e ranking
   ----------------------------------------------------- */
const digitsOf = (s) => s.replace(/\D/g, "");

function formatPhone(d) {
  d = d.slice(0, 11);
  if (!d.length) return "";
  if (d.length <= 2) return "(" + d;
  const rest = d.slice(2);
  return "(" + d.slice(0, 2) + ") " + (rest.length > 5 ? rest.slice(0, 5) + "-" + rest.slice(5) : rest);
}

$("phone").addEventListener("input", (e) => {
  const input = e.target;
  if (e.inputType && e.inputType.startsWith("delete")) {
    input.value = input.value.replace(/[^\d]+$/, "");
    return;
  }
  input.value = formatPhone(digitsOf(input.value));
});

function fillFormFromProfile() {
  const p = db.current && db.players[db.current];
  if (!p) return;
  $("full-name").value = p.name || "";
  $("nickname").value = p.nickname || "";
  $("phone").value = formatPhone(p.phone || "");
}

function setFormError(msg) { $("form-error").textContent = msg || ""; }

$("register-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  audio.init();
  const name = $("full-name").value.trim().replace(/\s+/g, " ");
  const nick = $("nickname").value.trim();
  const phone = digitsOf($("phone").value);

  if (name.length < 3 || !/\p{L}/u.test(name)) return setFormError("Digite seu nome completo.");
  if (!/^[\p{L}\p{N}_. \-]{3,16}$/u.test(nick)) return setFormError("O apelido deve ter de 3 a 16 caracteres (letras, números, espaço, _ . -).");
  if (phone.length < 10 || phone.length > 11 || phone[0] === "0") return setFormError("Informe o telefone com DDD, por exemplo (67) 99999-9999.");

  const existing = db.players[phone];
  if (existing && existing.nickname.toLowerCase() !== nick.toLowerCase()) {
    return setFormError("Este telefone já está cadastrado com o apelido “" + existing.nickname + "”.");
  }
  const nickTaken = Object.entries(db.players).some(([k, p]) => k !== phone && p.nickname.toLowerCase() === nick.toLowerCase());
  if (nickTaken) return setFormError("Esse apelido já está em uso. Escolha outro.");

  setFormError("");
  db.players[phone] = {
    name,
    nickname: nick,
    phone,
    best: existing ? existing.best : 0,
    games: existing ? existing.games : 0,
    updatedAt: existing ? existing.updatedAt : Date.now()
  };
  db.current = phone;
  await store.save(db);
  audio.click();
  showScreen("character-screen");
});

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}

function renderRanking() {
  const entries = Object.entries(db.players)
    .map(([key, p]) => ({ key, ...p }))
    .filter((p) => p.best > 0)
    .sort((a, b) => b.best - a.best || a.updatedAt - b.updatedAt)
    .slice(0, 10);

  const podium = $("podium");
  const list = $("ranking-list");
  podium.replaceChildren();
  list.replaceChildren();

  if (!entries.length) {
    podium.appendChild(el("p", "empty", "Ninguém correu ainda. Seja o primeiro da noite!"));
    return;
  }

  const medals = ["🥇", "🥈", "🥉"];
  [1, 0, 2].forEach((idx) => {
    const p = entries[idx];
    if (!p) return;
    const step = el("div", "podium-step p" + (idx + 1) + (p.key === db.current ? " me" : ""));
    step.appendChild(el("div", "medal", medals[idx]));
    step.appendChild(el("div", "pname", p.nickname));
    step.appendChild(el("div", "pscore", String(p.best).padStart(6, "0")));
    step.appendChild(el("div", "step-bar", String(idx + 1)));
    podium.appendChild(step);
  });

  entries.slice(3).forEach((p, i) => {
    const row = el("div", "rank-row" + (p.key === db.current ? " me" : ""));
    row.appendChild(el("span", "pos", String(i + 4)));
    row.appendChild(el("span", "nick", p.nickname));
    row.appendChild(el("span", "pts", String(p.best).padStart(6, "0")));
    list.appendChild(row);
  });
}

function openRanking(from) {
  rankingReturn = from;
  renderRanking();
  showScreen("ranking-screen");
}

/* -----------------------------------------------------
   Fluxo do jogo
   ----------------------------------------------------- */
function resetPlayer() {
  player.lane = 1;
  player.x = 0;
  player.y = 0;
  player.vy = 0;
  player.onGround = true;
  player.sliding = 0;
  player.flash = 0;
}

function startGame() {
  audio.init();
  audio.startMusic();
  clearWorldObjects();
  resetPlayer();
  game.state = "playing";
  game.view = "play";
  game.speed = BASE_SPEED;
  game.distance = 0;
  game.gifts = 0;
  game.score = 0;
  game.bonus = 0;
  game.level = 1;
  game.levelDist = 0;
  game.lives = START_LIVES;
  game.shield = CHARACTERS[selectedCharacter].shield;
  game.invincible = 0;
  game.star = 0;
  game.magnet = 0;
  audio.setLevel(1);
  game.spawnDist = 0;
  game.nextGap = 20;
  game.overT = 0;
  game.shake = 0;
  hideScreens();
  hud.classList.remove("hidden");
  updateHud(true);
  const hint = $("control-hint");
  hint.classList.remove("hidden");
  setTimeout(() => hint.classList.add("hidden"), 5500);
  showToast(CHARACTERS[selectedCharacter].shield
    ? "❤️ 3 vidas e 🛡 1 escudo. A cada " + GIFTS_PER_LEVEL + " presentes, o nível sobe!"
    : "❤️ 3 vidas. A cada " + GIFTS_PER_LEVEL + " presentes, o nível sobe!", 3000);
  // primeira onda logo à frente
  spawnWave();
}

function pauseGame() {
  if (game.state !== "playing") return;
  game.state = "paused";
  showScreen("pause-screen");
}

function resumeGame() {
  if (game.state !== "paused") return;
  game.state = "playing";
  hideScreens();
}

function toMenu() {
  game.state = "menu";
  game.view = "menu";
  clearWorldObjects();
  resetPlayer();
  hud.classList.add("hidden");
  $("control-hint").classList.add("hidden");
  showScreen("welcome-screen");
}

function gameOver() {
  if (game.state !== "playing") return;
  game.state = "over";
  game.overT = 0;
  game.shake = 0.5;
  audio.hit();
  updateHud(true);

  const score = game.score;
  const profile = db.current && db.players[db.current];
  let record = false;
  if (profile) {
    profile.games = (profile.games || 0) + 1;
    if (score > (profile.best || 0)) {
      profile.best = score;
      profile.updatedAt = Date.now();
      record = true;
    }
    void store.save(db);
  }

  setTimeout(() => {
    if (game.state !== "over") return;
    $("final-score").textContent = String(score).padStart(6, "0");
    $("final-distance").textContent = Math.floor(game.distance) + " m";
    $("final-gifts").textContent = game.gifts;
    $("final-level").textContent = game.level;
    hud.classList.add("hidden");
    $("control-hint").classList.add("hidden");
    showScreen("gameover-screen");
    if (record && score > 0) showToast("🏆 Novo recorde pessoal!", 2600);
  }, 950);
}

/* -----------------------------------------------------
   Controles do jogador
   ----------------------------------------------------- */
function changeLane(dir) {
  if (game.state !== "playing") return;
  const next = clamp(player.lane + dir, 0, 2);
  if (next === player.lane) return;
  player.lane = next;
  audio.move();
}

function jump() {
  if (game.state !== "playing" || !player.onGround) return;
  player.vy = CHARACTERS[selectedCharacter].jump;
  player.onGround = false;
  player.sliding = 0;
  audio.jump();
}

function slide() {
  if (game.state !== "playing") return;
  if (!player.onGround) {
    player.vy = -22; // mergulho rápido
    return;
  }
  if (player.sliding <= 0) audio.slide();
  player.sliding = 0.75;
}

window.addEventListener("keydown", (e) => {
  if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
  const k = e.key.toLowerCase();
  if (k === "m" && !e.repeat) { toggleMusic(); return; }
  if (["arrowleft", "arrowright", "arrowup", "arrowdown", " "].includes(k)) e.preventDefault();

  if (game.state === "playing") {
    if (k === " " || k === "p" || k === "escape") return pauseGame();
    if (e.repeat) return;
    if (k === "arrowleft" || k === "a") changeLane(-1);
    else if (k === "arrowright" || k === "d") changeLane(1);
    else if (k === "arrowup" || k === "w") jump();
    else if (k === "arrowdown" || k === "s") slide();
  } else if (game.state === "paused") {
    if (k === " " || k === "p" || k === "escape" || k === "enter") resumeGame();
  }
});

// Toque (celular): deslizar para os lados, cima ou baixo
let touchStart = null;
const rootEl = $("game-root");
rootEl.addEventListener("touchstart", (e) => {
  if (game.state !== "playing") return;
  const t = e.changedTouches[0];
  touchStart = { x: t.clientX, y: t.clientY };
}, { passive: true });
rootEl.addEventListener("touchend", (e) => {
  if (!touchStart || game.state !== "playing") return;
  const t = e.changedTouches[0];
  const dx = t.clientX - touchStart.x;
  const dy = t.clientY - touchStart.y;
  touchStart = null;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 28) return;
  if (Math.abs(dx) > Math.abs(dy)) changeLane(dx > 0 ? 1 : -1);
  else if (dy < 0) jump();
  else slide();
}, { passive: true });

document.addEventListener("visibilitychange", () => {
  if (document.hidden) pauseGame();
});

/* -----------------------------------------------------
   Botões da interface
   ----------------------------------------------------- */
function syncAudioButtons() {
  $("sound-toggle").classList.toggle("off", !prefs.sound);
  $("music-toggle").classList.toggle("off", !prefs.music);
}
function toggleMusic() {
  audio.init();
  audio.setMusic(!prefs.music);
  syncAudioButtons();
  showToast(prefs.music ? "♪ Música ligada" : "♪ Música desligada", 1200);
}
$("music-toggle").addEventListener("click", (e) => { e.currentTarget.blur(); toggleMusic(); });
$("sound-toggle").addEventListener("click", (e) => {
  e.currentTarget.blur();
  audio.init();
  audio.startMusic();
  audio.setSound(!prefs.sound);
  syncAudioButtons();
  audio.click();
});
syncAudioButtons();

$("start-button").addEventListener("click", () => {
  audio.init();
  audio.startMusic();
  audio.click();
  fillFormFromProfile();
  setFormError("");
  showScreen("register-screen");
});

$("ranking-button").addEventListener("click", () => { audio.init(); audio.click(); openRanking("welcome-screen"); });
$("see-ranking-button").addEventListener("click", () => { audio.click(); openRanking("gameover-screen"); });
$("ranking-back").addEventListener("click", () => { audio.click(); showScreen(rankingReturn); });

document.querySelectorAll("[data-back]").forEach((b) => {
  b.addEventListener("click", () => { audio.click(); showScreen(b.dataset.back); });
});

document.querySelectorAll(".character-card").forEach((card) => {
  card.addEventListener("click", () => { audio.click(); setCharacter(card.dataset.character); });
});

$("play-button").addEventListener("click", () => { audio.click(); startGame(); });
$("pause-btn").addEventListener("click", () => { audio.click(); pauseGame(); });
$("resume-button").addEventListener("click", () => { audio.click(); resumeGame(); });
$("restart-button").addEventListener("click", () => { audio.click(); startGame(); });
$("again-button").addEventListener("click", () => { audio.click(); startGame(); });

/* -----------------------------------------------------
   Atualização por quadro
   ----------------------------------------------------- */
function updatePlaying(dt) {
  const stats = CHARACTERS[selectedCharacter];

  // velocidade: sobe a cada nível e acelera de leve dentro do nível
  const target = Math.min(MAX_SPEED, BASE_SPEED + (game.level - 1) * LEVEL_SPEED_STEP + Math.min(3, game.levelDist / 300));
  game.speed = damp(game.speed, target, 1.2, dt);
  game.distance += game.speed * dt;
  game.levelDist += game.speed * dt;
  game.invincible = Math.max(0, game.invincible - dt);
  game.star = Math.max(0, game.star - dt);
  game.magnet = Math.max(0, game.magnet - dt);

  // movimento lateral suave
  player.x = damp(player.x, LANES[player.lane], stats.laneSpeed, dt);

  // pulo e queda
  if (!player.onGround) {
    player.vy -= GRAVITY * dt;
    player.y += player.vy * dt;
    if (player.y <= 0) {
      player.y = 0;
      player.vy = 0;
      player.onGround = true;
      burst(player.x, 0.1, 0.2, "snow", 10); // neve levantada ao aterrissar
    }
  }
  if (player.sliding > 0) player.sliding -= dt;

  // gera ondas de obstáculos
  game.spawnDist += game.speed * dt;
  if (game.spawnDist >= game.nextGap) {
    game.spawnDist = 0;
    spawnWave();
  }

  // move obstáculos (os atingidos voam para longe)
  for (let i = obstacles.length - 1; i >= 0; i--) {
    const o = obstacles[i];
    o.z += game.speed * dt;
    if (o.fly) {
      o.fly.vy -= 22 * dt;
      o.group.position.x += o.fly.vx * dt;
      o.group.position.y = Math.max(-3, o.group.position.y + o.fly.vy * dt);
      o.z -= o.fly.vz * dt;
      o.group.rotation.x += o.fly.r * dt;
      o.group.rotation.z += o.fly.r * 0.6 * dt;
    }
    o.group.position.z = o.z;
    if (o.z > 9 || o.group.position.y < -2.5) {
      scene.remove(o.group);
      obstacles.splice(i, 1);
    }
  }

  // move presentes (com o ímã, eles voam até o jogador)
  for (let i = gifts.length - 1; i >= 0; i--) {
    const g = gifts[i];
    g.z += game.speed * dt;
    if (game.magnet > 0 && g.z > -26 && g.z < 1.2) g.pulled = true;
    if (g.pulled) {
      g.x = damp(g.x, player.x, 7, dt);
      g.y = damp(g.y, player.y + 1.0, 7, dt);
      g.z = damp(g.z, 0, 2.5, dt);
      g.group.position.set(g.x, g.y, g.z);
    } else {
      g.group.position.z = g.z;
      g.group.position.y = g.baseY + Math.sin(time * 3 + g.phase) * 0.08;
    }
    g.group.rotation.y += dt * (g.gold ? 3.4 : 2.2);
    if (g.z > 9) {
      scene.remove(g.group);
      gifts.splice(i, 1);
    }
  }

  // move itens especiais
  for (let i = powerups.length - 1; i >= 0; i--) {
    const p = powerups[i];
    p.z += game.speed * dt;
    p.group.position.z = p.z;
    p.group.position.y = p.baseY + Math.sin(time * 3.5 + p.phase) * 0.14;
    p.group.userData.inner.rotation.y += dt * 2.6;
    if (p.z > 9) {
      scene.remove(p.group);
      powerups.splice(i, 1);
    }
  }

  // colisões
  const h = player.sliding > 0 ? SLIDE_H : STAND_H;
  for (const o of obstacles) {
    if (o.hit) continue;
    if (Math.abs(o.z) > o.depth / 2 + 0.45) continue;
    if (Math.abs(o.x - player.x) > o.halfW + 0.42) continue;
    if (player.y + 0.08 >= o.top) continue;
    if (player.y + h - 0.08 <= o.bottom) continue;
    onHit(o);
    if (game.state !== "playing") return;
  }

  // coleta de presentes
  for (let i = gifts.length - 1; i >= 0; i--) {
    const g = gifts[i];
    if (Math.abs(g.z) > 0.9) continue;
    if (Math.abs(g.x - player.x) > 1.0) continue;
    if (g.y < player.y - 0.3 || g.y > player.y + h + 0.2) continue;
    burst(g.x, g.y, g.z, "gold", g.gold ? 16 : 8);
    scene.remove(g.group);
    gifts.splice(i, 1);
    if (g.gold) {
      game.gifts += GOLD_VALUE;
      game.bonus += GOLD_VALUE * GIFT_POINTS;
      audio.gold();
      showToast("🌟 Presente dourado! +" + GOLD_VALUE + " presentes", 1500);
    } else {
      game.gifts++;
      game.bonus += GIFT_POINTS;
      audio.gift();
    }
    checkLevel();
  }

  // coleta de itens especiais
  for (let i = powerups.length - 1; i >= 0; i--) {
    const p = powerups[i];
    if (Math.abs(p.z) > 1.0) continue;
    if (Math.abs(p.x - player.x) > 1.05) continue;
    if (p.y < player.y - 0.4 || p.y > player.y + h + 0.3) continue;
    scene.remove(p.group);
    powerups.splice(i, 1);
    collectPowerup(p);
  }

  updateHud();
}

function collectPowerup(p) {
  if (p.type === "star") {
    game.star = STAR_TIME;
    audio.star();
    burst(p.x, p.y, p.z, "gold", 18);
    showToast("⭐ Estrela! Invencível por " + STAR_TIME + " segundos", 1800);
  } else if (p.type === "heart") {
    burst(p.x, p.y, p.z, "red", 14);
    audio.heart();
    if (game.lives < MAX_LIVES) {
      game.lives++;
      showToast("❤️ Vida extra! Agora você tem " + game.lives, 1700);
    } else {
      game.bonus += 500;
      showToast("❤️ Vidas no máximo: +500 pontos", 1700);
    }
  } else if (p.type === "shield") {
    burst(p.x, p.y, p.z, "blue", 14);
    audio.shield();
    if (game.shield < MAX_SHIELD) {
      game.shield++;
      showToast("🛡 Escudo! Bloqueia a próxima batida", 1700);
    } else {
      game.bonus += 300;
      showToast("🛡 Escudos no máximo: +300 pontos", 1700);
    }
  } else if (p.type === "magnet") {
    game.magnet = MAGNET_TIME;
    burst(p.x, p.y, p.z, "red", 12);
    audio.magnet();
    showToast("🧲 Ímã de presentes por " + MAGNET_TIME + " segundos!", 1700);
  }
  updateHud(true);
}

function checkLevel() {
  const lvl = 1 + Math.floor(game.gifts / GIFTS_PER_LEVEL);
  if (lvl <= game.level) return;
  game.level = lvl;
  game.levelDist = 0;
  game.bonus += 500 * (lvl - 1);
  const extraShield = game.shield < MAX_SHIELD;
  if (extraShield) game.shield++;
  audio.levelUp();
  audio.setLevel(lvl);
  showLevelBanner(lvl, extraShield);
  updateHud(true);
}

function knockAway(o) {
  o.hit = true;
  o.fly = { vx: (o.x <= player.x ? -1 : 1) * rand(4, 7), vy: rand(7, 10), vz: rand(10, 16), r: rand(-8, 8) };
}

function onHit(o) {
  // com a estrela, o Papai Noel quebra tudo pelo caminho
  if (game.star > 0) {
    knockAway(o);
    game.bonus += 100;
    game.shake = Math.max(game.shake, 0.15);
    burst(o.x, 1, o.z, "gold", 12);
    audio.smash();
    return;
  }
  if (game.invincible > 0) return;
  if (game.shield > 0) {
    game.shield--;
    game.invincible = 1.6;
    game.shake = 0.25;
    knockAway(o);
    burst(player.x, 1, 0, "blue", 16);
    audio.shield();
    showToast("🛡 O escudo protegeu você!", 1800);
    updateHud(true);
    return;
  }
  game.lives--;
  if (game.lives <= 0) {
    game.lives = 0;
    updateHud(true);
    gameOver();
    return;
  }
  knockAway(o);
  game.invincible = HIT_GRACE;
  game.shake = 0.45;
  audio.hurt();
  hitFlash();
  showToast("💔 Ai! " + (game.lives === 1 ? "Resta 1 vida" : "Restam " + game.lives + " vidas"), 1800);
  updateHud(true);
}

function updateFigurePose(dt) {
  holderPose(dt);
  let mode = "idle";
  let arg = 0;
  if (game.state === "playing" || game.state === "paused") {
    if (game.state === "paused") mode = "idle";
    else if (!player.onGround) mode = "air";
    else if (player.sliding > 0) mode = "slide";
    else mode = "run";
    arg = game.speed;
  } else if (game.state === "over") {
    mode = "fall";
    arg = game.overT * 3;
  } else if (game.view === "menu") {
    mode = "run";
    arg = 12;
  } else {
    mode = "idle";
  }
  animateFigure(figure, time, mode, arg);

  // piscar quando está invencível
  holder.visible = !(game.invincible > 0 && game.star <= 0 && Math.floor(time * 16) % 2 === 0);

  // efeitos dos poderes
  const active = game.state === "playing" || game.state === "paused";
  starAura.visible = active && game.star > 0;
  if (starAura.visible) {
    const fade = Math.min(1, game.star / 1.2);
    starAura.material.color.setHSL((time * 0.6) % 1, 0.9, 0.62);
    starAura.material.opacity = (0.7 + Math.sin(time * 14) * 0.2) * fade;
    starAura.scale.setScalar(4 + Math.sin(time * 9) * 0.4);
  }
  shieldBubble.visible = active && game.shield > 0;
  if (shieldBubble.visible) {
    shieldBubble.material.opacity = 0.12 + Math.sin(time * 4) * 0.04;
    shieldBubble.rotation.y += dt * 0.8;
  }
  magnetRing.visible = active && game.magnet > 0;
  if (magnetRing.visible) {
    const k = (time * 1.6) % 1;
    magnetRing.scale.setScalar(0.6 + k * 1.2);
    magnetRing.material.opacity = (1 - k) * Math.min(1, game.magnet);
  }
  const pl = active ? (game.star > 0 ? 30 : game.magnet > 0 ? 8 : 0) : 0;
  powerLight.intensity = damp(powerLight.intensity, pl, 8, dt);
  if (game.star > 0) powerLight.color.setHSL((time * 0.6) % 1, 0.9, 0.6);
  else powerLight.color.set(0xff7b9a);
  powerLight.position.set(player.x, player.y + 1.4, 0.6);
}

function holderPose(dt) {
  let target;
  if (game.view === "select") target = Math.sin(time * 0.9) * 0.55;       // de frente para a câmera
  else if (game.view === "menu" && game.state === "menu") target = Math.PI - 0.55; // de costas, 3/4
  else target = Math.PI;                                                     // correndo para a frente
  holder.rotation.y = damp(holder.rotation.y, target, 6, dt);
}

function updateCamera(dt) {
  const v = VIEWS[game.view] || VIEWS.menu;
  const aspect = camera.aspect;
  const portrait = aspect < 1 ? (1 - aspect) : 0;

  const tx = v.pos.x + (game.view === "play" ? player.x * 0.4 : 0);
  const lookX = v.look.x + (game.view === "play" ? player.x * 0.2 : 0);
  const extraBack = portrait * (game.view === "select" ? 4 : 5);
  const extraUp = portrait * (game.view === "play" ? 1.6 : 0.6);

  camPos.x = damp(camPos.x, tx, 5, dt);
  camPos.y = damp(camPos.y, v.pos.y + extraUp, 4, dt);
  camPos.z = damp(camPos.z, v.pos.z + extraBack, 4, dt);
  camLook.x = damp(camLook.x, lookX, 5, dt);
  camLook.y = damp(camLook.y, v.look.y, 4, dt);
  camLook.z = damp(camLook.z, v.look.z, 4, dt);
  camFov = damp(camFov, v.fov + (game.view === "play" ? (game.speed - 15) * 0.15 : 0) + portrait * 16, 3, dt);

  let sx = 0, sy = 0;
  if (game.shake > 0) {
    game.shake = Math.max(0, game.shake - dt);
    sx = rand(-1, 1) * game.shake * 0.35;
    sy = rand(-1, 1) * game.shake * 0.35;
  }
  camera.position.set(camPos.x + sx, camPos.y + sy, camPos.z);
  camera.lookAt(camLook);
  if (Math.abs(camera.fov - camFov) > 0.01) {
    camera.fov = camFov;
    camera.updateProjectionMatrix();
  }
}

function update(dt) {
  time += dt;
  let worldSpeed = 0;

  if (game.state === "playing") {
    updatePlaying(dt);
    worldSpeed = game.speed;
  } else if (game.state === "over") {
    game.overT += dt;
    worldSpeed = game.speed * Math.max(0, 1 - game.overT * 1.6);
    // objetos continuam deslizando até parar
    obstacles.forEach((o) => { o.z += worldSpeed * dt; o.group.position.z = o.z; });
    gifts.forEach((g) => { g.z += worldSpeed * dt; g.group.position.z = g.z; });
    powerups.forEach((p) => { p.z += worldSpeed * dt; p.group.position.z = p.z; });
  } else if (game.state === "menu") {
    worldSpeed = game.view === "select" ? 0.8 : 8;
  }

  updateWorld(dt, worldSpeed);

  // partículas de brilho
  for (let i = sparkles.length - 1; i >= 0; i--) {
    const s = sparkles[i];
    s.life -= dt;
    s.vy -= 9 * dt;
    s.mesh.position.x += s.vx * dt;
    s.mesh.position.y += s.vy * dt;
    s.mesh.position.z += s.vz * dt + worldSpeed * dt;
    s.mesh.scale.setScalar(Math.max(0.01, s.life * 2));
    if (s.life <= 0) {
      scene.remove(s.mesh);
      sparkles.splice(i, 1);
    }
  }

  // posição do jogador
  playerRoot.position.set(player.x, player.y, 0);
  updateFigurePose(dt);

  // luzes acompanham o jogador
  warmLight.position.set(player.x, 3.5, 3);
  moonLight.target.position.set(player.x, 0, -6);
  moonLight.position.copy(moonLight.target.position).add(MOON_OFFSET);
  rimLight.position.set(player.x + 2.5, 4, -5);
  rimLight.target.position.set(player.x, 1, 0);

  updateCamera(dt);
  skyDome.position.copy(camera.position);
}

// --- REDIMENSIONAMENTO E TAXA DE ATUALIZAÇÃO NO CELULAR ---
function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(w, h, false);
  if (composer) {
    composer.setPixelRatio(pixelRatio);
    composer.setSize(w, h);
  }
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
let resizeTimer = null;
function scheduleResize() {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(resize, 120);
}
window.addEventListener("resize", scheduleResize);
window.addEventListener("orientationchange", scheduleResize);

// Qualidade adaptativa: se o FPS ficar baixo, reduz a resolução, depois o
// bloom e, por fim, as sombras. Se sobrar desempenho, volta a subir a resolução.
const perf = { t: 0, frames: 0, cooldown: 2, good: 0 };
// no celular o jogo é limitado a ~40 FPS (30 em telas de 60 Hz), então os limites são menores
const FPS_LOW = IS_MOBILE ? 26 : 45;
const FPS_HIGH = IS_MOBILE ? 36 : 57;
function adaptQuality(rawDt) {
  if (document.hidden || rawDt > 0.25) return; // ignora travadas de troca de aba
  perf.t += rawDt;
  perf.frames++;
  if (perf.t < 1) return;
  const fps = perf.frames / perf.t;
  perf.t = 0; perf.frames = 0;
  if (perf.cooldown > 0) { perf.cooldown--; return; }
  if (fps < FPS_LOW) {
    perf.good = 0;
    perf.cooldown = 1;
    if (pixelRatio > MIN_PIXEL_RATIO + 0.01) {
      pixelRatio = Math.max(MIN_PIXEL_RATIO, pixelRatio - 0.15);
      resize();
    } else if (composer) {
      try { composer.dispose(); } catch (e) { /* ignora */ }
      composer = null;
    } else if (renderer.shadowMap.enabled) {
      renderer.shadowMap.enabled = false;
      moonLight.castShadow = false;
    }
  } else if (fps > FPS_HIGH && pixelRatio < MAX_PIXEL_RATIO - 0.01) {
    if (++perf.good >= 4) {
      perf.good = 0;
      perf.cooldown = 2;
      pixelRatio = Math.min(MAX_PIXEL_RATIO, pixelRatio + 0.1);
      resize();
    }
  } else {
    perf.good = 0;
  }
}

let last = performance.now();
const mobileFrameInterval = 1000 / 40;
function frame(now) {
  requestAnimationFrame(frame);
  if (document.hidden) {
    last = now;
    return;
  }
  if (IS_MOBILE && now - last < mobileFrameInterval) return;
  const raw = (now - last) / 1000;
  const dt = Math.min(0.05, raw || 1 / 60);
  last = now;
  adaptQuality(raw);
  update(dt);
  if (composer) composer.render(dt);
  else renderer.render(scene, camera);
}
requestAnimationFrame(frame);

// Pré-compila os shaders de obstáculos, presentes e itens para evitar
// travadas na primeira vez que cada um aparece na pista.
function warmUpShaders() {
  const tmp = new THREE.Group();
  tmp.position.set(0, -50, 0);
  [buildLowObstacle, buildBlockObstacle, buildHighObstacle].forEach((fn) => {
    for (let k = 0; k < 3; k++) {
      const o = fn().group;
      o.traverse((m) => { if (m.isMesh) m.castShadow = true; });
      tmp.add(o);
    }
  });
  tmp.add(makeGift(false), makeGift(true));
  ["star", "heart", "shield", "magnet"].forEach((t) => tmp.add(makePowerupModel(t)));
  Object.values(sparkMats).forEach((mat) => tmp.add(new THREE.Mesh(sparkGeo, mat)));
  scene.add(tmp);
  try { renderer.compile(scene, camera); } catch (e) { /* ignora */ }
  scene.remove(tmp);
}

/* -----------------------------------------------------
   Início
   ----------------------------------------------------- */
setCharacter("noel");
resize();
warmUpShaders();
// posiciona a câmera já na vista do menu
camera.position.copy(camPos);
camera.lookAt(camLook);

// recupera o último jogador, se houver
if (db.current && !db.players[db.current]) { db.current = null; void store.save(db); }
