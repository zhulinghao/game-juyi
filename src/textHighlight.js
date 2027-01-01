/**
 * 《聚义》语义文案高亮引擎 (克制雅致的宋冬武侠层级配色)
 * - 双皮肤自适应: theme = 'dark' (炭墨深底面板/浮窗/日志) | 'parch' (暖宣纸对话/卷轴/Toast)
 * - 重点突出五大语义:
 *     1. 工具与奇物 / 【道具名】 (.hl-tool) — 青玉琉璃，一眼锁定破局工具与关键物资
 *     2. 核心数值与增益 (.hl-num)           — 御赐暖金，突出倍率、秒数、米数、银两、格数
 *     3. 风险与负面警示 (.hl-danger)        — 宋朱砂红，突出通缉星级、流血、失温、破损、强抢
 *     4. 建筑与据点地标 (.hl-place)         — 苍岚天青，突出当铺、税库、忠义堂、青蓝后门
 *     5. 按键与交互提示 (.hl-key)           — 微立体键帽，明确 [E]/[Q]/[R]/[1-4] 操作
 */

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

const TOOL_TERMS = [
  '蒙汗药酒', '轰天雷', '暗道铁钥', '穿云响箭', '蒙眼石灰包', '沧州官道残图', '官道布防残图',
  '止血麻布', '白玉金疮药', '九转还魂丹', '景阳烈酒', '地窖女儿红', '女儿红', '切盘熟牛肉', '炭炙山鹿肉', '热炊饼',
  '丈八点钢矛', '紫金蟠龙戟', '冷艳雁翎刀', '寒铁朴刀', '羊皮厚冬袄', '宋军山文铁甲', '鎏金明光战铠',
  '行商牛皮行囊', '军用大褡裢', '贴身暗袋', '暗袋', '火油坛', '密押账册', '密押纸条', '四位铜轮密押', '四位密押', '官库暗码',
  '十万贯金匣', '生辰纲十万贯金匣', '镇岳玉印', '蔡京寿礼玉观音', '赤金蟠龙酒爵', '高俅生辰纲密函', '官窑青花玉壶春',
  '杉木料', '百炼精铁', '雪山草药包', '杉木', '精铁', '草药', '穿云箭', '暗码',
]

const PLACE_TERMS = [
  '梁山难民营', '护民义仓', '难民营', '暖棚粥坊', '聚义忠义堂', '忠义堂', '汤隆铁匠炉', '铁匠炉', '安道全医馆', '安道全药庐', '朱贵酒肆栈', '朱贵黑市', '山寨瞭望哨',
  '时迁暗桩密道', '青蓝后门', '南寨出征门', '梁府绸缎当铺', '梁府当铺', '大名府夜市', '大名府官银税库', '大名府税库',
  '黄泥冈生辰纲', '黄泥冈', '生辰纲', '风雪山神庙', '山神庙', '白胜酒担', '东岭狼烟', '北岸渡口', '沧州荒野', '沧州', '梁山聚义寨',
]

const DANGER_TERMS = [
  '暴力砸锁', '鸣锣告官', '强抢钱柜', '强抢', '战死不掉', '战死', '流血不止', '流血', '失温', '寒潮',
  '暴雪封山', '暴雪', '冰渡已封', '破损', '激怒', '高风险', '负重', '通缉', '官府警力', '警力', '翻脸抄刀', '惊动', '破防', '霸体',
]

const EFFECT_TERMS = [
  '直接炸开上锁金库', '炸开上锁金库', '直接炸开金库', '无声开启', '无声解锁', '无声迷倒', '背刺必秒',
  '全图迷雾散尽', '全图去雾', '倒计时减半', '坚守减半', '立止流血', '瞬间止血', '起死回生',
  '致盲硬直', '致盲', '免费顿悟', '抽成黑白水墨', '抽成水墨黑白', '踏雪疾隐', '破甲重创', '破甲', '双倍', '减半', '免去远端血战',
  '救助流民', '收容上限', '暖意 100', '反哺建材', '失温减缓',
]

// Precompiled single-pass regex so replacement tags NEVER re-match each other!
const TOKEN_REGEX = new RegExp(
  [
    // 1. Bracketed 【...】 or 《...》 item/skill/artifact callouts
    '(?<bracket>【[^】]{1,28}】|《[^》]{1,24}》)',
    // 2. Keycap patterns like [E], [Q], [R], [1-4], [F9], Shift+点击, 右键, 左键
    '(?<key>\\[(?:WASD|Shift|Space|Esc|Tab|1-4|F9|[A-Z0-9])\\]|Shift\\+点击|悬停按\\s*1-4)',
    // 3. Star threat ratings (+2★, 3～5 星, 0 警报)
    '(?<stars>[+＋-]?\\d+(?:[～~-]\\d+)?\\s*[★星]|0\\s*警力|0\\s*警报)',
    // 4. Quantified numbers (+25%, -26, 6.8 米, 3.6 秒, 15 秒, 14 格, ×3, +220 银, 1.42x, Lv.1, 50%)
    '(?<num>[+＋-]\\s*\\d+(?:\\.\\d+)?\\s*(?:%|倍|秒|米|格|银|纹银|气血|暖意|血|暖|层|支|件|次|级|★)?|\\d+(?:[,.]\\d+)*\\s*(?:%|x|倍|秒|米|格|两|贯|纹银|银|气血|暖意|层|支|位|件|次)|[×x]\\s*\\d+|Lv\\.\\d+|\\+[1-3])',
    // 5. Explicit Tool & Item names
    `(?<tool>${TOOL_TERMS.join('|')})`,
    // 6. Explicit Positive Tool / Skill Effects
    `(?<effect>${EFFECT_TERMS.join('|')})`,
    // 7. Explicit Danger / Hazard terms
    `(?<danger>${DANGER_TERMS.join('|')})`,
    // 8. Explicit Locations / Stronghold buildings
    `(?<place>${PLACE_TERMS.join('|')})`,
  ].join('|'),
  'g',
)

