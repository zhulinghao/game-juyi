import { BALANCE } from './balance.js'

/**
 * 《风雪山神庙》完整物资目录：
 * 包含干粮、饮酒、医药、战术奇物、3种精简家园建材(木/铁/草药)、可锻造兵刃/冬甲/行囊、高价奇珍！
 */
export const RARITY = {
  common: { label: '粗陋', color: '#c4bfb4', border: '#6d675c' },
  uncommon: { label: '精良', color: '#8cc285', border: '#4e7a4a' },
  rare: { label: '上乘', color: '#78b8cf', border: '#43798f' },
  epic: { label: '秘珍', color: '#c490d4', border: '#7b4f8c' },
  legendary: { label: '生辰重宝', color: '#e6be60', border: '#b8892c' },
}

export const ITEMS = {
  // === 酒肉补给 (Water Margin Meat & Wine — 气血 + 暖意 + 豪气 Buff!) ===
  bing: {
    id: 'bing', name: '热炊饼', type: 'food', rarity: 'common', value: 24,
    toolTag: '饱暖干粮', shelfTag: '+26血 +10暖',
    highlights: [{ text: '气血 +26', tone: 'good' }, { text: '暖意 +10', tone: 'gold' }, { text: '叠 ×3', tone: 'num' }],
    hp: 26, warmth: 10, stamina: 25,
    desc: '趁热啃食！立刻回复 +26 气血、+10 暖意与体力（腰带 [1-4] 快捷食用，可叠 ×3）。',
  },
  berry: {
    id: 'berry', name: '冻山楂果', type: 'food', rarity: 'common', value: 18,
    toolTag: '提神野果', shelfTag: '+16血 +体力',
    highlights: [{ text: '气血 +16', tone: 'good' }, { text: '暖意 +12', tone: 'gold' }, { text: '回体力', tone: 'num' }],
    hp: 16, warmth: 12, stamina: 35,
    desc: '酸甜提神野果，回复 +16 气血、+12 暖意与大量体力（可堆叠 ×3）。',
  },
  beef: {
    id: 'beef', name: '切盘熟牛肉', type: 'food', rarity: 'uncommon', value: 85,
    toolTag: '强体硬菜', shelfTag: '+55血 减伤+14%',
    highlights: [{ text: '气血 +55', tone: 'good' }, { text: '减伤 +14% (22秒)', tone: 'tool' }, { text: '暖意 +18', tone: 'gold' }],
    hp: 55, warmth: 18, stamina: 45,
    buff: { id: 'meatGrit', name: '大块吃肉', duration: 22, dmgMult: 1.08, speedMult: 1.04, dmgReduceBonus: 0.14 },
    desc: '梁山硬菜！+55 气血、+18 暖意，22 秒内减伤 +14%、攻击 +8%（可堆叠 ×3）。',
  },
  venison: {
    id: 'venison', name: '炭炙山鹿肉', type: 'food', rarity: 'rare', value: 150,
    toolTag: '极品炙肉', shelfTag: '+78血 减伤+20%',
    highlights: [{ text: '气血 +78', tone: 'good' }, { text: '减伤 +20% (28秒)', tone: 'tool' }, { text: '暖意 +32', tone: 'gold' }],
    hp: 78, warmth: 32, stamina: 65,
    buff: { id: 'venisonGrit', name: '炙肉强体', duration: 28, dmgMult: 1.14, speedMult: 1.06, dmgReduceBonus: 0.2 },
    desc: '炭火烤透的炙肉！+78 气血、+32 暖意，28 秒内减伤 +20%、攻击 +14%（可堆叠 ×3）。',
  },

  // === 饮水与烈酒 (Drink) ===
  water: {
    id: 'water', name: '清泉竹筒', type: 'drink', rarity: 'common', value: 22,
    toolTag: '回气甘泉', shelfTag: '+70体力',
    highlights: [{ text: '体力 +70', tone: 'tool' }, { text: '气血 +20', tone: 'good' }],
    hp: 20, stamina: 70,
    desc: '甘冽山泉，瞬间回复大量体力并回 +20 气血（可堆叠 ×3）。',
  },
  wine: {
    id: 'wine', name: '景阳烈酒', type: 'drink', rarity: 'uncommon', value: 95,
    toolTag: '驱寒猛酒', shelfTag: '+52暖 攻+26%',
    highlights: [{ text: '暖意 +52', tone: 'gold' }, { text: '攻击 +26% (28秒)', tone: 'danger' }, { text: '移速 +8%', tone: 'tool' }],
    warmth: 52, hp: 18, stamina: 35,
    buff: { id: 'drunkFury', name: '烈酒豪气', duration: 28, dmgMult: 1.26, speedMult: 1.08 },
    desc: '大碗喝酒！+52 暖意、+18 气血，28 秒内攻击 +26%、移速 +8%，亦可在野店换取残图（可堆叠 ×3）。',
  },
  nverhong: {
    id: 'nverhong', name: '地窖女儿红', type: 'drink', rarity: 'rare', value: 190,
    toolTag: '陈年极品酒', shelfTag: '+75暖 攻+38%',
    highlights: [{ text: '暖意 +75', tone: 'gold' }, { text: '攻击 +38% (38秒)', tone: 'danger' }, { text: '移速 +12%', tone: 'tool' }],
    warmth: 75, hp: 35, stamina: 55,
    buff: { id: 'heroicSpirit', name: '豪气冲霄', duration: 38, dmgMult: 1.38, speedMult: 1.12 },
    desc: '陈年温酒！+75 暖意、+35 气血，38 秒攻击 +38% 与移速 +12% 暴涨（可堆叠 ×3）。',
  },

  // === 医药 (Medical) ===
  bandage: {
    id: 'bandage', name: '止血麻布', type: 'med', rarity: 'common', value: 40,
    toolTag: '急救止血', shelfTag: '立止流血',
    highlights: [{ text: '立止流血', tone: 'good' }, { text: '气血 +34', tone: 'num' }],
    hp: 34, cureBleed: true,
    desc: '草药浸过的干净麻布，立止流血并回 +34 气血（腰带 [1-4] 快捷包扎，可堆叠 ×3）。',
  },
  salve: {
    id: 'salve', name: '白玉金疮药', type: 'med', rarity: 'uncommon', value: 115,
    toolTag: '强效伤药', shelfTag: '止血+72血',
    highlights: [{ text: '瞬间止血', tone: 'good' }, { text: '气血 +72', tone: 'num' }],
    hp: 72, cureBleed: true,
    desc: '军中金疮良药，瞬间止血并回复 +72 气血（腰带 [1-4] 快捷使用，可堆叠 ×3）。',
  },
  elixir: {
    id: 'elixir', name: '九转还魂丹', type: 'med', rarity: 'epic', value: 340,
    toolTag: '绝命秘药', shelfTag: '满血满暖',
    highlights: [{ text: '回血 +100', tone: 'good' }, { text: '回暖 +55', tone: 'gold' }, { text: '清流血', tone: 'tool' }],
    hp: 100, warmth: 55, stamina: 100, cureBleed: true,
    desc: '安道全秘药，起死回生回复 +100 气血与 +55 暖意，彻底驱散寒潮与流血（可堆叠 ×3）。',
  },

  // === 3 种精简家园建材 (Materials — 自动堆叠 ×5!) ===
  timber: {
    id: 'timber', name: '杉木料', type: 'material', matKey: 'timber', rarity: 'common', value: 70,
    shelfTag: '建寨直入库',
    highlights: [{ text: '带回建寨', tone: 'tool' }, { text: '叠 ×5', tone: 'num' }],
    desc: '上好建寨梁木！单格可叠 ×5，带回 3D 梁山聚义寨兴建升级建筑（亦可卖银）。',
  },
  ironIngot: {
    id: 'ironIngot', name: '百炼精铁', type: 'material', matKey: 'iron', rarity: 'uncommon', value: 110,
    shelfTag: '锻造直入库',
    highlights: [{ text: '铁匠炉锻造', tone: 'tool' }, { text: '叠 ×5', tone: 'num' }],
    desc: '锻兵筑炉必备生铁！单格可叠 ×5，带回山寨修建汤隆铁匠炉与神兵锻造 +1～+3。',
  },
  herbBundle: {
    id: 'herbBundle', name: '雪山草药包', type: 'material', matKey: 'herb', rarity: 'uncommon', value: 90,
    shelfTag: '医馆直入库',
    highlights: [{ text: '医馆升血', tone: 'good' }, { text: '叠 ×5', tone: 'num' }],
    desc: '沧州珍贵药草！单格可叠 ×5，带回兴建安道全医馆提升气血上限。',
  },

  // === 水浒特色战术破局道具 (可放腰带快捷栏 1-4，堆叠 ×3!) ===
  lime: {
    id: 'lime', name: '蒙眼石灰包', type: 'tactical', rarity: 'uncommon', value: 70,
    toolTag: '群盲脱身工具', shelfTag: '群盲3.6秒',
    highlights: [{ text: '致盲硬直 3.6秒', tone: 'tool' }, { text: '范围 6.8米', tone: 'num' }, { text: '腰带 [1-4]', tone: 'gold' }],
    desc: '扬起石灰粉迷眼，令 6.8 米内敌兵与警力致盲硬直 3.6 秒，被合围时绝佳脱身工具（腰带 [1-4] 施放，可叠 ×3）。',
  },
  sleepWine: {
    id: 'sleepWine', name: '蒙汗药酒', type: 'tactical', rarity: 'rare', value: 135,
    toolTag: '智取催眠工具', shelfTag: '0警报迷倒',
    highlights: [{ text: '0 警报迷倒 7秒', tone: 'tool' }, { text: '背刺必秒', tone: 'gold' }, { text: '可下药白胜酒担', tone: 'good' }],
    desc: '【水浒智取奇物】无声迷倒 6 米内未警觉守卫 7 秒（0 警报、背刺必秒），黄泥冈更可在白胜酒担暗下此药放倒生辰纲全队（可叠 ×3）！',
  },
  fireBomb: {
    id: 'fireBomb', name: '轰天雷', type: 'tactical', rarity: 'rare', value: 195,
    toolTag: '破锁爆破工具', shelfTag: '炸开金库',
    highlights: [{ text: '直接炸开金库', tone: 'danger' }, { text: '爆燃重创击飞', tone: 'gold' }, { text: '腰带 [1-4]', tone: 'tool' }],
    desc: '【凌振火器】向前掷出爆燃火雷，重创并击飞范围内敌兵，更能直接炸开上锁金库（无需四位密押，可叠 ×3）！',
  },
  ironKey: {
    id: 'ironKey', name: '暗道铁钥', type: 'tactical', rarity: 'rare', value: 160,
    toolTag: '捷径撤离工具', shelfTag: '开密道捷径',
    highlights: [{ text: '开时迁暗桩密道', tone: 'tool' }, { text: '免去远端血战', tone: 'good' }],
    desc: '携带即可在地图中央开启【时迁暗桩密道】捷径撤离点，怀揣大件重宝时免去远端血战（可叠 ×3）！',
  },
  signalArrow: {
    id: 'signalArrow', name: '穿云响箭', type: 'tactical', rarity: 'rare', value: 180,
    toolTag: '急撤加速工具', shelfTag: '撤离减半',
    highlights: [{ text: '撤离坚守减半', tone: 'tool' }, { text: '15秒 → 7秒', tone: 'gold' }],
    desc: '在任意撤离点点火时自动燃放，立刻将 15 秒撤离坚守倒计时减半，大幅压缩敌兵合围时间（可叠 ×3）！',
  },
  intelMap: {
    id: 'intelMap', name: '沧州官道残图', type: 'tactical', rarity: 'rare', value: 140,
    toolTag: '全图侦察工具', shelfTag: '全图去雾',
    highlights: [{ text: '全图迷雾散尽', tone: 'tool' }, { text: '标出宝库/暗道', tone: 'gold' }],
    desc: '腰带 [1-4] 或行囊右键展开后全图迷雾散尽，显露所有宝库、秘箱、后门与暗道方位（可叠 ×3）！',
  },

  // === 兵刃 (Weapons — 粗陋木棍仅够防身，锻造名兵方能斩将破阵!) ===
  staff: {
    id: 'staff', name: '粗铁哨棒', type: 'weapon', weaponModel: 'staff', rarity: 'common', value: 75,
    dmgMult: 0.68, reachBonus: -0.55,
    desc: '开局防身旧木哨棒，破甲极弱，难敌官军精锐（基础伤害 0.68x）。',
  },
  sabre: {
    id: 'sabre', name: '冷艳雁翎刀', type: 'weapon', weaponModel: 'sabre', rarity: 'uncommon', value: 260,
    dmgMult: 1.12, reachBonus: 0.14,
    desc: '宋军制式精钢雁翎刀，破势快刀（基础伤害 1.12x）。',
  },
  spear: {
    id: 'spear', name: '丈八点钢矛', type: 'weapon', weaponModel: 'spear', rarity: 'rare', value: 580,
    dmgMult: 1.42, reachBonus: 0.48,
    desc: '百炼点钢长枪！枪锋穿甲破敌如风（基础伤害 1.42x）。',
  },
  halberd: {
    id: 'halberd', name: '紫金蟠龙戟', type: 'weapon', weaponModel: 'halberd', rarity: 'legendary', value: 1420,
    dmgMult: 1.82, reachBonus: 0.62,
    desc: '重甲克星！一戟破霸体、横扫千军，唯山神庙首领或大宝库可得（基础伤害 1.82x）。',
  },
  huntingBow: {
    id: 'huntingBow', name: '雕翎猎弓', type: 'weapon', weaponModel: 'bow', ranged: true, rangedMode: 'bow',
    rarity: 'uncommon', value: 290,
    dmgMult: 1.0, baseShotDmg: 29, poiseDmg: 24,
    drawTime: 0.80, recoverTime: 0.24, drawMoveMult: 0.44, staminaCost: 14, range: 17.5, arrowSpeed: 28,
    toolTag: '远程弓箭', shelfTag: '拉弓0.8s 缓行',
    highlights: [{ text: '拉弓 0.8s', tone: 'gold' }, { text: '蓄弦移速 44%', tone: 'danger' }, { text: '射程 17.5m', tone: 'tool' }],
    desc: '硬柘木雕翎猎弓！左键拉满弓弦需 0.8 秒（期间移速骤降至 44%、不可疾跑，翻滚或受击会打断），箭矢疾射伤敌。',
  },
  heavyCrossbow: {
    id: 'heavyCrossbow', name: '宋制神臂弩', type: 'weapon', weaponModel: 'crossbow', ranged: true, rangedMode: 'crossbow',
    rarity: 'rare', value: 620,
    dmgMult: 1.48, baseShotDmg: 36, poiseDmg: 48,
    drawTime: 0.30, reloadTime: 1.55, recoverTime: 0.16, drawMoveMult: 0.42, reloadMoveMult: 0.45, staminaCost: 16, range: 20.5, arrowSpeed: 34,
    toolTag: '重甲破防弩', shelfTag: '上弦1.55s 破甲',
    highlights: [{ text: '上弦 1.55s', tone: 'danger' }, { text: '装填移速 45%', tone: 'danger' }, { text: '破甲 1.48×', tone: 'gold' }],
    desc: '大宋禁军利器神臂强弩！已上弦时抬手即射高破甲重矢，射后需耗时 1.55 秒脚踏上弦（期间移速降至 45%、不可疾跑，翻滚会中断上弦）。',
  },
  ironBow: {
    id: 'ironBow', name: '落日宝雕弓', type: 'weapon', weaponModel: 'bow', ranged: true, rangedMode: 'bow',
    rarity: 'legendary', value: 1380,
    dmgMult: 1.46, baseShotDmg: 35, poiseDmg: 36,
    drawTime: 0.68, recoverTime: 0.22, drawMoveMult: 0.48, staminaCost: 15, range: 21.5, arrowSpeed: 32,
    toolTag: '神射名弓', shelfTag: '拉弓0.68s 穿云',
    highlights: [{ text: '拉弓 0.68s', tone: 'gold' }, { text: '蓄弦移速 48%', tone: 'danger' }, { text: '射程 21.5m', tone: 'tool' }],
    desc: '百石铁胎宝雕名弓！拉弦 0.68 秒疾射穿云重箭，蓄弦期间移速降至 48%，唯大名府重库或山神庙首领可得。',
  },

  // === 冬衣与战甲 (Armor — 单薄囚衣极易流血失温，升级冬甲立竿见影!) ===
  clothArmor: {
    id: 'clothArmor', name: '破旧囚衣衫', type: 'armor', rarity: 'common', value: 45,
    dmgReduce: 0.0, coldResist: 0.0, tunicColor: '#2a2e38',
    desc: '单薄旧行衣，无防无暖，挨刀极易流血（减伤 0%，御寒 0%）。',
  },
  furCoat: {
    id: 'furCoat', name: '羊皮厚冬袄', type: 'armor', rarity: 'uncommon', value: 210,
    dmgReduce: 0.18, coldResist: 0.58, tunicColor: '#46392e',
    desc: '沧州暴雪救命羊皮袄！减伤 18%，大幅抵御寒潮失温（御寒 58%）。',
  },
  leatherArmor: {
    id: 'leatherArmor', name: '绿林犀皮甲', type: 'armor', rarity: 'uncommon', value: 280,
    dmgReduce: 0.28, coldResist: 0.28, tunicColor: '#2d3a2c',
    desc: '牛皮缝制紧身护甲，减伤 28%，御寒 28%。',
  },
  ironArmor: {
    id: 'ironArmor', name: '宋军山文铁甲', type: 'armor', rarity: 'rare', value: 660,
    dmgReduce: 0.42, coldResist: 0.38, tunicColor: '#293242',
    desc: '内衬棉絮的山文锁子铁甲，减伤 42%，御寒 38%，硬撼精锐必备！',
  },
  goldArmor: {
    id: 'goldArmor', name: '鎏金明光战铠', type: 'armor', rarity: 'legendary', value: 1520,
    dmgReduce: 0.56, coldResist: 0.60, tunicColor: '#3e3326',
    desc: '名将锦袍宝铠！减伤 56%，御寒 60%，风雪刀箭难伤。',
  },

  // === 行囊 (Backpacks — 16 格起步，最高扩至 28-32 格，告别开一箱就满!) ===
  sackPack: {
    id: 'sackPack', name: '粗布大包袱', type: 'backpack', rarity: 'common', value: 45,
    slots: 16, packScale: 0.78, packColor: '#75644e',
    desc: '扎实粗布大行囊，基础容纳 16 格物资（同类建材/消耗品自动堆叠）。',
  },
  leatherPack: {
    id: 'leatherPack', name: '行商牛皮行囊', type: 'backpack', rarity: 'uncommon', value: 300,
    slots: 22, packScale: 0.96, packColor: '#6b432a',
    desc: '结实耐磨双袋牛皮行囊，扩充至 22 格满载搜刮！',
  },
  militaryPack: {
    id: 'militaryPack', name: '军用大褡裢', type: 'backpack', rarity: 'epic', value: 780,
    slots: 28, packScale: 1.18, packColor: '#3a4a3a',
    desc: '超大容量行军大背囊，足足 28 格搜空整座当铺！',
  },

  // === 夺宝奇珍 (Extraction Loot — 克制估值曲线，拉长建寨与好汉成长节奏!) ===
  silverBit: {
    id: 'silverBit', name: '散碎纹银', type: 'treasure', rarity: 'common', value: 85,
    desc: '官差与流寇随身碎银（估值 85 银）。',
  },
  ingot: {
    id: 'ingot', name: '五十两官银锭', type: 'treasure', rarity: 'uncommon', value: 220,
    desc: '大名府官印足色银锭（估值 220 银）。',
  },
  jadePendant: {
    id: 'jadePendant', name: '羊脂双鱼玉佩', type: 'treasure', rarity: 'rare', value: 360,
    desc: '达官贴身白玉佩（估值 360 银）。',
  },
  porcelain: {
    id: 'porcelain', name: '官窑青花玉壶春', type: 'treasure', rarity: 'rare', value: 520,
    desc: '御窑稀世青花名瓷（估值 520 银）。',
  },
  secretLetter: {
    id: 'secretLetter', name: '高俅生辰纲密函', type: 'treasure', rarity: 'epic', value: 780,
    desc: '火漆封口的贪腐罪证密信（估值 780 银）。',
  },
  jadeGuanyin: {
    id: 'jadeGuanyin', name: '蔡京寿礼玉观音', type: 'treasure', rarity: 'epic', value: 1050, isHeavy: true,
    desc: '【大件重宝】当铺镇店玉佛！怀揣时移速微降、脚步声加重，带回价值连城（1,050 银）。',
  },
  goldChalice: {
    id: 'goldChalice', name: '赤金蟠龙酒爵', type: 'treasure', rarity: 'epic', value: 1180,
    desc: '生辰纲御赐赤金贡爵（估值 1,180 银）。',
  },
  goldBox: {
    id: 'goldBox', name: '生辰纲十万贯金匣', type: 'treasure', rarity: 'legendary', value: 1850, isHeavy: true,
    desc: '【大件重宝】生辰纲头号金匣！沉重显眼，建议尽快杀向撤离点或锁入暗袋（1,850 银）。',
  },
  heavenSeal: {
    id: 'heavenSeal', name: '镇岳玉印', type: 'treasure', rarity: 'legendary', value: 2400, isHeavy: true,
    desc: '【大件重宝】大名府税库密藏传说玉印，怀揣有负重压迫感，估值 2,400 银！',
  },
}

