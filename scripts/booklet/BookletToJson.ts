// BookletToJson — Office Script for the Venue Activation Booklet check (docs/BOOKLET_CHECK.md).
//
// READ-ONLY: this script only reads the booklet. It never writes, formats or saves anything in it.
//
// Power Automate runs it with Excel Online (Business) → "Run script" and passes:
//   venue            e.g. "Whitfords Brewing Co" (as written in the OS)
//   osActivitiesJson the venue's Activities from SharePoint "Get items":  string(outputs('Get_items')?['body/value'])
//   checkLogJson     the venue's rows from the Booklet Check list:        string(outputs('Get_Booklet_Check_items')?['body/value'])
//   fromMonth        first month to act on, "yyyy-MM" (earlier months are only read, never created or logged)
//   osLink           the OS address, for the links in the summary email
//
// It returns ready-made lists, so the flow only loops and writes:
//   toCreate      booklet rows with no matching activity → Create item in Activities (stage Intake)
//   logToCreate   new differences / FYIs / booklet notes   → Create item in Booklet Check
//   logToUpdate   known ones whose values changed          → Update item in Booklet Check (reopened)
//   logToResolve  Open ones that no longer apply           → Update item in Booklet Check (Status Resolved)
//   sendEmail, emailSubject, emailHtml                      → one summary email, only when something is new
//
// The parsing and matching rules are the same as the OS's Booklet check view (index.html, "BOOKLET CHECK");
// scripts/booklet/test.mjs runs both on the same workbooks and checks they agree.

interface SpChoice { Value?: string; Url?: string; Description?: string; }
type SpField = string | number | boolean | SpChoice | null;
interface SpItem { [key: string]: SpField; }

interface BookletRow {
  venue: string; month: string; monthStart: string; monthEnd: string; rowNumber: number;
  promotion: string; title: string; description: string; appDescription: string;
  memberPrice: string; regularPrice: string; artwork: string; artworkProvided: string; bookletKey: string;
}
interface OsActivity {
  id: string; title: string; start: string; end: string; stage: string; status: string; loadedRewards: boolean;
  loadedBasePrice: number; regularPrice: number; appDescription: string; longDescription: string; description: string;
  hasArtwork: boolean; bookletKey: string;
}
interface Diff { field: string; booklet: string; os: string; updateColumn: string; updateValue: string; why: string; }
interface CreateItem {
  bookletKey: string; title: string; venue: string; month: string; monthStart: string; monthEnd: string; rowNumber: number;
  promotion: string; description: string; appDescription: string; memberPriceText: string; regularPriceText: string;
  memberPriceNumber: string; regularPriceNumber: string; artworkProvided: string;
  activityType: string; activityGroup: string; activitySubtype: string; sourceNote: string; descriptionWithSource: string;
}
interface LogItem {
  id: string; diffKey: string; kind: string; venue: string; month: string; title: string; field: string;
  bookletValue: string; osValue: string; activityId: string; rowNumber: string; updateColumn: string; updateValue: string; status: string;
}
interface BookletResult {
  venue: string; sheet: string; fromMonth: string; rowsRead: number; months: string[]; notes: string[];
  rows: BookletRow[]; toCreate: CreateItem[]; logToCreate: LogItem[]; logToUpdate: LogItem[]; logToResolve: LogItem[];
  matched: number; sendEmail: boolean; emailSubject: string; emailHtml: string;
}

const MAX_ROWS = 4000;
const LAST_COL = "P";
const VENUE_CODES: { [venue: string]: string } = {
  "Whitfords Brewing Co": "WBC", "The Ravenswood": "Ravenswood", "Hotel Darwin": "Hotel Darwin", "The Left Bank": "Left Bank"
};

