import { STAGE_MAPS, MAIN_STAGE_MAP_LIST, isMapUnlocked } from './maps.js'
import { MERCENARIES, getRefugeeCapacity } from './baseCamp.js'
import { getCampTotalLevel } from './saveManager.js'

/**
 * 《聚义》北宋山河聚义大舆图（极简全幅画卷版）
 * - 92%+ 画面留给真实北宋山河（渤海、黄河、京杭运河、长江、太行山、泰山、水泊梁山）
 * - 动态漆黑未知墨雾随忠义堂与战果逐步向西、向南、向中原腹地退散
 * - 终极愿景锚定东京汴梁，精简为极轻量的山河五幕，杜绝后台仪表盘堆砌
 */

export const CAMPAIGN_NODES = [
  {
    id: 'liangshan',
    name: '八百里水泊梁山',
    short: '水泊梁山',
    tag: '聚义根基',
    kind: 'home',
    act: 0,
    x: 0.46,
    y: 0.50,
    brief: '八百里芦荡孤灯，聚义安民之所。',
    accent: '#f0c464',
  },
  {
    id: 'blackmarket',
    name: '梁山鬼市 · 暗坊',
    short: '梁山黑市',
    tag: '独立暗坊',
    kind: 'blackmarket',
    act: 0,
    x: 0.535,
    y: 0.505,
    brief: '紧邻梁山东坡的雪夜水湾鬼市，奇珍销赃、奇物军械与建寨建材一应俱全。',
    accent: '#68dfbe',
  },
  {
    id: 'tutorial',
    mapId: 'tutorial',
    name: '梁山雪径 · 试剑演武',
    short: '雪径试剑',
    tag: '教学小图',
    kind: 'playable',
    isTutorial: true,
    act: 0,
    x: 0.435,
    y: 0.395,
    brief: '梁山北麓紧凑教学小图：3 分钟实战掌握烤火、搜箱锁暗袋、潜行破敌、窃密押开库与点火撤离。',
    accent: '#68dfbe',
  },
  {
    id: 'cangzhou',
    mapId: 'cangzhou',
    name: '沧州雪原草料场',
    short: '沧州雪原',
    tag: '第壹幕',
    kind: 'playable',
    act: 1,
    x: 0.57,
    y: 0.22,
    brief: '大雪封山，官仓屯粮，风雪山神庙藏密库。',
    accent: '#8ac6e8',
  },
  {
    id: 'daming',
    mapId: 'daming',
    name: '大名府夜市商街',
    short: '大名府夜市',
    tag: '第贰幕',
    kind: 'playable',
    act: 2,
    x: 0.34,
    y: 0.36,
    brief: '十里红灯青石坊，官银税库重兵把守。',
    accent: '#f09050',
  },
  {
    id: 'huangnigang',
    mapId: 'huangnigang',
    name: '黄泥岗生辰纲险道',
    short: '黄泥岗',
    tag: '第叁幕',
    kind: 'playable',
    act: 3,
    x: 0.51,
    y: 0.67,
    brief: '杨志押送十万贯生辰纲穿行松林，智取或伏击。',
    accent: '#f2c85c',
  },
  {
    id: 'qingzhou',
    name: '青州 · 铁骑边关',
    short: '青州',
    tag: '未知墨域',
    kind: 'frontier',
    act: 4,
    x: 0.70,
    y: 0.35,
    brief: '渤海西麓马政重关，平定黄泥岗并结义 4 位好汉后揭雾。',
    accent: '#8a98a8',
  },
  {
    id: 'zhujiazhuang',
    name: '祝家庄 · 盘陀连营',
    short: '祝家庄',
    tag: '未知墨域',
    kind: 'frontier',
    act: 4,
    x: 0.66,
    y: 0.52,
    brief: '独龙冈三庄连营屯粟，忠义堂 Lv.3 并破黄泥岗后揭雾。',
    accent: '#8a98a8',
  },
  {
    id: 'jiangzhou',
    name: '江州 · 浔阳江畔',
    short: '江州',
    tag: '未知墨域',
    kind: 'frontier',
    act: 4,
    x: 0.48,
    y: 0.86,
    brief: '长江南岸水陆咽喉，连破北地三关后南下驱雾。',
    accent: '#7a8a9e',
  },
  {
    id: 'bianliang',
    name: '东京汴梁 · 宣德门',
    short: '东京汴梁',
    tag: '终极愿景',
    kind: 'vision',
    act: 5,
    x: 0.25,
    y: 0.65,
    brief: '自水泊孤灯始，终抵宣德门荡平奸党，还万民太平烟火。',
    accent: '#e84a3c',
  },
]

export const CAMPAIGN_ROUTES = [
  { from: 'liangshan', to: 'blackmarket', tier: 0 },
  { from: 'liangshan', to: 'tutorial', tier: 0 },
  { from: 'liangshan', to: 'cangzhou', tier: 1 },
  { from: 'liangshan', to: 'daming', tier: 2 },
  { from: 'daming', to: 'cangzhou', tier: 2, secondary: true },
  { from: 'liangshan', to: 'huangnigang', tier: 3 },
  { from: 'liangshan', to: 'zhujiazhuang', tier: 4, fogged: true },
  { from: 'cangzhou', to: 'qingzhou', tier: 4, fogged: true },
  { from: 'zhujiazhuang', to: 'qingzhou', tier: 4, secondary: true, fogged: true },
  { from: 'huangnigang', to: 'jiangzhou', tier: 4, fogged: true },
  { from: 'daming', to: 'bianliang', tier: 5, visionRoute: true, fogged: true },
  { from: 'huangnigang', to: 'bianliang', tier: 5, visionRoute: true, fogged: true },
]

