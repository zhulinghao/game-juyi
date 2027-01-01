/**
 * 研发期全局数值与平衡性控制中心 (Data-Driven Balance Config)
 * 所有主角、生存、战斗、怪物、通缉警力、战利品掉率与家园经济参数均由此驱动，
 * 可通过 F9 研发平衡台实时拖动热调、即时生效、持久化本地或一键导出 JSON。
 */

const BALANCE_STORAGE_KEY = 'shuihu_dev_balance_v7'

export const DIFFICULTY_PRESETS = {
  standard: {
    label: '标准生存',
    patch: {
      hero: { walkSpeed: 6.2, sprintSpeed: 9.2, chillDrainMult: 0.95, staminaDrainMult: 0.85, parryWindow: 0.30 },
      enemies: { hpMult: 0.90, damageMult: 0.95, speedMult: 0.94, visionMult: 0.92, awarenessSpeedMult: 0.88, archerFireCooldown: 2.1, arrowDamage: 16, squadAlertRadius: 8.0 },
      raid: { durationSec: 600, ferryFreezeSec: 460, hunterIntervalSec: 170, blizzardSurgeSec: 300 },
      rules: { hardcoreLoseGear: false },
    },
  },
  perilous: {
    label: '梁山险境 (默认)',
    patch: {
      hero: { walkSpeed: 5.9, sprintSpeed: 8.8, chillDrainMult: 1.25, staminaDrainMult: 1.0, parryWindow: 0.27 },
      enemies: { hpMult: 1.0, damageMult: 1.12, speedMult: 1.04, visionMult: 1.0, awarenessSpeedMult: 1.0, archerFireCooldown: 1.75, arrowDamage: 19, squadAlertRadius: 9.5 },
      raid: { durationSec: 540, ferryFreezeSec: 420, hunterIntervalSec: 145, blizzardSurgeSec: 270 },
      rules: { hardcoreLoseGear: false },
    },
  },
  hell: {
    label: '地狱绝境',
    patch: {
      hero: { walkSpeed: 5.6, sprintSpeed: 8.3, chillDrainMult: 1.85, staminaDrainMult: 1.35, parryWindow: 0.21 },
      enemies: { hpMult: 1.30, damageMult: 1.65, speedMult: 1.18, visionMult: 1.18, awarenessSpeedMult: 1.35, archerFireCooldown: 1.35, arrowDamage: 26, squadAlertRadius: 13.5 },
      raid: { durationSec: 450, ferryFreezeSec: 340, hunterIntervalSec: 95, blizzardSurgeSec: 200 },
      rules: { hardcoreLoseGear: true },
    },
  },
}

export const DEFAULT_BALANCE = {
  hero: {
    baseMaxHp: 100,
    baseDamageMult: 1.0,
    walkSpeed: 5.9,
    sprintSpeed: 8.8,
    stealthSpeed: 3.9,
    stealthSightFactor: 0.56,
    ambushMult: 3.0,        // 仅潜行真背刺/昏睡处决触发！正面冲锋不再白嫖秒杀
    parryExecuteMult: 2.8,  // 完美弹反破架势后处决伤害倍率
    parryWindow: 0.27,
    chillDrainMult: 1.25,   // 寒潮压力适中，留足搜括与潜行绕路空间
    staminaDrainMult: 1.0,  // 疾跑体力可有效拉扯甩开追兵
    heavySlowFactor: 0.84,  // 怀揣重宝略沉重，但仍可绕掩体脱战
  },
  enemies: {
    hpMult: 1.0,
    damageMult: 1.12,       // 第一关容错更友好，不再挨两三刀就暴毙
    speedMult: 1.04,        // 追击速度略低于主角步行与疾跑，绕掩体/拉距可干净甩掉！
    visionMult: 1.0,        // 视野基准 11m 三角扇区，与地面实绘视野严格 1:1 对齐
    awarenessSpeedMult: 1.0,
    archerFireCooldown: 1.75,
    arrowSpeed: 21.0,       // 锁向直飞劲弩：弹速快且有示警线，走位横移/翻滚可干净躲开！
    arrowDamage: 19,
    squadAlertRadius: 9.5,  // 仅惊动身旁同伙，告别全图 19m 连锁拉怪
  },
  raid: {
    durationSec: 540,       // 9 分 00 秒封山倒计时（更充裕的探索、潜行与撤离窗口）
    ferryFreezeSec: 420,    // 7 分 00 秒西北冰渡结冰关闭
    extractHoldSec: 10,     // 标准撤离点火坚守秒数（清净10s / 怀宝通缉12s / 密道8s / 响箭减半）
    hunterIntervalSec: 145, // 巡雪猎杀队间隔放宽，前期专注潜行与据点博弈
    blizzardSurgeSec: 270,  // 第 4 分半起暴雪寒潮骤降
  },
  wanted: {
    waveIntervalBase: 13.0,
    cooldownDecaySec: 34.0,
    maxActivePolice: 16,
    robberyWantedGain: 2,
    forcedLockWantedGain: 2,
    witnessWantedGain: 1,
  },
  loot: {
    globalCountMult: 0.82,
    materialWeightMult: 1.0,
    treasureWeightMult: 0.78,
    rareWeightMult: 0.75,
    foodMedWeightMult: 0.92,
  },
  economy: {
    sellPriceMult: 0.62,
    buyPriceMult: 1.0,
    buildCostMult: 1.0,
    forgeCostMult: 1.0,
    mercHireCostMult: 1.0,
    repairCostRatio: 0.38,  // 破损主装备修缮费占比
  },
  rules: {
    hardcoreLoseGear: false, // 默认 B（高压护心流）：战利品全失、主装备破损带回需修缮；可一键切极硬核全掉
  },
}

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj))
}

function mergeInto(target, src) {
  if (!src || typeof src !== 'object') return
  for (const k of Object.keys(target)) {
    if (src[k] === undefined) continue
    if (typeof target[k] === 'object' && target[k] !== null && !Array.isArray(target[k])) {
      mergeInto(target[k], src[k])
    } else if ((typeof src[k] === 'number' && Number.isFinite(src[k])) || typeof src[k] === 'boolean') {
      target[k] = src[k]
    }
  }
}

export const BALANCE = deepClone(DEFAULT_BALANCE)

export function loadSavedBalance() {
  try {
    const raw = localStorage.getItem(BALANCE_STORAGE_KEY)
    if (raw) mergeInto(BALANCE, JSON.parse(raw))
  } catch { /* ignore */ }
}

export function saveBalance() {
  try {
    localStorage.setItem(BALANCE_STORAGE_KEY, JSON.stringify(BALANCE))
  } catch { /* ignore */ }
}

export function resetBalance() {
  mergeInto(BALANCE, deepClone(DEFAULT_BALANCE))
  try { localStorage.removeItem(BALANCE_STORAGE_KEY) } catch { /* ignore */ }
}

export function applyDifficultyPreset(presetId) {
  const p = DIFFICULTY_PRESETS[presetId]
  if (!p) return false
  mergeInto(BALANCE, deepClone(DEFAULT_BALANCE))
  mergeInto(BALANCE, p.patch)
  saveBalance()
  return true
}

export function exportBalanceJson() {
  return JSON.stringify(BALANCE, null, 2)
}

loadSavedBalance()
