// 向量更準（v0.13.74）：查詢只用使用者最新的話＋前一則回覆的結尾、轉向量前拿掉主角名字、
// 相對門檻（要明顯比大部分的像）、重排（分數到門檻才送；沒有相關的就一條都不送）、重排連不上退回向量。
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
for (let i = 0; i < 6; i++) {
  const ai = i % 2 === 0;
  CHAT.push({ name: ai ? '沈言' : '小雨', is_user: !ai, mes: `${ai ? 'AI' : 'U'}${i}`, send_date: `d${i}`, extra: {} });
}
CHAT[4].mes = '很長的前文。'.repeat(80) + '沈言把圍巾繞到她脖子上，說今天風大。';
CHAT[5].mes = '我們今天第一次去滑雪吧！';

// 假的向量：第 0 維大家都有（像 bge 不相關也有 40～60%），其他維看關鍵字
const DIMS = [['燈'], ['傘'], ['蛋糕'], ['貓']];
// 每段文字還有一點自己的雜訊（真的向量模型不相關的文字也不會一模一樣）
const noise = (text) => {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.codePointAt(0), 16777619) >>> 0;
  return Array.from({ length: 6 }, (_, k) => (((h >>> (k * 5)) & 31) / 31) * 0.15);
};
const fakeEmbed = (text) => [1, ...DIMS.map((w) => w.reduce((n, x) => n + text.split(x).length - 1, 0)), ...noise(text)];

const browser = await chromium.launch();
const embedded = [];
let rerankCalls = [];
let rerankDown = false;
async function openPage() {
  const page = await browser.newPage({ viewport: { width: 1000, height: 900 } });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon') && !m.text().includes('status of 404')) errors.push('console: ' + m.text()); });
  await page.route('https://embed.test/v1/embeddings', async (route) => {
    const body = JSON.parse(route.request().postData());
    embedded.push(...body.input);
    await route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ data: body.input.map((x, index) => ({ index, embedding: fakeEmbed(x) })) }) });
  });
  await page.route('https://embed.test/v1/rerank', async (route) => {
    const body = JSON.parse(route.request().postData());
    rerankCalls.push(body);
    if (rerankDown) return route.fulfill({ status: 404, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{}' });
    // 假的重排：查詢和那段都有「燈」才相關
    const results = body.documents.map((d, index) => ({ index, relevance_score: body.query.includes('燈') && d.includes('燈') ? 0.92 : 0.03 }));
    await route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ results }) });
  });
  await page.addInitScript((chat) => {
    window.__chat = chat;
    window.__presetSettings = { lovers_planner: { settingsVersion: 5, summary: { mode: 'manual' }, compress: { auto: false },
      recall: { notes: true, memory: false, recentFloors: 0, noteTopK: 5, threshold: 45,
        vector: { enabled: true, url: 'https://embed.test/v1', key: 'k', model: 'fake' },
        rerank: { enabled: true, model: 'fake-rr', threshold: 30 } } } };
  }, CHAT);
  await page.goto(URL);
  await page.waitForFunction(() => Boolean(document.getElementById('lp_wand_entry') && globalThis.loversPlannerInterceptor), null, { timeout: 15000 });
  await page.evaluate(async () => {
    const { floorSource, setEntry } = await import('/src/chat.js');
    setEntry(0, { v: 2, status: 'ok', time: '', location: '', characters: [], summary: 's', ops: [
      { op: 'add', id: 'c_shen', type: 'character', data: { name: '沈言' } },
      { op: 'add', id: 'c_yu', type: 'character', data: { name: '小雨' } },
      { op: 'add', id: 'p_lantern', type: 'promise', data: { content: '沈言答應小雨元宵一起去看花燈', with: '沈言' } },
      { op: 'add', id: 'i_umbrella', type: 'item', data: { name: '油紙傘', holder: '沈言' } },
      { op: 'add', id: 't_cake', type: 'todo', data: { content: '幫小雨訂生日蛋糕' } },
      { op: 'add', id: 'c_cat', type: 'character', data: { name: '橘貓', identity: '沈言撿回來的貓' } },
      { op: 'add', id: 'c_wang', type: 'character', data: { name: '王阿姨', identity: '樓下鄰居' } },
      { op: 'add', id: 'c_zhou', type: 'character', data: { name: '周老闆', identity: '房東' } },
      { op: 'add', id: 'i_scarf', type: 'item', data: { name: '灰色圍巾', holder: '小雨' } },
    ], hash: floorSource(0).hash, at: 1000 });
    (await import('/src/notes.js')).invalidateNotes();
  });
  return page;
}
let page = await openPage();
const select = () => page.evaluate(async () => {
  const r = await (await import('/src/recall.js')).selectRelevant({ keepFrom: 4 });
  return { notes: Object.fromEntries([...r.notes].map(([id, x]) => [id, x.reason])), vector: r.vector, rerank: r.rerank, rerankError: r.rerankError ?? '' };
});
const say = (text) => page.evaluate((text) => { window.__chat[5].mes = text; }, text);
const vectorPicks = (sel) => Object.entries(sel.notes).filter(([, why]) => why === 'vector').map(([id]) => id);

