import * as THREE from 'three'
import { WORLD, fbm2, mulberry32 } from './config.js'
import { isWowArt } from './artStyle.js'
import { rollLoot } from './items.js'
import {
  createPixelMaterial,
  createTerrainMaterial,
  createFoliageMaterial,
  createPineMaterial,
  createGrassMaterial,
  createWaterMaterial,
  createIceMaterial,
  createFlameMaterial,
} from './pixelMaterial.js'

/**
 * Stamps per-vertex `aShore` (0 = deep water center, 1 = land shoreline) from real 3D lakebed height!
 */
export function stampWaterShoreAttr(geo, offsetX, offsetZ, waterY, heightFn) {
  const pos = geo.attributes.position
  const shore = new Float32Array(pos.count)
  for (let i = 0; i < pos.count; i++) {
    const wx = pos.getX(i) + offsetX
    const wz = pos.getZ(i) + offsetZ
    const depth = Math.max(0, waterY - heightFn(wx, wz))
    shore[i] = Math.max(0, Math.min(1, 1.0 - depth / 0.85))
  }
  geo.setAttribute('aShore', new THREE.BufferAttribute(shore, 1))
  return geo
}

/**
 * Builds a finely subdivided circular lake/lagoon mesh with accurate terrain-depth shoreline weights
 * (works automatically around outer banks, inner islands, and wooden piers!).
 */
export function buildDepthWaterDisk(radius, cx, cz, waterY, heightFn, rings = 10, segs = 36) {
  const positions = [0, 0, 0]
  const indices = []
  for (let r = 1; r <= rings; r++) {
    const rad = (r / rings) * radius
    for (let s = 0; s < segs; s++) {
      const a = (s / segs) * Math.PI * 2
      positions.push(Math.cos(a) * rad, 0, Math.sin(a) * rad)
    }
  }
  for (let s = 0; s < segs; s++) {
    const next = (s + 1) % segs
    indices.push(0, 1 + next, 1 + s)
  }
  for (let r = 1; r < rings; r++) {
    const ringA = 1 + (r - 1) * segs
    const ringB = 1 + r * segs
    for (let s = 0; s < segs; s++) {
      const next = (s + 1) % segs
      const a0 = ringA + s, a1 = ringA + next
      const b0 = ringB + s, b1 = ringB + next
      indices.push(a0, a1, b1, a0, b1, b0)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return stampWaterShoreAttr(geo, cx, cz, waterY, heightFn)
}

/**
 * Builds an irregular faceted 3D glacial ice floe slab (beveled translucent cyan rim + snow-crusted top).
 */
export function buildFloatingIceFloe(mats, radius = 1.15, thickness = 0.19, seed = 1) {
  const segs = 7 + (Math.abs(Math.floor(seed * 13)) % 3)
  const geo = new THREE.CylinderGeometry(radius * 0.84, radius * 1.06, thickness, segs, 1)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i)
    const r = Math.hypot(x, z)
    if (r > 0.05) {
      const ang = Math.atan2(z, x)
      // Natural broken-off polygonal glacier slab silhouette (no star-point spikes!)
      const jag = 0.85 + 0.16 * Math.sin(ang * 2.0 + seed * 3.1) + 0.11 * Math.cos(ang * 3.0 - seed * 2.1) + 0.06 * Math.sin(ang * 5.0 + seed)
      pos.setX(i, x * jag)
      pos.setZ(i, z * jag)
      if (y > 0) pos.setY(i, y + Math.sin(ang * 2.0 + seed) * 0.014)
    }
  }
  geo.computeVertexNormals()
  return new THREE.Mesh(geo, mats.ice)
}

function sampleCurve(ctrlPts, steps = 9) {
  const out = []
  for (let i = 0; i < ctrlPts.length - 1; i++) {
    const p0 = ctrlPts[Math.max(0, i - 1)]
    const p1 = ctrlPts[i]
    const p2 = ctrlPts[i + 1]
    const p3 = ctrlPts[Math.min(ctrlPts.length - 1, i + 2)]
    for (let s = 0; s < steps; s++) {
      const t = s / steps, t2 = t * t, t3 = t2 * t
      const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3)
      const z = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)
      out.push([x, z])
    }
  }
  out.push(ctrlPts[ctrlPts.length - 1])
  return out
}

// Organic Winding 240x240 Imperial Post Road & Back-Trail Network!
export const ROAD_POLYLINES = [
  // Main South -> North Spine: Spawn -> Outskirts -> Convoy -> Shrine
  sampleCurve([[-18, 96], [-24, 82], [-14, 52], [-6, 30], [2, 14], [22, -14], [42, -40], [60, -64]], 7),
  // West Loop: South Reed Ferry -> Outskirts -> Tavern -> Tax Vault -> Frozen Pond -> North Ferry
  sampleCurve([[-90, 76], [-56, 80], [-24, 82], [-48, 58], [-66, 36], [-62, 8], [-50, -18], [-60, -40], [-68, -62], [-78, -76], [-88, -88]], 6),
  // East Loop: Outskirts -> Granary -> Silk Pawnshop -> East Ridge Beacon -> Shrine
  sampleCurve([[-22, 82], [14, 78], [48, 74], [58, 48], [62, 20], [80, 0], [94, -20], [78, -44], [60, -66]], 6),
  // Central Crossroad: Tavern -> Convoy -> Silk Pawnshop
  sampleCurve([[-66, 36], [-32, 24], [2, 14], [32, 18], [62, 20]], 6),
  // Mid-North Heist Trail: Tax Vault -> Convoy -> East Ridge
  sampleCurve([[-50, -18], [-22, -4], [2, 14], [38, -6], [94, -20]], 6),
  // Far North Mountain Trail: Pond -> Tax Vault back-trail -> Shrine
  sampleCurve([[-68, -62], [-28, -56], [16, -62], [60, -66]], 6),
]

function distToSegment(px, pz, ax, az, bx, bz) {
  const vx = bx - ax, vz = bz - az
  const wx = px - ax, wz = pz - az
  const len2 = vx * vx + vz * vz
  const t = len2 > 0.0001 ? Math.max(0, Math.min(1, (wx * vx + wz * vz) / len2)) : 0
  return Math.hypot(px - (ax + vx * t), pz - (az + vz * t))
}

export function getRoadDistance(x, z) {
  let best = 999
  for (const poly of ROAD_POLYLINES) {
    for (let i = 0; i < poly.length - 1; i++) {
      const d = distToSegment(x, z, poly[i][0], poly[i][1], poly[i + 1][0], poly[i + 1][1])
      if (d < best) best = d
    }
  }
  return best
}

export function getTerrainHeight(x, z) {
  const pd = WORLD.pondCenter
  const fy = WORLD.ferryCenter

  // Expansive rolling northern winter steppe rising subtly toward NE mountain shrine
  let h = (fbm2(x * 0.022 + 3.2, z * 0.022 + 6.7, 3) - 0.48) * 2.5
  h += Math.max(0, (-z + x * 0.35) * 0.009)

  // Perimeter snow-capped cliffs bounding 240x240 valley
  const edgeDist = Math.max(Math.abs(x) - 108, Math.abs(z) - 107, 0)
  h += Math.min(edgeDist * 0.45, 5.2)

  // Smooth winding roads
  const dRoad = getRoadDistance(x, z)
  const roadBlend = Math.max(0, 1 - dRoad / 4.4)
  h = h * (1 - roadBlend * 0.72) + 0.14 * roadBlend * 0.72

  // Level architectural building pads across all 8 POIs & East Cliff Beacon
  for (const [cx, cz, r, targetH] of [
    [WORLD.outskirtsCenter.x, WORLD.outskirtsCenter.z, 17, 0.12],
    [WORLD.outskirtsCenter.x + 13, WORLD.outskirtsCenter.z - 5, 10, 0.12],
    [WORLD.granaryCenter.x, WORLD.granaryCenter.z, 18, 0.14],
    [WORLD.tavernCenter.x, WORLD.tavernCenter.z, 20, 0.15],
    [WORLD.convoyCenter.x, WORLD.convoyCenter.z, 15, 0.12],
    [WORLD.silkHouseCenter.x, WORLD.silkHouseCenter.z, 25, 0.22],
    [WORLD.taxVaultCenter.x, WORLD.taxVaultCenter.z, 26, 0.28],
    [WORLD.shrineCenter.x, WORLD.shrineCenter.z, 20, 0.92],
    [WORLD.beaconCenter.x, WORLD.beaconCenter.z, 12, 1.15],
  ]) {
    const d = Math.hypot(x - cx, z - cz)
    if (d < r) {
      const f = Math.min(1, (r - d) / 4.8)
      h = h * (1 - f) + targetH * f
    }
  }

  // Frozen Pond (-68, -62)
  const dPond = Math.hypot(x - pd.x, z - pd.z)
  if (dPond < 14.5) { const f = Math.min(1, (14.5 - dPond) / 4.0); h = h * (1 - f) + 0.02 * f }
  if (dPond < 10.6 && dPond > 4.2) { const dip = Math.min(1, Math.min(10.6 - dPond, dPond - 4.2) / 1.8); h = h * (1 - dip) + (-1.15) * dip }
  if (dPond <= 4.3) h = Math.max(h, 0.25)

  // North Ice Ferry Lagoon (-93.5, -93.5)
  const dRiver = Math.hypot(x - (fy.x - 5.5), z - (fy.z - 5.5))
  if (dRiver < 13.5) { const dip = Math.min(1, (13.5 - dRiver) / 3.8); h = h * (1 - dip) + (-1.2) * dip }
  if (Math.hypot(x - fy.x, z - fy.z) < 5.4) h = Math.max(h, 0.08)

  return h
}

function addVertexColorNoise(geo, baseHex, variance = 0.08, seed = 1) {
  const pos = geo.attributes.position
  const colors = new Float32Array(pos.count * 3)
  const base = new THREE.Color(baseHex)
  const c = new THREE.Color()
  const rng = mulberry32(seed)
  for (let i = 0; i < pos.count; i++) {
    c.copy(base).offsetHSL(0, 0, (rng() - 0.5) * 2 * variance)
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  return geo
}

export function buildBoulder(stoneMat, radius, seed) {
  const rng = mulberry32(seed)
  const g = new THREE.Group()
  function makeCrag(r, s) {
    const geo = new THREE.DodecahedronGeometry(r, 0)
    const pos = geo.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i)
      const qx = Math.round(vx * 20) * 0.05, qy = Math.round(vy * 20) * 0.05, qz = Math.round(vz * 20) * 0.05
      const n = fbm2(qx * 1.6 + s * 0.7, qz * 1.6 + qy * 1.1 + s * 0.3, 2)
      const sc = 0.72 + n * 0.54
      pos.setXYZ(i, vx * sc, (vy < -r * 0.15 ? vy * 0.5 : vy * 0.9) * sc, vz * sc)
    }
    geo.computeVertexNormals()
    addVertexColorNoise(geo, '#7c828c', 0.08, s)
    return new THREE.Mesh(geo, stoneMat)
  }
  const main = makeCrag(radius, seed)
  main.position.y = radius * 0.42
  g.add(main)
  for (let i = 0; i < 2; i++) {
    const sub = makeCrag(radius * (0.45 + rng() * 0.2), seed + i * 31)
    const a = rng() * Math.PI * 2
    sub.position.set(Math.cos(a) * radius * 0.6, radius * 0.24, Math.sin(a) * radius * 0.6)
    g.add(sub)
  }
  return g
}

function createMergedMeshBuilder() {
  const pos = []
  const uv = []
  const col = []
  const idx = []
  return {
    addVertex(x, y, z, u, v, r, g, b) {
      const vi = pos.length / 3
      pos.push(x, y, z)
      uv.push(u, v)
      col.push(r, g, b)
      return vi
    },
    addTri(a, b, c) {
      idx.push(a, b, c)
    },
    build(boundingRadius = 6.0, centerY = 3.0) {
      const geo = new THREE.BufferGeometry()
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
      geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
      geo.setIndex(idx)
      geo.computeVertexNormals()
      geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, centerY, 0), boundingRadius)
      return geo
    },
  }
}

/**
 * Append a continuous ring-strip with verified outward-CCW triangle winding.
 * ringStarts[r] is the starting vertex index of ring r (each ring has segCount + 1 verts).
 */
function stitchRings(builder, ringStarts, segCount) {
  const stride = segCount + 1
  for (let r = 0; r < ringStarts.length - 1; r++) {
    const r0 = ringStarts[r]
    const r1 = ringStarts[r + 1]
    for (let k = 0; k < segCount; k++) {
      const a = r0 + k
      const d = r0 + k + 1
      const b = r1 + k
      const c = r1 + k + 1
      // Outward + Upward normal for descending y & expanding radius
      builder.addTri(a, d, c)
      builder.addTri(a, c, b)
    }
  }
  return stride
}

/**
 * Sculpted Song-Ink 3D Pixel Tree:
 * - variant === 'pine': Iconic conical 5-6 tier drooping snow-pine (层叠雪松) with serrated 3D bough fronds + sculpted 3D snow mantles!
 * - other variants: Expressive bare gnarled winter trees with forked Song-ink twigs.
 */