/**
 * Transforms plain Chinese game copy into clean, XSS-safe, semantically highlighted HTML.
 * @param {string} rawText
 * @param {'dark'|'parch'} theme
 */
export function highlightText(rawText, theme = 'dark') {
  if (!rawText) return ''
  const safe = escapeHtml(rawText)
  const clsPrefix = theme === 'parch' ? 'hl-p-' : 'hl-'

  return safe.replace(TOKEN_REGEX, (match, ...args) => {
    const groups = args[args.length - 1]
    if (groups.bracket) {
      // Check if bracketed phrase contains danger terms (like 【大件重宝】 -> gold-crimson emphasis)
      if (/大件重宝|通缉|警力|破损/.test(match)) return `<span class="${clsPrefix}danger">${match}</span>`
      if (/忠义堂|铁匠炉|医馆|酒肆|瞭望哨|密道|当铺|税库|山神庙|夜市|黄泥冈/.test(match)) return `<span class="${clsPrefix}place">${match}</span>`
      return `<span class="${clsPrefix}tool">${match}</span>`
    }
    if (groups.key) return `<span class="${clsPrefix}key">${match}</span>`
    if (groups.stars) {
      const isZeroSafe = /^0\s*警/.test(match)
      return `<span class="${clsPrefix}${isZeroSafe ? 'effect' : 'danger'}">${match}</span>`
    }
    if (groups.tool) return `<span class="${clsPrefix}tool">${match}</span>`
    if (groups.effect) return `<span class="${clsPrefix}effect">${match}</span>`
    if (groups.danger) return `<span class="${clsPrefix}danger">${match}</span>`
    if (groups.place) return `<span class="${clsPrefix}place">${match}</span>`
    if (groups.num) {
      const isNeg = /^-\s*\d/.test(match)
      return `<span class="${clsPrefix}${isNeg ? 'danger' : 'num'}">${match}</span>`
    }
    return match
  })
}

/**
 * Returns human-friendly category badge & color class for any item def (highlighting Tools prominently!).
 */
export function getItemRoleBadge(def) {
  if (!def) return null
  if (def.type === 'tactical') return { label: def.toolTag || '破局工具', cls: 'pill-tool' }
  if (def.type === 'med') return { label: def.toolTag || '急救医药', cls: 'pill-med' }
  if (def.type === 'food') return { label: def.toolTag || '饱暖酒肉', cls: 'pill-food' }
  if (def.type === 'drink') return { label: def.toolTag || '驱寒烈酒', cls: 'pill-drink' }
  if (def.type === 'material') return { label: '建寨建材', cls: 'pill-mat' }
  if (def.type === 'weapon') return { label: '兵刃', cls: 'pill-gear' }
  if (def.type === 'armor') return { label: '冬衣护甲', cls: 'pill-gear' }
  if (def.type === 'backpack') return { label: '扩容行囊', cls: 'pill-gear' }
  if (def.type === 'treasure') return { label: def.isHeavy ? '大件重宝' : '夺宝奇珍', cls: def.isHeavy ? 'pill-danger' : 'pill-gold' }
  return null
}

/**
 * Builds concise structured highlight pills for any item (especially tactical tools, meds, drinks & gear!)
 * so players immediately grasp what a tool does in 0.5 seconds without hunting through prose.
 */
export function buildItemHighlightPillsHtml(def) {
  if (!def) return ''
  const pills = []
  const role = getItemRoleBadge(def)
  if (role) pills.push(`<span class="dx-hl-pill ${role.cls}">${role.label}</span>`)

  if (Array.isArray(def.highlights) && def.highlights.length > 0) {
    for (const h of def.highlights) {
      const cls = h.tone === 'tool' ? 'pill-tool'
        : h.tone === 'danger' ? 'pill-danger'
          : h.tone === 'good' ? 'pill-med'
            : h.tone === 'gold' ? 'pill-gold'
              : 'pill-num'
      pills.push(`<span class="dx-hl-pill ${cls}">${escapeHtml(h.text)}</span>`)
    }
  } else {
    if (def.dmgMult) pills.push(`<span class="dx-hl-pill pill-gold">伤害 ×${def.dmgMult}</span>`)
    if (def.dmgReduce) pills.push(`<span class="dx-hl-pill pill-num">减伤 ${Math.round(def.dmgReduce * 100)}%</span>`)
    if (def.coldResist) pills.push(`<span class="dx-hl-pill pill-place">御寒 ${Math.round(def.coldResist * 100)}%</span>`)
    if (def.slots) pills.push(`<span class="dx-hl-pill pill-tool">容量 ${def.slots} 格</span>`)
    if (def.cureBleed) pills.push('<span class="dx-hl-pill pill-med">立止流血</span>')
    if (def.hp) pills.push(`<span class="dx-hl-pill pill-med">气血 +${def.hp}</span>`)
    if (def.warmth) pills.push(`<span class="dx-hl-pill pill-gold">暖意 +${def.warmth}</span>`)
    if (def.isHeavy) pills.push('<span class="dx-hl-pill pill-danger">重宝负重</span>')
  }
  return pills.join('')
}
