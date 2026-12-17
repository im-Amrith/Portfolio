import * as THREE from 'three';
import { signalHex } from '../../lib/palette';
import { dpr as qualityDpr, onQuality } from '../../lib/perf';

// "Decrypted": a live 3D scene rendered through an ASCII shader.
//  - the scene is drawn to a render target, then every screen cell picks a
//    glyph by brightness (a terminal reading the world),
//  - a lens under the cursor shows the true render ("decrypts" it),
//  - scroll morphs between four objects, one per discipline, and the grid
//    glitches into noise glyphs while it switches,
//  - a click sends a shockwave through the character grid.

const RAMP = ' .:-=+*#%@';
const NOISE = '01<>/\\{}[]$&?!;~^|ABCDEFXZ';
const GLYPHS = RAMP + NOISE;
const GLYPH_PX = 64;
// layer 0 is seen by both passes; these are seen by one only
const LAYER_LENS = 1;
const LAYER_ASCII = 2;
const onLayer = (obj, n) => obj.traverse((o) => o.layers.set(n));

function glyphAtlas() {
  const c = document.createElement('canvas');
  c.width = GLYPH_PX * GLYPHS.length;
  c.height = GLYPH_PX;
  const g = c.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#fff';
  g.font = `500 ${GLYPH_PX * 0.9}px "DM Mono", ui-monospace, monospace`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  [...GLYPHS].forEach((ch, i) => g.fillText(ch, i * GLYPH_PX + GLYPH_PX / 2, GLYPH_PX * 0.54));
  const t = new THREE.CanvasTexture(c);
  t.minFilter = THREE.LinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = false;
  return t;
}

// one shading model for every object: brightness only (the ASCII pass reads luminance)
const objVert = /* glsl */ `
  uniform float uTime, uDisp;
  varying vec3 vN, vV;
  varying vec2 vUv;
  varying float vNoise;
  // cheap 3D value noise
  float h(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float n3(vec3 p){
    vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
    return mix(mix(mix(h(i), h(i+vec3(1,0,0)), f.x), mix(h(i+vec3(0,1,0)), h(i+vec3(1,1,0)), f.x), f.y),
               mix(mix(h(i+vec3(0,0,1)), h(i+vec3(1,0,1)), f.x), mix(h(i+vec3(0,1,1)), h(i+vec3(1,1,1)), f.x), f.y), f.z);
  }
  void main(){
    vUv = uv;
    float n = n3(position * 2.2 + uTime * 0.35) * 0.65 + n3(position * 4.7 - uTime * 0.2) * 0.35;
    vNoise = n;
    vec3 p = position + normal * (n - 0.5) * uDisp;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vN = normalize(normalMatrix * normal);
    vV = -mv.xyz;
    gl_Position = projectionMatrix * mv;
  }
`;
const objFrag = /* glsl */ `
  uniform float uTime, uStripes, uBands, uGain, uAccent;
  varying vec3 vN, vV;
  varying vec2 vUv;
  varying float vNoise;
  void main(){
    vec3 n = normalize(vN);
    vec3 v = normalize(vV);
    vec3 L = normalize(vec3(-0.5, 0.8, 0.6));
    float lam = max(dot(n, L), 0.0);
    float rim = pow(1.0 - max(dot(n, v), 0.0), 2.5);
    float spec = pow(max(dot(reflect(-L, n), v), 0.0), 24.0);
    float lum = 0.06 + lam * 0.75 + rim * 0.55 + spec * 0.6;
    // data flowing along a pipe
    if (uStripes > 0.0) lum *= 0.45 + 0.75 * smoothstep(0.62, 0.72, fract(vUv.x * uStripes - uTime * 0.9));
    // thought bands across the neural core
    if (uBands > 0.0) lum *= 0.65 + 0.6 * smoothstep(0.55, 0.75, fract(vNoise * 5.0 - uTime * 0.25));
    // r/g: brightness for the glyphs, b: accent mask for the lens
    gl_FragColor = vec4(lum * uGain, lum * uGain, uAccent, 1.0);
  }
`;

