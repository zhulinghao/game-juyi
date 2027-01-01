import * as THREE from 'three'

/**
 * 《风雪山神庙 · 240×240 沧州雪野双轨劫案大地图》核心世界配置
 * 8 大差异化区域 + 3 处精妙【前门强抢 vs 后门密码潜入】劫案据点 + 3 处撤离路线
 */
export const WORLD = {
  size: 240,
  half: 114,
  waterY: -0.32,

  pois: [
    {
      id: 'outskirts',
      name: '南郊寒林村落',
      short: '寒林村落',
      desc: '安全起步荒村 · 搜集杉木料、干粮与冬衣，熟悉潜行与烤火',
      tier: '低危 · 荒村',
      color: '#d4c8a6',
      x: -24,
      z: 82,
      radius: 15,
      discoveredByDefault: true,
    },
    {
      id: 'granary',
      name: '沧州大军草料场',
      short: '大军草料场',
      desc: '覆雪草垛与军需棚 · 盛产杉木、精铁与行囊，流寇常出没',
      tier: '低危 · 建材',
      color: '#c9b57e',
      x: 48,
      z: 74,
      radius: 17,
    },
    {
      id: 'tavern',
      name: '官道野酒肆',
      short: '官道野店',
      desc: '暖炉客栈 · 可和平向掌柜销赃变现、买补给或打探官库暗码',
      tier: '安全 · 商栈',
      color: '#e6b868',
      x: -66,
      z: 36,
      radius: 15,
    },
    {
      id: 'convoy',
      name: '黄泥冈覆车官道',
      short: '覆车官道',
      desc: '中央交火要冲 · 绿林流寇与官军巡逻队常在此火并',
      tier: '中危 · 交火',
      color: '#e08e52',
      x: 2,
      z: 14,
      radius: 16,
    },
    {
      id: 'silkHouse',
      name: '梁府绸缎当铺',
      short: '梁府当铺',
      desc: '【劫案据点】前门可交易或拔刀强抢钱柜；绕后门寻密押无声开宝库！',
      tier: '劫案 · 商行',
      color: '#e8b648',
      x: 62,
      z: 20,
      radius: 17,
      isHeist: true,
    },
    {
      id: 'taxVault',
      name: '大名府官银税库',
      short: '官银税库',
      desc: '【高危劫案】正门重兵守卫；后院潜入偷师爷暗码可无声盗官银！',
      tier: '高危 · 官库',
      color: '#d97838',
      x: -50,
      z: -18,
      radius: 18,
      isHeist: true,
    },
    {
      id: 'pond',
      name: '寒潭断桥古亭',
      short: '寒潭古亭',
      desc: '冰湖孤亭与避雪道人 · 幽寒秘境，藏珍品与密探暗道',
      tier: '高危 · 秘境',
      color: '#88b8cc',
      x: -68,
      z: -62,
      radius: 16,
    },
    {
      id: 'shrine',
      name: '风雪山神庙暗库',
      short: '风雪山神庙',
      desc: '【终极劫案】红墙古殿与破庙孤火 · 陆虞候亲兵盘踞，后殿藏生辰重宝！',
      tier: '极危 · 暗库',
      color: '#d9483b',
      x: 60,
      z: -66,
      radius: 18,
      isHeist: true,
    },
  ],

  raidMaxDuration: 390, // 6:30 high-tension blizzard lockout!

  extractions: [
    {
      id: 'ferry',
      name: '西北·寒江冰渡口',
      short: '寒江冰渡',
      desc: '远端常驻渡口（7:00 冰封关闭！清净撤离 10 秒 / 追兵仅少量循火光赶来）',
      x: -88,
      z: -88,
      radius: 5.5,
      duration: 10.0,
      freezeAtSec: 300,
    },
    {
      id: 'beacon',
      name: '东北·东岭狼烟台',
      short: '东岭狼烟',
      desc: '终局常驻撤离点（永不冰封！清净 10 秒 / 怀宝通缉 12 秒，响箭减半）',
      x: 94,
      z: -20,
      radius: 5.5,
      duration: 10.0,
    },
    {
      id: 'secretTunnel',
      name: '中·时迁暗桩密道',
      short: '时迁密道',
      desc: '无声捷径撤离（需哨塔 Lv.2 或 1 把【暗道铁钥】，仅守 8 秒、不刷拦截追兵）',
      x: -34,
      z: -2,
      radius: 5.0,
      duration: 8.0,
      requireTunnelOrKey: true,
    },
  ],

  outskirtsCenter: new THREE.Vector3(-24, 0, 82),
  granaryCenter: new THREE.Vector3(48, 0, 74),
  tavernCenter: new THREE.Vector3(-66, 0, 36),
  convoyCenter: new THREE.Vector3(2, 0, 14),
  silkHouseCenter: new THREE.Vector3(62, 0, 20),
  taxVaultCenter: new THREE.Vector3(-50, 0, -18),
  pondCenter: new THREE.Vector3(-68, 0, -62),
  shrineCenter: new THREE.Vector3(60, 0, -66),
  secretTunnelCenter: new THREE.Vector3(-34, 0, -2),
  ferryCenter: new THREE.Vector3(-88, 0, -88),
  beaconCenter: new THREE.Vector3(94, 0, -20),
  playerSpawn: new THREE.Vector3(-18, 0, 92),
}

