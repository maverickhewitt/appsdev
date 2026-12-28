// The dirty, foamy, wet and shiny surface of a car.
import * as THREE from 'three';
import { noise } from './textures.js';

/** r: clumps, g: grain, b: drops, a: runs. Repeats. */
function pattern() {
  const n = 256,
    d = new Uint8Array(n * n * 4),
    drops = [];
  let r = 5;
  const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 230; i++) drops.push([rnd() * n, rnd() * n, 2.2 + rnd() ** 3 * 7]);
  const b = new Float32Array(n * n);
  for (const [x, y, s] of drops)
    for (let j = -10; j <= 10; j++)
      for (let i = -10; i <= 10; i++) {
        const e = 1 - (i * i + j * j) / (s * s);
        if (e > 0) {
          const o = ((Math.floor(y + j) + n) % n) * n + ((Math.floor(x + i) + n) % n);
          b[o] = Math.max(b[o], Math.sqrt(e) * Math.min(1, s / 5));
        }
      }
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const o = (y * n + x) * 4,
        c = noise(x / 32, y / 32, 8) * 0.5 + noise(x / 16 + 3, y / 16, 16) * 0.28 + noise(x / 8, y / 8 + 5, 32) * 0.22;
      d[o] = Math.min(255, Math.max(0, (c - 0.2) * 1.65 * 255));
      d[o + 1] = (noise(x / 4, y / 4, 64) * 0.55 + noise(x / 2, y / 2 + 9, 128) * 0.45) * 255;
      d[o + 2] = b[y * n + x] * 255;
      d[o + 3] = (noise(x / 4, y / 64, 64) * 0.6 + noise(x / 2, y / 32, 128) * 0.4) * 255;
    }
  const t = new THREE.DataTexture(d, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
export const U = {
  uMask: { value: null },
  uMin: { value: new THREE.Vector3() },
  uSize: { value: new THREE.Vector3(1, 1, 1) },
  uCar: { value: new THREE.Vector3() },
  uNoise: { value: pattern() },
  uTime: { value: 0 },
  uScan: { value: 0 },
  uGlint: { value: -9 },
  uStage: { value: 0 },
  uFoam: { value: new THREE.Vector4(1, 1, 1, 0) },
  uDent: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, -9, 0, 0)) },
  uArch: { value: new THREE.Vector4(0, 0, 0, 0) },
  uWheelY: { value: 0.3 },
  uMud: { value: new THREE.Color('#4a3220') },
  uWash: { value: 1 },
};
const COMMON = /* glsl */ `
  uniform highp sampler3D uMask; uniform vec3 uMin, uSize, uCar; uniform sampler2D uNoise; uniform float uTime;
  varying vec3 vC;`;

