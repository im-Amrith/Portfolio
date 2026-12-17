import * as THREE from 'three';
import {
  portraitVertex, portraitFragment, lightVertex, lightFragment, dustVertex, dustFragment,
} from './shaders.js';
import { dpr as qualityDpr, onQuality } from '../../lib/perf';

/**
 * Full-viewport point-cloud portrait hero, with the "Noa" interaction model:
 *
 *  - no loader of its own: the site's Preloader covers the download; on reveal()
 *    every dot arcs forward from a ring at the centre into the portrait (2.6 s)
 *  - one diagonal band of light sweeps down the bust as the last dots land
 *  - the cursor becomes a small WebGL light; it lights what it is near and the
 *    head turns gently to look at it (shoulders follow at 25%)
 *  - every 4.2 s a glint runs across the visor (or the hair)
 *  - dust drifts upward, film grain on top
 *
 *   const hero = createPortraitHero(document.querySelector('#home'), {
 *     dataUrl: '/portrait/portrait-abstract.bin',
 *     projectsHref: '#projects',
 *     autoReveal: true,   // false -> wait for hero.reveal() (e.g. when the Preloader ends)
 *     logo: 'AM',         // null -> no logo (when the site nav already shows one)
 *     grain: true,        // false -> no film grain (when the site has its own)
 *     background: '#08090c',
 *     ui: true,           // false -> no built-in text: the layout draws its own
 *     figureX: 0,         // desktop only: shift the figure right by this share of the width
 *   });
 *   hero.setScatter(p);   // 0..1, e.g. from scroll progress: dots drift apart, camera eases back
 *   hero.getLightScreen(); // {x, y} of the cursor light in px inside the section
 *   hero.destroy();
 */

const DEFAULTS = {
  dataUrl: '/portrait/portrait-3d.bin',
  projectsHref: '#projects',
  name: 'AMRITHESH S MENON',
  tagline: 'Building intelligent things.',
  logo: 'AM',
  hint: 'Move the light',
  cta: 'Explore my work',
  autoReveal: true,
  grain: true,
  background: '#08090c',
  ui: true,
  figureX: 0,
  stackedTopMargin: null,   // phones / portrait tablets: space above the hair (share of height)
};

const COLORS = {
  dots: new THREE.Color('#C8D0DC'),
  highlight: new THREE.Color('#FFFFFF'),
  accent: new THREE.Color('#83B9D4'),
  dust: new THREE.Color('#9AA6B6'),
};

const PORTRAIT_TOP = 1.06;   // world y of the top of the hair
const LIGHT_Z = 0.45;        // the cursor light lives on this plane
const ASSEMBLE = 2.6;        // seconds for the fly-in
const SHINE_AT = 2.34, SHINE_LEN = 2.2;
const SHINE_FROM = 1.9, SHINE_SPAN = 4.0;   // band start and travel (world units)
const GLINT_AT = 4.6, GLINT_EVERY = 4.2, GLINT_LEN = 0.9;
// max head turn from the pointer (rad). A real 3D model can turn as far as Noa;
// the photo-baked cloud is only 2.5D, so it is held to a smaller range.
const TURN_3D = { x: 0.5, y: 0.18, idleX: 0.35, idleY: 0.12 };
const TURN_25D = { x: 0.28, y: 0.12, idleX: 0.2, idleY: 0.07 };

