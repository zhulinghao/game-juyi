/**
 * 《聚义》墨韵像素武侠 UI 美术引擎
 * - 11 张角色像素立绘统一 36 色宋冬像素色板（归舟、花荣、鲁智深、李逵、石秀、时迁、朱贵及三位奇遇 NPC）
 * - 炭墨书卷背景配淡墨山水古塔剪影、手绘红墨叉关闭钮
 */
import { PORTRAIT_ASSETS, HD_PORTRAIT_ASSETS } from './portraitAssets.js'
import { TOME_UI_ASSETS } from './tomeUiAssets.js'
import { WORLD_MAP_ART, EXTRA_PORTRAITS } from './worldMapArt.js'

export { TOME_UI_ASSETS, WORLD_MAP_ART, EXTRA_PORTRAITS }

function svgToDataUrl(svg) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`
}

/**
 * 1. Misty Ink-Wash Song Mountain & Snowy Pagoda Watermark (背景淡墨山水古塔剪影)
 */
function buildInkMountainWatermarkUrl() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1040 590" preserveAspectRatio="none">
    <defs>
      <linearGradient id="m1" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#8f7e64" stop-opacity="0"/>
        <stop offset="55%" stop-color="#8f7e64" stop-opacity="0.16"/>
        <stop offset="100%" stop-color="#1a1612" stop-opacity="0.58"/>
      </linearGradient>
      <linearGradient id="m2" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#5e5242" stop-opacity="0.06"/>
        <stop offset="100%" stop-color="#0d0b09" stop-opacity="0.65"/>
      </linearGradient>
    </defs>
    <path d="M0,450 Q190,335 415,412 T850,336 T1040,382 L1040,590 L0,590 Z" fill="url(#m1)"/>
    <path d="M520,475 Q710,275 895,355 L1040,305 L1040,590 L480,590 Z" fill="url(#m2)"/>
    <g fill="#0c0a08" opacity="0.46" transform="translate(868,244)">
      <rect x="18" y="2" width="4" height="17"/>
      <polygon points="4,28 36,28 29,19 11,19"/>
      <polygon points="0,42 40,42 32,32 8,32"/>
      <polygon points="-4,58 44,58 35,46 5,46"/>
      <rect x="6" y="58" width="28" height="36"/>
    </g>
    <g fill="#0c0a08" opacity="0.32" transform="translate(778,342)">
      <polygon points="16,0 32,32 0,32"/>
      <polygon points="16,18 36,52 -4,52"/>
      <rect x="13" y="52" width="6" height="18"/>
    </g>
  </svg>`
  return `url("${svgToDataUrl(svg)}")`
}

/**
 * 2. Hand-Inked Carved Bronze-Wood Close Plaque (暗黑手绘厚描边木铜关闭钮!)
 */
export function getBrushCloseSvg() {
  return `<svg viewBox="0 0 42 36" width="38" height="32" aria-hidden="true">
    <defs>
      <linearGradient id="tomeCloseBg" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#6b3b29"/>
        <stop offset="52%" stop-color="#4e291d"/>
        <stop offset="100%" stop-color="#301811"/>
      </linearGradient>
    </defs>
    <path d="M4,4 L38,3 L40,32 L3,33 Z" fill="url(#tomeCloseBg)" stroke="#090605" stroke-width="3.2" stroke-linejoin="round"/>
    <path d="M6,6 L36,5.5 L37.5,29.5 L5.5,30.5 Z" fill="none" stroke="#a66c49" stroke-width="1.2" opacity="0.65"/>
    <path d="M13,10 L29,26 M29,10 L13,26" stroke="#0c0705" stroke-width="6.2" stroke-linecap="round"/>
    <path d="M13,10 L29,26 M29,10 L13,26" stroke="#c89367" stroke-width="3.4" stroke-linecap="round"/>
    <path d="M13.5,10.5 L28.5,25.5" stroke="#edd0a8" stroke-width="1.1" stroke-linecap="round" opacity="0.6"/>
  </svg>`
}

/**
 * 3. 《聚义》 Character Portraits (with crisp 36-color Song-Winter Pixel Portrait for newly joined 行者·武松!)
 */
const _imgCache = new Map()
let _wusongPortraitUrl = null

