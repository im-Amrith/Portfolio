import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import * as THREE from 'three';
import { isTouch } from '../lib/gsap';

// Liquid distortion: one WebGL plane trails the cursor showing the hovered
// project; the faster you move, the more the image ripples and splits RGB.
const frag = /* glsl */ `
  uniform sampler2D uTex; uniform float uAlpha; uniform vec2 uVel; uniform float uTime; uniform float uImgAspect; uniform float uPlaneAspect;
  varying vec2 vUv;
  vec2 cover(vec2 uv){
    vec2 s = uPlaneAspect > uImgAspect ? vec2(1.0, uImgAspect / uPlaneAspect) : vec2(uPlaneAspect / uImgAspect, 1.0);
    return (uv - 0.5) * s + 0.5;
  }
  void main(){
    vec2 uv = vUv;
    float v = length(uVel);
    float wave = sin(uv.y * 12.0 + uTime * 6.0) * 0.5 + sin(uv.x * 9.0 - uTime * 4.0) * 0.5;
    uv += uVel * wave * 0.08;
    uv += (uv - 0.5) * (1.0 - uAlpha) * 0.4; // blob in/out
    vec2 shift = uVel * 0.03;
    float r = texture2D(uTex, cover(uv + shift)).r;
    float g = texture2D(uTex, cover(uv)).g;
    float b = texture2D(uTex, cover(uv - shift)).b;
    float edge = smoothstep(0.0, 0.02 + v * 0.05, min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y)));
    gl_FragColor = vec4(r, g, b, uAlpha * edge);
  }
`;

const LiquidPreview = forwardRef(function LiquidPreview(_, ref) {
  const mount = useRef(null);
  const api = useRef({ show() {}, hide() {} });
  useImperativeHandle(ref, () => ({ show: (src) => api.current.show(src), hide: () => api.current.hide() }), []);

  useEffect(() => {
    if (isTouch()) return;
    const el = mount.current;
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(0, 1, 0, -1, -10, 10);
    const W = 380;
    const H = 250;
    const uniforms = {
      uTex: { value: null },
      uAlpha: { value: 0 },
      uVel: { value: new THREE.Vector2() },
      uTime: { value: 0 },
      uImgAspect: { value: 1.5 },
      uPlaneAspect: { value: W / H },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: frag,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(W, H, 1, 1), mat);
    mesh.visible = false;
    scene.add(mesh);

    const resize = () => {
      renderer.setSize(window.innerWidth, window.innerHeight);
      camera.right = window.innerWidth;
      camera.bottom = -window.innerHeight;
      camera.updateProjectionMatrix();
    };
    resize();
    window.addEventListener('resize', resize);

    const loader = new THREE.TextureLoader();
    const cache = new Map();
    let targetAlpha = 0;
    api.current.show = (src) => {
      targetAlpha = 1;
      mesh.visible = true;
      const apply = (tex) => {
        uniforms.uTex.value = tex;
        uniforms.uImgAspect.value = tex.image.width / tex.image.height;
      };
      if (cache.has(src)) return apply(cache.get(src));
      loader.load(src, (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        cache.set(src, tex);
        apply(tex);
      });
    };
    api.current.hide = () => (targetAlpha = 0);

    const mouse = { x: 0, y: 0 };
    const pos = { x: 0, y: 0 };
    const onMove = (e) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
    };
    window.addEventListener('pointermove', onMove);
    const clock = new THREE.Clock();
    let raf;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      uniforms.uAlpha.value += (targetAlpha - uniforms.uAlpha.value) * 0.12;
      if (uniforms.uAlpha.value < 0.01 && targetAlpha === 0) {
        if (mesh.visible) {
          mesh.visible = false;
          renderer.render(scene, camera);
        }
        return;
      }
      const px = pos.x;
      const py = pos.y;
      pos.x += (mouse.x - pos.x) * 0.14;
      pos.y += (mouse.y - pos.y) * 0.14;
      uniforms.uVel.value.lerp(new THREE.Vector2((pos.x - px) / 40, -(pos.y - py) / 40), 0.2);
      uniforms.uTime.value = clock.getElapsedTime();
      mesh.position.set(pos.x + 40 + W / 2, -pos.y, 0);
      if (pos.x + W + 60 > window.innerWidth) mesh.position.x = pos.x - 40 - W / 2;
      renderer.render(scene, camera);
    };
    loop();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMove);
      cache.forEach((t) => t.dispose());
      mesh.geometry.dispose();
      mat.dispose();
      renderer.dispose();
      el.removeChild(renderer.domElement);
    };
  }, []);

  return <div ref={mount} className="pointer-events-none fixed inset-0 z-40" aria-hidden />;
});

export default LiquidPreview;