export const MARKET_STOCK = [
  { id: 'bing', price: 32 },
  { id: 'bandage', price: 48 },
  { id: 'beef', price: 105 },
  { id: 'wine', price: 115 },
  { id: 'salve', price: 140 },
  { id: 'lime', price: 85 },
  { id: 'sleepWine', price: 165 },
  { id: 'fireBomb', price: 225 },
  { id: 'ironKey', price: 195 },
  { id: 'intelMap', price: 165 },
  { id: 'signalArrow', price: 220 },
  { id: 'timber', price: 110 },
  { id: 'ironIngot', price: 160 },
  { id: 'herbBundle', price: 135 },
  { id: 'furCoat', price: 250 },
  { id: 'sabre', price: 320 },
  { id: 'huntingBow', price: 340 },
  { id: 'leatherPack', price: 360 },
  { id: 'heavyCrossbow', price: 680 },
  { id: 'spear', price: 700 },
]

export function getItemMaxStack(itemOrId) {
  const def = typeof itemOrId === 'string' ? ITEMS[itemOrId] : ITEMS[itemOrId?.id]
  if (!def) return 1
  if (def.type === 'material') return 5
  if (def.type === 'food' || def.type === 'drink' || def.type === 'med' || def.type === 'tactical') return 3
  return 1
}

