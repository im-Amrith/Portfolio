import { useEffect, useRef, useState } from 'react';
import { signalVec } from '../lib/palette';
import * as THREE from 'three';
import { ScrollTrigger, isTouch } from '../lib/gsap';
import Scramble from './Scramble';
import { services } from '../content';

// Particle morph: one cloud of points flows between four shapes (one per
// service) as you scroll through a pinned section. All morphing happens in the
// vertex shader; JS only feeds it a progress value.

function sphere(n) {
  const out = new Float32Array(n * 3);
  const g = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (i / (n - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const t = g * i;
    const k = 1.55 + Math.sin(i * 0.37) * 0.04; // slightly "cortex"-like
    out.set([Math.cos(t) * r * k, y * k, Math.sin(t) * r * k], i * 3);
  }
  return out;
}

function torusKnot(n) {
  const out = new Float32Array(n * 3);
  const geo = new THREE.TorusKnotGeometry(1.05, 0.32, 260, 24, 2, 3);
  const p = geo.attributes.position;
  for (let i = 0; i < n; i++) {
    const j = Math.floor(Math.random() * p.count);
    out.set([p.getX(j), p.getY(j), p.getZ(j)], i * 3);
  }
  geo.dispose();
  return out;
}

function lattice(n) {
  const out = new Float32Array(n * 3);
  const side = Math.ceil(Math.cbrt(n));
  for (let i = 0; i < n; i++) {
    const x = i % side;
    const y = Math.floor(i / side) % side;
    const z = Math.floor(i / (side * side));
    const s = 2.6 / (side - 1);
    out.set([x * s - 1.3, y * s - 1.3, z * s - 1.3], i * 3);
  }
  return out;
}

function shield(n) {
  // points along the edges of a geodesic icosahedron
  const geo = new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(1.7, 1));
  const p = geo.attributes.position;
  const segs = p.count / 2;
  const out = new Float32Array(n * 3);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const s = i % segs;
    a.fromBufferAttribute(p, s * 2);
    b.fromBufferAttribute(p, s * 2 + 1);
    a.lerp(b, Math.random());
    out.set([a.x, a.y, a.z], i * 3);
  }
  return out;
}

const vert = /* glsl */ `
  attribute vec3 p0; attribute vec3 p1; attribute vec3 p2; attribute vec3 p3;
  attribute float seed;
  uniform float uProgress; uniform float uTime; uniform float uSize;
  varying float vMix;
  vec3 pick(float i){ return i < 0.5 ? p0 : i < 1.5 ? p1 : i < 2.5 ? p2 : p3; }
  void main(){
    float seg = clamp(floor(uProgress), 0.0, 2.0);
    float t = clamp(uProgress - seg, 0.0, 1.0);
    // each particle starts its trip at a slightly different time
    float lt = smoothstep(seed * 0.35, 0.65 + seed * 0.35, t);
    vec3 a = pick(seg); vec3 b = pick(seg + 1.0);
    vec3 pos = mix(a, b, lt);
    float turb = sin(lt * 3.14159);
    pos += turb * 0.6 * vec3(sin(seed * 40.0 + uTime), cos(seed * 31.0 + uTime * 0.8), sin(seed * 17.0 - uTime));
    pos += 0.02 * vec3(sin(uTime * 1.3 + seed * 90.0), cos(uTime + seed * 70.0), 0.0);
    vMix = turb;
    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * (0.6 + seed * 0.8) / -mv.z;
  }
`;
const frag = /* glsl */ `
  varying float vMix;
  void main(){
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    if (d > 0.5) discard;
    vec3 paper = vec3(0.925, 0.92, 0.9);
    vec3 signal = vec3(${signalVec().map((n) => n.toFixed(3)).join(", ")});
    gl_FragColor = vec4(mix(paper, signal, vMix), smoothstep(0.5, 0.1, d));
  }
`;

