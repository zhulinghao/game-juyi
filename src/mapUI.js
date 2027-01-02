import * as THREE from 'three'
import { STAGE_MAPS } from './maps.js'
import { CAMP_WORLD, getCampTerrainHeight } from './campWorld.js'

function drawInkText(ctx, text, x, y, fill, font, align = 'center', halo = 'rgba(232, 222, 198, 0.92)', strokeW = 3.2) {
  ctx.font = font
  ctx.textAlign = align
  ctx.textBaseline = 'middle'
  ctx.lineJoin = 'round'
  ctx.lineWidth = strokeW
  ctx.strokeStyle = halo
  ctx.strokeText(text, x, y)
  ctx.fillStyle = fill
  ctx.fillText(text, x, y)
}

/**
 * 相机视角同步旋转的宋制青铜罗盘宣纸小地图（W 永远朝正上方！）
 * 含等高线山势、松林、屋舍门洞朝向、炭火暖晕、敌兵视野扇区与清晰图例标识。
 */
export class MapAndLabelUI {
  constructor() {
    this.miniCanvas = document.getElementById('minimap-canvas')
    this.fullCanvas = document.getElementById('fullmap-canvas')
    this.fullModal = document.getElementById('fullmap-modal')
    this.worldLabelsEl = document.getElementById('world-labels')
    this.floatLayerEl = document.getElementById('float-texts')

    this.fullOpen = false
    this.mapRevealed = false
    this.waypoint = null
    this.trackedVaultIds = new Set()
    this.knownVaultIds = new Set()
    this.floatItems = []
    this.interactKeyLabel = 'E'

    this.mapDef = STAGE_MAPS.cangzhou
    this.fogN = 42
    this.fog = new Uint8Array(this.fogN * this.fogN)
    this.discoveredPois = new Set([this.mapDef.startPoiId])

    this._setupCanvas(this.miniCanvas, 106, 106)
    this._setupCanvas(this.fullCanvas, 780, 620)
    this._buildTopographicBase()

    this._fogCanvas = document.createElement('canvas')
    this._fogCanvas.width = this.fogN
    this._fogCanvas.height = this.fogN
    this._fogCtx = this._fogCanvas.getContext('2d')
    this._fogDirty = true

    this.fullCanvas.addEventListener('click', (e) => {
      const rect = this.fullCanvas.getBoundingClientRect()
      const nx = (e.clientX - rect.left) / rect.width
      const ny = (e.clientY - rect.top) / rect.height
      const pad = 0.08
      const ux = Math.max(0, Math.min(1, (nx - pad) / (1 - pad * 2)))
      const uz = Math.max(0, Math.min(1, (ny - pad) / (1 - pad * 2)))
      this.waypoint = {
        x: (ux - 0.5) * this.mapDef.size * 0.94,
        z: (uz - 0.5) * this.mapDef.size * 0.94,
      }
    })
  }

  setActiveMap(mapDef) {
    this.mapDef = mapDef || STAGE_MAPS.cangzhou
    const ft = document.getElementById('fullmap-title')
    if (ft) ft.textContent = this.mapDef.mapTitle || '舆图'
    this._buildTopographicBase()
  }

  setInteractKeyLabel(lbl) {
    this.interactKeyLabel = lbl || 'E'
  }

  /**
   * Pre-renders a lush hand-inked Song topographic parchment base (elevation shading,
   * contour lines, paper grain, frozen lakes/canal with ice hatches, and double-edged roads!)
   * so the rotating minimap runs silky smooth at 60fps across all 3 staged maps.
   */
  _buildTopographicBase() {
    const m = this.mapDef
    const S = 420
    const c = document.createElement('canvas')
    c.width = S; c.height = S
    const ctx = c.getContext('2d')
    const img = ctx.createImageData(S, S)
    const data = img.data
    const half = m.size * 0.5
    const getH = m.getTerrainHeight

    for (let py = 0; py < S; py++) {
      const wz = (py / S - 0.5) * m.size
      for (let px = 0; px < S; px++) {
        const wx = (px / S - 0.5) * m.size
        const h = getH(wx, wz)
        const hE = getH(wx + 1.4, wz)
        const hS = getH(wx, wz + 1.4)
        const shade = Math.max(-1, Math.min(1, ((h - hE) + (h - hS)) * 1.15))

        // Hand-made Xuan-paper grain + subtle topographic slope relief
        const grain = ((Math.sin(px * 12.9898 + py * 78.233) * 43758.5453) % 1 + 1) % 1
        let r = (m.isUrban ? 200 : 212) + shade * 18 + (grain - 0.5) * 14
        let g = (m.isUrban ? 186 : 197) + shade * 16 + (grain - 0.5) * 12
        let b = (m.isUrban ? 156 : 160) + shade * 14 + (grain - 0.5) * 10

        // Higher snow/pine ridges turn paler frosty parchment
        if (h > 0.75) {
          const t = Math.min(1, (h - 0.75) / 2.2)
          r = r * (1 - t * 0.35) + 226 * (t * 0.35)
          g = g * (1 - t * 0.35) + 224 * (t * 0.35)
          b = b * (1 - t * 0.35) + 216 * (t * 0.35)
        }

        // Crisp topographic ink contour rings every 0.65m elevation!
        const contourDist = Math.abs(((h + 10) % 0.65) - 0.325)
        if (!m.isUrban && h > 0.18 && contourDist < 0.022) {
          r -= 24; g -= 22; b -= 18
        }

        // Outer mountain / rampart border wash
        const edge = Math.max(Math.abs(wx) / half, Math.abs(wz) / half)
        if (edge > 0.88) {
          const ef = Math.min(1, (edge - 0.88) / 0.12)
          r -= ef * 52; g -= ef * 48; b -= ef * 42
        }

        const idx = (py * S + px) * 4
        data[idx] = Math.max(0, Math.min(255, r))
        data[idx + 1] = Math.max(0, Math.min(255, g))
        data[idx + 2] = Math.max(0, Math.min(255, b))
        data[idx + 3] = 255
      }
    }
    ctx.putImageData(img, 0, 0)

    const toBase = (wx, wz) => [(wx / m.size + 0.5) * S, (wz / m.size + 0.5) * S]
    const sc = S / m.size

    // Urban Song City Rampart border lines for Map 2 (Daming Night Market)
    if (m.isUrban) {
      const [x0, y0] = toBase(-83, -67)
      const [x1, y1] = toBase(83, 83)
      ctx.strokeStyle = 'rgba(54, 42, 32, 0.78)'
      ctx.lineWidth = 4.2
      ctx.strokeRect(x0, y0, x1 - x0, y1 - y0)
    }

    // North Canal strip for Map 2 (Daming)
    if (m.canalRect) {
      const cr = m.canalRect
      const [cx0, cy0] = toBase(cr.minX, cr.minZ)
      const [cx1, cy1] = toBase(cr.maxX, cr.maxZ)
      ctx.fillStyle = '#6f8fa0'
      ctx.fillRect(cx0, cy0, cx1 - cx0, cy1 - cy0)
      ctx.strokeStyle = '#3c5564'; ctx.lineWidth = 2.0
      ctx.beginPath(); ctx.moveTo(cx0, cy1); ctx.lineTo(cx1, cy1); ctx.stroke()
    }

    // Frozen Lakes with dark ink shorelines & subtle ice-hatch strokes
    const drawLake = (cx, cz, rad, islandR = 0) => {
      const [lx, ly] = toBase(cx, cz)
      ctx.save()
      ctx.beginPath(); ctx.arc(lx, ly, rad * sc, 0, Math.PI * 2)
      ctx.fillStyle = '#7393a3'; ctx.fill()
      ctx.clip()
      ctx.strokeStyle = 'rgba(232, 242, 248, 0.28)'; ctx.lineWidth = 1.2
      for (let k = -rad * sc; k < rad * sc; k += 6) {
        ctx.beginPath(); ctx.moveTo(lx - rad * sc, ly + k); ctx.lineTo(lx + rad * sc, ly + k - 10); ctx.stroke()
      }
      ctx.restore()
      ctx.strokeStyle = '#3c5564'; ctx.lineWidth = 2.0
      ctx.beginPath(); ctx.arc(lx, ly, rad * sc, 0, Math.PI * 2); ctx.stroke()
      if (islandR > 0) {
        ctx.fillStyle = '#c9b890'; ctx.strokeStyle = '#5c4b36'; ctx.lineWidth = 1.4
        ctx.beginPath(); ctx.arc(lx, ly, islandR * sc, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
      }
    }
    for (const lk of m.lakes || []) drawLake(lk.x, lk.z, lk.r, lk.islandR || 0)

    // Double-stroked Antique Winding Imperial Post Roads / Urban Avenues
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'
    const roadCase = m.isUrban ? 'rgba(54, 42, 34, 0.72)' : 'rgba(66, 48, 30, 0.72)'
    const roadFill = m.isUrban ? '#cbbca0' : '#bfa378'
    for (const [col, lw] of [[roadCase, m.isUrban ? 8.2 : 6.0], [roadFill, m.isUrban ? 5.2 : 3.4]]) {
      ctx.strokeStyle = col; ctx.lineWidth = lw
      for (const poly of m.roadPolylines || []) {
        ctx.beginPath()
        for (let i = 0; i < poly.length; i++) {
          const [rx, ry] = toBase(poly[i][0], poly[i][1])
          if (i === 0) ctx.moveTo(rx, ry)
          else ctx.lineTo(rx, ry)
        }
        ctx.stroke()
      }
    }

    // Highlighted Imperial Convoy Ambush Route (Map 3 dashed cinnabar-gold line!)
    if (m.convoyRoute && m.convoyRoute.length >= 2) {
      ctx.save()
      ctx.strokeStyle = 'rgba(176, 42, 32, 0.68)'
      ctx.lineWidth = 2.6
      ctx.setLineDash([7, 5])
      ctx.beginPath()
      m.convoyRoute.forEach(([x, z], idx) => {
        const [rx, ry] = toBase(x, z)
        if (idx === 0) ctx.moveTo(rx, ry)
        else ctx.lineTo(rx, ry)
      })
      ctx.stroke()
      ctx.restore()
    }

    this._terrainCanvas = c
  }

  _setupCanvas(canvas, cssW, cssH) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = Math.round(cssW * dpr)
    canvas.height = Math.round(cssH * dpr)
    canvas.style.width = `${cssW}px`
    canvas.style.height = `${cssH}px`
    const ctx = canvas.getContext('2d')
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    canvas._cssW = cssW
    canvas._cssH = cssH
  }