export const GRAND_VISION_ACTS = [
  { act: 1, numeral: '壹', title: '风雪点灯 · 沧州求生', check: (s) => (s.extractCount || 0) >= 1 || (s.camp?.hall || 0) >= 1 },
  { act: 2, numeral: '贰', title: '聚义立寨 · 破雾大名', check: (s) => (s.camp?.hall || 0) >= 1 && (s.hiredMercs?.length || 0) >= 1 },
  { act: 3, numeral: '叁', title: '截断生辰 · 威震黄泥岗', check: (s) => (s.camp?.hall || 0) >= 2 && (s.camp?.refugee || 1) >= 2 },
  { act: 4, numeral: '肆', title: '连破黑域 · 四方归心', check: (s) => (s.camp?.hall || 0) >= 3 && (s.camp?.refugee || 1) >= 3 && (s.hiredMercs?.length || 0) >= 4 },
  { act: 5, numeral: '终', title: '替天行道 · 直抵汴梁', check: (s) => Boolean(s.visionFulfilled) },
]

export function getCampaignNodeById(id) {
  return CAMPAIGN_NODES.find((n) => n.id === id) || CAMPAIGN_NODES[1]
}

export function computeGrandVision(save) {
  const totalCampLv = getCampTotalLevel(save.camp)
  const campCap = 30
  const refugees = save.refugeeCount || 3
  const refCap = getRefugeeCapacity(save.camp)
  const mercs = (save.hiredMercs || []).length
  const totalMercs = MERCENARIES.length
  const unlockedMaps = MAIN_STAGE_MAP_LIST.filter((m) => isMapUnlocked(m.id, save)).length

  const campRatio = Math.min(1, totalCampLv / campCap)
  const refRatio = Math.min(1, refugees / 36)
  const mercRatio = Math.min(1, mercs / totalMercs)
  const mapRatio = Math.min(1, unlockedMaps / MAIN_STAGE_MAP_LIST.length)
  const pct = Math.min(100, Math.round(campRatio * 26 + refRatio * 18 + mercRatio * 22 + mapRatio * 24 + Math.min(1, (save.extractCount || 0) / 5) * 10))

  let currentAct = 1
  for (const a of GRAND_VISION_ACTS) {
    if (a.check(save)) currentAct = Math.min(5, a.act + 1)
  }

  return {
    pct,
    currentAct,
    totalCampLv,
    campCap,
    refugees,
    refCap,
    mercs,
    totalMercs,
    unlockedMaps,
    totalPlayableMaps: MAIN_STAGE_MAP_LIST.length,
    acts: GRAND_VISION_ACTS.map((a) => ({
      ...a,
      done: a.check(save),
      active: a.act === currentAct,
    })),
  }
}

// =========================================================================
// AUTHENTIC NORTHERN SONG GEOGRAPHY POLYLINES (Shifted slightly left so bottom-right corner breathes!)
// =========================================================================
const COASTLINE_POLY = [
  [0.72, 0.0], [0.69, 0.09], [0.65, 0.17], [0.68, 0.25], [0.74, 0.30],
  [0.83, 0.29], [0.90, 0.36], [0.87, 0.45], [0.79, 0.50], [0.75, 0.59],
  [0.78, 0.72], [0.83, 0.85], [0.89, 1.0], [1.0, 1.0], [1.0, 0.0],
]

const YELLOW_RIVER = [
  [0.01, 0.59], [0.10, 0.62], [0.19, 0.63], [0.27, 0.62], [0.35, 0.58],
  [0.42, 0.52], [0.47, 0.47], [0.52, 0.39], [0.58, 0.32], [0.66, 0.27], [0.74, 0.24],
]

const GRAND_CANAL = [
  [0.56, 0.03], [0.57, 0.19], [0.52, 0.30], [0.46, 0.41], [0.46, 0.51],
  [0.50, 0.62], [0.55, 0.74], [0.60, 0.86], [0.64, 0.99],
]

const WEI_RIVER = [
  [0.29, 0.49], [0.34, 0.37], [0.42, 0.28], [0.53, 0.23],
]

const YANGTZE_RIVER = [
  [0.08, 0.94], [0.23, 0.90], [0.37, 0.88], [0.50, 0.85], [0.65, 0.83], [0.82, 0.84],
]

const MOUNTAIN_RANGES = [
  { label: '太行山', lx: 0.15, ly: 0.32, peaks: [[0.19, 0.12, 26], [0.16, 0.20, 32], [0.18, 0.29, 30], [0.13, 0.37, 34], [0.15, 0.46, 30], [0.11, 0.54, 26]] },
  { label: '燕山', lx: 0.41, ly: 0.08, peaks: [[0.29, 0.07, 24], [0.37, 0.06, 28], [0.45, 0.08, 26], [0.51, 0.06, 22]] },
  { label: '泰山', lx: 0.60, ly: 0.45, peaks: [[0.59, 0.43, 28], [0.63, 0.46, 34], [0.68, 0.44, 26], [0.60, 0.53, 24]] },
  { label: '嵩山', lx: 0.15, ly: 0.72, peaks: [[0.13, 0.69, 26], [0.18, 0.73, 30], [0.10, 0.76, 24]] },
  { label: '庐山', lx: 0.40, ly: 0.81, peaks: [[0.36, 0.80, 24], [0.42, 0.82, 26], [0.56, 0.89, 24]] },
]

