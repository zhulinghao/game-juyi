import * as THREE from 'three'
import { mulberry32 } from './config.js'
import { rollLoot, createItemInstance } from './items.js'
import { createPixelMaterial } from './pixelMaterial.js'
import {
  buildExtractionWorld,
  createWorldMaterials,
  buildWinterTree,
  buildBoulder,
  buildHearthBrazier,
  buildRedLanternPost,
  buildEnterableBuilding,
  buildConvoyCart,
  createLootContainerMesh,
  createInteriorPropHelpers,
  stampWaterShoreAttr,
  buildFloatingIceFloe,
} from './world.js'
import { STAGE_MAPS, getMapById, HUANGNIGANG_CONVOY_ROUTE } from './maps.js'

/**
 * Shared dynamic point-light pool & common world runtime updater for Map 2 & Map 3
 */
function createWorldRuntime({
  mapDef, scene, globalUniforms, mats,
  colliders, boxColliders, buildings, treeSpots, rockSpots,
  hearths, lanterns, lootContainers, codeNotes, vaultCodes,
  shopkeepers, shopZones, breakables, waterMeshes, extractFires,
  boats = [], extraUpdate = null, extraCollision = null, rng,
}) {
  let chestCounter = lootContainers.length + 1
  const getHeight = mapDef.getTerrainHeight

  function addLootContainer(name, kind, tableName, x, z, rotY = 0, minC = 2, maxC = 3, forcedItem = null, yOffset = 0, vaultMeta = null, displayMeta = null) {
    const y = getHeight(x, z) + yOffset
    const { group, lidPivot, glint } = createLootContainerMesh(kind, mats)
    group.position.set(x, y, z)
    group.rotation.y = rotY
    scene.add(group)
    const bonusRoll = mapDef.lootMult >= 1.65 ? 1 : (mapDef.lootMult >= 1.3 && (kind === 'vaultBox' || kind === 'goldChest') ? 1 : 0)
    const items = rollLoot(tableName, minC + bonusRoll, maxC + bonusRoll, rng)
    if (forcedItem) {
      if (Array.isArray(forcedItem)) {
        for (let i = forcedItem.length - 1; i >= 0; i--) {
          if (forcedItem[i]) items.unshift(forcedItem[i])
        }
      } else {
        items.unshift(forcedItem)
      }
    }
    const cleanItems = items.filter(Boolean)
    const container = {
      id: `loot_${mapDef.id}_${chestCounter++}`,
      name, kind, x, y, z, group, lidPivot, glint, items: cleanItems,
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

  function setExtractFireLit(id, lit) {
    const f = extractFires[id]
    if (!f) return
    f.lit = lit
    f.flameGroup.visible = lit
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
    let rx = Math.max(-mapDef.half, Math.min(mapDef.half, x))
    let rz = Math.max(-mapDef.half, Math.min(mapDef.half, z))
    for (const c of colliders) {
      const dx = rx - c.x, dz = rz - c.z, d = Math.hypot(dx, dz), minD = c.r + radius
      if (d < minD && d > 0.0001) {
        const p = minD - d
        rx += (dx / d) * p
        rz += (dz / d) * p
      }
    }
    for (const b of boxColliders) {
      const cx = Math.max(b.minX, Math.min(rx, b.maxX)), cz = Math.max(b.minZ, Math.min(rz, b.maxZ))
      const dx = rx - cx, dz = rz - cz, d2 = dx * dx + dz * dz
      if (d2 < radius * radius) {
        if (d2 > 0.00001) {
          const d = Math.sqrt(d2)
          rx += (dx / d) * (radius - d)
          rz += (dz / d) * (radius - d)
        } else {
          const dl = Math.abs(rx - b.minX), dr = Math.abs(b.maxX - rx), dt = Math.abs(rz - b.minZ), db = Math.abs(b.maxZ - rz)
          const m = Math.min(dl, dr, dt, db)
          if (m === dl) rx = b.minX - radius
          else if (m === dr) rx = b.maxX + radius
          else if (m === dt) rz = b.minZ - radius
          else rz = b.maxZ + radius
        }
      }
    }
    if (extraCollision) {
      const adj = extraCollision(rx, rz, radius)
      rx = adj.x; rz = adj.z
    }
    return { x: rx, z: rz }
  }

  function update(dt, time, mood, heroPos) {
    for (let i = 0; i < boats.length; i++) {
      boats[i].position.y = mapDef.waterY + 0.24 + Math.sin(time * 1.8 + i) * 0.05
      boats[i].rotation.z = Math.sin(time * 1.4 + i) * 0.04
    }
    for (let i = 0; i < lanterns.length; i++) {
      if (lanterns[i].pivot) lanterns[i].pivot.rotation.z = Math.sin(time * 2.5 + i * 1.3) * 0.14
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
    if (extraUpdate) extraUpdate(dt, time, mood, heroPos)

    // Dynamic 11-slot Point Light Pool for nearest lit hearths & red lanterns!
    const candidates = []
    for (let i = 0; i < hearths.length; i++) {
      const h = hearths[i]; if (!h.lit) continue
      const flicker = 1.0 + Math.sin(time * 11.0 + i * 2.3) * 0.09
      candidates.push({
        x: h.x, y: h.y + 0.9, z: h.z, dist: Math.hypot(h.x - heroPos.x, h.z - heroPos.z),
        r: 1.0, g: 0.48, b: 0.16, radius: 14.5 * h.scale,
        intensity: mood.fireLightIntensity * flicker * (0.82 + 0.24 * h.scale),
      })
    }
    for (let i = 0; i < lanterns.length; i++) {
      const l = lanterns[i]
      const flicker = 1.0 + Math.sin(time * 7.2 + i * 1.9) * 0.07
      candidates.push({
        x: l.x, y: l.y, z: l.z, dist: Math.hypot(l.x - heroPos.x, l.z - heroPos.z),
        r: 1.0, g: 0.34, b: 0.16, radius: 11.5,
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
    mapDef,
    colliders, boxColliders, buildings, treeSpots, rockSpots,
    hearths, lanterns, lootContainers, codeNotes, vaultCodes,
    shopkeepers, shopZones, breakables, waterMeshes,
    getTerrainHeight: getHeight,
    addLootContainer, setExtractFireLit, isPointInShelter, getWarmthBoostAt, resolveCollision, update,
  }
}

function addBreakableJar(scene, mats, breakables, getHeight, id, jx, jz, isOilJar) {
  const jy = getHeight(jx, jz)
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
  breakables.push({ id, x: jx, y: jy, z: jz, mesh: jg, broken: false, isOilJar })
}

// =========================================================================
// MAP 2 GENERATOR: 《大名府夜市商街》 — Red-Lantern Song Night Market City
// =========================================================================
function buildDamingWorld(scene, globalUniforms, textures, seed = 2026) {
  const mapDef = STAGE_MAPS.daming
  const rng = mulberry32(seed + 109)
  const getH = mapDef.getTerrainHeight
  const mats = createWorldMaterials(globalUniforms, textures)

  const colliders = [], boxColliders = [], buildings = [], treeSpots = [], rockSpots = []
  const hearths = [], lanterns = [], lootContainers = [], codeNotes = []
  const shopkeepers = [], shopZones = [], breakables = [], waterMeshes = [], boats = [], canalFloes = []
  const extractFires = {}

  const randDigit = () => Math.floor(1 + rng() * 9)
  const vaultCodes = {
    curio: `${randDigit()}${randDigit()}${randDigit()}${randDigit()}`,
    silk: `${randDigit()}${randDigit()}${randDigit()}${randDigit()}`,
    tax: `${randDigit()}${randDigit()}${randDigit()}${randDigit()}`,
  }

  const runtime = createWorldRuntime({
    mapDef, scene, globalUniforms, mats,
    colliders, boxColliders, buildings, treeSpots, rockSpots,
    hearths, lanterns, lootContainers, codeNotes, vaultCodes,
    shopkeepers, shopZones, breakables, waterMeshes, extractFires,
    boats, rng,
    extraUpdate: (dt, time) => {
      for (const fl of canalFloes) {
        fl.mesh.position.y = fl.baseY + Math.sin(time * 1.2 + fl.phase) * 0.026
        fl.mesh.rotation.y += dt * fl.rotSpeed
        fl.mesh.rotation.z = Math.sin(time * 0.9 + fl.phase) * 0.016
      }
    },
    extraCollision: (rx, rz) => {
      // Prevent walking into deep North Canal except on the wooden extraction pier at x in [2, 10]
      if (rz < -67.5 && !(rx > 1.8 && rx < 10.2 && rz > -73.2)) {
        return { x: rx, z: -67.5 }
      }
      return { x: rx, z: rz }
    },
  })
  const { addLootContainer } = runtime
  const props = createInteriorPropHelpers(scene, mats, colliders, boxColliders, lanterns, getH)

  function addHearth(x, z, scale = 1.0, lit = true, yOffset = 0) {
    const y = getH(x, z) + yOffset
    const h = buildHearthBrazier(mats, scale, lit)
    h.group.position.set(x, y, z); scene.add(h.group)
    colliders.push({ x, z, r: 0.72 * scale })
    const rec = { x, y: y + 0.65 * scale, z, scale, lit, ...h }
    hearths.push(rec)
    return rec
  }

  function addLantern(x, z, rotY = 0) {
    const y = getH(x, z)
    const l = buildRedLanternPost(mats, 3.25)
    l.group.position.set(x, y, z); l.group.rotation.y = rotY; scene.add(l.group)
    lanterns.push({ x, y: y + 2.75, z, pivot: l.lanternPivot })
    return l
  }

  function addCodeNote(vaultId, title, x, z, yOffset = 0) {
    const y = getH(x, z) + yOffset
    const g = new THREE.Group(); g.position.set(x, y, z)
    const desk = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.68, 0.68), mats.plainWood)
    desk.position.y = 0.34; g.add(desk)
    const scroll = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.09, 0.32), mats.paperGlow)
    scroll.position.set(0, 0.73, 0); scroll.rotation.y = 0.3; g.add(scroll)
    const beacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.24, 0),
      createMrtGlowMat('#6cf5dc', 0.96, 1.8),
    )
    beacon.position.set(0, 1.55, 0); g.add(beacon)
    scene.add(g)
    codeNotes.push({
      id: `note_${vaultId}`, vaultId, title, code: vaultCodes[vaultId],
      x, y: y + 0.72, z, collected: false, scrollMesh: scroll, beaconMesh: beacon,
    })
  }

  // 1. 176×176 Urban Cobblestone Ground + North Canal Basin
  const segs = 164
  const terrainGeo = new THREE.PlaneGeometry(mapDef.size, mapDef.size, segs, segs)
  terrainGeo.rotateX(-Math.PI / 2)
  const tPos = terrainGeo.attributes.position
  const tCols = new Float32Array(tPos.count * 3)
  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i), z = tPos.getZ(i)
    tPos.setY(i, getH(x, z))
    const dRoad = mapDef.getRoadDistance(x, z)
    const stoneW = z > -64 ? Math.max(0.55, Math.min(1.0, 1.0 - (dRoad - 2.6) / 6.0)) : 0.1
    const dirtW = dRoad < 3.6 && z > -64 ? 0.35 : 0.18
    const shoreW = z < -62 ? Math.min(1, (-62 - z) / 5.0) : 0
    tCols[i * 3] = dirtW; tCols[i * 3 + 1] = stoneW; tCols[i * 3 + 2] = shoreW
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(tCols, 3))
  terrainGeo.computeVertexNormals()
  scene.add(new THREE.Mesh(terrainGeo, mats.terrain))

  // Frozen Dark North Canal Water Sheet (z < -67) with depth-stamped embankment ice & floating floes!
  const canalGeo = new THREE.PlaneGeometry(176, 24, 68, 12)
  canalGeo.rotateX(-Math.PI / 2)
  stampWaterShoreAttr(canalGeo, 0, -78, mapDef.waterY, getH)
  const canalMesh = new THREE.Mesh(canalGeo, mats.water)
  canalMesh.position.set(0, mapDef.waterY, -78)
  scene.add(canalMesh); waterMeshes.push(canalMesh)

  for (const [cx, cz, cr] of [[-52, -73, 1.8], [-28, -76, 1.5], [-10, -74, 1.6], [22, -75, 1.7], [44, -73, 1.9], [64, -76, 1.4]]) {
    const fl = buildFloatingIceFloe(mats, cr, 0.16, cx * 0.37)
    fl.position.set(cx, mapDef.waterY + 0.02, cz)
    scene.add(fl)
    canalFloes.push({ mesh: fl, baseY: mapDef.waterY + 0.02, phase: cx * 0.11, rotSpeed: 0.032 })
  }

  // 2. Perimeter Song Stone City Walls (城墙 & 垛口!)
  function addRampart(cx, cz, sx, sz, h = 5.4) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, h, sz), mats.darkStone)
    m.position.set(cx, h * 0.5, cz); scene.add(m)
    const cap = new THREE.Mesh(new THREE.BoxGeometry(sx + 0.3, 0.45, sz + 0.3), mats.stone)
    cap.position.set(cx, h + 0.22, cz); scene.add(cap)
    boxColliders.push({ minX: cx - sx * 0.5, maxX: cx + sx * 0.5, minZ: cz - sz * 0.5, maxZ: cz + sz * 0.5 })
  }
  addRampart(-83, 8, 2.4, 148)
  addRampart(83, 8, 2.4, 148)
  addRampart(-44, 83, 74, 2.4)
  addRampart(44, 83, 74, 2.4)
  // South Gate Archway (南市坊门)
  const sgRoof = new THREE.Mesh(new THREE.BoxGeometry(16.5, 1.4, 4.2), mats.crimsonWood)
  sgRoof.position.set(0, 6.2, 83); scene.add(sgRoof)
  const sgTile = new THREE.Mesh(new THREE.BoxGeometry(18.0, 0.7, 5.2), mats.roof)
  sgTile.position.set(0, 7.2, 83); scene.add(sgTile)
  addLantern(-7.2, 79.5, 0.2); addLantern(7.2, 79.5, -0.2)

  // 3. Central Drum Tower Archway (鼓楼十字牌坊 at (0, 10)) & Night Market Stalls!
  const dtG = new THREE.Group(); dtG.position.set(0, getH(0, 10), 10); scene.add(dtG)
  for (const [px, pz] of [[-5.4, -3.2], [5.4, -3.2], [-5.4, 3.2], [5.4, 3.2]]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.65, 5.8, 0.65), mats.crimsonWood)
    col.position.set(px, 2.9, pz); dtG.add(col)
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.6, 1.05), mats.stone)
    plinth.position.set(px, 0.3, pz); dtG.add(plinth)
    colliders.push({ x: px, z: 10 + pz, r: 0.6 })
  }
  const dtBeam = new THREE.Mesh(new THREE.BoxGeometry(13.2, 1.25, 8.2), mats.crimsonWood)
  dtBeam.position.set(0, 6.1, 0); dtG.add(dtBeam)
  const dtRoof = new THREE.Mesh(new THREE.BoxGeometry(15.0, 1.15, 9.8), mats.roof)
  dtRoof.position.set(0, 7.2, 0); dtG.add(dtRoof)
  const dtGold = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.85, 0.3), mats.gold)
  dtGold.position.set(0, 5.65, 4.18); dtG.add(dtGold)
  addHearth(-7.6, 16.5, 0.92, true)
  addHearth(7.6, 16.5, 0.92, true)
  addHearth(0, 62, 0.85, true) // Starting gate warmth brazier

  // Market stalls lining the lantern boulevard
  function addMarketStall(x, z, rotY = 0, canopyMat = mats.silkRed) {
    const y = getH(x, z)
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rotY
    const table = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.85, 1.2), mats.plainWood)
    table.position.y = 0.42; g.add(table)
    for (const sx of [-1.45, 1.45]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 2.5, 5), mats.wood)
      p.position.set(sx, 1.25, -0.45); g.add(p)
    }
    const awning = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.14, 1.85), canopyMat)
    awning.position.set(0, 2.48, 0.05); awning.rotation.x = 0.22; g.add(awning)
    scene.add(g)
    colliders.push({ x, z, r: 1.35 })
  }
  addMarketStall(-14, 52, 0.06, mats.silkRed)
  addMarketStall(14, 52, -0.06, mats.silkBlue)
  addMarketStall(-16, 22, 0.05, mats.silkGold)
  addMarketStall(16, 22, -0.05, mats.silkJade)
  addMarketStall(-18, -4, 0.0, mats.silkRed)
  addMarketStall(18, -4, 0.0, mats.silkBlue)
  addLootContainer('夜市布匹货箱', 'supplyCrate', 'villageHouse', -14, 50.2, 0.2, 2, 3)
  addLootContainer('夜市铁器杂货箱', 'supplyCrate', 'granary', 14, 50.2, -0.2, 2, 3)
  addLootContainer('鼓楼巡防军械箱', 'militaryBox', 'convoy', 15.5, 20.0, 0.4, 2, 3)
  addLootContainer('南坊商旅包袱', 'riceVat', 'tavern', -15.5, 20.0, -0.3, 2, 3)

  // Red Lantern Avenue Lighting!
  for (const [lx, lz, rot] of [
    [-7.5, 58, 0], [7.5, 58, Math.PI],
    [-7.5, 42, 0], [7.5, 42, Math.PI],
    [-7.5, 24, 0], [7.5, 24, Math.PI],
    [-22, 14, 0], [22, 14, Math.PI],
    [-7.5, -6, 0], [7.5, -6, Math.PI],
    [-22, -12, 0], [22, -12, Math.PI],
    [-7.5, -36, 0], [7.5, -36, Math.PI],
    [-34, -52, 0], [28, -52, Math.PI],
  ]) addLantern(lx, lz, rot)

  // 4. POI: 状元红大酒楼 (-46, 36)
  const tv = { x: -46, z: 36 }
  buildEnterableBuilding({
    scene, globalUniforms, textures, mats, boxColliders, buildings,
    name: '状元红大酒楼', cx: tv.x, cz: tv.z, w: 14.6, d: 11.4, wallH: 3.4,
    doorSide: 'east', backDoorSide: 'south', doorW: 3.2, backDoorW: 2.2,
    wallMat: mats.shrineWall, floorMat: mats.woodFloor, roofColor: '#5c3c44',
    withWineBanner: true, customHeightFn: getH,
  })
  props.addShopCounter(tv.x - 3.2, tv.z - 2.6, 4.6, 0.9, 0.24)
  props.addTavernTable(tv.x + 2.8, tv.z + 2.2, 0.24)
  props.addTavernTable(tv.x - 2.8, tv.z + 2.4, 0.24)
  props.addTavernTable(tv.x + 3.0, tv.z - 2.4, 0.24)
  props.addFoldingScreen(tv.x + 0.8, tv.z - 3.4, 0.15, 0.24)
  addHearth(tv.x, tv.z + 0.2, 0.95, true, 0.24)
  props.addIndoorLantern(tv.x - 3.2, tv.z + 0.2, 0.24)
  props.addIndoorLantern(tv.x + 3.2, tv.z + 0.2, 0.24)
  addLootContainer('酒楼后厨酒缸', 'riceVat', 'tavern', tv.x - 5.4, tv.z - 3.8, 0.1, 2, 3, null, 0.24)
  addLootContainer('状元红账柜', 'goldChest', 'shopCounter', tv.x + 3.8, tv.z - 3.8, -0.3, 2, 3, null, 0.24, null, { shopId: 'shop_tavern' })
  shopkeepers.push({
    id: 'shop_tavern', name: '状元红东家 · 郑掌柜', shopTitle: '状元红大酒楼 · 交易 / 强抢',
    x: tv.x - 3.2, z: tv.z - 3.7, yOffset: 0.24, canRob: true, robbed: false,
    personality: 'fighter', robTable: 'tavern',
    alarmTarget: { x: tv.x + 9.0, z: tv.z },
    npcStyle: 'innkeeper',
  })
  shopZones.push({
    shopId: 'shop_tavern', name: '状元红大酒楼',
    floorBox: { minX: tv.x - 7.3, maxX: tv.x + 7.3, minZ: tv.z - 5.7, maxZ: tv.z + 5.7 },
    restrictedZone: null,
  })

  // 5. POI HEIST 1: 聚宝古玩珍玩阁 (46, 36)
  const cu = { x: 46, z: 36 }
  buildEnterableBuilding({
    scene, globalUniforms, textures, mats, boxColliders, buildings,
    name: '聚宝古玩珍玩阁', cx: cu.x, cz: cu.z, w: 17.6, d: 13.8, wallH: 3.6,
    doorSide: 'south', backDoorSide: 'east', doorW: 3.4, backDoorW: 2.3,
    wallMat: mats.stone, floorMat: mats.woodFloor, roofColor: '#4e5d6e',
    withWineBanner: true, isHeist: true, withInteriorPartition: true, customHeightFn: getH,
  })
  props.addShopCounter(cu.x - 3.2, cu.z + 0.8, 5.0, 0.94, 0.24)
  props.addPorcelainPedestal(cu.x - 6.0, cu.z + 4.2, 'vase', 0.24)
  props.addPorcelainPedestal(cu.x + 2.4, cu.z + 4.2, 'jade', 0.24)
  props.addPorcelainPedestal(cu.x + 5.8, cu.z + 4.2, 'vase', 0.24)
  props.addPorcelainPedestal(cu.x + 3.0, cu.z + 0.8, 'jade', 0.24)
  props.addFoldingScreen(cu.x + 0.8, cu.z + 0.2, 0.16, 0.24)
  addHearth(cu.x, cu.z + 3.2, 0.85, true, 0.24)
  props.addIndoorLantern(cu.x - 4.0, cu.z + 3.4, 0.24)
  props.addIndoorLantern(cu.x + 4.0, cu.z + 3.4, 0.24)
  props.addIndoorLantern(cu.x - 3.0, cu.z - 4.0, 0.24)
  shopkeepers.push({
    id: 'shop_curio', name: '古玩阁大掌柜', shopTitle: '聚宝古玩阁 · 交易 / 强抢',
    x: cu.x - 3.2, z: cu.z - 0.1, yOffset: 0.24, canRob: true, robbed: false,
    personality: 'coward_bell', robTable: 'shopCounter', vaultId: 'curio',
    escapePath: [[cu.x + 1.2, cu.z - 0.1], [cu.x + 1.2, cu.z + 4.2], [cu.x, cu.z + 9.2]],
    npcStyle: 'merchant',
  })
  addLootContainer('官窑青瓷玉器展柜', 'goldChest', 'shopCounter', cu.x + 4.6, cu.z + 2.4, -0.3, 2, 4, null, 0.24, null, { shopId: 'shop_curio' })
  addLootContainer('古玩字画锦箱', 'supplyCrate', 'silkVault', cu.x - 6.2, cu.z + 2.0, 0.3, 2, 3, null, 0.24, null, { shopId: 'shop_curio' })
  addLootContainer('聚宝阁古董秘库', 'vaultBox', 'silkVault', cu.x - 4.0, cu.z - 4.6, 0, 3, 5, null, 0.24, {
    vaultId: 'curio', code: vaultCodes.curio, title: '聚宝阁古董秘库',
  })
  addCodeNote('curio', '古玩阁《密藏账押》', cu.x + 11.2, cu.z - 4.8, 0)
  shopZones.push({
    shopId: 'shop_curio', name: '聚宝古玩珍玩阁',
    floorBox: { minX: cu.x - 8.8, maxX: cu.x + 8.8, minZ: cu.z - 6.9, maxZ: cu.z + 6.9 },
    restrictedZone: { minX: cu.x - 8.5, maxX: cu.x + 8.5, minZ: cu.z - 6.6, maxZ: cu.z - 1.4 },
  })

  // 6. POI HEIST 2: 梁府绸缎金行 (-44, -14)
  const sk = { x: -44, z: -14 }
  buildEnterableBuilding({
    scene, globalUniforms, textures, mats, boxColliders, buildings,
    name: '梁府绸缎金行', cx: sk.x, cz: sk.z, w: 18.4, d: 14.2, wallH: 3.6,
    doorSide: 'south', backDoorSide: 'west', doorW: 3.6, backDoorW: 2.3,
    wallMat: mats.stone, floorMat: mats.woodFloor, roofColor: '#566478',
    withRedBanner: true, isHeist: true, withInteriorPartition: true, customHeightFn: getH,
  })
  props.addShopCounter(sk.x - 3.5, sk.z + 0.8, 5.2, 0.94, 0.24)
  props.addSilkRack(sk.x - 6.6, sk.z + 4.4, 0.14, 0.24)
  props.addSilkRack(sk.x + 5.8, sk.z + 4.4, -0.14, 0.24)
  props.addBullionPallet(sk.x + 6.0, sk.z + 1.4, 0.24)
  props.addPorcelainPedestal(sk.x + 2.4, sk.z + 4.2, 'jade', 0.24)
  props.addFoldingScreen(sk.x + 0.8, sk.z + 0.2, 0.18, 0.24)
  addHearth(sk.x + 0.2, sk.z + 3.2, 0.88, true, 0.24)
  props.addIndoorLantern(sk.x - 4.0, sk.z + 3.6, 0.24)
  props.addIndoorLantern(sk.x + 4.2, sk.z + 3.6, 0.24)
  props.addIndoorLantern(sk.x - 3.2, sk.z - 4.2, 0.24)
  shopkeepers.push({
    id: 'shop_silk', name: '梁府金行钱掌柜', shopTitle: '梁府绸缎金行 · 交易 / 强抢',
    x: sk.x - 3.5, z: sk.z - 0.1, yOffset: 0.24, canRob: true, robbed: false,
    personality: 'coward_bell', robTable: 'shopCounter', vaultId: 'silk',
    escapePath: [[sk.x + 1.2, sk.z - 0.1], [sk.x + 1.2, sk.z + 4.2], [sk.x, sk.z + 9.2]],
    npcStyle: 'merchant',
  })
  addLootContainer('金行赤金首饰展柜', 'goldChest', 'silkVault', sk.x + 4.0, sk.z + 2.4, -0.3, 2, 4, null, 0.24, null, { shopId: 'shop_silk' })
  addLootContainer('金行锦缎金锭匣', 'militaryBox', 'shopCounter', sk.x - 6.4, sk.z + 2.2, 0.3, 2, 3, null, 0.24, null, { shopId: 'shop_silk' })
  addLootContainer('梁府翡翠金银秘库', 'vaultBox', 'taxVault', sk.x - 4.0, sk.z - 4.8, 0, 4, 5, null, 0.24, {
    vaultId: 'silk', code: vaultCodes.silk, title: '梁府翡翠金银秘库',
  })
  addCodeNote('silk', '梁府金行《私账密押》', sk.x - 11.4, sk.z - 4.8, 0)
  shopZones.push({
    shopId: 'shop_silk', name: '梁府绸缎金行',
    floorBox: { minX: sk.x - 9.2, maxX: sk.x + 9.2, minZ: sk.z - 7.1, maxZ: sk.z + 7.1 },
    restrictedZone: { minX: sk.x - 8.9, maxX: sk.x + 8.9, minZ: sk.z - 6.8, maxZ: sk.z - 1.5 },
  })

  // 7. POI HEIST 3: 大名府都税银库 (44, -16)
  const tx = { x: 44, z: -16 }
  buildEnterableBuilding({
    scene, globalUniforms, textures, mats, boxColliders, buildings,
    name: '大名府都税银库', cx: tx.x, cz: tx.z, w: 19.0, d: 14.8, wallH: 3.8,
    doorSide: 'south', backDoorSide: 'north', doorW: 3.6, backDoorW: 2.4,
    wallMat: mats.shrineWall, floorMat: mats.darkStone, roofColor: '#485266',
    withRedBanner: true, isTemple: true, isHeist: true, withInteriorPartition: true, customHeightFn: getH,
  })
  props.addShopCounter(tx.x - 3.6, tx.z + 0.9, 5.4, 0.96, 0.24)
  props.addBullionPallet(tx.x + 4.8, tx.z + 4.4, 0.24)
  props.addBullionPallet(tx.x + 6.6, tx.z + 2.0, 0.24)
  props.addBullionPallet(tx.x - 6.6, tx.z + 4.6, 0.24)
  props.addBullionPallet(tx.x - 6.2, tx.z - 4.8, 0.24)
  props.addWeaponStand(tx.x - 7.0, tx.z + 1.4, Math.PI * 0.5, 0.24)
  props.addWeaponStand(tx.x + 7.0, tx.z - 4.2, Math.PI * 0.5, 0.24)
  props.addFoldingScreen(tx.x + 1.0, tx.z + 0.2, -0.15, 0.24)
  addHearth(tx.x + 0.4, tx.z + 3.4, 0.94, true, 0.24)
  props.addIndoorLantern(tx.x - 4.4, tx.z + 3.8, 0.24)
  props.addIndoorLantern(tx.x + 4.4, tx.z + 3.8, 0.24)
  props.addIndoorLantern(tx.x - 3.0, tx.z - 4.4, 0.24)
  shopkeepers.push({
    id: 'shop_tax', name: '大名府税司师爷', shopTitle: '大名府都税银库 · 强抢官银',
    x: tx.x - 3.6, z: tx.z - 0.1, yOffset: 0.24, canRob: true, robbed: false,
    personality: 'clerk_alarm', robTable: 'taxVault', vaultId: 'tax',
    escapePath: [[tx.x + 1.2, tx.z - 0.1], [tx.x + 1.2, tx.z + 4.4], [tx.x, tx.z + 9.4]],
    npcStyle: 'taoist',
  })
  addLootContainer('都税验银官匣', 'goldChest', 'taxVault', tx.x + 4.2, tx.z + 2.4, -0.25, 2, 4, null, 0.24, null, { shopId: 'shop_tax' })
  addLootContainer('大名府都税重宝金库', 'vaultBox', 'shrineVault', tx.x - 3.2, tx.z - 5.0, 0, 4, 6, null, 0.24, {
    vaultId: 'tax', code: vaultCodes.tax, title: '大名府都税重宝金库',
  })
  addCodeNote('tax', '都税银库《府库暗码》', tx.x + 11.8, tx.z - 9.4, 0)
  shopZones.push({
    shopId: 'shop_tax', name: '大名府都税银库',
    floorBox: { minX: tx.x - 9.5, maxX: tx.x + 9.5, minZ: tx.z - 7.4, maxZ: tx.z + 7.4 },
    restrictedZone: { minX: tx.x - 9.2, maxX: tx.x + 9.2, minZ: tx.z - 7.1, maxZ: tx.z - 1.5 },
  })

  // 8. 3 Urban Extractions!
  // (a) 西城角门 (-72, -48)
  const wg = new THREE.Mesh(new THREE.BoxGeometry(2.8, 4.6, 5.2), mats.crimsonWood)
  wg.position.set(-79, 2.3, -48); scene.add(wg)
  addLantern(-74.5, -45.2, 0.4)
  extractFires.westGate = addHearth(-72, -48, 1.0, false)

  // (b) 北水门暗船 (6, -70)
  const pier = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.34, 7.6), mats.plainWood)
  pier.position.set(6, 0.18, -69.5); scene.add(pier)
  const boat = new THREE.Group()
  boat.position.set(6, mapDef.waterY + 0.24, -75.4); boat.rotation.y = Math.PI * 0.5
  boat.add(new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.6, 1.9), mats.wood))
  const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.96, 0.96, 2.6, 6, 1, false, 0, Math.PI), mats.darkStone)
  canopy.rotation.z = Math.PI * 0.5; canopy.position.set(0, 0.35, 0); boat.add(canopy)
  scene.add(boat); boats.push(boat)
  addLantern(9.2, -67.5, -0.5)
  extractFires.northCanal = addHearth(5.6, -68.2, 0.95, false)

  // (c) 下水道暗渠 (0, -26)
  const stY = getH(0, -26)
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.35, 0.34, 8), mats.stone)
  ring.position.set(0, stY + 0.14, -26); scene.add(ring)
  const grate = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.16, 2.0), mats.darkStone)
  grate.position.set(0, stY + 0.32, -26); scene.add(grate)
  addLantern(2.4, -24.8, -0.5)
  extractFires.secretTunnel = addHearth(-1.9, -24.8, 0.85, false)

  // 9. Urban Explosive Oil Jars & Wine Jars
  ;[
    [-9, 14, true], [9, 6, true], [-28, 36, false], [28, 36, true],
    [-26, -14, true], [26, -16, true], [-56, -40, true], [12, -52, true],
  ].forEach(([jx, jz, isOil], idx) => addBreakableJar(scene, mats, breakables, getH, `dm_jar_${idx}`, jx, jz, isOil))

  // 10. Courtyard Winter Pines along alleys & perimeter squares
  const treeCoords = [
    [-24, 62], [24, 62], [-66, 62], [66, 62], [-24, 18], [24, 18],
    [-68, 12], [68, 12], [-22, -44], [24, -44], [-56, -54], [58, -54],
    [-68, -32], [68, -32], [-30, 52], [30, 52],
  ]
  treeCoords.forEach(([tx, tz], i) => {
    const variant = i % 3 === 0 ? 'oak' : 'pine'
    const tree = buildWinterTree(mats.bark, mats.pineFoliage, mats.oakFoliage, 3.2 + rng() * 1.4, 500 + i * 17, variant)
    tree.position.set(tx, getH(tx, tz) - 0.06, tz); tree.rotation.y = rng() * Math.PI * 2
    scene.add(tree); colliders.push({ x: tx, z: tz, r: 0.44 }); treeSpots.push({ x: tx, z: tz, variant })
  })

  // 11. Urban Enemy Roster (27 dense street & in-store guards + Boss!)
  const curioZone = shopZones.find((z) => z.shopId === 'shop_curio')
  const silkZone = shopZones.find((z) => z.shopId === 'shop_silk')
  const taxZone = shopZones.find((z) => z.shopId === 'shop_tax')
  runtime.enemySpecs = [
    // South Market Avenue & Drum Tower Night Watch
    { id: 'dm_s1', name: '南坊打更巡捕', tier: 'soldier', faction: 'imperial', x: -6, z: 46, patrol: [[-6, 46], [6, 46], [0, 36]] },
    { id: 'dm_s2', name: '南街连弩哨卫', tier: 'archer', faction: 'imperial', x: 10, z: 42, patrol: [[10, 42], [12, 30], [6, 34]] },
    { id: 'dm_s3', name: '鼓楼巡夜刀手', tier: 'soldier', faction: 'imperial', x: -8, z: 12, patrol: [[-8, 12], [8, 12], [0, 4]] },
    { id: 'dm_s4', name: '鼓楼精锐枪卫', tier: 'elite', faction: 'imperial', x: 6, z: 8, patrol: [[6, 8], [-6, 16], [8, 18]] },
    { id: 'dm_s5', name: '鼓楼牌坊弩手', tier: 'archer', faction: 'imperial', x: -12, z: 4, patrol: [[-12, 4], [-12, 16], [-4, 16]] },
    { id: 'dm_s6', name: '暗巷摸金毛贼', tier: 'bandit', faction: 'bandit', x: -64, z: 14, patrol: [[-64, 14], [-64, 2], [-58, 8]] },
    { id: 'dm_s7', name: '东巷夜行匪', tier: 'bandit', faction: 'bandit', x: 64, z: 12, patrol: [[64, 12], [64, -2], [58, 6]] },
    // Tavern Bouncer
    { id: 'dm_tv_sec', name: '酒楼看场护院', tier: 'soldier', faction: 'imperial', shopId: 'shop_tavern', neutralShopGuard: true, yOffset: 0.24, x: tv.x + 1.8, z: tv.z + 2.8, patrol: [[tv.x + 1.8, tv.z + 2.8], [tv.x - 1.0, tv.z + 2.8]] },
    // Curio Hall Security + Street Patrol
    { id: 'dm_cu_sec1', name: '古玩阁前堂护院', tier: 'soldier', faction: 'imperial', shopId: 'shop_curio', neutralShopGuard: true, restrictedZone: curioZone?.restrictedZone, yOffset: 0.24, x: cu.x + 1.2, z: cu.z + 4.0, patrol: [[cu.x + 1.2, cu.z + 4.0], [cu.x - 2.2, cu.z + 4.0]] },
    { id: 'dm_cu_sec2', name: '古玩阁内堂刀手', tier: 'elite', faction: 'imperial', shopId: 'shop_curio', neutralShopGuard: true, restrictedZone: curioZone?.restrictedZone, yOffset: 0.24, x: cu.x + 4.8, z: cu.z - 0.3, patrol: [[cu.x + 4.8, cu.z - 0.3], [cu.x + 4.8, cu.z - 3.6]] },
    { id: 'dm_cu_out', name: '东街巡逻快班', tier: 'soldier', faction: 'imperial', shopId: 'shop_curio', neutralShopGuard: true, x: cu.x - 4.0, z: cu.z + 9.2, patrol: [[cu.x - 4.0, cu.z + 9.2], [cu.x + 5.0, cu.z + 9.2]] },
    // Silk Emporium Security + Street Patrol
    { id: 'dm_sk_sec1', name: '金行前堂刀卫', tier: 'elite', faction: 'imperial', shopId: 'shop_silk', neutralShopGuard: true, restrictedZone: silkZone?.restrictedZone, yOffset: 0.24, x: sk.x + 1.4, z: sk.z + 4.2, patrol: [[sk.x + 1.4, sk.z + 4.2], [sk.x - 2.4, sk.z + 4.2]] },
    { id: 'dm_sk_sec2', name: '金行内堂弩卫', tier: 'archer', faction: 'imperial', shopId: 'shop_silk', neutralShopGuard: true, restrictedZone: silkZone?.restrictedZone, yOffset: 0.24, x: sk.x + 5.0, z: sk.z - 0.4, patrol: [[sk.x + 5.0, sk.z - 0.4], [sk.x + 5.0, sk.z - 3.8]] },
    { id: 'dm_sk_out1', name: '西坊铁甲捕头', tier: 'elite', faction: 'imperial', shopId: 'shop_silk', neutralShopGuard: true, x: sk.x - 4.0, z: sk.z + 9.8, patrol: [[sk.x - 4.0, sk.z + 9.8], [sk.x + 5.0, sk.z + 9.8]] },
    { id: 'dm_sk_out2', name: '西巷暗哨弩手', tier: 'archer', faction: 'imperial', x: sk.x - 12.2, z: sk.z - 6.0, patrol: [[sk.x - 12.2, sk.z - 6.0], [sk.x - 12.2, sk.z + 4.0]] },
    // Prefect Tax Vault Security + Boss!
    { id: 'dm_tx_sec1', name: '都税库金瓜武士', tier: 'elite', faction: 'imperial', shopId: 'shop_tax', neutralShopGuard: true, restrictedZone: taxZone?.restrictedZone, yOffset: 0.24, x: tx.x + 1.6, z: tx.z + 4.4, patrol: [[tx.x + 1.6, tx.z + 4.4], [tx.x - 2.6, tx.z + 4.4]] },
    { id: 'dm_tx_sec2', name: '都税库内堂重弩', tier: 'archer', faction: 'imperial', shopId: 'shop_tax', neutralShopGuard: true, restrictedZone: taxZone?.restrictedZone, yOffset: 0.24, x: tx.x + 5.2, z: tx.z - 0.4, patrol: [[tx.x + 5.2, tx.z - 0.4], [tx.x + 5.2, tx.z - 3.8]] },
    { id: 'dm_tx_out1', name: '税库门前精锐', tier: 'elite', faction: 'imperial', shopId: 'shop_tax', neutralShopGuard: true, x: tx.x - 4.8, z: tx.z + 10.2, patrol: [[tx.x - 4.8, tx.z + 10.2], [tx.x + 4.8, tx.z + 10.2]] },
    { id: 'dm_tx_out2', name: '税库北巷巡兵', tier: 'soldier', faction: 'imperial', x: tx.x + 12.0, z: tx.z - 2.0, patrol: [[tx.x + 12.0, tx.z - 2.0], [tx.x + 12.0, tx.z - 10.0]] },
    { id: 'dm_boss', name: '梁中书提辖都头', tier: 'boss', faction: 'imperial', x: 26, z: -26, patrol: [[26, -26], [42, -28], [16, -18]] },
    // North Canal & West Gate Extraction Patrols
    { id: 'dm_n1', name: '下水道口精兵', tier: 'elite', faction: 'imperial', x: -4, z: -28, patrol: [[-4, -28], [6, -28], [0, -20]] },
    { id: 'dm_n2', name: '北水门巡防兵', tier: 'soldier', faction: 'imperial', x: -8, z: -56, patrol: [[-8, -56], [14, -56], [4, -48]] },
    { id: 'dm_n3', name: '北岸哨卡弩手', tier: 'archer', faction: 'imperial', x: 18, z: -58, patrol: [[18, -58], [8, -52], [24, -52]] },
    { id: 'dm_w1', name: '西角门守城兵', tier: 'elite', faction: 'imperial', x: -64, z: -46, patrol: [[-64, -46], [-54, -46], [-64, -36]] },
    { id: 'dm_w2', name: '西墙连弩哨兵', tier: 'archer', faction: 'imperial', x: -56, z: -54, patrol: [[-56, -54], [-46, -48], [-62, -52]] },
  ]

  runtime.encounterSpecs = [
    {
      id: 'dm_enc_watchman',
      npcName: '打更老卒 · 钱大爷',
      npcStyle: 'scout',
      x: -20, z: 54, yOffset: 0,
      title: '夜市奇遇 · 醉酒打更人',
      intro: '「好汉别动刀！梁中书今晚加派提辖巡街，赏我点小银或干粮，我把城中官库暗码与下水道铁钥悄悄给你！」',
      resolved: false,
      choices: [
        {
          label: '递 35 贯买密押',
          costText: '纹银 -35 · 揭晓 1 处金库暗码',
          run(ctx) {
            if (!ctx.spendSilver || !ctx.spendSilver(35)) return { fail: true, msg: '随身梁山纹银不足 35 贯！' }
            const revealed = ctx.revealOneVaultCode ? ctx.revealOneVaultCode() : null
            ctx.audio.playChime(659.25)
            return revealed ? `打更老卒压低声音：「记好了，${revealed}！」` : '老卒挠头：「城里三座库的暗码您全知道啦，我赠您一把暗道铁钥！」'
          },
        },
        {
          label: '赠他干粮换铁钥',
          costText: '消耗 1 份食物 · 得【暗道铁钥】',
          run(ctx) {
            const fi = ctx.findFoodIndex()
            if (fi < 0) return { fail: true, msg: '行囊里没有食物可赠！' }
            ctx.removeBagItem(fi)
            ctx.giveItem('ironKey')
            ctx.audio.playChime(587.3)
            return '老卒接过干粮连连作揖，塞给你一把沾满青苔的【暗道铁钥】！'
          },
        },
        { label: '拱手告辞', costText: '无消耗', run() { return '你抱拳离去，融入红灯夜雾之中。' } },
      ],
    },
    {
      id: 'dm_enc_smuggler',
      npcName: '北巷黑市货郎',
      npcStyle: 'merchant',
      x: 24, z: -46, yOffset: 0,
      title: '夜市奇遇 · 暗渠私货郎',
      intro: '「客官要干票大的？我这儿藏着蒙汗药酒与轰天雷，只要 60 贯现银，全套拿走！」',
      resolved: false,
      choices: [
        {
          label: '买下全套暗器黑货',
          costText: '纹银 -60 · 得蒙汗药酒 + 轰天雷',
          run(ctx) {
            if (!ctx.spendSilver || !ctx.spendSilver(60)) return { fail: true, msg: '纹银不足 60 贯！' }
            ctx.giveItem('sleepWine')
            ctx.giveItem('fireBomb')
            ctx.audio.playChime(659.25)
            return '货郎飞快递来一坛【蒙汗药酒】与一枚【轰天雷】，转身隐入暗巷。'
          },
        },
        {
          label: '亮刀恫吓强夺黑货',
          costText: '免费夺【蒙汗药酒】· 通缉 +1★',
          run(ctx) {
            ctx.giveItem('sleepWine')
            if (ctx.addWanted) ctx.addWanted(1, '暗巷劫夺黑市货郎')
            ctx.reactNpc('cower', { line: '好汉饶命！药酒全给您！' })
            return '货郎吓得抱头蹲地，你一把抄走【蒙汗药酒】，巷外响起巡捕哨音！'
          },
        },
        { label: '暂不需要', costText: '无消耗', run() { return '你转身隐入巷影。' } },
      ],
    },
    {
      id: 'dm_enc_refugee',
      npcName: '逃荒铁匠一家',
      npcStyle: 'merchant',
      isRefugeeRescue: true,
      x: -44, z: 18, yOffset: 0,
      title: '寒巷瓦檐 · 逃荒匠户',
      intro: '破败瓦檐下，被梁中书抄家夺铺的老铁匠护着老小瑟瑟发抖：“好汉！官差封了俺的炉子，只求一口干粮或盘缠，带俺一家老小去【梁山难民营】落脚，俺把藏的【百炼精铁】与税库暗码全献上！”',
      resolved: false,
      choices: [
        {
          label: '赠干粮/伤药并指引投奔【梁山难民营】',
          costText: '消耗 1 份干粮/伤药 · 救助流民 +3 · 得【百炼精铁】×2 + 暗码',
          run(ctx) {
            const fm = ctx.findCarryFoodOrMed ? ctx.findCarryFoodOrMed() : null
            if (!fm) return { fail: true, msg: '随身行囊与腰带暂无干粮或伤药可赠！' }
            ctx.consumeCarryRef(fm)
            ctx.rescueRefugees(3, '大名府匠户')
            ctx.giveItem('ironIngot'); ctx.giveItem('ironIngot')
            const rev = ctx.revealOneVaultCode ? ctx.revealOneVaultCode() : null
            ctx.audio.playChime(659.25)
            return `老铁匠一家热泪盈眶奔出城去投奔【梁山难民营】（救助流民 +3）！赠你【百炼精铁】×2${rev ? ` 与亲耳听来的【${rev}】` : ''}！`
          },
        },
        {
          label: '施舍 55 纹银作逃难路费',
          costText: '纹银 -55 · 救助流民 +3 · 得【百炼精铁】×2',
          run(ctx) {
            if (!ctx.spendSilver || !ctx.spendSilver(55)) return { fail: true, msg: '山寨纹银不足 55 银！' }
            ctx.rescueRefugees(3, '大名府匠户')
            ctx.giveItem('ironIngot'); ctx.giveItem('ironIngot')
            ctx.audio.playChime(659.25)
            return '老铁匠收下路费千恩万谢奔赴【梁山难民营】（救助流民 +3），将家传【百炼精铁】×2 留给汤隆铁匠炉！'
          },
        },
        { label: '稍后再来接应', costText: '保留对话', keepOpen: true, run() { return '你嘱咐他们藏好身形，搜备物资后再来相助。' } },
      ],
    },
  ]

  return runtime
}

