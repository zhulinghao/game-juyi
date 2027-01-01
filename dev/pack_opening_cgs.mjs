import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')
const require = createRequire(import.meta.url)
const { chromium } = require('F:/gamemake/windvale/node_modules/playwright-core')

const ART = 'C:/Users/Linhoo/.gemini/antigravity/brain/cbf406c4-7874-4f01-a15f-af31e526ce05'
const BACKUP_DIR = path.join(root, 'dev', 'opening_cg')
fs.mkdirSync(BACKUP_DIR, { recursive: true })

const SOURCES = [
  { key: 'dusk', file: `${ART}/northern_song_winter_dusk_1798793898196.jpg`, quality: 0.84 },
  { key: 'hero', file: `${ART}/opening_cg_liangshan_wanderer_1798805952577.jpg`, quality: 0.84 },
  { key: 'oath', file: `${ART}/liangshan_snowy_night_bonfire_v2_1798793830514.jpg`, quality: 0.84 },
]

for (const item of SOURCES) {
  fs.copyFileSync(item.file, path.join(BACKUP_DIR, `${item.key}.jpg`))
}

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const page = await browser.newPage()

const packed = {}
let totalBytes = 0

for (const item of SOURCES) {
  const b64 = fs.readFileSync(item.file).toString('base64')
  const srcUrl = `data:image/jpeg;base64,${b64}`

  const dataUrl = await page.evaluate(async ({ srcUrl, quality }) => {
    const img = new Image()
    await new Promise((resolve, reject) => {
      img.onload = resolve
      img.onerror = reject
      img.src = srcUrl
    })
    const W = 1280
    const H = 720
    const c = document.createElement('canvas')
    c.width = W
    c.height = H
    const ctx = c.getContext('2d')
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    // Center-crop cover fit to exact 16:9 widescreen
    const srcRatio = img.width / img.height
    const dstRatio = W / H
    let sx = 0, sy = 0, sw = img.width, sh = img.height
    if (srcRatio > dstRatio) {
      sw = img.height * dstRatio
      sx = (img.width - sw) * 0.5
    } else {
      sh = img.width / dstRatio
      sy = (img.height - sh) * 0.5
    }
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, W, H)
    return c.toDataURL('image/webp', quality)
  }, { srcUrl, quality: item.quality })

  packed[item.key] = dataUrl
  totalBytes += dataUrl.length
  console.log(`Packed opening CG '${item.key.padEnd(5)}' -> ${(dataUrl.length / 1024).toFixed(1)} KB (1280x720 WebP)`)
}

await browser.close()

const outFile = path.join(root, 'src', 'openingCgAssets.js')
const lines = [
  '// Auto-generated 16:9 Song dark gongbi ink-wash opening CG illustrations (1280x720 WebP)',
  'export const OPENING_CG_ASSETS = {',
  ...Object.entries(packed).map(([k, v]) => `  ${k}: ${JSON.stringify(v)},`),
  '}',
  '',
]
fs.writeFileSync(outFile, lines.join('\n'), 'utf8')
console.log(`Wrote ${outFile} (${(totalBytes / 1024).toFixed(1)} KB total across ${SOURCES.length} widescreen CGs)`)
