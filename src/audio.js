/**
 * 《聚义》宋代武侠声景与物理建模音频引擎 (Zero-Asset Studio WebAudio Engine)
 *
 * 架构：
 *   [BGM Bus] ──┐
 *   [Amb Bus] ──┼──> [Dry Mix] ──────────────────┐
 *   [SFX Bus] ──┼──> [Stereo Snow-Temple Reverb] ├──> [Warm Master EQ] ──> [Limiter] ──> [Master Gain] ──> Destination
 *   [UI  Bus] ──┘
 *
 * 特性：
 * - Karplus-Strong 物理建模古琴/古筝拨弦 + 气声颤音洞箫 + 宋制堂鼓/梆子/编钟/铜锣
 * - 四态自适应动态配乐（标题雪夜 / 梁山暖寨 / 荒野潜行 / 战鼓交锋）无缝切换
 * - 双层呼吸感风雪声场 + 屋内低通闷声 + 真实炭火噼啪火星声
 * - 全套多层拟音战斗与潜行音效（雪地/木板/石板脚步、拉弓放箭、只狼式打铁弹反、碎银叮当、竹简打字）
 */

const AUDIO_PREFS_KEY = 'shuihu_audio_prefs_v1'

// D-centric Wuxia pentatonic scales (harmonically seamless across all 4 moods!)
const SCALE_MINOR_PENTA = [
  146.83, 174.61, 196.00, 220.00, 261.63, // D3 F3 G3 A3 C4
  293.66, 349.23, 392.00, 440.00, 523.25, // D4 F4 G4 A4 C5
  587.33, 698.46,                         // D5 F5
]
const SCALE_MAJOR_PENTA = [
  146.83, 164.81, 185.00, 220.00, 246.94, // D3 E3 F#3 A3 B3
  293.66, 329.63, 369.99, 440.00, 493.88, // D4 E4 F#4 A4 B4
  587.33, 659.25,                         // D5 E5
]

// Curated Song-dynasty melodic phrases (indices into scales; -1 = breath/rest)
const CAMP_PHRASES = [
  [5, 7, 8, 10, 8, 7, 5, -1, 3, 5, 7, 5, 3, -1],
  [8, 10, 11, 10, 8, 7, 5, -1, 6, 7, 8, 7, 5, -1],
  [5, 6, 8, 7, 5, 3, 4, 5, -1, 8, 7, 5, 3, -1],
]
const EXPLORE_PHRASES = [
  [5, -1, 8, -1, 7, 5, -1, -1, 3, -1, 4, 3, 0, -1],
  [10, -1, 9, 8, -1, 7, -1, 5, -1, 3, -1, 5, -1, -1],
  [3, 5, -1, 7, -1, 8, 7, -1, 5, -1, 4, -1, 0, -1],
]
const TITLE_PHRASES = [
  [0, -1, 5, 7, 8, -1, 7, -1, 5, 4, 3, -1, 0, -1],
  [8, -1, 10, 9, 8, -1, 7, 5, -1, 3, 5, -1, 0, -1],
]

export class AudioEngine {
  constructor() {
    this.ctx = null
    this.ready = false
    this._muted = false
    this._bgmEnabled = true
    this._loadPrefs()

    // Buses
    this.masterGain = null
    this.compressor = null
    this.warmEq = null
    this.reverbNode = null
    this.reverbReturn = null
    this.bgmGain = null
    this.ambienceGain = null
    this.sfxGain = null
    this.uiGain = null

    // Noise & physical-model caches
    this.whiteBuffer = null
    this.pinkBuffer = null
    this.brownBuffer = null
    this.pluckCache = new Map()
    this.softClipCurve = null

    // Living Ambience Nodes
    this.windLowFilter = null
    this.windLowGain = null
    this.windHowlFilter = null
    this.windHowlGain = null
    this.windShelterFilter = null
    this.fireRumbleGain = null
    this.fireCrackleAccum = 0
    this.windPhase = Math.random() * 10

    // Adaptive Music State Machine
    this.musicState = 'title' // 'title' | 'camp' | 'raid_explore' | 'raid_combat'
    this.musicStepAccum = 0
    this.musicPhraseIdx = 0
    this.musicNoteIdx = 0
    this.combatStep = 0
    this.combatIntensity = 0 // 0..1 smooth transition
    this.xiaoCooldown = 3.2
    this.bellCooldown = 6.5
    this.droneTimer = 0

    // Throttles & Vitals
    this.heartbeatAccum = 0
    this._lastDialogueTick = 0
    this._lastSearchTick = 0
    this._lastUiHover = 0
  }

  get muted() { return this._muted }
  set muted(val) { this.setMuted(Boolean(val)) }

  get bgmEnabled() { return this._bgmEnabled }
  set bgmEnabled(val) { this.setBgmEnabled(Boolean(val)) }

  _loadPrefs() {
    try {
      const raw = localStorage.getItem(AUDIO_PREFS_KEY)
      if (!raw) return
      const p = JSON.parse(raw)
      if (typeof p.muted === 'boolean') this._muted = p.muted
      if (typeof p.bgmEnabled === 'boolean') this._bgmEnabled = p.bgmEnabled
    } catch { /* ignore */ }
  }

  _savePrefs() {
    try {
      localStorage.setItem(AUDIO_PREFS_KEY, JSON.stringify({
        muted: this._muted,
        bgmEnabled: this._bgmEnabled,
      }))
    } catch { /* ignore */ }
  }

  setMuted(muted) {
    this._muted = Boolean(muted)
    this._savePrefs()
    if (this.ready && this.masterGain && this.ctx) {
      const now = this.ctx.currentTime
      this.masterGain.gain.cancelScheduledValues(now)
      this.masterGain.gain.setTargetAtTime(this._muted ? 0.0001 : 0.92, now, 0.035)
    }
  }

  setBgmEnabled(enabled) {
    this._bgmEnabled = Boolean(enabled)
    this._savePrefs()
    if (this.ready && this.bgmGain && this.ctx) {
      const now = this.ctx.currentTime
      this.bgmGain.gain.cancelScheduledValues(now)
      this.bgmGain.gain.setTargetAtTime(this._bgmEnabled ? 0.42 : 0.0001, now, 0.14)
    }
  }

  setMusicState(state) {
    if (!state || this.musicState === state) return
    const prev = this.musicState
    this.musicState = state
    this.musicNoteIdx = 0
    this.musicStepAccum = 0.25
    if (state === 'raid_combat') {
      this.combatStep = 0
      // Opening war-drum strike when battle erupts!
      if (this.ready && !this._muted && this._bgmEnabled) {
        this._playWarDrum(0.24, 1.0)
      }
    } else if (prev === 'raid_combat' && this.ready && !this._muted && this._bgmEnabled) {
      // Gentle resolving drum tail + quiet breath when battle ends
      this._playWarDrum(0.14, 0.82)
      this.xiaoCooldown = 2.6
    }
  }