// =========================================================================
// MAP 3 GENERATOR: 《生辰纲 · 黄泥冈险道》 — Pine Canyon & LIVE MOVING CONVOY!
// =========================================================================
function createLiveConvoySystem({
  scene, mats, getH, addLootContainer, route, wineStand,
}) {
  // Precompute polyline arc lengths for smooth constant-speed cart movement!
  const pts = route.map(([x, z]) => ({ x, z }))
  const segLens = []
  let totalLen = 0
  for (let i = 0; i < pts.length - 1; i++) {
    const l = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].z - pts[i].z)
    segLens.push(l); totalLen += l
  }
  function sampleAtDist(dist) {
    const d = Math.max(0, Math.min(totalLen, dist))
    let acc = 0
    for (let i = 0; i < segLens.length; i++) {
      if (d <= acc + segLens[i] || i === segLens.length - 1) {
        const f = segLens[i] > 0.001 ? Math.max(0, Math.min(1, (d - acc) / segLens[i])) : 0
        const ax = pts[i].x, az = pts[i].z, bx = pts[i + 1].x, bz = pts[i + 1].z
        return {
          x: ax + (bx - ax) * f,
          z: az + (bz - az) * f,
          yaw: Math.atan2(bx - ax, bz - az),
        }
      }
      acc += segLens[i]
    }
    return { x: pts[0].x, z: pts[0].z, yaw: 0 }
  }

  // Distance along route where pavilion (4, -6) sits (~index 4)
  let pavilionDist = 0
  for (let i = 0; i < 4; i++) pavilionDist += segLens[i]

  // Build 3 animated 3D Imperial Birthday Convoy Treasure Carts!
  const carts = []
  const cartOffsets = [0, -6.2, -12.4]
  const cartNames = ['生辰纲主宝车 · 十万贯金匣', '生辰纲二号银车', '生辰纲三号御礼车']
  for (let i = 0; i < 3; i++) {
    const cartG = buildConvoyCart(mats.plainWood, i === 0 ? mats.silkGold : mats.convoyCloth, mats.bronze, 0)
    // Add imperial golden canopy roof + fluttering red-gold flag + front warm lantern!
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.24, 1.55), i === 0 ? mats.gold : mats.crimsonWood)
    roof.position.set(0, 2.02, 0); cartG.add(roof)
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.65, 5), mats.wood)
    pole.position.set(0.95, 2.65, 0.55); cartG.add(pole)
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 1.05, 3, 4), mats.banner)
    flag.position.set(1.32, 3.05, 0.55); cartG.add(flag)
    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.34, 6), mats.redLantern)
    lantern.position.set(1.38, 1.48, 0); cartG.add(lantern)
    scene.add(cartG)
    carts.push({ idx: i, name: cartNames[i], group: cartG, offset: cartOffsets[i], x: pts[0].x, z: pts[0].z, yaw: 0 })
  }

  const convoy = {
    state: 'marching', // 'marching' | 'resting' | 'poisoned_halted' | 'ambushed_halted' | 'escaped'
    dist: 14,          // start just inside west ridge road so player sees it marching immediately!
    totalLen,
    pavilionDist,
    speed: 1.08,
    restTimer: 22.0,
    restDone: false,
    carts,
    x: pts[0].x,
    z: pts[0].z,
    lootSpawned: false,
    poisonTriggered: false,
    statusLabel() {
      if (this.state === 'poisoned_halted') return '智取成功 · 夺金匣'
      if (this.state === 'ambushed_halted') return '镖队遇袭停滞 · 夺金匣'
      if (this.state === 'escaped') return '生辰纲已脱险出冈'
      if (this.state === 'resting') return wineStand.laced ? '镖队饮酒中…' : '松林歇脚 · 可下药'
      return wineStand.laced ? '药酒已下 · 待镖队入亭' : '生辰纲行进中'
    },
    spawnCartLoot(silent = false) {
      if (this.lootSpawned) return
      this.lootSpawned = true
      const c0 = this.carts[0], c1 = this.carts[1], c2 = this.carts[2]
      // Lead cart ALWAYS guarantees the legendary 生辰纲十万贯金匣 (goldBox)!
      addLootContainer(
        '生辰纲十万贯金匣', 'goldChest', 'shrineVault',
        c0.x + 1.5, c0.z + 1.4, c0.yaw, 2, 3,
        [createItemInstance('goldBox'), createItemInstance('goldChalice')],
      )
      addLootContainer(
        '生辰纲官银宝车', 'goldChest', 'taxVault',
        c1.x - 1.4, c1.z + 1.4, c1.yaw, 3, 4,
        createItemInstance('jadeGuanyin'),
      )
      addLootContainer(
        '生辰纲御赐礼车', 'militaryBox', 'convoy',
        c2.x + 1.3, c2.z - 1.4, c2.yaw, 2, 4,
        createItemInstance(silent ? 'heavenSeal' : 'jadePendant'),
      )
    },
    haltByAmbush(callbacks) {
      if (this.state === 'poisoned_halted' || this.state === 'ambushed_halted' || this.state === 'escaped') return
      this.state = 'ambushed_halted'
      this.spawnCartLoot(false)
      if (callbacks?.onConvoyEvent) callbacks.onConvoyEvent('ambush', this)
    },
    triggerPoison(enemies, callbacks) {
      if (this.poisonTriggered || this.state === 'escaped') return
      this.poisonTriggered = true
      this.state = 'poisoned_halted'
      // Put EVERY living convoy escort (including Yang Zhi!) into silent deep sleep!
      for (const e of enemies) {
        if (!e.dead && e.isConvoyEscort) {
          e.putToSleep(28.0)
        }
      }
      this.spawnCartLoot(true)
      if (callbacks?.onConvoyEvent) callbacks.onConvoyEvent('poisoned', this)
    },
    update(dt, time, hero, enemies, callbacks) {
      // Position all 3 carts smoothly along the canyon S-curve!
      const escorts = enemies.filter((e) => e.isConvoyEscort)
      const aliveEscorts = escorts.filter((e) => !e.dead)
      const yangZhi = escorts.find((e) => e.tier === 'boss')
      const anyCombat = aliveEscorts.some((e) => e.alertState === 'combat')

      // Check hard-ambush halt condition (Yang Zhi killed OR >= 3 escorts eliminated!)
      if ((this.state === 'marching' || this.state === 'resting') && ((yangZhi && yangZhi.dead) || (escorts.length - aliveEscorts.length >= 3))) {
        this.haltByAmbush(callbacks)
      }

      if (this.state === 'marching') {
        // Slow slightly if escorts are actively fighting on the road
        const moveMult = anyCombat ? 0.25 : 1.0
        this.dist += this.speed * moveMult * dt
        if (!this.restDone && this.dist >= this.pavilionDist - 1.5) {
          this.dist = this.pavilionDist - 1.5
          this.state = 'resting'
          if (wineStand.laced) {
            this.triggerPoison(enemies, callbacks)
          } else if (callbacks?.onConvoyEvent) {
            callbacks.onConvoyEvent('resting', this)
          }
        } else if (this.dist >= this.totalLen) {
          this.dist = this.totalLen
          this.state = 'escaped'
          for (const c of this.carts) c.group.visible = false
          if (callbacks?.onConvoyEvent) callbacks.onConvoyEvent('escaped', this)
        }
      } else if (this.state === 'resting') {
        if (wineStand.laced) {
          this.triggerPoison(enemies, callbacks)
        } else {
          this.restTimer -= dt
          if (this.restTimer <= 0) {
            this.restDone = true
            this.state = 'marching'
            if (callbacks?.onConvoyEvent) callbacks.onConvoyEvent('departing', this)
          }
        }
      }

      // Sync 3D transforms of the 3 treasure carts
      for (const c of this.carts) {
        const s = sampleAtDist(Math.max(0, this.dist + c.offset))
        c.x = s.x; c.z = s.z; c.yaw = s.yaw
        const y = getH(s.x, s.z)
        const bob = (this.state === 'marching') ? Math.abs(Math.sin(time * 5.2 + c.idx)) * 0.05 : 0
        c.group.position.set(s.x, y + bob, s.z)
        c.group.rotation.y = s.yaw - Math.PI * 0.5
      }
      this.x = this.carts[0].x
      this.z = this.carts[0].z

      // Keep escort squad patrol anchor tightly synced around the moving convoy!
      if (this.state === 'marching' || this.state === 'resting') {
        const offsets = [
          [2.8, 1.4], [-1.8, 2.8], [2.2, -2.4], [-5.2, 2.4], [-5.4, -2.6], [-10.8, 2.2], [-11.2, -2.4],
        ]
        const cy = Math.cos(this.carts[0].yaw), sy = Math.sin(this.carts[0].yaw)
        escorts.forEach((e, idx) => {
          if (e.dead || e.alertState === 'combat' || e.sleepTimer > 0) return
          const [fwd, side] = offsets[idx % offsets.length]
          const tx = this.x + sy * fwd + cy * side
          const tz = this.z + cy * fwd - sy * side
          e.patrolPoints = [[tx, tz], [tx + side * 0.35, tz - fwd * 0.15]]
          e.home.set(tx, getH(tx, tz), tz)
        })
      }
    },
  }
  // Initialize cart positions on frame 0
  for (const c of carts) {
    const s = sampleAtDist(Math.max(0, convoy.dist + c.offset))
    c.x = s.x; c.z = s.z; c.yaw = s.yaw
    c.group.position.set(s.x, getH(s.x, s.z), s.z)
    c.group.rotation.y = s.yaw - Math.PI * 0.5
  }
  convoy.x = carts[0].x; convoy.z = carts[0].z
  return convoy
}

