// Shared look: a curved world, warm haze, rim light, and film-style finishing.
import * as THREE from 'three';
export const U = {
  uBend: { value: new THREE.Vector2(0, -0.0009) },
  uFog: { value: 0.0085 },
  uTime: { value: 0 },
  uDist: { value: 0 },
  uWarp: { value: 0 },
  uSun: { value: new THREE.Vector3(0.1, 0.12, -1).normalize() },
  uSunCol: { value: new THREE.Color() },
  uHaze: { value: new THREE.Color() },
  uTop: { value: new THREE.Color() },
  uMid: { value: new THREE.Color() },
  uDeep: { value: new THREE.Color() },
  uSea: { value: new THREE.Color() },
  uGlow: { value: new THREE.Color() },
  uStars: { value: 0 },
  uAurora: { value: 0 },
  uCrack: { value: 0 },
};
export const BEND =
  'uniform vec2 uBend; vec4 bendView(vec4 p){ float d = max(0., -p.z - 11.); p.xy += uBend * d * d; return p; }';
const HAZE =
  'uniform float uFog; uniform vec3 uHaze, uSunCol, uSun; vec3 haze(vec3 c, float d, vec3 dir){ d = max(0., d - 12.); float f = 1. - exp(-d * uFog - d * d * uFog * uFog * .6); float s = pow(max(0., dot(dir, uSun)), 10.); return mix(c, uHaze + uSunCol * s * .3, f); }';
/** Puts the bend, haze and sun-coloured edges on a normal three.js material. */
export function look(m, { rim = 0.7, far = 1 } = {}) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\n${BEND}\nvarying vec3 vW; varying float vD; varying vec3 vNn;`,
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        mvPosition = bendView(mvPosition); gl_Position = projectionMatrix * mvPosition; vD = -mvPosition.z; vNn = vec3(0.);
        #ifdef USE_INSTANCING
          vW = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;
        #else
          vW = (modelMatrix * vec4(transformed, 1.)).xyz;
        #endif`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\n${HAZE}\nvarying vec3 vW; varying float vD; varying vec3 vNn;`,
      )
      .replace(
        '#include <dithering_fragment>',
        `#include <dithering_fragment>
        vec3 dir = normalize(vW - cameraPosition);
        ${
          rim
            ? `vec3 fn = normalize(cross(dFdx(vW), dFdy(vW))); if (dot(fn, dir) > 0.) fn = -fn;
        float edge = pow(1. - abs(dot(fn, dir)), 2.2) * (.35 + .65 * max(0., dot(fn, uSun) + .35)); gl_FragColor.rgb += uSunCol * edge * ${rim.toFixed(2)};`
            : ''
        }
        gl_FragColor.rgb = haze(gl_FragColor.rgb, vD * ${(rim ? far : 0.4).toFixed(2)}, dir);`,
      );
  };
  m.customProgramCacheKey = () => `look${rim}/${far}`;
  return m;
}
export const solid = ({ rim = 0.6, far = 1, ...o } = {}) =>
  look(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, ...o }), { rim, far });
export const glow = (o = {}) => look(new THREE.MeshBasicMaterial({ vertexColors: true, ...o }), { rim: 0 });

const NOISE =
  'float h21(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); } float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }';
export const sky = () => {
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(300, 32, 20),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: U,
      vertexShader:
        'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); }',
      fragmentShader: `${NOISE} varying vec3 d; uniform vec3 uSun, uSunCol, uHaze, uMid, uTop, uGlow; uniform float uTime, uStars, uAurora, uWarp;
  void main(){ vec3 v = normalize(d); float y = v.y; vec3 c = mix(uHaze, uMid, smoothstep(-.02, .2, y)); c = mix(c, uTop, smoothstep(.12, .62, y));
    float s = max(0., dot(v, uSun)); c += uSunCol * (pow(s, 14.) * .32 + pow(s, 110.) * .6); float disc = smoothstep(.9885, .9893, s); c = mix(c, uSunCol * 1.9 + .25, disc);
    vec2 q = v.xz / max(.06, y + .1); float cl = ns(q * vec2(1.1, 3.2) + vec2(uTime * .03, uTime * .25)) * .6 + ns(q * vec2(2.7, 7.) + uTime * .1) * .4; c = mix(c, uHaze + uSunCol * (.25 + pow(s, 5.)), smoothstep(.5, .85, cl) * .6 * smoothstep(.0, .12, y) * smoothstep(.75, .2, y));
    if (uStars > .01) { vec2 g = v.xy / (abs(v.z) + .4) * 46.; float r = h21(floor(g)); vec2 f = fract(g) - .5; c += uStars * step(.93, r) * smoothstep(.16, .0, length(f)) * (.6 + .4 * sin(uTime * 4. + r * 90.)) * smoothstep(.05, .3, y); }
    if (uAurora > .01) { float a = ns(vec2(v.x * 5. + uTime * .12, uTime * .1)); float b = exp(-pow((y - .3 - a * .22) * 8., 2.)); c += uAurora * b * mix(uGlow, uSunCol, a) * (.45 + .55 * ns(vec2(v.x * 40., uTime))) ; }
    gl_FragColor = vec4(c, 1.); }`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = -10;
  return m;
};
export const sea = () => {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(320, 230, 70, 90).rotateX(-Math.PI / 2).translate(0, 0, -95),
    new THREE.ShaderMaterial({
      uniforms: U,
      vertexShader: `${NOISE} ${BEND} uniform float uTime, uDist; varying vec3 w; varying float vD, vH; void main(){ vec3 p = position; vec2 q = vec2(p.x, p.z - uDist); vH = ns(q * .09 + uTime * .3) * 1.1 + ns(q * .23 - uTime * .4) * .5; p.y += (vH - .8) * 1.1 - 1.2; w = vec3(p.x, p.y, p.z); vec4 mv = bendView(viewMatrix * vec4(p, 1.)); vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `${NOISE} ${HAZE} uniform vec3 uDeep, uSea, uGlow; uniform float uTime, uDist, uCrack; varying vec3 w; varying float vD, vH;
  void main(){ vec3 dir = normalize(w - cameraPosition); vec2 q = vec2(w.x, w.z - uDist); vec3 n = normalize(cross(dFdx(w), dFdy(w))); if (n.y < 0.) n = -n;
    float rip = ns(q * vec2(.9, .35) + uTime * vec2(.5, 1.2)) + ns(q * vec2(2.1, .8) - uTime * .9) * .6; float fr = pow(1. - max(0., -dir.y), 3.); vec3 c = mix(uDeep, uSea, fr * .75 + (vH - .7) * .35);
    float lane = exp(-pow((w.x - cameraPosition.x - uSun.x / -uSun.z * vD) / (5. + vD * .16), 2.)); c += uSunCol * lane * (smoothstep(1.02, 1.3, rip) * 2.4 + .16); c += uSunCol * .5 * smoothstep(1.28, 1.5, rip) * fr;
    if (uCrack > .01) { float a = abs(ns(q * .16) - .5) * 2., b = abs(ns(q * .37 + 9.) - .5) * 2.; float k = smoothstep(.13, .0, min(a, b * 1.15)); c += uGlow * uCrack * k * (1.4 + .6 * sin(uTime * 2. + w.x)); }
    gl_FragColor = vec4(haze(c, vD, dir), 1.); }`,
    }),
  );
  m.frustumCulled = false;
  return m;
};

