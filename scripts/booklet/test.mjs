// Tests for the booklet check. Run from the repo root:  node scripts/booklet/test.mjs
// 1. Type-checks and compiles the Office Script (BookletToJson.ts) with tsc.
// 2. Runs it against mock workbooks in the real booklets' layout. The mock only has read methods,
//    so any attempt to write to the workbook would throw.
// 3. Runs the OS's own booklet code (index.html, between the BOOKLET-CORE markers) on the same
//    workbooks and checks both give the same rows, titles, prices and notes.
// 4. Runs the flow's loop twice to check re-runs don't duplicate anything.
import { execFileSync } from 'node:child_process';
import { readFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const out = mkdtempSync(join(tmpdir(), 'booklet-'));
execFileSync('tsc', ['--target', 'ES2019', '--lib', 'ES2019', '--strict', '--noUnusedLocals', '--outDir', out,
  join(here, 'BookletToJson.ts'), join(here, 'excelscript.d.ts')], { stdio: 'inherit' });

const script = vm.createContext({ ExcelScript: { SheetVisibility: { visible: 'Visible', hidden: 'Hidden', veryHidden: 'VeryHidden' } } });
vm.runInContext(readFileSync(join(out, 'BookletToJson.js'), 'utf8'), script);

const html = readFileSync(join(root, 'index.html'), 'utf8');
const core = html.slice(html.indexOf('// BOOKLET-CORE:start'), html.indexOf('// BOOKLET-CORE:end'));
assert.ok(core.length > 1000, 'BOOKLET-CORE markers not found in index.html');
const os = vm.createContext({ EVENTS: [], isArchived: () => false, toLocalISODate: d => d.toISOString().slice(0, 10) });
vm.runInContext(core.replace(/^(const|let) /gm, 'var '), os);

// ── Mock workbooks in the booklets' layout ──
const W = 16;
const row = (...c) => { const r = Array(W).fill(''); c.forEach((v, i) => { r[i + 1] = v; }); return r; };
const HEAD = ['PROMOTION', 'DESCRIPTION (AS MUCH DETAIL AS POSSIBLE)', 'APP DESCRIPTION (WHAT WILL APPEAR ON THE APP FOR MEMBERS)', 'MEMBER PRICE', 'REGULAR PRICE', 'ARTWORK PROVIDED IN LOADED  FOLDER'];
function wbcRows(memberPriceBom = '$10.00') {
  const r = [row(), row(...HEAD), row(), row('Aug-24'), row('EXAMPLE', '$10 Guiness Pint for members, 11am-5pm', '$10 Guiness Pint when they scan', '', '', ''), row()];
  for (let i = 0; i < 26; i++) {
    const d = new Date(Date.UTC(2024, 8 + i, 1));
    r.push(row(['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getUTCMonth()] + '-' + String(d.getUTCFullYear()).slice(2)));
    for (let k = 0; k < 20; k++) r.push(k % 5 === 4 ? row() : row('Event', `Filler event ${i}-${k}`, 'App copy', '$10.00', '$15.00', 'Yes'));
  }
  r.push(row('Nov-26'),
    row('Melbourne Cup Lunch', 'Melbourne Cup, 3 November, tickets $125+BF, food & bev pack', 'Join us for Melbourne Cup Lunch! Tickets $125 + BF.', '$125+bf', '$125+bf', 'YES'),
    row('BOM', 'Beer of the Month - Feral Hop Hog', '$10 pints of our Beer of the Month for Loaded Rewards Members', memberPriceBom, '$15.00', 'YES'),
    row('WOM', 'Wine of the Month - Plantagenet', 'Enjoy our Wine of the Month', '$11.50 / $16.50 / $47', '$13 / $18.5 / $52', 'not yet'),
    row('Event', 'ADD EVENT TO THE APP EARLY/ASAP please Trivia Night every Wednesday https://example.com/trivia', 'Trivia is back!', 'FREE', 'FREE', 'YES'),
    row('Winter Special from 18th May', '$8 Pints of Guinness on Sundays for members', '', '$8.00', '15', ''),
    row('Function Promo', 'Platinum upgrade', '', 'Min spend', 'N/A', 'N/A'));
  r[r.length - 6][13] = 'stray note far right';
  r.push(row(), row('Dec-26'), row('Christmas Day Lunch', 'Christmas Day, 3 course lunch', 'Book your Christmas Day lunch', '$150', '$165', 'Yes'), row('Loaded', '$9 Drop Bear', '', '9', 'n/a', ''));
  while (r.length < 596) r.push(row());
  return r;
}
const lbRows = [row(...HEAD), row(), row('AUGUST'), row('EXAMPLE', 'x', 'y', '', '', ''),
  ...['SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER', 'JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'August', 'September', 'October', 'November', 'December']
    .flatMap(m => [row(m), row('Event', `${m} thing`, '', '10', '15', 'yes')]),
  row('Jan-26'), row('Food Promo', 'Enjoy 50% off our Sirloin Steak', '', '$23. 50', '47', 'YES'),
  row('Sep-26'), row('BOM', 'Beer of the Month Coopers Pale', '', '10', '15', 'YES'),
  row('Sep-26'), row('Event', 'Melbourne Cup Cocktail Party', '', '$130 (+BF)', '$130 (+BF)', 'YES'),
  row('Oct-26'), row('XMAS EVE 2026 the event has just been launched, so we want to run a Loaded deal', 'Xmas Eve 2026', 'XMAS EVE 2026 - $10 Loaded Discount', '$10 off', '3 tiers', 'YES'), row('Halloween Kids Night', 'Halloween Kids Night Thursday', '', 'Free', 'Free', 'Yes'),
  row('Event', 'ONLY TO BE DISPLAYED FOR MEMBERS WHO HAVE THE CODE "ALUMNI" in their App Lefty Alumni Sundowner', '', 'FREE', 'FREE', 'YES'),
  row('Event', "Mother's Day - please could you upload some tiles", '', '', '', 'YES')];
const ravRows = [row(), row('AUGUST'), row(...HEAD), row('EXAMPLE', 'x', 'y', '', '', ''), row('Sep-24'), row('Event', 'Ribs night', '', '$25', '$30', 'Yes')];

function workbook(rows, venueSheet) {
  const used = rows.reduce((n, r, i) => (r.some(c => c !== '') ? i + 1 : n), 0);
  const sheet = (name, pos, data) => ({
    getName: () => name, getPosition: () => pos, getVisibility: () => 'Visible',
    getUsedRange: () => ({ getRowIndex: () => 0, getRowCount: () => used, getTexts: () => { throw new Error('read the whole used range'); } }),
    getRange: (addr) => { const m = /^A1:P(\d+)$/.exec(addr); assert.ok(m, 'unexpected range ' + addr); return { getTexts: () => data.slice(0, Number(m[1])).map(r => r.slice()), getRowIndex: () => 0, getRowCount: () => Number(m[1]) }; },
  });
  return { getWorksheets: () => [sheet('DO NOT DELETE', 1, []), sheet(venueSheet, 0, rows)] };
}

let passed = 0;
const check = (name, fn) => { fn(); passed++; console.log('ok', name); };
const plain = v => JSON.parse(JSON.stringify(v));

// ── 1. Same parsing in the Office Script and the OS ──
for (const [name, rows, venue] of [['WBC', wbcRows(), 'Whitfords Brewing Co'], ['Left Bank shape', lbRows, 'The Left Bank'], ['Ravenswood shape', ravRows, 'The Ravenswood']]) {
  check(`same parse: ${name}`, () => {
    const a = plain(script.parseBooklet(rows, venue)), b = plain(os.parseBooklet(rows, venue, { startRow: 1 }));
    const pick = r => [r.month, r.rowNumber ?? r.row, r.title, r.promotion, r.memberPrice, r.regularPrice, r.artworkProvided].join(' | ');
    assert.deepEqual(a.rows.map(pick), b.rows.map(pick));
    assert.deepEqual(a.notes, b.notes);
  });
}
check('same prices', () => {
  for (const p of ['$125+bf', '$11.50 / $16.50 / $47', 'FREE', 'Free Event', 'Min spend', '$23. 50', '10% discount', '$10 off', '15', '$130 (+BF) or $720(+BF) for 6', 'n/a', ''])
    assert.deepEqual(plain(script.priceNums(p)), plain(os.bkPriceNums(p)), p);
});

// ── 2. Layout rules ──
check('Left Bank years and repeated header', () => {
  const p = plain(script.parseBooklet(lbRows, 'The Left Bank'));
  assert.equal(p.rows[0].month, '2024-09');
  assert.equal(p.rows.find(r => r.title === 'August thing').month, '2025-08');
  assert.equal(p.rows.find(r => r.title === 'Melbourne Cup Cocktail Party').month, '2026-09');
  assert.equal(p.notes.length, 1);
  assert.match(p.notes[0], /repeats Sep 2026/);
  assert.equal(p.rows.find(r => r.month === '2026-10' && /Alumni/.test(r.title)).title, 'Lefty Alumni Sundowner');
  assert.equal(p.rows.find(r => /Mother/.test(r.title)).title, "Mother's Day");
  assert.equal(p.rows.find(r => /Sirloin/.test(r.title)).title, 'Enjoy 50% off our Sirloin Steak');
  assert.equal(p.rows.find(r => /XMAS/i.test(r.promotion)).title, 'Xmas Eve 2026');
});
check('Ravenswood: month row above the header row', () => {
  const p = plain(script.parseBooklet(ravRows, 'The Ravenswood'));
  assert.deepEqual(p.rows.map(r => r.month + ' ' + r.title), ['2024-09 Ribs night']);
});

// ── 3. The flow's run: create, log, and re-run without duplicates ──
const sp = (id, title, start, end, extra = {}) => ({ ID: id, Title: title, Venue: { Value: 'Whitfords Brewing Co' }, Start: start + 'T12:00:00Z', End: end + 'T12:00:00Z', WorkflowStage: { Value: 'Approved' }, Status: { Value: 'Active' }, LoadedRewards: true, LoadedBasePrice: 0, RegularPrice: 0, ...extra });
const osItems = [
  sp(1, 'Melbourne Cup Lunch', '2026-11-03', '2026-11-03', { LoadedBasePrice: 125, RegularPrice: 125, AppDescription: '<div>Join us for Melbourne Cup Lunch! Tickets $125 + BF.</div>', LongDescription: 'Melbourne Cup, 3 November, tickets $125+BF, food & bev pack', EventImageUrl: 'x' }),
  sp(2, 'BOM November: Feral Hop Hog', '2026-11-01', '2026-11-30', { LoadedBasePrice: 11, RegularPrice: 15, AppDescription: '$10 pints of our Beer of the Month for Loaded Rewards Members', LongDescription: 'Beer of the Month Feral Hop Hog' }),
  sp(3, 'Trivia Night', '2026-11-04', '2026-12-23', { LoadedRewards: false, AppDescription: 'Trivia is back!', LongDescription: 'Trivia Night every Wednesday', EventImageUrl: 'x' }),
  sp(4, 'Summer Sessions', '2026-11-20', '2026-12-20'),
  sp(5, 'Old thing', '2026-11-01', '2026-11-02', { WorkflowStage: { Value: 'Done' } }),
  sp(6, 'Plantagenet Wine of the Month', '2026-11-01', '2026-11-30', { LoadedBasePrice: 11.5, RegularPrice: 13, AppDescription: 'Enjoy our Wine of the Month', LongDescription: 'Wine of the Month - Plantagenet' }),
];
const run = (rows, items, log, gdrs = [], settings = []) => plain(script.main(workbook(rows, 'WBC'), 'Whitfords Brewing Co', JSON.stringify(items), JSON.stringify(log), JSON.stringify(gdrs), JSON.stringify(settings), '2026-11', 'https://os.example/index.html'));
// Simulate the flow writing the results, as Create item / Update item would.
function applyRun(r, items, log) {
  let id = 100;
  r.toCreate.forEach(c => items.push(sp(id++, c.title, c.monthStart, c.monthEnd, { LoadedBasePrice: Number(c.memberPriceNumber) || 0, RegularPrice: Number(c.regularPriceNumber) || 0, LongDescription: c.description, AppDescription: c.appDescription, BookletKey: c.bookletKey, WorkflowStage: { Value: 'Intake' } })));
  r.logToCreate.forEach(l => log.push({ ID: String(id++), ...Object.fromEntries(Object.entries({ DiffKey: l.diffKey, Kind: l.kind, Venue: l.venue, Month: l.month, Title: l.title, Field: l.field, BookletValue: l.bookletValue, OSValue: l.osValue, ActivityId: l.activityId, RowNumber: l.rowNumber, UpdateColumn: l.updateColumn, UpdateValue: l.updateValue, Status: { Value: 'Open' } })) }));
  r.logToUpdate.forEach(l => { const x = log.find(y => y.ID === l.id); x.BookletValue = l.bookletValue; x.OSValue = l.osValue; x.Status = { Value: 'Open' }; });
  r.logToResolve.forEach(l => { log.find(y => y.ID === l.id).Status = { Value: 'Resolved' }; });
}
const items = plain(osItems), log = [];
let r1;
check('first run: creates the missing rows from Nov 2026 on, logs the rest', () => {
  r1 = run(wbcRows(), items, log);
  assert.equal(r1.sheet, 'WBC');
  assert.deepEqual(r1.toCreate.map(c => c.month + ' ' + c.title), ['2026-11 $8 Pints of Guinness on Sundays for members', '2026-11 Platinum upgrade', '2026-12 Christmas Day Lunch', '2026-12 $9 Drop Bear']);
  const xmas = r1.toCreate.find(c => c.title === 'Christmas Day Lunch');
  assert.equal(xmas.memberPriceNumber, '150'); assert.equal(xmas.regularPriceNumber, '165');
  assert.equal(xmas.monthStart, '2026-12-01'); assert.equal(xmas.monthEnd, '2026-12-31');
  assert.equal(xmas.bookletKey, 'Whitfords Brewing Co|2026-12|christmas-day-lunch');
  assert.match(xmas.descriptionWithSource, /Source: Venue Activation Booklet \(WBC, Dec 2026, row \d+\)\. Artwork in the Loaded folder: Yes/);
  assert.equal(r1.toCreate.find(c => c.title === 'Platinum upgrade').memberPriceNumber, '');
  assert.deepEqual(r1.logToCreate.map(l => `${l.kind}: ${l.title}${l.field ? ' · ' + l.field : ''}${l.month ? ' · ' + l.month : ''}`).sort(), [
    'Different: Beer of the Month - Feral Hop Hog · Artwork · 2026-11',
    'Different: Beer of the Month - Feral Hop Hog · Member price · 2026-11',
    'Different: Trivia Night every Wednesday · Loaded Rewards · 2026-11',
    'In OS only: Summer Sessions · 2026-11',
    'In OS only: Summer Sessions · 2026-12',
  ]);
  const price = r1.logToCreate.find(l => l.field === 'Member price');
  assert.equal(price.updateColumn, 'LoadedBasePrice'); assert.equal(price.updateValue, '10'); assert.equal(price.activityId, '2');
  assert.equal(r1.matched, 4); // Melbourne Cup, BOM, WOM and Trivia
  assert.equal(r1.sendEmail, true);
  assert.equal(r1.emailSubject, 'WBC booklet: 4 new activities added to Submissions, 5 items to review');
  assert.match(r1.emailHtml, /panel=loaded&tab=booklets/);
  assert.ok(r1.rows.every(x => x.month >= '2026-11'));
});
check('second run, nothing changed: no new activities, no new log rows, no email', () => {
  applyRun(r1, items, log);
  const r2 = run(wbcRows(), items, log);
  assert.equal(r2.toCreate.length, 0);
  assert.equal(r2.logToCreate.length, 0);
  assert.equal(r2.logToUpdate.length, 0);
  assert.equal(r2.logToResolve.length, 0);
  assert.equal(r2.sendEmail, false);
});
check('booklet price changed: the log row is updated (reopened), still no duplicate', () => {
  const r3 = run(wbcRows('$9.50'), items, log);
  assert.equal(r3.toCreate.length, 0);
  assert.deepEqual(r3.logToUpdate.map(l => l.field + ' ' + l.bookletValue + ' ' + l.status), ['Member price $9.50 Open']);
  assert.equal(r3.sendEmail, true);
  applyRun(r3, items, log);
});
check('OS fixed: the difference resolves itself', () => {
  items.find(i => i.ID === 2).LoadedBasePrice = 9.5;
  const r4 = run(wbcRows('$9.50'), items, log);
  assert.deepEqual(r4.logToResolve.map(l => l.field), ['Member price']);
  assert.equal(r4.sendEmail, false);
});
check('a renamed OS title still blocks re-creation through its Booklet Key', () => {
  const it = items.find(i => i.BookletKey === 'Whitfords Brewing Co|2026-12|christmas-day-lunch');
  it.Title = 'Xmas Day — 3 courses';
  const r5 = run(wbcRows('$9.50'), items, log);
  assert.equal(r5.toCreate.length, 0);
});
check('empty sheet and missing header are reported, not thrown', () => {
  const r = plain(script.main(workbook([row('just a title')], 'WBC'), 'Whitfords Brewing Co', '[]', '[]', '[]', '[]', '2026-11', ''));
  assert.match(r.notes[0], /No PROMOTION header/);
  assert.equal(r.sendEmail, true); // the booklet note is new, so she hears about it once
});
// ── 4. Booklet ↔ GDR: the same promotion arriving both ways ends up on one activity ──
check('a GDR-created activity dated the month before is attached, not duplicated', () => {
  const items = plain(osItems).concat([
    // Flow A made this from a Jotform GDR: dated on the artwork delivery date in November, not Loaded.
    sp(20, 'Christmas Day Lunch', '2026-11-20', '2026-11-20', { JotformSubmissionId: '6012345678901234567', Description: 'GDR #6012345678901234567 Christmas tiles', LoadedRewards: false }),
    sp(21, 'Guinness promo', '2026-11-01', '2026-11-30'),
  ]);
  const gdrs = [
    { ID: 'g1', GdrNumber: '601', Title: 'Drop Bear tiles', Venue: { Value: 'Whitfords Brewing Co' }, Status: { Value: 'New' }, ExpectedDelivery: '2026-12-05' },
    { ID: 'g2', GdrNumber: '602', Title: 'Melbourne Cup artwork', Venue: { Value: 'Whitfords Brewing Co' }, Status: { Value: 'New' } },
    { ID: 'g3', GdrNumber: '603', Title: 'Melbourne Cup posters', Venue: { Value: 'Whitfords Brewing Co' }, Status: { Value: 'Linked' }, Activity: { Id: 1, Value: 'Melbourne Cup Lunch' } },
    { ID: 'g4', GdrNumber: '604', Title: 'Trivia', Venue: { Value: 'Whitfords Brewing Co' }, Status: { Value: 'Suggested' }, SuggestedActivity: { Id: 3, Value: 'Trivia Night' } },
  ];
  const r = run(wbcRows(), items, [], gdrs);
  // Christmas Day Lunch: attached to the GDR activity (stamped), so not created again; its differences are logged.
  assert.ok(!r.toCreate.some(c => c.title === 'Christmas Day Lunch'));
  assert.deepEqual(r.toStamp.find(t => t.activityId === '20'), { activityId: '20', activityTitle: 'Christmas Day Lunch', bookletKey: 'Whitfords Brewing Co|2026-12|christmas-day-lunch' });
  assert.ok(r.logToCreate.some(l => l.activityId === '20' && l.field === 'Loaded Rewards'));
  assert.ok(r.logToCreate.some(l => l.activityId === '20' && l.field === 'Member price'));
  // Guinness: only a weak match to "Guinness promo", so it's asked about, not created, and that activity isn't also "In OS only".
  const pm = r.logToCreate.find(l => l.kind === 'Possible match');
  assert.equal(pm.title, '$8 Pints of Guinness on Sundays for members');
  assert.equal(pm.activityId, '21');
  assert.equal(JSON.parse(pm.updateValue).bookletKey, 'Whitfords Brewing Co|2026-11|8-pints-of-guinness-on-sundays-for-members');
  assert.ok(!r.toCreate.some(c => /Guinness/.test(c.title)));
  assert.ok(!r.logToCreate.some(l => l.kind === 'In OS only' && l.activityId === '21'));
  // GDRs: suggested (never linked). The new Drop Bear activity gets GDR 601; Melbourne Cup's activity gets 602.
  assert.equal(r.toCreate.find(c => c.title === '$9 Drop Bear').gdrId, 'g1');
  assert.deepEqual(r.gdrSuggestions.map(g => g.gdrNumber + '→' + g.activityId), ['602→1']);
  assert.match(r.emailSubject, /2 GDRs suggested/);
  assert.match(r.emailHtml, /GDR #602 Melbourne Cup artwork → A-1 Melbourne Cup Lunch/);
  // The flow writes it all back; the next run repeats nothing.
  const log = [];
  r.toStamp.forEach(t => { items.find(i => String(i.ID) === t.activityId).BookletKey = t.bookletKey; });
  let id = 500;
  r.toCreate.forEach(c => items.push(sp(id++, c.title, c.monthStart, c.monthEnd, { BookletKey: c.bookletKey, LoadedBasePrice: Number(c.memberPriceNumber) || 0, RegularPrice: Number(c.regularPriceNumber) || 0, LongDescription: c.description, AppDescription: c.appDescription })));
  r.toCreate.filter(c => c.gdrId).forEach(c => { gdrs.find(g => g.ID === c.gdrId).SuggestedActivity = { Id: 500, Value: c.title }; });
  r.gdrSuggestions.forEach(g => { gdrs.find(x => x.ID === g.gdrId).SuggestedActivity = { Id: Number(g.activityId), Value: g.activityTitle }; });
  r.logToCreate.forEach(l => log.push({ ID: String(id++), DiffKey: l.diffKey, BookletValue: l.bookletValue, OSValue: l.osValue, Status: 'Open' }));
  const r2 = run(wbcRows(), items, log, gdrs);
  assert.deepEqual([r2.toCreate.length, r2.toStamp.length, r2.gdrSuggestions.length, r2.logToCreate.length, r2.logToUpdate.length, r2.sendEmail], [0, 0, 0, 0, 0, false]);
});
check('shared settings: stop words, word length and window come from OS Settings', () => {
  const settings = [{ Title: 'Match_StopWords', Value: '["lunch","christmas"]' }, { Title: 'Match_MinWordLength', Value: '4' }, { Title: 'Match_DateWindowDays', Value: '0' }];
  const items = plain(osItems).concat([sp(20, 'Christmas Day Lunch', '2026-11-20', '2026-11-20', { JotformSubmissionId: '1' })]);
  const r = run(wbcRows(), items, [], [], settings);
  assert.deepEqual(r.settings, { minWordLength: 4, stopWords: ['lunch', 'christmas'], dateWindowDays: 0 });
  // With no date window the November GDR activity is out of reach for December, so the row is created.
  assert.ok(r.toCreate.some(c => c.title === 'Christmas Day Lunch'));
  // The OS's live check reads the same settings the same way.
  os.BK_SETTINGS = os.bkParseSettings(settings.map(s => ({ Title: s.Title, Value: s.Value })));
  for (const t of ['Christmas Day Lunch at the Brewery', 'NYE 2026 party', 'BOM: Feral Hop Hog IPA', 'Trivia Quiz Night'])
    assert.deepEqual([...os.bkTokens(t)], plain(script.tokens(t)), t);
  os.BK_SETTINGS = os.bkParseSettings([]);
});
// ── 5. Job folders: the same name as the OS's Create folder button ──
check('Job Folder names match the OS button', () => {
  const grab = re => { const m = re.exec(html); assert.ok(m, 'not found: ' + re); return m[0]; };
  const btn = vm.createContext({});
  vm.runInContext([
    grab(/const VENUE_SHORT_CODES=\{[^}]*\};/), grab(/function sanitizeForFolderName\(str\)\{[\s\S]*?\n\}/), grab(/function suggestedJobFolderName\(ev\)\{[\s\S]*?\n\}/),
  ].join('\n').replace(/^const /gm, 'var '), btn);
  const cases = [['Whitfords Brewing Co', '2026-12-01', 'Oyster Sundays & Bubbles'], ['The Ravenswood', '2026-09-01', 'Footy "Finals": Big / Screen?'],
    ['Hotel Darwin', '2027-01-01', 'NYE…'], ['The Left Bank', '2026-05-01', 'Mother\'s Day.'], ['Loaded Rewards', '2026-11-01', 'Gift cards'], ['Somewhere Else', '2026-03-01', 'Thing']];
  for (const [venue, start, title] of cases)
    assert.equal(script.jobFolderName(venue, start, title), btn.suggestedJobFolderName({ venue, start, title }), title);
  assert.equal(script.jobFolderName('Whitfords Brewing Co', '2026-12-01', 'Oyster Sundays & Bubbles'), 'WBC_DEC26_OYSTER_SUNDAYS_&_BUBBLES');
  assert.equal(script.jobFolderName('The Ravenswood', '2026-09-01', 'x'), 'RAV_SEP26_X');
  assert.equal(script.jobFolderName('Somewhere Else', '2026-03-01', 'Thing'), 'MISC_MAR26_THING');
  const xmas = r1.toCreate.find(c => c.title === 'Christmas Day Lunch');
  assert.equal(xmas.jobFolderName, 'WBC_DEC26_CHRISTMAS_DAY_LUNCH');
  assert.equal(xmas.jobFolderUrl, 'https://marlingroupaus.sharepoint.com/sites/MarlinHospitalityMarketing/Shared%20Documents/00.%20Marketing%20OS%20Files/00.%20Marketing%20Activities/WBC_DEC26_CHRISTMAS_DAY_LUNCH');
  assert.match(xmas.folderNote, /WBC_DEC26_CHRISTMAS_DAY_LUNCH/);
});
check('a Job folder note the flow logged is left for Kim, not auto-resolved', () => {
  const log = [{ ID: '900', DiffKey: 'WBC|folder|christmas-day-lunch|2026-12', Kind: { Value: 'Job folder' }, BookletValue: 'x', OSValue: '', Status: { Value: 'Open' } }];
  const r = run(wbcRows(), plain(osItems), log);
  assert.ok(!r.logToResolve.some(l => l.id === '900'));
});
check('the guide has the same script as the file', () => {
  const doc = readFileSync(join(root, 'docs', 'BOOKLET_CHECK.md'), 'utf8');
  assert.ok(doc.includes(readFileSync(join(here, 'BookletToJson.ts'), 'utf8').trimEnd()), 'run: node scripts/booklet/build-doc.mjs');
});
console.log(`\n${passed} checks passed`);
