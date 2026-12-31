const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');

module.exports = async function checkBillCorrections({
  win,
  withAdminWindow,
  uiOrigin,
  fixture,
  wait,
  js,
  fill,
  clickText,
  screenshot,
}) {
  win.setContentSize(1280, 800);
  const main = (await fixture('/api/pos2/catalog')).items.find((item) => item.name === 'หมูกระทะ');
  const opened = (
    await fixture('/api/pos2/bills', {
      key: randomUUID(),
      tableLabel: 'UIADMIN8',
      items: [{ itemId: main.id, quantity: 8 }],
      note: '',
    })
  ).bill;
  async function counter() {
    await win.loadURL(`${uiOrigin}/pos-v2/counter`);
    await wait('document.querySelector(".p2-table-list")');
    assert.equal(await js('!!document.querySelector(".p2-tables .p2-tabs")'), false);
    await wait(
      'Array.from(document.querySelectorAll(".p2-table-card")).some(el=>el.textContent.includes("UIADMIN8"))',
    );
    await clickText('.p2-table-card', 'UIADMIN8');
    await wait(
      'document.querySelector(".p2-bill-panel h2").textContent.includes("UIADMIN8") && !document.querySelector(".p2-table-card.selected").disabled',
    );
  }
  async function request(reason) {
    await clickText('.p2-bill-scroll button', 'แจ้งแอดมิน');
    await fill('.p2-bill-scroll textarea', reason);
    await clickText('.p2-bill-scroll button', 'ส่งคำขอ');
    await wait('document.querySelector(".p2-bill-scroll").innerText.includes("รอแก้ไขบิล")');
  }
  async function correct(admin, quantity, refund = false) {
    await admin.loadURL(`${uiOrigin}/pos-v2/manage`);
    await wait('document.querySelector(".p2-manage-switcher")');
    await clickText('.p2-manage-switcher button', 'คำขอแก้ไขบิล');
    await wait(
      'Array.from(document.querySelectorAll(".p2-manage-layout button")).some(el=>el.textContent.includes("UIADMIN8"))',
    );
    await clickText('.p2-manage-layout button', 'UIADMIN8');
    await wait('document.querySelector("input[aria-label^=จำนวน]")');
    await fill('input[aria-label^=จำนวน]', String(quantity));
    await fill('.p2-manage-layout textarea', 'Admin confirmed correct guest count');
    if (refund) {
      await wait(
        'document.querySelector(".p2-manage-layout form").innerText.includes("คืนเงิน ฿199.00")',
      );
      assert.equal(
        await js('document.querySelector(".p2-manage-layout form button").disabled'),
        true,
      );
      await js(
        'document.querySelector(".p2-manage-layout select").value="TRANSFER"; document.querySelector(".p2-manage-layout select").dispatchEvent(new Event("change",{bubbles:true})); void 0;',
      );
    }
    await screenshot(refund ? 'admin-refund-confirm' : 'admin-correct-guests');
    await js('document.querySelector(".p2-manage-layout form").requestSubmit()');
    await wait(
      'document.querySelector(".p2-manage-layout .p2-notice")?.textContent.includes("บันทึกประวัติแล้ว")',
    );
  }
  await counter();
  await request('Opened eight guests but seven arrived');
  await clickText('.p2-pay', 'รับชำระ');
  await wait('document.body.innerText.includes("รอแอดมินแก้ไขบิลก่อนรับชำระ")');
  assert.equal(await js('!!document.querySelector(".p2-payment")'), false);
  await correct(win, 7);
  await counter();
  assert.ok((await js('document.querySelector(".p2-bill-panel").innerText')).includes('1,393.00'));
  const fixed = (await fixture(`/api/pos2/bills/${opened.id}`)).bill;
  await fixture(`/api/pos2/bills/${opened.id}/pay`, {
    key: randomUUID(),
    version: fixed.version,
    method: 'TRANSFER',
    receivedSatang: fixed.totalSatang,
  });
  await js('document.querySelector(".p2-refresh").click()');
  await wait('document.querySelector(".p2-bill-panel .p2-badge")?.innerText.includes("ชำระแล้ว")');
  await wait('!document.querySelector(".p2-table-list").innerText.includes("UIADMIN8")');
  await request('Refund one guest after payment');
  // Keep the current receipt open while the admin confirms the refund.
  await withAdminWindow(admin => correct(admin, 6, true));
  await js('document.querySelector(".p2-refresh").click()');
  await wait('document.querySelector(".p2-bill-panel").innerText.includes("1,194.00")');
  await clickText('.p2-bill-tools button', 'พิมพ์ใบเสร็จ');
  await wait('document.querySelector(".p2-receipt")');
  const receipt = await js('document.querySelector(".p2-receipt").innerText');
  assert.ok(
    receipt.includes('1,194.00') &&
      receipt.includes('1,393.00') &&
      receipt.includes('199.00') &&
      receipt.includes('คืนเงิน'),
  );
  await screenshot('corrected-paid-receipt');
  console.log(
    'PASS Admin correction UI: staff request, blocked pending checkout, 8 to 7 guests, paid refund confirmation and corrected receipt.',
  );
};