const asciiFrag = /* glsl */ `
  uniform sampler2D tScene, tLens, tGlyph;
  uniform vec2 uRes, uMouse;
  uniform float uCell, uLens, uGlitch, uTime, uShockT, uCount, uHover;
  uniform vec2 uShock;
  uniform vec3 uInk, uPaper, uSignal;
  varying vec2 vUv;
  float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
  void main(){
    vec2 frag = vUv * uRes;
    // shockwave: a ring travelling out from the click pushes the grid
    vec2 d = frag - uShock;
    float r = length(d);
    float front = uShockT * 1100.0;
    float wave = exp(-pow((r - front) / 60.0, 2.0)) * exp(-uShockT * 1.6);
    frag -= normalize(d + 1e-4) * wave * 26.0;

    vec2 cell = floor(frag / uCell);
    vec2 inCell = fract(frag / uCell);
    vec2 sUv = (cell + 0.5) * uCell / uRes;
    float raw = texture2D(tScene, sUv).r;
    // lift the mids so the object reads in dense glyphs, keep black empty
    float lum = raw < 0.015 ? 0.0 : clamp(pow(raw, 0.62) * 1.12, 0.0, 1.0);
    lum = clamp(lum + wave * 0.5, 0.0, 1.0);

    float idx = floor(clamp(lum, 0.0, 0.999) * 10.0);
    // glitch while switching: cells flicker into noise glyphs
    float flick = hash(cell + floor(uTime * 14.0));
    bool noisy = flick < uGlitch * (0.06 + lum * 0.95);
    if (noisy) idx = 10.0 + floor(hash(cell * 1.73 + floor(uTime * 20.0)) * (uCount - 10.0));
    float g = texture2D(tGlyph, vec2((idx + inCell.x) / uCount, inCell.y)).r;

    vec3 glyphCol = mix(uPaper * (0.72 + 0.28 * lum), uSignal, smoothstep(0.92, 1.0, lum));
    if (noisy) glyphCol = mix(uSignal, uPaper, hash(cell + 3.1));
    vec3 col = uInk + glyphCol * g;
    // the empty screen still reads as a screen: faint dots on every cell
    float dotG = 1.0 - smoothstep(0.0, 0.09, length(inCell - 0.5));
    col += uPaper * dotG * 0.06 * step(lum, 0.06);

    // decrypt lens: the true render, tinted, with a little dispersion
    float m = length(vUv * uRes - uMouse);
    float lensR = uLens * (0.85 + 0.15 * uHover);
    float inLens = 1.0 - smoothstep(lensR - 1.5, lensR, m);
    if (inLens > 0.0) {
      vec2 dir = (vUv * uRes - uMouse) / uRes;
      vec4 c0 = texture2D(tLens, vUv);
      float lr = texture2D(tLens, vUv + dir * 0.025).r;
      float lb = texture2D(tLens, vUv - dir * 0.025).r;
      vec3 real = vec3(lr, c0.r, lb);
      // blueprint grid behind the decrypted object
      vec2 gp = vUv * uRes / (uCell * 2.0);
      vec2 gl = abs(fract(gp) - 0.5);
      float grid = (1.0 - smoothstep(0.0, 0.04, 0.5 - max(gl.x, gl.y))) * 0.07;
      vec3 tint = mix(uInk * 1.4 + uPaper * grid, uPaper, smoothstep(0.05, 0.9, real));
      // accent parts glow in the accent colour
      float acc = texture2D(tLens, vUv).b;
      tint = mix(tint, uSignal * (0.75 + 0.5 * c0.r), clamp(acc, 0.0, 1.0));
      tint = mix(tint, uSignal, smoothstep(0.9, 1.0, c0.r) * (1.0 - acc) * 0.35);
      // scanlines inside the lens
      tint *= 0.9 + 0.1 * sin(vUv.y * uRes.y * 1.6);
      col = mix(col, tint, inLens);
    }
    float ring = smoothstep(lensR - 1.5, lensR, m) - smoothstep(lensR, lensR + 1.5, m);
    col = mix(col, uSignal, ring * 0.95);
    gl_FragColor = vec4(col, 1.0);
  }
`;

