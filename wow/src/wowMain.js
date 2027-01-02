import * as THREE from 'three'
import { WOW_ICONS, WOW_QILIN_ENDCAP } from './wowAssets.js'
import {
  WOW_RARITY, WOW_ZONES, WOW_SKILLS, WOW_ITEMS,
  WOW_FACTION_TIERS, WOW_RECRUITS, WOW_QUESTS,
} from './wowData.js'
import {
  WOW_ROADS, getWowTerrainHeight, getWowZoneAt,
  buildWowCharacterRig, buildWowHorseRig, buildWowWorld,
} from './wowWorld.js'
import { WowAudioEngine } from './wowAudio.js'
import { PORTRAIT_ASSETS } from '../../src/portraitAssets.js'
import { WORLD_MAP_ART, EXTRA_PORTRAITS } from '../../src/worldMapArt.js'

const SAVE_KEY = 'shuihu_wow_save_v1'

function getPortrait(key) {
  if (key === 'luzhishen') return PORTRAIT_ASSETS.monk || EXTRA_PORTRAITS.zhenghu
  if (EXTRA_PORTRAITS[key]) return EXTRA_PORTRAITS[key]
  if (PORTRAIT_ASSETS[key]) return PORTRAIT_ASSETS[key]
  return PORTRAIT_ASSETS.linchong
}

function detectMobile() {
  try {
    const q = new URLSearchParams(window.location.search).get('mobile')
    if (q === '1') return true
    if (q === '0') return false
  } catch { /* ignore */ }
  const primaryCoarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches
  const noHoverTouch = window.matchMedia && window.matchMedia('(hover: none)').matches && (navigator.maxTouchPoints || 0) > 0
  return Boolean(primaryCoarse || noHoverTouch)
}

function createFreshState() {
  return {
    level: 12,
    xp: 0,
    silver: 120,
    equip: { weapon: 'iron_sabre', armor: 'hemp_cloak', trinket: null },
    bag: ['roast_beef'],
    acceptedQuests: ['q1_cangzhou'],
    completedQuests: [],
    questProgress: { q1_cangzhou: { kill_cangzhou: 0 } },
    hiredRecruits: ['zhenghu'],
    partyIds: ['zhenghu'],
    openedChests: [],
  }
}

function loadState() {
  try {
    const raw = localStorage.getItem(SAVE_KEY)
    if (raw) {
      const s = JSON.parse(raw)
      if (s && typeof s === 'object' && s.equip) return { ...createFreshState(), ...s }
    }
  } catch { /* ignore */ }
  return createFreshState()
}

