// 🏮 變數卡（v0.13.82）：狀態欄由 MVU 變數畫、訊息裡沒有字時，日期、時辰、地點、任務讀變數。例子都是虛構的。
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
const require = createRequire(import.meta.url);
const { chromium } = require(require.resolve('playwright', { paths: [execSync('npm root -g').toString().trim()] }));

const URL = `http://127.0.0.1:${process.env.PORT ?? 8765}/tests/harness.html`;
const results = [];
const errors = [];
const check = (name, ok, extra = '') => results.push(`${ok ? 'PASS' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`);

const vars = (day, time, place, extra = {}) => ({ 身世: '散修', 当前日期: day, 当前时辰: time, 当前地点: place, 任务: {}, ...extra });
const upd = (...lines) => `\n<UpdateVariable>\n${lines.join('\n')}\n</UpdateVariable>`;
const ai = (mes, v, extra = {}) => ({ name: '沈言', is_user: false, mes, extra: {}, swipe_id: 0, ...(v ? { variables: [{ stat_data: v }] } : {}), ...extra });
const user = (mes) => ({ name: '小雨', is_user: true, mes, extra: {} });
const old = (more = {}) => ({ lovers_planner: { v: 2, status: 'ok', time: '下午', location: '某處', characters: ['沈言'], summary: '摘要', ops: [], events: [], date: '', at: 1000, ...more } });

const TASK = '[新任务]支线｜借伞｜向师兄借到伞｜不惊动守门人｜灵石 +10｜3 天｜无｜快去快回。[/新任务]';
const CHAT = [
  ai('註冊台', { ...vars(1, '辰时', '山门'), 身世: '未注册' }),                       // 0 還沒註冊
  user('出门。'),
  ai(`沈言把伞递过去。${upd("_.set('当前时辰', '辰时', '申时');//走路")}`, vars(1, '申时', '青云宗・山门')), // 2
  user('睡觉。'),
  // 4、6：舊樓層，MVU 清掉了變數，要照 <UpdateVariable> 推
  ai(`天亮了。${upd("_.set('当前日期', 1, 2);//过夜", "_.set('当前时辰', '申时', '卯时');//睡觉", "_.set('当前地点', '青云宗・听雨阁');//回房")}`),
  user('吃饭。'),
  ai(`喝粥。${upd("_.add('当前日期', 1);//又一天", "_.set('灵石', 100, 130);//打工")}`),
  user('去后山。'),
  ai('变量用别的方式更新，看不出来。'),                                               // 8 不猜
  user('问路。'),
  ai(`${TASK}${upd("_.set('当前日期', 3, 31);//闭关")}`, vars(31, '子时', '青云宗・后山', { 任务: { 借伞: { 类型: '支线', 目标: '向师兄借到伞', 完美: '不惊动守门人', 奖励: '灵石 +10', 时限: '3 天', 惩罚: '无', 系统的话: '快去快回。', 发布日: 30 } } })), // 10
];

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon') && !m.text().includes('Failed to load resource')) errors.push('console: ' + m.text()); });
CHAT[2].extra = old();
CHAT[4].extra = old();
CHAT[6].extra = old({ manual: true, by: 'manual' });
CHAT[8].extra = old();
await page.addInitScript((chat) => {
  window.__chat = chat;
  window.__presetSettings = { lovers_planner: { settingsVersion: 4, summary: { mode: 'manual' }, recall: { notes: false }, calendar: { enabled: true } } };
}, CHAT);
await page.goto(URL);
await page.waitForFunction(() => Boolean(document.getElementById('lp_wand_entry') && globalThis.loversPlannerInterceptor), null, { timeout: 15000 });

// ===== 1. 日期換算 =====
const days = await page.evaluate(async () => {
  const { dayText } = await import('/src/mvu.js');
  const c = await import('/src/calendars.js');
  c.setCalStyle({ type: 'custom', months: '端月、杏月、桃月、槐月、榴月、荷月、蘭月、桂月、菊月、陽月、葭月、臘月', monthDays: 30, yearLabel: '天衍曆{Y}年' });
  // 每一天寫成字、再讀回來，都要剛好比前一天多一天
  let bad = '';
  for (let n = 1; n <= 800; n++) {
    const p = c.isoToParts(c.parseStoryDate(dayText(n), ''));
    const t = 60 + n - 1;
    if (!p || p.y !== 3721 + Math.floor(t / 360) || p.m !== Math.floor((t % 360) / 30) + 1 || p.d !== (t % 30) + 1) { bad = `${n} ${dayText(n)} ${JSON.stringify(p)}`; break; }
  }
  return { one: dayText(1), year: dayText(301), arr: dayText([3, '第几天']), str: dayText('青岚历三年杏月初二'), none: [dayText(0), dayText(null), dayText(undefined), dayText('')].join('|'), bad };
});
check('day 1', days.one === '天衍历三七二一年桃月初一', days.one);
check('new year', days.year === '天衍历三七二二年端月初一', days.year);
check('[value, note] and text dates', days.arr.endsWith('桃月初三') && days.str === '青岚历三年杏月初二', JSON.stringify(days));
check('nothing to read', days.none === '|||', days.none);
check('800 days survive write → read', !days.bad, days.bad);

// ===== 2. 每一層讀到的 =====
const bars = await page.evaluate(async () => {
  const { varsBar } = await import('/src/mvu.js');
  return Object.fromEntries([0, 2, 4, 6, 8, 10].map((i) => [i, varsBar(i)]));
});
const line = (b) => (b ? `${b.dateText.slice(8)}/${b.time}/${b.place}` : 'null');
check('not registered → nothing', bars[0] === null);
check('own variables', line(bars[2]) === '桃月初一/申时/青云宗・山门', line(bars[2]));
check('cleaned floor replayed from the text', line(bars[4]) === '桃月初二/卯时/青云宗・听雨阁', line(bars[4]));
check('_.add, and unchanged values carry over', line(bars[6]) === '桃月初三/卯时/青云宗・听雨阁', line(bars[6]));
check('unknown floor is not guessed', bars[8] === null, line(bars[8]));
check('variables again after a gap', line(bars[10]) === '槐月初一/子时/青云宗・后山', line(bars[10]));