/** Adds the dirt to a material. `body` also has a skin, dents and wheel arches. */
function dirty(m, body) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, m.userData.own || {});
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${COMMON}\nuniform vec4 uDent[4]; varying vec2 vSkin;`)
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
        vC = (modelMatrix * vec4(position, 1.0)).xyz - uCar; vC.y = abs(vC.y);
        ${body ? 'vSkin = uv;' : 'vSkin = vec2(0.0);'}
        ${
          body
            ? `for (int i = 0; i < 4; i++) { float d = distance(vC, uDent[i].xyz); transformed -= normal * uDent[i].w * (1.0 - smoothstep(0.0, 0.2, d)); }`
            : ''
        }
        vec4 k0 = texture(uMask, (vC + normal * 0.01 - uMin) / uSize);
        float fn = textureLod(uNoise, vC.zy * vec2(1.3, 1.5) + vC.xx * 0.9 + vec2(0.0, uTime * 0.006), 0.0).r;
        transformed += normal * (smoothstep(0.15, 0.8, k0.g) * (0.012 + 0.042 * fn) + k0.r * 0.012 * fn);`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        ${COMMON}
        uniform sampler2D uSkin, uProps; uniform float uScan, uGlint, uStage, uWheelY, uMetal, uWash; uniform vec4 uFoam, uArch, uDent[4]; uniform vec3 uMud; varying vec2 vSkin;
        float gMud, gFoam, gFilm, gShine, gPaint, gGlass, gH, gSpark;
        vec3 bump(vec3 p, vec3 n, float h) {
          vec3 a = dFdx(p), b = dFdy(p); vec3 r1 = cross(b, n), r2 = cross(n, a); float det = dot(a, r1);
          vec3 g = sign(det) * (clamp(dFdx(h), -0.008, 0.008) * r1 + clamp(dFdy(h), -0.008, 0.008) * r2);
          return normalize(abs(det) * n - g * step(1e-12, abs(det)));
        }
        vec4 tri(float s, vec3 w) { return texture2D(uNoise, vC.zy * s) * w.x + texture2D(uNoise, vC.xz * s) * w.y + texture2D(uNoise, vC.xy * s) * w.z; }`,
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        ${body ? `if (abs(vC.x) > uArch.w && min(distance(vC.zy, vec2(uArch.y, uWheelY)), distance(vC.zy, vec2(uArch.z, uWheelY))) < uArch.x) discard;` : ''}
        vec3 w = pow(abs(normalize(cross(dFdx(vC), dFdy(vC)))), vec3(4.0)); w /= w.x + w.y + w.z;
        vec4 k = texture(uMask, (vC - uMin) / uSize), n1 = tri(0.9, w), n2 = tri(3.1, w);
        k.g = mix(k.g, k.g * 1.0, 1.0);
        float clump = n1.r * 0.62 + n2.r * 0.38;
        gMud = smoothstep(clump * 0.72, clump * 0.72 + 0.13, k.r) * step(0.004, k.r);
        gFoam = smoothstep(0.14 + clump * 0.3, 0.3 + clump * 0.3, k.g);
        gFilm = smoothstep(0.05, 0.75, k.b);
        gShine = smoothstep(0.25 + n2.a * 0.2, 0.62 + n2.a * 0.2, k.a);
        gPaint = 0.0; gGlass = 0.0; gH = 0.0;
        ${
          body
            ? `vec4 pr = texture2D(uProps, vSkin); gPaint = pr.r; gGlass = pr.g; gH = pr.b * 0.004; diffuseColor.rgb = texture2D(uSkin, vSkin).rgb;`
            : ''
        }
        vec3 clean = diffuseColor.rgb;
        // Worn paint is pale and flat; polish gives the colour back.
        float grey = dot(clean, vec3(0.3, 0.5, 0.2));
        diffuseColor.rgb = mix(mix(clean, vec3(grey), 0.24) * 0.92 + 0.012, clean * 1.06, gShine);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.17, 0.145, 0.11) * (0.6 + n2.a * 0.7), gFilm * (0.5 + n2.a * 0.3));
        float drops = n2.b * (1.0 - gShine) * (1.0 - gFilm) * uWash;
        gH += drops * 0.0016;
        vec3 mud = mix(uMud * 0.55, uMud * 1.9 + 0.03, smoothstep(0.25, 0.85, clump * 0.8 + n2.g * 0.3)) * (0.75 + n2.g * 0.5);
        diffuseColor.rgb = mix(diffuseColor.rgb, mud, gMud);
        gH = mix(gH, 0.004 + clump * 0.026 + n2.g * 0.002, smoothstep(clump * 0.72 - 0.12, clump * 0.72 + 0.4, k.r));
        vec3 fc = mix(uFoam.rgb, vec3(0.5) + 0.42 * cos(6.283 * (vC.z * 0.42 + vC.y * 0.5 + n1.r * 0.35 + vec3(0.0, 0.33, 0.67))), uFoam.w);
        diffuseColor.rgb = mix(diffuseColor.rgb, fc * (0.72 + n2.r * 0.24 + n2.g * 0.08), gFoam);
        gH = mix(gH, n1.r * 0.02 + n2.r * 0.006, gFoam);
        // What is left to do lights up.
        float left = uStage < 0.5 ? smoothstep(0.2, 0.4, k.r) : uStage < 1.5 ? 1.0 - smoothstep(0.3, 0.5, k.g) : uStage < 2.5 ? max(smoothstep(0.2, 0.4, k.g), smoothstep(0.3, 0.6, k.b)) : 1.0 - smoothstep(0.35, 0.6, k.a);
        gSpark = uScan * left * (0.55 + 0.45 * sin(vC.y * 40.0 - uTime * 9.0));`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        /* glsl */ `#include <roughnessmap_fragment>
        float cleanR = mix(roughnessFactor + 0.3, roughnessFactor, gShine);
        ${body ? 'cleanR = mix(mix(0.5, 0.2, gShine), mix(0.3, 0.05, gShine), gGlass); if (gPaint < 0.5 && gGlass < 0.5) cleanR = 0.55;' : ''}
        roughnessFactor = mix(mix(cleanR, 0.8, gFilm * 0.8), mix(0.95, 0.5, 0.35 * (1.0 - gFilm)), gMud);
        roughnessFactor = mix(roughnessFactor, 0.6, gFoam);`,
      )
      .replace(
        '#include <metalnessmap_fragment>',
        /* glsl */ `#include <metalnessmap_fragment>
        ${body ? 'metalnessFactor = gPaint * uMetal;' : ''}
        metalnessFactor *= (1.0 - gMud) * (1.0 - gFoam) * (1.0 - gFilm * 0.6);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `#include <normal_fragment_maps>
        ${
          body
            ? `for (int i = 0; i < 4; i++) { vec3 e = vC - uDent[i].xyz; float d = length(e); float q = clamp(d / 0.2, 0.0, 1.0);
               normal = normalize(normal - mat3(viewMatrix) * (e / max(d, 0.001)) * uDent[i].w * 6.0 * q * (1.0 - q) / 0.2 * -1.0 * -1.0); }`
            : ''
        }
        normal = bump(-vViewPosition, normal, gH);`,
      )
      .replace(
        '#include <lights_physical_fragment>',
        /* glsl */ `#include <lights_physical_fragment>
        #ifdef USE_CLEARCOAT
          material.clearcoat = max(gPaint, gGlass) * (1.0 - gMud) * (1.0 - gFoam) * (1.0 - gFilm) * mix(0.16, 1.0, gShine);
          material.clearcoatRoughness = mix(0.38, 0.045, gShine);
        #endif`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `#include <emissivemap_fragment>
        #ifdef USE_COLOR
          totalEmissiveRadiance *= vColor.rgb * (0.4 + vColor.rgb);
        #endif
        totalEmissiveRadiance *= (1.0 - gMud * 0.94) * (1.0 - gFoam * 0.85);
        totalEmissiveRadiance += vec3(1.0, 0.42, 0.06) * gSpark * 0.75;
        totalEmissiveRadiance += vec3(1.0, 0.95, 0.85) * 0.34 * exp(-pow((vC.z + vC.y * 0.6 - uGlint) * 5.0, 2.0)) * max(gPaint, gGlass);`,
      );
  };
  m.customProgramCacheKey = () => (body ? 'body' : 'part');
  return m;
}
export const SKIN = { uSkin: { value: null }, uProps: { value: null }, uMetal: { value: 0.35 } };
const own = (x) => Object.assign(x, { userData: { own: SKIN } });
export const MATS = {
  body: dirty(own(new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.3, metalness: 0.4, clearcoat: 1, clearcoatRoughness: 0.05 })), true),
  trim: dirty(own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 })), false),
  chrome: dirty(own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0.95 })), false),
  lamp: dirty(own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, emissive: '#ffffff', emissiveIntensity: 0.0 })), false),
  house: new THREE.MeshBasicMaterial({ color: '#030303', side: THREE.DoubleSide }),
};
