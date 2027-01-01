import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')
const require = createRequire(import.meta.url)
const { chromium } = require('F:/gamemake/windvale/node_modules/playwright-core')

const ART = 'C:/Users/Linhoo/.gemini/antigravity/brain/317f1661-cd88-42b7-bbba-d2b05021befe'
const SOURCES = [
  { key: 'linchong', file: `${ART}/linchong_1798686420287.jpg`, w: 200, h: 200, cropTopSquare: true, q: 0.84 },
  { key: 'linchongFull', file: `${ART}/linchong_1798686420287.jpg`, w: 260, h: 346, cropTopSquare: false, q: 0.84 },
  { key: 'huarong', file: `${ART}/huarong_v2_1798686449903.jpg`, w: 200, h: 200, cropTopSquare: false, q: 0.84 },
  { key: 'monk', file: `${ART}/monk_v2_1798686462350.jpg`, w: 200, h: 200, cropTopSquare: false, q: 0.84 },
  { key: 'likui', file: `${ART}/likui_1798686743977.jpg`, w: 200, h: 200, cropTopSquare: false, q: 0.84 },
  { key: 'shixiu', file: `${ART}/shixiu_1798686422654.jpg`, w: 200, h: 200, cropTopSquare: false, q: 0.84 },
  { key: 'shiqian', file: `${ART}/shiqian_1798686506751.jpg`, w: 200, h: 200, cropTopSquare: false, q: 0.84 },
  { key: 'scout', file: `${ART}/scout_1798686473206.jpg`, w: 200, h: 200, cropTopSquare: false, q: 0.84 },
  { key: 'taoist', file: `${ART}/taoist_1798686488700.jpg`, w: 200, h: 200, cropTopSquare: false, q: 0.84 },
  { key: 'innkeeper', file: `${ART}/innkeeper_v2_1798686528964.jpg`, w: 200, h: 200, cropTopSquare: false, q: 0.84 },
  { key: 'merchant', file: `${ART}/merchant_painterly_1798686523850.jpg`, w: 200, h: 200, cropTopSquare: false, q: 0.84 },
]

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const page = await browser.newPage()

const packed = {}
let totalBytes = 0

for (const item of SOURCES) {
  const b64 = fs.readFileSync(item.file).toString('base64')
  const srcUrl = `data:image/jpeg;base64,${b64}`
  const dataUrl = await page.evaluate(async ({ srcUrl, w, h, cropTopSquare, q }) => {
    const img = new Image()
    await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = srcUrl })
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const ctx = c.getContext('2d')
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    if (cropTopSquare) {
      // Crop upper-center square of vertical 3:4 portrait so face + fur hat + wine gourd frame crisply!
      const s = Math.min(img.width, img.height)
      const sy = Math.round((img.height - s) * 0.14)
      ctx.drawImage(img, 0, sy, s, s, 0, 0, w, h)
    } else {
      ctx.drawImage(img, 0, 0, img.width, img.height, 0, 0, w, h)
    }
    return c.toDataURL('image/webp', q)
  }, { srcUrl, w: item.w, h: item.h, cropTopSquare: item.cropTopSquare, q: item.q })

  packed[item.key] = dataUrl
  totalBytes += dataUrl.length
  console.log(`Packed ${item.key}: ${(dataUrl.length / 1024).toFixed(1)} KB`)
}

await browser.close()

const outFile = path.join(root, 'src', 'portraitAssets.js')
const lines = [
  '// Auto-generated 《绘卷水浒》 painterly WebP character portraits (offline standalone bundle)',
  'export const PORTRAIT_ASSETS = {',
  ...Object.entries(packed).map(([k, v]) => `  ${k}: ${JSON.stringify(v)},`),
  '}',
  '',
]
fs.writeFileSync(outFile, lines.join('\n'), 'utf8')
console.log(`Wrote ${outFile} (${(totalBytes / 1024).toFixed(1)} KB total across ${SOURCES.length} assets)`)
