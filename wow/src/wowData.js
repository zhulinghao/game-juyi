/**
 * 《聚义：山河纪》魔兽世界质感 3D 动作 RPG 核心数据定义
 * - 四大无缝互联北宋冬域（水泊梁山主城、东岭二龙山营地、沧州草料场、黄泥冈峡谷）
 * - 9 招暴雪风技能（含公共冷却 GCD、罡气攒消、读条施法、位移冲锋、召唤照夜玉狮子战马）
 * - 经典魔兽五阶品质装备（白/绿/蓝/紫/橙）+ 随任务推图渐进解锁势力招揽（草莽→二龙山→卢俊义→公孙胜）
 */

export const WOW_RARITY = {
  common:    { id: 'common',    label: '普通', color: '#e8e4dc', border: '#8a857c', glow: null },
  uncommon:  { id: 'uncommon',  label: '优秀', color: '#2dff4e', border: '#26b83e', glow: '#2dff4e' },
  rare:      { id: 'rare',      label: '精良', color: '#3ea6ff', border: '#2274cc', glow: '#40a8ff' },
  epic:      { id: 'epic',      label: '史诗', color: '#c86cff', border: '#963be0', glow: '#b854ff' },
  legendary: { id: 'legendary', label: '传说', color: '#ff9624', border: '#e07210', glow: '#ffa230' },
}

export const WOW_ZONES = [
  {
    id: 'liangshan',
    name: '水泊梁山 · 聚义大寨',
    sub: '安全主城 · 梁山义军领地',
    status: 'sanctuary',
    color: '#62e89c',
    cx: 0, cz: 0, radius: 52,
    skyTop: '#162844', skyMid: '#2a4a72', skyHorizon: '#d6a46c',
    fogColor: '#364d68', fogNear: 68, fogFar: 215,
    sunColor: '#ffe0b2', sunInt: 1.55, ambInt: 0.72,
  },
  {
    id: 'erlong_ridge',
    name: '东岭雪松道 · 二龙山哨营',
    sub: '争夺中区域 · 推荐等级 12–14',
    status: 'contested',
    color: '#f5cc66',
    cx: 76, cz: -18, radius: 58,
    skyTop: '#14243e', skyMid: '#264468', skyHorizon: '#b6c8dc',
    fogColor: '#2e435c', fogNear: 56, fogFar: 195,
    sunColor: '#e8eef8', sunInt: 1.38, ambInt: 0.68,
  },
  {
    id: 'cangzhou_depot',
    name: '沧州草料场 · 山神古庙',
    sub: '官军重地 · 推荐等级 14–16',
    status: 'hostile',
    color: '#ff7060',
    cx: -20, cz: -84, radius: 64,
    skyTop: '#101d38', skyMid: '#1f365c', skyHorizon: '#8caac8',
    fogColor: '#243852', fogNear: 50, fogFar: 185,
    sunColor: '#d0e2f8', sunInt: 1.32, ambInt: 0.64,
  },
  {
    id: 'huangnigang_pass',
    name: '黄泥冈峡谷 · 生辰纲险道',
    sub: '极危首领战区 · 推荐等级 16–18',
    status: 'hostile',
    color: '#ff8a48',
    cx: 24, cz: 84, radius: 64,
    skyTop: '#221b2c', skyMid: '#4c3234', skyHorizon: '#e8964e',
    fogColor: '#48342c', fogNear: 52, fogFar: 190,
    sunColor: '#ffbf7a', sunInt: 1.48, ambInt: 0.66,
  },
]