function main(workbook: ExcelScript.Workbook, venue: string, osActivitiesJson: string, checkLogJson: string, fromMonth: string, osLink: string): BookletResult {
  // 1. The venue sheet: the first visible sheet that isn't "DO NOT DELETE".
  const sheets = workbook.getWorksheets()
    .filter(s => !/do\s*not\s*delete/i.test(s.getName()) && s.getVisibility() === ExcelScript.SheetVisibility.visible)
    .sort((a, b) => a.getPosition() - b.getPosition());
  const code = VENUE_CODES[venue] || venue;
  const fm = /^\d{4}-\d{2}$/.test(fromMonth || "") ? fromMonth : thisMonth();
  if (!sheets.length) return emptyResult(venue, fm, ["No venue sheet found in the workbook (only \"DO NOT DELETE\")."]);
  const sheet = sheets[0];
  // 2. Read only columns A–P of the used rows, as displayed text ("Aug-24" stays "Aug-24").
  //    The used range can run thousands of columns wide because of stray formatting.
  const used = sheet.getUsedRange(true);
  if (!used) return emptyResult(venue, fm, ["The venue sheet is empty."]);
  const lastRow = Math.min(MAX_ROWS, used.getRowIndex() + used.getRowCount());
  const texts = sheet.getRange(`A1:${LAST_COL}${lastRow}`).getTexts();
  const parsed = parseBooklet(texts, venue);

  // 3. Compare with the OS, from fromMonth onwards.
  const os = parseOsActivities(osActivitiesJson);
  const log = parseLog(checkLogJson);
  const months = uniq(parsed.rows.map(r => r.month)).sort();
  const actMonths = months.filter(m => m >= fm);
  const toCreate: CreateItem[] = [];
  const wanted: LogItem[] = [];
  let matched = 0;
  actMonths.forEach(month => {
    const rows = parsed.rows.filter(r => r.month === month);
    const range = monthRange(month);
    const evs = os.filter(e => e.start && e.start <= range.end && (e.end || e.start) >= range.start && !isArchived(e));
    const pairs: { ri: number; ei: number; s: number }[] = [];
    rows.forEach((r, ri) => evs.forEach((e, ei) => {
      const s = e.bookletKey && e.bookletKey === r.bookletKey ? 2 : score(r, e);
      if (s >= MATCH_MIN) pairs.push({ ri, ei, s });
    }));
    pairs.sort((x, y) => y.s - x.s);
    const rUsed: boolean[] = [], eUsed: boolean[] = [];
    pairs.forEach(p => {
      if (rUsed[p.ri] || eUsed[p.ei]) return;
      rUsed[p.ri] = true; eUsed[p.ei] = true; matched++;
      const r = rows[p.ri], e = evs[p.ei];
      diffs(r, e).forEach(d => wanted.push(logItem(`${code}|${month}|${slug(r.title)}|${d.field}`, "Different", venue, month, r.title, d.field, d.booklet, d.os, e.id, String(r.rowNumber), d.updateColumn, d.updateValue)));
    });
    rows.forEach((r, i) => {
      if (rUsed[i]) return;
      // A booklet key on any OS activity (another month, archived) means it was already created once: don't recreate.
      if (os.some(e => e.bookletKey && e.bookletKey === r.bookletKey)) return;
      toCreate.push(createItem(r, code));
    });
    evs.forEach((e, i) => {
      if (!eUsed[i] && e.loadedRewards) wanted.push(logItem(`${code}|${month}|os|${e.id}`, "In OS only", venue, month, e.title, "", "Not in the booklet", e.title, e.id, "", "", ""));
    });
  });
  parsed.notes.forEach(n => wanted.push(logItem(`${code}|note|${slug(n).slice(0, 80)}`, "Booklet note", venue, "", "Booklet layout", "", n, "", "", "", "", "")));

  // 4. Against the Booklet Check list: new, changed (reopened) and no longer applying.
  const byKey: { [key: string]: LogItem } = {};
  log.forEach(l => { byKey[l.diffKey] = l; });
  const wantedKeys: { [key: string]: boolean } = {};
  const logToCreate: LogItem[] = [], logToUpdate: LogItem[] = [], logToResolve: LogItem[] = [];
  wanted.forEach(w => {
    if (wantedKeys[w.diffKey]) return;
    wantedKeys[w.diffKey] = true;
    const have = byKey[w.diffKey];
    if (!have) { logToCreate.push(w); return; }
    if (have.bookletValue !== w.bookletValue || have.osValue !== w.osValue) logToUpdate.push({ ...w, id: have.id, status: "Open" });
  });
  log.forEach(l => { if (l.status === "Open" && !wantedKeys[l.diffKey]) logToResolve.push({ ...l, status: "Resolved" }); });

  const reopened = logToUpdate.length;
  const sendEmail = toCreate.length + logToCreate.length + reopened > 0;
  const subjectParts = [
    toCreate.length ? `${toCreate.length} new ${toCreate.length === 1 ? "activity" : "activities"} added to Submissions` : "",
    logToCreate.length + reopened ? `${logToCreate.length + reopened} ${logToCreate.length + reopened === 1 ? "item" : "items"} to review` : ""
  ].filter(Boolean);
  return {
    venue, sheet: sheet.getName(), fromMonth: fm, rowsRead: parsed.rows.length, months, notes: parsed.notes,
    rows: parsed.rows.filter(r => r.month >= fm), toCreate, logToCreate, logToUpdate, logToResolve, matched,
    sendEmail, emailSubject: `${code} booklet: ${subjectParts.join(", ") || "no changes"}`,
    emailHtml: emailHtml(code, toCreate, logToCreate.concat(logToUpdate), osLink)
  };
}

