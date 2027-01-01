/**
 * 《聚义》可扩展剧情篇章与地图推进招揽引擎（声明式数据驱动架构）
 *
 * 设计目标：
 * 1. 剧情与势力招揽完全由声明式数据驱动（STORY_CHAPTERS），后续新增水泊剧情
 *    （如二龙山、祝家庄、曾头市、青州、江州、东京汴梁）只需追加章节对象或调用
 *    registerStoryChapter()，无需改动核心逻辑。
 * 2. 招揽随地图推进渐进开放：
 *    - 第一卷 · 草莽初聚：初期聚义厅仅可收纳普通草莽义士与流侠（郑虎、陈七、石秀、时迁）
 *    - 第二卷 · 联手二龙山：攻克【沧州雪原】后解锁二龙山义军（鲁智深、武松、花荣）
 *    - 第三卷 · 威震大名府：夜闯【大名府夜市】后解锁河北名将（李逵、玉麒麟·卢俊义）
 *    - 第四卷 · 天罡入云龙：攻克【黄泥冈生辰纲】后解锁天罡道法（入云龙·公孙胜）
 * 3. 每个章节自带独立解锁规则（unlockRule）、全景地图节点联动（mapNodeId）、
 *    以及首次解锁回寨时自动触发的破框立绘剧情演出（storyBeat）。
 */