// PCLD = cloud baked from the photo (tools/bake_portrait.py)
// PCL2 = cloud sampled from a 3D model (tools/bake_3d.py): att holds ridge, region, thin, seed
function parseCloud(buf) {
  const dv = new DataView(buf);
  const magic = String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3));
  if (magic !== 'PCLD' && magic !== 'PCL2') throw new Error('portrait data: bad header');
  const is3d = magic === 'PCL2';
  const n = dv.getUint32(4, true);
  const q = dv.getFloat32(8, true);
  let o = 16;
  const posQ = new Int16Array(buf, o, n * 3); o += n * 6;
  const nrmQ = new Int8Array(buf, o, n * 3); o += n * 3;
  const att = new Uint8Array(buf, o, n * 4);

  const position = new Float32Array(n * 3);
  const normal = new Float32Array(n * 3);
  const tone = new Float32Array(n);
  const region = new Float32Array(n);
  const size = new Float32Array(n);
  const seed = new Float32Array(n);
  const rand = new Float32Array(n);
  const shade = new Float32Array(n * 2);
  for (let i = 0; i < n * 3; i++) {
    position[i] = posQ[i] / q;
    normal[i] = nrmQ[i] / 127;
  }
  let gx0 = Infinity, gx1 = -Infinity, vx0 = Infinity, vx1 = -Infinity;
  for (let i = 0; i < n; i++) {
    region[i] = att[i * 4 + 1];
    if (is3d) {
      tone[i] = 0.6;
      size[i] = 0.5;
      shade[i * 2] = att[i * 4] / 127.5 - 1;
      shade[i * 2 + 1] = att[i * 4 + 2] / 255;
    } else {
      tone[i] = att[i * 4] / 255;
      size[i] = att[i * 4 + 2] / 255;
    }
    seed[i] = att[i * 4 + 3] / 255;
    rand[i] = Math.random();
    const x = position[i * 3];
    if (region[i] >= 5) { vx0 = Math.min(vx0, x); vx1 = Math.max(vx1, x); }
    if (region[i] === 2) { gx0 = Math.min(gx0, x); gx1 = Math.max(gx1, x); }
  }
  // glint sweeps the visor when there is one, otherwise the hair
  const glint = vx0 < vx1 ? [vx0, vx1] : gx0 < gx1 ? [gx0, gx1] : [-0.8, 0.8];
  return { n, is3d, position, normal, tone, region, size, seed, rand, shade, glint };
}

async function download(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`portrait data: ${res.status}`);
  return res.arrayBuffer();
}

function buildDom(root, o) {
  root.classList.add('ph');
  root.dataset.phase = 'waiting';
  root.style.setProperty('--color-night', o.background);
  root.innerHTML = `
    <canvas class="ph-canvas" aria-hidden="true"></canvas>
    <div class="ph-glow" aria-hidden="true"></div>
    <div class="ph-vignette" aria-hidden="true"></div>
    ${o.grain ? '<div class="ph-grain" aria-hidden="true"></div>' : ''}
    ${o.ui ? `<div class="ph-ui">
      ${o.logo ? `<div class="ph-logo" aria-hidden="true">${o.logo}<span>.</span></div>` : ''}
      <h1 class="ph-name">${o.name}</h1>
      <p class="ph-tagline">${o.tagline}</p>
      <p class="ph-hint" aria-hidden="true">${o.hint}</p>
      <a class="ph-pill" href="${o.projectsHref}">${o.cta} <span aria-hidden="true">→</span></a>
    </div>` : ''}
  `;
  return { canvas: root.querySelector('.ph-canvas') };
}