export function isBeltEligible(itemOrId) {
  const def = typeof itemOrId === 'string' ? ITEMS[itemOrId] : ITEMS[itemOrId?.id]
  if (!def) return false
  return def.type === 'food' || def.type === 'drink' || def.type === 'med' || def.type === 'tactical'
}

export function canStackWith(a, b) {
  if (!a || !b) return false
  if (a.id !== b.id) return false
  if ((a.forgeLevel || 0) !== (b.forgeLevel || 0)) return false
  if (Boolean(a.damaged) || Boolean(b.damaged)) return false
  return getItemMaxStack(a) > 1
}

let uidCounter = 1
export function createItemInstance(itemId, forgeLevel = 0, qty = 1) {
  const def = ITEMS[itemId]
  if (!def) return null
  return {
    uid: `it_${uidCounter++}_${Math.floor(Math.random() * 9999)}`,
    id: itemId,
    forgeLevel,
    qty: Math.max(1, Math.min(getItemMaxStack(itemId), qty)),
    damaged: false,
  }
}

/**
 * Returns effective item descriptor with Blacksmith Forge Level (+1..+3) baked in!
 */
export function getItemDef(instOrId) {
  if (!instOrId) return null
  if (typeof instOrId === 'string') return ITEMS[instOrId]
  const base = ITEMS[instOrId.id]
  if (!base) return null
  const lv = instOrId.forgeLevel || 0
  const dmgPrefix = instOrId.damaged ? '[破损] ' : ''
  if (lv <= 0 && !instOrId.damaged) return base
  const out = { ...base, name: `${dmgPrefix}${base.name}${lv > 0 ? ` +${lv}` : ''}`, forgeLevel: lv, damaged: Boolean(instOrId.damaged) }
  if (base.type === 'weapon') {
    out.dmgMult = Number((base.dmgMult * (1 + lv * 0.12)).toFixed(2))
    if (base.ranged) {
      const speedFactor = Math.max(0.78, 1 - lv * 0.04)
      if (base.drawTime) out.drawTime = Number((base.drawTime * speedFactor).toFixed(2))
      if (base.reloadTime) out.reloadTime = Number((base.reloadTime * speedFactor).toFixed(2))
    }
    out.value = Math.round(base.value * (1 + lv * 0.30))
  } else if (base.type === 'armor') {
    out.dmgReduce = Math.min(0.74, Number((base.dmgReduce + lv * 0.045).toFixed(2)))
    out.coldResist = Math.min(0.88, Number(((base.coldResist || 0) + lv * 0.06).toFixed(2)))
    out.value = Math.round(base.value * (1 + lv * 0.30))
  } else if (base.type === 'backpack') {
    out.slots = Math.min(36, base.slots + lv * 2)
    out.value = Math.round(base.value * (1 + lv * 0.30))
  }
  return out
}

