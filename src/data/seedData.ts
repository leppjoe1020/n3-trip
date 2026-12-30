// seedData.ts：種子資料。60 張語境卡、20 個盲點（各 3 題）、12 個獨旅關卡、24 句動漫語氣對照。
// 日文句的標記寫法見 types.ts。改完請跑 npm run validate。
import type { AnimeLine, BlindSpot, ContextCard, Mission, SeedData } from './types';

// ═══════════════════════════════════════════════════════════
// 一、N3 核心語境卡 60 張：動詞變化 27、敬語與丁寧 13、漢字詞彙 20
// jlpt_level 依坊間教材慣例，官方沒有公布清單
// ═══════════════════════════════════════════════════════════
export const contextCards: ContextCard[] = [
  // ───────────── 動詞變化 ─────────────
  {
    id: 'c01', group: 'verb', kanji: '間に合う', kana: 'まにあう', romaji: 'maniau', meaning_zh: '來得及、趕得上',
    textbook_example: { jp: '急[いそ]がないと、^條件/終電[しゅうでん]に^對象/{間[ま]に合[あ]いません}。', zh: '不快一點就趕不上末班電車。' },
    anime_casual_example: { jp: 'やばい、/もう/{間[ま]に合[あ]わねえ}！', zh: '糟了，已經來不及了！' },
    solo_travel_example: { jp: '今[いま]から/行[い]けば、^條件/最終[さいしゅう]バスに^對象/{間[ま]に合[あ]います}か。', zh: '現在過去，趕得上末班公車嗎？' },
    grammar_tag: 'conditional', jlpt_level: 'N4',
    common_trap: '趕上「什麼」用に：電車に間に合う，不說「電車を」。口語的間に合わねえ＝間に合わない。',
  },
  {
    id: 'c02', group: 'verb', kanji: '乗り換える', kana: 'のりかえる', romaji: 'norikaeru', meaning_zh: '轉乘、換車',
    textbook_example: { jp: '次[つぎ]の^修飾/駅[えき]で^場所/地下鉄[ちかてつ]に^結果/{乗[の]り換[か]えます}。', zh: '在下一站轉搭地鐵。' },
    anime_casual_example: { jp: '急[いそ]げ、/ここで^場所/{乗[の]り換[か]える}ぞ！', zh: '快點，要在這裡換車了！' },
    solo_travel_example: { jp: '浅草[あさくさ]に^到達點/行[い]きたいんですが、^前言/どこで^場所/{乗[の]り換[か]えれば}/いいですか。', zh: '我想去淺草，請問要在哪裡換車？' },
    grammar_tag: 'ni-de', jlpt_level: 'N4',
    common_trap: '換到「哪一班」用に，「在哪裡」換用で：上野で銀座線に乗り換える。兩個助詞一對調，意思就不通。',
  },
  {
    id: 'c03', group: 'verb', kanji: '乗り過ごす', kana: 'のりすごす', romaji: 'norisugosu', meaning_zh: '坐過站',
    textbook_example: { jp: '居眠[いねむ]りを^受詞/して、^原因/駅[えき]を^受詞/{乗[の]り過[す]ごしてしまいました}。', zh: '打瞌睡，結果坐過站了。' },
    anime_casual_example: { jp: 'げっ、/{乗[の]り過[す]ごしちゃった}！', zh: '慘了，坐過站了！' },
    solo_travel_example: { jp: '{乗[の]り過[す]ごしてしまった}んですが、^前言/どうすれば/いいですか。', zh: '我坐過站了，請問該怎麼辦？' },
    grammar_tag: 'te-shimau', jlpt_level: 'N3',
    common_trap: '過ごす 是「度過」，加上乗り 才是坐過站。搭錯車是乗り間違える，別混在一起。',
  },
  {
    id: 'c04', group: 'verb', kanji: '預ける', kana: 'あずける', romaji: 'azukeru', meaning_zh: '寄放、託付',
    textbook_example: { jp: '旅行[りょこう]の^修飾/前[まえ]に、^時間/犬[いぬ]を^受詞/友[とも]だちに^對象/{預[あず]けました}。', zh: '旅行前把狗託給朋友照顧。' },
    anime_casual_example: { jp: '背中[せなか]は^主題/お前[まえ]に^對象/{預[あず]けた}！', zh: '我的背後就交給你了！' },
    solo_travel_example: { jp: 'チェックインの^修飾/前[まえ]に、^時間/荷物[にもつ]を^受詞/{預[あず]けても}/いいですか。', zh: '入住前可以先寄放行李嗎？' },
    grammar_tag: 'pair', jlpt_level: 'N3',
    common_trap: '我去寄放＝預ける，對方幫我保管＝預かる。請人保管要說「預かってもらえますか」，說「預けてもらえますか」會變成叫對方去寄放。',
  },
  {
    id: 'c05', group: 'verb', kanji: '落ち着く', kana: 'おちつく', romaji: 'ochitsuku', meaning_zh: '冷靜、沉穩、安頓',
    textbook_example: { jp: '地震[じしん]の^修飾/ときは、^主題/{落[お]ち着[つ]いて}/行動[こうどう]してください。', zh: '地震時請冷靜行動。' },
    anime_casual_example: { jp: '{落[お]ち着[つ]け}！/まだ/手[て]は^對比/ある。', zh: '冷靜！還有辦法。' },
    solo_travel_example: { jp: '{落[お]ち着[つ]いた}/雰囲気[ふんいき]の^修飾/店[みせ]を^受詞/探[さが]しているんですが…^前言', zh: '我在找氣氛沉穩的店……' },
    grammar_tag: 'te-form', jlpt_level: 'N3',
    common_trap: '落ち着いた＋名詞 是「沉穩的、安靜的」，不是「已經冷靜下來的」。命令朋友用落ち着け，廣播會說落ち着いてください。',
  },
  {
    id: 'c06', group: 'verb', kanji: '見つかる', kana: 'みつかる', romaji: 'mitsukaru', meaning_zh: '（東西）找到了、被發現',
    textbook_example: { jp: 'なくした/かぎが^主語/やっと/{見[み]つかりました}。', zh: '弄丟的鑰匙終於找到了。' },
    anime_casual_example: { jp: 'やっべ、/{見[み]つかった}！', zh: '慘了，被發現了！' },
    solo_travel_example: { jp: 'スマホが^主語/{見[み]つかったら}、^條件/この/番号[ばんごう]に^對象/電話[でんわ]してもらえますか。', zh: '手機找到的話，可以打這支電話給我嗎？' },
    grammar_tag: 'pair', jlpt_level: 'N4',
    common_trap: '東西「被找到」用が見つかる，人「去找到」用を見つける。還在找是探す，三個別都翻成「找」。',
  },
  {
    id: 'c07', group: 'verb', kanji: '断る', kana: 'ことわる', romaji: 'kotowaru', meaning_zh: '拒絕、婉拒',
    textbook_example: { jp: '予約[よやく]が^主語/いっぱいで、^原因/店[みせ]に^動作者/{断[ことわ]られました}。', zh: '因為預約滿了，被店家拒絕了。' },
    anime_casual_example: { jp: '{断[ことわ]る}！　/そんな/うまい話[はなし]、/信[しん]じられるか。', zh: '我拒絕！這麼好的事，誰信啊。' },
    solo_travel_example: { jp: 'ほかの/店[みせ]では^對比/予約[よやく]が^主語/なくて/{断[ことわ]られた}んですが、^前言/こちらは^對比/予約[よやく]なしでも/入[はい]れますか。', zh: '別家店因為我沒預約，拒絕了我，這裡沒預約也可以進去嗎？' },
    grammar_tag: 'passive', jlpt_level: 'N3',
    common_trap: '受身句裡，拒絕你的那一方用に：店に断られた。「お断りします」語氣很硬，旅行時婉拒說「大丈夫です」就好。',
  },
  {
    id: 'c08', group: 'verb', kanji: '迷う', kana: 'まよう', romaji: 'mayou', meaning_zh: '迷路、猶豫',
    textbook_example: { jp: '知[し]らない/町[まち]で^場所/道[みち]に^對象/{迷[まよ]ってしまいました}。', zh: '在陌生的城市迷路了。' },
    anime_casual_example: { jp: '{迷[まよ]ってる}/暇[ひま]は^對比/ない、/行[い]くぞ！', zh: '沒時間猶豫了，走！' },
    solo_travel_example: { jp: '道[みち]に^對象/{迷[まよ]ってしまった}んですが、^前言/駅[えき]は^主題/どちらですか。', zh: '我迷路了，請問車站在哪個方向？' },
    grammar_tag: 'ni-de', jlpt_level: 'N3',
    common_trap: '迷路固定說「道に迷う」，助詞是に，不是で 也不是を。單獨說迷う 多半是「猶豫不決」。',
  },
  {
    id: 'c09', group: 'verb', kanji: '慣れる', kana: 'なれる', romaji: 'nareru', meaning_zh: '習慣、熟練',
    textbook_example: { jp: '日本[にほん]の^修飾/生活[せいかつ]に^對象/だんだん/{慣[な]れてきました}。', zh: '漸漸習慣日本的生活了。' },
    anime_casual_example: { jp: 'へっ、/この/痛[いた]みにも^也/{慣[な]れてきた}ぜ！', zh: '嘿，這種痛我也漸漸習慣了！' },
    solo_travel_example: { jp: 'まだ/{慣[な]れていない}ので、^原因/切符[きっぷ]の^修飾/買[か]い方[かた]を^受詞/教[おし]えてもらえますか。', zh: '我還不熟，可以教我怎麼買票嗎？' },
    grammar_tag: 'te-kuru', jlpt_level: 'N4',
    common_trap: '習慣「什麼」用に。一路慢慢習慣到現在＝慣れてきた；「我已經習慣了」是慣れました，不是慣れます。',
  },
  {
    id: 'c10', group: 'verb', kanji: '含む', kana: 'ふくむ', romaji: 'fukumu', meaning_zh: '包含',
    textbook_example: { jp: 'この/値段[ねだん]には^地點/税金[ぜいきん]が^主語/{含[ふく]まれています}。', zh: '這個價格含稅。' },
    anime_casual_example: { jp: 'その/言葉[ことば]、/裏[うら]の^修飾/意味[いみ]も^也/{含[ふく]んでんだろ}？', zh: '那句話還有弦外之音吧？' },
    solo_travel_example: { jp: '朝食[ちょうしょく]は^主題/料金[りょうきん]に^地點/{含[ふく]まれていますか}。', zh: '費用有含早餐嗎？' },
    grammar_tag: 'passive', jlpt_level: 'N3',
    common_trap: '「有含在裡面」用受身的狀態：含まれている，裝東西的那一邊用に。中文說「有含早餐」，日文的主角是早餐。',
  },
  {
    id: 'c11', group: 'verb', kanji: '壊れる', kana: 'こわれる', romaji: 'kowareru', meaning_zh: '壞掉',
    textbook_example: { jp: 'この/時計[とけい]は^主題/{壊[こわ]れています}。', zh: '這個時鐘壞了。' },
    anime_casual_example: { jp: 'おい、/また/{壊[こわ]れてる}じゃねえか！', zh: '喂，不是又壞了嗎！' },
    solo_travel_example: { jp: '部屋[へや]の^修飾/エアコンが^主語/{壊[こわ]れている}みたいなんですが…^前言', zh: '房間的冷氣好像壞了……' },
    grammar_tag: 'te-iru', jlpt_level: 'N4',
    common_trap: '「現在是壞的」用壊れている（結果還在）。壊れました 只說「剛剛壞掉」這件事。自己弄壞才是壊す。',
  },
  {
    id: 'c12', group: 'verb', kanji: '温める', kana: 'あたためる', romaji: 'atatameru', meaning_zh: '加熱、弄熱',
    textbook_example: { jp: '電子[でんし]レンジで^手段/二分[にふん]/{温[あたた]めてください}。', zh: '請用微波爐加熱兩分鐘。' },
    anime_casual_example: { jp: 'ほら、/{温[あたた]めといた}から、^原因/食[く]えよ。', zh: '喏，我先熱好了，快吃吧。' },
    solo_travel_example: { jp: 'すみません、/これ、/{温[あたた]めてもらえますか}。', zh: '不好意思，這個可以幫我加熱嗎？' },
    grammar_tag: 'juju', jlpt_level: 'N3',
    common_trap: '店員問「温めますか」，要就答「お願いします」，不要才答「大丈夫です」。東西自己變暖是自動詞温まる。',
  },
  {
    id: 'c13', group: 'verb', kanji: '待たせる', kana: 'またせる', romaji: 'mataseru', meaning_zh: '讓人等',
    textbook_example: { jp: '友[とも]だちを^受詞/三十分[さんじゅっぷん]も^強調/{待[ま]たせてしまいました}。', zh: '讓朋友等了三十分鐘之久。' },
    anime_casual_example: { jp: 'いつまで^終點/{待[ま]たせる}/気[き]だよ！', zh: '你到底要讓我等到什麼時候！' },
    solo_travel_example: { jp: '{お待[ま]たせして}/すみません。/予約[よやく]した/林[はやし]です。', zh: '不好意思讓您久等了，我是有預約的林。' },
    grammar_tag: 'causative', jlpt_level: 'N3',
    common_trap: '讓別人等＝待たせる；自己被迫等＝待たされる：一時間も待たされた。方向剛好相反。',
  },
  {
    id: 'c14', group: 'verb', kanji: '頼む', kana: 'たのむ', romaji: 'tanomu', meaning_zh: '拜託、點（餐）',
    textbook_example: { jp: '友[とも]だちに^動作者/お土産[みやげ]を^受詞/{頼[たの]まれています}。', zh: '朋友託我買伴手禮（還沒買）。' },
    anime_casual_example: { jp: '{頼[たの]む}、/力[ちから]を^受詞/貸[か]してくれ！', zh: '拜託，借我力量！' },
    solo_travel_example: { jp: 'すみません、/これは^主題/{頼[たの]んでいません}。', zh: '不好意思，我沒有點這個。' },
    grammar_tag: 'te-iru', jlpt_level: 'N3',
    common_trap: '送錯餐時說頼んでいません（到現在都沒點過），說成頼みません 會變成「我不要點」。受人之託、事情還在身上，用頼まれている。',
  },
  {
    id: 'c15', group: 'verb', kanji: '到着', kana: 'とうちゃく', romaji: 'tōchaku', meaning_zh: '抵達（比着く 鄭重）',
    textbook_example: { jp: '電車[でんしゃ]は^主題/たった今[いま]/{到着[とうちゃく]したところです}。', zh: '電車剛剛到站。' },
    anime_casual_example: { jp: '{到着[とうちゃく]したばっか}なのに、^轉折/もう/敵[てき]かよ！', zh: '才剛到就有敵人喔！' },
    solo_travel_example: { jp: '今[いま]、/空港[くうこう]に^到達點/{到着[とうちゃく]したところ}なんですが、^前言/バス乗[の]り場[ば]は^主題/どこですか。', zh: '我剛到機場，請問公車站在哪裡？' },
    grammar_tag: 'tokoro', jlpt_level: 'N3',
    common_trap: '就在這一刻＝〜たところ；過了幾天還覺得「才剛到」＝〜たばかり。口語的ばっか＝ばかり。',
  },
  {
    id: 'c16', group: 'verb', kanji: '見られる', kana: 'みられる', romaji: 'mirareru', meaning_zh: '看得到；被看到',
    textbook_example: { jp: 'この/展望台[てんぼうだい]から^起點/夜景[やけい]が^對象/{見[み]られます}。', zh: '從這個展望台看得到夜景。' },
    anime_casual_example: { jp: 'こんな/ところ、/誰[だれ]かに^動作者/{見[み]られたら}^條件/どうすんだよ！', zh: '這種樣子被人看到怎麼辦啊！' },
    solo_travel_example: { jp: 'ここでしか/{見[み]られない}/景色[けしき]は^主題/ありますか。', zh: '有沒有只有這裡才看得到的風景？' },
    grammar_tag: 'rareru', jlpt_level: 'N3',
    common_trap: '同一個見られる：夜景が＝看得到（可能），誰かに＝被看到（受身），看助詞就知道。口語的見れる 在考試算錯。',
  },
  {
    id: 'c17', group: 'verb', kanji: '済ませる', kana: 'すませる', romaji: 'sumaseru', meaning_zh: '做完、辦妥',
    textbook_example: { jp: '宿題[しゅくだい]を^受詞/{済[す]ませてから}、^順序/ゲームを^受詞/します。', zh: '先把作業做完再玩遊戲。' },
    anime_casual_example: { jp: 'さっさと/{済[す]ませて}、^順序/帰[かえ]ろうぜ。', zh: '快點搞定，回家吧。' },
    solo_travel_example: { jp: '支払[しはら]いは^主題/もう/{済[す]ませました}。', zh: '我已經付過款了。' },
    grammar_tag: 'pair', jlpt_level: 'N3',
    common_trap: '人去辦完＝を済ませる，事情了結＝が済む。付清了也常說「支払いは済んでいます」。',
  },
  {
    id: 'c18', group: 'verb', kanji: '諦める', kana: 'あきらめる', romaji: 'akirameru', meaning_zh: '放棄、死心',
    textbook_example: { jp: 'ここまで^終點/来[き]て、/{諦[あきら]めるわけにはいきません}。', zh: '都走到這裡了，不能放棄。' },
    anime_casual_example: { jp: '仲間[なかま]が^主語/いるのに、^轉折/{諦[あきら]めるわけねえ}だろ！', zh: '還有同伴在，我怎麼可能放棄！' },
    solo_travel_example: { jp: 'じゃあ、/今日[きょう]は^對比/{諦[あきら]めます}。', zh: '那我今天就算了。（聽到賣完時回店員）' },
    grammar_tag: 'wake', jlpt_level: 'N3',
    common_trap: '〜わけにはいかない 是「情理上不能這麼做」，「做不到」是諦められない。動漫的諦めるわけねえ＝諦めるわけがない，是「怎麼可能放棄」。',
  },
  {
    id: 'c19', group: 'verb', kanji: '守る', kana: 'まもる', romaji: 'mamoru', meaning_zh: '保護、遵守',
    textbook_example: { jp: '約束[やくそく]は^主題/必[かなら]ず/{守[まも]ってください}。', zh: '約定請一定要遵守。' },
    anime_casual_example: { jp: 'みんなは^主題/俺[おれ]が^主語/{守[まも]る}！', zh: '大家由我來保護！' },
    solo_travel_example: { jp: '館内[かんない]の^修飾/ルールを^受詞/{守[まも]って}/ご利用[りよう]ください。', zh: '請遵守館內規定使用。（告示、廣播）' },
    grammar_tag: 'wa-ga', jlpt_level: 'N3',
    common_trap: '俺が守る 強調「是我，不是別人」；換成俺は守る 只是在介紹自己會這麼做，氣勢完全不同。',
  },
  {
    id: 'c20', group: 'verb', kanji: '届く', kana: 'とどく', romaji: 'todoku', meaning_zh: '送到、搆得到',
    textbook_example: { jp: '注文[ちゅうもん]した/本[ほん]が^主語/今日[きょう]/{届[とど]きました}。', zh: '訂的書今天到了。' },
    anime_casual_example: { jp: 'くそっ、/あと/一歩[いっぽ]/{届[とど]かねえ}！', zh: '可惡，就差一步搆不到！' },
    solo_travel_example: { jp: '黒[くろ]い/財布[さいふ]が^主語/{届[とど]いていませんか}。', zh: '請問有沒有人送來一個黑色錢包？' },
    grammar_tag: 'pair', jlpt_level: 'N3',
    common_trap: '問失物「有沒有送來」是届いていませんか。東西到＝届く（自動詞），人送去＝届ける（他動詞）。',
  },
  {
    id: 'c21', group: 'verb', kanji: '濡れる', kana: 'ぬれる', romaji: 'nureru', meaning_zh: '淋濕、弄濕',
    textbook_example: { jp: '雨[あめ]に^動作者/降[ふ]られて、^原因/服[ふく]が^主語/{濡[ぬ]れてしまいました}。', zh: '淋到雨，衣服濕了。' },
    anime_casual_example: { jp: 'うわっ、/びしょ{濡[ぬ]れ}じゃん！', zh: '哇，你全身濕透了耶！' },
    solo_travel_example: { jp: '靴[くつ]が^主語/{濡[ぬ]れてしまった}んですが、^前言/乾[かわ]かせる/ところは^主題/ありますか。', zh: '鞋子濕了，請問有可以烘乾的地方嗎？' },
    grammar_tag: 'passive', jlpt_level: 'N3',
    common_trap: '「被雨淋」是雨に降られる，用受身表示困擾，雨 用に 標示。濡れる 是自動詞，前面用が。',
  },
  {
    id: 'c22', group: 'verb', kanji: '似合う', kana: 'にあう', romaji: 'niau', meaning_zh: '適合（穿搭、氣質）',
    textbook_example: { jp: 'この/帽子[ぼうし]は、^主題/あなたに^對象/{似合[にあ]いそうです}。', zh: '這頂帽子看起來會很適合你。' },
    anime_casual_example: { jp: 'え、/めっちゃ/{似合[にあ]ってる}じゃん！', zh: '咦，超適合你的耶！' },
    solo_travel_example: { jp: '私[わたし]に^對象/{似合[にあ]いそうな}/色[いろ]は^主題/どれですか。', zh: '哪個顏色看起來適合我？' },
    grammar_tag: 'sou-you', jlpt_level: 'N3',
    common_trap: '適合「誰」用に。還沒穿、看起來會適合＝似合いそう；已經穿在身上，稱讚要說似合っている。尺寸合不合是合う，不是似合う。',
  },
  {
    id: 'c23', group: 'verb', kanji: '切れる', kana: 'きれる', romaji: 'kireru', meaning_zh: '用完、斷掉、過期',
    textbook_example: { jp: '電池[でんち]が^主語/{切[き]れて}、^原因/時計[とけい]が^主語/止[と]まりました。', zh: '電池沒電，時鐘停了。' },
    anime_casual_example: { jp: 'くっ、/魔力[まりょく]が^主語/{切[き]れそう}だ…！', zh: '唔，魔力快用完了……！' },
    solo_travel_example: { jp: 'スマホの^修飾/充電[じゅうでん]が^主語/{切[き]れそう}なんですが、^前言/充電[じゅうでん]できる/ところは^主題/ありますか。', zh: '我的手機快沒電了，有可以充電的地方嗎？' },
    grammar_tag: 'sou-you', jlpt_level: 'N3',
    common_trap: '「快沒了」是切れそう，「聽說會斷」是切れるそう。只差一個る，意思完全不同。',
  },
  {
    id: 'c24', group: 'verb', kanji: '向かう', kana: 'むかう', romaji: 'mukau', meaning_zh: '前往、朝向',
    textbook_example: { jp: '台風[たいふう]が^主語/東京[とうきょう]に^方向/{向[む]かっています}。', zh: '颱風正朝東京前進。' },
    anime_casual_example: { jp: '今[いま]/そっちに^方向/{向[む]かってる}！/待[ま]ってろ！', zh: '我正往你那邊去！等我！' },
    solo_travel_example: { jp: '今[いま]、/ホテルに^方向/{向[む]かっている}んですが、^前言/三十分[さんじゅっぷん]ほど/遅[おく]れそうです。', zh: '我正往飯店去，大概會晚三十分鐘到。' },
    grammar_tag: 'te-iru', jlpt_level: 'N3',
    common_trap: '「我在路上」說向かっています。說行っています 會變成「已經去了，人在那裡」。',
  },
  {
    id: 'c25', group: 'verb', kanji: '通じる', kana: 'つうじる', romaji: 'tsūjiru', meaning_zh: '（語言、電話）通',
    textbook_example: { jp: '山[やま]の^修飾/中[なか]では^場所/電話[でんわ]が^主語/{通[つう]じません}。', zh: '在山裡電話打不通。' },
    anime_casual_example: { jp: 'お前[まえ]には^對象/冗談[じょうだん]が^主語/{通[つう]じねえ}のかよ。', zh: '跟你開不起玩笑是吧。' },
    solo_travel_example: { jp: 'すみません、/英語[えいご]は^主題/{通[つう]じますか}。', zh: '不好意思，請問這裡講英文通嗎？' },
    grammar_tag: 'wa-ga', jlpt_level: 'N3',
    common_trap: '主角是「英語」，不是對方。英語は通じますか 問的是這裡通不通，比「英語を話せますか」（你會講嗎）客氣。',
  },
  {
    id: 'c26', group: 'verb', kanji: '慌てる', kana: 'あわてる', romaji: 'awateru', meaning_zh: '慌張、急忙',
    textbook_example: { jp: '{慌[あわ]てて}/家[いえ]を^起點/出[で]て、^原因/財布[さいふ]を^受詞/忘[わす]れました。', zh: '匆忙出門，結果忘了帶錢包。' },
    anime_casual_example: { jp: '{慌[あわ]てんな}って！/まだ/時間[じかん]は^對比/ある。', zh: '就叫你別慌了！還有時間。' },
    solo_travel_example: { jp: '{慌[あわ]てて}/電車[でんしゃ]を^起點/降[お]りて、^順序/傘[かさ]を^受詞/忘[わす]れてしまいました。', zh: '匆忙下車，把傘忘在車上了。' },
    grammar_tag: 'te-form', jlpt_level: 'N3',
    common_trap: '慌てて＋動詞＝急急忙忙地做，て形在修飾後面的動作。請人別慌是慌てないで，口語說慌てんな。',
  },
  {
    id: 'c27', group: 'verb', kanji: '話せる', kana: 'はなせる', romaji: 'hanaseru', meaning_zh: '會說、能說',
    textbook_example: { jp: '日本語[にほんご]が^對象/少[すこ]し/{話[はな]せるようになりました}。', zh: '變得會說一點日文了。' },
    anime_casual_example: { jp: 'お前[まえ]、/いつの間[ま]に/{話[はな]せるようになった}んだ？', zh: '你什麼時候變得會說話了？' },
    solo_travel_example: { jp: '少[すこ]ししか/{話[はな]せません}が、^轉折/日本語[にほんご]で^手段/大丈夫[だいじょうぶ]です。', zh: '我只會說一點，但用日文沒問題。' },
    grammar_tag: 'you-ni', jlpt_level: 'N3',
    common_trap: '「變得會了」是可能形＋ようになる：話せるようになった。說話すようになった 是「開始肯開口了」，講的是習慣不是能力。',
  },

  // ───────────── 敬語與丁寧 ─────────────
  {
    id: 'c28', group: 'keigo', kanji: 'いらっしゃる', kana: 'いらっしゃる', romaji: 'irassharu', meaning_zh: '（尊敬）在、來、去',
    textbook_example: { jp: '社長[しゃちょう]は^主題/今[いま]、/会議室[かいぎしつ]に^地點/{いらっしゃいます}。', zh: '社長現在在會議室。' },
    anime_casual_example: { jp: 'お嬢様[じょうさま]、/こんな/ところに^地點/{いらっしゃった}んですね！', zh: '大小姐，原來您在這裡啊！（管家角色）' },
    solo_travel_example: { jp: '中国語[ちゅうごくご]が^對象/できる/方[かた]は^主題/{いらっしゃいますか}。', zh: '請問有會中文的人嗎？' },
    grammar_tag: 'keigo', jlpt_level: 'N3',
    common_trap: '只能用在別人身上。說自己在哪裡，用います 或おります：×私は台湾にいらっしゃいます。',
  },
  {
    id: 'c29', group: 'keigo', kanji: '召し上がる', kana: 'めしあがる', romaji: 'meshiagaru', meaning_zh: '（尊敬）吃、喝',
    textbook_example: { jp: '先生[せんせい]は^主題/お酒[さけ]を^受詞/{召[め]し上[あ]がりますか}。', zh: '老師您喝酒嗎？' },
    anime_casual_example: { jp: 'さあ、/{召[め]し上[あ]がれ}！', zh: '來，請享用！' },
    solo_travel_example: { jp: 'こちらで^場所/{召[め]し上[あ]がりますか}、/お持[も]ち帰[かえ]りですか。', zh: '請問內用還是外帶？（店員）' },
    grammar_tag: 'keigo', jlpt_level: 'N3',
    common_trap: '店員問召し上がりますか，你答「はい、ここで食べます」。不能把尊敬語套在自己身上：×私が召し上がります。',
  },
  {
    id: 'c30', group: 'keigo', kanji: '伺う', kana: 'うかがう', romaji: 'ukagau', meaning_zh: '（謙讓）請教、拜訪',
    textbook_example: { jp: '明日[あした]の^修飾/午後[ごご]、/お宅[たく]に^到達點/{伺[うかが]います}。', zh: '明天下午到府上拜訪。' },
    anime_casual_example: { jp: 'では、/話[はなし]を^受詞/{伺[うかが]おう}か。', zh: '那麼，就來聽聽你怎麼說吧。（偵探口吻）' },
    solo_travel_example: { jp: 'ちょっと/{伺[うかが]いたい}んですが、^前言/この/近[ちか]くに^地點/ATM[エーティーエム]は^主題/ありますか。', zh: '請教一下，這附近有 ATM 嗎？' },
    grammar_tag: 'keigo', jlpt_level: 'N3',
    common_trap: '伺う 是壓低自己，主詞只能是「我」。請對方來要說来ていただけますか，說伺ってください 就失禮了。',
  },
  {
    id: 'c31', group: 'keigo', kanji: '申す', kana: 'もうす', romaji: 'mōsu', meaning_zh: '（謙讓）叫做、說',
    textbook_example: { jp: 'はじめまして、/林[はやし]と^引用/{申[もう]します}。', zh: '初次見面，敝姓林。' },
    anime_casual_example: { jp: '拙者[せっしゃ]、/名[な]を^受詞/源太[げんた]と^引用/{申[もう]す}。', zh: '在下名叫源太。（武士口吻）' },
    solo_travel_example: { jp: '七時[しちじ]に^時間/予約[よやく]した/林[はやし]と^引用/{申[もう]します}。', zh: '我姓林，預約了七點。' },
    grammar_tag: 'keigo', jlpt_level: 'N3',
    common_trap: '說自己的名字用と申します，問對方要用おっしゃる：お名前は何とおっしゃいますか。',
  },
  {
    id: 'c32', group: 'keigo', kanji: '拝見する', kana: 'はいけんする', romaji: 'haiken suru', meaning_zh: '（謙讓）看、拜讀',
    textbook_example: { jp: 'お手紙[てがみ]を^受詞/{拝見[はいけん]しました}。', zh: '我拜讀了您的信。' },
    anime_casual_example: { jp: 'ほう、/お手並[てな]み/{拝見[はいけん]}と/いこうか。', zh: '哦，就讓我見識一下你的本事吧。' },
    solo_travel_example: { jp: '切符[きっぷ]を^受詞/{拝見[はいけん]します}。', zh: '請讓我看一下您的車票。（車掌）' },
    grammar_tag: 'keigo', jlpt_level: 'N3',
    common_trap: '這是車掌壓低自己，在看「你的」票。請別人看你的東西要說ご覧ください，不是拝見してください。',
  },
  {
    id: 'c33', group: 'keigo', kanji: 'ご覧になる', kana: 'ごらんになる', romaji: 'goran ni naru', meaning_zh: '（尊敬）看',
    textbook_example: { jp: '先生[せんせい]は^主題/この/映画[えいが]を^受詞/{ご覧[らん]になりましたか}。', zh: '老師您看過這部電影嗎？' },
    anime_casual_example: { jp: 'さあ、/とくと/{ご覧[らん]}あれ！', zh: '來，請仔細看好了！（魔術師口吻）' },
    solo_travel_example: { jp: 'こちらの^修飾/メニューを^受詞/{ご覧[らん]ください}。', zh: '請看這邊的菜單。（店員）' },
    grammar_tag: 'keigo', jlpt_level: 'N3',
    common_trap: '抬高對方的「看」＝ご覧になる，壓低自己的「看」＝拝見する。說「先生が拝見しました」，就把老師壓低了。',
  },
  {
    id: 'c34', group: 'keigo', kanji: 'いただく', kana: 'いただく', romaji: 'itadaku', meaning_zh: '（謙讓）得到、吃；請人幫忙',
    textbook_example: { jp: '先生[せんせい]に^動作者/作文[さくぶん]を^受詞/{直[なお]していただきました}。', zh: '請老師幫我改了作文。' },
    anime_casual_example: { jp: 'その/お宝[たから]、/{いただく}ぜ！', zh: '那寶物，我收下了！' },
    solo_travel_example: { jp: 'すみません、/写真[しゃしん]を^受詞/{撮[と]っていただけますか}。', zh: '不好意思，可以請您幫我拍照嗎？' },
    grammar_tag: 'juju', jlpt_level: 'N3',
    common_trap: '請求是「我能得到您的幫忙嗎」，所以用可能形いただけますか。說撮っていただきますか 對方會聽不懂你要什麼。',
  },
  {
    id: 'c35', group: 'keigo', kanji: 'くださる', kana: 'くださる', romaji: 'kudasaru', meaning_zh: '（尊敬）給我；為我做',
    textbook_example: { jp: '駅員[えきいん]さんが^主語/親切[しんせつ]に/道[みち]を^受詞/{教[おし]えてくださいました}。', zh: '站務員親切地告訴我怎麼走。' },
    anime_casual_example: { jp: '師匠[ししょう]が^主語/この/技[わざ]を^受詞/{授[さず]けてくださった}んだ。', zh: '是師父把這招傳給我的。' },
    solo_travel_example: { jp: '{助[たす]けてくださって}、^原因/本当[ほんとう]に/ありがとうございました。', zh: '真的非常感謝您幫了我。' },
    grammar_tag: 'juju', jlpt_level: 'N3',
    common_trap: '主詞是對方用くださる，主詞是我用いただく：先生が教えてくださった＝先生に教えていただいた。助詞が 和に 會跟著換。',
  },
  {
    id: 'c36', group: 'keigo', kanji: 'かしこまりました', kana: 'かしこまりました', romaji: 'kashikomarimashita', meaning_zh: '（店員）好的、了解',
    textbook_example: { jp: '{かしこまりました}。/すぐに/お持[も]ちします。', zh: '好的，馬上為您送來。' },
    anime_casual_example: { jp: '{かしこまりました}、/ご主人様[しゅじんさま]。', zh: '遵命，主人。' },
    solo_travel_example: { jp: '{かしこまりました}。/お席[せき]へ^方向/ご案内[あんない]します。', zh: '好的，我帶您到座位。（店員）' },
    grammar_tag: 'register', jlpt_level: 'N3',
    common_trap: '這句是店員對客人說的。你自己表示懂了，說「わかりました」就好，說かしこまりました 會像在上班。',
  },
  {
    id: 'c37', group: 'keigo', kanji: '少々', kana: 'しょうしょう', romaji: 'shōshō', meaning_zh: '稍微、一下（鄭重）',
    textbook_example: { jp: '確認[かくにん]しますので、^原因/{少々[しょうしょう]}/お待[ま]ちください。', zh: '我確認一下，請稍候。' },
    anime_casual_example: { jp: '{少々[しょうしょう]}/手荒[てあら]な/真似[まね]を^受詞/させてもらうぞ。', zh: '我可要稍微動粗了。' },
    solo_travel_example: { jp: 'すみません、/{少々[しょうしょう]}/お時間[じかん]を^受詞/いただけますか。', zh: '不好意思，可以耽誤您一點時間嗎？' },
    grammar_tag: 'register', jlpt_level: 'N3',
    common_trap: '同樣是「等一下」：對朋友說ちょっと待って，店裡聽到的是少々お待ちください。對朋友說少々 會很見外。',
  },
  {
    id: 'c38', group: 'keigo', kanji: '申し訳ない', kana: 'もうしわけない', romaji: 'mōshiwakenai', meaning_zh: '非常抱歉、過意不去',
    textbook_example: { jp: 'ご迷惑[めいわく]を^受詞/おかけして、^原因/{申[もう]し訳[わけ]ありません}。', zh: '造成您的困擾，非常抱歉。' },
    anime_casual_example: { jp: '{申[もう]し訳[わけ]ねえ}！/俺[おれ]の^修飾/せいだ。', zh: '真的對不起！都是我的錯。' },
    solo_travel_example: { jp: '{申[もう]し訳[わけ]ない}んですが、^前言/もう一度[いちど]/言[い]ってもらえますか。', zh: '真不好意思，可以請您再說一次嗎？' },
    grammar_tag: 'register', jlpt_level: 'N3',
    common_trap: '道歉由輕到重：すみません、申し訳ありません、申し訳ございません。旅行中用すみません 就夠，最後那句是店員對你說的。',
  },
  {
    id: 'c39', group: 'keigo', kanji: 'よろしい', kana: 'よろしい', romaji: 'yoroshii', meaning_zh: '（鄭重）好、可以',
    textbook_example: { jp: 'この/書[か]き方[かた]で^狀態/{よろしいでしょうか}。', zh: '這樣寫可以嗎？' },
    anime_casual_example: { jp: '{よろしい}、/その/覚悟[かくご]、/見[み]せてもらおう。', zh: '很好，就讓我看看你的覺悟。' },
    solo_travel_example: { jp: 'お支払[しはら]いは^主題/カードで^手段/{よろしいですか}。', zh: '付款方式是刷卡對嗎？（店員）' },
    grammar_tag: 'register', jlpt_level: 'N3',
    common_trap: '店員說よろしいですか 是在跟你確認，答「はい、お願いします」。你自己問可不可以，用〜てもいいですか 就夠禮貌。',
  },
  {
    id: 'c40', group: 'keigo', kanji: 'お持ち', kana: 'おもち', romaji: 'omochi', meaning_zh: '（尊敬）您帶著、您有',
    textbook_example: { jp: '身分証明書[みぶんしょうめいしょ]は^主題/{お持[も]ちですか}。', zh: '您有帶身分證件嗎？' },
    anime_casual_example: { jp: 'その/荷物[にもつ]、/私[わたくし]が^主語/{お持[も]ちします}わ。', zh: '那件行李由我來拿。（大小姐口吻）' },
    solo_travel_example: { jp: 'ポイントカードは^主題/{お持[も]ちですか}。', zh: '您有集點卡嗎？（店員）' },
    grammar_tag: 'keigo', jlpt_level: 'N3',
    common_trap: 'お持ちですか＝您有嗎（尊敬），お持ちします＝我來拿（謙讓），只差後半，主詞相反。沒有卡就答「ありません」。',
  },

  // ───────────── 漢字詞彙 ─────────────
  {
    id: 'c41', group: 'kanji', kanji: '大丈夫', kana: 'だいじょうぶ', romaji: 'daijōbu', meaning_zh: '沒問題；不用了',
    textbook_example: { jp: '体[からだ]は^主題/もう/{大丈夫[だいじょうぶ]ですか}。', zh: '身體已經沒事了嗎？' },
    anime_casual_example: { jp: '{大丈夫[だいじょうぶ]}、/俺[おれ]に^對象/任[まか]せろ！', zh: '沒問題，交給我！' },
    solo_travel_example: { jp: '袋[ふくろ]は^主題/{大丈夫[だいじょうぶ]です}。', zh: '袋子不用了。' },
    grammar_tag: 'kanji-trap', jlpt_level: 'N4',
    common_trap: '不是中文的「男子漢」。店員問要不要時，說大丈夫です 等於「不用了」。想要就說お願いします。',
  },
  {
    id: 'c42', group: 'kanji', kanji: '無理', kana: 'むり', romaji: 'muri', meaning_zh: '辦不到、受不了',
    textbook_example: { jp: '今日中[きょうじゅう]に^期限/終[お]わらせるのは^主題/{無理[むり]です}。', zh: '要在今天之內做完是不可能的。' },
    anime_casual_example: { jp: '{無理無理[むりむり]}、/絶対[ぜったい]/無理[むり]！', zh: '不行不行，絕對不行！' },
    solo_travel_example: { jp: '辛[から]い/ものは^主題/{無理[むり]}なんです。', zh: '我不能吃辣。' },
    grammar_tag: 'kanji-trap', jlpt_level: 'N3',
    common_trap: '不是「不講道理」，是「辦不到」。直接拿來拒絕長輩或客人太衝，改說「ちょっと難しいです」。',
  },
  {
    id: 'c43', group: 'kanji', kanji: '迷惑', kana: 'めいわく', romaji: 'meiwaku', meaning_zh: '困擾、添麻煩',
    textbook_example: { jp: '電車[でんしゃ]で^場所/大声[おおごえ]で^狀態/話[はな]すと、^條件/{迷惑[めいわく]}に^結果/なります。', zh: '在電車上大聲說話會造成別人困擾。' },
    anime_casual_example: { jp: 'マジで/{迷惑[めいわく]}なんだけど。', zh: '你真的很煩耶。' },
    solo_travel_example: { jp: 'ご{迷惑[めいわく]}を^受詞/おかけして、^原因/すみません。', zh: '給您添麻煩了，不好意思。' },
    grammar_tag: 'kanji-trap', jlpt_level: 'N3',
    common_trap: '中文的迷惑是「搞不懂」，日文是「給人添麻煩」。想說自己很困惑，用困る 或わからない。',
  },
  {
    id: 'c44', group: 'kanji', kanji: '我慢', kana: 'がまん', romaji: 'gaman', meaning_zh: '忍耐、忍住',
    textbook_example: { jp: '痛[いた]い/ときは^主題/{我慢[がまん]しないで}、/言[い]ってください。', zh: '會痛的時候不要忍，請說出來。' },
    anime_casual_example: { jp: 'もう/{我慢[がまん]できねえ}！', zh: '我忍無可忍了！' },
    solo_travel_example: { jp: 'トイレを^受詞/{我慢[がまん]できない}んですが、^前言/近[ちか]くに^地點/ありますか。', zh: '我快忍不住了，附近有廁所嗎？' },
    grammar_tag: 'kanji-trap', jlpt_level: 'N3',
    common_trap: '字面像「我很慢」，其實是「忍住」。忍的東西用を：トイレを我慢する。',
  },
  {
    id: 'c45', group: 'kanji', kanji: '都合', kana: 'つごう', romaji: 'tsugō', meaning_zh: '方便與否、時間上的狀況',
    textbook_example: { jp: '{都合[つごう]}が^主語/悪[わる]くて、^原因/会議[かいぎ]に^對象/出[で]られません。', zh: '時間不方便，沒辦法出席會議。' },
    anime_casual_example: { jp: 'そっちの^修飾/{都合[つごう]}なんか/知[し]るかよ！', zh: '誰管你方不方便啊！' },
    solo_travel_example: { jp: '{都合[つごう]}が^主語/変[か]わったので、^原因/予約[よやく]を^受詞/変更[へんこう]できますか。', zh: '我的行程有變，可以更改預約嗎？' },
    grammar_tag: 'kanji-trap', jlpt_level: 'N3',
    common_trap: '中文沒有這個詞，意思是「時間、情況方不方便」。都合のいい人 是「好利用的人」，別拿來稱讚別人。',
  },
  {
    id: 'c46', group: 'kanji', kanji: '案内', kana: 'あんない', romaji: 'annai', meaning_zh: '帶路、導覽、說明',
    textbook_example: { jp: '私[わたし]が^主語/工場[こうじょう]を^受詞/{ご案内[あんない]します}。', zh: '由我來帶您參觀工廠。' },
    anime_casual_example: { jp: 'ついて/来[こ]い、/{案内[あんない]してやる}。', zh: '跟我來，我帶你去。' },
    solo_travel_example: { jp: '観光[かんこう]{案内[あんない]}所[じょ]は^主題/どこですか。', zh: '觀光服務處在哪裡？' },
    grammar_tag: 'kanji-trap', jlpt_level: 'N3',
    common_trap: '跟「案件內部」無關，是「帶路、說明」。車站迷路就找案内所。〜してやる 是上對下，對陌生人別用。',
  },
  {
    id: 'c47', group: 'kanji', kanji: '途中', kana: 'とちゅう', romaji: 'tochū', meaning_zh: '途中、中途',
    textbook_example: { jp: '会社[かいしゃ]へ^方向/行[い]く/{途中[とちゅう]}で、^場所/事故[じこ]を^受詞/見[み]ました。', zh: '在去公司的途中看到了車禍。' },
    anime_casual_example: { jp: 'こんな/{途中[とちゅう]}で^狀態/やめられるかよ！', zh: '怎麼能在這種半途停下來！' },
    solo_travel_example: { jp: 'この/切符[きっぷ]で、^手段/{途中[とちゅう]}の^修飾/駅[えき]で^場所/降[お]りても/いいですか。', zh: '用這張票可以在中途的車站下車嗎？' },
    grammar_tag: 'ni-de', jlpt_level: 'N3',
    common_trap: '途中で＋發生的動作（看到、遇到），途中に＋存在的東西：駅へ行く途中にコンビニがある。',
  },
  {
    id: 'c48', group: 'kanji', kanji: '遠慮', kana: 'えんりょ', romaji: 'enryo', meaning_zh: '客氣；（告示）請勿',
    textbook_example: { jp: 'どうぞ、/{遠慮[えんりょ]しないで}/たくさん/食[た]べてください。', zh: '請別客氣，多吃一點。' },
    anime_casual_example: { jp: '{遠慮[えんりょ]}は^對比/いらねえ、/かかって/来[こ]い！', zh: '不用客氣，放馬過來！' },
    solo_travel_example: { jp: '店内[てんない]での^修飾/撮影[さつえい]は^主題/{ご遠慮[えんりょ]ください}。', zh: '店內請勿攝影。（告示）' },
    grammar_tag: 'kanji-trap', jlpt_level: 'N3',
    common_trap: 'ご遠慮ください 字面像「請客氣一點」，其實就是「請不要」。看到這句等於禁止。',
  },
  {
    id: 'c49', group: 'kanji', kanji: '利用', kana: 'りよう', romaji: 'riyō', meaning_zh: '使用（設施、服務）',
    textbook_example: { jp: '点検中[てんけんちゅう]のため、^原因/エレベーターは^主題/{ご利用[りよう]になれません}。', zh: '檢修中，電梯無法使用。' },
    anime_casual_example: { jp: '俺[おれ]を^受詞/{利用[りよう]しやがった}な！', zh: '你竟敢利用我！' },
    solo_travel_example: { jp: '本日[ほんじつ]も^也/{ご利用[りよう]くださいまして}、/ありがとうございます。', zh: '感謝您今天的搭乘。（車站廣播）' },
    grammar_tag: 'keigo', jlpt_level: 'N3',
    common_trap: '用設施、服務時是中性的「使用」，只有對象是人才有「利用你」的負面意思。ご利用になる 是尊敬語，自己要用只說利用できますか。',
  },
  {
    id: 'c50', group: 'kanji', kanji: '締め切り', kana: 'しめきり', romaji: 'shimekiri', meaning_zh: '截止、截止時間',
    textbook_example: { jp: '{締[し]め切[き]り}は^主題/金曜日[きんようび]です。/それまでに^期限/出[だ]してください。', zh: '截止日是星期五，請在那之前交。' },
    anime_casual_example: { jp: '{締[し]め切[き]り}まで^終點/あと/一時間[いちじかん]しかねえ！', zh: '離截稿只剩一小時了！' },
    solo_travel_example: { jp: '受付[うけつけ]の^修飾/{締[し]め切[き]り}は^主題/何時[なんじ]ですか。', zh: '受理到幾點截止？' },
    grammar_tag: 'made', jlpt_level: 'N3',
    common_trap: '在截止前交＝締め切りまでに出す。說成締め切りまで出す，會變成一直交、交到截止為止。',
  },
  {
    id: 'c51', group: 'kanji', kanji: '両替', kana: 'りょうがえ', romaji: 'ryōgae', meaning_zh: '換錢、換零錢',
    textbook_example: { jp: '銀行[ぎんこう]で^場所/台湾[たいわん]ドルを^受詞/円[えん]に^結果/{両替[りょうがえ]しました}。', zh: '在銀行把台幣換成了日圓。' },
    anime_casual_example: { jp: 'おい、/この/札[さつ]、/{両替[りょうがえ]してくれねえ}か。', zh: '喂，這張鈔票幫我換開好嗎。' },
    solo_travel_example: { jp: '千円札[せんえんさつ]に^結果/{両替[りょうがえ]できますか}。', zh: '可以換成千圓鈔嗎？' },
    grammar_tag: 'kanji-trap', jlpt_level: 'N3',
    common_trap: '換外幣、把大鈔換開都叫両替，換成「什麼」用に。結帳找回來的錢是お釣り，不是両替。',
  },
  {
    id: 'c52', group: 'kanji', kanji: '怪我', kana: 'けが', romaji: 'kega', meaning_zh: '受傷',
    textbook_example: { jp: '転[ころ]んで、^原因/足[あし]に^地點/{怪我[けが]}を^受詞/しました。', zh: '跌倒，腳受傷了。' },
    anime_casual_example: { jp: 'おい、/{怪我[けが]}は^主題/ねえか！？', zh: '喂，有沒有受傷！？' },
    solo_travel_example: { jp: '転[ころ]んで^原因/{怪我[けが]をした}んですが、^前言/近[ちか]くに^地點/病院[びょういん]は^主題/ありますか。', zh: '我跌倒受傷了，附近有醫院嗎？' },
    grammar_tag: 'kanji-trap', jlpt_level: 'N3',
    common_trap: '寫成怪我，跟中文的「怪我」無關。動詞是怪我をする。常只寫假名けが，看到要認得。',
  },
  {
    id: 'c53', group: 'kanji', kanji: '留守', kana: 'るす', romaji: 'rusu', meaning_zh: '不在家、沒人在',
    textbook_example: { jp: '旅行[りょこう]で^原因/一週間[いっしゅうかん]/家[いえ]を^受詞/{留守[るす]に}^結果/します。', zh: '因為旅行，一週不在家。' },
    anime_casual_example: { jp: 'ちっ、/{留守[るす]}かよ。/また/来[く]るか。', zh: '嘖，不在家喔。下次再來吧。' },
    solo_travel_example: { jp: '部屋[へや]を^受詞/{留守[るす]に}^結果/している/間[あいだ]に、^時間/掃除[そうじ]を^受詞/お願[ねが]いできますか。', zh: '我不在房間的時候，可以麻煩打掃嗎？' },
    grammar_tag: 'kanji-trap', jlpt_level: 'N3',
    common_trap: '中文的留守是「留下來看家」，日文剛好相反，是「人不在」。',
  },
  {
    id: 'c54', group: 'kanji', kanji: '勝手', kana: 'かって', romaji: 'katte', meaning_zh: '擅自、自己就（發生）',
    textbook_example: { jp: '人[ひと]の^修飾/ものを^受詞/{勝手[かって]に}/使[つか]わないでください。', zh: '請不要擅自使用別人的東西。' },
    anime_casual_example: { jp: '{勝手[かって]に}/決[き]めんなよ！', zh: '不要擅自決定啦！' },
    solo_travel_example: { jp: 'ドアが^主語/{勝手[かって]に}/閉[し]まって、^原因/入[はい]れなくなりました。', zh: '門自己關上，我進不去了。' },
    grammar_tag: 'kanji-trap', jlpt_level: 'N3',
    common_trap: '跟勝負無關。人＋勝手に＝沒經過同意，東西＋勝手に＝自己就動了。飯店自動門鎖反鎖時很好用。',
  },
  {
    id: 'c55', group: 'kanji', kanji: '用意', kana: 'ようい', romaji: 'yōi', meaning_zh: '準備好（東西）',
    textbook_example: { jp: '会議[かいぎ]の^修飾/資料[しりょう]は^主題/もう/{用意[ようい]してあります}。', zh: '會議資料已經準備好了。' },
    anime_casual_example: { jp: '武器[ぶき]なら^條件/{用意[ようい]しといた}ぜ。', zh: '武器的話，我先準備好了。' },
    solo_travel_example: { jp: 'ドライヤーは^主題/部屋[へや]に^地點/{用意[ようい]してありますか}。', zh: '房間裡有準備吹風機嗎？' },
    grammar_tag: 'te-aru', jlpt_level: 'N3',
    common_trap: '中文的用意是「居心」，日文是「準備」。已經放在那裡＝用意してある，我會先弄好＝用意しておく。',
  },
  {
    id: 'c56', group: 'kanji', kanji: '必ず', kana: 'かならず', romaji: 'kanarazu', meaning_zh: '一定、務必',
    textbook_example: { jp: '寝[ね]る/前[まえ]に、^時間/{必[かなら]ず}/薬[くすり]を^受詞/飲[の]んでください。', zh: '睡前請務必吃藥。' },
    anime_casual_example: { jp: '{必[かなら]ず}/生[い]きて^狀態/帰[かえ]ってこいよ！', zh: '一定要活著回來！' },
    solo_travel_example: { jp: '出国[しゅっこく]の^修飾/ときに^時間/{必[かなら]ず}/税関[ぜいかん]で^場所/手続[てつづ]きを^受詞/しなければなりませんか。', zh: '出境時一定要在海關辦手續嗎？' },
    grammar_tag: 'adverb', jlpt_level: 'N3',
    common_trap: '後面只能接肯定。「絕對不要」用絶対に〜ない：絶対に行かないで。推測「他一定會來」用きっと。',
  },
  {
    id: 'c57', group: 'kanji', kanji: 'やっと', kana: 'やっと', romaji: 'yatto', meaning_zh: '終於（等很久、鬆一口氣）',
    textbook_example: { jp: '{やっと}/宿題[しゅくだい]が^主語/終[お]わりました。', zh: '作業終於做完了。' },
    anime_casual_example: { jp: '{やっと}/見[み]つけたぞ！', zh: '終於找到你了！' },
    solo_travel_example: { jp: '三十分[さんじゅっぷん]/並[なら]んで、^順序/{やっと}/入[はい]れました。', zh: '排了三十分鐘，終於進來了。' },
    grammar_tag: 'adverb', jlpt_level: 'N3',
    common_trap: 'やっと 只接盼望已久的好結果。壞結果或重大時刻用ついに／とうとう：ついに倒れてしまった。',
  },
  {
    id: 'c58', group: 'kanji', kanji: 'せっかく', kana: 'せっかく', romaji: 'sekkaku', meaning_zh: '難得、特地',
    textbook_example: { jp: '{せっかく}/来[き]たのに、^轉折/店[みせ]は^主題/休[やす]みでした。', zh: '難得來了，店卻公休。' },
    anime_casual_example: { jp: '{せっかく}/作[つく]ったんだから、^原因/残[のこ]すなよ。', zh: '我特地做的，不准剩下喔。' },
    solo_travel_example: { jp: '{せっかく}なので、^原因/おすすめを^受詞/食[た]べてみたいです。', zh: '難得來一趟，我想吃吃看你們推薦的。' },
    grammar_tag: 'connective', jlpt_level: 'N3',
    common_trap: '後面常接のに（結果可惜）或ので／だから（要好好利用）。只說せっかく来ました，對方會等你的下半句。',
  },
  {
    id: 'c59', group: 'kanji', kanji: '別々', kana: 'べつべつ', romaji: 'betsubetsu', meaning_zh: '分開、各自',
    textbook_example: { jp: '燃[も]えるごみと^並列/燃[も]えないごみは^主題/{別々[べつべつ]に}/捨[す]ててください。', zh: '可燃和不可燃垃圾請分開丟。' },
    anime_casual_example: { jp: 'ここからは^起點/{別々[べつべつ]に}/動[うご]くぞ。', zh: '從這裡開始分頭行動。' },
    solo_travel_example: { jp: 'これと^並列/これは^主題/{別々[べつべつ]に}/包[つつ]んでもらえますか。', zh: '這個跟這個可以分開包嗎？' },
    grammar_tag: 'kanji-trap', jlpt_level: 'N3',
    common_trap: '別々に＝分開各自，別の＝另外一個。分開結帳說「別々でお願いします」，說別のお願いします 會變成「別的要求」。',
  },
  {
    id: 'c60', group: 'kanji', kanji: '売り切れ', kana: 'うりきれ', romaji: 'urikire', meaning_zh: '賣完、售罄',
    textbook_example: { jp: '人気[にんき]の^修飾/商品[しょうひん]は^主題/すぐに/{売[う]り切[き]れてしまいます}。', zh: '熱門商品很快就會賣完。' },
    anime_casual_example: { jp: '限定[げんてい]パン、/もう/{売[う]り切[き]れちゃった}のかよ！', zh: '限定麵包已經賣完了喔！' },
    solo_travel_example: { jp: '{売[う]り切[き]れ}の^修飾/場合[ばあい]、/次[つぎ]は^主題/いつ/入荷[にゅうか]しますか。', zh: '如果賣完了，下次什麼時候進貨？' },
    grammar_tag: 'te-shimau', jlpt_level: 'N3',
    common_trap: '全部賣光＝売り切れる，單純「賣出去了」＝売れる。看到告示寫売り切れ，就是沒有了，不是在促銷。',
  },
];

