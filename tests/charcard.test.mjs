// 人物卡（v0.13.73）：分區排版、🎂 生日倒數、🤝 第一次出場／認識第幾天、💌 相關的記事（點了跳頁篩選）、
// 🖼️ user／char 用酒館頭像（載不到退回首字）、四個都能在設定裡關掉。
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
const require = createRequire(import.meta.url);
const { chromium } = require(require.resolve('playwright', { paths: [execSync('npm root -g').toString().trim()] }));

const OUT = process.argv[2] ?? '.';
const URL = `http://127.0.0.1:${process.env.PORT ?? 8765}/tests/harness.html`;
const results = [];
const errors = [];
const check = (name, ok, extra = '') => results.push(`${ok ? 'PASS' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`);

const CHAT = [];
for (let i = 0; i < 8; i++) {
  const ai = i % 2 === 1;
  CHAT.push({ name: ai ? '沈言' : '小雨', is_user: !ai, mes: `${ai ? 'AI' : 'U'}${i}`, send_date: `d${i}`, extra: {} });
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1000, height: 1100 } });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon') && !m.location()?.url?.includes('/thumbnail?')) errors.push('console: ' + m.text()); });
await page.addInitScript((chat) => {
  window.__chat = chat;
  window.__presetSettings = { lovers_planner: { settingsVersion: 5, summary: { mode: 'manual' }, ui: { seenVersion: '9.9.9' }, recall: { notes: false, memory: false }, compress: { auto: false } } };
}, CHAT);
await page.goto(URL);
await page.waitForFunction(() => Boolean(document.getElementById('lp_wand_entry') && globalThis.loversPlannerInterceptor), null, { timeout: 15000 });

await page.evaluate(async () => {
  const { floorSource, setEntry } = await import('/src/chat.js');
  const base = { v: 2, status: 'ok', time: '', characters: [], summary: 's' };
  setEntry(1, { ...base, date: '2026-03-01', location: '海城', ops: [
    { op: 'add', id: 'c_shen', type: 'character', data: { name: '沈言', birthday: '3月12日', identity: '劍修', history: '入劍宗 → 奪首席 → 遇見小雨', likes: '桂花糕、下雨天' } },
    { op: 'add', id: 'c_yu', type: 'character', data: { name: '小雨', birthday: '3月5日' } },
  ], hash: floorSource(1).hash, at: 1001 });
  setEntry(3, { ...base, date: '2026-03-03', location: '海城碼頭', ops: [
    { op: 'add', id: 'c_gu', type: 'character', data: { name: '顧言', birthday: '3月5日' } },
    { op: 'add', id: 'p1', type: 'promise', data: { content: '一起去看燈會', with: '沈言', due: '2026-03-15' } },
    { op: 'add', id: 'i1', type: 'item', data: { name: '平安符', holder: '沈言' } },
  ], keepsakes: [{ title: '碼頭', content: '沈言在碼頭替小雨撐傘' }], hash: floorSource(3).hash, at: 1003 });
  setEntry(5, { ...base, date: '2026-03-05', location: '', ops: [], hash: floorSource(5).hash, at: 1005 });
  (await import('/src/notes.js')).invalidateNotes();
});

await page.evaluate(() => { document.getElementById('extensionsMenu').style.display = ''; });
await page.click('#lp_wand_entry');
await page.click('[data-tab="characters"]');
const open = async (id) => {
  await page.click(`[data-fold-key="note:${id}"] .lp-row-head`);
  await page.waitForTimeout(150);
};
const card = (id) => page.evaluate((id) => {
  const el = document.querySelector(`[data-fold-key="note:${id}"]`);
  return {
    text: el?.innerText ?? '',
    img: el?.querySelector('.lp-char-av img')?.getAttribute('src') ?? null,
    initial: el?.querySelector('.lp-char-av')?.textContent.trim() ?? '',
    tl: el?.querySelectorAll('.lp-char-tl li').length ?? 0,
    chips: el?.querySelectorAll('.lp-char-chip').length ?? 0,
    related: [...(el?.querySelectorAll('[data-action="char-related"]') ?? [])].map((b) => `${b.dataset.tab}:${b.textContent.trim()}`),
  };
}, id);

await open('c_shen');
await open('c_yu');
await open('c_gu');
await page.waitForTimeout(500); // 頭像 404 → 拿掉圖
let s = await card('c_shen');
check('layout pieces', s.tl === 3 && s.chips === 2 && s.text.includes('這個人') && s.text.includes('經歷'), JSON.stringify(s));
check('birthday countdown', s.text.includes('還有 7 天'), s.text);
check('met line with place and days', s.text.includes('03-01 在海城 第一次出場') && s.text.includes('認識第 5 天'), s.text);
check('related counts', JSON.stringify(s.related) === JSON.stringify(['notes:約定／待辦 1', 'items:物件 1', 'memories:回憶 1']), JSON.stringify(s.related));
check('missing avatar falls back to initial', s.img === null && s.initial === '沈', JSON.stringify(s));
let y = await card('c_yu');
check('birthday today', y.text.includes('今天生日！'), y.text);
check('no met line for user', !y.text.includes('第一次出場'), y.text);
let g = await card('c_gu');
check('npc has no avatar img attempt', g.img === null && g.initial === '顧');
check('npc met line', g.text.includes('03-03 在海城碼頭 第一次出場') && g.text.includes('認識第 3 天'), g.text);
await page.screenshot({ path: `${OUT}/charcard.png` });

// 頭像網址：有 persona 時用 persona
const urls = await page.evaluate(async () => {
  window.__powerUser = { personas: { 'yu.png': '小雨', 'other.png': '別人' } };
  const { leadAvatar } = await import('/src/scope.js');
  return [leadAvatar('char'), leadAvatar('user'), leadAvatar(null)];
});
check('avatar urls', urls[0] === '/thumbnail?type=avatar&file=shenyan.png' && urls[1] === '/thumbnail?type=persona&file=yu.png' && urls[2] === '', JSON.stringify(urls));

// 💌 點了跳到那一頁、用名字篩選
await page.click('[data-fold-key="note:c_shen"] [data-action="char-related"][data-tab="items"]');
const jumped = await page.evaluate(() => ({
  tab: document.querySelector('.lp-tab.lp-on')?.dataset.tab,
  q: document.querySelector('.lp-search input, input[data-scope]')?.value ?? '',
  shows: Boolean(document.querySelector('[data-fold-key="note:i1"]')),
}));
check('related jumps and filters', jumped.tab === 'items' && jumped.q === '沈言' && jumped.shows, JSON.stringify(jumped));

// 設定：四個都關掉
await page.click('[data-tab="settings"]');
check('settings has 4 switches', await page.evaluate(() => document.querySelectorAll('[data-role="char-card-opts"] input[type="checkbox"]').length === 4));
for (const k of ['birthday', 'met', 'related', 'avatar']) await page.click(`input[data-path="ui.charCard.${k}"]`);
check('saved off', await page.evaluate(() => Object.values(SillyTavern.getContext().extensionSettings.lovers_planner.ui.charCard).every((v) => v === false)));
await page.click('[data-tab="characters"]');
await page.evaluate(() => { document.querySelector('.lp-search input, input[data-scope]').value = ''; });
s = await card('c_shen');
check('all off', !s.text.includes('還有') && !s.text.includes('第一次出場') && !s.related.length, s.text);

await browser.close();
console.log(results.join('\n'));
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'ERRORS: none');