// =========================================================================
// FULL-BLEED INTERACTIVE NORTHERN SONG GRAND MAP RENDERER
// =========================================================================
export class CampaignWorldMapRenderer {
  constructor(canvas, onSelectNode) {
    this.canvas = canvas
    this.ctx = canvas.getContext('2d')
    this.onSelectNode = onSelectNode
    this.fogCanvas = document.createElement('canvas')
    this.fogCtx = this.fogCanvas.getContext('2d')
    this.terrainCache = document.createElement('canvas')
    this.terrainCtx = this.terrainCache.getContext('2d')
    this.terrainDirty = true

    this.selectedId = 'cangzhou'
    this.hoverId = null
    this.save = null
    this.rafId = null
    this.animStart = performance.now()
    this.width = 1140
    this.height = 640
    this.dpr = 1

    this._bindEvents()
  }

  _bindEvents() {
    const getPos = (e) => {
      const rect = this.canvas.getBoundingClientRect()
      return { px: e.clientX - rect.left, py: e.clientY - rect.top, w: rect.width, h: rect.height }
    }

    const hitNode = (px, py, w, h) => {
      let best = null
      let bestD = 38
      for (const n of CAMPAIGN_NODES) {
        const d = Math.hypot(n.x * w - px, n.y * h - py)
        const hitR = n.kind === 'vision' ? 38 : n.kind === 'home' ? 36 : 32
        if (d < hitR && d < bestD) { bestD = d; best = n }
      }
      return best
    }

    this.canvas.addEventListener('mousemove', (e) => {
      const { px, py, w, h } = getPos(e)
      const hit = hitNode(px, py, w, h)
      const nextHover = hit ? hit.id : null
      if (nextHover !== this.hoverId) {
        this.hoverId = nextHover
        this.canvas.classList.toggle('is-hover-node', Boolean(hit))
      }
    })

    this.canvas.addEventListener('mouseleave', () => {
      this.hoverId = null
      this.canvas.classList.remove('is-hover-node')
    })

    this.canvas.addEventListener('click', (e) => {
      const { px, py, w, h } = getPos(e)
      const hit = hitNode(px, py, w, h)
      if (hit && this.onSelectNode) {
        this.selectedId = hit.id
        this.onSelectNode(hit.id)
      }
    })
  }

  syncSize() {
    const rect = this.canvas.getBoundingClientRect()
    const w = Math.max(560, Math.round(rect.width || 1140))
    const h = Math.max(380, Math.round(rect.height || 640))
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    if (this.width !== w || this.height !== h || this.dpr !== dpr) {
      this.width = w
      this.height = h
      this.dpr = dpr
      this.canvas.width = Math.round(w * dpr)
      this.canvas.height = Math.round(h * dpr)
      this.fogCanvas.width = w
      this.fogCanvas.height = h
      this.terrainCache.width = Math.round(w * dpr)
      this.terrainCache.height = Math.round(h * dpr)
      this.terrainDirty = true
    }
  }

  setState(save, selectedId) {
    this.save = save
    if (selectedId) this.selectedId = selectedId
    this.syncSize()
    this.renderFrame((performance.now() - this.animStart) * 0.001)
  }

  start() {
    if (this.rafId) return
    const tick = (now) => {
      this.rafId = requestAnimationFrame(tick)
      if (!this.save) return
      this.syncSize()
      this.renderFrame((now - this.animStart) * 0.001)
    }
    this.rafId = requestAnimationFrame(tick)
  }

