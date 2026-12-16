// tools-jewish.js — clean-room Jewish calendar / zmanim engine (vanilla ES module).
//
// Implemented from first principles: the fixed Hebrew calendar arithmetic
// (19-year cycle, mean lunation of 29d 12h 793 parts, the four postponement
// rules encoded in the elapsed-days/delay formulae), NOAA-style solar
// equations, and standard opinion definitions for zmanim. No code or data
// tables were copied from Hebcal, jcal-zmanim or any other GPL source;
// reference values were used only as test oracles (see
// tests/jewish-engine.test.mjs).
//
// MONTH NUMBERING (important, read before using):
//   Months are numbered from Nisan, the traditional arithmetic convention:
//     1 Nisan   2 Iyar    3 Sivan   4 Tammuz  5 Av      6 Elul
//     7 Tishrei 8 Cheshvan 9 Kislev 10 Tevet 11 Shevat
//    12 Adar (in a leap year: Adar I)     13 Adar II (leap years only)
//   So a Hebrew year *begins* at month 7 (Tishrei) and runs
//   7,8,9,10,11,12,(13),1,2,3,4,5,6. Use monthName(year, month) for the
//   correct display name (it resolves Adar / Adar I / Adar II).
//
// DATE INPUTS: functions taking a Gregorian date accept
//   {year, month, day}, {y, m, d}, a JS Date (its UTC calendar date), or an
//   ISO 'YYYY-MM-DD' string. Hebrew dates are {year, month, day} with the
//   month numbering above. All functions are pure; there are no imports and
//   no network requests. Times returned are JS Date objects (UTC instants);
//   format them in the location's IANA timezone for display.
//
// ACCURACY / DISCLAIMER: solar times use the NOAA solar equations at sea
// level unless an elevation is supplied; expect agreement with printed
// luachim to roughly a minute. Zmanim are labelled with the opinion used.
// These are approximations — verify lema'aseh with a local authority.

/* ------------------------------------------------------------------ cities */

// Hand-written small city list. candleMinutes: customary minutes before
// sunset for candle-lighting (Jerusalem 40, Tel Aviv 22, most places 18).
export const CITIES = [
  { id: 'london', name: 'London', lat: 51.5074, lon: -0.1278, tz: 'Europe/London', elevation: 11, candleMinutes: 18 },
  { id: 'manchester', name: 'Manchester', lat: 53.4808, lon: -2.2426, tz: 'Europe/London', elevation: 38, candleMinutes: 18 },
  { id: 'gateshead', name: 'Gateshead', lat: 54.9527, lon: -1.6019, tz: 'Europe/London', elevation: 30, candleMinutes: 18 },
  { id: 'jerusalem', name: 'Jerusalem', lat: 31.7767, lon: 35.2345, tz: 'Asia/Jerusalem', elevation: 754, candleMinutes: 40 },
  { id: 'tel-aviv', name: 'Tel Aviv', lat: 32.0853, lon: 34.7818, tz: 'Asia/Jerusalem', elevation: 5, candleMinutes: 22 },
  { id: 'new-york', name: 'New York', lat: 40.7128, lon: -74.0060, tz: 'America/New_York', elevation: 10, candleMinutes: 18 },
  { id: 'lakewood', name: 'Lakewood', lat: 40.0960, lon: -74.2174, tz: 'America/New_York', elevation: 9, candleMinutes: 18 },
  { id: 'los-angeles', name: 'Los Angeles', lat: 34.0522, lon: -118.2437, tz: 'America/Los_Angeles', elevation: 93, candleMinutes: 18 },
  { id: 'antwerp', name: 'Antwerp', lat: 51.2194, lon: 4.4025, tz: 'Europe/Brussels', elevation: 7, candleMinutes: 18 },
  { id: 'zurich', name: 'Zurich', lat: 47.3769, lon: 8.5417, tz: 'Europe/Zurich', elevation: 408, candleMinutes: 18 },
  { id: 'melbourne', name: 'Melbourne', lat: -37.8136, lon: 144.9631, tz: 'Australia/Melbourne', elevation: 31, candleMinutes: 18 },
  { id: 'johannesburg', name: 'Johannesburg', lat: -26.2041, lon: 28.0473, tz: 'Africa/Johannesburg', elevation: 1753, candleMinutes: 18 },
];

/* ------------------------------------------------------- Hebrew calendar */

// Rata Die number of 1 Tishrei, year 1 (RD 1 = 1 Jan, year 1, a Monday).
const HEBREW_EPOCH_RD = -1373427;

export const HEBREW_MONTHS = [
  { month: 1, name: 'Nisan', hebrew: 'ניסן' },
  { month: 2, name: 'Iyar', hebrew: 'אייר' },
  { month: 3, name: 'Sivan', hebrew: 'סיון' },
  { month: 4, name: "Tammuz", hebrew: 'תמוז' },
  { month: 5, name: 'Av', hebrew: 'אב' },
  { month: 6, name: 'Elul', hebrew: 'אלול' },
  { month: 7, name: 'Tishrei', hebrew: 'תשרי' },
  { month: 8, name: 'Cheshvan', hebrew: 'חשון' },
  { month: 9, name: 'Kislev', hebrew: 'כסלו' },
  { month: 10, name: 'Tevet', hebrew: 'טבת' },
  { month: 11, name: 'Shevat', hebrew: 'שבט' },
  { month: 12, name: 'Adar', hebrew: 'אדר' }, // Adar I in a leap year
  { month: 13, name: 'Adar II', hebrew: 'אדר ב׳' }, // leap years only
];

// Order in which months occur within a Hebrew year (starting at Tishrei).
function monthOrder(year) {
  const order = [7, 8, 9, 10, 11, 12];
  if (isHebrewLeapYear(year)) order.push(13);
  order.push(1, 2, 3, 4, 5, 6);
  return order;
}

export function isHebrewLeapYear(year) {
  // Leap years are years 3, 6, 8, 11, 14, 17, 19 of the 19-year cycle.
  return ((7 * year + 1) % 19) < 7;
}

// Days from the epoch to the molad-based start of `year`, before the
// new-year delay. The constants encode the mean lunation:
// 29 days, 12 hours, 793 parts (1 hour = 1080 parts, 1 day = 25920 parts);
// 13753 = parts beyond 29 days in one lunation, 12084 = the epoch molad
// offset (molad tohu: day 2, 5h 204p). The weekday adjustment below is the
// "lo ADU Rosh" postponement (Rosh Hashanah never Sun/Wed/Fri) folded into
// the elapsed-days count.
function hebrewElapsedDays(year) {
  const months = Math.floor((235 * year - 234) / 19);
  const parts = 12084 + 13753 * months;
  let day = 29 * months + Math.floor(parts / 25920);
  if ((3 * (day + 1)) % 7 < 3) day += 1;
  return day;
}

// Remaining postponements (molad zaken / GaTaRaD / BeTuTaKPaT), expressed
// via the lengths they would otherwise produce for adjacent years.
function hebrewNewYearDelay(year) {
  const prev = hebrewElapsedDays(year - 1);
  const cur = hebrewElapsedDays(year);
  const next = hebrewElapsedDays(year + 1);
  if (next - cur === 356) return 2;
  if (cur - prev === 382) return 1;
  return 0;
}

function hebrewNewYearRD(year) {
  return HEBREW_EPOCH_RD + hebrewElapsedDays(year) + hebrewNewYearDelay(year);
}

export function hebrewYearLength(year) {
  return hebrewNewYearRD(year + 1) - hebrewNewYearRD(year);
}

// Year "type": deficient (353/383), regular (354/384) or complete (355/385).
export function hebrewYearType(year) {
  const length = hebrewYearLength(year);
  const kind = length % 10 === 3 ? 'deficient' : length % 10 === 5 ? 'complete' : 'regular';
  return { year, length, leap: isHebrewLeapYear(year), kind };
}

export function hebrewMonthLength(year, month) {
  const kind = hebrewYearLength(year) % 10; // 3 deficient, 4 regular, 5 complete
  switch (month) {
    case 1: case 3: case 5: case 7: case 11: return 30; // Nisan Sivan Av Tishrei Shevat
    case 2: case 4: case 6: case 10: return 29; // Iyar Tammuz Elul Tevet
    case 8: return kind === 5 ? 30 : 29; // Cheshvan
    case 9: return kind === 3 ? 29 : 30; // Kislev
    case 12: return isHebrewLeapYear(year) ? 30 : 29; // Adar I / Adar
    case 13:
      if (!isHebrewLeapYear(year)) throw new RangeError(`Year ${year} is not a leap year; there is no Adar II`);
      return 29;
    default:
      throw new RangeError(`Invalid Hebrew month: ${month}`);
  }
}

export function monthName(year, month) {
  if (month === 12) return isHebrewLeapYear(year) ? 'Adar I' : 'Adar';
  const entry = HEBREW_MONTHS.find((m) => m.month === month);
  if (!entry) throw new RangeError(`Invalid Hebrew month: ${month}`);
  return entry.name;
}

function hebrewToRD(year, month, day) {
  let rd = hebrewNewYearRD(year);
  for (const m of monthOrder(year)) {
    if (m === month) break;
    rd += hebrewMonthLength(year, m);
  }
  return rd + day - 1;
}

function rdToHebrew(rd) {
  let year = Math.floor((rd - HEBREW_EPOCH_RD) / 366) + 1;
  while (hebrewNewYearRD(year) > rd) year -= 1;
  while (hebrewNewYearRD(year + 1) <= rd) year += 1;
  let remaining = rd - hebrewNewYearRD(year);
  for (const month of monthOrder(year)) {
    const len = hebrewMonthLength(year, month);
    if (remaining < len) {
      return { year, month, day: remaining + 1, monthName: monthName(year, month), leap: isHebrewLeapYear(year) };
    }
    remaining -= len;
  }
  throw new Error('rdToHebrew: unreachable');
}

/* ---------------------------------------------------- Gregorian <-> RD */

function isGregorianLeap(year) {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

const GREG_MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

function gregorianToRD(year, month, day) {
  const y = year - 1;
  const correction = month <= 2 ? 0 : isGregorianLeap(year) ? -1 : -2;
  return 365 * y + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400)
    + Math.floor((367 * month - 362) / 12) + correction + day;
}

function rdToGregorian(rd) {
  // Standard cycle decomposition (400/100/4/1-year cycles).
  const d0 = rd - 1;
  const n400 = Math.floor(d0 / 146097);
  const d1 = d0 % 146097;
  const n100 = Math.floor(d1 / 36524);
  const d2 = d1 % 36524;
  const n4 = Math.floor(d2 / 1461);
  const d3 = d2 % 1461;
  const n1 = Math.floor(d3 / 365);
  const dayOfYear = (d3 % 365) + 1;
  let year = 400 * n400 + 100 * n100 + 4 * n4 + n1;
  if (n100 === 4 || n1 === 4) return { year, month: 12, day: 31 };
  year += 1;
  let month = 1;
  let remaining = dayOfYear;
  for (;;) {
    const len = GREG_MONTH_DAYS[month - 1] + (month === 2 && isGregorianLeap(year) ? 1 : 0);
    if (remaining <= len) return { year, month, day: remaining };
    remaining -= len;
    month += 1;
  }
}

// Weekday of an RD number: 0 = Sunday … 6 = Saturday (RD 1 was a Monday).
function rdWeekday(rd) {
  return ((rd % 7) + 7) % 7;
}

export function normalizeGregorianDate(input) {
  if (input instanceof Date) {
    if (Number.isNaN(input.getTime())) throw new RangeError('Invalid Date');
    return { year: input.getUTCFullYear(), month: input.getUTCMonth() + 1, day: input.getUTCDate() };
  }
  if (typeof input === 'string') {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input.trim());
    if (!m) throw new RangeError(`Expected ISO date YYYY-MM-DD, got: ${input}`);
    return validateGregorian({ year: +m[1], month: +m[2], day: +m[3] });
  }
  if (input && typeof input === 'object') {
    const year = input.year ?? input.y;
    const month = input.month ?? input.m;
    const day = input.day ?? input.d;
    return validateGregorian({ year, month, day });
  }
  throw new TypeError('Expected a Gregorian date {year,month,day} / {y,m,d} / Date / ISO string');
}

function validateGregorian({ year, month, day }) {
  if (![year, month, day].every(Number.isInteger)) throw new RangeError(`Invalid Gregorian date: ${year}-${month}-${day}`);
  if (month < 1 || month > 12) throw new RangeError(`Invalid Gregorian month: ${month}`);
  const len = GREG_MONTH_DAYS[month - 1] + (month === 2 && isGregorianLeap(year) ? 1 : 0);
  if (day < 1 || day > len) throw new RangeError(`Invalid Gregorian day ${day} for ${year}-${month}`);
  return { year, month, day };
}

