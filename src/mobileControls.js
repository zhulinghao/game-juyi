/**
 * 《聚义》经典版全功能移动端触控摇杆与动作弧适配模块
 * - 自动识别手机/平板触控屏（支持 ?mobile=1 强制预览与菜单手动开关）
 * - 左手浮动虚拟摇杆（360° 无级位移，推至外圈自动冲刺）
 * - 右手大拇指动作弧（挥斩、翻滚、长按格挡、动态情景交互键、潜行）
 * - 空白画布单指拖转镜头 + 双指捏合缩放视距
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
  onCameraRotate,
  onCameraZoom,
  onUnlockAudio,
}) {
  let enabled = detectMobileTouchDevice()
  const joyState = { active: false, pointerId: null, originX: 0, originY: 0, x: 0, z: 0, sprint: false }
  const camTouch = { active: false, pointerId: null, lastX: 0, lastY: 0 }
  const pinchState = { active: false, dist: 0 }

  // Build crisp dark hand-inked mobile touch layer matching the game's Martial Tome aesthetic
  const root = document.createElement('div')
  root.id = 'mobile-touch-layer'
  root.className = 'mobile-touch-layer'
  root.innerHTML = `
    <div class="mob-joy-zone" id="mob-joy-zone">
      <div class="mob-joy-base" id="mob-joy-base">
        <div class="mob-joy-ring"></div>
        <div class="mob-joy-knob" id="mob-joy-knob"></div>
      </div>
    </div>
    <div class="mob-act-cluster" id="mob-act-cluster">
      <button type="button" class="mob-btn mob-interact" id="mob-btn-interact" style="display:none">
        <span class="mob-ico">掌</span>
        <span class="mob-lbl" id="mob-interact-lbl">交互</span>
      </button>
      <button type="button" class="mob-btn mob-stealth" id="mob-btn-stealth">
        <span class="mob-ico">潜</span>
      </button>
      <button type="button" class="mob-btn mob-guard" id="mob-btn-guard">
        <span class="mob-ico">挡</span>
      </button>
      <button type="button" class="mob-btn mob-dodge" id="mob-btn-dodge">
        <span class="mob-ico">滚</span>
      </button>
      <button type="button" class="mob-btn mob-attack" id="mob-btn-attack">
        <span class="mob-ico">斩</span>
      </button>
    </div>
  `
  document.body.appendChild(root)

  const joyZone = root.querySelector('#mob-joy-zone')
  const joyBase = root.querySelector('#mob-joy-base')
  const joyKnob = root.querySelector('#mob-joy-knob')
  const btnAtk = root.querySelector('#mob-btn-attack')
  const btnDodge = root.querySelector('#mob-btn-dodge')
  const btnGuard = root.querySelector('#mob-btn-guard')
  const btnInteract = root.querySelector('#mob-btn-interact')
  const interactLbl = root.querySelector('#mob-interact-lbl')
  const btnStealth = root.querySelector('#mob-btn-stealth')

  function getMaxJoyRadius() {
    const w = joyBase.getBoundingClientRect().width
    return Math.max(30, Math.min(50, w * 0.40))
  }

  function resetJoy() {
    joyState.active = false
    joyState.pointerId = null
    joyState.x = 0
    joyState.z = 0
    joyState.sprint = false
    joyBase.classList.remove('active', 'sprinting')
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
    if (dist < 7) {
      joyState.x = 0
      joyState.z = 0
      joyState.sprint = false
      joyBase.classList.remove('sprinting')
    } else {
      const mag = Math.min(1, dist / maxR)
      joyState.x = Math.cos(ang) * mag
      joyState.z = Math.sin(ang) * mag
      joyState.sprint = dist >= maxR * 0.85
      joyBase.classList.toggle('sprinting', joyState.sprint)
    }
  }

  joyZone.addEventListener('pointerdown', (e) => {
    if (!enabled || isBlocked()) return
    e.preventDefault()
    e.stopPropagation()
    if (onUnlockAudio) onUnlockAudio()
    joyState.active = true
    joyState.pointerId = e.pointerId
    const rect = joyBase.getBoundingClientRect()
    joyState.originX = rect.left + rect.width * 0.5
    joyState.originY = rect.top + rect.height * 0.5
    joyZone.setPointerCapture(e.pointerId)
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

  // Right-hand ergonomic buttons (pointerdown for zero-latency combat response!)
  btnAtk.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation()
    if (onUnlockAudio) onUnlockAudio()
    btnAtk.classList.add('pressed')
    if (!isBlocked() && onAttack) onAttack()
  })
  const relAtk = () => btnAtk.classList.remove('pressed')
  btnAtk.addEventListener('pointerup', relAtk)
  btnAtk.addEventListener('pointercancel', relAtk)

  btnDodge.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation()
    if (onUnlockAudio) onUnlockAudio()
    btnDodge.classList.add('pressed')
    if (!isBlocked() && onDodge) onDodge()
  })
  const relDodge = () => btnDodge.classList.remove('pressed')
  btnDodge.addEventListener('pointerup', relDodge)
  btnDodge.addEventListener('pointercancel', relDodge)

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

  btnInteract.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation()
    if (onUnlockAudio) onUnlockAudio()
    if (!isBlocked() && onInteract) onInteract()
  })

  btnStealth.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation()
    if (onUnlockAudio) onUnlockAudio()
    if (!isBlocked() && onStealthToggle) onStealthToggle()
  })

  // Touch-drag on 3D canvas for camera rotation + two-finger pinch zoom!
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
    syncUI({ visible, sceneMode, activeInteract, stealthOn }) {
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
      if (activeInteract) {
        btnInteract.style.display = 'flex'
        interactLbl.textContent = (activeInteract.shortLabel || '交互').slice(0, 6)
      } else {
        btnInteract.style.display = 'none'
      }
    },
  }
}