// ── Parsing (same rules as index.html parseBooklet) ──
const MONTH_NAMES = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
interface Header { m: number; y: number; hasYear: boolean; i: number; label: string; key: string; }

function monthHeader(text: string): { m: number; y: number; hasYear: boolean } | null {
  const t = String(text || "").trim().toLowerCase().replace(/\s+/g, " ");
  if (!t) return null;
  let m = t.match(/^([a-z]+)\.?[\s\-\/']*(\d{2}|\d{4})?$/);
  if (m) {
    const word = m[1];
    const i = MONTH_NAMES.findIndex(n => word.length >= 3 && (n.indexOf(word) === 0 || (word === "sept" && n === "september")));
    if (i < 0) return null;
    if (!m[2]) return { m: i, y: 0, hasYear: false };
    return { m: i, y: m[2].length === 2 ? 2000 + Number(m[2]) : Number(m[2]), hasYear: true };
  }
  m = t.match(/^\d{1,2}\/(\d{1,2})\/(\d{2}|\d{4})$/);
  if (m) {
    const mi = Number(m[1]) - 1;
    if (mi < 0 || mi > 11) return null;
    return { m: mi, y: m[2].length === 2 ? 2000 + Number(m[2]) : Number(m[2]), hasYear: true };
  }
  return null;
}
// Headers without a year ("AUGUST") take it from their neighbours: forwards from the first header with
// a year, backwards before it. With none at all, the last header is placed no later than six months ahead.
function assignYears(headers: Header[]): void {
  if (!headers.length) return;
  let k = headers.findIndex(h => h.hasYear);
  if (k < 0) {
    const now = new Date();
    const limit = now.getFullYear() * 12 + now.getMonth() + 6;
    const last = headers[headers.length - 1];
    let y = now.getFullYear() + 1;
    while (y * 12 + last.m > limit) y--;
    last.y = y; last.hasYear = true; k = headers.length - 1;
  }
  for (let j = k + 1; j < headers.length; j++) { const h = headers[j], p = headers[j - 1]; if (!h.hasYear) { h.y = p.y + (h.m < p.m ? 1 : 0); h.hasYear = true; } }
  for (let j = k - 1; j >= 0; j--) { const h = headers[j], n = headers[j + 1]; if (!h.hasYear) { h.y = n.y - (h.m > n.m ? 1 : 0); h.hasYear = true; } }
}
const COLS: [string, RegExp][] = [["promotion", /^promotion/], ["appDescription", /^app\s*desc/], ["description", /^desc/], ["memberPrice", /^member\s*price/], ["regularPrice", /^regular\s*price|^rrp/], ["artwork", /^artwork/]];

function parseBooklet(rows: string[][], venue: string): { rows: BookletRow[]; notes: string[] } {
  const clean = (v: string | number | boolean) => String(v === null || v === undefined ? "" : v).replace(/ /g, " ").trim();
  const notes: string[] = [];
  const hi = rows.findIndex(r => (r || []).some(c => /^promotion\b/i.test(clean(c))));
  if (hi < 0) return { rows: [], notes: ["No PROMOTION header row found, so the sheet layout has changed. Nothing was compared."] };
  const col: { [k: string]: number } = {};
  (rows[hi] || []).forEach((c, i) => {
    const t = clean(c).toLowerCase();
    const hit = COLS.find(([k, re]) => col[k] === undefined && re.test(t));
    if (hit) col[hit[0]] = i;
  });
  const get = (r: string[], k: string) => col[k] === undefined ? "" : clean((r || [])[col[k]]);
  const dataCols = ["description", "appDescription", "memberPrice", "regularPrice", "artwork"];
  const headers: Header[] = [];
  rows.forEach((r, i) => {
    if (i === hi) return;
    const first = get(r, "promotion") || clean((r || []).find(c => clean(c) !== "") || "");
    if (!first || dataCols.some(k => get(r, k) !== "")) return;
    const h = monthHeader(first);
    if (h) headers.push({ m: h.m, y: h.y, hasYear: h.hasYear, i, label: first, key: "" });
  });
  assignYears(headers);
  const seen: { [key: string]: Header } = {};
  headers.forEach(h => {
    h.key = `${h.y}-${pad(h.m + 1)}`;
    if (seen[h.key]) notes.push(`"${h.label}" (row ${h.i + 1}) repeats ${monthLabel(h.key)} from row ${seen[h.key].i + 1}. Rows under it are counted in ${monthLabel(h.key)}: check the header.`);
    else seen[h.key] = h;
  });
  for (let j = 1; j < headers.length; j++) if (headers[j].key < headers[j - 1].key) notes.push(`"${headers[j].label}" (row ${headers[j].i + 1}) comes after ${monthLabel(headers[j - 1].key)}, so the months are out of order there.`);
  const out: BookletRow[] = [];
  let hp = -1, orphans = 0;
  rows.forEach((r, i) => {
    while (hp + 1 < headers.length && headers[hp + 1].i <= i) hp++;
    if (i === hi || (hp >= 0 && headers[hp].i === i)) return;
    const promotion = get(r, "promotion"), description = get(r, "description"), appDescription = get(r, "appDescription");
    if (!promotion && !description && !appDescription) return;
    if (/^example\b/i.test(promotion)) return;
    if (hp < 0) { orphans++; return; }
    const month = headers[hp].key, range = monthRange(month);
    const artwork = get(r, "artwork");
    const title = bookletTitle(promotion, description, appDescription);
    out.push({
      venue, month, monthStart: range.start, monthEnd: range.end, rowNumber: i + 1, promotion, title, description, appDescription,
      memberPrice: get(r, "memberPrice"), regularPrice: get(r, "regularPrice"), artwork, artworkProvided: artworkFlag(artwork),
      bookletKey: `${venue}|${month}|${slug(title)}`.slice(0, 250)
    });
  });
  if (orphans) notes.push(`${orphans} row${orphans === 1 ? "" : "s"} above the first month header ${orphans === 1 ? "was" : "were"} skipped.`);
  return { rows: out, notes };
}
function artworkFlag(v: string): string {
  const t = String(v || "").trim().toLowerCase();
  if (!t) return "";
  if (/^y(es)?\b/.test(t)) return "Yes";
  if (/^(no|not)\b/.test(t)) return "No";
  if (/^n\/?a$/.test(t)) return "N/A";
  return "";
}
// PROMOTION is often just a category ("Event", "BOM", "Winter Special from 18th May"); the name is then in DESCRIPTION.
const GENERIC = "event events promo promos promotion promotions bom wom food drink drinks special specials loaded deal deals group function functions offer offers giveaway competition sponsorship day winter summer spring autumn happy hour hours from the of month beer wine cocktail member members only and new".split(" ");
function isGeneric(s: string): boolean {
  const w = String(s || "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).filter(x => x !== "");
  return !w.length || w.every(x => GENERIC.indexOf(x) >= 0 || MONTH_NAMES.some(n => n.indexOf(x) === 0 && x.length >= 3) || /^\d+(st|nd|rd|th)?$/.test(x));
}
// Notes to the Loaded team at the start of a cell, and links, aren't part of the name.
function stripInstruction(text: string): string {
  let t = String(text || "").trim();
  t = t.replace(/^add (the )?(event )?to (the )?app\b.*?\bplease\b\s*[-–:]?\s*/i, "").replace(/^add (the )?(event )?to (the )?app\b[^-–:]*[-–:]\s*/i, "");
  if (/^only to be displayed\b/i.test(t)) t = t.replace(/^(?:[^a-z\s]+\s+)+/, "").replace(/^in their app\s*/i, "");
  t = t.replace(/^please\s+(could\s+you\s+)?(upload|add)(\s+(this|it|to\s+the\s+app))*(\s+(asap|early|now))*\s*[-–:]?\s*/i, "");
  return t.replace(/\s*[-–]?\s*https?:\/\/\S+/g, "").trim();
}
function bookletTitle(promotion: string, description: string, appDescription: string): string {
  let t = isGeneric(promotion) ? (description || appDescription || promotion) : promotion;
  // A long note typed into PROMOTION ("XMAS EVE 2026 the event has just been launched, so…") with a short name in DESCRIPTION.
  const p = stripInstruction(promotion), d = stripInstruction(description);
  if (!isGeneric(promotion) && p.length > 45 && d && d.length < p.length && d.length <= 60) t = description;
  t = stripInstruction(t).split(/\n|;|\.\s|\s[-–]\s*please\b/i)[0].trim();
  if (t.length > 70) t = t.slice(0, 70).replace(/\s+\S*$/, "") + "…";
  return t || promotion || "Untitled";
}
// "$10.00" → [10]; "$11.50 / $16.50 / $47" → [11.5,16.5,47]; "FREE" → [0]; "Min spend", "TBC", "$10 off", "10%" → [].
function priceNums(v: string): number[] {
  const t = String(v || "").toLowerCase().replace(/(\d)\.\s+(\d)/g, "$1.$2");
  if (!t.trim() || /%|\boff\b/.test(t)) return [];
  if (/^\s*free\b/.test(t)) return [0];
  const re = /\$/.test(t) ? /\$\s*(\d+(?:\.\d+)?)/g : /(\d+(?:\.\d+)?)/g;
  const out: number[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(t)) !== null) { const n = Number(m[1]); if (isFinite(n)) out.push(n); }
  return out;
}

// ── Matching (same rules as index.html bkScore / bkDiffs) ──
const STOP = "the a an of for and with on in at to our your my we us join enjoy members member loaded rewards month this every all is are be from by per pint pints only plus get grab it its".split(" ");
const SYN: { [w: string]: string } = { bom: "beer", wom: "wine", parmy: "parma", parmi: "parma", parmigiana: "parma", xmas: "christmas", nye: "new year" };
const MATCH_MIN = 0.6;
function tokens(s: string): string[] {
  const out: string[] = [];
  String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).forEach(w => {
    if (!w || STOP.indexOf(w) >= 0 || /^\d/.test(w) || w.length < 2) return;
    (SYN[w] || w).split(" ").forEach(x => { const y = x.length > 3 ? x.replace(/s$/, "") : x; if (out.indexOf(y) < 0) out.push(y); });
  });
  return out;
}
function score(r: BookletRow, e: OsActivity): number {
  const a = tokens(r.title), b = tokens(e.title);
  if (!a.length || !b.length) return 0;
  const n = a.filter(x => b.indexOf(x) >= 0).length;
  if (!n) return 0;
  let s = n / Math.min(a.length, b.length);
  if (s < 0.6) {
    const d = tokens(`${r.promotion} ${r.description}`);
    const m = b.filter(x => d.indexOf(x) >= 0).length;
    s = Math.max(s, 0.9 * m / b.length);
  }
  return s;
}
function normText(s: string): string { return String(s || "").toLowerCase().replace(/[^a-z0-9$]+/g, " ").trim(); }
function similar(a: string, b: string): boolean {
  const x = normText(a), y = normText(b);
  if (!x || !y) return false;
  if (x === y || x.indexOf(y) >= 0 || y.indexOf(x) >= 0) return true;
  const A = tokens(a), B = tokens(b);
  if (!A.length || !B.length) return false;
  return A.filter(t => B.indexOf(t) >= 0).length / Math.max(A.length, B.length) >= 0.5;
}
function money(n: number): string { return n ? `$${n.toFixed(2)}` : "none"; }
function diffs(r: BookletRow, e: OsActivity): Diff[] {
  const d: Diff[] = [];
  const price = (field: string, text: string, osVal: number, column: string) => {
    const nums = priceNums(text);
    if (!nums.length) return;
    if (osVal && nums.some(n => Math.abs(n - osVal) < 0.005)) return;
    if (!osVal && nums.indexOf(0) >= 0) return;
    d.push({ field, booklet: text, os: money(osVal), updateColumn: nums.length === 1 ? column : "", updateValue: nums.length === 1 ? String(nums[0]) : "", why: nums.length === 1 ? "" : "Several prices in the booklet, so update this one by hand." });
  };
  price("Member price", r.memberPrice, e.loadedBasePrice, "LoadedBasePrice");
  price("Regular price", r.regularPrice, e.regularPrice, "RegularPrice");
  if (r.appDescription && !similar(r.appDescription, e.appDescription)) d.push({ field: "App description", booklet: r.appDescription, os: e.appDescription || "none", updateColumn: "AppDescription", updateValue: r.appDescription, why: "" });
  const osDesc = e.longDescription || e.description || "";
  if (r.description && !similar(r.description, osDesc)) d.push({ field: "Description", booklet: r.description, os: osDesc || "none", updateColumn: "LongDescription", updateValue: r.description, why: "" });
  if (!e.loadedRewards) d.push({ field: "Loaded Rewards", booklet: "In the Loaded booklet", os: "Not marked Loaded Rewards", updateColumn: "LoadedRewards", updateValue: "true", why: "" });
  // Activities the flow created from the booklet carry the artwork note in their source line, so they are not flagged again.
  if (r.artworkProvided === "Yes" && !e.hasArtwork && !e.bookletKey) d.push({ field: "Artwork", booklet: `Provided in the Loaded folder (${r.artwork})`, os: "No artwork on the activity", updateColumn: "", updateValue: "", why: "Add the artwork on the activity itself." });
  return d;
}
function activityShape(r: BookletRow): { type: string; group: string; subtype: string } {
  const t = `${r.promotion} ${r.title}`.toLowerCase();
  if (/\bbom\b|beer of the month/.test(t)) return { type: "Promotion / Offer", group: "Food & Beverage", subtype: "Beer of the Month" };
  if (/\bwom\b|wine of the month/.test(t)) return { type: "Promotion / Offer", group: "Food & Beverage", subtype: "Wine of the Month" };
  if (/\bevent|club\b|night|party|ticket|trivia|cup\b|eve\b|kids/.test(t)) return { type: "Event", group: "Events & Entertainment", subtype: /ticket|\+\s*bf/i.test(`${r.description} ${r.memberPrice}`) ? "Ticketed Event" : "Free Event" };
  if (/happy hour/.test(t)) return { type: "Promotion / Offer", group: "Promotions & Offers", subtype: "Happy Hour" };
  return { type: "Promotion / Offer", group: "Promotions & Offers", subtype: "Member Exclusive" };
}
function createItem(r: BookletRow, code: string): CreateItem {
  const shape = activityShape(r);
  const mp = priceNums(r.memberPrice), rp = priceNums(r.regularPrice);
  const sourceNote = `Source: Venue Activation Booklet (${code}, ${monthLabel(r.month)}, row ${r.rowNumber})${r.artwork ? `. Artwork in the Loaded folder: ${r.artwork}` : ""}`;
  return {
    bookletKey: r.bookletKey, title: r.title, venue: r.venue, month: r.month, monthStart: r.monthStart, monthEnd: r.monthEnd, rowNumber: r.rowNumber,
    promotion: r.promotion, description: r.description, appDescription: r.appDescription,
    memberPriceText: r.memberPrice, regularPriceText: r.regularPrice,
    memberPriceNumber: mp.length === 1 ? String(mp[0]) : "", regularPriceNumber: rp.length === 1 ? String(rp[0]) : "",
    artworkProvided: r.artworkProvided, activityType: shape.type, activityGroup: shape.group, activitySubtype: shape.subtype,
    sourceNote, descriptionWithSource: [r.description, (mp.length > 1 || rp.length > 1) ? `Prices in the booklet: member ${r.memberPrice || "—"}, regular ${r.regularPrice || "—"}` : "", sourceNote].filter(Boolean).join("\n\n")
  };
}
function logItem(diffKey: string, kind: string, venue: string, month: string, title: string, field: string, bookletValue: string, osValue: string, activityId: string, rowNumber: string, updateColumn: string, updateValue: string): LogItem {
  return { id: "", diffKey: diffKey.slice(0, 250), kind, venue, month, title, field, bookletValue, osValue, activityId, rowNumber, updateColumn, updateValue, status: "Open" };
}

// ── Reading what the flow passes in ──
function fieldText(v: SpField): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "object") return String(v.Value || v.Url || "");
  return String(v);
}
function fieldNum(v: SpField): number { const n = Number(fieldText(v)); return isFinite(n) ? n : 0; }
function fieldBool(v: SpField): boolean { const t = fieldText(v).toLowerCase(); return t === "true" || t === "yes" || t === "1"; }
function stripHtml(s: string): string { return s.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim(); }
function parseOsActivities(json: string): OsActivity[] {
  let items: SpItem[] = [];
  try { items = JSON.parse(json || "[]") as SpItem[]; } catch (e) { items = []; }
  return (items || []).map(f => ({
    id: fieldText(f["ID"] || f["Id"] || f["id"]), title: fieldText(f["Title"]),
    start: fieldText(f["Start"]).slice(0, 10), end: fieldText(f["End"]).slice(0, 10),
    stage: fieldText(f["WorkflowStage"]), status: fieldText(f["Status"]), loadedRewards: fieldBool(f["LoadedRewards"]),
    loadedBasePrice: fieldNum(f["LoadedBasePrice"]), regularPrice: fieldNum(f["RegularPrice"]),
    appDescription: stripHtml(fieldText(f["AppDescription"])), longDescription: stripHtml(fieldText(f["LongDescription"])),
    description: stripHtml(fieldText(f["Description"])),
    hasArtwork: !!(fieldText(f["EventImageUrl"]) || fieldText(f["Artwork_x0020_File"]) || fieldText(f["ArtworkFile"])),
    bookletKey: fieldText(f["BookletKey"])
  }));
}
function parseLog(json: string): LogItem[] {
  let items: SpItem[] = [];
  try { items = JSON.parse(json || "[]") as SpItem[]; } catch (e) { items = []; }
  return (items || []).map(f => ({
    id: fieldText(f["ID"] || f["Id"] || f["id"]), diffKey: fieldText(f["DiffKey"]), kind: fieldText(f["Kind"]), venue: fieldText(f["Venue"]),
    month: fieldText(f["Month"]), title: fieldText(f["Title"]), field: fieldText(f["Field"]), bookletValue: fieldText(f["BookletValue"]),
    osValue: fieldText(f["OSValue"]), activityId: fieldText(f["ActivityId"]), rowNumber: fieldText(f["RowNumber"]),
    updateColumn: fieldText(f["UpdateColumn"]), updateValue: fieldText(f["UpdateValue"]), status: fieldText(f["Status"]) || "Open"
  }));
}
function isArchived(e: OsActivity): boolean {
  return ["Cancelled", "Archive", "Archived"].indexOf(e.status) >= 0 || ["Done", "Cancelled"].indexOf(e.stage) >= 0;
}

