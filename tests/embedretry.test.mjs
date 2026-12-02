// 向量偶爾連不上（v0.13.76，使用者回報偶爾「向量出错…连不上」）：
// 連不上／半路斷／逾時／429／5xx 等一下自動再試一次；兩次都不行才丟錯（這一回改用關鍵詞）；金鑰錯（401）不重試。
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
const require = createRequire(import.meta.url);
const { chromium } = require(require.resolve('playwright', { paths: [execSync('npm root -g').toString().trim()] }));

const URL = `http://127.0.0.1:${process.env.PORT ?? 8765}/tests/harness.html`;
const results = [];
const check = (name, ok, extra = '') => results.push(`${ok ? 'PASS' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`);

const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(URL);
const run = (plan) => page.evaluate(async (plan) => {
  const { embedTexts } = await import('/src/api/embed.js');
  let calls = 0;
  const real = window.fetch;
  window.fetch = async () => {
    const step = plan[Math.min(calls, plan.length - 1)]; calls++;
    if (step === 'net') throw new TypeError('Load failed');
    if (typeof step === 'number') return new Response('{"error":{"message":"x"}}', { status: step });
    return new Response(JSON.stringify({ data: [{ index: 0, embedding: [0.1, 0.2] }] }), { status: 200 });
  };
  try {
    const v = await embedTexts({ url: 'https://vec.example/v1', key: 'k', model: 'm' }, ['沈言']);
    return { ok: true, dims: v[0].length, calls };
  } catch (e) {
    return { ok: false, code: e.code, status: e.status, calls };
  } finally {
    window.fetch = real;
  }
}, plan);

let r = await run(['net', 'ok']);
check('連不上一次：自動再試、成功', r.ok && r.calls === 2, JSON.stringify(r));
r = await run([429, 'ok']);
check('429：再試一次', r.ok && r.calls === 2, JSON.stringify(r));
r = await run(['net', 'net']);
check('兩次都連不上：丟 network', !r.ok && r.code === 'network' && r.calls === 2, JSON.stringify(r));
r = await run([401]);
check('401 不重試', !r.ok && r.status === 401 && r.calls === 1, JSON.stringify(r));

await browser.close();
console.log(results.join('\n'));
if (results.some((l) => l.startsWith('FAIL'))) process.exit(1);
