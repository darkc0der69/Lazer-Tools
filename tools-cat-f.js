// Category F tools (75-88) Finance, Math & Converters for vorhand.co.uk.
// Vanilla ES module: no external dependencies, no network requests, and no
// dynamic code execution. Pure functions are DOM-free and node-testable;
// mountCatF builds the UI. Currency rates and calculator history are stored
// only in this browser's localStorage when the user edits / uses them.

export const CAT_F_IDS = [
  'split-bill-tip-and-vat-sales-tax-calculator',
  'unit-and-custom-currency-converter',
  'compound-interest-and-savings-growth-calculator',
  'loan-mortgage-and-auto-finance-emi-calculator',
  'discount-markup-and-profit-margin-calculator',
  'percentage-and-ratio-calculator',
  'freelance-hourly-day-rate-and-invoice-total-calculator',
  'fuel-cost-and-ev-charging-trip-calculator',
  'scientific-and-expression-calculator-with-history',
  'statistics-and-dataset-analyzer',
  'roman-numeral-and-number-to-words-converter',
  'date-difference-and-working-days-calculator',
  'age-and-milestone-countdown-calculator',
  'electricity-appliance-running-cost-calculator',
];

const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
export const escapeHtmlF = esc;
const num = (v, label = 'Value') => {
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`${label} must be a number.`);
  return n;
};
const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
const fmtNum = (n, dp = 2) => Number.isFinite(Number(n))
  ? Number(n).toLocaleString('en-GB', { minimumFractionDigits: dp, maximumFractionDigits: dp }) : '—';
const fmtSmart = (n) => {
  if (!Number.isFinite(Number(n))) return '—';
  const v = Number(n);
  if (v !== 0 && (Math.abs(v) >= 1e12 || Math.abs(v) < 1e-6)) return v.toExponential(6).replace(/\.?0+e/, 'e');
  return v.toLocaleString('en-GB', { maximumFractionDigits: 10 });
};
export function formatMoney(value, symbol = '£') {
  const code = { '£': 'GBP', $: 'USD', '€': 'EUR' }[symbol];
  if (code) {
    try {
      return new Intl.NumberFormat('en-GB', { style: 'currency', currency: code }).format(Number(value) || 0);
    } catch { /* fall through */ }
  }
  const v = Number(value) || 0;
  return `${v < 0 ? '-' : ''}${symbol}${fmtNum(Math.abs(v), 2)}`;
}
const money = formatMoney;

/* ================= 75. Split bill / tip / VAT ================= */

export function splitBill(opts = {}) {
  const vatMode = opts.vatMode || 'extract'; // add | extract | none
  const vatRate = vatMode === 'none' ? 0 : num(opts.vatRate ?? 20, 'VAT rate');
  const tipPercent = num(opts.tipPercent ?? 0, 'Tip percentage');
  if (vatRate < 0 || vatRate > 100) throw new Error('VAT rate must be between 0 and 100%.');
  if (tipPercent < 0 || tipPercent > 1000) throw new Error('Tip percentage looks out of range.');
  const items = Array.isArray(opts.items) ? opts.items.filter((i) => i && String(i.name ?? '').trim() !== '')
    .map((i) => ({ name: String(i.name).trim(), amount: num(i.amount, `Amount for ${i.name}`) })) : [];
  let amount = opts.amount == null || opts.amount === '' ? NaN : Number(opts.amount);
  if (items.length && (!Number.isFinite(amount) || opts.useItemTotal)) {
    amount = items.reduce((a, i) => a + i.amount, 0);
  }
  amount = num(amount, 'Bill amount');
  if (amount < 0) throw new Error('Bill amount cannot be negative.');
  if (items.some((i) => i.amount < 0)) throw new Error('Itemised amounts cannot be negative.');

  let net; let vat; let gross;
  if (vatMode === 'add') { net = amount; vat = amount * vatRate / 100; gross = net + vat; }
  else if (vatMode === 'extract') { gross = amount; net = gross / (1 + vatRate / 100); vat = gross - net; }
  else if (vatMode === 'none') { net = amount; vat = 0; gross = amount; }
  else throw new Error(`Unknown VAT mode "${vatMode}" (use add, extract or none).`);

  const tipBaseName = opts.tipOn === 'pre' ? 'pre' : 'post';
  const tipBase = tipBaseName === 'pre' ? net : gross;
  const tip = tipBase * tipPercent / 100;
  const total = gross + tip;

  // Penny-exact breakdown: round net/gross/tip, derive VAT so net+VAT=gross.
  const grossR = round2(gross); const netR = round2(net);
  const vatR = round2(grossR - netR); const tipR = round2(tip);
  const totalR = round2(grossR + tipR);
  const totalPennies = Math.round(totalR * 100);

  let shares;
  if (items.length) {
    const itemTotal = items.reduce((a, i) => a + i.amount, 0);
    if (itemTotal <= 0) throw new Error('Itemised amounts must add up to more than zero.');
    // Largest-remainder allocation so shares sum to the penny-exact total.
    const raw = items.map((i) => totalPennies * i.amount / itemTotal);
    const pennies = raw.map((v) => Math.floor(v));
    let left = totalPennies - pennies.reduce((a, v) => a + v, 0);
    const order = raw.map((v, i) => [v - Math.floor(v), i]).sort((a, b) => b[0] - a[0]);
    for (let k = 0; left > 0; k = (k + 1) % order.length) { pennies[order[k][1]] += 1; left -= 1; }
    shares = items.map((i, ix) => {
      const frac = i.amount / itemTotal;
      return {
        name: i.name, itemAmount: round2(i.amount), share: pennies[ix] / 100,
        vatShare: round2(vatR * frac), tipShare: round2(tipR * frac),
        netShare: round2(netR * frac), fraction: frac,
      };
    });
  } else {
    const people = Math.trunc(num(opts.people ?? 1, 'Number of people'));
    if (people < 1 || people > 10000) throw new Error('Number of people must be between 1 and 10,000.');
    const base = Math.floor(totalPennies / people);
    const remainder = totalPennies - base * people;
    shares = Array.from({ length: people }, (_, i) => ({
      name: `Person ${i + 1}`,
      share: (base + (i < remainder ? 1 : 0)) / 100,
      vatShare: round2(vatR / people), tipShare: round2(tipR / people),
      netShare: round2(netR / people), fraction: 1 / people,
    }));
  }
  return {
    amount: round2(amount), vatMode, vatRate, tipPercent, tipOn: tipBaseName,
    net: netR, vat: vatR, gross: grossR, tipBase: round2(tipBase), tip: tipR,
    total: totalR, people: shares.length, shares,
    sharesSum: round2(shares.reduce((a, s) => a + s.share, 0)),
  };
}
export function parseItemisedBill(text) {
  const items = [];
  for (const line of String(text || '').split('\n')) {
    const t = line.trim(); if (!t) continue;
    const m = t.match(/^(.+?)\s*[:|,]\s*(-?[\d.]+)\s*$/);
    if (!m) throw new Error(`Itemised line needs "name: amount" — check "${t}".`);
    items.push({ name: m[1].trim(), amount: Number(m[2]) });
  }
  return items;
}

/* ================= 76. Unit & currency converter ================= */

const u = (label, factor) => ({ label, factor });
export const UNITS = {
  length: { label: 'Length', base: 'm', units: {
    mm: u('Millimetres (mm)', 0.001), cm: u('Centimetres (cm)', 0.01), m: u('Metres (m)', 1),
    km: u('Kilometres (km)', 1000), in: u('Inches (in)', 0.0254), ft: u('Feet (ft)', 0.3048),
    yd: u('Yards (yd)', 0.9144), mi: u('Miles (mi)', 1609.344), nmi: u('Nautical miles', 1852),
  } },
  mass: { label: 'Mass / weight', base: 'kg', units: {
    mg: u('Milligrams (mg)', 1e-6), g: u('Grams (g)', 0.001), kg: u('Kilograms (kg)', 1),
    t: u('Tonnes (t)', 1000), oz: u('Ounces (oz)', 0.028349523125),
    lb: u('Pounds (lb)', 0.45359237), st: u('Stone (st)', 6.35029318),
    tonUS: u('US tons', 907.18474), tonUK: u('UK tons', 1016.0469088),
  } },
  temperature: { label: 'Temperature', base: 'C', units: {
    C: u('Celsius (°C)', 1), F: u('Fahrenheit (°F)', 1), K: u('Kelvin (K)', 1),
  } },
  area: { label: 'Area', base: 'm2', units: {
    cm2: u('Square cm (cm²)', 0.0001), m2: u('Square metres (m²)', 1),
    ha: u('Hectares (ha)', 10000), km2: u('Square km (km²)', 1e6),
    in2: u('Square inches (in²)', 0.00064516), ft2: u('Square feet (ft²)', 0.09290304),
    yd2: u('Square yards (yd²)', 0.83612736), acre: u('Acres', 4046.8564224),
    mi2: u('Square miles (mi²)', 2589988.110336),
  } },
  volume: { label: 'Volume', base: 'l', units: {
    ml: u('Millilitres (ml)', 0.001), cl: u('Centilitres (cl)', 0.01), l: u('Litres (L)', 1),
    m3: u('Cubic metres (m³)', 1000), tsp: u('Teaspoons (US)', 0.00492892159375),
    tbsp: u('Tablespoons (US)', 0.01478676478125), floz: u('Fluid ounces (US)', 0.0295735295625),
    cup: u('Cups (US)', 0.2365882365), pintUK: u('Pints (UK)', 0.56826125),
    pintUS: u('Pints (US)', 0.473176473), galUK: u('Gallons (UK)', 4.54609),
    galUS: u('Gallons (US)', 3.785411784), ft3: u('Cubic feet (ft³)', 28.316846592),
  } },
  speed: { label: 'Speed', base: 'mps', units: {
    mps: u('Metres/sec (m/s)', 1), kmh: u('km/h', 1 / 3.6), mph: u('mph', 0.44704),
    knot: u('Knots', 1852 / 3600), ftps: u('Feet/sec (ft/s)', 0.3048),
  } },
  pressure: { label: 'Pressure', base: 'Pa', units: {
    Pa: u('Pascals (Pa)', 1), hPa: u('Hectopascals / mbar', 100), kPa: u('Kilopascals (kPa)', 1000),
    bar: u('Bar', 100000), atm: u('Atmospheres (atm)', 101325),
    psi: u('psi', 6894.757293168), mmHg: u('mmHg / torr', 133.322387415),
  } },
  energy: { label: 'Energy', base: 'J', units: {
    J: u('Joules (J)', 1), kJ: u('Kilojoules (kJ)', 1000), cal: u('Calories (cal)', 4.184),
    kcal: u('Kilocalories (kcal)', 4184), Wh: u('Watt-hours (Wh)', 3600),
    kWh: u('Kilowatt-hours (kWh)', 3600000), BTU: u('BTU', 1055.05585262),
    MJ: u('Megajoules (MJ)', 1e6),
  } },
  data: { label: 'Data storage', base: 'B', units: {
    bit: u('Bits', 0.125), B: u('Bytes (B)', 1), KB: u('Kilobytes (KB, 1000)', 1000),
    MB: u('Megabytes (MB)', 1e6), GB: u('Gigabytes (GB)', 1e9), TB: u('Terabytes (TB)', 1e12),
    KiB: u('Kibibytes (KiB, 1024)', 1024), MiB: u('Mebibytes (MiB)', 1048576),
    GiB: u('Gibibytes (GiB)', 1073741824), TiB: u('Tebibytes (TiB)', 1099511627776),
  } },
};
export function convertUnit(value, category, from, to) {
  const v = num(value, 'Value');
  const cat = UNITS[category];
  if (!cat) throw new Error(`Unknown unit category "${category}".`);
  if (!cat.units[from]) throw new Error(`Unknown unit "${from}" for ${cat.label}.`);
  if (!cat.units[to]) throw new Error(`Unknown unit "${to}" for ${cat.label}.`);
  if (category === 'temperature') {
    const celsius = from === 'C' ? v : from === 'F' ? (v - 32) * 5 / 9 : v - 273.15;
    if (celsius < -273.1500001) throw new Error('That is below absolute zero (−273.15 °C).');
    return to === 'C' ? celsius : to === 'F' ? celsius * 9 / 5 + 32 : celsius + 273.15;
  }
  return v * cat.units[from].factor / cat.units[to].factor;
}
export const DEFAULT_FX_RATES = {
  GBP: 1, USD: 1.27, EUR: 1.17, JPY: 190, CHF: 1.12, CAD: 1.74, AUD: 1.95,
  NZD: 2.12, INR: 106, CNY: 9.2, AED: 4.66, ZAR: 23.2, PLN: 5.05, SEK: 13.4, TRY: 43,
};
export function convertCurrency(amount, from, to, rates = DEFAULT_FX_RATES) {
  const a = num(amount, 'Amount');
  const rf = Number(rates?.[from]); const rt = Number(rates?.[to]);
  if (!Number.isFinite(rf) || rf <= 0) throw new Error(`Rate for ${from} must be a positive number (units per £1).`);
  if (!Number.isFinite(rt) || rt <= 0) throw new Error(`Rate for ${to} must be a positive number (units per £1).`);
  const inGbp = a / rf;
  return { amount: a, from, to, result: inGbp * rt, inGbp, rate: rt / rf };
}

/* ================= 77. Compound interest ================= */

export function compoundGrowth(opts = {}) {
  const principal = num(opts.principal ?? 0, 'Starting amount');
  const monthly = num(opts.monthlyContribution ?? opts.monthly ?? 0, 'Monthly contribution');
  const annualRate = num(opts.annualRate ?? opts.rate ?? 0, 'Annual rate');
  const years = num(opts.years ?? 1, 'Years');
  const inflation = num(opts.inflationRate ?? opts.inflation ?? 0, 'Inflation rate');
  const compounding = opts.compounding || 'monthly';
  const ppy = { daily: 365, weekly: 52, monthly: 12, quarterly: 4, annual: 1 }[compounding];
  if (!ppy) throw new Error('Compounding must be daily, weekly, monthly, quarterly or annual.');
  if (principal < 0 || monthly < 0) throw new Error('Amounts cannot be negative.');
  if (years <= 0 || years > 100) throw new Error('Years must be between 0 and 100.');
  if (annualRate < -50 || annualRate > 200) throw new Error('Annual rate looks out of range.');
  const periodRate = annualRate / 100 / ppy;
  const contribPerPeriod = monthly * 12 / ppy;
  const totalPeriods = Math.round(years * ppy);
  const wholeYears = Math.ceil(years);
  let balance = principal; let contributions = principal;
  const rows = [{ year: 0, balance: round2(balance), contributions: round2(contributions),
    interest: 0, realBalance: round2(balance) }];
  for (let p = 1; p <= totalPeriods; p += 1) {
    balance = balance * (1 + periodRate) + contribPerPeriod;
    contributions += contribPerPeriod;
    const atYear = p % ppy === 0;
    const atEnd = p === totalPeriods;
    if (atYear || atEnd) {
      const yr = atEnd && !atYear ? years : p / ppy;
      rows.push({
        year: yr, balance: round2(balance), contributions: round2(contributions),
        interest: round2(balance - contributions),
        realBalance: round2(balance / (1 + inflation / 100) ** yr),
      });
    }
  }
  void wholeYears;
  const final = rows[rows.length - 1];
  return {
    rows, finalBalance: final.balance, totalContributions: final.contributions,
    totalInterest: final.interest, realFinalBalance: final.realBalance,
    principal, monthlyContribution: monthly, annualRate, years, compounding,
    inflationRate: inflation,
  };
}

