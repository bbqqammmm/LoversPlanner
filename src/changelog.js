// 更新通知（v0.13.30，使用者要求）：更新後打開大視窗，最上面有一張「更新了什麼」的卡片，魔術棒選單上有 NEW。
// 按「知道了」記下看過的版本（settings.ui.seenVersion），下次有新版本才再出現。
// 只有 notes 裡寫了東西的版本才算「有消息」；只修小錯、使用者感覺不到的版本不寫，就不會跳通知。
// 用使用者看得懂的話寫，不寫程式術語。新的放最前面。

import { getSettings, saveSettings } from './settings.js';
import { currentLocale } from './i18n.js';
import { VERSION } from './version.js';

export const CHANGES = [
    {
        v: '0.13.82',
        fix: {
            'zh-TW': ['🏮 修真模式讀得到變數卡的日期了：有些卡（例如合歡宗 10.0）的狀態欄是照變數畫的，訊息裡沒有字，日期、時辰、地點以前只能靠模型猜。現在直接讀那一層的變數；已經摘要好的樓層，打開聊天就會自動改成正確的日期（不呼叫模型；你自己寫過的摘要不動）。', '🏮 任務分頁認得一行寫完的 [新任务]，也會讀變數裡進行中的任務。', '📅 故事日期寫成「二十一」到「二十九」時，不再被記成二十日；月份名稱繁簡不同（卡寫「兰月」、曆法設「蘭月」）也對得上。'],
            'zh-CN': ['🏮 修真模式读得到变量卡的日期了：有些卡（例如合欢宗 10.0）的状态栏是照变量画的，消息里没有字，日期、时辰、地点以前只能靠模型猜。现在直接读那一层的变量；已经摘要好的楼层，打开聊天就会自动改成正确的日期（不调用模型；你自己写过的摘要不动）。', '🏮 任务分页认得一行写完的 [新任务]，也会读变量里进行中的任务。', '📅 故事日期写成「二十一」到「二十九」时，不再被记成二十日；月份名称繁简不同（卡写「蘭月」、历法设「兰月」）也对得上。'],
            en: ['🏮 Xianxia mode can read dates from variable-driven cards: some cards draw the status bar from variables and write nothing in the message, so date, double-hour and place used to be guessed. They are now read from each floor’s variables, and floors already summarised are corrected when you open the chat (no model calls; summaries you wrote yourself are left alone).', '🏮 The Quests tab understands one-line [新任务] blocks and reads ongoing quests from the variables.', '📅 Story dates written 二十一 to 二十九 are no longer recorded as the 20th, and month names match across Traditional and Simplified Chinese.'],
        },
    },
    {
        v: '0.13.81',
        new: {
            'zh-TW': ['展開約定或待辦卡片即可選「永久刪除」。已打破的約定和已完成的項目也適用。核對標題後再確認，或按「取消」保留記事。'],
            'zh-CN': ['展开约定或待办卡片即可选「永久删除」。已打破的约定和已完成的项目也适用。核对标题后再确认，或按「取消」保留记事。'],
            en: ['Expand a promise or to-do and choose “Delete for good”, including for broken promises and completed entries. Check the title, then confirm or cancel to keep the entry.'],
        },
    },
    {
        v: '0.13.80',
        new: {
            'zh-TW': ['📅 曆法模板（設定 › 行事曆最上面）：一張卡的曆法和修真模式設好後，取個名字存成模板；換別的卡、或同一張卡出了新版本，選一下就套上，不用再打一次年份、月份。另外內建一套「仙俠・月份別稱」（端月、杏月…臘月，每月 30 天）。'],
            'zh-CN': ['📅 历法模板（设置 › 行事历最上面）：一张卡的历法和修真模式设好后，取个名字存成模板；换别的卡、或同一张卡出了新版本，选一下就套上，不用再打一次年份、月份。另外内置一套「仙侠・月份别称」（端月、杏月…腊月，每月 30 天）。'],
            en: ['📅 Calendar templates (Settings › Calendar, at the top): once a character’s calendar and xianxia mode are set, save them under a name; on another card, or a new version of the same card, pick the template to apply it. A built-in “Xianxia · named months” template (12 months of 30 days) is included.'],
        },
    },
    {
        v: '0.13.79',
        fix: {
            'zh-TW': ['📜 你的人物卡上，從面板讀的靈根、名分只留名稱（「《水（天靈根）｜極品靈根修煉 ×2；…》」→「水（天靈根）」），不再整段說明蓋在卡上；完整的在任務分頁的面板裡。'],
            'zh-CN': ['📜 你的人物卡上，从面板读的灵根、名分只留名称（「《水（天灵根）｜极品灵根修炼 ×2；…》」→「水（天灵根）」），不再整段说明盖在卡上；完整的在任务分页的面板里。'],
            en: ['📜 On your own character card, the spiritual root and standing read from the panel keep just the name, not the whole 《name｜description》 text; the full text is in the panel on the Quests tab.'],
        },
    },
    {
        v: '0.13.78',
        new: {
            'zh-TW': ['🏮 任務分頁：已結算的照主線、支線、宗門差事分組，點標題開合（收著時看得到最近幾個）。', '📜 面板和 📈 數值走勢：任務分頁最上面是最新的面板（氣血、靈力這種有小長條）；氣血、靈力、靈石、名聲…有變就記，畫成小走勢線，點開看每一次變了多少；境界突破這類文字的變化也列出來。', '👤 人物多了境界、靈根、宗門／名分（修真模式才有），蓋成人物卡上的小印章；你自己的直接照面板（標 📜）。', '🦆 修真模式的說法：物件→行囊、行事曆→黃曆、回憶錄→前塵、日記→手札、時間→時辰；日子寫「桃月初二」。'],
            'zh-CN': ['🏮 任务分页：已结算的照主线、支线、宗门差事分组，点标题开合（收着时看得到最近几个）。', '📜 面板和 📈 数值走势：任务分页最上面是最新的面板（气血、灵力这种有小长条）；气血、灵力、灵石、名声…有变就记，画成小走势线，点开看每一次变了多少；境界突破这类文字的变化也列出来。', '👤 人物多了境界、灵根、宗门／名分（修真模式才有），盖成人物卡上的小印章；你自己的直接照面板（标 📜）。', '🦆 修真模式的说法：物件→行囊、行事历→黄历、回忆录→前尘、日记→手札、时间→时辰；日子写「桃月初二」。'],
            en: ['🏮 Quests tab: settled quests are grouped by main / side / sect duty, folding like the summary tab (recent ones show while folded).', '📜 Panel and 📈 stats: the latest panel sits at the top (HP and qi get little bars); numbers like HP, qi, spirit stones and reputation are recorded whenever they change, drawn as a sparkline, with each change listed; text changes such as a realm breakthrough are listed too.', '👤 Characters get realm, spiritual root and sect / standing (xianxia mode only) as stamps on the card; yours come straight from the panel (marked 📜).', '🦆 Xianxia wording in Chinese: pack, almanac, past, journal, double-hour; days written as 初二.'],
        },
    },
    {
        v: '0.13.77',
        new: {
            'zh-TW': ['🏮 修真模式（設定 › 行事曆，跟著角色卡）：日期、時辰、地點直接讀回覆裡的狀態欄，不再讓模型猜錯；時間用十二時辰記。屬性面板、新任務、任務結算、成就不送去摘要，另外記在新的「任務」分頁（進行中的任務和還剩幾天、結算的評價和獎勵、成就），只給你看，不會送給角色。', '📅 年份讀得懂「三七二一年」「三千七百二十一年」這種寫法；自訂曆法的「年份怎麼寫」可以用 {Y} 寫成中文數字（例如「天衍曆{Y}年」）。'],
            'zh-CN': ['🏮 修真模式（设置 › 行事历，跟着角色卡）：日期、时辰、地点直接读回复里的状态栏，不再让模型猜错；时间用十二时辰记。属性面板、新任务、任务结算、成就不发去摘要，另外记在新的「任务」分页（进行中的任务和还剩几天、结算的评价和奖励、成就），只给你看，不会发给角色。', '📅 年份读得懂「三七二一年」「三千七百二十一年」这种写法；自定义历法的「年份怎么写」可以用 {Y} 写成中文数字（例如「天衍历{Y}年」）。'],
            en: ['🏮 Xianxia mode (Settings › Calendar, per character card): date, double-hour and place are read straight from the status bar in each reply instead of being guessed; time is kept in the twelve double-hours. Stat panels, new quests, quest results and achievements stay out of summaries and go to a new Quests tab (quests in progress with days left, results with ratings and rewards, achievements) just for you, never sent to the character.', '📅 Years written digit by digit in Chinese (三七二一年) or with 千/百 are now understood; a custom calendar\'s year format can use {Y} for Chinese digits.'],
        },
        fix: {
            'zh-TW': ['🧹 用方括號寫的狀態欄（[狀態欄]…[/狀態欄]）也會照「跳過狀態欄」不送去摘要。'],
            'zh-CN': ['🧹 用方括号写的状态栏（[状态栏]…[/状态栏]）也会照「跳过状态栏」不发去摘要。'],
            en: ['🧹 Status bars written with square brackets ([status]…[/status]) are now skipped from summaries too, like the angle-bracket ones.'],
        },
    },
    {
        v: '0.13.76',
        fix: {
            'zh-TW': ['📶 向量偶爾連不上（手機切 App、訊號抖一下、對方太擠）時，會等一下自動再試一次，還是不行才這一回改用關鍵詞，不會一抖就看到「向量出錯」。'],
            'zh-CN': ['📶 向量偶尔连不上（手机切 App、信号抖一下、对方太挤）时，会等一下自动再试一次，还是不行才这一回改用关键词，不会一抖就看到「向量出错」。'],
            en: ['📶 When vectors occasionally fail to connect (switching apps, a network blip, the service being busy), the plugin waits a moment and tries once more; only if that also fails does that turn fall back to keywords.'],
        },
    },
    {
        v: '0.13.75',
        fix: {
            'zh-TW': ['🎯 向量找回再調準（用真的 bge-m3 實測過）：拿來比的改成「上一層的摘要＋你最新輸入的全文」，一層幾千字、長長的小劇場指令也看得到全部，不只看結尾；要明顯比其他段像才送，「第一次做的事」這種沒有相關舊事的回合，就一段都不送。上一版的「重排」拿掉了：實測它認不出聊天的一句話在說哪件往事，反而漏掉大半，不用另外設定。'],
            'zh-CN': ['🎯 向量找回再调准（用真的 bge-m3 实测过）：拿来比的改成「上一层的摘要＋你最新输入的全文」，一层几千字、长长的小剧场指令也看得到全部，不只看结尾；要明显比其他段像才发送，「第一次做的事」这种没有相关旧事的回合，就一段都不发。上一版的「重排」拿掉了：实测它认不出聊天的一句话在说哪件往事，反而漏掉大半，不用另外设置。'],
            en: ['🎯 Vector recall tuned further (measured with the real bge-m3): matching now uses the previous floor\'s summary plus your full latest input, so long floors and long side-scene prompts count in full, not just their endings; a memory must stand out clearly from the rest to be sent, so turns with nothing related (something happening for the first time) send nothing. The rerank step from the last version is gone: in testing it could not tell which past event a chat line refers to and missed most of them. Nothing to set up.'],
        },
    },
    {
        v: '0.13.74',
        new: {
            'zh-TW': ['🎯 向量找回更準：加了「重排」（硅基流動的 bge-reranker-v2-m3，免費，用向量的同一把 Key），向量最像的幾段再逐條認真打分，真的相關才送；這回沒有相關的舊事（例如第一次做的事），就一段都不送，不再硬湊幾條只是有點像的。比對時只看你剛說的話和上一則回覆的結尾，也不再被到處都是的主角名字干擾。設定 › 只送相關的＋回憶召回 可以關掉或調門檻。'],
            'zh-CN': ['🎯 向量找回更准：加了「重排」（硅基流动的 bge-reranker-v2-m3，免费，用向量的同一把 Key），向量最像的几段再逐条认真打分，真的相关才发送；这回没有相关的旧事（例如第一次做的事），就一段都不发，不再硬凑几条只是有点像的。比对时只看你刚说的话和上一则回复的结尾，也不再被到处都是的主角名字干扰。设置 › 只发送相关的＋回忆召回 可以关掉或调门槛。'],
            en: ['🎯 More accurate vector recall: a rerank step (bge-reranker-v2-m3 on SiliconFlow, free, same key as vectors) scores the closest candidates one by one and only sends what is really related; when nothing old is related (say, something happening for the first time), nothing is sent instead of a few vaguely similar ones. Matching now looks at what you just said plus the end of the last reply, and is no longer thrown off by the leads\' names appearing everywhere. Turn it off or adjust the threshold in Settings › Send only what\'s related.'],
        },
    },
    {
        v: '0.13.73',
        new: {
            'zh-TW': ['👤 人物卡換了新排版：上面是頭像和身份、年齡、生日的小印章，關係做成一顆一顆的；「現在」的狀態和衣著放在最上面的框裡；喜歡、不喜歡變成小標籤；經歷有好幾段的畫成時間線；備註是一張小便條。跟著手帳主題和酒館主題換顏色。', '🎂 生日倒數（照故事裡的日期，當天會說「今天生日！」）、🤝 哪天在哪裡第一次出場・認識第幾天、💌 和他有關的約定、物件、回憶（點了直接跳過去）、🖼️ user 和 char 用酒館裡的頭像。不想要的可以在設定裡各自關掉。'],
            'zh-CN': ['👤 人物卡换了新排版：上面是头像和身份、年龄、生日的小印章，关系做成一颗一颗的；「现在」的状态和衣着放在最上面的框里；喜欢、不喜欢变成小标签；经历有好几段的画成时间线；备注是一张小便条。跟着手帐主题和酒馆主题换颜色。', '🎂 生日倒数（照故事里的日期，当天会说「今天生日！」）、🤝 哪天在哪里第一次出场・认识第几天、💌 和他有关的约定、物件、回忆（点了直接跳过去）、🖼️ user 和 char 用酒馆里的头像。不想要的可以在设置里各自关掉。'],
            en: ['👤 New character card layout: an avatar with little stamps for identity, age and birthday; relationships as pills; current status and outfit in a box at the top; likes and dislikes as tags; multi-step history drawn as a timeline; notes as a sticky note. Colours follow both the planner themes and your tavern theme.', '🎂 Birthday countdown (by story date, "Birthday today!" on the day), 🤝 where and when they first appeared and how many days since, 💌 related promises, items and memories (tap to jump there), 🖼️ tavern avatars for user and char. Each can be turned off in Settings.'],
        },
        fix: {
            'zh-TW': ['🌐 大世界、系統那種沒有固定角色的卡：以前會把名字對得上卡名的人物（例如「系統」）自動標成 char。人物區塊多了「🌐 系統卡」開關，打開時不自動標 char（手動設定照樣可以），「從人設填寫」也只填你自己那份；系統本身照樣可以記成人物。卡名裡有「系統、旁白、世界…」會自動打開，猜錯了按一下關掉。'],
            'zh-CN': ['🌐 大世界、系统那种没有固定角色的卡：以前会把名字对得上卡名的人物（例如「系统」）自动标成 char。人物区块多了「🌐 系统卡」开关，打开时不自动标 char（手动设定照样可以），「从人设填写」也只填你自己那份；系统本身照样可以记成人物。卡名里有「系统、旁白、世界…」会自动打开，猜错了点一下关掉。'],
            en: ['🌐 Open-world / system cards with no fixed character: characters whose name matched the card name (such as "System") used to be marked as char automatically. The characters section now has a "🌐 System card" switch; when on, nothing is marked as char automatically (you can still set it by hand) and "Fill from card" only fills your own persona. The system itself can still be recorded as a character. It turns on by itself when the card name contains words like "system", "narrator" or "world"; press it to turn it off if the guess is wrong.'],
        },
    },
    {
        v: '0.13.72',
        fix: {
            'zh-TW': ['🖼️ 用智繪姬這類生圖插件的：畫完圖它會把圖插回正文，摘要就一直顯示「過期」。現在插進來的圖、多出來的空行都不算改過原文；之前因為這樣變成過期的，更新後會自己恢復正常。'],
            'zh-CN': ['🖼️ 用智绘姬这类生图插件的：画完图它会把图插回正文，摘要就一直显示「过期」。现在插进来的图、多出来的空行都不算改过原文；之前因为这样变成过期的，更新后会自己恢复正常。'],
            en: ['🖼️ With image plugins that insert their pictures back into the reply (such as Chatu8), summaries kept showing as outdated. Inserted pictures and extra blank lines no longer count as edits; floors marked outdated for this reason go back to normal after updating.'],
        },
    },
    {
        v: '0.13.71',
        fix: {
            'zh-TW': ['📝 主模型順手寫：改成等整則回覆都寫完（正文、狀態欄、選項、小劇場這些卡或預設要的部分）才在最後附上紀錄，不會再把後面的模組擠掉；紀錄也只記正文的劇情。'],
            'zh-CN': ['📝 主模型顺手写：改成等整则回复都写完（正文、状态栏、选项、小剧场这些卡或预设要的部分）才在最后附上记录，不会再把后面的模块挤掉；记录也只记正文的剧情。'],
            en: ['📝 Inline record by the main model: it is now written only after the whole reply is done (story plus any status panels, options or side scenes the card or preset asks for), so those parts are no longer pushed out; the record covers only the story.'],
        },
    },
    {
        v: '0.13.70',
        new: {
            'zh-TW': ['🏨 客人簿接上行事曆：客人哪天入住、哪天退房，照那一層故事裡的日期自動記下（不用模型另外回報），月曆上標 🏨，點那天看得到誰入住、誰退房；客人簿顯示「寒雪月3日 → 寒雪月5日・2 晚」「住了幾晚」。換了曆法的話，入住、退房這些欄位模型也會照故事的曆法寫。'],
            'zh-CN': ['🏨 客人簿接上行事历：客人哪天入住、哪天退房，照那一层故事里的日期自动记下（不用模型另外回报），月历上标 🏨，点那天看得到谁入住、谁退房；客人簿显示「寒雪月3日 → 寒雪月5日・2 晚」「住了几晚」。换了历法的话，入住、退房这些字段模型也会照故事的历法写。'],
            en: ['🏨 The guest book is linked to the calendar: check-in and check-out days are taken from the story date of those floors (no extra work for the model), marked 🏨 on the calendar, and listed when you tap the day; guest cards show the dates and how many nights they stayed. With a story calendar, the model also writes check-in/check-out fields in that calendar.'],
        },
    },
    {
        v: '0.13.69',
        fix: {
            'zh-TW': ['📅 換了曆法之後不再出現西曆：摘要上的日期照故事的寫法顯示；換曆法之前摘要的那幾層（記的是西曆日期）先不算，行事曆不會再跳到很奇怪的年份，上方會提示「🔁 重做這幾層」，按了就照新曆法重記；模型寫成西曆日期的也不收。'],
            'zh-CN': ['📅 换了历法之后不再出现公历：摘要上的日期照故事的写法显示；换历法之前摘要的那几层（记的是公历日期）先不算，行事历不会再跳到很奇怪的年份，上方会提示「🔁 重做这几层」，按了就照新历法重记；模型写成公历日期的也不收。'],
            en: ['📅 No more Gregorian dates after switching calendars: dates on summaries use the story\'s format; floors summarized before the switch (with Gregorian dates) are ignored for now so the calendar no longer jumps to strange years, and a "🔁 Redo these floors" button re-records them in the new calendar; Gregorian dates written by the model are not accepted.'],
        },
    },
    {
        v: '0.13.68',
        new: {
            'zh-TW': ['📅 行事曆可以換曆法了（設定 › 行事曆 › 曆法，跟著角色卡）：中式照真的農曆（正月到臘月、初一到三十、大小月和閏月，可以填年號）、中式每月固定 30 天、自訂（自己填月份名稱和每月幾天，例如「晨露月、烈陽月、落葉月、寒雪月，每月 30 天」）、只記第幾天。模型會照這個曆法記日期，月曆、紀念日、約定的日子、送給角色的「今天是…」都照故事的寫法顯示。'],
            'zh-CN': ['📅 行事历可以换历法了（设置 › 行事历 › 历法，跟着角色卡）：中式照真的农历（正月到腊月、初一到三十、大小月和闰月，可以填年号）、中式每月固定 30 天、自定义（自己填月份名称和每月几天，例如「晨露月、烈阳月、落叶月、寒雪月，每月 30 天」）、只记第几天。模型会照这个历法记日期，月历、纪念日、约定的日子、送给角色的「今天是…」都照故事的写法显示。'],
            en: ['📅 The calendar can use other calendars (Settings › Calendar › Calendar, per character): the real Chinese lunar calendar (with an era name, short/long and leap months), Chinese-style months of 30 days, a custom calendar (your own month names and days per month, e.g. four months of 30 days), or a simple day count. The model records dates in that calendar, and the calendar, anniversaries, promise dates and the "today is…" line for the character all use the story\'s own way of writing dates.'],
        },
    },
    {
        v: '0.13.67',
        new: {
            'zh-TW': ['✍️ 新的摘要模式「主模型順手寫」（設定 › 摘要 › 預設模式）：讓聊天的模型寫完正文後，順手在最後附上這一層的紀錄，戀人手帳收下後會從正文拿掉。不用另外呼叫模型，最省錢也最快。回覆會長一點；模型沒寫或寫壞時會跳通知，按「📝 另外摘要」就照原本的方式補上。章、卷的壓縮和日記照舊另外呼叫。'],
            'zh-CN': ['✍️ 新的摘要模式「主模型顺手写」（设置 › 摘要 › 默认模式）：让聊天的模型写完正文后，顺手在最后附上这一层的记录，恋人手账收下后会从正文拿掉。不用另外调用模型，最省钱也最快。回复会长一点；模型没写或写坏时会弹通知，按「📝 另外摘要」就照原本的方式补上。章、卷的压缩和日记照旧另外调用。'],
            en: ['✍️ New summary mode "Written by the main model" (Settings › Summary › Default mode): the chat model appends this turn\'s record after its reply, and Lover\'s Planner takes it and removes it from the text. No extra model call, so it is the cheapest and fastest. Replies get a little longer; if the model forgets or writes it wrong, a notice lets you press "📝 Summarize separately" to fill it in the usual way. Chapter/volume compression and diaries still use separate calls.'],
        },
    },
    {
        v: '0.13.66',
        new: {
            'zh-TW': ['💕 親熱改成看「完成」才算一次：開始了先記「親熱中」，男方高潮了才算一次（一層裡兩次就算兩次），沒高潮就結束的留一筆「親熱過（沒完成）」不算次數。一天可以好幾場。還在進行中時，會跟角色說「現在正在親熱」，接著寫比較不會斷。更新之前記的照舊算法不動。'],
            'zh-CN': ['💕 亲热改成看「完成」才算一次：开始了先记「亲热中」，男方高潮了才算一次（一层里两次就算两次），没高潮就结束的留一笔「亲热过（没完成）」不算次数。一天可以好几场。还在进行中时，会跟角色说「现在正在亲热」，接着写比较不会断。更新之前记的照旧算法不动。'],
            en: ['💕 Intimacy now counts when it is finished: a scene starts as "being intimate", counts once each time the man climaxes (twice in one floor counts twice), and one that ends without it stays as "intimate (not finished)" without counting. Several scenes a day are fine. While one is still going, the character is told so it can carry on. Records from before the update keep the old counting.'],
        },
    },
    {
        v: '0.13.65',
        fix: {
            'zh-TW': ['💕 行事曆的親熱次數：同一場分好幾層寫，以前每一層都算一次（八層記成八次）。現在連續幾層、同一天的算成同一場；中間隔了一層、或換了一天才算新的一場。以前記的也會自動重算，點開那一天會看到「第 a–b 樓（N 層算一場）」。'],
            'zh-CN': ['💕 行事历的亲热次数：同一场分好几层写，以前每一层都算一次（八层记成八次）。现在连续几层、同一天的算成同一场；中间隔了一层、或换了一天才算新的一场。以前记的也会自动重算，点开那一天会看到「第 a–b 楼（N 层算一场）」。'],
            en: ['💕 Intimacy count in the calendar: one scene written over several floors used to count once per floor (eight floors, eight times). Consecutive floors on the same day now count as one scene; a floor in between without it, or a new day, starts a new one. Earlier records are recounted automatically, and the day shows "floors a–b (N floors, one scene)".'],
        },
    },
    {
        v: '0.13.64',
        new: {
            'zh-TW': ['🏨 客人簿可以匯出／匯入欄位：改好的欄位按「📤 匯出欄位」複製成一段文字，貼給朋友；朋友按「📥 匯入欄位」貼上就有一樣的欄位（只有欄位，不帶客人資料，她原本的欄位也不會動）。'],
            'zh-CN': ['🏨 客人簿可以导出／导入字段：改好的字段按「📤 导出字段」复制成一段文字，贴给朋友；朋友按「📥 导入字段」贴上就有一样的字段（只有字段，不带客人资料，她原本的字段也不会动）。'],
            en: ['🏨 Guest book fields can be exported and imported: "📤 Export fields" copies them as text to send to a friend, who pastes it into "📥 Import fields" (fields only, no guest data; their existing fields stay as they are).'],
        },
    },
    {
        v: '0.13.63',
        new: {
            'zh-TW': [
                '🏨 客人簿：玩經營類的卡（開酒館、開店…）時，上門的客人一人一條，住哪、點了什麼、付了多少、欠多少都自動記下來。客人走了放在「已離開」，再來時接回同一條、記得上次來的經過。欄位可以自己加、改名、排順序。每個聊天自己開：設定 › 記錄項目 › 客人簿。',
            ],
            'zh-CN': [
                '🏨 客人簿：玩经营类的卡（开酒馆、开店…）时，上门的客人一人一条，住哪、点了什么、付了多少、欠多少都自动记下来。客人走了放在「已离开」，再来时接回同一条、记得上次来的经过。字段可以自己加、改名、排顺序。每个聊天自己开：设置 › 记录项目 › 客人簿。',
            ],
            en: [
                '🏨 Guest book: for management cards (running a tavern, a shop…), each guest gets an entry with where they stay, what they ordered, paid and still owe, recorded automatically. Guests who leave move to "Left"; when they come back the same entry reopens with their earlier visits. Add, rename and reorder the fields yourself. Turn it on per chat: Settings › What to record › Guest book.',
            ],
        },
    },
    {
        v: '0.13.62',
        fix: {
            'zh-TW': [
                '錯誤報告裡的「TypeError — Load failed」：回覆傳到一半連線斷了（iPhone 上切到別的 App、鎖螢幕、網路不穩常見）。以前直接失敗，現在會等 App 回到前景、隔兩秒自動再試一次，錯誤也改成看得懂的「連線中斷」。',
            ],
            'zh-CN': [
                '错误报告里的「TypeError — Load failed」：回复传到一半连接断了（iPhone 上切到别的 App、锁屏、网络不稳常见）。以前直接失败，现在会等 App 回到前台、隔两秒自动再试一次，错误也改成看得懂的「连接中断」。',
            ],
            en: [
                '"TypeError — Load failed" in error reports: the connection dropped while the reply was arriving (common on iPhone when switching apps, locking the screen or on a shaky network). It used to fail right away; now it waits until the app is back in front and retries once after two seconds, and the error reads "connection dropped".',
            ],
        },
    },
    {
        v: '0.13.61',
        new: {
            'zh-TW': [
                '🔗 對應改過名的聊天（日記分頁）：從酒館搬到 TauriTavern 等原因讓聊天改了名，日記記的舊名字就對不上（原文搜尋搜不到、重讀時當成別的聊天）。現在會列出找不到的聊天，選它現在叫什麼，或按「自動配對」比故事日期來猜。',
            ],
            'zh-CN': [
                '🔗 对应改过名的聊天（日记分页）：从酒馆搬到 TauriTavern 等原因让聊天改了名，日记记的旧名字就对不上（原文搜索搜不到、重读时当成别的聊天）。现在会列出找不到的聊天，选它现在叫什么，或按「自动配对」比故事日期来猜。',
            ],
            en: [
                '🔗 Renamed chats (Diary tab): when chats were renamed (e.g. moving to TauriTavern), the old names in the diary no longer matched, so full-text search missed them and re-reading treated them as other chats. Missing chats are now listed so you can pick their new names, or press "Auto match" to guess from the story dates.',
            ],
        },
    },
    {
        v: '0.13.60',
        fix: {
            'zh-TW': [
                'TauriTavern 的原文搜尋：日記記著的舊聊天如果已經改名、刪掉，或不在這個酒館裡，以前每回都會跳紅色的「後端錯誤：Chat not found」。現在只搜這個角色真的有的聊天，搜失敗的也不會再搜。',
            ],
            'zh-CN': [
                'TauriTavern 的原文搜索：日记记着的旧聊天如果已经改名、删掉，或不在这个酒馆里，以前每回都会跳红色的「后端错误：Chat not found」。现在只搜这个角色真的有的聊天，搜失败的也不会再搜。',
            ],
            en: [
                'TauriTavern full-text search: old chats recorded in the diary that were renamed, deleted or are not in this tavern used to raise a red "Chat not found" backend error every turn. Only chats this character actually has are searched now, and a chat that fails is not searched again.',
            ],
        },
    },
    {
        v: '0.13.59',
        new: {
            'zh-TW': [
                '🧠 調用紀錄的「最近 20 次」會寫這次用了哪個思考程度，和服務商回報的思考 token（例如「不思考・思考 0 token」），看得出思考程度有沒有生效。',
            ],
            'zh-CN': [
                '🧠 调用纪录的「最近 20 次」会写这次用了哪个思考程度，和服务商回报的思考 token（例如「不思考・思考 0 token」），看得出思考程度有没有生效。',
            ],
            en: [
                '🧠 "Last 20 calls" in the call log now shows the thinking level used and the thinking tokens the provider reported (e.g. "No thinking・thinking 0 tokens"), so you can see whether the setting works.',
            ],
        },
    },
    {
        v: '0.13.58',
        new: {
            'zh-TW': [
                '🧠 思考程度：在「設定 › 每種工作用哪一組」，每種工作（單層摘要、壓縮、補建、日記…）右邊可以選照預設／不思考／低／中／高。摘要通常不用想太多，選「不思考」或「低」會快很多。只對自訂 API 和其他組有用。',
                '每組 API 可以選思考程度用哪種參數（預設照網址自動判斷）；服務商不收的話會自動拿掉重送，生成照常。',
            ],
            'zh-CN': [
                '🧠 思考程度：在「设置 › 每种工作用哪一组」，每种工作（单层摘要、压缩、补建、日记…）右边可以选照缺省／不思考／低／中／高。摘要通常不用想太多，选「不思考」或「低」会快很多。只对自订 API 和其他组有用。',
                '每组 API 可以选思考程度用哪种参数（缺省照网址自动判断）；服务商不收的话会自动拿掉重送，生成照常。',
            ],
            en: [
                '🧠 Thinking level: in "Settings › Which API for each task", every task (summaries, compression, catch-up, diaries…) has default / no thinking / low / medium / high. Summaries rarely need much thinking, so "no thinking" or "low" is much faster. Only for the custom API and other API sets.',
                'Each API set can choose which thinking parameter to send (guessed from the URL by default); if the provider rejects it, it is removed and sent again, so generation still works.',
            ],
        },
    },
    {
        v: '0.13.57',
        fix: {
            'zh-TW': [
                '單層摘要出現「empty_length」：會先思考的模型，以前給 2000 的額度常常想完就沒了，要白等一輪再加倍重試。現在一開始就給至少 4000（只照實際用的計費）。',
                '🐞 錯誤報告裡，後來自動重試成功的（加倍額度、再試一次、改用另一組）會標「✅ 已自動重試成功」，不會再看起來像真的失敗了。',
            ],
            'zh-CN': [
                '单层摘要出现「empty_length」：会先思考的模型，以前给 2000 的额度常常想完就没了，要白等一轮再加倍重试。现在一开始就给至少 4000（只照实际用的计费）。',
                '🐞 错误报告里，后来自动重试成功的（加倍额度、再试一次、改用另一组）会标「✅ 已自动重试成功」，不会再看起来像真的失败了。',
            ],
            en: [
                '"empty_length" in single-floor summaries: models that think first often used up the old 2000-token budget and had to wait a round before the doubled retry. They now get at least 4000 from the start (you pay only for what is used).',
                '🐞 Errors that were retried automatically and then succeeded (doubled budget, another try, or the fallback API) are marked "✅ retried automatically and succeeded" in the error report.',
            ],
        },
    },
    {
        v: '0.13.56',
        new: {
            'zh-TW': [
                '🧺 找回的回憶和日記改成「總字數上限」：照相關程度放到上限（預設 1500 token）為止，短的就能多放幾段，不再固定只有 3～5 段；同一天找回了日記，那天的單層回憶就不重複送。',
                '🔎 在 TauriTavern 上會用它的原文全文搜尋幫忙找：現在的聊天和寫過日記的舊聊天都搜，摘要、日記沒寫到的細節也找得到；搜到舊聊天會找回那天的日記，找不到是哪天的送一小段原文。',
            ],
            'zh-CN': [
                '🧺 找回的回忆和日记改成「总字数上限」：照相关程度放到上限（缺省 1500 token）为止，短的就能多放几段，不再固定只有 3～5 段；同一天找回了日记，那天的单层回忆就不重复发送。',
                '🔎 在 TauriTavern 上会用它的原文全文搜索帮忙找：现在的聊天和写过日记的旧聊天都搜，摘要、日记没写到的细节也找得到；搜到旧聊天会找回那天的日记，找不到是哪天的发送一小段原文。',
            ],
            en: [
                '🧺 Recalled memories and diary now fill a total token limit (1500 by default) from most to least related, instead of a fixed 3–5 parts, so short ones leave room for more; when a day\'s diary is recalled, that day\'s single-floor memories are not repeated.',
                '🔎 On TauriTavern, its full-text search helps: this chat and the old chats your diaries came from are searched, so details missing from summaries and diaries can be found; a hit in an old chat brings back that day\'s diary, or a short excerpt when the day is unknown.',
            ],
        },
        fix: {
            'zh-TW': [
                '修正：找回的日記段落顯示的「第幾段／共幾段」有時會錯。',
            ],
            'zh-CN': [
                '修正：找回的日记段落显示的「第几段／共几段」有时会错。',
            ],
            en: [
                'Fixed: the "part N of M" of recalled diary parts was sometimes wrong.',
            ],
        },
    },
    {
        v: '0.13.55',
        fix: {
            'zh-TW': [
                '📥 在 TauriTavern 上帶日記（開新聊天、或日記分頁的「帶過來」）會用 TT 的聊天 API，只讀那個聊天的日記，不用把整個聊天檔載進來，大聊天在手機上快很多。',
            ],
            'zh-CN': [
                '📥 在 TauriTavern 上带日记（开新聊天、或日记分页的「带过来」）会用 TT 的聊天 API，只读那个聊天的日记，不用把整个聊天档载进来，大聊天在手机上快很多。',
            ],
            en: [
                '📥 On TauriTavern, bringing diaries (to a new chat, or with "Bring" in the Diary tab) uses TT\'s chat API to read only that chat\'s diary instead of loading the whole chat file, which is much faster for big chats on phones.',
            ],
        },
    },
    {
        v: '0.13.54',
        new: {
            'zh-TW': [
                '📥 日記和摘要分開帶了：開新聊天時日記一定會帶（可以在「設定 › 記憶範圍」關掉），記憶範圍的摘要選「不帶」也照樣帶。已經做了日記、不想再帶摘要的話，把摘要改成「不帶」就好。從其他聊天匯入時也多了「日記」可以勾。',
            ],
            'zh-CN': [
                '📥 日记和摘要分开带了：开新聊天时日记一定会带（可以在「设置 › 记忆范围」关掉），记忆范围的摘要选「不带」也照样带。已经做了日记、不想再带摘要的话，把摘要改成「不带」就好。从其他聊天导入时也多了「日记」可以勾。',
            ],
            en: [
                '📥 Diaries are now brought separately from summaries: new chats get the diary even when summaries are set to "Don\'t bring" (turn it off in "Settings › Memory scope"). Importing from another chat also has a "Diary" checkbox.',
            ],
        },
    },
    {
        v: '0.13.53',
        new: {
            'zh-TW': [
                '📥 日記會跟著帶到新聊天了：開同角色的新聊天時，摘要有帶的話，日記和大綱也一起複製過去（「復原」會一起拿掉）。已經開好的聊天，可以在日記分頁按「📥 從別的聊天帶日記過來」，選一個有日記的聊天帶過來；這裡已經有的日子不會被蓋掉。',
            ],
            'zh-CN': [
                '📥 日记会跟着带到新聊天了：开同角色的新聊天时，摘要有带的话，日记和大纲也一起拷贝过去（「复原」会一起拿掉）。已经开好的聊天，可以在日记分页按「📥 从别的聊天带日记过来」，选一个有日记的聊天带过来；这里已经有的日子不会被盖掉。',
            ],
            en: [
                '📥 Diaries now come along to new chats: when a new chat of the same character carries the summaries, the diary and its outline are copied too (Undo removes them). For a chat you already opened, use "📥 Bring diaries from another chat" in the Diary tab; days already there are kept.',
            ],
        },
    },
    {
        v: '0.13.52',
        new: {
            'zh-TW': [
                '🚚 搬到別的酒館（例如從 TauriTavern 搬一個角色到 SillyTavern）：「📦 一鍵備份全部聊天」的打包檔現在也帶上「即時共用」要用的資料；導入時角色卡的檔名不一樣會用名字對上，聊天被酒館改了名也認得出來，「即時共用」和日記會接回新的名字。步驟寫在「設定 › 資料管理 › 一鍵備份全部聊天 › 搬到別的酒館」。',
            ],
            'zh-CN': [
                '🚚 搬到别的酒馆（例如从 TauriTavern 搬一个角色到 SillyTavern）：「📦 一键备份全部聊天」的打包档现在也带上「即时共用」要用的数据；导入时角色卡的文件名不一样会用名字对上，聊天被酒馆改了名也认得出来，「即时共用」和日记会接回新的名字。步骤写在「设置 › 资料管理 › 一键备份全部聊天 › 搬到别的酒馆」。',
            ],
            en: [
                '🚚 Moving to another tavern (e.g. one character from TauriTavern to SillyTavern): bundles from "📦 Back up all chats" now include what live sharing needs; on import, a character card with a different file name is matched by name, renamed chats are recognized, and live sharing and diaries follow the new names. Steps are under "Settings › Data › Back up all chats › Moving to another tavern".',
            ],
        },
    },
    {
        v: '0.13.51',
        fix: {
            'zh-TW': [
                '🔍 找回舊樓層、以前的日記和記事時，會特別看你最新說的那句話：向量另外拿那句話單獨比一次（以前混在 AI 的長回覆裡，短短的一句幾乎沒影響）；那句話裡比較少見的詞（例如「萬聖節」）在回憶或日記裡也有，就算相關；提到節日或日期（萬聖節、聖誕節、情人節、10月31日…）會找回那一天的。「🔍 這一回送了什麼」會寫為什麼：同樣的詞「萬聖節」、同一天（10-31）。',
            ],
            'zh-CN': [
                '🔍 找回旧楼层、以前的日记和记事时，会特别看你最新说的那句话：矢量另外拿那句话单独比一次（以前混在 AI 的长回复里，短短的一句几乎没影响）；那句话里比较少见的词（例如「万圣节」）在回忆或日记里也有，就算相关；提到节日或日期（万圣节、圣诞节、情人节、10月31日…）会找回那一天的。「🔍 这一回送了什么」会写为什么：同样的词「万圣节」、同一天（10-31）。',
            ],
            en: [
                '🔍 Recall of old floors, earlier diaries and notes now looks closely at your latest message: the vector search compares that message on its own (before, it was mixed into the long AI reply and barely counted); uncommon words in it (like "Halloween") that also appear in a memory or diary count as related; holidays and dates (Halloween, Christmas, Valentine\'s Day, 10/31…) bring back that day. "🔍 What was sent" says why: same word "Halloween", same day (10-31).',
            ],
        },
    },
    {
        v: '0.13.50',
        fix: {
            'zh-TW': [
                '⭐ 只是「提到」番外的樓層（例如 OOC 聊剛剛的番外、提議之後玩小劇場）不再被當成整層番外：補建前的「番外」提醒現在會分辨，你要求寫的番外、開頭有番外標題的才預設 ⭐ 小劇場，其他的預設照常摘要，並標「看起來只是提到」。',
                '📖 舊聊天整理會逐層列出 ⭐ 小劇場的樓層（日期、第幾層、開頭幾個字），勾起來的寫進日記；預設勾看起來是正文的。以前因為這樣整天沒寫的日子，現在可以補寫了。現在的聊天也可以到「設定 › 資料管理 › 檢查所有樓層」改回來。',
            ],
            'zh-CN': [
                '⭐ 只是「提到」番外的楼层（例如 OOC 聊刚刚的番外、提议之后玩小剧场）不再被当成整层番外：补建前的「番外」提醒现在会分辨，你要求写的番外、开头有番外标题的才缺省 ⭐ 小剧场，其他的缺省照常摘要，并标「看起来只是提到」。',
                '📖 旧聊天整理会逐层列出 ⭐ 小剧场的楼层（日期、第几层、开头几个字），勾起来的写进日记；缺省勾看起来是正文的。以前因为这样整天没写的日子，现在可以补写了。现在的聊天也可以到「设置 › 资料管理 › 检查所有楼层」改回来。',
            ],
            en: [
                '⭐ Floors that only mention an extra (like chatting about the last extra in OOC, or suggesting a side scene for later) are no longer treated as whole extras: the catch-up prompt now defaults to ⭐ side scene only for extras you asked for or that open with an extra title, and to summarizing as usual for the rest, marked "Looks like a mere mention".',
                '📖 Old chats now lists every ⭐ side-scene floor (date, floor number, opening words); ticked ones go into diaries, and the ones that look like story are ticked by default, so days skipped because of this can be written now. For the current chat, use "Settings › Data › Check all floors".',
            ],
        },
    },
    {
        v: '0.13.49',
        fix: {
            'zh-TW': [
                '🥚 正文後面附的彩蛋小劇場（一行短標題接一段，像「💭 某某的內心小劇場」）：以前整層會被當成小劇場，正文沒摘要、也沒寫進日記；現在只拿掉文末那一段（收進回憶錄的材料），正文照常。可以在「設定 › 摘要時跳過的內容」關掉。',
                '🔁 以前已經被整層標成 ⭐ 小劇場的：舊聊天整理寫日記時會照寫正文（可以取消勾選）；現在的聊天到「設定 › 資料管理 › 重新檢查番外」，會列出來並建議改回照常摘要。',
            ],
            'zh-CN': [
                '🥚 正文后面附的彩蛋小剧场（一行短标题接一段，像「💭 某某的内心小剧场」）：以前整层会被当成小剧场，正文没摘要、也没写进日记；现在只拿掉文末那一段（收进回忆录的材料），正文照常。可以在「设置 › 摘要时跳过的内容」关掉。',
                '🔁 以前已经被整层标成 ⭐ 小剧场的：旧聊天整理写日记时会照写正文（可以取消勾选）；现在的聊天到「设置 › 资料管理 › 重新检查番外」，会列出来并建议改回照常摘要。',
            ],
            en: [
                '🥚 A bonus side scene after the story (a short heading followed by a passage, like "💭 his inner theater") used to make the whole floor a side scene, so the story was neither summarized nor put in diaries. Now only that last part is removed (it still feeds keepsakes) and the story is handled as usual. You can turn this off in "Settings › Content skipped when summarizing".',
                '🔁 Floors already marked ⭐ side scene this way: diaries from Old chats now use their story text (you can untick it); for the current chat, "Settings › Data › Re-check for extras" lists them and suggests summarizing them as usual.',
            ],
        },
    },
    {
        v: '0.13.48',
        new: {
            'zh-TW': [
                '🗓️ 舊聊天的「日期從哪裡讀」可以勾好幾個了：例如有的樓層日期在 <details>、有的在 <tableEdit>，照順序找，前面讀不到才看下一個。',
                '🔢 每一天會寫是哪幾層（#12–45）；找不到日期的樓層會列出來（第幾層、開頭幾個字），聊天開頭還沒有日期的幾層可以算進那個聊天的第一天。',
                '⭐ 名字裡有 theater、小劇場、番外的標籤（例如 <small_theater>）也當成小劇場，不寫進摘要和日記；整層都是小劇場的樓層，日記會整層跳過。',
            ],
            'zh-CN': [
                '🗓️ 旧聊天的「日期从哪里读」可以勾好几个了：例如有的楼层日期在 <details>、有的在 <tableEdit>，照顺序找，前面读不到才看下一个。',
                '🔢 每一天会写是哪几层（#12–45）；找不到日期的楼层会列出来（第几层、开头几个字），聊天开头还没有日期的几层可以算进那个聊天的第一天。',
                '⭐ 名字里有 theater、小剧场、番外的标签（例如 <small_theater>）也当成小剧场，不写进摘要和日记；整层都是小剧场的楼层，日记会整层跳过。',
            ],
            en: [
                '🗓️ "Read dates from" in Old chats now takes several places at once (for example <details> on some floors and <tableEdit> on others); they are tried in order.',
                '🔢 Each day shows which floors it covers (#12–45); floors without a date are listed (floor number and opening words), and undated floors at the start of a chat can count as its first day.',
                '⭐ Tags with theater, 小劇場 or 番外 in the name (like <small_theater>) count as side scenes and stay out of summaries and diaries; floors that are only a side story are skipped by diaries.',
            ],
        },
    },
    {
        v: '0.13.47',
        new: {
            'zh-TW': ['📖 舊聊天整理的「每一天」清單會標出哪些日子已經寫好日記（✅）、寫了一部分（⏳）或失敗（⚠️）；多了「只選還沒寫的」，預估也不再算已經寫好的。'],
            'zh-CN': ['📖 旧聊天整理的「每一天」清单会标出哪些日子已经写好日记（✅）、写了一部分（⏳）或失败（⚠️）；多了「只选还没写的」，预估也不再算已经写好的。'],
            en: ['📖 The day list in Old chats now marks days whose diary is written (✅), partly written (⏳) or failed (⚠️); there is an "Only unwritten" button, and the estimate leaves out days already written.'],
        },
    },
    {
        v: '0.13.46',
        new: {
            'zh-TW': ['🐞 錯誤報告：出錯時按「📋 複製錯誤報告」就能貼給 Claude 或作者，不用截圖。只有技術資訊（什麼時候、哪個功能、錯誤碼、模型名稱、回覆多長），不含提示詞、模型寫的內容、聊天內容、網址和 Key。在設定 › 🐞 錯誤報告，摘要失敗的通知、日記失敗的提示上也有。'],
            'zh-CN': ['🐞 错误报告：出错时按「📋 复制错误报告」就能贴给 Claude 或作者，不用截图。只有技术信息（什么时候、哪个功能、错误码、模型名称、回复多长），不含提示词、模型写的内容、聊天内容、网址和 Key。在设置 › 🐞 错误报告，摘要失败的通知、日记失败的提示上也有。'],
            en: ['🐞 Error report: when something fails, press "📋 Copy error report" and paste it to Claude or the author instead of a screenshot. It has only technical details (when, which feature, error code, model, reply length) and never prompts, generated text, chat content, URLs or keys. In Settings › 🐞 Error report, and on summary-failure notices and diary failures.'],
        },
    },
    {
        v: '0.13.45',
        fix: {
            'zh-TW': ['寫日記出現「看不懂模型的回覆」：被截斷、或日記裡用了半形引號的回覆，現在大多救得回來；寫到一半被截斷的會自動加倍額度重寫一次。還是失敗時，錯誤會附上模型回了什麼，像是拒絕寫的也會提示。'],
            'zh-CN': ['写日记出现「看不懂模型的回复」：被截断、或日记里用了半角引号的回复，现在大多救得回来；写到一半被截断的会自动加倍额度重写一次。还是失败时，错误会附上模型回了什么，像是拒绝写的也会提示。'],
            en: ['"Could not read the model\'s reply" when writing diaries: cut-off replies and ones with unescaped quotes are now mostly recovered, and cut-off parts are rewritten once with a doubled budget. If it still fails, the error shows what the model said and hints when it looks like a refusal.'],
        },
    },
    {
        v: '0.13.44',
        new: {
            'zh-TW': [
                '📖 日記有自己的分頁了：📦 舊聊天整理和日記都從摘要分頁搬過去。',
                '🗓️ 舊聊天沒有戀人手帳或 Horae 的日期時，會自動從狀態欄這類標籤（或純文字的「日期：…」）讀故事日期；讀結果裡會寫從哪裡讀的，可以改選別的標籤。',
            ],
            'zh-CN': [
                '📖 日记有自己的分页了：📦 旧聊天整理和日记都从摘要分页搬过去。',
                '🗓️ 旧聊天没有恋人手帐或 Horae 的日期时，会自动从状态栏这类标签（或纯文本的「日期：…」）读故事日期；读结果里会写从哪里读的，可以改选别的标签。',
            ],
            en: [
                '📖 Diaries have their own tab now: Old chats and the diary moved there from the Summaries tab.',
                '🗓️ Old chats without Lover\'s Planner or Horae dates now get their story dates from a status-bar tag (or plain "Date: …" lines) automatically; the result says where they came from, and you can pick another tag.',
            ],
        },
    },
    {
        v: '0.13.43',
        new: {
            'zh-TW': ['📖 寫日記可以只選幾天：「每一天」清單點一下勾選或取消，也可以全選、全不選、選一段日期；寫的時候顯示正在寫哪一天、第幾段，和這一批的進度條。'],
            'zh-CN': ['📖 写日记可以只选几天：「每一天」清单点一下勾选或取消，也可以全选、全不选、选一段日期；写的时候显示正在写哪一天、第几段，和这一批的进度条。'],
            en: ['📖 Write diaries for just some days: tap days in the day list to tick them, or pick all, none or a date range; while writing you see which day and part is being written, with a progress bar for the batch.'],
        },
    },
    {
        v: '0.13.42',
        fix: {
            'zh-TW': ['換到別的角色（或別的聊天）後，📦 舊聊天整理列的還是上一個角色的舊聊天，修好了。讀到一半的內容、選好準備導入的檔案也會一起清掉，不會寫進別的聊天。'],
            'zh-CN': ['换到别的角色（或别的聊天）后，📦 旧聊天整理列的还是上一个角色的旧聊天，修好了。读到一半的内容、选好准备导入的文件也会一起清掉，不会写进别的聊天。'],
            en: ['After switching to another character (or chat), "📦 Old chats" still listed the previous character\'s chats; fixed. Half-read content and a backup file picked for import are cleared too, so nothing lands in the wrong chat.'],
        },
    },
    {
        v: '0.13.41',
        fix: {
            'zh-TW': ['魔術棒選單上的 NEW：打開過一次大視窗就不再顯示，有新版本才會再出現（更新內容的卡片還在，按「知道了」才收起來）。'],
            'zh-CN': ['魔术棒菜单上的 NEW：打开过一次大窗口就不再显示，有新版本才会再出现（更新内容的卡片还在，按「知道了」才收起来）。'],
            en: ['The NEW badge on the wand menu now goes away once you open the panel, and comes back only with a new version (the update card stays until you press "Got it").'],
        },
    },
    {
        v: '0.13.40',
        new: {
            'zh-TW': ['📖 日記有寫失敗的日子時，上方可以按「重寫失敗的」一次重寫全部失敗的。'],
            'zh-CN': ['📖 日记有写失败的日子时，上方可以按「重写失败的」一次重写全部失败的。'],
            en: ['📖 When some diary days fail, a "Retry the failed ones" button rewrites them all at once.'],
        },
        fix: {
            'zh-TW': ['寫日記時出現「empty_length」：以前給模型的輸出額度太少，會先思考的模型想完就沒額度寫了。現在和壓縮一樣至少 4000（只照實際用的計費），錯誤也改成看得懂的說明。'],
            'zh-CN': ['写日记时出现「empty_length」：以前给模型的输出额度太少，会先思考的模型想完就没额度写了。现在和压缩一样至少 4000（只照实际用的计费），错误也改成看得懂的说明。'],
            en: ['"empty_length" when writing diaries: the output budget was too small, so models that think first ran out before writing. It is now at least 4000 like compression (you pay only for what is used), and errors are shown in plain words.'],
        },
    },
    {
        v: '0.13.39',
        new: {
            'zh-TW': ['⏰ 約定／待辦的預定日期過了一個星期以上還沒完成時（常見於從舊聊天帶來的），行事曆／約定分頁上方會提醒，可以一次標成已完成，或先篩出來一條一條看。'],
            'zh-CN': ['⏰ 约定／待办的预定日期过了一个星期以上还没完成时（常见于从旧聊天带来的），行事历／约定分页上方会提醒，可以一次标成已完成，或先筛出来一条一条看。'],
            en: ['⏰ When promises / to-dos are more than a week past their date and still open (common for ones carried over from an old chat), the Calendar & promises tab offers to mark them all done, or to show them first.'],
        },
    },
    {
        v: '0.13.38',
        fix: {
            'zh-TW': [
                '約定的「和誰」是 char 或 user 時，不會再因為提到他們的名字就被送出去（以前幾乎每條約定都算「提到名字」）。',
                '在 v0.13.33 以前帶到新聊天的，行事曆（生理期、親熱、紀念日）沒有跟著過去：行事曆上方會問要不要補帶，按一下就從舊聊天讀過來，不用打開它。',
            ],
            'zh-CN': [
                '约定的「和谁」是 char 或 user 时，不会再因为提到他们的名字就被发送出去（以前几乎每条约定都算「提到名字」）。',
                '在 v0.13.33 以前带到新聊天的，行事历（生理期、亲热、纪念日）没有跟着过去：行事历上方会问要不要补带，按一下就从旧聊天读过来，不用打开它。',
            ],
            en: [
                'Promises made with {{char}} or {{user}} are no longer sent just because their names come up (almost every promise used to count as "name mentioned").',
                'Chats carried over before v0.13.33 did not bring the calendar (periods, intimacy, anniversaries): the calendar now offers to bring it over from the old chat with one tap, without opening it.',
            ],
        },
    },
    {
        v: '0.13.37',
        new: {
            'zh-TW': [
                '🛟 自動備份：每天第一次打開聊天、摘要每多 50 層時，自動把戀人手帳的資料存一份（每個聊天留 7 份），存在酒館的資料夾裡。次數和份數都可以改。在設定 › 資料管理。',
                '🚨 防失憶警報：摘要突然少了一大半時會跳提醒，按一下就能從備份放回去；放回之前會先把現在的樣子再存一份。',
                '📦 一鍵備份全部聊天：這個角色或所有角色的聊天打包成一個檔下載。導入後，現在的聊天馬上放回，其他聊天打開時自動放回。',
            ],
            'zh-CN': [
                '🛟 自动备份：每天第一次打开聊天、摘要每多 50 层时，自动把恋人手帐的数据存一份（每个聊天留 7 份），存在酒馆的文件夹里。次数和份数都可以改。在设置 › 资料管理。',
                '🚨 防失忆警报：摘要突然少了一大半时会跳提醒，按一下就能从备份放回去；放回之前会先把现在的样子再存一份。',
                '📦 一键备份全部聊天：这个角色或所有角色的聊天打包成一个文件下载。导入后，现在的聊天马上放回，其他聊天打开时自动放回。',
            ],
            en: [
                '🛟 Automatic backups: when you first open a chat each day and after every 50 more summarized floors, the Lover\'s Planner data is saved (7 kept per chat) in the tavern\'s data folder. Both numbers can be changed. In Settings › Data.',
                '🚨 Lost-memory alarm: if the summaries suddenly drop by more than half, you are warned and can restore them with one tap; the current state is saved first.',
                '📦 Back up all chats: pack the chats of this character or every character into one file. After importing, the open chat is restored right away and the others when you open them.',
            ],
        },
    },
    {
        v: '0.13.36',
        new: {
            'zh-TW': [
                '📨 日記會送給角色了：最近 3 天（可以改）送全文；更早的平常不送，聊到相關的事才找回那一段；另外有一份很短的大綱每回都送。設定在摘要分頁的「📖 日記」裡。',
                '🧵 好幾個舊聊天一起整理時，同一天有兩個聊天寫到（像 IF 線），可以選只用哪一個；已經用別的聊天寫好的日子不會被蓋掉，會先問你。',
                '💬 你的偏好：OOC 裡對角色的長期要求（例如「希望他更主動」）可以記成一張清單，每回提醒角色。可以自己寫，也可以打開自動記下（預設關）。在設定 › 你的偏好。',
            ],
            'zh-CN': [
                '📨 日记会发送给角色了：最近 3 天（可以改）送全文；更早的平常不送，聊到相关的事才找回那一段；另外有一份很短的大纲每回都送。设置在摘要分页的「📖 日记」里。',
                '🧵 好几个旧聊天一起整理时，同一天有两个聊天写到（像 IF 线），可以选只用哪一个；已经用别的聊天写好的日子不会被盖掉，会先问你。',
                '💬 你的偏好：OOC 里对角色的长期要求（例如「希望他更主动」）可以记成一张清单，每回提醒角色。可以自己写，也可以打开自动记下（默认关）。在设置 › 你的偏好。',
            ],
            en: [
                '📨 Diaries are now sent to the character: the last 3 days (adjustable) in full; older days only when something related comes up; plus a very short outline every turn. Settings are in "📖 Diary" on the Summaries tab.',
                '🧵 When several old chats are read together and a day appears in two of them (like an IF line), you can choose which one to use; days already written from another chat are not overwritten without asking.',
                '💬 Your preferences: lasting OOC requests to the character (e.g. "take more initiative") can be kept as a list the character is reminded of every turn. Write them yourself or turn on picking them up automatically (off by default). In Settings › Your preferences.',
            ],
        },
        fix: {
            'zh-TW': ['舊聊天整理：新的一天開頭那句話以前會算進前一天，現在算進當天。'],
            'zh-CN': ['旧聊天整理：新的一天开头那句话以前会算进前一天，现在算进当天。'],
            en: ['Old chats: the first line of a new day used to be counted in the day before; it now belongs to its own day.'],
        },
    },
    {
        v: '0.13.35',
        new: {
            'zh-TW': ['🔀 可以多存幾組 API，再選每種工作用哪一組（例如單層摘要用便宜的、壓縮和日記再壓一次用細膩的），還能設定「失敗時改用」另一組自動再試一次。在設定 › 模型來源。'],
            'zh-CN': ['🔀 可以多存几组 API，再选每种工作用哪一组（例如单层摘要用便宜的、压缩和日记再压一次用细腻的），还能设定「失败时改用」另一组自动再试一次。在设置 › 模型来源。'],
            en: ['🔀 Save several API groups and choose which job uses which (e.g. a cheap one for floor summaries, a careful one for compression and diary re-compress), plus a fallback group that is retried automatically on failure. In Settings › Model source.'],
        },
    },
    {
        v: '0.13.34',
        new: {
            'zh-TW': [
                '📖 日記：舊聊天整理讀完之後，可以把每一天寫成一篇日記（太長的一天分段寫）。已經有摘要的樓層用摘要，不用重讀原文，省很多。',
                '✍️ 日記寫法可以選「自然」（像回憶，有心情）或「精簡」（像紀錄）；每一天也能單獨換寫法重寫。OOC 不會寫進日記。',
                '🗜️ 再壓一次：先勾要留的重點、選壓到多少，原版一直留著，壓得不好可以換回來；也可以把超過多少字的日子一起壓。',
            ],
            'zh-CN': [
                '📖 日记：旧聊天整理读完之后，可以把每一天写成一篇日记（太长的一天分段写）。已经有摘要的楼层用摘要，不用重读原文，省很多。',
                '✍️ 日记写法可以选「自然」（像回忆，有心情）或「精简」（像记录）；每一天也能单独换写法重写。OOC 不会写进日记。',
                '🗜️ 再压一次：先勾要留的重点、选压到多少，原版一直留着，压得不好可以换回来；也可以把超过多少字的日子一起压。',
            ],
            en: [
                '📖 Diary: after reading old chats, each day can be written as a diary entry (long days in parts). Floors that already have a summary send the summary instead of the original, which saves a lot.',
                '✍️ Choose a natural (like a memory, with feelings) or concise (like a record) style, and rewrite single days in the other style. OOC is never written into the diary.',
                '🗜️ Re-compress: tick the points to keep and pick how short; the original is always kept so you can switch back. Days over a length can be compressed together.',
            ],
        },
    },
    {
        v: '0.13.33',
        new: {
            'zh-TW': ['📦 舊聊天整理（日記的第一步）：摘要分頁可以直接讀同角色的舊聊天（不會打開、不會卡），照故事日期分天、看每天多大，還能把生理期、親熱、紀念日帶進現在的聊天。'],
            'zh-CN': ['📦 旧聊天整理（日记的第一步）：摘要分页可以直接读同角色的旧聊天（不会打开、不会卡），照故事日期分天、看每天多大，还能把生理期、亲热、纪念日带进现在的聊天。'],
            en: ['📦 Old chats (first step toward diaries): the Summary tab can read this character\'s old chats without opening them, group them by story date with sizes, and bring periods, intimacy and anniversaries into this chat.'],
        },
        fix: {
            'zh-TW': ['開同角色的新聊天時，生理期、親熱、紀念日以前不會跟著帶過去，現在會了（跟著摘要一起帶）。'],
            'zh-CN': ['开同角色的新聊天时，生理期、亲热、纪念日以前不会跟着带过去，现在会了（跟着摘要一起带）。'],
            en: ['Periods, intimacy and anniversaries now carry over to new chats with the same character (together with the summary).'],
        },
    },
    {
        v: '0.13.32',
        new: {
            'zh-TW': ['🎂 「行事曆／約定」分頁多了紀念日清單：看得到全部紀念日、生日和還有幾天，可以直接新增、改、刪（不用先點月曆）。'],
            'zh-CN': ['🎂 「行事历／约定」分页多了纪念日清单：看得到全部纪念日、生日和还有几天，可以直接新增、改、删（不用先点月历）。'],
            en: ['🎂 The Calendar tab now lists all anniversaries and birthdays with days left, and you can add, edit or delete them directly.'],
        },
    },
    {
        v: '0.13.31',
        new: {
            'zh-TW': [
                '📖 那年今日：故事裡的今天碰到以前的同一天，會跳出當時的回憶，還可以讓角色想起來。',
                '🎂 紀念日、生日那天打開戀人手帳，會飄一陣花瓣。',
                '🎉 一起寫到 100、500、1000…層時，有個小慶祝。',
                '🤫 還有一個藏起來的小彩蛋，找找看～',
            ],
            'zh-CN': [
                '📖 那年今日：故事里的今天碰到以前的同一天，会跳出当时的回忆，还可以让角色想起来。',
                '🎂 纪念日、生日那天打开恋人手帐，会飘一阵花瓣。',
                '🎉 一起写到 100、500、1000…层时，有个小庆祝。',
                '🤫 还有一个藏起来的小彩蛋，找找看～',
            ],
            en: [
                '📖 On this day: when the story reaches the same date as before, the memory from back then pops up, and you can let the character remember it.',
                '🎂 On anniversaries and birthdays, petals drift down when you open Lover\'s Planner.',
                '🎉 A small celebration at 100, 500, 1000… floors.',
                '🤫 There is also a hidden easter egg. Try to find it~',
            ],
        },
    },
    {
        v: '0.13.30',
        new: {
            'zh-TW': [
                '🔍 每則 AI 回覆下面的摘要區塊可以點開「這一回送了什麼」：送了哪些記事、向量和關鍵字找回哪些舊樓層（相似度多少）、想起哪條回憶，還有向量有沒有正常運作。',
                '🎉 更新之後打開戀人手帳，會看到這張「更新了什麼」的卡片。',
            ],
            'zh-CN': [
                '🔍 每条 AI 回复下面的摘要区块可以点开「这一回发送了什么」：发送了哪些记事、向量和关键词找回哪些旧楼层（相似度多少）、想起哪条回忆，还有向量有没有正常运作。',
                '🎉 更新之后打开恋人手帐，会看到这张「更新了什么」的卡片。',
            ],
            en: [
                '🔍 Each AI reply\'s summary block now has "What was sent this turn": which notes were sent, which older floors vectors and keywords recalled (with similarity), which memory was brought up, and whether vectors worked.',
                '🎉 After an update, opening Lover\'s Planner shows this "What\'s new" card.',
            ],
        },
    },
    {
        v: '0.13.29',
        fix: {
            'zh-TW': ['3000 多則的長聊天打開會卡住好幾分鐘，修好了。'],
            'zh-CN': ['3000 多条的长聊天打开会卡住好几分钟，修好了。'],
            en: ['Opening a chat with 3000+ messages no longer freezes for minutes.'],
        },
    },
    {
        v: '0.13.28',
        fix: {
            'zh-TW': ['長聊天打開、送出、切換大視窗分頁都變快很多。'],
            'zh-CN': ['长聊天打开、发送、切换大窗口分页都变快很多。'],
            en: ['Long chats open, send and switch panel tabs much faster.'],
        },
    },
    {
        v: '0.13.27',
        fix: {
            'zh-TW': ['⭐ 小劇場排隊時換聊天，會變成「標了但沒讀」：現在摘要區塊會說明，🩺 檢查也會列出，可以一鍵補讀。'],
            'zh-CN': ['⭐ 小剧场排队时换聊天，会变成「标了但没读」：现在摘要区块会说明，🩺 检查也会列出，可以一键补读。'],
            en: ['A ⭐ side scene queued while switching chats could end up marked but unread. The block now says so, and 🩺 Checkup lists it with a one-click re-read.'],
        },
    },
    {
        v: '0.13.26',
        new: {
            'zh-TW': ['🌱 草地綠、☁️ 天空藍改成完整的主題（小山丘、幸運草、藍天白雲）。'],
            'zh-CN': ['🌱 草地绿、☁️ 天空蓝改成完整的主题（小山丘、幸运草、蓝天白云）。'],
            en: ['🌱 Meadow green and ☁️ sky blue are now full themes (hills and clovers, blue sky and clouds).'],
        },
    },
    {
        v: '0.13.25',
        new: {
            'zh-TW': ['🌸 花朵粉色主題：花圈標題列、花瓣分頁、壓花貼紙。'],
            'zh-CN': ['🌸 花朵粉色主题：花圈标题栏、花瓣分页、压花贴纸。'],
            en: ['🌸 Blossom pink theme: flower-wreath header, petal tabs, pressed-flower stickers.'],
        },
    },
    {
        v: '0.13.22',
        new: {
            'zh-TW': ['📔 外觀可以選日系手帳主題，聊天裡的摘要區塊也能一起換。'],
            'zh-CN': ['📔 外观可以选日系手账主题，聊天里的摘要区块也能一起换。'],
            en: ['📔 A Japanese planner theme, optionally applied to the summary blocks in chat too.'],
        },
    },
    {
        v: '0.13.20',
        new: {
            'zh-TW': ['💝 回憶錄可以帶到同角色的新聊天（複製帶走或即時共用）。'],
            'zh-CN': ['💝 回忆录可以带到同角色的新聊天（复制带走或实时共享）。'],
            en: ['💝 The memory book can be carried into new chats with the same character (copy or share live).'],
        },
    },
    {
        v: '0.13.19',
        new: {
            'zh-TW': ['🌍 配角可以從世界書填寫。'],
            'zh-CN': ['🌍 配角可以从世界书填写。'],
            en: ['🌍 Supporting characters can be filled in from the lorebook.'],
        },
    },
    {
        v: '0.13.18',
        new: {
            'zh-TW': ['約定記得更完整（要做什麼、什麼時候、誰答應誰），行程也併進約定。'],
            'zh-CN': ['约定记得更完整（要做什么、什么时候、谁答应谁），行程也并进约定。'],
            en: ['Promises are recorded in more detail (what, when, who promised whom), and plans are merged into promises.'],
        },
    },
];