export function buildWinterTree(barkMat, pineFoliageMat, oakFoliageMat, height, seed, variant = 'pine') {
  const rng = mulberry32(seed)
  const g = new THREE.Group()
  const isPine = variant === 'pine'

  // Flared root buttresses + slightly organic leaning trunk
  const rootFlare = new THREE.Mesh(
    new THREE.CylinderGeometry(isPine ? 0.25 : 0.32, (isPine ? 0.48 : 0.56) + rng() * 0.11, isPine ? 0.56 : 0.65, 6),
    barkMat,
  )
  rootFlare.position.y = 0.26
  g.add(rootFlare)

  const leanX = (rng() - 0.5) * (isPine ? 0.065 : 0.11)
  const leanZ = (rng() - 0.5) * (isPine ? 0.065 : 0.11)
  const trunkH = isPine ? height * 1.08 : height
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(isPine ? 0.055 : 0.055, (isPine ? 0.28 : 0.34) + rng() * 0.07, trunkH, 6),
    barkMat,
  )
  trunk.position.set(leanX * trunkH * 0.42, trunkH * 0.5, leanZ * trunkH * 0.42)
  trunk.rotation.set(leanZ * 0.72, 0, -leanX * 0.72)
  g.add(trunk)

  // Bare winter trees (all non-pines): gnarled forked Song-ink branches + crown twigs
  if (!isPine) {
    const branchCnt = 6
    for (let i = 0; i < branchCnt; i++) {
      const bLen = 1.45 + rng() * 0.78
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.125, bLen, 5), barkMat)
      const ang = (i / branchCnt) * Math.PI * 2 + rng() * 0.55
      const by = height * (0.48 + (i / branchCnt) * 0.42)
      const tilt = 0.54 + rng() * 0.34
      b.position.set(leanX * by + Math.cos(ang) * bLen * 0.34, by, leanZ * by + Math.sin(ang) * bLen * 0.34)
      b.rotation.z = -Math.cos(ang) * tilt
      b.rotation.x = Math.sin(ang) * tilt
      g.add(b)

      for (const side of [-1, 1]) {
        const subLen = 0.68 + rng() * 0.52
        const subAng = ang + side * (0.42 + rng() * 0.35)
        const subTilt = 0.42 + rng() * 0.48
        const twig = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.048, subLen, 4), barkMat)
        const startF = 0.58 + rng() * 0.25
        const sx = leanX * by + Math.cos(ang) * bLen * 0.72 * startF
        const sy = by + Math.cos(tilt) * bLen * 0.45 * startF
        const sz = leanZ * by + Math.sin(ang) * bLen * 0.72 * startF
        twig.position.set(sx + Math.cos(subAng) * subLen * 0.35, sy + Math.cos(subTilt) * subLen * 0.24, sz + Math.sin(subAng) * subLen * 0.35)
        twig.rotation.z = -Math.cos(subAng) * subTilt
        twig.rotation.x = Math.sin(subAng) * subTilt
        g.add(twig)
      }
    }
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + rng() * 0.6
      const len = 0.78 + rng() * 0.45
      const tilt = 0.36 + rng() * 0.28
      const topTwig = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.06, len, 4), barkMat)
      topTwig.position.set(leanX * height + Math.cos(a) * len * 0.26, height + Math.cos(tilt) * len * 0.28, leanZ * height + Math.sin(a) * len * 0.26)
      topTwig.rotation.z = -Math.cos(a) * tilt
      topTwig.rotation.x = Math.sin(a) * tilt
      g.add(topTwig)
    }
    return g
  }

  // === SCULPTED 3D TIERED SNOW-PINE MODEL (层叠雪松 / 寒山云杉) ===
  // 2-3 exposed gnarled dead lower pine branch stubs beneath the lowest snow-bough skirt
  const stubCnt = 2 + (rng() < 0.55 ? 1 : 0)
  for (let s = 0; s < stubCnt; s++) {
    const sAng = (s / stubCnt) * Math.PI * 2 + rng() * 1.1
    const sLen = 0.48 + rng() * 0.36
    const sy = height * (0.16 + rng() * 0.10)
    const sTilt = 1.12 + rng() * 0.24
    const stub = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.062, sLen, 4), barkMat)
    stub.position.set(leanX * sy + Math.cos(sAng) * sLen * 0.38, sy, leanZ * sy + Math.sin(sAng) * sLen * 0.38)
    stub.rotation.z = -Math.cos(sAng) * sTilt
    stub.rotation.x = Math.sin(sAng) * sTilt
    g.add(stub)
  }

  // Three authentic conifer proportions (all clearly conical tiered winter pines!)
  const styleRoll = rng()
  let tierCount, widthScale, crownTopH, baseStart
  if (styleRoll < 0.38) {
    // Tall slender northern mountain spruce (高挑寒杉)
    tierCount = 5
    widthScale = 0.88 + rng() * 0.10
    crownTopH = height * (1.36 + rng() * 0.10)
    baseStart = 0.29
  } else if (styleRoll < 0.78) {
    // Classic layered Song snow-pine (层叠雪松)
    tierCount = 5
    widthScale = 1.02 + rng() * 0.12
    crownTopH = height * (1.28 + rng() * 0.09)
    baseStart = 0.31
  } else {
    // Stout old mountain pine (苍劲山松)
    tierCount = 4
    widthScale = 1.15 + rng() * 0.11
    crownTopH = height * (1.22 + rng() * 0.08)
    baseStart = 0.33
  }

  const pineBuilder = createMergedMeshBuilder()
  const snowBuilder = createMergedMeshBuilder()

  const speciesPal = ['#9ec0b1', '#90b4a9', '#a5c5ae', '#89ada4']
  const baseSpecies = new THREE.Color(speciesPal[Math.floor(rng() * speciesPal.length)])
  const snowTopCol = new THREE.Color('#ebf2fa')
  const snowMidCol = new THREE.Color('#d7e3f1')
  const snowEaveCol = new THREE.Color('#c0d2e6')
  const snowLipCol = new THREE.Color('#95acc6')
  const tmpC = new THREE.Color()

  const topAnchorY = height * 1.08
  const baseAnchorY = height * baseStart
  const stepY = (topAnchorY - baseAnchorY) / (tierCount - 1)
  const maxBaseR = (1.38 + height * 0.11) * widthScale

  for (let ti = 0; ti < tierCount; ti++) {
    const t = ti / (tierCount - 1)
    const isTopSpire = ti === tierCount - 1
    const yBase = baseAnchorY + (topAnchorY - baseAnchorY) * Math.pow(t, 0.96)
    const tierH = isTopSpire
      ? Math.max(0.86, crownTopH - yBase)
      : stepY * (1.24 - t * 0.10)
    const yTop = yBase + tierH
    const rMax = maxBaseR * Math.pow(1.0 - t * 0.76, 1.06)
    const rTop = isTopSpire ? 0.0 : rMax * 0.20

    // Center follows slight organic trunk lean
    const cxBase = leanX * yBase * 0.85
    const czBase = leanZ * yBase * 0.85
    const cxTop = leanX * yTop * 0.85
    const czTop = leanZ * yTop * 0.85
    const cxMid = (cxBase + cxTop) * 0.5
    const czMid = (czBase + czTop) * 0.5

    const lobes = isTopSpire ? 5 : ti <= 1 ? 8 : ti === 2 ? 7 : 6
    const segCount = lobes * 2
    const phaseRot = ti * (Math.PI / lobes) + rng() * 0.45
    const tierAO = 0.86 + t * 0.26

    // Precompute serrated drooping pine frond profile shared by pine tier AND its 3D snow cap!
    // Snow piles onto the EXPOSED protruding pine bough shoulders (stopping before green tips & receding in clefts)
    // so every tier clearly shows alternating crisp snow pillows + deep evergreen pine needle skirts!
    const profile = []
    for (let k = 0; k < segCount; k++) {
      const isTip = k % 2 === 0
      const ang = (k / segCount) * Math.PI * 2 + phaseRot + (rng() - 0.5) * (0.22 / lobes)
      const rMult = isTip ? (1.10 + rng() * 0.22) : (0.60 + rng() * 0.14)
      const yDroop = isTip ? -tierH * (0.14 + rng() * 0.09) : tierH * (0.04 + rng() * 0.04)
      const snowReach = isTopSpire
        ? Math.min(0.84, Math.max(0.52, (isTip ? 0.78 : 0.58) + (rng() - 0.5) * 0.08))
        : Math.min(0.86, Math.max(0.44, (isTip ? (0.74 + t * 0.08) : (0.48 + t * 0.08)) + (rng() - 0.5) * 0.08))
      profile.push({ ang, ca: Math.cos(ang), sa: Math.sin(ang), isTip, rMult, yDroop, snowReach })
    }

    // Shared parametric bough curve so snow pillows ALWAYS hug cleanly above the pine slope (zero poke-through!)
    function evalSlope(f, p, rExpand = 0, yLift = 0) {
      const rBase = THREE.MathUtils.lerp(rTop, rMax, Math.pow(f, 0.92))
      const r = rBase * THREE.MathUtils.lerp(1.0, p.rMult, Math.pow(f, 0.85)) + rExpand
      const y = THREE.MathUtils.lerp(yTop, yBase, f) + p.yDroop * Math.pow(f, 1.35) + yLift
      const cx = THREE.MathUtils.lerp(cxTop, cxBase, f)
      const cz = THREE.MathUtils.lerp(czTop, czBase, f)
      return { x: cx + p.ca * r, y, z: cz + p.sa * r, r }
    }

    // --- 1. PINE BOUGH UPPER SLOPE (Ring 0 collar -> Ring 1 shoulder -> Ring 2 serrated overhanging tips) ---
    const pRings = []
    for (let ring = 0; ring < 3; ring++) {
      let first = -1
      const f = ring === 0 ? 0.0 : ring === 1 ? 0.5 : 1.0
      for (let k = 0; k <= segCount; k++) {
        const p = profile[k % segCount]
        const u = k / segCount
        const pt = evalSlope(f, p, 0, 0)
        const shade = ring === 0
          ? tierAO * 0.88
          : ring === 1
            ? tierAO * (p.isTip ? 1.06 : 0.88)
            : tierAO * (p.isTip ? 1.18 : 0.78)
        tmpC.copy(baseSpecies).multiplyScalar(shade)
        const vi = pineBuilder.addVertex(pt.x, pt.y, pt.z, u, f, tmpC.r, tmpC.g, tmpC.b)
        if (first < 0) first = vi
      }
      pRings.push(first)
    }
    stitchRings(pineBuilder, pRings, segCount)

    // --- 2. PINE BOUGH DARK UNDERSIDE CLOSURE (crisp recessed shadow pocket beneath each tier!) ---
    const uRings = []
    for (let ring = 0; ring < 2; ring++) {
      let first = -1
      for (let k = 0; k <= segCount; k++) {
        const p = profile[k % segCount]
        const u = k / segCount
        let px, py, pz, shade
        if (ring === 0) {
          const pt = evalSlope(1.0, p, 0, 0)
          px = pt.x; py = pt.y; pz = pt.z
          shade = tierAO * 0.62
        } else {
          const rr = Math.max(0.08, rMax * 0.28)
          px = cxBase + p.ca * rr
          py = yBase + tierH * 0.08
          pz = czBase + p.sa * rr
          shade = tierAO * 0.44
        }
        tmpC.copy(baseSpecies).multiplyScalar(shade)
        const vi = pineBuilder.addVertex(px, py, pz, u, ring === 0 ? 1.0 : 0.4, tmpC.r, tmpC.g, tmpC.b)
        if (first < 0) first = vi
      }
      uRings.push(first)
    }
    stitchRings(pineBuilder, uRings, segCount)

    // --- 3. SCULPTED 3D SNOW MANTLE (plump beveled snow pillows perched strictly ABOVE exposed bough shoulders!) ---
    const snowThick = (0.075 + t * 0.022) * Math.min(1.12, Math.max(0.85, height / 4.2))
    const sTopRings = []
    for (let ring = 0; ring < 3; ring++) {
      let first = -1
      for (let k = 0; k <= segCount; k++) {
        const p = profile[k % segCount]
        const u = k / segCount
        const sr = p.snowReach
        let pt, vCoord, cSrc
        if (ring === 0) {
          pt = evalSlope(0.0, p, isTopSpire ? 0.0 : 0.02, snowThick * (isTopSpire ? 1.35 : 0.90))
          vCoord = 0.0
          cSrc = snowTopCol
        } else if (ring === 1) {
          pt = evalSlope(sr * 0.56, p, 0.045, snowThick * 1.18)
          vCoord = 0.5
          cSrc = snowMidCol
        } else {
          pt = evalSlope(sr, p, 0.05, snowThick * 0.92)
          vCoord = 1.0
          cSrc = snowEaveCol
        }
        const vi = snowBuilder.addVertex(pt.x, pt.y, pt.z, u, vCoord, cSrc.r, cSrc.g, cSrc.b)
        if (first < 0) first = vi
      }
      sTopRings.push(first)
    }
    stitchRings(snowBuilder, sTopRings, segCount)

    // Beveled vertical snow eave lip dropping neatly onto the pine bough surface (zero floating gap!)
    const sLipRings = []
    for (let ring = 0; ring < 2; ring++) {
      let first = -1
      for (let k = 0; k <= segCount; k++) {
        const p = profile[k % segCount]
        const u = k / segCount
        const sr = p.snowReach
        const pt = ring === 0
          ? evalSlope(sr, p, 0.05, snowThick * 0.92)
          : evalSlope(sr, p, -0.02, -0.02)
        const cSrc = ring === 0 ? snowEaveCol : snowLipCol
        const vi = snowBuilder.addVertex(pt.x, pt.y, pt.z, u, ring === 0 ? 0.9 : 1.0, cSrc.r, cSrc.g, cSrc.b)
        if (first < 0) first = vi
      }
      sLipRings.push(first)
    }
    stitchRings(snowBuilder, sLipRings, segCount)
  }

  const boundR = Math.max(crownTopH * 0.72, maxBaseR * 1.45) + 1.2
  const pineGeo = pineBuilder.build(boundR, crownTopH * 0.55)
  g.add(new THREE.Mesh(pineGeo, pineFoliageMat))

  const snowMat = pineFoliageMat?.userData?.snowMat || oakFoliageMat
  if (snowMat) {
    const snowGeo = snowBuilder.build(boundR, crownTopH * 0.55)
    g.add(new THREE.Mesh(snowGeo, snowMat))
  }

  return g
}

