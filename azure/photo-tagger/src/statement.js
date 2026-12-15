// Frank Finance statement reader: prompt, output schema and clean-up for a card statement PDF.
// No Azure or network code here, so it can be unit tested (test/statement.test.js).

export const STATEMENT_MODEL = 'claude-opus-5-5';
export const STATEMENT_MAX_BYTES = 15 * 1024 * 1024;

export const STATEMENT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['is_statement', 'issuer', 'statement_date', 'card_last_digits', 'cardholder', 'total_new_charges', 'lines'],
  properties: {
    is_statement: { type: 'boolean' },
    issuer: { type: 'string' },
    statement_date: { type: 'string' },
    card_last_digits: { type: 'string' },
    cardholder: { type: 'string' },
    total_new_charges: { type: 'string' },
    lines: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['date', 'description', 'amount', 'is_credit'],
        properties: {
          date: { type: 'string' },
          description: { type: 'string' },
          amount: { type: 'string' },
          is_credit: { type: 'boolean' },
        },
      },
    },
  },
};

export const STATEMENT_SYSTEM_PROMPT = `You read credit card statements (mostly American Express corporate cards) for Marlin Hospitality, an Australian hospitality group, so each charge can be matched to a logged purchase. A person checks the result, so return "" rather than guess.

- is_statement: false if the document is not a card statement. Then return empty values and no lines.
- issuer: for example "Amex", "Visa" or "Mastercard".
- statement_date: as YYYY-MM-DD.
- card_last_digits: the last digits of the card or membership number that are shown (for example "31005" from XXXX-XXXXXX-31005).
- cardholder: the card member's name as printed.
- total_new_charges: the statement's total of new charges (new debits or purchases), before payments and credits are taken off, as a plain number with two decimals and no currency sign. If the statement only shows a net figure, return that.
- lines: every transaction line in the order printed, on every page, including payments and credits. Read every page to the end before answering; statements often continue a list on the next page.
  - Include the lines for every card member on the statement (Amex lists each card's transactions under its own heading), and fee lines such as foreign transaction fees and late fees as lines of their own.
  - A foreign currency purchase takes several printed rows (merchant, foreign amount, conversion rate): it is one line, with the Australian dollar amount.
  - Leave out balances, subtotals, totals, minimum payment, interest rate notes and rewards points.
  - date: YYYY-MM-DD. Statements often print only day and month; take the year from the statement date, and use the previous year for a December line on a January statement.
  - description: the merchant text as printed on the line's first row (for example "FACEBK *YPKFBBWXW4 DUBLIN"), with the place if it is printed.
  - amount: a plain positive number with two decimals.
  - is_credit: true for payments, refunds and anything marked CR.`;

const amount = (v) => {
  const s = String(v ?? '').replace(/[^0-9.\-]/g, '');
  if (!s || !/^-?\d+(\.\d+)?$/.test(s)) return '';
  return Math.abs(Math.round(Number(s) * 100) / 100).toFixed(2);
};
const isoDate = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(String(d || '')) && !Number.isNaN(Date.parse(d)) ? d : '');

// Tidy Claude's answer. Lines without a usable date or amount are dropped and counted, so the page
// can say how many lines need checking by hand.
export function cleanStatement(r = {}) {
  const lines = [];
  let skipped = 0;
  for (const l of Array.isArray(r.lines) ? r.lines : []) {
    const date = isoDate(l?.date), amt = amount(l?.amount);
    if (!date || !amt || Number(amt) === 0) { skipped++; continue; }
    lines.push({ date, description: String(l.description || '').trim().slice(0, 160), amount: amt, isCredit: !!l.is_credit });
  }
  return {
    isStatement: r.is_statement !== false,
    issuer: String(r.issuer || '').trim().slice(0, 40),
    statementDate: isoDate(r.statement_date),
    cardLastDigits: String(r.card_last_digits || '').replace(/\D/g, '').slice(-6),
    cardholder: String(r.cardholder || '').trim().slice(0, 120),
    totalNewCharges: amount(r.total_new_charges),
    lines,
    skipped,
  };
}

export function checkStatementUpload(body) {
  const { mediaType, data } = body || {};
  if (mediaType !== 'application/pdf') return { error: 'Upload the statement as a PDF, or as the CSV file from your card’s website.', status: 415 };
  if (typeof data !== 'string' || !data || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) return { error: 'The file did not arrive. Try again.', status: 400 };
  if (Math.floor((data.length * 3) / 4) > STATEMENT_MAX_BYTES) return { error: 'That statement is too big to read automatically.', status: 413 };
  return { mediaType, data };
}
