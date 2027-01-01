import { BALANCE } from './balance.js'

/**
 * 梁山聚义寨 · 生动但不繁琐的家园系统
 * - 5 座核心功能建筑（仅用 纹银 + 杉木 + 精铁 + 草药，一键兴建升级，实时在像素沙盘上拔地而起！）
 * - 4 位可招募并真正随行 3D 作战的梁山佣兵好汉
 * - 铁匠炉一键强化出征装备 (+1 ~ +3)
 */

export const CAMP_BUILDINGS = [
  {
    id: 'refugee',
    name: '梁山难民营',
    short: '难民营',
    plotX: 0.72,
    plotY: 0.36,
    maxLv: 3,
    defaultLv: 1,
    levels: [
      { silver: 0, timber: 0, iron: 0, herb: 0, effect: '默认落成 · 收容上限 6 名流民 · 每次出征赠热炊饼×1 · 救民归寨每户 +40 银谢礼' },
      { silver: 150, timber: 2, iron: 0, herb: 1, effect: '扩建暖棚粥坊 · 收容上限 12 名流民 · 出征加赠止血麻布×1且暖意 100 · 救民反哺建材' },
      { silver: 420, timber: 4, iron: 1, herb: 3, effect: '落成护民义仓 · 收容上限 24 名流民 · 气血上限 +15、失温减缓 22% · 归寨百姓献破局工具' },
    ],
  },
  {
    id: 'hall',
    name: '聚义忠义堂',
    short: '忠义堂',
    plotX: 0.52,
    plotY: 0.42,
    maxLv: 3,
    levels: [
      { silver: 140, timber: 2, iron: 0, herb: 0, effect: '解锁佣兵与图二《大名府夜市》· 带 1 名好汉' },
      { silver: 380, timber: 4, iron: 2, herb: 0, effect: '解锁图三《黄泥冈生辰纲》· 带 2 名好汉 · 私库 30 格' },
      { silver: 780, timber: 6, iron: 4, herb: 2, effect: '好汉全员攻血 +25% · 每日领聚义军饷' },
    ],
  },
  {
    id: 'smith',
    name: '汤隆铁匠炉',
    short: '铁匠炉',
    plotX: 0.28,
    plotY: 0.54,
    maxLv: 3,
    levels: [
      { silver: 160, timber: 1, iron: 2, herb: 0, effect: '解锁装备锻造至 +1（兵刃/冬甲/行囊）' },
      { silver: 420, timber: 2, iron: 4, herb: 0, effect: '解锁装备锻造至 +2 · 强化耗铁减少' },
      { silver: 860, timber: 3, iron: 6, herb: 0, effect: '解锁神兵锻造至 +3 · 出征附带免费磨刀锋锐' },
    ],
  },
  {
    id: 'clinic',
    name: '安道全医馆',
    short: '安氏医馆',
    plotX: 0.75,
    plotY: 0.68,
    maxLv: 3,
    levels: [
      { silver: 150, timber: 2, iron: 0, herb: 2, effect: '气血上限 +18 · 出征加赠止血麻布' },
      { silver: 360, timber: 3, iron: 1, herb: 4, effect: '气血上限 +38 · 出征免费配白玉金疮药' },
      { silver: 740, timber: 4, iron: 2, herb: 6, effect: '气血上限 +60 · 失温与流血抗性大增' },
    ],
  },
  {
    id: 'tavern',
    name: '朱贵酒肆栈',
    short: '朱贵酒肆',
    plotX: 0.14,
    plotY: 0.78,
    maxLv: 3,
    levels: [
      { silver: 160, timber: 2, iron: 0, herb: 1, effect: '销赃卖价 +15% · 开局探明 1 处宝库暗码' },
      { silver: 400, timber: 4, iron: 1, herb: 2, effect: '销赃卖价 +28% · 开局探明 2 处宝库暗码' },
      { silver: 820, timber: 5, iron: 2, herb: 3, effect: '销赃卖价 +42% · 探明全部 3 处官库暗码！' },
    ],
  },
  {
    id: 'watchtower',
    name: '山寨瞭望哨',
    short: '瞭望哨塔',
    plotX: 0.88,
    plotY: 0.42,
    maxLv: 3,
    levels: [
      { silver: 130, timber: 2, iron: 1, herb: 0, effect: '探索视野 +25% · 官府警力增援延迟 +20%' },
      { silver: 340, timber: 4, iron: 2, herb: 0, effect: '探索视野 +50% · 官府通缉消星提速 +30%' },
      { silver: 700, timber: 6, iron: 3, herb: 0, effect: '开局标明三处劫案据点 · 警力延迟 +55%' },
    ],
  },
]

