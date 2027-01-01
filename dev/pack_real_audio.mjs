import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const require = createRequire(import.meta.url)
const { chromium } = require('F:/gamemake/windvale/node_modules/playwright-core')

const FFMPEG = 'C:\\Program Files\\BlueStacks_nxt\\ffmpeg.exe'
const CAND = 'C:/Users/Linhoo/.gemini/antigravity/brain/cbf406c4-7874-4f01-a15f-af31e526ce05/scratch/audio_candidates'
const TMP_WAV = 'C:/Users/Linhoo/.gemini/antigravity/brain/cbf406c4-7874-4f01-a15f-af31e526ce05/scratch/audio_tmp_wav'
const OUT_BGM = path.join(ROOT, 'assets', 'audio', 'bgm')
const OUT_SFX = path.join(ROOT, 'assets', 'audio', 'sfx')

fs.mkdirSync(TMP_WAV, { recursive: true })
fs.mkdirSync(OUT_BGM, { recursive: true })
fs.mkdirSync(OUT_SFX, { recursive: true })

// Serve candidate files over local HTTP for Chrome WebAudio decoding
const srv = http.createServer((req, res) => {
  const rel = decodeURIComponent((req.url || '/').replace(/^\/+/, ''))
  const fp = path.join(CAND, rel)
  if (fs.existsSync(fp) && fs.statSync(fp).isFile()) {
    res.writeHead(200)
    fs.createReadStream(fp).pipe(res)
  } else {
    res.writeHead(404)
    res.end('Not found')
  }
})
await new Promise((r) => srv.listen(0, '127.0.0.1', r))
const baseUrl = `http://127.0.0.1:${srv.address().port}`

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const page = await browser.newPage()
await page.goto(`${baseUrl}/`, { waitUntil: 'domcontentloaded' }).catch(() => {})

