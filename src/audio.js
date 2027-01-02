/**
 * 《聚义》影院级国风武侠真实乐器与拟音音频引擎 (Studio Acoustic Sample WebAudio Engine — Zero 8-bit!)
 *
 * 架构：
 *   [4-State Studio Wuxia Ensemble BGM (Seamless Loop + Gentle Distance EQ + Context Ducking)] ──┐
 *   [Velvet Winter Snow-Breeze + Real Recorded Campfire Crackle Loop]                          ──┼──> [Dry Mix] + [Stereo Snow-Temple Reverb]
 *   [37 Real Studio Foley, VCSL Concert Percussion & Orchestral Wuxia Stingers]                ──┘         └──> [Warm Film EQ] ──> [Limiter] ──> Destination
 *
 * 特性：
 * - 100% 实录乐器与影院级拟音采样（零 8-bit 电子合成音，零干涩刮弦杂音）
 * - 四态无缝循环国风配乐（标题雪夜 Eastminster / 暖寨笛筝 Sakuya2 / 雪原潜行 Eastern Thought / 血战二胡 Wuxia），轻柔远景混音不抢戏
 * - VCSL 24-bit 实录大堂鼓单击、青铜大锣、禅钟、木梆 + 真实黑火药轰天雷爆破 + 全套刀剑/弓弩/雪地脚步拟音
 * - 对话、菜单、黑市与结算过场自动柔和闪避配乐；暂停菜单支持「轻柔 / 极轻 / 关闭」三档一键切换
 */

const AUDIO_PREFS_KEY = 'shuihu_audio_prefs_v2'
const AUDIO_BASE_URL = (typeof window !== 'undefined' && (window.location.pathname || '').includes('/wow')) ? '../audio' : './audio'

const BGM_TRACKS = {
  title: `${AUDIO_BASE_URL}/bgm/bgm_title.m4a`,
  camp: `${AUDIO_BASE_URL}/bgm/bgm_camp.m4a`,
  raid_explore: `${AUDIO_BASE_URL}/bgm/bgm_explore.m4a`,
  raid_combat: `${AUDIO_BASE_URL}/bgm/bgm_combat.m4a`,
}

const BGM_STATE_GAIN = {
  title: 0.72,
  camp: 0.64,
  raid_explore: 0.58,
  raid_combat: 0.66,
}

const BGM_LEVEL_GAIN = {
  soft: 0.24,
  whisper: 0.12,
  off: 0.0001,
}

const SFX_MANIFEST = {
  amb_fire: `${AUDIO_BASE_URL}/sfx/amb_fire.m4a`,
  step_snow_1: `${AUDIO_BASE_URL}/sfx/step_snow_1.m4a`,
  step_snow_2: `${AUDIO_BASE_URL}/sfx/step_snow_2.m4a`,
  step_snow_3: `${AUDIO_BASE_URL}/sfx/step_snow_3.m4a`,
  step_wood: `${AUDIO_BASE_URL}/sfx/step_wood.m4a`,
  step_stone: `${AUDIO_BASE_URL}/sfx/step_stone.m4a`,
  whoosh_1: `${AUDIO_BASE_URL}/sfx/whoosh_1.m4a`,
  whoosh_2: `${AUDIO_BASE_URL}/sfx/whoosh_2.m4a`,
  whoosh_3: `${AUDIO_BASE_URL}/sfx/whoosh_3.m4a`,
  sword_1: `${AUDIO_BASE_URL}/sfx/sword_1.m4a`,
  sword_2: `${AUDIO_BASE_URL}/sfx/sword_2.m4a`,
  sword_3: `${AUDIO_BASE_URL}/sfx/sword_3.m4a`,
  clash_1: `${AUDIO_BASE_URL}/sfx/clash_1.m4a`,
  clash_2: `${AUDIO_BASE_URL}/sfx/clash_2.m4a`,
  parry: `${AUDIO_BASE_URL}/sfx/parry.m4a`,
  hit_1: `${AUDIO_BASE_URL}/sfx/hit_1.m4a`,
  hit_2: `${AUDIO_BASE_URL}/sfx/hit_2.m4a`,
  bow: `${AUDIO_BASE_URL}/sfx/bow.m4a`,
  war_drum: `${AUDIO_BASE_URL}/sfx/war_drum.m4a`,
  gong: `${AUDIO_BASE_URL}/sfx/gong.m4a`,
  bell: `${AUDIO_BASE_URL}/sfx/bell.m4a`,
  jar_break: `${AUDIO_BASE_URL}/sfx/jar_break.m4a`,
  explosion: `${AUDIO_BASE_URL}/sfx/explosion.m4a`,
  loot: `${AUDIO_BASE_URL}/sfx/loot.m4a`,
  box_open: `${AUDIO_BASE_URL}/sfx/box_open.m4a`,
  search_cloth: `${AUDIO_BASE_URL}/sfx/search_cloth.m4a`,
  wood_click: `${AUDIO_BASE_URL}/sfx/wood_click.m4a`,
  lock_click: `${AUDIO_BASE_URL}/sfx/lock_click.m4a`,
  paper_1: `${AUDIO_BASE_URL}/sfx/paper_1.m4a`,
  paper_2: `${AUDIO_BASE_URL}/sfx/paper_2.m4a`,
  brush_tick: `${AUDIO_BASE_URL}/sfx/brush_tick.m4a`,
  drink: `${AUDIO_BASE_URL}/sfx/drink.m4a`,
  alert_susp: `${AUDIO_BASE_URL}/sfx/alert_susp.m4a`,
  alert_combat: `${AUDIO_BASE_URL}/sfx/alert_combat.m4a`,
  chime: `${AUDIO_BASE_URL}/sfx/chime.m4a`,
  stinger_victory: `${AUDIO_BASE_URL}/sfx/stinger_victory.m4a`,
  stinger_defeat: `${AUDIO_BASE_URL}/sfx/stinger_defeat.m4a`,
  stinger_ceremony: `${AUDIO_BASE_URL}/sfx/stinger_ceremony.m4a`,
}

