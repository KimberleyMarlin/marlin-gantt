// Content Studio script writer: prompt, output schema and clean-up for one short-form video plan.
// No Azure or network code here, so it can be unit tested (test/content.test.js).

export const CONTENT_MODEL = 'claude-opus-5-5';

// The formats the OS offers. Keep the keys in step with CS_FORMATS in index.html.
export const CONTENT_FORMATS = {
  keyword: 'Comment for the link: a guest pain point, the venue as the answer, quick proof, then "comment KEYWORD and we will DM you the link".',
  teaser: 'Teaser countdown: something is coming on a set date; build curiosity and ask people to comment KEYWORD to be first to get it.',
  reveal: 'Behind the scenes reveal: show how something is made or done at the venue, step by step, then offer the recipe, guide or booking link for KEYWORD.',
};

export const CONTENT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['hooks', 'shots', 'caption', 'dm_reply', 'audio_note', 'keyword'],
  properties: {
    hooks: { type: 'array', items: { type: 'string' } },
    shots: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['seconds', 'shot', 'on_screen'],
        properties: {
          seconds: { type: 'string' },
          shot: { type: 'string' },
          on_screen: { type: 'string' },
        },
      },
    },
    caption: { type: 'string' },
    dm_reply: { type: 'string' },
    audio_note: { type: 'string' },
    keyword: { type: 'string' },
  },
};

export const CONTENT_SYSTEM_PROMPT = `You write short-form vertical video plans (Instagram Reels, about 15 seconds) for the venues of Marlin Hospitality, a hospitality group in Western Australia and the Northern Territory: The Left Bank (Fremantle), The Ravenswood, Whitfords Brewing Co, Hotel Darwin, Mustang Bar, Beerland Brewing and the Loaded Rewards program.

The marketing team films these on a phone with venue staff, so every shot must be something a venue can film in under an hour with what it has: food, drinks, the room, staff, guests who agreed to be filmed.

Use the proven structure: a hook in the first two seconds that names a guest's problem or a surprising fact, the reveal (the venue or the thing), quick proof (two to four fast shots), then the call to action. On-screen text carries the story because most people watch without sound.

Rules:
- Write in the venue's voice: warm, local, confident. Australian spelling. No more than one exclamation mark in the whole plan and no more than one emoji. Never invent prices, dates, awards or offers that are not in the brief; leave a [square bracket] placeholder instead.
- Do not copy another creator's wording, audio or footage. A reference the team describes is for structure only.
- hooks: exactly three different opening lines of at most 12 words each, the strongest first.
- shots: four to six shots in order. seconds is the time range, such as "0-2". shot says what to film. on_screen is the text overlay, at most 8 words, or "" for none.
- keyword: one word in capitals that people comment, the one in the brief if given.
- caption: under 600 characters, ending with the comment call to action and three to five relevant hashtags.
- dm_reply: the automatic direct message people get after commenting, under 300 characters, with [LINK] where the link goes.
- audio_note: one line describing the kind of trending sound or pace to use, not a specific copyrighted track.`;

const clip = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const keywordOf = (v) => String(v ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20);

export function buildContentPrompt(brief = {}) {
  const format = CONTENT_FORMATS[brief.format] ? brief.format : 'keyword';
  const lines = [
    `Format: ${CONTENT_FORMATS[format]}`,
    `Venue: ${clip(brief.venue, 80) || 'All venues'}`,
    brief.activity ? `Activity or offer: ${clip(brief.activity, 300)}` : '',
    brief.audience ? `Who it is for and their problem: ${clip(brief.audience, 400)}` : '',
    brief.offer ? `What we send people who comment: ${clip(brief.offer, 300)}` : '',
    keywordOf(brief.keyword) ? `Keyword: ${keywordOf(brief.keyword)}` : '',
    brief.reference ? `Reference video the team liked (structure only, do not copy): ${clip(brief.reference, 600)}` : '',
    brief.notes ? `Notes: ${clip(brief.notes, 600)}` : '',
  ];
  return lines.filter(Boolean).join('\n');
}

export function checkContentBrief(body) {
  const b = body || {};
  if (!clip(b.venue, 80)) return { error: 'Choose a venue first.', status: 400 };
  if (!clip(b.audience, 400) && !clip(b.activity, 300)) return { error: 'Say what the video is about or who it is for.', status: 400 };
  return { brief: b };
}

// Tidy Claude's answer so the page always gets the same shape.
export function cleanContent(r = {}, brief = {}) {
  const hooks = (Array.isArray(r.hooks) ? r.hooks : []).map((h) => clip(h, 120)).filter(Boolean).slice(0, 3);
  const shots = (Array.isArray(r.shots) ? r.shots : [])
    .map((s) => ({ seconds: clip(s?.seconds, 12), shot: clip(s?.shot, 240), onScreen: clip(s?.on_screen, 80) }))
    .filter((s) => s.shot)
    .slice(0, 8);
  return {
    hooks,
    shots,
    caption: String(r.caption ?? '').trim().slice(0, 2200),
    dmReply: String(r.dm_reply ?? '').trim().slice(0, 1000),
    audioNote: clip(r.audio_note, 200),
    keyword: keywordOf(r.keyword) || keywordOf(brief.keyword),
  };
}
