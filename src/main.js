import * as THREE from 'three'
import { WORLD, WINTER_MOODS } from './config.js'
import { BALANCE } from './balance.js'
import { STAGE_MAPS, STAGE_MAP_LIST, getMapById, isMapUnlocked, getMapUnlockHint } from './maps.js'
import {
  CAMPAIGN_NODES,
  CampaignWorldMapRenderer,
  getCampaignNodeById,
  computeGrandVision,
} from './campaignMap.js'
import {
  STORY_CHAPTERS,
  registerStoryChapter,
  isStoryChapterUnlocked,
  getCurrentActiveStoryChapter,
  getNextLockedStoryChapter,
  getMercRecruitmentState,
  recordMapCleared,
  collectPendingStoryBeats,
  getStoryChapterById,
} from './storyCampaign.js'
import { buildMapWorld } from './worldMaps.js'
import {
  OPENING_CUTSCENES, CAMP_OPENING_SCRIPT, getOpeningCgSrc, drawOpeningAtmosphere,
} from './openingSystem.js'
import {
  ITEMS, RARITY, MARKET_STOCK, createItemInstance, getItemDef,
  getItemMaxStack, isBeltEligible, canStackWith,
} from './items.js'
import { highlightText, buildItemHighlightPillsHtml } from './textHighlight.js'
import { getPixelIcon } from './pixelIcons.js'
import {
  installOctopathUIArt,
  getBrushCloseSvg,
  drawHeroPaperDoll,
  getCharacterPixelPortrait,
  applyWanderingSwordPortrait,
  TOME_UI_ASSETS,
} from './uiArt.js'
import { installWuxiaCursorSystem, WUXIA_CURSORS } from './cursorSystem.js'
import { createMobileControls, detectMobileTouchDevice } from './mobileControls.js'
import { isWowArt } from './artStyle.js'
import { WOW_QILIN_ENDCAP } from '../wow/src/wowAssets.js'
import { createProceduralTextures } from './textures.js'
import { createGlobalUniforms } from './pixelMaterial.js'
import { PixelRenderer } from './pixelRenderer.js'
import { buildExtractionWorld, getTerrainHeight } from './world.js'
import { CAMP_WORLD, buildStrongholdWorld, getCampTerrainHeight } from './campWorld.js'
import { BLACK_MARKET_WORLD, buildBlackMarketWorld, getBlackMarketTerrainHeight } from './blackMarketWorld.js'
import { EffectsSystem } from './effects.js'
import { SkillManager, SKILLS, SKILL_ORDER, getSkillByMercId } from './skillSystem.js'
import {
  HeroController, EnemyAgent, ArrowSystem, MercenaryAlly,
  CampMercenaryWanderer, CampRefugeeVillager, buildEncounterNpc, buildShopkeeperNpc,
} from './character.js'
import { createEncounters } from './encounters.js'
import {
  KEYBIND_ACTIONS,
  RESERVED_CODES,
  getDefaultKeybinds,
  loadKeybinds,
  saveKeybinds,
  formatKeyCode,
  formatKeyShort,
  matchesKeybind,
} from './keybinds.js'
import { AudioEngine } from './audio.js'
import { MapAndLabelUI } from './mapUI.js'
import {
  CAMP_BUILDINGS, MERCENARIES,
  getScaledBuildCost, getForgeCost, getMaxDeployableMercs, getRefugeeCapacity, getSellPriceMultiplier,
} from './baseCamp.js'
import { DevBalanceConsole } from './devConsole.js'
import {
  SaveSlotManager, GUIDE_STEPS, createFreshSaveData,
  formatSaveTimestamp, formatPlayTime, getCampTotalLevel,
  getActiveGuideStep, getGuideProgress,
} from './saveManager.js'

const LOADING_TIPS = [
  '成功撤离方能将「杉木 / 精铁 / 草药」带回 3D 梁山聚义寨兴建扩充；若不幸战死，仅「贴身暗袋」里的 1 件重宝得以保全！',
  '梁府当铺与大名府税库均有小地图「青蓝后门」：绕后寻《密押账册》可 0 警力无声开金库！',
  '进入商铺前门可和平买卖销赃；若当众拔刀、偷陈列展柜或强抢钱柜，店内钢蓝点护院会第一时间先动手拿人！',
  '在 3D 梁山聚义寨兴建「聚义忠义堂 Lv.1」即可招募石秀、时迁、花荣、武松、李逵五位 3D 好汉随行作战，并可向其请教专属绝学（按 Q / R 施放）！',
  '随时按 F9 可打开研发平衡控制台，实时查看所有宝箱的 % 掉率并拖动滑块热调全游戏数值。',
]

function delayMs(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function cloneMood(p) {
  return {
    id: p.id, label: p.label,
    chillRate: p.chillRate, snowIntensity: p.snowIntensity, snowCover: p.snowCover,
    bg: p.bg.clone(), fogColor: p.fogColor.clone(), fogNear: p.fogNear, fogFar: p.fogFar,
    heightFogColor: p.heightFogColor.clone(), heightFogTop: p.heightFogTop, heightFogDensity: p.heightFogDensity,
    sunDir: p.sunDir.clone(), sunColor: p.sunColor.clone(), sunIntensity: p.sunIntensity,
    skyAmbient: p.skyAmbient.clone(), groundAmbient: p.groundAmbient.clone(),
    shadowTint: p.shadowTint.clone(), foliageMoodTint: p.foliageMoodTint.clone(),
    outlineTint: p.outlineTint.clone(), depthEdgeStrength: p.depthEdgeStrength,
    normalHighlight: p.normalHighlight, normalCrease: p.normalCrease, lightSteps: p.lightSteps,
    fireLightIntensity: p.fireLightIntensity, lanternLightIntensity: p.lanternLightIntensity,
    shaftStrength: p.shaftStrength, shaftColor: p.shaftColor.clone(),
    bloomStrength: p.bloomStrength, bloomThreshold: p.bloomThreshold,
    waterTint: p.waterTint.clone(), waterReflect: p.waterReflect,
  }
}

function lerpMood(cur, dst, t) {
  cur.id = dst.id; cur.label = dst.label
  cur.chillRate = THREE.MathUtils.lerp(cur.chillRate, dst.chillRate, t)
  cur.snowIntensity = THREE.MathUtils.lerp(cur.snowIntensity, dst.snowIntensity, t)
  cur.snowCover = THREE.MathUtils.lerp(cur.snowCover, dst.snowCover, t)
  cur.bg.lerp(dst.bg, t); cur.fogColor.lerp(dst.fogColor, t)
  cur.fogNear = THREE.MathUtils.lerp(cur.fogNear, dst.fogNear, t)
  cur.fogFar = THREE.MathUtils.lerp(cur.fogFar, dst.fogFar, t)
  cur.heightFogColor.lerp(dst.heightFogColor, t)
  cur.heightFogTop = THREE.MathUtils.lerp(cur.heightFogTop, dst.heightFogTop, t)
  cur.heightFogDensity = THREE.MathUtils.lerp(cur.heightFogDensity, dst.heightFogDensity, t)
  cur.sunDir.lerp(dst.sunDir, t).normalize()
  cur.sunColor.lerp(dst.sunColor, t)
  cur.sunIntensity = THREE.MathUtils.lerp(cur.sunIntensity, dst.sunIntensity, t)
  cur.skyAmbient.lerp(dst.skyAmbient, t); cur.groundAmbient.lerp(dst.groundAmbient, t)
  cur.shadowTint.lerp(dst.shadowTint, t); cur.foliageMoodTint.lerp(dst.foliageMoodTint, t)
  cur.outlineTint.lerp(dst.outlineTint, t)
  cur.depthEdgeStrength = THREE.MathUtils.lerp(cur.depthEdgeStrength, dst.depthEdgeStrength, t)
  cur.normalHighlight = THREE.MathUtils.lerp(cur.normalHighlight, dst.normalHighlight, t)
  cur.normalCrease = THREE.MathUtils.lerp(cur.normalCrease, dst.normalCrease, t)
  cur.fireLightIntensity = THREE.MathUtils.lerp(cur.fireLightIntensity, dst.fireLightIntensity, t)
  cur.lanternLightIntensity = THREE.MathUtils.lerp(cur.lanternLightIntensity, dst.lanternLightIntensity, t)
  cur.shaftStrength = THREE.MathUtils.lerp(cur.shaftStrength, dst.shaftStrength, t)
  cur.shaftColor.lerp(dst.shaftColor, t)
  cur.bloomStrength = THREE.MathUtils.lerp(cur.bloomStrength, dst.bloomStrength, t)
  cur.bloomThreshold = THREE.MathUtils.lerp(cur.bloomThreshold, dst.bloomThreshold, t)
  cur.waterTint.lerp(dst.waterTint, t)
  cur.waterReflect = THREE.MathUtils.lerp(cur.waterReflect, dst.waterReflect, t)
}

const VAULT_SHORT_NAMES = {
  silk: '当铺',
  tax: '官银库',
  shrine: '山神庙',
  curio: '古玩阁',
  campVault: '军营库',
  ridgeVault: '哨卡库',
}

const SHOP_BUY_STOCK = [
  { id: 'bing', price: 34 },
  { id: 'beef', price: 108 },
  { id: 'wine', price: 118 },
  { id: 'bandage', price: 52 },
  { id: 'salve', price: 145 },
  { id: 'lime', price: 92 },
  { id: 'intelMap', price: 175 },
  { id: 'signalArrow', price: 235 },
]

function boot() {
  // Synthesize & mount 《大侠立志传》 ink-wash mountain backdrop & crimson brushstroke close buttons
  installOctopathUIArt()
  installWuxiaCursorSystem()
  /* global __JUYI_WOW_ART__ */
  if (typeof __JUYI_WOW_ART__ !== 'undefined' ? __JUYI_WOW_ART__ : isWowArt()) {
    document.body.classList.add('art-wow')
    // Mount young protagonist 归舟's gilded circular WoW Hero Medallion onto Top-Left Vital Strip
    const topStrip = document.getElementById('dx-top-strip')
    if (topStrip && !document.getElementById('wow-hero-medallion')) {
      const med = document.createElement('div')
      med.id = 'wow-hero-medallion'
      med.className = 'wow-hero-medallion'
      med.innerHTML = `<img src="${getCharacterPixelPortrait('linchong')}" alt="归舟" />`
      topStrip.prepend(med)
    }
    // Mount Twin Carved Bronze Qilin Guardians flanking the ENTIRE Desktop Action Bar!
    const invBar = document.getElementById('ds-inv-bar')
    if (invBar && !invBar.querySelector('.wow-bar-qilin')) {
      const ql = document.createElement('img')
      ql.className = 'wow-bar-qilin left'
      ql.src = WOW_QILIN_ENDCAP
      ql.alt = ''
      const qr = document.createElement('img')
      qr.className = 'wow-bar-qilin right'
      qr.src = WOW_QILIN_ENDCAP
      qr.alt = ''
      invBar.appendChild(ql)
      invBar.appendChild(qr)
    }
    const kicker = document.querySelector('.title-kicker')
    if (kicker) kicker.textContent = '北宋宣和 · 魔兽画风 3D 版'
  }
  const closeSvg = getBrushCloseSvg()
  document.querySelectorAll('.brush-close-btn').forEach((btn) => { btn.innerHTML = closeSvg })

  // Mount crisp 16x16 pixel sprites across HUD, Camp Overlay & Modals
  const setImg = (id, key) => { const el = document.getElementById(id); if (el) el.src = getPixelIcon(key) }
  setImg('ico-hp', 'hudHp')
  setImg('ico-wm', 'hudWarmth')
  setImg('hud-ico-silver', 'ingot')
  setImg('tab-ico-map', 'uiMap')
  setImg('tab-ico-bag', 'sackPack')
  setImg('tab-ico-stealth', 'uiStealth')
  setImg('tab-ico-dev', 'uiGear')
  setImg('tab-ico-help', 'uiHelp')
  for (const pre of ['res-ico', 'chud-ico']) {
    setImg(`${pre}-silver`, 'ingot')
    setImg(`${pre}-timber`, 'timber')
    setImg(`${pre}-iron`, 'ironIngot')
    setImg(`${pre}-herb`, 'herbBundle')
  }
  setImg('bm-ico-silver', 'ingot')

  const canvas = document.getElementById('gl-canvas')
  const textures = createProceduralTextures()
  const globalUniforms = createGlobalUniforms(textures.white)
  const getRealViewport = () => {
    const vv = window.visualViewport
    const w = Math.max(240, Math.round(vv ? Math.min(window.innerWidth, vv.width) : window.innerWidth))
    const h = Math.max(200, Math.round(vv ? Math.min(window.innerHeight, vv.height) : window.innerHeight))
    return { w, h }
  }
  const initVp = getRealViewport()
  document.documentElement.style.setProperty('--app-w', `${initVp.w}px`)
  document.documentElement.style.setProperty('--app-h', `${initVp.h}px`)
  const pixelRenderer = new PixelRenderer(canvas, globalUniforms)
  pixelRenderer.resize(initVp.w, initVp.h)

  const audio = new AudioEngine()
  const mapUI = new MapAndLabelUI()
  const saveMgr = new SaveSlotManager()
  let activeSlotId = saveMgr.getPreferredContinueSlotId() || 1
  let save = saveMgr.getSlot(activeSlotId) || createFreshSaveData(activeSlotId)

  let autosavePillTimer = 0
  const autosavePillEl = document.getElementById('autosave-pill')
  function persistSave(dataObj = save, showPill = true, customText = null) {
    if (!activeSlotId) return
    saveMgr.saveToSlot(activeSlotId, dataObj)
    if (showPill) {
      autosavePillEl.textContent = customText || '已存档'
      autosavePillEl.classList.add('show')
      autosavePillTimer = 1.6
    }
  }

  let scene = null
  let world = null
  let effects = null
  let hero = null
  let arrowSys = null
  let skillMgr = null
  let combatBgmEngageTimer = 0
  let combatBgmHoldTimer = 0
  let enemies = []
  let allies = []
  let campResidents = []
  let campRefugees = []
  let encounters = []

  // Lifecycle UI & 3D Scene State ('camp' | 'blackmarket' | 'raid')
  let sceneMode = 'camp'
  let titleOpen = true
  let loadingBusy = true
  let transitionToken = 0
  let stashModalOpen = false
  let selectedStashIdx = -1
  let activeBmVendorId = null
  let raidResultOpen = false
  let outcomeStinger = null // { mode: 'victory'|'defeat', elapsed, totalSec, minSkipSec, onDone, finishing }
  let ceremonyTimer = null
  const outcomeStingerEl = document.getElementById('outcome-stinger')
  const osTitleEl = document.getElementById('os-title')
  const osSealEl = document.getElementById('os-seal')
  const osSubEl = document.getElementById('os-sub')
  const ceremonyBannerEl = document.getElementById('ceremony-banner')
  const cbSealEl = document.getElementById('cb-seal')
  const cbTitleEl = document.getElementById('cb-title')
  const cbSubEl = document.getElementById('cb-sub')
  let activePlotDrawer = null
  let saveModalOpen = false
  let pauseModalOpen = false
  let guideModalOpen = false
  let keybindsModalOpen = false
  let listeningKeybindId = null
  let keybinds = loadKeybinds()
  let tutorialStage = 0 // 0=loot, 1=secure, 2=dodge, 3=combat, 4=vault/code, 5=extract
  let tutorialHealTipped = false
  let tutorialPrevDodgeState = false
  let openSlipMenu = null
  let pendingDeleteSlot = null
  let pendingImportSlot = null
  let playTimeSyncAccum = 0
  let hpRevealTimer = 0

  let raidTime = 0
  let raidKills = 0
  let raidEncountersDone = 0
  let raidRescuedRefugees = 0
  let raidSeed = 2026
  let carrySilver = 100       // 出征前玩家自选携带出寨的随身盘缠（阵亡全落！）
  let raidSilver = 0          // 局内当前随身携带的盘缠银两
  let raidBroughtSilver = 0   // 本局出征时从寨库带出的初始盘缠
  let warned90s = false
  let warned30s = false
  let carryFromStash = []
  let stealthToggle = false
  let selectedCampPlotId = 'hall'
  let campFocusPlotId = null
  let invTab = 'bag'
  let invCat = 'all'
  let selectedTomeSkillId = 'basic_snow_slash'
  let eventLogLines = []

  // In-Store Security First-Responder + GTA 1–5★ Wanted Police State
  let wantedStars = 0
  let wantedWaveTimer = 14
  let wantedCooldownTimer = 0
  let wantedCombatEscCd = 0
  let policeSpawnSeq = 1
  let pendingShopAlarm = null // { shopId, shopName, timer, stars, reason }
  let alertedShops = new Set()
  let knownCodes = new Set()
  let activeVault = null
  let vaultDigits = [1, 1, 1, 1]
  let activeShop = null

  let targetMood = WINTER_MOODS.autumnDusk
  let moodOverride = null
  const liveMood = cloneMood(WINTER_MOODS.autumnDusk)
  let activeMapDef = STAGE_MAPS.cangzhou
  let departModalOpen = false
  let cutsceneOpen = false
  let cutsceneIdx = 0
  let cutsceneOnDone = null
  let campDlgOpen = false
  let campDlgStep = 0
  let campDlgNpc = null

  function getRaidHeight(x, z) {
    return (world && world.getTerrainHeight ? world.getTerrainHeight : getTerrainHeight)(x, z)
  }
  function getVaultShortName(vid) {
    return activeMapDef?.vaultShortNames?.[vid] || VAULT_SHORT_NAMES[vid] || vid
  }

  let equip = { weapon: null, armor: null, backpack: null }
  let belt = [null, null, null, null] // 4 independent quick slots (1-4), never steals bag loot space!
  let bag = []                        // 16-28 stackable loot backpack!
  let secureSlots = [null]            // 1-2 secure pouches (Hall Lv.2 unlocks 2nd pouch!)
  let ferryFrozen = false
  let blizzardSurgeNotified = false
  let hunterTimer = 145
  let heavyHunterSpawned = false
  let lastDisengageNoticeTime = -99
  let announcedDangerZones = new Set()
  let selectedBagIdx = -1
  let selectedInvSource = 'bag'
  let heldCursor = null
  let invOpen = false
  let activeEncounter = null
  let liveLoot = null
  let extracting = null
  let activeInteract = null

  let camYaw = Math.PI * 0.14
  let camPitch = 0.58
  let camZoom = 12.2
  const camTarget = new THREE.Vector3(0, 1.2, 5.2)
  let hitStopTimer = 0
  let shakeMag = 0
  const shakeOffset = new THREE.Vector3()
  let prevHp = 100, prevWarmth = 82

  // UI Refs
  const hudEl = document.getElementById('hud')
  const campHudEl = document.getElementById('camp-hud')
  const bmHudEl = document.getElementById('bm-hud')
  const campPinLayerEl = document.getElementById('camp-facility-pins')
  const hpGhostEl = document.getElementById('hp-ghost')
  const hpStatusWordEl = document.getElementById('hp-status-word')
  const wmStatusWordEl = document.getElementById('wm-status-word')
  const stamStatusWordEl = document.getElementById('stam-status-word')
  const blizzardArcEl = document.getElementById('blizzard-arc')
  const hudBagBadgeEl = document.getElementById('hud-bag-badge')
  const wingBagCntEl = document.getElementById('wing-bag-cnt')
  const eventLogEl = document.getElementById('event-log')
  const toastEl = document.getElementById('toast')
  const toastTxtEl = document.getElementById('toast-txt')
  const tooltipEl = document.getElementById('ds-tooltip')
  const cursorGhost = document.getElementById('cursor-ghost')
  const cursorGhostImg = document.getElementById('cursor-ghost-img')
  const stashModal = document.getElementById('stash-modal')
  const bmVendorModal = document.getElementById('bm-vendor-modal')
  const raidResultModal = document.getElementById('raid-result-modal')
  const invModal = document.getElementById('inv-modal')
  const vaultModal = document.getElementById('vault-modal')
  const shopModal = document.getElementById('shop-modal')
  const encDock = document.getElementById('enc-dock')
  const lootDrawer = document.getElementById('loot-drawer')
  const plotDrawerEl = document.getElementById('plot-drawer')
  let mobileCtrl = null
  const stamTrackWrap = document.getElementById('stam-track-wrap')
  const stealthTabBtn = document.getElementById('btn-toggle-stealth')
  const devTabBtn = document.getElementById('btn-toggle-dev')
  const hudPoi = document.getElementById('hud-poi')
  const hudLootVal = document.getElementById('hud-loot-val')
  const hudPhase = document.getElementById('hud-phase')
  const hudClock = document.getElementById('hud-clock')
  const clockHand = document.getElementById('clock-hand')
  const raidLockoutRow = document.getElementById('raid-lockout-row')
  const hudLockoutLbl = document.getElementById('hud-lockout-lbl')
  const hudCountdown = document.getElementById('hud-countdown')
  const raidUrgentBannerEl = document.getElementById('raid-urgent-banner')
  const raidUrgentLblEl = document.getElementById('raid-urgent-lbl')
  const raidUrgentTimeEl = document.getElementById('raid-urgent-time')
  const liqHp = document.getElementById('liq-hp'), numHp = document.getElementById('num-hp'), badgeHp = document.getElementById('badge-hp'), arrHp = document.getElementById('arr-hp')
  const liqWarmth = document.getElementById('liq-warmth'), numWarmth = document.getElementById('num-warmth'), badgeWarmth = document.getElementById('badge-warmth'), arrWarmth = document.getElementById('arr-warmth')
  const barStam = document.getElementById('bar-stam')
  const statusTagsEl = document.getElementById('status-tags')
  const allyHudStripEl = document.getElementById('ally-hud-strip')
  let allyHudSig = ''
  function updateAllyHudStrip() {
    if (!allyHudStripEl) return
    if (sceneMode !== 'raid' || titleOpen || !allies || allies.length === 0) {
      allyHudStripEl.classList.remove('show')
      return
    }
    allyHudStripEl.classList.add('show')
    const sig = allies.map((a) => a.id).join(',')
    if (allyHudSig !== sig) {
      allyHudSig = sig
      allyHudStripEl.innerHTML = allies.map((a, idx) => `
        <div class="dx-ally-hud-card" data-ally-card="${idx}">
          <div class="dx-ally-ava"><img src="${getCharacterPixelPortrait(a.id)}" alt="${a.name}" /></div>
          <div class="dx-ally-info">
            <div class="dx-ally-top"><span class="dx-ally-nm">${a.name}</span><span class="dx-ally-hp-txt" data-ally-txt="${idx}">${a.hp}/${a.maxHp}</span></div>
            <div class="dx-ally-bar"><div class="dx-ally-fill" data-ally-fill="${idx}" style="width:100%"></div></div>
          </div>
        </div>
      `).join('')
    }
    for (let i = 0; i < allies.length; i++) {
      const a = allies[i]
      const card = allyHudStripEl.children[i]
      if (!card) continue
      const pct = a.downed ? 0 : Math.max(0, Math.min(100, (a.hp / a.maxHp) * 100))
      const hurt = !a.downed && pct <= 45
      card.classList.toggle('downed', Boolean(a.downed))
      card.classList.toggle('hurt', hurt)
      const txtEl = card.querySelector(`[data-ally-txt="${i}"]`)
      const fillEl = card.querySelector(`[data-ally-fill="${i}"]`)
      if (txtEl) txtEl.textContent = a.downed ? '已撤回' : `${Math.ceil(a.hp)}/${a.maxHp}${a.inCombat ? ' 战' : ''}`
      if (fillEl) fillEl.style.width = `${pct.toFixed(1)}%`
    }
  }
  const securityBarEl = document.getElementById('security-bar')
  const securityTxtEl = document.getElementById('security-txt')
  const wantedBarEl = document.getElementById('wanted-bar')
  const wantedStarsEl = document.getElementById('wanted-stars')
  const wantedSubEl = document.getElementById('wanted-sub')
  const extractBanner = document.getElementById('extract-banner')
  const extractTitle = document.getElementById('extract-title')
  const extractFill = document.getElementById('extract-fill')
  const dangerVignetteEl = document.getElementById('danger-vignette')
  const channelBarEl = document.getElementById('channel-bar')
  const channelTitleEl = document.getElementById('channel-title')
  const channelFillEl = document.getElementById('channel-fill')

  let toastTimer = 0
  function renderEventLog() {
    if (!eventLogEl) return
    eventLogEl.innerHTML = eventLogLines.map((l) => `<div class="dx-log-line">${l.html}</div>`).join('')
  }
  function pushEventLog(msg) {
    if (!eventLogEl || !msg) return
    eventLogLines.push({ html: highlightText(msg, 'dark'), ttl: 6.0 })
    if (eventLogLines.length > 3) eventLogLines.shift()
    renderEventLog()
  }
  function showToast(msg, dur = 2.4) {
    if (!msg) return
    if (toastTxtEl) toastTxtEl.innerHTML = highlightText(msg, 'parch')
    else toastEl.innerHTML = highlightText(msg, 'parch')
    toastEl.classList.add('show')
    toastTimer = dur
    if (sceneMode === 'raid' && !titleOpen) pushEventLog(msg)
  }

  function ensureHeroSkills() {
    if (!Array.isArray(save.learnedSkills)) save.learnedSkills = ['basic_snow_slash']
    if (!save.learnedSkills.includes('basic_snow_slash')) save.learnedSkills.unshift('basic_snow_slash')
    if (!Array.isArray(save.equippedSkills) || save.equippedSkills.length < 2) {
      save.equippedSkills = ['basic_snow_slash', null]
    }
    if (!save.equippedSkills[0] || !save.learnedSkills.includes(save.equippedSkills[0])) {
      save.equippedSkills[0] = 'basic_snow_slash'
    }
    if (save.equippedSkills[1] && (!save.learnedSkills.includes(save.equippedSkills[1]) || save.equippedSkills[1] === save.equippedSkills[0])) {
      save.equippedSkills[1] = null
    }
  }

  function learnHeroSkill(mercId, free = false) {
    ensureHeroSkills()
    const m = MERCENARIES.find((x) => x.id === mercId)
    const sk = getSkillByMercId(mercId)
    if (!m || !sk) return false
    if (!free && !save.hiredMercs.includes(mercId)) {
      showToast(`请先招募【${m.title} · ${m.name}】入寨，再请教其绝学！`, 2.6)
      return false
    }
    if (save.learnedSkills.includes(sk.id)) {
      showToast(`你已习得【${sk.name}】，可在武学栏配至 Q / R 使用！`, 2.2)
      return true
    }
    const cost = free ? 0 : (sk.learnCost || 60)
    if (cost > 0 && save.totalSilver < cost) {
      showToast(`请教【${sk.name}】需备酒礼 ${cost} 纹银（或带${m.name}撤离生还 1 次免费顿悟）`, 3.0)
      return false
    }
    if (cost > 0) save.totalSilver -= cost
    save.learnedSkills.push(sk.id)
    if (!save.equippedSkills[1]) save.equippedSkills[1] = sk.id
    persistSave(save)
    audio.playChime(783.99)
    showCeremonyBanner({
      seal: '悟',
      title: `习得绝学 · ${sk.name}`,
      sub: `${m.title} · ${m.name} 亲授 · 可装配至 [Q]/[R]`,
      tone: 'azure',
    })
    showToast(free
      ? `并肩血战顿悟！【${m.name}】亲授绝学【${sk.name}】（已配至 R 键）！`
      : `向【${m.title} · ${m.name}】请教成功！习得绝学【${sk.name}】！`, 3.6)
    renderSkillHudSlots()
    if (activePlotDrawer) renderPlotDrawer()
    if (invOpen) renderInventoryModal()
    syncHudForSceneMode()
    return true
  }

  function equipHeroSkill(slotIdx, skillId) {
    ensureHeroSkills()
    if (slotIdx !== 0 && slotIdx !== 1) return false
    if (!SKILLS[skillId] || !save.learnedSkills.includes(skillId)) return false
    const other = slotIdx === 0 ? 1 : 0
    if (save.equippedSkills[other] === skillId) {
      save.equippedSkills[other] = save.equippedSkills[slotIdx]
    }
    save.equippedSkills[slotIdx] = skillId
    persistSave(save, false)
    if (audio.playUiClick) audio.playUiClick()
    const isMobEq = Boolean(mobileCtrl && mobileCtrl.isEnabled())
    showToast(isMobEq ? `已将【${SKILLS[skillId].name}】装配至绝学 ${slotIdx + 1}！` : `已将【${SKILLS[skillId].name}】装配至 [${slotIdx === 0 ? 'Q' : 'R'}] 键！`, 2.0)
    renderSkillHudSlots()
    if (activePlotDrawer) renderPlotDrawer()
    if (invOpen) renderInventoryModal()
    return true
  }

  function renderSkillSlotHtml(slotIdx) {
    ensureHeroSkills()
    const keyLbl = formatKeyShort(slotIdx === 0 ? keybinds.skill1 : keybinds.skill2)
    const sid = save.equippedSkills[slotIdx]
    const def = sid ? SKILLS[sid] : null
    if (!def) {
      return `
        <div class="dx-skill-slot locked" data-skill-slot="${slotIdx}" title="[${keyLbl}] 好汉绝学槽（打开武学星盘 [I] 或招募好汉请教解锁）">
          <span class="dx-skill-key">${keyLbl}</span>
          <span class="dx-skill-kanji" style="font-size:15px;color:#8e7e64">空</span>
          <span class="dx-skill-nm">待传艺</span>
        </div>
      `
    }
    const orbImg = TOME_UI_ASSETS?.skillMedallions?.[def.id]
    const visualHtml = orbImg
      ? `<img class="dx-skill-orb-img" src="${orbImg}" alt="${def.name}" />`
      : `<span class="dx-skill-kanji" style="color:${def.badgeColor}">${def.iconChar}</span>`
    return `
      <div class="dx-skill-slot" data-skill-slot="${slotIdx}" data-skill-id="${def.id}" style="box-shadow:inset 0 0 0 2px ${def.badgeColor}aa, 0 5px 14px rgba(0,0,0,0.85)" title="[${keyLbl}] ${def.name}（${def.ownerLabel}）· 调息 ${def.cooldown}s · 体力 ${def.staminaCost} · ${def.desc}">
        <span class="dx-skill-key">${keyLbl}</span>
        ${visualHtml}
        <span class="dx-skill-nm">${def.name.slice(0, 4)}</span>
        <div class="dx-skill-cd" data-skill-cd="${slotIdx}"></div>
      </div>
    `
  }

  function renderSkillHudSlots() {
    const html = renderSkillSlotHtml(0) + renderSkillSlotHtml(1)
    const raidEl = document.getElementById('ds-skill-slots')
    const campEl = document.getElementById('camp-skill-slots')
    if (raidEl) raidEl.innerHTML = html
    if (campEl) campEl.innerHTML = html
    if (mobileCtrl && mobileCtrl.syncSkillIcons) {
      ensureHeroSkills()
      const mobSlots = [0, 1].map((i) => {
        const sid = save.equippedSkills[i]
        const def = sid ? SKILLS[sid] : null
        if (!def) return null
        return {
          id: def.id,
          name: def.name,
          icon: TOME_UI_ASSETS?.skillMedallions?.[def.id] || '',
          color: def.badgeColor || '#f0c05a',
        }
      })
      mobileCtrl.syncSkillIcons(mobSlots)
    }
  }

  function updateSkillCooldownUI() {
    if (!skillMgr) return
    ensureHeroSkills()
    for (const hostId of ['ds-skill-slots', 'camp-skill-slots']) {
      const host = document.getElementById(hostId)
      if (!host) continue
      for (let i = 0; i < 2; i++) {
        const sid = save.equippedSkills[i]
        const slotEl = host.querySelector(`[data-skill-slot="${i}"]`)
        const cdEl = host.querySelector(`[data-skill-cd="${i}"]`)
        if (!slotEl || !cdEl || !sid) continue
        const cd = skillMgr.getCooldown(sid)
        if (cd > 0.05) {
          slotEl.classList.add('cooling')
          cdEl.textContent = cd >= 1 ? `${cd.toFixed(0)}s` : `${cd.toFixed(1)}`
        } else {
          slotEl.classList.remove('cooling')
          cdEl.textContent = ''
        }
      }
    }
    if (mobileCtrl && mobileCtrl.syncSkillCooldown) {
      for (let i = 0; i < 2; i++) {
        const sid = save.equippedSkills[i]
        mobileCtrl.syncSkillCooldown(i, sid ? skillMgr.getCooldown(sid) : 0)
      }
    }
  }

  function getSkillCastCallbacks() {
    return {
      onToast: showToast,
      onHitStop(dur, shake) { hitStopTimer = Math.max(hitStopTimer, dur); shakeMag = Math.max(shakeMag, shake) },
      onFloatingText(pos, txt, col) { mapUI.spawnFloatingText(pos, txt, col) },
      onPickpocketSilver(amt) {
        if (sceneMode !== 'raid' || amt <= 0) return
        raidSilver += amt
        audio.playLoot()
        mapUI.spawnFloatingText(hero.pos, `窃得碎银 +${amt}`, '#8ef5c8')
      },
      onEnemyKilled(enemy, killedByRival = false) {
        if (!killedByRival) {
          raidKills++
          if (enemy.shopId && !alertedShops.has(enemy.shopId)) {
            triggerShopSecurity(enemy.shopId, `击伤店内${enemy.name}`, false)
          } else if (enemy.faction === 'imperial' && (wantedStars > 0 || enemy.isPolice) && wantedCombatEscCd <= 0 && wantedStars < 5) {
            wantedCombatEscCd = 14
            addWanted(1, `斩杀官府${enemy.name}`)
          }
        }
        const table = enemy.tier === 'boss' ? 'shrineVault' : enemy.tier === 'bandit' ? 'banditBody' : 'soldierBody'
        const forced = enemy.tier === 'boss' ? createItemInstance('halberd') : null
        const drop = world.addLootContainer(`${enemy.name}包袱`, enemy.tier === 'boss' ? 'goldChest' : 'supplyCrate', table, enemy.pos.x, enemy.pos.z, 0, 1, 2, forced)
        drop.revealedCount = 0
        if (!killedByRival) showToast(`击溃【${enemy.name}】，地上遗落包袱`, 2.2)
      },
      onJarBroken(jar) {
        if (jar && jar.isOilJar) {
          const hits = detonateFireBlast(jar.x, jar.y, jar.z, 5.8, 68, '火油爆燃!')
          showToast(hits > 0 ? `打破【火油坛】烈焰炸飞 ${hits} 名敌兵！` : '打破【火油坛】，烈焰席卷四周！', 2.6)
        } else if (Math.random() < 0.58) {
          addOrDropItem(Math.random() < 0.5 ? 'wine' : 'timber')
        }
      },
    }
  }

  function castHeroSkillById(skillId, bypassCd = false) {
    if (!skillMgr || !hero || hero.dead) return false
    if (bypassCd) {
      skillMgr.heroCooldowns[skillId] = 0
      hero.stamina = Math.max(hero.stamina, 40)
    }
    const skDef = SKILLS[skillId]
    const lockRange = skDef ? Math.max(6.2, Math.min(16.5, (skDef.range || 5.4) + 1.8)) : 6.8
    const aim = sceneMode === 'raid' ? resolveCombatAimDir(lockRange, getMouseAimDir()) : getMouseAimDir()
    if (sceneMode === 'raid') closeLiveLoot()
    return skillMgr.castSkill(skillId, {
      caster: hero,
      isHero: true,
      aimDir: aim,
      world,
      enemies: sceneMode === 'raid' ? enemies : [],
      arrowSys: sceneMode === 'raid' ? arrowSys : null,
      callbacks: getSkillCastCallbacks(),
      isCampPractice: sceneMode === 'camp',
    })
  }

  function castHeroSkillSlot(slotIdx) {
    ensureHeroSkills()
    const sid = save.equippedSkills[slotIdx]
    if (!sid) {
      showToast('尚未装配好汉绝学！在梁山忠义堂招募好汉并点击【请教绝学】即可习得！', 2.8)
      return false
    }
    return castHeroSkillById(sid, false)
  }

  function hasShiqianActive() {
    return allies.some((a) => !a.downed && a.id === 'shiqian')
  }

  function getMaxStashCap() {
    const hLv = save.camp?.hall || 0
    return hLv >= 4 ? 36 : hLv >= 2 ? 30 : 25
  }

  function getBlackMarketSellMult() {
    const base = getSellPriceMultiplier(save.camp, save.traits)
    const shiqianBonus = (save.deployedMercs || []).includes('shiqian') ? 1.2 : 1.0
    return base * shiqianBonus
  }

  /**
   * Adds an item instance cleanly to Stronghold Stash with automatic stack merging!
   * When allowOverflow = true (used for Secure Pouch & Extraction haul), NEVER silently drops items.
   */
  function pushItemToStash(inst, { allowOverflow = false } = {}) {
    if (!inst) return null
    const clean = {
      uid: inst.uid || createItemInstance(inst.id, inst.forgeLevel || 0, inst.qty || 1).uid,
      id: inst.id,
      forgeLevel: inst.forgeLevel || 0,
      qty: Math.max(1, inst.qty || 1),
      damaged: Boolean(inst.damaged),
    }
    const maxS = getItemMaxStack(clean)
    let rem = clean.qty
    if (maxS > 1 && !clean.damaged) {
      for (const existing of save.stash) {
        if (canStackWith(existing, clean)) {
          const curQ = existing.qty || 1
          const room = maxS - curQ
          if (room > 0) {
            const add = Math.min(room, rem)
            existing.qty = curQ + add
            rem -= add
            if (rem <= 0) return existing
          }
        }
      }
    }
    const cap = getMaxStashCap()
    let lastAdded = null
    while (rem > 0) {
      if (!allowOverflow && save.stash.length >= cap) break
      const take = Math.min(maxS, rem)
      const node = lastAdded === null
        ? { ...clean, qty: take }
        : createItemInstance(clean.id, clean.forgeLevel, take)
      if (clean.damaged) node.damaged = true
      save.stash.push(node)
      lastAdded = node
      rem -= take
    }
    return lastAdded
  }

  function getWatchtowerWaveSlow() {
    return [1.0, 1.15, 1.25, 1.38, 1.52, 1.68][Math.min(5, save.camp?.watchtower || 0)] || 1.0
  }

  function getWatchtowerDecaySpeed() {
    return [1.0, 1.0, 1.2, 1.3, 1.42, 1.55][Math.min(5, save.camp?.watchtower || 0)] || 1.0
  }

  function renderCampHomesteadDock() {
    if (sceneMode !== 'camp') return
    const bDef = CAMP_BUILDINGS.find((b) => b.id === selectedCampPlotId) || CAMP_BUILDINGS[0]
    const lv = save.camp[bDef.id] || 0
    const isMax = lv >= bDef.maxLv
    const cost = isMax ? null : getScaledBuildCost(bDef, lv)
    const plan = cost ? computeMaterialAutoFill(cost) : null
    const canAfford = Boolean(plan && plan.canAfford)
    const effTxt = isMax ? bDef.levels[lv - 1].effect : `Lv.${lv + 1}：${cost.effect}`
    const costStr = isMax
      ? '已落成顶阶 ★★★★★'
      : [
          `银 ${save.totalSilver}/${cost.silver}`,
          cost.timber ? `木 ${save.mats.timber}/${cost.timber}` : '',
          cost.iron ? `铁 ${save.mats.iron}/${cost.iron}` : '',
          cost.herb ? `药 ${save.mats.herb}/${cost.herb}` : '',
          plan && !plan.hasAllMats ? `补料+${plan.autoBuySilver}银` : '',
        ].filter(Boolean).join(' · ')
    const subActionLbl = bDef.id === 'smith' ? '锻造修缮' : bDef.id === 'hall' ? '招贤调遣' : bDef.id === 'tavern' ? '酒肆详情' : bDef.id === 'refugee' ? '庇护与赠礼' : '建筑详情'
    const upgradeBtnLbl = isMax
      ? '满阶'
      : plan && plan.canAutoFill
        ? (lv === 0 ? `补料兴建 (${plan.totalSilver}银)` : `补料升级 (${plan.totalSilver}银)`)
        : (lv === 0 ? '兴建 Lv.1' : `升级 Lv.${lv + 1}`)

    const dockBldEl = document.getElementById('camp-dock-bld')
    if (dockBldEl) {
      dockBldEl.innerHTML = `
        <div class="dx-dock-top">
          <span class="dx-dock-title">${bDef.name}</span>
          <span class="dx-dock-lv">Lv.${lv}/${bDef.maxLv} ${'★'.repeat(lv)}${'☆'.repeat(bDef.maxLv - lv)}</span>
        </div>
        <div class="dx-dock-eff" title="${effTxt}">${highlightText(effTxt, 'dark')}</div>
        <div class="dx-dock-bot">
          <span class="dx-dock-cost">${costStr}</span>
          <div class="dx-dock-btns">
            <button class="ds-btn ${!isMax && canAfford ? 'parch' : ''}" data-dock-upgrade="${bDef.id}" ${isMax || !canAfford ? 'disabled' : ''} style="padding:4px 12px;font-size:11.5px">${upgradeBtnLbl}</button>
            <button class="ghost-btn" data-dock-drawer="${bDef.id}" style="padding:4px 10px;font-size:11.5px">${subActionLbl}</button>
          </div>
        </div>
      `
    }

    const maxM = getMaxDeployableMercs(save.camp)
    const hallLv = save.camp.hall || 0
    const mercsPillEl = document.getElementById('chud-mercs-pill')
    if (mercsPillEl) {
      mercsPillEl.textContent = maxM === 0 ? '梁山好汉' : `随行 ${save.deployedMercs.length}/${maxM}`
    }
    const dockMercsEl = document.getElementById('camp-dock-mercs')
    if (dockMercsEl) {
      const unlockedMercs = MERCENARIES.filter((m) => getMercRecruitmentState(m.id, save).unlocked)
      const lockedMercCount = MERCENARIES.length - unlockedMercs.length
      // Prioritize deployed -> hired -> unlocked available, keep compact (max 5 portraits + "+N 推进解锁" pill)
      const ordered = [...unlockedMercs].sort((a, b) => {
        const sA = (save.deployedMercs.includes(a.id) ? 4 : 0) + (save.hiredMercs.includes(a.id) ? 2 : 0)
        const sB = (save.deployedMercs.includes(b.id) ? 4 : 0) + (save.hiredMercs.includes(b.id) ? 2 : 0)
        return sB - sA
      })
      const shown = ordered.slice(0, 5)
      const extraUnlocked = Math.max(0, ordered.length - shown.length)
      const cardsHtml = shown.map((m) => {
        const hired = save.hiredMercs.includes(m.id)
        const dep = save.deployedMercs.includes(m.id)
        const hireCost = Math.max(40, Math.round(m.hireCost * BALANCE.economy.mercHireCostMult))
        const statusNm = dep ? `${m.name}·随行` : hired ? m.name : `${m.name}(${hireCost}银)`
        return `
          <div class="dx-partner-slot" data-dock-merc="${m.id}" title="${m.title} ${m.name} · ${m.role} · ${m.desc}">
            <div class="dx-partner-box${dep ? ' deployed' : ''}" style="opacity:${hired ? 1 : 0.72}">
              <img src="${getCharacterPixelPortrait(m.id)}" alt="${m.name}" />
            </div>
            <span class="dx-partner-nm${dep ? ' on' : ''}">${statusNm}</span>
          </div>
        `
      }).join('')
      const moreSlot = (lockedMercCount > 0 || extraUnlocked > 0)
        ? `<div class="dx-partner-slot" data-dock-open-hall="1" title="前往聚义忠义堂查看各卷势力名录（随地图推进解锁二龙山、卢俊义、公孙胜等）">
            <div class="dx-partner-more"><span>名录</span><span style="color:#f5d078">${unlockedMercs.length}/${MERCENARIES.length}</span></div>
            <span class="dx-partner-nm">${lockedMercCount > 0 ? '推图解锁' : '全部名册'}</span>
          </div>`
        : ''
      dockMercsEl.innerHTML = cardsHtml + moreSlot
    }
  }

  function syncHudForSceneMode() {
    if (titleOpen) {
      hudEl.style.display = 'none'
      campHudEl.classList.remove('show')
      if (bmHudEl) bmHudEl.classList.remove('show')
      if (campPinLayerEl) campPinLayerEl.style.display = 'none'
      return
    }
    const inRaid = sceneMode === 'raid'
    const inMarket = sceneMode === 'blackmarket'
    const inCamp = sceneMode === 'camp'
    const modalBlocking = stashModalOpen || Boolean(activePlotDrawer) || Boolean(activeBmVendorId) || raidResultOpen || campDlgOpen || cutsceneOpen || departModalOpen || invOpen

    hudEl.style.display = inRaid ? 'block' : 'none'
    const showHomestead = inCamp && !modalBlocking
    const showBlackMarketHud = inMarket && !modalBlocking
    campHudEl.classList.toggle('show', showHomestead)
    if (bmHudEl) bmHudEl.classList.toggle('show', showBlackMarketHud)
    if (campPinLayerEl) campPinLayerEl.style.display = (showHomestead || showBlackMarketHud) ? 'block' : 'none'

    if (inCamp) {
      document.getElementById('chud-silver').textContent = `${save.totalSilver}`
      document.getElementById('chud-timber').textContent = `${save.mats.timber}`
      document.getElementById('chud-iron').textContent = `${save.mats.iron}`
      document.getElementById('chud-herb').textContent = `${save.mats.herb}`
      const refEl = document.getElementById('chud-refugees')
      if (refEl) refEl.textContent = `${save.refugeeCount || 3}/${getRefugeeCapacity(save.camp)}`
      renderCampHomesteadDock()
      updateCampVisionPill()
    } else if (inMarket) {
      const bmSil = document.getElementById('bm-silver')
      const bmCnt = document.getElementById('bm-stash-cnt')
      const bmMul = document.getElementById('bm-sell-mult')
      if (bmSil) bmSil.textContent = `${save.totalSilver}`
      if (bmCnt) bmCnt.textContent = `${save.stash.length}/${getMaxStashCap()}`
      if (bmMul) bmMul.textContent = `${Math.round(getBlackMarketSellMult() * 100)}%`
    }
    renderSkillHudSlots()
    renderGuideTracker()
    updateAllyHudStrip()
  }

  function updateCampVisionPill() {
    const pill = document.getElementById('camp-vision-pill')
    const tag = document.getElementById('camp-vision-tag')
    const txt = document.getElementById('camp-vision-txt')
    if (!pill || !tag || !txt) return
    const curCh = getCurrentActiveStoryChapter(save)
    const nextCh = getNextLockedStoryChapter(save)
    pill.classList.toggle('fulfilled', Boolean(save.visionFulfilled))
    if (save.visionFulfilled) {
      tag.textContent = '长明'
      txt.textContent = '生辰纲归民 · 天罡聚首待抵汴梁'
    } else if (nextCh && !nextCh.isFutureExtension) {
      tag.textContent = `第${curCh.numeral}卷`
      txt.textContent = `${curCh.shortTitle} · 下一章：${nextCh.shortTitle}`
    } else {
      tag.textContent = `第${curCh.numeral}卷`
      txt.textContent = `${curCh.title} · 共图汴梁`
    }
  }

  // =========================================================================
  // KEYBOARD FOCUS NAVIGATION (↑ / ↓ / W / S / Enter) FOR BORDERLESS MENUS
  // =========================================================================
  function getMenuButtons(containerId, selector) {
    const root = document.getElementById(containerId)
    if (!root) return []
    return Array.from(root.querySelectorAll(selector)).filter((b) => !b.disabled && getComputedStyle(b).display !== 'none')
  }

  function resetMenuFocus(containerId, selector) {
    const all = Array.from(document.getElementById(containerId)?.querySelectorAll(selector) || [])
    all.forEach((b) => b.classList.remove('focused'))
    const vis = getMenuButtons(containerId, selector)
    if (vis[0]) vis[0].classList.add('focused')
  }

  function moveMenuFocus(containerId, selector, dir) {
    const vis = getMenuButtons(containerId, selector)
    if (!vis.length) return
    let idx = vis.findIndex((b) => b.classList.contains('focused'))
    if (idx < 0) idx = 0
    else idx = (idx + dir + vis.length) % vis.length
    vis.forEach((b, i) => b.classList.toggle('focused', i === idx))
    if (audio.playUiClick) audio.playUiClick()
  }

  function activateMenuFocus(containerId, selector) {
    const vis = getMenuButtons(containerId, selector)
    const cur = vis.find((b) => b.classList.contains('focused')) || vis[0]
    if (cur) cur.click()
  }

  for (const [cid, sel] of [['title-menu', '.title-menu-btn'], ['pause-list', '.pause-item']]) {
    const el = document.getElementById(cid)
    if (!el) continue
    el.addEventListener('mouseover', (e) => {
      const btn = e.target.closest(sel)
      if (!btn || btn.disabled) return
      el.querySelectorAll(sel).forEach((b) => b.classList.toggle('focused', b === btn))
    })
  }

  // =========================================================================
  // LOADING CURTAIN, LIVE-3D TITLE SCREEN, 3-SLOT SAVES, PAUSE & LIVE GUIDE
  // =========================================================================
  const loadingScreenEl = document.getElementById('loading-screen')
  const titleScreenEl = document.getElementById('title-screen')
  const saveModalEl = document.getElementById('save-modal')
  const pauseModalEl = document.getElementById('pause-modal')
  const guideModalEl = document.getElementById('guide-modal')
  const keybindsModalEl = document.getElementById('keybinds-modal')
  const guideTrackerEl = document.getElementById('guide-tracker')
  const tutStripEl = document.getElementById('tut-strip')

  function setLoadingVisual(pct, title, sub, stepTxt, tipIdx = null) {
    if (title) document.getElementById('loading-title').textContent = title
    if (sub) document.getElementById('loading-sub').textContent = sub
    if (stepTxt) document.getElementById('loading-step').textContent = stepTxt
    document.getElementById('loading-fill').style.width = `${Math.max(0, Math.min(100, pct))}%`
    document.getElementById('loading-pct').textContent = `${Math.round(pct)}%`
    if (tipIdx !== null) {
      document.getElementById('loading-tip').innerHTML = `<b>江湖锦囊：</b>${LOADING_TIPS[tipIdx % LOADING_TIPS.length]}`
    }
  }

  async function runSceneTransition(title, sub, workFn) {
    const myTok = ++transitionToken
    loadingBusy = true
    setLoadingVisual(15, title, sub, '载入中')
    loadingScreenEl.classList.remove('hidden')
    await delayMs(120)
    if (myTok !== transitionToken) return
    setLoadingVisual(55, null, null, '构建场景')
    await delayMs(80)
    if (myTok !== transitionToken) return
    workFn()
    setLoadingVisual(92, null, null, '就绪')
    await delayMs(100)
    if (myTok !== transitionToken) return
    setLoadingVisual(100, null, null, '就绪')
    await delayMs(80)
    if (myTok !== transitionToken) return
    loadingScreenEl.classList.add('hidden')
    loadingBusy = false
  }

  /**
   * Fast Non-Blocking Ceremonial Ink Milestone Banner (建寨 / 入伙 / 习得绝学 / 智取破局)
   */
  function showCeremonyBanner({ seal = '兴', title = '', sub = '', tone = 'gold', durationMs = 1750 } = {}) {
    if (!ceremonyBannerEl || !title) return
    if (ceremonyTimer) { clearTimeout(ceremonyTimer); ceremonyTimer = null }
    if (toastEl) toastEl.classList.remove('show')
    toastTimer = 0
    ceremonyBannerEl.classList.remove('show', 'tone-jade', 'tone-azure')
    void ceremonyBannerEl.offsetWidth
    if (cbSealEl) cbSealEl.textContent = seal
    if (cbTitleEl) cbTitleEl.textContent = title
    if (cbSubEl) cbSubEl.textContent = sub
    if (tone === 'jade') ceremonyBannerEl.classList.add('tone-jade')
    else if (tone === 'azure') ceremonyBannerEl.classList.add('tone-azure')
    ceremonyBannerEl.classList.add('show')
    if (audio.playOutcomeStinger) audio.playOutcomeStinger('ceremony')
    ceremonyTimer = setTimeout(() => {
      ceremonyBannerEl.classList.remove('show')
      ceremonyTimer = null
    }, durationMs)
  }

  /**
   * Full-Screen Cinematic Ink-Wash Outcome Stinger (撤离成功 / 重伤折戟 慢镜过场 -> 无缝转场结算)
   */
  function playRaidOutcomeStinger({ mode = 'victory', seal = '胜', title = '满载归寨', sub = '', totalSec = 1.75, onDone }) {
    if (!outcomeStingerEl) { if (onDone) onDone(); return }
    closeInventory(); closeLiveLoot(); closeEncounterDock(); closeVaultModal(); closeShopModal(); closePauseModal()
    if (mapUI.fullOpen) mapUI.toggleFullMap(false)
    if (toastEl) toastEl.classList.remove('show')
    toastTimer = 0
    if (hudEl) hudEl.style.opacity = '0'
    outcomeStingerEl.classList.remove('open', 'exiting', 'victory', 'defeat')
    void outcomeStingerEl.offsetWidth
    if (osTitleEl) osTitleEl.textContent = title
    if (osSealEl) osSealEl.textContent = seal
    if (osSubEl) osSubEl.textContent = sub
    outcomeStingerEl.classList.add(mode === 'victory' ? 'victory' : 'defeat', 'open')
    if (mode === 'defeat') shakeMag = Math.max(shakeMag, 0.36)
    if (audio.playOutcomeStinger) audio.playOutcomeStinger(mode === 'victory' ? 'victory' : 'defeat')
    outcomeStinger = {
      mode,
      elapsed: 0,
      totalSec,
      minSkipSec: 0.48,
      finishing: false,
      onDone,
    }
  }

  function finishOutcomeStingerNow() {
    if (!outcomeStinger || outcomeStinger.finishing) return
    outcomeStinger.finishing = true
    const done = outcomeStinger.onDone
    outcomeStingerEl?.classList.add('exiting')
    setTimeout(() => {
      outcomeStingerEl?.classList.remove('open', 'exiting', 'victory', 'defeat')
      if (hudEl) hudEl.style.opacity = ''
      outcomeStinger = null
      if (done) done()
    }, 280)
  }

  outcomeStingerEl?.addEventListener('click', () => {
    if (outcomeStinger && outcomeStinger.elapsed >= outcomeStinger.minSkipSec) {
      finishOutcomeStingerNow()
    }
  })

  function updateCampGuideBeacon() {
    if (sceneMode !== 'camp' || !world || !world.setGuideTarget) return
    if (titleOpen) { world.setGuideTarget(null, null); return }
    const prog = getGuideProgress(save)
    if (prog.allDone) { world.setGuideTarget(null, null); return }
    const step = getActiveGuideStep(save, 'camp')
    if (step?.id === 'buildHall') {
      const hallPlot = CAMP_WORLD.plots.find((p) => p.id === 'hall')
      if (hallPlot) world.setGuideTarget(hallPlot.x, hallPlot.z)
    } else if (step?.id === 'departRaid') {
      world.setGuideTarget(CAMP_WORLD.departureGate.x, CAMP_WORLD.departureGate.z)
    } else {
      world.setGuideTarget(null, null)
    }
  }

  function renderGuideTracker() {
    // Keep live HUD free of nagging tutorial text; handbook stays available on [H]
    if (guideTrackerEl) guideTrackerEl.style.display = 'none'
    updateCampGuideBeacon()
  }

  function markGuideStep(stepId) {
    if (!save.guideDone) save.guideDone = {}
    if (save.guideDone[stepId]) return
    save.guideDone[stepId] = true
    persistSave(save, false)
    renderGuideTracker()
    updateAllyHudStrip()
  }

  guideTrackerEl.addEventListener('click', () => openGuideModal(sceneMode === 'raid' ? 'heist' : 'loop'))

  // --- True 6-Stage Gated Guided Tutorial Flow (《逃离鸭科夫》式门禁+地面刻印+活体陪跑) ---
  function getTutorialGuideNpc() {
    return encounters?.find((e) => e.isTutorialGuide)?.npcObj || null
  }

  function getTutorialKeyLabels() {
    const u = formatKeyShort(keybinds.moveUp)
    const l = formatKeyShort(keybinds.moveLeft)
    const d = formatKeyShort(keybinds.moveDown)
    const r = formatKeyShort(keybinds.moveRight)
    return {
      isMobile: Boolean(mobileCtrl && mobileCtrl.isEnabled()),
      move: `${u}${l}${d}${r}`,
      sprint: formatKeyShort(keybinds.sprint),
      interact: formatKeyShort(keybinds.interact),
      inv: formatKeyShort(keybinds.inventory),
      dodge: formatKeyShort(keybinds.dodge),
      stealth: formatKeyShort(keybinds.stealth),
      skill1: formatKeyShort(keybinds.skill1),
    }
  }

  function getTutorialSteps() {
    const k = getTutorialKeyLabels()
    const hasDrillCode = knownCodes.has('drillVault')
    if (k.isMobile) {
      return [
        { idx: 0, title: '搜刮路旁木箱', hint: '走近暖炉旁木箱，点【搜刮】取走物资' },
        { idx: 1, title: '重宝锁入暗袋', hint: '点右上【囊】，选玉佩点【暗袋】锁稳即开前栅' },
        { idx: 2, title: '翻滚越障', hint: '沿石道前行，点【滚】翻滚一次降下横栏' },
        { idx: 3, title: '潜行或试剑', hint: '点【潜】绕背偷袭，或用【斩】/绝学击败 2 名巡哨' },
        {
          idx: 4,
          title: hasDrillCode ? '北后门无声开库' : '绕后盗码 或 强破金库',
          hint: hasDrillCode
            ? '密押到手！绕北后门点【开金库】无声盗宝（另赏 150 银）'
            : '贴西墙窃密押走北后门 0 警报盗宝，或正面硬闯',
        },
        { idx: 5, title: '赴正北【山寨北渡】撤离', hint: '走入北渡光圈点【点火撤离】，坚守 6 秒归寨' },
      ]
    }
    return [
      { idx: 0, title: '搜刮路旁演武木箱', hint: `走近暖炉旁木箱按 [${k.interact}]，收入奇珍与蒙汗药酒` },
      { idx: 1, title: '将重宝锁入安全暗袋', hint: `按 [${k.inv}] 打开行囊，把羊脂玉佩放入最右暗袋即可开启前栅` },
      { idx: 2, title: '穿窄道演练翻滚闪避', hint: `沿石道前行，按 [${k.dodge}] 翻滚一次即降下演武横栏` },
      { idx: 3, title: '潜行背刺或试剑破敌', hint: `[${k.stealth}] 潜行绕背，或左键挥斩 / [${k.skill1}] 绝学击败 2 名巡哨` },
      {
        idx: 4,
        title: hasDrillCode ? '走北后门无声旋开金库' : '西侧绕后盗码 或 正面强破金库',
        hint: hasDrillCode
          ? `密押到手！避开正门守卫，绕北后门按 [${k.interact}] 无声开库（额外赏 150 银）`
          : '正门有双兵把守：西侧绕后窃密押走北后门可 0 警报盗宝，或正面硬闯投轰天雷炸库',
      },
      { idx: 5, title: '赴正北【山寨北渡】点火撤离', hint: `踏入北渡翠金光圈按 [${k.interact}]，坚守 6 秒即满载归寨` },
    ]
  }

  function renderTutorialStrip() {
    if (!tutStripEl) return
    const show = sceneMode === 'raid' && Boolean(activeMapDef?.isTutorial)
    tutStripEl.classList.toggle('show', show)
    const bagBtn = document.getElementById('btn-wing-bag')
    if (bagBtn) bagBtn.classList.toggle('tut-pulse', show && tutorialStage === 1)
    const mobBagBtn = document.getElementById('mob-btn-bag-tr')
    if (mobBagBtn) mobBagBtn.classList.toggle('tut-pulse', show && tutorialStage === 1)
    const mobDodgeBtn = document.getElementById('mob-btn-dodge')
    if (mobDodgeBtn) mobDodgeBtn.classList.toggle('tut-pulse', show && tutorialStage === 2)
    if (!show) return

    const steps = getTutorialSteps()
    const cur = steps[Math.min(tutorialStage, steps.length - 1)]
    const finalStage = tutorialStage >= 5
    tutStripEl.classList.toggle('all-done', finalStage)

    const kickerEl = document.getElementById('tut-kicker')
    const dotsEl = document.getElementById('tut-dots')
    const titleEl = document.getElementById('tut-title')
    const hintEl = document.getElementById('tut-hint')
    if (kickerEl) kickerEl.textContent = finalStage ? '最终步 · 撤离归寨' : `雪径演武 · ${tutorialStage + 1}/${steps.length}`
    if (dotsEl) {
      dotsEl.innerHTML = steps.map((s) => {
        const cls = s.idx < tutorialStage ? ' done' : (s.idx === tutorialStage ? ' active' : '')
        return `<span class="tut-dot${cls}"></span>`
      }).join('')
    }
    if (titleEl) titleEl.textContent = cur.title
    if (hintEl) hintEl.textContent = cur.hint
  }

  function advanceTutorialTo(targetStage) {
    if (sceneMode !== 'raid' || !activeMapDef?.isTutorial) return
    if (targetStage <= tutorialStage) return
    const prev = tutorialStage
    tutorialStage = Math.min(5, targetStage)
    const k = getTutorialKeyLabels()
    const guide = getTutorialGuideNpc()
    const openGateWithFx = (gateId, toastMsg) => {
      if (world?.openTutorialGate && world.openTutorialGate(gateId)) {
        const g = world.tutorialGates?.[gateId]
        if (g && effects) {
          effects.spawnShockRing(g.x, g.y + 0.6, g.z, '#78f5c4', 22, 5.2)
          effects.spawnDust(g.x, g.y + 0.3, g.z, 10, '#e8e2d0')
        }
        audio.playChime(783.99)
        if (toastMsg) showToast(toastMsg, 2.8)
      }
    }

    if (prev < 1 && tutorialStage >= 1) {
      audio.playChime(659.25)
      guide?.say(
        k.isMobile
          ? '好！点右上【囊】开行囊，把玉佩锁进暗袋——战死也不掉！'
          : `好！按 [${k.inv}] 开行囊，把奇珍锁进最右暗袋——战死也不掉！`,
        5.2, '#96f5da',
      )
    }
    if (prev < 2 && tutorialStage >= 2) {
      openGateWithFx('gate_loot', '前寨木栅已开 · 穿窄道演练翻滚闪避！')
      guide?.guideTo(
        [[1.6, 18.0], [2.4, 10.6]],
        k.isMobile ? '暗袋锁稳！随我进窄道点【滚】翻滚越障！' : `暗袋锁稳！随我进窄道按 [${k.dodge}] 翻滚越障！`,
        '#fae088',
      )
    }
    if (prev < 3 && tutorialStage >= 3) {
      openGateWithFx('gate_dodge', '演武横栏已降 · 进入松林演武坪试剑！')
      guide?.guideTo(
        [[1.8, 8.2], [-6.6, 5.2]],
        k.isMobile ? '身法利落！点【潜】绕背偷袭，或挥【斩】与绝学放倒两贼！' : `身法利落！按 [${k.stealth}] 潜行背刺，或直接挥斩/[${k.skill1}] 放倒两贼！`,
        '#ffd494',
      )
    }
    if (prev < 4 && tutorialStage >= 4) {
      openGateWithFx('gate_combat', '北栅门已开 · 正门重兵把守，西侧可绕后潜入！')
      guide?.guideTo([[0, -4.5], [-8.4, -7.8], [-8.6, -13.2]], '正门有双兵死守！跟我贴西墙绕后窃密押走北后门，或正面硬闯投轰天雷！', '#9ad8fc')
    }
    if (prev < 5 && tutorialStage >= 5) {
      openGateWithFx('gate_vault', '北渡水门大开 · 翠金狼烟已起，速去撤离！')
      if (world?.setTutorialExtractBeacon) world.setTutorialExtractBeacon(true)
      guide?.guideTo(
        [[0, -20.5], [2.8, -27.2]],
        k.isMobile ? '渡船备妥！踏入北渡光圈点【点火撤离】归寨！' : `渡船已备妥！速踏入北渡光圈按 [${k.interact}] 点火归寨！`,
        '#96f5da',
      )
    }
    if (world?.setTutorialStageVisuals) world.setTutorialStageVisuals(tutorialStage)
    renderTutorialStrip()
  }

  function markTutorialStep(stepKey, extra = null) {
    if (sceneMode !== 'raid' || !activeMapDef?.isTutorial) return
    if (stepKey === 'looted') advanceTutorialTo(1)
    else if (stepKey === 'secured') advanceTutorialTo(2)
    else if (stepKey === 'dodged') advanceTutorialTo(3)
    else if (stepKey === 'fought') {
      const stage3Alive = enemies.filter((e) => !e.dead && (e.tutorialZone === 3 || (!e.tutorialZone && e.pos.z > -4.5))).length
      if (stage3Alive === 0) advanceTutorialTo(4)
      else {
        const guide = getTutorialGuideNpc()
        guide?.say(`漂亮！还剩 ${stage3Alive} 名演武巡哨，一鼓作气拿下！`, 3.4, '#fae088')
      }
    } else if (stepKey === 'codeStolen') {
      renderTutorialStrip()
      const k = getTutorialKeyLabels()
      const guide = getTutorialGuideNpc()
      guide?.guideTo(
        [[-7.8, -18.8], [-2.2, -19.2]],
        k.isMobile ? '密押到手！从北后门溜进官亭点【开金库】无声盗宝！' : `密押到手！快从北后门溜进官亭按 [${k.interact}] 无声旋开金库！`,
        '#8ef5d4',
      )
    } else if (stepKey === 'vaultOpened') {
      if (tutorialStage < 5) {
        const guardsUndisturbed = enemies
          .filter((e) => e.tutorialZone === 4)
          .every((e) => !e.dead && e.alertState !== 'combat')
        if (extra === 'silent' && guardsUndisturbed) {
          raidSilver += 60
          renderBottomBar()
          mapUI.spawnFloatingText(hero.pos, '无声智取 +60 银!', '#88f5c8')
          showCeremonyBanner({
            seal: '智',
            title: '无声智取 · 官亭金库',
            sub: '避开正门双兵无声开库 · 额外赏 60 盘缠',
            tone: 'jade',
          })
          showToast('【无声智取】成功绕开正门守卫无声开库！额外赏 60 盘缠 · 北渡水门大开！', 4.2)
        } else if (extra === 'loud') {
          showCeremonyBanner({
            seal: '破',
            title: '强攻破库 · 水门大开',
            sub: '官亭金库已破 · 速奔北渡光圈撤离',
            tone: 'gold',
          })
          showToast('【强攻破库】正面破开官亭金库！北渡水门大开，速奔北渡撤离！', 3.6)
        }
      }
      advanceTutorialTo(5)
    } else if (stepKey === 'vaultOrCode') {
      advanceTutorialTo(5)
    }
  }

  // --- Illustrated 3-Tab Guide Handbook Modal (按键设置已独立拆出) ---
  let activeGuideTab = 'loop'
  function openGuideModal(tab = activeGuideTab) {
    activeGuideTab = tab === 'keys' ? 'loop' : tab
    closeKeybindsModal()
    guideModalOpen = true
    guideModalEl.classList.add('open')
    syncGuideTabUI()
  }
  function closeGuideModal() {
    guideModalOpen = false
    guideModalEl.classList.remove('open')
  }
  function syncGuideTabUI() {
    document.querySelectorAll('#guide-tabs [data-guide-tab]').forEach((b) => {
      b.classList.toggle('active', b.dataset.guideTab === activeGuideTab)
    })
    document.getElementById('guide-tab-loop').style.display = activeGuideTab === 'loop' ? 'grid' : 'none'
    const toolsTabEl = document.getElementById('guide-tab-tools')
    if (toolsTabEl) toolsTabEl.style.display = activeGuideTab === 'tools' ? 'grid' : 'none'
    document.getElementById('guide-tab-heist').style.display = activeGuideTab === 'heist' ? 'grid' : 'none'
  }
  document.getElementById('guide-tabs').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-guide-tab]')
    if (!btn) return
    activeGuideTab = btn.dataset.guideTab
    syncGuideTabUI()
  })
  document.getElementById('btn-close-guide').addEventListener('click', closeGuideModal)

  // --- Standalone Remappable Keybindings Modal (独立按键设置 UI) ---
  function syncKeybindLabels() {
    const kC = formatKeyShort(keybinds.stealth)
    const kI = formatKeyShort(keybinds.inventory)
    const kG = formatKeyShort(keybinds.depart)
    const kB = formatKeyShort(keybinds.stash)
    const kM = formatKeyShort(keybinds.map)
    const kH = formatKeyShort(keybinds.guide)
    const kE = formatKeyShort(keybinds.interact)
    const kQ = formatKeyShort(keybinds.skill1)
    const kR = formatKeyShort(keybinds.skill2)

    mapUI.setInteractKeyLabel(kE)
    const stBtn = document.getElementById('btn-toggle-stealth')
    if (stBtn) {
      stBtn.innerHTML = `潜行 <span style="font-size:10.5px;opacity:0.7">${kC}</span>`
      stBtn.title = `猫腰潜行 (${kC})`
    }
    const wgBtn = document.getElementById('btn-wing-gear')
    if (wgBtn) {
      wgBtn.innerHTML = `披挂 <span style="font-size:10.5px;opacity:0.7">${kG}</span>`
      wgBtn.title = `查看归舟披挂与战备 (${kG})`
    }
    const wbBtn = document.getElementById('btn-wing-bag')
    if (wbBtn) wbBtn.title = `打开披挂行囊 (${kI})`
    const omBtn = document.getElementById('btn-open-map')
    if (omBtn) omBtn.title = `舆图 (${kM})`
    const mmBox = document.getElementById('minimap-box')
    if (mmBox) mmBox.title = `点击展开大舆图 (${kM})`
    const thBtn = document.getElementById('btn-toggle-help')
    if (thBtn) thBtn.title = `江湖手札 (${kH})`
    const isMob = Boolean(mobileCtrl && mobileCtrl.isEnabled())
    const cmBtn = document.getElementById('btn-chud-manage')
    if (cmBtn) cmBtn.textContent = isMob ? '私库' : `私库 [${kB}]`
    const csBtn = document.getElementById('btn-chud-skills')
    if (csBtn) {
      csBtn.textContent = isMob ? '武学' : `武学 [${kI}]`
      csBtn.title = `打开暗黑武经星盘与披挂行囊 (${kI})`
    }
    const bmStBtn = document.getElementById('btn-bm-stash')
    if (bmStBtn) {
      bmStBtn.textContent = isMob ? '私库' : `私库 [${kB}]`
      bmStBtn.title = `查看梁山私库 (${kB})`
    }
    const takeAllBtn = document.getElementById('btn-take-all')
    if (takeAllBtn) takeAllBtn.textContent = isMob ? '一键全收' : `全收 [${formatKeyShort(keybinds.takeAll)}]`
    const dlgNext = document.getElementById('camp-dlg-next')
    if (dlgNext) dlgNext.textContent = isMob ? '轻触继续 ▾' : '点击 / 空格 继续 ▾'
    const cutAdv = document.getElementById('cut-advance-hint')
    if (cutAdv) cutAdv.textContent = isMob ? '轻触继续' : '点击 / 空格 继续'
    const cutSkip = document.getElementById('btn-cut-skip')
    if (cutSkip) cutSkip.textContent = isMob ? '跳过 ▶' : '[Esc 跳过]'
    const depBtn = document.getElementById('btn-chud-depart')
    if (depBtn) depBtn.title = `打开北宋山河大舆图出征 (${kG})`
    const campSk = document.getElementById('camp-skill-slots')
    if (campSk) campSk.title = `山寨演武试招 (${kQ} / ${kR})`

    document.querySelectorAll('[data-kb-inline]').forEach((el) => {
      const aid = el.dataset.kbInline
      if (aid && keybinds[aid]) el.textContent = `[${formatKeyShort(keybinds[aid])}]`
    })

    renderSkillHudSlots()
    renderTutorialStrip()
    if (world?.refreshTutorialDecals) world.refreshTutorialDecals(getTutorialKeyLabels())
  }

  function renderKeybindsModal() {
    const defaults = getDefaultKeybinds()
    const renderCol = (group) => KEYBIND_ACTIONS.filter((a) => a.group === group).map((a) => {
      const code = keybinds[a.id]
      const isListen = listeningKeybindId === a.id
      const isCustom = code !== defaults[a.id]
      const btnText = isListen ? '请按键…' : formatKeyCode(code)
      return `
        <div class="kb-row${isListen ? ' is-listening' : ''}">
          <div class="kb-lbl-wrap">
            <span class="kb-lbl">${a.label}</span>
            ${a.note ? `<span class="kb-note">${a.note}</span>` : ''}
          </div>
          <button class="kb-key-btn${isListen ? ' is-listening' : ''}${isCustom ? ' is-custom' : ''}" data-kb-action="${a.id}">${btnText}</button>
        </div>
      `
    }).join('')
    const cEl = document.getElementById('kb-col-combat')
    const wEl = document.getElementById('kb-col-world')
    if (cEl) cEl.innerHTML = renderCol('combat')
    if (wEl) wEl.innerHTML = renderCol('world')

    const stEl = document.getElementById('kb-status')
    if (stEl) {
      if (listeningKeybindId) {
        const act = KEYBIND_ACTIONS.find((a) => a.id === listeningKeybindId)
        stEl.classList.add('listening')
        stEl.textContent = `正在修改「${act?.label || ''}」——请按下新的键盘按键（Esc 取消）`
      } else {
        stEl.classList.remove('listening')
        stEl.textContent = '鼠标：左键挥斩 · 右键格挡 · 中键转视角 · 1–4 腰带'
      }
    }
  }

  function openKeybindsModal() {
    closeGuideModal()
    listeningKeybindId = null
    keybindsModalOpen = true
    renderKeybindsModal()
    keybindsModalEl?.classList.add('open')
    if (audio.playScrollOpen) audio.playScrollOpen()
  }

  function closeKeybindsModal() {
    listeningKeybindId = null
    if (!keybindsModalOpen) return
    keybindsModalOpen = false
    keybindsModalEl?.classList.remove('open')
  }

  function applyKeybindChange(actionId, newCode) {
    const target = KEYBIND_ACTIONS.find((a) => a.id === actionId)
    if (!target) return false
    if (RESERVED_CODES.has(newCode)) {
      const stEl = document.getElementById('kb-status')
      if (stEl) {
        stEl.classList.add('listening')
        stEl.textContent = `「${formatKeyCode(newCode)}」为系统或腰带保留键，请换一个按键`
      }
      return false
    }
    const prevCode = keybinds[actionId]
    if (prevCode === newCode) {
      listeningKeybindId = null
      renderKeybindsModal()
      return true
    }
    const conflict = KEYBIND_ACTIONS.find((a) => a.id !== actionId && keybinds[a.id] === newCode)
    keybinds[actionId] = newCode
    if (conflict) {
      keybinds[conflict.id] = prevCode
      showToast(`已设「${target.label}」为 [${formatKeyCode(newCode)}]，并与「${conflict.label}」互换为 [${formatKeyCode(prevCode)}]`, 2.6)
    } else {
      showToast(`已设「${target.label}」为 [${formatKeyCode(newCode)}]`, 2.0)
    }
    saveKeybinds(keybinds)
    listeningKeybindId = null
    audio.playChime(659.25)
    syncKeybindLabels()
    renderKeybindsModal()
    return true
  }

  function resetKeybindsToDefault() {
    keybinds = getDefaultKeybinds()
    saveKeybinds(keybinds)
    listeningKeybindId = null
    if (audio.playUiClick) audio.playUiClick()
    syncKeybindLabels()
    renderKeybindsModal()
    showToast('已恢复全部默认按键设置', 2.0)
  }

  keybindsModalEl?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-kb-action]')
    if (!btn) return
    const aid = btn.dataset.kbAction
    listeningKeybindId = listeningKeybindId === aid ? null : aid
    if (audio.playUiClick) audio.playUiClick()
    renderKeybindsModal()
  })
  document.getElementById('btn-close-keybinds')?.addEventListener('click', closeKeybindsModal)
  document.getElementById('btn-kb-done')?.addEventListener('click', closeKeybindsModal)
  document.getElementById('btn-kb-reset')?.addEventListener('click', resetKeybindsToDefault)
  document.getElementById('btn-raid-keybinds')?.addEventListener('click', openKeybindsModal)
  document.getElementById('btn-camp-keybinds')?.addEventListener('click', openKeybindsModal)
  document.getElementById('btn-bm-keybinds')?.addEventListener('click', openKeybindsModal)

  // --- Audio Unlock on First User Gesture + Mute & BGM Controls ---
  const autoUnlockAudio = () => { audio.unlock() }
  window.addEventListener('pointerdown', autoUnlockAudio, { once: true, passive: true })
  window.addEventListener('keydown', autoUnlockAudio, { once: true, passive: true })

  function syncAudioButtons() {
    const titleMute = document.getElementById('btn-title-mute')
    const pauseMute = document.getElementById('btn-pause-mute')
    const pauseBgm = document.getElementById('btn-pause-bgm')
    if (titleMute) titleMute.textContent = audio.muted ? '声音：关' : '声音：开'
    if (pauseMute) pauseMute.textContent = audio.muted ? '全部声音：已静音' : '全部声音：开启'
    if (pauseBgm) {
      const lbl = audio.bgmLevel === 'soft' ? '江湖配乐：轻柔' : audio.bgmLevel === 'whisper' ? '江湖配乐：极轻' : '江湖配乐：已关闭'
      pauseBgm.textContent = lbl
    }
  }
  syncAudioButtons()

  function toggleMuteUI() {
    audio.unlock()
    audio.muted = !audio.muted
    syncAudioButtons()
    showToast(audio.muted ? '已静音' : '已恢复声音与配乐', 1.6)
  }

  function toggleBgmUI() {
    audio.unlock()
    const lv = audio.cycleBgmLevel ? audio.cycleBgmLevel() : (audio.bgmEnabled = !audio.bgmEnabled, audio.bgmEnabled ? 'soft' : 'off')
    syncAudioButtons()
    const msg = lv === 'soft'
      ? '江湖配乐：轻柔氛围'
      : lv === 'whisper'
        ? '江湖配乐：极轻远韵'
        : '江湖配乐已关闭（保留环境与战斗音效）'
    showToast(msg, 1.8)
  }

  // Tactile jade/wood micro-click on primary menu/tab/dialogue buttons
  document.addEventListener('click', (e) => {
    const btn = e.target?.closest?.('.title-menu-btn, .pause-item, .tab-link, .cm-cta-btn, .camp-dlg-choice, .enc-choice, .dx-fac-enter, .brush-close-btn')
    if (btn && !btn.disabled && audio.playUiClick) {
      audio.unlock()
      audio.playUiClick()
    }
  }, true)

  // --- Live 3D Title Screen ---
  function renderTitleScreen() {
    const prefId = saveMgr.getPreferredContinueSlotId()
    const contBtn = document.getElementById('btn-title-continue')
    if (prefId) {
      const d = saveMgr.getSlot(prefId)
      const cn = ['一', '二', '三'][prefId - 1] || prefId
      contBtn.style.display = 'flex'
      document.getElementById('title-continue-sub').textContent =
        `存档${cn} · ${d.totalSilver} 银 · 建设 ${getCampTotalLevel(d.camp)}/30 阶 · 生还 ${d.extractCount} 次`
    } else {
      contBtn.style.display = 'none'
    }
    resetMenuFocus('title-menu', '.title-menu-btn')
  }

  function openTitleScreen() {
    titleOpen = true
    toastEl.classList.remove('show')
    closePlotDrawer(); closeStashModal(); closeBmVendorModal(); closeRaidResultModal(); closeDepartModal()
    closePauseModal(); closeSaveModal(); closeGuideModal(); closeKeybindsModal()
    closeInventory(); closeLiveLoot(); closeEncounterDock(); closeVaultModal(); closeShopModal()
    mapUI.toggleFullMap(false)
    const prefId = saveMgr.getPreferredContinueSlotId()
    if (prefId) {
      activeSlotId = prefId
      save = saveMgr.getSlot(prefId)
    }
    sceneMode = 'camp'
    buildCampBackdropOnly()
    renderTitleScreen()
    syncKeybindLabels()
    titleScreenEl.classList.add('open')
    syncHudForSceneMode()
  }

  // =========================================================================
  // 电影级五幕宋韵水墨开场（逐帧参考《逸剑风云决》）：
  //   阶段一：全幅 CG 居中无边框独白 → 纯黑地名过场卡 → 宽银幕 Ken Burns CG (#intro-cutscene)
  //   阶段二：无缝淡入 3D 梁山雪夜实景 + 半透暗墨撕边破框大立绘对话 (#camp-dialogue-overlay)
  // =========================================================================
  const cutsceneEl = document.getElementById('intro-cutscene')
  const cutsceneCanvas = document.getElementById('cutscene-canvas')
  const cutCgA = document.getElementById('cut-cg-a')
  const cutCgB = document.getElementById('cut-cg-b')
  const cutPrologueStack = document.getElementById('cut-prologue-stack')
  const cutCaptionEl = document.getElementById('cut-caption')
  const cutSealEl = document.getElementById('cut-seal')
  const cutAutoBtn = document.getElementById('btn-cut-auto')
  const campDlgEl = document.getElementById('camp-dialogue-overlay')

  let cutActiveLayer = 0
  let cutRevealTimers = []
  let cutAutoTimer = null
  let cutAutoPlay = false
  let cutAllLinesShown = true

  function clearCutsceneTimers() {
    cutRevealTimers.forEach((id) => clearTimeout(id))
    cutRevealTimers = []
    if (cutAutoTimer) { clearTimeout(cutAutoTimer); cutAutoTimer = null }
  }

  function revealAllCutsceneLinesNow() {
    clearCutsceneTimers()
    cutsceneEl?.querySelectorAll('.cut-pl-line, .cut-cap-line').forEach((el) => el.classList.add('shown'))
    cutAllLinesShown = true
    scheduleCutsceneAutoAdvance()
  }

  function scheduleCutsceneAutoAdvance() {
    if (cutAutoTimer) { clearTimeout(cutAutoTimer); cutAutoTimer = null }
    if (!cutsceneOpen || !cutAutoPlay) return
    const beat = OPENING_CUTSCENES[cutsceneIdx]
    const delay = beat?.mode === 'intertitle' ? 2600 : 3200
    cutAutoTimer = setTimeout(() => {
      if (cutsceneOpen && cutAutoPlay) advanceCutscene(true)
    }, delay)
  }

  function syncCutAutoBtn() {
    if (!cutAutoBtn) return
    cutAutoBtn.textContent = cutAutoPlay ? '[自动播放：开]' : '[自动播放：关]'
    cutAutoBtn.classList.toggle('is-on', cutAutoPlay)
  }

  function renderCutsceneUI() {
    clearCutsceneTimers()
    const beat = OPENING_CUTSCENES[cutsceneIdx] || OPENING_CUTSCENES[0]
    if (cutsceneEl) cutsceneEl.dataset.mode = beat.mode || 'cinema'

    // Crossfade widescreen CG layers with smooth GPU Ken Burns pan & zoom
    const src = getOpeningCgSrc(beat.cgKey)
    const nextIdx = cutActiveLayer === 0 ? 1 : 0
    const nextImg = nextIdx === 0 ? cutCgA : cutCgB
    const prevImg = nextIdx === 0 ? cutCgB : cutCgA
    if (src && nextImg) {
      const kb = beat.kenBurns || { s0: 1.02, s1: 1.08, x0: 0, x1: 0, y0: 0, y1: 0 }
      nextImg.style.transition = 'opacity 0.85s ease'
      nextImg.style.transform = `translate(${kb.x0}%, ${kb.y0}%) scale(${kb.s0})`
      nextImg.src = src
      nextImg.classList.add('active')
      if (prevImg) prevImg.classList.remove('active')
      cutActiveLayer = nextIdx
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          nextImg.style.transition = 'opacity 0.85s ease, transform 12s ease-out'
          nextImg.style.transform = `translate(${kb.x1}%, ${kb.y1}%) scale(${kb.s1})`
        })
      })
    } else {
      cutCgA?.classList.remove('active')
      cutCgB?.classList.remove('active')
    }

    // Seal stamp (only shown in open upper-right sky on cinema beats)
    if (cutSealEl) {
      if (beat.seal && beat.mode === 'cinema') {
        cutSealEl.innerHTML = Array.from(beat.seal).map((ch) => `<span>${ch}</span>`).join('')
        cutSealEl.classList.add('has-seal')
      } else {
        cutSealEl.classList.remove('has-seal')
      }
    }

    // Render beat-specific typography (pure classical ivory prose, zero neon chips or opaque boxes!)
    cutAllLinesShown = false
    if (beat.mode === 'prologue' && cutPrologueStack) {
      const lines = beat.lines || []
      cutPrologueStack.innerHTML = lines.map((line) => `<div class="cut-pl-line">${line}</div>`).join('')
      const nodes = Array.from(cutPrologueStack.querySelectorAll('.cut-pl-line'))
      nodes.forEach((node, idx) => {
        const tid = setTimeout(() => {
          node.classList.add('shown')
          if (idx === nodes.length - 1) {
            cutAllLinesShown = true
            scheduleCutsceneAutoAdvance()
          }
        }, 220 + idx * 620)
        cutRevealTimers.push(tid)
      })
    } else if (beat.mode === 'intertitle') {
      const card = document.getElementById('cut-intertitle-card')
      if (card) {
        card.innerHTML = `
          <div class="cut-inter-main">
            <span class="cut-inter-dash"></span>
            <span id="cut-inter-loc">${beat.location || '北宋宣和 · 水泊梁山'}</span>
            <span class="cut-inter-dash"></span>
          </div>
          <div class="cut-inter-sub" id="cut-inter-sub">${beat.subLocation || '大雪夜 · 聚义坡'}</div>
        `
      }
      cutAllLinesShown = true
      scheduleCutsceneAutoAdvance()
    } else if (cutCaptionEl) {
      const lines = beat.captionLines || [beat.caption || '']
      cutCaptionEl.innerHTML = lines.map((line) => `<div class="cut-cap-line">${line}</div>`).join('')
      const nodes = Array.from(cutCaptionEl.querySelectorAll('.cut-cap-line'))
      nodes.forEach((node, idx) => {
        const tid = setTimeout(() => {
          node.classList.add('shown')
          if (idx === nodes.length - 1) {
            cutAllLinesShown = true
            scheduleCutsceneAutoAdvance()
          }
        }, 280 + idx * 540)
        cutRevealTimers.push(tid)
      })
    }

    document.getElementById('cut-dots').innerHTML = OPENING_CUTSCENES.map((_, i) =>
      `<span class="cut-dot${i === cutsceneIdx ? ' active' : ''}"></span>`,
    ).join('')
    syncCutAutoBtn()
    drawOpeningAtmosphere(cutsceneCanvas, cutsceneIdx, simTime)
  }

  function openIntroPrologue(onDone = null) {
    cutsceneOnDone = onDone
    cutsceneIdx = 0
    cutsceneOpen = true
    renderCutsceneUI()
    cutsceneEl?.classList.add('open')
    syncHudForSceneMode()
    audio.playChime(440)
  }

  function finishCutscene() {
    if (!cutsceneOpen) return
    clearCutsceneTimers()
    cutsceneOpen = false
    const cb = cutsceneOnDone
    cutsceneOnDone = null
    if (cb) cb()
    // Fade out cutscene overlay smoothly AFTER 3D camp & dialogue are ready beneath it (zero loading cut!)
    cutsceneEl?.classList.remove('open')
    syncHudForSceneMode()
  }

  function advanceCutscene(fromAuto = false) {
    if (!cutsceneOpen) return
    if (!fromAuto && !cutAllLinesShown) {
      revealAllCutsceneLinesNow()
      return
    }
    if (cutsceneIdx < OPENING_CUTSCENES.length - 1) {
      cutsceneIdx++
      if (audio.playScrollOpen) audio.playScrollOpen()
      renderCutsceneUI()
    } else {
      audio.playChime(587.33)
      finishCutscene()
    }
  }

  cutsceneEl?.addEventListener('click', (e) => {
    if (e.target.closest('#btn-cut-skip')) { finishCutscene(); return }
    if (e.target.closest('#btn-cut-auto')) {
      cutAutoPlay = !cutAutoPlay
      syncCutAutoBtn()
      if (cutAutoPlay && cutAllLinesShown) scheduleCutsceneAutoAdvance()
      else if (!cutAutoPlay && cutAutoTimer) { clearTimeout(cutAutoTimer); cutAutoTimer = null }
      return
    }
    advanceCutscene()
  })

  // =========================================================================
  // 通用对话打字机与破框立绘切换微动效引擎 (支持语义高亮 HTML 标签零破坏逐字显现!)
  // =========================================================================
  const _twSessions = new WeakMap()

  function parseHtmlToSteps(html) {
    const tokens = html.match(/(<[^>]+>|[^<])/g) || []
    const steps = []
    let prefix = ''
    const openTags = []
    for (const tk of tokens) {
      if (tk.startsWith('<')) {
        prefix += tk
        if (tk.startsWith('</')) {
          openTags.pop()
        } else if (!tk.endsWith('/>') && !/^<(br|hr|img|input)\b/i.test(tk)) {
          const m = tk.match(/^<([a-z0-9-]+)/i)
          if (m) openTags.push(m[1])
        }
      } else {
        prefix += tk
        const closing = openTags.slice().reverse().map((t) => `</${t}>`).join('')
        steps.push(prefix + closing)
      }
    }
    return steps
  }

  function finishTypewriter(el) {
    if (!el) return false
    const sess = _twSessions.get(el)
    if (!sess || sess.done) return false
    clearInterval(sess.timer)
    sess.done = true
    el.innerHTML = sess.fullHtml
    _twSessions.delete(el)
    if (sess.onDone) sess.onDone()
    return true
  }

  function startRichTypewriter(el, html, { speedMs = 18, onDone = null } = {}) {
    if (!el) return
    const prev = _twSessions.get(el)
    if (prev && !prev.done) clearInterval(prev.timer)
    const steps = parseHtmlToSteps(html)
    if (!steps.length) {
      el.innerHTML = html
      if (onDone) onDone()
      return
    }
    let idx = 0
    const sess = { done: false, fullHtml: html, onDone, timer: null }
    el.innerHTML = steps[0] + '<span class="tw-caret"></span>'
    sess.timer = setInterval(() => {
      idx++
      if (idx >= steps.length) {
        clearInterval(sess.timer)
        sess.done = true
        el.innerHTML = html
        _twSessions.delete(el)
        if (onDone) onDone()
        return
      }
      el.innerHTML = steps[idx] + '<span class="tw-caret"></span>'
      if (idx % 2 === 0 && audio.playDialogueTick) audio.playDialogueTick()
    }, speedMs)
    _twSessions.set(el, sess)
  }

  function triggerPortraitSwapAnim(frameEl) {
    if (!frameEl) return
    frameEl.classList.remove('ws-portrait-swap')
    void frameEl.offsetWidth
    frameEl.classList.add('ws-portrait-swap')
  }

  // --- Phase 2: 3D 梁山雪夜实景宣纸对话 + 可扩展剧情章节报信演出 ---
  let lastCampDlgPortrait = null
  let activeCampDlgScript = CAMP_OPENING_SCRIPT
  let activeCampDlgOnFinish = null

  function renderCampOpeningDialogue() {
    const step = activeCampDlgScript[campDlgStep]
    if (!step) { closeCampOpeningDialogue(); return }
    const frameEl = document.getElementById('camp-dlg-portrait-frame')
    applyWanderingSwordPortrait(frameEl, document.getElementById('camp-dlg-portrait'), step.portrait)
    if (lastCampDlgPortrait && lastCampDlgPortrait !== step.portrait) triggerPortraitSwapAnim(frameEl)
    lastCampDlgPortrait = step.portrait

    document.getElementById('camp-dlg-speaker').textContent = step.speaker
    const txtEl = document.getElementById('camp-dlg-text')
    const choiceStack = document.getElementById('camp-dlg-choices')
    const nextHint = document.getElementById('camp-dlg-next')
    const richHtml = highlightText(step.text, 'dark')

    if (step.choices && step.choices.length) {
      choiceStack.style.display = 'flex'
      choiceStack.innerHTML = step.choices.map((c, idx) =>
        `<button class="dx-choice-bar" style="--i:${idx}" data-camp-gift="${c.id}">${highlightText(c.label, 'dark')}</button>`,
      ).join('')
      nextHint.style.display = 'none'
      startRichTypewriter(txtEl, richHtml, { speedMs: 16 })
    } else {
      choiceStack.style.display = 'none'
      choiceStack.innerHTML = ''
      nextHint.style.display = 'none'
      startRichTypewriter(txtEl, richHtml, {
        speedMs: 18,
        onDone: () => { if (campDlgOpen && !activeCampDlgScript[campDlgStep]?.choices) nextHint.style.display = 'block' },
      })
    }
  }

  function openCampOpeningDialogue() {
    if (sceneMode !== 'camp') return
    activeCampDlgScript = CAMP_OPENING_SCRIPT
    activeCampDlgOnFinish = null
    campDlgOpen = true
    campDlgStep = 0
    lastCampDlgPortrait = null
    if (audio.playScrollOpen) audio.playScrollOpen()
    if (scene && !campDlgNpc) {
      campDlgNpc = buildEncounterNpc(scene, globalUniforms, {
        id: 'opening_zhugui', npcName: '旱地忽律 · 朱贵', npcStyle: 'scout',
        x: 2.4, z: 2.2, yOffset: 0, facing: -0.9,
      }, getCampTerrainHeight)
    }
    if (hero) {
      hero.spawnAt(-1.2, 3.6, getCampTerrainHeight)
      hero.facing = 2.0
      camYaw = 0.25; camPitch = 0.52; camZoom = 9.2
    }
    campFocusPlotId = null
    renderCampOpeningDialogue()
    campDlgEl?.classList.add('open')
    document.body.classList.add('camp-dlg-open')
    syncHudForSceneMode()
  }

  function playStoryChapterBeat(chapterOrId, { markSeen = true, onAfter = null } = {}) {
    if (sceneMode !== 'camp') return false
    const ch = typeof chapterOrId === 'string' ? getStoryChapterById(chapterOrId) : chapterOrId
    if (!ch || !ch.storyBeat || !Array.isArray(ch.storyBeat.steps) || !ch.storyBeat.steps.length) return false
    closePlotDrawer(); closeStashModal(); closeDepartModal(); closeInventory()
    if (markSeen) {
      if (!save.storySeen || typeof save.storySeen !== 'object') save.storySeen = {}
      save.storySeen[ch.id] = true
      persistSave(save, false)
    }
    activeCampDlgScript = ch.storyBeat.steps
    activeCampDlgOnFinish = () => {
      showCeremonyBanner({
        seal: ch.storyBeat.seal || ch.numeral,
        title: ch.storyBeat.ceremonyTitle || ch.title,
        sub: ch.storyBeat.ceremonySub || ch.summary,
        tone: ch.storyBeat.tone || 'gold',
      })
      if (audio.playChime) audio.playChime(783.99)
      if (onAfter) onAfter()
    }
    campDlgOpen = true
    campDlgStep = 0
    lastCampDlgPortrait = null
    if (audio.playScrollOpen) audio.playScrollOpen()
    renderCampOpeningDialogue()
    campDlgEl?.classList.add('open')
    document.body.classList.add('camp-dlg-open')
    syncHudForSceneMode()
    return true
  }

  function flushPendingStoryBeats() {
    if (sceneMode !== 'camp' || titleOpen || campDlgOpen || raidResultOpen) return false
    const pending = collectPendingStoryBeats(save)
    if (!pending.length) return false
    const nextCh = pending[0]
    return playStoryChapterBeat(nextCh, {
      markSeen: true,
      onAfter: () => {
        syncHudForSceneMode()
        setTimeout(() => flushPendingStoryBeats(), 500)
      },
    })
  }

  function closeCampOpeningDialogue() {
    finishTypewriter(document.getElementById('camp-dlg-text'))
    campDlgOpen = false
    lastCampDlgPortrait = null
    campDlgEl?.classList.remove('open')
    document.body.classList.remove('camp-dlg-open')
    const cb = activeCampDlgOnFinish
    activeCampDlgOnFinish = null
    activeCampDlgScript = CAMP_OPENING_SCRIPT
    syncHudForSceneMode()
    if (cb) cb()
  }

  document.getElementById('camp-dlg-box')?.addEventListener('click', () => {
    if (!campDlgOpen) return
    const txtEl = document.getElementById('camp-dlg-text')
    if (finishTypewriter(txtEl)) return
    const step = activeCampDlgScript[campDlgStep]
    if (step && step.choices) return
    campDlgStep++
    if (audio.playScrollOpen) audio.playScrollOpen()
    renderCampOpeningDialogue()
  })

  document.getElementById('camp-dlg-choices')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-camp-gift]')
    if (!btn) return
    const gid = btn.dataset.campGift
    if (gid === 'gift_build') {
      save.mats.timber += 2; save.mats.herb += 1
      showToast('得动身礼：杉木 +2 · 草药 +1（还差少许银两与建材即可兴建忠义堂！）', 3.4)
    } else if (gid === 'gift_silver') {
      save.totalSilver += 110
      showToast('得动身礼：梁山启动纹银 +110！', 3.2)
    } else if (gid === 'gift_combat') {
      const b1 = createItemInstance('staff', 1, 1)
      const w1 = createItemInstance('sleepWine', 0, 1)
      save.stash.push(b1, w1)
      carryFromStash.push(b1.uid, w1.uid)
      showToast('得动身礼：粗铁哨棒 +1 与 蒙汗药酒×1（已备妥带入首局！）', 3.4)
    }
    save.openingGiftDone = true
    persistSave(save, true, '✓ 梁山立誓已存档')
    audio.playChime(659.25)
    closeCampOpeningDialogue()
  })

  function closeTitleScreenAndPlay(slotId, isFresh = false) {
    audio.unlock()
    activeSlotId = slotId
    save = isFresh ? saveMgr.createNewInSlot(slotId) : (saveMgr.getSlot(slotId) || saveMgr.createNewInSlot(slotId))
    titleOpen = false
    titleScreenEl.classList.remove('open')
    closeSaveModal(); closePauseModal(); closeGuideModal()
    const enterCampFlow = (seamless = false) => {
      save.introSeen = true
      persistSave(save, false)
      const launchCamp = () => {
        enterStrongholdCamp(null, '梁山名册', '', false)
        if (!save.openingGiftDone) openCampOpeningDialogue()
      }
      if (seamless) {
        launchCamp()
      } else {
        runSceneTransition('聚义', '梁山聚义寨', launchCamp)
      }
    }
    if (isFresh || !save.introSeen) {
      openIntroPrologue(() => enterCampFlow(true))
    } else {
      enterCampFlow(false)
    }
  }

  document.getElementById('btn-title-continue').addEventListener('click', () => {
    const id = saveMgr.getPreferredContinueSlotId()
    if (id) closeTitleScreenAndPlay(id, false)
  })
  document.getElementById('btn-title-new').addEventListener('click', () => {
    const emptySlot = saveMgr.listSlots().find((s) => !s.data)
    if (emptySlot) {
      closeTitleScreenAndPlay(emptySlot.slotId, true)
    } else {
      openSaveModal()
      showToast('三个存档槽位均已有数据，请先删除或选择要覆盖的槽位', 3.0)
    }
  })
  document.getElementById('btn-title-saves').addEventListener('click', () => openSaveModal())
  document.getElementById('btn-title-guide').addEventListener('click', () => openGuideModal('loop'))
  document.getElementById('btn-title-keybinds')?.addEventListener('click', () => openKeybindsModal())
  document.getElementById('btn-title-intro')?.addEventListener('click', () => { audio.unlock(); openIntroPrologue(null) })
  document.getElementById('camp-vision-pill')?.addEventListener('click', () => { audio.unlock(); openDepartModal('bianliang') })
  document.getElementById('btn-title-mute').addEventListener('click', toggleMuteUI)
  document.getElementById('btn-title-dev').addEventListener('click', () => {
    const o = devConsole.toggle(); devTabBtn?.classList.toggle('active', o)
  })

  // --- Monolithic 3-Slip Save Manager Modal ---
  function openSaveModal() {
    openSlipMenu = null
    pendingDeleteSlot = null
    saveModalOpen = true
    renderSaveModal()
    saveModalEl.classList.add('open')
  }
  function closeSaveModal() {
    openSlipMenu = null
    pendingDeleteSlot = null
    saveModalOpen = false
    saveModalEl.classList.remove('open')
    if (titleOpen) renderTitleScreen()
  }

  function renderSaveModal() {
    const inCampPlayable = !titleOpen && sceneMode === 'camp'
    document.getElementById('save-modal-sub').textContent = '点击载入 · 右上「···」管理'

    document.getElementById('save-slot-list').innerHTML = saveMgr.listSlots().map(({ slotId, data }) => {
      const sealCn = ['壹', '贰', '叁'][slotId - 1] || String(slotId)
      const isCur = !titleOpen && slotId === activeSlotId && Boolean(data)
      const menuOpen = openSlipMenu === slotId
      const delConfirm = pendingDeleteSlot === slotId
      const menuHtml = `
        <div class="save-kebab-menu${menuOpen ? ' open' : ''}">
          ${inCampPlayable ? `<button data-sv-save="${slotId}">${data ? '覆盖保存至此' : '存至此处'}</button>` : ''}
          ${data ? `<button data-sv-export="${slotId}">导出 JSON 备份</button>` : ''}
          <button data-sv-import="${slotId}">导入 JSON 存档</button>
          ${data ? `<button class="danger" data-sv-del="${slotId}">${delConfirm ? '确认删除此档?' : '删除此存档'}</button>` : ''}
        </div>
      `
      if (!data) {
        return `
          <div class="save-card empty-slot" data-slip-click="${slotId}" data-slip-mode="new">
            <button class="save-kebab-btn" style="position:absolute;top:10px;right:10px" data-slip-more="${slotId}" title="更多操作">···</button>
            ${menuHtml}
            <div class="save-slot-nm">存档${sealCn}</div>
            <div style="font-size:12px;color:var(--ivory-muted)">空白</div>
            <div class="save-cta-hint">新建 →</div>
          </div>
        `
      }
      const bLv = getCampTotalLevel(data.camp)
      return `
        <div class="save-card${isCur ? ' active-slot' : ''}" data-slip-click="${slotId}" data-slip-mode="load">
          <div class="save-card-hdr">
            <span class="save-slot-nm">存档${sealCn}${isCur ? ' · 当前' : ''}</span>
            <button class="save-kebab-btn" data-slip-more="${slotId}" title="更多操作">···</button>
          </div>
          ${menuHtml}
          <div style="font-size:22px;font-weight:900;color:var(--gold-hi)">${data.totalSilver} <span style="font-size:12px;color:var(--ivory-dim)">银</span></div>
          <div class="save-meta-list">
            <span>梁山建设</span><b>${bLv} / 30 阶</b>
            <span>梁山好汉</span><b>${data.hiredMercs.length} / 5 人</b>
            <span>生还撤离</span><b>${data.extractCount} 次</b>
            <span>游玩时长</span><b>${formatPlayTime(data.playSeconds || 0)}</b>
          </div>
          <div class="save-time">保存于 ${formatSaveTimestamp(data.updatedAt)}</div>
          <div class="save-cta-hint">${isCur ? '继续当前进度 →' : '载入此档 →'}</div>
        </div>
      `
    }).join('')
  }

  document.getElementById('btn-close-saves').addEventListener('click', closeSaveModal)
  document.getElementById('save-slot-list').addEventListener('click', (e) => {
    const moreBtn = e.target.closest('[data-slip-more]')
    if (moreBtn) {
      e.stopPropagation()
      const sid = Number(moreBtn.dataset.slipMore)
      openSlipMenu = openSlipMenu === sid ? null : sid
      pendingDeleteSlot = null
      renderSaveModal()
      return
    }
    const saveBtn = e.target.closest('[data-sv-save]')
    if (saveBtn) {
      e.stopPropagation()
      const sid = Number(saveBtn.dataset.svSave)
      activeSlotId = sid
      save.slotId = sid
      openSlipMenu = null
      persistSave(save, true, `✓ 已手动保存至存档${['一', '二', '三'][sid - 1]}`)
      syncHudForSceneMode()
      renderSaveModal()
      audio.playChime(587.33)
      return
    }
    const expBtn = e.target.closest('[data-sv-export]')
    if (expBtn) {
      e.stopPropagation()
      const sid = Number(expBtn.dataset.svExport)
      const json = saveMgr.exportSlotJson(sid)
      if (!json) return
      const blob = new Blob([json], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url; a.download = `shuihu-save-slot${sid}.json`; a.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      openSlipMenu = null; renderSaveModal()
      showToast(`已导出存档${['一', '二', '三'][sid - 1]} JSON 文件`)
      return
    }
    const impBtn = e.target.closest('[data-sv-import]')
    if (impBtn) {
      e.stopPropagation()
      pendingImportSlot = Number(impBtn.dataset.svImport)
      openSlipMenu = null; renderSaveModal()
      document.getElementById('save-import-file').value = ''
      document.getElementById('save-import-file').click()
      return
    }
    const delBtn = e.target.closest('[data-sv-del]')
    if (delBtn) {
      e.stopPropagation()
      const sid = Number(delBtn.dataset.svDel)
      if (pendingDeleteSlot !== sid) {
        pendingDeleteSlot = sid
        renderSaveModal()
        return
      }
      saveMgr.deleteSlot(sid)
      pendingDeleteSlot = null
      openSlipMenu = null
      showToast(`已删除存档${['一', '二', '三'][sid - 1]}`)
      renderSaveModal()
      return
    }
    if (e.target.closest('.save-kebab-menu')) return
    if (openSlipMenu !== null) {
      openSlipMenu = null; pendingDeleteSlot = null; renderSaveModal(); return
    }
    const slip = e.target.closest('[data-slip-click]')
    if (slip) {
      const sid = Number(slip.dataset.slipClick)
      closeTitleScreenAndPlay(sid, slip.dataset.slipMode === 'new')
    }
  })

  document.getElementById('save-import-file').addEventListener('change', (e) => {
    const file = e.target.files?.[0]
    if (!file || !pendingImportSlot) return
    const reader = new FileReader()
    reader.onload = () => {
      try {
        saveMgr.importSlotJson(pendingImportSlot, String(reader.result || ''))
        showToast(`已成功导入到存档${['一', '二', '三'][pendingImportSlot - 1]}！`)
        renderSaveModal()
      } catch (err) {
        showToast(`导入失败：${err.message || 'JSON 格式无效'}`)
      }
    }
    reader.readAsText(file)
  })

  // --- Pause / System Menu Modal (Esc) ---
  function openPauseModal() {
    if (titleOpen) return
    pauseModalOpen = true
    const cn = ['一', '二', '三'][activeSlotId - 1] || activeSlotId
    document.getElementById('pause-sub').textContent = sceneMode === 'camp'
      ? `存档${cn} · 3D 梁山聚义寨`
      : sceneMode === 'blackmarket'
        ? `存档${cn} · 梁山鬼市暗坊`
        : `存档${cn} · ${activeMapDef.shortName}搜打撤进行中`
    document.getElementById('btn-pause-saves').disabled = sceneMode === 'raid'
    document.getElementById('btn-pause-saves').textContent = sceneMode === 'raid'
      ? '局内不可读档（撤离回寨后可存取）'
      : '存档管理与手动保存'
    document.getElementById('btn-pause-abort').style.display = sceneMode === 'raid' ? 'block' : 'none'
    syncAudioButtons()
    pauseModalEl.classList.add('open')
    if (audio.playScrollOpen) audio.playScrollOpen()
    resetMenuFocus('pause-list', '.pause-item')
  }
  function closePauseModal() {
    pauseModalOpen = false
    pauseModalEl.classList.remove('open')
  }
  document.getElementById('btn-pause-resume').addEventListener('click', closePauseModal)
  document.getElementById('btn-close-pause-x')?.addEventListener('click', closePauseModal)
  document.getElementById('btn-pause-saves').addEventListener('click', () => { closePauseModal(); openSaveModal() })
  document.getElementById('btn-pause-guide').addEventListener('click', () => { closePauseModal(); openGuideModal('loop') })
  document.getElementById('btn-pause-keybinds')?.addEventListener('click', () => { closePauseModal(); openKeybindsModal() })
  document.getElementById('btn-pause-intro')?.addEventListener('click', () => { closePauseModal(); openIntroPrologue(null) })
  document.getElementById('btn-pause-mute').addEventListener('click', toggleMuteUI)
  document.getElementById('btn-pause-bgm')?.addEventListener('click', toggleBgmUI)
  document.getElementById('btn-pause-mobile')?.addEventListener('click', () => {
    if (!mobileCtrl) return
    const on = mobileCtrl.toggle()
    const b = document.getElementById('btn-pause-mobile')
    if (b) b.textContent = on ? '触控摇杆：已开启' : '触控摇杆：已关闭'
  })
  document.getElementById('btn-pause-dev').addEventListener('click', () => {
    closePauseModal(); const o = devConsole.toggle(); devTabBtn?.classList.toggle('active', o)
  })
  document.getElementById('btn-pause-abort').addEventListener('click', () => {
    closePauseModal()
    if (sceneMode === 'raid') finishRaid(false, false, '主动放弃本局撤离')
  })
  document.getElementById('btn-pause-title').addEventListener('click', () => {
    if (sceneMode === 'camp') persistSave(save, false)
    openTitleScreen()
  })

  // =========================================================================
  // FLOATING DON'T STARVE PARCHMENT TOOLTIP & CURSOR ITEM
  // =========================================================================
  function showItemTooltip(def, anchorEl, customHint = null) {
    if (mobileCtrl && mobileCtrl.isEnabled()) { hideTooltip(); return }
    if (!def) { hideTooltip(); return }
    const r = RARITY[def.rarity] || RARITY.common
    const isTool = def.type === 'tactical'
    const verb =
      def.type === 'weapon' || def.type === 'armor' || def.type === 'backpack' ? '右键披挂装备'
        : def.type === 'material' ? '带回 3D 梁山聚义寨建寨升级（或卖银）'
          : def.type === 'treasure' ? '左键抓起可锁入贴身暗袋或卖给掌柜'
            : isTool ? '放入腰带 [1-4] 或右键立即施放破局'
              : '放入腰带 [1-4] 或右键立即吃喝使用'
    const pillsHtml = buildItemHighlightPillsHtml(def)
    const nameCol = isTool ? '#8bf2d4' : r.color
    tooltipEl.classList.toggle('is-tool', isTool)
    tooltipEl.innerHTML = `
      <div class="tt-head">
        <span class="tt-name" style="color:${nameCol}">${def.name}</span>
        <span class="tt-val">${def.value > 0 ? `${def.value} 银` : '安全格'}</span>
      </div>
      ${pillsHtml ? `<div class="dx-hl-pills">${pillsHtml}</div>` : ''}
      <div class="tt-desc">${highlightText(def.desc, 'dark')}</div>
      <div class="tt-hint">${highlightText(customHint || `${r.label} · ${verb}`, 'dark')}</div>
    `
    tooltipEl.classList.add('show')
    const rect = anchorEl.getBoundingClientRect()
    const ttW = 276
    const ttH = tooltipEl.offsetHeight || 116
    let left = rect.left + rect.width * 0.5 - ttW * 0.5
    let top = rect.top - ttH - 10
    if (top < 12) top = rect.bottom + 10
    left = Math.max(12, Math.min(window.innerWidth - ttW - 12, left))
    tooltipEl.style.left = `${Math.round(left)}px`
    tooltipEl.style.top = `${Math.round(top)}px`
  }

  function hideTooltip() { tooltipEl.classList.remove('show') }

  function setHeldCursor(obj) {
    heldCursor = obj
    if (obj) {
      cursorGhostImg.src = getPixelIcon(obj.inst.id)
      cursorGhost.style.display = 'block'
    } else {
      cursorGhost.style.display = 'none'
    }
    renderBottomBar()
  }

  // =========================================================================
  // 4-SLOT QUICK BELT + 16-28 STACKABLE BACKPACK + 1-2 SECURE POUCHES
  // =========================================================================
  function getBagCapacity() {
    const pDef = getItemDef(equip.backpack)
    return pDef ? pDef.slots : 16
  }

  function getSecureCap() {
    return (save.camp?.hall || 0) >= 2 ? 2 : 1
  }

  function ensureBagLength() {
    const cap = getBagCapacity()
    while (bag.length < cap) bag.push(null)
    if (bag.length > cap) bag.length = cap
    while (belt.length < 4) belt.push(null)
    if (belt.length > 4) belt.length = 4
    const sCap = getSecureCap()
    while (secureSlots.length < sCap) secureSlots.push(null)
    if (secureSlots.length > sCap) secureSlots.length = sCap
  }

  function getBagCount() {
    let n = 0
    for (const it of bag) if (it) n++
    return n
  }

  function hasHeavyTreasure() {
    for (const it of bag) if (it && getItemDef(it)?.isHeavy) return true
    for (const it of secureSlots) if (it && getItemDef(it)?.isHeavy) return true
    return false
  }

  function syncHeavyState() {
    if (!hero) return
    hero.carryingHeavy = hasHeavyTreasure()
    if (hero.carryingHeavy && !heavyHunterSpawned && sceneMode === 'raid' && raidTime > 1.5) {
      heavyHunterSpawned = true
      spawnHunterPatrol('怀揣生辰重宝，官府猎杀精锐已闻风扑来！', true)
    }
  }

  function getAllCarriedItems() {
    const out = []
    for (const it of belt) if (it) out.push(it)
    for (const it of bag) if (it) out.push(it)
    if (heldCursor && heldCursor.inst) out.push(heldCursor.inst)
    return out
  }

  function getTotalCarriedValue() {
    let sum = 0
    for (const it of getAllCarriedItems()) sum += (getItemDef(it)?.value || 0) * (it.qty || 1)
    for (const it of secureSlots) if (it) sum += (getItemDef(it)?.value || 0) * (it.qty || 1)
    return sum
  }

  function findEmptyBagSlot() {
    ensureBagLength()
    return bag.findIndex((x) => !x)
  }

  function findCarryItemById(itemId) {
    for (let i = 0; i < belt.length; i++) if (belt[i] && belt[i].id === itemId) return { arr: belt, idx: i }
    for (let i = 0; i < bag.length; i++) if (bag[i] && bag[i].id === itemId) return { arr: bag, idx: i }
    return null
  }

  function consumeOneFromArr(arr, idx) {
    const it = arr[idx]
    if (!it) return
    const usedId = it.id
    const q = (it.qty || 1) - 1
    if (q <= 0) {
      arr[idx] = null
      // Auto-refill Belt slot from identical spare stack in Bag so player never runs dry mid-fight!
      if (arr === belt) {
        const spareIdx = bag.findIndex((b) => b && b.id === usedId)
        if (spareIdx >= 0) {
          belt[idx] = bag[spareIdx]
          bag[spareIdx] = null
        }
      }
    } else {
      it.qty = q
    }
    syncHeavyState()
  }

  /**
   * Smart Stackable Pickup:
   * 1. Merges into existing stacks in Belt (if eligible) or Bag up to maxStack (×5 mats, ×3 supplies).
   * 2. Routes fresh consumables/gadgets into empty 4-slot Quick Belt first!
   * 3. Places remaining loot into the 16-28 slot Backpack.
   */
  function addItemToBag(inst, preferBelt = true) {
    if (!inst) return false
    ensureBagLength()
    if (!inst.qty || inst.qty < 1) inst.qty = 1
    const maxS = getItemMaxStack(inst)
    let rem = inst.qty

    if (maxS > 1) {
      const lists = isBeltEligible(inst) ? [belt, bag] : [bag]
      for (const list of lists) {
        for (let i = 0; i < list.length && rem > 0; i++) {
          const cur = list[i]
          if (cur && canStackWith(cur, inst)) {
            const curQ = cur.qty || 1
            const room = maxS - curQ
            if (room > 0) {
              const take = Math.min(room, rem)
              cur.qty = curQ + take
              if (!inst.starterFreebie) cur.starterFreebie = false
              rem -= take
            }
          }
        }
      }
      if (rem <= 0) {
        syncHeavyState(); renderBottomBar(); if (invOpen) renderInventoryModal()
        return true
      }
      inst.qty = rem
    }

    if (preferBelt && isBeltEligible(inst)) {
      const bi = belt.findIndex((x) => !x)
      if (bi >= 0) {
        belt[bi] = inst
        syncHeavyState(); renderBottomBar(); if (invOpen) renderInventoryModal()
        return true
      }
    }

    const idx = findEmptyBagSlot()
    if (idx < 0) return false
    bag[idx] = inst
    syncHeavyState(); renderBottomBar(); if (invOpen) renderInventoryModal()
    return true
  }

  function addOrDropItem(itemId) {
    const inst = typeof itemId === 'string' ? createItemInstance(itemId) : itemId
    if (!inst) return
    if (addItemToBag(inst)) {
      const def = getItemDef(inst)
      mapUI.spawnFloatingText(hero.pos, `+ ${def.name}`, RARITY[def.rarity].color)
    } else if (world && world.addLootContainer) {
      const drop = world.addLootContainer('遗落包袱', 'supplyCrate', 'villageHouse', hero.pos.x + 0.8, hero.pos.z + 0.8, 0, 0, 0, inst)
      drop.items = [inst]
      drop.revealedCount = 1
      showToast(`行囊已满，【${getItemDef(inst).name}】已置于脚边`)
    }
  }

  function syncHeroGear() {
    if (!hero) return
    const wDef = getItemDef(equip.weapon)
    const aDef = getItemDef(equip.armor)
    const pDef = getItemDef(equip.backpack)
    hero.applyEquipmentVisuals(wDef, aDef, pDef)
    if ((save.camp?.clinic || 0) >= 3) {
      hero.coldResist = Math.min(0.92, (hero.coldResist || 0) + 0.18)
    }
    document.getElementById('tab-ico-bag').src = getPixelIcon(pDef ? pDef.id : 'sackPack')
    ensureBagLength()
    syncHeavyState()
    renderBottomBar()
  }

  function equipItemFromBag(bagIdx) {
    const inst = bag[bagIdx]
    if (!inst) return
    const def = getItemDef(inst)
    if (!def) return
    if (def.type === 'weapon') {
      const old = equip.weapon; equip.weapon = inst; bag[bagIdx] = old || null
      audio.playWhoosh(1.15); showToast(`已换持【${def.name}】`)
    } else if (def.type === 'armor') {
      const old = equip.armor; equip.armor = inst; bag[bagIdx] = old || null
      audio.playLoot(); showToast(`已披挂【${def.name}】（御寒 ${Math.round((def.coldResist || 0) * 100)}%）`)
    } else if (def.type === 'backpack') {
      const old = equip.backpack
      const filledNonSelf = bag.filter((x, i) => x && i !== bagIdx).length
      if (filledNonSelf > def.slots - (old ? 1 : 0)) { showToast('行囊物品过多，请先腾出空位！'); return }
      const kept = bag.filter((x, i) => x && i !== bagIdx)
      equip.backpack = inst
      bag = new Array(def.slots).fill(null)
      for (let i = 0; i < kept.length; i++) bag[i] = kept[i]
      if (old && kept.length < def.slots) bag[kept.length] = old
      audio.playLoot(); showToast(`已换背【${def.name}】（${def.slots} 格）`)
    }
    selectedBagIdx = -1; hideTooltip(); syncHeroGear()
    if (invOpen) renderInventoryModal()
  }

  function detonateFireBlast(cx, cy, cz, radius, dmg, label = '爆燃!') {
    effects.spawnShockRing(cx, cy + 0.6, cz, '#ff7828', 28, radius * 1.45)
    effects.spawnSparks(cx, cy + 1.1, cz, 34, '#ffe682', '#e0361f')
    if (audio.playExplosion) audio.playExplosion()
    else audio.playImpact(0.45)
    shakeMag = Math.max(shakeMag, 0.45)
    let hitCnt = 0
    for (const e of enemies) {
      if (e.dead) continue
      const d = Math.hypot(e.pos.x - cx, e.pos.z - cz)
      if (d <= radius) {
        const falloff = 1 - (d / radius) * 0.35
        const dealt = Math.round(dmg * falloff)
        const killed = e.takeDamage(dealt, new THREE.Vector3(cx, cy, cz), true)
        e.blindStagger(2.2)
        mapUI.spawnFloatingText(e.pos, `${label} ${dealt}`, '#ff9442')
        hitCnt++
        if (killed) {
          raidKills++
          const table = e.tier === 'boss' ? 'shrineVault' : e.tier === 'bandit' ? 'banditBody' : 'soldierBody'
          const drop = world.addLootContainer(`${e.name}包袱`, e.tier === 'boss' ? 'goldChest' : 'supplyCrate', table, e.pos.x, e.pos.z, 0, 1, 2, null)
          drop.revealedCount = 0
        }
      }
    }
    // Chain-detonate nearby explosive oil jars!
    if (world && world.breakables) {
      for (const j of world.breakables) {
        if (!j.broken && j.isOilJar && Math.hypot(j.x - cx, j.z - cz) <= radius * 0.9) {
          j.broken = true; j.mesh.visible = false
          effects.spawnCeramicShards(j.x, j.y, j.z)
          detonateFireBlast(j.x, j.y, j.z, 5.4, 65, '连环火油!')
        }
      }
    }
    // Map 3 Ambush: blasting near the Live Imperial Convoy breaks the wheels and halts the carts!
    if (world && world.convoy && Math.hypot(cx - world.convoy.x, cz - world.convoy.z) <= radius + 8.5) {
      world.convoy.haltByAmbush({
        onConvoyEvent: handleConvoyEvent,
      })
    }
    return hitCnt
  }

  function useItemFromSlot(source, idx) {
    const arr = source === 'belt' ? belt : bag
    const inst = arr[idx]
    if (!inst || !hero || hero.dead) return false
    const def = getItemDef(inst)
    if (!def) return false
    if (source === 'bag' && (def.type === 'weapon' || def.type === 'armor' || def.type === 'backpack')) {
      equipItemFromBag(idx); return true
    }
    if (def.type === 'food' || def.type === 'drink' || def.type === 'med') {
      const applyConsume = () => {
        const cur = arr[idx]
        if (!cur || cur.uid !== inst.uid || !hero || hero.dead) return
        if (def.warmth) hero.warmth = Math.max(0, Math.min(100, hero.warmth + def.warmth))
        if (def.hp) hero.hp = Math.min(hero.maxHp, hero.hp + def.hp)
        if (def.stamina) hero.stamina = Math.min(100, hero.stamina + def.stamina)
        if (def.cureBleed && hero.bleeding) { hero.bleeding = false; mapUI.spawnFloatingText(hero.pos, '已止血', '#8cc285') }
        if (def.buff) { hero.activeBuff = { ...def.buff, remaining: def.buff.duration }; mapUI.spawnFloatingText(hero.pos, def.buff.name, '#e6be60') }
        consumeOneFromArr(arr, idx); selectedBagIdx = -1; hideTooltip(); audio.playConsume()
        mapUI.spawnFloatingText(hero.pos, def.name, '#f2e6c8')
        renderBottomBar(); if (invOpen) renderInventoryModal()
      }
      if (sceneMode === 'raid') {
        if (hero.consumeChannel) { showToast('正在使用补给中，请先稳住身形！', 1.6); return false }
        const chanDur = def.type === 'med' ? 1.45 : 1.10
        const verb = def.type === 'med' ? '包扎敷药' : def.type === 'drink' ? '痛饮烈酒' : '大口进食'
        if (!hero.startConsumeChannel(`${verb} · ${def.name}`, chanDur, applyConsume)) {
          showToast('战斗硬直中，先脱身再补给！', 1.5); return false
        }
        hideTooltip()
        return true
      }
      applyConsume()
      return true
    }
    if (def.id === 'intelMap') {
      consumeOneFromArr(arr, idx); selectedBagIdx = -1; hideTooltip(); mapUI.revealAll(); audio.playChime(523.25)
      showToast('展开《沧州官道残图》！全图迷雾散尽，三大劫案据点、暗道与撤离方位尽现舆图！', 3.6)
      renderBottomBar(); if (invOpen) renderInventoryModal()
      return true
    }
    if (def.id === 'lime') {
      consumeOneFromArr(arr, idx); selectedBagIdx = -1; hideTooltip()
      effects.spawnLimeCloud(hero.pos.x, hero.pos.y, hero.pos.z); audio.playWhoosh(0.75)
      let hits = 0
      for (const e of enemies) {
        if (!e.dead && Math.hypot(e.pos.x - hero.pos.x, e.pos.z - hero.pos.z) <= 6.8) {
          e.blindStagger(3.6); mapUI.spawnFloatingText(e.pos, '致盲', '#ece8de'); hits++
        }
      }
      for (const s of world.shopkeepers || []) {
        if (s.npcObj && !s.npcObj.hidden && Math.hypot(s.npcObj.pos.x - hero.pos.x, s.npcObj.pos.z - hero.pos.z) <= 6.8) {
          subdueShopkeeper(s, '石灰迷眼')
        }
      }
      const zone = getShopZoneAt(hero.pos.x, hero.pos.z)
      if (zone) triggerShopSecurity(zone.shopId, '店内抛撒石灰粉', false)
      showToast(hits > 0 ? `石灰粉迷眼，致盲 ${hits} 名护院/官兵！` : '扬出蒙眼石灰粉')
      renderBottomBar(); if (invOpen) renderInventoryModal()
      return true
    }
    if (def.id === 'sleepWine') {
      consumeOneFromArr(arr, idx); selectedBagIdx = -1; hideTooltip()
      effects.spawnShockRing(hero.pos.x, hero.pos.y + 0.9, hero.pos.z, '#b57ae0', 18, 5.2)
      audio.playConsume()
      let slept = 0, staggered = 0
      for (const e of enemies) {
        if (e.dead || Math.hypot(e.pos.x - hero.pos.x, e.pos.z - hero.pos.z) > 6.2) continue
        if (e.alertState !== 'combat') {
          e.putToSleep(7.0)
          mapUI.spawnFloatingText(e.pos, '蒙汗药昏睡!', '#d29bf2')
          slept++
        } else {
          e.blindStagger(2.2)
          mapUI.spawnFloatingText(e.pos, '药雾眩晕', '#d29bf2')
          staggered++
        }
      }
      for (const s of world.shopkeepers || []) {
        if (s.npcObj && !s.npcObj.hidden && Math.hypot(s.npcObj.pos.x - hero.pos.x, s.npcObj.pos.z - hero.pos.z) <= 6.2) {
          subdueShopkeeper(s, '蒙汗药放倒')
        }
      }
      showToast(slept > 0 ? `【蒙汗药酒】无声放倒 ${slept} 名守卫（0 警报，背刺一刀秒）！` : staggered > 0 ? `药雾呛晕 ${staggered} 名交战敌兵！` : '挥出蒙汗药酒雾（需贴近守卫 6 米内）', 3.4)
      renderBottomBar(); if (invOpen) renderInventoryModal()
      return true
    }
    if (def.id === 'fireBomb') {
      consumeOneFromArr(arr, idx); selectedBagIdx = -1; hideTooltip()
      const locked = findNearestLockEnemy(7.6)
      let throwDir = locked ? locked.dir : getMouseAimDir()
      if (!throwDir) throwDir = new THREE.Vector3(Math.sin(hero.facing), 0, Math.cos(hero.facing))
      hero.facing = Math.atan2(throwDir.x, throwDir.z)
      const throwDist = locked ? Math.min(4.8, Math.max(1.8, locked.dist)) : 3.4
      const bx = hero.pos.x + throwDir.x * throwDist
      const bz = hero.pos.z + throwDir.z * throwDist
      const by = getRaidHeight(bx, bz)
      const hitCnt = detonateFireBlast(bx, by, bz, 5.4, 74, '轰天雷')
      // Blast open any locked vault within 5.0m!
      let blastedVault = null
      for (const c of world.lootContainers) {
        if (c.locked && Math.hypot(c.x - bx, c.z - bz) <= 5.2) {
          c.locked = false; blastedVault = c
        }
      }
      const zone = getShopZoneAt(bx, bz)
      if (zone) triggerShopSecurity(zone.shopId, '投掷轰天雷炸店', true)
      else if (blastedVault) {
        if (activeMapDef?.isTutorial) {
          for (const e of enemies) if (!e.dead && e.tutorialZone === 4) e.alertTo(hero.pos, true)
          markTutorialStep('vaultOpened', 'loud')
        } else {
          addWanted(BALANCE.wanted.forcedLockWantedGain, `轰天雷炸开${blastedVault.vaultTitle}`)
        }
      }
      showToast(blastedVault ? `轰天雷直接炸开【${blastedVault.vaultTitle}】并重创 ${hitCnt} 敌！` : `轰天雷爆燃！重创震飞 ${hitCnt} 名敌兵！`, 3.4)
      renderBottomBar(); if (invOpen) renderInventoryModal()
      return true
    }
    if (def.id === 'ironKey') {
      showToast(mobileCtrl?.isEnabled() ? '【暗道铁钥】携带至地图中央「时迁暗桩密道」即可直接撤离！' : '【暗道铁钥】携带至地图中央「时迁暗桩密道」按 E 即可直接撤离！', 3.0)
      return false
    }
    if (def.id === 'signalArrow') {
      if (!extracting) { showToast('请抵达撤离点点火后再燃放【穿云响箭】！'); return false }
      consumeOneFromArr(arr, idx); selectedBagIdx = -1; hideTooltip()
      extracting.remaining = Math.max(0.8, extracting.remaining * 0.5)
      effects.spawnShockRing(hero.pos.x, hero.pos.y + 1.2, hero.pos.z, '#e89642', 24, 6.2)
      audio.playChime(659.25); showToast('穿云响箭破空！撤离坚守时间减半！')
      renderBottomBar(); if (invOpen) renderInventoryModal()
      return true
    }
    if (def.type === 'material') {
      showToast(`【${def.name}】为建寨建材（单格叠 ×5），带回 3D 梁山即可兴建升级`)
      return false
    }
    showToast(mobileCtrl?.isEnabled()
      ? `【${def.name}】为奇珍（${def.value} 银），可点【暗袋】锁保底或卖给掌柜`
      : `【${def.name}】为奇珍（${def.value} 银），可按 [I] 锁入暗袋或卖给掌柜`)
    return false
  }

  function useItemFromBag(bagIdx) { return useItemFromSlot('bag', bagIdx) }

  // =========================================================================
  // BOTTOM ACTION BELT (4 Quick Belt + 3 Gear + Bag Hub [I] + 1-2 Secure!)
  // =========================================================================
  function renderBeltSlotHtml(it, slotIdx) {
    if (!it) return `<div class="ds-slot empty" data-belt-slot="${slotIdx}"><span class="slot-key">${slotIdx + 1}</span></div>`
    const d = getItemDef(it)
    const heldCls = heldCursor && heldCursor.from === 'belt' && heldCursor.idx === slotIdx ? ' held-src' : ''
    const qtyHtml = (it.qty || 1) > 1 ? `<span class="slot-qty">${it.qty}</span>` : ''
    return `
      <div class="ds-slot rare-${d.rarity}${heldCls}" data-belt-slot="${slotIdx}" data-item-id="${d.id}" data-forge-lv="${it.forgeLevel || 0}">
        <span class="slot-key">${slotIdx + 1}</span>
        <img class="px-icon" src="${getPixelIcon(d.id)}" alt="${d.name}" />
        ${qtyHtml}
      </div>
    `
  }

  function findBestQuickSupplySlot() {
    // Prefer urgent healing / warmth from belt, else first belt item, else first usable food/med/drink in bag
    const needHeal = hero && hero.hp < hero.maxHp * 0.65
    const needWarm = hero && hero.warmth < 45
    let best = null
    const scoreItem = (it, src, idx) => {
      const d = getItemDef(it)
      if (!d) return -1
      if (d.type === 'med') return needHeal ? 100 : 40
      if (d.type === 'drink') return needWarm ? 95 : 35
      if (d.type === 'food') return needHeal ? 80 : 30
      if (src === 'belt') return 25 - idx
      return -1
    }
    let bestScore = -1
    for (let i = 0; i < belt.length; i++) {
      if (!belt[i]) continue
      const sc = scoreItem(belt[i], 'belt', i)
      if (sc > bestScore) { bestScore = sc; best = { src: 'belt', idx: i, inst: belt[i], def: getItemDef(belt[i]) } }
    }
    if (!best) {
      for (let i = 0; i < bag.length; i++) {
        if (!bag[i]) continue
        const sc = scoreItem(bag[i], 'bag', i)
        if (sc > bestScore) { bestScore = sc; best = { src: 'bag', idx: i, inst: bag[i], def: getItemDef(bag[i]) } }
      }
    }
    return best
  }

  function useMobileQuickSupply() {
    if (sceneMode !== 'raid') return
    const best = findBestQuickSupplySlot()
    if (!best) { openInventory('bag'); return }
    useItemFromSlot(best.src, best.idx)
  }

  function renderBottomBar() {
    ensureBagLength()
    const cap = getBagCapacity()
    const bagCnt = getBagCount()
    if (hudBagBadgeEl) hudBagBadgeEl.textContent = `${bagCnt}`
    if (wingBagCntEl) wingBagCntEl.textContent = `${bagCnt}/${cap}`
    const mobBagBadge = document.getElementById('mob-bag-badge')
    if (mobBagBadge) mobBagBadge.textContent = bagCnt > 0 ? `${bagCnt}` : ''
    if (mobileCtrl && mobileCtrl.syncQuickSupply) {
      const sup = findBestQuickSupplySlot()
      mobileCtrl.syncQuickSupply(sup ? {
        icon: getPixelIcon(sup.def.id),
        qty: sup.inst.qty || 1,
        name: sup.def.name,
      } : null)
    }

    const beltHtml = []
    for (let i = 0; i < 4; i++) beltHtml.push(renderBeltSlotHtml(belt[i], i))
    document.getElementById('ds-belt-slots').innerHTML = beltHtml.join('')
    renderSkillHudSlots()

    const secHtml = secureSlots.map((secIt, sIdx) => {
      const secDef = getItemDef(secIt)
      const secHeld = heldCursor && heldCursor.from === 'secure' && heldCursor.idx === sIdx ? ' held-src' : ''
      const qtyHtml = secIt && (secIt.qty || 1) > 1 ? `<span class="slot-qty">${secIt.qty}</span>` : ''
      return `
        <div class="ds-slot secure-slot${secDef ? ` rare-${secDef.rarity}` : ''}${secHeld}" data-secure-slot="${sIdx}" data-item-id="${secDef ? secDef.id : ''}" data-forge-lv="${secIt?.forgeLevel || 0}">
          <img class="px-icon" src="${getPixelIcon(secDef ? secDef.id : 'uiLock')}" style="opacity:${secDef ? 1 : 0.45}" alt="暗袋" />
          ${qtyHtml}
          <span class="slot-lbl" style="color:var(--gold-hi)">${secDef ? '保底' : `暗袋${secureSlots.length > 1 ? sIdx + 1 : ''}`}</span>
        </div>
      `
    })
    document.getElementById('ds-secure-slot-wrap').innerHTML = secHtml.join('')
  }

  const invBarEl = document.getElementById('ds-inv-bar')
  invBarEl.addEventListener('click', (e) => {
    if (sceneMode !== 'raid') return
    const skSlot = e.target.closest('[data-skill-slot]')
    if (skSlot) {
      castHeroSkillSlot(Number(skSlot.dataset.skillSlot))
      return
    }
    if (e.target.closest('[data-open-bag-hub]') || e.target.closest('[data-equip-lbl]') || e.target.closest('[data-secure-slot]')) {
      openInventory('bag'); return
    }
    const bSlot = e.target.closest('[data-belt-slot]')
    if (bSlot) {
      const slotIdx = Number(bSlot.dataset.beltSlot)
      if (belt[slotIdx]) useItemFromSlot('belt', slotIdx)
      else openInventory('bag')
    }
  })
  invBarEl.addEventListener('contextmenu', (e) => {
    e.preventDefault()
    if (sceneMode !== 'raid') return
    const bSlot = e.target.closest('[data-belt-slot]')
    if (bSlot && belt[Number(bSlot.dataset.beltSlot)]) useItemFromSlot('belt', Number(bSlot.dataset.beltSlot))
  })
  invBarEl.addEventListener('mouseover', (e) => {
    const slot = e.target.closest('.ds-slot')
    if (!slot) return
    const itemId = slot.dataset.itemId
    const flv = Number(slot.dataset.forgeLv || 0)
    if (itemId) {
      const def = getItemDef({ id: itemId, forgeLevel: flv })
      const hint = slot.dataset.secureSlot !== undefined ? '贴身暗袋 · 点击开行囊整理'
        : slot.dataset.beltSlot !== undefined ? `[${Number(slot.dataset.beltSlot) + 1}] 点击或按键使用`
          : null
      showItemTooltip(def, slot, hint)
    } else if (slot.dataset.secureSlot !== undefined) {
      showItemTooltip({ name: '贴身暗袋（空）', rarity: 'legendary', value: 0, desc: '战死不掉之安全格，点击打开行囊可将重宝拖入。' }, slot, '点击开行囊')
    }
  })
  invBarEl.addEventListener('mouseout', (e) => { if (e.target.closest('.ds-slot')) hideTooltip() })

  // =========================================================================
  // IN-STORE SECURITY FIRST-RESPONDER + GTA 1–5★ WANTED POLICE ESCALATION
  // =========================================================================
  function getShopZoneAt(x, z) {
    if (!world || !world.shopZones) return null
    for (const sz of world.shopZones) {
      const b = sz.floorBox
      if (x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ) return sz
    }
    return null
  }

  function isSpottedByShopSecurity(shopId) {
    for (const e of enemies) {
      if (e.dead || e.shopId !== shopId) continue
      const dx = hero.pos.x - e.pos.x, dz = hero.pos.z - e.pos.z
      const d = Math.hypot(dx, dz)
      if (d < (hero.stealth ? 3.2 : 5.2)) return true
      if (d < (hero.stealth ? 8.5 : 13.5)) {
        const dot = (dx * Math.sin(e.facing) + dz * Math.cos(e.facing)) / Math.max(0.01, d)
        if (dot > 0.15) return true
      }
    }
    return false
  }

  /**
   * 店内安保第一响应：玩家在商铺内有不轨行为（拔刀、偷陈列展柜、闯后堂禁地、强抢柜台）时，
   * 店内护院/金瓜武士第一时间拔刀上前拿人！若未能在鸣锣倒计时内逃脱/制伏，才会惊动店外官府警力！
   */
  function triggerShopSecurity(shopId, reason, loudImmediate = false) {
    if (sceneMode !== 'raid' || !shopId) return
    const zone = world.shopZones?.find((z) => z.shopId === shopId)
    const shopName = zone ? zone.name : '商铺'

    let wokeGuards = 0
    for (const e of enemies) {
      if (e.dead || e.shopId !== shopId) continue
      if (!e.shopHostile || e.alertState !== 'combat') {
        e.shopHostile = true
        e.alertTo(hero.pos, true)
        mapUI.spawnFloatingText(e.pos, '护院拿贼!', '#f6be58')
        wokeGuards++
      } else {
        e.alertTo(hero.pos, true)
      }
    }

    const firstAlert = !alertedShops.has(shopId)
    alertedShops.add(shopId)

    // Shopkeeper reacts dynamically to ANY crime inside their shop (even stealing display shelves!)
    const shopObj = world.shopkeepers?.find((s) => s.id === shopId)
    if (shopObj && shopObj.npcObj && !shopObj.npcObj.hidden && shopObj.npcObj.state === 'idle') {
      triggerShopkeeperReaction(shopObj, reason)
    }

    if (wokeGuards > 0 || firstAlert) {
      audio.playAlert(true)
      showToast(`${shopName}护院拿人！`, 2.6)
    }

    // Staged alarm bell: In-store guards fight FIRST; fleeing shopkeeper or bell summons GTA Police!
    const delay = loudImmediate ? 3.2 : 5.8
    const starsToAdd = loudImmediate ? BALANCE.wanted.robberyWantedGain : 1
    if (!pendingShopAlarm || pendingShopAlarm.shopId !== shopId || loudImmediate) {
      pendingShopAlarm = {
        shopId, shopName,
        timer: pendingShopAlarm && pendingShopAlarm.shopId === shopId ? Math.min(pendingShopAlarm.timer, delay) : delay,
        stars: Math.max(pendingShopAlarm?.stars || 0, starsToAdd),
        reason,
      }
    }
    updateSecurityBanner()
  }

  function triggerShopkeeperReaction(shop, reason = '抢劫') {
    const npc = shop?.npcObj
    if (!npc || npc.hidden) return
    audio.playPanicVoice()
    if (shop.personality === 'fighter') {
      // 孙二哥 — 江湖黑店悍汉直接翻出柜台拔刀跟你拼命!
      shop.robbed = true
      npc.state = 'hostile'
      npc.hideRig()
      const fx = npc.pos.x + 0.6
      const fz = npc.pos.z + 2.2
      const fighter = new EnemyAgent(scene, globalUniforms, effects, audio, {
        id: `shop_fight_${shop.id}_${Date.now()}`,
        name: `暴怒掌柜 · ${shop.name.split('·').pop().trim()}`,
        tier: 'elite',
        faction: 'imperial',
        shopId: shop.id,
        yOffset: shop.yOffset || 0,
        x: fx,
        z: fz,
      })
      fighter.alertTo(hero.pos, true)
      enemies.push(fighter)
      effects.spawnSparks(fx, npc.pos.y + 1.3, fz, 18, '#ff9852', '#ffd878')
      mapUI.spawnFloatingText(fighter.pos, '敢抢老子？抄刀!', '#ff6248')
      showToast(`【${shop.name}】翻出柜台怒吼：“好狗胆！敢在店里撒野，拿命来！”`, 3.8)
    } else {
      const pathPts = shop.escapePath || [[shop.x + 4.6, shop.z], [shop.x, shop.z + 9.2]]
      const shout = shop.personality === 'clerk_alarm'
        ? '大胆刁民竟敢劫官银！鸣锣——调禁军！'
        : '救命啊！强盗抢当铺啦！快鸣锣报官！'
      npc.startFleeToBell(pathPts, shout)
      mapUI.spawnFloatingText(npc.pos, '跑去鸣锣报官!', '#ff7652')
    }
  }

  function subdueShopkeeper(shop, method = '刀背震慑') {
    const npc = shop?.npcObj
    if (!npc || npc.hidden || npc.state === 'cower') return false
    npc.flashHit(hero.pos, 3.2)
    npc.setCowering(true, '好汉饶命！密押和私银全给您，小的绝不报官！')
    audio.playPanicVoice()
    effects.spawnSparks(npc.pos.x, npc.pos.y + 1.1, npc.pos.z, 12, '#ffe088', '#d87842')
    mapUI.spawnFloatingText(npc.pos, `制伏掌柜 (${method})!`, '#f0cf78')
    if (!shop.pocketDropped) {
      shop.pocketDropped = true
      if (shop.vaultId && !knownCodes.has(shop.vaultId) && world.vaultCodes && world.vaultCodes[shop.vaultId]) {
        knownCodes.add(shop.vaultId)
        audio.playChime(659.25)
        showToast(`制伏【${shop.name}】！掌柜颤抖交出【${getVaultShortName(shop.vaultId)}金库密押 ${world.vaultCodes[shop.vaultId]}】并停止报官！`, 4.4)
      } else {
        const bonus = world.addLootContainer(
          `${shop.name}怀中暗银`, 'supplyCrate', 'shopCounter',
          npc.pos.x + 0.5, npc.pos.z + 0.6, 0.2, 1, 2, createItemInstance('ingot'), shop.yOffset || 0,
        )
        bonus.revealedCount = bonus.items.length
        showToast(`制伏【${shop.name}】！吓出怀中官银锭，成功阻止其鸣锣告官！`, 3.6)
      }
    }
    return true
  }

  function executeShopRobbery(shop, fromDirectHit = false) {
    if (!shop || !shop.canRob || shop.robbed) return
    shop.robbed = true
    closeShopModal()
    audio.playWhoosh(0.75); shakeMag = Math.max(shakeMag, 0.38)
    const tx = shop.npcObj ? shop.npcObj.pos.x : shop.x
    const tz = shop.npcObj ? shop.npcObj.pos.z : shop.z
    effects.spawnSparks(tx, getRaidHeight(tx, tz) + 1.2, tz, 20, '#ffd872', '#e84830')

    const drop = world.addLootContainer(
      `${shop.name} · 钱柜财宝`, 'goldChest', shop.robTable || 'shopCounter',
      shop.x + 0.6, shop.z + 1.8, 0.3, 3, 5, null, shop.yOffset || 0,
    )
    drop.revealedCount = drop.items.length
    mapUI.spawnFloatingText(hero.pos, fromDirectHit ? '拔刀硬抢!' : '强抢钱柜!', '#f05a46')

    triggerShopkeeperReaction(shop, `明抢${shop.name}钱柜`)
    // In-Store Security Acts FIRST, then Alarm Bell / Fleeing Shopkeeper triggers GTA Police!
    triggerShopSecurity(shop.id, `明抢${shop.name}钱柜`, true)
    if (!fromDirectHit) openLiveLoot(drop)
  }

  function reactEncounterNpc(enc, mode, opts = {}) {
    if (!enc) return
    const npc = enc.npcObj
    const px = npc ? npc.pos.x : enc.x
    const pz = npc ? npc.pos.z : enc.z
    if (mode === 'say' && npc) {
      npc.say(opts.line || '……', 3.4, opts.color || '#f6ecd2')
    } else if (mode === 'cower' && npc) {
      audio.playPanicVoice()
      npc.setCowering(true, opts.line || '救命啊官爷！有响马抢劫！')
      mapUI.spawnFloatingText(npc.pos, '惊恐求饶!', '#ffd878')
    } else if (mode === 'hostile_boss' || mode === 'hostile_bandit') {
      audio.playAlert(true)
      enc.resolved = true
      if (npc) {
        npc.state = 'hostile'
        npc.hideRig()
      }
      const isBoss = mode === 'hostile_boss'
      const foe = new EnemyAgent(scene, globalUniforms, effects, audio, {
        id: `enc_foe_${enc.id}_${Date.now()}`,
        name: opts.name || enc.npcName,
        tier: isBoss ? 'boss' : 'elite',
        faction: isBoss ? 'imperial' : 'bandit',
        yOffset: enc.yOffset || 0,
        heightFn: getRaidHeight,
        x: px,
        z: pz,
      })
      foe.alertTo(hero.pos, true)
      enemies.push(foe)
      effects.spawnShockRing(px, getRaidHeight(px, pz) + 0.6, pz, '#ff6a38', 18, 5.2)
      mapUI.spawnFloatingText(foe.pos, isBoss ? '暴怒动手!' : '翻脸抄刀!', '#ff4c38')
      showToast(`【${enc.npcName}】怒喝：“${opts.line || '好狗胆，吃我一招！'}”`, 4.0)
    }
  }

  function handleEncounterNpcDirectHit(enc) {
    const npc = enc.npcObj
    if (!npc || npc.hidden) return
    npc.flashHit(hero.pos, 4.0)
    effects.spawnSparks(npc.pos.x, npc.pos.y + 1.3, npc.pos.z, 14, '#ffe498', '#ff6432')
    audio.playImpact(0.95)
    if (enc.id === 'luzhishen') {
      closeEncounterDock()
      reactEncounterNpc(enc, 'hostile_boss', { name: '震怒 · 花和尚鲁智深', line: '好大胆！敢拿兵刃戳洒家？吃我一禅杖！' })
    } else if (enc.id === 'darkInn') {
      closeEncounterDock()
      for (let i = 0; i < 2; i++) {
        const b = new EnemyAgent(scene, globalUniforms, effects, audio, {
          id: `amb_hit_${Date.now()}_${i}`, name: '黑灶恶寇', tier: 'bandit', faction: 'bandit',
          x: npc.pos.x + (i === 0 ? 4.5 : -4.2), z: npc.pos.z + 3.2,
        })
        b.alertTo(hero.pos, true); enemies.push(b)
      }
      reactEncounterNpc(enc, 'hostile_bandit', { name: '黑灶恶汉', line: '敢砸老子黑灶？弟兄们抄家伙剁了他！' })
    } else if (enc.id === 'merchant') {
      closeEncounterDock()
      enc.resolved = true
      reactEncounterNpc(enc, 'cower', { line: '救命啊官爷！有响马行凶抢劫啦！' })
      if (!enc.droppedByHit) {
        enc.droppedByHit = true
        const drop = world.addLootContainer('脚夫遗落包袱', 'supplyCrate', 'villageHouse', npc.pos.x + 0.6, npc.pos.z + 0.6, 0.2, 1, 2, createItemInstance('silverBit'))
        drop.revealedCount = drop.items.length
      }
      for (const en of enemies) if (!en.dead && Math.hypot(en.pos.x - npc.pos.x, en.pos.z - npc.pos.z) < 32) en.alertTo(hero.pos, true)
      showToast('脚夫惊恐抱头惨叫，惊动了官道上的巡逻官兵！', 3.4)
    } else if (enc.id === 'zhugui') {
      if (npc.hitCount < 2) {
        npc.state = 'defensive'
        npc.say('少侠莫要动怒！自己人，快收起兵刃！', 3.6, '#8ce0b8')
        showToast('朱贵惊退一步：“少侠莫要误伤自己人！”', 3.0)
      } else {
        closeEncounterDock()
        enc.resolved = true
        npc.state = 'vanished'
        effects.spawnLimeCloud(npc.pos.x, npc.pos.y, npc.pos.z)
        npc.hideRig()
        showToast('朱贵摇头扔下烟雾遁走：“今日道不同，后会有期！”', 3.6)
      }
    } else if (enc.id === 'diviner') {
      closeEncounterDock()
      enc.resolved = true
      effects.spawnShockRing(npc.pos.x, npc.pos.y + 0.8, npc.pos.z, '#e8c468', 22, 6.2)
      hero.takeHit(16, npc.pos, null, (pos, txt, col) => mapUI.spawnFloatingText(pos, txt, col))
      npc.state = 'vanished'
      npc.hideRig()
      for (const en of enemies) if (!en.dead && Math.hypot(en.pos.x - npc.pos.x, en.pos.z - npc.pos.z) < 34) en.alertTo(hero.pos, true)
      showToast('盲眼道人竹杖震地冷笑：“因果自受！”——化作雪雾遁去，林间官兵闻声杀来！', 3.8)
    }
  }

  function updateSecurityBanner() {
    if (sceneMode !== 'raid' || !pendingShopAlarm) {
      securityBarEl.classList.remove('show')
      return
    }
    securityBarEl.classList.add('show')
    securityTxtEl.textContent = `${pendingShopAlarm.shopName}护院拿人 · ${Math.max(0, pendingShopAlarm.timer).toFixed(1)}s 鸣锣`
  }

  function getActivePoliceCount() {
    let n = 0
    for (const e of enemies) if (!e.dead && e.isPolice) n++
    return n
  }

  function addWanted(delta, reason = '') {
    if (delta <= 0 || sceneMode !== 'raid') return
    const prev = wantedStars
    wantedStars = Math.min(5, wantedStars + delta)
    wantedCooldownTimer = BALANCE.wanted.cooldownDecaySec / getWatchtowerDecaySpeed()
    wantedWaveTimer = Math.min(wantedWaveTimer, prev === 0 ? 2.4 : 4.2)
    audio.playDrumPulse()
    audio.playAlert(true)
    showToast(`官府海捕 ${wantedStars}★`, 2.6)
    updateWantedHUD(true)
  }

  function spawnPoliceWave() {
    if (wantedStars <= 0 || sceneMode !== 'raid' || !hero) return
    const current = getActivePoliceCount()
    if (current >= BALANCE.wanted.maxActivePolice) return

    const templates = {
      1: [['官府巡捕', 'soldier'], ['州府快班', 'soldier']],
      2: [['州府快班', 'soldier'], ['伏路弓弩手', 'archer']],
      3: [['府衙精锐枪兵', 'elite'], ['官军弓弩手', 'archer'], ['州府快班', 'soldier']],
      4: [['禁军精锐', 'elite'], ['禁军精锐', 'elite'], ['连弩手', 'archer'], ['连弩手', 'archer']],
      5: [['海捕指挥都头', 'boss'], ['禁军亲卫', 'elite'], ['神臂弩手', 'archer']],
    }
    const squad = templates[wantedStars] || templates[1]
    const baseAngle = Math.random() * Math.PI * 2
    let spawned = 0
    for (let i = 0; i < squad.length; i++) {
      if (current + spawned >= BALANCE.wanted.maxActivePolice) break
      const [name, tier] = squad[i]
      const ang = baseAngle + (i - squad.length * 0.5) * 0.28
      const dist = 24 + Math.random() * 7
      const mapHalf = activeMapDef.half || WORLD.half
      let sx = THREE.MathUtils.clamp(hero.pos.x + Math.cos(ang) * dist, -mapHalf + 8, mapHalf - 8)
      let sz = THREE.MathUtils.clamp(hero.pos.z + Math.sin(ang) * dist, -mapHalf + 8, mapHalf - 8)
      if (world.isPointInShelter(sx, sz)) { sx += 10; sz += 10 }
      const officer = new EnemyAgent(scene, globalUniforms, effects, audio, {
        id: `pol_${policeSpawnSeq++}`,
        name, tier, faction: 'imperial', isPolice: true,
        heightFn: getRaidHeight,
        x: sx, z: sz,
      })
      officer.alertTo(hero.pos, true)
      enemies.push(officer)
      spawned++
    }
    if (spawned > 0) {
      audio.playDrumPulse()
      showToast(`【${wantedStars}★ 官府警力】${spawned} 名追兵自风雪中合围逼近！`, 3.0)
    }
  }

  function spawnHunterPatrol(reason = '巡雪猎杀队正在向你所在雪原合围！', heavyAlert = false) {
    if (sceneMode !== 'raid' || !hero || hero.dead) return
    const activeHunters = enemies.filter((e) => !e.dead && e.isPolice).length
    if (activeHunters >= BALANCE.wanted.maxActivePolice) return
    const squad = heavyAlert
      ? [['追宝禁军精锐', 'elite'], ['追宝神臂弩手', 'archer'], ['巡雪快班刀手', 'soldier']]
      : raidTime >= 190
        ? [['巡雪猎杀精锐', 'elite'], ['伏雪弩手', 'archer'], ['快班追兵', 'soldier']]
        : [['巡雪快班', 'soldier'], ['伏雪弓弩手', 'archer']]
    const baseAngle = Math.random() * Math.PI * 2
    let spawned = 0
    for (let i = 0; i < squad.length; i++) {
      const [name, tier] = squad[i]
      const ang = baseAngle + (i - squad.length * 0.5) * 0.42
      const dist = 20 + Math.random() * 6
      const mapHalf = activeMapDef.half || WORLD.half
      let sx = THREE.MathUtils.clamp(hero.pos.x + Math.cos(ang) * dist, -mapHalf + 8, mapHalf - 8)
      let sz = THREE.MathUtils.clamp(hero.pos.z + Math.sin(ang) * dist, -mapHalf + 8, mapHalf - 8)
      if (world.isPointInShelter(sx, sz)) { sx += 11; sz += 11 }
      const hunter = new EnemyAgent(scene, globalUniforms, effects, audio, {
        id: `hunt_${policeSpawnSeq++}`,
        name, tier, faction: 'imperial', isPolice: true,
        heightFn: getRaidHeight,
        x: sx, z: sz,
      })
      hunter.alertTo(hero.pos, heavyAlert)
      if (!heavyAlert) {
        hunter.alertState = 'suspicious'
        hunter.awareness = 0.42
        hunter.investigatePos = hero.pos.clone()
      }
      enemies.push(hunter)
      spawned++
    }
    if (spawned > 0) {
      audio.playDrumPulse()
      showToast(`【巡雪猎杀队】${reason}`, 4.2)
    }
  }

  function updateWantedHUD(inCombat) {
    if (sceneMode !== 'raid' || wantedStars <= 0) {
      wantedBarEl.classList.remove('show')
      return
    }
    wantedBarEl.classList.add('show')
    let starsHtml = ''
    for (let i = 1; i <= 5; i++) starsHtml += `<span class="wstar${i <= wantedStars ? ' on' : ''}">★</span>`
    wantedStarsEl.innerHTML = starsHtml
    wantedSubEl.textContent = inCombat
      ? `增援 ${Math.max(0, wantedWaveTimer).toFixed(0)}s`
      : `消星 ${Math.max(0, wantedCooldownTimer).toFixed(0)}s`
  }

  // =========================================================================
  // SONG BRASS-WHEEL VAULT KEYPAD MODAL (3 Crystal-Clear Breach Paths!)
  // =========================================================================
  function getCompassDirectionCN(dx, dz) {
    // World coordinates: -Z = 北, +Z = 南, +X = 东, -X = 西
    const ang = Math.atan2(dx, -dz) // 0=北, PI/2=东, PI=南, -PI/2=西
    const dirs = ['正北', '东北', '正东', '东南', '正南', '西南', '正西', '西北']
    const idx = Math.round(((ang + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4)) % 8
    return dirs[idx]
  }

  function findCodeNoteForVault(vaultId) {
    return (world?.codeNotes || []).find((n) => n.vaultId === vaultId && !n.collected) || null
  }

  function openVaultModal(container) {
    setHeldCursor(null)
    closeLiveLoot(); closeInventory(); closeEncounterDock(); closeShopModal()
    mapUI.toggleFullMap(false)
    activeVault = container
    const hasCode = knownCodes.has(container.vaultId)
    if (!hasCode && container.vaultId) {
      mapUI.trackedVaultIds.add(container.vaultId)
    }
    vaultDigits = hasCode ? container.vaultCode.split('').map(Number) : [1, 1, 1, 1]

    document.getElementById('vault-title').textContent = `${container.vaultTitle} · 机关铜轮`
    const hintEl = document.getElementById('vault-hint')
    const wheelsEl = document.getElementById('vault-wheels')
    const methodsEl = document.getElementById('vault-methods')
    const codeActsEl = document.getElementById('vault-code-actions')
    const smashLabel = activeMapDef?.isTutorial
      ? '暴力砸锁（惊动正门守库兵）'
      : `暴力砸锁 (+${BALANCE.wanted.forcedLockWantedGain}★警力)`
    document.getElementById('btn-vault-smash').textContent = smashLabel

    if (hasCode) {
      hintEl.innerHTML = highlightText(`【四位铜轮密押：${container.vaultCode}】 · 密押已备齐并自动对齐，点击下方即可 0 警报无声开启！`, 'parch')
      if (wheelsEl) wheelsEl.style.display = 'flex'
      if (methodsEl) { methodsEl.style.display = 'none'; methodsEl.innerHTML = '' }
      if (codeActsEl) codeActsEl.style.display = 'flex'
      renderVaultWheels()
    } else {
      const note = findCodeNoteForVault(container.vaultId)
      const fireBombFound = findCarryItemById('fireBomb')
      const bombQty = fireBombFound ? (fireBombFound.arr[fireBombFound.idx]?.qty || 1) : 0
      let noteDesc = '在附近屋舍外侧后墙或青蓝后门寻《密押账册》，拿到后再回此箱自动对码。'
      if (note) {
        const dx = note.x - hero.pos.x, dz = note.z - hero.pos.z
        const dist = Math.max(1, Math.round(Math.hypot(dx, dz)))
        const dir = getCompassDirectionCN(dx, dz)
        noteDesc = `已感应【${note.title}】位于 <b>${dir}约 ${dist} 米</b> 案几处（小地图与地面已标出青玉「密」印）！`
      }
      hintEl.innerHTML = highlightText('此金库已落铜轮暗锁，无需猜密码——请从以下三种方式任选其一破开：', 'parch')
      if (wheelsEl) wheelsEl.style.display = 'none'
      if (codeActsEl) codeActsEl.style.display = 'none'
      if (methodsEl) {
        methodsEl.style.display = 'flex'
        methodsEl.innerHTML = `
          <div class="vault-method-card">
            <div class="vault-method-info">
              <div class="vault-method-title" style="color:#84f5df">法一 · 窃取密押（0 警报无声开库）</div>
              <div class="vault-method-sub">${noteDesc}</div>
            </div>
            <button class="ds-btn parch" data-vault-act="track" style="flex-shrink:0">${note ? '追踪密押 ▸' : '明白'}</button>
          </div>
          <div class="vault-method-card bomb">
            <div class="vault-method-info">
              <div class="vault-method-title" style="color:#fad478">法二 · 轰天雷爆破（免密押立刻炸开）</div>
              <div class="vault-method-sub">${bombQty > 0 ? `随身携有【轰天雷 ×${bombQty}】，可当场引爆直接炸开金库（会惊动附近守卫）` : '当前未携带【轰天雷】（行囊木箱/黑市可得）'}</div>
            </div>
            <button class="ds-btn" data-vault-act="bomb" ${bombQty > 0 ? '' : 'disabled'} style="flex-shrink:0;opacity:${bombQty > 0 ? 1 : 0.45}">引爆炸库</button>
          </div>
          <div class="vault-method-card smash">
            <div class="vault-method-info">
              <div class="vault-method-title" style="color:#ff9488">法三 · 暴力硬砸（立刻开启 · 触发警报）</div>
              <div class="vault-method-sub">${activeMapDef?.isTutorial ? '强行撬碎铜锁立刻搜刮，但会立刻惊动门口守库兵！' : `强行撬碎铜锁立刻搜刮，但会触发 +${BALANCE.wanted.forcedLockWantedGain}★ 官府警力围剿！`}</div>
            </div>
            <button class="ds-btn crimson" data-vault-act="smash" style="flex-shrink:0">暴力砸锁</button>
          </div>
        `
      }
    }
    vaultModal.classList.add('open')
    if (audio.playScrollOpen) audio.playScrollOpen()
  }

  function closeVaultModal() { activeVault = null; vaultModal.classList.remove('open') }

  function executeVaultSmash() {
    if (!activeVault) return
    const target = activeVault
    target.locked = false; closeVaultModal(); audio.playImpact(0.55)
    effects.spawnSparks(target.x, target.y + 0.8, target.z, 26, '#ffe082', '#ff5428')
    shakeMag = Math.max(shakeMag, 0.42)
    const zone = getShopZoneAt(target.x, target.z)
    if (zone) {
      triggerShopSecurity(zone.shopId, `暴力砸开${target.vaultTitle}`, true)
    } else if (activeMapDef?.isTutorial) {
      for (const e of enemies) if (!e.dead && e.tutorialZone === 4) e.alertTo(hero.pos, true)
      markTutorialStep('vaultOpened', 'loud')
    } else {
      for (const e of enemies) if (!e.dead && Math.hypot(e.pos.x - target.x, e.pos.z - target.z) < 34) e.alertTo(hero.pos, true)
      addWanted(BALANCE.wanted.forcedLockWantedGain, `暴力砸开${target.vaultTitle}`)
      spawnPoliceWave()
    }
    openLiveLoot(target)
  }

  function executeVaultFireBomb() {
    if (!activeVault) return
    const found = findCarryItemById('fireBomb')
    if (!found) { showToast('未携带【轰天雷】！'); return }
    const target = activeVault
    consumeOneFromArr(found.arr, found.idx)
    renderBottomBar()
    target.locked = false
    closeVaultModal()
    const hitCnt = detonateFireBlast(target.x, target.y, target.z, 5.4, 74, '轰天雷')
    const zone = getShopZoneAt(target.x, target.z)
    if (zone) {
      triggerShopSecurity(zone.shopId, `轰天雷炸开${target.vaultTitle}`, true)
    } else if (activeMapDef?.isTutorial) {
      for (const e of enemies) if (!e.dead && e.tutorialZone === 4) e.alertTo(hero.pos, true)
      markTutorialStep('vaultOpened', 'loud')
    } else {
      addWanted(BALANCE.wanted.forcedLockWantedGain, `轰天雷炸开${target.vaultTitle}`)
    }
    showToast(`轰天雷直接炸开【${target.vaultTitle}】${hitCnt > 0 ? `并震创 ${hitCnt} 敌` : ''}！`, 3.4)
    openLiveLoot(target)
  }

  document.getElementById('vault-methods')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-vault-act]')
    if (!btn || !activeVault) return
    const act = btn.dataset.vaultAct
    if (act === 'track') {
      const note = findCodeNoteForVault(activeVault.vaultId)
      closeVaultModal()
      if (note) {
        mapUI.trackedVaultIds.add(note.vaultId)
        mapUI.waypoint = { x: note.x, z: note.z }
        const dist = Math.max(1, Math.round(Math.hypot(note.x - hero.pos.x, note.z - hero.pos.z)))
        const dir = getCompassDirectionCN(note.x - hero.pos.x, note.z - hero.pos.z)
        audio.playChime(659.25)
        showToast(`已标出【${note.title}】方位（${dir} ${dist} 米）！循青玉「密」印前往拿码再回来开箱`, 4.5)
      }
    } else if (act === 'bomb') {
      executeVaultFireBomb()
    } else if (act === 'smash') {
      executeVaultSmash()
    }
  })

  function renderVaultWheels() {
    document.getElementById('vault-wheels').innerHTML = vaultDigits.map((d, idx) => `
      <div class="wheel-col">
        <button class="ds-btn" data-w-idx="${idx}" data-w-dir="1" style="padding:2px 12px">▲</button>
        <div class="wheel-digit">${d}</div>
        <button class="ds-btn" data-w-idx="${idx}" data-w-dir="-1" style="padding:2px 12px">▼</button>
      </div>
    `).join('')
  }

  document.getElementById('vault-wheels').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-w-idx]')
    if (!btn) return
    const idx = Number(btn.dataset.wIdx), dir = Number(btn.dataset.wDir)
    vaultDigits[idx] = ((vaultDigits[idx] - 1 + dir + 9) % 9) + 1
    audio.playSearchTick('lock'); renderVaultWheels()
  })
  document.getElementById('btn-close-vault').addEventListener('click', closeVaultModal)
  document.getElementById('btn-vault-try').addEventListener('click', () => {
    if (!activeVault) return
    if (vaultDigits.join('') === activeVault.vaultCode) {
      const target = activeVault
      target.locked = false; closeVaultModal(); audio.playChime(784)
      mapUI.spawnFloatingText(hero.pos, '暗码无声解锁!', '#96e89a')
      showToast(`机关铜轮轻响，【${target.vaultTitle}】无声开启！（0 安保/警力惊动）`, 3.4)
      if (!activeMapDef?.isTutorial) {
        showCeremonyBanner({ seal: '智', title: `无声开库 · ${target.vaultTitle}`, sub: '四位密押合契 · 0 警力惊动', tone: 'jade' })
      }
      markTutorialStep('vaultOpened', 'silent')
      openLiveLoot(target)
    } else {
      audio.playClang(); shakeMag = Math.max(shakeMag, 0.14)
      showToast('铜轮卡滞，密押不对！请绕后门寻密押账册，或暴力砸锁', 2.6)
    }
  })
  document.getElementById('btn-vault-smash').addEventListener('click', executeVaultSmash)

  // =========================================================================
  // IN-WORLD SHOPKEEPER TRADE & GTA LOUD ROBBERY MODAL
  // =========================================================================
  function openShopModal(shop) {
    setHeldCursor(null)
    closeLiveLoot(); closeInventory(); closeEncounterDock(); closeVaultModal()
    mapUI.toggleFullMap(false)
    activeShop = shop
    renderShopModal()
    shopModal.classList.add('open')
  }

  function closeShopModal() { activeShop = null; shopModal.classList.remove('open'); hideTooltip() }

  function renderShopModal() {
    if (!activeShop) return
    const sellMult = getSellPriceMultiplier(save.camp)
    const tavernBuyDisc = (save.camp?.tavern || 0) >= 4 ? 0.88 : (save.camp?.tavern || 0) >= 2 ? 0.95 : 1.0
    const buyMult = BALANCE.economy.buyPriceMult * tavernBuyDisc
    document.getElementById('shop-title').textContent = activeShop.shopTitle
    document.getElementById('shop-sub').textContent = `销赃倍率 ${(sellMult * 100).toFixed(0)}% · 仅用随身盘缠`
    document.getElementById('shop-silver-lbl').textContent = `随身盘缠 ${raidSilver} 银`

    const sellRows = []
    bag.forEach((it, idx) => {
      if (!it) return
      const d = getItemDef(it), q = it.qty || 1
      const price = Math.max(5, Math.round(d.value * sellMult)) * q
      sellRows.push(`
        <div class="shop-item-row">
          <div style="display:flex;align-items:center;gap:7px;min-width:0">
            <img class="px-icon" src="${getPixelIcon(d.id)}" alt="" />
            <div>
              <div style="font-size:12px;font-weight:800;color:${RARITY[d.rarity].color}">${d.name}${q > 1 ? ` ×${q}` : ''}</div>
              <div style="font-size:10.5px;color:#b8a68a">收购价 ${price} 银</div>
            </div>
          </div>
          <button class="ds-btn gold" data-shop-sell="${idx}" style="padding:3px 9px;font-size:11px">卖出 +${price}</button>
        </div>
      `)
    })
    document.getElementById('shop-sell-list').innerHTML = sellRows.length
      ? sellRows.join('')
      : '<div style="font-size:11px;color:#9c8c72;padding:12px 4px">随身行囊暂无可售物资。</div>'

    document.getElementById('shop-buy-list').innerHTML = SHOP_BUY_STOCK.map((m) => {
      const d = ITEMS[m.id]
      const price = Math.max(10, Math.round(m.price * buyMult))
      const canBuy = raidSilver >= price && findEmptyBagSlot() >= 0
      const tagCls = d.type === 'tactical' ? '' : d.type === 'material' ? ' mat' : ' food'
      const tagHtml = d.shelfTag ? `<span class="mkt-tag${tagCls}">${d.shelfTag}</span>` : ''
      return `
        <div class="shop-item-row" data-tip-item="${d.id}" style="opacity:${canBuy ? 1 : 0.48}">
          <div style="display:flex;align-items:center;gap:7px;min-width:0">
            <img class="px-icon" src="${getPixelIcon(d.id)}" alt="" />
            <div>
              <div style="font-size:11.5px;font-weight:800;color:${d.type === 'tactical' ? '#8bf2d4' : RARITY[d.rarity].color};display:flex;align-items:center;gap:5px;flex-wrap:wrap">${d.name}${tagHtml}</div>
              <div style="font-size:10px;color:#b8a68a">${price} 银</div>
            </div>
          </div>
          <button class="ds-btn moss" data-shop-buy="${m.id}" data-shop-price="${price}" ${canBuy ? '' : 'disabled'} style="padding:3px 9px;font-size:11px">购入</button>
        </div>
      `
    }).join('')

    const robBar = document.getElementById('shop-rob-bar')
    if (activeShop.canRob && !activeShop.robbed) {
      robBar.style.display = 'flex'
      document.getElementById('btn-rob-shop').textContent = `拔刀强抢钱柜！(护院先上 +${BALANCE.wanted.robberyWantedGain}★)`
    } else {
      robBar.style.display = 'none'
    }
  }

  document.getElementById('btn-close-shop').addEventListener('click', closeShopModal)
  document.getElementById('shop-sell-list').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-shop-sell]')
    if (!btn || !activeShop) return
    const idx = Number(btn.dataset.shopSell)
    const it = bag[idx]
    if (!it) return
    const d = getItemDef(it), q = it.qty || 1
    const price = Math.max(5, Math.round(d.value * getSellPriceMultiplier(save.camp))) * q
    bag[idx] = null; raidSilver += price; audio.playLoot()
    syncHeavyState()
    mapUI.spawnFloatingText(hero.pos, `+${price} 盘缠`, '#ebbf5a')
    renderBottomBar(); renderShopModal()
  })
  document.getElementById('btn-sell-treasures').addEventListener('click', () => {
    if (!activeShop) return
    const sellMult = getSellPriceMultiplier(save.camp)
    let count = 0, total = 0
    for (let i = 0; i < bag.length; i++) {
      const it = bag[i]
      if (!it) continue
      const d = getItemDef(it)
      if (d.type === 'treasure') { total += Math.max(5, Math.round(d.value * sellMult)); bag[i] = null; count++ }
    }
    if (count === 0) { showToast('行囊中暂无奇珍可售'); return }
    raidSilver += total; audio.playChime(587.33)
    showToast(`售出 ${count} 件奇珍，获 ${total} 银装入随身盘缠（安全撤离后归入寨库）！`)
    renderBottomBar(); renderShopModal()
  })
  document.getElementById('shop-buy-list').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-shop-buy]')
    if (!btn || !activeShop) return
    const id = btn.dataset.shopBuy, price = Number(btn.dataset.shopPrice)
    if (raidSilver < price) { showToast('随身盘缠不足（出征前可在大地图多带银两）'); return }
    if (!addItemToBag(createItemInstance(id))) { showToast('随身行囊已满'); return }
    raidSilver -= price; audio.playLoot()
    showToast(`购入【${ITEMS[id].name}】`); renderShopModal()
  })
  document.getElementById('btn-rob-shop').addEventListener('click', () => {
    if (!activeShop || !activeShop.canRob || activeShop.robbed) return
    executeShopRobbery(activeShop, false)
  })

  // =========================================================================
  // LIVE CHEST LOOT WINDOW & FULL INVENTORY & ENCOUNTER DOCK
  // =========================================================================
  function openLiveLoot(container) {
    closeInventory()
    liveLoot = { container, revealTimer: 0 }
    lootDrawer.classList.add('open')
    document.body.classList.add('loot-open')
    if (audio.playBoxOpen) audio.playBoxOpen()
    renderLiveLootDrawer()
    for (const e of enemies) {
      if (!e.dead && !e.neutralShopGuard && Math.hypot(e.pos.x - hero.pos.x, e.pos.z - hero.pos.z) < 9.5) {
        e.alertTo(hero.pos, false)
      }
    }
  }

  function closeLiveLoot() { liveLoot = null; lootDrawer.classList.remove('open'); document.body.classList.remove('loot-open'); hideTooltip() }

  function renderLiveLootDrawer() {
    if (!liveLoot) return
    const c = liveLoot.container
    // Defensive guard: strip any corrupted/null item entries so a container can never freeze!
    if (c.items.some((x) => !x || !getItemDef(x))) {
      c.items = c.items.filter((x) => x && getItemDef(x))
      c.revealedCount = Math.min(c.revealedCount, c.items.length)
    }
    document.getElementById('ld-title').textContent = c.name
    const grid = document.getElementById('ld-grid')
    const total = c.items.length, rev = Math.min(c.revealedCount, total)
    const searchDur = hasShiqianActive() ? 0.28 : 0.48
    if (total === 0) {
      grid.innerHTML = `<div class="chest-sub" style="grid-column:1/-1;padding:12px 0;text-align:center">箱内已空</div>`
      document.getElementById('ld-status').textContent = '已搜空'; return
    }
    const cells = []
    for (let i = 0; i < total; i++) {
      if (i < rev) {
        const it = c.items[i], def = getItemDef(it)
        if (!def) continue
        cells.push(`
          <div class="ds-slot rare-${def.rarity}" data-ld-idx="${i}" data-item-id="${def.id}">
            <img class="px-icon" src="${getPixelIcon(def.id)}" alt="${def.name}" />
            ${(it.qty || 1) > 1 ? `<span class="slot-qty">${it.qty}</span>` : ''}
          </div>
        `)
      } else {
        const pct = i === rev ? Math.min(100, (liveLoot.revealTimer / searchDur) * 100) : 0
        cells.push(`<div class="ds-slot empty chest-slot-unrev"><span>?</span>${i === rev ? `<div class="search-mini"><div style="width:${pct.toFixed(0)}%"></div></div>` : ''}</div>`)
      }
    }
    grid.innerHTML = cells.join('')
    const takeAllKey = formatKeyShort(keybinds.takeAll)
    const isMobLoot = Boolean(mobileCtrl && mobileCtrl.isEnabled())
    document.getElementById('ld-status').textContent = rev < total
      ? `${hasShiqianActive() ? '时迁快手翻找中' : '翻找中'} (${rev}/${total})...`
      : isMobLoot ? `共 ${total} 件 · 轻触单拿或一键全收` : `共 ${total} 件 · 点击或按 [${takeAllKey}] 收入`
  }

  function takeRevealedFromLiveLoot(idx) {
    if (!liveLoot) return
    const c = liveLoot.container
    if (idx >= c.revealedCount || !c.items[idx]) return
    const inst = c.items[idx]
    if (!addItemToBag(inst)) { showToast(mobileCtrl?.isEnabled() ? '行囊已满！可先用干粮或丢弃杂物腾位' : '行囊已满！可右键吃掉干粮或丢弃杂物腾位'); return }
    const def = getItemDef(inst)
    c.items.splice(idx, 1); c.revealedCount = Math.max(0, c.revealedCount - 1)
    hideTooltip(); audio.playLoot(); mapUI.spawnFloatingText(hero.pos, `+ ${def.name}`, RARITY[def.rarity].color)
    markGuideStep('lootContainer')
    markTutorialStep('looted')
    renderLiveLootDrawer(); if (c.items.length === 0) closeLiveLoot()
  }

  function takeAllRevealed() {
    if (!liveLoot) return
    const c = liveLoot.container
    let taken = 0
    while (c.revealedCount > 0 && c.items.length > 0) {
      if (!addItemToBag(c.items[0])) { showToast('行囊已满，剩余物资留在箱内'); break }
      c.items.shift(); c.revealedCount--; taken++
    }
    if (taken > 0) { audio.playLoot(); showToast(`收入 ${taken} 件物资`); markGuideStep('lootContainer'); markTutorialStep('looted') }
    hideTooltip(); renderLiveLootDrawer(); if (c.items.length === 0) closeLiveLoot()
  }

  const ldGridEl = document.getElementById('ld-grid')
  ldGridEl.addEventListener('click', (e) => { const cell = e.target.closest('[data-ld-idx]'); if (cell) takeRevealedFromLiveLoot(Number(cell.dataset.ldIdx)) })
  ldGridEl.addEventListener('contextmenu', (e) => { e.preventDefault(); const cell = e.target.closest('[data-ld-idx]'); if (cell) takeRevealedFromLiveLoot(Number(cell.dataset.ldIdx)) })
  ldGridEl.addEventListener('mouseover', (e) => { const cell = e.target.closest('[data-ld-idx]'); if (cell && cell.dataset.itemId) showItemTooltip(ITEMS[cell.dataset.itemId], cell, '点击收入随身行囊') })
  ldGridEl.addEventListener('mouseout', (e) => { if (e.target.closest('[data-ld-idx]')) hideTooltip() })
  document.getElementById('btn-close-ld').addEventListener('click', closeLiveLoot)
  document.getElementById('btn-take-all').addEventListener('click', takeAllRevealed)

  function matchesInvCategory(def, cat) {
    if (!def || cat === 'all') return true
    if (cat === 'gear') return def.type === 'weapon' || def.type === 'armor' || def.type === 'backpack'
    if (cat === 'supply') return def.type === 'food' || def.type === 'drink' || def.type === 'med'
    if (cat === 'treasure') return def.type === 'treasure'
    if (cat === 'material') return def.type === 'material'
    if (cat === 'tactical') return !['weapon', 'armor', 'backpack', 'food', 'drink', 'med', 'treasure', 'material'].includes(def.type)
    return true
  }

  let invDrag = null
  let hoveredInvSlot = null
  let suppressNextInvClick = false

  function getSlotItem(loc) {
    if (!loc) return null
    if (loc.src === 'bag') return bag[loc.idx] || null
    if (loc.src === 'belt') return belt[loc.idx] || null
    if (loc.src === 'secure') return secureSlots[loc.idx] || null
    if (loc.src === 'equip') return equip[loc.key] || null
    return null
  }

  function setSlotItem(loc, val) {
    if (!loc) return
    if (loc.src === 'bag') bag[loc.idx] = val || null
    else if (loc.src === 'belt') belt[loc.idx] = val || null
    else if (loc.src === 'secure') secureSlots[loc.idx] = val || null
    else if (loc.src === 'equip') equip[loc.key] = val || null
  }

  function readSlotLoc(el) {
    if (!el || !el.dataset.slotSrc) return null
    const src = el.dataset.slotSrc
    if (src === 'equip') return { src, key: el.dataset.slotKey, idx: -1 }
    if (src === 'trash') return { src, idx: -1 }
    return { src, idx: Number(el.dataset.slotIdx) }
  }

  function dropSlotItem(loc) {
    const it = getSlotItem(loc)
    if (!it || loc.src === 'equip') return false
    setSlotItem(loc, null)
    const c = world.addLootContainer('遗落包袱', 'supplyCrate', 'villageHouse', hero.pos.x + 0.7, hero.pos.z + 0.7, 0, 0, 0, it)
    c.items = [it]; c.revealedCount = 1
    selectedBagIdx = -1
    audio.playLoot(); syncHeavyState(); renderBottomBar()
    if (invOpen) renderInventoryModal()
    return true
  }

  function equipFromSlot(loc) {
    const it = getSlotItem(loc)
    if (!it) return false
    const def = getItemDef(it)
    if (!def || !['weapon', 'armor', 'backpack'].includes(def.type)) return false
    if (def.type === 'backpack') {
      const old = equip.backpack
      const filledOther = bag.filter((x, i) => x && !(loc.src === 'bag' && i === loc.idx)).length
      if (filledOther > def.slots - (old ? 1 : 0)) { showToast('行囊物品过多，先腾出空位'); return false }
      const kept = bag.filter((x, i) => x && !(loc.src === 'bag' && i === loc.idx))
      if (loc.src !== 'bag') setSlotItem(loc, null)
      equip.backpack = it
      bag = new Array(def.slots).fill(null)
      for (let i = 0; i < kept.length; i++) bag[i] = kept[i]
      if (old && kept.length < def.slots) bag[kept.length] = old
    } else {
      const old = equip[def.type]
      equip[def.type] = it
      setSlotItem(loc, old || null)
    }
    audio.playWhoosh(1.12)
    selectedInvSource = 'equip'; selectedBagIdx = -1; selectedEquipKey = def.type
    syncHeroGear()
    if (invOpen) renderInventoryModal()
    return true
  }

  /**
   * Atomic drag/bind transfer across Bag <-> Belt [1-4] <-> Secure Pouch <-> Equipped Gear <-> Trash!
   * Handles stack merging and seamless slot swapping so you NEVER get blocked by a full belt.
   */
  function transferSlot(from, to) {
    if (!from || !to) return false
    if (from.src === to.src && from.idx === to.idx && from.key === to.key) return false
    const srcItem = getSlotItem(from)
    if (!srcItem || from.src === 'equip') return false
    if (to.src === 'trash') return dropSlotItem(from)
    if (to.src === 'equip') {
      const def = getItemDef(srcItem)
      if (!def || def.type !== to.key) { audio.playClang(); return false }
      return equipFromSlot(from)
    }

    ensureBagLength()
    const dstItem = getSlotItem(to)

    // Validate Belt eligibility
    if (to.src === 'belt' && !isBeltEligible(srcItem)) {
      audio.playClang(); showToast('腰带仅限补给与奇物', 1.6)
      return false
    }

    // 1. Try merging identical stackable items first!
    if (dstItem && canStackWith(srcItem, dstItem)) {
      const maxS = getItemMaxStack(dstItem)
      const room = maxS - (dstItem.qty || 1)
      if (room > 0) {
        const move = Math.min(room, srcItem.qty || 1)
        dstItem.qty = (dstItem.qty || 1) + move
        const rem = (srcItem.qty || 1) - move
        if (rem <= 0) setSlotItem(from, null)
        else srcItem.qty = rem
        selectedInvSource = to.src; selectedBagIdx = to.idx
        audio.playLoot(); syncHeavyState(); renderBottomBar(); if (invOpen) renderInventoryModal()
        return true
      }
    }

    // 2. If moving from Belt onto a non-belt-eligible Bag/Secure item, place Belt item into first empty Bag slot cleanly!
    if (from.src === 'belt' && dstItem && !isBeltEligible(dstItem)) {
      const emptyB = findEmptyBagSlot()
      if (emptyB < 0) { audio.playClang(); showToast('行囊已满', 1.6); return false }
      bag[emptyB] = srcItem
      belt[from.idx] = null
      selectedInvSource = 'bag'; selectedBagIdx = emptyB
      audio.playLoot(); syncHeavyState(); renderBottomBar(); if (invOpen) renderInventoryModal()
      return true
    }

    // 3. Direct move / swap!
    setSlotItem(to, srcItem)
    setSlotItem(from, dstItem || null)
    if (to.src === 'secure') { markGuideStep('secureItem'); markTutorialStep('secured') }
    selectedInvSource = to.src; selectedBagIdx = to.idx
    audio.playLoot(); syncHeavyState(); renderBottomBar(); if (invOpen) renderInventoryModal()
    return true
  }

  function quickTransferSlot(loc) {
    const it = getSlotItem(loc)
    if (!it || loc.src === 'equip') return false
    const def = getItemDef(it)
    if (loc.src === 'bag') {
      if (['weapon', 'armor', 'backpack'].includes(def.type)) return equipFromSlot(loc)
      if (isBeltEligible(it)) {
        // Merge into existing belt stack -> empty belt slot -> swap slot 4
        const stackIdx = belt.findIndex((b) => b && canStackWith(it, b) && (b.qty || 1) < getItemMaxStack(b))
        if (stackIdx >= 0) return transferSlot(loc, { src: 'belt', idx: stackIdx })
        const emptyB = belt.findIndex((b) => !b)
        return transferSlot(loc, { src: 'belt', idx: emptyB >= 0 ? emptyB : 3 })
      }
      const emptyS = secureSlots.findIndex((s) => !s)
      return transferSlot(loc, { src: 'secure', idx: emptyS >= 0 ? emptyS : 0 })
    }
    // From Belt or Secure -> merge into Bag stack or move to first empty Bag slot!
    const stackIdx = bag.findIndex((b) => b && canStackWith(it, b) && (b.qty || 1) < getItemMaxStack(b))
    if (stackIdx >= 0) return transferSlot(loc, { src: 'bag', idx: stackIdx })
    const emptyB = findEmptyBagSlot()
    if (emptyB < 0) { audio.playClang(); showToast('行囊已满', 1.6); return false }
    return transferSlot(loc, { src: 'bag', idx: emptyB })
  }

  function smartRightClickSlot(loc) {
    const it = getSlotItem(loc)
    if (!it) return false
    if (loc.src === 'belt' || loc.src === 'secure') {
      return quickTransferSlot(loc)
    }
    if (loc.src === 'bag') {
      const def = getItemDef(it)
      if (['weapon', 'armor', 'backpack'].includes(def.type)) return equipFromSlot(loc)
      if (def.type === 'treasure' || def.type === 'material') {
        const emptyS = secureSlots.findIndex((s) => !s)
        return transferSlot(loc, { src: 'secure', idx: emptyS >= 0 ? emptyS : 0 })
      }
      return useItemFromSlot('bag', loc.idx)
    }
    return false
  }

  function sortAndMergeBag() {
    ensureBagLength()
    const merged = []
    for (const raw of bag) {
      if (!raw) continue
      let rem = raw.qty || 1
      const maxS = getItemMaxStack(raw)
      if (maxS > 1) {
        for (const m of merged) {
          if (canStackWith(m, raw) && (m.qty || 1) < maxS) {
            const add = Math.min(maxS - (m.qty || 1), rem)
            m.qty = (m.qty || 1) + add
            rem -= add
            if (rem <= 0) break
          }
        }
      }
      if (rem > 0) merged.push({ ...raw, qty: rem })
    }
    const order = { weapon: 0, armor: 1, backpack: 2, med: 3, food: 4, drink: 5, tactical: 6, gadget: 6, treasure: 7, material: 8 }
    merged.sort((a, b) => {
      const da = getItemDef(a), db = getItemDef(b)
      const oa = order[da?.type] ?? 6, ob = order[db?.type] ?? 6
      if (oa !== ob) return oa - ob
      return ((db?.value || 0) * (b.qty || 1)) - ((da?.value || 0) * (a.qty || 1))
    })
    const cap = getBagCapacity()
    bag = new Array(cap).fill(null)
    for (let i = 0; i < Math.min(cap, merged.length); i++) bag[i] = merged[i]
    selectedInvSource = 'bag'; selectedBagIdx = bag[0] ? 0 : -1
    audio.playLoot(); syncHeavyState(); renderBottomBar(); renderInventoryModal()
  }

  let selectedEquipKey = 'weapon'

  function clearInvDragState() {
    invDrag = null
    document.body.classList.remove('inv-dragging')
    cursorGhost.style.display = 'none'
    invModal.querySelectorAll('.dragging-src, .drop-valid, .drop-hover').forEach((el) => {
      el.classList.remove('dragging-src', 'drop-valid', 'drop-hover')
    })
  }

  const TOME_PADLOCK_SVG = `<svg viewBox="0 0 28 32" width="22" height="25" fill="none" aria-hidden="true"><path d="M8.5 14V10.5C8.5 6.8 11 4.5 14 4.5C17 4.5 19.5 6.8 19.5 10.5V14" stroke="#090705" stroke-width="5.6" stroke-linecap="round"/><path d="M8.5 14V10.5C8.5 6.8 11 4.5 14 4.5C17 4.5 19.5 6.8 19.5 10.5V14" stroke="#e4d6be" stroke-width="2.4" stroke-linecap="round"/><rect x="4" y="13" width="20" height="15" rx="3" fill="#d8cab2" stroke="#090705" stroke-width="2.6"/><circle cx="14" cy="19.5" r="2.2" fill="#17120e"/><path d="M14 21L13 24.5H15L14 21Z" fill="#17120e"/></svg>`
  const TOME_PLAY_SVG = `<svg viewBox="0 0 40 40" width="26" height="26" fill="none" aria-hidden="true"><path d="M14 10.5L30.5 20L14 29.5V10.5Z" fill="#f5e6c8" stroke="#090705" stroke-width="2.8" stroke-linejoin="round"/></svg>`

  function openInventory(tab = 'bag') {
    clearInvDragState(); setHeldCursor(null); closeLiveLoot(); closeEncounterDock(); closeVaultModal(); closeShopModal()
    closePlotDrawer(); closeStashModal(); closeDepartModal(); closeBmVendorModal(); closeRaidResultModal()
    mapUI.toggleFullMap(false)
    invTab = ['gear', 'bag', 'skills'].includes(tab) ? tab : 'bag'
    invOpen = true
    if (audio.playScrollOpen) audio.playScrollOpen()
    if (selectedBagIdx < 0) {
      const firstBag = bag.findIndex(Boolean)
      const firstBelt = belt.findIndex(Boolean)
      if (firstBag >= 0) { selectedInvSource = 'bag'; selectedBagIdx = firstBag }
      else if (firstBelt >= 0) { selectedInvSource = 'belt'; selectedBagIdx = firstBelt }
    }
    ensureHeroSkills()
    if (!SKILLS[selectedTomeSkillId]) selectedTomeSkillId = save.equippedSkills[0] || 'basic_snow_slash'
    invModal.classList.add('open')
    document.body.classList.add('inv-open')
    renderInventoryModal()
    syncHudForSceneMode()
  }
  function closeInventory() {
    if (!invOpen) return
    clearInvDragState(); hoveredInvSlot = null; invOpen = false; invModal.classList.remove('open'); document.body.classList.remove('inv-open'); hideTooltip()
    syncHudForSceneMode()
  }

  function renderInvSlotHtml(it, src, idx, opts = {}) {
    const isSel = selectedInvSource === src && selectedBagIdx === idx
    const extraCls = `${opts.extraCls || ''}${isSel ? ' selected' : ''}`
    if (!it) {
      const keyTag = opts.keyLabel ? `<span class="slot-key">${opts.keyLabel}</span>` : ''
      const lockImg = opts.emptyIcon ? `<img class="px-icon" src="${getPixelIcon(opts.emptyIcon)}" style="opacity:0.42;width:24px;height:24px" alt="" />` : ''
      const emptyLbl = opts.emptyLabel ? `<span class="slot-lbl" style="color:var(--ivory-muted)">${opts.emptyLabel}</span>` : ''
      const iconCls = opts.emptyIcon ? ' has-empty-icon' : ''
      return `<div class="ds-slot empty ${extraCls}${iconCls}" data-slot-src="${src}" data-slot-idx="${idx}">${keyTag}${lockImg}${emptyLbl}</div>`
    }
    const d = getItemDef(it)
    const qtyHtml = (it.qty || 1) > 1 ? `<span class="slot-qty">${it.qty}</span>` : ''
    const badgeHtml = it.forgeLevel > 0 ? `<span class="slot-forge">+${it.forgeLevel}</span>` : d.isHeavy ? '<span class="slot-heavy">重</span>' : ''
    const keyTag = opts.keyLabel ? `<span class="slot-key">${opts.keyLabel}</span>` : ''
    return `<div class="ds-slot rare-${d.rarity} ${extraCls}" data-slot-src="${src}" data-slot-idx="${idx}">${keyTag}${badgeHtml}<img class="px-icon" src="${getPixelIcon(d.id)}" alt="${d.name}" />${qtyHtml}</div>`
  }

  function renderTomeSkillsView() {
    ensureHeroSkills()
    if (!SKILLS[selectedTomeSkillId]) selectedTomeSkillId = save.equippedSkills[0] || 'basic_snow_slash'
    const wheelEl = document.getElementById('tome-skill-wheel')
    const learnedCntEl = document.getElementById('tome-skill-learned-cnt')
    const previewEl = document.getElementById('tome-skill-preview')
    const detailEl = document.getElementById('tome-skill-detail')
    if (learnedCntEl) learnedCntEl.textContent = `已习得 ${save.learnedSkills.length}/${SKILL_ORDER.length}`

    // 9-slot radial skill wheel — exact 1:1 symmetry matching reference (6 o'clock throne + open 12 o'clock golden star tip!)
    const WHEEL_ANGLES_DEG = [90, 50, 10, -30, -70, -110, -150, 170, 130]
    const WHEEL_RADIUS = 156
    if (wheelEl) {
      const nodesHtml = SKILL_ORDER.map((sid, idx) => {
        const s = SKILLS[sid]
        if (!s) return ''
        const learned = save.learnedSkills.includes(sid)
        const inQ = save.equippedSkills[0] === sid
        const inR = save.equippedSkills[1] === sid
        const equipped = inQ || inR
        const isSel = selectedTomeSkillId === sid
        const deg = WHEEL_ANGLES_DEG[idx] !== undefined ? WHEEL_ANGLES_DEG[idx] : (90 + idx * (360 / SKILL_ORDER.length))
        const rad = (deg * Math.PI) / 180
        const dx = Math.round(Math.cos(rad) * WHEEL_RADIUS)
        const dy = Math.round(Math.sin(rad) * WHEEL_RADIUS)
        const imgSrc = TOME_UI_ASSETS?.skillMedallions?.[sid] || ''
        const cls = [
          'tome-skill-node',
          isSel ? 'selected' : '',
          equipped ? 'equipped' : '',
          !learned ? 'locked' : '',
        ].filter(Boolean).join(' ')
        const isMobSk = Boolean(mobileCtrl && mobileCtrl.isEnabled())
        const badgeTxt = inQ ? (isMobSk ? '启用 · 1' : '启用中 · Q') : inR ? (isMobSk ? '启用 · 2' : '启用中 · R') : ''
        return `
          <button type="button" class="${cls}" data-tome-skill="${sid}" style="left:calc(50% + ${dx}px);top:calc(50% + ${dy}px)" title="${s.name}（${s.ownerLabel}）">
            <img src="${imgSrc}" alt="${s.name}" />
            <span class="tome-skill-nm-tag">${s.name.slice(0, 4)}</span>
            ${!learned ? `<span class="tome-skill-lock">${TOME_PADLOCK_SVG}</span>` : ''}
            ${badgeTxt ? `<span class="tome-skill-badge">${badgeTxt}</span>` : ''}
          </button>
        `
      }).join('')
      wheelEl.innerHTML = `
        <div class="tome-wheel-bg"></div>
        <div class="tome-hero-core" title="白衣游侠 · 归舟"></div>
        ${nodesHtml}
      `
    }

    const s = SKILLS[selectedTomeSkillId] || SKILLS.basic_snow_slash
    const learned = save.learnedSkills.includes(s.id)
    const inQ = save.equippedSkills[0] === s.id
    const inR = save.equippedSkills[1] === s.id
    const ownerMerc = s.ownerMercId ? MERCENARIES.find((m) => m.id === s.ownerMercId) : null
    const ownerRecState = ownerMerc ? getMercRecruitmentState(ownerMerc.id, save) : null
    const ownerHired = !ownerMerc || save.hiredMercs.includes(ownerMerc.id)
    const medImg = TOME_UI_ASSETS?.skillMedallions?.[s.id] || ''
    const canDemoCast = learned && (sceneMode === 'camp' || sceneMode === 'raid')

    if (previewEl) {
      previewEl.innerHTML = `
        <div style="position:relative;width:96px;height:96px;border-radius:50%;border:3px solid #090705;box-shadow:0 0 0 2px ${learned ? s.badgeColor : '#5e5042'}, 0 0 22px ${learned ? `${s.accentHex}55` : 'rgba(0,0,0,0.6)'}, 0 8px 18px rgba(0,0,0,0.88);flex-shrink:0;overflow:hidden">
          <img src="${medImg}" alt="${s.name}" style="width:100%;height:100%;object-fit:cover;display:block;${learned ? '' : 'filter:grayscale(0.85) brightness(0.45)'}" />
          ${!learned ? `<span class="tome-skill-lock">${TOME_PADLOCK_SVG}</span>` : ''}
        </div>
        <div style="display:flex;flex-direction:column;align-items:center;gap:8px;min-width:0">
          <div style="font-size:11.5px;font-weight:800;color:#d6c4a4;letter-spacing:0.6px;text-align:center">${s.ownerLabel}</div>
          <button type="button" class="tome-play-pill" data-tome-demo-skill="${s.id}" ${canDemoCast ? '' : 'disabled style="opacity:0.55;cursor:not-allowed"'}>
            <span style="display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:50%;background:radial-gradient(circle,#5a4636,#1d1612);border:2px solid #0a0705">${TOME_PLAY_SVG}</span>
            <span>${learned ? (sceneMode === 'camp' ? '试招演武' : '出招施展') : '尚未习得'}</span>
          </button>
          <div style="font-size:10.5px;color:#a8967c;font-weight:700">${s.shortTag}</div>
        </div>
      `
    }

    if (detailEl) {
      const rankLv = learned ? Math.min(5, 1 + Math.max(0, save.camp?.hall || 0)) : 1
      const romans = ['I', 'II', 'III', 'IV', 'V']
      const rankNames = ['初', '熟', '精', '化', '宗']
      const trackHtml = romans.map((rm, i) => {
        const isCur = i + 1 === rankLv
        const isLit = learned && i + 1 <= rankLv
        return `
          <div style="display:flex;flex-direction:column;align-items:center;gap:2px;position:relative;z-index:2">
            <div class="tome-rank-node${isLit ? ' on' : ''}">${rm}</div>
            <span style="font-size:10px;font-weight:900;color:${isCur ? '#ff9c82' : 'transparent'};line-height:1">${rankNames[i]}</span>
          </div>
        `
      }).join('')

      let actHtml = ''
      if (learned) {
        const isMobSkBtn = Boolean(mobileCtrl && mobileCtrl.isEnabled())
        actHtml = `
          <div style="display:flex;gap:8px;margin-top:auto">
            <button type="button" class="ds-btn ${inQ ? 'parch' : ''}" data-tome-equip-slot="0" data-tome-equip-skill="${s.id}" style="flex:1;padding:8px 10px">${inQ ? (isMobSkBtn ? '✓ 绝学 1' : '✓ 已装配 [Q]') : (isMobSkBtn ? '装配 绝学 1' : '装配至 [Q] 键')}</button>
            <button type="button" class="ds-btn ${inR ? 'moss' : ''}" data-tome-equip-slot="1" data-tome-equip-skill="${s.id}" style="flex:1;padding:8px 10px">${inR ? (isMobSkBtn ? '✓ 绝学 2' : '✓ 已装配 [R]') : (isMobSkBtn ? '装配 绝学 2' : '装配至 [R] 键')}</button>
          </div>
        `
      } else if (ownerMerc && ownerHired) {
        const cost = s.learnCost || 140
        actHtml = `
          <div style="display:flex;flex-direction:column;gap:7px;margin-top:auto">
            <button type="button" class="ds-btn parch" data-tome-learn-merc="${ownerMerc.id}" style="width:100%;padding:8px 12px">向【${ownerMerc.name}】请教习得（${cost} 纹银）</button>
            <div style="font-size:11px;color:#b8a88e;text-align:center">或携${ownerMerc.name}出征平安撤离 1 次免费顿悟</div>
          </div>
        `
      } else if (ownerMerc && ownerRecState && !ownerRecState.unlocked) {
        actHtml = `
          <div style="display:flex;flex-direction:column;gap:6px;margin-top:auto">
            <div style="font-size:11.5px;color:${ownerRecState.factionColor};text-align:center;font-weight:900">势力未启 · ${ownerRecState.chapter.title}（${ownerRecState.factionName}）</div>
            <div style="font-size:11px;color:#cbb896;text-align:center">${ownerRecState.lockReason}，即可招募【${ownerMerc.title} · ${ownerMerc.name}】请教习得</div>
          </div>
        `
      } else if (ownerMerc) {
        actHtml = `
          <div style="display:flex;flex-direction:column;gap:7px;margin-top:auto">
            <div style="font-size:11.5px;color:#e6b876;text-align:center;font-weight:800">需先于聚义忠义堂招募【${ownerMerc.title} · ${ownerMerc.name}】</div>
            ${sceneMode === 'camp' ? `<button type="button" class="ds-btn" data-tome-goto-hall="1" style="width:100%;padding:7px 12px">前往忠义堂招募 ▸</button>` : ''}
          </div>
        `
      }

      detailEl.innerHTML = `
        <div class="tome-rank-track">${trackHtml}</div>
        <div class="tome-slate-title">【✦ ${s.name} ✦】</div>
        <div class="tome-slate-meta">
          <span class="tome-slate-pill">调息 ${s.cooldown}s</span>
          <span class="tome-slate-pill">体力 ${s.staminaCost}</span>
          <span class="tome-slate-pill">破韧 ${s.poiseDmg}</span>
          <span class="tome-slate-pill" style="color:${s.badgeColor}">${s.shortTag}</span>
        </div>
        <div class="tome-slate-desc">${highlightText(s.desc, 'dark')}</div>
        ${actHtml}
      `
    }
  }

  function renderInventoryModal() {
    ensureBagLength()
    ensureHeroSkills()
    const cap = getBagCapacity(), pDef = getItemDef(equip.backpack)
    const wDef = getItemDef(equip.weapon), aDef = getItemDef(equip.armor)
    const atkMult = ((hero?.dmgMult || 1) * BALANCE.hero.baseDamageMult).toFixed(2)
    const defPct = Math.round((hero?.dmgReduce || 0) * 100)
    const coldPct = Math.round((hero?.coldResist || 0) * 100)

    document.querySelectorAll('#inv-top-tabs [data-inv-tab]').forEach((b) => {
      b.classList.toggle('active', b.dataset.invTab === invTab)
    })
    document.querySelectorAll('#inv-cat-tabs [data-inv-cat]').forEach((b) => {
      b.classList.toggle('active', b.dataset.invCat === invCat)
    })
    const isSkillsTab = invTab === 'skills'
    const isGearTab = invTab === 'gear'
    const paneBag = document.getElementById('inv-pane-bag')
    const paneGear = document.getElementById('inv-pane-gear')
    const paneSkills = document.getElementById('inv-pane-skills')
    if (paneBag) paneBag.style.display = invTab === 'bag' ? 'flex' : 'none'
    if (paneGear) paneGear.classList.toggle('open', isGearTab)
    if (paneSkills) paneSkills.classList.toggle('open', isSkillsTab)

    // Toggle Right Folio Preview & Obsidian Slate across Skills / Gear / Bag tabs (zero duplication!)
    const qEquipEl = document.getElementById('inv-quick-equip')
    const skPrevEl = document.getElementById('tome-skill-preview')
    const insEl = document.getElementById('inv-inspect')
    const skDetEl = document.getElementById('tome-skill-detail')
    const trashEl = document.getElementById('inv-drop-trash')
    const bagFootEl = document.getElementById('inv-bag-foot')
    if (qEquipEl) qEquipEl.style.display = invTab === 'bag' ? 'flex' : 'none'
    if (skPrevEl) skPrevEl.style.display = (isSkillsTab || isGearTab) ? 'flex' : 'none'
    if (insEl) insEl.style.display = isSkillsTab ? 'none' : 'flex'
    if (skDetEl) skDetEl.style.display = isSkillsTab ? 'flex' : 'none'
    if (trashEl) trashEl.style.display = (isSkillsTab || sceneMode !== 'raid') ? 'none' : 'block'
    if (bagFootEl) bagFootEl.style.display = isSkillsTab ? 'none' : 'flex'

    if (isGearTab && skPrevEl) {
      const renderGearOrb = (slotIdx, keyChar) => {
        const sid = save.equippedSkills[slotIdx]
        const def = sid ? SKILLS[sid] : null
        const img = def ? TOME_UI_ASSETS?.skillMedallions?.[def.id] : null
        return `
          <button type="button" data-tome-jump-skill="${def ? def.id : 'basic_snow_slash'}" style="display:flex;flex-direction:column;align-items:center;gap:5px;background:none;border:none;cursor:pointer;padding:2px" title="${def ? `${def.name} · 点击进入武学星盘` : '前往武学星盘装配绝学'}">
            <div style="position:relative;width:68px;height:68px;border-radius:50%;border:2.5px solid #090705;background:radial-gradient(circle,#38221d,#140f0c);box-shadow:0 0 0 2px ${def ? def.badgeColor : '#5e4f3f'}, 0 6px 14px rgba(0,0,0,0.85);display:flex;align-items:center;justify-content:center;overflow:hidden">
              ${img ? `<img src="${img}" alt="${def.name}" style="width:100%;height:100%;object-fit:cover" />` : `<span style="font-size:13px;font-weight:900;color:#8e7c64">空槽</span>`}
            </div>
            <span style="font-size:10.5px;font-weight:900;color:${def ? '#f5e4c2' : '#9c8c76'}">[${keyChar}] ${def ? def.name.slice(0, 4) : '待传艺'}</span>
          </button>
        `
      }
      const hpNow = hero ? `${Math.ceil(hero.hp)}/${hero.maxHp}` : '100/100'
      skPrevEl.innerHTML = `
        <div style="display:flex;flex-direction:column;align-items:center;gap:8px;width:100%">
          <div style="display:flex;align-items:center;justify-content:center;gap:18px">
            ${renderGearOrb(0, formatKeyShort(keybinds.skill1))}
            ${renderGearOrb(1, formatKeyShort(keybinds.skill2))}
          </div>
          <div style="display:flex;gap:8px;align-items:center;font-size:11px;font-weight:800;color:#d6c4a4">
            <span class="tome-slate-pill" style="color:#ff9e90">气血 ${hpNow}</span>
            <span class="tome-slate-pill">武力 ${atkMult}x</span>
            <span class="tome-slate-pill" style="color:#94d8f8">御寒 ${coldPct}%</span>
          </div>
        </div>
      `
    }

    // Right Outer Hanging Hero Roster Cards (Protagonist 归舟 + top 5 Liangshan Roster slots, keeping crisp 6-card frame!)
    const rosterEl = document.getElementById('inv-roster-col')
    if (rosterEl) {
      const heroBadges = [`
        <div class="tome-hero-badge is-main" data-tome-hero="main" title="白衣游侠 · 归舟（主角）">
          <div class="tome-hero-badge-clip"><img src="${getCharacterPixelPortrait('linchong')}" alt="归舟" /></div>
          <span class="tome-deploy-tag">出战</span>
        </div>
      `]
      const prioritizedMercs = [...MERCENARIES].sort((a, b) => {
        const ra = getMercRecruitmentState(a.id, save).unlocked ? 1 : 0
        const rb = getMercRecruitmentState(b.id, save).unlocked ? 1 : 0
        const sa = (save.deployedMercs.includes(a.id) ? 8 : 0) + (save.hiredMercs.includes(a.id) ? 4 : 0) + ra * 2 + (a.skillId ? 1 : 0)
        const sb = (save.deployedMercs.includes(b.id) ? 8 : 0) + (save.hiredMercs.includes(b.id) ? 4 : 0) + rb * 2 + (b.skillId ? 1 : 0)
        return sb - sa
      }).slice(0, 5)
      for (const m of prioritizedMercs) {
        const rec = getMercRecruitmentState(m.id, save)
        const hired = save.hiredMercs.includes(m.id)
        const dep = save.deployedMercs.includes(m.id)
        const cls = ['tome-hero-badge', dep ? 'is-deployed' : '', !hired ? 'is-locked' : ''].filter(Boolean).join(' ')
        const tip = hired
          ? `${m.title} · ${m.name}（${dep ? '已随行出战' : '寨中待命'} · ${sceneMode === 'camp' ? '点击切换随行' : '出征前在梁山寨调整'}）`
          : rec.unlocked
            ? `${m.title} · ${m.name}（${rec.factionName} · 已开放招揽，赴忠义堂招募）`
            : `${m.title} · ${m.name}（${rec.factionName} · ${rec.lockReason}）`
        heroBadges.push(`
          <div class="${cls}" data-tome-merc="${m.id}" title="${tip}">
            <div class="tome-hero-badge-clip">
              <img src="${getCharacterPixelPortrait(m.id)}" alt="${m.name}" />
              ${!hired ? `<span class="tome-hero-padlock">${TOME_PADLOCK_SVG}</span>` : ''}
            </div>
            ${hired ? `<span class="tome-deploy-tag${dep ? '' : ' standby'}">${dep ? '出战' : '待命'}</span>` : ''}
          </div>
        `)
      }
      rosterEl.innerHTML = heroBadges.join('')
    }

    if (isSkillsTab) renderTomeSkillsView()

    // Gear Tab details
    document.getElementById('inv-cold-stat').textContent = `御寒 ${coldPct}% · 减伤 ${defPct}%`
    const atkLbl = document.getElementById('inv-atk-lbl')
    if (atkLbl) atkLbl.textContent = `武力 ${atkMult}x · 减伤 ${defPct}%`
    drawHeroPaperDoll(document.getElementById('paperdoll-canvas'), { weapon: wDef, armor: aDef, backpack: pDef })
    document.getElementById('inv-bag-title').textContent = `${pDef ? pDef.name : '粗布大包袱'} ${getBagCount()}/${cap}`
    document.getElementById('inv-bag-val').textContent = sceneMode === 'camp'
      ? `寨库纹银 ${save.totalSilver} 银`
      : `携宝 ${getTotalCarriedValue()} 银`

    const beltRowHtml = belt.map((it, idx) => renderInvSlotHtml(it, 'belt', idx, { keyLabel: `${idx + 1}` })).join('')
    document.getElementById('inv-belt-row').innerHTML = beltRowHtml
    const invSkillEl = document.getElementById('inv-skill-row')
    if (invSkillEl) {
      invSkillEl.innerHTML = save.learnedSkills.map((sid) => {
        const s = SKILLS[sid]
        if (!s) return ''
        const inQ = save.equippedSkills[0] === sid
        const inR = save.equippedSkills[1] === sid
        return `
          <div class="skill-equip-chip" style="border-color:${inQ || inR ? s.badgeColor : 'rgba(180,152,102,0.35)'}" title="${s.desc}">
            <b style="color:${s.badgeColor}">${s.name}</b>
            <button class="ds-btn ${inQ ? 'parch' : ''}" data-equip-skill="${sid}" data-equip-slot="0" style="padding:2px 6px;font-size:10.5px">${inQ ? 'Q✓' : '配Q'}</button>
            <button class="ds-btn ${inR ? 'moss' : ''}" data-equip-skill="${sid}" data-equip-slot="1" style="padding:2px 6px;font-size:10.5px">${inR ? 'R✓' : '配R'}</button>
          </div>
        `
      }).join('')
    }
    const inlineBeltEl = document.getElementById('inv-inline-belt')
    if (inlineBeltEl) inlineBeltEl.innerHTML = beltRowHtml

    const inlineSecEl = document.getElementById('inv-inline-secure')
    if (inlineSecEl) {
      inlineSecEl.innerHTML = secureSlots.map((it, idx) => renderInvSlotHtml(it, 'secure', idx, {
        extraCls: 'secure-slot',
        emptyIcon: 'uiLock',
      })).join('')
    }

    const eqItems = [['weapon', '兵刃', equip.weapon], ['armor', '冬衣', equip.armor], ['backpack', '背囊', equip.backpack]]
    document.getElementById('inv-equip-row').innerHTML = eqItems.map(([key, lbl, it]) => {
      const d = getItemDef(it)
      const shortNm = d ? d.name.replace(/^\[破损\]\s*/, '').replace(/\s*\+\d+$/, '') : '空'
      return `
        <div class="ds-slot ${d ? `rare-${d.rarity}` : 'empty'}" data-slot-src="equip" data-slot-key="${key}" style="width:186px;height:54px;justify-content:flex-start;padding-left:8px;gap:8px" title="${d ? `${d.name} · ${d.desc}` : ''}">
          ${it?.forgeLevel > 0 ? `<span class="slot-forge">+${it.forgeLevel}</span>` : ''}
          ${d ? `<img class="px-icon" src="${getPixelIcon(d.id)}" style="width:30px;height:30px;flex-shrink:0" alt="" />` : ''}
          <div style="display:flex;flex-direction:column;min-width:0;line-height:1.25">
            <span style="font-size:10px;font-weight:700;color:var(--ivory-muted)">${lbl}</span>
            <span style="font-size:12px;font-weight:800;color:var(--ivory);white-space:nowrap">${shortNm}</span>
          </div>
        </div>
      `
    }).join('')

    const quickEquipEl = document.getElementById('inv-quick-equip')
    if (quickEquipEl) {
      quickEquipEl.innerHTML = eqItems.map(([key, lbl, it]) => {
        const d = getItemDef(it)
        const isSel = selectedInvSource === 'equip' && selectedEquipKey === key
        const shortNm = d ? d.name.replace(/^\[破损\]\s*/, '').replace(/\s*\+\d+$/, '').slice(0, 5) : '空'
        return `
          <div class="ds-slot ${d ? `rare-${d.rarity}` : 'empty'}${isSel ? ' selected' : ''}" data-slot-src="equip" data-slot-key="${key}" style="width:112px;height:66px;flex-direction:column;gap:2px;padding:4px" title="${d ? `${d.name} · 拖入替换` : lbl}">
            ${it?.forgeLevel > 0 ? `<span class="slot-forge">+${it.forgeLevel}</span>` : ''}
            ${d ? `<img class="px-icon" src="${getPixelIcon(d.id)}" style="width:28px;height:28px;flex-shrink:0" alt="" />` : ''}
            <span style="font-size:10px;font-weight:800;color:var(--ivory);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%">${shortNm}</span>
          </div>
        `
      }).join('')
    }

    // Unified Bag Grid (Every real slot keeps its true data-slot-idx so drag-onto-empty works 100%!)
    const cells = []
    let shownCount = 0
    for (let i = 0; i < cap; i++) {
      const it = bag[i]
      if (it) {
        const d = getItemDef(it)
        if (!matchesInvCategory(d, invCat)) continue
        shownCount++
        cells.push(renderInvSlotHtml(it, 'bag', i))
      } else if (invCat === 'all') {
        shownCount++
        cells.push(renderInvSlotHtml(null, 'bag', i))
      }
    }
    const minVisual = Math.max(21, cap)
    while (shownCount < minVisual) {
      const padIdx = invCat === 'all' && shownCount < cap ? shownCount : -1
      cells.push(padIdx >= 0 ? renderInvSlotHtml(null, 'bag', padIdx) : '<div class="ds-slot empty" style="opacity:0.32;pointer-events:none"></div>')
      shownCount++
    }
    document.getElementById('inv-bag-grid').innerHTML = cells.join('')

    // Obsidian Slate Inline Detail & Smart Context Action Buttons (supports bag, belt, secure, AND equip!)
    const ins = document.getElementById('inv-inspect')
    const curLoc = selectedInvSource === 'equip'
      ? { src: 'equip', key: selectedEquipKey, idx: -1 }
      : { src: selectedInvSource, idx: selectedBagIdx }
    const curIt = getSlotItem(curLoc)
    if (curIt) {
      const d = getItemDef(curIt), r = RARITY[d.rarity]
      const statPills = [
        `<span class="tome-slate-pill" style="color:${r.color}">${r.label}</span>`,
        `<span class="tome-slate-pill">估值 ${d.value * (curIt.qty || 1)} 银</span>`,
        buildItemHighlightPillsHtml(d),
      ].filter(Boolean).join('')

      const isMobBtns = Boolean(mobileCtrl && mobileCtrl.isEnabled())
      const beltBtnLbl = isMobBtns ? '快捷补给' : '腰带 [1-4]'
      const btns = []
      if (curLoc.src === 'bag') {
        const actLabel = ['weapon', 'armor', 'backpack'].includes(d.type) ? '披挂装备' : ['treasure', 'material'].includes(d.type) ? null : '立即使用'
        if (actLabel) btns.push(`<button class="ds-btn parch" data-ins-act="use">${actLabel}</button>`)
        if (isBeltEligible(curIt)) btns.push(`<button class="ds-btn" data-ins-act="toBelt">${beltBtnLbl}</button>`)
        btns.push('<button class="ds-btn moss" data-ins-act="secure">暗袋</button>')
        btns.push('<button class="ds-btn crimson" data-ins-act="drop">丢弃</button>')
      } else if (curLoc.src === 'belt') {
        btns.push('<button class="ds-btn parch" data-ins-act="use">立即使用</button>')
        btns.push('<button class="ds-btn" data-ins-act="toBag">回行囊</button>')
        btns.push('<button class="ds-btn moss" data-ins-act="secure">暗袋</button>')
        btns.push('<button class="ds-btn crimson" data-ins-act="drop">丢弃</button>')
      } else if (curLoc.src === 'secure') {
        btns.push('<button class="ds-btn parch" data-ins-act="toBag">回行囊</button>')
        if (isBeltEligible(curIt)) btns.push(`<button class="ds-btn" data-ins-act="toBelt">${beltBtnLbl}</button>`)
        btns.push('<button class="ds-btn crimson" data-ins-act="drop">丢弃</button>')
      }

      const titleCol = d.type === 'tactical' ? '#8bf2d4' : r.color
      ins.innerHTML = `
        <div class="tome-slate-title" style="color:${titleCol};font-size:17px">【✦ ${d.name}${(curIt.qty || 1) > 1 ? ` ×${curIt.qty}` : ''} ✦】</div>
        <div class="tome-slate-meta">${statPills}</div>
        <div class="tome-slate-desc">${highlightText(d.desc, 'dark')}</div>
        ${btns.length ? `<div style="display:flex;gap:7px;margin-top:auto;flex-wrap:wrap;justify-content:center">${btns.join('')}</div>` : ''}
      `
    } else {
      ins.innerHTML = `
        <div class="tome-slate-title" style="font-size:16px;opacity:0.8">【✦ 梁山行囊 ✦】</div>
        <div class="tome-slate-desc" style="text-align:center">${highlightText(mobileCtrl?.isEnabled() ? '点选物品查验 · 一键使用、装入补给或锁入贴身暗袋' : '择物查验 · 拖拽互换 · 工具与伤药可按 [1-4] 绑入腰带快捷施放', 'dark')}</div>
      `
    }
  }

  document.getElementById('inv-top-tabs')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-inv-tab]')
    if (!btn) return
    invTab = btn.dataset.invTab
    if (audio.playUiClick) audio.playUiClick()
    renderInventoryModal()
  })
  document.getElementById('inv-cat-tabs')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-inv-cat]')
    if (!btn) return
    invCat = btn.dataset.invCat
    renderInventoryModal()
  })
  document.getElementById('tome-skill-wheel')?.addEventListener('click', (e) => {
    const node = e.target.closest('[data-tome-skill]')
    if (!node) return
    selectedTomeSkillId = node.dataset.tomeSkill
    if (audio.playUiClick) audio.playUiClick()
    renderTomeSkillsView()
  })
  document.getElementById('tome-skill-preview')?.addEventListener('click', (e) => {
    const jumpBtn = e.target.closest('[data-tome-jump-skill]')
    if (jumpBtn) {
      selectedTomeSkillId = jumpBtn.dataset.tomeJumpSkill
      invTab = 'skills'
      if (audio.playUiClick) audio.playUiClick()
      renderInventoryModal()
      return
    }
    const demoBtn = e.target.closest('[data-tome-demo-skill]')
    if (!demoBtn || demoBtn.disabled) return
    const sid = demoBtn.dataset.tomeDemoSkill
    if (!save.learnedSkills.includes(sid)) return
    closeInventory()
    castHeroSkillById(sid, sceneMode === 'camp')
  })
  document.getElementById('tome-skill-detail')?.addEventListener('click', (e) => {
    const eqBtn = e.target.closest('[data-tome-equip-skill]')
    if (eqBtn) {
      equipHeroSkill(Number(eqBtn.dataset.tomeEquipSlot), eqBtn.dataset.tomeEquipSkill)
      return
    }
    const lnBtn = e.target.closest('[data-tome-learn-merc]')
    if (lnBtn) {
      learnHeroSkill(lnBtn.dataset.tomeLearnMerc, false)
      return
    }
    if (e.target.closest('[data-tome-goto-hall]')) {
      closeInventory()
      openPlotDrawer('hall')
    }
  })
  document.getElementById('inv-roster-col')?.addEventListener('click', (e) => {
    const card = e.target.closest('[data-tome-merc]')
    if (!card) return
    const mId = card.dataset.tomeMerc
    if (save.hiredMercs.includes(mId)) {
      if (sceneMode === 'camp') toggleDeployMercenary(mId)
      else showToast('返回梁山聚义寨后可调整随行好汉', 2.0)
    } else if (sceneMode === 'camp') {
      closeInventory()
      openPlotDrawer('hall')
    } else {
      const m = MERCENARIES.find((x) => x.id === mId)
      showToast(`需于梁山忠义堂招募【${m ? `${m.title} · ${m.name}` : '该好汉'}】`, 2.2)
    }
  })
  document.getElementById('inv-skill-row')?.addEventListener('click', (e) => {
    const eqBtn = e.target.closest('[data-equip-skill]')
    if (eqBtn) equipHeroSkill(Number(eqBtn.dataset.equipSlot), eqBtn.dataset.equipSkill)
  })
  document.getElementById('camp-skill-slots')?.addEventListener('click', (e) => {
    const skSlot = e.target.closest('[data-skill-slot]')
    if (skSlot && sceneMode === 'camp' && !isBlockingModalOpen()) {
      castHeroSkillSlot(Number(skSlot.dataset.skillSlot))
    }
  })
  document.getElementById('btn-inv-sort')?.addEventListener('click', sortAndMergeBag)

  // Unified Inventory Event Delegation (Left Select, Shift+Click Quick Transfer, Right-Click Smart Action, Double-Click Use, & Pointer Drag-and-Drop!)
  invModal.addEventListener('mouseover', (e) => {
    const slotEl = e.target.closest('[data-slot-src]')
    if (slotEl) hoveredInvSlot = readSlotLoc(slotEl)
  })
  invModal.addEventListener('mouseout', (e) => {
    const slotEl = e.target.closest('[data-slot-src]')
    if (slotEl && !slotEl.contains(e.relatedTarget)) hoveredInvSlot = null
  })
  invModal.addEventListener('mousedown', (e) => {
    if (e.button !== 0 || !invOpen) return
    const slotEl = e.target.closest('[data-slot-src]')
    if (!slotEl) return
    const loc = readSlotLoc(slotEl)
    if (!loc || loc.src === 'equip' || loc.src === 'trash') return
    const it = getSlotItem(loc)
    if (!it) return
    invDrag = { from: loc, inst: it, srcEl: slotEl, startX: e.clientX, startY: e.clientY, active: false }
  })
  invModal.addEventListener('click', (e) => {
    if (suppressNextInvClick) { suppressNextInvClick = false; return }
    const slotEl = e.target.closest('[data-slot-src]')
    if (!slotEl) return
    const loc = readSlotLoc(slotEl)
    if (!loc || loc.src === 'trash') return
    if (e.shiftKey && loc.src !== 'equip') {
      quickTransferSlot(loc)
      return
    }
    if (loc.src === 'equip') {
      selectedInvSource = 'equip'; selectedEquipKey = loc.key; selectedBagIdx = -1
    } else {
      selectedInvSource = loc.src; selectedBagIdx = loc.idx
    }
    renderInventoryModal()
  })
  invModal.addEventListener('dblclick', (e) => {
    const slotEl = e.target.closest('[data-slot-src]')
    if (!slotEl) return
    const loc = readSlotLoc(slotEl)
    if (!loc) return
    if (loc.src === 'bag' || loc.src === 'belt') useItemFromSlot(loc.src, loc.idx)
    else if (loc.src === 'secure') quickTransferSlot(loc)
  })
  invModal.addEventListener('contextmenu', (e) => {
    const slotEl = e.target.closest('[data-slot-src]')
    if (!slotEl) return
    e.preventDefault()
    const loc = readSlotLoc(slotEl)
    if (loc && loc.src !== 'equip' && loc.src !== 'trash') smartRightClickSlot(loc)
  })

  document.getElementById('inv-inspect').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-ins-act]')
    if (!btn) return
    const curLoc = { src: selectedInvSource, idx: selectedBagIdx }
    const it = getSlotItem(curLoc)
    if (!it) return
    const act = btn.dataset.insAct
    if (act === 'use') useItemFromSlot(curLoc.src, curLoc.idx)
    else if (act === 'toBelt') {
      const stackIdx = belt.findIndex((b) => b && canStackWith(it, b) && (b.qty || 1) < getItemMaxStack(b))
      const emptyB = belt.findIndex((x) => !x)
      transferSlot(curLoc, { src: 'belt', idx: stackIdx >= 0 ? stackIdx : emptyB >= 0 ? emptyB : 3 })
    } else if (act === 'toBag') {
      quickTransferSlot(curLoc)
    } else if (act === 'secure') {
      const emptyS = secureSlots.findIndex((x) => !x)
      transferSlot(curLoc, { src: 'secure', idx: emptyS >= 0 ? emptyS : 0 })
    } else if (act === 'drop') {
      dropSlotItem(curLoc)
    }
  })

  function openEncounterDock(enc) {
    setHeldCursor(null); closeLiveLoot(); closeInventory(); closeVaultModal(); closeShopModal()
    mapUI.toggleFullMap(false); activeEncounter = enc; enc.discovered = true
    if (audio.playScrollOpen) audio.playScrollOpen()
    document.getElementById('enc-title').textContent = enc.npcName || enc.title
    const storyEl = document.getElementById('enc-story')
    startRichTypewriter(storyEl, highlightText(enc.intro, 'parch'), { speedMs: 14 })
    const ep = document.getElementById('enc-portrait-img')
    const epFrame = document.getElementById('enc-portrait-frame')
    if (ep) {
      applyWanderingSwordPortrait(epFrame, ep, enc.npcStyle)
      triggerPortraitSwapAnim(epFrame)
    }
    document.getElementById('enc-result').style.display = 'none'
    document.getElementById('enc-choices').innerHTML = enc.choices.map((c, idx) =>
      `<button class="enc-choice" style="--i:${idx}" data-choice-idx="${idx}"><span style="font-size:13px;font-weight:700">${highlightText(c.label, 'dark')}</span><span class="enc-cost">${highlightText(c.costText, 'dark')}</span></button>`).join('')
    encDock.classList.add('open')
    document.body.classList.add('enc-open')
  }
  function closeEncounterDock() {
    finishTypewriter(document.getElementById('enc-story'))
    activeEncounter = null; encDock.classList.remove('open'); document.body.classList.remove('enc-open')
  }
  document.getElementById('enc-story')?.addEventListener('click', () => {
    finishTypewriter(document.getElementById('enc-story'))
  })

  document.getElementById('enc-choices').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-choice-idx]')
    if (!btn || !activeEncounter) return
    const choice = activeEncounter.choices[Number(btn.dataset.choiceIdx)]
    const encCtx = {
      hero, world, effects, audio,
      findItemIndex(id) { return bag.findIndex((it) => it && it.id === id) },
      findFoodIndex() { return bag.findIndex((it) => it && getItemDef(it)?.type === 'food') },
      findFirstTreasureIndex() { return bag.findIndex((it) => it && getItemDef(it)?.type === 'treasure') },
      findCarryById(id) {
        const bi = belt.findIndex((it) => it && it.id === id)
        if (bi >= 0) return { arr: belt, idx: bi }
        const gi = bag.findIndex((it) => it && it.id === id)
        if (gi >= 0) return { arr: bag, idx: gi }
        return null
      },
      findCarryFoodOrMed() {
        for (const arr of [belt, bag]) {
          const idx = arr.findIndex((it) => {
            if (!it) return false
            const t = getItemDef(it)?.type
            return t === 'food' || t === 'med' || t === 'drink'
          })
          if (idx >= 0) return { arr, idx }
        }
        return null
      },
      consumeCarryRef(ref) {
        if (!ref) return
        consumeOneFromArr(ref.arr, ref.idx)
        renderBottomBar()
      },
      rescueRefugees(count, groupLabel = '寒村流民') {
        raidRescuedRefugees += count
        mapUI.spawnFloatingText(hero.pos, `义救流民 +${count}!`, '#98f5b0')
        showToast(`已救助【${groupLabel}】共 ${count} 人奔赴【梁山难民营】（安全撤离归寨即入籍并获厚礼）！`, 4.0)
        if (activeEncounter?.npcObj) {
          effects.spawnDust(activeEncounter.npcObj.pos.x, activeEncounter.npcObj.pos.y + 0.6, activeEncounter.npcObj.pos.z, 12, '#e2d8be')
          activeEncounter.npcObj.hidden = true
          if (activeEncounter.npcObj.rig) activeEncounter.npcObj.rig.root.visible = false
        }
      },
      removeBagItem(idx) { bag[idx] = null; renderBottomBar() },
      giveItem(id) { addOrDropItem(id) },
      equipOrGive(id) {
        const inst = createItemInstance(id), def = getItemDef(inst)
        if (def.type === 'backpack') {
          const kept = bag.filter(Boolean); equip.backpack = inst; bag = new Array(def.slots).fill(null)
          kept.forEach((x, i) => { if (i < def.slots) bag[i] = x }); syncHeroGear()
        } else addOrDropItem(inst)
      },
      revealAllMap() { mapUI.revealAll() },
      shake(m) { shakeMag = Math.max(shakeMag, m) },
      reactNpc(mode, opts) { reactEncounterNpc(activeEncounter, mode, opts) },
      alertNearbyEnemies(x, z, r) { for (const en of enemies) if (!en.dead && Math.hypot(en.pos.x - x, en.pos.z - z) < r) en.alertTo(hero.pos, true) },
      spendSilver(amt) {
        if (raidSilver < amt) return false
        raidSilver -= amt; return true
      },
      revealOneVaultCode() {
        const order = activeMapDef.vaultOrder || ['silk', 'tax', 'shrine']
        for (const vid of order) {
          if (!knownCodes.has(vid) && world?.vaultCodes?.[vid]) {
            knownCodes.add(vid)
            return `${getVaultShortName(vid)}密押 ${world.vaultCodes[vid]}`
          }
        }
        addOrDropItem('ironKey')
        return null
      },
      addWanted(n, reason) { addWanted(n, reason) },
      spawnAmbushNear(x, z, count, faction = 'imperial') {
        for (let i = 0; i < count; i++) {
          const en = new EnemyAgent(scene, globalUniforms, effects, audio, { id: `amb_${Date.now()}_${i}`, name: faction === 'bandit' ? '黑灶恶寇' : '巡雪精兵', tier: faction === 'bandit' ? 'bandit' : 'elite', faction, heightFn: getRaidHeight, x: x + (i - 0.5) * 2.5, z: z + i * 1.6 })
          en.alertTo(hero.pos, true); enemies.push(en)
        }
      },
    }
    const out = choice.run(encCtx)
    const resEl = document.getElementById('enc-result')
    resEl.style.display = 'block'
    if (out && typeof out === 'object' && out.fail) { resEl.style.background = '#4a1d19'; resEl.innerHTML = highlightText(out.msg, 'dark'); return }
    resEl.style.background = '#263829'; resEl.innerHTML = highlightText(String(out), 'dark')
    if (!choice.keepOpen) { activeEncounter.resolved = true; raidEncountersDone++; document.getElementById('enc-choices').innerHTML = '' }
  })

  // =========================================================================
  // CLEAN SINGLE-PURPOSE STASH MODAL ([B] — 仅私库与出征勾选，绝不混入黑市/全寨后台)
  // =========================================================================
  function openStashModal() {
    if (sceneMode !== 'camp' && sceneMode !== 'blackmarket') return
    closePlotDrawer(); closeBmVendorModal(); closeDepartModal(); closeRaidResultModal()
    stashModalOpen = true
    stashModal?.classList.add('open')
    if (audio.playScrollOpen) audio.playScrollOpen()
    renderStashModal()
    syncHudForSceneMode()
  }

  function closeStashModal() {
    if (!stashModalOpen) return
    stashModalOpen = false
    stashModal?.classList.remove('open')
    hideTooltip()
    syncHudForSceneMode()
  }

  function renderStashModal() {
    if (!stashModal) return
    // Prune stale carryFromStash UIDs that are no longer in save.stash or became damaged
    const validUids = new Set(save.stash.filter((x) => x && !x.damaged).map((x) => x.uid))
    carryFromStash = carryFromStash.filter((uid) => validUids.has(uid))

    const maxCap = getMaxStashCap()
    const capEl = document.getElementById('stash-cap-lbl')
    const cntEl = document.getElementById('stash-carry-cnt')
    if (capEl) capEl.textContent = `${save.stash.length}/${maxCap} 件`
    if (cntEl) cntEl.textContent = `已选带出 ${carryFromStash.length} 件`

    const stGrid = document.getElementById('stash-grid')
    if (save.stash.length === 0) {
      stGrid.innerHTML = '<div style="grid-column:1/-1;font-size:12px;color:#99886e;padding:18px 4px">私库空置 · 出征撤离带回战利品或赴东坡黑市购置</div>'
    } else {
      stGrid.innerHTML = save.stash.map((it, idx) => {
        const d = getItemDef(it)
        if (!d) return ''
        const sel = carryFromStash.includes(it.uid)
        const repairP = it.damaged ? getItemRepairCost(it) : 0
        const qtyHtml = (it.qty || 1) > 1 ? `<span class="slot-qty">${it.qty}</span>` : ''
        const focused = idx === selectedStashIdx ? ' box-shadow:0 0 0 2px #fff0b8;' : ''
        return `
          <div class="ds-slot rare-${d.rarity}${sel ? ' selected' : ''}" data-stash-idx="${idx}" style="${focused}" title="${d.name}${it.damaged ? `（已破损 · 点击花 ${repairP} 银修缮）` : '（左键勾选/取消出征带出）'}">
            ${it.damaged ? '<span class="slot-dmg">损</span>' : it.forgeLevel > 0 ? `<span class="slot-forge">+${it.forgeLevel}</span>` : ''}
            <img class="px-icon" src="${getPixelIcon(d.id)}" alt="${d.name}" style="${it.damaged ? 'opacity:0.65' : ''}" />
            ${qtyHtml}
            <span class="slot-val">${it.damaged ? `修${repairP}` : sel ? '带出' : d.value * (it.qty || 1)}</span>
          </div>
        `
      }).join('')
    }

    // Preview next-raid equipped gear from checked stash items
    let prevW = '粗铁哨棒（标配）', prevA = '破旧囚衣衫（标配）', prevP = '粗布大包袱 16格'
    const carryExtras = []
    for (const st of save.stash) {
      if (!carryFromStash.includes(st.uid) || st.damaged) continue
      const d = getItemDef(st)
      if (!d) continue
      if (d.type === 'weapon') prevW = d.name
      else if (d.type === 'armor') prevA = d.name
      else if (d.type === 'backpack') prevP = `${d.name} ${d.slots}格`
      else carryExtras.push(`${d.name}${(st.qty || 1) > 1 ? `×${st.qty}` : ''}`)
    }
    const prevEl = document.getElementById('stash-loadout-preview')
    if (prevEl) {
      prevEl.innerHTML = `
        <div class="stash-prep-line"><span>兵刃</span><b>${prevW}</b></div>
        <div class="stash-prep-line"><span>冬衣</span><b>${prevA}</b></div>
        <div class="stash-prep-line"><span>背囊</span><b>${prevP}</b></div>
        <div class="stash-prep-line"><span>随身奇物/补给</span><b style="color:#8bf2d4">${carryExtras.length ? carryExtras.slice(0, 4).join('、') : '仅标配干粮伤药'}</b></div>
      `
    }

    const insEl = document.getElementById('stash-inspect')
    const selIt = selectedStashIdx >= 0 ? save.stash[selectedStashIdx] : null
    if (insEl) {
      if (selIt) {
        const d = getItemDef(selIt), r = RARITY[d.rarity]
        const repP = selIt.damaged ? getItemRepairCost(selIt) : 0
        const isSel = carryFromStash.includes(selIt.uid)
        const actBtn = selIt.damaged
          ? `<button class="ds-btn crimson" data-stash-repair="${selectedStashIdx}" ${save.totalSilver >= repP ? '' : 'disabled'}>修缮 (${repP} 银)</button>`
          : d.type === 'treasure'
            ? `<span style="font-size:11.5px;color:var(--gold-hi)">奇珍重宝 · 请赴梁山东坡【黑市】寻朱贵估价销赃</span>`
            : `<button class="ds-btn ${isSel ? '' : 'parch'}" data-stash-toggle="${selectedStashIdx}">${isSel ? '取消带出' : '勾选出征带出'}</button>`
        insEl.innerHTML = `
          <div class="tt-head"><span class="tt-name" style="color:${r.color};font-size:16px">${d.name}${(selIt.qty || 1) > 1 ? ` ×${selIt.qty}` : ''}</span><span class="tt-val">${d.value * (selIt.qty || 1)} 银</span></div>
          <div class="tt-desc">${highlightText(d.desc, 'dark')}</div>
          <div style="margin-top:auto;padding-top:6px">${actBtn}</div>
        `
      } else {
        insEl.innerHTML = '<div class="tt-desc">点击私库格可勾选出征带出；奇珍重宝可赴东坡【梁山鬼市】寻朱贵高价销赃。</div>'
      }
    }
  }

  // =========================================================================
  // STANDALONE 3D BLACK MARKET VENDOR MODAL (3 Dedicated Vendors — Zero Tangling!)
  // =========================================================================
  const BM_ARMORY_STOCK = [
    { id: 'lime', price: 85 },
    { id: 'sleepWine', price: 165 },
    { id: 'fireBomb', price: 225 },
    { id: 'ironKey', price: 195 },
    { id: 'intelMap', price: 165 },
    { id: 'signalArrow', price: 220 },
    { id: 'furCoat', price: 250 },
    { id: 'sabre', price: 320 },
    { id: 'huntingBow', price: 340 },
    { id: 'leatherPack', price: 360 },
    { id: 'heavyCrossbow', price: 680 },
    { id: 'spear', price: 700 },
    { id: 'ironArmor', price: 780 },
    { id: 'militaryPack', price: 920 },
  ]
  const BM_PROVISIONS_STOCK = [
    { id: 'timber', price: 110 },
    { id: 'ironIngot', price: 160 },
    { id: 'herbBundle', price: 135 },
    { id: 'bing', price: 32 },
    { id: 'bandage', price: 48 },
    { id: 'beef', price: 105 },
    { id: 'wine', price: 115 },
    { id: 'salve', price: 140 },
    { id: 'nverhong', price: 220 },
  ]

  function openBmVendorModal(vendorId) {
    if (sceneMode !== 'blackmarket') return
    closeStashModal(); closePauseModal(); closeGuideModal()
    activeBmVendorId = vendorId
    bmVendorModal?.classList.add('open')
    if (audio.playScrollOpen) audio.playScrollOpen()
    renderBmVendorModal()
    syncHudForSceneMode()
  }

  function closeBmVendorModal() {
    if (!activeBmVendorId) return
    activeBmVendorId = null
    bmVendorModal?.classList.remove('open')
    hideTooltip()
    syncHudForSceneMode()
  }

  function renderBmVendorModal() {
    if (!activeBmVendorId || !bmVendorModal) return
    const vSpec = BLACK_MARKET_WORLD.vendors.find((v) => v.id === activeBmVendorId) || BLACK_MARKET_WORLD.vendors[0]
    document.getElementById('bm-v-title').textContent = vSpec.name
    document.getElementById('bm-v-silver').textContent = `纹银 ${save.totalSilver}`
    const bodyEl = document.getElementById('bm-vendor-body')

    if (activeBmVendorId === 'fence') {
      const sellMult = getBlackMarketSellMult()
      const tLv = save.camp?.tavern || 0
      const hasSq = (save.deployedMercs || []).includes('shiqian')
      document.getElementById('bm-v-sub').textContent = `当前销赃倍率 ${Math.round(sellMult * 100)}%${tLv > 0 ? `（含酒肆 Lv.${tLv}）` : ''}${hasSq ? '（含时迁 +20%）' : ''}`

      const treasures = save.stash.map((it, idx) => ({ it, idx, d: getItemDef(it) })).filter((x) => x.d && x.d.type === 'treasure')
      const others = save.stash.map((it, idx) => ({ it, idx, d: getItemDef(it) })).filter((x) => x.d && x.d.type !== 'treasure')
      const totalTreasureSilver = treasures.reduce((s, x) => s + Math.max(5, Math.round(x.d.value * sellMult)) * (x.it.qty || 1), 0)

      const allSorted = [...treasures, ...others]
      const rowsHtml = allSorted.length === 0
        ? '<div style="font-size:12.5px;color:var(--ivory-muted);padding:18px 4px">梁山私库暂无可估价变卖的奇珍或物资。</div>'
        : allSorted.map(({ it, idx, d }) => {
            const q = it.qty || 1
            const price = Math.max(5, Math.round(d.value * sellMult)) * q
            const isT = d.type === 'treasure'
            return `
              <div class="bm-fence-row${isT ? ' is-treasure' : ''}">
                <div style="display:flex;align-items:center;gap:9px;min-width:0">
                  <img class="px-icon" src="${getPixelIcon(d.id)}" style="width:28px;height:28px" alt="" />
                  <div style="min-width:0">
                    <div style="font-size:13px;font-weight:800;color:${RARITY[d.rarity].color}">${d.name}${q > 1 ? ` ×${q}` : ''}</div>
                    <div style="font-size:11px;color:var(--ivory-dim)">${isT ? '荒野奇珍 · 优先销赃' : '私库闲置物资'}</div>
                  </div>
                </div>
                <button class="ds-btn ${isT ? 'parch' : ''}" data-bm-sell="${idx}" style="padding:5px 12px;font-size:12px;white-space:nowrap">卖出 +${price} 银</button>
              </div>
            `
          }).join('')

      bodyEl.innerHTML = `
        <div class="sec-hdr">
          <span>私库奇珍与闲置物资 (${save.stash.length} 件)</span>
          ${treasures.length > 0
            ? `<button class="ds-btn parch" data-bm-sell-all-treasures="1" style="padding:4px 14px;font-size:12px">一键全卖奇珍 (+${totalTreasureSilver} 银)</button>`
            : '<span style="font-size:11px;color:var(--ivory-muted)">私库暂无奇珍</span>'
          }
        </div>
        <div class="bm-fence-list">${rowsHtml}</div>
      `
      return
    }

    const stock = activeBmVendorId === 'armory' ? BM_ARMORY_STOCK : BM_PROVISIONS_STOCK
    const tavernBuyDisc = (save.camp?.tavern || 0) >= 4 ? 0.88 : (save.camp?.tavern || 0) >= 2 ? 0.95 : 1.0
    const buyMult = BALANCE.economy.buyPriceMult * tavernBuyDisc
    const maxCap = getMaxStashCap()
    document.getElementById('bm-v-sub').textContent = activeBmVendorId === 'armory'
      ? '破局奇物工具与精良兵刃冬甲 · 购入直入梁山私库并勾选带出'
      : '建寨建材直入山寨建材库 · 酒肉伤药直入梁山私库'

    bodyEl.innerHTML = `
      <div class="bm-shelf-grid">
        ${stock.map((m) => {
          const d = ITEMS[m.id], r = RARITY[d.rarity]
          const price = Math.max(10, Math.round(m.price * buyMult))
          const isMat = d.type === 'material'
          const canBuy = save.totalSilver >= price && (isMat || save.stash.length < maxCap || save.stash.some((ex) => canStackWith(ex, { id: m.id, forgeLevel: 0, damaged: false }) && (ex.qty || 1) < getItemMaxStack(m.id)))
          const isTool = d.type === 'tactical'
          const tagCls = isTool ? '' : isMat ? ' mat' : ' food'
          const tagHtml = d.shelfTag ? `<span class="mkt-tag${tagCls}">${d.shelfTag}</span>` : ''
          return `
            <div class="mkt-row" data-bm-buy="${m.id}" data-bm-price="${price}" data-tip-item="${m.id}" style="opacity:${canBuy ? 1 : 0.44}${isTool ? ';border-color:rgba(102,212,182,0.45)' : ''}">
              <img class="px-icon" src="${getPixelIcon(d.id)}" alt="${d.name}" />
              <div style="min-width:0;flex:1">
                <div class="mkt-nm" style="color:${isTool ? '#8bf2d4' : r.color}">${d.name}${tagHtml}</div>
                <div class="mkt-pr">${price} 银</div>
              </div>
              <span style="font-size:11px;font-weight:800;color:${canBuy ? '#9ef5dc' : 'var(--ivory-muted)'}">${isMat ? '入建材' : '购入'}</span>
            </div>
          `
        }).join('')}
      </div>
    `
  }

  // =========================================================================
  // CLEAN SONG-INK RAID SETTLEMENT MODAL (胜败清晰核对：暗袋保底 / 战利入库 / 遗落风雪)
  // =========================================================================
  function openRaidResultModal(report) {
    if (!raidResultModal || !report) return
    closePlotDrawer(); closeStashModal(); closeBmVendorModal(); closeDepartModal()
    raidResultOpen = true
    const sealEl = document.getElementById('rr-seal')
    const titleEl = document.getElementById('rr-title')
    const subEl = document.getElementById('rr-sub')
    const bodyEl = document.getElementById('rr-body')
    const footEl = document.getElementById('rr-foot')

    sealEl.textContent = report.extracted ? '胜' : '败'
    sealEl.className = `raid-res-seal ${report.extracted ? 'win' : 'fail'}`
    titleEl.textContent = report.title
    subEl.textContent = report.subtitle

    const keptHtml = report.keptItems.length === 0
      ? `<div style="font-size:12px;color:var(--ivory-muted)">${report.extracted ? '未携回额外物资' : '贴身暗袋为空，无保底物品带回'}</div>`
      : `<div class="raid-res-item-grid">${report.keptItems.map((k, idx) => `
          <div class="raid-res-item${k.fromSecure ? ' is-sec' : k.isDamaged ? ' is-dmg' : ''}" style="--i:${idx}">
            <img class="px-icon" src="${getPixelIcon(k.id)}" alt="${k.name}" />
            <div>
              <div style="font-size:12px;font-weight:800;color:${k.isDamaged ? '#ff9e8e' : (RARITY[k.rarity]?.color || '#f4e6c6')}">${k.name}${k.qty > 1 ? ` ×${k.qty}` : ''}</div>
              <div style="display:flex;gap:4px;margin-top:2px">
                ${k.fromSecure ? '<span class="raid-res-tag sec">暗袋锁保</span>' : ''}
                <span class="raid-res-tag${k.isDamaged ? ' dmg' : ''}">${k.dest}</span>
              </div>
            </div>
          </div>
        `).join('')}</div>`

    const extraNotesHtml = (report.notes || []).map((n) => `<div style="font-size:12px;font-weight:700;color:${n.color || 'var(--ivory-dim)'}">${n.html}</div>`).join('')
    const lostSection = !report.extracted ? `
      <div>
        <div class="sec-hdr"><span style="color:#ff9e90">遗落风雪</span><span style="font-size:11.5px;color:#e89a8c">共 ${report.lostCount} 格（估 ${report.lostVal} 银）</span></div>
        <div style="font-size:12px;color:var(--ivory-dim);line-height:1.6">${report.silverNote}</div>
      </div>
    ` : ''

    bodyEl.innerHTML = `
      ${report.bannerHtml || ''}
      <div>
        <div class="sec-hdr"><span>${report.extracted ? '安全带回梁山' : '暗袋保底与自有装备带回'}</span><span style="color:var(--jade-hi)">${report.keptItems.length} 项</span></div>
        ${keptHtml}
      </div>
      ${lostSection}
      ${extraNotesHtml ? `<div style="display:flex;flex-direction:column;gap:4px;padding-top:4px;border-top:1px solid var(--bronze-dim)">${extraNotesHtml}</div>` : ''}
    `

    const hasTreasureInStash = save.stash.some((x) => getItemDef(x)?.type === 'treasure')
    footEl.innerHTML = `
      ${hasTreasureInStash ? '<button class="ghost-btn" data-rr-act="blackmarket">直赴黑市销赃</button>' : ''}
      <button class="ds-btn parch" data-rr-act="close" style="padding:7px 26px;font-size:13.5px">归寨整备</button>
    `
    raidResultModal.classList.add('open')
    if (audio.playScrollOpen) audio.playScrollOpen()
    syncHudForSceneMode()
  }

  function closeRaidResultModal() {
    if (!raidResultOpen) return
    raidResultOpen = false
    raidResultModal?.classList.remove('open')
    syncHudForSceneMode()
  }

  // =========================================================================
  // 缺料自动以银补齐引擎（按东坡鬼市实时进价无缝代购缺少的杉木 / 精铁 / 草药）
  // =========================================================================
  function getMatAutoUnitPrice(matKey) {
    const itemId = matKey === 'timber' ? 'timber' : matKey === 'iron' ? 'ironIngot' : 'herbBundle'
    const basePrice = MARKET_STOCK.find((x) => x.id === itemId)?.price
      || (matKey === 'timber' ? 110 : matKey === 'iron' ? 160 : 135)
    const tavernBuyDisc = (save.camp?.tavern || 0) >= 4 ? 0.88 : (save.camp?.tavern || 0) >= 2 ? 0.95 : 1.0
    return Math.max(10, Math.round(basePrice * BALANCE.economy.buyPriceMult * tavernBuyDisc))
  }

  function computeMaterialAutoFill(req = {}) {
    const baseSilver = req.silver || 0
    const reqT = req.timber || 0
    const reqI = req.iron || 0
    const reqH = req.herb || 0
    const haveT = save.mats?.timber || 0
    const haveI = save.mats?.iron || 0
    const haveH = save.mats?.herb || 0
    const missT = Math.max(0, reqT - haveT)
    const missI = Math.max(0, reqI - haveI)
    const missH = Math.max(0, reqH - haveH)
    const autoBuySilver =
      missT * getMatAutoUnitPrice('timber')
      + missI * getMatAutoUnitPrice('iron')
      + missH * getMatAutoUnitPrice('herb')
    const totalSilver = baseSilver + autoBuySilver
    const hasAllMats = missT === 0 && missI === 0 && missH === 0
    const canDirect = hasAllMats && save.totalSilver >= baseSilver
    const canAutoFill = !hasAllMats && save.totalSilver >= totalSilver
    const missingParts = []
    if (missT > 0) missingParts.push(`杉木×${missT}`)
    if (missI > 0) missingParts.push(`精铁×${missI}`)
    if (missH > 0) missingParts.push(`草药×${missH}`)
    return {
      baseSilver,
      autoBuySilver,
      totalSilver,
      reqT, reqI, reqH,
      missT, missI, missH,
      hasAllMats,
      canDirect,
      canAutoFill,
      canAfford: canDirect || canAutoFill,
      missingParts,
    }
  }

  function consumeMaterialPlan(plan) {
    save.totalSilver -= plan.totalSilver
    save.mats.timber = Math.max(0, (save.mats.timber || 0) - Math.min(save.mats.timber || 0, plan.reqT))
    save.mats.iron = Math.max(0, (save.mats.iron || 0) - Math.min(save.mats.iron || 0, plan.reqI))
    save.mats.herb = Math.max(0, (save.mats.herb || 0) - Math.min(save.mats.herb || 0, plan.reqH))
  }

  // =========================================================================
  // RIGHT-SIDE SINGLE-PURPOSE 3D BUILDING CONTEXTUAL DRAWER!
  // (Left 72% stays bright & live so you watch the 3D building physically grow!)
  // =========================================================================
  function upgradeCampBuilding(id) {
    const bDef = CAMP_BUILDINGS.find((b) => b.id === id)
    if (!bDef) return false
    const curLv = save.camp[id] || 0
    if (curLv >= bDef.maxLv) return false
    const cost = getScaledBuildCost(bDef, curLv)
    const plan = computeMaterialAutoFill(cost)
    if (!plan.canAfford) {
      showToast(
        plan.hasAllMats
          ? `纹银不足：需 ${plan.baseSilver} 银（当前 ${save.totalSilver} 银）`
          : `纹银不足：含自动补齐 ${plan.missingParts.join('、')} 共需 ${plan.totalSilver} 银（当前 ${save.totalSilver} 银）`,
        3.2,
      )
      return false
    }
    consumeMaterialPlan(plan)
    save.camp[id] = curLv + 1
    persistSave(save)
    audio.playChime(587.33)
    if (id === 'hall') markGuideStep('buildHall')

    if (sceneMode === 'camp' && world && world.rebuildBuilding) {
      world.rebuildBuilding(id, save.camp[id])
      if (id === 'refugee') syncCampRefugees()
      const plot = CAMP_WORLD.plots.find((p) => p.id === id)
      if (plot && effects) {
        const py = getCampTerrainHeight(plot.x, plot.z)
        effects.spawnShockRing(plot.x, py + 0.8, plot.z, '#f0be58', 26, 8.2)
        effects.spawnSparks(plot.x, py + 2.4, plot.z, 32, '#ffe484', '#e63226')
      }
    }
    showCeremonyBanner({
      seal: '兴',
      title: `${bDef.name} · Lv.${save.camp[id]} 落成`,
      sub: cost.effect || '梁山寨防大兴',
      tone: 'gold',
    })
    const autoNote = plan.canAutoFill ? `（已以银自动补齐 ${plan.missingParts.join('、')} · +${plan.autoBuySilver} 银）` : ''
    showToast(`3D 梁山【${bDef.name}】落成 Lv.${save.camp[id]}！${autoNote}${cost.effect}`, 3.8)
    if (activePlotDrawer) renderPlotDrawer()
    syncHudForSceneMode()
    return true
  }

  function getItemRepairCost(inst) {
    const def = getItemDef(inst)
    const smithDiscount = (save.camp?.smith || 0) >= 4 ? 0.5 : 1.0
    return Math.max(25, Math.round((def ? def.value : 100) * BALANCE.economy.repairCostRatio * smithDiscount))
  }

  function repairStashItem(idx) {
    const inst = save.stash[idx]
    if (!inst || !inst.damaged) return false
    const def = getItemDef(inst)
    const cost = getItemRepairCost(inst)
    if (save.totalSilver < cost) {
      showToast(`修缮【${def.name}】需 ${cost} 银，当前纹银不足！`)
      return false
    }
    save.totalSilver -= cost
    inst.damaged = false
    persistSave(save)
    audio.playParry()
    showToast(`花费 ${cost} 银修缮完毕！【${getItemDef(inst).name}】焕然一新，可再次披挂出征！`, 3.0)
    if (stashModalOpen) renderStashModal()
    if (activePlotDrawer) renderPlotDrawer()
    syncHudForSceneMode()
    return true
  }

  function forgeStashItem(idx) {
    const inst = save.stash[idx]
    if (!inst) return false
    if (inst.damaged) {
      showToast('破损装备须先修缮完毕方可再锻造！')
      return false
    }
    const smithLv = save.camp.smith || 0
    const curLv = inst.forgeLevel || 0
    if (curLv >= smithLv || curLv >= 5) return false
    const rawCost = getForgeCost(curLv)
    const ironCost = smithLv >= 2 ? Math.max(1, rawCost.iron - 1) : rawCost.iron
    const plan = computeMaterialAutoFill({ silver: rawCost.silver, iron: ironCost })
    if (!plan.canAfford) {
      showToast(
        plan.hasAllMats
          ? `纹银不足：锻造需 ${plan.baseSilver} 银`
          : `纹银不足：含自动补齐 ${plan.missingParts.join('、')} 共需 ${plan.totalSilver} 银`,
        3.0,
      )
      return false
    }
    consumeMaterialPlan(plan)
    inst.forgeLevel = curLv + 1
    persistSave(save)
    audio.playParry()
    showCeremonyBanner({
      seal: '锻',
      title: `神兵淬火 · ${getItemDef(inst).name}`,
      sub: '汤隆铁匠炉千锤百炼 · 威能大增',
      tone: 'gold',
    })
    const autoNote = plan.canAutoFill ? `（已以银自动补齐 ${plan.missingParts.join('、')} · +${plan.autoBuySilver} 银）` : ''
    showToast(`铁匠炉锤炼成功！${autoNote}【${getItemDef(inst).name}】威能大增！`, 3.2)
    if (stashModalOpen) renderStashModal()
    if (activePlotDrawer) renderPlotDrawer()
    syncHudForSceneMode()
    return true
  }

  function hireMercenaryById(mId, cost) {
    if ((save.camp.hall || 0) < 1) { showToast('需先兴建【聚义忠义堂 Lv.1】'); return false }
    const rec = getMercRecruitmentState(mId, save)
    if (!rec.unlocked) {
      showToast(`尚未解锁【${rec.factionName}】：${rec.lockReason}`, 3.2)
      return false
    }
    if (save.totalSilver < cost) { showToast('纹银不足'); return false }
    save.totalSilver -= cost
    if (!save.hiredMercs.includes(mId)) save.hiredMercs.push(mId)
    if (save.deployedMercs.length < getMaxDeployableMercs(save.camp) && !save.deployedMercs.includes(mId)) {
      save.deployedMercs.push(mId)
    }
    persistSave(save)
    audio.playChime(659.25)
    if (sceneMode === 'camp') syncCampResidents()
    const m = MERCENARIES.find((x) => x.id === mId)
    showCeremonyBanner({
      seal: '义',
      title: `${m.title} · ${m.name} 入伙`,
      sub: `${m.role} · 已在 3D 梁山广场待命`,
      tone: 'jade',
    })
    showToast(`【${m.title} · ${m.name}】入伙梁山，已在 3D 广场待命！`, 3.4)
    if (activePlotDrawer) renderPlotDrawer()
    syncHudForSceneMode()
    return true
  }

  function toggleDeployMercenary(mId) {
    const maxM = getMaxDeployableMercs(save.camp)
    const pos = save.deployedMercs.indexOf(mId)
    if (pos >= 0) save.deployedMercs.splice(pos, 1)
    else {
      if (save.deployedMercs.length >= maxM) { showToast(`当前最多带 ${maxM} 名好汉出战`); return false }
      save.deployedMercs.push(mId)
    }
    persistSave(save)
    audio.playLoot()
    if (activePlotDrawer) renderPlotDrawer()
    if (invOpen) renderInventoryModal()
    syncHudForSceneMode()
    return true
  }

  function openPlotDrawer(kind) {
    if (sceneMode !== 'camp') return
    setHeldCursor(null)
    closeInventory(); closeStashModal(); closePauseModal(); closeSaveModal(); closeGuideModal(); closeRaidResultModal()
    activePlotDrawer = kind
    plotDrawerEl.classList.add('open')
    document.body.classList.add('drawer-open')
    renderPlotDrawer()
    syncHudForSceneMode()
  }

  function closePlotDrawer() {
    if (!activePlotDrawer) return
    activePlotDrawer = null
    plotDrawerEl.classList.remove('open')
    document.body.classList.remove('drawer-open')
    syncHudForSceneMode()
  }

  function renderBuildingUpgradeBlock(bDef) {
    const lv = save.camp[bDef.id] || 0
    const isMax = lv >= bDef.maxLv
    const cost = isMax ? null : getScaledBuildCost(bDef, lv)
    const plan = cost ? computeMaterialAutoFill(cost) : null
    const canAfford = Boolean(plan && plan.canAfford)
    const curEff = lv > 0 ? bDef.levels[lv - 1].effect : '尚未落成（左侧为木桩地基）'
    const matCls = (have, req) => (have >= req ? '' : plan.canAutoFill ? ' autofill' : ' short')
    const btnLabel = isMax
      ? '已落成顶阶 ★★★★★'
      : plan.canAutoFill
        ? (lv === 0 ? `以银补料 · 兴建 Lv.1（共 ${plan.totalSilver} 银）` : `以银补料 · 升至 Lv.${lv + 1}（共 ${plan.totalSilver} 银）`)
        : (lv === 0 ? `兴建 ${bDef.name} Lv.1` : `扩建升至 Lv.${lv + 1}`)
    return `
      <div class="pd-card">
        <div class="pd-card-title">当前功效 · ${'★'.repeat(lv)}${'☆'.repeat(bDef.maxLv - lv)}</div>
        <div class="pd-card-txt">${highlightText(curEff, 'dark')}</div>
        ${!isMax ? `
          <div class="pd-card-title" style="margin-top:8px;color:var(--jade-hi)">升至 Lv.${lv + 1} 解锁</div>
          <div class="pd-card-txt">${highlightText(cost.effect, 'dark')}</div>
          <div class="pd-cost-row">
            <span class="pd-cost-pill${save.totalSilver < plan.totalSilver ? ' short' : ''}">银 ${save.totalSilver}/${cost.silver}</span>
            ${cost.timber ? `<span class="pd-cost-pill${matCls(save.mats.timber, cost.timber)}">杉木 ${save.mats.timber}/${cost.timber}</span>` : ''}
            ${cost.iron ? `<span class="pd-cost-pill${matCls(save.mats.iron, cost.iron)}">精铁 ${save.mats.iron}/${cost.iron}</span>` : ''}
            ${cost.herb ? `<span class="pd-cost-pill${matCls(save.mats.herb, cost.herb)}">草药 ${save.mats.herb}/${cost.herb}</span>` : ''}
          </div>
          ${!plan.hasAllMats ? `
            <div class="pd-autofill-note${plan.canAutoFill ? '' : ' short'}">
              ${plan.canAutoFill
                ? `✦ 缺 ${plan.missingParts.join('、')} · 已开启以银自动补料（+${plan.autoBuySilver} 银，合计 ${plan.totalSilver} 银）`
                : `缺 ${plan.missingParts.join('、')} · 若以银自动补料共需 ${plan.totalSilver} 银`
              }
            </div>
          ` : ''}
        ` : ''}
      </div>
      <button class="ds-btn ${isMax ? '' : plan.canAutoFill ? 'parch' : canAfford ? 'crimson' : ''} pd-hero-btn" data-pd-build="${bDef.id}" ${isMax || !canAfford ? 'disabled' : ''}>
        ${btnLabel}
      </button>
    `
  }

  function renderPlotDrawer() {
    if (!activePlotDrawer) return
    const kickerEl = document.getElementById('pd-kicker')
    const titleEl = document.getElementById('pd-title')
    const lvEl = document.getElementById('pd-lv-tag')
    const bodyEl = document.getElementById('pd-body')
    const tipEl = document.getElementById('pd-foot-tip')
    const mobTabsEl = document.getElementById('pd-mob-tabs')
    if (mobTabsEl) {
      mobTabsEl.innerHTML = CAMP_BUILDINGS.map((b) => {
        const blv = save.camp[b.id] || 0
        const act = b.id === activePlotDrawer ? ' active' : ''
        return `<button type="button" class="pd-mob-tab${act}" data-pd-switch="${b.id}">${b.short || b.name.slice(0, 3)}${blv > 0 ? `<em>${blv}</em>` : ''}</button>`
      }).join('')
    }

    const bDef = CAMP_BUILDINGS.find((b) => b.id === activePlotDrawer)
    if (bDef) {
      const lv = save.camp[bDef.id] || 0
      kickerEl.textContent = '梁山建筑'
      titleEl.textContent = bDef.name
      lvEl.textContent = `Lv.${lv} / ${bDef.maxLv}`
      tipEl.textContent = ''
      let extraHtml = ''

      if (bDef.id === 'hall') {
        ensureHeroSkills()
        const maxM = getMaxDeployableMercs(save.camp)
        const recruitChapters = STORY_CHAPTERS.filter((c) => Array.isArray(c.unlockedMercIds) && c.unlockedMercIds.length > 0)
        extraHtml = `
          <div>
            <div class="pd-section-t">分卷势力招揽与绝学请教（随行 ${save.deployedMercs.length}/${maxM}）</div>
            <div class="pd-list" style="gap:10px">
              ${recruitChapters.map((ch) => {
                const chOpen = isStoryChapterUnlocked(ch, save)
                const chMercs = ch.unlockedMercIds.map((id) => MERCENARIES.find((m) => m.id === id)).filter(Boolean)
                const replayBtn = chOpen && ch.storyBeat
                  ? `<button class="ghost-btn" data-pd-story-replay="${ch.id}" style="padding:1px 7px;font-size:10px">重温剧情</button>`
                  : ''
                if (!chOpen) {
                  const previewNames = chMercs.map((m) => `${m.title}·${m.name}`).join('、')
                  return `
                    <div class="pd-ch-block">
                      <div class="pd-ch-hdr locked">
                        <span class="pd-ch-title">${ch.title}</span>
                        <span class="pd-ch-badge" style="color:${ch.factionColor}">未解锁 · ${ch.factionBadge}</span>
                      </div>
                      <div class="pd-ch-lock-box">
                        <div class="pd-ch-lock-hint">🔒 ${ch.unlockHint}</div>
                        <div class="pd-ch-lock-preview">可招揽名录：${previewNames}</div>
                      </div>
                    </div>
                  `
                }
                return `
                  <div class="pd-ch-block">
                    <div class="pd-ch-hdr" style="border-left-color:${ch.factionColor}">
                      <span class="pd-ch-title">${ch.title}</span>
                      <div style="display:flex;align-items:center;gap:5px">
                        ${replayBtn}
                        <span class="pd-ch-badge" style="color:${ch.factionColor}">${ch.factionName}</span>
                      </div>
                    </div>
                    ${chMercs.map((m) => {
                      const hired = save.hiredMercs.includes(m.id), dep = save.deployedMercs.includes(m.id)
                      const cost = Math.max(40, Math.round(m.hireCost * BALANCE.economy.mercHireCostMult))
                      const canHire = !hired && lv >= 1 && save.totalSilver >= cost
                      const sk = getSkillByMercId(m.id)
                      const learned = sk && save.learnedSkills.includes(sk.id)
                      const inQ = sk && save.equippedSkills[0] === sk.id
                      const inR = sk && save.equippedSkills[1] === sk.id
                      const canLearn = hired && sk && !learned && save.totalSilver >= (sk.learnCost || 60)
                      return `
                        <div class="pd-row${dep ? ' active' : ''}" style="flex-direction:column;align-items:stretch;gap:6px">
                          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
                            <div style="display:flex;align-items:center;gap:8px;min-width:0">
                              <div class="pd-merc-ava"><img src="${getCharacterPixelPortrait(m.id)}" alt="${m.name}" /></div>
                              <div style="min-width:0">
                                <div style="font-size:13px;font-weight:800;color:var(--ivory)">${m.title} · ${m.name}</div>
                                <div style="font-size:11px;color:var(--ivory-dim)">${m.role} · 血 ${m.hp} 攻 ${m.damage}</div>
                              </div>
                            </div>
                            ${hired
                              ? `<button class="ds-btn ${dep ? 'moss' : ''}" data-pd-merc-toggle="${m.id}" style="padding:4px 9px;font-size:11px;white-space:nowrap">${dep ? '已随行' : '派遣'}</button>`
                              : `<button class="ds-btn ${canHire ? 'gold' : ''}" data-pd-merc-hire="${m.id}" data-pd-merc-cost="${cost}" ${canHire ? '' : 'disabled'} style="padding:4px 9px;font-size:11px;white-space:nowrap">${lv < 1 ? '需Lv.1' : `${cost}银`}</button>`
                            }
                          </div>
                          ${sk ? `
                            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;padding-top:4px;border-top:1px solid rgba(190,158,104,0.22)">
                              <span style="font-size:11px;color:${sk.badgeColor};font-weight:800">绝学 · ${sk.name}</span>
                              <div style="display:flex;gap:4px">
                                ${learned
                                  ? `<button class="ds-btn ${inQ ? 'parch' : ''}" data-equip-skill="${sk.id}" data-equip-slot="0" style="padding:2px 7px;font-size:10.5px">${inQ ? 'Q✓' : '配Q'}</button>
                                     <button class="ds-btn ${inR ? 'moss' : ''}" data-equip-skill="${sk.id}" data-equip-slot="1" style="padding:2px 7px;font-size:10.5px">${inR ? 'R✓' : '配R'}</button>`
                                  : hired
                                    ? `<button class="ds-btn ${canLearn ? 'parch' : ''}" data-learn-skill="${m.id}" ${canLearn ? '' : 'disabled'} style="padding:2px 8px;font-size:10.5px">请教(${sk.learnCost}银)</button>`
                                    : `<span style="font-size:10px;color:var(--ivory-muted)">入伙可习</span>`
                                }
                              </div>
                            </div>
                          ` : `<div style="font-size:10.5px;color:#a89a84">普通草莽义士 · 无宗师绝学，物美价廉前期护卫</div>`}
                        </div>
                      `
                    }).join('')}
                  </div>
                `
              }).join('')}
            </div>
          </div>
        `
      } else if (bDef.id === 'smith') {
        const forgeables = save.stash.map((it, idx) => ({ it, idx, def: getItemDef(it) })).filter((x) => x.def && (x.def.type === 'weapon' || x.def.type === 'armor' || x.def.type === 'backpack'))
        extraHtml = `
          <div>
            <div class="pd-section-t">私库神兵锻造 (最高 +${lv})</div>
            <div class="pd-list">
              ${forgeables.length === 0
                ? '<div style="font-size:12px;color:var(--ivory-muted)">私库中暂无可锻造的兵刃、冬衣或背囊。</div>'
                : forgeables.map(({ it, idx, def }) => {
                    const fl = it.forgeLevel || 0, rawCost = getForgeCost(fl)
                    const ironCost = lv >= 2 ? Math.max(1, rawCost.iron - 1) : rawCost.iron
                    const maxed = fl >= 5, locked = fl >= lv
                    const repCost = it.damaged ? getItemRepairCost(it) : 0
                    const canRep = it.damaged && save.totalSilver >= repCost
                    const fPlan = (!it.damaged && !maxed && !locked) ? computeMaterialAutoFill({ silver: rawCost.silver, iron: ironCost }) : null
                    const canF = Boolean(fPlan && fPlan.canAfford)
                    const subLine = it.damaged
                      ? `撤离破损 · 修缮耗 ${repCost} 银`
                      : maxed
                        ? '已满阶 +5'
                        : fPlan && !fPlan.hasAllMats
                          ? `${rawCost.silver}银 · 精铁×${ironCost}（补铁共 ${fPlan.totalSilver}银）`
                          : `${rawCost.silver}银 · 精铁×${ironCost}`
                    const fBtnTxt = maxed
                      ? '+5'
                      : locked
                        ? `需Lv.${fl + 1}`
                        : fPlan && fPlan.canAutoFill
                          ? `补铁锻+${fl + 1}`
                          : `锻+${fl + 1}`
                    return `
                      <div class="pd-row">
                        <div style="display:flex;align-items:center;gap:8px;min-width:0">
                          <img class="px-icon" src="${getPixelIcon(def.id)}" style="width:24px;height:24px;${it.damaged ? 'opacity:0.65' : ''}" alt="" />
                          <div>
                            <div style="font-size:12px;font-weight:800;color:${it.damaged ? '#e87868' : RARITY[def.rarity].color}">${def.name}</div>
                            <div style="font-size:11px;color:var(--ivory-dim)">${subLine}</div>
                          </div>
                        </div>
                        ${it.damaged
                          ? `<button class="ds-btn ${canRep ? 'crimson' : ''}" data-pd-repair="${idx}" ${canRep ? '' : 'disabled'} style="padding:4px 9px;font-size:11px;white-space:nowrap">修缮 ${repCost}银</button>`
                          : `<button class="ds-btn ${canF ? (fPlan.canAutoFill ? 'parch' : 'gold') : ''}" data-pd-forge="${idx}" ${canF ? '' : 'disabled'} style="padding:4px 9px;font-size:11px;white-space:nowrap">${fBtnTxt}</button>`
                        }
                      </div>
                    `
                  }).join('')
              }
            </div>
          </div>
        `
      } else if (bDef.id === 'tavern') {
        const bonusPct = [0, 6, 12, 18, 25, 32][Math.min(5, lv)] || 0
        const revealCnt = [0, 1, 1, 2, 2, 3][Math.min(5, lv)] || 0
        const discTxt = lv >= 4 ? '、进货与自动补料享 88 折' : lv >= 2 ? '、进货与自动补料享 95 折' : ''
        extraHtml = `
          <div class="pd-card">
            <div class="pd-card-title" style="color:#8bf2d4">东坡鬼市暗坊联动</div>
            <div class="pd-card-txt">${highlightText(`当前酒肆使东坡【梁山鬼市】奇珍销赃卖价额外 +${bonusPct}%${discTxt}，且每局自动探明 ${revealCnt} 处官库四位密押。`, 'dark')}</div>
          </div>
          <div>
            <div class="pd-section-t">酒肆五阶演化</div>
            <div class="pd-list">
              ${bDef.levels.map((lvSpec, idx) => `
                <div class="pd-row${lv > idx ? ' active' : ''}">
                  <div>
                    <div style="font-size:12.5px;font-weight:800;color:${lv > idx ? 'var(--jade)' : 'var(--gold-hi)'}">Lv.${idx + 1} ${lv > idx ? '· 已生效' : ''}</div>
                    <div style="font-size:11.5px;color:var(--ivory-dim);margin-top:2px">${highlightText(lvSpec.effect, 'dark')}</div>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
        `
      } else if (bDef.id === 'refugee') {
        const cap = getRefugeeCapacity(save.camp)
        const curCnt = save.refugeeCount || 3
        const pct = Math.min(100, Math.round((curCnt / cap) * 100))
        const giftLabel = lv >= 3
          ? '领取百姓心意（+100银 + 随机破局工具）'
          : lv >= 2
            ? '领取百姓心意（+65银 + 杉木×1 + 止血麻布）'
            : '领取百姓心意（+35银 + 热炊饼）'
        extraHtml = `
          <div class="pd-card">
            <div class="pd-card-title" style="color:#92eb9c">流民收容现状 · ${curCnt} / ${cap} 人</div>
            <div style="height:6px;background:rgba(0,0,0,0.65);border:1px solid var(--bronze-dim);border-radius:2px;overflow:hidden;margin:4px 0 6px">
              <div style="height:100%;width:${pct}%;background:linear-gradient(90deg,#2e8f4e,#84e8a0)"></div>
            </div>
            <div class="pd-card-txt">${highlightText(`荒野累计救回 ${save.totalRescued || 0} 名受难百姓。在沧州、大名府、黄泥冈救助流民并安全撤离，他们便会迁入【梁山难民营】长驻反哺！`, 'dark')}</div>
            ${save.refugeeGiftPending
              ? `<button class="ds-btn moss" data-pd-refugee-gift="1" style="margin-top:8px;width:100%;font-size:11.5px">${giftLabel}</button>`
              : `<div style="margin-top:6px;font-size:11px;color:var(--ivory-muted)">本轮心意已领 · 下次凯旋归寨百姓将再备谢礼</div>`
            }
          </div>
          <div>
            <div class="pd-section-t">难民营五阶演化</div>
            <div class="pd-list">
              ${bDef.levels.map((lvSpec, idx) => `
                <div class="pd-row${lv > idx ? ' active' : ''}">
                  <div>
                    <div style="font-size:12.5px;font-weight:800;color:${lv > idx ? 'var(--jade)' : 'var(--gold-hi)'}">Lv.${idx + 1} ${lv > idx ? '· 已落成' : ''}</div>
                    <div style="font-size:11.5px;color:var(--ivory-dim);margin-top:2px">${highlightText(lvSpec.effect, 'dark')}</div>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
        `
      } else {
        extraHtml = `
          <div>
            <div class="pd-section-t">五阶落成路线</div>
            <div class="pd-list">
              ${bDef.levels.map((lvSpec, idx) => `
                <div class="pd-row${lv > idx ? ' active' : ''}">
                  <div>
                    <div style="font-size:12.5px;font-weight:800;color:${lv > idx ? 'var(--jade)' : 'var(--gold-hi)'}">Lv.${idx + 1} ${lv > idx ? '· 已生效' : ''}</div>
                    <div style="font-size:11.5px;color:var(--ivory-dim);margin-top:2px">${highlightText(lvSpec.effect, 'dark')}</div>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
        `
      }
      bodyEl.innerHTML = renderBuildingUpgradeBlock(bDef) + extraHtml
      return
    }
  }

  document.getElementById('btn-close-pd').addEventListener('click', closePlotDrawer)
  document.getElementById('pd-body').addEventListener('click', (e) => {
    const bBtn = e.target.closest('[data-pd-build]')
    if (bBtn) { upgradeCampBuilding(bBtn.dataset.pdBuild); return }
    const repBtn = e.target.closest('[data-pd-repair]')
    if (repBtn) { repairStashItem(Number(repBtn.dataset.pdRepair)); return }
    const fBtn = e.target.closest('[data-pd-forge]')
    if (fBtn) { forgeStashItem(Number(fBtn.dataset.pdForge)); return }
    const mhBtn = e.target.closest('[data-pd-merc-hire]')
    if (mhBtn) { hireMercenaryById(mhBtn.dataset.pdMercHire, Number(mhBtn.dataset.pdMercCost)); return }
    const mtBtn = e.target.closest('[data-pd-merc-toggle]')
    if (mtBtn) { toggleDeployMercenary(mtBtn.dataset.pdMercToggle); return }
    const lsBtn = e.target.closest('[data-learn-skill]')
    if (lsBtn) { learnHeroSkill(lsBtn.dataset.learnSkill, false); return }
    const eqBtn = e.target.closest('[data-equip-skill]')
    if (eqBtn) { equipHeroSkill(Number(eqBtn.dataset.equipSlot), eqBtn.dataset.equipSkill); return }
    const rgBtn = e.target.closest('[data-pd-refugee-gift]')
    if (rgBtn) { claimRefugeeGift(); return }
    const repStory = e.target.closest('[data-pd-story-replay]')
    if (repStory) { playStoryChapterBeat(repStory.dataset.pdStoryReplay, { markSeen: false }); return }
  })

  document.getElementById('pd-mob-tabs')?.addEventListener('click', (e) => {
    const sw = e.target.closest('[data-pd-switch]')
    if (sw) openPlotDrawer(sw.dataset.pdSwitch)
  })
  document.getElementById('mob-btn-menu-tr')?.addEventListener('click', openPauseModal)
  document.getElementById('mob-btn-bag-tr')?.addEventListener('click', () => {
    if (sceneMode === 'raid') invOpen && invTab === 'bag' ? closeInventory() : openInventory('bag')
  })
  document.getElementById('mob-camp-build')?.addEventListener('click', () => openPlotDrawer(selectedCampPlotId || 'hall'))
  document.getElementById('mob-camp-skills')?.addEventListener('click', () => openInventory('skills'))
  document.getElementById('mob-camp-stash')?.addEventListener('click', openStashModal)
  document.getElementById('mob-camp-market')?.addEventListener('click', () => enterBlackMarket(false))
  document.getElementById('mob-camp-menu')?.addEventListener('click', openPauseModal)
  document.getElementById('mob-camp-depart')?.addEventListener('click', () => openDepartModal())

  // Clean Single-Purpose Event Listeners for Camp HUD, Black Market HUD, Stash, Vendors & Settlement
  document.getElementById('btn-close-stash')?.addEventListener('click', closeStashModal)
  document.getElementById('btn-close-bm-vendor')?.addEventListener('click', closeBmVendorModal)
  document.getElementById('btn-chud-skills')?.addEventListener('click', () => openInventory('skills'))
  document.getElementById('btn-chud-manage')?.addEventListener('click', openStashModal)
  document.getElementById('btn-chud-blackmarket')?.addEventListener('click', () => enterBlackMarket(false))
  document.getElementById('btn-chud-depart')?.addEventListener('click', () => openDepartModal())
  document.getElementById('btn-chud-menu')?.addEventListener('click', openPauseModal)
  document.getElementById('btn-bm-back')?.addEventListener('click', () => enterStrongholdCamp(null, false))
  document.getElementById('btn-bm-menu')?.addEventListener('click', openPauseModal)
  document.getElementById('btn-bm-stash')?.addEventListener('click', openStashModal)

  document.getElementById('rr-foot')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-rr-act]')
    if (!btn) return
    const act = btn.dataset.rrAct
    closeRaidResultModal()
    if (act === 'blackmarket') enterBlackMarket(false)
    else setTimeout(() => flushPendingStoryBeats(), 220)
  })

  // 3D Facility & Black-Market Vendor Floating Pins Click Handler!
  campPinLayerEl?.addEventListener('click', (e) => {
    if (titleOpen) return
    if (sceneMode === 'blackmarket') {
      if (e.target.closest('[data-bm-return]')) { enterStrongholdCamp(null, false); return }
      const vPin = e.target.closest('[data-bm-vendor]')
      if (vPin) { openBmVendorModal(vPin.dataset.bmVendor); return }
      return
    }
    if (sceneMode !== 'camp') return
    const ptEl = e.target.closest('[data-portal-id]')
    if (ptEl) {
      if (ptEl.dataset.portalId === 'blackmarket') enterBlackMarket(false)
      return
    }
    const openEl = e.target.closest('[data-fac-open]')
    if (openEl) {
      selectedCampPlotId = openEl.dataset.facOpen
      openPlotDrawer(openEl.dataset.facOpen)
      return
    }
    const pinEl = e.target.closest('[data-fac-id]')
    if (!pinEl) return
    const id = pinEl.dataset.facId
    if (selectedCampPlotId === id) {
      openPlotDrawer(id)
    } else {
      selectedCampPlotId = id
      campFocusPlotId = id
      if (audio.playUiClick) audio.playUiClick()
      renderCampHomesteadDock()
    }
  })

  document.getElementById('camp-dock-bld')?.addEventListener('click', (e) => {
    const upBtn = e.target.closest('[data-dock-upgrade]')
    if (upBtn) { upgradeCampBuilding(upBtn.dataset.dockUpgrade); return }
    const drBtn = e.target.closest('[data-dock-drawer]')
    if (drBtn) { openPlotDrawer(drBtn.dataset.dockDrawer); return }
  })
  document.getElementById('camp-dock-mercs')?.addEventListener('click', (e) => {
    if (e.target.closest('[data-dock-open-hall]')) {
      selectedCampPlotId = 'hall'; campFocusPlotId = 'hall'
      openPlotDrawer('hall')
      return
    }
    const slot = e.target.closest('[data-dock-merc]')
    if (!slot) return
    const mId = slot.dataset.dockMerc
    const m = MERCENARIES.find((x) => x.id === mId)
    if (!m) return
    if (save.hiredMercs.includes(mId)) {
      toggleDeployMercenary(mId)
    } else {
      const cost = Math.max(40, Math.round(m.hireCost * BALANCE.economy.mercHireCostMult))
      if ((save.camp.hall || 0) < 1) {
        selectedCampPlotId = 'hall'; campFocusPlotId = 'hall'; renderCampHomesteadDock()
        showToast('请先兴建【聚义忠义堂 Lv.1】即可招募梁山好汉！', 3.0)
      } else {
        hireMercenaryById(mId, cost)
      }
    }
  })

  document.getElementById('stash-grid')?.addEventListener('click', (e) => {
    const cell = e.target.closest('[data-stash-idx]')
    if (!cell) return
    const idx = Number(cell.dataset.stashIdx)
    const inst = save.stash[idx]
    if (!inst) return
    selectedStashIdx = idx
    if (inst.damaged) {
      renderStashModal()
      return
    }
    const def = getItemDef(inst)
    if (def && def.type !== 'treasure') {
      const pos = carryFromStash.indexOf(inst.uid)
      if (pos >= 0) carryFromStash.splice(pos, 1)
      else carryFromStash.push(inst.uid)
      audio.playSearchTick()
    }
    renderStashModal()
  })
  document.getElementById('stash-inspect')?.addEventListener('click', (e) => {
    const repBtn = e.target.closest('[data-stash-repair]')
    if (repBtn) { repairStashItem(Number(repBtn.dataset.stashRepair)); return }
    const togBtn = e.target.closest('[data-stash-toggle]')
    if (togBtn) {
      const idx = Number(togBtn.dataset.stashToggle), inst = save.stash[idx]
      if (!inst || inst.damaged) return
      const pos = carryFromStash.indexOf(inst.uid)
      if (pos >= 0) carryFromStash.splice(pos, 1)
      else carryFromStash.push(inst.uid)
      audio.playSearchTick()
      renderStashModal()
    }
  })
  document.getElementById('stash-grid')?.addEventListener('mouseover', (e) => {
    const cell = e.target.closest('[data-stash-idx]')
    if (!cell) return
    const it = save.stash[Number(cell.dataset.stashIdx)]
    if (!it) return
    const d = getItemDef(it)
    const hint = it.damaged ? '已破损 · 点击选中后可修缮' : d.type === 'treasure' ? '奇珍重宝 · 赴东坡黑市寻朱贵销赃' : '左键勾选/取消出征带出'
    showItemTooltip(d, cell, hint)
  })
  document.getElementById('stash-grid')?.addEventListener('mouseout', (e) => { if (e.target.closest('[data-stash-idx]')) hideTooltip() })

  // Black Market Vendor Buy & Fence Sell Handlers
  document.getElementById('bm-vendor-body')?.addEventListener('click', (e) => {
    const sellAllBtn = e.target.closest('[data-bm-sell-all-treasures]')
    if (sellAllBtn) {
      const sellMult = getBlackMarketSellMult()
      let count = 0, total = 0
      const kept = []
      for (const it of save.stash) {
        const d = getItemDef(it)
        if (d && d.type === 'treasure') {
          total += Math.max(5, Math.round(d.value * sellMult)) * (it.qty || 1)
          count++
          const p = carryFromStash.indexOf(it.uid); if (p >= 0) carryFromStash.splice(p, 1)
        } else kept.push(it)
      }
      if (count === 0) return
      save.stash = kept
      save.totalSilver += total
      persistSave(save); audio.playChime(587.33)
      showToast(`朱贵估价收下 ${count} 件奇珍，进账 +${total} 纹银！`, 3.2)
      renderBmVendorModal(); syncHudForSceneMode()
      return
    }
    const sellBtn = e.target.closest('[data-bm-sell]')
    if (sellBtn) {
      const idx = Number(sellBtn.dataset.bmSell), inst = save.stash[idx]
      if (!inst) return
      const d = getItemDef(inst), q = inst.qty || 1
      const price = Math.max(5, Math.round(d.value * getBlackMarketSellMult())) * q
      save.stash.splice(idx, 1)
      const p = carryFromStash.indexOf(inst.uid); if (p >= 0) carryFromStash.splice(p, 1)
      save.totalSilver += price
      persistSave(save); audio.playLoot()
      showToast(`销赃【${d.name}${q > 1 ? `×${q}` : ''}】得 +${price} 纹银`)
      renderBmVendorModal(); syncHudForSceneMode()
      return
    }
    const buyRow = e.target.closest('[data-bm-buy]')
    if (buyRow) {
      const id = buyRow.dataset.bmBuy, price = Number(buyRow.dataset.bmPrice), d = ITEMS[id]
      if (save.totalSilver < price) { showToast('纹银不足'); return }
      if (d.type === 'material') {
        save.totalSilver -= price
        save.mats[d.matKey] = (save.mats[d.matKey] || 0) + 1
        persistSave(save); audio.playLoot()
        showToast(`购入【${d.name}】×1，已直入梁山建材库！`)
        renderBmVendorModal(); syncHudForSceneMode()
        return
      }
      const added = pushItemToStash(createItemInstance(id, 0, 1), { allowOverflow: false })
      if (!added) { showToast(`梁山私库已满（上限 ${getMaxStashCap()} 件）`); return }
      save.totalSilver -= price
      if (!carryFromStash.includes(added.uid)) carryFromStash.push(added.uid)
      persistSave(save); audio.playLoot()
      showToast(`购入【${d.name}】，已入梁山私库并勾选随身带出！`)
      renderBmVendorModal(); syncHudForSceneMode()
    }
  })
  document.getElementById('bm-vendor-body')?.addEventListener('mouseover', (e) => {
    const row = e.target.closest('[data-tip-item]')
    if (row && ITEMS[row.dataset.tipItem]) showItemTooltip(ITEMS[row.dataset.tipItem], row, '左键现银购入')
  })
  document.getElementById('bm-vendor-body')?.addEventListener('mouseout', (e) => { if (e.target.closest('[data-tip-item]')) hideTooltip() })
  document.getElementById('shop-buy-list')?.addEventListener('mouseover', (e) => {
    const row = e.target.closest('[data-tip-item]')
    if (row && ITEMS[row.dataset.tipItem]) showItemTooltip(ITEMS[row.dataset.tipItem], row, '现银购入 · 直入随身行囊')
  })
  document.getElementById('shop-buy-list')?.addEventListener('mouseout', (e) => { if (e.target.closest('[data-tip-item]')) hideTooltip() })

  // =========================================================================
  // SCENE 1: 120×120 WALKABLE 3D LIANGSHAN STRONGHOLD ('camp' MODE)
  // =========================================================================
  function claimRefugeeGift() {
    if (!save.refugeeGiftPending) {
      showToast('百姓心意已领，下次踏雪凯旋归寨后将再备热粥与谢礼！', 2.4)
      return false
    }
    const lv = Math.max(1, save.camp?.refugee || 1)
    save.refugeeGiftPending = false
    let msg = ''
    if (lv >= 3) {
      save.totalSilver += 100
      const pool = ['sleepWine', 'signalArrow', 'ironKey', 'fireBomb']
      const pick = pool[Math.floor(Math.random() * pool.length)]
      pushItemToStash(createItemInstance(pick), { allowOverflow: true })
      msg = `护民义仓百姓感恩奉上 +100 纹银与破局奇物【${ITEMS[pick].name}】（已入梁山私库）！`
    } else if (lv >= 2) {
      save.totalSilver += 65
      save.mats.timber += 1
      pushItemToStash(createItemInstance('bandage'), { allowOverflow: true })
      msg = '暖棚粥坊百姓感念恩情，凑出 +65 纹银、杉木 +1 与【止血麻布】（已入私库）！'
    } else {
      save.totalSilver += 35
      pushItemToStash(createItemInstance('bing'), { allowOverflow: true })
      msg = '难民营百姓捧来刚蒸好的【热炊饼】与 +35 纹银碎钱谢恩！'
    }
    persistSave(save)
    audio.playChime(659.25)
    showToast(msg, 3.6)
    if (activePlotDrawer) renderPlotDrawer()
    if (stashModalOpen) renderStashModal()
    syncHudForSceneMode()
    return true
  }

  function syncCampRefugees() {
    if (sceneMode !== 'camp' || !scene) return
    for (const v of campRefugees) scene.remove(v.rig.root)
    campRefugees = []
    const rPlot = CAMP_WORLD.plots.find((p) => p.id === 'refugee')
    if (!rPlot) return
    const visCount = Math.min(6, Math.max(3, Math.ceil((save.refugeeCount || 3) * 0.55) + 1))
    for (let i = 0; i < visCount; i++) {
      campRefugees.push(new CampRefugeeVillager(scene, globalUniforms, i, rPlot.x, rPlot.z, getCampTerrainHeight))
    }
  }

  function syncCampResidents() {
    if (sceneMode !== 'camp' || !scene) return
    for (const r of campResidents) scene.remove(r.rig.root)
    campResidents = []
    save.hiredMercs.forEach((mId, idx) => {
      const mSpec = MERCENARIES.find((m) => m.id === mId)
      if (!mSpec) return
      campResidents.push(new CampMercenaryWanderer(scene, globalUniforms, mSpec, idx, getCampTerrainHeight))
    })
    syncCampRefugees()
  }

  function buildCampBackdropOnly() {
    campDlgNpc = null
    scene = new THREE.Scene()
    world = buildStrongholdWorld(scene, globalUniforms, textures, save.camp)
    effects = new EffectsSystem(scene, globalUniforms)
    effects.setHearths(world.hearths)
    if (skillMgr) skillMgr.clearAll()
    skillMgr = new SkillManager(scene, globalUniforms, effects, audio)
    arrowSys = new ArrowSystem(scene, globalUniforms, effects, audio)
    hero = new HeroController(scene, globalUniforms, effects, audio)
    hero.spawnAt(CAMP_WORLD.spawn.x, CAMP_WORLD.spawn.z, getCampTerrainHeight)
    hero.facing = Math.PI
    const bestW = save.stash.find((x) => getItemDef(x)?.type === 'weapon') || createItemInstance('staff')
    const bestA = save.stash.find((x) => getItemDef(x)?.type === 'armor') || createItemInstance('clothArmor')
    const bestP = save.stash.find((x) => getItemDef(x)?.type === 'backpack') || createItemInstance('sackPack')
    equip = { weapon: bestW, armor: bestA, backpack: bestP }
    bag = new Array(getBagCapacity()).fill(null)
    syncHeroGear()
    syncCampResidents()
    stealthToggle = false; moodOverride = null
    targetMood = WINTER_MOODS.autumnDusk
    lerpMood(liveMood, WINTER_MOODS.autumnDusk, 1.0)
    camYaw = Math.PI * 0.16; camPitch = 0.54; camZoom = 13.8
    camTarget.set(0.5, getCampTerrainHeight(0, 0) + 1.2, 1.5)
  }

  function enterStrongholdCamp(raidReport = null, skipLegacyTitle = false) {
    sceneMode = 'camp'
    setHeldCursor(null)
    closePlotDrawer(); closeStashModal(); closeBmVendorModal(); closeDepartModal()
    closeInventory(); closeLiveLoot(); closeEncounterDock(); closeVaultModal(); closeShopModal()
    mapUI.toggleFullMap(false)
    extractBanner.classList.remove('show')
    wantedBarEl.classList.remove('show')
    securityBarEl.classList.remove('show')
    extracting = null; pendingShopAlarm = null; alertedShops.clear()
    wantedStars = 0; enemies = []; allies = []; encounters = []

    buildCampBackdropOnly()
    selectedCampPlotId = (save.camp?.hall || 0) === 0 ? 'hall' : 'smith'
    campFocusPlotId = null
    camYaw = Math.PI * 0.08; camPitch = 0.68; camZoom = 24.5
    camTarget.set(0, getCampTerrainHeight(0, 0) + 1.25, 0)

    syncHudForSceneMode()
    if (raidReport && typeof raidReport === 'object') {
      openRaidResultModal(raidReport)
    } else {
      closeRaidResultModal()
    }
  }

  function buildBlackMarketScene() {
    campDlgNpc = null
    scene = new THREE.Scene()
    world = buildBlackMarketWorld(scene, globalUniforms, textures)
    effects = new EffectsSystem(scene, globalUniforms)
    effects.setHearths(world.hearths)
    if (skillMgr) skillMgr.clearAll()
    skillMgr = new SkillManager(scene, globalUniforms, effects, audio)
    arrowSys = new ArrowSystem(scene, globalUniforms, effects, audio)
    hero = new HeroController(scene, globalUniforms, effects, audio)
    hero.spawnAt(BLACK_MARKET_WORLD.spawn.x, BLACK_MARKET_WORLD.spawn.z, getBlackMarketTerrainHeight)
    hero.facing = Math.PI
    const bestW = save.stash.find((x) => !x.damaged && getItemDef(x)?.type === 'weapon') || createItemInstance('staff')
    const bestA = save.stash.find((x) => !x.damaged && getItemDef(x)?.type === 'armor') || createItemInstance('clothArmor')
    const bestP = save.stash.find((x) => !x.damaged && getItemDef(x)?.type === 'backpack') || createItemInstance('sackPack')
    equip = { weapon: bestW, armor: bestA, backpack: bestP }
    bag = new Array(getBagCapacity()).fill(null)
    syncHeroGear()
    campResidents = []; campRefugees = []
    stealthToggle = false; moodOverride = null
    targetMood = WINTER_MOODS.snowTwilight
    lerpMood(liveMood, WINTER_MOODS.snowTwilight, 1.0)
    camYaw = Math.PI * 0.04; camPitch = 0.58; camZoom = 23.0
    camTarget.set(0, getBlackMarketTerrainHeight(0, -4.5) + 1.25, -4.5)
  }

  function enterBlackMarket(skipTransition = false) {
    audio.unlock()
    closePlotDrawer(); closeStashModal(); closeDepartModal(); closeRaidResultModal()
    closePauseModal(); closeSaveModal(); closeGuideModal(); closeBmVendorModal()
    const doEnter = () => {
      sceneMode = 'blackmarket'
      setHeldCursor(null)
      mapUI.toggleFullMap(false)
      extractBanner.classList.remove('show')
      wantedBarEl.classList.remove('show')
      securityBarEl.classList.remove('show')
      extracting = null; pendingShopAlarm = null; alertedShops.clear()
      wantedStars = 0; enemies = []; allies = []; encounters = []
      buildBlackMarketScene()
      syncHudForSceneMode()
      showToast(mobileCtrl?.isEnabled() ? '已至【梁山鬼市 · 暗坊】· 走近摊主或点摊位名交易' : '已至【梁山鬼市 · 暗坊】· 走近摊主按 [E] 或点飞签交易', 2.6)
    }
    if (skipTransition) doEnter()
    else runSceneTransition('梁山鬼市', '东坡雪夜暗坊', doEnter)
  }

  // =========================================================================
  // FULL-BLEED NORTHERN SONG GRAND MAP MODAL (极简低密度画卷 · 单浮卡)
  // =========================================================================
  const departModalEl = document.getElementById('depart-modal')
  const convoyPillEl = document.getElementById('convoy-pill')
  const convoyStatusTxtEl = document.getElementById('convoy-status-txt')
  let activeCampaignNodeId = 'cangzhou'
  let campaignMapRenderer = null

  function ensureCampaignMapRenderer() {
    if (campaignMapRenderer) return campaignMapRenderer
    const canvas = document.getElementById('campaign-map-canvas')
    if (!canvas) return null
    campaignMapRenderer = new CampaignWorldMapRenderer(canvas, (nodeId) => {
      selectCampaignNode(nodeId)
    })
    return campaignMapRenderer
  }

  function selectCampaignNode(nodeId) {
    const node = getCampaignNodeById(nodeId)
    activeCampaignNodeId = node.id
    if (node.kind === 'playable' && isMapUnlocked(node.mapId, save)) {
      save.selectedMapId = node.mapId
      persistSave(save, false)
    }
    if (audio.playUiClick) audio.playUiClick()
    renderDepartModal(true)
  }

  function renderDepartFloatCard(node, vision, animateSwap = false) {
    const cardEl = document.getElementById('cm-float-card')
    if (!cardEl) return
    cardEl.classList.toggle('is-vision', node.kind === 'vision')
    if (animateSwap) {
      cardEl.classList.remove('cm-swap')
      void cardEl.offsetWidth
      cardEl.classList.add('cm-swap')
    }

    const maxMerc = getMaxDeployableMercs(save.camp)
    const deployedNames = save.deployedMercs.slice(0, maxMerc).map((id) => MERCENARIES.find((m) => m.id === id)?.name).filter(Boolean)
    const allyNote = deployedNames.length ? `随行：${deployedNames.join('、')}` : '独行'

    if (node.kind === 'vision') {
      cardEl.innerHTML = `
        <div class="cm-fc-kicker"><span>终极愿景 · 替天行道</span><span class="cm-fc-tag">${vision.pct}%</span></div>
        <div class="cm-fc-title">${node.name}</div>
        <div class="cm-fc-brief">${node.brief}</div>
        <div class="cm-fc-acts">
          ${vision.acts.map((a) => `
            <div class="cm-fc-act-row${a.done ? ' done' : a.active ? ' active' : ''}">
              <span class="cm-fc-act-dot">${a.done ? '✓' : a.numeral}</span>
              <span>${a.title}</span>
            </div>
          `).join('')}
        </div>
        <div class="cm-fc-foot">
          <span style="font-size:11px;color:var(--ivory-muted)">选定关卡即可出征</span>
          <button class="ds-btn parch cm-fc-cta" data-cm-action="depart">出征 · ${getMapById(save.selectedMapId).shortName} ▸</button>
        </div>
      `
      return
    }

    if (node.kind === 'blackmarket') {
      const tCnt = save.stash.filter((x) => getItemDef(x)?.type === 'treasure').length
      cardEl.innerHTML = `
        <div class="cm-fc-kicker"><span>${node.tag}</span><span class="cm-fc-tag" style="color:#9ef5dc">安全交易区</span></div>
        <div class="cm-fc-title">${node.name}</div>
        <div class="cm-fc-brief">${node.brief}${tCnt > 0 ? ` 当前私库有 <b style="color:#f5d078">${tCnt} 件奇珍</b>待估价销赃。` : ''}</div>
        <div class="cm-fc-foot">
          <span style="font-size:11px;color:var(--ivory-muted)">紧邻主城东坡</span>
          <button class="ds-btn parch cm-fc-cta" data-cm-action="enterBlackMarket">赴黑市 ▸</button>
        </div>
      `
      return
    }

    if (node.kind === 'home') {
      const refCap = getRefugeeCapacity(save.camp)
      cardEl.innerHTML = `
        <div class="cm-fc-kicker"><span>${node.tag}</span><span class="cm-fc-tag">建制 ${vision.totalCampLv}/${vision.campCap}</span></div>
        <div class="cm-fc-title">${node.name}</div>
        <div class="cm-fc-brief">${node.brief} 流民 <b style="color:#8bf2b0">${save.refugeeCount || 3}/${refCap}</b> · 好汉 <b style="color:#9ad8fc">${save.hiredMercs.length}/${MERCENARIES.length}</b>。</div>
        <div class="cm-fc-foot">
          <span style="font-size:11px;color:var(--ivory-muted)">主城聚义大寨</span>
          <button class="ds-btn cm-fc-cta" data-cm-action="close">返回山寨</button>
        </div>
      `
      return
    }

    if (node.kind === 'faction') {
      const ch = node.chapterId ? getStoryChapterById(node.chapterId) : null
      const allied = ch ? isStoryChapterUnlocked(ch, save) : false
      const mercNames = (ch?.unlockedMercIds || []).map((id) => {
        const m = MERCENARIES.find((x) => x.id === id)
        return m ? `${m.title}·${m.name}` : id
      }).join('、')
      cardEl.innerHTML = `
        <div class="cm-fc-kicker">
          <span>${node.tag}</span>
          <span class="cm-fc-tag${allied ? '' : ' locked'}" style="${allied ? 'color:#ffdf88' : ''}">${allied ? '已会盟 · 可招揽' : '尚未会盟'}</span>
        </div>
        <div class="cm-fc-title">${node.name}</div>
        <div class="cm-fc-brief">${highlightText(node.brief, 'dark')}</div>
        <div class="cm-story-pill"><span>势力名录：${mercNames}</span></div>
        <div class="cm-fc-foot">
          <span style="font-size:11px;color:var(--ivory-dim)">${allied ? '已入聚义厅名册' : (ch?.unlockHint || '推进战局解锁')}</span>
          ${allied
            ? '<button class="ds-btn parch cm-fc-cta" data-cm-action="openHall">赴聚义厅礼请 ▸</button>'
            : `<button class="ds-btn parch cm-fc-cta" data-cm-action="departCangzhou">先破沧州 ▸</button>`}
        </div>
      `
      return
    }

    if (node.kind === 'frontier') {
      cardEl.innerHTML = `
        <div class="cm-fc-kicker"><span>${node.tag}</span><span class="cm-fc-tag fog">黑雾封锁</span></div>
        <div class="cm-fc-title">${node.name}</div>
        <div class="cm-fc-brief">${highlightText(node.brief, 'dark')}</div>
        <div class="cm-fc-foot">
          <button class="cm-fc-sublink" data-cm-action="openVision">查看愿景</button>
          <button class="ds-btn parch cm-fc-cta" data-cm-action="depart">出征 · ${getMapById(save.selectedMapId).shortName} ▸</button>
        </div>
      `
      return
    }

    const m = STAGE_MAPS[node.mapId]
    const unlocked = isMapUnlocked(m.id, save)
    const multTxt = m.isTutorial ? (save.tutorialDone ? '已通关 · 可重温' : '首通赏 150 银 + 建材') : `×${m.lootMult.toFixed(2).replace(/\.00$/, '.0')}`
    const maxBank = Math.max(0, save.totalSilver || 0)
    if (m.isTutorial && carrySilver > maxBank) carrySilver = 0
    carrySilver = Math.max(0, Math.min(maxBank, carrySilver))
    const leftBank = maxBank - carrySilver
    const presets = [
      { label: '0', val: 0 },
      { label: '100', val: Math.min(100, maxBank) },
      { label: '250', val: Math.min(250, maxBank) },
      { label: '全带', val: maxBank },
    ]
    const silverRowHtml = unlocked && !m.isTutorial ? `
      <div class="cm-silver-row">
        <div class="cm-silver-hdr">
          <span>随身盘缠 <b>${carrySilver} 银</b></span>
          <span class="cm-silver-risk">寨库留 ${leftBank} · 阵亡遗落</span>
        </div>
        <div class="cm-silver-pills">
          <button class="cm-sp-btn" data-cm-silver-delta="-50">−50</button>
          ${presets.map((p) => `<button class="cm-sp-btn${carrySilver === p.val ? ' active' : ''}" data-cm-silver="${p.val}">${p.label}</button>`).join('')}
          <button class="cm-sp-btn" data-cm-silver-delta="50">+50</button>
        </div>
      </div>
    ` : ''
    const nextFactionPreview = m.id === 'cangzhou'
      ? '攻克推进：解锁【二龙山义军】鲁智深 · 武松 · 花荣'
      : m.id === 'daming'
        ? '攻克推进：解锁【河北名宿】玉麒麟 卢俊义 · 黑旋风 李逵'
        : m.id === 'huangnigang'
          ? '攻克推进：解锁【天罡星宿】入云龙 公孙胜'
          : ''
    const isMapDone = Array.isArray(save.clearedMaps) && save.clearedMaps.includes(m.id)
    const storyPreviewHtml = nextFactionPreview
      ? `<div class="cm-story-pill" style="${isMapDone ? 'border-color:rgba(114,232,190,0.55);color:#9bf5d8' : ''}">${isMapDone ? '✓ 已攻克 · ' : '✦ '}${nextFactionPreview}</div>`
      : ''
    cardEl.innerHTML = `
      <div class="cm-fc-kicker">
        <span>${node.tag} · ${m.threatLabel}</span>
        <span class="cm-fc-tag${unlocked ? '' : ' locked'}"${m.isTutorial ? ' style="color:#96f5da"' : ''}>${unlocked ? (m.isTutorial ? multTxt : `宝货 ${multTxt}`) : `忠义堂 Lv.${m.unlockHallLv} 解锁`}</span>
      </div>
      <div class="cm-fc-title">${m.name}</div>
      <div class="cm-fc-brief">${highlightText(node.brief, 'dark')}</div>
      ${storyPreviewHtml}
      ${silverRowHtml}
      <div class="cm-fc-foot">
        <span style="font-size:11.5px;color:var(--ivory-dim)">${m.isTutorial ? '紧凑小图 · 零风险演武' : allyNote}</span>
        ${unlocked
          ? `<button class="ds-btn parch cm-fc-cta" data-cm-action="depart">${m.isTutorial ? '进入演武 ▸' : '出征 ▸'}</button>`
          : `<button class="ds-btn cm-fc-cta" data-cm-action="close">返寨建堂</button>`}
      </div>
    `
  }

  function renderDepartModal(animateSwap = false) {
    if (!departModalEl) return
    if (!isMapUnlocked(save.selectedMapId, save)) save.selectedMapId = 'cangzhou'

    const vision = computeGrandVision(save)
    const fillEl = document.getElementById('cm-crest-fill')
    const pctEl = document.getElementById('cm-crest-pct')
    if (fillEl) fillEl.style.width = `${vision.pct}%`
    if (pctEl) pctEl.textContent = `${vision.pct}%`
    const visBtn = document.getElementById('btn-cm-vision')
    if (visBtn) visBtn.classList.toggle('active', activeCampaignNodeId === 'bianliang')

    const activeNode = getCampaignNodeById(activeCampaignNodeId)
    renderDepartFloatCard(activeNode, vision, animateSwap)

    const mapRenderer = ensureCampaignMapRenderer()
    if (mapRenderer) mapRenderer.setState(save, activeCampaignNodeId)
  }

  function openDepartModal(focusNodeId = null) {
    if (sceneMode !== 'camp') return
    closePlotDrawer(); closeStashModal(); closeRaidResultModal(); closeSaveModal(); closeGuideModal(); closeKeybindsModal()
    departModalOpen = true
    if (!isMapUnlocked(save.selectedMapId, save)) save.selectedMapId = 'cangzhou'
    activeCampaignNodeId = (typeof focusNodeId === 'string' && focusNodeId) ? focusNodeId : (save.selectedMapId || 'cangzhou')
    const focusedNode = getCampaignNodeById(activeCampaignNodeId)
    if (focusedNode?.kind === 'playable' && isMapUnlocked(focusedNode.mapId, save)) {
      save.selectedMapId = focusedNode.mapId
    }
    departModalEl?.classList.add('open')
    if (audio.playScrollOpen) audio.playScrollOpen()
    renderDepartModal(true)
    ensureCampaignMapRenderer()?.start()
    syncHudForSceneMode()
  }

  function closeDepartModal() {
    if (!departModalOpen) return
    departModalOpen = false
    departModalEl?.classList.remove('open')
    campaignMapRenderer?.stop()
    syncHudForSceneMode()
  }

  document.getElementById('btn-cm-vision')?.addEventListener('click', () => {
    selectCampaignNode('bianliang')
  })
  document.getElementById('cm-float-card')?.addEventListener('click', (e) => {
    const sBtn = e.target.closest('[data-cm-silver]')
    if (sBtn) {
      carrySilver = Math.max(0, Math.min(save.totalSilver || 0, Number(sBtn.dataset.cmSilver) || 0))
      renderDepartModal(false)
      return
    }
    const dBtn = e.target.closest('[data-cm-silver-delta]')
    if (dBtn) {
      carrySilver = Math.max(0, Math.min(save.totalSilver || 0, carrySilver + (Number(dBtn.dataset.cmSilverDelta) || 0)))
      renderDepartModal(false)
      return
    }
    const act = e.target.closest('[data-cm-action]')
    if (!act) return
    const type = act.dataset.cmAction
    if (type === 'close') {
      closeDepartModal()
    } else if (type === 'enterBlackMarket') {
      closeDepartModal(); enterBlackMarket(false)
    } else if (type === 'openHall') {
      closeDepartModal(); openPlotDrawer('hall')
    } else if (type === 'departCangzhou') {
      save.selectedMapId = 'cangzhou'
      closeDepartModal()
      startRaid(false, 'cangzhou')
    } else if (type === 'openVision') {
      selectCampaignNode('bianliang')
    } else if (type === 'depart') {
      const targetId = isMapUnlocked(save.selectedMapId, save) ? save.selectedMapId : 'cangzhou'
      closeDepartModal()
      startRaid(false, targetId)
    }
  })
  document.getElementById('btn-close-depart')?.addEventListener('click', closeDepartModal)

  function handleConvoyEvent(ev) {
    if (ev === 'resting') {
      showToast('生辰纲镖队已入松林草亭歇脚！趁此刻下【蒙汗药酒】可一网打尽！', 4.2)
      audio.playDrumPulse()
    } else if (ev === 'poisoned') {
      audio.playChime(659.25)
      audio.playChime(880.0)
      mapUI.spawnFloatingText(hero.pos, '智取生辰纲!', '#f5cf64')
      showCeremonyBanner({
        seal: '智',
        title: '智取生辰纲',
        sub: '杨志全队饮药倒地 · 三辆宝车已无声解锁',
        tone: 'jade',
        durationMs: 2200,
      })
      showToast('【智取生辰纲】杨志全队饮药昏倒！三辆宝车已无声解锁，速夺【十万贯金匣】！', 5.0)
    } else if (ev === 'ambush') {
      audio.playDrumPulse()
      addWanted(2, '黄泥冈硬劫生辰纲')
      showToast('【硬劫生辰纲】镖车受创停滞！三辆宝车已解锁，禁军增援正在合围！', 4.4)
    } else if (ev === 'departing') {
      showToast('生辰纲镖队起程继续东行，拦截窗口即将关闭！', 3.4)
    } else if (ev === 'escaped') {
      showToast('生辰纲镖队已冲出黄泥冈东道！可搜刮军营/哨卡秘库后撤离。', 4.0)
    }
  }

  function laceWineStand() {
    if (!world || !world.wineStand) return false
    if (world.wineStand.laced) {
      showToast('白胜酒担已下蒙汗药酒，静候生辰纲镖队入亭！', 2.6)
      return true
    }
    const found = findCarryItemById('sleepWine')
    if (!found) {
      showToast('需携带 1 坛【蒙汗药酒】（南坡伏击哨木箱或白胜处可免费领取）！', 3.4)
      return false
    }
    consumeOneFromArr(found.arr, found.idx)
    renderBottomBar()
    world.wineStand.laced = true
    audio.playChime(659.25)
    effects.spawnShockRing(world.wineStand.x, world.wineStand.y + 0.8, world.wineStand.z, '#b57ae0', 16, 4.4)
    mapUI.spawnFloatingText(new THREE.Vector3(world.wineStand.x, world.wineStand.y + 1.2, world.wineStand.z), '蒙汗药酒已下!', '#d29bf2')
    if (world.convoy && world.convoy.state === 'resting') {
      world.convoy.triggerPoison(enemies, { onConvoyEvent: handleConvoyEvent })
    } else {
      showToast('已向【白胜酒担】暗下蒙汗药酒！待杨志镖队行至草亭即全员放倒！', 4.0)
    }
    return true
  }

  // =========================================================================
  // SCENE 2: 3-STAGE THEMATIC EXTRACTION RAID ('raid' MODE)
  // =========================================================================
  function buildNewRaidScene(seedVal, mapId = null) {
    sceneMode = 'raid'
    campResidents = []
    campRefugees = []
    raidRescuedRefugees = 0
    activeMapDef = getMapById(mapId || save.selectedMapId || 'cangzhou')
    save.selectedMapId = activeMapDef.id
    scene = new THREE.Scene()
    world = buildMapWorld(activeMapDef.id, scene, globalUniforms, textures, seedVal)
    mapUI.setActiveMap(activeMapDef)
    const hFn = world.getTerrainHeight || getTerrainHeight

    effects = new EffectsSystem(scene, globalUniforms)
    effects.setHearths(world.hearths)
    if (skillMgr) skillMgr.clearAll()
    skillMgr = new SkillManager(scene, globalUniforms, effects, audio)
    arrowSys = new ArrowSystem(scene, globalUniforms, effects, audio)

    hero = new HeroController(scene, globalUniforms, effects, audio)
    hero.spawnAt(activeMapDef.playerSpawn.x, activeMapDef.playerSpawn.z, hFn)
    hero.facing = Math.PI * 0.92

    const clinicLv = Math.min(5, save.camp?.clinic || 0)
    const refugeeLv = Math.max(1, Math.min(5, save.camp?.refugee || 1))
    const smithLv = Math.min(5, save.camp?.smith || 0)
    hero.maxHp = BALANCE.hero.baseMaxHp + ([0, 12, 26, 42, 62, 85][clinicLv] || 0) + ([0, 0, 0, 14, 26, 40][refugeeLv] || 0)
    hero.hp = hero.maxHp
    if (refugeeLv >= 2) hero.warmth = 100
    if (smithLv >= 3) {
      const dmgB = smithLv >= 5 ? 1.14 : 1.06
      hero.activeBuff = { id: 'smithEdge', name: smithLv >= 5 ? '神兵极锋' : '神兵锋锐', duration: 90, remaining: 90, dmgMult: dmgB, speedMult: 1.04 }
    }
    prevHp = hero.hp; prevWarmth = hero.warmth

    let specs = world.enemySpecs
    if (!specs) {
      const sk = WORLD.silkHouseCenter
      const tvt = WORLD.taxVaultCenter
      const tv = WORLD.tavernCenter
      const silkZone = world.shopZones.find((z) => z.shopId === 'shop_silk')
      const taxZone = world.shopZones.find((z) => z.shopId === 'shop_tax')

      // 35 Dense Patrols + Dedicated In-Store Security + Lethal High-Risk Garrisons (Map 1 Cangzhou)
      specs = [
        // South Outskirts, Crossroad Ambush & Granary Bandits (clean readable triangular patrol lanes!)
        { id: 'e_b1', name: '雪夜剪径贼', tier: 'bandit', faction: 'bandit', x: -10, z: 66, patrol: [[-10, 66], [0, 58], [-15, 56]] },
        { id: 'e_b1b', name: '南道伏弩贼', tier: 'archer', faction: 'bandit', x: 12, z: 58, patrol: [[12, 58], [18, 50], [8, 50]] },
        { id: 'e_b2', name: '草料场盗匪', tier: 'bandit', faction: 'bandit', x: 38, z: 68, patrol: [[38, 68], [52, 62], [44, 80]] },
        { id: 'e_b3', name: '草垛绿林贼', tier: 'bandit', faction: 'bandit', x: 58, z: 72, patrol: [[58, 72], [52, 82], [62, 64]] },
        { id: 'e_b4', name: '草料场恶棍头目', tier: 'soldier', faction: 'bandit', x: 46, z: 54, patrol: [[46, 54], [34, 50], [54, 58]] },
        // Central Convoy & Snow-Road Checkpoints
        { id: 'e_cb1', name: '劫车绿林匪', tier: 'bandit', faction: 'bandit', x: -8, z: 20, patrol: [[-8, 20], [-2, 16], [-10, 11]] },
        { id: 'e_cb2', name: '劫车绿林匪', tier: 'bandit', faction: 'bandit', x: -12, z: 12, patrol: [[-12, 12], [-4, 8], [-14, 18]] },
        { id: 'e_c1', name: '官军朴刀手', tier: 'soldier', faction: 'imperial', x: 10, z: 12, patrol: [[10, 12], [3, 16], [11, 5]] },
        { id: 'e_c2', name: '押纲精锐枪兵', tier: 'elite', faction: 'imperial', x: 6, z: 4, patrol: [[6, 4], [1, 11], [12, 8]] },
        { id: 'e_c3', name: '押纲连弩护卫', tier: 'archer', faction: 'imperial', x: 16, z: 16, patrol: [[16, 16], [12, 24], [20, 8]] },
        { id: 'e_c4', name: '林间巡雪哨兵', tier: 'soldier', faction: 'imperial', x: -24, z: 42, patrol: [[-24, 42], [-14, 34], [-28, 26]] },
        { id: 'e_c5', name: '密道石阶守卒', tier: 'elite', faction: 'imperial', x: -32, z: -6, patrol: [[-32, -6], [-26, 2], [-38, -12]] },
        // Tavern In-Store Bouncer + Outer Road Patrol
        { id: 'e_tv_sec', name: '酒肆看场护院', tier: 'soldier', faction: 'imperial', shopId: 'shop_tavern', neutralShopGuard: true, yOffset: 0.24, x: tv.x + 1.8, z: tv.z + 3.0, patrol: [[tv.x + 1.8, tv.z + 3.0], [tv.x - 0.8, tv.z + 3.2]] },
        { id: 'e_tv1', name: '官道巡哨兵', tier: 'soldier', faction: 'imperial', x: -46, z: 42, patrol: [[-46, 42], [-48, 26], [-42, 34]] },
        { id: 'e_tv2', name: '西道游巡弩手', tier: 'archer', faction: 'imperial', x: -58, z: 22, patrol: [[-58, 22], [-48, 18], [-62, 10]] },
        // Heist 1: 梁府绸缎当铺 (18.6×14.4)
        { id: 'e_sk_sec1', name: '当铺前堂护院', tier: 'soldier', faction: 'imperial', shopId: 'shop_silk', neutralShopGuard: true, restrictedZone: silkZone?.restrictedZone, yOffset: 0.24, x: sk.x + 1.4, z: sk.z + 4.4, patrol: [[sk.x + 1.4, sk.z + 4.4], [sk.x - 2.2, sk.z + 4.2], [sk.x + 3.2, sk.z + 2.4]] },
        { id: 'e_sk_sec2', name: '当铺内堂刀手', tier: 'elite', faction: 'imperial', shopId: 'shop_silk', neutralShopGuard: true, restrictedZone: silkZone?.restrictedZone, yOffset: 0.24, x: sk.x + 5.2, z: sk.z - 0.3, patrol: [[sk.x + 5.2, sk.z - 0.3], [sk.x + 5.2, sk.z - 3.6], [sk.x + 3.4, sk.z - 0.2]] },
        { id: 'e_sk_out1', name: '当铺门前巡丁', tier: 'soldier', faction: 'imperial', shopId: 'shop_silk', neutralShopGuard: true, x: sk.x - 5.2, z: sk.z + 10.2, patrol: [[sk.x - 5.2, sk.z + 10.2], [sk.x + 5.2, sk.z + 10.2]] },
        { id: 'e_sk_out2', name: '梁府弩手暗哨', tier: 'archer', faction: 'imperial', x: sk.x + 6.4, z: sk.z + 11.4, patrol: [[sk.x + 6.4, sk.z + 11.4], [sk.x - 2.0, sk.z + 12.2]] },
        { id: 'e_sk_back', name: '当铺后巷巡夜卒', tier: 'soldier', faction: 'imperial', x: sk.x - 2.0, z: sk.z - 11.2, patrol: [[sk.x - 2.0, sk.z - 11.2], [sk.x + 6.0, sk.z - 11.2]] },
        // Heist 2: 大名府官银税库 (19.4×15.0)
        { id: 'e_tx_sec1', name: '税库金瓜武士', tier: 'elite', faction: 'imperial', shopId: 'shop_tax', neutralShopGuard: true, restrictedZone: taxZone?.restrictedZone, yOffset: 0.24, x: tvt.x + 1.6, z: tvt.z + 4.6, patrol: [[tvt.x + 1.6, tvt.z + 4.6], [tvt.x - 2.6, tvt.z + 4.6], [tvt.x + 3.0, tvt.z + 2.0]] },
        { id: 'e_tx_sec2', name: '税库内堂弩卫', tier: 'archer', faction: 'imperial', shopId: 'shop_tax', neutralShopGuard: true, restrictedZone: taxZone?.restrictedZone, yOffset: 0.24, x: tvt.x + 5.4, z: tvt.z - 0.4, patrol: [[tvt.x + 5.4, tvt.z - 0.4], [tvt.x + 5.4, tvt.z - 3.8], [tvt.x + 3.6, tvt.z - 0.4]] },
        { id: 'e_tx_out1', name: '税库门前精锐', tier: 'elite', faction: 'imperial', shopId: 'shop_tax', neutralShopGuard: true, x: tvt.x - 5.0, z: tvt.z + 10.8, patrol: [[tvt.x - 5.0, tvt.z + 10.8], [tvt.x + 4.8, tvt.z + 10.8]] },
        { id: 'e_tx_out2', name: '税库东侧巡兵', tier: 'soldier', faction: 'imperial', x: tvt.x + 12.2, z: tvt.z + 1.0, patrol: [[tvt.x + 12.2, tvt.z + 1.0], [tvt.x + 12.2, tvt.z - 8.0]] },
        { id: 'e_tx_out3', name: '税库南路重弩卫', tier: 'archer', faction: 'imperial', x: tvt.x - 11.5, z: tvt.z + 12.5, patrol: [[tvt.x - 11.5, tvt.z + 12.5], [tvt.x - 2.0, tvt.z + 14.5]] },
        // Cold Pond & Ferry Approach Patrols
        { id: 'e_pd1', name: '寒潭巡逻兵', tier: 'soldier', faction: 'imperial', x: -56, z: -56, patrol: [[-56, -56], [-64, -48], [-54, -68]] },
        { id: 'e_pd2', name: '冰岸精锐枪手', tier: 'elite', faction: 'imperial', x: -78, z: -54, patrol: [[-78, -54], [-72, -46], [-82, -62]] },
        { id: 'e_pd3', name: '冰渡哨卡弩手', tier: 'archer', faction: 'imperial', x: -74, z: -72, patrol: [[-74, -72], [-84, -70], [-70, -64]] },
        // East Ridge & Beacon Approach Guards
        { id: 'e_er1', name: '东岭暗哨兵', tier: 'soldier', faction: 'imperial', x: 78, z: -14, patrol: [[78, -14], [84, -24], [74, -24]] },
        { id: 'e_er2', name: '东岭暗哨弩手', tier: 'archer', faction: 'imperial', x: 84, z: -26, patrol: [[84, -26], [78, -32], [86, -18]] },
        { id: 'e_er3', name: '东坡巡防精锐', tier: 'elite', faction: 'imperial', x: 64, z: -18, patrol: [[64, -18], [56, -28], [72, -26]] },
        // Heist 3: 风雪山神庙暗库
        { id: 'e_sh1', name: '庙前亲兵刀手', tier: 'elite', faction: 'imperial', x: 54, z: -56, patrol: [[54, -56], [66, -56], [60, -52]] },
        { id: 'e_sh2', name: '庙前亲兵弩手', tier: 'archer', faction: 'imperial', x: 66, z: -55, patrol: [[66, -55], [68, -62], [62, -53]] },
        { id: 'e_sh3', name: '庙东巡夜精兵', tier: 'elite', faction: 'imperial', x: 70, z: -66, patrol: [[70, -66], [70, -74], [64, -58]] },
        { id: 'e_boss', name: '陆虞候亲兵都头', tier: 'boss', faction: 'imperial', x: 60, z: -58, patrol: [[60, -58], [56, -59], [64, -59]] },
      ]
    }
    enemies = specs.map((s) => new EnemyAgent(scene, globalUniforms, effects, audio, { ...s, heightFn: hFn }))

    for (const shop of world.shopkeepers) shop.npcObj = buildShopkeeperNpc(scene, globalUniforms, shop, hFn)
    encounters = world.encounterSpecs ? world.encounterSpecs.map((e) => ({ ...e })) : createEncounters()
    for (const enc of encounters) enc.npcObj = buildEncounterNpc(scene, globalUniforms, enc, hFn)

    const maxMerc = getMaxDeployableMercs(save.camp)
    const hallLv = save.camp?.hall || 0
    const hallBoost = hallLv >= 5 ? 1.35 : hallLv >= 4 ? 1.26 : hallLv >= 3 ? 1.18 : 1.0
    allies = []
    save.deployedMercs.slice(0, maxMerc).forEach((mId, idx) => {
      const mSpec = MERCENARIES.find((m) => m.id === mId)
      if (!mSpec) return
      const al = new MercenaryAlly(scene, globalUniforms, effects, audio, mSpec, idx, hallBoost)
      al.spawnNear(activeMapDef.playerSpawn.x, activeMapDef.playerSpawn.z, hFn)
      allies.push(al)
    })

    // Scarce gritty starting belt: marked starterFreebie so untouched starter bread never clutters stash!
    const mkFree = (id, qty = 1) => {
      const it = createItemInstance(id, 0, qty)
      if (it) it.starterFreebie = true
      return it
    }
    equip = {
      weapon: createItemInstance('staff'),
      armor: createItemInstance('clothArmor'),
      backpack: createItemInstance('sackPack'),
    }
    belt = [
      mkFree('bing', refugeeLv >= 5 ? 3 : refugeeLv >= 1 ? 2 : 1),
      mkFree(clinicLv >= 5 ? 'elixir' : clinicLv >= 2 ? 'salve' : 'bandage', refugeeLv >= 2 && clinicLv < 2 ? 2 : 1),
      mkFree('lime', 1),
      (save.camp?.smith || 0) >= 2 ? mkFree('fireBomb', 1) : null,
    ]
    bag = new Array(getBagCapacity()).fill(null)
    secureSlots = new Array(getSecureCap()).fill(null)
    ferryFrozen = false
    blizzardSurgeNotified = false
    warned90s = false
    warned30s = false
    if (raidUrgentBannerEl) raidUrgentBannerEl.classList.remove('show')
    hunterTimer = BALANCE.raid.hunterIntervalSec || 145
    heavyHunterSpawned = false
    lastDisengageNoticeTime = -99
    // Deduct chosen carry-out silver from Stronghold Vault into live raid pocket! (Tutorial is zero-risk 0 silver!)
    raidBroughtSilver = activeMapDef.isTutorial ? 0 : Math.max(0, Math.min(save.totalSilver || 0, carrySilver))
    raidSilver = raidBroughtSilver
    if (raidBroughtSilver > 0) {
      save.totalSilver -= raidBroughtSilver
      persistSave(save)
    }
    tutorialStage = 0
    tutorialHealTipped = false
    tutorialPrevDodgeState = false
    announcedDangerZones = new Set()
    selectedBagIdx = -1
    selectedInvSource = 'bag'
    setHeldCursor(null)

    if (carryFromStash.length > 0) {
      const kept = []
      for (const st of save.stash) {
        if (carryFromStash.includes(st.uid) && !st.damaged) {
          const def = getItemDef(st)
          st.broughtFromStash = true
          st.starterFreebie = false
          if (def.type === 'weapon') equip.weapon = st
          else if (def.type === 'armor') equip.armor = st
          else if (def.type === 'backpack') { equip.backpack = st; ensureBagLength() }
          else if (!addItemToBag(st)) kept.push(st)
        } else kept.push(st)
      }
      save.stash = kept
      carryFromStash = []
      persistSave(save)
    }

    syncHeroGear()
    const refColdBonus = [0, 0, 0, 0.16, 0.28, 0.38][refugeeLv] || 0
    const clinicColdBonus = clinicLv >= 4 ? 0.12 : 0
    if (refColdBonus + clinicColdBonus > 0) hero.coldResist = Math.min(0.88, hero.coldResist + refColdBonus + clinicColdBonus)
    raidTime = 0; raidKills = 0; raidEncountersDone = 0
    wantedStars = 0; wantedWaveTimer = 14; wantedCooldownTimer = 0; wantedCombatEscCd = 0
    pendingShopAlarm = null; alertedShops.clear()
    updateWantedHUD(false); updateSecurityBanner()

    knownCodes = new Set()
    mapUI.trackedVaultIds.clear()
    mapUI.activeCodeNotes = world.codeNotes || []
    const tavernLv = activeMapDef.isTutorial ? 0 : Math.min(5, save.camp?.tavern || 0)
    const revealVaultCnt = [0, 1, 1, 2, 2, 3][tavernLv] || 0
    const allVaultOrder = activeMapDef.vaultOrder || ['silk', 'tax', 'shrine']
    for (let i = 0; i < Math.min(allVaultOrder.length, revealVaultCnt); i++) knownCodes.add(allVaultOrder[i])

    stealthToggle = false; liveLoot = null; extracting = null; moodOverride = null
    activeVault = null; activeShop = null
    mapUI.resetFog()
    if ((save.camp?.watchtower || 0) >= 3) {
      for (const p of activeMapDef.pois) if (p.isHeist) mapUI.discoveredPois.add(p.id)
    }
    const initMood = activeMapDef.moods[0] || WINTER_MOODS.autumnDusk
    targetMood = initMood
    lerpMood(liveMood, initMood, 1.0)
    if (convoyPillEl) convoyPillEl.classList.toggle('show', Boolean(world.convoy))
    camYaw = Math.PI * 0.22; camPitch = 0.62; camZoom = 11.4
    camTarget.set(hero.pos.x, hero.pos.y + 1.25, hero.pos.z)
    syncHudForSceneMode()
    if (activeMapDef.isTutorial) {
      if (world?.refreshTutorialDecals) world.refreshTutorialDecals(getTutorialKeyLabels())
      if (world?.setTutorialStageVisuals) world.setTutorialStageVisuals(0)
      mapUI.tutorialWorldSigns = world.tutorialSigns || []
      renderTutorialStrip()
      const k = getTutorialKeyLabels()
      const guide = getTutorialGuideNpc()
      guide?.say(
        k.isMobile
          ? '随我沿雪径演武！先去暖炉旁木箱点【搜刮】！'
          : `少侠随我沿雪径演武！先去暖炉旁木箱按 [${k.interact}] 搜刮！`,
        5.4, '#f6e4b4',
      )
    } else {
      mapUI.tutorialWorldSigns = []
      renderTutorialStrip()
    }
  }

  function startRaid(skipTransition = false, mapId = null) {
    audio.unlock()
    const targetMap = getMapById(mapId || save.selectedMapId || 'cangzhou')
    save.selectedMapId = targetMap.id
    const hallLvStart = save.camp?.hall || 0
    if (hallLvStart >= 3) { save.totalSilver += hallLvStart >= 5 ? 180 : 90 }
    save.raidCount = (save.raidCount || 0) + 1
    markGuideStep('departRaid')
    persistSave(save, false)
    closeCampOpeningDialogue()
    closeDepartModal(); closePlotDrawer(); closeStashModal(); closeBmVendorModal(); closeRaidResultModal(); closePauseModal(); closeSaveModal(); closeGuideModal(); closeKeybindsModal()
    raidSeed = 2026 + Math.floor(Math.random() * 9999)

    const doLaunch = () => {
      autosavePillEl.classList.remove('show')
      autosavePillTimer = 0
      eventLogLines = []
      if (eventLogEl) eventLogEl.innerHTML = ''
      buildNewRaidScene(raidSeed, targetMap.id)
      const allyNote = allies.length ? ` · ${allies.map((a) => a.name).join('、')}` : ''
      showToast(`${targetMap.shortName}${allyNote}`, 2.2)
    }
    if (skipTransition) {
      transitionToken++
      loadingScreenEl.classList.add('hidden')
      loadingBusy = false
      doLaunch()
    } else {
      runSceneTransition('聚义', targetMap.name, doLaunch)
    }
  }

  /**
   * High-Stakes Extraction Settlement -> Returns directly to the 3D Walkable Liangshan Stronghold!
   */
  function finishRaid(extracted, skipTransition = false, failReason = '') {
    if (sceneMode !== 'raid' || outcomeStinger) return
    if (convoyPillEl) convoyPillEl.classList.remove('show')
    if (raidUrgentBannerEl) raidUrgentBannerEl.classList.remove('show')
    if (tutStripEl) tutStripEl.classList.remove('show')
    mapUI.tutorialWorldSigns = []
    document.getElementById('btn-wing-bag')?.classList.remove('tut-pulse')
    if (world.setExtractFireLit) {
      for (const ex of activeMapDef.extractions) world.setExtractFireLit(ex.id, false)
    }

    if (extracted) {
      const keptItems = []
      const matsGained = { timber: 0, iron: 0, herb: 0 }
      const securedArr = secureSlots.filter(Boolean)
      const normalCarried = getAllCarriedItems()

      // 1. Return non-starter equipped gear cleanly
      for (const g of [equip.weapon, equip.armor, equip.backpack]) {
        if (!g) continue
        const isDefault = (g.id === 'staff' || g.id === 'clothArmor' || g.id === 'sackPack') && (g.forgeLevel || 0) === 0
        if (isDefault) continue
        const d = getItemDef(g)
        pushItemToStash({ ...g, damaged: false }, { allowOverflow: true })
        keptItems.push({ id: g.id, name: d.name, qty: 1, rarity: d.rarity, dest: '入私库' })
      }

      // 2. Return Secure Pouch items FIRST (100% lossless physical return!) + Carried loot (skip untouched starter freebies!)
      const handleExtractItem = (it, fromSecure) => {
        const def = getItemDef(it)
        if (!def) return
        if (!fromSecure && it.starterFreebie) return
        const q = it.qty || 1
        if (def.type === 'material') {
          save.mats[def.matKey] = (save.mats[def.matKey] || 0) + q
          matsGained[def.matKey] += q
          keptItems.push({ id: it.id, name: def.name, qty: q, rarity: def.rarity, dest: '入建材库', fromSecure })
        } else {
          pushItemToStash({ ...it, starterFreebie: false, broughtFromStash: false }, { allowOverflow: true })
          keptItems.push({
            id: it.id, name: def.name, qty: q, rarity: def.rarity,
            dest: def.type === 'treasure' ? '入私库·可赴黑市销赃' : '入私库',
            fromSecure,
          })
        }
      }
      for (const secIt of securedArr) handleExtractItem(secIt, true)
      for (const it of normalCarried) handleExtractItem(it, false)

      const allCounted = [...securedArr, ...normalCarried.filter((x) => !x.starterFreebie)]
      const totalVal = allCounted.reduce((s, x) => s + (getItemDef(x)?.value || 0) * (x.qty || 1), 0)
      const extractedBirthdayConvoy = allCounted.some((x) => x.id === 'goldBox')
      const justFulfilledVision = extractedBirthdayConvoy && !save.visionFulfilled
      if (extractedBirthdayConvoy) save.visionFulfilled = true
      const returnedPocketSilver = Math.max(0, raidSilver)
      raidSilver = 0
      save.totalSilver += returnedPocketSilver
      save.extractCount += 1
      save.bestHaul = Math.max(save.bestHaul, totalVal + returnedPocketSilver)

      ensureHeroSkills()
      const newlyLearnedNames = []
      for (const al of allies) {
        const sk = getSkillByMercId(al.id)
        if (sk && !save.learnedSkills.includes(sk.id)) {
          save.learnedSkills.push(sk.id)
          if (!save.equippedSkills[1]) save.equippedSkills[1] = sk.id
          newlyLearnedNames.push(`${al.name}【${sk.name}】`)
        }
      }

      const notes = []
      if (!activeMapDef.isTutorial) {
        const justClearedMap = recordMapCleared(save, activeMapDef.id)
        if (justClearedMap) {
          const pendingBeats = collectPendingStoryBeats(save)
          for (const ch of pendingBeats) {
            notes.push({ color: ch.factionColor || '#ffe28a', html: `✦ 剧情推进【${ch.title}】：聚义厅已开放招揽【${ch.factionName}】！归寨将触发报信演出` })
          }
        }
      }
      if (returnedPocketSilver > 0) {
        notes.push({ color: '#fae69e', html: `随身盘缠安全归库 +${returnedPocketSilver} 银（寨库现存 ${save.totalSilver} 银）` })
      }
      if (activeMapDef.isTutorial) {
        const firstClear = !save.tutorialDone
        save.tutorialDone = true
        save.selectedMapId = 'cangzhou'
        if (firstClear) {
          save.totalSilver += 90
          save.mats.timber += 1
          notes.push({ color: '#96f5da', html: '✦ 首通【雪径试剑】教学演武：赏纹银 +90 · 杉木 +1，沧州大荒已备妥！' })
        } else {
          notes.push({ color: '#96f5da', html: '✦ 【雪径试剑】演武圆满归寨，随行战利品悉数入库！' })
        }
      }
      if (newlyLearnedNames.length) {
        notes.push({ color: '#ffe28a', html: `✦ 并肩血战顿悟绝学：${newlyLearnedNames.join('、')}（已解锁可配至 Q / R）` })
      }

      save.refugeeGiftPending = true
      if (raidRescuedRefugees > 0) {
        const rLv = Math.max(1, save.camp?.refugee || 1)
        const rCap = getRefugeeCapacity(save.camp)
        const beforeCnt = save.refugeeCount || 3
        const settled = Math.min(rCap - beforeCnt, raidRescuedRefugees)
        save.refugeeCount = Math.min(rCap, beforeCnt + raidRescuedRefugees)
        save.totalRescued = (save.totalRescued || 0) + raidRescuedRefugees
        const rSilver = raidRescuedRefugees * ([25, 25, 35, 42, 50, 60][Math.min(5, rLv)] || 25)
        save.totalSilver += rSilver
        const bonusParts = [`+${rSilver} 银谢礼`]
        if (rLv >= 3) { save.mats.timber += 1; save.mats.herb += 1; bonusParts.push('杉木+1 · 草药+1') }
        if (rLv >= 4) {
          const tPool = ['sleepWine', 'signalArrow', 'ironKey', 'fireBomb']
          const giftId = tPool[Math.floor(Math.random() * tPool.length)]
          pushItemToStash(createItemInstance(giftId), { allowOverflow: true })
          bonusParts.push(`百姓献【${ITEMS[giftId].name}】`)
        }
        const capTip = settled < raidRescuedRefugees ? `（已满 ${rCap} 人）` : `（当前收容 ${save.refugeeCount}/${rCap} 人）`
        notes.push({ color: '#9cf5b6', html: `✦ 风雪救民：救回 ${raidRescuedRefugees} 名流民迁入【梁山难民营】${capTip} · 获 ${bonusParts.join(' · ')}` })
      }

      bag = []; belt = [null, null, null, null]; secureSlots = new Array(getSecureCap()).fill(null)
      markGuideStep('extractSuccess')
      persistSave(save)

      const bannerHtml = extractedBirthdayConvoy ? `
        <div style="padding:10px 14px;background:linear-gradient(90deg,rgba(148,36,24,0.88),rgba(92,56,18,0.88));border:1.5px solid #f5cf6e;border-radius:3px">
          <div style="font-family:var(--font-serif);font-size:16px;font-weight:900;color:#fff0be;letter-spacing:2px">替天行道 · 生辰纲悉数归民！</div>
          <div style="font-size:12px;color:#f6e2b4;margin-top:3px">${justFulfilledVision ? '十万贯民脂尽数夺回梁山，化作寒冬粮饷与医馆药石！' : '再度夺得生辰纲十万贯金匣，梁山义仓充盈！'}</div>
        </div>
      ` : ''

      const report = {
        extracted: true,
        title: '风雪突围成功 · 满载归寨',
        subtitle: `耗时 ${formatClock(raidTime)} · 斩敌 ${raidKills} 人 · 带回估值约 ${totalVal} 银`,
        keptItems,
        notes,
        bannerHtml,
      }
      const goCamp = () => enterStrongholdCamp(report)
      if (skipTransition) {
        audio.playChime(587.33)
        goCamp()
      } else {
        const stingerTitle = extractedBirthdayConvoy
          ? '替天行道'
          : activeMapDef.isTutorial
            ? '演武功成'
            : '满载归寨'
        const stingerSeal = extractedBirthdayConvoy ? '义' : activeMapDef.isTutorial ? '成' : '胜'
        const stingerSub = extractedBirthdayConvoy
          ? `生辰纲十万贯金匣归民 · 带回估值约 ${totalVal} 银`
          : activeMapDef.isTutorial
            ? `梁山雪径试剑圆满 · 沧州大荒已启`
            : `${activeMapDef.shortName}突围成功 · 斩敌 ${raidKills} 人 · 估值约 ${totalVal} 银`
        playRaidOutcomeStinger({
          mode: 'victory',
          seal: stingerSeal,
          title: stingerTitle,
          sub: stingerSub,
          totalSec: 1.75,
          onDone: () => runSceneTransition('策马归寨 · 满载而归', '正在清点战利品并返回 3D 梁山聚义寨...', goCamp),
        })
      }
    } else {
      const keptItems = []
      const lostItems = getAllCarriedItems().filter((x) => !x.starterFreebie)

      // 1. PRIORITY #1: SECURE POUCH (暗袋) — 100% lossless physical return (NEVER auto-sold, NEVER dropped by cap, preserves FULL stack qty!)
      for (const secIt of secureSlots) {
        if (!secIt) continue
        const def = getItemDef(secIt), q = secIt.qty || 1
        if (def.type === 'material') {
          save.mats[def.matKey] = (save.mats[def.matKey] || 0) + q
          keptItems.push({ id: secIt.id, name: def.name, qty: q, rarity: def.rarity, dest: '入建材库', fromSecure: true })
        } else {
          pushItemToStash({ ...secIt, starterFreebie: false, broughtFromStash: false, damaged: false }, { allowOverflow: true })
          keptItems.push({
            id: secIt.id, name: def.name, qty: q, rarity: def.rarity,
            dest: def.type === 'treasure' ? '入私库·可赴黑市销赃' : '入私库',
            fromSecure: true,
          })
        }
      }

      // 2. Equipped gear: ONLY pre-brought Stronghold gear (broughtFromStash === true) returns damaged; in-raid looted gear is LOST!
      const allEquippedNonDefault = [
        equip.weapon && (equip.weapon.id !== 'staff' || equip.weapon.forgeLevel > 0) ? equip.weapon : null,
        equip.armor && (equip.armor.id !== 'clothArmor' || equip.armor.forgeLevel > 0) ? equip.armor : null,
        equip.backpack && (equip.backpack.id !== 'sackPack' || equip.backpack.forgeLevel > 0) ? equip.backpack : null,
      ].filter(Boolean)

      for (const g of allEquippedNonDefault) {
        if (!BALANCE.rules.hardcoreLoseGear && g.broughtFromStash) {
          g.damaged = true
          g.broughtFromStash = false
          pushItemToStash(g, { allowOverflow: true })
          const d = getItemDef(g)
          keptItems.push({ id: g.id, name: d.name, qty: 1, rarity: d.rarity, dest: '破损入私库', isDamaged: true })
        } else {
          lostItems.push(g)
        }
      }

      const lostVal = lostItems.reduce((s, it) => s + (getItemDef(it)?.value || 0) * (it.qty || 1), 0)
      const droppedSilver = Math.max(0, raidSilver)
      raidSilver = 0
      bag = []; belt = [null, null, null, null]; secureSlots = new Array(getSecureCap()).fill(null)
      persistSave(save)

      const causeTxt = failReason || hero?.deathCause || '重伤未能撤离'
      const silverNote = droppedSilver > 0
        ? `随身盘缠遗落风雪 <b style="color:#ff9e8a">-${droppedSilver} 银</b>（寨库余银 ${save.totalSilver} 银安全保留）。`
        : `未携盘缠出门（寨库余银 ${save.totalSilver} 银安全保留）。`

      const report = {
        extracted: false,
        title: `寒夜失利 · ${causeTxt}`,
        subtitle: `坚守 ${formatClock(raidTime)} · 斩敌 ${raidKills} 人 · 仅暗袋锁物得以保全`,
        keptItems,
        lostCount: lostItems.length,
        lostVal,
        silverNote,
        notes: BALANCE.rules.hardcoreLoseGear ? [{ color: '#ff9e8a', html: '极硬核模式：自带披挂装备亦已遗失。' }] : [],
      }
      const goCamp = () => enterStrongholdCamp(report)
      if (skipTransition) goCamp()
      else {
        const isTimeout = /封山|封城|封关|超时/.test(causeTxt)
        const isAbort = /放弃/.test(causeTxt)
        const failTitle = isTimeout ? '风雪困绝' : isAbort ? '折返梁山' : '重伤折戟'
        const failSeal = isAbort ? '退' : '败'
        const failSub = `${causeTxt} · 贴身暗袋重宝已保全`
        playRaidOutcomeStinger({
          mode: 'defeat',
          seal: failSeal,
          title: failTitle,
          sub: failSub,
          totalSec: 1.85,
          onDone: () => runSceneTransition('突围失利 · 退回梁山', '正在负伤撤返 3D 梁山聚义寨...', goCamp),
        })
      }
    }
  }

  function formatClock(sec) {
    const m = Math.floor(sec / 60), s = Math.floor(sec % 60)
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  }

  // =========================================================================
  // F9 R&D LIVE BALANCE & TELEMETRY CONSOLE
  // =========================================================================
  const devConsole = new DevBalanceConsole({
    toast: showToast,
    onBalanceChanged() {
      if (stashModalOpen) renderStashModal()
      if (activeBmVendorId) renderBmVendorModal()
      if (activeShop) renderShopModal()
    },
    getTelemetry() {
      const alive = enemies.filter((e) => !e.dead)
      const nearest = hero
        ? alive.map((e) => ({
            name: e.name, tier: e.tier, isPolice: Boolean(e.isPolice),
            hp: e.hp, maxHp: e.maxHp, alertState: e.neutralShopGuard && !e.shopHostile ? '安保巡视' : e.alertState,
            dist: Math.round(Math.hypot(e.pos.x - hero.pos.x, e.pos.z - hero.pos.z)),
          })).sort((a, b) => a.dist - b.dist).slice(0, 6)
        : []
      const codesArr = []
      if (sceneMode === 'raid' && world && world.vaultCodes) {
        for (const k of activeMapDef.vaultOrder || ['silk', 'tax', 'shrine']) {
        codesArr.push(`${getVaultShortName(k)}:${knownCodes.has(k) ? world.vaultCodes[k] : '未探'}`)
      }
      }
      return {
        hero: hero || { hp: 100, maxHp: 100, dmgMult: 1, dmgReduce: 0.05, coldResist: 0, noiseRadius: 0, warmth: 100, nearFire: true, inShelter: null },
        carryingHeavy: hasHeavyTreasure(),
        wantedStars, activePolice: getActivePoliceCount(),
        nextWaveIn: wantedWaveTimer, cooldownLeft: wantedCooldownTimer,
        knownCodesText: sceneMode === 'camp' ? '当前位于 3D 梁山聚义寨' : sceneMode === 'blackmarket' ? '当前位于 3D 梁山鬼市' : (codesArr.join(' · ') || '—'),
        allies: allies.map((a) => ({ name: a.name, role: a.spec.role, hp: a.hp, maxHp: a.maxHp, damage: a.damage, downed: a.downed })),
        totalAliveEnemies: alive.length,
        nearestEnemies: nearest,
      }
    },
    runSandbox(act) {
      if (act === 'unlockAllSkills') {
        ensureHeroSkills()
        save.camp.hall = Math.max(save.camp.hall || 0, 2)
        for (const m of MERCENARIES) {
          if (!save.hiredMercs.includes(m.id)) save.hiredMercs.push(m.id)
        }
        save.deployedMercs = ['wusong', 'huarong']
        for (const sid of SKILL_ORDER) {
          if (!save.learnedSkills.includes(sid)) save.learnedSkills.push(sid)
        }
        save.equippedSkills = ['basic_snow_slash', 'wusong_tiger_palm']
        persistSave(save)
        if (sceneMode === 'camp') syncCampResidents()
        renderSkillHudSlots()
        if (stashModalOpen) renderStashModal()
        if (activePlotDrawer) renderPlotDrawer()
        if (invOpen) renderInventoryModal()
        syncHudForSceneMode()
        showToast('已招募五虎（含行者·武松）并习得全部 6 大武学！按 Q / R 立即试招！', 3.4)
      } else if (act === 'addSilver') {
        save.totalSilver += 1000; persistSave(save); syncHudForSceneMode()
        if (stashModalOpen) renderStashModal()
        if (activeBmVendorId) renderBmVendorModal()
        if (activePlotDrawer) renderPlotDrawer()
        if (activeShop) renderShopModal()
        showToast('研发指令：+1000 聚义纹银')
      } else if (act === 'addMats') {
        save.mats.timber += 5; save.mats.iron += 5; save.mats.herb += 5; persistSave(save); syncHudForSceneMode()
        if (activePlotDrawer) renderPlotDrawer()
        showToast('研发指令：杉木 / 精铁 / 草药 各 +5')
      } else if (act === 'addWanted') {
        if (sceneMode !== 'raid') { showToast('请先踏雪入荒后再测试警力'); return }
        addWanted(1, '研发沙盒触发'); spawnPoliceWave()
      } else if (act === 'clearWanted') {
        wantedStars = 0; wantedCooldownTimer = 0; pendingShopAlarm = null
        for (const e of enemies) { if (e.isPolice) { e.dead = true; e.rig.root.visible = false } }
        updateWantedHUD(false); updateSecurityBanner(); showToast('已清除全图通缉与警力')
      } else if (act === 'healAll') {
        if (!hero) return
        hero.hp = hero.maxHp; hero.warmth = 100; hero.stamina = 100; hero.bleeding = false
        showToast('主角气血 / 暖意 / 体力已回满')
      } else if (act === 'giveGadgets') {
        if (sceneMode !== 'raid') { showToast('请先踏雪入荒后再领取战术奇物'); return }
        addItemToBag(createItemInstance('sleepWine', 0, 2))
        addItemToBag(createItemInstance('fireBomb', 0, 2))
        addItemToBag(createItemInstance('ironKey', 0, 1))
        showToast('已发放：蒙汗药酒 ×2、轰天雷 ×2、暗道铁钥 ×1')
      } else if (act === 'revealAll') {
        mapUI.revealAll()
        for (const k of activeMapDef.vaultOrder || ['silk', 'tax', 'shrine']) knownCodes.add(k)
        showToast('已揭开全图迷雾并掌握全部官库暗码！')
      } else if (act === 'unlockAllMaps') {
        save.devUnlockAllMaps = true
        persistSave(save)
        if (departModalOpen) renderDepartModal()
        showToast('已解锁全部三张阶段地图（沧州 / 大名府夜市 / 黄泥冈生辰纲）！')
      } else if (act.startsWith('launchMap:')) {
        const mid = act.slice(10)
        save.devUnlockAllMaps = true
        save.selectedMapId = mid
        persistSave(save, false)
        devConsole.toggle(false); devTabBtn?.classList.remove('active')
        startRaid(true, mid)
      } else if (act.startsWith('tp') && hero && sceneMode === 'raid') {
        const targets = activeMapDef.devTeleports || {}
        const t = targets[act]
        if (t) {
          hero.spawnAt(t[0], t[1], getRaidHeight)
          allies.forEach((a) => { if (!a.downed) a.spawnNear(t[0], t[1], getRaidHeight) })
          camTarget.set(t[0], hero.pos.y + 1.25, t[1]); mapUI.explore(t[0], t[1], 30)
          showToast(`已传送至【${t[2]}】`)
        }
      }
    },
  })

  // Async Boot Loading Sequence -> Live 3D Title Screen!
  async function runBootLoading() {
    const myTok = ++transitionToken
    loadingBusy = true
    setLoadingVisual(20, '聚义', '梁山雪寨', '载入中')
    await delayMs(140)
    if (myTok !== transitionToken) return
    setLoadingVisual(60, null, null, '构建场景')
    buildCampBackdropOnly()
    await delayMs(150)
    if (myTok !== transitionToken) return
    setLoadingVisual(90, null, null, '读取存档')
    renderTitleScreen()
    syncKeybindLabels()
    titleScreenEl.classList.add('open')
    syncHudForSceneMode()
    await delayMs(120)
    if (myTok !== transitionToken) return
    setLoadingVisual(100, null, null, '就绪')
    await delayMs(100)
    if (myTok !== transitionToken) return
    loadingScreenEl.classList.add('hidden')
    loadingBusy = false
  }
  runBootLoading()

  // Button Bindings
  document.getElementById('btn-close-inv')?.addEventListener('click', closeInventory)
  document.getElementById('btn-close-enc')?.addEventListener('click', closeEncounterDock)
  document.getElementById('btn-close-map')?.addEventListener('click', () => mapUI.toggleFullMap(false))
  document.getElementById('btn-clear-wp')?.addEventListener('click', () => { mapUI.waypoint = null })
  document.getElementById('minimap-box')?.addEventListener('click', () => {
    if (sceneMode === 'raid') { closeLiveLoot(); mapUI.toggleFullMap() }
  })
  document.getElementById('btn-open-map')?.addEventListener('click', () => { if (sceneMode === 'raid') { closeInventory(); closeLiveLoot(); mapUI.toggleFullMap() } })
  document.getElementById('btn-wing-bag')?.addEventListener('click', () => { if (sceneMode === 'raid') invOpen && invTab === 'bag' ? closeInventory() : openInventory('bag') })
  document.getElementById('btn-wing-gear')?.addEventListener('click', () => { if (sceneMode === 'raid') invOpen && invTab === 'gear' ? closeInventory() : openInventory('gear') })
  document.getElementById('btn-raid-menu')?.addEventListener('click', openPauseModal)
  document.getElementById('btn-toggle-stealth')?.addEventListener('click', () => {
    if (sceneMode !== 'raid') return
    stealthToggle = !stealthToggle
  })
  document.getElementById('btn-toggle-help')?.addEventListener('click', () => openGuideModal(sceneMode === 'raid' ? 'heist' : 'loop'))

  // Input Handling
  const keys = new Set()
  const mouseNdc = new THREE.Vector2(0, 0)
  const raycaster = new THREE.Raycaster()
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
  let draggingCam = false, lastMX = 0, lastMY = 0

  function isBlockingModalOpen() {
    return titleOpen || loadingBusy || Boolean(outcomeStinger) || cutsceneOpen || campDlgOpen || saveModalOpen || pauseModalOpen || guideModalOpen || keybindsModalOpen || stashModalOpen || Boolean(activeBmVendorId) || raidResultOpen || departModalOpen || Boolean(activePlotDrawer) || invOpen || Boolean(activeEncounter) || Boolean(activeVault) || Boolean(activeShop) || mapUI.fullOpen
  }

  // Sync combat reticle vs gilded sword cursor dynamically depending on live raid aim state
  let lastRaidAimCls = false
  function syncCursorAimState() {
    const aimActive = sceneMode === 'raid' && !isBlockingModalOpen() && !heldCursor
    if (aimActive !== lastRaidAimCls) {
      lastRaidAimCls = aimActive
      document.body.classList.toggle('in-raid-aim', aimActive)
    }
  }

  const MELEE_LOCK_RANGE = 5.4

  function getMouseAimDir() {
    groundPlane.constant = -hero.pos.y
    raycaster.setFromCamera(mouseNdc, pixelRenderer.camera)
    const hit = new THREE.Vector3()
    if (raycaster.ray.intersectPlane(groundPlane, hit)) {
      const d = hit.sub(hero.pos).setY(0)
      if (d.lengthSq() > 0.04) return d.normalize()
    }
    return null
  }

  /**
   * Nearby-Enemy-First Target Lock:
   * Always locks onto the closest living enemy within `maxRange` first (preferring hostile/active enemies
   * over peaceful shop guards); returns `null` when no enemy is nearby so callers fall back to mouse aim.
   */
  function findNearestLockEnemy(maxRange = MELEE_LOCK_RANGE) {
    if (sceneMode !== 'raid' || !hero || hero.dead || !enemies || !enemies.length) return null
    let bestHostile = null, bestHostileDist = maxRange
    let bestNeutral = null, bestNeutralDist = Math.min(maxRange, 3.2)
    for (const e of enemies) {
      if (e.dead) continue
      const dx = e.pos.x - hero.pos.x
      const dz = e.pos.z - hero.pos.z
      const dist = Math.hypot(dx, dz)
      if (dist < 0.01) continue
      const isPeacefulGuard = Boolean(e.neutralShopGuard && e.alertState !== 'combat')
      if (!isPeacefulGuard) {
        if (dist <= bestHostileDist) { bestHostileDist = dist; bestHostile = e }
      } else if (dist <= bestNeutralDist) {
        bestNeutralDist = dist; bestNeutral = e
      }
    }
    const target = bestHostile || bestNeutral
    if (!target) return null
    const dist = bestHostile ? bestHostileDist : bestNeutralDist
    const dir = new THREE.Vector3(target.pos.x - hero.pos.x, 0, target.pos.z - hero.pos.z).normalize()
    return { enemy: target, dir, dist }
  }

  function getMobileFallbackAimDir() {
    if (mobileCtrl && mobileCtrl.isEnabled()) {
      const mv = computeMoveInput()
      if (mv.lengthSq() > 0.01) return mv
      if (hero) return new THREE.Vector3(Math.sin(hero.facing), 0, Math.cos(hero.facing)).normalize()
    }
    return getMouseAimDir()
  }

  function resolveCombatAimDir(maxRange = MELEE_LOCK_RANGE, fallbackMouseDir = null) {
    const isMob = Boolean(mobileCtrl && mobileCtrl.isEnabled())
    const effectiveRange = isMob ? Math.max(maxRange, maxRange > 10 ? 20.0 : 7.2) : maxRange
    const locked = findNearestLockEnemy(effectiveRange)
    if (locked) return locked.dir
    return fallbackMouseDir || getMobileFallbackAimDir()
  }

  function performHeroAttack(fallbackAimDir = null) {
    closeLiveLoot()
    const isMob = Boolean(mobileCtrl && mobileCtrl.isEnabled())
    const lockRange = hero?.isRangedWeapon
      ? Math.min(hero.rangedRange || (isMob ? 20.0 : 17.5), isMob ? 20.0 : 17.5)
      : (isMob ? 7.2 : MELEE_LOCK_RANGE)
    const resolvedAim = resolveCombatAimDir(lockRange, fallbackAimDir)
    hero.requestAttack(resolvedAim)
    // Misdeed check: swinging weapon or drawing bow/crossbow inside a shop triggers In-Store Security FIRST!
    if (sceneMode === 'raid') {
      const zone = getShopZoneAt(hero.pos.x, hero.pos.z)
      if (zone) triggerShopSecurity(zone.shopId, hero.isRangedWeapon ? '店内张弓搭箭' : '店内动武拔刀', false)
    }
  }

  function spawnExtractionInterceptors(zone, waveNum = 1, extState = null) {
    if (sceneMode !== 'raid' || !hero) return
    if (extState?.isTunnel) return

    const highHeat = Boolean(extState?.highHeat)
    const extremeHeat = Boolean(hero.carryingHeavy || wantedStars >= 3)
    const nearbyActive = enemies.filter((e) => !e.dead && !e.neutralShopGuard && e.alertState === 'combat' && Math.hypot(e.pos.x - zone.x, e.pos.z - zone.z) < 24).length

    // Cap total active combatants around the extraction fire so waves NEVER dogpile into an unwinnable swarm!
    const maxBudget = waveNum === 1 ? (highHeat ? 3 : 2) : 2
    const needCount = Math.max(0, maxBudget - nearbyActive)
    if (needCount <= 0) return

    let template
    if (waveNum === 1) {
      if (highHeat) {
        template = [['追剿精锐', 'elite'], ['州府快班', 'soldier'], ['伏路弩手', 'archer']]
      } else {
        template = activeMapDef.id === 'cangzhou'
          ? [['巡雪斥候', 'soldier'], ['官府巡捕', 'soldier']]
          : [['巡夜快班', 'soldier'], ['伏路弩手', 'archer']]
      }
    } else {
      if (!extremeHeat) return
      template = [['官府追兵', 'soldier'], ['后援弩手', 'archer']]
    }
    const squad = template.slice(0, needCount)

    // Approach cleanly from ONE natural interior direction (22-26m out) so the player sees them coming!
    const inwardAng = Math.atan2(-zone.z, -zone.x) + (waveNum === 1 ? 0.22 : -0.32)
    const mapHalf = activeMapDef.half || WORLD.half
    let spawned = 0
    let avgDx = 0, avgDz = 0
    for (let i = 0; i < squad.length; i++) {
      const [name, tier] = squad[i]
      const spread = (i - (squad.length - 1) * 0.5) * 0.26
      const ang = inwardAng + spread
      const dist = 22.5 + i * 1.8
      const sx = THREE.MathUtils.clamp(zone.x + Math.cos(ang) * dist, -mapHalf + 8, mapHalf - 8)
      const sz = THREE.MathUtils.clamp(zone.z + Math.sin(ang) * dist, -mapHalf + 8, mapHalf - 8)
      const hunter = new EnemyAgent(scene, globalUniforms, effects, audio, {
        id: `ext_${policeSpawnSeq++}`, name, tier, faction: 'imperial', isPolice: true, heightFn: getRaidHeight, x: sx, z: sz,
      })
      hunter.alertTo(hero.pos, true)
      enemies.push(hunter)
      avgDx += sx - zone.x
      avgDz += sz - zone.z
      spawned++
    }
    if (spawned > 0) {
      const dir = getCompassDirectionCN(avgDx / spawned, avgDz / spawned)
      audio.playDrumPulse()
      showToast(
        highHeat
          ? `${dir}方向 ${spawned} 名官府追兵循火光赶来拦截！`
          : `${dir}方向 ${spawned} 名巡防斥候察觉火光赶来！`,
        3.2,
      )
    }
  }

  function tryStartExtraction(zone) {
    if (extracting) return
    const isTunnel = Boolean(zone.requireTunnelOrKey)
    const highHeat = !isTunnel && !activeMapDef.isTutorial && (wantedStars >= 1 || hasHeavyTreasure())
    let holdSec = activeMapDef.isTutorial
      ? (zone.duration || 6.0)
      : isTunnel
        ? 8.0
        : highHeat
          ? Math.max(12, (BALANCE.raid.extractHoldSec || 10) + 2)
          : (BALANCE.raid.extractHoldSec || zone.duration || 10.0)
    let modeLabel = isTunnel ? '密道潜撤' : highHeat ? '怀宝追击' : '清净撤离'

    if (zone.freezeAtSec && ferryFrozen) {
      showToast(`【${zone.short}】已封锁关闭！请速奔其余撤离点或密道！`, 3.6); return
    }

    if (isTunnel) {
      const hasTowerUnlock = (save.camp?.watchtower || 0) >= 2
      const keyFound = findCarryItemById('ironKey')
      if (!hasTowerUnlock && !keyFound) {
        showToast(`【${zone.short}】已落锁：需兴建「哨塔 Lv.2」或携带【暗道铁钥】开启！`, 3.8); return
      }
      if (!hasTowerUnlock && keyFound) {
        consumeOneFromArr(keyFound.arr, keyFound.idx)
        renderBottomBar()
        showToast(`消耗【暗道铁钥】开启【${zone.short}】！静守 ${holdSec} 秒无声撤离（不刷追兵）`, 3.6)
      } else {
        showToast(`【${zone.short}】畅通！静守 ${holdSec} 秒无声撤离（不刷追兵）`, 3.6)
      }
    } else {
      const sigFound = findCarryItemById('signalArrow')
      if (sigFound) {
        consumeOneFromArr(sigFound.arr, sigFound.idx)
        holdSec = Math.max(4, Math.round(holdSec * 0.5))
        renderBottomBar()
        showToast(`燃放【穿云响箭】！【${zone.short}】接应提速至 ${holdSec} 秒！`, 3.6)
      } else if (highHeat) {
        showToast(`【${zone.short}】岸火已燃（${modeLabel}）！坚守 ${holdSec} 秒，少量追兵将循烟赶来`, 3.8)
      } else {
        showToast(`【${zone.short}】岸火已燃（${modeLabel}）！坚守 ${holdSec} 秒，翻滚周旋出圈片刻可保留进度`, 3.8)
      }
    }

    extracting = {
      zone,
      remaining: holdSec,
      duration: holdSec,
      elapsed: 0,
      drumTick: 0,
      leaveGrace: 0,
      wave1Done: false,
      wave2Done: false,
      isTunnel,
      highHeat,
      modeLabel,
    }
    world.setExtractFireLit(zone.id, true)
    effects.setSignalSmoke(new THREE.Vector3(zone.x, getRaidHeight(zone.x, zone.z) + 1.0, zone.z))
    audio.playDrumPulse()

    // Realistic local fire awareness instead of 38m map-wide telepathic aggro vacuum!
    const alertR = isTunnel ? 11 : highHeat ? 21 : 17
    for (const e of enemies) {
      if (e.dead || e.neutralShopGuard) continue
      const d = Math.hypot(e.pos.x - zone.x, e.pos.z - zone.z)
      if (d < alertR) {
        if (isTunnel) {
          if (e.alertState === 'idle') {
            e.alertState = 'suspicious'
            e.investigatePos.set(zone.x, zone.y || 0, zone.z)
            e.awareness = Math.max(e.awareness, 0.55)
          }
        } else {
          e.alertTo(hero.pos, true)
        }
      }
    }
  }

  function triggerContextInteract() {
    if (hero && world) {
      activeInteract = sceneMode === 'camp'
        ? findNearestCampInteraction()
        : sceneMode === 'blackmarket'
          ? findNearestBlackMarketInteraction()
          : findNearestRaidInteraction()
    }
    if (!activeInteract) return
    if (sceneMode === 'camp') {
      if (activeInteract.type === 'campGate') openDepartModal()
      else if (activeInteract.type === 'campMarketGate') enterBlackMarket(false)
      else if (activeInteract.type === 'campPlot') openPlotDrawer(activeInteract.target.id)
      else if (activeInteract.type === 'campStash') openStashModal()
      else if (activeInteract.type === 'campRefugee') {
        if (save.refugeeGiftPending) claimRefugeeGift()
        else openPlotDrawer('refugee')
      }
      else if (activeInteract.type === 'campMerc') {
        const m = activeInteract.target
        const sk = getSkillByMercId(m.id)
        ensureHeroSkills()
        if (sk && !save.learnedSkills.includes(sk.id)) {
          if (!learnHeroSkill(m.id, false)) openPlotDrawer('hall')
        } else {
          openPlotDrawer('hall')
        }
      }
      return
    }
    if (sceneMode === 'blackmarket') {
      if (activeInteract.type === 'bmReturnGate') enterStrongholdCamp(null)
      else if (activeInteract.type === 'bmVendor') openBmVendorModal(activeInteract.target.id)
      return
    }
    if (activeInteract.type === 'codeNote') {
      const note = activeInteract.target
      note.collected = true; knownCodes.add(note.vaultId); audio.playChime(659.25)
      mapUI.trackedVaultIds.delete(note.vaultId)
      const matchVault = (world?.lootContainers || []).find((c) => c.vaultId === note.vaultId && c.locked)
      if (matchVault) {
        mapUI.waypoint = { x: matchVault.x, z: matchVault.z }
      }
      markGuideStep('heistInteract')
      markTutorialStep('codeStolen')
      mapUI.spawnFloatingText(hero.pos, `窃得暗码 ${note.code}`, '#f2cf78')
      const vaultBackTip = matchVault
        ? (mobileCtrl?.isEnabled() ? `已标出回【${matchVault.vaultTitle}】路线，靠近点【开金库】即可无声解锁！` : `已标出回【${matchVault.vaultTitle}】路线，靠近按 [E] 一键无声解锁！`)
        : '现可无声开启对应金库！'
      showToast(`窃得【${note.title}】：四位铜轮密押 ${note.code}！${vaultBackTip}`, 4.6)
    } else if (activeInteract.type === 'shop') {
      markGuideStep('heistInteract')
      const shop = activeInteract.target
      const npc = shop.npcObj
      if (npc && (npc.state === 'flee_bell' || npc.state === 'fled')) {
        subdueShopkeeper(shop, '一把按住')
      } else if (npc && npc.state === 'cower') {
        npc.say('真的全交出来了！求好汉饶命！', 3.0, '#ffd878')
        audio.playPanicVoice()
        showToast('掌柜正抱头瑟瑟发抖，不敢妄动！')
      } else if (shop.robbed) {
        showToast('掌柜已惊恐失措，钱柜财宝散落一旁！')
      } else {
        openShopModal(shop)
      }
    } else if (activeInteract.type === 'vault') {
      markGuideStep('heistInteract')
      openVaultModal(activeInteract.target)
    } else if (activeInteract.type === 'loot') {
      const c = activeInteract.target
      // Stealing from a showroom display case in view of In-Store Security triggers security FIRST!
      if (c.isShopDisplay && c.shopId && isSpottedByShopSecurity(c.shopId)) {
        triggerShopSecurity(c.shopId, `当众窃取【${c.name}】`, false)
      }
      openLiveLoot(c)
    } else if (activeInteract.type === 'wineStand') {
      laceWineStand()
    } else if (activeInteract.type === 'encounter') {
      openEncounterDock(activeInteract.target)
    } else if (activeInteract.type === 'extract') {
      tryStartExtraction(activeInteract.target)
    }
  }

  window.addEventListener('keydown', (e) => {
    audio.unlock()
    const code = e.code

    // Live Keybind Rebind Capture (highest priority when listening for a new key!)
    if (keybindsModalOpen && listeningKeybindId) {
      e.preventDefault()
      e.stopPropagation()
      if (code === 'Escape') {
        listeningKeybindId = null
        if (audio.playUiClick) audio.playUiClick()
        renderKeybindsModal()
        return
      }
      applyKeybindChange(listeningKeybindId, code)
      return
    }

    keys.add(code)

    if (code === 'F9') {
      e.preventDefault(); const o = devConsole.toggle(); devTabBtn?.classList.toggle('active', o); return
    }
    if (outcomeStinger) {
      if ((code === 'Space' || code === 'Enter' || code === 'Escape') && outcomeStinger.elapsed >= outcomeStinger.minSkipSec) {
        e.preventDefault()
        finishOutcomeStingerNow()
      }
      return
    }
    if (cutsceneOpen) {
      if (code === 'Escape') { finishCutscene(); return }
      if (code === 'ArrowRight' || code === 'Enter' || code === 'Space') { e.preventDefault(); advanceCutscene(); return }
      if (code === 'ArrowLeft' && cutsceneIdx > 0) { e.preventDefault(); cutsceneIdx--; if (audio.playScrollOpen) audio.playScrollOpen(); renderCutsceneUI(); return }
      return
    }
    if (campDlgOpen) {
      if (code === 'Enter' || code === 'Space') {
        e.preventDefault()
        if (finishTypewriter(document.getElementById('camp-dlg-text'))) return
        const step = activeCampDlgScript[campDlgStep]
        if (step && !step.choices) { campDlgStep++; if (audio.playScrollOpen) audio.playScrollOpen(); renderCampOpeningDialogue() }
      }
      return
    }
    if (code === 'Escape') {
      if (loadingBusy) return
      if (heldCursor) setHeldCursor(null)
      else if (keybindsModalOpen) closeKeybindsModal()
      else if (guideModalOpen) closeGuideModal()
      else if (saveModalOpen) closeSaveModal()
      else if (pauseModalOpen) closePauseModal()
      else if (raidResultOpen) closeRaidResultModal()
      else if (activeBmVendorId) closeBmVendorModal()
      else if (departModalOpen) closeDepartModal()
      else if (activePlotDrawer) closePlotDrawer()
      else if (stashModalOpen) closeStashModal()
      else if (activeVault) closeVaultModal()
      else if (activeShop) closeShopModal()
      else if (liveLoot) closeLiveLoot()
      else if (invOpen) closeInventory()
      else if (activeEncounter) closeEncounterDock()
      else if (mapUI.fullOpen) mapUI.toggleFullMap(false)
      else if (devConsole.open) { devConsole.toggle(false); devTabBtn?.classList.remove('active') }
      else if (!titleOpen) openPauseModal()
      return
    }

    // Keyboard ↑ / ↓ / W / S / Enter menu navigation for Title Screen & Pause Menu
    if (!loadingBusy && !saveModalOpen && !guideModalOpen && !keybindsModalOpen) {
      if (titleOpen) {
        if (code === 'ArrowDown' || matchesKeybind(code, keybinds, 'moveDown')) { e.preventDefault(); moveMenuFocus('title-menu', '.title-menu-btn', 1); return }
        if (code === 'ArrowUp' || matchesKeybind(code, keybinds, 'moveUp')) { e.preventDefault(); moveMenuFocus('title-menu', '.title-menu-btn', -1); return }
        if (code === 'Enter' || code === 'Space') { e.preventDefault(); activateMenuFocus('title-menu', '.title-menu-btn'); return }
      } else if (pauseModalOpen) {
        if (code === 'ArrowDown' || matchesKeybind(code, keybinds, 'moveDown')) { e.preventDefault(); moveMenuFocus('pause-list', '.pause-item', 1); return }
        if (code === 'ArrowUp' || matchesKeybind(code, keybinds, 'moveUp')) { e.preventDefault(); moveMenuFocus('pause-list', '.pause-item', -1); return }
        if (code === 'Enter') { e.preventDefault(); activateMenuFocus('pause-list', '.pause-item'); return }
      }
    }

    if (titleOpen || loadingBusy || keybindsModalOpen) return
    if (matchesKeybind(code, keybinds, 'guide')) {
      guideModalOpen ? closeGuideModal() : openGuideModal(sceneMode === 'raid' ? 'heist' : 'loop')
      return
    }

    if (sceneMode === 'camp') {
      if (matchesKeybind(code, keybinds, 'inventory') || code === 'Tab') {
        e.preventDefault(); invOpen ? closeInventory() : openInventory('skills'); return
      }
      if (matchesKeybind(code, keybinds, 'stash')) { stashModalOpen ? closeStashModal() : openStashModal(); return }
      if (matchesKeybind(code, keybinds, 'depart')) { departModalOpen ? closeDepartModal() : openDepartModal(); return }
      if (isBlockingModalOpen()) return
      if (matchesKeybind(code, keybinds, 'interact')) triggerContextInteract()
      if (matchesKeybind(code, keybinds, 'attack')) performHeroAttack(getMouseAimDir())
      if (matchesKeybind(code, keybinds, 'skill1')) { castHeroSkillSlot(0); return }
      if (matchesKeybind(code, keybinds, 'skill2')) { castHeroSkillSlot(1); return }
      if (matchesKeybind(code, keybinds, 'dodge')) { e.preventDefault(); hero.requestDodge(computeMoveInput()) }
      return
    }
    if (sceneMode === 'blackmarket') {
      if (matchesKeybind(code, keybinds, 'stash')) { stashModalOpen ? closeStashModal() : openStashModal(); return }
      if (isBlockingModalOpen()) return
      if (matchesKeybind(code, keybinds, 'interact')) triggerContextInteract()
      if (matchesKeybind(code, keybinds, 'dodge')) { e.preventDefault(); hero.requestDodge(computeMoveInput()) }
      return
    }

    if (matchesKeybind(code, keybinds, 'map')) {
      setHeldCursor(null); closeInventory(); closeLiveLoot(); closeEncounterDock(); closeVaultModal(); closeShopModal()
      mapUI.toggleFullMap(); return
    }
    if (matchesKeybind(code, keybinds, 'inventory') || code === 'Tab') {
      e.preventDefault(); if (activeEncounter || activeVault || activeShop) return
      invOpen ? closeInventory() : openInventory('bag'); return
    }
    // Hover + 1/2/3/4 instant Belt binding right inside Inventory!
    if (invOpen && /^Digit[1-4]$/.test(code)) {
      e.preventDefault()
      const bIdx = Number(code.slice(5)) - 1
      const src = (hoveredInvSlot && hoveredInvSlot.src !== 'equip' && hoveredInvSlot.src !== 'trash' && getSlotItem(hoveredInvSlot))
        ? hoveredInvSlot
        : (selectedInvSource !== 'equip' && selectedBagIdx >= 0 ? { src: selectedInvSource, idx: selectedBagIdx } : null)
      if (src) transferSlot(src, { src: 'belt', idx: bIdx })
      return
    }
    if (matchesKeybind(code, keybinds, 'depart') && !isBlockingModalOpen()) {
      openInventory('gear'); return
    }
    if (liveLoot && matchesKeybind(code, keybinds, 'takeAll')) { takeAllRevealed(); return }
    if (isBlockingModalOpen()) return

    if (matchesKeybind(code, keybinds, 'stealth')) { stealthToggle = !stealthToggle }
    if (/^Digit[1-4]$/.test(code)) { const idx = Number(code.slice(5)) - 1; if (belt[idx]) useItemFromSlot('belt', idx) }
    if (matchesKeybind(code, keybinds, 'interact')) triggerContextInteract()
    if (matchesKeybind(code, keybinds, 'skill1')) { castHeroSkillSlot(0); return }
    if (matchesKeybind(code, keybinds, 'skill2')) { castHeroSkillSlot(1); return }
    if (matchesKeybind(code, keybinds, 'attack')) performHeroAttack(getMouseAimDir())
    if (matchesKeybind(code, keybinds, 'guard')) { closeLiveLoot(); hero.setGuarding(true) }
    if (matchesKeybind(code, keybinds, 'dodge')) { e.preventDefault(); closeLiveLoot(); hero.requestDodge(computeMoveInput()) }
  })

  window.addEventListener('keyup', (e) => {
    keys.delete(e.code)
    if (matchesKeybind(e.code, keybinds, 'guard') && hero) hero.setGuarding(false)
  })
  window.addEventListener('blur', () => {
    keys.clear()
    if (hero) hero.setGuarding(false)
  })

  canvas.addEventListener('mousedown', (e) => {
    audio.unlock()
    if (mobileCtrl && mobileCtrl.isEnabled()) return
    mouseNdc.x = (e.clientX / window.innerWidth) * 2 - 1
    mouseNdc.y = -(e.clientY / window.innerHeight) * 2 + 1
    if (isBlockingModalOpen()) return
    if (e.button === 0) performHeroAttack(getMouseAimDir())
    else if (e.button === 2) { closeLiveLoot(); hero.setGuarding(true) }
    else if (e.button === 1) { draggingCam = true; lastMX = e.clientX; lastMY = e.clientY }
  })
  window.addEventListener('mouseup', (e) => {
    if (e.button === 2 && hero) hero.setGuarding(false)
    if (e.button === 1) draggingCam = false
    if (invDrag && e.button === 0) {
      if (invDrag.active) {
        const hitEl = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-slot-src]')
        if (hitEl) {
          transferSlot(invDrag.from, readSlotLoc(hitEl))
        } else {
          const panelRect = invModal.querySelector('.inv-panel')?.getBoundingClientRect()
          const outside = panelRect && (e.clientX < panelRect.left || e.clientX > panelRect.right || e.clientY < panelRect.top || e.clientY > panelRect.bottom)
          if (outside) dropSlotItem(invDrag.from)
        }
        suppressNextInvClick = true
        setTimeout(() => { suppressNextInvClick = false }, 0)
      }
      clearInvDragState()
    }
  })
  window.addEventListener('mousemove', (e) => {
    mouseNdc.x = (e.clientX / window.innerWidth) * 2 - 1
    mouseNdc.y = -(e.clientY / window.innerHeight) * 2 + 1
    if (invDrag) {
      if (!invDrag.active && Math.hypot(e.clientX - invDrag.startX, e.clientY - invDrag.startY) > 5) {
        invDrag.active = true
        document.body.classList.add('inv-dragging')
        cursorGhostImg.src = getPixelIcon(invDrag.inst.id)
        cursorGhost.style.display = 'block'
        invDrag.srcEl?.classList.add('dragging-src')
        const eligBelt = isBeltEligible(invDrag.inst)
        const def = getItemDef(invDrag.inst)
        invModal.querySelectorAll('[data-slot-src]').forEach((el) => {
          const loc = readSlotLoc(el)
          if (!loc) return
          const ok = loc.src === 'bag' || loc.src === 'secure' || loc.src === 'trash'
            || (loc.src === 'belt' && eligBelt)
            || (loc.src === 'equip' && def && def.type === loc.key)
          if (ok) el.classList.add('drop-valid')
        })
      }
      if (invDrag.active) {
        cursorGhost.style.left = `${e.clientX}px`
        cursorGhost.style.top = `${e.clientY}px`
        invModal.querySelectorAll('.drop-hover').forEach((el) => el.classList.remove('drop-hover'))
        const over = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-slot-src]')
        if (over && over.classList.contains('drop-valid')) over.classList.add('drop-hover')
      }
    }
    if (draggingCam) {
      camYaw -= (e.clientX - lastMX) * 0.008
      camPitch = THREE.MathUtils.clamp(camPitch + (e.clientY - lastMY) * 0.005, 0.44, 0.9)
      lastMX = e.clientX; lastMY = e.clientY
    }
  })
  canvas.addEventListener('contextmenu', (e) => e.preventDefault())
  canvas.addEventListener('wheel', (e) => { if (!isBlockingModalOpen()) { e.preventDefault(); camZoom = THREE.MathUtils.clamp(camZoom + e.deltaY * 0.006, 6.8, 28.0) } }, { passive: false })
  const handleClassicResize = () => {
    const { w, h } = getRealViewport()
    document.documentElement.style.setProperty('--app-w', `${w}px`)
    document.documentElement.style.setProperty('--app-h', `${h}px`)
    pixelRenderer.resize(w, h)
  }
  window.addEventListener('resize', handleClassicResize)
  window.addEventListener('orientationchange', () => setTimeout(handleClassicResize, 80))
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', handleClassicResize)
    window.visualViewport.addEventListener('scroll', handleClassicResize)
  }

  function isKeybindHeld(actionId) {
    const bound = keybinds[actionId]
    if (!bound) return false
    if (keys.has(bound)) return true
    if (bound === 'ShiftLeft' || bound === 'ShiftRight') return keys.has('ShiftLeft') || keys.has('ShiftRight')
    return false
  }

  mobileCtrl = createMobileControls({
    canvas,
    isBlocked: () => titleOpen || loadingBusy || isBlockingModalOpen(),
    onAttack: () => performHeroAttack(getMobileFallbackAimDir()),
    onDodge: () => {
      if (!hero) return
      if (sceneMode === 'raid') closeLiveLoot()
      hero.requestDodge(computeMoveInput())
    },
    onGuardChange: (on) => {
      if (!hero || sceneMode !== 'raid') return
      if (on) closeLiveLoot()
      hero.setGuarding(Boolean(on))
    },
    onInteract: () => triggerContextInteract(),
    onStealthToggle: () => { if (sceneMode === 'raid') stealthToggle = !stealthToggle },
    onCastSkill: (idx) => { if (sceneMode === 'raid' || sceneMode === 'camp') castHeroSkillSlot(idx) },
    onUseQuickSupply: () => useMobileQuickSupply(),
    onCameraRotate: (dx, dy) => {
      camYaw -= dx * 0.0075
      camPitch = THREE.MathUtils.clamp(camPitch + dy * 0.0045, 0.44, 0.90)
    },
    onCameraZoom: (delta) => {
      camZoom = THREE.MathUtils.clamp(camZoom + delta, 6.8, 28.0)
    },
    onUnlockAudio: () => audio.unlock(),
    onMobileChange: () => {
      syncKeybindLabels()
      renderBottomBar()
      renderSkillHudSlots()
    },
  })
  syncKeybindLabels()
  renderSkillHudSlots()
  renderBottomBar()
  const initMobBtn = document.getElementById('btn-pause-mobile')
  if (initMobBtn) {
    if (detectMobileTouchDevice()) initMobBtn.style.display = 'none'
    else initMobBtn.textContent = mobileCtrl.isEnabled() ? '触控摇杆：已开启' : '触控摇杆：已关闭'
  }

  function computeMoveInput() {
    let ix = 0, iz = 0
    if (isKeybindHeld('moveUp') || keys.has('ArrowUp')) iz -= 1
    if (isKeybindHeld('moveDown') || keys.has('ArrowDown')) iz += 1
    if (isKeybindHeld('moveLeft') || keys.has('ArrowLeft')) ix -= 1
    if (isKeybindHeld('moveRight') || keys.has('ArrowRight')) ix += 1
    if (ix === 0 && iz === 0 && mobileCtrl && mobileCtrl.isEnabled()) {
      const mv = mobileCtrl.getMoveVector()
      ix = mv.x
      iz = mv.z
    }
    const v = new THREE.Vector3()
    if (Math.hypot(ix, iz) < 0.01) return v
    const sinY = Math.sin(camYaw), cosY = Math.cos(camYaw)
    return v.set(ix * cosY + iz * sinY, 0, -ix * sinY + iz * cosY).normalize()
  }

  function findNearestCampInteraction() {
    const g = CAMP_WORLD.departureGate
    if (Math.hypot(hero.pos.x - g.x, hero.pos.z - g.z) <= g.radius) {
      return { type: 'campGate', target: g, shortLabel: '出征大舆图', worldPos: new THREE.Vector3(g.x, getCampTerrainHeight(g.x, g.z) + 3.2, g.z) }
    }
    const em = CAMP_WORLD.eastMarketGate
    if (em && Math.hypot(hero.pos.x - em.x, hero.pos.z - em.z) <= em.radius) {
      return { type: 'campMarketGate', target: em, shortLabel: '赴梁山黑市', worldPos: new THREE.Vector3(em.x, getCampTerrainHeight(em.x, em.z) + 3.2, em.z) }
    }
    const sc = CAMP_WORLD.stashChestPos
    if (Math.hypot(hero.pos.x - sc.x, hero.pos.z - sc.z) <= 3.1) {
      return { type: 'campStash', target: sc, shortLabel: '梁山私库', worldPos: new THREE.Vector3(sc.x, getCampTerrainHeight(sc.x, sc.z) + 1.6, sc.z) }
    }
    for (const p of CAMP_WORLD.plots) {
      const d = Math.min(Math.hypot(hero.pos.x - p.x, hero.pos.z - p.z), Math.hypot(hero.pos.x - p.interactX, hero.pos.z - p.interactZ))
      if (d <= 6.2) {
        const lv = save.camp[p.id] || 0
        return {
          type: 'campPlot', target: p,
          shortLabel: lv === 0 ? `兴建 · ${p.short}` : `${p.short} Lv.${lv}`,
          worldPos: new THREE.Vector3(p.x, getCampTerrainHeight(p.x, p.z) + (lv > 0 ? 3.5 : 2.1), p.z),
        }
      }
    }
    for (const m of campResidents) {
      if (Math.hypot(hero.pos.x - m.pos.x, hero.pos.z - m.pos.z) <= 3.0) {
        const sk = getSkillByMercId(m.id)
        ensureHeroSkills()
        const lbl = sk && !save.learnedSkills.includes(sk.id) ? `请教 · ${m.name}【${sk.name}】` : `切磋 · ${m.name}`
        return { type: 'campMerc', target: m, shortLabel: lbl, worldPos: new THREE.Vector3(m.pos.x, m.pos.y + 2.5, m.pos.z) }
      }
    }
    for (const v of campRefugees) {
      if (Math.hypot(hero.pos.x - v.pos.x, hero.pos.z - v.pos.z) <= 2.8) {
        const lbl = save.refugeeGiftPending ? `${v.name} · 领百姓谢礼` : `${v.name} · 难民营`
        return { type: 'campRefugee', target: v, shortLabel: lbl, worldPos: new THREE.Vector3(v.pos.x, v.pos.y + 2.35, v.pos.z) }
      }
    }
    return null
  }

  function findNearestBlackMarketInteraction() {
    const rg = BLACK_MARKET_WORLD.returnGate
    if (Math.hypot(hero.pos.x - rg.x, hero.pos.z - rg.z) <= rg.radius) {
      return { type: 'bmReturnGate', target: rg, shortLabel: '返回梁山寨', worldPos: new THREE.Vector3(rg.x, getBlackMarketTerrainHeight(rg.x, rg.z) + 3.2, rg.z) }
    }
    for (const v of BLACK_MARKET_WORLD.vendors) {
      if (Math.hypot(hero.pos.x - v.x, hero.pos.z - v.z) <= 4.4) {
        return { type: 'bmVendor', target: v, shortLabel: v.name, worldPos: new THREE.Vector3(v.x, getBlackMarketTerrainHeight(v.x, v.z) + 2.55, v.z) }
      }
    }
    return null
  }

  function findNearestRaidInteraction() {
    if (!extracting) {
      for (const ex of activeMapDef.extractions) {
        if (Math.hypot(hero.pos.x - ex.x, hero.pos.z - ex.z) <= ex.radius) {
          return { type: 'extract', target: ex, shortLabel: `撤离 · ${ex.short}`, worldPos: new THREE.Vector3(ex.x, getRaidHeight(ex.x, ex.z) + 2.2, ex.z) }
        }
      }
    }
    if (world.wineStand && Math.hypot(hero.pos.x - world.wineStand.x, hero.pos.z - world.wineStand.z) <= 3.3) {
      return {
        type: 'wineStand',
        target: world.wineStand,
        shortLabel: world.wineStand.laced ? '白胜酒担 · 已下药' : '白胜酒担 · 下蒙汗药酒',
        worldPos: new THREE.Vector3(world.wineStand.x, world.wineStand.y + 1.85, world.wineStand.z),
      }
    }
    // Pick whichever nearby interactive object (codeNote, vault/loot, shopkeeper, encounter) is closest to the hero!
    let bestObj = null
    let bestDist = Infinity
    for (const n of world.codeNotes) {
      if (n.collected) continue
      const d = Math.hypot(hero.pos.x - n.x, hero.pos.z - n.z)
      if (d <= 2.95 && d < bestDist) {
        bestDist = d
        bestObj = { type: 'codeNote', target: n, shortLabel: `密押 · ${n.title}`, worldPos: new THREE.Vector3(n.x, n.y + 0.9, n.z) }
      }
    }
    for (const s of world.shopkeepers) {
      const npc = s.npcObj
      if (npc && npc.hidden) continue
      const sx = npc ? npc.pos.x : s.x
      const sz = npc ? npc.pos.z : s.z
      const d = Math.hypot(hero.pos.x - sx, hero.pos.z - sz)
      if (d <= 3.4 && d < bestDist) {
        bestDist = d
        const stLbl = npc && npc.state === 'flee_bell' ? `制伏 · ${s.name}` : `${s.name}`
        bestObj = {
          type: 'shop', target: s,
          shortLabel: stLbl,
          worldPos: new THREE.Vector3(sx, (npc ? npc.pos.y : getRaidHeight(sx, sz) + (s.yOffset || 0)) + 2.55, sz),
        }
      }
    }
    for (const enc of encounters) {
      if (enc.npcObj && enc.npcObj.hidden) continue
      if (enc.resolved) continue
      const ex = enc.npcObj ? enc.npcObj.pos.x : enc.x
      const ez = enc.npcObj ? enc.npcObj.pos.z : enc.z
      const d = Math.hypot(hero.pos.x - ex, hero.pos.z - ez)
      if (d <= 3.3 && d < bestDist) {
        bestDist = d
        bestObj = { type: 'encounter', target: enc, shortLabel: `${enc.npcName}`, worldPos: new THREE.Vector3(ex, (enc.npcObj ? enc.npcObj.pos.y : getRaidHeight(ex, ez) + (enc.yOffset || 0)) + 2.55, ez) }
      }
    }
    for (const c of world.lootContainers) {
      if (c.items.length === 0) continue
      const d = Math.hypot(hero.pos.x - c.x, hero.pos.z - c.z)
      if (d <= 3.1 && d < bestDist) {
        bestDist = d
        bestObj = {
          type: c.locked ? 'vault' : 'loot', target: c,
          shortLabel: c.locked
            ? `金库 · ${c.vaultTitle}`
            : c.isShopDisplay ? `窃取 · ${c.name}` : `${c.name}`,
          worldPos: new THREE.Vector3(c.x, c.y + 1.4, c.z),
        }
      }
    }
    return bestObj
  }

  function getCurrentAreaName() {
    if (sceneMode === 'camp') {
      if (hero.inShelter) return hero.inShelter
      if (Math.hypot(hero.pos.x, hero.pos.z - 27.5) < 8) return '南寨出征门'
      if (Math.hypot(hero.pos.x - CAMP_WORLD.eastMarketGate.x, hero.pos.z - CAMP_WORLD.eastMarketGate.z) < 7) return '东坡鬼市门'
      return '梁山聚义寨广场'
    }
    if (sceneMode === 'blackmarket') {
      if (hero.inShelter) return hero.inShelter
      return '梁山鬼市 · 暗坊'
    }
    if (hero.inShelter) return hero.inShelter
    let bestName = activeMapDef.name, bestD = 20
    for (const p of activeMapDef.pois) {
      const d = Math.hypot(hero.pos.x - p.x, hero.pos.z - p.z)
      if (d < bestD) { bestD = d; bestName = p.short }
    }
    for (const ex of activeMapDef.extractions) if (Math.hypot(hero.pos.x - ex.x, hero.pos.z - ex.z) < 9.5) return ex.short
    return bestName
  }

  function applyGlobalMoodUniforms(mood, danger, cold) {
    globalUniforms.uSunDir.value.copy(mood.sunDir)
    globalUniforms.uSunColor.value.copy(mood.sunColor)
    globalUniforms.uSunIntensity.value = mood.sunIntensity
    globalUniforms.uSkyAmbient.value.copy(mood.skyAmbient)
    globalUniforms.uGroundAmbient.value.copy(mood.groundAmbient)
    globalUniforms.uShadowTint.value.copy(mood.shadowTint)
    globalUniforms.uFoliageMoodTint.value.copy(mood.foliageMoodTint)
    globalUniforms.uFogColor.value.copy(mood.fogColor)
    globalUniforms.uFogNear.value = mood.fogNear
    globalUniforms.uFogFar.value = mood.fogFar
    globalUniforms.uHeightFogColor.value.copy(mood.heightFogColor)
    globalUniforms.uHeightFogTop.value = mood.heightFogTop
    globalUniforms.uHeightFogDensity.value = mood.heightFogDensity
    globalUniforms.uLightSteps.value = mood.lightSteps
    globalUniforms.uSnowCover.value = mood.snowCover
    globalUniforms.uWaterTint.value.copy(mood.waterTint)
    globalUniforms.uWaterReflect.value = mood.waterReflect
    pixelRenderer.applyMood(mood, danger, cold)
  }

  function setTrendArrow(el, state) {
    el.className = 'badge-arrow'
    if (state === 'up') { el.classList.add('arr-up'); el.textContent = '▲' }
    else if (state === 'down') { el.classList.add('arr-down'); el.textContent = '▼' }
    else if (state === 'cold-down') { el.classList.add('arr-cold'); el.textContent = '▼' }
    else el.textContent = ''
  }

  // =========================================================================
  // QA & VERIFICATION HOOK
  // =========================================================================
  window.__GAME__ = {
    startRaid,
    enterStrongholdCamp,
    enterBlackMarket,
    finishRaid,
    openStashModal,
    closeStashModal,
    openBmVendorModal,
    closeBmVendorModal,
    closeRaidResultModal,
    openCampModal: openStashModal,
    closeCampModal: closeStashModal,
    openPlotDrawer,
    closePlotDrawer,
    getStashSnapshot: () => save.stash.map((x) => ({ id: x.id, qty: x.qty || 1, damaged: Boolean(x.damaged), forgeLevel: x.forgeLevel || 0 })),
    openTitleScreen,
    openSaveModal,
    closeSaveModal,
    openPauseModal,
    closePauseModal,
    openGuideModal,
    closeGuideModal,
    openKeybindsModal,
    closeKeybindsModal,
    getKeybinds() { return { ...keybinds } },
    rebindKey(actionId, code) { return applyKeybindChange(actionId, code) },
    resetKeybinds: resetKeybindsToDefault,
    startTutorialDemo() { return startRaid(true, 'tutorial') },
    getTutorialState() {
      return {
        stage: tutorialStage,
        gates: world?.tutorialGates ? Object.fromEntries(Object.entries(world.tutorialGates).map(([k, g]) => [k, g.opened])) : {},
        guidePos: getTutorialGuideNpc() ? { x: Number(getTutorialGuideNpc().pos.x.toFixed(1)), z: Number(getTutorialGuideNpc().pos.z.toFixed(1)), speech: getTutorialGuideNpc().speechText } : null,
      }
    },
    advanceTutorialStageDemo(n) { advanceTutorialTo(n) },
    triggerOutcomeDemo(extracted = true, failReason = '') {
      if (sceneMode !== 'raid') return false
      if (!extracted && hero) hero.dead = true
      finishRaid(Boolean(extracted), false, failReason)
      return true
    },
    showCeremonyDemo(opts) { showCeremonyBanner(opts) },
    openInventory,
    closeInventory,
    selectTomeSkill(sid) {
      if (!SKILLS[sid]) return false
      selectedTomeSkillId = sid
      if (invOpen) renderTomeSkillsView()
      return true
    },
    openDepartModal,
    closeDepartModal,
    selectCampaignNode,
    story: {
      chapters: STORY_CHAPTERS,
      registerStoryChapter,
      getMercRecruitmentState: (mId) => getMercRecruitmentState(mId, save),
      clearMapDemo(mapId) {
        const did = recordMapCleared(save, mapId)
        persistSave(save, false)
        syncHudForSceneMode()
        if (activePlotDrawer) renderPlotDrawer()
        if (departModalOpen) renderDepartModal(false)
        if (invOpen) renderInventoryModal()
        return did
      },
      playStoryBeatDemo: (chId) => playStoryChapterBeat(chId, { markSeen: false }),
      flushPendingStoryBeats,
    },
    getWuxiaCursors: () => WUXIA_CURSORS,
    openIntroPrologue,
    openCampOpeningDialogue,
    setCutsceneIdx(idx, instant = false) {
      if (!cutsceneOpen) openIntroPrologue(null)
      cutsceneIdx = Math.max(0, Math.min(OPENING_CUTSCENES.length - 1, idx))
      renderCutsceneUI()
      if (instant) revealAllCutsceneLinesNow()
    },
    selectMap(mapId) {
      save.selectedMapId = getMapById(mapId).id
      persistSave(save, false)
      if (departModalOpen) renderDepartModal()
    },
    unlockAllMaps() {
      save.devUnlockAllMaps = true
      persistSave(save, false)
      if (departModalOpen) renderDepartModal()
    },
    laceWineStandDemo() {
      if (!findCarryItemById('sleepWine')) addItemToBag(createItemInstance('sleepWine', 0, 1))
      return laceWineStand()
    },
    advanceConvoyToPavilion() {
      if (!world || !world.convoy) return null
      world.convoy.dist = world.convoy.pavilionDist - 1.5
      world.convoy.state = 'resting'
      world.convoy.update(0.016, simTime, hero, enemies, { onConvoyEvent: handleConvoyEvent })
      return world.convoy.state
    },
    getActiveMapId() { return activeMapDef.id },
    getInvSnapshot() {
      return {
        belt: belt.map((x) => (x ? { id: x.id, qty: x.qty || 1 } : null)),
        bag: bag.map((x) => (x ? { id: x.id, qty: x.qty || 1 } : null)),
        secure: secureSlots.map((x) => (x ? { id: x.id, qty: x.qty || 1 } : null)),
        equip: { weapon: equip.weapon?.id || null, armor: equip.armor?.id || null, backpack: equip.backpack?.id || null },
      }
    },
    selectCampBuilding(id) {
      if (sceneMode !== 'camp') return
      selectedCampPlotId = id
      campFocusPlotId = id
      renderCampHomesteadDock()
    },
    openEncounterDemo(idx = 0) {
      if (sceneMode !== 'raid' || !encounters[idx]) return
      openEncounterDock(encounters[idx])
    },
    setLowVitalsDemo() {
      if (sceneMode !== 'raid' || !hero) return
      hero.hp = 24
      hero.bleeding = true
      hero.warmth = 18
      hpRevealTimer = 5.0
      raidTime = 315
      if (allies[0] && !allies[0].downed) allies[0].hp = Math.round(allies[0].maxHp * 0.34)
      addWanted(2, '强抢钱柜触发通缉')
    },
    unlockAllSkills() {
      ensureHeroSkills()
      save.camp.hall = Math.max(save.camp.hall || 0, 2)
      for (const m of MERCENARIES) {
        if (!save.hiredMercs.includes(m.id)) save.hiredMercs.push(m.id)
      }
      save.deployedMercs = ['wusong', 'huarong']
      for (const sid of SKILL_ORDER) {
        if (!save.learnedSkills.includes(sid)) save.learnedSkills.push(sid)
      }
      save.equippedSkills = ['basic_snow_slash', 'wusong_tiger_palm']
      persistSave(save, false)
      if (sceneMode === 'camp') syncCampResidents()
      renderSkillHudSlots()
      if (activePlotDrawer) renderPlotDrawer()
      syncHudForSceneMode()
      return { hired: [...save.hiredMercs], learned: [...save.learnedSkills], equipped: [...save.equippedSkills] }
    },
    learnHeroSkill(mercId, free = true) { return learnHeroSkill(mercId, free) },
    equipSkill(slotIdx, skillId) { return equipHeroSkill(slotIdx, skillId) },
    castSkillDemo(skillId) { return castHeroSkillById(skillId, true) },
    giveAllToolsDemo() {
      if (sceneMode !== 'raid') return false
      for (const tid of ['sleepWine', 'fireBomb', 'ironKey', 'signalArrow', 'intelMap', 'lime']) {
        addItemToBag(createItemInstance(tid, 0, 1), false)
      }
      renderBottomBar()
      if (invOpen) renderInventoryModal()
      return true
    },
    openRefugeeEncounterDemo(which = 'refugee_mother') {
      if (sceneMode !== 'raid') return false
      const enc = encounters.find((e) => e.id === which) || encounters.find((e) => e.isRefugeeRescue)
      if (!enc) return false
      openEncounterDock(enc)
      return true
    },
    upgradeRefugeeDemo(targetLv = 3) {
      save.camp.refugee = Math.max(1, Math.min(5, targetLv))
      save.refugeeCount = Math.min(getRefugeeCapacity(save.camp), targetLv >= 3 ? 11 : targetLv >= 2 ? 7 : 3)
      save.totalRescued = Math.max(save.totalRescued || 0, targetLv >= 3 ? 8 : 4)
      save.refugeeGiftPending = true
      persistSave(save, false)
      if (sceneMode === 'camp' && world?.rebuildBuilding) {
        world.rebuildBuilding('refugee', save.camp.refugee)
        syncCampRefugees()
      }
      if (activePlotDrawer) renderPlotDrawer()
      if (stashModalOpen) renderStashModal()
      syncHudForSceneMode()
      return { lv: save.camp.refugee, count: save.refugeeCount, cap: getRefugeeCapacity(save.camp), villagers3d: campRefugees.length }
    },
    getSkillSnapshot() {
      ensureHeroSkills()
      return {
        hiredMercs: [...save.hiredMercs],
        deployedMercs: [...save.deployedMercs],
        learnedSkills: [...save.learnedSkills],
        equippedSkills: [...save.equippedSkills],
        activeVfxCount: skillMgr ? skillMgr.active.length : 0,
        envGrade: skillMgr ? { ...skillMgr.envGrade } : null,
      }
    },
    spawnDemoTargetsInFront(count = 4) {
      if (sceneMode !== 'raid' || !hero) return 0
      const fwdX = Math.sin(hero.facing), fwdZ = Math.cos(hero.facing)
      const rightX = Math.cos(hero.facing), rightZ = -Math.sin(hero.facing)
      let added = 0
      for (let i = 0; i < count; i++) {
        const lat = (i - (count - 1) * 0.5) * 1.45
        const dist = 3.2 + (i % 2) * 1.1
        const tx = hero.pos.x + fwdX * dist + rightX * lat
        const tz = hero.pos.z + fwdZ * dist + rightZ * lat
        const en = new EnemyAgent(scene, globalUniforms, effects, audio, {
          id: `qa_t_${Date.now()}_${i}`, name: '禁军演武靶兵', tier: 'soldier', faction: 'imperial',
          heightFn: getRaidHeight, x: tx, z: tz,
        })
        en.facing = Math.atan2(hero.pos.x - tx, hero.pos.z - tz)
        enemies.push(en)
        added++
      }
      return added
    },
    setCameraDemo(yaw, pitch, zoom) {
      if (Number.isFinite(yaw)) camYaw = yaw
      if (Number.isFinite(pitch)) camPitch = pitch
      if (Number.isFinite(zoom)) camZoom = zoom
    },
    heroRef() { return hero },
    alliesRef() { return allies },
    enemiesRef() { return enemies },
    worldRef() { return world },
    mapUiRef() { return mapUI },
    audioRef() { return audio },
    skillMgrRef() { return skillMgr },
    setCarrySilver(n) { carrySilver = Math.max(0, Math.min(save.totalSilver || 0, Number(n) || 0)); return carrySilver },
    raidSilverRef() { return raidSilver },
    bankSilverRef() { return save.totalSilver },
    setRaidTime(sec) { raidTime = Number(sec) || 0 },
    castSkillById(id, bypass = true) { return castHeroSkillById(id, bypass) },
    showLoadingPreview(title = '踏雪出征 · 沧州荒野', sub = '正在生成 240×240 风雪地图、商铺安保与官库暗码...', pct = 68) {
      setLoadingVisual(pct, title, sub, '载入地形、建筑与角色骨骼...', 1)
      loadingScreenEl.classList.remove('hidden')
    },
    hideLoadingPreview() { loadingScreenEl.classList.add('hidden') },
    playSlot(slotId = 1, fresh = false) {
      transitionToken++
      loadingBusy = false
      loadingScreenEl.classList.add('hidden')
      activeSlotId = slotId
      save = fresh ? saveMgr.createNewInSlot(slotId) : (saveMgr.getSlot(slotId) || saveMgr.createNewInSlot(slotId))
      titleOpen = false
      titleScreenEl.classList.remove('open')
      closeSaveModal(); closePauseModal(); closeGuideModal()
      enterStrongholdCamp(null)
    },
    demoUpgrade3DStronghold() {
      save.totalSilver = 1200
      save.mats = { timber: 10, iron: 8, herb: 8 }
      save.camp = { hall: 3, smith: 2, clinic: 2, tavern: 2, watchtower: 3, refugee: 2 }
      save.hiredMercs = ['shixiu', 'shiqian', 'huarong', 'likui']
      save.deployedMercs = ['shixiu', 'huarong']
      markGuideStep('buildHall')
      persistSave(save)
      if (sceneMode === 'camp' && world && world.rebuildBuilding) {
        for (const p of CAMP_WORLD.plots) world.rebuildBuilding(p.id, save.camp[p.id])
        syncCampResidents()
      }
      syncHudForSceneMode()
    },
    demoShowcase3DLineup() {
      if (sceneMode !== 'camp' || !hero) return
      const y0 = getCampTerrainHeight(0, 0)
      hero.spawnAt(0, 4.6, getCampTerrainHeight)
      hero.facing = 0.25
      equip.weapon = createItemInstance('spear', 1, 1)
      syncHeroGear()
      const spots = [[-3.4, 3.6], [-1.7, 3.2], [1.7, 3.2], [3.5, 3.6]]
      campResidents.forEach((r, idx) => {
        const sp = spots[idx] || [idx * 1.5, 3.0]
        r.pos.set(sp[0], getCampTerrainHeight(sp[0], sp[1]), sp[1])
        r.facing = 0.2
        r.wait = 99
        r.rig.root.position.copy(r.pos)
        r.rig.root.rotation.y = r.facing
      })
      campFocusPlotId = null
      camYaw = 0.16; camPitch = 0.42; camZoom = 9.4
      camTarget.set(0, y0 + 1.25, 3.7)
    },
    teleport(x, z, facing = 0.6, zoom = null) {
      const hFn = sceneMode === 'camp' ? getCampTerrainHeight : sceneMode === 'blackmarket' ? getBlackMarketTerrainHeight : getRaidHeight
      hero.spawnAt(x, z, hFn)
      hero.facing = facing
      if (zoom !== null) camZoom = zoom
      allies.forEach((a) => { if (!a.downed) a.spawnNear(x, z, hFn) })
      hero.inShelter = world.isPointInShelter(x, z)
      camTarget.set(x, hero.pos.y + 1.25, z)
      if (sceneMode === 'raid') mapUI.explore(x, z, 34)
    },
    demoStealShowcaseTriggerSecurity() {
      const sk = WORLD.silkHouseCenter
      hero.spawnAt(sk.x + 3.2, sk.z + 3.2, getTerrainHeight)
      hero.facing = 0.4
      allies.forEach((a) => { if (!a.downed) a.spawnNear(sk.x + 1.2, sk.z + 5.2, getTerrainHeight) })
      camTarget.set(sk.x + 2.0, hero.pos.y + 1.25, sk.z + 3.2)
      camZoom = 12.0
      mapUI.explore(sk.x, sk.z, 36)
      triggerShopSecurity('shop_silk', '当众窃取【当铺玉器珍玩展柜】', false)
    },
    giveTestLootForExtraction() {
      addItemToBag(createItemInstance('timber', 0, 3))
      addItemToBag(createItemInstance('ironIngot', 0, 2))
      addItemToBag(createItemInstance('jadeGuanyin', 0, 1))
      addItemToBag(createItemInstance('sleepWine', 0, 2))
      addItemToBag(createItemInstance('fireBomb', 0, 2))
      addItemToBag(createItemInstance('ironKey', 0, 1))
      secureSlots[0] = createItemInstance('jadePendant', 0, 1)
      equip.weapon = createItemInstance('spear', 1, 1)
      syncHeroGear()
    },
    equipWeaponDemo(weaponId = 'huntingBow', forgeLv = 0) {
      const inst = createItemInstance(weaponId, forgeLv, 1)
      if (!inst) return null
      equip.weapon = inst
      syncHeroGear()
      if (invOpen) renderInventoryModal()
      return getItemDef(equip.weapon)
    },
    getState() {
      return {
        sceneMode,
        activeMapId: activeMapDef.id,
        departModalOpen,
        cutsceneOpen,
        cutsceneIdx,
        campDlgOpen,
        campDlgStep,
        visionFulfilled: Boolean(save?.visionFulfilled),
        convoyState: world?.convoy ? { state: world.convoy.state, x: Number(world.convoy.x.toFixed(1)), z: Number(world.convoy.z.toFixed(1)), lootSpawned: world.convoy.lootSpawned, wineLaced: Boolean(world.wineStand?.laced), sleepingEscorts: enemies.filter((e) => e.isConvoyEscort && e.sleepTimer > 0).length } : null,
        titleOpen,
        loadingBusy,
        activeSlotId,
        slotsFilled: saveMgr.listSlots().filter((s) => Boolean(s.data)).length,
        guideProgress: getGuideProgress(save),
        stashModalOpen,
        activeBmVendorId,
        raidResultOpen,
        outcomeStingerActive: Boolean(outcomeStinger),
        outcomeStingerMode: outcomeStinger?.mode || null,
        ceremonyVisible: Boolean(ceremonyBannerEl?.classList.contains('show')),
        activePlotDrawer,
        saveModalOpen,
        pauseModalOpen,
        guideModalOpen,
        calmBadgesCount: document.querySelectorAll('.ds-badge.calm').length,
        focusedTitleBtnId: document.querySelector('#title-menu .title-menu-btn.focused')?.id || null,
        wantedStars,
        activePolice: getActivePoliceCount(),
        pendingShopAlarm: pendingShopAlarm ? { shopId: pendingShopAlarm.shopId, timer: Number(pendingShopAlarm.timer.toFixed(2)) } : null,
        hostileShopGuards: enemies.filter((e) => !e.dead && e.shopId && e.shopHostile).length,
        peacefulShopGuards: enemies.filter((e) => !e.dead && e.neutralShopGuard && !e.shopHostile).length,
        campResidents: campResidents.length,
        alliesCount: allies.length,
        totalSilver: save.totalSilver,
        mats: { ...save.mats },
        camp: { ...save.camp },
        stashCount: save.stash.length,
        bagCount: getBagCount(),
        bagCap: getBagCapacity(),
        beltCount: belt.filter(Boolean).length,
        carryingHeavy: hasHeavyTreasure(),
        raidRemainingSec: Math.max(0, Math.round((BALANCE.raid.durationSec || 540) - raidTime)),
        extracting: extracting ? {
          zoneId: extracting.zone.id,
          modeLabel: extracting.modeLabel,
          isTunnel: Boolean(extracting.isTunnel),
          highHeat: Boolean(extracting.highHeat),
          remaining: Number(extracting.remaining.toFixed(2)),
          duration: extracting.duration,
          leaveGrace: Number((extracting.leaveGrace || 0).toFixed(2)),
        } : null,
        ferryFrozen,
        inShelter: hero?.inShelter || null,
        heroHp: hero ? Math.round(hero.hp) : 0,
        heroMaxHp: hero ? hero.maxHp : 100,
        heroFacing: hero ? Number(hero.facing.toFixed(3)) : 0,
        heroPos: hero ? { x: Number(hero.pos.x.toFixed(2)), z: Number(hero.pos.z.toFixed(2)) } : null,
        lockedEnemyId: mapUI?.lockedEnemyId || null,
        enemiesPos: enemies.filter((e) => !e.dead).map((e) => ({ id: e.id, x: Number(e.pos.x.toFixed(2)), z: Number(e.pos.z.toFixed(2)) })),
        heroBleeding: Boolean(hero?.bleeding),
        heroDead: Boolean(hero?.dead),
        heroChanneling: Boolean(hero?.consumeChannel),
        heroRanged: hero ? {
          weaponId: hero.weaponId,
          weaponName: hero.weaponName,
          isRanged: Boolean(hero.isRangedWeapon),
          mode: hero.rangedMode,
          state: hero.rangedState,
          timer: Number((hero.rangedTimer || 0).toFixed(3)),
          drawTime: hero.rangedDrawTime,
          reloadTime: hero.rangedReloadTime,
          crossbowLoaded: Boolean(hero.crossbowLoaded),
          speed: Number(Math.hypot(hero.vel.x, hero.vel.z).toFixed(2)),
          arrowsInFlight: arrowSys ? arrowSys.arrows.length : 0,
        } : null,
        combatEnemies: enemies.filter((e) => !e.dead && e.alertState === 'combat').length,
        aliveEnemies: enemies.filter((e) => !e.dead).length,
        enemyDmgMult: BALANCE.enemies.damageMult,
        hardcoreLoseGear: BALANCE.rules.hardcoreLoseGear,
        shopkeeperStates: (world?.shopkeepers || []).map((s) => ({
          id: s.id, robbed: Boolean(s.robbed),
          state: s.npcObj?.state || 'none',
          subdued: Boolean(s.npcObj?.subdued),
          speech: s.npcObj?.speechText || '',
          x: Number((s.npcObj?.pos.x ?? s.x).toFixed(1)),
          z: Number((s.npcObj?.pos.z ?? s.z).toFixed(1)),
        })),
        knownCodes: Array.from(knownCodes),
        encounterNpcStates: (encounters || []).map((e) => ({
          id: e.id, resolved: Boolean(e.resolved),
          state: e.npcObj?.state || 'none',
          speech: e.npcObj?.speechText || '',
        })),
      }
    },
  }

  let prevTime = performance.now()
  let simTime = 0

  function frame(now) {
    requestAnimationFrame(frame)
    const rawDt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000))
    prevTime = now
    syncCursorAimState()

    if (toastTimer > 0) { toastTimer -= rawDt; if (toastTimer <= 0) toastEl.classList.remove('show') }
    if (eventLogLines.length > 0) {
      let dirty = false
      for (let i = eventLogLines.length - 1; i >= 0; i--) {
        eventLogLines[i].ttl -= rawDt
        if (eventLogLines[i].ttl <= 0) { eventLogLines.splice(i, 1); dirty = true }
      }
      if (dirty) renderEventLog()
    }
    if (autosavePillTimer > 0) { autosavePillTimer -= rawDt; if (autosavePillTimer <= 0) autosavePillEl.classList.remove('show') }
    if (hpRevealTimer > 0) hpRevealTimer = Math.max(0, hpRevealTimer - rawDt)
    devConsole.update(rawDt)

    if (!titleOpen && !loadingBusy) {
      save.playSeconds = (save.playSeconds || 0) + rawDt
      playTimeSyncAccum += rawDt
      if (playTimeSyncAccum >= 20 && sceneMode === 'camp') {
        playTimeSyncAccum = 0
        persistSave(save, false)
      }
    }

    if (titleOpen) {
      camYaw += rawDt * 0.12
    }

    let dt = rawDt
    if (hitStopTimer > 0) { hitStopTimer -= rawDt; dt = rawDt * 0.08 }
    simTime += dt
    globalUniforms.uTime.value = simTime

    if (sceneMode === 'raid' && !isBlockingModalOpen()) {
      raidTime += dt
      const maxDur = activeMapDef.durationSec || BALANCE.raid.durationSec || 540
      const freezeAt = BALANCE.raid.ferryFreezeSec || 420
      const remSecNow = Math.max(0, maxDur - raidTime)
      const freezeId = activeMapDef.freezeExtractId
      if (!warned90s && remSecNow <= 90 && remSecNow > 30) {
        warned90s = true
        showToast(`距${activeMapDef.lockoutLabel || '暴雪封山'}仅余 1分30秒，请速赴撤离点！`, 3.6)
        audio.playDrumPulse()
      }
      if (!warned30s && remSecNow <= 30 && remSecNow > 0) {
        warned30s = true
        showToast(`最后 30 秒即将封山！未撤离将尽失随身物资与盘缠！`, 3.8)
        audio.playDrumPulse()
      }
      if (freezeId && !ferryFrozen && raidTime >= freezeAt) {
        ferryFrozen = true
        if (world && world.setExtractFireLit) world.setExtractFireLit(freezeId, false)
        if (extracting && extracting.zone.id === freezeId) {
          extracting = null; effects.setSignalSmoke(null); extractBanner.classList.remove('show')
        }
        showToast(activeMapDef.freezeLabel || '寒江冰渡已封', 3.0)
        audio.playDrumPulse()
      }
      if (raidTime >= maxDur) {
        showToast(`${activeMapDef.lockoutLabel || '暴雪封山'} · 超时未能撤离！`, 3.2)
        finishRaid(false, false, `${activeMapDef.lockoutLabel || '暴雪封山'}超时未撤`)
      }
      // Blizzard Surge after minute 3: chill doubles, snow thickens! (Disabled in Tutorial stage)
      const surgeAt = BALANCE.raid.blizzardSurgeSec || 180
      if (hero) hero.blizzardSurge = !activeMapDef.isTutorial && raidTime >= surgeAt
      if (!activeMapDef.isTutorial && !blizzardSurgeNotified && raidTime >= surgeAt) {
        blizzardSurgeNotified = true
        showToast('寒潮骤降 · 失温加剧', 3.0)
        audio.playDrumPulse()
      }
      // Dynamic Roving Hunter Patrol sweeps the map calmly (paused during active extraction & tutorial!)
      if (!activeMapDef.isTutorial && !extracting) {
        hunterTimer -= dt
        if (hunterTimer <= 0) {
          hunterTimer = Math.max(60, BALANCE.raid.hunterIntervalSec || 145)
          if (activeMapDef.id !== 'cangzhou' || raidTime >= 140) {
            spawnHunterPatrol('巡防猎杀队逼近', false)
          }
        }
      }
      // Live Moving Imperial Birthday Convoy Update (Map 3)!
      if (world && world.convoy && hero) {
        world.convoy.update(dt, simTime, hero, enemies, { onConvoyEvent: handleConvoyEvent })
        if (convoyPillEl && convoyStatusTxtEl) {
          convoyPillEl.classList.add('show')
          convoyPillEl.classList.toggle('done', world.convoy.state === 'poisoned_halted' || world.convoy.state === 'ambushed_halted')
          convoyStatusTxtEl.textContent = world.convoy.statusLabel()
        }
      }
      // High-Risk Core Zone Threat Alerts
      if (hero && activeMapDef.dangerAlerts) {
        for (const da of activeMapDef.dangerAlerts) {
          if (!announcedDangerZones.has(da.key) && Math.hypot(hero.pos.x - da.x, hero.pos.z - da.z) < da.radius) {
            announcedDangerZones.add(da.key)
            showToast(da.msg, 2.6)
            audio.playDrumPulse()
          }
        }
      }
      if (!moodOverride) {
        const moods = activeMapDef.moods || [WINTER_MOODS.autumnDusk, WINTER_MOODS.snowTwilight, WINTER_MOODS.blizzardNight]
        if (raidTime < 120) targetMood = moods[0]
        else if (raidTime < 240) targetMood = moods[1] || moods[0]
        else targetMood = moods[2] || moods[moods.length - 1]
      }
    }
    lerpMood(liveMood, targetMood, Math.min(1, rawDt * 1.6))

    let danger = 0, cold = 0
    if (sceneMode === 'raid' && hero) {
      if (hero.bleeding) danger = 0.52 + Math.sin(simTime * 5) * 0.22
      else if (hero.hp < 30) danger = 0.42 + Math.sin(simTime * 4) * 0.18
      if (hero.warmth < 32) cold = (1 - hero.warmth / 32) * (0.65 + Math.sin(simTime * 2.5) * 0.15)
    }
    applyGlobalMoodUniforms(liveMood, danger, cold)

    const callbacks = {
      onHitStop(dur, shake) { hitStopTimer = Math.max(hitStopTimer, dur); shakeMag = Math.max(shakeMag, shake) },
      onFloatingText(pos, txt, col) { mapUI.spawnFloatingText(pos, txt, col) },
      onPickpocketSilver(amt) {
        if (sceneMode !== 'raid' || amt <= 0) return
        raidSilver += amt
        audio.playLoot()
        mapUI.spawnFloatingText(hero.pos, `窃得碎银 +${amt}`, '#8ef5c8')
      },
      onShopSecurityTriggered(shopId, reason, loud) { triggerShopSecurity(shopId, reason, loud) },
      onEnemyLostTarget(enemy) {
        const stillChased = enemies.some((other) => other !== enemy && !other.dead && other.alertState === 'combat')
        if (!stillChased && simTime - lastDisengageNoticeTime > 2.5) {
          lastDisengageNoticeTime = simTime
          mapUI.spawnFloatingText(hero.pos, '已甩脱追兵', '#9ae2a4')
          if (audio.playDisengage) audio.playDisengage()
        }
      },
      onEnemyKilled(enemy, killedByRival = false) {
        if (!killedByRival) {
          raidKills++
          markTutorialStep('fought')
          if (audio.playEnemyDown) audio.playEnemyDown()
          if (enemy.shopId && !alertedShops.has(enemy.shopId)) {
            triggerShopSecurity(enemy.shopId, `击伤店内${enemy.name}`, false)
          } else if (enemy.faction === 'imperial' && (wantedStars > 0 || enemy.isPolice) && wantedCombatEscCd <= 0 && wantedStars < 5) {
            wantedCombatEscCd = 14
            addWanted(1, `斩杀官府${enemy.name}`)
          }
        }
        const table = enemy.tier === 'boss' ? 'shrineVault' : enemy.tier === 'bandit' ? 'banditBody' : 'soldierBody'
        const forced = enemy.tier === 'boss' ? createItemInstance('halberd') : null
        const drop = world.addLootContainer(`${enemy.name}包袱`, enemy.tier === 'boss' ? 'goldChest' : 'supplyCrate', table, enemy.pos.x, enemy.pos.z, 0, 1, 2, forced)
        drop.revealedCount = 0
        if (!killedByRival) showToast(`击溃【${enemy.name}】，地上遗落包袱`, 2.2)
      },
      onJarBroken(jar) {
        if (jar && jar.isOilJar) {
          const hits = detonateFireBlast(jar.x, jar.y, jar.z, 5.8, 68, '火油爆燃!')
          showToast(hits > 0 ? `打破【火油坛】烈焰炸飞 ${hits} 名敌兵！` : '打破【火油坛】，烈焰席卷四周！', 2.6)
        } else if (Math.random() < 0.58) {
          addOrDropItem(Math.random() < 0.5 ? 'wine' : 'timber')
        }
      },
      onCheckNpcHits(heroPos, fwd, reach, hitSet) {
        if (sceneMode !== 'raid') return
        for (const s of world.shopkeepers || []) {
          const npc = s.npcObj
          if (!npc || npc.hidden || hitSet.has(`shop_${s.id}`)) continue
          const dx = npc.pos.x - heroPos.x, dz = npc.pos.z - heroPos.z
          const dist = Math.hypot(dx, dz)
          if (dist <= reach + 0.55) {
            const dot = dist > 0.01 ? (dx * fwd.x + dz * fwd.z) / dist : 1
            if (dot > -0.1 || dist < 1.5) {
              hitSet.add(`shop_${s.id}`)
              if (!s.robbed) {
                executeShopRobbery(s, true)
              } else if (npc.state === 'flee_bell' || npc.state === 'fled') {
                subdueShopkeeper(s, '截停制伏')
              } else if (npc.state === 'cower') {
                npc.flashHit(heroPos, 1.8)
                npc.say('别打了！真的全交出来了！好汉饶命！', 3.0, '#ffd878')
                audio.playPanicVoice()
              }
            }
          }
        }
        for (const enc of encounters || []) {
          const npc = enc.npcObj
          if (!npc || npc.hidden || hitSet.has(`enc_${enc.id}`)) continue
          const dx = npc.pos.x - heroPos.x, dz = npc.pos.z - heroPos.z
          const dist = Math.hypot(dx, dz)
          if (dist <= reach + 0.55) {
            const dot = dist > 0.01 ? (dx * fwd.x + dz * fwd.z) / dist : 1
            if (dot > -0.1 || dist < 1.5) {
              hitSet.add(`enc_${enc.id}`)
              handleEncounterNpcDirectHit(enc)
            }
          }
        }
      },
    }

    if (outcomeStinger) {
      outcomeStinger.elapsed += rawDt
      const slowScale = outcomeStinger.mode === 'victory' ? 0.26 : 0.16
      const slowDt = rawDt * slowScale
      if (hero) {
        if (hero.dead) hero.update(rawDt, new THREE.Vector3(), false, false, world, [], callbacks, liveMood)
        if (outcomeStinger.mode === 'victory') {
          camZoom = Math.min(16.5, camZoom + rawDt * 1.15)
          camYaw += rawDt * 0.12
        } else {
          camZoom = Math.max(8.8, camZoom - rawDt * 0.65)
        }
      }
      for (const e of enemies) if (!e.dead) e.update(slowDt, hero, world, callbacks, enemies, allies, arrowSys)
      if (!outcomeStinger.finishing && outcomeStinger.elapsed >= outcomeStinger.totalSec) {
        finishOutcomeStingerNow()
      }
    }

    if (!isBlockingModalOpen()) {
      const moveInput = computeMoveInput()
      const sprinting = isKeybindHeld('sprint') || Boolean(mobileCtrl?.isEnabled() && mobileCtrl.getMoveVector().sprint)
      const crouching = sceneMode === 'raid' && (stealthToggle || keys.has('ControlLeft') || keys.has('ControlRight'))

      if (sceneMode === 'camp') {
        if (moveInput.lengthSq() > 0.02) campFocusPlotId = null
        if (hero.isRangedWeapon && hero.rangedState === 'draw') hero.updateRangedAim(getMouseAimDir())
        hero.update(dt, moveInput, sprinting, false, world, [], callbacks, liveMood, arrowSys)
        if (arrowSys && arrowSys.arrows.length > 0) arrowSys.update(dt, hero, [], [], world, callbacks)
        hero.hp = hero.maxHp; hero.warmth = 100; hero.bleeding = false
        for (const r of campResidents) r.update(dt, hero, world)
        for (const v of campRefugees) v.update(dt, hero, world)
        activeInteract = findNearestCampInteraction()
      } else if (sceneMode === 'blackmarket') {
        hero.update(dt, moveInput, sprinting, false, world, [], callbacks, liveMood)
        hero.hp = hero.maxHp; hero.warmth = 100; hero.bleeding = false
        for (const vn of world.vendorNpcs || []) {
          if (vn.npcObj && !vn.npcObj.hidden) vn.npcObj.update(dt, hero, world)
        }
        activeInteract = findNearestBlackMarketInteraction()
      } else {
        if (liveLoot && moveInput.lengthSq() > 0.1) closeLiveLoot()
        prevHp = hero.hp; prevWarmth = hero.warmth
        if (hero.isRangedWeapon && hero.rangedState === 'draw') {
          const liveAim = resolveCombatAimDir(Math.min(hero.rangedRange || 17.5, 17.5), getMobileFallbackAimDir())
          hero.updateRangedAim(liveAim)
        }
        hero.update(dt, moveInput, sprinting, crouching, world, enemies, callbacks, liveMood, arrowSys)

        const wtVision = [1.0, 1.15, 1.30, 1.45, 1.60, 1.75][Math.min(5, save.camp?.watchtower || 0)] || 1.0
        mapUI.explore(hero.pos.x, hero.pos.z, (liveMood.id === 'blizzardNight' ? 18 : 24) * wtVision)

        const worldDt = dt * (skillMgr ? skillMgr.cinema.worldTimeScale : 1.0)
        for (const al of allies) al.update(worldDt, hero, enemies, world, arrowSys, callbacks, skillMgr)
        for (const e of enemies) e.update(worldDt, hero, world, callbacks, enemies, allies, arrowSys)
        arrowSys.update(worldDt, hero, enemies, allies, world, callbacks)

        // Living Shopkeeper & Encounter NPC updates (fleeing to alarm gong, trembling cower, warnings!)
        for (const s of world.shopkeepers || []) {
          if (!s.npcObj || s.npcObj.hidden) continue
          const sz = world.shopZones?.find((z) => z.shopId === s.id)
          const inRestricted = sz && sz.restrictedZone && hero.pos.x > sz.restrictedZone.minX && hero.pos.x < sz.restrictedZone.maxX && hero.pos.z > sz.restrictedZone.minZ && hero.pos.z < sz.restrictedZone.maxZ
          s.npcObj.update(dt, hero, world, {
            fleeSpeed: s.personality === 'clerk_alarm' ? 4.85 : 4.25,
            warnRestricted: inRestricted ? '喂！后堂金库闲人止步！' : null,
            fleeBarks: s.personality === 'clerk_alarm'
              ? ['大胆刁民！鸣锣调禁军！', '劫大名府官银啦！格杀勿论！', '官爷快来！强盗在税库！']
              : ['救命啊！强盗抢当铺啦！', '护院！快拦住这杀才！', '鸣锣告官——抢劫啦！'],
            onReachedBell: () => {
              audio.playGongAlarm()
              s.npcObj.say('官爷快来抓贼啊！强盗就在店里！', 4.0, '#ff6248')
              mapUI.spawnFloatingText(s.npcObj.pos, '鸣锣告官成功!', '#ff4838')
              if (pendingShopAlarm && pendingShopAlarm.shopId === s.id) {
                pendingShopAlarm.timer = Math.min(pendingShopAlarm.timer, 0.05)
              } else {
                addWanted(BALANCE.wanted.robberyWantedGain, `${s.name}冲出门外鸣锣告官`)
                spawnPoliceWave()
              }
            },
          })
        }
        for (const enc of encounters || []) {
          if (enc.npcObj && !enc.npcObj.hidden) enc.npcObj.update(dt, hero, world)
        }

        // Pending Shop Alarm Bell (Store Security acts FIRST -> Fleeing Shopkeeper accelerates gong!)
        if (pendingShopAlarm) {
          const shopAliveGuards = enemies.some((e) => !e.dead && e.shopId === pendingShopAlarm.shopId)
          const shopObj = world.shopkeepers?.find((s) => s.id === pendingShopAlarm.shopId)
          const keeperSubduedOrGone = !shopObj || !shopObj.npcObj || shopObj.npcObj.subdued || shopObj.npcObj.hidden
          if (!shopAliveGuards && keeperSubduedOrGone) {
            showToast(`已制伏【${pendingShopAlarm.shopName}】掌柜与护院，成功掐断告官警报！`, 3.2)
            pendingShopAlarm = null
            updateSecurityBanner()
          } else {
            const clerkBoost = shopObj && shopObj.personality === 'clerk_alarm' && shopObj.npcObj?.state === 'flee_bell' ? 1.8 : 1.0
            pendingShopAlarm.timer -= dt * clerkBoost
            updateSecurityBanner()
            if (pendingShopAlarm.timer <= 0) {
              const alarm = pendingShopAlarm
              pendingShopAlarm = null
              updateSecurityBanner()
              audio.playGongAlarm()
              addWanted(alarm.stars, `${alarm.shopName}鸣锣告官 (${alarm.reason})`)
              spawnPoliceWave()
            }
          }
        }

        // GTA 1–5★ Wanted Police Waves & Hide-to-Cool Star Decay
        if (wantedCombatEscCd > 0) wantedCombatEscCd -= dt
        if (wantedStars > 0) {
          const spotted = enemies.some((e) => !e.dead && e.alertState === 'combat' && Math.hypot(e.pos.x - hero.pos.x, e.pos.z - hero.pos.z) < 28)
          if (spotted) {
            wantedCooldownTimer = BALANCE.wanted.cooldownDecaySec / getWatchtowerDecaySpeed()
            if (!extracting) {
              wantedWaveTimer -= dt
              if (wantedWaveTimer <= 0) {
                spawnPoliceWave()
                wantedWaveTimer = Math.max(7.0, BALANCE.wanted.waveIntervalBase - (wantedStars - 1) * 2.5) * getWatchtowerWaveSlow()
              }
            }
          } else {
            wantedCooldownTimer -= dt
            if (wantedCooldownTimer <= 0) {
              wantedStars = Math.max(0, wantedStars - 1)
              if (wantedStars > 0) {
                wantedCooldownTimer = BALANCE.wanted.cooldownDecaySec / getWatchtowerDecaySpeed()
                showToast(`隐匿甩开追捕，官府通缉降至 ${wantedStars}★！`, 2.6)
              } else showToast('官府追捕警报已彻底解除！', 2.8)
            }
          }
          updateWantedHUD(spotted)
        }

        if (hero.dead) finishRaid(false, false, hero.deathCause || '重伤力竭阵亡')

        // Tutorial live dodge detection + low-HP healing reminder!
        if (activeMapDef?.isTutorial) {
          const isDodging = hero.state === 'dodge'
          if (isDodging && !tutorialPrevDodgeState && tutorialStage === 2) {
            markTutorialStep('dodged')
          }
          tutorialPrevDodgeState = isDodging
          if (!tutorialHealTipped && hero.hp < hero.maxHp * 0.85 && tutorialStage >= 3) {
            tutorialHealTipped = true
            const isMobHeal = Boolean(mobileCtrl && mobileCtrl.isEnabled())
            getTutorialGuideNpc()?.say(isMobHeal ? '受了轻伤！点右侧药瓶图标立刻回血！' : '受了轻伤！按 [1] 或 [2] 用腰带干粮/绷带回血！', 4.5, '#96f5da')
            showToast(isMobHeal ? '点右侧快捷补给图标立刻止血回血' : '按 [1] 或 [2] 使用腰带干粮 / 绷带止血回血', 3.0)
          }
        }

        if (liveLoot) {
          const c = liveLoot.container, searchDur = hasShiqianActive() ? 0.28 : 0.48
          if (Math.hypot(hero.pos.x - c.x, hero.pos.z - c.z) > 3.6 || c.items.length === 0) closeLiveLoot()
          else if (c.revealedCount < c.items.length) {
            liveLoot.revealTimer += dt
            if (liveLoot.revealTimer >= searchDur) { liveLoot.revealTimer = 0; c.revealedCount++; audio.playSearchTick() }
            renderLiveLootDrawer()
          }
        }

        if (extracting) {
          const dEx = Math.hypot(hero.pos.x - extracting.zone.x, hero.pos.z - extracting.zone.z)
          const innerR = extracting.zone.radius + 2.2
          const outerLeashR = extracting.zone.radius + 6.5
          const maxGrace = 4.5
          if (dEx > outerLeashR) {
            world.setExtractFireLit(extracting.zone.id, false); effects.setSignalSmoke(null)
            extracting = null; extractBanner.classList.remove('show'); showToast('已远离撤离点，岸火熄灭、撤离中断！')
          } else if (dEx > innerR) {
            // Tactical dodge/kite buffer: pause countdown & keep progress intact for 4.5s!
            extracting.leaveGrace = (extracting.leaveGrace || 0) + dt
            if (extracting.leaveGrace >= maxGrace) {
              world.setExtractFireLit(extracting.zone.id, false); effects.setSignalSmoke(null)
              extracting = null; extractBanner.classList.remove('show'); showToast('离开火圈过久，岸火熄灭、撤离中断！')
            } else {
              extractBanner.classList.add('show')
              extractTitle.textContent = `${extracting.zone.short} · 暂离火圈（进度保留 · ${(maxGrace - extracting.leaveGrace).toFixed(1)}s 内返回）`
              extractFill.style.width = `${Math.min(100, ((extracting.duration - extracting.remaining) / extracting.duration) * 100).toFixed(1)}%`
            }
          } else {
            extracting.leaveGrace = 0
            extracting.remaining -= dt; extracting.elapsed += dt; extracting.drumTick += dt
            if (!activeMapDef.isTutorial && !extracting.isTunnel && !extracting.wave1Done && extracting.elapsed >= (extracting.highHeat ? 2.2 : 2.6)) {
              extracting.wave1Done = true
              spawnExtractionInterceptors(extracting.zone, 1, extracting)
            }
            if (!activeMapDef.isTutorial && !extracting.isTunnel && extracting.highHeat && !extracting.wave2Done && extracting.duration >= 10 && extracting.elapsed >= 7.2) {
              extracting.wave2Done = true
              spawnExtractionInterceptors(extracting.zone, 2, extracting)
            }
            if (extracting.drumTick >= 1.45) { extracting.drumTick = 0; audio.playDrumPulse() }
            extractBanner.classList.add('show')
            extractTitle.textContent = `${extracting.zone.short} · ${extracting.modeLabel || '坚守撤离'} ${Math.max(0, extracting.remaining).toFixed(1)} 秒`
            extractFill.style.width = `${Math.min(100, ((extracting.duration - extracting.remaining) / extracting.duration) * 100).toFixed(1)}%`
            if (extracting.remaining <= 0) finishRaid(true)
          }
        } else extractBanner.classList.remove('show')

        document.body.classList.toggle('crisis-active', Boolean(
          extracting || wantedStars > 0 || securityBarEl?.classList.contains('show') || raidUrgentBannerEl?.classList.contains('show'),
        ))
        activeInteract = liveLoot ? null : findNearestRaidInteraction()
      }
    }

    if (sceneMode === 'camp' && activePlotDrawer && hero) {
      for (const r of campResidents) r.update(dt, hero, world)
      for (const v of campRefugees) v.update(dt, hero, world)
    }

    // Update 《大侠立志传》 Sleek Top Status Ribbon, Delayed-Damage HP Ghost Bar & 12-Shichen Ring
    if (hero) {
      const isMobHud = Boolean(mobileCtrl && mobileCtrl.isEnabled())
      hudPoi.textContent = getCurrentAreaName()
      hudLootVal.textContent = sceneMode === 'camp'
        ? `寨库 ${save.totalSilver} 银`
        : isMobHud
          ? `${raidSilver + getTotalCarriedValue()} 银`
          : `盘缠 ${raidSilver} 银 · 携宝 ${getTotalCarriedValue()} 银`
      barStam.style.width = `${Math.max(0, hero.stamina)}%`

      if (sceneMode === 'raid') {
        if (hero.hp < prevHp - 0.05) hpRevealTimer = 3.2
        const hpPct = Math.max(0, Math.min(100, (hero.hp / hero.maxHp) * 100))
        liqHp.style.width = `${hpPct.toFixed(1)}%`
        if (hpGhostEl) hpGhostEl.style.width = `${hpPct.toFixed(1)}%`
        numHp.textContent = `${Math.ceil(hero.hp)}`
        liqWarmth.style.width = `${Math.max(0, Math.min(100, hero.warmth)).toFixed(1)}%`
        numWarmth.textContent = `${Math.ceil(hero.warmth)}`

        if (hpStatusWordEl) hpStatusWordEl.textContent = hero.bleeding ? '流血不止' : hpPct > 72 ? '生龙活虎' : hpPct > 35 ? '轻伤负痛' : '重伤垂危'
        if (wmStatusWordEl) wmStatusWordEl.textContent = hero.nearFire ? '烤火回暖' : hero.warmth > 58 ? '暖意尚足' : hero.warmth > 28 ? '寒意渐侵' : '严寒刺骨'
        if (stamStatusWordEl) stamStatusWordEl.textContent = hero.sprintExhausted ? '力竭喘息' : hero.stamina > 45 ? '步履轻健' : '气喘吁吁'

        badgeHp.classList.toggle('danger', hero.bleeding || hero.hp < 32)
        const isCold = hero.warmth < 32
        liqWarmth.classList.toggle('cold', isCold); badgeWarmth.classList.toggle('freezing', isCold)
        badgeHp.classList.toggle('calm', hpPct > 78 && !hero.bleeding && hpRevealTimer <= 0)
        badgeWarmth.classList.toggle('calm', hero.warmth > 52 && !hero.nearFire)

        setTrendArrow(arrHp, hero.bleeding || hero.hp - prevHp < -0.005 ? 'down' : hero.hp - prevHp > 0.004 ? 'up' : null)
        setTrendArrow(arrWarmth, hero.nearFire || hero.warmth - prevWarmth > 0.01 ? 'up' : (!hero.inShelter && liveMood.chillRate > 0.5) || hero.warmth - prevWarmth < -0.01 ? 'cold-down' : null)

        const maxDur = activeMapDef.durationSec || BALANCE.raid.durationSec || 540
        const remSec = Math.max(0, maxDur - raidTime)
        const frac = Math.min(1, raidTime / maxDur)
        const cycleDeg = frac * 360
        clockHand.setAttribute('transform', `rotate(${cycleDeg.toFixed(1)} 72 72)`)
        if (blizzardArcEl) blizzardArcEl.setAttribute('stroke-dashoffset', `${(430 * (1 - frac)).toFixed(1)}`)
        hudPhase.textContent = liveMood.label ? liveMood.label.split(' · ')[0] : '残阳'
        hudClock.textContent = formatClock(remSec)
        hudCountdown.textContent = formatClock(remSec)
        hudLockoutLbl.textContent = isMobHud
          ? (remSec <= 60 ? '封山' : '')
          : (ferryFrozen ? (activeMapDef.freezeLabel || '冰渡已封 · 封山') : (activeMapDef.lockoutLabel || '暴雪封山'))
        raidLockoutRow.classList.toggle('warn', remSec <= 90 && remSec > 45)
        raidLockoutRow.classList.toggle('urgent', remSec <= 45)
        if (raidUrgentBannerEl) {
          const showUrgent = remSec <= 45 && !extracting
          raidUrgentBannerEl.classList.toggle('show', showUrgent)
          if (showUrgent) {
            if (raidUrgentLblEl) raidUrgentLblEl.textContent = `${activeMapDef.lockoutLabel || '暴雪即将封山'} · 速赴撤离点`
            if (raidUrgentTimeEl) raidUrgentTimeEl.textContent = formatClock(remSec)
          }
        }
        stealthTabBtn.classList.toggle('active', Boolean(hero.stealth))

        const tags = []
        if (hero.bleeding) tags.push('<span class="srib srib-bleed">流血</span>')
        if (hero.blizzardSurge) tags.push('<span class="srib srib-cold">寒潮×2</span>')
        if (hero.warmth < 25) tags.push('<span class="srib srib-cold">失温</span>')
        if (hero.carryingHeavy) tags.push('<span class="srib srib-code">重宝负重</span>')
        if (hero.isRangedWeapon && hero.rangedState === 'draw') tags.push(`<span class="srib srib-code">${hero.rangedMode === 'crossbow' ? '瞄准缓行' : '拉弓缓行'}</span>`)
        else if (hero.isRangedWeapon && hero.rangedState === 'reload') tags.push('<span class="srib srib-code">弩机上弦</span>')
        else if (hero.isRangedWeapon && hero.rangedMode === 'crossbow' && !hero.crossbowLoaded) tags.push('<span class="srib srib-cold">弩弦未上</span>')
        if (hero.nearFire) tags.push('<span class="srib srib-warm">炭火</span>')
        else if (hero.inShelter) tags.push('<span class="srib srib-good">避风</span>')
        if (hero.stealth) tags.push('<span class="srib srib-good">潜行</span>')
        if (raidRescuedRefugees > 0) tags.push(`<span class="srib srib-good">义救流民 ×${raidRescuedRefugees}</span>`)
        if (hero.activeBuff) tags.push(`<span class="srib srib-warm">${hero.activeBuff.name}</span>`)
        for (const vid of knownCodes) {
          if (world && world.vaultCodes && world.vaultCodes[vid]) {
            tags.push(`<span class="srib srib-code">${getVaultShortName(vid)}:${world.vaultCodes[vid]}</span>`)
          }
        }
        statusTagsEl.innerHTML = tags.join('')
        updateAllyHudStrip()
      }
    }

    if (!scene || !world || !hero) return

    globalUniforms.uHeroPos.value.copy(hero.pos)
    world.update(dt, simTime, liveMood, hero.pos)
    effects.update(dt, simTime, hero.pos, liveMood.snowIntensity)
    if (skillMgr) {
      skillMgr.update(dt, hero, pixelRenderer.camera)
      pixelRenderer.applySkillPostGrade(skillMgr.envGrade)
      updateSkillCooldownUI()
    }
    const lowVital = !titleOpen && sceneMode === 'raid' && hero && (hero.hp <= hero.maxHp * 0.42 || hero.warmth < 22 || hero.bleeding || Boolean(extracting))
    const criticalVital = !titleOpen && sceneMode === 'raid' && hero && (hero.hp <= hero.maxHp * 0.28 || hero.bleeding)
    const rawBattle = !titleOpen && sceneMode === 'raid' && (
      Boolean(extracting && !extracting.isTunnel)
      || wantedStars > 0
      || enemies.some((e) => !e.dead && e.alertState === 'combat' && hero && Math.hypot(e.pos.x - hero.pos.x, e.pos.z - hero.pos.z) < 18)
    )
    if (rawBattle) {
      combatBgmEngageTimer = Math.min(2.0, (combatBgmEngageTimer || 0) + rawDt)
      combatBgmHoldTimer = 5.0
    } else {
      combatBgmEngageTimer = 0
      combatBgmHoldTimer = Math.max(0, (combatBgmHoldTimer || 0) - rawDt)
    }
    const activeBattle = sceneMode === 'raid' && !titleOpen && (combatBgmEngageTimer >= 1.1 || (combatBgmHoldTimer > 0 && audio.musicState === 'raid_combat'))
    const desiredMusic = titleOpen ? 'title' : (sceneMode === 'camp' || sceneMode === 'blackmarket') ? 'camp' : activeBattle ? 'raid_combat' : 'raid_explore'
    const duckBgm = Boolean(cutsceneOpen || campDlgOpen || activeEncounter || pauseModalOpen || stashModalOpen || activeBmVendorId || departModalOpen || activePlotDrawer || invOpen)
    audio.updateSpatial(dt, hero.pos, world.hearths, liveMood.snowIntensity, Boolean(hero?.inShelter), Boolean(lowVital), Boolean(criticalVital), {
      musicState: desiredMusic,
      isUrban: Boolean(activeMapDef && activeMapDef.isUrban),
      duckBgm,
    })

    // Screen-Edge Blood / Frost Danger Vignette & Channeled Healing Bar!
    if (dangerVignetteEl) {
      const showBlood = !titleOpen && sceneMode === 'raid' && hero && !hero.dead && (hero.bleeding || hero.hp <= hero.maxHp * 0.42)
      const showFrost = !showBlood && !titleOpen && sceneMode === 'raid' && hero && !hero.dead && hero.warmth <= 22
      dangerVignetteEl.classList.toggle('blood', Boolean(showBlood))
      dangerVignetteEl.classList.toggle('frost', Boolean(showFrost))
      dangerVignetteEl.style.opacity = showBlood ? (hero.hp <= hero.maxHp * 0.25 ? '1' : '0.78') : showFrost ? '0.82' : '0'
    }
    if (channelBarEl) {
      if (!titleOpen && sceneMode === 'raid' && hero && hero.consumeChannel) {
        const ch = hero.consumeChannel
        const rem = Math.max(0, ch.duration - ch.elapsed)
        channelBarEl.classList.add('show')
        channelBarEl.classList.remove('is-ranged-draw', 'is-ranged-reload')
        channelTitleEl.textContent = `${ch.label} ${rem.toFixed(1)}s`
        channelFillEl.style.width = `${Math.min(100, (ch.elapsed / ch.duration) * 100).toFixed(1)}%`
      } else if (!titleOpen && (sceneMode === 'raid' || sceneMode === 'camp') && hero && hero.isRangedWeapon && (hero.rangedState === 'draw' || hero.rangedState === 'reload')) {
        const isReload = hero.rangedState === 'reload'
        const dur = isReload ? hero.rangedReloadTime : hero.rangedDrawTime
        const rem = Math.max(0, dur - hero.rangedTimer)
        const pct = Math.min(100, (hero.rangedTimer / Math.max(0.05, dur)) * 100)
        channelBarEl.classList.add('show')
        channelBarEl.classList.toggle('is-ranged-draw', !isReload)
        channelBarEl.classList.toggle('is-ranged-reload', isReload)
        channelTitleEl.textContent = isReload
          ? `神臂弩上弦 ${rem.toFixed(1)}s · 移速减缓`
          : hero.rangedMode === 'crossbow'
            ? `神臂弩瞄准 ${rem.toFixed(1)}s · 移速减缓`
            : `拉弓上弦 ${rem.toFixed(1)}s · 移速减缓`
        channelFillEl.style.width = `${pct.toFixed(1)}%`
      } else {
        channelBarEl.classList.remove('show', 'is-ranged-draw', 'is-ranged-reload')
      }
    }

    let desiredFocus
    if (titleOpen) {
      desiredFocus = new THREE.Vector3(1.2, getCampTerrainHeight(0, 0) + 1.15, 0.8)
    } else if (sceneMode === 'camp' && activePlotDrawer) {
      // Frame the active 3D building prominently on the BRIGHT LEFT 70% while right drawer is open!
      const plot = CAMP_WORLD.plots.find((p) => p.id === activePlotDrawer)
      const anchorX = plot ? plot.x : activePlotDrawer === 'gate' ? CAMP_WORLD.departureGate.x : CAMP_WORLD.stashChestPos.x
      const anchorZ = plot ? plot.z : activePlotDrawer === 'gate' ? CAMP_WORLD.departureGate.z : CAMP_WORLD.stashChestPos.z
      const rightX = Math.cos(camYaw) * 3.1
      const rightZ = -Math.sin(camYaw) * 3.1
      desiredFocus = new THREE.Vector3(anchorX + rightX, getCampTerrainHeight(anchorX, anchorZ) + 1.9, anchorZ + rightZ)
    } else if (sceneMode === 'camp' && campFocusPlotId) {
      const plot = CAMP_WORLD.plots.find((p) => p.id === campFocusPlotId)
      desiredFocus = plot
        ? new THREE.Vector3(plot.x * 0.45, getCampTerrainHeight(plot.x, plot.z) + 1.4, plot.z * 0.45)
        : new THREE.Vector3(hero.pos.x, hero.pos.y + 1.25, hero.pos.z)
    } else if (sceneMode === 'blackmarket') {
      desiredFocus = new THREE.Vector3(hero.pos.x * 0.72, hero.pos.y + 1.25, hero.pos.z - 5.2)
    } else {
      desiredFocus = new THREE.Vector3(hero.pos.x, hero.pos.y + 1.25, hero.pos.z)
    }
    camTarget.lerp(desiredFocus, Math.min(1, rawDt * 8.5))
    shakeMag = Math.max(0, shakeMag - rawDt * 2.0)
    shakeOffset.set((Math.random() - 0.5) * shakeMag, (Math.random() - 0.5) * shakeMag * 0.6, (Math.random() - 0.5) * shakeMag)

    const sZoom = skillMgr ? skillMgr.cinema.zoomDelta : 0
    const sPitch = skillMgr ? skillMgr.cinema.pitchDelta : 0
    pixelRenderer.updateCamera(camTarget, camYaw, camPitch + sPitch, Math.max(6.8, camZoom + sZoom), shakeOffset)
    pixelRenderer.render(scene, camTarget, world.waterMeshes)
    if (cutsceneOpen) drawOpeningAtmosphere(cutsceneCanvas, cutsceneIdx, simTime)

    if (mobileCtrl) {
      mobileCtrl.syncUI({
        visible: !titleOpen && !loadingBusy && !isBlockingModalOpen() && !outcomeStinger,
        sceneMode,
        activeInteract,
        stealthOn: stealthToggle,
        isRanged: Boolean(hero?.isRangedWeapon),
        rangedState: hero?.rangedState || null,
      })
    }

    if (!titleOpen) {
      const shownInteract = isBlockingModalOpen() ? null : activeInteract
      if (sceneMode === 'camp') {
        if (mobileCtrl && mobileCtrl.isEnabled()) {
          if (campPinLayerEl && campPinLayerEl.childElementCount > 0) {
            campPinLayerEl.innerHTML = ''
            campPinLayerEl.dataset.sig = ''
          }
        } else if (!stashModalOpen && !activePlotDrawer && !departModalOpen && !raidResultOpen) {
          mapUI.renderCampFacilityPins(
            pixelRenderer.camera,
            CAMP_WORLD.plots,
            save.camp,
            selectedCampPlotId,
            campPinLayerEl,
            [{ id: 'blackmarket', label: '鬼市黑坊', sub: '东坡独立黑市', x: CAMP_WORLD.eastMarketGate.x, z: CAMP_WORLD.eastMarketGate.z, yOffset: 4.9 }],
          )
        }
        mapUI.renderWorldLabels(pixelRenderer.camera, hero, [], shownInteract, rawDt)
      } else if (sceneMode === 'blackmarket') {
        if (!stashModalOpen && !activeBmVendorId) {
          mapUI.renderBlackMarketPins(
            pixelRenderer.camera,
            BLACK_MARKET_WORLD.vendors,
            BLACK_MARKET_WORLD.returnGate,
            getBlackMarketTerrainHeight,
            campPinLayerEl,
          )
        }
        mapUI.renderWorldLabels(pixelRenderer.camera, hero, [], shownInteract, rawDt)
      } else {
        const lockRange = hero?.isRangedWeapon ? Math.min(hero.rangedRange || 17.5, 17.5) : MELEE_LOCK_RANGE
        const locked = findNearestLockEnemy(lockRange)
        mapUI.lockedEnemyId = locked ? locked.enemy.id : null
        mapUI.renderMinimap(hero, enemies, world, camYaw, allies, hasShiqianActive())
        mapUI.renderFullMap(hero, enemies, world)
        mapUI.renderWorldLabels(pixelRenderer.camera, hero, enemies, shownInteract, rawDt, world.shopkeepers, encounters, allies)
      }
    }
  }

  requestAnimationFrame(frame)
}

boot()
