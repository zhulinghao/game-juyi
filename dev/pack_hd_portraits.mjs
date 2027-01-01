import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')
const require = createRequire(import.meta.url)
const { chromium } = require('F:/gamemake/windvale/node_modules/playwright-core')

const ART = 'C:/Users/Linhoo/.gemini/antigravity/brain/cbf406c4-7874-4f01-a15f-af31e526ce05'
const BACKUP_DIR = path.join(root, 'dev', 'portraits_hd')
fs.mkdirSync(BACKUP_DIR, { recursive: true })

const SOURCES = [
  { key: 'linchong', file: `${ART}/gui_zhou_portrait_v2_1798806290597.jpg`, avatarZoom: 2.35, faceX: 0.51, faceY: 0.12 },
  { key: 'shixiu', file: `${ART}/shi_xiu_portrait_1798806258795.jpg`, avatarZoom: 2.15, faceX: 0.55, faceY: 0.14 },
  { key: 'shiqian', file: `${ART}/shi_qian_portrait_v2_1798806283042.jpg`, avatarZoom: 2.25, faceX: 0.48, faceY: 0.12 },
  { key: 'huarong', file: `${ART}/hua_rong_portrait_final_1798806332887.jpg`, avatarZoom: 2.45, faceX: 0.48, faceY: 0.18 },
  { key: 'wusong', file: `${ART}/wu_song_portrait_v2_1798806282412.jpg`, avatarZoom: 2.25, faceX: 0.50, faceY: 0.08 },
  { key: 'likui', file: `${ART}/li_kui_portrait_v2_1798806286952.jpg`, avatarZoom: 2.05, faceX: 0.50, faceY: 0.10 },
  { key: 'scout', file: `${ART}/zhu_gui_portrait_refined_1798806301924.jpg`, avatarZoom: 2.25, faceX: 0.52, faceY: 0.10 },
  { key: 'monk', file: `${ART}/monk_1798775275562.jpg`, avatarZoom: 1.65, faceX: 0.52, faceY: 0.10 },
  { key: 'taoist', file: `${ART}/old_daoist_sage_portrait_1798806253852.jpg`, avatarZoom: 2.15, faceX: 0.49, faceY: 0.11 },
  { key: 'innkeeper', file: `${ART}/innkeeper_1798775277347.jpg`, avatarZoom: 1.65, faceX: 0.52, faceY: 0.10 },
  { key: 'merchant', file: `${ART}/merchant_1798775277514.jpg`, avatarZoom: 1.65, faceX: 0.51, faceY: 0.10 },
]

// Archive originals into dev/portraits_hd/
for (const item of SOURCES) {
  fs.copyFileSync(item.file, path.join(BACKUP_DIR, `${item.key}.jpg`))
}

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const page = await browser.newPage()

const hdPacked = {}
const sqPacked = {}
let totalBytes = 0

