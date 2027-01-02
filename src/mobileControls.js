/**
 * 《聚义》原生移动端 ARPG 触控引擎（严格对齐《暖雪》手游 + 《暗黑破坏神：不朽》+《大侠立志传》手游实机规范）
 * - 左手隐形/轻透玻璃浮动摇杆（静息近乎透明不遮雪原，触碰左下区任意位置即归心，推至外圈冲刺）
 * - 右手大拇指标准 ARPG 扇形轮盘：
 *     主攻（斩/射）锚定右下内侧；
 *     7:30 滚（翻滚闪避）、9:30 挡（长按格挡）、11:00 绝学1、12:15 绝学2（未装配自动隐藏不占位）；
 *     1:00 上方独立补给药葫芦（对齐《暖雪》/《暗黑不朽》防误触药瓶位，显示当前腰带首选补给图标与数量）；
 *     左下外缘极简「潜」潜行徽章；轮盘内侧动态金色「交互」钮（仅贴近可交互物时浮现）
 * - 空白画布单指拖转视角 + 双指捏合缩放，彻底杜绝触屏误攻
 */

export function detectMobileTouchDevice() {
  try {
    const qs = new URLSearchParams(window.location.search)
    if (qs.get('mobile') === '1') return true
    if (qs.get('mobile') === '0') return false
  } catch { /* ignore */ }
  const primaryCoarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches
  const noHoverTouch = window.matchMedia && window.matchMedia('(hover: none)').matches && (navigator.maxTouchPoints || 0) > 0
  return Boolean(primaryCoarse || noHoverTouch)
}