  resetFog() {
    const m = this.mapDef
    this.fog.fill(0)
    this.mapRevealed = false
    this.waypoint = null
    this.discoveredPois = new Set([m.startPoiId])
    this._fogDirty = true
    this.explore(m.playerSpawn.x, m.playerSpawn.z, 22)
    const startPoi = m.pois.find((p) => p.id === m.startPoiId)
    if (startPoi) this.explore(startPoi.x, startPoi.z, 20)
  }

  revealAll() {
    this.mapRevealed = true
    this.fog.fill(1)
    this._fogDirty = true
    for (const p of this.mapDef.pois) this.discoveredPois.add(p.id)
  }

  explore(wx, wz, radius = 21) {
    const m = this.mapDef
    const N = this.fogN
    const half = m.size * 0.5
    const cellSize = m.size / N
    const rCells = Math.ceil(radius / cellSize)
    const cx = Math.floor((wx + half) / cellSize)
    const cz = Math.floor((wz + half) / cellSize)
    for (let dz = -rCells; dz <= rCells; dz++) {
      const gz = cz + dz
      if (gz < 0 || gz >= N) continue
      for (let dx = -rCells; dx <= rCells; dx++) {
        const gx = cx + dx
        if (gx < 0 || gx >= N) continue
        if (dx * dx + dz * dz <= rCells * rCells) {
          if (this.fog[gz * N + gx] === 0) {
            this.fog[gz * N + gx] = 1
            this._fogDirty = true
          }
        }
      }
    }
    for (const poi of m.pois) {
      if (Math.hypot(wx - poi.x, wz - poi.z) < poi.radius + 14) {
        this.discoveredPois.add(poi.id)
      }
    }
  }

  isExplored(wx, wz) {
    if (this.mapRevealed) return true
    const m = this.mapDef
    const N = this.fogN
    const half = m.size * 0.5
    const gx = Math.max(0, Math.min(N - 1, Math.floor(((wx + half) / m.size) * N)))
    const gz = Math.max(0, Math.min(N - 1, Math.floor(((wz + half) / m.size) * N)))
    return this.fog[gz * N + gx] === 1
  }

  _syncFogTexture() {
    if (!this._fogDirty) return
    this._fogDirty = false
    const N = this.fogN
    const img = this._fogCtx.createImageData(N, N)
    const data = img.data
    for (let i = 0; i < N * N; i++) {
      const idx = i * 4
      if (this.fog[i] === 0) {
        data[idx] = 30; data[idx + 1] = 27; data[idx + 2] = 24; data[idx + 3] = 148
      } else {
        data[idx + 3] = 0
      }
    }
    this._fogCtx.putImageData(img, 0, 0)
  }

  toggleFullMap(force = null) {
    this.fullOpen = force === null ? !this.fullOpen : force
    this.fullModal.classList.toggle('open', this.fullOpen)
    if (this.fullOpen) {
      const vv = window.visualViewport
      const vw = Math.round(vv ? Math.min(window.innerWidth, vv.width) : window.innerWidth)
      const vh = Math.round(vv ? Math.min(window.innerHeight, vv.height) : window.innerHeight)
      const cw = Math.max(240, Math.min(780, vw - 36))
      const ch = Math.max(170, Math.min(620, vh - 118))
      if (this.fullCanvas._cssW !== cw || this.fullCanvas._cssH !== ch) {
        this._setupCanvas(this.fullCanvas, cw, ch)
      }
    }
    return this.fullOpen
  }

  spawnFloatingText(worldPos, text, color = '#f2e4c4') {
    const el = document.createElement('div')
    el.className = 'float-pop'
    el.textContent = text
    el.style.color = color
    this.floatLayerEl.appendChild(el)
    this.floatItems.push({
      el,
      pos: worldPos.clone().add(new THREE.Vector3(0, 2.35, 0)),
      life: 0,
      maxLife: 1.05,
    })
  }

  /**
   * Draws rich architectural footprints (with clear doorway notches!), pines, rocks,
   * and warm hearth fire halos in world-aligned canvas coordinates.
   */
  _drawWorldFeaturesInSpace(ctx, world, toX, toY, scale, hero, isMini) {
    // 1. Snow Pines & Oaks (only inside explored terrain!)
    if (world.treeSpots) {
      for (const tr of world.treeSpots) {
        if (isMini && Math.hypot(tr.x - hero.pos.x, tr.z - hero.pos.z) > 46) continue
        if (!this.isExplored(tr.x, tr.z)) continue
        const tx = toX(tr.x), ty = toY(tr.z)
        const rad = isMini ? 2.8 : 2.3
        ctx.fillStyle = tr.variant === 'pine' ? 'rgba(54, 78, 62, 0.74)' : 'rgba(78, 66, 56, 0.56)'
        ctx.beginPath(); ctx.arc(tx, ty, rad, 0, Math.PI * 2); ctx.fill()
        // Tiny frost highlight dot
        ctx.fillStyle = 'rgba(235, 240, 246, 0.55)'
        ctx.fillRect(tx - 0.8, ty - 1.2, 1.4, 1.4)
      }
    }

    // 2. Boulders
    if (world.rockSpots) {
      ctx.fillStyle = 'rgba(92, 96, 104, 0.65)'
      for (const rk of world.rockSpots) {
        if (isMini && Math.hypot(rk.x - hero.pos.x, rk.z - hero.pos.z) > 46) continue
        if (!this.isExplored(rk.x, rk.z)) continue
        ctx.beginPath(); ctx.arc(toX(rk.x), toY(rk.z), Math.max(1.6, rk.r * scale * 0.7), 0, Math.PI * 2); ctx.fill()
      }
    }

    // 3. Detailed Enterable Buildings + Highlighted Doorway Notch (Front/Back entry clear at a glance!)
    for (const b of world.buildings) {
      if (!this.isExplored(b.cx, b.cz)) continue
      const x0 = toX(b.minX + 0.5), y0 = toY(b.minZ + 0.5)
      const bw = Math.max(6, (b.maxX - b.minX - 1.0) * scale)
      const bh = Math.max(5, (b.maxZ - b.minZ - 1.0) * scale)
      // Drop shadow
      ctx.fillStyle = 'rgba(20, 14, 10, 0.38)'
      ctx.fillRect(x0 + 1.5, y0 + 1.5, bw, bh)
      // Roof fill (crimson tile for Mountain Temple, slate timber for cottages)
      ctx.fillStyle = b.isTemple ? '#7c2e28' : '#584434'
      ctx.strokeStyle = '#1e1510'; ctx.lineWidth = 1.4
      ctx.fillRect(x0, y0, bw, bh)
      ctx.strokeRect(x0, y0, bw, bh)
      // Roof ridge line
      ctx.strokeStyle = 'rgba(232, 220, 194, 0.45)'; ctx.lineWidth = 1
      ctx.beginPath(); ctx.moveTo(x0 + 2, y0 + bh * 0.5); ctx.lineTo(x0 + bw - 2, y0 + bh * 0.5); ctx.stroke()
      // Front Door (Warm Gold) + Stealth Back Door (Jade-Blue!) so heist routes are readable at a glance!
      const drawNotch = (side, col) => {
        if (!side) return
        ctx.fillStyle = col
        if (side === 'south') ctx.fillRect(x0 + bw * 0.5 - 2.5, y0 + bh - 1.8, 5, 2.8)
        else if (side === 'north') ctx.fillRect(x0 + bw * 0.5 - 2.5, y0 - 1, 5, 2.8)
        else if (side === 'west') ctx.fillRect(x0 - 1, y0 + bh * 0.5 - 2.5, 2.8, 5)
        else if (side === 'east') ctx.fillRect(x0 + bw - 1.8, y0 + bh * 0.5 - 2.5, 2.8, 5)
      }
      drawNotch(b.doorSide, '#f2cf78')
      drawNotch(b.backDoorSide, '#7be0c8')
    }

    // 4. Warm Lit Hearth / Brazier Fire Halos (Survival Refuge Markers!)
    if (world.hearths) {
      for (const h of world.hearths) {
        if (!h.lit || !this.isExplored(h.x, h.z)) continue
        if (isMini && Math.hypot(h.x - hero.pos.x, h.z - hero.pos.z) > 46) continue
        const hx = toX(h.x), hy = toY(h.z)
        const g = ctx.createRadialGradient(hx, hy, 0.5, hx, hy, isMini ? 8 : 7)
        g.addColorStop(0, 'rgba(255, 146, 48, 0.9)')
        g.addColorStop(0.5, 'rgba(235, 96, 28, 0.35)')
        g.addColorStop(1, 'rgba(235, 96, 28, 0)')
        ctx.fillStyle = g
        ctx.beginPath(); ctx.arc(hx, hy, isMini ? 8 : 7, 0, Math.PI * 2); ctx.fill()
        ctx.fillStyle = '#ffe58c'
        ctx.beginPath(); ctx.arc(hx, hy, 1.8, 0, Math.PI * 2); ctx.fill()
      }
    }
  }

