const { app, BrowserWindow } = require('electron');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs/promises');
app.disableHardwareAcceleration();
app.on('window-all-closed', () => {}); // Let the test finish server cleanup and report its exit code.
app.setPath('userData', path.resolve(__dirname, '../../.tmp/kitchen-cancellation-ui-profile'));
app.whenReady().then(async () => {
  const { createServer } = await import('vite');
  const { default: react } = await import('@vitejs/plugin-react');
  const now = new Date().toISOString();
  const ticket = { id: '20000000-0000-4000-8000-000000000001', queueNumber: 1,
    status: 'NEW', bill: { tableLabel: '3', version: 2 }, createdAt: now,
    items: [{ name: 'ยำกุ้ง', quantity: 2 }, { name: 'ข้าว', quantity: 1 }], note: '' };
  let tickets = [ticket];
  const regularItems = ticket.items;
  ticket.items = Array.from({ length: 20 }, (_, i) => ({
    name: `อาหารทดสอบ ${i + 1}`,
    quantity: i % 3 + 1,
    priceSatang: i % 2 === 0 ? 0 : 12345,
  }));
  tickets = Array.from({ length: 20 }, (_, i) => ({ ...ticket, id: i === 0 ? ticket.id : `20000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`, queueNumber: i + 1 }));
  let reasons = [{ id: 'reason-1', name: 'ของหมด', active: true }];
  tickets[0].items[0].itemId = 'shrimp';
  tickets[1].items = [{ ...ticket.items[0], itemId: 'rice' }];
  const imageUrls = { shrimp: '/api/pos2/menu-images/shrimp/v1', rice: '/api/pos2/menu-images/rice/v2' };
  let cancellation;
  let requests = 0;
  let mutations = 0;
  const server = await createServer({
    configFile: false, root: path.resolve(__dirname, '..'), plugins: [react(), {
      name: 'cancellation-test-api', configureServer(server) {
        server.middlewares.use(async (req, res, next) => {
          if (!req.url.startsWith('/api/')) return next();
          if (req.method !== 'GET') mutations++;
          let text = '';
          for await (const chunk of req) text += chunk;
          const body = text ? JSON.parse(text) : null;
          let result;
          if (req.url === '/api/pos2/me') result = { user: { role: 'CHEF', displayName: 'ครัวทดสอบ' } };
          else if (req.url === '/api/pos2/kitchen') result = { tickets, imageUrls };
          else if (Object.values(imageUrls).includes(req.url)) {
            res.setHeader('Content-Type', 'image/png');
            res.end(await fs.readFile(path.resolve(__dirname, '../../frontend/src/features/pos2/assets/receipt-logo.png')));
            return;
          }
          else if (req.url === '/api/pos2/kitchen/reasons') result = { reasons: reasons.filter(r => r.active) };
          else if (req.url.endsWith('/cancel')) {
            cancellation = body; requests++; tickets = []; result = {};
          } else if (req.url === '/api/admin/me') result = { admin: { username: 'admin-qa' } };
          else if (req.url === '/api/admin/pos2/catalog') result = { items: [], categories: [] };
          else if (req.url.endsWith('/bill-changes/count')) result = { count: 0 };
          else if (req.url === '/api/admin/pos2/cancellation-reasons') {
            if (body) reasons.push({ id: 'reason-2', ...body });
            result = body ? { reason: reasons.at(-1) } : { reasons };
          } else if (req.url.startsWith('/api/admin/pos2/cancellation-reasons/')) {
            reasons = reasons.map(r => r.id === req.url.split('/').at(-1) ? { ...r, ...body } : r);
            result = {};
          } else if (req.url === '/api/admin/pos2/cancellations') result = { cancellations: [{
            id: 'log-1', tableLabel: '3', scope: 'ITEMS', reason: 'ของหมด', actorName: 'chef-qa',
            createdAt: now, before: { totalSatang: 41700, receiptNumber: 'QA-1' },
            after: { totalSatang: 31700 }, items: [ticket.items[0]],
          }] };
          else { res.statusCode = 404; result = { message: `Unexpected test API ${req.url}` }; }
          res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(result));
        });
      },
    }], server: { host: '127.0.0.1', port: 43831, fs: { allow: [path.resolve(__dirname, '../..')] } },
  });
  const win = new BrowserWindow({ show: false, width: 1280, height: 800,
    webPreferences: { sandbox: true, contextIsolation: true, backgroundThrottling: false } });
  const js = code => win.webContents.executeJavaScript(code);
  async function wait(condition) {
    for (let attempt = 0; attempt < 100; attempt++) {
      if (await js(`Boolean(${condition})`)) return;
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    throw new Error(`UI timeout: ${condition}\n${await js('document.body.innerText')}`);
  }
  const click = text => js(`Array.from(document.querySelectorAll('button')).find(el => el.textContent.includes(${JSON.stringify(text)})).click()`);
  try {
    await server.listen();
    const origin = `http://127.0.0.1:${server.httpServer.address().port}`;
    await win.loadURL(`${origin}/pos-v2/kitchen`);
    await wait(`document.querySelector('.p2-kitchen-cancel')`);
    await js(`localStorage.removeItem('pos2-kitchen-checklist')`);
    await win.loadURL(`${origin}/pos-v2/kitchen`);
    await wait(`document.querySelector('.p2-kitchen-food-check')`);
    assert.equal(await js(`document.querySelectorAll('.p2-kitchen-row').length`), 20);
    assert.equal(await js(`document.querySelectorAll('.p2-kitchen-foods li').length`), 20);
    const groups = await js(`Array.from(document.querySelectorAll('.p2-kitchen-columns section'),
      section => Array.from(section.querySelectorAll('.p2-kitchen-food-name'), el => el.textContent))`);
    assert.deepEqual(groups[0], ticket.items.filter(item => !item.priceSatang).map(item => item.name));
    assert.deepEqual(groups[1], ticket.items.filter(item => item.priceSatang).map(item => item.name));
    assert.deepEqual(await js(`Array.from(document.querySelectorAll('.p2-kitchen-columns h3'), el => el.textContent)`),
      ['แพ็กเกจหมูกระทะ', 'Add-on']);
    assert.equal(await js(`/ฟรี|เสียเงิน|฿|บาท|12345|123[.]45/.test(document.body.innerText)`), false);
    await wait(`document.querySelector('.p2-food-thumbnail img')?.src.endsWith('/shrimp/v1')`);
    assert.equal(await js(`document.querySelectorAll('.p2-food-thumbnail').length`), 1);
    await js(`document.querySelector('.p2-food-thumbnail').click()`);
    await wait(`document.querySelector('.p2-food-preview[open] img')?.naturalWidth > 0`);
    await js(`document.querySelector('.p2-food-preview button').click()`);
    await js(`document.querySelector('.p2-kitchen-food-check').click()`);
    assert.equal(await js(`document.querySelector('.p2-kitchen-food-check').getAttribute('aria-pressed')`), 'true');
    assert.equal(await js(`getComputedStyle(document.querySelector('.p2-kitchen-food-name')).textDecorationLine`), 'line-through');
    await js(`document.querySelectorAll('.p2-kitchen-row')[1].click()`);
    await wait(`document.querySelector('.p2-food-thumbnail img')?.src.endsWith('/rice/v2')`);
    assert.equal(await js(`document.querySelector('.p2-kitchen-columns section:last-child p').textContent`), 'ไม่มีรายการ');
    console.log('PASS kitchen photos: menu matching, missing photos, preview and queue switch.');
    assert.equal(await js(`document.querySelector('.p2-kitchen-food-check').getAttribute('aria-pressed')`), 'false');
    await js(`document.querySelectorAll('.p2-kitchen-row')[0].click()`);
    assert.equal(await js(`document.querySelector('.p2-kitchen-food-check').getAttribute('aria-pressed')`), 'true');
    await win.loadURL(`${origin}/pos-v2/kitchen`);
    await wait(`document.querySelector('.p2-kitchen-food-check')`);
    assert.equal(await js(`document.querySelector('.p2-kitchen-food-check').getAttribute('aria-pressed')`), 'true', 'check survives refresh');
    await js(`document.querySelector('.p2-kitchen-food-check').click()`);
    assert.equal(await js(`document.querySelector('.p2-kitchen-food-check').getAttribute('aria-pressed')`), 'false');
    assert.equal(mutations, 0, 'local checks must not write to any API');
    assert.equal(tickets[0].status, 'NEW');
    for (const width of [1920, 1280, 800]) {
      win.setContentSize(width, 900);
      await new Promise(resolve => setTimeout(resolve, 100));
      assert.equal(await js(`(() => {
        const [left, right] = document.querySelectorAll('.p2-kitchen-columns section');
        return left.offsetWidth === right.offsetWidth && left.offsetLeft < right.offsetLeft
          && left.scrollWidth <= left.clientWidth && right.scrollWidth <= right.clientWidth;
      })()`), true, 'equal kitchen columns at ' + width);
      assert.equal(await js(`document.querySelector('.p2-kitchen-row').getBoundingClientRect().height <= 86`), true);
      const rowHeight = await js(`document.querySelector('.p2-kitchen-foods li').getBoundingClientRect().height`);
      assert.ok(rowHeight <= 42, `Food row height ${rowHeight} at width ${width}`);
      assert.equal(await js(`getComputedStyle(document.querySelector('.p2-kitchen-foods li')).fontSize`), '16px');
      assert.equal(await js(`(() => {
        const pane = document.querySelector('.p2-kitchen-detail-scroll'); pane.scrollTop = pane.scrollHeight;
        return document.querySelector('.p2-kitchen-foods li:last-child').getBoundingClientRect().bottom <= pane.getBoundingClientRect().bottom;
      })()`), true, 'all 20 foods remain reachable by scrolling');
    }
    await fs.mkdir(path.resolve(__dirname, '../../.tmp/kitchen-cancellation-ui'), { recursive: true });
    win.setContentSize(1280, 900);
    await js(`document.querySelector('.p2-kitchen-detail-scroll').scrollTop = 0`);
    await fs.writeFile(path.resolve(__dirname, '../../.tmp/kitchen-cancellation-ui/compact-20-orders.png'), (await win.webContents.capturePage()).toPNG());
    ticket.items = regularItems;
    tickets = [ticket];
    await win.loadURL(`${origin}/pos-v2/kitchen`);
    await wait(`document.querySelector('.p2-kitchen-cancel')`);
    await click('ยกเลิกบิล / รายการ');
    await wait(`document.querySelector('dialog[open]') && document.querySelector('.p2-cancel-shortcuts button')`);
    assert.equal(await js(`document.querySelector('.p2-cancel-buttons button:last-child').disabled`), true);
    await js(`{ const el = document.querySelector('dialog select'); el.value = 'ITEMS'; el.dispatchEvent(new Event('change', { bubbles: true })); }`);
    await wait(`document.querySelector('dialog input[type=checkbox]')`);
    await click('ของหมด');
    assert.equal(await js(`document.querySelector('.p2-cancel-buttons button:last-child').disabled`), true);
    await js(`document.querySelector('dialog input[type=checkbox]').click()`);
    await wait(`!document.querySelector('.p2-cancel-buttons button:last-child').disabled`);
    await fs.mkdir(path.resolve(__dirname, '../../.tmp/kitchen-cancellation-ui'), { recursive: true });
    await win.webContents.capturePage(undefined, { stayHidden: true });
    await new Promise(resolve => setTimeout(resolve, 200));
    await fs.writeFile(path.resolve(__dirname, '../../.tmp/kitchen-cancellation-ui/dialog.png'),
      (await win.webContents.capturePage(undefined, { stayHidden: true })).toPNG());
    await click('ยืนยันยกเลิกรายการ');
    await wait(`!document.querySelector('dialog') && document.body.innerText.includes('บันทึกเหตุผลให้หลังบ้าน')`);
    assert.equal(requests, 1);
    assert.equal(cancellation.scope, 'ITEMS');
    assert.equal(cancellation.version, 2);
    assert.equal(cancellation.reason, 'ของหมด');
    assert.deepEqual(cancellation.indexes, [0]);
    assert.match(cancellation.key, /^[a-f0-9-]{36}$/i);
    await win.loadURL(`${origin}/pos-v2/manage`);
    await wait(`document.querySelector('.p2-manage-switcher')`);
    await click('ยกเลิกจากครัว / เหตุผลลัด');
    await wait(`document.querySelector('.p2-cancellation-log')`);
    assert.ok((await js('document.body.innerText')).includes('เหตุผล: ของหมด'));
    assert.ok((await js('document.body.innerText')).includes('chef-qa'));
    await js(`{ const input = document.querySelector('.p2-cancellation-admin input');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, 'ลูกค้าเปลี่ยนใจ');
      input.dispatchEvent(new Event('input', { bubbles: true })); }`);
    await wait(`!document.querySelector('.p2-cancellation-admin form button').disabled`);
    await click('เพิ่มเหตุผลลัด');
    await wait(`Array.from(document.querySelectorAll('.p2-cancel-shortcuts button')).some(el => el.textContent.includes('ลูกค้าเปลี่ยนใจ'))`);
    await click('ลูกค้าเปลี่ยนใจ · เปิดใช้งาน');
    await wait(`document.body.innerText.includes('ลูกค้าเปลี่ยนใจ · ปิดใช้งาน')`);
    console.log('PASS kitchen cancellation UI: required reason, selected food, shortcut, submission, admin history, add and disable reasons.');
  } finally { win.destroy(); await server.close(); }
}).then(() => app.exit(0)).catch(error => { console.error(error); app.exit(1); });
