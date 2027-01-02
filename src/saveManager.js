import { createItemInstance } from './items.js'
import { isWowArt } from './artStyle.js'

/**
 * 3-Slot Local Save Manager + Onboarding Guide Milestone State
 * - Supports 3 independent save slots (`1`, `2`, `3`), active slot memory,
 *   auto-migration from v4 single-slot save, JSON backup export/import, and playtime tracking.
 */

const SLOTS_KEY = isWowArt() ? 'shuihu_wow_save_slots_v1' : 'shuihu_save_slots_v1'
const LEGACY_V4_KEY = 'shuihu_snow_stronghold_v4'

export const GUIDE_STEPS = [
  {
    id: 'buildHall',
    phase: '梁山建寨',
    title: '兴建「聚义忠义堂」',
    hint: '走近北侧发光地基按 [E] 兴建',
    mode: 'camp',
  },
  {
    id: 'departRaid',
    phase: '踏雪出征',
    title: '从「南寨出征门」入荒',
    hint: '行至正南红菱寨门按 [E] 或 [G]',
    mode: 'camp',
  },
  {
    id: 'lootContainer',
    phase: '荒野搜刮',
    title: '翻找物资与建寨建材',
    hint: '靠近木箱按 [E] 搜集建材奇珍',
    mode: 'raid',
  },
  {
    id: 'secureItem',
    phase: '保底策略',
    title: '锁 1 件重宝入「暗袋」',
    hint: '左键抓物品点最右暗袋战死不掉',
    mode: 'raid',
  },
  {
    id: 'heistInteract',
    phase: '双轨劫案',
    title: '探访商铺或后门盗密押',
    hint: '前门买卖强抢 · 青蓝后门偷暗码',
    mode: 'raid',
  },
  {
    id: 'extractSuccess',
    phase: '满载撤离',
    title: '抵达渡口/狼烟点火撤离',
    hint: '循红菱「撤」点火坚守带回建寨',
    mode: 'raid',
  },
]

export function createFreshSaveData(slotId = 1, name = null) {
  return {
    slotId,
    name: name || `存档 ${['一', '二', '三'][slotId - 1] || slotId} · 归舟`,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    playSeconds: 0,
    totalSilver: 140,
    mats: { timber: 1, iron: 0, herb: 1 },
    camp: { hall: 0, smith: 0, clinic: 0, tavern: 0, watchtower: 0, refugee: 1 },
    refugeeCount: 3,
    totalRescued: 0,
    refugeeGiftPending: true,
    hiredMercs: [],
    deployedMercs: [],
    extractCount: 0,
    raidCount: 0,
    bestHaul: 0,
    stash: [
      createItemInstance('bing', 0, 2),
      createItemInstance('bandage', 0, 1),
    ],
    selectedMapId: 'tutorial',
    tutorialDone: false,
    clearedMaps: [],
    storySeen: {},
    devUnlockAllMaps: false,
    introSeen: false,
    openingGiftDone: false,
    visionFulfilled: false,
    traits: [],
    starterWeapon: 'staff',
    learnedSkills: ['basic_snow_slash'],
    equippedSkills: ['basic_snow_slash', null],
    guideDone: {},
  }
}