export function createAsciiScene(host, { eventTarget = host, reducedMotion = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(qualityDpr(1.5));
  renderer.setClearColor(0x000000, 1);
  renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
  host.appendChild(renderer.domElement);

  // ---------- the 3D scene (drawn to a render target) ----------
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
  camera.position.set(0, 0, 7.2);
  const rt = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: true });
  const rtLens = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: true });

  const mats = [];
  const mat = (opts = {}) => {
    const m = new THREE.ShaderMaterial({
      vertexShader: objVert,
      fragmentShader: objFrag,
      uniforms: {
        uTime: { value: 0 },
        uDisp: { value: opts.disp ?? 0 },
        uStripes: { value: opts.stripes ?? 0 },
        uBands: { value: opts.bands ?? 0 },
        uGain: { value: opts.gain ?? 1 },
        uAccent: { value: opts.accent ?? 0 },
      },
    });
    mats.push(m);
    return m;
  };

  const rig = new THREE.Group(); // shifted right on wide screens
  scene.add(rig);
  const scenes = [];

  // 01 AI & ML: a breathing neural core with satellites
  {
    const g = new THREE.Group();
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.25, 48), mat({ disp: 0.55, bands: 1 }));
    g.add(core);
    const satGeo = new THREE.SphereGeometry(0.09, 16, 12);
    const satMat = mat({ gain: 1.35 });
    const sats = Array.from({ length: 14 }, (_, i) => {
      const s = new THREE.Mesh(satGeo, satMat);
      s.userData = { r: 1.75 + (i % 4) * 0.18, speed: 0.35 + (i % 5) * 0.09, tilt: (i * 2.4) % Math.PI, phase: i * 1.3 };
      g.add(s);
      return s;
    });
    g.userData.tick = (t) => {
      core.rotation.y = t * 0.15;
      sats.forEach((s) => {
        const { r, speed, tilt, phase } = s.userData;
        const a = t * speed + phase;
        s.position.set(Math.cos(a) * r, Math.sin(a) * r * Math.cos(tilt), Math.sin(a) * r * Math.sin(tilt));
      });
    };
    scenes.push(g);
  }
  // 02 Full-stack: an exploded stack. UI on top, an API rack in the middle,
  // spinning database disks below, packets running between them.
  {
    const g = new THREE.Group();
    const accent = mat({ accent: 1, gain: 1.7 });
    // UI: a browser window whose components keep rendering in
    const ui = new THREE.Group();
    ui.add(new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.08, 1.7), mat({ gain: 0.7 })));
    const bar = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.12, 0.24), mat({ gain: 1.05 }));
    bar.position.set(0, 0.06, -0.73);
    ui.add(bar);
    const dotGeo = new THREE.SphereGeometry(0.05, 12, 8);
    [0, 1, 2].forEach((i) => {
      const dot = new THREE.Mesh(dotGeo, i === 0 ? accent : mat({ gain: 1.3 }));
      dot.position.set(-1.08 + i * 0.15, 0.15, -0.73);
      ui.add(dot);
    });
    const cardMat = mat({ gain: 1.1 });
    const cards = [
      [1.35, 0.55, -0.48, -0.26],
      [0.75, 1.0, 0.72, 0.02],
      [0.4, 0.4, -0.98, 0.42],
      [0.4, 0.4, -0.48, 0.42],
      [0.4, 0.4, 0.02, 0.42],
    ].map(([w, d, x, z]) => {
      const c = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, d), cardMat);
      c.position.set(x, 0.1, z);
      ui.add(c);
      return c;
    });
    // API: a rack of servers with blinking LEDs
    const api = new THREE.Group();
    api.add(new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.05, 1.5), mat({ gain: 0.45 })));
    const srvMat = mat({ gain: 0.95 });
    const ledGeo = new THREE.BoxGeometry(0.2, 0.04, 0.03);
    const servers = [];
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 3; j++) {
        const s = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.3, 0.3), srvMat);
        s.position.set(-0.78 + i * 0.52, 0.17, -0.45 + j * 0.45);
        const led = new THREE.Mesh(ledGeo, accent);
        led.position.set(0, 0.06, 0.16);
        s.add(led);
        api.add(s);
        servers.push({ s, led, k: i * 3 + j });
      }
    // DB: three spinning disks
    const db = new THREE.Group();
    const disks = [0, 1, 2].map((i) => {
      const d = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.22, 48), mat({ stripes: 16, gain: 1.05 }));
      d.position.y = (i - 1) * 0.3;
      db.add(d);
      return d;
    });
    // lanes and packets between the layers
    const laneMat = mat({ gain: 0.55 });
    const laneX = [-0.55, 0, 0.55];
    laneX.forEach((x) => {
      const l = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 6), laneMat);
      l.position.x = x;
      l.userData.lane = true;
      g.add(l);
    });
    const pktGeo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
    const packets = Array.from({ length: 6 }, (_, i) => {
      const p = new THREE.Mesh(pktGeo, accent);
      p.userData = { lane: laneX[i % 3], phase: i / 6, up: i % 2 === 0 };
      g.add(p);
      return p;
    });
    g.add(ui, api, db);
    g.userData.base = 0.72;
    g.userData.tick = (t) => {
      const s = 1 + 0.14 * Math.sin(t * 0.8);
      const top = 1.2 * s;
      const bot = -1.25 * s;
      ui.position.y = top;
      db.position.y = bot;
      cards.forEach((c, i) => {
        const k = Math.max(0, Math.sin(t * 1.5 - i * 0.9));
        c.position.y = 0.06 + k * 0.22;
      });
      servers.forEach(({ s: m, led, k }) => {
        m.scale.y = 0.75 + 0.35 * Math.max(0, Math.sin(t * 2.2 + k * 1.7));
        led.visible = Math.sin(t * 6 + k * 2.3) > -0.2;
      });
      disks.forEach((d, i) => (d.rotation.y = t * (0.6 + i * 0.25)));
      g.children.forEach((c) => {
        if (!c.userData.lane) return;
        c.scale.y = top - bot;
        c.position.y = (top + bot) / 2;
      });
      packets.forEach((p) => {
        const f = (t * 0.45 + p.userData.phase) % 1;
        const y = p.userData.up ? bot + (top - bot) * f : top - (top - bot) * f;
        p.position.set(p.userData.lane, y, 0);
        p.rotation.set(t * 2, t * 3, 0);
      });
      g.rotation.set(0.5, 0.72 + Math.sin(t * 0.3) * 0.3, 0);
    };
    scenes.push(g);
  }
  // 03 Cloud & DevOps: a cloud deploying into a hex cluster of pods that
  // autoscale in waves, with a CI/CD ring carrying containers around it
  {
    const g = new THREE.Group();
    const accent = mat({ accent: 1, gain: 1.7 });
    const cloud = new THREE.Group();
    const puffMat = mat({ disp: 0.16, gain: 1.05 });
    const puffGeo = new THREE.IcosahedronGeometry(1, 14);
    [
      [0, 0, 0, 0.62],
      [0.62, -0.12, 0.08, 0.48],
      [-0.64, -0.14, 0, 0.5],
      [0.26, 0.3, -0.1, 0.46],
      [-0.26, 0.26, 0.14, 0.42],
      [1.0, -0.24, -0.06, 0.32],
      [-1.02, -0.26, 0.04, 0.3],
    ].forEach(([x, y, z, r]) => {
      const p = new THREE.Mesh(puffGeo, puffMat);
      p.position.set(x, y, z);
      p.scale.setScalar(r);
      cloud.add(p);
    });
    cloud.position.y = 1.15;
    cloud.scale.set(1.35, 0.8, 1);
    // the pod cluster
    const cluster = new THREE.Group();
    cluster.position.y = -0.95;
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 0.06, 6), mat({ gain: 0.4 }));
    plate.rotation.y = Math.PI / 6;
    cluster.add(plate);
    const podGeo = new THREE.CylinderGeometry(0.17, 0.17, 1, 6);
    const podMat = mat({ gain: 1.0 });
    const pods = [];
    const R = 2;
    for (let q = -R; q <= R; q++)
      for (let r = Math.max(-R, -q - R); r <= Math.min(R, -q + R); r++) {
        const x = 0.36 * (q + r / 2) * Math.sqrt(3) * 0.95;
        const z = 0.36 * r * 1.5 * 0.95;
        const m = new THREE.Mesh(podGeo, podMat);
        m.position.set(x, 0, z);
        cluster.add(m);
        pods.push({ m, d: Math.hypot(x, z), a: Math.atan2(z, x) });
      }
    // CI/CD ring with containers riding it
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.95, 0.035, 8, 180), mat({ stripes: 40, gain: 1.2 }));
    ring.rotation.x = Math.PI / 2;
    cluster.add(ring);
    const boxGeo = new THREE.BoxGeometry(0.2, 0.14, 0.14);
    const boxMat = mat({ gain: 1.25 });
    const boxes = Array.from({ length: 7 }, (_, i) => {
      const b = new THREE.Mesh(boxGeo, i === 0 ? accent : boxMat);
      b.userData.phase = (i / 7) * Math.PI * 2;
      cluster.add(b);
      return b;
    });
    // deploys dropping from the cloud into a pod
    const dropGeo = new THREE.BoxGeometry(0.1, 0.1, 0.1);
    const drops = Array.from({ length: 4 }, (_, i) => {
      const d = new THREE.Mesh(dropGeo, accent);
      d.userData = { phase: i / 4, cycle: -1, pod: 0 };
      g.add(d);
      return d;
    });
    g.add(cloud, cluster);
    g.userData.base = 0.7;
    g.userData.tick = (t) => {
      pods.forEach(({ m, d, a }) => {
        const k = 0.5 + 0.5 * Math.sin(t * 1.6 - d * 2.2 + a);
        const h = 0.12 + 0.75 * k * k;
        m.scale.y = h;
        m.position.y = h / 2 + 0.03;
        m.material = h > 0.8 ? accent : podMat;
      });
      boxes.forEach((b) => {
        const a = t * 0.5 + b.userData.phase;
        b.position.set(Math.cos(a) * 1.95, 0.08, Math.sin(a) * 1.95);
        b.rotation.y = -a;
      });
      drops.forEach((d) => {
        const f = t * 0.5 + d.userData.phase;
        const cyc = Math.floor(f);
        if (cyc !== d.userData.cycle) {
          d.userData.cycle = cyc;
          d.userData.pod = Math.floor(Math.random() * pods.length);
        }
        const p = pods[d.userData.pod].m;
        const k = f - cyc;
        d.position.set(p.position.x * (0.4 + 0.6 * k), 0.7 - k * 1.55, p.position.z * (0.4 + 0.6 * k));
        d.visible = k < 0.92;
      });
      cloud.rotation.y = -t * 0.14 + Math.sin(t * 0.4) * 0.2; // keep the cloud facing us
      cloud.position.y = 1.15 + Math.sin(t * 0.9) * 0.06;
      g.rotation.set(0.42, t * 0.14, 0);
    };
    scenes.push(g);
  }
  // 04 Multi-agent workflows: in ASCII, an orchestrator node directing a crew
  // of agents. Under the lens, the orchestrator is a humanoid bot that turns
  // to look at you.
  {
    const g = new THREE.Group();
    const accent = mat({ accent: 1, gain: 1.7 });
    const HEAD_Y = 0.42; // where the head sits once the bot is lowered

    // ASCII-only: the orchestrator as a single core
    const orch = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 24), mat({ disp: 0.22, bands: 1, gain: 1.1 }));
    orch.position.y = HEAD_Y;
    onLayer(orch, LAYER_ASCII);
    g.add(orch);

    // lens-only: the bot
    const bot = new THREE.Group();
    const shell = mat({ gain: 1.0 });
    const dark = mat({ gain: 0.45 });
    const head = new THREE.Group();
    head.position.y = 0.78;
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.5, 48, 32), shell);
    skull.scale.set(1, 1.08, 1);
    const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.515, 0.5, 0.2, 48, 1, true, -1.15, 2.3), accent);
    visor.position.y = 0.04;
    const face = new THREE.Mesh(new THREE.CylinderGeometry(0.505, 0.49, 0.34, 48, 1, true, -1.3, 2.6), dark);
    face.position.y = 0.04;
    const earGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.1, 24);
    [-1, 1].forEach((s) => {
      const ear = new THREE.Mesh(earGeo, mat({ gain: 1.25 }));
      ear.rotation.z = Math.PI / 2;
      ear.position.set(s * 0.5, 0.02, 0);
      head.add(ear);
    });
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.32, 8), shell);
    stalk.position.set(0.18, 0.66, -0.05);
    stalk.rotation.z = -0.25;
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), accent);
    tip.position.set(0.22, 0.83, -0.05);
    // two eyes glinting on the visor
    const eyeGeo = new THREE.BoxGeometry(0.16, 0.07, 0.04);
    const eyeMat = mat({ gain: 2.2 });
    const eyes = [-0.17, 0.17].map((x) => {
      const e = new THREE.Mesh(eyeGeo, eyeMat);
      e.position.set(x, 0.05, 0.5);
      e.rotation.y = x * 0.7;
      head.add(e);
      return e;
    });
    head.add(skull, face, visor, stalk, tip);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.3, 24), dark);
    neck.position.y = 0.2;
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.5, 0.5, 10, 32), shell);
    torso.scale.set(1.4, 1, 0.72);
    torso.position.y = -0.55;
    const core = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.035, 12, 40), accent);
    core.position.set(0, -0.32, 0.37);
    const coreDot = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), accent);
    coreDot.position.set(0, -0.32, 0.36);
    const shGeo = new THREE.SphereGeometry(0.22, 24, 16);
    const armGeo = new THREE.CapsuleGeometry(0.13, 0.55, 8, 16);
    [-1, 1].forEach((s) => {
      const sh = new THREE.Mesh(shGeo, mat({ gain: 1.15 }));
      sh.position.set(s * 0.8, -0.12, 0);
      const arm = new THREE.Mesh(armGeo, shell);
      arm.position.set(s * 0.92, -0.62, 0.02);
      arm.rotation.z = s * 0.12;
      bot.add(sh, arm);
    });
    bot.add(head, neck, torso, core, coreDot);
    onLayer(bot, LAYER_LENS);
    g.add(bot);

    // both views: the crew of agents, their links and messages
    const agentGeos = [
      new THREE.OctahedronGeometry(0.2),
      new THREE.BoxGeometry(0.26, 0.26, 0.26),
      new THREE.TetrahedronGeometry(0.24),
      new THREE.TorusGeometry(0.15, 0.06, 10, 24),
      new THREE.IcosahedronGeometry(0.2),
    ];
    const agentMat = mat({ gain: 1.3 });
    const agents = agentGeos.map((geo, i) => {
      const a = new THREE.Mesh(geo, agentMat);
      a.userData.phase = (i / agentGeos.length) * Math.PI * 2;
      g.add(a);
      return a;
    });
    const linkGeo = new THREE.CylinderGeometry(0.022, 0.022, 1, 6);
    const linkMat = mat({ gain: 0.7 });
    const links = agents.map(() => {
      const l = new THREE.Mesh(linkGeo, linkMat);
      g.add(l);
      return l;
    });
    const ringLinks = agents.map(() => {
      const l = new THREE.Mesh(linkGeo, linkMat);
      g.add(l);
      return l;
    });
    const msgGeo = new THREE.SphereGeometry(0.055, 12, 8);
    const msgs = agents.map((_, i) => {
      const m = new THREE.Mesh(msgGeo, accent);
      m.userData.phase = i * 0.37;
      g.add(m);
      return m;
    });
    const hub = new THREE.Vector3(0, HEAD_Y, 0);
    const up = new THREE.Vector3(0, 1, 0);
    const tmp = new THREE.Vector3();
    const span = (mesh, a, b) => {
      tmp.subVectors(b, a);
      const len = tmp.length();
      mesh.position.copy(a).addScaledVector(tmp, 0.5);
      mesh.scale.set(1, len, 1);
      mesh.quaternion.setFromUnitVectors(up, tmp.normalize());
    };
    g.userData.base = 0.92;
    let look = { x: 0, y: 0 };
    g.userData.tick = (t, ctx) => {
      agents.forEach((a, i) => {
        const ang = t * 0.32 + a.userData.phase;
        a.position.set(Math.cos(ang) * 1.85, HEAD_Y - 0.1 - Math.sin(ang) * 0.55 + Math.sin(t + i) * 0.12, Math.sin(ang) * 1.1);
        a.rotation.set(t * 0.8 + i, t * 1.1, 0);
      });
      agents.forEach((a, i) => {
        span(links[i], hub, a.position);
        span(ringLinks[i], a.position, agents[(i + 1) % agents.length].position);
        // a message goes out to each agent, then on to the next one
        const f = (t * 0.55 + msgs[i].userData.phase) % 2;
        const next = agents[(i + 1) % agents.length].position;
        if (f < 1) msgs[i].position.lerpVectors(hub, a.position, f);
        else msgs[i].position.lerpVectors(a.position, next, f - 1);
      });
      orch.rotation.y = t * 0.2;
      // the bot looks where you point
      look.x += ((ctx?.lx ?? 0) - look.x) * 0.06;
      look.y += ((ctx?.ly ?? 0) - look.y) * 0.06;
      head.rotation.y = look.x * 0.7;
      head.rotation.x = -look.y * 0.35;
      bot.rotation.y = look.x * 0.18;
      bot.position.y = HEAD_Y - 0.78 + Math.sin(t * 1.2) * 0.04;
      tip.visible = Math.sin(t * 4) > -0.5;
      // blink every few seconds
      const blink = (t % 3.7) < 0.12 ? 0.15 : 1;
      eyes.forEach((e) => (e.scale.y = blink));
      core.rotation.z = t * 1.5;
      g.rotation.set(0.06, Math.sin(t * 0.25) * 0.12, 0);
    };
    scenes.push(g);
  }
  scenes.forEach((g) => rig.add(g));

  // ---------- the ASCII pass ----------
  const glyphs = glyphAtlas();
  const ink = new THREE.Color('#0b0b0a');
  const paper = new THREE.Color('#ecebe6');
  const signal = new THREE.Color(signalHex());
  const post = new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: asciiFrag,
    uniforms: {
      tScene: { value: rt.texture },
      tLens: { value: rt.texture },
      tGlyph: { value: glyphs },
      uRes: { value: new THREE.Vector2(1, 1) },
      uMouse: { value: new THREE.Vector2(-999, -999) },
      uCell: { value: 11 },
      uLens: { value: 150 },
      uGlitch: { value: 0 },
      uTime: { value: 0 },
      uShock: { value: new THREE.Vector2(-9999, -9999) },
      uShockT: { value: 9 },
      uCount: { value: GLYPHS.length },
      uHover: { value: 0 },
      uInk: { value: new THREE.Vector3(ink.r, ink.g, ink.b) },
      uPaper: { value: new THREE.Vector3(paper.r, paper.g, paper.b) },
      uSignal: { value: new THREE.Vector3(signal.r, signal.g, signal.b) },
    },
    depthTest: false,
    depthWrite: false,
  });
  const postScene = new THREE.Scene();
  const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post);
  postScene.add(quad);

  // ---------- size ----------
  let W = 1;
  let H = 1;
  let wide = true;
  const resize = () => {
    W = Math.max(1, host.clientWidth);
    H = Math.max(1, host.clientHeight);
    wide = W >= 1024;
    renderer.setPixelRatio(qualityDpr(1.5));
    renderer.setSize(W, H, false);
    const dpr = renderer.getPixelRatio();
    rt.setSize(Math.round(W * dpr), Math.round(H * dpr));
    rtLens.setSize(Math.round(W * dpr), Math.round(H * dpr));
    post.uniforms.uRes.value.set(W * dpr, H * dpr);
    post.uniforms.uCell.value = (W < 640 ? 8 : 11) * dpr;
    post.uniforms.uLens.value = (W < 640 ? 95 : 160) * dpr;
    camera.aspect = W / H;
    camera.position.z = wide ? 7.2 : W < 640 ? 13.5 : 9.5;
    camera.updateProjectionMatrix();
    rig.position.set(wide ? 1.55 : 0, wide ? 0 : W < 640 ? 1.55 : 1.1, 0);
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  const offQuality = onQuality(resize);

  // ---------- input ----------
  const mouse = { x: 0, y: 0, tx: 0, ty: 0, inside: false, last: 0 };
  let hover = 0;
  const local = (e) => {
    const r = renderer.domElement.getBoundingClientRect();
    return { x: e.clientX - r.left, y: r.bottom - e.clientY, w: r.width, h: r.height };
  };
  const onMove = (e) => {
    const p = local(e);
    mouse.tx = p.x;
    mouse.ty = p.y;
    mouse.inside = p.x >= 0 && p.y >= 0 && p.x <= p.w && p.y <= p.h && e.pointerType !== 'touch';
    mouse.last = performance.now();
  };
  const onLeave = () => (mouse.inside = false);
  let shockStart = -99;
  const onDown = (e) => {
    const p = local(e);
    const dpr = renderer.getPixelRatio();
    post.uniforms.uShock.value.set(p.x * dpr, p.y * dpr);
    shockStart = clock.elapsedTime;
  };
  eventTarget.addEventListener('pointermove', onMove, { passive: true });
  eventTarget.addEventListener('pointerleave', onLeave);
  eventTarget.addEventListener('pointerdown', onDown);

  // ---------- state from the page ----------
  let progress = 0; // 0..3 from scroll
  let shown = 0;
  let glitchKick = 0;
  let lastIndex = 0;

  const clock = new THREE.Clock();
  let raf = 0;
  let running = false;

  const frame = () => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 1 / 20);
    const t = clock.elapsedTime;
    shown += (progress - shown) * Math.min(1, dt * 6);

    // which object, and how far through a switch
    const idx = Math.round(shown);
    if (idx !== lastIndex) {
      lastIndex = idx;
      glitchKick = 1;
    }
    glitchKick = Math.max(0, glitchKick - dt * 1.6);
    const between = 1 - Math.min(1, Math.abs(shown - Math.round(shown)) * 2); // 1 at a switch point... inverted below
    const switching = 1 - between; // 0 settled, 1 halfway
    post.uniforms.uGlitch.value = Math.min(1, Math.max(0, switching * 1.6 - 0.2) + glitchKick * 0.8);

    // where the lens is, relative to the object, for the bot to look at
    const clamp1 = (v) => Math.max(-1, Math.min(1, v));
    const ctx = {
      lx: clamp1((mouse.x - W * (wide ? 0.68 : 0.5)) / (W * 0.3)),
      ly: clamp1((mouse.y - H * (wide ? 0.55 : 0.7)) / (H * 0.35)),
    };
    scenes.forEach((g, i) => {
      const w = Math.max(0, 1 - Math.abs(shown - i) * 1.25);
      const e = w * w * (3 - 2 * w);
      g.visible = e > 0.001;
      g.scale.setScalar((0.001 + e) * (g.userData.base ?? 1));
      g.position.y = (i - shown) * -0.8;
      if (g.visible) g.userData.tick(t, ctx);
    });
    mats.forEach((m) => (m.uniforms.uTime.value = t));

    // the lens: follows the pointer, or wanders on its own
    const dpr = renderer.getPixelRatio();
    const idle = !mouse.inside || performance.now() - mouse.last > 4000;
    if (idle) {
      const cx = wide ? W * 0.68 : W * 0.5;
      const cy = wide ? H * 0.5 : H * 0.68;
      mouse.tx = cx + Math.sin(t * 0.45) * W * (wide ? 0.17 : 0.28);
      mouse.ty = cy + Math.sin(t * 0.7 + 1.3) * H * 0.16;
    }
    mouse.x += (mouse.tx - mouse.x) * Math.min(1, dt * (idle ? 2.5 : 12));
    mouse.y += (mouse.ty - mouse.y) * Math.min(1, dt * (idle ? 2.5 : 12));
    post.uniforms.uMouse.value.set(mouse.x * dpr, mouse.y * dpr);
    hover += ((mouse.inside ? 1 : 0) - hover) * Math.min(1, dt * 5);
    post.uniforms.uHover.value = hover;
    post.uniforms.uTime.value = t;
    post.uniforms.uShockT.value = t - shockStart;

    renderer.setRenderTarget(rt);
    camera.layers.set(0);
    camera.layers.enable(LAYER_ASCII);
    renderer.render(scene, camera);
    // the lens sees its own version only when a scene hides something there
    if (scenes[3].visible) {
      renderer.setRenderTarget(rtLens);
      camera.layers.set(0);
      camera.layers.enable(LAYER_LENS);
      renderer.render(scene, camera);
      post.uniforms.tLens.value = rtLens.texture;
    } else post.uniforms.tLens.value = rt.texture;
    renderer.setRenderTarget(null);
    renderer.render(postScene, postCam);
  };

  const start = () => {
    if (running) return;
    running = true;
    clock.getDelta();
    raf = requestAnimationFrame(frame);
  };
  const stop = () => {
    running = false;
    cancelAnimationFrame(raf);
  };
  const io = new IntersectionObserver(([e]) => (e.isIntersecting ? start() : stop()));
  if (reducedMotion) {
    // one still frame per change, no loop
    frame();
    cancelAnimationFrame(raf);
  } else io.observe(host);

  // the atlas uses DM Mono: redraw once the font has loaded
  document.fonts?.load(`500 40px "DM Mono"`).then(() => {
    const fresh = glyphAtlas();
    post.uniforms.tGlyph.value = fresh;
    glyphs.dispose();
  });

  return {
    setProgress(p) {
      progress = p;
      if (reducedMotion) {
        shown = p;
        frame();
        cancelAnimationFrame(raf);
      }
    },
    destroy() {
      stop();
      io.disconnect();
      ro.disconnect();
      offQuality();
      eventTarget.removeEventListener('pointermove', onMove);
      eventTarget.removeEventListener('pointerleave', onLeave);
      eventTarget.removeEventListener('pointerdown', onDown);
      scene.traverse((o) => o.geometry?.dispose());
      mats.forEach((m) => m.dispose());
      post.uniforms.tGlyph.value.dispose();
      post.dispose();
      quad.geometry.dispose();
      rt.dispose();
      rtLens.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
