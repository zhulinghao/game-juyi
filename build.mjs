import { build } from 'esbuild'
import { readFile, writeFile, mkdir, cp } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('.', import.meta.url)))
await mkdir('dist', { recursive: true })
await mkdir('dist/pages', { recursive: true })
await mkdir('dist/pages/wow', { recursive: true })

// =========================================================================
// 1. Classic HD-2D Song Edition (dist/聚义.html & dist/pages/index.html)
// =========================================================================
const devRes = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  write: false,
  format: 'iife',
  target: 'es2020',
  minify: false,
  define: { __JUYI_BUILD_STYLE__: '"classic"', __JUYI_WOW_ART__: 'false' },
})

const tpl = await readFile('src/page.html', 'utf8')
await writeFile('dist/bundle.js', devRes.outputFiles[0].text)
await writeFile(
  'dist/index.html',
  tpl.replace('/*__GAME_SCRIPT__*/', '<script src="./bundle.js"></script>'),
)

const minRes = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  write: false,
  format: 'iife',
  target: 'es2020',
  minify: true,
  define: { __JUYI_BUILD_STYLE__: '"classic"', __JUYI_WOW_ART__: 'false' },
})
const standalone = tpl.replace(
  '/*__GAME_SCRIPT__*/',
  () => `<script>\n${minRes.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')}\n</script>`,
)
await writeFile('dist/聚义.html', standalone)
await writeFile('dist/pages/index.html', standalone)

// =========================================================================
// 2. World of Warcraft Stylized High-Res 3D Edition (100% Same Gameplay & Characters!)
//    Built from the EXACT same src/main.js + src/page.html with WoW 3D Engine & Blizzard UI Skin
// =========================================================================
const wowMin = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  write: false,
  format: 'iife',
  target: 'es2020',
  minify: true,
  define: { __JUYI_BUILD_STYLE__: '"wow"', __JUYI_WOW_ART__: 'true' },
})
const wowCss = await readFile('src/wowTheme.css', 'utf8')
const wowStandalone = tpl
  .replace('<title>聚义</title>', '<title>聚义 · 魔兽画风 3D 版</title>')
  .replace('</style>', `\n${wowCss}\n  </style>`)
  .replace(
    '/*__GAME_SCRIPT__*/',
    () => `<script>window.__JUYI_ART_STYLE__='wow';</script>\n<script>\n${wowMin.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')}\n</script>`,
  )
await writeFile('dist/聚义_魔兽画风版.html', wowStandalone)
await writeFile('dist/pages/wow/index.html', wowStandalone)
console.log('Built WoW Art-Style Edition dist/pages/wow/index.html:', Buffer.byteLength(wowStandalone), 'bytes')

if (existsSync('assets/audio')) {
  await cp('assets/audio', 'dist/audio', { recursive: true, force: true })
  await cp('assets/audio', 'dist/pages/audio', { recursive: true, force: true })
}
await writeFile(
  'dist/pages/_headers',
  '/\n  Cache-Control: public, max-age=0, must-revalidate\n/index.html\n  Cache-Control: public, max-age=0, must-revalidate\n/wow/index.html\n  Cache-Control: public, max-age=0, must-revalidate\n/audio/*\n  Cache-Control: public, max-age=604800, immutable\n',
)
console.log('Built Classic dist/聚义.html & dist/pages/index.html (+ real audio assets):', Buffer.byteLength(standalone), 'bytes')
