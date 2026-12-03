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

const bar = (date, md, time, place) => `[状态栏]青岚历${date}年｜${md}｜春｜${time}｜${place}｜⏳2 日后花朝｜门规｜灵石 30[/状态栏]`;
const panel = (tasks) => `[女修日常]\n身世：散修\n境界：炼气期一层\n气血：120/120\n${tasks}\n[/女修日常]`;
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
${panel('🚩 主线：寻找灵泉\n目标：找到后山灵泉\n时限：2 天\n🔹 支线：替师兄抄经\n目标：抄完三卷\n时限：2 个时辰')}`;
const AI5 = `${bar('二〇一七', '杏月十七', '酉时', '海城·藏经阁')}
<content>
灵泉找到了，沈言笑着揉她的头。
[任务结算]主线｜寻找灵泉｜完美｜〔系统积分 +60〕〔灵石 +20〕｜做得不错[/任务结算]
</content>
${panel('🔹 支线：替师兄抄经\n目标：抄完三卷\n时限：1 个时辰')}`;

const CHAT = [
  { name: '小雨', is_user: true, mes: '出门。', send_date: 'd0', extra: {} },
  { name: '沈言', is_user: false, mes: AI1, send_date: 'd1', extra: {} },
  { name: '小雨', is_user: true, mes: '去后山。', send_date: 'd2', extra: {} },
  { name: '沈言', is_user: false, mes: AI3, send_date: 'd3', extra: {} },
  { name: '小雨', is_user: true, mes: '回去。', send_date: 'd4', extra: {} },
  { name: '沈言', is_user: false, mes: AI5, send_date: 'd5', extra: {} },
];

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1000, height: 900 } });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) errors.push('console: ' + m.text()); });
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
check('date from status bar', entries.map((e) => e.date).join() === '青岚曆二〇一七年 杏月15日,青岚曆二〇一七年 杏月16日,青岚曆二〇一七年 杏月17日', JSON.stringify(entries));

// ===== 4. 任務簿 =====
const book = await page.evaluate(async () => (await import('/src/xianxia.js')).questBook());
check('active: settled quest removed, side quest kept', book.active.map((x) => `${x.kind}:${x.title}`).join() === '支线:替师兄抄经', JSON.stringify(book.active));
check('active quest keeps detail from when it was given', book.active[0]?.fields?.目标 === '抄完三卷' && book.active[0].fields.时限 === '1 个时辰');
check('results with rating and rewards', book.results.length === 1 && book.results[0].rating === '完美' && book.results[0].rewards.join() === '系统积分 +60,灵石 +20' && book.results[0].comment === '做得不错', JSON.stringify(book.results));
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
check('deadline from 时限', due.title === '寻找灵泉' && due.due.endsWith('杏月18日') && due.left === 3, JSON.stringify(due));
check('panel quest gets 完美/奖励 from the new-quest block', due.fields?.完美 === '不惊动守山兽' && due.fields?.奖励 === '灵石 +20', JSON.stringify(due.fields));

// ===== 5. 任務分頁 =====
await page.evaluate(() => { document.getElementById('extensionsMenu').style.display = ''; });
await page.click('#lp_wand_entry');
await page.click('[data-tab="quests"]');
const tab = await page.textContent('[data-role="quests"]');
check('quests tab lists all three parts', tab.includes('替师兄抄经') && tab.includes('寻找灵泉') && tab.includes('〔系统积分 +60〕') && tab.includes('一盏清茶') && tab.includes('不會送給角色'), tab.slice(0, 200));
// 關掉修真模式：分頁不見，面板照原本的方式處理（狀態欄方括號照樣跳過，新任務留在正文）
await page.click('[data-tab="settings"]');
await page.evaluate(() => document.querySelectorAll('details.lp-sec').forEach((d) => { d.open = true; }));
await page.click('input[data-xianxia]');
const off = await page.evaluate(async (mes) => {
  const { cleanForSummary } = await import('/src/filter.js');
  return { tab: Boolean(document.querySelector('[data-tab="quests"]')), text: cleanForSummary(mes) };
}, AI1);
check('toggle off hides the tab', off.tab === false);
check('off: bracket status bar still skipped', !off.text.includes('状态栏') && off.text.includes('寻找灵泉'), off.text.slice(0, 120));

console.log(results.join('\n'));
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close();