export const WOW_SKILLS = [
  {
    id: 'slash',
    key: '1',
    name: '破雪连斩',
    iconKey: 'slash',
    cd: 0,
    gcd: 1.05,
    castTime: 0,
    qiCost: 0,
    qiGain: 18,
    range: 4.8,
    dmgMult: 1.05,
    kind: 'melee',
    vfxColor: '#ffe8a8',
    desc: '瞬发重斩目标造成 105% 武器伤害，并凝聚 18 点罡气；暴击时令【寒锋突刺】立刻就绪。',
  },
  {
    id: 'frost_charge',
    key: '2',
    name: '寒锋突刺',
    iconKey: 'frost_charge',
    cd: 6.0,
    gcd: 1.05,
    castTime: 0,
    qiCost: 15,
    qiGain: 0,
    range: 15.0,
    dmgMult: 1.65,
    kind: 'charge',
    vfxColor: '#88e0ff',
    desc: '化作霜影疾冲至目标身前贯刺，造成 165% 寒霜伤害并令其迟缓 4 秒。',
  },
  {
    id: 'whirlwind',
    key: '3',
    name: '旋风排头砍',
    iconKey: 'whirlwind',
    cd: 9.0,
    gcd: 1.05,
    castTime: 0,
    qiCost: 25,
    qiGain: 0,
    range: 6.6,
    aoeRadius: 6.6,
    dmgMult: 1.95,
    kind: 'aoe_self',
    vfxColor: '#ff6e36',
    desc: '瞬发烈焰双旋斩，对周身 6.6 米内所有敌军造成 195% 范围伤害并附灼烧。',
  },
  {
    id: 'tiger_palm',
    key: '4',
    name: '醉步伏虎杀',
    iconKey: 'tiger_palm',
    cd: 13.0,
    gcd: 1.05,
    castTime: 0.45,
    qiCost: 28,
    qiGain: 0,
    range: 6.2,
    dmgMult: 2.85,
    healPct: 0.14,
    kind: 'heavy_strike',
    vfxColor: '#ffae38',
    desc: '0.45 秒聚劲打出伏虎重掌，造成 285% 破甲伤害、击退并回复 14% 气血。',
  },
  {
    id: 'star_volley',
    key: '5',
    name: '穿杨七星箭',
    iconKey: 'star_volley',
    cd: 15.0,
    gcd: 1.05,
    castTime: 0.70,
    qiCost: 24,
    qiGain: 0,
    range: 22.0,
    aoeRadius: 6.0,
    dmgMult: 2.25,
    kind: 'ranged_aoe',
    vfxColor: '#88d0ff',
    desc: '0.7 秒引弓唤星雨，向 22 米内目标区域倾泻七星光矢造成 225% 范围伤害。',
  },
  {
    id: 'five_thunder',
    key: '6',
    name: '五雷天心诀',
    iconKey: 'five_thunder',
    cd: 20.0,
    gcd: 1.05,
    castTime: 1.05,
    qiCost: 34,
    qiGain: 0,
    range: 20.0,
    aoeRadius: 7.2,
    dmgMult: 3.25,
    stunSec: 2.4,
    kind: 'thunder_aoe',
    vfxColor: '#76e8ff',
    desc: '1.05 秒踏罡吟诀，召五道青金天雷轰击目标周身 7.2 米敌阵，造成 325% 伤害并眩晕 2.4 秒。',
  },
  {
    id: 'iron_guard',
    key: '7',
    name: '铁壁架格',
    iconKey: 'iron_guard',
    cd: 18.0,
    gcd: 0.5,
    castTime: 0,
    qiCost: 0,
    qiGain: 15,
    range: 0,
    buffSec: 6.0,
    kind: 'buff_shield',
    vfxColor: '#f6d268',
    desc: '瞬发催动金钟护体，6 秒内承受伤害降低 60% 并回复 15 点罡气。',
  },
  {
    id: 'heal_gourd',
    key: '8',
    name: '侠义药酒',
    iconKey: 'heal_gourd',
    cd: 18.0,
    gcd: 1.05,
    castTime: 0.90,
    qiCost: 0,
    qiGain: 10,
    range: 0,
    healPct: 0.48,
    kind: 'heal',
    vfxColor: '#56f296',
    desc: '0.9 秒痛饮梁山药酒，立即回复 48% 最大气血并驱散迟缓。',
  },
  {
    id: 'mount_horse',
    key: 'Z',
    name: '照夜玉狮子',
    iconKey: 'mount_horse',
    cd: 2.0,
    gcd: 0,
    castTime: 1.10,
    qiCost: 0,
    qiGain: 0,
    range: 0,
    kind: 'mount',
    vfxColor: '#fff0ba',
    desc: '1.1 秒唤出北宋披甲战马【照夜玉狮子】，驰骋山河移速提升 75%（施放战技自动下马）。',
  },
]

