import * as THREE from 'three'
import { BALANCE } from './balance.js'

/**
 * 《聚义》宗师级多拍演出 + 反纸片 3D 武学技能系统
 * - 长 CD 高辨识度绝学定位（14s–26s），每一招均为「起势蓄力慢镜演出 → 多段人物特色爆发 → 定格余韵」完整三幕演出
 * - 与主角 3D 骨骼武学演出 (`hero.startSkillPose`)、电影机位推拉与时缓 (`cinema`)、黑边幕布、竖排书法与环境抽色深度联动
 * - 严格保留五条反纸片特效规范：真 3D 网格 + 深度遮挡 + 亮度预算 + 非线性曲线 + 粒子点缀
 */

export const SKILLS = {
  basic_snow_slash: {
    id: 'basic_snow_slash',
    name: '孤鸿破雪斩',
    calligraphy: '孤鸿破雪',
    seal: '林',
    ownerMercId: null,
    ownerLabel: '豹子头 · 林冲枪棒绝艺',
    tier: 'basic',
    cooldown: 14.0,
    staminaCost: 22,
    range: 5.2,
    damageMult: 1.75,
    poiseDmg: 72,
    audioStyle: 'blade',
    badgeColor: '#d8eeff',
    accentHex: '#9ed8ff',
    iconChar: '雪',
    shortTag: '两段 · 突刺横扫',
    desc: '林冲八十万禁军枪棒真传：低身压势聚霜，先以【破雪突刺】贯阵，再回马横扫【孤鸿寒月弧】，命中致敌寒霜迟缓 3.5 秒。',
  },
  shixiu_triple_cleave: {
    id: 'shixiu_triple_cleave',
    name: '拼命三叠斩',
    calligraphy: '拼命三叠',
    seal: '煞',
    ownerMercId: 'shixiu',
    ownerLabel: '拼命三郎 · 石秀绝学',
    tier: 'hero',
    learnCost: 140,
    cooldown: 20.0,
    staminaCost: 28,
    range: 5.4,
    damageMult: 2.55,
    poiseDmg: 120,
    audioStyle: 'blade',
    badgeColor: '#ff7056',
    accentHex: '#e63c28',
    iconChar: '拼',
    shortTag: '三连 · 跃劈灼烧',
    desc: '石秀舍身搏命三叠斩：墨斩起手 → 朱砂烈焰十字交错 → 跃空血莲裂地重劈！气血越低威力越高（至高 +55%），并附烈焰灼烧。',
  },
  shiqian_shadow_step: {
    id: 'shiqian_shadow_step',
    name: '踏雪无痕影',
    calligraphy: '踏雪无痕',
    seal: '影',
    ownerMercId: 'shiqian',
    ownerLabel: '鼓上蚤 · 时迁绝学',
    tier: 'hero',
    learnCost: 160,
    cooldown: 18.0,
    staminaCost: 24,
    range: 6.2,
    damageMult: 1.65,
    poiseDmg: 78,
    audioStyle: 'shadow',
    badgeColor: '#76e8b8',
    accentHex: '#48c896',
    iconChar: '影',
    shortTag: '瞬闪 · 脱战窃银',
    desc: '时迁独门梁上轻功：掷下八卦寒烟瞬闪至敌后背刺，致盲周身敌兵 3.6 秒、强行令小怪脱战、顺手窃取碎银，并获 4 秒踏雪疾隐！',
  },
  huarong_star_volley: {
    id: 'huarong_star_volley',
    name: '穿杨七星箭',
    calligraphy: '穿杨七星',
    seal: '星',
    ownerMercId: 'huarong',
    ownerLabel: '小李广 · 花荣绝学',
    tier: 'hero',
    learnCost: 200,
    cooldown: 28.0,
    staminaCost: 36,
    range: 12.5,
    damageMult: 1.65,
    poiseDmg: 58,
    audioStyle: 'star',
    badgeColor: '#a6d2ff',
    accentHex: '#88c0ff',
    iconChar: '星',
    shortTag: '仰射 · 星雨压制',
    desc: '花荣神臂雕弓绝技：退步仰天引弓唤起【北斗七星苍穹阵】，三矢破空后七道星光箭雨依次贯落压制敌阵。',
  },
  likui_whirlwind_axe: {
    id: 'likui_whirlwind_axe',
    name: '旋风排头砍',
    calligraphy: '黑旋风砍',
    seal: '狂',
    ownerMercId: 'likui',
    ownerLabel: '黑旋风 · 李逵绝学',
    tier: 'hero',
    learnCost: 220,
    cooldown: 22.0,
    staminaCost: 30,
    range: 5.8,
    damageMult: 2.90,
    poiseDmg: 160,
    audioStyle: 'whirl',
    badgeColor: '#ffb24e',
    accentHex: '#ff8c2c',
    iconChar: '旋',
    shortTag: '霸体 · 持续旋风',
    desc: '李逵天杀双板斧狂旋：怒啸起霸体减伤 55%，化作可操控移动的 3D 黑风双斧龙卷连续狂劈四段，收招跃砸震裂雪地击飞群敌！',
  },
  wusong_tiger_palm: {
    id: 'wusong_tiger_palm',
    name: '醉步伏虎杀',
    calligraphy: '醉打伏虎',
    seal: '虎',
    ownerMercId: 'wusong',
    ownerLabel: '行者 · 武松绝学',
    tier: 'hero',
    learnCost: 240,
    cooldown: 26.0,
    staminaCost: 30,
    range: 6.8,
    damageMult: 3.35,
    poiseDmg: 220,
    audioStyle: 'tiger',
    badgeColor: '#ff644e',
    accentHex: '#d82e20',
    iconChar: '虎',
    shortTag: '醉步 · 抽墨伏虎',
    desc: '武松景阳冈打虎绝杀：醉步仰饮瞬间抽空天地色彩入黑白水墨，三影扑杀唤出【墨虎啸魂图腾】撕裂双爪，跃空镇岳一掌回血回暖！',
  },
  luzhishen_zen_smash: {
    id: 'luzhishen_zen_smash',
    name: '水磨禅杖震',
    calligraphy: '禅杖镇岳',
    seal: '禅',
    ownerMercId: 'luzhishen',
    ownerLabel: '花和尚 · 鲁智深绝学',
    tier: 'hero',
    learnCost: 220,
    cooldown: 22.0,
    staminaCost: 30,
    range: 6.4,
    damageMult: 3.05,
    poiseDmg: 210,
    audioStyle: 'tiger',
    badgeColor: '#f6a84e',
    accentHex: '#d46a22',
    iconChar: '禅',
    shortTag: '镇岳 · 范围破韧',
    desc: '二龙山鲁智深六十二斤水磨禅杖绝艺：横扫蓄势后凌空重砸雪地，掀双层赤金震地波击飞群敌并致眩晕破韧！',
  },
  lujunyi_qilin_spear: {
    id: 'lujunyi_qilin_spear',
    name: '麒麟碎岳枪',
    calligraphy: '麒麟碎岳',
    seal: '麟',
    ownerMercId: 'lujunyi',
    ownerLabel: '玉麒麟 · 卢俊义绝学',
    tier: 'hero',
    learnCost: 320,
    cooldown: 24.0,
    staminaCost: 32,
    range: 7.4,
    damageMult: 3.55,
    poiseDmg: 240,
    audioStyle: 'blade',
    badgeColor: '#6ef2c4',
    accentHex: '#2eb88a',
    iconChar: '麟',
    shortTag: '三连 · 翠金贯阵',
    desc: '河北三绝玉麒麟无双枪法：踏步连出两道翠金破风龙枪贯阵，终招【麒麟碎岳】裂地纵贯，重甲精英一枪破防！',
  },
  gongsunsheng_five_thunder: {
    id: 'gongsunsheng_five_thunder',
    name: '五雷天心诀',
    calligraphy: '五雷天心',
    seal: '雷',
    ownerMercId: 'gongsunsheng',
    ownerLabel: '入云龙 · 公孙胜绝学',
    tier: 'hero',
    learnCost: 360,
    cooldown: 28.0,
    staminaCost: 36,
    range: 11.5,
    damageMult: 2.95,
    poiseDmg: 175,
    audioStyle: 'star',
    badgeColor: '#8ad8ff',
    accentHex: '#48a4f0',
    iconChar: '雷',
    shortTag: '八卦 · 五雷轰顶',
    desc: '蓟州二仙山天闲星正宗道法：踏罡展【金色八卦雷阵】，连降五道青金天雷轰击敌阵，感电灼烧兼大范围致盲！',
  },
}

export const SKILL_ORDER = [
  'basic_snow_slash',
  'shixiu_triple_cleave',
  'shiqian_shadow_step',
  'luzhishen_zen_smash',
  'wusong_tiger_palm',
  'huarong_star_volley',
  'likui_whirlwind_axe',
  'lujunyi_qilin_spear',
  'gongsunsheng_five_thunder',
]

export function getSkillByMercId(mercId) {
  return Object.values(SKILLS).find((s) => s.ownerMercId === mercId) || null
}

// ============================================================================
// Non-Linear Easing Curves
// ============================================================================
function easeInCubic(t) { return t * t * t }
function easeOutExpo(t) { return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t) }
function easeOutQuad(t) { return 1 - (1 - t) * (1 - t) }
function easeOutQuart(t) { return 1 - Math.pow(1 - t, 4) }

// ============================================================================
// High-Res Pre-Baked Transparent Alpha Texture Library
// ============================================================================
function makeCanvasTex(w, h, drawFn, repeatX = false, repeatY = false) {
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  const ctx = c.getContext('2d')
  ctx.clearRect(0, 0, w, h)
  drawFn(ctx, w, h)
  const tex = new THREE.CanvasTexture(c)
  tex.wrapS = repeatX ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping
  tex.wrapT = repeatY ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping
  tex.minFilter = THREE.LinearFilter
  tex.magFilter = THREE.LinearFilter
  tex.needsUpdate = true
  return tex
}