export function buildHearthBrazier(mats, scale = 1.0, lit = true) {
  const g = new THREE.Group()
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.45 * scale, 0.58 * scale, 0.3 * scale, 7), mats.bronze)
  base.position.y = 0.15 * scale; g.add(base)
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.7 * scale, 0.42 * scale, 0.36 * scale, 7), mats.bronze)
  bowl.position.y = 0.48 * scale; g.add(bowl)
  const embers = new THREE.Mesh(new THREE.CylinderGeometry(0.56 * scale, 0.46 * scale, 0.12 * scale, 7), lit ? mats.emberBed : mats.darkStone)
  embers.position.y = 0.65 * scale; g.add(embers)

  const flameGroup = new THREE.Group()
  flameGroup.position.y = 0.64 * scale
  const mainF = new THREE.ConeGeometry(0.38 * scale, 1.15 * scale, 7, 6, true); mainF.translate(0, 0.56 * scale, 0)
  flameGroup.add(new THREE.Mesh(mainF, mats.flame))
  const innerF = new THREE.ConeGeometry(0.22 * scale, 0.8 * scale, 6, 5, true); innerF.translate(0, 0.4 * scale, 0)
  flameGroup.add(new THREE.Mesh(innerF, mats.flame))
  flameGroup.visible = lit
  g.add(flameGroup)
  return { group: g, flameGroup, embers }
}

export function buildRedLanternPost(mats, height = 3.1) {
  const g = new THREE.Group()
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, height, 6), mats.wood)
  post.position.y = height * 0.5; g.add(post)
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.09, 0.09), mats.wood)
  arm.position.set(0.36, height - 0.18, 0); g.add(arm)
  const lanternPivot = new THREE.Group()
  lanternPivot.position.set(0.72, height - 0.24, 0)
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.08, 6), mats.bronze); cap.position.y = -0.1; lanternPivot.add(cap)
  const paper = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.18, 0.42, 6), mats.redLantern); paper.position.y = -0.34; lanternPivot.add(paper)
  const bot = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.07, 6), mats.bronze); bot.position.y = -0.58; lanternPivot.add(bot)
  g.add(lanternPivot)
  return { group: g, lanternPivot }
}

export function buildConvoyCart(woodMat, clothMat, ironMat, tiltZ = 0.34) {
  const g = new THREE.Group()
  const body = new THREE.Group()
  body.position.y = 0.78; body.rotation.z = tiltZ; body.rotation.x = 0.06
  g.add(body)
  body.add(new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.24, 1.65), woodMat))
  const cargo = new THREE.Mesh(new THREE.BoxGeometry(2.25, 1.0, 1.38), clothMat)
  cargo.position.y = 0.62; body.add(cargo)
  for (const [wx, wz] of [[-0.95, 0.92], [0.95, 0.92], [-0.95, -0.92], [0.95, -0.92]]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.14, 10), woodMat)
    wheel.rotation.x = Math.PI * 0.5; wheel.position.set(wx, -0.18, wz); body.add(wheel)
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.18, 6), ironMat)
    hub.rotation.x = Math.PI * 0.5; hub.position.set(wx, -0.18, wz); body.add(hub)
  }
  return g
}

export function createLootContainerMesh(kind, mats) {
  const group = new THREE.Group()
  let lidPivot = null

  if (kind === 'vaultBox' || kind === 'goldChest') {
    const isVault = kind === 'vaultBox'
    const w = isVault ? 1.42 : 1.12, h = isVault ? 0.82 : 0.62, d = isVault ? 0.9 : 0.72
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), isVault ? mats.bronze : mats.crimsonWood)
    body.position.y = h * 0.5; group.add(body)
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.1, 8), mats.gold)
    dial.rotation.x = Math.PI * 0.5; dial.position.set(0, h * 0.6, d * 0.5 + 0.04); group.add(dial)
    lidPivot = new THREE.Group()
    lidPivot.position.set(0, h, -d * 0.5)
    const lid = new THREE.Mesh(new THREE.BoxGeometry(w + 0.05, 0.2, d + 0.05), isVault ? mats.crimsonWood : mats.crimsonWood)
    lid.position.set(0, 0.1, d * 0.5); lidPivot.add(lid)
    const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.07, 0.14), mats.gold)
    band.position.set(0, 0.21, d * 0.5); lidPivot.add(band)
    group.add(lidPivot)
  } else if (kind === 'militaryBox') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.54, 0.68), mats.bronze)
    body.position.y = 0.27; group.add(body)
    lidPivot = new THREE.Group(); lidPivot.position.set(0, 0.54, -0.34)
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.13, 0.72), mats.darkStone)
    lid.position.set(0, 0.07, 0.34); lidPivot.add(lid); group.add(lidPivot)
  } else if (kind === 'riceVat') {
    const vat = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.34, 0.78, 8), mats.jar)
    vat.position.y = 0.39; group.add(vat)
    lidPivot = new THREE.Group(); lidPivot.position.set(0, 0.78, -0.36)
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.08, 8), mats.plainWood)
    lid.position.set(0, 0.04, 0.36); lidPivot.add(lid); group.add(lidPivot)
  } else {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.58, 0.66), mats.plainWood)
    body.position.y = 0.29; group.add(body)
    lidPivot = new THREE.Group(); lidPivot.position.set(0, 0.58, -0.33)
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.11, 0.7), mats.wood)
    lid.position.set(0, 0.05, 0.33); lidPivot.add(lid); group.add(lidPivot)
  }

  const glint = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.09, 0),
    kind === 'vaultBox' || kind === 'goldChest' ? mats.goldGlint : mats.warmGlint,
  )
  glint.position.y = kind === 'vaultBox' ? 1.18 : 0.92
  group.add(glint)
  return { group, lidPivot, glint }
}

/**
 * Dual-Entry Enterable Building (Supports Front Door + Stealth Back Door + Grand Interior Partition!)
 */
export function buildEnterableBuilding({
  scene, globalUniforms, textures, mats, boxColliders, buildings,
  name, cx, cz, w, d, wallH = 3.1,
  doorSide = 'south', backDoorSide = null, doorW = 2.6, backDoorW = 1.9,
  wallMat, floorMat, roofColor = '#7d8a9c',
  withRedBanner = false, withWineBanner = false, isTemple = false, isHeist = false,
  withInteriorPartition = false, customHeightFn = null,
}) {
  const baseY = customHeightFn ? customHeightFn(cx, cz) : getTerrainHeight(cx, cz)
  const g = new THREE.Group()
  g.position.set(cx, baseY, cz)
  scene.add(g)

  const wallT = 0.42
  const halfW = w * 0.5
  const halfD = d * 0.5

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.28, d + 0.5), mats.stone)
  plinth.position.y = 0.1; g.add(plinth)
  const floor = new THREE.Mesh(new THREE.BoxGeometry(w - 0.25, 0.1, d - 0.25), floorMat || mats.woodFloor)
  floor.position.y = 0.24; g.add(floor)

  function addWall(lx, lz, sx, sz, h = wallH, mat = wallMat) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, h, sz), mat)
    mesh.position.set(lx, 0.24 + h * 0.5, lz)
    g.add(mesh)
    boxColliders.push({
      minX: cx + lx - sx * 0.5, maxX: cx + lx + sx * 0.5,
      minZ: cz + lz - sz * 0.5, maxZ: cz + lz + sz * 0.5,
    })
  }

  const frontWallMat = createPixelMaterial(globalUniforms, {
    map: wallMat.uniforms.uHasMap.value > 0.5 ? wallMat.uniforms.uMap.value : null,
    color: wallMat.uniforms.uBaseColor.value.getHex(),
    uvScale: [wallMat.uniforms.uUvScale.value.x, wallMat.uniforms.uUvScale.value.y],
    snowAmount: wallMat.uniforms.uSnowAmount.value,
    occludeCutout: 2.6,
    edgeProfile: 1.0,
  })

  function buildSideWall(side) {
    const isDoor = doorSide === side || backDoorSide === side
    const dw = doorSide === side ? doorW : backDoorW
    const mat = side === 'south' ? frontWallMat : wallMat

    if (side === 'north' || side === 'south') {
      const lz = side === 'north' ? -halfD + wallT * 0.5 : halfD - wallT * 0.5
      if (isDoor) {
        const sLen = (w - dw) * 0.5
        addWall(-halfW + sLen * 0.5, lz, sLen, wallT, wallH, mat)
        addWall(halfW - sLen * 0.5, lz, sLen, wallT, wallH, mat)
        const lintel = new THREE.Mesh(new THREE.BoxGeometry(dw + 0.4, 0.42, wallT + 0.12), mats.wood)
        lintel.position.set(0, 0.24 + wallH - 0.21, lz); g.add(lintel)
      } else {
        addWall(0, lz, w, wallT, wallH, mat)
      }
    } else {
      const lx = side === 'west' ? -halfW + wallT * 0.5 : halfW - wallT * 0.5
      if (isDoor) {
        const sLen = (d - dw) * 0.5
        addWall(lx, -halfD + sLen * 0.5, wallT, sLen, wallH, mat)
        addWall(lx, halfD - sLen * 0.5, wallT, sLen, wallH, mat)
        const lintel = new THREE.Mesh(new THREE.BoxGeometry(wallT + 0.12, 0.42, dw + 0.4), mats.wood)
        lintel.position.set(lx, 0.24 + wallH - 0.21, 0); g.add(lintel)
      } else {
        addWall(lx, 0, wallT, d - wallT * 2, wallH, mat)
      }
    }
  }

  buildSideWall('north')
  buildSideWall('south')
  buildSideWall('west')
  buildSideWall('east')

  // Interior Partition Wall separating Front Grand Showroom from Rear Vault Room (with wide passage!)
  if (withInteriorPartition) {
    const partW = w * 0.66
    addWall(-halfW + partW * 0.5 + 0.35, -1.2, partW, 0.38, wallH * 0.84, mats.wood)
  } else if (!isTemple && w < 10) {
    const table = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.72, 0.9), mats.plainWood)
    table.position.set(-halfW + 1.8, 0.6, -halfD + 1.5); g.add(table)
  }

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.32, wallH + 0.2, 0.32), isTemple || isHeist ? mats.crimsonWood : mats.wood)
      col.position.set(sx * (halfW - 0.16), 0.24 + wallH * 0.5, sz * (halfD - 0.16)); g.add(col)
    }
  }

  const roofMat = createPixelMaterial(globalUniforms, {
    map: textures.roofTile, color: roofColor,
    uvScale: [Math.max(2, Math.round(w * 0.5)), 2],
    snowAmount: 1.0, ditherFade: 0.0, edgeProfile: 1.0,
  })
  const ridgeMat = createPixelMaterial(globalUniforms, {
    color: isTemple || isHeist ? '#5c332d' : '#4a4e58',
    snowAmount: 0.9, ditherFade: 0.0, edgeProfile: 1.0,
  })

  const roofGroup = new THREE.Group()
  roofGroup.position.y = 0.24 + wallH
  const roofOver = 0.95
  const slopeW = w + roofOver * 2
  const slopeD = (d * 0.5 + roofOver) / Math.cos(0.42)
  const rFront = new THREE.Mesh(new THREE.BoxGeometry(slopeW, 0.22, slopeD), roofMat)
  rFront.position.set(0, 0.72, d * 0.26); rFront.rotation.x = 0.42; roofGroup.add(rFront)
  const rBack = new THREE.Mesh(new THREE.BoxGeometry(slopeW, 0.22, slopeD), roofMat)
  rBack.position.set(0, 0.72, -d * 0.26); rBack.rotation.x = -0.42; roofGroup.add(rBack)
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(slopeW + 0.35, 0.3, 0.36), ridgeMat)
  ridge.position.y = 1.44; roofGroup.add(ridge)
  g.add(roofGroup)

  if (withWineBanner) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.2, 5), mats.wood)
    pole.position.set(halfW + 0.65, 2.8, halfD + 0.2); pole.rotation.z = -0.55; g.add(pole)
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 1.25, 4, 6), mats.wineBanner)
    cloth.position.set(halfW + 1.25, 2.75, halfD + 0.25); g.add(cloth)
  }
  if (withRedBanner) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 5.2, 6), mats.wood)
    pole.position.set(-halfW - 1.5, 2.6, halfD + 1.2); g.add(pole)
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 2.0, 4, 8), mats.banner)
    flag.position.set(-halfW - 1.0, 4.1, halfD + 1.25); g.add(flag)
  }

  buildings.push({
    name, cx, cz, w, d, doorSide, backDoorSide, isTemple, isHeist,
    minX: cx - halfW - 0.6, maxX: cx + halfW + 0.6,
    minZ: cz - halfD - 0.6, maxZ: cz + halfD + 0.6,
    roofMats: [roofMat, ridgeMat],
    fade: 0,
  })
  return { group: g, baseY }
}

