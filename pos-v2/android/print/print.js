import QRCode from 'qrcode';
import { receiptLines } from '../../../frontend/src/features/pos2/bill-summary.js';

const money = (satang) => (satang / 100).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const text = (tag, value, className = '') => {
  const element = document.createElement(tag); element.textContent = value; element.className = className; return element;
};
window.preparePrint = async ({ bill, test }) => {
  const root = document.querySelector('#receipt'); root.replaceChildren();
  const now = new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
  if (test) {
    root.append(text('h3', 'ทดสอบเครื่องพิมพ์ POS V2'), text('p', '8 เซียน · ภาษาไทย 0123456789'), text('p', now));
  } else {
    const items = receiptLines(bill.items);
    if (bill.status === 'OPEN') {
      const qr = text('div', '', ''); qr.id = 'qr';
      const image = document.createElement('img');
      image.src = await QRCode.toDataURL(`${import.meta.env.VITE_POS2_PUBLIC_URL}/pos-v2/order/${bill.orderToken}`, { width: 400, margin: 2 });
      await image.decode(); qr.append(image, text('strong', 'สแกนเพื่อสั่งอาหาร')); root.append(qr);
    }
    const guests = text('div', '', 'guests');
    guests.append(text('span', `โต๊ะ : ${bill.tableLabel}`), text('span', `จำนวน : ${items.filter((item) => item.kind === 'MAIN').reduce((s, i) => s + i.quantity, 0)} ท่าน`));
    root.append(guests, text('p', 'ชื่อพนักงาน : 8SIAN'), text('p', `พิมพ์ : ${now}`), text('h3', 'รายการ'));
    for (const item of items) {
      const row = text('div', '', 'item');
      row.append(text('span', item.quantity), text('span', item.name), text('strong', money(item.priceSatang * item.quantity))); root.append(row);
    }
    const total = text('div', '', 'total');
    total.append(text('span', 'ยอดชำระ'), text('span', money(bill.totalSatang))); root.append(total);
  }
  await document.fonts.ready;
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  return Math.ceil(root.getBoundingClientRect().height);
};
