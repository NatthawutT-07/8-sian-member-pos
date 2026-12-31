// Exercise the counter against a local cash drawer, without opening a real shift.
const { app, BrowserWindow } = require('electron');
const assert = require('node:assert/strict');
const path = require('node:path');
app.setPath('userData', path.resolve(__dirname, '../../.tmp/pos2-shift-profile'));
app.disableHardwareAcceleration();
app.on('window-all-closed', () => {});
app.whenReady().then(async () => {
  let server, win;
  let exitCode = 0;
  try {
    const { createServer } = await import('vite');
    let shift = null;
    let openCount = 1;
    const summary = {
      count: 3, cashBillCount: 2, transferBillCount: 2, mixedBillCount: 1,
      cashReceivedSatang: 40000, cashChangeSatang: 2600, cashAdjustmentSatang: -1000,
      cashSatang: 36400, transferSatang: 18400, totalSatang: 54800,
    };
    let submitted;
    server = await createServer({
      configFile: false,
      envFile: false,
      esbuild: { jsx: 'automatic' },
      optimizeDeps: { include: ['react/jsx-dev-runtime'] },
      define: { 'import.meta.env.VITE_API_URL': "''" },
      root: path.resolve(__dirname, '../../frontend'),
      server: { host: '127.0.0.1', port: 43827 },
      plugins: [{ name: 'shift-fixture', configureServer(vite) {
        vite.middlewares.use('/__shift-test', async (_req, res) => {
          res.setHeader('Content-Type', 'text/html');
          res.end(await vite.transformIndexHtml('/__shift-test', `<!doctype html><html><body>
            <div id="root"></div><script type="module">
              import React from 'react';
              import { createRoot } from 'react-dom/client';
              import Counter from '/src/features/pos2/Counter.jsx';
              import '/src/features/pos2/style.css';
              createRoot(document.getElementById('root')).render(
                React.createElement('div',{className:'p2-app p2-workspace-app p2-counter-app'},React.createElement(Counter))
              );
            </script></body></html>`));
        });
        vite.middlewares.use('/api/pos2', async (req, res) => {
          let text = '';
          for await (const chunk of req) text += chunk;
          const input = text && JSON.parse(text);
          res.setHeader('Content-Type', 'application/json');
          if (req.url === '/catalog') return res.end('{"items":[]}');
          if (req.url === '/bills?status=OPEN') return res.end(JSON.stringify({ bills: [
            { id: 'open', tableLabel: 'A1', status: 'OPEN', items: [], totalSatang: 5000 },
            { id: 'paid', tableLabel: 'B2', status: 'PAID', items: [], totalSatang: 3000 },
          ] }));
          if (req.url === '/shift') return res.end(JSON.stringify(shift ? { shift, summary, openCount } : { shift: null, summary: null }));
          if (req.url === '/shift/open') {
            shift = { id: 'shift1', openedAt: new Date(), openingCashSatang: input.openingCashSatang, version: 4 };
            return res.end(JSON.stringify({ shift }));
          }
          if (req.url === '/shift/close') {
            submitted = input;
            const expectedCashSatang = shift.openingCashSatang + summary.cashSatang;
            return res.end(JSON.stringify({ summary, shift: {
              ...shift, closedAt: new Date(), expectedCashSatang, countedCashSatang: input.countedCashSatang,
              cashDifferenceSatang: input.countedCashSatang - expectedCashSatang,
            } }));
          }
          res.statusCode = 404;
          res.end('{}');
        });
      }}],
    });
    await server.listen();
    win = new BrowserWindow({ show: false, width: 1024, height: 768, webPreferences: { backgroundThrottling: false } });
    const js = code => win.webContents.executeJavaScript(code);
    async function wait(condition) {
      for (let i = 0; i < 100; i++) {
        if (await js(`Boolean(${condition})`)) return;
        await new Promise(resolve => setTimeout(resolve, 50));
      }
      throw new Error(`${condition}: ${await js('document.querySelector(".p2-shift")?.innerText || document.body.innerText')}`);
    }
    const click = selector => js(`document.querySelector('${selector}').click()`);
    const press = key => click(`.p2-cash-pad [data-key="${key}"]`);
    async function enter(value, count) {
      await click(`[name=cashCount${value}]`);
      for (const digit of String(count)) await press(digit);
    }
    await win.loadURL(`http://127.0.0.1:${server.httpServer.address().port}/__shift-test`);
    await wait('document.querySelector(".p2-shift-control")');
    await wait('document.querySelector(".p2-table-card")');
    assert.deepEqual(await js('Array.from(document.querySelectorAll(".p2-table-card"), el => el.innerText.includes("A1"))'), [true]);
    assert.equal(await js('document.querySelector(".p2-tables").innerText.includes("ชำระแล้ว")'), false);
    assert.equal(await js('document.querySelector(".p2-tables .p2-badge").innerText'), '1');
    await click('.p2-shift-control');
    await wait('document.querySelector("[name=cashCount500]")');
    for (const [width, height] of [[768, 1024], [1024, 768]]) {
      win.setContentSize(width, height);
      await wait(`innerWidth === ${width}`);
      assert.equal(await js(`(() => {
        const panel = document.querySelector('.p2-shift');
        const keys = panel.querySelectorAll('.p2-cash-pad button');
        return panel.scrollWidth <= panel.clientWidth && keys.length === 12 &&
          [...keys].every(key => key.offsetHeight >= 44 && key.getBoundingClientRect().bottom <= innerHeight);
      })()`), true, 'cash keypad fits at ' + width);
    }
    assert.equal(await js(`document.querySelectorAll('.p2-cash-grid input[readonly][inputmode="none"]').length`), 9);
    await enter(500, 23);
    await press('backspace');
    await wait('document.querySelector("[name=cashCount500]").value === "2"');
    await enter(100, 3);
    await press('clear');
    await wait('document.querySelector("[name=cashCount100]").value === ""');
    await enter(5, 1);
    await wait('document.querySelector(".p2-cash-total").innerText.includes("1,005.00")');
    await click('.p2-shift form button[type=submit]');
    await wait('document.querySelector(".p2-shift [role=status]") && !document.querySelector(".p2-shift form")');
    assert.equal(shift.openingCashSatang, 100500);
    await click('.p2-shift header button');
    await click('.p2-shift-control');
    await wait('document.querySelector(".p2-shift [role=alert]")');
    assert.equal(await js('!!document.querySelector(".p2-shift form")'), false);
    openCount = 0;
    await click('.p2-shift > button');
    await wait('document.querySelector("[name=cashCount1000]")');
    assert.match(await js('document.querySelector(".p2-shift-bills").innerText'), /3 บิล/);
    assert.match(await js('document.querySelector(".p2-shift dl").innerText'), /1,369.00/);
    await enter(1000, 1);
    await enter(100, 3);
    await enter(50, 1);
    await enter(10, 1);
    await enter(2, 4);
    await wait('document.querySelector(".p2-cash-total").innerText.includes("ขาด 1.00")');
    await enter(1, 1);
    await wait('document.querySelector(".p2-cash-total").innerText.includes("ตรงยอด")');
    await click('.p2-shift form button[type=submit]');
    await wait('document.querySelector(".p2-shift [role=status]")?.innerText.includes("ตรงยอด")');
    assert.equal(submitted.countedCashSatang, 136900);
    assert.equal(submitted.version, 4);
    assert.equal(submitted.shiftId, shift.id);
    console.log('PASS POS2 shift: denominations, open bills, fresh totals, discrepancy and close snapshot.');
  } catch (error) {
    console.error(error);
    exitCode = 1;
  } finally {
    win?.destroy();
    await server?.close();
    app.exit(exitCode);
  }
});
