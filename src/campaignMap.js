import { STAGE_MAPS, MAIN_STAGE_MAP_LIST, isMapUnlocked } from './maps.js'
import { MERCENARIES, getRefugeeCapacity } from './baseCamp.js'
import { getCampTotalLevel } from './saveManager.js'
import { WORLD_MAP_ART } from './worldMapArt.js'
import {
  STORY_CHAPTERS,
  isStoryChapterUnlocked,
  getStoryChapterById,
} from './storyCampaign.js'

/**
 * 《聚义》AI 绘卷北宋山河全景大舆图（与可扩展剧情篇章深度联动）
 * - 底层采用 AI 手绘暗黑北宋战略山河画卷（水泊梁山、沧州雪原、大名府城、黄泥岗松岭、二龙山峰、东京汴梁、黄河运河与渤海东海）
 * - 动态水墨黑雾随忠义堂建设与地图推进逐步向四周退散，未揭区域隐现山河暗影
 * - 所有据点坐标与 AI 手绘地标 1:1 对齐，并挂载 chapterId 以支持后续无限扩展新卷势力
 */

export const CAMPAIGN_NODES = [
  {
    id: 'liangshan',
    name: '八百里水泊梁山',
    short: '水泊梁山',
    tag: '聚义根基',
    kind: 'home',
    act: 0,
    x: 0.50,
    y: 0.49,
    brief: '八百里芦荡孤灯，聚义安民之所。随着山河地图推进，聚义厅将逐步汇聚天下群雄。',
    accent: '#f0c464',
  },
  {
    id: 'blackmarket',
    name: '梁山鬼市 · 暗坊',
    short: '梁山黑市',
    tag: '独立暗坊',
    kind: 'blackmarket',
    act: 0,
    x: 0.585,
    y: 0.535,
    brief: '紧邻梁山东坡水湾的雪夜鬼市，奇珍销赃、奇物军械与建寨建材一应俱全。',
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
    x: 0.46,
    y: 0.365,
    brief: '梁山北麓紧凑教学小图：3 分钟实战掌握烤火、搜箱锁暗袋、潜行破敌、窃密押开库与点火撤离。',
    accent: '#68dfbe',
  },
  {
    id: 'cangzhou',
    mapId: 'cangzhou',
    chapterId: 'ch1_grassroots',
    name: '沧州雪原草料场',
    short: '沧州雪原',
    tag: '第一卷 · 草莽初聚',
    kind: 'playable',
    act: 1,
    x: 0.60,
    y: 0.165,
    brief: '大雪封山，官仓屯粮，风雪山神庙藏密库。平安撤离后声威传至青州，可解锁【二龙山】会盟！',
    accent: '#8ac6e8',
  },
  {
    id: 'erlongshan',
    chapterId: 'ch2_erlongshan',
    name: '青州 · 二龙山宝珠寺',
    short: '二龙山盟',
    tag: '第二卷 · 义军会盟',
    kind: 'faction',
    act: 2,
    x: 0.725,
    y: 0.345,
    brief: '青州险峰宝珠寺，花和尚鲁智深、行者武松与小李广花荣聚义于此。攻克沧州雪原即可迎入梁山聚义厅！',
    accent: '#f2a44e',
  },
  {
    id: 'daming',
    mapId: 'daming',
    chapterId: 'ch3_daming_heist',
    name: '大名府夜市商街',
    short: '大名府夜市',
    tag: '第三卷 · 威震大名',
    kind: 'playable',
    act: 2,
    x: 0.285,
    y: 0.355,
    brief: '十里红灯青石坊，官银税库重兵把守。夜闯告捷后解锁【黑旋风李逵】与【玉麒麟卢俊义】入伙！',
    accent: '#f09050',
  },
  {
    id: 'huangnigang',
    mapId: 'huangnigang',
    chapterId: 'ch4_tiangang_stars',
    name: '黄泥岗生辰纲险道',
    short: '黄泥岗',
    tag: '第四卷 · 天罡入云',
    kind: 'playable',
    act: 3,
    x: 0.545,
    y: 0.715,
    brief: '杨志押送十万贯生辰纲穿行红岩松岭，智取或伏击。凯旋归寨后【入云龙公孙胜】感天象下山相助！',
    accent: '#f2c85c',
  },
  {
    id: 'zhujiazhuang',
    chapterId: 'ch5_frontier_expansion',
    name: '祝家庄 · 独龙冈连营',
    short: '祝家庄',
    tag: '未知墨域 · 扩展卷',
    kind: 'frontier',
    act: 4,
    x: 0.725,
    y: 0.495,
    brief: '独龙冈三庄连营屯粟（预留可扩展剧情卷位：后续可接入三打祝家庄与孙立、李应剧情线）。',
    accent: '#9a968c',
  },
  {
    id: 'jiangzhou',
    chapterId: 'ch5_frontier_expansion',
    name: '江州 · 浔阳江畔',
    short: '江州',
    tag: '未知墨域 · 扩展卷',
    kind: 'frontier',
    act: 4,
    x: 0.52,
    y: 0.895,
    brief: '长江南岸水陆咽喉（预留可扩展剧情卷位：后续可接入浔阳楼劫法场剧情线）。',
    accent: '#7a8a9e',
  },
  {
    id: 'bianliang',
    chapterId: 'ch5_frontier_expansion',
    name: '东京汴梁 · 宣德门',
    short: '东京汴梁',
    tag: '终极愿景',
    kind: 'vision',
    act: 5,
    x: 0.26,
    y: 0.705,
    brief: '自水泊孤灯草莽起兵，历经二龙山会盟、大名府迎卢、黄泥冈截纲，终抵宣德门荡平奸党。',
    accent: '#e84a3c',
  },
]

