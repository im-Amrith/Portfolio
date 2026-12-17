import * as THREE from 'three';
import { signalVec } from '../../lib/palette';
import { dpr, onQuality } from '../../lib/perf';
import { projectThumb } from '../../lib/useProjects';

// A rotating sphere of curved project cards. Plain Three.js, no React:
// createWorksSphere(host, { items, onHover, onOpen }) → { setProgress, destroy }.
// The camera sits at the centre, so the cards surround the viewer. A card stays
// invisible until its image has loaded: there are no placeholder plates.

const VERT = /* glsl */ `
  uniform float uLift;
  varying vec2 vUv;
  varying float vEdge;
  varying float vDepth;
  varying float vScreenY;
  void main() {
    // flat cards facing the centre (+z points at the viewer)
    vUv = uv;
    vec3 p = position + vec3(0.0, 0.0, uLift); // hover pulls a card toward the viewer
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    vScreenY = gl_Position.y / gl_Position.w;
    // how far off the line of sight this point is (0 centre .. 1 wide)
    vEdge = length(mv.xy / -mv.z);
    vDepth = -mv.z;
  }
`;

const FRAG = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uReady;
  uniform vec2 uCover;     // uv scale for object-fit: cover
  uniform float uAspect;   // card width / height
  uniform float uRadius;   // corner radius, in card heights
  uniform float uHover;
  uniform float uFade;     // section-level fade in
  uniform float uSpread;   // tan(half fov) on the long side
  varying vec2 vUv;
  varying float vEdge;
  varying float vDepth;
  varying float vScreenY;

  float roundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  void main() {
    vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
    float d = roundBox(p, vec2(uAspect, 1.0) * 0.5, uRadius);
    if (d > 0.0) discard;

    // far shells read as further away: softer (a lower mip) and darker
    float far = smoothstep(2.1, 3.3, vDepth) * 0.6;
    // a soft depth of field toward the top and bottom of the view, done here
    // instead of with full-screen backdrop blurs (much cheaper on the GPU)
    float dof = smoothstep(0.45, 1.0, abs(vScreenY));
    vec3 col = texture2D(uMap, (vUv - 0.5) * uCover + 0.5, far * 1.6 + dof * 3.2).rgb;
    col *= mix(1.0, 0.42, far);
    col = mix(col, col * vec3(0.86, 0.9, 1.0), far * 0.6);

    // soft falloff inside each card, like a lit print
    float inner = smoothstep(-0.28, 0.0, d);
    col *= 1.0 - inner * 0.28;
    col *= 1.0 + uHover * 0.12;

    // cards dim as they swing out toward the edge of view
    float e = vEdge / uSpread;
    col *= 1.0 - smoothstep(0.35, 1.05, e) * 0.75;

    float alpha = uReady * uFade;
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(col, alpha);
    #include <colorspace_fragment>
  }
`;

// a field of stars on far shells; they twinkle and a few take the accent colour
const STAR_VERT = /* glsl */ `
  attribute float aSize;
  attribute float aSeed;
  attribute vec3 aColor;
  uniform float uTime, uPx;
  varying float vTw;
  varying vec3 vCol;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    vTw = 0.55 + 0.45 * sin(uTime * (0.6 + aSeed * 2.2) + aSeed * 40.0);
    vCol = aColor;
    gl_PointSize = max(1.8, aSize * uPx * (46.0 / -mv.z));
  }
`;
const STAR_FRAG = /* glsl */ `
  uniform float uFade;
  varying float vTw;
  varying vec3 vCol;
  void main() {
    vec2 p = gl_PointCoord - 0.5;
    float d = length(p);
    float core = smoothstep(0.5, 0.05, d);
    float a = core * vTw * uFade;
    gl_FragColor = vec4(vCol * a * 1.6, a);
  }
