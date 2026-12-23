// 🏮 修真模式（v0.13.77，使用者要求：玩修仙卡時，摘要的日期、時辰常常弄錯）
//
// 跟著角色卡（settings.characters[頭像].xianxia）。打開之後：
//   1. 日期、時辰、地點直接讀回覆最後的狀態欄（[状态栏]天衍历三七二一年｜桃月初二｜春｜未时｜某某山·望风亭｜…[/状态栏]），
//      不靠模型猜；模型回報的只在這一層沒有狀態欄時才用。
//   2. 屬性面板（[女修日常]…）、新任務、任務結算、【成就：…】不送去摘要。
//      變數卡（合歡宗 10.0 起）不把狀態欄寫進訊息，日期存在 MVU 變數裡：訊息裡沒有狀態欄時改讀那一層的變數（mvu.js，v0.13.82）。
//   3. 任務和成就另外記在「任務」分頁，只給人看，不送給模型（使用者：「只記下不發給模型」）。
// 任務簿不另外存：每次從聊天裡的回覆讀出來，重新生成、swipe、刪掉樓層都自動跟著變。

import { getSettings, saveSettings, xianxiaCard } from './settings.js';
import { setOverlay } from './i18n.js';
import { characterKey } from './scope.js';
import { aiIndices, getChat, getEntry } from './chat.js';
import { addDays, calendarOn, daysBetween, entryDate, readDate } from './calendar.js';
import { dayText, floorVars, varsBar } from './mvu.js';

/** 這張卡有沒有開修真模式。 */
export function xianxiaOn() {
    return xianxiaCard();
}

export function setXianxia(on) {
    const key = characterKey();
    if (!key) return false;
    const s = getSettings();
    s.characters ??= {};
    (s.characters[key] ??= {}).xianxia = Boolean(on);
    saveSettings();
    return true;
}

// ===== 區塊 =====

const STATUS_NAMES = ['状态栏', '狀態欄', '状态', '狀態', 'status', 'statusbar', 'status_bar'];
/** 任務、面板類的區塊（不送去摘要）。名字是「…日常」「…面板」「…结算」的也算。 */
const PANEL_NAMES = ['女修日常', '新任务', '新任務', '任务结算', '任務結算', '任务', '任務', '成就', '面板', '属性', '屬性'];
const PANEL_RE = /(?:日常|面板|结算|結算|新任[务務]|属性|屬性)$/;
const NEW_TASK_RE = /^新任[务務]$/;
const RESULT_RE = /^任[务務][结結]算$/;
const isStatusName = (n) => STATUS_NAMES.includes(String(n).toLowerCase());
const isPanelName = (n) => PANEL_NAMES.includes(n) || PANEL_RE.test(n);