export const WINTER_MOODS = {
  autumnDusk: {
    id: 'autumnDusk',
    label: '残阳 · 枯野',
    chillRate: 0.45,
    snowIntensity: 0.34,
    snowCover: 0.32,
    bg: new THREE.Color('#3b414c'),
    fogColor: new THREE.Color('#5a5f68'),
    fogNear: 40,
    fogFar: 90,
    heightFogColor: new THREE.Color('#787b82'),
    heightFogTop: 2.2,
    heightFogDensity: 0.22,
    sunDir: new THREE.Vector3(0.62, 0.44, 0.38).normalize(),
    sunColor: new THREE.Color('#e8c69a'),
    sunIntensity: 0.88,
    skyAmbient: new THREE.Color('#5b6a7a'),
    groundAmbient: new THREE.Color('#39332b'),
    shadowTint: new THREE.Color('#2d384a'),
    foliageMoodTint: new THREE.Color('#8a724e'),
    outlineTint: new THREE.Color('#141720'),
    depthEdgeStrength: 0.56,
    normalHighlight: 0.26,
    normalCrease: 0.2,
    lightSteps: 5.0,
    fireLightIntensity: 2.8,
    lanternLightIntensity: 1.5,
    shaftStrength: 0.06,
    shaftColor: new THREE.Color('#e6d4b2'),
    bloomStrength: 0.26,
    bloomThreshold: 1.04,
    waterTint: new THREE.Color('#1d2d3b'),
    waterReflect: 0.65,
  },
  snowTwilight: {
    id: 'snowTwilight',
    label: '暮雪 · 起风',
    chillRate: 0.88,
    snowIntensity: 0.68,
    snowCover: 0.56,
    bg: new THREE.Color('#1b2232'),
    fogColor: new THREE.Color('#293246'),
    fogNear: 32,
    fogFar: 74,
    heightFogColor: new THREE.Color('#3c465c'),
    heightFogTop: 2.8,
    heightFogDensity: 0.32,
    sunDir: new THREE.Vector3(-0.58, 0.36, -0.45).normalize(),
    sunColor: new THREE.Color('#9e9ab5'),
    sunIntensity: 0.46,
    skyAmbient: new THREE.Color('#394866'),
    groundAmbient: new THREE.Color('#20222e'),
    shadowTint: new THREE.Color('#1d243b'),
    foliageMoodTint: new THREE.Color('#777066'),
    outlineTint: new THREE.Color('#0c101a'),
    depthEdgeStrength: 0.66,
    normalHighlight: 0.3,
    normalCrease: 0.22,
    lightSteps: 5.0,
    fireLightIntensity: 4.1,
    lanternLightIntensity: 2.3,
    shaftStrength: 0.0,
    shaftColor: new THREE.Color('#d8b282'),
    bloomStrength: 0.38,
    bloomThreshold: 0.94,
    waterTint: new THREE.Color('#111d2c'),
    waterReflect: 0.78,
  },
  blizzardNight: {
    id: 'blizzardNight',
    label: '寒夜 · 暴雪',
    chillRate: 1.48,
    snowIntensity: 1.0,
    snowCover: 0.82,
    bg: new THREE.Color('#0e1626'),
    fogColor: new THREE.Color('#1a253a'),
    fogNear: 24,
    fogFar: 58,
    heightFogColor: new THREE.Color('#2c3c54'),
    heightFogTop: 3.2,
    heightFogDensity: 0.42,
    sunDir: new THREE.Vector3(-0.46, 0.68, 0.48).normalize(),
    sunColor: new THREE.Color('#7394bf'),
    sunIntensity: 0.44,
    skyAmbient: new THREE.Color('#2a3d5c'),
    groundAmbient: new THREE.Color('#141c2c'),
    shadowTint: new THREE.Color('#131d32'),
    foliageMoodTint: new THREE.Color('#6b7a8c'),
    outlineTint: new THREE.Color('#080c16'),
    depthEdgeStrength: 0.72,
    normalHighlight: 0.34,
    normalCrease: 0.24,
    lightSteps: 5.0,
    fireLightIntensity: 4.9,
    lanternLightIntensity: 2.8,
    shaftStrength: 0.0,
    shaftColor: new THREE.Color('#9cb8d8'),
    bloomStrength: 0.46,
    bloomThreshold: 0.88,
    waterTint: new THREE.Color('#0a1524'),
    waterReflect: 0.85,
  },
}

export function mulberry32(seed) {
  let a = seed >>> 0
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function hash2(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123
  return s - Math.floor(s)
}

export function valueNoise2(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y)
  const fx = x - ix, fy = y - iy
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy)
  const a = hash2(ix, iy), b = hash2(ix + 1, iy), c = hash2(ix, iy + 1), d = hash2(ix + 1, iy + 1)
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy
}

export function fbm2(x, y, octaves = 4) {
  let v = 0, amp = 0.5, freq = 1
  for (let i = 0; i < octaves; i++) {
    v += amp * valueNoise2(x * freq, y * freq)
    freq *= 2.02
    amp *= 0.5
  }
  return v
}
