# 《聚义》剧情与势力招揽扩展指南

本项目已将「地图推进 → 剧情篇章解锁 → 聚义厅分级招揽 → 回寨破框剧情演出」抽离为声明式数据驱动架构，核心文件为：

- 剧情篇章与解锁规则：[storyCampaign.js](file:///f:/gamemake/shuihu-extraction/src/storyCampaign.js)
- 可招募角色配置：[baseCamp.js](file:///f:/gamemake/shuihu-extraction/src/baseCamp.js)（`MERCENARIES`）
- 全景大舆图节点与迷雾：[campaignMap.js](file:///f:/gamemake/shuihu-extraction/src/campaignMap.js)（`CAMPAIGN_NODES` / `CAMPAIGN_ROUTES`）
- 绝学招式定义：[skillSystem.js](file:///f:/gamemake/shuihu-extraction/src/skillSystem.js)（`SKILLS` / `SKILL_ORDER`）

## 如何新增一段剧情与新势力（3 步零侵入）

### 1. 在 `STORY_CHAPTERS` 追加新卷（或运行时调用 `registerStoryChapter`）
```js
registerStoryChapter({
  id: 'ch_zhujiazhuang',
  order: 5,
  numeral: '伍',
  title: '第五卷 · 三打祝家庄',
  shortTitle: '破祝家庄',
  factionId: 'zhujiazhuang_allies',
  factionName: '独龙冈豪杰',
  factionBadge: '祝家庄',
  factionColor: '#e88b5a',
  mapNodeId: 'zhujiazhuang',
  // 支持组合规则：always / mapCleared / extractCount / hallLevel / mercHired / visionFulfilled / storyFlag / all / any
  unlockRule: { type: 'mapCleared', mapId: 'zhujiazhuang' },
  unlockHint: '攻克【祝家庄】并平安撤离 1 次后解锁',
  summary: '三打祝家庄大破盘陀路，病尉迟孙立、扑天雕李应率众归附梁山。',
  unlockedMercIds: ['sunli', 'liying'],
  storyBeat: {
    seal: '破',
    ceremonyTitle: '第五卷 · 独龙冈归心',
    ceremonySub: '聚义厅解锁【独龙冈豪杰】：孙立 · 李应',
    tone: 'gold',
    steps: [
      { speaker: '旱地忽律 · 朱贵', portrait: 'innkeeper', text: '祝家庄盘陀路已破，三庄粮秣尽归义寨！' },
    ],
  },
})
```

### 2. 在 `MERCENARIES`（`src/baseCamp.js`）登记该势力可招募角色
只需补充 `id / name / title / role / factionId / hireCost / hp / damage / speed / weapon / skillId / desc`，聚义厅分级页签、名册解锁状态与 3D 随行 AI 会自动识别。

### 3. （可选）在 `CAMPAIGN_NODES` 对应地图节点绑定 `chapterId`
全幅全景舆图会自动在该据点上显示章节势力、黑雾驱散进度与点击浮卡。
