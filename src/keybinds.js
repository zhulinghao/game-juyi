/**
 * 《聚义》独立按键设置模块（支持真实改键、冲突自动互换、本地持久化与键帽格式化）
 */

const STORAGE_KEY = 'shuihu_keybinds_v1'

export const KEYBIND_ACTIONS = [
  // 左栏：身法与交锋
  { id: 'moveUp', group: 'combat', label: '向上 / 前移', defaultCode: 'KeyW', note: '兼 ↑' },
  { id: 'moveDown', group: 'combat', label: '向下 / 后移', defaultCode: 'KeyS', note: '兼 ↓' },
  { id: 'moveLeft', group: 'combat', label: '向左移动', defaultCode: 'KeyA', note: '兼 ←' },
  { id: 'moveRight', group: 'combat', label: '向右移动', defaultCode: 'KeyD', note: '兼 →' },
  { id: 'sprint', group: 'combat', label: '轻功疾跑', defaultCode: 'ShiftLeft', note: '按住' },
  { id: 'dodge', group: 'combat', label: '翻滚闪避', defaultCode: 'Space', note: '' },
  { id: 'stealth', group: 'combat', label: '猫腰潜行', defaultCode: 'KeyC', note: '背刺' },
  { id: 'attack', group: 'combat', label: '键盘挥斩', defaultCode: 'KeyJ', note: '兼左键' },
  { id: 'guard', group: 'combat', label: '键盘格挡', defaultCode: 'KeyK', note: '兼右键' },

  // 右栏：武学与江湖操作
  { id: 'skill1', group: 'world', label: '主武学绝学', defaultCode: 'KeyQ', note: '' },
  { id: 'skill2', group: 'world', label: '好汉绝学', defaultCode: 'KeyR', note: '' },
  { id: 'interact', group: 'world', label: '互动 / 搜刮 / 制伏', defaultCode: 'KeyE', note: '' },
  { id: 'takeAll', group: 'world', label: '开箱一键全拿', defaultCode: 'KeyF', note: '' },
  { id: 'map', group: 'world', label: '展开大舆图', defaultCode: 'KeyM', note: '' },
  { id: 'inventory', group: 'world', label: '披挂行囊', defaultCode: 'KeyI', note: '兼 Tab' },
  { id: 'stash', group: 'world', label: '梁山私库', defaultCode: 'KeyB', note: '' },
  { id: 'depart', group: 'world', label: '出征 / 披挂页', defaultCode: 'KeyG', note: '' },
  { id: 'guide', group: 'world', label: '江湖手札', defaultCode: 'KeyH', note: '' },
]

export const RESERVED_CODES = new Set([
  'Escape',
  'F9',
  'Digit1',
  'Digit2',
  'Digit3',
  'Digit4',
  'MetaLeft',
  'MetaRight',
  'ContextMenu',
])

export function getDefaultKeybinds() {
  const out = {}
  for (const a of KEYBIND_ACTIONS) out[a.id] = a.defaultCode
  return out
}

export function loadKeybinds() {
  const defaults = getDefaultKeybinds()
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return defaults
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return defaults
    const used = new Set()
    const merged = { ...defaults }
    for (const a of KEYBIND_ACTIONS) {
      const code = parsed[a.id]
      if (typeof code === 'string' && code.length > 0 && !RESERVED_CODES.has(code) && !used.has(code)) {
        merged[a.id] = code
        used.add(code)
      }
    }
    return merged
  } catch {
    return defaults
  }
}

export function saveKeybinds(binds) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(binds))
  } catch { /* ignore */ }
}

export function formatKeyCode(code) {
  if (!code) return '—'
  if (code.startsWith('Key')) return code.slice(3)
  if (code.startsWith('Digit')) return code.slice(5)
  const map = {
    Space: 'Space',
    ShiftLeft: 'L-Shift',
    ShiftRight: 'R-Shift',
    ControlLeft: 'L-Ctrl',
    ControlRight: 'R-Ctrl',
    AltLeft: 'L-Alt',
    AltRight: 'R-Alt',
    Tab: 'Tab',
    Enter: 'Enter',
    Backspace: 'Bksp',
    CapsLock: 'Caps',
    ArrowUp: '↑',
    ArrowDown: '↓',
    ArrowLeft: '←',
    ArrowRight: '→',
    Backquote: '`',
    Minus: '-',
    Equal: '=',
    BracketLeft: '[',
    BracketRight: ']',
    Backslash: '\\',
    Semicolon: ';',
    Quote: "'",
    Comma: ',',
    Period: '.',
    Slash: '/',
  }
  return map[code] || code
}

export function formatKeyShort(code) {
  if (!code) return '?'
  if (code === 'ShiftLeft' || code === 'ShiftRight') return 'Shift'
  if (code === 'ControlLeft' || code === 'ControlRight') return 'Ctrl'
  if (code === 'AltLeft' || code === 'AltRight') return 'Alt'
  return formatKeyCode(code)
}

export function matchesKeybind(code, binds, actionId) {
  const bound = binds[actionId]
  if (!bound) return false
  if (code === bound) return true
  // Allow both Left/Right Shift to work seamlessly when either Shift is bound!
  if ((bound === 'ShiftLeft' || bound === 'ShiftRight') && (code === 'ShiftLeft' || code === 'ShiftRight')) return true
  return false
}