export const CAMPAIGN_ROUTES = [
  { from: 'liangshan', to: 'blackmarket', tier: 0 },
  { from: 'liangshan', to: 'tutorial', tier: 0 },
  { from: 'liangshan', to: 'cangzhou', tier: 1 },
  { from: 'cangzhou', to: 'erlongshan', tier: 2, factionRoute: true },
  { from: 'liangshan', to: 'erlongshan', tier: 2, secondary: true },
  { from: 'liangshan', to: 'daming', tier: 2 },
  { from: 'liangshan', to: 'huangnigang', tier: 3 },
  { from: 'erlongshan', to: 'zhujiazhuang', tier: 4, fogged: true },
  { from: 'liangshan', to: 'zhujiazhuang', tier: 4, secondary: true, fogged: true },
  { from: 'huangnigang', to: 'jiangzhou', tier: 4, fogged: true },
  { from: 'daming', to: 'bianliang', tier: 5, visionRoute: true, fogged: true },
  { from: 'huangnigang', to: 'bianliang', tier: 5, visionRoute: true, fogged: true },
]

export function getCampaignNodeById(id) {
  return CAMPAIGN_NODES.find((n) => n.id === id) || CAMPAIGN_NODES[3]
}

export function computeGrandVision(save) {
  const totalCampLv = getCampTotalLevel(save.camp)
  const campCap = 30
  const refugees = save.refugeeCount || 3
  const refCap = getRefugeeCapacity(save.camp)
  const mercs = (save.hiredMercs || []).length
  const totalMercs = MERCENARIES.length
  const unlockedMaps = MAIN_STAGE_MAP_LIST.filter((m) => isMapUnlocked(m.id, save)).length
  const clearedCnt = Array.isArray(save.clearedMaps) ? save.clearedMaps.length : 0

  const campRatio = Math.min(1, totalCampLv / campCap)
  const refRatio = Math.min(1, refugees / 36)
  const mercRatio = Math.min(1, mercs / totalMercs)
  const mapRatio = Math.min(1, (unlockedMaps + clearedCnt) / (MAIN_STAGE_MAP_LIST.length * 2))
  const pct = Math.min(100, Math.round(campRatio * 24 + refRatio * 14 + mercRatio * 24 + mapRatio * 28 + Math.min(1, (save.extractCount || 0) / 5) * 10))

  const chapters = STORY_CHAPTERS.map((ch) => ({
    ...ch,
    done: isStoryChapterUnlocked(ch, save),
  }))
  let currentAct = 1
  for (const ch of chapters) {
    if (ch.done && !ch.isFutureExtension) currentAct = Math.min(5, ch.order)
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
    clearedCnt,
    totalPlayableMaps: MAIN_STAGE_MAP_LIST.length,
    acts: chapters.map((ch) => ({
      act: ch.order,
      numeral: ch.numeral,
      title: `${ch.title}（${ch.factionName}）`,
      done: ch.done,
      active: !ch.done && ch.order === currentAct + 1,
      chapter: ch,
    })),
  }
}

