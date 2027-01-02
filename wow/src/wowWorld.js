import * as THREE from 'three'
import { WOW_ENV_TEXTURES } from './wowAssets.js'
import { WOW_ZONES } from './wowData.js'

/**
 * 《聚义：山河纪》魔兽世界质感 3D 渲染与无缝开放世界引擎
 * - 抗锯齿高清顺滑 PBR-Lite 风格化渲染（ACESFilmic 色调映射 + PCFSoftShadowMap 实时阴影）
 * - 多通道笔触手绘地形融合着色器（暴雪昆莱山/丹莫罗质感：雪原草地 + 霜石官道 + 峡谷暖土 + 结冰湖面）
 * - 粗壮夸张的魔兽英雄比例建筑与角色建模（飞檐重瓦、雕栏梁柱、厚重双肩甲、附魔发光神兵、可骑乘披甲战马）
 */

// Fast deterministic 2D fBM noise for sculpted alpine terrain
function hash2(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123
  return s - Math.floor(s)
}
function noise2(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y)
  const fx = x - ix, fy = y - iy
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy)
  const a = hash2(ix, iy), b = hash2(ix + 1, iy)
  const c = hash2(ix, iy + 1), d = hash2(ix + 1, iy + 1)
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy
}
function fbm(x, y, oct = 3) {
  let v = 0, amp = 0.5, freq = 1
  for (let i = 0; i < oct; i++) {
    v += amp * noise2(x * freq, y * freq)
    freq *= 2.02; amp *= 0.5
  }
  return v
}

function distToSeg(px, pz, ax, az, bx, bz) {
  const vx = bx - ax, vz = bz - az
  const len2 = vx * vx + vz * vz
  const t = len2 > 1e-4 ? Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / len2)) : 0
  return Math.hypot(px - (ax + vx * t), pz - (az + vz * t))
}

// Winding Northern Song Imperial Post-Roads linking all 4 WoW seamless zones!
export const WOW_ROADS = [
  // Liangshan Stronghold -> North to Cangzhou Grain Depot
  [[0, -10], [-4, -32], [-12, -56], [-18, -82], [-22, -104]],
  // Liangshan Stronghold -> East to Erlongshan Alpine Camp
  [[12, 0], [34, -4], [54, -12], [74, -18], [94, -22]],
  // Liangshan Stronghold -> South to Huangnigang Canyon
  [[0, 14], [4, 38], [12, 60], [24, 84], [36, 104]],
  // Cross ridge trail: Erlongshan -> Cangzhou flank
  [[68, -22], [44, -52], [14, -74], [-14, -84]],
]

export function getWowRoadDist(x, z) {
  let best = 999
  for (const poly of WOW_ROADS) {
    for (let i = 0; i < poly.length - 1; i++) {
      const d = distToSeg(x, z, poly[i][0], poly[i][1], poly[i + 1][0], poly[i + 1][1])
      if (d < best) best = d
    }
  }
  return best
}

export function getWowTerrainHeight(x, z) {
  // Dramatic Dun Morogh / Kun-Lai alpine bowl with smooth navigable valleys & towering snow borders
  let h = (fbm(x * 0.015 + 3.4, z * 0.015 + 7.1, 3) - 0.45) * 8.5

  // Flatten Liangshan Stronghold Sanctuary plateau (0, 0) nicely raised above frozen marsh moat
  const dHome = Math.hypot(x, z)
  if (dHome < 36) {
    const f = Math.min(1, Math.max(0, (36 - dHome) / 14))
    h = h * (1 - f) + 1.45 * f
  } else if (dHome >= 36 && dHome < 54 && Math.abs(x) > 12 && Math.abs(z) > 12) {
    // Scenic frozen Liangshan Marsh lake moat around the corners of the stronghold!
    const ring = 1 - Math.abs(dHome - 45) / 9
    h -= Math.max(0, ring) * 2.1
  }

  // Smooth elevated meadow for Erlongshan Outpost (76, -18)
  const dEr = Math.hypot(x - 76, z + 18)
  if (dEr < 24) {
    const f = Math.min(1, (24 - dEr) / 10)
    h = h * (1 - f) + 3.2 * f
  }

  // Smooth combat plaza for Cangzhou Imperial Grain Depot (-20, -84)
  const dCz = Math.hypot(x + 20, z + 84)
  if (dCz < 28) {
    const f = Math.min(1, (28 - dCz) / 12)
    h = h * (1 - f) + 2.0 * f
  }

  // Sunken dramatic canyon arena for Huangnigang Convoy Pass (24, 84)
  const dHn = Math.hypot(x - 24, z - 84)
  if (dHn < 30) {
    const f = Math.min(1, (30 - dHn) / 12)
    h = h * (1 - f) + 1.2 * f
  }

  // Smooth carved roads gently
  const dr = getWowRoadDist(x, z)
  if (dr < 7.5) {
    const rf = Math.min(1, (7.5 - dr) / 4.5) * 0.55
    const baseRoadH = 1.35 + (fbm(x * 0.008 + 1.2, z * 0.008 + 2.5, 2) - 0.45) * 3.0
    h = h * (1 - rf) + baseRoadH * rf
  }

  // Towering Blizzard-style alpine mountain walls around the 136m world boundary!
  const edge = Math.max(Math.abs(x) - 118, Math.abs(z) - 118, 0)
  if (edge > 0) {
    h += Math.pow(edge, 1.38) * 0.48 + fbm(x * 0.04, z * 0.04, 2) * edge * 0.35
  }

  return h
}

export function getWowZoneAt(x, z) {
  let best = WOW_ZONES[0]
  let bestD = Infinity
  for (const zn of WOW_ZONES) {
    const d = Math.hypot(x - zn.cx, z - zn.cz)
    if (d < zn.radius && d < bestD) { bestD = d; best = zn }
  }
  return best
}