// ═══════════════════════════════════════════════════════════
// 二、20 個盲點：N4 沒打穩，到 N3 就會爆的文法與助詞
// drills 的 level：1 = N4 基礎，2 = 進階，3 = N3 考法。暖身會依作答結果往上或往下出題
// ═══════════════════════════════════════════════════════════
export const blindSpots: BlindSpot[] = [
  {
    id: 'g01', tag: 'wa-ga', title: 'は／が',
    why_zh: 'N3 讀解的長句裡，修飾句的主語用が（也會看到の：私の作ったケーキ），不用は。看錯就會抓錯「到底是誰做的」。',
    rule_zh: '已知的話題、拿來對比的，用は。第一次出現、回答「誰／什麼」、名詞前面那句話的主語，用が。',
    contrast: [
      { jp: '私[わたし]が/作[つく]った/ケーキです。', zh: '這是我做的蛋糕。', note: '「私が作った」在修飾蛋糕，修飾句裡用が。' },
      { jp: '私[わたし]は/ケーキを/作[つく]りました。', zh: '我做了蛋糕。', note: '「我」是整句的話題，用は。' },
    ],
    drills: [
      { id: 'g01-1', level: 1, jp: '誰[だれ]（　）/来[き]ましたか。', zh: '誰來了？', options: [
        { text: 'が', ok: true, why: '疑問詞當主語，一定用が。' },
        { text: 'は', ok: false, why: '「誰」還不知道是誰，不可能是已知話題，不能用は。' },
        { text: 'を', ok: false, why: '来る 是自動詞，沒有受詞，用不到を。' },
      ] },
      { id: 'g01-2', level: 2, jp: '母[はは]（　）/作[つく]った/カレーは、/世界一[せかいいち]おいしい。', zh: '媽媽做的咖哩是世界第一好吃。', options: [
        { text: 'が', ok: true, why: '「母が作った」在修飾カレー，修飾句裡的主語用が。' },
        { text: 'は', ok: false, why: 'は 會把「母」變成整句的話題，後面的カレーは 就接不起來了。' },
        { text: 'を', ok: false, why: '會變成「做媽媽」，母不是被作的東西。' },
      ] },
      { id: 'g01-3', level: 3, jp: '日本酒[にほんしゅ]は/飲[の]めますが、/ビール（　）/飲[の]めません。', zh: '日本酒可以喝，但啤酒不能喝。', options: [
        { text: 'は', ok: true, why: '兩樣東西拿來對比，兩邊都用は。' },
        { text: 'が', ok: false, why: '單獨說「ビールが飲めません」可以，但這裡在跟日本酒對比，要用は。' },
        { text: 'に', ok: false, why: '飲める 的對象不用に。' },
      ] },
    ],
  },
  {
    id: 'g02', tag: 'ni-de', title: 'に／で（在哪裡）',
    why_zh: '中文都是「在」。N3 會把存在動詞和動作動詞混在一起考，還會放「活動」這個陷阱。',
    rule_zh: '東西「在」哪裡、要「到」哪裡，用に。在那裡「做」什麼、「舉辦」什麼，用で。',
    contrast: [
      { jp: '駅[えき]の/前[まえ]に/コンビニが/あります。', zh: '車站前有超商。', note: '存在用に。' },
      { jp: '駅[えき]の/前[まえ]で/友[とも]だちを/待[ま]っています。', zh: '我在車站前等朋友。', note: '動作用で。' },
    ],
    drills: [
      { id: 'g02-1', level: 1, jp: '図書館[としょかん]（　）/勉強[べんきょう]します。', zh: '在圖書館念書。', options: [
        { text: 'で', ok: true, why: '念書是動作，動作發生的地方用で。' },
        { text: 'に', ok: false, why: 'に 用在「存在」或「到達」，念書兩個都不是。' },
        { text: 'を', ok: false, why: '會變成「學圖書館」。' },
      ] },
      { id: 'g02-2', level: 2, jp: 'このホテルは/駅[えき]の/近[ちか]く（　）/あります。', zh: '這間飯店在車站附近。', options: [
        { text: 'に', ok: true, why: 'ある 表示存在，地點用に。' },
        { text: 'で', ok: false, why: 'で＋ある 只用在活動，例如ここでお祭りがある。飯店不是活動。' },
        { text: 'へ', ok: false, why: 'へ 是方向，飯店不會移動。' },
      ] },
      { id: 'g02-3', level: 3, jp: '明日[あした]、/この公園[こうえん]（　）/花火大会[はなびたいかい]が/あります。', zh: '明天這個公園有煙火大會。', options: [
        { text: 'で', ok: true, why: '活動「舉行」的地方用で，就算動詞是ある 也一樣。' },
        { text: 'に', ok: false, why: 'に＋ある 是東西放在那裡。煙火大會是活動，不是東西。' },
        { text: 'を', ok: false, why: '這句沒有接を 的他動詞。' },
      ] },
    ],
  },
  {
    id: 'g03', tag: 'pair', title: 'を／が（他動詞與自動詞）',
    why_zh: '中文「門開了」「開門」都用同一個字，日文是兩個動詞，助詞也跟著換。旅行報修、找東西全靠它。',
    rule_zh: '人去做＝を＋他動詞。東西自己變化＝が＋自動詞。',
    contrast: [
      { jp: 'ドアを/開[あ]けました。', zh: '我把門打開了。', note: '開ける 是他動詞。' },
      { jp: 'ドアが/開[あ]きました。', zh: '門開了。', note: '開く 是自動詞。' },
    ],
    drills: [
      { id: 'g03-1', level: 1, jp: '急[きゅう]に/電気[でんき]（　）/消[き]えました。', zh: '燈突然滅了。', options: [
        { text: 'が', ok: true, why: '消える 是自動詞，燈自己滅了。' },
        { text: 'を', ok: false, why: 'を 要配他動詞消す：電気を消しました。' },
        { text: 'に', ok: false, why: 'に 標示目標，會變成「消失到燈裡」。' },
      ] },
      { id: 'g03-2', level: 2, jp: '財布[さいふ]を/（　）しまいました。', zh: '我把錢包弄丟了。', options: [
        { text: '落[お]として', ok: true, why: '人弄丟東西，用他動詞落とす。' },
        { text: '落[お]ちて', ok: false, why: '落ちる 是自動詞，要說財布が落ちて，意思是錢包自己掉下去。' },
        { text: '落[お]とされて', ok: false, why: '這是受身，變成「被人弄掉」。' },
      ] },
      { id: 'g03-3', level: 3, jp: 'エアコンが/（　）んですが、/見[み]てもらえますか。', zh: '冷氣不會動，可以幫我看一下嗎？', options: [
        { text: 'つかない', ok: true, why: '機器自己沒反應，用自動詞つく 的否定。' },
        { text: 'つけない', ok: false, why: '這是「我不開」，櫃檯會覺得奇怪。' },
        { text: 'つけられない', ok: false, why: '這是「我不會開」，變成你不懂怎麼操作。' },
      ] },
    ],
  },
  {
    id: 'g04', tag: 'made', title: 'まで／までに',
    why_zh: '中文都說「到」。退房、集合、截止時間全靠它，選錯會變成完全不同的約定。',
    rule_zh: 'まで＝一直持續到那一刻。までに＝在那一刻之前做完一次。',
    contrast: [
      { jp: '五時[ごじ]まで/待[ま]ちます。', zh: '等到五點。', note: '「等」一直持續。' },
      { jp: '五時[ごじ]までに/来[き]てください。', zh: '請在五點前來。', note: '「來」一次就完成。' },
    ],
    drills: [
      { id: 'g04-1', level: 1, jp: '昨日[きのう]は/十時[じゅうじ]（　）/寝[ね]ていました。', zh: '昨天一直睡到十點。', options: [
        { text: 'まで', ok: true, why: '睡覺是一直持續的，持續到十點。' },
        { text: 'までに', ok: false, why: 'までに 要接一次就完成的動作，睡著的狀態不是。' },
        { text: 'へ', ok: false, why: 'へ 標示方向，不接時間。' },
      ] },
      { id: 'g04-2', level: 2, jp: '十時[じゅうじ]（　）/チェックアウトしてください。', zh: '請在十點前退房。', options: [
        { text: 'までに', ok: true, why: '退房做一次就結束，在期限之前完成。' },
        { text: 'まで', ok: false, why: '退房不能「一直退到十點」。' },
        { text: 'から', ok: false, why: '會變成「從十點開始退房」。' },
      ] },
      { id: 'g04-3', level: 3, jp: '雨[あめ]が/やむ（　）、/ここで/休[やす]みましょう。', zh: '在雨停之前，先在這裡休息吧。', options: [
        { text: 'まで', ok: true, why: '休息這個狀態一直持續到雨停。' },
        { text: 'までに', ok: false, why: 'までに 後面要接「完成某件事」，休息是持續的狀態。' },
        { text: 'うちに', ok: false, why: 'うちに 前面要接「還在…的狀態」：やまないうちに。' },
      ] },
    ],
  },
  {
    id: 'g05', tag: 'te-iru', title: '〜ている（正在／結果還在）',
    why_zh: '瞬間動詞＋ている 是「結果還在」，中文會翻成「了」。很多人一律當成「正在」，聽力就聽反。',
    rule_zh: '能持續的動作（食べる、読む）＋ている＝正在。一瞬間的變化（結婚する、落ちる、着く）＋ている＝已經變成那樣。',
    contrast: [
      { jp: '今[いま]、/ご飯[はん]を/食[た]べています。', zh: '正在吃飯。', note: '持續動作。' },
      { jp: '財布[さいふ]が/落[お]ちています。', zh: '地上掉著一個錢包。', note: '不是「正在掉」，是掉了還在那裡。' },
    ],
    drills: [
      { id: 'g05-1', level: 1, jp: '兄[あに]は/もう/結婚[けっこん]（　）。', zh: '我哥哥已經結婚了（現在是已婚）。', options: [
        { text: 'しています', ok: true, why: '結婚是一瞬間的變化，「現在是已婚」用している。' },
        { text: 'します', ok: false, why: '這是「將要結婚」。' },
        { text: 'したいです', ok: false, why: '這是「想結婚」。' },
      ] },
      { id: 'g05-2', level: 2, jp: 'すみません、/これは/（　）。', zh: '（送錯餐了）不好意思，這個我沒有點。', options: [
        { text: '頼[たの]んでいません', ok: true, why: '「到現在都沒點過」是狀態，用〜ていません。' },
        { text: '頼[たの]みません', ok: false, why: '這是「我不點」，變成你現在的決定。' },
        { text: '頼[たの]まないでください', ok: false, why: '這是叫對方「請不要點」。' },
      ] },
      { id: 'g05-3', level: 3, jp: 'あ、/窓[まど]が/（　）よ。/閉[し]めましょうか。', zh: '啊，窗戶開著耶。要關嗎？', options: [
        { text: '開[あ]いています', ok: true, why: '看到「開著」的狀態，用自動詞開く＋ている。' },
        { text: '開[あ]けています', ok: false, why: '開ける 是他動詞，變成「有人正在開」，而且前面要用を。' },
        { text: '開[あ]きます', ok: false, why: '這是「會開」，不是現在看到的狀態。' },
      ] },
    ],
  },
  {
    id: 'g06', tag: 'te-aru', title: '〜てある／〜ておく',
    why_zh: '聽力常考「準備好了沒、誰去準備」，差別就在這兩個。',
    rule_zh: '先去做＝ておく。做好的結果還在那裡＝てある（用他動詞，東西前面多半用が 或は，也會看到を）。',
    contrast: [
      { jp: 'ホテルを/予約[よやく]しておきます。', zh: '我會先訂好飯店。', note: '接下來要做的事。' },
      { jp: 'ホテルは/もう/予約[よやく]してあります。', zh: '飯店已經訂好了。', note: '已經做好的狀態。' },
    ],
    drills: [
      { id: 'g06-1', level: 1, jp: 'パーティーの/前[まえ]に、/飲[の]み物[もの]を/買[か]って（　）。', zh: '派對前我會先把飲料買好。', options: [
        { text: 'おきます', ok: true, why: '為了之後先做好，用ておく。' },
        { text: 'あります', ok: false, why: 'てある 是「已經買好放著」，不是接下來要做的事。' },
        { text: 'いただきます', ok: false, why: '買っていただく 是請別人幫我買。' },
      ] },
      { id: 'g06-2', level: 2, jp: '壁[かべ]に/地図[ちず]が/貼[は]って（　）。', zh: '牆上貼著地圖。', options: [
        { text: 'あります', ok: true, why: '有人貼了，結果還留著：他動詞＋てある，前面用が。' },
        { text: 'います', ok: false, why: '貼る 是他動詞，貼っている 會變成「有人正在貼」。' },
        { text: 'おきます', ok: false, why: '「先貼好」要有做的人，前面會是地図を。' },
      ] },
      { id: 'g06-3', level: 3, jp: '困[こま]らないように、/地図[ちず]を/ダウンロードし（　）ほうが/いいよ。', zh: '為了不要到時候麻煩，最好先把地圖下載好喔。', options: [
        { text: 'といた', ok: true, why: 'しておいた 的口語。事先準備，所以用ておく。' },
        { text: 'てあった', ok: false, why: 'てあった 是在描述當時的狀態，不能拿來建議別人。' },
        { text: 'てみた', ok: false, why: 'してみた 是「試試看」，重點不在事先準備。' },
      ] },
    ],
  },
  {
    id: 'g07', tag: 'te-shimau', title: '〜てしまう／〜ちゃう',
    why_zh: '動漫聽得懂ちゃう，考卷寫てしまう 卻認不出來。旅行出事時，第一句話就要用它。',
    rule_zh: '「全部做完」或「唉，來不及了」＝てしまう。口語：てしまう→ちゃう，でしまう→じゃう。',
    contrast: [
      { jp: '電車[でんしゃ]に/忘[わす]れてしまいました。', zh: '忘在電車上了。', note: '對站務員、考卷上。' },
      { jp: '電車[でんしゃ]に/忘[わす]れちゃった。', zh: '忘在電車上了啦。', note: '對朋友、動漫裡。' },
    ],
    drills: [
      { id: 'g07-1', level: 1, jp: '大変[たいへん]だ、/財布[さいふ]を/忘[わす]れて（　）。', zh: '糟了，我忘了帶錢包。', options: [
        { text: 'しまいました', ok: true, why: '帶著遺憾、收不回來的語氣。' },
        { text: 'おきました', ok: false, why: '忘れておく 會變成「故意先忘好」。' },
        { text: 'みました', ok: false, why: '忘れてみる 是「忘忘看」，沒有人會這樣做。' },
      ] },
      { id: 'g07-2', level: 2, jp: '「飲[の]んじゃった」の/元[もと]の/形[かたち]は/どれですか。', zh: '「飲んじゃった」的課本形是哪一個？', options: [
        { text: '飲[の]んでしまった', ok: true, why: 'でしまった→じゃった。' },
        { text: '飲[の]んでいた', ok: false, why: '飲んでいた 的口語是飲んでた。' },
        { text: '飲[の]んでおいた', ok: false, why: '飲んでおいた 的口語是飲んどいた。' },
      ] },
      { id: 'g07-3', level: 3, jp: '早[はや]く/しないと、/売[う]り切[き]れ（　）よ。', zh: '不快一點的話會賣完喔。', options: [
        { text: 'ちゃう', ok: true, why: '売り切れてしまう 的口語，怕來不及的語氣。' },
        { text: 'とく', ok: false, why: '売り切れておく 說不通，沒有人會「先賣完放著」。' },
        { text: 'てる', ok: false, why: '売り切れてる 是「現在已經賣完了」，跟「不快一點的話」接不起來。' },
      ] },
    ],
  },
  {
    id: 'g08', tag: 'te-kuru', title: '〜てくる／〜ていく（變化的方向）',
    why_zh: '讀解很愛考趨勢：增加了、變冷了、今後會怎樣。方向看反，整段就選錯。',
    rule_zh: '從以前變到現在＝てきた。從現在往以後變＝ていく。突然開始出現＝てきた。',
    contrast: [
      { jp: 'だんだん/寒[さむ]くなってきました。', zh: '漸漸變冷了。', note: '從以前到現在。' },
      { jp: 'これから/寒[さむ]くなっていきます。', zh: '接下來會越來越冷。', note: '從現在往以後。' },
    ],
    drills: [
      { id: 'g08-1', level: 1, jp: '最近[さいきん]、/暖[あたた]かくなって（　）。', zh: '最近變暖了。', options: [
        { text: 'きました', ok: true, why: '一路變到現在，用てきた。' },
        { text: 'おきました', ok: false, why: '天氣沒辦法「先準備好」。' },
        { text: 'みました', ok: false, why: 'てみる 是「試試看」，天氣不會嘗試。' },
      ] },
      { id: 'g08-2', level: 2, jp: 'これからも/日本語[にほんご]の/勉強[べんきょう]を/続[つづ]けて（　）つもりです。', zh: '今後也打算繼續學日文。', options: [
        { text: 'いく', ok: true, why: 'これから＝往未來延續，用ていく。' },
        { text: 'くる', ok: false, why: 'てくる 是持續到現在，和これから 方向相反。' },
        { text: 'ある', ok: false, why: 'てある 是做好的結果，不能表示今後繼續。' },
      ] },
      { id: 'g08-3', level: 3, jp: 'あっ、/雨[あめ]が/降[ふ]って（　）！', zh: '啊，下起雨來了！', options: [
        { text: 'きた', ok: true, why: '原本沒有、現在開始出現，用てきた。' },
        { text: 'いった', ok: false, why: '雨是朝著說話的人來的，不會用いく。' },
        { text: 'おいた', ok: false, why: '雨不能「先下好」。' },
      ] },
    ],
  },
  {
    id: 'g09', tag: 'tokoro', title: '〜ところだ／〜たばかり',
    why_zh: '同一個ところ，前面接的形態不同，時間就不同。聽力一秒帶過，沒抓到就選錯。',
    rule_zh: 'する＋ところ＝正要。している＋ところ＝正在。した＋ところ＝就在剛剛。したばかり＝主觀覺得才剛，可以是上個月。',
    contrast: [
      { jp: '今[いま]、/出[で]かける/ところです。', zh: '我正要出門。', note: '辭書形：還沒做。' },
      { jp: '今[いま]、/着[つ]いた/ところです。', zh: '我剛剛才到。', note: 'た形：剛做完。' },
    ],
    drills: [
      { id: 'g09-1', level: 1, jp: '「ご飯[はん]、/食[た]べた？」/「ううん、/今[いま]から/（　）ところ。」', zh: '「吃飯了嗎？」「還沒，現在正要吃。」', options: [
        { text: '食[た]べる', ok: true, why: '今から＝接下來。正要做，用辭書形。' },
        { text: '食[た]べた', ok: false, why: '食べたところ 是剛吃完，和「還沒」矛盾。' },
        { text: '食[た]べて', ok: false, why: 'て形不能直接接ところ，要說食べているところ。' },
      ] },
      { id: 'g09-2', level: 2, jp: '先月[せんげつ]/引[ひ]っ越[こ]してきた（　）なので、/まだ/道[みち]が/わかりません。', zh: '我上個月才剛搬來，路還不熟。', options: [
        { text: 'ばかり', ok: true, why: '上個月早就不是「這一刻」了，主觀覺得才剛，用たばかり。' },
        { text: 'ところ', ok: false, why: 'たところ 只能用在剛剛那一刻，上個月太久了。' },
        { text: 'まま', ok: false, why: '〜たまま 是「維持那個狀態沒變」。' },
      ] },
      { id: 'g09-3', level: 3, jp: '今[いま]、/お部屋[へや]を/掃除[そうじ]して（　）なので、/ロビーで/お待[ま]ちください。', zh: '房間正在打掃，請在大廳稍候。', options: [
        { text: 'いるところ', ok: true, why: '正在進行＝しているところ，所以請你等。' },
        { text: 'あるところ', ok: false, why: 'してある 是已經打掃好的狀態，就不用等了。' },
        { text: 'しまったところ', ok: false, why: '這是剛剛打掃完，也不用等了。' },
      ] },
    ],
  },
  {
    id: 'g10', tag: 'conditional', title: 'と／ば／たら／なら',
    why_zh: '中文全都是「的話」。N3 把四個擺在一起選，線索藏在後半句。',
    rule_zh: '按了就一定出現＝と。只要條件成立＝ば。做完那件事再說＝たら（最萬用）。接對方的話題給建議＝なら。',
    contrast: [
      { jp: 'ボタンを/押[お]すと、/お湯[ゆ]が/出[で]ます。', zh: '按下按鈕就會出熱水。', note: '必然結果用と。' },
      { jp: '京都[きょうと]へ/行[い]くなら、/秋[あき]が/いいですよ。', zh: '要去京都的話，秋天比較好。', note: '給建議用なら。' },
    ],
    drills: [
      { id: 'g10-1', level: 1, jp: 'この道[みち]を/まっすぐ/行[い]く（　）、/右[みぎ]に/駅[えき]が/あります。', zh: '這條路直走，右邊就有車站。', options: [
        { text: 'と', ok: true, why: '走到就一定看得到，必然結果用と。問路時最常聽到。' },
        { text: 'から', ok: false, why: '會變成「因為要直走」。' },
        { text: 'のに', ok: false, why: '會變成「明明直走」，後面要接出乎意料的事。' },
      ] },
      { id: 'g10-2', level: 2, jp: 'ホテルに/（　）、/電話[でんわ]してください。', zh: '到飯店的話，請打電話給我。', options: [
        { text: '着[つ]いたら', ok: true, why: '先到、再打電話，而且後面是請求，用たら 最安全。' },
        { text: '着[つ]くと', ok: false, why: 'と 後面不能接請求或命令。' },
        { text: '着[つ]くなら', ok: false, why: '着くなら 是「如果你會到的話」，沒有「到了之後」的先後順序。' },
      ] },
      { id: 'g10-3', level: 3, jp: '「北海道[ほっかいどう]に/行[い]きたいんです。」/「北海道[ほっかいどう]（　）、/二月[にがつ]が/おすすめですよ。」', zh: '「我想去北海道。」「北海道的話，我推薦二月。」', options: [
        { text: 'なら', ok: true, why: '接住對方剛說的話題，給建議用なら。' },
        { text: 'なので', ok: false, why: '會變成「因為是北海道」。' },
        { text: 'なのに', ok: false, why: '會變成「明明是北海道」。' },
      ] },
    ],
  },
  {
    id: 'g11', tag: 'you-ni', title: '〜ようになる／〜ようにする／〜ことにする／〜ことになる',
    why_zh: '四個長得像，其實只差兩件事：是「變成」還是「決定」，是自己還是別人。',
    rule_zh: '能力、習慣變了＝ようになる。努力做到＝ようにする。我決定＝ことにする。公司、規定、情況定下來＝ことになる。',
    contrast: [
      { jp: '日本語[にほんご]が/話[はな]せるようになりました。', zh: '變得會說日文了。', note: '能力的變化。' },
      { jp: '来月[らいげつ]、/転勤[てんきん]することになりました。', zh: '下個月我要調職了。', note: '公司決定的。' },
    ],
    drills: [
      { id: 'g11-1', level: 1, jp: 'やっと/漢字[かんじ]が/読[よ]める（　）/なりました。', zh: '終於變得會讀漢字了。', options: [
        { text: 'ように', ok: true, why: '從不會變成會，能力的變化用ようになる。' },
        { text: 'ことに', ok: false, why: 'ことになる 是「決定了」，會不會讀不是決定出來的。' },
        { text: 'そうに', ok: false, why: 'そうに 前面要接ます形：読めそうに。' },
      ] },
      { id: 'g11-2', level: 2, jp: '健康[けんこう]の/ために、/毎日[まいにち]/歩[ある]く（　）います。', zh: '為了健康，我盡量每天走路。', options: [
        { text: 'ようにして', ok: true, why: '自己努力維持的習慣＝ようにしている。' },
        { text: 'ことになって', ok: false, why: 'ことになっている 是規定，像校規、公司規定。' },
        { text: 'ようになって', ok: false, why: 'ようになっている 是機器或制度設計成那樣。' },
      ] },
      { id: 'g11-3', level: 3, jp: '日本[にほん]では、/電車[でんしゃ]の/中[なか]で/電話[でんわ]を/しない（　）います。', zh: '在日本，大家的規矩是不在電車裡講電話。', options: [
        { text: 'ことになって', ok: true, why: '社會規範、規定用ことになっている。' },
        { text: 'ことにして', ok: false, why: 'ことにしている 是「我自己的決定」，不能拿來說整個日本。' },
        { text: 'ところになって', ok: false, why: '沒有這個說法。ところ 講的是動作的時間點。' },
      ] },
    ],
  },
  {
    id: 'g12', tag: 'sou-you', title: '〜そうだ（看起來／聽說）與〜ようだ',
    why_zh: '一個る 的差別，就從「看起來」變成「聽說」。聽力最容易漏掉這個音。',
    rule_zh: 'ます形＋そう＝看起來快要。普通形＋そうだ＝聽說。看現場狀況判斷＝ようだ／みたいだ。',
    contrast: [
      { jp: '雨[あめ]が/降[ふ]りそうです。', zh: '看起來快下雨了。', note: '看著天空說的。' },
      { jp: '雨[あめ]が/降[ふ]るそうです。', zh: '聽說會下雨。', note: '從氣象預報聽來的。' },
    ],
    drills: [
      { id: 'g12-1', level: 1, jp: 'わあ、/この/ケーキ、/おいし（　）！', zh: '哇，這個蛋糕看起來好好吃！', options: [
        { text: 'そう', ok: true, why: '看外表判斷：い形容詞去掉い＋そう。' },
        { text: 'いそう', ok: false, why: 'おいしいそうだ 是「聽說很好吃」。還沒吃、看著說，要去掉い。' },
        { text: 'すぎ', ok: false, why: 'おいしすぎ 是「太好吃了」，要吃過才說得出來。' },
      ] },
      { id: 'g12-2', level: 2, jp: '天気予報[てんきよほう]によると、/明日[あした]は/雪[ゆき]が/（　）そうです。', zh: '根據氣象預報，明天會下雪。', options: [
        { text: '降[ふ]る', ok: true, why: 'によると 是消息來源，用普通形＋そうだ（聽說）。' },
        { text: '降[ふ]り', ok: false, why: '降りそう 是自己看著天空判斷，和「根據預報」不合。' },
        { text: '降[ふ]って', ok: false, why: 'て形後面不能接そうです。' },
      ] },
      { id: 'g12-3', level: 3, jp: 'バス停[てい]に/誰[だれ]も/いない。/最終[さいしゅう]バスは/もう/行[い]ってしまった（　）。', zh: '站牌一個人都沒有。末班車好像已經開走了。', options: [
        { text: 'ようだ', ok: true, why: '看到現場狀況做的判斷，用ようだ／みたいだ。' },
        { text: 'そうだ', ok: false, why: '普通形＋そうだ 是聽別人說的，可是這裡沒有人可以說。' },
        { text: 'つもりだ', ok: false, why: 'つもり 是「打算」，公車不會打算。' },
      ] },
    ],
  },
  {
    id: 'g13', tag: 'juju', title: 'くれる／もらう／あげる（幫忙的方向）',
    why_zh: '中文一個「幫」字就解決，日文要先想「誰受惠」和「誰是主詞」，助詞還會跟著換。',
    rule_zh: '別人幫我：人が…てくれる，或人に…てもらう。我幫別人：…てあげる（對長輩別用）。',
    contrast: [
      { jp: '駅員[えきいん]さんが/教[おし]えてくれました。', zh: '站務員告訴我了。', note: '主詞是站務員，用が＋くれる。' },
      { jp: '駅員[えきいん]さんに/教[おし]えてもらいました。', zh: '我請站務員告訴我了。', note: '主詞是我，用に＋もらう。' },
    ],
    drills: [
      { id: 'g13-1', level: 1, jp: '友[とも]だち（　）/日本語[にほんご]を/教[おし]えてくれました。', zh: '朋友教我日文。', options: [
        { text: 'が', ok: true, why: 'くれる 的主詞是幫忙的那個人，用が。' },
        { text: 'に', ok: false, why: 'に 要配もらう：友だちに教えてもらいました。' },
        { text: 'を', ok: false, why: '會變成「教朋友」，而且後面已經有日本語を 了。' },
      ] },
      { id: 'g13-2', level: 2, jp: 'すみません、/写真[しゃしん]を/撮[と]って（　）ませんか。', zh: '不好意思，可以幫我拍照嗎？', options: [
        { text: 'もらえ', ok: true, why: '請求＝「我能得到你的幫忙嗎」，用可能形もらえる。' },
        { text: 'あげ', ok: false, why: '撮ってあげませんか 是「我們要不要幫他拍」。' },
        { text: 'おき', ok: false, why: '撮っておきませんか 是「要不要先拍起來」。' },
      ] },
      { id: 'g13-3', level: 3, jp: '先生[せんせい]に/推薦状[すいせんじょう]を/書[か]いて（　）。', zh: '我請老師幫我寫了推薦信。', options: [
        { text: 'いただきました', ok: true, why: '老師後面是に，所以主詞是我，鄭重用いただく。' },
        { text: 'くださいました', ok: false, why: 'くださる 的主詞是老師，要說先生が書いてくださいました。' },
        { text: 'さしあげました', ok: false, why: '方向反了，變成我幫老師寫。' },
      ] },
    ],
  },
  {
    id: 'g14', tag: 'passive', title: '受身（被…／受困擾）',
    why_zh: '日文的受身常帶「真困擾」的心情，中文翻不出來。動手的人用に，看成目的地就全錯。',
    rule_zh: 'AはBに〜られる：A 是承受的人，に 前面是動手的人。被雨淋、被吵得睡不著這類困擾也用受身。',
    contrast: [
      { jp: '急[きゅう]に/雨[あめ]に/降[ふ]られました。', zh: '突然被雨淋了。', note: '雨 是「動手的人」，用に。' },
      { jp: '電車[でんしゃ]で/足[あし]を/踏[ふ]まれました。', zh: '在電車上腳被踩了。', note: '被踩的是我的腳，用を。' },
    ],
    drills: [
      { id: 'g14-1', level: 1, jp: '先生[せんせい]（　）/ほめられました。', zh: '我被老師稱讚了。', options: [
        { text: 'に', ok: true, why: '稱讚我的人用に。' },
        { text: 'を', ok: false, why: 'を 要配ほめました，變成我稱讚老師。' },
        { text: 'へ', ok: false, why: 'へ 是方向，受身的動作者不能用。' },
      ] },
      { id: 'g14-2', level: 2, jp: '電車[でんしゃ]の/中[なか]で、/財布[さいふ]を/（　）。', zh: '我在電車裡錢包被偷了。', options: [
        { text: '盗[ぬす]まれました', ok: true, why: '自己的東西被怎樣，說〜を…られる，主詞還是我。' },
        { text: '盗[ぬす]みました', ok: false, why: '變成你偷了錢包！報警時千萬別說錯。' },
        { text: '盗[ぬす]ませました', ok: false, why: '這是使役，變成你叫人去偷。' },
      ] },
      { id: 'g14-3', level: 3, jp: '夜中[よなか]まで/隣[となり]の/人[ひと]に/（　）、/眠[ねむ]れませんでした。', zh: '隔壁的人吵到半夜，害我睡不著。', options: [
        { text: '騒[さわ]がれて', ok: true, why: '對方做的事讓我困擾，自動詞也能用受身。' },
        { text: '騒[さわ]いで', ok: false, why: '變成是我自己在吵。' },
        { text: '騒[さわ]がせて', ok: false, why: '這是使役，變成是我讓他吵。' },
      ] },
    ],
  },
  {
    id: 'g15', tag: 'causative', title: '使役與使役受身（含口語縮短）',
    why_zh: '〜させられる 又長又繞，五段動詞還會縮短。動漫裡抱怨「被逼著做」都是它。',
    rule_zh: '叫人、讓人做＝させる。被逼著做＝させられる，五段動詞多縮成〜される：飲まされる、待たされる。請讓我做＝させてください。',
    contrast: [
      { jp: '母[はは]は/弟[おとうと]に/野菜[やさい]を/食[た]べさせました。', zh: '媽媽叫弟弟吃青菜。', note: '使役：媽媽叫人做。' },
      { jp: '一時間[いちじかん]も/待[ま]たされました。', zh: '被迫等了一個小時。', note: '使役受身：我不願意。' },
    ],
    drills: [
      { id: 'g15-1', level: 1, jp: '子[こ]どもに/薬[くすり]を/（　）。', zh: '我讓孩子吃藥。', options: [
        { text: '飲[の]ませます', ok: true, why: '讓孩子去做，用使役。做的人用に。' },
        { text: '飲[の]まれます', ok: false, why: '這是受身，變成被孩子喝掉。' },
        { text: '飲[の]めます', ok: false, why: '這是可能形「喝得了」，沒有「讓他吃」的意思。' },
      ] },
      { id: 'g15-2', level: 2, jp: '病院[びょういん]で/二時間[にじかん]も/（　）。', zh: '我在醫院被迫等了兩個小時。', options: [
        { text: '待[ま]たされました', ok: true, why: '不情願地被迫等＝待たせられる，縮短成待たされる。' },
        { text: '待[ま]たせました', ok: false, why: '方向相反，變成你讓別人等。' },
        { text: '待[ま]たれました', ok: false, why: '這是單純受身，變成有人在等你。' },
      ] },
      { id: 'g15-3', level: 3, jp: 'すみません、/ここに/荷物[にもつ]を/（　）ください。', zh: '不好意思，請讓我把行李放在這裡。', options: [
        { text: '置[お]かせて', ok: true, why: '請對方「讓我做」＝使役て形＋ください。' },
        { text: '置[お]かれて', ok: false, why: '這是受身，變成被放。' },
        { text: '置[お]いて', ok: false, why: '變成請對方去放行李。' },
      ] },
    ],
  },
  {
    id: 'g16', tag: 'rareru', title: '〜られる 的用法（可能／受身／尊敬）',
    why_zh: '同一個〜られる 有好幾個意思，口語又會說成食べれる。考卷只認食べられる。',
    rule_zh: '看助詞和主詞：が＋做得到的事＝可能。人に＋做的動作＝受身。主詞是長輩或客人＝尊敬。',
    contrast: [
      { jp: 'ここから/富士山[ふじさん]が/見[み]られます。', zh: '從這裡看得到富士山。', note: '可能。' },
      { jp: '社長[しゃちょう]は/もう/帰[かえ]られました。', zh: '社長已經回去了。', note: '尊敬，不是「被回去」。' },
    ],
    drills: [
      { id: 'g16-1', level: 1, jp: 'この/きのこは/食[た]べ（　）か。', zh: '這種菇可以吃嗎？（考試寫法）', options: [
        { text: 'られます', ok: true, why: '一段動詞的可能形是〜られる。' },
        { text: 'れます', ok: false, why: '這是口語的ら抜き。朋友間常聽到，但考試和正式場合算錯。' },
        { text: 'させます', ok: false, why: '這是使役，變成「叫人吃」。' },
      ] },
      { id: 'g16-2', level: 2, jp: '「先生[せんせい]は/昨日[きのう]、/大阪[おおさか]へ/行[い]かれました。」/「行[い]かれました」の/意味[いみ]は/どれですか。', zh: '句子裡的「行かれました」是什麼意思？', options: [
        { text: '老師去了（尊敬）', ok: true, why: '主詞是老師，行かれる 是行く 的尊敬。' },
        { text: '老師能去（可能）', ok: false, why: '五段動詞行く 的可能形是行ける，不是行かれる。' },
        { text: '老師被帶去（受身）', ok: false, why: '沒有用に 標出動手的人，也不是被帶走。' },
      ] },
      { id: 'g16-3', level: 3, jp: '（駅員[えきいん]）/「お財布[さいふ]は/どこで/落[お]とされましたか。」', zh: '你去報失錢包，站務員這樣問你。他在問什麼？', options: [
        { text: '您是在哪裡弄丟的？', ok: true, why: '落とされる 在這裡是落とす 的尊敬，對方在客氣地問你。' },
        { text: '錢包是在哪裡被人弄掉的？', ok: false, why: '沒有「誰に」，而且站務員問的是你做了什麼。' },
        { text: '錢包在哪裡可以丟？', ok: false, why: '可能形會是落とせます。' },
      ] },
    ],
  },
  {
    id: 'g17', tag: 'keigo', title: '敬語的方向（尊敬／謙讓）',
    why_zh: '店員每句都是敬語。分不出「這是誰的動作」，就會答非所問，甚至把自己抬高。',
    rule_zh: '抬高對方的動作＝尊敬（お〜になる、いらっしゃる）。壓低自己的動作＝謙讓（お〜する、伺う）。',
    contrast: [
      { jp: 'お客様[きゃくさま]が/お待[ま]ちになっています。', zh: '客人在等。', note: '客人的動作，尊敬。' },
      { jp: 'こちらで/お待[ま]ちします。', zh: '我在這裡等您。', note: '自己的動作，謙讓。' },
    ],
    drills: [
      { id: 'g17-1', level: 1, jp: '先生[せんせい]は/もう/お帰[かえ]り（　）。', zh: '老師已經回去了。', options: [
        { text: 'になりました', ok: true, why: 'お〜になる 是尊敬，抬高老師的動作。' },
        { text: 'しました', ok: false, why: 'お〜する 是壓低自己的動作，不能用在老師身上。' },
        { text: 'いたしました', ok: false, why: 'いたす 也是謙讓，一樣把老師壓低了。' },
      ] },
      { id: 'g17-2', level: 2, jp: '「お飲[の]み物[もの]は/何[なに]を/召[め]し上[あ]がりますか。」/「コーヒーを/（　）。」', zh: '「您要喝什麼？」「我要咖啡。」', options: [
        { text: 'いただきます', ok: true, why: '說自己用謙讓。旅行時說お願いします 也完全可以。' },
        { text: '召[め]し上[あ]がります', ok: false, why: '這是尊敬語，不能拿來抬高自己。' },
        { text: 'くださいます', ok: false, why: 'くださる 是「對方給我」，主詞不是我。' },
      ] },
      { id: 'g17-3', level: 3, jp: '（フロント）/「すぐに/係[かかり]の/者[もの]が/（　）。」', zh: '（櫃檯）「負責人員馬上過去。」', options: [
        { text: '伺[うかが]います', ok: true, why: '自己這邊的人過去客人那裡，壓低＝伺う。' },
        { text: 'いらっしゃいます', ok: false, why: '把自己的同事抬高了，對客人失禮。' },
        { text: 'おいでになります', ok: false, why: '同樣是尊敬語，抬錯人了。' },
      ] },
    ],
  },
  {
    id: 'g18', tag: 'wake', title: '〜わけだ／〜わけではない／〜わけにはいかない',
    why_zh: '三個わけ 意思完全不同，是 N3 文法題和讀解的常客。',
    rule_zh: 'わけだ＝難怪、所以才。わけではない＝並不是說。わけにはいかない＝情理上不能。',
    contrast: [
      { jp: '嫌[きら]いな/わけではありません。', zh: '並不是討厭。', note: '部分否定，留了餘地。' },
      { jp: '今日[きょう]は/休[やす]むわけにはいきません。', zh: '今天不能請假。', note: '有責任在身。' },
    ],
    drills: [
      { id: 'g18-1', level: 1, jp: 'あ、/窓[まど]が/開[あ]いている。/どうりで/寒[さむ]い（　）だ。', zh: '窗戶開著。難怪會冷。', options: [
        { text: 'わけ', ok: true, why: '找到原因、恍然大悟＝わけだ。' },
        { text: 'まま', ok: false, why: '〜まま 是「維持原樣」，和 どうりで（難怪）接不起來。' },
        { text: 'つもり', ok: false, why: 'つもり 是「打算」，天氣不會打算變冷。' },
      ] },
      { id: 'g18-2', level: 2, jp: '辛[から]い/ものが/食[た]べられない（　）が、/あまり/好[す]きじゃない。', zh: '並不是不能吃辣，只是不太喜歡。', options: [
        { text: 'わけではない', ok: true, why: '部分否定：並不是完全不行。' },
        { text: 'わけにはいかない', ok: false, why: '這是「情理上不能不…」，跟喜不喜歡無關。' },
        { text: 'ことになった', ok: false, why: '會變成「結果定下來不能吃」。' },
      ] },
      { id: 'g18-3', level: 3, jp: '大事[だいじ]な/面接[めんせつ]だから、/遅[おく]れる（　）。', zh: '這是重要的面試，不能遲到。', options: [
        { text: 'わけにはいかない', ok: true, why: '不是做不到，是立場上不可以。' },
        { text: 'わけではない', ok: false, why: '變成「並不是說會遲到」。' },
        { text: 'わけだ', ok: false, why: '變成「難怪會遲到」，意思相反。' },
      ] },
    ],
  },
  {
    id: 'g19', tag: 'adverb', title: '副詞呼應（看到副詞就知道句尾）',
    why_zh: '副詞決定句尾。看到なかなか 就要等否定，沒注意到，讀解會整句反過來。',
    rule_zh: 'なかなか〜ない＝遲遲不。めったに〜ない＝很少。まるで〜ようだ＝簡直像。ぜひ〜たい／てください＝務必。',
    contrast: [
      { jp: 'バスが/なかなか/来[き]ません。', zh: '公車遲遲不來。', note: 'なかなか 配否定。' },
      { jp: 'ぜひ/食[た]べてみてください。', zh: '請務必吃吃看。', note: 'ぜひ 配請求或希望。' },
    ],
    drills: [
      { id: 'g19-1', level: 1, jp: 'タクシーが/（　）/来[き]ません。', zh: '計程車遲遲不來。', options: [
        { text: 'なかなか', ok: true, why: 'なかなか〜ない＝等了很久都不。' },
        { text: 'やっと', ok: false, why: 'やっと 後面要接「終於發生了」的肯定句。' },
        { text: 'ぜひ', ok: false, why: 'ぜひ 要配請求或希望。' },
      ] },
      { id: 'g19-2', level: 2, jp: '近[ちか]くに/来[き]たら、/（　）/うちに/寄[よ]ってください。', zh: '到附近的話，請務必來我家坐坐。', options: [
        { text: 'ぜひ', ok: true, why: '邀請、請求對方，用ぜひ。' },
        { text: 'めったに', ok: false, why: 'めったに 後面要接否定。推測「一定會」則是 きっと。' },
        { text: 'まるで', ok: false, why: 'まるで 要配ようだ。' },
      ] },
      { id: 'g19-3', level: 3, jp: 'この/店[みせ]は/人気[にんき]が/あって、/席[せき]が/空[あ]いている/ことは/（　）/ない。', zh: '這間店很紅，很少有空位。', options: [
        { text: 'めったに', ok: true, why: 'めったに〜ない＝很少。「很少有…的時候」常說 〜ことはめったにない。' },
        { text: '必[かなら]ず', ok: false, why: '必ず 後面不能接否定。' },
        { text: 'ようやく', ok: false, why: 'ようやく 是「總算」，後面接肯定的結果。' },
      ] },
    ],
  },
  {
    id: 'g20', tag: 'connective', title: '接續詞與〜のに／〜ても',
    why_zh: '讀解問「作者想說什麼」，答案常常就在接續詞後面那一句。',
    rule_zh: 'それで＝所以。そこで＝於是（採取行動）。ところが＝沒想到。それに＝而且。のに 講已經發生的「明明」，ても 講「就算」。',
    contrast: [
      { jp: '高[たか]いのに、/おいしくない。', zh: '明明很貴，卻不好吃。', note: '已經是事實。' },
      { jp: '高[たか]くても、/買[か]います。', zh: '就算貴也要買。', note: '假設。' },
    ],
    drills: [
      { id: 'g20-1', level: 1, jp: '雨[あめ]が/降[ふ]っている（　）、/子[こ]どもたちは/外[そと]で/遊[あそ]んでいる。', zh: '明明在下雨，孩子們卻在外面玩。', options: [
        { text: 'のに', ok: true, why: '和預期相反，帶著「怎麼會」的語氣。' },
        { text: 'ので', ok: false, why: '會變成「因為下雨，所以在外面玩」，不合理。' },
        { text: 'なら', ok: false, why: '會變成「如果在下雨的話」，可是雨已經在下了。' },
      ] },
      { id: 'g20-2', level: 2, jp: 'たくさん/勉強[べんきょう]した。/（　）、/試験[しけん]に/落[お]ちてしまった。', zh: '念了很多書，沒想到還是落榜了。', options: [
        { text: 'ところが', ok: true, why: '結果和預期相反。' },
        { text: 'それで', ok: false, why: '會變成「所以落榜了」，念很多書不是落榜的原因。' },
        { text: 'それに', ok: false, why: 'それに 是追加同一類的事。' },
      ] },
      { id: 'g20-3', level: 3, jp: '道[みち]に/迷[まよ]ってしまった。/（　）、/交番[こうばん]で/聞[き]いてみることにした。', zh: '迷路了，於是決定到派出所問問看。', options: [
        { text: 'そこで', ok: true, why: '遇到狀況，採取行動＝そこで。' },
        { text: 'ところが', ok: false, why: '後面沒有和預期相反的事。' },
        { text: 'つまり', ok: false, why: 'つまり 是「也就是說」，用來換句話說。' },
      ] },
    ],
  },
];

