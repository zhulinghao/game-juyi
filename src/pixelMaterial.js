import * as THREE from 'three'
import { WORLD } from './config.js'
import { isWowArt } from './artStyle.js'

export const MAX_POINT_LIGHTS = 12

export function createGlobalUniforms(dummyTex) {
  const pointPos = []
  const pointColor = []
  const pointParams = []
  for (let i = 0; i < MAX_POINT_LIGHTS; i++) {
    pointPos.push(new THREE.Vector3(0, -100, 0))
    pointColor.push(new THREE.Color(0, 0, 0))
    pointParams.push(new THREE.Vector4(1, 0, 4, 0))
  }

  return {
    uTime: { value: 0 },
    uWowStyle: { value: isWowArt() ? 1.0 : 0.0 },
    uPassMode: { value: 0 }, // 0 = main MRT, 1 = planar reflection, 2 = shadow depth
    uClipY: { value: -999.0 },
    uShadowMap: { value: dummyTex },
    uDummyTex: { value: dummyTex },
    uShadowMatrix: { value: new THREE.Matrix4() },
    uShadowBias: { value: 0.0014 },
    uSunDir: { value: new THREE.Vector3(0.62, 0.44, 0.38).normalize() },
    uSunColor: { value: new THREE.Color('#e8c69a') },
    uSunIntensity: { value: 0.88 },
    uSkyAmbient: { value: new THREE.Color('#5b6a7a') },
    uGroundAmbient: { value: new THREE.Color('#39332b') },
    uShadowTint: { value: new THREE.Color('#2d384a') },
    uFoliageMoodTint: { value: new THREE.Color('#8a724e') },
    uFogColor: { value: new THREE.Color('#5a5f68') },
    uFogNear: { value: 38.0 },
    uFogFar: { value: 86.0 },
    uHeightFogColor: { value: new THREE.Color('#787b82') },
    uHeightFogTop: { value: 2.2 },
    uHeightFogDensity: { value: 0.22 },
    uLightSteps: { value: 5.0 },
    uSnowCover: { value: 0.36 },
    uPointPos: { value: pointPos },
    uPointColor: { value: pointColor },
    uPointParams: { value: pointParams },
    uHeroPos: { value: new THREE.Vector3(0, 0, 0) },
    uCamForward: { value: new THREE.Vector3(0, -0.5, -0.8).normalize() },
    uReflectionTex: { value: dummyTex },
    uResolution: { value: new THREE.Vector2(480, 270) },
    uWaterTint: { value: new THREE.Color('#1d2d3b') },
    uWaterReflect: { value: 0.65 },
    uPondCenter: { value: WORLD.pondCenter.clone() },
    uWaterY: { value: WORLD.waterY },
  }
}

