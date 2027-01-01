import * as THREE from 'three'
import { WORLD, WINTER_MOODS, fbm2 } from './config.js'
import { ROAD_POLYLINES, getTerrainHeight as getCangzhouHeight, getRoadDistance as getCangzhouRoadDist } from './world.js'

function distToSeg(px, pz, ax, az, bx, bz) {
  const vx = bx - ax, vz = bz - az
  const wx = px - ax, wz = pz - az
  const len2 = vx * vx + vz * vz
  const t = len2 > 0.0001 ? Math.max(0, Math.min(1, (wx * vx + wz * vz) / len2)) : 0
  return Math.hypot(px - (ax + vx * t), pz - (az + vz * t))
}

function minPolyDist(polylines, x, z) {
  let best = 999
  for (const poly of polylines) {
    for (let i = 0; i < poly.length - 1; i++) {
      const d = distToSeg(x, z, poly[i][0], poly[i][1], poly[i + 1][0], poly[i + 1][1])
      if (d < best) best = d
    }
  }
  return best
}

// =========================================================================
// MAP 2: 《大名府夜市商街》 — Red-Lantern Song Night Market Topography & Moods
// =========================================================================
export const DAMING_ROADS = [
  // Central North-South Grand Avenue: South Gate -> Drum Tower -> North Canal
  [[0, 74], [0, 40], [0, 10], [0, -24], [0, -64]],
  // Southern Merchant Cross Street: Tavern <-> Drum Plaza <-> Curio Hall
  [[-56, 36], [-24, 36], [0, 36], [24, 36], [56, 36]],
  // Central Lantern Boulevard
  [[-66, 10], [-28, 10], [0, 10], [28, 10], [66, 10]],
  // Northern Heist Boulevard: West Gate <-> Silk Emporium <-> Prefect Vault
  [[-72, -16], [-44, -16], [0, -16], [44, -16], [68, -16]],
  // West Perimeter Alley to West City Gate
  [[-68, 42], [-68, 10], [-68, -16], [-72, -48]],
  // East Back-Alley Heist Route
  [[66, 42], [66, 10], [66, -16], [66, -48]],
  // North Canal Promenade
  [[-72, -48], [-32, -56], [6, -64], [52, -54]],
]

export function getDamingRoadDist(x, z) {
  return minPolyDist(DAMING_ROADS, x, z)
}

export function getDamingTerrainHeight(x, z) {
  // Subtle Song stone-plaza grade with gentle crown at Drum Tower
  let h = 0.16 + (fbm2(x * 0.04 + 1.7, z * 0.04 + 2.9, 2) - 0.5) * 0.16
  // Slight raised stone dais at central Drum Tower plaza
  const dDrum = Math.hypot(x, z - 10)
  if (dDrum < 12) {
    const f = Math.min(1, (12 - dDrum) / 4.0)
    h = h * (1 - f) + 0.34 * f
  }
  // North Canal Basin along z < -68 (stealth boat extraction!)
  if (z < -66) {
    const dip = Math.min(1, (-66 - z) / 5.5)
    h = h * (1 - dip) + (-1.28) * dip
  }
  // Pier dock platform at North Water Gate (6, -72)
  if (Math.hypot(x - 6, z - (-71)) < 5.2) {
    h = Math.max(h, 0.12)
  }
  return h
}

