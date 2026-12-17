import { dpr as qualityDpr, onQuality } from '../../lib/perf';

// Liquid chrome: a small GPU fluid simulation (stable fluids: advection,
// vorticity confinement, pressure projection) whose dye is rendered as a
// polished metal height field with a little colour dispersion at the edges.
// Pointer movement over `eventTarget` pushes the fluid; a slow ghost stroke
// keeps it moving when nobody is touching it. WebGL2 only: returns null when
// the device cannot render to half-float textures.

const SIM_RES = 128;
const DYE_RES = 640;
const PRESSURE_ITERS = 20;
const CURL = 16;
const VEL_DISSIPATION = 0.6;
const DYE_DISSIPATION = 0.65;
const SPLAT_RADIUS = 0.0035;
// the whole flow runs at this fraction of real time: slow, heavy liquid
const TIME_SCALE = 0.4;
const SPLAT_FORCE = 3400;

const VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aPos;
uniform vec2 uTexel;
out vec2 vUv, vL, vR, vT, vB;
void main() {
  vUv = aPos * 0.5 + 0.5;
  vL = vUv - vec2(uTexel.x, 0.0);
  vR = vUv + vec2(uTexel.x, 0.0);
  vT = vUv + vec2(0.0, uTexel.y);
  vB = vUv - vec2(0.0, uTexel.y);
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const HEAD = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 vUv, vL, vR, vT, vB;
out vec4 outColor;
`;

const FRAG = {
  splat: `${HEAD}
uniform sampler2D uTarget;
uniform float uAspect, uRadius;
uniform vec3 uColor;
uniform vec2 uPoint;
void main() {
  vec2 p = vUv - uPoint;
  p.x *= uAspect;
  vec3 s = exp(-dot(p, p) / uRadius) * uColor;
  outColor = vec4(texture(uTarget, vUv).xyz + s, 1.0);
}`,
  advect: `${HEAD}
uniform sampler2D uVelocity, uSource;
uniform vec2 uVelTexel;
uniform float uDt, uDissipation;
void main() {
  vec2 coord = vUv - uDt * texture(uVelocity, vUv).xy * uVelTexel;
  outColor = texture(uSource, coord) / (1.0 + uDissipation * uDt);
}`,
  divergence: `${HEAD}
uniform sampler2D uVelocity;
void main() {
  float L = texture(uVelocity, vL).x;
  float R = texture(uVelocity, vR).x;
  float T = texture(uVelocity, vT).y;
  float B = texture(uVelocity, vB).y;
  vec2 C = texture(uVelocity, vUv).xy;
  if (vL.x < 0.0) L = -C.x;
  if (vR.x > 1.0) R = -C.x;
  if (vT.y > 1.0) T = -C.y;
  if (vB.y < 0.0) B = -C.y;
  outColor = vec4(0.5 * (R - L + T - B), 0.0, 0.0, 1.0);
}`,
  curl: `${HEAD}
uniform sampler2D uVelocity;
void main() {
  float L = texture(uVelocity, vL).y;
  float R = texture(uVelocity, vR).y;
  float T = texture(uVelocity, vT).x;
  float B = texture(uVelocity, vB).x;
  outColor = vec4(0.5 * (R - L - T + B), 0.0, 0.0, 1.0);
}`,
  vorticity: `${HEAD}
uniform sampler2D uVelocity, uCurl;
uniform float uCurlAmount, uDt;
void main() {
  float L = texture(uCurl, vL).x;
  float R = texture(uCurl, vR).x;
  float T = texture(uCurl, vT).x;
  float B = texture(uCurl, vB).x;
  float C = texture(uCurl, vUv).x;
  vec2 force = 0.5 * vec2(abs(T) - abs(B), abs(R) - abs(L));
  force /= length(force) + 0.0001;
  force *= uCurlAmount * C;
  force.y *= -1.0;
  vec2 v = texture(uVelocity, vUv).xy + force * uDt;
  outColor = vec4(clamp(v, -1000.0, 1000.0), 0.0, 1.0);
}`,
  pressure: `${HEAD}
uniform sampler2D uPressure, uDivergence;
void main() {
  float L = texture(uPressure, vL).x;
  float R = texture(uPressure, vR).x;
  float T = texture(uPressure, vT).x;
  float B = texture(uPressure, vB).x;
  float d = texture(uDivergence, vUv).x;
  outColor = vec4((L + R + B + T - d) * 0.25, 0.0, 0.0, 1.0);
}`,
  gradient: `${HEAD}
uniform sampler2D uPressure, uVelocity;
void main() {
  float L = texture(uPressure, vL).x;
  float R = texture(uPressure, vR).x;
  float T = texture(uPressure, vT).x;
  float B = texture(uPressure, vB).x;
  vec2 v = texture(uVelocity, vUv).xy - vec2(R - L, T - B);
  outColor = vec4(v, 0.0, 1.0);
}`,
  scale: `${HEAD}
uniform sampler2D uTex;
uniform float uValue;
void main() { outColor = uValue * texture(uTex, vUv); }`,
  // the dye as a sheet of liquid metal
  display: `${HEAD}
uniform sampler2D uDye;
uniform float uTime, uLook;
uniform vec2 uTexel2;
uniform vec3 uTint;
float H0(vec2 uv) { return 1.0 - exp(-texture(uDye, uv).x * 1.6); }
// a soft, slightly out-of-focus height: 5 taps a few texels apart
float H(vec2 uv) {
  vec2 o = uTexel2 * 1.2;
  return (H0(uv) * 2.0 + H0(uv + vec2(o.x, 0.0)) + H0(uv - vec2(o.x, 0.0)) + H0(uv + vec2(0.0, o.y)) + H0(uv - vec2(0.0, o.y))) / 6.0;
}

// a studio environment: soft vertical light bars, a bright top, a dark floor
float env(vec3 r) {
  float a = atan(r.x, r.z);
  float bars = smoothstep(0.62, 0.98, sin(a * 3.2 + r.y * 1.6 + 0.6) * 0.5 + 0.5);
  float top = smoothstep(-0.1, 0.85, r.y);
  float key = pow(max(dot(r, normalize(vec3(-0.45, 0.62, 0.64))), 0.0), 18.0);
  float rim = pow(max(dot(r, normalize(vec3(0.7, -0.2, 0.68))), 0.0), 10.0);
  return 0.03 + 0.55 * bars * (0.35 + top) + 0.35 * top + 1.6 * key + 0.5 * rim;
}

vec3 shade(vec2 grad, float k) {
  vec3 n = normalize(vec3(-grad * k, 1.0));
  vec3 r = reflect(vec3(0.0, 0.0, -1.0), n);
  return r;
}

void main() {
  float h = H(vUv);
  vec2 e = uTexel2 * 1.5;
  vec2 grad = vec2(H(vUv + vec2(e.x, 0.0)) - H(vUv - vec2(e.x, 0.0)), H(vUv + vec2(0.0, e.y)) - H(vUv - vec2(0.0, e.y))) / 1.5;
  // "smoke": a dim, silky ink for behind other content (the hero)
  if (uLook > 0.5) {
    float body = smoothstep(0.02, 0.85, h);
    float st = clamp(length(grad) * 22.0, 0.0, 1.0);
    vec3 c = vec3(0.043, 0.043, 0.039);
    c += vec3(0.78, 0.8, 0.86) * body * 0.06;
    c += vec3(0.92) * pow(st, 2.2) * body * 0.09;
    c += uTint * pow(st, 3.0) * 0.07;
    c *= smoothstep(0.0, 0.12, min(vUv.x, 1.0 - vUv.x)) * smoothstep(0.0, 0.12, min(vUv.y, 1.0 - vUv.y));
    outColor = vec4(max(c, vec3(0.043, 0.043, 0.039)), 1.0);
    return;
  }
  // dispersion: each channel sees a slightly different surface steepness
  float k = 22.0;
  float er = env(shade(grad, k * 0.94));
  float eg = env(shade(grad, k));
  float eb = env(shade(grad, k * 1.08));
  vec3 col = vec3(er, eg, eb) * 1.25;
  // fresnel-ish rim where the surface turns away
  float steep = clamp(length(grad) * k, 0.0, 1.0);
  col += vec3(0.55, 0.62, 0.75) * pow(steep, 3.0) * 0.35;
  // only where there is liquid; thin films stay dark and smoky
  float body = smoothstep(0.05, 0.7, h);
  col *= body;
  // keep the band under the contact rows calm and dark
  col *= mix(1.0, 0.3, smoothstep(0.7, 0.95, vUv.y));
  // liquid piles up against the walls: let it melt into black there
  col *= smoothstep(0.0, 0.07, min(vUv.x, 1.0 - vUv.x)) * smoothstep(0.0, 0.08, min(vUv.y, 1.0 - vUv.y));
  col = mix(col, col * vec3(0.92, 0.95, 1.05), 0.5);
  // never darker than the page's ink, so there is no seam with the sections above
  col = max(col, vec3(0.043, 0.043, 0.039));
  outColor = vec4(col, 1.0);
}`,
};

// look: 'chrome' (the footer's liquid metal) or 'smoke' (dim, for behind content);
// tint: [r, g, b] 0..1 for the smoke's edge glints
export function createFluid(host, { eventTarget = host, reducedMotion = false, look = 'chrome', tint = [1, 1, 1] } = {}) {
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) return null;
  gl.getExtension('OES_texture_float_linear');
  host.appendChild(canvas);

  // --- programs ---------------------------------------------------------
  const compile = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const vs = compile(gl.VERTEX_SHADER, VERT);
  const programs = {};
  for (const [name, src] of Object.entries(FRAG)) {
    const p = gl.createProgram();
    gl.attachShader(p, vs);
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, src));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const uniforms = {};
    const count = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < count; i++) {
      const u = gl.getActiveUniform(p, i).name;
      uniforms[u] = gl.getUniformLocation(p, u);
    }
    programs[name] = { p, u: uniforms };
  }

  // one big triangle
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  // --- render targets ---------------------------------------------------
  const textures = [];
  const fbo = (w, h, internal, format) => {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, gl.HALF_FLOAT, null);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    textures.push(tex, fb);
    return { tex, fb, w, h, texel: [1 / w, 1 / h] };
  };
  const double = (w, h, internal, format) => {
    let a = fbo(w, h, internal, format);
    let b = fbo(w, h, internal, format);
    return {
      get read() { return a; },
      get write() { return b; },
      swap() { [a, b] = [b, a]; },
    };
  };
  const res = (base) => {
    const aspect = canvas.width / canvas.height || 1;
    const min = Math.round(base);
    const max = Math.round(base * Math.max(aspect, 1 / aspect));
    return aspect >= 1 ? [max, min] : [min, max];
  };

  let velocity, dye, divergence, curl, pressure;
  const buildTargets = () => {
    for (let i = 0; i < textures.length; i += 2) {
      gl.deleteTexture(textures[i]);
      gl.deleteFramebuffer(textures[i + 1]);
    }
    textures.length = 0;
    const [sw, sh] = res(SIM_RES);
    const [dw, dh] = res(DYE_RES);
    velocity = double(sw, sh, gl.RG16F, gl.RG);
    dye = double(dw, dh, gl.R16F, gl.RED);
    divergence = fbo(sw, sh, gl.R16F, gl.RED);
    curl = fbo(sw, sh, gl.R16F, gl.RED);
    pressure = double(sw, sh, gl.R16F, gl.RED);
  };

  // --- passes -----------------------------------------------------------
  let unit = 0;
  const bind = (name, texel) => {
    const prog = programs[name];
    gl.useProgram(prog.p);
    unit = 0;
    if (prog.u.uTexel) gl.uniform2f(prog.u.uTexel, texel[0], texel[1]);
    return prog.u;
  };
  const tex = (loc, t) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t.tex);
    gl.uniform1i(loc, unit++);
  };
  const draw = (target) => {
    if (target) {
      gl.viewport(0, 0, target.w, target.h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, target.fb);
    } else {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const splat = (x, y, dx, dy, amount) => {
    const aspect = canvas.width / canvas.height;
    let u = bind('splat', velocity.read.texel);
    tex(u.uTarget, velocity.read);
    gl.uniform1f(u.uAspect, aspect);
    gl.uniform2f(u.uPoint, x, y);
    gl.uniform3f(u.uColor, dx, dy, 0);
    gl.uniform1f(u.uRadius, SPLAT_RADIUS * (aspect > 1 ? aspect : 1));
    draw(velocity.write);
    velocity.swap();
    u = bind('splat', dye.read.texel);
    tex(u.uTarget, dye.read);
    gl.uniform1f(u.uAspect, aspect);
    gl.uniform2f(u.uPoint, x, y);
    gl.uniform3f(u.uColor, amount, 0, 0);
    gl.uniform1f(u.uRadius, SPLAT_RADIUS * 1.6 * (aspect > 1 ? aspect : 1));
    draw(dye.write);
    dye.swap();
  };

  const step = (dt) => {
    let u = bind('curl', velocity.read.texel);
    tex(u.uVelocity, velocity.read);
    draw(curl);

    u = bind('vorticity', velocity.read.texel);
    tex(u.uVelocity, velocity.read);
    tex(u.uCurl, curl);
    gl.uniform1f(u.uCurlAmount, CURL);
    gl.uniform1f(u.uDt, dt);
    draw(velocity.write);
    velocity.swap();

    u = bind('divergence', velocity.read.texel);
    tex(u.uVelocity, velocity.read);
    draw(divergence);

    u = bind('scale', pressure.read.texel);
    tex(u.uTex, pressure.read);
    gl.uniform1f(u.uValue, 0.8);
    draw(pressure.write);
    pressure.swap();

    u = bind('pressure', pressure.read.texel);
    tex(u.uDivergence, divergence);
    const pLoc = u.uPressure;
    for (let i = 0; i < PRESSURE_ITERS; i++) {
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, pressure.read.tex);
      gl.uniform1i(pLoc, 1);
      draw(pressure.write);
      pressure.swap();
    }

    u = bind('gradient', velocity.read.texel);
    tex(u.uPressure, pressure.read);
    tex(u.uVelocity, velocity.read);
    draw(velocity.write);
    velocity.swap();

    u = bind('advect', velocity.read.texel);
    tex(u.uVelocity, velocity.read);
    tex(u.uSource, velocity.read);
    gl.uniform2f(u.uVelTexel, ...velocity.read.texel);
    gl.uniform1f(u.uDt, dt);
    gl.uniform1f(u.uDissipation, VEL_DISSIPATION / TIME_SCALE);
    draw(velocity.write);
    velocity.swap();

    u = bind('advect', dye.read.texel);
    tex(u.uVelocity, velocity.read);
    tex(u.uSource, dye.read);
    gl.uniform2f(u.uVelTexel, ...velocity.read.texel);
    gl.uniform1f(u.uDt, dt);
    gl.uniform1f(u.uDissipation, DYE_DISSIPATION / TIME_SCALE);
    draw(dye.write);
    dye.swap();
  };

  const render = (t) => {
    const u = bind('display', dye.read.texel);
    tex(u.uDye, dye.read);
    gl.uniform2f(u.uTexel2, ...dye.read.texel);
    gl.uniform1f(u.uTime, t);
    gl.uniform1f(u.uLook, look === 'smoke' ? 1 : 0);
    gl.uniform3f(u.uTint, tint[0], tint[1], tint[2]);
    draw(null);
  };

  // --- size -------------------------------------------------------------
  const resize = () => {
    const dpr = qualityDpr(1.5);
    const w = Math.max(1, Math.round(host.clientWidth * dpr));
    const h = Math.max(1, Math.round(host.clientHeight * dpr));
    if (w === canvas.width && h === canvas.height && velocity) return;
    canvas.width = w;
    canvas.height = h;
    buildTargets();
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  const offQuality = onQuality(resize);

  // --- input ------------------------------------------------------------
  const ptr = { x: 0, y: 0, dx: 0, dy: 0, moved: false, last: 0 };
  const onMove = (e) => {
    const r = canvas.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = 1 - (e.clientY - r.top) / r.height;
    if (x < 0 || x > 1 || y < 0 || y > 1) return;
    if (ptr.last) {
      ptr.dx += x - ptr.x;
      ptr.dy += y - ptr.y;
      ptr.moved = true;
    }
    ptr.x = x;
    ptr.y = y;
    ptr.last = performance.now();
  };
  const onLeave = () => (ptr.last = 0);
  eventTarget.addEventListener('pointermove', onMove, { passive: true });
  eventTarget.addEventListener('pointerleave', onLeave);

  // --- loop -------------------------------------------------------------
  let raf = 0;
  let running = false;
  let prev = performance.now();
  let time = 0;
  let nextBurst = 0;

  // a few strokes so the first frame already has liquid in it
  const seed = () => {
    for (let i = 0; i < 5; i++) {
      const x = 0.1 + Math.random() * 0.8;
      const y = 0.15 + Math.random() * 0.7;
      const a = Math.random() * Math.PI * 2;
      splat(x, y, Math.cos(a) * 700, Math.sin(a) * 700, 0.6 + Math.random() * 0.4);
    }
  };
  seed();

  const frame = (now) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min((now - prev) / 1000, 1 / 30);
    prev = now;
    time += dt;

    // ghost stroke: a slow lissajous so the metal is never still
    const gt = time * 0.5;
    const gx = 0.5 + 0.36 * Math.sin(gt * 0.31) + 0.08 * Math.sin(gt * 1.3);
    const gy = 0.5 + 0.3 * Math.sin(gt * 0.47 + 1.1);
    const gvx = 0.36 * 0.31 * Math.cos(gt * 0.31) + 0.08 * 1.3 * Math.cos(gt * 1.3);
    const gvy = 0.3 * 0.47 * Math.cos(gt * 0.47 + 1.1);
    splat(gx, gy, gvx * 700, gvy * 700, 0.2 * dt * 60);

    // an occasional bloom somewhere else
    if (time > nextBurst) {
      nextBurst = time + 1.4 + Math.random() * 1.8;
      const a = Math.random() * Math.PI * 2;
      splat(0.1 + Math.random() * 0.8, 0.1 + Math.random() * 0.65, Math.cos(a) * 900, Math.sin(a) * 900, 1.4);
    }

    if (ptr.moved) {
      ptr.moved = false;
      const aspect = canvas.width / canvas.height;
      splat(ptr.x, ptr.y, ptr.dx * SPLAT_FORCE * aspect, ptr.dy * SPLAT_FORCE, 0.7);
      ptr.dx = ptr.dy = 0;
    }

    step(dt * TIME_SCALE);
    render(time);
  };

  const start = () => {
    if (running) return;
    running = true;
    prev = performance.now();
    raf = requestAnimationFrame(frame);
  };
  const stop = () => {
    running = false;
    cancelAnimationFrame(raf);
  };

  if (reducedMotion) {
    // one still frame of metal, no motion
    for (let i = 0; i < 40; i++) step(1 / 60);
    render(0);
  }

  const io = new IntersectionObserver(([e]) => {
    if (reducedMotion) return;
    if (e.isIntersecting) start();
    else stop();
  });
  io.observe(host);

  return {
    destroy() {
      stop();
      io.disconnect();
      ro.disconnect();
      offQuality();
      eventTarget.removeEventListener('pointermove', onMove);
      eventTarget.removeEventListener('pointerleave', onLeave);
      for (let i = 0; i < textures.length; i += 2) {
        gl.deleteTexture(textures[i]);
        gl.deleteFramebuffer(textures[i + 1]);
      }
      Object.values(programs).forEach(({ p }) => gl.deleteProgram(p));
      gl.deleteBuffer(buf);
      gl.deleteVertexArray(vao);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      canvas.remove();
    },
  };
}