const SHARED_LIGHTING_GLSL = /* glsl */ `
uniform float uTime;
uniform float uWowStyle;
uniform int uPassMode;
uniform float uClipY;
uniform sampler2D uShadowMap;
uniform float uShadowBias;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uSunIntensity;
uniform vec3 uSkyAmbient;
uniform vec3 uGroundAmbient;
uniform vec3 uShadowTint;
uniform vec3 uFoliageMoodTint;
uniform vec3 uFogColor;
uniform float uFogNear;
uniform float uFogFar;
uniform vec3 uHeightFogColor;
uniform float uHeightFogTop;
uniform float uHeightFogDensity;
uniform float uLightSteps;
uniform float uSnowCover;
uniform vec3 uHeroPos;
uniform vec3 uCamForward;
uniform vec3 uPointPos[${MAX_POINT_LIGHTS}];
uniform vec3 uPointColor[${MAX_POINT_LIGHTS}];
uniform vec4 uPointParams[${MAX_POINT_LIGHTS}];

float quantizeBand(float v, float steps) {
  float s = max(steps, 2.0);
  float scaled = clamp(v, 0.0, 1.0) * s;
  float base = floor(scaled);
  float frac = smoothstep(0.84, 0.99, scaled - base);
  return (base + frac) / s;
}

float hash21Shared(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float smoothNoiseShared(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21Shared(i), hash21Shared(i + vec2(1.0, 0.0)), f.x),
    mix(hash21Shared(i + vec2(0.0, 1.0)), hash21Shared(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

// 4x4 Bayer ordered dither threshold [0..1) for crisp pixel-art occlusion fade!
// In WoW HD mode, switches to ultra-fine screen-space Interleaved Gradient Noise so foreground trees fade smoothly without coarse checkerboard blocks!
float bayer4(vec2 fragCoord) {
  if (uWowStyle > 0.5) {
    return fract(52.9829189 * fract(dot(fragCoord, vec2(0.06711056, 0.00583715))));
  }
  int x = int(mod(floor(fragCoord.x), 4.0));
  int y = int(mod(floor(fragCoord.y), 4.0));
  int idx = y * 4 + x;
  const float M[16] = float[16](
    0.0/16.0,  8.0/16.0,  2.0/16.0, 10.0/16.0,
    12.0/16.0, 4.0/16.0, 14.0/16.0,  6.0/16.0,
    3.0/16.0, 11.0/16.0,  1.0/16.0,  9.0/16.0,
    15.0/16.0, 7.0/16.0, 13.0/16.0,  5.0/16.0
  );
  return M[idx];
}

// Returns true if fragment sits between camera & hero and should pixel-dither cutout!
bool shouldDitherCutoutHero(vec3 worldPos, vec2 fragCoord, float radius) {
  vec3 heroCenter = uHeroPos + vec3(0.0, 1.15, 0.0);
  vec3 toFrag = worldPos - heroCenter;
  // uCamForward points from camera -> target; fragment is in front of hero if dot(toFrag, uCamForward) < -0.25
  float depthInFront = -dot(toFrag, uCamForward);
  if (depthInFront <= 0.3) return false;
  vec3 perp = toFrag - uCamForward * dot(toFrag, uCamForward);
  float radial = length(perp);
  if (radial >= radius) return false;
  float fade = clamp(1.0 - radial / radius, 0.0, 1.0);
  float cutStrength = smoothstep(0.0, 0.65, fade) * 0.88;
  return bayer4(fragCoord) < cutStrength;
}

float sampleShadow(vec4 shadowCoord, vec3 N) {
  vec3 sc = shadowCoord.xyz / shadowCoord.w;
  if (sc.x <= 0.002 || sc.x >= 0.998 || sc.y <= 0.002 || sc.y >= 0.998 || sc.z <= 0.0 || sc.z >= 1.0) {
    return 1.0;
  }
  float slopeBias = uShadowBias * (1.0 + 1.6 * (1.0 - max(dot(N, uSunDir), 0.0)));
  vec2 texel = vec2(1.0 / 2048.0);
  float lit = 0.0;
  lit += step(sc.z - slopeBias, texture(uShadowMap, sc.xy + vec2(-0.5, -0.5) * texel).r);
  lit += step(sc.z - slopeBias, texture(uShadowMap, sc.xy + vec2( 0.5, -0.5) * texel).r);
  lit += step(sc.z - slopeBias, texture(uShadowMap, sc.xy + vec2(-0.5,  0.5) * texel).r);
  lit += step(sc.z - slopeBias, texture(uShadowMap, sc.xy + vec2( 0.5,  0.5) * texel).r);
  return smoothstep(0.25, 0.75, lit * 0.25);
}

vec3 computePixelLighting(vec3 albedo, vec3 N, vec3 worldPos, vec4 shadowCoord, float receiveShadow, float wrapLight) {
  float rawNdotL = dot(N, uSunDir);
  float wrapped = clamp((rawNdotL + wrapLight) / (1.0 + wrapLight), 0.0, 1.0);
  float shadow = receiveShadow > 0.5 ? sampleShadow(shadowCoord, N) : 1.0;

  if (uWowStyle > 0.5) {
    // Smooth Blizzard Warcraft Stylized Hand-Painted Shading: sculpted warm/cool form contrast without white washout!
    float smoothSun = pow(clamp((rawNdotL + 0.28) / 1.28, 0.0, 1.0), 1.06);
    float directFactor = smoothSun * shadow;
    float hemi = N.y * 0.5 + 0.5;
    vec3 ambient = mix(uGroundAmbient * 1.10, uSkyAmbient * 1.16, hemi);
    vec3 shadowBase = albedo * mix(uShadowTint * 1.16, vec3(0.84, 0.89, 1.0), 0.24) * (0.48 + 0.52 * hemi) + albedo * ambient * 0.52;
    vec3 litSun = albedo * uSunColor * (uSunIntensity * 1.02) * directFactor;

    vec3 viewDir = normalize(cameraPosition - worldPos);
    vec3 H = normalize(uSunDir + viewDir);
    float spec = pow(max(dot(N, H), 0.0), 28.0) * shadow * 0.20;
    float rim = pow(1.0 - max(dot(N, viewDir), 0.0), 3.2) * max(N.y * 0.6 + 0.4, 0.0);

    vec3 color = mix(shadowBase, shadowBase * 0.58 + litSun, clamp(directFactor * 1.12, 0.0, 1.0));
    color += mix(uSunColor, vec3(1.0, 0.92, 0.78), 0.4) * spec;
    color += mix(uSkyAmbient, uSunColor, 0.35) * albedo * rim * 0.26;

    for (int i = 0; i < ${MAX_POINT_LIGHTS}; i++) {
      float intensity = uPointParams[i].y;
      if (intensity <= 0.001) continue;
      float radius = uPointParams[i].x * 1.12;
      vec3 toLight = uPointPos[i] - worldPos;
      float dist = length(toLight);
      if (dist >= radius) continue;
      vec3 L = toLight / max(dist, 0.0001);
      float ndl = clamp((dot(N, L) + 0.34) / 1.34, 0.0, 1.0);
      float normDist = clamp(1.0 - dist / radius, 0.0, 1.0);
      float att = pow(normDist, 1.85) * smoothstep(0.0, 0.25, normDist);
      color += albedo * uPointColor[i] * (intensity * 1.05) * att * (0.40 + 0.60 * ndl);
    }
    return color;
  }

  float sunBand = quantizeBand(wrapped, uLightSteps);
  float directFactor = sunBand * shadow;

  float hemi = N.y * 0.5 + 0.5;
  vec3 ambient = mix(uGroundAmbient, uSkyAmbient, hemi);
  vec3 shadowBase = albedo * mix(uShadowTint, vec3(1.0), 0.16) * (0.48 + 0.52 * hemi) + albedo * ambient * 0.6;
  vec3 litSun = albedo * uSunColor * uSunIntensity * directFactor;

  vec3 viewDir = normalize(cameraPosition - worldPos);
  float rim = pow(1.0 - max(dot(N, viewDir), 0.0), 3.0) * max(N.y * 0.6 + 0.4, 0.0);
  vec3 color = mix(shadowBase, shadowBase * 0.55 + litSun, clamp(directFactor * 1.15, 0.0, 1.0));
  color += albedo * uSkyAmbient * rim * 0.24;

  for (int i = 0; i < ${MAX_POINT_LIGHTS}; i++) {
    float intensity = uPointParams[i].y;
    if (intensity <= 0.001) continue;
    float radius = uPointParams[i].x;
    float steps = uPointParams[i].z;
    vec3 toLight = uPointPos[i] - worldPos;
    float dist = length(toLight);
    if (dist >= radius) continue;
    vec3 L = toLight / max(dist, 0.0001);
    float ndl = clamp((dot(N, L) + 0.28) / 1.28, 0.0, 1.0);
    float normDist = clamp(1.0 - dist / radius, 0.0, 1.0);
    float att = pow(normDist, 2.0) * smoothstep(0.0, 0.22, normDist);
    float rawLight = att * (0.4 + 0.6 * ndl);
    float contrib = mix(rawLight, quantizeBand(rawLight, steps), 0.72);
    color += albedo * uPointColor[i] * intensity * contrib;
  }

  return color;
}

vec3 applyAtmosphericFog(vec3 color, vec3 worldPos, float viewDist) {
  float distFog = smoothstep(uFogNear, uFogFar, viewDist);
  color = mix(color, uFogColor, distFog * 0.88);
  float hFog = (1.0 - smoothstep(-0.6, uHeightFogTop, worldPos.y)) * uHeightFogDensity;
  color = mix(color, uHeightFogColor, clamp(hFog * (0.35 + 0.65 * distFog), 0.0, 0.75));
  return color;
}
`