export const DAMING_MOODS = {
  lanternNight: {
    id: 'lanternNight',
    label: '华灯 · 夜市',
    chillRate: 0.42,
    snowIntensity: 0.28,
    snowCover: 0.24,
    bg: new THREE.Color('#1a1d2e'),
    fogColor: new THREE.Color('#27293c'),
    fogNear: 34,
    fogFar: 82,
    heightFogColor: new THREE.Color('#3b374a'),
    heightFogTop: 2.6,
    heightFogDensity: 0.26,
    sunDir: new THREE.Vector3(0.45, 0.58, 0.42).normalize(),
    sunColor: new THREE.Color('#d8b08a'),
    sunIntensity: 0.62,
    skyAmbient: new THREE.Color('#474c6e'),
    groundAmbient: new THREE.Color('#2d2522'),
    shadowTint: new THREE.Color('#1b1d34'),
    foliageMoodTint: new THREE.Color('#7a6856'),
    outlineTint: new THREE.Color('#0c0e18'),
    depthEdgeStrength: 0.64,
    normalHighlight: 0.28,
    normalCrease: 0.22,
    lightSteps: 5.0,
    fireLightIntensity: 3.6,
    lanternLightIntensity: 3.1,
    shaftStrength: 0.0,
    shaftColor: new THREE.Color('#f0c080'),
    bloomStrength: 0.42,
    bloomThreshold: 0.92,
    waterTint: new THREE.Color('#132234'),
    waterReflect: 0.82,
  },
  curfewMidnight: {
    id: 'curfewMidnight',
    label: '打更 · 宵禁',
    chillRate: 0.85,
    snowIntensity: 0.62,
    snowCover: 0.46,
    bg: new THREE.Color('#121524'),
    fogColor: new THREE.Color('#1e2236'),
    fogNear: 28,
    fogFar: 66,
    heightFogColor: new THREE.Color('#313044'),
    heightFogTop: 3.0,
    heightFogDensity: 0.34,
    sunDir: new THREE.Vector3(-0.42, 0.52, -0.45).normalize(),
    sunColor: new THREE.Color('#9e92b8'),
    sunIntensity: 0.44,
    skyAmbient: new THREE.Color('#343c5e'),
    groundAmbient: new THREE.Color('#211b1e'),
    shadowTint: new THREE.Color('#14172b'),
    foliageMoodTint: new THREE.Color('#6a6268'),
    outlineTint: new THREE.Color('#090b14'),
    depthEdgeStrength: 0.68,
    normalHighlight: 0.32,
    normalCrease: 0.24,
    lightSteps: 5.0,
    fireLightIntensity: 4.4,
    lanternLightIntensity: 3.6,
    shaftStrength: 0.0,
    shaftColor: new THREE.Color('#d8a676'),
    bloomStrength: 0.48,
    bloomThreshold: 0.88,
    waterTint: new THREE.Color('#0c1828'),
    waterReflect: 0.86,
  },
  martialLockdown: {
    id: 'martialLockdown',
    label: '戒严 · 闭城',
    chillRate: 1.42,
    snowIntensity: 0.94,
    snowCover: 0.72,
    bg: new THREE.Color('#101220'),
    fogColor: new THREE.Color('#1f1c2c'),
    fogNear: 22,
    fogFar: 52,
    heightFogColor: new THREE.Color('#3a252e'),
    heightFogTop: 3.4,
    heightFogDensity: 0.42,
    sunDir: new THREE.Vector3(-0.5, 0.66, 0.42).normalize(),
    sunColor: new THREE.Color('#8e7a9c'),
    sunIntensity: 0.40,
    skyAmbient: new THREE.Color('#2f304c'),
    groundAmbient: new THREE.Color('#1b1418'),
    shadowTint: new THREE.Color('#161426'),
    foliageMoodTint: new THREE.Color('#66626c'),
    outlineTint: new THREE.Color('#080910'),
    depthEdgeStrength: 0.74,
    normalHighlight: 0.34,
    normalCrease: 0.25,
    lightSteps: 5.0,
    fireLightIntensity: 5.2,
    lanternLightIntensity: 4.0,
    shaftStrength: 0.0,
    shaftColor: new THREE.Color('#d4846c'),
    bloomStrength: 0.52,
    bloomThreshold: 0.84,
    waterTint: new THREE.Color('#0a1220'),
    waterReflect: 0.9,
  },
}

// =========================================================================
// MAP 3: 《生辰纲 · 黄泥冈险道》 — Pine Canyon Ridge & Live Convoy Route!
// =========================================================================
export const HUANGNIGANG_CONVOY_ROUTE = [
  [-74, 48],
  [-52, 34],
  [-24, 18],
  [-6, 4],
  [4, -6],
  [24, -18],
  [48, -32],
  [68, -48],
]

export const HUANGNIGANG_ROADS = [
  // Imperial Convoy S-Curve Post Road through the Pine Canyon!
  HUANGNIGANG_CONVOY_ROUTE,
  // South Ambush Approach: South Outpost -> Pavilion & West Bridge
  [[-16, 72], [-22, 48], [-52, 34]],
  [[-16, 72], [0, 38], [4, -6]],
  // North Canyon Flank: West Pass <-> Yang Zhi Vanguard Camp <-> Pavilion <-> East Bridge
  [[-72, -62], [-46, -34], [-20, -22], [4, -6]],
  [[4, -6], [34, -2], [54, 20], [28, 34]],
  [[48, -32], [62, -46], [74, -62]],
]

export function getHuangnigangRoadDist(x, z) {
  return minPolyDist(HUANGNIGANG_ROADS, x, z)
}