export const MERCENARIES = [
  {
    id: 'shixiu',
    name: '石秀',
    title: '拼命三郎',
    role: '贴身近卫',
    skillId: 'shixiu_triple_cleave',
    hireCost: 220,
    hp: 135,
    damage: 24,
    speed: 6.2,
    weapon: 'sabre',
    ranged: false,
    color: '#783226',
    cloak: '#a67232',
    desc: '敏锐稳健的贴身护卫，主动截杀近身官军；绝学【拼命三叠斩】连劈三道墨红弧刃。',
  },
  {
    id: 'shiqian',
    name: '时迁',
    title: '鼓上蚤',
    role: '潜行摸金',
    skillId: 'shiqian_shadow_step',
    hireCost: 260,
    hp: 95,
    damage: 19,
    speed: 6.9,
    weapon: 'sabre',
    ranged: false,
    stealthBonus: true,
    lootBonus: 0.20,
    color: '#4a5040',
    cloak: '#2a2e26',
    desc: '感应 28 米密押、翻箱提速 40%、奇珍 +20% 赏银；绝学【踏雪无痕影】迷烟致盲并疾隐。',
  },
  {
    id: 'huarong',
    name: '花荣',
    title: '小李广',
    role: '远程神箭',
    skillId: 'huarong_star_volley',
    hireCost: 340,
    hp: 115,
    damage: 28,
    speed: 6.0,
    weapon: 'bow',
    ranged: true,
    color: '#6b1e24',
    cloak: '#262932',
    desc: '百步穿杨的神箭好汉！远程狙杀弓弩手；绝学【穿杨七星箭】唤起北斗星阵五箭贯射。',
  },
  {
    id: 'wusong',
    name: '武松',
    title: '行者',
    role: '伏虎破阵',
    skillId: 'wusong_tiger_palm',
    hireCost: 380,
    hp: 175,
    damage: 32,
    speed: 6.4,
    weapon: 'sabre',
    ranged: false,
    color: '#20222a',
    cloak: '#b8762c',
    desc: '景阳打虎行者，双戒刀刚猛破防！绝学【醉步伏虎杀】一掌抽成水墨黑白，破甲重创兼回暖。',
  },
  {
    id: 'likui',
    name: '李逵',
    title: '黑旋风',
    role: '狂战破阵',
    skillId: 'likui_whirlwind_axe',
    hireCost: 420,
    hp: 210,
    damage: 34,
    speed: 5.8,
    weapon: 'axe',
    ranged: false,
    color: '#1c181a',
    cloak: '#141114',
    desc: '皮糙肉厚、双斧重劈破防！绝学【旋风排头砍】卷起双层黑风飓刃 360° 破阵清场。',
  },
]

export function getScaledBuildCost(bDef, nextLvIdx, traits = []) {
  const raw = bDef.levels[nextLvIdx]
  if (!raw) return null
  const discount = Array.isArray(traits) && traits.includes('brotherhood') ? 0.85 : 1.0
  const m = BALANCE.economy.buildCostMult * discount
  return {
    silver: Math.max(20, Math.round(raw.silver * m)),
    timber: Math.max(0, Math.round(raw.timber * m)),
    iron: Math.max(0, Math.round(raw.iron * m)),
    herb: Math.max(0, Math.round(raw.herb * m)),
    effect: raw.effect,
  }
}

export function getForgeCost(currentLv) {
  const m = BALANCE.economy.forgeCostMult
  const baseSilver = [120, 280, 560][currentLv] || 999
  const baseIron = [1, 2, 4][currentLv] || 9
  return {
    silver: Math.max(20, Math.round(baseSilver * m)),
    iron: Math.max(1, Math.round(baseIron * m)),
  }
}

export function getMaxDeployableMercs(camp) {
  const hLv = camp?.hall || 0
  return hLv >= 2 ? 2 : hLv >= 1 ? 1 : 0
}

