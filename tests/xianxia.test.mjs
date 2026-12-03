// 🏮 修真模式（v0.13.77）：日期、時辰、地點照狀態欄；面板、任務、成就不送去摘要，另外記在「任務」分頁。
// 例子都是虛構的（沈言／小雨、海城）。
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
const require = createRequire(import.meta.url);
const { chromium } = require(require.resolve('playwright', { paths: [execSync('npm root -g').toString().trim()] }));

const URL = `http://127.0.0.1:${process.env.PORT ?? 8765}/tests/harness.html`;
const results = [];
const errors = [];
const check = (name, ok, extra = '') => results.push(`${ok ? 'PASS' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`);

const bar = (date, md, time, place, stone = 30) => `[状态栏]青岚历${date}年｜${md}｜春｜${time}｜${place}｜⏳2 日后花朝｜门规｜灵石 ${stone}[/状态栏]`;
const panel = (tasks, realm = '炼气期一层', hp = '120/120') => `[女修日常]\n身世：散修\n宗门：青云宗·外门弟子\n境界：${realm}\n灵根：《水木双灵根｜修炼 ×2；契合水属性功法》\n气血：${hp}\n${tasks}\n情缘：沈言\n[/女修日常]`;
const AI1 = `${bar('二〇一七', '杏月十五', '申时三刻', '海城外·听潮亭')}
<content>
沈言抬眼看她，把伞递过去。[系统]叮——[/系统]
[新任务]
主线：寻找灵泉
目标：找到后山灵泉
完美：不惊动守山兽
奖励：灵石 +20
时限：3 天
惩罚：灵力 -10
</content>
${panel('🚩 主线：寻找灵泉\n目标：找到后山灵泉\n时限：3 天')}`;
const AI3 = `${bar('二〇一七', '杏月十六', '辰时', '后山·灵泉边')}
<content>
小雨蹲在泉边，沈言替她挡着风。
【成就：（🍵）一盏清茶｜条件：陪师兄喝完一壶茶｜奖励：灵石 +5｜评价：好耐心】
[新任务]
支线：替师兄抄经
目标：抄完三卷
时限：2 个时辰
</content>
${panel('🚩 主线：寻找灵泉\n目标：找到后山灵泉\n时限：2 天\n🔹 支线：替师兄抄经\n目标：抄完三卷\n时限：2 个时辰', '炼气期一层', '100/120')}`;
const AI5 = `${bar('二〇一七', '杏月十七', '酉时', '海城·藏经阁', 45)}
<content>
灵泉找到了，沈言笑着揉她的头。
[任务结算]主线｜寻找灵泉｜完美｜〔系统积分 +60〕〔灵石 +20〕｜做得不错[/任务结算]
</content>
${panel('🔹 支线：替师兄抄经\n目标：抄完三卷\n时限：1 个时辰', '炼气期二层', '110/120')}`;
const AI7 = `${bar('二〇一七', '杏月十八', '戌时', '海城·藏经阁', 45)}\n<content>\n宗门考核。\n[任务结算]宗门差事｜打扫藏经阁｜良好｜〔贡献 +5〕[/任务结算]\n[任务结算]支线｜替师兄抄经｜完美｜〔灵石 +5〕[/任务结算]\n</content>`;

const CHAT = [
  { name: '小雨', is_user: true, mes: '出门。', send_date: 'd0', extra: {} },
  { name: '沈言', is_user: false, mes: AI1, send_date: 'd1', extra: {} },
  { name: '小雨', is_user: true, mes: '去后山。', send_date: 'd2', extra: {} },
  { name: '沈言', is_user: false, mes: AI3, send_date: 'd3', extra: {} },
  { name: '小雨', is_user: true, mes: '回去。', send_date: 'd4', extra: {} },
  { name: '沈言', is_user: false, mes: AI5, send_date: 'd5', extra: {} },
  { name: '小雨', is_user: true, mes: '考核。', send_date: 'd6', extra: {} },
  { name: '沈言', is_user: false, mes: AI7, send_date: 'd7', extra: {} },
];

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1000, height: 900 } });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon') && !m.text().includes('Failed to load resource')) errors.push('console: ' + m.text()); });
await page.addInitScript((chat) => {
  window.__chat = chat;
  window.__presetSettings = { lovers_planner: { settingsVersion: 4, summary: { mode: 'manual' }, recall: { notes: false }, calendar: { enabled: true } } };
}, CHAT);
await page.goto(URL);
await page.waitForFunction(() => Boolean(document.getElementById('lp_wand_entry') && globalThis.loversPlannerInterceptor), null, { timeout: 15000 });