/* ================= 78. Loan / mortgage EMI ================= */

export function loanCalc(opts = {}) {
  const amount = num(opts.amount ?? opts.principal ?? 0, 'Loan amount');
  const apr = num(opts.apr ?? opts.annualRate ?? opts.rate ?? 0, 'APR');
  const termMonths = Math.trunc(opts.termMonths != null ? num(opts.termMonths, 'Term (months)')
    : num(opts.years ?? 0, 'Term (years)') * 12 + num(opts.months ?? 0, 'Extra months'));
  const overpayment = num(opts.overpayment ?? opts.monthlyOverpayment ?? 0, 'Monthly overpayment');
  if (amount <= 0) throw new Error('Loan amount must be more than zero.');
  if (apr < 0 || apr > 100) throw new Error('APR must be between 0 and 100%.');
  if (termMonths < 1 || termMonths > 1200) throw new Error('Term must be between 1 month and 100 years.');
  if (overpayment < 0) throw new Error('Overpayment cannot be negative.');
  const r = apr / 100 / 12;
  const payment = r === 0 ? amount / termMonths
    : amount * r / (1 - (1 + r) ** -termMonths);
  const simulate = (extra) => {
    let balance = amount; let totalInterest = 0; let totalPaid = 0;
    const schedule = [];
    for (let m = 1; m <= 2400 && balance > 0.004; m += 1) {
      const interest = balance * r;
      let principalPaid = payment - interest + extra;
      if (principalPaid <= 0) throw new Error('Monthly payment does not cover the interest — increase the payment or shorten the term.');
      if (principalPaid > balance) principalPaid = balance;
      const paid = interest + principalPaid;
      balance -= principalPaid;
      totalInterest += interest; totalPaid += paid;
      schedule.push({
        month: m, payment: round2(paid), interest: round2(interest),
        principal: round2(principalPaid), balance: round2(Math.max(0, balance)),
      });
    }
    return { schedule, totalInterest: round2(totalInterest), totalPaid: round2(totalPaid),
      payoffMonths: schedule.length };
  };
  const main = simulate(overpayment);
  const baseline = overpayment > 0 ? simulate(0) : main;
  const yearly = [];
  for (let y = 0; y * 12 < main.schedule.length; y += 1) {
    const slice = main.schedule.slice(y * 12, y * 12 + 12);
    yearly.push({
      year: y + 1,
      paid: round2(slice.reduce((a, s) => a + s.payment, 0)),
      interest: round2(slice.reduce((a, s) => a + s.interest, 0)),
      principal: round2(slice.reduce((a, s) => a + s.principal, 0)),
      balance: slice[slice.length - 1].balance,
    });
  }
  return {
    amount, apr, termMonths, overpayment,
    monthlyPayment: round2(payment),
    monthlyPaymentWithOverpayment: round2(payment + overpayment),
    totalInterest: main.totalInterest, totalPaid: main.totalPaid,
    payoffMonths: main.payoffMonths,
    payoffYears: Math.floor(main.payoffMonths / 12),
    payoffExtraMonths: main.payoffMonths % 12,
    baselineInterest: baseline.totalInterest,
    interestSaved: round2(baseline.totalInterest - main.totalInterest),
    monthsSaved: baseline.payoffMonths - main.payoffMonths,
    schedule: main.schedule, yearly,
  };
}

/* ================= 79. Discount / margin ================= */

export function discountCalc(opts = {}) {
  const price = num(opts.price ?? 0, 'Price');
  if (price < 0) throw new Error('Price cannot be negative.');
  let discounts = opts.discounts ?? opts.discount ?? [];
  if (typeof discounts === 'string') discounts = discounts.split(/[,\s]+/).filter(Boolean);
  if (!Array.isArray(discounts)) discounts = [discounts];
  discounts = discounts.map((d) => num(String(d).replace('%', ''), 'Discount'));
  for (const d of discounts) if (d < 0 || d > 100) throw new Error('Each discount must be between 0 and 100%.');
  let current = price; const steps = [];
  for (const d of discounts) {
    const off = current * d / 100;
    current -= off;
    steps.push({ discount: d, amountOff: round2(off), priceAfter: round2(current) });
  }
  const vatRate = num(opts.vatRate ?? 0, 'VAT rate');
  const addVat = Boolean(opts.addVat) && vatRate > 0;
  const vat = addVat ? current * vatRate / 100 : 0;
  return {
    price: round2(price), discounts, steps,
    discountedPrice: round2(current), totalSaved: round2(price - current),
    effectiveDiscount: price > 0 ? round2((price - current) / price * 100) : 0,
    vatRate, vat: round2(vat), finalPrice: round2(current + vat),
  };
}
export function marginCalc(opts = {}) {
  const has = (k) => opts[k] != null && opts[k] !== '' && Number.isFinite(Number(opts[k]));
  let cost = has('cost') ? Number(opts.cost) : null;
  let price = has('price') ? Number(opts.price) : null;
  const marginIn = has('marginPercent') ? Number(opts.marginPercent)
    : has('margin') ? Number(opts.margin) : null;
  const markupIn = has('markupPercent') ? Number(opts.markupPercent)
    : has('markup') ? Number(opts.markup) : null;
  if (cost != null && cost < 0) throw new Error('Cost cannot be negative.');
  if (price != null && price < 0) throw new Error('Price cannot be negative.');
  if (cost != null && price == null && marginIn != null) {
    if (marginIn >= 100) throw new Error('Margin must be under 100% to work out a price from cost.');
    price = cost / (1 - marginIn / 100);
  } else if (cost != null && price == null && markupIn != null) {
    price = cost * (1 + markupIn / 100);
  } else if (price != null && cost == null && marginIn != null) {
    cost = price * (1 - marginIn / 100);
  } else if (price != null && cost == null && markupIn != null) {
    if (markupIn <= -100) throw new Error('Markup must be above −100%.');
    cost = price / (1 + markupIn / 100);
  }
  if (cost == null || price == null) {
    throw new Error('Give cost + price, or one of them plus a margin % or markup %.');
  }
  const profit = price - cost;
  return {
    cost: round2(cost), price: round2(price), profit: round2(profit),
    marginPercent: price !== 0 ? round2(profit / price * 100) : 0,
    markupPercent: cost !== 0 ? round2(profit / cost * 100) : 0,
  };
}
export function breakevenCalc(opts = {}) {
  const fixed = num(opts.fixedCosts ?? opts.fixed ?? 0, 'Fixed costs');
  const price = num(opts.price ?? 0, 'Selling price per unit');
  const variable = num(opts.variableCost ?? opts.variable ?? 0, 'Variable cost per unit');
  const contribution = price - variable;
  if (contribution <= 0) throw new Error('Price must be above variable cost per unit, or you never break even.');
  const units = fixed / contribution;
  return { fixedCosts: fixed, price, variableCost: variable,
    contributionPerUnit: round2(contribution), units, unitsRoundedUp: Math.ceil(units),
    revenueAtBreakeven: round2(Math.ceil(units) * price) };
}

/* ================= 80. Percentage & ratio ================= */

export function percentCalc(opts = {}) {
  const x = num(opts.x ?? 0, 'First number (x)');
  const y = num(opts.y ?? 0, 'Second number (y)');
  return {
    x, y,
    xPercentOfY: x / 100 * y,
    xAsPercentOfY: y === 0 ? null : x / y * 100,
    yAsPercentOfX: x === 0 ? null : y / x * 100,
    changeFromXToY: x === 0 ? null : (y - x) / Math.abs(x) * 100,
    changeFromYToX: y === 0 ? null : (x - y) / Math.abs(y) * 100,
    xPlusYPercent: x * (1 + y / 100),
    xMinusYPercent: x * (1 - y / 100),
    yPlusXPercent: y * (1 + x / 100),
    yMinusXPercent: y * (1 - x / 100),
    difference: y - x,
  };
}
export const percentOf = (pct, value) => num(pct) / 100 * num(value);
export const whatPercent = (part, whole) => {
  if (Number(whole) === 0) throw new Error('Cannot divide by zero.');
  return num(part) / num(whole) * 100;
};
export const percentChange = (from, to) => {
  if (Number(from) === 0) throw new Error('Percentage change from zero is undefined.');
  return (num(to) - num(from)) / Math.abs(num(from)) * 100;
};
const gcd = (a, b) => { a = Math.abs(Math.trunc(a)); b = Math.abs(Math.trunc(b)); while (b) { [a, b] = [b, a % b]; } return a || 1; };
export function simplifyRatio(a, b) {
  const x = num(a, 'Ratio first part'); const y = num(b, 'Ratio second part');
  if (x === 0 && y === 0) throw new Error('Ratio cannot be 0:0.');
  const decimals = (v) => (String(Math.abs(v)).split('.')[1] || '').length;
  const scale = 10 ** Math.min(9, Math.max(decimals(x), decimals(y)));
  let xi = Math.round(x * scale); let yi = Math.round(y * scale);
  const g = gcd(xi, yi); xi /= g; yi /= g;
  return { a: xi, b: yi, text: `${xi}:${yi}`, decimal: y === 0 ? null : x / y };
}
export function ratioCalc(opts = {}) {
  const a = num(opts.a ?? 1, 'Ratio a'); const b = num(opts.b ?? 1, 'Ratio b');
  const simplified = simplifyRatio(a, b);
  const out = { a, b, simplified, totalParts: a + b };
  if (opts.total != null && opts.total !== '') {
    const total = num(opts.total, 'Total to split');
    if (a + b === 0) throw new Error('Ratio parts add up to zero.');
    out.splitTotal = total;
    out.shareA = total * a / (a + b);
    out.shareB = total * b / (a + b);
  }
  if (opts.scaleToA != null && opts.scaleToA !== '') {
    const target = num(opts.scaleToA, 'Scale first part to');
    if (a === 0) throw new Error('Cannot scale from a zero first part.');
    out.scaledA = target; out.scaledB = target * b / a; out.scaleFactor = target / a;
  }
  if (opts.recipeFrom != null && opts.recipeTo != null
    && opts.recipeFrom !== '' && opts.recipeTo !== '') {
    const from = num(opts.recipeFrom, 'Recipe serves (from)');
    const to = num(opts.recipeTo, 'Recipe serves (to)');
    if (from === 0) throw new Error('Recipe starting quantity cannot be zero.');
    out.recipeFactor = to / from;
  }
  return out;
}
export const scaleRatio = (a, b, total) => ratioCalc({ a, b, total });

/* ================= 81. Freelance rates & invoice ================= */

export function rateConvert(opts = {}) {
  const hoursPerWeek = num(opts.hoursPerWeek ?? 37.5, 'Hours per week');
  const weeksPerYear = num(opts.weeksPerYear ?? 48, 'Working weeks per year');
  const billablePercent = num(opts.billablePercent ?? 100, 'Billable percentage');
  const daysPerWeek = num(opts.daysPerWeek ?? 5, 'Days per week');
  const hoursPerDay = opts.hoursPerDay != null && opts.hoursPerDay !== ''
    ? num(opts.hoursPerDay, 'Hours per day') : hoursPerWeek / daysPerWeek;
  if (hoursPerWeek <= 0 || weeksPerYear <= 0 || daysPerWeek <= 0 || hoursPerDay <= 0) {
    throw new Error('Hours, weeks and days must be more than zero.');
  }
  if (billablePercent <= 0 || billablePercent > 100) throw new Error('Billable percentage must be 1–100%.');
  const billableHours = hoursPerWeek * weeksPerYear * billablePercent / 100;
  const billableDays = daysPerWeek * weeksPerYear * billablePercent / 100;
  const has = (k) => opts[k] != null && opts[k] !== '' && Number.isFinite(Number(opts[k]));
  let annual; let hourly; let day;
  if (has('salary') || has('annual')) annual = Number(opts.salary ?? opts.annual);
  else if (has('hourlyRate') || has('hourly')) hourly = Number(opts.hourlyRate ?? opts.hourly);
  else if (has('dayRate') || has('day')) day = Number(opts.dayRate ?? opts.day);
  else throw new Error('Enter a salary, an hourly rate, or a day rate.');
  if (annual != null) hourly = annual / billableHours;
  if (hourly != null && day == null) day = hourly * hoursPerDay;
  if (day != null && hourly == null) hourly = day / hoursPerDay;
  if (annual == null) annual = hourly * billableHours;
  return {
    annual: round2(annual), salary: round2(annual),
    hourlyRate: round2(hourly), dayRate: round2(day),
    weeklyRate: round2(day * daysPerWeek), monthlyEquivalent: round2(annual / 12),
    hoursPerWeek, weeksPerYear, billablePercent, daysPerWeek, hoursPerDay,
    billableHours: round2(billableHours), billableDays: round2(billableDays),
  };
}
export function parseInvoiceLines(text) {
  const lines = [];
  for (const raw of String(text || '').split('\n')) {
    const t = raw.trim(); if (!t) continue;
    const parts = t.split('|').map((p) => p.trim());
    if (parts.length === 1) {
      const m = t.match(/^(.+?)\s+(-?[\d.]+)$/);
      if (!m) throw new Error(`Invoice line needs "description | qty | unit price" — check "${t}".`);
      lines.push({ description: m[1], qty: 1, unitPrice: Number(m[2]) });
    } else if (parts.length === 2) {
      lines.push({ description: parts[0], qty: 1, unitPrice: num(parts[1], 'Unit price') });
    } else {
      lines.push({ description: parts[0], qty: num(parts[1], 'Quantity'),
        unitPrice: num(parts.slice(2).join(' '), 'Unit price') });
    }
  }
  return lines;
}
export function invoiceTotals(lines, vatRate = 20, discountPercent = 0) {
  let vat = vatRate; let discount = discountPercent;
  if (vatRate && typeof vatRate === 'object') {
    vat = vatRate.vatRate ?? vatRate.vat ?? 20;
    discount = vatRate.discountPercent ?? vatRate.discount ?? 0;
  }
  const parsed = typeof lines === 'string' ? parseInvoiceLines(lines) : (lines || []);
  if (!Array.isArray(parsed)) throw new Error('Invoice lines must be a list or text.');
  const norm = parsed.map((l, i) => {
    const qty = num(l.qty ?? l.quantity ?? 1, `Quantity on line ${i + 1}`);
    const unitPrice = num(l.unitPrice ?? l.price ?? 0, `Unit price on line ${i + 1}`);
    return { description: String(l.description ?? l.name ?? `Item ${i + 1}`),
      qty, unitPrice: round2(unitPrice), lineTotal: round2(qty * unitPrice) };
  });
  vat = num(vat ?? 0, 'VAT rate'); discount = num(discount ?? 0, 'Discount percentage');
  if (discount < 0 || discount > 100) throw new Error('Discount must be between 0 and 100%.');
  const subtotal = round2(norm.reduce((a, l) => a + l.lineTotal, 0));
  const discountAmount = round2(subtotal * discount / 100);
  const net = round2(subtotal - discountAmount);
  const vatAmount = round2(net * vat / 100);
  return {
    lines: norm, subtotal, discountPercent: discount, discountAmount,
    net, vatRate: vat, vatAmount, vat: vatAmount, total: round2(net + vatAmount),
  };
}
export function invoiceHtml({ client = '', invoiceNo = '', date = '', from = '', notes = '',
  symbol = '£', totals } = {}) {
  if (!totals) throw new Error('Invoice totals are required.');
  const rows = totals.lines.map((l) => `<tr><td>${esc(l.description)}</td>`
    + `<td style="text-align:right">${esc(fmtSmart(l.qty))}</td>`
    + `<td style="text-align:right">${esc(money(l.unitPrice, symbol))}</td>`
    + `<td style="text-align:right">${esc(money(l.lineTotal, symbol))}</td></tr>`).join('');
  return `<!doctype html><html lang="en-GB"><head><meta charset="utf-8">`
    + `<title>Invoice ${esc(invoiceNo)}</title>`
    + `<style>body{font-family:Arial,Helvetica,sans-serif;color:#111;max-width:760px;margin:40px auto;padding:0 20px}`
    + `table{width:100%;border-collapse:collapse;margin:20px 0}th,td{border-bottom:1px solid #ccc;padding:8px;text-align:left}`
    + `.totals{margin-left:auto;width:300px}.totals td{border:none}.grand{font-weight:bold;font-size:1.15em}`
    + `@media print{body{margin:0}}</style></head><body>`
    + `<h1>Invoice ${esc(invoiceNo)}</h1>`
    + (from ? `<p><strong>From:</strong> ${esc(from).replace(/\n/g, '<br>')}</p>` : '')
    + (client ? `<p><strong>Billed to:</strong> ${esc(client).replace(/\n/g, '<br>')}</p>` : '')
    + (date ? `<p><strong>Date:</strong> ${esc(date)}</p>` : '')
    + `<table><thead><tr><th>Description</th><th style="text-align:right">Qty</th>`
    + `<th style="text-align:right">Unit price</th><th style="text-align:right">Amount</th></tr></thead>`
    + `<tbody>${rows}</tbody></table>`
    + `<table class="totals"><tr><td>Subtotal</td><td style="text-align:right">${esc(money(totals.subtotal, symbol))}</td></tr>`
    + (totals.discountAmount ? `<tr><td>Discount (${esc(fmtSmart(totals.discountPercent))}%)</td><td style="text-align:right">-${esc(money(totals.discountAmount, symbol))}</td></tr>` : '')
    + `<tr><td>VAT (${esc(fmtSmart(totals.vatRate))}%)</td><td style="text-align:right">${esc(money(totals.vatAmount, symbol))}</td></tr>`
    + `<tr class="grand"><td>Total due</td><td style="text-align:right">${esc(money(totals.total, symbol))}</td></tr></table>`
    + (notes ? `<p>${esc(notes).replace(/\n/g, '<br>')}</p>` : '')
    + `</body></html>`;
}

