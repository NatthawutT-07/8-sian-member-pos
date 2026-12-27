// Exercises bundled Android UI + print assets with a native bridge fixture, not physical BLE.
// Run backend/scripts/check-pos2.mjs --serve first (disposable schema on port 3102).
const { app, BrowserWindow, ipcMain } = require('electron');
const express = require('express');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const jsQR = require('jsqr');
const output = path.resolve(__dirname, '../../.tmp/pos2-android-ui');
fs.mkdirSync(output, { recursive: true });
app.setPath('userData', path.join(output, 'profile'));
app.disableHardwareAcceleration();
app.commandLine.appendSwitch('force-device-scale-factor', '1');
app.on('window-all-closed', () => {});
app.whenReady().then(async () => {
  let server,
    win,
    render,
    cookie = '',
    disconnectOnce = true,
    base;
  const openedKeys = [],
    prints = [],
    printDocuments = [],
    actions = [];
  let selected = { deviceId: '00:11:22:33:44:55', name: 'JP80H QA' };
  const js = (code) => win.webContents.executeJavaScript(code);
  const wait = async (code) => {
    for (let i = 0; i < 160; i++) {
      if (await js(`Boolean(${code})`)) return;
      await new Promise((resolve) => setTimeout(resolve, 60));
    }
    throw new Error(`UI timeout: ${code}\n${await js('document.body.innerText')}`);
  };
  const fill = (selector, value) =>
    js(`{
    const el=document.querySelector(${JSON.stringify(selector)});
    Object.getOwnPropertyDescriptor(el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype,'value').set.call(el,${JSON.stringify(value)});
    el.dispatchEvent(new Event('input',{bubbles:true}));
  }`);
  const click = (selector, text) =>
    js(
      `Array.from(document.querySelectorAll(${JSON.stringify(selector)})).find(el=>el.textContent.includes(${JSON.stringify(text)})).click()`,
    );
  const snapshot = async (name) => {
    await win.webContents.capturePage(undefined, { stayHidden: true });
    await new Promise((resolve) => setTimeout(resolve, 150));
    fs.writeFileSync(
      path.join(output, name + '.png'),
      (await win.webContents.capturePage(undefined, { stayHidden: true })).toPNG(),
    );
  };
  async function api(input) {
    const response = await fetch(`http://127.0.0.1:3102/api/pos2/${input.route}`, {
      method: input.method || 'GET',
      headers: {
        Origin: 'http://localhost:5173',
        'Content-Type': 'application/json',
        ...(cookie ? { Cookie: cookie } : {}),
      },
      body: input.body === undefined ? undefined : JSON.stringify(input.body),
    });
    if (response.headers.get('set-cookie'))
      cookie = response.headers.get('set-cookie').split(';')[0];
    return { ok: response.ok, status: response.status, data: await response.json() };
  }
  async function checked(route, method = 'GET', body) {
    const response = await api({ route, method, body });
    assert.equal(response.ok, true, JSON.stringify(response.data));
    return response.data;
  }
  try {
    const site = express();
    site.use(
      '/assets/web',
      express.static(path.resolve(__dirname, '../android/app/src/main/assets/web')),
    );
    server = await new Promise((resolve) => {
      const listener = site.listen(0, '127.0.0.1', () => resolve(listener));
    });
    base = `http://127.0.0.1:${server.address().port}`;
    ipcMain.on('pos2-qa-native', async (event, message) => {
      const request = JSON.parse(message);
      actions.push(request.action);
      let result;
      try {
        const input = request.input || {};
        let value;
        if (request.action === 'api') {
          value = await api(input);
          if (input.route === 'bills' && input.method === 'POST') {
            openedKeys.push(input.body.key);
            if (disconnectOnce) {
              disconnectOnce = false;
              throw new Error('QA: interrupted response after commit');
            }
          }
        } else if (request.action === 'settings') value = selected;
        else if (request.action === 'listPrinters')
          value = { devices: [{ id: selected.deviceId, name: selected.name }] };
        else if (request.action === 'connectPrinter')
          value = selected = { deviceId: input.deviceId, name: input.name };
        else if (request.action === 'configurePrinter')
          value = selected = { ...selected, cut: input.cut };
        else if (request.action === 'printBill' || request.action === 'testPrint') {
          assert.match(input.key, /^[a-f0-9-]{36}$/);
          const test = request.action === 'testPrint';
          const bill = test ? undefined : (await checked(`bills/${input.billId}`)).bill;
          const claim = await checked('hardware/prints', 'POST', {
            key: input.key,
            kind: test ? 'TEST' : input.mode || (bill.status === 'OPEN' ? 'ENTRY' : 'RECEIPT'),
            ...(bill ? { billId: bill.id } : {}),
          });
          assert.equal(claim.replayed, false);
          render = new BrowserWindow({
            show: false,
            width: 576,
            height: 1100,
            webPreferences: { sandbox: true, nodeIntegration: false, contextIsolation: true },
          });
          await render.loadURL(`${base}/assets/web/android/print/index.html`);
          for (
            let i = 0;
            i < 80 &&
            !(await render.webContents.executeJavaScript(
              'typeof window.preparePrint === "function"',
            ));
            i++
          )
            await new Promise((r) => setTimeout(r, 50));
          const height = await render.webContents.executeJavaScript(
            `window.preparePrint(${JSON.stringify({ bill, test, mode: input.mode })})`,
          );
          assert.ok(height > 0 && height < 24000);
          render.setContentSize(576, Math.ceil(height));
          await render.webContents.capturePage(undefined, { stayHidden: true });
          await new Promise((r) => setTimeout(r, 250));
          const image = await render.webContents.capturePage(undefined, { stayHidden: true });
          if (bill) {
            const text = await render.webContents.executeJavaScript(
              'document.querySelector("#receipt").innerText',
            );
            assert.ok(text.includes('จำนวน : 3 ท่าน'));
            assert.ok(text.includes('597.00'));
            const opening = bill.status === 'OPEN';
            assert.equal(text.includes('ยำกุ้งสด'), !opening);
            assert.equal(text.includes('656.00'), !opening);
            assert.ok(text.includes(opening ? 'ค่าแพ็กเกจ' : 'ใบเสร็จรับเงิน'));
            assert.ok(!text.includes('เลขที่บิล') && !text.includes(bill.receiptNumber));
            assert.ok(
              !text.includes('ตะแกรงย่าง'),
              'Included free food must not appear in the native payable receipt',
            );
            assert.equal(
              await render.webContents.executeJavaScript(
                'document.querySelector("#receipt").firstElementChild.id',
              ),
              opening ? 'qr' : '',
            );
            const size = image.getSize(),
              bitmap = image.toBitmap(),
              rgba = new Uint8ClampedArray(bitmap.length);
            for (let i = 0; i < bitmap.length; i += 4) {
              rgba[i] = bitmap[i + 2];
              rgba[i + 1] = bitmap[i + 1];
              rgba[i + 2] = bitmap[i];
              rgba[i + 3] = bitmap[i + 3];
            }
            const decoded = jsQR(rgba, size.width, size.height);
            if (opening)
              assert.equal(decoded?.data, `https://8sianracha.com/pos-v2/order/${bill.orderToken}`);
            else assert.ok(text.includes('0923363626') && text.includes('เงินสด'));
            const document = await render.webContents.executeJavaScript(
              `window.prepareRasterDocument(${JSON.stringify({ bill, test, mode: input.mode })})`,
            );
            assert.equal(document.mode, opening ? 'ENTRY' : 'RECEIPT');
            printDocuments.push({ key: input.key, ...document });
            const raw = Buffer.alloc(72 * size.height);
            for (let y = 0; y < size.height; y++)
              for (let x = 0; x < size.width; x++) {
                const p = (y * size.width + x) * 4;
                if ((rgba[p] * 299 + rgba[p + 1] * 587 + rgba[p + 2] * 114) / 1000 < 200)
                  raw[y * 72 + (x >> 3)] |= 128 >> (x & 7);
              }
            fs.writeFileSync(
              path.join(output, `native-${document.mode.toLowerCase()}-receipt.pixels`),
              raw,
            );
            fs.writeFileSync(
              path.join(output, `native-${document.mode.toLowerCase()}-receipt.png`),
              image.toPNG(),
            );
          }
          render.destroy();
          render = null;
          await checked(`hardware/prints/${claim.job.id}`, 'PATCH', { status: 'SENT' });
          prints.push(claim.job.id);
          value = { sent: true, warning: '' };
        } else throw new Error('Unknown native action');
        result = { ok: true, value };
      } catch (error) {
        result = { ok: false, error: error.message };
      }
      if (!event.sender.isDestroyed())
        event.sender.executeJavaScript(
          `window.__pos2NativeResult(${request.id},${JSON.stringify(result)})`,
        );
    });
    win = new BrowserWindow({
      show: false,
      width: 1280,
      height: 800,
      webPreferences: {
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
        backgroundThrottling: false,
        partition: `pos2-android-${Date.now()}`,
        preload: path.join(__dirname, 'android-qa-preload.cjs'),
      },
    });
    await win.loadURL(`${base}/assets/web/index.html`);
    await wait('document.querySelector("input[autocomplete=username]")');
    await fill('input[autocomplete=username]', 'pos2-qa');
    await fill('input[type=password]', 'Pos2-Test-Only-1234');
    await js('document.querySelector("form").requestSubmit()');
    await wait(
      'document.querySelector(".p2-counter-layout") && document.querySelectorAll(".p2-menu-card").length === 2',
    );
    assert.equal(await js('document.cookie'), '');
    // Exercise the UUID fallback used by older Huawei WebViews.
    await js('crypto.randomUUID = undefined; void 0;');
    assert.equal(
      await js(
        'Array.from(document.querySelectorAll("nav a")).some(el=>el.textContent.includes("จัดการเมนู"))',
      ),
      false,
    );
    await click('nav a', 'คิวครัว');
    await wait('document.querySelector(".p2-kitchen-board")');
    await click('nav a', 'เคาน์เตอร์');
    await wait('document.querySelectorAll(".p2-menu-card").length === 2');
    await fill('input[placeholder="เช่น A01"]', 'ANDROID03');
    for (let i = 0; i < 3; i++)
      await js(`document.querySelector('button[aria-label="เพิ่ม หมูกระทะ"]').click()`);
    await click('.p2-menu-section .p2-tabs button', 'เมนูรอง');
    await js(`document.querySelector('button[aria-label="เพิ่ม ตะแกรงย่าง"]').click()`);
    await js(`document.querySelector('button[aria-label="เพิ่ม ยำกุ้งสด"]').click()`);
    await js(`document.querySelector('button[form="p2-counter-order"]').click()`);
    await wait('document.querySelector(".p2-alert")?.textContent.includes("QA: interrupted")');
    assert.ok(await js('localStorage.getItem("pos2-command:counter")'));
    await win.reload();
    await wait(
      'Array.from(document.querySelectorAll(".p2-alert button")).some(el=>el.textContent.includes("ตรวจสอบ"))',
    );
    await click('.p2-alert button', 'ตรวจสอบ');
    await wait('document.querySelector(".p2-bill-panel h2").textContent.includes("ANDROID03")');
    await wait(
      'document.querySelector(".p2-print-notice")?.textContent.includes("ส่งข้อมูล") && document.querySelector(".p2-receipt-qr img")',
    );
    for (let i = 0; i < 120 && prints.length < 1; i++)
      await new Promise((resolve) => setTimeout(resolve, 60));
    assert.equal(prints.length, 1);
    assert.equal(printDocuments[0].key, openedKeys[0]);
    await snapshot('opening-qr-preview');
    await click('.p2-receipt-actions button', 'ปิด');
    assert.equal(new Set(openedKeys).size, 1);
    assert.equal(openedKeys.length, 2);
    assert.equal(await js('localStorage.getItem("pos2-command:counter")'), null);
    await snapshot('counter-landscape');
    win.setContentSize(768, 1024);
    await new Promise((r) => setTimeout(r, 200));
    assert.equal(await js('document.documentElement.scrollWidth <= innerWidth'), true);
    await snapshot('counter-portrait');
    win.setContentSize(1280, 800);
    await click('nav a', 'อุปกรณ์');
    await wait('document.querySelector(".p2-device-actions")');
    await click('.p2-device-actions button', 'ค้นหา');
    await wait('document.querySelector(".p2-catalog-row")');
    await click('.p2-catalog-row button', 'เลือก');
    await wait('document.querySelector(".p2-notice")?.textContent.includes("บันทึก")');
    await js('document.querySelector(".p2-check input").click()');
    await wait('document.querySelector(".p2-notice")?.textContent.includes("ตัดกระดาษ")');
    assert.equal(selected.cut, false);
    await click('.p2-device-actions button', 'พิมพ์ทดสอบ');
    await wait('document.querySelector(".p2-notice")?.textContent.includes("ส่งงานพิมพ์ทดสอบ")');
    await snapshot('devices');
    await click('nav a', 'เคาน์เตอร์');
    await wait(
      'Array.from(document.querySelectorAll(".p2-table-card")).some(el=>el.textContent.includes("ANDROID03"))',
    );
    await click('.p2-table-card', 'ANDROID03');
    await wait('document.querySelector(".p2-bill-panel h2").textContent.includes("ANDROID03")');
    await click('.p2-bill-panel button', 'พิมพ์ใบเสร็จ');
    await wait('document.querySelector(".p2-receipt img")');
    await js('window.print=()=>{throw new Error("Android must use native print")}; void 0;');
    await click('.p2-receipt-actions button', 'พิมพ์ใบเปิดโต๊ะ');
    await wait('document.querySelector(".p2-print-notice")');
    assert.equal(prints.length, 3);
    assert.ok(actions.includes('printBill'));
    assert.ok(actions.includes('testPrint'));
    await snapshot('native-receipt-preview');
    await click('.p2-receipt-actions button', 'ปิด');
    const kitchenJobs = (await checked('kitchen')).tickets.filter(
      (ticket) => ticket.bill.tableLabel === 'ANDROID03',
    );
    for (const ticket of kitchenJobs) {
      await checked(`kitchen/${ticket.id}`, 'PATCH', { status: 'PREPARING' });
      await checked(`kitchen/${ticket.id}`, 'PATCH', { status: 'DONE' });
    }
    await click('.p2-pay', 'รับชำระ');
    await wait('document.querySelector(".p2-payment")');
    await js(`document.querySelector('button[form="p2-counter-payment"]').click()`);
    await wait('document.querySelector(".p2-notice")?.textContent.includes("ปิดบิลแล้ว")');
    for (let i = 0; i < 150 && prints.length < 4; i++)
      await new Promise((resolve) => setTimeout(resolve, 60));
    assert.equal(prints.length, 4);
    assert.equal(printDocuments.at(-1).mode, 'RECEIPT');
    assert.equal(printDocuments.at(-1).totalSatang, 65600);
    assert.equal(new Set(printDocuments.map((doc) => doc.key)).size, printDocuments.length);
    await wait('!document.querySelector(".p2-receipt-modal")');
    await js('crypto.randomUUID=undefined; void 0;');
    await click('.p2-bill-scroll button', 'แจ้งแอดมินแก้ไขบิล');
    await fill('.p2-bill-scroll textarea', 'Tablet requests admin guest correction after payment');
    await click('.p2-bill-scroll button', 'ส่งคำขอให้แอดมิน');
    await wait('document.querySelector(".p2-bill-scroll").innerText.includes("รอแก้ไขบิล")');
    await snapshot('native-admin-correction-request');
    cookie = '';
    await click('.p2-refresh', 'โหลดข้อมูล');
    await wait('document.querySelector("input[autocomplete=username]")');
    await fill('input[autocomplete=username]', 'pos2-qa');
    await fill('input[type=password]', 'Pos2-Test-Only-1234');
    await js('document.querySelector("form").requestSubmit()');
    await wait('document.querySelector(".p2-counter-layout")');
    await js('document.querySelector(".p2-header > button").click()');
    await wait('document.querySelector("input[autocomplete=username]")');
    await fill('input[autocomplete=username]', 'pos2-chef-qa');
    await fill('input[type=password]', 'Pos2-Test-Only-1234');
    await js('document.querySelector("form").requestSubmit()');
    await wait('document.querySelector(".p2-kitchen-board")');
    assert.equal(await js('!!document.querySelector(".p2-counter-layout")'), false);
    assert.equal(
      await js(
        'Array.from(document.querySelectorAll("nav a")).some(el=>el.textContent.includes("เคาน์เตอร์"))',
      ),
      false,
    );
    await snapshot('chef-role');
    console.log(
      'PASS Android UI: bundled assets, native-only API, separate cookie, hash navigation, interrupted request recovery, tablet layouts, printer setup/test and native unified receipt with decoded public QR. BLE transport mocked; physical tablet/printer still require testing.',
    );
    win.destroy();
    server.close();
    app.exit(0);
  } catch (error) {
    console.error(error);
    if (win) await snapshot('failure').catch(() => {});
    if (render && !render.isDestroyed()) render.destroy();
    if (win && !win.isDestroyed()) win.destroy();
    if (server) server.close();
    app.exit(1);
  }
});