export const LOOT_TABLE_NAMES = {
  villageHouse: '南郊民宅',
  granary: '大军草料场',
  tavern: '官道野酒肆',
  convoy: '覆车官道',
  silkVault: '梁府当铺金库',
  taxVault: '大名府官银库',
  shrineVault: '山神庙秘藏库',
  pond: '寒潭古亭',
  shopCounter: '强抢商铺钱柜',
  banditBody: '流寇包袱',
  soldierBody: '官军 / 警力包袱',
}

export const LOOT_TABLES = {
  villageHouse: [
    ['bing', 18], ['timber', 24], ['herbBundle', 14], ['bandage', 16], ['wine', 12],
    ['furCoat', 8], ['huntingBow', 6], ['silverBit', 11], ['leatherPack', 6], ['lime', 8], ['ironKey', 5],
  ],
  granary: [
    ['timber', 24], ['ironIngot', 20], ['herbBundle', 12], ['bing', 12], ['beef', 16],
    ['bandage', 14], ['fireBomb', 12], ['furCoat', 10], ['leatherPack', 10], ['silverBit', 12], ['sabre', 6], ['huntingBow', 6],
  ],
  tavern: [
    ['beef', 20], ['wine', 22], ['sleepWine', 18], ['nverhong', 10], ['herbBundle', 12], ['salve', 12],
    ['intelMap', 12], ['silverBit', 14], ['ingot', 9], ['lime', 8],
  ],
  convoy: [
    ['ironIngot', 18], ['silverBit', 16], ['ingot', 20], ['jadePendant', 14], ['porcelain', 10],
    ['salve', 14], ['fireBomb', 12], ['ironKey', 10], ['sabre', 12], ['heavyCrossbow', 9], ['ironArmor', 8], ['signalArrow', 9], ['secretLetter', 7],
  ],
  pond: [
    ['jadePendant', 18], ['porcelain', 16], ['herbBundle', 16], ['nverhong', 14], ['elixir', 8],
    ['sleepWine', 12], ['ironKey', 14], ['spear', 10], ['ironBow', 7], ['signalArrow', 12], ['secretLetter', 12], ['goldChalice', 8], ['militaryPack', 7],
  ],
  shopCounter: [
    ['ingot', 30], ['silverBit', 22], ['jadePendant', 20], ['porcelain', 16], ['jadeGuanyin', 14], ['goldChalice', 10], ['intelMap', 10],
  ],
  silkVault: [
    ['jadePendant', 20], ['porcelain', 20], ['jadeGuanyin', 22], ['ingot', 18], ['goldChalice', 16], ['goldBox', 10],
    ['ironIngot', 14], ['militaryPack', 10], ['nverhong', 12], ['furCoat', 10],
  ],
  taxVault: [
    ['ingot', 22], ['secretLetter', 20], ['jadeGuanyin', 14], ['goldChalice', 18], ['goldBox', 18], ['heavenSeal', 12],
    ['ironIngot', 16], ['ironArmor', 12], ['spear', 10], ['heavyCrossbow', 10], ['ironBow', 6], ['elixir', 10],
  ],
  shrineVault: [
    ['goldBox', 22], ['heavenSeal', 16], ['jadeGuanyin', 14], ['goldChalice', 18], ['secretLetter', 16],
    ['halberd', 10], ['ironBow', 10], ['goldArmor', 10], ['militaryPack', 10], ['elixir', 12], ['ironIngot', 12],
  ],
  banditBody: [
    ['bing', 16], ['silverBit', 24], ['timber', 14], ['bandage', 16], ['wine', 14], ['lime', 12], ['sleepWine', 8], ['huntingBow', 6],
  ],
  soldierBody: [
    ['ingot', 18], ['ironIngot', 18], ['salve', 16], ['beef', 14], ['fireBomb', 10], ['ironKey', 8], ['sabre', 10], ['heavyCrossbow', 8], ['ironArmor', 7], ['signalArrow', 9],
  ],
}