/* ================= 82. Fuel & EV trip cost ================= */

export function tripCost(opts = {}) {
  const distance = num(opts.distance ?? 0, 'Distance');
  if (distance < 0) throw new Error('Distance cannot be negative.');
  const unit = opts.distanceUnit || opts.unit || 'mi';
  const distanceKm = unit === 'km' ? distance : distance * 1.609344;
  const distanceMi = unit === 'km' ? distance / 1.609344 : distance;
  const fuelPrice = num(opts.fuelPricePerLitre ?? opts.fuelPrice ?? 1.45, 'Fuel price per litre');
  const evPricePence = opts.electricityPencePerKwh != null
    ? num(opts.electricityPencePerKwh, 'Electricity price (p/kWh)')
    : num(opts.electricityPricePerKwh ?? 0.25, 'Electricity price per kWh') * 100;
  let litres = null;
  if (opts.litresPer100km != null && opts.litresPer100km !== '' && Number(opts.litresPer100km) > 0) {
    litres = distanceKm * Number(opts.litresPer100km) / 100;
  } else if (opts.mpg != null && Number(opts.mpg) > 0) {
    litres = distanceMi / Number(opts.mpg) * 4.54609; // UK gallon
  }
  let kwh = null;
  if (opts.evKwhPer100km != null && opts.evKwhPer100km !== '' && Number(opts.evKwhPer100km) > 0) {
    kwh = distanceKm * Number(opts.evKwhPer100km) / 100;
  } else if (opts.evMilesPerKwh != null && Number(opts.evMilesPerKwh) > 0) {
    kwh = distanceMi / Number(opts.evMilesPerKwh);
  }
  const fuelCost = litres == null ? null : litres * fuelPrice;
  const evCost = kwh == null ? null : kwh * evPricePence / 100;
  const per = (cost) => cost == null ? { perMile: null, perKm: null } : {
    perMile: distanceMi > 0 ? cost / distanceMi : 0,
    perKm: distanceKm > 0 ? cost / distanceKm : 0,
  };
  const co2PerLitre = num(opts.co2KgPerLitre ?? 2.31, 'CO₂ per litre');
  const co2PerKwh = num(opts.co2KgPerKwh ?? 0.207, 'CO₂ per kWh');
  return {
    distance, distanceUnit: unit, distanceKm, distanceMi,
    litres, gallonsUK: litres == null ? null : litres / 4.54609,
    fuelCost: fuelCost == null ? null : round2(fuelCost),
    kwh, evCost: evCost == null ? null : round2(evCost),
    fuelPerMile: per(fuelCost).perMile, fuelPerKm: per(fuelCost).perKm,
    evPerMile: per(evCost).perMile, evPerKm: per(evCost).perKm,
    savingWithEv: fuelCost != null && evCost != null ? round2(fuelCost - evCost) : null,
    // Estimates only: petrol ≈2.31 kg CO₂/litre burned; grid factor varies.
    fuelCo2Kg: litres == null ? null : litres * co2PerLitre,
    evCo2Kg: kwh == null ? null : kwh * co2PerKwh,
    fuelPricePerLitre: fuelPrice, electricityPencePerKwh: evPricePence,
  };
}

/* ================= 83. Scientific calculator (safe parser) ================= */

const CALC_FUNCTIONS = ['sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'sinh', 'cosh', 'tanh',
  'ln', 'log10', 'log2', 'log', 'sqrt', 'cbrt', 'abs', 'exp', 'floor', 'ceil', 'round'];
const CALC_CONSTANTS = { pi: Math.PI, e: Math.E, tau: Math.PI * 2, phi: (1 + Math.sqrt(5)) / 2 };
function tokeniseExpression(src) {
  const tokens = []; let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) { i += 1; continue; }
    if (/[0-9.]/.test(ch)) {
      const m = src.slice(i).match(/^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/);
      if (!m) throw new Error(`Bad number at position ${i + 1}.`);
      tokens.push({ type: 'number', value: Number(m[0]) });
      i += m[0].length; continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      const m = src.slice(i).match(/^[A-Za-z_][A-Za-z0-9_]*/);
      tokens.push({ type: 'name', value: m[0].toLowerCase() });
      i += m[0].length; continue;
    }
    if ('+-*/%^!(),'.includes(ch)) { tokens.push({ type: ch, value: ch }); i += 1; continue; }
    if (ch === 'π') { tokens.push({ type: 'name', value: 'pi' }); i += 1; continue; }
    if (ch === '×') { tokens.push({ type: '*', value: '*' }); i += 1; continue; }
    if (ch === '÷') { tokens.push({ type: '/', value: '/' }); i += 1; continue; }
    if (ch === '−' || ch === '–') { tokens.push({ type: '-', value: '-' }); i += 1; continue; }
    throw new Error(`Unexpected character "${ch}" at position ${i + 1}.`);
  }
  return tokens;
}
const factorial = (n) => {
  if (!Number.isInteger(n) || n < 0) throw new Error('Factorial needs a non-negative whole number (e.g. 5!).');
  if (n > 170) throw new Error('Factorial above 170! is too large.');
  let r = 1; for (let k = 2; k <= n; k += 1) r *= k; return r;
};
export function evaluateExpression(expr, { deg = true } = {}) {
  const src = String(expr ?? '').trim();
  if (!src) throw new Error('Enter an expression, e.g. 2+3*4 or sin(30).');
  if (src.length > 500) throw new Error('Expression is over the 500 character limit.');
  const tokens = tokeniseExpression(src);
  let pos = 0;
  const peek = () => tokens[pos];
  const eat = (type) => { if (peek()?.type === type) { pos += 1; return true; } return false; };
  const expect = (type) => { if (!eat(type)) throw new Error(`Expected "${type}" in expression.`); };
  const toRad = (v) => deg ? v * Math.PI / 180 : v;
  const fromRad = (v) => deg ? v * 180 / Math.PI : v;
  function applyCalcFunction(name, v) {
    switch (name) {
      case 'sin': return Math.sin(toRad(v));
      case 'cos': return Math.cos(toRad(v));
      case 'tan': {
        const c = Math.cos(toRad(v));
        if (Math.abs(c) < 1e-15) throw new Error('tan is undefined there.');
        return Math.tan(toRad(v));
      }
      case 'asin': if (v < -1 || v > 1) throw new Error('asin needs a value between −1 and 1.'); return fromRad(Math.asin(v));
      case 'acos': if (v < -1 || v > 1) throw new Error('acos needs a value between −1 and 1.'); return fromRad(Math.acos(v));
      case 'atan': return fromRad(Math.atan(v));
      case 'sinh': return Math.sinh(v);
      case 'cosh': return Math.cosh(v);
      case 'tanh': return Math.tanh(v);
      case 'ln': if (v <= 0) throw new Error('ln needs a value above zero.'); return Math.log(v);
      case 'log10': case 'log': if (v <= 0) throw new Error('log needs a value above zero.'); return Math.log10(v);
      case 'log2': if (v <= 0) throw new Error('log2 needs a value above zero.'); return Math.log2(v);
      case 'sqrt': if (v < 0) throw new Error('sqrt of a negative number is not a real number.'); return Math.sqrt(v);
      case 'cbrt': return Math.cbrt(v);
      case 'abs': return Math.abs(v);
      case 'exp': return Math.exp(v);
      case 'floor': return Math.floor(v);
      case 'ceil': return Math.ceil(v);
      case 'round': return Math.round(v);
      default: throw new Error(`Unknown function "${name}". Try sin, cos, sqrt, ln, log10…`);
    }
  }
  function parseExpr() {
    let v = parseTerm();
    for (;;) {
      if (eat('+')) v += parseTerm();
      else if (eat('-')) v -= parseTerm();
      else return v;
    }
  }
  function startsFactor(t) {
    return t && (t.type === 'number' || t.type === 'name' || t.type === '(');
  }
  function parseTerm() {
    let v = parseUnary();
    for (;;) {
      if (eat('*')) v *= parseUnary();
      else if (eat('/')) {
        const d = parseUnary();
        if (d === 0) throw new Error('Division by zero.');
        v /= d;
      } else if (eat('%')) {
        const d = parseUnary();
        if (d === 0) throw new Error('Modulo by zero.');
        v %= d;
      } else if (startsFactor(peek())) {
        v *= parseUnary(); // implicit multiplication: 2pi, 3(4+1), 2 sin(30)
      } else return v;
    }
  }
  function parseUnary() {
    if (eat('-')) return -parseUnary();
    if (eat('+')) return parseUnary();
    return parsePower();
  }
  function parsePower() {
    const base = parsePostfix();
    if (eat('^')) {
      const exponent = parseUnary(); // right-associative, allows 2^-2
      const v = base ** exponent;
      if (!Number.isFinite(v) || Number.isNaN(v)) throw new Error('That power has no finite real result.');
      return v;
    }
    return base;
  }
  function parsePostfix() {
    let v = parsePrimary();
    while (eat('!')) v = factorial(v);
    return v;
  }
  function parsePrimary() {
    const t = peek();
    if (!t) throw new Error('Expression ended unexpectedly.');
    if (t.type === 'number') { pos += 1; return t.value; }
    if (t.type === '(') {
      pos += 1;
      const v = parseExpr();
      expect(')');
      return v;
    }
    if (t.type === 'name') {
      pos += 1;
      if (t.value in CALC_CONSTANTS) return CALC_CONSTANTS[t.value];
      if (CALC_FUNCTIONS.includes(t.value)) {
        let arg;
        if (eat('(')) { arg = parseExpr(); expect(')'); }
        else arg = parseUnary();
        return applyCalcFunction(t.value, arg);
      }
      throw new Error(`Unknown name "${t.value}". Constants: pi, e, tau. Functions: ${CALC_FUNCTIONS.join(', ')}.`);
    }
    throw new Error(`Unexpected "${t.value}" in expression.`);
  }
  const result = parseExpr();
  if (pos < tokens.length) throw new Error(`Unexpected "${tokens[pos].value}" after the expression.`);
  if (!Number.isFinite(result) || Number.isNaN(result)) throw new Error('Result is not a finite number.');
  // Tidy floating point noise like 0.30000000000000004
  return Math.abs(result) < 1e15 ? Math.round(result * 1e12) / 1e12 : result;
}

/* ================= 84. Statistics ================= */

export function parseNumbers(text, column = 0) {
  const src = String(text ?? '');
  if (!src.trim()) return [];
  const col = Math.trunc(Number(column) || 0);
  const out = [];
  if (col > 0) {
    for (const line of src.split(/\r?\n/)) {
      if (!line.trim()) continue;
      const fields = line.split(/[,\t;]/);
      const cell = fields[col - 1];
      if (cell == null) continue;
      const v = Number(String(cell).replace(/[£$€%\s]/g, ''));
      if (Number.isFinite(v) && String(cell).trim() !== '') out.push(v);
    }
    return out;
  }
  for (const tok of src.split(/[\s,;\t]+/)) {
    if (!tok) continue;
    const cleaned = tok.replace(/^[£$€]/, '').replace(/%$/, '');
    const v = Number(cleaned);
    if (Number.isFinite(v)) out.push(v);
  }
  return out;
}
export function analyseDataset(nums) {
  const data = (Array.isArray(nums) ? nums : parseNumbers(nums))
    .map(Number).filter((v) => Number.isFinite(v));
  if (!data.length) throw new Error('Paste at least one number.');
  if (data.length > 100000) throw new Error('Dataset over the 100,000 number local limit.');
  const sorted = [...data].sort((a, b) => a - b);
  const n = sorted.length;
  const sum = sorted.reduce((a, v) => a + v, 0);
  const mean = sum / n;
  const quantile = (q) => {
    const idx = (n - 1) * q;
    const lo = Math.floor(idx); const hi = Math.ceil(idx);
    return lo === hi ? sorted[lo] : sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
  };
  const median = quantile(0.5); const q1 = quantile(0.25); const q3 = quantile(0.75);
  const counts = new Map();
  for (const v of sorted) counts.set(v, (counts.get(v) || 0) + 1);
  const maxFreq = Math.max(...counts.values());
  const modes = maxFreq > 1 ? [...counts.entries()].filter(([, c]) => c === maxFreq).map(([v]) => v) : [];
  const ss = sorted.reduce((a, v) => a + (v - mean) ** 2, 0);
  const variancePopulation = ss / n;
  const varianceSample = n > 1 ? ss / (n - 1) : 0;
  const min = sorted[0]; const max = sorted[n - 1];
  // Histogram: square-root bin count, capped for readability.
  const binCount = Math.max(1, Math.min(20, Math.ceil(Math.sqrt(n))));
  const width = max === min ? 1 : (max - min) / binCount;
  const histogram = Array.from({ length: binCount }, (_, i) => ({
    from: min + i * width, to: min + (i + 1) * width, count: 0,
  }));
  for (const v of sorted) {
    const ix = max === min ? 0 : Math.min(binCount - 1, Math.floor((v - min) / width));
    histogram[ix].count += 1;
  }
  return {
    count: n, sum, mean, median, modes, modeFrequency: maxFreq,
    min, max, range: max - min, q1, q3, iqr: q3 - q1,
    variancePopulation, varianceSample,
    stdevPopulation: Math.sqrt(variancePopulation),
    stdevSample: Math.sqrt(varianceSample),
    sorted, histogram,
  };
}
export const analyzeDataset = analyseDataset;

