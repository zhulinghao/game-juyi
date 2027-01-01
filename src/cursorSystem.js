/**
 * 《聚义》武侠定制鼠标指针体系（参考《逸剑风云决》《大侠立志传》《鬼谷八荒》高辨识度防丢设计）
 * - 默认态：修长寒铁古剑 + 宋式云纹鎏金剑格 + 双飘朱砂剑穗（雪地/暗夜/宣纸三底高对比防丢）
 * - 交互悬停态：流金启锋剑芒 + 剑尖四芒星辉（悬停按钮、行囊格、对话项、大地图据点即刻亮锋）
 * - 局内战斗准星：八方寒锋菱形准星（中心朱金准点 + 四向剑芒刻度，团战特效中绝不丢指针）
 * - 禁选态：暗铜封禁古剑
 * - 点击微反馈：轻快克制的墨金菱形点击涟漪（原生 OS 硬件合成指针，零延迟）
 */

function encodeSvgCursor(svg, hotX, hotY, fallback = 'auto') {
  const compact = svg.replace(/\s+/g, ' ').replace(/> </g, '><').trim()
  return `url("data:image/svg+xml,${encodeURIComponent(compact)}") ${hotX} ${hotY}, ${fallback}`
}

// 1. 默认态：修长寒铁鎏金古剑指针（36x36，热点精确校准至剑尖 2,2）
const SWORD_DEFAULT_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 36 36">
  <defs>
    <linearGradient id="bLight" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="45%" stop-color="#e8f1f8"/>
      <stop offset="100%" stop-color="#9bb2c6"/>
    </linearGradient>
    <linearGradient id="bDark" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#92a8bc"/>
      <stop offset="100%" stop-color="#3a4c5e"/>
    </linearGradient>
    <linearGradient id="gBronze" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#fce5a2"/>
      <stop offset="52%" stop-color="#cca048"/>
      <stop offset="100%" stop-color="#6c491a"/>
    </linearGradient>
    <linearGradient id="tRed" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#ef523e"/>
      <stop offset="100%" stop-color="#8b1812"/>
    </linearGradient>
  </defs>
  <!-- 飘逸双缕朱砂剑穗（位于剑首后侧） -->
  <path d="M27.6 26.8 C30.8 26.4, 33.2 27.6, 35.0 29.8 C32.6 29.5, 30.8 29.8, 29.0 28.8 Z" fill="url(#tRed)" stroke="#1a0908" stroke-width="0.9" stroke-linejoin="round"/>
  <path d="M26.8 27.8 C27.2 30.8, 28.4 33.2, 30.8 35.0 C30.2 32.6, 30.4 30.8, 29.2 29.0 Z" fill="url(#tRed)" stroke="#1a0908" stroke-width="0.9" stroke-linejoin="round"/>
  <path d="M28.2 27.8 L32.8 29.0" stroke="#ffaa88" stroke-opacity="0.72" stroke-width="0.7"/>
  <!-- 细锐墨边轮廓（确保雪地/宣纸/暗夜全地形锐利清晰） -->
  <path d="M1.8 1.8 L9.8 5.2 L20.4 17.0 L17.0 20.4 L5.2 9.8 Z" fill="#0c0907" stroke="#0c0907" stroke-width="1.8" stroke-linejoin="round"/>
  <!-- 修长古剑双面刃：左上寒光亮面 + 右下玄钢暗面 -->
  <polygon points="2.2,2.2 9.4,5.4 19.6,16.8 18.2,18.2" fill="url(#bLight)"/>
  <polygon points="2.2,2.2 18.2,18.2 16.8,19.6 5.4,9.4" fill="url(#bDark)"/>
  <!-- 寒锋剑脊微光 -->
  <line x1="2.8" y1="2.8" x2="17.8" y2="17.8" stroke="#ffffff" stroke-opacity="0.82" stroke-width="0.85"/>
  <!-- 宋式云纹弧翼鎏金剑格（微向前抱刃） -->
  <path d="M13.2 22.8 Q16.6 19.6 18.4 18.4 Q19.6 16.6 22.8 13.2 L24.2 14.6 Q21.2 18.2 19.8 19.8 Q18.2 21.2 14.6 24.2 Z" fill="url(#gBronze)" stroke="#0e0a07" stroke-width="1.15" stroke-linejoin="round"/>
  <circle cx="19.1" cy="19.1" r="1.25" fill="#fff3c2" stroke="#4f3312" stroke-width="0.65"/>
  <!-- 修长暗木金丝缠柄 -->
  <path d="M20.2 21.8 L21.8 20.2 L27.2 25.6 L25.6 27.2 Z" fill="#291d15" stroke="#0c0907" stroke-width="1.1" stroke-linejoin="round"/>
  <line x1="21.5" y1="22.8" x2="23.1" y2="21.2" stroke="#e8c26c" stroke-width="0.95"/>
  <line x1="23.3" y1="24.6" x2="24.9" y2="23.0" stroke="#e8c26c" stroke-width="0.95"/>
  <!-- 鎏金玉环剑首 -->
  <circle cx="27.0" cy="27.0" r="2.2" fill="url(#gBronze)" stroke="#0c0907" stroke-width="1.05"/>
  <circle cx="27.0" cy="27.0" r="0.75" fill="#3a2212"/>