/** The sky road: three lanes, bright edges, arrows that rush past, and light under the dragon. */
export const road = () => {
  U.uPx = { value: 0 };
  U.uLane = { value: 0 };
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(9.2, 220, 8, 110).rotateX(-Math.PI / 2).translate(0, 0.5, -98),
    new THREE.ShaderMaterial({
      uniforms: U,
      transparent: true,
      vertexShader: `${BEND} varying vec3 w; varying float vD; void main(){ w = position; vec4 mv = bendView(viewMatrix * vec4(position, 1.)); vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `${NOISE} ${HAZE} uniform vec3 uGlow, uDeep; uniform float uTime, uDist, uPx, uLane, uWarp; varying vec3 w; varying float vD;
  void main(){ float z = w.z - uDist, x = abs(w.x), soft = .012 + vD * .0022; vec3 dir = normalize(w - cameraPosition);
    vec2 tile = vec2(w.x / 1.35, z / 4.); float slab = ns(floor(tile) * 7.3) * .5 + ns(vec2(w.x, z) * 1.3) * .22; vec3 c = mix(uDeep * .55, uDeep * 1.15 + .05, slab);
    vec2 g = abs(fract(tile) - .5); c *= 1. - .35 * smoothstep(.46, .5, max(g.x, g.y)) * smoothstep(60., 20., vD);
    float edge = smoothstep(.16 + soft, .03, abs(x - 4.35)); float lines = smoothstep(.06 + soft, .02, abs(x - 1.35)) * step(.42, fract(z / 8.));
    float arrow = fract((z + abs(w.x) * 1.4) / 16.); arrow = smoothstep(.0, .02, arrow) * smoothstep(.075, .055, arrow) * smoothstep(1., .92, x);
    float in1 = smoothstep(1.35, 1.2, abs(w.x - uLane)); float pool = exp(-(pow(w.x - uPx, 2.) + pow(w.z * .55, 2.)) * .55);
    c += uGlow * (edge * 2.6 + lines * 1.3 + arrow * .45 + in1 * .13 * smoothstep(95., 5., vD) + pool * .75) * (1. + uWarp * .7);
    gl_FragColor = vec4(haze(c, vD, dir), smoothstep(4.6, 4.5, x) * (.9 + edge * .1)); }`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 1;
  return m;
};

/** Soft round lights: fire, sparks, dust. One draw call. */
export class Sparks {
  constructor(max = 700) {
    this.max = max;
    this.p = [];
    this.free = 0;
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 4);
    this.siz = new Float32Array(max);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('col', new THREE.BufferAttribute(this.col, 4));
    g.setAttribute('siz', new THREE.BufferAttribute(this.siz, 1));
    this.scale = { value: 600 };
    this.mesh = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uBend: U.uBend, uScale: this.scale },
        vertexShader: `${BEND} attribute vec4 col; attribute float siz; uniform float uScale; varying vec4 c; void main(){ c = col; vec4 mv = bendView(viewMatrix * vec4(position, 1.)); gl_Position = projectionMatrix * mv; gl_PointSize = min(300., siz * uScale / max(.5, -mv.z)); }`,
        fragmentShader:
          'varying vec4 c; void main(){ float d = length(gl_PointCoord - .5) * 2.; float a = pow(max(0., 1. - d), 1.8); gl_FragColor = vec4(c.rgb * (a + pow(a, 5.) * 1.6), a * c.a); }',
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
  }
  add(x, y, z, vx, vy, vz, size, life, color, k = 1, grow = 0, drag = 1.5) {
    if (this.p.length >= this.max) this.p.shift();
    this.p.push({
      x,
      y,
      z,
      vx,
      vy,
      vz,
      size,
      t: life,
      life,
      r: color.r * k,
      g: color.g * k,
      b: color.b * k,
      grow,
      drag,
    });
  }
  burst(x, y, z, n, colors, power, size, life = 0.7) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283,
        b = Math.acos(Math.random() * 2 - 1),
        v = power * (0.3 + Math.random() * 0.7);
      this.add(
        x,
        y,
        z,
        Math.sin(b) * Math.cos(a) * v,
        Math.cos(b) * v,
        Math.sin(b) * Math.sin(a) * v,
        size * (0.4 + Math.random() * 0.8),
        life * (0.5 + Math.random() * 0.7),
        colors[i % colors.length],
        1.6,
      );
    }
  }
  update(dt, flow) {
    this.p = this.p.filter((q) => (q.t -= dt) > 0 && q.z < 12);
    let i = 0;
    for (const q of this.p) {
      const f = Math.exp(-dt * q.drag);
      q.vx *= f;
      q.vy *= f;
      q.vz *= f;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.z += (q.vz + flow) * dt;
      const k = q.t / q.life;
      this.pos.set([q.x, q.y, q.z], i * 3);
      this.col.set([q.r, q.g, q.b, Math.min(1, k * 2)], i * 4);
      this.siz[i] = q.size * (q.grow ? 1 + (1 - k) * q.grow : 0.3 + k * 0.7);
      i++;
    }
    const g = this.mesh.geometry;
    g.setDrawRange(0, i);
    for (const n of ['position', 'col', 'siz']) g.attributes[n].needsUpdate = true;
  }
}

/** Bloom, colour, vignette and speed blur, all in one cheap chain. */
export class Film {
  constructor(renderer) {
    this.r = renderer;
    // Bright colours need this extension; without it the picture is only less glowing.
    const gl = renderer.getContext();
    this.type =
      gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')
        ? THREE.HalfFloatType
        : THREE.UnsignedByteType;
    const rt = (samples) => new THREE.WebGLRenderTarget(4, 4, { type: this.type, samples });
    this.full = rt(4);
    this.a = rt(0);
    this.b = rt(0);
    this.c = rt(0);
    this.d = rt(0);
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.scene = new THREE.Scene();
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
    const mk = (u, f) =>
      new THREE.ShaderMaterial({
        uniforms: u,
        depthTest: false,
        depthWrite: false,
        vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
        fragmentShader: `varying vec2 v; ${f}`,
      });
    this.bright = mk(
      { t: { value: null }, px: { value: new THREE.Vector2() } },
      'uniform sampler2D t; uniform vec2 px; void main(){ vec3 c = vec3(0.); for (int i = 0; i < 4; i++) { vec2 o = vec2(i < 2 ? -1. : 1., (i == 0 || i == 2) ? -1. : 1.); c += min(texture2D(t, v + o * px).rgb, vec3(6.)); } c *= .25; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(.95, 1.9, l), 1.); }',
    );
    this.blur = mk(
      { t: { value: null }, d: { value: new THREE.Vector2() } },
      'uniform sampler2D t; uniform vec2 d; void main(){ vec3 c = texture2D(t, v).rgb * .227; c += (texture2D(t, v + d * 1.385).rgb + texture2D(t, v - d * 1.385).rgb) * .316; c += (texture2D(t, v + d * 3.231).rgb + texture2D(t, v - d * 3.231).rgb) * .0703; gl_FragColor = vec4(c, 1.); }',
    );
    this.out = mk(
      {
        t: { value: null },
        b1: { value: null },
        b2: { value: null },
        warp: { value: 0 },
        hurt: { value: 0 },
        flash: { value: 0 },
        grey: { value: 0 },
        time: { value: 0 },
        eye: { value: new THREE.Vector2(0.5, 0.55) },
      },
      `uniform sampler2D t, b1, b2; uniform float warp, hurt, flash, grey, time; uniform vec2 eye;
      vec3 aces(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
      void main(){ vec2 o = v - eye; float r = length(o); vec3 c; float w = warp * r * .05 + hurt * .006;
        if (w > .0015) { c = vec3(0.); for (int i = 0; i < 6; i++) { float k = float(i) / 5.; vec2 p = v - o * k * w * 2.; c += vec3(texture2D(t, p - o * w * .35).r, texture2D(t, p).g, texture2D(t, p + o * w * .35).b); } c /= 6.; } else c = texture2D(t, v).rgb;
        c += texture2D(b1, v).rgb * .42 + texture2D(b2, v).rgb * .5; c *= .84; c = aces(c); float l = dot(c, vec3(.3, .59, .11)); c = mix(vec3(l), c, 1.16 - grey); c = mix(c, c * c * (3. - 2. * c), .3);
        c *= 1. - smoothstep(.45, 1.05, length((v - .5) * vec2(.9, 1.))) * .55; c = mix(c, vec3(.75, .05, .08), hurt * smoothstep(.2, .75, length(v - .5)) * .7); c = mix(c, vec3(1., .97, .9), flash);
        c = pow(c, vec3(1. / 2.2)); c += (fract(sin(dot(v, vec2(12.98, 78.2)) + time) * 43758.5) - .5) * .018; gl_FragColor = vec4(c, 1.); }`,
    );
  }
  /** Drops edge smoothing, the most expensive part on a weak phone. */
  plain() {
    this.full.samples = 0;
    this.full.dispose();
  }
  size(w, h, ratio) {
    const W = Math.max(8, (w * ratio) | 0),
      H = Math.max(8, (h * ratio) | 0);
    this.full.setSize(W, H);
    this.a.setSize(W >> 2, H >> 2);
    this.b.setSize(W >> 2, H >> 2);
    this.c.setSize(W >> 4, H >> 4);
    this.d.setSize(W >> 4, H >> 4);
    this.bright.uniforms.px.value.set(1 / W, 1 / H);
  }
  pass(m, to) {
    this.quad.material = m;
    this.r.setRenderTarget(to);
    this.r.render(this.scene, this.cam);
  }
  soften(from, tmp, to, k) {
    const u = this.blur.uniforms;
    u.t.value = from.texture;
    u.d.value.set(k / tmp.width, 0);
    this.pass(this.blur, tmp);
    u.t.value = tmp.texture;
    u.d.value.set(0, k / tmp.height);
    this.pass(this.blur, to);
  }
  render(scene, camera) {
    this.r.setRenderTarget(this.full);
    this.r.render(scene, camera);
    const info = { ...this.r.info.render };
    this.bright.uniforms.t.value = this.full.texture;
    this.pass(this.bright, this.a);
    this.soften(this.a, this.b, this.a, 1);
    this.soften(this.a, this.d, this.c, 1);
    this.soften(this.c, this.d, this.c, 1.6);
    const u = this.out.uniforms;
    u.t.value = this.full.texture;
    u.b1.value = this.a.texture;
    u.b2.value = this.c.texture;
    this.pass(this.out, null);
    return info;
  }
}