export const WOW_ITEMS = {
  // Starter & Lootable Weapons
  iron_sabre: {
    id: 'iron_sabre', name: '精钢雁翎刀', slot: 'weapon', weaponType: 'sabre', rarity: 'common',
    atk: 26, crit: 4, hp: 0, armor: 0, value: 35, enchant: null,
    desc: '梁山义军制式钢刀，锋刃稳重。',
  },
  frost_spear: {
    id: 'frost_spear', name: '寒铁亮银枪', slot: 'weapon', weaponType: 'spear', rarity: 'uncommon',
    atk: 38, crit: 8, hp: 35, armor: 0, value: 95, enchant: '#78d8ff',
    desc: '沧州官仓缴获的寒铁名枪，枪尖凝霜。',
  },
  tiger_blades: {
    id: 'tiger_blades', name: '雪饮双戒刀', slot: 'weapon', weaponType: 'sabre', rarity: 'rare',
    atk: 52, crit: 14, hp: 60, armor: 6, value: 185, enchant: '#ff8a40',
    desc: '二龙山名匠淬火所铸，劈斩间烈焰流光。',
  },
  qilin_lance: {
    id: 'qilin_lance', name: '麒麟碎岳龙枪', slot: 'weapon', weaponType: 'spear', rarity: 'epic',
    atk: 72, crit: 18, hp: 110, armor: 10, value: 360, enchant: '#58f2b8',
    desc: '河北玉麒麟秘传神兵，枪身翠金龙气缭绕！',
  },
  thunder_blade: {
    id: 'thunder_blade', name: '天罡五雷斩邪剑', slot: 'weapon', weaponType: 'sabre', rarity: 'legendary',
    atk: 94, crit: 24, hp: 160, armor: 14, value: 620, enchant: '#ffaa30',
    desc: '梁山传世金装神兵，挥动间紫金雷光如瀑！',
  },

  // Armor / Shoulders
  hemp_cloak: {
    id: 'hemp_cloak', name: '梁山游侠披风铠', slot: 'armor', rarity: 'common',
    atk: 0, crit: 0, hp: 40, armor: 12, value: 30, pauldronColor: '#a67b42', cloakColor: '#9e2e24',
    desc: '北宋江湖游侠青铜镶边护肩配朱红御风披风。',
  },
  wolf_pauldrons: {
    id: 'wolf_pauldrons', name: '雪狼锻铁重肩甲', slot: 'armor', rarity: 'uncommon',
    atk: 6, crit: 3, hp: 120, armor: 24, value: 110, pauldronColor: '#4e6884', cloakColor: '#2a4668',
    desc: '厚重寒铁肩甲镶雪狼毛边，威风凛凛。',
  },
  song_mingguang: {
    id: 'song_mingguang', name: '北宋明光玄铁铠', slot: 'armor', rarity: 'rare',
    atk: 12, crit: 6, hp: 220, armor: 38, value: 240, pauldronColor: '#a6382c', cloakColor: '#8c1d18',
    desc: '禁军校尉级明光重铠，朱红披风猎猎生风。',
  },
  liangshan_gilded: {
    id: 'liangshan_gilded', name: '替天行道金麟甲', slot: 'armor', rarity: 'epic',
    atk: 20, crit: 10, hp: 340, armor: 54, value: 460, pauldronColor: '#d6a43c', cloakColor: '#9e221a',
    desc: '鎏金重肩甲配暗金大氅，梁山头领荣耀战袍！',
  },

  // Trinkets / Relics
  bronze_tally: {
    id: 'bronze_tally', name: '二龙山青铜兵符', slot: 'trinket', rarity: 'rare',
    atk: 14, crit: 8, hp: 85, armor: 8, value: 170,
    desc: '宝珠寺结盟信物，佩戴后暴击与气血大增。',
  },
  birthday_seal: {
    id: 'birthday_seal', name: '生辰纲十万贯玉印', slot: 'trinket', rarity: 'epic',
    atk: 26, crit: 12, hp: 180, armor: 16, value: 420,
    desc: '蔡京生辰纲头号重宝，威震山河的聚义凭证。',
  },

  // Consumables / Quest Spoils
  silver_pouch: {
    id: 'silver_pouch', name: '官银袋', slot: 'junk', rarity: 'common',
    silverReward: 48, value: 48, desc: '拾取自动折算为梁山纹银。',
  },
  roast_beef: {
    id: 'roast_beef', name: '梁山酱牛肉', slot: 'consumable', rarity: 'uncommon',
    healPct: 0.65, value: 40, desc: '右击/点击食用，回复 65% 最大气血并补满罡气。',
  },
}

