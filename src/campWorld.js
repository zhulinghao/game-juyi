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

export const CAMP_WORLD = {
  size: 120,
  half: 52,
  waterY: -0.35,
  spawn: new THREE.Vector3(0, 0, 5.2),
  bonfirePos: new THREE.Vector3(0, 0, 0),
  stashChestPos: new THREE.Vector3(-4.8, 0, 4.2),
  departureGate: { x: 0, z: 27.5, radius: 5.4, name: '南寨出征门 · 踏雪入荒' },
  eastMarketGate: { x: 31.5, z: 4.5, radius: 5.0, name: '东坡鬼市门 · 赴梁山黑市' },
  pondCenter: new THREE.Vector3(-32, 0, -26),
  plots: [
    { id: 'refugee', name: '梁山难民营', short: '难民营', x: 16, z: -17.5, interactX: 11.8, interactZ: -12.0, tab: 'build' },
    { id: 'hall', name: '聚义忠义堂', short: '忠义堂', x: 0, z: -18, interactX: 0, interactZ: -11.2, tab: 'mercs' },
    { id: 'smith', name: '汤隆铁匠炉', short: '铁匠炉', x: -20, z: -4, interactX: -14.2, interactZ: -0.5, tab: 'build' },
    { id: 'clinic', name: '安道全医馆', short: '安氏医馆', x: 20, z: -4, interactX: 14.2, interactZ: -0.5, tab: 'build' },
    { id: 'tavern', name: '朱贵酒肆栈', short: '朱贵酒肆', x: -18, z: 14, interactX: -12.6, interactZ: 17.5, tab: 'build' },
    { id: 'watchtower', name: '山寨瞭望哨', short: '瞭望哨塔', x: 19, z: 14, interactX: 14.2, interactZ: 17.2, tab: 'build' },
  ],
}

export function getCampTerrainHeight(x, z) {
  // Scenic snowy Liangshan mountaintop plateau!
  let h = (fbm2(x * 0.03 + 1.7, z * 0.03 + 4.1, 3) - 0.5) * 1.4
  const distCenter = Math.hypot(x, z)
  // Flat central plaza & building terrace ring
  if (distCenter < 33) {
    const f = Math.min(1, (33 - distCenter) / 8.0)
    h = h * (1 - f) + 0.16 * f
  }
  // Dramatic outer mountain rim rising around the 120x120 stronghold
  const edge = Math.max(Math.abs(x) - 44, Math.abs(z) - 44, 0)
  h += Math.min(edge * 0.42, 4.6)

  // Mountain overlook frozen pond in NW corner
  const dPond = Math.hypot(x - CAMP_WORLD.pondCenter.x, z - CAMP_WORLD.pondCenter.z)
  if (dPond < 10.5) {
    const dip = Math.min(1, (10.5 - dPond) / 3.2)
    h = h * (1 - dip) + (-1.1) * dip
  }
  return h
}