export const STORY_CHAPTERS = [
  {
    id: 'ch1_grassroots',
    order: 1,
    numeral: '壹',
    title: '第一卷 · 草莽初聚',
    shortTitle: '草莽初聚',
    factionId: 'grassroots',
    factionName: '草莽义士',
    factionBadge: '草莽',
    factionColor: '#d4be96',
    mapNodeId: 'cangzhou',
    unlockRule: { type: 'always' },
    unlockHint: '兴建聚义忠义堂 Lv.1 即可招揽',
    summary: '梁山初立根基未稳，唯流民镖手、雪岭猎户与江湖游侠肯雪夜投效；先破沧州官粮方能扬名河北。',
    unlockedMercIds: ['zhenghu', 'chenqi', 'shixiu', 'shiqian'],
    storyBeat: null,
  },
  {
    id: 'ch2_erlongshan',
    order: 2,
    numeral: '贰',
    title: '第二卷 · 联手二龙山',
    shortTitle: '联手二龙',
    factionId: 'erlongshan',
    factionName: '二龙山义军',
    factionBadge: '二龙山',
    factionColor: '#f2a44e',
    mapNodeId: 'erlongshan',
    unlockRule: {
      type: 'any',
      rules: [
        { type: 'mapCleared', mapId: 'cangzhou' },
        { type: 'mapCleared', mapId: 'daming' },
        { type: 'devUnlock' },
      ],
    },
    unlockHint: '攻克【沧州雪原】并平安撤离 1 次后解锁',
    summary: '沧州劫粮声震河北，青州二龙山宝珠寺好汉遣使会盟，花和尚鲁智深、行者武松与清风山花荣愿入聚义厅共图大名府。',
    unlockedMercIds: ['luzhishen', 'wusong', 'huarong'],
    storyBeat: {
      seal: '盟',
      ceremonyTitle: '第二卷 · 二龙山来投',
      ceremonySub: '聚义厅解锁【二龙山义军】：鲁智深 · 武松 · 花荣',
      tone: 'gold',
      steps: [
        {
          speaker: '旱地忽律 · 朱贵',
          portrait: 'innkeeper',
          text: '少侠大喜！沧州风雪一战已传遍河北东路，青州【二龙山】宝珠寺今早派快马送来血书结盟！',
        },
        {
          speaker: '行者 · 武松',
          portrait: 'wusong',
          text: '洒家与鲁智深师兄、清风山花荣兄弟久慕梁山替天行道之名。既然敢动官家粮仓，咱们二龙山便与你们合兵一处！',
        },
        {
          speaker: '花和尚 · 鲁智深',
          portrait: 'monk',
          text: '哈哈痛快！此后【聚义忠义堂】可随时礼请我等二龙山好汉随行，下一步便去【大名府】掀翻梁中书的老巢！',
        },
      ],
    },
  },
  {
    id: 'ch3_daming_heist',
    order: 3,
    numeral: '叁',
    title: '第三卷 · 威震大名',
    shortTitle: '迎玉麒麟',
    factionId: 'hebei_lords',
    factionName: '河北名将',
    factionBadge: '河北名宿',
    factionColor: '#7be8b8',
    mapNodeId: 'daming',
    unlockRule: {
      type: 'any',
      rules: [
        { type: 'mapCleared', mapId: 'daming' },
        { type: 'mapCleared', mapId: 'huangnigang' },
        { type: 'devUnlock' },
      ],
    },
    unlockHint: '夜闯【大名府夜市】并平安撤离 1 次后解锁',
    summary: '夜袭大名府税库震动京畿，江州黑旋风李逵慕名奔投，河北三绝玉麒麟卢俊义亦遭构陷脱身，愿举枪棒来归。',
    unlockedMercIds: ['likui', 'lujunyi'],
    storyBeat: {
      seal: '麟',
      ceremonyTitle: '第三卷 · 玉麒麟归心',
      ceremonySub: '聚义厅解锁【河北名宿】：李逵 · 玉麒麟 卢俊义',
      tone: 'jade',
      steps: [
        {
          speaker: '旱地忽律 · 朱贵',
          portrait: 'innkeeper',
          text: '昨夜【大名府】官库失窃，梁中书气急败坏竟迁怒河北首富卢员外！铁牛李逵也顺着风声一路杀奔梁山来了！',
        },
        {
          speaker: '玉麒麟 · 卢俊义',
          portrait: 'lujunyi',
          text: '奸党当道，忠良难容。卢某半生棍棒枪法，今日既承梁山雪中送炭，愿入聚义厅共赴【黄泥冈】截断生辰纲！',
        },
      ],
    },
  },
  {
    id: 'ch4_tiangang_stars',
    order: 4,
    numeral: '肆',
    title: '第四卷 · 天罡入云',
    shortTitle: '入云出山',
    factionId: 'tiangang',
    factionName: '天罡道法',
    factionBadge: '天罡星',
    factionColor: '#96d0ff',
    mapNodeId: 'huangnigang',
    unlockRule: {
      type: 'any',
      rules: [
        { type: 'mapCleared', mapId: 'huangnigang' },
        { type: 'visionFulfilled' },
        { type: 'devUnlock' },
      ],
    },
    unlockHint: '攻克【黄泥冈生辰纲】并平安撤离 1 次后解锁',
    summary: '黄泥冈智取十万贯生辰纲惊动天象，蓟州二仙山入云龙公孙胜踏云下山入寨，以五雷天心之术助破北地未知黑域。',
    unlockedMercIds: ['gongsunsheng'],
    storyBeat: {
      seal: '雷',
      ceremonyTitle: '第四卷 · 入云龙出山',
      ceremonySub: '聚义厅解锁【天罡星宿】：入云龙 公孙胜',
      tone: 'azure',
      steps: [
        {
          speaker: '入云龙 · 公孙胜',
          portrait: 'gongsunsheng',
          text: '无量天尊。贫道在蓟州二仙山夜观星象，见水泊梁山紫气冲霄，【黄泥冈】生辰纲已归义旗之下。',
        },
        {
          speaker: '入云龙 · 公孙胜',
          portrait: 'gongsunsheng',
          text: '此后山寨前路尚有【青州】【祝家庄】【东京汴梁】诸般劫难，贫道愿携【五雷天心诀】常驻聚义厅，助少侠扫平黑雾！',
        },
      ],
    },
  },
  {
    id: 'ch5_frontier_expansion',
    order: 5,
    numeral: '伍',
    title: '第五卷 · 连破黑域（扩展卷）',
    shortTitle: '连破黑域',
    factionId: 'frontier_future',
    factionName: '四方归心',
    factionBadge: '待启新卷',
    factionColor: '#e87868',
    mapNodeId: 'bianliang',
    isFutureExtension: true,
    unlockRule: {
      type: 'all',
      rules: [
        { type: 'mapCleared', mapId: 'cangzhou' },
        { type: 'mapCleared', mapId: 'daming' },
        { type: 'mapCleared', mapId: 'huangnigang' },
        { type: 'hallLevel', level: 4 },
      ],
    },
    unlockHint: '平定北地三关且忠义堂达 Lv.4（后续可在此无缝接入祝家庄/汴梁新剧情）',
    summary: '为后续剧情预留的标准扩展卷：后续新增青州三山、祝家庄连营、江州劫法场或汴梁终战，只需向 STORY_CHAPTERS 注册新卷。',
    unlockedMercIds: [],
    storyBeat: null,
  },
]

/**
 * 动态注册新剧情篇章（供后续扩展脚本或 DLC 模块直接挂载，无需改核心代码）
 */