export function getRefugeeCapacity(camp) {
  const rLv = Math.max(1, camp?.refugee || 1)
  return rLv >= 3 ? 24 : rLv >= 2 ? 12 : 6
}

export function getSellPriceMultiplier(camp, traits = []) {
  const tLv = camp?.tavern || 0
  const bonus = tLv === 3 ? 0.42 : tLv === 2 ? 0.28 : tLv === 1 ? 0.15 : 0
  const traitBonus = Array.isArray(traits) && traits.includes('fortune') ? 0.15 : 0
  return BALANCE.economy.sellPriceMult + bonus + traitBonus
}

/**
 * Animated 2D Pixel Liangshan Stronghold Diorama!
 * Renders falling snow, flickering central bonfire, evolving Song timber buildings (Lv 0 -> 3),
 * curling chimney smoke, fluttering flags, and strolling hired mercenaries!
 */
export class CampDioramaRenderer {
  constructor(canvas) {
    this.canvas = canvas
    this.w = 260
    this.h = 84
    this.scale = 2
    canvas.width = this.w * this.scale
    canvas.height = this.h * this.scale
    this.ctx = canvas.getContext('2d')
    this.ctx.imageSmoothingEnabled = false
    this.labelsToDraw = []
    this.snow = Array.from({ length: 46 }, () => ({
      x: Math.random() * this.w,
      y: Math.random() * this.h,
      sp: 8 + Math.random() * 14,
    }))
    this.smoke = Array.from({ length: 18 }, (_, i) => ({
      x: 0, y: 0, t: (i / 18) * 3,
    }))
    this.time = 0
  }

  _drawTree(ctx, x, y, scale = 1) {
    const ix = Math.round(x), iy = Math.round(y)
    ctx.fillStyle = '#3c2a1e'
    ctx.fillRect(ix - 1, iy - 4, 2, 5)
    ctx.fillStyle = '#2d4536'
    ctx.fillRect(ix - 4 * scale, iy - 7 * scale, 8 * scale, 4 * scale)
    ctx.fillRect(ix - 3 * scale, iy - 10 * scale, 6 * scale, 4 * scale)
    ctx.fillStyle = '#c8d4e0'
    ctx.fillRect(ix - 3 * scale, iy - 11 * scale, 6 * scale, 2)
    ctx.fillRect(ix - 4 * scale, iy - 8 * scale, 3 * scale, 1)
  }

