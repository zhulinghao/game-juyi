/**
 * 《聚义》电影级宋韵水墨开场体系（逐帧参考《逸剑风云决》五幕叙事语法）：
 *   第 1 幕 (prologue)  ：压暗暮雪寒村全幅 CG + 居中错峰浮现诗意独白（无遮挡边框/卡片）
 *   第 2 幕 (intertitle)：纯黑留白地名过场卡（— 北宋宣和 · 水泊梁山 —）
 *   第 3 幕 (cinema)    ：全幅宽银幕 Ken Burns 孤灯白衣游侠 CG + 实时飘雪火星 + 极简底部浮字
 *   第 4 幕 (cinema)    ：全幅宽银幕 Ken Burns 梁山雪夜篝火五虎聚义 CG + 极简底部浮字
 *   第 5 幕 (3D 实景)   ：无加载无缝淡入 3D 梁山雪夜篝火 + 半透撕边墨带破框大立绘对话与动身礼抉择
 */
import { OPENING_CG_ASSETS } from './openingCgAssets.js'

export const OPENING_CUTSCENES = [
  {
    id: 'dusk',
    mode: 'prologue',
    cgKey: 'dusk',
    seal: '风雪',
    dim: 0.46,
    embers: false,
    autoMs: 7400,
    kenBurns: { s0: 1.03, s1: 1.11, x0: 0, x1: -1.4, y0: 0, y1: -0.6 },
    lines: [
      '宣和末年，大雪封山七日。',
      '官府锁仓征粮，北地寒村断绝炊烟。',
      '权奸梁中书搜刮十万贯民脂，作生辰纲押赴东京。',
      '世道凛冽，孤灯难明——',
      '总该有人，先在风雪里点起一把不肯熄灭的火……',
    ],
    caption: '宣和末年，大雪封山七日。官府锁仓征粮，北地寒村断绝炊烟。总该有人，先在风雪里点起一把不肯熄灭的火。',
  },
  {
    id: 'intertitle',
    mode: 'intertitle',
    cgKey: null,
    seal: '',
    dim: 1.0,
    embers: false,
    autoMs: 3200,
    location: '北宋宣和 · 水泊梁山',
    subLocation: '大雪夜 · 聚义坡',
    caption: '— 北宋宣和 · 水泊梁山 —',
  },
  {
    id: 'hero',
    mode: 'cinema',
    cgKey: 'hero',
    seal: '侠心',
    dim: 0.14,
    embers: true,
    autoMs: 6600,
    kenBurns: { s0: 1.01, s1: 1.09, x0: -0.8, x1: 1.1, y0: 0.4, y1: -0.5 },
    captionLines: [
      '你非名震天下的巨寇，只是一介身无长物的白衣游侠。',
      '不为功名，不恋金银——只愿从贪吏库中，夺回百姓过冬的粮与火。',
    ],
    caption: '你非名震天下的巨寇，只是一介身无长物的白衣游侠。不为功名，不恋金银——只愿从贪吏库中，夺回百姓过冬的粮与火。',
  },
  {
    id: 'oath',
    mode: 'cinema',
    cgKey: 'oath',
    seal: '聚义',
    dim: 0.12,
    embers: true,
    autoMs: 7000,
    kenBurns: { s0: 1.08, s1: 1.01, x0: 0.7, x1: -0.5, y0: -0.4, y1: 0.3 },
    captionLines: [
      '若江湖注定风雪漫天，便在梁山坡筑一座亮着灯火的寨子。',
      '邀天下不平人同饮烈酒——护这一方百姓安稳过冬，迎一场春风。',
    ],
    caption: '若江湖注定风雪漫天，便在梁山坡筑一座亮着灯火的寨子。邀天下不平人同饮烈酒——护这一方百姓安稳过冬，迎一场春风。',
  },
]

export function getOpeningCgSrc(cgKey) {
  if (!cgKey) return ''
  return OPENING_CG_ASSETS[cgKey] || ''
}

