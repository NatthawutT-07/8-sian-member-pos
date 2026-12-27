import QRCode from 'qrcode';
import { receiptDocument, shop } from '../../../frontend/src/features/pos2/receipt-document.js';

const text = (tag, value, className = '') => {
  const element = document.createElement(tag);
  element.textContent = value;
  element.className = className;
  return element;
};
window.prepareRasterDocument = ({ bill, test, mode }) => {
  if (test)
    return {
      mode: 'TEST',
      title: 'ทดสอบเครื่องพิมพ์ POS V2',
      shop,
      printedAt: new Date().toLocaleString('th-TH'),
      footer: 'ภาษาไทย 0123456789 · กระดาษ 80 มม.',
    };
  const doc = receiptDocument(bill);
  if (mode && mode !== doc.mode) throw new Error('สถานะบิลเปลี่ยนไป กรุณาตรวจสอบก่อนพิมพ์');
  if (doc.mode === 'ENTRY') {
    const url = `${import.meta.env.VITE_POS2_PUBLIC_URL}/pos-v2/order/${bill.orderToken}`;
    const matrix = QRCode.create(url, { errorCorrectionLevel: 'M' }).modules;
    doc.qr = {
      size: matrix.size,
      bits: Array.from(matrix.data).join(''),
      unit: Math.floor(336 / (matrix.size + 8)),
    };
  }
  return doc;
};
window.preparePrint = async (input) => {
  const doc = window.prepareRasterDocument(input);
  const root = document.querySelector('#receipt');
  root.replaceChildren();
  if (doc.mode === 'TEST') {
    root.append(text('h2', doc.title), text('p', doc.footer), text('p', doc.printedAt));
  } else {
    if (doc.qr) {
      const block = text('div', '', 'qr');
      block.id = 'qr';
      const { size, bits, unit } = doc.qr;
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = (size + 8) * unit;
      const ctx = canvas.getContext('2d', { alpha: false });
      ctx.fillStyle = 'white';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = 'black';
      for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++)
          if (bits[y * size + x] === '1') ctx.fillRect((x + 4) * unit, (y + 4) * unit, unit, unit);
      block.append(canvas, text('strong', 'สแกนเพื่อสั่งอาหาร'));
      root.append(block);
    } else {
      const logo = document.createElement('img');
      logo.src = doc.shop.logo;
      logo.className = 'logo';
      root.append(logo);
    }
    root.append(text('h2', doc.shop.name));
    if (doc.mode === 'RECEIPT')
      root.append(text('p', doc.shop.address, 'center'), text('p', doc.shop.phone, 'center'));
    root.append(text('h3', doc.title, 'center'));
    const guests = text('div', '', 'guests');
    guests.append(
      text('span', `โต๊ะ : ${doc.tableLabel}`),
      text('span', `จำนวน : ${doc.guests} ท่าน`),
    );
    root.append(
      guests,
      text('p', `ชื่อพนักงาน : ${doc.staff}`),
      text('p', `พิมพ์ : ${doc.printedAt}`),
      text('h3', 'รายการ', 'items-title'),
    );
    for (const item of doc.items) {
      const row = text('div', '', 'item');
      row.append(text('span', item.quantity), text('span', item.name), text('strong', item.amount));
      root.append(row);
    }
    const total = text('div', '', 'total');
    total.append(text('strong', doc.totalLabel), text('strong', doc.total));
    root.append(total);
    for (const line of doc.payments) {
      const row = text('div', '', 'payment');
      row.append(text('span', line.label), text('strong', line.value));
      root.append(row);
    }
    root.append(text('p', doc.footer, 'footer'));
  }
  await Promise.all([...root.querySelectorAll('img')].map((image) => image.decode()));
  await document.fonts.ready;
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  return Math.ceil(root.getBoundingClientRect().height);
};
