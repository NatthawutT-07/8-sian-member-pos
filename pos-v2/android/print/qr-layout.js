import QRCode from 'qrcode';

export function orderQr(url) {
  const matrix = QRCode.create(url, { errorCorrectionLevel: 'M' }).modules;
  return {
    size: matrix.size,
    bits: Array.from(matrix.data).join(''),
    // Four white modules on each side, integer printer dots for crisp edges.
    unit: Math.max(1, Math.floor(400 / (matrix.size + 8))),
  };
}
