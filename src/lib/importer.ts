import type { Kind } from "./finance";

export type ImportRow = {
  key: string;
  date: string; // YYYY-MM-DD
  description: string;
  amount: number; // signed, as on the statement
  kind: Kind | "skip";
  category: string;
};

/* ---------- CSV parsing ---------- */

function splitCsvLine(line: string, sep: string): string[] {
  const out: string[] = [];
  let cur = "";
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (q && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else q = !q;
    } else if (ch === sep && !q) {
      out.push(cur.trim());
      cur = "";
    } else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

const MONTHS: Record<string, string> = {
  jan: "01", feb: "02", mar: "03", apr: "04", may: "05", jun: "06",
  jul: "07", aug: "08", sep: "09", oct: "10", nov: "11", dec: "12",
};

/** Accepts 2026-12-21, 20261221, 21/12/2026, 21-12-2026, 21 Dec 2026, 2026/12/21. */
export function parseDate(raw: string): string | null {
  const s = raw.trim().replace(/"/g, "");
  let m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  m = s.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/);
  if (m) {
    const y = m[3].length === 2 ? `20${m[3]}` : m[3];
    return `${y}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  }
  m = s.match(/^(\d{1,2})[\s-]([A-Za-z]{3})[A-Za-z]*[\s-](\d{2,4})$/);
  if (m && MONTHS[m[2].toLowerCase()]) {
    const y = m[3].length === 2 ? `20${m[3]}` : m[3];
    return `${y}-${MONTHS[m[2].toLowerCase()]}-${m[1].padStart(2, "0")}`;
  }
  return null;
}

/** "R -1 234,56", "-1234.56", "1,234.56", "(1 234.56)", "1234.56-" */
export function parseAmount(raw: string): number | null {
  let s = raw.trim().replace(/"/g, "").replace(/R|ZAR/gi, "").replace(/\s/g, "");
  if (!s) return null;
  let neg = false;
  if (/^\(.*\)$/.test(s)) {
    neg = true;
    s = s.slice(1, -1);
  }
  if (s.endsWith("-")) {
    neg = true;
    s = s.slice(0, -1);
  }
  if (s.startsWith("-")) {
    neg = !neg;
    s = s.slice(1);
  }
  // decimal comma ("1234,56" or "1.234,56")
  if (/,\d{2}$/.test(s)) s = s.replace(/\./g, "").replace(",", ".");
  else s = s.replace(/,/g, "");
  const n = Number(s);
  if (!Number.isFinite(n)) return null;
  return neg ? -n : n;
}

/**
 * Parse a bank CSV. Finds the header row, then the date, description and amount
 * columns (or separate debit/credit columns). Works for Absa, FNB, Capitec,
 * Standard Bank and TymeBank style exports.
 */
export function parseStatementCsv(text: string): { rows: Omit<ImportRow, "kind" | "category" | "key">[]; error?: string } {
  const lines = text.replace(/\r/g, "").split("\n").filter((l) => l.trim());
  if (!lines.length) return { rows: [], error: "The file is empty." };
  const sep = (lines.slice(0, 10).join("\n").match(/;/g)?.length ?? 0) > (lines.slice(0, 10).join("\n").match(/,/g)?.length ?? 0) ? ";" : ",";
  const table = lines.map((l) => splitCsvLine(l, sep));

  const isHeader = (cells: string[]) => cells.some((c) => /date/i.test(c)) && cells.some((c) => /amount|debit|credit|value/i.test(c));
  let h = table.findIndex(isHeader);
  let dateCol = -1;
  let descCols: number[] = [];
  let amountCol = -1;
  let debitCol = -1;
  let creditCol = -1;

  if (h >= 0) {
    const head = table[h].map((c) => c.toLowerCase());
    dateCol = head.findIndex((c) => /date/.test(c));
    amountCol = head.findIndex((c) => /^amount|amount$|^value|transaction amount/.test(c));
    debitCol = head.findIndex((c) => /debit|money out|withdrawal/.test(c));
    creditCol = head.findIndex((c) => /credit|money in|deposit/.test(c));
    descCols = head.map((c, i) => (/desc|narrative|details|reference|transaction$|merchant|payee/.test(c) ? i : -1)).filter((i) => i >= 0 && i !== dateCol);
  } else {
    // No header: guess from the first row that has a date.
    h = -1;
    const sample = table.find((r) => r.some((c) => parseDate(c)));
    if (!sample) return { rows: [], error: "Couldn't find a date column. Is this a bank statement CSV?" };
    dateCol = sample.findIndex((c) => parseDate(c));
    amountCol = sample.findIndex((c, i) => i !== dateCol && /\d[.,]\d{2}/.test(c) && parseAmount(c) !== null);
    descCols = sample.map((c, i) => (i !== dateCol && i !== amountCol && /[a-z]{3}/i.test(c) ? i : -1)).filter((i) => i >= 0).slice(0, 1);
  }
  if (dateCol < 0 || (amountCol < 0 && debitCol < 0 && creditCol < 0)) {
    return { rows: [], error: "Couldn't find date and amount columns in this file." };
  }

  const rows: Omit<ImportRow, "kind" | "category" | "key">[] = [];
  for (const r of table.slice(h + 1)) {
    const date = parseDate(r[dateCol] ?? "");
    if (!date) continue;
    let amount: number | null = null;
    if (amountCol >= 0) amount = parseAmount(r[amountCol] ?? "");
    if (amount === null || (amountCol < 0 && (debitCol >= 0 || creditCol >= 0))) {
      const d = debitCol >= 0 ? parseAmount(r[debitCol] ?? "") : null;
      const c = creditCol >= 0 ? parseAmount(r[creditCol] ?? "") : null;
      if (d) amount = -Math.abs(d);
      else if (c) amount = Math.abs(c);
    }
    if (!amount) continue;
    const description = descCols.map((i) => r[i]).filter(Boolean).join(" · ").replace(/\s+/g, " ").trim() || "(no description)";
    rows.push({ date, description, amount });
  }
  if (!rows.length) return { rows: [], error: "Found the columns but no transactions." };
  return { rows };
}

/* ---------- Categorising ---------- */

type Rule = { re: RegExp; kind: Kind | "skip"; category: string };

// Order matters: first match wins. Patterns are matched against the description.
const RULES: Rule[] = [
  { re: /easy ?equities|easyequit|satrix|\betfs?\b|27four|sharenet|investec invest/i, kind: "investment", category: "TFSA" },
  { re: /target ?save|savings pocket|save ?pocket|tax[- ]?free sav/i, kind: "saving", category: "TargetSave" },
  { re: /transfer (to|from) (own|my)|own account|inter ?account|acb credit own/i, kind: "skip", category: "Transfer" },
  { re: /uber ?eats|\bmr ?d\b|mrd food|\bkfc\b|mcdonald|nando|steers|wimpy|debonairs|roman'?s|spur|starbucks|vida e|seattle|bootlegger|kauai|ocean basket|burger|pizza|sushi|coffee|cafe|restaurant/i, kind: "expense", category: "Eating out" },
  { re: /woolworths|checkers|pick ?n ?pay|\bpnp\b|\bspar\b|shoprite|food ?lover|ok foods|usave|boxer|makro|sixty60/i, kind: "expense", category: "Groceries" },
  { re: /\buber\b|\bbolt\b|taxify|myciti|gautrain|engen|\bshell\b|\bbp\b|sasol|caltex|total ?energ|astron|parking|e-?toll|\blyft\b/i, kind: "expense", category: "Transport" },
  { re: /vodacom|\bmtn\b|telkom|cell ?c\b|\brain\b|afrihost|airtime|data bundle|webafrica|openserve|fibre/i, kind: "expense", category: "Data & airtime" },
  { re: /netflix|spotify|showmax|apple\.com|itunes|google|youtube|disney|dstv|amazon prime|chatgpt|openai|anthropic|claude|icloud|canva|notion|adobe|microsoft/i, kind: "expense", category: "Subscriptions" },
  { re: /takealot|shein|temu|mr ?price|superbalist|zara|h ?& ?m|cotton ?on|edgars|foschini|truworths|woolworths fashion|cape union|\bgame\b|amazon/i, kind: "expense", category: "Shopping" },
  { re: /dis-?chem|clicks|pharm|doctor|\bdr\b|medical|hospital|dentist|optom|discovery health|momentum health/i, kind: "expense", category: "Health" },
  { re: /\buct\b|university|varsity|tuition|\bfees? (uct|university)|textbook|van schaik|coursera|udemy/i, kind: "expense", category: "Education" },
  { re: /ster-?kinekor|nu ?metro|computicket|quicket|howler|ticket|cinema|\bsteam\b|playstation|xbox/i, kind: "expense", category: "Entertainment" },
  { re: /\brent\b|\blease\b|landlord|accommodation|res fee/i, kind: "expense", category: "Rent" },
  { re: /salary|payroll|wages|stipend/i, kind: "income", category: "Salary" },
  { re: /bursary|nsfas|scholarship/i, kind: "income", category: "Bursary" },
  { re: /tutor/i, kind: "income", category: "Tutoring" },
  { re: /interest (earned|received)|credit interest/i, kind: "income", category: "Other" },
  { re: /\bfees?\b|service charge|admin charge|monthly acc/i, kind: "expense", category: "Bank fees" },
];

export function categorise(description: string, amount: number): { kind: Kind | "skip"; category: string } {
  for (const r of RULES) {
    if (r.re.test(description)) {
      // An investing/saving rule only applies to money going out.
      if ((r.kind === "investment" || r.kind === "saving") && amount > 0) return { kind: "skip", category: "Transfer" };
      if (r.kind === "income" && amount < 0) continue;
      if (r.kind === "expense" && amount > 0) return { kind: "income", category: "Refund" };
      return { kind: r.kind, category: r.category };
    }
  }
  return amount > 0 ? { kind: "income", category: "Other" } : { kind: "expense", category: "Other" };
}

export function fingerprint(date: string, amount: number, description: string): string {
  return `${date}|${Math.abs(amount).toFixed(2)}|${description.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 24)}`;
}