function bootWowGame() {
  const canvas = document.getElementById('wow-canvas')
  const audio = new WowAudioEngine()
  const state = loadState()
  const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)) } catch {} }

  let isMobile = detectMobile()
  let manualMobileOverride = null
  const getRealViewport = () => {
    const vv = window.visualViewport
    const w = Math.max(240, Math.round(vv ? Math.min(window.innerWidth, vv.width) : window.innerWidth))
    const h = Math.max(200, Math.round(vv ? Math.min(window.innerHeight, vv.height) : window.innerHeight))
    return { w, h }
  }
  const applyViewportClasses = () => {
    const { w, h } = getRealViewport()
    document.documentElement.style.setProperty('--app-w', `${w}px`)
    document.documentElement.style.setProperty('--app-h', `${h}px`)
    if (manualMobileOverride === null) isMobile = detectMobile()
    document.body.classList.toggle('is-mobile', isMobile)
    document.body.classList.toggle('is-portrait', h > w)
    document.body.classList.toggle('is-ultra-short-h', h <= 355)
    document.body.classList.toggle('is-short-h', h <= 460)
    document.body.classList.toggle('is-med-h', h <= 645)
    document.body.classList.toggle('is-compact-w', w <= 740)
    document.body.classList.toggle('is-xs-w', w <= 430)
    document.body.classList.toggle('is-tablet', isMobile && Math.min(w, h) >= 600 && Math.max(w, h) <= 1366)
    return { w, h }
  }
  const initVp = applyViewportClasses()
  const applyMobileClass = applyViewportClasses

  // =========================================================================
  // 1. HIGH-RES SMOOTH ANTIALIASED WOW THREE.JS RENDERER & LIGHTING
  // =========================================================================
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2))
  renderer.setSize(initVp.w, initVp.h)
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.12
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap

  const scene = new THREE.Scene()
  scene.fog = new THREE.Fog('#364d68', 68, 215)

  const computeResponsiveFov = (w = initVp.w, h = initVp.h) => {
    const asp = w / Math.max(1, h)
    return asp < 0.75 ? 68 : asp < 1.15 ? 60 : 54
  }
  const camera = new THREE.PerspectiveCamera(computeResponsiveFov(initVp.w, initVp.h), initVp.w / Math.max(1, initVp.h), 0.3, 380)

  const hemiLight = new THREE.HemisphereLight('#c4dcff', '#7d664e', 1.12)
  scene.add(hemiLight)

  // Subtle cool-sky rim/fill light so hero back-plates, pauldrons & snow hills have crisp WoW depth!
  const fillLight = new THREE.DirectionalLight('#92bce8', 0.48)
  fillLight.position.set(-38, 36, 44)
  scene.add(fillLight)

  const sunLight = new THREE.DirectionalLight('#ffe0b2', 1.55)
  sunLight.position.set(42, 68, -36)
  sunLight.castShadow = true
  sunLight.shadow.mapSize.set(2048, 2048)
  sunLight.shadow.camera.near = 10
  sunLight.shadow.camera.far = 210
  const sc = 64
  sunLight.shadow.camera.left = -sc; sunLight.shadow.camera.right = sc
  sunLight.shadow.camera.top = sc; sunLight.shadow.camera.bottom = -sc
  sunLight.shadow.bias = -0.0005
  scene.add(sunLight)
  scene.add(sunLight.target)

  const world = buildWowWorld(scene)

  // =========================================================================
  // 2. HERO STATS, RIG, MOUNT & SELECTION RING
  // =========================================================================
  function computeHeroStats() {
    const w = WOW_ITEMS[state.equip.weapon] || WOW_ITEMS.iron_sabre
    const a = WOW_ITEMS[state.equip.armor] || WOW_ITEMS.hemp_cloak
    const t = state.equip.trinket ? WOW_ITEMS[state.equip.trinket] : null
    const lvBonus = state.level - 12
    const maxHp = 560 + lvBonus * 65 + (w.hp || 0) + (a.hp || 0) + (t?.hp || 0)
    const atk = 32 + lvBonus * 5 + (w.atk || 0) + (a.atk || 0) + (t?.atk || 0)
    const crit = Math.min(60, 12 + lvBonus * 1.5 + (w.crit || 0) + (a.crit || 0) + (t?.crit || 0))
    const armor = 10 + lvBonus * 2 + (w.armor || 0) + (a.armor || 0) + (t?.armor || 0)
    const xpNeed = 300 + lvBonus * 120
    return { maxHp, atk, crit, armor, xpNeed, weaponItem: w, armorItem: a, trinketItem: t }
  }

  const heroRig = buildWowCharacterRig({
    bodyColor: '#32486c',
    pauldronColor: '#a67b42',
    cloakColor: '#9e2e24',
    weaponType: 'sabre',
    isHero: true,
    scale: 1.04,
  })
  scene.add(heroRig.root)

  const horseRig = buildWowHorseRig()
  horseRig.root.visible = false
  scene.add(horseRig.root)

  // Golden Iron-Guard Bubble Aura around Hero
  const shieldAura = new THREE.Mesh(
    new THREE.SphereGeometry(1.55, 16, 12),
    new THREE.MeshBasicMaterial({ color: '#ffd864', transparent: true, opacity: 0.22, wireframe: true, blending: THREE.AdditiveBlending, depthWrite: false }),
  )
  shieldAura.position.y = 1.2
  shieldAura.visible = false
  heroRig.root.add(shieldAura)

  const hero = {
    pos: new THREE.Vector3(0, getWowTerrainHeight(0, 10), 10),
    velY: 0,
    onGround: true,
    facing: Math.PI,
    hp: 620,
    maxHp: 620,
    qi: 45,
    maxQi: 100,
    mounted: false,
    shieldTimer: 0,
    slowTimer: 0,
    inCombatTimer: 0,
    swingAnim: 0,
    stepTimer: 0,
    gcdTimer: 0,
    cds: {},
    chargeProc: 0,
    casting: null, // { skill, target, elapsed, duration }
    autoAtkCd: 0,
  }

  function syncHeroVisuals(healFull = false) {
    const st = computeHeroStats()
    hero.maxHp = st.maxHp
    if (healFull) hero.hp = hero.maxHp
    else hero.hp = Math.min(hero.maxHp, hero.hp)
    heroRig.setWeaponVisual(st.weaponItem.weaponType || 'sabre', st.weaponItem.enchant || null)
    heroRig.setArmorColors(st.armorItem.pauldronColor, st.armorItem.cloakColor)
  }
  syncHeroVisuals(true)

  // Ground Target Selection Decal Ring (Crimson hostile / Emerald friendly / Gold neutral)
  const targetRingGrp = new THREE.Group()
  targetRingGrp.visible = false
  const ringMat = new THREE.MeshBasicMaterial({ color: '#ff3c2e', transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })
  const outerRing = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.18, 28), ringMat)
  outerRing.rotation.x = -Math.PI * 0.5
  targetRingGrp.add(outerRing)
  const innerRing = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.62, 24), ringMat)
  innerRing.rotation.x = -Math.PI * 0.5
  targetRingGrp.add(innerRing)
  scene.add(targetRingGrp)

  // =========================================================================
  // 3. FRIENDLY QUEST NPCs, ENEMIES, BOSSES & PARTY COMPANIONS
  // =========================================================================
  const entities = [] // unified clickable entities: { id, kind: 'npc'|'enemy'|'party', ... }
  let activeTarget = null
  let activeLootSource = null

  function spawnFriendlyNpc(cfg) {
    const rig = buildWowCharacterRig({
      bodyColor: cfg.bodyColor,
      pauldronColor: cfg.pauldronColor,
      cloakColor: cfg.cloakColor,
      weaponType: cfg.weapon || 'staff',
      isMonk: cfg.isMonk,
      isTaoist: cfg.isTaoist,
      hatType: cfg.hatType,
      scale: 1.05,
    })
    const y = getWowTerrainHeight(cfg.x, cfg.z)
    rig.root.position.set(cfg.x, y, cfg.z)
    rig.root.rotation.y = cfg.facing || 0
    scene.add(rig.root)
    const ent = {
      id: cfg.id,
      kind: 'npc',
      name: cfg.name,
      title: cfg.title,
      roleAction: cfg.roleAction, // 'quest' | 'hall'
      portraitKey: cfg.portraitKey,
      pos: new THREE.Vector3(cfg.x, y, cfg.z),
      facing: cfg.facing || 0,
      hp: 999,
      maxHp: 999,
      level: 20,
      rig,
      dead: false,
    }
    entities.push(ent)
    return ent
  }

  spawnFriendlyNpc({
    id: 'npc_zhugui', name: '旱地忽律 · 朱贵', title: '梁山接引使', roleAction: 'quest',
    portraitKey: 'innkeeper', x: 4.2, z: 3.4, facing: -0.7,
    bodyColor: '#4c3a28', pauldronColor: '#8e6c3c', cloakColor: '#5c3c22', weapon: 'staff',
  })
  spawnFriendlyNpc({
    id: 'npc_hall_master', name: '聚义忠义堂 · 招贤官', title: '分卷势力招揽', roleAction: 'hall',
    portraitKey: 'scout', x: -5.4, z: -7.5, facing: 0.4,
    bodyColor: '#7a221c', pauldronColor: '#d4a23c', cloakColor: '#9c2218', weapon: 'spear', hatType: 'helm',
  })
  spawnFriendlyNpc({
    id: 'npc_wusong', name: '行者 · 武松', title: '二龙山盟约使者', roleAction: 'quest',
    portraitKey: 'wusong', x: 73.5, z: -12.5, facing: -1.4,
    bodyColor: '#222630', pauldronColor: '#d49a38', cloakColor: '#b46e26', weapon: 'sabre',
  })

  // Enemies across Cangzhou, Erlong Ridge & Huangnigang!
  const ENEMY_SPAWNS = [
    // East Erlong Ridge scouts (Lv.12-13)
    { id: 'e_er1', type: 'cangzhou_guard', name: '禁军斥候', level: 12, x: 44, z: -10, hp: 280, atk: 24, xp: 68, silver: 24, drop: 'silver_pouch', body: '#36445c', pCol: '#6a788c', cloak: '#2c3648', weapon: 'sabre' },
    { id: 'e_er2', type: 'cangzhou_guard', name: '雪岭巡山兵', level: 13, x: 58, z: -26, hp: 310, atk: 26, xp: 74, silver: 26, drop: 'roast_beef', body: '#36445c', pCol: '#6a788c', cloak: '#2c3648', weapon: 'spear' },

    // North Cangzhou Grain Depot (Lv.14-16 + Silver-Dragon Elite 陆谦!)
    { id: 'e_cz1', type: 'cangzhou_guard', name: '沧州官军哨兵', level: 14, x: -8, z: -56, hp: 340, atk: 28, xp: 85, silver: 32, drop: 'silver_pouch', body: '#2c3e5e', pCol: '#7c8ca4', cloak: '#263450', weapon: 'spear' },
    { id: 'e_cz2', type: 'cangzhou_guard', name: '草料场甲士', level: 14, x: -24, z: -68, hp: 370, atk: 30, xp: 90, silver: 35, drop: 'wolf_pauldrons', body: '#2c3e5e', pCol: '#7c8ca4', cloak: '#263450', weapon: 'sabre' },
    { id: 'e_cz3', type: 'cangzhou_guard', name: '官仓弓弩手', level: 14, x: -10, z: -74, hp: 310, atk: 32, xp: 88, silver: 34, drop: 'roast_beef', body: '#32485c', pCol: '#7a8a9c', cloak: '#223244', weapon: 'bow' },
    { id: 'e_cz4', type: 'cangzhou_guard', name: '山神庙护卫', level: 15, x: -28, z: -86, hp: 410, atk: 33, xp: 98, silver: 40, drop: 'tiger_blades', body: '#2a3856', pCol: '#9a7a42', cloak: '#6e1e1a', weapon: 'axe' },
    {
      id: 'e_boss_luqian', type: 'boss_luqian', name: '高俅亲信 · 陆谦', level: 16, rank: 'elite',
      x: -20, z: -88, hp: 980, atk: 46, xp: 240, silver: 145, drop: 'tiger_blades',
      body: '#4a1c22', pCol: '#cfd8e4', cloak: '#8a1816', weapon: 'spear', scale: 1.24,
      portraitKey: 'scout', castSkillName: '寒狱裂地枪',
    },

    // South Huangnigang Pass (Lv.16-18 + Gold-Dragon World Boss 梁府提辖都头!)
    { id: 'e_hn1', type: 'huangni_guard', name: '生辰纲镖军', level: 16, x: 10, z: 54, hp: 460, atk: 36, xp: 112, silver: 48, drop: 'silver_pouch', body: '#4a3624', pCol: '#b68a3e', cloak: '#6e4c1c', weapon: 'spear' },
    { id: 'e_hn2', type: 'huangni_guard', name: '大名府禁军校尉', level: 17, x: 28, z: 68, hp: 520, atk: 40, xp: 128, silver: 56, drop: 'liangshan_gilded', body: '#4a2822', pCol: '#c6943c', cloak: '#7a2218', weapon: 'axe' },
    {
      id: 'e_boss_tixia', type: 'boss_tixia', name: '梁府提辖都头', level: 18, rank: 'boss',
      x: 24, z: 86, hp: 1580, atk: 58, xp: 420, silver: 260, drop: 'thunder_blade',
      body: '#2a1618', pCol: '#f0bc44', cloak: '#a81c16', weapon: 'axe', scale: 1.38,
      portraitKey: 'likui', castSkillName: '天威镇岳重劈',
    },
  ]

  function spawnEnemy(sp) {
    const rig = buildWowCharacterRig({
      bodyColor: sp.body,
      pauldronColor: sp.pCol,
      cloakColor: sp.cloak,
      weaponType: sp.weapon,
      enchantColor: sp.rank === 'boss' ? '#ff7c32' : sp.rank === 'elite' ? '#7ec8ff' : null,
      isElite: sp.rank === 'elite',
      isBoss: sp.rank === 'boss',
      hatType: 'helm',
      scale: sp.scale || 1.04,
    })
    const y = getWowTerrainHeight(sp.x, sp.z)
    rig.root.position.set(sp.x, y, sp.z)
    scene.add(rig.root)

    // Golden sparkle column shown when slain and carrying loot!
    const lootBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.45, 4.4, 10, 1, true),
      new THREE.MeshBasicMaterial({ color: '#ffdf6e', transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    )
    lootBeam.position.y = 2.2
    lootBeam.visible = false
    rig.root.add(lootBeam)

    // Boss AoE telegraph ground circle!
    const teleMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.4, 5.4, 28),
      new THREE.MeshBasicMaterial({ color: '#ff3428', transparent: true, opacity: 0.36, side: THREE.DoubleSide, depthWrite: false }),
    )
    teleMesh.rotation.x = -Math.PI * 0.5
    teleMesh.position.y = 0.12
    teleMesh.visible = false
    rig.root.add(teleMesh)

    const ent = {
      id: sp.id,
      kind: 'enemy',
      enemyType: sp.type,
      name: sp.name,
      level: sp.level,
      rank: sp.rank || 'normal',
      portraitKey: sp.portraitKey || 'merchant',
      spawnPos: new THREE.Vector3(sp.x, y, sp.z),
      pos: new THREE.Vector3(sp.x, y, sp.z),
      facing: Math.random() * Math.PI * 2,
      hp: sp.hp,
      maxHp: sp.hp,
      atk: sp.atk,
      xp: sp.xp,
      silver: sp.silver,
      dropItemId: sp.drop,
      castSkillName: sp.castSkillName || '蓄力重击',
      rig,
      lootBeam,
      teleMesh,
      dead: false,
      respawnTimer: 0,
      lootList: [],
      aggro: false,
      atkCd: 1.2,
      castTimer: 0,
      castDur: 0,
      specialCd: 6.5,
      slowTimer: 0,
      burnTimer: 0,
      burnTick: 0,
      stunTimer: 0,
      swingAnim: 0,
    }
    entities.push(ent)
    return ent
  }
  for (const sp of ENEMY_SPAWNS) spawnEnemy(sp)

  // Active 3D Party Companions (re-synced whenever party changes in 聚义厅!)
  let partyAllies = []
  function syncPartyCompanions() {
    for (const al of partyAllies) scene.remove(al.rig.root)
    partyAllies = []
    const ids = (state.partyIds || []).slice(0, 2)
    ids.forEach((id, idx) => {
      const def = WOW_RECRUITS.find((r) => r.id === id)
      if (!def) return
      const rig = buildWowCharacterRig({
        bodyColor: def.bodyColor,
        pauldronColor: def.pauldronColor,
        cloakColor: def.cloakColor,
        weaponType: def.weapon,
        enchantColor: def.tierId === 'tiangang' ? '#78e0ff' : def.tierId === 'hebei_lords' ? '#5ef2b8' : null,
        isMonk: id === 'luzhishen',
        isTaoist: id === 'gongsunsheng',
        scale: id === 'luzhishen' || id === 'lujunyi' ? 1.12 : 1.0,
      })
      const ox = hero.pos.x + (idx === 0 ? -2.4 : 2.4)
      const oz = hero.pos.z + 2.2
      const oy = getWowTerrainHeight(ox, oz)
      rig.root.position.set(ox, oy, oz)
      scene.add(rig.root)
      partyAllies.push({
        id: def.id,
        def,
        pos: new THREE.Vector3(ox, oy, oz),
        facing: hero.facing,
        hp: def.hp,
        maxHp: def.hp,
        atkCd: 0.9,
        swingAnim: 0,
        rig,
      })
    })
    renderPartyFrames()
  }

  // =========================================================================
  // 4. 3D SPELL VFX SYSTEM (Painterly Feathered Brush Rings, Arcs, Thunder Pillars!)
  // =========================================================================
  const activeVfx = []

  function buildPainterlyRingTex() {
    const c = document.createElement('canvas')
    c.width = 256; c.height = 256
    const ctx = c.getContext('2d')
    const cx = 128, cy = 128
    const g = ctx.createRadialGradient(cx, cy, 48, cx, cy, 124)
    g.addColorStop(0, 'rgba(255,255,255,0)')
    g.addColorStop(0.42, 'rgba(255,255,255,0.16)')
    g.addColorStop(0.72, 'rgba(255,255,255,0.85)')
    g.addColorStop(0.86, 'rgba(255,255,255,0.45)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 256, 256)
    // Painterly swirling brush wisps around ring
    ctx.strokeStyle = 'rgba(255,255,255,0.68)'
    for (let i = 0; i < 10; i++) {
      const a0 = (i / 10) * Math.PI * 2
      ctx.lineWidth = 4 + (i % 3) * 3
      ctx.beginPath()
      ctx.arc(cx, cy, 90 + (i % 3) * 7, a0, a0 + 0.42)
      ctx.stroke()
    }
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }

  function buildPainterlyArcTex() {
    const c = document.createElement('canvas')
    c.width = 256; c.height = 256
    const ctx = c.getContext('2d')
    const cx = 128, cy = 128
    for (let i = 0; i < 6; i++) {
      const g = ctx.createLinearGradient(0, 0, 256, 128)
      g.addColorStop(0, 'rgba(255,255,255,0)')
      g.addColorStop(0.5, `rgba(255,255,255,${0.25 + (i === 2 ? 0.65 : 0.2)})`)
      g.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.strokeStyle = g
      ctx.lineWidth = 18 - i * 2
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.arc(cx, cy, 78 + i * 7, -Math.PI * 0.48, Math.PI * 0.44)
      ctx.stroke()
    }
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }

  const TEX_RING_VFX = buildPainterlyRingTex()
  const TEX_ARC_VFX = buildPainterlyArcTex()

  function spawnRingVfx(x, z, color, maxR = 6.0, dur = 0.55) {
    const y = getWowTerrainHeight(x, z) + 0.18
    const mat = new THREE.MeshBasicMaterial({
      color, map: TEX_RING_VFX, transparent: true, opacity: 0.78,
      side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
    })
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat)
    mesh.rotation.x = -Math.PI * 0.5
    mesh.position.set(x, y, z)
    scene.add(mesh)
    activeVfx.push({
      t: 0, dur, mesh, mat,
      update(p, dt) {
        const sc = 0.5 + maxR * (1 - Math.pow(1 - p, 3))
        mesh.scale.setScalar(sc)
        mesh.rotation.z += dt * 4.5
        mat.opacity = 0.78 * (1 - p * p)
      },
    })
  }

  function spawnPillarVfx(x, z, color, height = 14, radius = 0.85, dur = 0.62) {
    const y = getWowTerrainHeight(x, z)
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.45, radius, height, 12, 1, true), mat)
    mesh.position.set(x, y + height * 0.5, z)
    scene.add(mesh)
    activeVfx.push({
      t: 0, dur, mesh, mat,
      update(p) {
        mesh.rotation.y += 0.18
        mesh.scale.set(1 + p * 0.4, 1, 1 + p * 0.4)
        mat.opacity = 0.72 * (1 - p * p)
      },
    })
  }

  function spawnSlashArcVfx(x, y, z, yaw, color, radius = 3.2, dur = 0.34) {
    const mat = new THREE.MeshBasicMaterial({
      color, map: TEX_ARC_VFX, transparent: true, opacity: 0.82,
      side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
    })
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2.1, radius * 2.1), mat)
    mesh.rotation.set(-Math.PI * 0.5, 0, -yaw + Math.PI * 0.5)
    mesh.position.set(x, y + 1.25, z)
    scene.add(mesh)
    activeVfx.push({
      t: 0, dur, mesh, mat,
      update(p) {
        mesh.scale.setScalar(0.76 + p * 0.44)
        mat.opacity = 0.82 * (1 - p)
      },
    })
  }

  function spawnBurstSparks(pos, color, count = 14) {
    const geo = new THREE.SphereGeometry(0.11, 5, 5)
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 })
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat.clone())
      m.position.set(pos.x, pos.y + 1.1, pos.z)
      const a = Math.random() * Math.PI * 2
      const sp = 2.5 + Math.random() * 5.2
      const vx = Math.cos(a) * sp, vy = 2.2 + Math.random() * 4.2, vz = Math.sin(a) * sp
      scene.add(m)
      activeVfx.push({
        t: 0, dur: 0.45 + Math.random() * 0.25, mesh: m, mat: m.material,
        update(p, dt) {
          m.position.x += vx * dt
          m.position.y += (vy - p * 9.5) * dt
          m.position.z += vz * dt
          m.material.opacity = 1 - p
        },
      })
    }
  }

  // =========================================================================
  // 5. WORLD-SPACE UI: SCROLLING COMBAT TEXT, TOAST, ZONE BANNER, NAMEPLATES
  // =========================================================================
  const sctLayer = document.getElementById('wow-sct-layer')
  const npLayer = document.getElementById('wow-nameplates')
  const toastEl = document.getElementById('wow-toast')
  let toastTimer = 0
  function showToast(msg, dur = 2.4) {
    toastEl.textContent = msg
    toastEl.classList.add('show')
    toastTimer = dur
  }

  const zoneBannerEl = document.getElementById('wow-zone-banner')
  let zoneBannerTimer = 0
  let currentZoneId = null
  function announceZone(zn) {
    document.getElementById('wzb-main').textContent = zn.name
    document.getElementById('wzb-sub').textContent = zn.sub
    document.getElementById('wow-mm-zone').textContent = zn.name
    zoneBannerEl.classList.add('show')
    zoneBannerTimer = 3.2
  }

  const _proj = new THREE.Vector3()
  function projectWorldToScreen(worldPos) {
    _proj.copy(worldPos).project(camera)
    if (_proj.z > 1) return null
    return {
      x: (_proj.x * 0.5 + 0.5) * window.innerWidth,
      y: (-_proj.y * 0.5 + 0.5) * window.innerHeight,
    }
  }

  function spawnSct(worldPos, text, cls = 'normal') {
    const pt = projectWorldToScreen(new THREE.Vector3(worldPos.x, worldPos.y + 2.35, worldPos.z))
    if (!pt) return
    const el = document.createElement('div')
    el.className = `sct-num ${cls}`
    el.textContent = text
    el.style.left = `${pt.x + (Math.random() - 0.5) * 34}px`
    el.style.top = `${pt.y + (Math.random() - 0.5) * 18}px`
    sctLayer.appendChild(el)
    setTimeout(() => el.remove(), 1100)
  }

  // Persistent Nameplate DOM elements per entity
  const npNodes = new Map()
  for (const ent of entities) {
    const el = document.createElement('div')
    el.className = 'np-plate'
    el.innerHTML = `
      <div class="np-quest-mark" style="display:none">!</div>
      <div class="np-name ${ent.kind === 'npc' ? 'friendly' : ent.rank !== 'normal' ? 'elite' : 'hostile'}">${ent.kind === 'enemy' ? `[${ent.level}] ` : ''}${ent.name}</div>
      ${ent.kind === 'enemy' ? `<div class="np-bar-wrap"><div class="np-bar-fill"></div></div><div class="np-cast-wrap"><div class="np-cast-fill"></div></div>` : ''}
    `
    npLayer.appendChild(el)
    npNodes.set(ent.id, el)
  }

  // =========================================================================
  // 6. QUEST & FACTION PROGRESSION LOGIC
  // =========================================================================
  function isTierUnlocked(tierId) {
    const t = WOW_FACTION_TIERS.find((x) => x.id === tierId)
    if (!t || !t.unlockQuestId) return true
    return state.completedQuests.includes(t.unlockQuestId)
  }

  function isQuestReadyToTurnIn(q) {
    if (!state.acceptedQuests.includes(q.id) || state.completedQuests.includes(q.id)) return false
    const prog = state.questProgress[q.id] || {}
    return q.objectives.every((o) => (prog[o.id] || 0) >= o.required)
  }

  function getNpcQuestState(npcId) {
    // Priority 1: Turn-in ready ('?')
    for (const q of WOW_QUESTS) {
      if (q.turnInNpcId === npcId && isQuestReadyToTurnIn(q)) return { mark: '?', type: 'turnin', quest: q }
    }
    // Priority 2: Available new quest ('!')
    for (const q of WOW_QUESTS) {
      if (q.giverNpcId === npcId && !state.acceptedQuests.includes(q.id) && !state.completedQuests.includes(q.id)) {
        if (!q.prereq || state.completedQuests.includes(q.prereq)) return { mark: '!', type: 'available', quest: q }
      }
    }
    // Priority 3: In-progress silver '?'
    for (const q of WOW_QUESTS) {
      if (q.turnInNpcId === npcId && state.acceptedQuests.includes(q.id) && !state.completedQuests.includes(q.id)) {
        return { mark: '?', type: 'silver', quest: q }
      }
    }
    return null
  }

  function recordQuestKill(enemyType) {
    let changed = false
    for (const qId of state.acceptedQuests) {
      if (state.completedQuests.includes(qId)) continue
      const q = WOW_QUESTS.find((x) => x.id === qId)
      if (!q) continue
      if (!state.questProgress[qId]) state.questProgress[qId] = {}
      for (const obj of q.objectives) {
        if (obj.targetType === enemyType) {
          const cur = state.questProgress[qId][obj.id] || 0
          if (cur < obj.required) {
            state.questProgress[qId][obj.id] = cur + 1
            changed = true
            showToast(`任务进度：${obj.label} (${cur + 1}/${obj.required})`, 2.6)
          }
        }
      }
    }
    if (changed) {
      persist()
      renderQuestTracker()
    }
  }

  function grantXp(amount) {
    state.xp += amount
    spawnSct(hero.pos, `+${amount} 经验`, 'xp')
    let st = computeHeroStats()
    while (state.xp >= st.xpNeed) {
      state.xp -= st.xpNeed
      state.level += 1
      syncHeroVisuals(true)
      audio.playLevelUp()
      spawnPillarVfx(hero.pos.x, hero.pos.z, '#ffe474', 20, 1.8, 1.35)
      spawnRingVfx(hero.pos.x, hero.pos.z, '#ffd100', 8.5, 0.95)
      showToast(`✦ 等级提升！现已达到 Lv.${state.level}，气血与战力全面恢复提升！`, 3.6)
      st = computeHeroStats()
    }
    persist()
    updateHudFrames()
  }

  // =========================================================================
  // 7. COMBAT ENGINE: DAMAGE, SPELL CASTS, LOOT & DEATH/RESPAWN
  // =========================================================================
  function dealDamageToEnemy(en, rawDmg, opts = {}) {
    if (!en || en.dead) return
    const st = computeHeroStats()
    const isCrit = Math.random() * 100 < st.crit
    const dmg = Math.max(8, Math.round(rawDmg * (0.92 + Math.random() * 0.16) * (isCrit ? 1.75 : 1.0)))
    en.hp = Math.max(0, en.hp - dmg)
    en.aggro = true
    hero.inCombatTimer = 6.0

    if (opts.slowSec) en.slowTimer = Math.max(en.slowTimer, opts.slowSec)
    if (opts.burnSec) en.burnTimer = Math.max(en.burnTimer, opts.burnSec)
    if (opts.stunSec) {
      en.stunTimer = Math.max(en.stunTimer, opts.stunSec)
      en.castTimer = 0; en.castDur = 0; en.teleMesh.visible = false
    }
    if (isCrit && opts.fromSlash) {
      hero.cds.frost_charge = 0
      hero.chargeProc = 6.0
      showToast('✦ 暴击触发！【寒锋突刺】即刻就绪！', 1.8)
    }

    spawnSct(en.pos, isCrit ? `${dmg}!` : `${dmg}`, isCrit ? 'crit' : opts.isSkill ? 'skill' : 'normal')
    spawnBurstSparks(en.pos, opts.vfxColor || '#ffe290', isCrit ? 14 : 7)

    if (en.hp <= 0) {
      en.dead = true
      en.aggro = false
      en.respawnTimer = en.rank === 'boss' ? 45 : 26
      en.castTimer = 0; en.castDur = 0; en.teleMesh.visible = false
      en.rig.root.rotation.x = -Math.PI * 0.48
      en.rig.root.position.y = en.pos.y + 0.25
      en.lootList = [
        { type: 'silver', amount: en.silver, name: `战利纹银 ×${en.silver}` },
        ...(en.dropItemId && WOW_ITEMS[en.dropItemId] ? [{ type: 'item', itemId: en.dropItemId }] : []),
      ]
      en.lootBeam.visible = true
      audio.play('impact', { vol: 0.7 })
      grantXp(en.xp)
      recordQuestKill(en.enemyType)
      showToast(`击败【${en.name}】！点击光柱或按 [F] 拾取战利品`, 2.6)
    }
  }

  function findNearestHostile(maxDist = 26) {
    let best = null, bestD = maxDist
    for (const en of entities) {
      if (en.kind !== 'enemy' || en.dead) continue
      const d = hero.pos.distanceTo(en.pos)
      if (d < bestD) { bestD = d; best = en }
    }
    return best
  }

  function selectTarget(ent) {
    activeTarget = ent
    if (ent) audio.play('click', { vol: 0.35, rate: 1.15 })
    updateHudFrames()
  }

  function cycleTabTarget() {
    const candidates = entities
      .filter((e) => e.kind === 'enemy' && !e.dead && hero.pos.distanceTo(e.pos) <= 34)
      .sort((a, b) => hero.pos.distanceTo(a.pos) - hero.pos.distanceTo(b.pos))
    if (!candidates.length) return
    const curIdx = candidates.indexOf(activeTarget)
    selectTarget(candidates[(curIdx + 1) % candidates.length])
  }

  function finishSkillCast(skill, target) {
    const st = computeHeroStats()
    if (skill.cd > 0) hero.cds[skill.id] = skill.cd
    if (skill.qiCost > 0) hero.qi = Math.max(0, hero.qi - skill.qiCost)
    if (skill.qiGain > 0) hero.qi = Math.min(hero.maxQi, hero.qi + skill.qiGain)
    hero.swingAnim = 0.35

    if (skill.kind === 'mount') {
      hero.mounted = !hero.mounted
      horseRig.root.visible = hero.mounted
      spawnRingVfx(hero.pos.x, hero.pos.z, '#ffe48e', 4.2, 0.5)
      audio.play('chime', { vol: 0.5, rate: 1.05 })
      showToast(hero.mounted ? '已骑乘【照夜玉狮子】· 移速 +75%！' : '已下马步行', 1.8)
      return
    }

    // Combat skills auto-dismount!
    if (hero.mounted) { hero.mounted = false; horseRig.root.visible = false }

    if (skill.kind === 'buff_shield') {
      hero.shieldTimer = skill.buffSec || 6.0
      spawnRingVfx(hero.pos.x, hero.pos.z, '#ffd45e', 4.6, 0.55)
      audio.play('bell', { vol: 0.55 })
      showToast('【铁壁架格】承伤降低 60%（6秒）', 1.8)
      return
    }

    if (skill.kind === 'heal') {
      const amt = Math.round(hero.maxHp * (skill.healPct || 0.48))
      hero.hp = Math.min(hero.maxHp, hero.hp + amt)
      hero.slowTimer = 0
      spawnPillarVfx(hero.pos.x, hero.pos.z, '#52f296', 7.5, 1.3, 0.65)
      spawnSct(hero.pos, `+${amt}`, 'heal')
      audio.play('chime', { vol: 0.55, rate: 1.15 })
      return
    }

    const t = target && !target.dead ? target : findNearestHostile(skill.range || 8)
    if (t) {
      hero.facing = Math.atan2(t.pos.x - hero.pos.x, t.pos.z - hero.pos.z)
      selectTarget(t)
    }

    if (skill.kind === 'melee') {
      audio.play('whoosh', { vol: 0.55 })
      spawnSlashArcVfx(hero.pos.x, hero.pos.y, hero.pos.z, hero.facing, skill.vfxColor, 3.6, 0.30)
      if (t && hero.pos.distanceTo(t.pos) <= skill.range + 1.2) {
        dealDamageToEnemy(t, st.atk * skill.dmgMult, { fromSlash: true, vfxColor: skill.vfxColor })
      }
    } else if (skill.kind === 'charge') {
      hero.chargeProc = 0
      audio.play('blade', { vol: 0.62 })
      if (t) {
        const dir = new THREE.Vector3().subVectors(t.pos, hero.pos).setY(0)
        const dist = dir.length()
        if (dist > 2.2) {
          dir.normalize()
          const dst = world.resolveCollision(t.pos.x - dir.x * 2.1, t.pos.z - dir.z * 2.1, 0.65)
          hero.pos.x = dst.x; hero.pos.z = dst.z; hero.pos.y = getWowTerrainHeight(dst.x, dst.z)
        }
        spawnRingVfx(hero.pos.x, hero.pos.z, '#88e0ff', 5.2, 0.52)
        dealDamageToEnemy(t, st.atk * skill.dmgMult, { isSkill: true, slowSec: 4.0, vfxColor: '#88e0ff' })
      }
    } else if (skill.kind === 'aoe_self') {
      audio.play('slash', { vol: 0.68 })
      spawnRingVfx(hero.pos.x, hero.pos.z, '#ff6e36', skill.aoeRadius, 0.58)
      spawnSlashArcVfx(hero.pos.x, hero.pos.y, hero.pos.z, hero.facing, '#ff9842', 5.6, 0.42)
      for (const en of entities) {
        if (en.kind === 'enemy' && !en.dead && hero.pos.distanceTo(en.pos) <= skill.aoeRadius + 0.8) {
          dealDamageToEnemy(en, st.atk * skill.dmgMult, { isSkill: true, burnSec: 4.0, vfxColor: '#ff7036' })
        }
      }
    } else if (skill.kind === 'heavy_strike') {
      audio.play('impact', { vol: 0.75 })
      const healAmt = Math.round(hero.maxHp * (skill.healPct || 0.14))
      hero.hp = Math.min(hero.maxHp, hero.hp + healAmt)
      spawnSct(hero.pos, `+${healAmt}`, 'heal')
      const cx = t ? t.pos.x : hero.pos.x + Math.sin(hero.facing) * 3.0
      const cz = t ? t.pos.z : hero.pos.z + Math.cos(hero.facing) * 3.0
      spawnRingVfx(cx, cz, '#ffae38', 6.0, 0.6)
      spawnPillarVfx(cx, cz, '#ffd268', 9.0, 1.4, 0.5)
      if (t && hero.pos.distanceTo(t.pos) <= skill.range + 1.5) {
        dealDamageToEnemy(t, st.atk * skill.dmgMult, { isSkill: true, vfxColor: '#ffae38' })
      }
    } else if (skill.kind === 'ranged_aoe') {
      audio.play('arrow', { vol: 0.68 })
      const cx = t ? t.pos.x : hero.pos.x + Math.sin(hero.facing) * 10
      const cz = t ? t.pos.z : hero.pos.z + Math.cos(hero.facing) * 10
      spawnRingVfx(cx, cz, '#88d0ff', skill.aoeRadius, 0.75)
      for (let k = 0; k < 5; k++) {
        const ox = cx + (Math.random() - 0.5) * 5.2, oz = cz + (Math.random() - 0.5) * 5.2
        spawnPillarVfx(ox, oz, '#a4e0ff', 14, 0.36, 0.48 + k * 0.06)
      }
      for (const en of entities) {
        if (en.kind === 'enemy' && !en.dead && Math.hypot(en.pos.x - cx, en.pos.z - cz) <= skill.aoeRadius + 1.0) {
          dealDamageToEnemy(en, st.atk * skill.dmgMult, { isSkill: true, slowSec: 3.0, vfxColor: '#88d0ff' })
        }
      }
    } else if (skill.kind === 'thunder_aoe') {
      audio.play('explosion', { vol: 0.65 })
      const cx = t ? t.pos.x : hero.pos.x + Math.sin(hero.facing) * 9
      const cz = t ? t.pos.z : hero.pos.z + Math.cos(hero.facing) * 9
      spawnRingVfx(cx, cz, '#ffe066', skill.aoeRadius, 0.85)
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2
        const r = k === 0 ? 0 : 2.8
        spawnPillarVfx(cx + Math.cos(a) * r, cz + Math.sin(a) * r, '#76e8ff', 18, 0.68, 0.55 + k * 0.05)
      }
      for (const en of entities) {
        if (en.kind === 'enemy' && !en.dead && Math.hypot(en.pos.x - cx, en.pos.z - cz) <= skill.aoeRadius + 1.2) {
          dealDamageToEnemy(en, st.atk * skill.dmgMult, { isSkill: true, stunSec: skill.stunSec || 2.4, vfxColor: '#76e8ff' })
        }
      }
    }
  }

  function tryCastSkill(skillId) {
    audio.unlock()
    const skill = WOW_SKILLS.find((s) => s.id === skillId)
    if (!skill) return
    if (hero.casting) { showToast('正在施法中…', 1.0); return }
    if (skill.gcd > 0 && hero.gcdTimer > 0.05) return
    if ((hero.cds[skill.id] || 0) > 0.05) { showToast(`【${skill.name}】冷却中 (${hero.cds[skill.id].toFixed(1)}s)`, 1.2); return }
    if (skill.qiCost > 0 && hero.qi < skill.qiCost) { showToast(`罡气不足（需 ${skill.qiCost} 点，普攻破雪斩可攒气）`, 1.5); return }

    // Instant dismount toggle if already mounted!
    if (skill.kind === 'mount' && hero.mounted) {
      finishSkillCast(skill, null)
      return
    }

    let tgt = activeTarget && activeTarget.kind === 'enemy' && !activeTarget.dead ? activeTarget : null
    if (['melee', 'charge', 'heavy_strike', 'ranged_aoe', 'thunder_aoe'].includes(skill.kind)) {
      if (!tgt) tgt = findNearestHostile(Math.max(skill.range, 16))
      if (tgt) selectTarget(tgt)
      if (tgt && skill.range > 0 && hero.pos.distanceTo(tgt.pos) > skill.range + 1.2) {
        showToast(`超出距离（需 ${skill.range} 米内，可先用 [2] 寒锋突刺贴近）`, 1.5)
        return
      }
    }

    if (skill.gcd > 0) hero.gcdTimer = skill.gcd
    if (skill.castTime > 0) {
      hero.casting = { skill, target: tgt, elapsed: 0, duration: skill.castTime }
      audio.play('click', { vol: 0.35 })
    } else {
      finishSkillCast(skill, tgt)
    }
  }

  // =========================================================================
  // 8. INTERACTIVE WOW MODALS (QUEST / HALL / CHARACTER / BAG / WORLD MAP / LOOT)
  // =========================================================================
  const modalBg = document.getElementById('wow-modal-bg')
  const modalWin = document.getElementById('wow-modal-win')
  const modalTitle = document.getElementById('wm-title')
  const modalBody = document.getElementById('wm-body')
  const lootPopup = document.getElementById('wow-loot-popup')
  let activeModalKind = null

  function closeModal() {
    activeModalKind = null
    modalBg.classList.remove('open')
    modalWin.classList.remove('wow-map-win')
  }
  function openModal(kind, title, html, wideMap = false) {
    activeModalKind = kind
    modalTitle.textContent = title
    modalBody.innerHTML = html
    modalWin.classList.toggle('wow-map-win', wideMap)
    modalBg.classList.add('open')
    audio.play('paper', { vol: 0.42 })
  }
  document.getElementById('btn-wm-close').addEventListener('click', closeModal)
  modalBg.addEventListener('click', (e) => { if (e.target === modalBg) closeModal() })

  function closeLootPopup() {
    activeLootSource = null
    lootPopup.classList.remove('open')
  }
  document.getElementById('btn-wl-close').addEventListener('click', closeLootPopup)

  function openLootWindow(source, title) {
    if (!source || !source.lootList || !source.lootList.length) return
    activeLootSource = source
    document.getElementById('wl-title').textContent = title
    const body = document.getElementById('wl-body')
    body.innerHTML = source.lootList.map((entry, idx) => {
      if (entry.type === 'silver') {
        return `<div class="wow-row" data-loot-idx="${idx}" style="cursor:pointer"><span style="color:#ffd85c;font-weight:900">✦ ${entry.name}</span><span style="font-size:11px;color:#b8b0a0">点击拾取</span></div>`
      }
      const it = WOW_ITEMS[entry.itemId]
      const r = WOW_RARITY[it.rarity]
      return `<div class="wow-row" data-loot-idx="${idx}" style="cursor:pointer;border-color:${r.border}"><span style="color:${r.color};font-weight:900">[${r.label}] ${it.name}</span><span style="font-size:11px;color:#b8b0a0">拾取</span></div>`
    }).join('') + `<button type="button" class="wow-btn gold" data-loot-all="1" style="width:100%">全部拾取</button>`
    lootPopup.classList.add('open')
    audio.play('loot', { vol: 0.45 })
  }

  function takeLootEntry(idx) {
    if (!activeLootSource || !activeLootSource.lootList[idx]) return
    const entry = activeLootSource.lootList.splice(idx, 1)[0]
    if (entry.type === 'silver') {
      state.silver += entry.amount
      showToast(`获得 +${entry.amount} 纹银`, 1.8)
    } else if (entry.type === 'item') {
      const it = WOW_ITEMS[entry.itemId]
      if (it?.silverReward) {
        state.silver += it.silverReward
        showToast(`拾取【${it.name}】折算 +${it.silverReward} 纹银`, 1.8)
      } else if (it) {
        state.bag.push(it.id)
        showToast(`拾取 [${WOW_RARITY[it.rarity].label}]【${it.name}】入行囊`, 2.2)
      }
    }
    audio.play('loot', { vol: 0.55 })
    persist()
    updateHudFrames()
    if (!activeLootSource.lootList.length) {
      if (activeLootSource.lootBeam) activeLootSource.lootBeam.visible = false
      if ('opened' in activeLootSource) activeLootSource.opened = true
      closeLootPopup()
    } else {
      openLootWindow(activeLootSource, document.getElementById('wl-title').textContent)
    }
  }
  document.getElementById('wl-body').addEventListener('click', (e) => {
    if (e.target.closest('[data-loot-all]')) {
      while (activeLootSource && activeLootSource.lootList.length) takeLootEntry(0)
      return
    }
    const r = e.target.closest('[data-loot-idx]')
    if (r) takeLootEntry(Number(r.dataset.lootIdx))
  })

  function openQuestDialogForNpc(npc) {
    const qs = getNpcQuestState(npc.id)
    if (!qs) {
      openModal('quest', npc.name, `<div class="wow-parch">“少侠一路保重！梁山聚义替天行道，前路尚有强敌待破。”</div><div style="display:flex;justify-content:flex-end"><button class="wow-btn slate" data-close-m="1">告辞</button></div>`)
      return
    }
    const q = qs.quest
    const rwIt = q.rewards.itemId ? WOW_ITEMS[q.rewards.itemId] : null
    const rwR = rwIt ? WOW_RARITY[rwIt.rarity] : null
    const tierUnlock = q.rewards.unlocksTier ? WOW_FACTION_TIERS.find((t) => t.id === q.rewards.unlocksTier) : null
    const rewardHtml = `
      <div class="wow-row">
        <span style="font-size:12px;color:#ffd966;font-weight:900">任务赏格：+${q.rewards.xp} 经验 · +${q.rewards.silver} 纹银</span>
        ${rwIt ? `<span style="color:${rwR.color};font-weight:900;font-size:12px">[${rwR.label}] ${rwIt.name}</span>` : ''}
      </div>
      ${tierUnlock ? `<div class="wow-row" style="border-color:${tierUnlock.color}"><span style="color:${tierUnlock.color};font-weight:900;font-size:12px">✦ 剧情推进解锁：【${tierUnlock.numeral} · ${tierUnlock.title}】聚义厅招揽！</span></div>` : ''}
    `
    if (qs.type === 'available') {
      openModal('quest', `【任务】${q.title}（Lv.${q.level}）`, `
        <div class="wow-parch">${q.summary}</div>
        ${rewardHtml}
        <div style="display:flex;justify-content:flex-end;gap:10px">
          <button class="wow-btn slate" data-close-m="1">稍后再议</button>
          <button class="wow-btn gold" data-accept-quest="${q.id}">接受任务</button>
        </div>
      `)
    } else if (qs.type === 'turnin') {
      openModal('quest', `【完成】${q.title}`, `
        <div class="wow-parch">${q.completeText}</div>
        ${rewardHtml}
        <div style="display:flex;justify-content:flex-end">
          <button class="wow-btn gold" data-complete-quest="${q.id}">完成任务并领赏</button>
        </div>
      `)
    } else {
      const prog = state.questProgress[q.id] || {}
      openModal('quest', `【进行中】${q.title}`, `
        <div class="wow-parch">${q.summary}</div>
        ${q.objectives.map((o) => `<div class="wow-row"><span>${o.label}</span><b style="color:#ffd85c">${prog[o.id] || 0} / ${o.required}</b></div>`).join('')}
        <div style="display:flex;justify-content:flex-end"><button class="wow-btn slate" data-close-m="1">继续征战</button></div>
      `)
    }
  }

  function openHallRecruitModal() {
    const html = `
      <div style="font-size:12px;color:#d6c8ae">聚义厅随地图任务推进逐步开放更高势力名录；当前最多携 <b style="color:#ffd85c">2 名</b>好汉 3D 实时随行征战（已上阵 ${state.partyIds.length}/2）。</div>
      ${WOW_FACTION_TIERS.map((tier) => {
        const open = isTierUnlocked(tier.id)
        const list = WOW_RECRUITS.filter((r) => r.tierId === tier.id)
        if (!open) {
          return `
            <div class="wow-row" style="flex-direction:column;align-items:stretch;gap:4px;opacity:0.75;border-style:dashed">
              <div style="display:flex;justify-content:space-between"><b style="color:${tier.color}">${tier.numeral} · ${tier.title}</b><span style="font-size:11px;color:#cbb896">未解锁</span></div>
              <div style="font-size:11.5px;color:#e6c478">🔒 ${tier.unlockHint}</div>
              <div style="font-size:11px;color:#a89b86">可招揽名录：${list.map((r) => `${r.title}·${r.name}`).join('、')}</div>
            </div>
          `
        }
        return `
          <div style="display:flex;flex-direction:column;gap:6px">
            <div style="font-size:12.5px;font-weight:900;color:${tier.color};border-left:3px solid ${tier.color};padding-left:8px">${tier.numeral} · ${tier.title}</div>
            ${list.map((r) => {
              const hired = state.hiredRecruits.includes(r.id)
              const inParty = state.partyIds.includes(r.id)
              return `
                <div class="wow-row" style="${inParty ? 'border-color:#5ef296' : ''}">
                  <div style="display:flex;align-items:center;gap:10px;min-width:0">
                    <img src="${getPortrait(r.portraitKey)}" style="width:42px;height:42px;border-radius:6px;object-fit:cover;object-position:top;border:2px solid #090705" alt="${r.name}" />
                    <div style="min-width:0">
                      <div style="font-size:13.5px;font-weight:900;color:#ffe6a8">${r.title} · ${r.name} <span style="font-size:11px;color:${tier.color}">(${r.role})</span></div>
                      <div style="font-size:11px;color:#c8baa2">气血 ${r.hp} · 攻击 ${r.atk} · ${r.desc}</div>
                    </div>
                  </div>
                  ${hired
                    ? `<button class="wow-btn ${inParty ? 'gold' : 'slate'}" data-toggle-party="${r.id}" style="white-space:nowrap;padding:6px 12px;font-size:12px">${inParty ? '已出战' : '派遣随行'}</button>`
                    : `<button class="wow-btn gold" data-hire-recruit="${r.id}" ${state.silver < r.cost ? 'disabled' : ''} style="white-space:nowrap;padding:6px 12px;font-size:12px">礼请 (${r.cost}银)</button>`}
                </div>
              `
            }).join('')}
          </div>
        `
      }).join('')}
    `
    openModal('hall', `梁山聚义忠义堂 · 纹银 ${state.silver}`, html)
  }

  function openCharacterModal() {
    const st = computeHeroStats()
    const eqCard = (lbl, item) => {
      if (!item) return `<div class="wow-row"><span>${lbl}</span><span style="color:#8a7f70">未装备</span></div>`
      const r = WOW_RARITY[item.rarity]
      return `
        <div class="wow-row" style="border-color:${r.border}">
          <div>
            <div style="font-size:13px;font-weight:900;color:${r.color}">${lbl} · [${r.label}] ${item.name}</div>
            <div style="font-size:11px;color:#c8baa2">${item.desc}</div>
          </div>
          <span style="font-size:11px;color:#ffe082;white-space:nowrap">${item.atk ? `攻+${item.atk} ` : ''}${item.hp ? `血+${item.hp} ` : ''}${item.crit ? `暴+${item.crit}%` : ''}</span>
        </div>
      `
    }
    openModal('char', `角色属性 · 归舟 (Lv.${state.level})`, `
      <div class="wow-row" style="justify-content:space-around;text-align:center">
        <div><div style="font-size:11px;color:#b8aa94">最大气血</div><b style="font-size:17px;color:#5ef290">${st.maxHp}</b></div>
        <div><div style="font-size:11px;color:#b8aa94">武器攻强</div><b style="font-size:17px;color:#ffd85c">${st.atk}</b></div>
        <div><div style="font-size:11px;color:#b8aa94">暴击率</div><b style="font-size:17px;color:#ff9452">${st.crit.toFixed(1)}%</b></div>
        <div><div style="font-size:11px;color:#b8aa94">护甲减伤</div><b style="font-size:17px;color:#82ccff">${Math.min(55, Math.round(st.armor * 0.65))}%</b></div>
      </div>
      ${eqCard('兵刃', st.weaponItem)}
      ${eqCard('肩铠', st.armorItem)}
      ${eqCard('信物', st.trinketItem)}
      <div style="font-size:11.5px;color:#b8aa94">提示：在行囊 [B] 中装备新武器或铠甲会实时改变 3D 角色的武器附魔光效、肩甲与披风外观！</div>
    `)
  }

  function openBagModal() {
    const body = state.bag.length === 0
      ? '<div style="text-align:center;color:#9e9280;padding:24px">行囊空空如也，击败官军或开启发光宝箱即可获取精良装备！</div>'
      : `<div class="wow-item-grid">${state.bag.map((id, idx) => {
          const it = WOW_ITEMS[id]
          if (!it) return ''
          const r = WOW_RARITY[it.rarity]
          const actLbl = it.slot === 'consumable' ? '食用' : '装备'
          return `
            <div class="wow-row" style="flex-direction:column;align-items:stretch;gap:6px;border-color:${r.border}">
              <div style="font-size:12.5px;font-weight:900;color:${r.color}">[${r.label}] ${it.name}</div>
              <div style="font-size:11px;color:#c8baa2;flex:1">${it.desc}</div>
              <button class="wow-btn gold" data-use-bag="${idx}" style="padding:5px 8px;font-size:11.5px">${actLbl}</button>
            </div>
          `
        }).join('')}</div>`
    openModal('bag', `梁山行囊 · 纹银 ${state.silver}`, body)
  }

  function openQuestLogModal() {
    const html = WOW_QUESTS.map((q) => {
      const done = state.completedQuests.includes(q.id)
      const acc = state.acceptedQuests.includes(q.id)
      const prog = state.questProgress[q.id] || {}
      return `
        <div class="wow-row" style="flex-direction:column;align-items:stretch;gap:5px;border-color:${done ? '#44c872' : acc ? '#e6b84c' : '#4a3d2e'}">
          <div style="display:flex;justify-content:space-between">
            <b style="color:${done ? '#62f598' : '#ffd85c'}">[Lv.${q.level}] ${q.title}</b>
            <span style="font-size:11px;color:#c8baa2">${done ? '✓ 已完成' : acc ? (isQuestReadyToTurnIn(q) ? '可复命！' : '进行中') : '待接取'}</span>
          </div>
          <div style="font-size:12px;color:#d8ccb6">${q.summary}</div>
          ${acc && !done ? q.objectives.map((o) => `<div style="font-size:11.5px;color:#ffe28a">· ${o.label}：${prog[o.id] || 0} / ${o.required}</div>`).join('') : ''}
        </div>
      `
    }).join('')
    openModal('questlog', '梁山任务志', html)
  }

  function openWorldMapModal() {
    // Map normalized 3D world coords (-120..120) cleanly onto our AI-painted panoramic Song World Map!
    const px = Math.max(8, Math.min(92, 50 + (hero.pos.x / 120) * 34))
    const py = Math.max(10, Math.min(90, 50 + (hero.pos.z / 120) * 34))
    const pins = [
      { id: 'liangshan', name: '水泊梁山（主城）', x: 50, y: 49, tx: 0, tz: 10 },
      { id: 'erlong_ridge', name: '二龙山哨营（武松）', x: 72, y: 36, tx: 68, tz: -14 },
      { id: 'cangzhou_depot', name: '沧州草料场（陆谦）', x: 56, y: 20, tx: -12, tz: -66 },
      { id: 'huangnigang_pass', name: '黄泥冈峡谷（提辖首领）', x: 55, y: 72, tx: 16, tz: 66 },
    ]
    openModal('worldmap', '北宋山河全景大舆图 · 点击据点疾驰传送', `
      <div class="wow-map-stage">
        <img src="${WORLD_MAP_ART}" alt="北宋山河大舆图" />
        ${pins.map((p) => `<button type="button" class="wow-map-pin" data-tp-x="${p.tx}" data-tp-z="${p.tz}" style="left:${p.x}%;top:${p.y}%">${p.name}</button>`).join('')}
        <div class="wow-map-pin player" style="left:${px}%;top:${py}%" title="你的当前位置"></div>
      </div>
      <div style="font-size:12px;color:#d6c8ae;text-align:center">蓝点为你当前所在方位 · 点击任意据点牌匾可骑马疾驰直达（无缝 3D 开放世界亦可直接策马步行前往）</div>
    `, true)
  }

  modalBody.addEventListener('click', (e) => {
    if (e.target.closest('[data-close-m]')) { closeModal(); return }
    const accQ = e.target.closest('[data-accept-quest]')
    if (accQ) {
      const qId = accQ.dataset.acceptQuest
      if (!state.acceptedQuests.includes(qId)) state.acceptedQuests.push(qId)
      if (!state.questProgress[qId]) state.questProgress[qId] = {}
      persist()
      audio.playQuestAccept()
      renderQuestTracker()
      showToast('已接受新任务！请循右上小地图与任务追踪出征', 2.4)
      closeModal()
      return
    }
    const compQ = e.target.closest('[data-complete-quest]')
    if (compQ) {
      const q = WOW_QUESTS.find((x) => x.id === compQ.dataset.completeQuest)
      if (q && !state.completedQuests.includes(q.id)) {
        state.completedQuests.push(q.id)
        state.silver += q.rewards.silver || 0
        if (q.rewards.itemId) state.bag.push(q.rewards.itemId)
        audio.playQuestComplete()
        grantXp(q.rewards.xp || 200)
        persist()
        renderQuestTracker()
        showToast(`✦ 任务完成【${q.title}】！新势力招揽已于聚义厅开放！`, 3.6)
      }
      closeModal()
      return
    }
    const hireBtn = e.target.closest('[data-hire-recruit]')
    if (hireBtn) {
      const r = WOW_RECRUITS.find((x) => x.id === hireBtn.dataset.hireRecruit)
      if (r && state.silver >= r.cost && !state.hiredRecruits.includes(r.id)) {
        state.silver -= r.cost
        state.hiredRecruits.push(r.id)
        if (state.partyIds.length < 2) state.partyIds.push(r.id)
        persist()
        syncPartyCompanions()
        audio.playQuestComplete()
        showToast(`【${r.title} · ${r.name}】入伙梁山，已出阵随行！`, 2.6)
        openHallRecruitModal()
        updateHudFrames()
      }
      return
    }
    const togP = e.target.closest('[data-toggle-party]')
    if (togP) {
      const id = togP.dataset.toggleParty
      const pos = state.partyIds.indexOf(id)
      if (pos >= 0) state.partyIds.splice(pos, 1)
      else {
        if (state.partyIds.length >= 2) state.partyIds.shift()
        state.partyIds.push(id)
      }
      persist()
      syncPartyCompanions()
      audio.play('click', { vol: 0.45 })
      openHallRecruitModal()
      return
    }
    const bagBtn = e.target.closest('[data-use-bag]')
    if (bagBtn) {
      const idx = Number(bagBtn.dataset.useBag)
      const id = state.bag[idx]
      const it = WOW_ITEMS[id]
      if (!it) return
      if (it.slot === 'consumable') {
        state.bag.splice(idx, 1)
        const amt = Math.round(hero.maxHp * (it.healPct || 0.6))
        hero.hp = Math.min(hero.maxHp, hero.hp + amt)
        hero.qi = hero.maxQi
        spawnSct(hero.pos, `+${amt}`, 'heal')
        audio.play('chime', { vol: 0.55 })
      } else if (['weapon', 'armor', 'trinket'].includes(it.slot)) {
        const old = state.equip[it.slot]
        state.bag.splice(idx, 1)
        if (old) state.bag.push(old)
        state.equip[it.slot] = it.id
        syncHeroVisuals(false)
        spawnRingVfx(hero.pos.x, hero.pos.z, WOW_RARITY[it.rarity].color, 4.4, 0.55)
        audio.play('blade', { vol: 0.55 })
        showToast(`已装备 [${WOW_RARITY[it.rarity].label}]【${it.name}】！3D 角色外观已同步更新`, 2.4)
      }
      persist()
      updateHudFrames()
      openBagModal()
      return
    }
    const tpBtn = e.target.closest('[data-tp-x]')
    if (tpBtn) {
      const tx = Number(tpBtn.dataset.tpX), tz = Number(tpBtn.dataset.tpZ)
      hero.pos.set(tx, getWowTerrainHeight(tx, tz), tz)
      partyAllies.forEach((al, idx) => {
        al.pos.set(tx + (idx === 0 ? -2.4 : 2.4), getWowTerrainHeight(tx, tz), tz + 2.2)
      })
      spawnPillarVfx(tx, tz, '#ffe284', 16, 1.5, 0.8)
      audio.play('chime', { vol: 0.55 })
      closeModal()
    }
  })

  // =========================================================================
  // 9. HUD INITIALIZATION, TOOLTIPS, MINIMAP & ACTION BAR
  // =========================================================================
  document.getElementById('uf-p-img').src = getPortrait('linchong')
  document.getElementById('uf-t-img').src = getPortrait('scout')
  document.getElementById('wow-qilin-l').src = WOW_QILIN_ENDCAP
  document.getElementById('wow-qilin-r').src = WOW_QILIN_ENDCAP

  // Build Desktop Action Bar
  const slotsEl = document.getElementById('wow-action-slots')
  slotsEl.innerHTML = WOW_SKILLS.map((sk, idx) => {
    const sep = idx === 6 || idx === 8 ? '<div class="wow-slot-sep"></div>' : ''
    return `${sep}<button type="button" class="wow-act-btn" data-skill-id="${sk.id}"><img src="${WOW_ICONS[sk.iconKey]}" alt="${sk.name}" /><span class="wow-act-key">${sk.key}</span><div class="wow-act-cd" data-cd="${sk.id}"></div></button>`
  }).join('')

  // Populate Mobile Skill Icons
  document.querySelectorAll('[data-mob-skill]').forEach((btn) => {
    const sk = WOW_SKILLS.find((s) => s.id === btn.dataset.mobSkill)
    if (sk) {
      btn.innerHTML = `<img src="${WOW_ICONS[sk.iconKey]}" alt="${sk.name}" /><div class="wow-act-cd" data-mob-cd="${sk.id}"></div>`
    }
  })
  document.getElementById('wm-btn-mount').innerHTML = `<img src="${WOW_ICONS.mount_horse}" alt="骑马" />`

  // Tooltip Hover on Action Bar
  const ttEl = document.getElementById('wow-tooltip')
  slotsEl.addEventListener('mouseover', (e) => {
    const btn = e.target.closest('[data-skill-id]')
    if (!btn) return
    const sk = WOW_SKILLS.find((s) => s.id === btn.dataset.skillId)
    if (!sk) return
    ttEl.innerHTML = `
      <div class="wtt-name">${sk.name} <span style="font-size:11px;color:#b8aa94">[${sk.key}]</span></div>
      <div class="wtt-meta"><span>${sk.castTime > 0 ? `${sk.castTime}秒施法` : '瞬发'}</span><span>${sk.cd > 0 ? `${sk.cd}秒冷却` : '无冷却'}</span></div>
      <div class="wtt-meta"><span>${sk.qiCost > 0 ? `消耗 ${sk.qiCost} 罡气` : sk.qiGain > 0 ? `获得 ${sk.qiGain} 罡气` : '无消耗'}</span><span>${sk.range > 0 ? `${sk.range}米射程` : '自身'}</span></div>
      <div class="wtt-desc">${sk.desc}</div>
    `
    const r = btn.getBoundingClientRect()
    ttEl.classList.add('show')
    ttEl.style.left = `${Math.max(12, Math.min(window.innerWidth - 292, r.left - 40))}px`
    ttEl.style.top = `${Math.max(12, r.top - ttEl.offsetHeight - 12)}px`
  })
  slotsEl.addEventListener('mouseout', (e) => { if (e.target.closest('[data-skill-id]')) ttEl.classList.remove('show') })
  slotsEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-skill-id]')
    if (btn) tryCastSkill(btn.dataset.skillId)
  })

  // Micro-Menu & Minimap Buttons
  document.getElementById('btn-micro-char').addEventListener('click', openCharacterModal)
  document.getElementById('btn-micro-bag').addEventListener('click', openBagModal)
  document.getElementById('btn-micro-hall').addEventListener('click', openHallRecruitModal)
  document.getElementById('btn-micro-quest').addEventListener('click', openQuestLogModal)
  document.getElementById('btn-micro-map').addEventListener('click', openWorldMapModal)
  document.getElementById('btn-mm-map').addEventListener('click', (e) => { e.stopPropagation(); openWorldMapModal() })
  document.getElementById('wow-mm-zone').addEventListener('click', openWorldMapModal)
  document.getElementById('btn-mm-hall').addEventListener('click', (e) => { e.stopPropagation(); openHallRecruitModal() })
  document.getElementById('btn-mm-mob').addEventListener('click', (e) => {
    e.stopPropagation()
    isMobile = !isMobile
    manualMobileOverride = isMobile
    applyViewportClasses()
    showToast(isMobile ? '已切换移动端触控轮盘模式' : '已切换桌面键鼠动作条模式', 1.8)
  })
  document.getElementById('btn-mm-mute').addEventListener('click', (e) => {
    e.stopPropagation()
    const m = audio.toggleMute()
    e.currentTarget.textContent = m ? '静' : '音'
  })

  function renderPartyFrames() {
    const el = document.getElementById('wow-party-frames')
    el.innerHTML = partyAllies.map((al) => `
      <div class="wow-party-card">
        <div class="wow-party-ava"><img src="${getPortrait(al.def.portraitKey)}" alt="${al.def.name}" /></div>
        <div class="wow-party-meta">
          <div class="wow-party-nm">${al.def.title} · ${al.def.name}</div>
          <div class="wow-bar sm"><div class="wow-bar-fill hp" id="pf-hp-${al.id}" style="width:${Math.round((al.hp / al.maxHp) * 100)}%"></div></div>
        </div>
      </div>
    `).join('')
  }
  syncPartyCompanions()

  function renderQuestTracker() {
    const el = document.getElementById('wow-quest-tracker')
    const active = WOW_QUESTS.filter((q) => state.acceptedQuests.includes(q.id) && !state.completedQuests.includes(q.id))
    if (!active.length) {
      const next = WOW_QUESTS.find((q) => !state.completedQuests.includes(q.id))
      el.innerHTML = `<div class="wqt-hdr">任务追踪</div><div class="wqt-item" onclick="document.getElementById('btn-micro-quest').click()"><div class="wqt-title">${next ? `可接任务：${next.title}` : '✦ 主线四卷均已圆满！'}</div></div>`
      return
    }
    el.innerHTML = `<div class="wqt-hdr">任务追踪</div>` + active.map((q) => {
      const prog = state.questProgress[q.id] || {}
      const ready = isQuestReadyToTurnIn(q)
      const npc = entities.find((e) => e.id === q.turnInNpcId)
      return `
        <div class="wqt-item" onclick="document.getElementById('btn-micro-quest').click()">
          <div class="wqt-title">${q.title}</div>
          ${ready
            ? `<div class="wqt-obj done">✓ 向 ${npc ? npc.name : '发布人'} 复命</div>`
            : q.objectives.map((o) => `<div class="wqt-obj${(prog[o.id] || 0) >= o.required ? ' done' : ''}">${o.label}：${prog[o.id] || 0}/${o.required}</div>`).join('')}
        </div>
      `
    }).join('')
  }
  renderQuestTracker()

  function updateHudFrames() {
    const st = computeHeroStats()
    document.getElementById('uf-p-lvl').textContent = `${state.level}`
    document.getElementById('uf-p-silver').textContent = `${state.silver}银`
    document.getElementById('uf-p-hp-fill').style.width = `${Math.max(0, (hero.hp / hero.maxHp) * 100)}%`
    document.getElementById('uf-p-hp-txt').textContent = `${Math.ceil(hero.hp)} / ${hero.maxHp}`
    document.getElementById('uf-p-qi-fill').style.width = `${Math.max(0, (hero.qi / hero.maxQi) * 100)}%`
    document.getElementById('uf-p-qi-txt').textContent = `罡气 ${Math.floor(hero.qi)} / ${hero.maxQi}`
    document.getElementById('wow-xp-fill').style.width = `${Math.min(100, (state.xp / st.xpNeed) * 100)}%`
    document.getElementById('wow-xp-lbl').textContent = `聚义经验 Lv.${state.level} · ${state.xp} / ${st.xpNeed}`

    // Player Buff Icons
    const buffs = []
    if (hero.shieldTimer > 0) buffs.push(`<div class="wow-buff-ico"><img src="${WOW_ICONS.iron_guard}" /><span>${Math.ceil(hero.shieldTimer)}</span></div>`)
    if (hero.mounted) buffs.push(`<div class="wow-buff-ico"><img src="${WOW_ICONS.mount_horse}" /></div>`)
    document.getElementById('uf-p-buffs').innerHTML = buffs.join('')

    // Target Frame
    const tf = document.getElementById('wow-target-frame')
    if (activeTarget) {
      tf.classList.remove('hidden')
      const isElite = activeTarget.rank === 'elite' || activeTarget.rank === 'boss'
      tf.classList.toggle('is-elite', isElite)
      if (isElite) {
        document.getElementById('uf-t-dragon-stroke').setAttribute('stroke', activeTarget.rank === 'boss' ? '#ffd24c' : '#cbd8e8')
      }
      document.getElementById('uf-t-img').src = getPortrait(activeTarget.portraitKey)
      document.getElementById('uf-t-lvl').textContent = `${activeTarget.level}`
      document.getElementById('uf-t-name').textContent = activeTarget.name
      document.getElementById('uf-t-rank').textContent = activeTarget.rank === 'boss' ? '首领' : activeTarget.rank === 'elite' ? '精锐' : ''
      const nb = document.getElementById('uf-t-name-bar')
      nb.className = `wow-uf-name ${activeTarget.kind === 'npc' ? 'friendly' : 'hostile'}`
      const hpBar = document.getElementById('uf-t-hp-fill')
      hpBar.className = `wow-bar-fill ${activeTarget.kind === 'npc' ? 'hp' : 'hp-hostile'}`
      hpBar.style.width = `${Math.max(0, (activeTarget.hp / activeTarget.maxHp) * 100)}%`
      document.getElementById('uf-t-hp-txt').textContent = activeTarget.kind === 'npc' ? '友善' : `${Math.ceil(activeTarget.hp)} / ${activeTarget.maxHp}`

      const cw = document.getElementById('uf-t-cast-wrap')
      if (activeTarget.castDur > 0 && activeTarget.castTimer > 0) {
        cw.style.display = 'block'
        document.getElementById('uf-t-cast-fill').style.width = `${Math.min(100, (1 - activeTarget.castTimer / activeTarget.castDur) * 100)}%`
        document.getElementById('uf-t-cast-txt').textContent = activeTarget.castSkillName
      } else {
        cw.style.display = 'none'
      }
      const debuffs = []
      if (activeTarget.slowTimer > 0) debuffs.push(`<div class="wow-buff-ico debuff"><img src="${WOW_ICONS.frost_charge}" /><span>${Math.ceil(activeTarget.slowTimer)}</span></div>`)
      if (activeTarget.burnTimer > 0) debuffs.push(`<div class="wow-buff-ico debuff"><img src="${WOW_ICONS.whirlwind}" /><span>${Math.ceil(activeTarget.burnTimer)}</span></div>`)
      if (activeTarget.stunTimer > 0) debuffs.push(`<div class="wow-buff-ico debuff"><img src="${WOW_ICONS.five_thunder}" /><span>${Math.ceil(activeTarget.stunTimer)}</span></div>`)
      document.getElementById('uf-t-debuffs').innerHTML = debuffs.join('')
    } else {
      tf.classList.add('hidden')
    }

    for (const al of partyAllies) {
      const bar = document.getElementById(`pf-hp-${al.id}`)
      if (bar) bar.style.width = `${Math.max(0, (al.hp / al.maxHp) * 100)}%`
    }
  }

  // Circular WoW Minimap Renderer
  const mmCtx = document.getElementById('wow-minimap-canvas').getContext('2d')
  function renderMinimap() {
    const W = 160, H = 160, cx = 80, cy = 80, scale = 0.88
    mmCtx.clearRect(0, 0, W, H)
    mmCtx.fillStyle = '#1d2b3a'
    mmCtx.fillRect(0, 0, W, H)

    // Roads
    mmCtx.strokeStyle = 'rgba(206, 186, 142, 0.55)'
    mmCtx.lineWidth = 4
    mmCtx.lineCap = 'round'
    for (const poly of WOW_ROADS) {
      mmCtx.beginPath()
      poly.forEach(([rx, rz], i) => {
        const mx = cx + (rx - hero.pos.x) * scale
        const my = cy + (rz - hero.pos.z) * scale
        if (i === 0) mmCtx.moveTo(mx, my); else mmCtx.lineTo(mx, my)
      })
      mmCtx.stroke()
    }

    // Zone Landmark Blips & Entities
    for (const ch of world.lootChests) {
      if (ch.opened) continue
      const mx = cx + (ch.x - hero.pos.x) * scale, my = cy + (ch.z - hero.pos.z) * scale
      mmCtx.fillStyle = '#ffd852'; mmCtx.fillRect(mx - 3, my - 3, 6, 6)
    }
    for (const en of entities) {
      const mx = cx + (en.pos.x - hero.pos.x) * scale, my = cy + (en.pos.z - hero.pos.z) * scale
      if (Math.hypot(mx - cx, my - cy) > 74) continue
      if (en.kind === 'npc') {
        const qs = getNpcQuestState(en.id)
        if (qs) {
          mmCtx.fillStyle = qs.type === 'silver' ? '#b8c4d0' : '#ffe038'
          mmCtx.font = '900 14px Georgia, serif'; mmCtx.textAlign = 'center'; mmCtx.textBaseline = 'middle'
          mmCtx.fillText(qs.mark, mx, my)
        } else {
          mmCtx.fillStyle = '#5ef292'; mmCtx.beginPath(); mmCtx.arc(mx, my, 4, 0, Math.PI * 2); mmCtx.fill()
        }
      } else if (!en.dead) {
        mmCtx.fillStyle = en.rank === 'boss' ? '#ff9624' : en.rank === 'elite' ? '#ffd84a' : '#ff4838'
        mmCtx.beginPath(); mmCtx.arc(mx, my, en.rank === 'normal' ? 3 : 4.8, 0, Math.PI * 2); mmCtx.fill()
      }
    }
    for (const al of partyAllies) {
      const mx = cx + (al.pos.x - hero.pos.x) * scale, my = cy + (al.pos.z - hero.pos.z) * scale
      mmCtx.fillStyle = '#58c8ff'; mmCtx.beginPath(); mmCtx.arc(mx, my, 3.2, 0, Math.PI * 2); mmCtx.fill()
    }

    // Player Arrow
    mmCtx.save()
    mmCtx.translate(cx, cy)
    mmCtx.rotate(-hero.facing + Math.PI)
    mmCtx.fillStyle = '#fff5cc'; mmCtx.strokeStyle = '#090705'; mmCtx.lineWidth = 1.6
    mmCtx.beginPath(); mmCtx.moveTo(0, -7); mmCtx.lineTo(5, 6); mmCtx.lineTo(0, 3); mmCtx.lineTo(-5, 6); mmCtx.closePath()
    mmCtx.fill(); mmCtx.stroke()
    mmCtx.restore()
  }

  // =========================================================================
  // 10. INTERACT CONTEXT & DESKTOP + MOBILE CONTROLS
  // =========================================================================
  function findNearestInteractable() {
    for (const ch of world.lootChests) {
      if (!ch.opened && Math.hypot(hero.pos.x - ch.x, hero.pos.z - ch.z) <= 4.4) {
        return { kind: 'chest', target: ch, label: `开启 ${ch.name}` }
      }
    }
    for (const en of entities) {
      if (en.kind === 'enemy' && en.dead && en.lootList.length > 0 && hero.pos.distanceTo(en.pos) <= 4.8) {
        return { kind: 'loot', target: en, label: `拾取 ${en.name}` }
      }
      if (en.kind === 'npc' && hero.pos.distanceTo(en.pos) <= 5.2) {
        return { kind: 'npc', target: en, label: en.roleAction === 'hall' ? '聚义招贤' : `对话 ${en.name.split('·').pop().trim()}` }
      }
    }
    return null
  }

  function triggerInteract() {
    const it = findNearestInteractable()
    if (!it) { showToast('附近没有可交互的目标', 1.2); return }
    if (it.kind === 'chest') {
      const ch = it.target
      ch.lootList = [
        { type: 'silver', amount: ch.silver, name: `箱中纹银 ×${ch.silver}` },
        { type: 'item', itemId: ch.itemId },
      ]
      openLootWindow(ch, ch.name)
    } else if (it.kind === 'loot') {
      openLootWindow(it.target, `${it.target.name} · 战利品`)
    } else if (it.kind === 'npc') {
      selectTarget(it.target)
      if (it.target.roleAction === 'hall') openHallRecruitModal()
      else openQuestDialogForNpc(it.target)
    }
  }

  // Camera state (Classic WoW smooth over-the-shoulder orbit!)
  let camYaw = 0.0
  let camPitch = 0.34
  let camDist = 10.6
  let dragMode = null // 'left' | 'right'
  let lastX = 0, lastY = 0, downX = 0, downY = 0

  const keys = new Set()
  window.addEventListener('keydown', (e) => {
    audio.unlock()
    const c = e.code
    if (c === 'Escape') {
      if (activeModalKind) closeModal()
      else if (activeLootSource) closeLootPopup()
      else selectTarget(null)
      return
    }
    if (activeModalKind) return
    keys.add(c)
    if (c === 'Tab') { e.preventDefault(); cycleTabTarget(); return }
    if (c === 'Space' && hero.onGround) { e.preventDefault(); hero.velY = hero.mounted ? 9.8 : 8.6; hero.onGround = false; return }
    if (c === 'KeyF' || c === 'KeyE') { triggerInteract(); return }
    if (c === 'KeyZ') { tryCastSkill('mount_horse'); return }
    if (c === 'KeyC') { openCharacterModal(); return }
    if (c === 'KeyB') { openBagModal(); return }
    if (c === 'KeyH') { openHallRecruitModal(); return }
    if (c === 'KeyL') { openQuestLogModal(); return }
    if (c === 'KeyM') { openWorldMapModal(); return }
    if (/^Digit[1-8]$/.test(c)) {
      const idx = Number(c.slice(5)) - 1
      if (WOW_SKILLS[idx]) tryCastSkill(WOW_SKILLS[idx].id)
    }
  })
  window.addEventListener('keyup', (e) => keys.delete(e.code))
  window.addEventListener('blur', () => keys.clear())

  // Raycast click-to-target / click-to-loot in 3D!
  const raycaster = new THREE.Raycaster()
  function pickEntityAtClientPos(clientX, clientY) {
    const ndc = new THREE.Vector2((clientX / window.innerWidth) * 2 - 1, -(clientY / window.innerHeight) * 2 + 1)
    raycaster.setFromCamera(ndc, camera)
    let best = null, bestD = 3.2
    for (const en of entities) {
      const center = new THREE.Vector3(en.pos.x, en.pos.y + 1.2, en.pos.z)
      const dRay = raycaster.ray.distanceToPoint(center)
      if (dRay < 1.35 && dRay < bestD) { bestD = dRay; best = en }
    }
    if (best) {
      if (best.kind === 'enemy' && best.dead && best.lootList.length > 0 && hero.pos.distanceTo(best.pos) <= 7.5) {
        openLootWindow(best, `${best.name} · 战利品`)
      } else if (best.kind === 'npc' && hero.pos.distanceTo(best.pos) <= 7.5) {
        selectTarget(best)
        if (best.roleAction === 'hall') openHallRecruitModal()
        else openQuestDialogForNpc(best)
      } else {
        selectTarget(best)
      }
      return
    }
    for (const ch of world.lootChests) {
      if (ch.opened) continue
      const dRay = raycaster.ray.distanceToPoint(new THREE.Vector3(ch.x, ch.y + 0.8, ch.z))
      if (dRay < 1.4 && Math.hypot(hero.pos.x - ch.x, hero.pos.z - ch.z) <= 7.5) {
        ch.lootList = [{ type: 'silver', amount: ch.silver, name: `箱中纹银 ×${ch.silver}` }, { type: 'item', itemId: ch.itemId }]
        openLootWindow(ch, ch.name)
        return
      }
    }
  }

  canvas.addEventListener('mousedown', (e) => {
    audio.unlock()
    if (activeModalKind) return
    dragMode = e.button === 2 ? 'right' : 'left'
    lastX = downX = e.clientX; lastY = downY = e.clientY
  })
  window.addEventListener('mousemove', (e) => {
    if (!dragMode) return
    const dx = e.clientX - lastX, dy = e.clientY - lastY
    lastX = e.clientX; lastY = e.clientY
    camYaw -= dx * 0.0065
    camPitch = THREE.MathUtils.clamp(camPitch + dy * 0.005, 0.14, 1.05)
    if (dragMode === 'right') hero.facing = camYaw + Math.PI
  })
  window.addEventListener('mouseup', (e) => {
    if (!dragMode) return
    const moved = Math.hypot(e.clientX - downX, e.clientY - downY)
    const wasLeft = dragMode === 'left'
    dragMode = null
    if (moved < 6 && wasLeft && !activeModalKind) pickEntityAtClientPos(e.clientX, e.clientY)
  })
  canvas.addEventListener('contextmenu', (e) => e.preventDefault())
  canvas.addEventListener('wheel', (e) => {
    if (activeModalKind) return
    e.preventDefault()
    camDist = THREE.MathUtils.clamp(camDist + e.deltaY * 0.008, 4.6, 21.0)
  }, { passive: false })

  // Mobile Touch Joystick + Camera Swipe + Pinch Zoom + Action Wheel!
  const mobJoy = { active: false, id: null, ox: 0, oy: 0, x: 0, z: 0 }
  const joyZone = document.getElementById('wm-joy-zone')
  const joyBase = document.getElementById('wm-joy-base')
  const joyKnob = document.getElementById('wm-joy-knob')
  const JOY_R = 44
  joyZone.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation(); audio.unlock()
    mobJoy.active = true; mobJoy.id = e.pointerId
    const r = joyBase.getBoundingClientRect()
    mobJoy.ox = r.left + r.width * 0.5; mobJoy.oy = r.top + r.height * 0.5
    joyZone.setPointerCapture(e.pointerId)
  })
  joyZone.addEventListener('pointermove', (e) => {
    if (!mobJoy.active || e.pointerId !== mobJoy.id) return
    e.preventDefault()
    const dx = e.clientX - mobJoy.ox, dy = e.clientY - mobJoy.oy
    const d = Math.hypot(dx, dy), cl = Math.min(JOY_R, d), a = Math.atan2(dy, dx)
    joyKnob.style.transform = `translate(calc(-50% + ${(Math.cos(a) * cl).toFixed(1)}px), calc(-50% + ${(Math.sin(a) * cl).toFixed(1)}px))`
    if (d < 8) { mobJoy.x = 0; mobJoy.z = 0 } else { mobJoy.x = Math.cos(a) * (cl / JOY_R); mobJoy.z = Math.sin(a) * (cl / JOY_R) }
  })
  const endMobJoy = (e) => {
    if (!mobJoy.active || e.pointerId !== mobJoy.id) return
    mobJoy.active = false; mobJoy.x = 0; mobJoy.z = 0
    joyKnob.style.transform = 'translate(-50%, -50%)'
  }
  joyZone.addEventListener('pointerup', endMobJoy)
  joyZone.addEventListener('pointercancel', endMobJoy)

  document.getElementById('wm-wheel').addEventListener('pointerdown', (e) => {
    const skBtn = e.target.closest('[data-mob-skill]')
    if (skBtn) { e.preventDefault(); e.stopPropagation(); tryCastSkill(skBtn.dataset.mobSkill); return }
    if (e.target.closest('#wm-btn-jump')) { e.preventDefault(); e.stopPropagation(); if (hero.onGround) { hero.velY = hero.mounted ? 9.8 : 8.6; hero.onGround = false }; return }
    if (e.target.closest('#wm-btn-mount')) { e.preventDefault(); e.stopPropagation(); tryCastSkill('mount_horse'); return }
    if (e.target.closest('#wm-btn-tab')) { e.preventDefault(); e.stopPropagation(); cycleTabTarget(); return }
    if (e.target.closest('#wm-btn-interact')) { e.preventDefault(); e.stopPropagation(); triggerInteract(); return }
  })

  // Touch camera orbit & pinch on canvas
  const touchCam = { active: false, id: null, lx: 0, ly: 0, sx: 0, sy: 0, pinch: false, pDist: 0 }
  canvas.addEventListener('touchstart', (e) => {
    audio.unlock()
    if (activeModalKind) return
    if (e.touches.length === 2) {
      touchCam.pinch = true; touchCam.active = false
      touchCam.pDist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY)
    } else if (e.touches.length === 1) {
      const t = e.touches[0]
      touchCam.active = true; touchCam.id = t.identifier
      touchCam.lx = touchCam.sx = t.clientX; touchCam.ly = touchCam.sy = t.clientY
    }
  }, { passive: true })
  canvas.addEventListener('touchmove', (e) => {
    if (activeModalKind) return
    if (touchCam.pinch && e.touches.length === 2) {
      e.preventDefault()
      const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY)
      camDist = THREE.MathUtils.clamp(camDist + (touchCam.pDist - d) * 0.04, 4.6, 21.0)
      touchCam.pDist = d
      return
    }
    if (touchCam.active) {
      for (const t of e.touches) {
        if (t.identifier === touchCam.id) {
          e.preventDefault()
          camYaw -= (t.clientX - touchCam.lx) * 0.007
          camPitch = THREE.MathUtils.clamp(camPitch + (t.clientY - touchCam.ly) * 0.005, 0.14, 1.05)
          touchCam.lx = t.clientX; touchCam.ly = t.clientY
          break
        }
      }
    }
  }, { passive: false })
  canvas.addEventListener('touchend', (e) => {
    if (touchCam.active && e.changedTouches.length === 1) {
      const t = e.changedTouches[0]
      if (t.identifier === touchCam.id && Math.hypot(t.clientX - touchCam.sx, t.clientY - touchCam.sy) < 10) {
        pickEntityAtClientPos(t.clientX, t.clientY)
      }
    }
    if (e.touches.length < 2) touchCam.pinch = false
    if (e.touches.length === 0) touchCam.active = false
  }, { passive: true })

  const handleViewportResize = () => {
    const { w, h } = applyViewportClasses()
    camera.aspect = w / Math.max(1, h)
    camera.fov = computeResponsiveFov(w, h)
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2))
    renderer.setSize(w, h)
  }
  window.addEventListener('resize', handleViewportResize)
  window.addEventListener('orientationchange', () => setTimeout(handleViewportResize, 80))
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', handleViewportResize)
    window.visualViewport.addEventListener('scroll', handleViewportResize)
  }

  // =========================================================================
  // 11. MAIN 60FPS WOW SIMULATION & ANIMATION LOOP
  // =========================================================================
  const curSkyTop = new THREE.Color('#162844')
  const curSkyMid = new THREE.Color('#2a4a72')
  const curSkyHor = new THREE.Color('#d6a46c')
  const curFog = new THREE.Color('#364d68')
  const curSun = new THREE.Color('#ffe0b2')

  let prevTime = performance.now()
  let simTime = 0

  function animateRigWalk(rig, speed, t, swingT, mounted) {
    if (mounted) {
      rig.pelvis.position.y = 2.02 + Math.sin(t * 11) * (speed > 0.4 ? 0.07 : 0.02)
      rig.legL.rotation.x = -0.65; rig.legL.rotation.z = -0.35
      rig.legR.rotation.x = -0.65; rig.legR.rotation.z = 0.35
      rig.armL.rotation.x = -0.55; rig.armR.rotation.x = -0.45
      rig.cloakPivot.rotation.x = 0.32 + speed * 0.05
      return
    }
    rig.pelvis.position.y = 1.02 + (speed > 0.4 ? Math.abs(Math.sin(t * 9.5)) * 0.08 : Math.sin(t * 2.4) * 0.02)
    rig.legL.rotation.z = 0; rig.legR.rotation.z = 0
    if (speed > 0.4) {
      const s = Math.sin(t * 9.5) * 0.65
      rig.legL.rotation.x = s; rig.legR.rotation.x = -s
      rig.armL.rotation.x = -s * 0.7
      if (swingT <= 0) rig.armR.rotation.x = s * 0.55
    } else {
      rig.legL.rotation.x *= 0.85; rig.legR.rotation.x *= 0.85
      rig.armL.rotation.x *= 0.85
      if (swingT <= 0) rig.armR.rotation.x = -0.18 + Math.sin(t * 2.2) * 0.05
    }
    if (swingT > 0) {
      const p = 1 - swingT / 0.35
      rig.armR.rotation.x = -2.0 + p * 2.4
      rig.torso.rotation.y = Math.sin(p * Math.PI) * 0.55
    } else {
      rig.torso.rotation.y *= 0.84
    }
    rig.cloakPivot.rotation.x = 0.16 + speed * 0.045 + Math.sin(t * 3.5) * 0.05
  }

  function frame(now) {
    requestAnimationFrame(frame)
    const dt = Math.min(0.05, (now - prevTime) * 0.001)
    prevTime = now
    simTime += dt

    if (toastTimer > 0) { toastTimer -= dt; if (toastTimer <= 0) toastEl.classList.remove('show') }
    if (zoneBannerTimer > 0) { zoneBannerTimer -= dt; if (zoneBannerTimer <= 0) zoneBannerEl.classList.remove('show') }

    // Cooldowns & Buffs
    if (hero.gcdTimer > 0) hero.gcdTimer = Math.max(0, hero.gcdTimer - dt)
    for (const k of Object.keys(hero.cds)) {
      if (hero.cds[k] > 0) hero.cds[k] = Math.max(0, hero.cds[k] - dt)
    }
    if (hero.shieldTimer > 0) hero.shieldTimer = Math.max(0, hero.shieldTimer - dt)
    if (hero.slowTimer > 0) hero.slowTimer = Math.max(0, hero.slowTimer - dt)
    if (hero.chargeProc > 0) hero.chargeProc = Math.max(0, hero.chargeProc - dt)
    if (hero.swingAnim > 0) hero.swingAnim = Math.max(0, hero.swingAnim - dt)
    if (hero.inCombatTimer > 0) hero.inCombatTimer = Math.max(0, hero.inCombatTimer - dt)
    else {
      // WoW out-of-combat natural HP regen & slow Qi decay
      if (hero.hp < hero.maxHp) hero.hp = Math.min(hero.maxHp, hero.hp + hero.maxHp * 0.07 * dt)
      if (hero.qi > 25) hero.qi = Math.max(25, hero.qi - 3 * dt)
    }
    shieldAura.visible = hero.shieldTimer > 0
    if (shieldAura.visible) shieldAura.rotation.y = simTime * 2.2

    // Movement Input (Keyboard + Mobile Joystick)
    let ix = 0, iz = 0
    if (!activeModalKind) {
      if (keys.has('KeyW') || keys.has('ArrowUp')) iz -= 1
      if (keys.has('KeyS') || keys.has('ArrowDown')) iz += 1
      if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1
      if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1
      if (ix === 0 && iz === 0 && (Math.abs(mobJoy.x) > 0.05 || Math.abs(mobJoy.z) > 0.05)) {
        ix = mobJoy.x; iz = mobJoy.z
      }
    }

    const moveVec = new THREE.Vector3()
    const moving = Math.hypot(ix, iz) > 0.05
    if (moving) {
      // Cancel cast bar cleanly if moving during cast!
      if (hero.casting) {
        hero.casting = null
        showToast('移动打断了施法', 1.0)
      }
      const sinY = Math.sin(camYaw), cosY = Math.cos(camYaw)
      moveVec.set(ix * cosY + iz * sinY, 0, -ix * sinY + iz * cosY).normalize()
      const baseSpd = hero.mounted ? 14.4 : 8.2
      const spd = baseSpd * (hero.slowTimer > 0 ? 0.62 : 1.0)
      const dst = world.resolveCollision(hero.pos.x + moveVec.x * spd * dt, hero.pos.z + moveVec.z * spd * dt, 0.65)
      hero.pos.x = dst.x; hero.pos.z = dst.z
      const desiredYaw = Math.atan2(moveVec.x, moveVec.z)
      let diff = desiredYaw - hero.facing
      while (diff > Math.PI) diff -= Math.PI * 2
      while (diff < -Math.PI) diff += Math.PI * 2
      hero.facing += diff * Math.min(1, dt * 13)
      if (hero.onGround) {
        hero.stepTimer -= dt
        if (hero.stepTimer <= 0) {
          audio.playStep()
          hero.stepTimer = hero.mounted ? 0.28 : 0.42
        }
      }
    }

    // Jump & Gravity
    const groundY = getWowTerrainHeight(hero.pos.x, hero.pos.z)
    if (!hero.onGround) {
      hero.velY -= 24.0 * dt
      hero.pos.y += hero.velY * dt
      if (hero.pos.y <= groundY) {
        hero.pos.y = groundY; hero.velY = 0; hero.onGround = true
        audio.playStep()
      }
    } else {
      hero.pos.y = groundY
    }

    heroRig.root.position.copy(hero.pos)
    heroRig.root.rotation.y = hero.facing
    animateRigWalk(heroRig, moving ? (hero.mounted ? 12 : 8) : 0, simTime, hero.swingAnim, hero.mounted)

    if (hero.mounted) {
      horseRig.root.position.copy(hero.pos)
      horseRig.root.rotation.y = hero.facing
      const gSpeed = moving ? simTime * 13 : simTime * 2
      horseRig.legs[0].rotation.x = moving ? Math.sin(gSpeed) * 0.72 : 0
      horseRig.legs[1].rotation.x = moving ? Math.sin(gSpeed + 0.8) * 0.72 : 0
      horseRig.legs[2].rotation.x = moving ? -Math.sin(gSpeed) * 0.72 : 0
      horseRig.legs[3].rotation.x = moving ? -Math.sin(gSpeed + 0.8) * 0.72 : 0
      horseRig.tail.rotation.x = -0.42 - (moving ? 0.35 + Math.sin(gSpeed) * 0.15 : 0)
    }

    // Cast Bar Progress
    const cbEl = document.getElementById('wow-castbar')
    if (hero.casting) {
      hero.casting.elapsed += dt
      const pct = Math.min(1, hero.casting.elapsed / hero.casting.duration)
      cbEl.classList.add('show')
      document.getElementById('wow-castbar-fill').style.width = `${pct * 100}%`
      document.getElementById('wow-castbar-lbl').textContent = hero.casting.skill.name
      document.getElementById('wow-castbar-rem').textContent = `${Math.max(0, hero.casting.duration - hero.casting.elapsed).toFixed(1)}s`
      if (hero.casting.elapsed >= hero.casting.duration) {
        const fin = hero.casting
        hero.casting = null
        finishSkillCast(fin.skill, fin.target)
      }
    } else {
      cbEl.classList.remove('show')
    }

    // Update Zone Atmosphere & Music Smoothly!
    const zn = getWowZoneAt(hero.pos.x, hero.pos.z)
    if (zn.id !== currentZoneId) {
      currentZoneId = zn.id
      announceZone(zn)
    }
    const lerpF = Math.min(1, dt * 1.4)
    curSkyTop.lerp(new THREE.Color(zn.skyTop), lerpF)
    curSkyMid.lerp(new THREE.Color(zn.skyMid), lerpF)
    curSkyHor.lerp(new THREE.Color(zn.skyHorizon), lerpF)
    curFog.lerp(new THREE.Color(zn.fogColor), lerpF)
    curSun.lerp(new THREE.Color(zn.sunColor), lerpF)
    world.skyMat.uniforms.uTop.value.copy(curSkyTop)
    world.skyMat.uniforms.uMid.value.copy(curSkyMid)
    world.skyMat.uniforms.uHorizon.value.copy(curSkyHor)
    scene.fog.color.copy(curFog)
    scene.fog.near += (zn.fogNear - scene.fog.near) * lerpF
    scene.fog.far += (zn.fogFar - scene.fog.far) * lerpF
    sunLight.color.copy(curSun)
    sunLight.intensity += (zn.sunInt - sunLight.intensity) * lerpF
    sunLight.position.set(hero.pos.x + 42, hero.pos.y + 68, hero.pos.z - 36)
    sunLight.target.position.copy(hero.pos)
    audio.setMusicState(hero.inCombatTimer > 0 ? 'combat' : zn.id === 'liangshan' ? 'camp' : 'explore')

    // Update Enemies (Aggro, Pursuit, Cast Telegraphs, Burn DOT, Respawn!)
    const heroStats = computeHeroStats()
    const armorDR = Math.min(0.55, heroStats.armor * 0.0065)
    for (const en of entities) {
      if (en.kind !== 'enemy') continue
      if (en.dead) {
        if (en.lootBeam.visible) en.lootBeam.rotation.y = simTime * 1.8
        en.respawnTimer -= dt
        if (en.respawnTimer <= 0) {
          en.dead = false; en.hp = en.maxHp; en.aggro = false
          en.pos.copy(en.spawnPos)
          en.rig.root.rotation.x = 0
          en.rig.root.position.copy(en.pos)
          en.lootList = []; en.lootBeam.visible = false
        }
        continue
      }
      if (en.slowTimer > 0) en.slowTimer = Math.max(0, en.slowTimer - dt)
      if (en.stunTimer > 0) en.stunTimer = Math.max(0, en.stunTimer - dt)
      if (en.swingAnim > 0) en.swingAnim = Math.max(0, en.swingAnim - dt)
      if (en.burnTimer > 0) {
        en.burnTimer = Math.max(0, en.burnTimer - dt)
        en.burnTick -= dt
        if (en.burnTick <= 0) { en.burnTick = 1.0; dealDamageToEnemy(en, 18, { vfxColor: '#ff7030' }) }
      }

      const dHero = hero.pos.distanceTo(en.pos)
      if (!en.aggro && dHero < (en.rank === 'normal' ? 12 : 14)) en.aggro = true
      if (en.aggro && en.pos.distanceTo(en.spawnPos) > 36) { en.aggro = false; en.hp = en.maxHp }

      if (en.stunTimer > 0) {
        animateRigWalk(en.rig, 0, simTime, 0, false)
        continue
      }

      if (en.aggro) {
        hero.inCombatTimer = Math.max(hero.inCombatTimer, 4.0)
        en.facing = Math.atan2(hero.pos.x - en.pos.x, hero.pos.z - en.pos.z)

        // Boss / Elite Telegraphed Heavy Cast!
        if (en.castDur > 0 && en.castTimer > 0) {
          en.castTimer -= dt
          en.teleMesh.visible = true
          if (en.castTimer <= 0) {
            en.teleMesh.visible = false
            en.castDur = 0
            spawnRingVfx(en.pos.x, en.pos.z, '#ff3c28', 5.8, 0.55)
            audio.play('impact', { vol: 0.72 })
            if (dHero <= 5.8) {
              const dmg = Math.round(en.atk * 1.9 * (1 - armorDR) * (hero.shieldTimer > 0 ? 0.4 : 1.0))
              hero.hp = Math.max(1, hero.hp - dmg)
              spawnSct(hero.pos, `-${dmg}`, 'dmg-taken')
            }
          }
          en.rig.root.rotation.y = en.facing
          continue
        }

        if (en.rank !== 'normal') {
          en.specialCd -= dt
          if (en.specialCd <= 0 && dHero < 7.0) {
            en.specialCd = 10.5
            en.castDur = 1.65; en.castTimer = 1.65
            showToast(`⚠ 【${en.name}】正在蓄力施放【${en.castSkillName}】！躲出红圈或用 [6] 打断！`, 2.0)
            continue
          }
        }

        const atkRange = en.rig && en.enemyType === 'cangzhou_guard' && en.name.includes('弓') ? 11.5 : 3.2
        if (dHero > atkRange) {
          const spd = (en.slowTimer > 0 ? 2.6 : 4.8)
          const nx = en.pos.x + Math.sin(en.facing) * spd * dt
          const nz = en.pos.z + Math.cos(en.facing) * spd * dt
          const res = world.resolveCollision(nx, nz, 0.6)
          en.pos.set(res.x, getWowTerrainHeight(res.x, res.z), res.z)
          animateRigWalk(en.rig, 5, simTime, 0, false)
        } else {
          en.atkCd -= dt
          if (en.atkCd <= 0) {
            en.atkCd = 1.75; en.swingAnim = 0.35
            const dmg = Math.max(4, Math.round(en.atk * (1 - armorDR) * (hero.shieldTimer > 0 ? 0.4 : 1.0)))
            hero.hp -= dmg
            hero.qi = Math.min(hero.maxQi, hero.qi + 6)
            spawnSct(hero.pos, `-${dmg}`, 'dmg-taken')
            audio.play('slash', { vol: 0.32 })
            if (hero.hp <= 0) {
              // Respawn cleanly at Liangshan Stronghold bonfire (classic WoW Spirit Healer safety!)
              hero.hp = hero.maxHp; hero.qi = 40; hero.inCombatTimer = 0
              hero.pos.set(0, getWowTerrainHeight(0, 10), 10)
              en.aggro = false
              showToast('力竭重伤，已护送回【水泊梁山 · 聚义大寨】休整！', 3.4)
            }
          }
          animateRigWalk(en.rig, 0, simTime, en.swingAnim, false)
        }
      } else {
        // Gentle return to spawn post
        const dSp = en.pos.distanceTo(en.spawnPos)
        if (dSp > 1.0) {
          en.facing = Math.atan2(en.spawnPos.x - en.pos.x, en.spawnPos.z - en.pos.z)
          en.pos.x += Math.sin(en.facing) * 3.5 * dt
          en.pos.z += Math.cos(en.facing) * 3.5 * dt
          en.pos.y = getWowTerrainHeight(en.pos.x, en.pos.z)
          animateRigWalk(en.rig, 4, simTime, 0, false)
        } else {
          animateRigWalk(en.rig, 0, simTime, 0, false)
        }
      }
      en.rig.root.position.copy(en.pos)
      en.rig.root.rotation.y = en.facing
    }

    // Update Party Companions (follow hero & fight active/aggro enemies!)
    partyAllies.forEach((al, idx) => {
      if (al.swingAnim > 0) al.swingAnim = Math.max(0, al.swingAnim - dt)
      let fightT = activeTarget && activeTarget.kind === 'enemy' && !activeTarget.dead && hero.pos.distanceTo(activeTarget.pos) < 22 ? activeTarget : null
      if (!fightT) fightT = entities.find((e) => e.kind === 'enemy' && !e.dead && e.aggro && hero.pos.distanceTo(e.pos) < 24)

      if (fightT) {
        const d = al.pos.distanceTo(fightT.pos)
        const rng = al.def.ranged ? 12.5 : 3.2
        al.facing = Math.atan2(fightT.pos.x - al.pos.x, fightT.pos.z - al.pos.z)
        if (d > rng) {
          al.pos.x += Math.sin(al.facing) * 7.8 * dt
          al.pos.z += Math.cos(al.facing) * 7.8 * dt
          al.pos.y = getWowTerrainHeight(al.pos.x, al.pos.z)
          animateRigWalk(al.rig, 8, simTime, 0, false)
        } else {
          al.atkCd -= dt
          if (al.atkCd <= 0) {
            al.atkCd = 1.55; al.swingAnim = 0.35
            dealDamageToEnemy(fightT, al.def.atk, { vfxColor: al.def.tierId === 'tiangang' ? '#7ce6ff' : '#ffd878' })
            if (al.def.ranged) spawnPillarVfx(fightT.pos.x, fightT.pos.z, al.def.tierId === 'tiangang' ? '#7ce6ff' : '#ffe090', 7, 0.32, 0.28)
          }
          animateRigWalk(al.rig, 0, simTime, al.swingAnim, false)
        }
      } else {
        const side = idx === 0 ? -2.4 : 2.4
        const gx = hero.pos.x + Math.cos(hero.facing) * side - Math.sin(hero.facing) * 2.6
        const gz = hero.pos.z - Math.sin(hero.facing) * side - Math.cos(hero.facing) * 2.6
        const dG = Math.hypot(gx - al.pos.x, gz - al.pos.z)
        if (dG > 1.2) {
          al.facing = Math.atan2(gx - al.pos.x, gz - al.pos.z)
          const sp = Math.min(14.5, 4.5 + dG * 1.4)
          al.pos.x += Math.sin(al.facing) * sp * dt
          al.pos.z += Math.cos(al.facing) * sp * dt
          al.pos.y = getWowTerrainHeight(al.pos.x, al.pos.z)
          animateRigWalk(al.rig, sp, simTime, 0, false)
        } else {
          animateRigWalk(al.rig, 0, simTime, 0, false)
        }
        if (al.hp < al.maxHp) al.hp = Math.min(al.maxHp, al.hp + al.maxHp * 0.08 * dt)
      }
      al.rig.root.position.copy(al.pos)
      al.rig.root.rotation.y = al.facing
    })

    // Update Target Ground Selection Ring
    if (activeTarget && !activeTarget.dead) {
      targetRingGrp.visible = true
      targetRingGrp.position.set(activeTarget.pos.x, activeTarget.pos.y + 0.10, activeTarget.pos.z)
      targetRingGrp.rotation.y = simTime * 1.1
      ringMat.color.set(activeTarget.kind === 'npc' ? '#48f288' : '#ff3c2e')
      const rSc = activeTarget.rank === 'boss' ? 1.55 : activeTarget.rank === 'elite' ? 1.3 : 1.0
      targetRingGrp.scale.setScalar(rSc)
    } else {
      targetRingGrp.visible = false
    }

    // Update Active 3D VFX
    for (let i = activeVfx.length - 1; i >= 0; i--) {
      const fx = activeVfx[i]
      fx.t += dt
      const p = Math.min(1, fx.t / fx.dur)
      fx.update(p, dt)
      if (fx.t >= fx.dur) {
        scene.remove(fx.mesh)
        fx.mesh.geometry?.dispose?.()
        fx.mat?.dispose?.()
        activeVfx.splice(i, 1)
      }
    }

    // Update World Props & Smooth WoW Third-Person Camera!
    world.update(dt, simTime, hero.pos)
    const lookY = hero.pos.y + (hero.mounted ? 2.6 : 1.85)
    const camX = hero.pos.x + Math.sin(camYaw) * Math.cos(camPitch) * camDist
    const camZ = hero.pos.z + Math.cos(camYaw) * Math.cos(camPitch) * camDist
    const rawCamY = lookY + Math.sin(camPitch) * camDist
    const minCamY = getWowTerrainHeight(camX, camZ) + 1.15
    camera.position.set(camX, Math.max(minCamY, rawCamY), camZ)
    camera.lookAt(hero.pos.x, lookY, hero.pos.z)

    renderer.render(scene, camera)

    // Update Projected 3D Nameplates & Floating Golden Quest Markers
    for (const ent of entities) {
      const el = npNodes.get(ent.id)
      if (!el) continue
      const d = hero.pos.distanceTo(ent.pos)
      if (ent.dead || d > 44) { el.style.display = 'none'; continue }
      const pt = projectWorldToScreen(new THREE.Vector3(ent.pos.x, ent.pos.y + (ent.rank === 'boss' ? 3.3 : 2.55), ent.pos.z))
      if (!pt) { el.style.display = 'none'; continue }
      el.style.display = 'flex'
      el.style.left = `${pt.x.toFixed(1)}px`
      el.style.top = `${pt.y.toFixed(1)}px`
      el.classList.toggle('is-target', activeTarget === ent)
      if (ent.kind === 'npc') {
        const qm = el.querySelector('.np-quest-mark')
        const qs = getNpcQuestState(ent.id)
        if (qs) {
          qm.style.display = 'block'
          qm.textContent = qs.mark
          qm.className = `np-quest-mark ${qs.type}`
        } else {
          qm.style.display = 'none'
        }
      } else {
        el.querySelector('.np-bar-fill').style.width = `${Math.max(0, (ent.hp / ent.maxHp) * 100)}%`
        const cw = el.querySelector('.np-cast-wrap')
        if (ent.castDur > 0 && ent.castTimer > 0) {
          cw.classList.add('show')
          cw.querySelector('.np-cast-fill').style.width = `${Math.min(100, (1 - ent.castTimer / ent.castDur) * 100)}%`
        } else {
          cw.classList.remove('show')
        }
      }
    }

    // Update Action Bar Cooldowns (Radial Clock Sweep + GCD + Qi Tint + Proc Glow!)
    for (const sk of WOW_SKILLS) {
      const rem = Math.max(hero.cds[sk.id] || 0, sk.gcd > 0 ? hero.gcdTimer : 0)
      const total = (hero.cds[sk.id] || 0) > hero.gcdTimer ? sk.cd : sk.gcd
      const deg = rem > 0.05 && total > 0 ? Math.round((rem / total) * 360) : 0
      const btn = slotsEl.querySelector(`[data-skill-id="${sk.id}"]`)
      if (btn) {
        btn.classList.toggle('no-qi', sk.qiCost > 0 && hero.qi < sk.qiCost)
        btn.classList.toggle('proc', sk.id === 'frost_charge' && hero.chargeProc > 0)
        btn.classList.toggle('active-buff', (sk.id === 'iron_guard' && hero.shieldTimer > 0) || (sk.id === 'mount_horse' && hero.mounted))
        const cdEl = btn.querySelector(`[data-cd="${sk.id}"]`)
        if (cdEl) {
          cdEl.classList.toggle('show', rem > 0.05)
          if (rem > 0.05) {
            cdEl.style.background = `conic-gradient(rgba(6,8,12,0.78) ${deg}deg, rgba(6,8,12,0.12) ${deg}deg)`
            cdEl.textContent = rem >= 1 ? `${Math.ceil(rem)}` : ''
          }
        }
      }
      const mobCd = document.querySelector(`[data-mob-cd="${sk.id}"]`)
      if (mobCd) {
        mobCd.classList.toggle('show', rem > 0.05)
        if (rem > 0.05) {
          mobCd.style.background = `conic-gradient(rgba(6,8,12,0.78) ${deg}deg, rgba(6,8,12,0.12) ${deg}deg)`
          mobCd.textContent = rem >= 1 ? `${Math.ceil(rem)}` : ''
        }
      }
    }

    // Mobile Contextual Interact Pill
    const mobInt = document.getElementById('wm-btn-interact')
    const nearIt = findNearestInteractable()
    if (nearIt) {
      mobInt.classList.add('show')
      mobInt.textContent = nearIt.label.slice(0, 6)
    } else {
      mobInt.classList.remove('show')
    }

    updateHudFrames()
    renderMinimap()
  }

  // QA & Verification Hook
  window.__WOW__ = {
    state,
    hero,
    entities,
    selectTarget,
    tryCastSkill,
    openHallRecruitModal,
    openCharacterModal,
    openBagModal,
    openWorldMapModal,
    openQuestDialogForNpc: (id) => {
      const n = entities.find((e) => e.id === id)
      if (n) openQuestDialogForNpc(n)
    },
    closeModal,
    setMobile(on) {
      manualMobileOverride = Boolean(on)
      isMobile = Boolean(on)
      applyViewportClasses()
    },
    refreshViewport: handleViewportResize,
    teleport(x, z) {
      hero.pos.set(x, getWowTerrainHeight(x, z), z)
      partyAllies.forEach((al, idx) => al.pos.set(x + (idx === 0 ? -2.4 : 2.4), getWowTerrainHeight(x, z), z + 2.2))
    },
    mountNow() {
      hero.mounted = true
      horseRig.root.visible = true
      updateHudFrames()
    },
  }

  requestAnimationFrame(frame)
}

bootWowGame()