function loadTiledTexture(dataUri, repeatX = 1, repeatY = 1) {
  const tex = new THREE.TextureLoader().load(dataUri)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(repeatX, repeatY)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

function makeCanvasTex(size, drawFn) {
  const c = document.createElement('canvas')
  c.width = size; c.height = size
  drawFn(c.getContext('2d'), size)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

// Hand-crafted Northern Song carved mahogany lattice window with warm candlelit rice-paper glow
function makeLatticeWindowTex() {
  return makeCanvasTex(256, (ctx, S) => {
    const grad = ctx.createRadialGradient(S * 0.5, S * 0.56, 14, S * 0.5, S * 0.5, S * 0.62)
    grad.addColorStop(0, '#fff2c4')
    grad.addColorStop(0.42, '#f2a442')
    grad.addColorStop(0.82, '#a84f1c')
    grad.addColorStop(1, '#5c260e')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, S, S)
    // Subtle handmade rice-paper grain
    ctx.fillStyle = 'rgba(92, 42, 14, 0.08)'
    for (let y = 0; y < S; y += 6) ctx.fillRect(0, y, S, 2)
    // Carved Song timber mullions & traditional diamond lattice
    ctx.strokeStyle = '#331c10'
    ctx.lineWidth = 10
    ctx.strokeRect(10, 10, S - 20, S - 20)
    ctx.lineWidth = 7
    for (const f of [0.25, 0.5, 0.75]) {
      ctx.beginPath(); ctx.moveTo(S * f, 12); ctx.lineTo(S * f, S - 12); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(12, S * f); ctx.lineTo(S - 12, S * f); ctx.stroke()
    }
    ctx.lineWidth = 5
    ctx.beginPath()
    ctx.moveTo(S * 0.5, 22); ctx.lineTo(S - 22, S * 0.5); ctx.lineTo(S * 0.5, S - 22); ctx.lineTo(22, S * 0.5); ctx.closePath()
    ctx.stroke()
    // Warm gilded corner accents
    ctx.strokeStyle = '#7e522c'
    ctx.lineWidth = 2.5
    ctx.strokeRect(16, 16, S - 32, S - 32)
  })
}

// Hand-painted Song double vermilion fortress door with studded brass rivets & bronze tiger knockers
function makeSongDoorTex() {
  return makeCanvasTex(256, (ctx, S) => {
    const g = ctx.createLinearGradient(0, 0, 0, S)
    g.addColorStop(0, '#6e201a'); g.addColorStop(0.55, '#521511'); g.addColorStop(1, '#340d0a')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, S, S)
    // Outer heavy timber jamb
    ctx.strokeStyle = '#24140c'; ctx.lineWidth = 20
    ctx.strokeRect(10, 10, S - 20, S - 10)
    // Warm golden candlelight crack along center seam & bottom sill
    const seam = ctx.createLinearGradient(S * 0.5 - 6, 0, S * 0.5 + 6, 0)
    seam.addColorStop(0, 'rgba(255,176,68,0)')
    seam.addColorStop(0.5, 'rgba(255,214,120,0.85)')
    seam.addColorStop(1, 'rgba(255,176,68,0)')
    ctx.fillStyle = seam; ctx.fillRect(S * 0.5 - 6, 22, 12, S - 26)
    ctx.fillStyle = '#1b0b08'; ctx.fillRect(S * 0.5 - 2, 20, 4, S - 20)
    // Recessed decorative panels on left & right leaves
    ctx.strokeStyle = '#2a0d09'; ctx.lineWidth = 4
    ctx.strokeRect(28, 30, S * 0.5 - 40, S - 52)
    ctx.strokeRect(S * 0.5 + 12, 30, S * 0.5 - 40, S - 52)
    // Brass door studs (rows of 3 per leaf)
    for (const lx of [46, 74, 102, 154, 182, 210]) {
      for (const ly of [56, 92, 194, 224]) {
        ctx.fillStyle = '#200a06'; ctx.beginPath(); ctx.arc(lx, ly + 2, 5.5, 0, Math.PI * 2); ctx.fill()
        ctx.fillStyle = '#dfae48'; ctx.beginPath(); ctx.arc(lx, ly, 4.5, 0, Math.PI * 2); ctx.fill()
      }
    }
    // Twin gilded bronze ring knockers
    for (const kx of [S * 0.5 - 24, S * 0.5 + 24]) {
      ctx.fillStyle = '#c89234'; ctx.beginPath(); ctx.arc(kx, S * 0.55, 11, 0, Math.PI * 2); ctx.fill()
      ctx.strokeStyle = '#ffe088'; ctx.lineWidth = 3.5
      ctx.beginPath(); ctx.arc(kx, S * 0.55 + 10, 9, 0, Math.PI * 2); ctx.stroke()
    }
  })
}

// Painterly soft glowing bonfire flame sprite (zero blocky geometric cones!)
function makeFireSpriteTex() {
  return makeCanvasTex(128, (ctx, S) => {
    ctx.clearRect(0, 0, S, S)
    // Soft outer fiery orange bloom
    const g1 = ctx.createRadialGradient(S * 0.5, S * 0.68, 4, S * 0.5, S * 0.56, S * 0.46)
    g1.addColorStop(0, 'rgba(255, 248, 200, 1)')
    g1.addColorStop(0.28, 'rgba(255, 188, 56, 0.92)')
    g1.addColorStop(0.62, 'rgba(232, 82, 18, 0.55)')
    g1.addColorStop(1, 'rgba(180, 28, 6, 0)')
    ctx.fillStyle = g1
    ctx.beginPath()
    ctx.moveTo(S * 0.5, S * 0.06)
    ctx.bezierCurveTo(S * 0.86, S * 0.36, S * 0.94, S * 0.78, S * 0.5, S * 0.96)
    ctx.bezierCurveTo(S * 0.06, S * 0.78, S * 0.14, S * 0.36, S * 0.5, S * 0.06)
    ctx.fill()
    // Inner white-gold licking tongue
    const g2 = ctx.createRadialGradient(S * 0.5, S * 0.74, 2, S * 0.5, S * 0.66, S * 0.24)
    g2.addColorStop(0, 'rgba(255, 255, 236, 0.98)')
    g2.addColorStop(0.55, 'rgba(255, 218, 108, 0.75)')
    g2.addColorStop(1, 'rgba(255, 140, 32, 0)')
    ctx.fillStyle = g2
    ctx.beginPath()
    ctx.arc(S * 0.5, S * 0.68, S * 0.24, 0, Math.PI * 2)
    ctx.fill()
  })
}

function makeLanternTex() {
  return makeCanvasTex(128, (ctx, S) => {
    const g = ctx.createLinearGradient(0, 0, 0, S)
    g.addColorStop(0, '#a82214'); g.addColorStop(0.25, '#f26a22')
    g.addColorStop(0.55, '#ffd478'); g.addColorStop(0.85, '#e2521c'); g.addColorStop(1, '#8c1a10')
    ctx.fillStyle = g; ctx.fillRect(0, 0, S, S)
    ctx.strokeStyle = 'rgba(68, 18, 10, 0.58)'; ctx.lineWidth = 3
    for (let x = 16; x < S; x += 22) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, S); ctx.stroke()
    }
    ctx.fillStyle = '#24140c'; ctx.fillRect(0, 0, S, 14); ctx.fillRect(0, S - 14, S, 14)
    ctx.fillStyle = '#e6b84c'; ctx.fillRect(0, 14, S, 4); ctx.fillRect(0, S - 18, S, 4)
  })
}

