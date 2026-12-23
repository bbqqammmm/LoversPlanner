// 摘要時跳過的內容（使用者要求）：思維鏈、狀態欄／小劇場、HTML 和程式碼區塊、自訂標籤；
// 也可以反過來「只看正文標籤」裡的內容。只影響送去摘要的文字，聊天本身和送給角色的原文都不動。
//
// 註：酒館自己的「推理」折疊框存在 extra.reasoning，本來就不在 mes 裡，不會被摘要。
//
// 「參考」（filter.ref，v0.13.0 使用者要求）：標籤不當正文摘要，但把裡面「時間：…」「地點：…」這幾行
// （欄位名稱在 filter.refKeys）抽出來另外附給模型，用來判斷日期、時間、地點。狀態欄常常是日期最準的地方。

import { getSettings, saveSettings } from './settings.js';
import { statusRef, stripPanels, xianxiaOn } from './xianxia.js';

const THINKING = ['think', 'thinking', 'thought', 'thoughts', 'reasoning', 'reflection', '思考', '思維鏈', '思维链', '思維', '思维', '內心', '内心'];
const STATUS = ['status', 'statusbar', 'status_bar', 'state', '狀態欄', '状态栏', '狀態', '状态'];
/** 小劇場（番外）：預設不當正劇摘要，但有意義的可以收進回憶錄（filter.theater）。 */
export const THEATER = ['theater', 'theatre', '小劇場', '小剧场', '番外'];
/** 名字裡有這些字的標籤也算小劇場（v0.13.48，例如 <small_theater>、<番外篇>）。 */
const THEATER_RE = /theat(?:er|re)|小劇場|小剧场|番外/i;
export function isTheaterName(name) {
    return THEATER_RE.test(String(name ?? ''));
}

// 文末附的彩蛋小劇場（v0.13.49，使用者回報：正文後面附一段「💭 某某的內心小劇場」，整層被當成小劇場，正文沒寫進日記）。
// 很多卡不用標籤，而是在正文後面用一行短標題接一段小劇場（HTML 卡片拿掉標籤後就是一行字）。
// 前面有夠長的正文、後面出現一行短標題（拿掉符號後最多 TAIL_HEAD_MAX 字，裡面有小劇場、番外、彩蛋）：從那一行到結尾都算小劇場。
// 那一段超過整層一半的不算（是整層番外，照原本的「番外」提醒問使用者）；狀態欄的欄位、句子、「番外完」也不算。
const TAIL_WORD = /小劇場|小剧场|番外|彩蛋|theat(?:er|re)/i;
const TAIL_HEAD_MAX = 16;
/** 標題行之前至少要有多少字的正文（不然整層都是小劇場，照原本的方式處理）。 */
export const TAIL_BODY_MIN = 200;

/** 文末的小劇場最多佔整層多少（再多就是整層番外，交給「番外」的提醒問使用者）。 */
const TAIL_MAX_SHARE = 0.5;
/** 「內心小劇場」「腦內小劇場」這種角色心裡的旁白不會是整層番外，可以佔多一點（v0.13.50：短的一層，旁白比正文長）。 */
const INNER = /(?:內心|内心|腦內|脑内|心裡|心里|心內|心内)\s*小\s*(?:劇場|剧场|劇场|剧場)/;
const INNER_MAX_SHARE = 0.8;

