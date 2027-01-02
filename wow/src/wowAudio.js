/**
 * 《聚义 · 魔兽质感版》实录级音频引擎
 * 复用 ../audio/ 真实民乐管弦 BGM 与 CC0 拟音，搭配魔兽风任务/升级/目标切换提示音
 */

const CLIPS = {
  bgm_camp: 'bgm/bgm_camp.m4a',
  bgm_explore: 'bgm/bgm_explore.m4a',
  bgm_combat: 'bgm/bgm_combat.m4a',
  blade: 'sfx/sword_1.m4a',
  slash: 'sfx/clash_1.m4a',
  impact: 'sfx/hit_1.m4a',
  whoosh: 'sfx/whoosh_1.m4a',
  arrow: 'sfx/bow.m4a',
  explosion: 'sfx/explosion.m4a',
  drum: 'sfx/war_drum.m4a',
  gong: 'sfx/gong.m4a',
  chime: 'sfx/chime.m4a',
  bell: 'sfx/bell.m4a',
  victory: 'sfx/stinger_victory.m4a',
  ceremony: 'sfx/stinger_ceremony.m4a',
  click: 'sfx/wood_click.m4a',
  paper: 'sfx/paper_1.m4a',
  loot: 'sfx/loot.m4a',
  step1: 'sfx/step_snow_1.m4a',
  step2: 'sfx/step_snow_2.m4a',
  step3: 'sfx/step_snow_3.m4a',
}

export class WowAudioEngine {
  constructor() {
    this.ctx = null
    this.master = null
    this.sfxGain = null
    this.bgmGain = null
    this.muted = false
    this.bgmMode = 'soft' // 'soft' | 'whisper' | 'off'
    this.buffers = new Map()
    this.bgmAudios = new Map()
    this.curBgm = null
    this.baseUrl = this._resolveBase()
  }

  _resolveBase() {
    try {
      const p = window.location.pathname || ''
      if (p.includes('/wow')) return '../audio/'
    } catch { /* ignore */ }
    return './audio/'
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext
      if (!AC) return
      this.ctx = new AC()
      this.master = this.ctx.createGain()
      this.master.gain.value = this.muted ? 0 : 0.85
      this.master.connect(this.ctx.destination)
      this.sfxGain = this.ctx.createGain()
      this.sfxGain.gain.value = 0.72
      this.sfxGain.connect(this.master)
      this.bgmGain = this.ctx.createGain()
      this.bgmGain.gain.value = 0.24
      this.bgmGain.connect(this.master)
      this._preloadSfx()
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {})
  }

  _preloadSfx() {
    for (const [key, file] of Object.entries(CLIPS)) {
      if (key.startsWith('bgm_')) continue
      fetch(this.baseUrl + file)
        .then((r) => (r.ok ? r.arrayBuffer() : null))
        .then((buf) => (buf && this.ctx ? this.ctx.decodeAudioData(buf) : null))
        .then((dec) => { if (dec) this.buffers.set(key, dec) })
        .catch(() => {})
    }
  }

  play(key, { vol = 0.65, rate = 1.0, jitter = 0.06 } = {}) {
    if (this.muted || !this.ctx || !this.sfxGain) return
    const buf = this.buffers.get(key)
    if (!buf) return
    try {
      const src = this.ctx.createBufferSource()
      src.buffer = buf
      src.playbackRate.value = Math.max(0.6, rate + (Math.random() - 0.5) * jitter * 2)
      const g = this.ctx.createGain()
      g.gain.value = vol
      src.connect(g)
      g.connect(this.sfxGain)
      src.start()
    } catch { /* ignore */ }
  }

  playStep() {
    const k = ['step1', 'step2', 'step3'][Math.floor(Math.random() * 3)]
    this.play(k, { vol: 0.22, rate: 0.96, jitter: 0.08 })
  }

  playQuestAccept() {
    this.play('paper', { vol: 0.55, rate: 0.95 })
    this.play('chime', { vol: 0.32, rate: 0.95 })
  }

  playQuestComplete() {
    this.play('ceremony', { vol: 0.62, rate: 1.0 })
  }

  playLevelUp() {
    this.play('victory', { vol: 0.68, rate: 1.0 })
  }

  setMusicState(state) {
    const target = state === 'combat' ? 'bgm_combat' : state === 'camp' ? 'bgm_camp' : 'bgm_explore'
    const targetVol = this.muted || this.bgmMode === 'off' ? 0 : this.bgmMode === 'whisper' ? 0.07 : 0.16
    if (this.curBgm && this.curBgm !== target) {
      const prev = this.bgmAudios.get(this.curBgm)
      if (prev) prev.volume = Math.max(0, prev.volume * 0.6)
    }
    this.curBgm = target
    let aud = this.bgmAudios.get(target)
    if (!aud) {
      aud = new Audio(this.baseUrl + CLIPS[target])
      aud.loop = true
      aud.volume = targetVol
      this.bgmAudios.set(target, aud)
    }
    for (const [k, a] of this.bgmAudios.entries()) {
      if (k === target) {
        a.volume = targetVol
        if (targetVol > 0 && a.paused) a.play().catch(() => {})
      } else {
        a.volume = 0
        if (!a.paused) a.pause()
      }
    }
  }

  toggleMute() {
    this.muted = !this.muted
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.85
    if (this.curBgm) this.setMusicState(this.curBgm.replace('bgm_', ''))
    return this.muted
  }
}