  _drawBuilding(ctx, def, lv, t) {
    const bx = Math.round(def.plotX * this.w)
    const by = Math.round(def.plotY * this.h)

    if (lv <= 0) {
      // Unbuilt snowy foundation stakes (invites building!)
      ctx.fillStyle = 'rgba(20, 16, 12, 0.35)'
      ctx.fillRect(bx - 12, by - 4, 24, 9)
      ctx.fillStyle = '#6b533b'
      ctx.fillRect(bx - 11, by - 6, 2, 6)
      ctx.fillRect(bx + 9, by - 6, 2, 6)
      ctx.fillRect(bx - 11, by + 1, 22, 1)
      this.labelsToDraw.push({ text: def.short, x: bx, y: by + 9, built: false })
      return
    }

    const isHall = def.id === 'hall'
    const isTower = def.id === 'watchtower'
    const bw = isHall ? 26 + lv * 4 : isTower ? 12 + lv * 2 : 18 + lv * 3
    const bh = isTower ? 18 + lv * 5 : 10 + lv * 2

    // Snow ground shadow
    ctx.fillStyle = 'rgba(12, 14, 20, 0.45)'
    ctx.fillRect(bx - bw * 0.5 + 2, by - 2, bw, 7)

    // Wall body (Hall/Clinic crimson accents, Smith stone, Tavern wood)
    ctx.fillStyle = isHall || def.id === 'clinic' ? (lv >= 2 ? '#7d2a24' : '#634836')
      : def.id === 'smith' ? '#585c66' : '#6e4e36'
    ctx.fillRect(bx - bw * 0.5, by - bh, bw, bh)
    ctx.strokeStyle = '#14100d'
    ctx.lineWidth = 1
    ctx.strokeRect(bx - bw * 0.5 + 0.5, by - bh + 0.5, bw - 1, bh - 1)

    // Glowing warm pixel windows!
    const flicker = Math.sin(t * 9 + bx) > -0.3 ? '#ffbe55' : '#e0862e'
    ctx.fillStyle = flicker
    ctx.fillRect(bx - 2, by - 6, 4, 4)
    if (bw >= 24) {
      ctx.fillRect(bx - bw * 0.35, by - 6, 3, 3)
      ctx.fillRect(bx + bw * 0.35 - 3, by - 6, 3, 3)
    }

    // Sweeping Snow-Capped Song Tile Roof!
    const roofW = bw + 8
    const roofY = by - bh
    ctx.fillStyle = lv >= 3 ? '#3b4a5e' : '#4a5566'
    ctx.beginPath()
    ctx.moveTo(bx - roofW * 0.5, roofY + 1)
    ctx.lineTo(bx, roofY - 7 - lv)
    ctx.lineTo(bx + roofW * 0.5, roofY + 1)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    // Snow cap along roof slope
    ctx.fillStyle = '#dce4ee'
    ctx.fillRect(bx - roofW * 0.36, roofY - 3 - lv * 0.5, roofW * 0.72, 2)
    if (lv >= 3) {
      // Golden imperial ridge ornament for Lv 3 max!
      ctx.fillStyle = '#ebbf5a'
      ctx.fillRect(bx - 5, roofY - 8 - lv, 10, 2)
    }

    // Smithy anvil spark / Chimney smoke / Fluttering Crimson Banner!
    if (def.id === 'smith' || def.id === 'tavern' || def.id === 'clinic') {
      const sy = roofY - 9 - ((t * 14 + bx) % 12)
      const sx = bx + 5 + Math.sin(t * 3 + bx) * 2
      ctx.fillStyle = 'rgba(210, 218, 228, 0.55)'
      ctx.fillRect(Math.round(sx), Math.round(sy), 3, 3)
    }
    if (isHall || isTower) {
      const fx = bx + bw * 0.5 + 2
      ctx.fillStyle = '#4a3525'
      ctx.fillRect(fx, by - bh - 8, 1, bh + 8)
      const wave = Math.round(Math.sin(t * 6 + bx) * 1.5)
      ctx.fillStyle = '#b52e24'
      ctx.fillRect(fx + 1, by - bh - 8, 6, 4)
      ctx.fillRect(fx + 5, by - bh - 7 + wave, 3, 3)
    }

    // Queue crisp native-resolution building label so text never pixel-blurs or overlaps roofs!
    this.labelsToDraw.push({ text: `${def.short} Lv.${lv}`, x: bx, y: by + 8, built: true })
  }

  _drawMiniChibi(ctx, x, y, bodyCol, cloakCol, hasHat = false, t = 0) {
    const bob = Math.round(Math.abs(Math.sin(t * 6 + x)) * 1)
    const ix = Math.round(x), iy = Math.round(y) - bob
    ctx.fillStyle = 'rgba(0,0,0,0.4)'
    ctx.fillRect(ix - 2, Math.round(y) + 1, 5, 2)
    ctx.fillStyle = cloakCol
    ctx.fillRect(ix - 3, iy - 4, 2, 4)
    ctx.fillStyle = bodyCol
    ctx.fillRect(ix - 1, iy - 5, 3, 5)
    ctx.fillStyle = '#e4bfa0'
    ctx.fillRect(ix - 1, iy - 8, 3, 3)
    if (hasHat) {
      ctx.fillStyle = '#b82e24'
      ctx.fillRect(ix - 1, iy - 9, 3, 1)
      ctx.fillRect(ix - 3, iy - 9, 2, 1)
    }
  }

  render(dt, save) {
    this.time += dt
    const ctx = this.ctx
    const W = this.w, H = this.h
    this.labelsToDraw = []
    ctx.save()
    ctx.scale(this.scale, this.scale)

    // 1. Twilight Snowy Mountain Sky + Horizon Silhouette
    const grad = ctx.createLinearGradient(0, 0, 0, H)
    grad.addColorStop(0, '#162033')
    grad.addColorStop(0.42, '#273348')
    grad.addColorStop(0.45, '#464a50')
    grad.addColorStop(1, '#36322b')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, W, H)

