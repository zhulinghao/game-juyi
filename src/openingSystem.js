/**
 * 《聚义》浪漫主义开场体系：
 *   阶段一：黑边宽银幕水墨画卷独白（无尬聊、无硬抄天赋页，直接定调“风雪一灯，保卫百姓”的江湖浪漫）
 *   阶段二：3D 梁山雪夜实景宣纸对话 + 居中尖头宣纸抉择（朱贵接引 + 动身礼，无缝落入山寨实玩）
 */

export const OPENING_CUTSCENES = [
  {
    id: 'winter',
    seal: '风雪',
    caption: '大雪连下了七日，官府封仓征粮，北地十里寒村断了炊烟。世道太冷，总该有人先点起一盏不肯熄灭的灯。',
  },
  {
    id: 'vow',
    seal: '侠心',
    caption: '你并非名震天下的梁山好汉，只是个身无长物的白衣游侠。不为功名，也不恋金银，只凭一腔笨拙的侠心——贪官锁在库里的，本就是百姓过冬的口粮。',
  },
  {
    id: 'juyi',
    seal: '同袍',
    caption: '若江湖注定风雪漫天，便在雪夜里筑一座亮着灯火的寨子，邀天下不平人同饮烈酒——从贪吏手中夺回十万贯民脂，护这一方百姓安稳过冬，迎一场春风。',
  },
]

export const CAMP_OPENING_SCRIPT = [
  {
    speaker: '旱地忽律 · 朱贵',
    portrait: 'scout',
    text: '少侠！山下流民都在传，有个不怕死的白衣游侠要在梁山坡点起雪夜篝火，替百姓从贪官库里把过冬的粮银夺回来——我朱贵走南闯北半辈子，头一回见这么傻、也这么让人热血沸腾的念头！',
  },
  {
    speaker: '白衣游侠 · 归舟',
    portrait: 'linchong',
    text: '天下太大，我护不住所有人。但只要这堆火还烧着，方圆百里的百姓便有热饭、有药医、有处避雪。梁中书搜刮了十万贯民脂作生辰纲——我们一步步建起庇护之寨，终有一夜，把属于百姓的东西悉数还给他们。',
  },
  {
    speaker: '旱地忽律 · 朱贵',
    portrait: 'scout',
    text: '说得好！这风雪夜里，就该有你这样敢做梦的少年！小弟先奉上三样微薄心意，少侠准备如何迈出第一步？',
    choices: [
      {
        id: 'gift_build',
        label: '先搭遮风暖棚与医馆，让山下流民有处落脚。（杉木+3、草药+2、精铁+1，兴建忠义堂）',
      },
      {
        id: 'gift_silver',
        label: '先筹一笔济世盘缠，黑市备妥烈酒伤药再入荒。（纹银 +220，充盈山寨军饷）',
      },
      {
        id: 'gift_combat',
        label: '先取一柄顺手朴刀与蒙汗药酒，今夜便去沧州贪官库走一遭！（寒铁朴刀 + 蒙汗药酒×2）',
      },
    ],
  },
]

const _imgCache = new Map()
function getLoadedImg(src) {
  if (!src) return null
  if (!_imgCache.has(src)) {
    const img = new Image()
    img.src = src
    _imgCache.set(src, img)
  }
  const im = _imgCache.get(src)
  return im.complete && im.naturalWidth > 0 ? im : null
}

/**
 * Renders the 3-frame cinema letterboxed opening:
 * - Frame 0 (风雪): Transparent center reveals live 3D snowy campfire behind sepia cinema wash!
 * - Frame 1 (侠心): Crisp nearest-neighbor pixel-art wandering hero emerging from warm hearth embers!
 * - Frame 2 (同袍): Crisp 5-hero pixel-art ink scroll (花荣、石秀、归舟、时迁、李逵)!
 */