// ===== 1. 年份讀得懂一個字一個字的中文數字 =====
const nums = await page.evaluate(async () => {
  const c = await import('/src/calendars.js');
  const C = { type: 'custom', era: '', months: ['端月', '杏月', '桃月'], monthDays: 30, yearLabel: '青岚曆{Y}年' };
  const p = (s) => c.isoToParts(c.parseStoryDate(s, '', C), C);
  return {
    digits: p('青岚历二〇一七年杏月十五'),
    big: p('三千七百二十一年桃月初二'),
    hundred: p('一百零五年端月三十'),
    label: c.fullLabel(c.partsToIso({ y: 2017, m: 2, d: 15 }, C), C),
  };
});
check('digit-by-digit year', JSON.stringify(nums.digits) === JSON.stringify({ y: 2017, m: 2, d: 15, leap: false }), JSON.stringify(nums.digits));
check('year with 千百', nums.big?.y === 3721 && nums.big.m === 3 && nums.big.d === 2, JSON.stringify(nums.big));
check('year with 百零', nums.hundred?.y === 105 && nums.hundred.d === 30, JSON.stringify(nums.hundred));
check('{Y} writes Chinese digits', nums.label.startsWith('青岚曆二〇一七年'), nums.label);

// ===== 2. 讀狀態欄、拿掉面板 =====
const parsed = await page.evaluate(async (mes) => {
  const x = await import('/src/xianxia.js');
  return { bar: x.readStatusBar(mes), strip: x.stripPanels(mes), kv: x.readStatusBar('[状态栏]日期：杏月初二｜时间：子时｜地点：海城·客栈[/状态栏]') };
}, AI1);
check('status bar date', parsed.bar?.dateText === '青岚历二〇一七年杏月十五', JSON.stringify(parsed.bar));
check('status bar shichen and place', parsed.bar?.time === '申时三刻' && parsed.bar.place === '海城外·听潮亭', JSON.stringify(parsed.bar));
check('key-value status bar', parsed.kv?.time === '子时' && parsed.kv.place === '海城·客栈' && parsed.kv.dateText === '杏月初二', JSON.stringify(parsed.kv));
check('panels stripped, story kept', !/状态栏|女修日常|新任务|境界|寻找灵泉/.test(parsed.strip) && parsed.strip.includes('把伞递过去') && parsed.strip.includes('[系统]叮'), parsed.strip);

// ===== 3. 打開修真模式、摘要 =====
await page.evaluate(async () => {
  const c = await import('/src/calendars.js');
  c.setCalStyle({ type: 'custom', months: '端月、杏月、桃月、槐月', monthDays: 30, yearLabel: '青岚曆{Y}年' });
  (await import('/src/xianxia.js')).setXianxia(true);
  // 模型故意寫錯：日期是第 1 年、時間是「下午」
  window.__generateRaw = async () => JSON.stringify({ time: '下午', location: '某處', characters: ['沈言'], summary: '摘要', ops: [], date: '1-1-1', events: [] });
});
const prompt = await page.evaluate(async () => (await import('/src/summarize.js')).buildL1Prompt(3));
check('prompt asks for 十二時辰', prompt.prompt.includes('十二時辰'));
check('prompt has status reference', prompt.prompt.includes('時辰: 辰时') && prompt.prompt.includes('地點: 后山·灵泉边'), prompt.prompt.slice(0, 400));
check('prompt has no panels or achievements', !/女修日常|境界：|【成就|替师兄抄经|\[状态栏\]/.test(prompt.prompt));
for (const i of [1, 3, 5]) await page.evaluate(async (i) => (await import('/src/summarize.js')).enqueue(i), i);
for (let k = 0; k < 100; k++) {
  await new Promise((r) => setTimeout(r, 100));
  if (await page.evaluate(async () => (await import('/src/summarize.js')).pendingCount()) === 0) break;
}
const entries = await page.evaluate(async () => {
  const c = await import('/src/calendars.js');
  return [1, 3, 5].map((i) => {
    const e = window.__chat[i].extra?.lovers_planner ?? {};
    return { time: e.time, location: e.location, date: e.date ? c.fullLabel(e.date) : '' };
  });
});
check('time from status bar', entries.map((e) => e.time).join() === '申时三刻,辰时,酉时', JSON.stringify(entries));
check('place from status bar', entries[1].location === '后山·灵泉边', JSON.stringify(entries));
check('date from status bar', entries.map((e) => e.date).join() === '青岚曆二〇一七年 杏月十五,青岚曆二〇一七年 杏月十六,青岚曆二〇一七年 杏月十七', JSON.stringify(entries));