function validateHebrew(h) {
  if (!h || typeof h !== 'object') throw new TypeError('Expected a Hebrew date {year, month, day}');
  const { year, month, day } = h;
  if (![year, month, day].every(Number.isInteger)) throw new RangeError(`Invalid Hebrew date: ${JSON.stringify(h)}`);
  const len = hebrewMonthLength(year, month); // throws for month 13 in a common year etc.
  if (day < 1 || day > len) {
    throw new RangeError(`Invalid Hebrew day ${day} for ${monthName(year, month)} ${year} (month has ${len} days)`);
  }
  return { year, month, day };
}

export function gregorianToHebrew(year, month, day) {
  // Also accepts a single date argument: gregorianToHebrew({y,m,d}).
  const g = (month === undefined && day === undefined)
    ? normalizeGregorianDate(year)
    : validateGregorian({ year, month, day });
  return rdToHebrew(gregorianToRD(g.year, g.month, g.day));
}

export function hebrewToGregorian(year, month, day) {
  const h = (month === undefined && day === undefined)
    ? validateHebrew(year)
    : validateHebrew({ year, month, day });
  return rdToGregorian(hebrewToRD(h.year, h.month, h.day));
}

export function hebrewDateString(h, opts = {}) {
  const v = validateHebrew(h);
  if (opts.hebrew) {
    const entry = HEBREW_MONTHS.find((m) => m.month === v.month);
    const monthHe = v.month === 12 && isHebrewLeapYear(v.year) ? 'אדר א׳' : entry.hebrew;
    return `${hebrewNumeral(v.day)} ${monthHe} ${hebrewNumeral(v.year)}`;
  }
  return `${v.day} ${monthName(v.year, v.month)} ${v.year}`;
}

/* --------------------------------------------------------- Hebrew numerals */

// Gematria-style numerals. 15 and 16 are written ט״ו / ט״ז (not יה / יו).
// A single letter takes a geresh (׳); longer numerals take gershayim (״)
// before the last letter. Thousands: by default the thousands digit is
// written with a geresh (ה׳תשפ״ו for 5786); pass {omitThousands:true} for
// the common year style תשפ״ו.
export function hebrewNumeral(n, opts = {}) {
  if (!Number.isInteger(n) || n <= 0) throw new RangeError(`hebrewNumeral expects a positive integer, got ${n}`);
  const units = ['', 'א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ז', 'ח', 'ט'];
  const tens = ['', 'י', 'כ', 'ל', 'מ', 'נ', 'ס', 'ע', 'פ', 'צ'];
  const hundreds = ['', 'ק', 'ר', 'ש', 'ת', 'תק', 'תר', 'תש', 'תת', 'תתק'];
  function under1000(x) {
    let s = hundreds[Math.floor(x / 100)];
    const rest = x % 100;
    if (rest === 15) s += 'טו';
    else if (rest === 16) s += 'טז';
    else s += tens[Math.floor(rest / 10)] + units[rest % 10];
    return s;
  }
  let prefix = '';
  let rest = n;
  if (n >= 1000) {
    const thousands = Math.floor(n / 1000);
    rest = n % 1000;
    if (!opts.omitThousands) prefix = under1000(thousands) + '׳';
    if (rest === 0) return prefix || under1000(thousands) + '׳';
  }
  const body = under1000(rest);
  if (!prefix && body.length === 1) return body + '׳';
  if (body.length === 1) return prefix + body;
  return prefix + body.slice(0, -1) + '״' + body.slice(-1);
}

/* ---------------------------------------------------------------- holidays */

// Weekday (0=Sun) of a Hebrew date.
function hebrewWeekday(year, month, day) {
  return rdWeekday(hebrewToRD(year, month, day));
}

// Modern Israeli observances with their postponement rules. Returns the
// Hebrew {month, day} on which each is observed in `year`.
function modernObservance(year) {
  // Yom HaShoah: 27 Nisan; Friday -> Thursday 26, Sunday -> Monday 28.
  const shoahDow = hebrewWeekday(year, 1, 27);
  const shoahDay = shoahDow === 5 ? 26 : shoahDow === 0 ? 28 : 27;
  // Yom HaAtzmaut: 5 Iyar, moved so it never falls Fri/Sat/Mon:
  //   Fri -> Thu 4 Iyar, Sat -> Thu 3 Iyar, Mon -> Tue 6 Iyar.
  // Yom HaZikaron is the day before the observed HaAtzmaut.
  const atzDow = hebrewWeekday(year, 2, 5);
  const atzDay = atzDow === 5 ? 4 : atzDow === 6 ? 3 : atzDow === 1 ? 6 : 5;
  return { shoahDay, atzDay, zikaronDay: atzDay - 1 };
}

// holidaysOnHebrewDate(h, {israel}) -> [{name, type, category}]
// type: 'major' | 'minor' | 'fast' | 'modern' | 'rosh-chodesh' |
//       'erev' | 'chol-hamoed'. Fasts are reported on their observed day
// (postponement applied); the actual calendar date is noted where relevant.
export function holidaysOnHebrewDate(h, opts = {}) {
  const { year, month, day } = validateHebrew(h);
  const israel = !!opts.israel;
  const leap = isHebrewLeapYear(year);
  const dow = hebrewWeekday(year, month, day);
  const out = [];
  const add = (name, type) => out.push({ name, type, category: type });

  // Rosh Chodesh: 1st of a month (except Tishrei) and 30th of a 30-day month.
  if (day === 1 && month !== 7) add(`Rosh Chodesh ${monthName(year, month)}`, 'rosh-chodesh');
  if (day === 30) {
    const order = monthOrder(year);
    const next = order[(order.indexOf(month) + 1) % order.length];
    add(`Rosh Chodesh ${monthName(year, next)}`, 'rosh-chodesh');
  }

  const adar = leap ? 13 : 12; // month in which Purim falls
  switch (month) {
    case 7: // Tishrei
      if (day === 1 || day === 2) add('Rosh Hashanah', 'major');
      // Tzom Gedaliah 3 Tishrei; if Shabbat, observed Sunday 4th.
      if (day === 3 && dow !== 6) add('Tzom Gedaliah', 'fast');
      if (day === 4 && hebrewWeekday(year, 7, 3) === 6) add('Tzom Gedaliah (postponed)', 'fast');
      if (day === 9) add('Erev Yom Kippur', 'erev');
      if (day === 10) add('Yom Kippur', 'major');
      if (day === 14) add('Erev Sukkot', 'erev');
      if (day === 15) add('Sukkot', 'major');
      if (day === 16) add(israel ? 'Sukkot (Chol HaMoed)' : 'Sukkot II', israel ? 'chol-hamoed' : 'major');
      if (day >= 17 && day <= 20) add('Sukkot (Chol HaMoed)', 'chol-hamoed');
      if (day === 21) add('Hoshana Rabbah', 'chol-hamoed');
      if (day === 22) {
        add('Shemini Atzeret', 'major');
        if (israel) add('Simchat Torah', 'major');
      }
      if (day === 23 && !israel) add('Simchat Torah', 'major');
      break;
    case 9: // Kislev — Chanukah begins 25 Kislev, 8 days
    case 10: { // Tevet — Chanukah may end here
      const start = hebrewToRD(year, 9, 25);
      const idx = hebrewToRD(year, month, day) - start;
      if (idx >= 0 && idx < 8) add(`Chanukah (day ${idx + 1})`, 'minor');
      if (month === 10 && day === 10) add("Asara B'Tevet", 'fast');
      break;
    }
    case 11: // Shevat
      if (day === 15) add('Tu BiShvat', 'minor');
      break;
    case 12: // Adar / Adar I
      if (leap && day === 14) add('Purim Katan', 'minor');
      if (leap && day === 15) add('Shushan Purim Katan', 'minor');
      break;
    default:
      break;
  }
  if (month === adar) {
    // Ta'anit Esther 13 Adar; if Shabbat, observed Thursday 11th.
    if (day === 13 && dow !== 6) add("Ta'anit Esther", 'fast');
    if (day === 11 && hebrewWeekday(year, adar, 13) === 6) add("Ta'anit Esther (brought forward)", 'fast');
    if (day === 14) add('Purim', 'minor');
    if (day === 15) add('Shushan Purim', 'minor');
  }
  if (month === 1) { // Nisan
    if (day === 14) add('Erev Pesach', 'erev');
    if (day === 15) add('Pesach', 'major');
    if (day === 16) add(israel ? 'Pesach (Chol HaMoed)' : 'Pesach II', israel ? 'chol-hamoed' : 'major');
    if (day >= 17 && day <= 20) add('Pesach (Chol HaMoed)', 'chol-hamoed');
    if (day === 21) add(israel ? 'Pesach (7th day)' : 'Pesach VII', 'major');
    if (day === 22 && !israel) add('Pesach VIII', 'major');
    if (day === modernObservance(year).shoahDay) add('Yom HaShoah', 'modern');
  }
  if (month === 2) { // Iyar
    const mod = modernObservance(year);
    if (day === mod.zikaronDay) add('Yom HaZikaron', 'modern');
    if (day === mod.atzDay) add('Yom HaAtzmaut', 'modern');
    if (day === 18) add("Lag BaOmer", 'minor');
    if (day === 28) add('Yom Yerushalayim', 'modern');
  }
  if (month === 3) { // Sivan
    if (day === 5) add('Erev Shavuot', 'erev');
    if (day === 6) add('Shavuot', 'major');
    if (day === 7 && !israel) add('Shavuot II', 'major');
  }
  if (month === 4) { // Tammuz — Shiva Asar B'Tammuz; Shabbat -> Sunday 18th
    if (day === 17 && dow !== 6) add("Shiva Asar B'Tammuz", 'fast');
    if (day === 18 && hebrewWeekday(year, 4, 17) === 6) add("Shiva Asar B'Tammuz (postponed)", 'fast');
  }
  if (month === 5) { // Av
    if (day === 9 && dow !== 6) add("Tisha B'Av", 'fast');
    if (day === 10 && hebrewWeekday(year, 5, 9) === 6) add("Tisha B'Av (postponed)", 'fast');
    if (day === 15) add("Tu B'Av", 'minor');
  }
  if (month === 6 && day === 29) add('Erev Rosh Hashanah', 'erev');
  return out;
}

// upcomingEvents(fromGregorian, days, {israel})
// -> [{date:{year,month,day}, iso, hebrew:{year,month,day,monthName}, name, type}]
export function upcomingEvents(fromGregorian, days = 60, opts = {}) {
  const from = normalizeGregorianDate(fromGregorian);
  const startRD = gregorianToRD(from.year, from.month, from.day);
  const out = [];
  for (let i = 0; i < days; i += 1) {
    const rd = startRD + i;
    const hebrew = rdToHebrew(rd);
    for (const ev of holidaysOnHebrewDate(hebrew, opts)) {
      const date = rdToGregorian(rd);
      const iso = `${String(date.year).padStart(4, '0')}-${String(date.month).padStart(2, '0')}-${String(date.day).padStart(2, '0')}`;
      out.push({ date, iso, hebrew, name: ev.name, type: ev.type, category: ev.type });
    }
  }
  return out;
}

/* ------------------------------------------------------------------- Omer */

export function omerForHebrewDate(h) {
  const v = validateHebrew(h);
  const start = hebrewToRD(v.year, 1, 16); // 16 Nisan = day 1
  const day = hebrewToRD(v.year, v.month, v.day) - start + 1;
  if (day < 1 || day > 49) return null;
  return { day, weeks: Math.floor(day / 7), days: day % 7 };
}

/* Sefirat HaOmer bracha + 49 counts per nusach, transcribed from
   established siddur editions via Sefaria (see THIRD-PARTY-NOTICES.md):
   Ashkenaz + Nusach Sefard — Metsudah siddur 1981, CC-BY (Ashkenaz ends
   ba'omer, Nusach Sefard la'omer, weeks before la'omer); Edot HaMizrach —
   Shaliehsaboo Edition, CC0 (days la'omer first, then weeks). English
   below is a plain meaning summary, not a siddur translation. */
