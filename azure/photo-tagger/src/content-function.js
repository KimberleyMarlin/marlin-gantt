import { app } from '@azure/functions';
import Anthropic from '@anthropic-ai/sdk';
import { tenantOf, userOf, userAllowed } from './tagger.js';
import { CONTENT_MODEL, CONTENT_SCHEMA, CONTENT_SYSTEM_PROMPT, buildContentPrompt, checkContentBrief, cleanContent } from './content.js';

// Content Studio in the OS: writes a short video plan (hooks, shot list, caption, DM reply) from a
// brief. Nothing is stored here; the OS saves the plan to its own SharePoint list.

let client;
function anthropic() {
  if (!client) client = new Anthropic(); // ANTHROPIC_API_KEY from the Function App's settings
  return client;
}
const json = (status, body) => ({ status, jsonBody: body });

// The OS signs in with a SharePoint-scoped Microsoft token, so the token is checked by reading the
// Marlin site with it (Microsoft rejects a forged or expired token there).
const SITE_CHECK_URL = 'https://graph.microsoft.com/v1.0/sites/marlingroupaus.sharepoint.com?$select=id';

app.http('content-script', {
  methods: ['POST'],
  authLevel: 'anonymous', // access is enforced below with the caller's Microsoft token
  handler: async (request, context) => {
    if (!process.env.ALLOWED_TENANT_ID || !process.env.ANTHROPIC_API_KEY) {
      return json(500, { error: 'The script writer is not set up yet (missing ALLOWED_TENANT_ID or ANTHROPIC_API_KEY).' });
    }
    const auth = request.headers.get('authorization') || '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
    if (!token || tenantOf(token) !== process.env.ALLOWED_TENANT_ID) {
      return json(401, { error: 'Sign in to the OS with your Marlin Microsoft account first.' });
    }
    if (!userAllowed(userOf(token), process.env.CONTENT_ALLOWED_USERS)) {
      return json(403, { error: 'Writing with Claude is not switched on for your account yet. Use the template draft instead.' });
    }
    const check = await fetch(SITE_CHECK_URL, { headers: { Authorization: `Bearer ${token}` } });
    if (!check.ok) return json(401, { error: 'Microsoft did not accept your sign-in. Sign out of the OS and back in.' });

    let body;
    try { body = await request.json(); } catch { return json(400, { error: 'Invalid request.' }); }
    const brief = checkContentBrief(body);
    if (brief.error) return json(brief.status, { error: brief.error });

    let response;
    try {
      response = await anthropic().beta.messages.create({
        model: CONTENT_MODEL,
        max_tokens: 6000,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: { effort: 'medium', format: { type: 'json_schema', schema: CONTENT_SCHEMA } },
        system: CONTENT_SYSTEM_PROMPT,
        messages: [{ role: 'user', content: buildContentPrompt(brief.brief) }],
      });
    } catch (error) {
      if (error instanceof Anthropic.RateLimitError) return json(429, { error: 'Claude is busy. Wait a minute and try again.' });
      if (error instanceof Anthropic.AuthenticationError) {
        context.error('Anthropic authentication failed: check ANTHROPIC_API_KEY.');
        return json(500, { error: 'The script writer’s AI key is invalid. Ask an admin to check ANTHROPIC_API_KEY.' });
      }
      if (error instanceof Anthropic.APIError) {
        context.error(`Anthropic API error ${error.status}: ${error.message}`);
        return json(502, { error: `Claude could not write this one (HTTP ${error.status}).` });
      }
      throw error;
    }

    context.log('content-script usage', JSON.stringify({ model: response.model, usage: response.usage }));
    if (response.stop_reason === 'refusal') return json(422, { error: 'Claude declined this brief. Reword it or use the template draft.' });
    if (response.stop_reason === 'max_tokens') return json(502, { error: 'The answer was cut off. Try again.' });
    const text = response.content.find((b) => b.type === 'text')?.text || '';
    let parsed;
    try { parsed = JSON.parse(text); } catch {
      context.error('Could not parse content output', text.slice(0, 500));
      return json(502, { error: 'Claude returned an unreadable answer. Try again.' });
    }
    return json(200, { ...cleanContent(parsed, brief.brief), model: response.model });
  },
});