export function createPixelMaterial(globalUniforms, options = {}) {
  const {
    map = null,
    color = '#ffffff',
    emissive = '#000000',
    emissiveIntensity = 0.0,
    uvScale = [1, 1],
    edgeProfile = 1.0,
    receiveShadow = 1.0,
    wrapLight = 0.12,
    alphaTest = 0.0,
    windStrength = 0.0,
    windFreq = 2.0,
    vertexColors = false,
    side = THREE.FrontSide,
    hitFlash = 0.0,
    snowAmount = 0.0, // >0 puts crisp pixel snow on top-facing surfaces
    ditherFade = 0.0, // 0 = opaque, 1 = fully dissolved via Bayer 4x4 (used for enterable roofs!)
    occludeCutout = 0.0, // >0 cuts out around hero if between camera and hero
  } = options

  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexColors,
    side,
    uniforms: {
      ...globalUniforms,
      uMap: { value: map || globalUniforms.uDummyTex.value },
      uHasMap: { value: map ? 1.0 : 0.0 },
      uBaseColor: { value: new THREE.Color(color) },
      uEmissive: { value: new THREE.Color(emissive) },
      uEmissiveIntensity: { value: emissiveIntensity },
      uUvScale: { value: new THREE.Vector2(uvScale[0], uvScale[1]) },
      uEdgeProfile: { value: edgeProfile },
      uReceiveShadow: { value: receiveShadow },
      uWrapLight: { value: wrapLight },
      uAlphaTest: { value: alphaTest },
      uWindStrength: { value: windStrength },
      uWindFreq: { value: windFreq },
      uHitFlash: { value: hitFlash },
      uSnowAmount: { value: snowAmount },
      uDitherFade: { value: ditherFade },
      uOccludeCutout: { value: occludeCutout },
    },
    vertexShader: /* glsl */ `
      uniform mat4 uShadowMatrix;
      uniform float uTime;
      uniform float uWindStrength;
      uniform float uWindFreq;

      out vec2 vUv;
      out vec3 vWorldPos;
      out vec3 vWorldNormal;
      out vec3 vViewNormal;
      out vec4 vShadowCoord;
      out vec3 vColor;
      out float vViewDist;

      void main() {
        vUv = uv;
        vColor = vec3(1.0);
        #ifdef USE_COLOR
          vColor *= color;
        #endif
        #ifdef USE_INSTANCING_COLOR
          vColor *= instanceColor;
        #endif

        mat4 mMatrix = modelMatrix;
        #ifdef USE_INSTANCING
          mMatrix = modelMatrix * instanceMatrix;
        #endif

        vec4 worldPos = mMatrix * vec4(position, 1.0);
        if (uWindStrength > 0.0001) {
          float sway = sin(uTime * uWindFreq + worldPos.x * 0.7 + worldPos.z * 0.55) * uWindStrength * uv.y;
          worldPos.x += sway;
          worldPos.z += sway * 0.55;
        }

        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(mMatrix) * normal);
        vec4 mvPos = viewMatrix * worldPos;
        vViewNormal = normalize(mat3(viewMatrix) * vWorldNormal);
        vViewDist = -mvPos.z;
        vShadowCoord = uShadowMatrix * worldPos;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      layout(location = 0) out vec4 fragColor;
      layout(location = 1) out vec4 fragNormal;

      ${SHARED_LIGHTING_GLSL}

      uniform sampler2D uMap;
      uniform float uHasMap;
      uniform vec3 uBaseColor;
      uniform vec3 uEmissive;
      uniform float uEmissiveIntensity;
      uniform vec2 uUvScale;
      uniform float uEdgeProfile;
      uniform float uReceiveShadow;
      uniform float uWrapLight;
      uniform float uAlphaTest;
      uniform float uHitFlash;
      uniform float uSnowAmount;
      uniform float uDitherFade;
      uniform float uOccludeCutout;

      in vec2 vUv;
      in vec3 vWorldPos;
      in vec3 vWorldNormal;
      in vec3 vViewNormal;
      in vec4 vShadowCoord;
      in vec3 vColor;
      in float vViewDist;

      void main() {
        if (uPassMode == 1 && vWorldPos.y < uClipY) discard;

        if (uPassMode == 0 && uDitherFade > 0.01) {
          if (uDitherFade >= 0.99 || bayer4(gl_FragCoord.xy) < uDitherFade) discard;
        }
        if (uPassMode == 0 && uOccludeCutout > 0.01) {
          if (shouldDitherCutoutHero(vWorldPos, gl_FragCoord.xy, uOccludeCutout)) discard;
        }

        vec4 texSample = uHasMap > 0.5 ? texture(uMap, vUv * uUvScale) : vec4(1.0);
        if (uAlphaTest > 0.0 && texSample.a < uAlphaTest) discard;

        if (uPassMode == 2) {
          fragColor = vec4(1.0);
          fragNormal = vec4(0.0);
          return;
        }

        vec3 N = normalize(vWorldNormal);
        if (!gl_FrontFacing) N = -N;
        vec3 albedo = texSample.rgb * uBaseColor * vColor;

        if (uSnowAmount > 0.01 && N.y > 0.42) {
          float sn = uWowStyle > 0.5 ? smoothNoiseShared(vWorldPos.xz * 0.85) : hash21Shared(floor(vWorldPos.xz * 4.5));
          float snowMask = smoothstep(0.45, 0.78, N.y + (uSnowCover * uSnowAmount - 0.36) + (sn - 0.5) * 0.28);
          albedo = mix(albedo, vec3(0.86, 0.90, 0.96), snowMask * clamp(uSnowAmount * (0.45 + uSnowCover * 0.65), 0.0, 0.92));
        }

        vec3 lit = computePixelLighting(albedo, N, vWorldPos, vShadowCoord, uReceiveShadow, uWrapLight);
        lit += uEmissive * uEmissiveIntensity;
        lit = mix(lit, vec3(2.4, 2.2, 1.9), clamp(uHitFlash, 0.0, 1.0));
        lit = applyAtmosphericFog(lit, vWorldPos, vViewDist);

        vec3 vn = normalize(vViewNormal);
        if (!gl_FrontFacing) vn = -vn;
        fragColor = vec4(lit, 1.0);
        fragNormal = vec4(vn * 0.5 + 0.5, uEdgeProfile);
      }
    `,
  })
}

export function createTerrainMaterial(globalUniforms, textures) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexColors: true,
    uniforms: {
      ...globalUniforms,
      uGrassMap: { value: textures.grass },
      uDirtMap: { value: textures.dirt },
      uStoneMap: { value: textures.flagstone },
    },
    vertexShader: /* glsl */ `
      uniform mat4 uShadowMatrix;
      out vec3 vWorldPos;
      out vec3 vWorldNormal;
      out vec3 vViewNormal;
      out vec4 vShadowCoord;
      out vec3 vSplat;
      out float vViewDist;

      void main() {
        vSplat = color;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vec4 mvPos = viewMatrix * worldPos;
        vViewNormal = normalize(mat3(viewMatrix) * vWorldNormal);
        vViewDist = -mvPos.z;
        vShadowCoord = uShadowMatrix * worldPos;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      layout(location = 0) out vec4 fragColor;
      layout(location = 1) out vec4 fragNormal;

      ${SHARED_LIGHTING_GLSL}

      uniform sampler2D uGrassMap;
      uniform sampler2D uDirtMap;
      uniform sampler2D uStoneMap;

      in vec3 vWorldPos;
      in vec3 vWorldNormal;
      in vec3 vViewNormal;
      in vec4 vShadowCoord;
      in vec3 vSplat;
      in float vViewDist;

      void main() {
        if (uPassMode == 1 && vWorldPos.y < uClipY) discard;
        if (uPassMode == 2) {
          fragColor = vec4(1.0);
          fragNormal = vec4(0.0);
          return;
        }

        vec2 wp = vWorldPos.xz;
        vec3 grassCol = texture(uGrassMap, wp * (uWowStyle > 0.5 ? 0.11 : 0.16)).rgb;
        vec3 dirtCol = texture(uDirtMap, wp * (uWowStyle > 0.5 ? 0.14 : 0.2)).rgb;
        vec3 stoneCol = texture(uStoneMap, wp * (uWowStyle > 0.5 ? 0.15 : 0.26)).rgb;

        float edgeJitter = uWowStyle > 0.5
          ? (smoothNoiseShared(wp * 0.55) - 0.5) * 0.24
          : (hash21Shared(floor(wp * 4.5)) - 0.5) * 0.28;
        float dirtMask = smoothstep(0.28, 0.62, vSplat.r + edgeJitter);
        float stoneMask = smoothstep(0.34, 0.60, vSplat.g + edgeJitter * 0.6);
        float shoreMask = clamp(vSplat.b, 0.0, 1.0);

        float patchVar = sin(wp.x * 0.11 + sin(wp.y * 0.1)) * 0.5 + 0.5;
        grassCol *= mix(vec3(0.86, 0.88, 0.88), vec3(1.10, 1.06, 0.98), patchVar);

        vec3 albedo = mix(grassCol, dirtCol, dirtMask);
        albedo = mix(albedo, stoneCol, stoneMask);
        albedo = mix(albedo, albedo * vec3(0.55, 0.64, 0.72), shoreMask * 0.68);

        // Snow patches: painterly smooth alpine drifts in WoW mode vs crisp pixelated patches in Classic!
        float macroSnow = sin(wp.x * 0.09 + 1.4) * cos(wp.y * 0.08 - 0.8) * 0.5 + 0.5;
        float midSnow = sin(wp.x * 0.28 - wp.y * 0.22) * 0.5 + 0.5;
        float cellSnow = uWowStyle > 0.5
          ? smoothNoiseShared(wp * 0.45) * 0.65 + smoothNoiseShared(wp * 1.4) * 0.35
          : hash21Shared(floor(wp * 3.5));
        float snowField = macroSnow * 0.45 + midSnow * 0.3 + cellSnow * 0.25;
        float roadClear = dirtMask * 0.36 + stoneMask * 0.14;
        float snowThreshold = 1.02 - uSnowCover * 0.78 + roadClear;
        float snowPatch = smoothstep(snowThreshold - (uWowStyle > 0.5 ? 0.14 : 0.06), snowThreshold + (uWowStyle > 0.5 ? 0.14 : 0.08), snowField) * (1.0 - shoreMask * 0.7);
        vec3 snowCol = mix(vec3(0.78, 0.84, 0.92), vec3(0.92, 0.95, 0.99), cellSnow);
        albedo = mix(albedo, snowCol, snowPatch * (uWowStyle > 0.5 ? 0.62 : 0.88));

        vec3 N = normalize(vWorldNormal);
        vec3 lit = computePixelLighting(albedo, N, vWorldPos, vShadowCoord, 1.0, 0.16);
        lit = applyAtmosphericFog(lit, vWorldPos, vViewDist);

        fragColor = vec4(lit, 1.0);
        fragNormal = vec4(normalize(vViewNormal) * 0.5 + 0.5, 0.45);
      }
    `,
  })
}