  unlock() {
    if (this.ready) {
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {})
      return
    }
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return
    try {
      this.ctx = new AC()
      this.ready = true
      const sr = this.ctx.sampleRate

      // 1. Pre-bake White, Pink (Voss-McCartney warm), and Brown noise buffers (3s loopable)
      const len = Math.floor(sr * 3)
      this.whiteBuffer = this.ctx.createBuffer(1, len, sr)
      this.pinkBuffer = this.ctx.createBuffer(1, len, sr)
      this.brownBuffer = this.ctx.createBuffer(1, len, sr)
      const wD = this.whiteBuffer.getChannelData(0)
      const pD = this.pinkBuffer.getChannelData(0)
      const bD = this.brownBuffer.getChannelData(0)
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, lastBrown = 0
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1
        wD[i] = w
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

      // Soft analog saturation curve for weighty drums/impacts
      const curveN = 256
      this.softClipCurve = new Float32Array(curveN)
      for (let i = 0; i < curveN; i++) {
        const x = (i * 2) / (curveN - 1) - 1
        this.softClipCurve[i] = Math.tanh(x * 1.9)
      }

      // 2. Master Bus Chain: Warm Tilt EQ -> DynamicsCompressor Limiter -> Master Gain -> Destination
      this.masterGain = this.ctx.createGain()
      this.masterGain.gain.value = this._muted ? 0.0001 : 0.92
      this.masterGain.connect(this.ctx.destination)

      this.compressor = this.ctx.createDynamicsCompressor()
      this.compressor.threshold.value = -11
      this.compressor.knee.value = 18
      this.compressor.ratio.value = 4.2
      this.compressor.attack.value = 0.004
      this.compressor.release.value = 0.16
      this.compressor.connect(this.masterGain)

      // Subtle warm Song-cinematic high-shelf rolloff so synthesized highs never sound brittle
      this.warmEq = this.ctx.createBiquadFilter()
      this.warmEq.type = 'highshelf'
      this.warmEq.frequency.value = 5400
      this.warmEq.gain.value = -3.2
      this.warmEq.connect(this.compressor)

      // 3. Stereo Mountain-Temple Convolution Reverb Send
      this.reverbNode = this.ctx.createConvolver()
      this.reverbNode.buffer = this._buildReverbIR(sr, 1.65)
      this.reverbReturn = this.ctx.createGain()
      this.reverbReturn.gain.value = 0.34
      this.reverbNode.connect(this.reverbReturn).connect(this.warmEq)

      // 4. Dedicated Mixing Buses
      this.bgmGain = this.ctx.createGain()
      this.bgmGain.gain.value = this._bgmEnabled ? 0.42 : 0.0001
      this.bgmGain.connect(this.warmEq)
      const bgmRevSend = this.ctx.createGain()
      bgmRevSend.gain.value = 0.52
      this.bgmGain.connect(bgmRevSend).connect(this.reverbNode)

      this.ambienceGain = this.ctx.createGain()
      this.ambienceGain.gain.value = 0.30
      this.ambienceGain.connect(this.warmEq)

      this.sfxGain = this.ctx.createGain()
      this.sfxGain.gain.value = 0.92
      this.sfxGain.connect(this.warmEq)

      this.uiGain = this.ctx.createGain()
      this.uiGain.gain.value = 0.72
      this.uiGain.connect(this.warmEq)

      // 5. Dual-Layer Organic Snow-Wind + Shelter Muffling + Hearth Rumble
      this.windShelterFilter = this.ctx.createBiquadFilter()
      this.windShelterFilter.type = 'lowpass'
      this.windShelterFilter.frequency.value = 2600
      this.windShelterFilter.connect(this.ambienceGain)

      // Layer A: Deep winter mountain air bed (brown noise)
      const windLowSrc = this.ctx.createBufferSource()
      windLowSrc.buffer = this.brownBuffer
      windLowSrc.loop = true
      this.windLowFilter = this.ctx.createBiquadFilter()
      this.windLowFilter.type = 'lowpass'
      this.windLowFilter.frequency.value = 190
      this.windLowGain = this.ctx.createGain()
      this.windLowGain.gain.value = 0.14
      windLowSrc.connect(this.windLowFilter).connect(this.windLowGain).connect(this.windShelterFilter)
      windLowSrc.start()

      // Layer B: Soft whistling snow gusts (pink noise bandpass modulated smoothly)
      const windHowlSrc = this.ctx.createBufferSource()
      windHowlSrc.buffer = this.pinkBuffer
      windHowlSrc.loop = true
      this.windHowlFilter = this.ctx.createBiquadFilter()
      this.windHowlFilter.type = 'bandpass'
      this.windHowlFilter.frequency.value = 390
      this.windHowlFilter.Q.value = 3.2
      this.windHowlGain = this.ctx.createGain()
      this.windHowlGain.gain.value = 0.055
      windHowlSrc.connect(this.windHowlFilter).connect(this.windHowlGain).connect(this.windShelterFilter)
      windHowlSrc.start()

      // Cozy Hearth Low Flame Bed (pink noise lowpass; discrete crackle pops fire procedurally!)
      const fireSrc = this.ctx.createBufferSource()
      fireSrc.buffer = this.pinkBuffer
      fireSrc.loop = true
      const fireLow = this.ctx.createBiquadFilter()
      fireLow.type = 'bandpass'
      fireLow.frequency.value = 260
      fireLow.Q.value = 0.75
      this.fireRumbleGain = this.ctx.createGain()
      this.fireRumbleGain.gain.value = 0.0001
      fireSrc.connect(fireLow).connect(this.fireRumbleGain).connect(this.ambienceGain)
      fireSrc.start()

      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {})
    } catch {
      this.ready = false
    }
  }

  _buildReverbIR(sr, duration = 1.65) {
    const len = Math.floor(sr * duration)
    const ir = this.ctx.createBuffer(2, len, sr)
    const earlyMs = [0.017, 0.031, 0.049, 0.071]
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch)
      let lp = 0
      for (let i = 0; i < len; i++) {
        const t = i / len
        const env = Math.pow(1 - t, 2.85) * 0.48
        const n = Math.random() * 2 - 1
        // Progressive high-frequency absorption for warm wooden hall / snowy valley air
        const alpha = 0.16 + 0.34 * (1 - t)
        lp = lp + alpha * (n - lp)
        d[i] = lp * env
      }
      // Subtle stereo early reflections
      earlyMs.forEach((ms, idx) => {
        const offset = Math.floor((ms + (ch === 1 ? 0.004 : 0)) * sr)
        if (offset < len) d[offset] += (idx % 2 === 0 ? 1 : -1) * (0.28 - idx * 0.05)
      })
    }
    return ir
  }

  // Helper: route a node to dry SFX bus + optional stereo reverb wet amount
  _connectSfx(node, wet = 0.18, bus = null) {
    const targetBus = bus || this.sfxGain
    node.connect(targetBus)
    if (wet > 0.01 && this.reverbNode) {
      const send = this.ctx.createGain()
      send.gain.value = wet
      node.connect(send).connect(this.reverbNode)
    }
  }

  // Helper: Karplus-Strong physical-modeling plucked string (Guqin / Guzheng / Pipa!)
  _getPluckBuffer(freq, duration = 2.1, brightness = 0.52) {
    const key = `${Math.round(freq * 10)}_${Math.round(duration * 10)}_${Math.round(brightness * 10)}`
    if (this.pluckCache.has(key)) return this.pluckCache.get(key)
    const sr = this.ctx.sampleRate
    const len = Math.floor(sr * duration)
    const buf = this.ctx.createBuffer(1, len, sr)
    const out = buf.getChannelData(0)
    const period = Math.max(8, Math.round(sr / Math.max(55, freq)))
    const ring = new Float32Array(period)
    // Silk-string pluck excitation (soft-filtered burst so it sounds organic, never metallic plastic!)
    let prev = 0
    for (let i = 0; i < period; i++) {
      const n = Math.random() * 2 - 1
      prev = prev * (0.55 - brightness * 0.35) + n * (0.45 + brightness * 0.35)
      ring[i] = prev
    }
    // Remove DC offset from seed
    let mean = 0
    for (let i = 0; i < period; i++) mean += ring[i]
    mean /= period
    for (let i = 0; i < period; i++) ring[i] -= mean

    // Frequency-aware natural decay factor
    const decay = Math.min(0.9982, Math.max(0.986, 0.9972 - (freq / 38000)))
    let idx = 0
    const fadeStart = Math.floor(len * 0.82)
    for (let i = 0; i < len; i++) {
      const nextIdx = (idx + 1) % period
      const s = ring[idx]
      const avg = 0.5 * (s + ring[nextIdx])
      ring[idx] = (s * (brightness * 0.25) + avg * (1 - brightness * 0.25)) * decay
      const env = i > fadeStart ? (1 - (i - fadeStart) / (len - fadeStart)) : 1
      // Gentle attack smoothing over first 1.5ms eliminates click
      const atk = i < 64 ? i / 64 : 1
      out[i] = s * env * atk
      idx = nextIdx
    }
    if (this.pluckCache.size > 64) {
      const firstKey = this.pluckCache.keys().next().value
      this.pluckCache.delete(firstKey)
    }
    this.pluckCache.set(key, buf)
    return buf
  }

  _playPluck(freq, vol = 0.18, duration = 2.0, brightness = 0.48, pan = 0, bus = null, delay = 0) {
    if (!this.ready || this._muted) return
    const now = this.ctx.currentTime + delay
    const src = this.ctx.createBufferSource()
    src.buffer = this._getPluckBuffer(freq, duration, brightness)
    // Subtle organic detune (±4 cents)
    src.detune.value = (Math.random() - 0.5) * 8

    const g = this.ctx.createGain()
    g.gain.setValueAtTime(Math.max(0.0001, vol), now)

    const target = bus || this.bgmGain
    if (this.ctx.createStereoPanner && Math.abs(pan) > 0.02) {
      const p = this.ctx.createStereoPanner()
      p.pan.value = Math.max(-0.85, Math.min(0.85, pan))
      src.connect(g).connect(p).connect(target)
    } else {
      src.connect(g).connect(target)
    }
    src.start(now)
    src.stop(now + duration + 0.05)
  }

  // Expressive Song Bamboo Xiao Flute (breath chiff + warm overtones + gentle vibrato)
  _playXiao(freq, vol = 0.095, duration = 2.4, pan = 0.15) {
    if (!this.ready || this._muted || !this._bgmEnabled) return
    const now = this.ctx.currentTime
    const out = this.ctx.createGain()
    out.gain.setValueAtTime(0.0001, now)
    out.gain.linearRampToValueAtTime(vol, now + 0.36)
    out.gain.setValueAtTime(vol * 0.92, now + duration * 0.62)
    out.gain.exponentialRampToValueAtTime(0.0001, now + duration)

    // Delayed expressive breath vibrato
    const vib = this.ctx.createOscillator()
    vib.frequency.value = 5.1 + Math.random() * 0.5
    const vibGain = this.ctx.createGain()
    vibGain.gain.setValueAtTime(0.0001, now)
    vibGain.gain.linearRampToValueAtTime(freq * 0.0085, now + 0.65)
    vib.connect(vibGain)

    const f1 = this.ctx.createOscillator()
    f1.type = 'sine'
    f1.frequency.setValueAtTime(freq * 0.985, now) // classic subtle upward breath scoop
    f1.frequency.exponentialRampToValueAtTime(freq, now + 0.14)
    vibGain.connect(f1.frequency)

    const f2 = this.ctx.createOscillator()
    f2.type = 'triangle'
    f2.frequency.value = freq * 2.0
    const f2g = this.ctx.createGain()
    f2g.gain.value = 0.14

    // Soft bamboo embouchure breath air
    const air = this.ctx.createBufferSource()
    air.buffer = this.pinkBuffer
    air.loop = true
    const airBp = this.ctx.createBiquadFilter()
    airBp.type = 'bandpass'
    airBp.frequency.value = freq * 2.4
    airBp.Q.value = 4.5
    const airG = this.ctx.createGain()
    airG.gain.value = 0.09

    f1.connect(out)
    f2.connect(f2g).connect(out)
    air.connect(airBp).connect(airG).connect(out)

    if (this.ctx.createStereoPanner) {
      const p = this.ctx.createStereoPanner()
      p.pan.value = pan
      out.connect(p).connect(this.bgmGain)
    } else {
      out.connect(this.bgmGain)
    }
    f1.start(now); f2.start(now); air.start(now); vib.start(now)
    f1.stop(now + duration + 0.05); f2.stop(now + duration + 0.05)
    air.stop(now + duration + 0.05); vib.stop(now + duration + 0.05)
  }

  // Deep Song Battlefield War Drum (堂鼓 — membrane pitch drop + leather slap + warm saturation)
  _playWarDrum(vol = 0.24, pitch = 1.0, bus = null, wet = 0.24) {
    if (!this.ready || this._muted) return
    const now = this.ctx.currentTime
    const target = bus || this.bgmGain

    const osc = this.ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(118 * pitch, now)
    osc.frequency.exponentialRampToValueAtTime(46 * pitch, now + 0.24)

    const bodyG = this.ctx.createGain()
    bodyG.gain.setValueAtTime(0.0001, now)
    bodyG.gain.linearRampToValueAtTime(vol, now + 0.007)
    bodyG.gain.exponentialRampToValueAtTime(0.0001, now + 0.42)

    const shaper = this.ctx.createWaveShaper()
    shaper.curve = this.softClipCurve
    osc.connect(shaper).connect(bodyG)
    this._connectSfx(bodyG, wet, target)
    osc.start(now); osc.stop(now + 0.45)

    // Taut leather mallet slap transient
    const slap = this.ctx.createBufferSource()
    slap.buffer = this.pinkBuffer
    const sf = this.ctx.createBiquadFilter()
    sf.type = 'bandpass'
    sf.frequency.value = 460 * pitch
    sf.Q.value = 1.6
    const sg = this.ctx.createGain()
    sg.gain.setValueAtTime(vol * 0.48, now)
    sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.055)
    slap.connect(sf).connect(sg)
    this._connectSfx(sg, wet * 0.6, target)
    slap.start(now); slap.stop(now + 0.065)
  }

  // Crisp Song Wood Clapper (梆子/拍板)
  _playWoodClapper(vol = 0.14, pitch = 1.0, bus = null) {
    if (!this.ready || this._muted) return
    const now = this.ctx.currentTime
    const target = bus || this.bgmGain
    for (const [mult, amp, dur] of [[1.0, 1.0, 0.055], [2.42, 0.55, 0.032]]) {
      const osc = this.ctx.createOscillator()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(790 * pitch * mult, now)
      osc.frequency.exponentialRampToValueAtTime(640 * pitch * mult, now + dur)
      const g = this.ctx.createGain()
      g.gain.setValueAtTime(vol * amp, now)
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur)
      osc.connect(g)
      this._connectSfx(g, 0.15, target)
      osc.start(now); osc.stop(now + dur + 0.01)
    }
  }

  // Distant Song Mountain Temple Bronze Bell (寒山远钟)
  _playTempleBell(vol = 0.11, baseFreq = 146.83) {
    if (!this.ready || this._muted || !this._bgmEnabled) return
    const now = this.ctx.currentTime
    const partials = [
      [1.0, 1.0, 3.6],
      [2.0, 0.45, 2.5],
      [2.76, 0.28, 1.8],
      [4.12, 0.14, 1.1],
    ]
    for (const [m, amp, dur] of partials) {
      const o = this.ctx.createOscillator()
      o.type = 'sine'
      o.frequency.value = baseFreq * m
      const g = this.ctx.createGain()
      g.gain.setValueAtTime(0.0001, now)
      g.gain.linearRampToValueAtTime(vol * amp, now + 0.018)
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur)
      o.connect(g).connect(this.bgmGain)
      o.start(now); o.stop(now + dur + 0.05)
    }
  }

  // Discrete Wood-Ember Hearth Crackle Pop
  _playEmberCrackle(intensity = 0.5) {
    if (!this.ready || this._muted) return
    const now = this.ctx.currentTime
    const src = this.ctx.createBufferSource()
    src.buffer = this.whiteBuffer
    const offset = Math.random() * 2.5
    const bp = this.ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = 1800 + Math.random() * 2600
    bp.Q.value = 2.8 + Math.random() * 2.2
    const g = this.ctx.createGain()
    const v = (0.025 + Math.random() * 0.05) * intensity
    const dur = 0.014 + Math.random() * 0.024
    g.gain.setValueAtTime(v, now)
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur)
    src.connect(bp).connect(g).connect(this.ambienceGain)
    src.start(now, offset, dur + 0.01)
  }

  // Adaptive Procedural Song-Dynasty Soundtrack Stepper (called cleanly from updateSpatial)
  _updateMusic(dt) {
    if (!this._bgmEnabled || this._muted || document.hidden) return
    const mode = this.musicState
    const targetCombat = mode === 'raid_combat' ? 1 : 0
    this.combatIntensity += (targetCombat - this.combatIntensity) * Math.min(1, dt * 1.8)

    this.musicStepAccum -= dt
    this.xiaoCooldown -= dt
    this.bellCooldown -= dt

    if (mode === 'raid_combat') {
      // 126 BPM driving Wuxia combat rhythm (eighth-note grid = 0.238s)
      if (this.musicStepAccum <= 0) {
        this.musicStepAccum = 0.238
        const s = this.combatStep % 16
        // Driving Song War Drum pattern
        if (s === 0 || s === 6 || s === 10) this._playWarDrum(s === 0 ? 0.24 : 0.17, s === 0 ? 1.0 : 1.08)
        if (s === 14) this._playWarDrum(0.14, 1.18)
        // Sharp bamboo clapper syncopation
        if (s === 4 || s === 12 || s === 15) this._playWoodClapper(s === 15 ? 0.09 : 0.12, s === 12 ? 1.08 : 0.96)
        // Urgent plucked Pipa/Guzheng minor-pentatonic ostinato
        const ost = [0, 3, 5, 3, 0, 4, 5, 7, 0, 3, 5, 8, 7, 5, 4, 3]
        const noteIdx = ost[s]
        if (s % 2 === 0 || s === 7 || s === 11 || s === 15) {
          const f = SCALE_MINOR_PENTA[noteIdx]
          this._playPluck(f, s % 4 === 0 ? 0.17 : 0.11, 0.95, 0.68, (s % 2 === 0 ? -0.22 : 0.22))
        }
        // Heroic high accent every bar
        if (s === 0 || s === 8) {
          const hi = s === 0 ? SCALE_MINOR_PENTA[8] : SCALE_MINOR_PENTA[7 + (Math.floor(this.combatStep / 16) % 3)]
          this._playPluck(hi, 0.12, 1.35, 0.62, 0.12)
        }
        this.combatStep++
      }
      return
    }

    // Tranquil / Atmospheric Plucked Guqin & Xiao Modes ('title' | 'camp' | 'raid_explore')
    const isCamp = mode === 'camp'
    const isTitle = mode === 'title'
    const scale = isCamp ? SCALE_MAJOR_PENTA : SCALE_MINOR_PENTA
    const phrases = isCamp ? CAMP_PHRASES : isTitle ? TITLE_PHRASES : EXPLORE_PHRASES
    const stepInterval = isCamp ? 0.56 : isTitle ? 0.78 : 0.98

    if (this.musicStepAccum <= 0) {
      this.musicStepAccum = stepInterval * (0.94 + Math.random() * 0.12)
      const phrase = phrases[this.musicPhraseIdx % phrases.length]
      const idx = phrase[this.musicNoteIdx % phrase.length]
      if (idx >= 0) {
        const freq = scale[idx]
        const vol = isCamp ? 0.17 : isTitle ? 0.16 : 0.12
        const pan = ((idx - 5) / 8) * 0.42
        this._playPluck(freq, vol, isCamp ? 2.1 : 2.5, isCamp ? 0.54 : 0.42, pan)
        // Warm low drone fifth on bar downbeats
        if (this.musicNoteIdx === 0 || this.musicNoteIdx === 8) {
          this._playPluck(scale[0], vol * 0.75, 2.8, 0.32, -0.25, this.bgmGain, 0.04)
        }
        // Occasional gentle Guzheng grace-note roll in Camp
        if (isCamp && this.musicNoteIdx === 0 && Math.random() < 0.55) {
          this._playPluck(scale[3], 0.09, 1.7, 0.48, -0.1, this.bgmGain, 0.12)
        }
      }
      this.musicNoteIdx++
      if (this.musicNoteIdx >= phrase.length) {
        this.musicNoteIdx = 0
        this.musicPhraseIdx = (this.musicPhraseIdx + 1 + (Math.random() < 0.35 ? 1 : 0)) % phrases.length
        // Natural phrase breathing pause
        this.musicStepAccum += isCamp ? 1.15 : isTitle ? 1.6 : 2.8
      }
    }

    // Haunting / Tranquil Bamboo Xiao counter-melody
    if (this.xiaoCooldown <= 0) {
      this.xiaoCooldown = isCamp ? (7.5 + Math.random() * 5.0) : isTitle ? (8.5 + Math.random() * 5.5) : (12.0 + Math.random() * 8.0)
      const xiaoChoices = isCamp ? [5, 7, 8, 10] : [5, 7, 8, 9]
      const pick = xiaoChoices[Math.floor(Math.random() * xiaoChoices.length)]
      this._playXiao(scale[pick], isCamp ? 0.085 : 0.072, isCamp ? 2.6 : 3.0, (Math.random() - 0.5) * 0.5)
    }

    // Distant Cold Temple Bell on Title & Snowy Exploration
    if (!isCamp && this.bellCooldown <= 0) {
      this.bellCooldown = isTitle ? (15.0 + Math.random() * 7.0) : (26.0 + Math.random() * 14.0)
      this._playTempleBell(isTitle ? 0.10 : 0.065, 146.83)
    }
  }

  updateSpatial(dt, heroPos, hearths, snowIntensity = 0.4, inShelter = false, lowVital = false, criticalVital = false, opts = {}) {
    if (!this.ready) return
    const safeDt = Math.min(0.1, Math.max(0.001, dt || 0.016))
    const now = this.ctx.currentTime

    // Optional live music state sync from game loop
    if (opts && opts.musicState) {
      this.setMusicState(opts.musicState)
    }

    if (this._muted) return

    // 1. Living Breathing Wind Gusts + Smooth Indoor Shelter Muffling
    this.windPhase += safeDt * (0.42 + snowIntensity * 0.45)
    const gust = 0.5 + 0.5 * Math.sin(this.windPhase) * Math.cos(this.windPhase * 0.37)
    const isUrban = Boolean(opts && opts.isUrban)
    const baseWind = (isUrban ? 0.045 : 0.075) + snowIntensity * (isUrban ? 0.11 : 0.18)
    const shelterMult = inShelter ? 0.36 : 1.0

    this.windLowGain.gain.setTargetAtTime(baseWind * (0.8 + gust * 0.42) * shelterMult, now, 0.28)
    this.windHowlGain.gain.setTargetAtTime(baseWind * (0.34 + gust * 0.65) * (inShelter ? 0.22 : 0.85), now, 0.32)
    this.windHowlFilter.frequency.setTargetAtTime(300 + snowIntensity * 220 + gust * 240, now, 0.35)
    this.windShelterFilter.frequency.setTargetAtTime(inShelter ? 440 : 2800, now, 0.24)

    // 2. Hearth Warmth Rumble + Authentic Wood-Ember Crackles
    let minFire = 999
    if (hearths && heroPos) {
      for (const h of hearths) {
        if (h.lit === false) continue
        const d = Math.hypot(heroPos.x - h.x, heroPos.z - h.z)
        if (d < minFire) minFire = d
      }
    }
    const fireProx = Math.max(0, 1 - minFire / 14)
    this.fireRumbleGain.gain.setTargetAtTime(Math.max(0.0001, fireProx * fireProx * 0.36), now, 0.16)
    if (fireProx > 0.08) {
      this.fireCrackleAccum -= safeDt * (1.2 + fireProx * 5.2)
      if (this.fireCrackleAccum <= 0) {
        this.fireCrackleAccum = 0.22 + Math.random() * 0.65
        this._playEmberCrackle(fireProx)
      }
    }

    // 3. Adaptive Song-Dynasty Soundtrack
    this._updateMusic(safeDt)

    // 4. Visceral Low-Health / Frostbite Heartbeat
    if (lowVital || criticalVital) {
      this.heartbeatAccum += safeDt
      const interval = criticalVital ? 0.56 : 0.88
      if (this.heartbeatAccum >= interval) {
        this.heartbeatAccum = 0
        this._playHeartbeat(criticalVital ? 0.24 : 0.14)
      }
    }
  }

  _playHeartbeat(vol = 0.14) {
    if (!this.ready || this._muted) return
    const now = this.ctx.currentTime
    for (const [off, amp, f0] of [[0, vol, 68], [0.16, vol * 0.72, 58]]) {
      const osc = this.ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(f0, now + off)
      osc.frequency.exponentialRampToValueAtTime(30, now + off + 0.12)
      const g = this.ctx.createGain()
      g.gain.setValueAtTime(0.0001, now + off)
      g.gain.linearRampToValueAtTime(amp, now + off + 0.014)
      g.gain.exponentialRampToValueAtTime(0.0001, now + off + 0.15)
      osc.connect(g).connect(this.sfxGain)
      osc.start(now + off); osc.stop(now + off + 0.17)
    }
  }

  // =========================================================================
  // COMBAT, STEALTH & MOVEMENT FOLEY SFX (Layered Acoustic Synthesis!)
  // =========================================================================

  // Realistic Crunchy Snow / Wooden Floor / Cobblestone Boot Footsteps
  playFootstep(stealth = false, surface = 'snow') {
    if (!this.ready || this._muted) return
    const now = this.ctx.currentTime
    const jitter = 0.88 + Math.random() * 0.24
    const volScale = stealth ? 0.44 : 1.0

    // Sub boot heel thud
    const thud = this.ctx.createOscillator()
    thud.type = 'sine'
    thud.frequency.setValueAtTime((surface === 'wood' ? 115 : surface === 'stone' ? 140 : 88) * jitter, now)
    thud.frequency.exponentialRampToValueAtTime(38, now + 0.055)
    const tg = this.ctx.createGain()
    tg.gain.setValueAtTime(0.045 * volScale, now)
    tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.06)
    thud.connect(tg).connect(this.sfxGain)
    thud.start(now); thud.stop(now + 0.07)

    // Surface texture crunch (snow crystals / wood tap / stone grit)
    const src = this.ctx.createBufferSource()
    src.buffer = this.pinkBuffer
    const offset = Math.random() * 2.2
    const f = this.ctx.createBiquadFilter()
    if (surface === 'wood') {
      f.type = 'bandpass'; f.frequency.value = 340 * jitter; f.Q.value = 2.4
    } else if (surface === 'stone') {
      f.type = 'bandpass'; f.frequency.value = 1450 * jitter; f.Q.value = 2.0
    } else {
      // Crisp wintry snow-compression crunch!
      f.type = 'bandpass'; f.frequency.value = (stealth ? 620 : 1280) * jitter; f.Q.value = 1.15
    }
    const g = this.ctx.createGain()
    const dur = surface === 'snow' ? 0.095 : 0.055
    g.gain.setValueAtTime(0.0001, now)
    g.gain.linearRampToValueAtTime((surface === 'snow' ? 0.085 : 0.065) * volScale, now + 0.014)
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur)
    src.connect(f).connect(g).connect(this.sfxGain)
    src.start(now, offset, dur + 0.015)
  }

  // Layered Weapon Air-Shear Whoosh (dual-band pink wind + steel edge whistle)
  playWhoosh(pitch = 1.0) {
    if (!this.ready || this._muted) return
    const now = this.ctx.currentTime
    const p = pitch * (0.94 + Math.random() * 0.12)

    // Warm air-body rip
    const src = this.ctx.createBufferSource()
    src.buffer = this.pinkBuffer
    const bp = this.ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.setValueAtTime(980 * p, now)
    bp.frequency.exponentialRampToValueAtTime(210 * p, now + 0.21)
    bp.Q.value = 1.35
    const g = this.ctx.createGain()
    g.gain.setValueAtTime(0.0001, now)
    g.gain.linearRampToValueAtTime(0.24, now + 0.032)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22)
    src.connect(bp).connect(g)
    this._connectSfx(g, 0.14)
    src.start(now, Math.random() * 2.0, 0.24)

    // High steel blade-edge air whistle
    const hi = this.ctx.createBufferSource()
    hi.buffer = this.whiteBuffer
    const hp = this.ctx.createBiquadFilter()
    hp.type = 'bandpass'
    hp.frequency.setValueAtTime(2800 * p, now)
    hp.frequency.exponentialRampToValueAtTime(1100 * p, now + 0.16)
    hp.Q.value = 3.2
    const hg = this.ctx.createGain()
    hg.gain.setValueAtTime(0.0001, now)
    hg.gain.linearRampToValueAtTime(0.065, now + 0.022)
    hg.gain.exponentialRampToValueAtTime(0.0001, now + 0.17)
    hi.connect(hp).connect(hg)
    this._connectSfx(hg, 0.12)
    hi.start(now, Math.random() * 2.0, 0.19)
  }

  // Authentic Bowstring Twang + Feathered Crossbow Bolt Zip!
  playBowShot() {
    if (!this.ready || this._muted) return
    const now = this.ctx.currentTime
    const jitter = 0.94 + Math.random() * 0.12
    // Sinew bowstring twang via Karplus-Strong
    this._playPluck(152 * jitter, 0.20, 0.34, 0.62, 0, this.sfxGain)
    // Sharp whistling arrow zip
    const src = this.ctx.createBufferSource()
    src.buffer = this.whiteBuffer
    const bp = this.ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.setValueAtTime(3400 * jitter, now)
    bp.frequency.exponentialRampToValueAtTime(980 * jitter, now + 0.14)
    bp.Q.value = 4.2
    const g = this.ctx.createGain()
    g.gain.setValueAtTime(0.0001, now)
    g.gain.linearRampToValueAtTime(0.16, now + 0.015)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.15)
    src.connect(bp).connect(g)
    this._connectSfx(g, 0.18)
    src.start(now, Math.random() * 2.0, 0.17)
  }

  // 3-Layer Crunchy Martial Impact (Sub punch + Leather/Armor crunch + Steel bite)
  playImpact(pitch = 1.0) {
    if (!this.ready || this._muted) return
    const now = this.ctx.currentTime
    const p = pitch * (0.94 + Math.random() * 0.12)

    // 1. Saturated sub-chest thump
    const osc = this.ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(155 * p, now)
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.14)
    const shaper = this.ctx.createWaveShaper()
    shaper.curve = this.softClipCurve
    const g = this.ctx.createGain()
    g.gain.setValueAtTime(0.32, now)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.17)
    osc.connect(shaper).connect(g)
    this._connectSfx(g, 0.14)
    osc.start(now); osc.stop(now + 0.19)

    // 2. Armor / flesh crunch burst
    const src = this.ctx.createBufferSource()
    src.buffer = this.pinkBuffer
    const bp = this.ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.setValueAtTime(1120 * p, now)
    bp.frequency.exponentialRampToValueAtTime(360 * p, now + 0.09)
    bp.Q.value = 1.3
    const ng = this.ctx.createGain()
    ng.gain.setValueAtTime(0.24, now)
    ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.10)
    src.connect(bp).connect(ng)
    this._connectSfx(ng, 0.12)
    src.start(now, Math.random() * 2.0, 0.12)

    // 3. Sharp blade-cut transient click
    const bite = this.ctx.createBufferSource()
    bite.buffer = this.whiteBuffer
    const hp = this.ctx.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = 2600
    const bg = this.ctx.createGain()
    bg.gain.setValueAtTime(0.11, now)
    bg.gain.exponentialRampToValueAtTime(0.0001, now + 0.032)
    bite.connect(hp).connect(bg).connect(this.sfxGain)
    bite.start(now, Math.random() * 2.0, 0.04)
  }

  // Real Forged Steel-on-Steel Clash (FM inharmonic partials + spark burst — ZERO square beep!)
  playClang() {
    if (!this.ready || this._muted) return
    const now = this.ctx.currentTime
    const jitter = 0.94 + Math.random() * 0.12
    const partials = [
      [1120 * jitter, 0.095, 0.24],
      [1785 * jitter, 0.075, 0.19],
      [2690 * jitter, 0.055, 0.14],
      [3940 * jitter, 0.035, 0.09],
    ]
    for (const [freq, amp, dur] of partials) {
      const o = this.ctx.createOscillator()
      o.type = 'sine'
      o.frequency.setValueAtTime(freq, now)
      o.frequency.exponentialRampToValueAtTime(freq * 0.985, now + dur)
      const g = this.ctx.createGain()
      g.gain.setValueAtTime(0.0001, now)
      g.gain.linearRampToValueAtTime(amp, now + 0.003)
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur)
      o.connect(g)
      this._connectSfx(g, 0.28)
      o.start(now); o.stop(now + dur + 0.02)
    }
    // Crisp metal spark impact burst
    const sp = this.ctx.createBufferSource()
    sp.buffer = this.whiteBuffer
    const hp = this.ctx.createBiquadFilter()
    hp.type = 'bandpass'; hp.frequency.value = 3600; hp.Q.value = 1.6
    const sg = this.ctx.createGain()
    sg.gain.setValueAtTime(0.16, now)
    sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.045)
    sp.connect(hp).connect(sg)
    this._connectSfx(sg, 0.22)
    sp.start(now, Math.random() * 2.0, 0.055)
  }

  // Unforgettable Sekiro-style Song-Steel Perfect Parry Resonance!
  playParry() {
    if (!this.ready || this._muted) return
    const now = this.ctx.currentTime
    // 1. Shockwave low punch
    this._playWarDrum(0.20, 1.35, this.sfxGain, 0.22)

    // 2. Singing forged-blade harmonic ring (rich beating steel overtones + long reverb!)
    const ring = [
      [1174.66, 0.13, 0.56], // D6
      [1181.20, 0.08, 0.52], // subtle chorus beating!
      [1760.00, 0.11, 0.48], // A6
      [2637.02, 0.075, 0.36],
      [3520.00, 0.045, 0.24],
    ]
    for (const [freq, amp, dur] of ring) {
      const o = this.ctx.createOscillator()
      o.type = 'sine'
      o.frequency.setValueAtTime(freq * 1.01, now)
      o.frequency.exponentialRampToValueAtTime(freq, now + 0.04)
      const g = this.ctx.createGain()
      g.gain.setValueAtTime(0.0001, now)
      g.gain.linearRampToValueAtTime(amp, now + 0.004)
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur)
      o.connect(g)
      this._connectSfx(g, 0.48)
      o.start(now); o.stop(now + dur + 0.04)
    }

    // 3. Sharp golden spark flash
    const sp = this.ctx.createBufferSource()
    sp.buffer = this.whiteBuffer
    const hp = this.ctx.createBiquadFilter()
    hp.type = 'highpass'; hp.frequency.value = 3200
    const sg = this.ctx.createGain()
    sg.gain.setValueAtTime(0.18, now)
    sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.065)
    sp.connect(hp).connect(sg)
    this._connectSfx(sg, 0.30)
    sp.start(now, Math.random() * 2.0, 0.08)
  }

  // Razor-Crisp Blade Glint / Archer Lock Flash (distinct normal vs heavy ominous!)
  playTelegraphGlint(heavy = false) {
    if (!this.ready || this._muted) return
    const now = this.ctx.currentTime
    const freqs = heavy ? [622, 932, 1396] : [1318.5, 1975.5]
    freqs.forEach((f, idx) => {
      const o = this.ctx.createOscillator()
      o.type = 'sine'
      o.frequency.setValueAtTime(f * 0.92, now + idx * 0.014)
      o.frequency.exponentialRampToValueAtTime(f * 1.12, now + 0.14 + idx * 0.014)
      const g = this.ctx.createGain()
      g.gain.setValueAtTime(0.0001, now + idx * 0.014)
      g.gain.linearRampToValueAtTime(heavy ? 0.09 : 0.07, now + 0.018 + idx * 0.014)
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.21 + idx * 0.014)
      o.connect(g)
      this._connectSfx(g, 0.32)
      o.start(now + idx * 0.014); o.stop(now + 0.24 + idx * 0.014)
    })
    if (heavy) {
      this._playWarDrum(0.20, 0.86, this.sfxGain, 0.28)
    }
  }

  // Authentic Wuxia Stealth Alert ('?' taut Guqin pluck -> '!' urgent drum + metallic stab!)
  playAlert(full = false) {
    if (!this.ready || this._muted) return
    if (!full) {
      // '?' Suspicious: soft bamboo clapper + questioning upward Guqin minor pluck
      this._playWoodClapper(0.09, 0.92, this.sfxGain)
      this._playPluck(349.23, 0.13, 0.55, 0.56, 0, this.sfxGain, 0.02)
      return
    }
    // '!' Full Combat Alert: decisive war-drum thump + sharp taut double-pluck sting!
    this._playWarDrum(0.22, 1.12, this.sfxGain, 0.26)
    this._playPluck(440.0, 0.16, 0.65, 0.72, -0.15, this.sfxGain, 0.0)
    this._playPluck(587.33, 0.15, 0.72, 0.74, 0.15, this.sfxGain, 0.055)
  }

  // Relieving Stealth Disengage Cue (已甩脱追兵!)
  playDisengage() {
    if (!this.ready || this._muted) return
    this._playPluck(440.0, 0.11, 0.9, 0.42, -0.1, this.sfxGain, 0.0)
    this._playPluck(293.66, 0.12, 1.25, 0.38, 0.1, this.sfxGain, 0.10)
  }

  // Enemy Defeated Finality Thud
  playEnemyDown() {
    if (!this.ready || this._muted) return
    const now = this.ctx.currentTime
    const osc = this.ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(92, now)
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.22)
    const g = this.ctx.createGain()
    g.gain.setValueAtTime(0.18, now)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.24)
    osc.connect(g)
    this._connectSfx(g, 0.18)
    osc.start(now); osc.stop(now + 0.26)
  }

  // Clinking Silver Ingots & Cloth Pouch Rustle (碎银入囊!)
  playLoot() {
    if (!this.ready || this._muted) return
    const now = this.ctx.currentTime
    const clinks = [
      [2960, 0.0, 0.07, 0.16],
      [3840, 0.045, 0.065, 0.18],
      [4980, 0.09, 0.05, 0.20],
    ]
    for (const [f, off, amp, dur] of clinks) {
      const o = this.ctx.createOscillator()
      o.type = 'sine'
      o.frequency.value = f * (0.96 + Math.random() * 0.08)
      const g = this.ctx.createGain()
      g.gain.setValueAtTime(0.0001, now + off)
      g.gain.linearRampToValueAtTime(amp, now + off + 0.005)
      g.gain.exponentialRampToValueAtTime(0.0001, now + off + dur)
      o.connect(g)
      this._connectSfx(g, 0.24, this.uiGain)
      o.start(now + off); o.stop(now + off + dur + 0.02)
    }
    // Soft leather pouch rustle
    const src = this.ctx.createBufferSource()
    src.buffer = this.pinkBuffer
    const bp = this.ctx.createBiquadFilter()
    bp.type = 'bandpass'; bp.frequency.value = 950; bp.Q.value = 1.1
    const ng = this.ctx.createGain()
    ng.gain.setValueAtTime(0.06, now)
    ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.11)
    src.connect(bp).connect(ng).connect(this.uiGain)
    src.start(now, Math.random() * 2.0, 0.12)
  }

  // Warm Wooden Crate Latch / Brass Wheel Tick (throttled cleanly!)
  playSearchTick() {
    if (!this.ready || this._muted) return
    const nowMs = performance.now()
    if (nowMs - this._lastSearchTick < 36) return
    this._lastSearchTick = nowMs

    const now = this.ctx.currentTime
    const jitter = 0.92 + Math.random() * 0.16
    // Tactile bamboo/brass click
    const o = this.ctx.createOscillator()
    o.type = 'triangle'
    o.frequency.setValueAtTime(520 * jitter, now)
    o.frequency.exponentialRampToValueAtTime(240 * jitter, now + 0.035)
    const g = this.ctx.createGain()
    g.gain.setValueAtTime(0.065, now)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.042)
    o.connect(g).connect(this.uiGain)
    o.start(now); o.stop(now + 0.05)

    // Subtle paper/wood rustle
    const src = this.ctx.createBufferSource()
    src.buffer = this.pinkBuffer
    const bp = this.ctx.createBiquadFilter()
    bp.type = 'bandpass'; bp.frequency.value = 1300 * jitter; bp.Q.value = 1.8
    const ng = this.ctx.createGain()
    ng.gain.setValueAtTime(0.042, now)
    ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.06)
    src.connect(bp).connect(ng).connect(this.uiGain)
    src.start(now, Math.random() * 2.0, 0.07)
  }

  // Warm Wine Gulp / Salve Bandage Consume
  playConsume() {
    if (!this.ready || this._muted) return
    const now = this.ctx.currentTime
    // Two organic liquid-gourd gulps + soft warm harmonic restore glow
    for (const [off, f0, f1] of [[0, 220, 380], [0.13, 260, 440]]) {
      const o = this.ctx.createOscillator()
      o.type = 'sine'
      o.frequency.setValueAtTime(f0, now + off)
      o.frequency.exponentialRampToValueAtTime(f1, now + off + 0.085)
      const g = this.ctx.createGain()
      g.gain.setValueAtTime(0.0001, now + off)
      g.gain.linearRampToValueAtTime(0.095, now + off + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, now + off + 0.11)
      o.connect(g).connect(this.sfxGain)
      o.start(now + off); o.stop(now + off + 0.12)
    }
    this._playPluck(587.33, 0.08, 0.9, 0.45, 0, this.uiGain, 0.16)
  }

  // Resonant Song Battlefield War Drum Pulse
  playDrumPulse() {
    this._playWarDrum(0.28, 0.96, this.sfxGain, 0.34)
  }

  // Multi-Shard Ceramic Oil Jar Shatter!
  playJarBreak() {
    if (!this.ready || this._muted) return
    const now = this.ctx.currentTime
    // Initial hollow clay smash
    const smash = this.ctx.createBufferSource()
    smash.buffer = this.pinkBuffer
    const bp = this.ctx.createBiquadFilter()
    bp.type = 'bandpass'; bp.frequency.value = 1850; bp.Q.value = 1.0
    const sg = this.ctx.createGain()
    sg.gain.setValueAtTime(0.26, now)
    sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.18)
    smash.connect(bp).connect(sg)
    this._connectSfx(sg, 0.22)
    smash.start(now, Math.random() * 2.0, 0.20)

    // 5 staggered ceramic shard tinkles
    for (let i = 0; i < 5; i++) {
      const off = 0.015 + i * 0.028 + Math.random() * 0.02
      const o = this.ctx.createOscillator()
      o.type = 'triangle'
      o.frequency.value = 2200 + Math.random() * 3400
      const g = this.ctx.createGain()
      g.gain.setValueAtTime(0.055 * (1 - i * 0.12), now + off)
      g.gain.exponentialRampToValueAtTime(0.0001, now + off + 0.075)
      o.connect(g)
      this._connectSfx(g, 0.26)
      o.start(now + off); o.stop(now + off + 0.09)
    }
  }

  // Authentic Bronze Song Street Alarm Gong (鸣锣告官 — characteristic upward bronze pitch bloom!)
  playGongAlarm() {
    if (!this.ready || this._muted) return
    const now = this.ctx.currentTime
    const partials = [
      [285, 0.20, 1.35],
      [412, 0.15, 1.15],
      [624, 0.11, 0.92],
      [948, 0.075, 0.68],
      [1490, 0.045, 0.44],
    ]
    for (const [freq, amp, dur] of partials) {
      const o = this.ctx.createOscillator()
      o.type = 'sine'
      // Real bronze gongs bend slightly UP right after strike then settle down!
      o.frequency.setValueAtTime(freq * 0.97, now)
      o.frequency.linearRampToValueAtTime(freq * 1.025, now + 0.09)
      o.frequency.exponentialRampToValueAtTime(freq * 0.96, now + dur)
      const g = this.ctx.createGain()
      g.gain.setValueAtTime(0.0001, now)
      g.gain.linearRampToValueAtTime(amp, now + 0.018)
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur)
      o.connect(g)
      this._connectSfx(g, 0.50)
      o.start(now); o.stop(now + dur + 0.04)
    }
    // Mallet crash burst
    const src = this.ctx.createBufferSource()
    src.buffer = this.pinkBuffer
    const bp = this.ctx.createBiquadFilter()
    bp.type = 'bandpass'; bp.frequency.value = 1600; bp.Q.value = 1.2
    const ng = this.ctx.createGain()
    ng.gain.setValueAtTime(0.18, now)
    ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.14)
    src.connect(bp).connect(ng)
    this._connectSfx(ng, 0.35)
    src.start(now, Math.random() * 2.0, 0.16)
  }

  // Panicked Street Watchman Wooden Rattle + Commotion (replaced cartoon sawtooth kazoo!)
  playPanicVoice() {
    if (!this.ready || this._muted) return
    // Urgent triple bamboo-clapper rattle (惊慌梆子连敲!)
    this._playWoodClapper(0.13, 1.22, this.sfxGain)
    setTimeout(() => this._playWoodClapper(0.11, 1.32, this.sfxGain), 85)
    setTimeout(() => this._playWoodClapper(0.09, 1.18, this.sfxGain), 170)
  }

  // Authentic Guzheng + Bronze Chime Pentatonic Flourish (里程碑 / 解锁 / 招贤 / 升级!)
  playChime(baseFreq = 523.25) {
    if (!this.ready || this._muted) return
    // Pentatonic major flourish: 1 -> 5/4 (major 3rd) -> 3/2 (5th) -> 2 (octave shimmer)
    const notes = [baseFreq * 0.5, baseFreq, baseFreq * 1.25, baseFreq * 1.5]
    notes.forEach((f, idx) => {
      const delay = idx * 0.068
      this._playPluck(f, idx === 0 ? 0.12 : 0.14, 1.55, 0.58, (idx - 1.5) * 0.18, this.uiGain, delay)
      // Subtle warm bronze bell overtone shimmer
      const now = this.ctx.currentTime + delay
      const o = this.ctx.createOscillator()
      o.type = 'sine'
      o.frequency.value = f * 2.0
      const g = this.ctx.createGain()
      g.gain.setValueAtTime(0.0001, now)
      g.gain.linearRampToValueAtTime(0.032, now + 0.015)
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.65)
      o.connect(g)
      this._connectSfx(g, 0.42, this.uiGain)
      o.start(now); o.stop(now + 0.68)
    })
  }

  // =========================================================================
  // HERO SIGNATURE MARTIAL ARTS SFX (6 Distinct Water Margin Hero Styles!)
  // =========================================================================

  playSkillWindup(style = 'blade') {
    if (!this.ready || this._muted) return
    const now = this.ctx.currentTime
    if (style === 'star') {
      // Hua Rong: shimmering twin bow-tension harmonics
      this._playPluck(587.33, 0.14, 0.65, 0.72, -0.2, this.sfxGain)
      this._playPluck(880.00, 0.13, 0.65, 0.75, 0.2, this.sfxGain, 0.05)
    } else if (style === 'tiger') {
      // Wu Song: deep gathering breath + low war drum swell
      this._playWarDrum(0.20, 0.78, this.sfxGain, 0.25)
    } else if (style === 'shadow') {
      // Shi Qian: silky smoke-cloth rush
      this.playWhoosh(1.45)
    } else {
      // Lin Chong / Shi Xiu / Li Kui: crisp steel draw resonance
      this.playTelegraphGlint(style === 'whirl')
    }
    // Subtle qi-gathering air inhale
    const src = this.ctx.createBufferSource()
    src.buffer = this.pinkBuffer
    const bp = this.ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.setValueAtTime(320, now)
    bp.frequency.exponentialRampToValueAtTime(1450, now + 0.17)
    bp.Q.value = 2.0
    const g = this.ctx.createGain()
    g.gain.setValueAtTime(0.0001, now)
    g.gain.linearRampToValueAtTime(0.11, now + 0.13)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.19)
    src.connect(bp).connect(g)
    this._connectSfx(g, 0.22)
    src.start(now, Math.random() * 2.0, 0.21)
  }

  playSkillBurst(style = 'blade') {
    if (!this.ready || this._muted) return
    const now = this.ctx.currentTime

    // 1. Saturated sub-bass kinetic impact
    this._playWarDrum(style === 'tiger' || style === 'whirl' ? 0.34 : 0.26, style === 'tiger' ? 0.78 : 1.04, this.sfxGain, 0.35)

    // 2. Sculpted stylized noise sweep
    const src = this.ctx.createBufferSource()
    src.buffer = this.pinkBuffer
    const bp = this.ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.setValueAtTime(
      style === 'star' ? 2400 : style === 'shadow' ? 1600 : style === 'tiger' ? 620 : 1280,
      now,
    )
    bp.frequency.exponentialRampToValueAtTime(style === 'star' ? 580 : 190, now + 0.36)
    bp.Q.value = style === 'star' ? 2.6 : 1.15
    const ng = this.ctx.createGain()
    ng.gain.setValueAtTime(0.0001, now)
    ng.gain.linearRampToValueAtTime(0.28, now + 0.024)
    ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.38)
    src.connect(bp).connect(ng)
    this._connectSfx(ng, 0.32)
    src.start(now, Math.random() * 2.0, 0.40)

    // 3. Signature Hero Harmonic Layer
    if (style === 'star') {
      // Hua Rong: rapid whistling volley + silver bow harmonic chord
      for (let i = 0; i < 4; i++) {
        setTimeout(() => this.playBowShot(), i * 48)
      }
      ;[587.33, 880.0, 1174.66].forEach((f, idx) => {
        this._playPluck(f, 0.13, 1.1, 0.72, (idx - 1) * 0.3, this.sfxGain, idx * 0.03)
      })
    } else if (style === 'tiger') {
      // Wu Song: resonant bronze gong shockwave + fierce low growl sweep!
      const roar = this.ctx.createOscillator()
      roar.type = 'sawtooth'
      roar.frequency.setValueAtTime(168, now)
      roar.frequency.exponentialRampToValueAtTime(52, now + 0.44)
      const rf = this.ctx.createBiquadFilter()
      rf.type = 'lowpass'; rf.frequency.setValueAtTime(580, now); rf.frequency.exponentialRampToValueAtTime(190, now + 0.42)
      const shaper = this.ctx.createWaveShaper(); shaper.curve = this.softClipCurve
      const rg = this.ctx.createGain()
      rg.gain.setValueAtTime(0.22, now)
      rg.gain.exponentialRampToValueAtTime(0.0001, now + 0.46)
      roar.connect(rf).connect(shaper).connect(rg)
      this._connectSfx(rg, 0.38)
      roar.start(now); roar.stop(now + 0.48)
    } else if (style === 'whirl') {
      // Li Kui: twin heavy axe cleave slashes
      this.playWhoosh(0.72)
      setTimeout(() => this.playWhoosh(0.86), 95)
    } else if (style === 'shadow') {
      // Shi Qian: crisp smoke-bomb pop + silk vanish
      this.playJarBreak()
    } else {
      // Lin Chong / Shi Xiu: singing ice-steel blade ring!
      this.playClang()
    }
  }

  // =========================================================================
  // REFINED WUXIA UI & DIALOGUE MICRO-SOUNDS (Subtle, Never Intrusive!)
  // =========================================================================

  // Soft Bamboo-Slip / Ink-Brush Dialogue Typewriter Tick (throttled & gentle!)
  playDialogueTick() {
    if (!this.ready || this._muted) return
    const nowMs = performance.now()
    if (nowMs - this._lastDialogueTick < 52) return
    this._lastDialogueTick = nowMs
    const now = this.ctx.currentTime
    const jitter = 0.90 + Math.random() * 0.22
    const o = this.ctx.createOscillator()
    o.type = 'sine'
    o.frequency.setValueAtTime(420 * jitter, now)
    o.frequency.exponentialRampToValueAtTime(240 * jitter, now + 0.024)
    const g = this.ctx.createGain()
    g.gain.setValueAtTime(0.026, now)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.028)
    o.connect(g).connect(this.uiGain)
    o.start(now); o.stop(now + 0.032)
  }

  // Soft Xuan-Paper Scroll Unfurl (World Map / Dialogue / Inventory / Handbook!)
  playScrollOpen() {
    if (!this.ready || this._muted) return
    const now = this.ctx.currentTime
    const src = this.ctx.createBufferSource()
    src.buffer = this.pinkBuffer
    const bp = this.ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.setValueAtTime(740, now)
    bp.frequency.exponentialRampToValueAtTime(1650, now + 0.14)
    bp.Q.value = 1.4
    const g = this.ctx.createGain()
    g.gain.setValueAtTime(0.0001, now)
    g.gain.linearRampToValueAtTime(0.085, now + 0.035)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.17)
    src.connect(bp).connect(g)
    this._connectSfx(g, 0.16, this.uiGain)
    src.start(now, Math.random() * 2.0, 0.19)
  }

  // Crisp Antique Jade/Wood Seal Button Click
  playUiClick() {
    if (!this.ready || this._muted) return
    const now = this.ctx.currentTime
    const o = this.ctx.createOscillator()
    o.type = 'triangle'
    o.frequency.setValueAtTime(640, now)
    o.frequency.exponentialRampToValueAtTime(340, now + 0.036)
    const g = this.ctx.createGain()
    g.gain.setValueAtTime(0.055, now)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.04)
    o.connect(g).connect(this.uiGain)
    o.start(now); o.stop(now + 0.046)
  }

  // Ceremonial Song-Dynasty Outcome Stingers ('victory' | 'defeat' | 'ceremony')
  playOutcomeStinger(kind = 'victory') {
    if (!this.ready || this._muted) return
    if (kind === 'victory') {
      this._playWarDrum(0.28, 0.96, this.sfxGain, 0.36)
      this._playTempleBell(0.11, 146.83)
      const notes = [293.66, 349.23, 440.0, 523.25, 587.33, 698.46]
      notes.forEach((f, i) => {
        this._playPluck(f, i === notes.length - 1 ? 0.19 : 0.13, 2.2, 0.66, (i - 2.5) * 0.14, this.uiGain, 0.06 + i * 0.085)
      })
      setTimeout(() => {
        if (!this._muted) this._playXiao(587.33, 0.085, 2.0, 0.08)
      }, 280)
    } else if (kind === 'defeat') {
      this._playWarDrum(0.32, 0.62, this.sfxGain, 0.44)
      this._playTempleBell(0.14, 110.0)
      const notes = [440.0, 349.23, 293.66, 220.0]
      notes.forEach((f, i) => {
        this._playPluck(f, 0.12, 2.4, 0.34, (1.5 - i) * 0.12, this.uiGain, 0.10 + i * 0.19)
      })
      setTimeout(() => {
        if (!this._muted) this._playXiao(293.66, 0.095, 2.4, -0.1)
      }, 320)
    } else {
      // Crisp ceremonial stamp (Building built, Mercenary recruited, Skill mastered, Silent Heist)
      this._playWoodClapper(0.11, 1.05, this.uiGain)
      this._playPluck(440.0, 0.13, 1.4, 0.62, -0.14, this.uiGain, 0.03)
      this._playPluck(587.33, 0.14, 1.7, 0.68, 0.14, this.uiGain, 0.10)
      this._playPluck(880.0, 0.11, 1.9, 0.65, 0, this.uiGain, 0.19)
    }
  }
}