export function drawSepiaCutsceneFrame(canvas, frameIdx, time, getPortrait) {
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  const W = canvas.width, H = canvas.height
  ctx.clearRect(0, 0, W, H)

  if (frameIdx === 0) {
    const tint = ctx.createLinearGradient(0, 0, 0, H)
    tint.addColorStop(0, 'rgba(38, 28, 18, 0.42)')
    tint.addColorStop(0.5, 'rgba(72, 54, 34, 0.16)')
    tint.addColorStop(1, 'rgba(18, 13, 9, 0.56)')
    ctx.fillStyle = tint
    ctx.fillRect(0, 0, W, H)
  } else if (frameIdx === 1) {
    const bg = ctx.createLinearGradient(0, 0, W, H)
    bg.addColorStop(0, '#241d16'); bg.addColorStop(0.5, '#4b3c2d'); bg.addColorStop(1, '#1a140f')
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H)

    ctx.fillStyle = 'rgba(218, 200, 168, 0.14)'
    ctx.beginPath(); ctx.moveTo(0, H)
    for (let x = 0; x <= W; x += 32) ctx.lineTo(x, H * 0.5 + Math.sin(x * 0.007 + 1.2) * 40)
    ctx.lineTo(W, H); ctx.closePath(); ctx.fill()

    const emberG = ctx.createRadialGradient(W * 0.24, H * 0.72, 10, W * 0.24, H * 0.72, 260)
    emberG.addColorStop(0, 'rgba(255, 174, 78, 0.40)')
    emberG.addColorStop(0.5, 'rgba(196, 94, 34, 0.16)')
    emberG.addColorStop(1, 'rgba(196, 94, 34, 0)')
    ctx.fillStyle = emberG; ctx.fillRect(0, 0, W, H)

    const heroImg = getLoadedImg(getPortrait('linchongFull'))
    if (heroImg) {
      const ph = H * 0.90
      const pw = ph * (heroImg.naturalWidth / heroImg.naturalHeight)
      const cx = W * 0.52, py = H * 0.05
      ctx.save()
      ctx.imageSmoothingEnabled = false
      ctx.drawImage(heroImg, Math.round(cx - pw * 0.5), Math.round(py), Math.round(pw), Math.round(ph))
      ctx.restore()
      ctx.strokeStyle = 'rgba(216, 184, 118, 0.65)'; ctx.lineWidth = 2
      ctx.strokeRect(Math.round(cx - pw * 0.5), Math.round(py), Math.round(pw), Math.round(ph))
    }

    for (let k = 0; k < 22; k++) {
      const ex = W * 0.14 + ((k * 43 + time * 14) % (W * 0.72))
      const ey = H - ((k * 57 + time * (28 + (k % 4) * 9)) % H)
      ctx.fillStyle = `rgba(255, ${165 + (k % 4) * 18}, 74, ${0.38 + (k % 3) * 0.2})`
      ctx.fillRect(Math.round(ex), Math.round(ey), 3, 3)
    }
  } else {
    const bg = ctx.createLinearGradient(0, 0, 0, H)
    bg.addColorStop(0, '#2a2118'); bg.addColorStop(0.55, '#463626'); bg.addColorStop(1, '#16110c')
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H)

    // Soft glowing hearth horizon behind the 5-hero scroll gallery
    const glow = ctx.createRadialGradient(W * 0.5, H * 0.5, 20, W * 0.5, H * 0.5, 380)
    glow.addColorStop(0, 'rgba(232, 178, 86, 0.22)')
    glow.addColorStop(1, 'rgba(232, 178, 86, 0)')
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H)

    // All 5 heroes rendered at matching 2.5x nearest-neighbor pixel density (0 cropping!)
    const cards = [
      { key: 'huarong', name: '花荣', sub: '小李广', w: 160, artH: 160 },
      { key: 'shixiu', name: '石秀', sub: '拼命三郎', w: 160, artH: 160 },
      { key: 'linchongFull', name: '归舟', sub: '白衣游侠', w: 190, artH: 255, center: true },
      { key: 'shiqian', name: '时迁', sub: '鼓上蚤', w: 160, artH: 160 },
      { key: 'likui', name: '李逵', sub: '黑旋风', w: 160, artH: 160 },
    ]
    const gap = 16
    const totalW = cards.reduce((s, c) => s + c.w, 0) + gap * (cards.length - 1)
    let curX = Math.round((W - totalW) * 0.5)
    cards.forEach((c) => {
      const im = getLoadedImg(getPortrait(c.key))
      const plaqueH = 42
      const totalH = c.artH + plaqueH
      const y = Math.round((H - totalH) * 0.5 + (c.center ? 0 : 8))
      const x = curX
      curX += c.w + gap

      // Card backing
      ctx.fillStyle = '#14100c'
      ctx.fillRect(x, y, c.w, totalH)

      // Crisp 1:1 nearest-neighbor pixel art (zero distortion / zero face clipping)
      if (im) {
        ctx.save()
        ctx.imageSmoothingEnabled = false
        ctx.drawImage(im, x, y, c.w, c.artH)
        ctx.restore()
      }

      // Subtle ink divider & bottom name plaque
      ctx.fillStyle = c.center ? '#211a12' : '#18130e'
      ctx.fillRect(x, y + c.artH, c.w, plaqueH)
      ctx.fillStyle = c.center ? 'rgba(242, 202, 108, 0.5)' : 'rgba(176, 148, 100, 0.35)'
      ctx.fillRect(x, y + c.artH, c.w, 1)

      ctx.strokeStyle = c.center ? 'rgba(242, 202, 108, 0.94)' : 'rgba(186, 158, 108, 0.62)'
      ctx.lineWidth = c.center ? 2.4 : 1.4
      ctx.strokeRect(x, y, c.w, totalH)

      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillStyle = c.center ? '#fce6ac' : '#e6d6b6'
      ctx.font = c.center ? '900 16px "Noto Serif SC", "SimSun", serif' : '800 14.5px "Noto Serif SC", "SimSun", serif'
      ctx.fillText(c.name, x + c.w * 0.5, y + c.artH + 15)
      ctx.fillStyle = c.center ? '#d4b26e' : '#9c8a6c'
      ctx.font = '600 11px "Noto Serif SC", "SimSun", serif'
      ctx.fillText(c.sub, x + c.w * 0.5, y + c.artH + 32)
    })
  }

  // Drifting pixel snow motes
  ctx.fillStyle = 'rgba(248, 240, 222, 0.72)'
  for (let s = 0; s < 30; s++) {
    const sx = ((s * 97 + time * (16 + (s % 4) * 7)) % (W + 40)) - 20
    const sy = ((s * 61 + time * (24 + (s % 5) * 9)) % (H + 20)) - 10
    ctx.fillRect(Math.round(sx), Math.round(sy), 3, 3)
  }

  // Traditional Song Red Square Seal Stamp in open sky
  const seal = OPENING_CUTSCENES[frameIdx]?.seal || '聚义'
  const sx = frameIdx === 1 ? W * 0.16 : frameIdx === 2 ? W * 0.89 : W * 0.82
  const sy = frameIdx === 2 ? H * 0.08 : H * 0.14
  ctx.fillStyle = 'rgba(176, 36, 28, 0.90)'
  ctx.fillRect(sx, sy, 36, 36)
  ctx.strokeStyle = 'rgba(245, 228, 198, 0.88)'; ctx.lineWidth = 1.6
  ctx.strokeRect(sx + 2.5, sy + 2.5, 31, 31)
  ctx.fillStyle = '#f8ecd4'
  ctx.font = '900 13.5px "Noto Serif SC", "SimSun", serif'
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  ctx.fillText(seal[0] || '聚', sx + 18, sy + 12)
  ctx.fillText(seal[1] || '义', sx + 18, sy + 25)

  // Feathered cinema edge vignette
  ctx.save()
  const edgeGrad = ctx.createRadialGradient(W * 0.5, H * 0.5, W * 0.36, W * 0.5, H * 0.5, W * 0.6)
  edgeGrad.addColorStop(0, 'rgba(6, 5, 4, 0)')
  edgeGrad.addColorStop(0.76, 'rgba(6, 5, 4, 0.28)')
  edgeGrad.addColorStop(1, 'rgba(6, 5, 4, 0.96)')
  ctx.fillStyle = edgeGrad
  ctx.fillRect(0, 0, W, H)
  ctx.strokeStyle = '#060504'; ctx.lineWidth = 14
  ctx.strokeRect(0, 0, W, H)
  ctx.restore()
}