    // Distant snowy peaks silhouette
    ctx.fillStyle = '#202b3e'
    ctx.beginPath()
    ctx.moveTo(0, 38); ctx.lineTo(34, 18); ctx.lineTo(76, 33); ctx.lineTo(124, 14)
    ctx.lineTo(175, 30); ctx.lineTo(222, 16); ctx.lineTo(W, 34); ctx.lineTo(W, 44); ctx.lineTo(0, 44)
    ctx.fill()

    // Snow patches on stronghold clearing
    ctx.fillStyle = 'rgba(210, 220, 232, 0.25)'
    ctx.fillRect(10, 44, 65, 18); ctx.fillRect(165, 48, 82, 24); ctx.fillRect(88, 66, 75, 14)

    // Background pine trees framing Liangshan
    for (const [tx, ty] of [[12, 46], [34, 42], [96, 40], [164, 41], [218, 46], [248, 52], [44, 78], [214, 78]]) {
      this._drawTree(ctx, tx, ty, 1)
    }

    // 2. Central Flickering Liangshan Bonfire!
    const fx = Math.round(W * 0.5), fy = Math.round(H * 0.72)
    const fireR = 26 + Math.sin(this.time * 10) * 3
    const fg = ctx.createRadialGradient(fx, fy, 2, fx, fy, fireR)
    fg.addColorStop(0, 'rgba(255, 165, 58, 0.52)')
    fg.addColorStop(1, 'rgba(255, 120, 30, 0)')
    ctx.fillStyle = fg
    ctx.beginPath(); ctx.arc(fx, fy, fireR, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#4f3b2b'; ctx.fillRect(fx - 4, fy, 8, 2)
    ctx.fillStyle = '#ff6b22'; ctx.fillRect(fx - 3, fy - 4, 6, 4)
    ctx.fillStyle = '#ffe268'; ctx.fillRect(fx - 1, fy - 5 - Math.round(Math.sin(this.time * 14) * 1), 3, 4)

    // 3. Draw All 5 Stronghold Buildings (sorted back-to-front by Y!)
    const sorted = [...CAMP_BUILDINGS].sort((a, b) => a.plotY - b.plotY)
    for (const b of sorted) {
      const lv = (save.camp && save.camp[b.id]) || 0
      this._drawBuilding(ctx, b, lv, this.time)
    }

    // 4. Strolling Hero (Lin Chong) + All Hired Mercenaries alive in camp!
    this._drawMiniChibi(ctx, fx - 14 + Math.sin(this.time * 0.6) * 4, fy + 2, '#1f2b3f', '#a62c22', true, this.time)
    const hired = save.hiredMercs || []
    hired.forEach((mId, idx) => {
      const m = MERCENARIES.find((x) => x.id === mId)
      if (!m) return
      const ang = this.time * (0.45 + idx * 0.12) + idx * 1.9
      const mx = fx + Math.cos(ang) * (24 + idx * 11)
      const my = fy - 2 + Math.sin(ang) * 7
      this._drawMiniChibi(ctx, mx, my, m.color, m.cloak, false, this.time + idx)
    })

    // 5. Gentle falling pixel snow over the stronghold
    ctx.fillStyle = 'rgba(232, 240, 250, 0.85)'
    for (const s of this.snow) {
      s.x += 12 * dt
      s.y += s.sp * dt
      if (s.x > W) s.x -= W
      if (s.y > H) { s.y -= H; s.x = Math.random() * W }
      ctx.fillRect(Math.round(s.x), Math.round(s.y), 1, 1)
    }
    ctx.restore()

    // 6. Crisp high-res labels over the 2x chunky pixel diorama!
    ctx.font = 'bold 11px "Microsoft YaHei", sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    for (const lb of this.labelsToDraw) {
      const lx = Math.round(lb.x * this.scale)
      const ly = Math.round(lb.y * this.scale)
      const tw = ctx.measureText(lb.text).width + 10
      ctx.fillStyle = lb.built ? 'rgba(20, 15, 11, 0.78)' : 'rgba(24, 20, 16, 0.62)'
      ctx.fillRect(lx - tw * 0.5, ly - 7, tw, 14)
      ctx.fillStyle = lb.built ? '#f4e0ad' : '#bfb39c'
      ctx.fillText(lb.text, lx, ly + 0.5)
    }
  }
}
