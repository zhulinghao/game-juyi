import * as THREE from 'three'
import { fbm2, mulberry32 } from './config.js'
import { createPixelMaterial } from './pixelMaterial.js'
import {
  createWorldMaterials,
  buildWinterTree,
  buildBoulder,
  buildHearthBrazier,
  buildRedLanternPost,
  buildEnterableBuilding,
  buildDepthWaterDisk,
  buildFloatingIceFloe,
} from './world.js'
import { buildEncounterNpc } from './character.js'

/**
 * 【梁山鬼市 · 暗坊】—— 紧邻水泊梁山东坡的独立 3D 安全交易场所
 * - 雪夜水湾乌篷船码头（完整复用 Voronoi 岸冰 + 破碎灯影水体 + 3D 浮冰冰排）
 * - 三位专职黑市摊主（销赃估价 / 军械奇物 / 建材酒肉），走近按 [E] 或点 3D 飞签直达交易
 * - 南坡石阶归寨牌坊：走近按 [E] 即刻返归 3D 梁山聚义寨
 */
export const BLACK_MARKET_WORLD = {
  size: 84,
  half: 34,
  waterY: -0.35,
  spawn: new THREE.Vector3(0, 0, 7.2),
  returnGate: { x: 0, z: 22.8, radius: 4.8, name: '归寨石阶 · 回梁山聚义寨' },
  lagoonCenter: new THREE.Vector3(0, 0, -24.5),
  vendors: [
    {
      id: 'fence',
      name: '朱贵 · 奇珍销赃',
      short: '奇珍销赃',
      sub: '估价收宝',
      npcName: '旱地忽律 · 朱贵',
      npcStyle: 'scout',
      x: 0,
      z: -8.6,
      facing: 0,
      accent: '#f0c464',
    },
    {
      id: 'armory',
      name: '鬼面张 · 军械奇物',
      short: '军械奇物',
      sub: '奇物兵刃',
      npcName: '黑市军械贩 · 鬼面张',
      npcStyle: 'innkeeper',
      x: 13.8,
      z: 2.2,
      facing: -Math.PI * 0.55,
      accent: '#7de6c8',
    },
    {
      id: 'provisions',
      name: '老马 · 建材酒肉',
      short: '建材酒肉',
      sub: '建材补给',
      npcName: '雪夜行商 · 货郎老马',
      npcStyle: 'merchant',
      x: -13.8,
      z: 2.2,
      facing: Math.PI * 0.55,
      accent: '#f0a668',
    },
  ],
}

export function getBlackMarketTerrainHeight(x, z) {
  let h = (fbm2(x * 0.04 + 6.3, z * 0.04 + 2.7, 3) - 0.5) * 0.9
  // Flat stone market courtyard
  const distPlaza = Math.hypot(x, z - 2.0)
  if (distPlaza < 22) {
    const f = Math.min(1, (22 - distPlaza) / 6.5)
    h = h * (1 - f) + 0.14 * f
  }
  // Mountain cliff walls around East/West/South edges
  const sideEdge = Math.max(Math.abs(x) - 27, z - 27, 0)
  h += Math.min(sideEdge * 0.48, 4.4)

  // Northern smuggler lagoon basin (z < -13)
  if (z < -12.5) {
    const dip = Math.min(1, (-12.5 - z) / 5.2)
    h = h * (1 - dip) + (-1.35) * dip
  }
  // Stone jetty extending into the lagoon for smuggler sampan
  if (Math.abs(x - 0) < 3.1 && z < -11.5 && z > -18.5) {
    h = Math.max(h, 0.12)
  }
  return h
}

function getMarketPathDist(x, z) {
  const segs = [
    [[0, 25], [0, -14]],
    [[-15, 2.2], [15, 2.2]],
    [[-12, 2.2], [0, -7.5]],
    [[12, 2.2], [0, -7.5]],
  ]
  let best = 999
  for (const [a, b] of segs) {
    const vx = b[0] - a[0], vz = b[1] - a[1]
    const wx = x - a[0], wz = z - a[1]
    const l2 = vx * vx + vz * vz
    const t = l2 > 0.001 ? Math.max(0, Math.min(1, (wx * vx + wz * vz) / l2)) : 0
    const d = Math.hypot(x - (a[0] + vx * t), z - (a[1] + vz * t))
    if (d < best) best = d
  }
  return best
}