export function getHuangnigangTerrainHeight(x, z) {
  // Dramatic pine-ridge mountain canyon with a sunken S-curve convoy post road!
  let h = (fbm2(x * 0.028 + 8.1, z * 0.028 + 4.3, 3) - 0.42) * 3.4 + 0.95
  // Perimeter sheer canyon ridges
  const edgeDist = Math.max(Math.abs(x) - 76, Math.abs(z) - 76, 0)
  h += Math.min(edgeDist * 0.55, 6.0)

  // Sunken canyon valley along the Imperial Convoy S-curve road
  const dConvoy = minPolyDist([HUANGNIGANG_CONVOY_ROUTE], x, z)
  if (dConvoy < 12.5) {
    const f = Math.min(1, (12.5 - dConvoy) / 5.5)
    h = h * (1 - f * 0.85) + 0.16 * (f * 0.85)
  }

  // Other mountain trails smoothed gently
  const dRoad = getHuangnigangRoadDist(x, z)
  const rBlend = Math.max(0, 1 - dRoad / 4.2)
  h = h * (1 - rBlend * 0.6) + 0.28 * rBlend * 0.6

  // Flat architectural pads for POIs & extractions
  for (const [cx, cz, r, targetH] of [
    [-16, 72, 13, 0.55],   // 南坡伏击哨
    [-52, 34, 12, 0.18],   // 西隘石桥
    [4, -6, 15, 0.18],     // 黄泥冈松林草亭 (白胜酒担)
    [-46, -34, 17, 0.68],  // 杨志先遣军营
    [54, 20, 16, 0.72],    // 东岭御林哨卡
    [-72, -62, 10, 0.75],  // 西崖栈道
    [74, -62, 10, 0.75],   // 东崖索桥
    [28, 34, 9, 0.45],     // 山腹密道
  ]) {
    const d = Math.hypot(x - cx, z - cz)
    if (d < r) {
      const f = Math.min(1, (r - d) / 4.2)
      h = h * (1 - f) + targetH * f
    }
  }
  return h
}

export const HUANGNIGANG_MOODS = {
  amberRidge: {
    id: 'amberRidge',
    label: '残霞 · 松冈',
    chillRate: 0.48,
    snowIntensity: 0.26,
    snowCover: 0.22,
    bg: new THREE.Color('#443832'),
    fogColor: new THREE.Color('#6b5848'),
    fogNear: 40,
    fogFar: 92,
    heightFogColor: new THREE.Color('#8c745c'),
    heightFogTop: 2.5,
    heightFogDensity: 0.24,
    sunDir: new THREE.Vector3(0.68, 0.36, 0.32).normalize(),
    sunColor: new THREE.Color('#f0be7a'),
    sunIntensity: 0.94,
    skyAmbient: new THREE.Color('#6e6258'),
    groundAmbient: new THREE.Color('#3e3226'),
    shadowTint: new THREE.Color('#322a36'),
    foliageMoodTint: new THREE.Color('#8a7644'),
    outlineTint: new THREE.Color('#181312'),
    depthEdgeStrength: 0.58,
    normalHighlight: 0.28,
    normalCrease: 0.20,
    lightSteps: 5.0,
    fireLightIntensity: 3.1,
    lanternLightIntensity: 2.0,
    shaftStrength: 0.09,
    shaftColor: new THREE.Color('#f2cd8c'),
    bloomStrength: 0.30,
    bloomThreshold: 1.0,
    waterTint: new THREE.Color('#202b36'),
    waterReflect: 0.68,
  },
  crimsonCanyon: {
    id: 'crimsonCanyon',
    label: '烽烟 · 险道',
    chillRate: 0.92,
    snowIntensity: 0.65,
    snowCover: 0.52,
    bg: new THREE.Color('#251d28'),
    fogColor: new THREE.Color('#3b2c38'),
    fogNear: 30,
    fogFar: 70,
    heightFogColor: new THREE.Color('#563c44'),
    heightFogTop: 3.0,
    heightFogDensity: 0.34,
    sunDir: new THREE.Vector3(-0.56, 0.34, -0.44).normalize(),
    sunColor: new THREE.Color('#cf8c72'),
    sunIntensity: 0.54,
    skyAmbient: new THREE.Color('#4a3e54'),
    groundAmbient: new THREE.Color('#281f1e'),
    shadowTint: new THREE.Color('#221a2e'),
    foliageMoodTint: new THREE.Color('#7a6456'),
    outlineTint: new THREE.Color('#100c14'),
    depthEdgeStrength: 0.66,
    normalHighlight: 0.30,
    normalCrease: 0.22,
    lightSteps: 5.0,
    fireLightIntensity: 4.3,
    lanternLightIntensity: 2.6,
    shaftStrength: 0.02,
    shaftColor: new THREE.Color('#e09874'),
    bloomStrength: 0.40,
    bloomThreshold: 0.92,
    waterTint: new THREE.Color('#161b28'),
    waterReflect: 0.78,
  },
  blizzardRidge: {
    id: 'blizzardRidge',
    label: '朔风 · 封冈',
    chillRate: 1.54,
    snowIntensity: 1.0,
    snowCover: 0.84,
    bg: new THREE.Color('#101724'),
    fogColor: new THREE.Color('#1c2436'),
    fogNear: 23,
    fogFar: 55,
    heightFogColor: new THREE.Color('#2e384e'),
    heightFogTop: 3.4,
    heightFogDensity: 0.44,
    sunDir: new THREE.Vector3(-0.46, 0.68, 0.48).normalize(),
    sunColor: new THREE.Color('#7c96bd'),
    sunIntensity: 0.42,
    skyAmbient: new THREE.Color('#2d3e5a'),
    groundAmbient: new THREE.Color('#151b2a'),
    shadowTint: new THREE.Color('#141c30'),
    foliageMoodTint: new THREE.Color('#6b7a8c'),
    outlineTint: new THREE.Color('#090d16'),
    depthEdgeStrength: 0.74,
    normalHighlight: 0.34,
    normalCrease: 0.24,
    lightSteps: 5.0,
    fireLightIntensity: 5.0,
    lanternLightIntensity: 3.0,
    shaftStrength: 0.0,
    shaftColor: new THREE.Color('#9cb8d8'),
    bloomStrength: 0.48,
    bloomThreshold: 0.86,
    waterTint: new THREE.Color('#0a1524'),
    waterReflect: 0.85,
  },
}