export function createFoliageMaterial(globalUniforms, leafTex, snowStrength = 0.42) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    side: THREE.DoubleSide,
    vertexColors: true,
    uniforms: {
      ...globalUniforms,
      uLeafMap: { value: leafTex },
      uLeafSnowStrength: { value: snowStrength },
    },
    vertexShader: /* glsl */ `
      attribute vec2 aCorner;
      uniform mat4 uShadowMatrix;
      uniform float uTime;

      out vec2 vUv;
      out vec3 vWorldPos;
      out vec3 vWorldNormal;
      out vec3 vViewNormal;
      out vec4 vShadowCoord;
      out vec3 vColor;
      out float vViewDist;

      void main() {
        vUv = uv;
        vColor = vec3(1.0);
        #ifdef USE_COLOR
          vColor *= color;
        #endif
        #ifdef USE_INSTANCING_COLOR
          vColor *= instanceColor;
        #endif

        mat4 mMatrix = modelMatrix;
        #ifdef USE_INSTANCING
          mMatrix = modelMatrix * instanceMatrix;
        #endif

        vec4 centerWorld = mMatrix * vec4(position, 1.0);
        float phase = centerWorld.x * 0.45 + centerWorld.z * 0.40 + centerWorld.y * 0.35;
        // Organic cold-wind canopy sway + gentle 2D leaf cluster flutter
        float swayX = sin(uTime * 1.85 + phase) * 0.08 + sin(uTime * 3.5 + phase * 1.4) * 0.025;
        float swayY = cos(uTime * 2.2 + phase * 1.1) * 0.028;
        float rot = sin(uTime * 1.6 + phase * 1.7) * 0.085;
        float cr = cos(rot), sr = sin(rot);
        vec2 rc = vec2(aCorner.x * cr - aCorner.y * sr, aCorner.x * sr + aCorner.y * cr);

        // Camera-facing (or sun-facing in shadow pass!) pixel-cluster billboarding:
        // Zero ugly intersecting flat paper slices!
        vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 camUp    = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vec4 worldPos = vec4(centerWorld.xyz + vec3(swayX, swayY, swayX * 0.55) + camRight * rc.x + camUp * rc.y, 1.0);

        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(mMatrix) * normal);
        vec4 mvPos = viewMatrix * worldPos;
        vViewNormal = normalize(mat3(viewMatrix) * vWorldNormal);
        vViewDist = -mvPos.z;
        vShadowCoord = uShadowMatrix * worldPos;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      layout(location = 0) out vec4 fragColor;
      layout(location = 1) out vec4 fragNormal;

      ${SHARED_LIGHTING_GLSL}

      uniform sampler2D uLeafMap;
      uniform float uLeafSnowStrength;

      in vec2 vUv;
      in vec3 vWorldPos;
      in vec3 vWorldNormal;
      in vec3 vViewNormal;
      in vec4 vShadowCoord;
      in vec3 vColor;
      in float vViewDist;

      void main() {
        if (uPassMode == 1 && vWorldPos.y < uClipY) discard;

        // Bayer 4x4 pixel-dither cutout whenever a tree canopy blocks the player!
        if (uPassMode == 0 && shouldDitherCutoutHero(vWorldPos, gl_FragCoord.xy, 3.0)) discard;

        vec4 leaf = texture(uLeafMap, vUv);
        if (leaf.a < 0.48) discard;

        if (uPassMode == 2) {
          fragColor = vec4(1.0);
          fragNormal = vec4(0.0);
          return;
        }

        vec3 N = normalize(vWorldNormal);
        float crownLift = clamp(N.y * 0.5 + 0.5, 0.0, 1.0);
        // Preserve rich multi-tone pine/autumn leaf contrast while harmonizing with dusk/blizzard mood!
        vec3 moodBlend = mix(vec3(1.0), clamp(uFoliageMoodTint * 1.48, 0.45, 1.25), 0.28);
        vec3 shadingGrad = mix(vec3(0.68, 0.74, 0.86), vec3(1.14, 1.08, 0.96), crownLift);
        vec3 albedo = leaf.rgb * vColor * moodBlend * shadingGrad;

        // Crisp pixel-dappled frost ONLY on the uppermost sunlit tips (never smears canopy into grey!)
        float speck = hash21Shared(floor(vUv * 24.0) + floor(vWorldPos.xz * 2.0));
        float tipHeight = smoothstep(0.55, 0.92, vUv.y) * smoothstep(0.52, 0.88, crownLift);
        float frostDot = step(0.58 - uSnowCover * 0.22, tipHeight * 0.75 + speck * 0.35) * uLeafSnowStrength;
        albedo = mix(albedo, vec3(0.86, 0.90, 0.96), frostDot * (0.45 + uSnowCover * 0.45));

        vec3 lit = computePixelLighting(albedo, N, vWorldPos, vShadowCoord, 1.0, 0.36);
        lit = applyAtmosphericFog(lit, vWorldPos, vViewDist);

        fragColor = vec4(lit, 1.0);
        fragNormal = vec4(normalize(vViewNormal) * 0.5 + 0.5, 0.14);
      }
    `,
  })
}