// ===== 1. 重排：第一次做的事 → 一條都不送 =====
let sel = await select();
check('rerank used', sel.vector === 'ok' && sel.rerank === 'ok', JSON.stringify(sel));
check('nothing related → nothing picked', vectorPicks(sel).length === 0, JSON.stringify(sel.notes));
const call = rerankCalls.at(-1);
check('rerank query = last reply tail + latest words', call.query.includes('圍巾繞到她脖子上') && call.query.includes('第一次去滑雪') && !call.query.includes('很長的前文。'.repeat(60)), call.query.slice(0, 80));
check('rerank sees original text (names kept)', call.documents.some((d) => d.includes('沈言')));
check('embedding inputs have lead names stripped', embedded.length > 0 && embedded.every((x) => !x.includes('沈言') && !x.includes('小雨')), JSON.stringify(embedded.slice(0, 4)));
check('other names kept for embedding', embedded.some((x) => x.includes('王阿姨')));

// ===== 2. 重排：提到花燈 → 只送那一條 =====
await say('還記得你說要帶我去看燈嗎');
sel = await select();
check('related one picked by rerank', JSON.stringify(vectorPicks(sel)) === '["p_lantern"]', JSON.stringify(sel.notes));

// ===== 3. 重排連不上：退回向量（相對門檻），十分鐘內不再試 =====
rerankDown = true;
await page.close();
page = await openPage();
await say('還記得你說要帶我去看燈嗎');
const before = rerankCalls.length;
sel = await select();
check('rerank error reported', sel.rerank === 'error' && sel.vector === 'ok', JSON.stringify(sel));
check('fallback: vector with margin still finds the lantern', vectorPicks(sel).includes('p_lantern'), JSON.stringify(sel.notes));
check('fallback: margin keeps the rest out', vectorPicks(sel).length === 1, JSON.stringify(sel.notes));
await select();
check('backoff: no retry right away', rerankCalls.length === before + 1, `${rerankCalls.length - before}`);
await say('我們今天第一次去滑雪吧！');
sel = await select();
check('fallback: nothing related → nothing picked', vectorPicks(sel).length === 0, JSON.stringify(sel.notes));

// ===== 4. 關掉重排：不呼叫 =====
await page.evaluate(() => { SillyTavern.getContext().extensionSettings.lovers_planner.recall.rerank.enabled = false; });
const n0 = rerankCalls.length;
sel = await select();
check('rerank off → not called', rerankCalls.length === n0 && sel.rerank === 'off', JSON.stringify(sel));

// ===== 5. 設定頁 =====
await page.evaluate(() => { document.getElementById('extensionsMenu').style.display = ''; });
await page.click('#lp_wand_entry');
await page.click('[data-tab="settings"]');
await page.click('details[data-sec="recall"] > summary');
await page.check('input[data-path="recall.rerank.enabled"]');
await page.waitForSelector('input[data-path="recall.rerank.model"]');
check('rerank settings shown', await page.inputValue('input[data-path="recall.rerank.model"]') === 'fake-rr' && await page.inputValue('input[data-path="recall.rerank.threshold"]') === '30');
const def = await page.evaluate(async () => (await import('/src/settings.js')).DEFAULTS.recall.rerank);
check('default rerank model', def.enabled === true && def.model === 'BAAI/bge-reranker-v2-m3' && def.threshold === 30, JSON.stringify(def));
await page.screenshot({ path: `${OUT}/rerank-settings.png`, fullPage: true });

const missing = await page.evaluate(async () => (await import('/src/i18n.js')).missingKeys());
check('i18n keys complete', !missing.length, JSON.stringify(missing));

for (const line of results) console.log(line);
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close();