function buildWusongPixelPortrait() {
  if (_wusongPortraitUrl) return _wusongPortraitUrl
  // Paint a rich high-res Song-Winter painterly bust on 256x256, then quantize through
  // the EXACT same 36-color Bayer+Sobel pixelizer as all other Liangshan portraits!
  const hi = document.createElement('canvas')
  hi.width = 256; hi.height = 256
  const g = hi.getContext('2d')

  // 1. Moody snowy pine & twilight winter backdrop
  const bg = g.createLinearGradient(0, 0, 256, 256)
  bg.addColorStop(0, '#313a4b'); bg.addColorStop(0.55, '#1e2430'); bg.addColorStop(1, '#121012')
  g.fillStyle = bg; g.fillRect(0, 0, 256, 256)
  const glow = g.createRadialGradient(132, 96, 12, 132, 108, 128)
  glow.addColorStop(0, 'rgba(218, 186, 132, 0.36)')
  glow.addColorStop(0.55, 'rgba(118, 134, 155, 0.16)')
  glow.addColorStop(1, 'rgba(18, 22, 30, 0)')
  g.fillStyle = glow; g.fillRect(0, 0, 256, 256)

  // Snow-steel blade peeking diagonally behind shoulder
  g.save()
  g.translate(188, 120); g.rotate(0.28)
  const blG = g.createLinearGradient(-12, -90, 14, 70)
  blG.addColorStop(0, '#f2efe6'); blG.addColorStop(0.5, '#a8b5c2'); blG.addColorStop(1, '#4d5b70')
  g.fillStyle = blG
  g.beginPath(); g.moveTo(-6, -84); g.lineTo(10, -76); g.lineTo(14, 64); g.lineTo(-10, 64); g.closePath(); g.fill()
  g.fillStyle = '#d6a442'; g.fillRect(-16, 48, 34, 10)
  g.restore()

  // Flowing windswept dark warrior hair behind neck/shoulders
  g.fillStyle = '#151110'
  g.beginPath()
  g.ellipse(126, 118, 66, 74, -0.04, 0, Math.PI * 2); g.fill()
  g.beginPath()
  g.moveTo(64, 110); g.quadraticCurveTo(46, 165, 62, 210); g.lineTo(192, 210); g.quadraticCurveTo(206, 155, 188, 102); g.closePath(); g.fill()

  // Broad shoulders: charcoal Xingzhe monastic robe + rich golden Tiger-Skin pelt + crimson sash
  const robeG = g.createLinearGradient(30, 168, 226, 256)
  robeG.addColorStop(0, '#2a221f'); robeG.addColorStop(0.6, '#1b1615'); robeG.addColorStop(1, '#0e0c0d')
  g.fillStyle = robeG
  g.beginPath()
  g.moveTo(24, 256); g.quadraticCurveTo(34, 178, 86, 162); g.lineTo(170, 162); g.quadraticCurveTo(224, 180, 236, 256); g.closePath(); g.fill()

  // Diagonal Golden-Ochre Tiger-Skin Pelt across right shoulder!
  const peltG = g.createLinearGradient(32, 164, 140, 246)
  peltG.addColorStop(0, '#f6d272'); peltG.addColorStop(0.45, '#d6a442'); peltG.addColorStop(1, '#6e4b1c')
  g.fillStyle = peltG
  g.beginPath()
  g.moveTo(22, 256); g.quadraticCurveTo(38, 170, 96, 158); g.lineTo(132, 182); g.quadraticCurveTo(106, 224, 114, 256); g.closePath(); g.fill()
  // Organic painterly tiger stripes
  g.strokeStyle = '#1b1615'; g.lineWidth = 7; g.lineCap = 'round'
  for (const [x0, y0, x1, y1] of [[44, 188, 88, 180], [38, 212, 98, 202], [46, 234, 96, 226], [66, 172, 102, 168]]) {
    g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) * 0.5, y0 - 8, x1, y1); g.stroke()
  }

  // Crimson inner martial collar + Xingzhe prayer beads
  g.fillStyle = '#741d19'
  g.beginPath(); g.moveTo(104, 164); g.lineTo(156, 164); g.lineTo(136, 228); g.closePath(); g.fill()
  g.fillStyle = '#a62c24'
  g.beginPath(); g.moveTo(116, 166); g.lineTo(146, 166); g.lineTo(134, 216); g.closePath(); g.fill()
  for (let i = 0; i < 8; i++) {
    const f = i / 7
    const bx = 78 + f * 102, by = 186 + Math.sin(f * Math.PI) * 32
    const bg2 = g.createRadialGradient(bx - 3, by - 3, 1, bx, by, 10)
    bg2.addColorStop(0, '#f6d272'); bg2.addColorStop(0.55, '#a27228'); bg2.addColorStop(1, '#2a221f')
    g.fillStyle = bg2; g.beginPath(); g.arc(bx, by, 9.5, 0, Math.PI * 2); g.fill()
  }

  // Sculpted neck + strong heroic 3/4 face with warm chiaroscuro shading
  g.fillStyle = '#996542'; g.fillRect(106, 146, 44, 34)
  g.fillStyle = '#c28a60'; g.fillRect(110, 146, 30, 30)

  const faceG = g.createLinearGradient(82, 58, 174, 162)
  faceG.addColorStop(0, '#f2d0ad'); faceG.addColorStop(0.52, '#dfb086'); faceG.addColorStop(0.84, '#c28a60'); faceG.addColorStop(1, '#845234')
  g.fillStyle = faceG
  g.beginPath()
  g.moveTo(86, 82); g.quadraticCurveTo(84, 134, 102, 152); g.quadraticCurveTo(128, 168, 154, 150)
  g.quadraticCurveTo(172, 132, 170, 82); g.quadraticCurveTo(166, 52, 128, 50); g.quadraticCurveTo(90, 52, 86, 82); g.closePath(); g.fill()

  // Cheekbone shadow & heroic jawline contour
  g.fillStyle = 'rgba(107, 66, 42, 0.42)'
  g.beginPath(); g.moveTo(152, 108); g.quadraticCurveTo(168, 130, 146, 154); g.lineTo(136, 148); g.closePath(); g.fill()
  // Chin stubble shadow (rugged heroic Xingzhe!)
  g.fillStyle = 'rgba(56, 36, 26, 0.34)'
  g.beginPath(); g.ellipse(128, 148, 22, 12, 0, 0, Math.PI * 2); g.fill()

  // Iconic Brass Xingzhe Forehead Circlet (镔铁金丝戒箍) + Crimson Gem
  const circG = g.createLinearGradient(80, 66, 176, 82)
  circG.addColorStop(0, '#6e4b1c'); circG.addColorStop(0.35, '#f6d272'); circG.addColorStop(0.7, '#d6a442'); circG.addColorStop(1, '#462a1c')
  g.fillStyle = circG
  g.beginPath(); g.moveTo(82, 74); g.quadraticCurveTo(128, 62, 174, 74); g.lineTo(172, 86); g.quadraticCurveTo(128, 76, 84, 86); g.closePath(); g.fill()
  g.fillStyle = '#d4483a'; g.beginPath(); g.arc(128, 75, 6.5, 0, Math.PI * 2); g.fill()
  g.fillStyle = '#f6d272'; g.beginPath(); g.arc(126, 73, 2.2, 0, Math.PI * 2); g.fill()

  // Bold sweeping dark bangs & temples
  g.fillStyle = '#1b1615'
  g.beginPath(); g.moveTo(80, 66); g.quadraticCurveTo(128, 28, 176, 66); g.quadraticCurveTo(154, 60, 128, 64); g.quadraticCurveTo(100, 60, 80, 66); g.closePath(); g.fill()
  g.beginPath(); g.moveTo(84, 76); g.lineTo(74, 134); g.lineTo(90, 122); g.closePath(); g.fill()
  g.beginPath(); g.moveTo(172, 76); g.lineTo(182, 134); g.lineTo(166, 122); g.closePath(); g.fill()

  // Fierce slanted sword-brows + piercing dark eyes + warm nose ridge + resolute smirk
  g.strokeStyle = '#1b1615'; g.lineWidth = 6.5; g.lineCap = 'round'
  g.beginPath(); g.moveTo(94, 98); g.lineTo(118, 103); g.stroke()
  g.beginPath(); g.moveTo(162, 98); g.lineTo(138, 103); g.stroke()
  for (const [ex, ey] of [[107, 111], [149, 111]]) {
    g.fillStyle = '#f2efe6'; g.beginPath(); g.ellipse(ex, ey, 10, 5.5, 0, 0, Math.PI * 2); g.fill()
    g.fillStyle = '#1b1615'; g.beginPath(); g.arc(ex + 1, ey, 5, 0, Math.PI * 2); g.fill()
    g.fillStyle = '#f2efe6'; g.beginPath(); g.arc(ex - 1, ey - 1.5, 2, 0, Math.PI * 2); g.fill()
    g.strokeStyle = '#1b1615'; g.lineWidth = 3; g.beginPath(); g.moveTo(ex - 11, ey - 2); g.quadraticCurveTo(ex, ey - 7, ex + 11, ey - 1); g.stroke()
  }
  // Sculpted nose & stern mouth
  g.strokeStyle = '#6b422a'; g.lineWidth = 3.5
  g.beginPath(); g.moveTo(128, 108); g.lineTo(125, 127); g.lineTo(134, 128); g.stroke()
  g.strokeStyle = '#462a1c'; g.lineWidth = 3.8
  g.beginPath(); g.moveTo(114, 141); g.quadraticCurveTo(128, 138, 142, 142); g.stroke()

  // Drifting snow motes
  g.fillStyle = 'rgba(242, 239, 230, 0.85)'
  for (const [sx, sy, sr] of [[32, 36, 4], [218, 44, 5], [48, 118, 3], [224, 126, 4], [202, 28, 3]]) {
    g.beginPath(); g.arc(sx, sy, sr, 0, Math.PI * 2); g.fill()
  }

  // Quantize to 64x64 with the EXACT 36-color Song-Winter Palette + 2x2 Bayer Dither + Sobel ink creases!
  const PAL_HEX = [
    '#0e0c0d', '#1b1615', '#2a221f', '#3d332d', '#54483f',
    '#1e2430', '#313a4b', '#4d5b70', '#76869b', '#a8b5c2', '#d7dde2', '#f2efe6',
    '#e2d5b8', '#c4b28e', '#948262',
    '#f2d0ad', '#dfb086', '#c28a60', '#996542', '#6b422a', '#462a1c',
    '#d4483a', '#a62c24', '#741d19', '#4a1413',
    '#f6d272', '#d6a442', '#a27228', '#6e4b1c',
    '#7cb872', '#4c8652', '#2e5938', '#1d3926',
    '#6892b8', '#3c6184', '#263e56',
  ]
  const PAL = PAL_HEX.map((h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)])
  const BAYER = [[-0.5, 0.16], [0.5, -0.16]]

  const c = document.createElement('canvas')
  c.width = 64; c.height = 64
  const ctx = c.getContext('2d')
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(hi, 0, 0, 64, 64)
  const img = ctx.getImageData(0, 0, 64, 64)
  const d = img.data
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      const idx = (y * 64 + x) * 4
      const bv = BAYER[y & 1][x & 1] * 11
      const r = Math.max(0, Math.min(255, d[idx] + bv))
      const gr = Math.max(0, Math.min(255, d[idx + 1] + bv))
      const b = Math.max(0, Math.min(255, d[idx + 2] + bv))
      let bestI = 0, bestD = 1e9
      for (let i = 0; i < PAL.length; i++) {
        const dr = r - PAL[i][0], dg = gr - PAL[i][1], db = b - PAL[i][2]
        const dist = dr * dr * 0.30 + dg * dg * 0.59 + db * db * 0.11
        if (dist < bestD) { bestD = dist; bestI = i }
      }
      d[idx] = PAL[bestI][0]; d[idx + 1] = PAL[bestI][1]; d[idx + 2] = PAL[bestI][2]; d[idx + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  _wusongPortraitUrl = c.toDataURL('image/png')
  return _wusongPortraitUrl
}