export function normalizeSaveData(raw, slotId = 1) {
  if (!raw || typeof raw !== 'object') return createFreshSaveData(slotId)
  const rawLearned = Array.isArray(raw.learnedSkills) ? raw.learnedSkills.filter((x) => typeof x === 'string') : []
  const learnedSet = new Set(['basic_snow_slash', ...rawLearned])
  const rawEq = Array.isArray(raw.equippedSkills) ? raw.equippedSkills : ['basic_snow_slash', null]
  const eq0 = typeof rawEq[0] === 'string' && learnedSet.has(rawEq[0]) ? rawEq[0] : 'basic_snow_slash'
  const eq1 = typeof rawEq[1] === 'string' && learnedSet.has(rawEq[1]) && rawEq[1] !== eq0 ? rawEq[1] : null
  return {
    slotId,
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : `存档 ${['一', '二', '三'][slotId - 1] || slotId} · 归舟`,
    createdAt: Number.isFinite(raw.createdAt) ? raw.createdAt : Date.now(),
    updatedAt: Number.isFinite(raw.updatedAt) ? raw.updatedAt : Date.now(),
    playSeconds: Number.isFinite(raw.playSeconds) ? raw.playSeconds : 0,
    totalSilver: Number.isFinite(raw.totalSilver) ? raw.totalSilver : 140,
    mats: {
      timber: raw.mats?.timber ?? 1,
      iron: raw.mats?.iron ?? 0,
      herb: raw.mats?.herb ?? 1,
    },
    camp: {
      hall: raw.camp?.hall || 0,
      smith: raw.camp?.smith || 0,
      clinic: raw.camp?.clinic || 0,
      tavern: raw.camp?.tavern || 0,
      watchtower: raw.camp?.watchtower || 0,
      refugee: Math.max(1, raw.camp?.refugee ?? 1),
    },
    refugeeCount: Number.isFinite(raw.refugeeCount) ? Math.max(3, raw.refugeeCount) : 3,
    totalRescued: Number.isFinite(raw.totalRescued) ? Math.max(0, raw.totalRescued) : 0,
    refugeeGiftPending: raw.refugeeGiftPending !== undefined ? Boolean(raw.refugeeGiftPending) : true,
    hiredMercs: Array.isArray(raw.hiredMercs) ? raw.hiredMercs : [],
    deployedMercs: Array.isArray(raw.deployedMercs) ? raw.deployedMercs : [],
    extractCount: raw.extractCount || 0,
    raidCount: raw.raidCount || 0,
    bestHaul: raw.bestHaul || 0,
    stash: Array.isArray(raw.stash) ? raw.stash : [],
    selectedMapId: typeof raw.selectedMapId === 'string' && ['tutorial', 'cangzhou', 'daming', 'huangnigang'].includes(raw.selectedMapId)
      ? raw.selectedMapId
      : ((raw.extractCount || 0) > 0 || raw.tutorialDone ? 'cangzhou' : 'tutorial'),
    tutorialDone: Boolean(raw.tutorialDone),
    clearedMaps: (() => {
      const set = new Set(Array.isArray(raw.clearedMaps) ? raw.clearedMaps.filter((x) => typeof x === 'string') : [])
      // Backward-compatible migration for existing saves created before clearedMaps tracking
      const hired = Array.isArray(raw.hiredMercs) ? raw.hiredMercs : []
      if (raw.visionFulfilled) { set.add('cangzhou'); set.add('daming'); set.add('huangnigang') }
      else if (hired.includes('likui') || hired.includes('lujunyi')) { set.add('cangzhou'); set.add('daming') }
      else if (hired.includes('wusong') || hired.includes('huarong') || hired.includes('luzhishen')) { set.add('cangzhou') }
      return Array.from(set)
    })(),
    storySeen: raw.storySeen && typeof raw.storySeen === 'object' ? { ...raw.storySeen } : {},
    devUnlockAllMaps: Boolean(raw.devUnlockAllMaps),
    introSeen: Boolean(raw.introSeen),
    openingGiftDone: Boolean(raw.openingGiftDone),
    visionFulfilled: Boolean(raw.visionFulfilled),
    traits: Array.isArray(raw.traits) ? raw.traits : [],
    starterWeapon: typeof raw.starterWeapon === 'string' ? raw.starterWeapon : 'staff',
    learnedSkills: Array.from(learnedSet),
    equippedSkills: [eq0, eq1],
    guideDone: raw.guideDone && typeof raw.guideDone === 'object' ? { ...raw.guideDone } : {},
  }
}

export function formatSaveTimestamp(ts) {
  if (!ts) return '—'
  const d = new Date(ts)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getMonth() + 1}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function formatPlayTime(sec) {
  const s = Math.max(0, Math.floor(sec || 0))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  if (h > 0) return `${h}时${String(m).padStart(2, '0')}分`
  return `${m}分${String(s % 60).padStart(2, '0')}秒`
}

export function getCampTotalLevel(camp) {
  if (!camp) return 0
  return (camp.hall || 0) + (camp.smith || 0) + (camp.clinic || 0) + (camp.tavern || 0) + (camp.watchtower || 0) + (camp.refugee || 0)
}