/* ================= 85. Roman numerals & number to words ================= */

const ROMAN_TABLE = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'],
  [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
export function toRoman(n) {
  const v = num(n, 'Number');
  if (!Number.isInteger(v) || v < 1 || v > 3999) {
    throw new Error('Roman numerals here cover whole numbers from 1 to 3,999.');
  }
  let rest = v; let out = '';
  for (const [value, glyph] of ROMAN_TABLE) {
    while (rest >= value) { out += glyph; rest -= value; }
  }
  return out;
}
export function fromRoman(text) {
  const src = String(text ?? '').trim().toUpperCase();
  if (!src) throw new Error('Enter a Roman numeral, e.g. MMXXVI.');
  if (!/^[IVXLCDM]+$/.test(src)) throw new Error('Roman numerals use only I, V, X, L, C, D and M.');
  const values = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
  let total = 0;
  for (let i = 0; i < src.length; i += 1) {
    const cur = values[src[i]]; const next = values[src[i + 1]] || 0;
    total += cur < next ? -cur : cur;
  }
  // Validate canonical form (rejects IIII, VX, IC, etc.)
  if (total < 1 || total > 3999 || toRoman(total) !== src) {
    throw new Error(`"${src}" is not a standard Roman numeral (try ${total >= 1 && total <= 3999 ? toRoman(total) : 'a value 1–3999'}).`);
  }
  return total;
}
const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
  'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen',
  'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const SCALES = ['', 'thousand', 'million', 'billion', 'trillion', 'quadrillion'];
function underThousand(n) {
  const parts = [];
  const hundreds = Math.floor(n / 100); const rest = n % 100;
  if (hundreds) parts.push(`${ONES[hundreds]} hundred`);
  if (rest) {
    if (hundreds) parts.push('and');
    if (rest < 20) parts.push(ONES[rest]);
    else parts.push(TENS[Math.floor(rest / 10)] + (rest % 10 ? `-${ONES[rest % 10]}` : ''));
  }
  return parts.join(' ');
}
function integerToWords(n) {
  if (n === 0) return 'zero';
  const groups = [];
  let rest = n; let scale = 0;
  while (rest > 0) {
    const group = rest % 1000;
    if (group) groups.unshift({ group, scale });
    rest = Math.floor(rest / 1000); scale += 1;
  }
  if (scale > SCALES.length) throw new Error('Number is too large to spell out here.');
  return groups.map(({ group, scale: s }, i) => {
    const words = underThousand(group);
    const suffix = SCALES[s] ? ` ${SCALES[s]}` : '';
    // British style: "one thousand and five"
    const needsAnd = i === groups.length - 1 && s === 0 && group < 100 && groups.length > 1;
    return `${needsAnd ? 'and ' : ''}${words}${suffix}`;
  }).join(' ');
}
export function numberToWords(value) {
  const raw = String(value ?? '').trim().replace(/,/g, '');
  if (!/^-?\d+(\.\d+)?$/.test(raw)) throw new Error('Enter a number, e.g. 1234 or -56.78.');
  const negative = raw.startsWith('-');
  const [intPart, decPart] = raw.replace('-', '').split('.');
  if (intPart.length > 18) throw new Error('Number is too large to spell out here (max quadrillions).');
  let words = integerToWords(Number(intPart));
  if (decPart != null) {
    words += ` point ${[...decPart].map((d) => ONES[Number(d)]).join(' ')}`;
  }
  return `${negative && Number(raw) !== 0 ? 'minus ' : ''}${words}`;
}
export function ordinal(n) {
  const v = Math.trunc(num(n, 'Number'));
  const abs = Math.abs(v);
  const mod100 = abs % 100; const mod10 = abs % 10;
  const suffix = mod100 >= 11 && mod100 <= 13 ? 'th'
    : mod10 === 1 ? 'st' : mod10 === 2 ? 'nd' : mod10 === 3 ? 'rd' : 'th';
  return `${v}${suffix}`;
}
export function ordinalWord(n) {
  const v = Math.trunc(num(n, 'Number'));
  if (v < 0) return `minus ${ordinalWord(-v)}`;
  if (v === 0) return 'zeroth';
  const irregular = { one: 'first', two: 'second', three: 'third', five: 'fifth',
    eight: 'eighth', nine: 'ninth', twelve: 'twelfth' };
  const words = numberToWords(v);
  const parts = words.split(' ');
  let last = parts[parts.length - 1];
  if (last.includes('-')) {
    const [a, b] = last.split('-');
    last = `${a}-${irregular[b] || `${b}th`}`;
  } else if (irregular[last]) last = irregular[last];
  else if (last.endsWith('y')) last = `${last.slice(0, -1)}ieth`;
  else last = `${last}th`;
  parts[parts.length - 1] = last;
  return parts.join(' ');
}
export function chequeWords(amount, currencyWord = 'pounds', minorWord = 'pence') {
  const v = num(amount, 'Amount');
  const negative = v < 0;
  const abs = Math.abs(v);
  const whole = Math.floor(abs);
  const minor = Math.round((abs - whole) * 100);
  const wholeAdj = minor === 100 ? whole + 1 : whole;
  const minorAdj = minor === 100 ? 0 : minor;
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  let text = `${cap(numberToWords(wholeAdj))} ${currencyWord || 'pounds'}`;
  if (minorAdj > 0) text += ` and ${numberToWords(minorAdj)} ${minorWord || 'pence'}`;
  return `${negative ? 'Minus ' : ''}${text} only`;
}

/* ================= 86. Dates & working days (UTC) ================= */

const DAY_MS = 86400000;
export function parseDateUtc(input) {
  if (input instanceof Date) {
    if (Number.isNaN(input.getTime())) throw new Error('Invalid date.');
    return new Date(Date.UTC(input.getUTCFullYear(), input.getUTCMonth(), input.getUTCDate()));
  }
  const src = String(input ?? '').trim();
  const m = src.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/);
  if (!m) throw new Error(`Date needs YYYY-MM-DD format — check "${src}".`);
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  if (d.getUTCFullYear() !== Number(m[1]) || d.getUTCMonth() !== Number(m[2]) - 1
    || d.getUTCDate() !== Number(m[3])) throw new Error(`"${src}" is not a real calendar date.`);
  return d;
}
export const toIsoDate = (d) => {
  const date = d instanceof Date ? d : parseDateUtc(d);
  return date.toISOString().slice(0, 10);
};
function addMonthsUtc(date, months) {
  const y = date.getUTCFullYear(); const mo = date.getUTCMonth() + months;
  const targetY = y + Math.floor(mo / 12);
  const targetM = ((mo % 12) + 12) % 12;
  const lastDay = new Date(Date.UTC(targetY, targetM + 1, 0)).getUTCDate();
  return new Date(Date.UTC(targetY, targetM, Math.min(date.getUTCDate(), lastDay)));
}
export function addToDate(input, amountOrOpts, unit) {
  let opts = amountOrOpts;
  if (typeof amountOrOpts === 'number' || typeof amountOrOpts === 'string') {
    opts = { [unit || 'days']: Number(amountOrOpts) };
  }
  opts = opts || {};
  let d = parseDateUtc(input);
  const years = Math.trunc(num(opts.years ?? 0, 'Years'));
  const months = Math.trunc(num(opts.months ?? 0, 'Months'));
  const weeks = num(opts.weeks ?? 0, 'Weeks');
  const days = num(opts.days ?? 0, 'Days');
  if (years || months) d = addMonthsUtc(d, years * 12 + months);
  d = new Date(d.getTime() + Math.round((weeks * 7 + days)) * DAY_MS);
  return toIsoDate(d);
}
export function dateDiff(startInput, endInput) {
  let start = parseDateUtc(startInput); let end = parseDateUtc(endInput);
  const sign = end >= start ? 1 : -1;
  if (sign < 0) [start, end] = [end, start];
  const totalDays = Math.round((end - start) / DAY_MS);
  let years = end.getUTCFullYear() - start.getUTCFullYear();
  let cursor = addMonthsUtc(start, years * 12);
  if (cursor > end) { years -= 1; cursor = addMonthsUtc(start, years * 12); }
  let months = 0;
  while (addMonthsUtc(cursor, months + 1) <= end && months < 11) months += 1;
  cursor = addMonthsUtc(cursor, months);
  const days = Math.round((end - cursor) / DAY_MS);
  return {
    sign, years, months, days,
    totalDays: sign * totalDays,
    totalWeeks: Math.trunc(totalDays / 7) * sign,
    remainingDays: (totalDays % 7) * sign,
    totalMonths: sign * (years * 12 + months),
    start: toIsoDate(parseDateUtc(startInput)), end: toIsoDate(parseDateUtc(endInput)),
  };
}
export function workingDaysDetail(startInput, endInput, holidays = [], inclusive = true) {
  let start = parseDateUtc(startInput); let end = parseDateUtc(endInput);
  const sign = end >= start ? 1 : -1;
  if (sign < 0) [start, end] = [end, start];
  const holidaySet = new Set((Array.isArray(holidays) ? holidays : String(holidays).split(/[\s,]+/))
    .map((h) => String(h).trim()).filter(Boolean)
    .map((h) => toIsoDate(parseDateUtc(h))));
  // inclusive: count both endpoints. Otherwise [start, end): end excluded.
  const last = inclusive ? end : new Date(end.getTime() - DAY_MS);
  let working = 0; let weekend = 0; let holidayCount = 0; let total = 0;
  for (let t = start.getTime(); t <= last.getTime(); t += DAY_MS) {
    total += 1;
    if (total > 366 * 200) throw new Error('Date range is too large (over 200 years).');
    const d = new Date(t); const dow = d.getUTCDay();
    if (dow === 0 || dow === 6) { weekend += 1; continue; }
    if (holidaySet.has(toIsoDate(d))) { holidayCount += 1; continue; }
    working += 1;
  }
  return { workingDays: sign * working, weekendDays: weekend,
    holidaysExcluded: holidayCount, calendarDays: total, inclusive: Boolean(inclusive) };
}
export function workingDays(startInput, endInput, holidays = [], inclusive = true) {
  return workingDaysDetail(startInput, endInput, holidays, inclusive).workingDays;
}

/* ================= 87. Age & countdown ================= */

export function ageCalc(dobInput, nowInput = new Date()) {
  const dob = parseDateUtc(dobInput);
  const now = nowInput instanceof Date ? parseDateUtc(nowInput) : parseDateUtc(nowInput);
  if (dob > now) throw new Error('Date of birth is in the future.');
  const diff = dateDiff(dob, now);
  const totalDays = diff.totalDays;
  // Next birthday (29 Feb birthdays observed 28 Feb in non-leap years here,
  // matching the month-end clamping in addMonthsUtc).
  let nextBirthday = addMonthsUtc(dob, (diff.years + 1) * 12);
  if (nextBirthday <= now) nextBirthday = addMonthsUtc(dob, (diff.years + 2) * 12);
  const isBirthdayToday = dob.getUTCMonth() === now.getUTCMonth()
    && dob.getUTCDate() === now.getUTCDate();
  if (isBirthdayToday) nextBirthday = now;
  const daysToNextBirthday = Math.round((nextBirthday - now) / DAY_MS);
  const milestoneDays = [1000, 5000, 10000, 15000, 20000, 25000, 30000, 40000];
  const milestones = milestoneDays.map((days) => {
    const date = new Date(dob.getTime() + days * DAY_MS);
    return { days, date: toIsoDate(date), reached: totalDays >= days,
      daysAway: days - totalDays };
  });
  const billionSecondsDate = new Date(dob.getTime() + 1e9 * 1000);
  return {
    years: diff.years, months: diff.months, days: diff.days,
    totalDays, totalWeeks: Math.floor(totalDays / 7),
    totalMonths: diff.totalMonths,
    nextBirthday: toIsoDate(nextBirthday), daysToNextBirthday,
    turningAge: diff.years + (isBirthdayToday ? 0 : 1),
    isBirthdayToday, milestones,
    billionSecondsDate: billionSecondsDate.toISOString().slice(0, 10),
    dob: toIsoDate(dob),
  };
}
export function countdownParts(targetInput, nowInput = new Date()) {
  const target = targetInput instanceof Date ? targetInput.getTime()
    : Date.parse(String(targetInput));
  const now = nowInput instanceof Date ? nowInput.getTime()
    : typeof nowInput === 'number' ? nowInput : Date.parse(String(nowInput));
  if (!Number.isFinite(target)) throw new Error('Enter a target date/time for the countdown.');
  if (!Number.isFinite(now)) throw new Error('Invalid current time.');
  const diffMs = target - now;
  const past = diffMs < 0;
  const totalSeconds = Math.floor(Math.abs(diffMs) / 1000);
  return {
    past, totalSeconds: past ? -totalSeconds : totalSeconds,
    days: Math.floor(totalSeconds / 86400),
    hours: Math.floor(totalSeconds % 86400 / 3600),
    minutes: Math.floor(totalSeconds % 3600 / 60),
    seconds: totalSeconds % 60,
    target: new Date(target).toISOString(),
  };
}

/* ================= 88. Electricity running cost ================= */