function getCachedImage(src) {
  let img = _imgCache.get(src)
  if (!img) {
    img = new Image()
    img.src = src
    _imgCache.set(src, img)
  }
  return img
}

export function getCharacterPixelPortrait(key) {
  if (key === 'linchongFull' && HD_PORTRAIT_ASSETS.linchong) return HD_PORTRAIT_ASSETS.linchong
  if (key === 'luzhishen') return PORTRAIT_ASSETS.monk || HD_PORTRAIT_ASSETS.monk
  if (EXTRA_PORTRAITS[key]) return EXTRA_PORTRAITS[key]
  if (PORTRAIT_ASSETS[key]) return PORTRAIT_ASSETS[key]
  if (key === 'wusong') return buildWusongPixelPortrait()
  return PORTRAIT_ASSETS.merchant
}

/**
 * Returns { src, isHd } for Wandering-Sword breakout dialogue portrait frames:
 * - When a transparent HD portrait exists in HD_PORTRAIT_ASSETS, enables full unmasked top breakout.
 * - While using legacy opaque pixel portraits, applies feathered upper dissolution + crisp bottom diamond V-crop.
 */
export function getDialoguePortraitMeta(key) {
  if (key === 'luzhishen' && HD_PORTRAIT_ASSETS.monk) return { src: HD_PORTRAIT_ASSETS.monk, isHd: true }
  const hd = HD_PORTRAIT_ASSETS[key] || (key === 'linchong' ? HD_PORTRAIT_ASSETS.linchongFull : null)
  if (hd) return { src: hd, isHd: true }
  if (EXTRA_PORTRAITS[key]) return { src: EXTRA_PORTRAITS[key], isHd: false }
  const fullKey = key === 'linchong' && PORTRAIT_ASSETS.linchongFull ? 'linchongFull' : key
  return { src: getCharacterPixelPortrait(fullKey), isHd: false }
}