// =========================================================================
// CHUNKY HEROIC WORLD OF WARCRAFT 3D CHARACTER & WARHORSE MODEL BUILDERS
// =========================================================================
export function buildWowCharacterRig(opts = {}) {
  const {
    bodyColor = '#32486c',
    pauldronColor = '#c8963e',
    cloakColor = '#a42820',
    skinColor = '#e6b88e',
    hairColor = '#1c1816',
    scale = 1.0,
    weaponType = 'sabre',
    enchantColor = null,
    isHero = false,
    isElite = false,
    isBoss = false,
    isMonk = false,
    isTaoist = false,
    hatType = null,
  } = opts

  const root = new THREE.Group()
  root.scale.setScalar(scale)

  const matArmor = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.54, metalness: 0.26 })
  const matPauldron = new THREE.MeshStandardMaterial({ color: pauldronColor, roughness: 0.34, metalness: 0.56 })
  const matTrim = new THREE.MeshStandardMaterial({ color: '#ebc368', roughness: 0.26, metalness: 0.76 })
  const matCloak = new THREE.MeshStandardMaterial({ color: cloakColor, roughness: 0.74, metalness: 0.08, side: THREE.DoubleSide })
  const matSkin = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.70, metalness: 0.02 })
  const matHair = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.80, metalness: 0.05 })
  const matBoot = new THREE.MeshStandardMaterial({ color: '#2e241e', roughness: 0.66, metalness: 0.18 })

  const pelvis = new THREE.Group()
  pelvis.position.y = 1.02
  root.add(pelvis)

  // Hip cuirass + armored faulds + ornate gold belt buckle (classic WoW chunky waist!)
  const hipMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.37, 0.36, 10), matArmor)
  hipMesh.castShadow = true; hipMesh.receiveShadow = true
  pelvis.add(hipMesh)
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.12, 10), matTrim)
  belt.position.y = 0.12
  pelvis.add(belt)
  const buckle = new THREE.Mesh(new THREE.OctahedronGeometry(0.10, 0), matTrim)
  buckle.scale.set(1.15, 0.85, 0.45)
  buckle.position.set(0, 0.12, 0.35)
  pelvis.add(buckle)

  // Broad Heroic V-Tapered WoW Chest Torso + Ornate Backplate Harness (crisp from third-person camera!)
  const torso = new THREE.Group()
  torso.position.y = 0.18
  pelvis.add(torso)
  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.31, 0.70, 10), matArmor)
  chest.position.y = 0.35
  chest.castShadow = true; chest.receiveShadow = true
  torso.add(chest)
  // Front & back sculpted armor plates with gilded collar
  const breastPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.33, 0.46, 10), matPauldron)
  breastPlate.scale.set(1.02, 1, 0.88)
  breastPlate.position.set(0, 0.40, 0.02)
  breastPlate.castShadow = true
  torso.add(breastPlate)
  const collarRing = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.055, 7, 14), matTrim)
  collarRing.rotation.x = Math.PI * 0.5
  collarRing.position.set(0, 0.68, 0)
  torso.add(collarRing)
  const backRidge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.44, 0.12), matTrim)
  backRidge.position.set(0, 0.42, -0.34)
  torso.add(backRidge)
  const chestGem = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.095, 0),
    new THREE.MeshStandardMaterial({ color: isBoss ? '#ff4630' : isHero ? '#48d6ff' : '#f2c458', emissive: isBoss ? '#c82010' : isHero ? '#1c6ea8' : '#785010', emissiveIntensity: 0.75, roughness: 0.2 }),
  )
  chestGem.position.set(0, 0.46, 0.38)
  torso.add(chestGem)

  // ICONIC WORLD OF WARCRAFT OVERSIZED SCULPTED LAYERED SHOULDER PAULDRONS!
  const pScale = isBoss ? 1.48 : isElite ? 1.25 : isHero ? 1.22 : 0.96
  const pauldronL = new THREE.Group()
  pauldronL.position.set(-0.50, 0.62, 0)
  const pauldronR = new THREE.Group()
  pauldronR.position.set(0.50, 0.62, 0)
  for (const [pg, side] of [[pauldronL, -1], [pauldronR, 1]]) {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.25 * pScale, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.66), matPauldron)
    dome.rotation.z = side * -0.45
    dome.castShadow = true
    pg.add(dome)
    const lowerPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * pScale, 0.26 * pScale, 0.14 * pScale, 10, 1, true), matPauldron)
    lowerPlate.position.set(side * 0.05 * pScale, -0.08 * pScale, 0)
    lowerPlate.rotation.z = side * -0.45
    pg.add(lowerPlate)
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.23 * pScale, 0.038 * pScale, 7, 14), matTrim)
    rim.rotation.x = Math.PI * 0.5
    rim.rotation.y = side * 0.45
    rim.position.y = -0.04
    pg.add(rim)
    if (isHero || isElite || isBoss) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.068 * pScale, 0.28 * pScale, 7), matTrim)
      horn.position.set(side * 0.14 * pScale, 0.16 * pScale, 0)
      horn.rotation.z = side * -0.62
      pg.add(horn)
    }
    torso.add(pg)
  }

  // Flowing Heroic Layered WoW Cape with Gilded Bottom Trim & Shoulder Clasps!
  const cloakPivot = new THREE.Group()
  cloakPivot.position.set(0, 0.65, -0.28)
  const cloakGeo = new THREE.PlaneGeometry(0.84, 1.32, 3, 5)
  const cPos = cloakGeo.attributes.position
  for (let i = 0; i < cPos.count; i++) {
    const py = cPos.getY(i)
    const tDown = 0.5 - py / 1.32 // 0 at top, 1 at bottom
    cPos.setX(i, cPos.getX(i) * (0.76 + tDown * 0.44))
    cPos.setZ(i, -Math.sin(tDown * Math.PI) * 0.08 - tDown * 0.06)
  }
  cloakGeo.translate(0, -0.66, 0)
  cloakGeo.computeVertexNormals()
  const cloakMesh = new THREE.Mesh(cloakGeo, matCloak)
  cloakMesh.rotation.x = 0.16
  cloakMesh.castShadow = true
  cloakPivot.add(cloakMesh)
  const cloakHem = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.07, 0.03), matTrim)
  cloakHem.position.set(0, -1.26, -0.08)
  cloakPivot.add(cloakHem)
  torso.add(cloakPivot)

  // Head + Stylized Heroic Helm / Topknot / Taoist Crown / Bamboo Hat
  const head = new THREE.Group()
  head.position.set(0, 0.78, 0.02)
  torso.add(head)
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), matSkin)
  skull.scale.set(0.95, 1.08, 0.96)
  skull.castShadow = true
  head.add(skull)
  if (!isMonk) {
    const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.23, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), matHair)
    hairCap.position.y = 0.03
    head.add(hairCap)
    const bun = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.14, 8), isTaoist ? matPauldron : matHair)
    bun.position.set(0, 0.26, -0.04)
    head.add(bun)
    if (isHero || isTaoist) {
      const crown = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.022, 6, 10), matTrim)
      crown.rotation.x = Math.PI * 0.5
      crown.position.set(0, 0.24, -0.04)
      head.add(crown)
    }
  } else {
    // Monk prayer beads around neck!
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2
      const bead = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 6), matTrim)
      bead.position.set(Math.cos(a) * 0.24, -0.14, Math.sin(a) * 0.20)
      head.add(bead)
    }
  }
  if (hatType === 'helm' || isBoss || isElite) {
    const helm = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.26, 8), matPauldron)
    helm.position.y = 0.22
    helm.castShadow = true
    head.add(helm)
    const plume = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.34, 6), new THREE.MeshStandardMaterial({ color: '#d83024', roughness: 0.7 }))
    plume.position.set(0, 0.42, -0.04)
    plume.rotation.x = -0.35
    head.add(plume)
  } else if (hatType === 'straw') {
    const brim = new THREE.Mesh(new THREE.ConeGeometry(0.48, 0.18, 12), new THREE.MeshStandardMaterial({ color: '#9c7e4c', roughness: 0.9 }))
    brim.position.y = 0.20
    brim.castShadow = true
    head.add(brim)
  }

  // Arms & Sculpted Bracer Gauntlets
  const makeArm = (side) => {
    const armPivot = new THREE.Group()
    armPivot.position.set(side * 0.46, 0.56, 0)
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.095, 0.40, 8), matArmor)
    upper.position.y = -0.20; upper.castShadow = true
    armPivot.add(upper)
    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.105, 8, 8), matTrim)
    elbow.position.y = -0.38
    armPivot.add(elbow)
    const gauntlet = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.095, 0.34, 8), matPauldron)
    gauntlet.position.y = -0.54; gauntlet.castShadow = true
    armPivot.add(gauntlet)
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 6, 10), matTrim)
    cuff.rotation.x = Math.PI * 0.5; cuff.position.y = -0.40
    armPivot.add(cuff)
    torso.add(armPivot)
    return armPivot
  }
  const armL = makeArm(-1)
  const armR = makeArm(1)

  // Oversized Chunky WoW Weapon Socket on Right Hand (supports real-time swaps & glowing enchants!)
  const weaponSocket = new THREE.Group()
  weaponSocket.position.set(0, -0.66, 0.12)
  armR.add(weaponSocket)

  let enchantMat = null
  const setWeaponVisual = (wType, enchHex) => {
    while (weaponSocket.children.length) weaponSocket.remove(weaponSocket.children[0])
    const matSteel = new THREE.MeshStandardMaterial({
      color: enchHex ? '#f4f8ff' : '#cfd8e4',
      emissive: enchHex || '#000000',
      emissiveIntensity: enchHex ? 0.55 : 0,
      roughness: 0.24, metalness: 0.78,
    })
    enchantMat = matSteel
    const matWood = new THREE.MeshStandardMaterial({ color: '#4d301e', roughness: 0.75 })
    const g = new THREE.Group()

    if (wType === 'spear') {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 2.55, 7), matWood)
      shaft.rotation.x = Math.PI * 0.5; shaft.position.z = 0.55
      g.add(shaft)
      const headSp = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.62, 4), matSteel)
      headSp.rotation.x = Math.PI * 0.5; headSp.position.z = 2.02
      headSp.scale.set(1.15, 1.0, 0.48)
      g.add(headSp)
      const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.28, 7), new THREE.MeshStandardMaterial({ color: '#cc2820', roughness: 0.8 }))
      tassel.rotation.x = -Math.PI * 0.5; tassel.position.z = 1.62
      g.add(tassel)
    } else if (wType === 'axe') {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 1.35, 7), matWood)
      shaft.rotation.x = Math.PI * 0.5; shaft.position.z = 0.48
      g.add(shaft)
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.56, 0.48), matSteel)
      blade.position.set(0, 0.08, 1.02)
      g.add(blade)
    } else if (wType === 'staff') {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.042, 2.35, 8), matWood)
      shaft.rotation.x = Math.PI * 0.5; shaft.position.z = 0.45
      g.add(shaft)
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.036, 7, 12), matTrim)
      ring.position.z = 1.72
      g.add(ring)
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), matSteel)
      orb.position.z = 1.72
      g.add(orb)
    } else if (wType === 'bow') {
      const arc = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.042, 6, 14, Math.PI * 1.08), matWood)
      arc.rotation.z = -Math.PI * 0.54; arc.position.set(0, 0.1, 0.35)
      g.add(arc)
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.30, 5), matSteel)
      tip.rotation.x = Math.PI * 0.5; tip.position.set(0, 0.1, 0.92)
      g.add(tip)
    } else {
      // Chunky Heroic Song Broad-Sabre (WoW-scaled!)
      const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.34, 7), matWood)
      hilt.rotation.x = Math.PI * 0.5; hilt.position.z = 0.02
      g.add(hilt)
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.07), matTrim)
      guard.position.z = 0.20
      g.add(guard)
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.19, 1.38), matSteel)
      blade.position.set(0, 0.03, 0.92)
      g.add(blade)
    }
    g.traverse((o) => { if (o.isMesh) o.castShadow = true })
    weaponSocket.add(g)
  }
  setWeaponVisual(weaponType, enchantColor)

  // Sturdy Sculpted Armored Legs & Rounded WoW Greaves/Boots
  const makeLeg = (side) => {
    const legPivot = new THREE.Group()
    legPivot.position.set(side * 0.21, -0.10, 0)
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.118, 0.46, 9), matArmor)
    thigh.position.y = -0.23; thigh.castShadow = true
    legPivot.add(thigh)
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.118, 8, 8), matTrim)
    knee.scale.set(1.0, 0.88, 1.15)
    knee.position.set(0, -0.45, 0.05)
    legPivot.add(knee)
    const greave = new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.105, 0.42, 9), matBoot)
    greave.position.set(0, -0.66, 0.01); greave.castShadow = true
    legPivot.add(greave)
    const bootCuff = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.025, 6, 10), matTrim)
    bootCuff.rotation.x = Math.PI * 0.5; bootCuff.position.y = -0.50
    legPivot.add(bootCuff)
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 7), matBoot)
    foot.scale.set(0.92, 0.65, 1.48)
    foot.position.set(0, -0.84, 0.08); foot.castShadow = true
    legPivot.add(foot)
    pelvis.add(legPivot)
    return legPivot
  }
  const legL = makeLeg(-1)
  const legR = makeLeg(1)

  // Ground contact shadow disc (adds crisp WoW weight!)
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.72, 16),
    new THREE.MeshBasicMaterial({ color: '#080b10', transparent: true, opacity: 0.42, depthWrite: false }),
  )
  shadowDisc.rotation.x = -Math.PI * 0.5
  shadowDisc.position.y = 0.04
  root.add(shadowDisc)

  return {
    root, pelvis, torso, head, armL, armR, legL, legR, cloakPivot, weaponSocket,
    matPauldron, matCloak, matArmor,
    setWeaponVisual,
    setArmorColors(pCol, cCol) {
      if (pCol) matPauldron.color.set(pCol)
      if (cCol) matCloak.color.set(cCol)
    },
    getEnchantMat: () => enchantMat,
  }
}