// =========================================================================
// MAP 0 (TUTORIAL): 《梁山雪径 · 试剑演武》 — Compact 92×92 Tutorial Stage!
// =========================================================================
export const TUTORIAL_ROADS = [
  // Linear guided snow valley: South Camp -> Gate 1 -> Dodge Choke -> Sparring Glade -> Watch Pavilion -> North Ferry
  [[0, 34], [0, 25], [0, 18], [0, 13], [0, 8], [0, 2], [0, -5], [0, -12.5], [0, -21], [0, -29.5]],
  // West back-alley around Watch Pavilion directly to glowing Code Note
  [[0, -5], [-7.5, -8.5], [-7.5, -15.5], [0, -19.5]],
  // East flank path in Sparring Glade toward Archer Ridge
  [[0, 6], [9.5, 4], [10.5, -1], [0, -5]],
]

export function getTutorialRoadDist(x, z) {
  return minPolyDist(TUTORIAL_ROADS, x, z)
}

export function getTutorialTerrainHeight(x, z) {
  let h = 0.22 + (fbm2(x * 0.045 + 3.1, z * 0.045 + 5.7, 2) - 0.48) * 0.45
  const edgeDist = Math.max(Math.abs(x) - 32, Math.abs(z) - 34, 0)
  h += Math.min(edgeDist * 0.45, 3.6)

  const dRoad = getTutorialRoadDist(x, z)
  const rBlend = Math.max(0, 1 - dRoad / 3.4)
  h = h * (1 - rBlend * 0.75) + 0.20 * (rBlend * 0.75)

  // Flat architectural pads for the 6 gated tutorial zones
  for (const [cx, cz, r, targetH] of [
    [0, 29, 11.5, 0.22],
    [0, 13, 6.5, 0.20],
    [0, 2, 13.5, 0.20],
    [0, -12.5, 11.5, 0.24],
    [0, -29.5, 8.5, 0.16],
  ]) {
    const d = Math.hypot(x - cx, z - cz)
    if (d < r) {
      const f = Math.min(1, (r - d) / 3.5)
      h = h * (1 - f) + targetH * f
    }
  }

  // Scenic frozen pond beside the North Extraction Ferry (-15, -28)
  const dPond = Math.hypot(x - (-15), z - (-28))
  if (dPond < 9.4) {
    const pf = Math.min(1, (9.4 - dPond) / 3.8)
    h = h * (1 - pf) + (-1.18) * pf
  }
  return h
}

