import PDFDocument from 'pdfkit';
import type { OrderDoc } from '../models/Order.js';
import type { SettingsAttrs } from '../models/Settings.js';
import { round2 } from '../utils/money.js';

const inr = (n: number) => `Rs. ${Number(n || 0).toFixed(2)}`;

/** GST tax invoice (A4). Prices are GST inclusive; tax is shown split per line. */
export function invoicePdf(order: OrderDoc, s: SettingsAttrs, location?: { name?: string | null; gstin?: string | null; address?: { line1?: string | null; city?: string | null; state?: string | null; pincode?: string | null } | null } | null): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 40 });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.fontSize(18).text(s.storeName || 'World of Unity', { continued: false });
    doc.fontSize(9).fillColor('#444');
    if (s.legalName && s.legalName !== s.storeName) doc.text(s.legalName);
    if (s.address) doc.text(s.address);
    const gstin = location?.gstin || s.gstin;
    if (gstin) doc.text(`GSTIN: ${gstin}`);
    if (s.email || s.phone) doc.text([s.email, s.phone].filter(Boolean).join(' | '));
    if (order.channel === 'pos' && location) doc.text(`Store: ${location.name}${location.address?.city ? `, ${location.address.city}` : ''}`);

    doc.fillColor('#000').fontSize(14).text('TAX INVOICE', 40, 40, { align: 'right' });
    doc.fontSize(9).text(`Invoice / Order No: ${order.number}`, { align: 'right' });
    doc.text(`Date: ${new Date(order.createdAt as Date).toLocaleDateString('en-IN')}`, { align: 'right' });
    doc.text(`Payment: ${order.paymentMethod.toUpperCase()} (${order.paymentStatus})`, { align: 'right' });
    doc.moveDown(3);

    const y0 = Math.max(doc.y, 130);
    doc.fontSize(10).text('Bill / Ship to:', 40, y0, { underline: true });
    const a = order.shippingAddress;
    const c = order.customer;
    doc.fontSize(9);
    if (a?.name) {
      doc.text(`${a.name} (${a.phone})`);
      doc.text([a.line1, a.line2, a.landmark].filter(Boolean).join(', '));
      doc.text(`${a.city}, ${a.state} - ${a.pincode}`);
    } else doc.text([c?.name || 'Walk-in customer', c?.mobile].filter(Boolean).join(' | '));
    if (c?.gstin) doc.text(`Customer GSTIN: ${c.gstin}`);
    doc.text(`Place of supply: ${a?.state || s.state || ''}`);
    doc.moveDown();

    const cols = [40, 210, 260, 290, 350, 410, 450, 500];
    const head = ['Item', 'HSN', 'Qty', 'Rate', 'Taxable', 'GST%', order.interState ? 'IGST' : 'CGST+SGST', 'Total'];
    let y = doc.y + 4;
    doc.rect(40, y - 3, 515, 16).fill('#f1f5f9').fillColor('#000');
    head.forEach((h, i) => doc.font('Helvetica-Bold').text(h, cols[i], y, { width: (cols[i + 1] || 555) - cols[i] - 4 }));
    doc.font('Helvetica');
    y += 18;
    for (const it of order.items) {
      const name = `${it.name}${it.variant ? ` (${it.variant})` : ''}\n${it.sku}`;
      const h = Math.max(doc.heightOfString(name, { width: 165 }), 12);
      if (y + h > 760) {
        doc.addPage();
        y = 40;
      }
      const row = [name, it.hsn || '-', String(it.qty), it.price.toFixed(2), it.taxable.toFixed(2), String(it.gstRate), it.tax.toFixed(2), it.total.toFixed(2)];
      row.forEach((v, i) => doc.text(v, cols[i], y, { width: (cols[i + 1] || 555) - cols[i] - 4 }));
      y += h + 6;
    }
    doc.moveTo(40, y).lineTo(555, y).stroke('#cbd5e1');
    y += 8;
    const totals: [string, string][] = [
      ['Items total (MRP-inclusive prices)', inr(order.subtotal)],
      ...(order.discount ? [[`Discount${order.couponCode ? ` (${order.couponCode})` : ''}`, `- ${inr(order.discount)}`] as [string, string]] : []),
      ...(order.shippingCharge ? [['Shipping', inr(order.shippingCharge)] as [string, string]] : []),
      ...(order.codCharge ? [['COD charge', inr(order.codCharge)] as [string, string]] : []),
      ...(order.interState
        ? [['IGST (included)', inr(order.taxTotal)] as [string, string]]
        : [['CGST (included)', inr(round2(order.taxTotal / 2))] as [string, string], ['SGST (included)', inr(round2(order.taxTotal - round2(order.taxTotal / 2)))] as [string, string]]),
      ['Grand total', inr(order.total)],
    ];
    if (order.refundedTotal) totals.push(['Refunded', `- ${inr(order.refundedTotal)}`]);
    for (const [k, v] of totals) {
      doc.font(k === 'Grand total' ? 'Helvetica-Bold' : 'Helvetica').text(k, 300, y, { width: 160 }).text(v, 460, y, { width: 95, align: 'right' });
      y += 14;
    }
    doc.font('Helvetica').fontSize(8).fillColor('#666').text('This is a computer generated invoice and does not need a signature.', 40, Math.min(y + 30, 780));
    doc.end();
  });
}