// ===== 4. 任務簿 =====
const book6 = await page.evaluate(async () => {
  // 先看到第 5 層為止：主線結算了、支線還在
  const chat = window.__chat;
  const keep = chat.slice();
  chat.length = 6;
  const b = (await import('/src/xianxia.js')).questBook();
  chat.push(...keep.slice(6));
  return b;
});
check('active: settled quest removed, side quest kept', book6.active.map((x) => `${x.kind}:${x.title}`).join() === '支线:替师兄抄经', JSON.stringify(book6.active));
check('active quest keeps detail from when it was given', book6.active[0]?.fields?.目标 === '抄完三卷' && book6.active[0].fields.时限 === '1 个时辰');
const book = await page.evaluate(async () => (await import('/src/xianxia.js')).questBook());
const main = book.results.find((r) => r.title === '寻找灵泉');
check('results with rating and rewards', book.results.length === 3 && main?.rating === '完美' && main.rewards.join() === '系统积分 +60,灵石 +20' && main.comment === '做得不错', JSON.stringify(book.results));
check('all quests settled → nothing active', book.active.length === 0, JSON.stringify(book.active));
check('achievement recorded', book.achievements.length === 1 && book.achievements[0].name === '（🍵）一盏清茶' && book.achievements[0].fields.评价 === '好耐心', JSON.stringify(book.achievements));
const due = await page.evaluate(async () => {
  // 只看第一層：主線還在進行，期限＝杏月十五＋3 天
  const chat = window.__chat;
  const keep = chat.slice();
  chat.length = 2;
  const b = (await import('/src/xianxia.js')).questBook();
  chat.push(...keep.slice(2));
  const c = await import('/src/calendars.js');
  return { title: b.active[0]?.title, due: b.active[0]?.due ? c.fullLabel(b.active[0].due) : '', left: b.active[0]?.left, fields: b.active[0]?.fields };
});
check('deadline from 时限', due.title === '寻找灵泉' && due.due.endsWith('杏月十八') && due.left === 3, JSON.stringify(due));
check('panel quest gets 完美/奖励 from the new-quest block', due.fields?.完美 === '不惊动守山兽' && due.fields?.奖励 === '灵石 +20', JSON.stringify(due.fields));

// ===== 5. 🐣 面板、數值、人物欄位 =====
const sb = await page.evaluate(async () => {
  const x = await import('/src/xianxia.js');
  const { buildL1Prompt } = await import('/src/summarize.js');
  return { sb: x.statsBook(), card: x.panelCardFields(), prompt: (await buildL1Prompt(5)).prompt };
});
const hp = sb.sb.stats.find((x) => x.key === '气血');
const stone = sb.sb.stats.find((x) => x.key === '灵石');
check('hp history only records changes', hp?.points.map((p) => p.n).join() === '120,100,110' && hp.max === 120 && hp.delta === -10, JSON.stringify(hp));
check('status-bar number tracked', stone?.points.map((p) => `${p.n}@${p.index}`).join() === '30@1,45@5' && stone.delta === 15, JSON.stringify(stone));
check('realm change recorded', JSON.stringify(sb.sb.changes.map((c) => [c.key, c.steps.map((x) => x.value)])) === JSON.stringify([['境界', ['炼气期一层', '炼气期二层']]]), JSON.stringify(sb.sb.changes));
check('profile is the latest panel, tasks excluded', sb.sb.profileAt?.index === 7 && sb.sb.profile.some(([k, v]) => k === '情缘' && v === '沈言') && !sb.sb.profile.some(([k]) => /目标|时限|主线|支线/.test(k)), JSON.stringify(sb.sb.profile));
check('panel → card fields', sb.card?.fields?.realm === '炼气期二层' && sb.card.fields.root === '水木双灵根' && sb.card.fields.sect === '青云宗·外门弟子', JSON.stringify(sb.card));
check('prompt asks for realm/root/sect', sb.prompt.includes('realm：境界') && sb.prompt.includes('sect：宗門') && sb.prompt.includes('"realm": "…"'));

