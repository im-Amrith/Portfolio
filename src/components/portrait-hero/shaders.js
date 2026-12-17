// GLSL for the point-cloud portrait, the cursor light and the atmospheric dust.
// Interaction model follows the "Noa" hero: dots fly in from the loader ring,
// a diagonal shine sweeps once, the head turns toward a WebGL light, and a glint
// runs across the visor (or the hair) every few seconds.

export const portraitVertex = /* glsl */ `
  attribute float aTone;
  attribute float aRegion;   // 1 face, 2 hair, 3 clothing, 4 neck/ears, 5 visor (frame), 6 visor lens
  attribute vec2  aShade;    // 3D models only: ridge (-1..1), thin (0..1)
  attribute float aSize;
  attribute float aSeed;
  attribute float aRand;     // full-precision random 0..1 (entrance order + ring slot)

  uniform float uTime;
  uniform float uMotion;     // 0 when prefers-reduced-motion
  uniform float uAssemble;   // 0 -> 1 entrance
  uniform vec3  uRingCenter;
  uniform float uRingRadius;
  uniform vec2  uHead;       // head turn (yaw, pitch) in radians
  uniform float uShine;      // diagonal band position, 99 = off
  uniform float uGlint;      // glint x position, -9 = off
  uniform float uSize;
  uniform float uProj;
  uniform vec3  uLight;
  uniform float uLightStrength;
  uniform vec3  uKeyDir;
  uniform vec3  uDots;
  uniform vec3  uHighlight;
  uniform vec3  uAccent;
  uniform float uMode;       // 0 = photo-baked cloud (tone), 1 = sampled 3D model (ridge/thin)
  uniform vec3  uPivot;
  uniform vec2  uNeck;       // y range over which the head turn fades into the shoulders
  uniform float uScatter;    // 0 -> 1: dots drift apart and fade (scroll-driven layouts)

  varying vec3  vColor;
  varying float vAlpha;

  mat3 rotY(float a){ float c = cos(a), s = sin(a); return mat3(c,0.,-s, 0.,1.,0., s,0.,c); }
  mat3 rotX(float a){ float c = cos(a), s = sin(a); return mat3(1.,0.,0., 0.,c,s, 0.,-s,c); }

  void main() {
    // --- head turn: head fully, shoulders follow at 25% ----------------------
    float headW = smoothstep(uNeck.x, uNeck.y, position.y);
    mat3 R = rotY(uHead.x * (0.25 + 0.75 * headW)) * rotX(uHead.y * headW);
    vec3 piv = uPivot;
    vec3 home = R * (position - piv) + piv;
    vec3 n = normalize(R * normal);
    vec3 turned = home;

    // breathing only: each dot moves a hair along its normal (no wander, no twinkle)
    home += n * sin(uTime * 1.4 + aRand * 60.0) * 0.004 * uMotion;

    // --- entrance: leave the ring and arc forward into place ---------------
    float r2 = fract(sin(aRand * 91.7) * 43758.5453);
    float t = clamp((uAssemble - aRand * 0.45) / 0.55, 0.0, 1.0);
    float e = t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0;
    float ang = 1.5707963 - aRand * 6.2831853;          // 12 o'clock, clockwise
    float rr = uRingRadius * (1.0 + (r2 - 0.5) * 0.06);
    vec3 start = uRingCenter + vec3(cos(ang) * rr, sin(ang) * rr, 0.0);
    vec3 p = mix(start, home, e)
           + vec3(sin(aRand * 40.0 + uTime * 0.3), cos(aRand * 31.0), 0.9 + r2 * 1.4)
             * sin(e * 3.14159265) * 0.24;
    // scroll scatter: every dot flies off on its own heading, nearer ones faster
    vec3 sdir = normalize(vec3(sin(aRand * 91.7 + 1.3), cos(aRand * 57.3) * 0.8 + 0.25, sin(aRand * 23.1) * 0.7 + 0.45));
    p += sdir * pow(uScatter, 2.4) * (0.5 + r2 * 1.9);

    bool isHair  = aRegion > 1.5 && aRegion < 2.5;
    bool isVisor = aRegion > 4.5;
    bool isLens  = aRegion > 5.5;

    // --- light (Noa model): an even, scan-like base tone, a soft key from the
    // top left, the cursor light with smooth falloff, and a faint rim -------
    vec3  toL = uLight - p;
    float lit = max(dot(n, normalize(toL)), 0.0) / (1.0 + dot(toL, toL) * 1.2);
    float key = max(dot(n, uKeyDir), 0.0);
    float facing = n.z;
    float rim = pow(1.0 - abs(facing), 3.0);

    float b = 0.3 + key * 0.22 + lit * 1.5 * uLightStrength + rim * 0.14;
    b *= mix(0.55, 1.0, smoothstep(-0.3, 0.25, facing));
    if (uMode > 0.5) {
      // sculpted depth: ridges catch light, creases fall into shadow,
      // loose strands and edges glow softly
      float ridge = aShade.x, thin = aShade.y;
      b *= ridge > 0.0 ? 1.0 + ridge * 0.7 : 1.0 + ridge * 0.5;
      b += thin * (0.26 + key * 0.3);
    } else {
      b *= mix(0.7, 1.15, aTone);               // the photo's tone, kept gentle
    }
    // shield visor: a bright chrome rim around a dark lens
    if (isLens) b *= 0.4;
    else if (isVisor) b *= uMode > 0.5 ? 0.72 : 0.78;
    b *= 0.7 + r2 * 0.5;                         // no two dots alike

    // glint: visor fully, hair lightly
    float glint = smoothstep(0.08, 0.0, abs(position.x - uGlint));
    glint *= isVisor ? 1.0 : (isHair ? 0.35 : 0.0);
    b += glint * 1.2;

    // shine: one diagonal band, measured on the turned home position
    float band = turned.y - turned.x * 0.5 - uShine;
    float shine = exp(-band * band * 14.0);
    b += shine * 1.3;

    vec3 col = mix(uDots, uHighlight, shine * 0.6);
    if (isLens) col = mix(col, uAccent, 0.6);
    else if (isVisor && uMode > 0.5) col = mix(col, uHighlight, 0.2);   // chrome
    else if (isVisor && uMode < 0.5) col = mix(col, uAccent, 0.45);
    col = mix(col, uAccent, glint * 0.7);

    vColor = col * b;
    vAlpha = mix(0.75, 1.0, e) * (1.0 - 0.6 * smoothstep(0.45, 1.0, uScatter))  /* keep some dust for the hand-off to About */;

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    // most dots small, a few up to ~3x larger; they swell slightly as the shine passes
    float s = uSize * (0.45 + r2 * r2 * 1.3) * (1.0 + shine * 0.6);
    gl_PointSize = max(s * uProj / -mv.z, 1.0);
    gl_Position = projectionMatrix * mv;
  }
`;

