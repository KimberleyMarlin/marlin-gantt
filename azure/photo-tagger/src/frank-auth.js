import { tenantOf, userOf, userAllowed } from './tagger.js';

// Shared check for Frank's endpoints: the caller must send a Microsoft token from the Marlin tenant,
// be on the optional allow-list, and Microsoft Graph must accept the token (that is what verifies it).
// Returns null when the caller is allowed, or the error response to send.
export async function frankCallerError(request, allowListEnv) {
  if (!process.env.ALLOWED_TENANT_ID || !process.env.ANTHROPIC_API_KEY) {
    return { status: 500, jsonBody: { error: 'Frank’s reader is not set up yet (missing ALLOWED_TENANT_ID or ANTHROPIC_API_KEY).' } };
  }
  const auth = request.headers.get('authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!token || tenantOf(token) !== process.env.ALLOWED_TENANT_ID) {
    return { status: 401, jsonBody: { error: 'Sign in to Frank with your Marlin Microsoft account first.' } };
  }
  if (!userAllowed(userOf(token), process.env[allowListEnv])) {
    return { status: 403, jsonBody: { error: 'Automatic reading is not switched on for your account yet. Fill the details in by hand.' } };
  }
  const me = await fetch('https://graph.microsoft.com/v1.0/me?$select=id', { headers: { Authorization: `Bearer ${token}` } });
  if (!me.ok) return { status: 401, jsonBody: { error: 'Microsoft did not accept your sign-in. Sign out of Frank and back in.' } };
  return null;
}