/**
 * 3D Sculpted Snow-Pine Material (for both layered pine boughs & sculpted 3D snow mantles).
 * Synchronized local-height wind sway keeps snow caps locked tightly onto pine boughs!
 */
export function createPineMaterial(globalUniforms, options = {}) {
  const {
    map = null,
    color = '#ffffff',
    uvScale = [2, 1],
    isSnow = false,
    edgeProfile = isSnow ? 0.38 : 0.56,
    occludeCutout = 2.8,
    windStrength = 0.085,
  } = options

  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexColors: true,
    side: THREE.FrontSide,
    uniforms: {
      ...globalUniforms,
      uMap: { value: map || globalUniforms.uDummyTex.value },
      uHasMap: { value: map ? 1.0 : 0.0 },
      uBaseColor: { value: new THREE.Color(color) },
      uUvScale: { value: new THREE.Vector2(uvScale[0], uvScale[1]) },
      uIsSnow: { value: isSnow ? 1.0 : 0.0 },
      uEdgeProfile: { value: edgeProfile },
      uOccludeCutout: { value: occludeCutout },
      uWindStrength: { value: windStrength },
    },
    vertexShader: /* glsl */ `
      uniform mat4 uShadowMatrix;
      uniform float uTime;
      uniform float uWindStrength;

      out vec2 vUv;
      out vec3 vWorldPos;
      out vec3 vWorldNormal;
      out vec3 vViewNormal;
      out vec4 vShadowCoord;
      out vec3 vColor;
      out float vViewDist;

      void main() {
        vUv = uv;
        vColor = vec3(1.0);
        #ifdef USE_COLOR
          vColor *= color;
        #endif

        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        // Rigid conifer wind sway anchored at trunk base using tree-root world phase
        vec2 rootXZ = vec2(modelMatrix[3].x, modelMatrix[3].z);
        float swayH = pow(clamp((position.y - 0.55) / 5.2, 0.0, 1.0), 1.35);
        float phase = rootXZ.x * 0.37 + rootXZ.y * 0.29;
        float sway = (sin(uTime * 1.65 + phase) + 0.35 * sin(uTime * 3.1 + phase * 1.7 + position.y * 0.5)) * uWindStrength * swayH;
        worldPos.x += sway;
        worldPos.z += sway * 0.55;

        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vec4 mvPos = viewMatrix * worldPos;
        vViewNormal = normalize(mat3(viewMatrix) * vWorldNormal);
        vViewDist = -mvPos.z;
        vShadowCoord = uShadowMatrix * worldPos;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      layout(location = 0) out vec4 fragColor;
      layout(location = 1) out vec4 fragNormal;

      ${SHARED_LIGHTING_GLSL}

      uniform sampler2D uMap;
      uniform float uHasMap;
      uniform vec3 uBaseColor;
      uniform vec2 uUvScale;
      uniform float uIsSnow;
      uniform float uEdgeProfile;
      uniform float uOccludeCutout;

      in vec2 vUv;
      in vec3 vWorldPos;
      in vec3 vWorldNormal;
      in vec3 vViewNormal;
      in vec4 vShadowCoord;
      in vec3 vColor;
      in float vViewDist;

      void main() {
        if (uPassMode == 1 && vWorldPos.y < uClipY) discard;

        if (uPassMode == 0 && uOccludeCutout > 0.01) {
          if (shouldDitherCutoutHero(vWorldPos, gl_FragCoord.xy, uOccludeCutout)) discard;
        }

        if (uPassMode == 2) {
          fragColor = vec4(1.0);
          fragNormal = vec4(0.0);
          return;
        }

        vec3 N = normalize(vWorldNormal);
        vec3 texRgb = uHasMap > 0.5 ? texture(uMap, vUv * uUvScale).rgb : vec3(1.0);
        vec3 albedo = texRgb * uBaseColor * vColor;

        if (uIsSnow < 0.5) {
          // Keep rich cold spruce-pine hue while harmonizing gently with winter sky/blizzard mood
          vec3 moodBlend = mix(vec3(1.0), clamp(uFoliageMoodTint * 1.38, 0.62, 1.10), 0.18);
          albedo *= moodBlend;
          // Subtle rime frost speckles only during deeper snow/blizzard weather so evergreen contrast stays crisp!
          if (N.y > 0.45 && uSnowCover > 0.38) {
            vec2 cell = floor(vWorldPos.xz * 6.5 + vec2(floor(vWorldPos.y * 4.5)));
            float sn = hash21Shared(cell);
            float frostMask = smoothstep(0.58, 0.88, N.y + (uSnowCover - 0.38) * 0.55 + (sn - 0.5) * 0.30);
            albedo = mix(albedo, vec3(0.80, 0.86, 0.93), frostMask * clamp((uSnowCover - 0.35) * 0.68, 0.0, 0.42));
          }
        } else {
          // Sculpted 3D snow cap subtly thickens in brightness during heavier snow moods
          albedo *= mix(0.90, 1.03, clamp(uSnowCover, 0.0, 1.0));
        }

        vec3 lit = computePixelLighting(albedo, N, vWorldPos, vShadowCoord, 1.0, uIsSnow > 0.5 ? 0.24 : 0.28);
        lit = applyAtmosphericFog(lit, vWorldPos, vViewDist);

        fragColor = vec4(lit, 1.0);
        fragNormal = vec4(normalize(vViewNormal) * 0.5 + 0.5, uEdgeProfile);
      }
    `,
  })
}