export const portraitFragment = /* glsl */ `
  uniform float uExposure;
  varying vec3  vColor;
  varying float vAlpha;

  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d2 = dot(c, c) * 4.0;
    if (d2 > 1.0) discard;
    // a soft Gaussian, like a lens, rather than a hard pixel
    float a = exp(-4.0 * d2) * vAlpha;
    gl_FragColor = vec4(vColor * a * uExposure, 1.0);
  }
`;

// The cursor is a small light drawn in WebGL: a white core plus a soft glow.
export const lightVertex = /* glsl */ `
  uniform float uSpriteSize;  // world size
  uniform float uProj;
  uniform float uOn;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSpriteSize * uProj * uOn / -mv.z;
  }
`;

export const lightFragment = /* glsl */ `
  uniform float uOn;
  uniform vec3  uTint;
  void main() {
    float r = length(gl_PointCoord - 0.5) * 2.0;
    if (r > 1.0) discard;
    float core = smoothstep(0.14, 0.08, r);
    float glow = exp(-4.0 * r) * 0.45 + exp(-12.0 * r) * 0.7;
    gl_FragColor = vec4((vec3(core) + uTint * glow) * min(uOn, 1.0), 1.0);
  }
`;

export const dustVertex = /* glsl */ `
  attribute float aSeed;
  uniform float uTime;
  uniform float uProj;
  uniform float uReveal;
  uniform vec3  uBox;
  varying float vAlpha;

  void main() {
    vec3 p = position;
    float speed = 0.018 + fract(aSeed * 13.1) * 0.03;
    p.y = mod(p.y + uBox.y + uTime * speed, uBox.y * 2.0) - uBox.y;
    p.x += sin(uTime * 0.25 + aSeed * 40.0) * 0.06;
    p.z += cos(uTime * 0.2 + aSeed * 20.0) * 0.04;

    float edge = smoothstep(0.35, 1.25, length(vec2(p.x * 0.8, p.y * 0.6)));
    float fadeY = 1.0 - smoothstep(0.75, 1.0, abs(p.y) / uBox.y);
    vAlpha = (0.12 + 0.5 * edge) * fadeY * (0.4 + 0.6 * fract(aSeed * 7.7)) * uReveal;

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = max((0.006 + fract(aSeed * 3.3) * 0.012) * uProj / -mv.z, 1.0);
    gl_Position = projectionMatrix * mv;
  }
`;

export const dustFragment = /* glsl */ `
  uniform vec3 uColor;
  varying float vAlpha;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d2 = dot(c, c) * 4.0;
    if (d2 > 1.0) discard;
    gl_FragColor = vec4(uColor * exp(-d2 * 3.0) * vAlpha, 1.0);
  }
`;