// ===== 6. 任務分頁、🦆 說法 =====
await page.evaluate(async () => {
  const n = await import('/src/notes.js');
  n.addNoteManual('character', { name: '小雨' });
  n.addNoteManual('character', { name: '沈言', realm: '金丹初期' });
});
await page.evaluate(() => { document.getElementById('extensionsMenu').style.display = ''; });
await page.click('#lp_wand_entry');
const words = await page.evaluate(() => [...document.querySelectorAll('.lp-tab')].map((b) => b.textContent.trim()).join('|'));
check('xianxia wording on tabs', words.includes('行囊') && words.includes('黃曆／約定') && words.includes('前塵') && words.includes('任務'), words);
await page.click('[data-tab="quests"]');
let tab = await page.textContent('[data-role="quests"]');
check('quests tab: profile, stats, changes', tab.includes('📜 面板') && tab.includes('水木双灵根') && tab.includes('📈 數值走勢') && tab.includes('比一開始 -10') && tab.includes('炼气期一层 → 炼气期二层'), tab.replace(/\s+/g, ' ').slice(0, 300));
const order = await page.evaluate(() => [...document.querySelectorAll('[data-role="quests"] .lp-quest-group[data-fold-key^="quest:kind:"] .lp-note-title')].map((x) => x.textContent).join(','));
check('settled grouped by kind, main first', order === '主线,支线,宗门差事', order);
check('groups folded with a preview', tab.includes('寻找灵泉（完美）') && !tab.includes('〔系统积分 +60〕'));
await page.click('[data-key="quest:kind:主线"]');
tab = await page.textContent('[data-role="quests"]');
check('open a group shows rewards', tab.includes('〔系统积分 +60〕') && tab.includes('做得不错'));
check('sparkline drawn', await page.locator('[data-role="quests"] svg.lp-spark').count() >= 2);
// 人物卡：小雨（user）照面板；沈言照模型記的
await page.click('[data-tab="characters"]');
for (let k = 0; k < 5; k++) {
  const head = page.locator('.lp-note-card.lp-folded .lp-row-head').first();
  if (!(await head.count())) break;
  await head.click();
}
const cards = await page.evaluate(() => [...document.querySelectorAll('.lp-char-card')].map((c) => c.textContent.replace(/\s+/g, ' ')));
const yu = cards.find((c) => c.includes('小雨')) ?? '';
check('user card shows realm from panel', yu.includes('炼气期二层') && yu.includes('水木双灵根') && yu.includes('📜'), yu.slice(0, 200));
check('other card shows recorded realm', cards.some((c) => c.includes('沈言') && c.includes('金丹初期')), cards.join(' / ').slice(0, 200));
check('xianxia card section names', yu.includes('此刻') || yu.includes('其人') || yu.includes('過往') || !/現在|這個人|經歷/.test(yu), yu.slice(0, 200));

// 關掉修真模式：分頁不見，面板照原本的方式處理（狀態欄方括號照樣跳過，新任務留在正文）
await page.click('[data-tab="settings"]');
await page.evaluate(() => document.querySelectorAll('details.lp-sec').forEach((d) => { d.open = true; }));
const fieldsOn = await page.evaluate(() => Boolean(document.querySelector('input[data-path="track.fields.realm"]')));
check('realm checkbox shown in xianxia mode', fieldsOn);
await page.click('input[data-xianxia]');
const off = await page.evaluate(async (mes) => {
  const { cleanForSummary } = await import('/src/filter.js');
  const { buildL1Prompt } = await import('/src/summarize.js');
  const c = await import('/src/calendars.js');
  return {
    tab: Boolean(document.querySelector('[data-tab="quests"]')), text: cleanForSummary(mes),
    tabs: [...document.querySelectorAll('.lp-tab')].map((b) => b.textContent.trim()).join('|'),
    realmBox: Boolean(document.querySelector('input[data-path="track.fields.realm"]')),
    prompt: (await buildL1Prompt(5)).prompt,
    day: c.fullLabel(window.__chat[1].extra.lovers_planner.date),
  };
}, AI1);
check('toggle off hides the tab', off.tab === false);
check('off: wording back', off.tabs.includes('物件') && !off.tabs.includes('行囊'), off.tabs);
check('off: no realm field asked or shown', !off.prompt.includes('realm') && !off.realmBox);
check('off: day shown as number again', off.day.endsWith('杏月15日'), off.day);
check('off: bracket status bar still skipped', !off.text.includes('状态栏') && off.text.includes('寻找灵泉'), off.text.slice(0, 120));

console.log(results.join('\n'));
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close();