function getCampPathDist(x, z) {
  const segs = [
    [[0, 0], [0, -17]],
    [[0, 0], [16, -17.5]],
    [[0, 0], [-20, -4]],
    [[0, 0], [20, -4]],
    [[0, 0], [-18, 14]],
    [[0, 0], [19, 14]],
    [[0, 0], [0, 36]],
    [[0, 0], [33, 4.5]],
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

export function buildStrongholdWorld(scene, globalUniforms, textures, campState = {}) {
  const rng = mulberry32(9088)
  const mats = createWorldMaterials(globalUniforms, textures)
  const baseColliders = []
  const baseBoxColliders = []
  const baseHearths = []
  const baseLanterns = []
  const treeSpots = []
  const rockSpots = []
  const waterMeshes = []
  const breakables = []

  // Per-plot dynamic records so upgrading a building updates 3D meshes & colliders instantly!
  const plotData = {}

  // 1. 120x120 Snowy Liangshan Mountain Terrain
  const segs = 96
  const terrainGeo = new THREE.PlaneGeometry(CAMP_WORLD.size, CAMP_WORLD.size, segs, segs)
  terrainGeo.rotateX(-Math.PI / 2)
  const tPos = terrainGeo.attributes.position
  const tCols = new Float32Array(tPos.count * 3)
  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i), z = tPos.getZ(i)
    tPos.setY(i, getCampTerrainHeight(x, z))
    const dCenter = Math.hypot(x, z)
    const dPath = getCampPathDist(x, z)
    const dPond = Math.hypot(x - CAMP_WORLD.pondCenter.x, z - CAMP_WORLD.pondCenter.z)
    const stoneW = Math.max(
      dCenter < 11.5 ? Math.min(1, (11.5 - dCenter) / 2.6) : 0,
      Math.hypot(x, z - 27.5) < 6.5 ? 0.85 : 0,
    )
    const dirtW = Math.max(0, Math.min(1, 1 - (dPath - 1.5) / 2.2))
    const shoreW = dPond < 11.5 ? Math.min(1, (11.5 - dPond) / 3.0) : 0
    tCols[i * 3] = dirtW; tCols[i * 3 + 1] = stoneW; tCols[i * 3 + 2] = shoreW
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(tCols, 3))
  terrainGeo.computeVertexNormals()
  scene.add(new THREE.Mesh(terrainGeo, mats.terrain))

  // Frozen Mountain Pond in NW Overlook (depth-stamped Voronoi ice + 3D floating floes!)
  const pondGeo = buildDepthWaterDisk(
    9.8,
    CAMP_WORLD.pondCenter.x,
    CAMP_WORLD.pondCenter.z,
    CAMP_WORLD.waterY,
    getCampTerrainHeight,
    10,
    36,
  )
  const pondMesh = new THREE.Mesh(pondGeo, mats.water)
  pondMesh.position.set(CAMP_WORLD.pondCenter.x, CAMP_WORLD.waterY, CAMP_WORLD.pondCenter.z)
  scene.add(pondMesh); waterMeshes.push(pondMesh)
  for (const [ox, oz, fr, sd] of [[-2.2, 1.8, 1.15, 611], [2.8, -1.6, 1.25, 612], [-0.5, -3.2, 1.0, 613]]) {
    const fl = buildFloatingIceFloe(mats.ice, fr, sd)
    fl.position.set(CAMP_WORLD.pondCenter.x + ox, CAMP_WORLD.waterY, CAMP_WORLD.pondCenter.z + oz)
    fl.rotation.y = sd * 0.9
    scene.add(fl)
  }

  // 2. Central Roaring Liangshan Gathering Bonfire Plaza (0, 0)
  const bf = buildHearthBrazier(mats, 1.55, true)
  const bfY = getCampTerrainHeight(0, 0)
  bf.group.position.set(0, bfY, 0)
  scene.add(bf.group)
  baseColliders.push({ x: 0, z: 0, r: 1.2 })
  baseHearths.push({ x: 0, y: bfY + 1.0, z: 0, scale: 1.55, lit: true, ...bf })

  // Stone fire-ring benches & twin "替天行道" crimson war banners flanking plaza!
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25
    const bx = Math.cos(a) * 3.8, bz = Math.sin(a) * 3.8
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.44, 0.55), mats.wood)
    bench.position.set(bx, getCampTerrainHeight(bx, bz) + 0.22, bz)
    bench.rotation.y = -a + Math.PI * 0.5
    scene.add(bench)
    baseColliders.push({ x: bx, z: bz, r: 0.72 })
  }

  function addFlagPost(parent, x, z, isLiangshan = true) {
    const y = getCampTerrainHeight(x, z)
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 5.8, 6), mats.wood)
    pole.position.set(x, y + 2.9, z); parent.add(pole)
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 2.25, 4, 8), isLiangshan ? mats.strongholdBanner : mats.banner)
    flag.position.set(x + 0.56, y + 4.55, z); parent.add(flag)
  }
  addFlagPost(scene, -7.2, -5.8, true)
  addFlagPost(scene, 7.2, -5.8, true)

  // 3. Stronghold Stash & Supply Chest beside central plaza!
  const sc = CAMP_WORLD.stashChestPos
  const scY = getCampTerrainHeight(sc.x, sc.z)
  const chestG = new THREE.Group(); chestG.position.set(sc.x, scY, sc.z); chestG.rotation.y = 0.5
  const cBody = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.78, 0.92), mats.crimsonWood)
  cBody.position.y = 0.39; chestG.add(cBody)
  const cBand = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 0.96), mats.gold)
  cBand.position.y = 0.68; chestG.add(cBand)
  const cGlint = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), mats.goldGlint)
  cGlint.position.y = 1.25; chestG.add(cGlint)
  scene.add(chestG)
  baseColliders.push({ x: sc.x, z: sc.z, r: 0.85 })

  // 4. Grand South Departure Gate (南寨出征门 · 踏雪入荒, z = 27.5)
  const gx = CAMP_WORLD.departureGate.x, gz = CAMP_WORLD.departureGate.z
  const gY = getCampTerrainHeight(gx, gz)
  const gateG = new THREE.Group(); gateG.position.set(gx, gY, gz)
  for (const sx of [-4.2, 4.2]) {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(2.1, 4.4, 2.1), mats.stone)
    tower.position.set(sx, 2.2, 0); gateG.add(tower)
    const cap = new THREE.Mesh(new THREE.ConeGeometry(1.9, 1.3, 4), mats.roof)
    cap.position.set(sx, 5.05, 0); cap.rotation.y = Math.PI * 0.25; gateG.add(cap)
    baseBoxColliders.push({ minX: gx + sx - 1.1, maxX: gx + sx + 1.1, minZ: gz - 1.1, maxZ: gz + 1.1 })
  }
  const archBeam = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.52, 0.75), mats.crimsonWood)
  archBeam.position.set(0, 4.2, 0); gateG.add(archBeam)
  const archRoof = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.3, 1.85), mats.roof)
  archRoof.position.set(0, 4.78, 0); gateG.add(archRoof)
  const plaque = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.72, 0.22), mats.gold)
  plaque.position.set(0, 4.15, 0.42); gateG.add(plaque)
  scene.add(gateG)

  // 4b. East Slope Black-Market Archway (东坡鬼市门 · 直通独立 3D 梁山黑市, x=31.5, z=4.5)
  const em = CAMP_WORLD.eastMarketGate
  const emY = getCampTerrainHeight(em.x, em.z)
  const emGate = new THREE.Group(); emGate.position.set(em.x, emY, em.z); emGate.rotation.y = Math.PI * 0.5
  for (const sx of [-3.2, 3.2]) {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(1.45, 3.85, 1.45), mats.darkStone)
    pil.position.set(sx, 1.92, 0); emGate.add(pil)
    const cap = new THREE.Mesh(new THREE.ConeGeometry(1.35, 1.05, 4), mats.roof)
    cap.position.set(sx, 4.35, 0); cap.rotation.y = Math.PI * 0.25; emGate.add(cap)
    baseBoxColliders.push({ minX: em.x - 0.85, maxX: em.x + 0.85, minZ: em.z + sx - 0.85, maxZ: em.z + sx + 0.85 })
  }
  const emBeam = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.44, 0.62), mats.wood)
  emBeam.position.set(0, 3.65, 0); emGate.add(emBeam)
  const emRoof = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.26, 1.48), mats.roof)
  emRoof.position.set(0, 4.15, 0); emGate.add(emRoof)
  const ghostMat = createPixelMaterial(globalUniforms, {
    color: '#6ce2c4', emissive: '#34d4b0', emissiveIntensity: 1.5, edgeProfile: 0.2, receiveShadow: 0.0,
  })
  const emPlaque = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.62, 0.20), ghostMat)
  emPlaque.position.set(0, 3.62, -0.34); emGate.add(emPlaque)
  for (const sx of [-2.4, 2.4]) {
    const gLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.44, 6), ghostMat)
    gLamp.position.set(sx, 3.12, -0.25); emGate.add(gLamp)
  }
  scene.add(emGate)
  const emFire = buildHearthBrazier(mats, 0.92, true)
  const emFy = getCampTerrainHeight(em.x - 2.6, em.z + 2.6)
  emFire.group.position.set(em.x - 2.6, emFy, em.z + 2.6)
  scene.add(emFire.group)
  baseColliders.push({ x: em.x - 2.6, z: em.z + 2.6, r: 0.72 })
  baseHearths.push({ x: em.x - 2.6, y: emFy + 0.65, z: em.z + 2.6, scale: 0.92, lit: true, ...emFire })
  const emCrates = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.78, 0.95), mats.plainWood)
  emCrates.position.set(em.x - 2.2, getCampTerrainHeight(em.x - 2.2, em.z - 2.7) + 0.39, em.z - 2.7)
  scene.add(emCrates)
  baseColliders.push({ x: em.x - 2.2, z: em.z - 2.7, r: 0.8 })

  // Twin Departure Braziers & Red Lanterns lighting the road out to Cangzhou!
  for (const sx of [-3.2, 3.2]) {
    const h = buildHearthBrazier(mats, 1.0, true)
    const hy = getCampTerrainHeight(gx + sx, gz - 2.4)
    h.group.position.set(gx + sx, hy, gz - 2.4)
    scene.add(h.group)
    baseColliders.push({ x: gx + sx, z: gz - 2.4, r: 0.75 })
    baseHearths.push({ x: gx + sx, y: hy + 0.65, z: gz - 2.4, scale: 1.0, lit: true, ...h })
  }
  for (const [lx, lz] of [[-5.6, 25.0], [5.6, 25.0], [-5.2, -10.0], [5.2, -10.0]]) {
    const l = buildRedLanternPost(mats, 3.1)
    l.group.position.set(lx, getCampTerrainHeight(lx, lz), lz)
    scene.add(l.group)
    baseLanterns.push({ x: lx, y: getCampTerrainHeight(lx, lz) + 2.5, z: lz, pivot: l.lanternPivot })
  }

  // Timber Perimeter Palisade Stakes framing South/East/West mountain stronghold
  for (let i = -8; i <= 8; i++) {
    if (Math.abs(i) <= 1) continue
    const px = i * 4.4, pz = 28.2
    const pal = new THREE.Mesh(new THREE.BoxGeometry(4.1, 2.2, 0.42), mats.wood)
    pal.position.set(px, getCampTerrainHeight(px, pz) + 1.0, pz)
    scene.add(pal)
    baseBoxColliders.push({ minX: px - 2.05, maxX: px + 2.05, minZ: pz - 0.25, maxZ: pz + 0.25 })
  }

  // =========================================================================
  // 5 DYNAMIC 3D STRONGHOLD BUILDING PLOTS (Lv 0 -> Lv 1 -> Lv 2 -> Lv 3!)
  // =========================================================================
  function rebuildBuilding(id, lv) {
    const plot = CAMP_WORLD.plots.find((p) => p.id === id)
    if (!plot) return
    if (plotData[id] && plotData[id].group) {
      scene.remove(plotData[id].group)
    }

    const pg = new THREE.Group()
    scene.add(pg)
    const pCol = []
    const pBox = []
    const pBlds = []
    const pHearths = []
    const pLanterns = []

    const cx = plot.x, cz = plot.z
    const by = getCampTerrainHeight(cx, cz)

    if (lv <= 0) {
      // Lv 0: Snowy Construction Site with Timber Foundation Stakes & Blueprint Sign!
      const pad = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.16, 5.8), mats.darkStone)
      pad.position.set(cx, by + 0.08, cz); pg.add(pad)
      for (const sx of [-3.2, 3.2]) {
        for (const sz of [-2.5, 2.5]) {
          const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 1.35, 6), mats.wood)
          stake.position.set(cx + sx, by + 0.68, cz + sz); pg.add(stake)
        }
      }
      // Timber material stack + glowing blueprint lectern
      const logs = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.48, 0.85), mats.plainWood)
      logs.position.set(cx - 1.4, by + 0.34, cz - 0.8); pg.add(logs)
      const signPost = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.3, 0.18), mats.wood)
      signPost.position.set(cx + 1.4, by + 0.65, cz + 1.4); pg.add(signPost)
      const board = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.72, 0.12), mats.paperGlow)
      board.position.set(cx + 1.4, by + 1.25, cz + 1.4); pg.add(board)
      pCol.push({ x: cx, z: cz, r: 2.2 })
    } else if (id === 'watchtower') {
      // Watchtower grows vertically across Lv.1 -> Lv.5!
      const tier = Math.min(5, lv)
      const baseW = 3.5 + tier * 0.48
      const h = 2.6 + tier * 1.15
      const body = new THREE.Mesh(new THREE.BoxGeometry(baseW, h, baseW), tier >= 3 ? mats.stone : mats.wood)
      body.position.set(cx, by + h * 0.5, cz); pg.add(body)
      pBox.push({ minX: cx - baseW * 0.5, maxX: cx + baseW * 0.5, minZ: cz - baseW * 0.5, maxZ: cz + baseW * 0.5 })
      const deck = new THREE.Mesh(new THREE.BoxGeometry(baseW + 1.1, 0.24, baseW + 1.1), mats.plainWood)
      deck.position.set(cx, by + h + 0.12, cz); pg.add(deck)
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.8, 0.18), tier >= 3 ? mats.crimsonWood : mats.wood)
          post.position.set(cx + sx * (baseW * 0.48), by + h + 1.0, cz + sz * (baseW * 0.48)); pg.add(post)
        }
      }
      if (tier >= 2) {
        const roof = new THREE.Mesh(new THREE.ConeGeometry(baseW * 0.92, 1.75, 4), mats.roof)
        roof.position.set(cx, by + h + 2.6, cz); roof.rotation.y = Math.PI * 0.25; pg.add(roof)
      }
      const fire = buildHearthBrazier(mats, 0.75 + Math.min(3, tier) * 0.12, true)
      fire.group.position.set(cx, by + h + 0.24, cz); pg.add(fire.group)
      pHearths.push({ x: cx, y: by + h + 1.1, z: cz, scale: 0.9, lit: true, ...fire })
      if (tier >= 3) addFlagPost(pg, cx + baseW * 0.62, cz + baseW * 0.4, true)
      if (tier >= 4) addFlagPost(pg, cx - baseW * 0.62, cz + baseW * 0.4, true)
    } else if (id === 'refugee') {
      // 《聚义》梁山难民营: Lv.1 防风草棚粥灶(默认) -> Lv.2 暖棚粥坊 -> Lv.3 护民义仓坊!
      if (lv === 1) {
        // Warm compacted shelter platform + twin canvas/straw lean-to tents + steaming soup cauldron hearth!
        const pad = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.14, 6.4), mats.darkStone)
        pad.position.set(cx, by + 0.07, cz); pg.add(pad)
        for (const sx of [-2.3, 2.3]) {
          const tent = new THREE.Group()
          tent.position.set(cx + sx, by + 0.14, cz - 1.15)
          const roofL = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 2.7), mats.plainWood)
          roofL.position.set(-0.62, 1.32, 0); roofL.rotation.z = 0.56; tent.add(roofL)
          const roofR = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 2.7), mats.plainWood)
          roofR.position.set(0.62, 1.32, 0); roofR.rotation.z = -0.56; tent.add(roofR)
          const backW = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.45, 0.16), mats.wood)
          backW.position.set(0, 0.75, -1.25); tent.add(backW)
          for (const px of [-1.15, 1.15]) {
            const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 1.85, 6), mats.wood)
            pole.position.set(px, 0.92, 1.18); tent.add(pole)
          }
          // Warm straw bedding mat inside shelter
          const bed = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.16, 1.65), mats.gold)
          bed.position.set(0, 0.09, -0.2); tent.add(bed)
          pg.add(tent)
          pBox.push({ minX: cx + sx - 1.4, maxX: cx + sx + 1.4, minZ: cz - 2.5, maxZ: cz + 0.15 })
        }
        // Central steaming iron soup cauldron over warm fire!
        const potFire = buildHearthBrazier(mats, 0.92, true)
        potFire.group.position.set(cx, by + 0.14, cz + 1.25); pg.add(potFire.group)
        const cauldron = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.42, 0.55, 8), mats.darkStone)
        cauldron.position.set(cx, by + 0.88, cz + 1.25); pg.add(cauldron)
        const soup = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.06, 8), mats.paperGlow)
        soup.position.set(cx, by + 1.14, cz + 1.25); pg.add(soup)
        pCol.push({ x: cx, z: cz + 1.25, r: 0.9 })
        pHearths.push({ x: cx, y: by + 0.9, z: cz + 1.25, scale: 1.0, lit: true, ...potFire })

        const lp = buildRedLanternPost(mats, 2.8)
        lp.group.position.set(cx - 3.6, by, cz + 2.0); pg.add(lp.group)
        pLanterns.push({ x: cx - 3.6, y: by + 2.3, z: cz + 2.0, pivot: lp.lanternPivot })
      } else {
        // Lv.2 暖棚粥坊 -> Lv.3 护民义仓坊 (full enterable Song shelter lodge + outdoor soup-kitchen cauldron & grain crates!)
        const [bw, bd, bh] = lv >= 3 ? [10.8, 8.0, 3.45] : [9.0, 6.8, 3.05]
        buildEnterableBuilding({
          scene: pg, globalUniforms, textures, mats, boxColliders: pBox, buildings: pBlds,
          name: lv >= 3 ? '梁山护民义仓 Lv.3' : '梁山难民暖棚 Lv.2',
          cx, cz, w: bw, d: bd, wallH: bh, doorSide: 'south', doorW: 2.9,
          wallMat: lv >= 3 ? mats.shrineWall : mats.wood, floorMat: mats.woodFloor,
          roofColor: lv >= 3 ? '#46546a' : '#6a7484',
          withRedBanner: lv >= 3,
          isTemple: lv >= 3,
          customHeightFn: getCampTerrainHeight,
        })
        // Indoor warming hearth
        const ih = buildHearthBrazier(mats, 0.95, true)
        ih.group.position.set(cx, by + 0.24, cz - 0.6); pg.add(ih.group)
        pHearths.push({ x: cx, y: by + 0.95, z: cz - 0.6, scale: 1.0, lit: true, ...ih })
        // Outdoor steaming iron soup cauldron & stacked relief grain sacks!
        const caulX = cx - 2.6, caulZ = cz + bd * 0.5 + 1.55
        const ofire = buildHearthBrazier(mats, 0.88, true)
        ofire.group.position.set(caulX, by, caulZ); pg.add(ofire.group)
        const cauldron = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.46, 0.62, 8), mats.darkStone)
        cauldron.position.set(caulX, by + 0.78, caulZ); pg.add(cauldron)
        const soup = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 0.06, 8), mats.paperGlow)
        soup.position.set(caulX, by + 1.08, caulZ); pg.add(soup)
        pCol.push({ x: caulX, z: caulZ, r: 0.95 })
        pHearths.push({ x: caulX, y: by + 0.85, z: caulZ, scale: 0.95, lit: true, ...ofire })
        // Relief grain crates & warm timber stacks
        for (let k = 0; k < (lv >= 3 ? 3 : 2); k++) {
          const sack = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.68, 0.75), k % 2 === 0 ? mats.plainWood : mats.gold)
          sack.position.set(cx + 2.4 + k * 0.85, by + 0.34, cz + bd * 0.5 + 1.15); pg.add(sack)
        }
        const lp = buildRedLanternPost(mats, 3.0)
        lp.group.position.set(cx + 2.8, by, cz + bd * 0.5 + 2.2); pg.add(lp.group)
        pLanterns.push({ x: cx + 2.8, y: by + 2.5, z: cz + bd * 0.5 + 2.2, pivot: lp.lanternPivot })
        if (lv >= 3) addFlagPost(pg, cx - bw * 0.5 - 1.0, cz + bd * 0.35, true)
      }
    } else {
      // Enterable Song Architecture evolving across Lv 1 -> Lv 5!
      const dimIdx = Math.max(0, Math.min(2, lv - 1))
      const dims = {
        hall: [[9.4, 7.2, 3.1], [11.4, 8.6, 3.4], [13.6, 9.8, 3.8]][dimIdx],
        smith: [[8.2, 6.6, 2.9], [9.6, 7.6, 3.2], [11.2, 8.6, 3.5]][dimIdx],
        clinic: [[8.0, 6.6, 2.9], [9.6, 7.6, 3.2], [11.0, 8.4, 3.5]][dimIdx],
        tavern: [[8.8, 7.0, 3.0], [10.4, 8.0, 3.2], [12.0, 9.0, 3.5]][dimIdx],
      }[id]
      const [baseBw, baseBd, baseBh] = dims
      const extraLv = Math.max(0, lv - 3)
      const bw = baseBw + extraLv * 0.75
      const bd = baseBd + extraLv * 0.45
      const bh = baseBh + extraLv * 0.28
      const doorSide = id === 'smith' ? 'east' : id === 'clinic' ? 'west' : 'south'
      const wallMat = (id === 'hall' || id === 'clinic') && lv >= 2 ? mats.shrineWall : id === 'smith' && lv >= 2 ? mats.stone : mats.wood
      const roofCol = lv >= 3 ? '#46546a' : lv === 2 ? '#5d6b7e' : '#747e8c'

      buildEnterableBuilding({
        scene: pg, globalUniforms, textures, mats, boxColliders: pBox, buildings: pBlds,
        name: `${plot.name} Lv.${lv}`, cx, cz, w: bw, d: bd, wallH: bh, doorSide, doorW: 2.8,
        wallMat, floorMat: mats.woodFloor, roofColor: roofCol,
        withRedBanner: id === 'hall' && lv >= 2,
        withWineBanner: id === 'tavern',
        isTemple: lv >= 3,
        customHeightFn: getCampTerrainHeight,
      })

      // Interior iconic props per building!
      const h = buildHearthBrazier(mats, id === 'smith' ? 1.15 : 0.85, true)
      h.group.position.set(cx, by + 0.24, cz - 0.8); pg.add(h.group)
      pHearths.push({ x: cx, y: by + 0.9, z: cz - 0.8, scale: 0.95, lit: true, ...h })

      if (id === 'smith') {
        const anvil = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.72, 0.56), mats.bronze)
        anvil.position.set(cx + 1.8, by + 0.6, cz + 0.6); pg.add(anvil)
        pCol.push({ x: cx + 1.8, z: cz + 0.6, r: 0.68 })
      } else if (id === 'clinic') {
        const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.5, 0.55), mats.crimsonWood)
        shelf.position.set(cx, by + 1.0, cz - bd * 0.34); pg.add(shelf)
        const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.45, 7), mats.porcelain)
        jar.position.set(cx + 1.6, by + 0.48, cz + 0.9); pg.add(jar)
      } else if (id === 'tavern') {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.92, 0.72), mats.crimsonWood)
        bar.position.set(cx - 1.2, by + 0.7, cz - bd * 0.22); pg.add(bar)
      } else if (id === 'hall') {
        const throne = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.1, 1.1), mats.crimsonWood)
        throne.position.set(cx, by + 0.78, cz - bd * 0.28); pg.add(throne)
        if (lv >= 3) {
          const goldCrest = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.38, 0.38), mats.gold)
          goldCrest.position.set(cx, by + bh + 1.82, cz); pg.add(goldCrest)
        }
      }

      // Flanking lanterns for Lv.2+ & Grand Gold Ridge Banner on Lv.4–5!
      if (lv >= 2) {
        const lp = buildRedLanternPost(mats, 3.0)
        const lx = cx + (doorSide === 'east' ? bw * 0.5 + 1.2 : doorSide === 'west' ? -bw * 0.5 - 1.2 : -2.6)
        const lz = cz + (doorSide === 'south' ? bd * 0.5 + 1.2 : 2.2)
        lp.group.position.set(lx, getCampTerrainHeight(lx, lz), lz); pg.add(lp.group)
        pLanterns.push({ x: lx, y: getCampTerrainHeight(lx, lz) + 2.5, z: lz, pivot: lp.lanternPivot })
      }
      if (lv >= 4) {
        addFlagPost(pg, cx + bw * 0.5 + 0.9, cz + bd * 0.45, true)
      }
      if (lv >= 5) {
        const crown = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.42, 0.34, 0.34), mats.gold)
        crown.position.set(cx, by + bh + 1.92, cz); pg.add(crown)
      }
    }

    plotData[id] = { group: pg, colliders: pCol, boxColliders: pBox, buildings: pBlds, hearths: pHearths, lanterns: pLanterns, lv }
  }

  for (const p of CAMP_WORLD.plots) {
    const defLv = p.id === 'refugee' ? 1 : 0
    rebuildBuilding(p.id, campState[p.id] ?? defLv)
  }

  // 5. Lush Mountain Pine & Autumn Maple Forest Ring around the 120x120 Stronghold!
  function isClearCamp(x, z) {
    if (Math.abs(x) > 49 || Math.abs(z) > 49) return false
    if (Math.hypot(x, z) < 12.5) return false
    if (getCampPathDist(x, z) < 3.6) return false
    if (Math.hypot(x - CAMP_WORLD.pondCenter.x, z - CAMP_WORLD.pondCenter.z) < 11.2) return false
    if (Math.hypot(x, z - 27.5) < 9.5) return false
    if (Math.hypot(x - CAMP_WORLD.eastMarketGate.x, z - CAMP_WORLD.eastMarketGate.z) < 8.5) return false
    for (const p of CAMP_WORLD.plots) {
      if (Math.hypot(x - p.x, z - p.z) < 9.8) return false
    }
    return true
  }

  let trees = 0
  for (let a = 0; a < 900 && trees < 96; a++) {
    const tx = (rng() - 0.5) * 96, tz = (rng() - 0.5) * 96
    if (!isClearCamp(tx, tz)) continue
    let ov = false
    for (const c of baseColliders) if (Math.hypot(tx - c.x, tz - c.z) < 4.2) { ov = true; break }
    if (ov) continue
    const roll = rng()
    const variant = roll < 0.62 ? 'pine' : roll < 0.94 ? 'oak' : 'bare'
    const tree = buildWinterTree(mats.bark, mats.pineFoliage, mats.oakFoliage, 3.3 + rng() * 2.0, 700 + a * 17, variant)
    tree.position.set(tx, getCampTerrainHeight(tx, tz) - 0.08, tz)
    tree.rotation.y = rng() * Math.PI * 2
    scene.add(tree)
    baseColliders.push({ x: tx, z: tz, r: 0.45 })
    treeSpots.push({ x: tx, z: tz, variant })
    trees++
  }

  let rocks = 0
  for (let a = 0; a < 280 && rocks < 28; a++) {
    const rx = (rng() - 0.5) * 94, rz = (rng() - 0.5) * 94
    if (!isClearCamp(rx, rz)) continue
    const rad = 0.8 + rng() * 1.15
    const rock = buildBoulder(mats.boulder, rad, 1400 + a * 23)
    rock.position.set(rx, getCampTerrainHeight(rx, rz) - 0.08, rz)
    rock.rotation.y = rng() * Math.PI * 2
    scene.add(rock)
    baseColliders.push({ x: rx, z: rz, r: rad * 0.76 })
    rockSpots.push({ x: rx, z: rz, r: rad })
    rocks++
  }

  function getAllBuildings() {
    const out = []
    for (const k of Object.keys(plotData)) out.push(...plotData[k].buildings)
    return out
  }

  function getAllHearths() {
    const out = [...baseHearths]
    for (const k of Object.keys(plotData)) out.push(...plotData[k].hearths)
    return out
  }

  function isPointInShelter(x, z) {
    for (const b of getAllBuildings()) {
      if (x > b.minX + 0.3 && x < b.maxX - 0.3 && z > b.minZ + 0.3 && z < b.maxZ - 0.3) return b.name
    }
    return null
  }

  function getWarmthBoostAt(x, z) {
    // Stronghold is always cozy & warm!
    return 12.0
  }

  function resolveCollision(x, z, radius) {
    let rx = Math.max(-CAMP_WORLD.half, Math.min(CAMP_WORLD.half, x))
    let rz = Math.max(-CAMP_WORLD.half, Math.min(CAMP_WORLD.half, z))
    const allC = [...baseColliders]
    const allB = [...baseBoxColliders]
    for (const k of Object.keys(plotData)) {
      allC.push(...plotData[k].colliders)
      allB.push(...plotData[k].boxColliders)
    }
    for (const c of allC) {
      const dx = rx - c.x, dz = rz - c.z, d = Math.hypot(dx, dz), minD = c.r + radius
      if (d < minD && d > 0.0001) { const p = minD - d; rx += (dx / d) * p; rz += (dz / d) * p }
    }
    for (const b of allB) {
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
    const dPond = Math.hypot(rx - CAMP_WORLD.pondCenter.x, rz - CAMP_WORLD.pondCenter.z)
    if (dPond < 9.4) {
      const ang = Math.atan2(rz - CAMP_WORLD.pondCenter.z, rx - CAMP_WORLD.pondCenter.x)
      rx = CAMP_WORLD.pondCenter.x + Math.cos(ang) * 9.4
      rz = CAMP_WORLD.pondCenter.z + Math.sin(ang) * 9.4
    }
    return { x: rx, z: rz }
  }

  // Subtle Diegetic 3D Guiding Beacon (breathes softly over current onboarding plot/gate!)
  const guideBeacon = new THREE.Group()
  const gRing = new THREE.Mesh(
    new THREE.RingGeometry(2.25, 2.65, 24),
    createPixelMaterial(globalUniforms, { color: '#f5b838', emissive: '#e63226', emissiveIntensity: 1.55, side: THREE.DoubleSide, edgeProfile: 0.0, receiveShadow: 0.0 }),
  )
  gRing.rotation.x = -Math.PI * 0.5
  gRing.position.y = 0.26
  guideBeacon.add(gRing)
  const gInnerRing = new THREE.Mesh(
    new THREE.RingGeometry(1.15, 1.38, 20),
    createPixelMaterial(globalUniforms, { color: '#ffe594', emissive: '#f0b842', emissiveIntensity: 1.4, side: THREE.DoubleSide, edgeProfile: 0.0, receiveShadow: 0.0 }),
  )
  gInnerRing.rotation.x = -Math.PI * 0.5
  gInnerRing.position.y = 0.27
  guideBeacon.add(gInnerRing)
  const gGem = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.42, 0),
    createPixelMaterial(globalUniforms, { color: '#ffdf78', emissive: '#e63226', emissiveIntensity: 1.35, edgeProfile: 0.0, receiveShadow: 0.0 }),
  )
  gGem.position.y = 3.25
  guideBeacon.add(gGem)
  guideBeacon.visible = false
  scene.add(guideBeacon)

  function setGuideTarget(x, z) {
    if (x === null || z === null) { guideBeacon.visible = false; return }
    guideBeacon.position.set(x, getCampTerrainHeight(x, z), z)
    guideBeacon.visible = true
  }

  function update(dt, time, mood, heroPos) {
    if (guideBeacon.visible) {
      gRing.rotation.z = time * 0.85
      gInnerRing.rotation.z = -time * 1.25
      const pulse = 1.0 + Math.sin(time * 3.4) * 0.09
      gRing.scale.set(pulse, pulse, 1)
      gGem.rotation.y = time * 2.2
      gGem.position.y = 3.25 + Math.sin(time * 3.0) * 0.28
    }
    cGlint.rotation.y = time * 2.0
    cGlint.position.y = 1.22 + Math.sin(time * 2.8) * 0.08
    const allLanterns = [...baseLanterns]
    const allHearths = getAllHearths()
    for (const k of Object.keys(plotData)) allLanterns.push(...plotData[k].lanterns)

    for (let i = 0; i < allLanterns.length; i++) {
      allLanterns[i].pivot.rotation.z = Math.sin(time * 2.4 + i * 1.3) * 0.14
    }
    for (const b of getAllBuildings()) {
      const inside =
        heroPos.x > b.minX - 0.5 && heroPos.x < b.maxX + 0.5 &&
        heroPos.z > b.minZ - 0.5 && heroPos.z < b.maxZ + 1.4
      b.fade = THREE.MathUtils.lerp(b.fade, inside ? 1.0 : 0.0, Math.min(1, dt * 8.5))
      for (const m of b.roofMats) m.uniforms.uDitherFade.value = b.fade
    }

    // Dynamic 11-slot Point Light Pool
    const candidates = []
    for (let i = 0; i < allHearths.length; i++) {
      const h = allHearths[i]; if (!h.lit) continue
      const flicker = 1.0 + Math.sin(time * 10.5 + i * 2.1) * 0.08
      candidates.push({
        x: h.x, y: h.y + 0.9, z: h.z, dist: Math.hypot(h.x - heroPos.x, h.z - heroPos.z),
        r: 1.0, g: 0.48, b: 0.16, radius: 16.0 * h.scale,
        intensity: mood.fireLightIntensity * flicker * (0.85 + 0.25 * h.scale),
      })
    }
    for (let i = 0; i < allLanterns.length; i++) {
      const l = allLanterns[i]
      candidates.push({
        x: l.x, y: l.y, z: l.z, dist: Math.hypot(l.x - heroPos.x, l.z - heroPos.z),
        r: 1.0, g: 0.35, b: 0.16, radius: 11.0,
        intensity: mood.lanternLightIntensity * (1.0 + Math.sin(time * 7.0 + i) * 0.07),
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
    isCamp: true,
    treeSpots, rockSpots, waterMeshes, breakables,
    lootContainers: [], codeNotes: [], shopkeepers: [], shopZones: [],
    get buildings() { return getAllBuildings() },
    get hearths() { return getAllHearths() },
    getTerrainHeight: getCampTerrainHeight,
    rebuildBuilding,
    setGuideTarget,
    isPointInShelter,
    getWarmthBoostAt,
    resolveCollision,
    update,
  }
}