export const OMER_TEXTS = {
 "ashkenaz": {
  "bracha": "בָּרוּךְ אַתָּה יְהֹוָה אֱלֹהֵֽינוּ מֶֽלֶךְ הָעוֹלָם אֲשֶׁר קִדְּ֒שָֽׁנוּ בְּמִצְוֹתָיו וְצִוָּֽנוּ עַל סְפִירַת הָעֹֽמֶר:",
  "brachaEn": "Blessed are You, Adonoy, our God, King of the universe, Who sanctified us with His commandments and commanded us to count the Omer.",
  "counts": [
   "הַיּוֹם יוֹם אֶחָד בָּעֹֽמֶר:",
   "הַיּוֹם שְׁנֵי יָמִים בָּעֹֽמֶר:",
   "הַיּוֹם שְׁלשָׁה יָמִים בָּעֹֽמֶר:",
   "הַיּוֹם אַרְבָּעָה יָמִים בָּעֹֽמֶר:",
   "הַיּוֹם חֲמִשָּׁה יָמִים בָּעֹֽמֶר:",
   "הַיּוֹם שִׁשָּׁה יָמִים בָּעֹֽמֶר:",
   "הַיּוֹם שִׁבְעָה יָמִים שֶׁהֵם שָׁבֽוּעַ אֶחָד בָּעֹֽמֶר:",
   "הַיּוֹם שְׁמוֹנָה יָמִים שֶׁהֵם שָׁבֽוּעַ אֶחָד וְיוֹם אֶחָד בָּעֹֽמֶר:",
   "הַיּוֹם תִּשְׁעָה יָמִים שֶׁהֵם שָׁבֽוּעַ אֶחָד וּשְׁנֵי יָמִים בָּעֹֽמֶר:",
   "הַיּוֹם עֲשָׂרָה יָמִים שֶׁהֵם שָׁבֽוּעַ אֶחָד וּשְׁלשָׁה יָמִים בָּעֹֽמֶר:",
   "הַיּוֹם אַחַד עָשָׂר יוֹם שֶׁהֵם שָׁבֽוּעַ אֶחָד וְאַרְבָּעָה יָמִים בָּעֹֽמֶר:",
   "הַיּוֹם שְׁנֵים עָשָׂר יוֹם שֶׁהֵם שָׁבֽוּעַ אֶחָד וַחֲמִשָּׁה יָמִים בָּעֹֽמֶר:",
   "הַיּוֹם שְׁלשָׁה עָשָׂר יוֹם שֶׁהֵם שָׁבֽוּעַ אֶחָד וְשִׁשָּׁה יָמִים בָּעֹֽמֶר:",
   "הַיּוֹם אַרְבָּעָה עָשָׂר יוֹם שֶׁהֵם שְׁנֵי שָׁבוּעוֹת בָּעֹֽמֶר:",
   "הַיּוֹם חֲמִשָּׁה עָשָׂר יוֹם שֶׁהֵם שְׁנֵי שָׁבוּעוֹת וְיוֹם אֶחָד בָּעֹֽמֶר:",
   "הַיּוֹם שִׁשָּׁה עָשָׂר יוֹם שֶׁהֵם שְׁנֵי שָׁבוּעוֹת וּשְׁנֵי יָמִים בָּעֹֽמֶר:",
   "הַיּוֹם שִׁבְעָה עָשָׂר יוֹם שֶׁהֵם שְׁנֵי שָׁבוּעוֹת וּשְׁלשָׁה יָמִים בָּעֹֽמֶר:",
   "הַיּוֹם שְׁמוֹנָה עָשָׂר יוֹם שֶׁהֵם שְׁנֵי שָׁבוּעוֹת וְאַרְבָּעָה יָמִים בָּעֹֽמֶר:",
   "הַיּוֹם תִּשְׁעָה עָשָׂר יוֹם שֶׁהֵם שְׁנֵי שָׁבוּעוֹת וַחֲמִשָּׁה יָמִים בָּעֹֽמֶר:",
   "הַיּוֹם עֶשְׂרִים יוֹם שֶׁהֵם שְׁנֵי שָׁבוּעוֹת וְשִׁשָּׁה יָמִים בָּעֹֽמֶר:",
   "הַיּוֹם אֶחָד וְעֶשְׂרִים יוֹם שֶׁהֵם שְׁלשָׁה שָׁבוּעוֹת בָּעֹֽמֶר:",
   "הַיּוֹם שְׁנַֽיִם וְעֶשְׂרִים יוֹם שֶׁהֵם שְׁלשָׁה שָׁבוּעוֹת וְיוֹם אֶחָד בָּעֹֽמֶר:",
   "הַיּוֹם שְׁלשָׁה וְעֶשְׂרִים יוֹם שֶׁהֵם שְׁלשָׁה שָׁבוּעוֹת וּשְׁנֵי יָמִים בָּעֹֽמֶר:",
   "הַיּוֹם אַרְבָּעָה וְעֶשְׂרִים יוֹם שֶׁהֵם שְׁלשָׁה שָׁבוּעוֹת וּשְׁלשָׁה יָמִים בָּעֹֽמֶר:",
   "הַיּוֹם חֲמִשָׁה וְעֶשְׂרִים יוֹם שֶׁהֵם שְׁלשָׁה שָׁבוּעוֹת וְאַרְבָּעָה יָמִים בָּעֹֽמֶר:",
   "הַיּוֹם שִׁשָּׁה וְעֶשְׂרִים יוֹם שֶׁהֵם שְׁלשָׁה שָׁבוּעוֹת וַחֲמִשָּׁה יָמִים בָּעֹֽמֶר:",
   "הַיּוֹם שִׁבְעָה וְעֶשְׂרִים יוֹם שֶׁהֵם שְׁלשָׁה שָׁבוּעוֹת וְשִׁשָּׁה יָמִים בָּעֹֽמֶר:",
   "הַיּוֹם שְׁמוֹנָה וְעֶשְׂרִים יוֹם שֶׁהֵם אַרְבָּעָה שָׁבוּעוֹת בָּעֹֽמֶר:",
   "הַיּוֹם תִּשְׁעָה וְעֶשְׂרִים יוֹם שֶׁהֵם אַרְבָּעָה שָׁבוּעוֹת וְיוֹם אֶחָד בָּעֹֽמֶר:",
   "הַיּוֹם שְׁלשִׁים יוֹם שֶׁהֵם אַרְבָּעָה שָׁבוּעוֹת וּשְׁנֵי יָמִים בָּעֹֽמֶר:",
   "הַיּוֹם אֶחָד וּשְׁלשִׁים יוֹם שֶׁהֵם אַרְבָּעָה שָׁבוּעוֹת וּשְׁלשָׁה יָמִים בָּעֹֽמֶר:",
   "הַיּוֹם שְׁנַֽיִם וּשְׁלשִׁים יוֹם שֶׁהֵם אַרְבָּעָה שָׁבוּעוֹת וְאַרְבָּעָה יָמִים בָּעֹֽמֶר:",
   "הַיּוֹם שְׁלשָׁה וּשְׁלשִׁים יוֹם שֶׁהֵם אַרְבָּעָה שָׁבוּעוֹת וַחֲמִשָּׁה יָמִים בָּעֹֽמֶר:",
   "הַיּוֹם אַרְבָּעָה וּשְׁלשִׁים יוֹם שֶׁהֵם אַרְבָּעָה שָׁבוּעוֹת וְשִׁשָּׁה יָמִים בָּעֹֽמֶר:",
   "הַיּוֹם חֲמִשָּׁה וּשְׁלשִׁים יוֹם שֶׁהֵם חֲמִשָּׁה שָׁבוּעוֹת בָּעֹֽמֶר:",
   "הַיּוֹם שִׁשָּׁה וּשְׁלשִׁים יוֹם שֶׁהֵם חֲמִשָּׁה שָׁבוּעוֹת וְיוֹם אֶחָד בָּעֹֽמֶר:",
   "הַיּוֹם שִׁבְעָה וּשְׁלשִׁים יוֹם שֶׁהֵם חֲמִשָּׁה שָׁבוּעוֹת וּשְׁנֵי יָמִים בָּעֹֽמֶר:",
   "הַיּוֹם שְׁמוֹנָה וּשְׁלשִׁים יוֹם שֶׁהֵם חֲמִשָּׁה שָׁבוּעוֹת וּשְׁלשָׁה יָמִים בָּעֹֽמֶר:",
   "הַיּוֹם תִּשְׁעָה וּשְׁלשִׁים יוֹם שֶׁהֵם חֲמִשָּׁה שָׁבוּעוֹת וְאַרְבָּעָה יָמִים בָּעֹֽמֶר:",
   "הַיּוֹם אַרְבָּעִים יוֹם שֶׁהֵם חֲמִשָּׁה שָׁבוּעוֹת וַחֲמִשָּׁה יָמִים בָּעֹֽמֶר:",
   "הַיּוֹם אֶחָד וְאַרְבָּעִים יוֹם שֶׁהֵם חֲמִשָּׁה שָׁבוּעוֹת וְשִׁשָּׁה יָמִים בָּעֹֽמֶר:",
   "הַיּוֹם שְׁנַֽיִם וְאַרְבָּעִים יוֹם שֶׁהֵם שִׁשָּׁה שָׁבוּעוֹת בָּעֹֽמֶר:",
   "הַיּוֹם שְׁלשָׁה וְאַרְבָּעִים יוֹם שֶׁהֵם שִׁשָּׁה שָׁבוּעוֹת וְיוֹם אֶחָד בָּעֹֽמֶר:",
   "הַיּוֹם אַרְבָּעָה וְאַרְבָּעִים יוֹם שֶׁהֵם שִׁשָּׁה שָׁבוּעוֹת וּשְׁנֵי יָמִים בָּעֹֽמֶר:",
   "הַיּוֹם חֲמִשָּׁה וְאַרְבָּעִים יוֹם שֶׁהֵם שִׁשָּׁה שָׁבוּעוֹת וּשְׁלשָׁה יָמִים בָּעֹֽמֶר:",
   "הַיּוֹם שִׁשָּׁה וְאַרְבָּעִים יוֹם שֶׁהֵם שִׁשָּׁה שָׁבוּעוֹת וְאַרְבָּעָה יָמִים בָּעֹֽמֶר:",
   "הַיּוֹם שִׁבְעָה וְאַרְבָּעִים יוֹם שֶׁהֵם שִׁשָּׁה שָׁבוּעוֹת וַחֲמִשָּׁה יָמִים בָּעֹֽמֶר:",
   "הַיּוֹם שְׁמוֹנָה וְאַרְבָּעִים יוֹם שֶׁהֵם שִׁשָּׁה שָׁבוּעוֹת וְשִׁשָּׁה יָמִים בָּעֹֽמֶר:",
   "הַיּוֹם תִּשְׁעָה וְאַרְבָּעִים יוֹם שֶׁהֵם שִׁבְעָה שָׁבוּעוֹת בָּעֹֽמֶר:"
  ]
 },
 "sefard": {
  "bracha": "בָּרוּךְ אַתָּה יְהֹוָה אֱלֹהֵֽינוּ מֶֽלֶךְ הָעוֹלָם אֲשֶׁר קִדְּ֒שָֽׁנוּ בְּמִצְוֹתָיו וְצִוָּֽנוּ עַל סְפִירַת הָעֹֽמֶר:",
  "brachaEn": "Blessed are You, Adonoy, our God, King of the universe, Who sanctified us with His commandments and commanded us to count the Omer.",
  "counts": [
   "הַיּוֹם יוֹם אֶחָד לָעֹֽמֶר:",
   "הַיּוֹם שְׁנֵי יָמִים לָעֹֽמֶר:",
   "הַיּוֹם שְׁלשָׁה יָמִים לָעֹֽמֶר:",
   "הַיּוֹם אַרְבָּעָה יָמִים לָעֹֽמֶר:",
   "הַיּוֹם חֲמִשָּׁה יָמִים לָעֹֽמֶר:",
   "הַיּוֹם שִׁשָּׁה יָמִים לָעֹֽמֶר:",
   "הַיּוֹם שִׁבְעָה יָמִים שֶׁהֵם שָׁבֽוּעַ אֶחָד לָעֹֽמֶר:",
   "הַיּוֹם שְׁמוֹנָה יָמִים שֶׁהֵם שָׁבֽוּעַ אֶחָד וְיוֹם אֶחָד לָעֹֽמֶר:",
   "הַיּוֹם תִּשְׁעָה יָמִים שֶׁהֵם שָׁבֽוּעַ אֶחָד וּשְׁנֵי יָמִים לָעֹֽמֶר:",
   "הַיּוֹם עֲשָׂרָה יָמִים שֶׁהֵם שָׁבֽוּעַ אֶחָד וּשְׁלשָׁה יָמִים לָעֹֽמֶר:",
   "הַיּוֹם אַחַד עָשָׂר יוֹם שֶׁהֵם שָׁבֽוּעַ אֶחָד וְאַרְבָּעָה יָמִים לָעֹֽמֶר:",
   "הַיּוֹם שְׁנֵים עָשָׂר יוֹם שֶׁהֵם שָׁבֽוּעַ אֶחָד וַחֲמִשָּׁה יָמִים לָעֹֽמֶר:",
   "הַיּוֹם שְׁלשָׁה עָשָׂר יוֹם שֶׁהֵם שָׁבֽוּעַ אֶחָד וְשִׁשָּׁה יָמִים לָעֹֽמֶר:",
   "הַיּוֹם אַרְבָּעָה עָשָׂר יוֹם שֶׁהֵם שְׁנֵי שָׁבוּעוֹת לָעֹֽמֶר:",
   "הַיּוֹם חֲמִשָּׁה עָשָׂר יוֹם שֶׁהֵם שְׁנֵי שָׁבוּעוֹת וְיוֹם אֶחָד לָעֹֽמֶר:",
   "הַיּוֹם שִׁשָּׁה עָשָׂר יוֹם שֶׁהֵם שְׁנֵי שָׁבוּעוֹת וּשְׁנֵי יָמִים לָעֹֽמֶר:",
   "הַיּוֹם שִׁבְעָה עָשָׂר יוֹם שֶׁהֵם שְׁנֵי שָׁבוּעוֹת וּשְׁלשָׁה יָמִים לָעֹֽמֶר:",
   "הַיּוֹם שְׁמוֹנָה עָשָׂר יוֹם שֶׁהֵם שְׁנֵי שָׁבוּעוֹת וְאַרְבָּעָה יָמִים לָעֹֽמֶר:",
   "הַיּוֹם תִּשְׁעָה עָשָׂר יוֹם שֶׁהֵם שְׁנֵי שָׁבוּעוֹת וַחֲמִשָּׁה יָמִים לָעֹֽמֶר:",
   "הַיּוֹם עֶשְׂרִים יוֹם שֶׁהֵם שְׁנֵי שָׁבוּעוֹת וְשִׁשָּׁה יָמִים לָעֹֽמֶר:",
   "הַיּוֹם אֶחָד וְעֶשְׂרִים יוֹם שֶׁהֵם שְׁלשָׁה שָׁבוּעוֹת לָעֹֽמֶר:",
   "הַיּוֹם שְׁנַֽיִם וְעֶשְׂרִים יוֹם שֶׁהֵם שְׁלשָׁה שָׁבוּעוֹת וְיוֹם אֶחָד לָעֹֽמֶר:",
   "הַיּוֹם שְׁלשָׁה וְעֶשְׂרִים יוֹם שֶׁהֵם שְׁלשָׁה שָׁבוּעוֹת וּשְׁנֵי יָמִים לָעֹֽמֶר:",
   "הַיּוֹם אַרְבָּעָה וְעֶשְׂרִים יוֹם שֶׁהֵם שְׁלשָׁה שָׁבוּעוֹת וּשְׁלשָׁה יָמִים לָעֹֽמֶר:",
   "הַיּוֹם חֲמִשָׁה וְעֶשְׂרִים יוֹם שֶׁהֵם שְׁלשָׁה שָׁבוּעוֹת וְאַרְבָּעָה יָמִים לָעֹֽמֶר:",
   "הַיּוֹם שִׁשָּׁה וְעֶשְׂרִים יוֹם שֶׁהֵם שְׁלשָׁה שָׁבוּעוֹת וַחֲמִשָּׁה יָמִים לָעֹֽמֶר:",
   "הַיּוֹם שִׁבְעָה וְעֶשְׂרִים יוֹם שֶׁהֵם שְׁלשָׁה שָׁבוּעוֹת וְשִׁשָּׁה יָמִים לָעֹֽמֶר:",
   "הַיּוֹם שְׁמוֹנָה וְעֶשְׂרִים יוֹם שֶׁהֵם אַרְבָּעָה שָׁבוּעוֹת לָעֹֽמֶר:",
   "הַיּוֹם תִּשְׁעָה וְעֶשְׂרִים יוֹם שֶׁהֵם אַרְבָּעָה שָׁבוּעוֹת וְיוֹם אֶחָד לָעֹֽמֶר:",
   "הַיּוֹם שְׁלשִׁים יוֹם שֶׁהֵם אַרְבָּעָה שָׁבוּעוֹת וּשְׁנֵי יָמִים לָעֹֽמֶר:",
   "הַיּוֹם אֶחָד וּשְׁלשִׁים יוֹם שֶׁהֵם אַרְבָּעָה שָׁבוּעוֹת וּשְׁלשָׁה יָמִים לָעֹֽמֶר:",
   "הַיּוֹם שְׁנַֽיִם וּשְׁלשִׁים יוֹם שֶׁהֵם אַרְבָּעָה שָׁבוּעוֹת וְאַרְבָּעָה יָמִים לָעֹֽמֶר:",
   "הַיּוֹם שְׁלשָׁה וּשְׁלשִׁים יוֹם שֶׁהֵם אַרְבָּעָה שָׁבוּעוֹת וַחֲמִשָּׁה יָמִים לָעֹֽמֶר:",
   "הַיּוֹם אַרְבָּעָה וּשְׁלשִׁים יוֹם שֶׁהֵם אַרְבָּעָה שָׁבוּעוֹת וְשִׁשָּׁה יָמִים לָעֹֽמֶר:",
   "הַיּוֹם חֲמִשָּׁה וּשְׁלשִׁים יוֹם שֶׁהֵם חֲמִשָּׁה שָׁבוּעוֹת לָעֹֽמֶר:",
   "הַיּוֹם שִׁשָּׁה וּשְׁלשִׁים יוֹם שֶׁהֵם חֲמִשָּׁה שָׁבוּעוֹת וְיוֹם אֶחָד לָעֹֽמֶר:",
   "הַיּוֹם שִׁבְעָה וּשְׁלשִׁים יוֹם שֶׁהֵם חֲמִשָּׁה שָׁבוּעוֹת וּשְׁנֵי יָמִים לָעֹֽמֶר:",
   "הַיּוֹם שְׁמוֹנָה וּשְׁלשִׁים יוֹם שֶׁהֵם חֲמִשָּׁה שָׁבוּעוֹת וּשְׁלשָׁה יָמִים לָעֹֽמֶר:",
   "הַיּוֹם תִּשְׁעָה וּשְׁלשִׁים יוֹם שֶׁהֵם חֲמִשָּׁהּ שָׁבוּעוֹת וְאַרְבָּעָה יָמִים לָעֹֽמֶר:",
   "הַיּוֹם אַרְבָּעִים יוֹם שֶׁהֵם חֲמִשָּׁה שָׁבוּעוֹת וַחֲמִשָּׁה יָמִים לָעֹֽמֶר:",
   "הַיּוֹם אֶחָד וְאַרְבָּעִים יוֹם שֶׁהֵם חֲמִשָּׁה שָׁבוּעוֹת וְשִׁשָּׁה יָמִים לָעֹֽמֶר:",
   "הַיּוֹם שְׁנַֽיִם וְאַרְבָּעִים יוֹם שֶׁהֵם שִׁשָּׁה שָׁבוּעוֹת לָעֹֽמֶר:",
   "הַיּוֹם שְׁלשָׁה וְאַרְבָּעִים יוֹם שֶׁהֵם שִׁשָּׁה שָׁבוּעוֹת וְיוֹם אֶחָד לָעֹֽמֶר:",
   "הַיּוֹם אַרְבָּעָה וְאַרְבָּעִים יוֹם שֶׁהֵם שִׁשָּׁה שָׁבוּעוֹת וּשְׁנֵי יָמִים לָעֹֽמֶר:",
   "הַיּוֹם חֲמִשָּׁה וְאַרְבָּעִים יוֹם שֶׁהֵם שִׁשָּׁה שָׁבוּעוֹת וּשְׁלשָׁה יָמִים לָעֹֽמֶר:",
   "הַיּוֹם שִׁשָּׁה וְאַרְבָּעִים יוֹם שֶׁהֵם שִׁשָּׁה שָׁבוּעוֹת וְאַרְבָּעָה יָמִים לָעֹֽמֶר:",
   "הַיּוֹם שִׁבְעָה וְאַרְבָּעִים יוֹם שֶׁהֵם שִׁשָּׁה שָׁבוּעוֹת וַחֲמִשָּׁה יָמִים לָעֹֽמֶר:",
   "הַיּוֹם שְׁמוֹנָה וְאַרְבָּעִים יוֹם שֶׁהֵם שִׁשָּׁה שָׁבוּעוֹת וְשִׁשָּׁה יָמִים לָעֹֽמֶר:",
   "הַיּוֹם תִּשְׁעָה וְאַרְבָּעִים יוֹם שֶׁהֵם שִׁבְעָה שָׁבוּעוֹת לָעֹֽמֶר:"
  ]
 },
 "edot-hamizrach": {
  "bracha": "בָּרוּךְ אַתָּה יְהֹוָה, אֱלֹהֵֽינוּ מֶֽלֶךְ הָעוֹלָם, אֲשֶׁר קִדְּשָֽׁנוּ בְּמִצְוֹתָיו וְצִוָּֽנוּ עַל סְפִירַת הָעֹֽמֶר:",
  "brachaEn": "Blessed are You, L·rd, Our G·d, King of the Universe, Who sanctified us by His Mitzvot & commanded us on the counting of the Omer.",
  "counts": [
   "הַיּוֹם יוֹם אֶחָד לָעֹֽמֶר:",
   "הַיּוֹם שְׁנֵי יָמִים לָעֹֽמֶר:",
   "הַיּוֹם שְׁלֹשָׁה יָמִים לָעֹֽמֶר:",
   "הַיּוֹם אַרְבָּעָה יָמִים לָעֹֽמֶר:",
   "הַיּוֹם חֲמִשָּׁה יָמִים לָעֹֽמֶר:",
   "הַיּוֹם שִׁשָּׁה יָמִים לָעֹֽמֶר:",
   "הַיּוֹם שִׁבְעָה יָמִים לָעֹֽמֶר, שֶׁהֵם שָׁבֽוּעַ אֶחָד:",
   "הַיּוֹם שְׁמוֹנָה יָמִים לָעֹֽמֶר, שֶׁהֵם שָׁבֽוּעַ אֶחָד וְיוֹם אֶחָד:",
   "הַיּוֹם תִּשְׁעָה יָמִים לָעֹֽמֶר, שֶׁהֵם שָׁבֽוּעַ אֶחָד וּשְׁנֵי יָמִים:",
   "הַיּוֹם עֲשָׂרָה יָמִים לָעֹֽמֶר, שֶׁהֵם שָׁבֽוּעַ אֶחָד וּשְׁלֹשָׁה יָמִים:",
   "הַיּוֹם אַחַד עָשָׂר יוֹם לָעֹֽמֶר, שֶׁהֵם שָׁבֽוּעַ אֶחָד וְאַרְבָּעָה יָמִים:",
   "הַיּוֹם שְׁנֵים עָשָׂר יוֹם לָעֹֽמֶר, שֶׁהֵם שָׁבֽוּעַ אֶחָד וַחֲמִשָּׁה יָמִים:",
   "הַיּוֹם שְׁלֹשָׁה עָשָׂר יוֹם לָעֹֽמֶר, שֶׁהֵם שָׁבֽוּעַ אֶחָד וְשִׁשָּׁה יָמִים:",
   "הַיּוֹם אַרְבָּעָה עָשָׂר יוֹם לָעֹֽמֶר, שֶׁהֵם שְׁנֵי שָׁבוּעוֹת:",
   "הַיּוֹם חֲמִשָּׁה עָשָׂר יוֹם לָעֹֽמֶר, שֶׁהֵם שְׁנֵי שָׁבוּעוֹת ויוֹם אֶחָד:",
   "הַיּוֹם שִׁשָּׁה עָשָׂר יוֹם לָעֹֽמֶר, שֶׁהֵם שְׁנֵי שָׁבוּעוֹת וּשְׁנֵי יָמִים:",
   "הַיּוֹם שִׁבְעָה עָשָׂר יוֹם לָעֹֽמֶר, שֶׁהֵם שְׁנֵי שָׁבוּעוֹת וּשְׁלֹשָׁה יָמִים:",
   "הַיּוֹם שְׁמוֹנָה עָשָׂר יוֹם לָעֹֽמֶר, שֶׁהֵם שְׁנֵי שָׁבוּעוֹת וְאַרְבָּעָה יָמִים:",
   "הַיּוֹם תִּשְׁעָה עָשָׂר יוֹם לָעֹֽמֶר, שֶׁהֵם שְׁנֵי שָׁבוּעוֹת וַחֲמִשָּׁה יָמִים:",
   "הַיּוֹם עֶשְׂרִים יוֹם לָעֹֽמֶר, שֶׁהֵם שְׁנֵי שָׁבוּעוֹת וְשִׁשָּׁה יָמִים:",
   "הַיּוֹם אֶחָד וְעֶשְׂרִים יוֹם לָעֹֽמֶר, שֶׁהֵם שְׁלֹשָׁה שָׁבוּעוֹת:",
   "הַיּוֹם שְׁנַיִם וְעֶשְׂרִים יוֹם לָעֹֽמֶר, שֶׁהֵם שְׁלֹשָׁה שָׁבוּעוֹת וְיוֹם אֶחָד:",
   "הַיּוֹם שְׁלֹשָׁה וְעֶשְׂרִים יוֹם לָעֹֽמֶר, שֶׁהֵם שְׁלֹשָׁה שָׁבוּעוֹת וּשְׁנֵי יָמִים:",
   "הַיּוֹם אַרְבָּעָה וְעֶשְׂרִים יוֹם לָעֹֽמֶר, שֶׁהֵם שְׁלֹשָׁה שָׁבוּעוֹת וּשְׁלֹשָׁה יָמִים:",
   "הַיּוֹם חֲמִשָּׁה וְעֶשְׂרִים יוֹם לָעֹֽמֶר, שֶׁהֵם שְׁלֹשָׁה שָׁבוּעוֹת וְאַרְבָּעָה יָמִים:",
   "הַיּוֹם שִׁשָּׁה וְעֶשְׂרִים יוֹם לָעֹֽמֶר, שֶׁהֵם שְׁלֹשָׁה שָׁבוּעוֹת וַחֲמִשָּׁה יָמִים:",
   "הַיּוֹם שִׁבְעָה וְעֶשְׂרִים יוֹם לָעֹֽמֶר, שֶׁהֵם שְׁלֹשָׁה שָׁבוּעוֹת וְשִׁשָּׁה יָמִים:",
   "הַיּוֹם שְׁמוֹנָה וְעֶשְׂרִים יוֹם לָעֹֽמֶר, שֶׁהֵם אַרְבָּעָה שָׁבוּעוֹת:",
   "הַיּוֹם תִּשְׁעָה וְעֶשְׂרִים יוֹם לָעֹֽמֶר, שֶׁהֵם אַרְבָּעָה שָׁבוּעוֹת וְיוֹם אֶחָד:",
   "הַיּוֹם שְׁלֹשִׁים יוֹם לָעֹֽמֶר, שֶׁהֵם אַרְבָּעָה שָׁבוּעוֹת וּשְׁנֵי יָמִים:",
   "הַיּוֹם אֶחָד וּשְׁלֹשִׁים יוֹם לָעֹֽמֶר, שֶׁהֵם אַרְבָּעָה שָׁבוּעוֹת וּשְׁלֹשָׁה יָמִים:",
   "הַיּוֹם שְׁנַיִם וּשְׁלֹשִׁים יוֹם לָעֹֽמֶר, שֶׁהֵם אַרְבָּעָה שָׁבוּעוֹת וְאַרְבָּעָה יָמִים:",
   "הַיּוֹם שְׁלֹשָׁה וּשְׁלֹשִׁים יוֹם לָעֹֽמֶר, שֶׁהֵם אַרְבָּעָה שָׁבוּעוֹת וַחֲמִשָּׁה יָמִים:",
   "הַיּוֹם אַרְבָּעָה וּשְׁלֹשִׁים יוֹם לָעֹֽמֶר, שֶׁהֵם אַרְבָּעָה שָׁבוּעוֹת וְשִׁשָּׁה יָמִים:",
   "הַיּוֹם חֲמִשָּׁה וּשְׁלֹשִׁים יוֹם לָעֹֽמֶר, שֶׁהֵם חֲמִשָּׁה שָׁבוּעוֹת:",
   "הַיּוֹם שִׁשָּׁה וּשְׁלֹשִׁים יוֹם לָעֹֽמֶר, שֶׁהֵם חֲמִשָּׁה שָׁבוּעוֹת וְיוֹם אֶחָד:",
   "הַיּוֹם שִׁבְעָה וּשְׁלֹשִׁים יוֹם לָעֹֽמֶר, שֶׁהֵם חֲמִשָּׁה שָׁבוּעוֹת וּשְׁנֵי יָמִים:",
   "הַיּוֹם שְׁמוֹנָה וּשְׁלֹשִׁים יוֹם לָעֹֽמֶר, שֶׁהֵם חֲמִשָּׁה שָׁבוּעוֹת וּשְׁלֹשָׁה יָמִים:",
   "הַיּוֹם תִּשְׁעָה וּשְׁלֹשִׁים יוֹם לָעֹֽמֶר, שֶׁהֵם חֲמִשָּׁה שָׁבוּעוֹת וְאַרְבָּעָה יָמִים:",
   "הַיּוֹם אַרְבָּעִים יוֹם לָעֹֽמֶר, שֶׁהֵם חֲמִשָּׁה שָׁבוּעוֹת וַחֲמִשָּׁה יָמִים:",
   "הַיּוֹם אֶחָד וְאַרְבָּעִים יוֹם לָעֹֽמֶר, שֶׁהֵם חֲמִשָּׁה שָׁבוּעוֹת וְשִׁשָּׁה יָמִים:",
   "הַיּוֹם שְׁנַיִם וְאַרְבָּעִים יוֹם לָעֹֽמֶר, שֶׁהֵם שִׁשָּׁה שָׁבוּעוֹת:",
   "הַיּוֹם שְׁלֹשָׁה וְאַרְבָּעִים יוֹם לָעֹֽמֶר, שֶׁהֵם שִׁשָּׁה שָׁבוּעוֹת וְיוֹם אֶחָד:",
   "הַיּוֹם אַרְבָּעָה וְאַרְבָּעִים יוֹם לָעֹֽמֶר, שֶׁהֵם שִׁשָּׁה שָׁבוּעוֹת וּשְׁנֵי יָמִים:",
   "הַיּוֹם חֲמִשָּׁה וְאַרְבָּעִים יוֹם לָעֹֽמֶר, שֶׁהֵם שִׁשָּׁה שָׁבוּעוֹת וּשְׁלֹשָׁה יָמִים:",
   "הַיּוֹם שִׁשָּׁה וְאַרְבָּעִים יוֹם לָעֹֽמֶר, שֶׁהֵם שִׁשָּׁה שָׁבוּעוֹת וְאַרְבָּעָה יָמִים:",
   "הַיּוֹם שִׁבְעָה וְאַרְבָּעִים יוֹם לָעֹֽמֶר, שֶׁהֵם שִׁשָּׁה שָׁבוּעוֹת וַחֲמִשָּׁה יָמִים:",
   "הַיּוֹם שְׁמוֹנָה וְאַרְבָּעִים יוֹם לָעֹֽמֶר, שֶׁהֵם שִׁשָּׁה שָׁבוּעוֹת וְשִׁשָּׁה יָמִים:",
   "הַיּוֹם תִּשְׁעָה וְאַרְבָּעִים יוֹם לָעֹֽמֶר, שֶׁהֵם שִׁבְעָה שָׁבוּעוֹת:"
  ]
 }
};
export function omerCountText(day, nusach = 'ashkenaz') {
  if (!Number.isInteger(day) || day < 1 || day > 49) throw new RangeError(`Omer day must be 1–49, got ${day}`);
  const weeks = Math.floor(day / 7);
  const days = day % 7;
  const entry = OMER_TEXTS[nusach] || OMER_TEXTS.ashkenaz;
  const english = `Today is ${day} ${day === 1 ? 'day' : 'days'} of the Omer`
    + (weeks > 0 ? `, which is ${weeks} ${weeks === 1 ? 'week' : 'weeks'}${days ? ` and ${days} ${days === 1 ? 'day' : 'days'}` : ''}` : '');
  return { hebrew: entry.counts[day - 1], bracha: entry.bracha, brachaEnglish: entry.brachaEn,
    english, day, weeks, days, nusach: OMER_TEXTS[nusach] ? nusach : 'ashkenaz' };
}