export default function ParticleMorph() {
  const section = useRef(null);
  const mount = useRef(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const el = mount.current;
    const mobile = window.innerWidth < 768;
    const N = mobile ? 6000 : 14000;
    const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 50);
    camera.position.set(0, 0, 6.2);

    const geo = new THREE.BufferGeometry();
    const shapes = [sphere(N), torusKnot(N), lattice(N), shield(N)];
    geo.setAttribute('position', new THREE.BufferAttribute(shapes[0].slice(), 3));
    shapes.forEach((s, i) => geo.setAttribute(`p${i}`, new THREE.BufferAttribute(s, 3)));
    const seeds = new Float32Array(N).map(() => Math.random());
    geo.setAttribute('seed', new THREE.BufferAttribute(seeds, 1));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 4);

    const mat = new THREE.ShaderMaterial({
      vertexShader: vert,
      fragmentShader: frag,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uProgress: { value: 0 }, uTime: { value: 0 }, uSize: { value: mobile ? 22 : 42 } },
    });
    const points = new THREE.Points(geo, mat);
    scene.add(points);

    const resize = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      renderer.setSize(w, h, false);
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      camera.aspect = w / h;
      camera.position.z = w < h * 0.8 ? 7.5 : 6.2;
      camera.updateProjectionMatrix();
    };
    resize();
    window.addEventListener('resize', resize);

    const pointer = { x: 0, y: 0 };
    const onMove = (e) => {
      pointer.x = (e.clientX / window.innerWidth - 0.5) * 2;
      pointer.y = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    if (!isTouch()) window.addEventListener('pointermove', onMove);

    let target = 0;
    let visible = false;
    const st = ScrollTrigger.create({
      trigger: section.current,
      start: 'top top',
      end: () => `+=${window.innerHeight * 4}`,
      pin: true,
      scrub: true,
      refreshPriority: 9,
      onUpdate: (self) => {
        target = self.progress * 3;
        setActive(Math.min(3, Math.round(target)));
      },
      onToggle: (self) => (visible = self.isActive),
    });
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(section.current);

    const clock = new THREE.Clock();
    let raf;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (!visible) return;
      const t = clock.getElapsedTime();
      mat.uniforms.uTime.value = t;
      mat.uniforms.uProgress.value += (target - mat.uniforms.uProgress.value) * 0.08;
      points.rotation.y = t * 0.12 + pointer.x * 0.4;
      points.rotation.x = pointer.y * 0.25;
      renderer.render(scene, camera);
    };
    loop();

    return () => {
      cancelAnimationFrame(raf);
      st.kill();
      io.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMove);
      geo.dispose();
      mat.dispose();
      renderer.dispose();
      el.removeChild(renderer.domElement);
    };
  }, []);

  const s = services[active];
  return (
    <section ref={section} id="services" className="relative h-[100svh] overflow-hidden bg-ink" aria-label="What I do">
      <div ref={mount} className="absolute inset-x-0 top-[11%] h-[40%] md:inset-y-0 md:left-[30%] md:top-0 md:h-full" aria-hidden />
      <div className="relative z-10 flex h-full flex-col justify-between px-5 pb-10 pt-24 md:w-[46%] md:px-10">
        <p className="label text-signal">// 02 — What I do</p>
        <div className="mt-auto pb-8 md:mt-0 md:pb-0">
          <p className="hidden font-mono text-7xl text-white/10 md:block md:text-9xl">{s.num}</p>
          <Scramble key={s.title} as="h2" text={s.title} trigger="load" duration={0.9} className="mt-2 block font-serif text-5xl leading-none md:text-7xl" />
          <p key={s.body} className="mt-6 max-w-md text-sm leading-relaxed text-mute md:text-base">{s.body}</p>
        </div>
        <ol className="flex gap-2" aria-label="Services">
          {services.map((x, i) => (
            <li key={x.num} className={`h-[3px] flex-1 transition-colors duration-500 ${i <= active ? 'bg-signal' : 'bg-white/15'}`}>
              <span className="sr-only">{x.title}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
