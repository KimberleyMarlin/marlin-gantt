import test from 'node:test';
import assert from 'node:assert/strict';
import { RECEIPT_SCHEMA, cleanReceipt, checkReceiptUpload, RECEIPT_CATEGORIES, RECEIPT_BUSINESSES } from '../src/receipt.js';

test('receipt schema requires every property', () => {
  assert.deepEqual([...RECEIPT_SCHEMA.required].sort(), Object.keys(RECEIPT_SCHEMA.properties).sort());
});

test('cleanReceipt keeps good values and normalises amounts', () => {
  const r = cleanReceipt({ is_receipt: true, date: '2026-11-18', supplier: ' Meta Platforms ', total: '$94.6', gst: '8.60', gst_shown: true, invoice_number: 'FBADS-248-1', currency: 'AUD', description: 'Facebook ads', category: 'Marketing & Advertising', business: 'Hotel Darwin' });
  assert.deepEqual(r, { isReceipt: true, date: '2026-11-18', supplier: 'Meta Platforms', total: '94.60', gst: '8.60', gstShown: true, invoiceNumber: 'FBADS-248-1', currency: 'AUD', description: 'Facebook ads', category: 'Marketing & Advertising', business: 'Hotel Darwin' });
  assert.equal(cleanReceipt({ business: 'Unknown' }).business, '');
  assert.equal(cleanReceipt({ business: 'Somewhere else' }).business, '');
});

test('cleanReceipt drops values that do not look right', () => {
  const r = cleanReceipt({ is_receipt: true, date: '18/11/2026', supplier: 'X', total: 'about ten', gst: '20', gst_shown: true, invoice_number: '', currency: 'dollars', description: '', category: 'Snacks' });
  assert.equal(r.date, '');
  assert.equal(r.total, '');
  assert.equal(r.currency, 'AUD');
  assert.equal(r.category, '');
  const g = cleanReceipt({ total: '10.00', gst: '20.00', gst_shown: true });
  assert.equal(g.gst, '', 'GST above the total is dropped');
  assert.equal(g.gstShown, false);
  assert.equal(cleanReceipt({ total: '50', gst: '0', gst_shown: true }).gst, '0.00');
});

test('checkReceiptUpload accepts photos and PDFs only, within the size limit', () => {
  assert.equal(checkReceiptUpload({ mediaType: 'image/jpeg', data: 'aGVsbG8=' }).mediaType, 'image/jpeg');
  assert.equal(checkReceiptUpload({ mediaType: 'application/pdf', data: 'aGVsbG8=' }).mediaType, 'application/pdf');
  assert.equal(checkReceiptUpload({ mediaType: 'image/heic', data: 'aGVsbG8=' }).status, 415);
  assert.equal(checkReceiptUpload({ mediaType: 'image/png', data: 'not base64!' }).status, 400);
  assert.equal(checkReceiptUpload({ mediaType: 'image/png', data: 'A'.repeat(21 * 1024 * 1024) }).status, 413);
});

test('receipt categories match Frank', async () => {
  const fs = await import('node:fs');
  const html = fs.readFileSync(new URL('../../../frank.html', import.meta.url), 'utf8');
  for (const c of RECEIPT_CATEGORIES) assert.ok(html.includes(`'${c}'`), `frank.html is missing category ${c}`);
});

test('receipt businesses match Frank', async () => {
  const fs = await import('node:fs');
  const html = fs.readFileSync(new URL('../../../frank.html', import.meta.url), 'utf8');
  for (const b of Object.keys(RECEIPT_BUSINESSES)) assert.ok(html.includes(`['${b}'`), `frank.html is missing business ${b}`);
});
