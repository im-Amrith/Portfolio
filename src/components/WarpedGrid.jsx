import { useEffect, useRef } from 'react';
import { signalVec } from '../lib/palette';
import * as THREE from 'three';
import { prefersReducedMotion } from '../lib/gsap';

// Warped grid: a full-screen shader grid that sags into a gravity well under
// the cursor and ripples slowly on its own.
const frag = /* glsl */ `
  uniform vec2 uRes; uniform vec2 uMouse; uniform float uTime; uniform float uPull;
  varying vec2 vUv;
  float line(float v, float w){ float f = abs(fract(v) - 0.5); return smoothstep(0.5 - w, 0.5, f); }
  void main(){
    vec2 asp = vec2(uRes.x / uRes.y, 1.0);
    vec2 p = vUv * asp;
    vec2 m = uMouse * asp;
    vec2 d = p - m;
    float r = length(d);
    float well = exp(-r * r * 9.0) * uPull;
    p -= normalize(d + 1e-5) * well * 0.22;
    p += 0.012 * vec2(sin(p.y * 6.0 + uTime * 0.6), cos(p.x * 5.0 + uTime * 0.5));
    float cells = 14.0;
    float w = 0.035 + well * 0.05;
    float g = max(line(p.x * cells, w), line(p.y * cells, w));
    vec3 base = vec3(0.925, 0.92, 0.9);
    vec3 signal = vec3(${signalVec().map((n) => n.toFixed(3)).join(", ")});
    vec3 col = mix(base * 0.22, signal, smoothstep(0.15, 0.9, well));
    float fade = smoothstep(1.2, 0.2, length(vUv - 0.5) * 1.6);
    gl_FragColor = vec4(col * g, g * (0.35 + well) * fade);
  }
`;

export default function WarpedGrid({ className = '' }) {
  const mount = useRef(null);
  useEffect(() => {
    const el = mount.current;
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const uniforms = {
      uRes: { value: new THREE.Vector2(1, 1) },
      uMouse: { value: new THREE.Vector2(0.5, 0.5) },
      uTime: { value: 0 },
      uPull: { value: 0.6 },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position, 1.0); }',
      fragmentShader: frag,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    scene.add(mesh);

    const resize = () => {
      renderer.setSize(el.clientWidth, el.clientHeight);
      uniforms.uRes.value.set(el.clientWidth, el.clientHeight);
    };
    resize();
    window.addEventListener('resize', resize);

    const target = new THREE.Vector2(0.5, 0.5);
    let pull = 0.6;
    const onMove = (e) => {
      const r = el.getBoundingClientRect();
      target.set((e.clientX - r.left) / r.width, 1 - (e.clientY - r.top) / r.height);
      pull = 1.4;
    };
    const parent = el.parentElement;
    parent.addEventListener('pointermove', onMove);

    let visible = false;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(el);
    const still = prefersReducedMotion();
    const clock = new THREE.Clock();
    let raf;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (!visible) return;
      uniforms.uTime.value = still ? 0 : clock.getElapsedTime();
      uniforms.uMouse.value.lerp(target, 0.08);
      pull += (0.6 - pull) * 0.01;
      uniforms.uPull.value += (pull - uniforms.uPull.value) * 0.08;
      renderer.render(scene, camera);
    };
    loop();
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener('resize', resize);
      parent.removeEventListener('pointermove', onMove);
      mesh.geometry.dispose();
      mat.dispose();
      renderer.dispose();
      el.removeChild(renderer.domElement);
    };
  }, []);
  return <div ref={mount} className={`pointer-events-none absolute inset-0 ${className}`} aria-hidden />;
}
