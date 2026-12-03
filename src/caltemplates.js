// 📅 曆法模板（v0.13.80，使用者要求：同一套年月設定不想每張卡、每個新版本都重打一次）。
// 曆法和修真模式是跟著角色卡（頭像）存的，卡換了版本頭像就換了，設定要重來。
// 模板存在全域設定 settings.calendarTemplates（只在使用者自己的酒館裡），套用＝把曆法＋修真模式寫進這張卡。
import { getSettings, saveSettings } from './settings.js';
import { calStyle, setCalStyle } from './calendars.js';
import { setXianxia, xianxiaOn } from './xianxia.js';
import { currentLocale } from './i18n.js';
import { characterKey } from './scope.js';

// 內建一套通用的：仙俠故事常見的月份別稱，每月 30 天。不放任何一張卡專屬的名字。
const BUILTIN = [{
    id: 'builtin:xianxia',
    builtin: true,
    name: { 'zh-TW': '仙俠・月份別稱（每月 30 天）', 'zh-CN': '仙侠・月份别称（每月 30 天）', en: 'Xianxia · named months (30 days each)' },
    months: {
        'zh-TW': ['端月', '杏月', '桃月', '槐月', '榴月', '荷月', '蘭月', '桂月', '菊月', '陽月', '葭月', '臘月'],
        'zh-CN': ['端月', '杏月', '桃月', '槐月', '榴月', '荷月', '兰月', '桂月', '菊月', '阳月', '葭月', '腊月'],
    },
    style: { type: 'custom', era: '', monthDays: 30, yearLabel: '{Y}年' },
    xianxia: true,
}];

function pick(map) {
    const loc = currentLocale();
    return map[loc] ?? map['zh-TW'];
}

function saved() {
    const list = getSettings().calendarTemplates;
    return Array.isArray(list) ? list.filter((x) => x && typeof x === 'object' && x.id && x.style) : [];
}

/** 所有模板（自己存的在前、內建的在後）：[{id, name, builtin, style, xianxia}]。 */
export function calTemplates() {
    const own = saved().map((x) => ({ ...x, builtin: false }));
    const inner = BUILTIN.map((b) => ({
        id: b.id, builtin: true, name: pick(b.name),
        style: { ...b.style, months: pick(b.months) }, xianxia: b.xianxia,
    }));
    return [...own, ...inner];
}

const STYLE_KEYS = ['type', 'era', 'months', 'monthDays', 'yearLabel'];

/** 把這張卡現在的曆法＋修真模式存成模板；同名的蓋過去。回傳模板，沒有名字就回 null。 */
export function saveCalTemplate(name) {
    const nm = String(name ?? '').trim().slice(0, 40);
    if (!nm) return null;
    const st = calStyle();
    const style = Object.fromEntries(STYLE_KEYS.map((k) => [k, k === 'months' ? [...st.months] : st[k]]));
    const s = getSettings();
    const list = saved();
    const old = list.find((x) => x.name === nm);
    const tpl = { id: old?.id ?? `tpl:${Date.now().toString(36)}`, name: nm, style, xianxia: xianxiaOn() };
    // 換一個新的陣列（預設值的陣列不能直接改）
    s.calendarTemplates = old ? list.map((x) => (x.id === old.id ? tpl : x)) : [...list, tpl];
    saveSettings();
    return tpl;
}

export function deleteCalTemplate(id) {
    const s = getSettings();
    const list = saved();
    if (!list.some((x) => x.id === id)) return false;
    s.calendarTemplates = list.filter((x) => x.id !== id);
    saveSettings();
    return true;
}

/** 套用到這張卡：曆法、修真模式，順便打開行事曆。沒開卡（沒有頭像）就不動。 */
export function applyCalTemplate(id) {
    const tpl = calTemplates().find((x) => x.id === id);
    if (!tpl || !characterKey()) return false;
    const st = tpl.style;
    setCalStyle({
        type: st.type ?? 'custom', era: st.era ?? '', months: (st.months ?? []).join('、'),
        monthDays: Number(st.monthDays) || 30, yearLabel: st.yearLabel ?? '',
    });
    setXianxia(Boolean(tpl.xianxia));
    const s = getSettings();
    if (s.calendar && !s.calendar.enabled) {
        s.calendar.enabled = true;
        saveSettings();
    }
    return true;
}

/** 這張卡現在的設定跟哪個模板一樣（顯示「現在用的是…」）。 */
export function currentCalTemplate() {
    const st = calStyle();
    const x = xianxiaOn();
    return calTemplates().find((t) => {
        const s = t.style;
        if ((s.type ?? 'custom') !== st.type || Boolean(t.xianxia) !== x) return false;
        if (st.type === 'custom') {
            return (s.months ?? []).join('、') === st.months.join('、')
                && (Number(s.monthDays) || 30) === st.monthDays && (s.yearLabel ?? '') === st.yearLabel;
        }
        return (s.era ?? '') === st.era;
    }) ?? null;
}
