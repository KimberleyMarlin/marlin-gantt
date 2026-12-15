import test from 'node:test';
import assert from 'node:assert/strict';
import { STATEMENT_SCHEMA, cleanStatement, checkStatementUpload } from '../src/statement.js';

test('statement schema requires every property, lines too', () => {
  assert.deepEqual([...STATEMENT_SCHEMA.required].sort(), Object.keys(STATEMENT_SCHEMA.properties).sort());
  const line = STATEMENT_SCHEMA.properties.lines.items;
  assert.deepEqual([...line.required].sort(), Object.keys(line.properties).sort());
});

test('cleanStatement keeps good lines, drops broken ones and counts them', () => {
  const r = cleanStatement({
    is_statement: true, issuer: 'Amex', statement_date: '2026-11-29', card_last_digits: 'XXXX-31005', cardholder: 'A Person', total_new_charges: '$891.52',
    lines: [
      { date: '2026-11-16', description: 'BPAY PAYMENT', amount: '397.79', is_credit: true },
      { date: '2026-10-29', description: 'FACEBK *ABC DUBLIN', amount: '56', is_credit: false },
      { date: '29 Oct', description: 'bad date', amount: '1.00', is_credit: false },
      { date: '2026-11-13', description: 'no amount', amount: '', is_credit: false },
    ],
  });
  assert.equal(r.cardLastDigits, '31005');
  assert.equal(r.totalNewCharges, '891.52');
  assert.equal(r.lines.length, 2);
  assert.deepEqual(r.lines[1], { date: '2026-10-29', description: 'FACEBK *ABC DUBLIN', amount: '56.00', isCredit: false });
  assert.equal(r.skipped, 2);
});

test('checkStatementUpload takes PDFs only', () => {
  assert.equal(checkStatementUpload({ mediaType: 'application/pdf', data: 'aGVsbG8=' }).mediaType, 'application/pdf');
  assert.equal(checkStatementUpload({ mediaType: 'image/png', data: 'aGVsbG8=' }).status, 415);
});