export const TUTORIAL_MOOD = {
  id: 'tutorialDusk',
  label: '雪霁 · 演武',
  chillRate: 0.28,
  snowIntensity: 0.34,
  snowCover: 0.42,
  bg: new THREE.Color('#354050'),
  fogColor: new THREE.Color('#5a6878'),
  fogNear: 46,
  fogFar: 112,
  heightFogColor: new THREE.Color('#7a8796'),
  heightFogTop: 2.3,
  heightFogDensity: 0.20,
  sunDir: new THREE.Vector3(0.62, 0.46, 0.38).normalize(),
  sunColor: new THREE.Color('#f4cc8c'),
  sunIntensity: 0.96,
  skyAmbient: new THREE.Color('#6a7c92'),
  groundAmbient: new THREE.Color('#3b352e'),
  shadowTint: new THREE.Color('#2a3244'),
  foliageMoodTint: new THREE.Color('#768878'),
  outlineTint: new THREE.Color('#141820'),
  depthEdgeStrength: 0.56,
  normalHighlight: 0.28,
  normalCrease: 0.20,
  lightSteps: 5.0,
  fireLightIntensity: 3.4,
  lanternLightIntensity: 2.4,
  shaftStrength: 0.11,
  shaftColor: new THREE.Color('#f5d698'),
  bloomStrength: 0.32,
  bloomThreshold: 0.98,
  waterTint: new THREE.Color('#1a3346'),
  waterReflect: 0.78,
}