/* ---------------------------------------------------------------- Daf Yomi */

// Tractates in Daf Yomi order with the daf number of the first and last
// page studied. Most tractates start at daf 2; Kinnim, Tamid and Middot
// continue Meilah's pagination (23, 26, 34). Total cycle = 2711 dapim.
// Cycle 14 began 5 January 2020 with Berakhot 2.
const DAF_YOMI_TRACTATES = [
  ['Berakhot', 2, 64], ['Shabbat', 2, 157], ['Eruvin', 2, 105],
  ['Pesachim', 2, 121], ['Shekalim', 2, 22], ['Yoma', 2, 88],
  ['Sukkah', 2, 56], ['Beitzah', 2, 40], ['Rosh Hashanah', 2, 35],
  ['Taanit', 2, 31], ['Megillah', 2, 32], ['Moed Katan', 2, 29],
  ['Chagigah', 2, 27], ['Yevamot', 2, 122], ['Ketubot', 2, 112],
  ['Nedarim', 2, 91], ['Nazir', 2, 66], ['Sotah', 2, 49],
  ['Gittin', 2, 90], ['Kiddushin', 2, 82], ['Bava Kamma', 2, 119],
  ['Bava Metzia', 2, 119], ['Bava Batra', 2, 176], ['Sanhedrin', 2, 113],
  ['Makkot', 2, 24], ['Shevuot', 2, 49], ['Avodah Zarah', 2, 76],
  ['Horayot', 2, 14], ['Zevachim', 2, 120], ['Menachot', 2, 110],
  ['Chullin', 2, 142], ['Bekhorot', 2, 61], ['Arakhin', 2, 34],
  ['Temurah', 2, 34], ['Keritot', 2, 28], ['Meilah', 2, 22],
  ['Kinnim', 23, 25], ['Tamid', 26, 33], ['Middot', 34, 37],
  ['Niddah', 2, 73],
];
export const DAF_YOMI_CYCLE_DAYS = DAF_YOMI_TRACTATES.reduce((sum, [, a, b]) => sum + (b - a + 1), 0); // 2711
const DAF_YOMI_EPOCH_RD = gregorianToRD(2020, 1, 5); // Berakhot 2, cycle 14