// ═══════════════════════════════════════════════════════════
// 三、12 個日本獨旅關卡：照一趟旅程的順序排
// 每關 3 句分支對話。misread 的 reply 是「對方真的誤會了」的反應
// ═══════════════════════════════════════════════════════════
export const missions: Mission[] = [
  {
    id: 'm01', kanji: '放送', kana: 'ほうそう', romaji: 'hōsō', title_zh: '聽懂車站廣播', icon: 'speaker',
    scene_zh: '你剛到東京，月台突然廣播，電車不動了。',
    goal_zh: '弄清楚是不是停駛，問到別的路線。',
    turns: [
      {
        npc: { speaker: '構內廣播', jp: 'ただいま、/山手線[やまのてせん]は/運転[うんてん]を/見合[みあ]わせております。', zh: '目前山手線暫停行駛。' },
        task_zh: '向站務員確認：電車現在是停駛嗎？',
        hints: [{ jp: '運転[うんてん]を/見合[みあ]わせる', zh: '暫停行駛' }, { jp: '止[と]まっている', zh: '停著' }],
        must: [['電車', 'でんしゃ', '山手線', 'やまのてせん'], ['止ま', 'とま', '動い', 'うごい', '見合わせ', 'みあわせ']],
        options: [
          { jp: 'すみません、/電車[でんしゃ]は/今[いま]、/止[と]まっているんですか。', zh: '不好意思，電車現在停駛嗎？', verdict: 'natural', why: '「止まっている」是停著的狀態，加んですか 表示你在確認剛聽到的事。' },
          { jp: '電車[でんしゃ]、/ない？', zh: '電車，沒有？', verdict: 'awkward', why: '單字也能通，但對站務員太隨便。加上ですか 就好很多。', tag: 'register', reply: { jp: 'はい、/今[いま]は/止[と]まっています。', zh: '對，現在停駛。' } },
          { jp: '電車[でんしゃ]は/もう/終[お]わりましたか。', zh: '電車已經收班了嗎？', verdict: 'misread', why: '終わりました 是「今天的班次跑完了」，不是臨時停駛。', tag: 'te-iru', reply: { jp: 'いいえ、/終電[しゅうでん]は/まだです。/今[いま]は/一時的[いちじてき]に/止[と]まっています。', zh: '不是，末班車還沒到。現在是暫時停駛。' } },
        ],
      },
      {
        npc: { speaker: '站務員', jp: 'はい、/信号[しんごう]トラブルの/影響[えいきょう]です。/再開[さいかい]は/四時[よじ]ごろの/見込[みこ]みです。', zh: '是的，受號誌故障影響。預計四點左右恢復行駛。' },
        task_zh: '你在趕時間，問去新宿有沒有別的走法。',
        hints: [{ jp: '急[いそ]いでいる', zh: '在趕時間' }, { jp: 'ほかの/行[い]き方[かた]', zh: '別的走法' }],
        must: [['新宿', 'しんじゅく'], ['ほか', '別', 'べつ', '他'], ['行き方', 'いきかた', '方法', 'ほうほう', 'ルート', '行け', 'いけ']],
        options: [
          { jp: '急[いそ]いでいるんですが、/新宿[しんじゅく]まで/ほかの/行[い]き方[かた]は/ありますか。', zh: '我在趕時間，去新宿有別的走法嗎？', verdict: 'natural', why: '先用〜んですが 說明狀況，再提問，日文問路的標準節奏。' },
          { jp: '新宿[しんじゅく]、/行[い]きたい。/電車[でんしゃ]、/何[なに]？', zh: '新宿，想去。電車，什麼？', verdict: 'awkward', why: '對方猜得到，但句子不完整。「ほかの行き方はありますか」整句背起來最划算。', tag: 'register', reply: { jp: '新宿[しんじゅく]ですね。/地下鉄[ちかてつ]は/動[うご]いていますよ。', zh: '新宿對吧。地鐵有在開喔。' } },
          { jp: '四時[よじ]まで/ここで/待[ま]ってください。', zh: '請在這裡等到四點。', verdict: 'misread', why: '〜てください 是請對方做。這樣說，變成你叫站務員等你。', tag: 'te-form', reply: { jp: 'え、/私[わたし]が/ですか。/お客様[きゃくさま]は/どちらまで/行[い]かれますか。', zh: '咦，是說我嗎？請問您要去哪裡？' } },
        ],
      },
      {
        npc: { speaker: '站務員', jp: '地下鉄[ちかてつ]の/丸[まる]ノ内線[うちせん]に/乗[の]り換[か]えてください。/切符[きっぷ]は/そのまま/使[つか]えます。', zh: '請改搭地鐵丸之內線，車票可以直接用。' },
        task_zh: '確認：不用另外買票，對吧？',
        hints: [{ jp: '新[あたら]しい/切符[きっぷ]', zh: '新的票' }, { jp: '〜なくても/いい', zh: '不…也可以' }],
        must: [['切符', 'きっぷ', 'チケット'], ['買わなくて', 'かわなくて', 'いらない', '要らない', 'このまま', 'そのまま']],
        options: [
          { jp: 'じゃあ、/新[あたら]しい/切符[きっぷ]は/買[か]わなくても/いいんですね。', zh: '那就不用買新的票，對吧？', verdict: 'natural', why: '〜なくてもいい 是「不必」，句尾ね 是跟對方再確認一次。' },
          { jp: '切符[きっぷ]、/買[か]う？/買[か]わない？', zh: '票，買？不買？', verdict: 'awkward', why: '聽得懂，但像在問朋友。', tag: 'register', reply: { jp: '買[か]わなくて/大丈夫[だいじょうぶ]ですよ。', zh: '不用買沒關係喔。' } },
          { jp: '切符[きっぷ]を/買[か]わないでください。', zh: '請不要買票。', verdict: 'misread', why: '〜ないでください 是叫對方不要做。', tag: 'te-form', reply: { jp: 'え？/私[わたし]は/買[か]いませんが…。', zh: '咦？我沒有要買啊……' } },
        ],
      },
    ],
    ending: { speaker: '站務員', jp: 'はい、/そのまま/改札[かいさつ]を/通[とお]ってください。/お気[き]をつけて。', zh: '對，直接過剪票口就可以。路上小心。' },
  },
  {
    id: 'm02', kanji: '迷子', kana: 'まいご', romaji: 'maigo', title_zh: '迷路問路', icon: 'pin',
    scene_zh: '出了車站，地圖上的藍點一直亂跳，你站在路口不知道往哪走。',
    goal_zh: '問到飯店怎麼走，並確認自己聽對了。',
    turns: [
      {
        npc: { speaker: '路人', jp: 'あの、/大丈夫[だいじょうぶ]ですか。/何[なに]か/お困[こま]りですか。', zh: '那個，你還好嗎？有什麼困難嗎？' },
        task_zh: '說你迷路了，想去みどりホテル。',
        hints: [{ jp: '道[みち]に/迷[まよ]う', zh: '迷路' }, { jp: '〜んですが', zh: '先說明狀況' }],
        must: [['迷', 'まよ', '道がわから', 'みちがわから'], ['ホテル']],
        options: [
          { jp: '道[みち]に/迷[まよ]ってしまったんですが、/みどりホテルは/どこですか。', zh: '我迷路了，請問みどりホテル在哪裡？', verdict: 'natural', why: '〜てしまったんですが 一出口，對方就知道你需要幫忙。' },
          { jp: 'みどりホテル、/どこ？', zh: 'みどりホテル，哪裡？', verdict: 'awkward', why: '很急的時候可以，但對陌生人少了すみません 和ですか。', tag: 'register', reply: { jp: 'みどりホテルですね。/えっと…。', zh: 'みどりホテル是吧，我想想……' } },
          { jp: '大丈夫[だいじょうぶ]です。/みどりホテル…。', zh: '不用了。みどりホテル……', verdict: 'misread', why: '人家問「需要幫忙嗎」，答大丈夫です 就是「不用」，對方會直接走掉。', tag: 'kanji-trap', reply: { jp: 'あ、/そうですか。/じゃあ、/失礼[しつれい]します。', zh: '啊，這樣啊。那我先走了。（轉身）' } },
        ],
      },
      {
        npc: { speaker: '路人', jp: 'みどりホテルなら、/この道[みち]を/まっすぐ/行[い]って、/二[ふた]つ目[め]の/信号[しんごう]を/左[ひだり]に/曲[ま]がってください。', zh: 'みどりホテル的話，這條路直走，第二個紅綠燈左轉。' },
        task_zh: '重複一次重點，確認自己沒聽錯。',
        hints: [{ jp: '二[ふた]つ目[め]', zh: '第二個' }, { jp: '〜ですね', zh: '…對吧' }],
        must: [['二つ目', 'ふたつめ', '2つ目', '二番目', 'にばんめ'], ['左', 'ひだり']],
        options: [
          { jp: '二[ふた]つ目[め]の/信号[しんごう]を/左[ひだり]ですね。', zh: '第二個紅綠燈左轉，對吧？', verdict: 'natural', why: '複誦重點加ですね，是問路最可靠的一招。' },
          { jp: '左[ひだり]？/左[ひだり]？', zh: '左邊？左邊？', verdict: 'awkward', why: '方向有了，但漏掉「第二個紅綠燈」，走到第一個就轉錯。', tag: 'register', reply: { jp: 'はい、/二[ふた]つ目[め]の/信号[しんごう]を/左[ひだり]です。', zh: '對，第二個紅綠燈左轉。' } },
          { jp: '二回[にかい]/曲[ま]がって、/左[ひだり]ですね。', zh: '轉兩次彎，再左邊，對吧？', verdict: 'misread', why: '二つ目 是「第二個」，不是「兩次」。', tag: 'kanji-trap', reply: { jp: 'いえ、/曲[ま]がるのは/一回[いっかい]だけです。/二[ふた]つ目[め]の/信号[しんごう]ですよ。', zh: '不是，只轉一次。是第二個紅綠燈喔。' } },
        ],
      },
      {
        npc: { speaker: '路人', jp: 'そうです。/歩[ある]いて/五分[ごふん]くらいです。/わかりにくいので、/途中[とちゅう]まで/一緒[いっしょ]に/行[い]きましょうか。', zh: '對，走路大概五分鐘。不太好找，我陪你走一段吧？' },
        task_zh: '接受好意，並表達感謝。',
        hints: [{ jp: 'いいんですか', zh: '可以嗎（受寵若驚）' }, { jp: '助[たす]かります', zh: '真是幫了大忙' }],
        must: [['ありがとう', '助か', 'たすか', 'お願い', 'おねがい', 'いいんですか']],
        options: [
          { jp: 'いいんですか。/ありがとうございます。/助[たす]かります。', zh: '可以嗎？謝謝您，真的幫了大忙。', verdict: 'natural', why: '先客氣一句いいんですか，再道謝，非常自然。' },
          { jp: 'はい、/行[い]きます。', zh: '好，我去。', verdict: 'awkward', why: '意思到了，但聽起來像在下決定，少了感謝。', tag: 'register', reply: { jp: 'じゃあ、/行[い]きましょう。', zh: '那我們走吧。' } },
          { jp: 'すみません、/結構[けっこう]です。', zh: '不好意思，不用了。', verdict: 'misread', why: '結構です 在這裡是拒絕。想接受就不能說它。', tag: 'register', reply: { jp: 'そうですか。/では、/お気[き]をつけて。', zh: '這樣啊，那您路上小心。（走掉了）' } },
        ],
      },
    ],
    ending: { speaker: '路人', jp: 'あ、/見[み]えてきました。/あの/緑[みどり]の/看板[かんばん]ですよ。', zh: '啊，看到了。就是那個綠色招牌喔。' },
  },
  {
    id: 'm03', kanji: '受付', kana: 'うけつけ', romaji: 'uketsuke', title_zh: '飯店 Check-in', icon: 'key',
    scene_zh: '晚上八點，你一個人拖著行李走進飯店大廳。',
    goal_zh: '報上姓名完成入住，問到早餐時間。',
    turns: [
      {
        npc: { speaker: '櫃檯', jp: 'いらっしゃいませ。/ご宿泊[しゅくはく]でしょうか。', zh: '歡迎光臨，請問是住宿嗎？' },
        task_zh: '說你有預約，姓林，要辦入住。',
        hints: [{ jp: '予約[よやく]した/林[はやし]です', zh: '我是有預約的林' }, { jp: 'チェックイン', zh: '入住' }],
        must: [['予約', 'よやく', 'チェックイン'], ['お願い', 'おねがい', 'です', 'と申します', 'ともうします']],
        options: [
          { jp: 'はい、/予約[よやく]した/林[はやし]です。/チェックインを/お願[ねが]いします。', zh: '是的，我是有預約的林，麻煩辦理入住。', verdict: 'natural', why: '「予約した＋姓名です」一句就交代清楚。' },
          { jp: '林[はやし]。/予約[よやく]、/ある。', zh: '林。預約，有。', verdict: 'awkward', why: '意思到了，但ある 是普通體，對櫃檯太隨便。', tag: 'register', reply: { jp: '林様[はやしさま]ですね。/少々[しょうしょう]/お待[ま]ちください。', zh: '林先生是吧，請稍候。' } },
          { jp: '林様[はやしさま]です。/予約[よやく]してください。', zh: '我是林大人。請預約。', verdict: 'misread', why: '自己不能加様，〜してください 又變成叫對方去預約。', tag: 'keigo', reply: { jp: 'えっと、/これから/ご予約[よやく]ですか。', zh: '呃，您是現在才要預約嗎？' } },
        ],
      },
      {
        npc: { speaker: '櫃檯', jp: '林様[はやしさま]、/お待[ま]ちしておりました。/こちらに/お名前[なまえ]と/ご住所[じゅうしょ]を/ご記入[きにゅう]ください。', zh: '林先生，恭候多時。請在這裡填寫姓名和地址。' },
        task_zh: '問地址能不能用英文寫。',
        hints: [{ jp: '英語[えいご]で/書[か]く', zh: '用英文寫' }, { jp: '〜ても/いいですか', zh: '可以…嗎' }],
        must: [['英語', 'えいご', 'ローマ字', 'ろーまじ'], ['書い', 'かい', '書け', 'かけ'], ['いい', '大丈夫', 'だいじょうぶ', 'よろし', 'ますか']],
        options: [
          { jp: '住所[じゅうしょ]は/英語[えいご]で/書[か]いても/いいですか。', zh: '地址可以用英文寫嗎？', verdict: 'natural', why: '徵求同意就用〜てもいいですか。' },
          { jp: '英語[えいご]、/いい？', zh: '英文，可以？', verdict: 'awkward', why: '對方會懂，補上で書いても 和ですか 就完整了。', tag: 'register', reply: { jp: 'はい、/英語[えいご]で/結構[けっこう]です。', zh: '可以，用英文就可以。（這裡的結構です 是「可以」）' } },
          { jp: '英語[えいご]で/書[か]いてください。', zh: '請用英文寫。', verdict: 'misread', why: '變成請櫃檯幫你用英文寫。', tag: 'te-form', reply: { jp: 'え、/私[わたし]が/お書[か]きするんですか。', zh: '咦，由我來寫嗎？' } },
        ],
      },
      {
        npc: { speaker: '櫃檯', jp: 'ありがとうございます。/お部屋[へや]は/八階[はっかい]でございます。/ほかに/ご質問[しつもん]は/ございますか。', zh: '謝謝您。您的房間在八樓。還有其他問題嗎？' },
        task_zh: '問早餐從幾點到幾點。',
        hints: [{ jp: '朝食[ちょうしょく]', zh: '早餐' }, { jp: '何時[なんじ]から/何時[なんじ]まで', zh: '從幾點到幾點' }],
        must: [['朝食', 'ちょうしょく', '朝ご飯', 'あさごはん', '朝ごはん'], ['何時', 'なんじ', 'いつ']],
        options: [
          { jp: '朝食[ちょうしょく]は/何時[なんじ]から/何時[なんじ]までですか。', zh: '早餐從幾點到幾點？', verdict: 'natural', why: '問營業、供餐時間的萬用句。' },
          { jp: '朝[あさ]ご飯[はん]、/何時[なんじ]？', zh: '早飯，幾點？', verdict: 'awkward', why: '聽得懂，只是像在問家人。', tag: 'register', reply: { jp: '朝食[ちょうしょく]は/六時半[ろくじはん]からで/ございます。', zh: '早餐從六點半開始。' } },
          { jp: '朝食[ちょうしょく]は/何時[なんじ]に/食[た]べますか。', zh: '你早餐幾點吃？', verdict: 'misread', why: '沒有主詞，就變成在問對方幾點吃。', tag: 'wa-ga', reply: { jp: '私[わたし]ですか。/えっと、/私[わたし]は/七時[しちじ]ごろ…。', zh: '問我嗎？呃，我大概七點……' } },
        ],
      },
    ],
    ending: { speaker: '櫃檯', jp: '六時半[ろくじはん]から/九時半[くじはん]まで、/一階[いっかい]の/レストランで/ご用意[ようい]しております。/ごゆっくり/どうぞ。', zh: '六點半到九點半，在一樓餐廳供應。祝您住得愉快。' },
  },
  {
    id: 'm04', kanji: '荷物', kana: 'にもつ', romaji: 'nimotsu', title_zh: '寄放行李', icon: 'suitcase',
    scene_zh: '今天要退房，傍晚才去下一站，你不想拖著行李逛街。',
    goal_zh: '請飯店保管行李到五點，並說明裡面有易碎品。',
    turns: [
      {
        npc: { speaker: '櫃檯', jp: 'チェックアウトですね。/ありがとうございました。', zh: '要退房對吧，謝謝您的入住。' },
        task_zh: '問退房後能不能幫你保管行李。',
        hints: [{ jp: '預[あず]かる', zh: '（對方）保管' }, { jp: '〜てもらえますか', zh: '可以幫我…嗎' }],
        must: [['荷物', 'にもつ', 'スーツケース'], ['預か', 'あずか', '預け', 'あずけ', '置い', 'おい'], ['もらえ', 'いただけ', 'いいですか', 'できますか', 'お願い', 'おねがい', 'くださ']],
        options: [
          { jp: 'チェックアウトの/あと、/荷物[にもつ]を/預[あず]かってもらえますか。', zh: '退房後可以幫我保管行李嗎？', verdict: 'natural', why: '對方保管＝預かる，再加もらえますか 請求。' },
          { jp: '荷物[にもつ]、/ここ、/いい？', zh: '行李，這裡，可以？', verdict: 'awkward', why: '比手畫腳加上這句也會通，但完整句子只多五個字。', tag: 'register', reply: { jp: 'お荷物[にもつ]の/お預[あず]かりですね。', zh: '是要寄放行李對吧。' } },
          { jp: '荷物[にもつ]を/預[あず]けてもらえますか。', zh: '可以請你去寄放行李嗎？', verdict: 'misread', why: '預ける 是「去寄放」，變成請櫃檯把行李拿去別的地方寄。', tag: 'pair', reply: { jp: 'え、/どちらに/お預[あず]けすれば/よろしいですか。', zh: '咦，要幫您寄放到哪裡呢？' } },
        ],
      },
      {
        npc: { speaker: '櫃檯', jp: 'かしこまりました。/何時[なんじ]ごろ/お戻[もど]りになりますか。', zh: '好的。您大概幾點回來？' },
        task_zh: '說你五點以前會回來拿。',
        hints: [{ jp: '五時[ごじ]までに', zh: '五點以前' }, { jp: '戻[もど]る', zh: '回來' }],
        must: [['五時', 'ごじ', '5時', '17時', '十七時'], ['戻', 'もど', '帰', 'かえ', '取り', 'とり', '来', 'き']],
        options: [
          { jp: '五時[ごじ]までに/戻[もど]ります。', zh: '五點以前會回來。', verdict: 'natural', why: '回來是一次完成的動作，期限用までに。' },
          { jp: '五時[ごじ]。', zh: '五點。', verdict: 'awkward', why: '能懂，但沒說是「五點」還是「五點前」。', tag: 'register', reply: { jp: '五時[ごじ]ごろですね。', zh: '五點左右對吧。' } },
          { jp: '五時[ごじ]まで/戻[もど]ります。', zh: '我一直回來到五點。', verdict: 'misread', why: 'まで 是一直持續到五點。回來不能「一直持續」，要用までに。', tag: 'made', reply: { jp: '五時[ごじ]まで…？/五時[ごじ]までに/お戻[もど]り、/ということですね。', zh: '到五點……？是「五點以前回來」的意思對吧。' } },
        ],
      },
      {
        npc: { speaker: '櫃檯', jp: 'では、/こちらの/番号札[ばんごうふだ]を/お持[も]ちください。/貴重品[きちょうひん]や/割[わ]れ物[もの]は/入[はい]っていますか。', zh: '那請拿好這張號碼牌。裡面有貴重物品或易碎品嗎？' },
        task_zh: '說沒有貴重物品，但有易碎品。',
        hints: [{ jp: '貴重品[きちょうひん]', zh: '貴重物品' }, { jp: '割[わ]れ物[もの]', zh: '易碎品' }],
        must: [['割れ物', 'われもの', '割れ', 'われ'], ['入って', 'はいって', 'あり', 'ある']],
        options: [
          { jp: '貴重品[きちょうひん]は/ありませんが、/割[わ]れ物[もの]が/入[はい]っています。', zh: '沒有貴重物品，但裡面有易碎品。', verdict: 'natural', why: '「在裡面」用自動詞入っています。' },
          { jp: '割[わ]れる。/気[き]をつけて。', zh: '會破。小心。', verdict: 'awkward', why: '重點有傳到，只是像在下命令。', tag: 'register', reply: { jp: '割[わ]れ物[もの]ですね。/気[き]をつけて/お預[あず]かりします。', zh: '有易碎品是吧，我們會小心保管。' } },
          { jp: '割[わ]ってしまいました。', zh: '我把它打破了。', verdict: 'misread', why: '割る＋てしまった 是「已經打破了」。易碎品是割れ物。', tag: 'te-shimau', reply: { jp: 'えっ、/大丈夫[だいじょうぶ]ですか。/お怪我[けが]は/ありませんか。', zh: '咦，還好嗎？有沒有受傷？' } },
        ],
      },
    ],
    ending: { speaker: '櫃檯', jp: 'かしこまりました。/大切[たいせつ]に/お預[あず]かりします。/行[い]ってらっしゃいませ。', zh: '好的，我們會妥善保管。請慢走。' },
  },
  {
    id: 'm05', kanji: '会計', kana: 'かいけい', romaji: 'kaikei', title_zh: '超商結帳三連問', icon: 'bento',
    scene_zh: '你拿著便當站在收銀台前，店員語速很快，後面還有人排隊。',
    goal_zh: '聽懂三個固定問題，回答得乾脆。',
    turns: [
      {
        npc: { speaker: '店員', jp: 'いらっしゃいませ。/お弁当[べんとう]、/温[あたた]めますか。', zh: '歡迎光臨，便當要加熱嗎？' },
        task_zh: '你想吃熱的。',
        hints: [{ jp: 'お願[ねが]いします', zh: '麻煩了（＝要）' }],
        must: [['お願い', 'おねがい', '温め', 'あたため']],
        options: [
          { jp: 'はい、/お願[ねが]いします。', zh: '好，麻煩您。', verdict: 'natural', why: '要，就說お願いします。萬用。' },
          { jp: '温[あたた]める。', zh: '我來加熱。', verdict: 'awkward', why: '重複動詞的普通形，聽起來像你要自己熱。', tag: 'register', reply: { jp: 'あ、/はい、/温[あたた]めますね。', zh: '啊，好，我幫您加熱。' } },
          { jp: '大丈夫[だいじょうぶ]です。', zh: '不用了。', verdict: 'misread', why: '被問「要不要」時，大丈夫です 就是「不用」。今晚只能吃冷便當。', tag: 'kanji-trap', reply: { jp: 'では、/このまま/お入[い]れしますね。', zh: '那就直接幫您裝起來喔。' } },
        ],
      },
      {
        npc: { speaker: '店員', jp: '袋[ふくろ]は/ご利用[りよう]ですか。', zh: '需要袋子嗎？' },
        task_zh: '你自己有帶，不需要。',
        hints: [{ jp: '大丈夫[だいじょうぶ]です', zh: '不用了' }, { jp: '持[も]っています', zh: '我有' }],
        must: [['大丈夫', 'だいじょうぶ', 'いりません', '要りません', '結構', 'けっこう', '持って', 'もって', 'いらない', '要らない']],
        options: [
          { jp: '袋[ふくろ]は/大丈夫[だいじょうぶ]です。/持[も]っています。', zh: '袋子不用了，我有帶。', verdict: 'natural', why: '這次大丈夫です 就用對地方了。' },
          { jp: 'いらない。', zh: '不要。', verdict: 'awkward', why: '意思清楚，但對店員太衝。', tag: 'register', reply: { jp: 'あ、/はい。/かしこまりました。', zh: '啊，好的。' } },
          { jp: 'はい、/ご利用[りよう]です。', zh: '對，要用。', verdict: 'misread', why: '跟著重複店員的話，就變成「要」，會多付袋子錢。', tag: 'keigo', reply: { jp: '一枚[いちまい]/五円[ごえん]に/なりますが、/よろしいですか。', zh: '一個五圓，可以嗎？' } },
        ],
      },
      {
        npc: { speaker: '店員', jp: 'ポイントカードは/お持[も]ちですか。', zh: '您有集點卡嗎？' },
        task_zh: '說沒有，並問能不能用交通 IC 卡付。',
        hints: [{ jp: '持[も]っていません', zh: '我沒有' }, { jp: 'IC[アイシー]カードで/払[はら]えますか', zh: '可以用 IC 卡付嗎' }],
        must: [['持っていません', 'もっていません', 'ありません', 'ないです', 'ない'], ['ic', 'アイシー', 'suica', 'スイカ', 'カード', '払', 'はら']],
        options: [
          { jp: '持[も]っていません。/交通系[こうつうけい]の/IC[アイシー]カードで/払[はら]えますか。', zh: '沒有。可以用交通 IC 卡付嗎？', verdict: 'natural', why: '說自己沒有，用普通的持っていません 就好。' },
          { jp: 'ない。/カード、/OK[オーケー]？', zh: '沒有。卡，OK？', verdict: 'awkward', why: '能通。加です、ますか 就不會像在趕人。', tag: 'register', reply: { jp: 'はい、/カード、/使[つか]えますよ。', zh: '可以，能用卡喔。' } },
          { jp: 'お持[も]ちではありません。', zh: '您沒有帶。', verdict: 'misread', why: 'お持ち 是尊敬語，不能拿來說自己。', tag: 'keigo', reply: { jp: '…お持[も]ちではない、/ということですね。', zh: '……是「沒有」的意思對吧。' } },
        ],
      },
    ],
    ending: { speaker: '店員', jp: 'はい、/使[つか]えます。/こちらに/タッチしてください。/ありがとうございました。', zh: '可以，請感應這裡。謝謝光臨。' },
  },
  {
    id: 'm06', kanji: '食券', kana: 'しょっけん', romaji: 'shokken', title_zh: '拉麵店點餐客製', icon: 'ramen',
    scene_zh: '深夜，你一個人推開拉麵店的門，門口有一台滿是日文的餐券機。',
    goal_zh: '點到想吃的，指定麵的硬度，去蔥。',
    turns: [
      {
        npc: { speaker: '店員', jp: 'いらっしゃいませ。/お一人様[ひとりさま]ですか。/先[さき]に/食券[しょっけん]を/お願[ねが]いします。', zh: '歡迎光臨，一位嗎？請先買餐券。' },
        task_zh: '說一個人，並問推薦哪一碗。',
        hints: [{ jp: '一人[ひとり]です', zh: '一個人' }, { jp: 'おすすめ', zh: '推薦' }],
        must: [['一人', 'ひとり', '1人'], ['おすすめ', 'オススメ', 'お勧め', '人気', 'にんき']],
        options: [
          { jp: '一人[ひとり]です。/おすすめは/どれですか。', zh: '一個人。推薦哪一碗？', verdict: 'natural', why: '看不懂餐券機時，這句最快。' },
          { jp: 'これ、/何[なに]？', zh: '這什麼？', verdict: 'awkward', why: '指著機器問也會通，加ですか 比較好。', tag: 'register', reply: { jp: '食券[しょっけん]の/機械[きかい]です。/一番人気[いちばんにんき]は/醤油[しょうゆ]ラーメンですよ。', zh: '這是餐券機。最受歡迎的是醬油拉麵喔。' } },
          { jp: '一人前[いちにんまえ]です。', zh: '我能獨當一面。', verdict: 'misread', why: '一人前 是「一人份」或「獨當一面」。人數說一人です。', tag: 'kanji-trap', reply: { jp: 'ははは。/一名様[いちめいさま]ですね。/カウンターへ/どうぞ。', zh: '哈哈，一位對吧，吧台請。' } },
        ],
      },
      {
        npc: { speaker: '店員', jp: '醤油[しょうゆ]ラーメンですね。/麺[めん]の/硬[かた]さは/どうしますか。', zh: '醬油拉麵對吧。麵的硬度要怎麼樣？' },
        task_zh: '你要硬一點。',
        hints: [{ jp: '硬[かた]め', zh: '偏硬' }, { jp: '普通[ふつう]', zh: '普通' }, { jp: '柔[やわ]らかめ', zh: '偏軟' }],
        must: [['硬め', 'かため', '固め', '硬い', 'かたい', '硬く', 'かたく']],
        options: [
          { jp: '硬[かた]めで/お願[ねが]いします。', zh: '麻煩偏硬。', verdict: 'natural', why: '〜め＝偏…一點，〜でお願いします＝選這個。' },
          { jp: '硬[かた]い/麺[めん]。', zh: '硬的麵。', verdict: 'awkward', why: '店員聽得懂，但「偏硬」固定說硬め。', tag: 'register', reply: { jp: '硬[かた]めですね。/かしこまりました。', zh: '偏硬對吧，好的。' } },
          { jp: '硬[かた]いです。', zh: '這麵好硬。', verdict: 'misread', why: '變成在抱怨「麵很硬」。', tag: 'register', reply: { jp: 'え、/まだ/お出[だ]ししていませんが…。', zh: '咦，我還沒上耶……' } },
        ],
      },
      {
        npc: { speaker: '店員', jp: 'トッピングは/全部[ぜんぶ]/入[い]れて/よろしいですか。', zh: '配料全部都加可以嗎？' },
        task_zh: '請他不要加蔥。',
        hints: [{ jp: 'ねぎ抜[ぬ]き', zh: '去蔥' }, { jp: '〜に/してもらえますか', zh: '可以幫我弄成…嗎' }],
        must: [['ねぎ', 'ネギ', '葱'], ['抜き', 'ぬき', 'なし', '入れない', 'いれない', '無し']],
        options: [
          { jp: 'ねぎ抜[ぬ]きに/してもらえますか。', zh: '可以不要加蔥嗎？', verdict: 'natural', why: '食材＋抜き 到哪裡都能用：わさび抜き、パクチー抜き。' },
          { jp: 'ねぎ、/だめ。', zh: '蔥，不行。', verdict: 'awkward', why: '很清楚，只是有點衝。', tag: 'register', reply: { jp: 'ねぎ抜[ぬ]きですね。', zh: '去蔥是吧。' } },
          { jp: 'ねぎは/いいです。', zh: '蔥很好／蔥不用。', verdict: 'misread', why: 'いいです 同時有「好」和「不用」兩種意思，店員得再問一次。', tag: 'register', reply: { jp: 'えっと、/ねぎは/入[い]れますか。/入[い]れませんか。', zh: '呃，蔥是要加還是不加？' } },
        ],
      },
    ],
    ending: { speaker: '店員', jp: 'お待[ま]たせしました。/醤油[しょうゆ]ラーメン、/硬[かた]め、/ねぎ抜[ぬ]きです。', zh: '讓您久等了，醬油拉麵，偏硬、去蔥。' },
  },
  {
    id: 'm07', kanji: 'アレルギー', kana: 'アレルギー', romaji: 'arerugī', title_zh: '過敏與忌口確認', icon: 'shrimp',
    scene_zh: '居酒屋的菜單只有日文，而你對蝦過敏。',
    goal_zh: '說清楚是過敏，確認每一道料理，連醬料和鐵板都問到。',
    safety_zh: '嚴重過敏請隨身帶日文過敏卡和急救藥，以店家最後確認為準。店家不能保證時就別吃。',
    turns: [
      {
        npc: { speaker: '店員', jp: 'ご注文[ちゅうもん]は/お決[き]まりですか。', zh: '決定好要點什麼了嗎？' },
        task_zh: '先說你對蝦過敏，問哪些料理沒有蝦。',
        hints: [{ jp: 'えびアレルギー', zh: '蝦過敏' }, { jp: '〜が/入[はい]っていない', zh: '沒有加…的' }],
        must: [['えび', 'エビ', '海老'], ['アレルギー']],
        options: [
          { jp: 'えびアレルギーが/あるんですが、/えびが/入[はい]っていない/料理[りょうり]は/どれですか。', zh: '我對蝦過敏，哪些料理沒有加蝦？', verdict: 'natural', why: '先講アレルギー，店家才會當成安全問題處理。' },
          { jp: 'えび、/だめ。/アレルギー。', zh: '蝦，不行。過敏。', verdict: 'awkward', why: '最重要的訊息有傳到。緊急時這樣講就夠了。', tag: 'register', reply: { jp: 'えびアレルギーですね。/すぐに/確認[かくにん]します。', zh: '蝦過敏是吧，我馬上確認。' } },
          { jp: 'えびが/嫌[きら]いです。', zh: '我討厭蝦。', verdict: 'misread', why: '嫌い 只是不喜歡。店家可能只把蝦挑掉，對過敏很危險。', tag: 'register', reply: { jp: 'では、/えびだけ/取[と]っておきますね。', zh: '那我只幫您把蝦挑掉喔。' } },
        ],
      },
      {
        npc: { speaker: '店員', jp: 'でしたら、/こちらの/お好[この]み焼[や]きは/いかがですか。', zh: '這樣的話，這個大阪燒如何？' },
        task_zh: '確認裡面和醬料都沒有蝦。',
        hints: [{ jp: '入[はい]っていますか', zh: '裡面有嗎' }, { jp: 'ソース', zh: '醬料' }],
        must: [['えび', 'エビ', '海老'], ['入って', 'はいって', 'ありますか', '使って', 'つかって']],
        options: [
          { jp: 'これに/えびは/入[はい]っていますか。/ソースには/入[はい]っていませんか。', zh: '這裡面有蝦嗎？醬料裡有沒有？', verdict: 'natural', why: '問內容物用自動詞入っている。醬料、高湯要另外問。' },
          { jp: 'えび、/ある？', zh: '蝦，有？', verdict: 'awkward', why: '會通。安全相關的事，寧可多問一句醬料。', tag: 'register', reply: { jp: '生地[きじ]に/少[すこ]し/入[はい]っています。', zh: '麵糊裡有一點。' } },
          { jp: 'えびを/入[い]れますか。', zh: '你要放蝦嗎？', verdict: 'misread', why: '入れる 是他動詞，變成在問對方「要不要放」，聽起來像點餐。', tag: 'pair', reply: { jp: 'はい、/お入[い]れしましょうか。', zh: '好的，要幫您加嗎？' } },
        ],
      },
      {
        npc: { speaker: '店員', jp: '生地[きじ]に/桜[さくら]えびが/入[はい]っております。/抜[ぬ]くことも/できますが…。', zh: '麵糊裡有櫻花蝦，也可以拿掉……' },
        task_zh: '一點點都不能吃，改點別的。',
        hints: [{ jp: '少[すこ]しでも', zh: '就算一點點' }, { jp: '別[べつ]の/料理[りょうり]', zh: '別的料理' }],
        must: [['別', 'べつ', 'ほか', '他', 'やめ'], ['食べられ', 'たべられ', 'アレルギー', '料理', 'りょうり', 'もの', 'します']],
        options: [
          { jp: '少[すこ]しでも/入[はい]っていると/食[た]べられないので、/別[べつ]の/料理[りょうり]に/します。', zh: '只要有加一點點就不能吃，我換別的。', verdict: 'natural', why: '說出理由再改點，店家就知道連同鍋都要小心。' },
          { jp: 'だめ。/ほかの。', zh: '不行。別的。', verdict: 'awkward', why: '意思對，語氣急。', tag: 'register', reply: { jp: 'では、/焼[や]き鳥[とり]は/いかがですか。/えびは/使[つか]っておりません。', zh: '那串燒如何？沒有用到蝦。' } },
          { jp: 'じゃあ、/それで/いいです。', zh: '那就那樣吧。', verdict: 'misread', why: '等於同意「把蝦拿掉就好」，但同一盆麵糊、同一塊鐵板還是會沾到。', tag: 'register', reply: { jp: 'かしこまりました。/えび抜[ぬ]きで/お作[つく]りします。', zh: '好的，幫您做去蝦的。（危險，趕快改口）' } },
        ],
      },
    ],
    ending: { speaker: '店員', jp: 'かしこまりました。/調理器具[ちょうりきぐ]も/分[わ]けて/お作[つく]りします。', zh: '好的，我們會連廚具都分開來做。' },
  },
  {
    id: 'm08', kanji: '故障', kana: 'こしょう', romaji: 'koshō', title_zh: '房間冷氣壞了', icon: 'aircon',
    scene_zh: '半夜十一點，房間悶熱，冷氣怎麼按都不動。',
    goal_zh: '打電話給櫃檯說明狀況，約好對方來的時間。',
    turns: [
      {
        npc: { speaker: '櫃檯（電話）', jp: 'はい、/フロントでございます。', zh: '您好，這裡是櫃檯。' },
        task_zh: '說冷氣開不起來。',
        hints: [{ jp: 'つかない', zh: '（機器）不會動' }, { jp: 'エアコン', zh: '冷氣' }],
        must: [['エアコン', '冷房', 'れいぼう', 'クーラー'], ['つかな', '動かな', 'うごかな', '壊れ', 'こわれ', 'つきません', '動きません', 'うごきません', '故障', 'こしょう']],
        options: [
          { jp: 'すみません、/エアコンが/つかないんですが…。', zh: '不好意思，冷氣開不起來……', verdict: 'natural', why: '機器自己不動＝自動詞つかない。停在んですが，對方自然會接手。' },
          { jp: 'エアコン、/暑[あつ]い。', zh: '冷氣，熱。', verdict: 'awkward', why: '櫃檯要猜。說つかない 就一次到位。', tag: 'register', reply: { jp: 'エアコンの/調子[ちょうし]が/悪[わる]いんですね。', zh: '是冷氣有狀況對吧。' } },
          { jp: 'エアコンを/つけないんですが…。', zh: '我不開冷氣……', verdict: 'misread', why: 'つけない 是「我不開」。', tag: 'pair', reply: { jp: 'はい…。/そのままで/大丈夫[だいじょうぶ]ですよ。', zh: '好的……不開也沒關係喔。' } },
        ],
      },
      {
        npc: { speaker: '櫃檯（電話）', jp: '申[もう]し訳[わけ]ございません。/リモコンの/ランプは/ついていますか。', zh: '非常抱歉。遙控器的燈有亮嗎？' },
        task_zh: '燈有亮，但是沒有風。',
        hints: [{ jp: '風[かぜ]が/出[で]る', zh: '有風出來' }, { jp: '〜ていますが', zh: '是…但是' }],
        must: [['風', 'かぜ'], ['出ま', 'でま', '出な', 'でな', 'ない', '来な', 'こな', '来ま', 'きま']],
        options: [
          { jp: 'ランプは/ついていますが、/風[かぜ]が/出[で]ません。', zh: '燈有亮，但沒有風。', verdict: 'natural', why: '用は 對比「燈」和「風」，狀況一聽就懂。' },
          { jp: 'ランプ、/はい。/風[かぜ]、/ない。', zh: '燈，有。風，沒有。', verdict: 'awkward', why: '單字組合也能把狀況說清楚。', tag: 'register', reply: { jp: '風[かぜ]が/出[で]ないんですね。', zh: '是沒有風對吧。' } },
          { jp: 'ランプを/つけています。', zh: '我正在開燈。', verdict: 'misread', why: 'つける 是他動詞，變成「我把燈開著」。', tag: 'te-iru', reply: { jp: 'お部屋[へや]の/電気[でんき]ではなく、/リモコンの/ランプなんですが…。', zh: '不是房間的燈，是遙控器的燈……' } },
        ],
      },
      {
        npc: { speaker: '櫃檯（電話）', jp: 'かしこまりました。/すぐに/係[かかり]の/者[もの]が/伺[うかが]います。', zh: '好的，負責人員馬上過去。' },
        task_zh: '你正要洗澡，請對方十分鐘後再來。',
        hints: [{ jp: '十分後[じゅっぷんご]', zh: '十分鐘後' }, { jp: '来[き]てもらえますか', zh: '可以過來嗎' }],
        must: [['十分後', 'じゅっぷんご', 'じっぷんご', '10分後', 'あと'], ['来て', 'きて', 'お願い', 'おねがい', '来られ', 'こられ']],
        options: [
          { jp: 'すみません、/十分後[じゅっぷんご]に/来[き]てもらえますか。', zh: '不好意思，可以十分鐘後來嗎？', verdict: 'natural', why: '請對方來，用来てもらえますか。' },
          { jp: '十分後[じゅっぷんご]に/伺[うかが]ってください。', zh: '請您十分鐘後（低頭）過來。', verdict: 'awkward', why: '伺う 是壓低自己用的，不能拿來請對方。意思會通，但方向反了。', tag: 'keigo', reply: { jp: 'はい、/十分後[じゅっぷんご]に/伺[うかが]いますね。', zh: '好的，十分鐘後過去。' } },
          { jp: '十分[じゅうぶん]です。', zh: '已經足夠了。', verdict: 'misread', why: '十分 有兩種讀法：じゅっぷん 是十分鐘，じゅうぶん 是「足夠」。', tag: 'kanji-trap', reply: { jp: '…では、/お伺[うかが]いしなくて/よろしいですか。', zh: '……那就不用過去了嗎？' } },
        ],
      },
    ],
    ending: { speaker: '櫃檯（電話）', jp: 'かしこまりました。/直[なお]らない/場合[ばあい]は、/別[べつ]の/お部屋[へや]を/ご用意[ようい]します。', zh: '好的。如果修不好，會為您準備別的房間。' },
  },
  {
    id: 'm09', kanji: '免税', kana: 'めんぜい', romaji: 'menzei', title_zh: '藥妝店退稅（新制）', icon: 'receipt',
    scene_zh: '你在藥妝店買了一籃東西，想辦免稅。',
    goal_zh: '搞懂「先付含稅價，出境再退」的流程，順序不能錯。',
    fact: {
      checked_at: '2026-12-24',
      source: 'https://www.mlit.go.jp/kankocho/tax-free/page01_000001_00021.html',
      recheck_days: 180,
      note_zh: '2026-11-01 起改為先付含稅價。購買後 90 天內出境，出境時經海關確認，之後才退還消費稅。',
    },
    turns: [
      {
        npc: { speaker: '店員', jp: 'お会計[かいけい]は/一万二千円[いちまんにせんえん]で/ございます。', zh: '一共是一萬兩千圓。' },
        task_zh: '說你想辦免稅手續。',
        hints: [{ jp: '免税[めんぜい]の/手続[てつづ]き', zh: '免稅手續' }, { jp: 'お願[ねが]いします', zh: '麻煩您' }],
        must: [['免税', 'めんぜい', 'タックスフリー'], ['お願い', 'おねがい', 'できますか', 'したい', 'ますか']],
        options: [
          { jp: '免税[めんぜい]の/手続[てつづ]きを/お願[ねが]いします。', zh: '麻煩辦理免稅手續。', verdict: 'natural', why: '同時把護照拿出來，店員就知道了。' },
          { jp: 'タックスフリー、/OK[オーケー]？', zh: 'Tax free，OK？', verdict: 'awkward', why: '觀光區店家多半聽得懂。', tag: 'register', reply: { jp: '免税[めんぜい]ですね。/パスポートを/お願[ねが]いします。', zh: '免稅對吧，麻煩出示護照。' } },
          { jp: '税金[ぜいきん]を/引[ひ]いてください。', zh: '請把稅扣掉。', verdict: 'misread', why: '當場扣稅是舊制。現在店員沒辦法直接扣。', tag: 'te-form', reply: { jp: '申[もう]し訳[わけ]ございません。/今[いま]は、/お支払[しはら]いは/税込[ぜいこ]みに/なります。', zh: '非常抱歉，現在要先付含稅的金額。' } },
        ],
      },
      {
        npc: { speaker: '店員', jp: 'パスポートを/拝見[はいけん]します。/お支払[しはら]いは/税込[ぜいこ]みで、/出国[しゅっこく]の/際[さい]に/税関[ぜいかん]で/確認[かくにん]したあと、/返金[へんきん]されます。', zh: '護照借我看一下。請先付含稅價，出境時經海關確認後會退款。' },
        task_zh: '確認：是到機場的海關辦，對吧？',
        hints: [{ jp: '空港[くうこう]の/税関[ぜいかん]', zh: '機場海關' }, { jp: '〜すれば/いいんですね', zh: '…就可以了對吧' }],
        must: [['空港', 'くうこう'], ['税関', 'ぜいかん', '手続', 'てつづき', '確認', 'かくにん']],
        options: [
          { jp: '空港[くうこう]の/税関[ぜいかん]で/手続[てつづ]きを/すれば/いいんですね。', zh: '到機場的海關辦手續就可以了，對吧？', verdict: 'natural', why: '〜ばいいんですね 用來確認「這樣做就行」。' },
          { jp: 'お金[かね]、/空港[くうこう]で？', zh: '錢，在機場？', verdict: 'awkward', why: '方向對了。', tag: 'register', reply: { jp: 'はい、/空港[くうこう]の/税関[ぜいかん]で/お手続[てつづ]きください。', zh: '對，請在機場海關辦理。' } },
          { jp: 'ここで/返金[へんきん]してください。', zh: '請在這裡退錢。', verdict: 'misread', why: '新制不在店裡當場退稅。', tag: 'ni-de', reply: { jp: 'こちらでは/返金[へんきん]できないんです。/出国[しゅっこく]の/ときに/お願[ねが]いします。', zh: '這裡沒辦法退款，麻煩您出境時辦理。' } },
        ],
      },
      {
        npc: { speaker: '店員', jp: 'はい。/お荷物[にもつ]を/預[あず]ける/前[まえ]に/お手続[てつづ]きください。/商品[しょうひん]は/使[つか]わずに/お持[も]ちください。', zh: '對。請在託運行李之前辦理。商品請不要使用，直接帶出境。' },
        task_zh: '確認順序：先去海關，再託運。',
        hints: [{ jp: '預[あず]ける/前[まえ]に', zh: '託運之前' }, { jp: '先[さき]に', zh: '先' }],
        must: [['前', 'まえ', '先に', 'さきに'], ['預け', 'あずけ', '荷物', 'にもつ', '税関', 'ぜいかん']],
        options: [
          { jp: '荷物[にもつ]を/預[あず]ける/前[まえ]に/税関[ぜいかん]ですね。/わかりました。', zh: '託運行李之前先去海關對吧，了解。', verdict: 'natural', why: '順序複誦一次，最不會出錯。' },
          { jp: '前[まえ]？/預[あず]ける、/前[まえ]？', zh: '前？託運，之前？', verdict: 'awkward', why: '重點有抓到。', tag: 'register', reply: { jp: 'はい、/預[あず]ける/前[まえ]です。', zh: '對，託運之前。' } },
          { jp: '荷物[にもつ]を/預[あず]けてから/行[い]きます。', zh: '我先託運再去。', verdict: 'misread', why: '〜てから 是「做完之後」。商品已經託運，海關就沒辦法確認了。', tag: 'te-form', reply: { jp: 'あ、/先[さき]に/税関[ぜいかん]の/確認[かくにん]を/お願[ねが]いします。', zh: '啊，請先讓海關確認。' } },
        ],
      },
    ],
    ending: { speaker: '店員', jp: 'ありがとうございます。/よい/ご旅行[りょこう]を。', zh: '謝謝您，祝旅途愉快。' },
  },
  {
    id: 'm10', kanji: '薬局', kana: 'やっきょく', romaji: 'yakkyoku', title_zh: '身體不舒服買藥', icon: 'medicine',
    scene_zh: '早上醒來喉嚨很痛，還有點發燒，你走進飯店旁的藥局。',
    goal_zh: '說明症狀，回答藥師的問題，聽懂怎麼吃。',
    safety_zh: '正在吃的藥、過敏、懷孕一定要告訴藥師。高燒不退、呼吸困難就直接就醫，緊急撥 119。',
    turns: [
      {
        npc: { speaker: '藥師', jp: 'こんにちは。/どうされましたか。', zh: '您好，怎麼了嗎？' },
        task_zh: '說從昨天開始發燒、喉嚨痛。',
        hints: [{ jp: '熱[ねつ]が/ある', zh: '發燒' }, { jp: 'のどが/痛[いた]い', zh: '喉嚨痛' }, { jp: '昨日[きのう]から', zh: '從昨天開始' }],
        must: [['熱', 'ねつ'], ['のど', '喉', 'ノド'], ['痛', 'いた']],
        options: [
          { jp: '昨日[きのう]から/熱[ねつ]が/あって、/のどが/痛[いた]いんです。', zh: '我從昨天開始發燒，喉嚨也痛。', verdict: 'natural', why: '「從什麼時候」＋症狀，藥師最需要的就是這兩個。' },
          { jp: 'のど、/痛[いた]い。/熱[ねつ]、/ある。', zh: '喉嚨，痛。燒，有。', verdict: 'awkward', why: '不舒服的時候這樣講就夠了。補一句昨日から 更好。', tag: 'register', reply: { jp: 'のどの/痛[いた]みと/熱[ねつ]ですね。/いつからですか。', zh: '喉嚨痛和發燒對吧。什麼時候開始的？' } },
          { jp: '暑[あつ]いです。/のどが/かわきました。', zh: '好熱。我口渴了。', verdict: 'misread', why: '暑い 是天氣熱，のどがかわく 是口渴。發燒是熱がある。', tag: 'kanji-trap', reply: { jp: 'お水[みず]を/お持[も]ちしましょうか。', zh: '要幫您拿杯水嗎？' } },
        ],
      },
      {
        npc: { speaker: '藥師', jp: 'お薬[くすり]の/アレルギーは/ありますか。/今[いま]、/飲[の]んでいる/お薬[くすり]は/ありますか。', zh: '有藥物過敏嗎？現在有在吃什麼藥嗎？' },
        task_zh: '兩個都沒有。',
        hints: [{ jp: 'アレルギーは/ありません', zh: '沒有過敏' }, { jp: '飲[の]んでいません', zh: '現在沒在吃' }],
        must: [['アレルギー', 'どちらも', '両方', 'りょうほう', '何も', 'なにも'], ['ありません', 'ない', '飲んでいません', 'のんでいません']],
        options: [
          { jp: 'アレルギーは/ありません。/薬[くすり]も/飲[の]んでいません。', zh: '沒有過敏，也沒有在吃藥。', verdict: 'natural', why: '「現在沒在吃」是狀態，用飲んでいません。' },
          { jp: 'ない、/ない。', zh: '沒有，沒有。', verdict: 'awkward', why: '會通，但用藥安全最好把アレルギー 說出口。', tag: 'register', reply: { jp: 'アレルギーも、/飲[の]んでいる/お薬[くすり]も/ないですね。', zh: '過敏和正在吃的藥都沒有對吧。' } },
          { jp: '薬[くすり]は/飲[の]みません。', zh: '我不吃藥。', verdict: 'misread', why: '飲みません 是「我不要吃」，藥師會以為你不想吃藥。', tag: 'te-iru', reply: { jp: 'お薬[くすり]は/飲[の]みたくない、/ということですか。', zh: '您的意思是不想吃藥嗎？' } },
        ],
      },
      {
        npc: { speaker: '藥師', jp: 'では、/こちらを/一日[いちにち]/三回[さんかい]、/食後[しょくご]に/飲[の]んでください。/眠[ねむ]くなることが/あります。', zh: '那這個一天三次，飯後吃。可能會想睡。' },
        task_zh: '複誦吃法，並問有沒有不會想睡的。',
        hints: [{ jp: '一日[いちにち]/三回[さんかい]', zh: '一天三次' }, { jp: '食後[しょくご]', zh: '飯後' }, { jp: '眠[ねむ]くならない', zh: '不會想睡' }],
        must: [['三回', 'さんかい', '3回'], ['食後', 'しょくご', '後', 'あと']],
        options: [
          { jp: '一日[いちにち]/三回[さんかい]、/食後[しょくご]ですね。/眠[ねむ]くならない/薬[くすり]も/ありますか。', zh: '一天三次，飯後對吧。也有不會想睡的藥嗎？', verdict: 'natural', why: '先複誦，再問需求。吃藥的指示一定要複誦。' },
          { jp: '三回[さんかい]、/ご飯[はん]の/あと？', zh: '三次，飯後？', verdict: 'awkward', why: '重點都有，用食後ですね 會更俐落。', tag: 'register', reply: { jp: 'はい、/食後[しょくご]に、/一日[いちにち]/三回[さんかい]です。', zh: '對，飯後，一天三次。' } },
          { jp: '三日[みっか]、/食[た]べる/前[まえ]ですね。', zh: '三天，飯前對吧。', verdict: 'misread', why: '三回（三次）聽成三日（三天），食後 聽成食前。這種錯會傷身體。', tag: 'kanji-trap', reply: { jp: 'いいえ、/一日[いちにち]に/三回[さんかい]、/食後[しょくご]です。/書[か]いておきますね。', zh: '不是，一天三次，飯後。我幫您寫下來。' } },
        ],
      },
    ],
    ending: { speaker: '藥師', jp: 'こちらは/眠[ねむ]くなりにくい/お薬[くすり]です。/熱[ねつ]が/続[つづ]いたら、/病院[びょういん]へ/行[い]ってください。/お大事[だいじ]に。', zh: '這款比較不會想睡。如果一直發燒，請去醫院。請保重。' },
  },
  {
    id: 'm11', kanji: '落とし物', kana: 'おとしもの', romaji: 'otoshimono', title_zh: '遺失物詢問', icon: 'wallet',
    scene_zh: '下了車才發現錢包不見，你衝到車站的失物窗口。',
    goal_zh: '說清楚何時、何地、長什麼樣子，把錢包找回來。',
    turns: [
      {
        npc: { speaker: '站務員', jp: 'どうなさいましたか。', zh: '請問怎麼了嗎？' },
        task_zh: '說你弄丟了錢包。',
        hints: [{ jp: '落[お]とす', zh: '弄丟' }, { jp: '〜てしまったんですが', zh: '（糟了）…了' }],
        must: [['財布', 'さいふ'], ['落と', 'おと', 'なくし', '無くし', '忘れ', 'わすれ']],
        options: [
          { jp: 'すみません、/財布[さいふ]を/落[お]としてしまったんですが…。', zh: '不好意思，我的錢包弄丟了……', verdict: 'natural', why: '說出困擾，又把話停在が…，站務員自然會接手。' },
          { jp: '財布[さいふ]、/落[お]としちゃった！', zh: '我錢包掉了啦！', verdict: 'awkward', why: '聽得懂，但這是對朋友的口氣。', tag: 'register', reply: { jp: 'お財布[さいふ]ですね。/落[お]ち着[つ]いてください。', zh: '錢包是吧，請先冷靜。' } },
          { jp: '財布[さいふ]が/落[お]ちました。', zh: '錢包（自己）掉下去了。', verdict: 'misread', why: '落ちる 是東西自己掉下去，站務員會先看軌道。', tag: 'pair', reply: { jp: '線路[せんろ]に/落[お]ちたんですか。', zh: '是掉到軌道上了嗎？' } },
        ],
      },
      {
        npc: { speaker: '站務員', jp: 'いつ、/どこで/落[お]とされましたか。', zh: '您是什麼時候、在哪裡弄丟的？' },
        task_zh: '大約十分鐘前，在剪票口附近。',
        hints: [{ jp: '十分[じゅっぷん]ぐらい/前[まえ]', zh: '大約十分鐘前' }, { jp: '改札[かいさつ]の/近[ちか]く', zh: '剪票口附近' }],
        must: [['前', 'まえ'], ['改札', 'かいさつ']],
        options: [
          { jp: '十分[じゅっぷん]ぐらい/前[まえ]に、/改札[かいさつ]の/近[ちか]くで/落[お]としたと/思[おも]います。', zh: '我想是大約十分鐘前，在剪票口附近弄丟的。', verdict: 'natural', why: '不確定就加と思います。弄丟是動作，地點用で。' },
          { jp: '十分前[じゅっぷんまえ]、/改札[かいさつ]。', zh: '十分鐘前，剪票口。', verdict: 'awkward', why: '時間和地點都有，趕時間時很實用。', tag: 'register', reply: { jp: '十分前[じゅっぷんまえ]に、/改札[かいさつ]の/あたりですね。', zh: '十分鐘前，在剪票口一帶對吧。' } },
          { jp: '誰[だれ]も/落[お]としていません。', zh: '沒有人把它弄掉。', verdict: 'misread', why: '把落とされましたか 聽成被動了。這裡是尊敬語，在客氣地問你。', tag: 'rareru', reply: { jp: 'あ、/いえ、/お客様[きゃくさま]が/落[お]とした/場所[ばしょ]を/伺[うかが]っています。', zh: '啊，不是，我是在請問您弄丟的地點。' } },
        ],
      },
      {
        npc: { speaker: '站務員', jp: 'どんな/お財布[さいふ]ですか。/色[いろ]や/形[かたち]を/教[おし]えてください。', zh: '是什麼樣的錢包？請告訴我顏色和形狀。' },
        task_zh: '黑色、小小的，裡面有三張卡。',
        hints: [{ jp: '黒[くろ]くて/小[ちい]さい', zh: '黑色而且小' }, { jp: '中[なか]に/カードが/入[はい]っている', zh: '裡面有卡' }],
        must: [['黒', 'くろ'], ['小さ', 'ちいさ', 'カード', '財布', 'さいふ']],
        options: [
          { jp: '黒[くろ]くて/小[ちい]さい/財布[さいふ]です。/中[なか]に/カードが/三枚[さんまい]/入[はい]っています。', zh: '黑色的小錢包，裡面有三張卡。', verdict: 'natural', why: '兩個い形容詞連在一起，前一個變くて。' },
          { jp: '黒[くろ]い。/小[ちい]さい。/カード、/三枚[さんまい]。', zh: '黑的。小的。卡，三張。', verdict: 'awkward', why: '特徵都有。想更順，就把黒い 改成黒くて。', tag: 'te-form', reply: { jp: '黒[くろ]くて/小[ちい]さい/お財布[さいふ]で、/カードが/三枚[さんまい]ですね。', zh: '黑色的小錢包，三張卡，對吧。' } },
          { jp: '黒[くろ]くない/財布[さいふ]です。', zh: '不是黑色的錢包。', verdict: 'misread', why: 'くて（而且）和くない（不是）聽起來很近，說錯就找不到了。', tag: 'te-form', reply: { jp: '黒[くろ]では/ない…。/では、/何色[なにいろ]ですか。', zh: '不是黑色……那是什麼顏色？' } },
        ],
      },
    ],
    ending: { speaker: '站務員', jp: '少々[しょうしょう]/お待[ま]ちください。/…あ、/届[とど]いていますよ！', zh: '請稍等……啊，有人送來了喔！' },
  },
  {
    id: 'm12', kanji: '地震', kana: 'じしん', romaji: 'jishin', title_zh: '地震廣播與避難', icon: 'helmet',
    scene_zh: '凌晨三點，床開始搖，手機響起刺耳的警報聲。',
    goal_zh: '聽懂避難指示，知道現在該待著還是該走。',
    safety_zh: '先保護頭部、遠離窗戶，不要搭電梯。緊急電話：火警救護 119、警察 110。JNTO 旅客熱線 050-3816-2787，24 小時可講中文。',
    turns: [
      {
        npc: { speaker: '館內廣播', jp: '地震[じしん]です。/落[お]ち着[つ]いて/行動[こうどう]してください。/エレベーターは/使[つか]わないでください。', zh: '現在發生地震，請冷靜行動。請勿使用電梯。' },
        task_zh: '在走廊遇到工作人員，問該怎麼辦。',
        hints: [{ jp: 'どうすれば/いいですか', zh: '該怎麼辦' }, { jp: '階段[かいだん]', zh: '樓梯' }],
        must: [['どうすれば', 'どうしたら', '階段', 'かいだん', '何をすれば', 'なにをすれば']],
        options: [
          { jp: 'すみません、/どうすれば/いいですか。', zh: '不好意思，請問該怎麼辦？', verdict: 'natural', why: '緊急時最重要的一句，先背這個。' },
          { jp: '地震[じしん]！/どこ！？', zh: '地震！哪裡！？', verdict: 'awkward', why: '緊急時用吼的也行，對方會帶你走。', tag: 'register', reply: { jp: '落[お]ち着[つ]いてください。/私[わたし]の/指示[しじ]に/従[したが]ってください。', zh: '請冷靜，照我的指示做。' } },
          { jp: 'エレベーターは/どこですか。', zh: '電梯在哪裡？', verdict: 'misread', why: '廣播才剛說〜ないでください（請不要）。漏聽否定，後果很嚴重。', tag: 'te-form', reply: { jp: 'エレベーターは/使[つか]えません！/階段[かいだん]を/使[つか]ってください。', zh: '電梯不能用！請走樓梯。' } },
        ],
      },
      {
        npc: { speaker: '工作人員', jp: '揺[ゆ]れが/収[おさ]まるまで、/部屋[へや]で/頭[あたま]を/守[まも]ってください。/窓[まど]から/離[はな]れて！', zh: '在搖晃停止之前，請在房間裡保護頭部。離窗戶遠一點！' },
        task_zh: '確認：停止之前都待在房間，對吧？',
        hints: [{ jp: '収[おさ]まるまで', zh: '直到停下來' }, { jp: '待[ま]てば/いい', zh: '等著就好' }],
        must: [['部屋', 'へや'], ['待', 'まて', 'まつ', 'まち', 'いれば', 'いて']],
        options: [
          { jp: '揺[ゆ]れが/収[おさ]まるまで、/部屋[へや]で/待[ま]てば/いいんですね。', zh: '搖晃停止之前，在房間等就好，對吧？', verdict: 'natural', why: 'まで＝一直持續到那時候。複誦確認。' },
          { jp: '部屋[へや]？/待[ま]つ？', zh: '房間？等？', verdict: 'awkward', why: '夠用了。', tag: 'register', reply: { jp: 'はい、/部屋[へや]で/待[ま]ってください。', zh: '對，請在房間等。' } },
          { jp: '今[いま]すぐ/外[そと]に/出[で]ます。', zh: '我現在馬上出去。', verdict: 'misread', why: '収まるまで 是「直到停下來為止都要」。還在搖就往外衝最危險。', tag: 'made', reply: { jp: '待[ま]って！/揺[ゆ]れが/止[と]まるまで/動[うご]かないでください。', zh: '等一下！搖晃停止之前請不要動。' } },
        ],
      },
      {
        npc: { speaker: '工作人員', jp: '揺[ゆ]れが/止[と]まりました。/念[ねん]のため、/一階[いっかい]の/ロビーに/集[あつ]まってください。', zh: '搖晃停了。為了安全起見，請到一樓大廳集合。' },
        task_zh: '問最近的避難場所在哪裡。',
        hints: [{ jp: '避難場所[ひなんばしょ]', zh: '避難場所' }, { jp: '一番[いちばん]/近[ちか]い', zh: '最近的' }],
        must: [['避難', 'ひなん'], ['どこ', '場所', 'ばしょ', 'どちら']],
        options: [
          { jp: 'わかりました。/一番[いちばん]/近[ちか]い/避難場所[ひなんばしょ]は/どこですか。', zh: '知道了。最近的避難場所在哪裡？', verdict: 'natural', why: '先回應，再問下一步。' },
          { jp: '避難[ひなん]、/どこ？', zh: '避難，哪裡？', verdict: 'awkward', why: '關鍵字對了就會有人帶你去。', tag: 'register', reply: { jp: '近[ちか]くの/小学校[しょうがっこう]です。/ご案内[あんない]します。', zh: '附近的小學。我帶您去。' } },
          { jp: '一回[いっかい]だけですか。', zh: '只要一次嗎？', verdict: 'misread', why: '一階（一樓）和一回（一次）都念いっかい。後面接のロビーに，所以是樓層。', tag: 'kanji-trap', reply: { jp: '一階[いっかい]、/下[した]の/ロビーです！', zh: '是一樓，下面的大廳！' } },
        ],
      },
    ],
    ending: { speaker: '工作人員', jp: '近[ちか]くの/小学校[しょうがっこう]です。/スタッフが/ご案内[あんない]しますので、/ご安心[あんしん]ください。', zh: '在附近的小學。會有工作人員帶路，請放心。' },
  },
];