function getEffectiveWeight(id, rawW) {
  const def = ITEMS[id]
  if (!def) return rawW
  let w = rawW
  if (def.type === 'material') w *= BALANCE.loot.materialWeightMult
  if (def.type === 'treasure') w *= BALANCE.loot.treasureWeightMult
  if (def.type === 'food' || def.type === 'drink' || def.type === 'med') w *= BALANCE.loot.foodMedWeightMult
  if (def.rarity === 'rare' || def.rarity === 'epic' || def.rarity === 'legendary') w *= BALANCE.loot.rareWeightMult
  return Math.max(0.1, w)
}

/**
 * Computes exact live drop probabilities (%) for the F9 Dev Balance Inspector!
 */
export function getTableDropProbabilities(tableName) {
  const table = LOOT_TABLES[tableName] || LOOT_TABLES.villageHouse
  const weighted = table.map(([id, rawW]) => ({ id, def: ITEMS[id], weight: getEffectiveWeight(id, rawW) }))
  const totalW = weighted.reduce((s, x) => s + x.weight, 0)
  return weighted
    .map((x) => ({ ...x, pct: (x.weight / Math.max(0.001, totalW)) * 100 }))
    .sort((a, b) => b.pct - a.pct)
}

export function rollLoot(tableName, countMin = 2, countMax = 3, rng = Math.random) {
  const table = LOOT_TABLES[tableName] || LOOT_TABLES.villageHouse
  const weighted = table.map(([id, rawW]) => [id, getEffectiveWeight(id, rawW)])
  const totalW = weighted.reduce((s, [, w]) => s + w, 0)
  const rawCount = countMin + Math.floor(rng() * (countMax - countMin + 1))
  const count = Math.max(1, Math.min(6, Math.round(rawCount * BALANCE.loot.globalCountMult)))
  const out = []
  for (let i = 0; i < count; i++) {
    let pick = rng() * totalW
    let chosen = weighted[0][0]
    for (const [id, w] of weighted) {
      pick -= w
      if (pick <= 0) { chosen = id; break }
    }
    out.push(createItemInstance(chosen))
  }
  return out
}