</svg>`

// 2. 交互悬停态：流金启锋古剑 + 剑尖前景四芒星辉（36x36，热点同为 2,2，零跳动）
const SWORD_POINTER_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 36 36">
  <defs>
    <linearGradient id="pLight" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#fffff4"/>
      <stop offset="44%" stop-color="#ffecaa"/>
      <stop offset="100%" stop-color="#d89e36"/>
    </linearGradient>
    <linearGradient id="pDark" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#e4ae44"/>
      <stop offset="100%" stop-color="#7c4f14"/>
    </linearGradient>
    <linearGradient id="pGuard" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#fff4c4"/>
      <stop offset="52%" stop-color="#e6b24c"/>
      <stop offset="100%" stop-color="#845418"/>
    </linearGradient>
    <linearGradient id="pRed" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#ff6b4e"/>
      <stop offset="100%" stop-color="#a81e16"/>
    </linearGradient>
  </defs>
  <path d="M27.6 26.8 C31.0 26.2, 33.6 27.6, 35.4 30.0 C32.8 29.6, 30.9 29.9, 29.0 28.8 Z" fill="url(#pRed)" stroke="#240908" stroke-width="0.9" stroke-linejoin="round"/>
  <path d="M26.8 27.8 C27.2 31.0, 28.5 33.5, 31.0 35.3 C30.3 32.8, 30.5 30.9, 29.2 29.0 Z" fill="url(#pRed)" stroke="#240908" stroke-width="0.9" stroke-linejoin="round"/>
  <path d="M28.2 27.8 L33.2 29.2" stroke="#ffd2b0" stroke-opacity="0.88" stroke-width="0.8"/>
  <path d="M1.8 1.8 L9.8 5.2 L20.4 17.0 L17.0 20.4 L5.2 9.8 Z" fill="#120c06" stroke="#120c06" stroke-width="1.9" stroke-linejoin="round"/>
  <polygon points="2.2,2.2 9.4,5.4 19.6,16.8 18.2,18.2" fill="url(#pLight)"/>
  <polygon points="2.2,2.2 18.2,18.2 16.8,19.6 5.4,9.4" fill="url(#pDark)"/>
  <line x1="2.8" y1="2.8" x2="17.8" y2="17.8" stroke="#ffffff" stroke-opacity="0.95" stroke-width="0.95"/>
  <path d="M13.0 23.0 Q16.6 19.6 18.4 18.4 Q19.6 16.6 23.0 13.0 L24.4 14.4 Q21.2 18.2 19.8 19.8 Q18.2 21.2 14.4 24.4 Z" fill="url(#pGuard)" stroke="#140c06" stroke-width="1.15" stroke-linejoin="round"/>
  <circle cx="19.1" cy="19.1" r="1.35" fill="#fffbe0" stroke="#6b3e12" stroke-width="0.65"/>
  <path d="M20.2 21.8 L21.8 20.2 L27.2 25.6 L25.6 27.2 Z" fill="#3a2214" stroke="#120c06" stroke-width="1.1" stroke-linejoin="round"/>
  <line x1="21.5" y1="22.8" x2="23.1" y2="21.2" stroke="#ffe492" stroke-width="1.05"/>
  <line x1="23.3" y1="24.6" x2="24.9" y2="23.0" stroke="#ffe492" stroke-width="1.05"/>
  <circle cx="27.0" cy="27.0" r="2.3" fill="url(#pGuard)" stroke="#120c06" stroke-width="1.05"/>
  <circle cx="27.0" cy="27.0" r="0.8" fill="#522c14"/>
  <!-- 前景剑锋启芒四芒星（清晰闪耀于锋刃上，不遮挡 2,2 落点） -->
  <path d="M8.6 0.6 L9.3 3.4 L12.0 4.1 L9.3 4.8 L8.6 7.6 L7.9 4.8 L5.2 4.1 L7.9 3.4 Z" fill="#fff9dc" stroke="#8a5a18" stroke-width="0.45"/>
</svg>`