export function dafYomi(gregorianDate) {
  const g = normalizeGregorianDate(gregorianDate);
  const offset = gregorianToRD(g.year, g.month, g.day) - DAF_YOMI_EPOCH_RD;
  const cycle = Math.floor(offset / DAF_YOMI_CYCLE_DAYS) + 14;
  let idx = ((offset % DAF_YOMI_CYCLE_DAYS) + DAF_YOMI_CYCLE_DAYS) % DAF_YOMI_CYCLE_DAYS;
  for (const [tractate, first, last] of DAF_YOMI_TRACTATES) {
    const count = last - first + 1;
    if (idx < count) return { tractate, daf: first + idx, cycle, dayInCycle: ((offset % DAF_YOMI_CYCLE_DAYS) + DAF_YOMI_CYCLE_DAYS) % DAF_YOMI_CYCLE_DAYS + 1 };
    idx -= count;
  }
  throw new Error('dafYomi: unreachable');
}

/* ----------------------------------------------------------------- parasha */

export const PARASHIYOT = [
  'Bereshit', 'Noach', 'Lech-Lecha', 'Vayera', 'Chayei Sarah', 'Toldot',
  'Vayetze', 'Vayishlach', 'Vayeshev', 'Miketz', 'Vayigash', 'Vayechi',
  'Shemot', 'Vaera', 'Bo', 'Beshalach', 'Yitro', 'Mishpatim', 'Terumah',
  'Tetzaveh', 'Ki Tisa', 'Vayakhel', 'Pekudei', 'Vayikra', 'Tzav',
  'Shemini', 'Tazria', 'Metzora', 'Acharei Mot', 'Kedoshim', 'Emor',
  'Behar', 'Bechukotai', 'Bamidbar', 'Naso', "Beha'alotcha", 'Shelach',
  'Korach', 'Chukat', 'Balak', 'Pinchas', 'Matot', 'Masei', 'Devarim',
  "Va'etchanan", 'Eikev', "Re'eh", 'Shoftim', 'Ki Teitzei', 'Ki Tavo',
  'Nitzavim', 'Vayeilech', "Ha'azinu", 'Vezot Haberakhah',
];
// Indices (0-based) of the first portion of each pair that may be combined.
const COMBINABLE = { vayakhel: 21, tazria: 26, acharei: 28, behar: 31, chukat: 38, matot: 41, nitzavim: 50 };

// Is this Hebrew date a festival Shabbat on which the regular portion is
// not read (Yom Tov or Chol HaMoed of Sukkot/Pesach)?
function isFestivalShabbatDate(h, israel) {
  const { month, day } = h;
  if (month === 7) return day === 1 || day === 2 || day === 10 || (day >= 15 && day <= 22) || (!israel && day === 23);
  if (month === 1) return (day >= 15 && day <= 21) || (!israel && day === 22);
  if (month === 3) return day === 6 || (!israel && day === 7);
  return false;
}

function firstSaturdayAfter(rd) { let r = rd + 1; while (rdWeekday(r) !== 6) r += 1; return r; }
function lastSaturdayBefore(rd) { let r = rd - 1; while (rdWeekday(r) !== 6) r -= 1; return r; }
function saturdayOnOrBefore(rd) { let r = rd; while (rdWeekday(r) !== 6) r -= 1; return r; }

// Count non-festival Saturdays in [a, b] inclusive.
function countReadingSaturdays(a, b, israel) {
  let n = 0;
  for (let rd = a; rd <= b; rd += 1) {
    if (rdWeekday(rd) === 6 && !isFestivalShabbatDate(rdToHebrew(rd), israel)) n += 1;
  }
  return n;
}

