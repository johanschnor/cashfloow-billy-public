<img src="icon.png" alt="" width="72" height="72">

# Cashfloow for Billy

**Ask Claude about your company's cash, straight from Billy.** An extension for Claude Desktop (MCP server) that gives Claude finished analyses of your accounts in the Danish accounting system [Billy](https://www.billy.dk) instead of raw bookkeeping: when cash is lowest over the next 13 weeks, which customers tie up money and are getting slower to pay, sales forecasts, what looks wrong, and what to reorder.

It runs on your own computer with your own Billy access token, and only reads: nothing is ever written to Billy.

**Price: €2 or 15 kr., once.** No subscription. **[Buy in euro](https://buy.stripe.com/cNi6oG0Cu5tjcRd6wFgjC05)** · [Buy in kroner](https://buy.stripe.com/14A4gyfxoaND6sP4oxgjC04) · [Product page and guide](https://johanschnor.github.io/cashfloow-billy/)

> This repository has no source code. Cashfloow for Billy is closed source and sold as a `.mcpb` extension. Right after payment you get the file and a personal licence key, also by email. It builds on [Cashfloow](https://github.com/johanschnor/cashfloow), which is open source and free for e-conomic.

## What it does

- **Cash forecast:** bank balance week by week for 13 weeks, the lowest week and why, with customers, suppliers, fixed costs and VAT.
- **Cash risk:** the probability of going below a limit, from simulated paths, with a backtest of the forecast.
- **Customers tying up cash:** overdue amounts, how late each customer pays, and whether they are getting slower.
- **Suppliers:** how many days before or after the due date you pay. In Billy each payment is linked to its bill, so these dates are exact.
- **Sales forecast** month by month with intervals, the model chosen by testing several on your own figures.
- **Anomalies:** possible duplicate invoices, unusual amounts and unusually late payments.
- **Reordering** from sales per product. Billy has no stock levels or cost prices, so stock-based figures are not available.
- Works on a made-up sample company without any keys.

## Tools

| Tool | What it answers |
|---|---|
| `virksomhedsoverblik` | Key figures and main findings |
| `kunder_der_binder_penge` | Customers ranked by overdue amount, delay or trend |
| `kunde` | One customer's payment behaviour and unpaid invoices |
| `ubetalte_fakturaer` | Who to remind, and outstanding by age |
| `betalingstid_pr_maaned` | Are customers getting slower to pay? |
| `leverandoerer` | Spend by supplier and country, and when you pay |
| `likviditetsprognose` | Bank balance week by week, with scenarios |
| `likviditetsrisiko` | Probability of going below a minimum |
| `salgsprognose` | Sales for the coming months with intervals |
| `afvigelser` | Duplicates, unusual amounts, late payments |
| `lageroverblik`, `genbestilling`, `vare` | Sales patterns and reorder points per product |

Tool names are Danish by default; tick *English* in the extension's settings for English names and answers. The extension also includes Cashfloow's freight tools, which run on a made-up sample webshop.

## Requirements

- Claude Desktop on Mac or Windows
- A company in Billy and an access token from Billy (Settings → Access tokens)

Not affiliated with, endorsed by or developed by Billy or Shine. Questions: contact.offlist@gmail.com