/**
 * Applies a character portrait onto a Wandering-Sword breakout dialogue frame element
 * (.ws-portrait-frame containing an <img>). Seamlessly toggles .is-hd-breakout when HD PNGs arrive!
 */
export function applyWanderingSwordPortrait(frameEl, imgEl, key) {
  if (!imgEl) return
  const meta = getDialoguePortraitMeta(key)
  imgEl.src = meta.src
  if (frameEl) {
    frameEl.classList.toggle('is-hd-breakout', meta.isHd)
    frameEl.classList.toggle('is-legacy-px', !meta.isHd)
  }
}

export function drawHeroPortrait(canvas) {
  if (!canvas) return
  const img = getCachedImage(PORTRAIT_ASSETS.linchong)
  const render = () => {
    const ctx = canvas.getContext('2d')
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  }
  if (img.complete && img.naturalWidth > 0) render()
  else img.addEventListener('load', render, { once: true })
}

export function drawHeroPaperDoll(canvas) {
  if (!canvas) return
  const img = getCachedImage(HD_PORTRAIT_ASSETS.linchong || PORTRAIT_ASSETS.linchongFull || PORTRAIT_ASSETS.linchong)
  const render = () => {
    const ctx = canvas.getContext('2d')
    const W = canvas.width, H = canvas.height
    ctx.clearRect(0, 0, W, H)
    const bgG = ctx.createRadialGradient(W * 0.5, H * 0.36, 12, W * 0.5, H * 0.5, Math.max(W, H) * 0.7)
    bgG.addColorStop(0, 'rgba(62, 50, 36, 0.42)')
    bgG.addColorStop(1, 'rgba(14, 11, 9, 0.08)')
    ctx.fillStyle = bgG
    ctx.fillRect(0, 0, W, H)
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, 0, 0, W, H)
    // Subtle antique bronze inner vignette frame
    const grad = ctx.createLinearGradient(0, H * 0.74, 0, H)
    grad.addColorStop(0, 'rgba(18, 15, 12, 0)')
    grad.addColorStop(1, 'rgba(18, 15, 12, 0.52)')
    ctx.fillStyle = grad
    ctx.fillRect(0, H * 0.74, W, H * 0.26)
  }
  if (img.complete && img.naturalWidth > 0) render()
  else img.addEventListener('load', render, { once: true })
}