export function createGrassMaterial(globalUniforms, grassTex) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    side: THREE.DoubleSide,
    uniforms: {
      ...globalUniforms,
      uGrassMap: { value: grassTex },
    },
    vertexShader: /* glsl */ `
      uniform mat4 uShadowMatrix;
      uniform float uTime;
      uniform vec3 uHeroPos;

      out vec2 vUv;
      out vec3 vWorldPos;
      out vec3 vWorldNormal;
      out vec3 vViewNormal;
      out vec4 vShadowCoord;
      out vec3 vInstColor;
      out float vViewDist;

      void main() {
        vUv = uv;
        vInstColor = vec3(1.0);
        #ifdef USE_INSTANCING_COLOR
          vInstColor = instanceColor;
        #endif

        mat4 mMatrix = modelMatrix;
        #ifdef USE_INSTANCING
          mMatrix = modelMatrix * instanceMatrix;
        #endif

        vec4 worldPos = mMatrix * vec4(position, 1.0);
        float tip = clamp(uv.y, 0.0, 1.0);
        float bendFactor = tip * tip;

        // Brisk cold north-west steppe wind gusting through dry reeds
        float windWave = sin(uTime * 2.8 + worldPos.x * 0.42 + worldPos.z * 0.35)
                       + 0.45 * sin(uTime * 5.0 + worldPos.x * 1.1 - worldPos.z * 0.8);
        worldPos.x += (0.08 + windWave * 0.16) * bendFactor;
        worldPos.z += (0.06 + windWave * 0.11) * bendFactor;

        vec2 fromHero = worldPos.xz - uHeroPos.xz;
        float heroDist = length(fromHero);
        if (heroDist < 1.35 && heroDist > 0.001) {
          float push = (1.0 - heroDist / 1.35) * 0.55 * bendFactor;
          vec2 pushDir = fromHero / heroDist;
          worldPos.xz += pushDir * push;
          worldPos.y -= push * 0.35;
        }

        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(vec3(0.0, 1.0, 0.0));
        vec4 mvPos = viewMatrix * worldPos;
        vViewNormal = normalize(mat3(viewMatrix) * vWorldNormal);
        vViewDist = -mvPos.z;
        vShadowCoord = uShadowMatrix * worldPos;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      layout(location = 0) out vec4 fragColor;
      layout(location = 1) out vec4 fragNormal;

      ${SHARED_LIGHTING_GLSL}

      uniform sampler2D uGrassMap;

      in vec2 vUv;
      in vec3 vWorldPos;
      in vec3 vWorldNormal;
      in vec3 vViewNormal;
      in vec4 vShadowCoord;
      in vec3 vInstColor;
      in float vViewDist;

      void main() {
        if (uPassMode == 1 && vWorldPos.y < uClipY) discard;
        if (uPassMode == 2) {
          fragColor = vec4(1.0);
          fragNormal = vec4(0.0);
          return;
        }

        vec3 groundSample = texture(uGrassMap, vWorldPos.xz * 0.16).rgb;
        vec3 reedBlade = groundSample * mix(vec3(0.82, 0.80, 0.76), vec3(1.24, 1.15, 0.96), vUv.y) * vInstColor;
        // Subtle frost tips on reeds as winter snow deepens
        float tipFrost = smoothstep(0.68, 1.0, vUv.y) * uSnowCover * 0.42;
        vec3 albedo = mix(reedBlade, vec3(0.84, 0.88, 0.93), tipFrost);

        vec3 lit = computePixelLighting(albedo, normalize(vWorldNormal), vWorldPos, vShadowCoord, 1.0, 0.25);
        lit = applyAtmosphericFog(lit, vWorldPos, vViewDist);

        fragColor = vec4(lit, 1.0);
        fragNormal = vec4(normalize(vViewNormal) * 0.5 + 0.5, 0.0);
      }
    `,
  })
}

