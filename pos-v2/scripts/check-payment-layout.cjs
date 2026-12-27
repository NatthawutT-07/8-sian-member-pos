const { app, BrowserWindow } = require('electron');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');

app.disableHardwareAcceleration();
app.setPath('userData', path.resolve(__dirname, '../../.tmp/payment-layout-profile'));
app.whenReady().then(async () => {
  const { createServer } = await import('vite');
  const React = require('react');
  const { renderToStaticMarkup } = require('react-dom/server');
  const server = await createServer({
    root: path.resolve(__dirname, '../../frontend'),
    server: { middlewareMode: true, hmr: false },
    appType: 'custom',
  });
  const win = new BrowserWindow({ show: false, webPreferences: { sandbox: true } });
  try {
    const { default: PaymentForm } = await server.ssrLoadModule('/src/features/pos2/PaymentForm.jsx');
    const css = await fs.readFile(path.resolve(__dirname, '../../frontend/src/features/pos2/style.css'), 'utf8');
    for (const [width, height] of [[386, 796], [320, 650], [280, 600]]) {
      win.setContentSize(width, height);
      for (const method of ['CASH', 'MIXED', 'TRANSFER']) {
        const form = renderToStaticMarkup(React.createElement(PaymentForm, {
          bill: { totalSatang: 41700 },
          payment: { method, received: '417.00', transfer: '', cashEdited: false },
          setPayment() {}, onPay() {}, disabled: false,
        }));
        const html = `<meta charset="utf-8"><style>${css}
          body { margin: 0; }
          .fixture { height: 100vh; min-height: 0; padding: 10px; }
          .fixture .p2-bill-panel { height: 100%; padding: 10px; }
        </style><div class="p2-app p2-counter-app fixture">
          <aside class="p2-panel p2-bill-panel p2-bill-panel-paying">
            <div class="p2-panel-head"><h2>บิลโต๊ะ 3</h2><span class="p2-badge">เปิดอยู่</span></div>
            <div class="p2-bill-scroll">
              <button class="p2-secondary p2-wide">แจ้งแอดมินแก้ไขบิล</button>${form}
            </div>
            <div class="p2-bill-actions">
              <div class="p2-new-total"><span>ยอดชำระทั้งหมด</span><strong>฿417.00</strong></div>
              <button class="p2-primary p2-wide">ยืนยันรับเงินและปิดบิล</button>
              <button class="p2-secondary p2-wide">ย้อนกลับ</button>
            </div>
          </aside></div>`;
        await win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
        const layout = await win.webContents.executeJavaScript(`(() => {
          const scroll = document.querySelector('.p2-bill-scroll');
          const pad = document.querySelector('.p2-number-pad');
          return {
            scrollHeight: scroll.scrollHeight, height: scroll.clientHeight,
            scrollTop: scroll.getBoundingClientRect().top, scrollBottom: scroll.getBoundingClientRect().bottom,
            formBottom: document.querySelector('form').getBoundingClientRect().bottom,
            helpBottom: document.querySelector('.p2-help')?.getBoundingClientRect().bottom,
            width: scroll.clientWidth, scrollWidth: scroll.scrollWidth,
            padBottom: pad?.getBoundingClientRect().bottom || 0,
            actionsTop: document.querySelector('.p2-bill-actions').getBoundingClientRect().top,
            keys: pad?.querySelectorAll('button').length || 0,
            readonly: [...document.querySelectorAll('input')].every(el => el.readOnly && el.inputMode === 'none'),
          };
        })()`);
        assert.ok(layout.scrollHeight <= layout.height + 1, `${width}x${height} ${method}: vertical overflow ${JSON.stringify(layout)}`);
        assert.ok(layout.scrollWidth <= layout.width + 1, `${method}: horizontal overflow`);
        assert.ok(layout.padBottom <= layout.actionsTop, `${method}: keypad overlaps payment actions`);
        assert.equal(layout.keys, method === 'TRANSFER' ? 0 : 13);
        assert.ok(layout.readonly);
      }
    }
    console.log('PASS payment panel: all methods fit at 386x796, 320x650 and 280x600 without scrolling.');
  } finally {
    win.destroy();
    await server.close();
  }
}).then(() => app.exit(0)).catch(error => {
  console.error(error);
  app.exit(1);
});