/** 這一行像不像小劇場的標題（💭 某某的內心小劇場、【彩蛋】、—— 番外 ——）。 */
function tailHeading(line) {
    if (!TAIL_WORD.test(line) || line.length > 40) return false;
    // 對話、句子（「去看小劇場吧。」「番外寫完了。」）不是標題。
    const bare = line.replace(/[\s*_~✦✧★☆♡❤︎·・—\-]+$/u, '');
    if (/^[「『“"‘']/.test(line) || /[。！？!?…，,：:]$/.test(bare)) return false;
    // 狀態欄的「time: 番外時間線」「mood: …(番外)」：冒號前面不是小劇場的字。
    const kv = line.match(/^[^:：]{1,16}[:：]/);
    if (kv && !TAIL_WORD.test(kv[0])) return false;
    // 番外的結尾（✦ 番外完 ✦、〔番外·完〕、—— 番外結束 ——）。
    if (/完|結束|结束|終|终|\bend\b/i.test(line)) return false;
    return line.replace(/[\s\p{P}\p{S}\d]/gu, '').length <= TAIL_HEAD_MAX;
}

/** 拆成正文和文末的小劇場：{ body, tail, heading }；沒有就 tail 是 ''。text 要先拿掉 HTML。 */
export function splitTailTheater(text) {
    const src = String(text ?? '');
    let pos = 0;
    for (const line of src.split('\n')) {
        const head = line.trim();
        const share = INNER.test(head) ? INNER_MAX_SHARE : TAIL_MAX_SHARE;
        if (pos >= TAIL_BODY_MIN && src.length - pos <= src.length * share && tailHeading(head) && src.slice(0, pos).trim().length >= TAIL_BODY_MIN) {
            return { body: src.slice(0, pos).trim(), tail: src.slice(pos).trim(), heading: line.trim() };
        }
        pos += line.length + 1;
    }
    return { body: src, tail: '', heading: '' };
}

// ===== 這一層是不是番外（v0.13.50，使用者回報：整整幾天都沒寫進日記） =====
// 補建前的「番外」提醒只要使用者的話或回覆開頭提到番外、小劇場，就整層列出來，而且預設 ⭐ 小劇場。
// 但 OOC 聊起之前的番外（「剛剛的番外好好笑」）、提議之後玩小劇場，那一層其實是正文。
// 用使用者的真實聊天紀錄（本機）對過：真的番外幾乎都是「使用者要求寫番外」或「回覆開頭有一行番外標題」。

const SIDE_WORD = /番外|小劇場|小剧场|IF\s*(?:線|线|世界)|平行世界|特別篇|特别篇/i;
const SIDE_REQUEST = new RegExp(`(?:生成|來玩|来玩|玩一下|建立|撰寫|撰写|寫一|写一|寫個|写个|來個|来个|來一|来一|開始|开始|進入|进入|做一)[^。！？!?\\n]{0,30}(?:${SIDE_WORD.source})`, 'i');

/** 回覆從開頭看多少字找番外標題。 */
const SIDE_HEAD = 400;

/** 一行像不像番外的標題（# 番外：…、【番外】…、🐺 番外小劇場 🐺）：不是句子、OOC 括號、狀態欄欄位。 */
function sideTitle(line) {
    if (!SIDE_WORD.test(line) || INNER.test(line)) return false;
    // 開頭就是【番外…】或「番外：」「IF線·」：一定是標題（後面可以直接接正文）。
    if (new RegExp(`^[\\s#*>~✦]*(?:[【\\[〔《]\\s*(?:${SIDE_WORD.source})|(?:${SIDE_WORD.source})\\s*[：:·・｜|])`, 'i').test(line)) return true;
    if (line.length > 40) return false;
    const bare = line.replace(/[\s*_~✦✧★☆♡❤︎·・—\-]+$/u, '');
    // 有逗號的是句子（「寫番外的時候，我……」），標題不會有。
    if (/^[「『“"‘'（(]/.test(line) || /[。！？!?…，,]$/.test(bare) || /[，,]/.test(line)) return false;
    const kv = line.match(/^[^:：]{1,16}[:：]/);
    return !(kv && !SIDE_WORD.test(kv[0]));
}

/**
 * 這一層像不像整層番外：user 是這一層前面使用者的話，ai 是回覆（都先用 cleanForSummary 清過）。
 * 回覆前 400 字有一行番外標題，或使用者要求寫番外 → true；只是提到 → false（建議照常摘要）。
 */
export function sideStoryVerdict(user, ai) {
    const lines = String(ai ?? '').slice(0, SIDE_HEAD).split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.some(sideTitle)) return true;
    return SIDE_REQUEST.test(String(user ?? ''));
}

/**
 * 正文裡夾著小劇場（標籤或文末的彩蛋），拿掉之後還有夠長的正文（v0.13.49）。
 * 用來找以前被整層標成 ⭐ 小劇場、其實是正文的樓層。text：cleanForSummary 的結果（沒給就算一次）。
 */
export function storyBesideTheater(mes, text, rules = getSettings().filter) {
    if (!rules || (rules.theater ?? 'keepsake') === 'story') return false;
    const body = text ?? cleanForSummary(mes, rules);
    if (body.trim().length < TAIL_BODY_MIN) return false;
    return cleanForSummary(mes ?? '', { ...rules, theater: 'story' }).length > body.length;
}

/** 訊息裡出現的標籤名字（不重複）。 */
function tagNamesIn(text) {
    const out = new Set();
    for (const m of String(text ?? '').matchAll(/<\s*([A-Za-z\u3400-\u9fff\uf900-\ufaff][\w\u3400-\u9fff\uf900-\ufaff:-]*)(?:\s[^<>]*)?>/g)) out.add(m[1]);
    return [...out];
}
const HTML_BLOCKS = ['details', 'style', 'script', 'table', 'svg'];

function escapeRe(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** 「a, b、c」→ ['a', 'b', 'c']（允許角括號，例如 <status>）。 */
export function parseTagList(text) {
    return String(text ?? '').split(/[\s,，、;；]+/).map((x) => x.replace(/^<\/?|>$/g, '').trim()).filter(Boolean);
}

/** 拿掉 <name …>…</name>（不分大小寫，可以跨行）。 */
function dropTag(text, name, { prefilled = false } = {}) {
    const n = escapeRe(name);
    let out = text.replace(new RegExp(`<\\s*${n}(?:\\s[^>]*)?>[\\s\\S]*?<\\s*\\/\\s*${n}\\s*>`, 'gi'), '');
    // [狀態欄]…[/狀態欄] 這種方括號的寫法也算（v0.13.77）
    out = out.replace(new RegExp(`\\[\\s*${n}\\s*\\][\\s\\S]*?\\[\\s*\\/\\s*${n}\\s*\\]`, 'gi'), '');
    // 思維鏈只有結尾沒有開頭（開頭被預填掉了）：結尾之前的全部都是它。
    if (!prefilled) return out;
    const close = new RegExp(`<\\s*\\/\\s*${n}\\s*>`, 'i');
    const open = new RegExp(`<\\s*${n}(?:\\s[^>]*)?>`, 'i');
    const m = out.match(close);
    if (m && !open.test(out.slice(0, m.index))) out = out.slice(m.index + m[0].length);
    return out;
}

/** 只留下這些標籤裡的內容（訊息裡都沒有這些標籤時，原樣返回）。 */
function onlyTags(text, names) {
    const parts = [];
    for (const name of names) {
        const n = escapeRe(name);
        const re = new RegExp(`<\\s*${n}(?:\\s[^>]*)?>([\\s\\S]*?)(?:<\\s*\\/\\s*${n}\\s*>|$)`, 'gi');
        for (const m of text.matchAll(re)) parts.push(m[1]);
    }
    return parts.length ? parts.join('\n') : text;
}

/** 程式碼區塊和 HTML 排版：區塊整個拿掉，其他標籤拿掉但保留裡面的字。 */
function dropHtml(text, keep = new Set()) {
    let out = text.replace(/```[\s\S]*?(?:```|$)/g, '');
    out = out.replace(/<!--[\s\S]*?-->/g, '');
    for (const name of HTML_BLOCKS) if (!keep.has(name)) out = dropTag(out, name);
    out = out.replace(/<br\s*\/?>/gi, '\n');
    // 剩下的 HTML 標籤（div、span、p、font…）只拿掉標籤本身。
    return out.replace(/<\/?[a-z][a-z0-9-]*(?:\s[^<>]*)?\/?>/gi, '');
}

/** 要當小劇場處理的標籤：內建的、使用者加的，和這則訊息裡名字像小劇場的。 */
function theaterTags(rules, text = '') {
    return [...new Set([...THEATER, ...parseTagList(rules.theaterTags), ...tagNamesIn(text).filter(isTheaterName)])];
}

/** 小劇場的內容（「只收進回憶錄」時另外給模型看）。沒有就回傳 ''。 */
export function extractTheater(text, rules = getSettings().filter) {
    if (!rules || (rules.theater ?? 'keepsake') !== 'keepsake') return '';
    const parts = [];
    const src = String(text ?? '');
    for (const name of theaterTags(rules, src)) {
        const n = escapeRe(name);
        for (const m of src.matchAll(new RegExp(`<\\s*${n}(?:\\s[^>]*)?>([\\s\\S]*?)<\\s*\\/\\s*${n}\\s*>`, 'gi'))) parts.push(m[1]);
    }
    // 文末的彩蛋小劇場（沒有標籤的）也一起。
    if (rules.tailTheater !== false) {
        const { tail } = splitTailTheater(cleanForSummary(src, { ...rules, theater: 'story' }));
        if (tail) parts.push(tail);
    }
    return parts.map((x) => dropHtml(x).replace(/\n{3,}/g, '\n\n').trim()).filter(Boolean).join('\n\n');
}

/** 「時間：…」「- location: …」這種一行一個欄位的格式：[key, value] 或 null。 */
function keyValue(line) {
    const m = line.match(/^\s*[-*•·]?\s*\[?\s*([^\s:：|｜\]\[]{1,16})\s*\]?\s*[:：]\s*(.*)$/);
    return m ? [m[1], m[2].trim()] : null;
}

/** 一段內容裡的每一行（「時間：A｜地點：B」這種擠在同一行的也拆開）。 */
function linesOf(text) {
    return String(text ?? '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, ' ').split(/\n|[｜|]/).map((x) => x.trim()).filter(Boolean);
}

/**
 * 「參考」標籤裡要抽的那幾行（例如 time: 2025/03/05 晚上、地點：海邊）。沒有就回傳 ''。
 * 每個值最多 80 字，同樣的只留一次。
 */
export function extractRef(text, rules = getSettings().filter, index = -1) {
    // 🏮 修真模式：狀態欄的日期、時辰、地點一定附上（index：第幾層；變數卡要靠它讀那一層的變數）
    const bar = xianxiaOn() ? statusRef(text, index) : '';
    const rest = refLines(text, rules);
    return [bar, rest].filter(Boolean).join('\n');
}

function refLines(text, rules) {
    const tags = parseTagList(rules?.ref);
    if (!tags.length) return '';
    const keys = new Set(parseTagList(rules.refKeys).map((x) => x.toLowerCase()));
    if (!keys.size) return '';
    const src = String(text ?? '');
    const out = [];
    for (const name of tags) {
        const n = escapeRe(name);
        for (const m of src.matchAll(new RegExp(`<\\s*${n}(?:\\s[^>]*)?>([\\s\\S]*?)<\\s*\\/\\s*${n}\\s*>|\\[\\s*${n}\\s*\\]([\\s\\S]*?)\\[\\s*\\/\\s*${n}\\s*\\]`, 'gi'))) {
            for (const line of linesOf(m[1] ?? m[2])) {
                const kv = keyValue(line);
                if (!kv || !kv[1] || !keys.has(kv[0].toLowerCase())) continue;
                const item = `${kv[0]}: ${kv[1].slice(0, 80)}`;
                if (!out.includes(item)) out.push(item);
            }
        }
    }
    return out.slice(0, 12).join('\n');
}

/** 送去摘要之前整理一則訊息。rules 預設用目前的設定（測試框會傳入草稿）。 */
export function cleanForSummary(text, rules = getSettings().filter) {
    let out = String(text ?? '');
    if (!rules) return out;
    // 🏮 修真模式：狀態欄、屬性面板、任務、成就都不當正文（任務簿另外記）
    if (xianxiaOn()) out = stripPanels(out);
    const only = parseTagList(rules.only);
    if (only.length) out = onlyTags(out, only);
    // keep：使用者選了「讀」的標籤，內建的清單也不拿掉。
    const keep = new Set(parseTagList(rules.keep).map((x) => x.toLowerCase()));
    const kept = (name) => !keep.has(name.toLowerCase());
    if (rules.thinking) for (const name of THINKING.filter(kept)) out = dropTag(out, name, { prefilled: true });
    // 小劇場：'story' 當正文一起摘要；'keepsake'（只收進回憶錄）和 'skip' 都從正文拿掉。
    const theaterOff = (rules.theater ?? 'keepsake') !== 'story';
    for (const name of [...(rules.status ? STATUS : []), ...(theaterOff ? theaterTags(rules, out) : []), ...parseTagList(rules.tags)].filter(kept)) out = dropTag(out, name);
    // 「參考」的標籤也不當正文（內容另外用 extractRef 抽）。
    for (const name of parseTagList(rules.ref)) out = dropTag(out, name);
    if (rules.html) out = dropHtml(out, keep);
    out = out.replace(/\n{3,}/g, '\n\n').trim();
    // 文末的彩蛋小劇場：和小劇場標籤一樣，不當正文。
    if (theaterOff && rules.tailTheater !== false) out = splitTailTheater(out).body;
    return out;
}

// ===== 掃描訊息裡的標籤，讓使用者逐一選「讀／不讀／只讀」 =====

/** 排版用的行內標籤，不列出來（拿掉標籤、保留文字就好）。 */
const INLINE = new Set(['b', 'i', 'u', 's', 'em', 'strong', 'small', 'big', 'sup', 'sub', 'br', 'hr', 'span', 'div', 'p', 'font', 'img', 'a', 'center', 'ruby', 'rt', 'rp', 'mark', 'q', 'del', 'ins', 'code', 'pre', 'li', 'ul', 'ol', 'tr', 'td', 'th', 'tbody', 'thead', 'summary', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'section', 'article', 'header', 'footer', 'label', 'button', 'input']);

/** 粗估 token（和 hide.js 的 estimateTokens 一樣；這裡另寫一份免得互相 import）。 */
function roughTokens(s) {
    const cjk = (s.match(/[㐀-鿿豈-﫿]/g) ?? []).length;
    return Math.ceil(cjk / 1.2 + (s.length - cjk) / 4);
}

/**
 * 找出訊息裡用到的標籤：[{ name, count, floors, tokens, first, last, sample }]（依出現順序）。
 * messages：字串，或 { index, text }（first／last 是出現過的最舊、最新樓層）。
 * tokens：標籤裡面的內容大約多少 token（沒有結尾的不算）。
 */
export function scanTags(messages) {
    const found = new Map();
    const re = /<\s*([A-Za-z\u3400-\u9fff\uf900-\ufaff][\w\u3400-\u9fff\uf900-\ufaff:-]*)(?:\s[^<>]*)?>/g;
    const closers = new Map();
    for (const item of messages) {
        const src = String((typeof item === 'object' && item !== null ? item.text : item) ?? '');
        const index = typeof item === 'object' && item !== null ? item.index : null;
        const seen = new Set();
        for (const m of src.matchAll(re)) {
            const name = m[1];
            const key = name.toLowerCase();
            if (INLINE.has(key)) continue;
            if (!closers.has(key)) closers.set(key, new RegExp(`<\\s*\\/\\s*${escapeRe(name)}\\s*>`, 'gi'));
            const close = closers.get(key);
            const start = m.index + m[0].length;
            close.lastIndex = start;
            const end = close.exec(src)?.index ?? -1;
            const inner = end >= 0 ? src.slice(start, end) : '';
            if (!found.has(key)) {
                // 範例：標籤裡面的前 40 個字。
                const head = end >= 0 ? inner : src.slice(start, start + 200);
                found.set(key, {
                    name, count: 0, floors: 0, tokens: 0, first: index, last: index, sample: head.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40),
                    full: '', fullAt: null, dated: 0, placed: 0, lines: 0, kvLines: 0, keyCount: new Map(),
                });
            }
            const x = found.get(key);
            x.count++;
            x.tokens += inner ? roughTokens(inner) : 0;
            if (inner) {
                // 判斷類型用：有幾行是「欄位：值」、出現哪些欄位、有沒有日期／時間／地點。
                const lines = linesOf(inner);
                x.lines += lines.length;
                for (const line of lines) {
                    const kv = keyValue(line);
                    if (!kv) continue;
                    x.kvLines++;
                    x.keyCount.set(kv[0], (x.keyCount.get(kv[0]) ?? 0) + 1);
                }
                if (DATE_RE.test(inner) || lines.some((l) => WHEN_KEYS.has(keyValue(l)?.[0]?.toLowerCase()))) x.dated++;
                if (lines.some((l) => WHERE_KEYS.has(keyValue(l)?.[0]?.toLowerCase()))) x.placed++;
                // 完整內容：留最新（樓層最大）的一則，最多 1500 字。
                if (index === null || x.fullAt === null || index >= x.fullAt) {
                    x.full = inner.trim().slice(0, 1500);
                    x.fullAt = index;
                }
            }
            if (!seen.has(key)) {
                seen.add(key);
                x.floors++;
                if (index !== null) {
                    x.first = x.first === null ? index : Math.min(x.first, index);
                    x.last = x.last === null ? index : Math.max(x.last, index);
                }
            }
        }
    }
    return [...found.values()].map((x) => {
        const keys = [...x.keyCount.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k);
        const { keyCount, fullAt, lines, kvLines, ...rest } = x;
        return { ...rest, keys: keys.slice(0, 12), kind: guessKind(rest.name, keys, lines, kvLines, x.count, x.tokens) };
    });
}

const DATE_RE = /\d{4}\s*[-/.年]\s*\d{1,2}\s*[-/.月]\s*\d{1,2}|\d{1,2}\s*月\s*\d{1,2}\s*[日號号]|星期[一二三四五六日天]|週[一二三四五六日]|周[一二三四五六日]/;
const WHEN_KEYS = new Set(['time', 'date', 'datetime', 'day', '時間', '时间', '日期', '時段', '时段', '日子']);
const WHERE_KEYS = new Set(['location', 'place', 'loc', 'where', '地點', '地点', '場所', '场所', '位置']);
const STYLE_KEYS = new Set(['color', 'font-size', 'background', 'padding', 'margin', 'display', 'border', 'width', 'text-align', 'font-weight', 'line-height']);
const IMAGE_KEYS = new Set(['角度', '人物数量', '人物數量', '构图', '構圖', '镜头', '鏡頭', 'prompt', 'negative', '画面', '畫面']);
const PLAN_KEYS = new Set(['字數', '字数', '結構', '结构', '語氣', '语气', '節奏', '节奏', '大綱', '大纲']);

/** 用規則猜這個標籤是什麼（只是給使用者參考）：status／style／image／thinking／theater／story／other。 */
function guessKind(name, keys, lines, kvLines, count, tokens) {
    const key = name.toLowerCase();
    const has = (set, n = 1) => keys.filter((k) => set.has(k.toLowerCase())).length >= n;
    if (THINKING.includes(key)) return 'thinking';
    if (isTheaterName(key)) return 'theater';
    if (has(STYLE_KEYS, 2)) return 'style';
    if (/image|img|pic|draw/.test(key) || has(IMAGE_KEYS, 2)) return 'image';
    if (has(PLAN_KEYS)) return 'thinking';
    if (STATUS.includes(key) || (lines >= 2 && kvLines / lines >= 0.5) || has(WHEN_KEYS) || has(WHERE_KEYS)) return 'status';
    if (count && tokens / count >= 60) return 'story';
    return 'other';
}

/** 這個標籤目前怎麼處理：{ mode: 'read'|'skip'|'only', builtin: 'thinking'|'status'|'html'|null }。 */
export function tagMode(name, rules = getSettings().filter) {
    const key = name.toLowerCase();
    const has = (list) => parseTagList(list).some((x) => x.toLowerCase() === key);
    const isTheater = isTheaterName(key) || parseTagList(rules.theaterTags).some((x) => x.toLowerCase() === key);
    const builtin = THINKING.includes(key) ? 'thinking' : STATUS.includes(key) ? 'status' : isTheater ? 'theater' : HTML_BLOCKS.includes(key) ? 'html' : null;
    if (has(rules.only)) return { mode: 'only', builtin };
    if (has(rules.ref)) return { mode: 'ref', builtin };
    if (has(rules.tags)) return { mode: 'skip', builtin };
    const on = builtin === 'theater' ? (rules.theater ?? 'keepsake') !== 'story' : rules[builtin];
    const builtinOn = builtin && on && !has(rules.keep);
    return { mode: builtinOn ? 'skip' : 'read', builtin };
}

/** 設定某個標籤要讀、不讀、只讀它，或只當參考。改的是 filter.tags／only／keep／ref 四個清單。 */
export function setTagMode(name, mode) {
    const rules = getSettings().filter;
    const key = name.toLowerCase();
    const without = (list) => parseTagList(list).filter((x) => x.toLowerCase() !== key);
    const tags = without(rules.tags);
    const only = without(rules.only);
    const keep = without(rules.keep);
    const ref = without(rules.ref);
    const { builtin } = tagMode(name, { ...rules, tags: '', only: '', keep: '', ref: '' });
    const builtinOn = Boolean(builtin && (builtin === 'theater' ? (rules.theater ?? 'keepsake') !== 'story' : rules[builtin]));
    if (mode === 'skip' && !builtinOn) tags.push(name);
    if (mode === 'read' && builtinOn) keep.push(name);
    if (mode === 'only') only.push(name);
    if (mode === 'ref') ref.push(name);
    rules.ref = ref.join(', ');
    rules.tags = tags.join(', ');
    rules.only = only.join(', ');
    rules.keep = keep.join(', ');
    saveSettings();
}