// ===== 3. 修真模式關著不動；打開後自動補回 =====
const snap = () => page.evaluate(async () => {
  const c = await import('/src/calendars.js');
  return Object.fromEntries([2, 4, 6, 8, 10].map((i) => { const e = window.__chat[i].extra.lovers_planner; return [i, e ? { day: e.date ? c.fullLabel(e.date) : '', time: e.time, location: e.location, at: e.at, summary: e.summary } : null]; }));
});
check('off: nothing changes', await page.evaluate(async () => (await import('/src/mvusync.js')).syncScenes()) === 0 && (await snap())[2].time === '下午');
await page.evaluate(async () => { (await import('/src/xianxia.js')).setXianxia(true); await window.__emit('chat_id_changed'); });
await page.waitForFunction(() => window.__chat[4].extra.lovers_planner.time === '卯时', null, { timeout: 8000 });
const s = await snap();
check('old summaries corrected', s[2].day.endsWith('桃月初一') && s[2].time === '申时' && s[4].day.endsWith('桃月初二') && s[4].location === '青云宗・听雨阁', JSON.stringify(s));
check('summary text and time stamp untouched', s[2].at === 1000 && s[2].summary === '摘要');
check('hand-written summary untouched', s[6].time === '下午' && s[6].day === '', JSON.stringify(s[6]));
check('unknown floor untouched', s[8].time === '下午', JSON.stringify(s[8]));
const again = await page.evaluate(async () => ({ n: (await import('/src/mvusync.js')).syncScenes(), d: (await import('/src/calendar.js')).entryDate(window.__chat[2].extra.lovers_planner) }));
check('second pass changes nothing', again.n === 0, String(again.n));
check('corrected date counts in the calendar', Boolean(again.d), again.d);

// ===== 4. 新的摘要：提示詞、寫回去的日期 =====
const made = await page.evaluate(async () => {
  window.__generateRaw = async () => JSON.stringify({ time: '下午', location: '某處', characters: ['沈言'], summary: '借傘', ops: [], date: '1-1-1', events: [] });
  const s = await import('/src/summarize.js');
  const prompt = (await s.buildL1Prompt(10)).prompt;
  s.enqueue(10);
  for (let k = 0; k < 80 && s.pendingCount(); k++) await new Promise((r) => setTimeout(r, 50));
  return prompt;
});
check('prompt gets date, hour, place', made.includes('天衍历三七二一年槐月初一') && made.includes('時辰: 子时') && made.includes('地點: 青云宗・后山'));
check('prompt has no variable update block', !made.includes('_.set(') && !made.includes('闭关'));
const ten = (await snap())[10];
check('new summary uses the variables', ten?.day.endsWith('槐月初一') && ten.time === '子时', JSON.stringify(ten));

// ===== 5. 摘要先寫好、變數後來才更新（順手寫、MVU 另外呼叫模型） =====
await page.evaluate(async () => {
  window.__chat[10].variables[0].stat_data.当前时辰 = '丑时';
  await window.__emit('mag_variable_update_ended');
});
await page.waitForFunction(() => window.__chat[10].extra.lovers_planner.time === '丑时', null, { timeout: 8000 });
check('late variable update picked up', true);

// ===== 6. 任務 =====
const book = await page.evaluate(async () => {
  const x = await import('/src/xianxia.js');
  const c = await import('/src/calendars.js');
  const a = x.questBook();
  const v = window.__chat[10].variables;
  delete window.__chat[10].variables;       // 沒有變數：只靠 [新任务] 那一行
  const b = x.questBook();
  window.__chat[10].variables = v;
  window.__chat[10].mes += '\n[任务结算]支线｜借伞｜完美｜〔灵石 +10〕｜不错。[/任务结算]';
  const d = x.questBook();
  const t = a.active[0] ?? {};
  return { n: a.active.length, t, due: t.due ? c.fullLabel(t.due) : '', text: b.active, done: d.active.length, results: d.results.length };
});
check('ongoing quest from variables', book.n === 1 && book.t.title === '借伞' && book.t.kind === '支线' && book.t.fields.完美 === '不惊动守门人' && !book.t.fields.惩罚, JSON.stringify(book.t));
check('deadline counts from the day it was given', book.due.endsWith('槐月初三') && book.t.left === 2, `${book.due} ${book.t.left}`);
check('one-line [新任务]', book.text.length === 1 && book.text[0].fields.时限 === '3 天' && book.text[0].fields.目标 === '向师兄借到伞', JSON.stringify(book.text));
check('settled quest removed', book.done === 0 && book.results === 1);

// ===== 7. 訊息裡有狀態欄的卡照舊 =====
const both = await page.evaluate(async () => {
  const m = window.__chat[10];
  const keep = m.mes;
  m.mes = '[状态栏]天衍历三七二一年｜榴月初五｜夏｜午时｜海城·客栈[/状态栏]\n正文';
  const bar = (await import('/src/xianxia.js')).floorBar(10);
  m.mes = keep;
  return bar;
});
check('status bar in the message wins', both.time === '午时' && both.place === '海城·客栈', JSON.stringify(both));

console.log(results.join('\n'));
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close();
if (errors.length || results.some((r) => r.startsWith('FAIL'))) process.exit(1);
