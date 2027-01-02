import * as THREE from 'three'
import { mulberry32 } from './config.js'
import { isWowArt } from './artStyle.js'
import { createEmissiveParticleMaterial } from './pixelMaterial.js'

/**
 * 《风雪山神庙》粒子系统：
 * - 环绕主角的 3D 像素斜飞雪片（随寒冬阶段由零星微雪 -> 暮雪 -> 凛冽暴雪）
 * - 多处炭火盆/孤火的暖橙飞升火星
 * - 点燃撤离狼烟时的苍白烟柱与火星（彻底告别荧光绿粒子！）
 * - 刀剑火花、雪泥足尘、血滴与斩击拖尾
 */
export class EffectsSystem {
  constructor(scene, globalUniforms) {
    this.scene = scene
    this.globalUniforms = globalUniforms
    this.snowCount = 220
    this.emberCount = 72
    this.maxParticles = 540
    this.particles = []
    this.rng = mulberry32(7108)
    this.hearthPositions = []
    this.signalSmokePos = null

    const cubeGeo = isWowArt()
      ? new THREE.IcosahedronGeometry(0.062, 0)
      : new THREE.BoxGeometry(0.11, 0.11, 0.11)
    this.particleMat = createEmissiveParticleMaterial(globalUniforms, {
      color: '#ffffff',
      intensity: 1.25,
      transparent: false,
    })
    this.particleMat.depthWrite = true
    this.instMesh = new THREE.InstancedMesh(cubeGeo, this.particleMat, this.maxParticles)
    this.instMesh.frustumCulled = false
    this.dummy = new THREE.Object3D()
    this.tmpColor = new THREE.Color()

    for (let i = 0; i < this.maxParticles; i++) {
      this.particles.push({
        alive: false, kind: 'burst',
        x: 0, y: -100, z: 0, vx: 0, vy: 0, vz: 0,
        life: 0, maxLife: 1, size: 1, gravity: 0,
        color: new THREE.Color('#ffffff'), phase: this.rng() * Math.PI * 2,
        hearthIdx: i,
      })
      this.dummy.position.set(0, -100, 0)
      this.dummy.scale.set(0, 0, 0)
      this.dummy.updateMatrix()
      this.instMesh.setMatrixAt(i, this.dummy.matrix)
      this.instMesh.setColorAt(i, this.tmpColor)
    }
    this.instMesh.instanceMatrix.needsUpdate = true
    if (this.instMesh.instanceColor) this.instMesh.instanceColor.needsUpdate = true
    scene.add(this.instMesh)

    // Initialize snow pool [0 .. snowCount-1]
    for (let i = 0; i < this.snowCount; i++) {
      const p = this.particles[i]
      p.alive = true
      p.kind = 'snow'
      p.x = (this.rng() - 0.5) * 34
      p.y = this.rng() * 14
      p.z = (this.rng() - 0.5) * 34
      p.size = 0.52 + this.rng() * 0.58
      p.color.set(this.rng() > 0.35 ? '#dce6f2' : '#bccad9')
    }

    // Initialize warm hearth ember pool [snowCount .. snowCount + emberCount - 1]
    for (let i = this.snowCount; i < this.snowCount + this.emberCount; i++) {
      const p = this.particles[i]
      p.alive = true
      p.kind = 'ember'
      p.hearthIdx = i - this.snowCount
      p.life = this.rng() * 2.4
      p.maxLife = 1.6 + this.rng() * 1.4
      p.color.set(this.rng() > 0.4 ? '#ff8b2b' : '#ffe072')
    }

    // Dynamic 3D HDR Weapon Slash Trail Ribbon
    this.trailSegments = 16
    this.trailHistory = []
    const vCount = this.trailSegments * 2
    const tPos = new Float32Array(vCount * 3)
    const tCol = new Float32Array(vCount * 3)
    const tIdx = []
    for (let i = 0; i < this.trailSegments - 1; i++) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3
      tIdx.push(a, b, c, b, d, c)
    }
    this.trailGeo = new THREE.BufferGeometry()
    this.trailGeo.setAttribute('position', new THREE.BufferAttribute(tPos, 3))
    this.trailGeo.setAttribute('color', new THREE.BufferAttribute(tCol, 3))
    this.trailGeo.setIndex(tIdx)
    this.trailMat = createEmissiveParticleMaterial(globalUniforms, { color: '#ffffff', intensity: 1.85, side: THREE.DoubleSide, transparent: true })
    this.trailMesh = new THREE.Mesh(this.trailGeo, this.trailMat)
    this.trailMesh.frustumCulled = false
    this.trailMesh.visible = false
    scene.add(this.trailMesh)