// 3. 局内战斗瞄准态：八方寒锋菱形准星（36x36，热点精确居中 18,18）
const COMBAT_RETICLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 36 36">
  <polygon points="18,6.5 29.5,18 18,29.5 6.5,18" fill="none" stroke="#0a0806" stroke-width="2.5" stroke-opacity="0.72"/>
  <polygon points="18,6.5 29.5,18 18,29.5 6.5,18" fill="none" stroke="#ecd084" stroke-width="1.15" stroke-dasharray="5.2 5.2" stroke-dashoffset="2.6"/>
  <polygon points="18,1.6 19.6,8.4 18,10.2 16.4,8.4" fill="#faf4e6" stroke="#0d0a08" stroke-width="1.05" stroke-linejoin="round"/>
  <polygon points="18,34.4 19.6,27.6 18,25.8 16.4,27.6" fill="#faf4e6" stroke="#0d0a08" stroke-width="1.05" stroke-linejoin="round"/>
  <polygon points="1.6,18 8.4,16.4 10.2,18 8.4,19.6" fill="#faf4e6" stroke="#0d0a08" stroke-width="1.05" stroke-linejoin="round"/>
  <polygon points="34.4,18 27.6,16.4 25.8,18 27.6,19.6" fill="#faf4e6" stroke="#0d0a08" stroke-width="1.05" stroke-linejoin="round"/>
  <circle cx="18" cy="18" r="2.6" fill="#cc3226" stroke="#0b0908" stroke-width="1.05"/>
  <circle cx="18" cy="18" r="1.05" fill="#fff4c8"/>
</svg>`

// 4. 禁选/锁止态：暗铜封禁古剑（36x36，热点 2,2，与主剑同源）
const SWORD_LOCKED_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 36 36">
  <path d="M1.8 1.8 L9.6 5.2 L19.8 16.4 L16.4 19.8 L5.2 9.6 Z" fill="#5e5852" stroke="#0e0c0a" stroke-width="1.7" stroke-linejoin="round" opacity="0.9"/>
  <line x1="2.8" y1="2.8" x2="17.2" y2="17.2" stroke="#9e968e" stroke-opacity="0.6" stroke-width="0.8"/>
  <path d="M13.2 22.0 L22.0 13.2" stroke="#8a7658" stroke-width="2.4" stroke-linecap="round"/>
  <line x1="18.6" y1="18.6" x2="23.2" y2="23.2" stroke="#362c24" stroke-width="2.4" stroke-linecap="round"/>
  <circle cx="26.5" cy="26.5" r="5.6" fill="#281110" stroke="#dc483c" stroke-width="1.5"/>
  <line x1="23.0" y1="23.0" x2="30.0" y2="30.0" stroke="#f4786a" stroke-width="1.7" stroke-linecap="round"/>
</svg>`

export const WUXIA_CURSORS = {
  default: encodeSvgCursor(SWORD_DEFAULT_SVG, 2, 2, 'default'),
  pointer: encodeSvgCursor(SWORD_POINTER_SVG, 2, 2, 'pointer'),
  combat: encodeSvgCursor(COMBAT_RETICLE_SVG, 18, 18, 'crosshair'),
  locked: encodeSvgCursor(SWORD_LOCKED_SVG, 2, 2, 'not-allowed'),
  svgRaw: {
    default: SWORD_DEFAULT_SVG,
    pointer: SWORD_POINTER_SVG,
    combat: COMBAT_RETICLE_SVG,
    locked: SWORD_LOCKED_SVG,
  },
}

let _installed = false

export function installWuxiaCursorSystem() {
  if (_installed) return
  _installed = true

  const root = document.documentElement.style
  root.setProperty('--cur-default', WUXIA_CURSORS.default)
  root.setProperty('--cur-pointer', WUXIA_CURSORS.pointer)
  root.setProperty('--cur-combat', WUXIA_CURSORS.combat)
  root.setProperty('--cur-locked', WUXIA_CURSORS.locked)

  // Featherweight antique-gold diamond ink click ripple (zero input lag, hardware pointer stays native!)
  let fxLayer = document.getElementById('cursor-fx-layer')
  if (!fxLayer) {
    fxLayer = document.createElement('div')
    fxLayer.id = 'cursor-fx-layer'
    document.body.appendChild(fxLayer)
  }

  let activeRipples = 0
  window.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.button !== 2) return
    if (activeRipples >= 6) return
    activeRipples++
    const el = document.createElement('span')
    const isCombat = document.body.classList.contains('in-raid-aim') && e.target?.id === 'gl-canvas'
    el.className = isCombat ? 'cursor-click-ring combat' : 'cursor-click-ring'
    el.style.left = `${e.clientX}px`
    el.style.top = `${e.clientY}px`
    fxLayer.appendChild(el)
    el.addEventListener('animationend', () => {
      el.remove()
      activeRipples = Math.max(0, activeRipples - 1)
    }, { once: true })
  }, { passive: true })
}