function buildHuangnigangWorld(scene, globalUniforms, textures, seed = 2026) {
  const mapDef = STAGE_MAPS.huangnigang
  const rng = mulberry32(seed + 307)
  const getH = mapDef.getTerrainHeight
  const mats = createWorldMaterials(globalUniforms, textures)

  const colliders = [], boxColliders = [], buildings = [], treeSpots = [], rockSpots = []
  const hearths = [], lanterns = [], lootContainers = [], codeNotes = []
  const shopkeepers = [], shopZones = [], breakables = [], waterMeshes = []
  const extractFires = {}

  const randDigit = () => Math.floor(1 + rng() * 9)
  const vaultCodes = {
    campVault: `${randDigit()}${randDigit()}${randDigit()}${randDigit()}`,
    ridgeVault: `${randDigit()}${randDigit()}${randDigit()}${randDigit()}`,
  }

  // Interactive 【白胜酒担】 beside 黄泥冈松林草亭 overlooking the road bend!
  const wsX = 6.2, wsZ = -8.4
  const wsY = getH(wsX, wsZ)
  const wsGroup = new THREE.Group(); wsGroup.position.set(wsX, wsY, wsZ); scene.add(wsGroup)
  const pole = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.08, 0.1), mats.plainWood)
  pole.position.set(0, 0.88, 0); wsGroup.add(pole)
  for (const bx of [-0.82, 0.82]) {
    const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.62, 8), mats.wood)
    bucket.position.set(bx, 0.32, 0); wsGroup.add(bucket)
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 8), mats.crimsonWood)
    lid.position.set(bx, 0.66, 0); wsGroup.add(lid)
  }
  const wsGlint = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), mats.goldGlint)
  wsGlint.position.set(0, 1.35, 0); wsGroup.add(wsGlint)
  const wineStand = {
    id: 'baisheng_wine_stand',
    name: '白胜酒担',
    x: wsX, y: wsY, z: wsZ,
    laced: false,
    glint: wsGlint,
    group: wsGroup,
  }

  const runtime = createWorldRuntime({
    mapDef, scene, globalUniforms, mats,
    colliders, boxColliders, buildings, treeSpots, rockSpots,
    hearths, lanterns, lootContainers, codeNotes, vaultCodes,
    shopkeepers, shopZones, breakables, waterMeshes, extractFires,
    rng,
    extraUpdate: (_dt, time) => {
      wineStand.glint.rotation.y = time * 2.4
      wineStand.glint.position.y = 1.32 + Math.sin(time * 3.2) * 0.08
      wineStand.glint.scale.setScalar(wineStand.laced ? 1.35 : 1.0)
    },
  })
  const { addLootContainer } = runtime
  const props = createInteriorPropHelpers(scene, mats, colliders, boxColliders, lanterns, getH)

  function addHearth(x, z, scale = 1.0, lit = true, yOffset = 0) {
    const y = getH(x, z) + yOffset
    const h = buildHearthBrazier(mats, scale, lit)
    h.group.position.set(x, y, z); scene.add(h.group)
    colliders.push({ x, z, r: 0.72 * scale })
    const rec = { x, y: y + 0.65 * scale, z, scale, lit, ...h }
    hearths.push(rec)
    return rec
  }

  function addLantern(x, z, rotY = 0) {
    const y = getH(x, z)
    const l = buildRedLanternPost(mats, 3.05)
    l.group.position.set(x, y, z); l.group.rotation.y = rotY; scene.add(l.group)
    lanterns.push({ x, y: y + 2.55, z, pivot: l.lanternPivot })
    return l
  }

  function addCodeNote(vaultId, title, x, z, yOffset = 0) {
    const y = getH(x, z) + yOffset
    const g = new THREE.Group(); g.position.set(x, y, z)
    const desk = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.68, 0.68), mats.plainWood)
    desk.position.y = 0.34; g.add(desk)
    const scroll = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.09, 0.32), mats.paperGlow)
    scroll.position.set(0, 0.73, 0); scroll.rotation.y = 0.3; g.add(scroll)
    const beacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.24, 0),
      createMrtGlowMat('#6cf5dc', 0.96, 1.8),
    )
    beacon.position.set(0, 1.55, 0); g.add(beacon)
    scene.add(g)
    codeNotes.push({
      id: `note_${vaultId}`, vaultId, title, code: vaultCodes[vaultId],
      x, y: y + 0.72, z, collected: false, scrollMesh: scroll, beaconMesh: beacon,
    })
  }

  // 1. 180×180 Sculpted Pine-Canyon Terrain
  const segs = 168
  const terrainGeo = new THREE.PlaneGeometry(mapDef.size, mapDef.size, segs, segs)
  terrainGeo.rotateX(-Math.PI / 2)
  const tPos = terrainGeo.attributes.position
  const tCols = new Float32Array(tPos.count * 3)
  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i), z = tPos.getZ(i)
    tPos.setY(i, getH(x, z))
    const dRoad = mapDef.getRoadDistance(x, z)
    const dirtW = Math.max(0, Math.min(1, 1 - (dRoad - 1.8) / 2.6))
    const dPav = Math.hypot(x - 4, z - (-6))
    const dCamp = Math.hypot(x - (-46), z - (-34))
    const dOut = Math.hypot(x - 54, z - 20)
    const stoneW = Math.max(
      dPav < 8.5 ? 0.85 : 0,
      dCamp < 12 ? 0.7 : 0,
      dOut < 11 ? 0.75 : 0,
    )
    tCols[i * 3] = dirtW; tCols[i * 3 + 1] = stoneW; tCols[i * 3 + 2] = 0
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(tCols, 3))
  terrainGeo.computeVertexNormals()
  scene.add(new THREE.Mesh(terrainGeo, mats.terrain))

  // 2. POI 1: 南坡伏击哨 (-16, 72) — Guaranteed Free SleepWine + FireBomb Supply Crate!
  buildEnterableBuilding({
    scene, globalUniforms, textures, mats, boxColliders, buildings,
    name: '南坡伏击木棚', cx: -22, cz: 72, w: 6.4, d: 5.4, wallH: 2.7,
    doorSide: 'east', wallMat: mats.wood, floorMat: mats.woodFloor, roofColor: '#766a58', customHeightFn: getH,
  })
  addHearth(-14.5, 69.5, 0.88, true)
  addLantern(-12.2, 74.0, 0.2)
  addLootContainer(
    '吴用智取伏击箱', 'goldChest', 'tavern', -18.5, 70.5, 0.2, 1, 2,
    [createItemInstance('sleepWine', 0, 2), createItemInstance('fireBomb', 0, 2)],
  )
  addLootContainer('伏击哨干粮筐', 'riceVat', 'villageHouse', -23.0, 73.2, -0.3, 2, 3, null, 0.24)

  // 3. POI 2: 西隘石桥险口 (-52, 34) — Canyon Choke Point with Explosive Oil Vats!
  for (const [bx, bz] of [[-55, 29], [-49, 39]]) {
    const par = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.35, 0.7), mats.stone)
    par.position.set(bx, getH(bx, bz) + 0.65, bz); par.rotation.y = -0.52; scene.add(par)
    colliders.push({ x: bx, z: bz, r: 1.5 })
  }
  addLantern(-55.5, 36.2, 0.4)
  addLootContainer('西隘伏兵火药箱', 'militaryBox', 'convoy', -56.5, 38.5, 0.3, 2, 3, createItemInstance('fireBomb'))

  // 4. POI 3: 黄泥冈松林草亭 (4, -13.2) — Iconic 6-Pillar Ambush Pavilion overlooking the sunken road bend + 白胜酒担!
  const pavX = 4, pavZ = -13.2
  const pavG = new THREE.Group(); pavG.position.set(pavX, getH(pavX, pavZ), pavZ); scene.add(pavG)
  const pavBase = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.6, 0.38, 6), mats.stone)
  pavBase.position.y = 0.19; pavG.add(pavBase)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 3.3, 6), mats.crimsonWood)
    col.position.set(Math.cos(a) * 3.4, 1.85, Math.sin(a) * 3.4); pavG.add(col)
  }
  const pavRoofMat = createPixelMaterial(globalUniforms, { map: textures.roofTile, color: '#7c6248', uvScale: [3, 2], snowAmount: 0.7, ditherFade: 0.0, edgeProfile: 1.0 })
  const pavRoof = new THREE.Mesh(new THREE.ConeGeometry(5.0, 2.0, 6), pavRoofMat)
  pavRoof.position.y = 4.4; pavG.add(pavRoof)
  buildings.push({ name: '黄泥冈松林草亭', cx: pavX, cz: pavZ, w: 8.6, d: 8.6, doorSide: 'south', minX: pavX - 4.3, maxX: pavX + 4.3, minZ: pavZ - 4.3, maxZ: pavZ + 4.3, roofMats: [pavRoofMat], fade: 0 })
  addHearth(pavX - 1.5, pavZ - 0.5, 0.85, true, 0.38)
  addLantern(pavX + 4.4, pavZ + 1.2, -0.3)
  addLootContainer('松林客商遗匣', 'supplyCrate', 'tavern', pavX + 1.2, pavZ - 1.4, 0.2, 2, 3, createItemInstance('sleepWine'), 0.38)

  // 5. POI 4: 杨志先遣军营 (-46, -34) — Fortified Vanguard Camp + Heist Vault!
  const yc = { x: -46, z: -34 }
  buildEnterableBuilding({
    scene, globalUniforms, textures, mats, boxColliders, buildings,
    name: '杨志先遣中军帐', cx: yc.x, cz: yc.z, w: 14.4, d: 11.4, wallH: 3.4,
    doorSide: 'south', backDoorSide: 'north', doorW: 3.2, backDoorW: 2.2,
    wallMat: mats.wood, floorMat: mats.woodFloor, roofColor: '#545c6c',
    withRedBanner: true, isHeist: true, withInteriorPartition: true, customHeightFn: getH,
  })
  props.addWeaponStand(yc.x - 4.8, yc.z + 2.8, 0.2, 0.24)
  props.addWeaponStand(yc.x + 4.8, yc.z + 2.8, -0.2, 0.24)
  props.addBullionPallet(yc.x + 3.6, yc.z - 3.6, 0.24)
  addHearth(yc.x, yc.z + 2.6, 0.9, true, 0.24)
  props.addIndoorLantern(yc.x - 3.2, yc.z + 2.6, 0.24)
  props.addIndoorLantern(yc.x + 3.2, yc.z + 2.6, 0.24)
  addLantern(yc.x - 4.0, yc.z + 7.2, 0.2); addLantern(yc.x + 4.0, yc.z + 7.2, -0.2)
  addLootContainer('先遣军营军械箱', 'militaryBox', 'convoy', yc.x - 4.6, yc.z + 0.6, 0.2, 2, 3, null, 0.24)
  addLootContainer('禁军押运军械秘库', 'vaultBox', 'taxVault', yc.x - 2.8, yc.z - 3.8, 0, 4, 5, null, 0.24, {
    vaultId: 'campVault', code: vaultCodes.campVault, title: '禁军押运军械秘库',
  })
  addCodeNote('campVault', '军营《押纲密押卷》', yc.x - 9.8, yc.z - 5.2, 0)

  // 6. POI 5: 东岭御林哨卡 (54, 20) — High-Risk Border Fort + Vault!
  const eo = { x: 54, z: 20 }
  buildEnterableBuilding({
    scene, globalUniforms, textures, mats, boxColliders, buildings,
    name: '东岭御林哨卡', cx: eo.x, cz: eo.z, w: 14.0, d: 11.0, wallH: 3.5,
    doorSide: 'west', backDoorSide: 'east', doorW: 3.0, backDoorW: 2.2,
    wallMat: mats.stone, floorMat: mats.darkStone, roofColor: '#4c5868',
    withRedBanner: true, isHeist: true, withInteriorPartition: true, customHeightFn: getH,
  })
  props.addBullionPallet(eo.x - 3.8, eo.z + 2.6, 0.24)
  props.addWeaponStand(eo.x + 3.8, eo.z + 2.6, 0, 0.24)
  addHearth(eo.x, eo.z + 2.2, 0.9, true, 0.24)
  props.addIndoorLantern(eo.x - 3.0, eo.z + 2.4, 0.24)
  props.addIndoorLantern(eo.x + 3.0, eo.z - 3.2, 0.24)
  addLantern(eo.x - 8.4, eo.z + 2.8, 0.4)
  addLootContainer('御林哨卡重宝秘库', 'vaultBox', 'shrineVault', eo.x + 2.8, eo.z - 3.4, 0, 4, 6, null, 0.24, {
    vaultId: 'ridgeVault', code: vaultCodes.ridgeVault, title: '御林哨卡重宝秘库',
  })
  addCodeNote('ridgeVault', '御林哨卡《换防密押》', eo.x + 9.8, eo.z - 3.8, 0)

  // 7. 3 Canyon Extractions
  // (a) 西崖栈道 (-72, -62)
  const wp = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.35, 3.6), mats.plainWood)
  wp.position.set(-72, getH(-72, -62) + 0.18, -62); scene.add(wp)
  addLantern(-68.8, -60.2, -0.3)
  extractFires.westPass = addHearth(-72, -62, 1.0, false)

  // (b) 东崖索桥 (74, -62)
  const eb = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.35, 3.6), mats.plainWood)
  eb.position.set(74, getH(74, -62) + 0.18, -62); scene.add(eb)
  for (const [px, pz] of [[71, -64], [71, -60], [77, -64], [77, -60]]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 2.8, 6), mats.wood)
    post.position.set(px, getH(px, pz) + 1.4, pz); scene.add(post)
  }
  addLantern(70.5, -60.2, 0.3)
  extractFires.eastBridge = addHearth(74, -62, 1.05, false)

  // (c) 山腹密道 (28, 34)
  const stY = getH(28, 34)
  const hatch = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.35, 0.36, 8), mats.stone)
  hatch.position.set(28, stY + 0.16, 34); scene.add(hatch)
  addLantern(30.4, 35.4, -0.4)
  extractFires.secretTunnel = addHearth(26.2, 35.4, 0.88, false)

  // 8. Tactical Explosive Oil Jars lining the West Stone Bridge & Ambush S-Curve!
  ;[
    [-53, 31, true], [-50, 36, true], [-44, 28, true],
    [-26, 15, true], [-18, 22, true],
    [-2, -2, true], [12, -10, true], [28, -20, true],
    [-40, -24, true], [44, 18, true],
  ].forEach(([jx, jz, isOil], idx) => addBreakableJar(scene, mats, breakables, getH, `hng_jar_${idx}`, jx, jz, isOil))

  // 9. Dense Pine Canyon Forest & Craggy Canyon Boulders!
  function isClear(x, z, pad = 7.5) {
    if (Math.abs(x) > 79 || Math.abs(z) > 79) return false
    if (mapDef.getRoadDistance(x, z) < 4.6) return false
    for (const b of buildings) if (x > b.minX - 3.4 && x < b.maxX + 3.4 && z > b.minZ - 3.4 && z < b.maxZ + 3.4) return false
    for (const p of mapDef.pois) if (Math.hypot(x - p.x, z - p.z) < pad) return false
    for (const ex of mapDef.extractions) if (Math.hypot(x - ex.x, z - ex.z) < 9.0) return false
    return true
  }
  let tc = 0
  for (let a = 0; a < 1100 && tc < 165; a++) {
    const tx = (rng() - 0.5) * 158, tz = (rng() - 0.5) * 158
    if (!isClear(tx, tz, 8.2)) continue
    let ov = false
    for (const c of colliders) if (Math.hypot(tx - c.x, tz - c.z) < 4.2) { ov = true; break }
    if (ov) continue
    const variant = rng() < 0.72 ? 'pine' : 'oak'
    const tree = buildWinterTree(mats.bark, mats.pineFoliage, mats.oakFoliage, 3.3 + rng() * 2.0, 700 + a * 11, variant)
    tree.position.set(tx, getH(tx, tz) - 0.08, tz); tree.rotation.y = rng() * Math.PI * 2
    scene.add(tree); colliders.push({ x: tx, z: tz, r: 0.44 }); treeSpots.push({ x: tx, z: tz, variant })
    tc++
  }
  let rc = 0
  for (let a = 0; a < 420 && rc < 52; a++) {
    const rx = (rng() - 0.5) * 156, rz = (rng() - 0.5) * 156
    if (!isClear(rx, rz, 6.8)) continue
    const rad = 0.9 + rng() * 1.4
    const rock = buildBoulder(mats.boulder, rad, 1100 + a * 17)
    rock.position.set(rx, getH(rx, rz) - 0.08, rz); rock.rotation.y = rng() * Math.PI * 2
    scene.add(rock); colliders.push({ x: rx, z: rz, r: rad * 0.78 }); rockSpots.push({ x: rx, z: rz, r: rad })
    rc++
  }

  // 10. LIVE MOVING IMPERIAL BIRTHDAY CONVOY!
  const convoy = createLiveConvoySystem({
    scene, mats, getH, addLootContainer, route: HUANGNIGANG_CONVOY_ROUTE, wineStand,
  })
  runtime.convoy = convoy
  runtime.wineStand = wineStand

  // 11. Map 3 Enemy Roster (Convoy Escort Squad + Yang Zhi Boss + Canyon Garrison!)
  const cx0 = convoy.x, cz0 = convoy.z
  runtime.enemySpecs = [
    // Live Moving Imperial Convoy Escort Squad (tracks convoy carts & sleeps when wine laced!)
    { id: 'hng_boss_yangzhi', name: '青面兽 · 杨志', tier: 'boss', faction: 'imperial', isConvoyEscort: true, x: cx0 + 2.5, z: cz0 + 1.5, patrol: [[cx0 + 2.5, cz0 + 1.5], [cx0 + 4.0, cz0]] },
    { id: 'hng_esc1', name: '押纲禁军都头', tier: 'elite', faction: 'imperial', isConvoyEscort: true, x: cx0 - 2.0, z: cz0 + 2.5, patrol: [[cx0 - 2.0, cz0 + 2.5], [cx0, cz0 + 3.0]] },
    { id: 'hng_esc2', name: '押纲禁军枪手', tier: 'elite', faction: 'imperial', isConvoyEscort: true, x: cx0 + 2.0, z: cz0 - 2.5, patrol: [[cx0 + 2.0, cz0 - 2.5], [cx0, cz0 - 3.0]] },
    { id: 'hng_esc3', name: '押纲连弩护卫', tier: 'archer', faction: 'imperial', isConvoyEscort: true, x: cx0 - 5.5, z: cz0 + 2.4, patrol: [[cx0 - 5.5, cz0 + 2.4], [-58, 38]] },
    { id: 'hng_esc4', name: '押纲连弩护卫', tier: 'archer', faction: 'imperial', isConvoyEscort: true, x: cx0 - 5.5, z: cz0 - 2.4, patrol: [[cx0 - 5.5, cz0 - 2.4], [-58, 32]] },
    { id: 'hng_esc5', name: '押纲朴刀军汉', tier: 'soldier', faction: 'imperial', isConvoyEscort: true, x: cx0 - 10.5, z: cz0 + 2.0, patrol: [[cx0 - 10.5, cz0 + 2.0], [-62, 42]] },
    { id: 'hng_esc6', name: '押纲朴刀军汉', tier: 'soldier', faction: 'imperial', isConvoyEscort: true, x: cx0 - 10.5, z: cz0 - 2.0, patrol: [[cx0 - 10.5, cz0 - 2.0], [-62, 36]] },
    // West Bridge & Pine Trail Scouts
    { id: 'hng_w1', name: '西隘前哨探马', tier: 'soldier', faction: 'imperial', x: -38, z: 32, patrol: [[-38, 32], [-48, 36], [-34, 24]] },
    { id: 'hng_w2', name: '松林暗哨弩手', tier: 'archer', faction: 'imperial', x: -12, z: 22, patrol: [[-12, 22], [-4, 16], [-18, 12]] },
    // Yang Zhi Vanguard Camp Garrison (-46, -34)
    { id: 'hng_c1', name: '先遣营门禁卫', tier: 'elite', faction: 'imperial', x: -46, z: -24, patrol: [[-46, -24], [-40, -24], [-52, -24]] },
    { id: 'hng_c2', name: '先遣营连弩卫', tier: 'archer', faction: 'imperial', x: -36, z: -32, patrol: [[-36, -32], [-36, -40], [-42, -26]] },
    { id: 'hng_c3', name: '先遣营后寨巡兵', tier: 'soldier', faction: 'imperial', x: -56, z: -38, patrol: [[-56, -38], [-56, -28], [-48, -44]] },
    { id: 'hng_c4', name: '先遣营帐内精兵', tier: 'elite', faction: 'imperial', yOffset: 0.24, x: -44, z: -34, patrol: [[-44, -34], [-48, -32]] },
    // East Ridge Outpost Garrison (54, 20)
    { id: 'hng_e1', name: '御林哨卡刀卫', tier: 'elite', faction: 'imperial', x: 44, z: 20, patrol: [[44, 20], [44, 28], [44, 12]] },
    { id: 'hng_e2', name: '御林哨卡重弩', tier: 'archer', faction: 'imperial', x: 48, z: 10, patrol: [[48, 10], [56, 10], [42, 14]] },
    { id: 'hng_e3', name: '御林哨卡内堂卫', tier: 'elite', faction: 'imperial', yOffset: 0.24, x: 54, z: 22, patrol: [[54, 22], [54, 16]] },
    // Canyon Extraction Guards
    { id: 'hng_x1', name: '西崖栈道守卒', tier: 'soldier', faction: 'imperial', x: -64, z: -52, patrol: [[-64, -52], [-58, -58], [-68, -46]] },
    { id: 'hng_x2', name: '东崖索桥禁军', tier: 'elite', faction: 'imperial', x: 62, z: -52, patrol: [[62, -52], [68, -46], [56, -56]] },
    { id: 'hng_x3', name: '东崖暗哨弩手', tier: 'archer', faction: 'imperial', x: 58, z: -42, patrol: [[58, -42], [66, -38], [52, -36]] },
    { id: 'hng_x4', name: '山腹密道巡卒', tier: 'soldier', faction: 'imperial', x: 24, z: 28, patrol: [[24, 28], [32, 26], [28, 38]] },
  ]

  runtime.encounterSpecs = [
    {
      id: 'hng_enc_baisheng',
      npcName: '白日鼠 · 白胜',
      npcStyle: 'scout',
      x: 9.2, z: -9.6, yOffset: 0,
      title: '黄泥冈智取 · 白胜挑酒',
      intro: '「少侠来得正好！杨志的生辰纲镖队正沿西隘上来，入松林草亭必停歇讨酒。快向旁边的【白胜酒担】下【蒙汗药酒】！」',
      resolved: false,
      choices: [
        {
          label: '讨一坛备用蒙汗药酒',
          costText: '免费 · 得【蒙汗药酒】×1',
          run(ctx) {
            ctx.giveItem('sleepWine')
            ctx.audio.playChime(659.25)
            return '白胜递来一坛【蒙汗药酒】：「快趁杨志未到，走近酒担按 [E] 下药！」'
          },
        },
        {
          label: '打听军营 / 哨卡暗码',
          costText: '纹银 -50 · 揭晓 1 处金库密押',
          run(ctx) {
            if (!ctx.spendSilver || !ctx.spendSilver(50)) return { fail: true, msg: '纹银不足 50 贯！' }
            const revealed = ctx.revealOneVaultCode ? ctx.revealOneVaultCode() : null
            ctx.audio.playChime(659.25)
            return revealed ? `白胜悄声报出密押：「${revealed}！」` : '白胜笑道：「两座营库暗码您都已了如指掌！」'
          },
        },
        { label: '立刻布伏', costText: '无消耗', run() { return '你隐身松林，静候生辰纲镖队入瓮。' } },
      ],
    },
    {
      id: 'hng_enc_refugee',
      npcName: '溃逃脚夫 · 黄泥冈流民',
      npcStyle: 'merchant',
      isRefugeeRescue: true,
      x: -24, z: 42, yOffset: 0,
      title: '松坡背风 · 逃役挑夫',
      intro: '松林土坎后蜷缩着几名被官军鞭打强征的苦力百姓：“少侠救命！杨志那帮禁军拿俺们当牲口赶路，求收留俺们去【梁山难民营】混口热粥，俺们知道哨卡暗码，还藏了一坛备用的【蒙汗药酒】！”',
      resolved: false,
      choices: [
        {
          label: '分予干粮/烈酒 · 指引上山入【梁山难民营】',
          costText: '消耗 1 份干粮/伤药 · 救助流民 +3 · 得【蒙汗药酒】+ 暗码',
          run(ctx) {
            const fm = ctx.findCarryFoodOrMed ? ctx.findCarryFoodOrMed() : null
            if (!fm) return { fail: true, msg: '随身行囊与腰带暂无干粮或伤药可赠！' }
            ctx.consumeCarryRef(fm)
            ctx.rescueRefugees(3, '黄泥冈挑夫')
            ctx.giveItem('sleepWine')
            const rev = ctx.revealOneVaultCode ? ctx.revealOneVaultCode() : null
            ctx.audio.playChime(783.99)
            return `三名苦力谢恩后沿小道奔赴【梁山难民营】（救助流民 +3）！留下【蒙汗药酒】×1${rev ? ` 与偷听到的【${rev}】` : ''}助你智取生辰纲！`
          },
        },
        {
          label: '赠 50 纹银盘缠送其逃出生天',
          costText: '纹银 -50 · 救助流民 +3 · 得【穿云响箭】',
          run(ctx) {
            if (!ctx.spendSilver || !ctx.spendSilver(50)) return { fail: true, msg: '山寨纹银不足 50 银！' }
            ctx.rescueRefugees(3, '黄泥冈挑夫')
            ctx.giveItem('signalArrow')
            ctx.audio.playChime(659.25)
            return '挑夫揣好盘缠奔向【梁山难民营】（救助流民 +3），将一支顺来的【穿云响箭】献给恩公！'
          },
        },
        { label: '嘱其避风待援', costText: '保留对话', keepOpen: true, run() { return '你示意他们低身避雪，待备好干粮再送他们上山。' } },
      ],
    },
  ]

  return runtime
}

