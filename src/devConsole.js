import { BALANCE, DIFFICULTY_PRESETS, applyDifficultyPreset, saveBalance, resetBalance, exportBalanceJson } from './balance.js'
import { LOOT_TABLE_NAMES, RARITY, getTableDropProbabilities } from './items.js'
import { getPixelIcon } from './pixelIcons.js'

const TUNING_GROUPS = [
  {
    title: '主角与生存 (Hero & Survival)',
    sliders: [
      ['hero', 'baseDamageMult', '主角伤害倍率', 0.4, 3.0, 0.05],
      ['hero', 'walkSpeed', '步行移速', 4.0, 10.0, 0.2],
      ['hero', 'sprintSpeed', '疾跑移速', 6.5, 14.0, 0.2],
      ['hero', 'stealthSightFactor', '潜行暴露系数', 0.2, 1.0, 0.04],
      ['hero', 'ambushMult', '背刺秒杀倍率', 1.2, 5.0, 0.1],
      ['hero', 'parryExecuteMult', '弹反处决倍率', 1.5, 5.0, 0.1],
      ['hero', 'parryWindow', '弹反判定秒数', 0.12, 0.55, 0.02],
      ['hero', 'chillDrainMult', '风雪失温倍率', 0.2, 3.0, 0.1],
      ['hero', 'heavySlowFactor', '重宝负重移速', 0.65, 1.0, 0.02],
    ],
  },
  {
    title: '单局高压与撤离 (Raid Pressure)',
    sliders: [
      ['raid', 'durationSec', '封山倒计时(秒)', 180, 600, 15],
      ['raid', 'ferryFreezeSec', '渡口冰封刻(秒)', 120, 480, 15],
      ['raid', 'extractHoldSec', '撤离坚守秒数', 6, 25, 1],
      ['raid', 'hunterIntervalSec', '猎杀队间隔(秒)', 35, 180, 5],
      ['raid', 'blizzardSurgeSec', '暴雪骤冷刻(秒)', 60, 320, 15],
    ],
  },
  {
    title: '怪物与警力战斗 (Enemies & Archers)',
    sliders: [
      ['enemies', 'hpMult', '怪物血量倍率', 0.4, 3.0, 0.1],
      ['enemies', 'damageMult', '怪物攻击倍率', 0.4, 3.0, 0.1],
      ['enemies', 'speedMult', '怪物移速倍率', 0.5, 2.0, 0.05],
      ['enemies', 'visionMult', '敌兵视野倍率', 0.5, 2.0, 0.05],
      ['enemies', 'awarenessSpeedMult', '警戒上涨倍率', 0.4, 2.5, 0.1],
      ['enemies', 'archerFireCooldown', '弓弩手射速(秒)', 0.9, 4.5, 0.1],
      ['enemies', 'arrowDamage', '弩箭基础伤害', 6, 40, 2],
      ['enemies', 'squadAlertRadius', '呼啸聚众半径(m)', 6, 35, 1],
    ],
  },
  {
    title: '通缉警力系统 (GTA Wanted)',
    sliders: [
      ['wanted', 'waveIntervalBase', '1星增援间隔(秒)', 8, 40, 1],
      ['wanted', 'cooldownDecaySec', '隐匿消星秒数', 10, 60, 2],
      ['wanted', 'maxActivePolice', '场上最大警力数', 4, 24, 1],
      ['wanted', 'robberyWantedGain', '强抢商铺涨星', 1, 5, 1],
      ['wanted', 'forcedLockWantedGain', '暴力砸锁涨星', 1, 4, 1],
    ],
  },
  {
    title: '掉率与家园经济 (Loot & Economy)',
    sliders: [
      ['loot', 'globalCountMult', '开箱出货数量倍率', 0.5, 2.5, 0.1],
      ['loot', 'materialWeightMult', '建材掉率权重', 0.2, 3.0, 0.1],
      ['loot', 'treasureWeightMult', '奇珍掉率权重', 0.2, 3.0, 0.1],
      ['loot', 'rareWeightMult', '高稀有度权重', 0.2, 3.0, 0.1],
      ['loot', 'foodMedWeightMult', '食物医药权重', 0.2, 3.0, 0.1],
      ['economy', 'sellPriceMult', '基础卖价倍率', 0.4, 1.8, 0.05],
      ['economy', 'buyPriceMult', '黑市售价倍率', 0.5, 2.0, 0.05],
      ['economy', 'buildCostMult', '家园建造消耗', 0.3, 2.5, 0.1],
      ['economy', 'forgeCostMult', '铁匠锻造消耗', 0.3, 2.5, 0.1],
    ],
  },
]

