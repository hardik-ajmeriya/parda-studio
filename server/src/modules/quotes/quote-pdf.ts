import PDFDocument from 'pdfkit';
import type { Response } from 'express';

interface PdfQuote {
  number: string; createdAt?: Date | null; validUntil?: Date | null;
  customer: { name: string; phone: string; area?: string | null; city?: string | null };
  windows: { room: string; widthCm: number; heightCm: number; measured?: { widthCm?: number | null; heightCm?: number | null } | null;
    lines: { item?: string | null; qty?: number | null; unit?: string | null; rate?: number | null; amount?: number | null }[]; total?: number | null }[];
  subtotal?: number | null; discountAmount?: number | null; gstPercent?: number | null; gst?: number | null; total?: number | null;
  advancePercent?: number | null; notes?: string | null;
}

// Built-in PDF fonts have no ₹ sign, so amounts use "Rs.".
const rs = (n?: number | null) => `Rs. ${Math.round(n ?? 0).toLocaleString('en-IN')}`;
const day = (d?: Date | null) => (d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '-');

export function streamQuotePdf(q: PdfQuote, res: Response) {
  const doc = new PDFDocument({ size: 'A4', margin: 48, info: { Title: `Quotation ${q.number}`, Author: 'Parda Studio' } });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${q.number}.pdf"`);
  doc.pipe(res);

  const ink = '#1d1d1f', grey = '#6e6e73', hair = '#d2d2d7';
  const W = doc.page.width - 96;
  doc.fillColor(ink).font('Helvetica-Bold').fontSize(20).text('Parda Studio', 48, 48);
  doc.font('Helvetica').fontSize(9).fillColor(grey).text('Made-to-measure curtains · Rajkot · [Shop address] · [PHONE]');
  doc.font('Helvetica-Bold').fontSize(14).fillColor(ink).text(`Quotation ${q.number}`, 48, 48, { width: W, align: 'right' });
  doc.font('Helvetica').fontSize(9).fillColor(grey).text(`Date ${day(q.createdAt)} · Valid until ${day(q.validUntil)}`, { width: W, align: 'right' });

  doc.moveDown(2).fillColor(ink).font('Helvetica-Bold').fontSize(10).text('For', 48);
  doc.font('Helvetica').text(`${q.customer.name} · ${q.customer.phone}`).text([q.customer.area, q.customer.city].filter(Boolean).join(', '));

  const cols = [48, 290, 360, 420, 480];
  const row = (cells: string[], bold = false, color = ink) => {
    const y = doc.y;
    doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(9.5).fillColor(color);
    doc.text(cells[0], cols[0], y, { width: 235 });
    const h = doc.y - y;
    cells.slice(1).forEach((c, i) => doc.text(c, cols[i + 1], y, { width: i === 3 ? W + 48 - cols[4] : 55, align: 'right' }));
    doc.y = y + Math.max(h, 12) + 4;
  };
  const rule = (c = hair) => { doc.moveTo(48, doc.y).lineTo(48 + W, doc.y).strokeColor(c).lineWidth(0.6).stroke(); doc.y += 5; };

  q.windows.forEach((w, i) => {
    if (doc.y > 680) doc.addPage();
    const size = `${w.measured?.widthCm || w.widthCm} × ${w.measured?.heightCm || w.heightCm} cm${w.measured?.widthCm ? ' (measured)' : ''}`;
    doc.moveDown(1.2).font('Helvetica-Bold').fontSize(11).fillColor(ink).text(`Window ${i + 1} · ${w.room}`, 48);
    doc.font('Helvetica').fontSize(9).fillColor(grey).text(size);
    doc.moveDown(0.4);
    row(['Item', 'Qty', 'Unit', 'Rate', 'Amount'], true, grey);
    rule();
    for (const l of w.lines) row([l.item ?? '', String(l.qty ?? ''), l.unit ?? '', rs(l.rate), rs(l.amount)]);
    rule(ink);
    row(['Window total', '', '', '', rs(w.total)], true);
  });

  doc.moveDown(1);
  rule(ink);
  row(['Subtotal', '', '', '', rs(q.subtotal)]);
  if (q.discountAmount) row(['Discount', '', '', '', `- ${rs(q.discountAmount)}`]);
  if (q.gstPercent) row([`GST ${q.gstPercent}%`, '', '', '', rs(q.gst)]);
  row(['Final price (stitched and fitted)', '', '', '', rs(q.total)], true);
  doc.moveDown(1).font('Helvetica').fontSize(9).fillColor(grey)
    .text(`Advance to start stitching: ${q.advancePercent ?? 50}% (${rs(((q.total ?? 0) * (q.advancePercent ?? 50)) / 100)}). Balance after fitting.`, 48, doc.y, { width: W });
  if (q.notes) doc.moveDown(0.5).text(`Note: ${q.notes}`, { width: W });
  doc.moveDown(0.5).text('[Terms: stitching time, changes and cancellation, warranty — to be filled by the shop]', { width: W });
  doc.end();
}