export class AudioEngine {
  constructor() {
    this.ctx = null
    this.ready = false
    this._muted = false
    this._bgmEnabled = true
    this._bgmLevel = 'soft' // 'soft' | 'whisper' | 'off'
    this._loadPrefs()

    // Buses
    this.masterGain = null
    this.compressor = null
    this.warmEq = null
    this.reverbNode = null
    this.reverbReturn = null
    this.bgmGain = null
    this.bgmDuckGain = null
    this.bgmLowpass = null
    this.bgmMidScoop = null
    this.ambienceGain = null
    this.sfxGain = null
    this.uiGain = null
    this._stingerDuckUntil = 0

    // Organic Noise Buffers (ONLY for atmospheric snow-wind & soft heartbeat)
    this.pinkBuffer = null
    this.brownBuffer = null

    // Decoded Real AudioBuffer Caches
    this.sfxBuffers = new Map()
    this.bgmBuffers = new Map()
    this._bgmLoading = new Map()
    this._sfxPreloadStarted = false
    this._rrIndex = new Map()

    // Active Crossfading BGM Playback State
    this.musicState = 'title' // 'title' | 'camp' | 'raid_explore' | 'raid_combat'
    this._activeBgmKey = null
    this._targetBgmKey = null
    this._activeBgmSource = null
    this._activeBgmGain = null
    this._bgmSwitchToken = 0

    // Living Ambience Nodes
    this.windLowFilter = null
    this.windLowGain = null
    this.windHowlFilter = null
    this.windHowlGain = null
    this.windShelterFilter = null
    this.fireLoopGain = null
    this._fireLoopStarted = false
    this.windPhase = Math.random() * 10

    // Throttles & Vitals
    this.heartbeatAccum = 0
    this._lastDialogueTick = 0
    this._lastSearchTick = 0
    this._lastUiClick = 0
    this._lastFootstep = 0
  }

  get muted() { return this._muted }
  set muted(val) { this.setMuted(Boolean(val)) }

  get bgmEnabled() { return this._bgmEnabled }
  set bgmEnabled(val) { this.setBgmEnabled(Boolean(val)) }

  get bgmLevel() { return this._bgmLevel }

  _loadPrefs() {
    try {
      const raw = localStorage.getItem(AUDIO_PREFS_KEY)
      if (!raw) return
      const p = JSON.parse(raw)
      if (typeof p.muted === 'boolean') this._muted = p.muted
      if (typeof p.bgmLevel === 'string' && BGM_LEVEL_GAIN[p.bgmLevel] !== undefined) {
        this._bgmLevel = p.bgmLevel
        this._bgmEnabled = p.bgmLevel !== 'off'
      } else if (typeof p.bgmEnabled === 'boolean') {
        this._bgmEnabled = p.bgmEnabled
        this._bgmLevel = p.bgmEnabled ? 'soft' : 'off'
      }
    } catch { /* ignore */ }
  }

  _savePrefs() {
    try {
      localStorage.setItem(AUDIO_PREFS_KEY, JSON.stringify({
        muted: this._muted,
        bgmEnabled: this._bgmEnabled,
        bgmLevel: this._bgmLevel,
      }))
    } catch { /* ignore */ }
  }

  setMuted(muted) {
    this._muted = Boolean(muted)
    this._savePrefs()
    if (this.ready && this.masterGain && this.ctx) {
      const now = this.ctx.currentTime
      this.masterGain.gain.cancelScheduledValues(now)
      this.masterGain.gain.setTargetAtTime(this._muted ? 0.0001 : 0.94, now, 0.035)
    }
  }

  setBgmLevel(level) {
    const next = BGM_LEVEL_GAIN[level] !== undefined ? level : 'soft'
    this._bgmLevel = next
    this._bgmEnabled = next !== 'off'
    this._savePrefs()
    if (this.ready && this.bgmGain && this.ctx) {
      const now = this.ctx.currentTime
      this.bgmGain.gain.cancelScheduledValues(now)
      this.bgmGain.gain.setTargetAtTime(BGM_LEVEL_GAIN[next], now, 0.22)
      if (this._bgmEnabled && !this._activeBgmSource) {
        this._transitionBgmTo(this.musicState)
      }
    }
  }

  cycleBgmLevel() {
    const next = this._bgmLevel === 'soft' ? 'whisper' : this._bgmLevel === 'whisper' ? 'off' : 'soft'
    this.setBgmLevel(next)
    return next
  }

  setBgmEnabled(enabled) {
    this.setBgmLevel(enabled ? 'soft' : 'off')
  }

  setMusicState(state) {
    if (!state || !BGM_TRACKS[state]) return
    if (this.musicState === state && (this._activeBgmKey === state || this._targetBgmKey === state)) return
    const prev = this.musicState
    this.musicState = state
    if (!this.ready) return
    this._transitionBgmTo(state)
    if (state === 'raid_combat' && prev !== 'raid_combat' && !this._muted && this._bgmEnabled) {
      // Soft distant low-passed war-drum pulse instead of a loud intrusive bang
      this._playSample('war_drum', { vol: 0.14, wet: 0.26, rate: 0.86, lowpass: 420 })
    }
  }

