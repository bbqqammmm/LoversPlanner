// 系統卡（v0.13.73）：卡名不是一個人。卡名裡有「系統」之類的字就自動當系統卡：
// 名字對得上的人物不自動標成 char、提示詞不標主角；可以手動關掉／打開；手動指定 char 照樣可以。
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
for (let i = 0; i < 4; i++) {
  const ai = i % 2 === 1;
  CHAT.push({ name: ai ? '海城系統' : '小雨', is_user: !ai, mes: `${ai ? 'AI' : 'U'}${i}`, send_date: `d${i}`, extra: {} });
}

const browser = await chromium.launch();
const open = async (name2) => {
  const page = await browser.newPage({ viewport: { width: 900, height: 900 } });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) errors.push('console: ' + m.text()); });
  await page.addInitScript(([chat, name2]) => {
    window.__chat = chat;
    window.__name2 = name2;
    window.__presetSettings = { lovers_planner: { settingsVersion: 5, summary: { mode: 'manual' }, recall: { notes: false, memory: false }, compress: { auto: false } } };
  }, [CHAT, name2]);
  await page.goto(URL);
  await page.waitForFunction(() => Boolean(document.getElementById('lp_wand_entry') && globalThis.loversPlannerInterceptor), null, { timeout: 15000 });
  await page.evaluate(async () => {
    const { floorSource, setEntry } = await import('/src/chat.js');
    const ops = [
      { op: 'add', id: 'c_sys', type: 'character', data: { name: '系統', identity: '綁定在小雨身上的任務系統' } },
      { op: 'add', id: 'c_yu', type: 'character', data: { name: '小雨' } },
      { op: 'add', id: 'c_gu', type: 'character', data: { name: '顧言' } },
    ];
    setEntry(1, { v: 2, status: 'ok', time: '', location: '', characters: [], summary: '第1層', ops, hash: floorSource(1).hash, at: 1001 });
    (await import('/src/notes.js')).invalidateNotes();
  });
  return page;
};
const roles = (page) => page.evaluate(async () => Object.fromEntries((await import('/src/notes.js')).leadRoles()));
const notesPrompt = (page) => page.evaluate(async () => {
  const n = await import('/src/notes.js');
  return n.formatNotesForPrompt(n.getNotes().notes);
});

// ===== 1. 卡名有「系統」：自動當系統卡 =====
let page = await open('海城系統');
check('guessed as system card', await page.evaluate(async () => (await import('/src/scope.js')).isSystemCard()));
let r = await roles(page);
check('system not auto-tagged char', r.c_sys === undefined && r.c_yu === 'user', JSON.stringify(r));
let p = await notesPrompt(page);
check('prompt: no lead tag on system', !p.includes('[c_sys] 主角') && p.includes('[c_yu] 主角'), p);

// 畫面：開關亮著，人物沒有 (char) 標籤，按鈕還能手動設成 char
await page.evaluate(() => { document.getElementById('extensionsMenu').style.display = ''; });
await page.click('#lp_wand_entry');
await page.click('[data-tab="characters"]');
const pressed = () => page.evaluate(() => document.querySelector('[data-action="note-system"]')?.getAttribute('aria-pressed'));
check('toggle shown on', (await pressed()) === 'true');
check('no char tag in list', await page.evaluate(() => !document.querySelector('[data-role-tag="char"]')));
await page.screenshot({ path: `${OUT}/systemcard.png` });

// 關掉：照舊自動認
await page.click('[data-action="note-system"]');
check('toggle off', (await pressed()) === 'false');
r = await roles(page);
check('off → auto char again', r.c_sys === 'char', JSON.stringify(r));
check('saved per card', await page.evaluate(() => SillyTavern.getContext().extensionSettings.lovers_planner.characters['shenyan.png']?.system === false));
// 再打開，手動指定 char 照樣有效
await page.click('[data-action="note-system"]');
await page.evaluate(async () => (await import('/src/notes.js')).setRoleManual('c_gu', 'char'));
r = await roles(page);
check('manual char still works', r.c_gu === 'char' && r.c_sys === undefined, JSON.stringify(r));
await page.close();

// ===== 2. 普通的卡：不受影響 =====
page = await open('系');
check('one-char name not guessed', !(await page.evaluate(async () => (await import('/src/scope.js')).isSystemCard())));
await page.close();
page = await open('沈言');
check('normal card not system', !(await page.evaluate(async () => (await import('/src/scope.js')).isSystemCard())));
await page.close();
const guess = await (async () => {
  const pg = await open('沈言');
  const out = await pg.evaluate(async () => {
    const { guessSystemCard } = await import('/src/scope.js');
    return ['末日求生系統', '异世界模拟器', 'RPG World Narrator', '旁白', '顧言', 'Sigma', 'GMT先生'].map((x) => [x, guessSystemCard(x)]);
  });
  await pg.close();
  return out;
})();
check('guess list', JSON.stringify(guess.map(([, v]) => v)) === JSON.stringify([true, true, true, true, false, false, false]), JSON.stringify(guess));

await browser.close();
console.log(results.join('\n'));
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'ERRORS: none');
