// Receipt UI regression test with browser/native printer fixtures; no physical printing or DB.
const { app, BrowserWindow } = require('electron');
const assert = require('node:assert/strict');
const path = require('node:path');
app.setPath('userData', path.resolve(__dirname, '../../.tmp/automatic-print-profile'));
app.disableHardwareAcceleration();
app.on('window-all-closed', () => {});

app.whenReady().then(async () => {
  let server;
  let win;
  try {
    const { createServer } = await import('vite');
    server = await createServer({
      root: path.resolve(__dirname, '../../frontend'),
      server: { host: '127.0.0.1', port: 43827, strictPort: true },
      plugins: [{
        name: 'receipt-test-page',
        configureServer(vite) {
          vite.middlewares.use('/__receipt-test', async (req, res) => {
            const native = req.url.includes('native');
            const html = `<!doctype html><html><body><div id="root"></div><script>
              window.calls = []; window.closes = 0;
              window.print = () => window.calls.push({ mode: document.querySelector('.p2-receipt').dataset.documentType, qr: !!document.querySelector('.p2-receipt-qr img')?.naturalWidth });
              ${native ? `window.Pos2Native = { postMessage(raw) {
                const {id, input} = JSON.parse(raw);
                window.calls.push({ ...input, qr: !!document.querySelector('.p2-receipt-qr img')?.naturalWidth });
                setTimeout(() => window.__pos2NativeResult(id, { ok: true, value: {sent: true} }), 0);
              }};` : ''}
              </script><script type="module">
              import React from 'react';
              import {createRoot} from 'react-dom/client';
              import Receipt from '/src/features/pos2/Receipt.jsx';
              import '/src/features/pos2/style.css';
              const root = createRoot(document.getElementById('root'));
              window.showReceipt = (status, key) => root.render(React.createElement(Receipt, {
                key, autoPrintKey: key, onClose: () => { window.closes++; },
                bill: { id: '20000000-0000-4000-8000-000000000001', status, tableLabel: 'A1', orderToken: 'a'.repeat(64), totalSatang: 19900,
                  paymentMethod: 'CASH', receivedSatang: 20000, changeSatang: 100,
                  items: [{ itemId: 'main', name: 'Package', kind: 'MAIN', priceSatang: 19900, quantity: 1 }] }
              }));
              </script></body></html>`;
            res.setHeader('Content-Type', 'text/html');
            res.end(await vite.transformIndexHtml('/__receipt-test', html));
          });
        },
      }],
    });
    await server.listen();
    for (const native of [false, true]) {
      win = new BrowserWindow({ show: false, webPreferences: { backgroundThrottling: false, contextIsolation: true, sandbox: true } });
      const js = code => win.webContents.executeJavaScript(code);
      const wait = async expression => {
        for (let i = 0; i < 150; i++) {
          if (await js(`Boolean(${expression})`)) return;
          await new Promise(resolve => setTimeout(resolve, 50));
        }
        throw new Error(`Timed out: ${expression}`);
      };
      await win.loadURL(`http://127.0.0.1:${server.httpServer.address().port}/__receipt-test?${native ? 'native' : 'web'}`);
      await wait('window.showReceipt');
      await js('localStorage.clear(); sessionStorage.clear()');
      await js(`window.showReceipt('OPEN', 'open-${native}')`);
      await wait('window.calls.length === 1 && !document.querySelector(".p2-primary").disabled');
      assert.equal(await js('window.calls[0].qr'), true, 'QR must be visible before automatic printing');
      assert.equal(await js('window.calls[0].mode'), 'ENTRY');
      await js(`window.showReceipt('PAID', 'paid-${native}')`);
      await wait('window.calls.length === 2 && !document.querySelector(".p2-primary").disabled');
      assert.equal(await js('window.calls[1].mode'), 'RECEIPT');
      assert.equal(await js('window.closes'), 0, 'paid receipt must remain on screen');
      assert.equal(await js('!!document.querySelector(".p2-receipt")'), true);
      assert.equal(await js('document.querySelector(".p2-receipt-logo").width'), 128);
      assert.equal(await js('getComputedStyle(document.querySelector(".p2-receipt")).fontWeight'), '700');
      assert.equal(await js('document.querySelector(".p2-receipt-logo").naturalWidth > 128'), true);
      await js(`window.showReceipt('OPEN', 'open-${native}')`);
      await wait('document.querySelector(".p2-print-notice")');
      assert.equal(await js('window.calls.length'), 2, 'replayed operation must not print twice');
      win.destroy(); win = null;
    }
    console.log('Automatic ENTRY and RECEIPT printing passed for browser and Android bridge; QR readiness, visible paid receipt and replay protection verified.');
    app.exit(0);
  } catch (error) {
    console.error(error);
    app.exit(1);
  } finally {
    win?.destroy();
    await server?.close();
  }
});
