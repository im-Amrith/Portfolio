import * as THREE from 'three';
import { signalHex } from '../../lib/palette';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { gsap } from '../../lib/gsap';
import { dpr, onQuality } from '../../lib/perf';

// ID badge on a lanyard, in plain Three.js.
//
// Physics is XPBD (extended position-based dynamics) with many small substeps:
//   - the strap is a chain of particles hanging from a fixed anchor above the
//     view. Its segments are *compliant* (elastic), so dragging the card
//     stretches the strap and it springs back; a hard cap stops it at 1.8×.
//   - the card is a rigid rod from its clip to its bottom edge, so it swings as
//     a real pendulum and keeps its momentum when thrown.
// Click (without dragging) flips the card to its contact side with GSAP.
//
// createBadge(host, { front, back, strap, reducedMotion }) → { drop, destroy }

const CARD_W = 2.035; // 10% up from 1.85
const CARD_H = CARD_W * (1400 / 1024);
const CARD_D = 0.022;
const CLIP = 0.3; // from the card's top edge up to the ring the strap goes through
const STRAP_W = 0.2;
const SEGMENTS = 18;
const SUBSTEPS = 18;
const GRAVITY = -13;
const ROPE_COMPLIANCE = 3e-4; // higher = stretchier strap
const MAX_STRETCH = 1.8;
const MAX_BEND = THREE.MathUtils.degToRad(100); // card vs strap, from straight
const MAX_SPEED = 7; // world units / s when left alone (thrown: MAX_SPEED_DRAG)
const MAX_SPEED_DRAG = 16;

function roundedRect(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

// ShapeGeometry uses raw x/y as uv: remap to 0..1 across the card
function faceGeometry(shape, w, h) {
  const g = new THREE.ShapeGeometry(shape, 12);
  const pos = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / w + 0.5, pos.getY(i) / h + 0.5);
  return g;
}