export function runningCost(opts = {}) {
  const watts = num(opts.watts ?? 0, 'Watts');
  const hoursPerDay = num(opts.hoursPerDay ?? opts.hours ?? 0, 'Hours per day');
  const daysPerWeek = num(opts.daysPerWeek ?? 7, 'Days per week');
  const tariffPence = opts.tariffPencePerKwh != null
    ? num(opts.tariffPencePerKwh, 'Tariff (p/kWh)')
    : num(opts.tariff ?? opts.pricePerKwh ?? 24.5, 'Tariff') * (opts.tariffInPence ? 1 : 1);
  const standingPencePerDay = num(opts.standingChargePencePerDay ?? opts.standingCharge ?? 0,
    'Standing charge (p/day)');
  const standingShare = num(opts.standingSharePercent ?? (standingPencePerDay ? 100 : 0),
    'Standing charge share %');
  const standbyWatts = num(opts.standbyWatts ?? 0, 'Standby watts');
  const standbyHours = num(opts.standbyHoursPerDay ?? Math.max(0, 24 - hoursPerDay),
    'Standby hours per day');
  if (watts < 0 || standbyWatts < 0) throw new Error('Watts cannot be negative.');
  if (hoursPerDay < 0 || hoursPerDay > 24) throw new Error('Hours per day must be 0–24.');
  if (daysPerWeek < 0 || daysPerWeek > 7) throw new Error('Days per week must be 0–7.');
  if (tariffPence < 0) throw new Error('Tariff cannot be negative.');
  const kwhPerDayUsed = watts / 1000 * hoursPerDay;
  const kwhPerDayStandby = standbyWatts / 1000 * standbyHours;
  const kwhPerUseDay = kwhPerDayUsed + kwhPerDayStandby;
  // Weekly use on daysPerWeek days; standby assumed on those same days.
  const kwhPerWeek = kwhPerUseDay * daysPerWeek;
  const kwhPerYear = kwhPerWeek * 52;
  const kwhPerMonth = kwhPerYear / 12;
  const cost = (kwh) => kwh * tariffPence / 100;
  const standingPerYear = standingPencePerDay * standingShare / 100 * 365 / 100;
  return {
    name: String(opts.name || 'Appliance'), watts, hoursPerDay, daysPerWeek,
    tariffPencePerKwh: tariffPence,
    kwhPerDay: kwhPerUseDay, kwhPerWeek, kwhPerMonth, kwhPerYear,
    costPerDay: round2(cost(kwhPerUseDay)), costPerWeek: round2(cost(kwhPerWeek)),
    costPerMonth: round2(cost(kwhPerMonth)), costPerYear: round2(cost(kwhPerYear)),
    standbyKwhPerYear: kwhPerDayStandby * daysPerWeek * 52,
    standbyCostPerYear: round2(cost(kwhPerDayStandby * daysPerWeek * 52)),
    standingChargePerYear: round2(standingPerYear),
    totalCostPerYear: round2(cost(kwhPerYear) + standingPerYear),
    totalCostPerMonth: round2((cost(kwhPerYear) + standingPerYear) / 12),
  };
}
export function parseApplianceRows(text) {
  const rows = [];
  for (const raw of String(text || '').split('\n')) {
    const t = raw.trim(); if (!t) continue;
    const parts = t.split(',').map((p) => p.trim());
    if (parts.length < 3) {
      throw new Error(`Appliance line needs "name, watts, hours" — check "${t}".`);
    }
    rows.push({ name: parts[0], watts: num(parts[1], 'Watts'),
      hoursPerDay: num(parts[2], 'Hours per day'),
      daysPerWeek: parts[3] != null && parts[3] !== '' ? num(parts[3], 'Days per week') : 7 });
  }
  return rows;
}
export function compareAppliances(rows, tariffPencePerKwh = 24.5) {
  const parsed = typeof rows === 'string' ? parseApplianceRows(rows) : (rows || []);
  const tariff = typeof tariffPencePerKwh === 'object'
    ? tariffPencePerKwh.tariffPencePerKwh ?? tariffPencePerKwh.tariff ?? 24.5
    : tariffPencePerKwh;
  const results = parsed.map((r) => runningCost({ ...r, tariffPencePerKwh: tariff }));
  results.sort((a, b) => b.costPerYear - a.costPerYear);
  return {
    rows: results,
    totalKwhPerYear: results.reduce((a, r) => a + r.kwhPerYear, 0),
    totalCostPerYear: round2(results.reduce((a, r) => a + r.costPerYear, 0)),
    totalCostPerMonth: round2(results.reduce((a, r) => a + r.costPerYear, 0) / 12),
  };
}

/* ---------------- UI helpers (same patterns as Categories B/C/D) ---------------- */

let mountSeq = 0;
const q = (root, s) => root.querySelector(s);
const qa = (root, s) => [...root.querySelectorAll(s)];
const fieldVal = (root, k) => q(root, `[data-field="${k}"]`)?.value ?? '';
const fieldNum = (root, k, fb = 0) => { const n = Number(fieldVal(root, k)); return Number.isFinite(n) ? n : fb; };
const fieldChecked = (root, k) => Boolean(q(root, `[data-field="${k}"]`)?.checked);
const intro = (text) => `<p class="muted small" style="margin:0 0 .75rem">${esc(text)}</p>`;
function field(uid, key, label, inner) {
  return `<div class="field"><label for="${uid}-${key}">${esc(label)}</label>${inner}</div>`;
}
const textIn = (uid, key, label, value = '', extra = '') => field(uid, key, label,
  `<input id="${uid}-${key}" class="input" data-field="${key}" type="text" value="${esc(value)}" ${extra}>`);
const numIn = (uid, key, label, value, extra = 'step="any"') => field(uid, key, label,
  `<input id="${uid}-${key}" class="input" data-field="${key}" type="number" value="${esc(value)}" ${extra}>`);
const dateIn = (uid, key, label, value, type = 'date') => field(uid, key, label,
  `<input id="${uid}-${key}" class="input" data-field="${key}" type="${type}" value="${esc(value)}">`);