// =========================================================================
// MAP 0 GENERATOR (TUTORIAL): 《梁山雪径 · 试剑演武》
// True 6-Stage Gated Guided Flow Tutorial (inspired by 《逃离鸭科夫》 diegetic pacing!):
//   - Physical Snow-Fenced Valley + 4 Animated Palisade Gates (unlock on real player action!)
//   - Diegetic 3D Ground Ink Stencils + Directional Arrows right on the snow path
//   - Glowing Extraction Beacon Ring + Tall Signal Smoke Column at North Ferry
// =========================================================================
function createMrtGlowMat(colorHex, opacity = 0.85, emissiveBoost = 1.35) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
      uBoost: { value: emissiveBoost },
    },
    vertexShader: /* glsl */ `
      void main() {
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      layout(location = 0) out vec4 fragColor;
      layout(location = 1) out vec4 fragNormal;
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uBoost;
      void main() {
        fragColor = vec4(uColor * uBoost, uOpacity);
        fragNormal = vec4(0.5, 1.0, 0.5, 0.0);
      }
    `,
  })
}

function createMrtDecalMat(tex, opacity = 0.94) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    uniforms: {
      uMap: { value: tex },
      uOpacity: { value: opacity },
    },
    vertexShader: /* glsl */ `
      out vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      layout(location = 0) out vec4 fragColor;
      layout(location = 1) out vec4 fragNormal;
      uniform sampler2D uMap;
      uniform float uOpacity;
      in vec2 vUv;
      void main() {
        vec4 c = texture(uMap, vUv);
        if (c.a < 0.06) discard;
        fragColor = vec4(c.rgb * 1.18, c.a * uOpacity);
        fragNormal = vec4(0.5, 1.0, 0.5, 0.0);
      }
    `,
  })
}