export function buildWowHorseRig() {
  const root = new THREE.Group()
  const matCoat = new THREE.MeshStandardMaterial({ color: '#f3efe6', roughness: 0.48, metalness: 0.08 })
  const matBarding = new THREE.MeshStandardMaterial({ color: '#a8261e', roughness: 0.56, metalness: 0.16, side: THREE.DoubleSide })
  const matGold = new THREE.MeshStandardMaterial({ color: '#edc052', roughness: 0.26, metalness: 0.78 })
  const matLeather = new THREE.MeshStandardMaterial({ color: '#4c2c18', roughness: 0.72 })
  const matMane = new THREE.MeshStandardMaterial({ color: '#e6e0d4', roughness: 0.82 })
  const matHoof = new THREE.MeshStandardMaterial({ color: '#241e1a', roughness: 0.75 })

  const bodyGrp = new THREE.Group()
  bodyGrp.position.y = 1.24
  root.add(bodyGrp)

  // Smooth Sculpted Muscular Warhorse Barrel + Rounded Chest & Haunches (zero boxy geometry!)
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 1.38, 14), matCoat)
  barrel.rotation.x = Math.PI * 0.5
  barrel.scale.set(0.96, 1.0, 1.06)
  barrel.castShadow = true; barrel.receiveShadow = true
  bodyGrp.add(barrel)

  const chestSphere = new THREE.Mesh(new THREE.SphereGeometry(0.46, 12, 10), matCoat)
  chestSphere.position.set(0, 0.04, 0.68); chestSphere.scale.set(0.95, 1.02, 1.08)
  chestSphere.castShadow = true; bodyGrp.add(chestSphere)

  const haunchSphere = new THREE.Mesh(new THREE.SphereGeometry(0.47, 12, 10), matCoat)
  haunchSphere.position.set(0, 0.05, -0.68); haunchSphere.scale.set(0.98, 1.04, 1.12)
  haunchSphere.castShadow = true; bodyGrp.add(haunchSphere)

  // Draped Crimson-Gold Song Brocade Caparison & Sculpted War Saddle
  const barding = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.48, 1.18, 14, 1, true, -Math.PI * 0.72, Math.PI * 1.44), matBarding)
  barding.rotation.x = Math.PI * 0.5
  barding.rotation.y = Math.PI
  barding.position.set(0, 0.02, -0.02); barding.castShadow = true
  bodyGrp.add(barding)
  for (const gz of [-0.56, 0.52]) {
    const trimRing = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.032, 7, 16, Math.PI * 1.35), matGold)
    trimRing.rotation.z = -Math.PI * 0.175
    trimRing.position.set(0, 0.02, gz)
    bodyGrp.add(trimRing)
  }
  const chestPlate = new THREE.Mesh(new THREE.SphereGeometry(0.48, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.48), matBarding)
  chestPlate.rotation.x = Math.PI * 0.45
  chestPlate.position.set(0, 0.02, 0.72)
  bodyGrp.add(chestPlate)
  const chestMedallion = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.06, 10), matGold)
  chestMedallion.rotation.x = Math.PI * 0.5
  chestMedallion.position.set(0, 0.0, 1.18)
  bodyGrp.add(chestMedallion)

  const saddle = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 0.68, 10), matLeather)
  saddle.rotation.x = Math.PI * 0.5
  saddle.scale.set(1.02, 1.0, 0.42)
  saddle.position.set(0, 0.42, -0.04)
  bodyGrp.add(saddle)
  const pommel = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.045, 7, 12, Math.PI), matGold)
  pommel.position.set(0, 0.48, 0.28)
  bodyGrp.add(pommel)
  const cantle = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.05, 7, 12, Math.PI), matGold)
  cantle.position.set(0, 0.50, -0.36)
  bodyGrp.add(cantle)

  // Arched Tapered Neck + Flowing Sculpted Mane + Armored Chamfron Head + Alert Ears
  const neck = new THREE.Group()
  neck.position.set(0, 0.26, 0.86)
  neck.rotation.x = 0.48
  bodyGrp.add(neck)
  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.30, 0.96, 12), matCoat)
  neckMesh.position.y = 0.44; neckMesh.scale.set(0.84, 1.0, 1.12); neckMesh.castShadow = true
  neck.add(neckMesh)
  for (let m = 0; m < 4; m++) {
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.34, 7), matMane)
    tuft.position.set(0, 0.20 + m * 0.20, -0.24)
    tuft.rotation.x = -0.85
    neck.add(tuft)
  }
  const headGrp = new THREE.Group()
  headGrp.position.set(0, 0.88, 0.08)
  headGrp.rotation.x = -0.42
  neck.add(headGrp)
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), matCoat)
  cranium.scale.set(0.86, 0.95, 1.15); cranium.castShadow = true
  headGrp.add(cranium)
  const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.17, 0.52, 10), matCoat)
  muzzle.rotation.x = Math.PI * 0.5; muzzle.position.set(0, -0.04, 0.34); muzzle.castShadow = true
  headGrp.add(muzzle)
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.115, 8, 8), matCoat)
  nose.position.set(0, -0.04, 0.60); headGrp.add(nose)
  const chamfron = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.15, 0.48, 8, 1, false, -Math.PI * 0.5, Math.PI), matGold)
  chamfron.rotation.x = Math.PI * 0.5; chamfron.position.set(0, 0.06, 0.24)
  headGrp.add(chamfron)
  for (const ex of [-0.11, 0.11]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.20, 6), matCoat)
    ear.position.set(ex, 0.24, -0.06); ear.rotation.z = ex * -1.4
    headGrp.add(ear)
  }

  // Flowing Sculpted Horse Tail
  const tail = new THREE.Group()
  tail.position.set(0, 0.18, -1.08)
  tail.rotation.x = -0.38
  const tailUpper = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.56, 8), matMane)
  tailUpper.rotation.x = Math.PI; tailUpper.position.y = -0.26
  tail.add(tailUpper)
  const tailLower = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.64, 8), matMane)
  tailLower.position.set(0, -0.62, -0.08)
  tail.add(tailLower)
  bodyGrp.add(tail)

  // 4 Sculpted Articulated Galloping Legs (Shoulder/Hip + Tapered Thigh + Knee Sphere + Cannon + Hoof)
  const makeHLeg = (x, z) => {
    const p = new THREE.Group()
    p.position.set(x, -0.20, z)
    const hipJ = new THREE.Mesh(new THREE.SphereGeometry(0.15, 9, 8), matCoat)
    p.add(hipJ)
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.09, 0.48, 9), matCoat)
    upper.position.y = -0.24; upper.castShadow = true; p.add(upper)
    const kneeJ = new THREE.Mesh(new THREE.SphereGeometry(0.092, 8, 8), matCoat)
    kneeJ.position.y = -0.49; p.add(kneeJ)
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.068, 0.44, 9), matCoat)
    lower.position.y = -0.72; lower.castShadow = true; p.add(lower)
    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.105, 0.16, 8), matHoof)
    hoof.position.y = -0.98; p.add(hoof)
    bodyGrp.add(p)
    return p
  }
  const legs = [makeHLeg(-0.30, 0.68), makeHLeg(0.30, 0.68), makeHLeg(-0.30, -0.68), makeHLeg(0.30, -0.68)]
  return { root, bodyGrp, neck, tail, legs }
}