export function createWaterMaterial(globalUniforms) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    transparent: false,
    uniforms: {
      ...globalUniforms,
      uFreezeBoost: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      attribute float aShore;
      uniform mat4 uShadowMatrix;
      out vec3 vWorldPos;
      out vec4 vClipPos;
      out vec4 vShadowCoord;
      out float vViewDist;
      out float vShore;

      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vec4 mvPos = viewMatrix * worldPos;
        vViewDist = -mvPos.z;
        vShadowCoord = uShadowMatrix * worldPos;
        vClipPos = projectionMatrix * mvPos;
        vShore = clamp(aShore, 0.0, 1.0);
        gl_Position = vClipPos;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      layout(location = 0) out vec4 fragColor;
      layout(location = 1) out vec4 fragNormal;

      ${SHARED_LIGHTING_GLSL}

      uniform sampler2D uReflectionTex;
      uniform vec2 uResolution;
      uniform vec3 uWaterTint;
      uniform float uWaterReflect;
      uniform vec3 uPondCenter;
      uniform float uFreezeBoost;

      in vec3 vWorldPos;
      in vec4 vClipPos;
      in vec4 vShadowCoord;
      in float vViewDist;
      in float vShore;

      vec2 hash22Water(vec2 p) {
        p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
        return fract(sin(p) * 43758.5453);
      }

      // Fast 2D Voronoi cellular glacier ice: x = cell center dist, y = crisp crack edge dist (d2 - d1)
      vec2 voronoiIce(vec2 x) {
        vec2 n = floor(x);
        vec2 f = fract(x);
        float md1 = 8.0;
        float md2 = 8.0;
        for (int j = -1; j <= 1; j++) {
          for (int i = -1; i <= 1; i++) {
            vec2 g = vec2(float(i), float(j));
            vec2 o = hash22Water(n + g);
            vec2 r = g + (0.14 + 0.72 * o) - f;
            float d = dot(r, r);
            if (d < md1) {
              md2 = md1;
              md1 = d;
            } else if (d < md2) {
              md2 = d;
            }
          }
        }
        float d1 = sqrt(md1);
        float d2 = sqrt(md2);
        return vec2(d1, d2 - d1);
      }

      float valueNoiseWater(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21Shared(i), hash21Shared(i + vec2(1.0, 0.0)), f.x),
          mix(hash21Shared(i + vec2(0.0, 1.0)), hash21Shared(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        if (uPassMode >= 1) discard;

        // Quantized pixel grid in Classic HD-2D vs silky smooth continuous waves in WoW high-res mode!
        vec2 p = uWowStyle > 0.5 ? vWorldPos.xz : (floor(vWorldPos.xz * 7.5) / 7.5);
        vec3 V = normalize(cameraPosition - vWorldPos);

        // Multi-directional flowing winter water ripples + hero wading rings
        float w1 = sin(p.x * 1.85 + p.y * 0.65 + uTime * 1.35) * cos(p.y * 1.65 - p.x * 0.55 - uTime * 0.95);
        float w2 = sin(p.x * 3.4 - p.y * 2.7 - uTime * 1.9) * 0.5;
        float hDist = length(p - uHeroPos.xz);
        float heroRing = sin(hDist * 7.2 - uTime * 4.8) * exp(-hDist * 0.72) * 0.48;
        float wave = w1 * 0.52 + w2 * 0.34 + heroRing;

        // Approximate crisp wave normal for specular moonlight/fire sparkles
        vec3 Nwave = normalize(vec3(
          cos(p.x * 1.85 + uTime * 1.35) * 0.14 + cos(p.x * 3.4 - uTime * 1.9) * 0.08,
          1.0,
          sin(p.y * 1.65 - uTime * 0.95) * 0.14 - sin(p.y * 2.7 + uTime * 1.9) * 0.08
        ));

        // Planar mirror reflection with crisp pixel-quantized ripple distortion
        vec2 ndc = (vClipPos.xy / vClipPos.w) * 0.5 + 0.5;
        vec2 refUv = vec2(ndc.x, 1.0 - ndc.y);
        vec2 distort = vec2(wave * 0.0082, (w1 - w2) * 0.0042);
        if (uWowStyle < 0.5) distort = floor(distort * uResolution + 0.5) / uResolution;
        vec3 refl = texture(uReflectionTex, clamp(refUv + distort, vec2(0.01), vec2(0.99))).rgb;

        // Depth-graded Song ink-jade water (clear glacial teal shallows -> abyssal ink-indigo center)
        float shallow = smoothstep(0.14, 0.92, vShore);
        vec3 deepCol = mix(uWaterTint * 0.72, vec3(0.03, 0.11, 0.18), 0.42) * (0.86 + 0.16 * wave);
        vec3 shallowCol = mix(uWaterTint * 1.15, vec3(0.07, 0.28, 0.36), 0.66) * (0.90 + 0.14 * wave);
        vec3 waterCol = mix(deepCol, shallowCol, shallow);

        // Crisp HD-2D animated pixel wave-crest streaks (makes liquid water read alive even at a glance!)
        float streak1 = sin(p.x * 1.4 + p.y * 3.6 + uTime * 1.65 + sin(p.x * 0.9) * 1.4);
        float streak2 = sin(p.x * 2.1 - p.y * 5.2 - uTime * 2.15 + cos(p.y * 1.1) * 1.1);
        float waveCrest = smoothstep(0.76, 0.94, streak1 * 0.58 + streak2 * 0.42);
        waterCol += vec3(0.10, 0.24, 0.32) * waveCrest * (0.55 + 0.45 * (1.0 - shallow));

        // Subtle animated shallow-water caustics near edges
        float causticNoise = valueNoiseWater(p * 2.4 + vec2(uTime * 0.45, -uTime * 0.32));
        float caustic = smoothstep(0.60, 0.86, causticNoise) * shallow * (1.0 - shallow * 0.42);
        waterCol += vec3(0.11, 0.30, 0.36) * caustic * 0.72;

        // View-angle Fresnel mirror reflection (cool glacial-jade tint prevents muddy sky washout!)
        float fresnel = 0.22 + 0.78 * pow(1.0 - max(dot(V, vec3(0.0, 1.0, 0.0)), 0.0), 2.1);
        vec3 coolRefl = refl * vec3(0.60, 0.82, 1.0);
        float reflWeight = clamp(uWaterReflect * (0.34 + 0.36 * fresnel) * (1.0 - shallow * 0.25), 0.14, 0.54);
        waterCol = mix(waterCol, coolRefl, reflWeight);

        // Cast shadows onto water surface (pavilion, pine trees, sampan boat!)
        float sunShadow = sampleShadow(vShadowCoord, vec3(0.0, 1.0, 0.0));
        waterCol *= mix(0.66, 1.0, sunShadow);

        // Crisp quantized sun/moonlight water sparkles (碎银波光)
        vec3 Hsun = normalize(uSunDir + V);
        float sunSpec = pow(max(dot(Nwave, Hsun), 0.0), 26.0);
        float sparkleCell = hash21Shared(floor(p * 3.0) + floor(uTime * 2.4));
        float glintMask = (step(0.24, sunSpec) * 0.7 + step(0.84, waveCrest) * step(0.62, sparkleCell) * 0.55) * sunShadow;
        waterCol += mix(uSunColor, vec3(0.82, 0.94, 1.0), 0.45) * (0.48 + uSunIntensity * 0.55) * glintMask * 0.62;

        // Shimmering broken horizontal warm lantern & hearth reflections dancing on the water (水波灯影!)
        vec3 fireGlint = vec3(0.0);
        for (int i = 0; i < ${MAX_POINT_LIGHTS}; i++) {
          float inten = uPointParams[i].y;
          if (inten <= 0.001) continue;
          float rad = uPointParams[i].x * 1.45;
          vec3 toL = uPointPos[i] - vWorldPos;
          float d = length(toL);
          if (d >= rad) continue;
          vec3 L = toL / max(d, 0.001);
          vec3 Hl = normalize(L + V);
          float sp = pow(max(dot(Nwave, Hl), 0.0), 18.0);
          float att = pow(1.0 - d / rad, 1.75);
          float rippleBar = 0.45 + 0.55 * step(0.15, sin(p.y * 5.8 + p.x * 1.4 - uTime * 3.2 + float(i)));
          float bandSp = (step(0.14, sp) * 0.78 + sp * 0.55) * rippleBar;
          fireGlint += uPointColor[i] * inten * att * (0.09 + bandSp * 0.52);
        }
        waterCol += fireGlint;

        // === VORONOI CRYSTALLINE SHORE ICE SHELF & PROGRESSIVE FREEZE ===
        float coastNoise = valueNoiseWater(p * 0.34) * 0.58 + valueNoiseWater(p * 1.05) * 0.28 - 0.34;
        float freezeReach = 0.24 + uSnowCover * 0.44 + uFreezeBoost * 0.95;
        float iceField = vShore * 1.05 + coastNoise * 0.72 - (1.02 - freezeReach);
        float iceMask = smoothstep(-0.02, 0.09, iceField);

        // Delicate crisp white-cyan slush / ice-rim border right where liquid meets fractured ice!
        float foamEdge = (smoothstep(-0.14, -0.01, iceField) * (1.0 - smoothstep(0.0, 0.09, iceField)))
          + smoothstep(0.84, 0.97, vShore) * (0.55 + 0.45 * sin(p.x * 3.2 + uTime * 1.9));
        waterCol = mix(waterCol, vec3(0.60, 0.80, 0.90), clamp(foamEdge * 0.66, 0.0, 0.72));

        if (iceMask > 0.01) {
          // 2-Layer Parallax Voronoi Ice: jagged translucent crystal plates + deeper shifted crystal fractures!
          vec2 vIce = voronoiIce(p * 0.72);
          vec2 vIceDeep = voronoiIce(p * 0.72 - V.xz * 0.34 + vec2(0.18, -0.14));

          float crack = 1.0 - smoothstep(0.02, 0.145, vIce.y);
          float crackBevel = smoothstep(0.07, 0.18, vIce.y) * (1.0 - smoothstep(0.18, 0.30, vIce.y));
          float deepCrack = 1.0 - smoothstep(0.03, 0.20, vIceDeep.y);
          float plateTone = hash21Shared(floor(p * 0.72) + floor(vIce.x * 2.0));

          // Rich translucent glacial sapphire-cyan ice body (Linear HDR calibrated!)
          vec3 iceBody = mix(vec3(0.18, 0.44, 0.60), vec3(0.38, 0.64, 0.78), 0.35 + plateTone * 0.48);
          // Subsurface parallax depth shadow
          iceBody = mix(iceBody, vec3(0.04, 0.16, 0.26), deepCrack * 0.60);
          // Subtle polished glacial specular reflection
          iceBody = mix(iceBody, coolRefl * 0.85 + vec3(0.12, 0.24, 0.32), 0.22 * fresnel);
          // Bold dark-cyan crystalline ice fractures + bright frost bevel highlights!
          iceBody = mix(iceBody, vec3(0.03, 0.12, 0.22), crack * 0.84);
          iceBody += vec3(0.38, 0.52, 0.62) * crackBevel * (0.48 + 0.52 * sunShadow);
          // Gentle snow dusting ONLY right against the outer earth bank (keeps ice fractures visible!)
          float snowCrust = smoothstep(0.72, 0.96, vShore + coastNoise * 0.20) * (0.28 + uSnowCover * 0.42);
          iceBody = mix(iceBody, vec3(0.76, 0.84, 0.92), clamp(snowCrust * 0.68, 0.0, 0.70));
          iceBody *= mix(0.64, 1.06, sunShadow) * (0.74 + 0.34 * uSunIntensity);
          iceBody += fireGlint * 0.58;

          waterCol = mix(waterCol, iceBody, iceMask * 0.94);
        }

        vec3 color = applyAtmosphericFog(waterCol, vWorldPos, vViewDist);
        vec3 vn = normalize(mat3(viewMatrix) * vec3(0.0, 1.0, 0.0));
        fragColor = vec4(color, 1.0);
        fragNormal = vec4(vn * 0.5 + 0.5, 0.0);
      }
    `,
  })
}

/**
 * Faceted 3D Translucent Glacial Ice Material (for floating ice floes & jagged shore ice slabs!)
 * Features crystalline cyan subsurface depth, Voronoi micro-fractures, crisp snow-dusted top bevel,
 * and warm hearth/lantern catchlights.
 */
export function createIceMaterial(globalUniforms) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    uniforms: { ...globalUniforms },
    vertexShader: /* glsl */ `
      uniform mat4 uShadowMatrix;
      out vec3 vWorldPos;
      out vec3 vWorldNormal;
      out vec3 vViewNormal;
      out vec4 vShadowCoord;
      out float vViewDist;

      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vec4 mvPos = viewMatrix * worldPos;
        vViewNormal = normalize(mat3(viewMatrix) * vWorldNormal);
        vViewDist = -mvPos.z;
        vShadowCoord = uShadowMatrix * worldPos;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      layout(location = 0) out vec4 fragColor;
      layout(location = 1) out vec4 fragNormal;

      ${SHARED_LIGHTING_GLSL}

      in vec3 vWorldPos;
      in vec3 vWorldNormal;
      in vec3 vViewNormal;
      in vec4 vShadowCoord;
      in float vViewDist;

      void main() {
        if (uPassMode == 1 && vWorldPos.y < uClipY) discard;
        if (uPassMode == 2) {
          fragColor = vec4(1.0);
          fragNormal = vec4(0.0);
          return;
        }

        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec2 p = uWowStyle > 0.5 ? vWorldPos.xz : (floor(vWorldPos.xz * 8.0) / 8.0);

        // Crisp crystalline facets: glacier cyan-blue vertical edge vs frosted bright snow-ice top!
        float isTop = smoothstep(0.55, 0.86, N.y);
        float grain = hash21Shared(floor(p * 3.5));
        float microCrack = smoothstep(0.86, 0.96, abs(sin(p.x * 4.5 + p.y * 3.2) * cos(p.y * 5.1 - p.x * 2.4)));

        vec3 sideIce = vec3(0.12, 0.46, 0.68);
        vec3 topIce = mix(vec3(0.42, 0.68, 0.82), vec3(0.78, 0.88, 0.95), 0.32 + uSnowCover * 0.45 + grain * 0.16);
        vec3 albedo = mix(sideIce, topIce, isTop);
        albedo = mix(albedo, vec3(0.07, 0.26, 0.40), microCrack * 0.65);

        vec3 lit = computePixelLighting(albedo, N, vWorldPos, vShadowCoord, 1.0, 0.36);
        // Crystalline icy Fresnel rim shine
        float fres = pow(1.0 - max(dot(N, V), 0.0), 2.3);
        lit += vec3(0.32, 0.54, 0.68) * fres * 0.65;
        lit = applyAtmosphericFog(lit, vWorldPos, vViewDist);

        fragColor = vec4(lit, 1.0);
        fragNormal = vec4(normalize(vViewNormal) * 0.5 + 0.5, 0.65);
      }
    `,
  })
}

export function createFlameMaterial(globalUniforms) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    side: THREE.DoubleSide,
    uniforms: { ...globalUniforms },
    vertexShader: /* glsl */ `
      uniform float uTime;
      out vec2 vUv;
      out vec3 vWorldPos;
      out vec3 vViewNormal;

      void main() {
        vUv = uv;
        vec3 p = position;
        float h = clamp(uv.y, 0.0, 1.0);
        float t = uTime * 7.5;
        p.x = p.x * (1.0 + sin(uTime * 11.0 + p.y * 3.0) * 0.08 * h) + sin(t + p.y * 4.5) * 0.14 * h;
        p.z = p.z * (1.0 + sin(uTime * 11.0 + p.y * 3.0) * 0.08 * h) + cos(t * 1.15 + p.y * 4.0) * 0.12 * h;
        p.y *= 1.0 + sin(uTime * 8.5) * 0.07;

        vec4 worldPos = modelMatrix * vec4(p, 1.0);
        vWorldPos = worldPos.xyz;
        vViewNormal = normalize(mat3(viewMatrix) * mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      layout(location = 0) out vec4 fragColor;
      layout(location = 1) out vec4 fragNormal;

      uniform float uTime;
      uniform float uWowStyle;
      uniform int uPassMode;
      uniform float uClipY;

      in vec2 vUv;
      in vec3 vWorldPos;
      in vec3 vViewNormal;

      float hash21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        if (uPassMode == 2) discard;
        if (uPassMode == 1 && vWorldPos.y < uClipY) discard;

        vec2 qUv = uWowStyle > 0.5 ? vUv : floor(vec2(vUv.x * 16.0, vUv.y * 20.0)) / vec2(16.0, 20.0);
        float n = noise(vec2(qUv.x * 5.0, qUv.y * 4.5 - uTime * 5.2));
        float shape = (1.0 - vUv.y) * 1.15 + n * 0.55 - 0.25;
        if (shape < 0.24) discard;

        vec3 col;
        if (uWowStyle > 0.5) {
          col = mix(vec3(0.88, 0.20, 0.08), vec3(1.55, 0.78, 0.16), smoothstep(0.24, 0.74, shape));
          col = mix(col, vec3(1.95, 1.65, 0.62), smoothstep(0.72, 1.02, shape));
        } else if (shape > 0.95) col = vec3(1.85, 1.48, 0.42);
        else if (shape > 0.72) col = vec3(1.55, 0.74, 0.16);
        else if (shape > 0.46) col = vec3(1.22, 0.32, 0.11);
        else col = vec3(0.76, 0.14, 0.09);

        fragColor = vec4(col, 1.0);
        fragNormal = vec4(normalize(vViewNormal) * 0.5 + 0.5, 0.0);
      }
    `,
  })
}

export function createEmissiveParticleMaterial(globalUniforms, options = {}) {
  const { color = '#ffffff', intensity = 1.5, side = THREE.DoubleSide, transparent = true } = options
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    side,
    transparent,
    depthWrite: false,
    vertexColors: true,
    uniforms: {
      ...globalUniforms,
      uColor: { value: new THREE.Color(color) },
      uIntensity: { value: intensity },
    },
    vertexShader: /* glsl */ `
      out vec3 vColor;
      out vec3 vWorldPos;
      void main() {
        vColor = vec3(1.0);
        #ifdef USE_COLOR
          vColor *= color;
        #endif
        #ifdef USE_INSTANCING_COLOR
          vColor *= instanceColor;
        #endif
        mat4 mMatrix = modelMatrix;
        #ifdef USE_INSTANCING
          mMatrix = modelMatrix * instanceMatrix;
        #endif
        vec4 wp = mMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      layout(location = 0) out vec4 fragColor;
      layout(location = 1) out vec4 fragNormal;
      uniform int uPassMode;
      uniform float uClipY;
      uniform vec3 uColor;
      uniform float uIntensity;
      in vec3 vColor;
      in vec3 vWorldPos;
      void main() {
        if (uPassMode == 2) discard;
        if (uPassMode == 1 && vWorldPos.y < uClipY) discard;
        fragColor = vec4(uColor * vColor * uIntensity, 0.92);
        fragNormal = vec4(0.5, 0.5, 1.0, 0.0);
      }
    `,
  })
}
