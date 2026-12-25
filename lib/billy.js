// Reads the data the analysis needs from the Billy API (billy.dk), in the same shape as lib/economic.js.
// Auth: one access token the customer creates in Billy under Settings -> Access tokens (tied to one company,
// does not expire), sent as X-Access-Token. Read-only: nothing is ever written to Billy.
// Docs: https://www.billy.dk/api/
//
// Differences from e-conomic that the rest of Cashfloow relies on:
// - Payments are linked to the invoice or bill they pay (balanceModifiers), so supplier payment dates are exact.
// - Accounts have no balance, so the bank balance and VAT owed are summed from the postings on those accounts.
// - Billy has no stock levels or cost prices; the inventory tools work on sales alone.
import { tr } from "cashfloow/lib/i18n.js";

const BASE = () => (process.env.BILLY_API_URL || "https://api.billysbilling.com/v2").replace(/\/$/, "");
const PAGE = 1000, PARALLEL = 4;

async function getJson(path, token) {
  const res = await fetch(BASE() + path, { headers: { "X-Access-Token": token, Accept: "application/json" } });
  if (!res.ok) {
    const body = await res.text();
    if (res.status === 401 || res.status === 403) throw new Error(tr(
      "Billy afviste adgangsnøglen. Lav en ny under Indstillinger → Adgangsnøgler i Billy, og indsæt den i Cashfloow.",
      "Billy rejected the access token. Create a new one under Settings → Access tokens in Billy and paste it into Cashfloow."));
    throw new Error(`Billy ${res.status} on ${path}: ${body.slice(0, 200)}`);
  }
  return res.json();
}

// Follows Billy's paging (meta.paging.pageCount, max 1000 per page) and returns the records under `key`.
// Billy ignores query parameters it does not know instead of failing, so the filters used here are tested.
async function getAll(path, key, token) {
  const sep = path.includes("?") ? "&" : "?";
  const out = [];
  for (let page = 1; page <= 500; page++) {
    const data = await getJson(`${path}${sep}page=${page}&pageSize=${PAGE}`, token);
    out.push(...(data[key] || []));
    const pages = data.meta?.paging?.pageCount ?? 1;
    if (page >= pages || !(data[key] || []).length) break;
  }
  return out;
}

const COUNTRY_EN = (() => {
  try { const n = new Intl.DisplayNames(["en"], { type: "region" }); return (code) => (code ? n.of(String(code).toUpperCase()) || code : ""); }
  catch { return (code) => code || ""; }
})();

const rateOf = (doc, base) => (!doc.currencyId || doc.currencyId === base ? 1 : Number(doc.exchangeRate) || 1);
const grossOf = (doc) => (doc.grossAmount != null ? Number(doc.grossAmount) : Number(doc.amount || 0) + Number(doc.tax || 0));
// A payment, not e.g. a credit note set off against the invoice. References look like "bankPayment:<id>".
const isPayment = (m) => !m.isVoided && (typeof m.modifier !== "string" || m.modifier.startsWith("bankPayment"));
const round2 = (x) => Math.round(x * 100) / 100;

async function loadOrganization(token) {
  const one = await getJson("/organization", token).catch(() => null);
  if (one?.organization) return one.organization;
  const all = await getJson("/organizations", token).catch(() => null);
  return all?.organizations?.[0] || {};
}

// Sum of debit minus credit on each account (assets like the bank come out positive, VAT owed negative).
async function balances(accountIds, token) {
  const out = new Map();
  for (let i = 0; i < accountIds.length; i += PARALLEL) {
    await Promise.all(accountIds.slice(i, i + PARALLEL).map(async (id) => {
      const postings = await getAll(`/postings?accountId=${encodeURIComponent(id)}&isVoided=false`, "postings", token);
      out.set(id, postings.filter((p) => !p.isVoided));
    }));
  }
  return out;
}
const signed = (p) => (p.side === "credit" ? -1 : 1) * Number(p.amount || 0);

// For privacy mode: Billy marks private persons with type "person". "company" is not taken as proof, so then the
// CVR number and the name decide (lib/privacy.js in the cashfloow package).
const party = (c) => ({ cvr: c.registrationNo || undefined, ...(c.type === "person" ? { isPerson: true } : {}) });