    this.flashPos = new THREE.Vector3(0, -100, 0)
    this.flashColor = new THREE.Color('#ffd37a')
    this.flashIntensity = 0
    this._smokeAccum = 0
  }

  setHearths(hearths) {
    this.hearthPositions = hearths || []
    for (let i = this.snowCount; i < this.snowCount + this.emberCount; i++) {
      this._respawnEmber(this.particles[i], true)
    }
  }

  setSignalSmoke(posOrNull) {
    this.signalSmokePos = posOrNull ? posOrNull.clone() : null
  }

  _respawnEmber(p, initial = false) {
    if (!this.hearthPositions.length) { p.y = -100; return }
    const h = this.hearthPositions[p.hearthIdx % this.hearthPositions.length]
    const a = this.rng() * Math.PI * 2
    const r = this.rng() * 0.65
    p.x = h.x + Math.cos(a) * r
    p.y = (h.y || 0.7) + (initial ? this.rng() * 3.0 : 0.1)
    p.z = h.z + Math.sin(a) * r
    p.vx = (this.rng() - 0.5) * 0.48
    p.vy = 1.05 + this.rng() * 1.25
    p.vz = (this.rng() - 0.5) * 0.48
    p.size = 0.55 + this.rng() * 0.55
    p.life = initial ? this.rng() * 2.0 : 0
    p.maxLife = 1.4 + this.rng() * 1.4
    p.color.set(this.rng() > 0.35 ? '#ff8b2b' : '#ffe16e')
  }

  _allocBurst() {
    const start = this.snowCount + this.emberCount
    for (let i = start; i < this.maxParticles; i++) {
      if (!this.particles[i].alive) return this.particles[i]
    }
    return this.particles[start + Math.floor(this.rng() * (this.maxParticles - start))]
  }

  spawnDust(x, y, z, count = 4, tint = '#b8bcc4') {
    for (let i = 0; i < count; i++) {
      const p = this._allocBurst()
      const a = this.rng() * Math.PI * 2
      const sp = 0.5 + this.rng() * 1.2
      p.alive = true; p.kind = 'burst'
      p.x = x + (this.rng() - 0.5) * 0.3; p.y = y + 0.12; p.z = z + (this.rng() - 0.5) * 0.3
      p.vx = Math.cos(a) * sp; p.vy = 0.65 + this.rng() * 0.9; p.vz = Math.sin(a) * sp
      p.gravity = 2.4; p.size = 0.8 + this.rng() * 0.6; p.life = 0; p.maxLife = 0.3 + this.rng() * 0.22
      p.color.set(tint)
    }
  }

  spawnSmokePuff(x, y, z) {
    const p = this._allocBurst()
    p.alive = true; p.kind = 'burst'
    p.x = x + (this.rng() - 0.5) * 0.4; p.y = y + 0.8; p.z = z + (this.rng() - 0.5) * 0.4
    p.vx = 0.6 + (this.rng() - 0.5) * 0.5; p.vy = 2.4 + this.rng() * 1.4; p.vz = 0.45 + (this.rng() - 0.5) * 0.4
    p.gravity = -0.3; p.size = 2.4 + this.rng() * 1.6; p.life = 0; p.maxLife = 2.2 + this.rng() * 1.2
    p.color.set(this.rng() > 0.25 ? '#bfc6ce' : '#ff9842')
  }

  spawnLimeCloud(x, y, z) {
    for (let i = 0; i < 40; i++) {
      const p = this._allocBurst()
      const a = this.rng() * Math.PI * 2
      const sp = 1.2 + this.rng() * 5.0
      p.alive = true; p.kind = 'burst'
      p.x = x; p.y = y + 0.9; p.z = z
      p.vx = Math.cos(a) * sp; p.vy = 0.6 + this.rng() * 2.1; p.vz = Math.sin(a) * sp
      p.gravity = 0.9; p.size = 1.7 + this.rng() * 1.2; p.life = 0; p.maxLife = 0.72 + this.rng() * 0.6
      p.color.set(i % 2 === 0 ? '#eef2ee' : '#c8d0c8')
    }
    this.flashPos.set(x, y + 1.0, z)
    this.flashColor.set('#e8eeea')
    this.flashIntensity = 2.2
  }

  spawnSparks(x, y, z, count = 15, primary = '#ffe078', secondary = '#ff7224') {
    for (let i = 0; i < count; i++) {
      const p = this._allocBurst()
      const a = this.rng() * Math.PI * 2
      const sp = 2.2 + this.rng() * 4.4
      p.alive = true; p.kind = 'burst'
      p.x = x; p.y = y; p.z = z
      p.vx = Math.cos(a) * sp; p.vy = 1.6 + this.rng() * 3.6; p.vz = Math.sin(a) * sp
      p.gravity = 9.8; p.size = 0.72 + this.rng() * 0.7; p.life = 0; p.maxLife = 0.22 + this.rng() * 0.25
      p.color.set(i % 3 === 0 ? secondary : primary)
    }
    this.flashPos.set(x, y + 0.2, z)
    this.flashColor.set(primary)
    this.flashIntensity = 3.0
  }

  spawnShockRing(x, y, z, colorHex = '#ffae52', count = 22, speed = 4.8) {
    for (let i = 0; i < count; i++) {
      const p = this._allocBurst()
      const a = (i / count) * Math.PI * 2
      p.alive = true; p.kind = 'burst'
      p.x = x + Math.cos(a) * 0.35; p.y = y + 0.35; p.z = z + Math.sin(a) * 0.35
      p.vx = Math.cos(a) * speed; p.vy = 0.4 + this.rng() * 0.8; p.vz = Math.sin(a) * speed
      p.gravity = 1.2; p.size = 0.95 + this.rng() * 0.45; p.life = 0; p.maxLife = 0.45 + this.rng() * 0.22
      p.color.set(colorHex)
    }
    this.flashPos.set(x, y + 0.6, z)
    this.flashColor.set(colorHex)
    this.flashIntensity = 3.2
  }

  spawnCeramicShards(x, y, z) {
    for (let i = 0; i < 14; i++) {
      const p = this._allocBurst()
      const a = this.rng() * Math.PI * 2
      const sp = 1.5 + this.rng() * 3.0
      p.alive = true; p.kind = 'shard'
      p.x = x; p.y = y + 0.35; p.z = z
      p.vx = Math.cos(a) * sp; p.vy = 2.2 + this.rng() * 2.6; p.vz = Math.sin(a) * sp
      p.gravity = 12.0; p.size = 1.05 + this.rng() * 0.6; p.life = 0; p.maxLife = 0.6 + this.rng() * 0.35
      p.color.set(i % 4 === 0 ? '#9c3228' : '#7a4b32')
    }
  }

  resetSlashTrail() {
    this.trailHistory.length = 0
    this.trailMesh.visible = false
  }

  _rebuildTrailGeometry() {
    if (this.trailHistory.length < 2) {
      this.trailMesh.visible = false
      return
    }
    this.trailMesh.visible = true
    const pos = this.trailGeo.attributes.position
    const col = this.trailGeo.attributes.color
    const count = this.trailHistory.length
    for (let i = 0; i < this.trailSegments; i++) {
      const idx = Math.min(i, count - 1)
      const sample = this.trailHistory[idx]
      const fade = Math.max(0, 1 - i / Math.max(1, count - 1))
      const steppedFade = Math.ceil(fade * 4) / 4
      // Inner edge spans from weapon base at leading edge, tapering cleanly to tip at tail
      const innerT = 1.0 - fade * 0.85
      const mid = sample.base.clone().lerp(sample.tip, innerT)
      pos.setXYZ(i * 2, mid.x, mid.y, mid.z)
      pos.setXYZ(i * 2 + 1, sample.tip.x, sample.tip.y, sample.tip.z)
      const c = sample.color
      col.setXYZ(i * 2, c.r * steppedFade * 0.45, c.g * steppedFade * 0.45, c.b * steppedFade * 0.45)
      col.setXYZ(i * 2 + 1, c.r * steppedFade * 1.45, c.g * steppedFade * 1.45, c.b * steppedFade * 1.45)
    }
    pos.needsUpdate = true
    col.needsUpdate = true
  }

  pushSlashSample(baseWorld, tipWorld, tintHex = '#fff0b8') {
    this.trailHistory.unshift({ base: baseWorld.clone(), tip: tipWorld.clone(), color: new THREE.Color(tintHex) })
    if (this.trailHistory.length > this.trailSegments) this.trailHistory.pop()
    this._rebuildTrailGeometry()
  }

  fadeSlashTrail() {
    if (this.trailHistory.length > 0) {
      this.trailHistory.pop()
      this._rebuildTrailGeometry()
    }
  }

  update(dt, time, heroPos, snowIntensity = 0.5) {
    if (this.signalSmokePos) {
      this._smokeAccum += dt
      if (this._smokeAccum > 0.08) {
        this._smokeAccum = 0
        this.spawnSmokePuff(this.signalSmokePos.x, this.signalSmokePos.y, this.signalSmokePos.z)
      }
    }

    const activeSnow = Math.floor(this.snowCount * Math.max(0.22, Math.min(1, snowIntensity)))
    const windX = 1.6 + snowIntensity * 3.8
    const windZ = 1.1 + snowIntensity * 2.4
    const fallSpeed = 2.0 + snowIntensity * 2.6

    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particles[i]
      if (!p.alive) {
        this.dummy.scale.set(0, 0, 0)
        this.dummy.updateMatrix()
        this.instMesh.setMatrixAt(i, this.dummy.matrix)
        continue
      }

      if (p.kind === 'snow') {
        if (i >= activeSnow) {
          this.dummy.scale.set(0, 0, 0)
          this.dummy.updateMatrix()
          this.instMesh.setMatrixAt(i, this.dummy.matrix)
          continue
        }
        p.x += (windX + Math.sin(time * 2.1 + p.phase) * 0.8) * dt
        p.y -= fallSpeed * (0.75 + (p.phase % 0.5)) * dt
        p.z += (windZ + Math.cos(time * 1.8 + p.phase) * 0.6) * dt

        // Wrap tightly in a 34×14×34 snowbox centered on hero
        const dx = p.x - heroPos.x
        const dz = p.z - heroPos.z
        if (dx > 17) p.x -= 34
        else if (dx < -17) p.x += 34
        if (dz > 17) p.z -= 34
        else if (dz < -17) p.z += 34
        if (p.y < -0.5) {
          p.y = 12.5 + this.rng() * 2.5
          p.x = heroPos.x + (this.rng() - 0.5) * 34
          p.z = heroPos.z + (this.rng() - 0.5) * 34
        }

        this.dummy.position.set(p.x, p.y, p.z)
        this.dummy.rotation.set(time + p.phase, time * 0.7, 0)
        this.dummy.scale.setScalar(p.size * (0.85 + snowIntensity * 0.3))
      } else if (p.kind === 'ember') {
        p.life += dt
        p.x += (p.vx + Math.sin(time * 3.5 + p.phase) * 0.45) * dt
        p.y += p.vy * dt
        p.z += (p.vz + Math.cos(time * 3.1 + p.phase) * 0.45) * dt
        if (p.life >= p.maxLife) this._respawnEmber(p, false)
        const s = (1 - p.life / p.maxLife) * p.size
        this.dummy.position.set(p.x, p.y, p.z)
        this.dummy.rotation.set(time * 2, p.phase, 0)
        this.dummy.scale.setScalar(s)
      } else {
        p.life += dt
        p.vy -= p.gravity * dt
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt
        if (p.kind === 'shard' && p.y < 0.08) {
          p.y = 0.08; p.vy = Math.abs(p.vy) * 0.35; p.vx *= 0.65; p.vz *= 0.65
        }
        if (p.life >= p.maxLife) { p.alive = false; this.dummy.scale.set(0, 0, 0) }
        else {
          const s = (1 - p.life / p.maxLife) * p.size
          this.dummy.position.set(p.x, p.y, p.z)
          this.dummy.rotation.set(p.life * 7 + p.phase, p.life * 5, 0)
          this.dummy.scale.setScalar(s)
        }
      }
      this.dummy.updateMatrix()
      this.instMesh.setMatrixAt(i, this.dummy.matrix)
      this.instMesh.setColorAt(i, p.color)
    }
    this.instMesh.instanceMatrix.needsUpdate = true
    if (this.instMesh.instanceColor) this.instMesh.instanceColor.needsUpdate = true

    // Slot 11 dynamic combat flash light
    this.flashIntensity = Math.max(0, this.flashIntensity - dt * 14.0)
    this.globalUniforms.uPointPos.value[11].copy(this.flashPos)
    this.globalUniforms.uPointColor.value[11].copy(this.flashColor)
    this.globalUniforms.uPointParams.value[11].set(7.0, this.flashIntensity, 4.0, 0)
  }
}
