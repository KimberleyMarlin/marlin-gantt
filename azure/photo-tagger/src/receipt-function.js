import { app } from '@azure/functions';
import Anthropic from '@anthropic-ai/sdk';
import { tenantOf, userOf, userAllowed } from './tagger.js';
import { RECEIPT_MODEL, RECEIPT_SCHEMA, RECEIPT_SYSTEM_PROMPT, buildReceiptPrompt, cleanReceipt, checkReceiptUpload } from './receipt.js';

// Frank Finance: read a receipt photo or PDF and return its date, supplier, total, GST, invoice
// number and a suggested category. Shares the Function App, Anthropic key and tenant check with the
// photo tagger. Nothing is stored: the file is read and the answer returned.

let client;
function anthropic() {
  if (!client) client = new Anthropic(); // ANTHROPIC_API_KEY from the Function App's settings
  return client;
}

const json = (status, body) => ({ status, jsonBody: body });

app.http('read-receipt', {
  methods: ['POST'],
  authLevel: 'anonymous', // access is enforced below with the caller's Microsoft token
  handler: async (request, context) => {
    const allowedTenant = process.env.ALLOWED_TENANT_ID;
    if (!allowedTenant || !process.env.ANTHROPIC_API_KEY) {
      return json(500, { error: 'The receipt reader is not set up yet (missing ALLOWED_TENANT_ID or ANTHROPIC_API_KEY).' });
    }

    // 1. Marlin sign-in only. The tenant and user in the token are a quick pre-check; the token is
    //    then verified by asking Microsoft Graph who it belongs to.
    const auth = request.headers.get('authorization') || '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
    if (!token || tenantOf(token) !== allowedTenant) {
      return json(401, { error: 'Sign in to Frank with your Marlin Microsoft account first.' });
    }
    if (!userAllowed(userOf(token), process.env.RECEIPT_ALLOWED_USERS)) {
      return json(403, { error: 'Receipt reading is not switched on for your account yet. Fill the details in by hand.' });
    }
    const me = await fetch('https://graph.microsoft.com/v1.0/me?$select=id', { headers: { Authorization: `Bearer ${token}` } });
    if (!me.ok) return json(401, { error: 'Microsoft did not accept your sign-in. Sign out of Frank and back in.' });

    // 2. The file, as base64 from the page.
    let body;
    try { body = await request.json(); } catch { return json(400, { error: 'Invalid request.' }); }
    const upload = checkReceiptUpload(body);
    if (upload.error) return json(upload.status, { error: upload.error });
    const fileBlock = upload.mediaType === 'application/pdf'
      ? { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: upload.data } }
      : { type: 'image', source: { type: 'base64', media_type: upload.mediaType, data: upload.data } };

    // 3. Ask Claude for the receipt details as structured JSON.
    let response;
    try {
      response = await anthropic().beta.messages.create({
        model: RECEIPT_MODEL,
        max_tokens: 4000,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: { effort: 'low', format: { type: 'json_schema', schema: RECEIPT_SCHEMA } },
        system: RECEIPT_SYSTEM_PROMPT,
        messages: [{ role: 'user', content: [fileBlock, { type: 'text', text: buildReceiptPrompt(body.fileName) }] }],
      });
    } catch (error) {
      if (error instanceof Anthropic.BadRequestError) {
        context.error(`Anthropic rejected the receipt: ${error.message}`);
        return json(422, { error: 'This file could not be read automatically. Fill the details in by hand.' });
      }
      if (error instanceof Anthropic.RateLimitError) return json(429, { error: 'The receipt reader is busy. Fill the details in by hand, or try again in a minute.' });
      if (error instanceof Anthropic.AuthenticationError) {
        context.error('Anthropic authentication failed: check ANTHROPIC_API_KEY.');
        return json(500, { error: 'The receipt reader’s AI key is invalid. Ask an admin to check ANTHROPIC_API_KEY.' });
      }
      if (error instanceof Anthropic.APIError) {
        context.error(`Anthropic API error ${error.status}: ${error.message}`);
        return json(502, { error: `The receipt reader failed (HTTP ${error.status}). Fill the details in by hand.` });
      }
      throw error;
    }

    // Token usage per receipt, for keeping an eye on cost (Function App > Log stream).
    context.log('read-receipt usage', JSON.stringify({ model: response.model, usage: response.usage }));
    if (response.stop_reason === 'refusal') return json(422, { error: 'This receipt could not be read automatically. Fill the details in by hand.' });
    if (response.stop_reason === 'max_tokens') return json(502, { error: 'The receipt reader was cut off. Try again.' });
    const text = response.content.find((b) => b.type === 'text')?.text || '';
    let parsed;
    try { parsed = JSON.parse(text); } catch {
      context.error('Could not parse receipt output', text.slice(0, 500));
      return json(502, { error: 'The receipt reader returned an unreadable answer. Try again.' });
    }
    return json(200, cleanReceipt(parsed));
  },
});