for (const item of SOURCES) {
  const b64 = fs.readFileSync(item.file).toString('base64')
  const srcUrl = `data:image/jpeg;base64,${b64}`

  const res = await page.evaluate(async ({ srcUrl, avatarZoom, faceX, faceY }) => {
    const img = new Image()
    await new Promise((resolve, reject) => { img.onload = resolve; img.onerror = reject; img.src = srcUrl })

    // 1. Chroma-key full resolution image into crisp transparent cutout canvas
    const W = img.width, H = img.height
    const c = document.createElement('canvas')
    c.width = W; c.height = H
    const ctx = c.getContext('2d', { willReadFrequently: true })
    ctx.drawImage(img, 0, 0)
    const idata = ctx.getImageData(0, 0, W, H)
    const d = idata.data
    const N = W * H

    // Identify chroma-key green background pixels (#00D040) including enclosed negative spaces (bowstring/arms),
    // while strictly sparing muted natural greens like Hua Rong's small jade archer ring.
    const isBg = new Uint8Array(N)
    const distMap = new Uint8Array(N)
    distMap.fill(255)
    const queue = new Int32Array(N)
    let qHead = 0, qTail = 0

    for (let i = 0; i < N; i++) {
      const o = i * 4
      const r = d[o], g = d[o + 1], b = d[o + 2]
      const maxRB = r > b ? r : b
      const excess = g - maxRB
      if (g > 135 && excess > 64 && r < 118 && b < 138) {
        isBg[i] = 1
        distMap[i] = 0
        queue[qTail++] = i
      }
    }

    // BFS 3-pixel distance field from background for surgical edge anti-aliasing & green despill
    const dirs = [-1, 1, -W, W]
    while (qHead < qTail) {
      const cur = queue[qHead++]
      const cd = distMap[cur]
      if (cd >= 3) continue
      const cx = cur % W, cy = (cur - cx) / W
      for (let k = 0; k < 4; k++) {
        const nx = cx + (k === 0 ? -1 : k === 1 ? 1 : 0)
        const ny = cy + (k === 2 ? -1 : k === 3 ? 1 : 0)
        if (nx < 0 || nx >= W || ny < 0 || ny >= H) continue
        const ni = cur + dirs[k]
        if (distMap[ni] > cd + 1) {
          distMap[ni] = cd + 1
          queue[qTail++] = ni
        }
      }
    }

    // Alpha matte + green-spill suppression strictly on bg & 3px silhouette fringe
    for (let i = 0; i < N; i++) {
      const o = i * 4
      const r = d[o], g = d[o + 1], b = d[o + 2]
      const maxRB = r > b ? r : b
      const excess = g - maxRB

      if (isBg[i]) {
        d[o + 3] = 0
        d[o] = 0; d[o + 1] = 0; d[o + 2] = 0
      } else if (distMap[i] <= 3) {
        // Soft anti-aliased alpha ramp on JPEG chroma edge + strong green despill
        if (excess > 24 && g > 95) {
          const t = Math.max(0, Math.min(1, (64 - excess) / 40))
          d[o + 3] = Math.round(t * 255)
          d[o + 1] = Math.min(g, maxRB + 2)
          // Slightly darken half-alpha ink fringe so edges look crisp ink-lined, never pale!
          d[o] = Math.round(r * (0.72 + 0.28 * t))
          d[o + 1] = Math.round(d[o + 1] * (0.72 + 0.28 * t))
          d[o + 2] = Math.round(b * (0.72 + 0.28 * t))
        } else if (excess > 6) {
          d[o + 1] = Math.min(g, maxRB + 4)
        }
      }
    }
    ctx.putImageData(idata, 0, 0)

    // Find tight non-transparent bounding box to ensure balanced framing
    let minX = W, minY = H, maxX = 0, maxY = 0
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (d[(y * W + x) * 4 + 3] > 28) {
          if (x < minX) minX = x
          if (x > maxX) maxX = x
          if (y < minY) minY = y
          if (y > maxY) maxY = y
        }
      }
    }

    // 2. Output crisp 300×400 transparent HD portrait (WebP with alpha)
    const hdW = 300, hdH = 400
    const hdC = document.createElement('canvas')
    hdC.width = hdW; hdC.height = hdH
    const hdCtx = hdC.getContext('2d')
    hdCtx.imageSmoothingEnabled = true
    hdCtx.imageSmoothingQuality = 'high'
    hdCtx.drawImage(c, 0, 0, W, H, 0, 0, hdW, hdH)
    const hdUrl = hdC.toDataURL('image/webp', 0.86)

    // 3. Output crisp 128×128 square bust avatar on warm Song-ink twilight backdrop (zero green!)
    const sqS = 128
    const sqC = document.createElement('canvas')
    sqC.width = sqS; sqC.height = sqS
    const sqCtx = sqC.getContext('2d')
    const bgG = sqCtx.createRadialGradient(sqS * 0.5, sqS * 0.38, 6, sqS * 0.5, sqS * 0.5, sqS * 0.72)
    bgG.addColorStop(0, '#362e26')
    bgG.addColorStop(0.65, '#1e1915')
    bgG.addColorStop(1, '#110e0c')
    sqCtx.fillStyle = bgG
    sqCtx.fillRect(0, 0, sqS, sqS)

    // Focus crop tightly on upper face/head/shoulders (respects tall plumes/hats!)
    const cx = faceX != null ? W * faceX : (minX + maxX) * 0.5
    const cropS = Math.min(W, W / avatarZoom * 1.05)
    const sx = Math.max(0, Math.min(W - cropS, cx - cropS * 0.5))
    const sy = Math.max(0, Math.min(H - cropS, faceY != null ? H * faceY : minY))
    sqCtx.imageSmoothingEnabled = true
    sqCtx.imageSmoothingQuality = 'high'
    sqCtx.drawImage(c, sx, sy, cropS, cropS, 0, 0, sqS, sqS)

    // Subtle warm bottom vignette inside avatar card
    const vig = sqCtx.createLinearGradient(0, sqS * 0.72, 0, sqS)
    vig.addColorStop(0, 'rgba(14, 11, 9, 0)')
    vig.addColorStop(1, 'rgba(14, 11, 9, 0.55)')
    sqCtx.fillStyle = vig
    sqCtx.fillRect(0, sqS * 0.72, sqS, sqS * 0.28)
    const sqUrl = sqC.toDataURL('image/webp', 0.86)

    return { hdUrl, sqUrl, bbox: { minX, minY, maxX, maxY, W, H } }
  }, { srcUrl, avatarZoom: item.avatarZoom, faceX: item.faceX, faceY: item.faceY })

  hdPacked[item.key] = res.hdUrl
  sqPacked[item.key] = res.sqUrl
  if (item.key === 'linchong') {
    hdPacked.linchongFull = res.hdUrl
    sqPacked.linchongFull = res.hdUrl
  }
  totalBytes += res.hdUrl.length + res.sqUrl.length
  console.log(`Packed ${item.key.padEnd(10)} HD=${(res.hdUrl.length / 1024).toFixed(1)}KB  SQ=${(res.sqUrl.length / 1024).toFixed(1)}KB`)
}

await browser.close()

const outFile = path.join(root, 'src', 'portraitAssets.js')
const lines = [
  '// Auto-generated 《逸剑风云决》-style transparent HD gongbi ink-wash portraits + square avatars (WebP)',
  'export const HD_PORTRAIT_ASSETS = {',
  ...Object.entries(hdPacked).map(([k, v]) => `  ${k}: ${JSON.stringify(v)},`),
  '}',
  '',
  'export const PORTRAIT_ASSETS = {',
  ...Object.entries(sqPacked).map(([k, v]) => `  ${k}: ${JSON.stringify(v)},`),
  '}',
  '',
]
fs.writeFileSync(outFile, lines.join('\n'), 'utf8')
console.log(`Wrote ${outFile} (${(totalBytes / 1024).toFixed(1)} KB total across ${SOURCES.length} HD transparent portraits + square avatars)`)
