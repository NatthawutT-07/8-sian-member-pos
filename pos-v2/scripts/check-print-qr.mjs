import test from 'node:test';
import assert from 'node:assert/strict';
import jsQR from 'jsqr';
import { orderQr } from '../android/print/qr-layout.js';

test('larger printer QR remains within paper width and decodes with its quiet zone', () => {
  for (const origin of ['https://8sianracha.com', 'https://orders.example.com']) {
    const url = `${origin}/pos-v2/order/${'a'.repeat(64)}`;
    const { size, bits, unit } = orderQr(url);
    const extent = (size + 8) * unit;
    assert.ok(Number.isInteger(unit));
    assert.ok(extent <= 400 && extent <= 544);
    assert.ok(unit > Math.floor(336 / (size + 8)), 'QR modules must grow from the previous size');
    const pixels = new Uint8ClampedArray(extent * extent * 4).fill(255);
    for (let row = 0; row < size; row++) for (let col = 0; col < size; col++) {
      if (bits[row * size + col] !== '1') continue;
      for (let y = 0; y < unit; y++) for (let x = 0; x < unit; x++) {
        const offset = (((row + 4) * unit + y) * extent + (col + 4) * unit + x) * 4;
        pixels[offset] = pixels[offset + 1] = pixels[offset + 2] = 0;
      }
    }
    assert.equal(jsQR(pixels, extent, extent)?.data, url);
    for (let y = 0; y < 4 * unit; y++) {
      assert.equal(pixels[y * extent * 4], 255, 'white quiet zone must be retained');
    }
  }
});