// =========================================================================
// UNIFIED STAGE MAP REGISTRY (Tutorial Small Map + 3 Campaign Stages)
// =========================================================================
export const STAGE_MAPS = {
  tutorial: {
    id: 'tutorial',
    order: 0,
    numeral: '习',
    isTutorial: true,
    name: '梁山雪径 · 试剑演武',
    shortName: '雪径试剑',
    mapTitle: '梁山雪径舆图',
    subtitle: '教学小图 · 搜箱锁宝 · 潜行破敌 · 窃码撤离',
    tag: '教学小图 · 3 分钟上手搜打撤',
    unlockHallLv: 0,
    lootMult: 0.85,
    threatLabel: '教学',
    accent: '#68dfbe',
    size: 92,
    half: 40,
    waterY: -0.38,
    durationSec: 600,
    playerSpawn: new THREE.Vector3(0, 0, 31),
    startPoiId: 'southCamp',
    pois: [
      {
        id: 'southCamp',
        name: '南坡篝火营',
        short: '南坡篝火',
        desc: '起步烤火处 · 搜刮木箱并将奇珍锁入安全暗袋开启前栅',
        tier: '一 · 搜箱锁宝',
        color: '#88f0cc',
        x: 0,
        z: 29,
        radius: 10,
        discoveredByDefault: true,
      },
      {
        id: 'sparringGlade',
        name: '松林演武坪',
        short: '松林演武',
        desc: '翻滚越障入坪 · 练习潜行背刺、格挡弹反、挥斩与绝学',
        tier: '二 · 试剑破敌',
        color: '#f2c872',
        x: 0,
        z: 2,
        radius: 12,
      },
      {
        id: 'watchPavilion',
        name: '废驿官亭小库',
        short: '废驿官亭',
        desc: '绕西侧青蓝后径取【密押账册】无声开库，或投【轰天雷】爆破！',
        tier: '三 · 窃码盗库',
        color: '#82c8f4',
        x: 0,
        z: -12.5,
        radius: 11,
        isHeist: true,
      },
    ],
    extractions: [
      {
        id: 'northFerry',
        name: '山寨北渡',
        short: '山寨北渡',
        desc: '寒潭北渡撤离点（坚守 6 秒，持穿云响箭 3 秒！）',
        x: 0,
        z: -29.5,
        radius: 5.0,
        duration: 6.0,
      },
    ],
    moods: [TUTORIAL_MOOD, TUTORIAL_MOOD, TUTORIAL_MOOD],
    roadPolylines: TUTORIAL_ROADS,
    lakes: [{ x: -15, z: -28, r: 9.2, islandR: 0 }],
    isUrban: false,
    getTerrainHeight: getTutorialTerrainHeight,
    getRoadDistance: getTutorialRoadDist,
    vaultOrder: ['drillVault'],
    vaultShortNames: { drillVault: '官亭小库' },
    lockoutLabel: '演武收兵',
    freezeLabel: '渡口收锚',
    freezeExtractId: null,
    dangerAlerts: [],
    devTeleports: {
      tpSilk: [0, -7.2, '废驿官亭前堂'],
      tpTax: [0, 5.5, '松林演武坪'],
      tpShrine: [0, -25.5, '山寨北渡撤离点'],
      tpTavern: [0, 27.0, '南坡篝火营'],
    },
  },

  cangzhou: {
    id: 'cangzhou',
    order: 1,
    numeral: '壹',
    name: '沧州雪原草料场',
    shortName: '沧州雪原',
    mapTitle: '沧州荒野舆图',
    subtitle: '雪原荒村 · 梁府当铺 · 风雪山神庙',
    tag: '起步荒野 · 搜建材与首桶官银',
    unlockHallLv: 0,
    lootMult: 1.0,
    threatLabel: '中危',
    accent: '#8cb4cc',
    size: WORLD.size,
    half: WORLD.half,
    waterY: WORLD.waterY,
    playerSpawn: WORLD.playerSpawn.clone(),
    startPoiId: 'outskirts',
    pois: WORLD.pois,
    extractions: WORLD.extractions,
    moods: [WINTER_MOODS.autumnDusk, WINTER_MOODS.snowTwilight, WINTER_MOODS.blizzardNight],
    roadPolylines: ROAD_POLYLINES,
    lakes: [
      { x: WORLD.pondCenter.x, z: WORLD.pondCenter.z, r: 10.8, islandR: 4.1 },
      { x: WORLD.ferryCenter.x - 5.5, z: WORLD.ferryCenter.z - 5.5, r: 13.5, islandR: 0 },
    ],
    isUrban: false,
    getTerrainHeight: getCangzhouHeight,
    getRoadDistance: getCangzhouRoadDist,
    vaultOrder: ['silk', 'tax', 'shrine'],
    vaultShortNames: { silk: '当铺', tax: '官银库', shrine: '山神庙' },
    lockoutLabel: '暴雪封山',
    freezeLabel: '冰渡已封 · 封山',
    freezeExtractId: 'ferry',
    dangerAlerts: [
      { key: 'shrine', x: WORLD.shrineCenter.x, z: WORLD.shrineCenter.z, radius: 28, msg: '已入山神庙禁区' },
      { key: 'tax', x: WORLD.taxVaultCenter.x, z: WORLD.taxVaultCenter.z, radius: 26, msg: '官银税库重地 · 可绕后门盗码' },
    ],
    devTeleports: {
      tpSilk: [WORLD.silkHouseCenter.x, WORLD.silkHouseCenter.z + 4.8, '梁府绸缎当铺前堂'],
      tpTax: [WORLD.taxVaultCenter.x, WORLD.taxVaultCenter.z + 5.0, '大名府官银税库前堂'],
      tpShrine: [WORLD.shrineCenter.x - 8.0, WORLD.shrineCenter.z - 1.0, '山神庙西暗门'],
      tpTavern: [WORLD.tavernCenter.x, WORLD.tavernCenter.z + 3.2, '官道野酒肆'],
    },
  },

  daming: {
    id: 'daming',
    order: 2,
    numeral: '贰',
    name: '大名府夜市商街',
    shortName: '大名府夜市',
    mapTitle: '大名府夜市舆图',
    subtitle: '红灯青石坊 · 三座商铺金库 · 巡夜戒严',
    tag: '高密商街 · 前门强抢 / 后巷盗码',
    unlockHallLv: 1,
    lootMult: 1.35,
    threatLabel: '高危',
    accent: '#e87846',
    size: 176,
    half: 82,
    waterY: -0.35,
    playerSpawn: new THREE.Vector3(0, 0, 68),
    startPoiId: 'southGate',
    pois: [
      {
        id: 'southGate',
        name: '南市青石坊门',
        short: '南市坊门',
        desc: '夜市南入口 · 暂避巡捕视线，整理腰带与补给',
        tier: '起步 · 坊门',
        color: '#d4c8a6',
        x: 0,
        z: 68,
        radius: 13,
        discoveredByDefault: true,
      },
      {
        id: 'drumPlaza',
        name: '鼓楼十字夜市',
        short: '鼓楼夜市',
        desc: '红灯牌坊与货摊要冲 · 火油坛密布，巡夜都头往来穿梭',
        tier: '中危 · 闹市',
        color: '#e89048',
        x: 0,
        z: 10,
        radius: 16,
      },
      {
        id: 'redTavern',
        name: '状元红大酒楼',
        short: '状元红酒楼',
        desc: '暖炉大酒楼 · 可和平销赃买药酒，或拔刀砸柜强抢！',
        tier: '商栈 · 酒楼',
        color: '#e6b868',
        x: -46,
        z: 36,
        radius: 15,
      },
      {
        id: 'curioHall',
        name: '聚宝古玩珍玩阁',
        short: '聚宝古玩阁',
        desc: '【劫案据点】满厅青瓷玉器展柜 · 绕东巷偷密押可无声开内库！',
        tier: '劫案 · 珍玩',
        color: '#e8b648',
        x: 46,
        z: 36,
        radius: 16,
        isHeist: true,
      },
      {
        id: 'silkEmporium',
        name: '梁府绸缎金行',
        short: '绸缎金行',
        desc: '【高危劫案】金行重兵把守 · 后院暗门直通翡翠金银秘库',
        tier: '高危 · 金行',
        color: '#d97838',
        x: -44,
        z: -14,
        radius: 17,
        isHeist: true,
      },
      {
        id: 'prefectVault',
        name: '大名府都税银库',
        short: '都税银库',
        desc: '【终极官库】梁中书府库重地 · 提辖都头镇守，藏玉印与官银！',
        tier: '极危 · 府库',
        color: '#d9483b',
        x: 44,
        z: -16,
        radius: 17,
        isHeist: true,
      },
    ],
    extractions: [
      {
        id: 'westGate',
        name: '西城角门',
        short: '西城角门',
        desc: '西墙暗门撤离（宵禁前开放！清净 10 秒 / 追兵按通缉度来袭）',
        x: -72,
        z: -48,
        radius: 5.5,
        duration: 10.0,
        freezeAtSec: 300,
      },
      {
        id: 'northCanal',
        name: '北水门暗船',
        short: '北水门暗船',
        desc: '护城暗渠乌篷船（永不封锁！清净 10 秒，响箭减半）',
        x: 6,
        z: -70,
        radius: 5.5,
        duration: 10.0,
      },
      {
        id: 'secretTunnel',
        name: '下水道暗渠',
        short: '下水道密道',
        desc: '城中暗渠捷径（需哨塔 Lv.2 或【暗道铁钥】，8 秒无声撤离不刷追兵）',
        x: 0,
        z: -26,
        radius: 5.0,
        duration: 8.0,
        requireTunnelOrKey: true,
      },
    ],
    moods: [DAMING_MOODS.lanternNight, DAMING_MOODS.curfewMidnight, DAMING_MOODS.martialLockdown],
    roadPolylines: DAMING_ROADS,
    lakes: [],
    canalRect: { minX: -88, maxX: 88, minZ: -88, maxZ: -67 },
    isUrban: true,
    getTerrainHeight: getDamingTerrainHeight,
    getRoadDistance: getDamingRoadDist,
    vaultOrder: ['curio', 'silk', 'tax'],
    vaultShortNames: { curio: '古玩阁', silk: '金行', tax: '都税库' },
    lockoutLabel: '宵禁闭城',
    freezeLabel: '角门已锁 · 宵禁',
    freezeExtractId: 'westGate',
    dangerAlerts: [
      { key: 'prefectVault', x: 44, z: -16, radius: 24, msg: '已近都税银库 · 梁中书提辖巡守' },
      { key: 'silkEmporium', x: -44, z: -14, radius: 22, msg: '梁府金行重地 · 可绕后门盗码' },
    ],
    devTeleports: {
      tpSilk: [-44, -9.2, '梁府绸缎金行前堂'],
      tpTax: [44, -11.0, '大名府都税银库前堂'],
      tpShrine: [46, 40.8, '聚宝古玩珍玩阁前堂'],
      tpTavern: [-46, 40.0, '状元红大酒楼'],
    },
  },

  huangnigang: {
    id: 'huangnigang',
    order: 3,
    numeral: '叁',
    name: '生辰纲 · 黄泥冈险道',
    shortName: '黄泥冈生辰纲',
    mapTitle: '黄泥冈险道舆图',
    subtitle: '动态押运镖队 · 白胜药酒智取 · 十万贯金匣',
    tag: '终极劫案 · 智取蒙汗药酒或峡谷硬劫',
    unlockHallLv: 2,
    lootMult: 1.75,
    threatLabel: '极危',
    accent: '#e8b648',
    size: 180,
    half: 84,
    waterY: -0.45,
    playerSpawn: new THREE.Vector3(-16, 0, 72),
    startPoiId: 'ambushCamp',
    pois: [
      {
        id: 'ambushCamp',
        name: '南坡伏击哨',
        short: '南坡伏击哨',
        desc: '伏击出发点 · 备有【蒙汗药酒】补给箱与烤火炭盆',
        tier: '起步 · 伏击',
        color: '#d4c8a6',
        x: -16,
        z: 72,
        radius: 13,
        discoveredByDefault: true,
      },
      {
        id: 'westBridge',
        name: '西隘石桥险口',
        short: '西隘石桥',
        desc: '镖队必经咽喉 · 桥头火油坛密布，适合轰雷伏击硬劫！',
        tier: '高危 · 隘口',
        color: '#e08e52',
        x: -52,
        z: 34,
        radius: 14,
      },
      {
        id: 'pinePavilion',
        name: '黄泥冈松林草亭',
        short: '松林草亭',
        desc: '【智取关键点】白胜酒担在此！趁镖队抵达前下【蒙汗药酒】放倒杨志全队！',
        tier: '智取 · 药酒',
        color: '#f0c858',
        x: 4,
        z: -6,
        radius: 15,
        isHeist: true,
      },
      {
        id: 'yangCamp',
        name: '杨志先遣军营',
        short: '先遣军营',
        desc: '【高危劫案】禁军临时营寨 · 藏押运密押与精铁军械金库',
        tier: '高危 · 军营',
        color: '#d97838',
        x: -46,
        z: -34,
        radius: 16,
        isHeist: true,
      },
      {
        id: 'eastOutpost',
        name: '东岭御林哨卡',
        short: '御林哨卡',
        desc: '【极危劫案】御林箭楼哨卡 · 扼守东道，后帐藏重宝金库',
        tier: '极危 · 哨卡',
        color: '#d9483b',
        x: 54,
        z: 20,
        radius: 16,
        isHeist: true,
      },
    ],
    extractions: [
      {
        id: 'westPass',
        name: '西崖栈道',
        short: '西崖栈道',
        desc: '西崖险径撤离（封道前开放！清净 10 秒 / 怀重宝 12 秒）',
        x: -72,
        z: -62,
        radius: 5.5,
        duration: 10.0,
        freezeAtSec: 300,
      },
      {
        id: 'eastBridge',
        name: '东崖索桥',
        short: '东崖索桥',
        desc: '东岭绝壁撤离（永不封闭！清净 10 秒，响箭减半）',
        x: 74,
        z: -62,
        radius: 5.5,
        duration: 10.0,
      },
      {
        id: 'secretTunnel',
        name: '山腹密道',
        short: '山腹密道',
        desc: '松林暗洞捷径（需哨塔 Lv.2 或【暗道铁钥】，8 秒无声撤离不刷追兵）',
        x: 28,
        z: 34,
        radius: 5.0,
        duration: 8.0,
        requireTunnelOrKey: true,
      },
    ],
    moods: [HUANGNIGANG_MOODS.amberRidge, HUANGNIGANG_MOODS.crimsonCanyon, HUANGNIGANG_MOODS.blizzardRidge],
    roadPolylines: HUANGNIGANG_ROADS,
    convoyRoute: HUANGNIGANG_CONVOY_ROUTE,
    lakes: [],
    isUrban: false,
    hasLiveConvoy: true,
    getTerrainHeight: getHuangnigangTerrainHeight,
    getRoadDistance: getHuangnigangRoadDist,
    vaultOrder: ['campVault', 'ridgeVault'],
    vaultShortNames: { campVault: '军营库', ridgeVault: '哨卡库' },
    lockoutLabel: '禁军封冈',
    freezeLabel: '西道已封 · 封冈',
    freezeExtractId: 'westPass',
    dangerAlerts: [
      { key: 'pinePavilion', x: 4, z: -6, radius: 22, msg: '黄泥冈草亭 · 可向白胜酒担下药' },
      { key: 'yangCamp', x: -46, z: -34, radius: 22, msg: '杨志先遣军营 · 禁军重兵把守' },
    ],
    devTeleports: {
      tpSilk: [4, -1.0, '黄泥冈松林草亭（白胜酒担）'],
      tpTax: [-46, -28.0, '杨志先遣军营'],
      tpShrine: [54, 25.0, '东岭御林哨卡'],
      tpTavern: [-52, 38.0, '西隘石桥伏击口'],
    },
  },
}

export const STAGE_MAP_LIST = [
  STAGE_MAPS.tutorial,
  STAGE_MAPS.cangzhou,
  STAGE_MAPS.daming,
  STAGE_MAPS.huangnigang,
]

export const MAIN_STAGE_MAP_LIST = [
  STAGE_MAPS.cangzhou,
  STAGE_MAPS.daming,
  STAGE_MAPS.huangnigang,
]

export function getMapById(id) {
  return STAGE_MAPS[id] || STAGE_MAPS.cangzhou
}

export function isMapUnlocked(mapId, save) {
  const m = getMapById(mapId)
  if (!m || m.unlockHallLv <= 0) return true
  if (save?.devUnlockAllMaps) return true
  return (save?.camp?.hall || 0) >= m.unlockHallLv
}

export function getMapUnlockHint(mapDef) {
  if (!mapDef || mapDef.unlockHallLv <= 0) return '已开放'
  return `需聚义忠义堂 Lv.${mapDef.unlockHallLv}`
}