function paintGroundChevronTexture(accent = '#f5d988') {
  const c = document.createElement('canvas')
  c.width = 256; c.height = 256
  const ctx = c.getContext('2d')
  ctx.clearRect(0, 0, 256, 256)

  // Soft ink shadow base on snow so golden-jade chevron pops cleanly at HD-2D resolution!
  ctx.strokeStyle = 'rgba(14, 11, 8, 0.72)'
  ctx.lineWidth = 30
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  for (const yOff of [92, 166]) {
    ctx.beginPath()
    ctx.moveTo(56, yOff + 46); ctx.lineTo(128, yOff - 16); ctx.lineTo(200, yOff + 46)
    ctx.stroke()
  }
  ctx.strokeStyle = accent
  ctx.lineWidth = 16
  for (const yOff of [92, 166]) {
    ctx.beginPath()
    ctx.moveTo(56, yOff + 46); ctx.lineTo(128, yOff - 16); ctx.lineTo(200, yOff + 46)
    ctx.stroke()
  }

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

function buildTutorialWorld(scene, globalUniforms, textures, seed = 2026) {
  const mapDef = STAGE_MAPS.tutorial
  const rng = mulberry32(seed + 77)
  const getH = mapDef.getTerrainHeight
  const mats = createWorldMaterials(globalUniforms, textures)

  const colliders = [], boxColliders = [], buildings = [], treeSpots = [], rockSpots = []
  const hearths = [], lanterns = [], lootContainers = [], codeNotes = []
  const shopkeepers = [], shopZones = [], breakables = [], waterMeshes = [], boats = [], pondFloes = []
  const extractFires = {}
  const tutorialGates = {}
  const tutorialDecals = []

  const randDigit = () => Math.floor(1 + rng() * 9)
  const vaultCodes = {
    drillVault: `${randDigit()}${randDigit()}${randDigit()}${randDigit()}`,
  }

  let extractBeaconGroup = null
  let extractRingMesh = null
  let extractSmokePuffs = []
  let extractBeaconActive = false

  const runtime = createWorldRuntime({
    mapDef, scene, globalUniforms, mats,
    colliders, boxColliders, buildings, treeSpots, rockSpots,
    hearths, lanterns, lootContainers, codeNotes, vaultCodes,
    shopkeepers, shopZones, breakables, waterMeshes, extractFires,
    boats, rng,
    extraUpdate: (dt, time) => {
      for (const fl of pondFloes) {
        fl.mesh.position.y = fl.baseY + Math.sin(time * 1.15 + fl.phase) * 0.022
        fl.mesh.rotation.y += dt * fl.rotSpeed
        fl.mesh.rotation.z = Math.sin(time * 0.85 + fl.phase) * 0.014
      }
      // Smoothly swing open unlocked Song palisade gates!
      for (const g of Object.values(tutorialGates)) {
        const target = g.opened ? 1.0 : 0.0
        g.openAnim = THREE.MathUtils.lerp(g.openAnim, target, Math.min(1, dt * 6.5))
        if (g.isHurdle) {
          g.barPivot.rotation.x = g.openAnim * (Math.PI * 0.48)
          g.barPivot.position.y = THREE.MathUtils.lerp(0.95, 0.14, g.openAnim)
        } else {
          g.leftPivot.rotation.y = -g.openAnim * 1.65
          g.rightPivot.rotation.y = g.openAnim * 1.65
        }
      }
      // Animate North Ferry extraction boundary ring & rising emerald-gold smoke column!
      if (extractBeaconGroup) {
        extractBeaconGroup.visible = extractBeaconActive
        if (extractBeaconActive) {
          const pulse = 1.0 + Math.sin(time * 3.4) * 0.045
          if (extractRingMesh) {
            extractRingMesh.scale.set(pulse, 1, pulse)
            extractRingMesh.rotation.y = time * 0.35
          }
          for (let i = 0; i < extractSmokePuffs.length; i++) {
            const p = extractSmokePuffs[i]
            const cyc = ((time * 0.48 + i / extractSmokePuffs.length) % 1)
            p.position.y = 0.9 + cyc * 11.5
            p.position.x = Math.sin(time * 1.5 + i * 1.7) * (0.28 + cyc * 1.05)
            p.position.z = Math.cos(time * 1.2 + i * 1.3) * (0.24 + cyc * 0.85)
            const sc = 0.55 + cyc * 2.1
            p.scale.set(sc, sc * 0.9, sc)
            if (p.material.uniforms?.uOpacity) p.material.uniforms.uOpacity.value = Math.sin(cyc * Math.PI) * 0.62
          }
        }
      }
    },
    extraCollision: (rx, rz, radius) => {
      // Keep hero cleanly out of deep frozen pond center (-15, -28)
      const dx = rx - (-15), dz = rz - (-28)
      const d = Math.hypot(dx, dz)
      const minR = 6.8 + radius
      if (d < minR && d > 0.001) {
        return { x: -15 + (dx / d) * minR, z: -28 + (dz / d) * minR }
      }
      return { x: rx, z: rz }
    },
  })
  const { addLootContainer } = runtime
  const props = createInteriorPropHelpers(scene, mats, colliders, boxColliders, lanterns, getH)

  function addHearth(x, z, scale = 1.0, lit = true, yOffset = 0) {
    const y = getH(x, z) + yOffset
    const h = buildHearthBrazier(mats, scale, lit)
    h.group.position.set(x, y, z); scene.add(h.group)
    colliders.push({ x, z, r: 0.72 * scale })
    const rec = { x, y: y + 0.65 * scale, z, scale, lit, ...h }
    hearths.push(rec)
    return rec
  }

  function addLantern(x, z, rotY = 0) {
    const y = getH(x, z)
    const l = buildRedLanternPost(mats, 3.1)
    l.group.position.set(x, y, z); l.group.rotation.y = rotY; scene.add(l.group)
    lanterns.push({ x, y: y + 2.6, z, pivot: l.lanternPivot })
    return l
  }

  function addCodeNote(vaultId, title, x, z, yOffset = 0) {
    const y = getH(x, z) + yOffset
    const g = new THREE.Group(); g.position.set(x, y, z)
    const desk = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.68, 0.68), mats.plainWood)
    desk.position.y = 0.34; g.add(desk)
    const scroll = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.09, 0.32), mats.paperGlow)
    scroll.position.set(0, 0.73, 0); scroll.rotation.y = 0.3; g.add(scroll)
    const beacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.24, 0),
      createMrtGlowMat('#6cf5dc', 0.96, 1.8),
    )
    beacon.position.set(0, 1.55, 0); g.add(beacon)
    scene.add(g)
    codeNotes.push({
      id: `note_${vaultId}`, vaultId, title, code: vaultCodes[vaultId],
      x, y: y + 0.72, z, collected: false, scrollMesh: scroll, beaconMesh: beacon,
    })
  }

  // Helper: Song wooden palisade fence segment (channels guided valley sightlines cleanly!)
  function addFenceSpan(x1, z1, x2, z2, height = 2.05) {
    const len = Math.hypot(x2 - x1, z2 - z1)
    if (len < 0.5) return
    const mx = (x1 + x2) * 0.5, mz = (z1 + z2) * 0.5
    const ang = Math.atan2(x2 - x1, z2 - z1)
    const g = new THREE.Group()
    g.position.set(mx, getH(mx, mz), mz)
    g.rotation.y = ang

    const postCount = Math.max(2, Math.round(len / 1.45) + 1)
    for (let i = 0; i < postCount; i++) {
      const f = i / (postCount - 1) - 0.5
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, height, 6), mats.wood)
      p.position.set(0, height * 0.5, f * len)
      g.add(p)
    }
    for (const ry of [height * 0.32, height * 0.74]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, len), mats.plainWood)
      rail.position.set(0, ry, 0)
      g.add(rail)
    }
    scene.add(g)

    // Discretized collision circles along the fence so diagonal spans block cleanly
    const cSteps = Math.max(2, Math.ceil(len / 1.15))
    for (let i = 0; i <= cSteps; i++) {
      const t = i / cSteps
      colliders.push({ x: x1 + (x2 - x1) * t, z: z1 + (z2 - z1) * t, r: 0.42 })
    }
  }

  // Helper: Animated Physical Gated Palisade Barrier (opens when tutorial stage finishes!)
  function addTutorialGate(id, cx, cz, width = 5.0, isHurdle = false) {
    const y = getH(cx, cz)
    const g = new THREE.Group()
    g.position.set(cx, y, cz)
    scene.add(g)

    const halfW = width * 0.5
    // Twin anchor pillars + GLSL3 MRT status lantern glow (Crimson locked -> Emerald unlocked!)
    const lockMat = createMrtGlowMat('#ff4b3a', 0.98, 1.85)
    for (const side of [-1, 1]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.42, isHurdle ? 1.8 : 2.9, 0.42), mats.crimsonWood)
      pillar.position.set(side * (halfW + 0.18), isHurdle ? 0.9 : 1.45, 0)
      g.add(pillar)
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.22, 0.58), mats.darkWood)
      cap.position.set(side * (halfW + 0.18), isHurdle ? 1.86 : 2.96, 0)
      g.add(cap)
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), lockMat)
      orb.position.set(side * (halfW + 0.18), isHurdle ? 2.18 : 3.28, 0)
      g.add(orb)
    }

    let leftPivot = null, rightPivot = null, barPivot = null
    if (isHurdle) {
      barPivot = new THREE.Group()
      barPivot.position.set(0, 0.95, 0)
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, width, 7), mats.crimsonWood)
      beam.rotation.z = Math.PI * 0.5
      barPivot.add(beam)
      for (let k = -2; k <= 2; k++) {
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.24, 7), mats.gold)
        band.rotation.z = Math.PI * 0.5
        band.position.x = k * (width * 0.18)
        barPivot.add(band)
      }
      g.add(barPivot)
    } else {
      const leafW = halfW - 0.06
      const buildLeaf = (side) => {
        const pivot = new THREE.Group()
        pivot.position.set(side * halfW, 0, 0)
        const dir = -side
        const bars = 4
        for (let b = 0; b < bars; b++) {
          const bx = dir * (0.28 + (b / (bars - 1)) * (leafW - 0.42))
          const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 2.35, 6), mats.wood)
          stake.position.set(bx, 1.18, 0)
          pivot.add(stake)
        }
        for (const ry of [0.62, 1.68]) {
          const cross = new THREE.Mesh(new THREE.BoxGeometry(leafW, 0.18, 0.14), mats.crimsonWood)
          cross.position.set(dir * leafW * 0.5, ry, 0)
          pivot.add(cross)
        }
        g.add(pivot)
        return pivot
      }
      leftPivot = buildLeaf(-1)
      rightPivot = buildLeaf(1)
    }

    const colRef = { minX: cx - halfW - 0.3, maxX: cx + halfW + 0.3, minZ: cz - 0.55, maxZ: cz + 0.55 }
    boxColliders.push(colRef)

    tutorialGates[id] = {
      id, x: cx, y, z: cz, isHurdle,
      opened: false, openAnim: 0,
      leftPivot, rightPivot, barPivot,
      lockMat, colliderRef: colRef,
    }
    return tutorialGates[id]
  }

  // Helper: Bold GLSL3 MRT 3D Floor Directional Chevrons + Crisp World-Space Sign Metadata!
  const tutorialSigns = []
  function addGroundDecal(id, stageMin, stageMax, x, z, size, rotY, accent, buildSpecFn) {
    const tex = paintGroundChevronTexture(accent)
    const mat = createMrtDecalMat(tex, 0.92)
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat)
    mesh.rotation.x = -Math.PI * 0.5
    mesh.rotation.z = rotY
    mesh.position.set(x, getH(x, z) + 0.08, z)
    scene.add(mesh)
    const initSpec = buildSpecFn({ move: 'WASD', sprint: 'Shift', interact: 'E', inv: 'I', dodge: 'Space', stealth: 'C', skill1: 'Q' })
    const sign = {
      id, stageMin, stageMax, x, y: getH(x, z) + 0.35, z, accent,
      title: initSpec.title, sub: initSpec.sub,
      mesh, mat, buildSpecFn,
    }
    tutorialDecals.push(sign)
    tutorialSigns.push(sign)
  }

  // 1. 92×92 Compact Snow Valley Terrain
  const segs = 110
  const terrainGeo = new THREE.PlaneGeometry(mapDef.size, mapDef.size, segs, segs)
  terrainGeo.rotateX(-Math.PI / 2)
  const tPos = terrainGeo.attributes.position
  const tCols = new Float32Array(tPos.count * 3)
  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i), z = tPos.getZ(i)
    tPos.setY(i, getH(x, z))
    const dRoad = mapDef.getRoadDistance(x, z)
    const dirtW = Math.max(0, Math.min(1, 1 - (dRoad - 1.8) / 2.2))
    const dPav = Math.hypot(x, z - (-12.5))
    const stoneW = dPav < 7.8 ? 0.85 : 0
    const dPond = Math.hypot(x - (-15), z - (-28))
    const shoreW = dPond < 10.2 ? Math.min(1, (10.2 - dPond) / 3.0) : 0
    tCols[i * 3] = dirtW; tCols[i * 3 + 1] = stoneW; tCols[i * 3 + 2] = shoreW
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(tCols, 3))
  terrainGeo.computeVertexNormals()
  scene.add(new THREE.Mesh(terrainGeo, mats.terrain))

  // 2. Scenic Frozen Pond beside North Ferry (-15, -28) with Voronoi Ice + 3D Floes!
  const pondGeo = new THREE.CircleGeometry(9.4, 36)
  pondGeo.rotateX(-Math.PI / 2)
  stampWaterShoreAttr(pondGeo, -15, -28, mapDef.waterY, getH, 9.4)
  const pondMesh = new THREE.Mesh(pondGeo, mats.ice)
  pondMesh.position.set(-15, mapDef.waterY, -28)
  scene.add(pondMesh)
  waterMeshes.push(pondMesh)
  for (const [fx, fz, rad, ph] of [
    [-12.6, -25.5, 1.35, 0.4],
    [-17.2, -29.0, 1.55, 1.7],
    [-14.2, -31.4, 1.15, 2.9],
  ]) {
    const fl = buildFloatingIceFloe(mats, rad, 0.16, 15.2 + ph * 5.1)
    fl.position.set(fx, mapDef.waterY + 0.03, fz)
    fl.rotation.y = ph * 1.4
    scene.add(fl)
    pondFloes.push({ mesh: fl, baseY: mapDef.waterY + 0.03, phase: ph, rotSpeed: (rng() - 0.5) * 0.05 })
  }

  // 3. Guided Valley Fencing & 4 Physical Palisade Gates (Zero getting lost!)
  // Stage 1-2 South Courtyard Walls -> Funnel into Gate #1 (z=18)
  addFenceSpan(-11.5, 35, 11.5, 35)
  addFenceSpan(-11.5, 35, -11.5, 21)
  addFenceSpan(11.5, 35, 11.5, 21)
  addFenceSpan(-11.5, 21, -2.8, 18)
  addFenceSpan(11.5, 21, 2.8, 18)
  addTutorialGate('gate_loot', 0, 18, 5.2, false)

  // Stage 3 Narrow Dodge Choke-Point Corridor (z=18 -> z=8.5) -> Gate #2 (low training hurdle!)
  addFenceSpan(-4.8, 18, -4.8, 8.5, 1.95)
  addFenceSpan(4.8, 18, 4.8, 8.5, 1.95)
  addFenceSpan(-4.8, 8.5, -2.7, 8.5, 1.95)
  addFenceSpan(4.8, 8.5, 2.7, 8.5, 1.95)
  addTutorialGate('gate_dodge', 0, 8.5, 5.0, true)

  // Stage 4 Sparring Courtyard Walls (z=8.5 -> z=-4.5) -> Gate #3
  addFenceSpan(-4.8, 8.5, -14.5, 6.5)
  addFenceSpan(4.8, 8.5, 14.5, 6.5)
  addFenceSpan(-14.5, 6.5, -14.5, -4.5)
  addFenceSpan(14.5, 6.5, 14.5, -4.5)
  addFenceSpan(-14.5, -4.5, -2.8, -4.5)
  addFenceSpan(14.5, -4.5, 2.8, -4.5)
  addTutorialGate('gate_combat', 0, -4.5, 5.2, false)

  // Stage 5 Watch Pavilion Courtyard Walls (z=-4.5 -> z=-21.2) -> Gate #4
  addFenceSpan(-14.5, -4.5, -13.5, -21.2)
  addFenceSpan(14.5, -4.5, 13.5, -21.2)
  addFenceSpan(-13.5, -21.2, -2.8, -21.2)
  addFenceSpan(13.5, -21.2, 2.8, -21.2)
  addTutorialGate('gate_vault', 0, -21.2, 5.2, false)

  // Stage 6 Scenic Fenced Overlook Boardwalk to North Extraction Pier (z=-21.2 -> z=-33)
  addFenceSpan(-6.2, -21.2, -6.2, -26.5, 1.45)
  addFenceSpan(6.8, -21.2, 6.8, -32.5, 1.45)
  addFenceSpan(-5.5, -33.5, 6.8, -32.5, 1.45)

  // 4. Diegetic 3D Snow-Trail Chevrons + Stage-Scoped Crisp Ground Callouts!
  addGroundDecal('move', 0, 1, 0, 28.4, 2.7, 0, '#f5d988', (k) => (k.isMobile ? {
    title: '搜刮暖炉木箱',
    sub: '走近木箱点【搜刮】取走物资',
  } : {
    title: `${k.move} 移动 · ${k.sprint} 疾跑`,
    sub: `走近暖炉木箱按 [${k.interact}] 搜刮`,
  }))
  addGroundDecal('loot', 0, 1, -3.0, 22.8, 2.5, 0, '#84f2d2', (k) => (k.isMobile ? {
    title: '搜箱 → 锁入暗袋',
    sub: '玉佩锁入暗袋即可开启前栅',
  } : {
    title: `[${k.interact}] 搜箱 → [${k.inv}] 锁暗袋`,
    sub: '羊脂玉佩锁入最右暗袋即开前栅',
  }))
  addGroundDecal('dodge', 2, 2, 0, 13.4, 2.8, 0, '#fae088', (k) => (k.isMobile ? {
    title: '【滚】翻滚闪避',
    sub: '翻滚一次即可降下演武横栏',
  } : {
    title: `[${k.dodge}] 翻滚闪避`,
    sub: '翻滚一次即可降下演武横栏',
  }))
  addGroundDecal('combat', 3, 3, 0, 5.2, 2.8, 0, '#ffad7a', (k) => (k.isMobile ? {
    title: '【潜】潜行 · 【斩】挥击 · 绝学',
    sub: '长按【挡】格挡 · 放倒两贼开启北门',
  } : {
    title: `[${k.stealth}] 潜行背刺 · 左键挥斩 · [${k.skill1}] 绝学`,
    sub: '右键格挡 · 放倒两贼开启北门',
  }))
  addGroundDecal('front_danger', 4, 4, 0, -6.6, 2.5, 0, '#ff7b64', () => ({
    title: '正面强闯：守门重兵',
    sub: '正门双兵封锁视野 · 硬闯/炸库将迎战',
  }))
  addGroundDecal('stealth_code', 4, 4, -8.8, -8.2, 2.6, 0, '#8ad2fa', () => ({
    title: '西侧绕后：0 警报潜行',
    sub: '贴木屏绕后 → 窃《密押》 → 走北后门',
  }))
  addGroundDecal('back_door', 4, 4, 0, -19.2, 2.4, Math.PI, '#7ef2c8', () => ({
    title: '北后门潜入金库',
    sub: '避开正门守卫无声开库 · 额外赏 150 银',
  }))
  addGroundDecal('extract', 5, 5, 0, -24.8, 2.9, 0, '#88f5c8', (k) => (k.isMobile ? {
    title: '赴北渡光圈点火撤离',
    sub: '坚守 6 秒（持响箭 3 秒）满载归寨',
  } : {
    title: `赴北渡光圈按 [${k.interact}] 点火撤离`,
    sub: '坚守 6 秒（持响箭 3 秒）满载归寨',
  }))

  // 5. Stage 1-2 Props: 南坡篝火营 (0, 29)
  addHearth(3.0, 26.2, 0.96, true)
  addLantern(-3.6, 29.8, 0.25)
  addLantern(3.8, 29.8, -0.25)
  addLootContainer(
    '演武行囊木箱', 'goldChest', 'villageHouse', -3.0, 25.5, 0.35, 1, 1,
    [
      createItemInstance('jadePendant', 0, 1),
      createItemInstance('sleepWine', 0, 1),
      createItemInstance('fireBomb', 0, 1),
      createItemInstance('timber', 0, 1),
    ],
  )
  addLootContainer('南坡干粮筐', 'supplyCrate', 'villageHouse', 5.2, 28.4, -0.4, 2, 2, createItemInstance('wine', 0, 1))

  // 6. Stage 4 Props: 松林演武坪 (0, 2)
  addHearth(-8.5, 4.2, 0.82, true)
  addLantern(-9.5, 6.2, 0.3)
  addLantern(9.2, 5.8, -0.3)
  addBreakableJar(scene, mats, breakables, getH, 'tut_oil_1', 6.8, 1.8, true)
  addBreakableJar(scene, mats, breakables, getH, 'tut_jar_1', -7.2, 1.2, false)
  addLootContainer('演武兵器木箱', 'militaryBox', 'convoy', -11.4, -1.2, 0.4, 1, 2, createItemInstance('sabre', 0, 1))

  // 7. Stage 5 Props: 废驿官亭小库 (0, -13.5) — Guarded South Front Door vs West-Flank Stealth Alley & North Back Door!
  buildEnterableBuilding({
    scene, globalUniforms, textures, mats, boxColliders, buildings,
    name: '废驿官亭小库', cx: 0, cz: -13.5, w: 11.0, d: 8.6, wallH: 3.1,
    doorSide: 'south', backDoorSide: 'north', doorW: 2.8, backDoorW: 2.2,
    wallMat: mats.wood, floorMat: mats.woodFloor, roofColor: '#5c6672',
    withRedBanner: true, isHeist: true, withInteriorPartition: true, customHeightFn: getH,
  })
  // West flank solid Song timber screen wall shielding the stealth alley from the front-door guards' LOS & cones!
  {
    const sx = -6.0, sz1 = -6.8, sz2 = -13.6
    const len = Math.abs(sz2 - sz1), czScreen = (sz1 + sz2) * 0.5, sy = getH(sx, czScreen)
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.36, 2.25, len), mats.wood)
    wall.position.set(sx, sy + 1.12, czScreen)
    scene.add(wall)
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.16, len + 0.2), mats.crimsonWood)
    cap.position.set(sx, sy + 2.28, czScreen)
    scene.add(cap)
    boxColliders.push({ minX: sx - 0.28, maxX: sx + 0.28, minZ: Math.min(sz1, sz2) - 0.15, maxZ: Math.max(sz1, sz2) + 0.15 })
  }
  // Seal East flank behind pavilion so West stealth alley is the single unmistakable flanking route!
  addFenceSpan(5.6, -12.5, 13.8, -12.5, 2.05)
  addLantern(-8.8, -10.8, 0.25)
  addLantern(-8.6, -16.2, 0.25)
  props.addWeaponStand(-3.6, -11.3, 0.15, 0.24)
  props.addBullionPallet(3.4, -15.5, 0.24)
  props.addIndoorLantern(-2.6, -13.3, 0.24)
  props.addIndoorLantern(2.6, -13.3, 0.24)
  addLantern(-3.4, -7.9, 0.2)
  addLantern(3.4, -7.9, -0.2)
  addLootContainer('废驿演武金库', 'vaultBox', 'silkVault', 0, -15.5, 0, 2, 3, [
    createItemInstance('ingot', 0, 1),
    createItemInstance('ironIngot', 0, 1),
    createItemInstance('signalArrow', 0, 1),
  ], 0.24, {
    vaultId: 'drillVault', code: vaultCodes.drillVault, title: '废驿演武金库',
  })
  addCodeNote('drillVault', '废驿官亭《库门密押》', -8.4, -15.6, 0)

  // 8. Stage 6 Props: 山寨北渡撤离点 (0, -29.5) + Glowing Extraction Ring & Tall Smoke Column!
  const pier = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.34, 4.4), mats.plainWood)
  pier.position.set(0, getH(0, -29.5) + 0.17, -29.5); scene.add(pier)
  for (const [px, pz] of [[-3.2, -31.4], [3.2, -31.4], [-3.2, -27.6], [3.2, -27.6]]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.4, 6), mats.wood)
    post.position.set(px, getH(px, pz) + 0.7, pz); scene.add(post)
  }
  addLantern(-3.6, -27.4, 0.25)
  addLantern(3.6, -27.4, -0.25)
  extractFires.northFerry = addHearth(0, -29.5, 1.0, false, 0.34)

  // Glowing GLSL3 MRT Extraction Boundary Ring + Rising Emerald-Gold Smoke Column (activates on Stage 6!)
  extractBeaconGroup = new THREE.Group()
  extractBeaconGroup.position.set(0, getH(0, -29.5) + 0.44, -29.5)
  extractBeaconGroup.visible = false
  const ringGeo = new THREE.RingGeometry(3.85, 4.55, 40)
  ringGeo.rotateX(-Math.PI * 0.5)
  extractRingMesh = new THREE.Mesh(ringGeo, createMrtGlowMat('#68f5be', 0.88, 1.7))
  extractBeaconGroup.add(extractRingMesh)
  const innerDisc = new THREE.Mesh(
    new THREE.CircleGeometry(3.85, 36).rotateX(-Math.PI * 0.5),
    createMrtGlowMat('#46d69c', 0.18, 1.25),
  )
  extractBeaconGroup.add(innerDisc)
  extractSmokePuffs = []
  for (let i = 0; i < 12; i++) {
    const pMat = createMrtGlowMat(i % 2 === 0 ? '#78f5c2' : '#f7e098', 0.52, 1.35)
    const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.56, 0), pMat)
    extractBeaconGroup.add(puff)
    extractSmokePuffs.push(puff)
  }
  scene.add(extractBeaconGroup)

  // Moored Sampan Boat by the pond edge
  const boat = new THREE.Group()
  const hull = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.42, 1.35), mats.wood)
  boat.add(hull)
  const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 1.5, 6, 1, false, 0, Math.PI), mats.thatch)
  canopy.rotation.z = Math.PI * 0.5; canopy.position.set(-0.2, 0.34, 0); boat.add(canopy)
  boat.position.set(-7.6, mapDef.waterY + 0.22, -29.5); boat.rotation.y = 0.28
  scene.add(boat); boats.push(boat)

  // 9. Scenic Ring of Snow-Dusted Pine Trees & Boulders outside the fenced guided valley
  const isClear = (x, z) => {
    if (Math.abs(x) > 39 || Math.abs(z) > 39) return false
    // Keep the entire central guided corridor completely open and readable!
    if (Math.abs(x) < 15.5 && z < 36 && z > -22) return false
    if (Math.abs(x) < 8.5 && z <= -20 && z > -35) return false
    if (Math.hypot(x - (-15), z - (-28)) < 10.6) return false
    return true
  }
  for (let i = 0; i < 82; i++) {
    const tx = (rng() - 0.5) * 76, tz = (rng() - 0.5) * 76
    if (!isClear(tx, tz)) continue
    const hVal = 3.2 + rng() * 1.9
    const variant = rng() < 0.88 ? 'pine' : 'winter'
    const tree = buildWinterTree(mats.bark, mats.pineFoliage, mats.oakFoliage, hVal, 700 + i * 13, variant)
    tree.position.set(tx, getH(tx, tz) - 0.08, tz)
    tree.rotation.y = rng() * Math.PI * 2
    scene.add(tree)
    colliders.push({ x: tx, z: tz, r: 0.44 })
    treeSpots.push({ x: tx, z: tz, variant })
  }
  for (let i = 0; i < 22; i++) {
    const rx = (rng() - 0.5) * 74, rz = (rng() - 0.5) * 74
    if (!isClear(rx, rz)) continue
    const rad = 0.78 + rng() * 0.65
    const b = buildBoulder(mats.boulder, rad, 1100 + i * 17)
    b.position.set(rx, getH(rx, rz) - 0.08, rz)
    b.rotation.y = rng() * Math.PI * 2
    scene.add(b)
    colliders.push({ x: rx, z: rz, r: rad * 0.78 })
    rockSpots.push({ x: rx, z: rz, r: rad })
  }

  // 10. Stage 4 Sparring Enemies + Stage 5 Front-Door Vault Sentinels (Clear Frontal vs Flank Contrast!)
  runtime.enemySpecs = [
    {
      id: 'e_tut_bandit', name: '演武巡哨贼', tier: 'bandit', faction: 'bandit', tutorialZone: 3,
      x: -5.2, z: -0.5, patrol: [[-5.2, -0.5], [-8.8, -1.8], [-3.2, -2.4]],
    },
    {
      id: 'e_tut_archer', name: '雪坡弓箭哨', tier: 'archer', faction: 'bandit', tutorialZone: 3,
      x: 8.6, z: 0.6, patrol: [[8.6, 0.6], [10.4, -1.6], [6.4, -1.2]],
    },
    // Stage 5 Front-Door Sentinels: criss-cross golden cones solidly over the entire front doorway
    // (0 dead-zone!) while stopping cleanly north of Gate #3 (z=-4.5) so the fork stays safe!
    {
      id: 'e_tut_vault_guard_l', name: '守库刀盾兵', tier: 'soldier', faction: 'bandit', tutorialZone: 4,
      stationaryGuard: true, facing: 0.42, sightRange: 3.75, x: -1.4, z: -8.2,
    },
    {
      id: 'e_tut_vault_guard_r', name: '守库劲弩手', tier: 'archer', faction: 'bandit', tutorialZone: 4,
      stationaryGuard: true, facing: -0.42, sightRange: 3.75, x: 1.6, z: -8.2,
    },
  ]

  // 11. Active Pacemaker Guide NPC (旱地忽律 · 朱贵 — walks ahead from gate to gate!)
  runtime.encounterSpecs = [
    {
      id: 'tut_enc_zhugui',
      npcName: '旱地忽律 · 朱贵',
      npcStyle: 'scout',
      isTutorialGuide: true,
      x: 4.4, z: 26.5, yOffset: 0,
      title: '梁山雪径 · 演武教头',
      intro: '「少侠跟着我走完这六步演武，北地大荒便如履平地！若工具用光了，随时找我补给。」',
      resolved: false,
      choices: [
        {
          label: '补领【蒙汗药酒】与【轰天雷】练手',
          costText: '免费 · 演武补给',
          keepOpen: true,
          run(ctx) {
            ctx.giveItem('sleepWine')
            ctx.giveItem('fireBomb')
            ctx.audio.playChime(659.25)
            return '朱贵笑递包裹：「装进随身腰带，蒙汗药酒迷倒巡哨，轰天雷可直接炸开官亭小库！」'
          },
        },
        {
          label: '直接告知废驿官亭【库门密押】',
          costText: '免费 · 揭晓暗码',
          keepOpen: true,
          run(ctx) {
            const rev = ctx.revealOneVaultCode ? ctx.revealOneVaultCode() : null
            ctx.audio.playChime(659.25)
            return rev ? `朱贵低声道：「记牢了，${rev}！走近金库旋轮即开。」` : '朱贵笑道：「少侠已拿到官亭密押了！」'
          },
        },
        { label: '谢过朱兄，继续演武', costText: '无消耗', keepOpen: true, run() { return '朱贵抱拳：「前头见！」' } },
      ],
    },
  ]

  runtime.tutorialGates = tutorialGates
  runtime.tutorialSigns = tutorialSigns
  runtime.tutorialStage = 0
  runtime.openTutorialGate = (id) => {
    const g = tutorialGates[id]
    if (!g || g.opened) return false
    g.opened = true
    if (g.lockMat.uniforms?.uColor) g.lockMat.uniforms.uColor.value.set('#5ef5be')
    g.colliderRef.minX = 9999
    g.colliderRef.maxX = 9999
    g.colliderRef.minZ = 9999
    g.colliderRef.maxZ = 9999
    return true
  }
  runtime.setTutorialStageVisuals = (stage) => {
    runtime.tutorialStage = stage
    for (const s of tutorialSigns) {
      s.mesh.visible = stage >= s.stageMin && stage <= s.stageMax
    }
  }
  runtime.setTutorialExtractBeacon = (active) => {
    extractBeaconActive = Boolean(active)
  }
  runtime.refreshTutorialDecals = (keyLabels) => {
    for (const d of tutorialDecals) {
      const spec = d.buildSpecFn(keyLabels)
      d.title = spec.title
      d.sub = spec.sub
    }
  }
  runtime.setTutorialStageVisuals(0)

  return runtime
}

/**
 * Unified Map World Factory!
 * - 'tutorial'    -> builds compact 92x92 Snow Trail Tutorial Stage
 * - 'cangzhou'    -> preserves 100% original Cangzhou extraction world (zero regression!)
 * - 'daming'      -> builds 176x176 Red-Lantern Song Night Market City
 * - 'huangnigang' -> builds 180x180 Pine Canyon + Live Moving Imperial Convoy!
 */
export function buildMapWorld(mapId, scene, globalUniforms, textures, seed = 2026) {
  const mapDef = getMapById(mapId)
  if (mapDef.id === 'tutorial') {
    return buildTutorialWorld(scene, globalUniforms, textures, seed)
  }
  if (mapDef.id === 'daming') {
    return buildDamingWorld(scene, globalUniforms, textures, seed)
  }
  if (mapDef.id === 'huangnigang') {
    return buildHuangnigangWorld(scene, globalUniforms, textures, seed)
  }
  const w = buildExtractionWorld(scene, globalUniforms, textures, seed)
  w.mapDef = mapDef
  return w
}
