/* 期效管家: 每日成長樹苗（逐日可視變化、18 種接近寫實植物插畫、花語圖鑑與生活小箋引擎，零懲罰） */
(function (root) {
  'use strict';

  const STORAGE_KEY = 'lifespan_botanical_state_v1';
  const WATER_REMINDER_KEY = 'lifespan_watering_reminder_v1';
  const DAILY_SLIPS_KEY = 'lifespan_daily_slips_v1';
  const WATER_NOTIFICATION_ID = 2147483601;
  const SHARED_BLOOM_TARGET = 10;

  // 20 種共享空間限定共育花卉（皆對應真實花卉學名與形態；累積 10 點成長即完整盛開，雙人同日澆水觸發暖陽加成 +1）
  const SHARED_SPECIES = [
    {
      id: 'shared_hydrangea', name: '晴雨藍繡球', latinName: 'Hydrangea macrophylla', flowerStyle: 'hydrangea',
      accent: '#376258', stemDark: '#24453d', leafColor: '#528779', leafLight: '#9bc9bc',
      bloomColor: '#5a8fd4', petalDeep: '#2e5999', petalOuter: '#70a5e8', petalInner: '#dcebff', centerColor: '#f2d06b',
      season: '共享限定・梅雨初夏花木',
      language: '團聚、體諒與彼此照應',
      intro: '由無數片晴空藍與柔霧紫四瓣萼片緊密簇成的圓潤繡球花序，象徵家人與室友各自忙碌卻彼此照應的日常默契。',
      story: '再細小的提醒與幫忙，湊在一起就能撐起一整片溫柔的好天氣。'
    },
    {
      id: 'shared_peony', name: '雲霞粉芍藥', latinName: 'Paeonia lactiflora', flowerStyle: 'peony',
      accent: '#356145', stemDark: '#22422d', leafColor: '#4e8560', leafLight: '#96c7a4',
      bloomColor: '#de6b82', petalDeep: '#9e334a', petalOuter: '#eb7d93', petalInner: '#ffdce3', centerColor: '#f5c747',
      season: '共享限定・晚春重瓣花后',
      language: '情誼深厚、溫暖守望',
      intro: '層層波浪柔粉花瓣托起中央蓬鬆金蕊，如暮春雲霞般展開，在眾人輪流照料下越開越豐盛，為共同空間染上一抹溫潤亮色。',
      story: '一起把家裡的小事照顧好，平凡的日子也會開出飽滿的花。'
    },
    {
      id: 'shared_wisteria', name: '暮光紫藤花', latinName: 'Wisteria sinensis', flowerStyle: 'wisteria',
      accent: '#465e4d', stemDark: '#2e4033', leafColor: '#62826b', leafLight: '#a6c4ad',
      bloomColor: '#8d6bd6', petalDeep: '#55389c', petalOuter: '#9e7ce6', petalInner: '#e4d6ff', centerColor: '#f5d264',
      season: '共享限定・暮春垂簾藤本',
      language: '長久陪伴、溫柔依託',
      intro: '如瀑布般向下垂掛的圓錐狀丁香紫蝶形花串，枝蔓相依而長，最適合由共享空間的成員一起澆水培育。',
      story: '有彼此一起分擔採買與清理，家就成了最讓人安心的落腳處。'
    },
    {
      id: 'shared_freesia', name: '晨光小蒼蘭', latinName: 'Freesia × hybrida', flowerStyle: 'freesia',
      accent: '#3e6e48', stemDark: '#294d31', leafColor: '#5c9466', leafLight: '#a4d1ab',
      bloomColor: '#ebb434', petalDeep: '#b87c12', petalOuter: '#f7c94f', petalInner: '#fff3c4', centerColor: '#cf7f15',
      season: '共享限定・早春清香球根',
      language: '純真默契、清朗晨光',
      intro: '纖柔弓形花莖單側排開一串向上綻放的明朗鵝黃漏斗花，清甜花香令人精神一振，就像清晨替彼此留好的一杯溫熱茶飲。',
      story: '順手寫下一句留言或認領一項快到期食材，就是最日常的溫柔。'
    },
    {
      id: 'shared_morning_glory', name: '朝露藍牽牛', latinName: 'Ipomoea nil', flowerStyle: 'morning_glory',
      accent: '#38694e', stemDark: '#244734', leafColor: '#528c6c', leafLight: '#99cca9',
      bloomColor: '#4c73cf', petalDeep: '#24408f', petalOuter: '#5d84e0', petalInner: '#dfe8ff', centerColor: '#f7dc74',
      season: '共享限定・盛夏晨曦蔓藤',
      language: '每日問候、嶄新開始',
      intro: '隨清晨第一道光綻放的五裂喇叭狀靛藍花冠，花心帶著清澈白色五角星紋，提醒同住的彼此在每天開始互道一聲早安。',
      story: '每天打開看看共同空間與彼此的近況，日子便有了溫暖的節奏。'
    },
    {
      id: 'shared_magnolia', name: '白玉辛夷花', latinName: 'Magnolia denudata', flowerStyle: 'magnolia',
      accent: '#544a42', stemDark: '#38302a', leafColor: '#64855c', leafLight: '#a5c49d',
      bloomColor: '#d998a4', petalDeep: '#a65c6b', petalOuter: '#faf3eb', petalInner: '#ffffff', centerColor: '#e8b648',
      season: '共享限定・早春喬木芳華',
      language: '高潔真誠、互相成全',
      intro: '溫潤如白玉般寬厚匙狀花被片合攏成高雅杯形，基部微染淡粉挺立枝頭，見證空間成員一次次的暖心接力。',
      story: '感謝每一雙默默幫忙整理冰箱與日用品的手，讓生活始終潔淨安穩。'
    },
    {
      id: 'shared_lotus', name: '靜水粉荷花', latinName: 'Nelumbo nucifera', flowerStyle: 'lotus',
      accent: '#2e6352', stemDark: '#1d4538', leafColor: '#488773', leafLight: '#92c9b6',
      bloomColor: '#e882a0', petalDeep: '#b04868', petalOuter: '#f7a6be', petalInner: '#fff0f5', centerColor: '#f2c438',
      season: '共享限定・仲夏清蓮',
      language: '和睦清淨、同心相守',
      intro: '尖頭船形層疊粉荷瓣由清亮圓葉間舒展綻放，花心映著溫潤金黃蓮蓬與細密花絲，象徵彼此體諒、不急不躁的居家氛圍。',
      story: '把家裡打點得清爽有序，回到家就能卸下一整天的疲憊。'
    },
    {
      id: 'shared_sakura', name: '晚櫻八重咲', latinName: 'Prunus serrulata \'Kanzan\'', flowerStyle: 'sakura_double',
      accent: '#593e3a', stemDark: '#3d2825', leafColor: '#668756', leafLight: '#a6c495',
      bloomColor: '#eb7f9b', petalDeep: '#b54261', petalOuter: '#f7a8bd', petalInner: '#ffe8ef', centerColor: '#d95576',
      season: '共享限定・暮春重瓣櫻花',
      language: '珍惜相聚、溫柔紀念',
      intro: '花色比染井吉野櫻更為濃郁飽滿的關山八重晚櫻，雙層缺口櫻瓣成簇盛開如粉紅雲團，替共同空間留住春日的歡愉。',
      story: '再忙也要記得留一點時間一起吃頓飯，分享彼此的小日常。'
    },
    {
      id: 'shared_sunflower', name: '暖居小向日葵', latinName: 'Helianthus annuus', flowerStyle: 'fathers_day',
      accent: '#3e6e3b', stemDark: '#294d27', leafColor: '#599154', leafLight: '#9ec998',
      bloomColor: '#f2b124', petalDeep: '#bd700c', petalOuter: '#fcd042', petalInner: '#f09020', centerColor: '#5c381e',
      season: '共享限定・盛夏向陽花',
      language: '朝氣、互助與溫暖依靠',
      intro: '圓潤明朗的金黃花盤總是面向陽光展開，就像空間裡總有一位成員願意先伸出手把事情照顧好。',
      story: '有彼此輪流分擔日常大小事，家裡永遠都帶著一點太陽的溫度。'
    },
    {
      id: 'shared_lily', name: '香水白百合', latinName: 'Lilium \'Casa Blanca\'', flowerStyle: 'lily',
      accent: '#2f6146', stemDark: '#1e422f', leafColor: '#4a8564', leafLight: '#93c7a9',
      bloomColor: '#e6d8ad', petalDeep: '#b8a87f', petalOuter: '#ffffff', petalInner: '#faf5e6', centerColor: '#c76824',
      season: '共享限定・初夏芳華球根',
      language: '百年好合、純粹信任',
      intro: '六片外翻披針形純白花被片舒展優雅，淡綠花喉伸出六根帶紅褐丁字花藥的長蕊，是獻給同住夥伴最真誠的祝福。',
      story: '信任藏在每一次順手補貨、每一句體貼留言的小細節裡。'
    },
    {
      id: 'shared_iris', name: '晴空紫鳶尾', latinName: 'Iris germanica', flowerStyle: 'dragon_boat',
      accent: '#30614f', stemDark: '#1e4235', leafColor: '#4c8570', leafLight: '#94c4b2',
      bloomColor: '#6c68d6', petalDeep: '#3a3699', petalOuter: '#7e7ae3', petalInner: '#d8d6ff', centerColor: '#f2c138',
      season: '共享限定・暮春水岸鳶尾',
      language: '佳音傳遞、默契相通',
      intro: '三片直立旗瓣與三片反捲垂瓣構成如蝶翼般的藍紫花冠，垂瓣中央映著明亮金黃花鬍紋，寓意佳音相通。',
      story: '一句「我來處理」就能替對方省下一份掛念，這就是最棒的默契。'
    },
    {
      id: 'shared_tulip', name: '珊瑚鬱金香', latinName: 'Tulipa gesneriana', flowerStyle: 'tulip',
      accent: '#3a6950', stemDark: '#264736', leafColor: '#558c6f', leafLight: '#9cc7b0',
      bloomColor: '#e67863', petalDeep: '#ad4231', petalOuter: '#f28f7c', petalInner: '#ffddd6', centerColor: '#f5c747',
      season: '共享限定・仲春杯狀花',
      language: '體貼關懷、家的歸屬感',
      intro: '溫潤珊瑚粉橘的六瓣高腳杯花冠挺立在灰綠帶狀寬葉間，線條俐落柔和，為共同生活增添一抹暖亮色彩。',
      story: '一起把採買清單與期限顧好，日子就少了許多手忙腳亂。'
    },
    {
      id: 'shared_lavender', name: '晚風甜薰衣草', latinName: 'Lavandula angustifolia', flowerStyle: 'lavender',
      accent: '#466963', stemDark: '#2f4a45', leafColor: '#618a82', leafLight: '#a1c4bd',
      bloomColor: '#a368c9', petalDeep: '#6a368f', petalOuter: '#b37ad9', petalInner: '#ebd4fc', centerColor: '#f2cc5c',
      season: '共享限定・仲夏芳香花穗',
      language: '安神好眠、溫柔體諒',
      intro: '帶著柔和粉紫調的輪傘花穗直立舒展，散發舒緩草本氣息，願每位成員在忙碌一天後都能在空間裡安心放鬆。',
      story: '把瑣事交給清楚的清單，把輕鬆留給相處的時光。'
    },
    {
      id: 'shared_marigold', name: '琥珀金盞菊', latinName: 'Calendula officinalis', flowerStyle: 'marigold',
      accent: '#406939', stemDark: '#2a4725', leafColor: '#5b8c52', leafLight: '#a0c997',
      bloomColor: '#ed9124', petalDeep: '#b35a0c', petalOuter: '#f7aa3b', petalInner: '#ffe399', centerColor: '#8c400e',
      season: '共享限定・長花期暖陽花',
      language: '細心照料、生氣勃勃',
      intro: '數十片細密放射狀琥珀橘金舌狀花瓣圍繞著深褐花心，像一盞不滅的小暖燈，陪伴成員把每天的食材照顧妥當。',
      story: '一起珍惜每一份買回家的東西，讓生活既豐盛又不浪費。'
    },
    {
      id: 'shared_camellia', name: '雪白山茶花', latinName: 'Camellia japonica \'Alba Plena\'', flowerStyle: 'camellia',
      accent: '#28573c', stemDark: '#1a3d29', leafColor: '#3c7855', leafLight: '#82b898',
      bloomColor: '#d9ccb2', petalDeep: '#b0a287', petalOuter: '#ffffff', petalInner: '#f7f2e6', centerColor: '#f2bd38',
      season: '共享限定・冬春常綠芳木',
      language: '純粹心意、恆久陪伴',
      intro: '潔白無瑕的重瓣山茶在深綠油亮鋸齒葉片間靜靜綻放，花心閃著溫潤金蕊，典雅而耐看。',
      story: '長久的陪伴不在於轟轟烈烈，而在於每天安穩的彼此照顧。'
    },
    {
      id: 'shared_bellflower', name: '森林風鈴草', latinName: 'Campanula medium', flowerStyle: 'bellflower',
      accent: '#2f6652', stemDark: '#1e4738', leafColor: '#498a72', leafLight: '#92c9b4',
      bloomColor: '#769ee0', petalDeep: '#456db3', petalOuter: '#99bbf2', petalInner: '#e6f0ff', centerColor: '#f0c448',
      season: '共享限定・初夏林蔭鈴花',
      language: '溫柔提醒、清脆問候',
      intro: '花梗垂掛著外翻五尖星口的藍紫色鐘形大花鈴，微風輕拂時宛如替成員捎來一聲清脆柔和的問候。',
      story: '及時的一聲提醒，總能把快到期的小危機變成剛剛好的一餐。'
    },
    {
      id: 'shared_mimosa', name: '金絨合歡球', latinName: 'Acacia dealbata', flowerStyle: 'mimosa',
      accent: '#3e6954', stemDark: '#284738', leafColor: '#5b8f75', leafLight: '#a1ccb6',
      bloomColor: '#f5c736', petalDeep: '#c78f12', petalOuter: '#fce068', petalInner: '#fff8c4', centerColor: '#b5780b',
      season: '共享限定・早春感謝花木',
      language: '致謝、明亮與好心情',
      intro: '一簇簇毛茸茸的明黃色絨球頭狀花序點亮銀綠二回羽狀複葉，最適合向共同打理生活的家人朋友道一聲謝謝。',
      story: '別忘了偶爾在留言板點個愛心，讓對方的付出被看見。'
    },
    {
      id: 'shared_olive', name: '恆青橄欖花', latinName: 'Olea europaea', flowerStyle: 'olive',
      accent: '#4d6642', stemDark: '#384d30', leafColor: '#728f64', leafLight: '#bed1b2',
      bloomColor: '#d9ab43', petalDeep: '#ad8023', petalOuter: '#fcf2d4', petalInner: '#ebd075', centerColor: '#586e40',
      season: '共享限定・常綠和平樹',
      language: '和平安穩、長久共居',
      intro: '銀綠修長的橄欖葉間綴滿四瓣奶油星花與飽滿橄欖果實，象徵平靜、和諧且細水長流的共同生活。',
      story: '把日常的步調對齊，每一天都能過得安穩從容。'
    },
    {
      id: 'shared_cosmos', name: '晴粉波斯菊', latinName: 'Cosmos bipinnatus', flowerStyle: 'cosmos',
      accent: '#3d6e4a', stemDark: '#284d32', leafColor: '#589167', leafLight: '#9dcfa9',
      bloomColor: '#e37aa8', petalDeep: '#a84270', petalOuter: '#f29bc1', petalInner: '#ffe3ef', centerColor: '#f2bd33',
      season: '共享限定・秋日輕盈花卉',
      language: '輕鬆自在、和諧共處',
      intro: '細絲羽葉托起八片前端帶細緻三缺刻的粉嫩大波斯菊花冠，隨微風輕搖出自在節奏，提醒彼此在忙碌裡也要留點笑聲。',
      story: '家務與生活不必沉重，一起做就會變得輕鬆許多。'
    },
    {
      id: 'shared_rose', name: '蜜桃庭園玫瑰', latinName: 'Rosa hybrida', flowerStyle: 'valentine',
      accent: '#336143', stemDark: '#20422c', leafColor: '#4a825d', leafLight: '#8ec29f',
      bloomColor: '#e8836b', petalDeep: '#b34c37', petalOuter: '#f59f89', petalInner: '#ffe3db', centerColor: '#f5c764',
      season: '共享限定・古典重瓣庭園玫瑰',
      language: '珍視彼此、溫暖心意',
      intro: '如蜜桃奶霜般由花心向外層層旋開的古典重瓣玫瑰，花色溫柔不張揚，見證共同空間裡最暖心的陪伴。',
      story: '把最好的心意留給身邊一起生活的人，平凡日子也值得被溫柔對待。'
    }
  ];

  // 8 位花間小訪客（6 位常駐/偶遇 + 2 位稀有訪客；零過期與勤照料會提升稀有造訪機率）
  const VISITORS = [
    {
      id: 'honeybee', name: '採蜜小蜜蜂', rarity: 'common', rarityLabel: '常見訪客',
      bonusGrowth: true, timePref: 'morning',
      perch: { x: 74, y: 24 },
      greeting: '嗡嗡掠過花苞，幫植物完成了自然授粉，成長悄悄向前邁進一天。',
      intro: '勤快又溫和的花園小工匠，總在陽光柔和的早晨沿著花香尋來，輕停在枝梢採集花蜜並順手幫忙授粉。',
      unlockHint: '平時多幫植物澆水，早晨至午後經常會遇見它'
    },
    {
      id: 'ladybug', name: '七星小瓢蟲', rarity: 'common', rarityLabel: '常見訪客',
      bonusGrowth: false, timePref: 'any',
      perch: { x: 82, y: 58 },
      greeting: '在葉面巡邏了一圈，確認今天每一片葉子都乾淨健康。',
      intro: '身披鮮紅七星甲殼的葉間守護者，喜歡安靜停在剛灑過水的綠葉上曬太陽，象徵居家生活整齊無憂。',
      unlockHint: '澆水後留意葉片附近，常能發現它的身影'
    },
    {
      id: 'blue_butterfly', name: '琉璃小灰蝶', rarity: 'common', rarityLabel: '常見訪客',
      bonusGrowth: true, timePref: 'afternoon',
      perch: { x: 68, y: 18 },
      greeting: '展開泛著微藍光澤的翅膀停駐片刻，替你的植物多帶來一天生機。',
      intro: '翅面在側光下閃著溫潤琉璃藍的小型蝴蝶，飛行姿態輕盈從容，常於午後微風裡造訪盛開的花叢。',
      unlockHint: '午後打開期效管家時較容易與它不期而遇'
    },
    {
      id: 'white_eye', name: '枝頭綠繡眼', rarity: 'common', rarityLabel: '常見訪客',
      bonusGrowth: false, timePref: 'morning',
      perch: { x: 65, y: 24 },
      greeting: '在枝頭輕鳴兩聲向你道安，提醒今天也要把日子過得輕快。',
      intro: '眼周帶著一圈雪白絨環的嬌小鳴禽，愛在清晨造訪庭院花木，以清脆悅耳的叫聲喚醒寧靜的一天。',
      unlockHint: '清晨至上午時段打開應用程式特別容易遇見它'
    },
    {
      id: 'firefly', name: '暮色夏流螢', rarity: 'uncommon', rarityLabel: '偶遇訪客',
      bonusGrowth: false, timePref: 'evening',
      perch: { x: 66, y: 42 },
      greeting: '提著一盞微暖黃綠小燈繞著枝葉盤旋，陪你把今晚整理妥當。',
      intro: '只在潔淨靜謐環境裡現身的夜間小燈籠，柔和的微光不刺眼，像在提醒你放慢腳步、安心休息。',
      unlockHint: '傍晚或夜間打開期效管家時有機會遇見它'
    },
    {
      id: 'tree_frog', name: '翡翠小樹蛙', rarity: 'uncommon', rarityLabel: '偶遇訪客',
      bonusGrowth: false, timePref: 'any',
      perch: { x: 86, y: 66 },
      greeting: '趴在微濕葉梢眨了眨眼，很喜歡你剛剛澆下的清涼水珠。',
      intro: '通體透著溫潤青玉色的小樹蛙，對環境濕度與潔淨度特別敏感，只在被細心照料的植物旁落腳歇息。',
      unlockHint: '當日完成澆水後，有機會看到它停在葉片旁乘涼'
    },
    {
      id: 'luna_moth', name: '月神長尾蛾', rarity: 'rare', rarityLabel: '稀有訪客',
      bonusGrowth: true, timePref: 'evening',
      perch: { x: 70, y: 16 },
      greeting: '如淡綠絲綢般的長尾羽翼輕拂花梢，留下罕見的靜夜祝福，成長推進一天。',
      intro: '擁有夢幻淡青長尾雙翼的稀有夜行訪客，宛如月光織成的精靈，只造訪長期被溫柔照顧的潔淨花園。',
      unlockHint: '保持清單零過期並持續照料植物，機率大幅提升'
    },
    {
      id: 'golden_finch', name: '晨曦金絲雀', rarity: 'rare', rarityLabel: '稀有訪客',
      bonusGrowth: true, timePref: 'morning',
      perch: { x: 66, y: 20 },
      greeting: '金黃羽翼閃著柔和晨光，帶來整日好運並替植物額外增添一天成長。',
      intro: '極為珍貴的金色小雀，象徵物盡其用與井井有條的好運生活，總在清單清爽零過期時悄然降臨枝頭。',
      unlockHint: '清單維持零過期並定期照料物品與植物時特別容易來訪'
    }
  ];

  // 20 種常駐植物（皆對應真實學名與植物形態；14 天逐日變化）
  const REGULAR_SPECIES = [
    {
      id: 'eucalyptus', name: '銀葉尤加利', latinName: 'Eucalyptus cinerea',
      accent: '#3e6b5e', stemDark: '#2c4f45', leafColor: '#5f9486', leafLight: '#a9d1c6',
      bloomColor: '#e5aa3b', petalDeep: '#c7831a', petalOuter: '#f5cf73', petalInner: '#fff4cf', centerColor: '#a86410',
      season: '常綠喬木・春至初夏開花',
      language: '恩賜、寧靜與溫柔的守護',
      intro: '原生於大洋洲的銀葉尤加利，幼葉呈圓潤銀幣狀成對抱莖而生，表面覆有一層淡雅白霜。輕輕揉捻葉片會散發清冽舒緩的草本木質香氣，盛開時沒有傳統花瓣，而是由數十根細密金黃花絲放射綻成星芒狀花球。',
      story: '在繁忙的日常裡，它像一陣穿過窗縫的微風，提醒你先深呼吸，再不疾不徐地把生活整理妥當。',
      unlockHint: '持續照料常駐植物達第 14 天完整盛開即可收錄'
    },
    {
      id: 'chamomile', name: '黃金洋甘菊', latinName: 'Matricaria chamomilla',
      accent: '#427340', stemDark: '#2d542b', leafColor: '#5c9655', leafLight: '#a5d49a',
      bloomColor: '#eb9f1e', petalDeep: '#d4b87c', petalOuter: '#fffdf7', petalInner: '#f7ead0', centerColor: '#c9740c',
      season: '草本花卉・春末至盛夏開花',
      language: '逆境中的活力、安撫與平靜',
      intro: '洋甘菊有著纖細如羽的翠綠裂葉，頂端托起高高隆起的金黃圓頂花盤與一圈純白舌狀花瓣。名字在古希臘語中意為「大地上的蘋果」，乾燥後常被沖泡成溫潤安神的花草茶，越是歷經風吹日曬越能綻放清甜香氣。',
      story: '即使今天有些疲憊，也願這朵像小小太陽般的白菊，替你留住傍晚茶杯裡的一點溫熱與平靜。',
      unlockHint: '持續照料常駐植物達第 14 天完整盛開即可收錄'
    },
    {
      id: 'olive', name: '地中海橄欖枝', latinName: 'Olea europaea',
      accent: '#4e6642', stemDark: '#3c4d32', leafColor: '#738f65', leafLight: '#bfd1b2',
      bloomColor: '#d4a33b', petalDeep: '#b08223', petalOuter: '#fcf2d4', petalInner: '#e6c160', centerColor: '#586e40',
      season: '常綠木本・初夏開花、秋日結果',
      language: '和平、安穩與長久陪伴',
      intro: '地中海沿岸的長壽之樹，修長披針形葉片正面沉穩深綠、背面泛著柔和銀灰光澤，在陽光下隨風翻湧出細碎銀波。初夏時枝梢會抽出輕盈花序，綻出淡奶油色四瓣小星花，隨後結出飽滿圓潤的青綠果實。',
      story: '真正踏實的生活從不喧嘩，就像橄欖枝歷經四季依舊常青，把平凡的每一天都過成安穩的陪伴。',
      unlockHint: '持續照料常駐植物達第 14 天完整盛開即可收錄'
    },
    {
      id: 'lavender', name: '普羅旺斯薰衣草', latinName: 'Lavandula angustifolia',
      accent: '#456e64', stemDark: '#2f524a', leafColor: '#618c81', leafLight: '#a0c4ba',
      bloomColor: '#7f57c4', petalDeep: '#4c2c8a', petalOuter: '#8d64d4', petalInner: '#d4bffa', centerColor: '#f0c85a',
      season: '芳草灌木・仲夏盛開',
      language: '等待的愛、沉靜與舒心好眠',
      intro: '成叢直立的藍綠色纖細花莖向天空舒展，頂端由下而上層層疊疊開出深紫、丁香紫交織的雙唇小花穗。花萼與花瓣富含柔和芳香精油，古羅馬人便習慣將它投入浴水與衣櫥中，為日常染上潔淨寧靜的氣息。',
      story: '把心事輕輕安放好，讓這束帶著仲夏晚風香氣的紫色花穗，陪你迎接每一個安穩入睡的夜晚。',
      unlockHint: '持續照料常駐植物達第 14 天完整盛開即可收錄'
    },
    {
      id: 'lily_valley', name: '山谷鈴蘭', latinName: 'Convallaria majalis',
      accent: '#2e6b4a', stemDark: '#1f4d34', leafColor: '#478f66', leafLight: '#97d4ae',
      bloomColor: '#d9b562', petalDeep: '#b8aa8c', petalOuter: '#ffffff', petalInner: '#f7f0de', centerColor: '#e6a62e',
      season: '林蔭草本・仲春至初夏開花',
      language: '幸福歸來、純淨與悄悄降臨的好消息',
      intro: '生長在清涼林蔭與微濕山谷間的鈴蘭，兩片寬闊而帶有細緻平行脈的翠綠大葉溫柔包覆著弓形花梗。花梗一側垂掛著數朵瓷白色小鐘形花鈴，花緣微向外翻捲如蕾絲，微風吹過彷彿能聽見輕柔細碎的鈴聲。',
      story: '在歐洲傳統裡，送出一束鈴蘭代表祝願對方迎來好運；願生活裡細小卻確切的好消息，也正悄悄向你走來。',
      unlockHint: '持續照料常駐植物達第 14 天完整盛開即可收錄'
    },
    {
      id: 'camellia', name: '緋紅山茶', latinName: 'Camellia japonica',
      accent: '#2a573e', stemDark: '#1c3d2b', leafColor: '#3d7856', leafLight: '#84ba99',
      bloomColor: '#d43b52', petalDeep: '#8f172b', petalOuter: '#d93d54', petalInner: '#f9b4bf', centerColor: '#f5be36',
      season: '常綠灌木・冬末至早春盛開',
      language: '謙遜、真摯與恆久不變的心意',
      intro: '山茶擁有油亮厚實、邊緣帶著細密鋸齒的深翠葉片，在百花尚未甦醒的微寒時節悄然綻放。層層重疊的緋紅與柔粉花瓣如絲緞般緊密簇擁著中央金黃花蕊，謝落時整朵完整飄落，姿態始終端莊從容。',
      story: '不急著在喧鬧的季節爭艷，只在自己的步調裡慢慢把每一片花瓣長好，這正是照顧日子的最好模樣。',
      unlockHint: '持續照料常駐植物達第 14 天完整盛開即可收錄'
    },
    {
      id: 'hydrangea', name: '霧藍繡球花', latinName: 'Hydrangea macrophylla', flowerStyle: 'hydrangea',
      accent: '#355f5c', stemDark: '#234240', leafColor: '#4f857e', leafLight: '#97c9c2',
      bloomColor: '#5c91d6', petalDeep: '#2e5999', petalOuter: '#77a9eb', petalInner: '#e0eeff', centerColor: '#f2d374',
      season: '落葉灌木・初夏梅雨季盛開',
      language: '希望、團聚與溫柔的理解',
      intro: '由數十片四瓣霧藍與淺紫萼片密密簇擁成的圓潤花球，花色會隨土壤酸鹼度微妙變化，在微濕初夏裡顯得格外清透寧靜。',
      story: '再細碎的心意，只要一片片溫柔地聚在一起，也能撐起一整片澄澈的好天氣。',
      unlockHint: '持續照料常駐植物達第 14 天完整盛開即可收錄'
    },
    {
      id: 'freesia', name: '奶油小蒼蘭', latinName: 'Freesia × hybrida', flowerStyle: 'freesia',
      accent: '#3e6e48', stemDark: '#294d31', leafColor: '#5c9466', leafLight: '#a6d4ad',
      bloomColor: '#ebb93b', petalDeep: '#bf8517', petalOuter: '#fae078', petalInner: '#fff8db', centerColor: '#d98a18',
      season: '球根花卉・早春至仲春開花',
      language: '純真、清朗與不張揚的喜悅',
      intro: '纖細柔韌的花梗呈優雅弧度彎折，沿著單側排開一串奶油鵝黃色六裂漏斗小花，散發如柑橘混合蜂蜜般的清甜幽香。',
      story: '願今天也有一縷像小蒼蘭般清爽的香氣，替平凡的早晨揭開輕快的序幕。',
      unlockHint: '持續照料常駐植物達第 14 天完整盛開即可收錄'
    },
    {
      id: 'forget_me_not', name: '晴空勿忘我', latinName: 'Myosotis sylvatica', flowerStyle: 'forget_me_not',
      accent: '#3b6659', stemDark: '#26473d', leafColor: '#578c7c', leafLight: '#9cc9bb',
      bloomColor: '#5499e0', petalDeep: '#2b61a3', petalOuter: '#6db0f2', petalInner: '#d9edff', centerColor: '#f7ca3e',
      season: '草本花卉・春末至初夏綻放',
      language: '真摯的惦記、長久情誼與不忘初心',
      intro: '細密叢生的柔軟綠葉間綻出無數玲瓏五圓瓣天藍色小花，花心鑲著一圈醒目金黃花眼，宛如把晴朗天空的碎片灑落枝頭。',
      story: '把重要的小事與在意的人都輕輕記在心上，日子就會始終有溫柔的座標。',
      unlockHint: '持續照料常駐植物達第 14 天完整盛開即可收錄'
    },
    {
      id: 'peony', name: '晨露粉芍藥', latinName: 'Paeonia lactiflora', flowerStyle: 'peony',
      accent: '#376146', stemDark: '#23422f', leafColor: '#518563', leafLight: '#98c7a8',
      bloomColor: '#e37490', petalDeep: '#a63856', petalOuter: '#f089a3', petalInner: '#ffe0e8', centerColor: '#f5c747',
      season: '宿根花卉・晚春至初夏盛開',
      language: '富足、溫婉與誠摯的祝福',
      intro: '層層波浪如柔霧絲綢般的粉嫩重瓣在晨露中緩緩舒展，花心托起金黃羽狀花蕊，古來便有「五月花神」的美稱。',
      story: '好好善待自己的日常與起居，本身就是最豐盛而踏實的幸福。',
      unlockHint: '持續照料常駐植物達第 14 天完整盛開即可收錄'
    },
    {
      id: 'tulip', name: '杏桃鬱金香', latinName: 'Tulipa gesneriana', flowerStyle: 'tulip',
      accent: '#3d6b52', stemDark: '#284a38', leafColor: '#5a8f72', leafLight: '#a0ccb3',
      bloomColor: '#e8825a', petalDeep: '#b84b28', petalOuter: '#f59971', petalInner: '#ffe0cc', centerColor: '#f5c447',
      season: '球根花卉・仲春盛開',
      language: '體貼、溫暖的愛與嶄新希望',
      intro: '修長飽滿的灰綠寬葉穩穩托起直立花莖，頂端六片厚實花瓣合攏成溫潤高腳杯形，由杏桃橘向花緣漸層暈染出柔光。',
      story: '像鬱金香隨著日光開合一般，白天認真生活，夜晚就安心收起疲憊好好休息。',
      unlockHint: '持續照料常駐植物達第 14 天完整盛開即可收錄'
    },
    {
      id: 'jasmine', name: '夜香白茉莉', latinName: 'Jasminum sambac', flowerStyle: 'jasmine',
      accent: '#2c5e3f', stemDark: '#1c402a', leafColor: '#43825a', leafLight: '#8cc49f',
      bloomColor: '#e3d5a8', petalDeep: '#b8aa82', petalOuter: '#ffffff', petalInner: '#faf6e8', centerColor: '#e6b83c',
      season: '常綠灌木・夏至初秋綻放',
      language: '純潔、親切與質樸的芬芳',
      intro: '油亮深翠的對生橢圓葉片間，每逢夏夜便綻出潔白蠟質的微旋風車狀重瓣小花，清雅甜潤的香氣在微風裡久久不散。',
      story: '不必刻意張揚，只要保持內心的清澈與自在，自然能把日子過得芬芳。',
      unlockHint: '持續照料常駐植物達第 14 天完整盛開即可收錄'
    },
    {
      id: 'marigold', name: '暖陽金盞花', latinName: 'Calendula officinalis', flowerStyle: 'marigold',
      accent: '#426b39', stemDark: '#2c4a25', leafColor: '#5e8f52', leafLight: '#a3cc97',
      bloomColor: '#eb891c', petalDeep: '#b35309', petalOuter: '#f7a431', petalInner: '#ffde8a', centerColor: '#8c3c0c',
      season: '草本花卉・春至深秋長花期',
      language: '療癒、守護與源源不絕的朝氣',
      intro: '數十片密集放射狀橘金細長舌瓣層層鋪展於深褐花心周圍，如一團溫暖明亮的小太陽，自古常被製成舒緩護膚的花草油與溫熱花茶。',
      story: '把一點點明朗的暖意收進日常裡，陰雨天也能替自己點亮好心情。',
      unlockHint: '持續照料常駐植物達第 14 天完整盛開即可收錄'
    },
    {
      id: 'wisteria', name: '暮色紫藤', latinName: 'Wisteria sinensis', flowerStyle: 'wisteria',
      accent: '#475e4d', stemDark: '#2e4033', leafColor: '#62826b', leafLight: '#a6c4ad',
      bloomColor: '#906fd9', petalDeep: '#56399e', petalOuter: '#a382eb', petalInner: '#e6d9ff', centerColor: '#f5d264',
      season: '木質藤本・暮春垂簾盛開',
      language: '依戀、溫柔守候與長久陪伴',
      intro: '一串串由深紫漸層至淡丁香色的蝶形總狀花序如瀑布般輕盈垂掛，隨晚春微風搖曳出如夢似幻的淡雅紫霧。',
      story: '時間會把細水長流的照顧釀成最安心的風景，陪你走過每一個季節。',
      unlockHint: '持續照料常駐植物達第 14 天完整盛開即可收錄'
    },
    {
      id: 'cosmos', name: '秋風波斯菊', latinName: 'Cosmos bipinnatus', flowerStyle: 'cosmos',
      accent: '#3e6e4a', stemDark: '#294d32', leafColor: '#599166', leafLight: '#9ecfa8',
      bloomColor: '#d95b96', petalDeep: '#992a5e', petalOuter: '#eb75ad', petalInner: '#ffd6ea', centerColor: '#f0b82e',
      season: '草本花卉・秋日迎風搖曳',
      language: '自由、和諧與少女般的純真',
      intro: '細如羽絲的翠綠葉叢上擎起八片平展洋紅絲瓣，每片花緣皆帶著波斯菊獨有的細緻三缺刻，在秋風裡始終從容起舞。',
      story: '偶爾放開緊繃的念頭，像秋風裡的波斯菊一樣輕盈自在地面對生活。',
      unlockHint: '持續照料常駐植物達第 14 天完整盛開即可收錄'
    },
    {
      id: 'mimosa', name: '絨球銀合歡', latinName: 'Acacia dealbata', flowerStyle: 'mimosa',
      accent: '#3f6956', stemDark: '#29473a', leafColor: '#5c8f78', leafLight: '#a2ccb8',
      bloomColor: '#f2c12e', petalDeep: '#c78c10', petalOuter: '#fad452', petalInner: '#fff5b8', centerColor: '#b57609',
      season: '常綠喬木・冬末早春盛開',
      language: '感謝、明朗與早春的溫柔信使',
      intro: '銀綠色細密二回羽葉間綴滿一顆顆毛茸茸的明黃色圓球花序，在寒意剛退的早春裡綻放出宛如陽光凝結而成的溫暖色彩。',
      story: '在歐洲它是傳遞感謝的花朵；今天也別忘了謝謝認真過生活的自己。',
      unlockHint: '持續照料常駐植物達第 14 天完整盛開即可收錄'
    },
    {
      id: 'magnolia', name: '白玉木蘭', latinName: 'Magnolia denudata', flowerStyle: 'magnolia',
      accent: '#544a42', stemDark: '#38302a', leafColor: '#64855c', leafLight: '#a6c49d',
      bloomColor: '#d998a4', petalDeep: '#a65c6b', petalOuter: '#fcf5ed', petalInner: '#ffffff', centerColor: '#e8b648',
      season: '落葉喬木・早春先花後葉',
      language: '高潔、真摯與從容不迫',
      intro: '古雅微曲的褐色枝梢上，九片寬厚匙狀如白玉雕琢的花被片合攏成高潔杯形，基部帶著極淡藕粉暈染，散發清遠幽香。',
      story: '不疾不徐地把生活整理成喜歡的模樣，本身就是一種優雅的力量。',
      unlockHint: '持續照料常駐植物達第 14 天完整盛開即可收錄'
    },
    {
      id: 'iris', name: '湛藍鳶尾', latinName: 'Iris germanica', flowerStyle: 'dragon_boat',
      accent: '#2e634c', stemDark: '#1d4534', leafColor: '#48876b', leafLight: '#90c4ab',
      bloomColor: '#4468c7', petalDeep: '#223b87', petalOuter: '#577ce0', petalInner: '#d4e0ff', centerColor: '#f2be38',
      season: '宿根花卉・暮春至初夏開花',
      language: '好消息、信任與彩虹般的約定',
      intro: '挺拔如劍的翠綠葉片間綻出三片直立旗瓣與三片反捲垂瓣，垂瓣中央烙著明亮金黃花鬍紋，色彩深邃而充滿生機。',
      story: '在希臘神話裡它是傳遞佳音的彩虹使者，願你今天也收到一件好消息。',
      unlockHint: '持續照料常駐植物達第 14 天完整盛開即可收錄'
    },
    {
      id: 'poppy', name: '珊瑚虞美人', latinName: 'Papaver rhoeas', flowerStyle: 'poppy',
      accent: '#3c6b4b', stemDark: '#274a32', leafColor: '#568f68', leafLight: '#9cc9a9',
      bloomColor: '#e3564b', petalDeep: '#9e261f', petalOuter: '#f26d63', petalInner: '#ffc4bd', centerColor: '#2c1e26',
      season: '草本花卉・暮春迎風盛開',
      language: '安撫、輕柔與珍惜當下',
      intro: '四片薄如蟬翼且帶著自然細褶的珊瑚紅花瓣在陽光下近乎半透明，基部點綴經典深墨紫斑塊與中央淺綠肋紋蒴果，微風拂過便如彩蝶翩躚。',
      story: '生活裡最動人的片刻往往輕巧而短暫，好好感受此刻就是最好的收藏。',
      unlockHint: '持續照料常駐植物達第 14 天完整盛開即可收錄'
    },
    {
      id: 'hibiscus', name: '晚霞扶桑花', latinName: 'Hibiscus rosa-sinensis', flowerStyle: 'hibiscus',
      accent: '#2f6342', stemDark: '#1e452c', leafColor: '#48875e', leafLight: '#91c4a2',
      bloomColor: '#e85d75', petalDeep: '#a6263e', petalOuter: '#f5768b', petalInner: '#ffd4dc', centerColor: '#f5c73d',
      season: '常綠灌木・夏日熱情綻放',
      language: '熱情、新鮮感與每一天的重新開始',
      intro: '油亮鋸齒綠葉襯托著五片寬闊波浪狀粉紅大花瓣，花心伸出扶桑獨有的長型雄蕊柱與五裂紅柱頭，每天清晨都會開出嶄新的一朵。',
      story: '昨天已經翻頁，今天又是一朵全新綻放的日子，帶著好奇心往前走吧。',
      unlockHint: '持續照料常駐植物達第 14 天完整盛開即可收錄'
    }
  ];

  // 2025-2040 農曆主要傳統節日國曆對照表
  const LUNAR_TABLE = {
    2025: { eve: '2025-01-28', cny: '2025-01-29', cnyEnd: '2025-02-02', lantern: '2025-02-12', dragon: '2025-05-31', qixi: '2025-08-29', midAutumn: '2025-10-06', qingming: '2025-04-04', solstice: '2025-12-21' },
    2026: { eve: '2026-02-16', cny: '2026-02-17', cnyEnd: '2026-02-21', lantern: '2026-03-03', dragon: '2026-06-19', qixi: '2026-08-19', midAutumn: '2026-09-25', qingming: '2026-04-05', solstice: '2026-12-22' },
    2027: { eve: '2027-02-05', cny: '2027-02-06', cnyEnd: '2027-02-10', lantern: '2027-02-20', dragon: '2027-06-09', qixi: '2027-08-08', midAutumn: '2027-09-15', qingming: '2027-04-05', solstice: '2027-12-22' },
    2028: { eve: '2028-01-25', cny: '2028-01-26', cnyEnd: '2028-01-30', lantern: '2028-02-09', dragon: '2028-05-28', qixi: '2028-08-26', midAutumn: '2028-10-03', qingming: '2028-04-04', solstice: '2028-12-21' },
    2029: { eve: '2029-02-12', cny: '2029-02-13', cnyEnd: '2029-02-17', lantern: '2029-02-27', dragon: '2029-06-16', qixi: '2029-08-16', midAutumn: '2029-09-22', qingming: '2029-04-04', solstice: '2029-12-21' },
    2030: { eve: '2030-02-02', cny: '2030-02-03', cnyEnd: '2030-02-07', lantern: '2030-02-17', dragon: '2030-06-05', qixi: '2030-08-05', midAutumn: '2030-09-12', qingming: '2030-04-05', solstice: '2030-12-22' },
    2031: { eve: '2031-01-22', cny: '2031-01-23', cnyEnd: '2031-01-27', lantern: '2031-02-06', dragon: '2031-06-24', qixi: '2031-08-24', midAutumn: '2031-10-01', qingming: '2031-04-05', solstice: '2031-12-22' },
    2032: { eve: '2032-02-10', cny: '2032-02-11', cnyEnd: '2032-02-15', lantern: '2032-02-25', dragon: '2032-06-12', qixi: '2032-08-12', midAutumn: '2032-09-19', qingming: '2032-04-04', solstice: '2032-12-21' },
    2033: { eve: '2033-01-30', cny: '2033-01-31', cnyEnd: '2033-02-04', lantern: '2033-02-14', dragon: '2033-06-01', qixi: '2033-08-01', midAutumn: '2033-09-08', qingming: '2033-04-04', solstice: '2033-12-21' },
    2034: { eve: '2034-02-18', cny: '2034-02-19', cnyEnd: '2034-02-23', lantern: '2034-03-05', dragon: '2034-06-20', qixi: '2034-08-20', midAutumn: '2034-09-27', qingming: '2034-04-05', solstice: '2034-12-22' },
    2035: { eve: '2035-02-07', cny: '2035-02-08', cnyEnd: '2035-02-12', lantern: '2035-02-22', dragon: '2035-06-10', qixi: '2035-08-10', midAutumn: '2035-09-16', qingming: '2035-04-05', solstice: '2035-12-22' },
    2036: { eve: '2036-01-27', cny: '2036-01-28', cnyEnd: '2036-02-01', lantern: '2036-02-11', dragon: '2036-05-30', qixi: '2036-08-28', midAutumn: '2036-10-04', qingming: '2036-04-04', solstice: '2036-12-21' },
    2037: { eve: '2037-02-14', cny: '2037-02-15', cnyEnd: '2037-02-19', lantern: '2037-03-01', dragon: '2037-06-18', qixi: '2037-08-17', midAutumn: '2037-09-24', qingming: '2037-04-04', solstice: '2037-12-21' },
    2038: { eve: '2038-02-03', cny: '2038-02-04', cnyEnd: '2038-02-08', lantern: '2038-02-18', dragon: '2038-06-07', qixi: '2038-08-07', midAutumn: '2038-09-13', qingming: '2038-04-05', solstice: '2038-12-22' },
    2039: { eve: '2039-01-23', cny: '2039-01-24', cnyEnd: '2039-01-28', lantern: '2039-02-07', dragon: '2039-06-26', qixi: '2039-08-25', midAutumn: '2039-10-02', qingming: '2039-04-05', solstice: '2039-12-22' },
    2040: { eve: '2040-02-11', cny: '2040-02-12', cnyEnd: '2040-02-16', lantern: '2040-02-26', dragon: '2040-06-14', qixi: '2040-08-14', midAutumn: '2040-09-21', qingming: '2040-04-04', solstice: '2040-12-21' }
  };

  // 12 種節日植物專屬色票與詳盡花語介紹
  const HOLIDAY_CATALOG = {
    new_year: {
      id: 'new_year', name: '元旦', plantName: '金蕊迎春花', latinName: 'Jasminum nudiflorum', effect: 'starlight',
      accent: '#3e7346', stemDark: '#295230', leafColor: '#5a9460', leafLight: '#a6d4a2',
      bloomColor: '#f0b21a', petalDeep: '#c77c0c', petalOuter: '#facb38', petalInner: '#fff09c', centerColor: '#b86209',
      season: '元旦限定・初春先驅灌木',
      language: '希望、新始與迎向光明',
      intro: '迎春花因在寒意未退的歲首率先綻放而得名，細長柔韌的翠綠拱枝在葉片尚未完全展開前，便綴滿六瓣明黃小花。明朗清澈的鵝黃花色在冬日裡格外醒目，宛如替新的一年點亮第一串溫暖光點。',
      story: '翻開全新一頁的日子不需要急著完美，只要帶著一點點明朗與期待，就能安穩往前走。',
      dayText: '今天是元旦，願新的一年日子安穩從容。',
      afterglowText: '新年隔日，金蕊迎春花依然留著初年的暖意。',
      unlockHint: '於元旦（1 月 1 日）節日盛開期間開啟即可解鎖'
    },
    spring_festival: {
      id: 'spring_festival', name: '春節', plantName: '朱砂寒梅', latinName: 'Prunus mume', effect: 'lanterns',
      accent: '#573c37', stemDark: '#3b2622', leafColor: '#7a524a', leafLight: '#b58a80',
      bloomColor: '#d4323c', petalDeep: '#8c141d', petalOuter: '#d6333f', petalInner: '#fa9ca3', centerColor: '#f5c73d',
      season: '農曆春節限定・歲寒三友之首',
      language: '堅韌、喜慶與歲歲平安',
      intro: '朱砂寒梅枝幹蒼勁曲折如水墨線條，冬末新春時不畏霜雪，沿著深褐古枝迸出飽滿圓潤的朱紅花苞與重瓣五出梅花。花心放射出纖細金蕊，幽香清遠而不膩，自古被視為迎新納福的吉祥象徵。',
      story: '願新歲的每一扇窗前都有燈火與笑聲，也願你像寒梅一樣溫潤而堅韌，歲歲皆平安。',
      dayText: '今天是農曆春節，願新歲平安順遂、家常皆暖。',
      afterglowText: '新春餘韻未散，朱砂寒梅仍靜靜綻放。',
      unlockHint: '於農曆春節（除夕至初五）盛開期間開啟即可解鎖'
    },
    lantern_festival: {
      id: 'lantern_festival', name: '元宵節', plantName: '絳珠燈籠花', latinName: 'Fuchsia hybrida', effect: 'lanterns',
      accent: '#3c6e4c', stemDark: '#264d33', leafColor: '#568f68', leafLight: '#9bc9a9',
      bloomColor: '#de4d2f', petalDeep: '#912312', petalOuter: '#eb5938', petalInner: '#9e3e7a', centerColor: '#f7bc3e',
      season: '元宵節限定・垂枝雙色花木',
      language: '團圓、明亮與溫柔指引',
      intro: '絳珠燈籠花（倒掛金鐘）擁有極富戲劇感的雙層花型：上方朱紅外萼如飛簷般輕盈反捲，下方垂掛著紫紅褶裙般的花冠與纖長金蕊，宛如一盞盞在枝頭隨風輕晃的玲瓏宮燈。',
      story: '元宵是一年裡第一輪圓月，願這盞垂掛在日常裡的溫暖小燈，為接下來的日子照亮好方向。',
      dayText: '今天是元宵節，月圓燈暖，為新春畫下圓滿句點。',
      afterglowText: '元宵隔日，絳珠燈籠花仍留著微暖的燈火氣息。',
      unlockHint: '於元宵節（農曆正月十五）盛開期間開啟即可解鎖'
    },
    valentine: {
      id: 'valentine', name: '西洋情人節', plantName: '絲絨紅玫瑰', latinName: 'Rosa hybrida', effect: 'petals',
      accent: '#336142', stemDark: '#20422b', leafColor: '#48825b', leafLight: '#8bc29d',
      bloomColor: '#c92a46', petalDeep: '#780e22', petalOuter: '#c4233f', petalInner: '#f799aa', centerColor: '#f5c66c',
      season: '西洋情人節限定・經典重瓣玫瑰',
      language: '熱愛、珍視與銘記於心',
      intro: '絲絨紅玫瑰以層疊旋捲的厚實花瓣聞名，由深邃酒紅的花心向外暈染成飽滿緋紅與柔粉邊緣，搭配帶細鋸齒的深綠羽狀複葉與細膩花萼，展現濃郁而經典的古典芳華。',
      story: '愛不只存在於盛大的承諾裡，也藏在記得彼此喜歡什麼、替彼此多留一份心意的日常小事之中。',
      dayText: '今天是西洋情人節，別忘了把溫柔留給在意的人與自己。',
      afterglowText: '情人節過後，絲絨紅玫瑰仍靜靜留著餘香。',
      unlockHint: '於西洋情人節（2 月 14 日）盛開期間開啟即可解鎖'
    },
    qingming: {
      id: 'qingming', name: '清明節', plantName: '染井吉野櫻', latinName: 'Prunus × yedoensis', effect: 'petals',
      accent: '#5e423d', stemDark: '#422c28', leafColor: '#698c58', leafLight: '#a9c997',
      bloomColor: '#eb94a8', petalDeep: '#c75271', petalOuter: '#f7c1cf', petalInner: '#fff2f6', centerColor: '#c9496b',
      season: '清明節限定・暮春落葉喬木',
      language: '思念、珍惜當下與春日的純粹',
      intro: '染井吉野櫻初開時呈淡雅櫻粉，完全盛放時漸轉近乎純白，五片花瓣前端帶著櫻花獨有的柔和微缺口。成簇綻放於古雅褐枝之上，隨清明春風化作翩翩落櫻，短暫卻令人難忘。',
      story: '春風拂過時想起曾經陪伴我們的人與時光，也提醒自己好好珍惜此刻身邊的一切。',
      dayText: '今天是清明節，春風清朗，記得多照料身心。',
      afterglowText: '清明過後，染井吉野櫻花瓣隨風輕輕飄落。',
      unlockHint: '於清明節（4 月 4–5 日）盛開期間開啟即可解鎖'
    },
    mothers_day: {
      id: 'mothers_day', name: '母親節', plantName: '珊瑚康乃馨', latinName: 'Dianthus caryophyllus', effect: 'petals',
      accent: '#417063', stemDark: '#2c5247', leafColor: '#609687', leafLight: '#a3cfc3',
      bloomColor: '#db5368', petalDeep: '#9e263a', petalOuter: '#e35d73', petalInner: '#fcc4cd', centerColor: '#fae2c8',
      season: '母親節限定・重瓣石竹科花卉',
      language: '感恩、包容與無盡的母愛',
      intro: '康乃馨細長帶節的粉綠花莖上，綻開一朵朵邊緣呈細密鋸齒波浪的重瓣花球，如手工摺疊的珊瑚粉蕾絲般蓬鬆柔軟。花期持久且散發淡淡丁香辛甜氣息，是致敬溫柔守護的經典花朵。',
      story: '謝謝那些總是在身後默默替我們打點三餐、掛念冷暖的人，也記得把一聲感謝說出口。',
      dayText: '今天是母親節，向照顧生活的每一份心意致謝。',
      afterglowText: '母親節過後，珊瑚康乃馨仍輕輕留住昨日的溫暖。',
      unlockHint: '於母親節（5 月第二個週日）盛開期間開啟即可解鎖'
    },
    dragon_boat: {
      id: 'dragon_boat', name: '端午節', plantName: '翠影菖蒲', latinName: 'Iris ensata', effect: 'mist',
      accent: '#2f6649', stemDark: '#1e4732', leafColor: '#4c8c69', leafLight: '#93c7a9',
      bloomColor: '#565cc2', petalDeep: '#2e3387', petalOuter: '#5b61c9', petalInner: '#babff7', centerColor: '#f0b82e',
      season: '端午節限定・水岸清香宿根草本',
      language: '驅邪納福、安康與清朗自在',
      intro: '仲夏水岸與門楣間不可或缺的端午花草，筆直如寶劍般的挺拔翠葉直指天際，花莖頂端綻出藍紫與靛青交織的優雅六瓣鳶尾花型，垂瓣中央烙印著一抹明亮金黃脈紋，清麗脫俗。',
      story: '門前懸一束清香草葉，願盛夏濕熱裡的煩躁隨清風散去，只留身心的安康與自在。',
      dayText: '今天是端午節，艾草清香，願仲夏安康無憂。',
      afterglowText: '端午隔日，翠影菖蒲仍散發著淡雅清氣。',
      unlockHint: '於端午節（農曆五月初五）盛開期間開啟即可解鎖'
    },
    fathers_day: {
      id: 'fathers_day', name: '父親節', plantName: '烈陽向日葵', latinName: 'Helianthus annuus', effect: 'sunbeams',
      accent: '#3c6e3a', stemDark: '#284d27', leafColor: '#579152', leafLight: '#9bc995',
      bloomColor: '#eda218', petalDeep: '#bf680a', petalOuter: '#fac425', petalInner: '#e88215', centerColor: '#4f2f19',
      season: '父親節限定・盛夏向陽花卉',
      language: '信念、沈默的愛與穩妥的依靠',
      intro: '厚實挺立的粗壯花莖與寬大心形綠葉，穩穩托起由數十片金黃與橘金舌狀花瓣環繞的深褐花盤。花盤內無數細小管狀花呈黃金螺旋排列，朝陽而生，展現毫不動搖的溫暖力量。',
      story: '有些愛很少掛在嘴邊，卻像夏日裡始終朝著陽光站直的向日葵，成為背後最安穩的依靠。',
      dayText: '今天是父親節，願日常裡有穩妥的依靠與笑聲。',
      afterglowText: '父親節過後，烈陽向日葵依舊面向柔和的陽光。',
      unlockHint: '於父親節（8 月 8 日）盛開期間開啟即可解鎖'
    },
    qixi: {
      id: 'qixi', name: '七夕', plantName: '星語紫桔梗', latinName: 'Platycodon grandiflorus', effect: 'starlight',
      accent: '#3a6b63', stemDark: '#264d47', leafColor: '#568c83', leafLight: '#9ac7bf',
      bloomColor: '#5e68cf', petalDeep: '#323a94', petalOuter: '#616bd4', petalInner: '#ccd1ff', centerColor: '#f7dc74',
      season: '七夕限定・夏夜星形花卉',
      language: '永恆的愛、真誠與星夜之約',
      intro: '紫桔梗尚未綻放時，花苞鼓脹圓潤宛如迷你紙氣球；待夜風輕拂便舒展為俐落的五角星藍紫色花冠，花瓣上刻畫著清澈放射紋路與星光金蕊，像將夏夜銀河收入掌心。',
      story: '抬頭仰望星空的時候，別忘了身邊最真誠的陪伴，本身就是時間裡最珍貴的約定。',
      dayText: '今天是七夕，抬頭看看夏夜，也珍惜身邊的日常。',
      afterglowText: '七夕過後，星語紫桔梗仍留著夏夜的微光。',
      unlockHint: '於七夕（農曆七月初七）盛開期間開啟即可解鎖'
    },
    mid_autumn: {
      id: 'mid_autumn', name: '中秋節', plantName: '八月金桂', latinName: 'Osmanthus fragrans', effect: 'moonlight',
      accent: '#315e41', stemDark: '#20422c', leafColor: '#4a805d', leafLight: '#8cbd9e',
      bloomColor: '#eb9e1c', petalDeep: '#b8620c', petalOuter: '#f7bd34', petalInner: '#ffea9c', centerColor: '#bd5e0d',
      season: '中秋節限定・仲秋常綠芳木',
      language: '團圓、芬芳與收穫的喜悅',
      intro: '八月金桂在革質深綠葉腋間密密簇生無數細緻金黃四瓣小花，單朵玲瓏如碎金，聚集成團卻燦若秋日暖陽。微涼秋風裡，醇厚甜潤的桂花香往往未見其花先聞其香，最襯中秋圓月。',
      story: '月色清亮、茶湯溫熱，願每一次團聚與遠方的問候，都能像秋夜裡的桂花香般久久留存。',
      dayText: '今天是中秋節，月色正好，願團圓安穩。',
      afterglowText: '中秋過後，八月金桂仍靜靜飄著淡淡桂花香。',
      unlockHint: '於中秋節（農曆八月十五）盛開期間開啟即可解鎖'
    },
    halloween: {
      id: 'halloween', name: '萬聖節', plantName: '秋夜南瓜花藤', latinName: 'Cucurbita pepo', effect: 'lanterns',
      accent: '#40693a', stemDark: '#2b4a27', leafColor: '#5c8a54', leafLight: '#9ec493',
      bloomColor: '#e66f1e', petalDeep: '#9e3b0c', petalOuter: '#f07c26', petalInner: '#ffcf6b', centerColor: '#9c360e',
      season: '萬聖節限定・深秋攀緣藤本',
      language: '豐收、趣味與秋夜的奇想',
      intro: '活潑靈動的藤蔓帶著螺旋捲鬚攀爬舒展，寬大葉片間盛開著五裂星形橘金大喇叭花，花色濃烈如秋日篝火，根部更悄悄結出一顆圓滾滾帶稜紋的秋夜小南瓜，既充滿豐收生機又帶著童趣。',
      story: '把日子過得穩妥的同時，也別忘記替自己保留一點點好奇心與好玩的小驚喜。',
      dayText: '今天是萬聖節，給平靜的秋夜添一點輕巧的趣味。',
      afterglowText: '萬聖節隔日，秋夜南瓜花藤結出了飽滿小果實。',
      unlockHint: '於萬聖節（10 月 31 日）盛開期間開啟即可解鎖'
    },
    christmas: {
      id: 'christmas', name: '聖誕節', plantName: '冬日聖誕紅', latinName: 'Euphorbia pulcherrima', effect: 'snow',
      accent: '#25593d', stemDark: '#173d29', leafColor: '#367854', leafLight: '#7cb896',
      bloomColor: '#cf2932', petalDeep: '#7d1118', petalOuter: '#cf2730', petalInner: '#f56e75', centerColor: '#f5c73d',
      season: '聖誕節限定・歲末常綠觀葉花木',
      language: '祝福、溫暖與歲末團聚',
      intro: '聖誕紅最耀眼的緋紅「花瓣」，其實是層疊如星芒般舒展的葉狀總苞，與深綠波浪冬青葉交錯出經典冬日配色；真正的小花則化作中央簇擁的金黃圓珠花序，在寒冬裡綻放最炙熱的節慶暖意。',
      story: '一年即將走到尾聲，點亮一盞柔光，感謝自己這一年來認真生活，也祝福所愛之人歲末安好。',
      dayText: '今天是聖誕節，願家裡燈火溫暖、歲末安好。',
      afterglowText: '聖誕節過後，冬日聖誕紅仍靜靜留著冬日暖意。',
      unlockHint: '於聖誕節（12 月 25 日）盛開期間開啟即可解鎖'
    }
  };

  function getAllCatalogEntries() {
    const regular = REGULAR_SPECIES.map(s => ({ ...s, type: 'regular', holidayName: '' }));
    const holidayOrder = [
      'new_year', 'spring_festival', 'lantern_festival', 'valentine',
      'qingming', 'mothers_day', 'dragon_boat', 'fathers_day',
      'qixi', 'mid_autumn', 'halloween', 'christmas'
    ];
    const holiday = holidayOrder.map(id => {
      const h = HOLIDAY_CATALOG[id];
      return { ...h, name: h.plantName, type: 'holiday', holidayName: h.name };
    });
    return [...regular, ...holiday];
  }

  function getSpeciesMeta(idOrName) {
    if (!idOrName) return { ...REGULAR_SPECIES[0], type: 'regular', holidayName: '' };
    const reg = REGULAR_SPECIES.find(s => s.id === idOrName || s.name === idOrName || s.name.includes(idOrName));
    if (reg) return { ...reg, type: 'regular', holidayName: '' };
    const sh = SHARED_SPECIES.find(s => s.id === idOrName || s.name === idOrName || s.name.includes(idOrName));
    if (sh) return { ...sh, type: 'shared', holidayName: '' };
    if (HOLIDAY_CATALOG[idOrName]) {
      const h = HOLIDAY_CATALOG[idOrName];
      return { ...h, name: h.plantName, type: 'holiday', holidayName: h.name };
    }
    const hol = Object.values(HOLIDAY_CATALOG).find(h => h.plantName === idOrName || h.name === idOrName || h.plantName.includes(idOrName));
    if (hol) return { ...hol, name: hol.plantName, type: 'holiday', holidayName: hol.name };
    return { ...REGULAR_SPECIES[0], type: 'regular', holidayName: '' };
  }

  function validDate(str) {
    if (typeof str !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
    const d = new Date(str + 'T00:00:00Z');
    return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === str;
  }

  function addDays(dateStr, days) {
    if (!validDate(dateStr)) return null;
    const d = new Date(dateStr + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
  }

  function diffDays(fromStr, toStr) {
    if (!validDate(fromStr) || !validDate(toStr)) return 0;
    return Math.round((Date.parse(toStr + 'T00:00:00Z') - Date.parse(fromStr + 'T00:00:00Z')) / 86400000);
  }

  function mothersDay(year) {
    const may1 = new Date(Date.UTC(year, 4, 1));
    const firstSunday = 1 + ((7 - may1.getUTCDay()) % 7);
    const secondSunday = firstSunday + 7;
    return `${year}-05-${String(secondSunday).padStart(2, '0')}`;
  }

  function buildYearHolidays(year) {
    const lunar = LUNAR_TABLE[year];
    const mk = (key, coreDate, bloomStart = coreDate, bloomEnd = coreDate) => ({
      ...HOLIDAY_CATALOG[key],
      year, coreDate, bloomStart, bloomEnd,
      prepStart: addDays(bloomStart, -6),
      afterglowDate: addDays(bloomEnd, 1)
    });

    const list = [
      mk('new_year', `${year}-01-01`),
      mk('valentine', `${year}-02-14`),
      mk('mothers_day', mothersDay(year)),
      mk('fathers_day', `${year}-08-08`),
      mk('halloween', `${year}-10-31`),
      mk('christmas', `${year}-12-25`)
    ];

    if (lunar) {
      list.push(
        mk('spring_festival', lunar.cny, lunar.eve, lunar.cnyEnd),
        mk('lantern_festival', lunar.lantern),
        mk('qingming', lunar.qingming),
        mk('dragon_boat', lunar.dragon),
        mk('qixi', lunar.qixi),
        mk('mid_autumn', lunar.midAutumn)
      );
    }
    return list;
  }

  function getDateDayNotice(todayStr) {
    if (!validDate(todayStr)) return null;
    const year = Number(todayStr.slice(0, 4));
    const lunar = LUNAR_TABLE[year];
    if (lunar?.solstice === todayStr) {
      return { id: 'winter_solstice', name: '冬至', text: '今天是冬至，天氣轉寒，記得添衣吃碗熱湯圓。' };
    }
    if (lunar?.eve === todayStr) {
      return { id: 'spring_festival', name: '除夕', text: '今天是除夕，把家裡整理安妥，安心迎接新年。' };
    }
    return null;
  }

  function getActiveHolidayContext(todayStr) {
    if (!validDate(todayStr)) return null;
    const year = Number(todayStr.slice(0, 4));
    const candidates = [
      ...buildYearHolidays(year - 1),
      ...buildYearHolidays(year),
      ...buildYearHolidays(year + 1)
    ];

    const matching = [];
    for (const h of candidates) {
      if (todayStr >= h.bloomStart && todayStr <= h.bloomEnd) {
        matching.push({ holiday: h, phase: 'bloom', priority: 3, daysUntil: 0 });
      } else if (todayStr === h.afterglowDate) {
        matching.push({ holiday: h, phase: 'afterglow', priority: 2, daysUntil: -1 });
      } else if (todayStr >= h.prepStart && todayStr < h.bloomStart) {
        matching.push({ holiday: h, phase: 'prep', priority: 1, daysUntil: diffDays(todayStr, h.bloomStart) });
      }
    }
    if (!matching.length) return null;
    matching.sort((a, b) => b.priority - a.priority || a.holiday.coreDate.localeCompare(b.holiday.coreDate));
    return matching[0];
  }

  function createDefaultState() {
    return {
      version: 1,
      speciesIndex: 0,
      days: 0,
      lastWateredDate: null,
      totalWatered: 0,
      pausedRegular: null,
      holiday: null,
      collection: [],
      visitors: [],
      visitorGreetedDate: null,
      forcedVisitorId: null,
      sunlightCareDate: null,
      sunlightCareDates: [],
      sunlightCareCount: 0,
      sunlightReason: '',
      fortuneWaterBonusDate: null,
      bonusWaterCharges: 0,
      v2BonusGranted: false,
      preferredFlowerId: null,
      transitionNotice: null
    };
  }

  function validateState(raw) {
    const base = createDefaultState();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
    const speciesIndex = Number.isInteger(raw.speciesIndex) && raw.speciesIndex >= 0
      ? raw.speciesIndex % REGULAR_SPECIES.length : 0;
    const days = Number.isInteger(raw.days) && raw.days >= 0 && raw.days <= 14 ? raw.days : 0;
    const totalWatered = Number.isInteger(raw.totalWatered) && raw.totalWatered >= 0 ? raw.totalWatered : 0;
    const lastWateredDate = validDate(raw.lastWateredDate) ? raw.lastWateredDate : null;
    let pausedRegular = null;
    if (raw.pausedRegular && typeof raw.pausedRegular === 'object' &&
      Number.isInteger(raw.pausedRegular.speciesIndex) &&
      Number.isInteger(raw.pausedRegular.days) &&
      raw.pausedRegular.days > 0 && raw.pausedRegular.days < 7) {
      pausedRegular = {
        speciesIndex: ((raw.pausedRegular.speciesIndex % REGULAR_SPECIES.length) + REGULAR_SPECIES.length) % REGULAR_SPECIES.length,
        days: raw.pausedRegular.days
      };
    }
    let holiday = null;
    if (raw.holiday && typeof raw.holiday === 'object' && typeof raw.holiday.id === 'string' && Number.isInteger(raw.holiday.year)) {
      holiday = {
        id: raw.holiday.id.slice(0, 40),
        year: raw.holiday.year,
        name: String(raw.holiday.name || '').slice(0, 30),
        plantName: String(raw.holiday.plantName || '').slice(0, 30),
        days: Number.isInteger(raw.holiday.days) ? Math.max(0, Math.min(7, raw.holiday.days)) : 0,
        lastWateredDate: validDate(raw.holiday.lastWateredDate) ? raw.holiday.lastWateredDate : null,
        collected: !!raw.holiday.collected
      };
    }
    const collection = Array.isArray(raw.collection)
      ? raw.collection.filter(x => x && typeof x === 'object' && typeof x.id === 'string' && typeof x.name === 'string')
        .slice(0, 120)
        .map(x => ({
          id: String(x.id).slice(0, 60),
          name: String(x.name).slice(0, 40),
          type: x.type === 'holiday' ? 'holiday' : 'regular',
          holidayName: x.holidayName ? String(x.holidayName).slice(0, 30) : '',
          bloomedAt: validDate(x.bloomedAt) ? x.bloomedAt : ''
        }))
      : [];
    const visitors = Array.isArray(raw.visitors)
      ? raw.visitors.filter(v => v && typeof v === 'object' && typeof v.id === 'string' && VISITORS.some(def => def.id === v.id))
        .slice(0, 32)
        .map(v => ({
          id: v.id,
          firstSeenAt: validDate(v.firstSeenAt) ? v.firstSeenAt : '',
          count: Number.isInteger(v.count) && v.count > 0 ? Math.min(9999, v.count) : 1
        }))
      : [];
    const visitorGreetedDate = validDate(raw.visitorGreetedDate) ? raw.visitorGreetedDate : null;
    const forcedVisitorId = typeof raw.forcedVisitorId === 'string' && VISITORS.some(v => v.id === raw.forcedVisitorId)
      ? raw.forcedVisitorId : null;
    const sunlightCareDate = validDate(raw.sunlightCareDate) ? raw.sunlightCareDate : null;
    const sunlightCareDates = Array.isArray(raw.sunlightCareDates)
      ? [...new Set(raw.sunlightCareDates.filter(validDate))].sort().slice(-120)
      : (sunlightCareDate ? [sunlightCareDate] : []);
    const sunlightCareCount = Number.isInteger(raw.sunlightCareCount) && raw.sunlightCareCount >= 0
      ? Math.min(99999, raw.sunlightCareCount) : 0;
    const sunlightReason = typeof raw.sunlightReason === 'string' ? raw.sunlightReason.slice(0, 40) : '';
    const fortuneWaterBonusDate = validDate(raw.fortuneWaterBonusDate) ? raw.fortuneWaterBonusDate : null;
    const bonusWaterCharges = Number.isInteger(raw.bonusWaterCharges) && raw.bonusWaterCharges >= 0
      ? Math.min(999, raw.bonusWaterCharges) : 0;
    const v2BonusGranted = !!raw.v2BonusGranted;
    const preferredFlowerId = typeof raw.preferredFlowerId === 'string' && raw.preferredFlowerId.length <= 60 &&
      (REGULAR_SPECIES.some(s => s.id === raw.preferredFlowerId) || Object.prototype.hasOwnProperty.call(HOLIDAY_CATALOG, raw.preferredFlowerId))
      ? raw.preferredFlowerId : null;
    const transitionNotice = raw.transitionNotice && typeof raw.transitionNotice === 'object' &&
      typeof raw.transitionNotice.text === 'string' && validDate(raw.transitionNotice.date)
      ? { text: raw.transitionNotice.text.slice(0, 120), date: raw.transitionNotice.date }
      : null;
    return { version: 1, speciesIndex, days, lastWateredDate, totalWatered, pausedRegular, holiday, collection, visitors, visitorGreetedDate, forcedVisitorId, sunlightCareDate, sunlightCareDates, sunlightCareCount, sunlightReason, fortuneWaterBonusDate, bonusWaterCharges, v2BonusGranted, preferredFlowerId, transitionNotice };
  }

  function addCollectionEntry(state, entry) {
    const key = entry.type === 'holiday' ? `${entry.id}_${entry.bloomedAt?.slice(0, 4) || ''}` : `${entry.id}_${entry.bloomedAt}`;
    if (state.collection.some(c => (c.type === 'holiday' ? `${c.id}_${c.bloomedAt?.slice(0, 4) || ''}` : `${c.id}_${c.bloomedAt}`) === key)) return;
    state.collection.unshift(entry);
    if (state.collection.length > 120) state.collection.length = 120;
  }

  function syncState(inputState, todayStr) {
    const state = validateState(inputState);
    if (!validDate(todayStr)) return state;
    if (state.transitionNotice && state.transitionNotice.date !== todayStr) {
      state.transitionNotice = null;
    }

    // 新手需先完成至少 1 株一般植物盛開並欣賞完當日盛開，才自動切換為節日限定花朵
    const hasRegularBloom = state.collection.some(c => c.type === 'regular');
    const justBloomedRegularToday = !state.holiday && state.days >= 14 && state.lastWateredDate === todayStr;
    const ctx = (hasRegularBloom && !justBloomedRegularToday) ? getActiveHolidayContext(todayStr) : null;

    if (ctx) {
      const h = ctx.holiday;
      const sameHoliday = state.holiday && state.holiday.id === h.id && state.holiday.year === h.year;
      if (!sameHoliday) {
        if (!state.holiday && state.days > 0) {
          const currentSpecies = REGULAR_SPECIES[state.speciesIndex] || REGULAR_SPECIES[0];
          if (state.days < 7) {
            state.pausedRegular = { speciesIndex: state.speciesIndex, days: state.days };
            state.days = 0;
            state.transitionNotice = {
              date: todayStr,
              text: `${currentSpecies.name}已先妥善收存，${h.name}過後會接續第 ${state.pausedRegular.days} 天成長`
            };
          } else {
            addCollectionEntry(state, {
              id: currentSpecies.id,
              name: currentSpecies.name,
              type: 'regular',
              holidayName: '',
              bloomedAt: todayStr
            });
            state.speciesIndex = (state.speciesIndex + 1) % REGULAR_SPECIES.length;
            state.days = 0;
            state.transitionNotice = {
              date: todayStr,
              text: `${currentSpecies.name}已提前完整盛開並收錄，今日起培育${h.name}限定「${h.plantName}」`
            };
          }
        }
        state.holiday = {
          id: h.id,
          year: h.year,
          name: h.name,
          plantName: h.plantName,
          days: 0,
          lastWateredDate: null,
          collected: false
        };
      }

      if ((ctx.phase === 'bloom' || ctx.phase === 'afterglow') && !state.holiday.collected) {
        state.holiday.collected = true;
        addCollectionEntry(state, {
          id: h.id,
          name: h.plantName,
          type: 'holiday',
          holidayName: h.name,
          bloomedAt: todayStr
        });
      }
      return state;
    }

    if (state.holiday) {
      const prevHolidayName = state.holiday.plantName || state.holiday.name;
      state.holiday = null;
      if (state.pausedRegular) {
        state.speciesIndex = state.pausedRegular.speciesIndex;
        state.days = state.pausedRegular.days;
        const resumed = REGULAR_SPECIES[state.speciesIndex] || REGULAR_SPECIES[0];
        state.pausedRegular = null;
        state.transitionNotice = {
          date: todayStr,
          text: `${prevHolidayName}圓滿落幕，繼續照顧你的${resumed.name}（第 ${state.days}/14 天）`
        };
      }
    }
    return state;
  }

  function isWateredToday(state, todayStr) {
    if (!validDate(todayStr)) return false;
    return state.lastWateredDate === todayStr;
  }

  function waterToday(inputState, todayStr, options = {}) {
    const state = syncState(inputState, todayStr);
    if (!validDate(todayStr)) return { state, watered: false, alreadyWatered: false, message: '' };

    const viewBefore = describeView(state, todayStr);
    const unlimited = !!options.unlimited;
    const alreadyDoneDaily = isWateredToday(state, todayStr);
    let usedBonusCharge = false;
    const pendingHolidayCtx = (!state.holiday && state.days >= 14) ? getActiveHolidayContext(todayStr) : null;
    const activeHolidayCtx = state.holiday ? getActiveHolidayContext(todayStr) : null;
    const holidayAtCap = !!(activeHolidayCtx && state.holiday && (activeHolidayCtx.phase !== 'prep' || state.holiday.days >= 7));
    if (!unlimited && holidayAtCap && alreadyDoneDaily) {
      return {
        state,
        watered: false,
        alreadyWatered: true,
        message: activeHolidayCtx.phase === 'prep'
          ? `「${viewBefore.plantName}」已含苞待放，已為你保留 ${state.bonusWaterCharges || 0} 次澆水留待節後使用`
          : `今日已照料過${viewBefore.plantName}，靜靜欣賞即可${(state.bonusWaterCharges || 0) > 0 ? `（保留澆水 ${state.bonusWaterCharges} 次）` : ''}`
      };
    }
    if (!unlimited && alreadyDoneDaily && !pendingHolidayCtx) {
      if ((state.bonusWaterCharges || 0) > 0) {
        state.bonusWaterCharges -= 1;
        usedBonusCharge = true;
      } else {
        return {
          state,
          watered: false,
          alreadyWatered: true,
          message: viewBefore.isHoliday
            ? `今日已照料過${viewBefore.plantName}，靜靜欣賞即可`
            : `今日已為${viewBefore.plantName}澆水，明天再來看看它`
        };
      }
    }

    const gapDays = state.lastWateredDate ? diffDays(state.lastWateredDate, todayStr) : 0;
    state.lastWateredDate = todayStr;
    state.totalWatered += 1;

    let message = '';
    if (pendingHolidayCtx) {
      const prevSpecies = REGULAR_SPECIES[state.speciesIndex] || REGULAR_SPECIES[0];
      state.speciesIndex = (state.speciesIndex + 1) % REGULAR_SPECIES.length;
      state.days = 0;
      const syncedHoliday = syncState(state, todayStr);
      Object.assign(state, syncedHoliday);
      if (state.holiday) {
        state.holiday.days = pendingHolidayCtx.phase === 'prep' ? 1 : 7;
        state.holiday.lastWateredDate = todayStr;
        if (pendingHolidayCtx.phase === 'bloom' && !state.holiday.collected) {
          state.holiday.collected = true;
          addCollectionEntry(state, {
            id: pendingHolidayCtx.holiday.id,
            name: pendingHolidayCtx.holiday.plantName,
            type: 'holiday',
            holidayName: pendingHolidayCtx.holiday.name,
            bloomedAt: todayStr
          });
        }
      }
      message = pendingHolidayCtx.phase === 'bloom'
        ? `${pendingHolidayCtx.holiday.name}快樂，接續迎接「${pendingHolidayCtx.holiday.plantName}」盛開`
        : `「${prevSpecies.name}」已收錄圖鑑，接續培育${pendingHolidayCtx.holiday.name}限定「${pendingHolidayCtx.holiday.plantName}」`;
      return { state, watered: true, alreadyWatered: false, usedBonusCharge: false, bonusRemaining: state.bonusWaterCharges || 0, message };
    }
    const ctx = getActiveHolidayContext(todayStr);

    if (ctx && state.holiday) {
      state.holiday.days = Math.min(7, state.holiday.days + 1);
      state.holiday.lastWateredDate = todayStr;
      if (ctx.phase === 'bloom') {
        state.holiday.days = 7;
        if (!state.holiday.collected) {
          state.holiday.collected = true;
          addCollectionEntry(state, {
            id: ctx.holiday.id,
            name: ctx.holiday.plantName,
            type: 'holiday',
            holidayName: ctx.holiday.name,
            bloomedAt: todayStr
          });
        }
        message = `${ctx.holiday.name}快樂，${ctx.holiday.plantName}已為你完整盛開`;
      } else if (ctx.phase === 'afterglow') {
        state.holiday.days = 7;
        message = `${ctx.holiday.plantName}在節後仍保留著柔和綻放`;
      } else {
        message = gapDays >= 4
          ? `好久不見，${ctx.holiday.plantName}喝到水又有了精神`
          : `已為${ctx.holiday.plantName}澆水，距離${ctx.holiday.name}盛開還有 ${ctx.daysUntil} 天`;
      }
    } else {
      if (state.days >= 14) {
        state.speciesIndex = (state.speciesIndex + 1) % REGULAR_SPECIES.length;
        state.days = 1;
        const nextSpecies = REGULAR_SPECIES[state.speciesIndex];
        message = `換上新的種子「${nextSpecies.name}」，展開新的 14 天陪伴`;
      } else {
        state.days += 1;
        const species = REGULAR_SPECIES[state.speciesIndex];
        if (state.days === 7) {
          message = `${species.name}迎來第一階段初綻，第 14 天將完整盛開`;
        } else if (state.days === 14) {
          addCollectionEntry(state, {
            id: species.id,
            name: species.name,
            type: 'regular',
            holidayName: '',
            bloomedAt: todayStr
          });
          message = `${species.name}已達完整盛開模樣，收錄至植物圖鑑`;
        } else if (gapDays >= 4) {
          message = `好久不見，${species.name}喝到水又有了精神（第 ${state.days}/14 天）`;
        } else if (state.days > 7) {
          message = `${species.name}又新開了一朵花（第 ${state.days}/14 天）`;
        } else {
          message = `已為${species.name}澆水（第 ${state.days}/14 天）`;
        }
      }
    }

    if (usedBonusCharge && state.bonusWaterCharges > 0 && message) {
      message += `（剩餘贈送澆水 ${state.bonusWaterCharges} 次）`;
    }
    return { state, watered: true, alreadyWatered: false, usedBonusCharge, bonusRemaining: state.bonusWaterCharges || 0, message };
  }

  function describeView(inputState, todayStr) {
    const state = syncState(inputState, todayStr);
    const ctx = getActiveHolidayContext(todayStr);
    const wateredToday = isWateredToday(state, todayStr);
    const bonusWaterCharges = state.bonusWaterCharges || 0;
    const pendingHolidaySwitch = !state.holiday && state.days >= 14 && !!ctx;
    const holidayAtCap = !!(ctx && state.holiday && (ctx.phase !== 'prep' || state.holiday.days >= 7));
    const canWaterNow = (!wateredToday && !holidayAtCap) || (bonusWaterCharges > 0 && !holidayAtCap) || pendingHolidaySwitch;

    if (ctx && state.holiday) {
      const h = ctx.holiday;
      const d = state.holiday.days;
      let stage = 'seed';
      let stageLabel = '培育中';
      if (ctx.phase === 'bloom') {
        stage = 'full_bloom';
        stageLabel = `${h.name}盛開`;
      } else if (ctx.phase === 'afterglow') {
        stage = 'afterglow';
        stageLabel = '節後餘韻綻放';
      } else {
        if (d <= 1) { stage = 'seed'; stageLabel = '萌芽培育中'; }
        else if (d <= 3) { stage = 'sprout'; stageLabel = '抽芽成長中'; }
        else if (d <= 5) { stage = 'leafy'; stageLabel = '枝葉舒展中'; }
        else { stage = 'budding'; stageLabel = '含苞待放'; }
      }
      return {
        isHoliday: true,
        speciesId: h.id,
        holidayId: h.id,
        holidayName: h.name,
        phase: ctx.phase,
        daysUntil: ctx.daysUntil,
        plantName: h.plantName,
        accent: h.accent,
        stemDark: h.stemDark,
        leafColor: h.leafColor,
        leafLight: h.leafLight,
        bloomColor: h.bloomColor,
        petalDeep: h.petalDeep,
        petalOuter: h.petalOuter,
        petalInner: h.petalInner,
        centerColor: h.centerColor,
        language: h.language,
        intro: h.intro,
        effect: ctx.phase === 'prep' ? 'none' : h.effect,
        days: ctx.phase === 'prep' ? d : 7,
        maxDays: 7,
        stage,
        stageLabel,
        wateredToday,
        bonusWaterCharges,
        canWaterNow,
        careSunlightActive: state.sunlightCareDate === todayStr,
        sunlightCareCount: state.sunlightCareCount || 0,
        sunlightReason: state.sunlightCareDate === todayStr ? (state.sunlightReason || '惜物照料') : '',
        preferredFlowerId: state.preferredFlowerId || null,
        pillText: h.plantName,
        pausedRegular: state.pausedRegular
          ? { name: (REGULAR_SPECIES[state.pausedRegular.speciesIndex] || REGULAR_SPECIES[0]).name, days: state.pausedRegular.days }
          : null,
        transitionNotice: state.transitionNotice
      };
    }

    const species = REGULAR_SPECIES[state.speciesIndex] || REGULAR_SPECIES[0];
    const d = state.days;
    const labels = [
      '靜待澆水', '破土初芽', '抽枝展葉', '雙葉初成', '側枝舒展', '枝葉繁茂', '含苞待放',
      '初綻開花', '二花初開', '三花並放', '漸次繁盛', '繁花綴枝', '滿枝映彩', '將臻盛放', '完整盛開'
    ];
    let stage = 'seed';
    if (d <= 1) stage = 'seed';
    else if (d <= 3) stage = 'sprout';
    else if (d <= 5) stage = 'leafy';
    else if (d === 6) stage = 'budding';
    else if (d < 14) stage = 'first_bloom';
    else stage = 'full_bloom';

    return {
      isHoliday: false,
      pendingHolidaySwitch,
      holidayNoticeName: pendingHolidaySwitch ? ctx.holiday.name : '',
      speciesId: species.id,
      holidayId: null,
      holidayName: '',
      phase: 'regular',
      daysUntil: null,
      plantName: species.name,
      accent: species.accent,
      stemDark: species.stemDark,
      leafColor: species.leafColor,
      leafLight: species.leafLight,
      bloomColor: species.bloomColor,
      petalDeep: species.petalDeep,
      petalOuter: species.petalOuter,
      petalInner: species.petalInner,
      centerColor: species.centerColor,
      language: species.language,
      intro: species.intro,
      effect: 'none',
      days: d,
      maxDays: 14,
      stage,
      stageLabel: labels[d] || '成長中',
      wateredToday,
      bonusWaterCharges,
      canWaterNow,
      careSunlightActive: state.sunlightCareDate === todayStr,
      sunlightCareCount: state.sunlightCareCount || 0,
      sunlightReason: state.sunlightCareDate === todayStr ? (state.sunlightReason || '惜物照料') : '',
      preferredFlowerId: state.preferredFlowerId || null,
      pillText: species.name,
      pausedRegular: null,
      transitionNotice: state.transitionNotice
    };
  }

  function getDailyCopy(inputState, items, todayStr, nowDate) {
    const state = syncState(inputState, todayStr);
    const view = describeView(state, todayStr);
    // 新手需先完成至少 1 株一般植物盛開並欣賞完當日盛開，才自動切換為節日限定花朵
    const hasRegularBloom = state.collection.some(c => c.type === 'regular');
    const justBloomedRegularToday = !state.holiday && state.days >= 14 && state.lastWateredDate === todayStr;
    const ctx = (hasRegularBloom && !justBloomedRegularToday) ? getActiveHolidayContext(todayStr) : null;
    const extraDay = getDateDayNotice(todayStr);
    const hour = nowDate instanceof Date ? nowDate.getHours() : 9;
    const greeting = hour < 11 ? '早安' : hour < 18 ? '午後安好' : '晚安';

    if (extraDay) return extraDay.text;
    if (ctx?.phase === 'bloom') return ctx.holiday.dayText;
    if (ctx?.phase === 'afterglow') return ctx.holiday.afterglowText;
    if (ctx?.phase === 'prep') {
      return `再 ${ctx.daysUntil} 天就是${ctx.holiday.name}，正在培育「${ctx.holiday.plantName}」。`;
    }

    const active = Array.isArray(items) ? items.filter(x => x && x.usageState !== 'pending') : [];
    const pending = Array.isArray(items) ? items.filter(x => x && x.usageState === 'pending') : [];

    const urgent = active
      .filter(x => x.hasEndDate !== false && validDate(x.endDate))
      .map(x => ({ item: x, left: diffDays(todayStr, x.endDate) }))
      .filter(x => x.left >= 0 && x.left <= 3)
      .sort((a, b) => a.left - b.left)[0];
    if (urgent) {
      if (urgent.left === 0) return `${greeting}，「${urgent.item.name}」今天到期，別忘了處理。`;
      return `${greeting}，「${urgent.item.name}」剩 ${urgent.left} 天，這幾天剛好可以享用。`;
    }

    const MILESTONES = new Set([30, 60, 100, 180, 365, 500, 730, 1000]);
    const milestone = active
      .filter(x => validDate(x.startDate))
      .map(x => ({ item: x, elapsed: diffDays(x.startDate, todayStr) }))
      .find(x => MILESTONES.has(x.elapsed));
    if (milestone) {
      return `「${milestone.item.name}」已陪伴你第 ${milestone.elapsed} 天，把日常照顧得很好。`;
    }

    const waiting = pending
      .filter(x => x.createdAt && Number.isFinite(x.createdAt))
      .map(x => ({ item: x, days: Math.floor((Date.parse(todayStr + 'T12:00:00Z') - x.createdAt) / 86400000) }))
      .filter(x => x.days >= 14)
      .sort((a, b) => b.days - a.days)[0];
    if (waiting) {
      return `待用櫃裡的「${waiting.item.name}」已安靜放了 ${waiting.days} 天，隨時可以啟用。`;
    }

    if (view.stage === 'full_bloom') return `${greeting}，${view.plantName}正盛開著，留住今天的餘裕。`;
    if (hour < 11) return '早安，記下物品的期限，留住生活的餘裕。';
    if (hour < 18) return '午後安好，把日子照顧好，生活自然從容。';
    return '晚安，今天的一切都安好，明天也請從容以對。';
  }

  // ========================================================================
  // 寫實感漸層定義與自然漸細枝條、立體羽脈葉、繁複多層花朵繪製引擎
  // ========================================================================
  function buildSpeciesDefs(meta, uid, watered, stage) {
    const haloStop = watered ? (stage === 'full_bloom' ? '.36' : stage === 'afterglow' ? '.26' : '.24') : '.10';
    return `<defs>
      <radialGradient id="${uid}_halo" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="${meta.bloomColor}" stop-opacity="${haloStop}"/>
        <stop offset="65%" stop-color="${meta.leafColor}" stop-opacity="${watered ? '.14' : '.04'}"/>
        <stop offset="100%" stop-color="${meta.bloomColor}" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="${uid}_stem" x1="0%" y1="100%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="${meta.stemDark || meta.accent}"/>
        <stop offset="55%" stop-color="${meta.accent}"/>
        <stop offset="100%" stop-color="${meta.leafColor}"/>
      </linearGradient>
      <linearGradient id="${uid}_leaf" x1="15%" y1="100%" x2="85%" y2="0%">
        <stop offset="0%" stop-color="${meta.stemDark || meta.accent}"/>
        <stop offset="52%" stop-color="${meta.leafColor}"/>
        <stop offset="100%" stop-color="${meta.leafLight}"/>
      </linearGradient>
      <linearGradient id="${uid}_leaf2" x1="85%" y1="100%" x2="15%" y2="0%">
        <stop offset="0%" stop-color="${meta.accent}"/>
        <stop offset="58%" stop-color="${meta.leafColor}"/>
        <stop offset="100%" stop-color="${meta.leafLight}"/>
      </linearGradient>
      <linearGradient id="${uid}_po" x1="50%" y1="100%" x2="50%" y2="0%">
        <stop offset="0%" stop-color="${meta.petalDeep || meta.bloomColor}"/>
        <stop offset="48%" stop-color="${meta.petalOuter}"/>
        <stop offset="100%" stop-color="${meta.petalInner}"/>
      </linearGradient>
      <linearGradient id="${uid}_pi" x1="50%" y1="100%" x2="50%" y2="0%">
        <stop offset="0%" stop-color="${meta.bloomColor}"/>
        <stop offset="65%" stop-color="${meta.petalInner}"/>
        <stop offset="100%" stop-color="#ffffff"/>
      </linearGradient>
      <radialGradient id="${uid}_ctr" cx="42%" cy="38%" r="60%">
        <stop offset="0%" stop-color="#fff6cf"/>
        <stop offset="45%" stop-color="${meta.centerColor}"/>
        <stop offset="100%" stop-color="${meta.petalDeep || meta.centerColor}"/>
      </radialGradient>
      <filter id="${uid}_sh" x="-25%" y="-25%" width="150%" height="150%">
        <feDropShadow dx="0" dy="1.4" stdDeviation="1.3" flood-color="${meta.stemDark || '#1f3328'}" flood-opacity=".22"/>
      </filter>
    </defs>`;
  }

  // 計算二次貝茲曲線上參數 t (0..1) 的精確座標與切線角度，確保所有枝條、葉柄與花梗 100% 實體相連不斷裂
  function evalQuad(x1, y1, cx, cy, x2, y2, t) {
    const u = 1 - t;
    const x = u * u * x1 + 2 * u * t * cx + t * t * x2;
    const y = u * u * y1 + 2 * u * t * cy + t * t * y2;
    const dx = 2 * u * (cx - x1) + 2 * t * (x2 - cx);
    const dy = 2 * u * (cy - y1) + 2 * t * (y2 - cy);
    const angle = Math.atan2(dy, dx) * 180 / Math.PI;
    return { x, y, angle };
  }

  // 取二次貝茲曲線從 0..frac 的精確子曲線（De Casteljau 分割，成長延伸時路徑曲線絕不跳動或斷開）
  function subQuad(x1, y1, cx, cy, x2, y2, frac) {
    const t = Math.max(0.05, Math.min(1, frac));
    const ncx = x1 + (cx - x1) * t;
    const ncy = y1 + (cy - y1) * t;
    const p = evalQuad(x1, y1, cx, cy, x2, y2, t);
    return { x1, y1, cx: ncx, cy: ncy, x2: p.x, y2: p.y };
  }

  // 自然漸細木質／草本枝條（帶平滑陰影邊、節點與受光高光絲）
  function drawTaperBranch(uid, x1, y1, cx, cy, x2, y2, wStart, wEnd = 0.85) {
    const dx = x2 - x1, dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    const hw1 = wStart / 2, hw2 = wEnd / 2;
    const cmx = cx + nx * ((hw1 + hw2) * 0.56), cmy = cy + ny * ((hw1 + hw2) * 0.56);
    const cnx = cx - nx * ((hw1 + hw2) * 0.56), cny = cy - ny * ((hw1 + hw2) * 0.56);
    const d = `M${(x1 + nx * hw1).toFixed(1)} ${(y1 + ny * hw1).toFixed(1)} Q${cmx.toFixed(1)} ${cmy.toFixed(1)} ${(x2 + nx * hw2).toFixed(1)} ${(y2 + ny * hw2).toFixed(1)} L${(x2 - nx * hw2).toFixed(1)} ${(y2 - ny * hw2).toFixed(1)} Q${cnx.toFixed(1)} ${cny.toFixed(1)} ${(x1 - nx * hw1).toFixed(1)} ${(y1 - ny * hw1).toFixed(1)} Z`;
    const hi = `M${(x1 + nx * hw1 * 0.32).toFixed(1)} ${(y1 + ny * hw1 * 0.32).toFixed(1)} Q${(cx + nx * hw1 * 0.18).toFixed(1)} ${(cy + ny * hw1 * 0.18).toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
    const cap = `<circle cx="${x1.toFixed(1)}" cy="${y1.toFixed(1)}" r="${(hw1 * 0.92).toFixed(1)}" fill="url(#${uid}_stem)"/>`;
    return `${cap}<path d="${d}" fill="url(#${uid}_stem)"/><path d="${hi}" stroke="#ffffff" stroke-width=".45" opacity=".28" fill="none" stroke-linecap="round"/>`;
  }

  // 寫實立體漸層葉片（帶真實葉柄 petiole 確實銜接枝幹、主脈與多組羽狀側脈）
  function drawRealisticLeaf(meta, uid, x, y, ang, sc, style) {
    const fill = `url(#${uid}_leaf)`;
    const st = meta.stemDark || meta.accent;
    const vein = meta.leafLight || '#dce8dc';
    // 細緻葉柄從 (0,0) 延伸進葉片基部，確保葉片絕不懸空
    const petiole = `<path d="M0 1.2 Q0 -2.2 0 -4.8" stroke="${st}" stroke-width="1.25" stroke-linecap="round" fill="none"/>`;
    let inner = '';
    if (style === 'coin') {
      inner = `<ellipse cx="0" cy="-10" rx="8.4" ry="7.2" fill="${fill}" stroke="${st}" stroke-width=".85"/>` +
        `<ellipse cx="-1.6" cy="-11.4" rx="4.2" ry="3.4" fill="#ffffff" opacity=".18"/>` +
        `<path d="M0 -3.2 V-16.2 M0 -7 L-4.8 -9.6 M0 -10 L4.8 -12.4 M0 -12.5 L-4 -14.5" stroke="${vein}" stroke-width=".58" stroke-linecap="round" opacity=".78"/>`;
    } else if (style === 'fern') {
      inner = `<path d="M0 -3 Q-1 -12 0 -24" stroke="${st}" stroke-width="1.05" fill="none"/>` +
        `<path d="M0 -6 Q-7 -7 -10.5 -11.5 M0 -6 Q7 -7 10.5 -11.5 M0 -11.5 Q-8.5 -13.5 -11.5 -18 M0 -11.5 Q8.5 -13.5 11.5 -18 M0 -16.5 Q-6.5 -18.5 -8.5 -22 M0 -16.5 Q6.5 -18.5 8.5 -22" stroke="${meta.leafColor}" stroke-width="1.35" stroke-linecap="round" fill="none"/>` +
        `<path d="M0 -6 Q-7 -7 -10.5 -11.5 M0 -11.5 Q8.5 -13.5 11.5 -18" stroke="${vein}" stroke-width=".45" stroke-linecap="round" fill="none" opacity=".72"/>`;
    } else if (style === 'narrow') {
      inner = `<path d="M0 -3.5 C-4.4 -9.5 -4.6 -21 0 -30 C4.6 -21 4.4 -9.5 0 -3.5 Z" fill="${fill}" stroke="${st}" stroke-width=".82"/>` +
        `<path d="M0 -4 C-1.2 -12 -1.2 -20 0 -28.5" fill="none" stroke="${vein}" stroke-width=".72" opacity=".84"/>` +
        `<path d="M0 -11 L-2.6 -15.2 M0 -16.5 L2.6 -20.5 M0 -21 L-2 -24.5" stroke="${vein}" stroke-width=".45" opacity=".62"/>` +
        `<path d="M-1.2 -9 C-2.4 -14 -2.2 -20 -.6 -26" stroke="#ffffff" stroke-width=".5" opacity=".2" fill="none"/>`;
    } else if (style === 'serrated') {
      inner = `<path d="M0 -3.5 C-6 -5.5 -10 -10.5 -10.5 -15.5 L-8.6 -16.9 L-10.2 -19.5 L-7.8 -20.7 L-8.2 -24 L-4.5 -24.7 L0 -30 L4.5 -24.7 L8.2 -24 L7.8 -20.7 L10.2 -19.5 L8.6 -16.9 L10.5 -15.5 C10 -10.5 6 -5.5 0 -3.5 Z" fill="${fill}" stroke="${st}" stroke-width=".85" stroke-linejoin="round"/>` +
        `<path d="M0 -4 V-28 M0 -9.5 L-6.5 -14 M0 -9.5 L6.5 -14 M0 -15 L-7 -19 M0 -15 L7 -19 M0 -20 L-5 -23.5 M0 -20 L5 -23.5" stroke="${vein}" stroke-width=".58" stroke-linecap="round" opacity=".78"/>` +
        `<path d="M-2 -8.5 C-5 -12.5 -6 -18.5 -2 -24.5" stroke="#ffffff" stroke-width=".6" opacity=".18" fill="none"/>`;
    } else if (style === 'holly') {
      inner = `<path d="M0 -3.5 Q-7 -6.5 -11 -13.5 Q-5 -15.5 -9 -23.5 Q-2 -21.5 0 -29.5 Q2 -21.5 9 -23.5 Q5 -15.5 11 -13.5 Q7 -6.5 0 -3.5 Z" fill="${fill}" stroke="${st}" stroke-width=".9"/>` +
        `<path d="M0 -4.5 V-27 M0 -10.5 L-7.5 -14 M0 -10.5 L7.5 -14 M0 -17.5 L-6.5 -22 M0 -17.5 L6.5 -22" stroke="${vein}" stroke-width=".65" opacity=".82"/>`;
    } else if (style === 'heart') {
      inner = `<path d="M0 -3.5 C-13 -6.5 -20 -18.5 -10 -25.5 C-4 -29.5 0 -22.5 0 -22.5 C0 -22.5 4 -29.5 10 -25.5 C20 -18.5 13 -6.5 0 -3.5 Z" fill="${fill}" stroke="${st}" stroke-width=".9"/>` +
        `<path d="M0 -4 V-21.5 M0 -9.5 L-9 -14.5 M0 -9.5 L9 -14.5 M0 -14.5 L-10 -19.5 M0 -14.5 L10 -19.5 M0 -17.5 L-6 -22.5 M0 -17.5 L6 -22.5" stroke="${vein}" stroke-width=".6" opacity=".75"/>`;
    } else {
      inner = `<path d="M0 -3.5 C-8.2 -8 -10.5 -18 0 -28.5 C10.5 -18 8.2 -8 0 -3.5 Z" fill="${fill}" stroke="${st}" stroke-width=".85"/>` +
        `<path d="M0 -4 V-26.5 M0 -9.5 L-5.5 -14 M0 -10.5 L5.5 -15 M0 -16 L-5.2 -20 M0 -17 L5.2 -21 M0 -21.5 L-3.2 -24" stroke="${vein}" stroke-width=".58" stroke-linecap="round" opacity=".78"/>`;
    }
    return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${ang}) scale(${sc.toFixed(2)})">${petiole}${inner}</g>`;
  }

  // 飽滿透色寫實花苞（帶漸層花萼與微露花瓣尖）
  function drawRealisticBud(meta, uid, x, y, sc, rot = 0) {
    return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${rot}) scale(${sc.toFixed(2)})" filter="url(#${uid}_sh)">
      <path d="M0 -10.5 C4.8 -6 5.4 1.5 0 4.5 C-5.4 1.5 -4.8 -6 0 -10.5 Z" fill="url(#${uid}_po)" stroke="${meta.petalDeep}" stroke-width=".7"/>
      <path d="M0 -9 C2 -5.5 2 -1 0 2.5" stroke="${meta.petalInner}" stroke-width=".75" opacity=".7" fill="none"/>
      <path d="M-4.6 1 C-2.5 5.8 2.5 5.8 4.6 1 C2.2 3.2 1 3.8 0 1.4 C-1 3.8 -2.2 3.2 -4.6 1 Z" fill="${meta.accent}" stroke="${meta.stemDark}" stroke-width=".6"/>
    </g>`;
  }

  // 寫實立體繁複花朵（明顯放大、多層漸層花瓣、花脈、花萼、3D 花蕊與柔和立體投影）
  function drawRealisticFlower(meta, uid, cx, cy, scale, rot = 0, op = 1) {
    const id = meta.flowerStyle || meta.id;
    const po = `url(#${uid}_po)`;
    const pi = `url(#${uid}_pi)`;
    const ctr = `url(#${uid}_ctr)`;
    const pd = meta.petalDeep || meta.bloomColor;
    const st = meta.stemDark || meta.accent;
    const c = meta.centerColor || '#f0c048';
    const b = meta.bloomColor;
    let body = '';

    // 托底小花萼
    const calyx = `<g fill="${meta.accent}" opacity=".82">${[0, 72, 144, 216, 288].map(a => `<path d="M0 0 L-2.2 -5.5 L0 -8.2 L2.2 -5.5 Z" transform="rotate(${a + 36})"/>`).join('')}</g>`;

    if (id === 'eucalyptus') {
      // 銀葉尤加利：放射狀細密雙層金絲雄蕊球 + 立體木質銀綠杯托
      let rays = '';
      for (let k = 0; k < 28; k++) {
        const a = k * (360 / 28);
        const len = k % 2 === 0 ? 15.5 : 11.2;
        rays += `<path d="M0 0 Q${k % 2 === 0 ? 1.4 : -1.2} ${-len * 0.55} 0 ${-len}" transform="rotate(${a})" stroke="${k % 2 === 0 ? meta.petalOuter : meta.petalInner}" stroke-width="${k % 2 === 0 ? '1.1' : '.85'}" fill="none" stroke-linecap="round"/>` +
          `<ellipse cx="0" cy="${-len}" rx="${k % 2 === 0 ? 1.35 : 1}" ry="${k % 2 === 0 ? .95 : .75}" transform="rotate(${a})" fill="${k % 2 === 0 ? c : meta.petalOuter}"/>`;
      }
      body = `<circle cx="0" cy="0" r="14" fill="${meta.petalOuter}" fill-opacity=".28"/>${rays}<circle cx="0" cy="0" r="5" fill="url(#${uid}_leaf)" stroke="${st}" stroke-width=".95"/><circle cx="0" cy="0" r="2.6" fill="${ctr}"/>`;
    } else if (id === 'chamomile') {
      // 黃金洋甘菊：16 瓣雙層立體微曲舌狀白瓣＋立體金黃圓頂花盤與密集管狀小花點
      let back = '', front = '';
      for (let k = 0; k < 16; k++) {
        const a = k * 22.5;
        const p = `<path d="M0 -4 C-2.5 -8.5 -2.6 -14.8 0 -17.5 C2.6 -14.8 2.5 -8.5 0 -4 Z" transform="rotate(${a})" fill="${k % 2 === 0 ? po : pi}" stroke="${pd}" stroke-width=".5"/><line x1="0" y1="-5" x2="0" y2="-15" transform="rotate(${a})" stroke="${pd}" stroke-width=".35" opacity=".45"/>`;
        if (k % 2 === 0) front += p; else back += p;
      }
      let dots = '';
      for (let r = 0; r < 10; r++) {
        const ang = r * 36 * Math.PI / 180;
        dots += `<circle cx="${(Math.cos(ang) * 3.8).toFixed(1)}" cy="${(Math.sin(ang) * 3.8).toFixed(1)}" r=".75" fill="#fff6cc" opacity=".88"/>`;
      }
      body = `${calyx}${back}${front}<circle cx="0" cy="0" r="6.4" fill="${ctr}" stroke="${c}" stroke-width=".9"/>${dots}<circle cx="-1.6" cy="-1.6" r="1.4" fill="#fff9db" opacity=".72"/>`;
    } else if (id === 'olive') {
      // 地中海橄欖枝：寫實四瓣漸層星花簇 + 高光飽滿橄欖果實
      const star = (x, y, sc2, r) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${sc2})">
        ${[0, 90, 180, 270].map(a => `<path d="M0 -1 C-3 -3.4 -2.8 -7.8 0 -9.6 C2.8 -7.8 3 -3.4 0 -1 Z" transform="rotate(${a})" fill="${po}" stroke="${pd}" stroke-width=".55"/><line x1="0" y1="-1.5" x2="0" y2="-7.5" transform="rotate(${a})" stroke="${pd}" stroke-width=".35" opacity=".5"/>`).join('')}
        <circle cx="0" cy="0" r="2.2" fill="${ctr}"/><circle cx="-.6" cy="-.6" r=".6" fill="#fff"/>
      </g>`;
      body = `<g transform="translate(8 7.5) rotate(-25)"><ellipse cx="0" cy="0" rx="5.2" ry="7.4" fill="url(#${uid}_leaf)" stroke="${st}" stroke-width=".9"/><ellipse cx="-1.6" cy="-2" rx="1.5" ry="3.2" fill="#ffffff" opacity=".36"/></g>` +
        star(-4, -5, 1.12, 10) + star(6.5, -6.5, .92, 42) + star(-8, 4.5, .86, -20) + star(1, 2.5, .98, 25);
    } else if (id === 'lavender') {
      // 普羅旺斯薰衣草：8 層立體錯落漸層紫羅蘭花穗（苞片、花萼、雙唇花瓣與高光點）
      let tiers = '';
      for (let t = 0; t < 8; t++) {
        const y = -18 + t * 4.5;
        const w = 1.05 - Math.abs(t - 3) * 0.11;
        tiers += `<path d="M0 ${y} C${-6.8 * w} ${y - 2.4} ${-7.8 * w} ${y + 3.6} ${-1.4 * w} ${y + 4.8} Z" fill="${t % 2 === 0 ? po : pi}" stroke="${pd}" stroke-width=".55"/>` +
          `<path d="M0 ${y} C${6.8 * w} ${y - 2.4} ${7.8 * w} ${y + 3.6} ${1.4 * w} ${y + 4.8} Z" fill="${t % 2 === 0 ? pi : po}" stroke="${pd}" stroke-width=".55"/>` +
          `<ellipse cx="0" cy="${y + 1.4}" rx="${3.1 * w}" ry="${3.8 * w}" fill="${po}" stroke="${pd}" stroke-width=".5"/>` +
          `<ellipse cx="-.8" cy="${y + .6}" rx="${1.1 * w}" ry="${1.4 * w}" fill="#ffffff" opacity=".38"/>` +
          `<circle cx="0" cy="${y + 2.4}" r=".75" fill="${c}" opacity=".88"/>`;
      }
      body = `<line x1="0" y1="-20" x2="0" y2="18" stroke="${st}" stroke-width="1.35"/>${tiers}`;
    } else if (id === 'lily_valley') {
      // 山谷鈴蘭：立體褶皺瓷白鈴鐺花（內外光影陰影、翻捲蕾絲花緣與金黃垂蕊）
      body = `<path d="M-2.2 -11 C-1 -13.5 1 -13.5 2.2 -11" stroke="${st}" stroke-width="1.3" fill="none"/>` +
        `<path d="M0 -10.5 C7.5 -10 11 -2.5 10.2 6.8 C8.4 4.6 6.4 5.2 4.8 8.4 C2.8 5.8 1.2 6.2 0 9.2 C-1.2 6.2 -2.8 5.8 -4.8 8.4 C-6.4 5.2 -8.4 4.6 -10.2 6.8 C-11 -2.5 -7.5 -10 0 -10.5 Z" fill="${po}" stroke="${pd}" stroke-width=".95"/>` +
        `<path d="M0 -9.5 C4.8 -7.8 6.8 -1.5 5.8 5.6 M0 -9.5 C-4.8 -7.8 -6.8 -1.5 -5.8 5.6 M0 -10 V5.8" stroke="${pd}" stroke-width=".6" opacity=".55" fill="none"/>` +
        `<ellipse cx="-3.2" cy="-3.5" rx="2.4" ry="4.4" fill="#ffffff" opacity=".62"/>` +
        `<ellipse cx="0" cy="5.2" rx="5.4" ry="2.2" fill="${meta.petalInner}" stroke="${pd}" stroke-width=".45"/>` +
        `<circle cx="-2.2" cy="7.2" r="1.45" fill="${ctr}"/><circle cx="2.2" cy="7.2" r="1.45" fill="${ctr}"/><circle cx="0" cy="8.4" r="1.6" fill="${ctr}"/>`;
    } else if (id === 'camellia' || id === 'valentine') {
      // 緋紅山茶 / 絲絨紅玫瑰：4 層立體漸層重瓣（深邃花喉陰影＋細緻花瓣脈紋＋金蕊）
      let r1 = '', r2 = '', r3 = '', r4 = '';
      for (let k = 0; k < 8; k++) {
        const a = k * 45;
        r1 += `<path d="M0 -1.5 C-7.8 -4.2 -9.4 -14.2 0 -16.8 C9.4 -14.2 7.8 -4.2 0 -1.5 Z" transform="rotate(${a})" fill="${po}" stroke="${pd}" stroke-width=".65"/>` +
          `<path d="M0 -3 V-13.5 M0 -6 L-3 -11 M0 -6 L3 -11" transform="rotate(${a})" stroke="${pd}" stroke-width=".35" opacity=".38"/>`;
      }
      for (let k = 0; k < 7; k++) {
        const a = k * (360 / 7) + 22;
        r2 += `<path d="M0 -1.2 C-6 -3.5 -6.8 -11 0 -12.8 C6.8 -11 6 -3.5 0 -1.2 Z" transform="rotate(${a})" fill="${pi}" stroke="${pd}" stroke-width=".6"/>`;
      }
      for (let k = 0; k < 6; k++) {
        const a = k * 60 + 10;
        r3 += `<path d="M0 -1 C-4.2 -2.4 -4.6 -7.6 0 -8.8 C4.6 -7.6 4.2 -2.4 0 -1 Z" transform="rotate(${a})" fill="${po}" stroke="${pd}" stroke-width=".5"/>`;
      }
      for (let k = 0; k < 5; k++) {
        const a = k * 72 + 30;
        r4 += `<path d="M0 -.8 C-2.4 -1.8 -2.8 -4.8 0 -5.6 C2.8 -4.8 2.4 -1.8 0 -.8 Z" transform="rotate(${a})" fill="${pi}" stroke="${pd}" stroke-width=".45"/>`;
      }
      const center = id === 'valentine'
        ? `<path d="M-3 0 C-3 -3.2 3 -3.4 3.2 0 C3.4 2.8 -1.8 3.2 -2 .8 C-2.2 -1 1.2 -1.2 1.2 .3" stroke="${pd}" stroke-width="1.1" fill="none" stroke-linecap="round"/>`
        : `<circle cx="0" cy="0" r="3.4" fill="${ctr}" stroke="${pd}" stroke-width=".45"/>${[0, 60, 120, 180, 240, 300].map(a => `<line x1="0" y1="0" x2="0" y2="-4.6" transform="rotate(${a})" stroke="${c}" stroke-width=".65"/><circle cx="0" cy="-4.8" r=".85" transform="rotate(${a})" fill="#fff6c7"/>`).join('')}`;
      body = `${calyx}${r1}${r2}${r3}${r4}${center}`;
    } else if (id === 'qingming') {
      // 染井吉野櫻：5 片立體漸層缺口櫻瓣 + 柔粉脈絡 + 14 根細長櫻蕊
      let petals = '', stamens = '';
      for (let k = 0; k < 5; k++) {
        const a = k * 72;
        petals += `<path d="M0 -1.5 C-5.8 -4.2 -8.2 -12 -2.8 -16.4 L0 -13.4 L2.8 -16.4 C8.2 -12 5.8 -4.2 0 -1.5 Z" transform="rotate(${a})" fill="${po}" stroke="${pd}" stroke-width=".65"/>` +
          `<path d="M0 -2.2 C-2.8 -5.8 -3 -9.8 0 -12 C3 -9.8 2.8 -5.8 0 -2.2 Z" transform="rotate(${a})" fill="${pi}" opacity=".78"/>` +
          `<path d="M0 -3 V-11.8 M0 -5.5 L-2.6 -10.5 M0 -5.5 L2.6 -10.5" transform="rotate(${a})" stroke="${pd}" stroke-width=".35" opacity=".4"/>`;
      }
      for (let k = 0; k < 14; k++) {
        const a = k * (360 / 14);
        stamens += `<line x1="0" y1="0" x2="0" y2="-6.8" transform="rotate(${a})" stroke="${c}" stroke-width=".6"/><circle cx="0" cy="-7" r=".95" transform="rotate(${a})" fill="#f5c647"/>`;
      }
      body = `${calyx}${petals}${stamens}<circle cx="0" cy="0" r="2.5" fill="${ctr}"/>`;
    } else if (id === 'mothers_day') {
      // 珊瑚康乃馨：三層細密蕾絲鋸齒立體重瓣球
      let layers = '';
      for (let k = 0; k < 10; k++) {
        const a = k * 36;
        layers += `<path d="M0 -1 L-5.6 -12.6 L-3.4 -15.4 L-1.6 -13.6 L0 -16.4 L1.6 -13.6 L3.4 -15.4 L5.6 -12.6 Z" transform="rotate(${a})" fill="${po}" stroke="${pd}" stroke-width=".55"/>`;
      }
      for (let k = 0; k < 8; k++) {
        const a = k * 45 + 18;
        layers += `<path d="M0 -1 L-4.2 -9.6 L-2.2 -11.6 L0 -10.2 L2.2 -11.6 L4.2 -9.6 Z" transform="rotate(${a})" fill="${pi}" stroke="${pd}" stroke-width=".5"/>`;
      }
      for (let k = 0; k < 6; k++) {
        const a = k * 60 + 8;
        layers += `<path d="M0 -.8 L-2.6 -6 L0 -7.6 L2.6 -6 Z" transform="rotate(${a})" fill="${po}" stroke="${pd}" stroke-width=".45"/>`;
      }
      body = `${calyx}${layers}<circle cx="0" cy="0" r="2.8" fill="${ctr}"/>`;
    } else if (id === 'fathers_day') {
      // 烈陽向日葵：20 瓣雙層立體金橘尖瓣 + 螺旋籽粒寫實深褐花盤
      let outer = '', inner = '', seeds = '';
      for (let k = 0; k < 20; k++) {
        const a = k * 18;
        outer += `<path d="M0 -6 C-2.8 -9.5 -2.4 -15.4 0 -18.2 C2.4 -15.4 2.8 -9.5 0 -6 Z" transform="rotate(${a})" fill="${k % 2 === 0 ? po : pi}" stroke="${pd}" stroke-width=".5"/><line x1="0" y1="-6.8" x2="0" y2="-15.6" transform="rotate(${a})" stroke="${pd}" stroke-width=".35" opacity=".45"/>`;
      }
      for (let k = 0; k < 14; k++) {
        const a = k * (360 / 14) + 9;
        inner += `<path d="M0 -5.6 C-1.8 -8.2 -1.6 -12 0 -14 C1.6 -12 1.8 -8.2 0 -5.6 Z" transform="rotate(${a})" fill="${po}" stroke="${pd}" stroke-width=".4"/>`;
      }
      for (let r = 0; r < 12; r++) {
        const ang = r * 30 * Math.PI / 180;
        seeds += `<circle cx="${(Math.cos(ang) * 4.5).toFixed(1)}" cy="${(Math.sin(ang) * 4.5).toFixed(1)}" r=".72" fill="#e6a639" opacity=".82"/>`;
      }
      body = `${outer}${inner}<circle cx="0" cy="0" r="7.4" fill="${ctr}" stroke="#87480e" stroke-width="1.05"/><circle cx="0" cy="0" r="5.4" fill="#4a2b16" opacity=".72"/>${seeds}<circle cx="0" cy="0" r="2.2" fill="#361e0e"/>`;
    } else if (id === 'christmas') {
      // 冬日聖誕紅：雙層尖銳脈紋緋紅苞葉 + 中央立體金珠花序
      let outer = '', inner = '';
      for (let k = 0; k < 6; k++) {
        const a = k * 60;
        outer += `<path d="M0 0 C-5.8 -5 -6.8 -12.8 0 -18 C6.8 -12.8 5.8 -5 0 0 Z" transform="rotate(${a})" fill="${po}" stroke="${pd}" stroke-width=".7"/>` +
          `<path d="M0 -1.5 V-15.5 M0 -6 L-3.2 -10 M0 -6 L3.2 -10 M0 -10 L-2.4 -13 M0 -10 L2.4 -13" transform="rotate(${a})" stroke="#ffb8bc" stroke-width=".45" opacity=".6"/>`;
      }
      for (let k = 0; k < 6; k++) {
        const a = k * 60 + 30;
        inner += `<path d="M0 0 C-3.8 -3.5 -4.4 -8.8 0 -12.4 C4.4 -8.8 3.8 -3.5 0 0 Z" transform="rotate(${a})" fill="${pi}" stroke="${pd}" stroke-width=".6"/>`;
      }
      body = `${outer}${inner}<circle cx="-2.1" cy="-1.4" r="1.8" fill="${ctr}" stroke="#8c5a0d" stroke-width=".45"/><circle cx="2.1" cy="-1.2" r="1.8" fill="${ctr}" stroke="#8c5a0d" stroke-width=".45"/><circle cx="0" cy="2" r="1.9" fill="${ctr}" stroke="#8c5a0d" stroke-width=".45"/><circle cx="0" cy="-.2" r="1.3" fill="#fff6c4"/>`;
    } else if (id === 'dragon_boat') {
      // 翠影菖蒲／藍紫鳶尾：六瓣立體翻捲鳶尾＋金黃花鬍紋
      body = `<path d="M0 0 C-6 -9.5 -4.8 -16.8 0 -17.5 C4.8 -16.8 6 -9.5 0 0 Z" fill="${pi}" stroke="${pd}" stroke-width=".75"/>` +
        `<path d="M0 0 C-10.5 -7.2 -15.5 -1.2 -13 5 C-8.2 6.2 -3.4 2.4 0 0 Z" fill="${po}" stroke="${pd}" stroke-width=".8"/>` +
        `<path d="M0 0 C10.5 -7.2 15.5 -1.2 13 5 C8.2 6.2 3.4 2.4 0 0 Z" fill="${po}" stroke="${pd}" stroke-width=".8"/>` +
        `<path d="M0 1 C-7.2 4.8 -8.2 14.5 0 17.5 C8.2 14.5 7.2 4.8 0 1 Z" fill="${po}" stroke="${pd}" stroke-width=".8"/>` +
        `<path d="M0 2.5 C-2.6 6 -2.6 11.5 0 13.5 C2.6 11.5 2.6 6 0 2.5 Z" fill="${ctr}"/>` +
        `<path d="M-2 -1 Q-7 0 -10.5 2.5 M2 -1 Q7 0 10.5 2.5 M0 -2 V-13" stroke="${c}" stroke-width="1.15" stroke-linecap="round"/>`;
    } else if (id === 'qixi') {
      // 星語紫桔梗：五角星藍紫漸層花冠 + 放射亮白星脈
      let petals = '';
      for (let k = 0; k < 5; k++) {
        const a = k * 72;
        petals += `<path d="M0 -1 C-5.8 -4 -7 -10.5 0 -17.5 C7 -10.5 5.8 -4 0 -1 Z" transform="rotate(${a})" fill="${po}" stroke="${pd}" stroke-width=".75"/>` +
          `<path d="M0 -2 C-3 -5 -3.2 -9 0 -13 C3.2 -9 3 -5 0 -2 Z" transform="rotate(${a})" fill="${pi}" opacity=".72"/>` +
          `<path d="M0 -1.5 V-14.5 M0 -5 L-2.8 -9.5 M0 -5 L2.8 -9.5" transform="rotate(${a})" stroke="#ffffff" stroke-width=".5" opacity=".6"/>`;
      }
      body = `${calyx}${petals}<circle cx="0" cy="0" r="3.4" fill="${ctr}" stroke="${pd}" stroke-width=".6"/>`;
    } else if (id === 'mid_autumn') {
      // 八月金桂：立體簇生 7 朵四瓣漸層金桂花球
      const floret = (x, y, sc2, r) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${sc2})">
        ${[0, 90, 180, 270].map(a => `<path d="M0 -6.4 C2.8 -4.8 2.8 -1.5 0 0 C-2.8 -1.5 -2.8 -4.8 0 -6.4 Z" transform="rotate(${a})" fill="${a % 180 === 0 ? po : pi}" stroke="${pd}" stroke-width=".45"/>`).join('')}
        <circle cx="0" cy="0" r="1.5" fill="${ctr}"/>
      </g>`;
      body = floret(0, -8, 1.1, 15) + floret(-7.8, -1.5, 1.05, 42) + floret(7.8, -1.5, 1.05, -20) + floret(-4.5, 7, 1.0, 5) + floret(5, 6.5, 1.0, 60) + floret(0, .5, 1.15, 30);
    } else if (id === 'lantern_festival') {
      // 絳珠燈籠花：雙翼朱紅反捲花萼＋紫紅立體褶裙＋垂墜金蕊
      body = `<path d="M0 -12 C-7.5 -10.8 -13.5 -4.8 -12 1.2 C-7.2 -2.4 -3.6 -3.6 0 -4.8 Z" fill="${po}" stroke="${pd}" stroke-width=".7"/>` +
        `<path d="M0 -12 C7.5 -10.8 13.5 -4.8 12 1.2 C7.2 -2.4 3.6 -3.6 0 -4.8 Z" fill="${po}" stroke="${pd}" stroke-width=".7"/>` +
        `<path d="M0 -8.5 C-7.2 -4.8 -8.4 4.8 -5.4 10.8 C-2.4 9 0 9.6 0 12 C0 9.6 2.4 9 5.4 10.8 C8.4 4.8 7.2 -4.8 0 -8.5 Z" fill="${pi}" stroke="#591c42" stroke-width=".8"/>` +
        `<path d="M-2.5 -5 V8 M2.5 -5 V8 M0 -6 V9" stroke="#ffd1ea" stroke-width=".6" opacity=".62"/>` +
        `<path d="M-2.6 9.5 L-4.2 16.5 M0 10.5 L0 18 M2.6 9.5 L4.2 16.5" stroke="${c}" stroke-width="1" stroke-linecap="round"/>` +
        `<circle cx="-4.2" cy="16.8" r="1.3" fill="${ctr}"/><circle cx="0" cy="18.4" r="1.4" fill="${ctr}"/><circle cx="4.2" cy="16.8" r="1.3" fill="${ctr}"/>`;
    } else if (id === 'hydrangea') {
      // 真實繡球花（Hydrangea macrophylla）：圓球狀 9 朵四瓣萼片小花緊密簇生＋中央微珠花心
      const floret = (x, y, sc2, r) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${sc2})">
        ${[0, 90, 180, 270].map(a => `<path d="M0 -.8 C-3.6 -2 -4.8 -6.4 0 -7.6 C4.8 -6.4 3.6 -2 0 -.8 Z" transform="rotate(${a})" fill="${a % 180 === 0 ? po : pi}" stroke="${pd}" stroke-width=".42"/>`).join('')}
        <circle cx="0" cy="0" r="1.25" fill="${ctr}" stroke="${pd}" stroke-width=".28"/>
      </g>`;
      body = `<circle cx="0" cy="0" r="14.5" fill="${meta.bloomColor}" fill-opacity=".22"/>` +
        floret(-8.2, -6.4, .92, 14) + floret(7.8, -6.8, .92, -18) +
        floret(-9.2, 3.8, .9, 32) + floret(9.0, 3.6, .9, -24) +
        floret(0, -10.2, .96, 4) + floret(-3.4, 9.4, .88, 22) + floret(4.2, 9.2, .88, -12) +
        floret(-3.6, -1.6, 1.05, 28) + floret(3.8, -.8, 1.04, -10) + floret(0, 2.2, 1.08, 12);
    } else if (id === 'peony') {
      // 真實芍藥（Paeonia lactiflora）：三層寬闊波浪微缺口絲綢重瓣＋蓬鬆金黃羽狀雄蕊叢
      let p1 = '', p2 = '', p3 = '', stamens = '';
      for (let k = 0; k < 7; k++) {
        const a = k * (360 / 7);
        p1 += `<path d="M0 -1.5 C-8.2 -4 -10.4 -13.2 -3.4 -16.8 Q0 -15.4 3.4 -16.8 C10.4 -13.2 8.2 -4 0 -1.5 Z" transform="rotate(${a})" fill="${po}" stroke="${pd}" stroke-width=".58"/>`;
      }
      for (let k = 0; k < 6; k++) {
        const a = k * 60 + 25;
        p2 += `<path d="M0 -1.2 C-6.4 -3.2 -7.8 -10.8 -2.4 -13.2 Q0 -12 2.4 -13.2 C7.8 -10.8 6.4 -3.2 0 -1.2 Z" transform="rotate(${a})" fill="${pi}" stroke="${pd}" stroke-width=".52"/>`;
      }
      for (let k = 0; k < 5; k++) {
        const a = k * 72 + 12;
        p3 += `<path d="M0 -1 C-4.4 -2.2 -5.2 -7.2 0 -8.8 C5.2 -7.2 4.4 -2.2 0 -1 Z" transform="rotate(${a})" fill="${po}" stroke="${pd}" stroke-width=".45" opacity=".92"/>`;
      }
      for (let k = 0; k < 14; k++) {
        const a = k * (360 / 14);
        stamens += `<line x1="0" y1="0" x2="0" y2="-5.4" transform="rotate(${a})" stroke="${c}" stroke-width=".75"/><circle cx="0" cy="-5.6" r=".95" transform="rotate(${a})" fill="#fff6be"/>`;
      }
      body = `${calyx}${p1}${p2}${p3}${stamens}<circle cx="0" cy="0" r="2.6" fill="${ctr}"/>`;
    } else if (id === 'wisteria') {
      // 真實紫藤（Wisteria sinensis）：下垂圓錐狀蝶形總狀花序，由上至下自然漸縮垂墜
      let tiers = '';
      for (let t = 0; t < 7; t++) {
        const y = -13 + t * 5.1;
        const w = 1.15 - t * 0.125;
        tiers += `<path d="M0 ${y} C${-7.8 * w} ${y - 1.2} ${-8.4 * w} ${y + 5.2} ${-1.2 * w} ${y + 5.8} Z" fill="${t % 2 === 0 ? po : pi}" stroke="${pd}" stroke-width=".5"/>` +
          `<path d="M0 ${y} C${7.8 * w} ${y - 1.2} ${8.4 * w} ${y + 5.2} ${1.2 * w} ${y + 5.8} Z" fill="${t % 2 === 0 ? pi : po}" stroke="${pd}" stroke-width=".5"/>` +
          `<path d="M0 ${y + .6} C${-3.8 * w} ${y + 1.8} ${-3.6 * w} ${y + 6.4} 0 ${y + 7.2} C${3.6 * w} ${y + 6.4} ${3.8 * w} ${y + 1.8} 0 ${y + .6} Z" fill="${po}" stroke="${pd}" stroke-width=".48"/>` +
          `<circle cx="0" cy="${y + 3.2}" r="${(.9 * w).toFixed(2)}" fill="${c}" opacity=".85"/>`;
      }
      body = `<path d="M0 -17 Q1.2 2 0 22" stroke="${st}" stroke-width="1.25" fill="none" stroke-linecap="round"/>${tiers}`;
    } else if (id === 'freesia') {
      // 真實小蒼蘭（Freesia × hybrida）：經典單側弓形梳狀花序，3 朵朝上展開的六裂漏斗小花
      const floret = (x, y, sc2, r) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${sc2})">
        <path d="M0 3.2 C-3 1.2 -5.8 -3.5 -6.2 -8.2 C-2.8 -6.6 -1.4 -4.5 0 -9.6 C1.4 -4.5 2.8 -6.6 6.2 -8.2 C5.8 -3.5 3 1.2 0 3.2 Z" fill="${po}" stroke="${pd}" stroke-width=".62"/>
        <path d="M0 2 C-3.2 -.8 -3.8 -5.4 0 -10.2 C3.8 -5.4 3.2 -.8 0 2 Z" fill="${pi}" stroke="${pd}" stroke-width=".5"/>
        <path d="M-1.2 -2 L-1.8 -6.8 M0 -1.8 V-7.4 M1.2 -2 L1.8 -6.8" stroke="${c}" stroke-width=".65" stroke-linecap="round"/>
      </g>`;
      body = `<path d="M-12 10 Q-2 6 12 4" stroke="${st}" stroke-width="1.5" fill="none" stroke-linecap="round"/>` +
        floret(-8.5, 4.5, 1.05, -18) + floret(.5, 1.5, 1.02, -4) + floret(9.2, .5, .86, 12);
    } else if (id === 'morning_glory') {
      // 真實牽牛花（Ipomoea nil）：五裂連瓣圓形喇叭花冠＋中央五角清澈白星放射紋
      const outerPath = 'M0 -16.8 C6.4 -16.8 11.4 -12.6 15.8 -5.2 C16.6 1.4 13.8 8.2 9.8 13.6 C4.4 16.8 -4.4 16.8 -9.8 13.6 C-13.8 8.2 -16.6 1.4 -15.8 -5.2 C-11.4 -12.6 -6.4 -16.8 0 -16.8 Z';
      let star = '';
      for (let k = 0; k < 5; k++) {
        const a = k * 72;
        star += `<path d="M0 0 L-2.4 -4.2 L0 -15.2 L2.4 -4.2 Z" transform="rotate(${a})" fill="#ffffff" opacity=".84"/>`;
      }
      body = `${calyx}<path d="${outerPath}" fill="${po}" stroke="${pd}" stroke-width=".85"/>` +
        `<circle cx="0" cy="0" r="10.2" fill="${pi}" opacity=".35"/>${star}` +
        `<circle cx="0" cy="0" r="3.4" fill="#fffdf5" stroke="${c}" stroke-width=".85"/><circle cx="0" cy="0" r="1.6" fill="${ctr}"/>`;
    } else if (id === 'magnolia') {
      // 真實白玉蘭／辛夷（Magnolia denudata）：9 片直立厚實湯匙狀玉杯花被片＋淡粉基暈＋直立心皮柱
      body = `${calyx}` +
        `<path d="M0 5 C-11.5 2 -14.5 -8.5 -8.2 -16.2 C-3.2 -12 -1.2 -3.5 0 5 Z" fill="${po}" stroke="${pd}" stroke-width=".72"/>` +
        `<path d="M0 5 C11.5 2 14.5 -8.5 8.2 -16.2 C3.2 -12 1.2 -3.5 0 5 Z" fill="${po}" stroke="${pd}" stroke-width=".72"/>` +
        `<path d="M0 5.5 C-7.5 3.5 -9.5 -10.5 -3.6 -18.2 C-1 -12 0 -4 0 5.5 Z" fill="${pi}" stroke="${pd}" stroke-width=".68"/>` +
        `<path d="M0 5.5 C7.5 3.5 9.5 -10.5 3.6 -18.2 C1 -12 0 -4 0 5.5 Z" fill="${pi}" stroke="${pd}" stroke-width=".68"/>` +
        `<path d="M0 6 C-5.8 4 -6.6 -9.5 0 -18.8 C6.6 -9.5 5.8 4 0 6 Z" fill="#ffffff" stroke="${pd}" stroke-width=".75"/>` +
        `<path d="M-3 4.8 C-1.2 1.8 1.2 1.8 3 4.8 C1.4 6.2 -1.4 6.2 -3 4.8 Z" fill="${b}" opacity=".45"/>` +
        `<path d="M0 -8.5 C-1.4 -5 -1.4 -.5 0 1.5 C1.4 -.5 1.4 -5 0 -8.5 Z" fill="${ctr}" stroke="#8c7a38" stroke-width=".45"/>`;
    } else if (id === 'lotus') {
      // 真實荷花（Nelumbo nucifera）：三層尖頭船形層疊荷瓣（粉尖白基）＋中央平頂金綠蓮蓬與花絲圈
      let back = '', mid = '', front = '', stamens = '';
      for (let k = 0; k < 7; k++) {
        const a = -72 + k * 24;
        back += `<path d="M0 4 C-5.4 -2 -5.8 -11.5 0 -17.8 C5.8 -11.5 5.4 -2 0 4 Z" transform="rotate(${a})" fill="${po}" stroke="${pd}" stroke-width=".62"/>`;
      }
      for (let k = 0; k < 5; k++) {
        const a = -52 + k * 26;
        mid += `<path d="M0 4.5 C-5 -1 -5.2 -9.5 0 -15.4 C5.2 -9.5 5 -1 0 4.5 Z" transform="rotate(${a})" fill="${pi}" stroke="${pd}" stroke-width=".58"/>`;
      }
      for (let k = 0; k < 3; k++) {
        const a = -24 + k * 24;
        front += `<path d="M0 5 C-4.2 .5 -4.4 -6.8 0 -12 C4.4 -6.8 4.2 .5 0 5 Z" transform="rotate(${a})" fill="#fff6f9" stroke="${pd}" stroke-width=".52" opacity=".94"/>`;
      }
      for (let k = 0; k < 10; k++) {
        const a = -68 + k * 15;
        stamens += `<line x1="0" y1="2" x2="0" y2="-6.2" transform="rotate(${a})" stroke="${c}" stroke-width=".68"/><circle cx="0" cy="-6.4" r=".72" transform="rotate(${a})" fill="#fff2a6"/>`;
      }
      body = `${back}${mid}${stamens}<ellipse cx="0" cy="-1.2" rx="4.4" ry="2.6" fill="#d9be4c" stroke="#7a8c42" stroke-width=".7"/><circle cx="-1.6" cy="-1.4" r=".55" fill="#6b7a38"/><circle cx="1.6" cy="-1.4" r=".55" fill="#6b7a38"/><circle cx="0" cy="-.6" r=".55" fill="#6b7a38"/>${front}`;
    } else if (id === 'sakura_double') {
      // 真實八重晚櫻（Prunus serrulata 'Kanzan'）：雙層 10 片濃粉缺口重瓣櫻花＋密集粉金花蕊
      let back = '', front = '', stamens = '';
      for (let k = 0; k < 5; k++) {
        const a = k * 72 + 36;
        back += `<path d="M0 -1.5 C-5.8 -4.4 -8.2 -12.2 -2.8 -16.8 L0 -13.6 L2.8 -16.8 C8.2 -12.2 5.8 -4.4 0 -1.5 Z" transform="rotate(${a})" fill="${po}" stroke="${pd}" stroke-width=".6"/>`;
      }
      for (let k = 0; k < 5; k++) {
        const a = k * 72;
        front += `<path d="M0 -1.2 C-5 -3.6 -6.8 -10.2 -2.2 -13.6 L0 -11 L2.2 -13.6 C6.8 -10.2 5 -3.6 0 -1.2 Z" transform="rotate(${a})" fill="${pi}" stroke="${pd}" stroke-width=".55"/>`;
      }
      for (let k = 0; k < 12; k++) {
        const a = k * 30;
        stamens += `<line x1="0" y1="0" x2="0" y2="-5.5" transform="rotate(${a})" stroke="${c}" stroke-width=".58"/><circle cx="0" cy="-5.8" r=".85" transform="rotate(${a})" fill="#f7cf59"/>`;
      }
      body = `${calyx}${back}${front}${stamens}<circle cx="0" cy="0" r="2.2" fill="${ctr}"/>`;
    } else if (id === 'lily') {
      // 真實香水白百合（Lilium 'Casa Blanca'）：6 片大形外翻披針白花被片＋淡綠花喉＋6 根紅褐丁字花藥
      let outer = '', inner = '', stamens = '';
      for (let k = 0; k < 3; k++) {
        const a = k * 120 + 60;
        outer += `<path d="M0 -1 C-5.2 -4.8 -6 -12.4 0 -18.8 C6 -12.4 5.2 -4.8 0 -1 Z" transform="rotate(${a})" fill="${po}" stroke="${pd}" stroke-width=".68"/><line x1="0" y1="-2" x2="0" y2="-15.5" transform="rotate(${a})" stroke="#b8cc9e" stroke-width=".55" opacity=".75"/>`;
      }
      for (let k = 0; k < 3; k++) {
        const a = k * 120;
        inner += `<path d="M0 -1 C-5.8 -5 -6.6 -12.8 0 -18.5 C6.6 -12.8 5.8 -5 0 -1 Z" transform="rotate(${a})" fill="${pi}" stroke="${pd}" stroke-width=".72"/><line x1="0" y1="-2" x2="0" y2="-15.5" transform="rotate(${a})" stroke="#b8cc9e" stroke-width=".6" opacity=".82"/>`;
      }
      for (let k = 0; k < 6; k++) {
        const a = k * 60 + 20;
        stamens += `<path d="M0 0 Q1.2 -4.6 0 -8.8" transform="rotate(${a})" stroke="#dce6bf" stroke-width=".8" fill="none"/><ellipse cx="0" cy="-9.2" rx="2.1" ry=".95" transform="rotate(${a + 14} 0 -9.2) rotate(${a})" fill="#b54b1c"/>`;
      }
      body = `${outer}${inner}<circle cx="0" cy="0" r="3.4" fill="#d9e8b5"/>${stamens}<circle cx="0" cy="0" r="1.4" fill="#82a854"/>`;
    } else if (id === 'marigold') {
      // 真實金盞花（Calendula officinalis）：24 瓣密集放射細長橘金舌狀重瓣＋深褐橘心管狀花盤
      let outer = '', inner = '';
      for (let k = 0; k < 20; k++) {
        const a = k * 18;
        outer += `<path d="M0 -4 C-2.1 -8.5 -2 -14.8 0 -17.6 C2 -14.8 2.1 -8.5 0 -4 Z" transform="rotate(${a})" fill="${k % 2 === 0 ? po : pi}" stroke="${pd}" stroke-width=".42"/>`;
      }
      for (let k = 0; k < 14; k++) {
        const a = k * (360 / 14) + 9;
        inner += `<path d="M0 -3.2 C-1.8 -6.5 -1.6 -11 0 -13 C1.6 -11 1.8 -6.5 0 -3.2 Z" transform="rotate(${a})" fill="${po}" stroke="${pd}" stroke-width=".38"/>`;
      }
      body = `${calyx}${outer}${inner}<circle cx="0" cy="0" r="4.8" fill="${c}" stroke="${pd}" stroke-width=".85"/><circle cx="0" cy="0" r="2.6" fill="#632908" opacity=".82"/>`;
    } else if (id === 'bellflower') {
      // 真實風鈴草（Campanula medium）：垂掛五尖星口鐘形風鈴花冠＋反折花萼＋三裂淡黃柱頭
      body = `<path d="M-4.2 -11.5 L-7.5 -8.5 M4.2 -11.5 L7.5 -8.5 M0 -12 V-9" stroke="${meta.accent}" stroke-width="1.35" stroke-linecap="round"/>` +
        `<path d="M0 -11.2 C7.2 -10.8 10.6 -4.5 13 6.2 L8.2 4.6 L6.8 10.2 L2.2 6.4 L0 11.4 L-2.2 6.4 L-6.8 10.2 L-8.2 4.6 L-13 6.2 C-10.6 -4.5 -7.2 -10.8 0 -11.2 Z" fill="${po}" stroke="${pd}" stroke-width=".85" stroke-linejoin="round"/>` +
        `<path d="M0 -10.5 C4.2 -8 6.4 -1.8 6.8 5 M0 -10.5 C-4.2 -8 -6.4 -1.8 -6.8 5 M0 -10.5 V6.2" stroke="${pi}" stroke-width=".75" opacity=".72" fill="none"/>` +
        `<path d="M0 -2 V8.6 M0 7.6 L-2.2 9.8 M0 7.6 L2.2 9.8" stroke="${c}" stroke-width="1.05" stroke-linecap="round" fill="none"/>`;
    } else if (id === 'mimosa') {
      // 真實銀葉金合歡（Acacia dealbata）：4 顆毛茸茸明黃圓球絨花簇生於纖枝
      const puff = (x, y, r) => {
        let fuzz = '';
        for (let k = 0; k < 14; k++) {
          const a = k * (360 / 14);
          fuzz += `<line x1="0" y1="0" x2="0" y2="${-(r + 2.2).toFixed(1)}" transform="rotate(${a})" stroke="${k % 2 === 0 ? meta.petalOuter : meta.petalInner}" stroke-width="1.05" stroke-linecap="round"/>`;
        }
        return `<g transform="translate(${x} ${y})">${fuzz}<circle cx="0" cy="0" r="${r}" fill="${po}" stroke="${pd}" stroke-width=".45"/><circle cx="${(-r * .3).toFixed(1)}" cy="${(-r * .3).toFixed(1)}" r="${(r * .35).toFixed(1)}" fill="#fffce0" opacity=".68"/></g>`;
      };
      body = `<path d="M0 10 L-7 -2 M0 10 L7 -3 M0 10 L0 -8 M0 10 L-2 3" stroke="${st}" stroke-width="1.15" stroke-linecap="round"/>` +
        puff(-7.5, -3.5, 5.2) + puff(7.2, -4.5, 5.0) + puff(0, -9.2, 5.6) + puff(1.2, 2.5, 4.8);
    } else if (id === 'cosmos') {
      // 真實波斯菊（Cosmos bipinnatus）：經典 8 片寬闊平展三缺刻鋸齒端絲瓣＋明黃鈕扣花盤
      let petals = '';
      for (let k = 0; k < 8; k++) {
        const a = k * 45;
        petals += `<path d="M0 -3.2 C-3.6 -7.2 -5.8 -12.6 -4.4 -16.8 L-2 -15.4 L0 -17.4 L2 -15.4 L4.4 -16.8 C5.8 -12.6 3.6 -7.2 0 -3.2 Z" transform="rotate(${a})" fill="${k % 2 === 0 ? po : pi}" stroke="${pd}" stroke-width=".52" stroke-linejoin="round"/>` +
          `<line x1="0" y1="-4.5" x2="0" y2="-14.2" transform="rotate(${a})" stroke="${pd}" stroke-width=".34" opacity=".36"/>`;
      }
      body = `${calyx}${petals}<circle cx="0" cy="0" r="4.8" fill="${ctr}" stroke="#c28312" stroke-width=".8"/><circle cx="-1.2" cy="-1.2" r="1.2" fill="#fff7c4" opacity=".78"/>`;
    } else if (id === 'forget_me_not') {
      // 真實勿忘我（Myosotis sylvatica）：4 朵簇生天藍五圓瓣小花＋醒目金黃環形副花冠「花眼」
      const mini = (x, y, sc2, r) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${sc2})">
        ${[0, 72, 144, 216, 288].map(a => `<circle cx="0" cy="-4.6" r="3.4" transform="rotate(${a})" fill="${po}" stroke="${pd}" stroke-width=".42"/>`).join('')}
        <circle cx="0" cy="0" r="2.7" fill="#ffffff" opacity=".9"/><circle cx="0" cy="0" r="2.0" fill="${c}" stroke="#cc8a0c" stroke-width=".4"/><circle cx="0" cy="0" r=".8" fill="#ffffff"/>
      </g>`;
      body = mini(-6.8, -5.6, 1.05, 12) + mini(7.2, -4.4, .98, -18) + mini(-5.4, 6.2, .94, 30) + mini(5.8, 5.4, 1.04, -6) + mini(0, .2, 1.12, 0);
    } else if (id === 'jasmine') {
      // 真實白茉莉（Jasminum sambac）：雙層 8 片微旋風車狀蠟質純白尖瓣＋淡黃綠花喉
      let back = '', front = '';
      for (let k = 0; k < 5; k++) {
        const a = k * 72 + 36;
        back += `<path d="M0 -1.2 C-4 -4.5 -5.4 -10.8 0 -16 C5.4 -10.8 4 -4.5 0 -1.2 Z" transform="rotate(${a})" fill="${po}" stroke="${pd}" stroke-width=".62"/>`;
      }
      for (let k = 0; k < 5; k++) {
        const a = k * 72;
        front += `<path d="M0 -1 C-3.6 -3.8 -4.4 -9.2 .8 -13.4 C4.6 -9.4 3.4 -3.8 0 -1 Z" transform="rotate(${a})" fill="${pi}" stroke="${pd}" stroke-width=".56"/>`;
      }
      body = `${calyx}${back}${front}<circle cx="0" cy="0" r="2.8" fill="#e6ebbd" stroke="${pd}" stroke-width=".45"/><circle cx="0" cy="0" r="1.3" fill="${ctr}"/>`;
    } else if (id === 'poppy') {
      // 真實虞美人（Papaver rhoeas）：4 片薄如蟬翼重疊圓瓣＋經典深墨紫基部斑塊＋淺綠肋紋蒴果
      let petals = '', stamens = '';
      for (let k = 0; k < 4; k++) {
        const a = k * 90 + 45;
        petals += `<path d="M0 -1 C-9.2 -3.2 -12.6 -11.2 -5.8 -15.8 C-1.8 -18 1.8 -18 5.8 -15.8 C12.6 -11.2 9.2 -3.2 0 -1 Z" transform="rotate(${a})" fill="${k % 2 === 0 ? po : pi}" stroke="${pd}" stroke-width=".62"/>` +
          `<ellipse cx="0" cy="-5.2" rx="3.4" ry="2.2" transform="rotate(${a})" fill="#281622" opacity=".84"/>`;
      }
      for (let k = 0; k < 14; k++) {
        const a = k * (360 / 14);
        stamens += `<line x1="0" y1="0" x2="0" y2="-5.4" transform="rotate(${a})" stroke="#2a2433" stroke-width=".65"/><circle cx="0" cy="-5.6" r=".75" transform="rotate(${a})" fill="#46526b"/>`;
      }
      body = `${petals}${stamens}<circle cx="0" cy="0" r="3.4" fill="#9cc26e" stroke="#456629" stroke-width=".75"/>` +
        `${[0, 60, 120].map(a => `<line x1="-2.8" y1="0" x2="2.8" y2="0" transform="rotate(${a})" stroke="#3f5e24" stroke-width=".5"/>`).join('')}`;
    } else if (id === 'hibiscus') {
      // 真實扶桑花（Hibiscus rosa-sinensis）：5 片寬闊波浪紋大花瓣＋深緋脈紋＋醒目伸出長雄蕊柱與五裂紅柱頭
      let petals = '';
      for (let k = 0; k < 5; k++) {
        const a = k * 72;
        petals += `<path d="M0 -1 C-7.4 -3.6 -10.8 -11.5 -4.2 -16.2 Q0 -17.8 4.2 -16.2 C10.8 -11.5 7.4 -3.6 0 -1 Z" transform="rotate(${a})" fill="${po}" stroke="${pd}" stroke-width=".68"/>` +
          `<path d="M0 -2 C-3.2 -5.4 -3.6 -9.8 0 -12.6 C3.6 -9.8 3.2 -5.4 0 -2 Z" transform="rotate(${a})" fill="${pi}" opacity=".55"/>` +
          `<path d="M0 -2 V-13.2 M0 -5 L-3.6 -10.5 M0 -5 L3.6 -10.5" transform="rotate(${a})" stroke="${pd}" stroke-width=".42" opacity=".48"/>`;
      }
      body = `${calyx}${petals}<circle cx="0" cy="0" r="3.8" fill="${pd}" opacity=".68"/>` +
        `<path d="M0 0 Q3.2 -6.5 5.4 -14.8" stroke="#f7e2d4" stroke-width="1.8" stroke-linecap="round" fill="none"/>` +
        `<path d="M0 0 Q3.2 -6.5 5.4 -14.8" stroke="${pd}" stroke-width=".8" stroke-linecap="round" fill="none"/>` +
        `<circle cx="3.2" cy="-10.2" r="1.2" fill="${c}"/><circle cx="5.2" cy="-11.5" r="1.2" fill="${c}"/><circle cx="3.6" cy="-12.8" r="1.2" fill="${c}"/><circle cx="6.2" cy="-13.6" r="1.15" fill="${c}"/>` +
        `<circle cx="5.6" cy="-15.4" r="1.45" fill="#b81d38" stroke="#fff2d6" stroke-width=".35"/>`;
    } else if (id === 'tulip') {
      // 真實鬱金香（Tulipa gesneriana）：六瓣立體重疊高腳杯花冠＋溫潤光澤脈紋＋金黃花蕊
      body = `${calyx}` +
        `<path d="M0 4 C-11 2 -14 -9 -6 -16 C-2 -11 -1 -3 0 4 Z" fill="${po}" stroke="${pd}" stroke-width=".75"/>` +
        `<path d="M0 4 C11 2 14 -9 6 -16 C2 -11 1 -3 0 4 Z" fill="${po}" stroke="${pd}" stroke-width=".75"/>` +
        `<path d="M0 5 C-8 3 -9 -11 0 -18 C9 -11 8 3 0 5 Z" fill="${pi}" stroke="${pd}" stroke-width=".8"/>` +
        `<path d="M0 -16 V3 M-3 -11 C-5 -6 -4 -1 -1 3 M3 -11 C5 -6 4 -1 1 3" stroke="${pd}" stroke-width=".42" opacity=".36" fill="none"/>` +
        `<ellipse cx="-2.2" cy="-7" rx="1.6" ry="4.5" fill="#ffffff" opacity=".28"/>` +
        `<circle cx="0" cy="-3" r="2.2" fill="${ctr}"/>`;
    } else if (id === 'halloween') {
      // 秋夜南瓜花藤：大型五裂捲邊漸層橘金喇叭花＋花脈
      let lobes = '';
      for (let k = 0; k < 5; k++) {
        const a = k * 72;
        lobes += `<path d="M0 0 C-6.8 -4.8 -9.2 -11.5 0 -17.5 C9.2 -11.5 6.8 -4.8 0 0 Z" transform="rotate(${a})" fill="${po}" stroke="${pd}" stroke-width=".75"/>` +
          `<path d="M0 -1.5 C-3.2 -5 -3.6 -9 0 -13 C3.6 -9 3.2 -5 0 -1.5 Z" transform="rotate(${a})" fill="${pi}" opacity=".82"/>` +
          `<line x1="0" y1="-2" x2="0" y2="-14.5" transform="rotate(${a})" stroke="${pd}" stroke-width=".45" opacity=".5"/>`;
      }
      body = `${calyx}${lobes}<circle cx="0" cy="0" r="3.8" fill="${ctr}"/>`;
    } else {
      // 朱砂寒梅 / 金蕊迎春花：重瓣五／六瓣立體漸層花冠＋繁密金蕊
      const count = id === 'new_year' ? 6 : 5;
      const step = 360 / count;
      let outer = '', inner = '', stamens = '';
      for (let k = 0; k < count; k++) {
        const a = k * step;
        outer += `<path d="M0 -1.5 C-6.4 -3.8 -8 -12.6 0 -16 C8 -12.6 6.4 -3.8 0 -1.5 Z" transform="rotate(${a})" fill="${po}" stroke="${pd}" stroke-width=".7"/>` +
          `<path d="M0 -2.5 V-12.5" transform="rotate(${a})" stroke="${pd}" stroke-width=".38" opacity=".42"/>`;
        inner += `<path d="M0 -1.2 C-3.8 -2.6 -4.6 -8.4 0 -10.5 C4.6 -8.4 3.8 -2.6 0 -1.2 Z" transform="rotate(${a + step / 2})" fill="${pi}" stroke="${pd}" stroke-width=".5"/>`;
      }
      for (let k = 0; k < 12; k++) {
        const a = k * 30;
        stamens += `<line x1="0" y1="0" x2="0" y2="-6.4" transform="rotate(${a})" stroke="${c}" stroke-width=".7"/><circle cx="0" cy="-6.8" r="1.05" transform="rotate(${a})" fill="${ctr}"/>`;
      }
      body = `${calyx}${outer}${inner}${stamens}<circle cx="0" cy="0" r="2.7" fill="${ctr}"/>`;
    }

    return `<g class="ornate-flower flower-${id}" transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(${rot}) scale(${scale.toFixed(2)})" opacity="${op}" filter="url(#${uid}_sh)">${body}</g>`;
  }

  // ========================================================================
  // 100% 實體相連之父子樹狀結構（所有側枝、葉柄、花梗皆以貝茲曲線 t 座標精準銜接，絕不斷裂懸空）
  // ========================================================================
  function getSpeciesTree(meta) {
    const id = meta.flowerStyle || meta.id;
    // 共用樹狀建構器：main 為根部主幹；subs[] 從 main(attachT) 實體分出；pedicels[] 從指定枝條(t) 抽出真實花梗
    if (id === 'lavender') {
      return {
        leafStyle: 'narrow',
        tufted: true,
        trunk: { x1: 160, y1: 114, cx: 158, cy: 72, x2: 162, y2: 30, w1: 2.8, w2: 1.0, bloomOrder: 0, bloomScale: 1.16,
          leaves: [{ minDay: 1, t: .06, ang: -24, s: .84 }, { minDay: 1, t: .06, ang: 24, s: .84 }] },
        subs: [
          { minDay: 2, attachT: .04, dx: -32, dy: -74, bendX: -8, bendY: -36, w1: 2.3, w2: .9, bloomOrder: 1, bloomScale: 1.04, leaves: [{ minDay: 2, t: .12, ang: -40, s: .86 }] },
          { minDay: 3, attachT: .04, dx: 34, dy: -76, bendX: 10, bendY: -36, w1: 2.3, w2: .9, bloomOrder: 2, bloomScale: 1.04, leaves: [{ minDay: 3, t: .12, ang: 42, s: .86 }] },
          { minDay: 4, attachT: .03, dx: -54, dy: -58, bendX: -24, bendY: -22, w1: 2.1, w2: .85, bloomOrder: 3, bloomScale: .94, leaves: [{ minDay: 4, t: .15, ang: -56, s: .8 }] },
          { minDay: 5, attachT: .03, dx: 48, dy: -56, bendX: 22, bendY: -20, w1: 2.1, w2: .85, bloomOrder: 4, bloomScale: .94, leaves: [{ minDay: 5, t: .15, ang: 56, s: .8 }] },
          { minDay: 6, attachT: .05, dx: -16, dy: -62, bendX: -6, bendY: -30, w1: 2.0, w2: .85, bloomOrder: 5, bloomScale: .92, leaves: [] },
          { minDay: 6, attachT: .05, dx: 18, dy: -60, bendX: 6, bendY: -28, w1: 2.0, w2: .85, bloomOrder: 6, bloomScale: .92, leaves: [] },
          { minDay: 6, attachT: .03, dx: -40, dy: -44, bendX: -18, bendY: -18, w1: 1.8, w2: .8, bloomOrder: 7, bloomScale: .84, leaves: [] }
        ],
        pedicels: []
      };
    }

    if (id === 'lily_valley' || id === 'bellflower') {
      return {
        leafStyle: 'broad_blade',
        trunk: { x1: 158, y1: 114, cx: 146, cy: 50, x2: 100, y2: 30, w1: 2.6, w2: .9, bloomOrder: 0, bloomScale: .96, leaves: [] },
        subs: [
          { minDay: 3, attachT: .05, dx: 48, dy: -82, bendX: 14, bendY: -56, w1: 2.4, w2: .9, bloomOrder: 2, bloomScale: .96, leaves: [] },
          { minDay: 5, attachT: .06, dx: -18, dy: -90, bendX: -4, bendY: -56, w1: 2.2, w2: .85, bloomOrder: 5, bloomScale: .95, leaves: [] }
        ],
        // 鈴蘭沿著弓形花梗垂掛出真實小花梗
        pedicels: [
          { parent: 0, t: .72, dx: -6, dy: 9, bendX: -5, bendY: 3, bloomOrder: 1, bloomScale: 1.02, r: 10 },
          { parent: 0, t: .52, dx: -8, dy: 11, bendX: -6, bendY: 4, bloomOrder: 4, bloomScale: .94, r: 14 },
          { parent: 1, t: .72, dx: 6, dy: 9, bendX: 5, bendY: 3, bloomOrder: 3, bloomScale: .98, r: -10 },
          { parent: 1, t: .52, dx: 8, dy: 11, bendX: 6, bendY: 4, bloomOrder: 6, bloomScale: .9, r: -14 },
          { parent: 2, t: .68, dx: -5, dy: 9, bendX: -4, bendY: 3, bloomOrder: 7, bloomScale: .88, r: 8 }
        ]
      };
    }

    if (id === 'dragon_boat' || id === 'freesia' || id === 'tulip' || id === 'lily') {
      return {
        leafStyle: 'sword',
        trunk: { x1: 160, y1: 114, cx: 159, cy: 68, x2: 162, y2: 24, w1: 3.4, w2: 1.1, bloomOrder: 0, bloomScale: 1.18, leaves: [] },
        subs: [
          { minDay: 3, attachT: .06, dx: -44, dy: -74, bendX: -20, bendY: -36, w1: 2.7, w2: 1.0, bloomOrder: 1, bloomScale: 1.02, leaves: [] },
          { minDay: 4, attachT: .06, dx: 42, dy: -74, bendX: 20, bendY: -36, w1: 2.7, w2: 1.0, bloomOrder: 2, bloomScale: 1.02, leaves: [] }
        ],
        pedicels: [
          { parent: 1, t: .58, dx: 10, dy: -14, bendX: 4, bendY: -8, bloomOrder: 3, bloomScale: .92, r: -6 },
          { parent: 2, t: .58, dx: -10, dy: -14, bendX: -4, bendY: -8, bloomOrder: 4, bloomScale: .92, r: 6 },
          { parent: 1, t: .36, dx: -18, dy: -14, bendX: -10, bendY: -8, bloomOrder: 5, bloomScale: .84, r: -14 }
        ]
      };
    }

    if (id === 'fathers_day') {
      return {
        leafStyle: 'heart',
        trunk: { x1: 158, y1: 114, cx: 155, cy: 72, x2: 166, y2: 28, w1: 4.8, w2: 1.8, bloomOrder: 0, bloomScale: 1.28,
          leaves: [
            { minDay: 1, t: .22, ang: -48, s: .72 }, { minDay: 2, t: .28, ang: 50, s: .82 },
            { minDay: 3, t: .46, ang: -56, s: .94 }, { minDay: 4, t: .52, ang: 54, s: .92 }
          ] },
        subs: [
          { minDay: 3, attachT: .32, dx: -44, dy: -42, bendX: -24, bendY: -18, w1: 3.1, w2: 1.2, bloomOrder: 1, bloomScale: 1.02,
            leaves: [{ minDay: 5, t: .46, ang: -64, s: .8 }] },
          { minDay: 4, attachT: .38, dx: 44, dy: -42, bendX: 24, bendY: -18, w1: 3.1, w2: 1.2, bloomOrder: 2, bloomScale: 1.02,
            leaves: [{ minDay: 6, t: .46, ang: 62, s: .8 }] }
        ],
        pedicels: [
          { parent: 1, t: .54, dx: 6, dy: 14, bendX: 2, bendY: 8, bloomOrder: 3, bloomScale: .86, r: -8 },
          { parent: 2, t: .54, dx: -6, dy: 16, bendX: -2, bendY: 9, bloomOrder: 4, bloomScale: .86, r: 8 }
        ]
      };
    }

    if (id === 'christmas') {
      return {
        leafStyle: 'holly',
        trunk: { x1: 158, y1: 114, cx: 155, cy: 74, x2: 168, y2: 30, w1: 4.0, w2: 1.3, bloomOrder: 0, bloomScale: 1.22,
          leaves: [
            { minDay: 1, t: .22, ang: -44, s: .74 }, { minDay: 2, t: .26, ang: 46, s: .82 },
            { minDay: 3, t: .46, ang: -54, s: .98 }, { minDay: 4, t: .50, ang: 54, s: .96 }
          ] },
        subs: [
          { minDay: 3, attachT: .32, dx: -42, dy: -40, bendX: -22, bendY: -16, w1: 2.7, w2: 1.0, bloomOrder: 1, bloomScale: 1.02,
            leaves: [{ minDay: 5, t: .48, ang: -70, s: .88 }] },
          { minDay: 4, attachT: .38, dx: 42, dy: -38, bendX: 22, bendY: -14, w1: 2.7, w2: 1.0, bloomOrder: 2, bloomScale: 1.02,
            leaves: [{ minDay: 6, t: .48, ang: 70, s: .88 }] },
          { minDay: 5, attachT: .58, dx: -26, dy: -38, bendX: -14, bendY: -22, w1: 2.1, w2: .9, bloomOrder: 3, bloomScale: .9, leaves: [] }
        ],
        pedicels: [
          { parent: 2, t: .62, dx: 12, dy: 16, bendX: 8, bendY: 7, bloomOrder: 4, bloomScale: .88, r: 12 },
          { parent: 0, t: .66, dx: -14, dy: 4, bendX: -8, bendY: -2, bloomOrder: 5, bloomScale: .86, r: -6 }
        ]
      };
    }

    if (id === 'halloween' || id === 'morning_glory') {
      return {
        leafStyle: 'heart',
        vine: true,
        trunk: { x1: 156, y1: 114, cx: 158, cy: 70, x2: 172, y2: 24, w1: 3.6, w2: 1.0, bloomOrder: 0, bloomScale: 1.14,
          leaves: [
            { minDay: 1, t: .22, ang: -42, s: .68 }, { minDay: 2, t: .30, ang: 48, s: .78 },
            { minDay: 5, t: .58, ang: -38, s: .76 }
          ] },
        subs: [
          { minDay: 3, attachT: .24, dx: -50, dy: -48, bendX: -26, bendY: -18, w1: 2.7, w2: .9, bloomOrder: 1, bloomScale: 1.0,
            leaves: [{ minDay: 3, t: .48, ang: -56, s: .9 }, { minDay: 5, t: .74, ang: -64, s: .76 }] },
          { minDay: 4, attachT: .28, dx: 46, dy: -56, bendX: 24, bendY: -24, w1: 2.7, w2: .9, bloomOrder: 2, bloomScale: 1.0,
            leaves: [{ minDay: 4, t: .48, ang: 56, s: .9 }, { minDay: 6, t: .74, ang: 60, s: .76 }] },
          { minDay: 5, attachT: .54, dx: -26, dy: -38, bendX: -14, bendY: -22, w1: 2.1, w2: .8, bloomOrder: 3, bloomScale: .92, leaves: [] }
        ],
        pedicels: [
          { parent: 2, t: .46, dx: 20, dy: 6, bendX: 12, bendY: 2, bloomOrder: 4, bloomScale: .88, r: 16 }
        ]
      };
    }

    if (id === 'spring_festival' || id === 'qingming' || id === 'sakura_double' || id === 'magnolia' || id === 'wisteria') {
      return {
        leafStyle: 'serrated',
        trunk: { x1: 146, y1: 114, cx: 162, cy: 74, x2: 192, y2: 24, w1: 4.4, w2: 1.2, bloomOrder: 0, bloomScale: 1.16,
          leaves: id === 'qingming' ? [{ minDay: 2, t: .74, ang: 42, s: .76 }, { minDay: 5, t: .54, ang: -34, s: .72 }] : [] },
        subs: [
          { minDay: 2, attachT: .36, dx: -56, dy: -38, bendX: -28, bendY: -14, w1: 3.1, w2: 1.0, bloomOrder: 1, bloomScale: 1.04,
            leaves: id === 'qingming' ? [{ minDay: 3, t: .48, ang: -54, s: .74 }] : [] },
          { minDay: 3, attachT: .62, dx: 36, dy: -16, bendX: 18, bendY: -10, w1: 2.5, w2: .9, bloomOrder: 3, bloomScale: .96,
            leaves: id === 'qingming' ? [{ minDay: 4, t: .55, ang: 60, s: .7 }] : [] },
          { minDay: 4, attachT: .24, dx: -44, dy: -16, bendX: -22, bendY: -4, w1: 2.4, w2: .9, bloomOrder: 4, bloomScale: .92, leaves: [] },
          { minDay: 5, attachT: .56, dx: -26, dy: -42, bendX: -12, bendY: -22, w1: 2.2, w2: .8, bloomOrder: 2, bloomScale: 1.0, leaves: [] }
        ],
        pedicels: [
          { parent: 0, t: .66, dx: -6, dy: -8, bendX: -3, bendY: -4, bloomOrder: 5, bloomScale: .94, r: 6 },
          { parent: 1, t: .52, dx: 4, dy: -10, bendX: 2, bendY: -5, bloomOrder: 6, bloomScale: .88, r: -8 },
          { parent: 2, t: .54, dx: 6, dy: 12, bendX: 4, bendY: 6, bloomOrder: 7, bloomScale: .86, r: 10 }
        ]
      };
    }

    // 其餘花卉依真實植物葉型對應（圓葉／羽狀複葉／披針細葉／鋸齒葉／卵圓葉）
    const leafStyle = (id === 'eucalyptus' || id === 'lotus') ? 'coin'
      : (id === 'chamomile' || id === 'cosmos' || id === 'mimosa' || id === 'marigold' || id === 'poppy') ? 'fern'
        : (id === 'olive' || id === 'mothers_day' || id === 'new_year') ? 'narrow'
          : (id === 'camellia' || id === 'valentine' || id === 'mid_autumn' || id === 'hydrangea' || id === 'peony' || id === 'hibiscus') ? 'serrated' : 'ovate';

    return {
      leafStyle,
      trunk: {
        x1: 152, y1: 114, cx: 156, cy: 72, x2: 178, y2: 22, w1: 3.8, w2: 1.0, bloomOrder: 0, bloomScale: 1.16,
        leaves: [
          { minDay: 1, t: .20, ang: -46, s: .78 }, { minDay: 1, t: .24, ang: 48, s: .76 },
          { minDay: 2, t: .40, ang: -50, s: .92 }, { minDay: 2, t: .46, ang: 48, s: .90 },
          { minDay: 5, t: .72, ang: -36, s: .82 }, { minDay: 6, t: .80, ang: 34, s: .78 }
        ]
      },
      subs: [
        {
          minDay: 3, attachT: .34, dx: -52, dy: -40, bendX: -26, bendY: -14, w1: 2.6, w2: .88, bloomOrder: 1, bloomScale: 1.0,
          leaves: [{ minDay: 3, t: .38, ang: -56, s: .88 }, { minDay: 3, t: .68, ang: -48, s: .82 }, { minDay: 5, t: .52, ang: 24, s: .76 }]
        },
        {
          minDay: 4, attachT: .56, dx: 42, dy: -36, bendX: 20, bendY: -16, w1: 2.4, w2: .85, bloomOrder: 2, bloomScale: 1.0,
          leaves: [{ minDay: 4, t: .40, ang: 52, s: .88 }, { minDay: 4, t: .70, ang: 46, s: .80 }]
        },
        {
          minDay: 5, attachT: .48, dx: -30, dy: -46, bendX: -16, bendY: -22, w1: 2.2, w2: .82, bloomOrder: 3, bloomScale: .96,
          leaves: [{ minDay: 5, t: .52, ang: -32, s: .80 }]
        },
        {
          minDay: 6, attachT: .28, dx: 46, dy: -22, bendX: 24, bendY: -6, w1: 2.1, w2: .82, bloomOrder: 4, bloomScale: .92,
          leaves: [{ minDay: 6, t: .46, ang: 62, s: .84 }, { minDay: 6, t: .74, ang: 56, s: .76 }]
        }
      ],
      pedicels: [
        { parent: 0, t: .64, dx: -12, dy: -12, bendX: -6, bendY: -5, bloomOrder: 5, bloomScale: .92, r: -8 },
        { parent: 1, t: .56, dx: -6, dy: 16, bendX: -4, bendY: 8, bloomOrder: 6, bloomScale: .86, r: -14 },
        { parent: 2, t: .56, dx: 8, dy: 14, bendX: 5, bendY: 6, bloomOrder: 7, bloomScale: .88, r: 10 }
      ]
    };
  }

  // 主頁背景整合寫實植物 SVG（所有枝條、葉片、花苞與花朵皆實體連接並隨父枝條自然連帶搖動）
  function renderBotanicalSvg(view) {
    const stage = view?.stage || 'seed';
    const effect = view?.effect || 'none';
    const isAfterglow = stage === 'afterglow';
    const watered = !!view?.wateredToday;
    const isHoliday = !!view?.isHoliday;
    const meta = getSpeciesMeta(view?.speciesId || view?.holidayId || view?.plantName);
    const bloom = view?.bloomColor || meta.bloomColor;

    let step = Number.isInteger(view?.days) ? view.days : (stage === 'full_bloom' || stage === 'afterglow' ? 14 : stage === 'first_bloom' ? 7 : 1);
    if (isHoliday) {
      if (stage === 'full_bloom' || stage === 'afterglow') step = 14;
      else step = Math.max(0, Math.min(6, step));
    } else {
      step = Math.max(0, Math.min(14, step));
    }
    const uid = `b_${meta.id}_d${step}_${watered ? 'w' : 'd'}`;
    const tree = getSpeciesTree(meta);
    const defs = buildSpeciesDefs(meta, uid, watered, stage);

    const totalSlots = 1 + tree.subs.length + tree.pedicels.length;
    const openCount = step >= 14 ? totalSlots : step >= 7 ? Math.min(totalSlots, step - 6) : 0;
    const budLimit = step === 5 ? 2 : step === 6 ? Math.min(5, totalSlots) : step >= 7 ? Math.min(totalSlots, openCount + 2) : 0;
    const bloomScaleBoost = step >= 14 ? 1.08 : step >= 7 ? 0.94 + (step - 7) * 0.02 : 1;

    // 漸進長出動畫：比對澆水前步數 growFromStep，僅對「新長出的枝條／葉片／花苞／花朵」套用平滑舒展動畫
    const prevStep = Number.isInteger(view?.growFromStep) ? view.growFromStep : null;
    const isGrowing = prevStep !== null && step > prevStep;
    const prevOpenCount = !isGrowing ? openCount : (prevStep >= 14 ? totalSlots : prevStep >= 7 ? Math.min(totalSlots, prevStep - 6) : 0);
    const prevBudLimit = !isGrowing ? budLimit : (prevStep === 5 ? 2 : prevStep === 6 ? Math.min(5, totalSlots) : prevStep >= 7 ? Math.min(totalSlots, prevOpenCount + 2) : 0);
    const wrapGrow = (cls, ox, oy, delaySec, content) => `<g class="grow-emerge ${cls}" style="transform-origin:${ox.toFixed(1)}px ${oy.toFixed(1)}px;--grow-d:${delaySec.toFixed(2)}s">${content}</g>`;

    const renderBloomAt = (order, x, y, baseScale, rot = 0) => {
      if (order >= budLimit) return '';
      const delay = (0.06 + order * 0.08).toFixed(2);
      const dir = order % 2 === 0 ? -1 : 1;
      if (order < openCount) {
        const finalRot = rot + (isAfterglow ? (order % 2 === 0 ? 12 : -12) : 0);
        const flowerSvg = drawRealisticFlower(meta, uid, x, y, baseScale * bloomScaleBoost, finalRot, isAfterglow ? .92 : 1);
        const inner = (isGrowing && order >= prevOpenCount)
          ? wrapGrow('grow-bloom', x, y, 0.24 + (order - prevOpenCount) * 0.14, flowerSvg)
          : flowerSvg;
        return `<g class="sway-bloom" style="transform-origin:${x.toFixed(1)}px ${y.toFixed(1)}px;--sway-d:${delay}s;--sway-dir:${dir}">${inner}</g>`;
      }
      const budSc = step === 5 ? 0.72 : (order === 0 ? 1.02 : 0.88);
      const budSvg = drawRealisticBud(meta, uid, x, y, budSc, rot);
      const inner = (isGrowing && order >= prevBudLimit)
        ? wrapGrow('grow-bud', x, y, 0.34 + Math.max(0, order - prevBudLimit) * 0.12, budSvg)
        : budSvg;
      return `<g class="sway-bloom" style="transform-origin:${x.toFixed(1)}px ${y.toFixed(1)}px;--sway-d:${delay}s;--sway-dir:${dir}">${inner}</g>`;
    };

    let plantTreeHtml = '';
    if (step === 0) {
      plantTreeHtml = `<ellipse cx="160" cy="111" rx="7.5" ry="4.6" fill="url(#${uid}_stem)" stroke="${meta.stemDark}" stroke-width=".9"/>` +
        `<path d="M160 107 C160 100 163 95 167 91" stroke="${meta.leafColor}" stroke-width="1.8" stroke-linecap="round" fill="none"/>` +
        `<path d="M162 98 C156 96 155 91 159 88 C163 90 164 94 162 98 Z" fill="url(#${uid}_leaf)" stroke="${meta.stemDark}" stroke-width=".7"/>`;
    } else {
      // 特殊基底葉（鈴蘭寬葉、菖蒲劍葉）
      let baseBlades = '';
      if (tree.leafStyle === 'broad_blade') {
        const sc = 0.58 + Math.min(6, step) * 0.07;
        baseBlades = `<g transform="translate(159 114) scale(${sc.toFixed(2)}) translate(-159 -114)">` +
          `<g class="sway-branch" style="transform-origin:156px 114px;--sway-d:0s;--sway-dir:-1"><path d="M156 114 C130 94 114 58 124 20 C145 42 156 76 158 114 Z" fill="url(#${uid}_leaf)" stroke="${meta.stemDark}" stroke-width="1.1"/><path d="M155 110 C138 82 128 54 127 26 M153 102 C144 78 138 56 134 36" stroke="${meta.leafLight}" stroke-width=".7" opacity=".75" fill="none"/></g>` +
          (step >= 2 ? `<g class="sway-branch" style="transform-origin:162px 114px;--sway-d:.14s;--sway-dir:1"><path d="M162 114 C188 94 204 62 198 26 C178 46 166 78 160 114 Z" fill="url(#${uid}_leaf2)" stroke="${meta.stemDark}" stroke-width="1.1"/><path d="M163 110 C180 84 191 58 195 34" stroke="${meta.leafLight}" stroke-width=".7" opacity=".75" fill="none"/></g>` : '') +
          `</g>`;
      } else if (tree.leafStyle === 'sword') {
        const sc = 0.60 + Math.min(6, step) * 0.068;
        baseBlades = `<g transform="translate(160 114) scale(${sc.toFixed(2)}) translate(-160 -114)">` +
          `<g class="sway-branch" style="transform-origin:155px 114px;--sway-d:0s;--sway-dir:-1"><path d="M152 114 Q138 70 130 18 Q146 64 158 114 Z" fill="url(#${uid}_leaf)" stroke="${meta.stemDark}" stroke-width="1"/></g>` +
          (step >= 2 ? `<g class="sway-branch" style="transform-origin:165px 114px;--sway-d:.12s;--sway-dir:1"><path d="M162 114 Q176 68 190 18 Q179 70 168 114 Z" fill="url(#${uid}_leaf2)" stroke="${meta.stemDark}" stroke-width="1"/></g>` : '') +
          (step >= 4 ? `<g class="sway-branch" style="transform-origin:150px 114px;--sway-d:.22s;--sway-dir:-1"><path d="M148 114 Q124 80 104 44 Q130 74 154 114 Z" fill="url(#${uid}_leaf)" stroke="${meta.stemDark}" stroke-width=".9"/></g>` : '') +
          (step >= 5 ? `<g class="sway-branch" style="transform-origin:168px 114px;--sway-d:.3s;--sway-dir:1"><path d="M166 114 Q192 80 212 46 Q188 80 170 114 Z" fill="url(#${uid}_leaf2)" stroke="${meta.stemDark}" stroke-width=".9"/></g>` : '') +
          `</g>`;
      }

      // 主幹依天數使用精準 De Casteljau 子曲線成長（Day 1 = 0.56 -> Day 6+ = 1.0）
      const trunkFrac = step < 6 ? 0.56 + (step - 1) * 0.088 : 1;
      const trunkGeom = subQuad(tree.trunk.x1, tree.trunk.y1, tree.trunk.cx, tree.trunk.cy, tree.trunk.x2, tree.trunk.y2, trunkFrac);

      // 輔助函式：在指定枝條實際曲線上掛載葉片與次級花梗，全部嵌套於該枝條內！
      const renderBranchLeaves = (geom, leavesList, baseDelay) => (leavesList || []).map((lf, idx) => {
        if (step < lf.minDay) return '';
        const pt = evalQuad(geom.x1, geom.y1, geom.cx, geom.cy, geom.x2, geom.y2, Math.min(0.92, lf.t));
        const ls = lf.s * Math.min(1.06, 0.78 + (step - lf.minDay) * 0.08);
        const dir = lf.ang < 0 ? -1 : 1;
        const delay = (baseDelay + (idx % 5) * 0.07).toFixed(2);
        const leafSvg = drawRealisticLeaf(meta, uid, pt.x, pt.y, lf.ang, ls, tree.leafStyle);
        const inner = (isGrowing && lf.minDay > prevStep)
          ? wrapGrow('grow-leaf', pt.x, pt.y, 0.28 + (idx % 4) * 0.09, leafSvg)
          : leafSvg;
        return `<g class="sway-leaf" style="transform-origin:${pt.x.toFixed(1)}px ${pt.y.toFixed(1)}px;--sway-d:${delay}s;--sway-dir:${dir}">${inner}</g>`;
      }).join('');

      const renderBranchPedicels = (parentIndex, geom) => tree.pedicels
        .filter(p => p.parent === parentIndex && p.bloomOrder < budLimit)
        .map(p => {
          const base = evalQuad(geom.x1, geom.y1, geom.cx, geom.cy, geom.x2, geom.y2, p.t);
          const tx = base.x + p.dx, ty = base.y + p.dy;
          const cx = base.x + p.bendX, cy = base.y + p.bendY;
          const stalk = drawTaperBranch(uid, base.x, base.y, cx, cy, tx, ty, 1.5, 0.75);
          const flower = renderBloomAt(p.bloomOrder, tx, ty, p.bloomScale, p.r || 0);
          const body = (isGrowing && p.bloomOrder >= prevBudLimit)
            ? wrapGrow('grow-branch', base.x, base.y, 0.16, `${stalk}${flower}`)
            : `${stalk}${flower}`;
          return `<g class="sway-pedicel">${body}</g>`;
        }).join('');

      // 繪製所有從主幹實體分出的側枝（每一條皆精確落在 trunkGeom 曲線上，並嵌套在主幹群組中！）
      const subsHtml = tree.subs.map((sub, idx) => {
        if (step < sub.minDay) return '';
        // 側枝起點嚴格取主幹實際曲線上的點（隨主幹長高自動鎖定附著點，0.0px 斷裂！）
        const anchorT = Math.min(0.86, sub.attachT / trunkFrac);
        const start = evalQuad(trunkGeom.x1, trunkGeom.y1, trunkGeom.cx, trunkGeom.cy, trunkGeom.x2, trunkGeom.y2, anchorT);
        const subFrac = Math.min(1, 0.68 + (step - sub.minDay) * 0.16);
        const fullEnd = { x: start.x + sub.dx, y: start.y + sub.dy };
        const fullCtrl = { x: start.x + sub.bendX, y: start.y + sub.bendY };
        const subGeom = subQuad(start.x, start.y, fullCtrl.x, fullCtrl.y, fullEnd.x, fullEnd.y, subFrac);
        const dir = sub.dx < 0 ? -1 : 1;
        const delay = (0.08 + idx * 0.09).toFixed(2);
        const subStem = drawTaperBranch(uid, subGeom.x1, subGeom.y1, subGeom.cx, subGeom.cy, subGeom.x2, subGeom.y2, sub.w1, sub.w2);
        const subLeaves = renderBranchLeaves(subGeom, sub.leaves, 0.1 + idx * 0.06);
        const subPedicels = renderBranchPedicels(idx + 1, subGeom);
        const subBloom = renderBloomAt(sub.bloomOrder, subGeom.x2, subGeom.y2, sub.bloomScale, sub.dx < 0 ? -10 : 10);
        const subInner = `${subStem}${subLeaves}${subPedicels}${subBloom}`;
        const wrapped = (isGrowing && sub.minDay > prevStep)
          ? wrapGrow('grow-branch', start.x, start.y, 0.12 + idx * 0.05, subInner)
          : subInner;
        return `<g class="sway-branch sway-sub" style="transform-origin:${start.x.toFixed(1)}px ${start.y.toFixed(1)}px;--sway-d:${delay}s;--sway-dir:${dir}">${wrapped}</g>`;
      }).join('');

      // 捲鬚與萬聖節南瓜
      let vineExtra = '';
      if (tree.vine && step >= 4) {
        const vp = evalQuad(trunkGeom.x1, trunkGeom.y1, trunkGeom.cx, trunkGeom.cy, trunkGeom.x2, trunkGeom.y2, 0.52);
        vineExtra += `<g class="sway-leaf" style="transform-origin:${vp.x.toFixed(1)}px ${vp.y.toFixed(1)}px;--sway-d:.18s;--sway-dir:-1"><path d="M${vp.x.toFixed(1)} ${vp.y.toFixed(1)} C${(vp.x - 16).toFixed(1)} ${(vp.y - 4).toFixed(1)} ${(vp.x - 18).toFixed(1)} ${(vp.y - 14).toFixed(1)} ${(vp.x - 10).toFixed(1)} ${(vp.y - 14).toFixed(1)} C${(vp.x - 5).toFixed(1)} ${(vp.y - 14).toFixed(1)} ${(vp.x - 5).toFixed(1)} ${(vp.y - 7).toFixed(1)} ${(vp.x - 11).toFixed(1)} ${(vp.y - 7).toFixed(1)}" stroke="${meta.accent}" stroke-width="1.2" fill="none" stroke-linecap="round"/></g>`;
      }
      const pumpkinHtml = (tree.vine && step >= 7)
        ? `<g transform="translate(154 101) scale(${step >= 14 ? 1.05 : 0.78})" filter="url(#${uid}_sh)"><ellipse cx="0" cy="0" rx="13.5" ry="9.5" fill="url(#${uid}_po)" stroke="${meta.petalDeep}" stroke-width="1"/><ellipse cx="0" cy="0" rx="7.5" ry="9.5" fill="#f59a38" fill-opacity=".65" stroke="${meta.petalDeep}" stroke-width=".85"/><ellipse cx="0" cy="0" rx="3" ry="9.5" fill="#ffd06b" fill-opacity=".55"/><path d="M0 -9 C1 -14 5 -15 7 -13" stroke="${meta.accent}" stroke-width="1.8" stroke-linecap="round" fill="none"/></g>`
        : '';

      const trunkStem = drawTaperBranch(uid, trunkGeom.x1, trunkGeom.y1, trunkGeom.cx, trunkGeom.cy, trunkGeom.x2, trunkGeom.y2, tree.trunk.w1, tree.trunk.w2);
      const trunkLeaves = renderBranchLeaves(trunkGeom, tree.trunk.leaves, 0.04);
      const trunkPedicels = renderBranchPedicels(0, trunkGeom);
      const trunkBloom = renderBloomAt(tree.trunk.bloomOrder, trunkGeom.x2, trunkGeom.y2, tree.trunk.bloomScale, 0);

      // 整株以根部為父軸心，側枝、葉片、花梗與花朵皆嵌套跟隨，搖動時絕不分離斷裂！
      const trunkInner = `${trunkStem}${subsHtml}${trunkLeaves}${vineExtra}${trunkPedicels}${trunkBloom}`;
      const trunkBody = (isGrowing && (prevStep <= 0 || step <= 6))
        ? wrapGrow(prevStep <= 0 ? 'grow-sprout' : 'grow-trunk', trunkGeom.x1, trunkGeom.y1, 0.04, trunkInner)
        : trunkInner;
      plantTreeHtml = `${baseBlades}<g class="sway-branch sway-trunk" style="transform-origin:${trunkGeom.x1}px ${trunkGeom.y1}px;--sway-d:0s;--sway-dir:-1">${trunkBody}</g>${pumpkinHtml}`;
    }

    let accents = '';
    if (isAfterglow) {
      accents += `<g class="botanical-afterglow-petals" fill="url(#${uid}_po)" stroke="${meta.petalDeep}" stroke-width=".45" opacity=".78">
        <ellipse cx="84" cy="76" rx="4.8" ry="2.4" transform="rotate(-24 84 76)"/>
        <ellipse cx="118" cy="98" rx="4.2" ry="2.1" transform="rotate(18 118 98)"/>
        <ellipse cx="192" cy="96" rx="4.4" ry="2.2" transform="rotate(-15 192 96)"/>
        <ellipse cx="138" cy="64" rx="3.4" ry="1.8" transform="rotate(32 138 64)"/>
        <circle cx="164" cy="40" r="2.8" fill="${meta.centerColor}" stroke="none"/>
        <circle cx="186" cy="54" r="2.4" fill="${meta.centerColor}" stroke="none"/>
      </g>`;
    }

    if (effect === 'snow') {
      accents += `<g class="botanical-fx botanical-fx-snow" stroke="currentColor" fill="currentColor" opacity=".55"><path d="M88 22v10M83 27h10M84.5 23.5l7 7M91.5 23.5l-7 7" stroke-width="1"/><path d="M196 10v8M192 14h8M193 11l6 6M199 11l-6 6" stroke-width=".9"/><circle cx="116" cy="14" r="1.6"/><circle cx="150" cy="14" r="2"/><circle cx="80" cy="56" r="1.6"/><circle cx="212" cy="46" r="1.8"/></g>`;
    } else if (effect === 'moonlight') {
      accents += `<g class="botanical-fx botanical-fx-moon" fill="none" stroke="${bloom}" opacity=".58"><circle cx="84" cy="28" r="16" fill="${bloom}" fill-opacity=".20" stroke-width="1.2"/><circle cx="84" cy="28" r="22" stroke-width=".7" stroke-dasharray="2 3" opacity=".6"/><circle cx="112" cy="16" r="1.6" fill="${bloom}"/><circle cx="70" cy="48" r="1.3" fill="${bloom}"/></g>`;
    } else if (effect === 'lanterns') {
      accents += `<g class="botanical-fx botanical-fx-lantern" stroke="${bloom}" fill="${bloom}" opacity=".66"><line x1="88" y1="4" x2="88" y2="16" stroke-width="1.1"/><ellipse cx="88" cy="25" rx="7.5" ry="9" fill-opacity=".24" stroke-width="1.2"/><path d="M84 17 C86 25 86 25 84 33 M92 17 C90 25 90 25 92 33" fill="none" stroke-width=".75" opacity=".75"/><line x1="88" y1="34" x2="88" y2="42" stroke-width="1.1"/><line x1="196" y1="3" x2="196" y2="11" stroke-width="1"/><ellipse cx="196" cy="18" rx="5.5" ry="6.8" fill-opacity=".20" stroke-width="1.1"/><line x1="196" y1="25" x2="196" y2="31" stroke-width="1"/></g>`;
    } else if (effect === 'petals') {
      accents += `<g class="botanical-fx botanical-fx-petals" fill="url(#${uid}_po)" stroke="${meta.petalDeep}" stroke-width=".35" opacity=".65"><ellipse cx="84" cy="22" rx="4.6" ry="2.4" transform="rotate(-22 84 22)"/><ellipse cx="114" cy="64" rx="4" ry="2.1" transform="rotate(26 114 64)"/><ellipse cx="194" cy="12" rx="4.2" ry="2.2" transform="rotate(-14 194 12)"/><ellipse cx="76" cy="46" rx="3.4" ry="1.8" transform="rotate(14 76 46)"/></g>`;
    } else if (effect === 'starlight') {
      accents += `<g class="botanical-fx botanical-fx-star" stroke="${bloom}" fill="none" stroke-width="1.2" opacity=".64"><path d="M88 14v12M82 20h12M84.5 16.5l7 7M91.5 16.5l-7 7"/><path d="M150 8v9M145.5 12.5h9"/><path d="M210 38v8M206 42h8"/></g>`;
    } else if (effect === 'sunbeams') {
      accents += `<g class="botanical-fx botanical-fx-sun" stroke="${bloom}" fill="none" stroke-width="1.15" opacity=".56"><circle cx="86" cy="24" r="9" fill="${bloom}" fill-opacity=".20"/><path d="M86 8v5M86 35v5M70 24h5M97 24h5M75 13l3.5 3.5M93.5 31.5l3.5 3.5M97 13l-3.5 3.5M78.5 31.5l-3.5 3.5"/></g>`;
    } else if (effect === 'mist') {
      accents += '<g class="botanical-fx botanical-fx-mist" stroke="currentColor" fill="none" stroke-width="1.15" opacity=".42"><path d="M76 34 Q94 27 112 34 T148 34"/><path d="M86 47 Q106 41 126 47"/></g>';
    }

    const haloRadius = step >= 14 ? 62 : step >= 7 ? 46 + (step - 7) * 2 : 36;
    const halo = `<circle cx="162" cy="56" r="${haloRadius}" fill="url(#${uid}_halo)"/><circle cx="130" cy="48" r="${Math.round(haloRadius * (watered ? 0.8 : 0.52))}" fill="${meta.leafLight}" opacity="${watered ? '.11' : '.03'}"/>`;

    // 第 14 天完整盛開專屬華麗布置：放射暖金光芒、雙層金葉花環、華麗花瓣苔蘚底座、大幅飄落花瓣與閃耀星芒
    const isFullBloomDeco = stage === 'full_bloom' || step >= 14;
    const fullBloomBack = isFullBloomDeco
      ? `<g class="botanical-fullbloom-back" pointer-events="none">
          <g class="fullbloom-rays" style="transform-origin:158px 58px" opacity=".42">
            ${[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map(a => `<path d="M158 58 L154 6 L162 6 Z" transform="rotate(${a} 158 58)" fill="url(#${uid}_halo)"/>`).join('')}
          </g>
          <g class="fullbloom-ring" style="transform-origin:158px 58px">
            <circle cx="158" cy="58" r="53" fill="none" stroke="#e8b848" stroke-width="1.45" stroke-dasharray="5 5" opacity=".78"/>
            <circle cx="158" cy="58" r="46" fill="none" stroke="${bloom}" stroke-width="1.1" stroke-dasharray="2.5 5.5" opacity=".72"/>
            ${[0, 45, 90, 135, 180, 225, 270, 315].map((a, idx) => `<g transform="rotate(${a} 158 58)"><ellipse cx="158" cy="5" rx="3.4" ry="1.8" fill="${idx % 2 === 0 ? '#f7cf59' : bloom}" stroke="#b87c14" stroke-width=".4" opacity=".92"/></g>`).join('')}
          </g>
          <g class="fullbloom-garland" opacity=".95">
            <path d="M112 114 Q135 104 158 113 Q181 104 204 114" stroke="${meta.leafColor}" stroke-width="1.8" fill="none" stroke-linecap="round"/>
            <path d="M120 115 Q139 109 158 115 Q177 109 196 115" stroke="#e8b848" stroke-width=".95" fill="none" stroke-linecap="round" opacity=".82"/>
            <ellipse cx="126" cy="111.5" rx="5.6" ry="2.4" transform="rotate(-18 126 111.5)" fill="url(#${uid}_leaf)" stroke="${meta.stemDark}" stroke-width=".6"/>
            <ellipse cx="141" cy="110.5" rx="5.2" ry="2.2" transform="rotate(-10 141 110.5)" fill="url(#${uid}_leaf2)" stroke="${meta.stemDark}" stroke-width=".6"/>
            <ellipse cx="175" cy="110.5" rx="5.2" ry="2.2" transform="rotate(10 175 110.5)" fill="url(#${uid}_leaf2)" stroke="${meta.stemDark}" stroke-width=".6"/>
            <ellipse cx="190" cy="111.5" rx="5.6" ry="2.4" transform="rotate(18 190 111.5)" fill="url(#${uid}_leaf)" stroke="${meta.stemDark}" stroke-width=".6"/>
            <ellipse cx="133" cy="114.2" rx="4.6" ry="2.2" transform="rotate(14 133 114.2)" fill="url(#${uid}_po)" stroke="${meta.petalDeep}" stroke-width=".45"/>
            <ellipse cx="148" cy="114.5" rx="4.2" ry="2" transform="rotate(-12 148 114.5)" fill="url(#${uid}_pi)" stroke="${meta.petalDeep}" stroke-width=".4"/>
            <ellipse cx="168" cy="114.5" rx="4.2" ry="2" transform="rotate(12 168 114.5)" fill="url(#${uid}_pi)" stroke="${meta.petalDeep}" stroke-width=".4"/>
            <ellipse cx="183" cy="114.2" rx="4.6" ry="2.2" transform="rotate(-14 183 114.2)" fill="url(#${uid}_po)" stroke="${meta.petalDeep}" stroke-width=".45"/>
            <circle cx="158" cy="112.5" r="2.8" fill="#f7cf59" stroke="#b57a12" stroke-width=".55"/>
            <circle cx="120" cy="113" r="2" fill="${bloom}"/>
            <circle cx="196" cy="113" r="2" fill="${bloom}"/>
          </g>
        </g>`
      : '';
    const fullBloomFront = isFullBloomDeco
      ? `<g class="botanical-fullbloom-front" pointer-events="none">
          <g class="fullbloom-sparks" fill="#ffe47a" stroke="#c98816" stroke-width=".55">
            <path class="fb-spark s1" d="M104 18 L106.2 23.8 L112 26 L106.2 28.2 L104 34 L101.8 28.2 L96 26 L101.8 23.8 Z"/>
            <path class="fb-spark s2" d="M208 16 L209.8 20.7 L214.5 22.5 L209.8 24.3 L208 29 L206.2 24.3 L201.5 22.5 L206.2 20.7 Z"/>
            <path class="fb-spark s3" d="M148 6 L149.7 10.3 L154 12 L149.7 13.7 L148 18 L146.3 13.7 L142 12 L146.3 10.3 Z"/>
            <path class="fb-spark s4" d="M96 62 L97.6 66.4 L102 68 L97.6 69.6 L96 74 L94.4 69.6 L90 68 L94.4 66.4 Z"/>
            <path class="fb-spark s5" d="M210 68 L211.4 71.6 L215 73 L211.4 74.4 L210 78 L208.6 74.4 L205 73 L208.6 71.6 Z"/>
            <path class="fb-spark s6" d="M126 90 L127.3 93.2 L130.5 94.5 L127.3 95.8 L126 99 L124.7 95.8 L121.5 94.5 L124.7 93.2 Z"/>
          </g>
          <g class="fullbloom-petals" fill="url(#${uid}_po)" stroke="${meta.petalDeep}" stroke-width=".45">
            <ellipse class="fb-petal p1" cx="110" cy="38" rx="5.5" ry="2.7" transform="rotate(-28 110 38)"/>
            <ellipse class="fb-petal p2" cx="204" cy="42" rx="5.2" ry="2.5" transform="rotate(24 204 42)"/>
            <ellipse class="fb-petal p3" cx="122" cy="78" rx="4.8" ry="2.3" transform="rotate(18 122 78)"/>
            <ellipse class="fb-petal p4" cx="198" cy="84" rx="5" ry="2.4" transform="rotate(-22 198 84)"/>
            <ellipse class="fb-petal p5" cx="88" cy="46" rx="4.4" ry="2.1" transform="rotate(-14 88 46)"/>
            <ellipse class="fb-petal p6" cx="174" cy="14" rx="4.6" ry="2.2" transform="rotate(32 174 14)"/>
          </g>
        </g>`
      : '';

    const wateredOverlay = watered
      ? `<g class="botanical-watered-vitality" pointer-events="none">
          <g class="botanical-dewdrops" fill="#ffffff" stroke="${meta.accent}" stroke-width=".6" opacity=".88">
            <path d="M185 33 C187 36 187 39 185 40 C183 39 183 36 185 33 Z"/>
            <path d="M142 68 C143.8 70.5 143.8 73 142 74 C140.2 73 140.2 70.5 142 68 Z"/>
            <circle cx="169" cy="47" r="1.7" fill="#ffffff" stroke="none" opacity=".95"/>
          </g>
          <g class="botanical-vitality-motes" fill="${bloom}">
            <circle cx="122" cy="30" r="2" class="mote-a"/>
            <circle cx="196" cy="48" r="1.7" class="mote-b"/>
            <circle cx="152" cy="18" r="1.6" class="mote-c"/>
            <circle cx="110" cy="64" r="1.5" class="mote-b"/>
          </g>
        </g>`
      : '';

    const posture = watered ? '' : ' transform="translate(0 1.8) rotate(1.4 160 114)"';

    return `<svg class="journal-botanical-svg species-${meta.id} stage-${stage} day-${step} fx-${effect} ${watered ? 'state-watered' : 'state-unwatered'}${isFullBloomDeco ? ' state-fullbloom' : ''}" viewBox="0 0 220 120" fill="none" aria-hidden="true">${defs}${halo}${fullBloomBack}<ellipse cx="158" cy="114.5" rx="${step === 0 ? 18 : 34}" ry="3.2" fill="${meta.stemDark}" opacity="${watered ? '.16' : '.10'}"/><g class="botanical-plant-body"${posture}>${plantTreeHtml}</g>${accents}${fullBloomFront}${wateredOverlay}</svg>`;
  }

  // 圖鑑專用寫實花朵標本特寫 SVG
  function renderFlowerPortraitSvg(idOrEntry) {
    const id = typeof idOrEntry === 'string' ? idOrEntry : (idOrEntry?.id || idOrEntry?.name);
    const meta = getSpeciesMeta(id);
    const uid = `p_${meta.id}_${Math.abs([...String(id || '')].reduce((a, ch) => ((a << 5) - a + ch.charCodeAt(0)) | 0, 7))}`;
    const defs = buildSpeciesDefs(meta, uid, true, 'full_bloom');
    const tree = getSpeciesTree(meta);
    const leafStyle = (tree.leafStyle === 'broad_blade' || tree.leafStyle === 'sword') ? 'narrow' : tree.leafStyle;
    const leaves = `<g opacity=".92">
      ${drawTaperBranch(uid, 40, 70, 40, 56, 40, 42, 2.5, 1.3)}
      ${drawRealisticLeaf(meta, uid, 40, 52, -58, 0.90, leafStyle)}
      ${drawRealisticLeaf(meta, uid, 40, 52, 58, 0.90, leafStyle)}
    </g>`;
    const fs = meta.flowerStyle || meta.id;
    const scale = (fs === 'lavender' || fs === 'wisteria') ? 1.44 : (fs === 'lily_valley' || fs === 'bellflower') ? 1.66 : 1.56;
    const cy = (fs === 'lavender' || fs === 'wisteria') ? 37 : 35;
    return `<svg class="botanical-portrait-svg" viewBox="0 0 80 80" fill="none" aria-hidden="true">
      ${defs}
      <circle cx="40" cy="40" r="35" fill="url(#${uid}_halo)" stroke="${meta.bloomColor}" stroke-opacity=".28" stroke-width="1"/>
      ${leaves}
      ${drawRealisticFlower(meta, uid, 40, cy, scale, 0, 1)}
    </svg>`;
  }

  function nextWateringReminderDate(config, state, nowDate) {
    if (!config || !config.enabled) return null;
    const now = nowDate instanceof Date ? nowDate : new Date();
    const time = /^([01]\d|2[0-3]):[0-5]\d$/.test(config.time || '') ? config.time : '09:00';
    const [hh, mm] = time.split(':').map(Number);
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    const target = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hh, mm, 0, 0);
    if (isWateredToday(state || {}, todayStr) || target.getTime() <= now.getTime()) {
      target.setDate(target.getDate() + 1);
    }
    return target;
  }

  function validateWaterReminderConfig(raw) {
    const enabled = raw && typeof raw.enabled === 'boolean' ? raw.enabled : true;
    const time = raw && typeof raw.time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(raw.time) ? raw.time : '09:00';
    return { enabled, time };
  }

  // ========================================================================
  // 1. 花間小訪客系統（Botanical Visitors）
  // ========================================================================
  function hashSeed(str) {
    let h = 2166136261;
    const s = String(str || '');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function getAllVisitors() {
    return VISITORS.map(v => ({ ...v }));
  }

  function computeCareSignals(items, todayStr) {
    const active = Array.isArray(items)
      ? items.filter(it => it && it.usageState !== 'archived')
      : [];
    let expiredCount = 0;
    let expiringSoonCount = 0;
    let trackedCount = 0;
    let usedTodayCount = 0;
    for (const it of active) {
      if (it.endDate && validDate(it.endDate) && validDate(todayStr)) {
        const left = diffDays(todayStr, it.endDate);
        if (left < 0) expiredCount += 1;
        else if (left <= 5) expiringSoonCount += 1;
      }
      if (it.trackUsage || (Number.isInteger(it.usageCount) && it.usageCount > 0)) trackedCount += 1;
      if (it.lastUsedDate === todayStr) usedTodayCount += 1;
    }
    const zeroExpired = active.length > 0 && expiredCount === 0;
    return { activeCount: active.length, expiredCount, expiringSoonCount, trackedCount, usedTodayCount, zeroExpired };
  }

  function getDailyVisitor(inputState, items, todayStr, nowDate) {
    const state = validateState(inputState);
    if (!validDate(todayStr)) return null;
    const greeted = state.visitorGreetedDate === todayStr;

    if (state.forcedVisitorId) {
      const forced = VISITORS.find(v => v.id === state.forcedVisitorId);
      if (forced) {
        return { visitor: { ...forced }, greeted, forced: true, careBoost: false, perch: { ...forced.perch } };
      }
    }

    const care = computeCareSignals(items, todayStr);
    const watered = isWateredToday(state, todayStr);
    const now = nowDate instanceof Date ? nowDate : new Date();
    const hour = now.getHours();
    const timeBand = hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening';

    // 以日期與植物進度決定當日訪客（穩定不閃爍；澆水或零過期會提升現身與稀有度）
    const roll = hashSeed(`visitor_${todayStr}_${state.speciesIndex}_${state.days}`) % 100;
    const appearThreshold = (watered || care.zeroExpired || care.usedTodayCount > 0) ? 94 : 80;
    if (roll >= appearThreshold && !greeted) return null;

    const careBoost = care.zeroExpired || (watered && state.totalWatered >= 3) || care.usedTodayCount > 0 || state.sunlightCareDate === todayStr;
    const rareRoll = hashSeed(`rare_${todayStr}_${care.zeroExpired ? 1 : 0}_${watered ? 1 : 0}_${state.sunlightCareDate === todayStr ? 1 : 0}`) % 100;
    const sunlightBonus = state.sunlightCareDate === todayStr ? 14 : 0;
    const rareChance = (care.zeroExpired ? (watered ? 36 : 26) : (watered ? 14 : 8)) + sunlightBonus;

    let pool;
    if (rareRoll < rareChance) {
      pool = VISITORS.filter(v => v.rarity === 'rare');
    } else if (rareRoll < rareChance + 28) {
      pool = VISITORS.filter(v => v.rarity === 'uncommon');
    } else {
      pool = VISITORS.filter(v => v.rarity === 'common');
    }

    // 時段偏好加權
    const weighted = [];
    for (const v of pool) {
      weighted.push(v);
      if (v.timePref === timeBand || (v.id === 'tree_frog' && watered)) weighted.push(v);
    }
    const chosen = weighted[hashSeed(`pick_${todayStr}_${timeBand}_${pool.length}`) % weighted.length] || VISITORS[0];
    return { visitor: { ...chosen }, greeted, forced: false, careBoost, perch: { ...chosen.perch } };
  }

  function interactWithVisitor(inputState, visitorId, todayStr) {
    const state = syncState(inputState, todayStr);
    const visitor = VISITORS.find(v => v.id === visitorId);
    if (!visitor || !validDate(todayStr)) {
      return { state, visitor: null, firstTime: false, bonusApplied: false, message: '' };
    }
    const alreadyGreetedToday = state.visitorGreetedDate === todayStr && state.forcedVisitorId !== visitorId;
    const existing = state.visitors.find(v => v.id === visitor.id);
    const firstTime = !existing;
    if (existing) {
      if (!alreadyGreetedToday) existing.count = Math.min(9999, (existing.count || 1) + 1);
    } else {
      state.visitors.unshift({ id: visitor.id, firstSeenAt: todayStr, count: 1 });
    }
    state.visitorGreetedDate = todayStr;
    state.forcedVisitorId = null;

    let bonusApplied = false;
    if (!alreadyGreetedToday && visitor.bonusGrowth) {
      const ctx = getActiveHolidayContext(todayStr);
      if (ctx && state.holiday) {
        if (ctx.phase === 'prep' && state.holiday.days < 7) {
          state.holiday.days = Math.min(7, state.holiday.days + 1);
          bonusApplied = true;
        } else {
          state.bonusWaterCharges = Math.min(999, (state.bonusWaterCharges || 0) + 1);
          bonusApplied = true;
        }
      } else if (!state.holiday && state.days < 14) {
        state.days = Math.min(14, state.days + 1);
        bonusApplied = true;
        if (state.days === 14) {
          const species = REGULAR_SPECIES[state.speciesIndex] || REGULAR_SPECIES[0];
          addCollectionEntry(state, {
            id: species.id,
            name: species.name,
            type: 'regular',
            holidayName: '',
            bloomedAt: todayStr
          });
        }
      }
    }

    const message = alreadyGreetedToday
      ? `${visitor.name}正安靜歇息在枝葉間，明天或許還會有新訪客來作客`
      : `${visitor.name}：${visitor.greeting}${firstTime ? '（已收錄至花間訪客圖鑑）' : ''}`;
    return { state, visitor: { ...visitor }, firstTime, bonusApplied, message };
  }

  function renderVisitorSvg(visitorId, opts = {}) {
    const silhouette = !!opts.silhouette;
    const cls = `botanical-visitor-svg visitor-${visitorId}${silhouette ? ' is-silhouette' : ''}`;
    let inner = '';
    if (visitorId === 'honeybee') {
      inner = `<g>
        <ellipse cx="21" cy="17" rx="7.5" ry="4.5" transform="rotate(-24 21 17)" fill="#eaf6ff" fill-opacity=".86" stroke="#8aaec4" stroke-width=".9"/>
        <ellipse cx="28" cy="18" rx="6.2" ry="3.8" transform="rotate(18 28 18)" fill="#f2f9ff" fill-opacity=".82" stroke="#8aaec4" stroke-width=".85"/>
        <ellipse cx="25" cy="26" rx="9.5" ry="6.2" fill="#f0b62b" stroke="#452c0e" stroke-width="1"/>
        <path d="M21 20.4 V31.6 M25.5 20 V32 M30 21.2 V30.8" stroke="#3b260d" stroke-width="2.1" stroke-linecap="round"/>
        <circle cx="15.5" cy="25.5" r="4" fill="#3b260d"/>
        <circle cx="14.2" cy="24.5" r=".95" fill="#ffffff"/>
        <path d="M13.5 22 Q10.5 17.5 8 18.5 M15 21.5 Q13 16.5 10.5 16.8" stroke="#3b260d" stroke-width="1" stroke-linecap="round" fill="none"/>
      </g>`;
    } else if (visitorId === 'ladybug') {
      inner = `<g>
        <circle cx="24" cy="15.5" r="4.6" fill="#2c2420"/>
        <path d="M21.5 11.8 Q19 8.5 16.5 9.2 M26.5 11.8 Q29 8.5 31.5 9.2" stroke="#2c2420" stroke-width="1" stroke-linecap="round" fill="none"/>
        <ellipse cx="24" cy="26.5" rx="10.2" ry="11.2" fill="#d43f35" stroke="#591814" stroke-width="1"/>
        <line x1="24" y1="15.5" x2="24" y2="37.5" stroke="#2c2420" stroke-width="1.2"/>
        <circle cx="19" cy="22" r="1.9" fill="#2c2420"/><circle cx="29" cy="22" r="1.9" fill="#2c2420"/>
        <circle cx="17.5" cy="28.5" r="2" fill="#2c2420"/><circle cx="30.5" cy="28.5" r="2" fill="#2c2420"/>
        <circle cx="20.5" cy="33.5" r="1.5" fill="#2c2420"/><circle cx="27.5" cy="33.5" r="1.5" fill="#2c2420"/>
        <circle cx="24" cy="20.5" r="1.6" fill="#2c2420"/>
        <ellipse cx="19.5" cy="20" rx="2.2" ry="3.8" transform="rotate(-18 19.5 20)" fill="#ffffff" opacity=".28"/>
      </g>`;
    } else if (visitorId === 'blue_butterfly') {
      inner = `<g>
        <path d="M24 23 C14 11 5 13 8 23 C10 28 18 27 24 25 Z" fill="#689ce3" stroke="#2b4c80" stroke-width=".95"/>
        <path d="M24 23 C34 11 43 13 40 23 C38 28 30 27 24 25 Z" fill="#7aaef2" stroke="#2b4c80" stroke-width=".95"/>
        <path d="M24 25 C15 26 10 33 15 37 C20 39 23 32 24 27 Z" fill="#9bc2f7" stroke="#2b4c80" stroke-width=".9"/>
        <path d="M24 25 C33 26 38 33 33 37 C28 39 25 32 24 27 Z" fill="#a8ccfa" stroke="#2b4c80" stroke-width=".9"/>
        <circle cx="14.5" cy="19.5" r="2.2" fill="#dcebff" opacity=".72"/><circle cx="33.5" cy="19.5" r="2.2" fill="#dcebff" opacity=".72"/>
        <ellipse cx="24" cy="25.5" rx="1.6" ry="7.2" fill="#2d3a4f"/>
        <path d="M23.2 18.5 Q20 12 17.5 12.5 M24.8 18.5 Q28 12 30.5 12.5" stroke="#2d3a4f" stroke-width=".95" stroke-linecap="round" fill="none"/>
      </g>`;
    } else if (visitorId === 'white_eye') {
      inner = `<g>
        <path d="M13 28 C14 20 22 15 30 18 C36 20 39 26 37 31 C33 35 20 35 13 28 Z" fill="#76a352" stroke="#365223" stroke-width=".95"/>
        <path d="M16 29 C20 33 29 33 33 30 C29 28 22 27 16 29 Z" fill="#f5efcf"/>
        <path d="M23 23 C28 21 34 22 36 26 C31 28 26 27 23 23 Z" fill="#5b823c" stroke="#365223" stroke-width=".7"/>
        <path d="M35 28 L42 32 L36 33 Z" fill="#4f7035" stroke="#365223" stroke-width=".8"/>
        <circle cx="19" cy="21" r="2.8" fill="#ffffff"/>
        <circle cx="18.8" cy="21" r="1.45" fill="#1e241b"/>
        <path d="M13.5 22 L8.5 23.2 L13.8 25 Z" fill="#d99a3b" stroke="#6e4b15" stroke-width=".75"/>
        <path d="M23 33.5 V38 M27 33.5 V38" stroke="#594127" stroke-width="1.1" stroke-linecap="round"/>
      </g>`;
    } else if (visitorId === 'firefly') {
      inner = `<g>
        <circle cx="29" cy="30" r="10.5" fill="#e8f27c" opacity=".32"/>
        <ellipse cx="20" cy="18" rx="7" ry="3.6" transform="rotate(-24 20 18)" fill="#d6e2d5" fill-opacity=".75" stroke="#566654" stroke-width=".85"/>
        <ellipse cx="27" cy="18" rx="6.5" ry="3.4" transform="rotate(20 27 18)" fill="#d6e2d5" fill-opacity=".72" stroke="#566654" stroke-width=".85"/>
        <ellipse cx="21" cy="25" rx="6.2" ry="4.4" transform="rotate(22 21 25)" fill="#3b4036" stroke="#232620" stroke-width=".9"/>
        <ellipse cx="29.5" cy="29.5" rx="4.8" ry="4" transform="rotate(22 29.5 29.5)" fill="#e7f56c" stroke="#9aa82a" stroke-width=".85"/>
        <circle cx="14.5" cy="22" r="3" fill="#2e332a"/>
        <path d="M13 19.5 Q10 15 7.5 16 M14.8 19 Q13 14.5 10.5 14.5" stroke="#2e332a" stroke-width=".95" stroke-linecap="round" fill="none"/>
      </g>`;
    } else if (visitorId === 'tree_frog') {
      inner = `<g>
        <ellipse cx="25" cy="27.5" rx="10.5" ry="8" fill="#63ad5c" stroke="#2b5c27" stroke-width="1"/>
        <ellipse cx="24" cy="30.5" rx="7.2" ry="4.4" fill="#d9edd0"/>
        <circle cx="19" cy="20" r="3.4" fill="#63ad5c" stroke="#2b5c27" stroke-width=".9"/>
        <circle cx="28" cy="19.5" r="3.4" fill="#63ad5c" stroke="#2b5c27" stroke-width=".9"/>
        <circle cx="19" cy="20" r="1.8" fill="#f5cc42"/><circle cx="18.8" cy="20" r=".95" fill="#1c2419"/>
        <circle cx="28" cy="19.5" r="1.8" fill="#f5cc42"/><circle cx="27.8" cy="19.5" r=".95" fill="#1c2419"/>
        <path d="M16 32 C12 34 12 37 16 37 M32 32 C37 34 37 37 33 37" stroke="#2b5c27" stroke-width="1.3" stroke-linecap="round" fill="none"/>
        <path d="M18.5 25 Q23 27 27.5 24.8" stroke="#2b5c27" stroke-width=".9" stroke-linecap="round" fill="none"/>
      </g>`;
    } else if (visitorId === 'luna_moth') {
      inner = `<g>
        <path d="M24 21 C14 9 4 12 7 22 C10 27 18 26 24 23 Z" fill="#a8e0b8" stroke="#427a57" stroke-width=".9"/>
        <path d="M24 21 C34 9 44 12 41 22 C38 27 30 26 24 23 Z" fill="#b4e8c3" stroke="#427a57" stroke-width=".9"/>
        <path d="M24 23 C15 24 11 31 14 39 C15.5 42 18 39 18.5 34 C21 32 23 28 24 25 Z" fill="#9bd6ad" stroke="#427a57" stroke-width=".85"/>
        <path d="M24 23 C33 24 37 31 34 39 C32.5 42 30 39 29.5 34 C27 32 25 28 24 25 Z" fill="#a6deb7" stroke="#427a57" stroke-width=".85"/>
        <circle cx="15" cy="18.5" r="2.2" fill="#f7e39c" stroke="#7d582e" stroke-width=".75"/>
        <circle cx="33" cy="18.5" r="2.2" fill="#f7e39c" stroke="#7d582e" stroke-width=".75"/>
        <ellipse cx="24" cy="23.5" rx="2.1" ry="6.2" fill="#f5f1e6" stroke="#8c7f6a" stroke-width=".7"/>
        <path d="M22.8 17.5 Q19.5 13 17.5 13.5 M25.2 17.5 Q28.5 13 30.5 13.5" stroke="#c99f47" stroke-width="1.2" stroke-linecap="round" fill="none"/>
      </g>`;
    } else {
      // golden_finch
      inner = `<g>
        <path d="M13 28 C14 20 22 15 30 18 C36 20 39 26 37 31 C33 35 20 35 13 28 Z" fill="#f2c444" stroke="#8c5f12" stroke-width=".95"/>
        <path d="M22 23 C28 21 34 22 36 26 C31 28 26 27 22 23 Z" fill="#d99a1e" stroke="#8c5f12" stroke-width=".7"/>
        <path d="M35 28 L42.5 31.5 L36 33 Z" fill="#c48214" stroke="#784d0c" stroke-width=".8"/>
        <circle cx="18.5" cy="20.8" r="1.6" fill="#241c12"/>
        <circle cx="18" cy="20.2" r=".55" fill="#ffffff"/>
        <path d="M13.5 22 L8.5 23.2 L13.8 25 Z" fill="#e87a35" stroke="#783910" stroke-width=".75"/>
        <path d="M23 33.5 V38 M27 33.5 V38" stroke="#784d0c" stroke-width="1.1" stroke-linecap="round"/>
      </g>`;
    }
    return `<svg class="${cls}" viewBox="0 0 48 48" fill="none" aria-hidden="true">${inner}</svg>`;
  }

  // ========================================================================
  // 2. 每日抽籤「今日運勢與生活日籤」（Daily Fortune Draw）
  // ========================================================================
  const WEEKDAY_ZH = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'];
  // 台灣傳統公廟「六十甲子籤」完整 60 首（第 1 籤甲子～第 60 籤癸亥，涵蓋大吉／上吉／中吉／吉／小吉／中平／末吉／小凶／凶／大凶）
  const TEMPLE_FORTUNES = [
    { stickNumber: 1, ganzhi: '甲子', level: '大吉', score: 5, badgeColor: '#c9543c', tagline: '雲散見日、前途朗闊，萬事清吉平安', poem: '日出便見風雲散，光明清淨照世間，一向前途通大道，萬事清吉保平安。' },
    { stickNumber: 2, ganzhi: '甲寅', level: '中吉', score: 4, badgeColor: '#4e7c64', tagline: '春意將至、花苞欲吐，順勢而為自得清朗', poem: '於今此景正當時，看看欲吐百花魁，若能遇得春色到，一灑清吉脫塵埃。' },
    { stickNumber: 3, ganzhi: '甲辰', level: '上吉', score: 5, badgeColor: '#c9543c', tagline: '定心踏實、衣祿有餘，時來終會遇見好消息', poem: '勸君把定心莫虛，天註衣祿自有餘，和合重重常吉慶，時來終遇得明珠。' },
    { stickNumber: 4, ganzhi: '甲午', level: '小吉', score: 3, badgeColor: '#6c8fb8', tagline: '先靜後動、穩住心神，小步前進也能見光', poem: '風恬浪靜可行舟，恰是中秋月一輪，凡事不須多憂慮，福祿自有慶家門。' },
    { stickNumber: 5, ganzhi: '甲申', level: '中平', score: 3, badgeColor: '#7a756c', tagline: '眼前微忙、宜守本分，莫急躁自能轉順', poem: '只恐前途命有變，勸君作急可宜先，且守長江無大事，命逢太白守身邊。' },
    { stickNumber: 6, ganzhi: '甲戌', level: '小凶', score: 2, badgeColor: '#9e6b55', tagline: '風浪未定、宜守不宜衝，先把手邊事顧穩再說', poem: '風雲致雨落洋洋，天災時氣必有傷，命內此事難和合，更逢一足出外鄉。' },
    { stickNumber: 7, ganzhi: '乙丑', level: '上吉', score: 5, badgeColor: '#c9543c', tagline: '雲開月明、方向清晰，和合順心萬事皆成', poem: '雲開月出正分明，不須進退問前程，婚姻皆由天註定，和合清吉萬事成。' },
    { stickNumber: 8, ganzhi: '乙卯', level: '吉', score: 4, badgeColor: '#5c8a78', tagline: '收成圓滿、家和萬事興，適合把重心放回日常', poem: '禾稻看看結成完，此事必定兩相全，回到家中寬心坐，妻兒鼓舞樂團圓。' },
    { stickNumber: 9, ganzhi: '乙巳', level: '末吉', score: 2, badgeColor: '#8d7b68', tagline: '暫且緩行、少說多看，待時機成熟再出手', poem: '龍虎相隨在深山，君爾何須背後看，不知此去相愛愉，他日與我卻無干。' },
    { stickNumber: 10, ganzhi: '乙未', level: '小凶', score: 2, badgeColor: '#9e6b55', tagline: '計畫易生變數，重要決定先緩一緩、多留後路', poem: '花開結子一半枯，可惜今年汝虛度，漸漸日落西山去，勸君不用向前途。' },
    { stickNumber: 11, ganzhi: '乙酉', level: '吉', score: 4, badgeColor: '#5c8a78', tagline: '誠心相待、事緩則圓，踏實做事必有回報', poem: '靈雞漸漸見分明，凡事且看子丑寅，雲開月出照天下，郎君即便見太平。' },
    { stickNumber: 12, ganzhi: '乙亥', level: '中吉', score: 4, badgeColor: '#4e7c64', tagline: '風浪漸平、安寧得進，身旁自有貴人相助', poem: '長江風浪漸漸靜，于今得進可安寧，必有貴人相扶助，凶事脫出見太平。' },
    { stickNumber: 13, ganzhi: '丙子', level: '大凶', score: 1, badgeColor: '#6e3b3b', tagline: '宜靜不宜動、凡事多留一份謹慎，平安度過即是轉機', poem: '命中正逢羅孛關，用盡心機總未休，作福問神難得過，恰是行舟上高灘。' },
    { stickNumber: 14, ganzhi: '丙寅', level: '小吉', score: 3, badgeColor: '#6c8fb8', tagline: '平心應對、無須多慮，日常瑣事自有條理', poem: '財中漸漸見分明，花開花謝結子成，寬心且看月中桂，郎君即便見太平。' },
    { stickNumber: 15, ganzhi: '丙辰', level: '中吉', score: 4, badgeColor: '#4e7c64', tagline: '穩步蓄勢、靜待良機，好運正一步步靠近', poem: '八十原來是太公，看看晚景遇文王，目下緊事休相問，勸君且守待運通。' },
    { stickNumber: 16, ganzhi: '丙午', level: '中平', score: 3, badgeColor: '#7a756c', tagline: '先難後易、不必心急，照著進度走自會柳暗花明', poem: '不須作福不須求，用盡心機總未休，陽世不知陰世事，官法如爐不自由。' },
    { stickNumber: 17, ganzhi: '丙申', level: '中平', score: 3, badgeColor: '#7a756c', tagline: '凡事留心、三思而行，安穩度過便是好日', poem: '舊恨重重未改為，家中禍患不臨身，須當謹防宜作福，龍蛇交會得和合。' },
    { stickNumber: 18, ganzhi: '丙戌', level: '中吉', score: 4, badgeColor: '#4e7c64', tagline: '貴人指引、撥雲見日，保持善念自得順遂', poem: '君問中間此言因，看看祿馬拱前程，若得貴人多得利，和合自有兩分明。' },
    { stickNumber: 19, ganzhi: '丁丑', level: '吉', score: 4, badgeColor: '#5c8a78', tagline: '積善致福、心情舒展，細水長流最見安穩', poem: '富貴由命天註定，心高必然誤君期，不然且回依舊路，雲開月出自分明。' },
    { stickNumber: 20, ganzhi: '丁卯', level: '凶', score: 1, badgeColor: '#8c4a4a', tagline: '心煩易失誤，少做多看、把身體照顧好最重要', poem: '前途功名未得意，只恐命內有交加，兩家必定防損失，勸君且退莫咨嗟。' },
    { stickNumber: 21, ganzhi: '丁巳', level: '大吉', score: 5, badgeColor: '#c9543c', tagline: '紅日當空、明亮照耀，貴人與好運悄然臨門', poem: '十方佛法有靈通，大難禍患不相同，紅日當空常照耀，還有貴人到家堂。' },
    { stickNumber: 22, ganzhi: '丁未', level: '小吉', score: 3, badgeColor: '#6c8fb8', tagline: '順其自然、不強求結果，心情反而更踏實輕鬆', poem: '太公家業八十成，月出光輝四海明，命內自然逢大吉，茅屋中間百事亨。' },
    { stickNumber: 23, ganzhi: '丁酉', level: '末吉', score: 2, badgeColor: '#8d7b68', tagline: '莫貪快功、先顧好眼前，休養生息反而得福', poem: '欲去長江水闊茫，前途未遂運未通，如今絲綸常在手，只恐魚水不相逢。' },
    { stickNumber: 24, ganzhi: '丁亥', level: '中吉', score: 4, badgeColor: '#4e7c64', tagline: '月色清朗、浮雲盡散，前路平穩安泰無憂', poem: '月出光輝四海明，前途祿位見太平，浮雲掃退終無事，可保禍患不臨身。' },
    { stickNumber: 25, ganzhi: '戊子', level: '中平', score: 3, badgeColor: '#7a756c', tagline: '心不定則事難成，先靜下心再做決定最穩當', poem: '總是前途莫心勞，求神問聖枉是多，但看雞犬日過後，不須作福事如何。' },
    { stickNumber: 26, ganzhi: '戊寅', level: '上吉', score: 5, badgeColor: '#c9543c', tagline: '逢春及時、良機在握，看準心意便大方前行', poem: '選出牡丹第一枝，勸君折取莫遲疑，世間若問相知處，萬事逢春正及時。' },
    { stickNumber: 27, ganzhi: '戊辰', level: '小吉', score: 3, badgeColor: '#6c8fb8', tagline: '寬心自在、無憂無慮，照自己節奏生活最舒服', poem: '君爾寬心且自由，門庭清吉家無憂，財寶自然終吉利，凡事無傷不用求。' },
    { stickNumber: 28, ganzhi: '戊午', level: '小凶', score: 2, badgeColor: '#9e6b55', tagline: '環境多變、先收斂鋒芒，低調行事可避是非', poem: '於今莫作此當時，虎落平洋被犬欺，世間凡事何難定，千山萬水總相宜。' },
    { stickNumber: 29, ganzhi: '戊申', level: '中吉', score: 4, badgeColor: '#4e7c64', tagline: '枯木逢春、轉機已現，過去的努力正慢慢開花', poem: '枯木可惜逢春時，如今還在暗中藏，寬心且守風霜退，還君依舊作乾坤。' },
    { stickNumber: 30, ganzhi: '戊戌', level: '中平', score: 3, badgeColor: '#7a756c', tagline: '不爭一時、保持彈性，換個角度便見轉圜', poem: '漸漸看此月中和，過後須防未得高，改變顏色前途去，凡事必定見重勞。' },
    { stickNumber: 31, ganzhi: '己丑', level: '大吉', score: 5, badgeColor: '#c9543c', tagline: '綠柳蒼蒼、花果豐收，正是大展身手的好時節', poem: '綠柳蒼蒼正當時，任君此去作乾坤，花果結實無殘謝，福祿自有慶家門。' },
    { stickNumber: 32, ganzhi: '己卯', level: '凶', score: 1, badgeColor: '#8c4a4a', tagline: '莫聽閒言、避開無謂紛擾，早點回家休息最好', poem: '龍虎相交在門前，此事必定兩相連，黃金忽然變成鐵，何用作福問神仙。' },
    { stickNumber: 33, ganzhi: '己巳', level: '中吉', score: 4, badgeColor: '#4e7c64', tagline: '行舟穩妥、用心經營，不久便見水到渠成', poem: '欲去長江水闊茫，行舟把定未遭風，戶內用心再作福，看看魚水得相逢。' },
    { stickNumber: 34, ganzhi: '己未', level: '小凶', score: 2, badgeColor: '#9e6b55', tagline: '勿貪小利、先守住本業，謹慎細心就不會出錯', poem: '危險高山行過盡，莫嫌此路有重重，若見蘭桂漸漸發，長蛇反轉變成龍。' },
    { stickNumber: 35, ganzhi: '己酉', level: '末吉', score: 2, badgeColor: '#8d7b68', tagline: '先整理內部、少做冒險決定，靜待風向轉暖', poem: '此事何須用心機，前途變怪自然知，看看此去得和合，漸漸脫出見太平。' },
    { stickNumber: 36, ganzhi: '己亥', level: '大吉', score: 5, badgeColor: '#c9543c', tagline: '福澤深厚、安康順遂，放寬心自會迎來大吉', poem: '福如東海壽如山，君爾何須嘆苦難，命內自然逢大吉，祈保分明得平安。' },
    { stickNumber: 37, ganzhi: '庚子', level: '上吉', score: 5, badgeColor: '#c9543c', tagline: '運勢開朗、諸事有益，專注向前便得清吉', poem: '運逢得意身顯變，君爾身中皆有益，一向前途無難事，決意之中保清吉。' },
    { stickNumber: 38, ganzhi: '庚寅', level: '末吉', score: 2, badgeColor: '#8d7b68', tagline: '事情尚未明朗，先別急著下結論，多觀察一天', poem: '名顯有意在中央，不須祈禱心自安，看看早晚日過後，即時得意在其間。' },
    { stickNumber: 39, ganzhi: '庚辰', level: '小吉', score: 3, badgeColor: '#6c8fb8', tagline: '遇事沉著、保持耐心，傍晚後心情會更舒暢', poem: '意中若問神仙路，勸爾且退望高樓，寬心且守寬心坐，必然遇得貴人扶。' },
    { stickNumber: 40, ganzhi: '庚午', level: '中平', score: 3, badgeColor: '#7a756c', tagline: '平穩即福、少一點比較心，今天會過得很自在', poem: '平生富貴成祿位，君家門戶定光輝，此中必定無損失，夫妻百歲喜相隨。' },
    { stickNumber: 41, ganzhi: '庚申', level: '大吉', score: 5, badgeColor: '#c9543c', tagline: '好運到手、喜訊漸近，與人相處格外融洽', poem: '今行到手實難推，歌歌暢飲自徘徊，雞犬相聞消息近，婚姻夙世結成雙。' },
    { stickNumber: 42, ganzhi: '庚戌', level: '吉', score: 4, badgeColor: '#5c8a78', tagline: '一勤天下無難事，照著步調走便得平安順遂', poem: '一重江水一重山，誰知此去路又難，任他改求終不過，是非終久未得安。' },
    { stickNumber: 43, ganzhi: '辛丑', level: '上吉', score: 5, badgeColor: '#c9543c', tagline: '寬心不急、佳音在途，耐心等待必有回響', poem: '一年作事急如飛，君爾寬心莫遲疑，貴人還在千里外，音信月中漸漸知。' },
    { stickNumber: 44, ganzhi: '辛卯', level: '中吉', score: 4, badgeColor: '#4e7c64', tagline: '客到門庭、人緣漸旺，適合聯絡久未見面的親友', poem: '客到前途多得利，君爾何故兩相疑，雖是中間逢進退，月出光輝得運時。' },
    { stickNumber: 45, ganzhi: '辛巳', level: '中平', score: 3, badgeColor: '#7a756c', tagline: '今日宜減法生活，少一點雜念便多一分清靜', poem: '花開今已結成果，富貴榮華終到老，君子小人相會合，萬事清吉莫煩惱。' },
    { stickNumber: 46, ganzhi: '辛未', level: '上吉', score: 5, badgeColor: '#c9543c', tagline: '明月高照、團圓圓滿，事業與日常皆喜安然', poem: '功名得意與君顯，前途富貴喜安然，若遇一輪明月照，十五團圓照滿天。' },
    { stickNumber: 47, ganzhi: '辛酉', level: '小吉', score: 3, badgeColor: '#6c8fb8', tagline: '先苦後甘、付出終有回報，別忘了慰勞自己', poem: '君爾何須問聖跡，自己心中皆有益，于今且看月中旬，凶事脫出化成吉。' },
    { stickNumber: 48, ganzhi: '辛亥', level: '末吉', score: 2, badgeColor: '#8d7b68', tagline: '勿聽流言、照顧好自己，平靜過完今天就是贏', poem: '陽世作事未和同，雲遮月色正朦朧，心中意欲前途去，只恐命內運未通。' },
    { stickNumber: 49, ganzhi: '壬子', level: '凶', score: 1, badgeColor: '#8c4a4a', tagline: '事緩則圓、忌衝動爭執，退一步海闊天空', poem: '言語雖多不可從，風雲靜處未行龍，暗中終得明消息，君爾何須問重重。' },
    { stickNumber: 50, ganzhi: '壬寅', level: '小吉', score: 3, badgeColor: '#6c8fb8', tagline: '小確幸藏在細節裡，留意身邊剛好的好消息', poem: '佛前發誓無異心，且看前途得好音，此物原來本是鐵，也能變化得成金。' },
    { stickNumber: 51, ganzhi: '壬辰', level: '吉', score: 4, badgeColor: '#5c8a78', tagline: '正氣相隨、方向明確，踏實推進就有好結果', poem: '東西南北不堪行，前途此事正可當，勸君把定莫煩惱，家門自有保安康。' },
    { stickNumber: 52, ganzhi: '壬午', level: '大吉', score: 5, badgeColor: '#c9543c', tagline: '風雲際會、良機眼前，不必掛念自會順心', poem: '功名事業本由天，不須掛念意懸懸，若問中間遲與速，風雲際會在眼前。' },
    { stickNumber: 53, ganzhi: '壬申', level: '中平', score: 3, badgeColor: '#7a756c', tagline: '看清重點再行動，把力氣留在真正重要的事上', poem: '看君來問心中事，積善之家慶有餘，運亨財子雙雙至，指日喜氣溢門閭。' },
    { stickNumber: 54, ganzhi: '壬戌', level: '吉', score: 4, badgeColor: '#5c8a78', tagline: '心定氣和、好運自然靠攏，適合完成收尾工作', poem: '孤燈寂寂夜沉沉，萬事清吉萬事成，若逢陰中有善果，燒得好香達神明。' },
    { stickNumber: 55, ganzhi: '癸丑', level: '大凶', score: 1, badgeColor: '#6e3b3b', tagline: '諸事保守為上、暫緩重大決定，好好休息就是護身符', poem: '須知進退總虛言，看看發暗未必全，珠玉深藏還未變，心中但得枉徒然。' },
    { stickNumber: 56, ganzhi: '癸卯', level: '小凶', score: 2, badgeColor: '#9e6b55', tagline: '心急容易出錯，放慢節奏、把細節多檢查一次', poem: '病中若得苦心勞，到底完全總未遭，去後不須回頭問，心中事務盡消磨。' },
    { stickNumber: 57, ganzhi: '癸巳', level: '小吉', score: 3, badgeColor: '#6c8fb8', tagline: '勸君莫急、先理清思緒，順著直覺走就對了', poem: '勸君把定心莫虛，前途清吉得運時，到底中間無大事，又遇神仙守身邊。' },
    { stickNumber: 58, ganzhi: '癸未', level: '中平', score: 3, badgeColor: '#7a756c', tagline: '不強求一步到位，把今天該做的事穩穩完成', poem: '蛇身欲變成龍頭，只恐命內運未通，久病且作寬心坐，言語雖多不可從。' },
    { stickNumber: 59, ganzhi: '癸酉', level: '吉', score: 4, badgeColor: '#5c8a78', tagline: '有志竟成、專心致志，身邊的人會給你溫暖支持', poem: '有心作福莫遲疑，求名清吉正當時，此事必能成會合，財寶自然喜相隨。' },
    { stickNumber: 60, ganzhi: '癸亥', level: '大吉', score: 5, badgeColor: '#c9543c', tagline: '撥雲見月、本自清吉，用心積福必得大吉利', poem: '月出光輝本清吉，浮雲總是蔽蔭色，戶內用心再作福，當官分明大吉利。' }
  ];
  const LUCKY_COLORS = [
    { name: '青瓷綠', hex: '#5c8a78' },
    { name: '琥珀金', hex: '#d99b38' },
    { name: '月霧藍', hex: '#6c8fb8' },
    { name: '珊瑚紅', hex: '#d46868' },
    { name: '暖杏米', hex: '#c8a572' },
    { name: '藤花紫', hex: '#8b72b5' },
    { name: '松煙青', hex: '#496b62' },
    { name: '山茶粉', hex: '#db8694' }
  ];
  const LUCKY_TIMES = ['清晨 07:00–09:00', '上午 10:00–12:00', '午後 14:00–16:00', '傍晚 17:00–19:00', '夜晚 20:00–22:00'];
  const LUCKY_DIRECTIONS = ['正東', '東南', '正南', '西南', '正西', '東北'];
  const ASPECT_NOTES = {
    overall: [
      '直覺清晰，適合把懸而未決的小事俐落收尾',
      '氣場溫和舒展，與人交流特別容易達成共識',
      '適合放慢半拍，把重心放回讓自己舒服的事上',
      '靈感不期而至，順手記下來會有意想不到的幫助',
      '節奏穩妥安靜，照原本計畫推進就能收穫安心'
    ],
    life: [
      '整理手邊常用物品會讓整個空間煥然一新',
      '先享用冰箱裡的新鮮食材，味蕾與心情都滿足',
      '替自己留一段不趕時間的喝茶或散步空檔',
      '打開一件久候的日用品，讓日常多一點儀式感',
      '早點替今晚收尾，好睡眠會把好運延續到明天'
    ],
    wealth: [
      '精準消化家中現有存貨，就是最踏實的守財運',
      '消費前先看一眼家中清單，避開重複購買最加分',
      '小額實用投資報酬高，買對必需品特別稱心',
      '物盡其用的節奏正好，省下來的餘裕留給喜歡的事',
      '財運平穩無波，適合檢視日常固定開支與訂閱'
    ]
  };
  const SLIP_DO_POOL = [
    '把常用物品歸回最順手的位置',
    '替自己泡一杯溫熱飲品再開始忙碌',
    '花兩分鐘巡一眼冰箱門邊的醬料',
    '優先用完快見底的那一瓶保養品',
    '把今天完成的一件小事好好記在心裡',
    '趁陽光正好替窗邊通通風',
    '整理出今晚最想先享用的一道食材',
    '替自己留一段不滑手機的安靜十分鐘'
  ];
  const SLIP_AVOID_POOL = [
    '忌趁特價又囤積還沒拆封的同類品',
    '忌把昨天沒做完的事帶進今晚的嘆氣裡',
    '忌忘記喝水也忘記偶爾伸展一下肩頸',
    '忌對自己太嚴格，八十分已經很棒',
    '忌讓快到期的好食材默默躲在冰箱深處',
    '忌在疲憊時做衝動採買決定'
  ];
  const SLIP_QUOTES = [
    '把日常裡的小物件照顧妥當，心也就跟著安靜下來。',
    '不必等到特別的日子，今天就能把喜歡的東西拆封使用。',
    '物盡其用不是節省，而是讓每一份選擇都被好好珍惜。',
    '慢慢把生活過順，遠比一下子追求完美更長久。',
    '你認真對待的每一件日常小事，最後都會回過頭來照顧你。',
    '在平凡的一天裡替自己留一點秩序與餘裕，就是最好的禮物。'
  ];

  const DAILY_DRAW_SEED_KEY = 'lifespan_daily_draw_seed_v1';
  function getRandomUint32() {
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      return buf[0] >>> 0;
    }
    return Math.floor(Math.random() * 0x100000000) >>> 0;
  }
  function getOrCreateDailyDrawSeeds(dateStr) {
    try {
      const raw = JSON.parse(localStorage.getItem(DAILY_DRAW_SEED_KEY) || 'null');
      if (raw && raw.date === dateStr && Number.isInteger(raw.r1) && Number.isInteger(raw.r2)) {
        return { r1: raw.r1 >>> 0, r2: raw.r2 >>> 0 };
      }
    } catch {}
    const next = { date: dateStr, r1: getRandomUint32(), r2: getRandomUint32() };
    try { localStorage.setItem(DAILY_DRAW_SEED_KEY, JSON.stringify(next)); } catch {}
    return next;
  }

  function generateDailySlip(inputState, items, todayStr, nowDate) {
    const state = syncState(inputState, todayStr);
    const dateStr = validDate(todayStr) ? todayStr : new Date().toISOString().slice(0, 10);
    const d = new Date(dateStr + 'T00:00:00Z');
    const weekday = WEEKDAY_ZH[d.getUTCDay()] || '';
    const monthNum = d.getUTCMonth() + 1;
    const dayNum = d.getUTCDate();

    const view = describeView(state, dateStr);
    const unlockedPreferred = state.preferredFlowerId && state.collection.some(c => c.id === state.preferredFlowerId)
      ? state.preferredFlowerId : null;
    const meta = getSpeciesMeta(unlockedPreferred || view.speciesId || view.plantName);
    const usingPreferredFlower = !!unlockedPreferred;
    const dayNotice = getDateDayNotice(dateStr);
    const holidayLabel = view.isHoliday ? view.holidayName : (dayNotice ? dayNotice.name : '');

    const active = Array.isArray(items) ? items.filter(it => it && it.usageState !== 'archived') : [];
    const expiring = active
      .filter(it => it.endDate && validDate(it.endDate))
      .map(it => ({ it, left: diffDays(dateStr, it.endDate) }))
      .filter(x => x.left >= 0 && x.left <= 5)
      .sort((a, b) => a.left - b.left);
    const pending = active.filter(it => it.usageState === 'pending');

    const drawSeeds = getOrCreateDailyDrawSeeds(dateStr);
    const seed = (hashSeed(`slip_${dateStr}`) ^ drawSeeds.r1) >>> 0;
    const seed2 = (hashSeed(`fortune_${dateStr}_${meta.id}`) ^ drawSeeds.r2) >>> 0;
    // 對應真實公廟六十甲子籤（每位使用者每日獨立隨機抽取，當日重複開啟維持一致）
    const fortuneBase = TEMPLE_FORTUNES[seed2 % TEMPLE_FORTUNES.length];
    const stickNumber = fortuneBase.stickNumber;
    const n1 = (seed % 39) + 1;
    let n2 = ((seed2 >>> 4) % 49) + 1;
    if (n2 === n1) n2 = (n2 % 49) + 1;
    const luckyNumbers = [n1, n2].sort((a, b) => a - b).map(n => String(n).padStart(2, '0'));
    const luckyColor = LUCKY_COLORS[(seed + 2) % LUCKY_COLORS.length];
    const luckyTime = LUCKY_TIMES[(seed2 >>> 2) % LUCKY_TIMES.length];
    const luckyDirection = LUCKY_DIRECTIONS[(seed >>> 3) % LUCKY_DIRECTIONS.length];
    const clampScore = v => Math.max(1, Math.min(5, v));
    const aspects = [
      { label: '整體運勢', score: fortuneBase.score, note: ASPECT_NOTES.overall[seed % ASPECT_NOTES.overall.length] },
      { label: '生活步調', score: clampScore(fortuneBase.score - ((seed2 % 3) === 0 ? 1 : 0)), note: ASPECT_NOTES.life[(seed2 >>> 1) % ASPECT_NOTES.life.length] },
      { label: '理財守財', score: clampScore(fortuneBase.score - ((seed % 4) === 0 ? 1 : 0)), note: ASPECT_NOTES.wealth[(seed + 1) % ASPECT_NOTES.wealth.length] }
    ];

    const doList = [];
    if (expiring.length) {
      const top = expiring[0];
      doList.push(top.left === 0 ? `今日優先享用「${top.it.name}」` : `這兩天先安排使用「${top.it.name}」（剩 ${top.left} 天）`);
    }
    const do1 = SLIP_DO_POOL[seed % SLIP_DO_POOL.length];
    const do2 = SLIP_DO_POOL[(seed + 3) % SLIP_DO_POOL.length];
    if (!doList.length) doList.push(do1);
    if (doList.length < 2) doList.push(do2 === doList[0] ? SLIP_DO_POOL[(seed + 5) % SLIP_DO_POOL.length] : do2);

    const avoidList = [];
    if (pending.length >= 3) {
      avoidList.push(`忌再重複補貨，家中尚有 ${pending.length} 件待啟用物品`);
    } else {
      avoidList.push(SLIP_AVOID_POOL[seed % SLIP_AVOID_POOL.length]);
    }

    let luckyItem = null;
    if (active.length) {
      const picked = active[seed % active.length];
      const sinceDate = validDate(picked.openedDate) ? picked.openedDate
        : validDate(picked.startDate) ? picked.startDate
        : (picked.createdAt ? new Date(picked.createdAt).toISOString().slice(0, 10) : dateStr);
      const elapsedDays = Math.max(1, diffDays(sinceDate, dateStr) + 1);
      const usageCount = Number.isInteger(picked.usageCount) && picked.usageCount > 0 ? picked.usageCount : 0;
      const price = Number.isFinite(Number(picked.price)) && Number(picked.price) > 0 ? Number(picked.price) : 0;
      const unitCost = price > 0 && usageCount > 0 ? Math.round(price / usageCount) : null;
      luckyItem = {
        id: picked.id,
        name: picked.name,
        elapsedDays,
        usageCount,
        unitCost,
        note: picked.usageState === 'pending'
          ? '還在待啟用清單中，今天很適合幫它舉辦開箱儀式'
          : unitCost != null
            ? `已陪伴你 ${elapsedDays} 天，累計使用 ${usageCount} 次（每次約 $${unitCost}）`
            : `已安穩陪伴你 ${elapsedDays} 天，今天也值得好好使用它`
      };
    }

    // 物盡其用摘要
    let totalUses = 0;
    let trackedItems = 0;
    let bestValueItem = null;
    for (const it of active) {
      const uses = Number.isInteger(it.usageCount) && it.usageCount > 0 ? it.usageCount : 0;
      if (uses > 0) {
        totalUses += uses;
        trackedItems += 1;
        const p = Number(it.price);
        if (Number.isFinite(p) && p > 0) {
          const uc = Math.round(p / uses);
          if (!bestValueItem || uses > bestValueItem.uses) {
            bestValueItem = { name: it.name, uses, unitCost: uc };
          }
        }
      }
    }

    const quote = fortuneBase.poem || SLIP_QUOTES[seed % SLIP_QUOTES.length];

    return {
      date: dateStr,
      year: d.getUTCFullYear(),
      monthNum,
      dayNum,
      weekday,
      holidayLabel,
      fortune: { ...fortuneBase, stickNumber },
      luckyNumbers,
      luckyColor,
      luckyTime,
      luckyDirection,
      aspects,
      plantId: meta.id,
      plantName: meta.name,
      usingPreferredFlower,
      flowerLanguage: meta.language || '安穩陪伴與好好生活',
      doList,
      avoidList,
      luckyItem,
      quote,
      usageSummary: { totalUses, trackedItems, bestValueItem }
    };
  }

  function validateDailySlips(raw) {
    if (!Array.isArray(raw)) return [];
    const seen = new Set();
    return raw
      .filter(s => s && typeof s === 'object' && validDate(s.date) && !seen.has(s.date) && seen.add(s.date))
      .slice(0, 36)
      .map(s => ({
        date: s.date,
        weekday: String(s.weekday || '').slice(0, 8),
        stickNumber: Number.isInteger(s.stickNumber) && s.stickNumber >= 1 && s.stickNumber <= 60 ? s.stickNumber : null,
        ganzhi: String(s.ganzhi || '').slice(0, 8),
        fortuneLevel: String(s.fortuneLevel || '吉').slice(0, 8),
        fortuneColor: String(s.fortuneColor || '#4e7c64').slice(0, 20),
        luckyNumbers: Array.isArray(s.luckyNumbers) ? s.luckyNumbers.slice(0, 3).map(n => String(n).slice(0, 4)) : [],
        plantId: String(s.plantId || 'eucalyptus').slice(0, 40),
        plantName: String(s.plantName || '').slice(0, 40),
        flowerLanguage: String(s.flowerLanguage || '').slice(0, 80),
        luckyName: String(s.luckyName || '').slice(0, 60),
        quote: String(s.quote || '').slice(0, 120)
      }))
      .sort((a, b) => b.date.localeCompare(a.date));
  }

  function upsertDailySlip(list, slip) {
    const clean = validateDailySlips(list);
    if (!slip || !validDate(slip.date)) return clean;
    const compact = {
      date: slip.date,
      weekday: slip.weekday || '',
      stickNumber: Number.isInteger(slip.fortune?.stickNumber) ? slip.fortune.stickNumber : null,
      ganzhi: slip.fortune?.ganzhi || '',
      fortuneLevel: slip.fortune?.level || '吉',
      fortuneColor: slip.fortune?.badgeColor || '#4e7c64',
      luckyNumbers: Array.isArray(slip.luckyNumbers) ? slip.luckyNumbers : [],
      plantId: slip.plantId || 'eucalyptus',
      plantName: slip.plantName || '',
      flowerLanguage: slip.flowerLanguage || '',
      luckyName: slip.luckyItem?.name || '',
      quote: slip.quote || ''
    };
    const next = [compact, ...clean.filter(s => s.date !== compact.date)];
    return next.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 30);
  }

  // ========================================================================
  // 4. 共享空間「共同養成植物」＋ 雙人暖陽加成（Shared Co-op Garden）
  // ========================================================================
  function createDefaultSharedGarden() {
    return {
      version: 1,
      speciesIndex: 0,
      progress: 0,
      lastWateredDate: null,
      wateredByToday: [],
      doubleSunlightDate: null,
      totalWatered: 0,
      collection: []
    };
  }

  function validateSharedGarden(raw) {
    const base = createDefaultSharedGarden();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
    const speciesIndex = Number.isInteger(raw.speciesIndex) && raw.speciesIndex >= 0
      ? raw.speciesIndex % SHARED_SPECIES.length : 0;
    const progress = Number.isInteger(raw.progress) && raw.progress >= 0
      ? Math.min(SHARED_BLOOM_TARGET, raw.progress) : 0;
    const lastWateredDate = validDate(raw.lastWateredDate) ? raw.lastWateredDate : null;
    const doubleSunlightDate = validDate(raw.doubleSunlightDate) ? raw.doubleSunlightDate : null;
    const totalWatered = Number.isInteger(raw.totalWatered) && raw.totalWatered >= 0 ? Math.min(999999, raw.totalWatered) : 0;
    const seenMembers = new Set();
    const wateredByToday = Array.isArray(raw.wateredByToday)
      ? raw.wateredByToday
        .filter(m => m && typeof m === 'object' && typeof m.id === 'string' && m.id && !seenMembers.has(m.id) && seenMembers.add(m.id))
        .slice(0, 24)
        .map(m => ({ id: m.id.slice(0, 100), name: String(m.name || '成員').trim().slice(0, 30) || '成員' }))
      : [];
    const collection = Array.isArray(raw.collection)
      ? raw.collection
        .filter(c => c && typeof c === 'object' && typeof c.id === 'string' && typeof c.name === 'string')
        .slice(0, 80)
        .map(c => ({ id: c.id.slice(0, 60), name: c.name.slice(0, 40), bloomedAt: validDate(c.bloomedAt) ? c.bloomedAt : '' }))
      : [];
    return { version: 1, speciesIndex, progress, lastWateredDate, wateredByToday, doubleSunlightDate, totalWatered, collection };
  }

  function waterSharedGarden(rawGarden, editor, todayStr, options = {}) {
    const garden = validateSharedGarden(rawGarden);
    if (!validDate(todayStr) || !editor || typeof editor.id !== 'string' || !editor.id) {
      return { garden, watered: false, alreadyWatered: false, triggeredDoubleSunlight: false, doubleSunlight: false, justBloomed: false, species: SHARED_SPECIES[garden.speciesIndex], message: '' };
    }
    const member = { id: editor.id.slice(0, 100), name: String(editor.name || '成員').trim().slice(0, 30) || '成員' };
    if (garden.lastWateredDate !== todayStr) {
      garden.wateredByToday = [];
    }
    const unlimited = !!options.unlimited;
    if (!unlimited && garden.wateredByToday.some(m => m.id === member.id)) {
      const species = SHARED_SPECIES[garden.speciesIndex] || SHARED_SPECIES[0];
      return {
        garden,
        watered: false,
        alreadyWatered: true,
        triggeredDoubleSunlight: false,
        doubleSunlight: garden.doubleSunlightDate === todayStr,
        justBloomed: false,
        species,
        message: `你今天已替共同植物「${species.name}」澆水，邀請其他成員一起澆水可觸發雙人暖陽加成`
      };
    }

    let rotated = false;
    if (garden.progress >= SHARED_BLOOM_TARGET) {
      garden.speciesIndex = (garden.speciesIndex + 1) % SHARED_SPECIES.length;
      garden.progress = 0;
      rotated = true;
    }

    if (!garden.wateredByToday.some(m => m.id === member.id)) {
      garden.wateredByToday.push(member);
    }
    garden.lastWateredDate = todayStr;
    garden.totalWatered += 1;
    garden.progress = Math.min(SHARED_BLOOM_TARGET, garden.progress + 1);

    let triggeredDoubleSunlight = false;
    if (garden.wateredByToday.length >= 2 && garden.doubleSunlightDate !== todayStr) {
      garden.doubleSunlightDate = todayStr;
      triggeredDoubleSunlight = true;
      if (garden.progress < SHARED_BLOOM_TARGET) {
        garden.progress = Math.min(SHARED_BLOOM_TARGET, garden.progress + 1);
      }
    }

    const species = SHARED_SPECIES[garden.speciesIndex] || SHARED_SPECIES[0];
    let justBloomed = false;
    if (garden.progress >= SHARED_BLOOM_TARGET) {
      justBloomed = true;
      const key = `${species.id}_${todayStr}`;
      if (!garden.collection.some(c => `${c.id}_${c.bloomedAt}` === key)) {
        garden.collection.unshift({ id: species.id, name: species.name, bloomedAt: todayStr });
        if (garden.collection.length > 80) garden.collection.length = 80;
      }
    }

    let message = '';
    if (justBloomed) {
      message = triggeredDoubleSunlight
        ? `雙人暖陽加成生效！共同培育的「${species.name}」已完整盛開並收錄`
        : `共同培育的「${species.name}」已達滿分盛開並收錄至空間圖鑑`;
    } else if (rotated) {
      message = `換上新的共同種子「${species.name}」（進度 ${garden.progress}/${SHARED_BLOOM_TARGET}）`;
    } else if (triggeredDoubleSunlight) {
      message = `雙人暖陽加成！${garden.wateredByToday.map(m => m.name).slice(0, 2).join('與')}同日接力澆水，「${species.name}」額外成長 +1（${garden.progress}/${SHARED_BLOOM_TARGET}）`;
    } else {
      message = `${member.name}已替「${species.name}」澆水（${garden.progress}/${SHARED_BLOOM_TARGET}），另一位成員同日澆水可觸發暖陽加成`;
    }

    return {
      garden,
      watered: true,
      alreadyWatered: false,
      triggeredDoubleSunlight,
      doubleSunlight: garden.doubleSunlightDate === todayStr,
      justBloomed,
      species,
      message
    };
  }

  function describeSharedGardenView(rawGarden, todayStr) {
    const garden = validateSharedGarden(rawGarden);
    const species = SHARED_SPECIES[garden.speciesIndex] || SHARED_SPECIES[0];
    const wateredByToday = garden.lastWateredDate === todayStr ? garden.wateredByToday : [];
    const wateredToday = wateredByToday.length > 0;
    const doubleSunlight = garden.doubleSunlightDate === todayStr;
    const p = garden.progress;
    const step = p <= 0 ? 0 : p >= SHARED_BLOOM_TARGET ? 14 : Math.min(13, Math.round((p / SHARED_BLOOM_TARGET) * 13));
    const stage = p >= SHARED_BLOOM_TARGET ? 'full_bloom' : p >= 6 ? 'first_bloom' : p >= 4 ? 'budding' : p >= 2 ? 'leafy' : p >= 1 ? 'sprout' : 'seed';
    const stageLabel = p >= SHARED_BLOOM_TARGET ? '共同盛開' : p >= 6 ? '初綻含香' : p >= 4 ? '含苞待放' : p >= 1 ? '共育成長中' : '等待第一滴水';
    return {
      isShared: true,
      isHoliday: false,
      speciesId: species.id,
      plantName: species.name,
      species,
      progress: p,
      maxProgress: SHARED_BLOOM_TARGET,
      days: step,
      stage,
      stageLabel,
      wateredToday,
      wateredByToday,
      doubleSunlight,
      effect: doubleSunlight ? 'sunbeams' : 'none',
      bloomColor: species.bloomColor,
      collection: garden.collection,
      totalWatered: garden.totalWatered
    };
  }

  function renderSharedGardenSvg(rawGarden, todayStr, growFromStep = null) {
    const view = describeSharedGardenView(rawGarden, todayStr);
    if (Number.isInteger(growFromStep)) view.growFromStep = growFromStep;
    return renderBotanicalSvg(view);
  }

  // ========================================================================
  // 5. 惜物暖陽加成、自選守護花、長情里程碑、月度惜物生活誌、情境推播
  // ========================================================================
  function grantV2UpdateWaterBonus(inputState, todayStr, amount = 14) {
    const state = syncState(inputState, todayStr);
    if (state.v2BonusGranted) {
      return { state, granted: false, added: 0 };
    }
    const add = Number.isInteger(amount) && amount > 0 ? amount : 14;
    state.v2BonusGranted = true;
    state.bonusWaterCharges = Math.min(999, (state.bonusWaterCharges || 0) + add);
    return { state, granted: true, added: add };
  }

  function grantFortuneWaterBonus(inputState, todayStr) {
    const state = syncState(inputState, todayStr);
    if (!validDate(todayStr)) return { state, granted: false, message: '' };
    if (state.fortuneWaterBonusDate === todayStr) {
      return { state, granted: false, message: '' };
    }
    state.fortuneWaterBonusDate = todayStr;
    state.totalWatered = Math.min(999999, (state.totalWatered || 0) + 1);

    const ctx = getActiveHolidayContext(todayStr);
    if (ctx && state.holiday) {
      if (ctx.phase === 'prep' && state.holiday.days < 7) {
        state.holiday.days = Math.min(7, state.holiday.days + 1);
        const view = describeView(state, todayStr);
        return {
          state,
          granted: true,
          justFullBloom: view.stage === 'full_bloom',
          message: `抽籤加碼！「${view.plantName}」澆水次數 +1（第 ${view.days}/${view.maxDays} 天）`
        };
      }
      state.bonusWaterCharges = Math.min(999, (state.bonusWaterCharges || 0) + 1);
      const view = describeView(state, todayStr);
      return {
        state,
        granted: true,
        justFullBloom: false,
        message: `抽籤加碼！「${view.plantName}」已達階段上限，已保留 1 次澆水（目前共 ${state.bonusWaterCharges} 次）`
      };
    }

    if (state.days >= 14) {
      state.speciesIndex = (state.speciesIndex + 1) % REGULAR_SPECIES.length;
      state.days = 1;
    } else {
      state.days = Math.min(14, state.days + 1);
      if (state.days >= 14) {
        const sp = REGULAR_SPECIES[state.speciesIndex] || REGULAR_SPECIES[0];
        addCollectionEntry(state, { id: sp.id, name: sp.name, type: 'regular', bloomedAt: todayStr });
      }
    }
    const view = describeView(state, todayStr);
    return {
      state,
      granted: true,
      justFullBloom: view.days >= 14,
      message: view.days >= 14
        ? `抽籤加碼！「${view.plantName}」澆水次數 +1，迎來第 14 天完整盛開！`
        : `抽籤加碼！「${view.plantName}」澆水次數 +1（第 ${view.days}/${view.maxDays} 天）`
    };
  }

  function recordCareSunlight(inputState, todayStr, reason = '用心照料日常物品') {
    const state = syncState(inputState, todayStr);
    if (!validDate(todayStr)) return { state, triggered: false, bonusGrowth: false, message: '' };
    if (state.sunlightCareDate === todayStr) {
      return { state, triggered: false, bonusGrowth: false, message: '' };
    }
    state.sunlightCareDate = todayStr;
    if (!Array.isArray(state.sunlightCareDates)) state.sunlightCareDates = [];
    if (!state.sunlightCareDates.includes(todayStr)) state.sunlightCareDates = [...state.sunlightCareDates, todayStr].sort().slice(-120);
    state.sunlightCareCount = Math.min(99999, (state.sunlightCareCount || 0) + 1);
    state.sunlightReason = String(reason || '用心照料日常物品').slice(0, 40);

    let bonusGrowth = false;
    // 新手需先完成至少 1 株一般植物盛開並欣賞完當日盛開，才自動切換為節日限定花朵
    const hasRegularBloom = state.collection.some(c => c.type === 'regular');
    const justBloomedRegularToday = !state.holiday && state.days >= 14 && state.lastWateredDate === todayStr;
    const ctx = (hasRegularBloom && !justBloomedRegularToday) ? getActiveHolidayContext(todayStr) : null;
    if (ctx && state.holiday) {
      if (ctx.phase === 'prep' && state.holiday.days < 7) {
        state.holiday.days = Math.min(7, state.holiday.days + 1);
        bonusGrowth = true;
      } else {
        state.bonusWaterCharges = Math.min(999, (state.bonusWaterCharges || 0) + 1);
        bonusGrowth = true;
      }
    } else if (!ctx && state.days < 14) {
      state.days = Math.min(14, state.days + 1);
      bonusGrowth = true;
      if (state.days >= 14) {
        const sp = REGULAR_SPECIES[state.speciesIndex] || REGULAR_SPECIES[0];
        addCollectionEntry(state, { id: sp.id, name: sp.name, type: 'regular', bloomedAt: todayStr });
      }
    }
    const view = describeView(state, todayStr);
    const message = bonusGrowth
      ? `惜物暖陽加成！因「${state.sunlightReason}」，${view.plantName} 獲得額外成長 +1`
      : `惜物暖陽加成已點亮！今日遇見稀有花間訪客的機率提升`;
    return { state, triggered: true, bonusGrowth, message };
  }

  function setPreferredFlower(inputState, speciesId) {
    const state = validateState(inputState);
    if (!speciesId) {
      state.preferredFlowerId = null;
      return { state, changed: true, flowerName: '' };
    }
    const unlocked = state.collection.some(c => c.id === speciesId);
    if (!unlocked) return { state, changed: false, flowerName: '' };
    const meta = getSpeciesMeta(speciesId);
    state.preferredFlowerId = meta.id;
    return { state, changed: true, flowerName: meta.name };
  }

  function getItemMilestone(item, todayStr) {
    if (!item || typeof item !== 'object') return null;
    const dateStr = validDate(todayStr) ? todayStr : new Date().toISOString().slice(0, 10);
    const uses = Number.isInteger(item.usageCount) && item.usageCount > 0 ? item.usageCount : 0;
    if (uses >= 100) return { label: '百次愛用', tier: 'gold', detail: `累計物盡其用 ${uses} 次` };
    if (uses >= 30) return { label: `愛用 ${uses} 次`, tier: 'warm', detail: `已穩定使用 ${uses} 次` };

    if (item.usageState !== 'pending') {
      const since = validDate(item.openedDate) ? item.openedDate
        : validDate(item.startDate) ? item.startDate
        : (Number.isFinite(item.createdAt) ? new Date(item.createdAt).toISOString().slice(0, 10) : null);
      if (since && validDate(since)) {
        const elapsed = diffDays(since, dateStr) + 1;
        if (elapsed >= 365) return { label: '相伴滿一年', tier: 'gold', detail: `已安穩陪伴 ${elapsed} 天` };
        if (elapsed >= 100) return { label: '長情百日', tier: 'warm', detail: `已安穩陪伴 ${elapsed} 天` };
      }
    }
    if (uses >= 10) return { label: `常伴 ${uses} 次`, tier: 'soft', detail: `累計物盡其用 ${uses} 次` };
    return null;
  }

  function buildMonthlyDigest(inputState, items = [], archivedItems = [], dailySlips = [], monthStr = '', todayStr = '') {
    const state = validateState(inputState);
    const refToday = validDate(todayStr) ? todayStr : new Date().toISOString().slice(0, 10);
    const curMonth = refToday.slice(0, 7);
    const targetMonth = /^\d{4}-\d{2}$/.test(monthStr) ? monthStr : curMonth;
    const [yr, mo] = targetMonth.split('-').map(Number);
    const monthLabel = `${yr} 年 ${mo} 月`;
    const monthStart = `${targetMonth}-01`;
    const lastDayNum = new Date(Date.UTC(yr, mo, 0)).getUTCDate();
    const monthEndFull = `${targetMonth}-${String(lastDayNum).padStart(2, '0')}`;
    const monthEnd = targetMonth === curMonth ? refToday : monthEndFull;

    const archived = Array.isArray(archivedItems) ? archivedItems : [];
    const active = Array.isArray(items) ? items : [];
    const slips = Array.isArray(dailySlips) ? dailySlips : [];

    const archivedThisMonth = archived.filter(it => {
      if (!it || !Number.isFinite(it.archivedAt)) return false;
      const d = new Date(it.archivedAt);
      const m = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      return m === targetMonth;
    });
    let archivedOnTimeCount = 0;
    let savedValue = 0;
    for (const it of archivedThisMonth) {
      const d = new Date(it.archivedAt);
      const archDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const onTime = !it.endDate || !validDate(it.endDate) || archDate <= it.endDate;
      if (onTime) {
        archivedOnTimeCount += 1;
        const p = Number(it.price);
        if (Number.isFinite(p) && p > 0) savedValue += p;
      }
    }
    const zeroWasteRate = archivedThisMonth.length > 0
      ? Math.round((archivedOnTimeCount / archivedThisMonth.length) * 100)
      : null;

    const allTracked = [...active, ...archived];
    let totalUsageCheckins = 0;
    const valueCandidates = [];
    let longestCompanion = null;
    for (const it of allTracked) {
      if (!it) continue;
      const totalUses = Number.isInteger(it.usageCount) && it.usageCount > 0 ? it.usageCount : 0;
      const byMonthVal = it.usageByMonth && typeof it.usageByMonth === 'object' ? Number(it.usageByMonth[targetMonth]) : NaN;
      const monthUses = Number.isInteger(byMonthVal) && byMonthVal > 0
        ? byMonthVal
        : (validDate(it.lastUsedDate) && it.lastUsedDate.startsWith(targetMonth) ? totalUses : 0);
      totalUsageCheckins += monthUses;

      const p = Number(it.price);
      const archivedInTarget = archivedThisMonth.some(a => a.id === it.id);
      if (Number.isFinite(p) && p > 0 && totalUses > 0 && (monthUses > 0 || archivedInTarget)) {
        valueCandidates.push({ id: it.id, name: it.name, uses: totalUses, monthUses, price: p, unitCost: Math.max(1, Math.round(p / totalUses)) });
      }

      if (it.usageState !== 'pending') {
        const since = validDate(it.openedDate) ? it.openedDate
          : validDate(it.startDate) ? it.startDate
          : (Number.isFinite(it.createdAt) ? new Date(it.createdAt).toISOString().slice(0, 10) : null);
        const archDateStr = Number.isFinite(it.archivedAt)
          ? new Date(it.archivedAt).toISOString().slice(0, 10)
          : null;
        if (since && validDate(since) && since <= monthEnd && (!archDateStr || archDateStr >= monthStart)) {
          const endRef = archDateStr && archDateStr < monthEnd ? archDateStr : monthEnd;
          const days = Math.max(1, diffDays(since, endRef) + 1);
          if (!longestCompanion || days > longestCompanion.days) {
            longestCompanion = { id: it.id, name: it.name, days };
          }
        }
      }
    }
    valueCandidates.sort((a, b) => a.unitCost - b.unitCost || b.uses - a.uses);
    const bestValueItems = valueCandidates.slice(0, 3);

    const bloomedThisMonth = state.collection.filter(c => typeof c.bloomedAt === 'string' && c.bloomedAt.startsWith(targetMonth));
    const uniqueUnlocked = new Set(state.collection.map(c => c.id)).size;
    const slipsThisMonth = slips.filter(s => typeof s.date === 'string' && s.date.startsWith(targetMonth));
    const visitorsInMonth = state.visitors.filter(v => typeof v.firstSeenAt === 'string' && v.firstSeenAt.startsWith(targetMonth)).length;
    const careSunlightDays = Array.isArray(state.sunlightCareDates)
      ? state.sunlightCareDates.filter(d => d.startsWith(targetMonth)).length
      : (state.sunlightCareDate && state.sunlightCareDate.startsWith(targetMonth) ? 1 : 0);
    const hasRecords = archivedThisMonth.length > 0 || totalUsageCheckins > 0 || bloomedThisMonth.length > 0 || slipsThisMonth.length > 0 || careSunlightDays > 0 || visitorsInMonth > 0;

    return {
      month: targetMonth,
      monthLabel,
      hasRecords,
      archivedTotalCount: archivedThisMonth.length,
      archivedOnTimeCount,
      zeroWasteRate,
      savedValue: Math.round(savedValue),
      totalUsageCheckins,
      bestValueItems,
      longestCompanion,
      bloomedThisMonth,
      totalUnlockedFlowers: uniqueUnlocked,
      totalWatered: state.totalWatered || 0,
      visitorsMetCount: visitorsInMonth,
      slipsCount: slipsThisMonth.length,
      careSunlightDays
    };
  }

  function buildContextualWateringNotification(inputState, items = [], targetDateStr = '') {
    const dateStr = validDate(targetDateStr) ? targetDateStr : new Date().toISOString().slice(0, 10);
    const state = syncState(inputState, dateStr);
    const view = describeView(state, dateStr);
    const active = Array.isArray(items) ? items.filter(it => it && it.usageState !== 'archived' && it.usageState !== 'pending') : [];
    const expiring = active
      .filter(it => it.endDate && validDate(it.endDate))
      .map(it => ({ name: it.name, left: diffDays(dateStr, it.endDate) }))
      .filter(x => x.left >= 0 && x.left <= 3)
      .sort((a, b) => a.left - b.left);

    if (view.isHoliday) {
      if (view.phase === 'day') {
        return {
          title: `${view.holidayName}快樂 · ${view.plantName}盛開中`,
          body: `今日限定「${view.plantName}」已為你完全綻放，進來澆水並聽聽專屬節日音效吧。`
        };
      }
      if (view.phase === 'prep' && view.daysUntil === 1) {
        return {
          title: `明天就是${view.holidayName} · 記得來澆水`,
          body: `限定植物「${view.plantName}」正在含苞待放，今天澆水就能迎接明日盛開。`
        };
      }
      return {
        title: `${view.holidayName}花期倒數 · 澆水提醒`,
        body: `替「${view.plantName}」澆點水，順便抽張今日運勢籤吧。`
      };
    }

    if (view.days === 13) {
      return {
        title: `${view.plantName}即將完整盛開`,
        body: `再澆一次水就能迎來第 14 天金色盛開與專屬樂音，今天別錯過了。`
      };
    }

    if (expiring.length > 0) {
      const top = expiring[0];
      const dayHint = top.left === 0 ? '今天到期' : `剩 ${top.left} 天`;
      return {
        title: `每日澆水與惜物提醒`,
        body: `「${top.name}」${dayHint}${expiring.length > 1 ? `（共 ${expiring.length} 項將到期）` : ''}，順手幫「${view.plantName}」澆點水吧。`
      };
    }

    return {
      title: `早安 · 幫「${view.plantName}」澆點水`,
      body: `今天來替植物補點水、抽張今日公廟運勢籤，把日子照顧好。`
    };
  }

  const api = {
    STORAGE_KEY,
    WATER_REMINDER_KEY,
    DAILY_SLIPS_KEY,
    WATER_NOTIFICATION_ID,
    SHARED_BLOOM_TARGET,
    REGULAR_SPECIES,
    SHARED_SPECIES,
    HOLIDAY_CATALOG,
    LUNAR_TABLE,
    VISITORS,
    getSpeciesMeta,
    getAllCatalogEntries,
    getAllVisitors,
    validDate,
    addDays,
    diffDays,
    buildYearHolidays,
    getDateDayNotice,
    getActiveHolidayContext,
    createDefaultState,
    validateState,
    syncState,
    isWateredToday,
    waterToday,
    describeView,
    getDailyCopy,
    renderBotanicalSvg,
    renderFlowerPortraitSvg,
    nextWateringReminderDate,
    validateWaterReminderConfig,
    getDailyVisitor,
    interactWithVisitor,
    renderVisitorSvg,
    generateDailySlip,
    validateDailySlips,
    upsertDailySlip,
    createDefaultSharedGarden,
    validateSharedGarden,
    waterSharedGarden,
    describeSharedGardenView,
    renderSharedGardenSvg,
    grantV2UpdateWaterBonus,
    grantFortuneWaterBonus,
    recordCareSunlight,
    setPreferredFlower,
    getItemMilestone,
    buildMonthlyDigest,
    buildContextualWateringNotification
  };

  if (typeof module === 'object' && module.exports) module.exports = api;
  root.ExpiryBotanical = api;
})(typeof window === 'object' ? window : globalThis);