function escapeRe(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * 訊息裡的 [名字]…[/名字]，和狀態欄、面板用的 <名字>…</名字>：[{ name, body, start, end }]（照出現順序）。
 * 角括號只找狀態欄、面板那幾種（<content> 這種包住整篇正文的不算，不然裡面的區塊會被吃掉）。
 */
export function blocksIn(text) {
    const src = String(text ?? '');
    const out = [];
    for (const m of src.matchAll(/\[([^\[\]\n/]{1,12})\]([\s\S]*?)\[\/\1\]/g)) out.push({ name: m[1].trim(), body: m[2], start: m.index, end: m.index + m[0].length });
    const names = new Set();
    for (const m of src.matchAll(/<([A-Za-z\u3400-\u9fff][\w\u3400-\u9fff-]{0,15})(?:\s[^<>]*)?>/g)) if (isStatusName(m[1]) || isPanelName(m[1])) names.add(m[1]);
    for (const name of names) {
        const n = escapeRe(name);
        for (const m of src.matchAll(new RegExp(`<${n}(?:\\s[^<>]*)?>([\\s\\S]*?)<\\/${n}\\s*>`, 'g'))) out.push({ name, body: m[1], start: m.index, end: m.index + m[0].length });
    }
    // 沒有結尾的 [新任务]：到空行、下一個區塊或結尾為止。
    for (const m of src.matchAll(/\[(新任[务務])\]([^\n]*(?:\n(?![ \t]*\n)(?![ \t]*[<\[【])[^\n]*)*)/g)) {
        if (out.some((b) => m.index >= b.start && m.index < b.end)) continue;
        out.push({ name: m[1], body: m[2], start: m.index, end: m.index + m[0].length });
    }
    out.sort((a, b) => a.start - b.start);
    // 包在別的區塊裡面的不另外算（拿掉時才不會切錯）
    return out.filter((b, k) => !out.some((o, j) => j !== k && o.start <= b.start && o.end >= b.end && (o.start < b.start || o.end > b.end)));
}


/** 送去摘要前拿掉狀態欄、面板、任務、成就（只在修真模式）。 */
export function stripPanels(text) {
    let out = String(text ?? '');
    const drop = blocksIn(out).filter((b) => isStatusName(b.name) || isPanelName(b.name));
    for (const b of drop.reverse()) out = out.slice(0, b.start) + out.slice(b.end);
    // 變數卡：更新變數的那一段（_.set('灵石', 100, 130);…）不是正文
    out = out.replace(/<UpdateVariable>[\s\S]*?(?:<\/UpdateVariable>|$)/gi, '').replace(/<StatusPlaceHolderImpl\s*\/?>/gi, '');
    return out.replace(/【\s*成就\s*[：:][^】]*】/g, '').replace(/\n{3,}/g, '\n\n');
}

// ===== 狀態欄 =====

const SHICHEN = /[子丑寅卯辰巳午未申酉戌亥][时時](?:[初正中末])?(?:[一二三四五六七八]刻)?/;
const SEASON = /^(?:初|仲|暮|深|晚|早|盛)?[春夏秋冬](?:季|天|日)?$/;
const YEAR_SEG = /^[^｜|]{0,10}?(?:元|[〇零一二三四五六七八九十百千兩两\d]+)年$/;
const DATE_KEYS = /^(?:日期|date|年月|時日|时日)$/i;
const TIME_KEYS = /^(?:時間|时间|時辰|时辰|時刻|时刻|time)$/i;
const PLACE_KEYS = /^(?:地點|地点|位置|場景|场景|所在|location|place)$/i;

function kv(seg) {
    const m = seg.match(/^([^:：]{1,6})\s*[:：]\s*(.+)$/);
    return m ? [m[1].trim(), m[2].trim()] : null;
}

/** 開頭是不是符號、表情（⏳、🚩…）：這種是提醒，不是地點。 */
function startsWithSymbol(seg) {
    return /^[^\p{L}\p{N}]/u.test(seg);
}

/**
 * 讀一則回覆最後的狀態欄：{ dateText, time, place, season } 或 null。
 * 支援「年｜月日｜季節｜時辰｜地點｜…」這種排法，也支援「日期：…｜時間：…｜地點：…」。
 */
export function readStatusBar(mes) {
    const bars = blocksIn(mes).filter((b) => isStatusName(b.name));
    if (!bars.length) return null;
    const segs = bars[bars.length - 1].body.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, ' ')
        .split(/[｜|\n]/).map((x) => x.trim()).filter(Boolean);
    let year = '', md = '', dateText = '', time = '', place = '', season = '';
    let after = -1; // 地點從日期、時辰後面找
    segs.forEach((seg, i) => {
        const pair = kv(seg);
        if (pair) {
            if (DATE_KEYS.test(pair[0]) && !dateText) { dateText = pair[1]; after = Math.max(after, i); }
            else if (TIME_KEYS.test(pair[0]) && !time) { time = pair[1]; after = Math.max(after, i); }
            else if (PLACE_KEYS.test(pair[0]) && !place) place = pair[1];
            return;
        }
        if (!year && YEAR_SEG.test(seg)) { year = seg; after = Math.max(after, i); return; }
        if (!md && /月/.test(seg) && seg.length <= 16 && !SHICHEN.test(seg)) { md = seg; after = Math.max(after, i); return; }
        if (!season && SEASON.test(seg)) { season = seg; return; }
        if (!time && seg.length <= 12 && SHICHEN.test(seg)) { time = seg; after = Math.max(after, i); }
    });
    if (!place) {
        place = segs.find((seg, i) => i > after && !kv(seg) && !SEASON.test(seg) && !startsWithSymbol(seg)
            && seg.length >= 2 && seg.length <= 40 && !YEAR_SEG.test(seg) && !SHICHEN.test(seg)) ?? '';
    }
    if (!dateText) dateText = `${year}${md}`;
    if (!dateText && !time && !place) return null;
    return { dateText, time: time.slice(0, 30), place: place.slice(0, 60), season };
}

/** 第 index 層的狀態欄：訊息裡有寫就讀訊息，沒有就讀那一層的變數。 */
export function floorBar(index) {
    return readStatusBar(getChat()[index]?.mes ?? '') ?? varsBar(index);
}

/** 這一層的時間、地點、日期（照狀態欄）。prev：上一個日期（沒寫年時用）。沒有狀態欄回傳 null。 */
export function statusScene(index, prev = '') {
    const bar = floorBar(index);
    if (!bar) return null;
    return { time: bar.time, location: bar.place, date: bar.dateText ? readDate(bar.dateText, prev) : '' };
}

/** 給摘要模型的參考（日期、時辰、地點），讓摘要裡寫的時間也對。 */
export function statusRef(mes, index = -1) {
    const bar = readStatusBar(mes) ?? (index >= 0 ? varsBar(index) : null);
    if (!bar) return '';
    return [
        bar.dateText ? `日期: ${bar.dateText}` : '',
        bar.time ? `時辰: ${bar.time}` : '',
        bar.place ? `地點: ${bar.place}` : '',
    ].filter(Boolean).join('\n');
}

// ===== 任務、成就 =====

const KIND = '主线|主線|支线|支線|节日限定|節日限定|日常|宗门差事|宗門差事|宗门任务|宗門任務|隐藏任务|隱藏任務|奇遇|悬赏|懸賞|师门任务|師門任務';
const HEAD_RE = new RegExp(`^[^\\p{L}\\p{N}]*(${KIND})\\s*(?:[：:]\\s*(.*))?$`, 'u');
const FIELD_RE = /^[^\p{L}\p{N}]*(目标|目標|完美|奖励|獎勵|时限|時限|惩罚|懲罰|系统|系統|进度|進度|要求|条件|條件|备注|備註|地点|地點)\s*[：:]\s*(.*)$/u;
/** 欄位名稱統一成這幾個（簡繁一樣）。 */
const FIELD_NAME = { 目標: '目标', 獎勵: '奖励', 時限: '时限', 懲罰: '惩罚', 系統: '系统', 進度: '进度', 條件: '条件', 備註: '备注', 地點: '地点' };
const KIND_NAME = { 主線: '主线', 支線: '支线', 節日限定: '节日限定', 宗門差事: '宗门差事', 宗門任務: '宗门任务', 隱藏任務: '隐藏任务', 懸賞: '悬赏', 師門任務: '师门任务' };

const ONE_LINE = ['目标', '完美', '奖励', '时限', '惩罚', '系统'];
const isBlank = (v) => !v || /^[无無]$/.test(v);

/** 一行寫完的任務：「主线｜標題｜目標｜完美｜獎勵｜時限｜懲罰｜系統的話」（沒有的寫「无」）。不是這種回傳 null。 */
function oneLineTask(line) {
    const seg = line.split(/[｜|]/).map((x) => x.trim());
    if (seg.length < 4 || !seg[1] || !new RegExp(`^(?:${KIND})$`).test(seg[0])) return null;
    const fields = {};
    ONE_LINE.forEach((k, i) => { if (!isBlank(seg[i + 2])) fields[k] = seg[i + 2]; });
    return { kind: KIND_NAME[seg[0]] ?? seg[0], title: seg[1], fields };
}

/** 變數裡進行中的任務（{ 標題: { 类型, 目标, …, 发布日 } }）；那一層沒有變數回傳 null。date：接任務那天（算期限用）。 */
function varTasks(index) {
    const tasks = floorVars(index)?.任务;
    if (!tasks || typeof tasks !== 'object' || Array.isArray(tasks)) return null;
    return Object.entries(tasks).filter(([title, x]) => title && x && typeof x === 'object').map(([title, x]) => {
        const fields = {};
        for (const k of ONE_LINE) {
            const v = String(x[k === '系统' ? '系统的话' : k] ?? '').trim();
            if (!isBlank(v)) fields[k] = v;
        }
        const day = dayText(x.发布日);
        return { kind: KIND_NAME[x.类型] ?? (x.类型 || '支线'), title, fields, ...(day ? { date: readDate(day), when: day } : {}) };
    });
}

/** 一段文字裡的任務：[{ kind, title, fields: { 目标, 完美, 奖励, 时限, 惩罚… } }]。 */
export function parseTasks(text) {
    const out = [];
    let cur = null;
    for (const raw of String(text ?? '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, '').split('\n')) {
        const line = raw.trim();
        if (!line) continue;
        const one = oneLineTask(line);
        if (one) {
            out.push(one);
            cur = null;
            continue;
        }
        const head = line.match(HEAD_RE);
        if (head) {
            cur = { kind: KIND_NAME[head[1]] ?? head[1], title: (head[2] ?? '').trim(), fields: {} };
            out.push(cur);
            continue;
        }
        const field = line.match(FIELD_RE);
        if (field && cur) {
            const key = FIELD_NAME[field[1]] ?? field[1];
            cur.fields[key] = cur.fields[key] ? `${cur.fields[key]}；${field[2].trim()}` : field[2].trim();
            continue;
        }
        // 其他「某某：…」（境界、氣血…）：這個任務結束了
        if (kv(line)) cur = null;
    }
    for (const x of out) if (!x.title) x.title = (x.fields.目标 ?? '').slice(0, 20);
    return out.filter((x) => x.title);
}

/** [任务结算] 的每一行：支线｜借剑斩桃花｜完美｜〔系统积分 +60〕〔…〕｜一句評語。 */
export function parseResults(text) {
    const out = [];
    for (const raw of String(text ?? '').replace(/<[^>]*>/g, '').split('\n')) {
        const parts = raw.split(/[｜|]/).map((x) => x.trim()).filter(Boolean);
        if (parts.length < 2) continue;
        const kind = KIND_NAME[parts[0]] ?? parts[0];
        const hasKind = new RegExp(`^(?:${KIND})$`).test(parts[0]);
        const [title, rating, ...rest] = hasKind ? parts.slice(1) : parts;
        if (!title) continue;
        const tail = rest.join('｜');
        const rewards = [...tail.matchAll(/〔([^〕]+)〕/g)].map((m) => m[1].trim());
        const comment = tail.replace(/〔[^〕]*〕/g, '').replace(/^[｜|\s]+|[｜|\s]+$/g, '').trim();
        out.push({ kind: hasKind ? kind : '', title, rating: rating ?? '', rewards, comment });
    }
    return out;
}

/** 【成就：（🎣）某某｜条件：…｜奖励：…｜评价：…】 */
export function parseAchievements(text) {
    const out = [];
    for (const m of String(text ?? '').matchAll(/【\s*成就\s*[：:]([^】]+)】/g)) {
        const [name, ...rest] = m[1].split(/[｜|]/).map((x) => x.trim());
        if (!name) continue;
        const fields = {};
        for (const seg of rest) {
            const pair = kv(seg);
            if (pair) fields[pair[0]] = pair[1];
        }
        out.push({ name, fields });
    }
    return out;
}

/** 一則回覆裡的：面板上進行中的任務（null＝這一層沒有面板）、新任務、結算、成就。 */
export function parseFloor(mes) {
    const blocks = blocksIn(mes);
    let panel = null;
    const fresh = [];
    const results = [];
    for (const b of blocks) {
        if (NEW_TASK_RE.test(b.name)) fresh.push(...parseTasks(b.body));
        else if (RESULT_RE.test(b.name)) results.push(...parseResults(b.body));
        else if (!isStatusName(b.name) && isPanelName(b.name)) {
            const tasks = parseTasks(b.body);
            // 面板有任務那一段才算（空的面板＝這一層沒有進行中的任務）
            panel = [...(panel ?? []), ...tasks];
        }
    }
    return { panel, fresh, results, achievements: parseAchievements(mes) };
}

/** 「2 天」「三日」「2 个时辰」→ { days } 或 { hours: 時辰數 }；看不懂 null。 */
export function parseLimit(text) {
    const s = String(text ?? '');
    const num = '(\\d+|[一二三四五六七八九十两兩半]+)';
    const toN = (x) => (/^\d+$/.test(x) ? Number(x) : ({ 半: 0.5, 一: 1, 二: 2, 两: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 }[x] ?? NaN));
    const d = s.match(new RegExp(`${num}\\s*(?:天|日)`));
    if (d && !Number.isNaN(toN(d[1]))) return { days: toN(d[1]) };
    const h = s.match(new RegExp(`${num}\\s*(?:个|個)?\\s*(?:时辰|時辰)`));
    if (h && !Number.isNaN(toN(h[1]))) return { hours: toN(h[1]) };
    return null;
}

/** 一層的日期（裡面的寫法）：先看摘要記的，沒有就讀狀態欄。 */
function floorDate(i) {
    const d = calendarOn() ? entryDate(getEntry(i)) : '';
    if (d) return d;
    const bar = floorBar(i);
    return bar?.dateText ? readDate(bar.dateText) : '';
}

/**
 * 整個聊天的任務簿：
 *   active：進行中（最新一層面板上的；面板之後才接的新任務也算，結算過的拿掉）
 *   results：結算過的（新的在前）
 *   achievements：成就（同名的只記第一次，新的在前）
 * 每一項帶 index（第幾層）、when（那一層狀態欄的日期時辰）、date（裡面的日期，算期限用）。
 */
export function questBook() {
    const chat = getChat();
    let snap = null;
    const fresh = [];
    const results = [];
    const achievements = [];
    const seen = new Set();
    let today = '';
    for (const i of aiIndices()) {
        const mes = chat[i]?.mes ?? '';
        const own = varTasks(i);
        if (!own && !/[\[【<]/.test(mes)) continue;
        const f = parseFloor(mes);
        if (own) f.panel = own;
        const bar = floorBar(i);
        const when = bar ? [bar.dateText, bar.time].filter(Boolean).join(' ') : '';
        const date = f.panel || f.fresh.length || f.results.length || f.achievements.length || bar ? floorDate(i) : '';
        if (date) today = date;
        const at = { index: i, when, date };
        if (f.panel) snap = { ...at, tasks: f.panel };
        for (const x of f.fresh) fresh.push({ ...x, ...at });
        for (const x of f.results) results.push({ ...x, ...at });
        for (const x of f.achievements) {
            if (seen.has(x.name)) continue;
            seen.add(x.name);
            achievements.push({ ...x, ...at });
        }
    }
    const done = (task) => results.some((r) => r.title === task.title && r.index >= task.index);
    const active = [];
    for (const x of snap?.tasks ?? []) {
        // 面板上常常只寫目標、時限；接任務那時候的完美條件、獎勵補上
        const first = [...fresh].reverse().find((f) => f.title === x.title && f.index <= snap.index);
        active.push({ ...x, fields: { ...(first?.fields ?? {}), ...x.fields }, index: snap.index, when: x.when || snap.when, date: x.date || snap.date });
    }
    for (const x of fresh) if (x.index > (snap?.index ?? -1) && !active.some((a) => a.title === x.title)) active.push(x);
    const list = active.filter((x) => !done(x)).map((x) => ({ ...x, ...deadline(x, today) }));
    return { active: list, results: results.reverse(), achievements: achievements.reverse(), today };
}

/** 期限：時限寫「N 天」而且那一層有日期，就算出到哪一天、今天（最新一層）還剩幾天。 */
function deadline(task, today) {
    const lim = parseLimit(task.fields.时限);
    if (!lim?.days || !task.date) return {};
    const due = addDays(task.date, Math.ceil(lim.days));
    return { due, left: today ? daysBetween(today, due) : null };
}

// ===== 🐣 面板和數值紀錄（v0.13.78）=====
// 面板（[女修日常]）裡任務以外的「某某：…」是她現在的樣子（境界、靈根、氣血 120/120…）；
// 狀態欄裡「靈石 30」「名聲：12」這種也算數值。每一層讀一次，有變才記，畫成走勢、列出變化。

const NUM_RE = /^([-+]?\d[\d,]*(?:\.\d+)?)\s*(?:\/\s*(\d[\d,]*(?:\.\d+)?))?\s*(.*)$/;
const BAR_STAT = /^([\p{Script=Han}A-Za-z]{1,6})\s*[：:]?\s*([-+]?\d[\d,]*(?:\.\d+)?)(?:\s*\/\s*(\d[\d,]*(?:\.\d+)?))?\s*$/u;

const toNum = (s) => Number(String(s).replace(/,/g, ''));

/** 面板裡任務以外的欄位：[[名稱, 值]]（照面板的順序）。 */
export function panelFields(text) {
    const out = [];
    let inTask = false;
    for (const raw of String(text ?? '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, '').split('\n')) {
        const line = raw.trim();
        if (!line) continue;
        if (HEAD_RE.test(line)) { inTask = true; continue; }
        if (inTask && FIELD_RE.test(line)) continue;
        const pair = line.replace(/^[^\p{L}\p{N}]+/u, '').match(/^([^:：]{1,8})\s*[:：]\s*(.+)$/);
        if (!pair) continue;
        inTask = false;
        out.push([pair[1].trim(), pair[2].trim()]);
    }
    return out;
}

/** 「120/120」「48 / 120」「30」→ { n, max }；不是數字開頭的回傳 null。 */
export function readNumber(value) {
    const m = String(value ?? '').trim().match(NUM_RE);
    if (!m) return null;
    // 後面還有一大串字的（「3 件法器：…」）不算數值
    if (m[3] && m[3].length > 4) return null;
    return { n: toNum(m[1]), ...(m[2] ? { max: toNum(m[2]) } : {}) };
}

/** 一層的面板欄位、狀態欄裡的數值：{ panel: Map | null, bar: Map }。 */
function floorProfile(mes) {
    let panel = null;
    const bar = new Map();
    for (const b of blocksIn(mes)) {
        if (isStatusName(b.name)) {
            for (const seg of b.body.split(/[｜|\n]/).map((x) => x.trim())) {
                const m = seg.match(BAR_STAT);
                if (m && !/年|月|日|时|時/.test(m[1])) bar.set(m[1], m[3] ? `${m[2]}/${m[3]}` : m[2]);
            }
        } else if (isPanelName(b.name) && !NEW_TASK_RE.test(b.name) && !RESULT_RE.test(b.name)) {
            const fields = panelFields(b.body);
            if (fields.length) panel = new Map([...(panel ?? []), ...fields]);
        }
    }
    return { panel, bar };
}

/**
 * 整個聊天的面板和數值：
 *   profile：最新一層的面板欄位 [[名稱, 值]]，profileAt：哪一層
 *   stats：數值 [{ key, points: [{ index, when, n, max }]（有變才記）, n, max, delta（和第一次比） }]
 *   changes：文字欄位的變化 [{ key, steps: [{ index, when, value }] }]（變過的才列，例如境界突破）
 */
export function statsBook() {
    const chat = getChat();
    let profile = [];
    let profileAt = null;
    let lastPanel = new Map();
    const lastBar = new Map();
    const nums = new Map();
    const texts = new Map();
    for (const i of aiIndices()) {
        const mes = chat[i]?.mes ?? '';
        if (!/[\[<]/.test(mes)) continue;
        const { panel, bar: barMap } = floorProfile(mes);
        if (!panel && !barMap.size) continue;
        const bar = readStatusBar(mes);
        const at = { index: i, when: bar ? [bar.dateText, bar.time].filter(Boolean).join(' ') : '' };
        // 面板：沒有面板的那一層沿用上一個；狀態欄的數值一直更新
        if (panel) lastPanel = panel;
        for (const [k, v] of barMap) lastBar.set(k, v);
        profile = [...lastPanel.entries(), ...[...lastBar.entries()].filter(([k]) => !lastPanel.has(k))];
        profileAt = at;
        const map = new Map([...(panel ?? []), ...barMap]);
        for (const [key, value] of map) {
            const num = readNumber(value);
            if (num) {
                const list = nums.get(key) ?? [];
                const last = list[list.length - 1];
                if (!last || last.n !== num.n || last.max !== num.max) list.push({ ...at, ...num });
                nums.set(key, list);
            } else {
                const list = texts.get(key) ?? [];
                if (list[list.length - 1]?.value !== value) list.push({ ...at, value });
                texts.set(key, list);
            }
        }
    }
    const stats = [...nums.entries()].map(([key, points]) => {
        const last = points[points.length - 1];
        return { key, points, n: last.n, max: last.max, delta: last.n - points[0].n };
    });
    const changes = [...texts.entries()].filter(([, steps]) => steps.length > 1).map(([key, steps]) => ({ key, steps }));
    return { profile, profileAt, stats, changes };
}

/**
 * 面板的值放上人物卡的印章前先縮短（v0.13.79，使用者的卡：「《水（天灵根）｜极品灵根修炼 ×2；契合…》」整段蓋在卡上太長）：
 * 《名稱｜說明》只留名稱，剩下的《》拿掉，分號後面的說明不要，最多 30 字。完整的在任務分頁的面板裡看得到。
 */
export function cardValue(value) {
    let v = String(value ?? '').replace(/《([^》｜|]*)[｜|][^》]*》/g, '$1').replace(/[《》]/g, '');
    v = v.split(/[；;]/)[0].replace(/\s+/g, ' ').trim();
    return [...v].length > 30 ? `${[...v].slice(0, 30).join('')}…` : v;
}

/** 面板裡對得上人物卡欄位的：境界→realm、靈根→root、宗門→sect（{{user}} 的人物卡用）。 */
const CARD_KEYS = { realm: /^(?:境界|修为|修為)$/, root: /^(?:灵根|靈根|体质|體質)$/, sect: /^(?:宗门|宗門|门派|門派|职务|職務|名分)$/ };
export function panelCardFields() {
    const { profile, profileAt } = statsBook();
    const out = {};
    for (const [f, re] of Object.entries(CARD_KEYS)) {
        const hit = profile.find(([k]) => re.test(k));
        if (hit) out[f] = cardValue(hit[1]);
    }
    return Object.keys(out).length ? { fields: out, at: profileAt } : null;
}

/** 任務種類的排序：主線、支線、宗門差事…其他。 */
export const KIND_ORDER = ['主线', '支线', '节日限定', '宗门差事', '宗门任务', '师门任务', '日常', '奇遇', '悬赏', '隐藏任务'];
export function kindRank(kind) {
    const i = KIND_ORDER.indexOf(kind);
    return i === -1 ? KIND_ORDER.length : i;
}

// ===== 🦆 修真的說法（v0.13.78）：只換畫面上的字，送給模型的提示詞不變 =====
const WORDS = {
    'zh-TW': {
        'tab.items': '行囊', 'tab.notes': '黃曆／約定', 'tab.memories': '前塵', 'tab.diary': '手札',
        'track.time': '時辰', 'cal.todayIs': '故事裡的今日：{date}',
        'char.sec.now': '此刻', 'char.sec.person': '其人', 'char.sec.history': '過往', 'field.character.identity': '身份',
    },
    'zh-CN': {
        'tab.items': '行囊', 'tab.notes': '黄历／约定', 'tab.memories': '前尘', 'tab.diary': '手札',
        'track.time': '时辰', 'cal.todayIs': '故事里的今日：{date}',
        'char.sec.now': '此刻', 'char.sec.person': '其人', 'char.sec.history': '过往', 'field.character.identity': '身份',
    },
};
setOverlay((locale, key) => {
    const word = WORDS[locale]?.[key];
    return word !== undefined && xianxiaCard() ? word : undefined;
});