export function createPortraitHero(root, options = {}) {
  const o = { ...DEFAULTS, ...options };
  const dom = buildDom(root, o);
  const { canvas } = dom;

  const reducedMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reduced = reducedMQ.matches;

  function showError() {
    root.classList.add('ph--no-webgl', 'is-revealed');
  }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      alpha: false,
      powerPreference: 'high-performance',
    });
  } catch {
    root.classList.add('ph--no-webgl', 'is-revealed');
    root.dataset.phase = 'ready';
    return { reveal() {}, destroy() { root.innerHTML = ''; } };
  }
  let maxDpr = 2;
  renderer.setPixelRatio(qualityDpr(maxDpr));
  renderer.setClearColor(new THREE.Color(o.background), 1);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);

  // ---- uniforms -----------------------------------------------------------
  const uniforms = {
    uTime: { value: 0 },
    uMotion: { value: reduced ? 0 : 1 },
    uAssemble: { value: 0 },
    uRingCenter: { value: new THREE.Vector3() },
    uRingRadius: { value: 0.5 },
    uHead: { value: new THREE.Vector2() },
    uShine: { value: 99 },
    uGlint: { value: -9 },
    uSize: { value: 0.0132 },
    uProj: { value: 1 },
    uLight: { value: new THREE.Vector3(-0.75, 0.65, LIGHT_Z) },
    uLightStrength: { value: 0.9 },
    uKeyDir: { value: new THREE.Vector3(-0.55, 0.62, 0.56).normalize() },
    uDots: { value: COLORS.dots },
    uHighlight: { value: COLORS.highlight },
    uAccent: { value: COLORS.accent },
    uExposure: { value: 0.85 },
    uMode: { value: 0 },
    uPivot: { value: new THREE.Vector3(0, -0.7, 0) },
    uNeck: { value: new THREE.Vector2(-0.85, -0.45) },
    uScatter: { value: 0 },
  };

  const additive = {
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
  };

  const portraitMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: portraitVertex,
    fragmentShader: portraitFragment,
    ...additive,
  });

  // ---- cursor light (a point drawn in WebGL) ------------------------------
  const lightUniforms = {
    uSpriteSize: { value: 0.1 },
    uProj: uniforms.uProj,
    uOn: { value: 0 },
    uTint: { value: new THREE.Color('#dcecf4') },
  };
  const lightGeo = new THREE.BufferGeometry();
  lightGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3));
  const lightSprite = new THREE.Points(lightGeo, new THREE.ShaderMaterial({
    uniforms: lightUniforms,
    vertexShader: lightVertex,
    fragmentShader: lightFragment,
    ...additive,
  }));
  lightSprite.frustumCulled = false;
  lightSprite.renderOrder = 2;
  scene.add(lightSprite);

  // ---- dust ---------------------------------------------------------------
  const DUST = 420;   // sparse, like Noa's
  const dustBox = new THREE.Vector3(2.6, 1.9, 1.2);
  const dustGeo = new THREE.BufferGeometry();
  {
    const pos = new Float32Array(DUST * 3);
    const sd = new Float32Array(DUST);
    let s = 1234567;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < DUST; i++) {
      pos[i * 3] = (rnd() * 2 - 1) * dustBox.x;
      pos[i * 3 + 1] = (rnd() * 2 - 1) * dustBox.y;
      pos[i * 3 + 2] = (rnd() * 2 - 1) * dustBox.z - 0.2;
      sd[i] = rnd();
    }
    dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    dustGeo.setAttribute('aSeed', new THREE.BufferAttribute(sd, 1));
  }
  const dustUniforms = {
    uTime: uniforms.uTime,
    uProj: uniforms.uProj,
    uReveal: { value: 0 },
    uBox: { value: dustBox },
    uColor: { value: COLORS.dust },
  };
  const dust = new THREE.Points(dustGeo, new THREE.ShaderMaterial({
    uniforms: dustUniforms,
    vertexShader: dustVertex,
    fragmentShader: dustFragment,
    ...additive,
  }));
  dust.frustumCulled = false;
  dust.position.y = 0.1;
  scene.add(dust);

  let points = null;
  let particleCount = 33000;
  let portraitGeo = null;
  let glintRange = [-0.8, 0.8];
  let turn = TURN_25D;

  // ---- state --------------------------------------------------------------
  const pointerNdc = new THREE.Vector2();
  const lightTarget = new THREE.Vector3();
  const lightWorld = uniforms.uLight.value;
  const raycaster = new THREE.Raycaster();
  const lightPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -LIGHT_Z);
  const head = new THREE.Vector2();
  const headTarget = new THREE.Vector2();
  let hasPointer = false;
  let isTouch = false;
  let lastTouch = -1e9;
  let wantReveal = o.autoReveal;
  let dataReady = false;          // parsed and on the GPU, hold finished
  let assembleStart = -1;         // in hero time
  let ready = false;              // UI phase
  let visible = true;
  let raf = 0;
  let time = 0;
  let last = performance.now();
  let viewW = 1, viewH = 1;
  const perf = { frames: 0, acc: 0, checked: false, dust: true };
  const tmpV2 = new THREE.Vector2();
  const camBase = new THREE.Vector3();
  const camAim = new THREE.Vector3();
  const tmpV3 = new THREE.Vector3();
  let scatter = 0;
  function placeCamera() {
    // scatter also eases the camera back, so the bust recedes as it breaks apart
    camera.position.copy(camBase);
    camera.position.z += scatter * 1.4;
    camera.position.y += scatter * 0.25;
    camera.lookAt(camAim);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  // ---- layout -------------------------------------------------------------
  function resize() {
    const r = root.getBoundingClientRect();
    viewW = Math.max(1, r.width);
    viewH = Math.max(1, r.height);
    renderer.setPixelRatio(qualityDpr(maxDpr));
    renderer.setSize(viewW, viewH, false);
    const aspect = viewW / viewH;
    camera.aspect = aspect;

    // 3D models show more of the body: the camera pulls back and the torso runs
    // off the bottom edge, as in the Noa hero
    const m3 = uniforms.uMode.value > 0.5;
    let visH, topMargin;
    // same breakpoint as the stacked text layout in the CSS (portrait orientation)
    if (viewW <= 600 || (viewW <= 1024 && aspect < 1)) {     // mobile / portrait tablet
      visH = m3 ? Math.max(3.5, 2.0 / aspect) : Math.max(2.9, 1.85 / aspect);
      topMargin = o.stackedTopMargin ?? (m3 ? 0.3 : 0.24);   // room above the hair for stacked text
    } else if (viewW <= 1024) {                              // tablet
      visH = m3 ? Math.max(3.4, 2.5 / aspect) : Math.max(2.75, 1.9 / aspect);
      topMargin = m3 ? 0.1 : 0.13;
    } else {                                                 // desktop
      visH = m3 ? Math.max(3.3, 2.4 / aspect) : Math.max(2.5, 1.7 / aspect);
      topMargin = m3 ? 0.07 : 0.09;
    }
    const fov = THREE.MathUtils.degToRad(camera.fov);
    const dist = visH / 2 / Math.tan(fov / 2);
    const centerY = PORTRAIT_TOP + visH * topMargin - visH / 2;
    // side layouts: slide the camera left so the figure sits right (desktop only)
    const camX = viewW > 1024 ? -o.figureX * visH * aspect : 0;
    camBase.set(camX, centerY, dist + 0.2);
    camAim.set(camX, centerY, 0.2);
    placeCamera();
    camera.updateProjectionMatrix();
    uniforms.uProj.value = renderer.getDrawingBufferSize(tmpV2).y / (2 * Math.tan(fov / 2));

    // the WebGL ring lines up with the 92 px SVG ring, which sits at the centre
    // of the section. At z = 0 the section centre is (0, centerY) and one CSS px
    // is 2 * depth * tan(fov/2) / height world units.
    const pxWorld = (2 * (dist + 0.2) * Math.tan(fov / 2)) / viewH;
    uniforms.uRingCenter.value.set(0, centerY, 0);
    uniforms.uRingRadius.value = 92 * pxWorld;
    // the light sprite reads as ~40 px across, whatever the screen
    lightUniforms.uSpriteSize.value = 40 * pxWorld;

    const k = 33000 / particleCount;
    uniforms.uSize.value = 0.0115 * Math.pow(k, 0.3) * (m3 ? 1.12 : 1);   // soft Gaussian dots read smaller
    uniforms.uExposure.value = (viewW <= 600 ? 0.85 : 0.95) * Math.pow(k, 0.15) * (m3 ? 1.3 : 1);
  }

  // ---- pointer ------------------------------------------------------------
  function onPointerMove(e) {
    const r = root.getBoundingClientRect();
    pointerNdc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    hasPointer = true;
    isTouch = e.pointerType === 'touch';
    lastTouch = performance.now();
  }
  function onPointerLeave() { hasPointer = false; }
  root.addEventListener('pointermove', onPointerMove, { passive: true });
  root.addEventListener('pointerdown', onPointerMove, { passive: true });
  root.addEventListener('pointerleave', onPointerLeave);
  root.addEventListener('pointercancel', onPointerLeave);

  function onReducedChange() {
    reduced = reducedMQ.matches;
    uniforms.uMotion.value = reduced ? 0 : 1;
  }
  reducedMQ.addEventListener('change', onReducedChange);

  const ro = new ResizeObserver(resize);
  const offQuality = onQuality(() => resize());
  ro.observe(root);
  resize();

  const io = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  });
  io.observe(root);
  function onVisibility() {
    if (!document.hidden && visible && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  }
  document.addEventListener('visibilitychange', onVisibility);

  // ---- data ---------------------------------------------------------------
  download(o.dataUrl).then((buf) => {
    if (!renderer) return;
    const d = parseCloud(buf);
    portraitGeo = new THREE.BufferGeometry();
    portraitGeo.setAttribute('position', new THREE.BufferAttribute(d.position, 3));
    portraitGeo.setAttribute('normal', new THREE.BufferAttribute(d.normal, 3));
    portraitGeo.setAttribute('aTone', new THREE.BufferAttribute(d.tone, 1));
    portraitGeo.setAttribute('aRegion', new THREE.BufferAttribute(d.region, 1));
    portraitGeo.setAttribute('aSize', new THREE.BufferAttribute(d.size, 1));
    portraitGeo.setAttribute('aSeed', new THREE.BufferAttribute(d.seed, 1));
    portraitGeo.setAttribute('aRand', new THREE.BufferAttribute(d.rand, 1));
    portraitGeo.setAttribute('aShade', new THREE.BufferAttribute(d.shade, 2));
    if (d.is3d) {
      turn = TURN_3D;
      uniforms.uMode.value = 1;
      uniforms.uPivot.value.set(0, -0.8, 0);
      uniforms.uNeck.value.set(-0.85, -0.5);
    }
    particleCount = d.n;
    glintRange = d.glint;
    resize();
    points = new THREE.Points(portraitGeo, portraitMat);
    points.frustumCulled = false;
    scene.add(points);
    dataReady = true;
  }).catch((err) => {
    console.error('[portrait-hero]', err);
    showError();
  });

  // ---- frame --------------------------------------------------------------
  const ease = (dt, rate) => 1 - Math.exp(-dt * rate);

  function frame(now) {
    raf = 0;
    if (!visible || document.hidden) return;
    raf = requestAnimationFrame(frame);

    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    time += dt;
    uniforms.uTime.value = reduced ? 0 : time;

    // entrance clock starts once the data is in and the reveal is wanted
    if (dataReady && wantReveal && assembleStart < 0) assembleStart = time;
    const t = assembleStart < 0 ? -1 : time - assembleStart;
    const A = t < 0 ? 0 : reduced ? 1 : Math.min(1, t / ASSEMBLE);
    uniforms.uAssemble.value = A;

    if (!ready && A > 0.55) {
      ready = true;
      root.dataset.phase = 'ready';
      root.classList.add('is-revealed');
    }

    // light sprite and dust fade in with the entrance
    if (reduced) {
      lightUniforms.uOn.value = A > 0 ? 1 : 0;
      dustUniforms.uReveal.value = A > 0 ? 1 : 0;
    } else {
      lightUniforms.uOn.value += (Math.min(1, 1.6 * A) - lightUniforms.uOn.value) * ease(dt, 4);
      if (t >= 0) dustUniforms.uReveal.value += (1 - dustUniforms.uReveal.value) * ease(dt, 0.8);
    }

    // shine (once) and glint (every 4.2 s)
    if (!reduced && t >= 0) {
      if (t >= SHINE_AT && t <= SHINE_AT + SHINE_LEN) {
        const s = (t - SHINE_AT) / SHINE_LEN;
        uniforms.uShine.value = SHINE_FROM - (1 - (1 - s) ** 2) * SHINE_SPAN;
      } else uniforms.uShine.value = 99;
      let g = -9;
      if (t >= GLINT_AT) {
        const k = (t - GLINT_AT) % GLINT_EVERY;
        if (k < GLINT_LEN) {
          const a = glintRange[0] - 0.15, b = glintRange[1] + 0.15;
          g = a + (b - a) * (k / GLINT_LEN);
        }
      }
      uniforms.uGlint.value = g;
    } else {
      uniforms.uShine.value = 99;
      uniforms.uGlint.value = -9;
    }

    // light + head: follow the pointer, or orbit on their own
    const active = hasPointer && (!isTouch || now - lastTouch < 1500);
    if (active) {
      raycaster.setFromCamera(pointerNdc, camera);
      raycaster.ray.intersectPlane(lightPlane, lightTarget);
      headTarget.set(turn.x * pointerNdc.x, turn.y * pointerNdc.y);
    } else {
      const tt = reduced ? 0 : time;
      lightTarget.set(0.95 * Math.sin(0.45 * tt), 0.3 + 0.45 * Math.cos(0.33 * tt), LIGHT_Z);
      headTarget.set(turn.idleX * Math.sin(0.45 * tt), turn.idleY * Math.cos(0.33 * tt));
    }
    if (reduced) {
      lightWorld.copy(lightTarget);
      head.set(0, 0);
    } else {
      lightWorld.lerp(lightTarget, ease(dt, 5));
      head.lerp(headTarget, ease(dt, active ? 3 : 1.5));
    }
    uniforms.uHead.value.set(head.x, -head.y);
    uniforms.uLightStrength.value += ((active ? 1.0 : 0.8) - uniforms.uLightStrength.value) * ease(dt, 3);
    lightGeo.attributes.position.array.set([lightWorld.x, lightWorld.y, lightWorld.z]);
    lightGeo.attributes.position.needsUpdate = true;

    dust.visible = perf.dust;
    renderer.render(scene, camera);

    // adaptive quality: one check shortly after the entrance
    if (ready && !perf.checked) {
      perf.frames++;
      perf.acc += dt;
      if (perf.frames === 90) {
        perf.checked = true;
        if (perf.acc / perf.frames > 1 / 40) {
          maxDpr = 1;
          perf.dust = false;
          renderer.setPixelRatio(1);
          resize();
        }
      }
    }
  }
  raf = requestAnimationFrame(frame);

  return {
    reveal() { wantReveal = true; },
    setScatter(p) {
      if (!renderer) return;
      scatter = Math.max(0, Math.min(1, p));
      uniforms.uScatter.value = reduced ? 0 : scatter;
      if (!reduced) placeCamera();
    },
    getLightScreen() {
      tmpV3.copy(lightWorld).project(camera);
      return { x: (tmpV3.x * 0.5 + 0.5) * viewW, y: (-tmpV3.y * 0.5 + 0.5) * viewH, on: lightUniforms.uOn.value };
    },
    destroy() {
      cancelAnimationFrame(raf);
      raf = 0;
      ro.disconnect();
      offQuality();
      io.disconnect();
      reducedMQ.removeEventListener('change', onReducedChange);
      document.removeEventListener('visibilitychange', onVisibility);
      root.removeEventListener('pointermove', onPointerMove);
      root.removeEventListener('pointerdown', onPointerMove);
      root.removeEventListener('pointerleave', onPointerLeave);
      root.removeEventListener('pointercancel', onPointerLeave);
      portraitGeo?.dispose();
      portraitMat.dispose();
      lightGeo.dispose();
      lightSprite.material.dispose();
      dustGeo.dispose();
      dust.material.dispose();
      renderer.dispose();
      renderer = null;
      root.innerHTML = '';
      root.classList.remove('ph', 'is-revealed', 'ph--no-webgl');
      delete root.dataset.phase;
    },
  };
}
