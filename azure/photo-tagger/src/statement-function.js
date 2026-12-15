import { app } from '@azure/functions';
import Anthropic from '@anthropic-ai/sdk';
import { frankCallerError } from './frank-auth.js';
import { STATEMENT_MODEL, STATEMENT_SCHEMA, STATEMENT_SYSTEM_PROMPT, cleanStatement, checkStatementUpload } from './statement.js';

// Frank Finance: read a card statement PDF into its date, card digits, total and transaction lines,
// so Frank can match them against the log. Nothing is stored.

let client;
function anthropic() {
  if (!client) client = new Anthropic(); // ANTHROPIC_API_KEY from the Function App's settings
  return client;
}
const json = (status, body) => ({ status, jsonBody: body });

app.http('read-statement', {
  methods: ['POST'],
  authLevel: 'anonymous', // access is enforced with the caller's Microsoft token
  handler: async (request, context) => {
    const denied = await frankCallerError(request, 'RECEIPT_ALLOWED_USERS');
    if (denied) return denied;

    let body;
    try { body = await request.json(); } catch { return json(400, { error: 'Invalid request.' }); }
    const upload = checkStatementUpload(body);
    if (upload.error) return json(upload.status, { error: upload.error });

    let response;
    try {
      // Streamed: a long statement at high effort can take a while, and the SDK expects streaming for large max_tokens.
      response = await anthropic().beta.messages.stream({
        model: STATEMENT_MODEL,
        max_tokens: 32000,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: { effort: 'high', format: { type: 'json_schema', schema: STATEMENT_SCHEMA } },
        system: STATEMENT_SYSTEM_PROMPT,
        messages: [{
          role: 'user',
          content: [
            { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: upload.data } },
            { type: 'text', text: 'Read this card statement.' },
          ],
        }],
      }).finalMessage();
    } catch (error) {
      if (error instanceof Anthropic.BadRequestError) {
        context.error(`Anthropic rejected the statement: ${error.message}`);
        return json(422, { error: 'This statement could not be read automatically. Try the CSV download from your card’s website instead.' });
      }
      if (error instanceof Anthropic.RateLimitError) return json(429, { error: 'The statement reader is busy. Try again in a minute.' });
      if (error instanceof Anthropic.AuthenticationError) {
        context.error('Anthropic authentication failed: check ANTHROPIC_API_KEY.');
        return json(500, { error: 'The statement reader’s AI key is invalid. Ask an admin to check ANTHROPIC_API_KEY.' });
      }
      if (error instanceof Anthropic.APIError) {
        context.error(`Anthropic API error ${error.status}: ${error.message}`);
        return json(502, { error: `The statement reader failed (HTTP ${error.status}).` });
      }
      throw error;
    }

    context.log('read-statement usage', JSON.stringify({ model: response.model, usage: response.usage }));
    if (response.stop_reason === 'refusal') return json(422, { error: 'This statement could not be read automatically. Try the CSV download instead.' });
    if (response.stop_reason === 'max_tokens') return json(502, { error: 'The statement is too long to read in one go. Try the CSV download instead.' });
    const text = response.content.find((b) => b.type === 'text')?.text || '';
    let parsed;
    try { parsed = JSON.parse(text); } catch {
      context.error('Could not parse statement output', text.slice(0, 500));
      return json(502, { error: 'The statement reader returned an unreadable answer. Try again.' });
    }
    return json(200, cleanStatement(parsed));
  },
});