export function createWorldMaterials(globalUniforms, textures) {
  const pineSnow = createPineMaterial(globalUniforms, {
    map: textures.pineSnow,
    color: '#eef4fc',
    uvScale: [2.5, 1.5],
    isSnow: true,
    edgeProfile: 0.36,
    occludeCutout: 2.8,
    windStrength: 0.085,
  })
  const pineFoliage = createPineMaterial(globalUniforms, {
    map: textures.pineBough,
    color: '#ffffff',
    uvScale: [3.2, 1.4],
    isSnow: false,
    edgeProfile: 0.56,
    occludeCutout: 2.8,
    windStrength: 0.085,
  })
  pineFoliage.userData.snowMat = pineSnow

  return {
    terrain: createTerrainMaterial(globalUniforms, textures),
    stone: createPixelMaterial(globalUniforms, { map: textures.stone, color: '#aeb2ba', snowAmount: 0.75, edgeProfile: 1.0 }),
    darkStone: createPixelMaterial(globalUniforms, { map: textures.stone, color: '#787e8a', snowAmount: 0.65, edgeProfile: 1.0 }),
    shrineWall: createPixelMaterial(globalUniforms, { map: textures.shrineWall, color: '#cfbcb4', snowAmount: 0.35, edgeProfile: 1.0 }),
    boulder: createPixelMaterial(globalUniforms, { map: textures.stone, color: '#787f8a', vertexColors: true, snowAmount: 0.9, edgeProfile: 0.95 }),
    bark: createPixelMaterial(globalUniforms, { map: textures.bark, color: '#9c8676', uvScale: [1, 2], snowAmount: 0.55, occludeCutout: 2.2, edgeProfile: 0.9 }),
    wood: createPixelMaterial(globalUniforms, { map: textures.wood, color: '#845946', uvScale: [1, 2], snowAmount: 0.45, edgeProfile: 0.95 }),
    plainWood: createPixelMaterial(globalUniforms, { map: textures.wood, color: '#9e7c58', snowAmount: 0.35, edgeProfile: 0.95 }),
    woodFloor: createPixelMaterial(globalUniforms, { map: textures.woodFloor, color: '#9b7b5c', uvScale: [4, 4], edgeProfile: 0.6 }),
    crimsonWood: createPixelMaterial(globalUniforms, { map: textures.wood, color: '#7d2824', snowAmount: 0.35, edgeProfile: 1.0 }),
    hay: createPixelMaterial(globalUniforms, { map: textures.hay, color: '#cbb480', uvScale: [2, 2], snowAmount: 0.88, edgeProfile: 0.85 }),
    roof: createPixelMaterial(globalUniforms, { map: textures.roofTile, color: '#7c899b', uvScale: [3, 2], snowAmount: 0.95, edgeProfile: 1.0 }),
    bronze: createPixelMaterial(globalUniforms, { color: '#45434c', edgeProfile: 1.0 }),
    gold: createPixelMaterial(globalUniforms, { color: '#d8aa46', edgeProfile: 1.0 }),
    silkRed: createPixelMaterial(globalUniforms, { color: '#a82c26', edgeProfile: 0.85 }),
    silkBlue: createPixelMaterial(globalUniforms, { color: '#2b4f78', edgeProfile: 0.85 }),
    silkJade: createPixelMaterial(globalUniforms, { color: '#3b7864', edgeProfile: 0.85 }),
    silkGold: createPixelMaterial(globalUniforms, { color: '#cf9e3c', edgeProfile: 0.85 }),
    porcelain: createPixelMaterial(globalUniforms, { color: '#d6e2ec', emissive: '#6a98b8', emissiveIntensity: 0.22, edgeProfile: 0.9 }),
    silverBar: createPixelMaterial(globalUniforms, { color: '#ccd4de', edgeProfile: 0.95 }),
    paperGlow: createPixelMaterial(globalUniforms, { color: '#f2e4be', emissive: '#e6b858', emissiveIntensity: 1.25, edgeProfile: 0.2 }),
    emberBed: createPixelMaterial(globalUniforms, { color: '#7a2512', emissive: '#ff5214', emissiveIntensity: 1.55, edgeProfile: 0.2 }),
    redLantern: createPixelMaterial(globalUniforms, { color: '#e65038', emissive: '#ff4e28', emissiveIntensity: 1.85, edgeProfile: 0.2 }),
    goldGlint: createPixelMaterial(globalUniforms, { color: '#ffe688', emissive: '#e6a028', emissiveIntensity: 1.55, edgeProfile: 0.0, receiveShadow: 0.0 }),
    warmGlint: createPixelMaterial(globalUniforms, { color: '#f0d8a8', emissive: '#c4883e', emissiveIntensity: 1.0, edgeProfile: 0.0, receiveShadow: 0.0 }),
    banner: createPixelMaterial(globalUniforms, { map: textures.banner, side: THREE.DoubleSide, windStrength: 0.24, windFreq: 3.1, edgeProfile: 0.85 }),
    strongholdBanner: createPixelMaterial(globalUniforms, { map: textures.strongholdBanner, side: THREE.DoubleSide, windStrength: 0.24, windFreq: 3.1, edgeProfile: 0.85 }),
    wineBanner: createPixelMaterial(globalUniforms, { map: textures.wineBanner, side: THREE.DoubleSide, windStrength: 0.18, windFreq: 3.3, edgeProfile: 0.85 }),
    convoyCloth: createPixelMaterial(globalUniforms, { map: textures.convoyCloth, snowAmount: 0.8, edgeProfile: 0.95 }),
    jar: createPixelMaterial(globalUniforms, { color: '#6b422e', edgeProfile: 1.0 }),
    jarCap: createPixelMaterial(globalUniforms, { color: '#822922', edgeProfile: 1.0 }),
    water: createWaterMaterial(globalUniforms),
    ice: createIceMaterial(globalUniforms),
    flame: createFlameMaterial(globalUniforms),
    pineFoliage,
    pineSnow,
    oakFoliage: createFoliageMaterial(globalUniforms, textures.oakLeafCluster, 0.22),
    grass: createGrassMaterial(globalUniforms, textures.grass),
  }
}

export function createInteriorPropHelpers(scene, mats, colliders, boxColliders, lanterns, getHeightFn = getTerrainHeight) {
  function addShopCounter(x, z, w, d, yOffset = 0.24) {
    const y = getHeightFn(x, z) + yOffset
    const g = new THREE.Group(); g.position.set(x, y, z)
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, 0.96, d), mats.crimsonWood)
    body.position.y = 0.48; g.add(body)
    const top = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.1, d + 0.16), mats.plainWood)
    top.position.y = 0.98; g.add(top)
    const abacus = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.08, 0.26), mats.gold)
    abacus.position.set(-w * 0.22, 1.06, 0); g.add(abacus)
    const ledger = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.07, 0.3), mats.paperGlow)
    ledger.position.set(w * 0.22, 1.06, 0.05); g.add(ledger)
    scene.add(g)
    boxColliders.push({ minX: x - w * 0.5, maxX: x + w * 0.5, minZ: z - d * 0.5, maxZ: z + d * 0.5 })
  }

  function addSilkRack(x, z, rotY = 0, yOffset = 0.24) {
    const y = getHeightFn(x, z) + yOffset
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rotY
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.35, 0.72), mats.wood)
    base.position.y = 0.175; g.add(base)
    for (const sx of [-0.95, 0.95]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.85, 0.12), mats.crimsonWood)
      post.position.set(sx, 1.05, 0); g.add(post)
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.1, 0.12), mats.gold)
    bar.position.y = 1.92; g.add(bar)
    const silkMats = [mats.silkRed, mats.silkBlue, mats.silkGold, mats.silkJade]
    for (let i = 0; i < 4; i++) {
      const lx = -0.68 + i * 0.45
      const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 1.38, 7), silkMats[i])
      roll.position.set(lx, 1.15, 0); g.add(roll)
      const drape = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.95, 0.34), silkMats[(i + 1) % 4])
      drape.position.set(lx, 0.72, 0.12); g.add(drape)
    }
    scene.add(g)
    colliders.push({ x, z, r: 0.92 })
  }

  function addPorcelainPedestal(x, z, style = 'vase', yOffset = 0.24) {
    const y = getHeightFn(x, z) + yOffset
    const g = new THREE.Group(); g.position.set(x, y, z)
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.92, 0.95), mats.crimsonWood)
    stand.position.y = 0.46; g.add(stand)
    const trim = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.08, 1.04), mats.gold)
    trim.position.y = 0.94; g.add(trim)
    if (style === 'vase') {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.48, 8), mats.porcelain)
      body.position.y = 1.22; g.add(body)
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.15, 0.24, 8), mats.porcelain)
      neck.position.y = 1.56; g.add(neck)
    } else {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.28, 0.34), mats.gold)
      box.position.y = 1.12; g.add(box)
      const jade = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), mats.silkJade)
      jade.position.set(0.24, 1.16, 0.12); g.add(jade)
    }
    scene.add(g)
    colliders.push({ x, z, r: 0.62 })
  }

  function addFoldingScreen(x, z, rotY = 0, yOffset = 0.24) {
    const y = getHeightFn(x, z) + yOffset
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rotY
    for (let i = -1; i <= 1; i++) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.85, 0.1), mats.crimsonWood)
      panel.position.set(i * 0.86, 0.95, Math.abs(i) * 0.14)
      panel.rotation.y = i * -0.22; g.add(panel)
      const art = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.48, 0.13), mats.paperGlow)
      art.position.set(i * 0.86, 1.0, Math.abs(i) * 0.14)
      art.rotation.y = i * -0.22; g.add(art)
    }
    scene.add(g)
    colliders.push({ x, z, r: 1.05 })
  }

  function addBullionPallet(x, z, yOffset = 0.24) {
    const y = getHeightFn(x, z) + yOffset
    const g = new THREE.Group(); g.position.set(x, y, z)
    const pallet = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.22, 1.15), mats.wood)
    pallet.position.y = 0.11; g.add(pallet)
    for (let row = 0; row < 2; row++) {
      for (let ix = -1; ix <= 1; ix++) {
        for (let iz = -0.5; iz <= 0.5; iz += 1) {
          const ingot = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.22, 0.36), row === 1 && ix === 0 ? mats.gold : mats.silverBar)
          ingot.position.set(ix * 0.44, 0.33 + row * 0.23, iz * 0.44); g.add(ingot)
        }
      }
    }
    scene.add(g)
    colliders.push({ x, z, r: 0.82 })
  }

  function addWeaponStand(x, z, rotY = 0, yOffset = 0.24) {
    const y = getHeightFn(x, z) + yOffset
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rotY
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.24, 0.56), mats.wood)
    base.position.y = 0.12; g.add(base)
    const rail = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 0.12), mats.crimsonWood)
    rail.position.y = 1.25; g.add(rail)
    for (let i = -2; i <= 2; i++) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 2.0, 5), mats.plainWood)
      pole.position.set(i * 0.28, 1.05, 0); g.add(pole)
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.32, 4), mats.silverBar)
      tip.position.set(i * 0.28, 2.15, 0); g.add(tip)
    }
    scene.add(g)
    colliders.push({ x, z, r: 0.72 })
  }

  function addTavernTable(x, z, yOffset = 0.24) {
    const y = getHeightFn(x, z) + yOffset
    const g = new THREE.Group(); g.position.set(x, y, z)
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.12, 1.45), mats.plainWood)
    top.position.y = 0.76; g.add(top)
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.72, 0.5), mats.wood)
    leg.position.y = 0.36; g.add(leg)
    const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.32, 7), mats.jar)
    jar.position.set(-0.22, 0.96, -0.1); g.add(jar)
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.08, 7), mats.jarCap)
    cap.position.set(-0.22, 1.14, -0.1); g.add(cap)
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.09, 0.1, 7), mats.porcelain)
    bowl.position.set(0.24, 0.86, 0.16); g.add(bowl)
    for (const [bx, bz] of [[-1.02, 0], [1.02, 0]]) {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.44, 1.15), mats.wood)
      bench.position.set(bx, 0.22, bz); g.add(bench)
    }
    scene.add(g)
    colliders.push({ x, z, r: 0.88 })
  }

  function addIndoorLantern(x, z, yOffset = 0.24) {
    const y = getHeightFn(x, z) + yOffset + 2.45
    const pivot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.17, 0.44, 6), mats.redLantern)
    pivot.position.set(x, y, z)
    scene.add(pivot)
    lanterns.push({ x, y, z, pivot })
  }

  return {
    addShopCounter, addSilkRack, addPorcelainPedestal, addFoldingScreen,
    addBullionPallet, addWeaponStand, addTavernTable, addIndoorLantern,
  }
}