// =========================================================================
// EXTENSIBLE TIERED STORY & FACTION RECRUITMENT (草莽 → 二龙山 → 卢俊义 → 公孙胜)
// =========================================================================
export const WOW_FACTION_TIERS = [
  {
    id: 'grassroots',
    numeral: '第一卷',
    title: '草莽初聚 · 江湖义士',
    color: '#d4be96',
    unlockQuestId: null, // Always unlocked!
    unlockHint: '初始即可在聚义忠义堂招揽',
  },
  {
    id: 'erlongshan',
    numeral: '第二卷',
    title: '二龙山盟 · 宝珠寺好汉',
    color: '#f2a44e',
    unlockQuestId: 'q1_cangzhou',
    unlockHint: '完成任务【沧州破哨 · 扬名河北】解锁',
  },
  {
    id: 'hebei_lords',
    numeral: '第三卷',
    title: '威震大名 · 玉麒麟归心',
    color: '#6ef2c4',
    unlockQuestId: 'q2_luqian',
    unlockHint: '完成任务【二龙会盟 · 斩除陆谦】解锁',
  },
  {
    id: 'tiangang',
    numeral: '第四卷',
    title: '天罡星宿 · 入云龙出山',
    color: '#88d4ff',
    unlockQuestId: 'q3_huangnigang',
    unlockHint: '完成任务【黄泥截纲 · 破提辖】解锁',
  },
]

export const WOW_RECRUITS = [
  {
    id: 'zhenghu', name: '郑虎', title: '流民镖手', role: '草莽护卫', tierId: 'grassroots',
    cost: 60, hp: 320, atk: 24, weapon: 'sabre', ranged: false,
    bodyColor: '#5c4836', pauldronColor: '#4c3e32', cloakColor: '#3a2d22',
    portraitKey: 'zhenghu',
    desc: '厚道可靠的普通草莽镖师，初期陪你闯荡雪原挡刀。',
  },
  {
    id: 'chenqi', name: '陈七', title: '雪岭猎户', role: '草莽弓手', tierId: 'grassroots',
    cost: 80, hp: 240, atk: 22, weapon: 'bow', ranged: true,
    bodyColor: '#46543e', pauldronColor: '#3d4736', cloakColor: '#2c3526',
    portraitKey: 'chenqi',
    desc: '山林猎户出身，以猎弓在后排稳定输出。',
  },
  {
    id: 'shixiu', name: '石秀', title: '拼命三郎', role: '贴身近卫', tierId: 'grassroots',
    cost: 120, hp: 420, atk: 34, weapon: 'sabre', ranged: false,
    bodyColor: '#7a2d24', pauldronColor: '#8e6232', cloakColor: '#9c4e24',
    portraitKey: 'shixiu',
    desc: '嫉恶如仇的早期江湖好汉，近战斩击凌厉。',
  },
  {
    id: 'luzhishen', name: '鲁智深', title: '花和尚', role: '二龙山肉盾', tierId: 'erlongshan',
    cost: 180, hp: 640, atk: 44, weapon: 'staff', ranged: false,
    bodyColor: '#5a3624', pauldronColor: '#b56e2c', cloakColor: '#8c2c1c',
    portraitKey: 'luzhishen',
    desc: '二龙山首领，水磨禅杖嘲讽护主、力拔垂杨！',
  },
  {
    id: 'wusong', name: '武松', title: '行者', role: '伏虎狂战', tierId: 'erlongshan',
    cost: 200, hp: 560, atk: 50, weapon: 'sabre', ranged: false,
    bodyColor: '#222630', pauldronColor: '#d49a38', cloakColor: '#b46e26',
    portraitKey: 'wusong',
    desc: '景阳冈打虎英雄，双戒刀暴击凶猛！',
  },
  {
    id: 'lujunyi', name: '卢俊义', title: '玉麒麟', role: '枪棒无双', tierId: 'hebei_lords',
    cost: 320, hp: 720, atk: 66, weapon: 'spear', ranged: false,
    bodyColor: '#dcd5c6', pauldronColor: '#369a74', cloakColor: '#266a54',
    portraitKey: 'lujunyi',
    desc: '河北三绝玉麒麟，枪出如龙、群战破甲无双！',
  },
  {
    id: 'gongsunsheng', name: '公孙胜', title: '入云龙', role: '五雷法宗', tierId: 'tiangang',
    cost: 360, hp: 520, atk: 74, weapon: 'staff', ranged: true,
    bodyColor: '#243452', pauldronColor: '#5894d8', cloakColor: '#1b2640',
    portraitKey: 'gongsunsheng',
    desc: '蓟州二仙山天闲星道长，远程召雷轰击敌阵！',
  },
]

