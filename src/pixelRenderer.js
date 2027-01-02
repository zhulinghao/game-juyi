import * as THREE from 'three'
import { WORLD } from './config.js'
import { isWowArt } from './artStyle.js'

export class PixelRenderer {
  constructor(canvas, globalUniforms) {
    this.canvas = canvas
    this.globalUniforms = globalUniforms
    this.wowMode = isWowArt()
    this.pixelHeight = 270
    this.pixelSnapEnabled = !this.wowMode
    this.edgesEnabled = !this.wowMode
    this.bloomEnabled = true

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: this.wowMode,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.wowMode ? 1.75 : 2))
    this.renderer.autoClear = false

    const dummyData = new Uint8Array([255, 255, 255, 255])
    this.dummyTex = new THREE.DataTexture(dummyData, 1, 1, THREE.RGBAFormat)
    this.dummyTex.needsUpdate = true

    if (this.wowMode) {
      const initAsp = (window.innerWidth || 1280) / Math.max(1, window.innerHeight || 720)
      this.camera = new THREE.PerspectiveCamera(initAsp < 0.85 ? 48 : 38, initAsp, 0.5, 260)
      this.reflectCamera = new THREE.PerspectiveCamera(initAsp < 0.85 ? 48 : 38, initAsp, 0.5, 260)
    } else {
      this.camera = new THREE.OrthographicCamera(-10, 10, 6, -6, 0.5, 185)
      this.reflectCamera = new THREE.OrthographicCamera(-10, 10, 6, -6, 0.5, 185)
    }
    this.shadowCamera = new THREE.OrthographicCamera(-34, 34, 34, -34, 1, 120)

    this.lowW = 480
    this.lowH = 270
    this.padW = 482
    this.padH = 272
    this.subPixelOffset = new THREE.Vector2(0, 0)

    this._initShadowTarget()
    this._initPostScene()
    this._initRenderTargets(window.innerWidth || 1280, window.innerHeight || 720)
  }

  _initShadowTarget() {
    const size = 2048
    const depthTex = new THREE.DepthTexture(size, size)
    depthTex.format = THREE.DepthFormat
    depthTex.type = THREE.UnsignedIntType
    depthTex.minFilter = THREE.NearestFilter
    depthTex.magFilter = THREE.NearestFilter
    this.shadowRT = new THREE.WebGLRenderTarget(size, size, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthTexture: depthTex,
      stencilBuffer: false,
    })
  }

  _initRenderTargets(viewW, viewH) {
    const aspect = Math.max(0.35, viewW / Math.max(1, viewH))
    if (this.wowMode) {
      // High-resolution smooth antialiased Warcraft 3D render targets (ZERO pixelation!)
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      const maxDim = 1600
      let rw = Math.round(viewW * dpr)
      let rh = Math.round(viewH * dpr)
      const biggest = Math.max(rw, rh)
      if (biggest > maxDim) {
        const s = maxDim / biggest
        rw = Math.round(rw * s)
        rh = Math.round(rh * s)
      }
      this.lowW = Math.max(320, rw)
      this.lowH = Math.max(200, rh)
      this.padW = this.lowW
      this.padH = this.lowH
    } else if (aspect < 1.0) {
      // Portrait screens: keep crisp HD-2D density with true aspect ratio (zero horizontal stretch!)
      this.lowW = Math.max(200, Math.round(this.pixelHeight * 0.82))
      this.lowH = Math.max(this.pixelHeight, Math.round(this.lowW / aspect))
      this.padW = this.lowW + 2
      this.padH = this.lowH + 2
    } else {
      this.lowH = this.pixelHeight
      this.lowW = Math.max(200, Math.round(this.lowH * aspect))
      this.padW = this.lowW + 2
      this.padH = this.lowH + 2
    }

    if (this.gBufferRT) this.gBufferRT.dispose()
    if (this.reflectionRT) this.reflectionRT.dispose()
    if (this.edgeRT) this.edgeRT.dispose()
    if (this.bloomA) this.bloomA.dispose()
    if (this.bloomB) this.bloomB.dispose()

    const filterMode = this.wowMode ? THREE.LinearFilter : THREE.NearestFilter

    const depthTex = new THREE.DepthTexture(this.padW, this.padH)
    depthTex.format = THREE.DepthFormat
    depthTex.type = THREE.UnsignedIntType
    depthTex.minFilter = THREE.NearestFilter
    depthTex.magFilter = THREE.NearestFilter

    this.gBufferRT = new THREE.WebGLRenderTarget(this.padW, this.padH, {
      count: 2,
      type: THREE.HalfFloatType,
      minFilter: filterMode,
      magFilter: filterMode,
      depthTexture: depthTex,
      stencilBuffer: false,
    })

    this.reflectionRT = new THREE.WebGLRenderTarget(
      this.wowMode ? Math.max(256, Math.floor(this.padW * 0.5)) : this.padW,
      this.wowMode ? Math.max(256, Math.floor(this.padH * 0.5)) : this.padH,
      {
        type: THREE.HalfFloatType,
        minFilter: filterMode,
        magFilter: filterMode,
        stencilBuffer: false,
      },
    )

    this.edgeRT = new THREE.WebGLRenderTarget(this.padW, this.padH, {
      type: THREE.HalfFloatType,
      minFilter: filterMode,
      magFilter: filterMode,
      depthBuffer: false,
      stencilBuffer: false,
    })

    const bw = Math.max(64, Math.floor(this.lowW / (this.wowMode ? 4 : 2)))
    const bh = Math.max(64, Math.floor(this.lowH / (this.wowMode ? 4 : 2)))
    this.bloomA = new THREE.WebGLRenderTarget(bw, bh, {
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
      stencilBuffer: false,
    })
    this.bloomB = new THREE.WebGLRenderTarget(bw, bh, {
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
      stencilBuffer: false,
    })

    this.globalUniforms.uResolution.value.set(this.padW, this.padH)
    this.edgeMat.uniforms.uTexelSize.value.set(1 / this.padW, 1 / this.padH)
    this.bloomExtractMat.uniforms.uTexelSize.value.set(1 / bw, 1 / bh)
    this.blurMat.uniforms.uTexelSize.value.set(1 / bw, 1 / bh)
    this.upscaleMat.uniforms.uPadSize.value.set(this.padW, this.padH)
    this.upscaleMat.uniforms.uLowSize.value.set(this.lowW, this.lowH)
  }

  _initPostScene() {
    this.postScene = new THREE.Scene()
    this.postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
    this.postQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null)
    this.postScene.add(this.postQuad)

    const quadVert = /* glsl */ `
      out vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `

    this.edgeMat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uColorTex: { value: null },
        uNormalTex: { value: null },
        uDepthTex: { value: null },
        uTexelSize: { value: new THREE.Vector2(1 / 482, 1 / 272) },
        uNear: { value: 0.5 },
        uFar: { value: 185.0 },
        uOutlineTint: { value: new THREE.Color('#0c1020') },
        uDepthEdgeStrength: { value: 0.6 },
        uNormalHighlight: { value: 0.3 },
        uNormalCrease: { value: 0.22 },
        uEdgesEnabled: { value: 1.0 },
        uShaftStrength: { value: 0.0 },
        uShaftColor: { value: new THREE.Color('#e6d4b2') },
        uTime: { value: 0.0 },
      },
      vertexShader: quadVert,
      fragmentShader: /* glsl */ `
        precision highp float;
        layout(location = 0) out vec4 fragColor;

        uniform sampler2D uColorTex;
        uniform sampler2D uNormalTex;
        uniform sampler2D uDepthTex;
        uniform vec2 uTexelSize;
        uniform float uNear;
        uniform float uFar;
        uniform vec3 uOutlineTint;
        uniform float uDepthEdgeStrength;
        uniform float uNormalHighlight;
        uniform float uNormalCrease;
        uniform float uEdgesEnabled;
        uniform float uShaftStrength;
        uniform vec3 uShaftColor;
        uniform float uTime;

        in vec2 vUv;

        float linearOrthoDepth(vec2 uv) {
          return mix(uNear, uFar, texture(uDepthTex, uv).r);
        }

        vec4 sampleNorm(vec2 uv) {
          vec4 raw = texture(uNormalTex, uv);
          return vec4(raw.xyz * 2.0 - 1.0, raw.w);
        }

        void main() {
          vec3 baseCol = texture(uColorTex, vUv).rgb;
          float dC = linearOrthoDepth(vUv);
          vec4 nC = sampleNorm(vUv);
          float profile = nC.w;

          if (uEdgesEnabled > 0.5 && profile > 0.05 && dC < uFar - 2.0) {
            vec2 dx = vec2(uTexelSize.x, 0.0);
            vec2 dy = vec2(0.0, uTexelSize.y);

            float dL = linearOrthoDepth(vUv - dx);
            float dR = linearOrthoDepth(vUv + dx);
            float dU = linearOrthoDepth(vUv + dy);
            float dD = linearOrthoDepth(vUv - dy);

            float maxFar = max(max(dL - dC, dR - dC), max(dU - dC, dD - dC));
            float depthThreshold = mix(0.85, 0.42, profile);
            float depthEdge = smoothstep(depthThreshold, depthThreshold + 0.55, maxFar);
            float distFade = 1.0 - smoothstep(34.0, 82.0, dC);
            depthEdge *= distFade * smoothstep(0.05, 0.35, profile);

            float normalEdgeWeight = smoothstep(0.55, 0.95, profile) * distFade;
            float convex = 0.0;
            float concave = 0.0;

            if (normalEdgeWeight > 0.01) {
              vec3 bias = normalize(vec3(-0.55, 0.92, 0.45));
              vec3 n0 = normalize(nC.xyz);
              vec4 nL = sampleNorm(vUv - dx);
              vec4 nR = sampleNorm(vUv + dx);
              vec4 nU = sampleNorm(vUv + dy);
              vec4 nD = sampleNorm(vUv - dy);

              float gL = step(abs(dL - dC), 0.75);
              float gR = step(abs(dR - dC), 0.75);
              float gU = step(abs(dU - dC), 0.75);
              float gD = step(abs(dD - dC), 0.75);

              vec3 diffs[4];
              float guards[4];
              diffs[0] = n0 - normalize(nL.xyz); guards[0] = gL;
              diffs[1] = n0 - normalize(nR.xyz); guards[1] = gR;
              diffs[2] = n0 - normalize(nU.xyz); guards[2] = gU;
              diffs[3] = n0 - normalize(nD.xyz); guards[3] = gD;

              for (int i = 0; i < 4; i++) {
                float mag = length(diffs[i]) * guards[i];
                if (mag > 0.36) {
                  float sgn = dot(diffs[i], bias);
                  if (sgn > 0.06) convex = max(convex, smoothstep(0.36, 0.72, mag));
                  else if (sgn < -0.14) concave = max(concave, smoothstep(0.42, 0.85, mag));
                }
              }
            }

            baseCol *= (1.0 + convex * uNormalHighlight * normalEdgeWeight);
            baseCol = mix(baseCol, baseCol * uOutlineTint * 1.45, concave * uNormalCrease * normalEdgeWeight);
            baseCol = mix(baseCol, mix(baseCol * 0.35, uOutlineTint, 0.65), depthEdge * uDepthEdgeStrength);
          }

          if (uShaftStrength > 0.001) {
            float diag = vUv.x * 0.72 + vUv.y * 0.56;
            float beam1 = pow(max(0.0, sin(diag * 11.0 + uTime * 0.14) * 0.5 + 0.5), 3.0);
            float beam2 = pow(max(0.0, sin(diag * 19.0 - 1.3 + uTime * 0.08) * 0.5 + 0.5), 4.0);
            float topMask = smoothstep(0.1, 0.95, vUv.y) * (1.0 - smoothstep(0.82, 1.0, vUv.x));
            baseCol += uShaftColor * (beam1 * 0.65 + beam2 * 0.35) * topMask * uShaftStrength;
          }

          fragColor = vec4(baseCol, 1.0);
        }
      `,
    })

    this.bloomExtractMat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uTex: { value: null },
        uTexelSize: { value: new THREE.Vector2(1 / 240, 1 / 135) },
        uThreshold: { value: 0.95 },
      },
      vertexShader: quadVert,
      fragmentShader: /* glsl */ `
        precision highp float;
        layout(location = 0) out vec4 fragColor;
        uniform sampler2D uTex;
        uniform float uThreshold;
        in vec2 vUv;
        void main() {
          vec3 c = texture(uTex, vUv).rgb;
          float lum = max(c.r, max(c.g, c.b));
          fragColor = vec4(c * smoothstep(uThreshold, uThreshold + 0.55, lum), 1.0);
        }
      `,
    })

    this.blurMat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uTex: { value: null },
        uTexelSize: { value: new THREE.Vector2(1 / 240, 1 / 135) },
        uDir: { value: new THREE.Vector2(1, 0) },
      },
      vertexShader: quadVert,
      fragmentShader: /* glsl */ `
        precision highp float;
        layout(location = 0) out vec4 fragColor;
        uniform sampler2D uTex;
        uniform vec2 uTexelSize;
        uniform vec2 uDir;
        in vec2 vUv;
        void main() {
          vec2 stepUv = uDir * uTexelSize * 1.45;
          vec3 sum = texture(uTex, vUv).rgb * 0.227027;
          sum += texture(uTex, vUv + stepUv * 1.0).rgb * 0.1945946;
          sum += texture(uTex, vUv - stepUv * 1.0).rgb * 0.1945946;
          sum += texture(uTex, vUv + stepUv * 2.0).rgb * 0.1216216;
          sum += texture(uTex, vUv - stepUv * 2.0).rgb * 0.1216216;
          sum += texture(uTex, vUv + stepUv * 3.0).rgb * 0.054054;
          sum += texture(uTex, vUv - stepUv * 3.0).rgb * 0.054054;
          sum += texture(uTex, vUv + stepUv * 4.0).rgb * 0.016216;
          sum += texture(uTex, vUv - stepUv * 4.0).rgb * 0.016216;
          fragColor = vec4(sum, 1.0);
        }
      `,
    })

    this.upscaleMat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uPixelTex: { value: null },
        uBloomTex: { value: null },
        uSubPixelOffset: { value: new THREE.Vector2(0, 0) },
        uPadSize: { value: new THREE.Vector2(482, 272) },
        uLowSize: { value: new THREE.Vector2(480, 270) },
        uBloomStrength: { value: 0.35 },
        uWowMode: { value: this.wowMode ? 1.0 : 0.0 },
        uDangerPulse: { value: 0.0 },
        uColdPulse: { value: 0.0 },
        uInkDesat: { value: 0.0 },
        uSkillDarken: { value: 0.0 },
        uSkillTint: { value: new THREE.Color('#ffffff') },
        uSkillCenter: { value: new THREE.Vector2(0.5, 0.5) },
      },
      vertexShader: quadVert,
      fragmentShader: /* glsl */ `
        precision highp float;
        layout(location = 0) out vec4 fragColor;

        uniform sampler2D uPixelTex;
        uniform sampler2D uBloomTex;
        uniform vec2 uSubPixelOffset;
        uniform vec2 uPadSize;
        uniform vec2 uLowSize;
        uniform float uBloomStrength;
        uniform float uWowMode;
        uniform float uDangerPulse;
        uniform float uColdPulse;
        uniform float uInkDesat;
        uniform float uSkillDarken;
        uniform vec3 uSkillTint;
        uniform vec2 uSkillCenter;

        in vec2 vUv;

        vec3 acesLite(vec3 x) {
          const float a = 2.51;
          const float b = 0.03;
          const float c = 2.43;
          const float d = 0.59;
          const float e = 0.14;
          return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
        }

        void main() {
          vec2 padCoord = uWowMode > 0.5 ? vUv : (vUv * uLowSize + vec2(1.0) + uSubPixelOffset) / uPadSize;
          vec3 col = texture(uPixelTex, padCoord).rgb;
          vec3 bloom = texture(uBloomTex, padCoord).rgb;
          col += bloom * uBloomStrength * (uWowMode > 0.5 ? 1.08 : 1.0);

          vec2 centered = vUv * 2.0 - 1.0;
          float edgeDist = dot(centered * vec2(0.45, 0.52), centered * vec2(0.45, 0.52));
          col *= (1.0 - edgeDist * (uWowMode > 0.5 ? 0.24 : 0.34));

          if (uWowMode > 0.5) {
            // Blizzard Azeroth / Kun-Lai stylized vibrancy + soft ACES highlight roll-off so white cloaks & snow keep rich sculpted folds!
            col = mix(col, acesLite(col * 1.12), 0.54);
            float lumW = dot(col, vec3(0.299, 0.587, 0.114));
            col = mix(vec3(lumW), col, 1.14);
            col *= vec3(1.03, 1.01, 0.99);
          }

          // Cold frostbite edge mist when Body Warmth is low!
          if (uColdPulse > 0.01) {
            col = mix(col, vec3(0.48, 0.66, 0.82), clamp(edgeDist * uColdPulse * 0.72, 0.0, 0.42));
          }
          // Crimson blood edge pulse when bleeding or critically injured
          if (uDangerPulse > 0.01) {
            col = mix(col, vec3(0.54, 0.05, 0.05), clamp(edgeDist * uDangerPulse * 0.75, 0.0, 0.46));
          }

          // Layer 04: Skill Environment Coupling (cool exterior grade & Wu Song stark ink-wash monochrome!)
          if (uSkillDarken > 0.005) {
            float dFocus = length((vUv - uSkillCenter) * vec2(1.45, 1.0));
            float outerMask = smoothstep(0.18, 0.82, dFocus);
            vec3 graded = col * mix(vec3(1.0), uSkillTint, 0.72) * (1.0 - outerMask * 0.54);
            col = mix(col, graded, clamp(uSkillDarken, 0.0, 1.0));
          }
          if (uInkDesat > 0.005) {
            float luma = dot(col, vec3(0.299, 0.587, 0.114));
            // Crisp Xuan-paper ink-wash curve: deep velvety charcoal blacks & luminous parchment snow!
            float inkVal = smoothstep(0.03, 0.68, pow(max(0.0, luma), 1.18));
            vec3 inkCol = mix(vec3(0.038, 0.036, 0.042), vec3(0.95, 0.93, 0.88), inkVal);
            // Preserve vivid vermilion cinnabar accents inside monochrome ink wash!
            float redPop = smoothstep(0.14, 0.38, col.r - max(col.g, col.b));
            vec3 finalInk = mix(inkCol, col * vec3(1.25, 0.82, 0.78), redPop * 0.82);
            col = mix(col, finalInk, clamp(uInkDesat, 0.0, 1.0));
          }

          col = acesLite(col * 1.06);
          col = pow(col, vec3(1.0 / 2.2));
          fragColor = vec4(col, 1.0);
        }
      `,
    })
  }

  resize(width, height) {
    const w = Math.max(320, Math.floor(width))
    const h = Math.max(200, Math.floor(height))
    this.renderer.setSize(w, h, false)
    this._initRenderTargets(w, h)
  }

  updateCamera(targetPos, yaw, pitch, zoomHeight, shakeOffset) {
    const aspect = this.padW / Math.max(1, this.padH)
    const portraitBoost = aspect < 1.0 ? Math.min(1.72, 1.0 + (1.0 - aspect) * 1.25) : 1.0

    if (this.wowMode) {
      // True 3D World of Warcraft Perspective Camera (matched 1:1 to Classic gameplay framing + dramatic 3D depth!)
      const fov = aspect < 0.78 ? 50 : aspect < 1.1 ? 43 : 38
      this.camera.fov = fov
      this.camera.aspect = aspect
      this.camera.near = 0.5
      this.camera.far = 260.0
      this.camera.updateProjectionMatrix()

      const halfSpan = (zoomHeight * portraitBoost) * 0.5
      const dist = halfSpan / Math.tan(THREE.MathUtils.degToRad(fov * 0.5))
      const wowPitch = Math.max(0.36, pitch - 0.10) // Slightly lower heroic WoW 3D angle to showcase roofs, pines & hero silhouettes!
      const cosP = Math.cos(wowPitch)
      const camOffset = new THREE.Vector3(
        Math.sin(yaw) * cosP * dist,
        Math.sin(wowPitch) * dist,
        Math.cos(yaw) * cosP * dist,
      )
      const desiredTarget = targetPos.clone().add(shakeOffset)
      desiredTarget.y += 0.35
      const desiredPos = desiredTarget.clone().add(camOffset)

      this.camera.position.copy(desiredPos)
      this.camera.lookAt(desiredTarget)
      this.camera.updateMatrixWorld(true)
      this.globalUniforms.uCamForward.value.copy(camOffset).negate().normalize()
      this.subPixelOffset.set(0, 0)

      const wy = WORLD.waterY
      this.reflectCamera.fov = fov
      this.reflectCamera.aspect = aspect
      this.reflectCamera.near = 0.5
      this.reflectCamera.far = 260.0
      this.reflectCamera.updateProjectionMatrix()
      this.reflectCamera.position.set(desiredPos.x, 2 * wy - desiredPos.y, desiredPos.z)
      this.reflectCamera.up.set(0, 1, 0)
      this.reflectCamera.lookAt(desiredTarget.x, 2 * wy - desiredTarget.y, desiredTarget.z)
      this.reflectCamera.updateMatrixWorld(true)
      return
    }

    const frustumH = zoomHeight * portraitBoost * (this.padH / this.lowH)
    const frustumW = frustumH * aspect

    this.camera.left = -frustumW * 0.5
    this.camera.right = frustumW * 0.5
    this.camera.top = frustumH * 0.5
    this.camera.bottom = -frustumH * 0.5
    this.camera.near = 0.5
    this.camera.far = 185.0
    this.camera.updateProjectionMatrix()

    const dist = 44.0
    const cosP = Math.cos(pitch)
    const camOffset = new THREE.Vector3(
      Math.sin(yaw) * cosP * dist,
      Math.sin(pitch) * dist,
      Math.cos(yaw) * cosP * dist,
    )

    const desiredTarget = targetPos.clone().add(shakeOffset)
    const desiredPos = desiredTarget.clone().add(camOffset)

    this.camera.position.copy(desiredPos)
    this.camera.lookAt(desiredTarget)
    this.camera.updateMatrixWorld(true)

    // Store camera forward vector for pixel-dither hero occlusion cutout
    this.globalUniforms.uCamForward.value.copy(camOffset).negate().normalize()

    if (this.pixelSnapEnabled) {
      const right = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 0).normalize()
      const up = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 1).normalize()
      const back = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 2).normalize()

      const unitX = frustumW / this.padW
      const unitY = frustumH / this.padH
      const rx = desiredPos.dot(right)
      const ry = desiredPos.dot(up)
      const rz = desiredPos.dot(back)
      const snappedX = Math.round(rx / unitX) * unitX
      const snappedY = Math.round(ry / unitY) * unitY

      this.subPixelOffset.set((rx - snappedX) / unitX, (ry - snappedY) / unitY)
      this.camera.position
        .copy(right)
        .multiplyScalar(snappedX)
        .addScaledVector(up, snappedY)
        .addScaledVector(back, rz)
      this.camera.updateMatrixWorld(true)
    } else {
      this.subPixelOffset.set(0, 0)
    }

    const wy = WORLD.waterY
    this.reflectCamera.left = this.camera.left
    this.reflectCamera.right = this.camera.right
    this.reflectCamera.top = this.camera.top
    this.reflectCamera.bottom = this.camera.bottom
    this.reflectCamera.near = this.camera.near
    this.reflectCamera.far = this.camera.far
    this.reflectCamera.updateProjectionMatrix()

    const snappedTarget = this.camera.position.clone().sub(camOffset)
    this.reflectCamera.position.set(this.camera.position.x, 2 * wy - this.camera.position.y, this.camera.position.z)
    this.reflectCamera.up.set(0, 1, 0)
    this.reflectCamera.lookAt(snappedTarget.x, 2 * wy - snappedTarget.y, snappedTarget.z)
    this.reflectCamera.updateMatrixWorld(true)
  }

  _updateShadowCamera(centerPos, sunDir) {
    const frustum = 32
    const shadowRes = 2048
    const texelSize = (frustum * 2) / shadowRes

    this.shadowCamera.left = -frustum
    this.shadowCamera.right = frustum
    this.shadowCamera.top = frustum
    this.shadowCamera.bottom = -frustum
    this.shadowCamera.near = 1
    this.shadowCamera.far = 120
    this.shadowCamera.updateProjectionMatrix()

    const lightPos = centerPos.clone().addScaledVector(sunDir, 44)
    this.shadowCamera.position.copy(lightPos)
    this.shadowCamera.lookAt(centerPos)
    this.shadowCamera.updateMatrixWorld(true)

    const right = new THREE.Vector3().setFromMatrixColumn(this.shadowCamera.matrixWorld, 0).normalize()
    const up = new THREE.Vector3().setFromMatrixColumn(this.shadowCamera.matrixWorld, 1).normalize()
    const back = new THREE.Vector3().setFromMatrixColumn(this.shadowCamera.matrixWorld, 2).normalize()
    const sx = Math.round(lightPos.dot(right) / texelSize) * texelSize
    const sy = Math.round(lightPos.dot(up) / texelSize) * texelSize
    const sz = lightPos.dot(back)
    this.shadowCamera.position
      .copy(right)
      .multiplyScalar(sx)
      .addScaledVector(up, sy)
      .addScaledVector(back, sz)
    this.shadowCamera.updateMatrixWorld(true)
    this.shadowCamera.matrixWorldInverse.copy(this.shadowCamera.matrixWorld).invert()

    const biasMat = new THREE.Matrix4().set(
      0.5, 0, 0, 0.5,
      0, 0.5, 0, 0.5,
      0, 0, 0.5, 0.5,
      0, 0, 0, 1,
    )
    this.globalUniforms.uShadowMatrix.value
      .copy(biasMat)
      .multiply(this.shadowCamera.projectionMatrix)
      .multiply(this.shadowCamera.matrixWorldInverse)
  }

  applySkillPostGrade(grade) {
    if (!grade) {
      this.upscaleMat.uniforms.uInkDesat.value = 0.0
      this.upscaleMat.uniforms.uSkillDarken.value = 0.0
      this.upscaleMat.uniforms.uSkillTint.value.set('#ffffff')
      this.upscaleMat.uniforms.uSkillCenter.value.set(0.5, 0.5)
      return
    }
    this.upscaleMat.uniforms.uInkDesat.value = grade.inkDesat || 0.0
    this.upscaleMat.uniforms.uSkillDarken.value = grade.darken || 0.0
    if (grade.tint) this.upscaleMat.uniforms.uSkillTint.value.set(grade.tint)
    else this.upscaleMat.uniforms.uSkillTint.value.set('#ffffff')
    this.upscaleMat.uniforms.uSkillCenter.value.set(grade.cx ?? 0.5, grade.cy ?? 0.5)
  }

  applyMood(mood, dangerPulse = 0, coldPulse = 0) {
    this.bgColor = mood.bg
    this.edgeMat.uniforms.uOutlineTint.value.copy(mood.outlineTint)
    this.edgeMat.uniforms.uDepthEdgeStrength.value = mood.depthEdgeStrength
    this.edgeMat.uniforms.uNormalHighlight.value = mood.normalHighlight
    this.edgeMat.uniforms.uNormalCrease.value = mood.normalCrease
    this.edgeMat.uniforms.uShaftStrength.value = mood.shaftStrength
    this.edgeMat.uniforms.uShaftColor.value.copy(mood.shaftColor)
    this.bloomExtractMat.uniforms.uThreshold.value = mood.bloomThreshold
    this.upscaleMat.uniforms.uBloomStrength.value = this.bloomEnabled ? mood.bloomStrength : 0.0
    this.upscaleMat.uniforms.uDangerPulse.value = dangerPulse
    this.upscaleMat.uniforms.uColdPulse.value = coldPulse
  }

  render(scene, shadowCenter, waterMeshes) {
    const r = this.renderer
    const gu = this.globalUniforms

    this._updateShadowCamera(shadowCenter, gu.uSunDir.value)
    gu.uPassMode.value = 2
    gu.uShadowMap.value = this.dummyTex
    gu.uReflectionTex.value = this.dummyTex
    for (const w of waterMeshes) w.visible = false

    r.setRenderTarget(this.shadowRT)
    r.clearDepth()
    r.render(scene, this.shadowCamera)
    gu.uShadowMap.value = this.shadowRT.depthTexture

    gu.uPassMode.value = 1
    gu.uClipY.value = WORLD.waterY - 0.04
    r.setRenderTarget(this.reflectionRT)
    r.setClearColor(this.bgColor || new THREE.Color('#182030'), 1)
    r.clear(true, true, false)
    r.render(scene, this.reflectCamera)

    for (const w of waterMeshes) w.visible = true
    gu.uPassMode.value = 0
    gu.uClipY.value = -999.0
    gu.uReflectionTex.value = this.reflectionRT.texture

    r.setRenderTarget(this.gBufferRT)
    r.setClearColor(this.bgColor || new THREE.Color('#182030'), 1)
    r.clear(true, true, false)
    r.render(scene, this.camera)

    this.edgeMat.uniforms.uColorTex.value = this.gBufferRT.textures[0]
    this.edgeMat.uniforms.uNormalTex.value = this.gBufferRT.textures[1]
    this.edgeMat.uniforms.uDepthTex.value = this.gBufferRT.depthTexture
    this.edgeMat.uniforms.uNear.value = this.camera.near
    this.edgeMat.uniforms.uFar.value = this.camera.far
    this.edgeMat.uniforms.uEdgesEnabled.value = this.edgesEnabled ? 1.0 : 0.0
    this.edgeMat.uniforms.uTime.value = gu.uTime.value
    this.postQuad.material = this.edgeMat
    r.setRenderTarget(this.edgeRT)
    r.render(this.postScene, this.postCam)

    this.bloomExtractMat.uniforms.uTex.value = this.edgeRT.texture
    this.postQuad.material = this.bloomExtractMat
    r.setRenderTarget(this.bloomA)
    r.render(this.postScene, this.postCam)

    this.blurMat.uniforms.uTex.value = this.bloomA.texture
    this.blurMat.uniforms.uDir.value.set(1, 0)
    this.postQuad.material = this.blurMat
    r.setRenderTarget(this.bloomB)
    r.render(this.postScene, this.postCam)

    this.blurMat.uniforms.uTex.value = this.bloomB.texture
    this.blurMat.uniforms.uDir.value.set(0, 1)
    this.postQuad.material = this.blurMat
    r.setRenderTarget(this.bloomA)
    r.render(this.postScene, this.postCam)

    this.blurMat.uniforms.uTex.value = this.bloomA.texture
    this.blurMat.uniforms.uDir.value.set(1.6, 0)
    this.postQuad.material = this.blurMat
    r.setRenderTarget(this.bloomB)
    r.render(this.postScene, this.postCam)

    this.blurMat.uniforms.uTex.value = this.bloomB.texture
    this.blurMat.uniforms.uDir.value.set(0, 1.6)
    this.postQuad.material = this.blurMat
    r.setRenderTarget(this.bloomA)
    r.render(this.postScene, this.postCam)

    this.upscaleMat.uniforms.uPixelTex.value = this.edgeRT.texture
    this.upscaleMat.uniforms.uBloomTex.value = this.bloomA.texture
    this.upscaleMat.uniforms.uSubPixelOffset.value.copy(this.subPixelOffset)
    this.postQuad.material = this.upscaleMat
    r.setRenderTarget(null)
    r.render(this.postScene, this.postCam)
  }
}