function buildGhostLanternPost(mats, globalUniforms, height = 3.05) {
  const g = new THREE.Group()
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.085, height, 6), mats.wood)
  pole.position.y = height * 0.5; g.add(pole)
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.08, 0.08), mats.wood)
  arm.position.set(0.32, height - 0.16, 0); g.add(arm)
  const pivot = new THREE.Group()
  pivot.position.set(0.60, height - 0.22, 0)
  const ghostMat = createPixelMaterial(globalUniforms, {
    color: '#6ce2c4',
    emissive: '#34d4b0',
    emissiveIntensity: 1.55,
    edgeProfile: 0.25,
    receiveShadow: 0.0,
  })
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.42, 6), ghostMat)
  lamp.position.y = -0.25; pivot.add(lamp)
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.14, 6), mats.roof)
  cap.position.y = -0.02; pivot.add(cap)
  g.add(pivot)
  return { group: g, lanternPivot: pivot, isGhost: true }
}

export function buildBlackMarketWorld(scene, globalUniforms, textures) {
  const rng = mulberry32(7331)
  const mats = createWorldMaterials(globalUniforms, textures)
  const colliders = []
  const boxColliders = []
  const buildings = []
  const hearths = []
  const lanterns = []
  const waterMeshes = []
  const iceFloes = []
  const boats = []
  const treeSpots = []
  const rockSpots = []
  const vendorNpcs = []

  // 1. 84x84 Snowy River-Cove Terrain
  const segs = 76
  const tGeo = new THREE.PlaneGeometry(BLACK_MARKET_WORLD.size, BLACK_MARKET_WORLD.size, segs, segs)
  tGeo.rotateX(-Math.PI / 2)
  const pos = tGeo.attributes.position
  const cols = new Float32Array(pos.count * 3)
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i)
    pos.setY(i, getBlackMarketTerrainHeight(x, z))
    const dPath = getMarketPathDist(x, z)
    const dCenter = Math.hypot(x, z - 1.5)
    const stoneW = Math.max(
      dCenter < 10.5 ? Math.min(1, (10.5 - dCenter) / 2.6) : 0,
      Math.max(0, Math.min(1, 1 - (dPath - 1.6) / 2.2)) * 0.85,
    )
    const dirtW = Math.max(0, Math.min(1, 1 - (dPath - 2.4) / 3.0))
    const shoreW = z < -11.0 ? Math.min(1, (-11.0 - z) / 3.2) : 0
    cols[i * 3] = dirtW; cols[i * 3 + 1] = stoneW; cols[i * 3 + 2] = shoreW
  }
  tGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3))
  tGeo.computeVertexNormals()
  scene.add(new THREE.Mesh(tGeo, mats.terrain))

  // 2. Frozen Smuggler Cove Lagoon with Voronoi Shore Ice + 3D Floating Ice Floes!
  const lagoonGeo = new THREE.PlaneGeometry(BLACK_MARKET_WORLD.size, 32, 72, 30)
  lagoonGeo.rotateX(-Math.PI / 2)
  const lPos = lagoonGeo.attributes.position
  const lShore = new Float32Array(lPos.count)
  for (let i = 0; i < lPos.count; i++) {
    const wx = lPos.getX(i), wz = lPos.getZ(i) - 27.0
    const depth = BLACK_MARKET_WORLD.waterY - getBlackMarketTerrainHeight(wx, wz)
    lShore[i] = THREE.MathUtils.clamp(1.0 - depth / 0.92, 0.0, 1.0)
  }
  lagoonGeo.setAttribute('aShore', new THREE.BufferAttribute(lShore, 1))
  const lagoonMesh = new THREE.Mesh(lagoonGeo, mats.water)
  lagoonMesh.position.set(0, BLACK_MARKET_WORLD.waterY, -27.0)
  scene.add(lagoonMesh)
  waterMeshes.push(lagoonMesh)

  for (const [fx, fz, fr, sd] of [
    [-12.5, -18.5, 1.45, 801], [-6.8, -22.2, 1.15, 802], [7.2, -20.6, 1.55, 803],
    [13.4, -17.8, 1.25, 804], [-17.5, -24.0, 1.65, 805], [16.5, -24.8, 1.42, 806],
    [2.5, -25.2, 1.20, 807],
  ]) {
    const floe = buildFloatingIceFloe(mats.ice, fr, sd)
    floe.position.set(fx, BLACK_MARKET_WORLD.waterY, fz)
    floe.rotation.y = (sd * 1.17) % (Math.PI * 2)
    scene.add(floe)
    iceFloes.push({ mesh: floe, baseY: BLACK_MARKET_WORLD.waterY, phase: sd * 0.43 })
  }

  // Timber Smuggler Pier & Bobbing Covered Sampan Boat
  const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.24, 6.8), mats.wood)
  pierDeck.position.set(0, 0.16, -15.4); scene.add(pierDeck)
  for (const px of [-1.95, 1.95]) {
    for (const pz of [-12.6, -15.4, -18.2]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.45, 6), mats.wood)
      post.position.set(px, -0.1, pz); scene.add(post)
    }
  }
  const boat = new THREE.Group()
  const hull = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.42, 4.2), mats.wood)
  hull.position.y = 0.08; boat.add(hull)
  const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.85, 2.2, 7, 1, false, 0, Math.PI), mats.roof)
  canopy.rotation.z = Math.PI * 0.5; canopy.rotation.y = Math.PI * 0.5; canopy.position.set(0, 0.34, 0.15); boat.add(canopy)
  const bLamp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 6), mats.lanternGlow)
  bLamp.position.set(0, 0.72, -1.65); boat.add(bLamp)
  boat.position.set(3.5, BLACK_MARKET_WORLD.waterY + 0.12, -19.2)
  boat.rotation.y = 0.45
  scene.add(boat)
  boats.push({ mesh: boat, baseY: BLACK_MARKET_WORLD.waterY + 0.12, phase: 1.2 })

  // 3. Central Stone Fire-Pit Plaza (warm gathering glow amidst cold misty cove)
  const cFire = buildHearthBrazier(mats, 1.28, true)
  const cY = getBlackMarketTerrainHeight(0, 2.2)
  cFire.group.position.set(0, cY, 2.2)
  scene.add(cFire.group)
  colliders.push({ x: 0, z: 2.2, r: 1.05 })
  hearths.push({ x: 0, y: cY + 0.9, z: 2.2, scale: 1.28, lit: true, ...cFire })

  // 4. North Main Waterfront Pavilion — 朱贵 · 奇珍销赃暗堂 (z = -10.4)
  buildEnterableBuilding({
    scene, globalUniforms, textures, mats, boxColliders, buildings,
    name: '鬼市暗堂 · 朱贵估价处',
    cx: 0, cz: -10.2, w: 10.6, d: 6.4, wallH: 3.15, doorSide: 'south', doorW: 3.4,
    wallMat: mats.shrineWall, floorMat: mats.woodFloor, roofColor: '#364458',
    withWineBanner: true, isTemple: true,
    customHeightFn: getBlackMarketTerrainHeight,
  })
  const fDesk = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.92, 0.76), mats.crimsonWood)
  fDesk.position.set(0, getBlackMarketTerrainHeight(0, -9.6) + 0.66, -9.8); scene.add(fDesk)
  const fScale = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.34, 0.32), mats.gold)
  fScale.position.set(-0.9, getBlackMarketTerrainHeight(0, -9.6) + 1.25, -9.8); scene.add(fScale)
  const fBox = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.42, 0.48), mats.bronze)
  fBox.position.set(1.0, getBlackMarketTerrainHeight(0, -9.6) + 1.28, -9.8); scene.add(fBox)

  // 5. East Black-Market Armory Booth — 鬼面张 · 军械奇物 (x = 16.0, z = 2.2)
  function buildVendorStall(cx, cz, faceDir, isArmory) {
    const sy = getBlackMarketTerrainHeight(cx, cz)
    const sg = new THREE.Group()
    sg.position.set(cx, sy, cz)
    sg.rotation.y = faceDir
    const floor = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.22, 4.4), mats.darkStone)
    floor.position.y = 0.11; sg.add(floor)
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(5.4, 2.7, 0.28), isArmory ? mats.stone : mats.wood)
    backWall.position.set(0, 1.45, -1.95); sg.add(backWall)
    for (const px of [-2.45, 2.45]) {
      for (const pz of [-1.85, 1.85]) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.9, 0.22), isArmory ? mats.crimsonWood : mats.wood)
        p.position.set(px, 1.52, pz); sg.add(p)
      }
    }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.26, 5.2), mats.roof)
    roof.position.set(0, 3.05, 0.1); roof.rotation.x = 0.10; sg.add(roof)
    const counter = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.92, 0.72), isArmory ? mats.crimsonWood : mats.plainWood)
    counter.position.set(0, 0.62, 1.05); sg.add(counter)

    if (isArmory) {
      // Weapon rack & firebomb crate props
      const rack = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.55, 0.26), mats.wood)
      rack.position.set(0, 1.0, -1.45); sg.add(rack)
      for (const bx of [-0.9, 0, 0.9]) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.10, 1.25, 0.06), mats.gold)
        blade.position.set(bx, 1.15, -1.28); blade.rotation.z = 0.12; sg.add(blade)
      }
      const crate = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.72, 0.78), mats.bronze)
      crate.position.set(1.85, 0.56, 0.0); sg.add(crate)
    } else {
      // Timber logs, iron ingot crate, wine jars & grain sacks
      const logs = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.62, 0.85), mats.plainWood)
      logs.position.set(-1.35, 0.52, -0.75); sg.add(logs)
      const sack = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.68, 0.82), mats.gold)
      sack.position.set(1.15, 0.55, -0.82); sg.add(sack)
      for (const jx of [-0.6, 0.1, 0.75]) {
        const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.24, 0.52, 7), mats.porcelain)
        jar.position.set(jx, 1.32, 1.05); sg.add(jar)
      }
    }
    scene.add(sg)
    boxColliders.push({ minX: cx - 2.6, maxX: cx + 2.6, minZ: cz - 2.6, maxZ: cz + 2.6 })
  }
  buildVendorStall(16.6, 2.2, -Math.PI * 0.5, true)
  buildVendorStall(-16.6, 2.2, Math.PI * 0.5, false)

  // Warm braziers outside both booths
  for (const [hx, hz] of [[11.6, 5.4], [-11.6, 5.4], [-4.6, -5.2], [4.6, -5.2]]) {
    const h = buildHearthBrazier(mats, 0.92, true)
    const hy = getBlackMarketTerrainHeight(hx, hz)
    h.group.position.set(hx, hy, hz)
    scene.add(h.group)
    colliders.push({ x: hx, z: hz, r: 0.72 })
    hearths.push({ x: hx, y: hy + 0.7, z: hz, scale: 0.92, lit: true, ...h })
  }

  // Signature Mix of Crimson & Eerie Jade-Ghost Market Lanterns!
  const lanternSpecs = [
    [-4.8, 17.5, true], [4.8, 17.5, true],
    [-6.2, 8.2, false], [6.2, 8.2, false],
    [-9.5, -2.5, true], [9.5, -2.5, true],
    [-3.2, -12.8, false], [3.2, -12.8, true],
    [-11.8, -0.8, false], [11.8, -0.8, false],
  ]
  for (const [lx, lz, isGhost] of lanternSpecs) {
    const ly = getBlackMarketTerrainHeight(lx, lz)
    const lp = isGhost ? buildGhostLanternPost(mats, globalUniforms, 3.15) : buildRedLanternPost(mats, 3.1)
    lp.group.position.set(lx, ly, lz)
    scene.add(lp.group)
    lanterns.push({ x: lx, y: ly + 2.55, z: lz, pivot: lp.lanternPivot, isGhost })
  }

  // 6. South Stone Archway Return Gate (回梁山聚义寨, z = 22.8)
  const rg = BLACK_MARKET_WORLD.returnGate
  const rgY = getBlackMarketTerrainHeight(rg.x, rg.z)
  const gateG = new THREE.Group(); gateG.position.set(rg.x, rgY, rg.z)
  for (const sx of [-3.6, 3.6]) {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(1.7, 4.1, 1.7), mats.stone)
    pil.position.set(sx, 2.05, 0); gateG.add(pil)
    const cap = new THREE.Mesh(new THREE.ConeGeometry(1.55, 1.15, 4), mats.roof)
    cap.position.set(sx, 4.65, 0); cap.rotation.y = Math.PI * 0.25; gateG.add(cap)
    boxColliders.push({ minX: rg.x + sx - 0.9, maxX: rg.x + sx + 0.9, minZ: rg.z - 0.9, maxZ: rg.z + 0.9 })
  }
  const gBeam = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.48, 0.68), mats.crimsonWood)
  gBeam.position.set(0, 3.9, 0); gateG.add(gBeam)
  const gRoof = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.28, 1.65), mats.roof)
  gRoof.position.set(0, 4.44, 0); gateG.add(gRoof)
  const gPlaque = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.64, 0.20), mats.gold)
  gPlaque.position.set(0, 3.86, -0.38); gateG.add(gPlaque)
  scene.add(gateG)

  // Spawn 3D Vendor NPCs standing right at their booths!
  for (const v of BLACK_MARKET_WORLD.vendors) {
    const npcObj = buildEncounterNpc(scene, globalUniforms, {
      id: `bm_${v.id}`,
      npcName: v.npcName,
      npcStyle: v.npcStyle,
      x: v.x,
      z: v.z,
      yOffset: 0,
      facing: v.facing,
    }, getBlackMarketTerrainHeight)
    vendorNpcs.push({ spec: v, npcObj })
  }

  // 7. Snowy Pine Trees & Boulders framing the cove perimeter
  function isClearMarket(x, z) {
    if (Math.abs(x) > 33 || z > 31 || z < -11.5) return false
    if (Math.hypot(x, z - 2.0) < 13.5) return false
    if (getMarketPathDist(x, z) < 3.5) return false
    if (Math.hypot(x, z - (-10.2)) < 8.5) return false
    if (Math.hypot(x - 16.6, z - 2.2) < 6.5) return false
    if (Math.hypot(x + 16.6, z - 2.2) < 6.5) return false
    if (Math.hypot(x, z - 22.8) < 7.2) return false
    return true
  }

  let trees = 0
  for (let a = 0; a < 500 && trees < 46; a++) {
    const tx = (rng() - 0.5) * 66, tz = -10 + rng() * 40
    if (!isClearMarket(tx, tz)) continue
    let ov = false
    for (const c of colliders) if (Math.hypot(tx - c.x, tz - c.z) < 3.8) { ov = true; break }
    if (ov) continue
    const variant = rng() < 0.72 ? 'pine' : 'bare'
    const tree = buildWinterTree(mats.bark, mats.pineFoliage, mats.oakFoliage, 3.2 + rng() * 1.9, 1900 + a * 13, variant)
    tree.position.set(tx, getBlackMarketTerrainHeight(tx, tz) - 0.08, tz)
    tree.rotation.y = rng() * Math.PI * 2
    scene.add(tree)
    colliders.push({ x: tx, z: tz, r: 0.45 })
    treeSpots.push({ x: tx, z: tz, variant })
    trees++
  }

  let rocks = 0
  for (let a = 0; a < 180 && rocks < 16; a++) {
    const rx = (rng() - 0.5) * 64, rz = -11 + rng() * 38
    if (!isClearMarket(rx, rz)) continue
    const rad = 0.75 + rng() * 1.05
    const rock = buildBoulder(mats.boulder, rad, 2400 + a * 19)
    rock.position.set(rx, getBlackMarketTerrainHeight(rx, rz) - 0.08, rz)
    rock.rotation.y = rng() * Math.PI * 2
    scene.add(rock)
    colliders.push({ x: rx, z: rz, r: rad * 0.76 })
    rockSpots.push({ x: rx, z: rz, r: rad })
    rocks++
  }

  function isPointInShelter(x, z) {
    for (const b of buildings) {
      if (x > b.minX + 0.3 && x < b.maxX - 0.3 && z > b.minZ + 0.3 && z < b.maxZ - 0.3) return b.name
    }
    return null
  }

  function resolveCollision(x, z, radius) {
    let rx = Math.max(-BLACK_MARKET_WORLD.half, Math.min(BLACK_MARKET_WORLD.half, x))
    let rz = Math.max(-13.8, Math.min(26.2, z))
    // Keep out of lagoon unless on central pier
    if (rz < -12.6 && Math.abs(rx) > 2.0) rz = -12.6
    for (const c of colliders) {
      const dx = rx - c.x, dz = rz - c.z, d = Math.hypot(dx, dz), minD = c.r + radius
      if (d < minD && d > 0.0001) { const p = minD - d; rx += (dx / d) * p; rz += (dz / d) * p }
    }
    for (const b of boxColliders) {
      const cx = Math.max(b.minX, Math.min(rx, b.maxX)), cz = Math.max(b.minZ, Math.min(rz, b.maxZ))
      const dx = rx - cx, dz = rz - cz, d2 = dx * dx + dz * dz
      if (d2 < radius * radius) {
        if (d2 > 0.00001) { const d = Math.sqrt(d2); rx += (dx / d) * (radius - d); rz += (dz / d) * (radius - d) }
        else {
          const dl = Math.abs(rx - b.minX), dr = Math.abs(b.maxX - rx), dt = Math.abs(rz - b.minZ), db = Math.abs(b.maxZ - rz)
          const m = Math.min(dl, dr, dt, db)
          if (m === dl) rx = b.minX - radius; else if (m === dr) rx = b.maxX + radius; else if (m === dt) rz = b.minZ - radius; else rz = b.maxZ + radius
        }
      }
    }
    return { x: rx, z: rz }
  }

  function update(dt, time, mood, heroPos) {
    for (let i = 0; i < lanterns.length; i++) {
      lanterns[i].pivot.rotation.z = Math.sin(time * 2.3 + i * 1.4) * 0.14
    }
    for (let i = 0; i < boats.length; i++) {
      const b = boats[i]
      b.mesh.position.y = b.baseY + Math.sin(time * 1.6 + b.phase) * 0.06
      b.mesh.rotation.z = Math.sin(time * 1.2 + b.phase) * 0.035
    }
    for (let i = 0; i < iceFloes.length; i++) {
      const f = iceFloes[i]
      f.mesh.position.y = f.baseY + Math.sin(time * 1.25 + f.phase) * 0.028
      f.mesh.rotation.z = Math.sin(time * 0.9 + f.phase) * 0.022
    }
    for (const b of buildings) {
      const inside =
        heroPos.x > b.minX - 0.5 && heroPos.x < b.maxX + 0.5 &&
        heroPos.z > b.minZ - 0.5 && heroPos.z < b.maxZ + 1.4
      b.fade = THREE.MathUtils.lerp(b.fade, inside ? 1.0 : 0.0, Math.min(1, dt * 8.5))
      for (const m of b.roofMats) m.uniforms.uDitherFade.value = b.fade
    }

    // Dynamic 11-slot Point Light Pool (mix of warm braziers & jade ghost-market lanterns!)
    const candidates = []
    for (let i = 0; i < hearths.length; i++) {
      const h = hearths[i]
      const flicker = 1.0 + Math.sin(time * 10.2 + i * 2.1) * 0.08
      candidates.push({
        x: h.x, y: h.y + 0.9, z: h.z, dist: Math.hypot(h.x - heroPos.x, h.z - heroPos.z),
        r: 1.0, g: 0.48, b: 0.16, radius: 15.5 * h.scale,
        intensity: mood.fireLightIntensity * flicker * 1.05,
      })
    }
    for (let i = 0; i < lanterns.length; i++) {
      const l = lanterns[i]
      candidates.push({
        x: l.x, y: l.y, z: l.z, dist: Math.hypot(l.x - heroPos.x, l.z - heroPos.z),
        r: l.isGhost ? 0.30 : 1.0,
        g: l.isGhost ? 0.92 : 0.38,
        b: l.isGhost ? 0.78 : 0.16,
        radius: 11.5,
        intensity: (l.isGhost ? 2.55 : mood.lanternLightIntensity * 1.1) * (1.0 + Math.sin(time * 6.5 + i) * 0.06),
      })
    }
    candidates.sort((a, b) => a.dist - b.dist)
    const pPos = globalUniforms.uPointPos.value, pCol = globalUniforms.uPointColor.value, pPar = globalUniforms.uPointParams.value
    for (let i = 0; i < 11; i++) {
      if (i < candidates.length) {
        const c = candidates[i]
        pPos[i].set(c.x, c.y, c.z); pCol[i].setRGB(c.r, c.g, c.b); pPar[i].set(c.radius, c.intensity, 4.0, 0)
      } else {
        pPos[i].set(0, -100, 0); pCol[i].setRGB(0, 0, 0); pPar[i].set(1, 0, 4, 0)
      }
    }
  }

  return {
    isBlackMarket: true,
    treeSpots, rockSpots, waterMeshes, breakables: [],
    lootContainers: [], codeNotes: [], shopkeepers: [], shopZones: [],
    buildings, hearths, vendorNpcs,
    getTerrainHeight: getBlackMarketTerrainHeight,
    isPointInShelter,
    getWarmthBoostAt: () => 12.0,
    resolveCollision,
    update,
  }
}
