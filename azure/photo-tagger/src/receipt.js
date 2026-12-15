// Frank Finance receipt reader: the prompt, the output schema and the clean-up of Claude's answer.
// Kept free of Azure and network code so it can be unit tested (test/receipt.test.js).

export const RECEIPT_MODEL = 'claude-opus-5-5';

// Frank's categories (frank.html CATEGORIES). Keep the two lists in step.
export const RECEIPT_CATEGORIES = [
  'Marketing & Advertising', 'Entertainment', 'Subscriptions & Software', 'Food & Beverage',
  'Repairs & Maintenance', 'Cleaning & Supplies', 'Equipment', 'Travel & Accommodation',
  'Staff & Training', 'Office & Admin', 'Other',
];

// Frank's businesses (frank.html BUSINESSES, the Business list on accounts' card form) with the other
// names they go by on receipts. Keep the names in step with frank.html (a test checks this).
export const RECEIPT_BUSINESSES = {
  'Marlin Group': ['Marlin Hospitality', 'Marlin Group'],
  'Hospitality Mgt': ['Hospitality Management Enterprises', 'HME'],
  'NBC': ['NBC'],
  'WBC': ['Whitfords Brewing Co', 'Whitfords Brewing Company', 'Whitfords'],
  'Beerland Brewing': ['Beerland Brewing'],
  'Beerland Venues': ['Beerland Venues'],
  'Leftbank Bar and Cafe': ['The Left Bank', 'Left Bank', 'Leftbank'],
  'Ravenswood Hotel': ['The Ravenswood', 'Ravenswood'],
  'Mustang Bar': ['Mustang Bar', 'Mustang'],
  'Universal Bar': ['Universal Bar', 'Universal'],
  'Hotel Darwin': ['Hotel Darwin'],
  'Gunapin Ridge': ['Gunapin Ridge', 'Gunapin'],
  'Bombax': ['Bombax'],
};
const BUSINESS_NAMES = Object.keys(RECEIPT_BUSINESSES);

export const RECEIPT_MEDIA_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'application/pdf'];
export const RECEIPT_MAX_BYTES = 15 * 1024 * 1024;

// Amounts and dates come back as strings ("" when not on the receipt), so a missing value is never
// mistaken for zero. Every field is required, no extras.
export const RECEIPT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['is_receipt', 'date', 'supplier', 'total', 'gst', 'gst_shown', 'invoice_number', 'currency', 'description', 'category', 'business'],
  properties: {
    is_receipt: { type: 'boolean' },
    date: { type: 'string' },
    supplier: { type: 'string' },
    total: { type: 'string' },
    gst: { type: 'string' },
    gst_shown: { type: 'boolean' },
    invoice_number: { type: 'string' },
    currency: { type: 'string' },
    description: { type: 'string' },
    category: { type: 'string', enum: RECEIPT_CATEGORIES },
    business: { type: 'string', enum: [...BUSINESS_NAMES, 'Unknown'] },
  },
};

export const RECEIPT_SYSTEM_PROMPT = `You read receipts, tax invoices and online invoices for Marlin Hospitality, an Australian hospitality group, so staff don't have to type card purchases by hand. A person checks every value you return before it is saved, so return "" rather than guess.

- is_receipt: false if the document is not a receipt, invoice or bill (for example a menu or a photo of a venue). Then leave the other text fields "".
- date: the transaction or invoice date as YYYY-MM-DD. Australian documents write dates day first (03/11/2026 is 3 November 2026).
- supplier: the business that was paid, as a person would write it (for example "Bunnings Warehouse", "Meta Platforms"). Not the payment processor or the card network.
- total: the final amount paid, including GST, as a plain number with two decimals and no currency sign (for example "94.60").
- gst: the GST amount if the document states it, as a plain number with two decimals. "0.00" if it states no GST or GST-free. "" if it doesn't say; don't work it out yourself.
- gst_shown: true if the document states a GST amount or says there is no GST.
- invoice_number: the invoice, receipt or order number if there is one, else "".
- currency: the three-letter currency code, "AUD" unless the document shows another.
- description: what was bought, in under 12 words, plain words (for example "Facebook and Instagram ads" or "Tap fittings and hose").
- category: the best fit from the list. Use "Other" when none fits.
- business: which Marlin business the purchase was for, when the document names it: the customer or "bill to" name, the delivery or site address, the ad account or page name on an advertising invoice (for example a Meta ad account called "Hotel Darwin"), or a venue named in the items. The businesses and the other names they go by:
${BUSINESS_NAMES.map((b) => `  - ${b}: ${RECEIPT_BUSINESSES[b].join(', ')}`).join('\n')}
  When a venue and the group or company name both appear (for example billed to Marlin Hospitality, delivered to The Left Bank), choose the venue. Use "Unknown" when the document doesn't name one of them. Never pick one from the supplier alone, and don't guess.`;

export function buildReceiptPrompt(fileName) {
  return `File name: ${String(fileName || '(unknown)').slice(0, 200)}\nRead this receipt.`;
}

const amount = (v) => {
  const s = String(v ?? '').replace(/[^0-9.\-]/g, '');
  if (!s || !/^-?\d+(\.\d+)?$/.test(s)) return '';
  return (Math.round(Number(s) * 100) / 100).toFixed(2);
};

// Check and tidy Claude's answer before it goes back to the page. Anything that doesn't look right
// is dropped (returned as "") so the person types it instead.
export function cleanReceipt(r = {}) {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(r.date || '')) && !Number.isNaN(Date.parse(r.date)) ? r.date : '';
  let total = amount(r.total);
  let gst = amount(r.gst);
  if (total && Number(total) <= 0) total = '';
  if (gst && (Number(gst) < 0 || (total && Number(gst) > Number(total)))) gst = '';
  const currency = /^[A-Z]{3}$/.test(String(r.currency || '')) ? r.currency : 'AUD';
  return {
    isReceipt: r.is_receipt !== false,
    date,
    supplier: String(r.supplier || '').trim().slice(0, 120),
    total,
    gst,
    gstShown: !!r.gst_shown && gst !== '',
    invoiceNumber: String(r.invoice_number || '').trim().slice(0, 80),
    currency,
    description: String(r.description || '').trim().slice(0, 200),
    category: RECEIPT_CATEGORIES.includes(r.category) ? r.category : '',
    business: BUSINESS_NAMES.includes(r.business) ? r.business : '',
  };
}

// Base64 from the page: check the type and size before anything is sent to Claude.
export function checkReceiptUpload(body) {
  const { mediaType, data } = body || {};
  if (!RECEIPT_MEDIA_TYPES.includes(mediaType)) return { error: 'Use a photo (JPG, PNG, WebP) or a PDF.', status: 415 };
  if (typeof data !== 'string' || !data || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) return { error: 'The file did not arrive. Try again.', status: 400 };
  const bytes = Math.floor((data.length * 3) / 4);
  if (bytes > RECEIPT_MAX_BYTES) return { error: 'That file is too big to read automatically. Fill the details in by hand.', status: 413 };
  return { mediaType, data };
}
