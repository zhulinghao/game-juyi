import { createRequire } from 'module'
import fs from 'fs'
import path from 'path'

const require = createRequire(import.meta.url)
const { chromium } = require('F:/gamemake/windvale/node_modules/playwright-core')

const SRC_PATH = path.resolve('f:/gamemake/shuihu-extraction/src/portraitAssets.js')
const BAK_PATH = path.resolve('f:/gamemake/shuihu-extraction/dev/portraitAssets_painterly_backup.js')
const SHEET_PATH = path.resolve('f:/gamemake/shuihu-extraction/dev/shots/portrait_pixel_sheet.png')

// Preserve original painterly portraits in dev/ backup before overwriting src/portraitAssets.js
if (!fs.existsSync(BAK_PATH)) {
  fs.copyFileSync(SRC_PATH, BAK_PATH)
}

const bakText = fs.readFileSync(BAK_PATH, 'utf8')
const entries = [...bakText.matchAll(/^\s*(\w+):\s*"(data:image\/[^"]+)"/gm)].map((m) => [m[1], m[2]])
console.log('Loaded source portraits:', entries.map((e) => e[0]))

async function run() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  const page = await browser.newPage({ viewport: { width: 1200, height: 680 } })

  const result = await page.evaluate(async (rawEntries) => {
    // Cohesive 36-color Song Winter Wuxia Pixel Palette (matches 3D pixel world materials!)
    const PALETTE_HEX = [
      // Ink & charcoal shadows
      '#0e0c0d', '#1b1615', '#2a221f', '#3d332d', '#54483f',
      // Cool winter slate & mist
      '#1e2430', '#313a4b', '#4d5b70', '#76869b', '#a8b5c2', '#d7dde2', '#f2efe6',
      // Warm Xuan-paper & snow highlights
      '#e2d5b8', '#c4b28e', '#948262',
      // Skin ramp (warm heroic pixel tones)
      '#f2d0ad', '#dfb086', '#c28a60', '#996542', '#6b422a', '#462a1c',
      // Song cinnabar crimson & wine
      '#d4483a', '#a62c24', '#741d19', '#4a1413',
      // Antique brass & imperial gold
      '#f6d272', '#d6a442', '#a27228', '#6e4b1c',
      // Pine / lotus jade green
      '#7cb872', '#4c8652', '#2e5938', '#1d3926',
      // Indigo / steel blue cloth
      '#6892b8', '#3c6184', '#263e56',
    ]
    const PAL = PALETTE_HEX.map((h) => [
      parseInt(h.slice(1, 3), 16),
      parseInt(h.slice(3, 5), 16),
      parseInt(h.slice(5, 7), 16),
    ])

    // 2x2 Ordered Bayer Dither Matrix (subtle classic pixel-art shading!)
    const BAYER2 = [
      [-0.5, 0.16],
      [0.5, -0.16],
    ]

    function nearestColor(r, g, b) {
      let bestI = 0, bestD = 1e9
      for (let i = 0; i < PAL.length; i++) {
        const pr = PAL[i][0], pg = PAL[i][1], pb = PAL[i][2]
        // Perceptual RGB weights so skin & eyes quantize super cleanly!
        const dr = r - pr, dg = g - pg, db = b - pb
        const d = dr * dr * 0.30 + dg * dg * 0.59 + db * db * 0.11
        if (d < bestD) { bestD = d; bestI = i }
      }
      return PAL[bestI]
    }

    function loadImg(src) {
      return new Promise((res, rej) => {
        const im = new Image()
        im.onload = () => res(im)
        im.onerror = rej
        im.src = src
      })
    }

    const baked = {}

    for (const [key, dataUrl] of rawEntries) {
      const im = await loadImg(dataUrl)
      const isFull = key === 'linchongFull'
      const pw = isFull ? 76 : 64
      const ph = isFull ? 102 : 64

      // Step 1: Draw downsampled with slight contrast & saturation boost (pixel art needs punchier colors!)
      const c = document.createElement('canvas')
      c.width = pw; c.height = ph
      const ctx = c.getContext('2d', { willReadFrequently: true })
      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = 'high'
      const isDark = ['likui', 'shiqian', 'innkeeper', 'huarong'].includes(key)
      ctx.filter = isDark
        ? 'contrast(1.18) saturate(1.22) brightness(1.20)'
        : 'contrast(1.14) saturate(1.20) brightness(1.06)'

      // Slight tight bust crop so faces are bold and readable at 64x64 pixel-art scale!
      if (isFull) {
        ctx.drawImage(im, 0, 0, pw, ph)
      } else {
        const sw = im.naturalWidth, sh = im.naturalHeight
        const pad = sw * 0.04
        ctx.drawImage(im, pad, pad * 0.5, sw - pad * 2, sh - pad * 2, 0, 0, pw, ph)
      }

      const imgData = ctx.getImageData(0, 0, pw, ph)
      const d = imgData.data

      // Precompute grayscale luminance for crisp 1px pixel-art ink outlines (matches 3D Sobel!)
      const lum = new Float32Array(pw * ph)
      for (let i = 0; i < pw * ph; i++) {
        lum[i] = (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) / 255
      }

      // Step 2: Palette quantization + gentle 2x2 Bayer dithering + crisp pixel ink outlines!
      for (let y = 0; y < ph; y++) {
        for (let x = 0; x < pw; x++) {
          const i = y * pw + x
          const idx = i * 4
          let r = d[idx], g = d[idx + 1], b = d[idx + 2]

          // Sobel luminance edge check for subtle 1px charcoal ink lines
          let edge = 0
          if (x > 0 && x < pw - 1 && y > 0 && y < ph - 1) {
            const gx = -lum[(y - 1) * pw + (x - 1)] + lum[(y - 1) * pw + (x + 1)]
              - 2 * lum[y * pw + (x - 1)] + 2 * lum[y * pw + (x + 1)]
              - lum[(y + 1) * pw + (x - 1)] + lum[(y + 1) * pw + (x + 1)]
            const gy = -lum[(y - 1) * pw + (x - 1)] - 2 * lum[(y - 1) * pw + x] - lum[(y - 1) * pw + (x + 1)]
              + lum[(y + 1) * pw + (x - 1)] + 2 * lum[(y + 1) * pw + x] + lum[(y + 1) * pw + (x + 1)]
            edge = Math.hypot(gx, gy)
          }

          if (edge > 0.88 && lum[i] < 0.45) {
            // Crisp dark ink crease/silhouette pixel without muddying faces!
            r *= 0.56; g *= 0.54; b *= 0.56
          } else {
            const bv = BAYER2[y & 1][x & 1] * 11
            r = Math.max(0, Math.min(255, r + bv))
            g = Math.max(0, Math.min(255, g + bv))
            b = Math.max(0, Math.min(255, b + bv))
          }

          const [qr, qg, qb] = nearestColor(r, g, b)
          d[idx] = qr; d[idx + 1] = qg; d[idx + 2] = qb; d[idx + 3] = 255
        }
      }
      ctx.putImageData(imgData, 0, 0)

      // Export crisp lossless PNG data URL (64x64 quantized PNG is tiny ~3-5 KB with ZERO blur/WebP artifacts!)
      baked[key] = c.toDataURL('image/png')
    }

    // Build visual contact sheet so we can inspect EVERY pixel portrait at 3x nearest-neighbor scale!
    document.body.style.margin = '0'
    document.body.style.background = '#181410'
    document.body.style.padding = '20px'
    document.body.style.fontFamily = '"Microsoft YaHei", sans-serif'
    document.body.style.color = '#f0e2c4'
    const grid = document.createElement('div')
    grid.style.display = 'flex'
    grid.style.flexWrap = 'wrap'
    grid.style.gap = '18px'
    for (const [k, url] of Object.entries(baked)) {
      const card = document.createElement('div')
      card.style.display = 'flex'
      card.style.flexDirection = 'column'
      card.style.alignItems = 'center'
      card.style.gap = '6px'
      const img = document.createElement('img')
      img.src = url
      img.style.imageRendering = 'pixelated'
      img.style.width = k === 'linchongFull' ? '152px' : '160px'
      img.style.height = k === 'linchongFull' ? '204px' : '160px'
      img.style.border = '2px solid #b59456'
      const lbl = document.createElement('div')
      lbl.textContent = k
      lbl.style.fontSize = '13px'
      card.append(img, lbl)
      grid.append(card)
    }
    document.body.append(grid)
    return baked
  }, entries)

  await page.waitForTimeout(200)
  await page.screenshot({ path: SHEET_PATH })

  const outLines = [
    '// Auto-generated cohesive 64x64 / 76x102 Song-Ink Pixel-Art Portraits (crisp nearest-neighbor PNG)',
    'export const PORTRAIT_ASSETS = {',
  ]
  for (const [k, url] of Object.entries(result)) {
    outLines.push(`  ${k}: "${url}",`)
  }
  outLines.push('}', '')
  fs.writeFileSync(SRC_PATH, outLines.join('\n'), 'utf8')
  const totalBytes = fs.statSync(SRC_PATH).size
  console.log(`Wrote crisp pixel portraits to src/portraitAssets.js (${totalBytes} bytes, ${Object.keys(result).length} portraits)`)
  await browser.close()
}

run().catch((e) => { console.error(e); process.exit(1) })