export async function loadFromBilly(token) {
  const org = await loadOrganization(token);
  const base = org.baseCurrencyId || "DKK";
  const embed = "include=invoice.lines:embed,invoice.balanceModifiers:embed";
  const [invoices, bills, contacts, accounts, taxAccounts, products] = await Promise.all([
    getAll(`/invoices?state=approved&${embed}`, "invoices", token),
    getAll("/bills?state=approved&include=bill.balanceModifiers:embed", "bills", token),
    getAll("/contacts", "contacts", token),
    getAll("/accounts", "accounts", token),
    getAll("/salesTaxAccounts", "salesTaxAccounts", token).catch(() => []),
    getAll("/products", "products", token).catch(() => []),
  ]);

  const numberOf = (inv) => inv.invoiceNo ?? inv.id;
  const out = { invoices: [], entries: [] };
  for (const inv of invoices) {
    const rate = rateOf(inv, base), sign = inv.type === "creditNote" ? -1 : 1;
    out.invoices.push({
      number: numberOf(inv), date: inv.entryDate, dueDate: inv.dueDate || inv.entryDate,
      amount: round2(sign * grossOf(inv) * rate), remainder: round2(sign * Number(inv.balance || 0) * rate),
      customer: inv.contactId,
    });
    if (sign < 0) continue;
    for (const m of (inv.balanceModifiers || []).filter(isPayment)) {
      out.entries.push({ type: "customerPayment", date: m.entryDate, amount: round2(Math.abs(Number(m.amount || 0)) * rate),
        customer: inv.contactId, invoiceNumber: numberOf(inv) });
    }
  }
  // Supplier invoices are negative like in e-conomic; each payment carries the bill it pays (`bill`).
  const supplierPays = [];
  for (const b of bills) {
    const rate = rateOf(b, base);
    out.entries.push({ type: "supplierInvoice", date: b.entryDate, dueDate: b.dueDate || b.entryDate,
      amount: round2(-grossOf(b) * rate), remainder: round2(-Number(b.balance || 0) * rate), supplier: b.contactId, bill: b.id });
    for (const m of (b.balanceModifiers || []).filter(isPayment)) {
      const amount = round2(Math.abs(Number(m.amount || 0)) * rate);
      out.entries.push({ type: "supplierPayment", date: m.entryDate, amount, supplier: b.contactId, bill: b.id });
      supplierPays.push({ date: m.entryDate, amount });
    }
  }

  // Bank and VAT accounts, with balances from their postings.
  const live = accounts.filter((a) => !a.isArchived);
  const bank = live.filter((a) => a.isBankAccount || a.isPaymentEnabled);
  const vatIds = new Set(taxAccounts.map((t) => t.accountId).filter(Boolean));
  const vat = vatIds.size ? live.filter((a) => vatIds.has(a.id)) : live.filter((a) => /moms|vat/i.test(a.name || ""));
  const posts = await balances([...new Set([...bank, ...vat].map((a) => a.id))], token);
  const acc = (a, role) => ({ number: a.accountNo ?? a.id, name: a.name, type: "status", role,
    balance: round2((posts.get(a.id) || []).reduce((s, p) => s + signed(p), 0)) });

  // Other money leaving the bank (salaries, rent, card payments) for the fixed-cost estimate in forecast.js:
  // bank credit postings that are not one of the supplier payments above (matched on date and amount).
  const paid = new Map();
  for (const p of supplierPays) { const k = `${p.date}|${p.amount}`; paid.set(k, (paid.get(k) || 0) + 1); }
  for (const a of bank) {
    for (const p of posts.get(a.id) || []) {
      if (p.side !== "credit") continue;
      const k = `${p.entryDate}|${round2(Number(p.amount || 0))}`;
      if (paid.get(k)) { paid.set(k, paid.get(k) - 1); continue; }
      out.entries.push({ type: "financeVoucher", date: p.entryDate, amount: -Number(p.amount || 0), account: a.accountNo ?? a.id });
    }
  }

  const country = (c) => COUNTRY_EN(c.countryId);
  const productNo = new Map(products.map((p) => [p.id, String(p.productNo || p.id)]));
  const lines = [];
  for (const inv of invoices) {
    if (inv.type === "creditNote") continue;
    const rate = rateOf(inv, base);
    for (const l of inv.lines || []) {
      if (!l.productId) continue;
      lines.push({ date: inv.entryDate, invoice: numberOf(inv), customer: inv.contactId, product: productNo.get(l.productId) || String(l.productId),
        quantity: Number(l.quantity ?? 1), unitNetPrice: round2(Number(l.unitPrice || 0) * rate), unitCostPrice: 0 });
    }
  }

  return {
    company: org.name || "Billy",
    source: "Billy",
    sourceName: "Billy",
    supplierPaymentsLinked: true,
    invoices: out.invoices,
    customers: contacts.filter((c) => c.isCustomer !== false).map((c) => ({ number: c.id, name: c.name, country: country(c), ...party(c) })),
    suppliers: contacts.filter((c) => c.isSupplier).map((c) => ({ number: c.id, name: c.name, country: country(c), currency: c.currencyId || base, ...party(c) })),
    entries: out.entries,
    accounts: [...bank.map((a) => acc(a, "bank")), ...vat.map((a) => acc(a, "vat"))],
    inventory: {
      sourceName: "Billy",
      products: products.filter((p) => !p.isArchived || lines.some((l) => l.product === productNo.get(p.id))).map((p) => ({
        number: productNo.get(p.id), name: p.name, group: null, costPrice: 0,
        salesPrice: Number(p.prices?.find?.((x) => !x.currencyId || x.currencyId === base)?.unitPrice ?? 0),
        barred: !!p.isArchived, inventoryEnabled: false, inventory: null })),
      lines, hasStock: false,
      notes: [tr("Billy har ingen lagerbeholdning og ingen kostpriser, så analysen bygger på salget alene.",
        "Billy has no stock levels and no cost prices, so the analysis is based on sales alone.")],
    },
  };
}
