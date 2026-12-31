const { app, BrowserWindow } = require('electron');
const uiOrigin = process.env.POS2_QA_UI_ORIGIN || 'http://localhost:5173';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
app.setPath('userData', path.resolve(__dirname, '../../.tmp/pos2-ui-profile'));
app.disableHardwareAcceleration();
app.commandLine.appendSwitch('force-device-scale-factor', '1');
app.on('window-all-closed', () => {});
app.whenReady().then(async () => {
  const output = path.resolve(__dirname, '../../.tmp/pos2-ui');
  fs.mkdirSync(output, { recursive: true });
  const errors = [];
  const win = new BrowserWindow({
    show: false,
    width: 1480,
    height: 1050,
    webPreferences: {
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
      partition: `pos2-ui-${Date.now()}`,
    },
  });
  win.webContents.on('console-message', (_event, level, message) => {
    if (level === 3 && !/401|Failed to load resource/.test(message)) errors.push(message);
  });
  let target = win;
  async function withAdminWindow(work) {
    const admin = new BrowserWindow({
      show: false, width: 1280, height: 800,
      webPreferences: { session: win.webContents.session, backgroundThrottling: false },
    });
    target = admin;
    try {
      await work(admin);
    } finally {
      target = win;
      admin.destroy();
    }
  }
  const js = async (code) => {
    try {
      return await target.webContents.executeJavaScript(code);
    } catch (e) {
      console.error('Renderer evaluation failed:', code);
      console.error(errors);
      throw e;
    }
  };
  win.webContents.on('dom-ready', () => {
    win.webContents
      .executeJavaScript(
        'window.__qaPrintCalls = []; window.print = () => { window.__qaPrintCalls.push(document.querySelector(".p2-receipt")?.dataset.documentType); }; void 0;',
      )
      .catch(() => {});
  });
  const wait = async (condition) => {
    for (let i = 0; i < 150; i++) {
      if (await js(`Boolean(${condition})`)) return;
      await new Promise((resolve) => setTimeout(resolve, 60));
    }
    throw new Error(`UI timeout: ${condition}\n${await js('document.body.innerText')}`);
  };
  const fill = async (selector, value) =>
    js(`{
    const el = document.querySelector(${JSON.stringify(selector)});
    Object.getOwnPropertyDescriptor(el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, 'value').set.call(el, ${JSON.stringify(value)});
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }`);
  const clickText = async (selector, text) =>
    js(
      `Array.from(document.querySelectorAll(${JSON.stringify(selector)})).find(el => el.textContent.includes(${JSON.stringify(text)})).click()`,
    );
  const screenshot = async (name) => {
    await target.webContents.capturePage(undefined, { stayHidden: true });
    await new Promise((resolve) => setTimeout(resolve, 180));
    fs.writeFileSync(
      path.join(output, name + '.png'),
      (await target.webContents.capturePage(undefined, { stayHidden: true })).toPNG(),
    );
  };
  try {
    await win.loadURL(`${uiOrigin}/pos-v2/counter`);
    await wait('document.querySelector("input[autocomplete=username]")');
    await fill('input[autocomplete=username]', 'pos2-qa');
    await fill('input[type=password]', 'Pos2-Test-Only-1234');
    await js('document.querySelector("form").requestSubmit()');
    await wait(
      'document.querySelector(".p2-counter-layout") && document.querySelectorAll(".p2-menu-card").length === 2',
    );
    await screenshot('counter-empty');
    await win.loadURL(`${uiOrigin}/pos-v2/manage`);
    await wait('document.querySelector("input[autocomplete=username]")');
    await fill('input[autocomplete=username]', 'pos2-owner-qa');
    await fill('input[type=password]', 'Pos2-Test-Only-1234');
    await js('document.querySelector("form").requestSubmit()');
    await wait('document.querySelectorAll(".p2-catalog-row").length === 2');
    await js(
      'Array.from(document.querySelectorAll(".p2-catalog-row")).find(el => el.textContent.includes("หมูกระทะ")).querySelector("button").click()',
    );
    await fill('input[type=number]', '199');
    await js('document.querySelector("form").requestSubmit()');
    await wait('document.querySelector(".p2-notice")');
    await js(
      'const select=document.querySelector("form select"); select.value="ADDON"; select.dispatchEvent(new Event("change",{bubbles:true}))',
    );
    await fill('input[maxlength="100"]', 'ยำหมึกสด');
    await fill('input[type=number]', '59');
    await js('document.querySelector("form").requestSubmit()');
    await wait(
      `!document.querySelector('fieldset').disabled && document.querySelector('input[maxlength="100"]').value === ''`,
    );
    await clickText('.p2-tabs button', 'เมนูรอง');
    await wait(
      'Array.from(document.querySelectorAll(".p2-catalog-row")).some(el=>el.textContent.includes("ยำหมึกสด"))',
    );
    await screenshot('management');
    await clickText('.p2-manage-switcher button', 'หมวดหมู่');
    await wait('document.querySelector("#p2-category-name")');
    await fill('#p2-category-name', 'ทดสอบหมวด');
    await js('document.querySelector("#p2-category-name").closest("form").requestSubmit()');
    await wait(
      'document.querySelector("#p2-category-name").value === "" && !document.querySelector("fieldset").disabled',
    );
    await js(
      'Array.from(document.querySelectorAll(".p2-catalog-row")).find(el => el.textContent.includes("ทดสอบหมวด")).querySelector("button").click()',
    );
    await fill('#p2-category-name', 'ทดสอบหมวดใหม่');
    await js('document.querySelector("#p2-category-name").closest("form").requestSubmit()');
    await wait(
      'document.querySelector("#p2-category-name").value === "" && !document.querySelector("fieldset").disabled',
    );
    await screenshot('management-categories');
    await clickText('.p2-manage-switcher button', 'รายการเมนู');
    await js(
      'Array.from(document.querySelectorAll(".p2-catalog-row")).find(el => el.textContent.includes("ยำหมึกสด")).querySelector("button").click()',
    );
    await wait('document.querySelector("#p2-item-category")');
    await js(
      '{ const select = document.querySelector("#p2-item-category"); select.value = Array.from(select.options).find(option => option.textContent.includes("ทดสอบหมวดใหม่")).value; select.dispatchEvent(new Event("change", { bubbles: true })); void 0; }',
    );
    await js(`(async () => {
      const canvas = document.createElement('canvas'); canvas.width = 1600; canvas.height = 1200;
      const ctx = canvas.getContext('2d'); ctx.fillStyle = '#ead4a9'; ctx.fillRect(0, 0, 1600, 1200);
      ctx.fillStyle = '#ae4a28'; ctx.beginPath(); ctx.arc(800, 600, 420, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff9eb'; ctx.beginPath(); ctx.arc(800, 600, 300, 0, Math.PI * 2); ctx.fill();
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
      const transfer = new DataTransfer(); transfer.items.add(new File([blob], 'menu-photo.png', { type: 'image/png' }));
      const input = document.querySelector('#p2-menu-image'); input.files = transfer.files; input.dispatchEvent(new Event('change', { bubbles: true })); return true;
    })()`);
    await wait(
      'document.querySelector(".p2-menu-image-preview img")?.naturalWidth === 1200 && !document.querySelector("fieldset").disabled',
    );
    await screenshot('management-photo-preview');
    await js('document.querySelector("#p2-item-category").closest("form").requestSubmit()');
    await wait(
      `document.querySelector('input[maxlength="100"]').value === '' && !document.querySelector('fieldset').disabled`,
    );
    await win.loadURL(`${uiOrigin}/pos-v2/counter`);
    await wait('document.querySelectorAll(".p2-menu-card").length === 2');
    await fill('input[placeholder="เช่น A01"]', 'UI02');
    for (let i = 0; i < 3; i++)
      await js(`document.querySelector('button[aria-label="เพิ่ม หมูกระทะ"]').click()`);
    await clickText('.p2-menu-section .p2-tabs button', 'เมนูรอง');
    await clickText('.p2-category-tabs button', 'หมูกระทะ');
    await wait('document.querySelectorAll(".p2-menu-card").length === 1');
    await js(`document.querySelector('button[aria-label="เพิ่ม ตะแกรงย่าง"]').click()`);
    await screenshot('counter-free-category');
    await clickText('.p2-category-tabs button', 'ทั้งหมด');
    await wait(`document.querySelector('button[aria-label="เพิ่ม ยำกุ้งสด"]')`);
    await js(`document.querySelector('button[aria-label="เพิ่ม ยำกุ้งสด"]').click()`);
    await fill('input[placeholder="เช่น ไม่เผ็ด / แยกน้ำยำ"]', 'ไม่เผ็ด');
    await js(`document.querySelector('button[form="p2-counter-order"]').click()`);
    await wait(
      'document.querySelector(".p2-bill-panel h2").textContent.includes("UI02") && document.querySelector(".p2-order-history")',
    );
    assert.ok((await js('document.querySelector(".p2-bill-panel").innerText')).includes('597.00'));
    await screenshot('counter-bill');
    await wait('document.querySelector(".p2-receipt img")');
    await wait('window.__qaPrintCalls?.length === 1');
    assert.equal(await js('window.__qaPrintCalls[0]'), 'ENTRY');
    const receipt = await js('document.querySelector(".p2-receipt").innerText');
    assert.ok(receipt.includes('หมูกระทะ'));
    assert.ok(receipt.includes('597.00'));
    assert.ok(!receipt.includes('เลขที่บิล'));
    assert.ok(!receipt.includes('ยำกุ้งสด'));
    assert.ok(!receipt.includes('656.00'));
    assert.ok(
      !receipt.includes('ตะแกรงย่าง'),
      'Free included items must not appear on the payable receipt',
    );
    assert.ok(!receipt.includes('ยอดแพ็กเกจ'));
    assert.ok(!receipt.includes('เมนูรอง'));
    assert.ok(receipt.includes('จำนวน : 3 ท่าน'));
    assert.ok(receipt.includes('ชื่อพนักงาน : 8SIAN'));
    assert.ok(receipt.includes('พิมพ์ :'));
    assert.ok(receipt.includes('ค่าแพ็กเกจ'));
    assert.equal(
      await js('document.querySelector(".p2-receipt").firstElementChild.className'),
      'p2-receipt-qr',
    );
    await screenshot('main-receipt');
    fs.writeFileSync(
      path.join(output, 'main-receipt.pdf'),
      await win.webContents.printToPDF({ printBackground: true, pageSize: 'A5' }),
    );
    await clickText('.p2-receipt-actions button', 'ปิด');
    const customerUrl = await js('document.querySelector(".p2-link").href');
    await win.loadURL(customerUrl);
    await wait('document.querySelectorAll(".p2-menu-card").length >= 3');
    await wait(
      'Array.from(document.querySelectorAll(".p2-menu-card")).find(el => el.querySelector("h3").textContent.includes("ยำหมึกสด"))?.querySelector("img.p2-menu-photo")?.naturalWidth === 1200',
    );
    assert.equal(
      await js('document.querySelectorAll(".p2-menu-card .p2-menu-photo-empty").length > 0'),
      true,
    );
    await clickText('.p2-category-tabs button', 'หมูกระทะ');
    await js(`document.querySelector('button[aria-label="เพิ่ม ตะแกรงย่าง"]').click()`);
    await clickText('.p2-category-tabs button', 'ทั้งหมด');
    await js(`document.querySelector('button[aria-label="เพิ่ม ยำหมึกสด"]').click()`);
    await js(
      'document.querySelector(".p2-customer-basket form")?.requestSubmit() || document.querySelector("form.p2-customer-basket").requestSubmit()',
    );
    await wait(
      'document.querySelector(".p2-notice") && document.querySelectorAll(".p2-history-item").length === 2',
    );
    await screenshot('customer-desktop');
    win.setContentSize(390, 844);
    await new Promise((resolve) => setTimeout(resolve, 300));
    assert.equal(await js('document.documentElement.scrollWidth <= window.innerWidth'), true);
    await screenshot('customer-mobile');
    assert.ok(
      (
        await js(
          'Array.from(document.querySelectorAll(".p2-customer .p2-totals")).at(-1).innerText',
        )
      ).includes('656.00'),
    );
    const orderWin = new BrowserWindow({
      show: false,
      width: 390,
      height: 844,
      webPreferences: {
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
        backgroundThrottling: false,
        session: win.webContents.session,
      },
    });
    await orderWin.loadURL(customerUrl);
    win.setContentSize(1480, 1050);
    await win.loadURL(`${uiOrigin}/pos-v2/kitchen`);
    await wait('document.querySelectorAll(".p2-kitchen-row").length === 2');
    const initialQueue = await js('document.querySelector(".p2-kitchen-number").textContent');
    assert.match(initialQueue, /#\d+/);
    await screenshot('kitchen');
    await js('document.querySelector(".p2-kitchen-action").click()');
    await wait('document.querySelector(".p2-kitchen-detail.preparing")');
    assert.equal(
      await js('document.querySelector(".p2-kitchen-number").textContent'),
      initialQueue,
    );
    await js('document.querySelectorAll(".p2-kitchen-filters button")[2].click()');
    await wait('document.querySelectorAll(".p2-kitchen-row").length === 1');
    assert.equal(
      await js('document.querySelector(".p2-kitchen-number").textContent'),
      initialQueue,
    );
    await js('document.querySelectorAll(".p2-kitchen-filters button")[0].click()');
    await wait('document.querySelectorAll(".p2-kitchen-row").length === 2');
    for (const [width, height] of [
      [1906, 843],
      [1280, 800],
      [1024, 700],
      [768, 1024],
      [390, 844],
    ]) {
      win.setContentSize(width, height);
      await new Promise((resolve) => setTimeout(resolve, 180));
      const metrics = await js(`({
        width: innerWidth, height: innerHeight,
        scrollWidth: document.documentElement.scrollWidth, scrollHeight: document.documentElement.scrollHeight,
        lanes: Array.from(document.querySelectorAll('.p2-kitchen-sidebar, .p2-kitchen-detail')).map(el => { const r = el.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right }; }),
        buttons: Array.from(document.querySelectorAll('.p2-kitchen-action')).map(el => el.getBoundingClientRect().height),
        rows: Array.from(document.querySelectorAll('.p2-kitchen-row')).map(el => el.getBoundingClientRect().height),
        actionBottom: document.querySelector('.p2-kitchen-action').getBoundingClientRect().bottom,
        buttonWidth: document.querySelector('.p2-kitchen-action').getBoundingClientRect().width,
        detailWidth: document.querySelector('.p2-kitchen-detail').getBoundingClientRect().width,
        footer: !!document.querySelector('.p2-footer')
      })`);
      assert.ok(
        metrics.scrollHeight <= metrics.height + 1 && metrics.scrollWidth <= metrics.width + 1,
        JSON.stringify(metrics),
      );
      assert.equal(metrics.lanes.length, 2);
      assert.equal(new Set(metrics.rows).size, 1, 'Queue rows must all have equal height');
      assert.ok(metrics.actionBottom <= metrics.height + 1, JSON.stringify(metrics));
      assert.ok(metrics.buttonWidth > metrics.detailWidth * 0.75, JSON.stringify(metrics));
      assert.ok(
        metrics.lanes.every(
          (lane) =>
            lane.bottom <= metrics.height + 1 && lane.left >= 0 && lane.right <= metrics.width + 1,
        ),
        JSON.stringify(metrics),
      );
      assert.ok(
        metrics.buttons.every((height) => height >= 44),
        JSON.stringify(metrics),
      );
      assert.equal(metrics.footer, false);
      await screenshot(`kitchen-${width}x${height}`);
    }
    win.setContentSize(1480, 1050);
    await js('document.querySelector(".p2-kitchen-action.finish").click()');
    await wait('document.querySelectorAll(".p2-kitchen-row").length === 1');
    await js('document.querySelector(".p2-kitchen-action").click()');
    await wait('document.querySelector(".p2-kitchen-detail.preparing")');
    await js('document.querySelector(".p2-kitchen-action.finish").click()');
    await wait('document.querySelectorAll(".p2-kitchen-row").length === 0');
    let pushed = false;
    for (let i = 0; i < 100; i++) {
      if (
        await orderWin.webContents.executeJavaScript(
          'Boolean(document.querySelector(".p2-customer")?.innerText.includes("715.00") && document.querySelectorAll(".p2-status.done").length === 2)',
        )
      ) {
        pushed = true;
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 60));
    }
    assert.ok(
      pushed,
      'Kitchen completion must update the already-open QR page through SSE without reloading',
    );
    fs.writeFileSync(
      path.join(output, 'customer-kitchen-complete.png'),
      (await orderWin.webContents.capturePage(undefined, { stayHidden: true })).toPNG(),
    );
    orderWin.destroy();
    await win.loadURL(`${uiOrigin}/pos-v2/counter`);
    await wait('document.querySelector(".p2-table-card")');
    await clickText('.p2-table-card', 'UI02');
    await wait('document.querySelector(".p2-bill-panel h2").textContent.includes("UI02")');
    await wait('!document.querySelector(".p2-pay").disabled');
    const billRequests = await js(
      'performance.getEntriesByType("resource").filter(entry => entry.name.includes("/api/pos2/")).length',
    );
    await new Promise((resolve) => setTimeout(resolve, 11000));
    assert.equal(
      await js(
        'performance.getEntriesByType("resource").filter(entry => entry.name.includes("/api/pos2/")).length',
      ),
      billRequests,
      'Counter must make no background polling requests',
    );
    await clickText('.p2-pay', 'รับชำระ');
    await wait('document.querySelector(".p2-payment")');
    assert.equal(await js('document.querySelectorAll(".p2-payment-method").length'), 3);
    assert.equal(await js('document.querySelectorAll(".p2-payment select").length'), 0);
    await clickText('.p2-payment-method', 'เงินโอน');
    assert.equal(
      await js('document.querySelector(".p2-payment-method.active").textContent'),
      'เงินโอน',
    );
    await screenshot('payment-transfer');
    await clickText('.p2-payment-method', 'เงินสดและเงินโอน');
    assert.equal(
      await js(`document.querySelector('button[form="p2-counter-payment"]').disabled`),
      true,
    );
    await fill('#p2-transfer-amount', '300.00');
    assert.equal(await js('document.querySelector("#p2-cash-received").value'), '');
    await fill('#p2-cash-received', '500.00');
    assert.ok((await js('document.querySelector(".p2-change").textContent')).includes('85.00'));
    await screenshot('payment-mixed');
    await js(`document.querySelector('button[form="p2-counter-payment"]').click()`);
    await wait('document.querySelector(".p2-notice")?.textContent.includes("ปิดบิลแล้ว")');
    await wait(
      'window.__qaPrintCalls?.length === 1 && document.querySelector(".p2-receipt")?.dataset.documentType === "RECEIPT"',
    );
    const paidReceipt = await js('document.querySelector(".p2-receipt").innerText');
    assert.ok(
      paidReceipt.includes('715.00') &&
        paidReceipt.includes('85.00') &&
        paidReceipt.includes('ยำหมึกสด'),
    );
    assert.ok(paidReceipt.includes('สาขาติวานนท์') && paidReceipt.includes('0923363626'));
    assert.ok(!paidReceipt.includes('เลขที่บิล'));
    assert.equal(await js('!!document.querySelector(".p2-receipt-qr")'), false);
    await screenshot('paid-bill');
    await win.loadURL(customerUrl);
    await wait('document.querySelector(".p2-alert")?.textContent.includes("ปิดบิลแล้ว")');
    assert.equal(await js('document.querySelectorAll(".p2-menu-card").length'), 0);
    assert.deepEqual(errors, []);
    // Long lists must remain inside their panes; checkout stays visible at all sizes.
    const fixtureCookies = (
      await win.webContents.session.cookies.get({ url: 'http://localhost:3102' })
    )
      .map((cookie) => `${cookie.name}=${cookie.value}`)
      .join('; ');
    async function fixture(path, body, method = body ? 'POST' : 'GET') {
      const response = await fetch(`http://localhost:3102${path}`, {
        method,
        headers: { Origin: uiOrigin, 'Content-Type': 'application/json', Cookie: fixtureCookies },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const data = await response.json();
      assert.ok(response.ok, JSON.stringify(data));
      return data;
    }
    const paidUiBill = (await fixture('/api/pos2/bills?status=PAID')).bills.find(
      (bill) => bill.tableLabel === 'UI02',
    );
    assert.equal(paidUiBill.paymentMethod, 'MIXED');
    assert.equal(paidUiBill.transferSatang, 30000);
    assert.equal(paidUiBill.receivedSatang, 80000);
    assert.equal(paidUiBill.changeSatang, 8500);
    const fixtureCatalog = (await fixture('/api/pos2/catalog')).items;
    const fixtureMain = fixtureCatalog.find((item) => item.kind === 'MAIN');
    const extras = [];
    for (let index = 0; index < 30; index++)
      extras.push(
        (
          await fixture('/api/admin/pos2/catalog', {
            name: `เมนูทดสอบรายการยาว ${index + 1}`,
            kind: 'ADDON',
            priceSatang: 100,
            active: true,
            sortOrder: index + 10,
          })
        ).item,
      );
    await fixture('/api/pos2/bills', {
      key: randomUUID(),
      tableLabel: 'DENSE',
      note: '',
      items: [
        { itemId: fixtureMain.id, quantity: 3 },
        ...extras.map((item) => ({ itemId: item.id, quantity: 1 })),
      ],
    });
    for (let index = 0; index < 20; index++)
      await fixture('/api/pos2/bills', {
        key: randomUUID(),
        tableLabel: `LAYOUT-${index + 1}`,
        note: '',
        items: [{ itemId: fixtureMain.id, quantity: 1 }],
      });
    await win.loadURL(`${uiOrigin}/pos-v2/counter`);
    await wait('document.querySelectorAll(".p2-table-card").length >= 21');
    await clickText('.p2-table-card', 'DENSE');
    await wait('document.querySelectorAll(".p2-bill-scroll .p2-line").length >= 31');
    for (const [width, height] of [
      [1906, 843],
      [1280, 800],
      [1024, 700],
      [768, 1024],
      [390, 844],
    ]) {
      win.setContentSize(width, height);
      await new Promise((resolve) => setTimeout(resolve, 150));
      const layout = await js(`(() => {
        const bounds = (selector) => { const r=document.querySelector(selector).getBoundingClientRect(); return { top:r.top, bottom:r.bottom, left:r.left, right:r.right }; };
        return { width:innerWidth, height:innerHeight, documentHeight:document.documentElement.scrollHeight,
          documentWidth:document.documentElement.scrollWidth, actions:bounds('.p2-bill-actions'),
          submit:bounds('button[form="p2-counter-order"], .p2-pay'), nav:bounds('.p2-header'),
          billScroll:document.querySelector('.p2-bill-scroll').scrollHeight > document.querySelector('.p2-bill-scroll').clientHeight,
          tableScroll:document.querySelector('.p2-table-list').scrollHeight > document.querySelector('.p2-table-list').clientHeight,
          menuColumns:getComputedStyle(document.querySelector('.p2-menu-grid')).gridTemplateColumns.split(' ').length };
      })()`);
      assert.ok(layout.documentHeight <= layout.height + 1, JSON.stringify(layout));
      assert.ok(layout.documentWidth <= layout.width + 1, JSON.stringify(layout));
      assert.ok(
        layout.actions.bottom <= layout.height + 1 && layout.submit.bottom <= layout.height + 1,
        JSON.stringify(layout),
      );
      assert.ok(
        layout.nav.top >= 0 && layout.submit.top >= layout.nav.bottom,
        JSON.stringify(layout),
      );
      assert.equal(layout.billScroll, true);
      assert.equal(layout.tableScroll, true);
      if (width >= 768) assert.ok(layout.menuColumns >= 2, JSON.stringify(layout));
      await js(
        'document.querySelector(".p2-bill-scroll").scrollTop=99999; document.querySelector(".p2-menu-scroll").scrollTop=99999; document.querySelector(".p2-table-list").scrollTop=99999; window.scrollTo(0,99999); void 0;',
      );
      assert.equal(await js('window.scrollY'), 0);
      await screenshot(`compact-${width}x${height}`);
    }
    win.setContentSize(1280, 800);
    await win.loadURL(`${uiOrigin}/pos-v2/kitchen`);
    await wait('document.querySelectorAll(".p2-kitchen-row").length === 1');
    const longOrder = await js(`({
      rowHeight: document.querySelector('.p2-kitchen-row').getBoundingClientRect().height,
      listScrolls: document.querySelector('.p2-kitchen-detail-scroll').scrollHeight > document.querySelector('.p2-kitchen-detail-scroll').clientHeight,
      actionBottom: document.querySelector('.p2-kitchen-action').getBoundingClientRect().bottom,
      height: innerHeight, documentHeight: document.documentElement.scrollHeight
    })`);
    assert.equal(longOrder.rowHeight, 112);
    assert.equal(longOrder.listScrolls, true);
    assert.ok(
      longOrder.actionBottom <= longOrder.height &&
        longOrder.documentHeight <= longOrder.height + 1,
    );
    await screenshot('kitchen-long-order');
    const waitingLayoutJobs = (await fixture('/api/pos2/kitchen')).tickets.filter(
      (ticket) => ticket.bill.tableLabel === 'DENSE',
    );
    for (const ticket of waitingLayoutJobs) {
      await fixture(`/api/pos2/kitchen/${ticket.id}`, { status: 'PREPARING' }, 'PATCH');
      await fixture(`/api/pos2/kitchen/${ticket.id}`, { status: 'DONE' }, 'PATCH');
    }
    await win.loadURL(`${uiOrigin}/pos-v2/counter`);
    await wait('document.querySelector(".p2-table-card")');
    await clickText('.p2-table-card', 'DENSE');
    await wait(
      'document.querySelector(".p2-bill-panel h2").textContent.includes("DENSE") && !document.querySelector(".p2-pay").disabled',
    );
    await clickText('.p2-pay', 'รับชำระ');
    await wait('document.querySelector(".p2-payment")');
    assert.ok(
      await js(
        `document.querySelector('button[form="p2-counter-payment"]').getBoundingClientRect().bottom <= innerHeight`,
      ),
    );
    console.log(
      'PASS compact counter: no page scroll, independent overflowing panes and fixed submit/payment controls at desktop, tablet and phone sizes.',
    );
    console.log(
      'PASS UI: same-domain management, counter 3 guests, kitchen add-ons, unified receipt/PDF, customer ordering, mobile width, kitchen completion, payment and closed QR.',
    );
    await require('./check-bill-corrections-ui.cjs')({
      win,
      withAdminWindow,
      uiOrigin,
      fixture,
      wait,
      js,
      fill,
      clickText,
      screenshot,
    });
    console.log('Screenshots: .tmp/pos2-ui/');
    win.destroy();
    app.exit(0);
  } catch (error) {
    console.error(error);
    await screenshot('failure').catch(() => {});
    win.destroy();
    app.exit(1);
  }
});
