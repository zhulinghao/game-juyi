import { build } from 'esbuild'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('.', import.meta.url)))
await mkdir('dist', { recursive: true })
await mkdir('dist/pages', { recursive: true })

const devRes = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  write: false,
  format: 'iife',
  target: 'es2020',
  minify: false,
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
})
const standalone = tpl.replace(
  '/*__GAME_SCRIPT__*/',
  () => `<script>\n${minRes.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')}\n</script>`,
)
await writeFile('dist/聚义.html', standalone)
// Cloudflare Pages clean single-file deploy directory (always serves latest minified standalone!)
await writeFile('dist/pages/index.html', standalone)
await writeFile(
  'dist/pages/_headers',
  '/\n  Cache-Control: public, max-age=0, must-revalidate\n/index.html\n  Cache-Control: public, max-age=0, must-revalidate\n',
)
console.log('Built dist/聚义.html & dist/pages/index.html:', Buffer.byteLength(standalone), 'bytes')