  /**
   * CAMERA-ALIGNED ROTATING BRASS COMPASS MINIMAP!
   * Pressing W always moves straight UP on the minimap, matching the 3D screen camera 1:1.
   */
  renderMinimap(hero, enemies, world, camYaw = Math.PI * 0.22, allies = [], hasShiqian = false) {
    const ctx = this.miniCanvas.getContext('2d')
    const W = this.miniCanvas._cssW
    const H = this.miniCanvas._cssH
    const cx = W * 0.5, cy = H * 0.5
    const R = W * 0.5
    const range = 40
    const scale = W / (range * 2)

    const cosY = Math.cos(camYaw)
    const sinY = Math.sin(camYaw)
    // Exact screen-aligned projection: W = straight UP (-Y), D = straight RIGHT (+X)!
    const worldToMini = (wx, wz) => {
      const dx = wx - hero.pos.x
      const dz = wz - hero.pos.z
      return [
        cx + (dx * cosY - dz * sinY) * scale,
        cy + (dx * sinY + dz * cosY) * scale,
      ]
    }

    ctx.clearRect(0, 0, W, H)

    // Clip cleanly to circular 12-Shichen compass lens
    ctx.save()
    ctx.beginPath(); ctx.arc(cx, cy, R - 0.5, 0, Math.PI * 2); ctx.clip()

    // === ROTATED WORLD-SPACE LAYER (Terrain, Trees, Buildings, Fire Halos, Fog, Vision Cones) ===
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(camYaw)
    ctx.translate(-hero.pos.x * scale, -hero.pos.z * scale)

    // 1. Pre-rendered Topographic Song Parchment Map (Contours, Snow Ridges, Lakes, Winding Roads)
    const mapPx = this.mapDef.size * scale
    ctx.drawImage(this._terrainCanvas, -mapPx * 0.5, -mapPx * 0.5, mapPx, mapPx)

    // 2. Trees, Boulders, Enterable Building Footprints + Doorways, and Warm Fire Halos
    this._drawWorldFeaturesInSpace(ctx, world, (x) => x * scale, (z) => z * scale, scale, hero, true)

    // 3. Seamless Ink-Wash Fog of War
    if (!this.mapRevealed) {
      this._syncFogTexture()
      ctx.imageSmoothingEnabled = true
      ctx.drawImage(this._fogCanvas, -mapPx * 0.5, -mapPx * 0.5, mapPx, mapPx)
    }

    // 4. Loot Chests, Locked Heist Vaults, and Code Ledgers!
    for (const c of world.lootContainers) {
      if (c.items.length === 0) continue
      const d = Math.hypot(c.x - hero.pos.x, c.z - hero.pos.z)
      if (!this.mapRevealed && d > (c.locked ? 30 : 22)) continue
      const lx = c.x * scale, ly = c.z * scale
      const isGold = c.kind === 'goldChest' || c.kind === 'vaultBox'
      ctx.fillStyle = c.locked ? '#f2c242' : isGold ? '#d99a28' : '#7c5d3a'
      ctx.strokeStyle = '#18110c'; ctx.lineWidth = 1.3
      ctx.fillRect(lx - (c.locked ? 3.8 : 3), ly - (c.locked ? 3.2 : 2.4), c.locked ? 7.6 : 6, c.locked ? 6.4 : 4.8)
      ctx.strokeRect(lx - (c.locked ? 3.8 : 3), ly - (c.locked ? 3.2 : 2.4), c.locked ? 7.6 : 6, c.locked ? 6.4 : 4.8)
      if (isGold) { ctx.fillStyle = c.locked ? '#9c241b' : '#fff3b8'; ctx.fillRect(lx - 1.2, ly - 1.0, 2.4, 2.0) }
    }

    // Hidden Back-Door Code Notes (vivid pulsing cyan-gold '密' badge when nearby OR tracked from inspecting its vault!)
    if (world.codeNotes) {
      const detectR = hasShiqian ? 36 : 22
      for (const n of world.codeNotes) {
        if (n.collected) continue
        const isTracked = this.trackedVaultIds.has(n.vaultId)
        if (!this.mapRevealed && !isTracked && Math.hypot(n.x - hero.pos.x, n.z - hero.pos.z) > detectR) continue
        const nx = n.x * scale, ny = n.z * scale
        ctx.fillStyle = isTracked ? 'rgba(104, 245, 218, 0.35)' : 'rgba(104, 245, 218, 0.18)'
        ctx.beginPath(); ctx.arc(nx, ny, isTracked ? 8.5 : 6.2, 0, Math.PI * 2); ctx.fill()
        ctx.fillStyle = '#183630'; ctx.strokeStyle = '#7ef5dc'; ctx.lineWidth = 1.6
        ctx.fillRect(nx - 5, ny - 5.5, 10, 11); ctx.strokeRect(nx - 5, ny - 5.5, 10, 11)
        ctx.fillStyle = '#e8fff8'; ctx.font = 'bold 8px "Microsoft YaHei", sans-serif'
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
        ctx.fillText('密', nx, ny + 0.5)
      }
    }

    // Deployed Mercenary Allies (Crisp Jade-Green Diamonds!)
    for (const al of allies) {
      if (al.downed) continue
      const ax = al.pos.x * scale, ay = al.pos.z * scale
      ctx.fillStyle = '#5ed67c'; ctx.strokeStyle = '#121c14'; ctx.lineWidth = 1.4
      ctx.beginPath()
      ctx.moveTo(ax, ay - 4); ctx.lineTo(ax + 3.6, ay); ctx.lineTo(ax, ay + 4); ctx.lineTo(ax - 3.6, ay); ctx.closePath()
      ctx.fill(); ctx.stroke()
    }

    // 5. Enemies WITH Tactical Vision Cones (crucial for GTA/Stealth Back-Door planning!)
    for (const e of enemies) {
      if (e.dead) continue
      const d = Math.hypot(e.pos.x - hero.pos.x, e.pos.z - hero.pos.z)
      if (d > 28 && e.alertState !== 'combat') continue
      const ex = e.pos.x * scale, ey = e.pos.z * scale

      // Patrol/Alert Triangular Vision Cone (1:1 synced with 3D ground triangle!)
      if (e.sleepTimer <= 0) {
        const coneLen = (e.currentSightRange || (e.alertState === 'combat' ? 10.5 : 11.0)) * scale
        const ang = Math.atan2(Math.cos(e.facing), Math.sin(e.facing)) // angle of (sin(f), cos(f)) in X,Z plane!
        ctx.save()
        ctx.beginPath()
        ctx.moveTo(ex, ey)
        ctx.arc(ex, ey, coneLen, ang - 0.558, ang + 0.558)
        ctx.closePath()
        ctx.fillStyle = e.alertState === 'combat'
          ? 'rgba(204, 42, 34, 0.34)'
          : e.neutralShopGuard && !e.shopHostile
            ? 'rgba(72, 136, 194, 0.24)'
            : (e.alertState === 'suspicious' || e.awareness > 0.08)
              ? 'rgba(232, 168, 42, 0.34)'
              : 'rgba(220, 198, 128, 0.24)'
        ctx.fill()
        ctx.strokeStyle = e.alertState === 'combat'
          ? 'rgba(220, 56, 44, 0.55)'
          : e.neutralShopGuard && !e.shopHostile
            ? 'rgba(84, 152, 212, 0.42)'
            : 'rgba(232, 198, 114, 0.42)'
        ctx.lineWidth = 0.8
        ctx.stroke()
        ctx.restore()
      }

      // Crisp Faction Badge (Peaceful Store Security = steel-blue shield dot, Bandit = ochre diamond, Soldier = crimson, Boss = gold-rimmed)
      ctx.strokeStyle = '#140e0a'; ctx.lineWidth = 1.4
      if (e.neutralShopGuard && !e.shopHostile) {
        ctx.fillStyle = '#4884ba'
        ctx.beginPath(); ctx.arc(ex, ey, 3.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
        ctx.fillStyle = '#f2d06b'
        ctx.beginPath(); ctx.arc(ex, ey, 1.3, 0, Math.PI * 2); ctx.fill()
      } else if (e.tier === 'boss') {
        ctx.fillStyle = '#d92820'
        ctx.beginPath(); ctx.arc(ex, ey, 4.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
        ctx.fillStyle = '#f8d268'
        ctx.beginPath(); ctx.arc(ex, ey, 2.0, 0, Math.PI * 2); ctx.fill()
      } else if (e.faction === 'bandit') {
        ctx.fillStyle = '#d48a2c'
        ctx.beginPath()
        ctx.moveTo(ex, ey - 3.6); ctx.lineTo(ex + 3.4, ey); ctx.lineTo(ex, ey + 3.6); ctx.lineTo(ex - 3.4, ey); ctx.closePath()
        ctx.fill(); ctx.stroke()
      } else {
        ctx.fillStyle = e.alertState === 'combat' ? '#e02820' : '#a8342c'
        ctx.beginPath(); ctx.arc(ex, ey, 3.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
      }
    }

    // 6. Hero Forward Facing Arrow & Subtle Stealth Ring (centered at hero, 100% aligned with screen!)
    ctx.save()
    ctx.translate(hero.pos.x * scale, hero.pos.z * scale)
    if (hero.stealth) {
      ctx.strokeStyle = 'rgba(116, 178, 118, 0.72)'; ctx.lineWidth = 1.4; ctx.setLineDash([3, 2])
      ctx.beginPath(); ctx.arc(0, 0, 9.5, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([])
    }
    ctx.rotate(Math.atan2(Math.sin(hero.facing), -Math.cos(hero.facing)))
    ctx.fillStyle = '#faf0d6'; ctx.strokeStyle = '#140e0a'; ctx.lineWidth = 2.0
    ctx.beginPath()
    ctx.moveTo(0, -7.8); ctx.lineTo(5.6, 5.8); ctx.lineTo(0, 2.8); ctx.lineTo(-5.6, 5.8); ctx.closePath()
    ctx.fill(); ctx.stroke()
    ctx.fillStyle = '#b82e24'
    ctx.beginPath(); ctx.arc(0, 0.2, 1.8, 0, Math.PI * 2); ctx.fill()
    ctx.restore()

    ctx.restore() // End rotated world-space transform!

    // === UPRIGHT SCREEN-SPACE LABELS & COMPASS RIM OVERLAYS (always readable upright!) ===

    // 7. Discovered POI Upright Calligraphy Labels
    for (const poi of this.mapDef.pois) {
      if (!this.discoveredPois.has(poi.id)) continue
      const [px, py] = worldToMini(poi.x, poi.z)
      if (Math.hypot(px - cx, py - cy) > R - 18) continue
      drawInkText(ctx, poi.short, px, py - 10, '#231810', 'bold 10.5px "Noto Serif SC", "Microsoft YaHei", serif', 'center', 'rgba(235, 224, 198, 0.94)', 3.2)
    }

    // 7b. Live Moving Imperial Convoy Marker (`纲`) pinned on rim or inside compass!
    if (world.convoy && world.convoy.state !== 'escaped') {
      const [gx, gy] = worldToMini(world.convoy.x, world.convoy.z)
      const dx = gx - cx, dy = gy - cy, dp = Math.hypot(dx, dy), maxR = R - 11
      const ix = dp <= maxR ? gx : cx + (dx / dp) * maxR
      const iy = dp <= maxR ? gy : cy + (dy / dp) * maxR
      ctx.fillStyle = '#e6b23c'; ctx.strokeStyle = '#3a140d'; ctx.lineWidth = 1.6
      ctx.beginPath()
      ctx.moveTo(ix, iy - 7); ctx.lineTo(ix + 7, iy); ctx.lineTo(ix, iy + 7); ctx.lineTo(ix - 7, iy); ctx.closePath()
      ctx.fill(); ctx.stroke()
      drawInkText(ctx, '纲', ix, iy + 0.5, '#2b1008', 'bold 8px "SimSun", serif', 'center', 'rgba(0,0,0,0)', 0)
    }

    // 8. Extraction Cinnabar Compass Seals (pinned cleanly to circular rim with exact direction!)
    for (const ex of this.mapDef.extractions) {
      const [px, py] = worldToMini(ex.x, ex.z)
      const dx = px - cx, dy = py - cy
      const distPx = Math.hypot(dx, dy)
      const maxR = R - 10
      const ix = distPx <= maxR ? px : cx + (dx / distPx) * maxR
      const iy = distPx <= maxR ? py : cy + (dy / distPx) * maxR
      ctx.fillStyle = '#a6261e'; ctx.strokeStyle = '#f6ecd4'; ctx.lineWidth = 1.4
      ctx.beginPath()
      ctx.moveTo(ix, iy - 6); ctx.lineTo(ix + 6, iy); ctx.lineTo(ix, iy + 6); ctx.lineTo(ix - 6, iy); ctx.closePath()
      ctx.fill(); ctx.stroke()
      drawInkText(ctx, '撤', ix, iy + 0.5, '#faf0da', 'bold 7.5px "SimSun", serif', 'center', 'rgba(0,0,0,0)', 0)
    }

    // 9. Custom Waypoint Ring
    if (this.waypoint) {
      const [wx, wy] = worldToMini(this.waypoint.x, this.waypoint.z)
      const dx = wx - cx, dy = wy - cy, dp = Math.hypot(dx, dy), maxR = R - 10
      const ix = dp <= maxR ? wx : cx + (dx / dp) * maxR
      const iy = dp <= maxR ? wy : cy + (dy / dp) * maxR
      ctx.strokeStyle = '#b82c20'; ctx.lineWidth = 2.0
      ctx.beginPath(); ctx.arc(ix, iy, 4.5, 0, Math.PI * 2); ctx.stroke()
    }

    // 10. Crisp Inner Shadow Rim & Rotating True-North Cinnabar Seal (`北`)
    const vig = ctx.createRadialGradient(cx, cy, R * 0.58, cx, cy, R)
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)')
    vig.addColorStop(1, 'rgba(20, 14, 9, 0.44)')
    ctx.fillStyle = vig
    ctx.fillRect(0, 0, W, H)

    const northX = cx + sinY * (R - 9.5)
    const northY = cy - cosY * (R - 9.5)
    ctx.fillStyle = '#24180f'; ctx.strokeStyle = '#d4ab55'; ctx.lineWidth = 1.3
    ctx.beginPath(); ctx.arc(northX, northY, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
    drawInkText(ctx, '北', northX, northY + 0.5, '#ff5946', 'bold 8.5px "Microsoft YaHei", sans-serif', 'center', 'rgba(0,0,0,0)', 0)

    ctx.restore() // End circular clip
  }

  /**
   * Camera-aligned Brass Compass Minimap for the 3D Walkable Liangshan Stronghold!
   */
  renderCampMinimap(hero, campWorld, camYaw, residents = [], campLevels = {}) {
    const ctx = this.miniCanvas.getContext('2d')
    const W = this.miniCanvas._cssW
    const H = this.miniCanvas._cssH
    const cx = W * 0.5, cy = H * 0.5
    const R = W * 0.5
    const range = 38
    const scale = W / (range * 2)
    const cosY = Math.cos(camYaw), sinY = Math.sin(camYaw)
    const worldToMini = (wx, wz) => {
      const dx = wx - hero.pos.x, dz = wz - hero.pos.z
      return [cx + (dx * cosY - dz * sinY) * scale, cy + (dx * sinY + dz * cosY) * scale]
    }

    ctx.clearRect(0, 0, W, H)
    ctx.save()
    ctx.beginPath(); ctx.arc(cx, cy, R - 0.5, 0, Math.PI * 2); ctx.clip()

    // Warm snowy parchment base
    ctx.fillStyle = '#d4c6a2'
    ctx.fillRect(0, 0, W, H)

    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(camYaw)
    ctx.translate(-hero.pos.x * scale, -hero.pos.z * scale)

    // Mountain pond
    ctx.fillStyle = '#8aa8ba'; ctx.strokeStyle = '#3c4d5a'; ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.arc(CAMP_WORLD.pondCenter.x * scale, CAMP_WORLD.pondCenter.z * scale, 9.5 * scale, 0, Math.PI * 2)
    ctx.fill(); ctx.stroke()

    // Radial stronghold stone paths
    ctx.strokeStyle = '#b49e74'; ctx.lineWidth = 4.5
    ctx.lineCap = 'round'
    for (const p of CAMP_WORLD.plots) {
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(p.x * scale, p.z * scale); ctx.stroke()
    }
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 32 * scale); ctx.stroke()

    // Central stone plaza + bonfire halo
    ctx.fillStyle = '#beb39c'; ctx.strokeStyle = '#6c5a44'; ctx.lineWidth = 1
    ctx.beginPath(); ctx.arc(0, 0, 10.5 * scale, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
    const fg = ctx.createRadialGradient(0, 0, 1, 0, 0, 9 * scale)
    fg.addColorStop(0, 'rgba(240, 128, 36, 0.72)'); fg.addColorStop(1, 'rgba(240, 128, 36, 0)')
    ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(0, 0, 9 * scale, 0, Math.PI * 2); ctx.fill()

    // Pine & bare winter ring trees
    for (const t of campWorld.treeSpots || []) {
      ctx.fillStyle = t.variant === 'pine' ? '#4a6650' : '#6c5c4c'
      ctx.beginPath(); ctx.arc(t.x * scale, t.z * scale, t.variant === 'pine' ? 2.2 : 1.7, 0, Math.PI * 2); ctx.fill()
    }

    // 5 Physical Building Plots (built = solid timber roof, unbuilt = dashed foundation)
    for (const p of CAMP_WORLD.plots) {
      const lv = campLevels[p.id] || 0
      const px = p.x * scale, pz = p.z * scale
      const bw = (lv > 0 ? 9 + lv * 1.4 : 7.5) * scale
      const bd = (lv > 0 ? 7 + lv * 1.1 : 6.0) * scale
      if (lv > 0) {
        ctx.fillStyle = lv >= 3 ? '#7c2b24' : '#634d39'
        ctx.strokeStyle = '#18110c'; ctx.lineWidth = 1.4
        ctx.fillRect(px - bw * 0.5, pz - bd * 0.5, bw, bd)
        ctx.strokeRect(px - bw * 0.5, pz - bd * 0.5, bw, bd)
      } else {
        ctx.strokeStyle = '#6e5c42'; ctx.lineWidth = 1.2; ctx.setLineDash([2.5, 2])
        ctx.strokeRect(px - bw * 0.5, pz - bd * 0.5, bw, bd)
        ctx.setLineDash([])
      }
    }

    // Strolling hired mercenaries (emerald diamonds!)
    for (const m of residents) {
      const ax = m.pos.x * scale, ay = m.pos.z * scale
      ctx.fillStyle = '#5ed67c'; ctx.strokeStyle = '#121c14'; ctx.lineWidth = 1.4
      ctx.beginPath()
      ctx.moveTo(ax, ay - 3.8); ctx.lineTo(ax + 3.4, ay); ctx.lineTo(ax, ay + 3.8); ctx.lineTo(ax - 3.4, ay); ctx.closePath()
      ctx.fill(); ctx.stroke()
    }

    // Hero Pointer
    ctx.save()
    ctx.translate(hero.pos.x * scale, hero.pos.z * scale)
    ctx.rotate(Math.atan2(Math.sin(hero.facing), -Math.cos(hero.facing)))
    ctx.fillStyle = '#faf0d6'; ctx.strokeStyle = '#140e0a'; ctx.lineWidth = 2.0
    ctx.beginPath()
    ctx.moveTo(0, -7.8); ctx.lineTo(5.6, 5.8); ctx.lineTo(0, 2.8); ctx.lineTo(-5.6, 5.8); ctx.closePath()
    ctx.fill(); ctx.stroke()
    ctx.fillStyle = '#b82e24'; ctx.beginPath(); ctx.arc(0, 0.2, 1.8, 0, Math.PI * 2); ctx.fill()
    ctx.restore()

    ctx.restore() // end rotated world layer

    // Upright Stronghold Plot Labels
    for (const p of CAMP_WORLD.plots) {
      const [lx, ly] = worldToMini(p.x, p.z)
      if (Math.hypot(lx - cx, ly - cy) > R - 16) continue
      const lv = campLevels[p.id] || 0
      const txt = lv > 0 ? `${p.short}${lv}` : p.short
      drawInkText(ctx, txt, lx, ly - 9, lv > 0 ? '#24170f' : '#665742', 'bold 9.5px "Microsoft YaHei", sans-serif', 'center', 'rgba(235,224,198,0.92)', 2.8)
    }

    // South Departure Gate Marker (`征`) pinned on compass rim!
    const [gx, gy] = worldToMini(CAMP_WORLD.departureGate.x, CAMP_WORLD.departureGate.z)
    const dgx = gx - cx, dgy = gy - cy, dp = Math.hypot(dgx, dgy), maxR = R - 13
    const ix = dp <= maxR ? gx : cx + (dgx / dp) * maxR
    const iy = dp <= maxR ? gy : cy + (dgy / dp) * maxR
    ctx.fillStyle = '#9e261e'; ctx.strokeStyle = '#f8ecd4'; ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(ix, iy - 7.5); ctx.lineTo(ix + 7.5, iy); ctx.lineTo(ix, iy + 7.5); ctx.lineTo(ix - 7.5, iy); ctx.closePath()
    ctx.fill(); ctx.stroke()
    drawInkText(ctx, '征', ix, iy + 0.5, '#faf0da', 'bold 9px "SimSun", serif', 'center', 'rgba(0,0,0,0)', 0)

    // Vignette & Rotating North Marker
    const vig = ctx.createRadialGradient(cx, cy, R * 0.62, cx, cy, R)
    vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(24,17,11,0.42)')
    ctx.fillStyle = vig; ctx.fillRect(0, 0, W, H)

    const northX = cx + sinY * (R - 12), northY = cy - cosY * (R - 12)
    ctx.fillStyle = '#241a13'; ctx.strokeStyle = '#c8a050'; ctx.lineWidth = 1.4
    ctx.beginPath(); ctx.arc(northX, northY, 8.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
    drawInkText(ctx, '北', northX, northY + 0.5, '#f05a46', 'bold 10px "Noto Serif SC", "SimSun", serif', 'center', 'rgba(0,0,0,0)', 0)

    ctx.restore()
  }

  renderFullMap(hero, enemies, world) {
    if (!this.fullOpen) return
    const m = this.mapDef
    const ctx = this.fullCanvas.getContext('2d')
    const W = this.fullCanvas._cssW
    const H = this.fullCanvas._cssH
    const padX = W * 0.08
    const padY = H * 0.08
    const mapW = W - padX * 2
    const mapH = H - padY * 2
    const scale = mapW / (m.size * 0.94)

    const toX = (wx) => padX + (wx / (m.size * 0.94) + 0.5) * mapW
    const toY = (wz) => padY + (wz / (m.size * 0.94) + 0.5) * mapH

    ctx.fillStyle = '#c9ba94'
    ctx.fillRect(0, 0, W, H)

    // Pre-rendered Topographic Parchment Base
    const bx0 = toX(-m.size * 0.5), by0 = toY(-m.size * 0.5)
    const bx1 = toX(m.size * 0.5), by1 = toY(m.size * 0.5)
    ctx.save()
    ctx.beginPath(); ctx.rect(18, 18, W - 36, H - 36); ctx.clip()
    ctx.drawImage(this._terrainCanvas, bx0, by0, bx1 - bx0, by1 - by0)

    // Trees, Boulders, Enterable Buildings + Doorways, and Warm Fire Halos
    this._drawWorldFeaturesInSpace(ctx, world, toX, toY, scale, hero, false)

    // Seamless Fog of War
    if (!this.mapRevealed) {
      this._syncFogTexture()
      ctx.imageSmoothingEnabled = true
      ctx.drawImage(this._fogCanvas, bx0, by0, bx1 - bx0, by1 - by0)
    }
    ctx.restore()

    // Antique double woodblock frame
    ctx.strokeStyle = '#3c2c1e'; ctx.lineWidth = 2.4
    ctx.strokeRect(12, 12, W - 24, H - 24)
    ctx.strokeStyle = 'rgba(60, 44, 30, 0.45)'; ctx.lineWidth = 1
    ctx.strokeRect(17, 17, W - 34, H - 34)

    // Unlooted Containers & Locked Heist Vaults
    for (const c of world.lootContainers) {
      if (c.items.length === 0) continue
      if (!this.mapRevealed && !this.isExplored(c.x, c.z)) continue
      const cx = toX(c.x), cy = toY(c.z)
      const isVault = c.kind === 'vaultBox'
      ctx.fillStyle = isVault ? '#f2c242' : c.kind === 'goldChest' ? '#d9901c' : '#695238'
      ctx.strokeStyle = isVault ? '#18110c' : '#f2e8d2'; ctx.lineWidth = 1.3
      const sz = isVault ? 9 : 7
      ctx.fillRect(cx - sz * 0.5, cy - sz * 0.5, sz, sz)
      ctx.strokeRect(cx - sz * 0.5, cy - sz * 0.5, sz, sz)
      if (isVault && c.locked) {
        ctx.fillStyle = '#9e241b'
        ctx.fillRect(cx - 1.8, cy - 1.8, 3.6, 3.6)
      }
    }

    // Back-Door Code Notes on Full Map (always visible once explored, revealed, OR tracked from inspecting its locked vault!)
    if (world.codeNotes) {
      for (const n of world.codeNotes) {
        if (n.collected) continue
        const isTracked = this.trackedVaultIds.has(n.vaultId)
        if (!this.mapRevealed && !isTracked && !this.isExplored(n.x, n.z)) continue
        const nx = toX(n.x), ny = toY(n.z)
        ctx.fillStyle = isTracked ? 'rgba(104, 245, 218, 0.34)' : 'rgba(104, 245, 218, 0.16)'
        ctx.beginPath(); ctx.arc(nx, ny, isTracked ? 12 : 9, 0, Math.PI * 2); ctx.fill()
        ctx.fillStyle = '#153832'; ctx.strokeStyle = '#84f5df'; ctx.lineWidth = 1.8
        ctx.fillRect(nx - 7, ny - 7, 14, 14)
        ctx.strokeRect(nx - 7, ny - 7, 14, 14)
        drawInkText(ctx, '密', nx, ny + 0.5, '#e6fff8', 'bold 10px "Microsoft YaHei", sans-serif', 'center', '#0c201c', 2.4)
        if (isTracked) {
          drawInkText(ctx, n.title, nx, ny - 15, '#7ef5dc', 'bold 11px "Microsoft YaHei", sans-serif', 'center', 'rgba(14, 18, 16, 0.92)', 3.2)
        }
      }
    }

    // Major POIs
    for (const poi of m.pois) {
      const px = toX(poi.x), py = toY(poi.z)
      const known = this.discoveredPois.has(poi.id)
      ctx.strokeStyle = known ? '#4a3525' : 'rgba(60, 48, 36, 0.45)'
      ctx.lineWidth = 1.5
      ctx.setLineDash([4, 3])
      ctx.beginPath(); ctx.arc(px, py, 16, 0, Math.PI * 2); ctx.stroke()
      ctx.setLineDash([])

      if (known) {
        drawInkText(ctx, poi.name, px, py - 26, '#231810', 'bold 14px "Noto Serif SC", "Microsoft YaHei", serif', 'center', 'rgba(235, 224, 198, 0.94)', 4.2)
        drawInkText(ctx, poi.tier, px, py - 10, '#78261d', 'bold 11px "Microsoft YaHei", sans-serif', 'center', 'rgba(235, 224, 198, 0.92)', 3.2)
      } else {
        drawInkText(ctx, `${poi.short}（未探）`, px, py - 20, 'rgba(236, 226, 202, 0.9)', 'bold 12px "Noto Serif SC", "Microsoft YaHei", serif', 'center', 'rgba(24, 20, 16, 0.85)', 3.5)
      }
    }

    // Live Moving Imperial Birthday Convoy on Full Map!
    if (world.convoy && world.convoy.state !== 'escaped') {
      const cx = toX(world.convoy.x), cy = toY(world.convoy.z)
      ctx.fillStyle = '#ebba42'; ctx.strokeStyle = '#3a140d'; ctx.lineWidth = 2.2
      ctx.beginPath()
      ctx.moveTo(cx, cy - 12); ctx.lineTo(cx + 12, cy); ctx.lineTo(cx, cy + 12); ctx.lineTo(cx - 12, cy); ctx.closePath()
      ctx.fill(); ctx.stroke()
      drawInkText(ctx, '纲', cx, cy + 0.5, '#2b1008', 'bold 12px "Noto Serif SC", "SimSun", serif', 'center', 'rgba(0,0,0,0)', 0)
      drawInkText(ctx, `生辰纲镖队（${world.convoy.statusLabel()}）`, cx, cy + 24, '#8f2414', 'bold 12px "Noto Serif SC", "Microsoft YaHei", serif', 'center', 'rgba(246, 236, 208, 0.95)', 3.8)
    }

    // Extraction Points — Cinnabar Diamond Seal
    for (const ex of m.extractions) {
      const px = toX(ex.x), py = toY(ex.z)
      ctx.fillStyle = '#9e281f'; ctx.strokeStyle = '#f2e6cc'; ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(px, py - 11); ctx.lineTo(px + 11, py); ctx.lineTo(px, py + 11); ctx.lineTo(px - 11, py); ctx.closePath()
      ctx.fill(); ctx.stroke()
      drawInkText(ctx, '撤', px, py + 0.5, '#f6eedc', 'bold 11px "Noto Serif SC", "SimSun", serif', 'center', 'rgba(0,0,0,0)', 0)
      const labelY = ex.z < -40 ? py + 22 : py - 22
      drawInkText(ctx, `撤离 · ${ex.short}`, px, labelY, '#8c1d16', 'bold 13px "Noto Serif SC", "Microsoft YaHei", serif', 'center', 'rgba(240, 230, 206, 0.95)', 4.0)
    }

    // Waypoint
    if (this.waypoint) {
      const wx = toX(this.waypoint.x), wy = toY(this.waypoint.z)
      ctx.strokeStyle = '#9e261e'; ctx.lineWidth = 2.4
      ctx.beginPath(); ctx.arc(wx, wy, 9, 0, Math.PI * 2); ctx.stroke()
      drawInkText(ctx, '朱砂标', wx, wy - 16, '#8f1f18', 'bold 12px "Noto Serif SC", "Microsoft YaHei", serif')
    }

    // Hero Pointer
    const hx = toX(hero.pos.x), hy = toY(hero.pos.z)
    ctx.save()
    ctx.translate(hx, hy)
    ctx.rotate(Math.atan2(Math.sin(hero.facing), -Math.cos(hero.facing)))
    ctx.fillStyle = '#1b1612'; ctx.strokeStyle = '#f6ecd4'; ctx.lineWidth = 2.2
    ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(7, 8); ctx.lineTo(0, 4); ctx.lineTo(-7, 8); ctx.closePath()
    ctx.fill(); ctx.stroke()
    ctx.restore()
    drawInkText(ctx, '归舟', hx, hy + 18, '#1a1410', 'bold 12px "Noto Serif SC", "Microsoft YaHei", serif')

    drawInkText(ctx, m.mapTitle || '沧州荒野舆图', 96, 36, '#3a2a1c', 'bold 15px "Noto Serif SC", "SimSun", serif')
    drawInkText(ctx, '北', W - 40, 38, '#8a221a', 'bold 16px "Noto Serif SC", "SimSun", serif')
  }

  renderWorldLabels(camera, hero, enemies, activeInteract, dt, shopkeepers = [], encounters = [], allies = []) {
    const vv = window.visualViewport
    const W = Math.round(vv ? Math.min(window.innerWidth, vv.width) : window.innerWidth)
    const H = Math.round(vv ? Math.min(window.innerHeight, vv.height) : window.innerHeight)
    const isMob = document.body.classList.contains('is-mobile-ui')
    const proj = new THREE.Vector3()
    const toScreen = (wx, wy, wz) => {
      proj.set(wx, wy, wz).project(camera)
      if (proj.z > 1) return null
      const sx = (proj.x * 0.5 + 0.5) * W
      const sy = (-proj.y * 0.5 + 0.5) * H
      if (sx < -60 || sx > W + 60 || sy < -40 || sy > H + 40) return null
      return { x: sx, y: sy }
    }

    const htmlParts = []
    // Diegetic Stage-Scoped World-Space Tutorial Floor Markers (Desktop only — mobile uses compact top strip + NPC bubble to avoid screen clutter & overlaps!)
    if (!isMob && this.tutorialWorldSigns && this.tutorialWorldSigns.length) {
      for (const s of this.tutorialWorldSigns) {
        if (!s.mesh?.visible) continue
        const p = toScreen(s.x, s.y, s.z)
        if (!p || p.x < 60 || p.x > W - 60 || p.y < 60 || p.y > H - 90) continue
        htmlParts.push(
          `<div class="wtut-sign" style="left:${p.x.toFixed(0)}px;top:${p.y.toFixed(0)}px;--tut-acc:${s.accent}"><div class="wtut-title">${s.title}</div><div class="wtut-sub">${s.sub}</div></div>`,
        )
      }
    }

    // Crisp World-Space Code Note Clue Tags (so hidden vault passwords are NEVER abstract or invisible!)
    if (this.activeCodeNotes && this.activeCodeNotes.length) {
      for (const n of this.activeCodeNotes) {
        if (n.collected) continue
        const dist = Math.hypot(n.x - hero.pos.x, n.z - hero.pos.z)
        const isTracked = this.trackedVaultIds.has(n.vaultId)
        if (!isTracked && dist > 16) continue
        if (isTracked && dist > 38) continue
        if (activeInteract?.type === 'codeNote' && activeInteract.target?.id === n.id) continue
        const p = toScreen(n.x, n.y + 1.25, n.z)
        if (!p) continue
        htmlParts.push(
          `<div class="wclue-pill${isTracked ? ' is-tracked' : ''}" style="left:${p.x.toFixed(0)}px;top:${p.y.toFixed(0)}px"><span class="wclue-seal">密</span><span>${n.title} · ${Math.round(dist)}m</span></div>`,
        )
      }
    }

    if (activeInteract && activeInteract.worldPos && !document.body.classList.contains('is-mobile-ui')) {
      const p = toScreen(activeInteract.worldPos.x, activeInteract.worldPos.y, activeInteract.worldPos.z)
      if (p) {
        htmlParts.push(
          `<div class="wprompt" style="left:${p.x.toFixed(0)}px;top:${p.y.toFixed(0)}px"><span class="wkey">${this.interactKeyLabel || 'E'}</span><span>${activeInteract.shortLabel}</span></div>`,
        )
      }
    }

    for (const e of enemies) {
      if (e.dead) continue
      const isLocked = Boolean(this.lockedEnemyId && e.id === this.lockedEnemyId)
      const damaged = e.hp < e.maxHp
      const alerting = e.alertState !== 'unaware' || e.awareness > 0.12
      const special = e.exposedTimer > 0 || e.sleepTimer > 0
      if (!damaged && !alerting && !special && !isLocked) continue
      const dist = Math.hypot(e.pos.x - hero.pos.x, e.pos.z - hero.pos.z)
      if (dist > 22) continue
      const p = toScreen(e.pos.x, e.pos.y + 2.75, e.pos.z)
      if (!p) continue
      const lockMark = isLocked ? '<span class="lock-reticle">◈</span>' : ''
      const badge = e.exposedTimer > 0
        ? '<span class="alert-q" style="font-size:13px;color:#ffea75">破绽!</span>'
        : e.sleepTimer > 0
          ? '<span class="alert-q" style="font-size:12px;color:#c996e8">昏睡</span>'
          : e.state === 'windup' && e.heavyStrike
            ? '<span class="alert-ex" style="font-size:12px;color:#ff3c2e;text-shadow:0 0 8px #ff1810">霸体强攻!</span>'
            : e.state === 'windup'
              ? '<span class="alert-ex" style="font-size:13px;color:#ffd45c">!</span>'
              : e.alertState === 'combat'
                ? '<span class="alert-ex">!</span>'
                : (e.alertState === 'suspicious' || e.awareness > 0.12)
                  ? '<span class="alert-q">?</span>'
                  : ''
      const pct = Math.max(0, Math.min(100, (e.hp / e.maxHp) * 100))
      const poisePct = e.maxPoise ? Math.max(0, Math.min(100, (e.poise / e.maxPoise) * 100)) : 100
      const awarePct = Math.max(0, Math.min(100, (e.awareness || 0) * 100))
      const awareBar = e.alertState !== 'combat' && e.awareness > 0.12 && e.sleepTimer <= 0
        ? `<div class="slim-hp" style="height:3px;width:30px;margin-top:1px;background:rgba(20,16,12,0.82)"><div style="width:${awarePct.toFixed(0)}%;background:${awarePct > 72 ? '#e84836' : '#f2ba48'}"></div></div>`
        : ''
      const hpBar = damaged || e.alertState === 'combat' || special ? `<div class="slim-hp"><div style="width:${pct.toFixed(0)}%"></div></div>` : ''
      const poiseBar = (e.tier === 'boss' || e.tier === 'elite') && (damaged || e.alertState === 'combat')
        ? `<div class="slim-hp" style="height:3px;margin-top:2px;background:rgba(20,16,12,0.85)"><div style="width:${poisePct.toFixed(0)}%;background:#f0c858"></div></div>`
        : ''
      const bossNm = e.tier === 'boss' ? `<div class="boss-nm">${e.name}</div>` : ''
      htmlParts.push(`<div class="wenemy${isLocked ? ' is-locked' : ''}" style="left:${p.x.toFixed(0)}px;top:${p.y.toFixed(0)}px">${lockMark}${badge}${awareBar}${bossNm}${hpBar}${poiseBar}</div>`)
    }

    // Deployed Liangshan Allies — Crisp Emerald Overhead Nameplate + Live HP Bar!
    for (const al of allies || []) {
      if (al.downed) continue
      const dist = Math.hypot(al.pos.x - hero.pos.x, al.pos.z - hero.pos.z)
      if (dist > 26) continue
      const p = toScreen(al.pos.x, al.pos.y + 2.65, al.pos.z)
      if (!p) continue
      const pct = Math.max(0, Math.min(100, (al.hp / al.maxHp) * 100))
      const lowCls = pct <= 45 ? ' low' : ''
      htmlParts.push(
        `<div class="wenemy wally" style="left:${p.x.toFixed(0)}px;top:${p.y.toFixed(0)}px"><div class="ally-nm">${al.name}</div><div class="slim-hp ally-hp${lowCls}"><div style="width:${pct.toFixed(0)}%"></div></div></div>`,
      )
    }

    // Living Shopkeeper & Encounter NPC Overhead Speech Bubbles & Panic/Cower Tags!
    const npcLists = [
      ...(shopkeepers || []).map((s) => ({ id: s.id, name: s.name, npc: s.npcObj })),
      ...(encounters || []).map((e) => ({ id: e.id, name: e.npcName, npc: e.npcObj })),
    ]
    const activeTargetId = activeInteract && activeInteract.target ? activeInteract.target.id : null
    for (const item of npcLists) {
      const npc = item.npc
      if (!npc || npc.hidden) continue
      const dist = Math.hypot(npc.pos.x - hero.pos.x, npc.pos.z - hero.pos.z)
      if (dist > 26) continue
      const showBubble = npc.speechTimer > 0 && npc.speechText
      const isActivePrompt = activeTargetId === item.id
      const showState = !isActivePrompt && (npc.state === 'flee_bell' || npc.state === 'cower')
      if (!showBubble && !showState) continue
      const p = toScreen(npc.pos.x, npc.pos.y + (npc.state === 'cower' ? 2.15 : 2.85), npc.pos.z)
      if (!p) continue
      if (showBubble && !(isMob && (document.body.classList.contains('loot-open') || document.body.classList.contains('inv-open')))) {
        const lift = isActivePrompt ? 38 : showState ? 20 : 0
        const bx = isMob ? Math.max(110, Math.min(W - 110, p.x)) : p.x
        const by = isMob
          ? Math.max(H <= 355 ? 124 : 146, Math.min(H - (H <= 355 ? 86 : 148), p.y - lift))
          : (p.y - lift)
        htmlParts.push(`<div class="npc-bubble" style="left:${bx.toFixed(0)}px;top:${by.toFixed(0)}px;color:${npc.speechColor || '#f6ecd2'}">${npc.speechText}</div>`)
      }
      if (showState) {
        const tag = npc.state === 'flee_bell'
          ? '<span class="npc-tag-panic">! 惊恐奔逃 · 鸣锣报官中</span>'
          : '<span class="npc-tag-cower">抱头求饶 · 已制伏</span>'
        htmlParts.push(`<div class="wenemy" style="left:${p.x.toFixed(0)}px;top:${p.y.toFixed(0)}px">${tag}</div>`)
      }
    }

    this.worldLabelsEl.innerHTML = htmlParts.join('')

    for (let i = this.floatItems.length - 1; i >= 0; i--) {
      const f = this.floatItems[i]
      f.life += dt
      f.pos.y += dt * 1.1
      if (f.life >= f.maxLife) { f.el.remove(); this.floatItems.splice(i, 1); continue }
      const p = toScreen(f.pos.x, f.pos.y, f.pos.z)
      if (!p) f.el.style.opacity = '0'
      else {
        f.el.style.left = `${p.x.toFixed(0)}px`
        f.el.style.top = `${p.y.toFixed(0)}px`
        f.el.style.opacity = `${Math.max(0, 1 - Math.pow(f.life / f.maxLife, 1.8)).toFixed(2)}`
      }
    }
  }

  /**
   * Projects clickable 《大侠立志传》 Cinnabar Tapered Facility Banners directly above
   * the 5 physical 3D Stronghold buildings without destroying DOM nodes on every frame!
   * Includes a screen-space de-overlapping repulsion pass on mobile so 3D pins NEVER collide with each other or HUD!
   */
  renderCampFacilityPins(camera, plots, campLevels, selectedPlotId, pinLayerEl, extraPortals = []) {
    if (!pinLayerEl) return
    const vv = window.visualViewport
    const W = Math.round(vv ? Math.min(window.innerWidth, vv.width) : window.innerWidth)
    const H = Math.round(vv ? Math.min(window.innerHeight, vv.height) : window.innerHeight)
    const isMob = document.body.classList.contains('is-mobile-ui')
    const visPortals = isMob ? extraPortals.filter((pt) => pt.id !== 'blackmarket') : extraPortals
    const proj = new THREE.Vector3()
    const subVerb = {
      refugee: '庇护 / 升级',
      hall: '招贤 / 升级',
      smith: '锻造 / 升级',
      clinic: '医馆 / 升级',
      tavern: '酒肆 / 升级',
      watchtower: '哨塔 / 升级',
    }
    const sig = `camp|${isMob ? 'm' : 'd'}|${selectedPlotId}|${plots.map((p) => campLevels[p.id] || 0).join(',')}|${visPortals.map((x) => x.id).join(',')}`
    if (pinLayerEl.dataset.sig !== sig) {
      pinLayerEl.dataset.sig = sig
      const plotHtml = plots.map((p) => {
        const lv = campLevels[p.id] || 0
        const sel = p.id === selectedPlotId
        const cls = `dx-fac-pin${sel ? ' selected' : ''}${lv === 0 ? ' unbuilt' : ''}`
        const title = isMob ? (p.short || p.name) : p.name
        const subHtml = isMob
          ? (lv > 0 ? `<div class="dx-fac-lv">Lv.${lv}</div>` : '')
          : sel
            ? `<div class="dx-fac-enter" data-fac-open="${p.id}">${lv === 0 ? '兴建 Lv.1' : (subVerb[p.id] || '管理 / 升级')}</div>`
            : `<div class="dx-fac-lv">${lv > 0 ? `Lv.${lv}` : '待兴建'}</div>`
        return `<div class="${cls}" data-fac-id="${p.id}"><div class="dx-fac-banner">${title}</div>${subHtml}</div>`
      }).join('')
      const portalHtml = visPortals.map((pt) =>
        `<div class="dx-fac-pin is-portal" data-portal-id="${pt.id}"><div class="dx-fac-banner">${pt.label}</div><div class="dx-fac-lv">${pt.sub}</div></div>`,
      ).join('')
      pinLayerEl.innerHTML = plotHtml + portalHtml
    }

    const padX = isMob ? 50 : 92
    const minY = isMob ? (H <= 360 ? 54 : 84) : 92
    const maxY = isMob ? (H <= 360 ? H - 62 : H - 156) : H - 148
    const items = []
    const els = pinLayerEl.children

    for (let i = 0; i < plots.length; i++) {
      const p = plots[i]
      const el = els[i]
      if (!el) continue
      const lv = campLevels[p.id] || 0
      const py = getCampTerrainHeight(p.x, p.z) + (lv > 0 ? 4.8 : 2.9)
      proj.set(p.x, py, p.z).project(camera)
      if (proj.z > 1) { el.style.display = 'none'; continue }
      items.push({
        el,
        x: Math.max(padX, Math.min(W - padX, (proj.x * 0.5 + 0.5) * W)),
        y: Math.max(minY, Math.min(maxY, (-proj.y * 0.5 + 0.5) * H)),
        w: isMob ? 86 : 126,
        h: isMob ? 30 : 48,
      })
    }
    for (let j = 0; j < visPortals.length; j++) {
      const pt = visPortals[j]
      const el = els[plots.length + j]
      if (!el) continue
      const py = getCampTerrainHeight(pt.x, pt.z) + (pt.yOffset || 4.8)
      proj.set(pt.x, py, pt.z).project(camera)
      if (proj.z > 1) { el.style.display = 'none'; continue }
      items.push({
        el,
        x: Math.max(padX, Math.min(W - padX, (proj.x * 0.5 + 0.5) * W)),
        y: Math.max(minY, Math.min(maxY, (-proj.y * 0.5 + 0.5) * H)),
        w: isMob ? 86 : 126,
        h: isMob ? 30 : 48,
      })
    }

    // Screen-space repulsion pass on mobile so NO two 3D facility pins EVER overlap!
    if (isMob && items.length > 1) {
      for (let iter = 0; iter < 8; iter++) {
        for (let a = 0; a < items.length; a++) {
          for (let b = a + 1; b < items.length; b++) {
            const ia = items[a], ib = items[b]
            const dx = ib.x - ia.x
            const dy = ib.y - ia.y
            const minDx = (ia.w + ib.w) * 0.5 + 4
            const minDy = (ia.h + ib.h) * 0.5 + 4
            if (Math.abs(dx) < minDx && Math.abs(dy) < minDy) {
              const penY = (minDy - Math.abs(dy)) * 0.55
              const penX = (minDx - Math.abs(dx)) * 0.28
              const sy = dy >= 0 ? 1 : -1
              const sx = dx >= 0 ? 1 : -1
              ia.y -= sy * penY; ib.y += sy * penY
              ia.x -= sx * penX; ib.x += sx * penX
            }
          }
        }
        for (const it of items) {
          it.x = Math.max(padX, Math.min(W - padX, it.x))
          it.y = Math.max(minY, Math.min(maxY, it.y))
        }
      }
    }

    for (const it of items) {
      it.el.style.display = 'flex'
      it.el.style.left = `${it.x.toFixed(0)}px`
      it.el.style.top = `${it.y.toFixed(0)}px`
    }
  }

  renderBlackMarketPins(camera, vendors, returnGate, heightFn, pinLayerEl) {
    if (!pinLayerEl) return
    const vv = window.visualViewport
    const W = Math.round(vv ? Math.min(window.innerWidth, vv.width) : window.innerWidth)
    const H = Math.round(vv ? Math.min(window.innerHeight, vv.height) : window.innerHeight)
    const isMob = document.body.classList.contains('is-mobile-ui')
    const proj = new THREE.Vector3()
    const sig = `bm|${isMob ? 'm' : 'd'}|${vendors.map((v) => v.id).join(',')}`
    if (pinLayerEl.dataset.sig !== sig) {
      pinLayerEl.dataset.sig = sig
      const vHtml = vendors.map((v) =>
        `<div class="dx-fac-pin is-portal" data-bm-vendor="${v.id}"><div class="dx-fac-banner">${v.name}</div>${isMob ? '' : `<div class="dx-fac-lv">${v.sub}</div>`}</div>`,
      ).join('')
      const gHtml = isMob ? '' : `<div class="dx-fac-pin is-return" data-bm-return="1"><div class="dx-fac-banner">归寨石阶</div><div class="dx-fac-lv">回梁山聚义寨</div></div>`
      pinLayerEl.innerHTML = vHtml + gHtml
    }
    const padX = isMob ? 50 : 92
    const minY = isMob ? 64 : 88
    const maxY = isMob ? H - 104 : H - 96
    const items = []
    const els = pinLayerEl.children
    for (let i = 0; i < vendors.length; i++) {
      const v = vendors[i]
      const el = els[i]
      if (!el) continue
      const py = heightFn(v.x, v.z) + 3.85
      proj.set(v.x, py, v.z).project(camera)
      if (proj.z > 1) { el.style.display = 'none'; continue }
      items.push({
        el,
        x: Math.max(padX, Math.min(W - padX, (proj.x * 0.5 + 0.5) * W)),
        y: Math.max(minY, Math.min(maxY, (-proj.y * 0.5 + 0.5) * H)),
        w: isMob ? 88 : 126,
        h: isMob ? 28 : 48,
      })
    }
    const retEl = !isMob ? els[vendors.length] : null
    if (retEl && returnGate) {
      const py = heightFn(returnGate.x, returnGate.z) + 4.8
      proj.set(returnGate.x, py, returnGate.z).project(camera)
      if (proj.z > 1) retEl.style.display = 'none'
      else {
        items.push({
          el: retEl,
          x: Math.max(padX, Math.min(W - padX, (proj.x * 0.5 + 0.5) * W)),
          y: Math.max(minY, Math.min(maxY, (-proj.y * 0.5 + 0.5) * H)),
          w: 126,
          h: 48,
        })
      }
    }
    if (isMob && items.length > 1) {
      for (let iter = 0; iter < 6; iter++) {
        for (let a = 0; a < items.length; a++) {
          for (let b = a + 1; b < items.length; b++) {
            const ia = items[a], ib = items[b]
            const dx = ib.x - ia.x, dy = ib.y - ia.y
            const minDx = (ia.w + ib.w) * 0.5 + 4, minDy = (ia.h + ib.h) * 0.5 + 4
            if (Math.abs(dx) < minDx && Math.abs(dy) < minDy) {
              const penY = (minDy - Math.abs(dy)) * 0.55
              const sy = dy >= 0 ? 1 : -1
              ia.y -= sy * penY; ib.y += sy * penY
            }
          }
        }
        for (const it of items) {
          it.x = Math.max(padX, Math.min(W - padX, it.x))
          it.y = Math.max(minY, Math.min(maxY, it.y))
        }
      }
    }
    for (const it of items) {
      it.el.style.display = 'flex'
      it.el.style.left = `${it.x.toFixed(0)}px`
      it.el.style.top = `${it.y.toFixed(0)}px`
    }
  }
}
