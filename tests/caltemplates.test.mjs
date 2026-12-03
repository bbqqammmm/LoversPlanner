// 📅 曆法模板（v0.13.80）：在一張卡上存成模板，換一張卡（或同一張卡的新版本，頭像不同）一選就套上曆法＋修真模式。
// 例子都是虛構的（沈言／小雨、青岚曆）。
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
const require = createRequire(import.meta.url);
const { chromium } = require(require.resolve('playwright', { paths: [execSync('npm root -g').toString().trim()] }));

const URL = `http://127.0.0.1:${process.env.PORT ?? 8765}/tests/harness.html`;
const results = [];
const errors = [];
const check = (name, ok, extra = '') => results.push(`${ok ? 'PASS' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`);

const CHAT = [
  { name: '小雨', is_user: true, mes: '出门。', send_date: 'd0', extra: {} },
  { name: '沈言', is_user: false, mes: '沈言把伞递给她。', send_date: 'd1', extra: {} },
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

const openSettings = async () => {
  await page.click('[data-tab="settings"]');
  await page.evaluate(() => document.querySelectorAll('details.lp-sec').forEach((d) => { d.open = true; }));
};
const state = () => page.evaluate(async () => {
  const c = await import('/src/calendars.js');
  const x = await import('/src/xianxia.js');
  const { getSettings } = await import('/src/settings.js');
  const st = c.calStyle();
  const sel = document.querySelector('select[data-cal-template]');
  return {
    type: st.type, months: st.months.join('、'), monthDays: st.monthDays, yearLabel: st.yearLabel, since: st.since ?? null,
    xianxia: x.xianxiaOn(), enabled: getSettings().calendar.enabled,
    templates: getSettings().calendarTemplates,
    selected: sel?.value ?? null,
    options: sel ? [...sel.options].map((o) => o.textContent) : [],
    chips: [...document.querySelectorAll('.lp-cal-tpl .lp-chip')].map((n) => n.textContent.trim()),
    notes: [...document.querySelectorAll('.lp-cal-tpl .lp-note')].map((n) => n.textContent).join(' / '),
  };
});
const switchCard = (avatar) => page.evaluate((a) => { window.__characters = [{ name: '沈言', avatar: a }]; }, avatar);

// ===== 1. 第一張卡：設好曆法、開修真模式，存成模板 =====
await page.evaluate(async () => {
  const c = await import('/src/calendars.js');
  const x = await import('/src/xianxia.js');
  c.setCalStyle({ type: 'custom', months: '端月、杏月、桃月、槐月', monthDays: 28, yearLabel: '青岚曆{Y}年' });
  x.setXianxia(true);
});
await page.click('#lp_wand_entry');
await openSettings();
const first = await state();
check('template picker shown', first.options.length >= 2 && first.options.some((o) => o.includes('仙俠')), first.options.join('|'));
check('nothing matches yet', first.selected === '', first.selected);

// 沒名字不存
await page.click('[data-action="cal-tpl-save"]');
check('empty name not saved', (await state()).templates.length === 0);

await page.fill('[data-role="cal-tpl-name"]', '青岚曆');
await page.click('[data-action="cal-tpl-save"]');
const saved = await state();
const tpl = saved.templates[0];
check('template saved', saved.templates.length === 1 && tpl.name === '青岚曆' && tpl.style.type === 'custom'
  && tpl.style.months.join('、') === '端月、杏月、桃月、槐月' && tpl.style.monthDays === 28 && tpl.style.yearLabel === '青岚曆{Y}年' && tpl.xianxia === true, JSON.stringify(tpl));
check('this card now shows the template', saved.selected === tpl.id && saved.notes.includes('青岚曆'), saved.notes);
check('saved template listed', saved.chips.some((c) => c.includes('青岚曆')), saved.chips.join('|'));

// 同名再存＝蓋過去，不會多一個
await page.evaluate(async () => { (await import('/src/calendars.js')).setCalStyle({ monthDays: 30 }); });
await page.fill('[data-role="cal-tpl-name"]', '青岚曆');
await page.click('[data-action="cal-tpl-save"]');
const again = await state();
check('same name overwrites', again.templates.length === 1 && again.templates[0].style.monthDays === 30 && again.templates[0].id === tpl.id, JSON.stringify(again.templates));

// ===== 2. 換成新版本的卡（頭像不同）：什麼都沒設，選模板就套上 =====
await switchCard('shenyan_v2.png');
await openSettings();
const fresh = await state();
check('new card starts plain', fresh.type === 'gregorian' && fresh.xianxia === false && fresh.selected === '', JSON.stringify(fresh));
await page.selectOption('select[data-cal-template]', tpl.id);
const applied = await state();
check('template applied to new card', applied.type === 'custom' && applied.months === '端月、杏月、桃月、槐月' && applied.monthDays === 30
  && applied.yearLabel === '青岚曆{Y}年' && applied.xianxia === true, JSON.stringify(applied));
check('picker shows applied template', applied.selected === tpl.id && applied.notes.includes('青岚曆'), applied.notes);
const date = await page.evaluate(async () => {
  const c = await import('/src/calendars.js');
  return c.fullLabel(c.parseStoryDate('青岚历二〇一七年杏月十五', ''));
});
check('dates read with the template', date.includes('二〇一七') && date.includes('杏月'), date);

// 再套一次同一個：曆法沒變，不算換曆法（舊樓層的日期不會被當成舊曆法）
const since1 = applied.since;
await page.evaluate(async (id) => { (await import('/src/caltemplates.js')).applyCalTemplate(id); }, tpl.id);
check('reapplying keeps since', (await state()).since === since1, String(since1));

// ===== 3. 內建的仙俠模板，順便把關掉的行事曆打開 =====
await switchCard('shenyan_v3.png');
await page.evaluate(async () => { (await import('/src/settings.js')).getSettings().calendar.enabled = false; });
await openSettings();
await page.selectOption('select[data-cal-template]', 'builtin:xianxia');
const inner = await state();
check('builtin applied', inner.type === 'custom' && inner.months.split('、').length === 12 && inner.months.includes('蘭月')
  && inner.monthDays === 30 && inner.yearLabel === '{Y}年' && inner.xianxia === true, JSON.stringify(inner));
check('applying turns calendar on', inner.enabled === true);

// 簡中介面：內建模板的月份是簡體
const cn = await page.evaluate(async () => {
  window.__locale = 'zh-cn';
  const m = await import('/src/caltemplates.js');
  const b = m.calTemplates().find((x) => x.id === 'builtin:xianxia');
  window.__locale = 'zh-tw';
  return b.style.months.join('、');
});
check('builtin months follow locale', cn.includes('兰月') && cn.includes('腊月'), cn);

// 第一張卡沒被動到
await switchCard('shenyan.png');
const back = await page.evaluate(async () => (await import('/src/calendars.js')).calStyle().monthDays);
check('other cards untouched', back === 30);

// ===== 4. 刪模板 =====
await openSettings();
await page.click('[data-action="cal-tpl-del"]');
const gone = await state();
check('template deleted', gone.templates.length === 0 && !gone.chips.length && !gone.options.some((o) => o.includes('青岚曆')), JSON.stringify(gone.options));
check('card keeps its calendar after delete', gone.type === 'custom' && gone.monthDays === 30);

console.log(results.join('\n'));
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close();
