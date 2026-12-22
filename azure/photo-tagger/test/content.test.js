import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTENT_SCHEMA, CONTENT_FORMATS, buildContentPrompt, checkContentBrief, cleanContent } from '../src/content.js';

test('content schema requires every property, shots too', () => {
  assert.deepEqual([...CONTENT_SCHEMA.required].sort(), Object.keys(CONTENT_SCHEMA.properties).sort());
  const shot = CONTENT_SCHEMA.properties.shots.items;
  assert.deepEqual([...shot.required].sort(), Object.keys(shot.properties).sort());
});

test('formats match the OS', async () => {
  const { readFile } = await import('node:fs/promises');
  const html = await readFile(new URL('../../../index.html', import.meta.url), 'utf8');
  const block = html.match(/const CS_FORMATS=\{([\s\S]*?)\n\};/);
  assert.ok(block, 'CS_FORMATS not found in index.html');
  const keys = [...block[1].matchAll(/^\s*([a-z]+):\{/gm)].map((m) => m[1]).sort();
  assert.deepEqual(keys, Object.keys(CONTENT_FORMATS).sort());
});

test('buildContentPrompt includes the brief and an unknown format falls back', () => {
  const p = buildContentPrompt({ format: 'nope', venue: 'The Left Bank', audience: 'Groups booking Christmas', keyword: 'xmas!' });
  assert.match(p, /Comment for the link/);
  assert.match(p, /The Left Bank/);
  assert.match(p, /Keyword: XMAS/);
});

test('checkContentBrief needs a venue and a subject', () => {
  assert.equal(checkContentBrief({}).status, 400);
  assert.equal(checkContentBrief({ venue: 'Mustang Bar' }).status, 400);
  assert.ok(checkContentBrief({ venue: 'Mustang Bar', activity: 'Rodeo night' }).brief);
});

test('cleanContent trims and keeps the shape', () => {
  const r = cleanContent({
    hooks: ['One', ' Two ', '', 'Three', 'Four'],
    shots: [{ seconds: '0-2', shot: 'Wide of the room', on_screen: 'Christmas sorted' }, { seconds: '2-4', shot: '', on_screen: 'x' }],
    caption: 'Caption', dm_reply: 'Here you go [LINK]', audio_note: 'Upbeat', keyword: '',
  }, { keyword: 'xmas' });
  assert.deepEqual(r.hooks, ['One', 'Two', 'Three']);
  assert.deepEqual(r.shots, [{ seconds: '0-2', shot: 'Wide of the room', onScreen: 'Christmas sorted' }]);
  assert.equal(r.keyword, 'XMAS');
  assert.equal(r.dmReply, 'Here you go [LINK]');
});