export function buildExtractionWorld(scene, globalUniforms, textures, seed = 2026) {
  const rng = mulberry32(seed)
  const colliders = []
  const boxColliders = []
  const buildings = []
  const treeSpots = []
  const rockSpots = []
  const hearths = []
  const lanterns = []
  const lootContainers = []
  const codeNotes = [] // Hidden back-door 4-digit vault secret codes!
  const shopkeepers = [] // Peaceful trade OR GTA Loud Robbery NPCs!
  const shopZones = [] // Floor bounds + restricted rear vault corridors for In-Store Security!
  const breakables = []
  const waterMeshes = []
  const iceFloes = []
  const extractFires = {}

  const mats = createWorldMaterials(globalUniforms, textures)

  // 1. 240×240 Terrain Mesh
  const segs = 220
  const terrainGeo = new THREE.PlaneGeometry(WORLD.size, WORLD.size, segs, segs)
  terrainGeo.rotateX(-Math.PI / 2)
  const tPos = terrainGeo.attributes.position
  const tCols = new Float32Array(tPos.count * 3)
  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i), z = tPos.getZ(i)
    tPos.setY(i, getTerrainHeight(x, z))
    const dRoad = getRoadDistance(x, z)
    const dPond = Math.hypot(x - WORLD.pondCenter.x, z - WORLD.pondCenter.z)
    const dShrine = Math.hypot(x - WORLD.shrineCenter.x, z - WORLD.shrineCenter.z)
    const dVault = Math.hypot(x - WORLD.taxVaultCenter.x, z - WORLD.taxVaultCenter.z)
    const dSilk = Math.hypot(x - WORLD.silkHouseCenter.x, z - WORLD.silkHouseCenter.z)
    const dTavern = Math.hypot(x - WORLD.tavernCenter.x, z - WORLD.tavernCenter.z)
    const dRiver = Math.hypot(x - (WORLD.ferryCenter.x - 5.5), z - (WORLD.ferryCenter.z - 5.5))

    const dirtW = Math.max(0, Math.min(1, 1 - (dRoad - 1.4) / 2.0))
    const stoneW = Math.max(
      dShrine < 13 ? Math.min(1, (13 - dShrine) / 2.5) : 0,
      dVault < 17 ? Math.min(1, (17 - dVault) / 3.0) : 0,
      dSilk < 16 ? Math.min(1, (16 - dSilk) / 3.0) : 0,
      dTavern < 12.5 ? Math.min(1, (12.5 - dTavern) / 2.5) : 0,
      dPond < 5.0 ? 0.9 : 0,
    )
    const shoreW = Math.max(
      dPond < 12.2 && dPond > 3.6 ? Math.max(0, Math.min(1, 1 - Math.abs(dPond - 10.6) / 2.6)) : 0,
      dRiver < 14.5 ? Math.max(0, Math.min(1, (14.5 - dRiver) / 3.4)) : 0,
    )
    tCols[i * 3] = dirtW; tCols[i * 3 + 1] = stoneW; tCols[i * 3 + 2] = shoreW
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(tCols, 3))
  terrainGeo.computeVertexNormals()
  scene.add(new THREE.Mesh(terrainGeo, mats.terrain))

  let chestCounter = 1
  function addLootContainer(name, kind, tableName, x, z, rotY = 0, minC = 2, maxC = 3, forcedItem = null, yOffset = 0, vaultMeta = null, displayMeta = null) {
    const y = getTerrainHeight(x, z) + yOffset
    const { group, lidPivot, glint } = createLootContainerMesh(kind, mats)
    group.position.set(x, y, z)
    group.rotation.y = rotY
    scene.add(group)
    const items = rollLoot(tableName, minC, maxC, rng).filter(Boolean)
    if (forcedItem) {
      if (Array.isArray(forcedItem)) {
        for (let i = forcedItem.length - 1; i >= 0; i--) {
          if (forcedItem[i]) items.unshift(forcedItem[i])
        }
      } else {
        items.unshift(forcedItem)
      }
    }
    const container = {
      id: `loot_${chestCounter++}`,
      name, kind, x, y, z, group, lidPivot, glint, items,
      revealedCount: 0, openAnim: 0,
      locked: Boolean(vaultMeta),
      vaultId: vaultMeta?.vaultId || null,
      vaultCode: vaultMeta?.code || null,
      vaultTitle: vaultMeta?.title || name,
      isShopDisplay: Boolean(displayMeta),
      shopId: displayMeta?.shopId || null,
    }
    lootContainers.push(container)
    return container
  }

  // =========================================================================
  // RICH SONG SHOP INTERIOR DISPLAY PROPS (Silk Racks, Porcelain Cabinets,
  // Folding Screens, Bullion Pallets, Weapon Racks, Counters & Wine Tables!)
  // =========================================================================
  function addShopCounter(x, z, w, d, yOffset = 0.24) {
    const y = getTerrainHeight(x, z) + yOffset
    const g = new THREE.Group(); g.position.set(x, y, z)
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, 0.96, d), mats.crimsonWood)
    body.position.y = 0.48; g.add(body)
    const top = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.1, d + 0.16), mats.plainWood)
    top.position.y = 0.98; g.add(top)
    // Abacus & ledger scroll on counter!
    const abacus = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.08, 0.26), mats.gold)
    abacus.position.set(-w * 0.22, 1.06, 0); g.add(abacus)
    const ledger = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.07, 0.3), mats.paperGlow)
    ledger.position.set(w * 0.22, 1.06, 0.05); g.add(ledger)
    scene.add(g)
    boxColliders.push({ minX: x - w * 0.5, maxX: x + w * 0.5, minZ: z - d * 0.5, maxZ: z + d * 0.5 })
  }

  function addSilkRack(x, z, rotY = 0, yOffset = 0.24) {
    const y = getTerrainHeight(x, z) + yOffset
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rotY
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.35, 0.72), mats.wood)
    base.position.y = 0.175; g.add(base)
    for (const sx of [-0.95, 0.95]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.85, 0.12), mats.crimsonWood)
      post.position.set(sx, 1.05, 0); g.add(post)
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.1, 0.12), mats.gold)
    bar.position.y = 1.92; g.add(bar)
    const silkMats = [mats.silkRed, mats.silkBlue, mats.silkGold, mats.silkJade]
    for (let i = 0; i < 4; i++) {
      const lx = -0.68 + i * 0.45
      const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 1.38, 7), silkMats[i])
      roll.position.set(lx, 1.15, 0); g.add(roll)
      const drape = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.95, 0.34), silkMats[(i + 1) % 4])
      drape.position.set(lx, 0.72, 0.12); g.add(drape)
    }
    scene.add(g)
    colliders.push({ x, z, r: 0.92 })
  }

  function addPorcelainPedestal(x, z, style = 'vase', yOffset = 0.24) {
    const y = getTerrainHeight(x, z) + yOffset
    const g = new THREE.Group(); g.position.set(x, y, z)
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.92, 0.95), mats.crimsonWood)
    stand.position.y = 0.46; g.add(stand)
    const trim = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.08, 1.04), mats.gold)
    trim.position.y = 0.94; g.add(trim)
    if (style === 'vase') {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.48, 8), mats.porcelain)
      body.position.y = 1.22; g.add(body)
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.15, 0.24, 8), mats.porcelain)
      neck.position.y = 1.56; g.add(neck)
    } else {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.28, 0.34), mats.gold)
      box.position.y = 1.12; g.add(box)
      const jade = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), mats.silkJade)
      jade.position.set(0.24, 1.16, 0.12); g.add(jade)
    }
    scene.add(g)
    colliders.push({ x, z, r: 0.62 })
  }

  function addFoldingScreen(x, z, rotY = 0, yOffset = 0.24) {
    const y = getTerrainHeight(x, z) + yOffset
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rotY
    for (let i = -1; i <= 1; i++) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.85, 0.1), mats.crimsonWood)
      panel.position.set(i * 0.86, 0.95, Math.abs(i) * 0.14)
      panel.rotation.y = i * -0.22
      g.add(panel)
      const art = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.48, 0.13), mats.paperGlow)
      art.position.set(i * 0.86, 1.0, Math.abs(i) * 0.14)
      art.rotation.y = i * -0.22
      g.add(art)
    }
    scene.add(g)
    colliders.push({ x, z, r: 1.05 })
  }

  function addBullionPallet(x, z, yOffset = 0.24) {
    const y = getTerrainHeight(x, z) + yOffset
    const g = new THREE.Group(); g.position.set(x, y, z)
    const pallet = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.22, 1.15), mats.wood)
    pallet.position.y = 0.11; g.add(pallet)
    for (let row = 0; row < 2; row++) {
      for (let ix = -1; ix <= 1; ix++) {
        for (let iz = -0.5; iz <= 0.5; iz += 1) {
          const ingot = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.22, 0.36), row === 1 && ix === 0 ? mats.gold : mats.silverBar)
          ingot.position.set(ix * 0.44, 0.33 + row * 0.23, iz * 0.44)
          g.add(ingot)
        }
      }
    }
    scene.add(g)
    colliders.push({ x, z, r: 0.82 })
  }

  function addWeaponStand(x, z, rotY = 0, yOffset = 0.24) {
    const y = getTerrainHeight(x, z) + yOffset
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rotY
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.24, 0.56), mats.wood)
    base.position.y = 0.12; g.add(base)
    const rail = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 0.12), mats.crimsonWood)
    rail.position.y = 1.25; g.add(rail)
    for (let i = -2; i <= 2; i++) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 2.0, 5), mats.plainWood)
      pole.position.set(i * 0.28, 1.05, 0); g.add(pole)
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.32, 4), mats.silverBar)
      tip.position.set(i * 0.28, 2.15, 0); g.add(tip)
    }
    scene.add(g)
    colliders.push({ x, z, r: 0.72 })
  }

  function addTavernTable(x, z, yOffset = 0.24) {
    const y = getTerrainHeight(x, z) + yOffset
    const g = new THREE.Group(); g.position.set(x, y, z)
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.12, 1.45), mats.plainWood)
    top.position.y = 0.76; g.add(top)
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.72, 0.5), mats.wood)
    leg.position.y = 0.36; g.add(leg)
    // Wine jar + bowls on table!
    const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.32, 7), mats.jar)
    jar.position.set(-0.22, 0.96, -0.1); g.add(jar)
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.08, 7), mats.jarCap)
    cap.position.set(-0.22, 1.14, -0.1); g.add(cap)
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.09, 0.1, 7), mats.porcelain)
    bowl.position.set(0.24, 0.86, 0.16); g.add(bowl)
    for (const [bx, bz] of [[-1.02, 0], [1.02, 0]]) {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.44, 1.15), mats.wood)
      bench.position.set(bx, 0.22, bz); g.add(bench)
    }
    scene.add(g)
    colliders.push({ x, z, r: 0.88 })
  }

  function addIndoorLantern(x, z, yOffset = 0.24) {
    const y = getTerrainHeight(x, z) + yOffset + 2.45
    const pivot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.17, 0.44, 6), mats.redLantern)
    pivot.position.set(x, y, z)
    scene.add(pivot)
    lanterns.push({ x, y, z, pivot })
  }

  // Generate random 4-digit Song codes per raid for the 3 Heist Vaults!
  const randDigit = () => Math.floor(1 + rng() * 9)
  const vaultCodes = {
    silk: `${randDigit()}${randDigit()}${randDigit()}${randDigit()}`,
    tax: `${randDigit()}${randDigit()}${randDigit()}${randDigit()}`,
    shrine: `${randDigit()}${randDigit()}${randDigit()}${randDigit()}`,
  }

  function addCodeNote(vaultId, title, x, z, yOffset = 0) {
    const y = getTerrainHeight(x, z) + yOffset
    const g = new THREE.Group()
    g.position.set(x, y, z)
    const desk = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.68, 0.68), mats.plainWood)
    desk.position.y = 0.34; g.add(desk)
    const scroll = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.09, 0.32), mats.paperGlow)
    scroll.position.set(0, 0.73, 0); scroll.rotation.y = 0.3; g.add(scroll)
    const beaconMat = createPixelMaterial(globalUniforms, {
      color: '#7ef5dc', emissive: '#38e8c6', emissiveIntensity: 1.65, edgeProfile: 0.0, receiveShadow: 0.0,
    })
    const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), beaconMat)
    beacon.position.set(0, 1.55, 0); g.add(beacon)
    scene.add(g)
    codeNotes.push({
      id: `note_${vaultId}`,
      vaultId,
      title,
      code: vaultCodes[vaultId],
      x, y: y + 0.72, z,
      collected: false,
      scrollMesh: scroll,
      beaconMesh: beacon,
    })
  }

  function addHearth(x, z, scale = 1.0, lit = true, yOffset = 0) {
    const y = getTerrainHeight(x, z) + yOffset
    const h = buildHearthBrazier(mats, scale, lit)
    h.group.position.set(x, y, z); scene.add(h.group)
    colliders.push({ x, z, r: 0.72 * scale })
    const rec = { x, y: y + 0.65 * scale, z, scale, lit, ...h }
    hearths.push(rec)
    return rec
  }

  function addLantern(x, z, rotY = 0) {
    const y = getTerrainHeight(x, z)
    const l = buildRedLanternPost(mats, 3.0)
    l.group.position.set(x, y, z); l.group.rotation.y = rotY; scene.add(l.group)
    lanterns.push({ x, y: y + 2.5, z, pivot: l.lanternPivot })
    return l
  }

  // =========================================================================
  // POI 1: 南郊寒林村落 (-24, 82)
  // =========================================================================
  const os = WORLD.outskirtsCenter
  buildEnterableBuilding({
    scene, globalUniforms, textures, mats, boxColliders, buildings,
    name: '南郊破茅屋', cx: os.x, cz: os.z, w: 6.8, d: 5.8, wallH: 2.75, doorSide: 'south',
    wallMat: mats.wood, floorMat: mats.woodFloor, roofColor: '#6f7884',
  })
  addHearth(os.x + 1.6, os.z - 1.2, 0.72, true, 0.24)
  addLootContainer('农舍旧米缸', 'riceVat', 'villageHouse', os.x - 2.0, os.z + 0.8, 0.2, 2, 3, null, 0.24)
  addLootContainer('床头旧木箱', 'supplyCrate', 'villageHouse', os.x + 1.7, os.z + 1.3, -0.4, 2, 3, null, 0.24)

  buildEnterableBuilding({
    scene, globalUniforms, textures, mats, boxColliders, buildings,
    name: '柴房旧舍', cx: os.x + 12.5, cz: os.z - 4.5, w: 5.6, d: 5.0, wallH: 2.6, doorSide: 'west',
    wallMat: mats.stone, floorMat: mats.woodFloor, roofColor: '#727c88',
  })
  addLootContainer('柴房建材木箱', 'supplyCrate', 'villageHouse', os.x + 13.6, os.z - 5.4, 0.1, 2, 3, null, 0.24)
  addLantern(os.x + 3.8, os.z + 3.6, 0.3)

  // =========================================================================
  // POI 2: 沧州大军草料场 (48, 74)
  // =========================================================================
  const gr = WORLD.granaryCenter
  buildEnterableBuilding({
    scene, globalUniforms, textures, mats, boxColliders, buildings,
    name: '草料场看守屋', cx: gr.x - 4.0, cz: gr.z + 2.5, w: 7.4, d: 6.0, wallH: 2.8, doorSide: 'south', backDoorSide: 'north',
    wallMat: mats.wood, floorMat: mats.woodFloor, roofColor: '#76808d',
  })
  addHearth(gr.x - 1.8, gr.z + 1.2, 0.8, true, 0.24)
  addLootContainer('看守军需箱', 'militaryBox', 'granary', gr.x - 5.8, gr.z + 3.6, 0.2, 2, 3, null, 0.24)
  addLootContainer('草料场米缸', 'riceVat', 'granary', gr.x - 5.4, gr.z + 0.6, 0.4, 2, 3, null, 0.24)
  for (const [ox, oz, rad] of [[5.2, -3.4, 2.3], [9.4, 1.8, 2.1], [4.5, 5.8, 2.0], [-1.0, -6.0, 2.4]]) {
    const hx = gr.x + ox, hz = gr.z + oz, hy = getTerrainHeight(hx, hz)
    const stack = new THREE.Group(); stack.position.set(hx, hy, hz)
    const base = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.9, rad, rad * 0.88, 8), mats.hay); base.position.y = rad * 0.44; stack.add(base)
    const top = new THREE.Mesh(new THREE.ConeGeometry(rad * 0.98, rad * 0.95, 8), mats.hay); top.position.y = rad * 1.32; stack.add(top)
    scene.add(stack); colliders.push({ x: hx, z: hz, r: rad * 0.86 })
  }
  addLootContainer('草垛精铁料箱', 'militaryBox', 'granary', gr.x + 6.4, gr.z + 2.0, -0.6, 2, 3)

  // =========================================================================
  // POI 3: 官道野酒肆 (-66, 36) — Grand Safe Roadside Tavern (14.6×11.4)!
  // =========================================================================
  const tv = WORLD.tavernCenter
  buildEnterableBuilding({
    scene, globalUniforms, textures, mats, boxColliders, buildings,
    name: '官道野酒肆', cx: tv.x, cz: tv.z, w: 14.6, d: 11.4, wallH: 3.3, doorSide: 'south', backDoorSide: 'east', doorW: 3.2, backDoorW: 2.2,
    wallMat: mats.stone, floorMat: mats.woodFloor, roofColor: '#6b7585', withWineBanner: true,
  })
  addShopCounter(tv.x - 3.6, tv.z - 2.6, 4.4, 0.9, 0.24)
  addTavernTable(tv.x + 3.2, tv.z + 2.2, 0.24)
  addTavernTable(tv.x - 3.0, tv.z + 2.4, 0.24)
  addTavernTable(tv.x + 3.5, tv.z - 2.4, 0.24)
  addFoldingScreen(tv.x + 0.6, tv.z - 3.4, 0.15, 0.24)
  addHearth(tv.x + 0.2, tv.z + 0.2, 0.95, true, 0.24)
  addIndoorLantern(tv.x - 3.2, tv.z + 0.2, 0.24)
  addIndoorLantern(tv.x + 3.4, tv.z + 0.2, 0.24)
  addLantern(tv.x - 3.6, tv.z + 6.9, -0.2)
  addLantern(tv.x + 3.6, tv.z + 6.9, 0.2)
  addLootContainer('酒肆后厨食柜', 'riceVat', 'tavern', tv.x - 5.6, tv.z - 3.8, 0.1, 2, 3, null, 0.24)
  addLootContainer('廊下酒窖陈酿', 'supplyCrate', 'tavern', tv.x - 8.6, tv.z + 1.8, 0.4, 2, 3)
  shopkeepers.push({
    id: 'shop_tavern', name: '野店掌柜 · 孙二哥', shopTitle: '官道野酒肆 · 交易 / 强抢',
    x: tv.x - 3.6, z: tv.z - 3.8, yOffset: 0.24, canRob: true, robbed: false,
    personality: 'fighter', robTable: 'tavern',
    alarmTarget: { x: tv.x, z: tv.z + 8.5 },
    npcStyle: 'innkeeper',
  })
  shopZones.push({
    shopId: 'shop_tavern', name: '官道野酒肆',
    floorBox: { minX: tv.x - 7.3, maxX: tv.x + 7.3, minZ: tv.z - 5.7, maxZ: tv.z + 5.7 },
    restrictedZone: null,
  })

  // =========================================================================
  // POI 4: 黄泥冈覆车官道 (2, 14)
  // =========================================================================
  const cv = WORLD.convoyCenter
  const cart1 = buildConvoyCart(mats.plainWood, mats.convoyCloth, mats.bronze, 0.38)
  cart1.position.set(cv.x - 3.6, getTerrainHeight(cv.x - 3.6, cv.z - 2.0), cv.z - 2.0); cart1.rotation.y = 0.55; scene.add(cart1)
  colliders.push({ x: cv.x - 3.6, z: cv.z - 2.0, r: 1.95 })
  const cart2 = buildConvoyCart(mats.plainWood, mats.convoyCloth, mats.bronze, -0.24)
  cart2.position.set(cv.x + 4.8, getTerrainHeight(cv.x + 4.8, cv.z + 2.8), cv.z + 2.8); cart2.rotation.y = -0.82; scene.add(cart2)
  colliders.push({ x: cv.x + 4.8, z: cv.z + 2.8, r: 1.95 })
  const wall1 = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.35, 0.55), mats.stone)
  wall1.position.set(cv.x - 5.5, getTerrainHeight(cv.x - 5.5, cv.z + 5.2) + 0.65, cv.z + 5.2); scene.add(wall1)
  boxColliders.push({ minX: cv.x - 8.3, maxX: cv.x - 2.7, minZ: cv.z + 4.9, maxZ: cv.z + 5.5 })
  addHearth(cv.x + 0.5, cv.z + 0.4, 0.9, true)
  addLootContainer('押运军械铁箱', 'militaryBox', 'convoy', cv.x - 1.2, cv.z - 3.6, 0.3, 2, 3)
  addLootContainer('翻落官银木箱', 'militaryBox', 'convoy', cv.x + 5.6, cv.z - 0.8, -0.4, 2, 3)

  // =========================================================================
  // POI 5: 【GTA 双轨劫案据点 1】梁府绸缎当铺 (62, 20) — Grand 18.6×14.4 Emporium!
  // 宽敞前厅陈列绸缎架、瓷玉展台、雕花屏风与可偷展柜；店内自带护院安保！
  // =========================================================================
  const sk = WORLD.silkHouseCenter
  buildEnterableBuilding({
    scene, globalUniforms, textures, mats, boxColliders, buildings,
    name: '梁府绸缎当铺', cx: sk.x, cz: sk.z, w: 18.6, d: 14.4, wallH: 3.6,
    doorSide: 'south', backDoorSide: 'east', doorW: 3.6, backDoorW: 2.4,
    wallMat: mats.stone, floorMat: mats.woodFloor, roofColor: '#5c6a7c',
    withWineBanner: true, isHeist: true, withInteriorPartition: true,
  })
  addLantern(sk.x - 4.4, sk.z + 8.4, 0.2)
  addLantern(sk.x + 4.4, sk.z + 8.4, -0.2)
  // Rich Front Showroom Displays!
  addShopCounter(sk.x - 3.6, sk.z + 0.8, 5.2, 0.96, 0.24)
  addSilkRack(sk.x - 6.8, sk.z + 4.6, 0.15, 0.24)
  addSilkRack(sk.x + 5.8, sk.z + 4.6, -0.15, 0.24)
  addSilkRack(sk.x + 6.6, sk.z + 1.4, Math.PI * 0.5, 0.24)
  addPorcelainPedestal(sk.x - 3.8, sk.z + 4.4, 'vase', 0.24)
  addPorcelainPedestal(sk.x + 2.4, sk.z + 4.4, 'jade', 0.24)
  addPorcelainPedestal(sk.x + 2.6, sk.z + 0.8, 'vase', 0.24)
  addFoldingScreen(sk.x + 0.8, sk.z + 0.2, 0.18, 0.24)
  addFoldingScreen(sk.x - 7.0, sk.z - 3.2, Math.PI * 0.45, 0.24)
  addHearth(sk.x + 0.2, sk.z + 3.2, 0.85, true, 0.24)
  addIndoorLantern(sk.x - 4.2, sk.z + 3.6, 0.24)
  addIndoorLantern(sk.x + 4.4, sk.z + 3.6, 0.24)
  addIndoorLantern(sk.x - 3.5, sk.z - 4.2, 0.24)
  // Front-Hall Shopkeeper (Trade Peacefully OR Rob Loud GTA-Style!)
  shopkeepers.push({
    id: 'shop_silk', name: '梁府当铺掌柜', shopTitle: '梁府绸缎当铺 · 交易 / 强抢',
    x: sk.x - 3.6, z: sk.z - 0.1, yOffset: 0.24, canRob: true, robbed: false,
    personality: 'coward_bell', robTable: 'shopCounter', vaultId: 'silk',
    escapePath: [[sk.x + 1.2, sk.z - 0.1], [sk.x + 1.2, sk.z + 4.4], [sk.x, sk.z + 9.4]],
    npcStyle: 'merchant',
  })
  // 2 Stealable Showroom Display Cases right on the sales floor (In-store security catches thieves!)
  addLootContainer('当铺玉器珍玩展柜', 'goldChest', 'shopCounter', sk.x + 4.2, sk.z + 2.8, -0.3, 2, 3, null, 0.24, null, { shopId: 'shop_silk' })
  addLootContainer('绸缎锦匣陈列柜', 'supplyCrate', 'silkVault', sk.x - 6.8, sk.z + 2.2, 0.4, 2, 3, null, 0.24, null, { shopId: 'shop_silk' })
  // Rear Locked Vault inside back chamber (accessed cleanly from East back door!)
  addLootContainer('梁府翡翠金银库', 'vaultBox', 'silkVault', sk.x - 4.4, sk.z - 4.8, 0, 3, 5, null, 0.24, {
    vaultId: 'silk', code: vaultCodes.silk, title: '梁府翡翠金银库',
  })
  addLootContainer('当铺内库绸缎箱', 'supplyCrate', 'granary', sk.x + 2.8, sk.z - 5.2, -0.2, 2, 3, null, 0.24)
  addLootContainer('当铺后院货箱', 'supplyCrate', 'granary', sk.x + 11.0, sk.z - 2.0, -0.4, 2, 3)
  // Secret Code Ledger tucked in the quiet back alley outside the expanded east back door!
  addCodeNote('silk', '梁府当铺《密押账册》', sk.x + 11.4, sk.z - 5.6, 0)
  shopZones.push({
    shopId: 'shop_silk', name: '梁府绸缎当铺',
    floorBox: { minX: sk.x - 9.3, maxX: sk.x + 9.3, minZ: sk.z - 7.2, maxZ: sk.z + 7.2 },
    restrictedZone: { minX: sk.x - 9.0, maxX: sk.x + 9.0, minZ: sk.z - 7.0, maxZ: sk.z - 1.5 },
  })

  // =========================================================================
  // POI 6: 【GTA 双轨劫案据点 2】大名府官银税库 (-50, -18) — Grand 19.4×15.0 Treasury!
  // 宽阔官银大堂陈列整堆银锭托盘、军械架、文书柜与验银案，内堂驻有金瓜安保护卫！
  // =========================================================================
  const tvt = WORLD.taxVaultCenter
  buildEnterableBuilding({
    scene, globalUniforms, textures, mats, boxColliders, buildings,
    name: '大名府官银税库', cx: tvt.x, cz: tvt.z, w: 19.4, d: 15.0, wallH: 3.7,
    doorSide: 'south', backDoorSide: 'north', doorW: 3.6, backDoorW: 2.4,
    wallMat: mats.stone, floorMat: mats.darkStone, roofColor: '#4e5c70',
    withRedBanner: true, isHeist: true, withInteriorPartition: true,
  })
  addLantern(tvt.x - 4.6, tvt.z + 8.8, 0.2)
  addLantern(tvt.x + 4.6, tvt.z + 8.8, -0.2)
  // Grand Imperial Treasury Interior Displays!
  addShopCounter(tvt.x - 3.6, tvt.z + 0.9, 5.4, 0.96, 0.24)
  addBullionPallet(tvt.x + 4.8, tvt.z + 4.6, 0.24)
  addBullionPallet(tvt.x + 6.8, tvt.z + 2.2, 0.24)
  addBullionPallet(tvt.x - 6.8, tvt.z + 4.8, 0.24)
  addBullionPallet(tvt.x - 6.4, tvt.z - 4.8, 0.24)
  addWeaponStand(tvt.x - 7.2, tvt.z + 1.4, Math.PI * 0.5, 0.24)
  addWeaponStand(tvt.x + 7.2, tvt.z - 4.4, Math.PI * 0.5, 0.24)
  addFoldingScreen(tvt.x + 1.0, tvt.z + 0.2, -0.15, 0.24)
  addPorcelainPedestal(tvt.x + 3.2, tvt.z + 1.4, 'jade', 0.24)
  addHearth(tvt.x + 0.4, tvt.z + 3.6, 0.92, true, 0.24)
  addIndoorLantern(tvt.x - 4.4, tvt.z + 4.0, 0.24)
  addIndoorLantern(tvt.x + 4.4, tvt.z + 4.0, 0.24)
  addIndoorLantern(tvt.x - 3.0, tvt.z - 4.4, 0.24)
  // Perimeter courtyard stealth cover wall on west/north
  const vw = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.5, 11.5), mats.stone)
  vw.position.set(tvt.x - 13.0, getTerrainHeight(tvt.x - 13.0, tvt.z - 2) + 0.75, tvt.z - 2); scene.add(vw)
  boxColliders.push({ minX: tvt.x - 13.3, maxX: tvt.x - 12.7, minZ: tvt.z - 7.8, maxZ: tvt.z + 3.8 })
  // Front-Hall Imperial Tax Clerk (Trade/Bribe OR Rob Loud!)
  shopkeepers.push({
    id: 'shop_tax', name: '税库师爷 · 张账房', shopTitle: '大名府税库柜台 · 强抢官银',
    x: tvt.x - 3.6, z: tvt.z - 0.1, yOffset: 0.24, canRob: true, robbed: false,
    personality: 'clerk_alarm', robTable: 'taxVault', vaultId: 'tax',
    escapePath: [[tvt.x + 1.2, tvt.z - 0.1], [tvt.x + 1.2, tvt.z + 4.6], [tvt.x, tvt.z + 9.8]],
    npcStyle: 'taoist',
  })
  // 2 Stealable Front-Hall Bullion Cases (Guarded by In-Store Security!)
  addLootContainer('税库验银官匣', 'goldChest', 'shopCounter', tvt.x + 4.4, tvt.z + 2.4, -0.25, 2, 4, null, 0.24, null, { shopId: 'shop_tax' })
  addLootContainer('大名府军饷案柜', 'militaryBox', 'convoy', tvt.x - 6.8, tvt.z + 2.8, 0.2, 2, 3, null, 0.24, null, { shopId: 'shop_tax' })
  // Rear Locked Heavy Treasury Vault!
  addLootContainer('官银重锁大金库', 'vaultBox', 'taxVault', tvt.x - 3.2, tvt.z - 5.0, 0, 4, 5, null, 0.24, {
    vaultId: 'tax', code: vaultCodes.tax, title: '官银重锁大金库',
  })
  addLootContainer('税库内院精铁箱', 'militaryBox', 'convoy', tvt.x + 3.6, tvt.z - 5.2, -0.3, 2, 3, null, 0.24)
  // Secret Code Ledger behind the west perimeter wall (stealth rear route!)
  addCodeNote('tax', '官银库《押运密押》', tvt.x - 15.0, tvt.z - 5.0, 0)
  shopZones.push({
    shopId: 'shop_tax', name: '大名府官银税库',
    floorBox: { minX: tvt.x - 9.7, maxX: tvt.x + 9.7, minZ: tvt.z - 7.5, maxZ: tvt.z + 7.5 },
    restrictedZone: { minX: tvt.x - 9.4, maxX: tvt.x + 9.4, minZ: tvt.z - 7.2, maxZ: tvt.z - 1.5 },
  })

  // =========================================================================
  // POI 7: 寒潭断桥古亭 (-68, -62)
  // =========================================================================
  const pd = WORLD.pondCenter
  const pondWaterGeo = buildDepthWaterDisk(10.8, pd.x, pd.z, WORLD.waterY, getTerrainHeight, 11, 36)
  const pondWater = new THREE.Mesh(pondWaterGeo, mats.water)
  pondWater.position.set(pd.x, WORLD.waterY, pd.z); scene.add(pondWater); waterMeshes.push(pondWater)

  // Sculpted 3D floating glacial ice floes gently bobbing around Cold Pond (clear of wooden bridge!)
  const pondFloeSpecs = [
    [-5.8, -4.6, 1.35, 0.16], [5.9, -4.2, 1.50, 0.17], [6.6, 2.2, 1.25, 0.15],
    [-6.9, 1.8, 1.45, 0.16], [-4.5, 5.4, 1.18, 0.14], [4.8, 5.6, 1.32, 0.15],
    [0.6, -7.2, 1.60, 0.18], [-2.8, -6.4, 1.05, 0.14],
  ]
  pondFloeSpecs.forEach(([fx, fz, fr, fh], idx) => {
    const floe = buildFloatingIceFloe(mats, fr, fh, 11.3 + idx * 3.7)
    floe.position.set(pd.x + fx, WORLD.waterY + 0.02, pd.z + fz)
    floe.rotation.y = idx * 0.92
    scene.add(floe)
    iceFloes.push({ mesh: floe, baseY: WORLD.waterY + 0.02, phase: idx * 1.15, rotSpeed: (idx % 2 === 0 ? 1 : -1) * 0.045 })
  })
  for (let i = 0; i < 6; i++) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.16, 0.98), mats.plainWood)
    plank.position.set(pd.x, 0.18, pd.z + 4.2 + i * 1.15); scene.add(plank)
  }
  const pavGroup = new THREE.Group(); pavGroup.position.set(pd.x, 0.25, pd.z); scene.add(pavGroup)
  const pavBase = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.1, 0.35, 6), mats.stone); pavBase.position.y = 0.17; pavGroup.add(pavBase)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.2, 6), mats.crimsonWood)
    col.position.set(Math.cos(a) * 3.1, 1.85, Math.sin(a) * 3.1); pavGroup.add(col)
  }
  const pavRoofMat = createPixelMaterial(globalUniforms, { map: textures.roofTile, color: '#6b788c', uvScale: [3, 2], snowAmount: 0.95, ditherFade: 0.0, edgeProfile: 1.0 })
  const pavRoof = new THREE.Mesh(new THREE.ConeGeometry(4.6, 1.9, 6), pavRoofMat); pavRoof.position.y = 4.35; pavGroup.add(pavRoof)
  buildings.push({ name: '寒潭湖心古亭', cx: pd.x, cz: pd.z, w: 8, d: 8, doorSide: 'south', minX: pd.x - 4, maxX: pd.x + 4, minZ: pd.z - 4, maxZ: pd.z + 4, roofMats: [pavRoofMat], fade: 0 })
  const pavLantern = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.48, 6), mats.redLantern)
  pavLantern.position.set(0, 2.7, 0); pavGroup.add(pavLantern); lanterns.push({ x: pd.x, y: 2.95, z: pd.z, pivot: pavLantern })
  addHearth(pd.x - 1.4, pd.z - 0.8, 0.72, true, 0.35)
  addLootContainer('古亭青瓷秘箱', 'goldChest', 'pond', pd.x + 1.6, pd.z - 1.2, -0.5, 2, 3, null, 0.35)

  // =========================================================================
  // POI 8: 【GTA 双轨劫案据点 3】风雪山神庙暗库 (60, -66)
  // 前门(南)亲兵都头把守; 西墙潜入暗门偷寻密押竹简，开启生辰纲十万贯铁锁宝库!
  // =========================================================================
  const sh = WORLD.shrineCenter
  buildEnterableBuilding({
    scene, globalUniforms, textures, mats, boxColliders, buildings,
    name: '风雪山神庙大殿', cx: sh.x, cz: sh.z, w: 11.8, d: 9.6, wallH: 3.5,
    doorSide: 'south', backDoorSide: 'west', doorW: 3.0, backDoorW: 2.0,
    wallMat: mats.shrineWall, floorMat: mats.darkStone, roofColor: '#5f6c80',
    withRedBanner: true, isTemple: true, isHeist: true,
  })
  const shY = getTerrainHeight(sh.x, sh.z) + 0.24
  const altar = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.95, 1.2), mats.stone)
  altar.position.set(sh.x, shY + 0.48, sh.z - 2.6); scene.add(altar)
  boxColliders.push({ minX: sh.x - 1.75, maxX: sh.x + 1.75, minZ: sh.z - 3.25, maxZ: sh.z - 1.95 })
  const idol = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.9, 0.75), mats.darkStone)
  idol.position.set(sh.x, shY + 1.85, sh.z - 2.75); scene.add(idol)
  addHearth(sh.x, sh.z + 0.5, 1.05, true, 0.24)
  addLantern(sh.x - 3.4, sh.z + 6.0, 0.2)
  addLantern(sh.x + 3.4, sh.z + 6.0, -0.2)
  addLootContainer('生辰纲十万贯铁锁宝库', 'vaultBox', 'shrineVault', sh.x + 3.4, sh.z - 2.8, -0.3, 4, 6, null, 0.24, {
    vaultId: 'shrine', code: vaultCodes.shrine, title: '生辰纲十万贯秘库',
  })
  addLootContainer('陆虞候亲兵军械箱', 'militaryBox', 'convoy', sh.x - 3.6, sh.z - 2.6, 0.4, 2, 3, null, 0.24)
  addCodeNote('shrine', '山神庙《生辰纲暗码简》', sh.x - 8.4, sh.z - 1.8, 0)

  // =========================================================================
  // 3 DIEGETIC EXTRACTION ZONES (Southwest Reed, North Ice Ferry, East Cliff!)
  // =========================================================================
  function buildFerrySite(id, center, waterDx, waterDz) {
    const wCx = center.x + waterDx, wCz = center.z + waterDz
    const wGeo = buildDepthWaterDisk(13.2, wCx, wCz, WORLD.waterY, getTerrainHeight, 11, 36)
    const wMesh = new THREE.Mesh(wGeo, mats.water)
    wMesh.position.set(wCx, WORLD.waterY, wCz)
    scene.add(wMesh); waterMeshes.push(wMesh)

    // Drifting glacier slabs around the icy northern ferry lagoon!
    const ferryFloes = [
      [-4.8, -3.5, 1.85, 0.19], [4.6, -4.4, 1.65, 0.18], [-6.8, 2.4, 1.55, 0.17],
      [2.2, -7.8, 1.95, 0.20], [-2.5, -7.4, 1.45, 0.16], [6.4, 1.8, 1.38, 0.16],
      [-5.2, 6.2, 1.62, 0.17],
    ]
    ferryFloes.forEach(([fx, fz, fr, fh], idx) => {
      const floe = buildFloatingIceFloe(mats, fr, fh, 41.7 + idx * 5.3)
      floe.position.set(wCx + fx, WORLD.waterY + 0.025, wCz + fz)
      floe.rotation.y = idx * 1.1
      scene.add(floe)
      iceFloes.push({ mesh: floe, baseY: WORLD.waterY + 0.025, phase: idx * 0.95 + 2.0, rotSpeed: (idx % 2 === 0 ? -1 : 1) * 0.038 })
    })

    const pier = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.32, 7.2), mats.plainWood)
    pier.position.set(center.x + waterDx * 0.16, 0.18, center.z + waterDz * 0.24)
    pier.rotation.y = waterDz < 0 ? 0.55 : -0.55; scene.add(pier)

    const boat = new THREE.Group()
    boat.position.set(center.x + waterDx * 0.78, WORLD.waterY + 0.24, center.z + waterDz * 0.68)
    boat.rotation.y = waterDz < 0 ? 0.52 : -0.52
    boat.add(new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.58, 1.85), mats.wood))
    const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 2.5, 6, 1, false, 0, Math.PI), mats.darkStone)
    canopy.rotation.z = Math.PI * 0.5; canopy.position.set(0, 0.34, 0); boat.add(canopy)
    scene.add(boat)

    addLantern(center.x + 1.8, center.z + (waterDz < 0 ? 1.2 : -1.2), -0.6)
    extractFires[id] = addHearth(center.x + 0.4, center.z + (waterDz < 0 ? 1.8 : -1.8), 0.95, false)
    return boat
  }

  const boats = [
    buildFerrySite('ferry', WORLD.ferryCenter, -5.5, -5.5),
  ]

  // Conditional Mid-Map Extraction: 时迁暗桩密道 (Stone Cellar Hatch + Iron Grate + Quiet Brazier!)
  const st = WORLD.secretTunnelCenter
  const stY = getTerrainHeight(st.x, st.z)
  const hatchRing = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.35, 0.34, 8), mats.stone)
  hatchRing.position.set(st.x, stY + 0.14, st.z); scene.add(hatchRing)
  const hatchDoor = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.16, 2.1), mats.darkStone)
  hatchDoor.position.set(st.x, stY + 0.32, st.z); scene.add(hatchDoor)
  const grateBar1 = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.08, 0.14), mats.bronze)
  grateBar1.position.set(st.x, stY + 0.42, st.z - 0.45); scene.add(grateBar1)
  const grateBar2 = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.08, 0.14), mats.bronze)
  grateBar2.position.set(st.x, stY + 0.42, st.z + 0.45); scene.add(grateBar2)
  addLantern(st.x + 2.3, st.z + 1.4, -0.5)
  extractFires.secretTunnel = addHearth(st.x - 1.9, st.z + 1.6, 0.85, false)

  const bk = WORLD.beaconCenter
  const bkY = getTerrainHeight(bk.x, bk.z)
  const terrace = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.9, 0.65, 8), mats.stone)
  terrace.position.set(bk.x, bkY + 0.22, bk.z); scene.add(terrace)
  addLantern(bk.x - 3.0, bk.z + 2.4, 0.4)
  extractFires.beacon = addHearth(bk.x, bk.z, 1.15, false, 0.55)

  // Breakable Wine Jars & Tactical Explosive Oil Vats (火油坛 — hit to detonate fire blast!)
  const jarSpots = [
    [tv.x + 8.2, tv.z + 4.8, false],
    [os.x - 4.2, os.z + 3.4, false],
    [gr.x + 1.8, gr.z + 4.5, true],
    [gr.x - 4.2, gr.z - 2.4, true],
    [cv.x + 2.8, cv.z - 4.8, true],
    [cv.x - 5.2, cv.z + 3.8, true],
    [sk.x + 10.4, sk.z + 4.6, true],
    [tvt.x + 10.8, tvt.z + 4.6, true],
    [sh.x - 5.8, sh.z + 4.2, true],
  ]
  jarSpots.forEach(([jx, jz, isOilJar], idx) => {
    const jy = getTerrainHeight(jx, jz)
    const jg = new THREE.Group(); jg.position.set(jx, jy, jz)
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(isOilJar ? 0.34 : 0.28, isOilJar ? 0.28 : 0.22, isOilJar ? 0.72 : 0.62, 7),
      isOilJar ? mats.crimsonWood : mats.jar,
    )
    body.position.y = isOilJar ? 0.36 : 0.31; jg.add(body)
    if (isOilJar) {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.12, 7), mats.gold)
      band.position.y = 0.42; jg.add(band)
    }
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.21, 0.14, 7), isOilJar ? mats.emberBed : mats.jarCap)
    cap.position.y = isOilJar ? 0.76 : 0.66; jg.add(cap)
    scene.add(jg)
    breakables.push({ id: `jar_${idx}`, x: jx, y: jy, z: jz, mesh: jg, broken: false, isOilJar })
  })

  function isClearForProp(x, z, pad = 7.0) {
    if (Math.abs(x) > 108 || Math.abs(z) > 108) return false
    if (getRoadDistance(x, z) < 3.8) return false
    for (const b of buildings) {
      if (x > b.minX - 3.2 && x < b.maxX + 3.2 && z > b.minZ - 3.2 && z < b.maxZ + 3.2) return false
    }
    for (const p of WORLD.pois) if (Math.hypot(x - p.x, z - p.z) < pad) return false
    for (const ex of WORLD.extractions) if (Math.hypot(x - ex.x, z - ex.z) < 9.5) return false
    if (Math.hypot(x - pd.x, z - pd.z) < 12.8) return false
    if (Math.hypot(x - (WORLD.ferryCenter.x - 5.5), z - (WORLD.ferryCenter.z - 5.5)) < 14.5) return false
    return true
  }

  // 215 Winter Pines, Withered Oaks & Bare Snow Trees across 240x240!
  let treeCount = 0
  for (let attempt = 0; attempt < 1500 && treeCount < 215; attempt++) {
    const tx = (rng() - 0.5) * 212
    const tz = (rng() - 0.5) * 212
    if (!isClearForProp(tx, tz, 8.2)) continue
    let overlap = false
    for (const c of colliders) { if (Math.hypot(tx - c.x, tz - c.z) < 4.5) { overlap = true; break } }
    if (overlap) continue
    const roll = rng()
    const variant = roll < 0.56 ? 'pine' : roll < 0.90 ? 'oak' : 'bare'
    const tree = buildWinterTree(mats.bark, mats.pineFoliage, mats.oakFoliage, 3.1 + rng() * 1.9, 300 + attempt * 13, variant)
    tree.position.set(tx, getTerrainHeight(tx, tz) - 0.08, tz)
    tree.rotation.y = rng() * Math.PI * 2
    scene.add(tree)
    colliders.push({ x: tx, z: tz, r: 0.44 })
    treeSpots.push({ x: tx, z: tz, variant })
    treeCount++
  }

  // 62 Snow-Capped Boulders
  let rockCount = 0
  for (let attempt = 0; attempt < 520 && rockCount < 62; attempt++) {
    const rx = (rng() - 0.5) * 210
    const rz = (rng() - 0.5) * 210
    if (!isClearForProp(rx, rz, 6.8)) continue
    const rad = 0.8 + rng() * 1.2
    const rock = buildBoulder(mats.boulder, rad, 900 + attempt * 19)
    rock.position.set(rx, getTerrainHeight(rx, rz) - 0.08, rz)
    rock.rotation.y = rng() * Math.PI * 2
    scene.add(rock)
    colliders.push({ x: rx, z: rz, r: rad * 0.78 })
    rockSpots.push({ x: rx, z: rz, r: rad })
    rockCount++
  }

  // 8,500 Dry Rustling Winter Reeds across 240x240! (In WoW HD mode, softer frosted winter sedge instead of sharp dark spikes)
  const wowArt = isWowArt()
  const grassCount = wowArt ? 4200 : 8500
  const bladeH = wowArt ? 0.38 : 0.56
  const bladeGeo = new THREE.PlaneGeometry(wowArt ? 0.19 : 0.14, bladeH, 1, 2); bladeGeo.translate(0, bladeH * 0.5, 0)
  const bladePos = bladeGeo.attributes.position
  for (let i = 0; i < bladePos.count; i++) bladePos.setX(i, bladePos.getX(i) * (1 - (bladePos.getY(i) / bladeH) * (wowArt ? 0.58 : 0.72)))
  bladeGeo.computeVertexNormals()
  const grassInst = new THREE.InstancedMesh(bladeGeo, mats.grass, grassCount)
  grassInst.frustumCulled = false
  const dummy = new THREE.Object3D(), instCol = new THREE.Color()
  const reedTints = wowArt
    ? ['#b8b39a', '#c9c1a6', '#a2aba2', '#d2cdba', '#98a098']
    : ['#8a7c58', '#9e8b62', '#7a7254', '#b09e74', '#6d6852']
  let placedGrass = 0
  for (let a = 0; a < grassCount * 2 && placedGrass < grassCount; a++) {
    const gx = (rng() - 0.5) * 212, gz = (rng() - 0.5) * 212
    if (getRoadDistance(gx, gz) < 2.3) continue
    if (Math.hypot(gx - pd.x, gz - pd.z) < 11.2) continue
    if (Math.hypot(gx - (WORLD.ferryCenter.x - 5.5), gz - (WORLD.ferryCenter.z - 5.5)) < 13.8) continue
    let inB = false
    for (const b of buildings) { if (gx > b.minX && gx < b.maxX && gz > b.minZ && gz < b.maxZ) { inB = true; break } }
    if (inB) continue
    dummy.position.set(gx, getTerrainHeight(gx, gz) - 0.02, gz)
    dummy.rotation.set((rng() - 0.5) * 0.24, rng() * Math.PI * 2, (rng() - 0.5) * 0.24)
    dummy.scale.set(0.85 + rng() * 0.65, 0.65 + rng() * 0.9, 1)
    dummy.updateMatrix()
    grassInst.setMatrixAt(placedGrass, dummy.matrix)
    instCol.set(reedTints[Math.floor(rng() * reedTints.length)])
    grassInst.setColorAt(placedGrass, instCol)
    placedGrass++
  }
  grassInst.count = placedGrass
  grassInst.instanceMatrix.needsUpdate = true
  if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true
  scene.add(grassInst)

  function setExtractFireLit(id, lit) {
    const f = extractFires[id]
    if (!f) return
    f.lit = lit; f.flameGroup.visible = lit
    f.embers.material = lit ? mats.emberBed : mats.darkStone
  }

  function isPointInShelter(x, z) {
    for (const b of buildings) {
      if (x > b.minX + 0.3 && x < b.maxX - 0.3 && z > b.minZ + 0.3 && z < b.maxZ - 0.3) return b.name
    }
    return null
  }

  function getWarmthBoostAt(x, z) {
    let best = 0
    for (const h of hearths) {
      if (!h.lit) continue
      const d = Math.hypot(x - h.x, z - h.z)
      if (d < 5.5) best = Math.max(best, (1 - d / 5.5) * 14.0)
    }
    return best
  }

  function resolveCollision(x, z, radius) {
    let rx = Math.max(-WORLD.half, Math.min(WORLD.half, x))
    let rz = Math.max(-WORLD.half, Math.min(WORLD.half, z))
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
    const dPond = Math.hypot(rx - pd.x, rz - pd.z)
    const onBridge = Math.abs(rx - pd.x) < 1.35 && rz >= pd.z + 3.6 && rz <= pd.z + 11.4
    if (dPond < 10.2 && dPond > 4.1 && !onBridge) {
      const targetR = dPond > 7.1 ? 10.2 : 4.1
      const ang = Math.atan2(rz - pd.z, rx - pd.x)
      rx = pd.x + Math.cos(ang) * targetR; rz = pd.z + Math.sin(ang) * targetR
    }
    for (const [fc, dx, dz] of [[WORLD.ferryCenter, -5.5, -5.5]]) {
      const dR = Math.hypot(rx - (fc.x + dx), rz - (fc.z + dz))
      if (dR < 10.0 && Math.hypot(rx - fc.x, rz - fc.z) > 4.4) {
        const ang = Math.atan2(rz - (fc.z + dz), rx - (fc.x + dx))
        rx = fc.x + dx + Math.cos(ang) * 10.0; rz = fc.z + dz + Math.sin(ang) * 10.0
      }
    }
    return { x: rx, z: rz }
  }

  function update(dt, time, mood, heroPos) {
    for (let i = 0; i < boats.length; i++) {
      boats[i].position.y = WORLD.waterY + 0.24 + Math.sin(time * 1.8 + i) * 0.05
      boats[i].rotation.z = Math.sin(time * 1.4 + i) * 0.04
    }
    for (const fl of iceFloes) {
      fl.mesh.position.y = fl.baseY + Math.sin(time * 1.25 + fl.phase) * 0.028
      fl.mesh.rotation.y += dt * fl.rotSpeed
      fl.mesh.rotation.z = Math.sin(time * 0.95 + fl.phase) * 0.018
    }
    for (let i = 0; i < lanterns.length; i++) {
      lanterns[i].pivot.rotation.z = Math.sin(time * 2.5 + i * 1.3) * 0.14
    }
    for (const n of codeNotes) {
      n.scrollMesh.visible = !n.collected
      if (n.beaconMesh) n.beaconMesh.visible = !n.collected
      if (!n.collected) {
        n.scrollMesh.position.y = 0.73 + Math.sin(time * 3.0 + n.x) * 0.04
        if (n.beaconMesh) {
          n.beaconMesh.position.y = 1.55 + Math.sin(time * 3.4 + n.z) * 0.16
          n.beaconMesh.rotation.y = time * 2.1
        }
      }
    }
    for (const b of buildings) {
      const inside =
        heroPos.x > b.minX - 0.5 && heroPos.x < b.maxX + 0.5 &&
        heroPos.z > b.minZ - 0.5 && heroPos.z < b.maxZ + 1.4
      b.fade = THREE.MathUtils.lerp(b.fade, inside ? 1.0 : 0.0, Math.min(1, dt * 8.5))
      for (const m of b.roofMats) m.uniforms.uDitherFade.value = b.fade
    }
    for (const c of lootContainers) {
      const hasLoot = c.items.length > 0
      c.glint.visible = hasLoot
      if (hasLoot) {
        c.glint.rotation.y = time * 1.8
        c.glint.position.y = (c.kind === 'vaultBox' ? 1.18 : 0.92) + Math.sin(time * 2.6 + c.x) * 0.06
      }
      const targetOpen = !c.locked && c.revealedCount > 0 ? 1.1 : 0.0
      c.openAnim = THREE.MathUtils.lerp(c.openAnim, targetOpen, Math.min(1, dt * 8))
      if (c.lidPivot) c.lidPivot.rotation.x = -c.openAnim
    }

    // Dynamic 11-slot Point Light Pool for nearest lit hearths & red lanterns!
    const candidates = []
    for (let i = 0; i < hearths.length; i++) {
      const h = hearths[i]; if (!h.lit) continue
      const flicker = 1.0 + Math.sin(time * 11.0 + i * 2.3) * 0.09
      candidates.push({
        x: h.x, y: h.y + 0.9, z: h.z, dist: Math.hypot(h.x - heroPos.x, h.z - heroPos.z),
        r: 1.0, g: 0.48, b: 0.16, radius: 14.0 * h.scale,
        intensity: mood.fireLightIntensity * flicker * (0.8 + 0.25 * h.scale),
      })
    }
    for (let i = 0; i < lanterns.length; i++) {
      const l = lanterns[i]
      const flicker = 1.0 + Math.sin(time * 7.2 + i * 1.9) * 0.07
      candidates.push({
        x: l.x, y: l.y, z: l.z, dist: Math.hypot(l.x - heroPos.x, l.z - heroPos.z),
        r: 1.0, g: 0.34, b: 0.16, radius: 10.5,
        intensity: mood.lanternLightIntensity * flicker,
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
    colliders, boxColliders, buildings, treeSpots, rockSpots,
    hearths, lanterns, lootContainers, codeNotes, vaultCodes, shopkeepers, shopZones, breakables, waterMeshes,
    getTerrainHeight, addLootContainer, setExtractFireLit, isPointInShelter, getWarmthBoostAt, resolveCollision, update,
  }
}