`;
// a faint nebula on a huge inner sphere, drawn additively behind everything
const NEB_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const NEB_FRAG = /* glsl */ `
  uniform float uTime, uFade;
  uniform vec3 uTint;
  varying vec3 vDir;
  float h(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float n3(vec3 p){
    vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
    return mix(mix(mix(h(i), h(i+vec3(1,0,0)), f.x), mix(h(i+vec3(0,1,0)), h(i+vec3(1,1,0)), f.x), f.y),
               mix(mix(h(i+vec3(0,0,1)), h(i+vec3(1,0,1)), f.x), mix(h(i+vec3(0,1,1)), h(i+vec3(1,1,1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++){ s += a * n3(p); p *= 2.03; a *= 0.5; } return s; }
  void main() {
    vec3 p = vDir * 2.4 + vec3(0.0, 0.0, uTime * 0.01);
    float n = fbm(p + fbm(p * 1.7) * 1.3);
    float cloud = smoothstep(0.42, 0.9, n);
    vec3 cool = vec3(0.32, 0.4, 0.62);
    vec3 col = mix(cool, uTint, smoothstep(0.62, 0.95, fbm(p * 0.8 + 3.0))) * cloud * 0.34;
    gl_FragColor = vec4(col * uFade, 0.0);
  }
`;

// evenly spaced directions, kept away from the poles so cards stay upright
function fibonacci(n, band = 0.86) {
  const out = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = band * (1 - (2 * (i + 0.5)) / n);
    const r = Math.sqrt(1 - y * y);
    const a = golden * i;
    out.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
  }
  return out;
}

export function createWorksSphere(host, opts = {}) {
  const {
    items = [],
    reducedMotion = false,
    onHover = () => {},
    onOpen = () => {},
  } = opts;

  const ASPECT = 1.45;
  // after studio-finity: flat cards close around the viewer, each with its own
  // slight tilt, revolving together; three close shells at slightly different
  // speeds add a little depth
  const SHELLS = [
    { r: 1.95, speed: 1 },
    { r: 2.3, speed: 0.86 },
    { r: 2.7, speed: 1.14 },
  ];
  const H = Math.min(0.66, 3.4 / Math.sqrt(Math.max(items.length, 1)));
  const W = H * ASPECT;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  host.appendChild(renderer.domElement);
  renderer.domElement.style.cssText = 'display:block;width:100%;height:100%;touch-action:pan-y;cursor:grab';

  const scene = new THREE.Scene();
  // the camera sits at the centre of the sphere, looking out at the cards
  const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 60);
  const group = new THREE.Group();
  scene.add(group);
  const shells = SHELLS.map(() => {
    const g = new THREE.Group();
    group.add(g);
    return g;
  });

  // ---- space: stars and a faint nebula, far behind the cards ----------------
  const space = new THREE.Group();
  scene.add(space);
  const STARS = 4200;
  const sPos = new Float32Array(STARS * 3);
  const sSize = new Float32Array(STARS);
  const sSeed = new Float32Array(STARS);
  const sCol = new Float32Array(STARS * 3);
  const accent = signalVec();
  const v3 = new THREE.Vector3();
  for (let i = 0; i < STARS; i++) {
    v3.randomDirection().multiplyScalar(7 + Math.random() * 20);
    sPos.set([v3.x, v3.y, v3.z], i * 3);
    const big = Math.random() < 0.04;
    sSize[i] = big ? 1.6 + Math.random() * 1.4 : 0.5 + Math.random() * 0.9;
    sSeed[i] = Math.random();
    const c = Math.random() < 0.06 ? accent : Math.random() < 0.3 ? [0.75, 0.82, 1] : [1, 0.98, 0.94];
    sCol.set(c, i * 3);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  starGeo.setAttribute('aSize', new THREE.BufferAttribute(sSize, 1));
  starGeo.setAttribute('aSeed', new THREE.BufferAttribute(sSeed, 1));
  starGeo.setAttribute('aColor', new THREE.BufferAttribute(sCol, 3));
  const starMat = new THREE.ShaderMaterial({
    vertexShader: STAR_VERT,
    fragmentShader: STAR_FRAG,
    uniforms: { uTime: { value: 0 }, uPx: { value: 1 }, uFade: { value: 0 } },
    transparent: true,
    depthWrite: false,
    // add light, leave alpha alone: the canvas stays see-through to the title
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
  });
  space.add(new THREE.Points(starGeo, starMat));
  const nebMat = new THREE.ShaderMaterial({
    vertexShader: NEB_VERT,
    fragmentShader: NEB_FRAG,
    uniforms: { uTime: { value: 0 }, uFade: { value: 0 }, uTint: { value: new THREE.Vector3(...accent) } },
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    // add light, leave alpha alone: the canvas stays see-through to the title
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
  });
  const nebula = new THREE.Mesh(new THREE.SphereGeometry(40, 48, 32), nebMat);
  nebula.renderOrder = -2;
  space.add(nebula);

  const loader = new THREE.TextureLoader();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const dirs = fibonacci(items.length);
  const blankTex = new THREE.DataTexture(new Uint8Array([23, 23, 22, 255]), 1, 1);
  blankTex.needsUpdate = true;

  const cardGeo = new THREE.PlaneGeometry(W, H, 1, 1);
  const cards = items.map((item, i) => {
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      side: THREE.DoubleSide,
      transparent: true,
      uniforms: {
        uMap: { value: blankTex },
        uReady: { value: 0 },
        uCover: { value: new THREE.Vector2(1, 1) },
        uAspect: { value: ASPECT },
        uRadius: { value: 0.06 },
        uSpread: { value: 1 },
        uHover: { value: 0 },
        uLift: { value: 0 },
        uFade: { value: 0 },
      },
    });
    const shell = i % SHELLS.length;
    const mesh = new THREE.Mesh(cardGeo, mat);
    mesh.position.copy(dirs[i]).multiplyScalar(SHELLS[shell].r);
    mesh.lookAt(0, 0, 0);
    // a slight tilt of its own, like prints pinned by hand
    const rnd = (k) => Math.sin(i * 12.9898 + k * 78.233) * 0.5 + 0.5;
    mesh.rotateX((rnd(1) - 0.5) * 0.5);
    mesh.rotateY((rnd(2) - 0.5) * 0.6);
    mesh.rotateZ((rnd(3) - 0.5) * 0.14);
    mesh.userData = { item, dir: dirs[i], hover: 0 };
    shells[shell].add(mesh);
    return mesh;
  });

  let texturesRequested = false;
  function loadTextures() {
    if (texturesRequested) return;
    texturesRequested = true;
    cards.forEach((mesh) => {
      const { item } = mesh.userData;
      const load = (src, fallback) => loader.load(
        src,
        (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.anisotropy = Math.min(8, maxAniso);
          tex.generateMipmaps = true;
          tex.minFilter = THREE.LinearMipmapLinearFilter;
          const ia = tex.image.width / tex.image.height;
          // the card takes the image's shape (portrait or landscape), within limits
          const ca = THREE.MathUtils.clamp(ia, 0.72, 1.6);
          mesh.scale.set(ca / ASPECT, 1, 1);
          const u = mesh.material.uniforms;
          u.uAspect.value = ca;
          // object-fit: cover
          u.uCover.value.set(ia > ca ? ca / ia : 1, ia > ca ? 1 : ia / ca);
          u.uMap.value = tex;
          mesh.userData.tex = tex;
          // upload to the GPU now, not on the first frame the card is seen
          renderer.initTexture(tex);
          mesh.userData.readyAt = performance.now();
        },
        undefined,
        () => fallback && load(fallback, null),
      );
      // the light WebP copy first; the original only if there is no copy
      const thumb = projectThumb(item);
      load(thumb, thumb !== item.img ? item.img : null);
    });
  }

  // ---- size --------------------------------------------------------------
  let width = 1;
  let height = 1;
  function resize() {
    width = host.clientWidth || 1;
    height = host.clientHeight || 1;
    renderer.setPixelRatio(dpr(1.75));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // fit the sphere to the short side (a little over, like a lens)
    // ~70° vertical on landscape; on portrait keep ~68° horizontal instead
    const vfov = camera.aspect >= 1 ? 70 : THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(34)) / camera.aspect));
    camera.fov = Math.min(vfov, 105);
    camera.position.set(0, 0, 0);
    camera.updateProjectionMatrix();
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const spread = Math.hypot(t, t * camera.aspect);
    cards.forEach((m) => (m.material.uniforms.uSpread.value = spread));
    starMat.uniforms.uPx.value = renderer.getPixelRatio();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  const offQuality = onQuality(resize);
  resize();

  // ---- interaction --------------------------------------------------------
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2(9, 9);
  let pointerIn = false;
  let dragging = false;
  let downX = 0;
  let downY = 0;
  let lastX = 0;
  let lastY = 0;
  let moved = 0;
  let velX = 0;
  let velY = 0;
  let dragYaw = 0;
  let dragPitch = 0;
  let hovered = null;

  const el = renderer.domElement;
  function setNdc(e) {
    const r = el.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  }
  function onDown(e) {
    if (e.button !== 0) return;
    dragging = true;
    moved = 0;
    downX = lastX = e.clientX;
    downY = lastY = e.clientY;
    el.style.cursor = 'grabbing';
    if (e.pointerType === 'mouse') el.setPointerCapture(e.pointerId);
  }
  function onMove(e) {
    pointerIn = true;
    setNdc(e);
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    moved = Math.max(moved, Math.hypot(e.clientX - downX, e.clientY - downY));
    // touch: only horizontal drags turn the sphere, vertical ones scroll the page
    const k = 3.2 / Math.min(width, height);
    velX = dx * k;
    velY = e.pointerType === 'mouse' ? dy * k : 0;
  }
  function onUp(e) {
    if (!dragging) return;
    dragging = false;
    el.style.cursor = hovered ? 'pointer' : 'grab';
    if (el.hasPointerCapture?.(e.pointerId)) el.releasePointerCapture(e.pointerId);
    if (moved < 6) {
      setNdc(e);
      const hit = pick();
      if (hit) onOpen(hit.userData.item);
    }
  }
  function onLeave() {
    pointerIn = false;
    ndc.set(9, 9);
  }
  el.addEventListener('pointerdown', onDown);
  el.addEventListener('pointermove', onMove);
  el.addEventListener('pointerup', onUp);
  el.addEventListener('pointercancel', onUp);
  el.addEventListener('pointerleave', onLeave);

  function pick() {
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(cards, false);
    const hit = hits.find((h) => h.object.userData.readyAt);
    return hit ? hit.object : null;
  }

  // ---- loop ---------------------------------------------------------------
  let progress = 0;
  let smoothProgress = 0;
  let fade = 0;
  let visible = false;
  let raf = 0;
  let last = performance.now();
  let spin = 0;

  function frame(now) {
    raf = visible ? requestAnimationFrame(frame) : 0;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    if (!reducedMotion) spin += dt * (dragging ? 0 : 0.07);
    // inside the sphere, so the world turns opposite to the drag
    dragYaw -= velX;
    dragPitch = THREE.MathUtils.clamp(dragPitch - velY, -0.5, 0.5);
    const decay = Math.pow(dragging ? 0.0001 : 0.06, dt);
    velX *= decay;
    velY *= decay;
    if (!dragging) dragPitch *= Math.pow(0.4, dt);

    smoothProgress += (progress - smoothProgress) * Math.min(1, dt * 6);
    group.rotation.y = dragYaw + smoothProgress * Math.PI * 1.1;
    group.rotation.x = dragPitch + (smoothProgress - 0.5) * 0.35;
    // each shell revolves on its own
    shells.forEach((g, i) => (g.rotation.y = spin * SHELLS[i].speed));
    // the far field barely moves: it is far away
    space.rotation.y = group.rotation.y * 0.15 + spin * 0.05;
    space.rotation.x = group.rotation.x * 0.15;
    // the camera drifts a little with the pointer, so the shells part (parallax)
    const px = pointerIn ? ndc.x : Math.sin(now * 0.00011) * 0.5;
    const py = pointerIn ? ndc.y : Math.cos(now * 0.00009) * 0.4;
    camera.position.x += (px * 0.45 - camera.position.x) * Math.min(1, dt * 2);
    camera.position.y += (py * 0.3 - camera.position.y) * Math.min(1, dt * 2);
    camera.lookAt(camera.position.x * 0.3, camera.position.y * 0.3, -5);
    starMat.uniforms.uTime.value = now / 1000;
    nebMat.uniforms.uTime.value = now / 1000;
    starMat.uniforms.uFade.value = fade;
    nebMat.uniforms.uFade.value = fade;

    fade = Math.min(1, fade + dt * 1.2);

    const hit = pointerIn && !dragging ? pick() : null;
    if (hit !== hovered) {
      hovered = hit;
      el.style.cursor = dragging ? 'grabbing' : hit ? 'pointer' : 'grab';
      onHover(hit ? hit.userData.item : null);
    }

    for (const m of cards) {
      const u = m.material.uniforms;
      const target = m === hovered ? 1 : 0;
      m.userData.hover += (target - m.userData.hover) * Math.min(1, dt * 10);
      u.uHover.value = m.userData.hover;
      u.uLift.value = m.userData.hover * 0.18;
      u.uFade.value = fade;
      if (m.userData.readyAt) u.uReady.value = Math.min(1, (now - m.userData.readyAt) / 500);
    }
    renderer.render(scene, camera);
  }

  const io = new IntersectionObserver(
    ([e]) => {
      if (e.isIntersecting) loadTextures();
      visible = e.isIntersecting;
      if (visible && !raf) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    },
    { rootMargin: '300px 0px' },
  );
  io.observe(host);

  return {
    setProgress(p) {
      progress = p;
    },
    destroy() {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      offQuality();
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onUp);
      el.removeEventListener('pointerleave', onLeave);
      cardGeo.dispose();
      cards.forEach((m) => {
        m.material.dispose();
        m.userData.tex?.dispose();
      });
      blankTex.dispose();
      starGeo.dispose();
      starMat.dispose();
      nebula.geometry.dispose();
      nebMat.dispose();
      renderer.dispose();
      el.remove();
    },
  };
}
