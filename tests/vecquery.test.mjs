// 向量更準（v0.13.74～75）：查詢＝上一層的摘要＋使用者最新輸入的全文（沒摘要時原文取頭中尾）、
// 轉向量前拿掉主角名字、相對門檻（要明顯比大部分的像；沒有相關的就一條都不送）。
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
CHAT[4].mes = '很長的前文。'.repeat(200) + '沈言把圍巾繞到她脖子上，說今天風大。';
CHAT[5].mes = '我們今天第一次去滑雪吧！';

// 假的向量：第 0 維大家都有（像 bge 不相關也有 40～60%），其他維看關鍵字
const DIMS = [['燈'], ['傘'], ['蛋糕'], ['貓']];
// 每段文字只有一個「主題」：有關鍵字就是那個關鍵字，沒有就用雜湊挑一個（真的向量模型裡，
// 不相關的文字彼此差不多遠；不能讓「沒關鍵字的」都擠在一起、看起來比較像）
const TOPICS = 64;
const fakeEmbed = (text) => {
  const kw = DIMS.map((w) => w.reduce((n, x) => n + text.split(x).length - 1, 0));
  const topic = new Array(TOPICS).fill(0);
  if (!kw.some(Boolean)) {
    let h = 2166136261;
    for (const ch of text) h = Math.imul(h ^ ch.codePointAt(0), 16777619) >>> 0;
    topic[h % TOPICS] = 1;
  }
  return [1, ...kw.map((n) => Math.min(n, 1)), ...topic];
};

const browser = await chromium.launch();
const embedded = [];
async function openPage() {
  const page = await browser.newPage({ viewport: { width: 1000, height: 900 } });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon') && !m.text().includes('status of 404')) errors.push('console: ' + m.text()); });
  await page.route('https://embed.test/v1/embeddings', async (route) => {
    const body = JSON.parse(route.request().postData());
    embedded.push(...body.input);
    await route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ data: body.input.map((x, index) => ({ index, embedding: fakeEmbed(x) })) }) });
  });
  await page.addInitScript((chat) => {
    window.__chat = chat;
    window.__presetSettings = { lovers_planner: { settingsVersion: 5, summary: { mode: 'manual' }, compress: { auto: false },
      recall: { notes: true, memory: false, recentFloors: 0, noteTopK: 5, threshold: 45,
        vector: { enabled: true, url: 'https://embed.test/v1', key: 'k', model: 'fake' } } } };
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
  return { notes: Object.fromEntries([...r.notes].map(([id, x]) => [id, x.reason])), vector: r.vector };
});
const say = (text) => page.evaluate((text) => { window.__chat[5].mes = text; }, text);
const vectorPicks = (sel) => Object.entries(sel.notes).filter(([, why]) => why === 'vector').map(([id]) => id);

const queries = () => embedded.filter((x) => x.includes('吧') || x.includes('嗎') || x.includes('最後一句'));

// ===== 1. 第一次做的事 → 一條都不送 =====
let sel = await select();
check('vector used', sel.vector === 'ok', JSON.stringify(sel));
check('nothing related → nothing picked', vectorPicks(sel).length === 0, JSON.stringify(sel.notes));
let q = embedded.find((x) => x.includes('第一次去滑雪') && x.includes('圍巾'));
check('no summary yet → raw head, middle and end of the last reply', Boolean(q) && q.startsWith('很長的前文') && q.split('…').length === 3, String(q).slice(0, 80));
check('latest words alone also compared', embedded.some((x) => x === '我們今天第一次去滑雪吧！'));
check('embedding inputs have lead names stripped', embedded.length > 0 && embedded.every((x) => !x.includes('沈言') && !x.includes('小雨')), JSON.stringify(embedded.slice(0, 4)));
check('other names kept for embedding', embedded.some((x) => x.includes('王阿姨')));

// ===== 2. 提到看燈 → 只送那一條 =====
await say('還記得你說要帶我去看燈嗎');
sel = await select();
check('related one picked, the rest left out', JSON.stringify(vectorPicks(sel)) === '["p_lantern"]', JSON.stringify(sel.notes));

// ===== 3. 上一層有摘要 → 用摘要；最新輸入很長也整段帶上 =====
await page.evaluate(async () => {
  const { floorSource, setEntry } = await import('/src/chat.js');
  setEntry(4, { v: 2, status: 'ok', time: '傍晚', location: '江邊', characters: [], summary: '沈言替小雨圍上圍巾，兩人在江邊散步', ops: [], hash: floorSource(4).hash, at: 1004 });
  (await import('/src/notes.js')).invalidateNotes();
});
const longWords = '【小劇場設定】開頭的設定很重要：元宵燈會。' + '中間的內容。'.repeat(300) + '最後一句。';
await say(longWords);
embedded.length = 0;
await select();
q = embedded.find((x) => x.includes('最後一句') && x.includes('江邊'));
check('summary used instead of raw text', Boolean(q) && q.includes('替圍上圍巾') && !q.includes('很長的前文'), String(q).slice(0, 80));
check('long input kept in full (beginning too)', Boolean(q) && q.includes('開頭的設定很重要') && q.length > 1800, String(q?.length));

// ===== 4. 沒有開向量：不呼叫 =====
await page.evaluate(() => { SillyTavern.getContext().extensionSettings.lovers_planner.recall.vector.enabled = false; });
embedded.length = 0;
sel = await select();
check('vectors off → not called', !embedded.length && sel.vector === 'off', JSON.stringify(sel));

// ===== 5. 0.13.74 的重排設定留著也沒影響、設定頁沒有重排 =====
await page.evaluate(() => { SillyTavern.getContext().extensionSettings.lovers_planner.recall.vector.enabled = true; });
await page.evaluate(() => { document.getElementById('extensionsMenu').style.display = ''; });
await page.click('#lp_wand_entry');
await page.click('[data-tab="settings"]');
await page.click('details[data-sec="recall"] > summary');
check('no rerank option in settings', !(await page.$('input[data-path="recall.rerank.enabled"]')));

const missing = await page.evaluate(async () => (await import('/src/i18n.js')).missingKeys());
check('i18n keys complete', !missing.length, JSON.stringify(missing));

for (const line of results) console.log(line);
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close();