// Helper inside browser: decode, process, loop-crossfade, normalize, return base64 16-bit PCM WAV
async function renderJob(job) {
  const b64Wav = await page.evaluate(async ({ baseUrl, job }) => {
    const SR = job.sampleRate || 44100
    const ctx = new AudioContext({ sampleRate: SR })
    async function loadBuf(rel) {
      const resp = await fetch(`${baseUrl}/${encodeURI(rel)}`)
      if (!resp.ok) throw new Error(`HTTP ${resp.status} for ${rel}`)
      const arr = await resp.arrayBuffer()
      return await ctx.decodeAudioData(arr)
    }

    let outChs = []
    const numCh = job.mono ? 1 : 2

    if (job.type === 'loop') {
      const src = await loadBuf(job.src)
      const startS = Math.floor((job.start || 0) * src.sampleRate)
      const xfSec = job.crossfade || 2.5
      const xfS = Math.floor(xfSec * src.sampleRate)
      const durS = Math.min(Math.floor((job.duration || 60) * src.sampleRate), src.length - startS - xfS - 1)
      const len = Math.max(SR, durS)
      for (let c = 0; c < numCh; c++) {
        const sData = src.getChannelData(Math.min(c, src.numberOfChannels - 1))
        const out = new Float32Array(len)
        for (let i = 0; i < len; i++) {
          let v = sData[startS + i] || 0
          // Seamless equal-power crossfade tail back into loop start!
          if (i < xfS) {
            const t = i / xfS
            const fadeIn = Math.sin(t * Math.PI * 0.5)
            const fadeOut = Math.cos(t * Math.PI * 0.5)
            const tailSample = sData[startS + len + i] || 0
            v = v * fadeIn + tailSample * fadeOut
          }
          out[i] = v
        }
        outChs.push(out)
      }
    } else if (job.type === 'mix_loop') {
      // Layer A (e.g. Liu Shui live Guqin waterfall) + Layer B (CC0 War Drums loop!)
      const srcA = await loadBuf(job.srcA)
      const srcB = await loadBuf(job.srcB)
      const startA = Math.floor((job.startA || 0) * srcA.sampleRate)
      const xfS = Math.floor((job.crossfade || 2.2) * SR)
      const len = Math.floor((job.duration || 52) * SR)
      const gA = job.gainA ?? 0.9
      const gB = job.gainB ?? 0.58
      for (let c = 0; c < numCh; c++) {
        const dA = srcA.getChannelData(Math.min(c, srcA.numberOfChannels - 1))
        const dB = srcB.getChannelData(Math.min(c, srcB.numberOfChannels - 1))
        // Find usable rhythmic loop length of war drum loop (trim trailing dead tail cleanly)
        const bLoopLen = Math.min(dB.length, Math.floor((job.bLoopSec || 7.42) * srcB.sampleRate))
        const bXf = Math.floor(0.08 * srcB.sampleRate)
        const out = new Float32Array(len)
        for (let i = 0; i < len; i++) {
          let vA = dA[startA + i] || 0
          if (i < xfS) {
            const t = i / xfS
            vA = vA * Math.sin(t * Math.PI * 0.5) + (dA[startA + len + i] || 0) * Math.cos(t * Math.PI * 0.5)
          }
          const bi = i % bLoopLen
          let vB = dB[bi] || 0
          if (bi < bXf && i >= bLoopLen) {
            const bt = bi / bXf
            vB = vB * bt + (dB[bLoopLen + bi] || 0) * (1 - bt)
          }
          out[i] = vA * gA + vB * gB
        }
        outChs.push(out)
      }
    } else if (job.type === 'clip') {
      const src = await loadBuf(job.src)
      let startS = Math.floor((job.start || 0) * src.sampleRate)
      let endS = job.end ? Math.min(src.length, Math.floor(job.end * src.sampleRate)) : src.length
      const d0 = src.getChannelData(0)
      if (job.trimSilence) {
        while (startS < endS - 100 && Math.abs(d0[startS]) < 0.008) startS++
        startS = Math.max(0, startS - Math.floor(0.004 * src.sampleRate))
        while (endS > startS + 200 && Math.abs(d0[endS - 1]) < 0.004) endS--
        endS = Math.min(src.length, endS + Math.floor(0.025 * src.sampleRate))
      }
      const len = Math.max(400, endS - startS)
      const fadeInS = Math.min(Math.floor((job.fadeIn || 0.004) * src.sampleRate), Math.floor(len * 0.2))
      const fadeOutS = Math.min(Math.floor((job.fadeOut || 0.04) * src.sampleRate), Math.floor(len * 0.45))
      for (let c = 0; c < numCh; c++) {
        const sData = src.getChannelData(Math.min(c, src.numberOfChannels - 1))
        const out = new Float32Array(len)
        for (let i = 0; i < len; i++) {
          let v = sData[startS + i] || 0
          if (i < fadeInS) v *= i / fadeInS
          if (i > len - fadeOutS) v *= (len - i) / fadeOutS
          out[i] = v
        }
        outChs.push(out)
      }
    } else if (job.type === 'layer_stinger') {
      // Combine multiple real acoustic clips with exact timing offsets!
      const loaded = []
      for (const l of job.layers) loaded.push({ ...l, buf: await loadBuf(l.src) })
      const len = Math.floor((job.duration || 2.8) * SR)
      for (let c = 0; c < numCh; c++) outChs.push(new Float32Array(len))
      for (const l of loaded) {
        const offS = Math.floor((l.offset || 0) * SR)
        const sStart = Math.floor((l.start || 0) * l.buf.sampleRate)
        const sLen = l.dur ? Math.floor(l.dur * l.buf.sampleRate) : (l.buf.length - sStart)
        const fOut = Math.floor((l.fadeOut || 0.25) * SR)
        const fIn = Math.floor((l.fadeIn || 0.008) * SR)
        for (let c = 0; c < numCh; c++) {
          const srcD = l.buf.getChannelData(Math.min(c, l.buf.numberOfChannels - 1))
          const dstD = outChs[c]
          for (let i = 0; i < sLen && offS + i < len && sStart + i < srcD.length; i++) {
            let env = 1
            if (i < fIn) env *= i / fIn
            if (i > sLen - fOut) env *= (sLen - i) / fOut
            dstD[offS + i] += srcD[sStart + i] * (l.gain ?? 0.8) * env
          }
        }
      }
    }

    // Peak normalize with gentle headroom + soft tanh limiter against accidental spikes
    const targetPeak = job.targetPeak || 0.86
    let peak = 0
    for (const ch of outChs) {
      for (let i = 0; i < ch.length; i++) {
        const a = Math.abs(ch[i])
        if (a > peak) peak = a
      }
    }
    const scale = peak > 1e-4 ? targetPeak / peak : 1
    for (const ch of outChs) {
      for (let i = 0; i < ch.length; i++) {
        ch[i] = Math.tanh(ch[i] * scale * 1.05) / Math.tanh(1.05) * targetPeak
      }
    }

    // Encode standard 16-bit PCM WAV
    const nFrames = outChs[0].length
    const dataBytes = nFrames * numCh * 2
    const wav = new ArrayBuffer(44 + dataBytes)
    const dv = new DataView(wav)
    const writeStr = (off, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(off + i, s.charCodeAt(i)) }
    writeStr(0, 'RIFF')
    dv.setUint32(4, 36 + dataBytes, true)
    writeStr(8, 'WAVE')
    writeStr(12, 'fmt ')
    dv.setUint32(16, 16, true)
    dv.setUint16(20, 1, true) // PCM
    dv.setUint16(22, numCh, true)
    dv.setUint32(24, SR, true)
    dv.setUint32(28, SR * numCh * 2, true)
    dv.setUint16(32, numCh * 2, true)
    dv.setUint16(34, 16, true)
    writeStr(36, 'data')
    dv.setUint32(40, dataBytes, true)
    let p = 44
    for (let i = 0; i < nFrames; i++) {
      for (let c = 0; c < numCh; c++) {
        const s = Math.max(-1, Math.min(1, outChs[c][i]))
        dv.setInt16(p, s < 0 ? s * 0x8000 : s * 0x7fff, true)
        p += 2
      }
    }
    await ctx.close()
    // Base64 encode WAV cleanly in chunks
    const u8 = new Uint8Array(wav)
    let bin = ''
    const chunk = 0x8000
    for (let i = 0; i < u8.length; i += chunk) {
      bin += String.fromCharCode(...u8.subarray(i, i + chunk))
    }
    return btoa(bin)
  }, { baseUrl, job })

  const wavPath = path.join(TMP_WAV, `${job.name}.wav`)
  const outPath = path.join(job.dir, `${job.name}.m4a`)
  fs.writeFileSync(wavPath, Buffer.from(b64Wav, 'base64'))
  execFileSync(FFMPEG, [
    '-y', '-i', wavPath,
    '-c:a', 'aac',
    '-b:a', job.bitrate || '80k',
    '-movflags', '+faststart',
    outPath,
  ], { stdio: 'ignore' })
  const kb = (fs.statSync(outPath).size / 1024).toFixed(1)
  console.log(`Built ${path.relative(ROOT, outPath).padEnd(36)} ${kb} KB`)
  return fs.statSync(outPath).size
}