export function createMobileControls({
  canvas,
  isBlocked,
  onAttack,
  onDodge,
  onGuardChange,
  onInteract,
  onStealthToggle,
  onCastSkill,
  onUseQuickSupply,
  onCameraRotate,
  onCameraZoom,
  onUnlockAudio,
  onMobileChange,
}) {
  let enabled = detectMobileTouchDevice()
  const joyState = { active: false, pointerId: null, originX: 0, originY: 0, x: 0, z: 0, sprint: false }
  const camTouch = { active: false, pointerId: null, lastX: 0, lastY: 0 }
  const pinchState = { active: false, dist: 0 }

  const root = document.createElement('div')
  root.id = 'mobile-touch-layer'
  root.className = 'mobile-touch-layer'
  root.innerHTML = `
    <div class="mob-joy-zone" id="mob-joy-zone">
      <div class="mob-joy-base" id="mob-joy-base">
        <span class="mob-joy-chev n"></span>
        <span class="mob-joy-chev s"></span>
        <span class="mob-joy-chev w"></span>
        <span class="mob-joy-chev e"></span>
        <div class="mob-joy-knob" id="mob-joy-knob"></div>
      </div>
    </div>
    <div class="mob-act-cluster" id="mob-act-cluster">
      <button type="button" class="mob-btn mob-interact" id="mob-btn-interact" style="display:none">
        <span class="mob-interact-dot" aria-hidden="true"></span>
        <span class="mob-lbl" id="mob-interact-lbl">交互</span>
      </button>
      <button type="button" class="mob-btn mob-potion" id="mob-btn-potion" style="display:none" title="快速补给">
        <img id="mob-pot-img" alt="" />
        <span class="mob-pot-qty" id="mob-pot-qty"></span>
      </button>
      <button type="button" class="mob-btn mob-skill-orb mob-skill-1" id="mob-btn-skill1" style="display:none">
        <img id="mob-sk-img-1" alt="" />
        <span class="mob-sk-cd" id="mob-sk-cd-1"></span>
      </button>
      <button type="button" class="mob-btn mob-skill-orb mob-skill-0" id="mob-btn-skill0" style="display:none">
        <img id="mob-sk-img-0" alt="" />
        <span class="mob-sk-cd" id="mob-sk-cd-0"></span>
      </button>
      <button type="button" class="mob-btn mob-guard" id="mob-btn-guard">
        <span class="mob-ico">挡</span>
      </button>
      <button type="button" class="mob-btn mob-dodge" id="mob-btn-dodge">
        <span class="mob-ico">滚</span>
      </button>
      <button type="button" class="mob-btn mob-stealth" id="mob-btn-stealth">
        <span class="mob-ico">潜</span>
      </button>
      <button type="button" class="mob-btn mob-attack" id="mob-btn-attack">
        <span class="mob-ico" id="mob-atk-ico">斩</span>
      </button>
    </div>
  `
  document.body.appendChild(root)

  const joyZone = root.querySelector('#mob-joy-zone')
  const joyBase = root.querySelector('#mob-joy-base')
  const joyKnob = root.querySelector('#mob-joy-knob')
  const btnAtk = root.querySelector('#mob-btn-attack')
  const atkIco = root.querySelector('#mob-atk-ico')
  const btnDodge = root.querySelector('#mob-btn-dodge')
  const btnGuard = root.querySelector('#mob-btn-guard')
  const btnStealth = root.querySelector('#mob-btn-stealth')
  const btnInteract = root.querySelector('#mob-btn-interact')
  const interactLbl = root.querySelector('#mob-interact-lbl')
  const btnPotion = root.querySelector('#mob-btn-potion')
  const potImg = root.querySelector('#mob-pot-img')
  const potQty = root.querySelector('#mob-pot-qty')
  const btnSkill0 = root.querySelector('#mob-btn-skill0')
  const btnSkill1 = root.querySelector('#mob-btn-skill1')
  const skImgs = [root.querySelector('#mob-sk-img-0'), root.querySelector('#mob-sk-img-1')]
  const skCds = [root.querySelector('#mob-sk-cd-0'), root.querySelector('#mob-sk-cd-1')]
  const skBtns = [btnSkill0, btnSkill1]
  let skillPresent = [false, false]
  let supplyPresent = false

  function getMaxJoyRadius() {
    const w = joyBase.getBoundingClientRect().width
    return Math.max(26, Math.min(46, w * 0.42))
  }

  function resetJoy() {
    joyState.active = false
    joyState.pointerId = null
    joyState.x = 0
    joyState.z = 0
    joyState.sprint = false
    joyBase.classList.remove('active', 'sprinting')
    joyBase.style.transform = ''
    joyKnob.style.transform = 'translate(-50%, -50%)'
  }

  function updateJoy(cx, cy) {
    const maxR = getMaxJoyRadius()
    const dx = cx - joyState.originX
    const dy = cy - joyState.originY
    const dist = Math.hypot(dx, dy)
    const clamped = Math.min(maxR, dist)
    const ang = Math.atan2(dy, dx)
    const kx = Math.cos(ang) * clamped
    const ky = Math.sin(ang) * clamped
    joyKnob.style.transform = `translate(calc(-50% + ${kx.toFixed(1)}px), calc(-50% + ${ky.toFixed(1)}px))`
    if (dist < 6) {
      joyState.x = 0
      joyState.z = 0
      joyState.sprint = false
      joyBase.classList.remove('sprinting')
    } else {
      const mag = Math.min(1, dist / maxR)
      joyState.x = Math.cos(ang) * mag
      joyState.z = Math.sin(ang) * mag
      joyState.sprint = dist >= maxR * 0.84
      joyBase.classList.toggle('sprinting', joyState.sprint)
    }
  }

  // Dynamic floating joystick (Warm Snow / Hero's Adventure mobile ergonomics):
  // Whisper-transparent at rest; thumb down anywhere in lower-left zone snaps origin right under thumb!
  joyZone.addEventListener('pointerdown', (e) => {
    if (!enabled || isBlocked()) return
    e.preventDefault()
    e.stopPropagation()
    if (onUnlockAudio) onUnlockAudio()
    joyState.active = true
    joyState.pointerId = e.pointerId
    const zRect = joyZone.getBoundingClientRect()
    const baseCx = zRect.left + zRect.width * 0.5
    const baseCy = zRect.top + zRect.height * 0.5
    const shiftX = Math.max(-36, Math.min(36, e.clientX - baseCx))
    const shiftY = Math.max(-30, Math.min(30, e.clientY - baseCy))
    joyBase.style.transform = `translate(${shiftX.toFixed(1)}px, ${shiftY.toFixed(1)}px)`
    joyState.originX = baseCx + shiftX
    joyState.originY = baseCy + shiftY
    try { joyZone.setPointerCapture(e.pointerId) } catch { /* ignore */ }
    joyBase.classList.add('active')
    updateJoy(e.clientX, e.clientY)
  })
  joyZone.addEventListener('pointermove', (e) => {
    if (!joyState.active || e.pointerId !== joyState.pointerId) return
    e.preventDefault()
    updateJoy(e.clientX, e.clientY)
  })
  const endJoy = (e) => {
    if (!joyState.active || e.pointerId !== joyState.pointerId) return
    resetJoy()
  }
  joyZone.addEventListener('pointerup', endJoy)
  joyZone.addEventListener('pointercancel', endJoy)

  const bindTapBtn = (btn, handler) => {
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation()
      if (onUnlockAudio) onUnlockAudio()
      btn.classList.add('pressed')
      if (!isBlocked() && handler) handler()
    })
    const rel = () => btn.classList.remove('pressed')
    btn.addEventListener('pointerup', rel)
    btn.addEventListener('pointercancel', rel)
  }

  bindTapBtn(btnAtk, onAttack)
  bindTapBtn(btnDodge, onDodge)
  bindTapBtn(btnStealth, onStealthToggle)
  bindTapBtn(btnInteract, onInteract)
  bindTapBtn(btnPotion, onUseQuickSupply)
  bindTapBtn(btnSkill0, () => { if (onCastSkill) onCastSkill(0) })
  bindTapBtn(btnSkill1, () => { if (onCastSkill) onCastSkill(1) })

  btnGuard.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation()
    if (onUnlockAudio) onUnlockAudio()
    btnGuard.classList.add('pressed')
    if (!isBlocked() && onGuardChange) onGuardChange(true)
  })
  const relGuard = () => {
    btnGuard.classList.remove('pressed')
    if (onGuardChange) onGuardChange(false)
  }
  btnGuard.addEventListener('pointerup', relGuard)
  btnGuard.addEventListener('pointercancel', relGuard)

  // Single-finger drag on 3D canvas = camera orbit, two-finger pinch = zoom
  if (canvas) {
    canvas.addEventListener('touchstart', (e) => {
      if (!enabled || isBlocked()) return
      if (onUnlockAudio) onUnlockAudio()
      if (e.touches.length === 2) {
        pinchState.active = true
        pinchState.dist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY,
        )
        camTouch.active = false
      } else if (e.touches.length === 1) {
        const t = e.touches[0]
        camTouch.active = true
        camTouch.pointerId = t.identifier
        camTouch.lastX = t.clientX
        camTouch.lastY = t.clientY
      }
    }, { passive: true })

    canvas.addEventListener('touchmove', (e) => {
      if (!enabled || isBlocked()) return
      if (pinchState.active && e.touches.length === 2) {
        e.preventDefault()
        const d = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY,
        )
        const delta = pinchState.dist - d
        pinchState.dist = d
        if (onCameraZoom) onCameraZoom(delta * 0.045)
        return
      }
      if (camTouch.active) {
        for (const t of e.touches) {
          if (t.identifier === camTouch.pointerId) {
            e.preventDefault()
            const dx = t.clientX - camTouch.lastX
            const dy = t.clientY - camTouch.lastY
            camTouch.lastX = t.clientX
            camTouch.lastY = t.clientY
            if (onCameraRotate) onCameraRotate(dx, dy)
            break
          }
        }
      }
    }, { passive: false })

    const endCam = (e) => {
      if (e.touches.length < 2) pinchState.active = false
      if (e.touches.length === 0) camTouch.active = false
    }
    canvas.addEventListener('touchend', endCam, { passive: true })
    canvas.addEventListener('touchcancel', endCam, { passive: true })
  }

  let manualOverride = null
  let prevEnabled = enabled
  function syncViewportClasses() {
    const vv = window.visualViewport
    const w = Math.max(240, Math.round(vv ? Math.min(window.innerWidth, vv.width) : window.innerWidth))
    const h = Math.max(200, Math.round(vv ? Math.min(window.innerHeight, vv.height) : window.innerHeight))
    document.documentElement.style.setProperty('--app-w', `${w}px`)
    document.documentElement.style.setProperty('--app-h', `${h}px`)
    if (manualOverride === null) enabled = detectMobileTouchDevice()
    document.body.classList.toggle('is-mobile-ui', enabled)
    document.body.classList.toggle('is-portrait', h > w)
    document.body.classList.toggle('is-ultra-short-h', h <= 355)
    document.body.classList.toggle('is-short-h', h <= 460)
    document.body.classList.toggle('is-med-h', h <= 645)
    document.body.classList.toggle('is-compact-w', w <= 740)
    document.body.classList.toggle('is-xs-w', w <= 430)
    document.body.classList.toggle('is-tablet', enabled && Math.min(w, h) >= 600 && Math.max(w, h) <= 1366)
    if (!enabled) resetJoy()
    if (prevEnabled !== enabled) {
      prevEnabled = enabled
      if (onMobileChange) onMobileChange(enabled)
    }
  }
  syncViewportClasses()
  window.addEventListener('resize', syncViewportClasses)
  window.addEventListener('orientationchange', () => setTimeout(syncViewportClasses, 80))
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', syncViewportClasses)
    window.visualViewport.addEventListener('scroll', syncViewportClasses)
  }

  return {
    isEnabled: () => enabled,
    setEnabled(v) {
      manualOverride = Boolean(v)
      enabled = Boolean(v)
      syncViewportClasses()
    },
    toggle() {
      enabled = !enabled
      manualOverride = enabled
      syncViewportClasses()
      return enabled
    },
    getMoveVector() {
      return { x: joyState.x, z: joyState.z, sprint: joyState.sprint }
    },
    syncSkillIcons(slots) {
      for (let i = 0; i < 2; i++) {
        const info = slots[i]
        skillPresent[i] = Boolean(info && info.id)
        if (info && info.id && skImgs[i]) {
          if (skImgs[i].src !== info.icon) skImgs[i].src = info.icon || ''
          skBtns[i].style.setProperty('--sk-col', info.color || '#f0c05a')
          skBtns[i].title = info.name || ''
        }
      }
    },
    syncSkillCooldown(idx, cdSec) {
      const btn = skBtns[idx]
      const cdEl = skCds[idx]
      if (!btn || !cdEl) return
      if (cdSec > 0.05) {
        btn.classList.add('cooling')
        cdEl.textContent = cdSec >= 1 ? `${Math.ceil(cdSec)}` : `${cdSec.toFixed(1)}`
      } else {
        btn.classList.remove('cooling')
        cdEl.textContent = ''
      }
    },
    syncQuickSupply(supply) {
      supplyPresent = Boolean(supply && supply.icon)
      if (supplyPresent && potImg && potQty) {
        if (potImg.src !== supply.icon) potImg.src = supply.icon
        potQty.textContent = supply.qty > 1 ? `${supply.qty}` : ''
        btnPotion.title = supply.name || '补给'
      }
    },
    syncUI({ visible, sceneMode, activeInteract, stealthOn = false, isRanged = false, rangedState = null }) {
      const show = enabled && visible
      root.classList.toggle('show', show)
      if (!show) {
        if (joyState.active) resetJoy()
        return
      }
      const inRaid = sceneMode === 'raid'
      root.classList.toggle('is-camp-mode', !inRaid)
      btnAtk.style.display = inRaid ? 'flex' : 'none'
      btnDodge.style.display = inRaid ? 'flex' : 'none'
      btnGuard.style.display = inRaid ? 'flex' : 'none'
      btnStealth.style.display = inRaid ? 'flex' : 'none'
      btnStealth.classList.toggle('active', Boolean(stealthOn))
      btnSkill0.style.display = inRaid && skillPresent[0] ? 'flex' : 'none'
      btnSkill1.style.display = inRaid && skillPresent[1] ? 'flex' : 'none'
      btnPotion.style.display = inRaid && supplyPresent ? 'flex' : 'none'

      if (inRaid && atkIco) {
        const glyph = !isRanged ? '斩'
          : rangedState === 'draw' ? '蓄'
            : rangedState === 'reload' ? '弦'
              : '射'
        if (atkIco.textContent !== glyph) atkIco.textContent = glyph
        btnAtk.classList.toggle('is-ranged', Boolean(isRanged))
        btnAtk.classList.toggle('is-drawing', rangedState === 'draw')
      }

      if (activeInteract) {
        const typeVerb = {
          loot: '搜刮',
          lootDrop: '拾取',
          vault: '开金库',
          codeNote: '窃密押',
          door: '开关门',
          hearth: '烤火',
          extract: '点火撤离',
          shop: '交易',
          bmVendor: '交易',
          encounter: '交谈',
          campMerc: '请教',
          campRefugee: '交谈',
          campPlot: '管理',
          campStash: '开私库',
          campGate: '出征',
          campMarketGate: '赴黑市',
          bmReturnGate: '回梁山',
          convoy: '夺纲',
        }
        const raw = (activeInteract.shortLabel || '').trim()
        let verb = typeVerb[activeInteract.type] || ''
        if (activeInteract.type === 'campPlot') verb = raw.startsWith('兴建') ? '兴建' : '管理'
        else if (activeInteract.type === 'campMerc') verb = raw.startsWith('请教') ? '请教' : '切磋'
        else if (activeInteract.type === 'campRefugee' && raw.includes('谢礼')) verb = '领谢礼'
        else if (activeInteract.type === 'door') verb = raw.includes('后门') ? '开后门' : raw.includes('关') ? '关门' : '开门'
        else if (activeInteract.type === 'extract') verb = raw.includes('密道') ? '密道撤离' : '点火撤离'
        else if (!verb) verb = raw.length <= 5 ? (raw || '交互') : raw.slice(0, 4)
        btnInteract.style.display = 'flex'
        interactLbl.textContent = verb
      } else {
        btnInteract.style.display = 'none'
      }
    },
  }
}