export const CAMP_OPENING_SCRIPT = [
  {
    speaker: '旱地忽律 · 朱贵',
    portrait: 'scout',
    text: '少侠！山下流民都在传，有个白衣游侠要在梁山坡点起雪夜篝火，替百姓从贪官库里夺回过冬粮银——我朱贵走南闯北半辈子，头一回见这么让人热血沸腾的念头！',
  },
  {
    speaker: '白衣游侠 · 归舟',
    portrait: 'linchong',
    text: '天下太大，我护不住所有人。但只要这堆火还烧着，方圆百里的百姓便有热饭、有药医、有处避雪。梁中书搜刮了十万贯民脂作生辰纲——我们一步步筑寨聚义，终有一夜悉数还给他们。',
  },
  {
    speaker: '旱地忽律 · 朱贵',
    portrait: 'scout',
    text: '说得好！这风雪夜里，就该有你这样敢做梦的少年！小弟先奉上三份薄礼，少侠准备从何处迈出第一步？',
    choices: [
      {
        id: 'gift_build',
        label: '先筹建材兴寨，让山下流民有处避雪。（杉木 +2、草药 +1）',
      },
      {
        id: 'gift_silver',
        label: '先筹一笔启动军饷，黑市备妥伤药再入荒。（纹银 +110）',
      },
      {
        id: 'gift_combat',
        label: '先取一柄顺手哨棒与蒙汗药酒，今夜便去沧州雪原走一遭！（粗铁哨棒 +1 · 蒙汗药酒 ×1）',
      },
    ],
  },
]

// Lightweight 60fps winter-snow & rising hearth-ember atmospheric particle overlay
const SNOW_SEED = Array.from({ length: 48 }, (_, i) => ({
  x: (i * 0.6180339887) % 1,
  y: (i * 0.3819660113 + 0.17) % 1,
  vx: 0.018 + (i % 5) * 0.008,
  vy: 0.042 + (i % 4) * 0.018,
  r: 1.1 + (i % 3) * 0.85,
  a: 0.28 + (i % 4) * 0.14,
  phase: i * 1.7,
}))

const EMBER_SEED = Array.from({ length: 28 }, (_, i) => ({
  x: 0.22 + ((i * 0.731) % 0.56),
  y: (i * 0.413) % 1,
  vy: 0.055 + (i % 5) * 0.022,
  sway: 0.014 + (i % 3) * 0.008,
  r: 1.2 + (i % 3) * 0.7,
  phase: i * 2.1,
  hue: i % 3 === 0 ? '#ffd884' : i % 3 === 1 ? '#ff9d44' : '#ffbd66',
}))

/**
 * Draws atmospheric live winter snowfall & warm hearth embers over the full-bleed CG stage.
 * Exported under both new name (`drawOpeningAtmosphere`) and legacy name (`drawSepiaCutsceneFrame`).
 */
export function drawOpeningAtmosphere(canvas, frameIdx, time) {
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  const W = canvas.width
  const H = canvas.height
  ctx.clearRect(0, 0, W, H)

  const beat = OPENING_CUTSCENES[frameIdx] || OPENING_CUTSCENES[0]
  const isIntertitle = beat.mode === 'intertitle'

  // Subtle falling snow across every beat (ultra-faint on pure black intertitle for serene stillness)
  const snowCount = isIntertitle ? 14 : SNOW_SEED.length
  const alphaMult = isIntertitle ? 0.26 : beat.mode === 'prologue' ? 0.62 : 0.85
  for (let i = 0; i < snowCount; i++) {
    const s = SNOW_SEED[i]
    const px = ((s.x + time * s.vx + Math.sin(time * 0.9 + s.phase) * 0.015) % 1 + 1) % 1
    const py = ((s.y + time * s.vy) % 1 + 1) % 1
    ctx.fillStyle = `rgba(242, 238, 228, ${(s.a * alphaMult).toFixed(3)})`
    ctx.beginPath()
    ctx.arc(px * W, py * H, s.r, 0, Math.PI * 2)
    ctx.fill()
  }

  // Rising warm amber lantern / bonfire embers on Hero & Oath beats
  if (beat.embers) {
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    for (let i = 0; i < EMBER_SEED.length; i++) {
      const e = EMBER_SEED[i]
      const prog = ((e.y + time * e.vy) % 1 + 1) % 1
      const py = (1 - prog) * H
      const px = (e.x + Math.sin(time * 1.4 + e.phase) * e.sway) * W
      const fade = Math.sin(prog * Math.PI) * 0.72
      if (fade <= 0.02) continue
      ctx.globalAlpha = fade
      ctx.fillStyle = e.hue
      ctx.beginPath()
      ctx.arc(px, py, e.r, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
  }
}

export const drawSepiaCutsceneFrame = drawOpeningAtmosphere