function buildSkillTextureLibrary() {
  // 1. Celestial Star-Plate Ground Decal
  const starDisk = makeCanvasTex(512, 512, (ctx, w, h) => {
    const cx = w * 0.5, cy = h * 0.5
    ctx.lineCap = 'round'
    for (const [r, lw, a] of [[236, 3.5, 0.95], [220, 1.8, 0.72], [176, 2.6, 0.88], [134, 1.6, 0.65], [76, 2.2, 0.82]]) {
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2)
      ctx.lineWidth = lw; ctx.strokeStyle = `rgba(220, 232, 255, ${a})`; ctx.stroke()
    }
    for (let i = 0; i < 36; i++) {
      const ang = (i / 36) * Math.PI * 2
      const r0 = i % 3 === 0 ? 176 : 204
      ctx.beginPath()
      ctx.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0)
      ctx.lineTo(cx + Math.cos(ang) * 234, cy + Math.sin(ang) * 234)
      ctx.lineWidth = i % 3 === 0 ? 2.4 : 1.2
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(252, 230, 168, 0.92)' : 'rgba(188, 208, 250, 0.6)'
      ctx.stroke()
    }
    const trigrams = [[1, 1, 1], [0, 1, 1], [1, 0, 1], [0, 0, 1], [1, 1, 0], [0, 1, 0], [1, 0, 0], [0, 0, 0]]
    trigrams.forEach((bars, idx) => {
      const ang = (idx / 8) * Math.PI * 2
      ctx.save()
      ctx.translate(cx + Math.cos(ang) * 198, cy + Math.sin(ang) * 198)
      ctx.rotate(ang + Math.PI * 0.5)
      ctx.fillStyle = 'rgba(248, 224, 152, 0.92)'
      bars.forEach((solid, b) => {
        const y = (b - 1) * 7
        if (solid) ctx.fillRect(-16, y - 2, 32, 3.6)
        else { ctx.fillRect(-16, y - 2, 13, 3.6); ctx.fillRect(3, y - 2, 13, 3.6) }
      })
      ctx.restore()
    })
    ctx.beginPath()
    for (let i = 0; i <= 8; i++) {
      const ang = (i / 8) * Math.PI * 2
      const x = cx + Math.cos(ang) * 134, y = cy + Math.sin(ang) * 134
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y)
    }
    ctx.lineWidth = 1.8; ctx.strokeStyle = 'rgba(176, 198, 255, 0.72)'; ctx.stroke()
  })

  // 2. Ceiling Big Dipper Constellation (北斗七星穹顶)
  const starCeiling = makeCanvasTex(512, 512, (ctx, w, h) => {
    const cx = w * 0.5, cy = h * 0.5
    ctx.beginPath(); ctx.arc(cx, cy, 238, 0, Math.PI * 2)
    ctx.lineWidth = 3.6; ctx.strokeStyle = 'rgba(245, 248, 255, 0.96)'; ctx.stroke()
    ctx.beginPath(); ctx.arc(cx, cy, 224, 0, Math.PI * 2)
    ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(248, 218, 138, 0.75)'; ctx.stroke()

    const dipper = [
      [112, 232], [176, 206], [234, 214], [292, 248],
      [304, 316], [376, 326], [394, 256],
    ]
    ctx.beginPath()
    dipper.forEach(([x, y], i) => { if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y) })
    ctx.lineTo(dipper[3][0], dipper[3][1])
    ctx.lineWidth = 4.2; ctx.strokeStyle = 'rgba(248, 250, 255, 0.98)'; ctx.stroke()
    ctx.lineWidth = 9.0; ctx.strokeStyle = 'rgba(160, 210, 255, 0.40)'; ctx.stroke()

    dipper.forEach(([x, y]) => {
      const g = ctx.createRadialGradient(x, y, 1, x, y, 24)
      g.addColorStop(0, 'rgba(255, 255, 255, 1)')
      g.addColorStop(0.28, 'rgba(222, 240, 255, 0.92)')
      g.addColorStop(1, 'rgba(140, 185, 255, 0)')
      ctx.fillStyle = g
      ctx.beginPath(); ctx.arc(x, y, 24, 0, Math.PI * 2); ctx.fill()
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.6
      ctx.beginPath(); ctx.moveTo(x - 21, y); ctx.lineTo(x + 21, y); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(x, y - 21); ctx.lineTo(x, y + 21); ctx.stroke()
    })
  })

  // 3. UV-Scrolled 3D Cylinder Star-Cloud Wall
  const starWall = makeCanvasTex(512, 256, (ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, 0, h)
    bg.addColorStop(0, 'rgba(186, 174, 245, 0)')
    bg.addColorStop(0.18, 'rgba(162, 148, 232, 0.55)')
    bg.addColorStop(0.55, 'rgba(128, 122, 208, 0.42)')
    bg.addColorStop(0.85, 'rgba(196, 184, 248, 0.65)')
    bg.addColorStop(1, 'rgba(232, 224, 255, 0)')
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h)

    for (let k = 0; k < 6; k++) {
      const baseY = 38 + k * 34
      ctx.beginPath()
      for (let x = 0; x <= w; x += 8) {
        const y = baseY + Math.sin((x / w) * Math.PI * 4 + k * 1.1) * 14 + Math.cos((x / w) * Math.PI * 2 - k) * 7
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y)
      }
      ctx.lineWidth = k % 2 === 0 ? 5.5 : 2.6
      ctx.strokeStyle = k % 2 === 0 ? 'rgba(238, 228, 255, 0.78)' : 'rgba(188, 212, 255, 0.52)'
      ctx.stroke()
    }
    for (let i = 0; i < 16; i++) {
      const x = (i / 16) * w + 4
      const rg = ctx.createLinearGradient(0, 12, 0, h - 12)
      rg.addColorStop(0, 'rgba(255,255,255,0)')
      rg.addColorStop(0.25, 'rgba(232,240,255,0.68)')
      rg.addColorStop(0.75, 'rgba(205,215,255,0.45)')
      rg.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = rg; ctx.fillRect(x, 12, 2.2, h - 24)
    }
  }, true, false)

  // 4. Crisp Blade Crescent Slash Arc Texture
  const slashArc = makeCanvasTex(512, 128, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, h, 0, 0)
    g.addColorStop(0.0, 'rgba(255,255,255,0)')
    g.addColorStop(0.28, 'rgba(220,232,245,0.34)')
    g.addColorStop(0.68, 'rgba(255,255,255,0.92)')
    g.addColorStop(0.88, 'rgba(255,255,255,1.0)')
    g.addColorStop(1.0, 'rgba(255,255,255,0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.moveTo(0, h * 0.92)
    ctx.quadraticCurveTo(w * 0.45, h * 0.02, w, h * 0.32)
    ctx.quadraticCurveTo(w * 0.65, h * 0.72, 0, h * 0.96)
    ctx.closePath()
    ctx.fill()

    ctx.strokeStyle = 'rgba(255,255,255,0.90)'
    for (let i = 0; i < 7; i++) {
      ctx.beginPath()
      const yOff = 18 + i * 11
      ctx.moveTo(w * (0.08 + i * 0.04), h - yOff * 0.4)
      ctx.quadraticCurveTo(w * 0.52, yOff * 0.7, w * (0.98 - i * 0.03), yOff + 12)
      ctx.lineWidth = i === 0 ? 4.4 : 1.7
      ctx.stroke()
    }
  })

  // 5. Stark Chinese Ink-Wash Ground Fan Sweep
  const inkFan = makeCanvasTex(512, 512, (ctx, w, h) => {
    const cx = w * 0.5, cy = h * 0.92
    for (let i = 0; i < 58; i++) {
      const frac = i / 57
      const ang = -Math.PI * 0.5 + (frac - 0.5) * 1.95
      const len = 290 + Math.sin(i * 4.7) * 85 + Math.cos(i * 11.3) * 45
      const w0 = 6 + (i % 5) * 4.5
      const grad = ctx.createLinearGradient(cx, cy, cx + Math.cos(ang) * len, cy + Math.sin(ang) * len)
      grad.addColorStop(0, 'rgba(18, 16, 18, 0.0)')
      grad.addColorStop(0.18, 'rgba(14, 13, 16, 0.88)')
      grad.addColorStop(0.72, 'rgba(28, 27, 32, 0.72)')
      grad.addColorStop(1, 'rgba(40, 40, 46, 0.0)')
      ctx.strokeStyle = grad
      ctx.lineWidth = w0
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(cx + Math.cos(ang) * 26, cy + Math.sin(ang) * 26)
      ctx.lineTo(cx + Math.cos(ang) * len, cy + Math.sin(ang) * len)
      ctx.stroke()
    }
    ctx.strokeStyle = 'rgba(10, 9, 12, 0.95)'
    ctx.lineWidth = 10
    ctx.beginPath()
    ctx.arc(cx, cy, 355, -Math.PI * 0.5 - 0.88, -Math.PI * 0.5 + 0.88)
    ctx.stroke()
    ctx.strokeStyle = 'rgba(236, 232, 224, 0.82)'
    ctx.lineWidth = 3.2
    ctx.beginPath()
    ctx.arc(cx, cy, 366, -Math.PI * 0.5 - 0.82, -Math.PI * 0.5 + 0.82)
    ctx.stroke()
    for (let k = 0; k < 44; k++) {
      const ang = -Math.PI * 0.5 + (((k * 37) % 100) / 100 - 0.5) * 2.05
      const r = 340 + ((k * 53) % 115)
      const sz = 2.5 + (k % 5) * 2.1
      ctx.fillStyle = k % 7 === 0 ? 'rgba(195, 42, 32, 0.86)' : 'rgba(14, 13, 16, 0.9)'
      ctx.beginPath(); ctx.arc(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r, sz, 0, Math.PI * 2); ctx.fill()
    }
  })

  // 6. Shadow Bagua Stealth Ring + Bamboo Leaves
  const shadowRing = makeCanvasTex(512, 512, (ctx, w, h) => {
    const cx = w * 0.5, cy = h * 0.5
    ctx.strokeStyle = 'rgba(138, 224, 192, 0.92)'; ctx.lineWidth = 3.2
    ctx.beginPath(); ctx.arc(cx, cy, 228, 0, Math.PI * 2); ctx.stroke()
    ctx.strokeStyle = 'rgba(30, 52, 46, 0.85)'; ctx.lineWidth = 14
    ctx.beginPath(); ctx.arc(cx, cy, 206, 0, Math.PI * 2); ctx.stroke()
    ctx.strokeStyle = 'rgba(168, 240, 212, 0.82)'; ctx.lineWidth = 2.0
    ctx.beginPath(); ctx.arc(cx, cy, 184, 0, Math.PI * 2); ctx.stroke()
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2
      ctx.beginPath()
      ctx.arc(cx, cy, 152, a, a + 0.48)
      ctx.lineWidth = 4.5; ctx.strokeStyle = 'rgba(150, 234, 202, 0.88)'; ctx.stroke()
      ctx.save()
      ctx.translate(cx + Math.cos(a + 0.25) * 206, cy + Math.sin(a + 0.25) * 206)
      ctx.rotate(a + 1.1)
      ctx.fillStyle = 'rgba(204, 250, 230, 0.92)'
      ctx.beginPath(); ctx.ellipse(0, 0, 14, 4.2, 0, 0, Math.PI * 2); ctx.fill()
      ctx.restore()
    }
  })

  // 7. Seamless Diagonal Cyclone Whirlwind Strip
  const whirlwindWall = makeCanvasTex(512, 256, (ctx, w, h) => {
    for (let k = 0; k < 14; k++) {
      const y0 = (k / 14) * h
      ctx.beginPath()
      ctx.moveTo(0, y0)
      ctx.bezierCurveTo(w * 0.33, y0 - 26, w * 0.66, y0 + 26, w, y0)
      ctx.lineWidth = k % 3 === 0 ? 14 : 6
      ctx.strokeStyle = k % 3 === 0 ? 'rgba(24, 20, 22, 0.88)' : 'rgba(255, 218, 158, 0.82)'
      ctx.stroke()
    }
    ctx.globalCompositeOperation = 'destination-in'
    const m = ctx.createLinearGradient(0, 0, 0, h)
    m.addColorStop(0, 'rgba(255,255,255,0)')
    m.addColorStop(0.18, 'rgba(255,255,255,1)')
    m.addColorStop(0.82, 'rgba(255,255,255,1)')
    m.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = m; ctx.fillRect(0, 0, w, h)
    ctx.globalCompositeOperation = 'source-over'
  }, true, false)

  // 8. Radial Ground Crack & Scorch Decal
  const groundCrack = makeCanvasTex(512, 512, (ctx, w, h) => {
    const cx = w * 0.5, cy = h * 0.5
    const g = ctx.createRadialGradient(cx, cy, 12, cx, cy, 220)
    g.addColorStop(0, 'rgba(12, 10, 10, 0.84)')
    g.addColorStop(0.55, 'rgba(24, 18, 16, 0.44)')
    g.addColorStop(1, 'rgba(24, 18, 16, 0)')
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, 220, 0, Math.PI * 2); ctx.fill()
    for (let i = 0; i < 14; i++) {
      const baseAng = (i / 14) * Math.PI * 2 + (i % 3) * 0.08
      let rx = cx + Math.cos(baseAng) * 16, ry = cy + Math.sin(baseAng) * 16
      ctx.beginPath(); ctx.moveTo(rx, ry)
      for (let s = 1; s <= 6; s++) {
        const a = baseAng + Math.sin(i * 5 + s * 3.1) * 0.16
        const step = 32 + (s % 2) * 8
        rx += Math.cos(a) * step; ry += Math.sin(a) * step
        ctx.lineTo(rx, ry)
      }
      ctx.lineWidth = i % 2 === 0 ? 5.2 : 2.8
      ctx.strokeStyle = 'rgba(10, 8, 8, 0.96)'; ctx.stroke()
      ctx.lineWidth = 1.4
      ctx.strokeStyle = 'rgba(235, 162, 74, 0.58)'; ctx.stroke()
    }
  })

  // 9. Bold Triple Ink Tiger Claw Gouge + Vermilion Seal
  const tigerClaw = makeCanvasTex(512, 256, (ctx, w, h) => {
    const offsets = [-54, 0, 54]
    offsets.forEach((oy, idx) => {
      const midY = h * 0.5 + oy
      ctx.beginPath()
      ctx.moveTo(22, midY + 46)
      ctx.quadraticCurveTo(w * 0.48, midY - 48, w - 18, midY - 12)
      ctx.quadraticCurveTo(w * 0.50, midY - 14, 22, midY + 58)
      ctx.closePath()
      ctx.fillStyle = idx === 1 ? 'rgba(12, 10, 12, 0.98)' : 'rgba(20, 18, 22, 0.92)'
      ctx.fill()
      ctx.beginPath()
      ctx.moveTo(46, midY + 38)
      ctx.quadraticCurveTo(w * 0.50, midY - 34, w - 26, midY - 12)
      ctx.lineWidth = idx === 1 ? 5.4 : 2.6
      ctx.strokeStyle = idx === 1 ? 'rgba(226, 44, 32, 0.98)' : 'rgba(244, 238, 226, 0.88)'
      ctx.stroke()
    })
  })

  // 10. Crisp 3D Ink-Wash Martial Afterimage Silhouette
  const afterimageSilh = makeCanvasTex(256, 384, (ctx, w, h) => {
    ctx.fillStyle = 'rgba(14, 13, 16, 0.92)'
    ctx.beginPath(); ctx.arc(w * 0.54, h * 0.20, 26, 0, Math.PI * 2); ctx.fill()
    ctx.beginPath()
    ctx.moveTo(w * 0.46, h * 0.16)
    ctx.quadraticCurveTo(w * 0.18, h * 0.14, w * 0.05, h * 0.28)
    ctx.quadraticCurveTo(w * 0.24, h * 0.27, w * 0.48, h * 0.25)
    ctx.closePath(); ctx.fill()
    ctx.beginPath()
    ctx.moveTo(w * 0.40, h * 0.27); ctx.lineTo(w * 0.72, h * 0.28); ctx.lineTo(w * 0.88, h * 0.46)
    ctx.lineTo(w * 0.68, h * 0.50); ctx.lineTo(w * 0.76, h * 0.86); ctx.lineTo(w * 0.58, h * 0.86)
    ctx.lineTo(w * 0.48, h * 0.64); ctx.lineTo(w * 0.26, h * 0.88); ctx.lineTo(w * 0.14, h * 0.82)
    ctx.lineTo(w * 0.22, h * 0.44); ctx.closePath(); ctx.fill()
    ctx.strokeStyle = 'rgba(242, 238, 228, 0.78)'; ctx.lineWidth = 3
    ctx.beginPath(); ctx.moveTo(w * 0.58, h * 0.13); ctx.quadraticCurveTo(w * 0.76, h * 0.26, w * 0.88, h * 0.46); ctx.stroke()
  })

  // 11. NEW: Converging Martial Qi Charge Ring (Beat 1 起势聚气阵!)
  const chargeRing = makeCanvasTex(512, 512, (ctx, w, h) => {
    const cx = w * 0.5, cy = h * 0.5
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)'; ctx.lineWidth = 5
    ctx.beginPath(); ctx.arc(cx, cy, 228, 0, Math.PI * 2); ctx.stroke()
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)'; ctx.lineWidth = 14
    ctx.beginPath(); ctx.arc(cx, cy, 206, 0, Math.PI * 2); ctx.stroke()
    // 12 inward-sweeping brush qi-streaks
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2
      ctx.beginPath()
      ctx.moveTo(cx + Math.cos(a) * 232, cy + Math.sin(a) * 232)
      ctx.quadraticCurveTo(cx + Math.cos(a + 0.18) * 155, cy + Math.sin(a + 0.18) * 155, cx + Math.cos(a + 0.08) * 86, cy + Math.sin(a + 0.08) * 86)
      ctx.lineWidth = i % 2 === 0 ? 4.2 : 2.2
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)'
      ctx.stroke()
    }
  })

  // 12. NEW: Fierce Sumi-Ink & Vermilion Roaring Tiger-Head Totem (武松 · 墨虎啸魂图腾!)
  const tigerHeadCrest = makeCanvasTex(512, 512, (ctx, w, h) => {
    const cx = w * 0.5, cy = h * 0.5
    // Circular brush-ink halo behind tiger head
    ctx.strokeStyle = 'rgba(14, 12, 14, 0.92)'; ctx.lineWidth = 16
    ctx.beginPath(); ctx.arc(cx, cy, 214, 0.25, Math.PI * 2 - 0.15); ctx.stroke()
    ctx.strokeStyle = 'rgba(244, 238, 224, 0.72)'; ctx.lineWidth = 3.5
    ctx.beginPath(); ctx.arc(cx, cy, 226, 0.4, Math.PI * 1.85); ctx.stroke()

    // Stylized Sumi-ink roaring tiger head silhouette
    ctx.fillStyle = 'rgba(12, 10, 12, 0.96)'
    ctx.beginPath()
    ctx.moveTo(cx, cy - 155)
    ctx.lineTo(cx + 88, cy - 175) // right ear
    ctx.lineTo(cx + 128, cy - 102)
    ctx.lineTo(cx + 168, cy - 18) // cheek ruff
    ctx.lineTo(cx + 122, cy + 72)
    ctx.lineTo(cx + 68, cy + 162) // roaring lower jaw
    ctx.lineTo(cx, cy + 186)
    ctx.lineTo(cx - 68, cy + 162)
    ctx.lineTo(cx - 122, cy + 72)
    ctx.lineTo(cx - 168, cy - 18)
    ctx.lineTo(cx - 128, cy - 102)
    ctx.lineTo(cx - 88, cy - 175) // left ear
    ctx.closePath(); ctx.fill()

    // Bold white brush-stroke forehead "王" (King of Beasts) & cheek stripes
    ctx.strokeStyle = 'rgba(248, 242, 230, 0.95)'; ctx.lineWidth = 11; ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(cx - 46, cy - 118); ctx.lineTo(cx + 46, cy - 118)
    ctx.moveTo(cx - 34, cy - 92); ctx.lineTo(cx + 34, cy - 92)
    ctx.moveTo(cx - 52, cy - 66); ctx.lineTo(cx + 52, cy - 66)
    ctx.moveTo(cx, cy - 124); ctx.lineTo(cx, cy - 58)
    ctx.stroke()

    // Blazing VERMILION fierce slanted eyes & roaring fangs!
    ctx.fillStyle = 'rgba(228, 42, 30, 0.98)'
    for (const s of [-1, 1]) {
      ctx.beginPath()
      ctx.moveTo(cx + s * 28, cy - 22)
      ctx.lineTo(cx + s * 92, cy - 48)
      ctx.lineTo(cx + s * 74, cy - 8)
      ctx.closePath(); ctx.fill()
    }
    // Roaring crimson maw + razor white fangs
    ctx.fillStyle = 'rgba(186, 26, 20, 0.92)'
    ctx.beginPath(); ctx.ellipse(cx, cy + 84, 58, 52, 0, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#faf5ea'
    for (const [fx, fy, dir] of [[-38, 46, 1], [38, 46, 1], [-26, 122, -1], [26, 122, -1]]) {
      ctx.beginPath()
      ctx.moveTo(cx + fx - 10, cy + fy)
      ctx.lineTo(cx + fx + 10, cy + fy)
      ctx.lineTo(cx + fx, cy + fy + dir * 32)
      ctx.closePath(); ctx.fill()
    }
  })

  // 13. NEW: Razor Celestial Starlight Falling Arrow-Spear (花荣 · 天降星矛!)
  const starRainSpear = makeCanvasTex(128, 512, (ctx, w, h) => {
    const cx = w * 0.5
    // Soft luminous outer aura
    const g = ctx.createLinearGradient(0, 0, 0, h)
    g.addColorStop(0, 'rgba(160, 210, 255, 0)')
    g.addColorStop(0.25, 'rgba(176, 224, 255, 0.52)')
    g.addColorStop(0.82, 'rgba(255, 250, 232, 0.96)')
    g.addColorStop(1, 'rgba(255, 255, 255, 0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.moveTo(cx, 12); ctx.lineTo(cx + 24, h * 0.78); ctx.lineTo(cx, h - 8); ctx.lineTo(cx - 24, h * 0.78); ctx.closePath()
    ctx.fill()
    // Blinding razor inner shaft + gold star flare at arrowhead
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(cx - 5, 36, 10, h - 54)
    ctx.strokeStyle = 'rgba(255, 236, 170, 0.98)'; ctx.lineWidth = 4
    ctx.beginPath(); ctx.moveTo(cx - 38, h * 0.82); ctx.lineTo(cx + 38, h * 0.82); ctx.stroke()
  })

  // 14. NEW: Piercing Ice-Snow Spearhead Thrust Cone (林冲 · 破雪突刺!)
  const frostLance = makeCanvasTex(256, 512, (ctx, w, h) => {
    const cx = w * 0.5
    const g = ctx.createLinearGradient(0, h, 0, 0)
    g.addColorStop(0, 'rgba(155, 210, 245, 0)')
    g.addColorStop(0.32, 'rgba(182, 228, 255, 0.65)')
    g.addColorStop(0.82, 'rgba(245, 252, 255, 0.98)')
    g.addColorStop(1, 'rgba(255, 255, 255, 0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.moveTo(cx, 14)
    ctx.quadraticCurveTo(cx + 86, h * 0.48, cx + 108, h - 16)
    ctx.lineTo(cx - 108, h - 16)
    ctx.quadraticCurveTo(cx - 86, h * 0.48, cx, 14)
    ctx.closePath(); ctx.fill()

    // Sharp frosted snow-ring shock bands
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)'; ctx.lineWidth = 4.5
    for (const frac of [0.34, 0.56, 0.78]) {
      ctx.beginPath()
      ctx.ellipse(cx, h * frac, 34 + frac * 52, 11, 0, 0, Math.PI * 2)
      ctx.stroke()
    }
  })

  return {
    starDisk, starCeiling, starWall, slashArc, inkFan,
    shadowRing, whirlwindWall, groundCrack, tigerClaw, afterimageSilh,
    chargeRing, tigerHeadCrest, starRainSpear, frostLance,
  }
}

// ============================================================================
// MRT-Safe 3D VFX ShaderMaterial
// ============================================================================
function createSkillVfxMaterial(globalUniforms, tex, opts = {}) {
  const {
    color = '#ffffff',
    opacity = 1.0,
    brightness = 1.0,
    additive = false,
    side = THREE.DoubleSide,
    depthTest = true,
  } = opts
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    transparent: true,
    depthTest,
    depthWrite: false,
    side,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: {
      uPassMode: globalUniforms.uPassMode,
      uClipY: globalUniforms.uClipY,
      uMap: { value: tex },
      uTint: { value: new THREE.Color(color) },
      uOpacity: { value: opacity },
      uBrightness: { value: brightness },
      uUvOffset: { value: new THREE.Vector2(0, 0) },
      uUvScale: { value: new THREE.Vector2(1, 1) },
      uReveal: { value: 1.0 },
      uSweepStart: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      out vec2 vUv;
      out vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      layout(location = 0) out vec4 fragColor;
      layout(location = 1) out vec4 fragNormal;

      uniform int uPassMode;
      uniform float uClipY;
      uniform sampler2D uMap;
      uniform vec3 uTint;
      uniform float uOpacity;
      uniform float uBrightness;
      uniform vec2 uUvOffset;
      uniform vec2 uUvScale;
      uniform float uReveal;
      uniform float uSweepStart;

      in vec2 vUv;
      in vec3 vWorldPos;

      void main() {
        if (uPassMode == 2) discard;
        if (uPassMode == 1 && vWorldPos.y < uClipY) discard;
        if (vUv.x > uReveal || vUv.x < uSweepStart) discard;

        vec2 uv = vUv * uUvScale + uUvOffset;
        vec4 s = texture(uMap, uv);
        float a = s.a * uOpacity;
        if (a < 0.015) discard;

        fragColor = vec4(s.rgb * uTint * uBrightness, a);
        fragNormal = vec4(0.5, 0.5, 1.0, 0.0);
      }
    `,
  })
}

function createCurvedSlashGeo(innerR, outerR, arcRad, yLift = 0.0, segs = 28) {
  const positions = [], uvs = [], indices = []
  for (let i = 0; i <= segs; i++) {
    const u = i / segs
    const ang = -arcRad * 0.5 + u * arcRad
    const ca = Math.sin(ang), cz = Math.cos(ang)
    const archY = Math.sin(u * Math.PI) * yLift
    positions.push(ca * innerR, archY, cz * innerR)
    uvs.push(u, 0)
    positions.push(ca * outerR, archY + 0.08, cz * outerR)
    uvs.push(u, 1)
    if (i < segs) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3
      indices.push(a, b, c, b, d, c)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

// ============================================================================
// SkillManager: 6 Distinct Multi-Beat Martial Performances + Cinema Director
// ============================================================================
export class SkillManager {
  constructor(scene, globalUniforms, effects, audio) {
    this.scene = scene
    this.globalUniforms = globalUniforms
    this.effects = effects
    this.audio = audio
    this.textures = buildSkillTextureLibrary()
    this.active = []
    this.heroCooldowns = {}
    for (const id of SKILL_ORDER) this.heroCooldowns[id] = 0
    this.envGrade = { inkDesat: 0, darken: 0, tint: '#ffffff', cx: 0.5, cy: 0.5 }
    this.cinema = { zoomDelta: 0, pitchDelta: 0, worldTimeScale: 1.0, letterbox: false }

    this.calligEl = document.getElementById('skill-callig-overlay')
    this.calligTextEl = document.getElementById('skill-callig-text')
    this.calligSealEl = document.getElementById('skill-callig-seal')
    this.calligSubEl = document.getElementById('skill-callig-sub')
    this.cinemaTopEl = document.getElementById('skill-cinema-top')
    this.cinemaBotEl = document.getElementById('skill-cinema-bot')
  }

  resetForScene(newScene) {
    this.clearAll()
    this.scene = newScene
    for (const id of SKILL_ORDER) this.heroCooldowns[id] = 0
  }

  clearAll() {
    for (const inst of this.active) {
      if (inst.group && this.scene) this.scene.remove(inst.group)
      inst.disposables.forEach((d) => { try { d.dispose() } catch {} })
    }
    this.active.length = 0
    this.envGrade = { inkDesat: 0, darken: 0, tint: '#ffffff', cx: 0.5, cy: 0.5 }
    this.cinema = { zoomDelta: 0, pitchDelta: 0, worldTimeScale: 1.0, letterbox: false }
    this._hideCalligraphy()
    this._setLetterbox(false)
  }

  getCooldown(skillId) {
    return Math.max(0, this.heroCooldowns[skillId] || 0)
  }

  canHeroCast(skillId, hero) {
    const def = SKILLS[skillId]
    if (!def || !hero || hero.dead) return { ok: false, reason: 'unavailable' }
    if (hero.state === 'hurt') return { ok: false, reason: '受击硬直中' }
    if (hero.state === 'skill') return { ok: false, reason: '正在施展绝学' }
    const cd = this.getCooldown(skillId)
    if (cd > 0.05) return { ok: false, reason: `${def.name} 调息中 (${cd.toFixed(1)}s)` }
    if (hero.stamina < def.staminaCost) return { ok: false, reason: `体力不足（需 ${def.staminaCost}）` }
    return { ok: true, def }
  }

  castSkill(skillId, ctx) {
    const def = SKILLS[skillId]
    if (!def) return false
    const {
      caster, isHero = true, aimDir = null, world, enemies = [],
      arrowSys = null, callbacks = {}, isCampPractice = false,
    } = ctx

    if (isHero) {
      const chk = this.canHeroCast(skillId, caster)
      if (!chk.ok) {
        if (callbacks.onToast && chk.reason && chk.reason !== 'unavailable') callbacks.onToast(chk.reason, 1.4)
        return false
      }
      this.heroCooldowns[skillId] = def.cooldown
      caster.stamina = Math.max(0, caster.stamina - def.staminaCost)
      if (caster.consumeChannel) caster.consumeChannel = null
    }

    let yaw = caster.facing || 0
    if (aimDir && aimDir.lengthSq() > 0.01) {
      yaw = Math.atan2(aimDir.x, aimDir.z)
      caster.facing = yaw
    }
    const fwd = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw))
    const origin = caster.pos.clone()
    const groundY = (world && world.getTerrainHeight ? world.getTerrainHeight(origin.x, origin.z) : origin.y)

    this.audio.playSkillWindup(def.audioStyle)
    if (callbacks.onFloatingText) {
      const prefix = isHero ? '' : `${caster.name} · `
      callbacks.onFloatingText(origin, `${prefix}${def.name}!`, def.badgeColor)
    }

    const inst = this._createSkillInstance(def, {
      caster, isHero, origin, groundY, yaw, fwd, world, enemies, arrowSys, callbacks, isCampPractice,
    })

    // Sync real 3D skeletal martial choreography on the protagonist!
    if (isHero && caster.startSkillPose) {
      caster.startSkillPose({
        skillId: def.id,
        windup: inst.windup,
        active: inst.burst + inst.hold,
        recover: 0.26,
        steerSpeed: def.id === 'likui_whirlwind_axe' ? 4.4 : 0,
        hyperArmor: def.tier === 'hero' || def.id === 'basic_snow_slash',
        dmgReduceBonus: def.id === 'likui_whirlwind_axe' ? 0.55 : def.id === 'wusong_tiger_palm' ? 0.45 : 0.30,
        overrideWeapon: def.id === 'huarong_star_volley'
          ? 'bow'
          : def.id === 'likui_whirlwind_axe'
            ? 'axe'
            : def.id === 'shixiu_triple_cleave'
              ? 'sabre'
              : null,
      })
    }

    this.active.push(inst)
    return true
  }

  _createSkillInstance(def, opts) {
    const group = new THREE.Group()
    group.position.set(opts.origin.x, opts.groundY, opts.origin.z)
    group.rotation.y = opts.yaw
    this.scene.add(group)

    const disposables = []
    const addMesh = (geo, mat, pos = null, rot = null) => {
      disposables.push(geo, mat)
      const m = new THREE.Mesh(geo, mat)
      if (pos) m.position.set(pos[0], pos[1], pos[2])
      if (rot) m.rotation.set(rot[0], rot[1], rot[2])
      group.add(m)
      return m
    }

    // Converging Beat 1 Qi-Charge Ring (visible on every skill during windup!)
    const parts = {}
    parts.chargeRing = addMesh(
      new THREE.PlaneGeometry(5.6, 5.6),
      createSkillVfxMaterial(this.globalUniforms, this.textures.chargeRing, {
        color: def.accentHex || '#eaf4ff', opacity: 0.72, brightness: 1.15,
      }),
      [0, 0.11, 0], [-Math.PI * 0.5, 0, 0],
    )

    // Deliberate cinematic multi-beat durations & exact impact timeline!
    let windup = 0.34, burst = 0.56, hold = 0.16, dissipate = 1.25
    const beats = [] // [{ at: secFromStart, kind, fired: false }]

    if (def.id === 'basic_snow_slash') {
      // 林冲 · 孤鸿破雪斩: 0.32s coiled frost windup -> Beat 1 Piercing Frost Lance -> Beat 2 Wide 210° Moon Crescent!
      windup = 0.32; burst = 0.56; hold = 0.14; dissipate = 1.10
      beats.push(
        { at: windup, kind: 'linchong_thrust', fired: false },
        { at: windup + 0.25, kind: 'linchong_sweep', fired: false },
      )
      // Piercing 3D Frost Lance Cone
      const lanceGeo = new THREE.PlaneGeometry(2.4, 5.4)
      lanceGeo.rotateX(-Math.PI * 0.5)
      lanceGeo.translate(0, 0, 2.7)
      parts.frostLance = addMesh(
        lanceGeo,
        createSkillVfxMaterial(this.globalUniforms, this.textures.frostLance, {
          color: '#e8f7ff', opacity: 0.0, brightness: 1.35,
        }),
        [0, 1.25, 0.2],
      )
      parts.slashMain = addMesh(
        createCurvedSlashGeo(1.15, 5.15, Math.PI * 1.16, 0.22, 34),
        createSkillVfxMaterial(this.globalUniforms, this.textures.slashArc, {
          color: '#eef8ff', opacity: 0.0, brightness: 1.30,
        }),
        [0, 1.26, 0.25], [0.08, 0, 0.14],
      )
      parts.slashEcho = addMesh(
        createCurvedSlashGeo(0.95, 4.45, Math.PI * 1.10, 0.12, 28),
        createSkillVfxMaterial(this.globalUniforms, this.textures.slashArc, {
          color: '#7ab8e8', opacity: 0.0, brightness: 0.95,
        }),
        [0, 1.04, 0.15], [-0.06, 0, -0.10],
      )
      parts.groundArc = addMesh(
        new THREE.CircleGeometry(4.8, 28, Math.PI * 0.5 - 1.0, 2.0),
        createSkillVfxMaterial(this.globalUniforms, this.textures.inkFan, {
          color: '#b8d8f0', opacity: 0.0, brightness: 0.95,
        }),
        [0, 0.08, 0], [-Math.PI * 0.5, 0, 0],
      )
    } else if (def.id === 'shixiu_triple_cleave') {
      // 石秀 · 拼命三叠斩: 0.36s berserker fire windup -> Beat 1 Ink Cleave -> Beat 2 Flame Cross -> Beat 3 Airborne Slam!
      windup = 0.36; burst = 0.78; hold = 0.18; dissipate = 1.55
      beats.push(
        { at: windup, kind: 'shixiu_1', fired: false },
        { at: windup + 0.25, kind: 'shixiu_2', fired: false },
        { at: windup + 0.54, kind: 'shixiu_3', fired: false },
      )
      parts.slashes = [
        addMesh(createCurvedSlashGeo(1.0, 5.4, Math.PI * 1.06, 0.38, 32),
          createSkillVfxMaterial(this.globalUniforms, this.textures.slashArc, { color: '#1b1212', opacity: 0.0, brightness: 1.0 }),
          [0, 1.25, 0.5], [0.24, 0, 0.44]),
        addMesh(createCurvedSlashGeo(1.2, 5.8, Math.PI * 1.10, -0.34, 32),
          createSkillVfxMaterial(this.globalUniforms, this.textures.slashArc, { color: '#f54228', opacity: 0.0, brightness: 1.48 }),
          [0, 1.62, 0.75], [-0.22, 0, -0.42]),
        addMesh(createCurvedSlashGeo(0.8, 5.9, Math.PI * 0.85, 0.65, 34),
          createSkillVfxMaterial(this.globalUniforms, this.textures.slashArc, { color: '#ffae54', opacity: 0.0, brightness: 1.42 }),
          [0, 1.85, 1.15], [0.06, 0, Math.PI * 0.5]), // vertical overhead slam crescent!
      ]
      parts.groundFan = addMesh(
        new THREE.PlaneGeometry(8.6, 7.6),
        createSkillVfxMaterial(this.globalUniforms, this.textures.inkFan, { color: '#ff9070', opacity: 0.0, brightness: 0.95 }),
        [0, 0.08, 3.2], [-Math.PI * 0.5, 0, 0],
      )
      parts.groundCrack = addMesh(
        new THREE.PlaneGeometry(6.8, 6.8),
        createSkillVfxMaterial(this.globalUniforms, this.textures.groundCrack, { color: '#ff6e42', opacity: 0.0, brightness: 1.15 }),
        [0, 0.09, 2.8], [-Math.PI * 0.5, 0, 0],
      )
      parts.phantoms = [0.6, 1.9].map((zOff) => addMesh(
        new THREE.PlaneGeometry(1.65, 2.4),
        createSkillVfxMaterial(this.globalUniforms, this.textures.afterimageSilh, { color: '#2b1010', opacity: 0.0, brightness: 0.92 }),
        [0, 1.2, zOff], [0, Math.PI * 0.5, 0],
      ))
    } else if (def.id === 'shiqian_shadow_step') {
      // 时迁 · 踏雪无痕影: 0.32s smoke toss -> Beat 1 Smoke Dome + Blink Behind -> Beat 2 Triple Jade Shadow Cut + Steal Silver!
      windup = 0.32; burst = 0.58; hold = 0.14; dissipate = 1.65
      beats.push(
        { at: windup, kind: 'shiqian_blink', fired: false },
        { at: windup + 0.24, kind: 'shiqian_cut', fired: false },
      )
      parts.groundRing = addMesh(
        new THREE.PlaneGeometry(11.6, 11.6),
        createSkillVfxMaterial(this.globalUniforms, this.textures.shadowRing, { color: '#8ee6c0', opacity: 0.0, brightness: 1.0 }),
        [0, 0.08, 0], [-Math.PI * 0.5, 0, 0],
      )
      parts.smokeWall = addMesh(
        new THREE.CylinderGeometry(5.6, 5.8, 2.8, 36, 1, true),
        createSkillVfxMaterial(this.globalUniforms, this.textures.starWall, { color: '#4c987e', opacity: 0.0, brightness: 0.90 }),
        [0, 1.4, 0],
      )
      parts.smokeWall.material.uniforms.uUvScale.value.set(2.5, 1.0)
      parts.slashMain = addMesh(
        createCurvedSlashGeo(1.1, 5.6, Math.PI * 1.65, 0.14, 34),
        createSkillVfxMaterial(this.globalUniforms, this.textures.slashArc, { color: '#a8ffe0', opacity: 0.0, brightness: 1.35 }),
        [0, 1.15, 0], [0.06, 0, -0.08],
      )
      parts.phantoms = [-2.2, 0, 2.2].map((xOff, i) => addMesh(
        new THREE.PlaneGeometry(1.5, 2.2),
        createSkillVfxMaterial(this.globalUniforms, this.textures.afterimageSilh, { color: '#1b3d33', opacity: 0.0, brightness: 1.0 }),
        [xOff, 1.1, 1.4 + (i === 1 ? 1.5 : 0)], [0, xOff * 0.25 + Math.PI * 0.5, 0],
      ))
    } else if (def.id === 'huarong_star_volley') {
      // 花荣 · 穿杨七星箭: 0.52s skyward bow draw + Big Dipper Dome -> Flare Arrow -> 7 Sequential Heavenly Starlight Spears!
      windup = 0.52; burst = 0.88; hold = 0.20; dissipate = 1.75
      beats.push({ at: windup, kind: 'huarong_flare', fired: false })
      for (let k = 0; k < 7; k++) {
        beats.push({ at: windup + 0.16 + k * 0.095, kind: `huarong_star_${k}`, starIdx: k, fired: false })
      }
      parts.groundDisk = addMesh(
        new THREE.PlaneGeometry(13.8, 13.8),
        createSkillVfxMaterial(this.globalUniforms, this.textures.starDisk, { color: '#dce8ff', opacity: 0.0, brightness: 1.0 }),
        [0, 0.08, 0], [-Math.PI * 0.5, 0, 0],
      )
      parts.domeWall = addMesh(
        new THREE.CylinderGeometry(6.8, 6.8, 5.0, 44, 1, true),
        createSkillVfxMaterial(this.globalUniforms, this.textures.starWall, { color: '#b8a8ff', opacity: 0.0, brightness: 0.95 }),
        [0, 2.5, 0],
      )
      parts.domeWall.material.uniforms.uUvScale.value.set(3.0, 1.0)
      parts.ceilingStar = addMesh(
        new THREE.PlaneGeometry(13.4, 13.4),
        createSkillVfxMaterial(this.globalUniforms, this.textures.starCeiling, { color: '#ffffff', opacity: 0.0, brightness: 1.42, additive: true }),
        [0, 4.85, 0], [-Math.PI * 0.5, 0, 0],
      )
      // Skyward golden flare arrow climbing straight up into the Big Dipper!
      parts.flareArrow = addMesh(
        new THREE.PlaneGeometry(0.95, 3.8),
        createSkillVfxMaterial(this.globalUniforms, this.textures.starRainSpear, { color: '#fff3c4', opacity: 0.0, brightness: 1.55, additive: true }),
        [0, 1.8, 0.3], [0, 0, Math.PI],
      )
      // 7 Colossal Diagonal Falling Starlight Arrow Spears (staggered positions across kill zone!)
      const rainLayout = [
        [0.0, 5.5], [-2.4, 7.2], [2.4, 7.4], [-1.3, 9.6], [1.6, 10.0], [-3.2, 11.8], [0.4, 12.6],
      ]
      parts.starSpears = rainLayout.map(([lx, lz]) => {
        const spG = new THREE.Group()
        spG.position.set(lx, 0, lz)
        const mat = createSkillVfxMaterial(this.globalUniforms, this.textures.starRainSpear, { color: '#e6f2ff', opacity: 0.0, brightness: 1.45, additive: true })
        const g1 = new THREE.PlaneGeometry(0.85, 5.2)
        const g2 = new THREE.PlaneGeometry(0.85, 5.2); g2.rotateY(Math.PI * 0.5)
        disposables.push(g1, g2, mat)
        const m1 = new THREE.Mesh(g1, mat), m2 = new THREE.Mesh(g2, mat)
        spG.add(m1, m2)
        spG.rotation.x = 0.22 // sleek diagonal plunge from sky!
        group.add(spG)
        return { mesh: spG, mat, lx, lz, impactT: 0 }
      })
    } else if (def.id === 'likui_whirlwind_axe') {
      // 李逵 · 旋风排头砍: 0.38s crossed-axe roar -> 1.24s Steerable Tornado (4 rapid cleave pulses + final slam!)
      windup = 0.38; burst = 1.24; hold = 0.16; dissipate = 1.65
      beats.push(
        { at: windup, kind: 'likui_spin_1', fired: false },
        { at: windup + 0.30, kind: 'likui_spin_2', fired: false },
        { at: windup + 0.60, kind: 'likui_spin_3', fired: false },
        { at: windup + 0.90, kind: 'likui_spin_4', fired: false },
        { at: windup + 1.12, kind: 'likui_slam', fired: false },
      )
      parts.groundCrack = addMesh(
        new THREE.PlaneGeometry(12.2, 12.2),
        createSkillVfxMaterial(this.globalUniforms, this.textures.groundCrack, { color: '#ffffff', opacity: 0.0, brightness: 0.95 }),
        [0, 0.08, 0], [-Math.PI * 0.5, 0, 0],
      )
      parts.outerCone = addMesh(
        new THREE.CylinderGeometry(5.8, 3.2, 4.1, 36, 1, true),
        createSkillVfxMaterial(this.globalUniforms, this.textures.whirlwindWall, { color: '#2b2224', opacity: 0.0, brightness: 0.85 }),
        [0, 2.05, 0],
      )
      parts.outerCone.material.uniforms.uUvScale.value.set(2.5, 1.0)
      parts.innerCone = addMesh(
        new THREE.CylinderGeometry(4.3, 1.9, 3.2, 32, 1, true),
        createSkillVfxMaterial(this.globalUniforms, this.textures.whirlwindWall, { color: '#ffb84e', opacity: 0.0, brightness: 1.38 }),
        [0, 1.6, 0],
      )
      parts.innerCone.material.uniforms.uUvScale.value.set(3.0, 1.0)
      parts.axeRing = addMesh(
        createCurvedSlashGeo(1.7, 5.7, Math.PI * 1.94, 0.18, 42),
        createSkillVfxMaterial(this.globalUniforms, this.textures.slashArc, { color: '#ff6e2a', opacity: 0.0, brightness: 1.34 }),
        [0, 1.25, 0], [0.06, 0, 0],
      )
    } else if (def.id === 'wusong_tiger_palm') {
      // 武松 · 醉步伏虎杀: 0.50s drunken sway -> B&W Sumi Ink World -> Beat 1 Blur Pounce -> Beat 2 Roaring Ink Tiger Totem + Twin Claws -> Beat 3 Leaping Tiger Slam!
      windup = 0.50; burst = 0.92; hold = 0.22; dissipate = 2.15
      beats.push(
        { at: windup, kind: 'wusong_pounce', fired: false },
        { at: windup + 0.26, kind: 'wusong_claws', fired: false },
        { at: windup + 0.58, kind: 'wusong_slam', fired: false },
      )
      parts.groundFan = addMesh(
        new THREE.PlaneGeometry(11.4, 10.0),
        createSkillVfxMaterial(this.globalUniforms, this.textures.inkFan, { color: '#ffffff', opacity: 0.0, brightness: 1.0 }),
        [0, 0.08, 4.4], [-Math.PI * 0.5, 0, 0],
      )
      parts.groundCrack = addMesh(
        new THREE.PlaneGeometry(8.4, 8.4),
        createSkillVfxMaterial(this.globalUniforms, this.textures.groundCrack, { color: '#141214', opacity: 0.0, brightness: 0.92 }),
        [0, 0.09, 4.0], [-Math.PI * 0.5, 0, 0],
      )
      // Towering 3D Sumi-Ink Roaring Mountain-Tiger Crest blooming dramatically behind Wu Song!
      parts.tigerTotem = addMesh(
        new THREE.PlaneGeometry(5.6, 5.6),
        createSkillVfxMaterial(this.globalUniforms, this.textures.tigerHeadCrest, { color: '#ffffff', opacity: 0.0, brightness: 1.08 }),
        [0, 3.15, 2.2], [-0.18, 0, 0],
      )
      parts.clawL = addMesh(
        new THREE.PlaneGeometry(6.8, 3.4),
        createSkillVfxMaterial(this.globalUniforms, this.textures.tigerClaw, { color: '#ffffff', opacity: 0.0, brightness: 1.15 }),
        [0, 1.75, 3.8], [0.22, 0.15, -0.34],
      )
      parts.clawR = addMesh(
        new THREE.PlaneGeometry(6.6, 3.2),
        createSkillVfxMaterial(this.globalUniforms, this.textures.tigerClaw, { color: '#ffffff', opacity: 0.0, brightness: 1.10 }),
        [0, 1.65, 4.3], [-0.18, -0.18, 0.36],
      )
      parts.phantoms = [0.8, 2.2, 3.6].map((zOff, i) => addMesh(
        new THREE.PlaneGeometry(1.98, 2.92),
        createSkillVfxMaterial(this.globalUniforms, this.textures.afterimageSilh, { color: '#100e12', opacity: 0.0, brightness: 0.95 }),
        [(i - 1) * 0.48, 1.46, zOff], [0, Math.PI * 0.5 + (i - 1) * 0.12, 0],
      ))
    } else if (def.id === 'luzhishen_zen_smash') {
      windup = 0.46; burst = 0.72; hold = 0.22; dissipate = 1.85
      beats.push(
        { at: windup, kind: 'luzhishen_sweep', fired: false },
        { at: windup + 0.34, kind: 'luzhishen_slam', fired: false },
      )
      parts.groundCrack = addMesh(
        new THREE.PlaneGeometry(12.6, 12.6),
        createSkillVfxMaterial(this.globalUniforms, this.textures.groundCrack, { color: '#ffb84d', opacity: 0.0, brightness: 1.24 }),
        [0, 0.09, 2.0], [-Math.PI * 0.5, 0, 0],
      )
      parts.shockWall = addMesh(
        new THREE.CylinderGeometry(6.2, 3.6, 3.0, 36, 1, true),
        createSkillVfxMaterial(this.globalUniforms, this.textures.whirlwindWall, { color: '#ff9638', opacity: 0.0, brightness: 1.32 }),
        [0, 1.5, 2.0],
      )
      parts.shockWall.material.uniforms.uUvScale.value.set(2.5, 1.0)
      parts.slashMain = addMesh(
        createCurvedSlashGeo(1.4, 6.2, Math.PI * 1.9, 0.20, 40),
        createSkillVfxMaterial(this.globalUniforms, this.textures.slashArc, { color: '#ffd27a', opacity: 0.0, brightness: 1.36 }),
        [0, 1.2, 1.6], [0.08, 0, 0],
      )
    } else if (def.id === 'lujunyi_qilin_spear') {
      windup = 0.42; burst = 0.84; hold = 0.20; dissipate = 1.75
      beats.push(
        { at: windup, kind: 'lujunyi_1', fired: false },
        { at: windup + 0.26, kind: 'lujunyi_2', fired: false },
        { at: windup + 0.54, kind: 'lujunyi_3', fired: false },
      )
      parts.lances = [-0.45, 0.45, 0].map((xOff, idx) => addMesh(
        new THREE.PlaneGeometry(idx === 2 ? 2.6 : 1.7, idx === 2 ? 8.2 : 6.4),
        createSkillVfxMaterial(this.globalUniforms, this.textures.frostLance, {
          color: idx === 2 ? '#78ffcf' : '#e6ff9e', opacity: 0.0, brightness: 1.44, additive: true,
        }),
        [xOff, 1.25 + (idx === 2 ? 0.15 : 0), idx === 2 ? 4.4 : 3.4], [-Math.PI * 0.5, 0, xOff * 0.14],
      ))
      parts.groundFan = addMesh(
        new THREE.PlaneGeometry(9.6, 10.6),
        createSkillVfxMaterial(this.globalUniforms, this.textures.inkFan, { color: '#64e8bc', opacity: 0.0, brightness: 1.12 }),
        [0, 0.08, 4.2], [-Math.PI * 0.5, 0, 0],
      )
      parts.groundCrack = addMesh(
        new THREE.PlaneGeometry(7.8, 7.8),
        createSkillVfxMaterial(this.globalUniforms, this.textures.groundCrack, { color: '#7effd2', opacity: 0.0, brightness: 1.22 }),
        [0, 0.09, 4.6], [-Math.PI * 0.5, 0, 0],
      )
    } else if (def.id === 'gongsunsheng_five_thunder') {
      windup = 0.50; burst = 0.90; hold = 0.22; dissipate = 1.80
      for (let k = 0; k < 5; k++) {
        beats.push({ at: windup + k * 0.16, kind: `gongsun_bolt_${k}`, boltIdx: k, fired: false })
      }
      parts.baguaDisk = addMesh(
        new THREE.PlaneGeometry(13.2, 13.2),
        createSkillVfxMaterial(this.globalUniforms, this.textures.starDisk, { color: '#ffe082', opacity: 0.0, brightness: 1.22 }),
        [0, 0.08, 4.5], [-Math.PI * 0.5, 0, 0],
      )
      parts.ceilingSeal = addMesh(
        new THREE.PlaneGeometry(12.4, 12.4),
        createSkillVfxMaterial(this.globalUniforms, this.textures.starCeiling, { color: '#8ce6ff', opacity: 0.0, brightness: 1.48, additive: true }),
        [0, 5.1, 4.5], [-Math.PI * 0.5, 0, 0],
      )
      const boltLayout = [[0, 4.6], [-2.6, 5.8], [2.6, 6.0], [-1.8, 8.6], [1.9, 8.8]]
      parts.bolts = boltLayout.map(([lx, lz]) => {
        const bG = new THREE.Group()
        bG.position.set(lx, 0, lz)
        const mat = createSkillVfxMaterial(this.globalUniforms, this.textures.starRainSpear, { color: '#a8f0ff', opacity: 0.0, brightness: 1.65, additive: true })
        const g1 = new THREE.PlaneGeometry(1.35, 7.6)
        const g2 = new THREE.PlaneGeometry(1.35, 7.6); g2.rotateY(Math.PI * 0.5)
        disposables.push(g1, g2, mat)
        bG.add(new THREE.Mesh(g1, mat), new THREE.Mesh(g2, mat))
        group.add(bG)
        return { mesh: bG, mat, lx, lz }
      })
    }

    return {
      def, opts, group, parts, disposables, beats,
      t: 0, windup, burst, hold, dissipate,
      total: windup + burst + hold + dissipate,
      calligShown: false,
      gradeWeight: opts.isHero ? 1.0 : 0.36,
    }
  }

  _showCalligraphy(def, isInkMode = false) {
    if (!this.calligEl || !this.calligTextEl) return
    this.calligTextEl.textContent = def.calligraphy || def.name
    if (this.calligSealEl) this.calligSealEl.textContent = def.seal || '武'
    if (this.calligSubEl) this.calligSubEl.textContent = def.ownerLabel || '江湖绝学'
    this.calligEl.classList.toggle('ink-mode', isInkMode)
    this.calligEl.classList.remove('show')
    void this.calligEl.offsetWidth
    this.calligEl.classList.add('show')
  }

  _hideCalligraphy() {
    if (this.calligEl) this.calligEl.classList.remove('show')
  }

  _setLetterbox(show) {
    if (this.cinemaTopEl) this.cinemaTopEl.classList.toggle('show', Boolean(show))
    if (this.cinemaBotEl) this.cinemaBotEl.classList.toggle('show', Boolean(show))
  }

  _moveCasterSafely(caster, world, dx, dz) {
    const tx = caster.pos.x + dx, tz = caster.pos.z + dz
    const res = world && world.resolveCollision ? world.resolveCollision(tx, tz, 0.46) : { x: tx, z: tz }
    caster.pos.x = res.x; caster.pos.z = res.z
    if (world && world.getTerrainHeight) caster.pos.y = world.getTerrainHeight(res.x, res.z)
    if (caster.rig) caster.rig.root.position.copy(caster.pos)
  }

  _dealAreaDamage(inst, cfg) {
    const { def, opts } = inst
    const { caster, isHero, world, enemies, callbacks, isCampPractice } = opts
    if (isCampPractice || !enemies || !enemies.length) return 0

    const fwd = opts.fwd
    const baseWeaponDmg = isHero
      ? 26 * (caster.dmgMult || 1.0) * (caster.activeBuff ? caster.activeBuff.dmgMult : 1.0) * BALANCE.hero.baseDamageMult
      : (caster.damage || 24)
    // Shi Xiu Persona: 拼命三郎 — bonus up to +55% as hero HP drops!
    const lowHpBonus = (isHero && def.id === 'shixiu_triple_cleave')
      ? (1 + 0.55 * Math.max(0, 1 - caster.hp / Math.max(1, caster.maxHp)))
      : 1.0
    const allyScale = isHero ? 1.0 : 0.62
    const skillDmg = Math.max(5, Math.round(baseWeaponDmg * def.damageMult * (cfg.dmgFrac || 1.0) * lowHpBonus * allyScale))
    const originX = cfg.centerX !== undefined ? cfg.centerX : caster.pos.x
    const originZ = cfg.centerZ !== undefined ? cfg.centerZ : caster.pos.z
    const range = cfg.range || def.range

    let hitCount = 0
    for (const en of enemies) {
      if (en.dead) continue
      if (!isHero && en.neutralShopGuard && !en.shopHostile) continue
      const dx = en.pos.x - originX, dz = en.pos.z - originZ
      const dist = Math.hypot(dx, dz)
      if (dist > range + 0.65) continue

      const dot = dist > 0.01 ? (dx * fwd.x + dz * fwd.z) / dist : 1.0
      const inShape = cfg.circle ? true : (dot >= (cfg.minDot ?? 0.08) || dist < 1.85)
      if (!inShape) continue

      hitCount++
      const killed = en.takeDamage(skillDmg, caster.pos, Boolean(cfg.heavy), Math.round(def.poiseDmg * (cfg.poiseFrac || 1.0)), enemies)

      if (!killed) {
        if (cfg.chillDur && en.applyChill) en.applyChill(cfg.chillDur)
        if (cfg.burnDur && en.applyBurn) en.applyBurn(cfg.burnDur)
        if (cfg.blindDur && en.blindStagger) en.blindStagger(cfg.blindDur)
        if (cfg.dropAggro && en.tier !== 'boss' && !en.isPolice) {
          en.alertState = 'unaware'; en.awareness = 0; en.investigatePos = null; en.lastKnownPos = null
        }
        if (cfg.knockback && world && world.resolveCollision) {
          const nx = dist > 0.01 ? dx / dist : fwd.x
          const nz = dist > 0.01 ? dz / dist : fwd.z
          const pushed = world.resolveCollision(en.pos.x + nx * cfg.knockback, en.pos.z + nz * cfg.knockback, 0.45)
          en.pos.x = pushed.x; en.pos.z = pushed.z
          if (world.getTerrainHeight) en.pos.y = world.getTerrainHeight(pushed.x, pushed.z)
        }
      }
      if (callbacks.onFloatingText) {
        callbacks.onFloatingText(en.pos, `${def.iconChar} ${skillDmg}!`, cfg.numColor || def.badgeColor)
      }
      if (killed && callbacks.onEnemyKilled) callbacks.onEnemyKilled(en, false)
    }

    if (cfg.breakJars && world && world.breakables) {
      for (const jar of world.breakables) {
        if (jar.broken) continue
        if (Math.hypot(jar.x - originX, jar.z - originZ) <= Math.min(6.2, range)) {
          jar.broken = true; jar.mesh.visible = false
          this.effects.spawnCeramicShards(jar.x, jar.y, jar.z)
          this.audio.playJarBreak()
          if (callbacks.onJarBroken) callbacks.onJarBroken(jar)
        }
      }
    }
    return hitCount
  }

  _triggerBeat(inst, beat) {
    const { def, opts, parts } = inst
    const { caster, isHero, world, enemies, arrowSys, callbacks } = opts
    const fwd = opts.fwd
    const kind = beat.kind

    if (kind === 'linchong_thrust') {
      this.audio.playWhoosh(1.25)
      this.audio.playSkillBurst('blade')
      this._moveCasterSafely(caster, world, fwd.x * 1.6, fwd.z * 1.6)
      this.effects.spawnDust(caster.pos.x + fwd.x * 2.2, caster.pos.y + 0.8, caster.pos.z + fwd.z * 2.2, 14, '#d8f0ff')
      if (isHero && callbacks.onHitStop) callbacks.onHitStop(0.032, 0.14)
      this._dealAreaDamage(inst, { dmgFrac: 0.45, poiseFrac: 0.45, minDot: 0.58, range: 5.2, chillDur: 3.5, knockback: 0.6, breakJars: true })
    } else if (kind === 'linchong_sweep') {
      this.audio.playClang()
      this.audio.playWhoosh(0.88)
      this.effects.spawnSparks(caster.pos.x + fwd.x * 2.0, caster.pos.y + 1.2, caster.pos.z + fwd.z * 2.0, 16, '#eef8ff', '#8ac8f5')
      if (isHero && callbacks.onHitStop) callbacks.onHitStop(0.052, 0.22)
      const hits = this._dealAreaDamage(inst, { dmgFrac: 0.62, poiseFrac: 0.65, minDot: -0.05, range: 5.0, heavy: true, chillDur: 3.5, knockback: 1.4 })
      if (hits > 0 && isHero && callbacks.onFloatingText) callbacks.onFloatingText(caster.pos, `寒霜迟缓 ×${hits}`, '#a8dcff')
    } else if (kind === 'shixiu_1') {
      this.audio.playWhoosh(1.05)
      this.audio.playSkillBurst('blade')
      this._moveCasterSafely(caster, world, fwd.x * 1.1, fwd.z * 1.1)
      this.effects.spawnSparks(caster.pos.x + fwd.x * 1.8, caster.pos.y + 1.2, caster.pos.z + fwd.z * 1.8, 12, '#ff8050', '#ffe4b8')
      this._dealAreaDamage(inst, { dmgFrac: 0.30, poiseFrac: 0.35, minDot: 0.05, range: 5.0, burnDur: 3.6, knockback: 0.5, breakJars: true })
    } else if (kind === 'shixiu_2') {
      this.audio.playWhoosh(1.22)
      this.audio.playClang()
      this._moveCasterSafely(caster, world, fwd.x * 0.9, fwd.z * 0.9)
      this.effects.spawnSparks(caster.pos.x + fwd.x * 2.0, caster.pos.y + 1.4, caster.pos.z + fwd.z * 2.0, 16, '#ff462c', '#ffd68a')
      if (isHero && callbacks.onHitStop) callbacks.onHitStop(0.036, 0.20)
      this._dealAreaDamage(inst, { dmgFrac: 0.32, poiseFrac: 0.35, minDot: 0.05, range: 5.2, burnDur: 3.6, knockback: 0.6 })
    } else if (kind === 'shixiu_3') {
      this.audio.playSkillBurst('tiger')
      this.audio.playImpact(0.68)
      this.effects.spawnSparks(caster.pos.x + fwd.x * 2.4, caster.pos.y + 0.9, caster.pos.z + fwd.z * 2.4, 24, '#ff5430', '#ffe296')
      this.effects.spawnDust(caster.pos.x + fwd.x * 2.4, caster.pos.y + 0.3, caster.pos.z + fwd.z * 2.4, 14, '#361a14')
      if (isHero && callbacks.onHitStop) callbacks.onHitStop(0.082, 0.36)
      this._dealAreaDamage(inst, { dmgFrac: 0.52, poiseFrac: 0.65, minDot: 0.12, range: 5.6, heavy: true, burnDur: 4.0, knockback: 2.0 })
    } else if (kind === 'shiqian_blink') {
      this.audio.playSkillBurst('shadow')
      this.effects.spawnDust(caster.pos.x, caster.pos.y + 0.8, caster.pos.z, 26, '#76caa6')
      // Blink behind the nearest visible enemy within 9.5m (or shadow-dash 4.8m forward!)
      let targetEn = null, bestD = 9.5
      if (enemies && enemies.length) {
        for (const en of enemies) {
          if (en.dead || (en.neutralShopGuard && !en.shopHostile)) continue
          const d = Math.hypot(en.pos.x - caster.pos.x, en.pos.z - caster.pos.z)
          if (d < bestD) { bestD = d; targetEn = en }
        }
      }
      if (targetEn) {
        const bx = targetEn.pos.x - Math.sin(targetEn.facing) * 1.65
        const bz = targetEn.pos.z - Math.cos(targetEn.facing) * 1.65
        this._moveCasterSafely(caster, world, bx - caster.pos.x, bz - caster.pos.z)
        caster.facing = Math.atan2(targetEn.pos.x - caster.pos.x, targetEn.pos.z - caster.pos.z)
      } else {
        this._moveCasterSafely(caster, world, fwd.x * 4.5, fwd.z * 4.5)
      }
      this.effects.spawnDust(caster.pos.x, caster.pos.y + 0.8, caster.pos.z, 18, '#a0f0cc')
      if (isHero) {
        caster.activeBuff = { name: '踏雪隐步', label: '踏雪隐步', speedMult: 1.35, dmgMult: 1.22, dmgReduceBonus: 0.20, remaining: 4.0 }
        if (callbacks.onFloatingText) callbacks.onFloatingText(caster.pos, '瞬闪遁影 +35%速!', '#8ef5c8')
      }
    } else if (kind === 'shiqian_cut') {
      this.audio.playWhoosh(1.42)
      this.audio.playClang()
      if (isHero && callbacks.onHitStop) callbacks.onHitStop(0.048, 0.20)
      const hits = this._dealAreaDamage(inst, { dmgFrac: 1.0, poiseFrac: 1.0, circle: true, range: 6.2, heavy: true, blindDur: 3.6, dropAggro: true, breakJars: true })
      if (isHero && hits > 0 && callbacks.onPickpocketSilver) {
        const stolen = Math.min(45, hits * 18 + Math.floor(Math.random() * 12))
        callbacks.onPickpocketSilver(stolen)
      }
    } else if (kind === 'huarong_flare') {
      this.audio.playBowShot()
      this.audio.playSkillBurst('star')
      this.effects.spawnSparks(caster.pos.x, caster.pos.y + 2.2, caster.pos.z, 16, '#fff6cc', '#98c4ff')
      if (arrowSys) {
        const fan = isHero ? [-0.26, 0, 0.26] : [-0.18, 0.18]
        const arrowDmg = isHero ? 12 : 8
        for (const ang of fan) {
          const dir = new THREE.Vector3(Math.sin(opts.yaw + ang), 0, Math.cos(opts.yaw + ang)).normalize()
          arrowSys.spawnArrow(new THREE.Vector3(caster.pos.x, caster.pos.y + 1.45, caster.pos.z), dir, arrowDmg, 'ally', caster.pos, isHero ? null : caster)
        }
      }
    } else if (kind.startsWith('huarong_star_')) {
      const idx = beat.starIdx || 0
      const spObj = parts.starSpears && parts.starSpears[idx]
      this.audio.playBowShot()
      if (spObj) {
        spObj.impactT = inst.t
        // Auto-lock onto living enemies inside 12.5m forward corridor!
        const liveInZone = (enemies || []).filter((e) => !e.dead && !(e.neutralShopGuard && !e.shopHostile) && Math.hypot(e.pos.x - opts.origin.x, e.pos.z - opts.origin.z) < 12.5)
        if (liveInZone.length > 0) {
          const pick = liveInZone[idx % liveInZone.length]
          const rx = pick.pos.x - opts.origin.x, rz = pick.pos.z - opts.origin.z
          const cy = Math.cos(opts.yaw), sy = Math.sin(opts.yaw)
          spObj.lx = rx * cy - rz * sy + (Math.random() - 0.5) * 0.65
          spObj.lz = rx * sy + rz * cy + (Math.random() - 0.5) * 0.65
          spObj.mesh.position.set(spObj.lx, 0, spObj.lz)
        }
        const cy = Math.cos(opts.yaw), sy = Math.sin(opts.yaw)
        const wx = opts.origin.x + spObj.lx * cy + spObj.lz * sy
        const wz = opts.origin.z - spObj.lx * sy + spObj.lz * cy
        const wy = world && world.getTerrainHeight ? world.getTerrainHeight(wx, wz) : opts.groundY
        this.effects.spawnSparks(wx, wy + 0.6, wz, 12, '#ffffff', '#88c4ff')
        if (isHero && callbacks.onHitStop && idx === 3) callbacks.onHitStop(0.036, 0.20)
        this._dealAreaDamage(inst, {
          centerX: wx, centerZ: wz, range: 2.3, circle: true,
          dmgFrac: 0.22, poiseFrac: 0.22, heavy: idx >= 6, knockback: 0.45, breakJars: idx === 0,
        })
      }
    } else if (kind.startsWith('likui_spin_')) {
      this.audio.playWhoosh(0.76 + (Math.random() * 0.14))
      if (kind === 'likui_spin_1') this.audio.playSkillBurst('whirl')
      this.effects.spawnSparks(caster.pos.x, caster.pos.y + 1.1, caster.pos.z, 12, '#ffbe60', '#e04824')
      this.effects.spawnDust(caster.pos.x, caster.pos.y + 0.3, caster.pos.z, 10, '#62564e')
      if (isHero && callbacks.onHitStop) callbacks.onHitStop(0.022, 0.18)
      this._dealAreaDamage(inst, { dmgFrac: 0.26, poiseFrac: 0.28, circle: true, range: 5.5, knockback: 0.65, breakJars: kind === 'likui_spin_1' })
    } else if (kind === 'likui_slam') {
      this.audio.playDrumPulse()
      this.audio.playImpact(0.60)
      this.effects.spawnSparks(caster.pos.x, caster.pos.y + 0.8, caster.pos.z, 26, '#ffd27a', '#ff5228')
      this.effects.spawnDust(caster.pos.x, caster.pos.y + 0.3, caster.pos.z, 22, '#4a403a')
      if (isHero && callbacks.onHitStop) callbacks.onHitStop(0.085, 0.42)
      this._dealAreaDamage(inst, { dmgFrac: 0.46, poiseFrac: 0.65, circle: true, range: 6.0, heavy: true, knockback: 2.8 })
    } else if (kind === 'wusong_pounce') {
      this.audio.playWhoosh(0.72)
      this.audio.playDrumPulse()
      this._moveCasterSafely(caster, world, fwd.x * 2.8, fwd.z * 2.8)
      this.effects.spawnDust(caster.pos.x, caster.pos.y + 0.6, caster.pos.z, 18, '#161418')
      this._dealAreaDamage(inst, { dmgFrac: 0.26, poiseFrac: 0.30, minDot: 0.2, range: 5.6, knockback: 0.8, breakJars: true })
    } else if (kind === 'wusong_claws') {
      this.audio.playSkillBurst('tiger')
      this.effects.spawnDust(caster.pos.x + fwd.x * 2.0, caster.pos.y + 1.2, caster.pos.z + fwd.z * 2.0, 14, '#c82e22')
      if (isHero && callbacks.onHitStop) callbacks.onHitStop(0.055, 0.32)
      this._dealAreaDamage(inst, { dmgFrac: 0.38, poiseFrac: 0.40, minDot: 0.18, range: 6.4, heavy: true, blindDur: 1.6, knockback: 1.2 })
    } else if (kind === 'wusong_slam') {
      this.audio.playGongAlarm()
      this.audio.playImpact(0.55)
      this.effects.spawnDust(caster.pos.x + fwd.x * 2.2, caster.pos.y + 0.5, caster.pos.z + fwd.z * 2.2, 24, '#121014')
      this.effects.spawnDust(caster.pos.x + fwd.x * 2.2, caster.pos.y + 1.3, caster.pos.z + fwd.z * 2.2, 12, '#d23224')
      if (isHero) {
        caster.warmth = Math.min(100, (caster.warmth || 80) + 20)
        caster.hp = Math.min(caster.maxHp, caster.hp + 18)
        if (callbacks.onFloatingText) callbacks.onFloatingText(caster.pos, '景阳醉酒 +18血 +20暖!', '#ffaa82')
        if (callbacks.onHitStop) callbacks.onHitStop(0.11, 0.48)
      }
      const hits = this._dealAreaDamage(inst, { dmgFrac: 0.54, poiseFrac: 0.70, minDot: 0.15, range: 6.8, heavy: true, blindDur: 2.2, knockback: 3.0 })
      if (hits > 0 && isHero && callbacks.onFloatingText) {
        callbacks.onFloatingText(caster.pos.clone().addScaledVector(fwd, 2.5), `伏虎镇岳 ×${hits}!`, '#ffede0')
      }
    } else if (kind === 'luzhishen_sweep') {
      this.audio.playWhoosh(0.75)
      this.audio.playSkillBurst('blade')
      this._moveCasterSafely(caster, world, fwd.x * 1.4, fwd.z * 1.4)
      this.effects.spawnDust(caster.pos.x + fwd.x * 1.8, caster.pos.y + 0.7, caster.pos.z + fwd.z * 1.8, 16, '#f6c26e')
      this._dealAreaDamage(inst, { dmgFrac: 0.36, poiseFrac: 0.45, circle: true, range: 5.4, knockback: 1.2, breakJars: true })
    } else if (kind === 'luzhishen_slam') {
      this.audio.playGongAlarm()
      this.audio.playImpact(0.58)
      const cx = caster.pos.x + fwd.x * 2.0, cz = caster.pos.z + fwd.z * 2.0
      this.effects.spawnShockRing(cx, caster.pos.y + 0.3, cz, '#ffae42', 26, 7.6)
      this.effects.spawnSparks(cx, caster.pos.y + 1.0, cz, 26, '#ffe284', '#d84824')
      if (isHero && callbacks.onHitStop) callbacks.onHitStop(0.095, 0.42)
      const hits = this._dealAreaDamage(inst, { centerX: cx, centerZ: cz, dmgFrac: 0.72, poiseFrac: 0.85, circle: true, range: 6.6, heavy: true, blindDur: 2.0, knockback: 3.2, breakJars: true })
      if (hits > 0 && isHero && callbacks.onFloatingText) callbacks.onFloatingText(caster.pos, `禅杖震岳 ×${hits}!`, '#ffd27a')
    } else if (kind === 'lujunyi_1' || kind === 'lujunyi_2' || kind === 'lujunyi_3') {
      const isFinal = kind === 'lujunyi_3'
      this.audio.playWhoosh(isFinal ? 0.86 : 1.28)
      this.audio.playSkillBurst(isFinal ? 'tiger' : 'blade')
      this._moveCasterSafely(caster, world, fwd.x * (isFinal ? 2.2 : 1.3), fwd.z * (isFinal ? 2.2 : 1.3))
      this.effects.spawnSparks(caster.pos.x + fwd.x * 2.6, caster.pos.y + 1.2, caster.pos.z + fwd.z * 2.6, isFinal ? 28 : 14, '#7affcf', '#fff09e')
      if (isHero && callbacks.onHitStop) callbacks.onHitStop(isFinal ? 0.088 : 0.032, isFinal ? 0.38 : 0.16)
      const hits = this._dealAreaDamage(inst, {
        dmgFrac: isFinal ? 0.56 : 0.30,
        poiseFrac: isFinal ? 0.80 : 0.40,
        minDot: isFinal ? 0.32 : 0.52,
        range: isFinal ? 7.6 : 6.4,
        heavy: isFinal,
        knockback: isFinal ? 2.6 : 0.9,
        breakJars: true,
      })
      if (isFinal && hits > 0 && isHero && callbacks.onFloatingText) {
        callbacks.onFloatingText(caster.pos.clone().addScaledVector(fwd, 3.0), `麒麟碎甲 ×${hits}!`, '#7effd2')
      }
    } else if (kind.startsWith('gongsun_bolt_')) {
      const b = parts.bolts?.[beat.boltIdx]
      const cosY = Math.cos(opts.yaw), sinY = Math.sin(opts.yaw)
      const bx = b ? (inst.group.position.x + b.lx * cosY + b.lz * sinY) : (caster.pos.x + fwd.x * 5.0)
      const bz = b ? (inst.group.position.z - b.lx * sinY + b.lz * cosY) : (caster.pos.z + fwd.z * 5.0)
      const by = world && world.getTerrainHeight ? world.getTerrainHeight(bx, bz) : caster.pos.y
      this.audio.playSkillBurst('star')
      if (beat.boltIdx === 0 || beat.boltIdx === 4) this.audio.playImpact(0.65)
      this.effects.spawnShockRing(bx, by + 0.25, bz, '#88e4ff', 18, 4.8)
      this.effects.spawnSparks(bx, by + 1.2, bz, 20, '#b8f4ff', '#ffe278')
      if (isHero && beat.boltIdx === 4 && callbacks.onHitStop) callbacks.onHitStop(0.068, 0.34)
      this._dealAreaDamage(inst, {
        centerX: bx, centerZ: bz,
        dmgFrac: 0.28, poiseFrac: 0.35,
        circle: true, range: 4.4,
        heavy: beat.boltIdx === 4,
        burnDur: 2.8, blindDur: 1.8, knockback: 1.4, breakJars: true,
      })
    }
  }

  update(dt, hero, camera) {
    for (const id of SKILL_ORDER) {
      if (this.heroCooldowns[id] > 0) this.heroCooldowns[id] = Math.max(0, this.heroCooldowns[id] - dt)
    }

    let maxInkDesat = 0, maxDarken = 0, bestTint = '#ffffff', focusX = 0.5, focusY = 0.5
    let anyCalligActive = false
    let targetZoomDelta = 0, targetPitchDelta = 0, targetTimeScale = 1.0, showLetterbox = false

    for (let i = this.active.length - 1; i >= 0; i--) {
      const inst = this.active[i]
      inst.t += dt
      const { def, parts, windup, burst, hold, dissipate, total, gradeWeight } = inst

      // Follow-caster anchor for spinning tornado & starter slash
      if (inst.opts.caster && (def.id === 'likui_whirlwind_axe' || def.id === 'basic_snow_slash' || def.id === 'shiqian_shadow_step')) {
        inst.group.position.x = inst.opts.caster.pos.x
        inst.group.position.z = inst.opts.caster.pos.z
        inst.group.position.y = inst.opts.caster.pos.y
      }

      const tW = Math.min(1, inst.t / windup)
      const tB = inst.t <= windup ? 0 : Math.min(1, (inst.t - windup) / burst)
      const tD = inst.t <= windup + burst + hold ? 0 : Math.min(1, (inst.t - windup - burst - hold) / dissipate)
      const fadeAlpha = inst.t <= windup + burst + hold ? 1.0 : Math.max(0, 1 - easeOutQuad(tD))
      const slowDryAlpha = inst.t <= windup + burst + hold ? 1.0 : Math.max(0, 1 - Math.pow(tD, 1.35))

      // Fire choreographed multi-beat combat & audio milestones!
      for (const b of inst.beats) {
        if (!b.fired && inst.t >= b.at) {
          b.fired = true
          this._triggerBeat(inst, b)
        }
      }

      // Cinema Director for hero casts (zoom push-in + slow-mo windup + letterbox + calligraphy cut-in!)
      if (inst.opts.isHero) {
        const isHeroTier = def.tier === 'hero'
        if (inst.t < windup) {
          const easeW = easeOutQuart(tW)
          targetZoomDelta = Math.min(targetZoomDelta, (isHeroTier ? -2.35 : -1.25) * easeW)
          targetPitchDelta = Math.min(targetPitchDelta, (isHeroTier ? -0.075 : -0.04) * easeW)
          if (tW > 0.14 && tW < 0.94) targetTimeScale = Math.min(targetTimeScale, isHeroTier ? 0.34 : 0.56)
          if (isHeroTier) showLetterbox = true
        } else if (inst.t < windup + burst + hold) {
          // Dramatic snap pullback on burst release!
          const pull = easeOutExpo(Math.min(1, tB * 1.6))
          const zVal = THREE.MathUtils.lerp(isHeroTier ? -2.2 : -1.1, isHeroTier ? 0.65 : 0.25, pull)
          targetZoomDelta = zVal
          targetPitchDelta = (isHeroTier ? -0.04 : -0.02) * (1 - pull)
          if (isHeroTier) showLetterbox = true
        }
        // Show vertical Song calligraphy stamp from mid-windup through burst hold!
        if (inst.t >= windup * 0.45 && inst.t <= windup + burst + hold + 0.38) {
          if (!inst.calligShown) {
            inst.calligShown = true
            this._showCalligraphy(def, def.id === 'wusong_tiger_palm')
          }
          anyCalligActive = true
        }
      }

      // Beat 1 Converging Qi-Charge Ring (tightens inward during windup, snaps away on burst!)
      if (parts.chargeRing) {
        if (inst.t < windup) {
          const sc = THREE.MathUtils.lerp(1.45, 0.42, easeInCubic(tW))
          parts.chargeRing.visible = true
          parts.chargeRing.scale.setScalar(sc)
          parts.chargeRing.rotation.z = inst.t * 4.2
          parts.chargeRing.material.uniforms.uOpacity.value = Math.sin(tW * Math.PI) * 0.85
        } else {
          parts.chargeRing.visible = false
        }
      }

      // Per-skill multi-stage 3D VFX animation!
      if (def.id === 'basic_snow_slash') {
        const thrustT = inst.t < windup ? 0 : Math.min(1, (inst.t - windup) / 0.26)
        const sweepStart = windup + 0.24
        const sweepT = inst.t < sweepStart ? 0 : Math.min(1, (inst.t - sweepStart) / 0.32)
        if (parts.frostLance) {
          const showL = inst.t >= windup && thrustT < 1.0
          parts.frostLance.visible = showL
          if (showL) {
            parts.frostLance.scale.set(0.65 + easeOutExpo(thrustT) * 0.55, 1, 0.2 + easeOutExpo(thrustT) * 0.95)
            parts.frostLance.material.uniforms.uOpacity.value = 0.92 * (1 - Math.pow(thrustT, 1.8))
          }
        }
        parts.slashMain.material.uniforms.uReveal.value = sweepT <= 0 ? 0.0 : easeOutExpo(sweepT)
        parts.slashMain.material.uniforms.uSweepStart.value = Math.max(0, tD * 0.95)
        parts.slashMain.material.uniforms.uOpacity.value = (sweepT <= 0 ? 0 : 0.96 * fadeAlpha)
        parts.slashEcho.material.uniforms.uReveal.value = sweepT <= 0 ? 0.0 : easeOutExpo(sweepT) * 0.95
        parts.slashEcho.material.uniforms.uSweepStart.value = Math.max(0, tD * 0.88)
        parts.slashEcho.material.uniforms.uOpacity.value = (sweepT <= 0 ? 0 : 0.35 * fadeAlpha)
        parts.groundArc.material.uniforms.uOpacity.value = (sweepT <= 0 ? 0 : 0.36 * slowDryAlpha)
        const gPulse = (inst.t >= windup ? fadeAlpha : tW * 0.25) * gradeWeight
        maxDarken = Math.max(maxDarken, 0.22 * gPulse)
        if (maxDarken === 0.22 * gPulse) bestTint = '#b4d8f2'
      } else if (def.id === 'shixiu_triple_cleave') {
        const beatStarts = [windup, windup + 0.25, windup + 0.54]
        parts.slashes.forEach((m, idx) => {
          const st = beatStarts[idx]
          const localP = inst.t < st ? 0 : Math.min(1, (inst.t - st) / 0.26)
          m.material.uniforms.uReveal.value = localP <= 0 ? 0 : easeOutExpo(localP)
          m.material.uniforms.uSweepStart.value = Math.max(0, (tD - 0.08) * 1.1)
          m.material.uniforms.uOpacity.value = localP <= 0 ? 0 : (idx === 2 ? 0.95 : 0.96) * fadeAlpha
        })
        parts.groundFan.material.uniforms.uOpacity.value = (inst.t < windup ? 0 : 0.78 * slowDryAlpha)
        parts.groundCrack.material.uniforms.uOpacity.value = (inst.t < windup + 0.54 ? 0 : 0.72 * slowDryAlpha)
        parts.phantoms.forEach((p, idx) => {
          const local = inst.t < windup ? 0 : easeOutExpo(Math.min(1, tB * 1.4))
          p.position.z = (0.4 + idx * 1.25) * (0.35 + 0.70 * local)
          p.material.uniforms.uOpacity.value = inst.t < windup ? 0 : (0.82 - idx * 0.16) * fadeAlpha
        })
        const gPulse = (inst.t >= windup ? fadeAlpha : tW * 0.4) * gradeWeight
        maxInkDesat = Math.max(maxInkDesat, 0.42 * gPulse)
        maxDarken = Math.max(maxDarken, 0.44 * gPulse)
        if (maxDarken === 0.44 * gPulse) bestTint = '#e88872'
      } else if (def.id === 'shiqian_shadow_step') {
        const showB = inst.t >= windup
        parts.groundRing.rotation.z = inst.t * 0.95
        parts.groundRing.material.uniforms.uOpacity.value = showB ? 0.44 * slowDryAlpha : tW * 0.22
        parts.smokeWall.material.uniforms.uUvOffset.value.x = inst.t * 0.85
        parts.smokeWall.material.uniforms.uOpacity.value = showB ? 0.36 * fadeAlpha : 0
        const cutStart = windup + 0.22
        const cutT = inst.t < cutStart ? 0 : Math.min(1, (inst.t - cutStart) / 0.32)
        parts.slashMain.rotation.y = -0.9 + easeOutExpo(cutT) * 2.2
        parts.slashMain.material.uniforms.uReveal.value = cutT <= 0 ? 0 : easeOutExpo(cutT)
        parts.slashMain.material.uniforms.uOpacity.value = cutT <= 0 ? 0 : 0.96 * fadeAlpha
        parts.phantoms.forEach((p, idx) => {
          const drift = easeOutQuart(Math.min(1, tB * 1.3))
          p.position.z = 0.5 + drift * (2.8 + (idx === 1 ? 1.4 : 0))
          p.material.uniforms.uOpacity.value = showB ? 0.88 * Math.max(0, 1 - tD * 1.3) : 0
        })
        const gPulse = (showB ? fadeAlpha : tW * 0.35) * gradeWeight
        maxDarken = Math.max(maxDarken, 0.48 * gPulse)
        if (maxDarken === 0.48 * gPulse) bestTint = '#6ac2a8'
      } else if (def.id === 'huarong_star_volley') {
        // Ascending Celestial Big Dipper Dome + Skyward Flare + 7 Staggered Starlight Spears Raining Down!
        const domeOpen = easeOutQuart(Math.min(1, inst.t / windup))
        parts.groundDisk.scale.setScalar(0.35 + 0.65 * domeOpen)
        parts.groundDisk.rotation.z = inst.t * 0.38
        parts.groundDisk.material.uniforms.uOpacity.value = 0.42 * domeOpen * slowDryAlpha
        parts.domeWall.scale.set(0.5 + 0.5 * domeOpen, domeOpen, 0.5 + 0.5 * domeOpen)
        parts.domeWall.material.uniforms.uUvOffset.value.x = inst.t * 0.46
        parts.domeWall.material.uniforms.uUvOffset.value.y = -inst.t * 0.16
        parts.domeWall.material.uniforms.uOpacity.value = 0.34 * domeOpen * fadeAlpha
        parts.ceilingStar.scale.setScalar(0.45 + 0.55 * domeOpen)
        parts.ceilingStar.rotation.z = -inst.t * 0.25
        parts.ceilingStar.material.uniforms.uOpacity.value = domeOpen * fadeAlpha

        // Skyward flare arrow climbing from bow to dome ceiling!
        if (parts.flareArrow) {
          const flT = inst.t < windup ? -1 : (inst.t - windup) / 0.28
          const showFl = flT >= 0 && flT <= 1.0
          parts.flareArrow.visible = showFl
          if (showFl) {
            parts.flareArrow.position.y = 1.6 + easeOutQuad(flT) * 7.5
            parts.flareArrow.material.uniforms.uOpacity.value = 1.0 - flT * 0.85
          }
        }
        // 7 Sequential Starlight Spears plunging diagonally from heaven & lingering planted in snow!
        parts.starSpears.forEach((sp, k) => {
          const startAt = windup + 0.06 + k * 0.095
          if (inst.t < startAt) {
            sp.mat.uniforms.uOpacity.value = 0
            return
          }
          const fallP = Math.min(1, (inst.t - startAt) / 0.12)
          sp.mesh.position.y = THREE.MathUtils.lerp(13.5, 2.25, easeInCubic(fallP))
          const lingerFade = Math.max(0, 1 - Math.max(0, inst.t - (startAt + 0.65)) / 1.15)
          sp.mat.uniforms.uOpacity.value = 0.96 * lingerFade
        })
        const gPulse = (inst.t >= windup ? fadeAlpha : easeInCubic(tW) * 0.82) * gradeWeight
        maxDarken = Math.max(maxDarken, 0.78 * gPulse)
        if (maxDarken === 0.78 * gPulse) bestTint = '#5c7ac8'
      } else if (def.id === 'likui_whirlwind_axe') {
        const spinning = inst.t >= windup
        const slamT = inst.t < windup + 1.12 ? 0 : Math.min(1, (inst.t - (windup + 1.12)) / 0.22)
        parts.groundCrack.scale.setScalar(0.65 + 0.45 * easeOutExpo(slamT))
        parts.groundCrack.material.uniforms.uOpacity.value = slamT > 0 ? 0.78 * slowDryAlpha : (spinning ? 0.32 * fadeAlpha : 0)
        parts.outerCone.rotation.y = inst.t * 7.2
        parts.outerCone.material.uniforms.uUvOffset.value.x = inst.t * 2.4
        parts.outerCone.material.uniforms.uOpacity.value = spinning ? 0.38 * fadeAlpha : tW * 0.16
        parts.innerCone.rotation.y = -inst.t * 11.5
        parts.innerCone.material.uniforms.uUvOffset.value.x = -inst.t * 3.6
        parts.innerCone.material.uniforms.uOpacity.value = spinning ? 0.95 * fadeAlpha : tW * 0.35
        parts.axeRing.rotation.y = inst.t * 16.0
        parts.axeRing.material.uniforms.uOpacity.value = spinning ? 0.94 * Math.max(0, 1 - tD * 1.25) : 0
        const gPulse = (spinning ? fadeAlpha : tW * 0.45) * gradeWeight
        maxDarken = Math.max(maxDarken, 0.52 * gPulse)
        if (maxDarken === 0.52 * gPulse) bestTint = '#d88248'
      } else if (def.id === 'wusong_tiger_palm') {
        const pounceT = inst.t < windup ? 0 : Math.min(1, (inst.t - windup) / 0.28)
        const clawT = inst.t < windup + 0.26 ? 0 : Math.min(1, (inst.t - (windup + 0.26)) / 0.34)
        const slamT = inst.t < windup + 0.58 ? 0 : Math.min(1, (inst.t - (windup + 0.58)) / 0.30)

        parts.groundFan.scale.set(0.35 + easeOutExpo(pounceT) * 0.78, 0.35 + easeOutExpo(pounceT) * 0.78, 1)
        parts.groundFan.material.uniforms.uOpacity.value = pounceT <= 0 ? 0 : 0.96 * slowDryAlpha
        parts.groundCrack.scale.setScalar(0.4 + easeOutExpo(slamT) * 0.75)
        parts.groundCrack.material.uniforms.uOpacity.value = slamT <= 0 ? 0 : 0.76 * slowDryAlpha

        // Towering Roaring Ink Tiger-Head Crest faces camera cleanly so the fierce "王" tiger totem reads square-on!
        if (parts.tigerTotem) {
          const tShow = inst.t >= windup + 0.14
          const tGrow = tShow ? easeOutExpo(Math.min(1, (inst.t - (windup + 0.14)) / 0.28)) : 0
          parts.tigerTotem.scale.setScalar(0.35 + tGrow * 0.88)
          parts.tigerTotem.position.y = 2.6 + tGrow * 0.95
          if (camera) {
            const camDir = new THREE.Vector3()
            camera.getWorldDirection(camDir)
            const camYawWorld = Math.atan2(-camDir.x, -camDir.z)
            parts.tigerTotem.rotation.set(-0.22, camYawWorld - inst.opts.yaw, 0)
          }
          parts.tigerTotem.material.uniforms.uOpacity.value = tShow ? 0.96 * Math.max(0, 1 - tD * 1.15) : 0
        }
        parts.clawL.scale.setScalar(0.35 + easeOutExpo(clawT) * 0.88)
        parts.clawR.scale.setScalar(0.35 + easeOutExpo(clawT) * 0.88)
        const clawAlpha = clawT <= 0 ? 0 : Math.max(0, 1 - Math.pow(tD, 0.82) * 1.35)
        parts.clawL.material.uniforms.uOpacity.value = 0.98 * clawAlpha
        parts.clawR.material.uniforms.uOpacity.value = 0.94 * clawAlpha
        parts.phantoms.forEach((p, idx) => {
          const snap = easeOutExpo(pounceT)
          p.position.z = (0.6 + idx * 1.5) * (0.25 + 0.82 * snap)
          p.material.uniforms.uOpacity.value = pounceT <= 0 ? 0 : (0.94 - idx * 0.14) * Math.max(0, 1 - tD * 1.3)
        })
        // Signature Stark B&W Chinese Sumi-Ink World Desaturation (snaps in during Tiger Coil!)
        const inkEnv = inst.t < windup * 0.58
          ? 0.0
          : inst.t < windup
            ? easeInCubic((inst.t - windup * 0.58) / (windup * 0.42)) * 0.85
            : inst.t < windup + burst + hold
              ? 0.98
              : 0.98 * Math.max(0, 1 - easeOutQuad(tD))
        maxInkDesat = Math.max(maxInkDesat, inkEnv * gradeWeight)
        maxDarken = Math.max(maxDarken, 0.36 * inkEnv * gradeWeight)
        if (maxDarken === 0.36 * inkEnv * gradeWeight) bestTint = '#cccac4'
      } else if (def.id === 'luzhishen_zen_smash') {
        const sweepT = inst.t < windup ? 0 : Math.min(1, (inst.t - windup) / 0.32)
        const slamT = inst.t < windup + 0.34 ? 0 : Math.min(1, (inst.t - (windup + 0.34)) / 0.28)
        parts.slashMain.rotation.y = -0.8 + easeOutExpo(sweepT) * 2.4
        parts.slashMain.material.uniforms.uReveal.value = sweepT <= 0 ? 0 : easeOutExpo(sweepT)
        parts.slashMain.material.uniforms.uOpacity.value = sweepT <= 0 ? 0 : 0.94 * fadeAlpha
        parts.shockWall.scale.set(0.45 + easeOutExpo(slamT) * 0.85, 0.5 + easeOutExpo(slamT) * 0.6, 0.45 + easeOutExpo(slamT) * 0.85)
        parts.shockWall.rotation.y = inst.t * 5.2
        parts.shockWall.material.uniforms.uOpacity.value = slamT <= 0 ? 0 : 0.78 * fadeAlpha
        parts.groundCrack.scale.setScalar(0.35 + easeOutExpo(slamT) * 0.75)
        parts.groundCrack.material.uniforms.uOpacity.value = slamT <= 0 ? 0 : 0.86 * slowDryAlpha
        const gPulse = (inst.t >= windup ? fadeAlpha : tW * 0.4) * gradeWeight
        maxDarken = Math.max(maxDarken, 0.46 * gPulse)
        if (maxDarken === 0.46 * gPulse) bestTint = '#e89b4c'
      } else if (def.id === 'lujunyi_qilin_spear') {
        const starts = [windup, windup + 0.26, windup + 0.54]
        parts.lances.forEach((m, idx) => {
          const p = inst.t < starts[idx] ? 0 : Math.min(1, (inst.t - starts[idx]) / 0.24)
          m.visible = p > 0
          if (p > 0) {
            m.scale.set(0.55 + easeOutExpo(p) * 0.65, 1, 0.2 + easeOutExpo(p) * 0.95)
            m.material.uniforms.uOpacity.value = 0.96 * fadeAlpha
          }
        })
        parts.groundFan.material.uniforms.uOpacity.value = inst.t < windup ? 0 : 0.66 * slowDryAlpha
        parts.groundCrack.material.uniforms.uOpacity.value = inst.t < windup + 0.54 ? 0 : 0.82 * slowDryAlpha
        const gPulse = (inst.t >= windup ? fadeAlpha : tW * 0.45) * gradeWeight
        maxDarken = Math.max(maxDarken, 0.50 * gPulse)
        if (maxDarken === 0.50 * gPulse) bestTint = '#58c8a2'
      } else if (def.id === 'gongsunsheng_five_thunder') {
        const openP = easeOutQuart(Math.min(1, inst.t / windup))
        parts.baguaDisk.scale.setScalar(0.3 + 0.7 * openP)
        parts.baguaDisk.rotation.z = inst.t * 0.65
        parts.baguaDisk.material.uniforms.uOpacity.value = 0.54 * openP * slowDryAlpha
        parts.ceilingSeal.scale.setScalar(0.4 + 0.6 * openP)
        parts.ceilingSeal.rotation.z = -inst.t * 0.42
        parts.ceilingSeal.material.uniforms.uOpacity.value = 0.90 * openP * fadeAlpha
        parts.bolts.forEach((b, k) => {
          const st = windup + k * 0.16
          if (inst.t < st) { b.mat.uniforms.uOpacity.value = 0; return }
          const dtB = inst.t - st
          const flash = Math.max(0, 1 - dtB / 0.42)
          b.mesh.position.y = 3.6
          b.mesh.scale.set(0.8 + flash * 0.65, 1.0, 0.8 + flash * 0.65)
          b.mat.uniforms.uOpacity.value = Math.min(1, flash * 1.4)
        })
        const gPulse = (inst.t >= windup ? fadeAlpha : easeInCubic(tW) * 0.8) * gradeWeight
        maxDarken = Math.max(maxDarken, 0.72 * gPulse)
        if (maxDarken === 0.72 * gPulse) bestTint = '#5898d8'
      }

      if (camera && inst.opts.isHero) {
        const proj = inst.group.position.clone().add(new THREE.Vector3(0, 1.2, 0)).project(camera)
        focusX = proj.x * 0.5 + 0.5
        focusY = proj.y * 0.5 + 0.5
      }

      if (inst.t >= total) {
        this.scene.remove(inst.group)
        inst.disposables.forEach((d) => { try { d.dispose() } catch {} })
        this.active.splice(i, 1)
      }
    }

    if (!anyCalligActive) this._hideCalligraphy()
    this._setLetterbox(showLetterbox)

    // Smooth cinema rig outputs
    const s = Math.min(1, dt * 10)
    this.cinema.zoomDelta += (targetZoomDelta - this.cinema.zoomDelta) * s
    this.cinema.pitchDelta += (targetPitchDelta - this.cinema.pitchDelta) * s
    this.cinema.worldTimeScale += (targetTimeScale - this.cinema.worldTimeScale) * Math.min(1, dt * 16)
    this.cinema.letterbox = showLetterbox

    this.envGrade.inkDesat = maxInkDesat
    this.envGrade.darken = maxDarken
    this.envGrade.tint = bestTint
    this.envGrade.cx = focusX
    this.envGrade.cy = focusY
  }
}