export class DevBalanceConsole {
  constructor(hooks) {
    this.hooks = hooks
    this.el = document.getElementById('dev-console')
    this.bodyEl = document.getElementById('dev-body')
    this.open = false
    this.activeTab = 'telemetry'
    this.selectedLootTable = 'taxVault'
    this._tickAccum = 0

    document.getElementById('btn-close-dev').addEventListener('click', () => this.toggle(false))
    document.getElementById('dev-tabs').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-dev-tab]')
      if (!btn) return
      this.activeTab = btn.dataset.devTab
      this._syncTabButtons()
      this.renderTab()
    })

    this.bodyEl.addEventListener('input', (e) => {
      const inp = e.target.closest('input[data-b-grp]')
      if (!inp) return
      const grp = inp.dataset.bGrp
      const key = inp.dataset.bKey
      const val = Number(inp.value)
      BALANCE[grp][key] = val
      saveBalance()
      const valEl = this.bodyEl.querySelector(`[data-b-val="${grp}.${key}"]`)
      if (valEl) valEl.textContent = Number.isInteger(val) ? `${val}` : val.toFixed(2)
      if (this.hooks.onBalanceChanged) this.hooks.onBalanceChanged()
    })

    this.bodyEl.addEventListener('change', (e) => {
      if (e.target.id === 'dev-loot-select') {
        this.selectedLootTable = e.target.value
        this.renderTab()
      }
    })

    this.bodyEl.addEventListener('click', (e) => {
      const actBtn = e.target.closest('[data-dev-act]')
      if (!actBtn) return
      const act = actBtn.dataset.devAct
      if (act === 'reset') {
        resetBalance()
        if (this.hooks.onBalanceChanged) this.hooks.onBalanceChanged()
        this.renderTab()
        this.hooks.toast('平衡参数已全部恢复默认值')
      } else if (act.startsWith('preset:')) {
        const pid = act.slice(7)
        if (applyDifficultyPreset(pid)) {
          if (this.hooks.onBalanceChanged) this.hooks.onBalanceChanged()
          this.renderTab()
          this.hooks.toast(`已切换难度档位：【${DIFFICULTY_PRESETS[pid].label}】`)
        }
      } else if (act === 'toggleHardcore') {
        BALANCE.rules.hardcoreLoseGear = !BALANCE.rules.hardcoreLoseGear
        saveBalance()
        if (this.hooks.onBalanceChanged) this.hooks.onBalanceChanged()
        this.renderTab()
        this.hooks.toast(BALANCE.rules.hardcoreLoseGear ? '已切换：极硬核全掉模式（战死主装备也丢！）' : '已切换：高压护心流（战死主装备破损带回需修缮）')
      } else if (act === 'export') {
        const json = exportBalanceJson()
        if (navigator.clipboard) navigator.clipboard.writeText(json).catch(() => {})
        this.hooks.toast('已导出 BALANCE JSON 到剪贴板（控制台亦有输出）')
        console.log('SHUIHU_BALANCE_JSON:\n', json)
      } else if (this.hooks.runSandbox) {
        this.hooks.runSandbox(act)
        if (this.activeTab === 'telemetry') this.renderTab()
      }
    })
  }

  toggle(force = null) {
    this.open = force === null ? !this.open : force
    this.el.classList.toggle('open', this.open)
    if (this.open) {
      this._syncTabButtons()
      this.renderTab()
    }
    return this.open
  }

  _syncTabButtons() {
    this.el.querySelectorAll('[data-dev-tab]').forEach((b) => {
      b.classList.toggle('active', b.dataset.devTab === this.activeTab)
    })
  }

  update(dt) {
    if (!this.open || this.activeTab !== 'telemetry') return
    this._tickAccum += dt
    if (this._tickAccum >= 0.35) {
      this._tickAccum = 0
      this.renderTab()
    }
  }

  renderTab() {
    if (this.activeTab === 'telemetry') this._renderTelemetry()
    else if (this.activeTab === 'loot') this._renderLootRates()
    else if (this.activeTab === 'tuning') this._renderTuning()
    else if (this.activeTab === 'sandbox') this._renderSandbox()
  }

  _renderTelemetry() {
    const snap = this.hooks.getTelemetry()
    const h = snap.hero
    const enemyRows = snap.nearestEnemies.map((e) => `
      <div class="dev-row">
        <span>${e.isPolice ? '[警]' : ''}${e.name} <small style="color:#a89a82">(${e.tier})</small></span>
        <span>HP ${Math.ceil(e.hp)}/${e.maxHp} · ${e.alertState} · ${e.dist}m</span>
      </div>
    `).join('') || '<div class="dev-muted">附近暂无存活敌兵</div>'

    const allyRows = snap.allies.map((a) => `
      <div class="dev-row">
        <span style="color:#8cd492">${a.name} (${a.role})</span>
        <span>${a.downed ? '已退回山寨' : `HP ${Math.ceil(a.hp)}/${a.maxHp} · 攻 ${a.damage}`}</span>
      </div>
    `).join('') || '<div class="dev-muted">当前未携佣兵出战</div>'

    this.bodyEl.innerHTML = `
      <div class="dev-sec">
        <div class="dev-sec-t">主角实时属性与状态</div>
        <div class="dev-grid-2">
          <div>气血：<b>${Math.ceil(h.hp)} / ${h.maxHp}</b></div>
          <div>伤害倍率：<b>${(h.dmgMult * BALANCE.hero.baseDamageMult).toFixed(2)}x</b></div>
          <div>护甲减伤：<b>${Math.round(h.dmgReduce * 100)}%</b></div>
          <div>御寒抗性：<b>${Math.round(h.coldResist * 100)}%</b></div>
          <div>移速(走/跑)：<b>${BALANCE.hero.walkSpeed}/${BALANCE.hero.sprintSpeed}</b></div>
          <div>当前噪音：<b>${h.noiseRadius.toFixed(1)}m</b></div>
          <div>重宝负重：<b>${snap.carryingHeavy ? '负重中 (-14%速)' : '轻装'}</b></div>
          <div>暖意 / 庇护：<b>${Math.ceil(h.warmth)} (${h.nearFire ? '烤火' : h.inShelter ? '室内' : '室外'})</b></div>
          <div>死亡规则：<b>${BALANCE.rules.hardcoreLoseGear ? '极硬核全掉' : '护心修缮'}</b></div>
        </div>
      </div>
      <div class="dev-sec">
        <div class="dev-sec-t">GTA 通缉警力与暗码情报</div>
        <div class="dev-grid-2">
          <div>通缉星级：<b style="color:#f06a58">${snap.wantedStars} ★</b></div>
          <div>在场警力：<b>${snap.activePolice} / ${BALANCE.wanted.maxActivePolice}</b></div>
          <div>下波增援：<b>${snap.wantedStars > 0 ? `${snap.nextWaveIn.toFixed(1)}s` : '未通缉'}</b></div>
          <div>隐匿消星：<b>${snap.wantedStars > 0 ? `${snap.cooldownLeft.toFixed(1)}s` : '—'}</b></div>
          <div style="grid-column:1/-1">已掌握密押：<b>${snap.knownCodesText}</b></div>
        </div>
      </div>
      <div class="dev-sec">
        <div class="dev-sec-t">随行佣兵 (${snap.allies.length})</div>
        ${allyRows}
      </div>
      <div class="dev-sec">
        <div class="dev-sec-t">最近敌兵与警力监控 (全图存活 ${snap.totalAliveEnemies})</div>
        ${enemyRows}
      </div>
    `
  }

  _renderLootRates() {
    const opts = Object.entries(LOOT_TABLE_NAMES).map(([k, lbl]) =>
      `<option value="${k}" ${k === this.selectedLootTable ? 'selected' : ''}>${lbl}</option>`,
    ).join('')
    const rows = getTableDropProbabilities(this.selectedLootTable).map((x) => {
      const r = RARITY[x.def.rarity]
      return `
        <div class="dev-loot-row">
          <img class="px-icon" src="${getPixelIcon(x.id)}" alt="" />
          <div style="flex:1;min-width:0">
            <div style="display:flex;justify-content:space-between;font-size:11px">
              <span style="color:${r.color};font-weight:700">${x.def.name}</span>
              <span style="color:#ebbf5a;font-weight:700">${x.pct.toFixed(1)}%</span>
            </div>
            <div class="dev-bar"><div style="width:${Math.min(100, x.pct * 2.5).toFixed(1)}%;background:${r.color}"></div></div>
          </div>
        </div>
      `
    }).join('')

    this.bodyEl.innerHTML = `
      <div class="dev-sec">
        <div class="dev-sec-t">战利品池实时掉率透视 (单件抽取概率)</div>
        <select id="dev-loot-select" class="dev-select">${opts}</select>
        <div style="font-size:10px;color:#b2a084;margin:4px 0 8px">出货数量倍率：${BALANCE.loot.globalCountMult.toFixed(1)}x · 建材权重 ${BALANCE.loot.materialWeightMult.toFixed(1)}x · 奇珍权重 ${BALANCE.loot.treasureWeightMult.toFixed(1)}x</div>
        <div style="display:flex;flex-direction:column;gap:5px">${rows}</div>
      </div>
    `
  }

  _renderTuning() {
    const sections = TUNING_GROUPS.map((g) => `
      <div class="dev-sec">
        <div class="dev-sec-t">${g.title}</div>
        ${g.sliders.map(([grp, key, label, min, max, step]) => {
          const val = BALANCE[grp][key]
          return `
            <div class="dev-slider-row">
              <span>${label}</span>
              <input type="range" data-b-grp="${grp}" data-b-key="${key}" min="${min}" max="${max}" step="${step}" value="${val}" />
              <b data-b-val="${grp}.${key}">${Number.isInteger(val) ? val : val.toFixed(2)}</b>
            </div>
          `
        }).join('')}
      </div>
    `).join('')

    this.bodyEl.innerHTML = `
      <div class="dev-sec">
        <div class="dev-sec-t">一键难度档位预设</div>
        <div style="display:flex;gap:6px">
          <button class="ds-btn" data-dev-act="preset:standard" style="flex:1;font-size:11px;padding:4px 6px">标准生存</button>
          <button class="ds-btn gold" data-dev-act="preset:perilous" style="flex:1;font-size:11px;padding:4px 6px">梁山险境</button>
          <button class="ds-btn crimson" data-dev-act="preset:hell" style="flex:1;font-size:11px;padding:4px 6px">地狱绝境</button>
        </div>
      </div>
      <div class="dev-sec">
        <div class="dev-sec-t">死亡惩罚模式切换</div>
        <button class="ds-btn ${BALANCE.rules.hardcoreLoseGear ? 'crimson' : 'gold'}" data-dev-act="toggleHardcore" style="width:100%">
          ${BALANCE.rules.hardcoreLoseGear ? '当前：极硬核全掉（点击切回护心修缮）' : '当前：高压护心流·破损修缮（点击切极硬核全掉）'}
        </button>
      </div>
      ${sections}
      <div style="display:flex;gap:8px;margin-top:8px">
        <button class="ds-btn" data-dev-act="reset" style="flex:1">恢复默认数值</button>
        <button class="ds-btn moss" data-dev-act="export" style="flex:1">导出 JSON</button>
      </div>
    `
  }

  _renderSandbox() {
    this.bodyEl.innerHTML = `
      <div class="dev-sec">
        <div class="dev-sec-t">研发测试快捷指令 (秒测家园 / 打劫 / 警力)</div>
        <div class="dev-sb-grid">
          <button class="ds-btn gold" data-dev-act="unlockAllSkills" style="grid-column:1/-1">招募五虎(含武松) + 解锁全 6 大绝学</button>
          <button class="ds-btn moss" data-dev-act="addSilver">+1000 聚义纹银</button>
          <button class="ds-btn moss" data-dev-act="addMats">+5 全家园建材</button>
          <button class="ds-btn crimson" data-dev-act="addWanted">通缉 +1★ (刷警力)</button>
          <button class="ds-btn" data-dev-act="clearWanted">清除全图通缉</button>
          <button class="ds-btn" data-dev-act="healAll">回满气血 / 暖意 / 体力</button>
          <button class="ds-btn gold" data-dev-act="giveGadgets">发放蒙汗药+轰天雷+铁钥</button>
          <button class="ds-btn" data-dev-act="revealAll">揭开全图 + 全暗码</button>
          <button class="ds-btn gold" data-dev-act="unlockAllMaps">解锁全部三张地图</button>
          <button class="ds-btn moss" data-dev-act="launchMap:daming">直入 · 大名府夜市</button>
          <button class="ds-btn crimson" data-dev-act="launchMap:huangnigang">直入 · 黄泥冈生辰纲</button>
          <button class="ds-btn" data-dev-act="tpSilk">传送 · 据点 1</button>
          <button class="ds-btn" data-dev-act="tpTax">传送 · 据点 2</button>
          <button class="ds-btn" data-dev-act="tpShrine">传送 · 据点 3</button>
          <button class="ds-btn" data-dev-act="tpTavern">传送 · 酒肆/隘口</button>
        </div>
      </div>
      <div class="dev-muted" style="padding:4px 2px;line-height:1.6">
        提示：按 <b>F9</b> 可随时收起/展开本研发台；所有滑块改动即时生效并自动存本地，不会打断当前 3D 局内测试。
      </div>
    `
  }
}
