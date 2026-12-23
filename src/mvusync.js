// 變數卡：把摘要記的日期、時辰、地點對回變數（v0.13.82）
//
// 兩種時候會對不上：
//   1. 更新前就摘要好的樓層，日期是模型猜的。
//   2. 摘要寫好的時候，MVU 還沒把這一層的變數算完（主模型順手寫、MVU 另外呼叫模型更新變數）。
// 只改日期、時辰、地點，不呼叫模型，也不動摘要的時間（at），所以章不會變過期。使用者自己寫、改過的摘要不碰。

import { ctx, LOG_PREFIX } from './util.js';
import { aiIndices, getChat, getEntry, saveChatSoon, setEntry } from './chat.js';
import { getSettings, isTracked } from './settings.js';
import { calendarOn, entryDate, onCalendarChange, readDate } from './calendar.js';
import { isActive, notify, onSummaryChange } from './summarize.js';
import { refreshDigestMeta } from './compress.js';
import { readStatusBar, xianxiaOn } from './xianxia.js';
import { varsBar } from './mvu.js';
import { renderAllBlocks } from './ui/message.js';

/** 對一次；回傳改了幾層。 */
export function syncScenes() {
    if (!isActive() || !xianxiaOn()) return 0;
    const chat = getChat();
    const changed = [];
    for (const i of aiIndices()) {
        const e = getEntry(i);
        if (e?.status !== 'ok' || e.manual || readStatusBar(chat[i].mes)) continue;
        const bar = varsBar(i);
        if (!bar) continue;
        const patch = {};
        if (isTracked('time') && bar.time && bar.time !== e.time) patch.time = bar.time;
        if (isTracked('location') && bar.place && bar.place !== e.location) patch.location = bar.place;
        const date = calendarOn() && bar.dateText ? readDate(bar.dateText) : '';
        if (date && date !== entryDate(e)) Object.assign(patch, { date, dateAt: Date.now() });
        if (!Object.keys(patch).length) continue;
        setEntry(i, { ...e, ...patch });
        changed.push(i);
    }
    if (!changed.length) return 0;
    refreshDigestMeta();
    saveChatSoon();
    notify(changed[changed.length - 1]);
    if (changed.length > 1) renderAllBlocks();
    return changed.length;
}

let timer = null;

/** 等一下再對（MVU 也要時間寫變數）；連續叫只做最後一次。 */
export function scheduleSceneSync() {
    clearTimeout(timer);
    timer = setTimeout(() => {
        try { syncScenes(); } catch (e) { console.error(LOG_PREFIX, '對變數的日期失敗', e); }
    }, 1500);
}

export function initSceneSync() {
    const c = ctx();
    if (c?.eventSource && c.eventTypes) {
        const ev = c.eventTypes;
        for (const name of [ev.CHAT_CHANGED, ev.MESSAGE_RECEIVED, ev.MESSAGE_SWIPED, 'mag_variable_update_ended']) {
            if (name) c.eventSource.on(name, scheduleSceneSync);
        }
    }
    onSummaryChange(scheduleSceneSync);
    onCalendarChange(scheduleSceneSync);
    scheduleSceneSync();
}