// Build the reading schedule for the cycle that begins with Bereshit in
// Tishrei of `year` and ends with Ha'azinu in Tishrei of year+1.
// Returns a Map from RD (Saturday) to an array of portion indices.
//
// Method (derived from the traditional anchor rules, not a copied table):
//  * Bereshit is the first Shabbat after Simchat Torah.
//  * The Shabbat before Pesach (Shabbat Hagadol) is Tzav in a common year,
//    Metzora in a leap year, Acharei Mot in a leap year beginning Thursday.
//    Saturdays Bereshit..Hagadol therefore decide Vayakhel-Pekudei.
//  * Bamidbar is read before Shavuot (usually the Shabbat immediately
//    before; Naso may precede Shavuot in some leap years), Devarim is the
//    Shabbat on/before 9 Av, Nitzavim the Shabbat before Rosh Hashanah.
//    Counting reading Saturdays in the Pesach->Shavuot and Shavuot->Devarim
//    segments decides how many pairs combine in each segment. In a common
//    year Tazria-Metzora and Acharei-Kedoshim always combine, then
//    Behar-Bechukotai; in a leap year the only Pesach->Shavuot combination
//    is Behar-Bechukotai (the Diaspora catch-up when the 8th day of Pesach
//    is Shabbat). After Shavuot, Matot-Masei combines first, then (Diaspora
//    catch-up when 7 Sivan is Shabbat) Chukat-Balak.
//  * Nitzavim-Vayeilech combine iff only one non-festival Shabbat falls
//    between Nitzavim and Sukkot (for Ha'azinu); otherwise Vayeilech is
//    Shabbat Shuvah and Ha'azinu follows Yom Kippur.
// This reproduces all 14 keviah year types for Israel and the Diaspora;
// it was checked for slot-count feasibility over Hebrew years 5700-6000.
function buildParashaSchedule(year, israel) {
  const leap = isHebrewLeapYear(year);
  const bereshitRD = firstSaturdayAfter(hebrewToRD(year, 7, israel ? 22 : 23));
  const pesachRD = hebrewToRD(year, 1, 15);
  const hagadolRD = lastSaturdayBefore(pesachRD);
  const rhDow = rdWeekday(hebrewNewYearRD(year));
  const hagadolPortion = leap ? (rhDow === 4 ? 29 : 28) : 25; // 1-based portion number
  const seg1Slots = countReadingSaturdays(bereshitRD, hagadolRD, israel);
  const seg1Combos = hagadolPortion - seg1Slots; // 0 or 1 (Vayakhel-Pekudei)

  // Segment A: first reading Shabbat after Pesach .. last before Shavuot.
  let aStart = firstSaturdayAfter(hebrewToRD(year, 1, israel ? 21 : 22));
  while (isFestivalShabbatDate(rdToHebrew(aStart), israel)) aStart += 7;
  let aEnd = lastSaturdayBefore(hebrewToRD(year, 3, 6));
  while (isFestivalShabbatDate(rdToHebrew(aEnd), israel)) aEnd -= 7;
  const segASlots = countReadingSaturdays(aStart, aEnd, israel);
  // Segment B: first reading Shabbat after Shavuot .. Devarim (on/before 9 Av).
  let bStart = firstSaturdayAfter(hebrewToRD(year, 3, 6));
  while (isFestivalShabbatDate(rdToHebrew(bStart), israel)) bStart += 7;
  const devarimRD = saturdayOnOrBefore(hebrewToRD(year, 5, 9));
  const segBSlots = countReadingSaturdays(bStart, devarimRD, israel);

  // Q = portion number read on the last Shabbat before Shavuot (34 Bamidbar
  // or 35 Naso). Prefer 34; 35 is forced in some leap years, and the
  // common-year rules (Tazria-Metzora + Acharei-Kedoshim + Matot-Masei
  // always combined) rule out spurious solutions.
  let chosen = null;
  for (const q of [34, 35]) {
    const cA = q - hagadolPortion - segASlots;
    const cB = 44 - q - segBSlots;
    if (cA < 0 || cA > 3 || cB < 0 || cB > 2) continue;
    if (!leap && (cA < 2 || cB < 1)) continue;
    if (leap && cA > 1) continue;
    chosen = { q, cA, cB };
    break;
  }
  if (!chosen) throw new Error(`parasha: no feasible schedule for year ${year} (israel=${israel})`);

  const combined = new Set();
  if (seg1Combos >= 1) combined.add(COMBINABLE.vayakhel);
  const segAOrder = leap
    ? [COMBINABLE.behar, COMBINABLE.tazria, COMBINABLE.acharei]
    : [COMBINABLE.tazria, COMBINABLE.acharei, COMBINABLE.behar];
  for (let i = 0; i < chosen.cA; i += 1) combined.add(segAOrder[i]);
  const segBOrder = [COMBINABLE.matot, COMBINABLE.chukat];
  for (let i = 0; i < chosen.cB; i += 1) combined.add(segBOrder[i]);

  // Nitzavim: Shabbat before Rosh Hashanah of year+1.
  const nitzavimRD = lastSaturdayBefore(hebrewNewYearRD(year + 1));
  // Non-festival Saturdays after Nitzavim and before Sukkot (15 Tishrei).
  const tailSlots = [];
  for (let rd = nitzavimRD + 7; rd < hebrewToRD(year + 1, 7, 15); rd += 7) {
    if (!isFestivalShabbatDate(rdToHebrew(rd), israel)) tailSlots.push(rd);
  }
  if (tailSlots.length === 1) combined.add(COMBINABLE.nitzavim);
  else if (tailSlots.length !== 2) throw new Error(`parasha: unexpected tail slots ${tailSlots.length} for year ${year}`);

  // Assign portions 1..53 (Bereshit..Ha'azinu) to reading Saturdays from
  // Bereshit through the last tail slot. Vezot Haberakhah (54) is read on
  // Simchat Torah, not on a regular Shabbat.
  const schedule = new Map();
  let portion = 0; // 0-based index into PARASHIYOT
  const lastRD = tailSlots[tailSlots.length - 1];
  for (let rd = bereshitRD; rd <= lastRD; rd += 7) {
    if (isFestivalShabbatDate(rdToHebrew(rd), israel)) continue;
    if (portion > 52) throw new Error(`parasha: ran out of portions in year ${year}`);
    if (combined.has(portion)) {
      schedule.set(rd, [portion, portion + 1]);
      portion += 2;
    } else {
      schedule.set(rd, [portion]);
      portion += 1;
    }
  }
  if (portion !== 53) throw new Error(`parasha: schedule for ${year} ended at portion ${portion}, expected 53`);
  return schedule;
}

// parashaForShabbat(gregorianDate, {israel})
// If the date is not a Saturday, the upcoming Saturday is used (the date
// actually used is returned in `date`). Returns null on a festival Shabbat
// (Yom Tov / Chol HaMoed, when the regular portion is not read).
export function parashaForShabbat(gregorianDate, opts = {}) {
  const israel = !!opts.israel;
  const g = normalizeGregorianDate(gregorianDate);
  let rd = gregorianToRD(g.year, g.month, g.day);
  while (rdWeekday(rd) !== 6) rd += 1;
  const hebrewDate = rdToHebrew(rd);
  if (isFestivalShabbatDate(hebrewDate, israel)) return null;
  // The cycle is that of the Hebrew year in which Bereshit fell; for
  // Nitzavim..Ha'azinu (Elul/Tishrei) that is the previous Hebrew year.
  for (const year of [hebrewDate.year, hebrewDate.year - 1]) {
    const schedule = buildParashaSchedule(year, israel);
    if (schedule.has(rd)) {
      const indices = schedule.get(rd);
      const names = indices.map((i) => PARASHIYOT[i]);
      return {
        parasha: names.join('-'),
        portions: names,
        combined: names.length > 1,
        hebrewDate,
        date: rdToGregorian(rd),
        israel,
      };
    }
  }
  return null;
}

/* ------------------------------------------------------------------- solar */

// NOAA solar equations. All angles in degrees unless noted.
const DEG = Math.PI / 180;
const sinD = (d) => Math.sin(d * DEG);
const cosD = (d) => Math.cos(d * DEG);
const tanD = (d) => Math.tan(d * DEG);

// Solar declination and equation of time for a Julian day.
function solarPosition(julianDay) {
  const t = (julianDay - 2451545.0) / 36525; // Julian centuries from J2000
  const meanLong = ((280.46646 + t * (36000.76983 + 0.0003032 * t)) % 360 + 360) % 360;
  const meanAnomaly = 357.52911 + t * (35999.05029 - 0.0001537 * t);
  const eccentricity = 0.016708634 - t * (0.000042037 + 0.0000001267 * t);
  const eqCentre = sinD(meanAnomaly) * (1.914602 - t * (0.004817 + 0.000014 * t))
    + sinD(2 * meanAnomaly) * (0.019993 - 0.000101 * t)
    + sinD(3 * meanAnomaly) * 0.000289;
  const trueLong = meanLong + eqCentre;
  const omega = 125.04 - 1934.136 * t;
  const apparentLong = trueLong - 0.00569 - 0.00478 * sinD(omega);
  const meanObliquity = 23 + (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60;
  const obliquity = meanObliquity + 0.00256 * cosD(omega);
  const declination = Math.asin(sinD(obliquity) * sinD(apparentLong)) / DEG;
  const varY = tanD(obliquity / 2) ** 2;
  const eqTimeMinutes = 4 / DEG * (varY * sinD(2 * meanLong)
    - 2 * eccentricity * sinD(meanAnomaly)
    + 4 * eccentricity * varY * sinD(meanAnomaly) * cosD(2 * meanLong)
    - 0.5 * varY * varY * sinD(4 * meanLong)
    - 1.25 * eccentricity * eccentricity * sinD(2 * meanAnomaly));
  return { declination, eqTimeMinutes };
}

function julianDayAtUTC(year, month, day, utcMinutes) {
  // Julian day for a Gregorian date at a UTC time-of-day.
  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  const jdn = day + Math.floor((153 * m + 2) / 5) + 365 * y
    + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) - 32045;
  return jdn - 0.5 + utcMinutes / 1440;
}

// UTC minutes (from UTC midnight of the given Gregorian date; may fall
// outside 0..1440 for far east/west longitudes, which is correct: the
// instant belongs to the local date at that longitude) at which the sun
// crosses `zenith` degrees, in the morning (rising=true) or evening.
// Returns null when the sun never reaches that zenith that day.
function sunCrossingUTCMinutes(date, lat, lon, zenith, rising) {
  let utcMinutes = 720 - 4 * lon; // initial guess: local apparent noon
  for (let i = 0; i < 3; i += 1) {
    const { declination, eqTimeMinutes } = solarPosition(
      julianDayAtUTC(date.year, date.month, date.day, utcMinutes),
    );
    const cosHA = cosD(zenith) / (cosD(lat) * cosD(declination)) - tanD(lat) * tanD(declination);
    if (cosHA < -1 || cosHA > 1) return null; // sun stays above/below this angle
    const hourAngle = Math.acos(cosHA) / DEG;
    const solarNoon = 720 - 4 * lon - eqTimeMinutes;
    utcMinutes = rising ? solarNoon - 4 * hourAngle : solarNoon + 4 * hourAngle;
  }
  return utcMinutes;
}

function utcMinutesToDate(date, utcMinutes) {
  if (utcMinutes === null || !Number.isFinite(utcMinutes)) return null;
  return new Date(Date.UTC(date.year, date.month - 1, date.day) + utcMinutes * 60000);
}

// solarTimes(date, lat, lon, tz, opts?) -> {sunrise, sunset, solarNoon,
//   dawn, dusk, ...} as Date objects or null.
// `date` is the local calendar date at the location; `tz` is its IANA
// timezone (used for validation/documentation — the instants themselves are
// determined by lat/lon/date). opts.elevation (metres) lowers the horizon
// for sunrise/sunset only; default sea level, as most zmanim opinions use.
// dawn = alot hashachar angle (sun 16.1° below horizon), dusk = tzeit
// angle (8.5° below); both null when the sun never gets that low (e.g.
// London around the summer solstice).
export function solarTimes(dateInput, lat, lon, tz, opts = {}) {
  const date = normalizeGregorianDate(dateInput);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) throw new RangeError(`Invalid latitude: ${lat}`);
  if (!Number.isFinite(lon) || lon < -180 || lon > 180) throw new RangeError(`Invalid longitude: ${lon}`);
  const elevation = opts.elevation ?? 0;
  const horizonDip = elevation > 0 ? 0.0347 * Math.sqrt(elevation) : 0;
  const sunriseZenith = 90.833 + horizonDip;
  const at = (zenith, rising) => utcMinutesToDate(date, sunCrossingUTCMinutes(date, lat, lon, zenith, rising));
  const sunrise = at(sunriseZenith, true);
  const sunset = at(sunriseZenith, false);
  // Solar noon: midpoint of sunrise/sunset when both exist, else from the
  // equation of time directly.
  let solarNoon = null;
  if (sunrise && sunset) {
    solarNoon = new Date((sunrise.getTime() + sunset.getTime()) / 2);
  } else {
    const { eqTimeMinutes } = solarPosition(julianDayAtUTC(date.year, date.month, date.day, 720 - 4 * lon));
    solarNoon = utcMinutesToDate(date, 720 - 4 * lon - eqTimeMinutes);
  }
  return {
    date,
    tz: tz ?? null,
    sunrise,
    sunset,
    solarNoon,
    dawn: at(90 + 16.1, true), // alot hashachar, 16.1°
    dusk: at(90 + 8.5, false), // tzeit hakochavim, 8.5°
    misheyakir: at(90 + 11.5, true),
    alot: at(90 + 16.1, true),
    tzeit: at(90 + 8.5, false),
  };
}