const JOBS = [
  // =========================================================================
  // 4 REAL LIVE CHINESE GUQIN + CC0 WAR-DRUM SEAMLESS BGM TRACKS
  // =========================================================================
  {
    name: 'bgm_title', dir: OUT_BGM, type: 'loop', bitrate: '80k',
    src: 'bgm/wiki_kongzi_duyi.ogg', start: 0.4, duration: 64, crossfade: 3.0, targetPeak: 0.78,
  },
  {
    name: 'bgm_camp', dir: OUT_BGM, type: 'loop', bitrate: '80k',
    src: 'bgm/wiki_jiu_kuang.ogg', start: 0.2, duration: 58, crossfade: 2.6, targetPeak: 0.80,
  },
  {
    name: 'bgm_explore', dir: OUT_BGM, type: 'loop', bitrate: '80k',
    src: 'bgm/wiki_zuiyu_changwan.ogg', start: 0.4, duration: 66, crossfade: 3.2, targetPeak: 0.72,
  },
  {
    name: 'bgm_combat', dir: OUT_BGM, type: 'mix_loop', bitrate: '96k',
    srcA: 'bgm/wiki_liu_shui.ogg', startA: 138.0, duration: 54, crossfade: 2.4,
    srcB: 'bgm/oga_cinematic_drums.mp3', bLoopSec: 7.42, gainA: 0.92, gainB: 0.62, targetPeak: 0.86,
  },

  // =========================================================================
  // REAL RECORDED CC0 FOLEY & ACOUSTIC SFX SUITE (ZERO 8-BIT OSCILLATORS!)
  // =========================================================================
  { name: 'amb_fire', dir: OUT_SFX, type: 'loop', mono: true, bitrate: '64k', src: 'sfx_extra/fire_crackle.ogg', start: 0.05, duration: 3.4, crossfade: 0.45, targetPeak: 0.78 },
  { name: 'step_snow_1', dir: OUT_SFX, type: 'clip', mono: true, bitrate: '64k', src: 'sfx_extra/SnowWalk.ogg', trimSilence: true, fadeOut: 0.04, targetPeak: 0.82 },
  { name: 'step_snow_2', dir: OUT_SFX, type: 'clip', mono: true, bitrate: '64k', src: 'sfx_extra/dry_snow_4steps.mp3', start: 0.0, end: 0.50, trimSilence: true, fadeOut: 0.04, targetPeak: 0.82 },
  { name: 'step_snow_3', dir: OUT_SFX, type: 'clip', mono: true, bitrate: '64k', src: 'sfx_extra/dry_snow_4steps.mp3', start: 1.08, end: 1.58, trimSilence: true, fadeOut: 0.04, targetPeak: 0.82 },
  { name: 'step_wood', dir: OUT_SFX, type: 'clip', mono: true, bitrate: '64k', src: 'sfx_extracted/footsteps_armor/footsteps/step_lth1.ogg', trimSilence: true, fadeOut: 0.03, targetPeak: 0.80 },
  { name: 'step_stone', dir: OUT_SFX, type: 'clip', mono: true, bitrate: '64k', src: 'sfx_extracted/footsteps_armor/footsteps/step_lth2.ogg', trimSilence: true, fadeOut: 0.03, targetPeak: 0.80 },

  { name: 'whoosh_1', dir: OUT_SFX, type: 'clip', mono: true, bitrate: '64k', src: 'sfx_extracted/swishes/swishes/swish-1.wav', trimSilence: true, fadeOut: 0.04, targetPeak: 0.86 },
  { name: 'whoosh_2', dir: OUT_SFX, type: 'clip', mono: true, bitrate: '64k', src: 'sfx_extracted/swishes/swishes/swish-4.wav', trimSilence: true, fadeOut: 0.04, targetPeak: 0.86 },
  { name: 'whoosh_3', dir: OUT_SFX, type: 'clip', mono: true, bitrate: '64k', src: 'sfx_extracted/swishes/swishes/swish-9.wav', trimSilence: true, fadeOut: 0.04, targetPeak: 0.86 },

  { name: 'sword_1', dir: OUT_SFX, type: 'clip', mono: true, bitrate: '64k', src: 'sfx_extracted/sword_attacks/sword - StarNinjas/sword.1.ogg', trimSilence: true, fadeOut: 0.04, targetPeak: 0.88 },
  { name: 'sword_2', dir: OUT_SFX, type: 'clip', mono: true, bitrate: '64k', src: 'sfx_extracted/sword_attacks/sword - StarNinjas/sword.4.ogg', trimSilence: true, fadeOut: 0.04, targetPeak: 0.88 },
  { name: 'sword_3', dir: OUT_SFX, type: 'clip', mono: true, bitrate: '64k', src: 'sfx_extracted/sword_attacks/sword - StarNinjas/sword.7.ogg', trimSilence: true, fadeOut: 0.04, targetPeak: 0.88 },

  { name: 'clash_1', dir: OUT_SFX, type: 'clip', mono: true, bitrate: '64k', src: 'sfx_extracted/sword_clashes/sword_clash.1.ogg', trimSilence: true, fadeOut: 0.05, targetPeak: 0.90 },
  { name: 'clash_2', dir: OUT_SFX, type: 'clip', mono: true, bitrate: '64k', src: 'sfx_extracted/sword_clashes/sword_clash.5.ogg', trimSilence: true, fadeOut: 0.05, targetPeak: 0.90 },
  {
    name: 'parry', dir: OUT_SFX, type: 'layer_stinger', bitrate: '80k', duration: 1.35, targetPeak: 0.92,
    layers: [
      { src: 'sfx_extracted/sword_clashes/sword_clash.1.ogg', offset: 0, gain: 0.95, fadeOut: 0.12 },
      { src: 'sfx_extracted/100_cc0_sfx/bell_02.ogg', offset: 0.01, gain: 0.42, dur: 1.2, fadeOut: 0.4 },
      { src: 'bgm/oga_cinematic_drums.mp3', offset: 0.0, start: 0.0, dur: 0.45, gain: 0.55, fadeOut: 0.18 },
    ],
  },

  { name: 'hit_1', dir: OUT_SFX, type: 'clip', mono: true, bitrate: '64k', src: 'sfx_extracted/100_cc0_sfx/hit_01.ogg', trimSilence: true, fadeOut: 0.04, targetPeak: 0.88 },
  { name: 'hit_2', dir: OUT_SFX, type: 'clip', mono: true, bitrate: '64k', src: 'sfx_extracted/100_cc0_sfx/hit_03.ogg', trimSilence: true, fadeOut: 0.04, targetPeak: 0.88 },
  { name: 'bow', dir: OUT_SFX, type: 'clip', mono: true, bitrate: '64k', src: 'sfx_extracted/battle_sfx/battle_sound_effects/Bow.wav', trimSilence: true, fadeOut: 0.04, targetPeak: 0.88 },

  { name: 'war_drum', dir: OUT_SFX, type: 'clip', bitrate: '80k', src: 'bgm/oga_cinematic_drums.mp3', start: 0.0, end: 0.72, fadeIn: 0.004, fadeOut: 0.22, targetPeak: 0.92 },
  { name: 'gong', dir: OUT_SFX, type: 'clip', bitrate: '80k', src: 'sfx_extracted/100_cc0_sfx/gong_01.ogg', trimSilence: true, fadeOut: 0.25, targetPeak: 0.90 },
  { name: 'bell', dir: OUT_SFX, type: 'clip', bitrate: '80k', src: 'sfx_extracted/100_cc0_sfx/bell_01.ogg', trimSilence: true, fadeOut: 0.25, targetPeak: 0.84 },
  { name: 'jar_break', dir: OUT_SFX, type: 'clip', mono: true, bitrate: '64k', src: 'sfx_extracted/100_cc0_sfx/dishes_01.ogg', trimSilence: true, fadeOut: 0.06, targetPeak: 0.88 },
  { name: 'explosion', dir: OUT_SFX, type: 'clip', bitrate: '80k', src: 'sfx_extracted/100_cc0_sfx/explosion.ogg', trimSilence: true, fadeOut: 0.12, targetPeak: 0.92 },
  { name: 'loot', dir: OUT_SFX, type: 'clip', mono: true, bitrate: '64k', src: 'sfx_extracted/100_cc0_sfx/metal_02.ogg', trimSilence: true, fadeOut: 0.05, targetPeak: 0.82 },
  { name: 'box_open', dir: OUT_SFX, type: 'clip', mono: true, bitrate: '64k', src: 'sfx_extracted/100_cc0_sfx/wooded_box_open.ogg', trimSilence: true, fadeOut: 0.04, targetPeak: 0.82 },
  { name: 'wood_click', dir: OUT_SFX, type: 'clip', mono: true, bitrate: '64k', src: 'sfx_extracted/100_cc0_sfx/wooden_01.ogg', trimSilence: true, fadeOut: 0.03, targetPeak: 0.78 },
  { name: 'lock_click', dir: OUT_SFX, type: 'clip', mono: true, bitrate: '64k', src: 'sfx_extracted/100_cc0_sfx/key_open_01.ogg', trimSilence: true, fadeOut: 0.04, targetPeak: 0.80 },
  { name: 'paper_1', dir: OUT_SFX, type: 'clip', mono: true, bitrate: '64k', src: 'sfx_extracted/100_cc0_sfx/paper_01.ogg', trimSilence: true, fadeOut: 0.05, targetPeak: 0.76 },
  { name: 'paper_2', dir: OUT_SFX, type: 'clip', mono: true, bitrate: '64k', src: 'sfx_extracted/100_cc0_sfx/paper_02.ogg', trimSilence: true, fadeOut: 0.05, targetPeak: 0.76 },
  { name: 'brush_tick', dir: OUT_SFX, type: 'clip', mono: true, bitrate: '64k', src: 'sfx_extracted/100_cc0_sfx/wooden_01.ogg', start: 0.0, end: 0.075, trimSilence: true, fadeOut: 0.03, targetPeak: 0.65 },
  { name: 'drink', dir: OUT_SFX, type: 'clip', mono: true, bitrate: '64k', src: 'sfx_extracted/100_cc0_sfx/splash_01.ogg', start: 0.0, end: 0.45, trimSilence: true, fadeOut: 0.08, targetPeak: 0.80 },

  // REAL LIVE GUQIN + WAR DRUM + BRONZE BELL MUSICAL CUES & STINGERS!
  {
    name: 'alert_susp', dir: OUT_SFX, type: 'layer_stinger', bitrate: '64k', duration: 0.95, targetPeak: 0.84,
    layers: [
      { src: 'sfx_extracted/100_cc0_sfx/wooden_01.ogg', offset: 0, gain: 0.52, fadeOut: 0.05 },
      { src: 'bgm/wiki_zuiyu_changwan.ogg', offset: 0.03, start: 1.5, dur: 0.85, gain: 0.85, fadeOut: 0.35 },
    ],
  },
  {
    name: 'alert_combat', dir: OUT_SFX, type: 'layer_stinger', bitrate: '80k', duration: 1.3, targetPeak: 0.90,
    layers: [
      { src: 'bgm/oga_cinematic_drums.mp3', offset: 0, start: 0, dur: 0.75, gain: 0.85, fadeOut: 0.25 },
      { src: 'bgm/wiki_liu_shui.ogg', offset: 0.04, start: 138.2, dur: 1.15, gain: 0.78, fadeOut: 0.35 },
    ],
  },
  {
    name: 'chime', dir: OUT_SFX, type: 'layer_stinger', bitrate: '80k', duration: 1.65, targetPeak: 0.84,
    layers: [
      { src: 'bgm/wiki_jiu_kuang.ogg', offset: 0.0, start: 0.3, dur: 1.55, gain: 0.88, fadeOut: 0.45 },
      { src: 'sfx_extracted/100_cc0_sfx/bell_02.ogg', offset: 0.05, gain: 0.32, dur: 1.3, fadeOut: 0.45 },
    ],
  },
  {
    name: 'stinger_victory', dir: OUT_SFX, type: 'layer_stinger', bitrate: '96k', duration: 3.1, targetPeak: 0.90,
    layers: [
      { src: 'bgm/oga_cinematic_drums.mp3', offset: 0.0, start: 0.0, dur: 0.85, gain: 0.72, fadeOut: 0.3 },
      { src: 'bgm/wiki_jiu_kuang.ogg', offset: 0.08, start: 0.2, dur: 2.9, gain: 0.92, fadeOut: 0.65 },
      { src: 'sfx_extracted/100_cc0_sfx/bell_01.ogg', offset: 0.14, gain: 0.36, dur: 2.5, fadeOut: 0.75 },
    ],
  },
  {
    name: 'stinger_defeat', dir: OUT_SFX, type: 'layer_stinger', bitrate: '96k', duration: 3.2, targetPeak: 0.88,
    layers: [
      { src: 'sfx_extracted/100_cc0_sfx/gong_01.ogg', offset: 0.0, gain: 0.58, dur: 2.9, fadeOut: 0.85 },
      { src: 'bgm/wiki_kongzi_duyi.ogg', offset: 0.12, start: 0.6, dur: 2.95, gain: 0.90, fadeOut: 0.75 },
    ],
  },
  {
    name: 'stinger_ceremony', dir: OUT_SFX, type: 'layer_stinger', bitrate: '80k', duration: 2.0, targetPeak: 0.86,
    layers: [
      { src: 'sfx_extracted/100_cc0_sfx/wooden_01.ogg', offset: 0.0, gain: 0.48, fadeOut: 0.05 },
      { src: 'bgm/wiki_jiu_kuang.ogg', offset: 0.04, start: 2.2, dur: 1.85, gain: 0.88, fadeOut: 0.50 },
      { src: 'sfx_extracted/100_cc0_sfx/bell_02.ogg', offset: 0.08, gain: 0.30, dur: 1.5, fadeOut: 0.5 },
    ],
  },
]

let totalBytes = 0
for (const job of JOBS) {
  totalBytes += await renderJob(job)
}

await browser.close()
srv.close()
console.log(`ALL DONE: ${JOBS.length} studio AAC .m4a audio assets, total ${(totalBytes / 1024).toFixed(1)} KB`)