function selectIn(uid, key, label, options, value) {
  const opts = options.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(value) ? ' selected' : ''}>${esc(l)}</option>`).join('');
  return field(uid, key, label, `<select id="${uid}-${key}" class="select" data-field="${key}">${opts}</select>`);
}
const checkIn = (key, label, checked = false) =>
  `<label class="check"><input type="checkbox" data-field="${key}"${checked ? ' checked' : ''}> ${esc(label)}</label>`;
const areaIn = (uid, key, label, value = '', rows = 8) => field(uid, key, label,
  `<textarea id="${uid}-${key}" class="textarea" data-field="${key}" rows="${rows}" spellcheck="false">${esc(value)}</textarea>`);
const outputBox = (uid, label = 'Output', rows = 10, filename = '') => field(uid, 'output', label,
  `<textarea id="${uid}-output" class="textarea output" data-output${filename ? ` data-filename="${esc(filename)}"` : ''} rows="${rows}" readonly aria-live="polite" spellcheck="false"></textarea>`);
const statsBox = () => '<div class="stats" data-stats style="margin:.75rem 0"></div>';
const previewBox = (label = 'Preview') => `<div class="field"><label>${esc(label)}</label>`
  + '<div data-preview style="border:1px solid var(--border,#2a3a32);border-radius:14px;padding:1rem;overflow:auto"></div></div>';
function setStats(root, items) {
  const box = q(root, '[data-stats]'); if (!box) return;
  box.innerHTML = items.map(([l, v]) => `<div class="stat"><strong>${esc(v)}</strong><span>${esc(l)}</span></div>`).join('');
}
function setOutput(root, text) {
  const out = q(root, '[data-output]'); if (out) out.value = String(text ?? '');
}
function setPreview(root, html) {
  const box = q(root, '[data-preview]'); if (box) box.innerHTML = html;
}
const btnRow = (buttons) => `<div class="row" style="display:flex;flex-wrap:wrap;gap:.5rem;margin:.6rem 0">${buttons}</div>`;
const btn = (action, label, primary = false) =>
  `<button type="button" class="btn ${primary ? 'btn-primary' : 'btn-ghost'}" data-action="${action}">${esc(label)}</button>`;
const tableHtml = (heads, rows) => '<div style="overflow:auto"><table style="border-collapse:collapse;width:100%;font-size:.9rem">'
  + `<thead><tr>${heads.map((h) => `<th style="text-align:left;padding:.4rem;border-bottom:1px solid var(--border,#2a3a32)">${esc(h)}</th>`).join('')}</tr></thead>`
  + `<tbody>${rows.map((r) => `<tr>${r.map((c) => `<td style="padding:.4rem;border-bottom:1px solid var(--border,#2a3a32)">${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const grid2 = (left, right) => `<div class="tool-grid" style="align-items:start"><section>${left}</section><section>${right}</section></div>`;
const currencyIn = (uid, value = '£') => selectIn(uid, 'symbol', 'Currency',
  [['£', '£ GBP'], ['$', '$ USD'], ['€', '€ EUR']], value);
const todayIso = () => new Date().toISOString().slice(0, 10);
function lineChartSvg(points, { width = 640, height = 220, label = 'Chart' } = {}) {
  const vals = points.map((p) => Number(p.y)).filter(Number.isFinite);
  if (vals.length < 2) return '<p class="muted">Not enough data for a chart.</p>';
  const min = Math.min(0, ...vals); const max = Math.max(...vals);
  const span = max - min || 1;
  const xs = points.map((p) => Number(p.x));
  const xMin = Math.min(...xs); const xMax = Math.max(...xs); const xSpan = xMax - xMin || 1;
  const pad = 34;
  const coords = points.map((p) => [
    pad + (Number(p.x) - xMin) / xSpan * (width - pad * 2),
    height - pad - (Number(p.y) - min) / span * (height - pad * 2),
  ]);
  const poly = coords.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  return `<svg viewBox="0 0 ${width} ${height}" width="100%" role="img" aria-label="${esc(label)}" style="max-width:${width}px">`
    + `<line x1="${pad}" y1="${height - pad}" x2="${width - pad}" y2="${height - pad}" stroke="currentColor" opacity=".35"/>`
    + `<line x1="${pad}" y1="${pad}" x2="${pad}" y2="${height - pad}" stroke="currentColor" opacity=".35"/>`
    + `<polyline fill="none" stroke="#38bdf8" stroke-width="2.5" points="${poly}"/>`
    + coords.map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3" fill="#38bdf8"/>`).join('')
    + `<text x="${pad}" y="18" fill="currentColor" font-size="12">${esc(fmtSmart(max))}</text>`
    + `<text x="${pad}" y="${height - 8}" fill="currentColor" font-size="12">${esc(fmtSmart(min))}</text>`
    + `<text x="${width - pad - 60}" y="${height - 8}" fill="currentColor" font-size="12">${esc(points[points.length - 1].xLabel ?? points[points.length - 1].x)}</text></svg>`;
}
function liveTool(root, helpers, html, compute, { emptyStatus = 'Type or paste input to see the result.' } = {}) {
  root.innerHTML = html;
  const update = () => {
    try {
      const result = compute(root);
      if (typeof result === 'string') { setOutput(root, result); if (result) helpers.setStatus('Done — result updates as you type.', 'ok'); }
      else if (result) {
        setOutput(root, result.output ?? '');
        if (result.stats) setStats(root, result.stats);
        if (result.preview != null) setPreview(root, result.preview);
        helpers.setStatus(result.status || 'Done — result updates as you type.', 'ok');
      }
    } catch (e) {
      setOutput(root, ''); setPreview(root, ''); setStats(root, []);
      helpers.setStatus(e.message, 'error');
    }
  };
  qa(root, 'input, select, textarea').forEach((el) => {
    if (el.hasAttribute('data-output') || el.type === 'file') return;
    el.addEventListener('input', update);
    el.addEventListener('change', update);
  });
  update();
  if (!q(root, '[data-output]')?.value) helpers.setStatus(emptyStatus);
  return update;
}

/* --- mounters --- */

function mountSplitBill(root, helpers, uid) {
  return liveTool(root, helpers,
    intro('Split a bill evenly or itemised, add or extract VAT/sales tax, and add a tip. Shares always sum exactly to the total — leftover pennies go to the first people.')
    + grid2(
      currencyIn(uid) + numIn(uid, 'amount', 'Bill amount', 120, 'step="0.01" min="0"')
      + selectIn(uid, 'vatMode', 'VAT / sales tax', [['extract', 'Extract VAT from amount (already included)'],
        ['add', 'Add VAT on top'], ['none', 'No VAT']], 'extract')
      + selectIn(uid, 'vatPreset', 'VAT rate preset', [['20', '20% standard'], ['10', '10%'],
        ['5', '5% reduced'], ['0', '0%'], ['custom', 'Custom (below)']], '20')
      + numIn(uid, 'vatCustom', 'Custom VAT %', 20, 'step="any" min="0"')
      + numIn(uid, 'tip', 'Tip %', 10, 'step="any" min="0"')
      + selectIn(uid, 'tipOn', 'Tip calculated on', [['post', 'Post-VAT total'], ['pre', 'Pre-VAT (net) amount']], 'post')
      + numIn(uid, 'people', 'Split between (people)', 4, 'step="1" min="1"')
      + areaIn(uid, 'items', 'Itemised mode (optional) — one per line: name: amount', '', 5)
      + '<p class="muted small">Leave itemised empty for an even split. In itemised mode each person pays their items plus their share of VAT/tip. If the bill amount differs from the item total, proportions still follow the items.</p>',
      outputBox(uid, 'Breakdown', 14) + statsBox() + previewBox('Who pays what')),
    () => {
      const symbol = fieldVal(root, 'symbol') || '£';
      const preset = fieldVal(root, 'vatPreset');
      const vatRate = preset === 'custom' ? fieldNum(root, 'vatCustom') : Number(preset);
      const items = parseItemisedBill(fieldVal(root, 'items'));
      const r = splitBill({
        amount: fieldNum(root, 'amount'), vatMode: fieldVal(root, 'vatMode'), vatRate,
        tipPercent: fieldNum(root, 'tip'), tipOn: fieldVal(root, 'tipOn'),
        people: fieldNum(root, 'people', 1), items,
      });
      const lines = [
        `Bill entered: ${money(r.amount, symbol)}`,
        `Net (ex VAT): ${money(r.net, symbol)}`,
        `VAT at ${fmtSmart(r.vatRate)}%: ${money(r.vat, symbol)}`,
        `Gross (inc VAT): ${money(r.gross, symbol)}`,
        `Tip ${fmtSmart(r.tipPercent)}% on ${r.tipOn === 'pre' ? 'pre' : 'post'}-VAT ${money(r.tipBase, symbol)}: ${money(r.tip, symbol)}`,
        `TOTAL TO PAY: ${money(r.total, symbol)}`,
        '',
        ...r.shares.map((s) => `${s.name}: ${money(s.share, symbol)}`
          + (s.itemAmount != null ? ` (items ${money(s.itemAmount, symbol)}, VAT share ${money(s.vatShare, symbol)}, tip share ${money(s.tipShare, symbol)})` : '')),
        `Shares sum: ${money(r.sharesSum, symbol)}`,
      ];
      return {
        output: lines.join('\n'),
        stats: [['Total', money(r.total, symbol)], ['Per person (first)', money(r.shares[0]?.share, symbol)],
          ['VAT', money(r.vat, symbol)], ['Tip', money(r.tip, symbol)]],
        preview: tableHtml(['Person', 'Pays', 'VAT share', 'Tip share'],
          r.shares.map((s) => [s.name, money(s.share, symbol), money(s.vatShare, symbol), money(s.tipShare, symbol)])),
      };
    });
}

function mountUnits(root, helpers, uid) {
  let stored = {};
  try { stored = JSON.parse(localStorage.getItem('vorhand-tools:fx-rates') || '{}') || {}; } catch { stored = {}; }
  const rates = { ...DEFAULT_FX_RATES, ...stored };
  const catOptions = Object.entries(UNITS).map(([k, v]) => [k, v.label]);
  const unitOptions = (cat) => Object.entries(UNITS[cat].units).map(([k, v]) => [k, v.label]);
  const fxCodes = Object.keys(DEFAULT_FX_RATES);
  const rateInputs = fxCodes.map((code) => field(uid, `rate-${code}`, `${code} per £1`,
    `<input id="${uid}-rate-${code}" class="input" data-rate="${code}" type="number" step="any" min="0" value="${esc(rates[code])}">`)).join('');
  const update = liveTool(root, helpers,
    intro('Convert length, mass, temperature, area, volume, speed, pressure, energy and data — plus currency using your own editable rates. Rates are editable example rates — not live, and are saved only in this browser.')
    + grid2(
      selectIn(uid, 'category', 'Category', catOptions, 'length')
      + numIn(uid, 'value', 'Value', 1)
      + selectIn(uid, 'from', 'From', unitOptions('length'), 'mi')
      + btnRow(btn('swap', '⇅ Swap from / to'))
      + selectIn(uid, 'to', 'To', unitOptions('length'), 'km')
      + '<h3>Currency (custom rates)</h3>'
      + '<p class="muted small">Editable example rates — not live. Edit them to match your bank / bureau; conversions go via GBP.</p>'
      + numIn(uid, 'fxAmount', 'Currency amount', 100, 'step="0.01"')
      + selectIn(uid, 'fxFrom', 'From currency', fxCodes.map((c) => [c, c]), 'GBP')
      + selectIn(uid, 'fxTo', 'To currency', fxCodes.map((c) => [c, c]), 'USD')
      + rateInputs
      + btnRow(btn('resetRates', 'Reset example rates')),
      outputBox(uid, 'Result', 10) + statsBox() + previewBox('All units')),
    () => {
      const category = fieldVal(root, 'category');
      const fromSel = q(root, '[data-field="from"]'); const toSel = q(root, '[data-field="to"]');
      if (fromSel && fromSel.dataset.cat !== category) {
        const defaults = { length: ['mi', 'km'], mass: ['kg', 'lb'], temperature: ['C', 'F'],
          area: ['m2', 'ft2'], volume: ['l', 'galUK'], speed: ['mph', 'kmh'],
          pressure: ['bar', 'psi'], energy: ['kWh', 'MJ'], data: ['GB', 'GiB'] }[category]
          || [Object.keys(UNITS[category].units)[0], Object.keys(UNITS[category].units)[1]];
        const optsHtml = unitOptions(category)
          .map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join('');
        fromSel.innerHTML = optsHtml; toSel.innerHTML = optsHtml;
        fromSel.value = defaults[0]; toSel.value = defaults[1];
        fromSel.dataset.cat = category; toSel.dataset.cat = category;
      }
      const value = fieldNum(root, 'value');
      const from = fieldVal(root, 'from'); const to = fieldVal(root, 'to');
      const result = convertUnit(value, category, from, to);
      const currentRates = {};
      qa(root, '[data-rate]').forEach((el) => { currentRates[el.dataset.rate] = Number(el.value); });
      try { localStorage.setItem('vorhand-tools:fx-rates', JSON.stringify(currentRates)); } catch { /* private mode */ }
      const fx = convertCurrency(fieldNum(root, 'fxAmount'), fieldVal(root, 'fxFrom'),
        fieldVal(root, 'fxTo'), currentRates);
      const allRows = Object.entries(UNITS[category].units).map(([code, def]) => [
        def.label, fmtSmart(convertUnit(value, category, from, code)),
      ]);
      return {
        output: [
          `${fmtSmart(value)} ${UNITS[category].units[from].label} = ${fmtSmart(result)} ${UNITS[category].units[to].label}`,
          '',
          `Currency: ${fmtSmart(fx.amount)} ${fx.from} = ${fmtSmart(round2(fx.result))} ${fx.to}`,
          `(via £${fmtSmart(round2(fx.inGbp))} GBP at your editable rates — not live)`,
          `Implied rate: 1 ${fx.from} = ${fmtSmart(fx.rate)} ${fx.to}`,
        ].join('\n'),
        stats: [['Converted', fmtSmart(result)], ['Currency', `${fmtSmart(round2(fx.result))} ${fx.to}`]],
        preview: tableHtml([`${fmtSmart(value)} ${from} in…`, 'Value'], allRows),
      };
    });
  q(root, '[data-action="swap"]')?.addEventListener('click', () => {
    const fromSel = q(root, '[data-field="from"]'); const toSel = q(root, '[data-field="to"]');
    [fromSel.value, toSel.value] = [toSel.value, fromSel.value];
    update();
  });
  q(root, '[data-action="resetRates"]')?.addEventListener('click', () => {
    qa(root, '[data-rate]').forEach((el) => { el.value = DEFAULT_FX_RATES[el.dataset.rate]; });
    update();
    helpers.setStatus('Example rates restored (editable — not live).', 'ok');
  });
  return update;
}

function mountCompound(root, helpers, uid) {
  return liveTool(root, helpers,
    intro('See how savings grow with compound interest and regular monthly contributions. Optionally show the inflation-adjusted (real) value.')
    + grid2(
      currencyIn(uid) + numIn(uid, 'principal', 'Starting amount', 1000, 'step="0.01" min="0"')
      + numIn(uid, 'monthly', 'Monthly contribution', 100, 'step="0.01" min="0"')
      + numIn(uid, 'rate', 'Annual interest rate %', 5, 'step="any"')
      + numIn(uid, 'years', 'Years', 10, 'step="any" min="0"')
      + selectIn(uid, 'compounding', 'Compounding', [['monthly', 'Monthly'], ['annual', 'Annual'],
        ['quarterly', 'Quarterly'], ['weekly', 'Weekly'], ['daily', 'Daily']], 'monthly')
      + numIn(uid, 'inflation', 'Inflation % (for real value, 0 = off)', 2, 'step="any"'),
      outputBox(uid, 'Summary', 10) + statsBox() + previewBox('Growth chart + yearly table')),
    () => {
      const symbol = fieldVal(root, 'symbol') || '£';
      const r = compoundGrowth({
        principal: fieldNum(root, 'principal'), monthlyContribution: fieldNum(root, 'monthly'),
        annualRate: fieldNum(root, 'rate'), years: fieldNum(root, 'years', 1),
        compounding: fieldVal(root, 'compounding'), inflationRate: fieldNum(root, 'inflation'),
      });
      const chart = lineChartSvg(r.rows.map((row) => ({ x: row.year, y: row.balance, xLabel: `Year ${row.year}` })),
        { label: 'Savings balance over time' });
      return {
        output: [
          `Final balance: ${money(r.finalBalance, symbol)}`,
          `You put in: ${money(r.totalContributions, symbol)} (starting ${money(r.principal, symbol)} + ${money(r.monthlyContribution, symbol)}/month)`,
          `Interest earned: ${money(r.totalInterest, symbol)}`,
          r.inflationRate ? `Real value after ${fmtSmart(r.inflationRate)}% inflation: ${money(r.realFinalBalance, symbol)} in today's money` : '',
        ].filter(Boolean).join('\n'),
        stats: [['Final balance', money(r.finalBalance, symbol)],
          ['Interest', money(r.totalInterest, symbol)],
          ['Contributions', money(r.totalContributions, symbol)]],
        preview: chart + tableHtml(['Year', 'Balance', 'Put in', 'Interest', 'Real value'],
          r.rows.map((row) => [fmtSmart(row.year), money(row.balance, symbol),
            money(row.contributions, symbol), money(row.interest, symbol), money(row.realBalance, symbol)])),
      };
    });
}

function mountLoan(root, helpers, uid) {
  const computeLoan = () => loanCalc({
    amount: fieldNum(root, 'amount'), apr: fieldNum(root, 'apr'),
    years: fieldNum(root, 'years'), months: fieldNum(root, 'months'),
    overpayment: fieldNum(root, 'overpayment'),
  });
  const update = liveTool(root, helpers,
    intro('Monthly payment (EMI) for a loan, mortgage or car finance, with optional monthly overpayment. Download the full monthly amortisation schedule as CSV.')
    + grid2(
      currencyIn(uid) + numIn(uid, 'amount', 'Loan amount', 100000, 'step="0.01" min="0"')
      + numIn(uid, 'apr', 'APR / annual rate %', 5, 'step="any" min="0"')
      + numIn(uid, 'years', 'Term — years', 25, 'step="1" min="0"')
      + numIn(uid, 'months', 'Term — extra months', 0, 'step="1" min="0"')
      + numIn(uid, 'overpayment', 'Monthly overpayment (optional)', 0, 'step="0.01" min="0"')
      + btnRow(btn('csv', 'Download monthly schedule (CSV)', true)),
      outputBox(uid, 'Summary', 12) + statsBox() + previewBox('Yearly summary')),
    () => {
      const symbol = fieldVal(root, 'symbol') || '£';
      const r = computeLoan();
      return {
        output: [
          `Monthly payment: ${money(r.monthlyPayment, symbol)}`
            + (r.overpayment ? ` (+ ${money(r.overpayment, symbol)} overpayment = ${money(r.monthlyPaymentWithOverpayment, symbol)})` : ''),
          `Payoff time: ${r.payoffYears} years ${r.payoffExtraMonths} months (${r.payoffMonths} payments)`,
          `Total interest: ${money(r.totalInterest, symbol)}`,
          `Total repaid: ${money(r.totalPaid, symbol)}`,
          r.overpayment ? `Overpaying saves ${money(r.interestSaved, symbol)} interest and ${r.monthsSaved} months.` : '',
        ].filter(Boolean).join('\n'),
        stats: [['Monthly payment', money(r.monthlyPayment, symbol)],
          ['Total interest', money(r.totalInterest, symbol)],
          ['Payoff', `${r.payoffMonths} months`]],
        preview: tableHtml(['Year', 'Paid', 'Interest', 'Principal', 'Balance left'],
          r.yearly.map((y) => [y.year, money(y.paid, symbol), money(y.interest, symbol),
            money(y.principal, symbol), money(y.balance, symbol)])),
      };
    });
  q(root, '[data-action="csv"]')?.addEventListener('click', () => {
    try {
      const r = computeLoan();
      const csv = 'month,payment,interest,principal,balance\n'
        + r.schedule.map((s) => [s.month, s.payment.toFixed(2), s.interest.toFixed(2),
          s.principal.toFixed(2), s.balance.toFixed(2)].join(',')).join('\n');
      helpers.download('amortisation-schedule.csv', csv);
      helpers.setStatus('Downloaded amortisation-schedule.csv.', 'ok');
    } catch (e) { helpers.setStatus(e.message, 'error'); }
  });
  return update;
}

function mountDiscount(root, helpers, uid) {
  return liveTool(root, helpers,
    intro('Stacked discounts, margin vs markup, and break-even units. Margin is profit as a share of price; markup is profit as a share of cost — they are not the same.')
    + grid2(
      currencyIn(uid)
      + '<h3>Discount</h3>' + numIn(uid, 'price', 'Price', 100, 'step="0.01" min="0"')
      + textIn(uid, 'discounts', 'Discounts % (comma list, applied in order)', '20, 10')
      + checkIn('addVat', 'Add VAT after discount') + numIn(uid, 'vatRate', 'VAT %', 20)
      + '<h3>Margin / markup</h3>' + numIn(uid, 'cost', 'Cost', 60, 'step="0.01"')
      + numIn(uid, 'sellPrice', 'Selling price (blank to derive from % below)', 100, 'step="0.01"')
      + numIn(uid, 'marginPct', '…or target margin % (clear price to use)', 40)
      + numIn(uid, 'markupPct', '…or target markup % (clear price + margin)', 66.67)
      + '<h3>Break-even</h3>' + numIn(uid, 'fixed', 'Fixed costs', 5000, 'step="0.01"')
      + numIn(uid, 'bePrice', 'Price per unit', 25, 'step="0.01"')
      + numIn(uid, 'beVariable', 'Variable cost per unit', 15, 'step="0.01"'),
      outputBox(uid, 'Results', 16) + statsBox()),
    () => {
      const symbol = fieldVal(root, 'symbol') || '£';
      const d = discountCalc({
        price: fieldNum(root, 'price'), discounts: fieldVal(root, 'discounts'),
        addVat: fieldChecked(root, 'addVat'), vatRate: fieldNum(root, 'vatRate'),
      });
      const sellRaw = fieldVal(root, 'sellPrice').trim();
      const marginRaw = fieldVal(root, 'marginPct').trim();
      const m = marginCalc(sellRaw !== ''
        ? { cost: fieldNum(root, 'cost'), price: Number(sellRaw) }
        : marginRaw !== ''
          ? { cost: fieldNum(root, 'cost'), marginPercent: Number(marginRaw) }
          : { cost: fieldNum(root, 'cost'), markupPercent: fieldNum(root, 'markupPct') });
      const be = breakevenCalc({ fixedCosts: fieldNum(root, 'fixed'),
        price: fieldNum(root, 'bePrice'), variableCost: fieldNum(root, 'beVariable') });
      return {
        output: [
          'DISCOUNT',
          ...d.steps.map((s) => `  −${fmtSmart(s.discount)}%: −${money(s.amountOff, symbol)} → ${money(s.priceAfter, symbol)}`),
          `  Final: ${money(d.finalPrice, symbol)} (saved ${money(d.totalSaved, symbol)}, effective ${fmtSmart(d.effectiveDiscount)}% off`
            + (d.vat ? `, incl. ${money(d.vat, symbol)} VAT` : '') + ')',
          '',
          'MARGIN / MARKUP',
          `  Cost ${money(m.cost, symbol)} → price ${money(m.price, symbol)}: profit ${money(m.profit, symbol)}`,
          `  Margin ${fmtSmart(m.marginPercent)}% of price · Markup ${fmtSmart(m.markupPercent)}% on cost`,
          '',
          'BREAK-EVEN',
          `  Contribution per unit: ${money(be.contributionPerUnit, symbol)}`,
          `  Break-even: ${fmtSmart(round2(be.units))} units → sell ${be.unitsRoundedUp} units (${money(be.revenueAtBreakeven, symbol)} revenue)`,
        ].join('\n'),
        stats: [['Discounted price', money(d.finalPrice, symbol)],
          ['Margin', `${fmtSmart(m.marginPercent)}%`], ['Markup', `${fmtSmart(m.markupPercent)}%`],
          ['Break-even units', String(be.unitsRoundedUp)]],
      };
    });
}

function mountPercent(root, helpers, uid) {
  return liveTool(root, helpers,
    intro('Everyday percentages both ways round, plus ratio simplifying, splitting a total by ratio, and scaling recipes.')
    + grid2(
      numIn(uid, 'x', 'First number (x)', 20) + numIn(uid, 'y', 'Second number (y)', 80)
      + '<h3>Ratio a:b</h3>' + numIn(uid, 'a', 'Ratio a', 6) + numIn(uid, 'b', 'Ratio b', 4)
      + numIn(uid, 'total', 'Split this total by the ratio', 100)
      + numIn(uid, 'scaleToA', 'Scale ratio so a becomes', 12)
      + '<h3>Recipe scaling</h3>' + numIn(uid, 'recipeFrom', 'Recipe serves / quantity from', 4)
      + numIn(uid, 'recipeTo', 'Scale to', 6)
      + numIn(uid, 'recipeQty', 'Ingredient quantity to scale', 200),
      outputBox(uid, 'Results', 16) + statsBox()),
    () => {
      const p = percentCalc({ x: fieldNum(root, 'x'), y: fieldNum(root, 'y') });
      const r = ratioCalc({ a: fieldNum(root, 'a'), b: fieldNum(root, 'b'),
        total: fieldNum(root, 'total'), scaleToA: fieldNum(root, 'scaleToA'),
        recipeFrom: fieldNum(root, 'recipeFrom'), recipeTo: fieldNum(root, 'recipeTo') });
      const pct = (v) => v == null ? 'undefined (divide by zero)' : `${fmtSmart(round2(v))}%`;
      return {
        output: [
          `${fmtSmart(p.x)}% of ${fmtSmart(p.y)} = ${fmtSmart(p.xPercentOfY)}`,
          `${fmtSmart(p.x)} is ${pct(p.xAsPercentOfY)} of ${fmtSmart(p.y)}`,
          `${fmtSmart(p.y)} is ${pct(p.yAsPercentOfX)} of ${fmtSmart(p.x)}`,
          `Change ${fmtSmart(p.x)} → ${fmtSmart(p.y)}: ${pct(p.changeFromXToY)} (${p.difference >= 0 ? '+' : ''}${fmtSmart(p.difference)})`,
          `${fmtSmart(p.x)} + ${fmtSmart(p.y)}% = ${fmtSmart(p.xPlusYPercent)} · ${fmtSmart(p.x)} − ${fmtSmart(p.y)}% = ${fmtSmart(p.xMinusYPercent)}`,
          '',
          `Ratio ${fmtSmart(r.a)}:${fmtSmart(r.b)} simplifies to ${r.simplified.text}`
            + (r.simplified.decimal != null ? ` (${fmtSmart(round2(r.simplified.decimal))} : 1)` : ''),
          `Split ${fmtSmart(r.splitTotal)} by ${r.simplified.text}: ${fmtSmart(round2(r.shareA))} and ${fmtSmart(round2(r.shareB))}`,
          `Scaled to a=${fmtSmart(r.scaledA)}: ${fmtSmart(r.scaledA)}:${fmtSmart(round2(r.scaledB))} (×${fmtSmart(round2(r.scaleFactor))})`,
          '',
          `Recipe scale factor: ×${fmtSmart(round2(r.recipeFactor))}`
            + ` — ${fmtSmart(fieldNum(root, 'recipeQty'))} becomes ${fmtSmart(round2(fieldNum(root, 'recipeQty') * r.recipeFactor))}`,
        ].join('\n'),
        stats: [[`${fmtSmart(p.x)}% of ${fmtSmart(p.y)}`, fmtSmart(round2(p.xPercentOfY))],
          ['Simplified ratio', r.simplified.text],
          ['Recipe factor', `×${fmtSmart(round2(r.recipeFactor))}`]],
      };
    });
}

function mountFreelance(root, helpers, uid) {
  const invoiceData = () => {
    const totals = invoiceTotals(fieldVal(root, 'lines'),
      fieldNum(root, 'vatRate'), fieldNum(root, 'discount'));
    return { totals, symbol: fieldVal(root, 'symbol') || '£',
      client: fieldVal(root, 'client'), invoiceNo: fieldVal(root, 'invoiceNo'),
      date: fieldVal(root, 'invoiceDate'), from: fieldVal(root, 'from'),
      notes: fieldVal(root, 'notes') };
  };
  const update = liveTool(root, helpers,
    intro('Convert salary ↔ hourly ↔ day rate allowing for non-billable time, then build an invoice and download it as a printable HTML file (open it and print / save as PDF from your browser).')
    + grid2(
      currencyIn(uid)
      + '<h3>Rate converter</h3>'
      + selectIn(uid, 'rateMode', 'I know my…', [['salary', 'Annual salary / target income'],
        ['hourly', 'Hourly rate'], ['day', 'Day rate']], 'salary')
      + numIn(uid, 'rateValue', 'Amount', 50000, 'step="0.01" min="0"')
      + numIn(uid, 'hoursPerWeek', 'Hours per week', 37.5)
      + numIn(uid, 'weeksPerYear', 'Working weeks per year', 48)
      + numIn(uid, 'billable', 'Billable % of that time', 75)
      + '<h3>Invoice</h3>'
      + textIn(uid, 'invoiceNo', 'Invoice number', 'INV-001')
      + dateIn(uid, 'invoiceDate', 'Invoice date', todayIso())
      + textIn(uid, 'client', 'Client', 'Example Client Ltd')
      + textIn(uid, 'from', 'From (you / your business)', '')
      + areaIn(uid, 'lines', 'Lines — description | qty | unit price', 'Consulting | 2 | 450\nHosting setup | 1 | 120', 5)
      + numIn(uid, 'vatRate', 'VAT %', 20) + numIn(uid, 'discount', 'Discount %', 0)
      + textIn(uid, 'notes', 'Notes / payment terms', 'Payment within 14 days.')
      + btnRow(btn('downloadInvoice', 'Download invoice (.html)', true) + btn('printInvoice', 'Print invoice')),
      outputBox(uid, 'Rates + invoice totals', 16) + statsBox() + previewBox('Invoice preview')),
    () => {
      const symbol = fieldVal(root, 'symbol') || '£';
      const mode = fieldVal(root, 'rateMode');
      const rates = rateConvert({
        [mode === 'salary' ? 'salary' : mode === 'hourly' ? 'hourlyRate' : 'dayRate']: fieldNum(root, 'rateValue'),
        hoursPerWeek: fieldNum(root, 'hoursPerWeek'), weeksPerYear: fieldNum(root, 'weeksPerYear'),
        billablePercent: fieldNum(root, 'billable'),
      });
      const { totals } = invoiceData();
      return {
        output: [
          `Annual: ${money(rates.annual, symbol)} (${money(rates.monthlyEquivalent, symbol)}/month)`,
          `Hourly rate: ${money(rates.hourlyRate, symbol)} · Day rate: ${money(rates.dayRate, symbol)} · Weekly: ${money(rates.weeklyRate, symbol)}`,
          `Based on ${fmtSmart(rates.billableHours)} billable hours / ${fmtSmart(rates.billableDays)} billable days a year.`,
          '',
          'INVOICE',
          ...totals.lines.map((l) => `  ${l.description} × ${fmtSmart(l.qty)} @ ${money(l.unitPrice, symbol)} = ${money(l.lineTotal, symbol)}`),
          `  Subtotal ${money(totals.subtotal, symbol)}`
            + (totals.discountAmount ? ` − discount ${money(totals.discountAmount, symbol)}` : '')
            + ` + VAT ${money(totals.vatAmount, symbol)}`,
          `  TOTAL DUE: ${money(totals.total, symbol)}`,
        ].join('\n'),
        stats: [['Day rate', money(rates.dayRate, symbol)],
          ['Hourly', money(rates.hourlyRate, symbol)],
          ['Invoice total', money(totals.total, symbol)]],
        preview: tableHtml(['Description', 'Qty', 'Unit', 'Amount'],
          totals.lines.map((l) => [l.description, fmtSmart(l.qty),
            money(l.unitPrice, symbol), money(l.lineTotal, symbol)]))
          + `<p><strong>Total due: ${esc(money(totals.total, symbol))}</strong> `
          + `(subtotal ${esc(money(totals.subtotal, symbol))}, VAT ${esc(money(totals.vatAmount, symbol))})</p>`,
      };
    });
  q(root, '[data-action="downloadInvoice"]')?.addEventListener('click', () => {
    try {
      const data = invoiceData();
      const name = `invoice-${(data.invoiceNo || 'invoice').replace(/[^\w-]+/g, '-')}.html`;
      helpers.download(name, invoiceHtml(data));
      helpers.setStatus(`Downloaded ${name} — open it in a browser to print or save as PDF.`, 'ok');
    } catch (e) { helpers.setStatus(e.message, 'error'); }
  });
  q(root, '[data-action="printInvoice"]')?.addEventListener('click', () => {
    try {
      const win = window.open('', '_blank');
      if (!win) { helpers.setStatus('Pop-up blocked — download the invoice HTML instead.', 'error'); return; }
      win.document.open();
      win.document.write(invoiceHtml(invoiceData()));
      win.document.close();
      win.focus();
      win.print();
    } catch (e) { helpers.setStatus(e.message, 'error'); }
  });
  return update;
}

function mountFuel(root, helpers, uid) {
  return liveTool(root, helpers,
    intro('Compare a petrol/diesel trip with an EV trip. CO₂ figures are rough estimates (petrol ≈2.31 kg/litre burned; grid electricity varies) — use them for comparison, not reporting.')
    + grid2(
      currencyIn(uid)
      + numIn(uid, 'distance', 'Distance', 200, 'step="any" min="0"')
      + selectIn(uid, 'distanceUnit', 'Distance unit', [['mi', 'Miles'], ['km', 'Kilometres']], 'mi')
      + '<h3>Petrol / diesel</h3>'
      + numIn(uid, 'mpg', 'MPG (UK gallons, 0 to use L/100km)', 45)
      + numIn(uid, 'l100', '…or litres per 100 km', 0)
      + numIn(uid, 'fuelPrice', 'Fuel price per litre', 1.45, 'step="0.001" min="0"')
      + '<h3>Electric</h3>'
      + numIn(uid, 'kwh100', 'kWh per 100 km (0 to use mi/kWh)', 18)
      + numIn(uid, 'miKwh', '…or miles per kWh', 0)
      + numIn(uid, 'evPrice', 'Electricity price (pence per kWh)', 25, 'step="any" min="0"'),
      outputBox(uid, 'Trip comparison', 14) + statsBox()),
    () => {
      const symbol = fieldVal(root, 'symbol') || '£';
      const r = tripCost({
        distance: fieldNum(root, 'distance'), distanceUnit: fieldVal(root, 'distanceUnit'),
        mpg: fieldNum(root, 'mpg'), litresPer100km: fieldNum(root, 'l100') || null,
        fuelPricePerLitre: fieldNum(root, 'fuelPrice'),
        evKwhPer100km: fieldNum(root, 'kwh100') || null,
        evMilesPerKwh: fieldNum(root, 'miKwh'),
        electricityPencePerKwh: fieldNum(root, 'evPrice'),
      });
      const pence = (v) => v == null ? '—' : `${fmtSmart(round2(v * 100))}p`;
      return {
        output: [
          `Distance: ${fmtSmart(round2(r.distanceMi))} miles (${fmtSmart(round2(r.distanceKm))} km)`,
          '',
          r.fuelCost != null
            ? `Fuel: ${fmtSmart(round2(r.litres))} litres (${fmtSmart(round2(r.gallonsUK))} UK gal) → ${money(r.fuelCost, symbol)}`
              + `\n  ${pence(r.fuelPerMile)}/mile · ${pence(r.fuelPerKm)}/km · CO₂ estimate ${fmtSmart(round2(r.fuelCo2Kg))} kg`
            : 'Fuel: enter MPG or L/100km.',
          r.evCost != null
            ? `EV: ${fmtSmart(round2(r.kwh))} kWh → ${money(r.evCost, symbol)}`
              + `\n  ${pence(r.evPerMile)}/mile · ${pence(r.evPerKm)}/km · CO₂ estimate ${fmtSmart(round2(r.evCo2Kg))} kg`
            : 'EV: enter kWh/100km or miles/kWh.',
          r.savingWithEv != null
            ? `\n${r.savingWithEv >= 0 ? 'EV saves' : 'Fuel saves'} ${money(Math.abs(r.savingWithEv), symbol)} on this trip.`
            : '',
        ].filter(Boolean).join('\n'),
        stats: [['Fuel cost', r.fuelCost == null ? '—' : money(r.fuelCost, symbol)],
          ['EV cost', r.evCost == null ? '—' : money(r.evCost, symbol)],
          ['Saving with EV', r.savingWithEv == null ? '—' : money(r.savingWithEv, symbol)]],
      };
    });
}

function mountScientific(root, helpers, uid) {
  let history = [];
  try { history = JSON.parse(localStorage.getItem('vorhand-tools:calc-history') || '[]') || []; } catch { history = []; }
  if (!Array.isArray(history)) history = [];
  const renderHistory = () => {
    const box = q(root, '[data-history]');
    if (!box) return;
    box.innerHTML = history.length
      ? history.map((h, i) => `<div style="display:flex;gap:.5rem;justify-content:space-between;padding:.25rem 0;border-bottom:1px solid var(--border,#2a3a32)">`
        + `<button type="button" class="btn btn-ghost" data-history-index="${i}" title="Reuse">${esc(h.expr)}</button>`
        + `<strong>= ${esc(fmtSmart(h.result))}</strong></div>`).join('')
      : '<p class="muted small">No history yet — press Evaluate or Enter.</p>';
    qa(box, '[data-history-index]').forEach((el) => el.addEventListener('click', () => {
      const item = history[Number(el.dataset.historyIndex)];
      const input = q(root, '[data-field="expr"]');
      if (item && input) { input.value = item.expr; update(); input.focus(); }
    }));
  };
  const update = liveTool(root, helpers,
    intro('A safe expression calculator — parsed properly, never executed as code. Supports + − * / % ^ !, brackets, implicit multiplication (2pi, 3(4+1)), sin/cos/tan and inverses, ln, log10, sqrt, cbrt, abs, exp, and constants pi, e, tau.')
    + grid2(
      textIn(uid, 'expr', 'Expression (Enter to evaluate + save to history)', '2+3*4', 'autocomplete="off"')
      + selectIn(uid, 'angle', 'Angles', [['deg', 'Degrees'], ['rad', 'Radians']], 'deg')
      + btnRow(btn('evaluate', 'Evaluate', true) + btn('clearHistory', 'Clear history'))
      + '<div class="field"><label>History tape (click to reuse)</label><div data-history></div></div>',
      outputBox(uid, 'Result', 6) + statsBox()),
    () => {
      const expr = fieldVal(root, 'expr');
      const result = evaluateExpression(expr, { deg: fieldVal(root, 'angle') === 'deg' });
      return {
        output: `${expr} = ${fmtSmart(result)}`,
        stats: [['Result', fmtSmart(result)], ['Angles', fieldVal(root, 'angle') === 'deg' ? 'Degrees' : 'Radians']],
      };
    });
  const evaluateAndSave = () => {
    try {
      const expr = fieldVal(root, 'expr').trim();
      const result = evaluateExpression(expr, { deg: fieldVal(root, 'angle') === 'deg' });
      history = [{ expr, result }, ...history.filter((h) => h.expr !== expr)].slice(0, 50);
      try { localStorage.setItem('vorhand-tools:calc-history', JSON.stringify(history)); } catch { /* private mode */ }
      renderHistory();
      update();
    } catch (e) { helpers.setStatus(e.message, 'error'); }
  };
  q(root, '[data-action="evaluate"]')?.addEventListener('click', evaluateAndSave);
  q(root, '[data-action="clearHistory"]')?.addEventListener('click', () => {
    history = [];
    try { localStorage.removeItem('vorhand-tools:calc-history'); } catch { /* ignore */ }
    renderHistory();
    helpers.setStatus('History cleared.', 'ok');
  });
  q(root, '[data-field="expr"]')?.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') { ev.preventDefault(); evaluateAndSave(); }
  });
  renderHistory();
  return update;
}

function mountStats(root, helpers, uid) {
  return liveTool(root, helpers,
    intro('Paste numbers separated by commas, spaces or new lines — or a CSV and pick a column. Quartiles use linear interpolation (the common spreadsheet method).')
    + grid2(
      areaIn(uid, 'data', 'Numbers / CSV', '4, 8, 15, 16, 23, 42', 8)
      + numIn(uid, 'column', 'CSV column to use (0 = all numbers)', 0, 'step="1" min="0"'),
      outputBox(uid, 'Statistics', 16) + statsBox() + previewBox('Histogram')),
    () => {
      const nums = parseNumbers(fieldVal(root, 'data'), fieldNum(root, 'column'));
      const r = analyseDataset(nums);
      const maxCount = Math.max(...r.histogram.map((b) => b.count), 1);
      const bw = 640 / r.histogram.length;
      const bars = r.histogram.map((b, i) => {
        const h = b.count / maxCount * 150;
        return `<rect x="${(i * bw + 2).toFixed(1)}" y="${(170 - h).toFixed(1)}" width="${(bw - 4).toFixed(1)}" height="${h.toFixed(1)}" fill="#38bdf8">`
          + `<title>${esc(fmtSmart(round2(b.from)))}–${esc(fmtSmart(round2(b.to)))}: ${b.count}</title></rect>`
          + `<text x="${(i * bw + bw / 2).toFixed(1)}" y="188" text-anchor="middle" fill="currentColor" font-size="10">${esc(fmtSmart(round2(b.from)))}</text>`
          + `<text x="${(i * bw + bw / 2).toFixed(1)}" y="${(162 - h).toFixed(1)}" text-anchor="middle" fill="currentColor" font-size="11">${b.count}</text>`;
      }).join('');
      return {
        output: [
          `Count: ${r.count} · Sum: ${fmtSmart(r.sum)}`,
          `Mean: ${fmtSmart(r.mean)} · Median: ${fmtSmart(r.median)}`,
          `Mode: ${r.modes.length ? `${r.modes.map(fmtSmart).join(', ')} (×${r.modeFrequency})` : 'none (all values unique)'}`,
          `Min: ${fmtSmart(r.min)} · Max: ${fmtSmart(r.max)} · Range: ${fmtSmart(r.range)}`,
          `Q1: ${fmtSmart(r.q1)} · Q3: ${fmtSmart(r.q3)} · IQR: ${fmtSmart(r.iqr)}`,
          `Std dev (population): ${fmtSmart(r.stdevPopulation)} · Variance: ${fmtSmart(r.variancePopulation)}`,
          `Std dev (sample): ${fmtSmart(r.stdevSample)} · Variance: ${fmtSmart(r.varianceSample)}`,
          `Sorted: ${r.sorted.slice(0, 100).map(fmtSmart).join(', ')}${r.count > 100 ? ' …' : ''}`,
        ].join('\n'),
        stats: [['Mean', fmtSmart(round2(r.mean))], ['Median', fmtSmart(round2(r.median))],
          ['Std dev (pop.)', fmtSmart(round2(r.stdevPopulation))], ['Count', String(r.count)]],
        preview: `<svg viewBox="0 0 640 200" width="100%" role="img" aria-label="Histogram" style="max-width:640px">${bars}</svg>`
          + tableHtml(['Bin', 'Count'], r.histogram.map((b) => [
            `${fmtSmart(round2(b.from))} – ${fmtSmart(round2(b.to))}`, b.count])),
      };
    });
}

function mountRoman(root, helpers, uid) {
  return liveTool(root, helpers,
    intro('Convert between numbers, Roman numerals (1–3,999) and English words — including cheque / legal style amounts and ordinals.')
    + grid2(
      textIn(uid, 'number', 'Number', '2026')
      + textIn(uid, 'roman', '…or Roman numeral to decode', 'MMXXVI')
      + textIn(uid, 'currencyWord', 'Cheque currency word', 'pounds')
      + textIn(uid, 'minorWord', 'Cheque minor unit word', 'pence'),
      outputBox(uid, 'Conversions', 12) + statsBox()),
    () => {
      const raw = fieldVal(root, 'number').trim();
      const value = Number(raw.replace(/,/g, ''));
      if (!Number.isFinite(value) || raw === '') throw new Error('Enter a number, e.g. 2026 or 123.45.');
      const romanText = fieldVal(root, 'roman').trim();
      let romanLine = '';
      if (romanText) {
        try { romanLine = `${romanText.toUpperCase()} = ${fromRoman(romanText)}`; }
        catch (e) { romanLine = `Roman input: ${e.message}`; }
      }
      const isWhole = Number.isInteger(value);
      return {
        output: [
          isWhole && value >= 1 && value <= 3999 ? `Roman: ${toRoman(value)}` : 'Roman: only whole numbers 1–3,999',
          romanLine,
          `Words: ${numberToWords(raw)}`,
          `Cheque style: ${chequeWords(value, fieldVal(root, 'currencyWord').trim() || 'pounds',
            fieldVal(root, 'minorWord').trim() || 'pence')}`,
          isWhole ? `Ordinal: ${ordinal(value)} (${ordinalWord(value)})` : '',
        ].filter(Boolean).join('\n'),
        stats: [['Roman', isWhole && value >= 1 && value <= 3999 ? toRoman(value) : '—'],
          ['Ordinal', isWhole ? ordinal(value) : '—']],
      };
    });
}

function mountDates(root, helpers, uid) {
  return liveTool(root, helpers,
    intro('Date difference, adding/subtracting time, and working days excluding weekends and your holiday list. All maths is in UTC so daylight-saving never shifts a day.')
    + grid2(
      dateIn(uid, 'start', 'Start date', '2026-12-15')
      + dateIn(uid, 'end', 'End date', '2027-01-15')
      + checkIn('inclusive', 'Count both start and end dates (inclusive)', true)
      + areaIn(uid, 'holidays', 'Holidays to exclude (one YYYY-MM-DD per line)', '2026-12-25\n2026-12-28\n2027-01-01', 4)
      + '<h3>Add / subtract from start date</h3>'
      + numIn(uid, 'addDays', 'Days', 30, 'step="1"') + numIn(uid, 'addWeeks', 'Weeks', 0, 'step="1"')
      + numIn(uid, 'addMonths', 'Months', 0, 'step="1"') + numIn(uid, 'addYears', 'Years', 0, 'step="1"'),
      outputBox(uid, 'Results', 14) + statsBox()),
    () => {
      const start = fieldVal(root, 'start'); const end = fieldVal(root, 'end');
      const diff = dateDiff(start, end);
      const holidays = fieldVal(root, 'holidays').split('\n').map((s) => s.trim()).filter(Boolean);
      const wd = workingDaysDetail(start, end, holidays, fieldChecked(root, 'inclusive'));
      const shifted = addToDate(start, {
        days: fieldNum(root, 'addDays'), weeks: fieldNum(root, 'addWeeks'),
        months: fieldNum(root, 'addMonths'), years: fieldNum(root, 'addYears'),
      });
      return {
        output: [
          `Difference: ${diff.sign < 0 ? '−' : ''}${diff.years} years, ${diff.months} months, ${diff.days} days`,
          `Total: ${diff.totalDays} days = ${diff.totalWeeks} weeks ${diff.remainingDays ? `+ ${diff.remainingDays} days` : ''} (${diff.totalMonths} whole months + ${diff.days} days)`,
          '',
          `Working days (${wd.inclusive ? 'inclusive' : 'end date excluded'}): ${wd.workingDays}`,
          `  of ${wd.calendarDays} calendar days (${wd.weekendDays} weekend days, ${wd.holidaysExcluded} holidays excluded)`,
          '',
          `Start date shifted by your add/subtract amounts: ${shifted}`,
        ].join('\n'),
        stats: [['Total days', String(diff.totalDays)], ['Working days', String(wd.workingDays)],
          ['Shifted date', shifted]],
      };
    });
}

function mountAge(root, helpers, uid) {
  const in30 = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 16);
  const update = liveTool(root, helpers,
    intro('Exact age, next birthday and day-count milestones — plus a live countdown to any date and time.')
    + grid2(
      dateIn(uid, 'dob', 'Date of birth', '2000-06-15')
      + textIn(uid, 'label', 'Countdown label', 'Launch day')
      + dateIn(uid, 'target', 'Countdown to', in30, 'datetime-local')
      + btnRow(btn('alertCountdown', '🔔 Alert me when it arrives (keep app open)')),
      outputBox(uid, 'Age + countdown', 16) + statsBox()),
    () => {
      const age = ageCalc(fieldVal(root, 'dob'), new Date());
      const targetRaw = fieldVal(root, 'target');
      const cd = targetRaw ? countdownParts(new Date(targetRaw), new Date()) : null;
      const nextMilestone = age.milestones.find((m) => !m.reached);
      return {
        output: [
          `Age: ${age.years} years, ${age.months} months, ${age.days} days`
            + (age.isBirthdayToday ? ' — happy birthday! 🎂' : ''),
          `Alive for ${fmtSmart(age.totalDays)} days (${fmtSmart(age.totalWeeks)} weeks, ${fmtSmart(age.totalMonths)} whole months)`,
          age.isBirthdayToday ? `Turned ${age.turningAge} today.`
            : `Next birthday: ${age.nextBirthday} — turning ${age.turningAge} in ${age.daysToNextBirthday} days`,
          nextMilestone ? `Next milestone: ${fmtSmart(nextMilestone.days)} days old on ${nextMilestone.date} (in ${fmtSmart(nextMilestone.daysAway)} days)` : '',
          `1 billion seconds old on: ${age.billionSecondsDate}`,
          '',
          'Milestones:',
          ...age.milestones.map((m) => `  ${fmtSmart(m.days)} days: ${m.date} ${m.reached ? '(reached)' : `(in ${fmtSmart(m.daysAway)} days)`}`),
          '',
          cd ? `${fieldVal(root, 'label') || 'Countdown'}: ${cd.past ? 'was ' : ''}`
            + `${cd.days} days, ${cd.hours} hours, ${cd.minutes} minutes, ${cd.seconds} seconds${cd.past ? ' ago' : ''}`
            : 'Pick a countdown target.',
        ].filter((l) => l !== '').join('\n'),
        stats: [['Age', `${age.years}y ${age.months}m ${age.days}d`],
          ['Days to birthday', String(age.daysToNextBirthday)],
          ['Countdown', cd ? `${cd.days}d ${cd.hours}h ${cd.minutes}m ${cd.seconds}s` : '—']],
      };
    });
  const timer = setInterval(update, 1000);
  let cancelAlert = null;
  q(root, '[data-action="alertCountdown"]')?.addEventListener('click', () => {
    const target = new Date(fieldVal(root, 'target')).getTime();
    const label = fieldVal(root, 'label') || 'Countdown';
    if (!Number.isFinite(target) || target <= Date.now()) {
      helpers.setStatus('Pick a future date/time first.', 'error');
      return;
    }
    if (cancelAlert) cancelAlert();
    cancelAlert = helpers.scheduleAlert?.({
      at: target,
      title: `🎉 ${label}`,
      body: 'Your countdown has arrived.',
      tag: 'lazer-countdown',
      onFire: () => helpers.alarm?.({ title: `🎉 ${label}`, body: 'Your countdown has arrived.', style: 'chime' }),
    });
    helpers.setStatus(`Alert set for ${label}. Keep LAZER Tools open or recently backgrounded — a closed web app cannot ring (no push server).`, 'ok');
  });
  return () => { clearInterval(timer); if (cancelAlert) cancelAlert(); };
}