// ── Small helpers ──
function pad(n: number): string { return (n < 10 ? "0" : "") + n; }
function thisMonth(): string { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; }
function monthRange(key: string): { start: string; end: string } {
  const y = Number(key.slice(0, 4)), m = Number(key.slice(5, 7));
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { start: `${key}-01`, end: `${key}-${pad(last)}` };
}
function monthLabel(key: string): string {
  const y = Number(key.slice(0, 4)), m = Number(key.slice(5, 7));
  return `${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m - 1]} ${y}`;
}
function slug(s: string): string { return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 120); }
function uniq(a: string[]): string[] { return a.filter((x, i) => a.indexOf(x) === i); }
function esc(s: string): string { return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
function emptyResult(venue: string, fromMonth: string, notes: string[]): BookletResult {
  return { venue, sheet: "", fromMonth, rowsRead: 0, months: [], notes, rows: [], toCreate: [], logToCreate: [], logToUpdate: [], logToResolve: [], matched: 0, sendEmail: false, emailSubject: "", emailHtml: "" };
}
function emailHtml(code: string, created: CreateItem[], review: LogItem[], osLink: string): string {
  const link = osLink ? `${osLink}${osLink.indexOf("?") >= 0 ? "&" : "?"}panel=loaded&tab=booklets` : "";
  const li = (s: string) => `<li>${s}</li>`;
  return [
    `<p>The ${esc(code)} Venue Activation Booklet was checked against the OS.</p>`,
    created.length ? `<p><strong>${created.length} new ${created.length === 1 ? "activity" : "activities"} added to Submissions</strong> (stage Intake, tagged "From booklet"):</p><ul>${created.map(c => li(`${esc(c.title)} · ${monthLabel(c.month)} · row ${c.rowNumber}`)).join("")}</ul>` : "",
    review.length ? `<p><strong>${review.length} ${review.length === 1 ? "item" : "items"} to review</strong> (nothing in the OS was changed):</p><ul>${review.map(r => li(`${esc(r.kind)}: ${esc(r.title)}${r.field ? " · " + esc(r.field) : ""}${r.month ? " · " + monthLabel(r.month) : ""}`)).join("")}</ul>` : "",
    link ? `<p><a href="${link}">Open Booklet check in the OS</a></p>` : "",
    `<p style="color:#666">The booklet itself is never changed.</p>`
  ].join("");
}