  stop() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId)
      this.rafId = null
    }
  }

  _drawSmoothCurve(ctx, pts, W, H) {
    if (pts.length < 2) return
    ctx.beginPath()
    ctx.moveTo(pts[0][0] * W, pts[0][1] * H)
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = ((pts[i][0] + pts[i + 1][0]) * 0.5) * W
      const my = ((pts[i][1] + pts[i + 1][1]) * 0.5) * H
      ctx.quadraticCurveTo(pts[i][0] * W, pts[i][1] * H, mx, my)
    }
    const last = pts[pts.length - 1]
    ctx.lineTo(last[0] * W, last[1] * H)
  }

  _renderStaticTerrain() {
    const ctx = this.terrainCtx
    const W = this.width
    const H = this.height
    ctx.save()
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)

    // 1. Aged Song-dynasty warm antique silk scroll ground
    const bg = ctx.createRadialGradient(W * 0.45, H * 0.44, 40, W * 0.46, H * 0.50, W * 0.72)
    bg.addColorStop(0, '#463a2b')
    bg.addColorStop(0.56, '#32291e')
    bg.addColorStop(1, '#1c1610')
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, W, H)

    // Subtle Song map grid lines
    ctx.strokeStyle = 'rgba(210, 182, 126, 0.065)'
    ctx.lineWidth = 1
    for (let gx = 1; gx < 12; gx++) {
      ctx.beginPath(); ctx.moveTo((W / 12) * gx, 0); ctx.lineTo((W / 12) * gx, H); ctx.stroke()
    }
    for (let gy = 1; gy < 8; gy++) {
      ctx.beginPath(); ctx.moveTo(0, (H / 8) * gy); ctx.lineTo(W, (H / 8) * gy); ctx.stroke()
    }

    // Northern winter snow-wash tint across Hebei/Cangzhou
    const northSnow = ctx.createRadialGradient(W * 0.55, H * 0.16, 12, W * 0.52, H * 0.22, W * 0.30)
    northSnow.addColorStop(0, 'rgba(214, 226, 240, 0.24)')
    northSnow.addColorStop(0.65, 'rgba(166, 186, 206, 0.08)')
    northSnow.addColorStop(1, 'rgba(154, 174, 194, 0)')
    ctx.fillStyle = northSnow
    ctx.fillRect(0, 0, W, H)

    // 2. Bohai Sea & East Sea Coastline with Song wave ripples
    ctx.save()
    ctx.beginPath()
    COASTLINE_POLY.forEach(([cx, cy], i) => {
      if (i === 0) ctx.moveTo(cx * W, cy * H)
      else ctx.lineTo(cx * W, cy * H)
    })
    ctx.closePath()
    const seaGrad = ctx.createLinearGradient(W * 0.65, 0, W, H)
    seaGrad.addColorStop(0, '#14222c')
    seaGrad.addColorStop(0.55, '#0f1a23')
    seaGrad.addColorStop(1, '#0a1219')
    ctx.fillStyle = seaGrad
    ctx.fill()
    ctx.strokeStyle = 'rgba(168, 198, 212, 0.36)'
    ctx.lineWidth = 1.6
    ctx.stroke()

    ctx.clip()
    ctx.strokeStyle = 'rgba(138, 176, 198, 0.13)'
    ctx.lineWidth = 1
    for (let ry = 20; ry < H; ry += 24) {
      for (let rx = W * 0.66; rx < W; rx += 38) {
        const ox = rx + ((ry / 24) % 2) * 18
        ctx.beginPath(); ctx.arc(ox, ry, 11, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke()
      }
    }
    ctx.restore()

    // 3. Eight-Hundred-Li Liangshan Marsh
    ctx.save()
    const lx = 0.46 * W, ly = 0.50 * H
    const marshG = ctx.createRadialGradient(lx, ly, 4, lx, ly, 50)
    marshG.addColorStop(0, 'rgba(66, 118, 140, 0.64)')
    marshG.addColorStop(0.58, 'rgba(42, 78, 96, 0.38)')
    marshG.addColorStop(1, 'rgba(42, 78, 96, 0)')
    ctx.fillStyle = marshG
    ctx.beginPath(); ctx.ellipse(lx, ly, 50, 32, -0.18, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = 'rgba(136, 188, 208, 0.36)'; ctx.lineWidth = 1
    ctx.beginPath(); ctx.ellipse(lx, ly, 35, 20, -0.18, 0, Math.PI * 2); ctx.stroke()
    ctx.restore()

    // 4. Rivers (Yellow River, Grand Canal, Wei River, Yangtze)
    const drawRiver = (pts, width, stroke, glow) => {
      ctx.save()
      ctx.lineCap = 'round'; ctx.lineJoin = 'round'
      this._drawSmoothCurve(ctx, pts, W, H)
      ctx.strokeStyle = glow; ctx.lineWidth = width + 4.5; ctx.stroke()
      this._drawSmoothCurve(ctx, pts, W, H)
      ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke()
      ctx.restore()
    }
    drawRiver(YELLOW_RIVER, 4.6, 'rgba(176, 146, 92, 0.66)', 'rgba(110, 88, 52, 0.25)')
    drawRiver(YANGTZE_RIVER, 5.0, 'rgba(84, 134, 160, 0.56)', 'rgba(48, 86, 110, 0.22)')
    drawRiver(GRAND_CANAL, 2.3, 'rgba(108, 158, 184, 0.50)', 'rgba(56, 98, 120, 0.18)')
    drawRiver(WEI_RIVER, 1.9, 'rgba(112, 152, 172, 0.44)', 'rgba(52, 84, 102, 0.14)')

    // 5. Traditional Song Ink-Wash Mountain Peaks
    for (const mr of MOUNTAIN_RANGES) {
      for (const [mx, my, sz] of mr.peaks) {
        const px = mx * W, py = my * H
        const pw = sz * 1.55, ph = sz * 0.90
        const mg = ctx.createLinearGradient(px, py - ph, px, py + 4)
        mg.addColorStop(0, 'rgba(124, 114, 96, 0.48)')
        mg.addColorStop(0.55, 'rgba(66, 58, 48, 0.56)')
        mg.addColorStop(1, 'rgba(34, 28, 22, 0.10)')
        ctx.fillStyle = mg
        ctx.beginPath()
        ctx.moveTo(px - pw * 0.55, py + 4)
        ctx.quadraticCurveTo(px - pw * 0.16, py - ph * 0.72, px, py - ph)
        ctx.quadraticCurveTo(px + pw * 0.22, py - ph * 0.62, px + pw * 0.58, py + 4)
        ctx.closePath(); ctx.fill()
        ctx.strokeStyle = 'rgba(208, 188, 150, 0.26)'; ctx.lineWidth = 1.1
        ctx.beginPath(); ctx.moveTo(px - pw * 0.44, py); ctx.lineTo(px, py - ph); ctx.lineTo(px + pw * 0.14, py - ph * 0.55); ctx.stroke()
      }
      ctx.fillStyle = 'rgba(206, 188, 150, 0.46)'
      ctx.font = '700 11.5px "Noto Serif SC", "SimSun", serif'
      ctx.textAlign = 'center'
      ctx.fillText(mr.label, mr.lx * W, mr.ly * H)
    }

    // 6. Quiet Song Geographic Labels
    ctx.font = '700 12px "Noto Serif SC", "SimSun", serif'
    ctx.fillStyle = 'rgba(164, 206, 226, 0.50)'
    ctx.textAlign = 'center'
    ctx.fillText('渤 海', W * 0.79, H * 0.16)
    ctx.fillText('东 海', W * 0.87, H * 0.58)
    ctx.fillStyle = 'rgba(232, 204, 146, 0.60)'
    ctx.fillText('黄 河', W * 0.39, H * 0.59)
    ctx.fillStyle = 'rgba(162, 204, 224, 0.56)'
    ctx.fillText('京 杭 运 河', W * 0.53, H * 0.36)
    ctx.fillText('长 江', W * 0.34, H * 0.93)
    ctx.font = '700 10.5px "Noto Serif SC", "SimSun", serif'
    ctx.fillStyle = 'rgba(218, 194, 148, 0.36)'
    ctx.fillText('河北东路', W * 0.47, H * 0.16)
    ctx.fillText('京东西路', W * 0.41, H * 0.63)

    // Thin antique gold inner hairline
    ctx.strokeStyle = 'rgba(196, 164, 102, 0.36)'
    ctx.lineWidth = 1.4
    ctx.strokeRect(10, 10, W - 20, H - 20)

    ctx.restore()
    this.terrainDirty = false
  }

  _isNodeCleared(node) {
    if (!this.save) return node.id === 'liangshan' || node.id === 'blackmarket' || node.id === 'tutorial' || node.id === 'cangzhou'
    if (node.kind === 'home' || node.kind === 'blackmarket') return true
    if (node.kind === 'playable') return isMapUnlocked(node.mapId, this.save)
    return false
  }

  _renderFogLayer(time) {
    const fctx = this.fogCtx
    const W = this.width
    const H = this.height
    fctx.clearRect(0, 0, W, H)

    // Deep pitch-black ink fog shrouding unknown territories
    fctx.fillStyle = 'rgba(5, 5, 7, 0.95)'
    fctx.fillRect(0, 0, W, H)

    fctx.save()
    fctx.globalCompositeOperation = 'destination-out'

    const punchInkClearing = (nx, ny, rx, ry, seedOffset = 0) => {
      const cx = nx * W, cy = ny * H
      const g0 = fctx.createRadialGradient(cx, cy, Math.min(rx, ry) * 0.15, cx, cy, Math.max(rx, ry) * 0.90)
      g0.addColorStop(0, 'rgba(0,0,0,1)')
      g0.addColorStop(0.55, 'rgba(0,0,0,0.92)')
      g0.addColorStop(0.84, 'rgba(0,0,0,0.34)')
      g0.addColorStop(1, 'rgba(0,0,0,0)')
      fctx.fillStyle = g0
      fctx.beginPath(); fctx.ellipse(cx, cy, rx * 0.90, ry * 0.90, 0, 0, Math.PI * 2); fctx.fill()

      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2 + seedOffset + Math.sin(i * 3.1 + seedOffset) * 0.26
        const reach = 0.30 + ((Math.sin(i * 4.7 + seedOffset * 2.1) + 1) * 0.5) * 0.44
        const ox = cx + Math.cos(ang) * rx * reach
        const oy = cy + Math.sin(ang) * ry * reach
        const pr = Math.max(rx, ry) * (0.26 + ((Math.cos(i * 2.9 + seedOffset) + 1) * 0.5) * 0.30)
        const gp = fctx.createRadialGradient(ox, oy, pr * 0.08, ox, oy, pr)
        gp.addColorStop(0, 'rgba(0,0,0,0.94)')
        gp.addColorStop(0.55, 'rgba(0,0,0,0.42)')
        gp.addColorStop(1, 'rgba(0,0,0,0)')
        fctx.fillStyle = gp
        fctx.beginPath(); fctx.arc(ox, oy, pr, 0, Math.PI * 2); fctx.fill()
      }
    }

    const campTotal = getCampTotalLevel(this.save?.camp)
    const homeScale = 1.0 + Math.min(0.24, campTotal * 0.015)

    // Always cleared: Liangshan Stronghold + Tutorial Snow Trail + Cangzhou Starting Frontier
    punchInkClearing(0.46, 0.50, W * 0.145 * homeScale, H * 0.20 * homeScale, 0.4)
    punchInkClearing(0.435, 0.395, W * 0.095, H * 0.13, 1.8)
    punchInkClearing(0.57, 0.22, W * 0.16, H * 0.21, 1.3)
    punchInkClearing(0.52, 0.36, W * 0.11, H * 0.16, 2.2)

    const damingOpen = this.save && isMapUnlocked('daming', this.save)
    if (damingOpen) {
      punchInkClearing(0.34, 0.36, W * 0.155, H * 0.21, 0.9)
      punchInkClearing(0.40, 0.43, W * 0.105, H * 0.14, 2.8)
    } else {
      const gx = 0.34 * W, gy = 0.36 * H
      const peek = fctx.createRadialGradient(gx, gy, 4, gx, gy, W * 0.075)
      peek.addColorStop(0, 'rgba(0,0,0,0.50)'); peek.addColorStop(1, 'rgba(0,0,0,0)')
      fctx.fillStyle = peek; fctx.beginPath(); fctx.arc(gx, gy, W * 0.075, 0, Math.PI * 2); fctx.fill()
    }

    const hngOpen = this.save && isMapUnlocked('huangnigang', this.save)
    if (hngOpen) {
      punchInkClearing(0.51, 0.67, W * 0.155, H * 0.20, 1.9)
      punchInkClearing(0.48, 0.58, W * 0.10, H * 0.14, 0.2)
    } else if (damingOpen) {
      const gx = 0.51 * W, gy = 0.67 * H
      const peek = fctx.createRadialGradient(gx, gy, 4, gx, gy, W * 0.072)
      peek.addColorStop(0, 'rgba(0,0,0,0.46)'); peek.addColorStop(1, 'rgba(0,0,0,0)')
      fctx.fillStyle = peek; fctx.beginPath(); fctx.arc(gx, gy, W * 0.072, 0, Math.PI * 2); fctx.fill()
    }

    // Distant Grand Vision Beacon (东京汴梁) gleams softly inside deepest western darkness
    const bx = 0.25 * W, by = 0.65 * H
    const bPulse = 0.056 + Math.sin(time * 1.8) * 0.006
    const bGlow = fctx.createRadialGradient(bx, by, 4, bx, by, W * bPulse)
    bGlow.addColorStop(0, 'rgba(0,0,0,0.56)')
    bGlow.addColorStop(0.6, 'rgba(0,0,0,0.20)')
    bGlow.addColorStop(1, 'rgba(0,0,0,0)')
    fctx.fillStyle = bGlow
    fctx.beginPath(); fctx.arc(bx, by, W * bPulse, 0, Math.PI * 2); fctx.fill()

    fctx.restore()
  }

  renderFrame(time) {
    if (this.terrainDirty) this._renderStaticTerrain()
    this._renderFogLayer(time)

    const ctx = this.ctx
    const W = this.width
    const H = this.height
    ctx.save()
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)

    // 1. Base Northern Song Terrain
    ctx.drawImage(this.terrainCache, 0, 0, W, H)

    // 2. Song Post-Roads
    for (const rt of CAMPAIGN_ROUTES) {
      const a = getCampaignNodeById(rt.from)
      const b = getCampaignNodeById(rt.to)
      const bothClear = this._isNodeCleared(a) && this._isNodeCleared(b)
      const isActivePath =
        (rt.from === 'liangshan' && rt.to === this.selectedId) ||
        (rt.to === 'liangshan' && rt.from === this.selectedId)

      ctx.save()
      ctx.beginPath()
      const mx = ((a.x + b.x) * 0.5 + (a.y - b.y) * 0.05) * W
      const my = ((a.y + b.y) * 0.5 + (b.x - a.x) * 0.05) * H
      ctx.moveTo(a.x * W, a.y * H)
      ctx.quadraticCurveTo(mx, my, b.x * W, b.y * H)

      if (isActivePath && bothClear) {
        ctx.strokeStyle = 'rgba(246, 206, 112, 0.34)'; ctx.lineWidth = 6.5; ctx.stroke()
        ctx.setLineDash([7, 6]); ctx.lineDashOffset = -time * 24
        ctx.strokeStyle = '#fae090'; ctx.lineWidth = 2.4; ctx.stroke()
      } else if (bothClear) {
        ctx.setLineDash([5, 5])
        ctx.strokeStyle = rt.secondary ? 'rgba(216, 184, 120, 0.34)' : 'rgba(232, 198, 126, 0.60)'
        ctx.lineWidth = rt.secondary ? 1.4 : 1.9; ctx.stroke()
      } else if (rt.visionRoute) {
        ctx.setLineDash([4, 7]); ctx.lineDashOffset = -time * 8
        ctx.strokeStyle = 'rgba(218, 86, 72, 0.30)'; ctx.lineWidth = 1.5; ctx.stroke()
      } else {
        ctx.setLineDash([3, 6])
        ctx.strokeStyle = 'rgba(176, 158, 126, 0.22)'; ctx.lineWidth = 1.2; ctx.stroke()
      }
      ctx.restore()
    }

    // 3. Progressive Pitch-Black Ink Fog Layer
    ctx.drawImage(this.fogCanvas, 0, 0, W, H)

    // 4. Drifting dark ink-mist clouds in deep unknown frontier
    ctx.save()
    const mistZones = [
      [0.12, 0.26, 110], [0.14, 0.52, 125], [0.16, 0.82, 130],
      [0.36, 0.86, 120], [0.76, 0.72, 120], [0.80, 0.48, 105],
    ]
    for (let i = 0; i < mistZones.length; i++) {
      const [mx, my, mr] = mistZones[i]
      const cx = mx * W + Math.sin(time * 0.32 + i * 1.7) * 18
      const cy = my * H + Math.cos(time * 0.25 + i * 1.1) * 10
      const mg = ctx.createRadialGradient(cx, cy, 4, cx, cy, mr)
      mg.addColorStop(0, 'rgba(22, 20, 24, 0.44)')
      mg.addColorStop(0.55, 'rgba(10, 10, 12, 0.20)')
      mg.addColorStop(1, 'rgba(8, 8, 10, 0)')
      ctx.fillStyle = mg
      ctx.beginPath(); ctx.arc(cx, cy, mr, 0, Math.PI * 2); ctx.fill()
    }
    ctx.restore()

    // Quiet calligraphy watermark in far southwest darkness
    ctx.save()
    ctx.font = '700 13px "Noto Serif SC", "SimSun", serif'
    ctx.fillStyle = 'rgba(164, 152, 136, 0.28)'
    ctx.textAlign = 'center'
    ctx.fillText('未 知 墨 域', W * 0.14, H * 0.88)
    ctx.restore()

    // 5. Campaign Nodes
    for (const node of CAMPAIGN_NODES) {
      this._drawNode(ctx, node, W, H, time)
    }

    // 6. Antique Vertical Scroll Title & Seal (top-left)
    this._drawCartouche(ctx, W, H)

    ctx.restore()
  }

  _drawNode(ctx, node, W, H, time) {
    const px = node.x * W
    const py = node.y * H
    const cleared = this._isNodeCleared(node)
    const isSel = this.selectedId === node.id
    const isHov = this.hoverId === node.id
    const pulse = 0.5 + 0.5 * Math.sin(time * 3.0 + node.x * 11)

    ctx.save()

    if (node.kind === 'home') {
      const halo = ctx.createRadialGradient(px, py, 3, px, py, 34 + pulse * 8)
      halo.addColorStop(0, 'rgba(246, 178, 72, 0.54)')
      halo.addColorStop(0.6, 'rgba(196, 62, 42, 0.16)')
      halo.addColorStop(1, 'rgba(196, 62, 42, 0)')
      ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(px, py, 40, 0, Math.PI * 2); ctx.fill()

      ctx.translate(px, py); ctx.rotate(Math.PI / 4)
      const sz = isSel || isHov ? 13 : 11
      ctx.fillStyle = '#a82a22'; ctx.strokeStyle = isSel ? '#fff0ba' : '#f0c464'; ctx.lineWidth = isSel ? 2.4 : 1.8
      ctx.fillRect(-sz, -sz, sz * 2, sz * 2); ctx.strokeRect(-sz, -sz, sz * 2, sz * 2)
      ctx.rotate(-Math.PI / 4)

      ctx.fillStyle = '#fff3d2'; ctx.font = '900 11.5px "Noto Serif SC", "SimSun", serif'
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('聚', 0, 0.5)
      this._drawNodeLabel(ctx, 0, 24, node.short, '#f5da92', 'rgba(84, 24, 18, 0.86)', isSel)
      ctx.restore()
      return
    }

    if (node.kind === 'blackmarket') {
      const halo = ctx.createRadialGradient(px, py, 2, px, py, 26 + pulse * 6)
      halo.addColorStop(0, 'rgba(92, 224, 188, 0.50)')
      halo.addColorStop(0.6, 'rgba(42, 134, 112, 0.16)')
      halo.addColorStop(1, 'rgba(42, 134, 112, 0)')
      ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(px, py, 32, 0, Math.PI * 2); ctx.fill()

      ctx.translate(px, py)
      const r = isSel || isHov ? 11.5 : 10
      ctx.fillStyle = '#15302a'; ctx.strokeStyle = isSel ? '#c6ffec' : '#68dfbe'; ctx.lineWidth = isSel ? 2.2 : 1.7
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
      ctx.fillStyle = '#b4ffe8'; ctx.font = '900 10.5px "Noto Serif SC", "SimSun", serif'
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('市', 0, 0.5)
      this._drawNodeLabel(ctx, 0, 22, node.short, '#9ef5dc', 'rgba(14, 34, 30, 0.88)', isSel)
      ctx.restore()
      return
    }

    if (node.kind === 'vision') {
      const vr = 36 + pulse * 10
      const vh = ctx.createRadialGradient(px, py, 4, px, py, vr)
      vh.addColorStop(0, 'rgba(232, 74, 58, 0.56)')
      vh.addColorStop(0.45, 'rgba(196, 124, 48, 0.22)')
      vh.addColorStop(1, 'rgba(160, 42, 34, 0)')
      ctx.fillStyle = vh; ctx.beginPath(); ctx.arc(px, py, vr, 0, Math.PI * 2); ctx.fill()

      ctx.save(); ctx.translate(px, py); ctx.rotate(time * 0.22)
      ctx.strokeStyle = isSel ? 'rgba(255, 224, 148, 0.94)' : 'rgba(236, 134, 102, 0.62)'
      ctx.lineWidth = 1.4; ctx.setLineDash([4, 4])
      ctx.beginPath(); ctx.arc(0, 0, isSel || isHov ? 21 : 18, 0, Math.PI * 2); ctx.stroke()
      ctx.restore()

      ctx.translate(px, py)
      ctx.fillStyle = '#3b1210'; ctx.strokeStyle = isSel ? '#ffe294' : '#e66c56'; ctx.lineWidth = isSel ? 2.4 : 1.8
      ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke()

      ctx.fillStyle = '#ffd68a'; ctx.font = '900 11.5px "Noto Serif SC", "SimSun", serif'
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('汴', 0, 0.5)
      this._drawNodeLabel(ctx, 0, 27, '东京汴梁 · 愿景', '#ffd890', 'rgba(104, 24, 18, 0.88)', isSel)
      ctx.restore()
      return
    }

    if (node.kind === 'playable') {
      const m = STAGE_MAPS[node.mapId]
      const r = isSel ? 13.5 : isHov ? 12.5 : 11

      if (cleared) {
        const g = ctx.createRadialGradient(px, py, 3, px, py, isSel ? 38 : 24)
        g.addColorStop(0, isSel ? 'rgba(252, 212, 114, 0.72)' : 'rgba(218, 178, 102, 0.36)')
        g.addColorStop(1, 'rgba(218, 178, 102, 0)')
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, isSel ? 38 : 24, 0, Math.PI * 2); ctx.fill()

        if (isSel) {
          ctx.strokeStyle = `rgba(252, 224, 146, ${0.45 + pulse * 0.48})`; ctx.lineWidth = 1.8
          ctx.beginPath(); ctx.arc(px, py, 19 + pulse * 4.5, 0, Math.PI * 2); ctx.stroke()
        }

        ctx.translate(px, py)
        ctx.fillStyle = isSel ? '#f2d07c' : '#241c14'
        ctx.strokeStyle = isSel ? '#fff5d0' : node.accent; ctx.lineWidth = isSel ? 2.4 : 2
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke()

        ctx.fillStyle = isSel ? '#1c140c' : '#f4e6c6'
        ctx.font = '900 11.5px "Noto Serif SC", "SimSun", serif'
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(m.numeral, 0, 0.5)

        const labelTxt = node.isTutorial
          ? `${node.short}${this.save?.tutorialDone ? ' · 已通' : ' · 教学'}`
          : node.short
        this._drawNodeLabel(ctx, 0, 24, labelTxt, isSel ? '#1e150c' : (node.isTutorial ? '#a4fae0' : '#f4e6c6'), isSel ? '#e8c46e' : (node.isTutorial ? 'rgba(14, 34, 28, 0.88)' : 'rgba(20, 16, 12, 0.84)'), isSel)
      } else {
        ctx.translate(px, py)
        ctx.fillStyle = 'rgba(14, 13, 15, 0.90)'
        ctx.strokeStyle = isSel || isHov ? '#e0bc74' : 'rgba(168, 144, 104, 0.52)'
        ctx.lineWidth = isSel ? 2 : 1.5; ctx.setLineDash([3, 2.5])
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
        ctx.setLineDash([])

        ctx.fillStyle = '#cbb68e'; ctx.font = '800 10px "Noto Serif SC", "SimSun", serif'
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('封', 0, 0.5)
        this._drawNodeLabel(ctx, 0, 23, `${node.short} · 堂Lv.${m.unlockHallLv}`, '#ccb890', 'rgba(14, 13, 15, 0.84)', isSel)
      }
      ctx.restore()
      return
    }

    // Deep Unknown Black-Fog Frontier: quiet mysterious emblem (reveals name only when hovered/selected!)
    ctx.translate(px, py)
    const r = isSel || isHov ? 10.5 : 8.5
    ctx.fillStyle = 'rgba(10, 10, 13, 0.94)'
    ctx.strokeStyle = isSel || isHov ? 'rgba(222, 188, 122, 0.88)' : 'rgba(128, 122, 114, 0.42)'
    ctx.lineWidth = isSel ? 1.8 : 1.2; ctx.setLineDash([2.5, 2.5])
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
    ctx.setLineDash([])

    ctx.fillStyle = isSel || isHov ? '#e8d09c' : 'rgba(154, 148, 138, 0.65)'
    ctx.font = '800 10px "Noto Serif SC", "SimSun", serif'
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('？', 0, 0.5)

    if (isSel || isHov) {
      this._drawNodeLabel(ctx, 0, 22, node.short, '#e2cd9e', 'rgba(12, 12, 14, 0.90)', isSel)
    }
    ctx.restore()
  }

  _drawNodeLabel(ctx, ox, oy, text, fg, bg, highlight) {
    ctx.font = '800 11.5px "Noto Serif SC", "Microsoft YaHei", sans-serif'
    const tw = ctx.measureText(text).width
    const padX = 9
    const boxW = tw + padX * 2
    const boxH = 20
    const x0 = ox - boxW * 0.5
    const y0 = oy - boxH * 0.5

    ctx.fillStyle = bg
    ctx.strokeStyle = highlight ? '#f4d88c' : 'rgba(176, 146, 94, 0.38)'
    ctx.lineWidth = highlight ? 1.4 : 0.9
    ctx.fillRect(x0, y0, boxW, boxH)
    ctx.strokeRect(x0, y0, boxW, boxH)

    ctx.textBaseline = 'middle'; ctx.textAlign = 'center'
    ctx.fillStyle = fg
    ctx.fillText(text, ox, oy + 0.5)
  }

  _drawCartouche(ctx, W, H) {
    ctx.save()
    ctx.fillStyle = 'rgba(16, 13, 10, 0.80)'
    ctx.strokeStyle = 'rgba(198, 166, 104, 0.52)'
    ctx.lineWidth = 1.2
    ctx.fillRect(22, 22, 32, 134)
    ctx.strokeRect(22, 22, 32, 134)

    ctx.fillStyle = '#f2deb2'
    ctx.font = '900 14px "Noto Serif SC", "SimSun", serif'
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ;['大', '宋', '山', '河', '聚', '义', '图'].forEach((ch, idx) => {
      ctx.fillText(ch, 38, 37 + idx * 17)
    })

    // Crimson square seal
    ctx.fillStyle = '#a82820'
    ctx.fillRect(27, 162, 22, 22)
    ctx.strokeStyle = '#f0cc86'; ctx.lineWidth = 1
    ctx.strokeRect(27.5, 162.5, 21, 21)
    ctx.fillStyle = '#fff0cc'
    ctx.font = '900 9px "Noto Serif SC", "SimSun", serif'
    ctx.fillText('替', 32.5, 168.5); ctx.fillText('天', 43.5, 168.5)
    ctx.fillText('行', 32.5, 178); ctx.fillText('道', 43.5, 178)

    // Subtle compass rose (bottom-left above darkness margin)
    const cx = 42, cy = H - 40
    ctx.strokeStyle = 'rgba(202, 172, 114, 0.36)'; ctx.lineWidth = 1
    ctx.beginPath(); ctx.arc(cx, cy, 16, 0, Math.PI * 2); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(cx, cy - 14); ctx.lineTo(cx, cy + 14); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(cx - 14, cy); ctx.lineTo(cx + 14, cy); ctx.stroke()
    ctx.fillStyle = '#e8c470'
    ctx.beginPath(); ctx.moveTo(cx, cy - 13); ctx.lineTo(cx + 3, cy - 2); ctx.lineTo(cx - 3, cy - 2); ctx.closePath(); ctx.fill()
    ctx.font = '700 9.5px "Noto Serif SC", "SimSun", serif'
    ctx.fillStyle = '#e8cf98'
    ctx.fillText('北', cx, cy - 21)
    ctx.restore()
  }
}