// ═══════════════════════════════════════════════════════════
// 四、動漫語氣 → 課本形 → 旅行說法。台詞皆為原創，不取自任何作品
// ═══════════════════════════════════════════════════════════
export const animeLines: AnimeLine[] = [
  { id: 'a01', zh: '肚子餓了，給我東西吃！', anime: { jp: '腹[はら]/減[へ]った！/何[なん]か/食[く]わせろ！', level: 1 }, textbook: { jp: 'お腹[なか]が/空[す]きました。/何[なに]か/食[た]べさせてください。', level: 3 }, travel: { jp: 'この/近[ちか]くに/何[なに]か/食[た]べられる/ところは/ありますか。', level: 4 }, note_zh: '食う 是食べる 的粗口語，〜せろ 是「叫人讓我做」的命令。對陌生人說，等於在勒索。' },
  { id: 'a02', zh: '喂，廁所在哪？', anime: { jp: 'おい、/トイレ/どこだ？', level: 1 }, textbook: { jp: 'トイレは/どこですか。', level: 3 }, travel: { jp: 'すみません、/お手洗[てあら]いは/どちらですか。', level: 4 }, note_zh: 'おい 改すみません，どこ 改どちら，トイレ 改お手洗い，換掉三個字，對店員也說得出口。' },
  { id: 'a03', zh: '等我一下啦！', anime: { jp: 'ちょっと/待[ま]ってくれよ！', level: 2 }, textbook: { jp: '少[すこ]し/待[ま]ってください。', level: 3 }, travel: { jp: 'すみません、/少[すこ]し/待[ま]っていただけますか。', level: 4 }, note_zh: 'くれよ 是跟朋友討。對外人用〜ていただけますか。' },
  { id: 'a04', zh: '真的得救了，謝啦！', anime: { jp: 'マジで/助[たす]かった！/サンキュー！', level: 2 }, textbook: { jp: '本当[ほんとう]に/助[たす]かりました。/ありがとうございます。', level: 3 }, travel: { jp: '助[たす]けていただいて、/本当[ほんとう]に/ありがとうございました。', level: 5 }, note_zh: '事情已經結束，用ありがとうございました（過去式）。' },
  { id: 'a05', zh: '這個多少錢？', anime: { jp: 'これ、/いくらすんの？', level: 2 }, textbook: { jp: 'これは/いくらですか。', level: 3 }, travel: { jp: 'すみません、/こちらは/おいくらですか。', level: 4 }, note_zh: 'すんの＝するの。店裡把これ 說成こちら，更得體。' },
  { id: 'a06', zh: '有位子嗎？', anime: { jp: '席[せき]、/空[あ]いてる？', level: 2 }, textbook: { jp: '席[せき]は/空[あ]いていますか。', level: 3 }, travel: { jp: '一人[ひとり]なんですが、/席[せき]は/空[あ]いていますか。', level: 4 }, note_zh: '獨旅先報人數，店員才好安排吧台位。空いてる＝空いている。' },
  { id: 'a07', zh: '我不吃肉。', anime: { jp: '俺[おれ]、/肉[にく]/食[く]えねえんだ。', level: 1 }, textbook: { jp: '私[わたし]は/肉[にく]が/食[た]べられません。', level: 3 }, travel: { jp: '肉[にく]が/食[た]べられないんですが、/肉[にく]なしの/料理[りょうり]は/ありますか。', level: 4 }, note_zh: '旅行時別停在「我不能吃」，要接著問有沒有替代。' },
  { id: 'a08', zh: '慘了，走錯路了！', anime: { jp: 'やっべ、/道[みち]/間違[まちが]えた！', level: 2 }, textbook: { jp: '道[みち]を/間違[まちが]えてしまいました。', level: 3 }, travel: { jp: 'すみません、/道[みち]を/間違[まちが]えてしまったみたいなんですが…。', level: 4 }, note_zh: '停在〜んですが…，對方就會主動問你要去哪。' },
  { id: 'a09', zh: '我吃不下了！', anime: { jp: 'もう/食[く]えねえ！', level: 1 }, textbook: { jp: 'もう/食[た]べられません。', level: 3 }, travel: { jp: 'もう/お腹[なか]が/いっぱいです。/ごちそうさまでした。', level: 4 }, note_zh: '對店家說「吃不下」有點可惜，說「很飽了，謝謝招待」最好聽。' },
  { id: 'a10', zh: '可以拍照嗎？', anime: { jp: '写真[しゃしん]/撮[と]っていい？', level: 2 }, textbook: { jp: '写真[しゃしん]を/撮[と]ってもいいですか。', level: 3 }, travel: { jp: 'すみません、/写真[しゃしん]を/撮[と]っても/よろしいですか。', level: 5 }, note_zh: '課本那句就已經夠禮貌。拍到店員或別的客人時，用よろしいですか 更周到。' },
  { id: 'a11', zh: '別碰！', anime: { jp: '触[さわ]んな！', level: 1 }, textbook: { jp: '触[さわ]らないでください。', level: 3 }, travel: { jp: 'すみません、/それには/触[さわ]らないでいただけますか。', level: 4 }, note_zh: '触んな＝触るな（る 變ん）。禁止形只能對很熟的人用。' },
  { id: 'a12', zh: '聽不到啦，再說一次！', anime: { jp: '聞[き]こえねえよ、/もう一回[いっかい]/言[い]って！', level: 1 }, textbook: { jp: '聞[き]こえません。/もう一度[いちど]/言[い]ってください。', level: 3 }, travel: { jp: 'すみません、/もう一度[いちど]/ゆっくり/言[い]っていただけますか。', level: 4 }, note_zh: '旅行最重要的一句。加上ゆっくり，對方就會放慢。' },
  { id: 'a13', zh: '我哪知道。', anime: { jp: '知[し]らねえよ。', level: 1 }, textbook: { jp: '知[し]りません。', level: 3 }, travel: { jp: 'すみません、/ちょっと/わかりません。', level: 4 }, note_zh: '知りません 聽起來像「不關我的事」。被問路時說わかりません。' },
  { id: 'a14', zh: '不行，絕對不行！', anime: { jp: '無理[むり]、/絶対[ぜったい]/無理[むり]！', level: 2 }, textbook: { jp: 'できません。', level: 3 }, travel: { jp: 'すみません、/それは/ちょっと/難[むずか]しいです。', level: 4 }, note_zh: '日本人說ちょっと難しいです，幾乎就等於「不行」。' },
  { id: 'a15', zh: '快一點啦！', anime: { jp: '早[はや]くしろよ！', level: 1 }, textbook: { jp: '早[はや]くしてください。', level: 3 }, travel: { jp: 'すみません、/少[すこ]し/急[いそ]いでいるんですが…。', level: 4 }, note_zh: '早くしてください 文法正確，但還是在催人。說「我在趕時間」對方就懂了。' },
  { id: 'a16', zh: '行李我放這裡喔。', anime: { jp: '荷物[にもつ]、/ここに/置[お]いとくぞ。', level: 2 }, textbook: { jp: '荷物[にもつ]を/ここに/置[お]いておきます。', level: 3 }, travel: { jp: '荷物[にもつ]を/ここに/置[お]いておいても/いいですか。', level: 4 }, note_zh: '置いとく＝置いておく。在店裡先問一聲再放。' },
  { id: 'a17', zh: '好冷，把窗戶關上！', anime: { jp: '寒[さむ]っ！/窓[まど]/閉[し]めろ！', level: 1 }, textbook: { jp: '寒[さむ]いです。/窓[まど]を/閉[し]めてください。', level: 3 }, travel: { jp: 'すみません、/窓[まど]を/閉[し]めてもらえますか。', level: 4 }, note_zh: '寒っ＝寒い，い形容詞去い 加っ 是脫口而出的感嘆。' },
  { id: 'a18', zh: '錢包掉了！', anime: { jp: '財布[さいふ]、/落[お]としちまった！', level: 1 }, textbook: { jp: '財布[さいふ]を/落[お]としてしまいました。', level: 3 }, travel: { jp: '財布[さいふ]を/落[お]としてしまったんですが、/届[とど]いていませんか。', level: 4 }, note_zh: 'ちまう 是てしまう 的粗口語，比ちゃう 更豪邁。' },
  { id: 'a19', zh: '你推薦什麼，說來聽聽。', anime: { jp: 'お前[まえ]の/おすすめ、/教[おし]えろよ。', level: 1 }, textbook: { jp: 'おすすめを/教[おし]えてください。', level: 3 }, travel: { jp: 'おすすめは/何[なん]ですか。', level: 4 }, note_zh: 'お前 在現實中很失禮。日文直接省略「你」就好。' },
  { id: 'a20', zh: '不能刷卡喔？', anime: { jp: 'カード/使[つか]えねえの？', level: 1 }, textbook: { jp: 'カードは/使[つか]えませんか。', level: 3 }, travel: { jp: 'すみません、/カードで/払[はら]えますか。', level: 4 }, note_zh: '用否定問句像在抱怨。直接問「可以用卡付嗎」比較好。' },
  { id: 'a21', zh: '吵死了，安靜點！', anime: { jp: 'うるせえ、/静[しず]かにしろ！', level: 1 }, textbook: { jp: '静[しず]かにしてください。', level: 3 }, travel: { jp: 'すみません、/隣[となり]の/部屋[へや]が/少[すこ]し/うるさくて、/眠[ねむ]れないんですが…。', level: 4 }, note_zh: '別自己去敲隔壁的門，打給櫃檯說這句。うるせえ＝うるさい。' },
  { id: 'a22', zh: '就說了不要！', anime: { jp: '要[い]らねえって/言[い]ってんだろ！', level: 1 }, textbook: { jp: '要[い]りません。', level: 3 }, travel: { jp: '大丈夫[だいじょうぶ]です。/ありがとうございます。', level: 4 }, note_zh: '拒絕推銷也用大丈夫です，加一句謝謝就很得體。' },
  { id: 'a23', zh: '那我走啦，下次再來！', anime: { jp: 'じゃあな、/また/来[く]るぜ！', level: 2 }, textbook: { jp: 'では、/また/来[き]ます。', level: 3 }, travel: { jp: 'お世話[せわ]に/なりました。/また/来[き]ます。', level: 4 }, note_zh: '退房時說お世話になりました，櫃檯會很開心。' },
  { id: 'a24', zh: '誰來救救我！', anime: { jp: '誰[だれ]か/助[たす]けてくれ！', level: 2 }, textbook: { jp: '誰[だれ]か/助[たす]けてください。', level: 3 }, travel: { jp: 'すみません、/手[て]を/貸[か]していただけませんか。', level: 4 }, note_zh: '真的有危險時，大喊「助けて！」就好，不必顧禮貌。' },
];

export const seedData: SeedData = { schema: 2, cards: contextCards, blindSpots, missions, animeLines };
export default seedData;