export function registerStoryChapter(chapterDef) {
  if (!chapterDef || !chapterDef.id) return false
  const idx = STORY_CHAPTERS.findIndex((c) => c.id === chapterDef.id)
  if (idx >= 0) STORY_CHAPTERS[idx] = { ...STORY_CHAPTERS[idx], ...chapterDef }
  else STORY_CHAPTERS.push(chapterDef)
  STORY_CHAPTERS.sort((a, b) => (a.order || 99) - (b.order || 99))
  return true
}

/**
 * 声明式解锁条件求值器（支持组合规则 all / any 及函数钩子）
 */
export function evaluateUnlockRule(rule, save) {
  if (!rule || rule.type === 'always') return true
  if (!save) return false
  if (typeof rule === 'function') return Boolean(rule(save))
  switch (rule.type) {
    case 'devUnlock':
      return Boolean(save.devUnlockAllMaps)
    case 'mapCleared':
      return Array.isArray(save.clearedMaps) && save.clearedMaps.includes(rule.mapId)
    case 'extractCount':
      return (save.extractCount || 0) >= (rule.count || 1)
    case 'hallLevel':
      return (save.camp?.hall || 0) >= (rule.level || 1)
    case 'mercHired':
      return Array.isArray(save.hiredMercs) && save.hiredMercs.includes(rule.mercId)
    case 'visionFulfilled':
      return Boolean(save.visionFulfilled)
    case 'storyFlag':
      return Boolean(save.storySeen && save.storySeen[rule.flag])
    case 'any':
      return Array.isArray(rule.rules) && rule.rules.some((r) => evaluateUnlockRule(r, save))
    case 'all':
      return Array.isArray(rule.rules) && rule.rules.every((r) => evaluateUnlockRule(r, save))
    default:
      return false
  }
}

export function getStoryChapterById(id) {
  return STORY_CHAPTERS.find((c) => c.id === id) || null
}

export function isStoryChapterUnlocked(chapterOrId, save) {
  const ch = typeof chapterOrId === 'string' ? getStoryChapterById(chapterOrId) : chapterOrId
  if (!ch) return false
  return evaluateUnlockRule(ch.unlockRule, save)
}

export function getUnlockedStoryChapters(save) {
  return STORY_CHAPTERS.filter((c) => isStoryChapterUnlocked(c, save))
}

export function getCurrentActiveStoryChapter(save) {
  const unlocked = STORY_CHAPTERS.filter((c) => !c.isFutureExtension && isStoryChapterUnlocked(c, save))
  return unlocked.length ? unlocked[unlocked.length - 1] : STORY_CHAPTERS[0]
}

export function getNextLockedStoryChapter(save) {
  return STORY_CHAPTERS.find((c) => !isStoryChapterUnlocked(c, save)) || null
}

export function getMercStoryChapter(mercId) {
  return STORY_CHAPTERS.find((c) => Array.isArray(c.unlockedMercIds) && c.unlockedMercIds.includes(mercId))
    || STORY_CHAPTERS[0]
}

/**
 * 查询某位好汉/义士当前的招揽开放状态（老存档已招募者始终保持开放不回退）
 */
export function getMercRecruitmentState(mercId, save) {
  const ch = getMercStoryChapter(mercId)
  const alreadyHired = Array.isArray(save?.hiredMercs) && save.hiredMercs.includes(mercId)
  const unlocked = alreadyHired || isStoryChapterUnlocked(ch, save)
  return {
    unlocked,
    chapter: ch,
    factionId: ch.factionId,
    factionName: ch.factionName,
    factionBadge: ch.factionBadge,
    factionColor: ch.factionColor,
    lockReason: unlocked ? '' : ch.unlockHint,
  }
}

/**
 * 记录地图通关（平安撤离即视为攻克该地，自动推动剧情卷轴与势力解锁）
 */
export function recordMapCleared(save, mapId) {
  if (!save || !mapId || mapId === 'tutorial') return false
  if (!Array.isArray(save.clearedMaps)) save.clearedMaps = []
  if (save.clearedMaps.includes(mapId)) return false
  save.clearedMaps.push(mapId)
  return true
}

/**
 * 扫描并返回所有新近满足解锁条件、尚未播放过山寨报信演出的剧情章节
 */
export function collectPendingStoryBeats(save) {
  if (!save) return []
  if (!save.storySeen || typeof save.storySeen !== 'object') save.storySeen = {}
  const pending = []
  for (const ch of STORY_CHAPTERS) {
    if (!ch.storyBeat) continue
    if (save.storySeen[ch.id]) continue
    if (isStoryChapterUnlocked(ch, save)) {
      pending.push(ch)
    }
  }
  return pending
}