export class SaveSlotManager {
  constructor() {
    this.store = this._loadStore()
  }

  _loadStore() {
    try {
      const raw = localStorage.getItem(SLOTS_KEY)
      if (raw) {
        const parsed = JSON.parse(raw)
        if (parsed && typeof parsed === 'object' && parsed.slots) {
          return {
            lastSlotId: parsed.lastSlotId || null,
            slots: {
              1: parsed.slots[1] ? normalizeSaveData(parsed.slots[1], 1) : null,
              2: parsed.slots[2] ? normalizeSaveData(parsed.slots[2], 2) : null,
              3: parsed.slots[3] ? normalizeSaveData(parsed.slots[3], 3) : null,
            },
          }
        }
      }
      // Seamless auto-migration from single-slot v4 save into Slot 1!
      const legacy = localStorage.getItem(LEGACY_V4_KEY)
      if (legacy) {
        const migrated = normalizeSaveData(JSON.parse(legacy), 1)
        const s = { lastSlotId: 1, slots: { 1: migrated, 2: null, 3: null } }
        localStorage.setItem(SLOTS_KEY, JSON.stringify(s))
        return s
      }
    } catch { /* ignore */ }
    return { lastSlotId: null, slots: { 1: null, 2: null, 3: null } }
  }

  _flush() {
    try {
      localStorage.setItem(SLOTS_KEY, JSON.stringify(this.store))
    } catch { /* ignore */ }
  }

  listSlots() {
    return [1, 2, 3].map((id) => ({ slotId: id, data: this.store.slots[id] || null }))
  }

  hasAnySave() {
    return Boolean(this.store.slots[1] || this.store.slots[2] || this.store.slots[3])
  }

  getPreferredContinueSlotId() {
    if (this.store.lastSlotId && this.store.slots[this.store.lastSlotId]) return this.store.lastSlotId
    for (const id of [1, 2, 3]) if (this.store.slots[id]) return id
    return null
  }

  getFirstEmptySlotId() {
    for (const id of [1, 2, 3]) if (!this.store.slots[id]) return id
    return 1
  }

  getSlot(slotId) {
    return this.store.slots[slotId] ? normalizeSaveData(this.store.slots[slotId], slotId) : null
  }

  saveToSlot(slotId, data) {
    const clean = normalizeSaveData(data, slotId)
    clean.updatedAt = Date.now()
    this.store.slots[slotId] = clean
    this.store.lastSlotId = slotId
    this._flush()
    return clean
  }

  createNewInSlot(slotId) {
    const fresh = createFreshSaveData(slotId)
    return this.saveToSlot(slotId, fresh)
  }

  deleteSlot(slotId) {
    this.store.slots[slotId] = null
    if (this.store.lastSlotId === slotId) {
      this.store.lastSlotId = this.getPreferredContinueSlotId()
    }
    this._flush()
  }

  exportSlotJson(slotId) {
    const d = this.store.slots[slotId]
    if (!d) return null
    return JSON.stringify({ version: 1, game: 'shuihu-extraction', save: d }, null, 2)
  }

  importSlotJson(slotId, jsonStr) {
    const parsed = JSON.parse(jsonStr)
    const raw = parsed?.save || parsed
    if (!raw || typeof raw !== 'object' || (!('totalSilver' in raw) && !('camp' in raw))) {
      throw new Error('存档格式不正确')
    }
    return this.saveToSlot(slotId, raw)
  }
}

export function getActiveGuideStep(save, sceneMode) {
  const done = save?.guideDone || {}
  // First try an uncompleted step matching current sceneMode, else first uncompleted overall
  const modeMatch = GUIDE_STEPS.find((s) => !done[s.id] && s.mode === sceneMode)
  if (modeMatch) return modeMatch
  return GUIDE_STEPS.find((s) => !done[s.id]) || null
}

export function getGuideProgress(save) {
  const done = save?.guideDone || {}
  let count = 0
  for (const s of GUIDE_STEPS) if (done[s.id]) count++
  return { doneCount: count, total: GUIDE_STEPS.length, allDone: count >= GUIDE_STEPS.length }
}
