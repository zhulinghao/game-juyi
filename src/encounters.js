import { WORLD } from './config.js'
import { createItemInstance } from './items.js'

/**
 * 5 处真正融入《风雪山神庙》风雪荒野的“无剧透江湖奇遇”
 * 地图上绝不提前标黄圈“奇”，唯有踏雪入屋、寻灯觅火时才会不期而遇！
 */
export function createEncounters() {
  return [
    {
      id: 'zhugui',
      title: '野店炭炉 · 旱地忽律朱贵',
      npcName: '密探 · 朱贵',
      x: WORLD.tavernCenter.x + 2.2,
      z: WORLD.tavernCenter.z + 1.2,
      yOffset: 0.24,
      facing: 0.2,
      npcStyle: 'scout',
      resolved: false,
      discovered: false,
      intro: '炭炉火苗微跳，柜后那名精悍掌柜低眉擦拭酒碗，压低嗓音道：“少侠，风雪越来越紧了。陆虞候的人马盘踞在东北山神破庙，北岸渡口红灯下有咱们接应的乌篷船……”',
      choices: [
        {
          label: '递一壶烈酒 · 换取《官道布防残图》与穿云响箭',
          costText: '消耗【景阳烈酒】或凭切口免费换残图',
          run(ctx) {
            const wineIdx = ctx.findItemIndex('wine')
            if (wineIdx >= 0) {
              ctx.removeBagItem(wineIdx)
              ctx.revealAllMap()
              ctx.giveItem('signalArrow')
              ctx.giveItem('beef')
              return '朱贵抿了一口烈酒，展开泛黄舆图替你点明各处秘箱与暗哨方位，又塞给你一支【穿云响箭】与一盘热牛肉！'
            }
            ctx.revealAllMap()
            ctx.giveItem('bing')
            return '你报出梁山暗语，朱贵点头将沧州荒野舆图尽数拓印予你，又塞了两块热炊饼嘱咐你莫要失温。'
          },
        },
        {
          label: '拿一件随身奇珍 · 换一只十格牛皮行囊',
          costText: '消耗 1 件奇珍 · 扩充至 10 格',
          run(ctx) {
            const trIdx = ctx.findFirstTreasureIndex()
            if (trIdx >= 0) {
              ctx.removeBagItem(trIdx)
              ctx.equipOrGive('leatherPack')
              ctx.giveItem('wine')
              return '朱贵接过古玩验过成色，从柜底拖出一只结实的【行商牛皮行囊（10格）】与一壶【景阳烈酒】推到你面前。'
            }
            return { fail: true, msg: '行囊里暂无可抵换的官银或古玩，先去覆车官道搜刮一番再来吧。' }
          },
        },
        {
          label: '烤会火便走，留待回头再议',
          costText: '保留对话',
          keepOpen: true,
          run(ctx) {
            ctx.hero.warmth = Math.min(100, ctx.hero.warmth + 25)
            return '你在炭炉边烤暖了冻僵的双手（暖意 +25），朱贵微微颔首：“雪大路滑，教头保重。”'
          },
        },
      ],
    },
    {
      id: 'luzhishen',
      title: '寒松残雪 · 花和尚鲁智深',
      npcName: '醉卧老僧 · 鲁智深',
      x: -36.5,
      z: 56.0,
      yOffset: 0,
      facing: 0.6,
      npcStyle: 'monk',
      resolved: false,
      discovered: false,
      intro: '枯松树背风处，一个魁梧光头禅师披着落雪的旧僧袍靠坐雪地，脚边倒着两只空酒坛，呼出的白气混着浓烈酒香：“这鬼天气，冻得洒家酒劲都散了……”',
      choices: [
        {
          label: '奉上一壶烈酒 · 敬花和尚暖身',
          costText: '消耗【景阳烈酒】或【女儿红】· 得丈八点钢矛',
          run(ctx) {
            let idx = ctx.findItemIndex('wine')
            if (idx < 0) idx = ctx.findItemIndex('nverhong')
            if (idx < 0) return { fail: true, msg: '你身上没有烈酒（野酒肆或农舍米缸里常藏有【景阳烈酒】）。' }
            ctx.removeBagItem(idx)
            ctx.hero.maxHp = Math.max(ctx.hero.maxHp, 125)
            ctx.hero.hp = ctx.hero.maxHp
            ctx.hero.warmth = 100
            ctx.giveItem('spear')
            ctx.giveItem('beef')
            return '鲁智深仰脖痛饮，哈哈大笑震落满树积雪：“林兄弟够义气！这杆【丈八点钢矛】原就是你趁手的家伙，拿去挑了那帮狗官！”'
          },
        },
        {
          label: '坐下同烤残火 · 歇脚叙旧',
          costText: '无消耗 · 大幅恢复暖意与饱食',
          run(ctx) {
            ctx.hero.warmth = Math.min(100, ctx.hero.warmth + 45)
            ctx.hero.hp = Math.min(ctx.hero.maxHp, ctx.hero.hp + 25)
            ctx.hero.warmth = Math.min(100, ctx.hero.warmth + 20)
            ctx.hero.hp = Math.min(ctx.hero.maxHp, ctx.hero.hp + 25)
            ctx.giveItem('lime')
            return '鲁智深分了你半块干肉，临走时顺手扔给你一包【蒙眼石灰包】：“遇上官军围堵，糊他们狗眼！”'
          },
        },
        {
          label: '趁其微醺暗摸僧囊（高风险）',
          costText: '50% 摸出重宝 / 50% 激怒花和尚动手!',
          run(ctx) {
            if (Math.random() < 0.5) {
              ctx.giveItem('goldChalice')
              ctx.giveItem('salve')
              if (ctx.reactNpc) ctx.reactNpc('say', { line: '呼噜……好酒……', color: '#dcd2be' })
              return '你屏息放轻步子，竟从僧囊夹层摸出一尊【赤金蟠龙酒爵】与一瓶【白玉金疮药】！'
            }
            ctx.hero.hp = Math.max(10, ctx.hero.hp - 26)
            ctx.shake(0.48)
            if (ctx.reactNpc) ctx.reactNpc('hostile_boss', { name: '震怒 · 花和尚鲁智深', line: '哪来的剪径毛贼！竟敢摸洒家僧囊，吃我一禅杖！' })
            return '“哪来的剪径毛贼！”鲁智深暴喝起身一掌震伤你（气血 -26），抄起水磨禅杖怒追而来！'
          },
        },
      ],
    },
    {
      id: 'merchant',
      title: '覆车残墙 · 负伤押纲脚夫',
      npcName: '负伤脚夫',
      x: WORLD.convoyCenter.x - 5.6,
      z: WORLD.convoyCenter.z + 6.4,
      yOffset: 0,
      facing: 0.4,
      npcStyle: 'merchant',
      resolved: false,
      discovered: false,
      intro: '倾覆镖车后的矮石墙根下，一名浑身发抖的脚夫捂着渗血的左肩：“大爷别杀我……流寇和官军打起来了，我只剩一只行军大褡裢，求口伤药或干粮保命……”',
      choices: [
        {
          label: '递上伤药替他包扎 · 换取 14 格大褡裢',
          costText: '消耗【止血麻布】或【金疮药】',
          run(ctx) {
            let idx = ctx.findItemIndex('bandage')
            if (idx < 0) idx = ctx.findItemIndex('salve')
            if (idx < 0) return { fail: true, msg: '行囊里暂无【止血麻布】或【白玉金疮药】！' }
            ctx.removeBagItem(idx)
            ctx.equipOrGive('militaryPack')
            ctx.giveItem('secretLetter')
            return '脚夫泪流满面地解下【军用大褡裢（14格）】与一封从倾覆官箱滚出的【高俅生辰纲密函】双手奉上！'
          },
        },
        {
          label: '分予一份干粮救急',
          costText: '消耗任意食物 · 得官银锭与残图',
          run(ctx) {
            const idx = ctx.findFoodIndex()
            if (idx < 0) return { fail: true, msg: '行囊里暂无干粮可赠予！' }
            ctx.removeBagItem(idx)
            ctx.giveItem('ingot')
            ctx.giveItem('intelMap')
            return '脚夫狼吞虎咽咽下干粮，颤声掏出一锭【五十两官银锭】和一张【沧州官道残图】酬谢救命之恩。'
          },
        },
        {
          label: '强搜包袱（惊动周边官军）',
          costText: '掠夺碎银与干粮 · 脚夫惊呼报官',
          run(ctx) {
            ctx.giveItem('silverBit')
            ctx.giveItem('bing')
            ctx.alertNearbyEnemies(WORLD.convoyCenter.x, WORLD.convoyCenter.z, 30)
            if (ctx.reactNpc) ctx.reactNpc('cower', { line: '救命啊官爷！有响马抢劫脚夫啦！' })
            return '你扯下他怀里的碎银与炊饼，脚夫跪地抱头惊声尖叫，引得官道上的巡哨官军齐齐拔刀杀来！'
          },
        },
      ],
    },
    {
      id: 'diviner',
      title: '寒潭古亭 · 避雪盲眼道人',
      npcName: '盲眼游方道人',
      x: WORLD.pondCenter.x - 0.3,
      z: WORLD.pondCenter.z + 1.4,
      yOffset: 0.35,
      facing: 0.1,
      npcStyle: 'taoist',
      resolved: false,
      discovered: false,
      intro: '半冻的寒潭映着孤亭红灯，一名盲眼老道拢袖守着微弱炭火，听闻木桥踏雪声淡然一笑：“风雪夜归人，贫道赠君一卦——要险中求财，还是全身退步？”',
      choices: [
        {
          label: '求「险财卦」· 探寻沉湖暗匣方位',
          costText: '亭边显化官封金匣 · 惊动 1 名精锐探哨',
          run(ctx) {
            const cx = WORLD.pondCenter.x + 12.2
            const cz = WORLD.pondCenter.z - 2.5
            ctx.world.addLootContainer('寒潭沉岸金匣', 'goldChest', 'shrine', cx, cz, 0.3, 2, 3, createItemInstance('goldBox'))
            ctx.spawnAmbushNear(cx + 3.5, cz - 3.5, 1)
            ctx.audio.playChime(523.25)
            return '道人竹杖轻点冰面：“东岸枯石下，有一只失落官匣。”话音刚落，林间已响起铁甲踩雪声！'
          },
        },
        {
          label: '求「归途卦」· 换取响箭与驱寒热酒',
          costText: '安全稳妥 · 得【穿云响箭】并回暖疗伤',
          run(ctx) {
            ctx.giveItem('signalArrow')
            ctx.giveItem('salve')
            ctx.hero.warmth = 100
            ctx.hero.hp = Math.min(ctx.hero.maxHp, ctx.hero.hp + 35)
            ctx.audio.playChime(440)
            return '老道递来一支【穿云响箭】（可直启东岭狼烟撤离）与一瓶金疮药，暖茶入腹周身回温！'
          },
        },
      ],
    },
    {
      id: 'darkInn',
      title: '草料场北角 · 暗灶肉锅',
      npcName: '灶摊汉子',
      x: WORLD.granaryCenter.x + 1.6,
      z: WORLD.granaryCenter.z - 6.8,
      yOffset: 0,
      facing: 0.25,
      npcStyle: 'innkeeper',
      resolved: false,
      discovered: false,
      intro: '草垛背风处支着一口雾气升腾的铁锅，满脸冻疮的壮汉抄着大勺咧嘴一笑：“这大雪天能喝上一口热肉汤，可比金子还贵重。客官敢不敢尝一碗？”',
      choices: [
        {
          label: '抓起热肉大口吃下',
          costText: '65% 满暖满饱得鹿肉 / 35% 误吞蒙汗药但顺走重宝',
          run(ctx) {
            if (Math.random() < 0.65) {
              ctx.hero.hp = ctx.hero.maxHp
              ctx.hero.warmth = 100
              ctx.hero.warmth = 100
              ctx.hero.hp = Math.min(ctx.hero.maxHp, ctx.hero.hp + 25)
              ctx.giveItem('venison')
              return '热辣滚烫的真鹿肉汤下肚，寒气一扫而空（饱食、暖意全满），汉子还多包了一块【炭炙山鹿肉】！'
            }
            ctx.hero.hp = Math.max(14, ctx.hero.hp - 18)
            ctx.hero.warmth = Math.min(100, ctx.hero.warmth + 40)
            ctx.giveItem('porcelain')
            return '汤里有蒙汗药！你眼疾手快掀翻汤锅退步挥刀（气血 -18），顺势抄走了灶底藏着的【官窑青花玉壶春】！'
          },
        },
        {
          label: '识破黑灶 · 拔刀逼交冬衣与银两',
          costText: '必得【羊皮厚冬袄】与银锭 · 灶汉翻脸抄刀!',
          run(ctx) {
            ctx.giveItem('furCoat')
            ctx.giveItem('ingot')
            ctx.spawnAmbushNear(WORLD.granaryCenter.x + 8.5, WORLD.granaryCenter.z - 8.0, 2, 'bandit')
            if (ctx.reactNpc) ctx.reactNpc('hostile_bandit', { name: '黑灶恶汉', line: '肥羊硬扎！弟兄们抄家伙剁了他！' })
            return '黑灶恶汉见势不妙大喊抄刀亲自杀来！你抢先挑走【羊皮厚冬袄】与【五十两官银锭】，准备迎战！'
          },
        },
      ],
    },
    {
      id: 'refugee_mother',
      title: '破墙寒雪 · 冻饿流民母子',
      npcName: '受难农妇 · 寒村母子',
      x: -18.5,
      z: 46.5,
      yOffset: 0,
      facing: 0.45,
      npcStyle: 'merchant',
      isRefugeeRescue: true,
      resolved: false,
      discovered: false,
      intro: '断墙背风处，一名单衣农妇死死将高烧发抖的幼子裹在怀里，见到白衣游侠眼眶泛红：“恩公行行好……官兵封仓抢走了过冬口粮，孩子快熬不过今晚了！听说山上开了【梁山难民营】，求恩公赏口干粮或伤药、指条生路！”',
      choices: [
        {
          label: '赠予热食或伤药 · 护送母子投奔【梁山难民营】',
          costText: '消耗 1 份干粮/伤药 · 救助流民 +2 · 得暗码与【雪山草药包】',
          run(ctx) {
            const foodOrMed = ctx.findCarryFoodOrMed ? ctx.findCarryFoodOrMed() : null
            if (!foodOrMed) return { fail: true, msg: '随身行囊与腰带暂无干粮（热炊饼等）或伤药（止血麻布等），先去附近民宅木箱翻找吧！' }
            ctx.consumeCarryRef(foodOrMed)
            ctx.rescueRefugees(2, '寒村母子')
            ctx.giveItem('herbBundle')
            const codeMsg = ctx.revealOneVaultCode ? ctx.revealOneVaultCode() : null
            ctx.audio.playChime(659.25)
            return `农妇含泪给孩儿喂下热食伤药，千恩万谢奔向【梁山难民营】（救助流民 +2）！临行塞给你一包【雪山草药包】${codeMsg ? `，并悄悄说出官差喝醉漏嘴的【${codeMsg}】` : '与一枚谢礼银锭'}！`
          },
        },
        {
          label: '奉上烈酒或 50 纹银盘缠 · 助母子赶路避寒',
          costText: '消耗【景阳烈酒】或 50 纹银 · 救助流民 +2 · 得【穿云响箭】',
          run(ctx) {
            const wineRef = ctx.findCarryById ? ctx.findCarryById('wine') : null
            if (wineRef) {
              ctx.consumeCarryRef(wineRef)
            } else if (!ctx.spendSilver || !ctx.spendSilver(50)) {
              return { fail: true, msg: '身上暂无【景阳烈酒】，且山寨纹银不足 50 银。' }
            }
            ctx.rescueRefugees(2, '寒村母子')
            ctx.giveItem('signalArrow')
            ctx.hero.warmth = Math.min(100, ctx.hero.warmth + 20)
            ctx.audio.playChime(659.25)
            return '母子喝下热酒揣好盘缠，连连叩谢奔往【梁山难民营】（救助流民 +2）！农妇将夫君留下的【穿云响箭】相赠助你撤离！'
          },
        },
        {
          label: '先添一把柴火护暖 · 搜到粮药立刻回来接人',
          costText: '无消耗 · 保留救助对话 · 暖意 +15',
          keepOpen: true,
          run(ctx) {
            ctx.hero.warmth = Math.min(100, ctx.hero.warmth + 15)
            return '你替母子添了把枯枝避风（暖意 +15），约定搜得干粮或伤药后即刻回来送他们上山！'
          },
        },
      ],
    },
    {
      id: 'refugee_captives',
      title: '雪林木桩 · 被押修库流民',
      npcName: '被押老木匠 · 沧州税民',
      x: 24.5,
      z: 22.0,
      yOffset: 0,
      facing: -0.5,
      npcStyle: 'innkeeper',
      isRefugeeRescue: true,
      resolved: false,
      discovered: false,
      intro: '雪林木桩边捆着三名冻得浑身青紫的木匠与老汉，老木匠压低嗓音哀求：“好汉救命！官府强抓俺们修【大名府官银税库】还不给饭吃，松开绳子让俺们投奔【梁山难民营】，俺把税库机关暗码和好杉木全献给山寨！”',
      choices: [
        {
          label: '用【蒙汗药酒】或【蒙眼石灰包】无声智救',
          costText: '消耗 1 件潜行工具 · 0 警报救助流民 +3 · 得【杉木料】×2 + 暗码',
          run(ctx) {
            const toolRef = (ctx.findCarryById && (ctx.findCarryById('sleepWine') || ctx.findCarryById('lime'))) || null
            if (!toolRef) return { fail: true, msg: '需携带【蒙汗药酒】或【蒙眼石灰包】方可 0 警报无声智救（亦可直接选下方斩绳硬救）！' }
            ctx.consumeCarryRef(toolRef)
            ctx.rescueRefugees(3, '被押木匠众')
            ctx.giveItem('timber'); ctx.giveItem('timber')
            const codeMsg = ctx.revealOneVaultCode ? ctx.revealOneVaultCode() : null
            ctx.audio.playChime(783.99)
            return `你借奇物掩护无声解开绳索，三名匠户连夜奔赴【梁山难民营】（0 警报救助流民 +3）！老木匠献上【杉木料】×2${codeMsg ? `，并画下亲手装设的【${codeMsg}】` : ''}！`
          },
        },
        {
          label: '挥刃斩断麻绳 · 当场硬救百姓！',
          costText: '无消耗 · 救助流民 +3 · 得【杉木料】×2 + 【暗道铁钥】· 惊动附近官兵',
          run(ctx) {
            ctx.rescueRefugees(3, '被押木匠众')
            ctx.giveItem('timber'); ctx.giveItem('timber'); ctx.giveItem('ironKey')
            ctx.alertNearbyEnemies(24.5, 22.0, 26)
            ctx.audio.playClang()
            return '一刀断绳！三名匠户感激涕零塞给你【暗道铁钥】与【杉木料】×2，趁乱奔向【梁山难民营】（救助流民 +3）——林外巡哨官军闻声杀来！'
          },
        },
        {
          label: '暗塞 40 纹银买通看守 · 平安送入难民营',
          costText: '纹银 -40 · 0 警报救助流民 +2 · 得【沧州官道残图】',
          run(ctx) {
            if (!ctx.spendSilver || !ctx.spendSilver(40)) return { fail: true, msg: '山寨纹银不足 40 银！' }
            ctx.rescueRefugees(2, '获释税民')
            ctx.giveItem('intelMap')
            ctx.audio.playChime(659.25)
            return '你暗塞碎银支开差役，两户税民安全脱身投奔【梁山难民营】（救助流民 +2），并奉上一张手绘【沧州官道残图】！'
          },
        },
      ],
    },
  ]
}