// =========================================================================
// FULL-BLEED AI HAND-PAINTED NORTHERN SONG PANORAMIC MAP RENDERER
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

    // Load AI-generated panoramic Song strategy scroll artwork
    this.mapImg = new Image()
    this.mapImgLoaded = false
    this.mapImg.onload = () => {
      this.mapImgLoaded = true
      this.terrainDirty = true
      if (this.save) this.renderFrame((performance.now() - this.animStart) * 0.001)
    }
    this.mapImg.src = WORLD_MAP_ART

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
      const isMob = document.body.classList.contains('is-mobile-ui')
      let best = null
      let bestD = isMob ? 52 : 40
      for (const n of CAMPAIGN_NODES) {
        const d = Math.hypot(n.x * w - px, n.y * h - py)
        const baseR = n.kind === 'vision' ? 40 : n.kind === 'home' ? 38 : 34
        const hitR = isMob ? baseR + 14 : baseR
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
    const w = Math.max(240, Math.round(rect.width || 1140))
    const h = Math.max(180, Math.round(rect.height || 640))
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

  _renderStaticTerrain() {
    const ctx = this.terrainCtx
    const W = this.width
    const H = this.height
    ctx.save()
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)

    if (this.mapImgLoaded && this.mapImg.naturalWidth > 0) {
      // Aspect-preserving cover draw of the AI-painted Northern Song Panoramic Scroll
      const iw = this.mapImg.naturalWidth
      const ih = this.mapImg.naturalHeight
      const scale = Math.max(W / iw, H / ih)
      const dw = iw * scale
      const dh = ih * scale
      const dx = (W - dw) * 0.5
      const dy = (H - dh) * 0.5
      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(this.mapImg, dx, dy, dw, dh)

      // Moody dark grimoire harmonization vignette (keeps center crisp, frames edges cleanly)
      const vig = ctx.createRadialGradient(W * 0.50, H * 0.48, Math.min(W, H) * 0.25, W * 0.50, H * 0.50, Math.max(W, H) * 0.70)
      vig.addColorStop(0, 'rgba(12, 9, 7, 0.04)')
      vig.addColorStop(0.68, 'rgba(12, 9, 7, 0.22)')
      vig.addColorStop(1, 'rgba(7, 5, 4, 0.62)')
      ctx.fillStyle = vig
      ctx.fillRect(0, 0, W, H)
    } else {
      // Instant fallback warm parchment while WebP decodes (sub-16ms)
      const bg = ctx.createRadialGradient(W * 0.48, H * 0.46, 40, W * 0.50, H * 0.50, W * 0.70)
      bg.addColorStop(0, '#463a2b')
      bg.addColorStop(0.56, '#32291e')
      bg.addColorStop(1, '#1c1610')
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, W, H)
    }

    // Subtle Song calligraphy geography watermarks nestled neatly onto the painted landscape
    ctx.save()
    ctx.shadowColor = 'rgba(0, 0, 0, 0.85)'
    ctx.shadowBlur = 4
    ctx.textAlign = 'center'
    ctx.font = '700 12px "Noto Serif SC", "SimSun", serif'
    ctx.fillStyle = 'rgba(196, 224, 238, 0.62)'
    ctx.fillText('渤 海', W * 0.84, H * 0.16)
    ctx.fillText('东 海', W * 0.90, H * 0.58)
    ctx.fillStyle = 'rgba(242, 214, 152, 0.70)'
    ctx.fillText('黄 河', W * 0.36, H * 0.52)
    ctx.fillStyle = 'rgba(182, 220, 236, 0.64)'
    ctx.fillText('运 河', W * 0.445, H * 0.25)
    ctx.fillText('长 江', W * 0.37, H * 0.89)
    ctx.font = '700 11px "Noto Serif SC", "SimSun", serif'
    ctx.fillStyle = 'rgba(224, 206, 170, 0.56)'
    ctx.fillText('太 行 山', W * 0.11, H * 0.35)
    ctx.restore()

    // Heavy hand-inked dark frame + antique bronze inner hairline
    ctx.strokeStyle = '#090605'
    ctx.lineWidth = 4
    ctx.strokeRect(2, 2, W - 4, H - 4)
    ctx.strokeStyle = 'rgba(196, 164, 102, 0.48)'
    ctx.lineWidth = 1.4
    ctx.strokeRect(10, 10, W - 20, H - 20)

    ctx.restore()
    this.terrainDirty = false
  }

  _isNodeCleared(node) {
    if (!this.save) return node.id === 'liangshan' || node.id === 'blackmarket' || node.id === 'tutorial' || node.id === 'cangzhou'
    if (node.kind === 'home' || node.kind === 'blackmarket') return true
    if (node.kind === 'playable') return isMapUnlocked(node.mapId, this.save)
    if (node.kind === 'faction') return node.chapterId ? isStoryChapterUnlocked(node.chapterId, this.save) : false
    if (node.kind === 'frontier') return node.chapterId ? isStoryChapterUnlocked(node.chapterId, this.save) : false
    return false
  }

  _renderFogLayer(time) {
    const fctx = this.fogCtx
    const W = this.width
    const H = this.height
    fctx.clearRect(0, 0, W, H)

    // Translucent dark ink-cloud fog shrouding unknown frontier (lets painted mountains & sea silhouettes loom through!)
    fctx.fillStyle = 'rgba(8, 7, 9, 0.78)'
    fctx.fillRect(0, 0, W, H)

    fctx.save()
    fctx.globalCompositeOperation = 'destination-out'

    const punchInkClearing = (nx, ny, rx, ry, seedOffset = 0) => {
      const cx = nx * W, cy = ny * H
      const g0 = fctx.createRadialGradient(cx, cy, Math.min(rx, ry) * 0.16, cx, cy, Math.max(rx, ry) * 0.94)
      g0.addColorStop(0, 'rgba(0,0,0,1)')
      g0.addColorStop(0.58, 'rgba(0,0,0,0.92)')
      g0.addColorStop(0.86, 'rgba(0,0,0,0.34)')
      g0.addColorStop(1, 'rgba(0,0,0,0)')
      fctx.fillStyle = g0
      fctx.beginPath(); fctx.ellipse(cx, cy, rx * 0.94, ry * 0.94, 0, 0, Math.PI * 2); fctx.fill()

      for (let i = 0; i < 10; i++) {
        const ang = (i / 10) * Math.PI * 2 + seedOffset + Math.sin(i * 3.1 + seedOffset) * 0.24
        const reach = 0.28 + ((Math.sin(i * 4.7 + seedOffset * 2.1) + 1) * 0.5) * 0.42
        const ox = cx + Math.cos(ang) * rx * reach
        const oy = cy + Math.sin(ang) * ry * reach
        const pr = Math.max(rx, ry) * (0.24 + ((Math.cos(i * 2.9 + seedOffset) + 1) * 0.5) * 0.28)
        const gp = fctx.createRadialGradient(ox, oy, pr * 0.08, ox, oy, pr)
        gp.addColorStop(0, 'rgba(0,0,0,0.92)')
        gp.addColorStop(0.55, 'rgba(0,0,0,0.40)')
        gp.addColorStop(1, 'rgba(0,0,0,0)')
        fctx.fillStyle = gp
        fctx.beginPath(); fctx.arc(ox, oy, pr, 0, Math.PI * 2); fctx.fill()
      }
    }

    const campTotal = getCampTotalLevel(this.save?.camp)
    const homeScale = 1.0 + Math.min(0.24, campTotal * 0.015)

    // Always cleared: Liangshan Stronghold, Black Market pier, Tutorial Trail & Cangzhou Snowfield!
    punchInkClearing(0.50, 0.49, W * 0.165 * homeScale, H * 0.23 * homeScale, 0.4)
    punchInkClearing(0.585, 0.535, W * 0.09, H * 0.12, 1.1)
    punchInkClearing(0.46, 0.365, W * 0.10, H * 0.14, 1.8)
    punchInkClearing(0.60, 0.165, W * 0.185, H * 0.22, 1.3)
    punchInkClearing(0.55, 0.32, W * 0.12, H * 0.16, 2.2)

    // Erlongshan clears dynamically once Chapter 2 (Cangzhou cleared!) unlocks!
    const erlongOpen = this.save && isStoryChapterUnlocked('ch2_erlongshan', this.save)
    if (erlongOpen) {
      punchInkClearing(0.725, 0.345, W * 0.165, H * 0.21, 0.7)
    } else {
      const gx = 0.725 * W, gy = 0.345 * H
      const peek = fctx.createRadialGradient(gx, gy, 4, gx, gy, W * 0.08)
      peek.addColorStop(0, 'rgba(0,0,0,0.48)'); peek.addColorStop(1, 'rgba(0,0,0,0)')
      fctx.fillStyle = peek; fctx.beginPath(); fctx.arc(gx, gy, W * 0.08, 0, Math.PI * 2); fctx.fill()
    }

    // Daming Prefecture clears when unlocked!
    const damingOpen = this.save && isMapUnlocked('daming', this.save)
    if (damingOpen) {
      punchInkClearing(0.285, 0.355, W * 0.18, H * 0.23, 0.9)
      punchInkClearing(0.39, 0.42, W * 0.11, H * 0.15, 2.8)
    } else {
      const gx = 0.285 * W, gy = 0.355 * H
      const peek = fctx.createRadialGradient(gx, gy, 4, gx, gy, W * 0.085)
      peek.addColorStop(0, 'rgba(0,0,0,0.52)'); peek.addColorStop(1, 'rgba(0,0,0,0)')
      fctx.fillStyle = peek; fctx.beginPath(); fctx.arc(gx, gy, W * 0.085, 0, Math.PI * 2); fctx.fill()
    }

    // Huangnigang clears when unlocked!
    const hngOpen = this.save && isMapUnlocked('huangnigang', this.save)
    if (hngOpen) {
      punchInkClearing(0.545, 0.715, W * 0.18, H * 0.22, 1.9)
      punchInkClearing(0.52, 0.60, W * 0.11, H * 0.15, 0.2)
    } else if (damingOpen) {
      const gx = 0.545 * W, gy = 0.715 * H
      const peek = fctx.createRadialGradient(gx, gy, 4, gx, gy, W * 0.08)
      peek.addColorStop(0, 'rgba(0,0,0,0.48)'); peek.addColorStop(1, 'rgba(0,0,0,0)')
      fctx.fillStyle = peek; fctx.beginPath(); fctx.arc(gx, gy, W * 0.08, 0, Math.PI * 2); fctx.fill()
    }

    // Chapter 4 (Huangnigang cleared) peels back mist around eastern frontier & Bianliang!
    if (this.save && isStoryChapterUnlocked('ch4_tiangang_stars', this.save)) {
      punchInkClearing(0.725, 0.495, W * 0.12, H * 0.15, 2.4)
      punchInkClearing(0.26, 0.705, W * 0.14, H * 0.18, 3.1)
    } else {
      const bx = 0.26 * W, by = 0.705 * H
      const bPulse = 0.075 + Math.sin(time * 1.8) * 0.008
      const bGlow = fctx.createRadialGradient(bx, by, 6, bx, by, W * bPulse)
      bGlow.addColorStop(0, 'rgba(0,0,0,0.62)')
      bGlow.addColorStop(0.6, 'rgba(0,0,0,0.24)')
      bGlow.addColorStop(1, 'rgba(0,0,0,0)')
      fctx.fillStyle = bGlow
      fctx.beginPath(); fctx.arc(bx, by, W * bPulse, 0, Math.PI * 2); fctx.fill()
    }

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

    // 1. AI Hand-Painted Panoramic Song Terrain
    ctx.drawImage(this.terrainCache, 0, 0, W, H)

    // 2. Song Campaign Post-Roads
    for (const rt of CAMPAIGN_ROUTES) {
      const a = getCampaignNodeById(rt.from)
      const b = getCampaignNodeById(rt.to)
      const bothClear = this._isNodeCleared(a) && this._isNodeCleared(b)
      const isActivePath =
        (rt.from === 'liangshan' && rt.to === this.selectedId) ||
        (rt.to === 'liangshan' && rt.from === this.selectedId) ||
        (rt.factionRoute && this.selectedId === 'erlongshan')

      ctx.save()
      ctx.beginPath()
      const mx = ((a.x + b.x) * 0.5 + (a.y - b.y) * 0.04) * W
      const my = ((a.y + b.y) * 0.5 + (b.x - a.x) * 0.04) * H
      ctx.moveTo(a.x * W, a.y * H)
      ctx.quadraticCurveTo(mx, my, b.x * W, b.y * H)

      if (isActivePath && bothClear) {
        ctx.strokeStyle = 'rgba(246, 206, 112, 0.42)'; ctx.lineWidth = 6.5; ctx.stroke()
        ctx.setLineDash([7, 6]); ctx.lineDashOffset = -time * 24
        ctx.strokeStyle = '#fae090'; ctx.lineWidth = 2.6; ctx.stroke()
      } else if (bothClear) {
        ctx.setLineDash([5, 5])
        ctx.strokeStyle = rt.factionRoute ? 'rgba(242, 168, 82, 0.68)' : rt.secondary ? 'rgba(222, 190, 126, 0.36)' : 'rgba(240, 206, 134, 0.68)'
        ctx.lineWidth = rt.secondary ? 1.5 : 2.1; ctx.stroke()
      } else if (rt.visionRoute) {
        ctx.setLineDash([4, 7]); ctx.lineDashOffset = -time * 8
        ctx.strokeStyle = 'rgba(218, 86, 72, 0.36)'; ctx.lineWidth = 1.6; ctx.stroke()
      } else {
        ctx.setLineDash([3, 6])
        ctx.strokeStyle = 'rgba(186, 166, 134, 0.28)'; ctx.lineWidth = 1.3; ctx.stroke()
      }
      ctx.restore()
    }

    // 3. Progressive Ink-Cloud Fog Layer
    ctx.drawImage(this.fogCanvas, 0, 0, W, H)

    // 4. Campaign & Faction Nodes
    for (const node of CAMPAIGN_NODES) {
      this._drawNode(ctx, node, W, H, time)
    }

    // 5. Antique Vertical Scroll Title & Seal (top-left)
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
      const halo = ctx.createRadialGradient(px, py, 3, px, py, 36 + pulse * 8)
      halo.addColorStop(0, 'rgba(246, 178, 72, 0.58)')
      halo.addColorStop(0.6, 'rgba(196, 62, 42, 0.18)')
      halo.addColorStop(1, 'rgba(196, 62, 42, 0)')
      ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(px, py, 42, 0, Math.PI * 2); ctx.fill()

      ctx.translate(px, py); ctx.rotate(Math.PI / 4)
      const sz = isSel || isHov ? 13.5 : 11.5
      ctx.fillStyle = '#a82a22'; ctx.strokeStyle = '#090605'; ctx.lineWidth = 4.2
      ctx.fillRect(-sz, -sz, sz * 2, sz * 2); ctx.strokeRect(-sz, -sz, sz * 2, sz * 2)
      ctx.strokeStyle = isSel ? '#fff0ba' : '#f0c464'; ctx.lineWidth = isSel ? 2.4 : 1.7
      ctx.strokeRect(-sz + 1.5, -sz + 1.5, sz * 2 - 3, sz * 2 - 3)
      ctx.rotate(-Math.PI / 4)

      ctx.fillStyle = '#fff3d2'; ctx.font = '900 12px "Noto Serif SC", "SimSun", serif'
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('聚', 0, 0.5)
      this._drawNodeLabel(ctx, 0, 26, node.short, '#f5da92', 'rgba(72, 20, 15, 0.92)', isSel)
      ctx.restore()
      return
    }

    if (node.kind === 'blackmarket') {
      const halo = ctx.createRadialGradient(px, py, 2, px, py, 26 + pulse * 5)
      halo.addColorStop(0, 'rgba(92, 224, 188, 0.50)')
      halo.addColorStop(1, 'rgba(42, 134, 112, 0)')
      ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(px, py, 30, 0, Math.PI * 2); ctx.fill()

      ctx.translate(px, py)
      const r = isSel || isHov ? 12 : 10.5
      ctx.fillStyle = '#15302a'; ctx.strokeStyle = '#090605'; ctx.lineWidth = 4
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
      ctx.strokeStyle = isSel ? '#c6ffec' : '#68dfbe'; ctx.lineWidth = 1.8
      ctx.beginPath(); ctx.arc(0, 0, r - 1.5, 0, Math.PI * 2); ctx.stroke()
      ctx.fillStyle = '#b4ffe8'; ctx.font = '900 10.5px "Noto Serif SC", "SimSun", serif'
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('市', 0, 0.5)
      this._drawNodeLabel(ctx, 0, 23, node.short, '#9ef5dc', 'rgba(14, 34, 30, 0.92)', isSel)
      ctx.restore()
      return
    }

    if (node.kind === 'faction') {
      const r = isSel ? 14 : isHov ? 13 : 11.5
      if (cleared) {
        const g = ctx.createRadialGradient(px, py, 3, px, py, 32 + pulse * 6)
        g.addColorStop(0, 'rgba(246, 174, 78, 0.62)')
        g.addColorStop(1, 'rgba(246, 174, 78, 0)')
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, 36, 0, Math.PI * 2); ctx.fill()
      }
      ctx.translate(px, py)
      ctx.fillStyle = cleared ? '#7d3a14' : 'rgba(16, 14, 15, 0.92)'
      ctx.strokeStyle = '#090605'; ctx.lineWidth = 4
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
      ctx.strokeStyle = cleared ? (isSel ? '#fff0ba' : '#f2a44e') : (isSel || isHov ? '#e0bc74' : 'rgba(182, 152, 108, 0.52)')
      ctx.lineWidth = isSel ? 2.4 : 1.8
      ctx.beginPath(); ctx.arc(0, 0, r - 1.5, 0, Math.PI * 2); ctx.stroke()
      ctx.fillStyle = cleared ? '#ffe9b2' : '#bba886'
      ctx.font = '900 11px "Noto Serif SC", "SimSun", serif'
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(cleared ? '盟' : '封', 0, 0.5)
      this._drawNodeLabel(
        ctx, 0, 24,
        cleared ? '二龙山 · 已会盟' : '二龙山 · 破沧州解锁',
        cleared ? '#ffe6a8' : '#cbb690',
        cleared ? 'rgba(84, 40, 14, 0.92)' : 'rgba(16, 14, 15, 0.88)',
        isSel,
      )
      ctx.restore()
      return
    }

    if (node.kind === 'vision') {
      const vr = 36 + pulse * 10
      const vh = ctx.createRadialGradient(px, py, 4, px, py, vr)
      vh.addColorStop(0, 'rgba(232, 74, 58, 0.58)')
      vh.addColorStop(0.5, 'rgba(196, 124, 48, 0.22)')
      vh.addColorStop(1, 'rgba(160, 42, 34, 0)')
      ctx.fillStyle = vh; ctx.beginPath(); ctx.arc(px, py, vr, 0, Math.PI * 2); ctx.fill()

      ctx.save(); ctx.translate(px, py); ctx.rotate(time * 0.22)
      ctx.strokeStyle = isSel ? 'rgba(255, 224, 148, 0.94)' : 'rgba(236, 134, 102, 0.68)'
      ctx.lineWidth = 1.6; ctx.setLineDash([4, 4])
      ctx.beginPath(); ctx.arc(0, 0, isSel || isHov ? 22 : 19, 0, Math.PI * 2); ctx.stroke()
      ctx.restore()

      ctx.translate(px, py)
      ctx.fillStyle = '#3b1210'; ctx.strokeStyle = '#090605'; ctx.lineWidth = 4
      ctx.beginPath(); ctx.arc(0, 0, 13.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
      ctx.strokeStyle = isSel ? '#ffe294' : '#e66c56'; ctx.lineWidth = isSel ? 2.4 : 1.8
      ctx.beginPath(); ctx.arc(0, 0, 11.8, 0, Math.PI * 2); ctx.stroke()

      ctx.fillStyle = '#ffd68a'; ctx.font = '900 12px "Noto Serif SC", "SimSun", serif'
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('汴', 0, 0.5)
      this._drawNodeLabel(ctx, 0, 28, '东京汴梁 · 愿景', '#ffd890', 'rgba(92, 20, 16, 0.92)', isSel)
      ctx.restore()
      return
    }

    if (node.kind === 'playable') {
      const m = STAGE_MAPS[node.mapId]
      const r = isSel ? 14 : isHov ? 13 : 11.5
      const mapCleared = Array.isArray(this.save?.clearedMaps) && this.save.clearedMaps.includes(node.mapId)

      if (cleared) {
        const g = ctx.createRadialGradient(px, py, 3, px, py, isSel ? 40 : 26)
        g.addColorStop(0, isSel ? 'rgba(252, 212, 114, 0.78)' : 'rgba(218, 178, 102, 0.42)')
        g.addColorStop(1, 'rgba(218, 178, 102, 0)')
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, isSel ? 40 : 26, 0, Math.PI * 2); ctx.fill()

        if (isSel) {
          ctx.strokeStyle = `rgba(252, 224, 146, ${0.48 + pulse * 0.48})`; ctx.lineWidth = 2
          ctx.beginPath(); ctx.arc(px, py, 20 + pulse * 4.5, 0, Math.PI * 2); ctx.stroke()
        }

        ctx.translate(px, py)
        ctx.fillStyle = isSel ? '#f2d07c' : '#241c14'
        ctx.strokeStyle = '#090605'; ctx.lineWidth = 4.2
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
        ctx.strokeStyle = isSel ? '#fff5d0' : node.accent; ctx.lineWidth = isSel ? 2.4 : 2
        ctx.beginPath(); ctx.arc(0, 0, r - 1.5, 0, Math.PI * 2); ctx.stroke()

        ctx.fillStyle = isSel ? '#1c140c' : '#f4e6c6'
        ctx.font = '900 12px "Noto Serif SC", "SimSun", serif'
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(m.numeral, 0, 0.5)

        const labelTxt = node.isTutorial
          ? `${node.short}${this.save?.tutorialDone ? ' · 已通' : ' · 教学'}`
          : mapCleared
            ? `${node.short} · 已破`
            : node.short
        this._drawNodeLabel(
          ctx, 0, 25, labelTxt,
          isSel ? '#1b0f06' : (node.isTutorial ? '#a4fae0' : mapCleared ? '#ffe9a8' : '#f4e6c6'),
          isSel ? '#e8c46e' : (node.isTutorial ? 'rgba(14, 34, 28, 0.92)' : 'rgba(20, 15, 11, 0.90)'),
          isSel,
        )
      } else {
        ctx.translate(px, py)
        ctx.fillStyle = 'rgba(14, 13, 15, 0.92)'
        ctx.strokeStyle = '#090605'; ctx.lineWidth = 4
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
        ctx.strokeStyle = isSel || isHov ? '#e0bc74' : 'rgba(176, 150, 108, 0.58)'
        ctx.lineWidth = isSel ? 2.2 : 1.5; ctx.setLineDash([3, 2.5])
        ctx.beginPath(); ctx.arc(0, 0, r - 1.5, 0, Math.PI * 2); ctx.stroke()
        ctx.setLineDash([])

        ctx.fillStyle = '#cbb68e'; ctx.font = '800 10.5px "Noto Serif SC", "SimSun", serif'
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('封', 0, 0.5)
        this._drawNodeLabel(ctx, 0, 24, `${node.short} · 堂Lv.${m.unlockHallLv}`, '#cbb890', 'rgba(14, 13, 15, 0.90)', isSel)
      }
      ctx.restore()
      return
    }

    // Deep Unknown Black-Fog Frontier (extensible future chapter slots!)
    ctx.translate(px, py)
    const r = isSel || isHov ? 11.5 : 9.5
    ctx.fillStyle = 'rgba(12, 11, 13, 0.92)'
    ctx.strokeStyle = '#090605'; ctx.lineWidth = 3.5
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
    ctx.strokeStyle = isSel || isHov ? 'rgba(222, 188, 122, 0.92)' : 'rgba(142, 132, 118, 0.52)'
    ctx.lineWidth = isSel ? 2 : 1.3; ctx.setLineDash([2.5, 2.5])
    ctx.beginPath(); ctx.arc(0, 0, r - 1.5, 0, Math.PI * 2); ctx.stroke()
    ctx.setLineDash([])

    ctx.fillStyle = isSel || isHov ? '#e8d09c' : 'rgba(176, 166, 148, 0.72)'
    ctx.font = '800 10px "Noto Serif SC", "SimSun", serif'
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('？', 0, 0.5)

    if (isSel || isHov) {
      this._drawNodeLabel(ctx, 0, 23, node.short, '#e2cd9e', 'rgba(14, 12, 13, 0.92)', isSel)
    }
    ctx.restore()
  }

  _drawNodeLabel(ctx, ox, oy, text, fg, bg, highlight) {
    const compact = this.width < 520 || this.height < 360
    const showTxt = compact ? text.replace(/ · .*$/, '') : text
    ctx.font = compact
      ? '800 10px "Noto Serif SC", "Microsoft YaHei", sans-serif'
      : '800 11.5px "Noto Serif SC", "Microsoft YaHei", sans-serif'
    const tw = ctx.measureText(showTxt).width
    const padX = compact ? 6 : 10
    const boxW = tw + padX * 2
    const boxH = compact ? 18 : 22
    const x0 = ox - boxW * 0.5
    const y0 = oy - boxH * 0.5

    // Thick hand-inked dark comic outline plaque matching Dark Martial Grimoire!
    ctx.fillStyle = bg
    ctx.strokeStyle = '#090605'
    ctx.lineWidth = compact ? 2.4 : 3.2
    ctx.fillRect(x0, y0, boxW, boxH)
    ctx.strokeRect(x0, y0, boxW, boxH)

    ctx.strokeStyle = highlight ? '#fff0ba' : 'rgba(198, 162, 102, 0.55)'
    ctx.lineWidth = highlight ? 1.5 : 1
    ctx.strokeRect(x0 + 1.5, y0 + 1.5, boxW - 3, boxH - 3)

    ctx.textBaseline = 'middle'; ctx.textAlign = 'center'
    ctx.fillStyle = fg
    ctx.fillText(showTxt, ox, oy + 0.5)
  }

  _drawCartouche(ctx, W, H) {
    if (document.body.classList.contains('is-mobile-ui') || W < 540 || H < 420) return
    ctx.save()
    ctx.fillStyle = 'rgba(18, 14, 11, 0.88)'
    ctx.strokeStyle = '#090605'
    ctx.lineWidth = 3.5
    ctx.fillRect(20, 20, 34, 138)
    ctx.strokeRect(20, 20, 34, 138)
    ctx.strokeStyle = 'rgba(204, 168, 106, 0.65)'
    ctx.lineWidth = 1.2
    ctx.strokeRect(22.5, 22.5, 29, 133)

    ctx.fillStyle = '#f4e0b6'
    ctx.font = '900 14px "Noto Serif SC", "SimSun", serif'
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ;['大', '宋', '山', '河', '聚', '义', '图'].forEach((ch, idx) => {
      ctx.fillText(ch, 37, 36 + idx * 17.5)
    })

    // Crimson square seal
    ctx.fillStyle = '#a82820'
    ctx.strokeStyle = '#090605'; ctx.lineWidth = 2.4
    ctx.fillRect(25, 166, 24, 24); ctx.strokeRect(25, 166, 24, 24)
    ctx.strokeStyle = '#f0cc86'; ctx.lineWidth = 1
    ctx.strokeRect(26.5, 167.5, 21, 21)
    ctx.fillStyle = '#fff0cc'
    ctx.font = '900 9.5px "Noto Serif SC", "SimSun", serif'
    ctx.fillText('替', 31.5, 173); ctx.fillText('天', 42.5, 173)
    ctx.fillText('行', 31.5, 183); ctx.fillText('道', 42.5, 183)
    ctx.restore()
  }
}