export function createBadge(host, opts) {
  const { front, back, strap, reducedMotion = false, onFlip = () => {}, eventTarget = null } = opts;
  // events can come from a larger element (the whole section) so the card can
  // be dragged over the copy; the canvas itself then ignores the pointer
  const target = eventTarget || host;

  // ---- renderer / scene ---------------------------------------------------
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const el = renderer.domElement;
  el.style.cssText = 'display:block;width:100%;height:100%;touch-action:pan-y;pointer-events:none';
  host.appendChild(el);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.55;
  const key = new THREE.DirectionalLight(0xffffff, 1.4);
  key.position.set(-2, 3, 5);
  scene.add(key);
  const rim = new THREE.DirectionalLight(signalHex(), 0.6);
  rim.position.set(3, -1, -2);
  scene.add(rim);

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(0, 0, 10);
  const halfH = 10 * Math.tan(THREE.MathUtils.degToRad(15)); // visible half-height at z = 0

  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const tex = (canvas) => {
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(16, maxAniso);
    return t;
  };

  // ---- card ---------------------------------------------------------------
  const card = new THREE.Group();
  scene.add(card);
  const shape = roundedRect(CARD_W, CARD_H, 0.09);
  const frontTex = tex(front);
  const backTex = tex(back.canvas);
  const backHits = back.hits || [];
  // the printed faces are unlit so the type stays crisp and true to colour;
  // a separate additive layer on top adds the glossy sleeve highlights
  const frontMat = new THREE.MeshBasicMaterial({ map: frontTex, toneMapped: false });
  const backMat = new THREE.MeshBasicMaterial({ map: backTex, toneMapped: false });
  const glossMat = new THREE.MeshPhysicalMaterial({
    color: 0x000000,
    roughness: 0.22,
    clearcoat: 1,
    clearcoatRoughness: 0.14,
    envMapIntensity: 0.7,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const edgeMat = new THREE.MeshStandardMaterial({ color: 0xdedcd5, roughness: 0.5 });

  const frontMesh = new THREE.Mesh(faceGeometry(shape, CARD_W, CARD_H), frontMat);
  frontMesh.position.z = CARD_D / 2;
  const backMesh = new THREE.Mesh(faceGeometry(shape, CARD_W, CARD_H), backMat);
  backMesh.position.z = -CARD_D / 2;
  backMesh.rotation.y = Math.PI;
  const edgeGeo = new THREE.ExtrudeGeometry(shape, { depth: CARD_D * 0.96, bevelEnabled: false, curveSegments: 12 });
  edgeGeo.translate(0, 0, -CARD_D * 0.48);
  const edgeMesh = new THREE.Mesh(edgeGeo, edgeMat);
  const frontGloss = new THREE.Mesh(frontMesh.geometry, glossMat);
  frontGloss.position.z = CARD_D / 2 + 0.002;
  const backGloss = new THREE.Mesh(backMesh.geometry, glossMat);
  backGloss.position.z = -CARD_D / 2 - 0.002;
  backGloss.rotation.y = Math.PI;
  card.add(frontMesh, backMesh, edgeMesh, frontGloss, backGloss);

  // metal clip: a jaw through the card slot, a stem, and the ring the strap loops through
  const metal = new THREE.MeshStandardMaterial({ color: 0xc9c9c9, metalness: 1, roughness: 0.28 });
  const clip = new THREE.Group();
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.05), metal);
  jaw.position.y = CARD_H / 2 - 0.02;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, CLIP - 0.1, 12), metal);
  stem.position.y = CARD_H / 2 + (CLIP - 0.1) / 2 + 0.02;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.017, 10, 28), metal);
  ring.position.y = CARD_H / 2 + CLIP - 0.04;
  clip.add(jaw, stem, ring);
  card.add(clip);

  // ---- strap (a ribbon rebuilt every frame from the particles) -------------
  const SAMPLES = 90;
  const strapGeo = new THREE.BufferGeometry();
  const strapPos = new Float32Array(SAMPLES * 2 * 3);
  const strapUv = new Float32Array(SAMPLES * 2 * 2);
  const idx = [];
  for (let i = 0; i < SAMPLES - 1; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  strapGeo.setIndex(idx);
  strapGeo.setAttribute('position', new THREE.BufferAttribute(strapPos, 3).setUsage(THREE.DynamicDrawUsage));
  strapGeo.setAttribute('uv', new THREE.BufferAttribute(strapUv, 2).setUsage(THREE.DynamicDrawUsage));
  const strapTex = tex(strap);
  strapTex.wrapS = THREE.RepeatWrapping;
  const strapAspect = strap.width / strap.height;
  const strapMat = new THREE.MeshStandardMaterial({ map: strapTex, roughness: 0.75, side: THREE.DoubleSide });
  const strapMesh = new THREE.Mesh(strapGeo, strapMat);
  strapMesh.frustumCulled = false;
  scene.add(strapMesh);

  // ---- particles ----------------------------------------------------------
  // 0 = anchor (pinned), 1..SEGMENTS = strap, SEGMENTS = clip ring = card top,
  // BOTTOM = card's bottom edge
  const N = SEGMENTS + 2;
  const TOP = SEGMENTS;
  const BOTTOM = SEGMENTS + 1;
  const p = Array.from({ length: N }, () => new THREE.Vector3());
  const prev = Array.from({ length: N }, () => new THREE.Vector3());
  const v = Array.from({ length: N }, () => new THREE.Vector3());
  const w = new Float32Array(N); // inverse masses
  for (let i = 1; i < TOP; i++) w[i] = 1 / 0.03;
  w[TOP] = 1 / 0.5;
  w[BOTTOM] = 1 / 0.5;
  w[0] = 0;

  const anchor = new THREE.Vector3();
  // the entrance lowers the anchor from above the view; physics does the rest
  const lift = { x: 0, y: 0 };
  let segLen = 0.1;
  const rodLen = CARD_H + CLIP;

  // everything hanging straight down at rest, shifted by (dx, dy)
  function layout(dx = 0, dy = 0) {
    anchor.set(0, halfH + 0.25, 0);
    // the card's centre rests a little below the middle of the view
    const clipY = -0.38 + CARD_H / 2 + CLIP;
    segLen = (anchor.y - clipY) / SEGMENTS;
    for (let i = 0; i <= TOP; i++) p[i].set(dx, anchor.y + dy - segLen * i, 0);
    p[BOTTOM].set(dx, p[TOP].y - rodLen, 0);
    for (let i = 0; i < N; i++) {
      prev[i].copy(p[i]);
      v[i].set(0, 0, 0);
    }
  }
  layout();

  // the card may not fold more than MAX_BEND against the strap: keep the far
  // end of the card at least this far from a point a few links up the strap
  const BEND_LINK = 4;
  let minBend = 0;
  function bendLimit() {
    const a = segLen * BEND_LINK;
    minBend = Math.sqrt(a * a + rodLen * rodLen + 2 * a * rodLen * Math.cos(MAX_BEND));
  }
  bendLimit();
  function keepBend() {
    const i = TOP - BEND_LINK;
    d.subVectors(p[BOTTOM], p[i]);
    const len = d.length();
    if (len >= minBend || len < 1e-6) return;
    const wsum = w[i] + w[BOTTOM];
    const corr = (minBend - len) / wsum / len;
    p[i].addScaledVector(d, -corr * w[i]);
    p[BOTTOM].addScaledVector(d, corr * w[BOTTOM]);
  }

  // ---- constraints ----------------------------------------------------------
  const d = new THREE.Vector3();
  function distance(i, j, rest, compliance, h, onlyIfLonger = false) {
    const wi = w[i];
    const wj = w[j];
    const wsum = wi + wj;
    if (!wsum) return;
    d.subVectors(p[i], p[j]);
    const len = d.length();
    if (len < 1e-6) return;
    const C = len - rest;
    if (onlyIfLonger && C <= 0) return;
    const dl = -C / (wsum + compliance / (h * h));
    d.multiplyScalar(dl / len);
    p[i].addScaledVector(d, wi);
    p[j].addScaledVector(d, -wj);
  }

  // drag: pull the grab point (somewhere along the card's rod) onto the pointer
  const drag = { on: false, t: 0.5, offset: new THREE.Vector3(), target: new THREE.Vector3() };
  const g = new THREE.Vector3();
  function applyDrag() {
    const t = drag.t;
    g.lerpVectors(p[TOP], p[BOTTOM], t).add(drag.offset);
    const delta = d.subVectors(drag.target, g);
    const k = 1 / ((1 - t) * (1 - t) + t * t);
    p[TOP].addScaledVector(delta, (1 - t) * k);
    p[BOTTOM].addScaledVector(delta, t * k);
  }

  function step(h) {
    for (let i = 1; i < N; i++) {
      v[i].y += GRAVITY * h;
      v[i].multiplyScalar(0.9975);
      prev[i].copy(p[i]);
      p[i].addScaledVector(v[i], h);
      // keep everything near the picture plane, with a little depth to swing in
      p[i].z *= i === BOTTOM || i === TOP ? 0.996 : 0.99;
    }
    p[0].set(anchor.x + lift.x, anchor.y + lift.y, anchor.z);
    for (let i = 0; i < TOP; i++) distance(i, i + 1, segLen, ROPE_COMPLIANCE, h);
    distance(TOP, BOTTOM, rodLen, 0, h);
    keepBend();
    if (drag.on) applyDrag();
    // the strap can stretch, but not forever
    for (let i = 0; i < TOP; i++) distance(i, i + 1, segLen * MAX_STRETCH, 0, h, true);
    distance(TOP, BOTTOM, rodLen, 0, h);
    keepBend();
    // no swing so hard it goes over the top
    const cap = drag.on ? MAX_SPEED_DRAG : MAX_SPEED;
    for (let i = 1; i < N; i++) {
      v[i].subVectors(p[i], prev[i]).divideScalar(h);
      if (v[i].lengthSq() > cap * cap) v[i].setLength(cap);
    }
  }

  // ---- pose the meshes from the particles -----------------------------------
  const flip = { a: 0 };
  let flipped = false;
  const up = new THREE.Vector3();
  const fwd = new THREE.Vector3();
  const right = new THREE.Vector3();
  const basis = new THREE.Matrix4();
  const qBase = new THREE.Quaternion();
  const qSpin = new THREE.Quaternion();
  const Y = new THREE.Vector3(0, 1, 0);
  let twist = 0;

  const curve = new THREE.CatmullRomCurve3(p.slice(0, TOP + 1), false, 'centripetal');
  const sample = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const across = new THREE.Vector3();
  const Z = new THREE.Vector3(0, 0, 1);

  function pose() {
    // card: up along the rod, facing the camera as much as the rod allows
    up.subVectors(p[TOP], p[BOTTOM]).normalize();
    fwd.copy(Z).addScaledVector(up, -Z.dot(up)).normalize();
    right.crossVectors(up, fwd).normalize();
    basis.makeBasis(right, up, fwd);
    qBase.setFromRotationMatrix(basis);
    // sideways speed twists the card a little, like a real badge catching air
    const vx = (v[TOP].x + v[BOTTOM].x) * 0.5;
    twist += (THREE.MathUtils.clamp(-vx * 0.09, -0.7, 0.7) - twist) * 0.12;
    qSpin.setFromAxisAngle(Y, flip.a + twist);
    card.quaternion.copy(qBase).multiply(qSpin);
    // origin of the card group is the card centre; TOP is CLIP above its top edge
    card.position.copy(p[TOP]).addScaledVector(up, -(CLIP + CARD_H / 2) + 0.04);

    // strap ribbon through the particles, ending at the ring
    curve.points = p.slice(0, TOP + 1);
    let arc = 0;
    let last = null;
    for (let s = 0; s < SAMPLES; s++) {
      const t = s / (SAMPLES - 1);
      curve.getPoint(t, sample);
      curve.getTangent(t, tangent);
      if (last) arc += sample.distanceTo(last);
      last = (last || new THREE.Vector3()).copy(sample);
      across.crossVectors(tangent, Z).normalize().multiplyScalar(STRAP_W / 2);
      strapPos.set([sample.x + across.x, sample.y + across.y, sample.z, sample.x - across.x, sample.y - across.y, sample.z], s * 6);
      const u = arc / (STRAP_W * strapAspect);
      strapUv.set([u, 0, u, 1], s * 4);
    }
    strapGeo.attributes.position.needsUpdate = true;
    strapGeo.attributes.uv.needsUpdate = true;
    strapGeo.computeVertexNormals();
  }

  // ---- size ---------------------------------------------------------------
  function resize() {
    const wpx = host.clientWidth || 1;
    const hpx = host.clientHeight || 1;
    renderer.setPixelRatio(dpr(2));
    renderer.setSize(wpx, hpx, false);
    camera.aspect = wpx / hpx;
    // on wide screens the badge hangs in the left half; on narrow ones, centred
    const frac = wpx >= 1024 ? 0.25 : 0.5;
    camera.position.x = (0.5 - frac) * 2 * halfH * camera.aspect;
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  const offQuality = onQuality(resize);
  resize();

  // ---- pointer ------------------------------------------------------------
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const hitPoint = new THREE.Vector3();
  const pickables = [frontMesh, backMesh, edgeMesh, jaw];
  let down = null;
  let hovering = null;

  function toWorld(e) {
    const r = el.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
  }
  // a contact row on the back of the card, if the hit landed on one
  function linkAt(hit) {
    if (hit.object !== backMesh || !hit.uv) return null;
    const { x: u, y: v } = hit.uv;
    const row = backHits.find((r) => u >= r.u0 && u <= r.u1 && v >= r.v0 && v <= r.v1);
    return row ? row.href : null;
  }
  function openLink(href) {
    if (/^(mailto|tel):/.test(href)) window.location.href = href;
    else window.open(href, '_blank', 'noopener,noreferrer');
  }
  function hitCard(e) {
    toWorld(e);
    return ray.intersectObjects(pickables, false)[0] || null;
  }
  function onDown(e) {
    if (e.button !== 0) return;
    const hit = hitCard(e);
    if (!hit) return;
    // the card is on top: don't select text or follow a link underneath
    e.preventDefault();
    e.stopPropagation();
    swallowClick = true;
    down = { x: e.clientX, y: e.clientY, moved: false, link: linkAt(hit) };
    // where along the rod was it grabbed, and how far off the rod's axis
    const a = p[TOP];
    const b = p[BOTTOM];
    const ab = d.subVectors(b, a);
    const t = THREE.MathUtils.clamp(hitPoint.copy(hit.point).sub(a).dot(ab) / ab.lengthSq(), 0.05, 1);
    drag.t = t;
    ray.ray.intersectPlane(plane, hitPoint);
    drag.offset.copy(hitPoint).sub(g.lerpVectors(a, b, t));
    drag.offset.z = 0;
    drag.target.copy(hitPoint);
    try {
      target.setPointerCapture(e.pointerId);
    } catch {
      /* not an active pointer (e.g. synthetic) */
    }
    target.style.cursor = 'grabbing';
  }
  function onMove(e) {
    if (down) {
      if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) {
        down.moved = true;
        drag.on = true;
      }
      toWorld(e);
      ray.ray.intersectPlane(plane, drag.target);
      return;
    }
    const hit = hitCard(e);
    const over = hit ? (linkAt(hit) ? 'link' : 'card') : null;
    if (over !== hovering) {
      hovering = over;
      target.style.cursor = over === 'link' ? 'pointer' : over ? 'grab' : '';
    }
  }
  function onUp(e) {
    if (!down) return;
    const wasClick = !down.moved;
    const link = down.link;
    down = null;
    drag.on = false;
    target.style.cursor = hovering === 'link' ? 'pointer' : hovering ? 'grab' : '';
    if (target.hasPointerCapture?.(e.pointerId)) target.releasePointerCapture(e.pointerId);
    if (!wasClick) return;
    if (link) openLink(link);
    else toggleFlip();
  }
  // on touch, a finger on the card drags it; anywhere else scrolls the page
  function onTouchStart(e) {
    const t = e.touches[0];
    if (t && hitCard(t)) e.preventDefault();
  }
  let swallowClick = false;
  function onClick(e) {
    if (!swallowClick) return;
    swallowClick = false;
    e.preventDefault();
    e.stopPropagation();
  }
  target.addEventListener('pointerdown', onDown, true);
  target.addEventListener('pointermove', onMove);
  target.addEventListener('pointerup', onUp);
  target.addEventListener('pointercancel', onUp);
  target.addEventListener('click', onClick, true);
  target.addEventListener('touchstart', onTouchStart, { passive: false });

  function toggleFlip() {
    flipped = !flipped;
    onFlip(flipped);
    gsap.to(flip, {
      a: flipped ? Math.PI : 0,
      duration: reducedMotion ? 0.01 : 1.1,
      ease: 'elastic.out(1, 0.75)',
      overwrite: true,
    });
    // a small kick so the flip reads as a physical spin
    if (!reducedMotion) {
      v[BOTTOM].z += flipped ? 1.6 : -1.6;
      v[BOTTOM].x += flipped ? 0.6 : -0.6;
    }
  }

  // ---- loop ---------------------------------------------------------------
  let raf = 0;
  let visible = false;
  let last = performance.now();
  function frame(now) {
    raf = visible ? requestAnimationFrame(frame) : 0;
    const dt = Math.min(1 / 30, (now - last) / 1000);
    last = now;
    const h = dt / SUBSTEPS;
    for (let s = 0; s < SUBSTEPS; s++) step(h);
    pose();
    renderer.render(scene, camera);
  }
  pose();
  renderer.render(scene, camera);

  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !raf) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  });
  io.observe(host);

  return {
    // swing the badge in from the side (used when the section first appears)
    // lower it into view from above: it falls straight on its strap, settles
    // with a small bounce and a slight sway
    drop() {
      if (reducedMotion) return;
      gsap.killTweensOf(lift);
      const fromY = halfH * 2 + 1.2;
      layout(0.12, fromY);
      lift.x = 0.12;
      lift.y = fromY;
      gsap.to(lift, { x: 0, y: 0, duration: 1.4, ease: 'power2.out' });
    },
    flip: toggleFlip,
    destroy() {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      offQuality();
      gsap.killTweensOf(flip);
      gsap.killTweensOf(lift);
      target.removeEventListener('pointerdown', onDown, true);
      target.removeEventListener('pointermove', onMove);
      target.removeEventListener('pointerup', onUp);
      target.removeEventListener('pointercancel', onUp);
      target.removeEventListener('click', onClick, true);
      target.removeEventListener('touchstart', onTouchStart);
      target.style.cursor = '';
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
      });
      [frontMat, backMat, glossMat, edgeMat, metal, strapMat].forEach((m) => m.dispose());
      [frontTex, backTex, strapTex, envTex].forEach((t) => t.dispose());
      pmrem.dispose();
      renderer.dispose();
      el.remove();
    },
  };
}