function mountElectricity(root, helpers, uid) {
  return liveTool(root, helpers,
    intro('What an appliance costs to run at your tariff, including standby draw and an optional share of the standing charge — plus a comparison table for a whole list.')
    + grid2(
      currencyIn(uid)
      + textIn(uid, 'name', 'Appliance name', 'Tumble dryer')
      + numIn(uid, 'watts', 'Power (watts)', 2500, 'step="any" min="0"')
      + numIn(uid, 'hours', 'Hours used per day', 1, 'step="any" min="0" max="24"')
      + numIn(uid, 'days', 'Days used per week', 4, 'step="any" min="0" max="7"')
      + numIn(uid, 'tariff', 'Tariff (pence per kWh)', 24.5, 'step="any" min="0"')
      + numIn(uid, 'standbyWatts', 'Standby watts (when off but plugged in)', 2, 'step="any" min="0"')
      + numIn(uid, 'standing', 'Standing charge (pence/day, optional)', 0, 'step="any" min="0"')
      + numIn(uid, 'standingShare', 'Share of standing charge for this appliance %', 100, 'step="any" min="0" max="100"')
      + areaIn(uid, 'compare', 'Compare list — name, watts, hours/day[, days/week]',
        'Kettle, 3000, 0.5\nFridge, 100, 24\nGames console, 200, 3\nLED lighting, 60, 5', 6),
      outputBox(uid, 'Running cost', 14) + statsBox() + previewBox('Comparison (most expensive first)')),
    () => {
      const symbol = fieldVal(root, 'symbol') || '£';
      const tariff = fieldNum(root, 'tariff');
      const r = runningCost({
        name: fieldVal(root, 'name') || 'Appliance', watts: fieldNum(root, 'watts'),
        hoursPerDay: fieldNum(root, 'hours'), daysPerWeek: fieldNum(root, 'days'),
        tariffPencePerKwh: tariff, standbyWatts: fieldNum(root, 'standbyWatts'),
        standingChargePencePerDay: fieldNum(root, 'standing'),
        standingSharePercent: fieldNum(root, 'standingShare'),
      });
      const cmp = compareAppliances(fieldVal(root, 'compare'), tariff);
      return {
        output: [
          `${r.name}: ${fmtSmart(r.watts)}W for ${fmtSmart(r.hoursPerDay)}h/day, ${fmtSmart(r.daysPerWeek)} days/week at ${fmtSmart(tariff)}p/kWh`,
          `Energy: ${fmtSmart(round2(r.kwhPerDay))} kWh per use-day · ${fmtSmart(round2(r.kwhPerWeek))} kWh/week · ${fmtSmart(round2(r.kwhPerYear))} kWh/year`,
          `Cost: ${money(r.costPerDay, symbol)}/use-day · ${money(r.costPerWeek, symbol)}/week · ${money(r.costPerMonth, symbol)}/month · ${money(r.costPerYear, symbol)}/year`,
          r.standbyCostPerYear ? `Standby alone: ${money(r.standbyCostPerYear, symbol)}/year (${fmtSmart(round2(r.standbyKwhPerYear))} kWh)` : '',
          r.standingChargePerYear ? `Standing charge share: ${money(r.standingChargePerYear, symbol)}/year → all-in ${money(r.totalCostPerYear, symbol)}/year (${money(r.totalCostPerMonth, symbol)}/month)` : '',
          '',
          `Compare list total: ${money(cmp.totalCostPerYear, symbol)}/year (${money(cmp.totalCostPerMonth, symbol)}/month, ${fmtSmart(round2(cmp.totalKwhPerYear))} kWh/year)`,
        ].filter(Boolean).join('\n'),
        stats: [['Per year', money(r.totalCostPerYear, symbol)],
          ['Per month', money(r.totalCostPerMonth, symbol)],
          ['kWh/year', fmtSmart(round2(r.kwhPerYear))]],
        preview: tableHtml(['Appliance', 'Watts', 'h/day', 'kWh/year', 'Cost/year', 'Cost/month'],
          cmp.rows.map((row) => [row.name, fmtSmart(row.watts), fmtSmart(row.hoursPerDay),
            fmtSmart(round2(row.kwhPerYear)), money(row.costPerYear, symbol),
            money(row.costPerMonth, symbol)])),
      };
    });
}

