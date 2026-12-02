const { webkit, devices } = require('playwright');
(async () => { const b = await webkit.launch(); const p = await b.newPage({ ...devices['iPhone 13'] });
 p.on('pageerror', e => console.log('PAGEERROR', e.message, '|', (e.stack || '').split('\n').slice(0, 5).join(' | ')));
 p.on('console', m => console.log('CONSOLE', m.type(), m.text().slice(0, 300)));
 p.on('requestfailed', r => console.log('REQFAIL', r.url().slice(0, 120), r.failure()?.errorText));
 await p.goto(process.env.SCALE_TEST_URL); for (let i = 0; i < 8; i++) { await p.waitForTimeout(4000); console.log('here', i, await p.evaluate(() => document.querySelector('#here')?.textContent).catch(e => 'ERR ' + e.message)); }
 await b.close(); })();