// =========================================================================
// BUILD THE CONTINUOUS 320m x 320m HAND-PAINTED WOW OPEN WORLD!
// =========================================================================
export function buildWowWorld(scene) {
  const colliders = [] // { x, z, r }
  const animatedProps = [] // { update(t) }
  const lootChests = [] // { id, name, x, z, y, opened, mesh, beam }

  // Load AI-generated Hand-Painted WoW Seamless Textures!
  const texSnow = loadTiledTexture(WOW_ENV_TEXTURES.snowGround, 38, 38)
  const texCobble = loadTiledTexture(WOW_ENV_TEXTURES.cobbleRoad, 42, 42)
  const texTimber = loadTiledTexture(WOW_ENV_TEXTURES.timberWall, 2, 1.5)
  const texRoof = loadTiledTexture(WOW_ENV_TEXTURES.pagodaRoof, 2.5, 2)

  // 1. Volumetric-feel Blizzard Atmospheric Sky Dome
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color('#162844') },
      uMid: { value: new THREE.Color('#2a4a72') },
      uHorizon: { value: new THREE.Color('#d6a46c') },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.24, h));
        col = mix(col, uTop, smoothstep(0.22, 0.72, h));
        // Subtle glowing sun halo toward northwest horizon
        vec3 sunDir = normalize(vec3(0.45, 0.26, -0.85));
        float s = max(0.0, dot(normalize(vDir), sunDir));
        col += vec3(1.0, 0.84, 0.56) * pow(s, 14.0) * 0.42;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(290, 24, 16), skyMat)
  scene.add(skyDome)

  // 2. Sculpted Multi-Splat Hand-Painted WoW Terrain (320m x 320m, 144x144 grid!)
  const SIZE = 320
  const SEG = 144
  const terrGeo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG)
  terrGeo.rotateX(-Math.PI * 0.5)
  const posAttr = terrGeo.attributes.position
  const colors = new Float32Array(posAttr.count * 3)
  const roadWeights = new Float32Array(posAttr.count)

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i), vz = posAttr.getZ(i)
    const vy = getWowTerrainHeight(vx, vz)
    posAttr.setY(i, vy)
    const dr = getWowRoadDist(vx, vz)
    const dHome = Math.hypot(vx, vz)
    const roadW = Math.max(
      Math.max(0, 1 - Math.max(0, dr - 2.4) / 3.8),
      dHome < 24 ? Math.min(1, (24 - dHome) / 7) * 0.85 : 0,
    )
    roadWeights[i] = roadW

    // Regional color tinting (Kun-Lai crisp frost-blue in North, warm golden ochre in South Huangnigang, rich sanctuary hearth at Center!)
    const c = new THREE.Color('#eef3fa')
    const southBlend = THREE.MathUtils.clamp((vz - 28) / 56, 0, 1)
    const northBlend = THREE.MathUtils.clamp((-vz - 30) / 56, 0, 1)
    c.lerp(new THREE.Color('#d8b080'), southBlend * 0.45)
    c.lerp(new THREE.Color('#c6dcf5'), northBlend * 0.30)
    if (vy > 8) c.lerp(new THREE.Color('#a4b6cc'), Math.min(0.45, (vy - 8) * 0.04))
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b
  }
  terrGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  terrGeo.setAttribute('aRoad', new THREE.BufferAttribute(roadWeights, 1))
  terrGeo.computeVertexNormals()

  const terrMat = new THREE.MeshStandardMaterial({
    map: texSnow,
    vertexColors: true,
    roughness: 0.86,
    metalness: 0.04,
  })
  terrMat.onBeforeCompile = (shader) => {
    shader.uniforms.uRoadTex = { value: texCobble }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aRoad;\nvarying float vRoad;\nvarying vec2 vWorldUv;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoad = aRoad;\nvWorldUv = position.xz * 0.14;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uRoadTex;\nvarying float vRoad;\nvarying vec2 vWorldUv;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
         vec4 roadCol = texture2D(uRoadTex, vWorldUv);
         diffuseColor.rgb = mix(diffuseColor.rgb, roadCol.rgb * 1.06, clamp(vRoad, 0.0, 1.0));`,
      )
  }
  const terrain = new THREE.Mesh(terrGeo, terrMat)
  terrain.receiveShadow = true
  scene.add(terrain)

  // Sparkling Frozen Liangshan Marsh Ice Sheet at y = 0.05
  const iceMesh = new THREE.Mesh(
    new THREE.CircleGeometry(62, 40),
    new THREE.MeshStandardMaterial({ color: '#6ba0be', roughness: 0.18, metalness: 0.35, transparent: true, opacity: 0.84 }),
  )
  iceMesh.rotation.x = -Math.PI * 0.5
  iceMesh.position.y = 0.08
  iceMesh.receiveShadow = true
  scene.add(iceMesh)

  // Helper: Chunky Hand-Painted WoW Song Fortress Building with Carved Lattice Windows & Brass-Studded Doors!
  const texLatticeWin = makeLatticeWindowTex()
  const texSongDoor = makeSongDoorTex()
  const texFireSprite = makeFireSpriteTex()
  const texLantern = makeLanternTex()

  const matStone = new THREE.MeshStandardMaterial({ map: texCobble, color: '#b6afa2', roughness: 0.85 })
  const matWall = new THREE.MeshStandardMaterial({ map: texTimber, roughness: 0.72, metalness: 0.08 })
  const matRoof = new THREE.MeshStandardMaterial({ map: texRoof, roughness: 0.62, metalness: 0.12 })
  const matPillar = new THREE.MeshStandardMaterial({ color: '#7e1e18', roughness: 0.55 })
  const matDarkWood = new THREE.MeshStandardMaterial({ color: '#341e12', roughness: 0.82 })
  const matGoldTrim = new THREE.MeshStandardMaterial({ color: '#e6b852', roughness: 0.28, metalness: 0.72 })
  const matLatticeWin = new THREE.MeshStandardMaterial({
    map: texLatticeWin, emissive: '#ff9d3b', emissiveMap: texLatticeWin, emissiveIntensity: 0.92, roughness: 0.42,
  })
  const matSongDoor = new THREE.MeshStandardMaterial({
    map: texSongDoor, emissive: '#d87a24', emissiveIntensity: 0.16, roughness: 0.58, metalness: 0.18,
  })
  const matLantern = new THREE.MeshStandardMaterial({
    map: texLantern, emissive: '#ff8a2e', emissiveMap: texLantern, emissiveIntensity: 1.05, roughness: 0.35,
  })

  function addSongBuilding(bx, bz, w, d, h, rotY = 0, { grand = false, watchtower = false } = {}) {
    const by = getWowTerrainHeight(bx, bz)
    const g = new THREE.Group()
    g.position.set(bx, by, bz)
    g.rotation.y = rotY

    // Sculpted stone plinth base + front stone steps
    const base = new THREE.Mesh(new THREE.BoxGeometry(w + 1.8, 1.1, d + 1.8), matStone)
    base.position.y = 0.45; base.receiveShadow = true; base.castShadow = true
    g.add(base)
    const steps = new THREE.Mesh(new THREE.BoxGeometry(Math.min(4.6, w * 0.42), 0.52, 1.25), matStone)
    steps.position.set(0, 0.22, d * 0.5 + 1.25); steps.receiveShadow = true
    g.add(steps)

    // Timber + crimson main hall body
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), matWall)
    body.position.y = 1.0 + h * 0.5; body.castShadow = true; body.receiveShadow = true
    g.add(body)

    // Thick crimson corner columns + decorative dark timber eaves lintel
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, h + 0.4, 8), matPillar)
        col.position.set(sx * (w * 0.5 + 0.25), 1.0 + h * 0.5, sz * (d * 0.5 + 0.25))
        col.castShadow = true
        g.add(col)
      }
    }

    // Recessed Carved Song Fortress Doorway + Framed Lattice Windows!
    const dw = Math.min(3.2, w * 0.32), dh = Math.min(3.4, h * 0.68)
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(dw + 0.42, dh + 0.36, 0.26), matDarkWood)
    doorFrame.position.set(0, 1.0 + dh * 0.5 + 0.06, d * 0.5 + 0.04)
    g.add(doorFrame)
    const door = new THREE.Mesh(new THREE.BoxGeometry(dw, dh, 0.22), matSongDoor)
    door.position.set(0, 1.0 + dh * 0.5, d * 0.5 + 0.10)
    g.add(door)
    if (w >= 8) {
      for (const wx of [-w * 0.32, w * 0.32]) {
        const wf = new THREE.Mesh(new THREE.BoxGeometry(1.98, 1.76, 0.24), matDarkWood)
        wf.position.set(wx, 1.0 + h * 0.56, d * 0.5 + 0.03)
        g.add(wf)
        const win = new THREE.Mesh(new THREE.BoxGeometry(1.70, 1.48, 0.20), matLatticeWin)
        win.position.set(wx, 1.0 + h * 0.56, d * 0.5 + 0.09)
        g.add(win)
      }
    }

    // Sweeping Oversized Pagoda Roof (Double-tier for Grand Hall!)
    const addRoofTier = (rw, rd, rh, ry) => {
      const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(rw, rd) * 0.78, rh, 4), matRoof)
      roof.rotation.y = Math.PI * 0.25
      roof.scale.set(rw / Math.max(rw, rd), 1, rd / Math.max(rw, rd))
      roof.position.y = ry
      roof.castShadow = true; roof.receiveShadow = true
      g.add(roof)
      const ridge = new THREE.Mesh(new THREE.BoxGeometry(rw * 0.54, 0.28, 0.34), matGoldTrim)
      ridge.position.y = ry + rh * 0.48
      g.add(ridge)
    }
    addRoofTier(w + 3.8, d + 3.8, grand ? 3.8 : 2.9, 1.0 + h + (grand ? 1.8 : 1.35))
    if (grand) {
      const upper = new THREE.Mesh(new THREE.BoxGeometry(w * 0.64, 2.8, d * 0.62), matWall)
      upper.position.y = 1.0 + h + 3.0; upper.castShadow = true
      g.add(upper)
      const upperWin = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.25, 0.20), matLatticeWin)
      upperWin.position.set(0, 1.0 + h + 3.0, d * 0.31 + 0.06)
      g.add(upperWin)
      addRoofTier(w * 0.84 + 2.6, d * 0.84 + 2.6, 3.2, 1.0 + h + 5.7)
    }
    if (watchtower) {
      const plat = new THREE.Mesh(new THREE.BoxGeometry(w + 1.4, 0.45, d + 1.4), matStone)
      plat.position.y = 1.0 + h + 0.2; g.add(plat)
    }

    // Hanging Ribbed Vermilion-Gold Song Palace Lanterns at Front Eaves
    for (const sx of [-1, 1]) {
      const lan = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), matLantern)
      lan.scale.set(0.92, 1.22, 0.92)
      lan.position.set(sx * (w * 0.46), 1.0 + h - 0.35, d * 0.5 + 0.92)
      g.add(lan)
    }

    scene.add(g)
    colliders.push({ x: bx, z: bz, r: Math.max(w, d) * 0.56 })
    return g
  }

  // Helper: Handcrafted Hearth Bonfire (Faceted Stone Pit + Crossed Charred Logs + Soft Painterly Flames + Embers!)
  const matCharLog = new THREE.MeshStandardMaterial({ color: '#2b1b12', roughness: 0.94 })
  const matEmberBed = new THREE.MeshStandardMaterial({ color: '#38120a', emissive: '#e64212', emissiveIntensity: 1.15, roughness: 0.9 })
  const matFirePlane = new THREE.MeshBasicMaterial({
    map: texFireSprite, transparent: true, opacity: 0.94,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  })
  const matSpark = new THREE.MeshBasicMaterial({ color: '#ffd46a', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })

  function addBonfire(fx, fz, withLight = true) {
    const fy = getWowTerrainHeight(fx, fz)
    const g = new THREE.Group()
    g.position.set(fx, fy, fz)

    // Irregular ring of 10 faceted hearth stones
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + (i % 2) * 0.12
      const r = 1.26 + ((i * 7) % 3) * 0.08
      const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32 + (i % 3) * 0.06, 0), matStone)
      st.position.set(Math.cos(a) * r, 0.18, Math.sin(a) * r)
      st.scale.set(1.15, 0.72, 1.0)
      st.rotation.set(i * 0.7, a, i * 0.4)
      st.castShadow = true; st.receiveShadow = true
      g.add(st)
    }

    // Glowing coal ember pit bed + 5 crossed firewood timber logs
    const emberBed = new THREE.Mesh(new THREE.CircleGeometry(1.08, 14), matEmberBed)
    emberBed.rotation.x = -Math.PI * 0.5; emberBed.position.y = 0.08
    g.add(emberBed)
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.3
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 1.55, 7), matCharLog)
      log.position.set(Math.cos(a) * 0.38, 0.34, Math.sin(a) * 0.38)
      log.rotation.set(Math.sin(a) * 0.85, a, -Math.cos(a) * 0.85)
      log.castShadow = true
      g.add(log)
    }

    // 3 Intersecting Soft Painterly Flame Planes (organic flickering glow!)
    const flames = []
    for (let k = 0; k < 3; k++) {
      const fm = new THREE.Mesh(new THREE.PlaneGeometry(1.75 - k * 0.18, 2.35 - k * 0.15), matFirePlane)
      fm.position.y = 1.12
      fm.rotation.y = (k / 3) * Math.PI
      g.add(fm)
      flames.push(fm)
    }

    // 6 Rising Glowing Ember Sparks
    const sparks = []
    for (let k = 0; k < 6; k++) {
      const sp = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.14), matSpark)
      g.add(sp)
      sparks.push({ mesh: sp, phase: k * 1.15, rad: 0.25 + (k % 3) * 0.18 })
    }

    let pl = null
    if (withLight) {
      pl = new THREE.PointLight('#ff9a3c', 18, 28, 1.35)
      pl.position.set(0, 2.5, 0)
      g.add(pl)
    }
    scene.add(g)
    colliders.push({ x: fx, z: fz, r: 1.52 })
    animatedProps.push({
      update(t) {
        flames.forEach((fm, idx) => {
          const sY = 0.92 + Math.sin(t * (8.5 + idx * 1.9) + fx + idx) * 0.16
          const sX = 0.94 + Math.cos(t * (6.2 + idx * 1.4) + fz) * 0.10
          fm.scale.set(sX, sY, 1)
          fm.rotation.y = (idx / 3) * Math.PI + Math.sin(t * 2.2 + idx) * 0.18
        })
        for (const s of sparks) {
          const p = (t * 0.65 + s.phase) % 1
          const ang = t * 2.1 + s.phase * 4
          s.mesh.position.set(Math.cos(ang) * s.rad * (1 + p * 0.8), 0.75 + p * 2.5, Math.sin(ang) * s.rad * (1 + p * 0.8))
          s.mesh.scale.setScalar(1.1 - p * 0.8)
        }
        if (pl) pl.intensity = 16.5 + Math.sin(t * 10.5 + fx) * 2.6
      },
    })
  }

  // Helper: Fluttering Red-Gold Liangshan War Banner
  function addWarBanner(bx, bz, color = '#b8241c') {
    const by = getWowTerrainHeight(bx, bz)
    const g = new THREE.Group()
    g.position.set(bx, by, bz)
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.10, 6.4, 6), matPillar)
    pole.position.y = 3.2; pole.castShadow = true; g.add(pole)
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.12, 0.12), matGoldTrim)
    bar.position.set(0.65, 5.8, 0); g.add(bar)
    const cloth = new THREE.Mesh(
      new THREE.PlaneGeometry(1.3, 3.0, 2, 4),
      new THREE.MeshStandardMaterial({ color, roughness: 0.72, side: THREE.DoubleSide }),
    )
    cloth.position.set(0.65, 4.25, 0); cloth.castShadow = true; g.add(cloth)
    scene.add(g)
    animatedProps.push({
      update(t) { cloth.rotation.y = Math.sin(t * 3.2 + bx * 0.3) * 0.24 },
    })
  }

  // Helper: Lush Layered WoW Snow-Laden Pine Tree (4 staggered organic evergreen tiers + snow clumps!)
  const matTrunk = new THREE.MeshStandardMaterial({ color: '#462e1e', roughness: 0.9 })
  const matPineDark = new THREE.MeshStandardMaterial({ color: '#214836', roughness: 0.80 })
  const matPineMid = new THREE.MeshStandardMaterial({ color: '#2e6049', roughness: 0.78 })
  const matSnowCap = new THREE.MeshStandardMaterial({ color: '#ebf3fc', roughness: 0.68 })
  const matRock = new THREE.MeshStandardMaterial({ color: '#5c6672', roughness: 0.88 })

  function addPineTree(tx, tz, sc = 1.0) {
    const ty = getWowTerrainHeight(tx, tz)
    if (ty < 0.2) return
    const g = new THREE.Group()
    g.position.set(tx, ty, tz)
    g.scale.setScalar(sc)
    g.rotation.y = tx * 0.7 + tz * 0.5
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.42, 2.8, 7), matTrunk)
    trunk.position.y = 1.4; trunk.castShadow = true; g.add(trunk)
    const tiers = [
      [2.85, 2.4, 2.8, matPineDark, 0.0],
      [2.35, 2.3, 4.3, matPineMid, 0.42],
      [1.82, 2.15, 5.7, matPineDark, 0.85],
      [1.18, 1.95, 7.0, matPineMid, 1.25],
    ]
    for (const [r, h, y, m, rot] of tiers) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 8), m)
      cone.position.y = y; cone.rotation.y = rot
      cone.castShadow = true; cone.receiveShadow = true
      g.add(cone)
      const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.80, h * 0.48, 8), matSnowCap)
      cap.position.y = y + h * 0.26; cap.rotation.y = rot + 0.2
      g.add(cap)
    }
    scene.add(g)
    colliders.push({ x: tx, z: tz, r: 0.75 * sc })
  }

  function addAlpineBoulder(rx, rz, sc = 1.0) {
    const ry = getWowTerrainHeight(rx, rz)
    const mesh = new THREE.Mesh(new THREE.DodecahedronGeometry(1.45 * sc, 0), matRock)
    mesh.position.set(rx, ry + 0.6 * sc, rz)
    mesh.scale.set(1.25, 0.78, 1.05)
    mesh.rotation.set(rx * 0.3, rz * 0.5, 0.2)
    mesh.castShadow = true; mesh.receiveShadow = true
    scene.add(mesh)
    colliders.push({ x: rx, z: rz, r: 1.45 * sc })
  }

  // ===== ZONE 1: 水泊梁山 · 聚义大寨（安全主城区） =====
  addSongBuilding(0, -15, 13.5, 8.6, 5.2, 0, { grand: true }) // 聚义忠义堂 (Grand Double-Roof Hall!)
  addSongBuilding(-17, -4, 7.2, 5.8, 3.6, Math.PI * 0.38) // 汤隆铁匠炉
  addSongBuilding(17, -3, 7.8, 5.8, 3.6, -Math.PI * 0.38) // 朱贵酒肆
  addSongBuilding(-14, 15, 6.2, 5.0, 3.2, Math.PI * 0.18) // 梁山难民营暖棚
  addBonfire(0, 2, true)
  addWarBanner(-7.2, -9.5)
  addWarBanner(7.2, -9.5)
  addWarBanner(-5.5, 14.5)
  addWarBanner(5.5, 14.5)

  // ===== ZONE 2: 东岭雪松道 · 二龙山哨营 =====
  addSongBuilding(80, -24, 9.2, 6.4, 4.0, -Math.PI * 0.18) // 二龙山前哨寨屋
  addBonfire(73, -16, true)
  addWarBanner(70, -21, '#c8681c')
  addWarBanner(84, -15, '#c8681c')

  // ===== ZONE 3: 沧州草料场 · 山神古庙（北疆雪原战区） =====
  addSongBuilding(-22, -96, 12.2, 7.4, 4.6, 0.12, { grand: true }) // 山神古庙 / 官仓主殿
  addSongBuilding(-36, -80, 6.6, 5.6, 3.6, 0.6) // 官仓粮库
  addSongBuilding(-4, -76, 4.4, 4.4, 6.8, 0, { watchtower: true }) // 官军箭楼哨塔
  addBonfire(-18, -82, true)
  addWarBanner(-14, -90, '#2a4678')
  addWarBanner(-28, -90, '#2a4678')

  // ===== ZONE 4: 黄泥冈峡谷 · 生辰纲险道（南坡首领区） =====
  addSongBuilding(28, 96, 10.6, 6.8, 4.2, Math.PI, { grand: false }) // 松林官道驿亭
  addSongBuilding(10, 82, 4.2, 4.2, 6.4, 0, { watchtower: true })
  addBonfire(24, 84, true)
  addWarBanner(19, 90, '#96681e')
  addWarBanner(32, 90, '#96681e')

  // Scatter 130 Lush Stylized WoW Pines & 42 Faceted Alpine Boulders (keeping roads & arenas 100% clear!)
  let seed = 42
  const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 }
  for (let i = 0; i < 155; i++) {
    const px = (rand() - 0.5) * 238
    const pz = (rand() - 0.5) * 238
    if (Math.hypot(px, pz) < 30) continue
    if (Math.hypot(px - 76, pz + 18) < 18) continue
    if (Math.hypot(px + 20, pz + 84) < 22) continue
    if (Math.hypot(px - 24, pz - 84) < 22) continue
    if (getWowRoadDist(px, pz) < 7.2) continue
    addPineTree(px, pz, 0.85 + rand() * 0.72)
  }
  for (let i = 0; i < 48; i++) {
    const rx = (rand() - 0.5) * 230
    const rz = (rand() - 0.5) * 230
    if (Math.hypot(rx, rz) < 32 || getWowRoadDist(rx, rz) < 8.0) continue
    if (Math.hypot(rx + 20, rz + 84) < 20 || Math.hypot(rx - 24, rz - 84) < 20) continue
    addAlpineBoulder(rx, rz, 0.8 + rand() * 1.1)
  }

  // Sparkling Interactive Treasure Chests across the open world!
  const chestSpots = [
    { id: 'chest_cangzhou', name: '沧州官仓军饷箱', x: -31, z: -83, itemId: 'wolf_pauldrons', silver: 85 },
    { id: 'chest_erlong', name: '二龙山盟约宝箱', x: 83, z: -12, itemId: 'bronze_tally', silver: 110 },
    { id: 'chest_huangni', name: '生辰纲御赐金匣', x: 24, z: 91, itemId: 'birthday_seal', silver: 220 },
  ]
  for (const cs of chestSpots) {
    const cy = getWowTerrainHeight(cs.x, cs.z)
    const cg = new THREE.Group()
    cg.position.set(cs.x, cy, cs.z)
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.92, 0.92), new THREE.MeshStandardMaterial({ color: '#6b3e1e', roughness: 0.65 }))
    box.position.y = 0.46; box.castShadow = true; cg.add(box)
    const band = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.18, 0.98), matGoldTrim)
    band.position.y = 0.72; cg.add(band)
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.55, 5.2, 10, 1, true),
      new THREE.MeshBasicMaterial({ color: '#ffe078', transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    )
    beam.position.y = 2.6
    cg.add(beam)
    scene.add(cg)
    lootChests.push({ ...cs, y: cy, opened: false, mesh: cg, beam })
  }

  // Gentle Atmospheric Drifting Snow Flurries
  const snowCount = 700
  const snowPos = new Float32Array(snowCount * 3)
  for (let i = 0; i < snowCount; i++) {
    snowPos[i * 3] = (Math.random() - 0.5) * 90
    snowPos[i * 3 + 1] = Math.random() * 34
    snowPos[i * 3 + 2] = (Math.random() - 0.5) * 90
  }
  const snowGeo = new THREE.BufferGeometry()
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3))
  const snowPts = new THREE.Points(
    snowGeo,
    new THREE.PointsMaterial({ color: '#eef5ff', size: 0.28, transparent: true, opacity: 0.72, depthWrite: false }),
  )
  scene.add(snowPts)

  function resolveCollision(nx, nz, radius = 0.6) {
    let x = THREE.MathUtils.clamp(nx, -118, 118)
    let z = THREE.MathUtils.clamp(nz, -118, 118)
    for (const c of colliders) {
      const dx = x - c.x, dz = z - c.z
      const minD = c.r + radius
      const d2 = dx * dx + dz * dz
      if (d2 < minD * minD && d2 > 1e-6) {
        const d = Math.sqrt(d2)
        x = c.x + (dx / d) * minD
        z = c.z + (dz / d) * minD
      }
    }
    return { x, z }
  }

  return {
    skyMat,
    skyDome,
    lootChests,
    resolveCollision,
    getHeight: getWowTerrainHeight,
    update(dt, time, heroPos) {
      for (const p of animatedProps) p.update(time)
      skyDome.position.set(heroPos.x, 0, heroPos.z)
      // Wrap drifting snow particles smoothly around hero
      const arr = snowGeo.attributes.position.array
      for (let i = 0; i < snowCount; i++) {
        arr[i * 3] += Math.sin(time * 0.7 + i) * dt * 0.65
        arr[i * 3 + 1] -= dt * (2.4 + (i % 5) * 0.35)
        arr[i * 3 + 2] += dt * 0.45
        if (arr[i * 3 + 1] < 0) arr[i * 3 + 1] = 32
        const dx = arr[i * 3] - heroPos.x
        const dz = arr[i * 3 + 2] - heroPos.z
        if (dx > 45) arr[i * 3] -= 90
        else if (dx < -45) arr[i * 3] += 90
        if (dz > 45) arr[i * 3 + 2] -= 90
        else if (dz < -45) arr[i * 3 + 2] += 90
      }
      snowGeo.attributes.position.needsUpdate = true
      for (const ch of lootChests) {
        if (ch.beam) {
          ch.beam.visible = !ch.opened
          ch.beam.rotation.y = time * 1.4
        }
      }
    },
  }
}