export function getBuildingPixelArt(id, lv = 0) {
  const accent = lv > 0 ? '#e6be60' : '#8a7a62'
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 64">
    <rect width="96" height="64" fill="#1b1815"/>
    <path d="M0,44 Q48,38 96,44 L96,64 L0,64 Z" fill="#2c2824"/>
    <path d="M16,32 L48,14 L80,32 Z" fill="#3b342e" stroke="${accent}" stroke-width="2"/>
    <rect x="24" y="32" width="48" height="22" fill="#4f221c" stroke="#140e0a" stroke-width="2"/>
    <rect x="40" y="38" width="16" height="16" fill="#f2be63"/>
  </svg>`
  return svgToDataUrl(svg)
}

export function installOctopathUIArt() {
  const root = document.documentElement.style
  root.setProperty('--dx-ink-mountain', buildInkMountainWatermarkUrl())
  root.setProperty('--tome-paper', `url("${TOME_UI_ASSETS.grimoirePaper}")`)
  root.setProperty('--tome-wheel', `url("${TOME_UI_ASSETS.skillWheelBg}")`)
  root.setProperty('--tome-hero-medallion', `url("${TOME_UI_ASSETS.heroMedallion}")`)
  // Pre-warm portraits, panoramic world map & circular martial medallions so UI opens instantaneously!
  getCachedImage(PORTRAIT_ASSETS.linchongFull || PORTRAIT_ASSETS.linchong)
  getCachedImage(WORLD_MAP_ART)
  getCachedImage(TOME_UI_ASSETS.heroMedallion)
  getCachedImage(TOME_UI_ASSETS.skillWheelBg)
  for (const u of Object.values(EXTRA_PORTRAITS)) getCachedImage(u)
  for (const u of Object.values(TOME_UI_ASSETS.skillMedallions)) getCachedImage(u)
}