  unlock() {
    if (this.ready) {
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {})
      if (this._bgmEnabled && !this._activeBgmSource) this._transitionBgmTo(this.musicState)
      return
    }
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return
    try {
      this.ctx = new AC()
      this.ready = true
      const sr = this.ctx.sampleRate

      // 1. Pre-bake warm Pink & Brown noise buffers strictly for natural mountain winter wind
      const len = Math.floor(sr * 3)
      this.pinkBuffer = this.ctx.createBuffer(1, len, sr)
      this.brownBuffer = this.ctx.createBuffer(1, len, sr)
      const pD = this.pinkBuffer.getChannelData(0)
      const bD = this.brownBuffer.getChannelData(0)
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, lastBrown = 0
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1
        b0 = 0.99886 * b0 + w * 0.0555179
        b1 = 0.99332 * b1 + w * 0.0750759
        b2 = 0.96900 * b2 + w * 0.1538520
        b3 = 0.86650 * b3 + w * 0.3104856
        b4 = 0.55000 * b4 + w * 0.5329522
        b5 = -0.7616 * b5 - w * 0.0168980
        pD[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11))
        b6 = w * 0.115926
        lastBrown = (lastBrown + 0.024 * w) / 1.024
        bD[i] = Math.max(-1, Math.min(1, lastBrown * 3.1))
      }

      // 2. Master Bus Chain: Warm Film Tilt EQ -> Soft Limiter -> Master Gain -> Destination
      this.masterGain = this.ctx.createGain()
      this.masterGain.gain.value = this._muted ? 0.0001 : 0.94
      this.masterGain.connect(this.ctx.destination)

      this.compressor = this.ctx.createDynamicsCompressor()
      this.compressor.threshold.value = -10
      this.compressor.knee.value = 16
      this.compressor.ratio.value = 3.8
      this.compressor.attack.value = 0.004
      this.compressor.release.value = 0.18
      this.compressor.connect(this.masterGain)

      this.warmEq = this.ctx.createBiquadFilter()
      this.warmEq.type = 'highshelf'
      this.warmEq.frequency.value = 6200
      this.warmEq.gain.value = -1.8
      this.warmEq.connect(this.compressor)

      // 3. Subtle Stereo Snow-Valley / Wooden-Hall Convolution Reverb Send
      this.reverbNode = this.ctx.createConvolver()
      this.reverbNode.buffer = this._buildReverbIR(sr, 1.55)
      this.reverbReturn = this.ctx.createGain()
      this.reverbReturn.gain.value = 0.28
      this.reverbNode.connect(this.reverbReturn).connect(this.warmEq)

      // 4. Dedicated Mixing Buses (BGM shaped softly behind wind & foley so it NEVER feels intrusive!)
      this.bgmGain = this.ctx.createGain()
      this.bgmGain.gain.value = BGM_LEVEL_GAIN[this._bgmLevel] ?? BGM_LEVEL_GAIN.soft

      this.bgmDuckGain = this.ctx.createGain()
      this.bgmDuckGain.gain.value = 1.0

      // Gentle distance EQ: keep warm silk flute/guzheng shimmer while sitting softly behind crisp foreground SFX
      this.bgmLowpass = this.ctx.createBiquadFilter()
      this.bgmLowpass.type = 'lowpass'
      this.bgmLowpass.frequency.value = 4800
      this.bgmLowpass.Q.value = 0.50

      this.bgmMidScoop = this.ctx.createBiquadFilter()
      this.bgmMidScoop.type = 'peaking'
      this.bgmMidScoop.frequency.value = 1800
      this.bgmMidScoop.Q.value = 0.80
      this.bgmMidScoop.gain.value = -2.4

      this.bgmGain.connect(this.bgmDuckGain).connect(this.bgmLowpass).connect(this.bgmMidScoop).connect(this.warmEq)
      const bgmRevSend = this.ctx.createGain()
      bgmRevSend.gain.value = 0.12
      this.bgmMidScoop.connect(bgmRevSend).connect(this.reverbNode)

      this.ambienceGain = this.ctx.createGain()
      this.ambienceGain.gain.value = 0.28
      this.ambienceGain.connect(this.warmEq)

      this.sfxGain = this.ctx.createGain()
      this.sfxGain.gain.value = 0.96
      this.sfxGain.connect(this.warmEq)

      this.uiGain = this.ctx.createGain()
      this.uiGain.gain.value = 0.78
      this.uiGain.connect(this.warmEq)

      // 5. Dual-Layer Velvet Winter Snow-Breeze (no harsh static hiss!) + Indoor Shelter Muffling
      this.windShelterFilter = this.ctx.createBiquadFilter()
      this.windShelterFilter.type = 'lowpass'
      this.windShelterFilter.frequency.value = 1800
      this.windShelterFilter.connect(this.ambienceGain)

      const windLowSrc = this.ctx.createBufferSource()
      windLowSrc.buffer = this.brownBuffer
      windLowSrc.loop = true
      this.windLowFilter = this.ctx.createBiquadFilter()
      this.windLowFilter.type = 'lowpass'
      this.windLowFilter.frequency.value = 155
      this.windLowGain = this.ctx.createGain()
      this.windLowGain.gain.value = 0.085
      windLowSrc.connect(this.windLowFilter).connect(this.windLowGain).connect(this.windShelterFilter)
      windLowSrc.start()

      const windHowlSrc = this.ctx.createBufferSource()
      windHowlSrc.buffer = this.pinkBuffer
      windHowlSrc.loop = true
      this.windHowlFilter = this.ctx.createBiquadFilter()
      this.windHowlFilter.type = 'bandpass'
      this.windHowlFilter.frequency.value = 340
      this.windHowlFilter.Q.value = 1.8
      this.windHowlGain = this.ctx.createGain()
      this.windHowlGain.gain.value = 0.024
      windHowlSrc.connect(this.windHowlFilter).connect(this.windHowlGain).connect(this.windShelterFilter)
      windHowlSrc.start()

      // Real Recorded Campfire Crackle Loop Gain (starts as soon as amb_fire.m4a decodes!)
      this.fireLoopGain = this.ctx.createGain()
      this.fireLoopGain.gain.value = 0.0001
      this.fireLoopGain.connect(this.ambienceGain)

      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {})

      // Kick off real audio asset loading immediately (non-blocking!)
      this._preloadAllSfx()
      this._transitionBgmTo(this.musicState)
      this._scheduleBgmPrewarm()
    } catch {
      this.ready = false
    }
  }

  _buildReverbIR(sr, duration = 1.55) {
    const len = Math.floor(sr * duration)
    const ir = this.ctx.createBuffer(2, len, sr)
    const earlyMs = [0.017, 0.031, 0.049, 0.071]
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch)
      let lp = 0
      for (let i = 0; i < len; i++) {
        const t = i / len
        const env = Math.pow(1 - t, 2.95) * 0.44
        const n = Math.random() * 2 - 1
        const alpha = 0.16 + 0.34 * (1 - t)
        lp = lp + alpha * (n - lp)
        d[i] = lp * env
      }
      earlyMs.forEach((ms, idx) => {
        const offset = Math.floor((ms + (ch === 1 ? 0.004 : 0)) * sr)
        if (offset < len) d[offset] += (idx % 2 === 0 ? 1 : -1) * (0.26 - idx * 0.05)
      })
    }
    return ir
  }

  async _fetchAndDecode(url) {
    if (!this.ctx) return null
    try {
      const resp = await fetch(url)
      if (!resp.ok) return null
      const arr = await resp.arrayBuffer()
      return await this.ctx.decodeAudioData(arr)
    } catch {
      // Gracefully ignore CORS/offline file:// fetch errors without throwing console noise
      return null
    }
  }

  _preloadAllSfx() {
    if (this._sfxPreloadStarted || !this.ctx) return
    this._sfxPreloadStarted = true
    const entries = Object.entries(SFX_MANIFEST)
    for (const [key, url] of entries) {
      this._fetchAndDecode(url).then((buf) => {
        if (!buf) return
        this.sfxBuffers.set(key, buf)
        if (key === 'amb_fire' && !this._fireLoopStarted && this.ready && this.fireLoopGain) {
          this._startFireLoop(buf)
        }
      })
    }
  }

  _startFireLoop(buf) {
    if (this._fireLoopStarted || !this.ctx || !this.fireLoopGain) return
    this._fireLoopStarted = true
    const src = this.ctx.createBufferSource()
    src.buffer = buf
    src.loop = true
    const warm = this.ctx.createBiquadFilter()
    warm.type = 'lowpass'
    warm.frequency.value = 3600
    src.connect(warm).connect(this.fireLoopGain)
    src.start()
  }

  _loadBgmBuffer(key) {
    if (this.bgmBuffers.has(key)) return Promise.resolve(this.bgmBuffers.get(key))
    if (this._bgmLoading.has(key)) return this._bgmLoading.get(key)
    const url = BGM_TRACKS[key]
    if (!url) return Promise.resolve(null)
    const p = this._fetchAndDecode(url).then((buf) => {
      this._bgmLoading.delete(key)
      if (buf) this.bgmBuffers.set(key, buf)
      return buf
    })
    this._bgmLoading.set(key, p)
    return p
  }

  _scheduleBgmPrewarm() {
    const order = ['camp', 'raid_explore', 'raid_combat', 'title']
    order.forEach((key, idx) => {
      setTimeout(() => {
        if (this.ready && !this.bgmBuffers.has(key)) {
          this._loadBgmBuffer(key)
        }
      }, 1800 + idx * 1400)
    })
  }

  async _transitionBgmTo(stateKey) {
    if (!this.ready || !this.ctx || !BGM_TRACKS[stateKey]) return
    if (this._activeBgmKey === stateKey && this._activeBgmSource) return
    if (this._targetBgmKey === stateKey) return
    this._targetBgmKey = stateKey
    const token = ++this._bgmSwitchToken
    const buf = await this._loadBgmBuffer(stateKey)
    if (token !== this._bgmSwitchToken || !this.ready || !this.ctx) return
    if (!buf) {
      if (this._targetBgmKey === stateKey) this._targetBgmKey = null
      return
    }
    if (this._activeBgmKey === stateKey && this._activeBgmSource) return

    const now = this.ctx.currentTime
    const fadeSec = stateKey === 'raid_combat' ? 1.55 : 2.65

    // Smoothly fade out previous BGM track
    if (this._activeBgmSource && this._activeBgmGain) {
      const oldSrc = this._activeBgmSource
      const oldGain = this._activeBgmGain
      try {
        oldGain.gain.cancelScheduledValues(now)
        oldGain.gain.setValueAtTime(Math.max(0.0001, oldGain.gain.value), now)
        oldGain.gain.exponentialRampToValueAtTime(0.0001, now + fadeSec)
        oldSrc.stop(now + fadeSec + 0.08)
      } catch { /* ignore */ }
    }

    // Start new real live-instrument BGM track with smooth equal-power fade-in
    const src = this.ctx.createBufferSource()
    src.buffer = buf
    src.loop = true
    const g = this.ctx.createGain()
    const targetVol = BGM_STATE_GAIN[stateKey] ?? 0.72
    g.gain.setValueAtTime(0.0001, now)
    g.gain.linearRampToValueAtTime(targetVol, now + fadeSec)
    src.connect(g).connect(this.bgmGain)
    src.start(now)

    this._activeBgmKey = stateKey
    this._activeBgmSource = src
    this._activeBgmGain = g
  }

  _pickVariant(keys) {
    const k = keys.join('|')
    const idx = (this._rrIndex.get(k) || 0) % keys.length
    this._rrIndex.set(k, idx + 1)
    return keys[idx]
  }

  _connectBus(node, wet = 0.16, bus = null) {
    const targetBus = bus || this.sfxGain
    node.connect(targetBus)
    if (wet > 0.01 && this.reverbNode) {
      const send = this.ctx.createGain()
      send.gain.value = wet
      node.connect(send).connect(this.reverbNode)
    }
  }

  _playSample(key, {
    vol = 0.5,
    rate = 1.0,
    jitter = 0.06,
    wet = 0.16,
    bus = null,
    delay = 0,
    pan = 0,
    lowpass = 0,
    highpass = 0,
  } = {}) {
    if (!this.ready || this._muted || !this.ctx) return false
    const buf = this.sfxBuffers.get(key)
    if (!buf) return false
    const now = this.ctx.currentTime + delay
    const src = this.ctx.createBufferSource()
    src.buffer = buf
    const rMult = jitter > 0 ? (1 - jitter + Math.random() * jitter * 2) : 1
    src.playbackRate.value = Math.max(0.45, Math.min(2.2, rate * rMult))

    let tail = src
    if (highpass > 0) {
      const hp = this.ctx.createBiquadFilter()
      hp.type = 'highpass'
      hp.frequency.value = highpass
      tail.connect(hp)
      tail = hp
    }
    if (lowpass > 0) {
      const lp = this.ctx.createBiquadFilter()
      lp.type = 'lowpass'
      lp.frequency.value = lowpass
      tail.connect(lp)
      tail = lp
    }

    const g = this.ctx.createGain()
    g.gain.setValueAtTime(Math.max(0.0001, vol), now)
    tail.connect(g)
    tail = g

    if (this.ctx.createStereoPanner && Math.abs(pan) > 0.02) {
      const p = this.ctx.createStereoPanner()
      p.pan.value = Math.max(-0.85, Math.min(0.85, pan))
      tail.connect(p)
      tail = p
    }
    this._connectBus(tail, wet, bus)
    src.start(now)
    return true
  }

  getAudioDebugState() {
    return {
      ready: this.ready,
      muted: this._muted,
      bgmEnabled: this._bgmEnabled,
      bgmLevel: this._bgmLevel,
      bgmBusGain: this.bgmGain ? Number(this.bgmGain.gain.value.toFixed(4)) : 0,
      bgmDuckGain: this.bgmDuckGain ? Number(this.bgmDuckGain.gain.value.toFixed(4)) : 1,
      bgmLowpassHz: this.bgmLowpass ? this.bgmLowpass.frequency.value : 0,
      musicState: this.musicState,
      activeBgmKey: this._activeBgmKey,
      loadedBgmCount: this.bgmBuffers.size,
      loadedSfxCount: this.sfxBuffers.size,
      totalSfxManifest: Object.keys(SFX_MANIFEST).length,
      fireLoopRunning: this._fireLoopStarted,
    }
  }

  // =========================================================================
  // LIVING SPATIAL WINTER WIND, REAL CAMPFIRE LOOP & ADAPTIVE BGM ROUTER
  // =========================================================================

  updateSpatial(dt, heroPos, hearths, snowIntensity = 0.4, inShelter = false, lowVital = false, criticalVital = false, opts = {}) {
    if (!this.ready) return
    const safeDt = Math.min(0.1, Math.max(0.001, dt || 0.016))
    const now = this.ctx.currentTime

    if (opts && opts.musicState) {
      this.setMusicState(opts.musicState)
    }

    if (this._muted) return

    // Gentle automatic BGM ducking during dialogues, menus, shops, or victory/defeat stingers
    if (this.bgmDuckGain) {
      const stingerDuck = now < this._stingerDuckUntil
      const targetDuck = stingerDuck ? 0.22 : (opts && opts.duckBgm ? 0.56 : 1.0)
      this.bgmDuckGain.gain.setTargetAtTime(targetDuck, now, stingerDuck ? 0.14 : 0.45)
    }
    if (this.bgmLowpass) {
      const targetCut = (opts && opts.duckBgm) ? 2600 : (this.musicState === 'raid_combat' ? 5400 : 4800)
      this.bgmLowpass.frequency.setTargetAtTime(targetCut, now, 0.42)
    }

    // 1. Velvet Breathing Winter Wind + Indoor Shelter Muffling (no harsh noise hiss!)
    this.windPhase += safeDt * (0.36 + snowIntensity * 0.36)
    const gust = 0.5 + 0.5 * Math.sin(this.windPhase) * Math.cos(this.windPhase * 0.37)
    const isUrban = Boolean(opts && opts.isUrban)
    const baseWind = (isUrban ? 0.028 : 0.046) + snowIntensity * (isUrban ? 0.062 : 0.10)
    const shelterMult = inShelter ? 0.32 : 1.0

    this.windLowGain.gain.setTargetAtTime(baseWind * (0.8 + gust * 0.36) * shelterMult, now, 0.28)
    this.windHowlGain.gain.setTargetAtTime(baseWind * (0.20 + gust * 0.36) * (inShelter ? 0.18 : 0.60), now, 0.32)
    this.windHowlFilter.frequency.setTargetAtTime(260 + snowIntensity * 160 + gust * 150, now, 0.35)
    this.windShelterFilter.frequency.setTargetAtTime(inShelter ? 420 : 1850, now, 0.24)

    // 2. Real Recorded Crackling Campfire Loop modulated by proximity to nearest lit hearth
    let minFire = 999
    if (hearths && heroPos) {
      for (const h of hearths) {
        if (h.lit === false) continue
        const d = Math.hypot(heroPos.x - h.x, heroPos.z - h.z)
        if (d < minFire) minFire = d
      }
    }
    const fireProx = Math.max(0, 1 - minFire / 14)
    if (this.fireLoopGain) {
      this.fireLoopGain.gain.setTargetAtTime(Math.max(0.0001, fireProx * fireProx * 0.62), now, 0.18)
    }

    // 3. Visceral Low-Health / Frostbite Sub-Thump Heartbeat
    if (lowVital || criticalVital) {
      this.heartbeatAccum += safeDt
      const interval = criticalVital ? 0.58 : 0.90
      if (this.heartbeatAccum >= interval) {
        this.heartbeatAccum = 0
        this._playHeartbeat(criticalVital ? 0.22 : 0.13)
      }
    }
  }

  _playHeartbeat(vol = 0.13) {
    if (!this.ready || this._muted) return
    // Soft muffled real drum sub-pulse (zero harsh oscillator!)
    if (this._playSample('war_drum', { vol: vol * 0.9, rate: 0.62, jitter: 0.03, wet: 0.06, lowpass: 145 })) {
      this._playSample('war_drum', { vol: vol * 0.62, rate: 0.56, jitter: 0.03, wet: 0.06, lowpass: 130, delay: 0.17 })
    }
  }

  // =========================================================================
  // COMBAT, STEALTH & MOVEMENT REAL RECORDED FOLEY SFX
  // =========================================================================

  playFootstep(stealth = false, surface = 'snow') {
    if (!this.ready || this._muted) return
    const nowMs = performance.now()
    if (nowMs - this._lastFootstep < 240) return
    this._lastFootstep = nowMs
    const volScale = stealth ? 0.42 : 1.0
    if (surface === 'wood') {
      this._playSample('step_wood', { vol: 0.24 * volScale, rate: 0.98, jitter: 0.06, wet: 0.06, lowpass: 2600 })
    } else if (surface === 'stone') {
      this._playSample('step_stone', { vol: 0.23 * volScale, rate: 1.00, jitter: 0.06, wet: 0.08, lowpass: 3400 })
    } else {
      const k = this._pickVariant(['step_snow_1', 'step_snow_2', 'step_snow_3'])
      this._playSample(k, { vol: 0.24 * volScale, rate: stealth ? 0.94 : 1.00, jitter: 0.06, wet: 0.05, lowpass: stealth ? 1900 : 3600 })
    }
  }

  playWhoosh(pitch = 1.0) {
    if (!this.ready || this._muted) return
    const k = this._pickVariant(['whoosh_1', 'whoosh_2', 'whoosh_3'])
    this._playSample(k, { vol: 0.52, rate: pitch, jitter: 0.07, wet: 0.14 })
    // Subtle forged blade air ring on brisk swings
    if (pitch >= 0.95) {
      const sk = this._pickVariant(['sword_1', 'sword_2', 'sword_3'])
      this._playSample(sk, { vol: 0.20, rate: pitch * 1.04, jitter: 0.06, wet: 0.18 })
    }
  }

  playRoll(surface = 'snow') {
    if (!this.ready || this._muted) return
    this._playSample('whoosh_2', { vol: 0.34, rate: 0.86, jitter: 0.06, wet: 0.10, lowpass: 2200 })
    this._playSample('search_cloth', { vol: 0.30, rate: 0.92, jitter: 0.06, wet: 0.08, delay: 0.04, lowpass: 2800 })
    const surfKey = surface === 'wood' ? 'step_wood' : surface === 'stone' ? 'step_stone' : 'step_snow_2'
    this._playSample(surfKey, { vol: 0.24, rate: 0.84, jitter: 0.06, wet: 0.06, delay: 0.14, lowpass: 1800 })
  }

  playBowDraw(isCrossbow = false) {
    if (!this.ready || this._muted) return
    if (isCrossbow) {
      this._playSample('lock_click', { vol: 0.32, rate: 0.92, jitter: 0.05, wet: 0.10, lowpass: 2800 })
      this._playSample('wood_click', { vol: 0.24, rate: 0.86, jitter: 0.05, wet: 0.10, delay: 0.06 })
    } else {
      this._playSample('paper_1', { vol: 0.26, rate: 0.72, jitter: 0.06, wet: 0.10, lowpass: 1800 })
      this._playSample('wood_click', { vol: 0.22, rate: 0.80, jitter: 0.06, wet: 0.08, delay: 0.05 })
    }
  }

  playCrossbowReloadTick(done = false) {
    if (!this.ready || this._muted) return
    if (done) {
      this._playSample('lock_click', { vol: 0.44, rate: 1.24, jitter: 0.04, wet: 0.14 })
      this._playSample('sword_1', { vol: 0.18, rate: 1.38, jitter: 0.04, wet: 0.18, delay: 0.03, highpass: 1100 })
    } else {
      this._playSample('wood_click', { vol: 0.34, rate: 0.88, jitter: 0.06, wet: 0.10 })
      this._playSample('lock_click', { vol: 0.26, rate: 0.94, jitter: 0.06, wet: 0.08, delay: 0.05 })
    }
  }

  playBowShot(isCrossbow = false) {
    if (!this.ready || this._muted) return
    if (isCrossbow) {
      this._playSample('bow', { vol: 0.66, rate: 0.84, jitter: 0.05, wet: 0.18 })
      this._playSample('wood_click', { vol: 0.42, rate: 1.08, jitter: 0.05, wet: 0.14 })
      this._playSample('whoosh_3', { vol: 0.34, rate: 1.62, jitter: 0.05, wet: 0.16, delay: 0.02 })
    } else {
      this._playSample('bow', { vol: 0.56, rate: 1.0, jitter: 0.07, wet: 0.16 })
      this._playSample('whoosh_3', { vol: 0.26, rate: 1.48, jitter: 0.06, wet: 0.14, delay: 0.03 })
    }
  }

  playImpact(pitch = 1.0) {
    if (!this.ready || this._muted) return
    const hk = this._pickVariant(['hit_1', 'hit_2'])
    const sk = this._pickVariant(['sword_1', 'sword_2', 'sword_3'])
    this._playSample(hk, { vol: 0.64, rate: pitch, jitter: 0.08, wet: 0.14 })
    this._playSample(sk, { vol: 0.30, rate: pitch * 0.96, jitter: 0.07, wet: 0.18 })
  }

  playClang() {
    if (!this.ready || this._muted) return
    const ck = this._pickVariant(['clash_1', 'clash_2'])
    this._playSample(ck, { vol: 0.60, rate: 1.0, jitter: 0.08, wet: 0.26 })
  }

  playParry() {
    if (!this.ready || this._muted) return
    this._playSample('parry', { vol: 0.78, rate: 1.0, jitter: 0.03, wet: 0.38 })
  }

  playTelegraphGlint(heavy = false) {
    if (!this.ready || this._muted) return
    if (heavy) {
      this._playSample('war_drum', { vol: 0.44, rate: 0.88, jitter: 0.04, wet: 0.28 })
      this._playSample('clash_2', { vol: 0.38, rate: 1.24, jitter: 0.05, wet: 0.32, delay: 0.02 })
    } else {
      this._playSample('sword_1', { vol: 0.36, rate: 1.32, jitter: 0.06, wet: 0.28, highpass: 900 })
    }
  }

  playAlert(full = false) {
    if (!this.ready || this._muted) return
    if (!full) {
      this._playSample('alert_susp', { vol: 0.56, rate: 1.0, jitter: 0.04, wet: 0.24 })
    } else {
      this._playSample('alert_combat', { vol: 0.68, rate: 1.0, jitter: 0.03, wet: 0.30 })
    }
  }

  playDisengage() {
    if (!this.ready || this._muted) return
    this._playSample('bell', { vol: 0.28, rate: 0.86, jitter: 0.02, wet: 0.40, lowpass: 2400 })
  }

  playEnemyDown() {
    if (!this.ready || this._muted) return
    this._playSample('hit_2', { vol: 0.50, rate: 0.72, jitter: 0.06, wet: 0.20, lowpass: 850 })
  }

  playBoxOpen() {
    if (!this.ready || this._muted) return
    this._playSample('box_open', { vol: 0.46, rate: 1.0, jitter: 0.04, wet: 0.14 })
  }

  playLoot() {
    if (!this.ready || this._muted) return
    this._playSample('loot', { vol: 0.36, rate: 1.02, jitter: 0.05, wet: 0.12, bus: this.uiGain })
    this._playSample('search_cloth', { vol: 0.14, rate: 1.04, jitter: 0.06, wet: 0.06, bus: this.uiGain, delay: 0.02 })
  }

  playSearchTick(kind = 'cloth') {
    if (!this.ready || this._muted) return
    const nowMs = performance.now()
    if (nowMs - this._lastSearchTick < 90) return
    this._lastSearchTick = nowMs
    if (kind === 'lock') {
      this._playSample('lock_click', { vol: 0.28, rate: 1.04, jitter: 0.05, wet: 0.08, bus: this.uiGain, lowpass: 4200 })
    } else {
      this._playSample('search_cloth', { vol: 0.22, rate: 1.0, jitter: 0.08, wet: 0.06, bus: this.uiGain, lowpass: 3000 })
    }
  }

  playConsume() {
    if (!this.ready || this._muted) return
    this._playSample('drink', { vol: 0.50, rate: 0.96, jitter: 0.06, wet: 0.14 })
    this._playSample('paper_2', { vol: 0.20, rate: 1.05, jitter: 0.08, wet: 0.10, delay: 0.08 })
  }

  playDrumPulse() {
    if (!this.ready || this._muted) return
    this._playSample('war_drum', { vol: 0.64, rate: 0.96, jitter: 0.04, wet: 0.34 })
  }

  playJarBreak() {
    if (!this.ready || this._muted) return
    this._playSample('jar_break', { vol: 0.62, rate: 1.0, jitter: 0.08, wet: 0.24 })
  }

  playExplosion() {
    if (!this.ready || this._muted) return
    this._playSample('explosion', { vol: 0.78, rate: 0.96, jitter: 0.05, wet: 0.36 })
    this._playSample('war_drum', { vol: 0.50, rate: 0.74, jitter: 0.04, wet: 0.30, delay: 0.02 })
  }

  playGongAlarm() {
    if (!this.ready || this._muted) return
    this._playSample('gong', { vol: 0.70, rate: 1.0, jitter: 0.03, wet: 0.44 })
  }

  playPanicVoice() {
    if (!this.ready || this._muted) return
    // Urgent triple real wooden clapper warning rattle!
    this._playSample('wood_click', { vol: 0.46, rate: 1.18, jitter: 0.05, wet: 0.18 })
    this._playSample('wood_click', { vol: 0.40, rate: 1.26, jitter: 0.05, wet: 0.18, delay: 0.09 })
    this._playSample('wood_click', { vol: 0.34, rate: 1.12, jitter: 0.05, wet: 0.18, delay: 0.18 })
  }

  playChime() {
    if (!this.ready || this._muted) return
    this._playSample('chime', { vol: 0.54, rate: 1.0, jitter: 0.02, wet: 0.28, bus: this.uiGain })
  }

  // =========================================================================
  // HERO SIGNATURE MARTIAL ARTS SFX (Layered Real Foley & War Percussion!)
  // =========================================================================

  playSkillWindup(style = 'blade') {
    if (!this.ready || this._muted) return
    if (style === 'star') {
      this._playSample('bow', { vol: 0.48, rate: 0.92, jitter: 0.04, wet: 0.26 })
      this._playSample('bell', { vol: 0.26, rate: 1.35, jitter: 0.03, wet: 0.32, delay: 0.04 })
    } else if (style === 'tiger') {
      this._playSample('war_drum', { vol: 0.58, rate: 0.80, jitter: 0.03, wet: 0.32 })
    } else if (style === 'shadow') {
      this._playSample('whoosh_3', { vol: 0.52, rate: 1.38, jitter: 0.05, wet: 0.22 })
      this._playSample('paper_1', { vol: 0.30, rate: 1.22, jitter: 0.06, wet: 0.18 })
    } else {
      this._playSample('sword_2', { vol: 0.48, rate: style === 'whirl' ? 0.82 : 1.12, jitter: 0.05, wet: 0.26 })
    }
  }

  playSkillBurst(style = 'blade') {
    if (!this.ready || this._muted) return
    if (style === 'star') {
      this._playSample('war_drum', { vol: 0.46, rate: 1.08, jitter: 0.03, wet: 0.28 })
      for (let i = 0; i < 3; i++) {
        this._playSample('bow', { vol: 0.46 - i * 0.06, rate: 1.04 + i * 0.05, jitter: 0.04, wet: 0.22, delay: i * 0.06 })
      }
      this._playSample('bell', { vol: 0.32, rate: 1.24, jitter: 0.02, wet: 0.36, delay: 0.04 })
    } else if (style === 'tiger') {
      this._playSample('explosion', { vol: 0.64, rate: 0.82, jitter: 0.04, wet: 0.36, lowpass: 1400 })
      this._playSample('gong', { vol: 0.48, rate: 0.84, jitter: 0.03, wet: 0.42, delay: 0.03 })
    } else if (style === 'whirl') {
      this._playSample('war_drum', { vol: 0.56, rate: 0.88, jitter: 0.04, wet: 0.30 })
      this._playSample('whoosh_1', { vol: 0.60, rate: 0.76, jitter: 0.05, wet: 0.22 })
      this._playSample('whoosh_2', { vol: 0.54, rate: 0.88, jitter: 0.05, wet: 0.22, delay: 0.10 })
    } else if (style === 'shadow') {
      this._playSample('jar_break', { vol: 0.44, rate: 1.12, jitter: 0.05, wet: 0.24 })
      this._playSample('whoosh_3', { vol: 0.50, rate: 1.28, jitter: 0.05, wet: 0.26, delay: 0.03 })
    } else {
      this._playSample('war_drum', { vol: 0.48, rate: 1.02, jitter: 0.04, wet: 0.28 })
      this._playSample('clash_1', { vol: 0.62, rate: 1.06, jitter: 0.04, wet: 0.34 })
      this._playSample('sword_3', { vol: 0.46, rate: 1.14, jitter: 0.05, wet: 0.26, delay: 0.05 })
    }
  }

  // =========================================================================
  // ORGANIC WUXIA UI, PAPER & CEREMONIAL STINGERS (ZERO 8-BIT BEEPS!)
  // =========================================================================

  playDialogueTick() {
    // Clean, serene text flow like 《逸剑风云决》 — no distracting rapid per-character ticking!
  }

  playScrollOpen() {
    if (!this.ready || this._muted) return
    const pk = this._pickVariant(['paper_1', 'paper_2'])
    this._playSample(pk, { vol: 0.24, rate: 1.0, jitter: 0.05, wet: 0.08, bus: this.uiGain, lowpass: 3400 })
  }

  playUiClick() {
    if (!this.ready || this._muted) return
    const nowMs = performance.now()
    if (nowMs - this._lastUiClick < 50) return
    this._lastUiClick = nowMs
    this._playSample('wood_click', { vol: 0.18, rate: 1.06, jitter: 0.05, wet: 0.05, bus: this.uiGain, lowpass: 2400 })
  }

  playOutcomeStinger(kind = 'victory') {
    if (!this.ready || this._muted) return
    if (this.ctx) this._stingerDuckUntil = Math.max(this._stingerDuckUntil, this.ctx.currentTime + 3.2)
    if (kind === 'victory') {
      this._playSample('stinger_victory', { vol: 0.72, rate: 1.0, jitter: 0, wet: 0.22, bus: this.uiGain })
    } else if (kind === 'defeat') {
      this._playSample('stinger_defeat', { vol: 0.72, rate: 1.0, jitter: 0, wet: 0.26, bus: this.uiGain })
    } else {
      this._playSample('stinger_ceremony', { vol: 0.62, rate: 1.0, jitter: 0.02, wet: 0.22, bus: this.uiGain })
    }
  }
}
