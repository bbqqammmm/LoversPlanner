// 變數卡的日期、時辰、地點（v0.13.82，使用者要求：合歡宗 10.0 的日期讀不到）
//
// 這種卡用 MagVarUpdate（MVU）：狀態欄是畫面從變數畫的，訊息裡沒有字可以讀。每則訊息各有一份變數，
// 存在 message.variables[swipe_id].stat_data（酒館助手的「訊息變數」）。
// 讀的欄位：当前日期（整數＝第幾天，或直接寫日期的字）、当前时辰、当前地点。身世是「未注册」時故事還沒開始，不讀。
//
// MVU 會清掉比較舊的樓層的變數（只留最近幾十則和每隔一段的快照）。清掉的那幾層從更早有變數的一層開始，
// 照訊息裡 <UpdateVariable> 的 _.set('当前日期', 1, 2) 往後算；中間有一層看不出來就不猜。

import { getChat, isAiMessage } from './chat.js';

/** 第 1 天＝天衍历三七二一年桃月初一，一年 12 個月、每月 30 天（合歡宗 10.0 的算法，見留言板 2026-12-06）。 */
const ERA = '天衍历';
const FIRST_YEAR = 3721;
const FIRST_DAY = 60; // 桃月初一是那一年的第 61 天
const MONTHS = ['端月', '杏月', '桃月', '槐月', '榴月', '荷月', '兰月', '桂月', '菊月', '阳月', '葭月', '腊月'];
const NUM = '〇一二三四五六七八九';

const KEYS = ['当前日期', '当前时辰', '当前地点'];

/** 有些卡的值寫成 [值, 說明]。 */
const plain = (v) => (Array.isArray(v) ? v[0] : v);

function monthDay(d) {
    if (d <= 10) return `初${d === 10 ? '十' : NUM[d]}`;
    if (d < 20) return `十${NUM[d - 10]}`;
    if (d === 20 || d === 30) return `${NUM[d / 10]}十`;
    return `二十${NUM[d - 20]}`;
}

/** 当前日期 → 「天衍历三七二一年桃月初一」。寫的本來就是日期的字就照抄；看不懂回傳 ''。 */
export function dayText(value) {
    const v = plain(value);
    if (typeof v === 'string' && !/^\s*\d+\s*$/.test(v)) return v.trim();
    const n = Number(v);
    if (v === null || v === undefined || v === '' || !Number.isInteger(n) || n < 1) return '';
    const t = FIRST_DAY + n - 1;
    const year = [...String(FIRST_YEAR + Math.floor(t / 360))].map((x) => NUM[x]).join('');
    return `${ERA}${year}年${MONTHS[Math.floor((t % 360) / 30)]}${monthDay((t % 30) + 1)}`;
}

/** 這則訊息（目前的 swipe）的 stat_data；沒有回傳 null。 */
export function floorVars(index) {
    const m = getChat()[index];
    if (!m) return null;
    const own = m.variables?.[m.swipe_id ?? 0]?.stat_data;
    if (own && typeof own === 'object') return own;
    // 酒館助手換了存法的話，問 MVU 自己
    try {
        const got = globalThis.Mvu?.getMvuData?.({ type: 'message', message_id: index })?.stat_data;
        return got && typeof got === 'object' && Object.keys(got).length ? got : null;
    } catch (e) {
        return null;
    }
}

function pick(vars) {
    if (!vars || !KEYS.some((k) => k in vars)) return null;
    return Object.fromEntries(KEYS.map((k) => [k, plain(vars[k])]));
}

/** 照訊息裡的 <UpdateVariable> 往後推；沒有那一段、或不是 _.set／_.add 的寫法回傳 null（不猜）。 */
function applyText(state, mes) {
    const blocks = [...String(mes ?? '').matchAll(/<UpdateVariable>([\s\S]*?)(?:<\/UpdateVariable>|$)/gi)].map((m) => m[1]);
    if (!blocks.length || blocks.some((b) => /<JSONPatch>/i.test(b))) return null;
    const next = { ...state };
    for (const m of blocks.join('\n').matchAll(/_\.(set|add)\(\s*['"]([^'"]+)['"]\s*,([^\n]*?)\)\s*;/g)) {
        if (!KEYS.includes(m[2])) continue;
        const args = [...m[3].matchAll(/'([^']*)'|"([^"]*)"|(-?\d+(?:\.\d+)?)/g)].map((a) => a[1] ?? a[2] ?? Number(a[3]));
        if (!args.length) return null;
        const v = args[args.length - 1];
        next[m[2]] = m[1] === 'add' ? Number(next[m[2]]) + Number(v) : v;
    }
    return next;
}

/** 第 index 層結束時的日期、時辰、地點（原始值）；不知道回傳 null。 */
function sceneVars(index) {
    const chat = getChat();
    let base = index;
    let vars = null;
    for (; base >= 0 && !vars; base--) {
        vars = floorVars(base);
        if (vars) break;
        // 這一層沒有變數、也沒有寫改了什麼：前面的不能沿用
        if (isAiMessage(chat[base]) && !/<UpdateVariable>/i.test(chat[base].mes)) return null;
    }
    if (!vars || plain(vars.身世) === '未注册') return null;
    let state = pick(vars);
    for (let i = base + 1; state && i <= index; i++) if (isAiMessage(chat[i])) state = applyText(state, chat[i].mes);
    return state;
}

/** 照變數排出來的狀態欄（和 xianxia.readStatusBar 同一種格式）；沒有回傳 null。 */
export function varsBar(index) {
    const s = sceneVars(index);
    if (!s) return null;
    const str = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
    const bar = { dateText: dayText(s.当前日期), time: str(s.当前时辰, 30), place: str(s.当前地点, 60), season: '' };
    return bar.dateText || bar.time || bar.place ? bar : null;
}