const MOUNTERS = {
  'split-bill-tip-and-vat-sales-tax-calculator': mountSplitBill,
  'unit-and-custom-currency-converter': mountUnits,
  'compound-interest-and-savings-growth-calculator': mountCompound,
  'loan-mortgage-and-auto-finance-emi-calculator': mountLoan,
  'discount-markup-and-profit-margin-calculator': mountDiscount,
  'percentage-and-ratio-calculator': mountPercent,
  'freelance-hourly-day-rate-and-invoice-total-calculator': mountFreelance,
  'fuel-cost-and-ev-charging-trip-calculator': mountFuel,
  'scientific-and-expression-calculator-with-history': mountScientific,
  'statistics-and-dataset-analyzer': mountStats,
  'roman-numeral-and-number-to-words-converter': mountRoman,
  'date-difference-and-working-days-calculator': mountDates,
  'age-and-milestone-countdown-calculator': mountAge,
  'electricity-appliance-running-cost-calculator': mountElectricity,
};

export function mountCatF(id, root, helpers = {}) {
  const h = { copy: () => {}, download: () => {}, setStatus: () => {}, ...(helpers || {}) };
  if (!root || typeof root !== 'object') return () => {};
  const mounter = MOUNTERS[id];
  if (!mounter) {
    root.innerHTML = `<p class="error">Unknown tool: ${esc(id)}</p>`;
    h.setStatus(`Unknown tool: ${id}`);
    return () => {};
  }
  mountSeq += 1;
  const uid = `cat-f-${mountSeq}`;
  root.dataset.toolId = id;
  const cleanup = mounter(root, h, uid);
  h.setStatus('Ready — runs entirely on this device. Nothing is uploaded.', 'ok');
  return typeof cleanup === 'function' ? cleanup : () => {};
}