// Offset (minutes east of UTC) of an IANA timezone at an instant, via Intl.
export function timezoneOffsetMinutes(tz, instant = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(instant);
  const get = (type) => Number(parts.find((p) => p.type === type).value);
  const asUTC = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour') % 24, get('minute'), get('second'));
  return Math.round((asUTC - instant.getTime()) / 60000);
}

/* ------------------------------------------------------------------ zmanim */

const MIN = 60000;
const addMinutes = (date, minutes) => (date ? new Date(date.getTime() + minutes * MIN) : null);

// Sha'ah zmanit (proportional hour) lengths in minutes.
export function shaahZmanit(dateInput, lat, lon, tz, opts = {}) {
  const s = solarTimes(dateInput, lat, lon, tz, opts);
  if (!s.sunrise || !s.sunset) return { graMinutes: null, mgaMinutes: null, sunrise: s.sunrise, sunset: s.sunset };
  const dayMinutes = (s.sunset - s.sunrise) / MIN;
  return {
    graMinutes: dayMinutes / 12, // sunrise -> sunset
    mgaMinutes: (dayMinutes + 144) / 12, // (sunrise-72) -> (sunset+72)
    sunrise: s.sunrise,
    sunset: s.sunset,
  };
}

// zmanim(date, lat, lon, tz, opts?) -> ordered
//   [{id, name, hebrew, time: Date|null, opinion, note}]
// opts: {elevation, havdalahMinutes} (havdalahMinutes only affects which
// tzeit entry is flagged `recommended` for havdalah; all are listed).
// A null time means the sun does not reach that angle on that date there.
export function zmanim(dateInput, lat, lon, tz, opts = {}) {
  const date = normalizeGregorianDate(dateInput);
  const s = solarTimes(date, lat, lon, tz, opts);
  const { sunrise, sunset } = s;
  const graHour = sunrise && sunset ? (sunset - sunrise) / 12 : null; // ms
  const mgaStart = addMinutes(sunrise, -72);
  const mgaEnd = addMinutes(sunset, 72);
  const mgaHour = sunrise && sunset ? (mgaEnd - mgaStart) / 12 : null;
  const gra = (hours) => (sunrise && graHour ? new Date(sunrise.getTime() + hours * graHour) : null);
  const mga = (hours) => (mgaStart && mgaHour ? new Date(mgaStart.getTime() + hours * mgaHour) : null);
  const fmtHour = (ms) => (ms ? `${(ms / MIN).toFixed(1)} min` : 'n/a');

  const entries = [
    { id: 'alot', name: 'Alot Hashachar', hebrew: 'עלות השחר', time: s.alot, opinion: 'Sun 16.1° below horizon', note: 'Dawn; earliest time for most daytime mitzvot.' },
    { id: 'misheyakir', name: 'Misheyakir', hebrew: 'משיכיר', time: s.misheyakir, opinion: 'Sun 11.5° below horizon', note: 'Earliest time for tallit and tefillin (commonly cited angle).' },
    { id: 'netz', name: 'Netz Hachamah (sunrise)', hebrew: 'הנץ החמה', time: sunrise, opinion: 'Sunrise', note: 'Ideal time for the Amidah of Shacharit.' },
    { id: 'sof-shema-mga', name: 'Sof Zman Shema (MGA)', hebrew: 'סוף זמן קריאת שמע', time: mga(3), opinion: 'Magen Avraham: day = alot (72 min before sunrise) to tzeit (72 min after sunset)', note: `Sha'ah zmanit (MGA) = ${fmtHour(mgaHour)}.` },
    { id: 'sof-shema-gra', name: 'Sof Zman Shema (GRA)', hebrew: 'סוף זמן קריאת שמע', time: gra(3), opinion: 'Vilna Gaon / Baal HaTanya: day = sunrise to sunset', note: `Sha'ah zmanit (GRA) = ${fmtHour(graHour)}.` },
    { id: 'sof-tefillah-mga', name: 'Sof Zman Tefillah (MGA)', hebrew: 'סוף זמן תפילה', time: mga(4), opinion: 'Magen Avraham (72-minute day)', note: 'Latest time for the Shacharit Amidah by this opinion.' },
    { id: 'sof-tefillah-gra', name: 'Sof Zman Tefillah (GRA)', hebrew: 'סוף זמן תפילה', time: gra(4), opinion: 'Vilna Gaon / Baal HaTanya (sunrise–sunset day)', note: 'Latest time for the Shacharit Amidah by this opinion.' },
    { id: 'chatzot', name: 'Chatzot Hayom (midday)', hebrew: 'חצות היום', time: s.solarNoon, opinion: 'Solar noon', note: 'Midpoint of sunrise and sunset.' },
    { id: 'mincha-gedolah', name: 'Mincha Gedolah', hebrew: 'מנחה גדולה', time: gra(6.5), opinion: 'GRA proportional hours', note: 'Earliest time for Mincha.' },
    { id: 'mincha-ketanah', name: 'Mincha Ketanah', hebrew: 'מנחה קטנה', time: gra(9.5), opinion: 'GRA proportional hours', note: 'Preferred earliest time for Mincha.' },
    { id: 'plag', name: 'Plag Hamincha', hebrew: 'פלג המנחה', time: gra(10.75), opinion: 'GRA proportional hours', note: 'Earliest time for Maariv / accepting Shabbat (some opinions).' },
    { id: 'shkiah', name: 'Shkiah (sunset)', hebrew: 'שקיעה', time: sunset, opinion: 'Sunset', note: 'Beginning of bein hashmashot (twilight).' },
    { id: 'tzeit-8-5', name: 'Tzeit Hakochavim', hebrew: 'צאת הכוכבים', time: s.tzeit, opinion: 'Sun 8.5° below horizon', note: 'Nightfall by the degree-based opinion.' },
    { id: 'tzeit-42', name: 'Tzeit (42 minutes)', hebrew: 'צאת הכוכבים', time: addMinutes(sunset, 42), opinion: 'Fixed 42 minutes after sunset', note: 'Common havdalah opinion.' },
    { id: 'tzeit-50', name: 'Tzeit (50 minutes)', hebrew: 'צאת הכוכבים', time: addMinutes(sunset, 50), opinion: 'Fixed 50 minutes after sunset', note: 'Common havdalah opinion.' },
    { id: 'tzeit-72', name: 'Tzeit (72 minutes, Rabbeinu Tam)', hebrew: 'צאת הכוכבים', time: addMinutes(sunset, 72), opinion: 'Fixed 72 minutes after sunset (Rabbeinu Tam)', note: 'Latest nightfall opinion.' },
  ];
  if (opts.havdalahMinutes) {
    const match = entries.find((e) => e.id === `tzeit-${opts.havdalahMinutes}`);
    if (match) match.recommended = true;
  }
  return entries;
}

// shabbatTimes(fridayDate, lat, lon, tz, {candleMinutes=18, havdalah, elevation})
// havdalah: minutes after Saturday sunset (42/50/72) or 'degrees' for 8.5°.
// Festival candle-lighting/havdalah are left to the caller (see holidays).
export function shabbatTimes(fridayInput, lat, lon, tz, opts = {}) {
  const friday = normalizeGregorianDate(fridayInput);
  const candleMinutes = opts.candleMinutes ?? 18;
  const friSolar = solarTimes(friday, lat, lon, tz, opts);
  const saturdayRD = gregorianToRD(friday.year, friday.month, friday.day) + 1;
  const saturday = rdToGregorian(saturdayRD);
  const satSolar = solarTimes(saturday, lat, lon, tz, opts);
  const havdalahOpt = opts.havdalah ?? 42;
  const havdalah = havdalahOpt === 'degrees'
    ? satSolar.tzeit
    : addMinutes(satSolar.sunset, Number(havdalahOpt));
  return {
    friday,
    saturday,
    candle: addMinutes(friSolar.sunset, -candleMinutes),
    candleMinutes,
    sunsetFriday: friSolar.sunset,
    sunsetSaturday: satSolar.sunset,
    havdalah,
    havdalahOpinion: havdalahOpt === 'degrees' ? 'Sun 8.5° below horizon' : `${havdalahOpt} minutes after sunset`,
    parasha: parashaForShabbat(saturday, { israel: !!opts.israel }),
  };
}

/* ---------------------------------------------------------------- gematria */

// Letter table: [letter, name, hechrachi value, ordinal position].
// Final forms (ךםןףץ) carry the same hechrachi/katan/ordinal values as
// their regular forms in the standard system used here.
const LETTERS = [
  ['א', 'Alef', 1], ['ב', 'Bet', 2], ['ג', 'Gimel', 3], ['ד', 'Dalet', 4],
  ['ה', 'He', 5], ['ו', 'Vav', 6], ['ז', 'Zayin', 7], ['ח', 'Chet', 8],
  ['ט', 'Tet', 9], ['י', 'Yod', 10], ['כ', 'Kaf', 20], ['ל', 'Lamed', 30],
  ['מ', 'Mem', 40], ['נ', 'Nun', 50], ['ס', 'Samekh', 60], ['ע', 'Ayin', 70],
  ['פ', 'Pe', 80], ['צ', 'Tzadi', 90], ['ק', 'Qof', 100], ['ר', 'Resh', 200],
  ['ש', 'Shin', 300], ['ת', 'Tav', 400],
];
const FINALS = { 'ך': 'כ', 'ם': 'מ', 'ן': 'נ', 'ף': 'פ', 'ץ': 'צ' };
const LETTER_INFO = new Map(LETTERS.map(([letter, name, value], i) => [letter, { letter, name, value, ordinal: i + 1 }]));
for (const [final, regular] of Object.entries(FINALS)) {
  const info = LETTER_INFO.get(regular);
  LETTER_INFO.set(final, { letter: final, name: `${info.name} (final)`, value: info.value, ordinal: info.ordinal, final: true });
}
const ALPHABET = LETTERS.map(([l]) => l);
// Atbash: first <-> last, second <-> second-last, …
const ATBASH = new Map(ALPHABET.map((l, i) => [l, ALPHABET[21 - i]]));
// Albam: first half <-> second half (א<->ל, ב<->מ, …).
const ALBAM = new Map(ALPHABET.map((l, i) => [l, ALPHABET[(i + 11) % 22]]));

const NIKUD_RE = /[\u05B0-\u05BD\u05BF\u05C1\u05C2\u05C4-\u05C7]/g;
const TEAMIM_RE = /[\u0591-\u05AF]/g;

export function stripNikud(text) {
  return String(text).replace(NIKUD_RE, '');
}

export function stripTeamim(text) {
  return String(text).replace(TEAMIM_RE, '');
}

const NIKUD_NAMES = {
  '\u05B0': 'Sheva', '\u05B1': 'Chataf Segol', '\u05B2': 'Chataf Patach',
  '\u05B3': 'Chataf Qamats', '\u05B4': 'Chiriq', '\u05B5': 'Tzere',
  '\u05B6': 'Segol', '\u05B7': 'Patach', '\u05B8': 'Qamats', '\u05B9': 'Cholam',
  '\u05BA': 'Cholam (haser)', '\u05BB': 'Qubuts', '\u05BC': 'Dagesh',
  '\u05BD': 'Meteg', '\u05BF': 'Rafe', '\u05C1': 'Shin dot', '\u05C2': 'Sin dot',
  '\u05C4': 'Upper dot', '\u05C5': 'Lower dot', '\u05C7': 'Qamats Qatan',
};

export function inspectNikud(text) {
  const str = String(text);
  const counts = {};
  let nikud = 0;
  let teamim = 0;
  let letters = 0;
  let finals = 0;
  for (const ch of str) {
    if (LETTER_INFO.has(ch)) {
      letters += 1;
      if (FINALS[ch]) finals += 1;
    } else if (NIKUD_NAMES[ch]) {
      nikud += 1;
      counts[NIKUD_NAMES[ch]] = (counts[NIKUD_NAMES[ch]] ?? 0) + 1;
    } else if (/[\u0591-\u05AF]/.test(ch)) {
      teamim += 1;
    }
  }
  return {
    letters,
    finals,
    nikud,
    teamim,
    counts,
    hasNikud: nikud > 0,
    hasTeamim: teamim > 0,
    stripped: stripTeamim(stripNikud(str)),
  };
}

function katanValue(value) {
  let v = value;
  while (v >= 10) v = String(v).split('').reduce((a, d) => a + Number(d), 0);
  return v;
}