// =========================================================================
// AUTHENTIC WORLD OF WARCRAFT QUEST CHAIN (Accept -> Track -> Turn In!)
// =========================================================================
export const WOW_QUESTS = [
  {
    id: 'q1_cangzhou',
    title: '沧州破哨 · 扬名河北',
    level: 12,
    giverNpcId: 'npc_zhugui',
    turnInNpcId: 'npc_zhugui',
    prereq: null,
    summary: '初立梁山尚只能招揽草莽义士。前往北疆【沧州草料场】击破 3 名官军巡哨，令河北豪杰听闻我等替天行道之威名！',
    completeText: '好样的！沧州一战已传遍青州，【二龙山】武松兄弟已派人在东岭哨营立旗相候，聚义厅现已开放招揽二龙山好汉！',
    objectives: [
      { id: 'kill_cangzhou', label: '击破沧州官军巡哨', targetType: 'cangzhou_guard', required: 3 },
    ],
    rewards: { xp: 240, silver: 150, itemId: 'frost_spear', unlocksTier: 'erlongshan' },
  },
  {
    id: 'q2_luqian',
    title: '二龙会盟 · 斩除陆谦',
    level: 15,
    giverNpcId: 'npc_wusong',
    turnInNpcId: 'npc_wusong',
    prereq: 'q1_cangzhou',
    summary: '高俅心腹【陆谦（银龙精锐）】正坐镇沧州山神古庙清剿义士。携二龙山弟兄深入北境将其斩落马下，河北玉麒麟卢俊义必为之动容！',
    completeText: '痛快！陆谦既除，河北群雄无不拍手称快！玉麒麟【卢俊义】已送来名帖，现可在聚义忠义堂礼请入伙！',
    objectives: [
      { id: 'kill_luqian', label: '击败银龙精锐 · 陆谦', targetType: 'boss_luqian', required: 1 },
    ],
    rewards: { xp: 420, silver: 260, itemId: 'song_mingguang', unlocksTier: 'hebei_lords' },
  },
  {
    id: 'q3_huangnigang',
    title: '黄泥截纲 · 天罡聚首',
    level: 18,
    giverNpcId: 'npc_zhugui',
    turnInNpcId: 'npc_zhugui',
    prereq: 'q2_luqian',
    summary: '南坡【黄泥冈峡谷】惊现十万贯生辰纲，由【梁府提辖都头（金龙首领）】重兵押运！带齐梁山好汉南下破阵夺印，感召蓟州入云龙出山！',
    completeText: '生辰纲归于梁山，天象已动！入云龙【公孙胜】踏云而来入驻聚义厅，梁山大业指日可待！',
    objectives: [
      { id: 'kill_tixia', label: '击败金龙首领 · 梁府提辖都头', targetType: 'boss_tixia', required: 1 },
    ],
    rewards: { xp: 680, silver: 480, itemId: 'qilin_lance', unlocksTier: 'tiangang' },
  },
]
