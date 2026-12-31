// Mobile customer flow with a local API fixture; no restaurant orders are created.
const { app, BrowserWindow } = require('electron');
const assert = require('node:assert/strict');
const path = require('node:path');
app.setPath('userData', path.resolve(__dirname, '../../.tmp/customer-nav-profile'));
app.disableHardwareAcceleration();
app.on('window-all-closed', () => {});
app.whenReady().then(async () => {
  let server, win;
  let exitCode = 0;
  try {
    const { createServer } = await import('vite');
    server = await createServer({
      root: path.resolve(__dirname, '../../frontend'),
      server: { host: '127.0.0.1', port: 43829, strictPort: true },
      plugins: [{ name: 'customer-fixture', configureServer(vite) {
        vite.middlewares.use('/__customer-test', async (_req, res) => {
          res.setHeader('Content-Type', 'text/html');
          res.end(await vite.transformIndexHtml('/__customer-test', `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div><script>
            const item = { id:'food', itemId:'food', name:'Test food', active:true, kind:'ADDON', priceSatang:5900, quantity:1 };
            window.fixture = { bill:{tableLabel:'2', version:0, items:[{itemId:'main', name:'Package', kind:'MAIN', priceSatang:19900, quantity:1}], packageSatang:19900, addonSatang:0, totalSatang:19900}, catalog:[item, {...item,id:'food2',itemId:'food2',name:'Second food'}], tickets:[] };
            window.fixture.catalog.push({
              ...item, id:'included', itemId:'included', name:'Included dish', priceSatang:0,
              category:{ id:'package', name:'Included dishes', active:true, billingMode:'FREE', sortOrder:10002 }
            });
            window.EventSource = class { addEventListener(type, fn) { window.changed = fn; } close() {} };
            window.fetch = async (url, options={}) => {
              if (!options.method || options.method === 'GET') window.reads = (window.reads || 0) + 1;
              if (options.method === 'POST') {
                window.posts = (window.posts || 0) + 1;
                window.sent = JSON.parse(options.body);
                window.fixture.tickets = [{id:'ticket', status:'NEW', createdAt:new Date().toISOString(), items:window.fixture.catalog}];
              }
              return new Response(JSON.stringify(window.fixture), {status:200, headers:{'Content-Type':'application/json'}});
            };
          </script><script type="module">
            import React from 'react'; import {createRoot} from 'react-dom/client';
            import Customer from '/src/features/pos2/Customer.jsx'; import '/src/features/pos2/style.css';
            createRoot(document.getElementById('root')).render(React.createElement('div',{className:'p2-app'},React.createElement(Customer,{token:'a'.repeat(64)})));
          </script></body></html>`));
        });
      }}],
    });
    await server.listen();
    win = new BrowserWindow({ show:false, width:390, height:844, webPreferences:{ sandbox:true, contextIsolation:true, backgroundThrottling:false } });
    const js = code => win.webContents.executeJavaScript(code);
    const wait = async code => {
      for(let i=0;i<150;i++) { if(await js(`Boolean(${code})`)) return; await new Promise(resolve=>setTimeout(resolve,50)); }
      throw new Error(`Timeout: ${code}`);
    };
    await win.loadURL('http://127.0.0.1:43829/__customer-test');
    await wait('document.querySelector(".p2-menu-card")');
    await js('sessionStorage.clear()');
    await js('window.beforeRefresh=window.reads; for(let i=0;i<20;i++) document.querySelector("button[aria-label=โหลดข้อมูล]").click()');
    await wait('window.reads === window.beforeRefresh + 1');
    assert.equal(await js('document.querySelector("button[aria-label=โหลดข้อมูล]").disabled'),true);
    await js('window.beforeEvents=window.reads; for(let i=0;i<50;i++) window.changed()');
    await wait('window.reads === window.beforeEvents + 1');
    assert.equal(await js('document.querySelectorAll(".p2-customer-nav button").length'),3);
    await wait('document.querySelector(".p2-customer-logo").naturalWidth > 0');
    await js('document.querySelector(".p2-stepper button:last-child").click()');
    await js('document.querySelector(".p2-customer-nav button:last-child").click()');
    assert.equal(await js('document.querySelector("#p2-customer-menu").hidden'),true);
    assert.equal(await js('document.querySelector("#p2-customer-payment").hidden'),false);
    assert.ok((await js('document.querySelector("#p2-customer-payment").innerText')).includes('199.00'));
    await js('document.querySelector(".p2-customer-nav button:first-child").click()');
    assert.equal(await js('document.querySelector(".p2-stepper output").textContent'),'1');
    for (let i=0;i<9;i++) await js('document.querySelector(".p2-stepper button:last-child").click()');
    assert.equal(await js('document.querySelector(".p2-stepper output").textContent'),'10');
    assert.equal(await js('document.querySelectorAll(".p2-stepper button:last-child")[0].disabled'),true);
    assert.equal(await js('document.querySelectorAll(".p2-stepper button:last-child")[1].disabled'),false);
    await js('document.querySelectorAll(".p2-stepper button:last-child")[1].click()');
    assert.equal(await js('document.querySelector(".p2-customer-checkout button").disabled'),false);
    assert.equal(await js('document.querySelector(".p2-customer-checkout").innerText.includes("/10")'),false);
    await js('document.querySelectorAll(".p2-stepper button:first-child")[1].click()');
    assert.equal(await js(`(() => {
      const action=document.querySelector('.p2-customer-checkout').getBoundingClientRect();
      const nav=document.querySelector('.p2-customer-nav').getBoundingClientRect();
      return action.top > 0 && Math.abs(action.bottom - nav.top) < 2;
    })()`),true, 'confirm bar remains above bottom navigation');
    for (let i=0;i<9;i++) await js('document.querySelector(".p2-stepper button:first-child").click()');
    await js(`document.querySelector('[aria-label="เพิ่ม Second food"]').click()`);
    await js(`document.querySelector('[aria-label="เพิ่ม Included dish"]').click()`);
    assert.equal(await js('!!document.querySelector(".p2-customer-basket")'),false);
    await js('document.querySelector(".p2-customer-checkout button").click()');
    await wait('document.querySelector(".p2-customer-review[open]")');
    assert.equal(await js('document.querySelector(".p2-customer-review").matches(":modal")'),true);
    assert.equal(await js('document.body.style.overflow'),'hidden');
    assert.equal(await js(`(() => {
      const popup=document.querySelector('.p2-customer-review').getBoundingClientRect();
      return popup.left >= 0 && popup.right <= innerWidth && popup.top >= 0 && popup.bottom <= innerHeight;
    })()`),true, 'confirmation popup fits the mobile viewport');
    assert.equal(await js('!!window.sent'),false, 'first click only reviews the order');
    assert.ok((await js('document.querySelector(".p2-customer-basket").innerText')).includes('Test food'));
    assert.deepEqual(await js(`Array.from(document.querySelectorAll('.p2-customer-basket .p2-line span'),
      el => el.firstChild.textContent)`), ['Included dish', 'Test food', 'Second food']);
    assert.equal(await js(`document.querySelector('.p2-customer-checkout-total strong').textContent`), '฿118.00');
    await js('document.querySelector(".p2-customer-basket .p2-secondary").click()');
    assert.equal(await js('document.querySelector(".p2-stepper output").textContent'),'1');
    await js('document.querySelector(".p2-customer-checkout button").click()');
    assert.equal(await js('!!window.sent'),false);
    assert.equal(await js(`document.querySelector('.p2-customer-basket').innerText.includes('หมายเหตุถึงครัว')`), false);
    assert.equal(await js(`document.querySelector('.p2-customer-basket input, .p2-customer-basket textarea') !== null`), false);
    await js('for(let i=0;i<20;i++) document.querySelector(".p2-customer-review button[type=submit]")?.click()');
    await wait('document.querySelector(".p2-history-item") && !document.querySelector("#p2-customer-orders").hidden');
    assert.equal(await js('window.posts'),1, 'rapid confirm clicks send one order');
    assert.equal(await js('!!document.querySelector(".p2-customer-review")'),false);
    assert.equal(await js('document.body.style.overflow'),'');
    assert.deepEqual(await js('window.sent.items'), [
      { itemId: 'food', quantity: 1 },
      { itemId: 'food2', quantity: 1 },
      { itemId: 'included', quantity: 1 },
    ]);
    assert.equal(await js('"note" in window.sent'), false);
    await js('window.fixture.tickets[0].status="DONE"; window.fixture.bill.items.push(...window.fixture.catalog); window.fixture.bill.addonSatang=11800; window.fixture.bill.totalSatang=31700; window.changed()');
    await wait('document.querySelector(".p2-status.done")');
    await js('document.querySelector(".p2-customer-nav button:last-child").click()');
    assert.ok((await js('document.querySelector("#p2-customer-payment").innerText')).includes('317.00'));
    await js('document.querySelector(".p2-customer-nav button:first-child").click()');
    assert.equal(await js('document.querySelector("#p2-customer-menu").innerText.includes("Package")'),false);
    for (const width of [320,365,390,820]) {
      win.setContentSize(width,844);
      await new Promise(resolve=>setTimeout(resolve,100));
      assert.equal(await js('document.documentElement.scrollWidth <= innerWidth'),true);
      assert.equal(await js('Math.round(document.querySelector(".p2-customer-nav").getBoundingClientRect().bottom) === innerHeight'),true);
      assert.equal(await js(`(() => {
        const cards=[...document.querySelectorAll('.p2-menu-card')].map(el=>el.getBoundingClientRect());
        const row=document.querySelector('.p2-menu-card');
        const photo=row.querySelector('.p2-menu-photo').getBoundingClientRect();
        const controls=row.querySelector('.p2-stepper').getBoundingClientRect();
        return cards[1].top >= cards[0].bottom && cards[0].width > innerWidth - 80 && controls.left > photo.right && controls.right <= cards[0].right;
      })()`),true, 'one full-width row per dish, photo left and controls right');
    }
    console.log('PASS customer logo, 3 bottom pages, retained basket, order submission, live kitchen status, payment totals and mobile widths.');
  } catch(error) { console.error(error); exitCode=1; }
  finally { win?.destroy(); await server?.close(); app.exit(exitCode); }
});