/** 比較版本號：a 比 b 新回傳正數。 */
export function compareVersions(a, b) {
    const pa = String(a).split('.').map((x) => Number(x) || 0);
    const pb = String(b).split('.').map((x) => Number(x) || 0);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
        const d = (pa[i] ?? 0) - (pb[i] ?? 0);
        if (d) return d;
    }
    return 0;
}

const pick = (byLocale) => (byLocale ? (byLocale[currentLocale()] ?? byLocale['zh-TW'] ?? []) : []);

/** 一個版本的內容：{ v, news: [...], fixes: [...] }（照目前語言）。 */
export function entryText(entry) {
    return { v: entry.v, news: pick(entry.new), fixes: pick(entry.fix) };
}

/** 看過的版本；空字串表示有這個功能之前就裝了（只顯示這一版的）。 */
export function seenVersion() {
    return getSettings().ui?.seenVersion ?? '';
}

/** 還沒看過的更新（新的在前）。沒有就回傳空陣列。 */
export function unseenChanges() {
    const seen = seenVersion();
    if (seen && compareVersions(seen, VERSION) >= 0) return [];
    return CHANGES
        .filter((c) => compareVersions(c.v, VERSION) <= 0 && (seen ? compareVersions(c.v, seen) > 0 : c.v === VERSION))
        .map(entryText)
        .filter((c) => c.news.length || c.fixes.length);
}

export function hasNews() {
    return unseenChanges().length > 0;
}

/**
 * 魔術棒、擴充設定的 NEW（v0.13.41，使用者要求：只在有更新時顯示）：
 * 有沒看過的更新、而且這一版還沒打開過大視窗才標。打開大視窗就算看到了，更新卡片照樣等「知道了」才收。
 */
export function showNewBadge() {
    return hasNews() && getSettings().ui?.badgeVersion !== VERSION;
}

/** 打開了大視窗：這一版的 NEW 不再標。 */
export function markBadgeSeen() {
    const s = getSettings();
    if (s.ui?.badgeVersion === VERSION) return;
    s.ui = { ...(s.ui ?? {}), badgeVersion: VERSION };
    saveSettings();
    for (const fn of listeners) fn();
}

const listeners = new Set();
export function onSeenChange(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
}

/** 按了「知道了」。 */
export function markSeen() {
    const s = getSettings();
    s.ui = { ...(s.ui ?? {}), seenVersion: VERSION };
    saveSettings();
    for (const fn of listeners) fn();
}

export function allChanges() {
    return CHANGES.filter((c) => compareVersions(c.v, VERSION) <= 0).map(entryText);
}