// gematria(text) -> {hechrachi, katan, ordinal, atbash, albam, breakdown}
// atbash/albam are the transformed strings; breakdown lists each Hebrew
// letter with its values. Non-Hebrew characters are ignored for totals
// (and passed through unchanged in atbash/albam).
export function gematria(text) {
  const str = stripTeamim(stripNikud(String(text)));
  let hechrachi = 0;
  let katan = 0;
  let ordinal = 0;
  let atbash = '';
  let albam = '';
  const breakdown = [];
  for (const ch of str) {
    const info = LETTER_INFO.get(ch);
    if (!info) {
      atbash += ch;
      albam += ch;
      continue;
    }
    const regular = FINALS[ch] ?? ch;
    const k = katanValue(info.value);
    hechrachi += info.value;
    katan += k;
    ordinal += info.ordinal;
    const atbashLetter = ATBASH.get(regular);
    const albamLetter = ALBAM.get(regular);
    atbash += atbashLetter;
    albam += albamLetter;
    breakdown.push({
      letter: ch,
      name: info.name,
      value: info.value,
      hechrachi: info.value,
      katan: k,
      ordinal: info.ordinal,
      atbash: atbashLetter,
      albam: albamLetter,
      final: !!FINALS[ch],
    });
  }
  return { hechrachi, katan, ordinal, atbash, albam, breakdown };
}

/* ------------------------------------------- anniversaries: yahrzeit etc */

// Hebrew anniversaries do not always land on the same month/day: Adar in
// leap vs common years, and 30 Cheshvan / 30 Kislev in years where that
// month has only 29 days. The rules below follow the widely used calendar
// conventions; where opinions differ (notably a yahrzeit for someone who
// died in Adar of a common year, observed in Adar I or Adar II of a leap
// year, and 30 Cheshvan/Kislev cases) the alternative is returned in
// `alternatives` and labelled — check local custom / ask a rav.
//
// kind: 'birthday' (incl. bar/bat mitzvah) or 'yahrzeit'.
export function hebrewAnniversaryInYear(original, targetYear, kind = 'birthday') {
  const orig = validateHebrew(original);
  if (!Number.isInteger(targetYear)) throw new RangeError(`Invalid target year: ${targetYear}`);
  const leapOrig = isHebrewLeapYear(orig.year);
  const leapTarget = isHebrewLeapYear(targetYear);
  let month = orig.month;
  let day = orig.day;
  let note = '';
  const alternatives = [];
  const alt = (m, d, label) => {
    const h = { year: targetYear, month: m, day: d };
    alternatives.push({ label, hebrew: { ...h, monthName: monthName(targetYear, m) }, gregorian: rdToGregorian(hebrewToRD(targetYear, m, d)) });
  };

  if (orig.month === 13 && !leapTarget) {
    month = 12;
    note = 'Adar II does not exist in a common year, so the anniversary falls in Adar.';
  } else if (orig.month === 12 && leapOrig && !leapTarget) {
    month = 12;
    note = 'Adar I in a leap year corresponds to Adar in a common year.';
  } else if (orig.month === 12 && !leapOrig && leapTarget) {
    // Adar (common) -> leap year: birthday/bar mitzvah is Adar II (the
    // "real" Adar for Purim); yahrzeit practice varies Adar I / Adar II.
    month = 13;
    if (kind === 'yahrzeit') {
      note = 'Died in Adar of a common year: shown in Adar II; some observe Adar I, or both — check local custom.';
      alt(12, Math.min(day, hebrewMonthLength(targetYear, 12)), 'Adar I (alternative custom)');
    } else {
      note = 'Born in Adar of a common year: in a leap year the birthday falls in Adar II.';
    }
  } else if (orig.month === 12 && leapOrig && leapTarget) {
    note = 'Adar I in both years.';
  }

  // Day 30 of a month that has only 29 days this year (30 Cheshvan,
  // 30 Kislev, or 30 Adar I -> common-year Adar).
  if (day === 30 && hebrewMonthLength(targetYear, month) === 29) {
    const order = monthOrder(targetYear);
    const nextMonth = order[(order.indexOf(month) + 1) % order.length];
    const nextYear = nextMonth === 7 ? targetYear + 1 : targetYear;
    const thisName = monthName(targetYear, month);
    note = `${thisName} has only 29 days in ${targetYear}, so there is no 30 ${thisName} this year; shown on 1 ${monthName(nextYear, nextMonth)}. Some observe the last day of ${thisName} (29 ${thisName}) instead — opinions/customs vary.`;
    alternatives.push({
      label: `29 ${thisName} (alternative custom)`,
      hebrew: { year: targetYear, month, day: 29, monthName: thisName },
      gregorian: rdToGregorian(hebrewToRD(targetYear, month, 29)),
    });
    const h = { year: nextYear, month: nextMonth, day: 1 };
    return {
      hebrew: { ...h, monthName: monthName(nextYear, nextMonth) },
      gregorian: rdToGregorian(hebrewToRD(nextYear, nextMonth, 1)),
      note, alternatives, kind,
    };
  }

  const h = { year: targetYear, month, day };
  return {
    hebrew: { ...h, monthName: monthName(targetYear, month) },
    gregorian: rdToGregorian(hebrewToRD(targetYear, month, day)),
    note, alternatives, kind,
  };
}

function anniversaryList(original, kind, count, fromGregorian) {
  const orig = validateHebrew(original);
  const fromRD = fromGregorian ? (() => { const g = normalizeGregorianDate(fromGregorian); return gregorianToRD(g.year, g.month, g.day); })() : null;
  const out = [];
  for (let year = orig.year + 1; out.length < count && year < orig.year + 400; year += 1) {
    const ann = hebrewAnniversaryInYear(orig, year, kind);
    const rd = gregorianToRD(ann.gregorian.year, ann.gregorian.month, ann.gregorian.day);
    if (fromRD !== null && rd < fromRD) continue;
    out.push({
      ...ann,
      hebrewYear: year,
      yearsSince: year - orig.year,
      weekday: rdWeekday(rd),
      iso: `${String(ann.gregorian.year).padStart(4, '0')}-${String(ann.gregorian.month).padStart(2, '0')}-${String(ann.gregorian.day).padStart(2, '0')}`,
    });
  }
  return out;
}

// Next `count` yahrzeits (from `fromGregorian`, default: from the first
// anniversary). Death date is a Hebrew date {year, month, day}.
export function yahrzeitDates(deathHebrew, count = 10, fromGregorian = null) {
  return anniversaryList(deathHebrew, 'yahrzeit', count, fromGregorian);
}

// Next `count` Hebrew birthdays (from `fromGregorian` if given).
export function hebrewBirthdayDates(birthHebrew, count = 10, fromGregorian = null) {
  return anniversaryList(birthHebrew, 'birthday', count, fromGregorian)
    .map((b) => ({ ...b, age: b.yearsSince }));
}

// Bar mitzvah (13th Hebrew birthday) / bat mitzvah (12th) from a Hebrew
// birth date. opts: {type:'bar'|'bat', israel}. The Shabbat returned is
// the first Saturday on/after the birthday (the usual celebration Shabbat
// is on/after, since the child must already be of age); its parasha may be
// null on a festival Shabbat.
export function barBatMitzvah(birthHebrew, opts = {}) {
  const birth = validateHebrew(birthHebrew);
  const type = opts.type === 'bat' ? 'bat' : 'bar';
  const age = type === 'bat' ? 12 : 13;
  const targetYear = birth.year + age;
  const ann = hebrewAnniversaryInYear(birth, targetYear, 'birthday');
  const rd = gregorianToRD(ann.gregorian.year, ann.gregorian.month, ann.gregorian.day);
  let shabbatRD = rd;
  while (rdWeekday(shabbatRD) !== 6) shabbatRD += 1;
  const shabbat = rdToGregorian(shabbatRD);
  return {
    type, age,
    birth: { ...birth, monthName: monthName(birth.year, birth.month) },
    hebrew: ann.hebrew,
    gregorian: ann.gregorian,
    weekday: rdWeekday(rd),
    note: ann.note,
    alternatives: ann.alternatives,
    shabbat,
    shabbatHebrew: rdToHebrew(shabbatRD),
    parasha: parashaForShabbat(shabbat, { israel: !!opts.israel }),
  };
}

/* ------------------------------------------------ molad & Kiddush Levana */

// Mean lunation: 29d 12h 793 parts (1 part = 1/1080 hour = 3⅓ seconds).
// Molad of a month: months elapsed since the epoch molad (molad tohu),
// counted to Tishrei of the year plus the month's position in the year.
// The molad "day" is the Hebrew day, beginning at 18:00 the civil evening
// before; `hours`/`parts` are counted from that 18:00 (the announced
// form, Jerusalem time). The UTC instant uses a fixed UTC+2 for Jerusalem
// mean time and is approximate to a few minutes — fine for Kiddush Levana
// windows, which are in any case opinion-dependent.
function monthsBeforeTishrei(year) {
  return Math.floor((235 * year - 234) / 19);
}

export function molad(year, month) {
  if (!Number.isInteger(year) || !Number.isInteger(month)) throw new RangeError('molad expects (year, month)');
  const order = monthOrder(year);
  const idx = order.indexOf(month);
  if (idx === -1) throw new RangeError(`No month ${month} in Hebrew year ${year}${month === 13 ? ' (not a leap year)' : ''}`);
  const months = monthsBeforeTishrei(year) + idx;
  const totalParts = 12084 + 13753 * months; // parts beyond 29d per lunation, plus epoch offset
  const rawDay = 29 * months + Math.floor(totalParts / 25920);
  const partsOfDay = totalParts % 25920;
  const hours = Math.floor(partsOfDay / 1080);
  const parts = partsOfDay % 1080;
  const moladRD = HEBREW_EPOCH_RD + rawDay; // Hebrew day of the molad
  const civilRD = hours >= 6 ? moladRD : moladRD - 1; // 18:00 + hours crosses midnight at 6h
  const civil = rdToGregorian(civilRD);
  const minutesOfCivilDay = (18 * 60 + hours * 60 + parts / 18) % 1440;
  // Approximate UTC instant: Jerusalem clock (18:00-based) at fixed UTC+2.
  const utcMs = Date.UTC(civil.year, civil.month - 1, civil.day)
    + (minutesOfCivilDay - 120) * 60000;
  return {
    year, month, monthName: monthName(year, month),
    weekday: rdWeekday(moladRD), // Hebrew day of week, 0=Sunday
    hours, parts, partsOfDay,
    civilDate: civil,
    civilMinutes: minutesOfCivilDay,
    instant: new Date(utcMs),
    announced: `${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Shabbat'][rdWeekday(moladRD)]}, ${hours} hours and ${parts} parts`,
  };
}

// Kiddush Levana window for a month: earliest 3 days (some: 7 days) after
// the molad; latest half a lunation after the molad (14d 18h 22m approx).
// Returns instants (approx, Jerusalem-based molad) plus the Hebrew dates
// of the window ends. Opinions vary — this is a guide, not a psak.
export function kiddushLevana(year, month) {
  const m = molad(year, month);
  const halfLunationMs = (14 * 24 * 60 + 18 * 60 + 22) * 60000;
  const earliest3 = new Date(m.instant.getTime() + 3 * 86400000);
  const earliest7 = new Date(m.instant.getTime() + 7 * 86400000);
  const latest = new Date(m.instant.getTime() + halfLunationMs);
  const hebrewOf = (date) => rdToHebrew(gregorianToRD(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate()));
  return {
    molad: m,
    earliest3Days: earliest3,
    earliest7Days: earliest7,
    latest,
    earliestHebrew: hebrewOf(earliest3),
    latestHebrew: hebrewOf(latest),
    note: 'Earliest: 3 full days after the molad (some wait 7 days, especially in Tishrei/Av customs vary). Latest: half a lunation after the molad (14 days, 18 hours, 22 minutes approx). Said at night when the moon is visible; opinions and customs vary.',
  };
}

// Birkat HaChamah: once every 28 years (the solar cycle / tekufat Nisan
// returning to Wednesday morning). Last: 8 April 2009; next: 8 April 2037.
// Gregorian dates drift by a day in some later cycles; treat far-future
// results as approximate and verify nearer the time.
export function nextBirkatHaChamah(fromGregorian) {
  const from = fromGregorian ? normalizeGregorianDate(fromGregorian) : (() => { const d = new Date(); return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() }; })();
  const fromRD = gregorianToRD(from.year, from.month, from.day);
  let year = 2009;
  while (gregorianToRD(year, 4, 8) < fromRD) year += 28;
  while (gregorianToRD(year - 28, 4, 8) >= fromRD) year -= 28;
  const date = { year, month: 4, day: 8 };
  return {
    date,
    hebrew: rdToHebrew(gregorianToRD(year, 4, 8)),
    cycleYears: 28,
    note: 'Birkat HaChamah is said once every 28 years, on the morning the sun returns to its place in the cycle (tekufat Nisan). Next after 2009 is 8 April 2037. Verify the exact morning locally nearer the time.',
  };
}

export { DAF_YOMI_TRACTATES };
